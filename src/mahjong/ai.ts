import {
  AiDifficulty,
  GameStateSnapshot,
  PlayerState,
  Tile,
  TileKind,
} from './types';
import { buildCounts, calculateShanten, calculateUkeire, findTenpaiWaits } from './shanten';
import { getNextDoraTile, getTileDescriptor, windToTileKind } from './tileAssets';

export interface AiDiscardDecision {
  tileId: string;
  declareRiichi: boolean;
}

function getVisibleTileCounts(state: GameStateSnapshot, perspectiveSeat: number): number[] {
  const counts = new Array<number>(34).fill(0);
  const self = state.players[perspectiveSeat];
  for (const t of self.hand) counts[t.kind]++;
  for (const p of state.players) {
    for (const m of p.melds) {
      for (const t of m.tiles) counts[t.kind]++;
    }
    for (const d of p.discards) counts[d.tile.kind]++;
  }
  const visibleDora = state.deadWall.slice(0, state.doraCount);
  for (const d of visibleDora) counts[d.kind]++;
  return counts;
}

function getDoraKinds(state: GameStateSnapshot): Set<TileKind> {
  const set = new Set<TileKind>();
  const indicators = state.deadWall.slice(0, state.doraCount);
  for (const ind of indicators) {
    set.add(getNextDoraTile(ind.kind));
  }
  return set;
}

/**
 * Evaluates how dangerous discarding `kind` is against riichi / aggressive opponents.
 * Lower score = safer tile.
 */
export function evaluateTileDanger(
  kind: TileKind,
  state: GameStateSnapshot,
  selfSeat: number,
  visibleCounts: number[]
): number {
  let danger = 0;
  const desc = getTileDescriptor(kind);

  for (const opp of state.players) {
    if (opp.seat === selfSeat) continue;
    const isThreat = opp.isRiichi || opp.melds.length >= 2;
    if (!isThreat) continue;

    const threatWeight = opp.isRiichi ? 1.0 : 0.45;
    const oppDiscards = new Set(opp.discards.map((d) => d.tile.kind));

    // 1. Genbutsu (100% safe against this Riichi opponent)
    if (oppDiscards.has(kind)) {
      continue;
    }

    // 2. Base danger by tile type
    let tileRisk = 10;
    if (desc.isHonor) {
      // Honors with 2+ already visible are very safe
      tileRisk = visibleCounts[kind] >= 3 ? 1 : visibleCounts[kind] >= 2 ? 3 : 6;
    } else if (desc.isTerminal) {
      tileRisk = 5;
    } else if (desc.rank === 2 || desc.rank === 8) {
      tileRisk = 8;
    } else if (desc.rank === 3 || desc.rank === 7) {
      tileRisk = 11;
    } else {
      // Middle tiles 4, 5, 6 are most dangerous
      tileRisk = 14;
    }

    // 3. Suji safety heuristic (e.g., if opponent discarded 4, 1 and 7 are safer)
    if (!desc.isHonor) {
      const suitStart = Math.floor(kind / 9) * 9;
      const r = desc.rank; // 1..9
      const hasMinus3 = r >= 4 && oppDiscards.has(suitStart + (r - 4));
      const hasPlus3 = r <= 6 && oppDiscards.has(suitStart + (r + 2));
      if ((r <= 3 && hasPlus3) || (r >= 7 && hasMinus3) || (r >= 4 && r <= 6 && hasMinus3 && hasPlus3)) {
        tileRisk *= 0.45;
      }
    }

    // 4. Kabe (wall) heuristic: if all 4 copies of an adjacent tile are visible
    if (!desc.isHonor) {
      const suitStart = Math.floor(kind / 9) * 9;
      const r = desc.rank;
      if (r === 1 && visibleCounts[suitStart + 1] === 4) tileRisk *= 0.3;
      if (r === 9 && visibleCounts[suitStart + 7] === 4) tileRisk *= 0.3;
    }

    danger += tileRisk * threatWeight;
  }

  return danger;
}

/**
 * Chooses which tile an AI seat discards and whether it declares Riichi.
 */
