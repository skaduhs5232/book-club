"use client";

import React from "react";
import * as Popover from "@radix-ui/react-popover";
import type { ThemeId } from "@/types/club";
import { useAppTheme } from "@/components/providers/ThemeProvider";
import { cn } from "@/lib/utils";

interface ThemeQuickSwitcherProps {
  onSelectExtra?: (themeId: ThemeId) => void;
  size?: "sm" | "md";
  /** "pill" = bordered capsule; "flat" = wrapping dots without a container (settings page) */
  variant?: "pill" | "flat";
  /** Collapses to a single color dot on <640px that opens the dots */
  collapseOnMobile?: boolean;
  className?: string;
}

function ColorDotsRow({
  size,
  variant,
  onSelectExtra,
}: {
  size: "sm" | "md";
  variant: "pill" | "flat";
  onSelectExtra?: (themeId: ThemeId) => void;
}) {
  const { themeId, themes, setThemeId } = useAppTheme();

  return (
    <div
      role="radiogroup"
      aria-label="Escolher tema de cores"
      className={cn(
        "inline-flex items-center",
        variant === "pill"
          ? "rounded-full border border-[var(--border)] bg-[var(--surface)]"
          : "flex-wrap",
        variant === "pill" && (size === "md" ? "gap-1.5 px-3 py-1.5" : "gap-1 px-2 py-1"),
        variant === "flat" && "gap-1.5"
      )}
    >
      {themes.map((item) => {
        const active = item.id === themeId;
        return (
          <button
            key={item.id}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={item.ariaLabel}
            onClick={() => {
              setThemeId(item.id);
              onSelectExtra?.(item.id);
            }}
            className={cn(
              "group relative flex items-center justify-center rounded-full",
              size === "md" ? "h-10 w-10" : "h-9 w-9"
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "relative flex items-center justify-center rounded-full border transition-all",
                size === "md" ? "h-6 w-6" : "h-5 w-5",
                active
                  ? "scale-110 ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--surface)]"
                  : "opacity-85 group-hover:scale-110 group-hover:opacity-100"
              )}
              style={{
                backgroundColor: item.swatchPrimary,
                borderColor: item.isDark ? item.swatchSecondary : "rgba(0,0,0,0.16)",
              }}
            >
              <span
                className={cn("rounded-full", size === "md" ? "h-2.5 w-2.5" : "h-2 w-2")}
                style={{ backgroundColor: item.swatchSecondary }}
              />
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function ThemeQuickSwitcher({
  onSelectExtra,
  size = "sm",
  variant = "pill",
  collapseOnMobile = false,
  className,
}: ThemeQuickSwitcherProps) {
  const { theme } = useAppTheme();

  if (!collapseOnMobile) {
    return (
      <div className={className}>
        <ColorDotsRow size={size} variant={variant} onSelectExtra={onSelectExtra} />
      </div>
    );
  }

  return (
    <div className={cn("inline-flex items-center", className)}>
      <div className="hidden sm:inline-flex">
        <ColorDotsRow size={size} variant={variant} onSelectExtra={onSelectExtra} />
      </div>

      <div className="sm:hidden">
        <Popover.Root>
          <Popover.Trigger asChild>
            <button
              type="button"
              aria-label="Trocar cor do tema"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)]"
            >
              <span
                aria-hidden="true"
                className="flex h-5 w-5 items-center justify-center rounded-full border"
                style={{
                  backgroundColor: theme.swatchPrimary,
                  borderColor: theme.isDark ? theme.swatchSecondary : "rgba(0,0,0,0.16)",
                }}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: theme.swatchSecondary }}
                />
              </span>
            </button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              align="end"
              sideOffset={8}
              className="editorial-card z-50 max-w-[calc(100vw-1.5rem)] p-2 outline-none"
            >
              <ColorDotsRow size="md" variant="flat" onSelectExtra={onSelectExtra} />
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </div>
    </div>
  );
}
