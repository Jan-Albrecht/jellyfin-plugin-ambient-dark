using System.Collections.Concurrent;
using System.Reflection;
using System.Text;

namespace Jellyfin.Plugin.AmbientDark.Services;

/// <summary>
/// Reads files embedded from <c>Resources/**</c> into the plugin assembly.
/// </summary>
public static class EmbeddedResources
{
    private const string Prefix = "Jellyfin.Plugin.AmbientDark.Resources.";

    private static readonly Assembly ResourceAssembly = typeof(EmbeddedResources).Assembly;
    private static readonly ConcurrentDictionary<string, byte[]> Cache = new(StringComparer.Ordinal);

    /// <param name="relativeName">Path below <c>Resources</c> with dots, e.g. <c>css.01-header.css</c>.</param>
    public static byte[] ReadBytes(string relativeName) => Cache.GetOrAdd(relativeName, Load);

    public static string ReadText(string relativeName) => Encoding.UTF8.GetString(ReadBytes(relativeName));

    /// <summary>Relative names (with dots, e.g. <c>fonts.inter-normal-latin.woff2</c>) of the files in one folder.</summary>
    /// <param name="folder">Folder directly below <c>Resources</c>, e.g. <c>fonts</c>.</param>
    public static IReadOnlyList<string> ListFolder(string folder)
    {
        var prefix = Prefix + folder + ".";
        return
        [
            .. ResourceAssembly.GetManifestResourceNames()
                .Where(name => name.StartsWith(prefix, StringComparison.Ordinal))
                .Select(name => name[Prefix.Length..])
                .Order(StringComparer.Ordinal),
        ];
    }

    private static byte[] Load(string relativeName)
    {
        using var stream = ResourceAssembly.GetManifestResourceStream(Prefix + relativeName)
            ?? throw new InvalidOperationException($"Embedded resource not found: {relativeName}");
        using var buffer = new MemoryStream();
        stream.CopyTo(buffer);
        return buffer.ToArray();
    }
}
