import {
  AiDifficulty,
  AiPace,
  AppScreen,
  AppSettings,
  FpsCap,
  GameStateSnapshot,
  GameTheme,
  MatchLength,
  PendingCallOption,
  TileVisualStyle,
} from './types';
import {
  createMatch,
  discardTile,
  executeHumanCall,
  passHumanCall,
  startNextRound,
  stepAiTurn,
} from './engine';
import { soundEngine } from './sound';

const SETTINGS_STORAGE_KEY = 'akagsi_mahjong_mvvm_settings_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'classic-felt',
  tileStyle: 'uploaded',
  fpsCap: 60,
  aiDifficulty: 'normal',
  matchLength: 'east',
  aiPace: 'normal',
  reducedMotion: false,
  showShantenHint: true,
  soundEnabled: true,
};

export interface FrameBudgetMetrics {
  targetFps: FpsCap;
  actualFps: number;
  frameBudgetMs: number;
  droppedCycles: number;
}

type Listener = () => void;

/**
 * Frame-Rate Capping Scheduler mirroring Avalonia's Stopwatch-paced SkiaSharp
 * render loop. Gates animation / board tick callbacks to 30, 60, 120, or uncapped FPS.
 */
export class FramePacingScheduler {
  private cap: FpsCap = 60;
  private rafId: number | null = null;
  private lastTickTime = 0;
  private lastRenderTime = 0;
  private frameAccumulator = 0;
  private framesInWindow = 0;
  private windowStart = 0;
  private actualFps = 60;
  private droppedCycles = 0;
  private running = false;
  private readonly callbacks = new Set<(dtMs: number) => void>();

  public setCap(cap: FpsCap): void {
    this.cap = cap;
    this.frameAccumulator = 0;
  }

  public getCap(): FpsCap {
    return this.cap;
  }

  public getMetrics(): FrameBudgetMetrics {
    return {
      targetFps: this.cap,
      actualFps: this.actualFps,
      frameBudgetMs: this.cap === 0 ? 0 : Math.round((1000 / this.cap) * 10) / 10,
      droppedCycles: this.droppedCycles,
    };
  }

  public subscribeTick(cb: (dtMs: number) => void): () => void {
    this.callbacks.add(cb);
    if (!this.running && typeof window !== 'undefined') {
      this.start();
    }
    return () => {
      this.callbacks.delete(cb);
      if (this.callbacks.size === 0) {
        this.stop();
      }
    };
  }

  public start(): void {
    if (this.running || typeof window === 'undefined') return;
    this.running = true;
    const now = performance.now();
    this.lastTickTime = now;
    this.lastRenderTime = now;
    this.windowStart = now;
    this.framesInWindow = 0;
    this.rafId = window.requestAnimationFrame(this.loop);
  }

