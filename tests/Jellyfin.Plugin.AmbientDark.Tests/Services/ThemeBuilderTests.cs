using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using Jellyfin.Plugin.AmbientDark.Configuration;
using Jellyfin.Plugin.AmbientDark.Services;
using Jellyfin.Plugin.AmbientDark.Tests.Helpers;

namespace Jellyfin.Plugin.AmbientDark.Tests.Services;

public sealed partial class ThemeBuilderTests
{
    private const string LogoMarker = "AMBIENT DARK LOGO + NAME";
    private const string AmbientMarker = "AMBIENT BACKGROUND GLOW";
    private const string HoverMarker = "hovering a card: its title";
    private const string TrailerRule = ".mainDetailButtons .btnPlayTrailer { display: none !important; }";
    private const string OwnCoverPlaceholder = "{{AMBIENTDARK_NO_OWN_COVER}}";
    private const string LibraryCard = ".card[data-type=\"CollectionFolder\"]";
    private const string CoverName = " .cardImageContainer::after,";
    private const string Frame = " .cardScalable,";
    private const string GlowCards = "library tiles (My Media): Glow cards";
    private const string GlowSmallTiles = "\"My Media (small)\" home section: slim glow tiles";
    private const string CinemaCards = "library tiles (My Media): Cinema cards";
    private const string CinemaSmallTiles = "\"My Media (small)\" home section: Cinema buttons";
    private const string StreakCards = "library tiles (My Media): Light Streak cards";
    private const string StreakSmallTiles = "\"My Media (small)\" home section: Light Streak buttons";

    // A colour at least this saturated is visibly coloured, not a grey.
    private const double ColouredMinSaturation = 0.1;

    // The only coloured values the sections may write out: two near-black panel shades and the error red.
    private static readonly Rgb[] FixedColours = [.. new[] { "0C0D0F", "0A0B0D", "FF8A80" }.Select(hex => ColorMath.FromHexDigits(hex))];

    private static readonly Guid FirstLibrary = Guid.Parse("f0e1d2c3b4a5469788796a5b4c3d2e1f");
    private static readonly Guid SecondLibrary = Guid.Parse("0a6b1d2e3f4a5b6c7d8e9f0a1b2c3d4e");

    public static TheoryData<string, string> SectionSwitches => new()
    {
        { nameof(PluginConfiguration.EnableLoginLayout), "SIGN-IN LAYOUT" },
        { nameof(PluginConfiguration.EnableLogo), LogoMarker },
        { nameof(PluginConfiguration.EnableLibraryTiles), GlowCards },
        { nameof(PluginConfiguration.EnableSmallTiles), GlowSmallTiles },
        { nameof(PluginConfiguration.EnableAmbientGlow), AmbientMarker },
        { nameof(PluginConfiguration.HideExtraDetailButtons), ".mainDetailButtons .btnInstantMix" },
        { nameof(PluginConfiguration.EnableAvatarGallery), ".ambientdark-avatar-dialog" },
    };

    /// <summary>A design other than the default, a tile switch and the section of that design it turns on.</summary>
    public static TheoryData<string, string, string> DesignSectionSwitches => new()
    {
        { LibraryTileDesigns.Cinema, nameof(PluginConfiguration.EnableLibraryTiles), CinemaCards },
        { LibraryTileDesigns.Cinema, nameof(PluginConfiguration.EnableSmallTiles), CinemaSmallTiles },
        { LibraryTileDesigns.LightStreak, nameof(PluginConfiguration.EnableLibraryTiles), StreakCards },
        { LibraryTileDesigns.LightStreak, nameof(PluginConfiguration.EnableSmallTiles), StreakSmallTiles },
    };

