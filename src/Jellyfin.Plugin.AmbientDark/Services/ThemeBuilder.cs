using System.Text;
using Jellyfin.Plugin.AmbientDark.Configuration;

namespace Jellyfin.Plugin.AmbientDark.Services;

/// <summary>One CSS file from <c>Resources/css</c> and the switch that turns it on.</summary>
/// <param name="FileName">The file in <c>Resources/css</c>.</param>
/// <param name="IsEnabled">Whether the settings turn the section on.</param>
/// <param name="InTilePreview">Part of the settings page's tile preview (<see cref="ThemeBuilder.BuildTilePreview"/>).</param>
public sealed record ThemeSection(string FileName, Func<PluginConfiguration, bool> IsEnabled, bool InTilePreview = false);

/// <summary>The assembled theme and its HTTP entity tag.</summary>
public sealed record ThemeResult(string Css, string ETag);

/// <summary>
/// Assembles the theme from its sections (Resources/css) and caches the result
/// until the configuration object or the set of libraries with their own picture changes.
/// </summary>
public sealed class ThemeBuilder(ILibraryCoverSource coverSource)
{
    private const string IconResource = "img.ambient-dark-icon.svg";
    private const string IconDataUriPrefix = "data:image/svg+xml;base64,";
    private const string AmbientGlowFile = "13-ambient-glow.css";

    /// <summary>The elements the glow section paints: the glow preview declares its colours on them.</summary>
    private const string GlowElements = ".backgroundContainer, #loginPage, .loginPage";

    /// <summary>Used when the accent setting is not a <c>#RRGGBB</c> colour.</summary>
    private static readonly Lazy<AccentPalette> DefaultPalette =
        new(() => AccentPalette.Create(PluginConfiguration.DefaultAccentColor)
            ?? throw new InvalidOperationException("The default accent is not a #RRGGBB colour."));

    private readonly Lock _sync = new();
    private PluginConfiguration? _cachedFor;
    private IReadOnlyList<Guid> _cachedOwnCovers = [];
    private ThemeResult? _cached;

    /// <summary>Theme sections in cascade order; later sections override earlier ones.</summary>
    public static IReadOnlyList<ThemeSection> Sections { get; } =
    [
        new("01-header.css", _ => true, InTilePreview: true),
        new("02-jellyfin12.css", _ => true),
        new("03-base.css", _ => true),
        new("04-extras.css", _ => true),
        new("05-sign-in-layout.css", c => c.EnableLoginLayout),
        new("06-header-my-media.css", _ => true),
        new("07-logo.css", c => c.EnableLogo),
        new("08-library-tiles.css", LibraryTiles(LibraryTileDesigns.Glow), InTilePreview: true),
        new("08-library-tiles-cinema.css", LibraryTiles(LibraryTileDesigns.Cinema), InTilePreview: true),
        new("08-library-tiles-streak.css", LibraryTiles(LibraryTileDesigns.LightStreak), InTilePreview: true),
        new("09-small-tiles.css", SmallTiles(LibraryTileDesigns.Glow), InTilePreview: true),
        new("09-small-tiles-cinema.css", SmallTiles(LibraryTileDesigns.Cinema), InTilePreview: true),
        new("09-small-tiles-streak.css", SmallTiles(LibraryTileDesigns.LightStreak), InTilePreview: true),
        new("10-menus.css", _ => true),
        new("11-card-badges.css", _ => true),
        new("12-detail-page.css", _ => true),
        new("12-detail-layout.css", _ => true),
        new("12-player.css", _ => true),
        new("12-now-playing.css", _ => true),
        new("12-hide-extra-detail-buttons.css", c => c.HideExtraDetailButtons),
        new("12-hide-trailer-button.css", c => c.HideTrailerButton),
        new("12-alpha-highlight.css", c => c.EnableAlphaHighlight),
        new("12-avatar-gallery.css", c => c.EnableAvatarGallery),
        new("12-hide-own-avatar-upload.css", c => !c.AllowOwnUploads),
        new(AmbientGlowFile, c => c.EnableAmbientGlow),
        new("14-card-hover.css", _ => true),
    ];

    public ThemeResult GetTheme(PluginConfiguration config)
    {
        // Only the library tiles section uses the list; skip the library lookup without it.
        IReadOnlyList<Guid> ownCovers = config.EnableLibraryTiles ? coverSource.GetOwnCoverIds() : [];
        lock (_sync)
        {
            if (_cached is null || !ReferenceEquals(_cachedFor, config) || !_cachedOwnCovers.SequenceEqual(ownCovers))
            {
                var css = Build(config, ownCovers);
                _cached = new ThemeResult(css, HttpCaching.CreateETag(css));
                _cachedFor = config;
                _cachedOwnCovers = ownCovers;
            }

            return _cached;
        }
    }

