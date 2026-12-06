using System.Text.RegularExpressions;
using Jellyfin.Plugin.AmbientDark.Services;

namespace Jellyfin.Plugin.AmbientDark.Tests.Services;

/// <summary>
/// The library tiles (theme sections 8 and 9) follow the "Glow" card design, which was drawn with the
/// accent <c>#8B2CFF</c>. The CSS uses the design's colours by name (<see cref="ThemeColours"/>), so they
/// follow any accent; with the design's accent they must come back as the design's colours.
/// </summary>
public sealed class LibraryTileDesignTests
{
    private const string DesignAccent = "#8B2CFF";

    // Every theme colour sits on the accent's exact hue; the design's shades sit a few degrees off it.
    private const int MaxChannelDifference = 12;

    private static readonly string TileCss =
        EmbeddedResources.ReadText("css.08-library-tiles.css") + EmbeddedResources.ReadText("css.09-small-tiles.css");

    /// <summary>Colour as written in the CSS, the theme colour it names, and the design's colour for it.</summary>
    private static readonly (string Written, string Name, string Design)[] Colours =
    [
        ("var(--t-tile-base)", "tile-base", "#0E0B16"),                         // card base
        ("rgba(var(--t-accent-light-rgb),.45)", "accent-light", "#9B5CFF"),     // frame
        ("var(--t-accent-pale)", "accent-pale", "#C9A6FF"),                     // small tiles: library icon
        ("rgba(var(--t-accent-rgb),.44)", ThemeColours.Accent, DesignAccent),   // big tiles: glow
        ("rgba(var(--t-accent-rgb),.33)", ThemeColours.Accent, DesignAccent),   // small tiles: glow
        ("background: var(--t-accent);", ThemeColours.Accent, DesignAccent),    // big tiles: bar above the name
    ];

    public static TheoryData<string, string> DesignColours
    {
        get
        {
            var data = new TheoryData<string, string>();
            foreach (var (_, name, design) in Colours)
            {
                data.Add(name, design);
            }

            return data;
        }
    }

    [Fact]
    public void TileSections_UseEveryDesignColour() =>
        Assert.All(Colours, colour => Assert.Contains(colour.Written, TileCss, StringComparison.Ordinal));

    [Theory]
    [MemberData(nameof(DesignColours))]
    public void DesignAccent_TurnsTheColourIntoTheDesignColour(string name, string design)
    {
        var palette = AccentPalette.Create(DesignAccent)!;
        var colour = ThemeColours.Resolve(palette).Single(entry => entry.Key == name).Value;
        var expected = ColorMath.FromHexDigits(design.AsSpan(1));

        var difference = new[] { colour.R - expected.R, colour.G - expected.G, colour.B - expected.B }.Max(Math.Abs);
        Assert.True(difference <= MaxChannelDifference, $"{name} becomes #{ColorMath.ToHexDigits(colour)}, design {design}");
    }

    [Fact]
    public void TileNames_UseTheEmbeddedOutfit()
    {
        Assert.Equal(2, CountOf(TileCss, "font-family: 'Outfit', 'Inter', sans-serif"));
        Assert.Contains("outfit-normal-latin.woff2", FontCatalog.FileNames);
        Assert.Contains("outfit-normal-latin-ext.woff2", FontCatalog.FileNames);
    }

    // Jellyfin's card.scss clips .cardImageContainer backgrounds to the content box (!important); without the
    // reset, the cover's padding shows Jellyfin's grey card padder as a band inside the frame.
    [Fact]
    public void Cover_PaintsUnderItsPadding() =>
        Assert.Contains("background-clip: border-box !important;", TileCss, StringComparison.Ordinal);

    // The cover shows the name, so Jellyfin's label goes, but only there: tiles with their own picture keep it.
    [Fact]
    public void NameLabel_IsHiddenOnlyUnderTheCover() =>
        Assert.Contains(
            "{{AMBIENTDARK_NO_OWN_COVER}} .cardFooter > .cardText { display: none !important; }", TileCss, StringComparison.Ordinal);

    // Section 3 darkens the hover overlay towards the bottom, where the cover's name sits.
    [Fact]
    public void HoverOverlay_LeavesTheCoverUndimmed() =>
        Assert.Contains(
            "{{AMBIENTDARK_NO_OWN_COVER}} .cardOverlayContainer { background: none !important; }", TileCss, StringComparison.Ordinal);

    private static int CountOf(string text, string value) => Regex.Count(text, Regex.Escape(value));
}