    /// <summary>Stored design, the tile sections it shows and those of the other designs.</summary>
    public static TheoryData<string, string[], string[]> DesignSections => new()
    {
        { LibraryTileDesigns.Glow, [GlowCards, GlowSmallTiles], [CinemaCards, CinemaSmallTiles, StreakCards, StreakSmallTiles] },
        { LibraryTileDesigns.Cinema, [CinemaCards, CinemaSmallTiles], [GlowCards, GlowSmallTiles, StreakCards, StreakSmallTiles] },
        { LibraryTileDesigns.LightStreak, [StreakCards, StreakSmallTiles], [GlowCards, GlowSmallTiles, CinemaCards, CinemaSmallTiles] },
        { "Neon", [GlowCards, GlowSmallTiles], [CinemaCards, CinemaSmallTiles, StreakCards, StreakSmallTiles] },
    };

    /// <summary>Each design and the section with its cover rules.</summary>
    public static TheoryData<string, string> DesignCovers => new()
    {
        { LibraryTileDesigns.Glow, "css.08-library-tiles.css" },
        { LibraryTileDesigns.Cinema, "css.08-library-tiles-cinema.css" },
        { LibraryTileDesigns.LightStreak, "css.08-library-tiles-streak.css" },
    };

    [Fact]
    public void Sections_AreAllEmbedded()
    {
        Assert.All(ThemeBuilder.Sections, section => Assert.NotEmpty(EmbeddedResources.ReadText("css." + section.FileName)));
    }

    [Fact]
    public void Build_Defaults_FillsEveryPlaceholder()
    {
        var css = ThemeBuilder.Build(new PluginConfiguration());

        Assert.DoesNotContain("{{AMBIENTDARK_", css, StringComparison.Ordinal);
        Assert.Contains("content: \"Ambient\"", css, StringComparison.Ordinal);
        Assert.Contains("content: \"Dark\"", css, StringComparison.Ordinal);
        Assert.Contains("url(\"data:image/svg+xml;base64,", css, StringComparison.Ordinal);
    }

    [Fact]
    public void Build_LoadsNothingFromOutsideTheServer()
    {
        var css = ThemeBuilder.Build(new PluginConfiguration());

        Assert.DoesNotContain("@import", css, StringComparison.Ordinal);
        Assert.DoesNotMatch(ExternalUrl(), css);
    }

    [Fact]
    public void Build_FontFacesMatchTheEmbeddedFonts()
    {
        var css = ThemeBuilder.Build(new PluginConfiguration());

        var referenced = FontUrl().Matches(css).Select(match => match.Groups["file"].Value).ToHashSet(StringComparer.Ordinal);

        Assert.Equal(FontCatalog.FileNames.Order(StringComparer.Ordinal), referenced.Order(StringComparer.Ordinal));
    }

    [Theory]
    [MemberData(nameof(SectionSwitches))]
    public void Build_SwitchOff_RemovesSection(string switchName, string marker)
    {
        var config = new PluginConfiguration();
        Assert.Contains(marker, ThemeBuilder.Build(config), StringComparison.Ordinal);

        typeof(PluginConfiguration).GetProperty(switchName)!.SetValue(config, false);

        Assert.DoesNotContain(marker, ThemeBuilder.Build(config), StringComparison.Ordinal);
    }

    [Theory]
    [MemberData(nameof(DesignSectionSwitches))]
    public void Build_DesignSwitchOff_RemovesSection(string design, string switchName, string marker)
    {
        var config = new PluginConfiguration { LibraryTileDesign = design };
        Assert.Contains(marker, ThemeBuilder.Build(config), StringComparison.Ordinal);

        typeof(PluginConfiguration).GetProperty(switchName)!.SetValue(config, false);

        Assert.DoesNotContain(marker, ThemeBuilder.Build(config), StringComparison.Ordinal);
    }

    [Theory]
    [MemberData(nameof(DesignSections))]
    public void Build_Design_ShowsOnlyItsOwnTileSections(string design, string[] shown, string[] hidden)
    {
        var css = ThemeBuilder.Build(new PluginConfiguration { LibraryTileDesign = design });

        Assert.All(shown, marker => Assert.Contains(marker, css, StringComparison.Ordinal));
        Assert.All(hidden, marker => Assert.DoesNotContain(marker, css, StringComparison.Ordinal));
    }

