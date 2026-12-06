using System.Collections.Concurrent;
using System.Collections.Frozen;

namespace Jellyfin.Plugin.AmbientDark.Services;

/// <summary>An embedded file ready to serve, with its HTTP entity tag.</summary>
public sealed record EmbeddedFile(byte[] Content, string ETag);

/// <summary>
/// The theme's web fonts, embedded from <c>Resources/fonts</c> and served at <c>/AmbientDark/fonts/…</c>
/// instead of Google Fonts. Only these exact file names are served, so a request can
/// never reach another embedded file.
/// </summary>
public static class FontCatalog
{
    public const string ContentType = "font/woff2";
    public const string Folder = "fonts";
    public const string Extension = ".woff2";

    private static readonly Lazy<FrozenSet<string>> Names = new(LoadNames);
    private static readonly ConcurrentDictionary<string, EmbeddedFile> Files = new(StringComparer.Ordinal);

    /// <summary>File names of all embedded fonts, e.g. <c>inter-normal-latin.woff2</c>.</summary>
    public static IReadOnlySet<string> FileNames => Names.Value;

    /// <returns>The font, or <c>null</c> if <paramref name="fileName"/> is not one of <see cref="FileNames"/>.</returns>
    public static EmbeddedFile? Find(string fileName) =>
        Names.Value.Contains(fileName) ? Files.GetOrAdd(fileName, Load) : null;

    private static EmbeddedFile Load(string fileName)
    {
        var content = EmbeddedResources.ReadBytes(Folder + "." + fileName);
        return new EmbeddedFile(content, HttpCaching.CreateETag(content));
    }

    private static FrozenSet<string> LoadNames() =>
        EmbeddedResources.ListFolder(Folder)
            .Where(name => name.EndsWith(Extension, StringComparison.Ordinal))
            .Select(name => name[(Folder.Length + 1)..])
            .ToFrozenSet(StringComparer.Ordinal);
}
