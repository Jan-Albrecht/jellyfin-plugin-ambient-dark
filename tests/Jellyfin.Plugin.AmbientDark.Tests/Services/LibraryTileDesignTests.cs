using System.Text.RegularExpressions;
using Jellyfin.Plugin.AmbientDark.Services;
using static Jellyfin.Plugin.AmbientDark.Tests.Helpers.CssRules;

namespace Jellyfin.Plugin.AmbientDark.Tests.Services;

/// <summary>
/// The Glow library tiles (theme sections 8 and 9) follow the "Glow" card design, which was drawn with the
/// accent <c>#8B2CFF</c>. The CSS uses the design's colours by name (<see cref="ThemeColours"/>), so they
/// follow any accent; with the design's accent they must come back as the design's colours. The cover rules
/// at the end apply to every design (see <see cref="CinemaTileDesignTests"/> and <see cref="StreakTileDesignTests"/>
/// for the other designs' own).
/// </summary>
public sealed partial class LibraryTileDesignTests
{
    public static TheoryData<string> CoverSections => new()
    {
        "css.08-library-tiles.css", "css.08-library-tiles-cinema.css", "css.08-library-tiles-streak.css",
    };

    private const string DesignAccent = "#8B2CFF";
    private const string CardLift = "transform: translateY(-4px) !important;";
    private const string ButtonLift = "transform: translateY(-3px) !important;";
    private const string HoverGlow =
        "box-shadow: 0 0 9px rgba(var(--t-accent-rgb),.55), 0 0 25px rgba(var(--t-accent-rgb),.23) !important;";
    private const string CardHover = ".card[data-type=\"CollectionFolder\"]:hover .cardScalable,";
    private const string ButtonHover = ".homeLibraryButtonContainer .homeLibraryButton:hover,";
    private const string Card = ".card[data-type=\"CollectionFolder\"] .cardScalable,";
    private const string CardPicture = ".card[data-type=\"CollectionFolder\"] .cardContent.cardImageContainer,";
    private const string Button = ".homeLibraryButtonContainer .homeLibraryButton.raised,";
    private const string ButtonIcon = ".homeLibraryButtonContainer .homeLibraryButton .homeLibraryIcon";
    private const string ButtonText = ".homeLibraryButtonContainer .homeLibraryButton .homeLibraryText";
    private const string ReducedMotion = "@media (prefers-reduced-motion: reduce)";
    private const string LibraryViewCard = ".card[data-type=\"UserView\"]";
    private const string ChannelCard = ".card[data-type=\"Channel\"]";
    private const string ChannelWithoutPicture = ".card[data-type=\"Channel\"]:has(.defaultCardBackground)";
    private const string OwnCoverPlaceholder = "{{AMBIENTDARK_NO_OWN_COVER}}";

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
    [Theory]
    [MemberData(nameof(CoverSections))]
    public void Cover_PaintsUnderItsPadding(string section) =>
        Assert.Contains("background-clip: border-box !important;", EmbeddedResources.ReadText(section), StringComparison.Ordinal);

    // The cover shows the name, so Jellyfin's label goes, but only there: tiles with their own picture keep it.
    [Theory]
    [MemberData(nameof(CoverSections))]
    public void NameLabel_IsHiddenOnlyUnderTheCover(string section) =>
        Assert.Contains(
            "{{AMBIENTDARK_NO_OWN_COVER}} .cardFooter > .cardText { display: none !important; }",
            EmbeddedResources.ReadText(section),
            StringComparison.Ordinal);

