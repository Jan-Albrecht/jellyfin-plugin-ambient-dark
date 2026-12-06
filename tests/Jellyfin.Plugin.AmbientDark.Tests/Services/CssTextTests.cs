using Jellyfin.Plugin.AmbientDark.Services;

namespace Jellyfin.Plugin.AmbientDark.Tests.Services;

public sealed class CssTextTests
{
    private static readonly Rgb Blue = new(0, 0, 255);

    [Fact]
    public void ExcludeCards_NoItems_IsEmpty() => Assert.Equal(string.Empty, CssText.ExcludeCards([]));

    [Fact]
    public void ExcludeCards_ChainsOneNotPerItem_InJellyfinsIdFormat() =>
        Assert.Equal(
            ":not([data-id=\"f0e1d2c3b4a5469788796a5b4c3d2e1f\"]):not([data-id=\"00000000000000000000000000000001\"])",
            CssText.ExcludeCards([Guid.Parse("F0E1D2C3-B4A5-4697-8879-6A5B4C3D2E1F"), Guid.Parse("00000000-0000-0000-0000-000000000001")]));

    [Theory]
    [InlineData("#A56AFF", true)]
    [InlineData("#a1b2c3", true)]
    [InlineData("A56AFF", false)]
    [InlineData("#B8FF3", false)]
    [InlineData("#A56AFF;}body{", false)]
    [InlineData(null, false)]
    public void IsHexColor_AcceptsOnlySixDigitHex(string? value, bool expected) =>
        Assert.Equal(expected, CssText.IsHexColor(value));

    [Fact]
    public void ReplaceHexColours_PassesEveryColourThroughTheMap() =>
        Assert.Equal("a{color:#0000FF;fill:#0000FF}", CssText.ReplaceHexColours("a{color:#a56aff;fill:#A56AFF}", _ => Blue));

    [Fact]
    public void ReplaceHexColours_KeptColours_StayByteForByte() =>
        Assert.Equal("a{color:#a56aff}", CssText.ReplaceHexColours("a{color:#a56aff}", colour => colour));

    [Theory]
    [InlineData("#A56AFF123")]
    [InlineData("url(#glow)")]
    [InlineData("#B8F")]
    public void ReplaceHexColours_NoSixDigitColour_StaysUnchanged(string text) =>
        Assert.Equal(text, CssText.ReplaceHexColours(text, _ => Blue));

    [Fact]
    public void ReplaceHexColours_HexWithAlpha_IsNotASixDigitColour() =>
        Assert.Equal("#A56AFF80", CssText.ReplaceHexColours("#A56AFF80", _ => Blue));

    [Theory]
    [InlineData("Ambient", "Ambient")]
    [InlineData("Say \"hi\"", "Say \\\"hi\\\"")]
    [InlineData(@"back\slash", @"back\\slash")]
    [InlineData("line\nbreak", "line\\A break")]
    [InlineData(null, "")]
    public void EscapeString_EscapesQuotesBackslashesAndControls(string? value, string expected) =>
        Assert.Equal(expected, CssText.EscapeString(value));
}
