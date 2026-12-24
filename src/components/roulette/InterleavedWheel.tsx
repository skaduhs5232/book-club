"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { fireCelebrationConfetti } from "@/lib/confetti";
import {
  BookCheck,
  Dices,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  buildInterleavedRoulette,
  computeWheelRotationDegrees,
} from "@/lib/domain/roulette";
import {
  clearRouletteSpin,
  triggerSynchronizedRouletteSpin,
} from "@/lib/firebase/clubs-service";
import type { Club, ClubMember, WishlistBook } from "@/types/club";
import { EditorialBookCover } from "@/components/ui/EditorialBookCover";
import { MemberAvatar } from "@/components/ui/MemberAvatar";
import { useAppTheme } from "@/components/providers/ThemeProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { cn } from "@/lib/utils";

interface InterleavedWheelProps {
  club: Club;
  currentMember: ClubMember | null;
  activeBooks: WishlistBook[];
  onAdoptWinner: (book: WishlistBook) => void;
}

const WHEEL_COLOR_VARS = [
  "var(--wheel-1)",
  "var(--wheel-2)",
  "var(--wheel-3)",
  "var(--wheel-4)",
  "var(--wheel-5)",
  "var(--wheel-6)",
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArcSlice(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
): string {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
  return [
    "M",
    cx,
    cy,
    "L",
    start.x,
    start.y,
    "A",
    r,
    r,
    0,
    largeArcFlag,
    0,
    end.x,
    end.y,
    "Z",
  ].join(" ");
}

export function InterleavedWheel({
  club,
  currentMember,
  activeBooks,
  onAdoptWinner,
}: InterleavedWheelProps) {
  const { reducedMotion } = useAppTheme();
  const { notify } = useToast();

  const [triggering, setTriggering] = useState(false);
  const [spinningVisual, setSpinningVisual] = useState(false);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [revealedWinnerId, setRevealedWinnerId] = useState<string | null>(null);
  const lastSpinIdRef = useRef<string | null>(null);

  const activeSpin = club.activeRouletteSpin ?? null;

  // Compute interleaved slices: use activeSpin's deterministic snapshot if a spin is active,
  // otherwise compute a deterministic preview from activeBooks ids.
  const interleaved = useMemo(() => {
    if (activeSpin && activeSpin.slicesOrder.length > 0) {
      const byId = new Map(activeBooks.map((b) => [b.id, b]));
      const ordered = activeSpin.slicesOrder
        .map((id) => byId.get(id))
        .filter((item): item is WishlistBook => Boolean(item));
      if (ordered.length === activeBooks.length && ordered.length > 0) {
        return {
          slices: ordered,
          hasNoAdjacentDuplicates: true,
          hasNoCircularWrapDuplicate: true,
        };
      }
    }
    return buildInterleavedRoulette(activeBooks, 20261224);
  }, [activeBooks, activeSpin]);

  const slices = interleaved.slices;

  // Synchronize live spin animation whenever activeSpin changes in Firestore
  useEffect(() => {
    if (!activeSpin) {
      lastSpinIdRef.current = null;
      setRevealedWinnerId(null);
      setSpinningVisual(false);
      return;
    }

    if (lastSpinIdRef.current === activeSpin.spinId) {
      return;
    }
    lastSpinIdRef.current = activeSpin.spinId;

    const winnerIdx = Math.max(
      0,
      slices.findIndex((b) => b.id === activeSpin.winnerBookId)
    );

    if (reducedMotion) {
      const target = computeWheelRotationDegrees({
        sliceCount: slices.length,
        winnerIndex: winnerIdx,
        seed: activeSpin.seed,
        currentRotation: 0,
        extraSpins: 0,
      });
      setRotationDeg(target);
      setSpinningVisual(false);
      setRevealedWinnerId(activeSpin.winnerBookId);
      return;
    }

    setSpinningVisual(true);
    setRevealedWinnerId(null);
    const nextAngle = computeWheelRotationDegrees({
      sliceCount: slices.length,
      winnerIndex: winnerIdx,
      seed: activeSpin.seed,
      currentRotation: rotationDeg,
      extraSpins: 6,
    });
    setRotationDeg(nextAngle);

    const timer = window.setTimeout(() => {
      setSpinningVisual(false);
      setRevealedWinnerId(activeSpin.winnerBookId);
      fireCelebrationConfetti(reducedMotion);
    }, 4300);

    return () => window.clearTimeout(timer);
  }, [activeSpin, slices, reducedMotion]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSpinClick = async () => {
    if (!currentMember || slices.length === 0 || spinningVisual) return;
    setTriggering(true);
    try {
      await triggerSynchronizedRouletteSpin({
        clubId: club.id,
        activeBooks,
        actorUid: currentMember.uid,
        actorName: currentMember.displayName,
      });
    } catch (err) {
      notify({
        tone: "error",
        title: "Não foi possível girar a roleta",
        description: err instanceof Error ? err.message : "Tente novamente.",
      });
    } finally {
      setTriggering(false);
    }
  };

  const handleResetSpin = async () => {
    await clearRouletteSpin(club.id);
  };

  const winningBook = useMemo(
    () => activeBooks.find((b) => b.id === revealedWinnerId) ?? null,
    [activeBooks, revealedWinnerId]
  );

  if (slices.length === 0) {
    return (
      <div className="editorial-card p-6 text-center sm:p-8">
        <Dices
          className="mx-auto h-10 w-10 text-accent"
          aria-hidden="true"
        />
        <h3 className="font-display mt-3 text-xl font-bold text-ink">
          A roleta está esperando indicações
        </h3>
        <p className="mx-auto mt-1 max-w-md text-sm text-ink-muted">
          Assim que os participantes indicarem livros na lista acima, a roleta organiza automaticamente os setores de forma intercalada e justa.
        </p>
      </div>
    );
  }

  const sliceAngle = 360 / slices.length;

  return (
    <section
      aria-labelledby="roulette-heading"
      className="editorial-card p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id="roulette-heading"
            className="font-display text-xl font-bold text-ink sm:text-2xl"
          >
            Roleta Intercalada do Próximo Livro
          </h2>
          <p className="mt-0.5 text-sm text-ink-muted">
            Giro ao vivo sincronizado para todo o clube •{" "}
            {slices.length} {slices.length === 1 ? "livro ativo" : "livros ativos"}
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-alt)] px-3 py-1.5 text-xs font-semibold text-secondary">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          Intercalação justa por participante ativa
        </span>
      </div>

      {/* Winner Celebration Card */}
      {winningBook && !spinningVisual && (
        <div
          role="status"
          aria-live="polite"
          className="mt-5 rounded-2xl border-2 border-[var(--accent)] bg-[var(--surface-alt)]/75 p-4 sm:p-5"
        >
          <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-accent-text uppercase">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>
              Livro sorteado
              {activeSpin?.spunByName
                ? ` (roleta girada por ${activeSpin.spunByName})`
                : ""}
            </span>
          </div>

          <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <EditorialBookCover
                title={winningBook.title}
                author={winningBook.author}
                coverUrl={winningBook.coverUrl}
                size="md"
              />
              <div>
                <h3 className="font-display text-xl font-bold text-ink sm:text-2xl">
                  {winningBook.title}
                </h3>
                <p className="text-sm text-ink-muted">
                  {winningBook.author} • {winningBook.totalPages} páginas
                </p>
                <div className="mt-2 inline-flex items-center gap-2 rounded-full bg-[var(--surface)] px-3 py-1 text-xs font-medium text-ink">
                  <MemberAvatar
                    name={winningBook.addedByName}
                    photoURL={winningBook.addedByPhoto}
                    color={winningBook.addedByColor}
                    size="xs"
                  />
                  <span>Indicação de {winningBook.addedByName}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:shrink-0">
              <button
                type="button"
                onClick={() => onAdoptWinner(winningBook)}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-accent-contrast shadow-sm hover:opacity-95"
              >
                <BookCheck className="h-4 w-4" aria-hidden="true" />
                <span>Definir como leitura atual</span>
              </button>
              <button
                type="button"
                onClick={handleSpinClick}
                disabled={triggering}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold text-ink hover:bg-[var(--surface-alt)]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sortear novamente</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Wheel + Order Transparency Grid */}
      <div className="mt-6 grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
        {/* SVG Wheel */}
        <div className="flex flex-col items-center lg:col-span-7">
          <div className="relative flex items-center justify-center">
            {/* Pointer Needle at 12 o'clock */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-3.5 z-20 flex flex-col items-center"
            >
              <div className="h-7 w-5 rounded-t-full bg-[var(--accent)] shadow-md [clip-path:polygon(0%_0%,100%_0%,50%_100%)]" />
            </div>

            <div className="rounded-full border-4 border-[var(--border)] bg-[var(--surface)] p-2 shadow-lg">
              <svg
                viewBox="0 0 340 340"
                role="img"
                aria-label="Roleta visual com os livros indicados intercalados por participante"
                className="h-72 w-72 sm:h-84 sm:w-84"
                style={{
                  transform: `rotate(${rotationDeg}deg)`,
                  transition:
                    spinningVisual && !reducedMotion
                      ? "transform 4.2s cubic-bezier(0.16, 1, 0.3, 1)"
                      : "transform 300ms ease-out",
                }}
              >
                {slices.length === 1 ? (
                  <g>
                    <circle
                      cx="170"
                      cy="170"
                      r="160"
                      fill="var(--wheel-1)"
                      stroke="var(--border)"
                      strokeWidth="2"
                    />
                    <text
                      x="170"
                      y="115"
                      textAnchor="middle"
                      fill="var(--wheel-ink)"
                      fontSize="13"
                      fontWeight="700"
                    >
                      {slices[0].title.slice(0, 24)}
                    </text>
                  </g>
                ) : (
                  slices.map((book, idx) => {
                    const startAngle = idx * sliceAngle;
                    const endAngle = startAngle + sliceAngle;
                    const midAngle = startAngle + sliceAngle / 2;
                    // Avoid adjacent identical colors even when slices.length % 6 === 1
                    let colorIdx = idx % WHEEL_COLOR_VARS.length;
                    if (
                      idx === slices.length - 1 &&
                      colorIdx === 0 &&
                      slices.length > 1
                    ) {
                      colorIdx = 2;
                    }
                    const fillVar = WHEEL_COLOR_VARS[colorIdx];
                    const labelPos = polarToCartesian(170, 170, 102, midAngle);
                    const shortTitle =
                      book.title.length > 17
                        ? `${book.title.slice(0, 16)}…`
                        : book.title;
                    const firstName = book.addedByName.split(" ")[0];

                    return (
                      <g key={book.id}>
                        <path
                          d={describeArcSlice(170, 170, 162, startAngle, endAngle)}
                          fill={fillVar}
                          stroke="var(--surface)"
                          strokeWidth="2"
                        />
                        <g
                          transform={`translate(${labelPos.x}, ${labelPos.y}) rotate(${midAngle - 90})`}
                        >
                          <text
                            x="0"
                            y="-3"
                            textAnchor="middle"
                            fill="var(--wheel-ink)"
                            fontSize={slices.length > 10 ? "9.5" : "11"}
                            fontWeight="700"
                          >
                            {shortTitle}
                          </text>
                          <text
                            x="0"
                            y="10"
                            textAnchor="middle"
                            fill="var(--wheel-ink)"
                            fontSize="8.5"
                            opacity="0.85"
                          >
                            ({firstName})
                          </text>
                        </g>
                      </g>
                    );
                  })
                )}

                {/* Center Hub */}
                <circle
                  cx="170"
                  cy="170"
                  r="28"
                  fill="var(--surface)"
                  stroke="var(--border)"
                  strokeWidth="3"
                />
                <circle cx="170" cy="170" r="11" fill="var(--accent)" />
              </svg>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleSpinClick}
              disabled={triggering || spinningVisual}
              className="inline-flex min-h-[50px] items-center justify-center gap-2.5 rounded-2xl bg-[var(--accent)] px-7 py-3 text-base font-bold text-accent-contrast shadow-md transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {triggering || spinningVisual ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : (
                <Dices className="h-5 w-5" aria-hidden="true" />
              )}
              <span>
                {spinningVisual ? "Sorteando para o clube..." : "Girar a roleta"}
              </span>
            </button>

            {winningBook && !spinningVisual && (
              <button
                type="button"
                onClick={handleResetSpin}
                className="min-h-[46px] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold text-ink-muted hover:text-ink"
              >
                Limpar resultado
              </button>
            )}
          </div>
        </div>

        {/* Interleaved Slice Order Proof List */}
        <div className="lg:col-span-5">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-alt)]/55 p-4">
            <h3 className="font-display text-base font-bold text-ink">
              Ordem intercalada dos setores
            </h3>
            <p className="mt-0.5 text-xs text-ink-muted">
              As indicações de cada pessoa são embaralhadas e alternadas em round-robin para ninguém ficar agrupado.
            </p>

            <ol className="mt-3 max-h-68 space-y-2 overflow-y-auto pr-1">
              {slices.map((book, idx) => {
                const isWinner =
                  !spinningVisual && revealedWinnerId === book.id;
                return (
                  <li
                    key={book.id}
                    className={cn(
                      "flex items-center justify-between gap-2.5 rounded-lg border px-3 py-2 text-xs",
                      isWinner
                        ? "border-[var(--accent)] bg-[var(--surface)] font-bold"
                        : "border-[var(--border)] bg-[var(--surface)]/80"
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--surface-alt)] text-[10px] font-bold text-ink">
                        {idx + 1}
                      </span>
                      <span className="truncate font-semibold text-ink">
                        {book.title}
                      </span>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--surface-alt)] px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: book.addedByColor }}
                      />
                      {book.addedByName.split(" ")[0]}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
