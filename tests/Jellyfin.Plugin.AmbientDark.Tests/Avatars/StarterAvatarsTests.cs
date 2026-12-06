using System.Buffers.Binary;
using System.Text.RegularExpressions;
using Jellyfin.Plugin.AmbientDark.Avatars;
using Jellyfin.Plugin.AmbientDark.Services;
using Jellyfin.Plugin.AmbientDark.Tests.Helpers;

namespace Jellyfin.Plugin.AmbientDark.Tests.Avatars;

/// <summary>
/// The starter avatar set in <c>assets/avatars</c> is uploaded by hand through the
/// settings page, so every file must pass the gallery's own upload checks. They are grey only, so they
/// go with any accent.
/// </summary>
public sealed partial class StarterAvatarsTests
{
    private const int MinImages = 8;
    private const int MaxImages = 12;
    private const int ImageSize = 512;
    private const int PngWidthOffset = 16;
    private const int PngHeightOffset = 20;
    private const string StarterGroup = "Basic";

    private static readonly string AvatarFolder = RepositoryPaths.Combine("assets", "avatars");

    private static string[] Pngs => Directory.GetFiles(AvatarFolder, "*.png");

    private static string[] Sources => Directory.GetFiles(Path.Combine(AvatarFolder, "src"), "*.svg");

    [Fact]
    public void StarterSet_HasEightToTwelveImages_EachWithItsSvgSource()
    {
        Assert.InRange(Pngs.Length, MinImages, MaxImages);
        Assert.All(Pngs, png =>
            Assert.True(File.Exists(Path.Combine(AvatarFolder, "src", Path.GetFileNameWithoutExtension(png) + ".svg"))));
    }

    [Fact]
    public void EveryStarterAvatar_PassesTheUploadChecks()
    {
        Assert.All(Pngs, png =>
        {
            var data = File.ReadAllBytes(png);
            Assert.InRange(data.LongLength, 1, AvatarStore.MaxFileBytes);
            Assert.Same(ImageSniffer.Png, ImageSniffer.Detect(data));
            Assert.Equal(ImageSize, BinaryPrimitives.ReadInt32BigEndian(data.AsSpan(PngWidthOffset)));
            Assert.Equal(ImageSize, BinaryPrimitives.ReadInt32BigEndian(data.AsSpan(PngHeightOffset)));
        });
    }

    [Fact]
    public void EveryStarterAvatar_KeepsItsFileNameAsLabel()
    {
        Assert.All(Pngs, png =>
            Assert.Equal(Path.GetFileNameWithoutExtension(png), AvatarStore.CreateLabel(Path.GetFileName(png))));
    }

    [Fact]
    public void EveryStarterAvatar_IsInGroupBasic_WithACapitalisedCaption()
    {
        Assert.All(Pngs, png =>
        {
            var name = AvatarGroups.Parse(AvatarStore.CreateLabel(Path.GetFileName(png)));
            Assert.Equal(StarterGroup, name.Group);
            Assert.True(char.IsUpper(name.Caption[0]), $"caption of {png} should start with a capital letter");
        });
    }

    [Fact]
    public void EveryStarterAvatarSource_IsGreyOnly()
    {
        Assert.NotEmpty(Sources);
        Assert.All(Sources, svg =>
        {
            var colours = HexColour().Matches(File.ReadAllText(svg));
            Assert.NotEmpty(colours);
            Assert.All(colours, match =>
            {
                var colour = ColorMath.FromHexDigits(match.Groups["hex"].ValueSpan);
                Assert.True(colour.R == colour.G && colour.G == colour.B, $"{Path.GetFileName(svg)}: {match.Value} is not grey");
            });
        });
    }

    [GeneratedRegex("#(?<hex>[0-9A-Fa-f]{6})(?![0-9A-Fa-f])")]
    private static partial Regex HexColour();
}
