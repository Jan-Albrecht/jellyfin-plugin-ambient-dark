using Jellyfin.Plugin.AmbientDark.Services;
using static Jellyfin.Plugin.AmbientDark.Tests.Helpers.CssRules;

namespace Jellyfin.Plugin.AmbientDark.Tests.Services;

/// <summary>
/// The Cinema library tiles (theme sections 8 and 9, "-cinema") follow the "My Media" cinema card design: the name in
/// big capitals over a clapperboard (movies) or a TV set (shows), and slim buttons with Jellyfin's library icon and a
/// chevron. The design was drawn with the accent <c>#7A60F2</c>; like the Glow tiles, the CSS names its colours
/// (<see cref="ThemeColours"/>), and with the design's accent they come back as the design's. The frames, the
/// buttons' size and their icon box are the Glow tiles' (<see cref="LibraryTileDesignTests"/>).
/// </summary>
public sealed class CinemaTileDesignTests
{
    private const string DesignAccent = "#7A60F2";
    private const string MovieArtwork = "viewBox='0 0 230 210'";
    private const string ShowArtwork = "viewBox='0 0 220 200'";
    private const string NameScale = "--ambientdark-name-scale";

    // Every theme colour sits on the accent's exact hue; the design's shades sit a few degrees off it.
    private const int MaxChannelDifference = 12;

    private static readonly string CardCss = EmbeddedResources.ReadText("css.08-library-tiles-cinema.css");
    private static readonly string ButtonCss = EmbeddedResources.ReadText("css.09-small-tiles-cinema.css");
    private static readonly string TileCss = CardCss + ButtonCss;

    /// <summary>
    /// Colour as written in the CSS, the theme colour it names, and the design's colour for it. The design's lavender
    /// icon (#B9A8FF) and the artwork's middle stop (#4A38A8) have no theme colour this close; they use the nearest,
    /// accent-pale and accent-dark.
    /// </summary>
    private static readonly (string Written, string Name, string Design)[] Colours =
    [
        ("background-color: var(--t-tile-base)", "tile-base", "#0F0C1C"),                // card and button base
        ("rgba(var(--t-accent-rgb),.42)", ThemeColours.Accent, "#7054F0"),              // card glow
        ("rgba(var(--t-accent-rgb),.2)", ThemeColours.Accent, DesignAccent),            // icon box
        ("stop-color='%23{{AMBIENTDARK_HEX_ACCENT}}'", ThemeColours.Accent, DesignAccent), // artwork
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

    [Theory]
    [InlineData("movies", MovieArtwork)]
    [InlineData("tvshows", ShowArtwork)]
    public void Artwork_FollowsTheLibraryType(string collectionType, string artwork)
    {
        var rule = Rule(CardCss, $"[data-collectiontype=\"{collectionType}\"]{{{{AMBIENTDARK_NO_OWN_COVER}}}} .cardImageContainer::before");

        Assert.Contains(artwork, rule, StringComparison.Ordinal);
        Assert.Contains("%23{{AMBIENTDARK_HEX_ACCENT}}", rule, StringComparison.Ordinal);
        Assert.Contains("%23{{AMBIENTDARK_HEX_TILE_BASE}}", rule, StringComparison.Ordinal);
    }

    // Music, books and the rest get the name and the glow, no artwork that would not fit them.
    [Fact]
    public void Artwork_OnlyForMoviesAndShows()
    {
        Assert.Equal(1, CountOf(CardCss, MovieArtwork));
        Assert.Equal(1, CountOf(CardCss, ShowArtwork));
        Assert.DoesNotContain("[data-type=\"CollectionFolder\"]{{AMBIENTDARK_NO_OWN_COVER}} .cardImageContainer::before", CardCss, StringComparison.Ordinal);
    }

    // The design's condensed capitals become Outfit capitals, the font of every tile design.
    [Fact]
    public void Names_UseTheEmbeddedOutfitInCapitals()
    {
        var rule = Rule(CardCss, "[data-type=\"CollectionFolder\"]{{AMBIENTDARK_NO_OWN_COVER}} .cardImageContainer::after");

        Assert.Contains("font-family: 'Outfit', 'Inter', sans-serif;", rule, StringComparison.Ordinal);
        Assert.Contains("font-weight: 700;", rule, StringComparison.Ordinal);
        Assert.Contains("text-transform: uppercase;", rule, StringComparison.Ordinal);
        Assert.Contains("outfit-normal-latin.woff2", FontCatalog.FileNames);
    }

    // The client script measures each name and sets the scale on its tile (ambient-dark.js, fitTileName).
    [Fact]
    public void Names_ShrinkByTheScaleTheClientScriptSets()
    {
        Assert.Contains($"calc(17cqw * var({NameScale}, 1))", CardCss, StringComparison.Ordinal);
        Assert.Contains($"'{NameScale}'", EmbeddedResources.ReadText("js.ambient-dark.js"), StringComparison.Ordinal);
    }

    // The gradient only fills the letters where the browser can clip a background to text; elsewhere they stay white.
    [Fact]
    public void Names_StayWhiteWithoutTextClipping()
    {
        var rule = Rule(CardCss, "[data-type=\"CollectionFolder\"]{{AMBIENTDARK_NO_OWN_COVER}} .cardImageContainer::after");

        Assert.Contains("color: #FFFFFF;", rule, StringComparison.Ordinal);
        Assert.Contains("-webkit-background-clip: text;", rule, StringComparison.Ordinal);
        Assert.Contains("-webkit-text-fill-color: transparent;", rule, StringComparison.Ordinal);
        Assert.DoesNotMatch(@"(?<![\w-])color:\s*transparent", rule);
    }

    [Fact]
    public void Buttons_EndWithAChevronInTheAccent()
    {
        var rule = Rule(ButtonCss, ".homeLibraryButtonContainer .homeLibraryButton::after");

        Assert.Contains("d='M9 5l7 7-7 7'", rule, StringComparison.Ordinal);
        Assert.Contains("stroke='%23{{AMBIENTDARK_HEX_ACCENT_PALE}}'", rule, StringComparison.Ordinal);
    }
}
