using Jellyfin.Plugin.AmbientDark.Injection;

namespace Jellyfin.Plugin.AmbientDark.Tests.Injection;

public sealed class IndexHtmlPatcherTests
{
    private const string Page = "<html><head><title>Jellyfin</title></head><body></body></html>";

    [Fact]
    public void BuildBlock_LinksThemeAndModuleScript()
    {
        var block = IndexHtmlPatcher.BuildBlock();

        Assert.StartsWith(IndexHtmlPatcher.StartMarker, block, StringComparison.Ordinal);
        Assert.Contains("<link rel=\"stylesheet\" href=\"../AmbientDark/theme.css\">", block, StringComparison.Ordinal);
        Assert.Contains("<script type=\"module\" src=\"../AmbientDark/ambient-dark.js\"></script>", block, StringComparison.Ordinal);
        Assert.EndsWith(IndexHtmlPatcher.EndMarker + "\n", block, StringComparison.Ordinal);
    }

    [Fact]
    public void Apply_InsertsBeforeHeadEnd()
    {
        var block = IndexHtmlPatcher.BuildBlock();

        var result = IndexHtmlPatcher.Apply(Page, block);

        Assert.Contains("<title>Jellyfin</title>" + block + "</head>", result, StringComparison.Ordinal);
    }

    [Fact]
    public void Apply_Twice_KeepsOneBlock()
    {
        var once = IndexHtmlPatcher.Apply(Page, IndexHtmlPatcher.BuildBlock());

        var twice = IndexHtmlPatcher.Apply(once, IndexHtmlPatcher.BuildBlock());

        Assert.Single(twice.Split(IndexHtmlPatcher.StartMarker)[1..]);
        Assert.Single(twice.Split(IndexHtmlPatcher.ScriptSrc)[1..]);
    }

    [Fact]
    public void Apply_WithoutHead_ReturnsHtmlUnchanged() =>
        Assert.Equal("<p>no head</p>", IndexHtmlPatcher.Apply("<p>no head</p>", IndexHtmlPatcher.BuildBlock()));

    [Fact]
    public void RemoveBlock_RestoresOriginal()
    {
        var patched = IndexHtmlPatcher.Apply(Page, IndexHtmlPatcher.BuildBlock());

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
