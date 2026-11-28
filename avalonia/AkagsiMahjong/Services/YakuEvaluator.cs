using System;
using System.Collections.Generic;
using System.Linq;
using AkagsiMahjong.Models;

namespace AkagsiMahjong.Services;

/// <summary>
/// Pure C# Riichi Mahjong Shanten & Yaku/Yakuman evaluator covering Standard
/// 4-meld+pair, Seven Pairs (Chiitoitsu), and Thirteen Orphans (Kokushi Musou).
/// </summary>
public sealed class YakuEvaluator
{
    private static readonly int[] TerminalOrHonorKinds = { 0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33 };
    private static readonly HashSet<int> GreenKinds = new() { 19, 20, 21, 23, 25, 32 }; // 2s,3s,4s,6s,8s,F

    private sealed record MeldPart(bool IsSequence, int StartKind);

    public static int GetNextDoraKind(int indicatorKind)
    {
        if (indicatorKind < 9) return indicatorKind == 8 ? 0 : indicatorKind + 1;
        if (indicatorKind < 18) return indicatorKind == 17 ? 9 : indicatorKind + 1;
        if (indicatorKind < 27) return indicatorKind == 26 ? 18 : indicatorKind + 1;
        if (indicatorKind < 31) return indicatorKind == 30 ? 27 : indicatorKind + 1;
        return indicatorKind == 33 ? 31 : indicatorKind + 1;
    }

    public static int WindToKind(Wind wind) => wind switch
    {
        Wind.East => 27,
        Wind.South => 28,
        Wind.West => 29,
        _ => 30
    };

    public int CalculateShanten(IReadOnlyList<TileModel> tiles)
    {
        var counts = BuildCounts(tiles);
        var std = CalculateStandardShanten(counts);
        var chii = CalculateChiitoitsuShanten(counts);
        var koku = CalculateKokushiShanten(counts);
        return Math.Min(std, Math.Min(chii, koku));
    }

    public HandEvaluation EvaluateClosedWin(
        IReadOnlyList<TileModel> hand14,
        TileModel winningTile,
        bool isTsumo,
        bool isRiichi,
        Wind seatWind,
        Wind roundWind,
        IReadOnlySet<int> doraKinds)
    {
        if (hand14.Count != 14)
            return new HandEvaluation(false, 0, 0, 0, string.Empty, Array.Empty<string>());

        var counts = BuildCounts(hand14);
        var isDealer = seatWind == Wind.East;
        var doraCount = hand14.Count(t => doraKinds.Contains(t.Kind)) + hand14.Count(t => t.IsRedFive);

        // 1. Check Thirteen Orphans (Kokushi Musou)
        if (IsKokushiComplete(counts))
        {
            var is13Wait = counts[winningTile.Kind] == 2;
            var mult = is13Wait ? 2 : 1;
            var label = mult == 2 ? "Double Yakuman" : "Yakuman";
            var pts = CalculateYakumanPoints(isDealer, mult);
            return new HandEvaluation(true, 13 * mult, 0, pts, label,
                new[] { is13Wait ? "Kokushi Musou 13-Wait (2x Yakuman)" : "Kokushi Musou (Yakuman)" });
        }

        // 2. Check Standard 4-meld + pair decompositions
        var bestEval = new HandEvaluation(false, 0, 0, 0, string.Empty, Array.Empty<string>());
        var decompositions = FindStandardDecompositions(counts);

        foreach (var (pairKind, melds) in decompositions)
        {
            var candidate = ScoreStandardDecomposition(
                counts, pairKind, melds, winningTile.Kind,
                isTsumo, isRiichi, seatWind, roundWind, doraCount, isDealer);

            if (candidate.IsWinning && candidate.Points > bestEval.Points)
                bestEval = candidate;
        }

        // 3. Check Seven Pairs (Chiitoitsu)
        if (IsChiitoitsuComplete(counts))
        {
            var chiiEval = ScoreChiitoitsu(counts, isTsumo, isRiichi, doraCount, isDealer);
            if (chiiEval.IsWinning && chiiEval.Points > bestEval.Points)
                bestEval = chiiEval;
        }

        return bestEval;
    }

