using System;
using System.Collections.Generic;
using System.Collections.ObjectModel;
using System.Linq;
using AkagsiMahjong.Controls;
using AkagsiMahjong.Models;
using AkagsiMahjong.Services;
using Avalonia.Threading;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;

namespace AkagsiMahjong.ViewModels;

public sealed partial class GameViewModel : ObservableObject
{
    private static readonly string[] TileCodes =
    {
        "1m","2m","3m","4m","5m","6m","7m","8m","9m",
        "1p","2p","3p","4p","5p","6p","7p","8p","9p",
        "1s","2s","3s","4s","5s","6s","7s","8s","9s",
        "E","S","W","N","P","F","C"
    };

    private readonly SettingsViewModel _settings;
    private readonly MahjongAiEngine _aiEngine = new();
    private readonly YakuEvaluator _yakuEvaluator = new();
    private readonly DispatcherTimer _aiTurnTimer;
    private readonly List<TileModel> _wall = new();
    private readonly List<TileModel>[] _aiHands = { new(), new(), new() };
    private readonly bool[] _aiRiichi = new bool[3];
    private readonly HashSet<int> _doraKinds = new();
    private readonly HashSet<int> _riichiDiscards = new();
    private int _turnCount;
    private int _roundNumber = 1;
    private TileModel? _lastDrawnTile;
    private TileModel? _pendingRonTile;
    private int _pendingRonFromSeat = -1;

    [ObservableProperty] private AiDifficulty _activeDifficulty = AiDifficulty.Normal;
    [ObservableProperty] private MatchFormat _activeFormat = MatchFormat.EastOnly;
    [ObservableProperty] private string _roundLabel = "East 1";
    [ObservableProperty] private int _wallRemaining = 70;
    [ObservableProperty] private int _honbaCount;
    [ObservableProperty] private int _riichiSticks;
    [ObservableProperty] private int _activeSeat;
    [ObservableProperty] private bool _isPaused;
    [ObservableProperty] private bool _isPlayerRiichi;
    [ObservableProperty] private bool _canDeclareRiichi;
    [ObservableProperty] private bool _canDeclareTsumo;
    [ObservableProperty] private bool _canDeclareRon;
    [ObservableProperty] private bool _isRoundOver;
    [ObservableProperty] private string _roundSummaryTitle = string.Empty;
    [ObservableProperty] private string _roundSummaryDetails = string.Empty;
    [ObservableProperty] private string _shantenText = "Shanten: —";
    [ObservableProperty] private string _doraIndicatorCode = "1m";
    [ObservableProperty] private string _statusMessage = "Ready to deal.";
    [ObservableProperty] private string _eastAiName = "Haruto";
    [ObservableProperty] private string _northAiName = "Yuki";
    [ObservableProperty] private string _westAiName = "Ren";
    [ObservableProperty] private int _playerScore = 25000;
    [ObservableProperty] private int _eastScore = 25000;
    [ObservableProperty] private int _northScore = 25000;
    [ObservableProperty] private int _westScore = 25000;

    public ObservableCollection<HandTileItem> SouthHandItems { get; } = new();
    public ObservableCollection<DiscardEntry> SouthDiscards { get; } = new();
    public ObservableCollection<DiscardEntry> EastDiscards { get; } = new();
    public ObservableCollection<DiscardEntry> NorthDiscards { get; } = new();
    public ObservableCollection<DiscardEntry> WestDiscards { get; } = new();

    public string DifficultyBadge => $"{ActiveDifficulty.ToString().ToUpperInvariant()} AI";

    public event Action<BoardDirtyFlags>? BoardStateChanged;

    public GameViewModel(SettingsViewModel settings)
    {
        _settings = settings;
        _aiTurnTimer = new DispatcherTimer
        {
            Interval = TimeSpan.FromMilliseconds(500)
        };
        _aiTurnTimer.Tick += OnAiTurnTick;
    }

