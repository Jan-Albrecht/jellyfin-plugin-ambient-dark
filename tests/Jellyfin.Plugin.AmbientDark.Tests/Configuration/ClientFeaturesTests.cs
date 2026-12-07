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

    [Theory]
    [InlineData(LibraryTileDesigns.Cinema)]
    [InlineData(LibraryTileDesigns.LightStreak)]
    public void AnyEnabled_TilesWithFittedNames_IsTrue(string design)
    {
        var config = AllOff();
        config.LibraryTileDesign = design;

        Assert.True(ClientFeatures.AnyEnabled(config));
    }

    [Theory]
    [InlineData(LibraryTileDesigns.Cinema, true, true)]
    [InlineData(LibraryTileDesigns.Cinema, false, false)]
    [InlineData(LibraryTileDesigns.LightStreak, true, true)]
    [InlineData(LibraryTileDesigns.LightStreak, false, false)]
    [InlineData("lightstreak", true, true)]
    [InlineData(LibraryTileDesigns.Glow, true, false)]
    [InlineData("Neon", true, false)]
    public void FitTileNames_OnlyForShownTilesWithBigNames(string design, bool libraryTiles, bool expected) =>
        Assert.Equal(
            expected,
            ClientFeatures.FitTileNames(new PluginConfiguration { LibraryTileDesign = design, EnableLibraryTiles = libraryTiles }));
}
