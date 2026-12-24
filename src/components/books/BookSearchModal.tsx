"use client";

import React, { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  BookOpen,
  Calendar,
  Clock,
  ImagePlus,
  Loader2,
  MapPin,
  PenLine,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import type {
  BookMetadata,
  Club,
  ClubMember,
  WishlistBook,
} from "@/types/club";
import type {
  BookSearchCandidate,
  BookSearchMode,
} from "@/lib/books/open-book-search";
import { compressImageToWebpDataUrl } from "@/lib/media/cover-utils";
import {
  addWishlistBook,
  startOrUpdateReadingCycle,
} from "@/lib/firebase/clubs-service";
import { EditorialBookCover } from "@/components/ui/EditorialBookCover";
import { useToast } from "@/components/providers/ToastProvider";
import { cn } from "@/lib/utils";

interface BookSearchModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  intent: "new_cycle" | "edit_current" | "wishlist_add";
  club: Club;
  members: ClubMember[];
  currentMember: ClubMember | null;
  wishlist: WishlistBook[];
  prefillBook?: BookMetadata | null;
  winningWishlistBookId?: string | null;
}

function defaultFutureDateInput(daysAhead: number): string {
  const d = new Date(Date.now() + daysAhead * 86_400_000);
  return d.toISOString().slice(0, 10);
}

