"use client";

import React, { useState } from "react";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import {
  BookOpen,
  BookmarkCheck,
  Calendar,
  CheckCircle2,
  Clock,
  Coffee,
  Dices,
  ExternalLink,
  Flame,
  Heart,
  ListPlus,
  Loader2,
  MapPin,
  PenSquare,
  Plus,
  Share2,
  Sparkles,
  ThumbsUp,
} from "lucide-react";
import {
  VIBE_OPTIONS,
  type Club,
  type ClubMember,
  type ProgressCheckin,
  type ReactionKey,
  type WishlistBook,
} from "@/types/club";
import {
  completeMeetingAndUnlockRoulette,
  toggleCheckinReaction,
} from "@/lib/firebase/clubs-service";
import { fireCelebrationConfetti } from "@/lib/confetti";
import { CollectiveReadingTrack } from "@/components/dashboard/CollectiveReadingTrack";
import { PaceAlertBanner } from "@/components/dashboard/PaceAlertBanner";
import { EditorialBookCover } from "@/components/ui/EditorialBookCover";
import { MemberAvatar } from "@/components/ui/MemberAvatar";
import { useAppTheme } from "@/components/providers/ThemeProvider";
import { useToast } from "@/components/providers/ToastProvider";
import {
  cn,
  formatFullDate,
  formatRelativeTime,
  isExternalUrl,
} from "@/lib/utils";

interface ClubDashboardViewProps {
  club: Club;
  members: ClubMember[];
  currentMember: ClubMember | null;
  isLeader: boolean;
  wishlist: WishlistBook[];
  checkins: ProgressCheckin[];
  onOpenUpdatePage: () => void;
  onOpenSetupBook: (mode: "new_cycle" | "edit_current") => void;
  onOpenAddWishlist: () => void;
  onNavigateTab: (tab: "schedule" | "roulette" | "clubs") => void;
}

const REACTION_META: Array<{
  key: ReactionKey;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: "clap", label: "Incentivar", Icon: ThumbsUp },
  { key: "coffee", label: "Café literário", Icon: Coffee },
  { key: "heart", label: "Amei", Icon: Heart },
  { key: "fire", label: "Ritmo ótimo", Icon: Flame },
];

function getCountdownLabel(deadlineIso: string): string {
  const diffMs = new Date(deadlineIso).getTime() - Date.now();
  if (Number.isNaN(diffMs)) return "";
  const days = Math.ceil(diffMs / 86_400_000);
  if (days < 0) return `Prazo encerrou há ${Math.abs(days)}d`;
  if (days === 0) return "Encontro hoje!";
  if (days === 1) return "Falta 1 dia";
  return `Faltam ${days} dias`;
}

