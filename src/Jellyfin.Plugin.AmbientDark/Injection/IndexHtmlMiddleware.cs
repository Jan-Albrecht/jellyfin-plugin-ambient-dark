using System.Text;
using Jellyfin.Plugin.AmbientDark.Configuration;
using Microsoft.AspNetCore.Http;
using Microsoft.Net.Http.Headers;

namespace Jellyfin.Plugin.AmbientDark.Injection;

/// <summary>
/// Serve-time injection: inserts the Ambient Dark block into index.html as Jellyfin serves it.
/// Nothing is written to disk, so updates and uninstalls need no cleanup.
/// </summary>
public sealed class IndexHtmlMiddleware(RequestDelegate next, InjectionState state, IAmbientDarkConfigurationSource configSource)
{
    private static readonly string[] IndexPathEndings = ["/web/", "/web/index.html"];

    // Request headers that would give us a compressed, partial or empty (304) body to patch.
    private static readonly string[] BlockingRequestHeaders =
    [
        HeaderNames.AcceptEncoding, HeaderNames.IfNoneMatch, HeaderNames.IfModifiedSince, HeaderNames.Range, HeaderNames.IfRange,
    ];

    public async Task InvokeAsync(HttpContext context)
    {
        if (!ShouldInject(context.Request))
        {
            await next(context).ConfigureAwait(false);
            return;
        }

        foreach (var header in BlockingRequestHeaders)
        {
            context.Request.Headers.Remove(header);
        }

        var originalBody = context.Response.Body;
        using var buffer = new MemoryStream();
        context.Response.Body = buffer;
        try
        {
            await next(context).ConfigureAwait(false);
        }
        finally
        {
            context.Response.Body = originalBody;
        }

        await WriteResponseAsync(context, buffer).ConfigureAwait(false);
    }

    private bool ShouldInject(HttpRequest request)
    {
        if (state.Status.Mode != InjectionMode.ServeTime || !HttpMethods.IsGet(request.Method))
        {
            return false;
        }

        var path = request.Path.Value ?? string.Empty;
        return IndexPathEndings.Any(ending => path.EndsWith(ending, StringComparison.OrdinalIgnoreCase));
    }

    private async Task WriteResponseAsync(HttpContext context, MemoryStream buffer)
    {
        var response = context.Response;
        var isHtml = response.ContentType?.StartsWith("text/html", StringComparison.OrdinalIgnoreCase) == true;
        if (response.StatusCode != StatusCodes.Status200OK || !isHtml)
        {
            buffer.Position = 0;
            await buffer.CopyToAsync(response.Body, context.RequestAborted).ConfigureAwait(false);
            return;
        }

        var html = Encoding.UTF8.GetString(buffer.GetBuffer(), 0, (int)buffer.Length);
        var block = IndexHtmlPatcher.BuildBlock(ClientFeatures.AnyEnabled(configSource.Current));
        var bytes = Encoding.UTF8.GetBytes(IndexHtmlPatcher.Apply(html, block));

        response.Headers.Remove(HeaderNames.ETag);
        response.Headers.Remove(HeaderNames.LastModified);
        response.ContentLength = bytes.Length;
        state.MarkServed(DateTimeOffset.UtcNow);
        await response.Body.WriteAsync(bytes, context.RequestAborted).ConfigureAwait(false);
    }
}
