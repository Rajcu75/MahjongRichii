import React, { useMemo, useState } from 'react';
import { AppSettings, HandEvaluation, Meld, Tile } from '../mahjong/types';
import {
  evaluateHand,
  YAKU_CATALOG,
  YakuCatalogEntry,
} from '../mahjong/yaku';
import { codeToKind, parseTileNotation } from '../mahjong/tileAssets';
import { MahjongTile } from './MahjongTile';
import { Search, X } from 'lucide-react';

interface YakuGuideModalProps {
  isOpen: boolean;
  settings: AppSettings;
  onClose: () => void;
}

type CategoryFilter = 'All' | YakuCatalogEntry['category'];

const CATEGORIES: CategoryFilter[] = [
  'All',
  '1 Han',
  '2 Han',
  '3 Han',
  '6 Han',
  'Yakuman',
];

function evaluatePreset(entry: YakuCatalogEntry): HandEvaluation {
  const closedKinds = parseTileNotation(entry.sampleHand);
  const winKind = codeToKind(entry.sampleWinTile);
  let melds: Meld[] = [];
  let closed = closedKinds;

  const mkKan = (code: string, isOpen: boolean): Meld => {
    const k = codeToKind(code);
    const tiles: Tile[] = [0, 1, 2, 3].map((i) => ({ id: `k-${code}-${i}`, kind: k }));
    return { type: isOpen ? 'open_kan' : 'closed_kan', tiles, isOpen };
  };

  if (entry.id === 'sankantsu') {
    closed = parseTileNotation('345m77p');
    melds = [mkKan('2m', true), mkKan('5p', true), mkKan('8s', false)];
  } else if (entry.id === 'suukantsu') {
    closed = parseTileNotation('99m');
    melds = [mkKan('1m', true), mkKan('4p', true), mkKan('7s', true), mkKan('E', false)];
  } else if (entry.id === 'sanshoku_doukou' || entry.id === 'toitoi') {
    // Open one triplet so it displays standard Yaku rather than Suuankou Yakuman
    if (entry.id === 'toitoi') {
      closed = parseTileNotation('555p888sEEE44m');
      const k = codeToKind('2m');
      melds = [{ type: 'pon', isOpen: true, tiles: [0, 1, 2].map((i) => ({ id: `p-${i}`, kind: k })) }];
    }
  }

  return evaluateHand(closed, melds, {
    winningTileKind: winKind,
    isTsumo: Boolean(entry.sampleIsTsumo),
    seatWind: 'E',
    roundWind: 'E',
    isRiichi: Boolean(entry.sampleRiichi) && entry.id !== 'double_riichi',
    isDoubleRiichi: entry.id === 'double_riichi',
    isIppatsu: entry.id === 'ippatsu',
    isRinshan: entry.id === 'rinshan',
    isChankan: entry.id === 'chankan',
    isHaitei: entry.id === 'haitei',
    isHoutei: entry.id === 'houtei',
    isTenhou: entry.id === 'tenhou',
    isChiihou: entry.id === 'chiihou',
    doraIndicators: [],
    uraDoraIndicators: [],
    akaDoraCount: 0,
  });
}

