using Jellyfin.Plugin.AmbientDark.Configuration;
using Jellyfin.Plugin.AmbientDark.Injection;
using Jellyfin.Plugin.AmbientDark.Services;
using Jellyfin.Plugin.AmbientDark.Tests.Helpers;
using MediaBrowser.Model.Branding;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;

namespace Jellyfin.Plugin.AmbientDark.Tests.Injection;

public sealed class IndexHtmlStartupFilterTests
{
    [Fact]
    public async Task Configure_AddsMiddlewareFirstAndMarksAvailability()
    {
        var state = new InjectionState();
        state.SetStatus(new InjectionStatus(InjectionMode.ServeTime, null));
        var services = new ServiceCollection()
            .AddSingleton(state)
            .AddSingleton<IAmbientDarkConfigurationSource>(new FakeConfigurationSource())
            .BuildServiceProvider();
        var app = new ApplicationBuilder(services);

        new IndexHtmlStartupFilter(state).Configure(jellyfinPipeline => jellyfinPipeline.Run(context =>
        {
            context.Response.ContentType = "text/html";
            return context.Response.WriteAsync("<head></head>");
        }))(app);
        var context = new DefaultHttpContext { Response = { Body = new MemoryStream() } };
        context.Request.Method = "GET";
        context.Request.Path = "/web/";
        await app.Build()(context);

        Assert.True(state.ServeTimeAvailable);
        context.Response.Body.Position = 0;
        Assert.Contains(IndexHtmlPatcher.StartMarker, new StreamReader(context.Response.Body).ReadToEnd(), StringComparison.Ordinal);
    }
}

public sealed class WebInjectorTests : IDisposable
{
    private readonly TestDirectory _directory = new();
    private readonly InjectionState _state = new();
    private readonly FakeConfigurationSource _config = new();
    private readonly CancellationTokenSource _started = new();
    private readonly WebInjector _injector;

    public WebInjectorTests()
    {
        var file = new IndexHtmlFile(PathsMock.Create(_directory.Path).Object, NullLogger<IndexHtmlFile>.Instance);
        var branding = new BrandingImport(BrandingMock.Create(new BrandingOptions()).Object);
        var coordinator = new InjectionCoordinator(file, branding, _state, NullLogger<InjectionCoordinator>.Instance);
        var lifetime = new Mock<IHostApplicationLifetime>();
        lifetime.SetupGet(l => l.ApplicationStarted).Returns(_started.Token);
        _injector = new WebInjector(coordinator, new ThemeBuilder(new FakeLibraryCoverSource()), _config, lifetime.Object);
    }

    private string IndexPath => _directory.Combine("web", "index.html");

    public void Dispose()
    {
        _started.Dispose();
        _directory.Dispose();
    }

    [Fact]
    public async Task ApplicationStarted_AppliesInjection()
    {
        _directory.WriteFile(Path.Combine("web", "index.html"), "<head></head>");
        await _injector.StartAsync(CancellationToken.None);

        Assert.Equal(InjectionMode.None, _state.Status.Mode);
        await _started.CancelAsync();

        Assert.Equal(InjectionMode.IndexFile, _state.Status.Mode);
    }

    [Fact]
    public async Task ConfigurationChanged_ReappliesWithNewSettings()
    {
        _directory.WriteFile(Path.Combine("web", "index.html"), "<head></head>");
        await _injector.StartAsync(CancellationToken.None);

        _config.RaiseChanged(new PluginConfiguration { InjectIntoIndexHtml = false });

        Assert.Equal(InjectionMode.Branding, _state.Status.Mode);
    }

    [Fact]
    public async Task StopAsync_UnsubscribesAndRemovesFileBlock()
    {
        _directory.WriteFile(Path.Combine("web", "index.html"), "<head></head>");
        await _injector.StartAsync(CancellationToken.None);
        await _started.CancelAsync();

        await _injector.StopAsync(CancellationToken.None);

        Assert.False(_config.HasSubscribers);
        Assert.Equal("<head></head>", File.ReadAllText(IndexPath));
    }
}
