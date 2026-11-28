using System;
using System.Collections.Generic;
using System.Linq;
using AkagsiMahjong.Models;

namespace AkagsiMahjong.Services;

public sealed record AiDecision(TileModel DiscardTile, bool DeclareRiichi);

/// <summary>
/// Multi-tier Riichi Mahjong AI supporting Easy (Novice), Normal (Club), and Hard (Master).
/// Evaluates tile connectivity / shanten approximation, live tile acceptance, and
/// defensive safety (Genbutsu & Suji) against opponent Riichi declarations.
/// </summary>
public sealed class MahjongAiEngine
{
    public AiDecision ChooseDiscard(
        IReadOnlyList<TileModel> hand,
        IReadOnlySet<int> opponentRiichiDiscards,
        bool anyOpponentRiichi,
        IReadOnlySet<int> doraKinds,
        int turnCount,
        AiDifficulty difficulty)
    {
        if (hand.Count == 0)
            throw new InvalidOperationException("Cannot choose discard from an empty hand.");

        var scored = new List<(TileModel Tile, double OffenseScore, double Danger)>(hand.Count);

        foreach (var candidate in hand)
        {
            var remaining = hand.Where(t => t.Id != candidate.Id).ToList();
            var offense = EvaluateHandEfficiency(remaining, doraKinds);
            var danger = EvaluateTileDanger(candidate.Kind, opponentRiichiDiscards, anyOpponentRiichi);
            scored.Add((candidate, offense, danger));
        }

        return difficulty switch
        {
            AiDifficulty.Easy => PickEasy(scored, turnCount),
            AiDifficulty.Normal => PickNormal(scored),
            AiDifficulty.Hard => PickHard(scored, anyOpponentRiichi),
            _ => PickNormal(scored)
        };
    }

    private static AiDecision PickEasy(
        List<(TileModel Tile, double OffenseScore, double Danger)> scored,
        int turnCount)
    {
        var ordered = scored.OrderByDescending(x => x.OffenseScore).ToList();
        // Novice occasionally selects the 2nd or 3rd best discard and ignores defense
        var pickIdx = ordered.Count > 2 && turnCount % 3 == 0 ? 1 : 0;
        return new AiDecision(ordered[pickIdx].Tile, DeclareRiichi: false);
    }

    private static AiDecision PickNormal(
        List<(TileModel Tile, double OffenseScore, double Danger)> scored)
    {
        var best = scored
            .OrderByDescending(x => x.OffenseScore - x.Danger * 0.2)
            .First();
        return new AiDecision(best.Tile, DeclareRiichi: best.OffenseScore >= 34.0);
    }

    private static AiDecision PickHard(
        List<(TileModel Tile, double OffenseScore, double Danger)> scored,
        bool anyOpponentRiichi)
    {
        // Hard AI folds (Betaori) when an opponent is in Riichi and our hand is far from Tenpai
        var maxOffense = scored.Max(x => x.OffenseScore);
        var shouldFold = anyOpponentRiichi && maxOffense < 26.0;

        if (shouldFold)
        {
            var safest = scored
                .OrderBy(x => x.Danger)
                .ThenByDescending(x => x.OffenseScore)
                .First();
            return new AiDecision(safest.Tile, DeclareRiichi: false);
        }

        var dangerWeight = anyOpponentRiichi ? 0.65 : 0.1;
        var best = scored
            .OrderByDescending(x => x.OffenseScore - x.Danger * dangerWeight)
            .First();
        return new AiDecision(best.Tile, DeclareRiichi: best.OffenseScore >= 32.0);
    }

    private static double EvaluateHandEfficiency(
        IReadOnlyList<TileModel> tiles,
        IReadOnlySet<int> doraKinds)
    {
        var counts = new int[34];
        double score = 0;
        foreach (var t in tiles)
        {
            if (t.Kind >= 0 && t.Kind < 34) counts[t.Kind]++;
            if (doraKinds.Contains(t.Kind)) score += 2.4;
            if (t.IsRedFive) score += 2.0;
        }

        for (int i = 0; i < 34; i++)
        {
            if (counts[i] >= 3) score += 8.0;      // Completed triplet
            else if (counts[i] == 2) score += 3.6; // Pair

            if (i < 27)
            {
                var rank = i % 9;
                if (rank <= 6 && counts[i] > 0 && counts[i + 1] > 0 && counts[i + 2] > 0)
                    score += 7.5; // Completed sequence
                else if (rank <= 7 && counts[i] > 0 && counts[i + 1] > 0)
                    score += 2.4; // Adjacent taatsu
                else if (rank <= 6 && counts[i] > 0 && counts[i + 2] > 0)
                    score += 1.4; // Gap kanchan
            }
        }
        return score;
    }

    private static double EvaluateTileDanger(
        int kind,
        IReadOnlySet<int> opponentRiichiDiscards,
        bool anyOpponentRiichi)
    {
        if (!anyOpponentRiichi) return 0;
        // 100% safe Genbutsu tile
        if (opponentRiichiDiscards.Contains(kind)) return 0;
        // Honors and terminals are safer than middle tiles (4-5-6)
        if (kind >= 27) return 3.0;
        var rank = (kind % 9) + 1;
        double baseRisk = rank switch
        {
            1 or 9 => 5.0,
            2 or 8 => 8.0,
            3 or 7 => 11.0,
            _ => 14.0
        };

        // Suji reduction: if +/-3 in the same suit is in opponent discards
        var suitStart = (kind / 9) * 9;
        var minus3Safe = rank >= 4 && opponentRiichiDiscards.Contains(suitStart + (rank - 4));
        var plus3Safe = rank <= 6 && opponentRiichiDiscards.Contains(suitStart + (rank + 2));
        if ((rank <= 3 && plus3Safe) || (rank >= 7 && minus3Safe) || (minus3Safe && plus3Safe))
            baseRisk *= 0.45;

        return baseRisk;
    }
}
