using System.Diagnostics.CodeAnalysis;
using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace Jellyfin.Plugin.AmbientDark.Services;

/// <summary>
/// CSS and SVG text helpers: hex colours and safe string values.
/// </summary>
public static partial class CssText
{
    public static bool IsHexColor([NotNullWhen(true)] string? value) => value is not null && HexColorRegex().IsMatch(value);

    /// <summary>
    /// Passes every <c>#RRGGBB</c> colour in <paramref name="text"/> (not part of a longer hex run) through
    /// <paramref name="map"/>. Colours that <paramref name="map"/> keeps stay byte for byte.
    /// </summary>
    public static string ReplaceHexColours(string text, Func<Rgb, Rgb> map) =>
        HexTokenRegex().Replace(text, match =>
        {
            var colour = ColorMath.FromHexDigits(match.Groups["hex"].ValueSpan);
            var mapped = map(colour);
            return mapped == colour ? match.Value : "#" + ColorMath.ToHexDigits(mapped);
        });

    /// <summary>
    /// Selector suffix that skips the cards of <paramref name="itemIds"/>: one <c>:not([data-id="…"])</c> per
    /// item, chained rather than a list inside one <c>:not()</c> so older TV browsers keep the rule. Jellyfin
    /// writes the item ID to the card's <c>data-id</c> in lowercase without dashes (<c>"N"</c> format).
    /// Empty for no items.
    /// </summary>
    public static string ExcludeCards(IEnumerable<Guid> itemIds) =>
        string.Concat(itemIds.Select(id => ":not([data-id=\"" + id.ToString("N", CultureInfo.InvariantCulture) + "\"])"));

    /// <summary>
    /// Escapes a value for use inside a double-quoted CSS string (e.g. <c>content: "…"</c>).
    /// </summary>
    public static string EscapeString(string? value)
    {
        var builder = new StringBuilder(value?.Length ?? 0);
        foreach (var character in value ?? string.Empty)
        {
            if (character is '\\' or '"')
            {
                builder.Append('\\').Append(character);
            }
            else if (char.IsControl(character))
            {
                builder.Append('\\').Append(((int)character).ToString("X", CultureInfo.InvariantCulture)).Append(' ');
            }
            else
            {
                builder.Append(character);
            }
        }

        return builder.ToString();
    }

    [GeneratedRegex("^#[0-9A-Fa-f]{6}$")]
    private static partial Regex HexColorRegex();

    /// <summary>#RRGGBB, not part of a longer hex run.</summary>
    [GeneratedRegex("#(?<hex>[0-9A-Fa-f]{6})(?![0-9A-Fa-f])")]
    private static partial Regex HexTokenRegex();
}