    private static HandEvaluation ScoreStandardDecomposition(
        int[] counts,
        int pairKind,
        List<MeldPart> melds,
        int winKind,
        bool isTsumo,
        bool isRiichi,
        Wind seatWind,
        Wind roundWind,
        int doraCount,
        bool isDealer)
    {
        var yakuman = new List<(string Name, int Mult)>();
        var sequences = melds.Where(m => m.IsSequence).ToList();
        var triplets = melds.Where(m => !m.IsSequence).ToList();

        var allKinds = new List<int>(14);
        for (int k = 0; k < 34; k++)
            for (int c = 0; c < counts[k]; c++)
                allKinds.Add(k);

        bool allHonors = allKinds.All(k => k >= 27);
        bool allTerminals = allKinds.All(IsTerminal);
        bool allGreen = allKinds.All(k => GreenKinds.Contains(k));
        bool allSimples = allKinds.All(k => !IsTerminalOrHonor(k));

        // Yakuman checks
        if (triplets.Count == 4)
        {
            bool tanki = pairKind == winKind;
            if (tanki) yakuman.Add(("Suuankou Tanki (2x Yakuman)", 2));
            else if (isTsumo) yakuman.Add(("Suuankou (Yakuman)", 1));
        }

        int dragonTriplets = triplets.Count(m => m.StartKind >= 31);
        if (dragonTriplets == 3) yakuman.Add(("Daisangen (Yakuman)", 1));

        int windTriplets = triplets.Count(m => m.StartKind >= 27 && m.StartKind <= 30);
        if (windTriplets == 4) yakuman.Add(("Daisuushii (2x Yakuman)", 2));
        else if (windTriplets == 3 && pairKind >= 27 && pairKind <= 30)
            yakuman.Add(("Shousuushii (Yakuman)", 1));

        if (allHonors) yakuman.Add(("Tsuuiisou (Yakuman)", 1));
        if (allTerminals) yakuman.Add(("Chinroutou (Yakuman)", 1));
        if (allGreen) yakuman.Add(("Ryuuiisou (Yakuman)", 1));
        if (IsChuurenPoutou(counts)) yakuman.Add(("Chuuren Poutou (Yakuman)", 1));

        if (yakuman.Count > 0)
        {
            int mult = yakuman.Sum(y => y.Mult);
            string label = mult >= 2 ? $"{mult}x Yakuman" : "Yakuman";
            return new HandEvaluation(
                true, 13 * mult, 0,
                CalculateYakumanPoints(isDealer, mult),
                label,
                yakuman.Select(y => y.Name).ToList());
        }

        // Standard Yaku list
        var yaku = new List<(string Name, int Han)>();

        if (isRiichi) yaku.Add(("Riichi", 1));
        if (isTsumo) yaku.Add(("Menzen Tsumo", 1));
        if (allSimples) yaku.Add(("Tanyao (All Simples)", 1));

        // Pinfu: 4 sequences, non-yakuhai pair, ryanmen wait
        var seatKind = WindToKind(seatWind);
        var roundKind = WindToKind(roundWind);
        bool pairIsValue = pairKind >= 31 || pairKind == seatKind || pairKind == roundKind;
        bool hasRyanmen = sequences.Any(s =>
        {
            int r = s.StartKind % 9; // 0..6
            return (winKind == s.StartKind && r < 6) || (winKind == s.StartKind + 2 && r > 0);
        });
        if (sequences.Count == 4 && !pairIsValue && hasRyanmen)
            yaku.Add(("Pinfu", 1));

        // Yakuhai
        foreach (var t in triplets)
        {
            if (t.StartKind == 31) yaku.Add(("Yakuhai · White Dragon", 1));
            if (t.StartKind == 32) yaku.Add(("Yakuhai · Green Dragon", 1));
            if (t.StartKind == 33) yaku.Add(("Yakuhai · Red Dragon", 1));
            if (t.StartKind == seatKind) yaku.Add(($"Yakuhai · Seat Wind ({seatWind})", 1));
            if (t.StartKind == roundKind) yaku.Add(($"Yakuhai · Round Wind ({roundWind})", 1));
        }

        // Iipeikou / Ryanpeikou
        var seqGroups = sequences.GroupBy(s => s.StartKind).Select(g => g.Count() / 2).Sum();
        if (seqGroups == 2) yaku.Add(("Ryanpeikou (Twice Pure Double Seq)", 3));
        else if (seqGroups == 1) yaku.Add(("Iipeikou (Pure Double Seq)", 1));

        // Sanshoku Doujun
        for (int r = 0; r <= 6; r++)
        {
            if (sequences.Any(s => s.StartKind == r) &&
                sequences.Any(s => s.StartKind == 9 + r) &&
                sequences.Any(s => s.StartKind == 18 + r))
            {
                yaku.Add(("Sanshoku Doujun (Mixed Triple Seq)", 2));
                break;
            }
        }

        // Ittsuu (Pure Straight)
        for (int suit = 0; suit < 3; suit++)
        {
            int b = suit * 9;
            if (sequences.Any(s => s.StartKind == b) &&
                sequences.Any(s => s.StartKind == b + 3) &&
                sequences.Any(s => s.StartKind == b + 6))
            {
                yaku.Add(("Ittsuu (Pure Straight)", 2));
                break;
            }
        }

        // Toitoi & Sanankou & Sanshoku Doukou
        if (triplets.Count == 4) yaku.Add(("Toitoi (All Triplets)", 2));
        int closedTriplets = triplets.Count - (!isTsumo && triplets.Any(t => t.StartKind == winKind) ? 1 : 0);
        if (closedTriplets >= 3) yaku.Add(("Sanankou (Three Concealed Triplets)", 2));

        for (int r = 0; r < 9; r++)
        {
            if (triplets.Any(t => t.StartKind == r) &&
                triplets.Any(t => t.StartKind == 9 + r) &&
                triplets.Any(t => t.StartKind == 18 + r))
            {
                yaku.Add(("Sanshoku Doukou (Triple Triplets)", 2));
                break;
            }
        }

        // Shousangen
        if (dragonTriplets == 2 && pairKind >= 31)
            yaku.Add(("Shousangen (Little Three Dragons)", 2));

        // Chanta / Junchan / Honroutou
        bool allGroupsHaveTermOrHonor = IsTerminalOrHonor(pairKind) && melds.All(MeldHasTerminalOrHonor);
        bool allGroupsHaveTerminal = IsTerminal(pairKind) && melds.All(MeldHasTerminal);
        bool onlyTermAndHonor = allKinds.All(IsTerminalOrHonor);

        if (onlyTermAndHonor)
            yaku.Add(("Honroutou (All Terminals & Honors)", 2));
        else if (allGroupsHaveTerminal && sequences.Count > 0)
            yaku.Add(("Junchan (Terminals in All Sets)", 3));
        else if (allGroupsHaveTermOrHonor && sequences.Count > 0)
            yaku.Add(("Chanta (Outside Hand)", 2));

        // Flush (Chinitsu / Honitsu)
        var suitsUsed = allKinds.Where(k => k < 27).Select(k => k / 9).Distinct().Count();
        bool hasHonors = allKinds.Any(k => k >= 27);
        if (suitsUsed == 1 && !hasHonors) yaku.Add(("Chinitsu (Full Flush)", 6));
        else if (suitsUsed == 1 && hasHonors) yaku.Add(("Honitsu (Half Flush)", 3));

        if (yaku.Count == 0)
            return new HandEvaluation(false, 0, 0, 0, string.Empty, Array.Empty<string>());

        int yakuHan = yaku.Sum(y => y.Han);
        int totalHan = yakuHan + doraCount;
        var names = yaku.Select(y => $"{y.Name} ({y.Han} Han)").ToList();
        if (doraCount > 0) names.Add($"Dora / Aka Dora (+{doraCount} Han)");

        int fu = yaku.Any(y => y.Name == "Pinfu")
            ? (isTsumo ? 20 : 30)
            : (isTsumo ? 30 : 40);

        var (points, limitLabel) = CalculateStandardPoints(totalHan, fu, isDealer);
        return new HandEvaluation(true, totalHan, fu, points, limitLabel, names);
    }

