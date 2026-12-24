"use client";

import React, { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  BookmarkCheck,
  Check,
  Flame,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import {
  calculateProgressPercent,
  getReadingStageLabel,
} from "@/lib/domain/pace";
import { updateMemberProgress } from "@/lib/firebase/clubs-service";
import { fireCelebrationConfetti } from "@/lib/confetti";
import { useAppTheme } from "@/components/providers/ThemeProvider";
import {
  VIBE_OPTIONS,
  type Club,
  type ClubMember,
  type VibeTagId,
} from "@/types/club";
import { useToast } from "@/components/providers/ToastProvider";
import { cn } from "@/lib/utils";

interface UpdatePageDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  club: Club;
  member: ClubMember;
}

export function UpdatePageDialog({
  open,
  onOpenChange,
  club,
  member,
}: UpdatePageDialogProps) {
  const { notify } = useToast();
  const { reducedMotion } = useAppTheme();
  const cycle = club.currentCycle;
  const totalPages = cycle?.book.totalPages ?? 1;

  const [inputMode, setInputMode] = useState<"page" | "percent">("page");
  const [rawValue, setRawValue] = useState<string>(String(member.currentPage));
  const [selectedVibe, setSelectedVibe] = useState<VibeTagId | null>(
    member.lastVibe ?? null
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setInputMode("page");
      setRawValue(String(member.currentPage));
      setSelectedVibe(member.lastVibe ?? null);
    }
  }, [open, member.currentPage, member.lastVibe]);

  if (!cycle) return null;

  const parsedNumber = Number.parseFloat(rawValue);
  const computedPage =
    !Number.isFinite(parsedNumber)
      ? NaN
      : inputMode === "page"
        ? Math.round(parsedNumber)
        : Math.round((parsedNumber / 100) * totalPages);

  const isOutOfBounds =
    Number.isFinite(computedPage) &&
    (computedPage < 0 || computedPage > totalPages);
  const isValid =
    Number.isFinite(computedPage) &&
    computedPage >= 0 &&
    computedPage <= totalPages;

  const previewPercent = isValid
    ? calculateProgressPercent(computedPage, totalPages)
    : member.progressPercent;

  const applyQuickDelta = (deltaPages: number) => {
    const base = isValid ? computedPage : member.currentPage;
    const nextPage = Math.min(totalPages, Math.max(0, base + deltaPages));
    setInputMode("page");
    setRawValue(String(nextPage));
  };

  const applyFinishBook = () => {
    setInputMode("page");
    setRawValue(String(totalPages));
    setSelectedVibe("ready_for_meeting");
  };

  const handleModeSwitch = (nextMode: "page" | "percent") => {
    if (nextMode === inputMode) return;
    if (nextMode === "percent") {
      const pct = isValid
        ? calculateProgressPercent(computedPage, totalPages)
        : member.progressPercent;
      setRawValue(String(pct));
    } else {
      const pg = isValid ? computedPage : member.currentPage;
      setRawValue(String(pg));
    }
    setInputMode(nextMode);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) return;

    setSaving(true);
    try {
      const res = await updateMemberProgress({
        clubId: club.id,
        cycleId: cycle.cycleId,
        totalPages,
        member,
        newPage: computedPage,
        vibeTag: selectedVibe,
      });

      if (res.progressPercent >= 100) {
        fireCelebrationConfetti(reducedMotion);
      }

      notify({
        tone: "success",
        title:
          res.progressPercent >= 100
            ? "Parabéns! Livro 100% concluído!"
            : `Progresso atualizado para ${res.progressPercent}%`,
        description: `Página ${res.clampedPage} de ${totalPages} salva na trilha do clube.`,
      });
      onOpenChange(false);
    } catch (err) {
      notify({
        tone: "error",
        title: "Erro ao salvar progresso",
        description: err instanceof Error ? err.message : "Tente novamente.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs" />
        <Dialog.Content className="editorial-card fixed inset-x-3 bottom-3 z-50 mx-auto max-h-[90dvh] max-w-md overflow-y-auto p-5 sm:inset-auto sm:top-1/2 sm:left-1/2 sm:w-full sm:-translate-x-1/2 sm:-translate-y-1/2 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="font-display text-xl font-bold text-ink">
                Em que página você parou?
              </Dialog.Title>
              <Dialog.Description className="mt-0.5 text-sm text-ink-muted">
                Anteriormente na{" "}
                <strong className="text-ink">
                  página {member.currentPage}
                </strong>{" "}
                de {totalPages} ({member.progressPercent}%)
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Fechar atualização de página"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-[var(--surface-alt)] hover:text-ink"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {/* Mode Switch */}
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[var(--surface-alt)] p-1">
              <button
                type="button"
                onClick={() => handleModeSwitch("page")}
                className={cn(
                  "min-h-[42px] rounded-lg px-3 text-xs font-semibold transition-colors",
                  inputMode === "page"
                    ? "bg-[var(--surface)] text-ink shadow-xs"
                    : "text-ink-muted hover:text-ink"
                )}
              >
                Informar página
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch("percent")}
                className={cn(
                  "min-h-[42px] rounded-lg px-3 text-xs font-semibold transition-colors",
                  inputMode === "percent"
                    ? "bg-[var(--surface)] text-ink shadow-xs"
                    : "text-ink-muted hover:text-ink"
                )}
              >
                Informar % (e-book)
              </button>
            </div>

            {/* Big Numeric Input */}
            <div>
              <label htmlFor="progress-number-input" className="sr-only">
                {inputMode === "page" ? "Página atual" : "Percentual lido"}
              </label>
              <div className="relative flex items-center">
                <input
                  id="progress-number-input"
                  type="number"
                  inputMode="numeric"
                  autoFocus
                  min={0}
                  max={inputMode === "page" ? totalPages : 100}
                  value={rawValue}
                  onChange={(e) => setRawValue(e.target.value)}
                  className={cn(
                    "font-display min-h-[58px] w-full rounded-xl border bg-[var(--surface)] px-4 pr-24 text-2xl font-bold text-ink",
                    isOutOfBounds
                      ? "border-red-500"
                      : "border-[var(--border)]"
                  )}
                />
                <span className="pointer-events-none absolute right-4 text-sm font-medium text-ink-muted">
                  {inputMode === "page" ? `/ ${totalPages} págs` : "% lido"}
                </span>
              </div>

              {isOutOfBounds && (
                <p
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400"
                >
                  {inputMode === "page"
                    ? `Digite uma página entre 0 e ${totalPages}.`
                    : "Digite um percentual entre 0% e 100%."}
                </p>
              )}
            </div>

            {/* Quick increment pills (Fitts's Law >= 44px) */}
            <div className="grid grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => applyQuickDelta(10)}
                className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--surface-alt)]/70 px-2 text-xs font-semibold text-ink hover:bg-[var(--surface-alt)]"
              >
                +10 págs
              </button>
              <button
                type="button"
                onClick={() => applyQuickDelta(25)}
                className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--surface-alt)]/70 px-2 text-xs font-semibold text-ink hover:bg-[var(--surface-alt)]"
              >
                +25 págs
              </button>
              <button
                type="button"
                onClick={() => applyQuickDelta(50)}
                className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--surface-alt)]/70 px-2 text-xs font-semibold text-ink hover:bg-[var(--surface-alt)]"
              >
                +50 págs
              </button>
              <button
                type="button"
                onClick={applyFinishBook}
                className="min-h-[44px] rounded-xl border border-[var(--secondary)]/40 bg-[var(--secondary)] px-2 text-xs font-semibold text-secondary-contrast"
              >
                Concluí!
              </button>
            </div>

            {/* Live Preview Bar */}
            <div className="rounded-xl bg-[var(--surface-alt)]/70 p-3">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-ink">
                  Status: {getReadingStageLabel(previewPercent)}
                </span>
                <span className="text-accent-text">
                  {previewPercent}% concluído
                </span>
              </div>
              <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-[var(--border)]">
                <div
                  className="h-full rounded-full bg-[var(--accent)] transition-all duration-200"
                  style={{ width: `${previewPercent}%` }}
                />
              </div>
            </div>

            {/* Optional Spoiler-Free Vibe Tag */}
            <div>
              <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
                <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                Como está a leitura? (opcional e sem spoilers)
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {VIBE_OPTIONS.map((vibe) => {
                  const active = selectedVibe === vibe.id;
                  return (
                    <button
                      key={vibe.id}
                      type="button"
                      onClick={() =>
                        setSelectedVibe((prev) =>
                          prev === vibe.id ? null : vibe.id
                        )
                      }
                      className={cn(
                        "flex min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors",
                        active
                          ? "border-[var(--accent)] bg-[var(--surface-alt)] font-semibold text-ink"
                          : "border-[var(--border)] bg-[var(--surface)] text-ink-muted hover:text-ink"
                      )}
                    >
                      <span className="line-clamp-1">{vibe.shortLabel}</span>
                      {active ? (
                        <Check
                          className="h-3.5 w-3.5 shrink-0 text-accent"
                          aria-hidden="true"
                        />
                      ) : (
                        <Flame
                          className="h-3.5 w-3.5 shrink-0 opacity-30"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={saving || !isValid}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-3 text-base font-semibold text-accent-contrast shadow-sm transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : (
                <BookmarkCheck className="h-5 w-5" aria-hidden="true" />
              )}
              <span>Salvar minha página</span>
            </button>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
