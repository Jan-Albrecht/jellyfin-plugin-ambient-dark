using System.Text;
using Jellyfin.Plugin.AmbientDark.Injection;
using Microsoft.AspNetCore.Http;

namespace Jellyfin.Plugin.AmbientDark.Tests.Injection;

public sealed class IndexHtmlMiddlewareTests
{
    private const string Page = "<html><head></head><body></body></html>";
    private const string HtmlType = "text/html";

    private readonly InjectionState _state = new();

    private static RequestDelegate Serve(string body, string contentType, int status = StatusCodes.Status200OK) => context =>
    {
        context.Response.StatusCode = status;
        context.Response.ContentType = contentType;
        context.Response.Headers.ETag = "\"file\"";
        context.Response.ContentLength = Encoding.UTF8.GetByteCount(body);
        return context.Response.WriteAsync(body);
    };

    private static DefaultHttpContext CreateContext(string path, string method = "GET")
    {
        var context = new DefaultHttpContext();
        context.Request.Method = method;
        context.Request.Path = path;
        context.Request.Headers.AcceptEncoding = "gzip, br";
        context.Request.Headers.IfNoneMatch = "\"old\"";
        context.Response.Body = new MemoryStream();
        return context;
    }

    private static string ReadBody(HttpContext context)
    {
        context.Response.Body.Position = 0;
        return new StreamReader(context.Response.Body).ReadToEnd();
    }

    private async Task<DefaultHttpContext> InvokeAsync(string path, RequestDelegate next, string method = "GET")
    {
        var context = CreateContext(path, method);
        await new IndexHtmlMiddleware(next, _state).InvokeAsync(context);
        return context;
    }

    [Theory]
    [InlineData("/web/")]
    [InlineData("/web/index.html")]
    [InlineData("/jellyfin/web/index.html")]
    public async Task ServeTime_IndexHtml_IsInjected(string path)
    {
        _state.SetStatus(new InjectionStatus(InjectionMode.ServeTime, null));

        var context = await InvokeAsync(path, Serve(Page, HtmlType));
        var body = ReadBody(context);

        Assert.Contains(IndexHtmlPatcher.StartMarker, body, StringComparison.Ordinal);
        Assert.Equal(Encoding.UTF8.GetByteCount(body), context.Response.ContentLength);
        Assert.False(context.Response.Headers.ContainsKey("ETag"));
        Assert.False(context.Request.Headers.ContainsKey("Accept-Encoding"));
        Assert.False(context.Request.Headers.ContainsKey("If-None-Match"));
        Assert.NotNull(_state.LastServedUtc);
    }

    // The movie detail page's panel needs the client script and has no switch, so the script always comes along.
    [Fact]
    public async Task ServeTime_IndexHtml_GetsThemeAndScript()
    {
        _state.SetStatus(new InjectionStatus(InjectionMode.ServeTime, null));

        var body = ReadBody(await InvokeAsync("/web/", Serve(Page, HtmlType)));

        Assert.Contains(IndexHtmlPatcher.ThemeHref, body, StringComparison.Ordinal);
        Assert.Contains(IndexHtmlPatcher.ScriptSrc, body, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData(InjectionMode.None, "/web/index.html", "GET")]
    [InlineData(InjectionMode.Branding, "/web/index.html", "GET")]
    [InlineData(InjectionMode.ServeTime, "/web/main.js", "GET")]
    [InlineData(InjectionMode.ServeTime, "/web/index.html", "HEAD")]
    public async Task OtherRequests_PassThroughUntouched(InjectionMode mode, string path, string method)
    {
        _state.SetStatus(new InjectionStatus(mode, null));

        var context = await InvokeAsync(path, Serve(Page, HtmlType), method);

        Assert.Equal(Page, ReadBody(context));
        Assert.True(context.Request.Headers.ContainsKey("Accept-Encoding"));
    }

    [Theory]
    [InlineData(StatusCodes.Status404NotFound, HtmlType)]
    [InlineData(StatusCodes.Status200OK, "application/octet-stream")]
    public async Task ServeTime_NonHtmlOrError_IsCopiedAsIs(int status, string contentType)
    {
        _state.SetStatus(new InjectionStatus(InjectionMode.ServeTime, null));

        var context = await InvokeAsync("/web/index.html", Serve(Page, contentType, status));

        Assert.Equal(Page, ReadBody(context));
        Assert.Null(_state.LastServedUtc);
    }
}
