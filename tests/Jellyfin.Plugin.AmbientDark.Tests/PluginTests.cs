using Jellyfin.Plugin.AmbientDark.Configuration;
using Jellyfin.Plugin.AmbientDark.Injection;
using Jellyfin.Plugin.AmbientDark.Repository;
using Jellyfin.Plugin.AmbientDark.Tests.Helpers;
using MediaBrowser.Model.Branding;
using MediaBrowser.Model.Configuration;
using MediaBrowser.Model.Updates;

namespace Jellyfin.Plugin.AmbientDark.Tests;

[Collection(PluginCollection.Name)]
public sealed class PluginTests : IDisposable
{
    private const string ExpectedPluginId = "565ef841-7f04-45ca-959b-3e0efd29738d";
    private const string ExpectedName = "Ambient Dark";

    private readonly TestDirectory _directory = new();

    public void Dispose() => _directory.Dispose();

    private static string ReadResource(string resourcePath)
    {
        using var stream = typeof(Plugin).Assembly.GetManifestResourceStream(resourcePath)
            ?? throw new InvalidOperationException($"Missing embedded resource: {resourcePath}");
        using var reader = new StreamReader(stream);
        return reader.ReadToEnd();
    }

    [Fact]
    public void Constructor_SetsInstance()
    {
        var plugin = TestPlugin.Create(_directory.Path);

        Assert.Same(plugin, Plugin.Instance);
    }

    [Fact]
    public void Identity_IsFixed()
    {
        var plugin = TestPlugin.Create(_directory.Path);

        Assert.Equal(ExpectedName, plugin.Name);
        Assert.Equal(Guid.Parse(ExpectedPluginId), plugin.Id);
        Assert.False(string.IsNullOrWhiteSpace(plugin.Description));
    }

    [Fact]
    public void GetPages_ReturnsSettingsPageThenScript()
    {
        var pages = TestPlugin.Create(_directory.Path).GetPages();

        Assert.Collection(
            pages,
            page => Assert.Equal(ExpectedName, page.Name),
            page => Assert.Equal(Plugin.ConfigScriptPageName, page.Name));
    }

    [Fact]
    public void GetPages_PointToEmbeddedResources()
    {
        var resources = typeof(Plugin).Assembly.GetManifestResourceNames();

        Assert.All(TestPlugin.Create(_directory.Path).GetPages(), page => Assert.Contains(page.EmbeddedResourcePath, resources));
    }

    [Fact]
    public void ConfigPage_LoadsScriptByPageName()
    {
        var html = ReadResource(TestPlugin.Create(_directory.Path).GetPages().First().EmbeddedResourcePath);

        Assert.Contains($"data-controller=\"__plugin/{Plugin.ConfigScriptPageName}\"", html, StringComparison.Ordinal);
    }

    [Fact]
    public void ConfigScript_UsesPluginId()
    {
        var script = ReadResource(TestPlugin.Create(_directory.Path).GetPages().Last().EmbeddedResourcePath);

        Assert.Contains($"'{Plugin.PluginId}'", script, StringComparison.Ordinal);
    }

    [Fact]
    public void ConfigScript_ResetsTheAccentToTheServerDefault()
    {
        var script = ReadResource(TestPlugin.Create(_directory.Path).GetPages().Last().EmbeddedResourcePath);

        Assert.Contains($"DEFAULT_ACCENT = '{PluginConfiguration.DefaultAccentColor}';", script, StringComparison.Ordinal);
    }

    [Fact]
    public void OnUninstalling_RemovesIndexBlockAndBrandingImport()
    {
        var indexPath = _directory.WriteFile(Path.Combine("web", "index.html"), "<head>" + IndexHtmlPatcher.BuildBlock(true) + "</head>");
        var branding = new BrandingOptions { CustomCss = BrandingImport.ImportBlock + "body{}" };
        var plugin = TestPlugin.Create(_directory.Path, BrandingMock.Create(branding));

        plugin.OnUninstalling();

        Assert.Equal("<head></head>", File.ReadAllText(indexPath));
        Assert.Equal("body{}", branding.CustomCss);
    }

    [Fact]
    public void OnUninstalling_RemovesTheRepositoryEntry()
    {
        var other = new RepositoryInfo { Name = "Jellyfin Stable", Url = "https://repo.jellyfin.org/files/plugin/manifest.json", Enabled = true };
        var own = new RepositoryInfo { Name = OwnRepository.Name, Url = "http://localhost:8096/" + OwnRepository.ManifestRoute, Enabled = true };
        var server = new ServerConfiguration { PluginRepositories = [other, own] };
        var plugin = TestPlugin.Create(_directory.Path, BrandingMock.Create(new BrandingOptions(), server));

        plugin.OnUninstalling();

        Assert.Equal([other], server.PluginRepositories);
    }
}
