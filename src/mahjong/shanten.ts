import { TileKind } from './types';

const TERMINAL_OR_HONOR_KINDS: TileKind[] = [
  0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33,
];

export function buildCounts(kinds: TileKind[]): number[] {
  const counts = new Array<number>(34).fill(0);
  for (const k of kinds) {
    if (k >= 0 && k < 34) counts[k]++;
  }
  return counts;
}

/**
 * Exact standard-form shanten calculator using suit decomposition + honor pass.
 * Returns -1 for a complete winning hand, 0 for tenpai, 1 for iishanten, etc.
 */
export function calculateStandardShanten(
  counts: number[],
  openMeldsCount: number
): number {
  let bestShanten = 8 - openMeldsCount * 2;
  const maxMeldsNeeded = 4 - openMeldsCount;

  // Try without fixed pair first, then with every possible pair
  const evaluateWithoutPair = () => {
    const res = extractBestGroups(counts, maxMeldsNeeded);
    const shanten = (maxMeldsNeeded - res.melds) * 2 - res.taatsu;
    if (shanten < bestShanten) bestShanten = shanten;
  };

  evaluateWithoutPair();

  for (let i = 0; i < 34; i++) {
    if (counts[i] >= 2) {
      counts[i] -= 2;
      const res = extractBestGroups(counts, maxMeldsNeeded);
      const shanten = (maxMeldsNeeded - res.melds) * 2 - res.taatsu - 1;
      if (shanten < bestShanten) bestShanten = shanten;
      counts[i] += 2;
    }
  }

  return bestShanten;
}

interface SuitGroupResult {
  melds: number;
  taatsu: number;
}

function searchSuit(
  arr: number[],
  idx: number,
  melds: number,
  taatsu: number,
  best: { val: number; melds: number; taatsu: number }
): void {
  while (idx < 9 && arr[idx] === 0) idx++;
  if (idx >= 9) {
    const score = melds * 10 + taatsu;
    if (score > best.val) {
      best.val = score;
      best.melds = melds;
      best.taatsu = taatsu;
    }
    return;
  }

  // Option 1: Triplet
  if (arr[idx] >= 3) {
    arr[idx] -= 3;
    searchSuit(arr, idx, melds + 1, taatsu, best);
    arr[idx] += 3;
  }

  // Option 2: Sequence
  if (idx <= 6 && arr[idx] >= 1 && arr[idx + 1] >= 1 && arr[idx + 2] >= 1) {
    arr[idx]--;
    arr[idx + 1]--;
    arr[idx + 2]--;
    searchSuit(arr, idx, melds + 1, taatsu, best);
    arr[idx]++;
    arr[idx + 1]++;
    arr[idx + 2]++;
  }

  // Option 3: Pair as taatsu
  if (arr[idx] >= 2) {
    arr[idx] -= 2;
    searchSuit(arr, idx, melds, taatsu + 1, best);
    arr[idx] += 2;
  }

  // Option 4: Adjacent proto-sequence (ryanmen/penchan)
  if (idx <= 7 && arr[idx] >= 1 && arr[idx + 1] >= 1) {
    arr[idx]--;
    arr[idx + 1]--;
    searchSuit(arr, idx, melds, taatsu + 1, best);
    arr[idx]++;
    arr[idx + 1]++;
  }

  // Option 5: Gap proto-sequence (kanchan)
  if (idx <= 6 && arr[idx] >= 1 && arr[idx + 2] >= 1) {
    arr[idx]--;
    arr[idx + 2]--;
    searchSuit(arr, idx, melds, taatsu + 1, best);
    arr[idx]++;
    arr[idx + 2]++;
  }

  // Option 6: Skip this tile
  const saved = arr[idx];
  arr[idx] = 0;
  searchSuit(arr, idx + 1, melds, taatsu, best);
  arr[idx] = saved;
}

function extractBestGroups(
  counts: number[],
  maxMeldsNeeded: number
): SuitGroupResult {
  let totalMelds = 0;
  let totalTaatsu = 0;

  for (let s = 0; s < 3; s++) {
    const offset = s * 9;
    const suitArr = counts.slice(offset, offset + 9);
    const best = { val: -1, melds: 0, taatsu: 0 };
    searchSuit(suitArr, 0, 0, 0, best);
    totalMelds += best.melds;
    totalTaatsu += best.taatsu;
  }

  // Honors (27..33): only triplets or pairs
  for (let i = 27; i < 34; i++) {
    if (counts[i] >= 3) {
      totalMelds++;
    } else if (counts[i] === 2) {
      totalTaatsu++;
    }
  }

  if (totalMelds > maxMeldsNeeded) {
    totalMelds = maxMeldsNeeded;
  }
  const maxTaatsu = maxMeldsNeeded - totalMelds;
  if (totalTaatsu > maxTaatsu) {
    totalTaatsu = maxTaatsu;
  }

  return { melds: totalMelds, taatsu: totalTaatsu };
}