    [Fact]
    public void Sections_InTheTilePreview_AreTheFontsColoursAndTileSections() =>
        Assert.Equal(
            [
                "01-header.css",
                "08-library-tiles.css", "08-library-tiles-cinema.css", "08-library-tiles-streak.css",
                "09-small-tiles.css", "09-small-tiles-cinema.css", "09-small-tiles-streak.css",
            ],
            ThemeBuilder.Sections.Where(section => section.InTilePreview).Select(section => section.FileName));

    [Fact]
    public void BuildTilePreview_ShowsTheDesignInTheAccent()
    {
        var css = ThemeBuilder.BuildTilePreview(LibraryTileDesigns.Cinema, "#3366FF");

        Assert.Contains("@font-face", css, StringComparison.Ordinal);
        Assert.Contains("--t-accent: #3366FF;", css, StringComparison.Ordinal);
        Assert.Contains("stop-color='%233366FF'", css, StringComparison.Ordinal);
        Assert.Contains(CinemaCards, css, StringComparison.Ordinal);
        Assert.Contains(CinemaSmallTiles, css, StringComparison.Ordinal);
        Assert.DoesNotContain(GlowCards, css, StringComparison.Ordinal);
        Assert.DoesNotContain("{{", css, StringComparison.Ordinal);
    }

