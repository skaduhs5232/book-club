"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { evaluateReadingPace } from "@/lib/domain/pace";
import { useAuth } from "@/components/providers/AuthProvider";
import { useClub } from "@/components/providers/ClubProvider";
import { useToast } from "@/components/providers/ToastProvider";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export interface AppAlertItem {
  id: string;
  title: string;
  body: string;
  createdAtIso: string;
  read: boolean;
}

interface PwaAndNotificationsContextValue {
  canInstallPwa: boolean;
  isStandalone: boolean;
  isIosBrowser: boolean;
  promptInstallPwa: () => Promise<"accepted" | "ios-guide" | "unavailable">;
  notificationPermission: NotificationPermission | "unsupported";
  notificationsEnabled: boolean;
  enableNotifications: () => Promise<boolean>;
  disableNotifications: () => void;
  sendTestNotification: () => Promise<void>;
  alerts: AppAlertItem[];
  unreadCount: number;
  markAllAlertsRead: () => void;
}

const NOTIF_ENABLED_KEY = "bookclub_notifications_enabled_v1";
const SEEN_EVENTS_KEY = "bookclub_seen_notif_events_v1";

const PwaAndNotificationsContext =
  createContext<PwaAndNotificationsContextValue>({
    canInstallPwa: false,
    isStandalone: false,
    isIosBrowser: false,
    promptInstallPwa: async () => "unavailable",
    notificationPermission: "default",
    notificationsEnabled: false,
    enableNotifications: async () => false,
    disableNotifications: () => {},
    sendTestNotification: async () => {},
    alerts: [],
    unreadCount: 0,
    markAllAlertsRead: () => {},
  });