export function chooseAiDiscard(
  state: GameStateSnapshot,
  seat: number,
  difficulty: AiDifficulty
): AiDiscardDecision {
  const player = state.players[seat];
  const hand = player.hand;

  // If already in Riichi, must tsumogiri (discard drawn tile)
  if (player.isRiichi) {
    const drawn = hand.find((t) => t.id === player.drawnTileId) ?? hand[hand.length - 1];
    return { tileId: drawn.id, declareRiichi: false };
  }

  const openMeldsCount = player.melds.length;
  const visibleCounts = getVisibleTileCounts(state, seat);
  const doraKinds = getDoraKinds(state);
  const isClosed = player.melds.every((m) => !m.isOpen);
  const canAffordRiichi = isClosed && player.score >= 1000 && state.wall.length >= 4;

  // Deduplicate candidate discards by (kind, isRedFive) for speed
  const evaluated: Array<{
    tile: Tile;
    shanten: number;
    ukeire: number;
    danger: number;
    valueBonus: number;
    canRiichiAfter: boolean;
  }> = [];

  const seatWindKind = windToTileKind(player.seatWind);
  const roundWindKind = windToTileKind(state.roundWind);

  for (const candidate of hand) {
    const remaining = hand.filter((t) => t.id !== candidate.id);
    const remKinds = remaining.map((t) => t.kind);
    const uke = calculateUkeire(remKinds, openMeldsCount, visibleCounts);
    const danger = evaluateTileDanger(candidate.kind, state, seat, visibleCounts);

    // Value heuristics (keep dora, yakuhai pairs/triplets, red fives, flush potential)
    let valueBonus = 0;
    if (doraKinds.has(candidate.kind)) valueBonus -= 2.5;
    if (candidate.isRedFive) valueBonus -= 2.0;

    const desc = getTileDescriptor(candidate.kind);
    const remCounts = buildCounts(remKinds);
    if (desc.isHonor) {
      const isYakuhai =
        candidate.kind === seatWindKind ||
        candidate.kind === roundWindKind ||
        candidate.kind >= 31;
      if (!isYakuhai && remCounts[candidate.kind] === 0) {
        valueBonus += 1.6; // Prefer discarding isolated guest winds first
      } else if (isYakuhai && remCounts[candidate.kind] >= 1) {
        valueBonus -= 1.5; // Keep yakuhai pairs
      }
    } else if (desc.isTerminal && remCounts[candidate.kind] === 0) {
      valueBonus += 0.8; // Isolated terminals less flexible
    }

    // Check if discarding this tile leaves a valid tenpai hand with live waits for Riichi
    let canRiichiAfter = false;
    if (canAffordRiichi && uke.shanten === 0) {
      const waits = findTenpaiWaits(remKinds, openMeldsCount);
      if (waits.length > 0) canRiichiAfter = true;
    }

    evaluated.push({
      tile: candidate,
      shanten: uke.shanten,
      ukeire: uke.remainingCount,
      danger,
      valueBonus,
      canRiichiAfter,
    });
  }

  // --- EASY AI: Simple shanten bias with occasional suboptimal choices, no defensive folding ---
  if (difficulty === 'easy') {
    evaluated.sort((a, b) => {
      if (a.shanten !== b.shanten) return a.shanten - b.shanten;
      return b.ukeire - a.ukeire;
    });
    // Occasionally pick the 2nd or 3rd best option if not in tenpai
    const minShanten = evaluated[0].shanten;
    let pick = evaluated[0];
    if (minShanten > 0 && evaluated.length > 2) {
      // Deterministic pseudo-random spread based on turnCount + seat
      const spreadIdx = (state.turnCount + seat) % 3 === 0 ? 1 : 0;
      pick = evaluated[Math.min(spreadIdx, evaluated.length - 1)];
    }
    return {
      tileId: pick.tile.id,
      declareRiichi: pick.canRiichiAfter && pick.ukeire >= 2,
    };
  }

  // --- NORMAL AI: Strict shanten minimization + ukeire maximization + basic value ---
  if (difficulty === 'normal') {
    evaluated.sort((a, b) => {
      if (a.shanten !== b.shanten) return a.shanten - b.shanten;
      const scoreA = a.ukeire * 1.4 + a.valueBonus - a.danger * 0.15;
      const scoreB = b.ukeire * 1.4 + b.valueBonus - b.danger * 0.15;
      return scoreB - scoreA;
    });
    const best = evaluated[0];
    return {
      tileId: best.tile.id,
      declareRiichi: best.canRiichiAfter && best.ukeire >= 1,
    };
  }

  // --- HARD AI: Full efficiency + push/fold defense against Riichi threats ---
  const anyOppRiichi = state.players.some((p) => p.seat !== seat && p.isRiichi);
  const bestPossibleShanten = Math.min(...evaluated.map((e) => e.shanten));
  const shouldFold =
    anyOppRiichi &&
    bestPossibleShanten >= 2 &&
    state.wall.length < 48;

  if (shouldFold) {
    // Full betaori (defensive fold): choose safest tile first, then lowest shanten loss
    evaluated.sort((a, b) => {
      if (Math.abs(a.danger - b.danger) > 0.5) return a.danger - b.danger;
      if (a.shanten !== b.shanten) return a.shanten - b.shanten;
      return b.ukeire - a.ukeire;
    });
    return { tileId: evaluated[0].tile.id, declareRiichi: false };
  }

  // Push / balanced offense with danger awareness
  evaluated.sort((a, b) => {
    if (a.shanten !== b.shanten) return a.shanten - b.shanten;
    const dangerWeight = anyOppRiichi ? 0.55 : 0.1;
    const scoreA = a.ukeire * 1.8 + a.valueBonus * 1.3 - a.danger * dangerWeight;
    const scoreB = b.ukeire * 1.8 + b.valueBonus * 1.3 - b.danger * dangerWeight;
    return scoreB - scoreA;
  });

  const best = evaluated[0];
  // Hard AI declares Riichi when wait has good ukeire or when hand is closed with few tiles left
  const shouldRiichi =
    best.canRiichiAfter &&
    (best.ukeire >= 2 || state.wall.length < 24);

  return {
    tileId: best.tile.id,
    declareRiichi: shouldRiichi,
  };
}

