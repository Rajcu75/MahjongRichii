import React from 'react';
import {
  AiDifficulty,
  AiPace,
  AppSettings,
  FpsCap,
  GameTheme,
  TileVisualStyle,
} from '../mahjong/types';
import { SettingsViewModel } from '../mahjong/viewModel';
import { MahjongTile } from './MahjongTile';
import { codeToKind } from '../mahjong/tileAssets';
import { RotateCcw, X } from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  settings: AppSettings;
  settingsVm: SettingsViewModel;
  onClose: () => void;
}

const THEMES: Array<{ id: GameTheme; label: string; desc: string }> = [
  { id: 'classic-felt', label: 'Classic Felt', desc: 'Tournament green felt & mahogany' },
  { id: 'midnight-slate', label: 'Midnight Slate', desc: 'Low-glare dark parlor surface' },
  { id: 'high-contrast-dark', label: 'High-Contrast Dark', desc: 'WCAG AAA pure black & yellow' },
  { id: 'high-contrast-light', label: 'High-Contrast Light', desc: 'WCAG AAA crisp white & ink' },
];

const TILE_STYLES: Array<{ id: TileVisualStyle; label: string; desc: string }> = [
  { id: 'uploaded', label: 'Traditional Sprites', desc: 'Ivory-beveled Riichi PNG artwork' },
  { id: 'engraved', label: 'Vector Engraved', desc: 'Crisp scalable Kanji & pips' },
  { id: 'high-contrast', label: 'High-Contrast Symbols', desc: 'Colorblind-safe suit labels & Kanji' },
];