    public void StartNewMatch(AiDifficulty difficulty, MatchFormat format)
    {
        _aiTurnTimer.Stop();
        ActiveDifficulty = difficulty;
        ActiveFormat = format;
        IsPaused = false;
        _roundNumber = 1;

        var profile = DifficultyCatalog.Get(difficulty);
        EastAiName = profile.OpponentNames[0];
        NorthAiName = profile.OpponentNames[1];
        WestAiName = profile.OpponentNames[2];
        _aiTurnTimer.Interval = TimeSpan.FromMilliseconds(profile.ThinkDelayMs);

        PlayerScore = EastScore = NorthScore = WestScore = 25000;
        HonbaCount = 0;
        RiichiSticks = 0;

        DealFreshRound();
        OnPropertyChanged(nameof(DifficultyBadge));
        BoardStateChanged?.Invoke(BoardDirtyFlags.All);
    }

    private void DealFreshRound()
    {
        _wall.Clear();
        SouthHandItems.Clear();
        SouthDiscards.Clear();
        EastDiscards.Clear();
        NorthDiscards.Clear();
        WestDiscards.Clear();
        _doraKinds.Clear();
        _riichiDiscards.Clear();
        foreach (var h in _aiHands) h.Clear();
        Array.Clear(_aiRiichi);

        _turnCount = 0;
        IsPlayerRiichi = false;
        CanDeclareRiichi = false;
        CanDeclareTsumo = false;
        CanDeclareRon = false;
        IsRoundOver = false;
        RoundSummaryTitle = string.Empty;
        RoundSummaryDetails = string.Empty;
        _pendingRonTile = null;
        _pendingRonFromSeat = -1;

        var windPrefix = _roundNumber <= 4 ? "East" : "South";
        var handNum = ((_roundNumber - 1) % 4) + 1;
        RoundLabel = $"{windPrefix} {handNum}";

        var rng = new Random();
        var deck = new List<TileModel>(136);
        int seq = 0;
        for (int kind = 0; kind < 34; kind++)
        {
            for (int copy = 0; copy < 4; copy++)
            {
                bool isRedFive = copy == 0 && (kind == 4 || kind == 13 || kind == 22);
                deck.Add(new TileModel($"t-{kind}-{copy}-{seq++}", kind, TileCodes[kind], isRedFive));
            }
        }

        // Fisher-Yates shuffle
        for (int i = deck.Count - 1; i > 0; i--)
        {
            int j = rng.Next(i + 1);
            (deck[i], deck[j]) = (deck[j], deck[i]);
        }

        // Reserve 14-tile dead wall (index 0 = Dora indicator)
        var doraIndicator = deck[0];
        DoraIndicatorCode = doraIndicator.Code;
        _doraKinds.Add(YakuEvaluator.GetNextDoraKind(doraIndicator.Kind));
        int cursor = 14;

        var southDeal = deck.Skip(cursor).Take(14).OrderBy(t => t.Kind).ToList();
        cursor += 14;
        foreach (var t in southDeal)
            SouthHandItems.Add(new HandTileItem(t, DiscardTileCommand));
        _lastDrawnTile = southDeal.LastOrDefault();

        for (int s = 0; s < 3; s++)
        {
            _aiHands[s].AddRange(deck.Skip(cursor).Take(13));
            cursor += 13;
        }

        _wall.AddRange(deck.Skip(cursor));
        WallRemaining = _wall.Count;
        ActiveSeat = 0;
        RefreshPlayerHandEvaluation();
        StatusMessage = $"Your turn ({DifficultyCatalog.Get(ActiveDifficulty).Title}) — click a tile to discard.";
    }

    private void RefreshPlayerHandEvaluation()
    {
        var tiles = SouthHandItems.Select(x => x.Tile).ToList();
        var shanten = _yakuEvaluator.CalculateShanten(tiles);
        ShantenText = shanten switch
        {
            <= -1 => "COMPLETE HAND (TSUMO!)",
            0 => "TENPAI (Ready)",
            _ => $"{shanten}-Shanten"
        };

        CanDeclareTsumo = false;
        if (tiles.Count == 14 && _lastDrawnTile is not null)
        {
            var eval = _yakuEvaluator.EvaluateClosedWin(
                tiles, _lastDrawnTile, isTsumo: true, IsPlayerRiichi,
                Wind.East, CurrentRoundWind(), _doraKinds);
            CanDeclareTsumo = eval.IsWinning;
        }

        CanDeclareRiichi = !IsPlayerRiichi && PlayerScore >= 1000 && tiles.Count == 14 && CanReachTenpaiByDiscard(tiles);
    }

