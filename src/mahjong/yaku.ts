import {
  HandEvaluation,
  Meld,
  TileKind,
  WinContext,
  YakuMatch,
} from './types';
import {
  getNextDoraTile,
  getTileDescriptor,
  windToTileKind,
} from './tileAssets';
import { buildCounts } from './shanten';

export interface YakuCatalogEntry {
  id: string;
  name: string;
  japanese: string;
  closedHan: number;
  openHan: number; // 0 means closed-hand only
  category: '1 Han' | '2 Han' | '3 Han' | '6 Han' | 'Yakuman';
  description: string;
  sampleHand: string; // Compact notation for 14-tile showcase
  sampleWinTile: string;
  sampleIsTsumo?: boolean;
  sampleRiichi?: boolean;
  sampleNote?: string;
}

export const YAKU_CATALOG: YakuCatalogEntry[] = [
  // 1 HAN
  {
    id: 'menzen_tsumo',
    name: 'Fully Concealed Hand',
    japanese: '門前清自摸和 (Menzen Tsumo)',
    closedHan: 1,
    openHan: 0,
    category: '1 Han',
    description: 'Win by self-draw (Tsumo) with a completely closed hand.',
    sampleHand: '234m456p567s345m88p',
    sampleWinTile: '8p',
    sampleIsTsumo: true,
  },
  {
    id: 'riichi',
    name: 'Riichi',
    japanese: '立直 (Riichi)',
    closedHan: 1,
    openHan: 0,
    category: '1 Han',
    description: 'Declare ready (Tenpai) with a closed hand by wagering 1,000 points.',
    sampleHand: '123m456p789s234m55p',
    sampleWinTile: '4m',
    sampleRiichi: true,
  },
  {
    id: 'ippatsu',
    name: 'Ippatsu',
    japanese: '一発 (Ippatsu)',
    closedHan: 1,
    openHan: 0,
    category: '1 Han',
    description: 'Win within one uninterrupted go-around after declaring Riichi.',
    sampleHand: '123m456p789s234m55p',
    sampleWinTile: '4m',
    sampleRiichi: true,
    sampleNote: 'Requires Riichi and winning before your next turn with no calls.',
  },
  {
    id: 'pinfu',
    name: 'Pinfu',
    japanese: '平和 (Pinfu)',
    closedHan: 1,
    openHan: 0,
    category: '1 Han',
    description: 'Closed hand with 4 sequences, a valueless pair, and a two-sided (ryanmen) wait.',
    sampleHand: '234m345p678s456m22p',
    sampleWinTile: '6m',
  },
  {
    id: 'tanyao',
    name: 'All Simples',
    japanese: '断么九 (Tanyao)',
    closedHan: 1,
    openHan: 1,
    category: '1 Han',
    description: 'Hand composed exclusively of numbered tiles 2 through 8 (no terminals or honors).',
    sampleHand: '234m456p345s678s55m',
    sampleWinTile: '5m',
  },
  {
    id: 'iipeikou',
    name: 'Pure Double Sequence',
    japanese: '一盃口 (Iipeikou)',
    closedHan: 1,
    openHan: 0,
    category: '1 Han',
    description: 'Two identical sequences in the same suit (closed hand only).',
    sampleHand: '223344m567p345s99p',
    sampleWinTile: '4m',
  },
  {
    id: 'yakuhai_seat',
    name: 'Seat Wind',
    japanese: '自風牌 (Jikaze)',
    closedHan: 1,
    openHan: 1,
    category: '1 Han',
    description: 'Triplet or quad of your own seat wind.',
    sampleHand: '123m456p789sEEE55p',
    sampleWinTile: 'E',
  },
  {
    id: 'yakuhai_round',
    name: 'Prevalent Wind',
    japanese: '場風牌 (Bakaze)',
    closedHan: 1,
    openHan: 1,
    category: '1 Han',
    description: 'Triplet or quad of the current round wind.',
    sampleHand: '234m567p234sEEE66m',
    sampleWinTile: 'E',
  },
  {
    id: 'yakuhai_haku',
    name: 'White Dragon (Haku)',
    japanese: '白 (Haku)',
    closedHan: 1,
    openHan: 1,
    category: '1 Han',
    description: 'Triplet or quad of White Dragons (P).',
    sampleHand: '234m456p678sPPP22m',
    sampleWinTile: 'P',
  },
  {
    id: 'yakuhai_hatsu',
    name: 'Green Dragon (Hatsu)',
    japanese: '發 (Hatsu)',
    closedHan: 1,
    openHan: 1,
    category: '1 Han',
    description: 'Triplet or quad of Green Dragons (F).',
    sampleHand: '234m456p678sFFF22m',
    sampleWinTile: 'F',
  },
  {
    id: 'yakuhai_chun',
    name: 'Red Dragon (Chun)',
    japanese: '中 (Chun)',
    closedHan: 1,
    openHan: 1,
    category: '1 Han',
    description: 'Triplet or quad of Red Dragons (C).',
    sampleHand: '234m456p678sCCC22m',
    sampleWinTile: 'C',
  },
  {
    id: 'rinshan',
    name: 'After a Kan',
    japanese: '嶺上開花 (Rinshan Kaihou)',
    closedHan: 1,
    openHan: 1,
    category: '1 Han',
    description: 'Win on the dead-wall replacement tile drawn after declaring a Kan.',
    sampleHand: '234m456p789sCCC22m',
    sampleWinTile: '2m',
    sampleIsTsumo: true,
    sampleNote: 'Awarded automatically when winning on a Kan replacement draw.',
  },
  {
    id: 'chankan',
    name: 'Robbing a Kan',
    japanese: '搶槓 (Chankan)',
    closedHan: 1,
    openHan: 1,
    category: '1 Han',
    description: 'Win by Ron off a tile an opponent uses to extend a Pon into an Added Kan.',
    sampleHand: '234m456p678sCCC22m',
    sampleWinTile: '4m',
    sampleNote: 'Awarded when declaring Ron on an opponent’s added Kan.',
  },
  {
    id: 'haitei',
    name: 'Under the Sea',
    japanese: '海底摸月 (Haitei Raoyue)',
    closedHan: 1,
    openHan: 1,
    category: '1 Han',
    description: 'Win by self-draw on the very last tile of the live wall.',
    sampleHand: '234m456p678sCCC22m',
    sampleWinTile: '2m',
    sampleIsTsumo: true,
  },
  {
    id: 'houtei',
    name: 'Under the River',
    japanese: '河底撈魚 (Houtei Raoyui)',
    closedHan: 1,
    openHan: 1,
    category: '1 Han',
    description: 'Win by Ron off the final discard after the live wall is exhausted.',
    sampleHand: '234m456p678sCCC22m',
    sampleWinTile: '2m',
  },

  // 2 HAN
  {
    id: 'double_riichi',
    name: 'Double Riichi',
    japanese: '両立直 (Daburu Riichi)',
    closedHan: 2,
    openHan: 0,
    category: '2 Han',
    description: 'Declare Riichi on your very first uninterrupted turn.',
    sampleHand: '123m456p789s234m55p',
    sampleWinTile: '4m',
    sampleRiichi: true,
  },
  {
    id: 'chiitoitsu',
    name: 'Seven Pairs',
    japanese: '七対子 (Chiitoitsu)',
    closedHan: 2,
    openHan: 0,
    category: '2 Han',
    description: 'Seven distinct pairs in a closed hand (fixed 25 Fu).',
    sampleHand: '11m33m55p77p22s88sEE',
    sampleWinTile: 'E',
  },
  {
    id: 'chanta',
    name: 'Half Outside Hand',
    japanese: '混全帯么九 (Chanta)',
    closedHan: 2,
    openHan: 1,
    category: '2 Han',
    description: 'Every meld and the pair contains at least one terminal (1/9) or honor tile, with at least one sequence.',
    sampleHand: '123m789m123p789sEE',
    sampleWinTile: '9s',
  },
  {
    id: 'ittsuu',
    name: 'Pure Straight',
    japanese: '一気通貫 (Ittsuu)',
    closedHan: 2,
    openHan: 1,
    category: '2 Han',
    description: 'Sequences 1-2-3, 4-5-6, and 7-8-9 all in the same suit.',
    sampleHand: '123456789m456p22s',
    sampleWinTile: '9m',
  },
  {
    id: 'sanshoku_doujun',
    name: 'Mixed Triple Sequence',
    japanese: '三色同順 (Sanshoku Doujun)',
    closedHan: 2,
    openHan: 1,
    category: '2 Han',
    description: 'The same numerical sequence across Manzu, Pinzu, and Souzu.',
    sampleHand: '345m345p345s789m22p',
    sampleWinTile: '5s',
  },
  {
    id: 'sanshoku_doukou',
    name: 'Triple Triplets',
    japanese: '三色同刻 (Sanshoku Doukou)',
    closedHan: 2,
    openHan: 2,
    category: '2 Han',
    description: 'Triplets (or quads) of the same number in all three suits.',
    sampleHand: '666m666p666s234m99s',
    sampleWinTile: '6s',
  },
  {
    id: 'toitoi',
    name: 'All Triplets',
    japanese: '対々和 (Toitoi)',
    closedHan: 2,
    openHan: 2,
    category: '2 Han',
    description: 'All four melds are triplets or quads (no sequences).',
    sampleHand: '222m555p888sEEE44m',
    sampleWinTile: '4m',
  },
  {
    id: 'sanankou',
    name: 'Three Concealed Triplets',
    japanese: '三暗刻 (Sanankou)',
    closedHan: 2,
    openHan: 2,
    category: '2 Han',
    description: 'Three triplets (or quads) formed entirely without calling discards.',
    sampleHand: '222m555p888s345m77p',
    sampleWinTile: '5m',
    sampleIsTsumo: true,
  },
  {
    id: 'sankantsu',
    name: 'Three Quads',
    japanese: '三槓子 (Sankantsu)',
    closedHan: 2,
    openHan: 2,
    category: '2 Han',
    description: 'Three Kans (open or closed) declared by the player in one hand.',
    sampleHand: '222m555p888s345m77p',
    sampleWinTile: '5m',
    sampleNote: 'Evaluated when 3 Kan melds are present in the hand.',
  },
  {
    id: 'honroutou',
    name: 'All Terminals & Honors',
    japanese: '混老頭 (Honroutou)',
    closedHan: 2,
    openHan: 2,
    category: '2 Han',
    description: 'Every tile in the hand is a terminal (1, 9) or honor (always combines with Toitoi or Chiitoitsu).',
    sampleHand: '111m999m111pEEECC',
    sampleWinTile: 'C',
  },
  {
    id: 'shousangen',
    name: 'Little Three Dragons',
    japanese: '小三元 (Shousangen)',
    closedHan: 2,
    openHan: 2,
    category: '2 Han',
    description: 'Two dragon triplets/quads and a pair of the third dragon.',
    sampleHand: '234m567pPPPFFFCC',
    sampleWinTile: 'C',
  },

  // 3 HAN
  {
    id: 'honitsu',
    name: 'Half Flush',
    japanese: '混一色 (Honitsu)',
    closedHan: 3,
    openHan: 2,
    category: '3 Han',
    description: 'Tiles from a single numbered suit combined with honor tiles.',
    sampleHand: '123456789mEEECC',
    sampleWinTile: '9m',
  },
  {
    id: 'junchan',
    name: 'Full Outside Hand',
    japanese: '純全帯么九 (Junchan)',
    closedHan: 3,
    openHan: 2,
    category: '3 Han',
    description: 'Every meld and the pair contains a terminal (1 or 9) with no honors and at least one sequence.',
    sampleHand: '123m789m123p789s11s',
    sampleWinTile: '1s',
  },
  {
    id: 'ryanpeikou',
    name: 'Twice Pure Double Sequence',
    japanese: '二盃口 (Ryanpeikou)',
    closedHan: 3,
    openHan: 0,
    category: '3 Han',
    description: 'Two distinct sets of identical sequences in a closed hand (replaces Chiitoitsu & Iipeikou).',
    sampleHand: '223344m556677p88s',
    sampleWinTile: '8s',
  },

  // 6 HAN
  {
    id: 'chinitsu',
    name: 'Full Flush',
    japanese: '清一色 (Chinitsu)',
    closedHan: 6,
    openHan: 5,
    category: '6 Han',
    description: 'All tiles belong exclusively to one numbered suit with no honors.',
    sampleHand: '123345567789m22m',
    sampleWinTile: '9m',
  },

  // YAKUMAN
  {
    id: 'kokushi',
    name: 'Thirteen Orphans',
    japanese: '国士無双 (Kokushi Musou)',
    closedHan: 13,
    openHan: 0,
    category: 'Yakuman',
    description: 'One of each of the 13 terminals and honors plus one duplicate. 13-way wait awards Double Yakuman.',
    sampleHand: '19m19p19sESWNPFCC',
    sampleWinTile: 'C',
  },
  {
    id: 'suuankou',
    name: 'Four Concealed Triplets',
    japanese: '四暗刻 (Suuankou)',
    closedHan: 13,
    openHan: 0,
    category: 'Yakuman',
    description: 'Four concealed triplets/quads. Pair wait (Tanki) awards Double Yakuman.',
    sampleHand: '111m444p777sEEE99m',
    sampleWinTile: '9m',
    sampleIsTsumo: true,
  },
  {
    id: 'daisangen',
    name: 'Big Three Dragons',
    japanese: '大三元 (Daisangen)',
    closedHan: 13,
    openHan: 13,
    category: 'Yakuman',
    description: 'Triplets or quads of all three dragons (White, Green, Red).',
    sampleHand: '234mPPPFFFCCC55s',
    sampleWinTile: '5s',
  },
  {
    id: 'shousuushii',
    name: 'Little Four Winds',
    japanese: '小四喜 (Shousuushii)',
    closedHan: 13,
    openHan: 13,
    category: 'Yakuman',
    description: 'Triplets/quads of three winds and a pair of the fourth wind.',
    sampleHand: '234mEEESSSWWWNN',
    sampleWinTile: 'N',
  },
  {
    id: 'daisuushii',
    name: 'Big Four Winds',
    japanese: '大四喜 (Daisuushii)',
    closedHan: 26,
    openHan: 26,
    category: 'Yakuman',
    description: 'Triplets or quads of all four winds (Double Yakuman).',
    sampleHand: 'EEESSSWWWNNN55m',
    sampleWinTile: '5m',
  },
  {
    id: 'tsuuiisou',
    name: 'All Honors',
    japanese: '字一色 (Tsuuiisou)',
    closedHan: 13,
    openHan: 13,
    category: 'Yakuman',
    description: 'Every tile in the hand is a wind or dragon.',
    sampleHand: 'EEESSSPPPFFFCC',
    sampleWinTile: 'C',
  },
  {
    id: 'chinroutou',
    name: 'All Terminals',
    japanese: '清老頭 (Chinroutou)',
    closedHan: 13,
    openHan: 13,
    category: 'Yakuman',
    description: 'Every tile in the hand is a 1 or 9 (no honors, no simples).',
    sampleHand: '111m999m111p999s11s',
    sampleWinTile: '1s',
  },
  {
    id: 'ryuuiisou',
    name: 'All Green',
    japanese: '緑一色 (Ryuuiisou)',
    closedHan: 13,
    openHan: 13,
    category: 'Yakuman',
    description: 'Composed strictly of green tiles: 2s, 3s, 4s, 6s, 8s, and Green Dragon (F).',
    sampleHand: '234s234s666s888sFF',
    sampleWinTile: 'F',
  },
  {
    id: 'chuuren',
    name: 'Nine Gates',
    japanese: '九蓮宝燈 (Chuuren Poutou)',
    closedHan: 13,
    openHan: 0,
    category: 'Yakuman',
    description: 'Closed hand of 1112345678999 plus any tile of the same suit. 9-way wait is Double Yakuman.',
    sampleHand: '11123456789995m',
    sampleWinTile: '5m',
  },
  {
    id: 'suukantsu',
    name: 'Four Quads',
    japanese: '四槓子 (Suukantsu)',
    closedHan: 13,
    openHan: 13,
    category: 'Yakuman',
    description: 'Four Kans declared in a single hand.',
    sampleHand: '111m444p777sEEE99m',
    sampleWinTile: '9m',
    sampleNote: 'Evaluated when 4 Kan melds are present.',
  },
  {
    id: 'tenhou',
    name: 'Blessing of Heaven',
    japanese: '天和 (Tenhou)',
    closedHan: 13,
    openHan: 0,
    category: 'Yakuman',
    description: 'Dealer wins on the initial 14-tile dealt hand before any discards.',
    sampleHand: '123m456p789s234m55p',
    sampleWinTile: '5p',
    sampleIsTsumo: true,
    sampleNote: 'Triggered on dealer first-turn win.',
  },
  {
    id: 'chiihou',
    name: 'Blessing of Earth',
    japanese: '地和 (Chiihou)',
    closedHan: 13,
    openHan: 0,
    category: 'Yakuman',
    description: 'Non-dealer wins on their very first self-draw with no prior calls.',
    sampleHand: '123m456p789s234m55p',
    sampleWinTile: '5p',
    sampleIsTsumo: true,
    sampleNote: 'Triggered on non-dealer uninterrupted first draw.',
  },
];