    // A channel a plugin adds (a radio, say) is a tile like a library: every library rule also names channels, the
    // cover rules those without a picture (Jellyfin's defaultCardBackground, as the server lists only libraries'
    // pictures), and only the art for a library type leaves them out: Cinema and Light Streak give them art of their own.
    [Theory]
    [MemberData(nameof(CoverSections))]
    public void Channels_GetTheLibraryRulesExceptTheArt(string section)
    {
        var css = EmbeddedResources.ReadText(section);
        var librarySelectors = css.Split('\n')
            .Select(line => SelectorOf(line.Trim()))
            .Where(selector => selector.StartsWith(LibraryViewCard, StringComparison.Ordinal))
            .ToList();

        Assert.NotEmpty(librarySelectors);
        foreach (var selector in librarySelectors.Where(s => !s.Contains("[data-collectiontype=", StringComparison.Ordinal)))
        {
            Assert.Contains(ChannelSelectorFor(selector) + ",", css, StringComparison.Ordinal);
        }
        Assert.DoesNotContain(ChannelCard + "[data-collectiontype=", css, StringComparison.Ordinal);
        Assert.DoesNotContain(ChannelCard + OwnCoverPlaceholder, css, StringComparison.Ordinal);
    }

    // Section 3 darkens the hover overlay towards the bottom, where the cover's name sits.
    [Theory]
    [MemberData(nameof(CoverSections))]
    public void HoverOverlay_LeavesTheCoverUndimmed(string section) =>
        Assert.Contains(
            "{{AMBIENTDARK_NO_OWN_COVER}} .cardOverlayContainer { background: none !important; }",
            EmbeddedResources.ReadText(section),
            StringComparison.Ordinal);

    // Section 3 lifts every hovered card and gives it a shadow; each design sets its own hover instead.
    [Theory]
    [MemberData(nameof(CoverSections))]
    public void Hover_ReplacesTheThemesCardLift(string section)
    {
        var css = EmbeddedResources.ReadText(section);

        Assert.Contains(".card[data-type=\"CollectionFolder\"]:hover .cardScalable", css, StringComparison.Ordinal);
        Assert.Matches(@":hover \.cardScalable[^{]*\{[^}]*transform: [^;]+ !important;[^}]*box-shadow: [^;]+ !important;", css);
    }

    // Under the pointer, the tiles of every design lift and glow like the theme's other cards.
    [Theory]
    [InlineData("css.08-library-tiles.css", CardLift)]
    [InlineData("css.08-library-tiles-cinema.css", CardLift)]
    [InlineData("css.08-library-tiles-streak.css", CardLift)]
    [InlineData("css.09-small-tiles.css", ButtonLift)]
    [InlineData("css.09-small-tiles-cinema.css", ButtonLift)]
    [InlineData("css.09-small-tiles-streak.css", ButtonLift)]
    public void Hover_LiftsAndGlowsTheSameInEveryDesign(string section, string lift)
    {
        var css = EmbeddedResources.ReadText(section);

        Assert.Contains(lift, css, StringComparison.Ordinal);
        Assert.Contains(HoverGlow, css, StringComparison.Ordinal);
        Assert.Contains("@media (prefers-reduced-motion: reduce)", css, StringComparison.Ordinal);
    }

    // Every design reacts to the pointer and to keyboard focus exactly like the Glow tiles: the same frame colour,
    // lift, glow and timing, and no lift for people who asked for reduced motion.
    [Theory]
    [InlineData("css.08-library-tiles-cinema.css", "css.08-library-tiles.css", CardHover)]
    [InlineData("css.08-library-tiles-streak.css", "css.08-library-tiles.css", CardHover)]
    [InlineData("css.09-small-tiles-cinema.css", "css.09-small-tiles.css", ButtonHover)]
    [InlineData("css.09-small-tiles-streak.css", "css.09-small-tiles.css", ButtonHover)]
    public void Hover_IsTheGlowTilesHoverInEveryDesign(string section, string glowSection, string hoverSelector)
    {
        var css = EmbeddedResources.ReadText(section);
        var glow = EmbeddedResources.ReadText(glowSection);

        Assert.Equal(Rule(glow, hoverSelector), Rule(css, hoverSelector));
        Assert.Equal(Rule(glow, ReducedMotion), Rule(css, ReducedMotion));
        Assert.Equal(Transition().Match(glow).Value, Transition().Match(css).Value);
    }