    [Fact]
    public void BuildTilePreview_LeavesOutTheRestOfTheTheme()
    {
        var css = ThemeBuilder.BuildTilePreview(LibraryTileDesigns.Glow, PluginConfiguration.DefaultAccentColor);

        Assert.DoesNotContain(LogoMarker, css, StringComparison.Ordinal);
        Assert.DoesNotContain(AmbientMarker, css, StringComparison.Ordinal);
        Assert.DoesNotContain(HoverMarker, css, StringComparison.Ordinal);
        Assert.DoesNotContain("Extra CSS", css, StringComparison.Ordinal);
        Assert.DoesNotContain(":not([data-id=", css, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("Neon", "red")]
    [InlineData(null, null)]
    public void BuildTilePreview_UnknownDesignAndAccent_UseTheDefaults(string? design, string? accent)
    {
        var css = ThemeBuilder.BuildTilePreview(design, accent);

        Assert.Contains(GlowCards, css, StringComparison.Ordinal);
        Assert.Contains($"--t-accent: {PluginConfiguration.DefaultAccentColor};", css, StringComparison.Ordinal);
    }

    [Fact]
    public void BuildGlowPreview_IsTheGlowWithTheColoursItReadsOnTheElementsItPaints()
    {
        var css = ThemeBuilder.BuildGlowPreview("#3366FF");

        Assert.StartsWith(".backgroundContainer, #loginPage, .loginPage {\n", css, StringComparison.Ordinal);
        Assert.Contains(AmbientMarker, css, StringComparison.Ordinal);
        Assert.Contains("--t-accent-rgb: 51,102,255;", css, StringComparison.Ordinal);
        foreach (var property in new[] { "--t-accent-muted-rgb:", "--t-ambient-mid:", "--t-ambient-low:" })
        {
            Assert.Contains(property, css, StringComparison.Ordinal);
        }

        Assert.DoesNotContain(":root", css, StringComparison.Ordinal);
        Assert.DoesNotContain("@font-face", css, StringComparison.Ordinal);
        Assert.DoesNotContain("{{", css, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("red")]
    [InlineData(null)]
    public void BuildGlowPreview_UnknownAccent_UsesTheDefault(string? accent)
    {
        Assert.Equal(ThemeBuilder.BuildGlowPreview(PluginConfiguration.DefaultAccentColor), ThemeBuilder.BuildGlowPreview(accent));
    }

    [Fact]
    public void Build_OptionalSections_AreOffByDefault()
    {
        var css = ThemeBuilder.Build(new PluginConfiguration());

        Assert.DoesNotContain(TrailerRule, css, StringComparison.Ordinal);
        Assert.DoesNotContain("ambientdark-current", css, StringComparison.Ordinal);
    }

    [Fact]
    public void Build_GalleryOnlyByDefault_HidesAddImageButKeepsDelete()
    {
        var css = ThemeBuilder.Build(new PluginConfiguration());

        Assert.Contains("#userProfilePage #btnAddImage", css, StringComparison.Ordinal);
        Assert.DoesNotContain("#btnDeleteImage", css, StringComparison.Ordinal);
    }

    [Fact]
    public void Build_OwnUploadsOn_KeepsAddImage()
    {
        var css = ThemeBuilder.Build(new PluginConfiguration { AllowOwnUploads = true });

        Assert.DoesNotContain("#userProfilePage #btnAddImage", css, StringComparison.Ordinal);
    }

    [Fact]
    public void Build_OptionalSections_SwitchOn()
    {
        var config = new PluginConfiguration { HideTrailerButton = true, EnableAlphaHighlight = true, AllowOwnUploads = false };
        var css = ThemeBuilder.Build(config);

        Assert.Contains(TrailerRule, css, StringComparison.Ordinal);
        Assert.Contains("ambientdark-current", css, StringComparison.Ordinal);
        Assert.Contains("#userProfilePage #btnAddImage", css, StringComparison.Ordinal);
    }

    [Fact]
    public void Build_CardHoverStaysAfterAmbientGlow()
    {
        var css = ThemeBuilder.Build(new PluginConfiguration());

        Assert.True(css.IndexOf(AmbientMarker, StringComparison.Ordinal) < css.IndexOf(HoverMarker, StringComparison.Ordinal));
    }

    // Jellyfin's own "More" menu decides how many libraries fit; hiding top-bar links would make them unreachable there.
    [Fact]
    public void Build_HidesNoTopMenuLibrary() =>
        Assert.DoesNotContain(
            "a.MuiButton-root:nth-child(", ThemeBuilder.Build(AllSections(PluginConfiguration.DefaultAccentColor)), StringComparison.Ordinal);

    [Fact]
    public void Build_BrandNames_AreEscaped()
    {
        var css = ThemeBuilder.Build(new PluginConfiguration { BrandFirst = "My \"Cinema\"", BrandSecond = @"a\b" });

        Assert.Contains("content: \"My \\\"Cinema\\\"\"", css, StringComparison.Ordinal);
        Assert.Contains(@"content: ""a\\b""", css, StringComparison.Ordinal);
    }

    [Fact]
    public void Build_Accent_RecoloursTheme()
    {
        var css = ThemeBuilder.Build(new PluginConfiguration { AccentColor = "#FF0000" });

        Assert.Contains("--t-accent: #FF0000;", css, StringComparison.Ordinal);
        Assert.Contains("--t-accent-rgb: 255,0,0;", css, StringComparison.Ordinal);
        Assert.Contains("--t-accent-channel: 255 0 0;", css, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("red")]
    [InlineData("")]
    [InlineData("#A56AFF;}body{")]
    public void Build_InvalidAccent_UsesTheDefault(string accent) =>
        Assert.Contains(
            $"--t-accent: {PluginConfiguration.DefaultAccentColor};",
            ThemeBuilder.Build(new PluginConfiguration { AccentColor = accent }),
            StringComparison.Ordinal);

    // The sections name their accent colours (var(--t-…), {{AMBIENTDARK_HEX_…}}) instead of writing them out, so
    // any other coloured value written out is a hard-coded accent.
    [Fact]
    public void Sections_WriteNoColourButTheFixedOnes()
    {
        Assert.All(ThemeBuilder.Sections, section =>
            Assert.Empty(UnexpectedColours(EmbeddedResources.ReadText("css." + section.FileName))));
    }

    // A filter chain like sepia() + hue-rotate() always ends on one fixed hue, whatever the accent.
    [Fact]
    public void Sections_TintNothingWithAFixedHue()
    {
        Assert.All(ThemeBuilder.Sections, section =>
        {
            var css = EmbeddedResources.ReadText("css." + section.FileName);
            Assert.DoesNotContain("hue-rotate(", css, StringComparison.Ordinal);
            Assert.DoesNotContain("sepia(", css, StringComparison.Ordinal);
        });
    }

    // With the Ambient Dark logo off, Jellyfin's own icon shows: its shadow, in the accent, takes its place.
    [Fact]
    public void Build_JellyfinIcon_IsDrawnInTheAccent() =>
        Assert.Contains(
            "transform: translateY(-100vh);\n  filter: drop-shadow(0 100vh 0 var(--t-accent))",
            ThemeBuilder.Build(new PluginConfiguration { EnableLogo = false }),
            StringComparison.Ordinal);

    [Theory]
    [InlineData(LibraryTileDesigns.Glow)]
    [InlineData(LibraryTileDesigns.Cinema)]
    [InlineData(LibraryTileDesigns.LightStreak)]
    public void Build_EveryThemeVariableUsed_IsDefined(string design)
    {
        var css = ThemeBuilder.Build(AllSections(PluginConfiguration.DefaultAccentColor, design));
        var defined = VariableDefinition().Matches(css).Select(match => match.Groups["name"].Value).ToHashSet(StringComparer.Ordinal);

        var used = VariableUse().Matches(css).Select(match => match.Groups["name"].Value).Distinct(StringComparer.Ordinal);

        Assert.All(used, name => Assert.Contains(name, defined));
    }

    [Theory]
    [InlineData(LibraryTileDesigns.Glow)]
    [InlineData(LibraryTileDesigns.Cinema)]
    [InlineData(LibraryTileDesigns.LightStreak)]
    public void Build_AllSections_FillsEveryPlaceholder(string design) =>
        Assert.DoesNotContain(
            "{{", ThemeBuilder.Build(AllSections(PluginConfiguration.DefaultAccentColor, design)), StringComparison.Ordinal);

    [Theory]
    [InlineData("#3366FF")]
    [InlineData("#7B7BFF")]
    [InlineData("#E91E63")]
    public void Build_NewAccent_LeavesNoGreyInTheLogo(string accent) =>
        Assert.Empty(Greys(DecodedIcon(ThemeBuilder.Build(AllSections(accent)))));

    [Fact]
    public void Build_NewAccent_RecoloursTheLogo()
    {
        var icon = DecodedIcon(ThemeBuilder.Build(AllSections("#3366FF")));

        Assert.Contains("#3366FF", icon, StringComparison.Ordinal);
        Assert.DoesNotContain(AccentPalette.AccentGreyHex, icon, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void Build_AccentGreyAsAccent_EmbedsTheLogoUnchanged() =>
        Assert.Equal(
            EmbeddedResources.ReadText("img.ambient-dark-icon.svg"),
            DecodedIcon(ThemeBuilder.Build(AllSections(AccentPalette.AccentGreyHex))));

    [Fact]
    public void Build_ExtraCss_IsAppendedLast()
    {
        const string extra = ".mine { color: red; }";

        var css = ThemeBuilder.Build(new PluginConfiguration { ExtraCss = extra });

        Assert.EndsWith(extra + "\n", css, StringComparison.Ordinal);
    }

    [Fact]
    public void Build_ExtraCss_GetsTheColourFormsItReads()
    {
        var css = ThemeBuilder.Build(new PluginConfiguration
        {
            AccentColor = "#FF0000",
            ExtraCss = ".mine { color: rgb(var(--t-accent-pale-channel)); }",
        });

        Assert.Contains("  --t-accent-pale-channel: ", css, StringComparison.Ordinal);
    }

    [Fact]
    public void Build_WritesOnlyTheColourFormsTheThemeReads()
    {
        var css = ThemeBuilder.Build(AllSections(PluginConfiguration.DefaultAccentColor));
        var used = VariableUse().Matches(css).Select(match => match.Groups["name"].Value).ToHashSet(StringComparer.Ordinal);

        var defined = VariableDefinition().Matches(css).Select(match => match.Groups["name"].Value);

        Assert.All(defined.Where(IsColourForm), name => Assert.Contains(name, used));
    }

    [Theory]
    [InlineData(LibraryTileDesigns.Glow)]
    [InlineData(LibraryTileDesigns.Cinema)]
    [InlineData(LibraryTileDesigns.LightStreak)]
    public void Build_NoOwnCovers_EveryLibraryGetsTheCover(string design)
    {
        var css = ThemeBuilder.Build(new PluginConfiguration { LibraryTileDesign = design });

        Assert.Contains(LibraryCard + CoverName, css, StringComparison.Ordinal);
        Assert.DoesNotContain(":not([data-id=", css, StringComparison.Ordinal);
    }

    [Theory]
    [MemberData(nameof(DesignCovers))]
    public void Build_OwnCovers_SkipsEveryCoverRuleForThoseLibraries(string design, string coverSection)
    {
        var placeholders = CountOf(EmbeddedResources.ReadText(coverSection), OwnCoverPlaceholder);

        var css = ThemeBuilder.Build(new PluginConfiguration { LibraryTileDesign = design }, [FirstLibrary, SecondLibrary]);

        var skipBoth = CssText.ExcludeCards([FirstLibrary, SecondLibrary]);
        Assert.True(placeholders > 0, $"{coverSection} has no cover rules");
        Assert.Equal(placeholders, CountOf(css, skipBoth));
        Assert.Contains(LibraryCard + skipBoth + CoverName, css, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData(LibraryTileDesigns.Glow)]
    [InlineData(LibraryTileDesigns.Cinema)]
    [InlineData(LibraryTileDesigns.LightStreak)]
    public void Build_OwnCovers_KeepTheFrame(string design)
    {
        var css = ThemeBuilder.Build(new PluginConfiguration { LibraryTileDesign = design }, [FirstLibrary]);

        Assert.Contains(LibraryCard + Frame, css, StringComparison.Ordinal);
    }

    [Fact]
    public void GetTheme_OwnCoversChange_Rebuilds()
    {
        var covers = new FakeLibraryCoverSource();
        var builder = new ThemeBuilder(covers);
        var config = new PluginConfiguration();
        var first = builder.GetTheme(config);

        covers.OwnCoverIds = [FirstLibrary];
        var changed = builder.GetTheme(config);
        covers.OwnCoverIds = [FirstLibrary];
        var same = builder.GetTheme(config);

        Assert.NotEqual(first.ETag, changed.ETag);
        Assert.Contains(CssText.ExcludeCards([FirstLibrary]), changed.Css, StringComparison.Ordinal);
        Assert.Same(changed, same);
    }

    [Fact]
    public void GetTheme_LibraryTilesOff_DoesNotReadTheLibraries()
    {
        var covers = new FakeLibraryCoverSource(FirstLibrary);

        var theme = new ThemeBuilder(covers).GetTheme(new PluginConfiguration { EnableLibraryTiles = false });

        Assert.Equal(0, covers.Calls);
        Assert.DoesNotContain(":not([data-id=", theme.Css, StringComparison.Ordinal);
    }

    [Fact]
    public void GetTheme_SameConfiguration_IsCached()
    {
        var builder = new ThemeBuilder(new FakeLibraryCoverSource());
        var config = new PluginConfiguration();

        Assert.Same(builder.GetTheme(config), builder.GetTheme(config));
    }

    [Fact]
    public void GetTheme_NewConfigurationOrInvalidate_Rebuilds()
    {
        var builder = new ThemeBuilder(new FakeLibraryCoverSource());
        var config = new PluginConfiguration();
        var first = builder.GetTheme(config);

        builder.Invalidate();
        var rebuilt = builder.GetTheme(config);
        var changed = builder.GetTheme(new PluginConfiguration { EnableLogo = false });

        Assert.NotSame(first, rebuilt);
        Assert.Equal(first.ETag, rebuilt.ETag);
        Assert.NotEqual(first.ETag, changed.ETag);
    }

    private static PluginConfiguration AllSections(string accent, string design = LibraryTileDesigns.Glow) => new()
    {
        AccentColor = accent,
        LibraryTileDesign = design,
        EnableLogo = true,
        EnableAmbientGlow = true,
        EnableLibraryTiles = true,
        EnableSmallTiles = true,
        EnableLoginLayout = true,
        HideExtraDetailButtons = true,
        HideTrailerButton = true,
        EnableAvatarGallery = true,
        AllowOwnUploads = false,
        EnableAlphaHighlight = true,
    };

    /// <summary>Whether <paramref name="property"/> is one of the forms <see cref="ThemeColours"/> writes for a colour.</summary>
    private static bool IsColourForm(string property) =>
        ThemeColours.Resolve(AccentPalette.Create(PluginConfiguration.DefaultAccentColor)!)
            .SelectMany(colour => new[] { "", "-rgb", "-channel" }.Select(suffix => $"--t-{colour.Key}{suffix}"))
            .Contains(property, StringComparer.Ordinal);

    private static int CountOf(string text, string value)
    {
        var count = 0;
        for (var index = text.IndexOf(value, StringComparison.Ordinal); index >= 0; index = text.IndexOf(value, index + value.Length, StringComparison.Ordinal))
        {
            count++;
        }

        return count;
    }

    private static string DecodedIcon(string css) =>
        Encoding.UTF8.GetString(Convert.FromBase64String(IconDataUri().Match(css).Groups["data"].Value));

    /// <summary>Every hex colour in <paramref name="svg"/> that is a grey the accent should have tinted, as written.</summary>
    private static List<string> Greys(string svg) =>
        [.. HexColour().Matches(svg)
            .Where(match => AccentPalette.IsGrey(ColorMath.FromHexDigits(match.Groups["hex"].ValueSpan)))
            .Select(match => match.Value)];

    /// <summary>
    /// Every hex, rgb()/rgba() and channel-property colour that is visibly coloured and not one of
    /// <see cref="FixedColours"/>, as written.
    /// </summary>
    private static List<string> UnexpectedColours(string css)
    {
        var hex = HexColour().Matches(css)
            .Select(match => (match.Value, Colour: ColorMath.FromHexDigits(match.Groups["hex"].ValueSpan)));
        var channels = ChannelColour().Matches(css)
            .Select(match => (match.Value, Colour: new Rgb(Channel(match, "r"), Channel(match, "g"), Channel(match, "b"))));
        return [.. hex.Concat(channels)
            .Where(found => ColorMath.ToHsl(found.Colour).S >= ColouredMinSaturation && !FixedColours.Contains(found.Colour))
            .Select(found => found.Value)];
    }

    private static int Channel(Match match, string group) => int.Parse(match.Groups[group].Value, CultureInfo.InvariantCulture);

    [GeneratedRegex(@"(?<name>--t-[\w-]+)\s*:")]
    private static partial Regex VariableDefinition();

    [GeneratedRegex(@"var\(\s*(?<name>--t-[\w-]+)")]
    private static partial Regex VariableUse();

    [GeneratedRegex(@"data:image/svg\+xml;base64,(?<data>[A-Za-z0-9+/=]+)")]
    private static partial Regex IconDataUri();

    [GeneratedRegex("(?:#|%23)(?<hex>[0-9A-Fa-f]{6})")]
    private static partial Regex HexColour();

    [GeneratedRegex(@"(?:rgba?\(|Channel:)\s*(?<r>\d{1,3})[\s,]+(?<g>\d{1,3})[\s,]+(?<b>\d{1,3})(?![\d.%])", RegexOptions.IgnoreCase)]
    private static partial Regex ChannelColour();


    /// <summary><c>url(…)</c> pointing at another host (data URIs and relative URLs don't match).</summary>
    [GeneratedRegex(@"url\(\s*['""]?\s*(https?:)?//", RegexOptions.IgnoreCase)]
    private static partial Regex ExternalUrl();

    [GeneratedRegex(@"url\('fonts/(?<file>[^')]+)'\)")]
    private static partial Regex FontUrl();
}
