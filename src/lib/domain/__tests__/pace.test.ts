import { describe, expect, it } from "vitest";
import {
  calculateProgressPercent,
  clampPage,
  clusterTrackParticipants,
  evaluateReadingPace,
  getReadingStageLabel,
} from "@/lib/domain/pace";
import type { ClubMember } from "@/types/club";

function memberAt(uid: string, name: string, percent: number): ClubMember {
  return {
    uid,
    displayName: name,
    photoURL: null,
    avatarColor: "#B85038",
    role: "member",
    currentPage: percent * 2,
    progressPercent: percent,
    lastVibe: null,
    lastCheckinAtIso: null,
    joinedAtIso: "2026-12-01T10:00:00.000Z",
  };
}

describe("pace & collective track domain", () => {
  it("clamps progress percentages strictly between 0% and 100%", () => {
    expect(calculateProgressPercent(-20, 300)).toBe(0);
    expect(calculateProgressPercent(0, 300)).toBe(0);
    expect(calculateProgressPercent(150, 300)).toBe(50);
    expect(calculateProgressPercent(450, 300)).toBe(100);
    expect(calculateProgressPercent(50, 0)).toBe(0);
    expect(clampPage(999, 240)).toBe(240);
    expect(clampPage(-5, 240)).toBe(0);
  });

  it("maps reading percentages to welcoming Portuguese stage labels", () => {
    expect(getReadingStageLabel(0)).toBe("Na largada");
    expect(getReadingStageLabel(15)).toBe("Começando");
    expect(getReadingStageLabel(50)).toBe("No meio");
    expect(getReadingStageLabel(85)).toBe("Quase lá");
    expect(getReadingStageLabel(100)).toBe("Concluído");
  });

  it("clusters nearby participants on the reading bar to prevent avatar overlap", () => {
    const members = [
      memberAt("1", "Ana", 24),
      memberAt("2", "Bia", 26),
      memberAt("3", "Caio", 65),
      memberAt("4", "Dani", 100),
      memberAt("5", "Edu", 100),
    ];

    const clusters = clusterTrackParticipants(members, 4.5);
    expect(clusters).toHaveLength(3);
    expect(clusters[0].members.map((m) => m.displayName)).toEqual(["Ana", "Bia"]);
    expect(clusters[1].members.map((m) => m.displayName)).toEqual(["Caio"]);
    expect(clusters[2].members.map((m) => m.displayName)).toEqual(["Dani", "Edu"]);
  });

  it("triggers urgent pace alert when <= 7 days remain and reader is below 30%", () => {
    const now = new Date("2026-12-24T12:00:00.000Z");
    const evalResult = evaluateReadingPace({
      currentPage: 50,
      totalPages: 300, // ~17%
      startDateIso: "2026-12-01T12:00:00.000Z",
      deadlineDateIso: "2026-12-29T12:00:00.000Z", // 5 days left
      now,
    });

    expect(evalResult.shouldAlert).toBe(true);
    expect(evalResult.severity).toBe("urgent");
    expect(evalResult.daysRemaining).toBe(5);
    expect(evalResult.pagesRemaining).toBe(250);
    expect(evalResult.suggestedPagesPerDay).toBe(50);
  });

  it("does not alert when reader has completed 100% of the book", () => {
    const now = new Date("2026-12-24T12:00:00.000Z");
    const evalResult = evaluateReadingPace({
      currentPage: 300,
      totalPages: 300,
      startDateIso: "2026-12-01T12:00:00.000Z",
      deadlineDateIso: "2026-12-25T12:00:00.000Z",
      now,
    });

    expect(evalResult.shouldAlert).toBe(false);
    expect(evalResult.pagesRemaining).toBe(0);
  });
});
