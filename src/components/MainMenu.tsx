import React, { useState } from 'react';
import {
  AiDifficulty,
  AppSettings,
  MatchLength,
} from '../mahjong/types';
import { codeToKind } from '../mahjong/tileAssets';
import { MahjongTile } from './MahjongTile';
import { BookOpen, Cpu, Play, Settings } from 'lucide-react';

interface MainMenuProps {
  settings: AppSettings;
  onStartMatch: () => void;
  onChangeDifficulty: (diff: AiDifficulty) => void;
  onChangeMatchLength: (len: MatchLength) => void;
  onOpenSettings: () => void;
  onOpenYakuGuide: () => void;
  onOpenDocs: () => void;
}

const SHOWCASE_CODES = ['1m', '9m', '1p', '9p', '1s', '9s', 'E', 'S', 'W', 'N', 'P', 'F', 'C'];

export const MainMenu: React.FC<MainMenuProps> = ({
  settings,
  onStartMatch,
  onChangeDifficulty,
  onChangeMatchLength,
  onOpenSettings,
  onOpenYakuGuide,
  onOpenDocs,
}) => {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (settings.reducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setTilt({ x: nx * 6, y: ny * -6 });
  };

  const handlePointerLeave = () => setTilt({ x: 0, y: 0 });

  return (
    <main
      className="relative w-full h-full table-surface flex flex-col justify-between overflow-hidden select-none"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      {/* Subtle carved wood perimeter frame */}
      <div
        className="pointer-events-none fixed inset-3 rounded-xl border"
        style={{ borderColor: 'var(--border-subtle)' }}
        aria-hidden="true"
      />

      {/* Main Split Stage: Left Calm Negative Space Lockup + Right Interactive Tile Centerpiece */}
      <div className="flex-1 w-full max-w-6xl mx-auto px-8 sm:px-14 flex flex-col lg:flex-row items-center justify-center gap-10 lg:gap-16">
        {/* Left Column: Bespoke SVG Emblem, Controls & Primary Start CTA */}
        <section className="w-full max-w-md flex flex-col items-start gap-6 z-10">
          {/* Custom Inline SVG Title Crest & Wordmark */}
          <div className="flex flex-col gap-3">
            <svg
              viewBox="0 0 380 96"
              className="w-[300px] sm:w-[360px] h-auto"
              role="img"
              aria-label="Akagsi Mahjong"
            >
              {/* Tile Crest */}
              <g transform="translate(2, 8)">
                <rect
                  x="0"
                  y="0"
                  width="56"
                  height="76"
                  rx="8"
                  fill="var(--tile-bg)"
                  stroke="var(--accent-primary)"
                  strokeWidth="2.5"
                />
                <rect
                  x="5"
                  y="5"
                  width="46"
                  height="66"
                  rx="5"
                  fill="none"
                  stroke="var(--tile-border)"
                  strokeWidth="1"
                  opacity="0.25"
                />
                <text
                  x="28"
                  y="52"
                  textAnchor="middle"
                  fontSize="36"
                  fontWeight="800"
                  fill="var(--suit-man)"
                  fontFamily="Georgia, serif"
                >
                  中
                </text>
              </g>
              {/* Display Lockup */}
              <text
                x="74"
                y="45"
                fontFamily="Cinzel, Georgia, serif"
                fontSize="32"
                fontWeight="800"
                letterSpacing="2.5"
                fill="var(--text-primary)"
              >
                AKAGSI
              </text>
              <text
                x="76"
                y="74"
                fontFamily="Cinzel, Georgia, serif"
                fontSize="22"
                fontWeight="700"
                letterSpacing="7"
                fill="var(--accent-primary)"
              >
                MAHJONG
              </text>
              <line
                x1="76"
                y1="84"
                x2="318"
                y2="84"
                stroke="var(--border-strong)"
                strokeWidth="1.2"
              />
            </svg>
            <p
              className="text-sm sm:text-base leading-relaxed"
              style={{ color: 'var(--text-secondary)' }}
            >
              Full four-player Riichi Mahjong with every Yaku &amp; Yakuman,
              multi-tier AI, and frame-paced MVVM architecture.
            </p>
          </div>

          {/* Match Configuration Strip */}
          <div className="w-full grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span
                className="text-[11px] font-bold uppercase tracking-wider"
                style={{ color: 'var(--text-muted)' }}
              >
                AI Difficulty
              </span>
              <select
                aria-label="AI Difficulty"
                value={settings.aiDifficulty}
                onChange={(e) =>
                  onChangeDifficulty(e.target.value as AiDifficulty)
                }
                className="h-10 px-3 rounded-lg border text-sm font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value="easy">Easy · Novice</option>
                <option value="normal">Normal · Club</option>
                <option value="hard">Hard · Master</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span
                className="text-[11px] font-bold uppercase tracking-wider"
                style={{ color: 'var(--text-muted)' }}
              >
                Match Format
              </span>
              <select
                aria-label="Match Format"
                value={settings.matchLength}
                onChange={(e) =>
                  onChangeMatchLength(e.target.value as MatchLength)
                }
                className="h-10 px-3 rounded-lg border text-sm font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value="east">East Only (Tonpuusen)</option>
                <option value="hanchan">East + South (Hanchan)</option>
              </select>
            </label>
          </div>

          {/* Primary Start CTA */}
          <div className="w-full flex flex-col gap-3">
            <button
              type="button"
              data-start="true"
              onClick={onStartMatch}
              className="w-full h-13 rounded-lg font-display font-bold text-base tracking-wider uppercase flex items-center justify-center gap-2.5 cursor-pointer transition-transform duration-150 hover:scale-[1.01] active:scale-[0.99] shadow-lg"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-primary-text)',
              }}
            >
              <Play className="w-4 h-4 fill-current" aria-hidden="true" />
              Play Match
            </button>

            {/* Secondary Actions (Clean <= 3 Utility Row) */}
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={onOpenSettings}
                className="h-10 px-3 rounded-lg border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />
                Settings
              </button>
              <button
                type="button"
                onClick={onOpenYakuGuide}
                className="h-10 px-3 rounded-lg border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
                Yaku Guide
              </button>
              <button
                type="button"
                onClick={onOpenDocs}
                className="h-10 px-3 rounded-lg border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <Cpu className="w-4 h-4 shrink-0" aria-hidden="true" />
                MVVM Docs
              </button>
            </div>
          </div>
        </section>

        {/* Right Column: Interactive Hero Centerpiece (Thirteen Orphans Showcase Rack) */}
        <section
          className="hidden lg:flex flex-col items-center justify-center flex-1 z-10"
          aria-hidden="true"
        >
          <div
            className="relative p-7 rounded-2xl border shadow-2xl transition-transform duration-200 ease-out"
            style={{
              backgroundColor: 'var(--bg-compass)',
              borderColor: 'var(--border-strong)',
              transform: `perspective(900px) rotateX(${tilt.y}deg) rotateY(${tilt.x}deg)`,
            }}
          >
            {/* Subtle Engraved Compass Header */}
            <div className="flex items-center justify-between mb-5 text-xs font-mono-num tracking-widest uppercase">
              <span style={{ color: 'var(--accent-primary)' }}>
                KOKUSHI MUSOU · 13-WAIT
              </span>
              <span style={{ color: 'var(--text-muted)' }}>
                {settings.fpsCap === 0 ? 'UNCAPPED FPS' : `${settings.fpsCap} FPS CAP`}
              </span>
            </div>

            {/* Two-Row Showcase of Authentic Uploaded Tiles */}
            <div className="flex flex-col gap-3 items-center">
              <div className="flex items-center gap-2">
                {SHOWCASE_CODES.slice(0, 6).map((code) => (
                  <MahjongTile
                    key={code}
                    kind={codeToKind(code)}
                    styleMode={settings.tileStyle}
                    size="lg"
                  />
                ))}
              </div>
              <div className="flex items-center gap-2">
                {SHOWCASE_CODES.slice(6).map((code) => (
                  <MahjongTile
                    key={code}
                    kind={codeToKind(code)}
                    styleMode={settings.tileStyle}
                    size="lg"
                    highlighted={code === 'C'}
                  />
                ))}
              </div>
            </div>

            {/* Footer Specs Line */}
            <div
              className="mt-5 pt-3 border-t flex items-center justify-between text-[11px] font-mono-num"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <span>42 YAKU &amp; YAKUMAN</span>
              <span>WIN32 · LINUX X11/WAYLAND · WEB</span>
            </div>
          </div>
        </section>
      </div>

      {/* Bottom Safe Margin Flat Inline Control Hint */}
      <footer
        className="w-full py-4 px-8 text-center text-xs font-mono-num tracking-wide"
        style={{ color: 'var(--text-muted)' }}
      >
        Space / Enter Start &nbsp;·&nbsp; 1–9, 0, -, = Discard &nbsp;·&nbsp; Esc Pause &nbsp;·&nbsp; M Mute
      </footer>
    </main>
  );
};
