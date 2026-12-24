import { describe, expect, it } from "vitest";
import {
  buildInterleavedRoulette,
  computeWheelRotationDegrees,
} from "@/lib/domain/roulette";
import type { WishlistBook } from "@/types/club";

function makeBook(
  id: string,
  uid: string,
  name: string,
  status: WishlistBook["status"] = "active"
): WishlistBook {
  return {
    id,
    title: `Livro ${id}`,
    author: "Autora Exemplo",
    totalPages: 250,
    coverUrl: null,
    isbn: null,
    source: "manual",
    addedByUid: uid,
    addedByName: name,
    addedByPhoto: null,
    addedByColor: "#B85038",
    status,
    createdAtIso: "2026-12-24T10:00:00.000Z",
  };
}

describe("buildInterleavedRoulette", () => {
  it("interleaves 9 books from 3 participants with zero linear or circular adjacency across 100 seeds", () => {
    // Intentionally grouped sequentially by participant as registered
    const books: WishlistBook[] = [
      makeBook("A1", "user-a", "Manu"),
      makeBook("A2", "user-a", "Manu"),
      makeBook("A3", "user-a", "Manu"),
      makeBook("B1", "user-b", "Clara"),
      makeBook("B2", "user-b", "Clara"),
      makeBook("B3", "user-b", "Clara"),
      makeBook("C1", "user-c", "Pedro"),
      makeBook("C2", "user-c", "Pedro"),
      makeBook("C3", "user-c", "Pedro"),
    ];

    const observedInternalOrdersForA = new Set<string>();

    for (let seed = 1; seed <= 100; seed += 1) {
      const res = buildInterleavedRoulette(books, seed * 7919);
      expect(res.slices).toHaveLength(9);
      expect(res.hasNoAdjacentDuplicates).toBe(true);
      expect(res.hasNoCircularWrapDuplicate).toBe(true);

      for (let i = 0; i < res.slices.length; i += 1) {
        const current = res.slices[i];
        const next = res.slices[(i + 1) % res.slices.length];
        expect(current.addedByUid).not.toBe(next.addedByUid);
      }

      const aOrder = res.slices
        .filter((b) => b.addedByUid === "user-a")
        .map((b) => b.id)
        .join(",");
      observedInternalOrdersForA.add(aOrder);
    }

    // Proves internal nominations per person are genuinely shuffled rather than fixed
    expect(observedInternalOrdersForA.size).toBeGreaterThan(3);
  });

  it("prevents both adjacent and circular wrap collisions on asymmetric 3-2-1 distributions", () => {
    const skewed: WishlistBook[] = [
      makeBook("A1", "user-a", "Manu"),
      makeBook("A2", "user-a", "Manu"),
      makeBook("A3", "user-a", "Manu"),
      makeBook("B1", "user-b", "Clara"),
      makeBook("B2", "user-b", "Clara"),
      makeBook("C1", "user-c", "Pedro"),
    ];

    for (let seed = 1; seed <= 80; seed += 1) {
      const res = buildInterleavedRoulette(skewed, seed * 104729);
      expect(res.slices).toHaveLength(6);
      expect(res.hasNoAdjacentDuplicates).toBe(true);
      expect(res.hasNoCircularWrapDuplicate).toBe(true);
    }
  });

  it("filters out books already marked as read or currently reading", () => {
    const list: WishlistBook[] = [
      makeBook("A1", "user-a", "Manu", "active"),
      makeBook("A2", "user-a", "Manu", "read"),
      makeBook("B1", "user-b", "Clara", "active"),
      makeBook("C1", "user-c", "Pedro", "reading"),
    ];

    const res = buildInterleavedRoulette(list, 42);
    expect(res.slices.map((s) => s.id).sort()).toEqual(["A1", "B1"]);
  });

  it("computes deterministic wheel rotation landing inside the target slice", () => {
    const angle = computeWheelRotationDegrees({
      sliceCount: 6,
      winnerIndex: 2,
      seed: 12345,
      currentRotation: 0,
      extraSpins: 5,
    });
    expect(angle).toBeGreaterThan(5 * 360);
    // Landing angle mod 360 aligns slice 2 (120..180 deg) under top pointer (360 - [120..180] = 180..240)
    const mod = angle % 360;
    expect(mod).toBeGreaterThan(180);
    expect(mod).toBeLessThan(240);
  });
});
