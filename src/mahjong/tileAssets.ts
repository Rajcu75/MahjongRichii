import { Suit, TileKind, Wind } from './types';

export interface TileDescriptor {
  kind: TileKind;
  code: string; // e.g., '1m', '5p', 'E', 'C'
  suit: Suit;
  rank: number; // 1..9 for suited, 1..7 for honors (E=1, S=2, W=3, N=4, P=5, F=6, C=7)
  name: string;
  shortLabel: string;
  suitLabel: string;
  kanji: string;
  subKanji?: string;
  assetPath: string; // Exact path to uploaded Avalonia AkagsiMahjong PNG
  isTerminal: boolean;
  isHonor: boolean;
  isTerminalOrHonor: boolean;
  isGreen: boolean; // For Ryuuiisou (All Green): 2s, 3s, 4s, 6s, 8s, Hatsu (F)
}

const ASSET_FILES: Record<string, string> = {
  '1m': '/assets/aistudio/1m_d7e7cd9b.png',
  '2m': '/assets/aistudio/2m_892b0020.png',
  '3m': '/assets/aistudio/3m_dfbf6372.png',
  '4m': '/assets/aistudio/4m_73bd26aa.png',
  '5m': '/assets/aistudio/5m_c0a2628c.png',
  '6m': '/assets/aistudio/6m_23c59a83.png',
  '7m': '/assets/aistudio/7m_90a02401.png',
  '8m': '/assets/aistudio/8m_decebed1.png',
  '9m': '/assets/aistudio/9m_5e40c9a5.png',
  '1p': '/assets/aistudio/1p_358bbb70.png',
  '2p': '/assets/aistudio/2p_2695af2d.png',
  '3p': '/assets/aistudio/3p_cddc94e5.png',
  '4p': '/assets/aistudio/4p_b5b9d7f9.png',
  '5p': '/assets/aistudio/5p_929e23fc.png',
  '6p': '/assets/aistudio/6p_44e74f55.png',
  '7p': '/assets/aistudio/7p_50e06482.png',
  '8p': '/assets/aistudio/8p_5c15710f.png',
  '9p': '/assets/aistudio/9p_912b651a.png',
  '1s': '/assets/aistudio/1s_faec0369.png',
  '2s': '/assets/aistudio/2s_c66a96f7.png',
  '3s': '/assets/aistudio/3s_739a4064.png',
  '4s': '/assets/aistudio/4s_328d9817.png',
  '5s': '/assets/aistudio/5s_f7abaaaf.png',
  '6s': '/assets/aistudio/6s_77d3d44a.png',
  '7s': '/assets/aistudio/7s_535d2807.png',
  '8s': '/assets/aistudio/8s_3ff67fb8.png',
  '9s': '/assets/aistudio/9s_42c73c08.png',
  E: '/assets/aistudio/E_0e2e95f3.png',
  S: '/assets/aistudio/S_e83cb517.png',
  W: '/assets/aistudio/W_ea4b0c40.png',
  N: '/assets/aistudio/N_fd278f23.png',
  P: '/assets/aistudio/P_a66f58d0.png',
  F: '/assets/aistudio/F_091176f4.png',
  C: '/assets/aistudio/C_ce30d38a.png',
};

const KANJI_NUMS = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
const GREEN_KINDS = new Set([19, 20, 21, 23, 25, 32]); // 2s, 3s, 4s, 6s, 8s, Hatsu

