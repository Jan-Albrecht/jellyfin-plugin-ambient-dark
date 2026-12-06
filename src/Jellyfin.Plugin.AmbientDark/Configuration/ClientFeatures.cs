namespace Jellyfin.Plugin.AmbientDark.Configuration;

/// <summary>
/// Features that need the client script <c>ambient-dark.js</c>: the avatar gallery and the web extras.
/// </summary>
public static class ClientFeatures
{
    public static bool AnyEnabled(PluginConfiguration config) =>
        config.EnableAvatarGallery
        || config.EnableAlphaHighlight
        || config.AlphaClickJumps
        || config.ForceNoPagination;
}
