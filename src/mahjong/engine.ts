import {
  AiDifficulty,
  GameStateSnapshot,
  MatchLength,
  Meld,
  PendingCallOption,
  PlayerState,
  RoundResult,
  SeatIndex,
  Tile,
  TileKind,
  WinContext,
  Wind,
} from './types';
import { evaluateHand } from './yaku';
import { calculateShanten, findTenpaiWaits } from './shanten';
import { chooseAiDiscard, shouldAiCallPon } from './ai';
import { getTileDescriptor } from './tileAssets';

const WINDS: Wind[] = ['E', 'S', 'W', 'N'];
const AI_NAMES: Record<AiDifficulty, [string, string, string]> = {
  easy: ['Kenta', 'Mina', 'Sora'],
  normal: ['Haruto', 'Yuki', 'Ren'],
  hard: ['Akagi', 'Washizu', 'Kuro'],
};

export function sortHand(tiles: Tile[]): Tile[] {
  return [...tiles].sort((a, b) => {
    if (a.kind !== b.kind) return a.kind - b.kind;
    return Number(Boolean(a.isRedFive)) - Number(Boolean(b.isRedFive));
  });
}

export function createFullDeck(): Tile[] {
  const deck: Tile[] = [];
  let seq = 0;
  for (let kind = 0; kind < 34; kind++) {
    for (let copy = 0; copy < 4; copy++) {
      // Standard 3 red fives (one each for 5m=4, 5p=13, 5s=22)
      const isRedFive = copy === 0 && (kind === 4 || kind === 13 || kind === 22);
      deck.push({
        id: `t-${kind}-${copy}-${seq++}`,
        kind,
        isRedFive,
      });
    }
  }
  return deck;
}

