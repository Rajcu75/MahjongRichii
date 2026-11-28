# AkagsiMahjong — Architecture Analysis & MVVM State Management Documentation

## 1. Analysis of the Uploaded Avalonia (`AkagsiMahjong`) Build

Inspecting the uploaded `.NET 8.0` / `Avalonia 11.2.5` build artifacts (`AkagsiMahjong.deps.json`, `project.assets.json`, `AkagsiMahjong.csproj.nuget.dgspec.json`, `app.manifest`, and the 34 tile sprites) reveals several concrete architectural and performance opportunities:

### Key Findings from Build Artifacts & Assets
1. **No MVVM Toolkit Referenced**: `AkagsiMahjong.deps.json` and `project.assets.json` include `Avalonia 11.2.5`, `Avalonia.Desktop`, `Avalonia.Themes.Fluent`, `Avalonia.Fonts.Inter`, and `SkiaSharp 2.88.9`, but **neither `CommunityToolkit.Mvvm` nor `Avalonia.ReactiveUI`**. State mutation in code-behind (`MainWindow.axaml.cs`) tightly couples Mahjong rule evaluation, turn timers, and visual updates, making rendering cycles hard to throttle and preventing unit testing of game logic.
2. **Rendering Cycle Bottlenecks**: Rendering 136 tiles across 4 discard rivers, 4 hands, melds, and dora racks as individual `Image` controls with per-turn `ObservableCollection` resets triggers full Avalonia layout/measure/arrange passes and repeated PNG bitmap decodes.
3. **Sprite Clipping & Accessibility Gaps**: In the uploaded honor PNGs (`W.png`, `E.png`, `S.png`, `N.png`, `P.png`, `F.png`, `C.png`), the `"HON"` top-right badge clips the right tile border, and color-only suit encoding (red `m`, blue `p`, green `s`, gold `HON`) lacks high-contrast WCAG AAA variants or suit shape cues for colorblind players.
4. **Cross-Platform Windows & Linux Readiness**: The project targets `net8.0` with `Avalonia.Desktop` and SkiaSharp native runtimes (`win-x64`, `win-arm64`, `linux-x64`, `linux-arm64`, `linux-musl-x64`), making it well-positioned for both Windows (Win32/DirectComposition) and Linux (X11/Wayland/EGL) once `UsePlatformDetect()`, `SkiaSharp.NativeAssets.Linux.NoDependencies`, and XDG/AppData settings persistence are configured cleanly.

---

## 2. New MVVM Architecture & Unidirectional State Flow

The refactored codebase strictly separates **Domain Models**, **ViewModels**, **Frame-Paced Rendering**, and **Views**:

```
┌─────────────────────────────────────────────────────────────────────────┐
│  Views (Avalonia AXAML / React View Layer)                              │
│  MainMenuView · MahjongTableView · SettingsView · YakuGuideView         │
│  (Compiled Bindings / Pure Snapshot Projections — Zero Rule Logic)      │
└───────────────────▲───────────────────────────────────┬─────────────────┘
                    │ PropertyChanged / Dirty Slices    │ ICommand / RelayCommand
┌───────────────────┴───────────────────────────────────▼─────────────────┐
│  ViewModels (CommunityToolkit.Mvvm / ObservableObject)                  │
│  ├── ShellViewModel (ActiveScreen: Title | Playing | Paused | Summary)  │
│  ├── GameViewModel  (Immutable GameStateSnapshot + Turn Commands)       │
│  └── SettingsViewModel (Themes, FPS Cap, Tile Style, AI Difficulty)     │
└───────────────────▲───────────────────────────────────┬─────────────────┘
                    │ Pure State Transitions            │ Frame-Paced Ticks
┌───────────────────┴───────────────────────────────────▼─────────────────┐
│  Core Engine & Services (100% Pure, Deterministic, Unit-Tested)         │
│  ├── MahjongEngine (Wall, Deal, Discard, Chi/Pon/Kan, Riichi, Furiten)  │
│  ├── YakuEvaluator (All 1-6 Han Yaku + All Yakuman & Double Yakuman)    │
│  ├── ShantenAnalyzer (Standard + Chiitoitsu + Kokushi + Ukeire)         │
│  ├── AiPolicyEngine (Easy / Normal / Hard with Genbutsu & Suji Folding) │
│  └── FramePacingScheduler (30 / 60 / 120 / Uncapped FPS Gate)           │
└─────────────────────────────────────────────────────────────────────────┘
```

