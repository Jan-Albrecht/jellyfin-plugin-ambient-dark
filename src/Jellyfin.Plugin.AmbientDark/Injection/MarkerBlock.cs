namespace Jellyfin.Plugin.AmbientDark.Injection;

/// <summary>
/// Removes a block of text between two markers (used for index.html and Branding CSS).
/// </summary>
public static class MarkerBlock
{
    public static string Remove(string text, string startMarker, string endMarker)
    {
        var start = text.IndexOf(startMarker, StringComparison.Ordinal);
        if (start < 0)
        {
            return text;
        }

        var end = text.IndexOf(endMarker, start, StringComparison.Ordinal);
        if (end < 0)
        {
            return text;
        }

        end += endMarker.Length;
        if (end < text.Length && text[end] == '\n')
        {
            end++;
        }

        return text.Remove(start, end - start);
    }
}
