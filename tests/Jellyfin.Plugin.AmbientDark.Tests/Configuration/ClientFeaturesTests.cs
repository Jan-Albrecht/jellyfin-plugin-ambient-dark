using Jellyfin.Plugin.AmbientDark.Configuration;

namespace Jellyfin.Plugin.AmbientDark.Tests.Configuration;

public sealed class ClientFeaturesTests
{
    private static PluginConfiguration AllOff() => new()
    {
        EnableAvatarGallery = false,
        EnableAlphaHighlight = false,
        AlphaClickJumps = false,
        ForceNoPagination = false,
    };

    [Fact]
    public void AnyEnabled_AllOff_IsFalse() => Assert.False(ClientFeatures.AnyEnabled(AllOff()));

    [Theory]
    [InlineData(nameof(PluginConfiguration.EnableAvatarGallery))]
    [InlineData(nameof(PluginConfiguration.EnableAlphaHighlight))]
    [InlineData(nameof(PluginConfiguration.AlphaClickJumps))]
    [InlineData(nameof(PluginConfiguration.ForceNoPagination))]
    public void AnyEnabled_OneOn_IsTrue(string feature)
    {
        var config = AllOff();
        typeof(PluginConfiguration).GetProperty(feature)!.SetValue(config, true);

        Assert.True(ClientFeatures.AnyEnabled(config));
    }
}