export function shuffleTiles(tiles: Tile[], seed?: number): Tile[] {
  const arr = [...tiles];
  let s = seed ?? Math.floor(Math.random() * 2147483647);
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getSeatWind(seat: SeatIndex, dealerSeat: SeatIndex): Wind {
  const offset = (seat - dealerSeat + 4) % 4;
  return WINDS[offset];
}

function countAkaDora(player: PlayerState, extraTile?: Tile): number {
  let count = 0;
  for (const t of player.hand) if (t.isRedFive) count++;
  for (const m of player.melds) {
    for (const t of m.tiles) if (t.isRedFive) count++;
  }
  if (extraTile?.isRedFive) count++;
  return count;
}

function buildWinContext(
  state: GameStateSnapshot,
  player: PlayerState,
  winningTileKind: TileKind,
  isTsumo: boolean,
  extraTile?: Tile,
  overrides?: Partial<WinContext>
): WinContext {
  const doraIndicators = state.deadWall.slice(0, state.doraCount).map((t) => t.kind);
  const uraDoraIndicators = state.deadWall
    .slice(5, 5 + state.doraCount)
    .map((t) => t.kind);
  const noMeldsOnTable = state.players.every((p) => p.melds.length === 0);
  const isFirstTurnUninterrupted =
    isTsumo && player.discards.length === 0 && noMeldsOnTable;

  return {
    winningTileKind,
    isTsumo,
    seatWind: player.seatWind,
    roundWind: state.roundWind,
    isRiichi: player.isRiichi,
    isDoubleRiichi: player.isDoubleRiichi,
    isIppatsu: player.ippatsuEligible,
    isRinshan: false,
    isChankan: false,
    isHaitei: isTsumo && state.wall.length === 0,
    isHoutei: !isTsumo && state.wall.length === 0,
    isTenhou: isFirstTurnUninterrupted && player.seatWind === 'E' && state.turnCount === 0,
    isChiihou: isFirstTurnUninterrupted && player.seatWind !== 'E' && state.turnCount <= 3,
    doraIndicators,
    uraDoraIndicators,
    akaDoraCount: countAkaDora(player, extraTile),
    ...overrides,
  };
}

function isPlayerInFuriten(player: PlayerState): boolean {
  const waits = findTenpaiWaits(
    player.hand.map((t) => t.kind),
    player.melds.length
  );
  if (waits.length === 0) return false;
  const waitSet = new Set(waits);
  return player.discards.some((d) => waitSet.has(d.tile.kind));
}

export function createMatch(
  aiDifficulty: AiDifficulty,
  matchLength: MatchLength,
  seed?: number
): GameStateSnapshot {
  const names = AI_NAMES[aiDifficulty];
  const baseScores: [number, number, number, number] = [25000, 25000, 25000, 25000];
  return startRoundInternal({
    scores: baseScores,
    roundWind: 'E',
    roundNumber: 1,
    dealerSeat: 0,
    honba: 0,
    riichiSticks: 0,
    aiDifficulty,
    matchLength,
    aiNames: names,
    seed,
  });
}

interface StartRoundParams {
  scores: [number, number, number, number];
  roundWind: Wind;
  roundNumber: number;
  dealerSeat: SeatIndex;
  honba: number;
  riichiSticks: number;
  aiDifficulty: AiDifficulty;
  matchLength: MatchLength;
  aiNames: [string, string, string];
  seed?: number;
}

function startRoundInternal(params: StartRoundParams): GameStateSnapshot {
  const deck = shuffleTiles(createFullDeck(), params.seed);
  // Dead wall = 14 tiles (indices 0..4 dora indicators, 5..9 ura-dora, 10..13 rinshan draws)
  const deadWall = deck.slice(0, 14);
  let wallCursor = 14;

  const players: PlayerState[] = [];
  for (let i = 0; i < 4; i++) {
    const seat = i as SeatIndex;
    const handTiles = sortHand(deck.slice(wallCursor, wallCursor + 13));
    wallCursor += 13;
    players.push({
      seat,
      name: seat === 0 ? 'You' : params.aiNames[seat - 1],
      isHuman: seat === 0,
      seatWind: getSeatWind(seat, params.dealerSeat),
      score: params.scores[seat],
      hand: handTiles,
      drawnTileId: null,
      melds: [],
      discards: [],
      isRiichi: false,
      isDoubleRiichi: false,
      ippatsuEligible: false,
      riichiTurn: null,
      furiten: false,
    });
  }

  // Dealer draws 14th tile to start
  const firstDraw = deck[wallCursor++];
  const wall = deck.slice(wallCursor);
  const dealer = players[params.dealerSeat];
  dealer.hand = [...dealer.hand, firstDraw];
  dealer.drawnTileId = firstDraw.id;

  const state: GameStateSnapshot = {
    screen: 'playing',
    phase: 'waiting_for_discard',
    roundWind: params.roundWind,
    roundNumber: params.roundNumber,
    dealerSeat: params.dealerSeat,
    honba: params.honba,
    riichiSticks: params.riichiSticks,
    activeSeat: params.dealerSeat,
    turnCount: 0,
    wall,
    deadWall,
    doraCount: 1,
    players: players as [PlayerState, PlayerState, PlayerState, PlayerState],
    lastDiscard: null,
    pendingHumanCalls: [],
    riichiDiscardOptions: [],
    statusBanner:
      params.dealerSeat === 0
        ? 'Your turn — select a tile to discard'
        : `${players[params.dealerSeat].name} is thinking…`,
    lastCallAnnouncement: null,
    roundResult: null,
    aiDifficulty: params.aiDifficulty,
    matchLength: params.matchLength,
  };

  if (params.dealerSeat === 0) {
    state.pendingHumanCalls = computeSelfTurnActions(state, 0, firstDraw);
  }

  return state;
}

/**
 * Computes self-turn actions available to a player who just drew (Tsumo, Riichi, Closed/Added Kan).
 */
export function computeSelfTurnActions(
  state: GameStateSnapshot,
  seat: SeatIndex,
  drawnTile: Tile | null,
  isRinshan = false
): PendingCallOption[] {
  const player = state.players[seat];
  const options: PendingCallOption[] = [];

  // 1. Check Tsumo
  if (drawnTile) {
    const ctx = buildWinContext(state, player, drawnTile.kind, true, undefined, {
      isRinshan,
    });
    const ev = evaluateHand(
      player.hand.map((t) => t.kind),
      player.melds,
      ctx
    );
    if (ev.isWinning) {
      options.push({
        type: 'tsumo',
        seat,
        targetTile: drawnTile,
        label: ev.limitLabel ? `Tsumo · ${ev.limitLabel}` : `Tsumo · ${ev.han} Han`,
      });
    }
  }

  // 2. Check Riichi (closed hand, not already riichi, score >= 1000, >= 4 tiles in wall)
  const isClosed = player.melds.every((m) => !m.isOpen);
  if (!player.isRiichi && isClosed && player.score >= 1000 && state.wall.length >= 4) {
    const validRiichiDiscards = findRiichiDiscardIds(player);
    if (validRiichiDiscards.length > 0) {
      options.push({
        type: 'riichi',
        seat,
        label: 'Riichi',
      });
    }
  }

  // 3. Check Closed Kan (4 identical in closed hand) or Added Kan (matching existing open Pon)
  if (state.wall.length >= 2 && state.doraCount < 5 && !player.isRiichi) {
    const byKind = new Map<TileKind, Tile[]>();
    for (const t of player.hand) {
      const list = byKind.get(t.kind) ?? [];
      list.push(t);
      byKind.set(t.kind, list);
    }
    for (const [kind, tiles] of byKind.entries()) {
      if (tiles.length === 4) {
        options.push({
          type: 'kan',
          seat,
          comboTiles: tiles,
          label: `Kan (${getTileDescriptor(kind).shortLabel})`,
        });
      }
    }
    for (const meld of player.melds) {
      if (meld.type === 'pon') {
        const match = player.hand.find((t) => t.kind === meld.tiles[0].kind);
        if (match) {
          options.push({
            type: 'kan',
            seat,
            comboTiles: [match],
            targetTile: match,
            label: `Add Kan (${getTileDescriptor(match.kind).shortLabel})`,
          });
        }
      }
    }
  }

  return options;
}

export function findRiichiDiscardIds(player: PlayerState): string[] {
  const validIds: string[] = [];
  for (const candidate of player.hand) {
    const remKinds = player.hand
      .filter((t) => t.id !== candidate.id)
      .map((t) => t.kind);
    if (calculateShanten(remKinds, player.melds.length) === 0) {
      const waits = findTenpaiWaits(remKinds, player.melds.length);
      if (waits.length > 0) {
        validIds.push(candidate.id);
      }
    }
  }
  return validIds;
}

function cloneState(state: GameStateSnapshot): GameStateSnapshot {
  return {
    ...state,
    wall: [...state.wall],
    deadWall: [...state.deadWall],
    players: state.players.map((p) => ({
      ...p,
      hand: [...p.hand],
      melds: p.melds.map((m) => ({ ...m, tiles: [...m.tiles] })),
      discards: [...p.discards],
    })) as [PlayerState, PlayerState, PlayerState, PlayerState],
    pendingHumanCalls: [...state.pendingHumanCalls],
    riichiDiscardOptions: [...state.riichiDiscardOptions],
  };
}

/**
 * Computes calls the human player (seat 0) can make on another player's discard.
 */
function computeHumanDiscardCalls(
  state: GameStateSnapshot,
  discardSeat: SeatIndex,
  tile: Tile
): PendingCallOption[] {
  if (discardSeat === 0) return [];
  const human = state.players[0];
  const options: PendingCallOption[] = [];

  // 1. Check Ron (if not furiten)
  const furiten = isPlayerInFuriten(human);
  if (!furiten) {
    const testKinds = [...human.hand.map((t) => t.kind), tile.kind];
    const ctx = buildWinContext(state, human, tile.kind, false, tile);
    const ev = evaluateHand(testKinds, human.melds, ctx);
    if (ev.isWinning) {
      options.push({
        type: 'ron',
        seat: 0,
        targetTile: tile,
        label: ev.limitLabel ? `Ron · ${ev.limitLabel}` : `Ron · ${ev.han} Han`,
      });
    }
  }

  // If human is in Riichi or wall is empty, cannot Pon/Chi/Kan
  if (human.isRiichi || state.wall.length === 0) {
    return options;
  }

  // 2. Check Pon & Open Kan
  const matching = human.hand.filter((t) => t.kind === tile.kind);
  if (matching.length >= 2) {
    options.push({
      type: 'pon',
      seat: 0,
      comboTiles: matching.slice(0, 2),
      targetTile: tile,
      label: `Pon (${getTileDescriptor(tile.kind).shortLabel})`,
    });
  }
  if (matching.length === 3 && state.wall.length >= 2 && state.doraCount < 5) {
    options.push({
      type: 'kan',
      seat: 0,
      comboTiles: matching,
      targetTile: tile,
      label: `Kan (${getTileDescriptor(tile.kind).shortLabel})`,
    });
  }

  // 3. Check Chi (only from Kamicha = left player = seat 3)
  if (discardSeat === 3 && tile.kind < 27) {
    const suitStart = Math.floor(tile.kind / 9) * 9;
    const rank = tile.kind - suitStart; // 0..8
    const findOne = (k: TileKind) => human.hand.find((t) => t.kind === k);

    const patterns: Array<[number, number]> = [];
    if (rank >= 2) patterns.push([tile.kind - 2, tile.kind - 1]);
    if (rank >= 1 && rank <= 7) patterns.push([tile.kind - 1, tile.kind + 1]);
    if (rank <= 6) patterns.push([tile.kind + 1, tile.kind + 2]);

    for (const [k1, k2] of patterns) {
      const t1 = findOne(k1);
      const t2 = findOne(k2);
      if (t1 && t2) {
        const seqCodes = [t1.kind, t2.kind, tile.kind]
          .sort((a, b) => a - b)
          .map((k) => getTileDescriptor(k).rank)
          .join('-');
        options.push({
          type: 'chi',
          seat: 0,
          comboTiles: [t1, t2],
          targetTile: tile,
          label: `Chi ${seqCodes}${getTileDescriptor(tile.kind).suit}`,
        });
      }
    }
  }

  return options;
}

/**
 * Transitions the round to a finished result (Tsumo, Ron, or Exhaustive Draw) and computes score deltas.
 */
function finalizeWin(
  state: GameStateSnapshot,
  winnerSeat: SeatIndex,
  loserSeat: SeatIndex | null,
  winningTile: Tile,
  isTsumo: boolean,
  isRinshan = false
): GameStateSnapshot {
  const next = cloneState(state);
  const winner = next.players[winnerSeat];

  const handKinds = isTsumo
    ? winner.hand.map((t) => t.kind)
    : [...winner.hand.map((t) => t.kind), winningTile.kind];

  const ctx = buildWinContext(
    next,
    winner,
    winningTile.kind,
    isTsumo,
    isTsumo ? undefined : winningTile,
    { isRinshan }
  );
  const evaluation = evaluateHand(handKinds, winner.melds, ctx);

  const deltas: Record<SeatIndex, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };
  const riichiBonus = next.riichiSticks * 1000;
  const honbaBonus = next.honba * 300;

  if (isTsumo) {
    for (let s = 0; s < 4; s++) {
      const seat = s as SeatIndex;
      if (seat === winnerSeat) continue;
      const payerIsDealer = next.players[seat].seatWind === 'E';
      const pay =
        winner.seatWind === 'E'
          ? evaluation.nonDealerPayment + next.honba * 100
          : (payerIsDealer ? evaluation.dealerPayment : evaluation.nonDealerPayment) +
            next.honba * 100;
      deltas[seat] -= pay;
      deltas[winnerSeat] += pay;
    }
    deltas[winnerSeat] += riichiBonus;
  } else if (loserSeat !== null) {
    const pay = evaluation.totalPoints + honbaBonus;
    deltas[loserSeat] -= pay;
    deltas[winnerSeat] += pay + riichiBonus;
  }

  for (let s = 0; s < 4; s++) {
    const seat = s as SeatIndex;
    next.players[seat].score += deltas[seat];
  }

  const isMatchOver = checkIfMatchEnds(next, winnerSeat === next.dealerSeat);
  const doraIndicators = next.deadWall.slice(0, next.doraCount);
  const uraDoraIndicators =
    winner.isRiichi || winner.isDoubleRiichi
      ? next.deadWall.slice(5, 5 + next.doraCount)
      : [];

  const result: RoundResult = {
    type: isTsumo ? 'tsumo' : 'ron',
    winnerSeat,
    loserSeat,
    winningTile,
    evaluation,
    tenpaiSeats: [winnerSeat],
    scoreDeltas: deltas,
    doraIndicators,
    uraDoraIndicators,
    isMatchOver,
    summaryText: `${winner.name} wins by ${isTsumo ? 'Tsumo' : 'Ron'} (${
      evaluation.limitLabel ?? `${evaluation.han} Han ${evaluation.fu} Fu`
    })`,
  };

  next.phase = 'round_ended';
  next.screen = isMatchOver ? 'match_over' : 'round_result';
  next.roundResult = result;
  next.pendingHumanCalls = [];
  next.statusBanner = result.summaryText;
  next.lastCallAnnouncement = {
    seat: winnerSeat,
    text: isTsumo ? 'TSUMO!' : 'RON!',
    timestamp: Date.now(),
  };

  return next;
}

