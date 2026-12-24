"use client";

import React, { useState } from "react";
import { cn, getInitials, pickAvatarColor } from "@/lib/utils";

interface MemberAvatarProps {
  name: string;
  photoURL?: string | null;
  color?: string;
  size?: "xs" | "sm" | "md" | "lg";
  ring?: boolean;
  className?: string;
}

export function MemberAvatar({
  name,
  photoURL,
  color,
  size = "md",
  ring = false,
  className,
}: MemberAvatarProps) {
  const [failed, setFailed] = useState(false);

  const sizeClass = {
    xs: "h-7 w-7 text-[11px]",
    sm: "h-9 w-9 text-xs",
    md: "h-10 w-10 text-sm",
    lg: "h-12 w-12 text-base",
  }[size];

  const bgColor = color || pickAvatarColor(name);

  return (
    <span
      title={name}
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold text-white select-none",
        sizeClass,
        ring && "ring-2 ring-[var(--surface)] shadow-sm",
        className
      )}
      style={{ backgroundColor: bgColor }}
    >
      {photoURL && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photoURL}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span aria-hidden="true">{getInitials(name)}</span>
      )}
    </span>
  );
}
