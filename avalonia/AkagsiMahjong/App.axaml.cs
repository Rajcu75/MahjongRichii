using System;
using Avalonia;
using Avalonia.Controls.ApplicationLifetimes;
using Avalonia.Markup.Xaml;
using Avalonia.Markup.Xaml.Styling;
using AkagsiMahjong.ViewModels;
using AkagsiMahjong.Views;

namespace AkagsiMahjong;

public sealed class App : Application
{
    public override void Initialize()
    {
        AvaloniaXamlLoader.Load(this);
    }

    public override void OnFrameworkInitializationCompleted()
    {
        if (ApplicationLifetime is IClassicDesktopStyleApplicationLifetime desktop)
        {
            var settingsVm = new SettingsViewModel();
            var gameVm = new GameViewModel(settingsVm);
            var shellVm = new MainWindowViewModel(settingsVm, gameVm, () => desktop.Shutdown());

            ApplyTheme(settingsVm.Theme);
            settingsVm.ThemeChanged += ApplyTheme;

            desktop.MainWindow = new MainWindow
            {
                DataContext = shellVm
            };
        }

        base.OnFrameworkInitializationCompleted();
    }

    public void ApplyTheme(AppThemeKind theme)
    {
        var uri = theme switch
        {
            AppThemeKind.MidnightSlate => new Uri("avares://AkagsiMahjong/Themes/MidnightSlate.axaml"),
            AppThemeKind.HighContrastDark => new Uri("avares://AkagsiMahjong/Themes/HighContrastDark.axaml"),
            AppThemeKind.HighContrastLight => new Uri("avares://AkagsiMahjong/Themes/HighContrastLight.axaml"),
            _ => new Uri("avares://AkagsiMahjong/Themes/ClassicFelt.axaml")
        };

        var merged = Resources.MergedDictionaries;
        merged.Clear();
        merged.Add(new ResourceInclude(uri) { Source = uri });
    }
}
