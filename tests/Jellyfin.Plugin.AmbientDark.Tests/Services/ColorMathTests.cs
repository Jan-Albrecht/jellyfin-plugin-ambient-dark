using Jellyfin.Plugin.AmbientDark.Services;

namespace Jellyfin.Plugin.AmbientDark.Tests.Services;

public sealed class ColorMathTests
{
    private const double Tolerance = 0.01;
    private const double HueTolerance = 0.5;
    private const double BlackOnWhite = 21;

    private static readonly Rgb Black = new(0, 0, 0);
    private static readonly Rgb White = new(255, 255, 255);

    [Fact]
    public void HexDigits_RoundTrip()
    {
        var colour = ColorMath.FromHexDigits("a56aff");

        Assert.Equal(new Rgb(165, 106, 255), colour);
        Assert.Equal("A56AFF", ColorMath.ToHexDigits(colour));
    }

    [Theory]
    [InlineData("FF0000", 0, 1, 0.5)]
    [InlineData("00FF00", 120, 1, 0.5)]
    [InlineData("0000FF", 240, 1, 0.5)]
    [InlineData("FF00FF", 300, 1, 0.5)]
    [InlineData("A56AFF", 263.76, 1, 0.708)]
    [InlineData("808080", 0, 0, 0.502)]
    public void ToHsl_KnownColours(string hex, double hue, double saturation, double lightness)
    {
        var hsl = ColorMath.ToHsl(ColorMath.FromHexDigits(hex));

        Assert.Equal(hue, hsl.H, HueTolerance);
        Assert.Equal(saturation, hsl.S, Tolerance);
        Assert.Equal(lightness, hsl.L, Tolerance);
    }

    [Theory]
    [InlineData("A56AFF")]
    [InlineData("102416")]
    [InlineData("111203")]
    [InlineData("7B7BFF")]
    [InlineData("FF8A80")]
    [InlineData("17181B")]
    [InlineData("000000")]
    [InlineData("FFFFFF")]
    public void ToRgb_InvertsToHsl(string hex)
    {
        var colour = ColorMath.FromHexDigits(hex);

        Assert.Equal(colour, ColorMath.ToRgb(ColorMath.ToHsl(colour)));
    }

    [Fact]
    public void RelativeLuminance_BlackAndWhite()
    {
        Assert.Equal(0, ColorMath.RelativeLuminance(Black), Tolerance);
        Assert.Equal(1, ColorMath.RelativeLuminance(White), Tolerance);
    }

    [Fact]
    public void ContrastRatio_IsSymmetricAndBounded()
    {
        Assert.Equal(BlackOnWhite, ColorMath.ContrastRatio(Black, White), Tolerance);
        Assert.Equal(BlackOnWhite, ColorMath.ContrastRatio(White, Black), Tolerance);
        Assert.Equal(1, ColorMath.ContrastRatio(White, White), Tolerance);
    }
}
