namespace Jellyfin.Plugin.AmbientDark.Configuration;

/// <summary>
/// The looks the library tiles (My Media and "My Media (small)") can have. The setting is stored as text, so a value
/// this version doesn't know (an older or newer plugin, a hand-edited file) falls back to <see cref="Glow"/>.
/// </summary>
public static class LibraryTileDesigns
{
    /// <summary>Dark panel, soft accent glow, a short accent bar and the name in Outfit.</summary>
    public const string Glow = "Glow";

    /// <summary>Big name in capitals over a drawing for the type, such as a clapperboard for movies.</summary>
    public const string Cinema = "Cinema";

    /// <summary>Dark panel crossed by a band of light, the library icon above the name.</summary>
    public const string LightStreak = "LightStreak";

    /// <summary>Every design, in the order the settings page lists them.</summary>
    public static IReadOnlyList<string> All { get; } = [Glow, Cinema, LightStreak];

    /// <summary>
    /// Designs whose big names the client script fits to the tile (ambient-dark.js, <c>TILE_NAME_FITS</c>): a long
    /// word would otherwise break inside.
    /// </summary>
    public static IReadOnlyList<string> WithFittedNames { get; } = [Cinema, LightStreak];

    /// <summary>The design <paramref name="design"/> names (case ignored), or <see cref="Glow"/>.</summary>
    public static string Resolve(string? design) =>
        All.FirstOrDefault(known => string.Equals(known, design?.Trim(), StringComparison.OrdinalIgnoreCase)) ?? Glow;

    /// <summary>Whether <paramref name="config"/> shows the library tiles as <paramref name="design"/>.</summary>
    public static bool Uses(PluginConfiguration config, string design) =>
        string.Equals(Resolve(config.LibraryTileDesign), design, StringComparison.Ordinal);
}
