import React from 'react';
import { TileKind, TileVisualStyle } from '../mahjong/types';
import { getTileDescriptor } from '../mahjong/tileAssets';

export type TileSize = 'xs' | 'sm' | 'md' | 'lg';

interface MahjongTileProps {
  kind?: TileKind;
  isRedFive?: boolean;
  styleMode: TileVisualStyle;
  size?: TileSize;
  faceDown?: boolean;
  rotated?: boolean; // Sideways for Riichi declaration or called tile
  highlighted?: boolean;
  dimmed?: boolean;
  interactive?: boolean;
  selected?: boolean;
  hotkeyLabel?: string;
  ariaLabel?: string;
  onClick?: () => void;
}

const SIZE_CLASSES: Record<TileSize, string> = {
  xs: 'w-7 h-10',
  sm: 'w-9 h-12',
  md: 'w-11 h-16',
  lg: 'w-[54px] h-[76px] sm:w-[60px] sm:h-[84px]',
};

const ROTATED_SIZE_CLASSES: Record<TileSize, string> = {
  xs: 'w-10 h-7',
  sm: 'w-12 h-9',
  md: 'w-16 h-11',
  lg: 'w-[76px] h-[54px]',
};

function getSuitColorVar(suit: string, kind: TileKind): string {
  if (suit === 'm') return 'var(--suit-man)';
  if (suit === 'p') return 'var(--suit-pin)';
  if (suit === 's') return 'var(--suit-sou)';
  if (kind === 32) return 'var(--suit-sou)'; // Hatsu Green
  if (kind === 33) return 'var(--suit-man)'; // Chun Red
  return 'var(--suit-honor)';
}

function renderPinPips(rank: number, color: string) {
  // Authentic geometric pinzu circle layouts on a 40x52 viewBox
  const layouts: Record<number, Array<[number, number, number]>> = {
    1: [[20, 26, 10]],
    2: [
      [20, 15, 6],
      [20, 37, 6],
    ],
    3: [
      [11, 13, 5],
      [20, 26, 5],
      [29, 39, 5],
    ],
    4: [
      [12, 16, 5.5],
      [28, 16, 5.5],
      [12, 36, 5.5],
      [28, 36, 5.5],
    ],
    5: [
      [11, 14, 4.8],
      [29, 14, 4.8],
      [20, 26, 4.8],
      [11, 38, 4.8],
      [29, 38, 4.8],
    ],
    6: [
      [12, 13, 4.5],
      [28, 13, 4.5],
      [12, 26, 4.5],
      [28, 26, 4.5],
      [12, 39, 4.5],
      [28, 39, 4.5],
    ],
    7: [
      [10, 11, 4],
      [20, 15, 4],
      [30, 19, 4],
      [12, 31, 4.2],
      [28, 31, 4.2],
      [12, 42, 4.2],
      [28, 42, 4.2],
    ],
    8: [
      [12, 11, 4],
      [28, 11, 4],
      [12, 21, 4],
      [28, 21, 4],
      [12, 31, 4],
      [28, 31, 4],
      [12, 41, 4],
      [28, 41, 4],
    ],
    9: [
      [10, 13, 3.8],
      [20, 13, 3.8],
      [30, 13, 3.8],
      [10, 26, 3.8],
      [20, 26, 3.8],
      [30, 26, 3.8],
      [10, 39, 3.8],
      [20, 39, 3.8],
      [30, 39, 3.8],
    ],
  };

  const pips = layouts[rank] ?? layouts[1];
  return (
    <svg viewBox="0 0 40 52" className="w-full h-full" aria-hidden="true">
      {pips.map(([cx, cy, r], i) => (
        <g key={i}>
          <circle cx={cx} cy={cy} r={r} fill={color} />
          <circle cx={cx} cy={cy} r={r * 0.42} fill="var(--tile-bg)" />
          <circle cx={cx} cy={cy} r={r * 0.18} fill={color} />
        </g>
      ))}
    </svg>
  );
}

