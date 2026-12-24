"use client";

import React, { useState } from "react";
import { BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";

interface EditorialBookCoverProps {
  title: string;
  author?: string;
  coverUrl?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function EditorialBookCover({
  title,
  author,
  coverUrl,
  size = "md",
  className,
}: EditorialBookCoverProps) {
  const [imgError, setImgError] = useState(false);

  const dimensions = {
    sm: "w-14 h-20 text-[10px]",
    md: "w-24 h-36 text-xs",
    lg: "w-32 h-48 sm:w-36 sm:h-52 text-sm",
  }[size];

  if (coverUrl && !imgError) {
    return (
      <div
        className={cn(
          "relative shrink-0 overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] shadow-sm",
          dimensions,
          className
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={coverUrl}
          alt={`Capa do livro ${title}`}
          onError={() => setImgError(true)}
          loading="lazy"
          className="h-full w-full object-cover"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-2 bg-gradient-to-r from-black/20 to-transparent"
        />
      </div>
    );
  }

  return (
    <div
      aria-label={`Capa editorial gerada para ${title}`}
      className={cn(
        "relative flex shrink-0 flex-col justify-between overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] p-2.5 shadow-sm",
        dimensions,
        className
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-[var(--accent)]"
      />
      <div className="pl-1.5">
        <BookOpen
          className="mb-1.5 h-3.5 w-3.5 text-accent-text opacity-80"
          aria-hidden="true"
        />
        <p className="font-display line-clamp-3 leading-tight font-semibold text-ink">
          {title || "Livro sem título"}
        </p>
      </div>
      {author && (
        <p className="line-clamp-1 pl-1.5 text-[10px] font-medium text-ink-muted">
          {author}
        </p>
      )}
    </div>
  );
}
