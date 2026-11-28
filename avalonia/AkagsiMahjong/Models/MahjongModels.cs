using System.Collections.Generic;
using CommunityToolkit.Mvvm.Input;

namespace AkagsiMahjong.Models;

public enum AiDifficulty
{
    Easy,   // Novice: basic shanten with occasional suboptimal discards, no defensive folding
    Normal, // Club: shanten + live ukeire maximization, Dora retention, sensible Yakuhai calls
    Hard    // Master: full efficiency + Betaori defensive folding (Genbutsu, Suji, Kabe safety)
}

public enum MatchFormat
{
    EastOnly, // Tonpuusen (East 1-4)
    Hanchan   // East + South (8 rounds)
}

public enum Wind { East, South, West, North }

public sealed record TileModel(string Id, int Kind, string Code, bool IsRedFive = false);

public sealed record DiscardEntry(TileModel Tile, bool IsRiichiDeclaration, bool WasCalled = false);

/// <summary>
/// Compiled-binding-safe wrapper for an interactive tile in the South player's hand rack.
/// </summary>
public sealed record HandTileItem(TileModel Tile, IRelayCommand<TileModel?> DiscardCommand);

public sealed record HandEvaluation(
    bool IsWinning,
    int TotalHan,
    int Fu,
    int Points,
    string LimitLabel,
    IReadOnlyList<string> YakuNames
);

public sealed record DifficultyProfile(
    AiDifficulty Level,
    string Title,
    string Subtitle,
    string[] OpponentNames,
    int ThinkDelayMs
);

public static class DifficultyCatalog
{
    public static IReadOnlyList<DifficultyProfile> All { get; } = new[]
    {
        new DifficultyProfile(
            AiDifficulty.Easy,
            "Easy · Novice",
            "Relaxed pace, basic shanten building, rarely folds against Riichi.",
            new[] { "Kenta", "Mina", "Sora" },
            620
        ),
        new DifficultyProfile(
            AiDifficulty.Normal,
            "Normal · Club",
            "Maximizes tile acceptance (ukeire), protects Dora, and calls Yakuhai.",
            new[] { "Haruto", "Yuki", "Ren" },
            500
        ),
        new DifficultyProfile(
            AiDifficulty.Hard,
            "Hard · Master",
            "Full push/fold strategy using Genbutsu safe tiles, Suji, and Kabe reading.",
            new[] { "Akagi", "Washizu", "Kuro" },
            420
        )
    };

    public static DifficultyProfile Get(AiDifficulty level) => level switch
    {
        AiDifficulty.Easy => All[0],
        AiDifficulty.Hard => All[2],
        _ => All[1]
    };
}
