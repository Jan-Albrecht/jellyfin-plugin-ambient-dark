namespace Jellyfin.Plugin.AmbientDark.Configuration;

/// <summary>
/// Features that need the client script <c>ambient-dark.js</c>: the avatar gallery, the web extras and fitting
/// the library tile names.
/// </summary>
public static class ClientFeatures
{
    public static bool AnyEnabled(PluginConfiguration config) =>
        config.EnableAvatarGallery
        || config.EnableAlphaHighlight
        || config.AlphaClickJumps
        || config.ForceNoPagination
        || FitTileNames(config);

    /// <summary>
    /// The Cinema and Light Streak tiles show the name big; the script shrinks the few names too long for them (CSS
    /// can't measure text). Without the script those names wrap inside the word.
    /// </summary>
    public static bool FitTileNames(PluginConfiguration config) =>
        config.EnableLibraryTiles
        && LibraryTileDesigns.WithFittedNames.Contains(LibraryTileDesigns.Resolve(config.LibraryTileDesign));
}
