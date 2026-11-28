using System;
using System.Collections.Generic;
using System.IO;
using System.Text.Json;
using AkagsiMahjong.Models;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;

namespace AkagsiMahjong.ViewModels;

public enum AppThemeKind { ClassicFelt, MidnightSlate, HighContrastDark, HighContrastLight }
public enum TileVisualStyle { UploadedSprites, TraditionalEngraved, HighContrastSymbols }

public sealed partial class SettingsViewModel : ObservableObject
{
    [ObservableProperty] private AppThemeKind _theme = AppThemeKind.ClassicFelt;
    [ObservableProperty] private TileVisualStyle _tileStyle = TileVisualStyle.UploadedSprites;
    [ObservableProperty] private int _fpsCap = 60; // 30, 60, 120, or 0 (Uncapped)
    [ObservableProperty] private AiDifficulty _aiDifficulty = AiDifficulty.Normal;
    [ObservableProperty] private MatchFormat _matchFormat = MatchFormat.EastOnly;
    [ObservableProperty] private bool _reducedMotion;
    [ObservableProperty] private bool _showShantenHint = true;
    [ObservableProperty] private bool _soundEnabled = true;

    public IReadOnlyList<AppThemeKind> AvailableThemes { get; } = Enum.GetValues<AppThemeKind>();
    public IReadOnlyList<int> AvailableFpsCaps { get; } = new[] { 30, 60, 120, 0 };
    public IReadOnlyList<DifficultyProfile> AvailableDifficulties => DifficultyCatalog.All;
    public IReadOnlyList<MatchFormat> AvailableFormats { get; } = Enum.GetValues<MatchFormat>();

    public DifficultyProfile SelectedDifficultyProfile
    {
        get => DifficultyCatalog.Get(AiDifficulty);
        set
        {
            if (value is not null && AiDifficulty != value.Level)
            {
                AiDifficulty = value.Level;
            }
        }
    }
    public string FpsCapDisplay => FpsCap <= 0 ? "Uncapped" : $"{FpsCap} FPS";

    public event Action<AppThemeKind>? ThemeChanged;
    public event Action<int>? FpsCapChanged;

    public SettingsViewModel()
    {
        LoadIfPresent();
    }

    private static string GetSettingsPath()
    {
        var baseDir = Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);
        if (string.IsNullOrWhiteSpace(baseDir))
            baseDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), ".config");
        var dir = Path.Combine(baseDir, "AkagsiMahjong");
        Directory.CreateDirectory(dir);
        return Path.Combine(dir, "settings.json");
    }

    partial void OnThemeChanged(AppThemeKind value)
    {
        ThemeChanged?.Invoke(value);
        Save();
    }

    partial void OnFpsCapChanged(int value)
    {
        OnPropertyChanged(nameof(FpsCapDisplay));
        FpsCapChanged?.Invoke(value);
        Save();
    }

    partial void OnAiDifficultyChanged(AiDifficulty value)
    {
        OnPropertyChanged(nameof(SelectedDifficultyProfile));
        Save();
    }

    partial void OnMatchFormatChanged(MatchFormat value) => Save();
    partial void OnReducedMotionChanged(bool value) => Save();
    partial void OnShowShantenHintChanged(bool value) => Save();
    partial void OnSoundEnabledChanged(bool value) => Save();

    [RelayCommand]
    public void SelectDifficulty(AiDifficulty difficulty)
    {
        AiDifficulty = difficulty;
    }

    [RelayCommand]
    public void SelectFpsCap(int fps)
    {
        FpsCap = fps;
    }

    [RelayCommand]
    public void SelectTheme(AppThemeKind theme)
    {
        Theme = theme;
    }

    [RelayCommand]
    public void ResetDefaults()
    {
        Theme = AppThemeKind.ClassicFelt;
        TileStyle = TileVisualStyle.UploadedSprites;
        FpsCap = 60;
        AiDifficulty = AiDifficulty.Normal;
        MatchFormat = MatchFormat.EastOnly;
        ReducedMotion = false;
        ShowShantenHint = true;
        SoundEnabled = true;
        Save();
    }

    private void LoadIfPresent()
    {
        try
        {
            var path = GetSettingsPath();
            if (!File.Exists(path)) return;
            var data = JsonSerializer.Deserialize<PersistedSettings>(File.ReadAllText(path));
            if (data is null) return;
            _theme = data.Theme;
            _tileStyle = data.TileStyle;
            _fpsCap = data.FpsCap;
            _aiDifficulty = data.AiDifficulty;
            _matchFormat = data.MatchFormat;
            _reducedMotion = data.ReducedMotion;
            _showShantenHint = data.ShowShantenHint;
            _soundEnabled = data.SoundEnabled;
        }
        catch
        {
            // Fall back to safe defaults on corrupt config
        }
    }

    public void Save()
    {
        try
        {
            var payload = new PersistedSettings(
                Theme, TileStyle, FpsCap, AiDifficulty, MatchFormat,
                ReducedMotion, ShowShantenHint, SoundEnabled);
            var json = JsonSerializer.Serialize(payload, new JsonSerializerOptions { WriteIndented = true });
            File.WriteAllText(GetSettingsPath(), json);
        }
        catch
        {
            // Non-fatal in read-only sandboxes
        }
    }

    private sealed record PersistedSettings(
        AppThemeKind Theme,
        TileVisualStyle TileStyle,
        int FpsCap,
        AiDifficulty AiDifficulty,
        MatchFormat MatchFormat,
        bool ReducedMotion,
        bool ShowShantenHint,
        bool SoundEnabled
    );
}