/**
 * Decides whether an AI player should call Pon on a discarded tile.
 */
export function shouldAiCallPon(
  state: GameStateSnapshot,
  seat: number,
  discardTile: Tile,
  difficulty: AiDifficulty
): boolean {
  const player: PlayerState = state.players[seat];
  if (player.isRiichi) return false;

  const matching = player.hand.filter((t) => t.kind === discardTile.kind);
  if (matching.length < 2) return false;

  const currentKinds = player.hand.map((t) => t.kind);
  const currentShanten = calculateShanten(currentKinds, player.melds.length);

  // Simulate removing 2 matching tiles and opening a meld
  let removed = 0;
  const afterKinds = player.hand
    .filter((t) => {
      if (t.kind === discardTile.kind && removed < 2) {
        removed++;
        return false;
      }
      return true;
    })
    .map((t) => t.kind);
  const nextShanten = calculateShanten(afterKinds, player.melds.length + 1);

  const isYakuhai =
    discardTile.kind === windToTileKind(player.seatWind) ||
    discardTile.kind === windToTileKind(state.roundWind) ||
    discardTile.kind >= 31;

  if (difficulty === 'easy') {
    // Easy AI calls yakuhai or occasional random pon if it reduces shanten
    return isYakuhai || (nextShanten < currentShanten && state.turnCount % 3 === 0);
  }

  if (difficulty === 'normal') {
    if (isYakuhai) return true;
    // Call Pon if already open and improves shanten toward tenpai
    if (player.melds.length > 0 && nextShanten < currentShanten && nextShanten <= 1) {
      return true;
    }
    return false;
  }

  // Hard AI: Call Yakuhai Pon, or call toward fast Tanyao/Toitoi/Honitsu when already open or close to tenpai
  const anyOppRiichi = state.players.some((p) => p.seat !== seat && p.isRiichi);
  if (anyOppRiichi && nextShanten > 0) return false; // Don't open hand recklessly into Riichi unless reaching Tenpai

  if (isYakuhai && nextShanten <= currentShanten) return true;
  if (nextShanten === 0 && (player.melds.length > 0 || isAllSimplesHand(afterKinds, player, discardTile.kind))) {
    return true;
  }
  return false;
}

function isAllSimplesHand(
  afterKinds: TileKind[],
  player: PlayerState,
  calledKind: TileKind
): boolean {
  if (getTileDescriptor(calledKind).isTerminalOrHonor) return false;
  for (const m of player.melds) {
    if (m.tiles.some((t) => getTileDescriptor(t.kind).isTerminalOrHonor)) return false;
  }
  const nonSimpleCount = afterKinds.filter((k) => getTileDescriptor(k).isTerminalOrHonor).length;
  return nonSimpleCount <= 1; // At most 1 tile left to discard
}
