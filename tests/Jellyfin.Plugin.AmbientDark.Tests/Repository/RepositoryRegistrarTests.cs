using Jellyfin.Plugin.AmbientDark.Configuration;
using Jellyfin.Plugin.AmbientDark.Repository;
using Jellyfin.Plugin.AmbientDark.Tests.Helpers;
using MediaBrowser.Common.Plugins;
using MediaBrowser.Controller.Configuration;
using MediaBrowser.Model.Configuration;
using MediaBrowser.Model.Updates;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;

namespace Jellyfin.Plugin.AmbientDark.Tests.Repository;

public sealed class RepositoryRegistrarTests : IDisposable
{
    private const string PublicUrl = "https://raw.githubusercontent.com/Someone/Jellyfin-Plugin-Ambient-Dark/main/manifest.json";

    private readonly TestDirectory _directory = new();
    private readonly Mock<IPluginManager> _plugins = new();
    private readonly ServerConfiguration _server = new();
    private readonly Mock<IServerConfigurationManager> _manager;
    private readonly FakeConfigurationSource _config = new();
    private readonly CancellationTokenSource _started = new();
    private readonly RepositoryRegistrar _registrar;

    public RepositoryRegistrarTests()
    {
        _manager = ServerConfigMock.Create(_server);
        var lifetime = new Mock<IHostApplicationLifetime>();
        lifetime.SetupGet(l => l.ApplicationStarted).Returns(_started.Token);
        var http = new FakeHttpHandler((_, _) => throw new InvalidOperationException("The registrar downloads nothing."));
        var check = new RepositoryCheck(_plugins.Object, http.CreateFactory().Object, new OwnRepository(_manager.Object));
        _registrar = new RepositoryRegistrar(check, _config, lifetime.Object, NullLogger<RepositoryRegistrar>.Instance);
    }

    public void Dispose()
    {
        _started.Dispose();
        _directory.Dispose();
    }

    [Fact]
    public async Task ApplicationStarted_AddsTheEntryOnceAndRemembersIt()
    {
        await _registrar.StartAsync(CancellationToken.None);
        Assert.Empty(_server.PluginRepositories);

        await _started.CancelAsync();

        Assert.Equal(OwnRepository.Name, Assert.Single(_server.PluginRepositories).Name);
        Assert.True(_config.Current.RepositoryAdded);
        Assert.Equal(1, _config.Saves);
    }

    [Fact]
    public void Register_EntryRemovedByAnAdmin_IsNotAddedAgain()
    {
        _config.Current = new PluginConfiguration { RepositoryAdded = true };

        _registrar.Register();

        Assert.Empty(_server.PluginRepositories);
        Assert.Equal(0, _config.Saves);
    }

    [Fact]
    public void Register_EntryAlreadyThere_OnlyRemembersIt()
    {
        _server.PluginRepositories = [new RepositoryInfo { Name = "Mine", Url = "http://nas:8096/" + OwnRepository.ManifestRoute }];

        _registrar.Register();

        Assert.Single(_server.PluginRepositories);
        Assert.True(_config.Current.RepositoryAdded);
        _manager.Verify(m => m.SaveConfiguration(), Times.Never);
    }

    [Fact]
    public void Register_RememberedAndListed_SavesNothing()
    {
        _config.Current = new PluginConfiguration { RepositoryAdded = true };
        _server.PluginRepositories = [new RepositoryInfo { Name = OwnRepository.Name, Url = "http://localhost:8096/" + OwnRepository.ManifestRoute }];

        _registrar.Register();

        Assert.Single(_server.PluginRepositories);
        Assert.Equal(0, _config.Saves);
        _manager.Verify(m => m.SaveConfiguration(), Times.Never);
    }

    [Fact]
    public void Register_ServerSettingsCannotBeSaved_LogsAndCarriesOn()
    {
        _manager.Setup(m => m.SaveConfiguration()).Throws(new IOException("disk full"));

        _registrar.Register();

        Assert.False(_config.Current.RepositoryAdded);
        Assert.Equal(0, _config.Saves);
    }

