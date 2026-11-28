using System;
using Avalonia.Controls;
using Avalonia.Input;
using AkagsiMahjong.ViewModels;

namespace AkagsiMahjong.Views;

public partial class MainWindow : Window
{
    public MainWindow()
    {
        InitializeComponent();
        DataContextChanged += OnDataContextChanged;
        KeyDown += OnWindowKeyDown;
    }

    private void OnDataContextChanged(object? sender, EventArgs e)
    {
        if (DataContext is not MainWindowViewModel vm) return;

        BoardCanvas.SetFpsCap(vm.Settings.FpsCap);
        ApplyCanvasPalette(vm.Settings.Theme);
        vm.Settings.FpsCapChanged += fps => BoardCanvas.SetFpsCap(fps);
        vm.Settings.ThemeChanged += ApplyCanvasPalette;
        vm.Game.BoardStateChanged += flags => BoardCanvas.MarkDirty(flags);
    }

    private void ApplyCanvasPalette(AppThemeKind theme)
    {
        var (center, edge, rail) = theme switch
        {
            AppThemeKind.MidnightSlate => ("#1B2B44", "#0E1624", "#3A94A3B8"),
            AppThemeKind.HighContrastDark => ("#0A0A0A", "#000000", "#FFFFE600"),
            AppThemeKind.HighContrastLight => ("#FFFFFF", "#EDEDEA", "#FF000000"),
            _ => ("#146343", "#0B3D29", "#3AE8D5A3")
        };
        BoardCanvas.SetThemePalette(center, edge, rail);
    }

    private void OnWindowKeyDown(object? sender, KeyEventArgs e)
    {
        if (DataContext is not MainWindowViewModel vm) return;

        if (e.Key == Key.Escape)
        {
            if (vm.IsSettingsOpen)
            {
                vm.CloseSettingsCommand.Execute(null);
                e.Handled = true;
            }
            else if (vm.IsGameVisible && !vm.Game.IsRoundOver)
            {
                vm.Game.TogglePauseCommand.Execute(null);
                e.Handled = true;
            }
        }
    }
}
