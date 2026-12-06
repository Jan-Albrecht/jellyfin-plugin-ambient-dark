using Jellyfin.Plugin.AmbientDark.Services;

namespace Jellyfin.Plugin.AmbientDark.Tests.Services;

public sealed class AccentPaletteTests
{
    private const string Blue = "#3366FF";
    private const double HueTolerance = 3;  // shades are rounded to whole channels
    private const double SaturationTolerance = 0.01;
    private const double DarkLightness = 0.2;
    private const int ChannelTolerance = 1;
    private const double NearBlackLuminance = 0.01;
    private const double Lighter = 0.5;
    private const double Darker = -0.5;

    private static readonly Rgb Black = new(0, 0, 0);
    private static readonly Rgb White = new(255, 255, 255);

    [Theory]
    [InlineData("red")]
    [InlineData("#12345")]
    [InlineData("#A56AFF;}body{")]
    [InlineData(null)]
    public void Create_Invalid_ReturnsNull(string? accent) =>
        Assert.Null(AccentPalette.Create(accent));

    [Theory]
    [InlineData("#A56AFF")]
    [InlineData("#a56aff")]
    [InlineData(Blue)]
    [InlineData("#000000")]
    public void Create_AnyHexColour_KeepsItAsTheAccent(string accent) =>
        Assert.Equal(ColorMath.FromHexDigits(accent.AsSpan(1)), Palette(accent).Accent);

    [Theory]
    [InlineData(Blue)]
    [InlineData("#E91E63")]
    [InlineData("#FFEB3B")]
    public void Shade_NoStep_IsTheAccent(string accent)
    {
        var palette = Palette(accent);

        AssertClose(palette.Accent, palette.Shade(1, 0));
    }

    [Fact]
    public void Shade_FullSteps_AreBlackAndWhite()
    {
        var palette = Palette(Blue);

        Assert.Equal(Black, palette.Shade(1, -1));
        Assert.Equal(White, palette.Shade(1, 1));
    }

    [Theory]
    [InlineData(1, 0.5)]
    [InlineData(0.75, -0.2)]
    [InlineData(0.55, -0.79)]
    public void Shade_TakesTheAccentHue(double saturation, double lightness)
    {
        var accentHue = ColorMath.ToHsl(Palette(Blue).Accent).H;

        var shade = ColorMath.ToHsl(Palette(Blue).Shade(saturation, lightness));

        Assert.Equal(accentHue, shade.H, HueTolerance);
    }

    [Fact]
    public void Shade_StepsLighterOrDarkerThanTheAccent()
    {
        var palette = Palette(Blue);
        var accent = ColorMath.ToHsl(palette.Accent).L;

        Assert.True(ColorMath.ToHsl(palette.Shade(1, Lighter)).L > accent);
        Assert.True(ColorMath.ToHsl(palette.Shade(1, Darker)).L < accent);
        Assert.True(ColorMath.ToHsl(palette.Shade(1, -0.9)).L < DarkLightness);
    }

    [Fact]
    public void Shade_SaturationIsCappedAtOne()
    {
        var palette = Palette("#B36B6B"); // about 33% saturated

        Assert.Equal(1, ColorMath.ToHsl(palette.Shade(5, 0)).S, SaturationTolerance);
    }

    [Fact]
    public void Shade_GreyAccent_StaysGrey()
    {
        var shade = Palette("#808080").Shade(1, Lighter);

        Assert.Equal(shade.R, shade.G);
        Assert.Equal(shade.G, shade.B);
    }

    [Theory]
    [InlineData("#FFD000")]
    [InlineData("#7B7BFF")]
    [InlineData("#00E5FF")]
    [InlineData("#8080FF")]
    public void Ink_BrightAccent_IsNearBlack(string accent) =>
        Assert.True(ColorMath.RelativeLuminance(Palette(accent).Ink) < NearBlackLuminance);

    [Theory]
    [InlineData("#1A237E")]
    [InlineData("#8B0000")]
    [InlineData("#000000")]
    public void Ink_DarkAccent_BecomesWhite(string accent) =>
        Assert.Equal(White, Palette(accent).Ink);

