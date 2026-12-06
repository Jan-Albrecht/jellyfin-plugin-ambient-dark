using Jellyfin.Plugin.AmbientDark.Configuration;
using Jellyfin.Plugin.AmbientDark.Services;
using MediaBrowser.Common.Configuration;
using MediaBrowser.Common.Net;
using MediaBrowser.Controller.Configuration;
using MediaBrowser.Model.Branding;
using MediaBrowser.Model.Configuration;
using MediaBrowser.Model.Serialization;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;

namespace Jellyfin.Plugin.AmbientDark.Tests.Helpers;

/// <summary>Settings source whose Changed event tests can raise.</summary>
internal sealed class FakeConfigurationSource(PluginConfiguration? current = null) : IAmbientDarkConfigurationSource
{
    public event EventHandler<PluginConfiguration>? Changed;

    public PluginConfiguration Current { get; set; } = current ?? new PluginConfiguration();

    public bool HasSubscribers => Changed is not null;

    public int Saves { get; private set; }

    public void Save() => Saves++;

    public void RaiseChanged(PluginConfiguration configuration)
    {
        Current = configuration;
        Changed?.Invoke(this, configuration);
    }
}

/// <summary>Libraries with their own picture, as tests set them; counts the lookups.</summary>
internal sealed class FakeLibraryCoverSource(params Guid[] ownCoverIds) : ILibraryCoverSource
{
    public IReadOnlyList<Guid> OwnCoverIds { get; set; } = ownCoverIds;

    public int Calls { get; private set; }

    public IReadOnlyList<Guid> GetOwnCoverIds()
    {
        Calls++;
        return OwnCoverIds;
    }
}

/// <summary>Branding settings kept in memory.</summary>
internal static class BrandingMock
{
    public static Mock<IServerConfigurationManager> Create(BrandingOptions options, ServerConfiguration? server = null)
    {
        var manager = ServerConfigMock.Create(server ?? new ServerConfiguration());
        manager.Setup(m => m.GetConfiguration("branding")).Returns(() => options);
        return manager;
    }
}

/// <summary>HTTP answers from a function, for code that gets its clients from an <see cref="IHttpClientFactory"/>.</summary>
internal sealed class FakeHttpHandler(Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> respond) : HttpMessageHandler
{
    public List<Uri?> RequestedUrls { get; } = [];

    public Mock<IHttpClientFactory> CreateFactory()
    {
        var factory = new Mock<IHttpClientFactory>();
        factory.Setup(f => f.CreateClient(It.IsAny<string>())).Returns(() => new HttpClient(this, disposeHandler: false));
        return factory;
    }

    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        RequestedUrls.Add(request.RequestUri);
        return respond(request, cancellationToken);
    }
}

/// <summary>Server and network settings kept in memory.</summary>
internal static class ServerConfigMock
{
    public static Mock<IServerConfigurationManager> Create(ServerConfiguration server, NetworkConfiguration? network = null)
    {
        var manager = new Mock<IServerConfigurationManager>();
        manager.SetupGet(m => m.Configuration).Returns(server);
        manager.Setup(m => m.GetConfiguration("network")).Returns(network ?? new NetworkConfiguration());
        return manager;
    }
}

/// <summary>Application paths rooted in a test directory.</summary>
internal static class PathsMock
{
    public static Mock<IApplicationPaths> Create(string root)
    {
        var paths = new Mock<IApplicationPaths>();
        paths.SetupGet(p => p.PluginsPath).Returns(Path.Combine(root, "plugins"));
        paths.SetupGet(p => p.PluginConfigurationsPath).Returns(Path.Combine(root, "plugins", "configurations"));
        paths.SetupGet(p => p.WebPath).Returns(Path.Combine(root, "web"));
        return paths;
    }
}

/// <summary>Creates plugins; tests that do so share <see cref="PluginCollection"/> because of <see cref="Plugin.Instance"/>.</summary>
internal static class TestPlugin
{
    public static Plugin Create(
        string root,
        Mock<IServerConfigurationManager>? configurationManager = null,
        PluginConfiguration? stored = null,
        Mock<IXmlSerializer>? xmlSerializer = null)
    {
        var serializer = xmlSerializer ?? new Mock<IXmlSerializer>();
        serializer
            .Setup(s => s.DeserializeFromFile(typeof(PluginConfiguration), It.IsAny<string>()))
            .Returns(stored ?? new PluginConfiguration());
        var manager = configurationManager ?? BrandingMock.Create(new BrandingOptions());
        return new Plugin(PathsMock.Create(root).Object, serializer.Object, manager.Object, NullLoggerFactory.Instance);
    }
}

[CollectionDefinition(Name)]
public sealed class PluginCollection
{
    public const string Name = "Plugin instance";
}
