using System.Globalization;
using System.Text;

namespace Jellyfin.Plugin.AmbientDark.Services;

/// <summary>
/// A theme colour derived from the accent: the accent's hue, its saturation scaled and its lightness moved.
/// </summary>
/// <param name="Name">CSS name without the <c>--t-</c> prefix.</param>
/// <param name="Saturation">Factor on the accent's saturation; the result is capped at 1.</param>
/// <param name="Lightness">-1 is black, 0 the accent's lightness, 1 white; values in between move linearly.</param>
public sealed record ThemeColour(string Name, double Saturation, double Lightness);

/// <summary>
/// The theme's accent colours. The sections use them only by name, as custom properties written at the top
/// of the theme: <c>--t-NAME</c> (<c>#RRGGBB</c>), <c>--t-NAME-rgb</c> (<c>R,G,B</c>, for
/// <c>rgba(var(--t-NAME-rgb), .5)</c>) and <c>--t-NAME-channel</c> (<c>R G B</c>, for Jellyfin's <c>…Channel</c>
/// variables). Inside data URIs, where custom properties don't work, <c>{{AMBIENTDARK_HEX_NAME}}</c> becomes the six hex digits.
/// </summary>
public static class ThemeColours
{
    public const string Accent = "accent";

    /// <summary>Text and icons on the accent: see <see cref="AccentPalette.Ink"/>.</summary>
    public const string AccentInk = "accent-ink";

    private const string HexPlaceholderStart = "{{AMBIENTDARK_HEX_";
    private const string HexPlaceholderEnd = "}}";

    /// <summary>Every colour besides the accent and the text on it, lightest first.</summary>
    public static IReadOnlyList<ThemeColour> Shades { get; } =
    [
        new("accent-pale", 1, 0.5758),          // small tiles: library icon
        new("accent-light", 1, 0.2222),         // tile frames, hovered frames
        new("accent-bright", 1, 0.0859),        // highlights; Jellyfin's light primary
        new("accent-dark", 0.749, -0.2083),     // Jellyfin's dark primary
        new("accent-muted", 0.6667, -0.2308),   // ambient glow, lower right
        new("selected-bg", 0.5455, -0.7885),    // chosen line in the track lists
        new("field-hover", 0.1786, -0.8205),    // hovered track list
        new("tile-base", 0.3529, -0.891),       // library tiles
        new("ambient-mid", 0.1333, -0.9038),    // ambient background, middle
        new("panel", 0.1034, -0.9071),          // glass menus and dialogs
        new("ambient-low", 0.2593, -0.9135),    // ambient background, bottom
        new("badge-bg", 0.1429, -0.9327),       // card badges
    ];

    /// <summary>Every colour for <paramref name="palette"/>: the accent, the text on it and the shades.</summary>
    public static IReadOnlyList<KeyValuePair<string, Rgb>> Resolve(AccentPalette palette) =>
    [
        new(Accent, palette.Accent),
        new(AccentInk, palette.Ink),
        .. Shades.Select(shade => new KeyValuePair<string, Rgb>(shade.Name, palette.Shade(shade.Saturation, shade.Lightness))),
    ];

    /// <summary>The custom property declarations for <paramref name="palette"/>, one colour per line.</summary>
    public static string Declarations(AccentPalette palette)
    {
        var builder = new StringBuilder();
        foreach (var (name, colour) in Resolve(palette))
        {
            builder.Append(CultureInfo.InvariantCulture, $"  --t-{name}: #{ColorMath.ToHexDigits(colour)};")
                .Append(CultureInfo.InvariantCulture, $"  --t-{name}-rgb: {colour.R},{colour.G},{colour.B};")
                .Append(CultureInfo.InvariantCulture, $"  --t-{name}-channel: {colour.R} {colour.G} {colour.B};\n");
        }

        return builder.ToString();
    }

    /// <summary>Replaces every <c>{{AMBIENTDARK_HEX_NAME}}</c> (name in capitals, <c>_</c> for <c>-</c>) with six hex digits.</summary>
    public static string FillHexPlaceholders(string css, AccentPalette palette)
    {
        foreach (var (name, colour) in Resolve(palette))
        {
            css = css.Replace(HexPlaceholder(name), ColorMath.ToHexDigits(colour), StringComparison.Ordinal);
        }

        return css;
    }

    public static string HexPlaceholder(string name) =>
        HexPlaceholderStart + name.Replace('-', '_').ToUpperInvariant() + HexPlaceholderEnd;
}