    // At rest, too, every design has the Glow tiles' frame: the same thin line in the same colour.
    [Theory]
    [InlineData("css.08-library-tiles-cinema.css", "css.08-library-tiles.css")]
    [InlineData("css.08-library-tiles-streak.css", "css.08-library-tiles.css")]
    [InlineData("css.09-small-tiles-cinema.css", "css.09-small-tiles.css")]
    [InlineData("css.09-small-tiles-streak.css", "css.09-small-tiles.css")]
    public void Frame_IsTheGlowTilesFrameInEveryDesign(string section, string glowSection)
    {
        var glowFrame = Frame().Match(EmbeddedResources.ReadText(glowSection));

        Assert.True(glowFrame.Success, $"no frame in {glowSection}");
        Assert.Equal(glowFrame.Value, Frame().Match(EmbeddedResources.ReadText(section)).Value);
    }

    // The big tiles have the Glow tiles' corners in every design: the frame's and the picture area's inside it.
    [Theory]
    [InlineData("css.08-library-tiles-cinema.css", Card)]
    [InlineData("css.08-library-tiles-cinema.css", CardPicture)]
    [InlineData("css.08-library-tiles-streak.css", Card)]
    [InlineData("css.08-library-tiles-streak.css", CardPicture)]
    public void Cards_HaveTheGlowTilesCorners(string section, string selector)
    {
        var glowCorner = Corner().Match(Rule(EmbeddedResources.ReadText("css.08-library-tiles.css"), selector));

        Assert.True(glowCorner.Success, $"no corner radius for {selector}");
        Assert.Equal(glowCorner.Value, Corner().Match(Rule(EmbeddedResources.ReadText(section), selector)).Value);
    }

    // "My Media (small)" buttons have the same size in every design, so switching changes the look, not the layout.
    [Theory]
    [InlineData("css.09-small-tiles-cinema.css")]
    [InlineData("css.09-small-tiles-streak.css")]
    public void Buttons_AreTheGlowTilesSize(string section)
    {
        var glow = Declarations(SizeDeclaration(), Rule(EmbeddedResources.ReadText("css.09-small-tiles.css"), Button));

        Assert.NotEmpty(glow);
        Assert.Equal(glow, Declarations(SizeDeclaration(), Rule(EmbeddedResources.ReadText(section), Button)));
    }

    // The buttons' names look the same in every design: the Glow tiles' colour, font, size, spacing and line height.
    [Theory]
    [InlineData("css.09-small-tiles-cinema.css")]
    [InlineData("css.09-small-tiles-streak.css")]
    public void Buttons_SetTheNameLikeTheGlowTiles(string section)
    {
        var glow = Declarations(TypeDeclaration(), Rule(EmbeddedResources.ReadText("css.09-small-tiles.css"), ButtonText));

        Assert.NotEmpty(glow);
        Assert.Equal(glow, Declarations(TypeDeclaration(), Rule(EmbeddedResources.ReadText(section), ButtonText)));
    }

    // Every design shows Jellyfin's library icon in the Glow tiles' small box tinted with the accent.
    [Theory]
    [InlineData("css.09-small-tiles-cinema.css")]
    [InlineData("css.09-small-tiles-streak.css")]
    public void Buttons_ShowTheIconInTheGlowTilesBox(string section) =>
        Assert.Equal(
            Rule(EmbeddedResources.ReadText("css.09-small-tiles.css"), ButtonIcon),
            Rule(EmbeddedResources.ReadText(section), ButtonIcon));

    // The theme brings its own fonts (no outside connection); a tile design must not ask for one it doesn't embed.
    [Theory]
    [InlineData("css.08-library-tiles.css")]
    [InlineData("css.08-library-tiles-cinema.css")]
    [InlineData("css.08-library-tiles-streak.css")]
    [InlineData("css.09-small-tiles.css")]
    [InlineData("css.09-small-tiles-cinema.css")]
    [InlineData("css.09-small-tiles-streak.css")]
    public void TileSections_UseOnlyEmbeddedFonts(string section)
    {
        var embedded = FontFaceFamily().Matches(EmbeddedResources.ReadText("css.01-header.css"))
            .Select(match => match.Groups["family"].Value)
            .ToHashSet(StringComparer.Ordinal);

        var used = FirstFontFamily().Matches(EmbeddedResources.ReadText(section)).Select(match => match.Groups["family"].Value).ToList();

        Assert.NotEmpty(used);
        Assert.All(used, family => Assert.Contains(family, embedded));
    }

