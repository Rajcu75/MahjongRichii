import React from 'react';
import { AppSettings, GameStateSnapshot } from '../mahjong/types';

interface PauseModalProps {
  state: GameStateSnapshot;
  settings: AppSettings;
  onResume: () => void;
  onOpenSettings: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  state,
  settings,
  onResume,
  onOpenSettings,
  onRestart,
  onReturnTitle,
}) => {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.74)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-modal-title"
    >
      <div
        className="w-full max-w-sm rounded-xl border shadow-2xl p-6 flex flex-col gap-5"
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderColor: 'var(--border-strong)',
        }}
      >
        <div className="text-center">
          <h2
            id="pause-modal-title"
            className="font-display font-bold text-xl tracking-wide"
            style={{ color: 'var(--accent-primary)' }}
          >
            Match Paused
          </h2>
          <p
            className="text-xs font-mono-num mt-1"
            style={{ color: 'var(--text-secondary)' }}
          >
            {state.roundWind === 'E' ? 'East' : 'South'} {state.roundNumber} ·{' '}
            {settings.aiDifficulty.toUpperCase()} AI ·{' '}
            {settings.fpsCap === 0 ? 'Uncapped' : `${settings.fpsCap} FPS`}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-center font-mono-num">
          <div
            className="p-2.5 rounded-lg border"
            style={{
              backgroundColor: 'var(--bg-compass)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="text-[10px] uppercase" style={{ color: 'var(--text-muted)' }}>
              Your Score
            </div>
            <div className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
              {state.players[0].score.toLocaleString()}
            </div>
          </div>
          <div
            className="p-2.5 rounded-lg border"
            style={{
              backgroundColor: 'var(--bg-compass)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="text-[10px] uppercase" style={{ color: 'var(--text-muted)' }}>
              Wall Left
            </div>
            <div className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
              {state.wall.length}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="h-10 rounded-lg font-bold text-xs uppercase tracking-wider cursor-pointer"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-primary-text)',
            }}
          >
            Resume Match
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="h-10 rounded-lg border font-semibold text-xs uppercase tracking-wider cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-compass)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            Settings &amp; Accessibility
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="h-10 rounded-lg border font-semibold text-xs uppercase tracking-wider cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-compass)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            Restart Match
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="h-10 rounded-lg border font-semibold text-xs uppercase tracking-wider cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-compass)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};
