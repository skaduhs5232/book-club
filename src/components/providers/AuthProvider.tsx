"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from "firebase/auth";
import {
  createGoogleProvider,
  getFirebaseAuth,
  isFirebaseConfigured,
} from "@/lib/firebase/client";
import {
  getUserProfile,
  syncUserProfile,
} from "@/lib/firebase/clubs-service";
import { useAppTheme } from "@/components/providers/ThemeProvider";
import { useToast } from "@/components/providers/ToastProvider";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  signingIn: boolean;
  signInWithGoogle: () => Promise<User | null>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  signingIn: false,
  signInWithGoogle: async () => null,
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const { setThemeId } = useAppTheme();
  const { notify } = useToast();

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setLoading(false);
      return;
    }
    const auth = getFirebaseAuth();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setLoading(false);
      if (nextUser) {
        try {
          const profile = await getUserProfile(nextUser.uid);
          if (profile?.preferredTheme) {
            setThemeId(profile.preferredTheme);
          }
          await syncUserProfile(nextUser);
        } catch {
          // Firestore rules or first-time setup might still be initializing
        }
      }
    });
    return () => unsub();
  }, [setThemeId]);

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    if (!isFirebaseConfigured) {
      notify({
        tone: "error",
        title: "Firebase não configurado",
        description: "Verifique as variáveis NEXT_PUBLIC_FIREBASE_* no ambiente.",
      });
      return null;
    }
    setSigningIn(true);
    try {
      const auth = getFirebaseAuth();
      const result = await signInWithPopup(auth, createGoogleProvider());
      notify({
        tone: "success",
        title: `Bem-vindo(a), ${result.user.displayName?.split(" ")[0] || "leitor(a)"}!`,
        description: "Sua conta Google foi conectada ao Clube do Livro.",
      });
      return result.user;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? "";
      if (code === "auth/popup-closed-by-user") {
        return null;
      }
      if (code === "auth/unauthorized-domain") {
        notify({
          tone: "error",
          title: "Domínio não autorizado no Firebase",
          description:
            "Adicione este domínio em Firebase Console → Authentication → Settings → Authorized domains.",
        });
      } else if (code === "auth/operation-not-allowed") {
        notify({
          tone: "error",
          title: "Login Google desativado no Firebase",
          description:
            "Ative o provedor Google em Firebase Console → Authentication → Sign-in method.",
        });
      } else {
        notify({
          tone: "error",
          title: "Não foi possível entrar com Google",
          description:
            err instanceof Error ? err.message : "Tente novamente em instantes.",
        });
      }
      return null;
    } finally {
      setSigningIn(false);
    }
  }, [notify]);

  const signOut = useCallback(async () => {
    if (!isFirebaseConfigured) return;
    await firebaseSignOut(getFirebaseAuth());
    notify({
      tone: "info",
      title: "Sessão encerrada",
      description: "Até a próxima leitura!",
    });
  }, [notify]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      signingIn,
      signInWithGoogle,
      signOut,
    }),
    [user, loading, signingIn, signInWithGoogle, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
