using System.Text.RegularExpressions;
using Jellyfin.Plugin.AmbientDark.Services;
using static Jellyfin.Plugin.AmbientDark.Tests.Helpers.CssRules;

namespace Jellyfin.Plugin.AmbientDark.Tests.Services;

/// <summary>
/// The Light Streak library tiles (theme sections 8 and 9, "-streak") follow the "My Media" light streak design: a
/// dark panel crossed by a band of light, Jellyfin's library icon and the name in white. The design was drawn with
/// the accent <c>#7C5CFF</c>; like the other designs, the CSS names its colours (<see cref="ThemeColours"/>), and
/// with the design's accent they come back as the design's. The panel is the tile base, as dark as the Glow tiles';
/// the design's lighter, tinted top (#171329) and its sheen are left out. The frames, the buttons' size and their
/// icon box are the Glow tiles' (<see cref="LibraryTileDesignTests"/>), instead of the design's fainter frame
/// (#A08CFF at 28%) and its bare button icon.
/// </summary>
public sealed class StreakTileDesignTests
{
    private const string DesignAccent = "#7C5CFF";
    private const string Light = "viewBox='0 0 400 200' preserveAspectRatio='xMaxYMax slice'";
    private const string NameScale = "--ambientdark-name-scale";
    private const string CoverName = "[data-type=\"CollectionFolder\"]{{AMBIENTDARK_NO_OWN_COVER}} .cardImageContainer::after";

    // Jellyfin's icons for movie and show libraries (Material Icons "movie" and "tv"), as on its small buttons.
    private const string MovieIcon = "d='M18 4l2 4h-3l-2-4h-2l2 4h-3l-2-4H8l2 4H7L5 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V4h-4z'";
    private const string ShowIcon = "d='M21 3H3c-1.1 0-2 .89-2 2v12c0 1.1.9 2 2 2h5v2h8v-2h5c1.1 0 1.99-.9 1.99-2L23 5c0-1.11-.9-2-2-2zm0 14H3V5h18v12z'";

    // Every theme colour sits on the accent's exact hue; the design's shades sit a few degrees off it.
    private const int MaxChannelDifference = 12;

    private static readonly string CardCss = EmbeddedResources.ReadText("css.08-library-tiles-streak.css");
    private static readonly string ButtonCss = EmbeddedResources.ReadText("css.09-small-tiles-streak.css");
    private static readonly string TileCss = CardCss + ButtonCss;

    /// <summary>
    /// Colour as written in the CSS, the theme colour it names, and the design's colour for it. Some of the light's
    /// shades have no theme colour this close and use the nearest: the line's near-white peak (#E6DCFF) accent-pale,
    /// the lower sheet's edge (#6D4FE8) the accent, its middle (#4A33B8) accent-muted and the sheets' transparent
    /// ends accent-dark.
    /// </summary>
    private static readonly (string Written, string Name, string Design)[] Colours =
    [
        ("background-color: var(--t-tile-base)", "tile-base", "#0E0B19"),                        // panel
        ("fill='%23{{AMBIENTDARK_HEX_ACCENT_LIGHT}}'", "accent-light", "#A48BFF"),              // card icon
        ("stop-color='%23{{AMBIENTDARK_HEX_ACCENT}}'", ThemeColours.Accent, DesignAccent),      // haze, line start
        ("stop-color='%23{{AMBIENTDARK_HEX_ACCENT_BRIGHT}}'", "accent-bright", "#8A6DFF"),      // main sheet
        ("stroke='%23{{AMBIENTDARK_HEX_ACCENT_BRIGHT}}'", "accent-bright", "#8F74FF"),          // glow of the bright edge
        ("stop-color='%23{{AMBIENTDARK_HEX_ACCENT_LIGHT}}'", "accent-light", "#9F86FF"),        // the line
        ("stop-color='%23{{AMBIENTDARK_HEX_ACCENT_MUTED}}'", "accent-muted", "#5B3FD6"),        // the sheets' middle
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

        AssertClose(design, colour, name);
    }