    private static HandEvaluation ScoreChiitoitsu(
        int[] counts,
        bool isTsumo,
        bool isRiichi,
        int doraCount,
        bool isDealer)
    {
        var yaku = new List<(string Name, int Han)> { ("Chiitoitsu (Seven Pairs)", 2) };
        if (isRiichi) yaku.Add(("Riichi", 1));
        if (isTsumo) yaku.Add(("Menzen Tsumo", 1));

        var present = Enumerable.Range(0, 34).Where(k => counts[k] > 0).ToList();
        if (present.All(k => !IsTerminalOrHonor(k))) yaku.Add(("Tanyao (All Simples)", 1));
        if (present.All(IsTerminalOrHonor)) yaku.Add(("Honroutou (All Terminals & Honors)", 2));

        var suitsUsed = present.Where(k => k < 27).Select(k => k / 9).Distinct().Count();
        bool hasHonors = present.Any(k => k >= 27);
        if (suitsUsed == 1 && !hasHonors) yaku.Add(("Chinitsu (Full Flush)", 6));
        else if (suitsUsed == 1 && hasHonors) yaku.Add(("Honitsu (Half Flush)", 3));

        int totalHan = yaku.Sum(y => y.Han) + doraCount;
        var names = yaku.Select(y => $"{y.Name} ({y.Han} Han)").ToList();
        if (doraCount > 0) names.Add($"Dora / Aka Dora (+{doraCount} Han)");

        var (points, limitLabel) = CalculateStandardPoints(totalHan, 25, isDealer);
        return new HandEvaluation(true, totalHan, 25, points, limitLabel, names);
    }