function buildTileCatalog(): TileDescriptor[] {
  const catalog: TileDescriptor[] = [];

  // Manzu 0..8
  for (let i = 0; i < 9; i++) {
    const rank = i + 1;
    const code = `${rank}m`;
    catalog.push({
      kind: i,
      code,
      suit: 'm',
      rank,
      name: `${rank} Character (Man)`,
      shortLabel: `${rank}m`,
      suitLabel: 'MAN',
      kanji: KANJI_NUMS[i],
      subKanji: '萬',
      assetPath: ASSET_FILES[code],
      isTerminal: rank === 1 || rank === 9,
      isHonor: false,
      isTerminalOrHonor: rank === 1 || rank === 9,
      isGreen: false,
    });
  }

  // Pinzu 9..17
  for (let i = 0; i < 9; i++) {
    const rank = i + 1;
    const code = `${rank}p`;
    catalog.push({
      kind: 9 + i,
      code,
      suit: 'p',
      rank,
      name: `${rank} Circle (Pin)`,
      shortLabel: `${rank}p`,
      suitLabel: 'PIN',
      kanji: `${rank}`,
      subKanji: '筒',
      assetPath: ASSET_FILES[code],
      isTerminal: rank === 1 || rank === 9,
      isHonor: false,
      isTerminalOrHonor: rank === 1 || rank === 9,
      isGreen: false,
    });
  }

  // Souzu 18..26
  for (let i = 0; i < 9; i++) {
    const rank = i + 1;
    const code = `${rank}s`;
    const kind = 18 + i;
    catalog.push({
      kind,
      code,
      suit: 's',
      rank,
      name: `${rank} Bamboo (Sou)`,
      shortLabel: `${rank}s`,
      suitLabel: 'SOU',
      kanji: `${rank}`,
      subKanji: '索',
      assetPath: ASSET_FILES[code],
      isTerminal: rank === 1 || rank === 9,
      isHonor: false,
      isTerminalOrHonor: rank === 1 || rank === 9,
      isGreen: GREEN_KINDS.has(kind),
    });
  }

  // Honors 27..33
  const honors: Array<{
    code: string;
    name: string;
    shortLabel: string;
    suitLabel: string;
    kanji: string;
  }> = [
    { code: 'E', name: 'East Wind (Ton)', shortLabel: 'E', suitLabel: 'WIND', kanji: '東' },
    { code: 'S', name: 'South Wind (Nan)', shortLabel: 'S', suitLabel: 'WIND', kanji: '南' },
    { code: 'W', name: 'West Wind (Sha)', shortLabel: 'W', suitLabel: 'WIND', kanji: '西' },
    { code: 'N', name: 'North Wind (Pei)', shortLabel: 'N', suitLabel: 'WIND', kanji: '北' },
    { code: 'P', name: 'White Dragon (Haku)', shortLabel: 'P', suitLabel: 'DRGN', kanji: '白' },
    { code: 'F', name: 'Green Dragon (Hatsu)', shortLabel: 'F', suitLabel: 'DRGN', kanji: '發' },
    { code: 'C', name: 'Red Dragon (Chun)', shortLabel: 'C', suitLabel: 'DRGN', kanji: '中' },
  ];

  honors.forEach((h, idx) => {
    const kind = 27 + idx;
    catalog.push({
      kind,
      code: h.code,
      suit: 'z',
      rank: idx + 1,
      name: h.name,
      shortLabel: h.shortLabel,
      suitLabel: h.suitLabel,
      kanji: h.kanji,
      assetPath: ASSET_FILES[h.code],
      isTerminal: false,
      isHonor: true,
      isTerminalOrHonor: true,
      isGreen: GREEN_KINDS.has(kind),
    });
  });

  return catalog;
}

export const TILE_CATALOG: TileDescriptor[] = buildTileCatalog();

const CODE_TO_KIND = new Map<string, TileKind>(
  TILE_CATALOG.map((d) => [d.code, d.kind])
);

export function getTileDescriptor(kind: TileKind): TileDescriptor {
  return TILE_CATALOG[kind] ?? TILE_CATALOG[0];
}

export function codeToKind(code: string): TileKind {
  const k = CODE_TO_KIND.get(code);
  if (k === undefined) {
    throw new Error(`Unknown tile code: ${code}`);
  }
  return k;
}

export function windToTileKind(wind: Wind): TileKind {
  switch (wind) {
    case 'E':
      return 27;
    case 'S':
      return 28;
    case 'W':
      return 29;
    case 'N':
      return 30;
  }
}

export function getNextDoraTile(indicatorKind: TileKind): TileKind {
  // Manzu 0..8
  if (indicatorKind < 9) return indicatorKind === 8 ? 0 : indicatorKind + 1;
  // Pinzu 9..17
  if (indicatorKind < 18) return indicatorKind === 17 ? 9 : indicatorKind + 1;
  // Souzu 18..26
  if (indicatorKind < 27) return indicatorKind === 26 ? 18 : indicatorKind + 1;
  // Winds 27..30 (E -> S -> W -> N -> E)
  if (indicatorKind < 31) return indicatorKind === 30 ? 27 : indicatorKind + 1;
  // Dragons 31..33 (Haku -> Hatsu -> Chun -> Haku)
  return indicatorKind === 33 ? 31 : indicatorKind + 1;
}

export function parseTileNotation(notation: string): TileKind[] {
  // Supports compact Riichi notation like "123m456p789sEE" or space-separated "1m 2m 3m E E"
  const trimmed = notation.trim();
  if (!trimmed) return [];
  const result: TileKind[] = [];
  if (trimmed.includes(' ')) {
    for (const token of trimmed.split(/\s+/)) {
      if (CODE_TO_KIND.has(token)) {
        result.push(CODE_TO_KIND.get(token)!);
      }
    }
    return result;
  }

  let digits: number[] = [];
  for (const ch of trimmed) {
    if (ch >= '1' && ch <= '9') {
      digits.push(Number(ch));
    } else if (ch === 'm' || ch === 'p' || ch === 's') {
      const offset = ch === 'm' ? 0 : ch === 'p' ? 9 : 18;
      for (const d of digits) {
        result.push(offset + (d - 1));
      }
      digits = [];
    } else if (ch === 'z') {
      for (const d of digits) {
        if (d >= 1 && d <= 7) result.push(26 + d);
      }
      digits = [];
    } else if ('ESWNPFC'.includes(ch)) {
      result.push(codeToKind(ch));
    }
  }
  return result;
}
