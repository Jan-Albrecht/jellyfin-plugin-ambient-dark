namespace Jellyfin.Plugin.AmbientDark.Configuration;

/// <summary>
/// Features of the client script <c>ambient-dark.js</c> that depend on the settings. The script itself always loads
/// together with the flash fix: the panel on movie, show, season and episode pages needs it and has no switch.
/// </summary>
public static class ClientFeatures
{
    /// <summary>
    /// The Cinema and Light Streak tiles show the name big; the script shrinks the few names too long for them (CSS
    /// can't measure text). Without the script those names wrap inside the word.
    /// </summary>
    public static bool FitTileNames(PluginConfiguration config) =>
        config.EnableLibraryTiles
        && LibraryTileDesigns.WithFittedNames.Contains(LibraryTileDesigns.Resolve(config.LibraryTileDesign));
}
