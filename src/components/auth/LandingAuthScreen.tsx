"use client";

import React from "react";
import {
  BookOpen,
  CalendarHeart,
  Dices,
  Loader2,
  Users,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { ThemeQuickSwitcher } from "@/components/ui/ThemeQuickSwitcher";

export function LandingAuthScreen() {
  const { signInWithGoogle, signingIn } = useAuth();

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-ink">
      {/* Top Bar */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent)] text-accent-contrast shadow-xs">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="font-display text-xl font-bold tracking-tight">
            Clube do Livro
          </span>
        </div>

        <ThemeQuickSwitcher collapseOnMobile />
      </header>

      {/* Editorial Hero */}
      <main id="main-content" className="mx-auto max-w-5xl px-4 pt-8 pb-20 sm:px-6 sm:pt-14">
        <div className="editorial-card overflow-hidden p-6 sm:p-12">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full bg-[var(--surface-alt)] px-4 py-1.5 text-xs font-semibold text-accent-text">
              Leitura compartilhada entre encontros • Sem spoilers
            </span>

            <h1 className="font-display mt-5 text-3xl font-bold leading-tight tracking-tight text-ink sm:text-5xl">
              Acompanhem cada capítulo juntos, guardem a conversa para o encontro.
            </h1>

            <p className="mt-4 text-base leading-relaxed text-ink-muted sm:text-lg">
              Veja em que ponto do livro cada amigo está numa trilha visual acolhedora, combinem prazos sem pressão e sorteiem a próxima leitura numa roleta intercalada justa.
            </p>

            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => signInWithGoogle()}
                disabled={signingIn}
                className="inline-flex min-h-[52px] w-full items-center justify-center gap-3 rounded-2xl bg-[var(--accent)] px-7 py-3.5 text-base font-bold text-accent-contrast shadow-md transition-opacity hover:opacity-95 disabled:opacity-60 sm:w-auto"
              >
                {signingIn ? (
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                ) : (
                  <svg
                    className="h-5 w-5"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      fill="currentColor"
                      d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                    />
                  </svg>
                )}
                <span>Entrar com Google</span>
              </button>
            </div>

            <p className="mt-3 text-xs text-ink-muted">
              Crie seu clube em segundos ou entre com o link de convite dos seus amigos.
            </p>
          </div>

          {/* 3 Feature Pillars */}
          <div className="mt-12 grid grid-cols-1 gap-4 border-t border-[var(--border)] pt-8 sm:grid-cols-3">
            <div className="rounded-xl bg-[var(--surface-alt)]/60 p-5">
              <Users className="h-6 w-6 text-accent" aria-hidden="true" />
              <h2 className="font-display mt-3 text-lg font-bold text-ink">
                Trilha Coletiva
              </h2>
              <p className="mt-1 text-sm text-ink-muted">
                Atualize sua página em 1 toque e veja os avatares do clube avançando juntos até o fim do livro.
              </p>
            </div>

            <div className="rounded-xl bg-[var(--surface-alt)]/60 p-5">
              <CalendarHeart className="h-6 w-6 text-secondary" aria-hidden="true" />
              <h2 className="font-display mt-3 text-lg font-bold text-ink">
                Prazos & Avisos Gentis
              </h2>
              <p className="mt-1 text-sm text-ink-muted">
                Sugestão automática de páginas por dia e pedidos colaborativos de mais tempo quando a rotina aperta.
              </p>
            </div>

            <div className="rounded-xl bg-[var(--surface-alt)]/60 p-5">
              <Dices className="h-6 w-6 text-accent" aria-hidden="true" />
              <h2 className="font-display mt-3 text-lg font-bold text-ink">
                Roleta Intercalada
              </h2>
              <p className="mt-1 text-sm text-ink-muted">
                Sorteio ao vivo sincronizado que distribui as indicações em round-robin sem repetir a mesma pessoa lado a lado.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
