using System.Text.Json;
using System.Text.RegularExpressions;
using MediaBrowser.Common.Configuration;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.AmbientDark.Avatars;

/// <summary>
/// Gallery images in <c>&lt;plugin configurations&gt;/AmbientDark/avatars</c> with their list in
/// <c>avatars.json</c>.
/// </summary>
public sealed partial class AvatarStore(IApplicationPaths applicationPaths, ILogger<AvatarStore> logger)
{
    public const long MaxFileBytes = 1024 * 1024;
    public const int MaxLabelLength = 40;

    private const string FolderName = "AmbientDark";
    private const string ImagesFolderName = "avatars";
    private const string IndexFileName = "avatars.json";
    private const int CopyBufferBytes = 81920;

    private static readonly JsonSerializerOptions JsonOptions = new() { WriteIndented = true };

    private readonly Lock _sync = new();
    private readonly string _root = Path.Combine(applicationPaths.PluginConfigurationsPath, FolderName);

    public string ImagesPath => Path.Combine(_root, ImagesFolderName);

    private string IndexPath => Path.Combine(_root, IndexFileName);

    public static bool IsValidId(string? id) => id is not null && IdRegex().IsMatch(id);

    public IReadOnlyList<AvatarEntry> List()
    {
        lock (_sync)
        {
            return [.. LoadIndex().OrderBy(entry => entry.Order)];
        }
    }

    public AvatarEntry? Find(string id)
    {
        lock (_sync)
        {
            return LoadIndex().FirstOrDefault(entry => entry.Id == id);
        }
    }

    public string GetFilePath(AvatarEntry entry) => Path.Combine(ImagesPath, entry.FileName);

    public async Task<AvatarEntry> AddAsync(Stream content, string originalFileName, CancellationToken cancellationToken)
    {
        var data = await ReadLimitedAsync(content, cancellationToken).ConfigureAwait(false);
        var format = ImageSniffer.Detect(data)
            ?? throw new AvatarValidationException(AvatarValidationException.UnsupportedFormat, "Only PNG, JPEG and WebP images are allowed.");
        var id = Guid.NewGuid().ToString("N");
        var entry = new AvatarEntry { Id = id, FileName = id + format.Extension, Label = CreateLabel(originalFileName) };

        // The new id is unique and not listed yet, so the file needs no lock. Not cancelled: the upload is
        // complete, and a cancelled write would leave a partial file that no entry points to.
        Directory.CreateDirectory(ImagesPath);
        await File.WriteAllBytesAsync(GetFilePath(entry), data, CancellationToken.None).ConfigureAwait(false);
        lock (_sync)
        {
            var index = LoadIndex();
            entry.Order = index.Count == 0 ? 0 : index.Max(e => e.Order) + 1;
            index.Add(entry);
            SaveIndex(index);
        }

        return entry;
    }

    public bool Delete(string id)
    {
        lock (_sync)
        {
            var index = LoadIndex();
            var entry = index.FirstOrDefault(e => e.Id == id);
            if (entry is null)
            {
                return false;
            }

            index.Remove(entry);
            SaveIndex(index);
            TryDeleteFile(GetFilePath(entry));
            return true;
        }
    }

    /// <summary>Puts the listed ids first, in the given order; unknown ids are ignored.</summary>
    public void Reorder(IReadOnlyList<string> orderedIds)
    {
        lock (_sync)
        {
            var index = LoadIndex();
            var sorted = index
                .OrderBy(entry => RankOf(orderedIds, entry.Id))
                .ThenBy(entry => entry.Order)
                .ToList();
            for (var position = 0; position < sorted.Count; position++)
            {
                sorted[position].Order = position;
            }

            SaveIndex(sorted);
        }
    }

    internal static string CreateLabel(string? fileName)
    {
        var label = Path.GetFileNameWithoutExtension(fileName ?? string.Empty).Replace('_', ' ').Trim();
        if (label.Length == 0)
        {
            return "Avatar";
        }

        return label.Length <= MaxLabelLength ? label : label[..MaxLabelLength];
    }

    private static int RankOf(IReadOnlyList<string> orderedIds, string id)
    {
        for (var position = 0; position < orderedIds.Count; position++)
        {
            if (orderedIds[position] == id)
            {
                return position;
            }
        }

        return int.MaxValue;
    }

    private static async Task<byte[]> ReadLimitedAsync(Stream content, CancellationToken cancellationToken)
    {
        using var buffer = new MemoryStream();
        var chunk = new byte[CopyBufferBytes];
        int read;
        while ((read = await content.ReadAsync(chunk, cancellationToken).ConfigureAwait(false)) > 0)
        {
            if (buffer.Length + read > MaxFileBytes)
            {
                throw new AvatarValidationException(AvatarValidationException.TooLarge, "The image is larger than 1 MB.");
            }

            await buffer.WriteAsync(chunk.AsMemory(0, read), cancellationToken).ConfigureAwait(false);
        }

        return buffer.ToArray();
    }

    private List<AvatarEntry> LoadIndex()
    {
        if (!File.Exists(IndexPath))
        {
            return [];
        }

        try
        {
            return JsonSerializer.Deserialize<List<AvatarEntry>>(File.ReadAllText(IndexPath), JsonOptions) ?? [];
        }
        catch (JsonException ex)
        {
            logger.LogError(ex, "Ambient Dark: {Path} is damaged; the gallery is shown empty", IndexPath);
            return [];
        }
    }

    private void SaveIndex(List<AvatarEntry> index)
    {
        Directory.CreateDirectory(_root);
        File.WriteAllText(IndexPath, JsonSerializer.Serialize(index, JsonOptions));
    }

    private void TryDeleteFile(string path)
    {
        try
        {
            File.Delete(path);
        }
        catch (IOException ex)
        {
            logger.LogWarning(ex, "Ambient Dark: could not delete {Path}", path);
        }
    }

    [GeneratedRegex("^[0-9a-f]{32}$")]
    private static partial Regex IdRegex();
}