function finalizeExhaustiveDraw(state: GameStateSnapshot): GameStateSnapshot {
  const next = cloneState(state);
  const tenpaiSeats: SeatIndex[] = [];
  for (const p of next.players) {
    const waits = findTenpaiWaits(
      p.hand.map((t) => t.kind),
      p.melds.length
    );
    if (waits.length > 0) tenpaiSeats.push(p.seat);
  }

  const deltas: Record<SeatIndex, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };
  if (tenpaiSeats.length > 0 && tenpaiSeats.length < 4) {
    const gainPerTenpai = 3000 / tenpaiSeats.length;
    const lossPerNoten = 3000 / (4 - tenpaiSeats.length);
    for (let s = 0; s < 4; s++) {
      const seat = s as SeatIndex;
      if (tenpaiSeats.includes(seat)) {
        deltas[seat] = gainPerTenpai;
      } else {
        deltas[seat] = -lossPerNoten;
      }
      next.players[seat].score += deltas[seat];
    }
  }

  const dealerTenpai = tenpaiSeats.includes(next.dealerSeat);
  const isMatchOver = checkIfMatchEnds(next, dealerTenpai);

  next.phase = 'round_ended';
  next.screen = isMatchOver ? 'match_over' : 'round_result';
  next.pendingHumanCalls = [];
  next.roundResult = {
    type: 'exhaustive_draw',
    winnerSeat: null,
    loserSeat: null,
    winningTile: null,
    evaluation: null,
    tenpaiSeats,
    scoreDeltas: deltas,
    doraIndicators: next.deadWall.slice(0, next.doraCount),
    uraDoraIndicators: [],
    isMatchOver,
    summaryText:
      tenpaiSeats.length === 0
        ? 'Exhaustive Draw — All players Noten'
        : `Exhaustive Draw — Tenpai: ${tenpaiSeats
            .map((s) => next.players[s].name)
            .join(', ')}`,
  };
  next.statusBanner = next.roundResult.summaryText;
  return next;
}

