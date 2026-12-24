"use client";

import React from "react";
import * as Popover from "@radix-ui/react-popover";
import { Crown, Flag, Sparkles } from "lucide-react";
import {
  clusterTrackParticipants,
  getReadingStageLabel,
} from "@/lib/domain/pace";
import {
  VIBE_OPTIONS,
  type ClubMember,
} from "@/types/club";
import { MemberAvatar } from "@/components/ui/MemberAvatar";
import { cn, formatRelativeTime } from "@/lib/utils";

interface CollectiveReadingTrackProps {
  members: ClubMember[];
  totalPages: number;
  currentUserId?: string | null;
  leaderUids?: string[];
  creatorId?: string;
}

export function CollectiveReadingTrack({
  members,
  totalPages,
  currentUserId,
  leaderUids = [],
  creatorId,
}: CollectiveReadingTrackProps) {
  const clusters = clusterTrackParticipants(members, 4.5);
  const averagePercent =
    members.length > 0
      ? Math.round(
          members.reduce((acc, m) => acc + m.progressPercent, 0) / members.length
        )
      : 0;

  return (
    <section
      aria-labelledby="collective-track-heading"
      className="editorial-card p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="collective-track-heading"
          className="font-display text-lg font-bold text-ink sm:text-xl"
        >
          Trilha do Grupo
        </h2>
        <span className="rounded-full bg-[var(--surface-alt)] px-3 py-1 text-xs font-semibold text-ink">
          Média: {averagePercent}%
        </span>
      </div>

      {/* Clean Collective Track */}
      <div className="mt-7 px-3 pb-3">
        <div className="relative h-12">
          <div className="absolute top-1/2 right-0 left-0 h-2.5 -translate-y-1/2 overflow-hidden rounded-full bg-[var(--surface-alt)]">
            <div
              className="h-full rounded-full bg-[var(--accent)]/40 transition-all duration-300"
              style={{ width: `${averagePercent}%` }}
            />
          </div>

          {[0, 25, 50, 75, 100].map((mark) => (
            <span
              key={mark}
              style={{ left: `${mark}%` }}
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 block h-4 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--border)]"
            />
          ))}

          {clusters.map((cluster) => {
            const isGroup = cluster.members.length > 1;
            const includesMe = cluster.members.some(
              (m) => m.uid === currentUserId
            );
            const lead =
              cluster.members.find((m) => m.uid === currentUserId) ??
              cluster.members[0];

            return (
              <Popover.Root key={cluster.id}>
                <Popover.Trigger asChild>
                  <button
                    type="button"
                    style={{ left: `${cluster.anchorPercent}%` }}
                    aria-label={
                      isGroup
                        ? `${cluster.members.length} leitores em ${Math.round(cluster.anchorPercent)}%`
                        : `${lead.displayName} em ${lead.progressPercent}%`
                    }
                    className={cn(
                      "group absolute top-1/2 z-10 flex min-h-[44px] min-w-[44px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full focus-visible:z-30",
                      includesMe && "z-20"
                    )}
                  >
                    <span
                      className={cn(
                        "relative flex items-center rounded-full border-2 bg-[var(--surface)] p-0.5 shadow-sm transition-transform group-hover:scale-105",
                        includesMe
                          ? "border-[var(--accent)]"
                          : "border-[var(--surface)]"
                      )}
                    >
                      <MemberAvatar
                        name={lead.displayName}
                        photoURL={lead.photoURL}
                        color={lead.avatarColor}
                        size="sm"
                      />
                      {isGroup && (
                        <span className="ml-1 pr-1.5 text-xs font-bold text-ink">
                          +{cluster.members.length - 1}
                        </span>
                      )}
                    </span>
                  </button>
                </Popover.Trigger>

                <Popover.Portal>
                  <Popover.Content
                    side="top"
                    sideOffset={8}
                    className="editorial-card z-50 w-64 p-3 shadow-xl"
                  >
                    <div className="space-y-2">
                      {cluster.members.map((reader) => {
                        const vibeLabel = VIBE_OPTIONS.find(
                          (v) => v.id === reader.lastVibe
                        )?.shortLabel;
                        return (
                          <div
                            key={reader.uid}
                            className="flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <MemberAvatar
                                name={reader.displayName}
                                photoURL={reader.photoURL}
                                color={reader.avatarColor}
                                size="xs"
                              />
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-ink">
                                  {reader.displayName}
                                </p>
                                {vibeLabel && (
                                  <p className="truncate text-[11px] text-accent-text">
                                    {vibeLabel}
                                  </p>
                                )}
                              </div>
                            </div>
                            <div className="shrink-0 text-right">
                              <p className="font-bold text-ink">
                                {reader.progressPercent}%
                              </p>
                              <p className="text-[10px] text-ink-muted">
                                p. {reader.currentPage}/{totalPages}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <Popover.Arrow className="fill-[var(--surface)]" />
                  </Popover.Content>
                </Popover.Portal>
              </Popover.Root>
            );
          })}
        </div>

        <div className="mt-1 flex items-center justify-between text-[11px] font-medium text-ink-muted">
          <span>0%</span>
          <span>50%</span>
          <span className="inline-flex items-center gap-1 font-semibold text-secondary">
            <Flag className="h-3 w-3" aria-hidden="true" />
            100%
          </span>
        </div>
      </div>

      {/* Clean Individual Rows */}
      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {members.map((member) => {
          const isMe = member.uid === currentUserId;
          const stage = getReadingStageLabel(member.progressPercent);
          const vibe = VIBE_OPTIONS.find((v) => v.id === member.lastVibe);
          const memberIsLeader =
            member.uid === creatorId ||
            leaderUids.includes(member.uid) ||
            member.role === "creator" ||
            member.role === "leader";

          return (
            <div
              key={member.uid}
              className={cn(
                "rounded-xl border p-3 transition-colors",
                isMe
                  ? "border-[var(--accent)]/50 bg-[var(--surface-alt)]/45"
                  : "border-[var(--border)] bg-[var(--surface)]"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <MemberAvatar
                    name={member.displayName}
                    photoURL={member.photoURL}
                    color={member.avatarColor}
                    size="xs"
                  />
                  <div className="min-w-0">
                    <p className="flex items-center gap-1 truncate text-sm font-semibold text-ink">
                      <span className="truncate">{member.displayName}</span>
                      {memberIsLeader && (
                        <Crown
                          className="h-3.5 w-3.5 shrink-0 text-accent"
                          aria-label="Líder do grupo"
                        />
                      )}
                    </p>
                    <p className="text-[11px] text-ink-muted">
                      Pág. {member.currentPage}/{totalPages} •{" "}
                      {formatRelativeTime(member.lastCheckinAtIso)}
                    </p>
                  </div>
                </div>

                <span
                  className={cn(
                    "shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                    member.progressPercent >= 100
                      ? "bg-[var(--secondary)] text-secondary-contrast"
                      : "bg-[var(--surface-alt)] text-ink-muted"
                  )}
                >
                  {member.progressPercent >= 100
                    ? "100%"
                    : `${member.progressPercent}% • ${stage}`}
                </span>
              </div>

              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--border)]/70">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-300",
                    member.progressPercent >= 100
                      ? "bg-[var(--secondary)]"
                      : "bg-[var(--accent)]"
                  )}
                  style={{ width: `${member.progressPercent}%` }}
                />
              </div>

              {vibe && (
                <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-accent-text">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  {vibe.shortLabel}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