    private static (int Points, string LimitLabel) CalculateStandardPoints(int han, int fu, bool isDealer)
    {
        int basePoints;
        string label;
        if (han >= 13) { basePoints = 8000; label = "Kazoe Yakuman"; }
        else if (han >= 11) { basePoints = 6000; label = "Sanbaiman"; }
        else if (han >= 8) { basePoints = 4000; label = "Baiman"; }
        else if (han >= 6) { basePoints = 3000; label = "Haneman"; }
        else if (han >= 5 || (han == 4 && fu >= 40) || (han == 3 && fu >= 70))
        {
            basePoints = 2000; label = "Mangan";
        }
        else
        {
            basePoints = fu * (1 << (2 + han));
            label = $"{han} Han · {fu} Fu";
        }

        int raw = basePoints * (isDealer ? 6 : 4);
        int rounded = ((raw + 99) / 100) * 100;
        return (rounded, label);
    }

    private static int CalculateYakumanPoints(bool isDealer, int multiplier) =>
        (isDealer ? 48000 : 32000) * Math.Max(1, multiplier);

    private static int[] BuildCounts(IReadOnlyList<TileModel> tiles)
    {
        var counts = new int[34];
        foreach (var t in tiles)
            if (t.Kind >= 0 && t.Kind < 34) counts[t.Kind]++;
        return counts;
    }

    private static bool IsTerminal(int k) => k < 27 && (k % 9 == 0 || k % 9 == 8);
    private static bool IsTerminalOrHonor(int k) => k >= 27 || k % 9 == 0 || k % 9 == 8;

    private static bool MeldHasTerminalOrHonor(MeldPart m) =>
        m.IsSequence ? (m.StartKind % 9 == 0 || m.StartKind % 9 == 6) : IsTerminalOrHonor(m.StartKind);

    private static bool MeldHasTerminal(MeldPart m) =>
        m.IsSequence ? (m.StartKind % 9 == 0 || m.StartKind % 9 == 6) : IsTerminal(m.StartKind);

    private static bool IsKokushiComplete(int[] counts)
    {
        bool hasPair = false;
        foreach (var k in TerminalOrHonorKinds)
        {
            if (counts[k] == 0) return false;
            if (counts[k] == 2) hasPair = true;
            else if (counts[k] > 2) return false;
        }
        return hasPair && counts.Sum() == 14;
    }

    private static bool IsChiitoitsuComplete(int[] counts)
    {
        int pairs = 0;
        for (int i = 0; i < 34; i++)
        {
            if (counts[i] == 2) pairs++;
            else if (counts[i] != 0) return false;
        }
        return pairs == 7;
    }

    private static bool IsChuurenPoutou(int[] counts)
    {
        for (int suit = 0; suit < 3; suit++)
        {
            int b = suit * 9;
            int total = 0;
            for (int r = 0; r < 9; r++) total += counts[b + r];
            if (total != 14) continue;
            if (counts[b] >= 3 && counts[b + 8] >= 3 &&
                Enumerable.Range(1, 7).All(r => counts[b + r] >= 1))
                return true;
        }
        return false;
    }