function checkIfMatchEnds(state: GameStateSnapshot, dealerRetains: boolean): boolean {
  // Bankrupt check (any player < 0)
  if (state.players.some((p) => p.score < 0)) return true;
  if (dealerRetains) return false;
  if (state.matchLength === 'east') {
    return state.roundWind === 'E' && state.roundNumber >= 4;
  }
  return state.roundWind === 'S' && state.roundNumber >= 4;
}

/**
 * Advances to the next seat and draws a tile from the live wall.
 */
function advanceToSeatAndDraw(
  state: GameStateSnapshot,
  nextSeat: SeatIndex
): GameStateSnapshot {
  if (state.wall.length === 0) {
    return finalizeExhaustiveDraw(state);
  }

  const next = cloneState(state);
  const drawnTile = next.wall.shift()!;
  const player = next.players[nextSeat];

  player.hand = [...sortHand(player.hand), drawnTile];
  player.drawnTileId = drawnTile.id;
  player.furiten = isPlayerInFuriten(player);

  next.activeSeat = nextSeat;
  next.phase = 'waiting_for_discard';
  next.turnCount += 1;
  next.pendingHumanCalls = [];
  next.riichiDiscardOptions = [];

  if (nextSeat === 0) {
    next.pendingHumanCalls = computeSelfTurnActions(next, 0, drawnTile);
    next.statusBanner =
      next.pendingHumanCalls.length > 0
        ? 'Action available or choose a tile to discard'
        : 'Your turn — select a tile to discard';
  } else {
    next.statusBanner = `${player.name} drew a tile…`;
  }

  return next;
}

