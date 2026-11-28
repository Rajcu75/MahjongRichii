import React from 'react';
import {
  AppSettings,
  GameStateSnapshot,
  SeatIndex,
} from '../mahjong/types';
import { MahjongTile } from './MahjongTile';

interface RoundResultModalProps {
  state: GameStateSnapshot;
  settings: AppSettings;
  onNextRound: () => void;
  onNewMatch: () => void;
  onReturnTitle: () => void;
}

export const RoundResultModal: React.FC<RoundResultModalProps> = ({
  state,
  settings,
  onNextRound,
  onNewMatch,
  onReturnTitle,
}) => {
  const result = state.roundResult;
  if (!result) return null;

  const isMatchOver = state.screen === 'match_over' || result.isMatchOver;
  const winner =
    result.winnerSeat !== null ? state.players[result.winnerSeat] : null;
  const ev = result.evaluation;

  const sortedStandings = [...state.players].sort((a, b) => b.score - a.score);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="round-result-title"
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] rounded-xl border shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderColor: 'var(--border-strong)',
        }}
      >
        {/* Header */}
        <div
          className="px-6 py-4 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <h2
              id="round-result-title"
              className="font-display font-bold text-xl tracking-wide"
              style={{ color: 'var(--accent-primary)' }}
            >
              {isMatchOver
                ? 'Match Complete'
                : result.type === 'exhaustive_draw'
                ? 'Exhaustive Draw (Ryukyoku)'
                : `${winner?.name} Wins · ${
                    result.type === 'tsumo' ? 'Tsumo' : 'Ron'
                  }`}
            </h2>
            <p
              className="text-xs mt-0.5"
              style={{ color: 'var(--text-secondary)' }}
            >
              {result.summaryText}
            </p>
          </div>
          {ev && (
            <div className="text-right font-mono-num">
              <div
                className="text-xl font-extrabold"
                style={{ color: 'var(--text-primary)' }}
              >
                +{ev.totalPoints.toLocaleString()}
              </div>
              <div
                className="text-xs font-semibold"
                style={{ color: 'var(--accent-primary)' }}
              >
                {ev.limitLabel ?? `${ev.han} Han · ${ev.fu} Fu`}
              </div>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex flex-col gap-5">
          {/* Winning Hand Tiles */}
          {winner && result.winningTile && (
            <div className="flex flex-col gap-2">
              <div
                className="text-[11px] font-bold uppercase tracking-wider"
                style={{ color: 'var(--text-muted)' }}
              >
                Winning Hand
              </div>
              <div className="flex flex-wrap items-end gap-1.5">
                {winner.hand.map((t) => (
                  <MahjongTile
                    key={t.id}
                    kind={t.kind}
                    isRedFive={t.isRedFive}
                    styleMode={settings.tileStyle}
                    size="sm"
                    highlighted={t.id === result.winningTile?.id}
                  />
                ))}
                {result.type === 'ron' && (
                  <div
                    className="ml-2 pl-2 border-l"
                    style={{ borderColor: 'var(--border-strong)' }}
                  >
                    <MahjongTile
                      kind={result.winningTile.kind}
                      isRedFive={result.winningTile.isRedFive}
                      styleMode={settings.tileStyle}
                      size="sm"
                      highlighted
                    />
                  </div>
                )}
                {winner.melds.map((m, idx) => (
                  <div key={idx} className="ml-2 flex items-end gap-[2px]">
                    {m.tiles.map((t) => (
                      <MahjongTile
                        key={t.id}
                        kind={t.kind}
                        isRedFive={t.isRedFive}
                        styleMode={settings.tileStyle}
                        size="sm"
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Yaku Breakdown */}
          {ev && ev.yaku.length > 0 && (
            <div
              className="rounded-lg border p-3.5 flex flex-col gap-2"
              style={{
                backgroundColor: 'var(--bg-compass)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div
                className="text-[11px] font-bold uppercase tracking-wider"
                style={{ color: 'var(--text-muted)' }}
              >
                Scored Yaku &amp; Dora
              </div>
              <div className="flex flex-col divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {ev.yaku.map((y, idx) => (
                  <div
                    key={`${y.id}-${idx}`}
                    className="py-1.5 flex items-center justify-between text-sm"
                  >
                    <div>
                      <span
                        className="font-semibold"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {y.name}
                      </span>
                      <span
                        className="text-xs ml-2"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {y.japanese}
                      </span>
                    </div>
                    <span
                      className="font-mono-num font-bold"
                      style={{ color: 'var(--accent-primary)' }}
                    >
                      {y.isYakuman ? 'Yakuman' : `${y.han} Han`}
                    </span>
                  </div>
                ))}
                {!ev.isYakuman && ev.doraCount > 0 && (
                  <div className="py-1.5 flex items-center justify-between text-sm">
                    <span style={{ color: 'var(--text-secondary)' }}>Dora</span>
                    <span
                      className="font-mono-num font-bold"
                      style={{ color: 'var(--accent-secondary)' }}
                    >
                      +{ev.doraCount} Han
                    </span>
                  </div>
                )}
                {!ev.isYakuman && ev.uraDoraCount > 0 && (
                  <div className="py-1.5 flex items-center justify-between text-sm">
                    <span style={{ color: 'var(--text-secondary)' }}>Ura-Dora</span>
                    <span
                      className="font-mono-num font-bold"
                      style={{ color: 'var(--accent-secondary)' }}
                    >
                      +{ev.uraDoraCount} Han
                    </span>
                  </div>
                )}
                {!ev.isYakuman && ev.akaDoraCount > 0 && (
                  <div className="py-1.5 flex items-center justify-between text-sm">
                    <span style={{ color: 'var(--text-secondary)' }}>
                      Red Fives (Aka-Dora)
                    </span>
                    <span
                      className="font-mono-num font-bold"
                      style={{ color: 'var(--accent-secondary)' }}
                    >
                      +{ev.akaDoraCount} Han
                    </span>
                  </div>
                )}
              </div>
              {ev.fuBreakdown.length > 0 && (
                <div
                  className="text-[11px] font-mono-num pt-2 border-t"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-muted)',
                  }}
                >
                  Fu: {ev.fuBreakdown.join(' · ')}
                </div>
              )}
            </div>
          )}

          {/* Standings & Score Deltas */}
          <div className="flex flex-col gap-2">
            <div
              className="text-[11px] font-bold uppercase tracking-wider"
              style={{ color: 'var(--text-muted)' }}
            >
              {isMatchOver ? 'Final Standings' : 'Table Scores'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {sortedStandings.map((p, rank) => {
                const delta = result.scoreDeltas[p.seat as SeatIndex] ?? 0;
                return (
                  <div
                    key={p.seat}
                    className="px-3.5 py-2.5 rounded-lg border flex items-center justify-between"
                    style={{
                      backgroundColor: 'var(--bg-compass)',
                      borderColor:
                        p.seat === 0
                          ? 'var(--accent-primary)'
                          : 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="font-mono-num text-xs font-bold"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        #{rank + 1}
                      </span>
                      <span
                        className="text-sm font-semibold"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {p.name}
                      </span>
                      <span
                        className="text-xs font-mono-num"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        ({p.seatWind})
                      </span>
                    </div>
                    <div className="text-right font-mono-num">
                      <div
                        className="text-sm font-bold"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {p.score.toLocaleString()}
                      </div>
                      {delta !== 0 && (
                        <div
                          className="text-xs font-semibold"
                          style={{
                            color:
                              delta > 0
                                ? 'var(--accent-secondary)'
                                : 'var(--accent-danger)',
                          }}
                        >
                          {delta > 0 ? `+${delta.toLocaleString()}` : delta.toLocaleString()}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div
          className="px-6 py-4 border-t flex items-center justify-between gap-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={onReturnTitle}
            className="h-10 px-4 rounded-lg border text-xs font-bold uppercase tracking-wider cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-compass)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            Main Menu
          </button>

          <button
            type="button"
            data-start="true"
            onClick={isMatchOver ? onNewMatch : onNextRound}
            className="h-10 px-6 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-primary-text)',
            }}
          >
            {isMatchOver ? 'Play Again' : 'Next Round'}
          </button>
        </div>
      </div>
    </div>
  );
};
