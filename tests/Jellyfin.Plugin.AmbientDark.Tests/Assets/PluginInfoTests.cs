using System.Text.Json;
using Jellyfin.Extensions.Json;
using Jellyfin.Plugin.AmbientDark.Tests.Helpers;
using MediaBrowser.Model.Updates;

namespace Jellyfin.Plugin.AmbientDark.Tests.Assets;

/// <summary>
/// <c>plugin-info.json</c> holds the package details that build.ps1 writes into meta.json and
/// tools/update-manifest.mjs into <c>manifest.json</c>, the plugin repository Jellyfin reads. These tests keep
/// both files in step with the plugin itself.
/// </summary>
[Collection(PluginCollection.Name)]
public sealed class PluginInfoTests : IDisposable
{
    private const string VersionPlaceholder = "{version}";
    private const string Md5Pattern = "^[0-9a-f]{32}$";

    private static readonly JsonElement Info = JsonSerializer.Deserialize<JsonElement>(
        File.ReadAllText(RepositoryPaths.Combine("plugin-info.json")));

    private readonly TestDirectory _directory = new();

    public void Dispose() => _directory.Dispose();

    private static string InfoField(string name) => Info.GetProperty(name).GetString() ?? string.Empty;

    private static PackageInfo[] ReadManifest()
    {
        var json = File.ReadAllText(RepositoryPaths.Combine("manifest.json"));
        return JsonSerializer.Deserialize<PackageInfo[]>(json, JsonDefaults.Options) ?? [];
    }

    [Fact]
    public void PluginInfo_MatchesThePlugin()
    {
        var plugin = TestPlugin.Create(_directory.Path);

        Assert.Equal(plugin.Id, Guid.Parse(InfoField("guid")));
        Assert.Equal(plugin.Name, InfoField("name"));
        Assert.Equal(plugin.Description, InfoField("description"));
    }

    [Fact]
    public void PluginInfo_ImageUrlIsThePictureInAssets()
    {
        var imagePath = InfoField("imagePath");

        Assert.True(File.Exists(RepositoryPaths.Combine("assets", imagePath)), $"assets/{imagePath} is missing");
        Assert.EndsWith("/main/assets/" + imagePath, InfoField("imageUrl"), StringComparison.Ordinal);
    }

    [Fact]
    public void PluginInfo_SourceUrlNamesTheZipBuildPs1Makes()
    {
        var sourceUrl = InfoField("sourceUrl");

        Assert.StartsWith("https://", sourceUrl, StringComparison.Ordinal);
        Assert.EndsWith($"/ambient-dark_{VersionPlaceholder}.zip", sourceUrl, StringComparison.Ordinal);
    }

    [Fact]
    public void Manifest_ReadsAsJellyfinRepositoryWithThePluginInfoDetails()
    {
        var package = Assert.Single(ReadManifest());

        Assert.Equal(Plugin.PluginId, package.Id);
        Assert.Equal(InfoField("name"), package.Name);
        Assert.Equal(InfoField("description"), package.Description);
        Assert.Equal(InfoField("overview"), package.Overview);
        Assert.Equal(InfoField("owner"), package.Owner);
        Assert.Equal(InfoField("category"), package.Category);
        Assert.Equal(InfoField("imageUrl"), package.ImageUrl);
    }

    [Fact]
    public void Manifest_EveryVersionPointsAtItsReleaseZip()
    {
        foreach (var version in ReadManifest().SelectMany(package => package.Versions))
        {
            var expectedUrl = InfoField("sourceUrl").Replace(VersionPlaceholder, version.Version, StringComparison.Ordinal);
            Assert.Equal(expectedUrl, version.SourceUrl);
            Assert.Matches(Md5Pattern, version.Checksum);
            Assert.False(string.IsNullOrWhiteSpace(version.Changelog), $"{version.Version} has no changelog");
        }
    }
}