interface DecomposedMeld {
  type: 'seq' | 'trip' | 'quad';
  baseKind: TileKind; // Lowest kind for seq, or tile kind for trip/quad
  isOpen: boolean;
}

interface StandardDecomposition {
  pair: TileKind;
  melds: DecomposedMeld[];
}

function decomposeStandard(
  closedCounts: number[],
  openMelds: Meld[]
): StandardDecomposition[] {
  const results: StandardDecomposition[] = [];
  const fixedMelds: DecomposedMeld[] = openMelds.map((m) => {
    const kinds = m.tiles.map((t) => t.kind).sort((a, b) => a - b);
    if (m.type === 'chi') {
      return { type: 'seq', baseKind: kinds[0], isOpen: true };
    }
    if (m.type === 'pon') {
      return { type: 'trip', baseKind: kinds[0], isOpen: true };
    }
    return {
      type: 'quad',
      baseKind: kinds[0],
      isOpen: m.type !== 'closed_kan',
    };
  });

  const needed = 4 - fixedMelds.length;

  function searchMelds(
    counts: number[],
    startIdx: number,
    acc: DecomposedMeld[],
    pair: TileKind
  ) {
    if (acc.length === needed) {
      results.push({ pair, melds: [...fixedMelds, ...acc] });
      return;
    }

    let i = startIdx;
    while (i < 34 && counts[i] === 0) i++;
    if (i >= 34) return;

    // Try triplet
    if (counts[i] >= 3) {
      counts[i] -= 3;
      acc.push({ type: 'trip', baseKind: i, isOpen: false });
      searchMelds(counts, i, acc, pair);
      acc.pop();
      counts[i] += 3;
    }

    // Try sequence (suited tiles rank 1..7)
    if (i < 27 && i % 9 <= 6 && counts[i + 1] > 0 && counts[i + 2] > 0) {
      counts[i]--;
      counts[i + 1]--;
      counts[i + 2]--;
      acc.push({ type: 'seq', baseKind: i, isOpen: false });
      searchMelds(counts, i, acc, pair);
      acc.pop();
      counts[i]++;
      counts[i + 1]++;
      counts[i + 2]++;
    }
  }

  for (let pair = 0; pair < 34; pair++) {
    if (closedCounts[pair] >= 2) {
      closedCounts[pair] -= 2;
      searchMelds(closedCounts, 0, [], pair);
      closedCounts[pair] += 2;
    }
  }

  return results;
}

