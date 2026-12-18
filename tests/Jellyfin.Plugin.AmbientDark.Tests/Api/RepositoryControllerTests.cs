using System.Text.Json;
using Jellyfin.Plugin.AmbientDark.Api;
using Jellyfin.Plugin.AmbientDark.Repository;
using Jellyfin.Plugin.AmbientDark.Tests.Helpers;
using Jellyfin.Plugin.AmbientDark.Tests.Repository;
using MediaBrowser.Common.Plugins;
using MediaBrowser.Model.Configuration;
using MediaBrowser.Model.Updates;
using Microsoft.AspNetCore.Mvc;
using Moq;

namespace Jellyfin.Plugin.AmbientDark.Tests.Api;

public sealed class RepositoryControllerTests : IDisposable
{
    private readonly TestDirectory _directory = new();
    private readonly ServerConfiguration _server = new();
    private readonly Mock<IPluginManager> _plugins = new();
    private readonly FakeHttpHandler _http;
    private readonly RepositoryController _controller;

    public RepositoryControllerTests()
    {
        _http = new FakeHttpHandler((_, _) => Task.FromResult(JsonAnswer(RepositoryManifest.Create(RepositoryManifestTests.InstalledPlugin(), null))));
        var check = new RepositoryCheck(_plugins.Object, _http.CreateFactory().Object, new OwnRepository(ServerConfigMock.Create(_server).Object));
        _controller = new RepositoryController(_plugins.Object, check);
    }

    private static HttpResponseMessage JsonAnswer(object value) => new(System.Net.HttpStatusCode.OK)
    {
        Content = new StringContent(JsonSerializer.Serialize(value), System.Text.Encoding.UTF8, "application/json"),
    };

    public void Dispose() => _directory.Dispose();

    [Fact]
    public void GetManifest_ListsTheInstalledPluginAsJson()
    {
        _plugins.Setup(p => p.GetPlugin(Plugin.PluginId, null)).Returns(RepositoryManifestTests.InstalledPlugin());

        var result = Assert.IsType<ContentResult>(_controller.GetManifest());

        Assert.Equal("application/json; charset=utf-8", result.ContentType);
        var package = Assert.Single(JsonSerializer.Deserialize<ManifestPackage[]>(result.Content!)!);
        Assert.Equal("1.0.0.0", Assert.Single(package.Versions).Version);
        Assert.Matches("^[0-9a-f]{32}$", package.Versions[0].Checksum!);
    }

    [Fact]
    public void GetManifest_PluginUnknownToJellyfin_IsAnEmptyList()
    {
        var result = Assert.IsType<ContentResult>(_controller.GetManifest());

        Assert.Equal("[]", result.Content);
    }

    [Fact]
    public async Task GetStatus_NotListed_GivesTheUrlToAddAndDownloadsNothing()
    {
        var status = (await _controller.GetStatus(CancellationToken.None)).Value!;

        Assert.False(status.Listed);
        Assert.Equal("http://localhost:8096/" + OwnRepository.ManifestRoute, status.ManifestUrl);
        Assert.Null(status.ManifestError);
        Assert.Empty(_http.RequestedUrls);
    }

    [Fact]
    public async Task GetStatus_Listed_LoadsTheListedManifest()
    {
        const string listedUrl = "http://192.0.2.5:8096/" + OwnRepository.ManifestRoute;
        _server.PluginRepositories = [new RepositoryInfo { Name = "Mine", Url = listedUrl }];

        var status = (await _controller.GetStatus(CancellationToken.None)).Value!;

        Assert.True(status.Listed);
        Assert.Equal(listedUrl, status.ManifestUrl);
        Assert.Null(status.ManifestError);
        Assert.Equal([new Uri(listedUrl)], _http.RequestedUrls);
    }

    [Fact]
    public async Task GetStatus_PublicRepositoryListed_LoadsThatManifestInstead()
    {
        const string ownUrl = "http://localhost:8096/" + OwnRepository.ManifestRoute;
        const string publicUrl = "https://raw.githubusercontent.com/Someone/jellyfin-plugin-ambient-dark/main/manifest.json";
        _server.PluginRepositories =
        [
            new RepositoryInfo { Name = OwnRepository.Name, Url = ownUrl },
            new RepositoryInfo { Name = "Ambient Dark", Url = publicUrl, Enabled = true },
        ];

        var status = (await _controller.GetStatus(CancellationToken.None)).Value!;

        Assert.True(status.Listed);
        Assert.Equal(publicUrl, status.PublicRepositoryUrl);
        Assert.Null(status.ManifestError);
        Assert.Equal([new Uri(publicUrl)], _http.RequestedUrls);
    }

    // The settings page words the problems it knows by their code, in the admin's language.
    [Fact]
    public async Task GetStatus_ManifestWithoutThePlugin_GivesTheProblemWithItsCode()
    {
        const string listedUrl = "http://192.0.2.5:8096/" + OwnRepository.ManifestRoute;
        _server.PluginRepositories = [new RepositoryInfo { Name = "Mine", Url = listedUrl }];
        var http = new FakeHttpHandler((_, _) => Task.FromResult(JsonAnswer(Array.Empty<object>())));
        var check = new RepositoryCheck(_plugins.Object, http.CreateFactory().Object, new OwnRepository(ServerConfigMock.Create(_server).Object));

        var status = (await new RepositoryController(_plugins.Object, check).GetStatus(CancellationToken.None)).Value!;

        Assert.Equal("the manifest doesn't list Ambient Dark", status.ManifestError);
        Assert.Equal(RepositoryProblem.NotInManifest, status.ManifestErrorCode);
        Assert.Empty(status.ManifestErrorArgs);
    }

    [Fact]
    public async Task GetStatus_WorkingManifest_HasNoProblemCode()
    {
        _server.PluginRepositories = [new RepositoryInfo { Name = "Mine", Url = "http://192.0.2.5:8096/" + OwnRepository.ManifestRoute }];

        var status = (await _controller.GetStatus(CancellationToken.None)).Value!;

        Assert.Null(status.ManifestErrorCode);
        Assert.Empty(status.ManifestErrorArgs);
    }

    [Fact]
    public async Task GetStatus_ReportsTheMetaJsonProblemAndFolder()
    {
        _plugins.Setup(p => p.GetPlugin(Plugin.PluginId, null)).Returns(RepositoryManifestTests.InstalledPlugin(path: _directory.Path));

        var status = (await _controller.GetStatus(CancellationToken.None)).Value!;

        Assert.Equal(_directory.Path, status.PluginFolder);
        Assert.NotNull(status.MetaJsonError);
    }

    [Fact]
    public void Md5OfFile_IsLowercaseHex()
    {
        var path = _directory.WriteFile("plugin.dll", "abc");

        Assert.Equal("900150983cd24fb0d6963f7d28e17f72", RepositoryController.Md5OfFile(path));
    }

    [Fact]
    public void Md5OfFile_NoFile_IsNull()
    {
        Assert.Null(RepositoryController.Md5OfFile(_directory.Combine("missing.dll")));
        Assert.Null(RepositoryController.Md5OfFile(string.Empty));
    }
}
