import type { BookMetadata } from "@/types/club";

export type BookSearchMode = "all" | "title" | "author" | "isbn";

export interface BookSearchCandidate extends BookMetadata {
  id: string;
  subtitle?: string | null;
}

const USER_AGENT =
  "ClubeDoLivroSocial/1.0 (+https://bookclub-15938.firebaseapp.com; open-source-book-club)";

export function sanitizeIsbn(raw: string): string | null {
  const cleaned = raw.replace(/[^0-9Xx]/g, "").toUpperCase();
  if (/^\d{10}$/.test(cleaned) || /^\d{9}X$/.test(cleaned) || /^\d{13}$/.test(cleaned)) {
    return cleaned;
  }
  return null;
}

function normalizeDedupKey(title: string, author: string): string {
  const norm = (str: string) =>
    str
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]/g, "");
  return `${norm(title)}::${norm(author.split(",")[0] ?? "")}`;
}

interface BrasilApiIsbnResponse {
  isbn?: string;
  title?: string;
  subtitle?: string | null;
  authors?: string[];
  publisher?: string | null;
  year?: number | null;
  page_count?: number | null;
  cover_url?: string | null;
}

export function mapBrasilApiToCandidate(
  payload: BrasilApiIsbnResponse
): BookSearchCandidate | null {
  if (!payload || !payload.title) return null;
  const fullTitle = payload.subtitle
    ? `${payload.title.trim()}: ${payload.subtitle.trim()}`
    : payload.title.trim();

  return {
    id: `brasilapi-${payload.isbn ?? fullTitle}`,
    title: fullTitle,
    subtitle: payload.subtitle ?? null,
    author:
      payload.authors && payload.authors.length > 0
        ? payload.authors.join(", ")
        : "Autor não informado",
    totalPages:
      payload.page_count && payload.page_count > 0 ? payload.page_count : 0,
    coverUrl: payload.cover_url
      ? payload.cover_url.replace(/^http:\/\//i, "https://")
      : payload.isbn
        ? `https://covers.openlibrary.org/b/isbn/${payload.isbn}-L.jpg?default=false`
        : null,
    isbn: payload.isbn ?? null,
    publishedYear: payload.year ?? null,
    publisher: payload.publisher ?? null,
    source: "brasilapi",
  };
}

export interface OpenLibraryDoc {
  key?: string;
  title?: string;
  subtitle?: string;
  author_name?: string[];
  number_of_pages_median?: number;
  cover_i?: number;
  first_publish_year?: number;
  isbn?: string[];
  publisher?: string[];
  language?: string[];
}

export function mapOpenLibraryDocToCandidate(
  doc: OpenLibraryDoc
): BookSearchCandidate | null {
  if (!doc || !doc.title) return null;
  const title = doc.subtitle
    ? `${doc.title.trim()}: ${doc.subtitle.trim()}`
    : doc.title.trim();
  const preferredBrIsbn =
    doc.isbn?.find((code) => /^(97885|97865|85|65)/.test(code)) ??
    doc.isbn?.[0] ??
    null;

  const coverUrl = doc.cover_i
    ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`
    : preferredBrIsbn
      ? `https://covers.openlibrary.org/b/isbn/${preferredBrIsbn}-L.jpg?default=false`
      : null;

  return {
    id: `ol-${(doc.key ?? title).replace(/\//g, "_")}`,
    title,
    subtitle: doc.subtitle ?? null,
    author:
      doc.author_name && doc.author_name.length > 0
        ? doc.author_name.slice(0, 2).join(", ")
        : "Autor desconhecido",
    totalPages:
      doc.number_of_pages_median && doc.number_of_pages_median > 0
        ? Math.round(doc.number_of_pages_median)
        : 0,
    coverUrl,
    isbn: preferredBrIsbn,
    publishedYear: doc.first_publish_year ?? null,
    publisher: doc.publisher?.[0] ?? null,
    source: "openlibrary",
  };
}

interface InventaireResultItem {
  id?: string;
  uri?: string;
  label?: string;
  description?: string;
  image?: string;
}

export function mapInventaireItemToCandidate(
  item: InventaireResultItem
): BookSearchCandidate | null {
  if (!item || !item.label) return null;
  const imageUrl = item.image
    ? item.image.startsWith("http")
      ? item.image
      : `https://inventaire.io${item.image}`
    : null;

  return {
    id: `inv-${item.uri ?? item.id ?? item.label}`,
    title: item.label.trim(),
    author: item.description?.trim() || "Catálogo Wikidata / Inventaire",
    totalPages: 0,
    coverUrl: imageUrl,
    isbn: null,
    publishedYear: null,
    publisher: null,
    source: "inventaire",
  };
}

async function fetchJsonWithTimeout<T>(
  url: string,
  timeoutMs = 4200
): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": USER_AGENT,
      },
      next: { revalidate: 3600 },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function queryBrasilApiByIsbn(
  isbn: string
): Promise<BookSearchCandidate | null> {
  const data = await fetchJsonWithTimeout<BrasilApiIsbnResponse>(
    `https://brasilapi.com.br/api/isbn/v1/${encodeURIComponent(isbn)}`
  );
  return data ? mapBrasilApiToCandidate(data) : null;
}