function isKokushiHand(counts: number[], openMelds: Meld[]): { valid: boolean; isThirteenWait: boolean; winningKind: TileKind } {
  if (openMelds.length > 0) return { valid: false, isThirteenWait: false, winningKind: -1 };
  const terminals = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
  const termSet = new Set(terminals);
  let total = 0;
  let pairKind = -1;
  for (let i = 0; i < 34; i++) {
    if (counts[i] > 0 && !termSet.has(i)) return { valid: false, isThirteenWait: false, winningKind: -1 };
    total += counts[i];
  }
  if (total !== 14) return { valid: false, isThirteenWait: false, winningKind: -1 };
  for (const t of terminals) {
    if (counts[t] === 0) return { valid: false, isThirteenWait: false, winningKind: -1 };
    if (counts[t] === 2) pairKind = t;
  }
  return { valid: pairKind !== -1, isThirteenWait: false, winningKind: pairKind };
}

function isChiitoitsuHand(counts: number[], openMelds: Meld[]): boolean {
  if (openMelds.length > 0) return false;
  let pairs = 0;
  for (let i = 0; i < 34; i++) {
    if (counts[i] === 2) pairs++;
    else if (counts[i] !== 0) return false;
  }
  return pairs === 7;
}

function isChuurenHand(allCounts: number[], isClosed: boolean): { valid: boolean; pureNineWaitBase: boolean } {
  if (!isClosed) return { valid: false, pureNineWaitBase: false };
  // All tiles in one numbered suit
  for (let suit = 0; suit < 3; suit++) {
    const offset = suit * 9;
    let outside = false;
    for (let i = 0; i < 34; i++) {
      if ((i < offset || i >= offset + 9) && allCounts[i] > 0) {
        outside = true;
        break;
      }
    }
    if (outside) continue;

    // Needs >= 3 of 1 and 9, >= 1 of 2..8, total 14
    const req = [3, 1, 1, 1, 1, 1, 1, 1, 3];
    let ok = true;
    let total = 0;
    for (let r = 0; r < 9; r++) {
      if (allCounts[offset + r] < req[r]) ok = false;
      total += allCounts[offset + r];
    }
    if (ok && total === 14) {
      return { valid: true, pureNineWaitBase: true };
    }
  }
  return { valid: false, pureNineWaitBase: false };
}

