using MediaBrowser.Model.Plugins;

namespace Jellyfin.Plugin.AmbientDark.Configuration;

/// <summary>
/// Ambient Dark settings, edited on the admin page.
/// </summary>
public class PluginConfiguration : BasePluginConfiguration
{
    /// <summary>The accent new installs start with. Every theme colour follows it (see <see cref="Services.ThemeColours"/>).</summary>
    public const string DefaultAccentColor = "#8080FF";

    public const string DefaultBrandFirst = "Ambient";
    public const string DefaultBrandSecond = "Dark";

    // Flash fix: link theme and script from index.html
    public bool InjectIntoIndexHtml { get; set; } = true;

    // Theme sections and logo
    public bool EnableLogo { get; set; } = true;
    public string BrandFirst { get; set; } = DefaultBrandFirst;
    public string BrandSecond { get; set; } = DefaultBrandSecond;
    public bool EnableAmbientGlow { get; set; } = true;
    public bool EnableLibraryTiles { get; set; } = true;
    public bool EnableSmallTiles { get; set; } = true;

    /// <summary>Look of both tile sections, one of <see cref="LibraryTileDesigns.All"/>.</summary>
    public string LibraryTileDesign { get; set; } = LibraryTileDesigns.Glow;

    public bool EnableLoginLayout { get; set; } = true;
    public bool HideExtraDetailButtons { get; set; } = true;
    public bool HideTrailerButton { get; set; } = false;
    public string AccentColor { get; set; } = DefaultAccentColor;

    // Extra CSS: appended after all theme sections
    public string ExtraCss { get; set; } = string.Empty;

    // Avatar gallery. AllowOwnUploads off: only gallery pictures; Jellyfin's "Add Image" is hidden
    // and the server refuses Jellyfin's own picture uploads for non-admins (Api/OwnUploadFilter).
    public bool EnableAvatarGallery { get; set; } = true;
    public bool AllowOwnUploads { get; set; } = false;

    // Web extras (client script)
    public bool EnableAlphaHighlight { get; set; } = false;
    public bool AlphaClickJumps { get; set; } = false;
    public bool ForceNoPagination { get; set; } = false;

    // Own repository: set once the plugin has added its repository entry, so an entry an
    // admin removed is not added again. Not on the admin page; the page saves it back unchanged.
    public bool RepositoryAdded { get; set; } = false;
}