    private static int CalculateKokushiShanten(int[] counts)
    {
        int unique = 0;
        bool hasPair = false;
        foreach (var k in TerminalOrHonorKinds)
        {
            if (counts[k] >= 1) unique++;
            if (counts[k] >= 2) hasPair = true;
        }
        return 13 - unique - (hasPair ? 1 : 0);
    }

    private static int CalculateChiitoitsuShanten(int[] counts)
    {
        int pairs = 0;
        int kinds = 0;
        for (int i = 0; i < 34; i++)
        {
            if (counts[i] >= 1) kinds++;
            if (counts[i] >= 2) pairs++;
        }
        return 6 - pairs + Math.Max(0, 7 - kinds);
    }

    private static int CalculateStandardShanten(int[] counts)
    {
        int best = 8;
        var work = (int[])counts.Clone();

        void Search(int idx, int melds, int taatsu, bool hasPair)
        {
            int effectiveTaatsu = Math.Min(taatsu, 4 - melds);
            int shanten = 8 - melds * 2 - effectiveTaatsu - (hasPair ? 1 : 0);
            if (shanten < best) best = shanten;

            while (idx < 34 && work[idx] == 0) idx++;
            if (idx >= 34) return;
            if (melds + taatsu > 4) return;

            // Try triplet
            if (work[idx] >= 3)
            {
                work[idx] -= 3;
                Search(idx, melds + 1, taatsu, hasPair);
                work[idx] += 3;
            }
            // Try sequence
            if (idx < 27 && idx % 9 <= 6 && work[idx + 1] > 0 && work[idx + 2] > 0)
            {
                work[idx]--; work[idx + 1]--; work[idx + 2]--;
                Search(idx, melds + 1, taatsu, hasPair);
                work[idx]++; work[idx + 1]++; work[idx + 2]++;
            }
            // Try pair
            if (!hasPair && work[idx] >= 2)
            {
                work[idx] -= 2;
                Search(idx, melds, taatsu, true);
                work[idx] += 2;
            }
            // Try taatsu (pair-as-taatsu, ryanmen, kanchan)
            if (melds + taatsu < 4)
            {
                if (work[idx] >= 2)
                {
                    work[idx] -= 2;
                    Search(idx, melds, taatsu + 1, hasPair);
                    work[idx] += 2;
                }
                if (idx < 27 && idx % 9 <= 7 && work[idx + 1] > 0)
                {
                    work[idx]--; work[idx + 1]--;
                    Search(idx, melds, taatsu + 1, hasPair);
                    work[idx]++; work[idx + 1]++;
                }
                if (idx < 27 && idx % 9 <= 6 && work[idx + 2] > 0)
                {
                    work[idx]--; work[idx + 2]--;
                    Search(idx, melds, taatsu + 1, hasPair);
                    work[idx]++; work[idx + 2]++;
                }
            }
            // Skip tile
            Search(idx + 1, melds, taatsu, hasPair);
        }

        Search(0, 0, 0, false);
        return best;
    }

    private static List<(int PairKind, List<MeldPart> Melds)> FindStandardDecompositions(int[] counts)
    {
        var results = new List<(int, List<MeldPart>)>();
        var work = (int[])counts.Clone();

        void ExtractMelds(int idx, List<MeldPart> current, int pairKind)
        {
            while (idx < 34 && work[idx] == 0) idx++;
            if (idx >= 34)
            {
                if (current.Count == 4)
                    results.Add((pairKind, new List<MeldPart>(current)));
                return;
            }

            if (work[idx] >= 3)
            {
                work[idx] -= 3;
                current.Add(new MeldPart(false, idx));
                ExtractMelds(idx, current, pairKind);
                current.RemoveAt(current.Count - 1);
                work[idx] += 3;
            }

            if (idx < 27 && idx % 9 <= 6 && work[idx + 1] > 0 && work[idx + 2] > 0)
            {
                work[idx]--; work[idx + 1]--; work[idx + 2]--;
                current.Add(new MeldPart(true, idx));
                ExtractMelds(idx, current, pairKind);
                current.RemoveAt(current.Count - 1);
                work[idx]++; work[idx + 1]++; work[idx + 2]++;
            }
        }

        for (int p = 0; p < 34; p++)
        {
            if (work[p] >= 2)
            {
                work[p] -= 2;
                ExtractMelds(0, new List<MeldPart>(4), p);
                work[p] += 2;
            }
        }

        return results;
    }
}
