using System.Globalization;
using System.Net.Http.Json;
using System.Text.Json;
using Jellyfin.Extensions.Json;
using MediaBrowser.Common.Net;
using MediaBrowser.Common.Plugins;
using MediaBrowser.Model.Updates;

namespace Jellyfin.Plugin.AmbientDark.Repository;

/// <summary>
/// Checks the two things a repository that lists Ambient Dark needs: Jellyfin can download its manifest and use it,
/// and Jellyfin can write the plugin's meta.json, which it rewrites on every catalogue load while a repository
/// lists the plugin.
/// </summary>
public sealed class RepositoryCheck(IPluginManager pluginManager, IHttpClientFactory httpClientFactory, OwnRepository repository)
{
    private const string MetaFileName = "meta.json";
    private const string SecondsFormat = "0.#";

    private static readonly RepositoryProblem NotInManifest =
        new(RepositoryProblem.NotInManifest, "the manifest doesn't list Ambient Dark", []);

    // Jellyfin drops a package without versions, as if the manifest didn't list it.
    private static readonly RepositoryProblem NoVersion =
        new(RepositoryProblem.NoVersion, "the manifest lists Ambient Dark without a version", []);

    // The admin page waits for this check; Jellyfin's own catalogue load would wait much longer.
    private static readonly TimeSpan DefaultManifestTimeout = TimeSpan.FromSeconds(5);

    public OwnRepository Repository => repository;

    /// <summary>How long <see cref="ManifestProblemAsync"/> waits for the manifest (shorter in tests).</summary>
    internal TimeSpan ManifestTimeout { get; init; } = DefaultManifestTimeout;

    /// <summary>The plugin folder as Jellyfin sees it, or <c>null</c> if Jellyfin doesn't know the plugin.</summary>
    public string? PluginFolder => pluginManager.GetPlugin(Plugin.PluginId, null)?.Path;

    /// <summary>Why Jellyfin can't write the plugin's meta.json, or <c>null</c> if it can (or there is no folder).</summary>
    public string? MetaJsonProblem()
    {
        var folder = PluginFolder;
        if (string.IsNullOrEmpty(folder))
        {
            return null;
        }

        try
        {
            // Opening for writing checks the permission and leaves the content as it is.
            using var stream = new FileStream(Path.Combine(folder, MetaFileName), FileMode.Open, FileAccess.Write, FileShare.ReadWrite);
            return null;
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            return ex.Message;
        }
    }

    /// <summary>
    /// Downloads the manifest the way Jellyfin does (its default HTTP client and JSON settings).
    /// </summary>
    /// <returns>Why it can't be used, or <c>null</c> if it lists the plugin with at least one version.</returns>
    public async Task<RepositoryProblem?> ManifestProblemAsync(string url, CancellationToken cancellationToken)
    {
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(ManifestTimeout);
        try
        {
            var packages = await httpClientFactory.CreateClient(NamedClient.Default)
                .GetFromJsonAsync<PackageInfo[]>(new Uri(url), JsonDefaults.Options, timeout.Token)
                .ConfigureAwait(false);
            return ListingProblem(packages);
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            var seconds = ManifestTimeout.TotalSeconds.ToString(SecondsFormat, CultureInfo.InvariantCulture);
            return new RepositoryProblem(RepositoryProblem.NoAnswer, $"no answer within {seconds} seconds", [seconds]);
        }
        catch (Exception ex) when (ex is HttpRequestException or JsonException or UriFormatException or NotSupportedException)
        {
            return RepositoryProblem.Described(ex.Message);
        }
    }

    private static RepositoryProblem? ListingProblem(PackageInfo[]? packages)
    {
        var package = packages is null ? null : Array.Find(packages, candidate => candidate.Id == Plugin.PluginId);
        if (package is null)
        {
            return NotInManifest;
        }

        return package.Versions is { Count: > 0 } ? null : NoVersion;
    }
}