    // The same light crosses cards and buttons, a little fainter on the buttons, as in the design.
    [Theory]
    [InlineData("css.08-library-tiles-streak.css", ".9")]
    [InlineData("css.09-small-tiles-streak.css", ".75")]
    public void Light_CrossesCardsAndButtons(string section, string opacity)
    {
        var css = EmbeddedResources.ReadText(section);

        Assert.Equal(1, CountOf(css, Light));
        Assert.Contains($"%3Cg opacity='{opacity}'%3E", css, StringComparison.Ordinal);
        Assert.Contains("background-size: 100% 100% !important;", css, StringComparison.Ordinal);
    }

    // A data URI can't refer to anything outside itself; "%" would start an escape in it.
    [Fact]
    public void Light_IsSelfContained()
    {
        var light = TileCss[TileCss.IndexOf(Light, StringComparison.Ordinal)..];
        light = light[..light.IndexOf("\")", StringComparison.Ordinal)];

        Assert.DoesNotMatch("%(?![0-9A-F]{2})", light);
        Assert.DoesNotContain("href=", light, StringComparison.Ordinal);
    }

    // One rule places the icon for both types; a rule per type picks the picture.
    [Theory]
    [InlineData("movies", MovieIcon)]
    [InlineData("tvshows", ShowIcon)]
    public void Icon_IsJellyfinsIconForTheLibraryType(string collectionType, string icon)
    {
        var selector = $"[data-collectiontype=\"{collectionType}\"]{{{{AMBIENTDARK_NO_OWN_COVER}}}} .cardImageContainer::before {{";

        Assert.Matches(Regex.Escape(selector) + @"\s*background-image: url\(""[^""]*" + Regex.Escape(icon), CardCss);
    }

    // Music, books and the rest get the panel and the name, no icon that would not fit them.
    [Fact]
    public void Icon_OnlyForMoviesAndShows()
    {
        Assert.Equal(1, CountOf(CardCss, MovieIcon));
        Assert.Equal(1, CountOf(CardCss, ShowIcon));
        Assert.DoesNotContain("[data-type=\"CollectionFolder\"]{{AMBIENTDARK_NO_OWN_COVER}} .cardImageContainer::before", CardCss, StringComparison.Ordinal);
    }

    // Outfit is the embedded font closest to the design's Plus Jakarta Sans.
    [Fact]
    public void Names_UseTheEmbeddedOutfit()
    {
        Assert.Contains("font-family: 'Outfit', 'Inter', sans-serif;", Rule(CardCss, CoverName), StringComparison.Ordinal);
        Assert.Contains("font-weight: 700;", Rule(CardCss, CoverName), StringComparison.Ordinal);
        Assert.Contains(
            "font-family: 'Outfit', 'Inter', sans-serif !important;",
            Rule(ButtonCss, ".homeLibraryButtonContainer .homeLibraryButton .homeLibraryText"),
            StringComparison.Ordinal);
        Assert.Contains("outfit-normal-latin.woff2", FontCatalog.FileNames);
    }

    // The client script measures each name and sets the scale on its tile (ambient-dark.js, TILE_NAME_FITS).
    [Fact]
    public void Names_ShrinkByTheScaleTheClientScriptSets()
    {
        var script = EmbeddedResources.ReadText("js.ambient-dark.js");

        Assert.Contains($"calc(11.429cqw * var({NameScale}, 1))", Rule(CardCss, CoverName), StringComparison.Ordinal);
        Assert.Contains("['LightStreak', { font: `700 ${TILE_FONT_SIZE_PX}px 'Outfit'`", script, StringComparison.Ordinal);
    }

    private static void AssertClose(string design, Rgb colour, string what)
    {
        var expected = ColorMath.FromHexDigits(design.AsSpan(1));
        var difference = new[] { colour.R - expected.R, colour.G - expected.G, colour.B - expected.B }.Max(Math.Abs);
        Assert.True(difference <= MaxChannelDifference, $"{what} becomes #{ColorMath.ToHexDigits(colour)}, design {design}");
    }
}
