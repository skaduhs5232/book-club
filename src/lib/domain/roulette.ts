import type { WishlistBook } from "@/types/club";

/**
 * Deterministic Mulberry32 PRNG so every participant watching the roulette
 * spin via Firestore reconstructs the exact same shuffled order from `seed`.
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export interface InterleavedRouletteResult {
  slices: WishlistBook[];
  hasNoAdjacentDuplicates: boolean;
  hasNoCircularWrapDuplicate: boolean;
}

/**
 * Builds a provably fair interleaved roulette slice arrangement:
 * 1. Shuffles each participant's books internally (breaking registration order).
 * 2. Interleaves participants in balanced round-robin while looking ahead to
 *    prevent both linear adjacency (slice[i] == slice[i-1]) and circular
 *    boundary adjacency (slice[N-1] == slice[0]) whenever mathematically feasible
 *    (i.e. maxBooksByOneParticipant <= floor(totalBooks / 2)).
 */
export function buildInterleavedRoulette(
  books: readonly WishlistBook[],
  seed = Date.now()
): InterleavedRouletteResult {
  const active = books.filter((book) => book.status === "active");
  const total = active.length;

  if (total <= 1) {
    return {
      slices: [...active],
      hasNoAdjacentDuplicates: true,
      hasNoCircularWrapDuplicate: true,
    };
  }

  const rng = createSeededRng(seed);

  // 1. Group by participant and shuffle each participant's internal book queue
  const bucketsMap = new Map<string, WishlistBook[]>();
  for (const book of active) {
    const list = bucketsMap.get(book.addedByUid) ?? [];
    list.push(book);
    bucketsMap.set(book.addedByUid, list);
  }

  const participantIds = shuffleWithRng(Array.from(bucketsMap.keys()), rng);
  const buckets = new Map<string, WishlistBook[]>();
  for (const uid of participantIds) {
    buckets.set(uid, shuffleWithRng(bucketsMap.get(uid)!, rng));
  }

  // Sort initial round-robin priority by descending book count (ties already randomized)
  participantIds.sort(
    (a, b) => (buckets.get(b)?.length ?? 0) - (buckets.get(a)?.length ?? 0)
  );

  const roundRobinRank = new Map<string, number>();
  participantIds.forEach((uid, index) => roundRobinRank.set(uid, index));

  const lastUsedStep = new Map<string, number>();
  participantIds.forEach((uid) => lastUsedStep.set(uid, -1));

  const result: WishlistBook[] = [];

  // Place slice 0 from highest-count participant
  const firstUid = participantIds[0];
  result.push(buckets.get(firstUid)!.shift()!);
  lastUsedStep.set(firstUid, 0);

  // 2. Fill positions 1 .. total - 1
  for (let step = 1; step < total; step += 1) {
    const prevUid = result[step - 1].addedByUid;
    const slotsLeft = total - step; // includes current step through total - 1

    const candidatesWithBooks = participantIds.filter(
      (uid) => (buckets.get(uid)?.length ?? 0) > 0
    );

    const nonAdjacentCandidates = candidatesWithBooks.filter(
      (uid) => uid !== prevUid
    );

    let chosenUid: string;

    if (nonAdjacentCandidates.length === 0) {
      // Mathematically unavoidable (one participant owns > ceil(total/2) books)
      chosenUid = candidatesWithBooks[0];
    } else {
      // Circular guard: `firstUid` must NOT land at `total - 1` if avoidable.
      // Remaining slots excluding `total - 1` is `slotsLeft - 1`, so `firstUid`
      // can fit in at most `Math.ceil((slotsLeft - 1) / 2)` non-adjacent positions.
      const firstRemaining = buckets.get(firstUid)?.length ?? 0;
      const maxSafeSlotsForFirst = Math.ceil((slotsLeft - 1) / 2);

      if (
        firstRemaining > 0 &&
        firstUid !== prevUid &&
        firstRemaining >= maxSafeSlotsForFirst
      ) {
        chosenUid = firstUid;
      } else {
        // Pick candidate with highest remaining count; break ties by least-recently-used
        // (preserving clean round-robin A -> B -> C -> A -> B -> C on balanced counts!)
        const pool =
          step === total - 1 && nonAdjacentCandidates.some((u) => u !== firstUid)
            ? nonAdjacentCandidates.filter((u) => u !== firstUid)
            : nonAdjacentCandidates;

        pool.sort((a, b) => {
          const diffCount =
            (buckets.get(b)?.length ?? 0) - (buckets.get(a)?.length ?? 0);
          if (diffCount !== 0) return diffCount;
          const diffLastUsed =
            (lastUsedStep.get(a) ?? -1) - (lastUsedStep.get(b) ?? -1);
          if (diffLastUsed !== 0) return diffLastUsed;
          return (roundRobinRank.get(a) ?? 0) - (roundRobinRank.get(b) ?? 0);
        });

        chosenUid = pool[0];
      }
    }

    result.push(buckets.get(chosenUid)!.shift()!);
    lastUsedStep.set(chosenUid, step);
  }

  // 3. Post-pass circular boundary repair if last slice still matches slice 0
  if (
    result.length > 2 &&
    result[result.length - 1].addedByUid === result[0].addedByUid
  ) {
    const lastIdx = result.length - 1;
    const conflictUid = result[0].addedByUid;
    for (let idx = lastIdx - 1; idx >= 1; idx -= 1) {
      const candidate = result[idx];
      if (candidate.addedByUid === conflictUid) continue;
      const prevNeighbor = result[idx - 1].addedByUid;
      const nextNeighbor = result[idx + 1].addedByUid;
      const beforeLast = result[lastIdx - 1].addedByUid;
      if (
        prevNeighbor !== conflictUid &&
        nextNeighbor !== conflictUid &&
        candidate.addedByUid !== beforeLast &&
        candidate.addedByUid !== conflictUid
      ) {
        [result[idx], result[lastIdx]] = [result[lastIdx], result[idx]];
        break;
      }
    }
  }

  let hasNoAdjacentDuplicates = true;
  for (let i = 1; i < result.length; i += 1) {
    if (result[i].addedByUid === result[i - 1].addedByUid) {
      hasNoAdjacentDuplicates = false;
      break;
    }
  }

  const hasNoCircularWrapDuplicate =
    result.length <= 1 ||
    result[result.length - 1].addedByUid !== result[0].addedByUid;

  return {
    slices: result,
    hasNoAdjacentDuplicates,
    hasNoCircularWrapDuplicate,
  };
}

/**
 * Computes the final CSS rotation angle (in degrees) so the pointer at top (0 deg / 12h)
 * lands cleanly inside `winnerIndex` after `extraSpins` full turns.
 */
export function computeWheelRotationDegrees(params: {
  sliceCount: number;
  winnerIndex: number;
  seed: number;
  currentRotation?: number;
  extraSpins?: number;
}): number {
  const {
    sliceCount,
    winnerIndex,
    seed,
    currentRotation = 0,
    extraSpins = 6,
  } = params;
  if (sliceCount <= 0) return 0;

  const sliceAngle = 360 / sliceCount;
  const rng = createSeededRng(seed ^ 0x9e3779b9);
  // Subtle jitter within central 45% of the slice so it feels physical without ambiguity
  const jitter = (rng() - 0.5) * sliceAngle * 0.45;
  const sliceCenter = winnerIndex * sliceAngle + sliceAngle / 2 + jitter;

  // Pointer is at top (0 deg); rotating wheel clockwise by (360 - sliceCenter) aligns sliceCenter to top
  const targetMod = (360 - (sliceCenter % 360) + 360) % 360;
  const baseTurns = Math.ceil(currentRotation / 360) * 360;
  return baseTurns + extraSpins * 360 + targetMod;
}
