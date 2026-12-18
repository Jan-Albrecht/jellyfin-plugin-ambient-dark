using System.Net;
using System.Text;
using System.Text.Json;
using Jellyfin.Plugin.AmbientDark.Repository;
using Jellyfin.Plugin.AmbientDark.Tests.Helpers;
using MediaBrowser.Common.Net;
using MediaBrowser.Common.Plugins;
using MediaBrowser.Model.Configuration;
using Moq;

namespace Jellyfin.Plugin.AmbientDark.Tests.Repository;

public sealed class RepositoryCheckTests : IDisposable
{
    private const string Url = "http://localhost:8096/" + OwnRepository.ManifestRoute;
    private const string MetaContent = "{\"name\":\"Ambient Dark\"}";

    private readonly TestDirectory _directory = new();
    private readonly Mock<IPluginManager> _plugins = new();

    public void Dispose() => _directory.Dispose();

    private static Task<HttpResponseMessage> Answer(HttpStatusCode status, string body) =>
        Task.FromResult(new HttpResponseMessage(status) { Content = new StringContent(body, Encoding.UTF8, "application/json") });

    private static string ManifestJson() => JsonSerializer.Serialize(RepositoryManifest.Create(RepositoryManifestTests.InstalledPlugin(), null));

    private RepositoryCheck Create(FakeHttpHandler http, Mock<IHttpClientFactory>? factory = null) =>
        new(_plugins.Object, (factory ?? http.CreateFactory()).Object, new OwnRepository(ServerConfigMock.Create(new ServerConfiguration()).Object));

    private RepositoryCheck CreateWithAnswer(HttpStatusCode status, string body) =>
        Create(new FakeHttpHandler((_, _) => Answer(status, body)));

    private string Install(string? metaContent)
    {
        if (metaContent is not null)
        {
            _directory.WriteFile("meta.json", metaContent);
        }

        _plugins.Setup(p => p.GetPlugin(Plugin.PluginId, null)).Returns(RepositoryManifestTests.InstalledPlugin(path: _directory.Path));
        return _directory.Combine("meta.json");
    }

    [Fact]
    public void PluginUnknownToJellyfin_HasNoFolderAndNothingToWrite()
    {
        var check = CreateWithAnswer(HttpStatusCode.OK, "[]");

        Assert.Null(check.PluginFolder);
        Assert.Null(check.MetaJsonProblem());
    }

    [Fact]
    public void MetaJsonProblem_Writable_IsNullAndLeavesTheFile()
    {
        var meta = Install(MetaContent);

        Assert.Null(CreateWithAnswer(HttpStatusCode.OK, "[]").MetaJsonProblem());

        Assert.Equal(MetaContent, File.ReadAllText(meta));
    }

    [Fact]
    public void MetaJsonProblem_ReadOnly_SaysWhy()
    {
        File.SetAttributes(Install(MetaContent), FileAttributes.ReadOnly);

        Assert.False(string.IsNullOrEmpty(CreateWithAnswer(HttpStatusCode.OK, "[]").MetaJsonProblem()));
    }

    [Fact]
    public void MetaJsonProblem_Missing_SaysWhy()
    {
        Install(null);

        Assert.False(string.IsNullOrEmpty(CreateWithAnswer(HttpStatusCode.OK, "[]").MetaJsonProblem()));
    }

    [Fact]
    public async Task ManifestProblem_ManifestListsThePlugin_IsNull()
    {
        var http = new FakeHttpHandler((_, _) => Answer(HttpStatusCode.OK, ManifestJson()));
        var factory = http.CreateFactory();

        Assert.Null(await Create(http, factory).ManifestProblemAsync(Url, CancellationToken.None));

        Assert.Equal([new Uri(Url)], http.RequestedUrls);
        factory.Verify(f => f.CreateClient(NamedClient.Default), Times.Once);
    }

