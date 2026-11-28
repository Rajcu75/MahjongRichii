import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { gameViewModel, settingsViewModel } from './mahjong/viewModel';
import { MainMenu } from './components/MainMenu';
import { GameTable } from './components/GameTable';
import { SettingsModal } from './components/SettingsModal';
import { YakuGuideModal } from './components/YakuGuideModal';
import { ArchitectureDocsModal } from './components/ArchitectureDocsModal';
import { RoundResultModal } from './components/RoundResultModal';
import { PauseModal } from './components/PauseModal';

const DISCARD_KEY_MAP: Record<string, number> = {
  '1': 0,
  '2': 1,
  '3': 2,
  '4': 3,
  '5': 4,
  '6': 5,
  '7': 6,
  '8': 7,
  '9': 8,
  '0': 9,
  '-': 10,
  '=': 11,
  Backspace: 12,
  Enter: 13,
};

export default function App() {
  const gameState = useSyncExternalStore(
    gameViewModel.subscribe,
    gameViewModel.getSnapshot
  );
  const settings = useSyncExternalStore(
    settingsViewModel.subscribe,
    settingsViewModel.getSnapshot
  );

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [yakuGuideOpen, setYakuGuideOpen] = useState(false);
  const [docsOpen, setDocsOpen] = useState(false);

  const anyModalOpen = settingsOpen || yakuGuideOpen || docsOpen;

  const handleStartMatch = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setSettingsOpen(false);
    setYakuGuideOpen(false);
    setDocsOpen(false);
    gameViewModel.startNewMatchCommand();
  }, []);

  // Support ?autostart=1 to boot directly into an active match
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      gameViewModel.startNewMatchCommand(2026);
    }
  }, []);

  // Global keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isFormField =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'SELECT' ||
        target?.tagName === 'TEXTAREA';

      if (e.key === 'Escape') {
        if (settingsOpen) {
          setSettingsOpen(false);
          return;
        }
        if (yakuGuideOpen) {
          setYakuGuideOpen(false);
          return;
        }
        if (docsOpen) {
          setDocsOpen(false);
          return;
        }
        if (gameState.screen === 'playing') {
          gameViewModel.pauseCommand();
          return;
        }
        if (gameState.screen === 'paused') {
          gameViewModel.resumeCommand();
          return;
        }
      }

      if (isFormField || anyModalOpen) return;

      // Title screen start handshake: Enter or Space
      if (
        gameState.screen === 'title' &&
        (e.key === 'Enter' || e.key === ' ')
      ) {
        if (target?.tagName === 'BUTTON') return;
        e.preventDefault();
        handleStartMatch();
        return;
      }

      // Playing / Paused utility shortcuts
      if (e.key === 'm' || e.key === 'M') {
        settingsViewModel.toggleMute();
        return;
      }
      if (e.key === 'p' || e.key === 'P') {
        if (gameState.screen === 'playing') gameViewModel.pauseCommand();
        else if (gameState.screen === 'paused') gameViewModel.resumeCommand();
        return;
      }
      if (e.key === 's' || e.key === 'S') {
        if (gameState.screen === 'playing' || gameState.screen === 'title') {
          setSettingsOpen(true);
        }
        return;
      }
      if (e.key === 'y' || e.key === 'Y') {
        if (gameState.screen === 'playing' || gameState.screen === 'title') {
          setYakuGuideOpen(true);
        }
        return;
      }

      // Active hand discard hotkeys (1-9, 0, -, =, Backspace, Enter)
      if (
        gameState.screen === 'playing' &&
        gameState.activeSeat === 0 &&
        (gameState.phase === 'waiting_for_discard' ||
          gameState.phase === 'riichi_tile_select') &&
        e.key in DISCARD_KEY_MAP
      ) {
        const human = gameState.players[0];
        const mainTiles = human.drawnTileId
          ? human.hand.filter((t) => t.id !== human.drawnTileId)
          : human.hand;
        const drawn = human.drawnTileId
          ? human.hand.find((t) => t.id === human.drawnTileId) ?? null
          : null;
        const ordered = drawn ? [...mainTiles, drawn] : mainTiles;
        const idx = DISCARD_KEY_MAP[e.key];
        const chosen = ordered[idx];
        if (chosen) {
          e.preventDefault();
          gameViewModel.discardHumanTileCommand(chosen.id);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    anyModalOpen,
    docsOpen,
    gameState,
    handleStartMatch,
    settingsOpen,
    yakuGuideOpen,
  ]);

  return (
    <div className="w-full h-full relative overflow-hidden">
      {gameState.screen === 'title' ? (
        <MainMenu
          settings={settings}
          onStartMatch={handleStartMatch}
          onChangeDifficulty={(diff) => settingsViewModel.setAiDifficulty(diff)}
          onChangeMatchLength={(len) => settingsViewModel.setMatchLength(len)}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenYakuGuide={() => setYakuGuideOpen(true)}
          onOpenDocs={() => setDocsOpen(true)}
        />
      ) : (
        <GameTable
          state={gameState}
          settings={settings}
          onDiscardTile={(id) => gameViewModel.discardHumanTileCommand(id)}
          onInvokeCall={(opt) => gameViewModel.invokeCallCommand(opt)}
          onPassCall={() => gameViewModel.passCallCommand()}
          onPause={() => gameViewModel.pauseCommand()}
          onToggleMute={() => settingsViewModel.toggleMute()}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenYakuGuide={() => setYakuGuideOpen(true)}
          onOpenDocs={() => setDocsOpen(true)}
        />
      )}

      {gameState.screen === 'paused' && (
        <PauseModal
          state={gameState}
          settings={settings}
          onResume={() => gameViewModel.resumeCommand()}
          onOpenSettings={() => setSettingsOpen(true)}
          onRestart={handleStartMatch}
          onReturnTitle={() => gameViewModel.returnToTitleCommand()}
        />
      )}

      {(gameState.screen === 'round_result' ||
        gameState.screen === 'match_over') && (
        <RoundResultModal
          state={gameState}
          settings={settings}
          onNextRound={() => gameViewModel.nextRoundCommand()}
          onNewMatch={handleStartMatch}
          onReturnTitle={() => gameViewModel.returnToTitleCommand()}
        />
      )}

      <SettingsModal
        isOpen={settingsOpen}
        settings={settings}
        settingsVm={settingsViewModel}
        onClose={() => setSettingsOpen(false)}
      />

      <YakuGuideModal
        isOpen={yakuGuideOpen}
        settings={settings}
        onClose={() => setYakuGuideOpen(false)}
      />

      <ArchitectureDocsModal
        isOpen={docsOpen}
        onClose={() => setDocsOpen(false)}
      />
    </div>
  );
}
