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
    public void Declarations_EveryFormRead_WritesHexRgbAndChannelForEveryColour()
    {
        var colours = ThemeColours.Resolve(BluePalette);
        var everyForm = string.Concat(colours.Select(colour =>
            $"a{{b:var(--t-{colour.Key});c:var(--t-{colour.Key}-rgb);d:var(--t-{colour.Key}-channel)}}"));

        var css = ThemeColours.Declarations(BluePalette, everyForm);

        Assert.StartsWith("  --t-accent: #3366FF;\n  --t-accent-rgb: 51,102,255;\n  --t-accent-channel: 51 102 255;\n", css, StringComparison.Ordinal);
        Assert.All(colours, colour =>
        {
            Assert.Contains($"--t-{colour.Key}: #{ColorMath.ToHexDigits(colour.Value)};", css, StringComparison.Ordinal);
            Assert.Contains($"--t-{colour.Key}-rgb: {colour.Value.R},{colour.Value.G},{colour.Value.B};", css, StringComparison.Ordinal);
            Assert.Contains($"--t-{colour.Key}-channel: {colour.Value.R} {colour.Value.G} {colour.Value.B};", css, StringComparison.Ordinal);
        });
    }

    [Fact]
    public void Declarations_WriteOnlyTheFormsTheCssReads()
    {
        const string read = "a { color: var(--t-accent); background: rgba(var( --t-panel-rgb), .5); --x: var(--t-badge-bg-channel, 0 0 0); }";
        var colours = ThemeColours.Resolve(BluePalette).ToDictionary(colour => colour.Key, colour => colour.Value, StringComparer.Ordinal);
        var panel = colours["panel"];
        var badge = colours["badge-bg"];

        var css = ThemeColours.Declarations(BluePalette, read);

        Assert.Equal(
            $"  --t-accent: #3366FF;\n  --t-panel-rgb: {panel.R},{panel.G},{panel.B};\n  --t-badge-bg-channel: {badge.R} {badge.G} {badge.B};\n",
            css);
    }

    [Theory]
    [InlineData("a { color: rgba(var(--t-accent-rgb), .5); }", "  --t-accent-rgb: 51,102,255;\n")]
    [InlineData("a { color: var(--t-accent-soft); }", "")]
    [InlineData("/* --t-accent */ a { --t-accent-text: red; }", "")]
    public void Declarations_OnlyAWholeNameReadWithVarCounts(string read, string expected) =>
        Assert.Equal(expected, ThemeColours.Declarations(BluePalette, read));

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