function countDora(
  allTileKinds: TileKind[],
  indicators: TileKind[]
): number {
  let count = 0;
  for (const ind of indicators) {
    const target = getNextDoraTile(ind);
    for (const k of allTileKinds) {
      if (k === target) count++;
    }
  }
  return count;
}

function ceil100(n: number): number {
  return Math.ceil(n / 100) * 100;
}

function computePayments(
  han: number,
  fu: number,
  yakumanMult: number,
  isDealer: boolean,
  isTsumo: boolean
): {
  basePoints: number;
  totalPoints: number;
  dealerPayment: number;
  nonDealerPayment: number;
  limitLabel: string | null;
} {
  let basePoints = 0;
  let limitLabel: string | null = null;

  if (yakumanMult > 0) {
    basePoints = 8000 * yakumanMult;
    limitLabel = yakumanMult >= 2 ? `${yakumanMult}× Yakuman` : 'Yakuman';
  } else if (han >= 13) {
    basePoints = 8000;
    limitLabel = 'Kazoe Yakuman';
  } else if (han >= 11) {
    basePoints = 6000;
    limitLabel = 'Sanbaiman';
  } else if (han >= 8) {
    basePoints = 4000;
    limitLabel = 'Baiman';
  } else if (han >= 6) {
    basePoints = 3000;
    limitLabel = 'Haneman';
  } else {
    const raw = fu * Math.pow(2, han + 2);
    if (raw >= 2000 || han >= 5) {
      basePoints = 2000;
      limitLabel = 'Mangan';
    } else {
      basePoints = raw;
    }
  }

  if (isTsumo) {
    if (isDealer) {
      const each = ceil100(basePoints * 2);
      return {
        basePoints,
        totalPoints: each * 3,
        dealerPayment: 0,
        nonDealerPayment: each,
        limitLabel,
      };
    } else {
      const dealerPay = ceil100(basePoints * 2);
      const nonDealerPay = ceil100(basePoints);
      return {
        basePoints,
        totalPoints: dealerPay + nonDealerPay * 2,
        dealerPayment: dealerPay,
        nonDealerPayment: nonDealerPay,
        limitLabel,
      };
    }
  } else {
    const ronTotal = ceil100(basePoints * (isDealer ? 6 : 4));
    return {
      basePoints,
      totalPoints: ronTotal,
      dealerPayment: ronTotal,
      nonDealerPayment: ronTotal,
      limitLabel,
    };
  }
}

function makeEmptyEval(): HandEvaluation {
  return {
    isWinning: false,
    isYakuman: false,
    yakumanMultiplier: 0,
    yaku: [],
    han: 0,
    yakuHan: 0,
    doraCount: 0,
    uraDoraCount: 0,
    akaDoraCount: 0,
    fu: 0,
    fuBreakdown: [],
    basePoints: 0,
    totalPoints: 0,
    dealerPayment: 0,
    nonDealerPayment: 0,
    limitLabel: null,
    patternType: 'none',
  };
}

/**
 * Evaluates any closed hand + open melds + WinContext against every standard
 * Riichi Mahjong Yaku & Yakuman, returning the highest-scoring legal interpretation.
 */
export function evaluateHand(
  closedKinds: TileKind[],
  openMelds: Meld[],
  ctx: WinContext
): HandEvaluation {
  const closedCounts = buildCounts(closedKinds);
  const allTileKinds: TileKind[] = [...closedKinds];
  for (const m of openMelds) {
    for (const t of m.tiles) allTileKinds.push(t.kind);
  }
  const allCounts = buildCounts(allTileKinds);
  const isClosed = openMelds.every((m) => !m.isOpen);
  const isDealer = ctx.seatWind === 'E';

  const doraCount = countDora(allTileKinds, ctx.doraIndicators);
  const uraDoraCount =
    ctx.isRiichi || ctx.isDoubleRiichi
      ? countDora(allTileKinds, ctx.uraDoraIndicators)
      : 0;
  const akaDoraCount = ctx.akaDoraCount;

  const candidates: HandEvaluation[] = [];

  // 1. Check Kokushi Musou (Thirteen Orphans)
  const kokushi = isKokushiHand(closedCounts, openMelds);
  if (kokushi.valid) {
    const isThirteenWait = kokushi.winningKind === ctx.winningTileKind;
    const yaku: YakuMatch[] = [];
    let yakumanMult = 0;

    if (ctx.isTenhou) {
      yakumanMult += 1;
      yaku.push({
        id: 'tenhou',
        name: 'Blessing of Heaven',
        japanese: '天和',
        han: 13,
        isYakuman: true,
        description: 'Dealer won on initial deal.',
      });
    } else if (ctx.isChiihou) {
      yakumanMult += 1;
      yaku.push({
        id: 'chiihou',
        name: 'Blessing of Earth',
        japanese: '地和',
        han: 13,
        isYakuman: true,
        description: 'Non-dealer won on first draw.',
      });
    }

    if (isThirteenWait) {
      yakumanMult += 2;
      yaku.push({
        id: 'kokushi_13',
        name: 'Thirteen Orphans (13-Wait)',
        japanese: '国士無双十三面待ち',
        han: 26,
        isYakuman: true,
        description: 'Completed 13-way wait on Kokushi Musou.',
      });
    } else {
      yakumanMult += 1;
      yaku.push({
        id: 'kokushi',
        name: 'Thirteen Orphans',
        japanese: '国士無双',
        han: 13,
        isYakuman: true,
        description: 'All 13 terminals and honors plus one duplicate.',
      });
    }

    const pay = computePayments(yakumanMult * 13, 0, yakumanMult, isDealer, ctx.isTsumo);
    candidates.push({
      isWinning: true,
      isYakuman: true,
      yakumanMultiplier: yakumanMult,
      yaku,
      han: yakumanMult * 13,
      yakuHan: yakumanMult * 13,
      doraCount: 0,
      uraDoraCount: 0,
      akaDoraCount: 0,
      fu: 0,
      fuBreakdown: ['Yakuman (Fu ignored)'],
      ...pay,
      patternType: 'kokushi',
    });
  }

  // 2. Check Chiitoitsu (Seven Pairs)
  if (isChiitoitsuHand(closedCounts, openMelds)) {
    const evalChii = evaluateChiitoitsu(
      allTileKinds,
      allCounts,
      ctx,
      isDealer,
      doraCount,
      uraDoraCount,
      akaDoraCount
    );
    if (evalChii.isWinning) candidates.push(evalChii);
  }

  // 3. Check Standard 4-Meld + Pair decompositions
  const decomps = decomposeStandard(closedCounts, openMelds);
  for (const dec of decomps) {
    const ev = evaluateStandardDecomposition(
      dec,
      allTileKinds,
      allCounts,
      isClosed,
      ctx,
      isDealer,
      doraCount,
      uraDoraCount,
      akaDoraCount
    );
    if (ev.isWinning) candidates.push(ev);
  }

  if (candidates.length === 0) return makeEmptyEval();

  candidates.sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    if (b.han !== a.han) return b.han - a.han;
    return b.fu - a.fu;
  });

  return candidates[0];
}

