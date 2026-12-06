namespace Jellyfin.Plugin.AmbientDark.Services;

/// <summary>
/// Colours derived from the accent: any shade of it (<see cref="Shade"/>, named in <see cref="ThemeColours"/>)
/// and the text colour on it (<see cref="Ink"/>). Also tints images drawn in greys, such as the logo
/// (<see cref="TintGrey"/>).
/// </summary>
public sealed class AccentPalette
{
    /// <summary>
    /// The grey that stands for the accent in images drawn in greys (the logo). Every other grey becomes the shade
    /// of the accent that is as much lighter or darker.
    /// </summary>
    public const string AccentGreyHex = "#B5B5B5";

    // Greys carry no saturation of their own: their shades take the accent's.
    private const double GreyShadeSaturation = 1;

    // Text on the accent: a near-black in the accent's hue (same scale as ThemeColour), unless white contrasts better.
    private const double InkSaturation = 0.7143;
    private const double InkLightness = -0.9327;

    private const int HexPrefixLength = 1;

    private static readonly Rgb AccentGrey = ParseHex(AccentGreyHex);
    private static readonly Hsl AccentGreyHsl = ColorMath.ToHsl(AccentGrey);
    private static readonly Rgb White = new(ColorMath.MaxChannel, ColorMath.MaxChannel, ColorMath.MaxChannel);

    private readonly Hsl _accentHsl;

    private AccentPalette(Rgb accent)
    {
        Accent = accent;
        _accentHsl = ColorMath.ToHsl(accent);
        var darkInk = Shade(InkSaturation, InkLightness);
        Ink = ColorMath.ContrastRatio(accent, darkInk) >= ColorMath.ContrastRatio(accent, White) ? darkInk : White;
    }

    public Rgb Accent { get; }

    /// <summary>Text colour on the accent: near-black in the accent's hue, or white if the accent is too dark for it.</summary>
    public Rgb Ink { get; }

    /// <returns><c>null</c> if <paramref name="accentHex"/> is not <c>#RRGGBB</c>.</returns>
    public static AccentPalette? Create(string? accentHex) =>
        CssText.IsHexColor(accentHex) ? new AccentPalette(ParseHex(accentHex)) : null;

    /// <summary>Whether <paramref name="colour"/> is a grey (and so follows the accent in images drawn in greys).</summary>
    public static bool IsGrey(Rgb colour) => colour.R == colour.G && colour.G == colour.B;

    /// <summary>
    /// A colour in the accent's hue: the accent's saturation times <paramref name="saturation"/> (at most 1), and a
    /// lightness where -1 is black, 0 the accent's and 1 white (see <see cref="ThemeColour"/>).
    /// </summary>
    public Rgb Shade(double saturation, double lightness)
    {
        var shadeLightness = lightness <= 0
            ? (1 + lightness) * _accentHsl.L
            : _accentHsl.L + (lightness * (1 - _accentHsl.L));
        return ColorMath.ToRgb(new Hsl(_accentHsl.H, Math.Min(1, saturation * _accentHsl.S), shadeLightness));
    }

    /// <summary>
    /// For images drawn in greys (the logo): the accent grey becomes the accent and every other grey the shade of the
    /// accent that is as much lighter or darker, so black and white stay. Other colours stay, and so does everything
    /// while the accent is the accent grey.
    /// </summary>
    public Rgb TintGrey(Rgb colour)
    {
        if (Accent == AccentGrey)
        {
            return colour;
        }

        if (colour == AccentGrey)
        {
            return Accent;
        }

        return IsGrey(colour)
            ? Shade(GreyShadeSaturation, GreyLightnessStep(ColorMath.ToHsl(colour).L))
            : colour;
    }

    /// <summary>Where <paramref name="lightness"/> sits between black (-1), the accent grey (0) and white (1).</summary>
    private static double GreyLightnessStep(double lightness)
    {
        var accentGrey = AccentGreyHsl.L;
        return lightness <= accentGrey ? (lightness / accentGrey) - 1 : (lightness - accentGrey) / (1 - accentGrey);
    }

    private static Rgb ParseHex(string hex) => ColorMath.FromHexDigits(hex.AsSpan(HexPrefixLength));
}
