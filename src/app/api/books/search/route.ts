import { NextRequest, NextResponse } from "next/server";
import {
  searchOpenBookCatalogs,
  type BookSearchMode,
} from "@/lib/books/open-book-search";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();
  const rawMode = searchParams.get("mode") ?? "all";
  const mode: BookSearchMode =
    rawMode === "title" || rawMode === "author" || rawMode === "isbn"
      ? rawMode
      : "all";

  if (q.length < 2) {
    return NextResponse.json({ results: [] });
  }

  const results = await searchOpenBookCatalogs(q, mode);

  return NextResponse.json(
    { results },
    {
      headers: {
        "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=86400",
      },
    }
  );
}
