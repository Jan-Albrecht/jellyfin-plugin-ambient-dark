using Jellyfin.Plugin.AmbientDark.Configuration;

namespace Jellyfin.Plugin.AmbientDark.Tests.Configuration;

public sealed class ClientFeaturesTests
{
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
