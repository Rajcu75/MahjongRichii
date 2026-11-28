import React, { useMemo } from 'react';
import {
  AppSettings,
  GameStateSnapshot,
  Meld,
  PendingCallOption,
  PlayerState,
  SeatIndex,
} from '../mahjong/types';
import { getNextDoraTile, getTileDescriptor } from '../mahjong/tileAssets';
import { calculateShanten, findTenpaiWaits } from '../mahjong/shanten';
import { MahjongTile } from './MahjongTile';
import {
  BookOpen,
  Cpu,
  Pause,
  Settings,
  Volume2,
  VolumeX,
} from 'lucide-react';

interface GameTableProps {
  state: GameStateSnapshot;
  settings: AppSettings;
  onDiscardTile: (tileId: string) => void;
  onInvokeCall: (option: PendingCallOption) => void;
  onPassCall: () => void;
  onPause: () => void;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onOpenYakuGuide: () => void;
  onOpenDocs: () => void;
}

const WIND_NAMES: Record<string, string> = {
  E: 'East',
  S: 'South',
  W: 'West',
  N: 'North',
};

const HOTKEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', '⌫', '↵'];

const MeldRack: React.FC<{
  melds: Meld[];
  styleMode: AppSettings['tileStyle'];
  compact?: boolean;
}> = ({ melds, styleMode, compact = false }) => {
  if (melds.length === 0) return null;
  return (
    <div className="flex items-end gap-1.5">
      {melds.map((meld, idx) => (
        <div
          key={idx}
          className="flex items-end gap-[2px] p-[2px] rounded border"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'rgba(0,0,0,0.18)',
          }}
        >
          {meld.tiles.map((t, tIdx) => {
            const isClosedBack =
              meld.type === 'closed_kan' && (tIdx === 0 || tIdx === 3);
            const isCalledSideways =
              meld.isOpen && meld.calledTileId === t.id;
            return (
              <MahjongTile
                key={t.id}
                kind={t.kind}
                isRedFive={t.isRedFive}
                styleMode={styleMode}
                size={compact ? 'xs' : 'sm'}
                faceDown={isClosedBack}
                rotated={isCalledSideways}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
};

const DiscardRiver: React.FC<{
  player: PlayerState;
  styleMode: AppSettings['tileStyle'];
  lastDiscardTileId: string | null;
  columns?: number;
}> = ({ player, styleMode, lastDiscardTileId, columns = 6 }) => {
  const visibleDiscards = player.discards.filter((d) => !d.wasCalled);
  return (
    <div
      className="grid gap-[3px]"
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, auto))` }}
      aria-label={`${player.name} discards`}
    >
      {visibleDiscards.map((entry) => (
        <MahjongTile
          key={entry.tile.id}
          kind={entry.tile.kind}
          isRedFive={entry.tile.isRedFive}
          styleMode={styleMode}
          size="xs"
          rotated={entry.isRiichiDeclaration}
          highlighted={entry.tile.id === lastDiscardTileId}
        />
      ))}
    </div>
  );
};

export const GameTable: React.FC<GameTableProps> = ({
  state,
  settings,
  onDiscardTile,
  onInvokeCall,
  onPassCall,
  onPause,
  onToggleMute,
  onOpenSettings,
  onOpenYakuGuide,
  onOpenDocs,
}) => {
  const human = state.players[0];
  const rightAi = state.players[1];
  const topAi = state.players[2];
  const leftAi = state.players[3];

  const doraIndicators = state.deadWall.slice(0, state.doraCount);
  const lastDiscardId = state.lastDiscard?.tile.id ?? null;

  // Compute human shanten & waits for optional helper
  const handInsight = useMemo(() => {
    const kinds = human.hand.map((t) => t.kind);
    const shanten = calculateShanten(kinds, human.melds.length);
    const waits =
      human.hand.length % 3 === 1
        ? findTenpaiWaits(kinds, human.melds.length)
        : [];
    return { shanten, waits };
  }, [human.hand, human.melds.length]);

  const isHumanDiscardTurn =
    state.screen === 'playing' &&
    state.activeSeat === 0 &&
    (state.phase === 'waiting_for_discard' ||
      state.phase === 'riichi_tile_select');

  const sortedClosedHand = useMemo(() => {
    if (!human.drawnTileId) return { main: human.hand, drawn: null };
    const drawn = human.hand.find((t) => t.id === human.drawnTileId) ?? null;
    const main = human.hand.filter((t) => t.id !== human.drawnTileId);
    return { main, drawn };
  }, [human.hand, human.drawnTileId]);

  const canTileBeDiscarded = (tileId: string): boolean => {
    if (!isHumanDiscardTurn) return false;
    if (state.phase === 'riichi_tile_select') {
      return state.riichiDiscardOptions.includes(tileId);
    }
    if (human.isRiichi) {
      // In Riichi, only the drawn tile can be discarded
      return tileId === human.drawnTileId;
    }
    return true;
  };

  const renderSeatScoreCell = (seat: SeatIndex, posClass: string) => {
    const p = state.players[seat];
    const isActive = state.activeSeat === seat && state.phase !== 'round_ended';
    return (
      <div
        className={`${posClass} flex items-center justify-between gap-2 px-2.5 py-1 rounded border text-xs transition-colors`}
        style={{
          backgroundColor: isActive
            ? 'var(--bg-panel-elevated)'
            : 'var(--bg-compass)',
          borderColor: isActive
            ? 'var(--accent-primary)'
            : 'var(--border-subtle)',
        }}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className="font-display font-bold text-xs w-4 text-center"
            style={{
              color:
                p.seatWind === 'E'
                  ? 'var(--accent-danger)'
                  : 'var(--accent-primary)',
            }}
          >
            {p.seatWind}
          </span>
          <span
            className="truncate font-semibold"
            style={{ color: 'var(--text-primary)' }}
          >
            {p.name}
          </span>
          {p.isRiichi && (
            <span
              className="text-[10px] font-mono-num font-bold uppercase"
              style={{ color: 'var(--accent-danger)' }}
            >
              · RIICHI
            </span>
          )}
        </div>
        <span
          className="font-mono-num font-bold shrink-0"
          style={{ color: 'var(--text-primary)' }}
        >
          {p.score.toLocaleString()}
        </span>
      </div>
    );
  };

  return (
    <div className="w-full h-full flex flex-col table-surface select-none overflow-hidden">
      {/* Top Perimeter Mahogany Rail (Unified HUD Strip) */}
      <header
        className="w-full h-14 px-4 border-b flex items-center justify-between gap-4 shrink-0 z-20"
        style={{
          backgroundColor: 'var(--bg-rail)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Left: Round Wind, Wall Count & Dora Indicator */}
        <div className="flex items-center gap-4 min-w-0">
          <div className="flex items-baseline gap-2">
            <span
              className="font-display font-bold text-base tracking-wide"
              style={{ color: 'var(--accent-primary)' }}
            >
              {WIND_NAMES[state.roundWind]} {state.roundNumber}
            </span>
            <span
              className="text-xs font-mono-num"
              style={{ color: 'var(--text-secondary)' }}
            >
              · Wall {state.wall.length}
              {state.honba > 0 ? ` · ${state.honba} Honba` : ''}
              {state.riichiSticks > 0 ? ` · ${state.riichiSticks} Riichi` : ''}
              {' · '}
              {state.aiDifficulty.toUpperCase()} AI
              {' · '}
              {settings.fpsCap === 0 ? 'MAX FPS' : `${settings.fpsCap} FPS`}
            </span>
          </div>

          <div
            className="hidden md:flex items-center gap-1.5 pl-3 border-l"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <span
              className="text-[11px] font-bold uppercase tracking-wider mr-1"
              style={{ color: 'var(--text-muted)' }}
            >
              Dora Ind.
            </span>
            {doraIndicators.map((t) => (
              <div key={t.id} className="flex items-center gap-1">
                <MahjongTile
                  kind={t.kind}
                  styleMode={settings.tileStyle}
                  size="xs"
                />
                <span
                  className="text-[10px] font-mono-num hidden xl:inline"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  →{getTileDescriptor(getNextDoraTile(t.kind)).shortLabel}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Center: Live Turn Status */}
        <div
          className="hidden lg:block text-xs font-medium truncate max-w-sm"
          style={{ color: 'var(--text-secondary)' }}
          aria-live="polite"
        >
          {state.statusBanner}
        </div>

        {/* Right: Compact Square Utility Icon Buttons */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={settings.soundEnabled ? 'Mute audio' : 'Unmute audio'}
            title="Mute [M]"
            className="w-8 h-8 rounded border flex items-center justify-center cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            {settings.soundEnabled ? (
              <Volume2 className="w-4 h-4" aria-hidden="true" />
            ) : (
              <VolumeX className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenYakuGuide();
            }}
            aria-label="Open Yaku Guide"
            title="Yaku Guide [Y]"
            className="w-8 h-8 rounded border flex items-center justify-center cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <BookOpen className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenDocs();
            }}
            aria-label="Open MVVM Architecture Docs"
            title="Architecture & Docs"
            className="w-8 h-8 rounded border flex items-center justify-center cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <Cpu className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSettings();
            }}
            aria-label="Open Settings"
            title="Settings [S]"
            className="w-8 h-8 rounded border flex items-center justify-center cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <Settings className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Pause Match"
            title="Pause [Esc / P]"
            className="w-8 h-8 rounded border flex items-center justify-center cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-strong)',
              color: 'var(--accent-primary)',
            }}
          >
            <Pause className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Main 4-Seat Playfield */}
      <main className="flex-1 relative w-full max-w-[1380px] mx-auto px-3 sm:px-6 py-2 flex flex-col justify-between min-h-0">
        {/* TOP SEAT (North / Across — Seat 2) */}
        <section
          className="flex flex-col items-center gap-1.5 shrink-0"
          aria-label={`Opponent ${topAi.name}`}
        >
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-[2px]">
              {topAi.hand.map((t) => (
                <MahjongTile
                  key={t.id}
                  faceDown
                  styleMode={settings.tileStyle}
                  size="xs"
                />
              ))}
            </div>
            <MeldRack melds={topAi.melds} styleMode={settings.tileStyle} compact />
          </div>
        </section>

        {/* MIDDLE ZONE: Left Seat (West), Center Discards + Compass, Right Seat (East) */}
        <div className="flex-1 flex items-center justify-between gap-2 sm:gap-4 min-h-0 my-1">
          {/* LEFT SEAT (West — Seat 3) */}
          <section
            className="hidden md:flex flex-col items-center justify-center gap-2 shrink-0 w-24"
            aria-label={`Opponent ${leftAi.name}`}
          >
            <div className="flex flex-col gap-[2px]">
              {leftAi.hand.slice(0, 10).map((t) => (
                <div
                  key={t.id}
                  className="w-7 h-3.5 rounded-[3px] border"
                  style={{
                    backgroundColor: 'var(--tile-back)',
                    borderColor: 'var(--tile-back-border)',
                  }}
                />
              ))}
            </div>
            <MeldRack melds={leftAi.melds} styleMode={settings.tileStyle} compact />
          </section>

          {/* CENTER BOARD: 4 Discard Rivers Surrounding the Compass Plaque */}
          <section
            className="flex-1 max-w-[780px] h-full max-h-[430px] px-4 py-3 rounded-2xl border flex flex-col items-center justify-center gap-2.5 min-w-0"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'rgba(0, 0, 0, 0.12)',
            }}
          >
            {/* North Discard River */}
            <div className="min-h-[44px] flex items-end justify-center">
              <DiscardRiver
                player={topAi}
                styleMode={settings.tileStyle}
                lastDiscardTileId={lastDiscardId}
                columns={8}
              />
            </div>

            {/* Middle Row: West Discards | Center Compass | East Discards */}
            <div className="w-full flex items-center justify-center gap-3 sm:gap-5">
              {/* West Discard River */}
              <div className="hidden sm:flex min-w-[136px] lg:min-w-[168px] justify-end">
                <DiscardRiver
                  player={leftAi}
                  styleMode={settings.tileStyle}
                  lastDiscardTileId={lastDiscardId}
                  columns={5}
                />
              </div>

              {/* Center Compass & Score Plaque */}
              <div
                className="w-[290px] sm:w-[356px] p-3 rounded-xl border shadow-xl flex flex-col gap-2 shrink-0"
                style={{
                  backgroundColor: 'var(--bg-compass)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                {renderSeatScoreCell(2, 'w-full')}
                <div className="grid grid-cols-2 gap-1.5">
                  {renderSeatScoreCell(3, 'w-full')}
                  {renderSeatScoreCell(1, 'w-full')}
                </div>
                {renderSeatScoreCell(0, 'w-full')}

                {/* Call Announcement Strip */}
                {state.lastCallAnnouncement && (
                  <div
                    className="text-center font-display font-bold text-xs tracking-widest uppercase pt-1 border-t"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--accent-primary)',
                    }}
                  >
                    {state.players[state.lastCallAnnouncement.seat].name}:{' '}
                    {state.lastCallAnnouncement.text}
                  </div>
                )}
              </div>

              {/* East Discard River */}
              <div className="hidden sm:flex min-w-[136px] lg:min-w-[168px] justify-start">
                <DiscardRiver
                  player={rightAi}
                  styleMode={settings.tileStyle}
                  lastDiscardTileId={lastDiscardId}
                  columns={5}
                />
              </div>
            </div>

            {/* South (Player) Discard River */}
            <div className="min-h-[46px] flex items-start justify-center">
              <DiscardRiver
                player={human}
                styleMode={settings.tileStyle}
                lastDiscardTileId={lastDiscardId}
                columns={8}
              />
            </div>
          </section>

          {/* RIGHT SEAT (East — Seat 1) */}
          <section
            className="hidden md:flex flex-col items-center justify-center gap-2 shrink-0 w-24"
            aria-label={`Opponent ${rightAi.name}`}
          >
            <div className="flex flex-col gap-[2px]">
              {rightAi.hand.slice(0, 10).map((t) => (
                <div
                  key={t.id}
                  className="w-7 h-3.5 rounded-[3px] border"
                  style={{
                    backgroundColor: 'var(--tile-back)',
                    borderColor: 'var(--tile-back-border)',
                  }}
                />
              ))}
            </div>
            <MeldRack melds={rightAi.melds} styleMode={settings.tileStyle} compact />
          </section>
        </div>

        {/* BOTTOM ZONE: Contextual Call Action Bar + Human Hand & Melds */}
        <section
          className="w-full flex flex-col items-center gap-2 pb-7 pt-1 shrink-0"
          aria-label="Your hand and actions"
        >
          {/* Floating Contextual Action Bar & Shanten Readout */}
          <div className="w-full max-w-5xl flex flex-wrap items-center justify-between gap-2 min-h-[38px] px-2">
            {/* Shanten / Tenpai Assistant (Optional in Settings) */}
            <div className="flex items-center gap-2 text-xs font-mono-num">
              {settings.showShantenHint && (
                <>
                  <span style={{ color: 'var(--text-secondary)' }}>
                    {handInsight.shanten <= 0
                      ? 'TENPAI (Ready)'
                      : `${handInsight.shanten}-Shanten`}
                  </span>
                  {handInsight.waits.length > 0 && (
                    <span style={{ color: 'var(--accent-primary)' }}>
                      · Waits:{' '}
                      {handInsight.waits
                        .map((k) => getTileDescriptor(k).shortLabel)
                        .join(' ')}
                    </span>
                  )}
                  {human.furiten && (
                    <span
                      className="font-bold"
                      style={{ color: 'var(--accent-danger)' }}
                    >
                      · FURITEN
                    </span>
                  )}
                </>
              )}
            </div>

            {/* Action Buttons (Tsumo / Ron / Riichi / Pon / Chi / Kan / Pass) */}
            <div className="flex flex-wrap items-center gap-2">
              {state.phase === 'riichi_tile_select' && (
                <button
                  type="button"
                  onClick={onPassCall}
                  className="h-9 px-3.5 rounded-lg border text-xs font-bold uppercase tracking-wider cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-panel)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                >
                  Cancel Riichi
                </button>
              )}

              {state.pendingHumanCalls.map((opt, idx) => {
                const isWin = opt.type === 'tsumo' || opt.type === 'ron';
                const isRiichi = opt.type === 'riichi';
                return (
                  <button
                    key={`${opt.type}-${idx}`}
                    type="button"
                    onClick={() => onInvokeCall(opt)}
                    className="h-9 px-4 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer shadow-md transition-transform hover:scale-[1.03]"
                    style={{
                      backgroundColor: isWin
                        ? 'var(--accent-danger)'
                        : isRiichi
                        ? 'var(--accent-primary)'
                        : 'var(--bg-panel-elevated)',
                      color: isWin
                        ? '#ffffff'
                        : isRiichi
                        ? 'var(--accent-primary-text)'
                        : 'var(--text-primary)',
                      border: `1.5px solid ${
                        isWin
                          ? 'var(--accent-danger)'
                          : 'var(--accent-primary)'
                      }`,
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}

              {state.phase === 'waiting_for_calls' && (
                <button
                  type="button"
                  onClick={onPassCall}
                  className="h-9 px-3.5 rounded-lg border text-xs font-bold uppercase tracking-wider cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-panel)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  Pass
                </button>
              )}
            </div>
          </div>

          {/* Human Player Tile Rack + Open Melds */}
          <div className="flex items-end justify-center gap-4 flex-wrap">
            <div
              className="flex items-end gap-[3px] sm:gap-[4px]"
              role="group"
              aria-label="Your closed hand"
            >
              {sortedClosedHand.main.map((tile, idx) => {
                const allowed = canTileBeDiscarded(tile.id);
                const isRiichiChoice =
                  state.phase === 'riichi_tile_select' &&
                  state.riichiDiscardOptions.includes(tile.id);
                return (
                  <MahjongTile
                    key={tile.id}
                    kind={tile.kind}
                    isRedFive={tile.isRedFive}
                    styleMode={settings.tileStyle}
                    size="lg"
                    interactive={isHumanDiscardTurn}
                    dimmed={isHumanDiscardTurn && !allowed}
                    highlighted={isRiichiChoice}
                    hotkeyLabel={HOTKEYS[idx]}
                    onClick={() => allowed && onDiscardTile(tile.id)}
                  />
                );
              })}

              {sortedClosedHand.drawn && (
                <div className="ml-3 pl-2 border-l border-dashed" style={{ borderColor: 'var(--border-subtle)' }}>
                  <MahjongTile
                    key={sortedClosedHand.drawn.id}
                    kind={sortedClosedHand.drawn.kind}
                    isRedFive={sortedClosedHand.drawn.isRedFive}
                    styleMode={settings.tileStyle}
                    size="lg"
                    interactive={isHumanDiscardTurn}
                    dimmed={
                      isHumanDiscardTurn &&
                      !canTileBeDiscarded(sortedClosedHand.drawn.id)
                    }
                    highlighted={
                      state.phase === 'riichi_tile_select'
                        ? state.riichiDiscardOptions.includes(
                            sortedClosedHand.drawn.id
                          )
                        : true
                    }
                    hotkeyLabel={HOTKEYS[sortedClosedHand.main.length]}
                    onClick={() =>
                      canTileBeDiscarded(sortedClosedHand.drawn!.id) &&
                      onDiscardTile(sortedClosedHand.drawn!.id)
                    }
                  />
                </div>
              )}
            </div>

            <MeldRack melds={human.melds} styleMode={settings.tileStyle} />
          </div>
        </section>
      </main>
    </div>
  );
};
