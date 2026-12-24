"use client";

import React, { useState } from "react";
import {
  BookmarkPlus,
  CalendarClock,
  Calculator,
  ClockAlert,
} from "lucide-react";
import { evaluateReadingPace } from "@/lib/domain/pace";
import type { ClubMember, CurrentReadingCycle } from "@/types/club";

interface PaceAlertBannerProps {
  cycle: CurrentReadingCycle;
  member: ClubMember;
  onUpdatePage: () => void;
  onRequestExtension: () => void;
}

export function PaceAlertBanner({
  cycle,
  member,
  onUpdatePage,
  onRequestExtension,
}: PaceAlertBannerProps) {
  const [showSimulator, setShowSimulator] = useState(false);

  const evaluation = evaluateReadingPace({
    currentPage: member.currentPage,
    totalPages: cycle.book.totalPages,
    startDateIso: cycle.startDateIso,
    deadlineDateIso: cycle.deadlineDateIso,
  });

  if (!evaluation.shouldAlert) return null;

  const extraWeekPagesPerDay = Math.ceil(
    evaluation.pagesRemaining / Math.max(1, Math.max(0, evaluation.daysRemaining) + 7)
  );

  return (
    <aside
      role="region"
      aria-label="Aviso amigável de ritmo de leitura"
      className="editorial-card border-l-4 border-l-[var(--accent)] p-4 sm:p-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--surface-alt)] text-accent">
            <ClockAlert className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h3 className="font-display text-base font-bold text-ink sm:text-lg">
              {evaluation.headline}
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-ink-muted">
              {evaluation.message}
            </p>

            {showSimulator && (
              <div className="mt-3 rounded-xl bg-[var(--surface-alt)] p-3 text-xs text-ink">
                <p className="font-semibold">Plano gentil de leitura:</p>
                <ul className="mt-1.5 space-y-1 text-ink-muted">
                  <li>
                    • No prazo atual: cerca de{" "}
                    <strong className="text-ink">
                      {evaluation.suggestedPagesPerDay} páginas/dia
                    </strong>{" "}
                    ({evaluation.pagesRemaining} páginas restantes).
                  </li>
                  <li>
                    • Com +1 semana de prazo: cai para apenas{" "}
                    <strong className="text-ink">
                      {extraWeekPagesPerDay} páginas/dia
                    </strong>
                    .
                  </li>
                </ul>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
          <button
            type="button"
            onClick={onUpdatePage}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-accent-contrast shadow-xs hover:opacity-95"
          >
            <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
            <span>Atualizar página</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSimulator((prev) => !prev)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold text-ink hover:bg-[var(--surface-alt)]"
          >
            <Calculator className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>{showSimulator ? "Ocultar ritmo" : "Ver páginas/dia"}</span>
          </button>

          <button
            type="button"
            onClick={onRequestExtension}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3.5 py-2 text-xs font-semibold text-ink hover:opacity-90"
          >
            <CalendarClock className="h-4 w-4 text-secondary" aria-hidden="true" />
            <span>Pedir mais tempo</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
