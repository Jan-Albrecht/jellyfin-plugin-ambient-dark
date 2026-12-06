using System.Globalization;
using System.Text.RegularExpressions;
using System.Xml.Linq;
using Jellyfin.Plugin.AmbientDark.Services;
using Jellyfin.Plugin.AmbientDark.Tests.Helpers;

namespace Jellyfin.Plugin.AmbientDark.Tests.Assets;

/// <summary>
/// <c>assets/ambient-dark-plugin-image.svg</c> is the picture on Dashboard → Plugins (meta.json <c>imagePath</c>).
/// Jellyfin shows it in a 16:9 frame on the plugin page and crops it to fill
/// (<c>background-size: cover</c>) on the plugin cards, so the logo must sit in the middle with room around it.
/// It is grey only: the logo is the icon, which is drawn in greys.
/// </summary>
public sealed partial class PluginImageTests
{
    private const int AspectWidth = 16;
    private const int AspectHeight = 9;
    private const double Half = 0.5;
    private const double CentreTolerance = 1;

    /// <summary>Widest plugin card: full width on a narrow screen, an image area of about 560 × 158 px.</summary>
    private const double WidestCardRatio = 3.5;

    /// <summary>
    /// Height of the visible logo (eclipse, halo and smoke, pixels at least 5 % opaque) in the icon's own 512-unit
    /// coordinates. The logo is drawn around the centre of the icon's viewBox.
    /// </summary>
    private const double LogoExtent = 335;

    private static readonly XNamespace Svg = "http://www.w3.org/2000/svg";
    private static readonly string PluginImage = File.ReadAllText(RepositoryPaths.Combine("assets", "ambient-dark-plugin-image.svg"));
    private static readonly string Icon = EmbeddedResources.ReadText("img.ambient-dark-icon.svg");

    [Fact]
    public void Canvas_Is16By9()
    {
        var (width, height) = CanvasSize();

        Assert.Equal(width * AspectHeight, height * AspectWidth);
    }

    [Fact]
    public void Logo_IsTheIcon() =>
        Assert.True(
            PluginImage.Contains(Icon, StringComparison.Ordinal),
            @"Run .\render-assets.ps1 -PluginImageOnly: it pastes the icon into assets/ambient-dark-plugin-image.svg");

    [Fact]
    public void Image_IsGreyOnly()
    {
        var colours = HexColour().Matches(PluginImage).Select(match => ColorMath.FromHexDigits(match.Groups["hex"].ValueSpan)).ToList();

        Assert.NotEmpty(colours);
        Assert.All(colours, colour => Assert.True(AccentPalette.IsGrey(colour), $"#{ColorMath.ToHexDigits(colour)} is not grey"));
    }

    [Fact]
    public void Logo_IsCentred()
    {
        var (width, height) = CanvasSize();
        var (left, top, scale) = LogoPlacement();
        var (iconWidth, iconHeight) = ViewBoxSize(Icon);

        Assert.Equal(width * Half, left + (scale * iconWidth * Half), CentreTolerance);
        Assert.Equal(height * Half, top + (scale * iconHeight * Half), CentreTolerance);
    }

    [Fact]
    public void Logo_SurvivesTheWidestCardCrop()
    {
        var (width, _) = CanvasSize();
        var (_, _, scale) = LogoPlacement();

        Assert.True(LogoExtent * scale <= width / WidestCardRatio, $"logo scale {scale} is too large for a {WidestCardRatio}:1 card");
    }

    private static (double Width, double Height) CanvasSize() => ViewBoxSize(PluginImage);

    private static (double Width, double Height) ViewBoxSize(string svg)
    {
        var viewBox = XElement.Parse(svg).Attribute("viewBox")!.Value
            .Split(' ')
            .Select(value => double.Parse(value, CultureInfo.InvariantCulture))
            .ToArray();
        return (viewBox[2], viewBox[3]);
    }

    private static (double Left, double Top, double Scale) LogoPlacement()
    {
        var transform = XElement.Parse(PluginImage).Elements(Svg + "g").Single().Attribute("transform")!.Value;
        var translate = Translate().Match(transform);
        var scale = Scale().Match(transform);
        return (Number(translate, "x"), Number(translate, "y"), Number(scale, "s"));
    }

    private static double Number(Match match, string group)
    {
        Assert.True(match.Success, "transform not found");
        return double.Parse(match.Groups[group].Value, CultureInfo.InvariantCulture);
    }

    [GeneratedRegex(@"translate\((?<x>[\d.]+) (?<y>[\d.]+)\)")]
    private static partial Regex Translate();

    [GeneratedRegex(@"scale\((?<s>[\d.]+)\)")]
    private static partial Regex Scale();

    [GeneratedRegex("#(?<hex>[0-9A-Fa-f]{6})(?![0-9A-Fa-f])")]
    private static partial Regex HexColour();
}
