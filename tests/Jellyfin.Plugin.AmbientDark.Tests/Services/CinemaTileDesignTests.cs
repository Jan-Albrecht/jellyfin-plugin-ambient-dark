using Jellyfin.Plugin.AmbientDark.Services;
using static Jellyfin.Plugin.AmbientDark.Tests.Helpers.CssRules;

namespace Jellyfin.Plugin.AmbientDark.Tests.Services;

/// <summary>
/// The Cinema library tiles (theme sections 8 and 9, "-cinema") follow the "My Media" cinema card design: the name in
/// big capitals over a drawing for the library type (the design's clapperboard for movies and TV set for shows, and
/// drawings in their style for the other types and for channels), and slim buttons with Jellyfin's library icon and a
/// chevron. The design was drawn with the accent <c>#7A60F2</c>; like the Glow tiles, the CSS names its colours
/// (<see cref="ThemeColours"/>), and with the design's accent they come back as the design's. The frames, the
/// buttons' size and their icon box are the Glow tiles' (<see cref="LibraryTileDesignTests"/>).
/// </summary>
public sealed class CinemaTileDesignTests
{
    private const string DesignAccent = "#7A60F2";
    private const string ChannelCover = ".card[data-type=\"Channel\"]:has(.defaultCardBackground) .cardImageContainer::before";
    private const string MixedCover = ".card[data-type=\"CollectionFolder\"]:not([data-collectiontype]){{AMBIENTDARK_NO_OWN_COVER}} .cardImageContainer::before";
    private const string LibraryCard = "\"CollectionFolder\"";
    private const string ViewCard = "\"UserView\"";
    private const string NameScale = "--ambientdark-name-scale";

    // Every theme colour sits on the accent's exact hue; the design's shades sit a few degrees off it.
    private const int MaxChannelDifference = 12;

    private static readonly string CardCss = EmbeddedResources.ReadText("css.08-library-tiles-cinema.css");
    private static readonly string ButtonCss = EmbeddedResources.ReadText("css.09-small-tiles-cinema.css");
    private static readonly string TileCss = CardCss + ButtonCss;

    /// <summary>
    /// A card of each kind and the viewBox of its drawing, which tells the drawings apart. Home videos and the photos of
    /// older libraries share the instant photos. A mixed library has no type in Jellyfin. A channel can bring anything
    /// (radio, podcasts, videos), so channels get a broadcast tower, nothing more specific.
    /// </summary>
    private static readonly (string Card, string Drawing)[] Drawings =
    [
        (TypeCover("movies"), "viewBox='0 0 230 210'"),
        (TypeCover("tvshows"), "viewBox='0 0 220 200'"),
        (TypeCover("music"), "viewBox='0 0 240 200'"),
        (TypeCover("musicvideos"), "viewBox='0 0 230 190'"),
        (TypeCover("homevideos"), "viewBox='0 0 220 210'"),
        (TypeCover("photos"), "viewBox='0 0 220 210'"),
        (TypeCover("books"), "viewBox='0 0 230 170'"),
        (TypeCover("boxsets"), "viewBox='0 0 225 200'"),
        (TypeCover("playlists"), "viewBox='0 0 230 142'"),
        (TypeCover("livetv"), "viewBox='0 0 148 143'"),
        (TypeCover("folders"), "viewBox='0 0 230 185'"),
        (MixedCover, "viewBox='0 0 215 200'"),
        (ChannelCover, "viewBox='0 0 210 200'"),
    ];

    public static TheoryData<string, string> Artworks
    {
        get
        {
            var data = new TheoryData<string, string>();
            foreach (var (card, drawing) in Drawings)
            {
                data.Add(card, drawing);
            }

            return data;
        }
    }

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

    // Each drawing is in the theme's colours, like the design's clapperboard and TV set, and a library's drawing is the
    // same whether Jellyfin shows the library itself or a view of it. A data URI: "%" would start an escape.
    [Theory]
    [MemberData(nameof(Artworks))]
    public void Artwork_FollowsTheType(string card, string drawing)
    {
        var rule = Rule(CardCss, card);

        Assert.Contains(drawing, rule, StringComparison.Ordinal);
        Assert.Contains("%23{{AMBIENTDARK_HEX_ACCENT}}", rule, StringComparison.Ordinal);
        Assert.Contains("%23{{AMBIENTDARK_HEX_TILE_BASE}}", rule, StringComparison.Ordinal);
        Assert.DoesNotMatch("%(?![0-9A-F]{2})", rule);
        if (card.Contains("[data-collectiontype=", StringComparison.Ordinal))
        {
            Assert.Contains(card.Replace(LibraryCard, ViewCard, StringComparison.Ordinal), rule, StringComparison.Ordinal);
        }
    }

    // One drawing per type, each written once, and none for every library at once: a type the design doesn't know (as
    // trailers) gets the name and the glow, not a drawing meant for another type.
    [Fact]
    public void Artwork_IsOneDrawingPerTypeAndNoCatchAll()
    {
        var drawings = Drawings.Select(entry => entry.Drawing).Distinct().ToList();

        Assert.All(drawings, drawing => Assert.Equal(1, CountOf(CardCss, drawing)));
        Assert.Equal(drawings.Count, CountOf(CardCss, "url(\"data:image/svg+xml,"));
        Assert.DoesNotContain("[data-type=\"CollectionFolder\"]{{AMBIENTDARK_NO_OWN_COVER}} .cardImageContainer::before", CardCss, StringComparison.Ordinal);
    }

    private static string TypeCover(string collectionType) =>
        $".card[data-type={LibraryCard}][data-collectiontype=\"{collectionType}\"]{{{{AMBIENTDARK_NO_OWN_COVER}}}} .cardImageContainer::before";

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
