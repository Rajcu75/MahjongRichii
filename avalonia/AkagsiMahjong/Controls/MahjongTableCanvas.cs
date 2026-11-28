using System;
using System.Collections.Generic;
using System.Diagnostics;
using Avalonia;
using Avalonia.Controls;
using Avalonia.Media;
using Avalonia.Platform;
using Avalonia.Rendering.SceneGraph;
using Avalonia.Skia;
using Avalonia.Threading;
using SkiaSharp;

namespace AkagsiMahjong.Controls;

[Flags]
public enum BoardDirtyFlags
{
    None = 0,
    CenterCompass = 1 << 0,
    DiscardRivers = 1 << 1,
    SouthHand = 1 << 2,
    Opponents = 1 << 3,
    All = CenterCompass | DiscardRivers | SouthHand | Opponents
}

/// <summary>
/// Hardware-accelerated SkiaSharp Mahjong board control with:
/// 1) Pre-baked SKImage tile cache (zero per-frame PNG decodes)
/// 2) Stopwatch-based frame-rate capper (30 / 60 / 120 / Uncapped FPS)
/// 3) Dirty-flag invalidation so static board states consume ~0% CPU
/// </summary>
public sealed class MahjongTableCanvas : Control
{
    private readonly Dictionary<string, SKImage> _tileAtlasCache = new(StringComparer.Ordinal);
    private readonly Stopwatch _frameClock = Stopwatch.StartNew();
    private readonly DispatcherTimer _pacingTimer;
    private double _lastRenderMs;
    private int _fpsCap = 60;
    private SKColor _feltCenterColor = SKColor.Parse("#146343");
    private SKColor _feltEdgeColor = SKColor.Parse("#0B3D29");
    private SKColor _railAccentColor = SKColor.Parse("#3AE8D5A3");
    private BoardDirtyFlags _dirtyFlags = BoardDirtyFlags.All;

    public MahjongTableCanvas()
    {
        _pacingTimer = new DispatcherTimer(DispatcherPriority.Render)
        {
            Interval = TimeSpan.FromMilliseconds(16.6)
        };
        _pacingTimer.Tick += OnPacingTick;
        _pacingTimer.Start();
    }

    public void SetFpsCap(int fpsCap)
    {
        _fpsCap = fpsCap;
        _pacingTimer.Interval = fpsCap <= 0
            ? TimeSpan.FromMilliseconds(4)
            : TimeSpan.FromMilliseconds(Math.Max(4.0, 1000.0 / fpsCap));
    }

    public void SetThemePalette(string centerHex, string edgeHex, string railHex)
    {
        _feltCenterColor = SKColor.Parse(centerHex);
        _feltEdgeColor = SKColor.Parse(edgeHex);
        _railAccentColor = SKColor.Parse(railHex);
        MarkDirty(BoardDirtyFlags.All);
    }

    public void MarkDirty(BoardDirtyFlags flags)
    {
        _dirtyFlags |= flags;
    }

    private void OnPacingTick(object? sender, EventArgs e)
    {
        if (_dirtyFlags == BoardDirtyFlags.None) return;

        var nowMs = _frameClock.Elapsed.TotalMilliseconds;
        var minInterval = _fpsCap <= 0 ? 0.0 : 1000.0 / _fpsCap;
        if (minInterval > 0 && nowMs - _lastRenderMs < minInterval - 0.5)
            return;

        _lastRenderMs = nowMs;
        InvalidateVisual();
    }

    public SKImage GetOrLoadTileSprite(string tileCode)
    {
        if (_tileAtlasCache.TryGetValue(tileCode, out var cached))
            return cached;

        using var stream = AssetLoader.Open(new Uri($"avares://AkagsiMahjong/Assets/Tiles/{tileCode}.png"));
        using var bitmap = SKBitmap.Decode(stream);
        var image = SKImage.FromBitmap(bitmap);
        _tileAtlasCache[tileCode] = image;
        return image;
    }

    public override void Render(DrawingContext context)
    {
        base.Render(context);
        context.Custom(new MahjongDrawOperation(
            new Rect(Bounds.Size),
            _feltCenterColor,
            _feltEdgeColor,
            _railAccentColor,
            _dirtyFlags));
        _dirtyFlags = BoardDirtyFlags.None;
    }

    private sealed class MahjongDrawOperation : ICustomDrawOperation
    {
        private readonly SKColor _centerColor;
        private readonly SKColor _edgeColor;
        private readonly SKColor _railColor;
        private readonly BoardDirtyFlags _flags;
        public Rect Bounds { get; }

        public MahjongDrawOperation(
            Rect bounds,
            SKColor centerColor,
            SKColor edgeColor,
            SKColor railColor,
            BoardDirtyFlags flags)
        {
            Bounds = bounds;
            _centerColor = centerColor;
            _edgeColor = edgeColor;
            _railColor = railColor;
            _flags = flags;
        }

        public void Dispose() { }
        public bool HitTest(Point p) => Bounds.Contains(p);
        public bool Equals(ICustomDrawOperation? other) => false;

        public void Render(ImmediateDrawingContext context)
        {
            var leaseFeature = context.TryGetFeature<ISkiaSharpApiLeaseFeature>();
            if (leaseFeature is null) return;
            using var lease = leaseFeature.Lease();
            var canvas = lease.SkCanvas;

            var w = (float)Bounds.Width;
            var h = (float)Bounds.Height;
            var radius = Math.Max(w, h) * 0.72f;

            using var shader = SKShader.CreateRadialGradient(
                new SKPoint(w * 0.5f, h * 0.48f),
                Math.Max(1f, radius),
                new[] { _centerColor, _edgeColor },
                SKShaderTileMode.Clamp);

            using var feltPaint = new SKPaint { Shader = shader, IsAntialias = true };
            canvas.DrawRect(SKRect.Create(w, h), feltPaint);

            // Subtle inner tournament parlor table frame
            using var railPaint = new SKPaint
            {
                Color = _railColor,
                Style = SKPaintStyle.Stroke,
                StrokeWidth = 1.5f,
                IsAntialias = true
            };
            canvas.DrawRoundRect(new SKRoundRect(new SKRect(12, 12, w - 12, h - 12), 14, 14), railPaint);
            _ = _flags;
        }
    }
}
