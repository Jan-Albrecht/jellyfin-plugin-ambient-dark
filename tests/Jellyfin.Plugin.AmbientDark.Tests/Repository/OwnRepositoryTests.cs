using Jellyfin.Plugin.AmbientDark.Repository;
using Jellyfin.Plugin.AmbientDark.Tests.Helpers;
using MediaBrowser.Common.Net;
using MediaBrowser.Controller.Configuration;
using MediaBrowser.Model.Configuration;
using MediaBrowser.Model.Updates;
using Moq;

namespace Jellyfin.Plugin.AmbientDark.Tests.Repository;

public sealed class OwnRepositoryTests
{
    private const string DefaultUrl = "http://localhost:8096/" + OwnRepository.ManifestRoute;

    private static readonly RepositoryInfo Stable = new() { Name = "Jellyfin Stable", Url = "https://repo.jellyfin.org/files/plugin/manifest.json", Enabled = true };

    private readonly ServerConfiguration _server = new() { PluginRepositories = [Stable] };
    private readonly NetworkConfiguration _network = new();
    private readonly Mock<IServerConfigurationManager> _manager;
    private readonly OwnRepository _repository;

    public OwnRepositoryTests()
    {
        _manager = ServerConfigMock.Create(_server, _network);
        _repository = new OwnRepository(_manager.Object);
    }

    [Theory]
    [InlineData(8096, "", DefaultUrl)]
    [InlineData(8096, "/jellyfin", "http://localhost:8096/jellyfin/" + OwnRepository.ManifestRoute)]
    [InlineData(30013, "media/", "http://localhost:30013/media/" + OwnRepository.ManifestRoute)]
    public void ManifestUrl_UsesTheServersOwnPortAndBaseUrl(int port, string baseUrl, string expected)
    {
        _network.InternalHttpPort = port;
        _network.BaseUrl = baseUrl;

        Assert.Equal(expected, _repository.ManifestUrl);
    }

    [Fact]
    public void Ensure_Missing_AddsTheEntryAfterTheOthersAndSaves()
    {
        Assert.True(_repository.Ensure(addIfMissing: true));

        Assert.Collection(
            _server.PluginRepositories,
            repository => Assert.Same(Stable, repository),
            repository =>
            {
                Assert.Equal(OwnRepository.Name, repository.Name);
                Assert.Equal(DefaultUrl, repository.Url);
                Assert.True(repository.Enabled);
            });
        Assert.Equal(DefaultUrl, _repository.ListedUrl);
        _manager.Verify(m => m.SaveConfiguration(), Times.Once);
    }

    [Fact]
    public void Ensure_MissingAndNotToBeAdded_ChangesNothing()
    {
        Assert.False(_repository.Ensure(addIfMissing: false));

        Assert.Equal([Stable], _server.PluginRepositories);
        Assert.Null(_repository.ListedUrl);
        _manager.Verify(m => m.SaveConfiguration(), Times.Never);
    }

    [Fact]
    public void Ensure_Listed_DoesNotAddASecondEntry()
    {
        _repository.Ensure(addIfMissing: true);

        Assert.True(_repository.Ensure(addIfMissing: true));

        Assert.Equal(2, _server.PluginRepositories.Length);
        _manager.Verify(m => m.SaveConfiguration(), Times.Once);
    }

    [Fact]
    public void Ensure_PortChanged_MovesTheOwnEntry()
    {
        _repository.Ensure(addIfMissing: true);
        _network.InternalHttpPort = 8097;

        Assert.True(_repository.Ensure(addIfMissing: false));

        Assert.Equal("http://localhost:8097/" + OwnRepository.ManifestRoute, _server.PluginRepositories[1].Url);
        _manager.Verify(m => m.SaveConfiguration(), Times.Exactly(2));
    }

    [Fact]
    public void Ensure_EntryAddedByHand_IsLeftAsItIs()
    {
        var handMade = new RepositoryInfo { Name = "Mine", Url = "http://192.0.2.5:8096/" + OwnRepository.ManifestRoute.ToUpperInvariant(), Enabled = true };
        _server.PluginRepositories = [Stable, handMade];

        Assert.True(_repository.Ensure(addIfMissing: true));

        Assert.Equal([Stable, handMade], _server.PluginRepositories);
        Assert.Equal("http://192.0.2.5:8096/" + OwnRepository.ManifestRoute.ToUpperInvariant(), handMade.Url);
        _manager.Verify(m => m.SaveConfiguration(), Times.Never);
    }

    [Fact]
    public void Remove_DropsEveryEntryForTheManifestAndKeepsTheRest()
    {
        var handMade = new RepositoryInfo { Name = "Mine", Url = "http://192.0.2.5:8096/" + OwnRepository.ManifestRoute };
        _server.PluginRepositories = [handMade, Stable, new RepositoryInfo { Name = OwnRepository.Name, Url = DefaultUrl }];

        Assert.True(_repository.Remove());

        Assert.Equal([Stable], _server.PluginRepositories);
        _manager.Verify(m => m.SaveConfiguration(), Times.Once);
    }

    [Fact]
    public void PublicRepositoryUrl_FindsTheEnabledPublicEntryWhateverTheCase()
    {
        const string publicUrl = "https://raw.githubusercontent.com/Someone/Jellyfin-Plugin-Ambient-Dark/main/manifest.json";
        _server.PluginRepositories = [Stable, new RepositoryInfo { Name = "Ambient Dark", Url = publicUrl, Enabled = true }];

        Assert.Equal(publicUrl, _repository.PublicRepositoryUrl);
    }

    [Fact]
    public void PublicRepositoryUrl_IgnoresDisabledOwnAndOtherEntries()
    {
        _server.PluginRepositories =
        [
            Stable,
            new RepositoryInfo { Name = "Off", Url = "https://example.org/jellyfin-plugin-ambient-dark/manifest.json", Enabled = false },
            new RepositoryInfo { Name = "Own", Url = "http://jellyfin-plugin-ambient-dark.lan:8096/" + OwnRepository.ManifestRoute, Enabled = true },
            new RepositoryInfo { Name = "No URL", Url = null, Enabled = true },
        ];

        Assert.Null(_repository.PublicRepositoryUrl);
    }

    [Fact]
    public void Remove_NotListed_DoesNotSave()
    {
        _server.PluginRepositories = [Stable, new RepositoryInfo { Name = "No URL", Url = null }];

        Assert.False(_repository.Remove());

        _manager.Verify(m => m.SaveConfiguration(), Times.Never);
    }
}