function renderSouSticks(rank: number, color: string) {
  if (rank === 1) {
    // Stylized geometric sparrow / 1-sou emblem
    return (
      <svg viewBox="0 0 40 52" className="w-full h-full" aria-hidden="true">
        <circle cx="20" cy="20" r="7" fill={color} />
        <path d="M12 29 C12 22, 28 22, 28 29 L24 41 L16 41 Z" fill={color} />
        <circle cx="22" cy="18" r="1.8" fill="var(--tile-bg)" />
        <path d="M27 19 L33 21 L27 23 Z" fill="var(--suit-man)" />
      </svg>
    );
  }
  const cols = rank <= 3 ? 1 : rank <= 6 ? 2 : 3;
  const rows = Math.ceil(rank / cols);
  const sticks: Array<[number, number]> = [];
  let remaining = rank;
  for (let r = 0; r < rows; r++) {
    const inRow = Math.min(cols, remaining);
    remaining -= inRow;
    const y = rows === 1 ? 26 : 12 + (r * 28) / Math.max(1, rows - 1);
    for (let c = 0; c < inRow; c++) {
      const x =
        inRow === 1 ? 20 : 10 + (c * 20) / Math.max(1, inRow - 1);
      sticks.push([x, y]);
    }
  }
  return (
    <svg viewBox="0 0 40 52" className="w-full h-full" aria-hidden="true">
      {sticks.map(([cx, cy], idx) => (
        <rect
          key={idx}
          x={cx - 2.4}
          y={cy - 6.5}
          width="4.8"
          height="13"
          rx="2.2"
          fill={idx === Math.floor(rank / 2) && rank >= 5 ? 'var(--suit-man)' : color}
        />
      ))}
    </svg>
  );
}