export function BookSearchModal({
  open,
  onOpenChange,
  intent,
  club,
  members,
  currentMember,
  wishlist,
  prefillBook = null,
  winningWishlistBookId = null,
}: BookSearchModalProps) {
  const { notify } = useToast();

  const [tab, setTab] = useState<"search" | "form">("search");
  const [searchMode, setSearchMode] = useState<BookSearchMode>("all");
  const [queryText, setQueryText] = useState("");
  const [results, setResults] = useState<BookSearchCandidate[]>([]);
  const [searching, setSearching] = useState(false);

  // Form fields
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [totalPages, setTotalPages] = useState<string>("");
  const [coverUrl, setCoverUrl] = useState<string>("");
  const [isbn, setIsbn] = useState<string>("");
  const [source, setSource] = useState<BookMetadata["source"]>("manual");

  // Cycle schedule fields (used when intent !== 'wishlist_add')
  const [deadlineDate, setDeadlineDate] = useState(defaultFutureDateInput(30));
  const [meetingDate, setMeetingDate] = useState(defaultFutureDateInput(30));
  const [meetingTime, setMeetingTime] = useState("19:30");
  const [meetingLocation, setMeetingLocation] = useState("");
  const [meetingNotes, setMeetingNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);

  useEffect(() => {
    if (!open) return;

    if (intent === "edit_current" && club.currentCycle) {
      const { book, deadlineDateIso, meeting } = club.currentCycle;
      setTitle(book.title);
      setAuthor(book.author);
      setTotalPages(String(book.totalPages));
      setCoverUrl(book.coverUrl ?? "");
      setIsbn(book.isbn ?? "");
      setSource(book.source);
      setDeadlineDate(deadlineDateIso.slice(0, 10));
      setMeetingDate(meeting.dateIso.slice(0, 10));
      setMeetingTime(meeting.timeLabel || "19:30");
      setMeetingLocation(meeting.locationOrLink || "");
      setMeetingNotes(meeting.notes || "");
      setTab("form");
    } else if (prefillBook) {
      setTitle(prefillBook.title);
      setAuthor(prefillBook.author);
      setTotalPages(prefillBook.totalPages > 0 ? String(prefillBook.totalPages) : "");
      setCoverUrl(prefillBook.coverUrl ?? "");
      setIsbn(prefillBook.isbn ?? "");
      setSource(prefillBook.source);
      setDeadlineDate(defaultFutureDateInput(30));
      setMeetingDate(defaultFutureDateInput(30));
      setMeetingTime("19:30");
      setMeetingLocation("");
      setMeetingNotes("");
      setTab("form");
    } else {
      setQueryText("");
      setResults([]);
      setTitle("");
      setAuthor("");
      setTotalPages("");
      setCoverUrl("");
      setIsbn("");
      setSource("manual");
      setDeadlineDate(defaultFutureDateInput(30));
      setMeetingDate(defaultFutureDateInput(30));
      setMeetingTime("19:30");
      setMeetingLocation("");
      setMeetingNotes("");
      setTab("search");
    }
  }, [open, intent, club.currentCycle, prefillBook]);

  useEffect(() => {
    if (!open || tab !== "search") return;
    const trimmed = queryText.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }

    let cancelled = false;
    setSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/books/search?q=${encodeURIComponent(trimmed)}&mode=${searchMode}`
        );
        const data = (await res.json()) as { results?: BookSearchCandidate[] };
        if (!cancelled) {
          setResults(data.results ?? []);
        }
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [queryText, searchMode, open, tab]);

  const handleSelectCandidate = (candidate: BookSearchCandidate) => {
    setTitle(candidate.title);
    setAuthor(candidate.author);
    setTotalPages(candidate.totalPages > 0 ? String(candidate.totalPages) : "");
    setCoverUrl(candidate.coverUrl ?? "");
    setIsbn(candidate.isbn ?? "");
    setSource(candidate.source);
    setTab("form");
  };

  const handleSwitchToManual = () => {
    if (!title && queryText.trim() && searchMode !== "author" && searchMode !== "isbn") {
      setTitle(queryText.trim());
    }
    if (!author && queryText.trim() && searchMode === "author") {
      setAuthor(queryText.trim());
    }
    setSource("manual");
    setTab("form");
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    try {
      const dataUrl = await compressImageToWebpDataUrl(file);
      setCoverUrl(dataUrl);
      notify({
        tone: "success",
        title: "Capa carregada",
        description: "Imagem otimizada com sucesso para o clube.",
      });
    } catch (err) {
      notify({
        tone: "error",
        title: "Erro ao processar imagem",
        description: err instanceof Error ? err.message : "Tente outro arquivo.",
      });
    } finally {
      setUploadingCover(false);
    }
  };

  const parsedPages = Number.parseInt(totalPages, 10);
  const pagesValid = Number.isFinite(parsedPages) && parsedPages >= 1 && parsedPages <= 10000;
  const isCycleSetup = intent === "new_cycle" || intent === "edit_current";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      notify({
        tone: "error",
        title: "Informe o título do livro",
      });
      return;
    }
    if (!pagesValid) {
      notify({
        tone: "error",
        title: "Informe o total de páginas",
        description: "Digite um número inteiro válido (ex.: 288).",
      });
      return;
    }

    setSubmitting(true);
    try {
      const bookPayload: BookMetadata = {
        title: title.trim(),
        author: author.trim() || "Autor não informado",
        totalPages: parsedPages,
        coverUrl: coverUrl.trim() || null,
        isbn: isbn.trim() || null,
        source,
      };

      if (intent === "wishlist_add") {
        if (!currentMember) {
          throw new Error("Perfil de membro não encontrado neste clube.");
        }
        await addWishlistBook({
          club,
          member: currentMember,
          currentWishlist: wishlist,
          book: bookPayload,
        });
        notify({
          tone: "success",
          title: "Livro adicionado à lista do clube!",
          description: `"${bookPayload.title}" já está pronto para entrar na roleta.`,
        });
      } else {
        const deadlineIso = new Date(`${deadlineDate}T23:59:59`).toISOString();
        const meetIso = new Date(`${meetingDate || deadlineDate}T12:00:00`).toISOString();
        await startOrUpdateReadingCycle({
          club,
          members,
          wishlist,
          book: bookPayload,
          deadlineDateIso: deadlineIso,
          meeting: {
            dateIso: meetIso,
            timeLabel: meetingTime.trim() || "19:30",
            locationOrLink: meetingLocation.trim() || "A combinar com o grupo",
            notes: meetingNotes.trim(),
          },
          mode: intent,
          winningWishlistBookId,
        });
        notify({
          tone: "success",
          title:
            intent === "edit_current"
              ? "Leitura atualizada!"
              : "Novo ciclo de leitura iniciado!",
          description:
            intent === "new_cycle" && club.currentCycle
              ? "O livro anterior foi guardado na Estante do Clube."
              : `"${bookPayload.title}" já está no painel do clube.`,
        });
      }
      onOpenChange(false);
    } catch (err) {
      notify({
        tone: "error",
        title: "Não foi possível salvar o livro",
        description: err instanceof Error ? err.message : "Tente novamente.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const modalTitle =
    intent === "wishlist_add"
      ? "Indicar livro para a lista do clube"
      : intent === "edit_current"
        ? "Editar livro e encontro atual"
        : "Definir leitura atual do clube";

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs" />
        <Dialog.Content className="editorial-card fixed top-1/2 left-1/2 z-50 max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="font-display text-xl font-bold text-ink sm:text-2xl">
                {modalTitle}
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-ink-muted">
                Busque no catálogo open-source (Open Library + CBL/BrasilAPI + Wikidata) ou preencha manualmente.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Fechar janela"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-[var(--surface-alt)] hover:text-ink"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>

          {/* Mode Tabs */}
          <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-[var(--surface-alt)] p-1">
            <button
              type="button"
              onClick={() => setTab("search")}
              className={cn(
                "flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors",
                tab === "search"
                  ? "bg-[var(--surface)] text-ink shadow-xs"
                  : "text-ink-muted hover:text-ink"
              )}
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>Buscar livro</span>
            </button>
            <button
              type="button"
              onClick={handleSwitchToManual}
              className={cn(
                "flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors",
                tab === "form"
                  ? "bg-[var(--surface)] text-ink shadow-xs"
                  : "text-ink-muted hover:text-ink"
              )}
            >
              <PenLine className="h-4 w-4" aria-hidden="true" />
              <span>{title ? "Revisar dados" : "Cadastro manual"}</span>
            </button>
          </div>

          {tab === "search" ? (
            <div className="mt-4 space-y-4">
              {/* Filter chips */}
              <div
                role="group"
                aria-label="Filtrar busca de livro por"
                className="flex flex-wrap gap-1.5"
              >
                {(
                  [
                    { id: "all", label: "Tudo" },
                    { id: "title", label: "Por Título" },
                    { id: "author", label: "Por Autor" },
                    { id: "isbn", label: "Por ISBN (CBL)" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSearchMode(item.id)}
                    className={cn(
                      "min-h-[40px] rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
                      searchMode === item.id
                        ? "border-[var(--accent)] bg-[var(--accent)] text-accent-contrast"
                        : "border-[var(--border)] bg-[var(--surface)] text-ink-muted hover:text-ink"
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* Search input */}
              <div className="relative">
                <label htmlFor="book-catalog-search" className="sr-only">
                  Pesquisar livro por título, autor ou ISBN
                </label>
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-ink-muted"
                  aria-hidden="true"
                />
                <input
                  id="book-catalog-search"
                  type="search"
                  autoFocus
                  value={queryText}
                  onChange={(e) => setQueryText(e.target.value)}
                  placeholder={
                    searchMode === "author"
                      ? "Ex.: Machado de Assis, Clarice Lispector, Itamar Vieira..."
                      : searchMode === "isbn"
                        ? "Ex.: 9788535932874 (consulta direta na CBL / BrasilAPI)"
                        : "Digite o título, autor ou ISBN do livro..."
                  }
                  className="min-h-[48px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] pr-10 pl-11 text-base text-ink placeholder:text-ink-muted/70"
                />
                {searching && (
                  <Loader2
                    className=" absolute top-1/2 right-3.5 h-5 w-5 -translate-y-1/2 animate-spin text-accent"
                    aria-label="Buscando livros"
                  />
                )}
              </div>

              {/* Results list */}
              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {results.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectCandidate(item)}
                    className="flex w-full items-center gap-3.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-left transition-colors hover:border-[var(--accent)] hover:bg-[var(--surface-alt)]/60"
                  >
                    <EditorialBookCover
                      title={item.title}
                      author={item.author}
                      coverUrl={item.coverUrl}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-display line-clamp-1 text-base font-bold text-ink">
                        {item.title}
                      </p>
                      <p className="line-clamp-1 text-sm text-ink-muted">
                        {item.author}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                        {item.totalPages > 0 ? (
                          <span className="rounded-md bg-[var(--surface-alt)] px-2 py-0.5 font-semibold text-ink">
                            {item.totalPages} págs.
                          </span>
                        ) : (
                          <span className="rounded-md bg-[var(--surface-alt)] px-2 py-0.5 text-ink-muted">
                            Informar páginas da sua edição
                          </span>
                        )}
                        <span className="text-ink-muted">
                          {item.source === "brasilapi"
                            ? "CBL / BrasilAPI"
                            : item.source === "openlibrary"
                              ? "Open Library"
                              : "Inventaire / Wikidata"}
                          {item.publishedYear ? ` • ${item.publishedYear}` : ""}
                        </span>
                      </div>
                    </div>
                  </button>
                ))}

                {!searching && queryText.trim().length >= 2 && results.length === 0 && (
                  <div className="rounded-xl border border-dashed border-[var(--border)] p-6 text-center">
                    <BookOpen
                      className="mx-auto h-8 w-8 text-ink-muted"
                      aria-hidden="true"
                    />
                    <p className="mt-2 text-sm font-semibold text-ink">
                      Nenhum resultado automático para &ldquo;{queryText}&rdquo;
                    </p>
                    <p className="mt-1 text-xs text-ink-muted">
                      Sem problema! Você pode cadastrar manualmente em segundos.
                    </p>
                    <button
                      type="button"
                      onClick={handleSwitchToManual}
                      className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-accent-contrast"
                    >
                      <PenLine className="h-4 w-4" aria-hidden="true" />
                      Cadastrar manualmente
                    </button>
                  </div>
                )}

                {queryText.trim().length < 2 && (
                  <div className="rounded-xl bg-[var(--surface-alt)]/60 p-4 text-sm text-ink-muted">
                    <p className="flex items-center gap-2 font-medium text-ink">
                      <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
                      Dica rápida
                    </p>
                    <p className="mt-1 text-xs leading-relaxed">
                      Pesquise pelo título, pelo nome do(a) autor(a) ou cole o ISBN da contracapa para preencher título, autor, capa e número de páginas automaticamente — ou clique em{" "}
                      <button
                        type="button"
                        onClick={handleSwitchToManual}
                        className="font-semibold text-accent-text underline"
                      >
                        Cadastro manual
                      </button>
                      .
                    </p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-4 space-y-5">
              {/* Book Preview + Fields */}
              <div className="flex flex-col gap-4 sm:flex-row">
                <div className="flex flex-col items-center gap-2 sm:w-32">
                  <EditorialBookCover
                    title={title || "Novo Livro"}
                    author={author}
                    coverUrl={coverUrl || null}
                    size="md"
                  />
                  <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-1.5 text-xs font-semibold text-ink hover:opacity-90">
                    <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{uploadingCover ? "Otimizando..." : "Enviar capa"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleCoverUpload}
                      className="sr-only"
                    />
                  </label>
                </div>

                <div className="flex-1 space-y-3">
                  <div>
                    <label
                      htmlFor="book-title-input"
                      className="block text-xs font-semibold text-ink"
                    >
                      Título do livro *
                    </label>
                    <input
                      id="book-title-input"
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Ex.: Torto Arado"
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-base text-ink"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="book-author-input"
                        className="block text-xs font-semibold text-ink"
                      >
                        Autor(a)
                      </label>
                      <input
                        id="book-author-input"
                        type="text"
                        value={author}
                        onChange={(e) => setAuthor(e.target.value)}
                        placeholder="Ex.: Itamar Vieira Junior"
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-base text-ink"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="book-pages-input"
                        className="block text-xs font-semibold text-ink"
                      >
                        Total de páginas *
                      </label>
                      <input
                        id="book-pages-input"
                        type="number"
                        min={1}
                        max={10000}
                        required
                        value={totalPages}
                        onChange={(e) => setTotalPages(e.target.value)}
                        placeholder="Ex.: 264"
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-base text-ink"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="book-cover-url-input"
                      className="block text-xs font-semibold text-ink-muted"
                    >
                      Link da capa (opcional — deixe vazio para capa editorial automática)
                    </label>
                    <input
                      id="book-cover-url-input"
                      type="url"
                      value={coverUrl.startsWith("data:") ? "" : coverUrl}
                      onChange={(e) => setCoverUrl(e.target.value)}
                      placeholder="https://..."
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm text-ink"
                    />
                  </div>
                </div>
              </div>

              {/* Cycle deadline & meeting section */}
              {isCycleSetup && (
                <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)]/55 p-4">
                  <h3 className="font-display text-base font-bold text-ink">
                    Prazo de leitura & Encontro do clube
                  </h3>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label
                        htmlFor="cycle-deadline-input"
                        className="flex items-center gap-1.5 text-xs font-semibold text-ink"
                      >
                        <Calendar className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                        Prazo final *
                      </label>
                      <input
                        id="cycle-deadline-input"
                        type="date"
                        required
                        value={deadlineDate}
                        onChange={(e) => {
                          setDeadlineDate(e.target.value);
                          setMeetingDate(e.target.value);
                        }}
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-ink"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="meeting-date-input"
                        className="flex items-center gap-1.5 text-xs font-semibold text-ink"
                      >
                        <Calendar className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
                        Data do encontro *
                      </label>
                      <input
                        id="meeting-date-input"
                        type="date"
                        required
                        value={meetingDate}
                        onChange={(e) => setMeetingDate(e.target.value)}
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-ink"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="meeting-time-input"
                        className="flex items-center gap-1.5 text-xs font-semibold text-ink"
                      >
                        <Clock className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
                        Horário
                      </label>
                      <input
                        id="meeting-time-input"
                        type="time"
                        value={meetingTime}
                        onChange={(e) => setMeetingTime(e.target.value)}
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-ink"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="meeting-location-input"
                      className="flex items-center gap-1.5 text-xs font-semibold text-ink"
                    >
                      <MapPin className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                      Local presencial ou link da chamada
                    </label>
                    <input
                      id="meeting-location-input"
                      type="text"
                      value={meetingLocation}
                      onChange={(e) => setMeetingLocation(e.target.value)}
                      placeholder="Ex.: Café da Vila / https://meet.google.com/..."
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm text-ink"
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-col-reverse justify-end gap-2.5 pt-2 sm:flex-row">
                <Dialog.Close asChild>
                  <button
                    type="button"
                    className="min-h-[46px] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold text-ink hover:bg-[var(--surface-alt)]"
                  >
                    Cancelar
                  </button>
                </Dialog.Close>
                <button
                  type="submit"
                  disabled={submitting || !title.trim() || !pagesValid}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-accent-contrast shadow-sm transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting && (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  )}
                  <span>
                    {intent === "wishlist_add"
                      ? "Adicionar à lista de desejos"
                      : intent === "edit_current"
                        ? "Salvar alterações"
                        : "Iniciar leitura do clube"}
                  </span>
                </button>
              </div>
            </form>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
