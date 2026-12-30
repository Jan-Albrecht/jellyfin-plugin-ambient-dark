using Jellyfin.Plugin.AmbientDark.Api;
using Jellyfin.Plugin.AmbientDark.Configuration;
using Jellyfin.Plugin.AmbientDark.Injection;
using Jellyfin.Plugin.AmbientDark.Services;
using Jellyfin.Plugin.AmbientDark.Tests.Helpers;
using MediaBrowser.Common.Api;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace Jellyfin.Plugin.AmbientDark.Tests.Api;

public sealed class ThemeControllerTests
{
    private const string KnownFont = "inter-normal-latin.woff2";

    private readonly FakeConfigurationSource _config = new();
    private readonly InjectionState _state = new();
    private readonly ThemeController _controller;

    public ThemeControllerTests()
    {
        _controller = new ThemeController(new ThemeBuilder(new FakeLibraryCoverSource()), _config, _state)
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() },
        };
    }

    [Fact]
    public void GetTheme_ReturnsCssWithRevalidationHeaders()
    {
        var result = Assert.IsType<ContentResult>(_controller.GetTheme());

        Assert.Equal("text/css; charset=utf-8", result.ContentType);
        Assert.Contains("--t-accent", result.Content, StringComparison.Ordinal);
        Assert.Equal("no-cache", _controller.Response.Headers.CacheControl.ToString());
        Assert.False(string.IsNullOrEmpty(_controller.Response.Headers.ETag.ToString()));
    }

    [Fact]
    public void GetTheme_MatchingETag_Returns304()
    {
        var etag = new ThemeBuilder(new FakeLibraryCoverSource()).GetTheme(_config.Current).ETag;
        _controller.Request.Headers.IfNoneMatch = etag;

        var result = Assert.IsType<StatusCodeResult>(_controller.GetTheme());

        Assert.Equal(StatusCodes.Status304NotModified, result.StatusCode);
    }

    [Fact]
    public void GetTilePreview_ReturnsTheDesignInTheAccentWithRevalidationHeaders()
    {
        var result = Assert.IsType<ContentResult>(_controller.GetTilePreview(LibraryTileDesigns.Cinema, "#3366FF"));

        Assert.Equal("text/css; charset=utf-8", result.ContentType);
        Assert.Equal(ThemeBuilder.BuildTilePreview(LibraryTileDesigns.Cinema, "#3366FF"), result.Content);
        Assert.Equal("no-cache", _controller.Response.Headers.CacheControl.ToString());
        Assert.False(string.IsNullOrEmpty(_controller.Response.Headers.ETag.ToString()));
    }

    [Fact]
    public void GetTilePreview_MatchingETag_Returns304()
    {
        _controller.Request.Headers.IfNoneMatch = HttpCaching.CreateETag(ThemeBuilder.BuildTilePreview(null, null));

        var result = Assert.IsType<StatusCodeResult>(_controller.GetTilePreview(null, null));

        Assert.Equal(StatusCodes.Status304NotModified, result.StatusCode);
    }

    // Only the settings page asks for it, with the admin's token; the theme itself stays anonymous for the sign-in page.
    [Fact]
    public void GetTilePreview_IsForAdminsOnly()
    {
        var authorize = typeof(ThemeController).GetMethod(nameof(ThemeController.GetTilePreview))!
            .GetCustomAttributes(typeof(AuthorizeAttribute), inherit: false)
            .Cast<AuthorizeAttribute>()
            .Single();

        Assert.Equal(Policies.RequiresElevation, authorize.Policy);
    }

    [Fact]
    public void GetGlowPreview_ReturnsTheGlowInTheAccentWithRevalidationHeaders()
    {
        var result = Assert.IsType<ContentResult>(_controller.GetGlowPreview("#3366FF"));

        Assert.Equal("text/css; charset=utf-8", result.ContentType);
        Assert.Equal(ThemeBuilder.BuildGlowPreview("#3366FF"), result.Content);
        Assert.Equal("no-cache", _controller.Response.Headers.CacheControl.ToString());
        Assert.False(string.IsNullOrEmpty(_controller.Response.Headers.ETag.ToString()));
    }

    [Fact]
    public void GetGlowPreview_IsForAdminsOnly()
    {
        var authorize = typeof(ThemeController).GetMethod(nameof(ThemeController.GetGlowPreview))!
            .GetCustomAttributes(typeof(AuthorizeAttribute), inherit: false)
            .Cast<AuthorizeAttribute>()
            .Single();

        Assert.Equal(Policies.RequiresElevation, authorize.Policy);
    }

    [Fact]
    public void GetScript_ReturnsJavaScript()
    {
        var result = Assert.IsType<FileContentResult>(_controller.GetScript());

        Assert.Equal("text/javascript; charset=utf-8", result.ContentType);
        Assert.NotEmpty(result.FileContents);
    }

    [Fact]
    public void GetStrings_ReturnsEveryLanguageAsJsonWithRevalidationHeaders()
    {
        var result = Assert.IsType<ContentResult>(_controller.GetStrings());

        Assert.Equal("application/json; charset=utf-8", result.ContentType);
        Assert.Equal(StringTables.Json, result.Content);
        Assert.Equal("no-cache", _controller.Response.Headers.CacheControl.ToString());
        Assert.Equal(StringTables.ETag, _controller.Response.Headers.ETag.ToString());
    }

    [Fact]
    public void GetStrings_MatchingETag_Returns304()
    {
        _controller.Request.Headers.IfNoneMatch = StringTables.ETag;

        var result = Assert.IsType<StatusCodeResult>(_controller.GetStrings());

        Assert.Equal(StatusCodes.Status304NotModified, result.StatusCode);
    }

    // The client script loads its texts with its settings, also on the sign-in page.
    [Fact]
    public void GetStrings_IsAnonymous()
    {
        var anonymous = typeof(ThemeController).GetMethod(nameof(ThemeController.GetStrings))!
            .GetCustomAttributes(typeof(AllowAnonymousAttribute), inherit: false);

        Assert.Single(anonymous);
    }


    [Fact]
    public void GetFont_KnownFile_ReturnsWoff2WithRevalidationHeaders()
    {
        var result = Assert.IsType<FileContentResult>(_controller.GetFont(KnownFont));

        Assert.Equal("font/woff2", result.ContentType);
        Assert.Equal(FontCatalog.Find(KnownFont)!.Content, result.FileContents);
        Assert.Equal("no-cache", _controller.Response.Headers.CacheControl.ToString());
        Assert.Equal(FontCatalog.Find(KnownFont)!.ETag, _controller.Response.Headers.ETag.ToString());
    }

    [Fact]
    public void GetFont_MatchingETag_Returns304()
    {
        _controller.Request.Headers.IfNoneMatch = FontCatalog.Find(KnownFont)!.ETag;

        var result = Assert.IsType<StatusCodeResult>(_controller.GetFont(KnownFont));

        Assert.Equal(StatusCodes.Status304NotModified, result.StatusCode);
    }

    [Theory]
    [InlineData("missing.woff2")]
    [InlineData("OFL-inter.txt")]
    [InlineData("..%2Fcss%2F01-header.css")]
    public void GetFont_NotAnEmbeddedFont_Returns404(string fileName)
    {
        Assert.IsType<NotFoundResult>(_controller.GetFont(fileName));
        Assert.True(string.IsNullOrEmpty(_controller.Response.Headers.ETag.ToString()));
    }

    [Fact]
    public void GetClientConfig_MirrorsSettings()
    {
        _config.Current = new PluginConfiguration { EnableAlphaHighlight = true, ForceNoPagination = true, AllowOwnUploads = false };

        var dto = _controller.GetClientConfig().Value!;

        Assert.True(dto.EnableAlphaHighlight);
        Assert.True(dto.ForceNoPagination);
        Assert.False(dto.AllowOwnUploads);
        Assert.True(dto.EnableAvatarGallery);
        Assert.False(dto.AlphaClickJumps);
        Assert.False(dto.FitTileNames);
        Assert.Equal(LibraryTileDesigns.Glow, dto.TileDesign);
    }

    // The script fits the names in the design's font, so it gets the design as the settings page lists it.
    [Theory]
    [InlineData(LibraryTileDesigns.Cinema, LibraryTileDesigns.Cinema)]
    [InlineData("lightstreak", LibraryTileDesigns.LightStreak)]
    public void GetClientConfig_TilesWithBigNames_FitThemInTheirDesign(string stored, string design)
    {
        _config.Current = new PluginConfiguration { LibraryTileDesign = stored };

        var dto = _controller.GetClientConfig().Value!;

        Assert.True(dto.FitTileNames);
        Assert.Equal(design, dto.TileDesign);
    }

    [Theory]
    [InlineData(InjectionMode.ServeTime, true, true)]
    [InlineData(InjectionMode.IndexFile, true, true)]
    [InlineData(InjectionMode.Branding, false, false)]
    [InlineData(InjectionMode.None, false, false)]
    public void GetStatus_ReportsMode(InjectionMode mode, bool flashFix, bool script)
    {
        _state.SetStatus(new InjectionStatus(mode, "reason"));

        var dto = _controller.GetStatus().Value!;

        Assert.Equal(mode.ToString(), dto.InjectionMode);
        Assert.Equal(flashFix, dto.FlashFixActive);
        Assert.Equal(script, dto.ScriptActive);
        Assert.Equal("reason", dto.LastError);
        Assert.False(string.IsNullOrEmpty(dto.Version));
    }
}
