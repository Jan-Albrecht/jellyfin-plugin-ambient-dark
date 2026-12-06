using MediaBrowser.Model.Plugins;

namespace Jellyfin.Plugin.AmbientDark.Configuration;

/// <summary>
/// Reads the settings from the running plugin and forwards its ConfigurationChanged event.
/// </summary>
public sealed class PluginConfigurationSource : IAmbientDarkConfigurationSource, IDisposable
{
    private readonly Plugin? _plugin;

    public PluginConfigurationSource()
        : this(Plugin.Instance)
    {
    }

    internal PluginConfigurationSource(Plugin? plugin)
    {
        _plugin = plugin;
        _plugin?.ConfigurationChanged += OnPluginConfigurationChanged;
    }

    public event EventHandler<PluginConfiguration>? Changed;

    public PluginConfiguration Current => _plugin?.Configuration ?? new PluginConfiguration();

    public void Save() => _plugin?.SaveConfiguration();

    public void Dispose()
    {
        _plugin?.ConfigurationChanged -= OnPluginConfigurationChanged;
    }

    private void OnPluginConfigurationChanged(object? sender, BasePluginConfiguration configuration)
    {
        if (configuration is PluginConfiguration ambientDarkConfiguration)
        {
            Changed?.Invoke(this, ambientDarkConfiguration);
        }
    }
}