async function queryOpenLibrary(
  query: string,
  mode: BookSearchMode
): Promise<BookSearchCandidate[]> {
  const params = new URLSearchParams({
    limit: "12",
    fields:
      "key,title,subtitle,author_name,number_of_pages_median,cover_i,first_publish_year,isbn,publisher,language",
  });

  if (mode === "title") {
    params.set("title", query);
  } else if (mode === "author") {
    params.set("author", query);
  } else if (mode === "isbn") {
    params.set("isbn", sanitizeIsbn(query) ?? query);
  } else {
    params.set("q", query);
  }

  const payload = await fetchJsonWithTimeout<{ docs?: OpenLibraryDoc[] }>(
    `https://openlibrary.org/search.json?${params.toString()}`
  );
  if (!payload?.docs) return [];

  // Sort Portuguese-tagged works slightly higher when available
  const sortedDocs = [...payload.docs].sort((a, b) => {
    const aPt = a.language?.includes("por") ? 1 : 0;
    const bPt = b.language?.includes("por") ? 1 : 0;
    return bPt - aPt;
  });

  const mapped = sortedDocs
    .map(mapOpenLibraryDocToCandidate)
    .filter((item): item is BookSearchCandidate => item !== null);

  // Enrich top Brazilian ISBN candidates lacking page counts via BrasilAPI (CBL)
  const needsBrEnrichment = mapped
    .filter(
      (item) =>
        item.totalPages === 0 &&
        item.isbn &&
        /^(97885|97865)/.test(item.isbn)
    )
    .slice(0, 2);

  if (needsBrEnrichment.length > 0) {
    const enriched = await Promise.all(
      needsBrEnrichment.map((item) => queryBrasilApiByIsbn(item.isbn!))
    );
    for (let i = 0; i < needsBrEnrichment.length; i += 1) {
      const brBook = enriched[i];
      if (brBook && brBook.totalPages > 0) {
        needsBrEnrichment[i].totalPages = brBook.totalPages;
        if (!needsBrEnrichment[i].coverUrl && brBook.coverUrl) {
          needsBrEnrichment[i].coverUrl = brBook.coverUrl;
        }
        if (brBook.publisher) {
          needsBrEnrichment[i].publisher = brBook.publisher;
        }
      }
    }
  }

  return mapped;
}

async function queryInventaire(
  query: string,
  mode: BookSearchMode
): Promise<BookSearchCandidate[]> {
  if (mode === "isbn") return [];
  const params = new URLSearchParams({
    types: "works",
    search: query,
    lang: "pt",
    limit: "8",
  });
  const payload = await fetchJsonWithTimeout<{ results?: InventaireResultItem[] }>(
    `https://api.inventaire.io/api/search?${params.toString()}`,
    3200
  );
  if (!payload?.results) return [];
  return payload.results
    .map(mapInventaireItemToCandidate)
    .filter((item): item is BookSearchCandidate => item !== null);
}

export function mergeAndRankBookCandidates(
  groups: BookSearchCandidate[][]
): BookSearchCandidate[] {
  const merged = new Map<string, BookSearchCandidate>();

  for (const list of groups) {
    for (const item of list) {
      const key = item.isbn
        ? `isbn:${item.isbn}`
        : normalizeDedupKey(item.title, item.author);
      const existing = merged.get(key);
      if (!existing) {
        merged.set(key, { ...item });
      } else {
        if (existing.totalPages === 0 && item.totalPages > 0) {
          existing.totalPages = item.totalPages;
        }
        if (!existing.coverUrl && item.coverUrl) {
          existing.coverUrl = item.coverUrl;
        }
        if (!existing.publisher && item.publisher) {
          existing.publisher = item.publisher;
        }
      }
    }
  }

  return Array.from(merged.values())
    .sort((a, b) => {
      const score = (book: BookSearchCandidate) =>
        (book.source === "brasilapi" ? 4 : 0) +
        (book.totalPages > 0 ? 3 : 0) +
        (book.coverUrl ? 2 : 0);
      return score(b) - score(a);
    })
    .slice(0, 14);
}

export async function searchOpenBookCatalogs(
  rawQuery: string,
  mode: BookSearchMode = "all"
): Promise<BookSearchCandidate[]> {
  const query = rawQuery.trim();
  if (query.length < 2) return [];

  const detectedIsbn = sanitizeIsbn(query);

  if (mode === "isbn" || detectedIsbn) {
    const isbnToSearch = detectedIsbn ?? query;
    const [brCandidate, olCandidates] = await Promise.all([
      queryBrasilApiByIsbn(isbnToSearch),
      queryOpenLibrary(isbnToSearch, "isbn"),
    ]);
    return mergeAndRankBookCandidates([
      brCandidate ? [brCandidate] : [],
      olCandidates,
    ]);
  }

  const [olResults, invResults] = await Promise.all([
    queryOpenLibrary(query, mode),
    queryInventaire(query, mode),
  ]);

  return mergeAndRankBookCandidates([olResults, invResults]);
}