/**
 * Executes a discard for `seat`, then checks for opponent Ron / Human calls / AI Pon,
 * or advances to the next player's draw.
 */
export function discardTile(
  state: GameStateSnapshot,
  seat: SeatIndex,
  tileId: string,
  declareRiichi = false
): GameStateSnapshot {
  if (state.phase === 'round_ended') return state;
  const next = cloneState(state);
  const player = next.players[seat];
  const tileIdx = player.hand.findIndex((t) => t.id === tileId);
  if (tileIdx === -1) return state;

  const isTsumogiri = player.drawnTileId === tileId;
  const [discarded] = player.hand.splice(tileIdx, 1);
  player.hand = sortHand(player.hand);
  player.drawnTileId = null;

  // Clear this player's ippatsu after they discard (unless they are declaring Riichi right now)
  if (player.ippatsuEligible) {
    player.ippatsuEligible = false;
  }

  if (declareRiichi && !player.isRiichi && player.score >= 1000) {
    const noMelds = next.players.every((p) => p.melds.length === 0);
    const isDouble = player.discards.length === 0 && noMelds;
    player.isRiichi = true;
    player.isDoubleRiichi = isDouble;
    player.ippatsuEligible = true;
    player.riichiTurn = player.discards.length;
    player.score -= 1000;
    next.riichiSticks += 1;
    next.lastCallAnnouncement = {
      seat,
      text: isDouble ? 'DOUBLE RIICHI!' : 'RIICHI!',
      timestamp: Date.now(),
    };
  }

  player.discards.push({
    tile: discarded,
    isRiichiDeclaration: declareRiichi,
    isTsumogiri,
  });
  player.furiten = isPlayerInFuriten(player);

  next.lastDiscard = { seat, tile: discarded };
  next.pendingHumanCalls = [];
  next.riichiDiscardOptions = [];

  // 1. Check if any AI opponent can Ron immediately (in turn order from discarder)
  for (let offset = 1; offset <= 3; offset++) {
    const oppSeat = ((seat + offset) % 4) as SeatIndex;
    if (oppSeat === 0) continue; // Human chooses Ron via call prompt
    const opp = next.players[oppSeat];
    if (isPlayerInFuriten(opp)) continue;
    const testKinds = [...opp.hand.map((t) => t.kind), discarded.kind];
    const ctx = buildWinContext(next, opp, discarded.kind, false, discarded);
    const ev = evaluateHand(testKinds, opp.melds, ctx);
    if (ev.isWinning) {
      return finalizeWin(next, oppSeat, seat, discarded, false);
    }
  }

  // 2. Check if Human (seat 0) has call opportunities (Ron / Pon / Kan / Chi)
  if (seat !== 0) {
    const humanCalls = computeHumanDiscardCalls(next, seat, discarded);
    if (humanCalls.length > 0) {
      next.phase = 'waiting_for_calls';
      next.pendingHumanCalls = humanCalls;
      next.statusBanner = `${player.name} discarded ${getTileDescriptor(discarded.kind).name} — Call available`;
      return next;
    }
  }

  // 3. Check if any AI wants to call Pon
  const afterAiCall = checkAiCallsAfterDiscard(next, seat, discarded);
  if (afterAiCall) return afterAiCall;

  // 4. Advance to next seat in turn order
  const nextSeat = ((seat + 1) % 4) as SeatIndex;
  return advanceToSeatAndDraw(next, nextSeat);
}

