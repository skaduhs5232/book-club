"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Loader2,
  LogIn,
  LogOut,
  PlusCircle,
} from "lucide-react";
import type { User } from "firebase/auth";
import {
  createClub,
  joinClubByInviteCode,
} from "@/lib/firebase/clubs-service";
import { ThemeQuickSwitcher } from "@/components/ui/ThemeQuickSwitcher";
import { MemberAvatar } from "@/components/ui/MemberAvatar";
import { useToast } from "@/components/providers/ToastProvider";

interface FirstClubOnboardingProps {
  user: User;
  firestoreError: string | null;
  onClubReady: (clubId: string) => void;
  onSignOut: () => void;
}

export function FirstClubOnboarding({
  user,
  firestoreError,
  onClubReady,
  onSignOut,
}: FirstClubOnboardingProps) {
  const { notify } = useToast();
  const [clubName, setClubName] = useState("");
  const [clubDesc, setClubDesc] = useState("");
  const [creating, setCreating] = useState(false);

  const [inviteCode, setInviteCode] = useState("");
  const [joining, setJoining] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clubName.trim()) return;
    setCreating(true);
    try {
      const club = await createClub({
        user,
        name: clubName,
        description: clubDesc,
        maxBooksPerMember: 3,
      });
      notify({
        tone: "success",
        title: `Clube "${club.name}" criado!`,
        description: `Compartilhe o código ${club.inviteCode} com o grupo.`,
      });
      onClubReady(club.id);
    } catch (err) {
      notify({
        tone: "error",
        title: "Erro ao criar clube",
        description:
          err instanceof Error
            ? err.message
            : "Verifique se o Cloud Firestore e as firestore.rules estão ativos.",
      });
    } finally {
      setCreating(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteCode.trim()) return;
    setJoining(true);
    try {
      const clubId = await joinClubByInviteCode({
        rawCode: inviteCode,
        user,
      });
      notify({
        tone: "success",
        title: "Bem-vindo(a) ao clube!",
      });
      onClubReady(clubId);
    } catch (err) {
      notify({
        tone: "error",
        title: "Código inválido ou não encontrado",
        description: err instanceof Error ? err.message : "Confira o código.",
      });
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-ink">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-5 sm:px-6">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent)] text-accent-contrast">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="font-display text-xl font-bold">Clube do Livro</span>
        </div>

        <div className="flex items-center gap-2.5">
          <ThemeQuickSwitcher collapseOnMobile />
          <button
            type="button"
            onClick={onSignOut}
            aria-label="Sair da conta"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-ink-muted hover:text-ink"
          >
            <MemberAvatar
              name={user.displayName || "Leitor"}
              photoURL={user.photoURL}
              size="xs"
            />
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-4xl px-4 pt-4 pb-16 sm:px-6">
        <div className="text-center">
          <h1 className="font-display text-3xl font-bold text-ink sm:text-4xl">
            Olá, {user.displayName?.split(" ")[0] || "leitor(a)"}!
          </h1>
          <p className="mt-2 text-base text-ink-muted">
            Crie o seu primeiro clube do livro ou entre no grupo dos seus amigos com um código de convite.
          </p>
        </div>

        {firestoreError && (
          <div
            role="alert"
            className="editorial-card mt-6 flex items-start gap-3 border-l-4 border-l-[var(--accent)] p-4 text-sm"
          >
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-accent"
              aria-hidden="true"
            />
            <div>
              <p className="font-bold text-ink">
                Aviso de conexão com o Cloud Firestore
              </p>
              <p className="mt-0.5 text-xs text-ink-muted">
                {firestoreError}. Certifique-se de que o banco Firestore foi criado no projeto{" "}
                <code>bookclub-15938</code> e que o arquivo{" "}
                <code>firestore.rules</code> foi publicado na aba Rules.
              </p>
            </div>
          </div>
        )}

        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Create First Club */}
          <section className="editorial-card p-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--surface-alt)] text-accent">
              <PlusCircle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="font-display mt-4 text-xl font-bold text-ink">
              Criar um clube novo
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Você receberá um link e código curto para convidar o grupo no WhatsApp.
            </p>

            <form onSubmit={handleCreate} className="mt-5 space-y-3.5">
              <div>
                <label
                  htmlFor="onboard-club-name"
                  className="block text-xs font-semibold text-ink"
                >
                  Nome do clube *
                </label>
                <input
                  id="onboard-club-name"
                  type="text"
                  required
                  maxLength={80}
                  value={clubName}
                  onChange={(e) => setClubName(e.target.value)}
                  placeholder="Ex.: Clube do Livro da Manu"
                  className="mt-1 min-h-[46px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-base text-ink"
                />
              </div>

              <div>
                <label
                  htmlFor="onboard-club-desc"
                  className="block text-xs font-semibold text-ink"
                >
                  Descrição curta (opcional)
                </label>
                <input
                  id="onboard-club-desc"
                  type="text"
                  maxLength={140}
                  value={clubDesc}
                  onChange={(e) => setClubDesc(e.target.value)}
                  placeholder="Ex.: Leituras mensais e café aos domingos"
                  className="mt-1 min-h-[46px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm text-ink"
                />
              </div>

              <button
                type="submit"
                disabled={creating || !clubName.trim()}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-3 text-sm font-bold text-accent-contrast shadow-xs hover:opacity-95 disabled:opacity-50"
              >
                {creating && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                <span>Criar meu clube</span>
              </button>
            </form>
          </section>

          {/* Join Existing Club */}
          <section className="editorial-card flex flex-col justify-between p-6">
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--surface-alt)] text-secondary">
                <LogIn className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="font-display mt-4 text-xl font-bold text-ink">
                Já tenho um código de convite
              </h2>
              <p className="mt-1 text-sm text-ink-muted">
                Digite o código de 6 letras/números enviado por quem criou o clube.
              </p>

              <form onSubmit={handleJoin} className="mt-5 space-y-3.5">
                <div>
                  <label
                    htmlFor="onboard-invite-code"
                    className="block text-xs font-semibold text-ink"
                  >
                    Código do clube *
                  </label>
                  <input
                    id="onboard-invite-code"
                    type="text"
                    required
                    maxLength={10}
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                    placeholder="Ex.: LEIA27"
                    className="mt-1 min-h-[46px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 font-mono text-base font-bold tracking-widest text-ink uppercase"
                  />
                </div>

                <button
                  type="submit"
                  disabled={joining || !inviteCode.trim()}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--secondary)] px-5 py-3 text-sm font-bold text-secondary-contrast shadow-xs hover:opacity-95 disabled:opacity-50"
                >
                  {joining && (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  )}
                  <span>Entrar no clube</span>
                </button>
              </form>
            </div>

            <p className="mt-6 text-xs text-ink-muted">
              Dica: se alguém te mandou um link direto <code>/convite/...</code>, basta abrir o link para entrar automaticamente.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