export const MahjongTile: React.FC<MahjongTileProps> = React.memo(
  ({
    kind = 0,
    isRedFive = false,
    styleMode,
    size = 'md',
    faceDown = false,
    rotated = false,
    highlighted = false,
    dimmed = false,
    interactive = false,
    selected = false,
    hotkeyLabel,
    ariaLabel,
    onClick,
  }) => {
    const desc = getTileDescriptor(kind);
    const sizeCls = rotated ? ROTATED_SIZE_CLASSES[size] : SIZE_CLASSES[size];

    if (faceDown) {
      return (
        <div
          className={`${sizeCls} relative rounded-[5px] border select-none shrink-0 tile-shadow`}
          style={{
            backgroundColor: 'var(--tile-back)',
            borderColor: 'var(--tile-back-border)',
          }}
          aria-hidden="true"
        >
          <div
            className="absolute inset-[3px] rounded-[3px] border opacity-35"
            style={{ borderColor: 'var(--tile-back-border)' }}
          />
        </div>
      );
    }

    const suitColor = isRedFive
      ? 'var(--suit-man)'
      : getSuitColorVar(desc.suit, desc.kind);

    const isUploadedSprite = styleMode === 'uploaded';

    const content = (
      <div
        className={`w-full h-full relative rounded-[6px] overflow-hidden select-none flex items-center justify-center ${
          isUploadedSprite
            ? 'drop-shadow-[0_3px_4px_rgba(0,0,0,0.45)]'
            : 'tile-shadow border-[1.5px]'
        } ${rotated ? 'rotate-90 scale-[0.94]' : ''}`}
        style={
          isUploadedSprite
            ? undefined
            : {
                backgroundColor: 'var(--tile-bg)',
                borderColor: highlighted
                  ? 'var(--accent-primary)'
                  : 'var(--tile-border)',
              }
        }
      >
        {isUploadedSprite && (
          <>
            <img
              src={desc.assetPath}
              alt={desc.name}
              draggable={false}
              className="w-full h-full object-contain pointer-events-none"
            />
            {isRedFive && (
              <span
                className="absolute bottom-[4px] right-[4px] w-2.5 h-2.5 rounded-full ring-1 ring-white"
                style={{ backgroundColor: 'var(--suit-man)' }}
                title="Red Five (Aka Dora)"
              />
            )}
          </>
        )}

        {styleMode === 'engraved' && (
          <div className="w-full h-full p-[3px] flex flex-col items-center justify-between leading-none">
            <span
              className="self-start text-[9px] font-bold font-mono-num"
              style={{ color: suitColor }}
            >
              {desc.shortLabel}
            </span>
            <div className="flex-1 w-full flex items-center justify-center px-[2px]">
              {desc.suit === 'p' ? (
                renderPinPips(desc.rank, suitColor)
              ) : desc.suit === 's' ? (
                renderSouSticks(desc.rank, suitColor)
              ) : desc.suit === 'm' ? (
                <div className="flex flex-col items-center justify-center">
                  <span
                    className="font-bold leading-none"
                    style={{
                      color: suitColor,
                      fontSize: size === 'lg' ? '22px' : size === 'md' ? '17px' : '13px',
                    }}
                  >
                    {desc.kanji}
                  </span>
                  <span
                    className="font-bold leading-none mt-[1px]"
                    style={{
                      color: 'var(--suit-man)',
                      fontSize: size === 'lg' ? '14px' : size === 'md' ? '11px' : '9px',
                    }}
                  >
                    萬
                  </span>
                </div>
              ) : desc.kind === 31 ? (
                // White dragon framed box
                <div
                  className="w-[70%] h-[76%] rounded-[3px] border-2"
                  style={{ borderColor: 'var(--suit-pin)' }}
                />
              ) : (
                <span
                  className="font-bold leading-none"
                  style={{
                    color: suitColor,
                    fontSize: size === 'lg' ? '26px' : size === 'md' ? '20px' : '15px',
                  }}
                >
                  {desc.kanji}
                </span>
              )}
            </div>
            {isRedFive && (
              <span
                className="text-[8px] font-extrabold tracking-tight"
                style={{ color: 'var(--suit-man)' }}
              >
                AKA
              </span>
            )}
          </div>
        )}

        {styleMode === 'high-contrast' && (
          <div className="w-full h-full px-[3px] py-[2px] flex flex-col items-center justify-between leading-none">
            <div className="w-full flex items-center justify-between text-[9px] font-extrabold font-mono-num">
              <span style={{ color: '#000000' }}>{desc.suitLabel}</span>
              {isRedFive && <span style={{ color: '#b00020' }}>★</span>}
            </div>
            <span
              className="font-extrabold font-mono-num leading-none"
              style={{
                color: suitColor,
                fontSize: size === 'lg' ? '26px' : size === 'md' ? '20px' : '14px',
              }}
            >
              {desc.isHonor ? desc.shortLabel : desc.rank}
            </span>
            <span
              className="text-[10px] font-bold leading-none"
              style={{ color: '#000000' }}
            >
              {desc.kanji}
            </span>
          </div>
        )}

        {highlighted && (
          <div
            className="absolute inset-0 pointer-events-none rounded-[5px] ring-2 ring-inset"
            style={{ ['--tw-ring-color' as string]: 'var(--accent-primary)' }}
          />
        )}
      </div>
    );

    if (interactive) {
      return (
        <button
          type="button"
          onClick={onClick}
          disabled={dimmed}
          aria-label={
            ariaLabel ??
            `Discard ${desc.name}${isRedFive ? ' Red Five' : ''}${
              hotkeyLabel ? ` (Key ${hotkeyLabel})` : ''
            }`
          }
          className={`${sizeCls} relative shrink-0 p-0 border-0 bg-transparent cursor-pointer transition-transform duration-150 ease-out focus-visible:-translate-y-2.5 ${
            dimmed
              ? 'opacity-40 cursor-not-allowed'
              : selected
              ? '-translate-y-3'
              : 'hover:-translate-y-2.5 active:translate-y-0'
          }`}
        >
          {content}
          {hotkeyLabel && (
            <span
              className="hidden sm:block absolute -bottom-5 left-1/2 -translate-x-1/2 text-[11px] font-mono-num font-bold opacity-85 pointer-events-none"
              style={{ color: 'var(--text-secondary)' }}
              aria-hidden="true"
            >
              {hotkeyLabel}
            </span>
          )}
        </button>
      );
    }

    return (
      <div
        className={`${sizeCls} relative shrink-0 ${dimmed ? 'opacity-50' : ''}`}
        aria-label={ariaLabel ?? desc.name}
      >
        {content}
      </div>
    );
  }
);

MahjongTile.displayName = 'MahjongTile';