export const YakuGuideModal: React.FC<YakuGuideModalProps> = ({
  isOpen,
  settings,
  onClose,
}) => {
  const [category, setCategory] = useState<CategoryFilter>('All');
  const [query, setQuery] = useState('');
  const [selectedEntry, setSelectedEntry] = useState<YakuCatalogEntry>(
    YAKU_CATALOG[0]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return YAKU_CATALOG.filter((entry) => {
      if (category !== 'All' && entry.category !== category) return false;
      if (!q) return true;
      return (
        entry.name.toLowerCase().includes(q) ||
        entry.japanese.toLowerCase().includes(q) ||
        entry.description.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  const liveEval = useMemo(
    () => evaluatePreset(selectedEntry),
    [selectedEntry]
  );

  const sampleKinds = useMemo(
    () => parseTileNotation(selectedEntry.sampleHand),
    [selectedEntry]
  );

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="yaku-guide-title"
    >
      <div
        className="w-full max-w-5xl h-[88vh] rounded-xl border shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderColor: 'var(--border-strong)',
        }}
      >
        {/* Header */}
        <div
          className="px-6 py-4 border-b flex items-center justify-between shrink-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <h2
              id="yaku-guide-title"
              className="font-display font-bold text-lg tracking-wide"
              style={{ color: 'var(--text-primary)' }}
            >
              Complete Riichi Yaku &amp; Yakuman Reference ({YAKU_CATALOG.length}{' '}
              Hands)
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Every Riichi Mahjong hand implemented in the live scoring engine — select any hand to run the evaluator.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Yaku Guide"
            className="w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-panel-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Live Hand Tester Strip */}
        <div
          className="px-6 py-4 border-b flex flex-col gap-3 shrink-0"
          style={{
            backgroundColor: 'var(--bg-compass)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span
                className="text-sm font-bold"
                style={{ color: 'var(--accent-primary)' }}
              >
                {selectedEntry.name}
              </span>
              <span
                className="text-xs ml-2"
                style={{ color: 'var(--text-secondary)' }}
              >
                {selectedEntry.japanese}
              </span>
            </div>
            <div className="text-xs font-mono-num font-bold" style={{ color: 'var(--text-primary)' }}>
              Live Engine Result:{' '}
              <span style={{ color: 'var(--accent-secondary)' }}>
                {liveEval.isWinning
                  ? `${liveEval.limitLabel ?? `${liveEval.han} Han · ${liveEval.fu} Fu`} · ${liveEval.totalPoints.toLocaleString()} pts`
                  : 'No Yaku'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {sampleKinds.map((kind, idx) => (
              <MahjongTile
                key={`${kind}-${idx}`}
                kind={kind}
                styleMode={settings.tileStyle}
                size="sm"
              />
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono-num">
            <span style={{ color: 'var(--text-muted)' }}>Detected Yaku:</span>
            {liveEval.yaku.map((y, idx) => (
              <span
                key={`${y.id}-${idx}`}
                style={{ color: 'var(--text-primary)' }}
              >
                {y.name} ({y.isYakuman ? 'Yakuman' : `${y.han} Han`})
                {idx < liveEval.yaku.length - 1 ? ' ·' : ''}
              </span>
            ))}
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div
          className="px-6 py-3 border-b flex flex-wrap items-center justify-between gap-3 shrink-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter Yaku by Han">
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategory(cat)}
                  className="h-8 px-3 rounded border text-xs font-bold cursor-pointer"
                  style={{
                    backgroundColor: active
                      ? 'var(--accent-primary)'
                      : 'var(--bg-compass)',
                    borderColor: active
                      ? 'var(--accent-primary)'
                      : 'var(--border-subtle)',
                    color: active
                      ? 'var(--accent-primary-text)'
                      : 'var(--text-primary)',
                  }}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <label className="relative flex items-center">
            <Search
              className="w-3.5 h-3.5 absolute left-3 pointer-events-none"
              style={{ color: 'var(--text-muted)' }}
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Yaku or Japanese name…"
              aria-label="Search Yaku"
              className="h-8 pl-8 pr-3 rounded border text-xs w-60"
              style={{
                backgroundColor: 'var(--bg-compass)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </label>
        </div>

        {/* Yaku Grid */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((entry) => {
            const isSelected = selectedEntry.id === entry.id;
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => setSelectedEntry(entry)}
                className="p-3.5 rounded-lg border text-left cursor-pointer flex flex-col gap-1.5 transition-colors"
                style={{
                  backgroundColor: isSelected
                    ? 'var(--bg-panel-elevated)'
                    : 'var(--bg-compass)',
                  borderColor: isSelected
                    ? 'var(--accent-primary)'
                    : 'var(--border-subtle)',
                }}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span
                    className="text-sm font-bold"
                    style={{
                      color: isSelected
                        ? 'var(--accent-primary)'
                        : 'var(--text-primary)',
                    }}
                  >
                    {entry.name}
                  </span>
                  <span
                    className="text-xs font-mono-num font-bold shrink-0"
                    style={{ color: 'var(--accent-primary)' }}
                  >
                    {entry.category === 'Yakuman'
                      ? entry.closedHan === 26
                        ? 'Double Yakuman'
                        : 'Yakuman'
                      : `Closed ${entry.closedHan} · ${
                          entry.openHan > 0 ? `Open ${entry.openHan}` : 'Closed Only'
                        }`}
                  </span>
                </div>
                <div
                  className="text-xs font-medium"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {entry.japanese}
                </div>
                <p
                  className="text-xs leading-relaxed"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {entry.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
