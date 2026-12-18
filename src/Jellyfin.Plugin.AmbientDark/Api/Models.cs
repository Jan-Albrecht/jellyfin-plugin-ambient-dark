using System.Text.Json.Serialization;
using Jellyfin.Plugin.AmbientDark.Avatars;
using Jellyfin.Plugin.AmbientDark.Configuration;

namespace Jellyfin.Plugin.AmbientDark.Api;

// Explicit JSON names keep the client scripts independent of Jellyfin's naming policy.

/// <summary>A gallery image for the pickers.</summary>
public sealed class AvatarDto
{
    [JsonPropertyName("id")]
    public string Id { get; init; } = string.Empty;

    /// <summary>The whole name as uploaded (file name without extension), e.g. <c>cars-red porsche</c>.</summary>
    [JsonPropertyName("label")]
    public string Label { get; init; } = string.Empty;

    /// <summary>Group display name (from the file name), or <c>null</c> for images without a group prefix.</summary>
    [JsonPropertyName("group")]
    public string? Group { get; init; }

    /// <summary>Text under the picture: the label without its group prefix.</summary>
    [JsonPropertyName("caption")]
    public string Caption { get; init; } = string.Empty;

    /// <summary>Server-relative URL; clients prefix it with the server address.</summary>
    [JsonPropertyName("url")]
    public string Url { get; init; } = string.Empty;

    public static AvatarDto From(AvatarEntry entry)
    {
        var name = AvatarGroups.Parse(entry.Label);
        return From(new GroupedAvatar(entry, name.Group, name.Caption));
    }

    public static AvatarDto From(GroupedAvatar avatar) => new()
    {
        Id = avatar.Entry.Id,
        Label = avatar.Entry.Label,
        Group = avatar.Group,
        Caption = avatar.Caption,
        Url = "AmbientDark/avatars/" + avatar.Entry.Id,
    };
}

/// <summary>New gallery order from the admin page.</summary>
public sealed class AvatarOrderRequest
{
    [JsonPropertyName("ids")]
    public IReadOnlyList<string> Ids { get; init; } = [];
}

/// <summary>
/// A refused request: <see cref="Code"/> names the reason for the settings page, which words it in the admin's
/// language; <see cref="Message"/> is the English text for every other caller.
/// </summary>
public sealed class ErrorDto
{
    [JsonPropertyName("code")]
    public string Code { get; init; } = string.Empty;

    [JsonPropertyName("message")]
    public string Message { get; init; } = string.Empty;
}

/// <summary>Which client features <c>ambient-dark.js</c> should start.</summary>
public sealed class ClientConfigDto
{
    [JsonPropertyName("enableAvatarGallery")]
    public bool EnableAvatarGallery { get; init; }

    [JsonPropertyName("allowOwnUploads")]
    public bool AllowOwnUploads { get; init; }

    [JsonPropertyName("enableAlphaHighlight")]
    public bool EnableAlphaHighlight { get; init; }

    [JsonPropertyName("alphaClickJumps")]
    public bool AlphaClickJumps { get; init; }

    [JsonPropertyName("forceNoPagination")]
    public bool ForceNoPagination { get; init; }

    [JsonPropertyName("fitTileNames")]
    public bool FitTileNames { get; init; }

    /// <summary>The library tile design (<see cref="LibraryTileDesigns"/>): the script fits names in its font.</summary>
    [JsonPropertyName("tileDesign")]
    public string TileDesign { get; init; } = LibraryTileDesigns.Glow;

    public static ClientConfigDto From(PluginConfiguration config) => new()
    {
        EnableAvatarGallery = config.EnableAvatarGallery,
        AllowOwnUploads = config.AllowOwnUploads,
        EnableAlphaHighlight = config.EnableAlphaHighlight,
        AlphaClickJumps = config.AlphaClickJumps,
        ForceNoPagination = config.ForceNoPagination,
        FitTileNames = ClientFeatures.FitTileNames(config),
        TileDesign = LibraryTileDesigns.Resolve(config.LibraryTileDesign),
    };
}

/// <summary>Status box on the admin page.</summary>
public sealed class StatusDto
{
    [JsonPropertyName("version")]
    public string Version { get; init; } = string.Empty;

    [JsonPropertyName("injectionMode")]
    public string InjectionMode { get; init; } = string.Empty;

    [JsonPropertyName("flashFixActive")]
    public bool FlashFixActive { get; init; }

    [JsonPropertyName("scriptActive")]
    public bool ScriptActive { get; init; }

    [JsonPropertyName("lastError")]
    public string? LastError { get; init; }

    [JsonPropertyName("lastServedUtc")]
    public DateTimeOffset? LastServedUtc { get; init; }
}

/// <summary>The repository that lists Ambient Dark, for the status box.</summary>
public sealed class RepositoryStatusDto
{
    [JsonPropertyName("listed")]
    public bool Listed { get; init; }

    /// <summary>The listed entry's URL, else the URL the plugin would add.</summary>
    [JsonPropertyName("manifestUrl")]
    public string ManifestUrl { get; init; } = string.Empty;

    /// <summary>The public Ambient Dark repository's URL if it is listed (then the own entry isn't needed), else <c>null</c>.</summary>
    [JsonPropertyName("publicRepositoryUrl")]
    public string? PublicRepositoryUrl { get; init; }

    /// <summary>
    /// Why the manifest in effect (the public repository's, else the listed own one) doesn't work, or <c>null</c>.
    /// </summary>
    [JsonPropertyName("manifestError")]
    public string? ManifestError { get; init; }

    /// <summary>
    /// The code of <see cref="ManifestError"/> if the settings page words it itself
    /// (<see cref="Repository.RepositoryProblem.Code"/>), else <c>null</c>.
    /// </summary>
    [JsonPropertyName("manifestErrorCode")]
    public string? ManifestErrorCode { get; init; }

    /// <summary>The values of the placeholders in the settings page's text for <see cref="ManifestErrorCode"/>.</summary>
    [JsonPropertyName("manifestErrorArgs")]
    public IReadOnlyList<string> ManifestErrorArgs { get; init; } = [];

    /// <summary>Why Jellyfin can't write the plugin's meta.json, or <c>null</c>.</summary>
    [JsonPropertyName("metaJsonError")]
    public string? MetaJsonError { get; init; }

    /// <summary>The plugin folder as Jellyfin sees it.</summary>
    [JsonPropertyName("pluginFolder")]
    public string? PluginFolder { get; init; }
}
