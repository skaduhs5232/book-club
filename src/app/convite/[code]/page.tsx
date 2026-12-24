"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { BookOpen, Loader2, Users } from "lucide-react";
import {
  getInvitePreview,
  joinClubByInviteCode,
} from "@/lib/firebase/clubs-service";
import type { InvitePreview } from "@/types/club";
import { useAuth } from "@/components/providers/AuthProvider";
import { useClub } from "@/components/providers/ClubProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { ThemeQuickSwitcher } from "@/components/ui/ThemeQuickSwitcher";

export default function InvitePage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const { user, loading: authLoading, signInWithGoogle, signingIn } = useAuth();
  const { setActiveClubId } = useClub();
  const { notify } = useToast();

  const rawCode = (params?.code ?? "").toUpperCase();
  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(true);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    let active = true;
    if (!rawCode) {
      setLoadingPreview(false);
      return;
    }
    getInvitePreview(rawCode)
      .then((res) => {
        if (active) setPreview(res);
      })
      .catch(() => {
        if (active) setPreview(null);
      })
      .finally(() => {
        if (active) setLoadingPreview(false);
      });
    return () => {
      active = false;
    };
  }, [rawCode]);

  const handleAcceptInvite = async () => {
    let currentUser = user;
    if (!currentUser) {
      currentUser = await signInWithGoogle();
      if (!currentUser) return;
    }

    setJoining(true);
    try {
      const clubId = await joinClubByInviteCode({
        rawCode,
        user: currentUser,
      });
      setActiveClubId(clubId);
      notify({
        tone: "success",
        title: `Você entrou em ${preview?.clubName || "seu novo clube"}!`,
      });
      router.push("/");
    } catch (err) {
      notify({
        tone: "error",
        title: "Não foi possível aceitar o convite",
        description: err instanceof Error ? err.message : "Tente novamente.",
      });
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-ink">
      <header className="mx-auto flex max-w-4xl items-center justify-between px-4 py-5 sm:px-6">
        <button
          type="button"
          onClick={() => router.push("/")}
          className="flex items-center gap-2.5"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent)] text-accent-contrast">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="font-display text-xl font-bold">Clube do Livro</span>
        </button>
        <ThemeQuickSwitcher collapseOnMobile />
      </header>

      <main id="main-content" className="mx-auto max-w-lg px-4 pt-8 pb-20 sm:px-6">
        <div className="editorial-card p-6 text-center sm:p-8">
          {loadingPreview || authLoading ? (
            <div className="flex flex-col items-center py-8">
              <Loader2
                className="h-8 w-8 animate-spin text-accent"
                aria-hidden="true"
              />
              <p className="mt-3 text-sm text-ink-muted">
                Buscando dados do convite...
              </p>
            </div>
          ) : preview ? (
            <>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-alt)] px-3.5 py-1 text-xs font-semibold text-accent-text">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                Convite para participar • {preview.memberCount} membro(s)
              </span>

              <h1 className="font-display mt-4 text-2xl font-bold text-ink sm:text-3xl">
                {preview.clubName}
              </h1>

              {preview.description && (
                <p className="mt-2 text-sm text-ink-muted">
                  {preview.description}
                </p>
              )}

              <p className="mt-4 rounded-xl bg-[var(--surface-alt)]/70 py-2 font-mono text-xs font-bold tracking-widest text-ink-muted">
                CÓDIGO: {preview.inviteCode}
              </p>

              <button
                type="button"
                onClick={handleAcceptInvite}
                disabled={joining || signingIn}
                className="mt-6 inline-flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-xl bg-[var(--accent)] px-6 py-3 text-base font-bold text-accent-contrast shadow-md hover:opacity-95 disabled:opacity-60"
              >
                {(joining || signingIn) && (
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                )}
                <span>
                  {user
                    ? "Entrar neste clube agora"
                    : "Entrar com Google e participar"}
                </span>
              </button>
            </>
          ) : (
            <>
              <h1 className="font-display text-2xl font-bold text-ink">
                Convite não encontrado
              </h1>
              <p className="mt-2 text-sm text-ink-muted">
                O código <strong>{rawCode}</strong> não corresponde a um clube ativo ou ainda não foi sincronizado.
              </p>
              <button
                type="button"
                onClick={() => router.push("/")}
                className="mt-6 inline-flex min-h-[46px] items-center justify-center rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-accent-contrast"
              >
                Ir para a página inicial
              </button>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
