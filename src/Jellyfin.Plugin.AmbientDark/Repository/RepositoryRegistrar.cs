using Jellyfin.Plugin.AmbientDark.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.AmbientDark.Repository;

/// <summary>
/// Adds the plugin's own repository entry once the server has started. The entry is added only once: if an
/// admin removes it, it stays removed (<see cref="PluginConfiguration.RepositoryAdded"/>). It steps aside while
/// the public Ambient Dark repository is listed, and while Jellyfin can't write the plugin's meta.json.
/// </summary>
public sealed class RepositoryRegistrar(
    RepositoryCheck check,
    IAmbientDarkConfigurationSource configSource,
    IHostApplicationLifetime lifetime,
    ILogger<RepositoryRegistrar> logger) : IHostedService
{
    private CancellationTokenRegistration _startedRegistration;

    public Task StartAsync(CancellationToken cancellationToken)
    {
        // The network settings (port, base URL) are final once the server has started.
        _startedRegistration = lifetime.ApplicationStarted.Register(Register);
        return Task.CompletedTask;
    }

    public Task StopAsync(CancellationToken cancellationToken) => _startedRegistration.DisposeAsync().AsTask();

    internal void Register()
    {
        var config = configSource.Current;
        try
        {
            var metaJsonProblem = check.MetaJsonProblem();
            if (metaJsonProblem is not null)
            {
                Unlist(config);
                logger.LogWarning(
                    "Ambient Dark: Jellyfin can't write meta.json in {Folder} ({Problem}). While a repository lists Ambient Dark, Jellyfin's plugin catalogue fails, so Ambient Dark doesn't list itself. Give the Jellyfin user write access to the folder",
                    check.PluginFolder,
                    metaJsonProblem);
                return;
            }

            var publicUrl = check.Repository.PublicRepositoryUrl;
            if (publicUrl is not null)
            {
                if (Unlist(config))
                {
                    logger.LogInformation("Ambient Dark: removed the repository {Name}, {Url} lists Ambient Dark", OwnRepository.Name, publicUrl);
                }

                return;
            }

            List(config);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            logger.LogWarning(ex, "Ambient Dark: could not save the repository entry");
        }
    }

    private void List(PluginConfiguration config)
    {
        var repository = check.Repository;
        if (!repository.Ensure(addIfMissing: !config.RepositoryAdded))
        {
            logger.LogInformation("Ambient Dark: the repository entry was removed and is not added again. To add it: {Url}", repository.ManifestUrl);
            return;
        }

        if (config.RepositoryAdded)
        {
            return;
        }

        config.RepositoryAdded = true;
        configSource.Save();
        logger.LogInformation("Ambient Dark: added the repository {Name} ({Url})", OwnRepository.Name, repository.ManifestUrl);
    }

    /// <summary>
    /// Takes the own entry out. Forgetting <see cref="PluginConfiguration.RepositoryAdded"/> lets it come back
    /// once it is needed and works again; an entry an admin had already removed stays removed.
    /// </summary>
    /// <returns><c>true</c> if an entry was removed.</returns>
    private bool Unlist(PluginConfiguration config)
    {
        if (!check.Repository.Remove())
        {
            return false;
        }

        if (config.RepositoryAdded)
        {
            config.RepositoryAdded = false;
            configSource.Save();
        }

        return true;
    }
}
