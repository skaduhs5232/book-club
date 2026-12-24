import { describe, expect, it } from "vitest";
import {
  mapBrasilApiToCandidate,
  mapInventaireItemToCandidate,
  mapOpenLibraryDocToCandidate,
  mergeAndRankBookCandidates,
  sanitizeIsbn,
} from "@/lib/books/open-book-search";

describe("open-source book catalog normalization & deduplication", () => {
  it("sanitizes formatted ISBN-10 and ISBN-13 codes", () => {
    expect(sanitizeIsbn("978-85-359-3287-4")).toBe("9788535932874");
    expect(sanitizeIsbn("8535914846")).toBe("8535914846");
    expect(sanitizeIsbn("Dom Casmurro")).toBeNull();
  });

  it("maps BrasilAPI (CBL) payloads accurately with HTTPS covers and page counts", () => {
    const mapped = mapBrasilApiToCandidate({
      isbn: "9788535932874",
      title: "Torto Arado",
      authors: ["Itamar Vieira Junior"],
      publisher: "Todavia",
      year: 2019,
      page_count: 264,
      cover_url: "http://covers.example.com/torto.jpg",
    });

    expect(mapped).not.toBeNull();
    expect(mapped?.title).toBe("Torto Arado");
    expect(mapped?.author).toBe("Itamar Vieira Junior");
    expect(mapped?.totalPages).toBe(264);
    expect(mapped?.coverUrl).toBe("https://covers.example.com/torto.jpg");
    expect(mapped?.source).toBe("brasilapi");
  });

  it("deduplicates and enriches missing page counts across Open Library and Inventaire", () => {
    const ol = mapOpenLibraryDocToCandidate({
      key: "/works/OL1W",
      title: "A Hora da Estrela",
      author_name: ["Clarice Lispector"],
      number_of_pages_median: 88,
      cover_i: 12345,
    })!;

    const inv = mapInventaireItemToCandidate({
      uri: "wd:Q123",
      label: "A Hora da Estrela",
      description: "Clarice Lispector",
    })!;

    const merged = mergeAndRankBookCandidates([[inv], [ol]]);
    expect(merged).toHaveLength(1);
    expect(merged[0].totalPages).toBe(88);
    expect(merged[0].coverUrl).toContain("12345-L.jpg");
  });
});
