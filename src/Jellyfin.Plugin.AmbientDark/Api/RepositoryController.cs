using System.Security.Cryptography;
using System.Text.Json;
using Jellyfin.Plugin.AmbientDark.Repository;
using MediaBrowser.Common.Api;
using MediaBrowser.Common.Plugins;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Jellyfin.Plugin.AmbientDark.Api;

/// <summary>The plugin's own repository: the manifest and its state for the admin page.</summary>
[ApiController]
public sealed class RepositoryController(IPluginManager pluginManager, RepositoryCheck check) : ControllerBase
{
    private const string JsonContentType = "application/json; charset=utf-8";

    private static readonly Lazy<string?> DllChecksum = new(() => Md5OfFile(typeof(Plugin).Assembly.Location));

    /// <summary>Anonymous: Jellyfin downloads it without signing in.</summary>
    [HttpGet(OwnRepository.ManifestRoute)]
    [AllowAnonymous]
    public IActionResult GetManifest()
    {
        var packages = RepositoryManifest.Create(pluginManager.GetPlugin(Plugin.PluginId, null), DllChecksum.Value);
        return Content(JsonSerializer.Serialize(packages), JsonContentType);
    }

    /// <summary>Whether the plugin is listed and whether Jellyfin can use the entry.</summary>
    [HttpGet("AmbientDark/repository")]
    [Authorize(Policy = Policies.RequiresElevation)]
    public async Task<ActionResult<RepositoryStatusDto>> GetStatus(CancellationToken cancellationToken)
    {
        var listedUrl = check.Repository.ListedUrl;
        var publicUrl = check.Repository.PublicRepositoryUrl;
        var urlInEffect = publicUrl ?? listedUrl;
        var problem = urlInEffect is null ? null : await check.ManifestProblemAsync(urlInEffect, cancellationToken).ConfigureAwait(false);
        return new RepositoryStatusDto
        {
            Listed = listedUrl is not null,
            ManifestUrl = listedUrl ?? check.Repository.ManifestUrl,
            PublicRepositoryUrl = publicUrl,
            ManifestError = problem?.Message,
            ManifestErrorCode = problem?.Code,
            ManifestErrorArgs = problem?.Args ?? [],
            MetaJsonError = check.MetaJsonProblem(),
            PluginFolder = check.PluginFolder,
        };
    }

    /// <summary>MD5 of a file as lowercase hex, the form plugin manifests use; <c>null</c> if there is no file.</summary>
    internal static string? Md5OfFile(string path)
    {
        if (!System.IO.File.Exists(path))
        {
            return null;
        }

        using var stream = System.IO.File.OpenRead(path);
        return Convert.ToHexStringLower(MD5.HashData(stream));
    }
}
