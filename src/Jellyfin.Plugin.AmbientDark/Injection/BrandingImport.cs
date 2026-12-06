using MediaBrowser.Common.Configuration;
using MediaBrowser.Controller.Configuration;
using MediaBrowser.Model.Branding;

namespace Jellyfin.Plugin.AmbientDark.Injection;

/// <summary>
/// Fallback 2: an <c>@import</c> of the theme at the top of Branding → Custom CSS.
/// The theme still loads, but only after the default theme (flash).
/// </summary>
public sealed class BrandingImport(IServerConfigurationManager configurationManager)
{
    public const string StartMarker = "/* AmbientDark:start */";
    public const string EndMarker = "/* AmbientDark:end */";
    public const string ImportBlock = StartMarker + "@import url(\"" + IndexHtmlPatcher.ThemeHref + "\");" + EndMarker + "\n";

    private const string BrandingKey = "branding";

    /// <returns><c>true</c> if the Branding CSS was changed.</returns>
    public bool EnsureImport() => Update(css => ImportBlock + MarkerBlock.Remove(css, StartMarker, EndMarker));

    /// <returns><c>true</c> if the Branding CSS was changed.</returns>
    public bool RemoveImport() => Update(css => MarkerBlock.Remove(css, StartMarker, EndMarker));

    private bool Update(Func<string, string> transform)
    {
        var options = Load();
        var css = options.CustomCss ?? string.Empty;
        var updated = transform(css);
        if (string.Equals(css, updated, StringComparison.Ordinal))
        {
            return false;
        }

        options.CustomCss = updated;
        configurationManager.SaveConfiguration(BrandingKey, options);
        return true;
    }

    private BrandingOptions Load() => configurationManager.GetConfiguration<BrandingOptions>(BrandingKey);
}
