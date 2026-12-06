using Jellyfin.Plugin.AmbientDark.Injection;

namespace Jellyfin.Plugin.AmbientDark.Tests.Injection;

public sealed class IndexHtmlPatcherTests
{
    private const string Page = "<html><head><title>Jellyfin</title></head><body></body></html>";

    [Fact]
    public void BuildBlock_WithScript_LinksThemeAndModuleScript()
    {
        var block = IndexHtmlPatcher.BuildBlock(includeScript: true);

        Assert.StartsWith(IndexHtmlPatcher.StartMarker, block, StringComparison.Ordinal);
        Assert.Contains("<link rel=\"stylesheet\" href=\"../AmbientDark/theme.css\">", block, StringComparison.Ordinal);
        Assert.Contains("<script type=\"module\" src=\"../AmbientDark/ambient-dark.js\"></script>", block, StringComparison.Ordinal);
        Assert.EndsWith(IndexHtmlPatcher.EndMarker + "\n", block, StringComparison.Ordinal);
    }

    [Fact]
    public void BuildBlock_WithoutScript_OmitsScriptTag() =>
        Assert.DoesNotContain("<script", IndexHtmlPatcher.BuildBlock(includeScript: false), StringComparison.Ordinal);

    [Fact]
    public void Apply_InsertsBeforeHeadEnd()
    {
        var block = IndexHtmlPatcher.BuildBlock(false);

        var result = IndexHtmlPatcher.Apply(Page, block);

        Assert.Contains("<title>Jellyfin</title>" + block + "</head>", result, StringComparison.Ordinal);
    }

    [Fact]
    public void Apply_Twice_KeepsOneBlock()
    {
        var once = IndexHtmlPatcher.Apply(Page, IndexHtmlPatcher.BuildBlock(true));

        var twice = IndexHtmlPatcher.Apply(once, IndexHtmlPatcher.BuildBlock(false));

        Assert.Single(twice.Split(IndexHtmlPatcher.StartMarker)[1..]);
        Assert.DoesNotContain("<script", twice, StringComparison.Ordinal);
    }

    [Fact]
    public void Apply_WithoutHead_ReturnsHtmlUnchanged() =>
        Assert.Equal("<p>no head</p>", IndexHtmlPatcher.Apply("<p>no head</p>", IndexHtmlPatcher.BuildBlock(true)));

    [Fact]
    public void RemoveBlock_RestoresOriginal()
    {
        var patched = IndexHtmlPatcher.Apply(Page, IndexHtmlPatcher.BuildBlock(true));

        Assert.Equal(Page, IndexHtmlPatcher.RemoveBlock(patched));
    }

    [Theory]
    [InlineData("no markers", "no markers")]
    [InlineData("a[S]b", "a[S]b")]
    [InlineData("a[S]x[E]b", "ab")]
    [InlineData("a[S]x[E]\nb", "ab")]
    public void MarkerBlock_Remove_HandlesMissingAndPresentMarkers(string text, string expected) =>
        Assert.Equal(expected, MarkerBlock.Remove(text, "[S]", "[E]"));
}
