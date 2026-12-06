using Jellyfin.Plugin.AmbientDark.Configuration;
using Jellyfin.Plugin.AmbientDark.Services;
using Microsoft.Extensions.Hosting;

namespace Jellyfin.Plugin.AmbientDark.Injection;

/// <summary>
/// Applies the injection once the web server is running (the startup filter has run by then)
/// and again whenever the settings are saved.
/// </summary>
public sealed class WebInjector(
    InjectionCoordinator coordinator,
    ThemeBuilder themeBuilder,
    IAmbientDarkConfigurationSource configSource,
    IHostApplicationLifetime lifetime) : IHostedService
{
    private CancellationTokenRegistration _startedRegistration;

    public Task StartAsync(CancellationToken cancellationToken)
    {
        _startedRegistration = lifetime.ApplicationStarted.Register(() => coordinator.Apply(configSource.Current));
        configSource.Changed += OnConfigurationChanged;
        return Task.CompletedTask;
    }

    public async Task StopAsync(CancellationToken cancellationToken)
    {
        configSource.Changed -= OnConfigurationChanged;
        await _startedRegistration.DisposeAsync().ConfigureAwait(false);
        coordinator.RemoveFileBlock();
    }

    private void OnConfigurationChanged(object? sender, PluginConfiguration configuration)
    {
        themeBuilder.Invalidate();
        coordinator.Apply(configuration);
    }
}
