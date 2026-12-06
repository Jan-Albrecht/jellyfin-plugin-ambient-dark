using Jellyfin.Plugin.AmbientDark.Avatars;

namespace Jellyfin.Plugin.AmbientDark.Tests.Avatars;

public sealed class ImageSnifferTests
{
    public static readonly byte[] PngBytes = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x01];
    public static readonly byte[] JpegBytes = [0xFF, 0xD8, 0xFF, 0xE0, 0x00];
    public static readonly byte[] WebpBytes = "RIFF\0\0\0\0WEBPVP8 "u8.ToArray();

    [Fact]
    public void Detect_KnownFormats()
    {
        Assert.Same(ImageSniffer.Png, ImageSniffer.Detect(PngBytes));
        Assert.Same(ImageSniffer.Jpeg, ImageSniffer.Detect(JpegBytes));
        Assert.Same(ImageSniffer.Webp, ImageSniffer.Detect(WebpBytes));
    }

    [Fact]
    public void Detect_UnknownOrShort_ReturnsNull()
    {
        Assert.Null(ImageSniffer.Detect("GIF89a"u8));
        Assert.Null(ImageSniffer.Detect("RIFF"u8));
        Assert.Null(ImageSniffer.Detect("RIFF\0\0\0\0WAVE"u8));
        Assert.Null(ImageSniffer.Detect([]));
    }

    [Theory]
    [InlineData("a.png", ".png")]
    [InlineData("a.JPG", ".jpg")]
    [InlineData("a.webp", ".webp")]
    public void FromFileName_KnownExtensions(string fileName, string extension) =>
        Assert.Equal(extension, ImageSniffer.FromFileName(fileName)!.Extension);

    [Fact]
    public void FromFileName_UnknownExtension_ReturnsNull() => Assert.Null(ImageSniffer.FromFileName("a.gif"));

    [Theory]
    [InlineData("users/alice", "users", true)]
    [InlineData("users/../etc", "users", false)]
    [InlineData("users-other/alice", "users", false)]
    public void PathGuard_IsInside(string path, string folder, bool expected)
    {
        var root = AppContext.BaseDirectory;

        Assert.Equal(expected, PathGuard.IsInside(Path.Combine(root, path), Path.Combine(root, folder)));
    }
}