function evaluateChiitoitsu(
  allTileKinds: TileKind[],
  allCounts: number[],
  ctx: WinContext,
  isDealer: boolean,
  doraCount: number,
  uraDoraCount: number,
  akaDoraCount: number
): HandEvaluation {
  const yakumanList: YakuMatch[] = [];
  let yakumanMult = 0;

  if (ctx.isTenhou) {
    yakumanMult += 1;
    yakumanList.push({
      id: 'tenhou',
      name: 'Blessing of Heaven',
      japanese: '天和',
      han: 13,
      isYakuman: true,
      description: 'Dealer initial deal win.',
    });
  } else if (ctx.isChiihou) {
    yakumanMult += 1;
    yakumanList.push({
      id: 'chiihou',
      name: 'Blessing of Earth',
      japanese: '地和',
      han: 13,
      isYakuman: true,
      description: 'Non-dealer first draw win.',
    });
  }

  const allHonors = allTileKinds.every((k) => getTileDescriptor(k).isHonor);
  if (allHonors) {
    yakumanMult += 1;
    yakumanList.push({
      id: 'tsuuiisou',
      name: 'All Honors',
      japanese: '字一色',
      han: 13,
      isYakuman: true,
      description: 'Seven pairs consisting solely of honor tiles.',
    });
  }

  if (yakumanMult > 0) {
    const pay = computePayments(yakumanMult * 13, 0, yakumanMult, isDealer, ctx.isTsumo);
    return {
      isWinning: true,
      isYakuman: true,
      yakumanMultiplier: yakumanMult,
      yaku: yakumanList,
      han: yakumanMult * 13,
      yakuHan: yakumanMult * 13,
      doraCount: 0,
      uraDoraCount: 0,
      akaDoraCount: 0,
      fu: 25,
      fuBreakdown: ['Yakuman (Fu ignored)'],
      ...pay,
      patternType: 'chiitoitsu',
    };
  }

  const yaku: YakuMatch[] = [
    {
      id: 'chiitoitsu',
      name: 'Seven Pairs',
      japanese: '七対子',
      han: 2,
      description: 'Seven distinct pairs.',
    },
  ];

  addSituationalYaku(yaku, true, ctx);

  // Tanyao
  if (allTileKinds.every((k) => !getTileDescriptor(k).isTerminalOrHonor)) {
    yaku.push({
      id: 'tanyao',
      name: 'All Simples',
      japanese: '断么九',
      han: 1,
      description: 'No terminals or honors.',
    });
  }

  // Honroutou
  if (allTileKinds.every((k) => getTileDescriptor(k).isTerminalOrHonor)) {
    yaku.push({
      id: 'honroutou',
      name: 'All Terminals & Honors',
      japanese: '混老頭',
      han: 2,
      description: 'Only 1s, 9s, and honor tiles.',
    });
  }

  // Flush (Honitsu / Chinitsu)
  addFlushYaku(yaku, allCounts, true);

  const yakuHan = yaku.reduce((s, y) => s + y.han, 0);
  const totalHan = yakuHan + doraCount + uraDoraCount + akaDoraCount;
  const pay = computePayments(totalHan, 25, 0, isDealer, ctx.isTsumo);

  return {
    isWinning: true,
    isYakuman: false,
    yakumanMultiplier: 0,
    yaku,
    han: totalHan,
    yakuHan,
    doraCount,
    uraDoraCount,
    akaDoraCount,
    fu: 25,
    fuBreakdown: ['Chiitoitsu fixed 25 Fu'],
    ...pay,
    patternType: 'chiitoitsu',
  };
}

function addSituationalYaku(yaku: YakuMatch[], isClosed: boolean, ctx: WinContext): void {
  if (ctx.isDoubleRiichi && isClosed) {
    yaku.push({
      id: 'double_riichi',
      name: 'Double Riichi',
      japanese: '両立直',
      han: 2,
      description: 'Riichi declared on the first uninterrupted turn.',
    });
  } else if (ctx.isRiichi && isClosed) {
    yaku.push({
      id: 'riichi',
      name: 'Riichi',
      japanese: '立直',
      han: 1,
      description: 'Declared ready with a closed hand.',
    });
  }

  if (ctx.isIppatsu && (ctx.isRiichi || ctx.isDoubleRiichi) && isClosed) {
    yaku.push({
      id: 'ippatsu',
      name: 'Ippatsu',
      japanese: '一発',
      han: 1,
      description: 'Won within one turn of declaring Riichi.',
    });
  }

  if (ctx.isTsumo && isClosed) {
    yaku.push({
      id: 'menzen_tsumo',
      name: 'Fully Concealed Hand',
      japanese: '門前清自摸和',
      han: 1,
      description: 'Self-drawn win with a closed hand.',
    });
  }

  if (ctx.isRinshan && ctx.isTsumo) {
    yaku.push({
      id: 'rinshan',
      name: 'After a Kan',
      japanese: '嶺上開花',
      han: 1,
      description: 'Won on a Kan replacement tile.',
    });
  }

  if (ctx.isChankan && !ctx.isTsumo) {
    yaku.push({
      id: 'chankan',
      name: 'Robbing a Kan',
      japanese: '搶槓',
      han: 1,
      description: 'Won by Ron on an opponent’s added Kan.',
    });
  }

  if (ctx.isHaitei && ctx.isTsumo) {
    yaku.push({
      id: 'haitei',
      name: 'Under the Sea',
      japanese: '海底摸月',
      han: 1,
      description: 'Won on the final live wall draw.',
    });
  }

  if (ctx.isHoutei && !ctx.isTsumo) {
    yaku.push({
      id: 'houtei',
      name: 'Under the River',
      japanese: '河底撈魚',
      han: 1,
      description: 'Won on the final discard.',
    });
  }
}

function addFlushYaku(yaku: YakuMatch[], allCounts: number[], isClosed: boolean): void {
  const suitsUsed = new Set<number>();
  let hasHonors = false;
  for (let i = 0; i < 34; i++) {
    if (allCounts[i] === 0) continue;
    if (i < 27) suitsUsed.add(Math.floor(i / 9));
    else hasHonors = true;
  }

  if (suitsUsed.size === 1) {
    if (hasHonors) {
      yaku.push({
        id: 'honitsu',
        name: 'Half Flush',
        japanese: '混一色',
        han: isClosed ? 3 : 2,
        description: 'Single numbered suit plus honors.',
      });
    } else {
      yaku.push({
        id: 'chinitsu',
        name: 'Full Flush',
        japanese: '清一色',
        han: isClosed ? 6 : 5,
        description: 'All tiles in a single numbered suit.',
      });
    }
  }
}

