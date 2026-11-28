export type Suit = 'm' | 'p' | 's' | 'z';

/**
 * 34 unique tile kinds indexed 0..33:
 *  0..8  : 1m..9m (Manzu / Characters)
 *  9..17 : 1p..9p (Pinzu / Circles)
 * 18..26 : 1s..9s (Souzu / Bamboo)
 * 27..30 : E, S, W, N (Winds)
 * 31..33 : P (Haku/White), F (Hatsu/Green), C (Chun/Red) (Dragons)
 */
export type TileKind = number;

export interface Tile {
  id: string; // Unique instance id (0..135)
  kind: TileKind;
  isRedFive?: boolean;
}

export type Wind = 'E' | 'S' | 'W' | 'N';
export type SeatIndex = 0 | 1 | 2 | 3; // 0 = South (Human), 1 = East/Right, 2 = North/Across, 3 = West/Left

export type MeldType = 'chi' | 'pon' | 'open_kan' | 'closed_kan' | 'added_kan';

export interface Meld {
  type: MeldType;
  tiles: Tile[];
  calledTileId?: string;
  fromSeat?: SeatIndex;
  isOpen: boolean;
}

export interface DiscardEntry {
  tile: Tile;
  isRiichiDeclaration: boolean;
  isTsumogiri: boolean; // Discarded immediately after drawing
  wasCalled?: boolean;
}

export interface PlayerState {
  seat: SeatIndex;
  name: string;
  isHuman: boolean;
  seatWind: Wind;
  score: number;
  hand: Tile[]; // Closed hand (13 or 14 tiles)
  drawnTileId: string | null; // Highlights most recently drawn tile
  melds: Meld[];
  discards: DiscardEntry[];
  isRiichi: boolean;
  isDoubleRiichi: boolean;
  ippatsuEligible: boolean;
  riichiTurn: number | null;
  furiten: boolean;
}

export type GameTheme =
  | 'classic-felt'
  | 'midnight-slate'
  | 'high-contrast-dark'
  | 'high-contrast-light';

export type TileVisualStyle = 'uploaded' | 'engraved' | 'high-contrast';

export type FpsCap = 30 | 60 | 120 | 0; // 0 = Uncapped

export type AiDifficulty = 'easy' | 'normal' | 'hard';

export type MatchLength = 'east' | 'hanchan';

export type AiPace = 'fast' | 'normal' | 'deliberate';

export interface AppSettings {
  theme: GameTheme;
  tileStyle: TileVisualStyle;
  fpsCap: FpsCap;
  aiDifficulty: AiDifficulty;
  matchLength: MatchLength;
  aiPace: AiPace;
  reducedMotion: boolean;
  showShantenHint: boolean;
  soundEnabled: boolean;
}

export type CallActionType =
  | 'tsumo'
  | 'ron'
  | 'riichi'
  | 'pon'
  | 'chi'
  | 'kan'
  | 'pass';

export interface PendingCallOption {
  type: CallActionType;
  seat: SeatIndex;
  /** For chi/kan/riichi where multiple tile choices may exist */
  comboTiles?: Tile[];
  targetTile?: Tile;
  label: string;
}

export interface YakuMatch {
  id: string;
  name: string;
  japanese: string;
  han: number;
  isYakuman?: boolean;
  description: string;
}

export interface HandEvaluation {
  isWinning: boolean;
  isYakuman: boolean;
  yakumanMultiplier: number;
  yaku: YakuMatch[];
  han: number; // Total han including dora
  yakuHan: number; // Han from yaku only (must be >= 1 to win)
  doraCount: number;
  uraDoraCount: number;
  akaDoraCount: number;
  fu: number;
  fuBreakdown: string[];
  basePoints: number;
  totalPoints: number;
  dealerPayment: number;
  nonDealerPayment: number;
  limitLabel: string | null; // Mangan, Haneman, Baiman, Sanbaiman, Yakuman, Double Yakuman
  patternType: 'standard' | 'chiitoitsu' | 'kokushi' | 'none';
}

export interface WinContext {
  winningTileKind: TileKind;
  isTsumo: boolean;
  seatWind: Wind;
  roundWind: Wind;
  isRiichi: boolean;
  isDoubleRiichi: boolean;
  isIppatsu: boolean;
  isRinshan: boolean;
  isChankan: boolean;
  isHaitei: boolean;
  isHoutei: boolean;
  isTenhou: boolean;
  isChiihou: boolean;
  doraIndicators: TileKind[];
  uraDoraIndicators: TileKind[];
  akaDoraCount: number;
}

export type RoundOutcomeType = 'tsumo' | 'ron' | 'exhaustive_draw';

export interface RoundResult {
  type: RoundOutcomeType;
  winnerSeat: SeatIndex | null;
  loserSeat: SeatIndex | null; // For Ron
  winningTile: Tile | null;
  evaluation: HandEvaluation | null;
  tenpaiSeats: SeatIndex[];
  scoreDeltas: Record<SeatIndex, number>;
  doraIndicators: Tile[];
  uraDoraIndicators: Tile[];
  isMatchOver: boolean;
  summaryText: string;
}

export type AppScreen = 'title' | 'playing' | 'paused' | 'round_result' | 'match_over';

export type TurnPhase =
  | 'waiting_for_discard' // Active player has 14 tiles (or just called) and must discard
  | 'waiting_for_calls' // A tile was discarded; human has a call opportunity
  | 'riichi_tile_select' // Human clicked Riichi and must pick a valid tenpai-preserving discard
  | 'round_ended';

export interface GameStateSnapshot {
  screen: AppScreen;
  phase: TurnPhase;
  roundWind: Wind;
  roundNumber: number; // 1..4 within current wind
  dealerSeat: SeatIndex;
  honba: number; // Repeat counter
  riichiSticks: number; // 1000-pt sticks on table
  activeSeat: SeatIndex;
  turnCount: number;
  wall: Tile[];
  deadWall: Tile[];
  doraCount: number; // 1..5 revealed dora indicators
  players: [PlayerState, PlayerState, PlayerState, PlayerState];
  lastDiscard: { seat: SeatIndex; tile: Tile } | null;
  pendingHumanCalls: PendingCallOption[];
  riichiDiscardOptions: string[]; // Tile IDs valid to discard for Riichi
  statusBanner: string;
  lastCallAnnouncement: { seat: SeatIndex; text: string; timestamp: number } | null;
  roundResult: RoundResult | null;
  aiDifficulty: AiDifficulty;
  matchLength: MatchLength;
}