/** Seven Pairs (Chiitoitsu) shanten. Closed hand only (openMeldsCount === 0). */
export function calculateChiitoitsuShanten(counts: number[]): number {
  let pairs = 0;
  let uniqueKinds = 0;
  for (let i = 0; i < 34; i++) {
    if (counts[i] > 0) uniqueKinds++;
    if (counts[i] >= 2) pairs++;
  }
  let shanten = 6 - pairs;
  // Need 7 distinct tile kinds (4 of a kind doesn't count as 2 pairs in Riichi)
  if (uniqueKinds < 7) {
    shanten += 7 - uniqueKinds;
  }
  return shanten;
}

/** Thirteen Orphans (Kokushi Musou) shanten. Closed hand only. */
export function calculateKokushiShanten(counts: number[]): number {
  let uniqueTerminals = 0;
  let hasPair = false;
  for (const k of TERMINAL_OR_HONOR_KINDS) {
    if (counts[k] > 0) uniqueTerminals++;
    if (counts[k] >= 2) hasPair = true;
  }
  return 13 - uniqueTerminals - (hasPair ? 1 : 0);
}

/** Returns overall minimum shanten across Standard, Chiitoitsu, and Kokushi. */
export function calculateShanten(
  closedKinds: TileKind[],
  openMeldsCount: number
): number {
  const counts = buildCounts(closedKinds);
  let minShanten = calculateStandardShanten(counts, openMeldsCount);
  if (openMeldsCount === 0) {
    const chii = calculateChiitoitsuShanten(counts);
    const koku = calculateKokushiShanten(counts);
    minShanten = Math.min(minShanten, chii, koku);
  }
  return minShanten;
}

/**
 * Given a 13-tile (or 13 - 3*openMelds) closed hand, returns all tile kinds
 * that complete the hand (bringing shanten to -1).
 */
export function findTenpaiWaits(
  closedKinds: TileKind[],
  openMeldsCount: number
): TileKind[] {
  const baseCounts = buildCounts(closedKinds);
  // Quick check: if shanten > 0, no single tile wins
  if (calculateShanten(closedKinds, openMeldsCount) > 0) {
    return [];
  }
  const waits: TileKind[] = [];
  for (let k = 0; k < 34; k++) {
    if (baseCounts[k] >= 4) continue;
    baseCounts[k]++;
    let wins = calculateStandardShanten(baseCounts, openMeldsCount) === -1;
    if (!wins && openMeldsCount === 0) {
      wins =
        calculateChiitoitsuShanten(baseCounts) === -1 ||
        calculateKokushiShanten(baseCounts) === -1;
    }
    baseCounts[k]--;
    if (wins) waits.push(k);
  }
  return waits;
}

export interface UkeireResult {
  shanten: number;
  improvingTiles: TileKind[];
  remainingCount: number;
}

/**
 * Computes ukeire (how many live tiles improve the hand's shanten)
 * given a 13-tile (post-discard) hand and visible tile counts on the board.
 */
export function calculateUkeire(
  closedKinds: TileKind[],
  openMeldsCount: number,
  visibleCounts?: number[]
): UkeireResult {
  const counts = buildCounts(closedKinds);
  const currentShanten = calculateShanten(closedKinds, openMeldsCount);
  const improvingTiles: TileKind[] = [];
  let remainingCount = 0;

  for (let k = 0; k < 34; k++) {
    const used = visibleCounts ? visibleCounts[k] : counts[k];
    const left = Math.max(0, 4 - used);
    if (left === 0 || counts[k] >= 4) continue;

    counts[k]++;
    let nextShanten = calculateStandardShanten(counts, openMeldsCount);
    if (openMeldsCount === 0) {
      nextShanten = Math.min(
        nextShanten,
        calculateChiitoitsuShanten(counts),
        calculateKokushiShanten(counts)
      );
    }
    counts[k]--;

    if (nextShanten < currentShanten) {
      improvingTiles.push(k);
      remainingCount += left;
    }
  }

  return {
    shanten: currentShanten,
    improvingTiles,
    remainingCount,
  };
}