function checkAiCallsAfterDiscard(
  state: GameStateSnapshot,
  discardSeat: SeatIndex,
  discarded: Tile
): GameStateSnapshot | null {
  if (state.wall.length === 0) return null;
  for (let offset = 1; offset <= 3; offset++) {
    const aiSeat = ((discardSeat + offset) % 4) as SeatIndex;
    if (aiSeat === 0) continue;
    if (shouldAiCallPon(state, aiSeat, discarded, state.aiDifficulty)) {
      return executePon(state, aiSeat, discardSeat, discarded);
    }
  }
  return null;
}

function executePon(
  state: GameStateSnapshot,
  callerSeat: SeatIndex,
  fromSeat: SeatIndex,
  calledTile: Tile
): GameStateSnapshot {
  const next = cloneState(state);
  const caller = next.players[callerSeat];
  const fromPlayer = next.players[fromSeat];

  // Mark discard as called
  const lastD = fromPlayer.discards[fromPlayer.discards.length - 1];
  if (lastD && lastD.tile.id === calledTile.id) {
    lastD.wasCalled = true;
  }

  // Clear everyone's ippatsu when a call interrupts turn order
  for (const p of next.players) p.ippatsuEligible = false;

  const taken: Tile[] = [];
  caller.hand = caller.hand.filter((t) => {
    if (t.kind === calledTile.kind && taken.length < 2) {
      taken.push(t);
      return false;
    }
    return true;
  });

  const meld: Meld = {
    type: 'pon',
    tiles: [...taken, calledTile],
    calledTileId: calledTile.id,
    fromSeat,
    isOpen: true,
  };
  caller.melds.push(meld);
  caller.drawnTileId = null;

  next.activeSeat = callerSeat;
  next.phase = 'waiting_for_discard';
  next.pendingHumanCalls = [];
  next.lastCallAnnouncement = {
    seat: callerSeat,
    text: 'PON!',
    timestamp: Date.now(),
  };
  next.statusBanner =
    callerSeat === 0
      ? 'Pon called — select a tile to discard'
      : `${caller.name} called Pon!`;

  return next;
}

