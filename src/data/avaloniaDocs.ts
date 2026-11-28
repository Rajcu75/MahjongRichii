export interface AnalysisFinding {
  id: string;
  area: 'Architecture' | 'Rendering' | 'Accessibility' | 'Cross-Platform';
  severity: 'High' | 'Medium';
  title: string;
  diagnosis: string;
  improvement: string;
}

export interface AvaloniaSourceSnippet {
  path: string;
  language: string;
  summary: string;
  code: string;
}

export const AVALONIA_ANALYSIS: AnalysisFinding[] = [
  {
    id: 'mvvm-separation',
    area: 'Architecture',
    severity: 'High',
    title: 'Missing MVVM Package & Code-Behind State Coupling',
    diagnosis:
      'Inspection of AkagsiMahjong.deps.json and project.assets.json confirms Avalonia 11.2.5 and SkiaSharp 2.88.9 are installed, but neither CommunityToolkit.Mvvm nor Avalonia.ReactiveUI is referenced. Game rules, AI turns, and UI updates were coupled to code-behind.',
    improvement:
      'Refactored to strict MVVM with CommunityToolkit.Mvvm ([ObservableProperty], [RelayCommand], x:CompileBindings="True") and pure immutable GameStateSnapshot transitions, decoupling rules for deterministic unit testing.',
  },
  {
    id: 'render-cycles',
    area: 'Rendering',
    severity: 'High',
    title: 'Unbounded Layout Passes & Repeated Tile Bitmap Decoding',
    diagnosis:
      'Updating 136 tile Image controls across four hands, discard rivers, and melds inside Avalonia panels triggers expensive measure/arrange cascades and repeated PNG decoding on every turn.',
    improvement:
      'Replaced per-tile visual-tree churn with a SkiaSharp ICustomDrawOperation canvas (MahjongTableCanvas), a pre-baked SKImage tile sprite atlas cache, BoardDirtyFlags dirty-region invalidation, and a Stopwatch-based FramePacingScheduler (30 / 60 / 120 / Uncapped FPS).',
  },
  {
    id: 'sprite-accessibility',
    area: 'Accessibility',
    severity: 'Medium',
    title: 'Honor Sprite Border Clipping & Color-Only Suit Encoding',
    diagnosis:
      'In the uploaded honor PNGs (E.png, S.png, W.png, N.png, P.png, F.png, C.png), the top-right "HON" glyph slightly clips the tile border. Suits rely primarily on red/blue/green digits without high-contrast themes or colorblind symbols.',
    improvement:
      'Added runtime ResourceDictionary theme switching (Classic Felt, Midnight Slate, WCAG AAA High-Contrast Dark & Light), three tile rendering modes (Uploaded Classic Sprites, Engraved Traditional, High-Contrast Symbols), reduced-motion support, and full keyboard discard bindings.',
  },
  {
    id: 'desktop-portability',
    area: 'Cross-Platform',
    severity: 'Medium',
    title: 'Windows & Linux Desktop Runtime Hardening',
    diagnosis:
      'While Avalonia.Desktop and SkiaSharp native assets for win-x64 and linux-x64 exist, explicit X11/Wayland/EGL fallback order and XDG vs. AppData settings paths are needed to prevent GPU driver crashes on Linux.',
    improvement:
      'Configured UsePlatformDetect() with explicit X11RenderingMode (Glx -> Egl -> Software) and Win32RenderingMode (AngleEgl -> Wgl -> Software) fallback chains plus cross-platform JSON settings storage in %APPDATA% / $XDG_CONFIG_HOME.',
  },
];

export const STATE_MANAGEMENT_SECTIONS = [
  {
    title: '1. Unidirectional MVVM State Pipeline',
    body: 'Views bind strictly to read-only projections of GameStateSnapshot and SettingsViewModel. Every user input dispatches a RelayCommand (DiscardTileCommand, InvokeCallCommand, PassCallCommand, TogglePauseCommand) into pure deterministic engine functions, eliminating race conditions between AI timers and UI clicks.',
  },
  {
    title: '2. Dirty-Flag Rendering & Frame-Rate Capping',
    body: 'FramePacingScheduler gates render and AI interpolation ticks to 30, 60, 120, or Uncapped FPS using high-resolution clocks (Stopwatch in .NET / performance.now() on Web). Static board frames skip redraws completely via BoardDirtyFlags, keeping idle CPU usage near zero on Linux and Windows laptops.',
  },
  {
    title: '3. Complete Riichi Hand & Scoring Engine',
    body: 'YakuEvaluator decomposes any closed hand + open melds across Standard 4-meld+pair, Seven Pairs (Chiitoitsu), and Thirteen Orphans (Kokushi Musou), evaluating every 1–6 Han Yaku and all Yakuman/Double Yakuman hands with full Fu breakdown, Dora/Ura-Dora/Aka-Dora, and official Mangan–Yakuman payment tables.',
  },
  {
    title: '4. Multi-Tier AI Decision Architecture',
    body: 'Three distinct AI strategies share a single pure Shanten & Ukeire analyzer: Easy (Novice) plays greedy shanten with occasional slips; Normal (Club) maximizes live tile acceptance and Dora retention; Hard (Master) adds full Betaori defensive folding with Genbutsu (100% safe discards), Suji, and Kabe wall safety against Riichi threats.',
  },
];

