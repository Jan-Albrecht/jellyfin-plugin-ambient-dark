using Jellyfin.Plugin.AmbientDark.Configuration;

namespace Jellyfin.Plugin.AmbientDark.Tests.Configuration;

/// <summary>
/// The settings a new installation starts with.
/// </summary>
public class PluginConfigurationTests
{
    private const string DefaultAccentColor = "#8080FF";
    private const string DefaultBrandFirst = "Ambient";
    private const string DefaultBrandSecond = "Dark";

    [Fact]
    public void Defaults_ThemeSwitches_AreOnExceptTheTrailerButton()
    {
        var config = new PluginConfiguration();

        Assert.True(config.InjectIntoIndexHtml);
        Assert.True(config.EnableLogo);
        Assert.True(config.EnableAmbientGlow);
        Assert.True(config.EnableLibraryTiles);
        Assert.True(config.EnableSmallTiles);
        Assert.True(config.EnableLoginLayout);
        Assert.True(config.HideExtraDetailButtons);
        Assert.False(config.HideTrailerButton);
    }

    [Fact]
    public void Defaults_LibraryTileDesign_IsGlow() =>
        Assert.Equal(LibraryTileDesigns.Glow, new PluginConfiguration().LibraryTileDesign);

    [Fact]
    public void Defaults_Branding_IsAmbientDarkWithTheDefaultAccent()
    {
        var config = new PluginConfiguration();

        Assert.Equal(DefaultBrandFirst, config.BrandFirst);
        Assert.Equal(DefaultBrandSecond, config.BrandSecond);
        Assert.Equal(DefaultAccentColor, config.AccentColor);
        Assert.Empty(config.ExtraCss);
    }

    [Fact]
    public void Defaults_AvatarGallery_IsOnAndGalleryOnly()
    {
        var config = new PluginConfiguration();

        Assert.True(config.EnableAvatarGallery);
        Assert.False(config.AllowOwnUploads);
    }

    [Fact]
    public void Defaults_ClientScripts_AreOff()
    {
        var config = new PluginConfiguration();

        Assert.False(config.EnableAlphaHighlight);
        Assert.False(config.AlphaClickJumps);
        Assert.False(config.ForceNoPagination);
    }
}
