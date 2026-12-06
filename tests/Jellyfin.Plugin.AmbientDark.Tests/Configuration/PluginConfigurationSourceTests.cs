using Jellyfin.Plugin.AmbientDark.Configuration;
using Jellyfin.Plugin.AmbientDark.Tests.Helpers;
using MediaBrowser.Model.Serialization;
using Moq;

namespace Jellyfin.Plugin.AmbientDark.Tests.Configuration;

[Collection(PluginCollection.Name)]
public sealed class PluginConfigurationSourceTests : IDisposable
{
    private readonly TestDirectory _directory = new();

    public void Dispose() => _directory.Dispose();

    [Fact]
    public void Current_WithoutPlugin_ReturnsDefaults()
    {
        using var source = new PluginConfigurationSource(null);

        Assert.True(source.Current.InjectIntoIndexHtml);
    }

    [Fact]
    public void Current_ReturnsPluginConfiguration()
    {
        var stored = new PluginConfiguration { BrandFirst = "Stored" };
        var plugin = TestPlugin.Create(_directory.Path, stored: stored);
        using var source = new PluginConfigurationSource(plugin);

        Assert.Same(stored, source.Current);
    }

    [Fact]
    public void Changed_IsRaisedWhenPluginSettingsAreSaved()
    {
        var plugin = TestPlugin.Create(_directory.Path);
        using var source = new PluginConfigurationSource(plugin);
        PluginConfiguration? received = null;
        source.Changed += (_, configuration) => received = configuration;
        var updated = new PluginConfiguration { BrandFirst = "New" };

        plugin.UpdateConfiguration(updated);

        Assert.Same(updated, received);
    }

    [Fact]
    public void Dispose_StopsForwardingChanges()
    {
        var plugin = TestPlugin.Create(_directory.Path);
        var source = new PluginConfigurationSource(plugin);
        var raised = false;
        source.Changed += (_, _) => raised = true;

        source.Dispose();
        plugin.UpdateConfiguration(new PluginConfiguration());

        Assert.False(raised);
    }

    [Fact]
    public void Save_WritesThePluginSettingsWithoutRaisingChanged()
    {
        var stored = new PluginConfiguration { RepositoryAdded = true };
        var serializer = new Mock<IXmlSerializer>();
        var plugin = TestPlugin.Create(_directory.Path, stored: stored, xmlSerializer: serializer);
        using var source = new PluginConfigurationSource(plugin);
        var raised = false;
        source.Changed += (_, _) => raised = true;

        source.Save();

        serializer.Verify(s => s.SerializeToFile(stored, plugin.ConfigurationFilePath), Times.Once);
        Assert.False(raised);
    }

    [Fact]
    public void Save_WithoutPlugin_DoesNothing()
    {
        using var source = new PluginConfigurationSource(null);

        source.Save();

        Assert.False(source.Current.RepositoryAdded);
    }

    [Fact]
    public void DefaultConstructor_UsesRunningPlugin()
    {
        var plugin = TestPlugin.Create(_directory.Path);
        using var source = new PluginConfigurationSource();

        Assert.Same(plugin.Configuration, source.Current);
    }
}