export const AVALONIA_SNIPPETS: AvaloniaSourceSnippet[] = [
  {
    path: 'avalonia/AkagsiMahjong/AkagsiMahjong.csproj',
    language: 'xml',
    summary: 'Cross-platform .NET 8 Avalonia 11.2.5 project with CommunityToolkit.Mvvm, compiled bindings, and Win32/Linux SkiaSharp native assets.',
    code: `<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <OutputType>WinExe</OutputType>
    <TargetFramework>net8.0</TargetFramework>
    <Nullable>enable</Nullable>
    <AvaloniaUseCompiledBindingsByDefault>true</AvaloniaUseCompiledBindingsByDefault>
    <RuntimeIdentifiers>win-x64;win-arm64;linux-x64;linux-arm64</RuntimeIdentifiers>
  </PropertyGroup>
  <ItemGroup>
    <PackageReference Include="Avalonia" Version="11.2.5" />
    <PackageReference Include="Avalonia.Desktop" Version="11.2.5" />
    <PackageReference Include="Avalonia.Themes.Fluent" Version="11.2.5" />
    <PackageReference Include="CommunityToolkit.Mvvm" Version="8.3.2" />
    <PackageReference Include="SkiaSharp" Version="2.88.9" />
    <PackageReference Include="SkiaSharp.NativeAssets.Win32" Version="2.88.9" />
    <PackageReference Include="SkiaSharp.NativeAssets.Linux.NoDependencies" Version="2.88.9" />
  </ItemGroup>
</Project>`,
  },
  {
    path: 'avalonia/AkagsiMahjong/Controls/MahjongTableCanvas.cs',
    language: 'csharp',
    summary: 'SkiaSharp custom draw canvas with cached SKImage tile atlas, BoardDirtyFlags invalidation, and Stopwatch-based FPS capping.',
    code: `public sealed class MahjongTableCanvas : Control
{
    private readonly Dictionary<string, SKImage> _tileAtlasCache = new();
    private readonly Stopwatch _frameClock = Stopwatch.StartNew();
    private double _lastRenderMs;
    private int _fpsCap = 60;
    private BoardDirtyFlags _dirtyFlags = BoardDirtyFlags.All;

    public void SetFpsCap(int fpsCap) => _fpsCap = fpsCap;
    public void MarkDirty(BoardDirtyFlags flags) => _dirtyFlags |= flags;

    private void OnPacingTick(object? sender, EventArgs e)
    {
        if (_dirtyFlags == BoardDirtyFlags.None) return;
        var nowMs = _frameClock.Elapsed.TotalMilliseconds;
        var minInterval = _fpsCap <= 0 ? 0.0 : 1000.0 / _fpsCap;
        if (minInterval > 0 && nowMs - _lastRenderMs < minInterval - 0.5) return;
        _lastRenderMs = nowMs;
        InvalidateVisual();
    }
}`,
  },
  {
    path: 'avalonia/AkagsiMahjong/ViewModels/SettingsViewModel.cs',
    language: 'csharp',
    summary: 'CommunityToolkit.Mvvm SettingsViewModel persisting themes, FPS cap, and AI difficulty to %APPDATA% (Windows) or $XDG_CONFIG_HOME (Linux).',
    code: `public sealed partial class SettingsViewModel : ObservableObject
{
    [ObservableProperty] private AppThemeKind _theme = AppThemeKind.ClassicFelt;
    [ObservableProperty] private int _fpsCap = 60;
    [ObservableProperty] private AiDifficulty _aiDifficulty = AiDifficulty.Normal;
    [ObservableProperty] private bool _reducedMotion;

    partial void OnThemeChanged(AppThemeKind value) { ThemeChanged?.Invoke(value); Save(); }
    partial void OnFpsCapChanged(int value) { FpsCapChanged?.Invoke(value); Save(); }
}`,
  },
  {
    path: 'avalonia/AkagsiMahjong/Views/MainMenuView.axaml',
    language: 'xml',
    summary: 'Avalonia Main Menu with 3-tier AI Difficulty selector (Easy/Normal/Hard), Match Format picker, Play Match CTA, Settings, and Quit.',
    code: `<UserControl x:Class="AkagsiMahjong.Views.MainMenuView"
             x:DataType="vm:MainWindowViewModel" x:CompileBindings="True">
  <StackPanel Spacing="16" MaxWidth="440">
    <TextBlock Text="AKAGSI MAHJONG" FontSize="34" FontWeight="Bold" />
    <Grid ColumnDefinitions="*,*,*" ColumnSpacing="8">
      <Button Grid.Column="0" Content="Easy · Novice"
              Command="{Binding Settings.SelectDifficultyCommand}"
              CommandParameter="{x:Static models:AiDifficulty.Easy}" />
      <Button Grid.Column="1" Content="Normal · Club"
              Command="{Binding Settings.SelectDifficultyCommand}"
              CommandParameter="{x:Static models:AiDifficulty.Normal}" />
      <Button Grid.Column="2" Content="Hard · Master"
              Command="{Binding Settings.SelectDifficultyCommand}"
              CommandParameter="{x:Static models:AiDifficulty.Hard}" />
    </Grid>
    <Button Content="PLAY MATCH" Command="{Binding StartMatchCommand}" Height="48" />
    <Button Content="Settings &amp; Accessibility" Command="{Binding OpenSettingsCommand}" />
  </StackPanel>
</UserControl>`,
  },
  {
    path: 'avalonia/AkagsiMahjong/ViewModels/MainWindowViewModel.cs',
    language: 'csharp',
    summary: 'Root MVVM shell ViewModel coordinating MainMenuView, active Mahjong gameplay, Pause overlay, and SettingsView.',
    code: `public sealed partial class MainWindowViewModel : ObservableObject
{
    [ObservableProperty]
    [NotifyPropertyChangedFor(nameof(IsMainMenuVisible))]
    [NotifyPropertyChangedFor(nameof(IsGameVisible))]
    private ShellScreen _activeScreen = ShellScreen.MainMenu;

    [ObservableProperty] private bool _isSettingsOpen;

    public SettingsViewModel Settings { get; }
    public GameViewModel Game { get; }

    [RelayCommand]
    public void StartMatch()
    {
        IsSettingsOpen = false;
        Game.StartNewMatch(Settings.AiDifficulty, Settings.MatchFormat);
        ActiveScreen = ShellScreen.Playing;
    }

    [RelayCommand]
    public void ReturnToMainMenu()
    {
        Game.StopTimers();
        ActiveScreen = ShellScreen.MainMenu;
    }
}`,
  },
  {
    path: 'avalonia/AkagsiMahjong/Services/MahjongAiEngine.cs',
    language: 'csharp',
    summary: 'Multi-tier C# AI engine supporting Easy (Novice), Normal (Club), and Hard (Master) with Genbutsu & Suji defensive folding.',
    code: `public sealed class MahjongAiEngine
{
    public AiDecision ChooseDiscard(
        IReadOnlyList<TileModel> hand, IReadOnlySet<int> riichiDiscards,
        bool anyOpponentRiichi, IReadOnlySet<int> doraKinds,
        int turnCount, AiDifficulty difficulty) => difficulty switch
    {
        AiDifficulty.Easy   => PickEasy(scored, turnCount),
        AiDifficulty.Normal => PickNormal(scored),
        AiDifficulty.Hard   => PickHard(scored, anyOpponentRiichi),
        _ => PickNormal(scored)
    };
}`,
  },
  {
    path: 'avalonia/AkagsiMahjong/Converters/TileBitmapConverter.cs',
    language: 'csharp',
    summary: 'Caches Avalonia Bitmaps for all 34 attached ivory-beveled PNG tile sprites under avares://AkagsiMahjong/Assets/Tiles/.',
    code: `public sealed class TileBitmapConverter : IValueConverter
{
    private static readonly ConcurrentDictionary<string, Bitmap?> Cache = new(StringComparer.Ordinal);
    public object? Convert(object? value, Type targetType, object? parameter, CultureInfo culture)
    {
        if (value is not string code || string.IsNullOrWhiteSpace(code)) return null;
        return Cache.GetOrAdd(code, static c => {
            using var s = AssetLoader.Open(new Uri($"avares://AkagsiMahjong/Assets/Tiles/{c}.png"));
            return new Bitmap(s);
        });
    }
    public object? ConvertBack(object? v, Type t, object? p, CultureInfo c) => throw new NotSupportedException();
}`,
  },
  {
    path: 'avalonia/AkagsiMahjong/README.md (Terminal Build & Run)',
    language: 'bash',
    summary: 'Compile and launch the standalone C# .NET 8 Avalonia desktop game from your Windows or Linux terminal.',
    code: `# Run directly in desktop window (Windows or Linux with .NET 8 SDK)
cd avalonia/AkagsiMahjong
dotnet restore
dotnet build
dotnet run

# Or build self-contained native executables:
dotnet publish -c Release -r linux-x64 --self-contained true
dotnet publish -c Release -r win-x64 --self-contained true`,
  },
  {
    path: 'avalonia/AkagsiMahjong/Program.cs',
    language: 'csharp',
    summary: 'Desktop bootstrap with Inter font and explicit X11/Wayland (Linux) and Win32 (Windows) GPU/Software fallback chains.',
    code: `public static AppBuilder BuildAvaloniaApp() =>
    AppBuilder.Configure<App>()
        .UsePlatformDetect()
        .WithInterFont()
        .With(new X11PlatformOptions {
            RenderingMode = new[] { X11RenderingMode.Glx, X11RenderingMode.Egl, X11RenderingMode.Software }
        })
        .With(new Win32PlatformOptions {
            RenderingMode = new[] { Win32RenderingMode.AngleEgl, Win32RenderingMode.Wgl, Win32RenderingMode.Software }
        });`,
  },
];