function evaluateStandardDecomposition(
  dec: StandardDecomposition,
  allTileKinds: TileKind[],
  allCounts: number[],
  isClosed: boolean,
  ctx: WinContext,
  isDealer: boolean,
  doraCount: number,
  uraDoraCount: number,
  akaDoraCount: number
): HandEvaluation {
  const { pair, melds } = dec;
  const seatWindKind = windToTileKind(ctx.seatWind);
  const roundWindKind = windToTileKind(ctx.roundWind);

  // Determine best wait interpretation (ryanmen vs tanki/kanchan/penchan/shanpon)
  const waitInfo = classifyBestWait(dec, ctx.winningTileKind, ctx.isTsumo);

  // Count concealed triplets/quads (a Ron-completed triplet is considered open for Sanankou/Suuankou)
  let concealedTriplets = 0;
  let kanCount = 0;
  for (let idx = 0; idx < melds.length; idx++) {
    const m = melds[idx];
    if (m.type === 'quad') kanCount++;
    if (m.type === 'trip' || m.type === 'quad') {
      const ronCompletedThis = !ctx.isTsumo && waitInfo.ronCompletedMeldIdx === idx;
      if (!m.isOpen && !ronCompletedThis) {
        concealedTriplets++;
      }
    }
  }

  // --- CHECK ALL YAKUMAN ---
  const yakuman: YakuMatch[] = [];
  let yakumanMult = 0;

  if (ctx.isTenhou) {
    yakumanMult += 1;
    yakuman.push({
      id: 'tenhou',
      name: 'Blessing of Heaven',
      japanese: '天和',
      han: 13,
      isYakuman: true,
      description: 'Dealer won on initial deal.',
    });
  } else if (ctx.isChiihou) {
    yakumanMult += 1;
    yakuman.push({
      id: 'chiihou',
      name: 'Blessing of Earth',
      japanese: '地和',
      han: 13,
      isYakuman: true,
      description: 'Non-dealer won on first draw.',
    });
  }

  // Suuankou (4 concealed triplets) & Suuankou Tanki
  if (concealedTriplets === 4) {
    if (waitInfo.isTanki) {
      yakumanMult += 2;
      yakuman.push({
        id: 'suuankou_tanki',
        name: 'Four Concealed Triplets (Pair Wait)',
        japanese: '四暗刻単騎',
        han: 26,
        isYakuman: true,
        description: 'Four concealed triplets completed on the pair wait.',
      });
    } else {
      yakumanMult += 1;
      yakuman.push({
        id: 'suuankou',
        name: 'Four Concealed Triplets',
        japanese: '四暗刻',
        han: 13,
        isYakuman: true,
        description: 'Four concealed triplets or closed quads.',
      });
    }
  }

  // Daisangen (Big Three Dragons)
  const dragonTriplets = melds.filter(
    (m) => (m.type === 'trip' || m.type === 'quad') && m.baseKind >= 31 && m.baseKind <= 33
  ).length;
  if (dragonTriplets === 3) {
    yakumanMult += 1;
    yakuman.push({
      id: 'daisangen',
      name: 'Big Three Dragons',
      japanese: '大三元',
      han: 13,
      isYakuman: true,
      description: 'Triplets/quads of White, Green, and Red Dragons.',
    });
  }

  // Shousuushii / Daisuushii (Four Winds)
  const windTriplets = melds.filter(
    (m) => (m.type === 'trip' || m.type === 'quad') && m.baseKind >= 27 && m.baseKind <= 30
  ).length;
  const windPair = pair >= 27 && pair <= 30;
  if (windTriplets === 4) {
    yakumanMult += 2;
    yakuman.push({
      id: 'daisuushii',
      name: 'Big Four Winds',
      japanese: '大四喜',
      han: 26,
      isYakuman: true,
      description: 'Triplets/quads of all four winds.',
    });
  } else if (windTriplets === 3 && windPair) {
    yakumanMult += 1;
    yakuman.push({
      id: 'shousuushii',
      name: 'Little Four Winds',
      japanese: '小四喜',
      han: 13,
      isYakuman: true,
      description: 'Three wind triplets/quads and a wind pair.',
    });
  }

  // Tsuuiisou (All Honors)
  if (allTileKinds.every((k) => getTileDescriptor(k).isHonor)) {
    yakumanMult += 1;
    yakuman.push({
      id: 'tsuuiisou',
      name: 'All Honors',
      japanese: '字一色',
      han: 13,
      isYakuman: true,
      description: 'All tiles are winds or dragons.',
    });
  }

  // Chinroutou (All Terminals)
  if (allTileKinds.every((k) => getTileDescriptor(k).isTerminal)) {
    yakumanMult += 1;
    yakuman.push({
      id: 'chinroutou',
      name: 'All Terminals',
      japanese: '清老頭',
      han: 13,
      isYakuman: true,
      description: 'All tiles are terminal 1s or 9s.',
    });
  }

  // Ryuuiisou (All Green)
  if (allTileKinds.every((k) => getTileDescriptor(k).isGreen)) {
    yakumanMult += 1;
    yakuman.push({
      id: 'ryuuiisou',
      name: 'All Green',
      japanese: '緑一色',
      han: 13,
      isYakuman: true,
      description: 'Composed exclusively of green tiles (2s, 3s, 4s, 6s, 8s, Hatsu).',
    });
  }

  // Chuuren Poutou (Nine Gates)
  const chuuren = isChuurenHand(allCounts, isClosed);
  if (chuuren.valid) {
    // Check if removing winning tile leaves exact 1112345678999 (9-way wait)
    const suitOffset = Math.floor(ctx.winningTileKind / 9) * 9;
    const req = [3, 1, 1, 1, 1, 1, 1, 1, 3];
    let isPureNine = true;
    for (let r = 0; r < 9; r++) {
      const c = allCounts[suitOffset + r] - (suitOffset + r === ctx.winningTileKind ? 1 : 0);
      if (c !== req[r]) isPureNine = false;
    }
    if (isPureNine) {
      yakumanMult += 2;
      yakuman.push({
        id: 'chuuren_pure',
        name: 'Pure Nine Gates',
        japanese: '純正九蓮宝燈',
        han: 26,
        isYakuman: true,
        description: 'Nine Gates completed on a 9-way wait.',
      });
    } else {
      yakumanMult += 1;
      yakuman.push({
        id: 'chuuren',
        name: 'Nine Gates',
        japanese: '九蓮宝燈',
        han: 13,
        isYakuman: true,
        description: '1112345678999 plus any tile of the same suit.',
      });
    }
  }

  // Suukantsu (Four Quads)
  if (kanCount === 4) {
    yakumanMult += 1;
    yakuman.push({
      id: 'suukantsu',
      name: 'Four Quads',
      japanese: '四槓子',
      han: 13,
      isYakuman: true,
      description: 'Four Kans declared in one hand.',
    });
  }

  if (yakumanMult > 0) {
    const pay = computePayments(yakumanMult * 13, 0, yakumanMult, isDealer, ctx.isTsumo);
    return {
      isWinning: true,
      isYakuman: true,
      yakumanMultiplier: yakumanMult,
      yaku: yakuman,
      han: yakumanMult * 13,
      yakuHan: yakumanMult * 13,
      doraCount: 0,
      uraDoraCount: 0,
      akaDoraCount: 0,
      fu: 0,
      fuBreakdown: ['Yakuman (Fu ignored)'],
      ...pay,
      patternType: 'standard',
    };
  }

  // --- STANDARD YAKU ---
  const yaku: YakuMatch[] = [];
  addSituationalYaku(yaku, isClosed, ctx);

  const sequences = melds.filter((m) => m.type === 'seq');
  const triplets = melds.filter((m) => m.type === 'trip' || m.type === 'quad');

  // Pinfu
  const isValuelessPair =
    pair !== seatWindKind &&
    pair !== roundWindKind &&
    pair < 31;
  const isPinfu =
    isClosed &&
    sequences.length === 4 &&
    isValuelessPair &&
    waitInfo.isRyanmen;
  if (isPinfu) {
    yaku.push({
      id: 'pinfu',
      name: 'Pinfu',
      japanese: '平和',
      han: 1,
      description: 'Four sequences, valueless pair, and two-sided wait.',
    });
  }

  // Tanyao (All Simples)
  if (allTileKinds.every((k) => !getTileDescriptor(k).isTerminalOrHonor)) {
    yaku.push({
      id: 'tanyao',
      name: 'All Simples',
      japanese: '断么九',
      han: 1,
      description: 'Only numbered tiles 2 through 8.',
    });
  }

  // Iipeikou / Ryanpeikou (closed hand only)
  if (isClosed && sequences.length >= 2) {
    const seqCounts = new Map<TileKind, number>();
    for (const s of sequences) {
      seqCounts.set(s.baseKind, (seqCounts.get(s.baseKind) ?? 0) + 1);
    }
    let identicalPairs = 0;
    for (const count of seqCounts.values()) {
      identicalPairs += Math.floor(count / 2);
    }
    if (identicalPairs === 2) {
      yaku.push({
        id: 'ryanpeikou',
        name: 'Twice Pure Double Sequence',
        japanese: '二盃口',
        han: 3,
        description: 'Two sets of identical sequences.',
      });
    } else if (identicalPairs === 1) {
      yaku.push({
        id: 'iipeikou',
        name: 'Pure Double Sequence',
        japanese: '一盃口',
        han: 1,
        description: 'Two identical sequences in the same suit.',
      });
    }
  }

  // Yakuhai (Seat Wind, Round Wind, Dragons)
  for (const m of triplets) {
    if (m.baseKind === seatWindKind) {
      yaku.push({
        id: 'yakuhai_seat',
        name: `Seat Wind (${ctx.seatWind})`,
        japanese: '自風牌',
        han: 1,
        description: 'Triplet/quad of your seat wind.',
      });
    }
    if (m.baseKind === roundWindKind) {
      yaku.push({
        id: 'yakuhai_round',
        name: `Prevalent Wind (${ctx.roundWind})`,
        japanese: '場風牌',
        han: 1,
        description: 'Triplet/quad of the round wind.',
      });
    }
    if (m.baseKind === 31) {
      yaku.push({
        id: 'yakuhai_haku',
        name: 'White Dragon (Haku)',
        japanese: '白',
        han: 1,
        description: 'Triplet/quad of White Dragons.',
      });
    } else if (m.baseKind === 32) {
      yaku.push({
        id: 'yakuhai_hatsu',
        name: 'Green Dragon (Hatsu)',
        japanese: '發',
        han: 1,
        description: 'Triplet/quad of Green Dragons.',
      });
    } else if (m.baseKind === 33) {
      yaku.push({
        id: 'yakuhai_chun',
        name: 'Red Dragon (Chun)',
        japanese: '中',
        han: 1,
        description: 'Triplet/quad of Red Dragons.',
      });
    }
  }

  // Shousangen (Little Three Dragons)
  if (dragonTriplets === 2 && pair >= 31 && pair <= 33) {
    yaku.push({
      id: 'shousangen',
      name: 'Little Three Dragons',
      japanese: '小三元',
      han: 2,
      description: 'Two dragon triplets and one dragon pair.',
    });
  }

  // Sanshoku Doujun (Mixed Triple Sequence)
  if (sequences.length >= 3) {
    const seqSet = new Set(sequences.map((s) => s.baseKind));
    for (let r = 0; r <= 6; r++) {
      if (seqSet.has(r) && seqSet.has(9 + r) && seqSet.has(18 + r)) {
        yaku.push({
          id: 'sanshoku_doujun',
          name: 'Mixed Triple Sequence',
          japanese: '三色同順',
          han: isClosed ? 2 : 1,
          description: `Same sequence (${r + 1}-${r + 2}-${r + 3}) in all three suits.`,
        });
        break;
      }
    }
  }

  // Sanshoku Doukou (Triple Triplets)
  if (triplets.length >= 3) {
    const tripSet = new Set(triplets.map((t) => t.baseKind));
    for (let r = 0; r < 9; r++) {
      if (tripSet.has(r) && tripSet.has(9 + r) && tripSet.has(18 + r)) {
        yaku.push({
          id: 'sanshoku_doukou',
          name: 'Triple Triplets',
          japanese: '三色同刻',
          han: 2,
          description: `Triplets of ${r + 1} across all three suits.`,
        });
        break;
      }
    }
  }

  // Ittsuu (Pure Straight)
  if (sequences.length >= 3) {
    const seqSet = new Set(sequences.map((s) => s.baseKind));
    for (let suit = 0; suit < 3; suit++) {
      const o = suit * 9;
      if (seqSet.has(o) && seqSet.has(o + 3) && seqSet.has(o + 6)) {
        yaku.push({
          id: 'ittsuu',
          name: 'Pure Straight',
          japanese: '一気通貫',
          han: isClosed ? 2 : 1,
          description: '1-2-3, 4-5-6, and 7-8-9 in one suit.',
        });
        break;
      }
    }
  }

  // Toitoi (All Triplets)
  if (triplets.length === 4) {
    yaku.push({
      id: 'toitoi',
      name: 'All Triplets',
      japanese: '対々和',
      han: 2,
      description: 'All four melds are triplets or quads.',
    });
  }

  // Sanankou (Three Concealed Triplets)
  if (concealedTriplets === 3) {
    yaku.push({
      id: 'sanankou',
      name: 'Three Concealed Triplets',
      japanese: '三暗刻',
      han: 2,
      description: 'Three concealed triplets/quads.',
    });
  }

  // Sankantsu (Three Quads)
  if (kanCount === 3) {
    yaku.push({
      id: 'sankantsu',
      name: 'Three Quads',
      japanese: '三槓子',
      han: 2,
      description: 'Three Kans in one hand.',
    });
  }

  // Honroutou vs Chanta vs Junchan
  const allTermOrHonor = allTileKinds.every((k) => getTileDescriptor(k).isTerminalOrHonor);
  if (allTermOrHonor) {
    yaku.push({
      id: 'honroutou',
      name: 'All Terminals & Honors',
      japanese: '混老頭',
      han: 2,
      description: 'Only terminals (1/9) and honor tiles.',
    });
  } else if (sequences.length > 0) {
    const pairIsTerminal = getTileDescriptor(pair).isTerminal;
    const pairIsHonor = getTileDescriptor(pair).isHonor;

    const everyMeldHasTerminal = melds.every((m) => {
      if (m.type === 'seq') {
        const rank = (m.baseKind % 9) + 1;
        return rank === 1 || rank === 7;
      }
      return getTileDescriptor(m.baseKind).isTerminal;
    });

    const everyMeldHasTermOrHonor = melds.every((m) => {
      if (m.type === 'seq') {
        const rank = (m.baseKind % 9) + 1;
        return rank === 1 || rank === 7;
      }
      return getTileDescriptor(m.baseKind).isTerminalOrHonor;
    });

    if (pairIsTerminal && everyMeldHasTerminal) {
      yaku.push({
        id: 'junchan',
        name: 'Full Outside Hand',
        japanese: '純全帯么九',
        han: isClosed ? 3 : 2,
        description: 'Every group contains a terminal 1 or 9, with no honors.',
      });
    } else if ((pairIsTerminal || pairIsHonor) && everyMeldHasTermOrHonor) {
      yaku.push({
        id: 'chanta',
        name: 'Half Outside Hand',
        japanese: '混全帯么九',
        han: isClosed ? 2 : 1,
        description: 'Every group contains a terminal or honor.',
      });
    }
  }

  // Honitsu / Chinitsu
  addFlushYaku(yaku, allCounts, isClosed);

  const yakuHan = yaku.reduce((s, y) => s + y.han, 0);
  if (yakuHan === 0) {
    return makeEmptyEval(); // No Yaku — cannot win in Riichi Mahjong
  }

  // --- FU CALCULATION ---
  const fuBreakdown: string[] = [];
  let fu = 20;
  if (isPinfu && ctx.isTsumo) {
    fu = 20;
    fuBreakdown.push('Pinfu Tsumo: 20 Fu');
  } else {
    fuBreakdown.push('Base: 20 Fu');
    if (isClosed && !ctx.isTsumo) {
      fu += 10;
      fuBreakdown.push('Closed Ron: +10 Fu');
    }
    if (ctx.isTsumo && !isPinfu) {
      fu += 2;
      fuBreakdown.push('Tsumo: +2 Fu');
    }

    // Wait fu
    if (waitInfo.waitFu > 0) {
      fu += waitInfo.waitFu;
      fuBreakdown.push(`${waitInfo.waitLabel}: +${waitInfo.waitFu} Fu`);
    }

    // Pair fu
    let pairFu = 0;
    if (pair === seatWindKind) pairFu += 2;
    if (pair === roundWindKind) pairFu += 2;
    if (pair >= 31) pairFu += 2;
    if (pairFu > 0) {
      fu += pairFu;
      fuBreakdown.push(`Valued Pair: +${pairFu} Fu`);
    }

    // Meld fu
    for (let i = 0; i < melds.length; i++) {
      const m = melds[i];
      if (m.type === 'seq') continue;
      const isTermHon = getTileDescriptor(m.baseKind).isTerminalOrHonor;
      const ronOpened = !ctx.isTsumo && waitInfo.ronCompletedMeldIdx === i;
      const open = m.isOpen || ronOpened;
      let mFu = 0;
      if (m.type === 'trip') {
        mFu = open ? (isTermHon ? 4 : 2) : isTermHon ? 8 : 4;
      } else {
        mFu = open ? (isTermHon ? 16 : 8) : isTermHon ? 32 : 16;
      }
      fu += mFu;
      fuBreakdown.push(
        `${open ? 'Open' : 'Closed'} ${m.type === 'quad' ? 'Kan' : 'Triplet'}: +${mFu} Fu`
      );
    }

    // Open Pinfu exception: open hand with 20 fu becomes 30 fu
    if (!isClosed && fu === 20) {
      fu = 30;
      fuBreakdown.push('Open Pinfu minimum: 30 Fu');
    } else {
      const rounded = Math.ceil(fu / 10) * 10;
      if (rounded !== fu) {
        fuBreakdown.push(`Rounded up: ${rounded} Fu`);
      }
      fu = rounded;
    }
  }

  const totalHan = yakuHan + doraCount + uraDoraCount + akaDoraCount;
  const pay = computePayments(totalHan, fu, 0, isDealer, ctx.isTsumo);

  return {
    isWinning: true,
    isYakuman: false,
    yakumanMultiplier: 0,
    yaku,
    han: totalHan,
    yakuHan,
    doraCount,
    uraDoraCount,
    akaDoraCount,
    fu,
    fuBreakdown,
    ...pay,
    patternType: 'standard',
  };
}

