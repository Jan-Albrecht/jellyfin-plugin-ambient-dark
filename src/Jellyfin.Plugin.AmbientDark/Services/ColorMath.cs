using System.Globalization;

namespace Jellyfin.Plugin.AmbientDark.Services;

/// <summary>An sRGB colour with channels from 0 to 255.</summary>
public readonly record struct Rgb(int R, int G, int B);

/// <summary>A colour as hue (0–360 degrees), saturation and lightness (0–1).</summary>
public readonly record struct Hsl(double H, double S, double L);

/// <summary>
/// Colour conversions (hex, HSL) and WCAG 2 contrast, used to recolour the theme for a new accent.
/// </summary>
public static class ColorMath
{
    public const int MaxChannel = 255;

    private const int HexDigitsPerChannel = 2;
    private const int RedOffset = 0;
    private const int GreenOffset = RedOffset + HexDigitsPerChannel;
    private const int BlueOffset = GreenOffset + HexDigitsPerChannel;

    // RGB -> HSL: the hue circle is split into six 60-degree sextants
    private const double FullCircle = 360;
    private const double DegreesPerSextant = 60;
    private const double GreenSextantOffset = 2;
    private const double BlueSextantOffset = 4;
    private const double Half = 0.5;

    // HSL -> RGB (CSS Color 4 algorithm): the hue circle in twelve 30-degree steps
    private const double DegreesPerStep = 30;
    private const double StepsPerCircle = 12;
    private const double RedStep = 0;
    private const double GreenStep = 8;
    private const double BlueStep = 4;
    private const double RampStart = 3;
    private const double RampEnd = 9;

    // WCAG 2 relative luminance and contrast ratio
    private const double LinearThreshold = 0.04045;
    private const double LinearDivisor = 12.92;
    private const double GammaOffset = 0.055;
    private const double GammaScale = 1.055;
    private const double GammaExponent = 2.4;
    private const double RedWeight = 0.2126;
    private const double GreenWeight = 0.7152;
    private const double BlueWeight = 0.0722;
    private const double ContrastFlare = 0.05;

    /// <param name="digits">Exactly six hex digits without <c>#</c>, e.g. <c>8080FF</c>.</param>
    public static Rgb FromHexDigits(ReadOnlySpan<char> digits) =>
        new(ParseChannel(digits, RedOffset), ParseChannel(digits, GreenOffset), ParseChannel(digits, BlueOffset));

    /// <returns>Six upper-case hex digits without <c>#</c>.</returns>
    public static string ToHexDigits(Rgb colour) =>
        string.Create(CultureInfo.InvariantCulture, $"{colour.R:X2}{colour.G:X2}{colour.B:X2}");

    public static Hsl ToHsl(Rgb colour)
    {
        var red = (double)colour.R / MaxChannel;
        var green = (double)colour.G / MaxChannel;
        var blue = (double)colour.B / MaxChannel;
        var max = Math.Max(red, Math.Max(green, blue));
        var min = Math.Min(red, Math.Min(green, blue));
        var lightness = (max + min) * Half;
        var delta = max - min;
        if (delta <= 0)
        {
            return new Hsl(0, 0, lightness);
        }

        double sextant;
        if (max == red)
        {
            sextant = (green - blue) / delta;
        }
        else if (max == green)
        {
            sextant = ((blue - red) / delta) + GreenSextantOffset;
        }
        else
        {
            sextant = ((red - green) / delta) + BlueSextantOffset;
        }

        var hue = ((sextant * DegreesPerSextant) + FullCircle) % FullCircle;
        var saturation = delta / (1 - Math.Abs(max + min - 1));
        return new Hsl(hue, Math.Min(1, saturation), lightness);
    }

    public static Rgb ToRgb(Hsl colour) =>
        new(ToChannel(colour, RedStep), ToChannel(colour, GreenStep), ToChannel(colour, BlueStep));

    public static double RelativeLuminance(Rgb colour) =>
        (RedWeight * Linearize(colour.R)) + (GreenWeight * Linearize(colour.G)) + (BlueWeight * Linearize(colour.B));

    /// <returns>WCAG contrast ratio, from 1 (same colour) to 21 (black on white).</returns>
    public static double ContrastRatio(Rgb first, Rgb second)
    {
        var firstLight = RelativeLuminance(first) + ContrastFlare;
        var secondLight = RelativeLuminance(second) + ContrastFlare;
        return Math.Max(firstLight, secondLight) / Math.Min(firstLight, secondLight);
    }

    private static int ParseChannel(ReadOnlySpan<char> digits, int offset) =>
        int.Parse(digits.Slice(offset, HexDigitsPerChannel), NumberStyles.HexNumber, CultureInfo.InvariantCulture);

    private static int ToChannel(Hsl colour, double step)
    {
        var position = (step + (colour.H / DegreesPerStep)) % StepsPerCircle;
        var amplitude = colour.S * Math.Min(colour.L, 1 - colour.L);
        var ramp = Math.Clamp(Math.Min(position - RampStart, RampEnd - position), -1, 1);
        var value = colour.L - (amplitude * ramp);
        return (int)Math.Round(Math.Clamp(value, 0, 1) * MaxChannel, MidpointRounding.AwayFromZero);
    }

    private static double Linearize(int channel)
    {
        var value = (double)channel / MaxChannel;
        return value <= LinearThreshold
            ? value / LinearDivisor
            : Math.Pow((value + GammaOffset) / GammaScale, GammaExponent);
    }
}