    private bool CanReachTenpaiByDiscard(List<TileModel> tiles14)
    {
        for (int i = 0; i < tiles14.Count; i++)
        {
            var subset = new List<TileModel>(13);
            for (int j = 0; j < tiles14.Count; j++)
                if (j != i) subset.Add(tiles14[j]);
            if (_yakuEvaluator.CalculateShanten(subset) == 0)
                return true;
        }
        return false;
    }

    private Wind CurrentRoundWind() => _roundNumber <= 4 ? Wind.East : Wind.South;

    [RelayCommand]
    public void DiscardTile(TileModel? tile)
    {
        if (tile is null || IsPaused || IsRoundOver || ActiveSeat != 0) return;

        var item = SouthHandItems.FirstOrDefault(x => x.Tile.Id == tile.Id);
        if (item is null) return;

        SouthHandItems.Remove(item);
        SortSouthHand();

        SouthDiscards.Add(new DiscardEntry(tile, IsRiichiDeclaration: false));
        CanDeclareTsumo = false;
        CanDeclareRiichi = false;
        CanDeclareRon = false;
        _turnCount++;

        // Check if any AI wins by Ron
        if (CheckAiRon(tile, fromSeat: 0)) return;

        ActiveSeat = 1;
        StatusMessage = $"{EastAiName} is thinking…";
        BoardStateChanged?.Invoke(BoardDirtyFlags.SouthHand | BoardDirtyFlags.DiscardRivers | BoardDirtyFlags.CenterCompass);
        _aiTurnTimer.Start();
    }

    [RelayCommand]
    public void DeclareRiichi()
    {
        if (!CanDeclareRiichi || IsPaused || IsRoundOver || ActiveSeat != 0) return;

        // Auto-select the first discard that leaves the hand in Tenpai
        var tiles = SouthHandItems.Select(x => x.Tile).ToList();
        TileModel? riichiDiscard = null;
        for (int i = 0; i < tiles.Count; i++)
        {
            var subset = tiles.Where((_, idx) => idx != i).ToList();
            if (_yakuEvaluator.CalculateShanten(subset) == 0)
            {
                riichiDiscard = tiles[i];
                break;
            }
        }
        if (riichiDiscard is null) return;

        IsPlayerRiichi = true;
        PlayerScore -= 1000;
        RiichiSticks++;
        CanDeclareRiichi = false;
        CanDeclareTsumo = false;

        var item = SouthHandItems.First(x => x.Tile.Id == riichiDiscard.Id);
        SouthHandItems.Remove(item);
        SortSouthHand();
        SouthDiscards.Add(new DiscardEntry(riichiDiscard, IsRiichiDeclaration: true));
        _riichiDiscards.Add(riichiDiscard.Kind);
        _turnCount++;

        ActiveSeat = 1;
        StatusMessage = $"RIICHI declared! {EastAiName} is thinking…";
        BoardStateChanged?.Invoke(BoardDirtyFlags.All);
        _aiTurnTimer.Start();
    }

    [RelayCommand]
    public void DeclareTsumo()
    {
        if (!CanDeclareTsumo || _lastDrawnTile is null || IsRoundOver) return;
        _aiTurnTimer.Stop();

        var tiles = SouthHandItems.Select(x => x.Tile).ToList();
        var eval = _yakuEvaluator.EvaluateClosedWin(
            tiles, _lastDrawnTile, isTsumo: true, IsPlayerRiichi,
            Wind.East, CurrentRoundWind(), _doraKinds);

        if (!eval.IsWinning) return;

        var totalGain = eval.Points + RiichiSticks * 1000 + HonbaCount * 300;
        var share = ((eval.Points / 3) + 99) / 100 * 100;
        PlayerScore += totalGain;
        EastScore -= share;
        NorthScore -= share;
        WestScore -= share;
        RiichiSticks = 0;
        HonbaCount++;

        FinishRound($"TSUMO! You Win (+{totalGain:N0})",
            $"{eval.LimitLabel} · {string.Join(" · ", eval.YakuNames)}");
    }

