using System.Text.Json;
using Jellyfin.Extensions.Json;
using Jellyfin.Plugin.AmbientDark.Repository;
using MediaBrowser.Common.Plugins;
using MediaBrowser.Model.Updates;

namespace Jellyfin.Plugin.AmbientDark.Tests.Repository;

public sealed class RepositoryManifestTests
{
    private const string Checksum = "0b50e190df2d0f4e20b39203df8672e6";

    internal static LocalPlugin InstalledPlugin(string changelog = "", string path = "plugins/AmbientDark_1.0.0.0") => new(
        path,
        true,
        new PluginManifest
        {
            Id = Plugin.PluginId,
            Name = "Ambient Dark",
            Description = "Ambient Dark theme, avatar gallery and web extras",
            Overview = "Ambient Dark theme without flash, avatar gallery, A-Z highlight",
            Owner = "Jan Albrecht",
            Category = "General",
            Changelog = changelog,
            TargetAbi = "12.1.0.0",
            Timestamp = new DateTime(2026, 12, 5, 18, 48, 16, DateTimeKind.Utc),
            Version = "1.0.0.0",
        });

    [Fact]
    public void Create_NoPlugin_IsEmpty()
    {
        Assert.Empty(RepositoryManifest.Create(null, Checksum));
    }

    [Fact]
    public void Create_ListsTheInstalledPluginWithItsVersion()
    {
        var package = Assert.Single(RepositoryManifest.Create(InstalledPlugin(), Checksum));

        Assert.Equal(Plugin.PluginId.ToString(), package.Guid);
        Assert.Equal("Ambient Dark", package.Name);
        Assert.Equal("Jan Albrecht", package.Owner);
        Assert.Equal("General", package.Category);
        Assert.Equal("Ambient Dark theme without flash, avatar gallery, A-Z highlight", package.Overview);
        var version = Assert.Single(package.Versions);
        Assert.Equal("1.0.0.0", version.Version);
        Assert.Equal("12.1.0.0", version.TargetAbi);
        Assert.Equal(Checksum, version.Checksum);
        Assert.Equal("2026-12-05T18:48:16Z", version.Timestamp);
        Assert.Null(version.Changelog);
    }

    [Fact]
    public void Create_KeepsAChangelogFromMetaJson()
    {
        var version = RepositoryManifest.Create(InstalledPlugin("Fixes."), null)[0].Versions[0];

        Assert.Equal("Fixes.", version.Changelog);
        Assert.Null(version.Checksum);
    }

    [Fact]
    public void Create_NoTimestamp_LeavesItOut()
    {
        var plugin = InstalledPlugin();
        plugin.Manifest.Timestamp = default;

        Assert.Null(RepositoryManifest.Create(plugin, Checksum)[0].Versions[0].Timestamp);
    }

    [Fact]
    public void Json_UsesTheManifestNamesAndNoDownload()
    {
        var json = JsonSerializer.Serialize(RepositoryManifest.Create(InstalledPlugin(), null));

        Assert.StartsWith("[{\"guid\":\"565ef841-7f04-45ca-959b-3e0efd29738d\",\"name\":\"Ambient Dark\"", json, StringComparison.Ordinal);
        Assert.Contains("\"targetAbi\":\"12.1.0.0\"", json, StringComparison.Ordinal);
        Assert.DoesNotContain("sourceUrl", json, StringComparison.Ordinal);
        Assert.DoesNotContain("imageUrl", json, StringComparison.Ordinal);
        Assert.DoesNotContain("checksum", json, StringComparison.Ordinal);
    }

    [Fact]
    public void Json_IsReadByJellyfinsOwnModel()
    {
        var json = JsonSerializer.Serialize(RepositoryManifest.Create(InstalledPlugin(), Checksum));

        // InstallationManager.GetPackages reads repository manifests exactly like this.
        var packages = JsonSerializer.Deserialize<PackageInfo[]>(json, JsonDefaults.Options)!;

        var package = Assert.Single(packages);
        Assert.Equal(Plugin.PluginId, package.Id);
        Assert.Equal("Ambient Dark", package.Name);
        var version = Assert.Single(package.Versions);
        Assert.Equal(new Version(1, 0, 0, 0), version.VersionNumber);
        Assert.Equal("12.1.0.0", version.TargetAbi);
        Assert.Equal(Checksum, version.Checksum);
        Assert.Null(version.SourceUrl);
    }
}
