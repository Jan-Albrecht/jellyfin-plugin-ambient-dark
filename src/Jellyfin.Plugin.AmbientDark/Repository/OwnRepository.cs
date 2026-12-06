using System.Globalization;
using MediaBrowser.Common.Net;
using MediaBrowser.Controller.Configuration;
using MediaBrowser.Model.Updates;

namespace Jellyfin.Plugin.AmbientDark.Repository;

/// <summary>
/// The plugin's entry in Dashboard → Plugins → Repositories. It points at the manifest the plugin serves
/// itself, so Jellyfin finds an Ambient Dark installed by hand in a repository and its plugin page shows no
/// "error while getting the plugin details from the repository" warning. Once the public Ambient Dark repository
/// is listed, the entry isn't needed.
/// </summary>
public sealed class OwnRepository(IServerConfigurationManager configurationManager)
{
    public const string Name = "Ambient Dark (this server)";

    /// <summary>Route of the manifest, relative to the server's base URL.</summary>
    public const string ManifestRoute = "AmbientDark/repository/manifest.json";

    /// <summary>Part of the public Ambient Dark repository's address (the GitHub project's name); case is ignored.</summary>
    public const string PublicRepositoryMarker = "jellyfin-plugin-ambient-dark";

    // Jellyfin downloads the manifest itself, so it asks its own HTTP port on the loopback interface.
    private const string LoopbackHost = "localhost";

    /// <summary>The URL Jellyfin downloads the manifest from: its own port and base URL.</summary>
    public string ManifestUrl
    {
        get
        {
            var network = configurationManager.GetNetworkConfiguration();
            var baseUrl = (network.BaseUrl ?? string.Empty).Trim('/');
            var basePath = baseUrl.Length == 0 ? string.Empty : baseUrl + "/";
            var port = network.InternalHttpPort.ToString(CultureInfo.InvariantCulture);
            return $"http://{LoopbackHost}:{port}/{basePath}{ManifestRoute}";
        }
    }

    /// <summary>The URL of the first entry that points at the manifest, or <c>null</c> if none does.</summary>
    public string? ListedUrl => Array.Find(Repositories, IsOwn)?.Url;

    /// <summary>
    /// The URL of an enabled entry for the public Ambient Dark repository, or <c>null</c>. That repository lists Ambient Dark
    /// with its downloads, so the plugin's own entry isn't needed next to it.
    /// </summary>
    public string? PublicRepositoryUrl => Array.Find(Repositories, IsPublic)?.Url;

    /// <summary>
    /// Keeps the plugin's own entry pointing at the current port and base URL, and adds the entry when
    /// it is missing and <paramref name="addIfMissing"/> is set.
    /// </summary>
    /// <returns><c>true</c> if an entry points at the manifest afterwards.</returns>
    public bool Ensure(bool addIfMissing)
    {
        var repositories = Repositories;
        var existing = Array.Find(repositories, IsOwn);
        if (existing is not null)
        {
            UpdateUrl(existing);
            return true;
        }

        if (!addIfMissing)
        {
            return false;
        }

        Save([.. repositories, new RepositoryInfo { Name = Name, Url = ManifestUrl, Enabled = true }]);
        return true;
    }

    /// <summary>
    /// Removes every entry that points at the manifest: on uninstall the manifest goes away with the plugin, and
    /// next to the public repository the entry isn't needed.
    /// </summary>
    /// <returns><c>true</c> if an entry was removed.</returns>
    public bool Remove()
    {
        var repositories = Repositories;
        var kept = Array.FindAll(repositories, repository => !IsOwn(repository));
        if (kept.Length == repositories.Length)
        {
            return false;
        }

        Save(kept);
        return true;
    }

    private RepositoryInfo[] Repositories => configurationManager.Configuration.PluginRepositories;

    private static bool IsOwn(RepositoryInfo repository) =>
        repository.Url?.EndsWith("/" + ManifestRoute, StringComparison.OrdinalIgnoreCase) == true;

    // Jellyfin skips disabled repositories, so a disabled entry lists nothing.
    private static bool IsPublic(RepositoryInfo repository) =>
        repository.Enabled
        && !IsOwn(repository)
        && repository.Url?.Contains(PublicRepositoryMarker, StringComparison.OrdinalIgnoreCase) == true;

    private void UpdateUrl(RepositoryInfo entry)
    {
        // Only the plugin's own entry follows the port; one an admin added by hand is left as it is.
        var url = ManifestUrl;
        if (entry.Name != Name || entry.Url == url)
        {
            return;
        }

        entry.Url = url;
        configurationManager.SaveConfiguration();
    }

    private void Save(RepositoryInfo[] repositories)
    {
        configurationManager.Configuration.PluginRepositories = repositories;
        configurationManager.SaveConfiguration();
    }
}
