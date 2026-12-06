using Jellyfin.Plugin.AmbientDark.Services;

namespace Jellyfin.Plugin.AmbientDark.Tests.Services;

public sealed class ThemeColoursTests
{
    private const string Blue = "#3366FF";

    private static readonly AccentPalette BluePalette = AccentPalette.Create(Blue)!;

    [Fact]
    public void Resolve_StartsWithTheAccentAndItsInk()
    {
        var colours = ThemeColours.Resolve(BluePalette);

        Assert.Equal(new KeyValuePair<string, Rgb>(ThemeColours.Accent, BluePalette.Accent), colours[0]);
        Assert.Equal(new KeyValuePair<string, Rgb>(ThemeColours.AccentInk, BluePalette.Ink), colours[1]);
    }

    [Fact]
    public void Resolve_NamesEveryShadeOnce()
    {
        var names = ThemeColours.Resolve(BluePalette).Select(colour => colour.Key).ToList();

        Assert.Equal(names.Count, names.Distinct(StringComparer.Ordinal).Count());
        Assert.Equal(ThemeColours.Shades.Count + 2, names.Count);
    }

    [Fact]
    public void Shades_AreLightestFirst()
    {
        var lightness = ThemeColours.Shades.Select(shade => shade.Lightness).ToList();

        Assert.Equal(lightness.OrderDescending(), lightness);
    }

    [Fact]
    public void Declarations_WriteHexRgbAndChannelForEveryColour()
    {
        var css = ThemeColours.Declarations(BluePalette);

        Assert.Contains("  --t-accent: #3366FF;  --t-accent-rgb: 51,102,255;  --t-accent-channel: 51 102 255;\n", css, StringComparison.Ordinal);
        Assert.All(ThemeColours.Resolve(BluePalette), colour =>
        {
            Assert.Contains($"--t-{colour.Key}: #{ColorMath.ToHexDigits(colour.Value)};", css, StringComparison.Ordinal);
            Assert.Contains($"--t-{colour.Key}-rgb: {colour.Value.R},{colour.Value.G},{colour.Value.B};", css, StringComparison.Ordinal);
            Assert.Contains($"--t-{colour.Key}-channel: {colour.Value.R} {colour.Value.G} {colour.Value.B};", css, StringComparison.Ordinal);
        });
    }

    [Theory]
    [InlineData("accent", "{{AMBIENTDARK_HEX_ACCENT}}")]
    [InlineData("accent-bright", "{{AMBIENTDARK_HEX_ACCENT_BRIGHT}}")]
    public void HexPlaceholder_IsTheNameInCapitals(string name, string expected) =>
        Assert.Equal(expected, ThemeColours.HexPlaceholder(name));

    [Fact]
    public void FillHexPlaceholders_WritesTheHexDigits()
    {
        var css = ThemeColours.FillHexPlaceholders("fill='%23{{AMBIENTDARK_HEX_ACCENT}}' stroke='%23{{AMBIENTDARK_HEX_ACCENT_INK}}'", BluePalette);

        Assert.Equal($"fill='%233366FF' stroke='%23{ColorMath.ToHexDigits(BluePalette.Ink)}'", css);
    }

    [Fact]
    public void FillHexPlaceholders_UnknownName_StaysForTheTests() =>
        Assert.Equal("{{AMBIENTDARK_HEX_NOPE}}", ThemeColours.FillHexPlaceholders("{{AMBIENTDARK_HEX_NOPE}}", BluePalette));
}