    public void Invalidate()
    {
        lock (_sync)
        {
            _cached = null;
            _cachedFor = null;
            _cachedOwnCovers = [];
        }
    }

    public static string Build(PluginConfiguration config) => Build(config, []);

    /// <param name="config">The settings.</param>
    /// <param name="ownCoverIds">Libraries that keep their own picture: they get the tile frame but not the Ambient Dark cover.</param>
    public static string Build(PluginConfiguration config, IReadOnlyCollection<Guid> ownCoverIds)
    {
        var extraCss = string.IsNullOrWhiteSpace(config.ExtraCss)
            ? string.Empty
            : "\n/* Extra CSS from the Ambient Dark settings */\n" + config.ExtraCss + "\n";
        return Assemble(Sections.Where(s => s.IsEnabled(config)), config, ownCoverIds, extraCss);
    }

    /// <summary>
    /// Fonts, colours and both tile sections of one design, for the settings page's preview of a design and accent
    /// that are not saved yet. An unknown design or an accent that is not <c>#RRGGBB</c> gives the default.
    /// </summary>
    public static string BuildTilePreview(string? design, string? accent)
    {
        var config = new PluginConfiguration
        {
            LibraryTileDesign = LibraryTileDesigns.Resolve(design),
            AccentColor = accent ?? string.Empty,
            EnableLibraryTiles = true,
            EnableSmallTiles = true,
        };
        return Assemble(Sections.Where(s => s.InTilePreview && s.IsEnabled(config)), config, [], string.Empty);
    }

    /// <summary>
    /// The glow section in an accent that is not saved yet, for the settings page: it shows the glow switch on the page
    /// behind it. The colours the section reads are declared on the elements it paints, as theme.css declares only
    /// the ones its own sections read. An accent that is not <c>#RRGGBB</c> gives the default.
    /// </summary>
    public static string BuildGlowPreview(string? accent)
    {
        var palette = AccentPalette.Create(accent) ?? DefaultPalette.Value;
        var css = EmbeddedResources.ReadText("css." + AmbientGlowFile);
        return $"{GlowElements} {{\n{ThemeColours.Declarations(palette, css)}}}\n{css}";
    }

    private static Func<PluginConfiguration, bool> LibraryTiles(string design) =>
        config => config.EnableLibraryTiles && LibraryTileDesigns.Uses(config, design);

    private static Func<PluginConfiguration, bool> SmallTiles(string design) =>
        config => config.EnableSmallTiles && LibraryTileDesigns.Uses(config, design);

    /// <summary>
    /// The <paramref name="sections"/> with their placeholders filled, then <paramref name="extraCss"/> as it is.
    /// The colour declarations cover what both read.
    /// </summary>
    private static string Assemble(
        IEnumerable<ThemeSection> sections, PluginConfiguration config, IReadOnlyCollection<Guid> ownCoverIds, string extraCss)
    {
        var builder = new StringBuilder();
        foreach (var section in sections)
        {
            builder.Append(EmbeddedResources.ReadText("css." + section.FileName)).Append('\n');
        }

        var css = builder.ToString();
        var palette = AccentPalette.Create(config.AccentColor) ?? DefaultPalette.Value;
        var colours = ThemeColours.Declarations(palette, css + extraCss);
        css = css.Replace("{{AMBIENTDARK_COLOURS}}", colours, StringComparison.Ordinal);
        return FillPlaceholders(css, config, ownCoverIds, palette) + extraCss;
    }

    private static string FillPlaceholders(
        string css, PluginConfiguration config, IReadOnlyCollection<Guid> ownCoverIds, AccentPalette palette)
    {
        css = css
            .Replace("{{AMBIENTDARK_BRAND_FIRST}}", CssText.EscapeString(config.BrandFirst), StringComparison.Ordinal)
            .Replace("{{AMBIENTDARK_BRAND_SECOND}}", CssText.EscapeString(config.BrandSecond), StringComparison.Ordinal)
            .Replace("{{AMBIENTDARK_ICON}}", IconDataUri(palette), StringComparison.Ordinal)
            .Replace("{{AMBIENTDARK_NO_OWN_COVER}}", CssText.ExcludeCards(ownCoverIds), StringComparison.Ordinal);
        return ThemeColours.FillHexPlaceholders(css, palette);
    }

    /// <summary>The logo as a data URI, in the accent's colours (a base64 URI can't be recoloured afterwards).</summary>
    private static string IconDataUri(AccentPalette palette)
    {
        var svg = CssText.ReplaceHexColours(EmbeddedResources.ReadText(IconResource), palette.TintGrey);
        return IconDataUriPrefix + Convert.ToBase64String(Encoding.UTF8.GetBytes(svg));
    }
}
