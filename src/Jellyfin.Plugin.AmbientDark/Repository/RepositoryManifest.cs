using System.Globalization;
using System.Text.Json.Serialization;
using MediaBrowser.Common.Plugins;

namespace Jellyfin.Plugin.AmbientDark.Repository;

/// <summary>
/// The manifest of the plugin's own repository: the format Jellyfin reads from any plugin
/// repository, with one package, the installed plugin, and one version, the installed one. It is built from
/// Jellyfin's record of the installed plugin (its meta.json), so it always matches what is installed.
/// </summary>
/// <remarks>
/// There is no <c>sourceUrl</c>: the only version listed is already installed, so Jellyfin never downloads
/// anything from this repository and has no zip to check against a checksum. There is no <c>imageUrl</c>
/// either: Jellyfin shows the picture from the plugin folder for an installed plugin.
/// </remarks>
public static class RepositoryManifest
{
    private const string TimestampFormat = "yyyy-MM-ddTHH:mm:ssZ";

    /// <param name="plugin">The installed plugin, or <c>null</c> if Jellyfin doesn't know it (empty manifest).</param>
    /// <param name="checksum">MD5 of the plugin dll, or <c>null</c>.</param>
    public static IReadOnlyList<ManifestPackage> Create(LocalPlugin? plugin, string? checksum)
    {
        if (plugin is null)
        {
            return [];
        }

        var manifest = plugin.Manifest;
        var version = new ManifestVersion
        {
            Version = plugin.Version.ToString(),
            Changelog = NullIfEmpty(manifest.Changelog),
            TargetAbi = NullIfEmpty(manifest.TargetAbi),
            Checksum = checksum,
            Timestamp = manifest.Timestamp == default ? null : manifest.Timestamp.ToUniversalTime().ToString(TimestampFormat, CultureInfo.InvariantCulture),
        };
        return
        [
            new ManifestPackage
            {
                Guid = plugin.Id.ToString(),
                Name = plugin.Name,
                Description = manifest.Description ?? string.Empty,
                Overview = manifest.Overview ?? string.Empty,
                Owner = manifest.Owner ?? string.Empty,
                Category = manifest.Category ?? string.Empty,
                Versions = [version],
            },
        ];
    }

    private static string? NullIfEmpty(string? value) => string.IsNullOrEmpty(value) ? null : value;
}

/// <summary>A package in a repository manifest.</summary>
public sealed class ManifestPackage
{
    [JsonPropertyName("guid")]
    public string Guid { get; init; } = string.Empty;

    [JsonPropertyName("name")]
    public string Name { get; init; } = string.Empty;

    [JsonPropertyName("description")]
    public string Description { get; init; } = string.Empty;

    [JsonPropertyName("overview")]
    public string Overview { get; init; } = string.Empty;

    [JsonPropertyName("owner")]
    public string Owner { get; init; } = string.Empty;

    [JsonPropertyName("category")]
    public string Category { get; init; } = string.Empty;

    [JsonPropertyName("versions")]
    public IReadOnlyList<ManifestVersion> Versions { get; init; } = [];
}

/// <summary>A version of a package in a repository manifest.</summary>
public sealed class ManifestVersion
{
    [JsonPropertyName("version")]
    public string Version { get; init; } = string.Empty;

    [JsonPropertyName("changelog")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? Changelog { get; init; }

    [JsonPropertyName("targetAbi")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? TargetAbi { get; init; }

    [JsonPropertyName("checksum")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? Checksum { get; init; }

    [JsonPropertyName("timestamp")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? Timestamp { get; init; }
}