    [Theory]
    [InlineData("[]")]
    [InlineData("null")]
    [InlineData("[{\"guid\":\"00000000-0000-0000-0000-000000000001\",\"name\":\"Other\",\"versions\":[]}]")]
    public async Task ManifestProblem_PluginNotInManifest_SaysSo(string body)
    {
        var problem = await CreateWithAnswer(HttpStatusCode.OK, body).ManifestProblemAsync(Url, CancellationToken.None);

        Assert.Equal(RepositoryProblem.NotInManifest, problem!.Code);
        Assert.Equal("the manifest doesn't list Ambient Dark", problem.Message);
        Assert.Empty(problem.Args);
    }

    [Fact]
    public async Task ManifestProblem_PluginWithoutVersions_SaysSoBecauseJellyfinDropsIt()
    {
        var body = $"[{{\"guid\":\"{Plugin.PluginId}\",\"name\":\"Ambient Dark\",\"versions\":[]}}]";

        var problem = await CreateWithAnswer(HttpStatusCode.OK, body).ManifestProblemAsync(Url, CancellationToken.None);

        Assert.Equal(RepositoryProblem.NoVersion, problem!.Code);
        Assert.Equal("the manifest lists Ambient Dark without a version", problem.Message);
    }

    [Fact]
    public async Task ManifestProblem_HttpError_GivesTheStatus()
    {
        var problem = await CreateWithAnswer(HttpStatusCode.NotFound, string.Empty).ManifestProblemAsync(Url, CancellationToken.None);

        Assert.Null(problem!.Code);
        Assert.Contains("404", problem.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task ManifestProblem_NotJson_SaysWhy()
    {
        Assert.NotNull(await CreateWithAnswer(HttpStatusCode.OK, "<html>sign in</html>").ManifestProblemAsync(Url, CancellationToken.None));
    }

    [Fact]
    public async Task ManifestProblem_ConnectionRefused_GivesTheReason()
    {
        var check = Create(new FakeHttpHandler((_, _) => throw new HttpRequestException("Connection refused (localhost:8096)")));

        var problem = await check.ManifestProblemAsync(Url, CancellationToken.None);

        Assert.Null(problem!.Code);
        Assert.Equal("Connection refused (localhost:8096)", problem.Message);
        Assert.Empty(problem.Args);
    }

    [Fact]
    public async Task ManifestProblem_BadUrl_SaysWhy()
    {
        Assert.NotNull(await CreateWithAnswer(HttpStatusCode.OK, "[]").ManifestProblemAsync("not a url", CancellationToken.None));
    }

    [Fact]
    public async Task ManifestProblem_NoAnswer_GivesUpAfterTheTimeout()
    {
        var http = new FakeHttpHandler(async (_, token) =>
        {
            await Task.Delay(Timeout.Infinite, token);
            return new HttpResponseMessage(HttpStatusCode.OK);
        });
        var check = new RepositoryCheck(_plugins.Object, http.CreateFactory().Object, new OwnRepository(ServerConfigMock.Create(new ServerConfiguration()).Object))
        {
            ManifestTimeout = TimeSpan.FromMilliseconds(100),
        };

        var problem = await check.ManifestProblemAsync(Url, CancellationToken.None);

        Assert.Equal(RepositoryProblem.NoAnswer, problem!.Code);
        Assert.Equal("no answer within 0.1 seconds", problem.Message);
        Assert.Equal(["0.1"], problem.Args);
    }

    [Fact]
    public async Task ManifestProblem_CallerCancels_IsNotReportedAsAProblem()
    {
        var http = new FakeHttpHandler(async (_, token) =>
        {
            await Task.Delay(Timeout.Infinite, token);
            return new HttpResponseMessage(HttpStatusCode.OK);
        });
        using var cancel = new CancellationTokenSource();
        await cancel.CancelAsync();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => Create(http).ManifestProblemAsync(Url, cancel.Token));
    }
}