  public stop(): void {
    this.running = false;
    if (this.rafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private loop = (now: number): void => {
    if (!this.running) return;
    this.rafId = window.requestAnimationFrame(this.loop);

    const rawDt = Math.min(50, Math.max(0, now - this.lastTickTime));
    this.lastTickTime = now;

    const minInterval = this.cap === 0 ? 0 : 1000 / this.cap;
    const elapsedSinceRender = now - this.lastRenderTime;

    if (minInterval > 0 && elapsedSinceRender < minInterval - 0.5) {
      this.droppedCycles++;
      return;
    }

    this.lastRenderTime = now;
    this.framesInWindow++;
    this.frameAccumulator += rawDt;

    if (now - this.windowStart >= 1000) {
      this.actualFps = Math.round(
        (this.framesInWindow * 1000) / Math.max(1, now - this.windowStart)
      );
      this.framesInWindow = 0;
      this.windowStart = now;
    }

    for (const cb of this.callbacks) {
      cb(elapsedSinceRender);
    }
  };
}

/**
 * MVVM SettingsViewModel: Manages accessibility, visual themes, and performance caps
 * with deterministic localStorage persistence and DOM attribute bindings.
 */
export class SettingsViewModel {
  private settings: AppSettings;
  private listeners = new Set<Listener>();
  private readonly scheduler: FramePacingScheduler;

  constructor(scheduler: FramePacingScheduler) {
    this.scheduler = scheduler;
    this.settings = this.loadPersisted();
    this.scheduler.setCap(this.settings.fpsCap);
    soundEngine.setEnabled(this.settings.soundEnabled);
    this.applyDomBindings();
  }

  private loadPersisted(): AppSettings {
    if (typeof window === 'undefined') return { ...DEFAULT_SETTINGS };
    try {
      const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      return { ...DEFAULT_SETTINGS, ...parsed };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  private persist(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        SETTINGS_STORAGE_KEY,
        JSON.stringify(this.settings)
      );
    } catch {
      // Ignore storage quota errors
    }
  }

  private applyDomBindings(): void {
    if (typeof document === 'undefined' || !document.body) return;
    document.body.setAttribute('data-theme', this.settings.theme);
    document.body.setAttribute(
      'data-reduced-motion',
      String(this.settings.reducedMotion)
    );
  }

  public getSnapshot = (): AppSettings => this.settings;

  public subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private emit(): void {
    this.persist();
    this.applyDomBindings();
    for (const l of this.listeners) l();
  }

  public setTheme(theme: GameTheme): void {
    if (this.settings.theme === theme) return;
    this.settings = { ...this.settings, theme };
    this.emit();
  }

  public setTileStyle(tileStyle: TileVisualStyle): void {
    if (this.settings.tileStyle === tileStyle) return;
    this.settings = { ...this.settings, tileStyle };
    this.emit();
  }

  public setFpsCap(fpsCap: FpsCap): void {
    if (this.settings.fpsCap === fpsCap) return;
    this.settings = { ...this.settings, fpsCap };
    this.scheduler.setCap(fpsCap);
    this.emit();
  }

  public setAiDifficulty(aiDifficulty: AiDifficulty): void {
    if (this.settings.aiDifficulty === aiDifficulty) return;
    this.settings = { ...this.settings, aiDifficulty };
    this.emit();
  }

  public setMatchLength(matchLength: MatchLength): void {
    if (this.settings.matchLength === matchLength) return;
    this.settings = { ...this.settings, matchLength };
    this.emit();
  }

  public setAiPace(aiPace: AiPace): void {
    if (this.settings.aiPace === aiPace) return;
    this.settings = { ...this.settings, aiPace };
    this.emit();
  }

  public setReducedMotion(reducedMotion: boolean): void {
    if (this.settings.reducedMotion === reducedMotion) return;
    this.settings = { ...this.settings, reducedMotion };
    this.emit();
  }

  public setShowShantenHint(showShantenHint: boolean): void {
    if (this.settings.showShantenHint === showShantenHint) return;
    this.settings = { ...this.settings, showShantenHint };
    this.emit();
  }

  public setSoundEnabled(soundEnabled: boolean): void {
    if (this.settings.soundEnabled === soundEnabled) return;
    this.settings = { ...this.settings, soundEnabled };
    soundEngine.setEnabled(soundEnabled);
    this.emit();
  }

  public toggleMute(): void {
    this.setSoundEnabled(!this.settings.soundEnabled);
  }

  public resetDefaults(): void {
    this.settings = { ...DEFAULT_SETTINGS };
    this.scheduler.setCap(this.settings.fpsCap);
    soundEngine.setEnabled(this.settings.soundEnabled);
    this.emit();
  }
}

/**
 * MVVM GameViewModel: Owns immutable GameStateSnapshot, command methods,
 * dirty-checked state notifications, and AI turn scheduling paced via FramePacingScheduler.
 */
export class GameViewModel {
  private state: GameStateSnapshot;
  private listeners = new Set<Listener>();
  private aiElapsedMs = 0;
  private unsubscribeTick: (() => void) | null = null;
  private readonly settingsVm: SettingsViewModel;
  private readonly scheduler: FramePacingScheduler;

  constructor(settingsVm: SettingsViewModel, scheduler: FramePacingScheduler) {
    this.settingsVm = settingsVm;
    this.scheduler = scheduler;
    const cfg = settingsVm.getSnapshot();
    const initial = createMatch(cfg.aiDifficulty, cfg.matchLength);
    this.state = {
      ...initial,
      screen: 'title',
    };
    this.syncBodyState();
  }

  public getSnapshot = (): GameStateSnapshot => this.state;

  public subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private setState(next: GameStateSnapshot): void {
    if (next === this.state) return;
    this.state = next;
    this.syncBodyState();
    for (const l of this.listeners) l();
    this.ensureAiScheduler();
  }

  private syncBodyState(): void {
    if (typeof document === 'undefined') return;
    const s: AppScreen = this.state.screen;
    let bodyState = 'title';
    if (s === 'playing') bodyState = 'playing';
    else if (s === 'paused') bodyState = 'paused';
    else if (s === 'round_result' || s === 'match_over') bodyState = 'gameover';
    document.body.dataset.state = bodyState;
  }

  private getAiDelayMs(): number {
    const pace = this.settingsVm.getSnapshot().aiPace;
    if (pace === 'fast') return 260;
    if (pace === 'deliberate') return 850;
    return 520;
  }

  private ensureAiScheduler(): void {
    const needsAiTick =
      this.state.screen === 'playing' &&
      this.state.phase === 'waiting_for_discard' &&
      this.state.activeSeat !== 0;

    if (needsAiTick && !this.unsubscribeTick) {
      this.aiElapsedMs = 0;
      this.unsubscribeTick = this.scheduler.subscribeTick((dtMs) => {
        this.aiElapsedMs += dtMs;
        if (this.aiElapsedMs >= this.getAiDelayMs()) {
          this.aiElapsedMs = 0;
          const prev = this.state;
          const next = stepAiTurn(prev);
          if (next !== prev) {
            if (next.screen === 'round_result' || next.screen === 'match_over') {
              soundEngine.playWinFanfare();
            } else if (next.lastCallAnnouncement?.text.includes('RIICHI')) {
              soundEngine.playRiichiStick();
            } else {
              soundEngine.playTileClack(0.92);
            }
            this.setState(next);
          }
        }
      });
    } else if (!needsAiTick && this.unsubscribeTick) {
      this.unsubscribeTick();
      this.unsubscribeTick = null;
      this.aiElapsedMs = 0;
    }
  }

  // --- Commands (ICommand / RelayCommand equivalents) ---

  public startNewMatchCommand(seed?: number): void {
    const cfg = this.settingsVm.getSnapshot();
    const match = createMatch(cfg.aiDifficulty, cfg.matchLength, seed);
    soundEngine.playTileClack(1.05);
    this.setState(match);
  }

  public discardHumanTileCommand(tileId: string): void {
    if (this.state.screen !== 'playing') return;
    if (this.state.activeSeat !== 0) return;

    if (this.state.phase === 'riichi_tile_select') {
      if (!this.state.riichiDiscardOptions.includes(tileId)) return;
      soundEngine.playRiichiStick();
      const next = discardTile(this.state, 0, tileId, true);
      this.setState(next);
      return;
    }

    if (this.state.phase !== 'waiting_for_discard') return;
    soundEngine.playTileClack(1.0);
    const next = discardTile(this.state, 0, tileId, false);
    this.setState(next);
  }

  public invokeCallCommand(option: PendingCallOption): void {
    if (this.state.screen !== 'playing') return;
    if (option.type === 'tsumo' || option.type === 'ron') {
      soundEngine.playWinFanfare();
    } else if (option.type === 'riichi') {
      soundEngine.playCallChime();
    } else if (option.type !== 'pass') {
      soundEngine.playCallChime();
    }
    const next = executeHumanCall(this.state, option);
    this.setState(next);
  }

  public passCallCommand(): void {
    if (this.state.screen !== 'playing') return;
    const next = passHumanCall(this.state);
    this.setState(next);
  }

  public nextRoundCommand(): void {
    soundEngine.playTileClack(1.1);
    const next = startNextRound(this.state);
    this.setState(next);
  }

  public pauseCommand(): void {
    if (this.state.screen !== 'playing') return;
    this.setState({ ...this.state, screen: 'paused' });
  }

  public resumeCommand(): void {
    if (this.state.screen !== 'paused') return;
    this.setState({ ...this.state, screen: 'playing' });
  }

  public returnToTitleCommand(): void {
    this.setState({ ...this.state, screen: 'title' });
  }

  public dispose(): void {
    if (this.unsubscribeTick) {
      this.unsubscribeTick();
      this.unsubscribeTick = null;
    }
    this.scheduler.stop();
  }
}

export const frameScheduler = new FramePacingScheduler();
export const settingsViewModel = new SettingsViewModel(frameScheduler);
export const gameViewModel = new GameViewModel(settingsViewModel, frameScheduler);
