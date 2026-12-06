using System.Globalization;

namespace Jellyfin.Plugin.AmbientDark.Avatars;

/// <summary>Group and caption of a gallery image, read from its label.</summary>
/// <param name="Group">Display name of the group, or <c>null</c> if the name has no group prefix.</param>
/// <param name="Caption">Text under the picture.</param>
public sealed record AvatarName(string? Group, string Caption);

/// <summary>A gallery image with its group and caption.</summary>
public sealed record GroupedAvatar(AvatarEntry Entry, string? Group, string Caption);

/// <summary>
/// Avatar groups. The label is the uploaded file name, so the part before the first
/// <c>-</c> is the group and the rest is the caption: <c>cars-red_porsche.png</c> → group "Cars",
/// caption "red porsche". Names without a prefix have no group; the pickers show them as "Other".
/// </summary>
public static class AvatarGroups
{
    public const char Separator = '-';

    /// <summary>Group names that differ only in upper/lower case are one group; sorting puts Ä next to A.</summary>
    private static readonly StringComparer GroupComparer = StringComparer.InvariantCultureIgnoreCase;

    public static AvatarName Parse(string label)
    {
        var separatorIndex = label.IndexOf(Separator, StringComparison.Ordinal);
        if (separatorIndex < 0)
        {
            return new AvatarName(null, label);
        }

        var group = label[..separatorIndex].Trim();
        var caption = label[(separatorIndex + 1)..].Trim();
        return group.Length == 0 || caption.Length == 0
            ? new AvatarName(null, label)
            : new AvatarName(Capitalize(group), caption);
    }

    /// <summary>
    /// Picker order: named groups A–Z, then the images without a group; inside a group the admin's
    /// order. A group is shown with the spelling of its first image.
    /// </summary>
    public static IReadOnlyList<GroupedAvatar> Arrange(IEnumerable<AvatarEntry> entries) =>
    [
        .. entries
            .OrderBy(entry => entry.Order)
            .Select(entry => (Entry: entry, Name: Parse(entry.Label)))
            .GroupBy(item => item.Name.Group, GroupComparer)
            .OrderBy(group => group.Key is null)
            .ThenBy(group => group.Key, GroupComparer)
            .SelectMany(group => group.Select(item => new GroupedAvatar(item.Entry, group.Key, item.Name.Caption))),
    ];

    private static string Capitalize(string text) =>
        char.ToUpper(text[0], CultureInfo.InvariantCulture) + text[1..];
}
