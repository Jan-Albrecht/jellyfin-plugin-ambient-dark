using System.Text;

namespace Jellyfin.Plugin.AmbientDark.Injection;

/// <summary>
/// Builds the Ambient Dark block for index.html and inserts it before <c>&lt;/head&gt;</c>.
/// URLs start with <c>../</c> because index.html lives under <c>{baseUrl}/web/</c>
/// while the plugin endpoints live under <c>{baseUrl}/AmbientDark/</c>.
/// </summary>
public static class IndexHtmlPatcher
{
    public const string StartMarker = "<!-- AmbientDark:start -->";
    public const string EndMarker = "<!-- AmbientDark:end -->";
    public const string ThemeHref = "../AmbientDark/theme.css";
    public const string ScriptSrc = "../AmbientDark/ambient-dark.js";

    private const string HeadEnd = "</head>";

    public static string BuildBlock(bool includeScript)
    {
        var builder = new StringBuilder();
        builder.Append(StartMarker).Append('\n');
        builder.Append("<link rel=\"stylesheet\" href=\"").Append(ThemeHref).Append("\">\n");
        if (includeScript)
        {
            builder.Append("<script type=\"module\" src=\"").Append(ScriptSrc).Append("\"></script>\n");
        }

        builder.Append(EndMarker).Append('\n');
        return builder.ToString();
    }

    public static string RemoveBlock(string html) => MarkerBlock.Remove(html, StartMarker, EndMarker);

    /// <summary>Replaces any old Ambient Dark block with <paramref name="block"/>.</summary>
    public static string Apply(string html, string block)
    {
        var clean = RemoveBlock(html);
        var headEnd = clean.IndexOf(HeadEnd, StringComparison.OrdinalIgnoreCase);
        return headEnd < 0 ? clean : clean.Insert(headEnd, block);
    }
}