    [Theory]
    [InlineData("#FFD000")]
    [InlineData("#1A237E")]
    [InlineData("#808080")]
    public void Ink_ContrastsAtLeastAsWellAsWhite(string accent)
    {
        var palette = Palette(accent);

        Assert.True(ColorMath.ContrastRatio(palette.Accent, palette.Ink) >= ColorMath.ContrastRatio(palette.Accent, White));
    }

    [Fact]
    public void TintGrey_AccentGrey_BecomesExactlyTheAccent() =>
        Assert.Equal(Palette(Blue).Accent, Palette(Blue).TintGrey(AccentGrey()));

    [Theory]
    [InlineData("0F1012")]
    [InlineData("F4F4F5")]
    [InlineData("FF8A80")]
    [InlineData("A56AFF")]
    public void TintGrey_OtherColours_StayUnchanged(string hex)
    {
        var colour = ColorMath.FromHexDigits(hex);

        Assert.Equal(colour, Palette(Blue).TintGrey(colour));
    }

    [Theory]
    [InlineData("FFFFFF")]
    [InlineData("000000")]
    public void TintGrey_BlackAndWhite_Stay(string hex)
    {
        var colour = ColorMath.FromHexDigits(hex);

        Assert.Equal(colour, Palette(Blue).TintGrey(colour));
    }

    [Theory]
    [InlineData("D0D0D0")]
    [InlineData("F4F4F4")]
    [InlineData("404040")]
    [InlineData("181818")]
    public void TintGrey_Greys_TakeTheAccentHueAndSaturation(string hex)
    {
        var accent = ColorMath.ToHsl(Palette(Blue).Accent);

        var mapped = ColorMath.ToHsl(Palette(Blue).TintGrey(ColorMath.FromHexDigits(hex)));

        Assert.Equal(accent.H, mapped.H, HueTolerance);
        Assert.Equal(accent.S, mapped.S, SaturationTolerance);
    }

    [Fact]
    public void TintGrey_KeepsGreysLighterOrDarkerThanTheAccent()
    {
        var palette = Palette(Blue);
        var accent = ColorMath.ToHsl(palette.Accent).L;

        Assert.True(ColorMath.ToHsl(palette.TintGrey(ColorMath.FromHexDigits("F4F4F4"))).L > accent);
        Assert.True(ColorMath.ToHsl(palette.TintGrey(ColorMath.FromHexDigits("5E5E5E"))).L < accent);
    }

    [Fact]
    public void TintGrey_AccentGreyAsAccent_ChangesNothing()
    {
        var shade = ColorMath.FromHexDigits("5E5E5E");

        Assert.Equal(shade, Palette(AccentPalette.AccentGreyHex).TintGrey(shade));
    }

    [Theory]
    [InlineData("B5B5B5", true)]
    [InlineData("101010", true)]
    [InlineData("FFFFFF", true)]
    [InlineData("0F1012", false)]
    [InlineData("A56AFF", false)]
    [InlineData("8080FF", false)]
    public void IsGrey_IsTrueForGreysOnly(string hex, bool expected) =>
        Assert.Equal(expected, AccentPalette.IsGrey(ColorMath.FromHexDigits(hex)));

    private static Rgb AccentGrey() => ColorMath.FromHexDigits(AccentPalette.AccentGreyHex.AsSpan(1));

    private static void AssertClose(Rgb expected, Rgb actual)
    {
        Assert.InRange(actual.R, expected.R - ChannelTolerance, expected.R + ChannelTolerance);
        Assert.InRange(actual.G, expected.G - ChannelTolerance, expected.G + ChannelTolerance);
        Assert.InRange(actual.B, expected.B - ChannelTolerance, expected.B + ChannelTolerance);
    }

    private static AccentPalette Palette(string accent) =>
        AccentPalette.Create(accent) ?? throw new InvalidOperationException("Expected a palette for " + accent);
}
