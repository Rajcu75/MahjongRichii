using System;
using System.Collections.Concurrent;
using System.Globalization;
using Avalonia.Data.Converters;
using Avalonia.Media.Imaging;
using Avalonia.Platform;

namespace AkagsiMahjong.Converters;

/// <summary>
/// Caches decoded Avalonia Bitmaps for all 34 Mahjong tile PNG sprites under
/// avares://AkagsiMahjong/Assets/Tiles/{code}.png so UI bindings never re-decode
/// PNG streams during hand or discard updates.
/// </summary>
public sealed class TileBitmapConverter : IValueConverter
{
    private static readonly ConcurrentDictionary<string, Bitmap?> Cache = new(StringComparer.Ordinal);

    public object? Convert(object? value, Type targetType, object? parameter, CultureInfo culture)
    {
        if (value is not string code || string.IsNullOrWhiteSpace(code))
            return null;

        return Cache.GetOrAdd(code, static tileCode =>
        {
            try
            {
                var uri = new Uri($"avares://AkagsiMahjong/Assets/Tiles/{tileCode}.png");
                using var stream = AssetLoader.Open(uri);
                return new Bitmap(stream);
            }
            catch
            {
                return null;
            }
        });
    }

    public object? ConvertBack(object? value, Type targetType, object? parameter, CultureInfo culture) =>
        throw new NotSupportedException();
}
