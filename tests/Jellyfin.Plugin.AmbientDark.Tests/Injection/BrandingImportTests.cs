using Jellyfin.Plugin.AmbientDark.Injection;
using Jellyfin.Plugin.AmbientDark.Tests.Helpers;
using MediaBrowser.Model.Branding;
using Moq;

namespace Jellyfin.Plugin.AmbientDark.Tests.Injection;

public sealed class BrandingImportTests
{
    [Fact]
    public void EnsureImport_PutsImportFirstAndSaves()
    {
        var options = new BrandingOptions { CustomCss = "body { color: red; }" };
        var manager = BrandingMock.Create(options);

        Assert.True(new BrandingImport(manager.Object).EnsureImport());

        Assert.Equal(BrandingImport.ImportBlock + "body { color: red; }", options.CustomCss);
        manager.Verify(m => m.SaveConfiguration("branding", options), Times.Once);
    }

    [Fact]
    public void EnsureImport_AlreadyPresent_DoesNotSave()
    {
        var options = new BrandingOptions { CustomCss = BrandingImport.ImportBlock };
        var manager = BrandingMock.Create(options);

        Assert.False(new BrandingImport(manager.Object).EnsureImport());
        manager.Verify(m => m.SaveConfiguration(It.IsAny<string>(), It.IsAny<object>()), Times.Never);
    }

    [Fact]
    public void EnsureImport_NullCss_AddsImport()
    {
        var options = new BrandingOptions { CustomCss = null };

        new BrandingImport(BrandingMock.Create(options).Object).EnsureImport();

        Assert.Equal(BrandingImport.ImportBlock, options.CustomCss);
    }

    [Fact]
    public void RemoveImport_KeepsOtherCss()
    {
        var options = new BrandingOptions { CustomCss = BrandingImport.ImportBlock + "h1{}" };

        Assert.True(new BrandingImport(BrandingMock.Create(options).Object).RemoveImport());
        Assert.Equal("h1{}", options.CustomCss);
    }

    [Fact]
    public void ImportBlock_UsesThemeUrlRelativeToWebFolder() =>
        Assert.Contains("@import url(\"../AmbientDark/theme.css\");", BrandingImport.ImportBlock, StringComparison.Ordinal);
}
