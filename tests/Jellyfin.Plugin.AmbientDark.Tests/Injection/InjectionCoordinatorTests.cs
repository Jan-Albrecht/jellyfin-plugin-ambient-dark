using Jellyfin.Plugin.AmbientDark.Configuration;
using Jellyfin.Plugin.AmbientDark.Injection;
using Jellyfin.Plugin.AmbientDark.Tests.Helpers;
using MediaBrowser.Model.Branding;
using Microsoft.Extensions.Logging.Abstractions;

namespace Jellyfin.Plugin.AmbientDark.Tests.Injection;

public sealed class InjectionCoordinatorTests : IDisposable
{
    private const string Page = "<html><head></head></html>";

    private readonly TestDirectory _directory = new();
    private readonly BrandingOptions _branding = new() { CustomCss = string.Empty };
    private readonly InjectionState _state = new();
    private readonly InjectionCoordinator _coordinator;

    public InjectionCoordinatorTests()
    {
        var file = new IndexHtmlFile(PathsMock.Create(_directory.Path).Object, NullLogger<IndexHtmlFile>.Instance);
        var branding = new BrandingImport(BrandingMock.Create(_branding).Object);
        _coordinator = new InjectionCoordinator(file, branding, _state, NullLogger<InjectionCoordinator>.Instance);
    }

    private string IndexPath => _directory.Combine("web", "index.html");

    public void Dispose() => _directory.Dispose();

    [Fact]
    public void Apply_ServeTimeAvailable_UsesServeTimeAndCleansUp()
    {
        _directory.WriteFile(Path.Combine("web", "index.html"), "<head>" + IndexHtmlPatcher.BuildBlock() + "</head>");
        _branding.CustomCss = BrandingImport.ImportBlock;
        _state.MarkServeTimeAvailable();

        var status = _coordinator.Apply(new PluginConfiguration());

        Assert.Equal(InjectionMode.ServeTime, status.Mode);
        Assert.Same(status, _state.Status);
        Assert.Equal("<head></head>", File.ReadAllText(IndexPath));
        Assert.Equal(string.Empty, _branding.CustomCss);
    }

    [Fact]
    public void Apply_NoMiddleware_WritableFile_PatchesIndexHtml()
    {
        _directory.WriteFile(Path.Combine("web", "index.html"), Page);
        var config = new PluginConfiguration { EnableAvatarGallery = false };

        var status = _coordinator.Apply(config);

        Assert.Equal(InjectionMode.IndexFile, status.Mode);
        Assert.Contains(IndexHtmlPatcher.ThemeHref, File.ReadAllText(IndexPath), StringComparison.Ordinal);
        Assert.Contains(IndexHtmlPatcher.ScriptSrc, File.ReadAllText(IndexPath), StringComparison.Ordinal);
    }

    [Fact]
    public void Apply_NoMiddleware_NoFile_FallsBackToBranding()
    {
        var status = _coordinator.Apply(new PluginConfiguration());

        Assert.Equal(InjectionMode.Branding, status.Mode);
        Assert.Contains("not found", status.LastError, StringComparison.Ordinal);
        Assert.Equal(BrandingImport.ImportBlock, _branding.CustomCss);
    }

    [Fact]
    public void Apply_InjectionSwitchedOff_UsesBranding()
    {
        _directory.WriteFile(Path.Combine("web", "index.html"), Page);
        _state.MarkServeTimeAvailable();

        var status = _coordinator.Apply(new PluginConfiguration { InjectIntoIndexHtml = false });

        Assert.Equal(InjectionMode.Branding, status.Mode);
        Assert.Contains("switched off", status.LastError, StringComparison.Ordinal);
        Assert.Equal(Page, File.ReadAllText(IndexPath));
    }

    [Fact]
    public void RemoveAll_CleansFileAndBranding()
    {
        _directory.WriteFile(Path.Combine("web", "index.html"), "<head>" + IndexHtmlPatcher.BuildBlock() + "</head>");
        _branding.CustomCss = BrandingImport.ImportBlock + "p{}";

        _coordinator.RemoveAll();

        Assert.Equal("<head></head>", File.ReadAllText(IndexPath));
        Assert.Equal("p{}", _branding.CustomCss);
    }
}