export function executeHumanCall(
  state: GameStateSnapshot,
  option: PendingCallOption
): GameStateSnapshot {
  if (option.type === 'pass') {
    return passHumanCall(state);
  }

  if (option.type === 'tsumo') {
    const human = state.players[0];
    const winTile =
      option.targetTile ??
      human.hand.find((t) => t.id === human.drawnTileId) ??
      human.hand[human.hand.length - 1];
    return finalizeWin(state, 0, null, winTile, true);
  }

  if (option.type === 'ron' && state.lastDiscard) {
    return finalizeWin(
      state,
      0,
      state.lastDiscard.seat,
      state.lastDiscard.tile,
      false
    );
  }

  if (option.type === 'riichi') {
    const next = cloneState(state);
    next.phase = 'riichi_tile_select';
    next.riichiDiscardOptions = findRiichiDiscardIds(next.players[0]);
    next.statusBanner = 'Select a highlighted tile to discard for Riichi';
    return next;
  }

  if (option.type === 'pon' && state.lastDiscard) {
    return executePon(state, 0, state.lastDiscard.seat, state.lastDiscard.tile);
  }

  if (option.type === 'chi' && state.lastDiscard && option.comboTiles) {
    const next = cloneState(state);
    const human = next.players[0];
    const fromSeat = state.lastDiscard.seat;
    const calledTile = state.lastDiscard.tile;
    const comboIds = new Set(option.comboTiles.map((t) => t.id));

    const fromPlayer = next.players[fromSeat];
    const lastD = fromPlayer.discards[fromPlayer.discards.length - 1];
    if (lastD && lastD.tile.id === calledTile.id) lastD.wasCalled = true;

    for (const p of next.players) p.ippatsuEligible = false;

    human.hand = human.hand.filter((t) => !comboIds.has(t.id));
    const meldTiles = sortHand([...option.comboTiles, calledTile]);
    human.melds.push({
      type: 'chi',
      tiles: meldTiles,
      calledTileId: calledTile.id,
      fromSeat,
      isOpen: true,
    });
    human.drawnTileId = null;

    next.activeSeat = 0;
    next.phase = 'waiting_for_discard';
    next.pendingHumanCalls = [];
    next.lastCallAnnouncement = {
      seat: 0,
      text: 'CHI!',
      timestamp: Date.now(),
    };
    next.statusBanner = 'Chi called — select a tile to discard';
    return next;
  }

  if (option.type === 'kan' && option.comboTiles) {
    return executeKan(state, 0, option);
  }

  return state;
}

function executeKan(
  state: GameStateSnapshot,
  seat: SeatIndex,
  option: PendingCallOption
): GameStateSnapshot {
  const next = cloneState(state);
  const player = next.players[seat];
  const combo = option.comboTiles ?? [];

  for (const p of next.players) p.ippatsuEligible = false;

  if (state.phase === 'waiting_for_calls' && state.lastDiscard) {
    // Open Kan from discard
    const fromSeat = state.lastDiscard.seat;
    const calledTile = state.lastDiscard.tile;
    const lastD = next.players[fromSeat].discards[next.players[fromSeat].discards.length - 1];
    if (lastD && lastD.tile.id === calledTile.id) lastD.wasCalled = true;

    const removeIds = new Set(combo.map((t) => t.id));
    player.hand = player.hand.filter((t) => !removeIds.has(t.id));
    player.melds.push({
      type: 'open_kan',
      tiles: [...combo, calledTile],
      calledTileId: calledTile.id,
      fromSeat,
      isOpen: true,
    });
  } else if (combo.length === 4) {
    // Closed Kan
    const removeIds = new Set(combo.map((t) => t.id));
    player.hand = player.hand.filter((t) => !removeIds.has(t.id));
    player.melds.push({
      type: 'closed_kan',
      tiles: [...combo],
      isOpen: false,
    });
  } else if (combo.length === 1) {
    // Added Kan (extending an existing Pon)
    const addTile = combo[0];
    player.hand = player.hand.filter((t) => t.id !== addTile.id);
    const ponMeld = player.melds.find(
      (m) => m.type === 'pon' && m.tiles[0].kind === addTile.kind
    );
    if (ponMeld) {
      ponMeld.type = 'added_kan';
      ponMeld.tiles.push(addTile);
    }
  }

  // Reveal a new Dora indicator & draw replacement tile from wall/dead wall
  if (next.doraCount < 5) next.doraCount += 1;
  const replacement = next.wall.pop();
  if (!replacement) return finalizeExhaustiveDraw(next);

  player.hand = [...sortHand(player.hand), replacement];
  player.drawnTileId = replacement.id;

  next.activeSeat = seat;
  next.phase = 'waiting_for_discard';
  next.lastCallAnnouncement = {
    seat,
    text: 'KAN!',
    timestamp: Date.now(),
  };

  if (seat === 0) {
    next.pendingHumanCalls = computeSelfTurnActions(next, 0, replacement, true);
    next.statusBanner = 'Kan declared — replacement tile drawn';
  }

  return next;
}

