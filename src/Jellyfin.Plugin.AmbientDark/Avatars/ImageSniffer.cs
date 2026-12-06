namespace Jellyfin.Plugin.AmbientDark.Avatars;

/// <summary>An allowed avatar image type.</summary>
public sealed record AvatarImageFormat(string Extension, string MimeType);

/// <summary>
/// Detects PNG, JPEG and WebP from the file's first bytes; the client's content type is not trusted.
/// </summary>
public static class ImageSniffer
{
    public static readonly AvatarImageFormat Png = new(".png", "image/png");
    public static readonly AvatarImageFormat Jpeg = new(".jpg", "image/jpeg");
    public static readonly AvatarImageFormat Webp = new(".webp", "image/webp");

    private const int WebpTagOffset = 8;

    private static readonly byte[] PngSignature = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
    private static readonly byte[] JpegSignature = [0xFF, 0xD8, 0xFF];
    private static readonly byte[] RiffTag = "RIFF"u8.ToArray();
    private static readonly byte[] WebpTag = "WEBP"u8.ToArray();
    private static readonly AvatarImageFormat[] Formats = [Png, Jpeg, Webp];

    public static AvatarImageFormat? Detect(ReadOnlySpan<byte> data)
    {
        if (data.StartsWith(PngSignature))
        {
            return Png;
        }

        if (data.StartsWith(JpegSignature))
        {
            return Jpeg;
        }

        var isWebp = data.Length >= WebpTagOffset + WebpTag.Length
            && data.StartsWith(RiffTag)
            && data.Slice(WebpTagOffset, WebpTag.Length).SequenceEqual(WebpTag);
        return isWebp ? Webp : null;
    }

    public static AvatarImageFormat? FromFileName(string fileName)
    {
        var extension = Path.GetExtension(fileName);
        return Array.Find(Formats, format => format.Extension.Equals(extension, StringComparison.OrdinalIgnoreCase));
    }
}
