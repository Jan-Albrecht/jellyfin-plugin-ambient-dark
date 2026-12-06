namespace Jellyfin.Plugin.AmbientDark.Configuration;

/// <summary>
/// Access to the current Ambient Dark settings, so services don't depend on <see cref="Plugin.Instance"/>.
/// </summary>
public interface IAmbientDarkConfigurationSource
{
    PluginConfiguration Current { get; }

    /// <summary>Raised after the settings were saved on the admin page.</summary>
    event EventHandler<PluginConfiguration>? Changed;

    /// <summary>Writes <see cref="Current"/> to disk, without raising <see cref="Changed"/>.</summary>
    void Save();
}