export function passHumanCall(state: GameStateSnapshot): GameStateSnapshot {
  if (state.phase === 'riichi_tile_select') {
    const next = cloneState(state);
    next.phase = 'waiting_for_discard';
    next.riichiDiscardOptions = [];
    next.statusBanner = 'Your turn — select a tile to discard';
    return next;
  }

  if (state.phase !== 'waiting_for_calls' || !state.lastDiscard) {
    const next = cloneState(state);
    next.pendingHumanCalls = [];
    return next;
  }

  const next = cloneState(state);
  next.pendingHumanCalls = [];

  // Let AI seats still check Pon if human passed
  const afterAiCall = checkAiCallsAfterDiscard(
    next,
    state.lastDiscard.seat,
    state.lastDiscard.tile
  );
  if (afterAiCall) return afterAiCall;

  const nextSeat = ((state.lastDiscard.seat + 1) % 4) as SeatIndex;
  return advanceToSeatAndDraw(next, nextSeat);
}

/**
 * Performs one turn step for the currently active AI seat.
 */
export function stepAiTurn(state: GameStateSnapshot): GameStateSnapshot {
  if (
    state.screen !== 'playing' ||
    state.phase !== 'waiting_for_discard' ||
    state.activeSeat === 0
  ) {
    return state;
  }

  const aiSeat = state.activeSeat;
  const player = state.players[aiSeat];
  const drawnTile =
    player.hand.find((t) => t.id === player.drawnTileId) ??
    player.hand[player.hand.length - 1];

  // 1. Check if AI can Tsumo
  if (drawnTile) {
    const ctx = buildWinContext(state, player, drawnTile.kind, true);
    const ev = evaluateHand(
      player.hand.map((t) => t.kind),
      player.melds,
      ctx
    );
    if (ev.isWinning) {
      return finalizeWin(state, aiSeat, null, drawnTile, true);
    }
  }

  // 2. Choose discard & optional Riichi via difficulty-tuned AI
  const decision = chooseAiDiscard(state, aiSeat, state.aiDifficulty);
  return discardTile(state, aiSeat, decision.tileId, decision.declareRiichi);
}

/**
 * Starts the next round following a round_result screen, preserving scores, honba, and wind progression.
 */
export function startNextRound(state: GameStateSnapshot, seed?: number): GameStateSnapshot {
  const result = state.roundResult;
  if (!result || result.isMatchOver) {
    return createMatch(state.aiDifficulty, state.matchLength, seed);
  }

  const dealerRetains =
    result.type === 'exhaustive_draw'
      ? result.tenpaiSeats.includes(state.dealerSeat)
      : result.winnerSeat === state.dealerSeat;

  let nextDealer = state.dealerSeat;
  let nextRoundNum = state.roundNumber;
  let nextWind = state.roundWind;
  let nextHonba = state.honba;
  const nextRiichiSticks =
    result.type === 'exhaustive_draw' ? state.riichiSticks : 0;

  if (dealerRetains) {
    nextHonba += 1;
  } else {
    nextDealer = ((state.dealerSeat + 1) % 4) as SeatIndex;
    nextHonba = result.type === 'exhaustive_draw' ? state.honba + 1 : 0;
    if (state.roundNumber < 4) {
      nextRoundNum = state.roundNumber + 1;
    } else {
      nextRoundNum = 1;
      nextWind = state.roundWind === 'E' ? 'S' : 'E';
    }
  }

  const scores: [number, number, number, number] = [
    state.players[0].score,
    state.players[1].score,
    state.players[2].score,
    state.players[3].score,
  ];
  const aiNames: [string, string, string] = [
    state.players[1].name,
    state.players[2].name,
    state.players[3].name,
  ];

  return startRoundInternal({
    scores,
    roundWind: nextWind,
    roundNumber: nextRoundNum,
    dealerSeat: nextDealer,
    honba: nextHonba,
    riichiSticks: nextRiichiSticks,
    aiDifficulty: state.aiDifficulty,
    matchLength: state.matchLength,
    aiNames,
    seed,
  });
}
