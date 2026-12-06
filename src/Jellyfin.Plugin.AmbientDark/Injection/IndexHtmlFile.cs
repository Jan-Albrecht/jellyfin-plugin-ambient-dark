using MediaBrowser.Common.Configuration;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.AmbientDark.Injection;

/// <summary>
/// Fallback 1: rewrites index.html in Jellyfin's web folder. Fails when the folder is read-only
/// (common in containers that don't run as root).
/// </summary>
public sealed class IndexHtmlFile(IApplicationPaths applicationPaths, ILogger<IndexHtmlFile> logger)
{
    private const string FileName = "index.html";

    public bool TryApply(string block, out string? error) =>
        TryRewrite(html => IndexHtmlPatcher.Apply(html, block), out error);

    public bool TryRemove(out string? error) => TryRewrite(IndexHtmlPatcher.RemoveBlock, out error);

    private bool TryRewrite(Func<string, string> transform, out string? error)
    {
        var webPath = applicationPaths.WebPath;
        if (string.IsNullOrEmpty(webPath))
        {
            error = "Jellyfin's web folder is not configured.";
            return false;
        }

        var path = Path.Combine(webPath, FileName);
        try
        {
            return Rewrite(path, transform, out error);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            logger.LogWarning(ex, "Ambient Dark: cannot update {Path}", path);
            error = $"{path} is read-only ({ex.Message})";
            return false;
        }
    }

    private static bool Rewrite(string path, Func<string, string> transform, out string? error)
    {
        if (!File.Exists(path))
        {
            error = $"{path} not found.";
            return false;
        }

        var html = File.ReadAllText(path);
        var updated = transform(html);
        if (!string.Equals(html, updated, StringComparison.Ordinal))
        {
            File.WriteAllText(path, updated);
        }

        error = null;
        return true;
    }
}