    [RelayCommand]
    public void DeclareRon()
    {
        if (!CanDeclareRon || _pendingRonTile is null || IsRoundOver) return;
        _aiTurnTimer.Stop();

        var hand14 = SouthHandItems.Select(x => x.Tile).Append(_pendingRonTile).ToList();
        var eval = _yakuEvaluator.EvaluateClosedWin(
            hand14, _pendingRonTile, isTsumo: false, IsPlayerRiichi,
            Wind.East, CurrentRoundWind(), _doraKinds);

        if (!eval.IsWinning) return;

        var totalGain = eval.Points + RiichiSticks * 1000 + HonbaCount * 300;
        PlayerScore += totalGain;
        ApplyPenalty(_pendingRonFromSeat, eval.Points);
        RiichiSticks = 0;

        FinishRound($"RON! You Win (+{totalGain:N0})",
            $"{eval.LimitLabel} · {string.Join(" · ", eval.YakuNames)}");
    }

    [RelayCommand]
    public void PassRon()
    {
        if (!CanDeclareRon) return;
        CanDeclareRon = false;
        _pendingRonTile = null;
        _pendingRonFromSeat = -1;
        AdvanceToNextTurn();
    }

    [RelayCommand]
    public void NextRound()
    {
        var maxRounds = ActiveFormat == MatchFormat.EastOnly ? 4 : 8;
        if (_roundNumber >= maxRounds)
        {
            StartNewMatch(ActiveDifficulty, ActiveFormat);
            return;
        }
        _roundNumber++;
        DealFreshRound();
        BoardStateChanged?.Invoke(BoardDirtyFlags.All);
    }

    private void OnAiTurnTick(object? sender, EventArgs e)
    {
        if (IsPaused || IsRoundOver || ActiveSeat == 0 || CanDeclareRon)
        {
            _aiTurnTimer.Stop();
            return;
        }

        if (_wall.Count == 0)
        {
            _aiTurnTimer.Stop();
            HonbaCount++;
            FinishRound("Exhaustive Draw (Ryukyoku)", "Wall exhausted with no winning declaration.");
            return;
        }

        var aiIdx = ActiveSeat - 1;
        var draw = _wall[0];
        _wall.RemoveAt(0);
        WallRemaining = _wall.Count;
        _aiHands[aiIdx].Add(draw);

        // Check AI Tsumo win
        var aiWind = ActiveSeat switch { 1 => Wind.South, 2 => Wind.West, _ => Wind.North };
        var aiEval = _yakuEvaluator.EvaluateClosedWin(
            _aiHands[aiIdx], draw, isTsumo: true, _aiRiichi[aiIdx],
            aiWind, CurrentRoundWind(), _doraKinds);

        if (aiEval.IsWinning)
        {
            _aiTurnTimer.Stop();
            var aiName = GetSeatName(ActiveSeat);
            var totalGain = aiEval.Points + RiichiSticks * 1000;
            AddScore(ActiveSeat, totalGain);
            PlayerScore -= ((aiEval.Points / 3) + 99) / 100 * 100;
            RiichiSticks = 0;
            FinishRound($"{aiName} wins by TSUMO (+{totalGain:N0})",
                $"{aiEval.LimitLabel} · {string.Join(" · ", aiEval.YakuNames)}");
            return;
        }

        var decision = _aiEngine.ChooseDiscard(
            _aiHands[aiIdx],
            _riichiDiscards,
            anyOpponentRiichi: IsPlayerRiichi || RiichiSticks > 0,
            _doraKinds,
            _turnCount,
            ActiveDifficulty
        );

        _aiHands[aiIdx].Remove(decision.DiscardTile);
        bool declaredRiichi = decision.DeclareRiichi && !_aiRiichi[aiIdx];
        if (declaredRiichi)
        {
            _aiRiichi[aiIdx] = true;
            RiichiSticks++;
            ApplyPenalty(ActiveSeat, 1000);
            _riichiDiscards.Add(decision.DiscardTile.Kind);
        }

        GetDiscardRiver(ActiveSeat).Add(new DiscardEntry(decision.DiscardTile, declaredRiichi));
        _turnCount++;

        // Check if South player can call Ron on this discard
        var probeHand = SouthHandItems.Select(x => x.Tile).Append(decision.DiscardTile).ToList();
        var ronEval = _yakuEvaluator.EvaluateClosedWin(
            probeHand, decision.DiscardTile, isTsumo: false, IsPlayerRiichi,
            Wind.East, CurrentRoundWind(), _doraKinds);

        if (ronEval.IsWinning)
        {
            _aiTurnTimer.Stop();
            _pendingRonTile = decision.DiscardTile;
            _pendingRonFromSeat = ActiveSeat;
            CanDeclareRon = true;
            StatusMessage = $"RON available on {decision.DiscardTile.Code} ({ronEval.LimitLabel})!";
            BoardStateChanged?.Invoke(BoardDirtyFlags.All);
            return;
        }

        AdvanceToNextTurn();
    }

