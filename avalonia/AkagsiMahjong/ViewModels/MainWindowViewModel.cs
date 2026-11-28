using System;
using AkagsiMahjong.Models;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;

namespace AkagsiMahjong.ViewModels;

public enum ShellScreen
{
    MainMenu,
    Playing
}

/// <summary>
/// Root MVVM shell ViewModel coordinating navigation between the Main Menu,
/// active Mahjong table, Pause Menu, and Settings Panel.
/// </summary>
public sealed partial class MainWindowViewModel : ObservableObject
{
    private readonly Action _exitApplication;

    [ObservableProperty]
    [NotifyPropertyChangedFor(nameof(IsMainMenuVisible))]
    [NotifyPropertyChangedFor(nameof(IsGameVisible))]
    private ShellScreen _activeScreen = ShellScreen.MainMenu;

    [ObservableProperty]
    private bool _isSettingsOpen;

    public SettingsViewModel Settings { get; }
    public GameViewModel Game { get; }

    public bool IsMainMenuVisible => ActiveScreen == ShellScreen.MainMenu;
    public bool IsGameVisible => ActiveScreen == ShellScreen.Playing;

    public MainWindowViewModel(
        SettingsViewModel settings,
        GameViewModel game,
        Action exitApplication)
    {
        Settings = settings;
        Game = game;
        _exitApplication = exitApplication;
    }

    [RelayCommand]
    public void StartMatch()
    {
        IsSettingsOpen = false;
        Game.StartNewMatch(Settings.AiDifficulty, Settings.MatchFormat);
        ActiveScreen = ShellScreen.Playing;
    }

    [RelayCommand]
    public void SelectDifficultyAndPlay(AiDifficulty difficulty)
    {
        Settings.AiDifficulty = difficulty;
        StartMatch();
    }

    [RelayCommand]
    public void OpenSettings() => IsSettingsOpen = true;

    [RelayCommand]
    public void CloseSettings() => IsSettingsOpen = false;

    [RelayCommand]
    public void ReturnToMainMenu()
    {
        Game.StopTimers();
        Game.IsPaused = false;
        ActiveScreen = ShellScreen.MainMenu;
    }

    [RelayCommand]
    public void QuitApplication()
    {
        Game.StopTimers();
        _exitApplication();
    }
}
