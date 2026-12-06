using Jellyfin.Plugin.AmbientDark.Services;
using Microsoft.AspNetCore.Http;

namespace Jellyfin.Plugin.AmbientDark.Tests.Services;

public sealed class HttpCachingTests
{
    private const int QuotedHexLength = 34;

    [Fact]
    public void CreateETag_IsQuotedStableHex()
    {
        var etag = HttpCaching.CreateETag("body{}");

        Assert.Equal(QuotedHexLength, etag.Length);
        Assert.StartsWith("\"", etag, StringComparison.Ordinal);
        Assert.EndsWith("\"", etag, StringComparison.Ordinal);
        Assert.Equal(etag, HttpCaching.CreateETag("body{}"));
        Assert.NotEqual(etag, HttpCaching.CreateETag("body{ }"));
    }

    [Fact]
    public void IsNotModified_MatchesIfNoneMatch()
    {
        var context = new DefaultHttpContext();
        context.Request.Headers.IfNoneMatch = "\"abc\"";

        Assert.True(HttpCaching.IsNotModified(context.Request, "\"abc\""));
        Assert.False(HttpCaching.IsNotModified(context.Request, "\"def\""));
    }

    [Fact]
    public void SetRevalidateHeaders_SetsNoCacheAndETag()
    {
        var context = new DefaultHttpContext();

        HttpCaching.SetRevalidateHeaders(context.Response, "\"abc\"");

        Assert.Equal("no-cache", context.Response.Headers.CacheControl.ToString());
        Assert.Equal("\"abc\"", context.Response.Headers.ETag.ToString());
    }

    [Fact]
    public void EmbeddedResources_MissingFile_Throws() =>
        Assert.Throws<InvalidOperationException>(() => EmbeddedResources.ReadBytes("css.does-not-exist.css"));
}
