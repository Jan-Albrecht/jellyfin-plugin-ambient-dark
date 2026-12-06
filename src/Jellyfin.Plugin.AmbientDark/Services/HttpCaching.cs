using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Http;
using Microsoft.Net.Http.Headers;

namespace Jellyfin.Plugin.AmbientDark.Services;

/// <summary>
/// ETag helpers: browsers re-check (<c>no-cache</c>) but don't re-download unchanged files.
/// </summary>
public static class HttpCaching
{
    private const int ETagHashBytes = 16;
    private const string Revalidate = "no-cache";

    public static string CreateETag(string text) => CreateETag(Encoding.UTF8.GetBytes(text));

    public static string CreateETag(byte[] content) =>
        "\"" + Convert.ToHexString(SHA256.HashData(content), 0, ETagHashBytes) + "\"";

    public static bool IsNotModified(HttpRequest request, string etag) =>
        request.Headers.IfNoneMatch.ToString().Contains(etag, StringComparison.Ordinal);

    public static void SetRevalidateHeaders(HttpResponse response, string etag)
    {
        response.Headers[HeaderNames.CacheControl] = Revalidate;
        response.Headers[HeaderNames.ETag] = etag;
    }
}