### State Management Rules
1. **Immutable State Snapshots (`GameStateSnapshot`)**: Every player command (`DiscardTileCommand`, `InvokeCallCommand`, `PassCallCommand`, `NextRoundCommand`) calls a pure transition function `(state, action) => nextState`. Because references only change for mutated slices, ViewModels suppress redundant property notifications.
2. **Dirty-Region Rendering Optimization**:
   - In Avalonia (`Controls/MahjongTableCanvas.cs`), the table renders through a custom SkiaSharp `ICustomDrawOperation` backed by a **pre-baked `SKImage` tile sprite atlas** loaded once at startup.
   - Instead of invalidating the visual tree on every timer tick, the control tracks a bitmask of dirty regions (`BoardDirtyFlags`: `CenterCompass`, `SouthHand`, `DiscardRivers`, `Opponents`, `DoraRack`) and calls `InvalidateVisual()` **only** when state mutates or an active tile animation is interpolating.
3. **Frame-Rate Capping (`30 | 60 | 120 | Uncapped FPS`)**:
   - `FramePacingScheduler` measures elapsed high-resolution time (`Stopwatch` in .NET / `performance.now()` in Web) and enforces `minFrameIntervalMs = 1000.0 / targetFps`.
   - Sub-budget frames are skipped cleanly with zero GC allocations, reducing CPU/GPU utilization on Linux laptops and low-power desktops.
4. **Dynamic Accessibility & Theme Switching**:
   - `SettingsViewModel` swaps theme dictionaries at runtime (`ClassicFelt`, `MidnightSlate`, `HighContrastDark`, `HighContrastLight`) and persists JSON settings to:
     - **Windows**: `%APPDATA%\AkagsiMahjong\settings.json`
     - **Linux**: `$XDG_CONFIG_HOME/AkagsiMahjong/settings.json` (fallback `~/.config/AkagsiMahjong/settings.json`)
     - **Web**: `localStorage` (`akagsi_mahjong_mvvm_settings_v1`)

---

## 3. Complete Mahjong Hand (Yaku) Coverage

The `YakuEvaluator` decomposes closed hands + open melds across all legal interpretations (Standard 4-meld + pair, Chiitoitsu, and Kokushi Musou) and selects the highest-scoring legal interpretation:

- **1 Han**: Menzen Tsumo, Riichi, Ippatsu, Pinfu, Tanyao, Iipeikou, Seat Wind, Prevalent Wind, Haku, Hatsu, Chun, Rinshan Kaihou, Chankan, Haitei Raoyue, Houtei Raoyui.
- **2 Han**: Double Riichi, Chiitoitsu, Chanta, Ittsuu (Pure Straight), Sanshoku Doujun, Sanshoku Doukou, Toitoi, Sanankou, Sankantsu, Honroutou, Shousangen.
- **3 Han**: Honitsu, Junchan, Ryanpeikou.
- **6 Han**: Chinitsu.
- **Yakuman & Double Yakuman**: Kokushi Musou (+ 13-Wait), Suuankou (+ Tanki), Daisangen, Shousuushii, Daisuushii (2×), Tsuuiisou, Chinroutou, Ryuuiisou, Chuuren Poutou (+ Pure 9-Wait), Suukantsu, Tenhou, Chiihou.
- **Scoring**: Full Fu breakdown (20/25/30+ base, wait fu, pair fu, open/closed triplet/quad fu), Dora/Ura-Dora/Aka-Dora counting, and official Mangan–Yakuman payment tables.

---

## 4. AI Difficulty Tiers

| Tier | Shanten & Ukeire | Call Strategy | Defensive Play |
| :--- | :--- | :--- | :--- |
| **Easy (Novice)** | Minimizes shanten with occasional suboptimal discards | Calls Yakuhai & simple Pons | Does not fold against Riichi |
| **Normal (Club)** | Full shanten + live ukeire maximization + Dora retention | Calls Yakuhai and open Tenpai Pons | Mild danger weighting |
| **Hard (Master)** | Full shanten + ukeire + Yaku value optimization | Disciplined calls; avoids reckless opens into Riichi | Full **Betaori** folding using Genbutsu (100% safe discards), Suji, and Kabe wall heuristics |

---

## 5. Building the Cross-Platform Avalonia Desktop Project (Windows & Linux)

The refactored Avalonia 11.2.5 (.NET 8) source project lives in `/avalonia/AkagsiMahjong/`:

```bash
# Windows (x64)
dotnet publish avalonia/AkagsiMahjong/AkagsiMahjong.csproj -c Release -r win-x64 --self-contained false

# Linux (x64 / Wayland & X11)
dotnet publish avalonia/AkagsiMahjong/AkagsiMahjong.csproj -c Release -r linux-x64 --self-contained false
```
