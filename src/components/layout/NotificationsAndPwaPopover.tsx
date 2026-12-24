"use client";

import React, { useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import {
  Bell,
  BellOff,
  CheckCircle2,
  Download,
  Share,
  Smartphone,
} from "lucide-react";
import { usePwaAndNotifications } from "@/components/providers/PwaAndNotificationsProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { cn, formatRelativeTime } from "@/lib/utils";

export function NotificationsAndPwaPopover() {
  const {
    canInstallPwa,
    isStandalone,
    isIosBrowser,
    promptInstallPwa,
    notificationsEnabled,
    enableNotifications,
    disableNotifications,
    alerts,
    unreadCount,
    markAllAlertsRead,
  } = usePwaAndNotifications();
  const { notify } = useToast();
  const [showInstallTip, setShowInstallTip] = useState(false);

  const handleInstallClick = async () => {
    const res = await promptInstallPwa();
    if (res === "ios-guide" || res === "unavailable") {
      setShowInstallTip(true);
      notify({
        tone: "info",
        title: isIosBrowser
          ? "Instalar no iPhone / iPad"
          : "Instalar aplicativo",
        description: isIosBrowser
          ? 'Toque em "Compartilhar" no Safari e escolha "Adicionar à Tela de Início".'
          : "Use o ícone de instalação na barra de endereço do navegador (Chrome/Edge).",
      });
    }
  };

  return (
    <Popover.Root
      onOpenChange={(open) => {
        if (open && unreadCount > 0) {
          markAllAlertsRead();
        }
      }}
    >
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={
            unreadCount > 0
              ? `Notificações e aplicativo (${unreadCount} novos avisos)`
              : "Notificações e instalação do aplicativo"
          }
          className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-ink-muted transition-colors hover:bg-[var(--surface-alt)] hover:text-ink"
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
          {(unreadCount > 0 || (canInstallPwa && !isStandalone)) && (
            <span
              aria-hidden="true"
              className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[var(--accent)]"
            />
          )}
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          className="editorial-card z-50 w-80 p-4 shadow-xl"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="font-display text-base font-bold text-ink">
              Avisos & App
            </p>
            <button
              type="button"
              onClick={() =>
                notificationsEnabled
                  ? disableNotifications()
                  : enableNotifications()
              }
              className={cn(
                "inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                notificationsEnabled
                  ? "bg-[var(--secondary)] text-secondary-contrast"
                  : "bg-[var(--surface-alt)] text-ink hover:opacity-90"
              )}
            >
              {notificationsEnabled ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Alertas ativos</span>
                </>
              ) : (
                <>
                  <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ativar alertas</span>
                </>
              )}
            </button>
          </div>

          {/* PWA Install Row */}
          {!isStandalone && (
            <div className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)]/60 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                  <Smartphone
                    className="h-4 w-4 shrink-0 text-accent"
                    aria-hidden="true"
                  />
                  <span>Baixar app na tela inicial</span>
                </div>
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg bg-[var(--accent)] px-2.5 py-1 text-xs font-bold text-accent-contrast"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Instalar</span>
                </button>
              </div>

              {showInstallTip && (
                <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-ink-muted">
                  <Share className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {isIosBrowser
                      ? 'No Safari, toque em Compartilhar e selecione "Adicionar à Tela de Início".'
                      : 'No navegador, clique no ícone de instalar na barra de endereço ou no menu "Instalar Clube do Livro".'}
                  </span>
                </p>
              )}
            </div>
          )}

          {/* Alerts list */}
          <div className="mt-3 max-h-56 space-y-2 overflow-y-auto">
            {alerts.length === 0 ? (
              <p className="py-4 text-center text-xs text-ink-muted">
                Tudo tranquilo por aqui. Avisaremos sobre prazos, roleta e conclusões do grupo.
              </p>
            ) : (
              alerts.map((alert) => (
                <div
                  key={alert.id}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-ink">{alert.title}</p>
                    <span className="shrink-0 text-[10px] text-ink-muted">
                      {formatRelativeTime(alert.createdAtIso)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-ink-muted">{alert.body}</p>
                </div>
              ))
            )}
          </div>

          <Popover.Arrow className="fill-[var(--surface)]" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