interface WaitClassification {
  isRyanmen: boolean;
  isTanki: boolean;
  waitFu: number;
  waitLabel: string;
  ronCompletedMeldIdx: number | null;
}

function classifyBestWait(
  dec: StandardDecomposition,
  winKind: TileKind,
  isTsumo: boolean
): WaitClassification {
  // Prefer ryanmen for Pinfu eligibility if all melds are sequences; otherwise check all matches
  const allSequences = dec.melds.every((m) => m.type === 'seq');
  let best: WaitClassification | null = null;

  // Check sequences
  for (let i = 0; i < dec.melds.length; i++) {
    const m = dec.melds[i];
    if (m.isOpen) continue;
    if (m.type === 'seq') {
      const b = m.baseKind;
      const rank = (b % 9) + 1; // 1..7
      if (winKind === b + 1) {
        // Kanchan (closed wait)
        const cand: WaitClassification = {
          isRyanmen: false,
          isTanki: false,
          waitFu: 2,
          waitLabel: 'Closed wait (Kanchan)',
          ronCompletedMeldIdx: null,
        };
        if (!best || (!allSequences && cand.waitFu > best.waitFu)) best = cand;
      } else if ((winKind === b && rank === 7) || (winKind === b + 2 && rank === 1)) {
        // Penchan (edge wait: 7 on 789, or 3 on 123)
        const cand: WaitClassification = {
          isRyanmen: false,
          isTanki: false,
          waitFu: 2,
          waitLabel: 'Edge wait (Penchan)',
          ronCompletedMeldIdx: null,
        };
        if (!best || (!allSequences && cand.waitFu > best.waitFu)) best = cand;
      } else if (winKind === b || winKind === b + 2) {
        // Ryanmen (two-sided wait)
        const cand: WaitClassification = {
          isRyanmen: true,
          isTanki: false,
          waitFu: 0,
          waitLabel: 'Two-sided wait (Ryanmen)',
          ronCompletedMeldIdx: null,
        };
        if (!best || allSequences) best = cand;
      }
    } else if (m.type === 'trip' && m.baseKind === winKind) {
      // Shanpon wait
      const cand: WaitClassification = {
        isRyanmen: false,
        isTanki: false,
        waitFu: 0,
        waitLabel: 'Dual-pair wait (Shanpon)',
        ronCompletedMeldIdx: isTsumo ? null : i,
      };
      if (!best) best = cand;
    }
  }

  // Check pair wait (Tanki)
  if (dec.pair === winKind) {
    const cand: WaitClassification = {
      isRyanmen: false,
      isTanki: true,
      waitFu: 2,
      waitLabel: 'Pair wait (Tanki)',
      ronCompletedMeldIdx: null,
    };
    if (!best || (!allSequences && cand.waitFu >= best.waitFu)) {
      best = cand;
    }
  }

  return (
    best ?? {
      isRyanmen: false,
      isTanki: false,
      waitFu: 0,
      waitLabel: 'Standard wait',
      ronCompletedMeldIdx: null,
    }
  );
}
