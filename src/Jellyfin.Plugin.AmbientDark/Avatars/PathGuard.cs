namespace Jellyfin.Plugin.AmbientDark.Avatars;

/// <summary>
/// Blocks paths that escape their folder (e.g. user names containing <c>..</c>).
/// </summary>
public static class PathGuard
{
    public static bool IsInside(string path, string folder)
    {
        var comparison = OperatingSystem.IsWindows() ? StringComparison.OrdinalIgnoreCase : StringComparison.Ordinal;
        var fullPath = Path.GetFullPath(path);
        var fullFolder = Path.TrimEndingDirectorySeparator(Path.GetFullPath(folder)) + Path.DirectorySeparatorChar;
        return fullPath.StartsWith(fullFolder, comparison);
    }
}
