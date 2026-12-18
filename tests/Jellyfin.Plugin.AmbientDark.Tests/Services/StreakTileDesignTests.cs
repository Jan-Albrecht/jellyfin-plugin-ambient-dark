using System.Text.RegularExpressions;
using Jellyfin.Plugin.AmbientDark.Services;
using static Jellyfin.Plugin.AmbientDark.Tests.Helpers.CssRules;

namespace Jellyfin.Plugin.AmbientDark.Tests.Services;

/// <summary>
/// The Light Streak library tiles (theme sections 8 and 9, "-streak") follow the "My Media" light streak design: a
/// dark panel crossed by a band of light, an icon for the library type and the name in white. The design was drawn with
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

    private const string ChannelCover = ".card[data-type=\"Channel\"]:has(.defaultCardBackground) .cardImageContainer::before";
    private const string MixedCover = ".card[data-type=\"CollectionFolder\"]:not([data-collectiontype]){{AMBIENTDARK_NO_OWN_COVER}} .cardImageContainer::before";
    private const string LibraryCard = "\"CollectionFolder\"";
    private const string ViewCard = "\"UserView\"";

    // Every theme colour sits on the accent's exact hue; the design's shades sit a few degrees off it.
    private const int MaxChannelDifference = 12;

    private static readonly string CardCss = EmbeddedResources.ReadText("css.08-library-tiles-streak.css");
    private static readonly string ButtonCss = EmbeddedResources.ReadText("css.09-small-tiles-streak.css");
    private static readonly string TileCss = CardCss + ButtonCss;

    /// <summary>
    /// A card of each kind and the start of its icon's path, which tells the icons apart: Jellyfin's own for movies,
    /// shows and music videos (Material Icons "movie", "tv" and "music_video", as on its small buttons), Material
    /// Symbols (filled) for the other library types, and Material Icons "podcasts" for channels, which can bring
    /// anything. Home videos and the photos of older libraries share "smart_display"; a mixed library has no type in
    /// Jellyfin and gets "category".
    /// </summary>
    private static readonly (string Card, string Icon)[] Icons =
    [
        (TypeCover("movies"), "d='M18 4l2 4h-3l-2-4h-2l2 4h-3l-2-4H8l2 4H7L5 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V4h-4z'"),
        (TypeCover("tvshows"), "d='M21 3H3c-1.1 0-2 .89-2 2v12c0 1.1.9 2 2 2h5v2h8v-2h5c1.1 0 1.99-.9 1.99-2L23 5c0-1.11-.9-2-2-2zm0 14H3V5h18v12z'"),
        (TypeCover("music"), "d='M127-167q-47-47-47-113t47-113q47-4"),
        (TypeCover("musicvideos"), "d='M21 3H3c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H3V5h18v14zM8 15"),
        (TypeCover("homevideos"), "d='m380-300 280-180-280-180v360ZM160-"),
        (TypeCover("photos"), "d='m380-300 280-180-280-180v360ZM160-"),
        (TypeCover("books"), "d='M300-80q-58 0-99-41t-41-99v-520q0-"),
        (TypeCover("boxsets"), "d='M480-400 40-640l440-240 440 240-44"),
        (TypeCover("playlists"), "d='M348.5-291.5Q360-303 360-320t-11.5"),
        (TypeCover("livetv"), "d='m380-340 280-180-280-180v360Zm-60 "),
        (TypeCover("folders"), "d='M160-160q-33 0-56.5-23.5T80-240v-4"),
        (MixedCover, "d='m260-520 220-360 220 360H260ZM700-"),
        (ChannelCover, "d='M14,12c0,0.74-0.4,1.38-1,1.72V22h-2v-8.28c-0.6-0.35-1-0.98-1-1.72"),
    ];

    public static TheoryData<string, string> TypeIcons
    {
        get
        {
            var data = new TheoryData<string, string>();
            foreach (var (card, icon) in Icons)
            {
                data.Add(card, icon);
            }

            return data;
        }
    }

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

    // One rule places every icon; a rule per type picks the picture, the same for a library and a view of it.
    [Theory]
    [MemberData(nameof(TypeIcons))]
    public void Icon_FollowsTheType(string card, string icon)
    {
        var rule = IconRule(card);

        Assert.Contains("width: 9.714cqw;", Rule(CardCss, card), StringComparison.Ordinal);
        Assert.Matches(@"background-image: url\(""[^""]*" + Regex.Escape(icon), rule);
        if (card.Contains("[data-collectiontype=", StringComparison.Ordinal))
        {
            Assert.Contains(card.Replace(LibraryCard, ViewCard, StringComparison.Ordinal), rule, StringComparison.Ordinal);
        }
    }

    // Each icon is written once, and none goes on every library at once: a type without an icon of its own (as
    // trailers) gets the panel and the name, not an icon meant for another type.
    [Fact]
    public void Icon_OnePerTypeAndNoCatchAll()
    {
        Assert.All(Icons.Select(entry => entry.Icon).Distinct(), icon => Assert.Equal(1, CountOf(CardCss, icon)));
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

    private static string TypeCover(string collectionType) =>
        $".card[data-type={LibraryCard}][data-collectiontype=\"{collectionType}\"]{{{{AMBIENTDARK_NO_OWN_COVER}}}} .cardImageContainer::before";

    /// <summary>The rule that picks the icon of <paramref name="card"/>; the first rule naming the card places it.</summary>
    private static string IconRule(string card) =>
        Regex.Matches(CardCss, Regex.Escape(card))
            .Select(match => CardCss[match.Index..CardCss.IndexOf("\n}", match.Index, StringComparison.Ordinal)])
            .Single(rule => rule.Contains("background-image:", StringComparison.Ordinal));

    private static void AssertClose(string design, Rgb colour, string what)
    {
        var expected = ColorMath.FromHexDigits(design.AsSpan(1));
        var difference = new[] { colour.R - expected.R, colour.G - expected.G, colour.B - expected.B }.Max(Math.Abs);
        Assert.True(difference <= MaxChannelDifference, $"{what} becomes #{ColorMath.ToHexDigits(colour)}, design {design}");
    }
}