export function PwaAndNotificationsProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  const { activeClub, currentMember, checkins, extensions } = useClub();
  const { notify } = useToast();

  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIosBrowser, setIsIosBrowser] = useState(false);

  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | "unsupported"
  >("default");
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [alerts, setAlerts] = useState<AppAlertItem[]>([]);

  const seenEventsRef = useRef<Set<string>>(new Set());
  const swRegRef = useRef<ServiceWorkerRegistration | null>(null);
  const hydratedClubSnapshotRef = useRef<string | null>(null);

  // Register PWA Service Worker & detect installability + Notification capabilities
  useEffect(() => {
    if (typeof window === "undefined") return;

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent.toLowerCase();
    const ios = /iphone|ipad|ipod/.test(ua) && !standalone;
    setIsIosBrowser(ios);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => {
          swRegRef.current = reg;
        })
        .catch(() => {
          // ignore SW registration failure in restricted frames
        });
    }

    if (!("Notification" in window)) {
      setNotificationPermission("unsupported");
    } else {
      setNotificationPermission(Notification.permission);
      try {
        const pref = window.localStorage.getItem(NOTIF_ENABLED_KEY) === "1";
        setNotificationsEnabled(pref && Notification.permission === "granted");
      } catch {
        // ignore
      }
    }

    try {
      const savedSeen = window.localStorage.getItem(SEEN_EVENTS_KEY);
      if (savedSeen) {
        const parsed = JSON.parse(savedSeen) as string[];
        seenEventsRef.current = new Set(parsed.slice(-150));
      }
    } catch {
      // ignore
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
      notify({
        tone: "success",
        title: "App instalado!",
        description: "O Clube do Livro já está disponível na sua tela inicial.",
      });
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, [notify]);

  const dispatchBrowserNotification = useCallback(
    async (title: string, body: string) => {
      if (
        typeof window === "undefined" ||
        !("Notification" in window) ||
        Notification.permission !== "granted"
      ) {
        return;
      }

      try {
        const reg =
          swRegRef.current ??
          ("serviceWorker" in navigator
            ? await navigator.serviceWorker.getRegistration()
            : undefined);
        if (reg && "showNotification" in reg) {
          await reg.showNotification(title, {
            body,
            icon: "/icon-192.png",
            badge: "/icon-192.png",
            data: { url: "/" },
          });
          return;
        }
        new Notification(title, { body, icon: "/icon-192.png" });
      } catch {
        // fallback if OS blocks notification
      }
    },
    []
  );

  const pushClubAlert = useCallback(
    (eventKey: string, title: string, body: string, fireOsPush: boolean) => {
      if (seenEventsRef.current.has(eventKey)) return;
      seenEventsRef.current.add(eventKey);
      try {
        window.localStorage.setItem(
          SEEN_EVENTS_KEY,
          JSON.stringify(Array.from(seenEventsRef.current).slice(-150))
        );
      } catch {
        // ignore
      }

      setAlerts((prev) => [
        {
          id: eventKey,
          title,
          body,
          createdAtIso: new Date().toISOString(),
          read: false,
        },
        ...prev.slice(0, 19),
      ]);

      if (fireOsPush && notificationsEnabled) {
        dispatchBrowserNotification(title, body);
      }
    },
    [dispatchBrowserNotification, notificationsEnabled]
  );

  // Watch meaningful real-time club milestones without spamming historical items on first load
  useEffect(() => {
    if (!user || !activeClub) return;

    const isFirstSnapshotForClub =
      hydratedClubSnapshotRef.current !== activeClub.id;

    if (isFirstSnapshotForClub) {
      hydratedClubSnapshotRef.current = activeClub.id;
      // Seed existing checkins/extensions as seen so historical items don't blast OS notifications
      for (const c of checkins) {
        seenEventsRef.current.add(`done-${c.id}`);
      }
      for (const e of extensions) {
        seenEventsRef.current.add(`ext-${e.id}-${e.status}`);
      }
      if (activeClub.activeRouletteSpin) {
        seenEventsRef.current.add(`spin-${activeClub.activeRouletteSpin.spinId}`);
      }
    }

    // 1. Personal pace gentle reminder (1x per day per cycle)
    if (activeClub.currentCycle && currentMember) {
      const pace = evaluateReadingPace({
        currentPage: currentMember.currentPage,
        totalPages: activeClub.currentCycle.book.totalPages,
        startDateIso: activeClub.currentCycle.startDateIso,
        deadlineDateIso: activeClub.currentCycle.deadlineDateIso,
      });
      if (pace.shouldAlert) {
        const todayKey = new Date().toISOString().slice(0, 10);
        pushClubAlert(
          `pace-${activeClub.currentCycle.cycleId}-${todayKey}`,
          pace.headline,
          `Sugestão tranquila: ~${pace.suggestedPagesPerDay} págs/dia em "${activeClub.currentCycle.book.title}".`,
          true
        );
      }
    }

    if (isFirstSnapshotForClub) return;

    // 2. Friend finished 100% of current book
    for (const c of checkins.slice(0, 5)) {
      if (c.uid !== user.uid && c.progressPercent >= 100) {
        pushClubAlert(
          `done-${c.id}`,
          `${c.memberName} concluiu a leitura!`,
          `Chegou a 100% do livro em ${activeClub.name}.`,
          true
        );
      }
    }

    // 3. Deadline extension requested or approved
    for (const ext of extensions.slice(0, 5)) {
      if (ext.status === "pending" && ext.requestedByUid !== user.uid) {
        pushClubAlert(
          `ext-${ext.id}-pending`,
          `${ext.requestedByName} pediu +${ext.requestedExtraDays} dias`,
          `Abra a aba Encontro em ${activeClub.name} para apoiar.`,
          true
        );
      } else if (ext.status === "approved") {
        pushClubAlert(
          `ext-${ext.id}-approved`,
          `Prazo prorrogado em ${activeClub.name}`,
          `O grupo ganhou +${ext.requestedExtraDays} dias para a leitura.`,
          true
        );
      }
    }

    // 4. Live roulette spin by a friend
    if (
      activeClub.activeRouletteSpin &&
      activeClub.activeRouletteSpin.spunByUid !== user.uid
    ) {
      const spin = activeClub.activeRouletteSpin;
      pushClubAlert(
        `spin-${spin.spinId}`,
        `${spin.spunByName} girou a roleta do clube!`,
        `Venha ver qual livro foi sorteado em ${activeClub.name}.`,
        true
      );
    }
  }, [
    user,
    activeClub,
    currentMember,
    checkins,
    extensions,
    pushClubAlert,
  ]);

  const promptInstallPwa = useCallback(async (): Promise<
    "accepted" | "ios-guide" | "unavailable"
  > => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setDeferredPrompt(null);
        return "accepted";
      }
      return "unavailable";
    }
    if (isIosBrowser) {
      return "ios-guide";
    }
    return "unavailable";
  }, [deferredPrompt, isIosBrowser]);

  const enableNotifications = useCallback(async (): Promise<boolean> => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      notify({
        tone: "error",
        title: "Notificações não suportadas neste navegador",
      });
      return false;
    }

    const permission = await Notification.requestPermission();
    setNotificationPermission(permission);

    if (permission === "granted") {
      setNotificationsEnabled(true);
      try {
        window.localStorage.setItem(NOTIF_ENABLED_KEY, "1");
      } catch {
        // ignore
      }
      await dispatchBrowserNotification(
        "Notificações ativadas no Clube do Livro",
        "Avisaremos sobre prazos próximos, sorteios da roleta e pedidos do grupo."
      );
      notify({
        tone: "success",
        title: "Notificações ativadas!",
      });
      return true;
    }

    notify({
      tone: "error",
      title: "Permissão de notificação bloqueada",
      description:
        "Libere as notificações no ícone de cadeado ao lado da barra de endereço do navegador.",
    });
    return false;
  }, [dispatchBrowserNotification, notify]);

  const disableNotifications = useCallback(() => {
    setNotificationsEnabled(false);
    try {
      window.localStorage.setItem(NOTIF_ENABLED_KEY, "0");
    } catch {
      // ignore
    }
    notify({
      tone: "info",
      title: "Notificações pausadas",
    });
  }, [notify]);

  const sendTestNotification = useCallback(async () => {
    if (notificationPermission !== "granted") {
      const ok = await enableNotifications();
      if (!ok) return;
    }
    await dispatchBrowserNotification(
      "Clube do Livro — Tudo certo!",
      "Suas notificações estão funcionando perfeitamente neste dispositivo."
    );
    notify({
      tone: "success",
      title: "Notificação de teste enviada!",
    });
  }, [notificationPermission, enableNotifications, dispatchBrowserNotification, notify]);

  const markAllAlertsRead = useCallback(() => {
    setAlerts((prev) => prev.map((item) => ({ ...item, read: true })));
  }, []);

  const unreadCount = useMemo(
    () => alerts.filter((item) => !item.read).length,
    [alerts]
  );

  const value = useMemo<PwaAndNotificationsContextValue>(
    () => ({
      canInstallPwa: Boolean(deferredPrompt) || isIosBrowser,
      isStandalone,
      isIosBrowser,
      promptInstallPwa,
      notificationPermission,
      notificationsEnabled,
      enableNotifications,
      disableNotifications,
      sendTestNotification,
      alerts,
      unreadCount,
      markAllAlertsRead,
    }),
    [
      deferredPrompt,
      isIosBrowser,
      isStandalone,
      promptInstallPwa,
      notificationPermission,
      notificationsEnabled,
      enableNotifications,
      disableNotifications,
      sendTestNotification,
      alerts,
      unreadCount,
      markAllAlertsRead,
    ]
  );

  return (
    <PwaAndNotificationsContext.Provider value={value}>
      {children}
    </PwaAndNotificationsContext.Provider>
  );
}

export function usePwaAndNotifications() {
  return useContext(PwaAndNotificationsContext);
}
