# Akagsi Mahjong (C# / .NET 8 / Avalonia 11 Desktop Edition)

A complete, cross-platform Riichi Mahjong desktop application built with **C# 12**, **.NET 8**, **Avalonia UI 11.2.5**, **CommunityToolkit.Mvvm 8.3.2**, and **SkiaSharp 2.88.9** for **Windows** and **Linux**.

## Prerequisites
- [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0) (`dotnet --version` >= 8.0)

## Compile & Run from Terminal

```bash
cd avalonia/AkagsiMahjong
dotnet restore
dotnet build
dotnet run
```

## Build Self-Contained Desktop Binaries

### Linux (x64)
```bash
cd avalonia/AkagsiMahjong
dotnet publish -c Release -r linux-x64 --self-contained true
```

### Windows (x64)
```bash
cd avalonia/AkagsiMahjong
dotnet publish -c Release -r win-x64 --self-contained true
```

## Key Features Included
- **MVVM Architecture**: `MainWindowViewModel`, `GameViewModel`, `SettingsViewModel` with compiled XAML bindings (`x:CompileBindings="True"`) and zero code-behind game state.
- **Main Menu & Difficulty Tiers**: Easy (Novice), Normal (Club), and Hard (Master with Genbutsu/Suji Betaori defense), plus East-Only and Hanchan formats.
- **Complete Riichi Hand & Scoring Evaluator** (`Services/YakuEvaluator.cs`): Shanten detection (Standard, Seven Pairs, Thirteen Orphans), full 1–6 Han Yaku & Yakuman scoring, Riichi, Tsumo, Ron, and Dora/Aka-Dora.
- **Traditional Tile Sprites**: All 34 ivory-beveled PNG tile assets embedded under `Assets/Tiles/` and cached via `TileBitmapConverter` and `MahjongTableCanvas` (`SKImage` cache).
- **Accessibility & Performance Settings**: Classic Felt, Midnight Slate, High-Contrast Dark, and High-Contrast Light themes, Stopwatch-based FPS capping (30 / 60 / 120 / Uncapped), Shanten hints, and Reduced Motion toggle.