    [Fact]
    public void Register_MetaJsonNotWritable_TakesThePluginOutAndForgetsTheEntry()
    {
        InstallWithReadOnlyMetaJson();
        _config.Current = new PluginConfiguration { RepositoryAdded = true };
        _server.PluginRepositories = [new RepositoryInfo { Name = OwnRepository.Name, Url = "http://localhost:8096/" + OwnRepository.ManifestRoute }];

        _registrar.Register();

        Assert.Empty(_server.PluginRepositories);
        Assert.False(_config.Current.RepositoryAdded);
        Assert.Equal(1, _config.Saves);
    }

    [Fact]
    public void Register_MetaJsonNotWritableOnFirstStart_AddsNothing()
    {
        InstallWithReadOnlyMetaJson();

        _registrar.Register();

        Assert.Empty(_server.PluginRepositories);
        Assert.Equal(0, _config.Saves);
        _manager.Verify(m => m.SaveConfiguration(), Times.Never);
    }

    [Fact]
    public void Register_MetaJsonNotWritableAfterAnAdminRemovedTheEntry_KeepsItRemoved()
    {
        InstallWithReadOnlyMetaJson();
        _config.Current = new PluginConfiguration { RepositoryAdded = true };

        _registrar.Register();

        Assert.True(_config.Current.RepositoryAdded);
        Assert.Equal(0, _config.Saves);
    }

    [Fact]
    public void Register_PublicRepositoryListed_RemovesTheOwnEntryAndForgetsIt()
    {
        var publicRepository = new RepositoryInfo { Name = "Ambient Dark", Url = PublicUrl, Enabled = true };
        _config.Current = new PluginConfiguration { RepositoryAdded = true };
        _server.PluginRepositories = [new RepositoryInfo { Name = OwnRepository.Name, Url = "http://localhost:8096/" + OwnRepository.ManifestRoute }, publicRepository];

        _registrar.Register();

        Assert.Same(publicRepository, Assert.Single(_server.PluginRepositories));
        Assert.False(_config.Current.RepositoryAdded);
        Assert.Equal(1, _config.Saves);
    }

    [Fact]
    public void Register_PublicRepositoryListedOnFirstStart_AddsNothing()
    {
        _server.PluginRepositories = [new RepositoryInfo { Name = "Ambient Dark", Url = PublicUrl, Enabled = true }];

        _registrar.Register();

        Assert.Single(_server.PluginRepositories);
        Assert.False(_config.Current.RepositoryAdded);
        Assert.Equal(0, _config.Saves);
        _manager.Verify(m => m.SaveConfiguration(), Times.Never);
    }

    [Fact]
    public void Register_PublicRepositoryDisabled_AddsTheOwnEntry()
    {
        _server.PluginRepositories = [new RepositoryInfo { Name = "Ambient Dark", Url = PublicUrl, Enabled = false }];

        _registrar.Register();

        Assert.Equal(OwnRepository.Name, _server.PluginRepositories[^1].Name);
        Assert.True(_config.Current.RepositoryAdded);
    }

    [Fact]
    public async Task StopAsync_StopsWaitingForTheStart()
    {
        await _registrar.StartAsync(CancellationToken.None);

        await _registrar.StopAsync(CancellationToken.None);
        await _started.CancelAsync();

        Assert.Empty(_server.PluginRepositories);
    }

    private void InstallWithReadOnlyMetaJson()
    {
        var meta = _directory.WriteFile("meta.json", "{}");
        File.SetAttributes(meta, FileAttributes.ReadOnly);
        _plugins.Setup(p => p.GetPlugin(Plugin.PluginId, null)).Returns(RepositoryManifestTests.InstalledPlugin(path: _directory.Path));
    }
}