    private void AdvanceToNextTurn()
    {
        ActiveSeat = (ActiveSeat + 1) % 4;

        if (ActiveSeat == 0)
        {
            _aiTurnTimer.Stop();
            if (_wall.Count == 0)
            {
                HonbaCount++;
                FinishRound("Exhaustive Draw (Ryukyoku)", "Wall exhausted with no winning declaration.");
                return;
            }
            var playerDraw = _wall[0];
            _wall.RemoveAt(0);
            WallRemaining = _wall.Count;
            _lastDrawnTile = playerDraw;
            SouthHandItems.Add(new HandTileItem(playerDraw, DiscardTileCommand));
            RefreshPlayerHandEvaluation();
            StatusMessage = CanDeclareTsumo
                ? "TSUMO available! Click Tsumo to win or discard a tile."
                : "Your turn — click a tile to discard.";
        }
        else
        {
            StatusMessage = $"{GetSeatName(ActiveSeat)} is thinking…";
            _aiTurnTimer.Start();
        }

        BoardStateChanged?.Invoke(BoardDirtyFlags.All);
    }

    private bool CheckAiRon(TileModel discard, int fromSeat)
    {
        for (int seat = 1; seat <= 3; seat++)
        {
            var aiIdx = seat - 1;
            var probe = _aiHands[aiIdx].Append(discard).ToList();
            var aiWind = seat switch { 1 => Wind.South, 2 => Wind.West, _ => Wind.North };
            var eval = _yakuEvaluator.EvaluateClosedWin(
                probe, discard, isTsumo: false, _aiRiichi[aiIdx],
                aiWind, CurrentRoundWind(), _doraKinds);

            if (eval.IsWinning)
            {
                _aiTurnTimer.Stop();
                var gain = eval.Points + RiichiSticks * 1000;
                AddScore(seat, gain);
                ApplyPenalty(fromSeat, eval.Points);
                RiichiSticks = 0;
                FinishRound($"{GetSeatName(seat)} calls RON! (+{gain:N0})",
                    $"{eval.LimitLabel} · {string.Join(" · ", eval.YakuNames)}");
                return true;
            }
        }
        return false;
    }

    private void FinishRound(string title, string details)
    {
        IsRoundOver = true;
        CanDeclareRiichi = false;
        CanDeclareTsumo = false;
        CanDeclareRon = false;
        RoundSummaryTitle = title;
        RoundSummaryDetails = details;
        StatusMessage = title;
        BoardStateChanged?.Invoke(BoardDirtyFlags.All);
    }

    private void SortSouthHand()
    {
        var sorted = SouthHandItems.OrderBy(x => x.Tile.Kind).ToList();
        SouthHandItems.Clear();
        foreach (var item in sorted) SouthHandItems.Add(item);
        RefreshPlayerHandEvaluation();
    }

    private ObservableCollection<DiscardEntry> GetDiscardRiver(int seat) => seat switch
    {
        0 => SouthDiscards,
        1 => EastDiscards,
        2 => NorthDiscards,
        _ => WestDiscards
    };

    private string GetSeatName(int seat) => seat switch
    {
        0 => "You",
        1 => EastAiName,
        2 => NorthAiName,
        _ => WestAiName
    };

    private void AddScore(int seat, int delta)
    {
        if (seat == 0) PlayerScore += delta;
        else if (seat == 1) EastScore += delta;
        else if (seat == 2) NorthScore += delta;
        else WestScore += delta;
    }

    private void ApplyPenalty(int seat, int amount) => AddScore(seat, -amount);

    [RelayCommand]
    public void TogglePause()
    {
        IsPaused = !IsPaused;
        if (IsPaused) _aiTurnTimer.Stop();
        else if (ActiveSeat != 0 && !IsRoundOver && !CanDeclareRon) _aiTurnTimer.Start();
    }

    public void StopTimers() => _aiTurnTimer.Stop();
}