export function ClubDashboardView({
  club,
  members,
  currentMember,
  isLeader,
  wishlist,
  checkins,
  onOpenUpdatePage,
  onOpenSetupBook,
  onOpenAddWishlist,
  onNavigateTab,
}: ClubDashboardViewProps) {
  const { notify } = useToast();
  const { reducedMotion } = useAppTheme();
  const [confirmFinishOpen, setConfirmFinishOpen] = useState(false);
  const [finishing, setFinishing] = useState(false);

  const cycle = club.currentCycle;
  const activeWishlist = wishlist.filter((b) => b.status === "active");

  const handleCopyInvite = async () => {
    const inviteUrl = `${window.location.origin}/convite/${club.inviteCode}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      notify({
        tone: "success",
        title: "Convite copiado!",
        description: `Código ${club.inviteCode} pronto para enviar ao grupo.`,
      });
    } catch {
      notify({
        tone: "info",
        title: `Código: ${club.inviteCode}`,
        description: inviteUrl,
      });
    }
  };

  const handleReaction = async (checkinId: string, reaction: ReactionKey) => {
    if (!currentMember) return;
    try {
      await toggleCheckinReaction({
        clubId: club.id,
        checkinId,
        reaction,
        uid: currentMember.uid,
      });
    } catch {
      // ignore
    }
  };

  const handleFinishMeeting = async () => {
    if (!isLeader || !cycle) return;
    setFinishing(true);
    try {
      await completeMeetingAndUnlockRoulette({
        club,
        members,
        wishlist,
      });
      fireCelebrationConfetti(reducedMotion);
      setConfirmFinishOpen(false);
      notify({
        tone: "success",
        title: "Encontro finalizado!",
        description:
          "O livro foi guardado na Estante e a roleta já está liberada para o próximo sorteio.",
      });
      if (activeWishlist.length > 0) {
        onNavigateTab("roulette");
      }
    } catch (err) {
      notify({
        tone: "error",
        title: "Não foi possível finalizar o encontro",
        description: err instanceof Error ? err.message : "Tente novamente.",
      });
    } finally {
      setFinishing(false);
    }
  };

  // =========================================================================
  // STAGE 1: Guided First Step / Between Cycles (No active reading yet)
  // =========================================================================
  if (!cycle) {
    return (
      <div className="mx-auto max-w-3xl space-y-5">
        {activeWishlist.length > 0 ? (
          <section className="editorial-card p-6 text-center sm:p-9">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-alt)] px-3.5 py-1 text-xs font-semibold text-accent-text">
              <Dices className="h-3.5 w-3.5" aria-hidden="true" />
              Roleta liberada • {activeWishlist.length}{" "}
              {activeWishlist.length === 1 ? "livro na lista" : "livros na lista"}
            </span>

            <h1 className="font-display mt-3 text-2xl font-bold text-ink sm:text-3xl">
              Qual livro {club.name} vai ler agora?
            </h1>
            <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
              A lista do grupo já tem sugestões prontas. Girem a roleta intercalada para sortear a leitura ou adicionem mais livros antes de girar.
            </p>

            <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => onNavigateTab("roulette")}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-6 py-3 text-sm font-bold text-accent-contrast shadow-sm hover:opacity-95 sm:w-auto"
              >
                <Dices className="h-4 w-4" aria-hidden="true" />
                <span>Abrir roleta e sortear</span>
              </button>

              <button
                type="button"
                onClick={onOpenAddWishlist}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 py-3 text-sm font-semibold text-ink hover:bg-[var(--surface-alt)] sm:w-auto"
              >
                <Plus className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>Adicionar mais à lista</span>
              </button>
            </div>
          </section>
        ) : (
          <section className="editorial-card p-6 sm:p-9">
            <div className="text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-alt)] px-3.5 py-1 text-xs font-semibold text-accent-text">
                Primeiro passo do clube
              </span>
              <h1 className="font-display mt-3 text-2xl font-bold text-ink sm:text-3xl">
                Como vocês querem escolher o livro?
              </h1>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-ink-muted">
                Montem uma lista colaborativa para sortear na roleta ou escolham direto um único livro para começar hoje.
              </p>
            </div>

            <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Option A: Build a list & spin roulette */}
              <div className="flex flex-col justify-between rounded-2xl border-2 border-[var(--accent)]/50 bg-[var(--surface-alt)]/45 p-5">
                <div>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent)] text-accent-contrast">
                    <ListPlus className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h2 className="font-display mt-3.5 text-lg font-bold text-ink">
                    Montar lista e sortear
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                    Cada pessoa indica livros que quer ler e a roleta intercalada sorteia por qual começar.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onOpenAddWishlist}
                  className="mt-5 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-bold text-accent-contrast shadow-xs hover:opacity-95"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Criar lista de livros</span>
                </button>
              </div>

              {/* Option B: Pick a single book directly */}
              <div className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
                <div>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--surface-alt)] text-secondary">
                    <BookOpen className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h2 className="font-display mt-3.5 text-lg font-bold text-ink">
                    Começar com livro único
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                    Já decidiram a leitura? Cadastre o livro e a data do encontro para abrir a trilha.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenSetupBook("new_cycle")}
                  className="mt-5 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-4 py-2.5 text-sm font-semibold text-ink hover:opacity-90"
                >
                  <BookOpen className="h-4 w-4 text-accent" aria-hidden="true" />
                  <span>Escolher livro único</span>
                </button>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-center border-t border-[var(--border)] pt-4">
              <button
                type="button"
                onClick={handleCopyInvite}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold text-ink-muted hover:bg-[var(--surface-alt)] hover:text-ink"
              >
                <Share2 className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
                <span>Convidar amigos para {club.name} ({club.inviteCode})</span>
              </button>
            </div>
          </section>
        )}
      </div>
    );
  }

  // =========================================================================
  // STAGE 2: Active Reading Cycle
  // =========================================================================
  const cycleCheckins = checkins.filter((c) => c.cycleId === cycle.cycleId);
  const countdownText = getCountdownLabel(cycle.deadlineDateIso);

  return (
    <div className="space-y-5">
      {currentMember && (
        <PaceAlertBanner
          cycle={cycle}
          member={currentMember}
          onUpdatePage={onOpenUpdatePage}
          onRequestExtension={() => onNavigateTab("schedule")}
        />
      )}

      {/* Clean Editorial Book Card */}
      <section
        aria-labelledby="current-book-heading"
        className="editorial-card p-5 sm:p-7"
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <EditorialBookCover
            title={cycle.book.title}
            author={cycle.book.author}
            coverUrl={cycle.book.coverUrl}
            size="lg"
            className="mx-auto sm:mx-0"
          />

          <div className="min-w-0 flex-1 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              {countdownText && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--secondary)] px-3 py-1 text-xs font-semibold text-secondary-contrast">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {countdownText}
                </span>
              )}
              <span className="text-xs font-medium text-ink-muted">
                {cycle.book.totalPages} páginas
              </span>

              {isLeader && (
                <button
                  type="button"
                  onClick={() => onOpenSetupBook("edit_current")}
                  aria-label="Editar livro ou encontro"
                  className="ml-auto hidden h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-[var(--surface-alt)] hover:text-ink sm:inline-flex"
                >
                  <PenSquare className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <h1
              id="current-book-heading"
              className="font-display mt-2 text-2xl font-bold leading-tight text-ink sm:text-3xl"
            >
              {cycle.book.title}
            </h1>
            <p className="mt-0.5 text-sm text-ink-muted">{cycle.book.author}</p>

            {/* Single-line Clean Meeting Summary */}
            <div className="mt-3.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-ink-muted sm:justify-start">
              <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                <Calendar className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                {formatFullDate(cycle.meeting.dateIso)} às{" "}
                {cycle.meeting.timeLabel}
              </span>

              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
                {isExternalUrl(cycle.meeting.locationOrLink) ? (
                  <a
                    href={cycle.meeting.locationOrLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-accent-text underline"
                  >
                    Sala online
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                ) : (
                  <span>{cycle.meeting.locationOrLink}</span>
                )}
              </span>
            </div>

            {/* Focused Actions: Primary Page Update + Leader Finish Meeting */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
              {currentMember && (
                <button
                  type="button"
                  onClick={onOpenUpdatePage}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-bold text-accent-contrast shadow-xs hover:opacity-95"
                >
                  <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
                  <span>
                    Atualizar página ({currentMember.currentPage}/
                    {cycle.book.totalPages})
                  </span>
                </button>
              )}

              {isLeader && (
                <button
                  type="button"
                  onClick={() => setConfirmFinishOpen(true)}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-4 py-2.5 text-xs font-semibold text-ink hover:border-[var(--secondary)]"
                >
                  <CheckCircle2
                    className="h-4 w-4 text-secondary"
                    aria-hidden="true"
                  />
                  <span>Finalizar encontro</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Collective Reading Track */}
      <CollectiveReadingTrack
        members={members}
        totalPages={cycle.book.totalPages}
        currentUserId={currentMember?.uid}
        leaderUids={club.leaderUids}
        creatorId={club.creatorId}
      />

      {/* Compact Spoiler-Free Pulses (only shown when activity exists) */}
      {cycleCheckins.length > 0 && (
        <section
          aria-labelledby="recent-pulses-heading"
          className="editorial-card p-5 sm:p-6"
        >
          <h2
            id="recent-pulses-heading"
            className="font-display text-base font-bold text-ink sm:text-lg"
          >
            Atualizações recentes
          </h2>

          <ul className="mt-3 space-y-2">
            {cycleCheckins.slice(0, 6).map((checkin) => {
              const vibe = VIBE_OPTIONS.find((v) => v.id === checkin.vibeTag);
              const delta = checkin.newPage - checkin.previousPage;

              return (
                <li
                  key={checkin.id}
                  className="flex flex-col justify-between gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-2.5">
                    <MemberAvatar
                      name={checkin.memberName}
                      photoURL={checkin.memberPhoto}
                      color={checkin.memberColor}
                      size="xs"
                    />
                    <div className="text-xs">
                      <p className="text-ink">
                        <strong className="font-semibold">
                          {checkin.memberName}
                        </strong>{" "}
                        → pág. {checkin.newPage} ({checkin.progressPercent}%)
                        {delta > 0 && (
                          <span className="ml-1.5 font-semibold text-secondary">
                            +{delta}
                          </span>
                        )}
                      </p>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px] text-ink-muted">
                        <span>{formatRelativeTime(checkin.createdAtIso)}</span>
                        {vibe && (
                          <span className="inline-flex items-center gap-1 text-accent-text">
                            <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                            {vibe.shortLabel}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    {REACTION_META.map(({ key, label, Icon }) => {
                      const list = checkin.reactions?.[key] ?? [];
                      const reacted = Boolean(
                        currentMember && list.includes(currentMember.uid)
                      );
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => handleReaction(checkin.id, key)}
                          aria-label={`${label} (${list.length})`}
                          aria-pressed={reacted}
                          className={cn(
                            "inline-flex h-8 min-w-8 items-center justify-center gap-1 rounded-full border px-2 text-[11px] font-semibold transition-colors",
                            reacted
                              ? "border-[var(--accent)] bg-[var(--surface-alt)] text-accent-text"
                              : "border-[var(--border)] bg-[var(--surface)] text-ink-muted hover:text-ink"
                          )}
                        >
                          <Icon className="h-3 w-3" aria-hidden="true" />
                          {list.length > 0 && <span>{list.length}</span>}
                        </button>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Leader Confirmation Modal: Finalizar Encontro & Liberar Roleta */}
      <AlertDialog.Root
        open={confirmFinishOpen}
        onOpenChange={setConfirmFinishOpen}
      >
        <AlertDialog.Portal>
          <AlertDialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs" />
          <AlertDialog.Content className="editorial-card fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 p-6">
            <AlertDialog.Title className="font-display text-xl font-bold text-ink">
              Marcar encontro como finalizado?
            </AlertDialog.Title>
            <AlertDialog.Description className="mt-2 text-sm text-ink-muted">
              <strong className="text-ink">&ldquo;{cycle.book.title}&rdquo;</strong>{" "}
              será guardado na Estante do clube e a{" "}
              <strong className="text-ink">roleta será liberada</strong> para vocês sortearem a próxima leitura.
            </AlertDialog.Description>

            <div className="mt-5 flex justify-end gap-2.5">
              <AlertDialog.Cancel asChild>
                <button
                  type="button"
                  disabled={finishing}
                  className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-ink"
                >
                  Voltar
                </button>
              </AlertDialog.Cancel>
              <button
                type="button"
                disabled={finishing}
                onClick={handleFinishMeeting}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--secondary)] px-4 py-2 text-sm font-bold text-secondary-contrast hover:opacity-95 disabled:opacity-60"
              >
                {finishing && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                <span>Finalizar e liberar roleta</span>
              </button>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </div>
  );
}