const FPS_OPTIONS: Array<{ value: FpsCap; label: string; budget: string }> = [
  { value: 30, label: '30 FPS', budget: '33.3 ms · Power Saver' },
  { value: 60, label: '60 FPS', budget: '16.7 ms · Standard' },
  { value: 120, label: '120 FPS', budget: '8.3 ms · High Refresh' },
  { value: 0, label: 'Uncapped', budget: 'Native Display Rate' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  settings,
  settingsVm,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div
        className="w-full max-w-2xl max-h-[92vh] rounded-xl border shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderColor: 'var(--border-strong)',
        }}
      >
        {/* Header */}
        <div
          className="px-5 py-3.5 border-b flex items-center justify-between shrink-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <h2
              id="settings-title"
              className="font-display font-bold text-lg tracking-wide"
              style={{ color: 'var(--text-primary)' }}
            >
              Accessibility &amp; Performance Settings
            </h2>
            <p
              className="text-xs mt-0.5"
              style={{ color: 'var(--text-muted)' }}
            >
              Live MVVM SettingsViewModel — changes apply immediately and persist across sessions.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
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

        {/* Scrollable Body */}
        <div className="p-5 overflow-y-auto flex flex-col gap-4">
          {/* 1. Theme Selection (including High-Contrast Dark & Light) */}
          <fieldset className="flex flex-col gap-2.5 border-0 p-0 m-0">
            <legend
              className="text-xs font-bold uppercase tracking-wider mb-1"
              style={{ color: 'var(--accent-primary)' }}
            >
              Color Theme &amp; Contrast
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {THEMES.map((t) => {
                const active = settings.theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => settingsVm.setTheme(t.id)}
                    aria-pressed={active}
                    className="p-3 rounded-lg border text-left cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active
                        ? 'var(--bg-panel-elevated)'
                        : 'var(--bg-compass)',
                      borderColor: active
                        ? 'var(--accent-primary)'
                        : 'var(--border-subtle)',
                    }}
                  >
                    <div
                      className="text-sm font-bold"
                      style={{
                        color: active
                          ? 'var(--accent-primary)'
                          : 'var(--text-primary)',
                      }}
                    >
                      {t.label}
                    </div>
                    <div
                      className="text-xs mt-0.5"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {t.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* 2. Tile Rendering Style with Live Preview */}
          <fieldset className="flex flex-col gap-2.5 border-0 p-0 m-0">
            <legend
              className="text-xs font-bold uppercase tracking-wider mb-1"
              style={{ color: 'var(--accent-primary)' }}
            >
              Tile Face Style
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {TILE_STYLES.map((st) => {
                const active = settings.tileStyle === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => settingsVm.setTileStyle(st.id)}
                    aria-pressed={active}
                    className="p-3 rounded-lg border text-left cursor-pointer flex flex-col gap-2"
                    style={{
                      backgroundColor: active
                        ? 'var(--bg-panel-elevated)'
                        : 'var(--bg-compass)',
                      borderColor: active
                        ? 'var(--accent-primary)'
                        : 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center gap-1.5">
                      <MahjongTile kind={codeToKind('5m')} styleMode={st.id} size="xs" />
                      <MahjongTile kind={codeToKind('7s')} styleMode={st.id} size="xs" />
                      <MahjongTile kind={codeToKind('W')} styleMode={st.id} size="xs" />
                    </div>
                    <div>
                      <div
                        className="text-xs font-bold"
                        style={{
                          color: active
                            ? 'var(--accent-primary)'
                            : 'var(--text-primary)',
                        }}
                      >
                        {st.label}
                      </div>
                      <div
                        className="text-[11px] mt-0.5 leading-snug"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {st.desc}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* 3. Frame Rate Capping (Performance) */}
          <fieldset className="flex flex-col gap-2.5 border-0 p-0 m-0">
            <legend
              className="text-xs font-bold uppercase tracking-wider mb-1"
              style={{ color: 'var(--accent-primary)' }}
            >
              Frame Rate Cap (Rendering Cycle Pacing)
            </legend>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {FPS_OPTIONS.map((opt) => {
                const active = settings.fpsCap === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => settingsVm.setFpsCap(opt.value)}
                    aria-pressed={active}
                    className="p-2.5 rounded-lg border text-left cursor-pointer"
                    style={{
                      backgroundColor: active
                        ? 'var(--bg-panel-elevated)'
                        : 'var(--bg-compass)',
                      borderColor: active
                        ? 'var(--accent-primary)'
                        : 'var(--border-subtle)',
                    }}
                  >
                    <div
                      className="text-sm font-mono-num font-bold"
                      style={{
                        color: active
                          ? 'var(--accent-primary)'
                          : 'var(--text-primary)',
                      }}
                    >
                      {opt.label}
                    </div>
                    <div
                      className="text-[11px] font-mono-num mt-0.5"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {opt.budget}
                    </div>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* 4. AI Difficulty & Turn Pace */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: 'var(--accent-primary)' }}
              >
                AI Difficulty (Next Match)
              </span>
              <select
                value={settings.aiDifficulty}
                onChange={(e) =>
                  settingsVm.setAiDifficulty(e.target.value as AiDifficulty)
                }
                className="h-10 px-3 rounded-lg border text-sm font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-compass)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value="easy">Easy · Novice (Relaxed play)</option>
                <option value="normal">Normal · Club (Tile efficiency)</option>
                <option value="hard">Hard · Master (Defensive folding)</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: 'var(--accent-primary)' }}
              >
                AI Turn Speed
              </span>
              <select
                value={settings.aiPace}
                onChange={(e) => settingsVm.setAiPace(e.target.value as AiPace)}
                className="h-10 px-3 rounded-lg border text-sm font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-compass)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value="fast">Fast (260 ms)</option>
                <option value="normal">Normal (520 ms)</option>
                <option value="deliberate">Deliberate (850 ms)</option>
              </select>
            </label>
          </div>

          {/* 5. Accessibility Toggles */}
          <fieldset
            className="flex flex-col gap-2.5 pt-3 border-t border-0 p-0 m-0"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <legend
              className="text-xs font-bold uppercase tracking-wider mb-1"
              style={{ color: 'var(--accent-primary)' }}
            >
              Accessibility &amp; Assists
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <label
                htmlFor="setting-reduced-motion"
                className="p-2.5 rounded-lg border flex items-start gap-2.5 cursor-pointer text-sm"
                style={{
                  backgroundColor: settings.reducedMotion
                    ? 'var(--bg-panel-elevated)'
                    : 'var(--bg-compass)',
                  borderColor: settings.reducedMotion
                    ? 'var(--accent-primary)'
                    : 'var(--border-subtle)',
                }}
              >
                <input
                  id="setting-reduced-motion"
                  data-testid="reduced-motion-toggle"
                  type="checkbox"
                  checked={settings.reducedMotion}
                  onChange={(e) => settingsVm.setReducedMotion(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-amber-500 cursor-pointer shrink-0"
                />
                <span className="flex flex-col">
                  <span
                    className="font-semibold text-xs"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    Reduced Motion
                  </span>
                  <span
                    className="text-[11px] leading-snug mt-0.5"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Disables animations &amp; hover transitions
                  </span>
                </span>
              </label>

              <label
                htmlFor="setting-shanten-hint"
                className="p-2.5 rounded-lg border flex items-start gap-2.5 cursor-pointer text-sm"
                style={{
                  backgroundColor: settings.showShantenHint
                    ? 'var(--bg-panel-elevated)'
                    : 'var(--bg-compass)',
                  borderColor: settings.showShantenHint
                    ? 'var(--accent-primary)'
                    : 'var(--border-subtle)',
                }}
              >
                <input
                  id="setting-shanten-hint"
                  type="checkbox"
                  checked={settings.showShantenHint}
                  onChange={(e) => settingsVm.setShowShantenHint(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-amber-500 cursor-pointer shrink-0"
                />
                <span className="flex flex-col">
                  <span
                    className="font-semibold text-xs"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    Shanten &amp; Waits Hint
                  </span>
                  <span
                    className="text-[11px] leading-snug mt-0.5"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Shows distance to Tenpai &amp; waits
                  </span>
                </span>
              </label>

              <label
                htmlFor="setting-audio-fx"
                className="p-2.5 rounded-lg border flex items-start gap-2.5 cursor-pointer text-sm"
                style={{
                  backgroundColor: settings.soundEnabled
                    ? 'var(--bg-panel-elevated)'
                    : 'var(--bg-compass)',
                  borderColor: settings.soundEnabled
                    ? 'var(--accent-primary)'
                    : 'var(--border-subtle)',
                }}
              >
                <input
                  id="setting-audio-fx"
                  type="checkbox"
                  checked={settings.soundEnabled}
                  onChange={(e) => settingsVm.setSoundEnabled(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-amber-500 cursor-pointer shrink-0"
                />
                <span className="flex flex-col">
                  <span
                    className="font-semibold text-xs"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    Tile Audio FX
                  </span>
                  <span
                    className="text-[11px] leading-snug mt-0.5"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Clack &amp; call chime synthesis
                  </span>
                </span>
              </label>
            </div>
          </fieldset>
        </div>

        {/* Footer */}
        <div
          className="px-6 py-3.5 border-t flex items-center justify-between shrink-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={() => settingsVm.resetDefaults()}
            className="h-9 px-3.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-compass)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset Defaults
          </button>

          <button
            type="button"
            onClick={onClose}
            className="h-9 px-5 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-primary-text)',
            }}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