    // Every design paints its tiles on the tile base, as dark as the Glow tiles. Glows and artwork may sit on it;
    // a tint over the whole panel (a linear gradient) would make the panel lighter.
    [Theory]
    [InlineData("css.08-library-tiles.css")]
    [InlineData("css.08-library-tiles-cinema.css")]
    [InlineData("css.08-library-tiles-streak.css")]
    [InlineData("css.09-small-tiles.css")]
    [InlineData("css.09-small-tiles-cinema.css")]
    [InlineData("css.09-small-tiles-streak.css")]
    public void Panels_AreAsDarkAsTheGlowTiles(string section)
    {
        var css = EmbeddedResources.ReadText(section);

        Assert.Contains("background-color: var(--t-tile-base) !important;", css, StringComparison.Ordinal);
        Assert.All(
            BackgroundImage().Matches(css).Select(match => match.Groups["layers"].Value),
            layers => Assert.DoesNotContain("linear-gradient(", layers, StringComparison.Ordinal));
    }

    // Designs differ in their panels, artwork and icons; the names are in one font, so switching keeps the type.
    [Fact]
    public void TileSections_AllSetTheNamesInOneFont()
    {
        string[] sections =
        [
            "css.08-library-tiles.css", "css.08-library-tiles-cinema.css", "css.08-library-tiles-streak.css",
            "css.09-small-tiles.css", "css.09-small-tiles-cinema.css", "css.09-small-tiles-streak.css",
        ];

        var families = sections
            .SelectMany(section => FirstFontFamily().Matches(EmbeddedResources.ReadText(section)))
            .Select(match => match.Groups["family"].Value)
            .Distinct(StringComparer.Ordinal);

        Assert.Equal(["Outfit"], families);
    }

    [GeneratedRegex(@"@font-face \{\s*font-family: '(?<family>[^']+)';")]
    private static partial Regex FontFaceFamily();

    [GeneratedRegex(@"font-family: '(?<family>[^']+)'")]
    private static partial Regex FirstFontFamily();

    // The first transition in a tile section is the frame's (big tiles) or the button's (small tiles).
    [GeneratedRegex(@"transition: [^;]+;")]
    private static partial Regex Transition();

    // The first thin solid border in a tile section is the frame of the tile (big tiles) or the button (small tiles).
    [GeneratedRegex(@"border: 1px solid [^;]+;")]
    private static partial Regex Frame();

    [GeneratedRegex(@"border-radius: [^;]+;")]
    private static partial Regex Corner();

    // What sets a button's outer size and the room inside it.
    [GeneratedRegex(@"(?<![\w-])(?:min-height|padding|gap|border-radius): [^;]+;")]
    private static partial Regex SizeDeclaration();

    // What sets how a name looks.
    [GeneratedRegex(@"(?<![\w-])(?:color|font-family|font-weight|font-style|text-transform|font-size|letter-spacing|line-height): [^;]+;")]
    private static partial Regex TypeDeclaration();

    private static List<string> Declarations(Regex declaration, string rule) =>
        declaration.Matches(rule).Select(match => match.Value).ToList();

    // Data URIs in these sections contain no ";", so a declaration ends at the first one.
    [GeneratedRegex(@"background-image:(?<layers>[^;]*);")]
    private static partial Regex BackgroundImage();

    /// <summary>The selector a line of a selector list starts with: up to its comma or its declarations.</summary>
    private static string SelectorOf(string line) => line.Split(" {")[0].TrimEnd(',');

    /// <summary>A library selector's twin for channels; the cover rules ask for Jellyfin's no-picture mark.</summary>
    private static string ChannelSelectorFor(string librarySelector) =>
        librarySelector.StartsWith(LibraryViewCard + OwnCoverPlaceholder, StringComparison.Ordinal)
            ? ChannelWithoutPicture + librarySelector[(LibraryViewCard + OwnCoverPlaceholder).Length..]
            : ChannelCard + librarySelector[LibraryViewCard.Length..];
}
