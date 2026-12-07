using System.Text.RegularExpressions;

namespace Jellyfin.Plugin.AmbientDark.Tests.Helpers;

/// <summary>Reading the theme's CSS sections in tests.</summary>
internal static class CssRules
{
    /// <summary>The rule whose selector list contains <paramref name="selector"/>, up to its closing brace.</summary>
    public static string Rule(string css, string selector)
    {
        var start = css.IndexOf(selector, StringComparison.Ordinal);
        Assert.True(start >= 0, $"no rule for {selector}");

        // Rules end with "}" on a line of its own; placeholders in selectors contain braces too.
        var end = css.IndexOf("\n}", start, StringComparison.Ordinal);
        return css[start..end];
    }

    /// <summary>How often <paramref name="value"/> occurs in <paramref name="text"/>.</summary>
    public static int CountOf(string text, string value) => Regex.Count(text, Regex.Escape(value));
}
