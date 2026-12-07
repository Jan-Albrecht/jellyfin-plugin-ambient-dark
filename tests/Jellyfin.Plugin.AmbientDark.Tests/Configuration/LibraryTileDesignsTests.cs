using Jellyfin.Plugin.AmbientDark.Configuration;

namespace Jellyfin.Plugin.AmbientDark.Tests.Configuration;

public sealed class LibraryTileDesignsTests
{
    [Fact]
    public void All_ListsGlowFirst_AsTheSettingsPageDoes() =>
        Assert.Equal([LibraryTileDesigns.Glow, LibraryTileDesigns.Cinema, LibraryTileDesigns.LightStreak], LibraryTileDesigns.All);

    // Glow's names are small enough for any library; the other designs' are big and need the client script.
    [Fact]
    public void WithFittedNames_AreTheDesignsWithBigNames() =>
        Assert.Equal([LibraryTileDesigns.Cinema, LibraryTileDesigns.LightStreak], LibraryTileDesigns.WithFittedNames);

    [Theory]
    [InlineData("Glow", LibraryTileDesigns.Glow)]
    [InlineData("Cinema", LibraryTileDesigns.Cinema)]
    [InlineData("cinema", LibraryTileDesigns.Cinema)]
    [InlineData(" Cinema ", LibraryTileDesigns.Cinema)]
    [InlineData("LightStreak", LibraryTileDesigns.LightStreak)]
    [InlineData("lightstreak", LibraryTileDesigns.LightStreak)]
    public void Resolve_KnownDesign_IsThatDesign(string stored, string expected) =>
        Assert.Equal(expected, LibraryTileDesigns.Resolve(stored));

    [Theory]
    [InlineData("Neon")]
    [InlineData("")]
    [InlineData(null)]
    public void Resolve_UnknownDesign_IsGlow(string? stored) =>
        Assert.Equal(LibraryTileDesigns.Glow, LibraryTileDesigns.Resolve(stored));

    [Theory]
    [InlineData("Cinema", LibraryTileDesigns.Cinema, true)]
    [InlineData("CINEMA", LibraryTileDesigns.Cinema, true)]
    [InlineData("Cinema", LibraryTileDesigns.Glow, false)]
    [InlineData("Neon", LibraryTileDesigns.Glow, true)]
    public void Uses_ComparesTheResolvedDesign(string stored, string design, bool expected) =>
        Assert.Equal(expected, LibraryTileDesigns.Uses(new PluginConfiguration { LibraryTileDesign = stored }, design));
}
