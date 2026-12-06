using System.Text;
using Jellyfin.Plugin.AmbientDark.Services;

namespace Jellyfin.Plugin.AmbientDark.Tests.Services;

public sealed class FontCatalogTests
{
    private const string KnownFont = "inter-normal-latin.woff2";
    private static readonly byte[] Woff2Signature = Encoding.ASCII.GetBytes("wOF2");
    private static readonly string[] StyleMarkers = ["-normal-", "-italic-"];

    [Fact]
    public void FileNames_ListsOnlyWoff2Files()
    {
        Assert.Contains(KnownFont, FontCatalog.FileNames);
        Assert.All(FontCatalog.FileNames, name => Assert.EndsWith(FontCatalog.Extension, name, StringComparison.Ordinal));
    }

    [Fact]
    public void Find_EveryFont_IsRealWoff2WithETag()
    {
        Assert.All(FontCatalog.FileNames, name =>
        {
            var font = FontCatalog.Find(name)!;
            Assert.Equal(Woff2Signature, font.Content[..Woff2Signature.Length]);
            Assert.StartsWith("\"", font.ETag, StringComparison.Ordinal);
        });
    }

    [Fact]
    public void Find_SameName_ReturnsCachedFile()
    {
        Assert.Same(FontCatalog.Find(KnownFont), FontCatalog.Find(KnownFont));
    }

    [Theory]
    [InlineData("missing.woff2")]
    [InlineData("OFL-inter.txt")]
    [InlineData("INTER-NORMAL-LATIN.WOFF2")]
    [InlineData("../css/01-header.css")]
    [InlineData("css.01-header.css")]
    [InlineData("")]
    public void Find_AnythingElse_ReturnsNull(string fileName)
    {
        Assert.Null(FontCatalog.Find(fileName));
    }

    [Fact]
    public void EveryFontFamily_ShipsItsLicense()
    {
        var licenses = EmbeddedResources.ListFolder(FontCatalog.Folder);

        Assert.All(FontCatalog.FileNames, name =>
            Assert.Contains($"{FontCatalog.Folder}.OFL-{FamilyOf(name)}.txt", licenses));
    }

    private static string FamilyOf(string fileName)
    {
        var styleStart = StyleMarkers
            .Select(marker => fileName.IndexOf(marker, StringComparison.Ordinal))
            .Single(index => index > 0);
        return fileName[..styleStart];
    }
}
