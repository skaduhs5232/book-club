"use client";

import React, { useMemo, useState } from "react";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import {
  BookCheck,
  BookMarked,
  CheckCircle2,
  Loader2,
  Lock,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import {
  completeMeetingAndUnlockRoulette,
  removeWishlistBook,
  updateWishlistBookStatus,
} from "@/lib/firebase/clubs-service";
import { fireCelebrationConfetti } from "@/lib/confetti";
import type {
  BookMetadata,
  Club,
  ClubMember,
  WishlistBook,
} from "@/types/club";
import { InterleavedWheel } from "@/components/roulette/InterleavedWheel";
import { EditorialBookCover } from "@/components/ui/EditorialBookCover";
import { MemberAvatar } from "@/components/ui/MemberAvatar";
import { useAppTheme } from "@/components/providers/ThemeProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { cn } from "@/lib/utils";

interface WishlistAndRouletteViewProps {
  club: Club;
  members: ClubMember[];
  currentMember: ClubMember | null;
  isLeader: boolean;
  wishlist: WishlistBook[];
  onOpenAddWishlist: () => void;
  onAdoptWinningBook: (book: BookMetadata, wishlistId: string) => void;
}

export function WishlistAndRouletteView({
  club,
  members,
  currentMember,
  isLeader,
  wishlist,
  onOpenAddWishlist,
  onAdoptWinningBook,
}: WishlistAndRouletteViewProps) {
  const { notify } = useToast();
  const { reducedMotion } = useAppTheme();
  const [filterUid, setFilterUid] = useState<string>("all");
  const [bookToDelete, setBookToDelete] = useState<WishlistBook | null>(null);
  const [confirmFinishOpen, setConfirmFinishOpen] = useState(false);
  const [finishingCycle, setFinishingCycle] = useState(false);

  const isReadingInProgress = Boolean(club.currentCycle);

  const activeBooks = useMemo(
    () => wishlist.filter((b) => b.status === "active"),
    [wishlist]
  );

  const myActiveCount = useMemo(
    () =>
      activeBooks.filter((b) => b.addedByUid === currentMember?.uid).length,
    [activeBooks, currentMember?.uid]
  );

  const nominators = useMemo(() => {
    const map = new Map<string, { uid: string; name: string; count: number }>();
    for (const book of wishlist) {
      const prev = map.get(book.addedByUid);
      if (prev) {
        prev.count += 1;
      } else {
        map.set(book.addedByUid, {
          uid: book.addedByUid,
          name: book.addedByName,
          count: 1,
        });
      }
    }
    return Array.from(map.values());
  }, [wishlist]);

  const filteredBooks = useMemo(() => {
    if (filterUid === "all") return wishlist;
    return wishlist.filter((b) => b.addedByUid === filterUid);
  }, [wishlist, filterUid]);

  const handleToggleRead = async (book: WishlistBook) => {
    const nextStatus = book.status === "read" ? "active" : "read";
    try {
      await updateWishlistBookStatus({
        clubId: club.id,
        bookId: book.id,
        status: nextStatus,
      });
      notify({
        tone: "success",
        title:
          nextStatus === "read"
            ? "Marcado como já lido"
            : "Livro voltou para a roleta",
      });
    } catch (err) {
      notify({
        tone: "error",
        title: "Erro ao atualizar livro",
        description: err instanceof Error ? err.message : "Tente novamente.",
      });
    }
  };

  const confirmDelete = async () => {
    if (!bookToDelete) return;
    try {
      await removeWishlistBook({
        clubId: club.id,
        bookId: bookToDelete.id,
      });
      notify({
        tone: "info",
        title: `"${bookToDelete.title}" foi removido`,
      });
    } catch (err) {
      notify({
        tone: "error",
        title: "Erro ao remover indicação",
        description: err instanceof Error ? err.message : "Tente novamente.",
      });
    } finally {
      setBookToDelete(null);
    }
  };

  const handleUnlockByFinishingMeeting = async () => {
    if (!isLeader || !club.currentCycle) return;
    setFinishingCycle(true);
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
        title: "Encontro finalizado e roleta liberada!",
        description: "Agora vocês já podem girar a roleta do próximo livro.",
      });
    } catch (err) {
      notify({
        tone: "error",
        title: "Não foi possível finalizar o encontro",
        description: err instanceof Error ? err.message : "Tente novamente.",
      });
    } finally {
      setFinishingCycle(false);
    }
  };

  const handleAdoptWinner = (winner: WishlistBook) => {
    onAdoptWinningBook(
      {
        title: winner.title,
        author: winner.author,
        totalPages: winner.totalPages,
        coverUrl: winner.coverUrl ?? null,
        isbn: winner.isbn ?? null,
        source: winner.source,
      },
      winner.id
    );
  };

  const quotaReached =
    club.maxBooksPerMember > 0 && myActiveCount >= club.maxBooksPerMember;

  return (
    <div className="space-y-5">
      {/* Roulette: Unlocked ONLY when there is no active book/meeting in progress */}
      {isReadingInProgress && club.currentCycle ? (
        <section className="editorial-card flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
          <div className="flex items-start gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-alt)] text-ink-muted">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-ink">
                Roleta aguardando o fim do encontro atual
              </h2>
              <p className="mt-0.5 text-sm text-ink-muted">
                O grupo está lendo{" "}
                <strong className="text-ink">
                  &ldquo;{club.currentCycle.book.title}&rdquo;
                </strong>
                . Adicione sugestões abaixo — assim que um líder finalizar o encontro, a roleta será liberada!
              </p>
            </div>
          </div>

          {isLeader && (
            <button
              type="button"
              onClick={() => setConfirmFinishOpen(true)}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-4 py-2 text-xs font-semibold text-ink hover:border-[var(--secondary)]"
            >
              <CheckCircle2 className="h-4 w-4 text-secondary" aria-hidden="true" />
              <span>Finalizar encontro atual</span>
            </button>
          )}
        </section>
      ) : (
        <InterleavedWheel
          club={club}
          currentMember={currentMember}
          activeBooks={activeBooks}
          onAdoptWinner={handleAdoptWinner}
        />
      )}

      {/* Shared Wishlist Section */}
      <section
        aria-labelledby="wishlist-heading"
        className="editorial-card p-5 sm:p-6"
      >
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1
              id="wishlist-heading"
              className="font-display text-xl font-bold text-ink sm:text-2xl"
            >
              Lista do Clube
            </h1>
            <p className="mt-0.5 text-xs text-ink-muted">
              {club.maxBooksPerMember > 0
                ? `Suas indicações ativas: ${myActiveCount}/${club.maxBooksPerMember}`
                : `Suas indicações ativas: ${myActiveCount}`}
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenAddWishlist}
            disabled={quotaReached}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-bold text-accent-contrast shadow-xs hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{quotaReached ? "Cota preenchida" : "Indicar livro"}</span>
          </button>
        </div>

        {nominators.length > 1 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setFilterUid("all")}
              className={cn(
                "min-h-[36px] rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                filterUid === "all"
                  ? "border-[var(--accent)] bg-[var(--accent)] text-accent-contrast"
                  : "border-[var(--border)] bg-[var(--surface)] text-ink-muted hover:text-ink"
              )}
            >
              Todos ({wishlist.length})
            </button>
            {nominators.map((nom) => (
              <button
                key={nom.uid}
                type="button"
                onClick={() => setFilterUid(nom.uid)}
                className={cn(
                  "min-h-[36px] rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                  filterUid === nom.uid
                    ? "border-[var(--accent)] bg-[var(--accent)] text-accent-contrast"
                    : "border-[var(--border)] bg-[var(--surface)] text-ink-muted hover:text-ink"
                )}
              >
                {nom.name.split(" ")[0]} ({nom.count})
              </button>
            ))}
          </div>
        )}

        {filteredBooks.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-[var(--border)] p-8 text-center">
            <BookMarked
              className="mx-auto h-8 w-8 text-ink-muted"
              aria-hidden="true"
            />
            <p className="mt-2 text-sm font-semibold text-ink">
              A lista ainda está vazia
            </p>
            <p className="mx-auto mt-1 max-w-sm text-xs text-ink-muted">
              Indique livros para o grupo sortear na roleta intercalada.
            </p>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
            {filteredBooks.map((book) => {
              const canManage =
                isLeader || book.addedByUid === currentMember?.uid;

              return (
                <article
                  key={book.id}
                  className={cn(
                    "flex gap-3.5 rounded-xl border p-3.5 transition-colors",
                    book.status === "read"
                      ? "border-[var(--border)] bg-[var(--surface-alt)]/40 opacity-75"
                      : "border-[var(--border)] bg-[var(--surface)]"
                  )}
                >
                  <EditorialBookCover
                    title={book.title}
                    author={book.author}
                    coverUrl={book.coverUrl}
                    size="sm"
                  />

                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display line-clamp-1 text-base font-bold text-ink">
                          {book.title}
                        </h3>
                        <span
                          className={cn(
                            "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                            book.status === "active"
                              ? "bg-[var(--surface-alt)] text-accent-text"
                              : book.status === "reading"
                                ? "bg-[var(--accent)] text-accent-contrast"
                                : "bg-[var(--secondary)] text-secondary-contrast"
                          )}
                        >
                          {book.status === "active"
                            ? "Na fila"
                            : book.status === "reading"
                              ? "Lendo"
                              : "Lido"}
                        </span>
                      </div>

                      <p className="line-clamp-1 text-xs text-ink-muted">
                        {book.author} • {book.totalPages} págs.
                      </p>

                      <div className="mt-1.5 flex items-center gap-1.5 text-xs text-ink-muted">
                        <MemberAvatar
                          name={book.addedByName}
                          photoURL={book.addedByPhoto}
                          color={book.addedByColor}
                          size="xs"
                          className="h-4.5 w-4.5 text-[9px]"
                        />
                        <span>{book.addedByName.split(" ")[0]}</span>
                      </div>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      {!isReadingInProgress && book.status === "active" && isLeader && (
                        <button
                          type="button"
                          onClick={() => handleAdoptWinner(book)}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-2.5 py-1 text-xs font-semibold text-ink hover:border-[var(--accent)]"
                        >
                          <BookCheck className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                          <span>Escolher este</span>
                        </button>
                      )}

                      {book.status !== "reading" && canManage && (
                        <button
                          type="button"
                          onClick={() => handleToggleRead(book)}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-ink-muted hover:text-ink"
                        >
                          {book.status === "read" ? (
                            <>
                              <RotateCcw className="h-3 w-3" aria-hidden="true" />
                              <span>Reativar</span>
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              <span>Já lido</span>
                            </>
                          )}
                        </button>
                      )}

                      {canManage && (
                        <button
                          type="button"
                          onClick={() => setBookToDelete(book)}
                          aria-label={`Remover ${book.title}`}
                          className="ml-auto inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-red-500/10 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Delete Book Confirmation */}
      <AlertDialog.Root
        open={Boolean(bookToDelete)}
        onOpenChange={(open) => {
          if (!open) setBookToDelete(null);
        }}
      >
        <AlertDialog.Portal>
          <AlertDialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs" />
          <AlertDialog.Content className="editorial-card fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 p-6">
            <AlertDialog.Title className="font-display text-xl font-bold text-ink">
              Remover livro da lista?
            </AlertDialog.Title>
            <AlertDialog.Description className="mt-2 text-sm text-ink-muted">
              Deseja excluir{" "}
              <strong className="text-ink">
                &ldquo;{bookToDelete?.title}&rdquo;
              </strong>{" "}
              da lista do clube?
            </AlertDialog.Description>
            <div className="mt-5 flex justify-end gap-2.5">
              <AlertDialog.Cancel asChild>
                <button
                  type="button"
                  className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-ink"
                >
                  Cancelar
                </button>
              </AlertDialog.Cancel>
              <AlertDialog.Action asChild>
                <button
                  type="button"
                  onClick={confirmDelete}
                  className="min-h-[44px] rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
                >
                  Remover
                </button>
              </AlertDialog.Action>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>

      {/* Finish Meeting Confirmation from Lista Tab */}
      <AlertDialog.Root
        open={confirmFinishOpen}
        onOpenChange={setConfirmFinishOpen}
      >
        <AlertDialog.Portal>
          <AlertDialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs" />
          <AlertDialog.Content className="editorial-card fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 p-6">
            <AlertDialog.Title className="font-display text-xl font-bold text-ink">
              Finalizar encontro e liberar roleta?
            </AlertDialog.Title>
            <AlertDialog.Description className="mt-2 text-sm text-ink-muted">
              O livro atual será arquivado na Estante do clube e a roleta ficará disponível imediatamente para o novo sorteio.
            </AlertDialog.Description>
            <div className="mt-5 flex justify-end gap-2.5">
              <AlertDialog.Cancel asChild>
                <button
                  type="button"
                  disabled={finishingCycle}
                  className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-ink"
                >
                  Cancelar
                </button>
              </AlertDialog.Cancel>
              <button
                type="button"
                disabled={finishingCycle}
                onClick={handleUnlockByFinishingMeeting}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--secondary)] px-4 py-2 text-sm font-bold text-secondary-contrast"
              >
                {finishingCycle && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                <span>Finalizar e liberar</span>
              </button>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </div>
  );
}
