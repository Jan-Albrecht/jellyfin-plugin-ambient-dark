using Jellyfin.Plugin.AmbientDark.Configuration;
using Jellyfin.Plugin.AmbientDark.Injection;
using Jellyfin.Plugin.AmbientDark.Services;
using MediaBrowser.Common.Api;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace Jellyfin.Plugin.AmbientDark.Api;

/// <summary>
/// Theme, fonts, client script, its texts and status. Everything except the status and the tile preview is
/// anonymous because it must work on the sign-in page.
/// </summary>
[ApiController]
[Route("AmbientDark")]
public sealed class ThemeController(
    ThemeBuilder themeBuilder,
    IAmbientDarkConfigurationSource configSource,
    InjectionState injectionState) : ControllerBase
{
    private const string CssContentType = "text/css; charset=utf-8";
    private const string ScriptContentType = "text/javascript; charset=utf-8";
    private const string JsonContentType = "application/json; charset=utf-8";
    private const string ScriptResource = "js.ambient-dark.js";
    private const string UnknownVersion = "unknown";

    private static readonly Lazy<string> ScriptETag = new(() => HttpCaching.CreateETag(EmbeddedResources.ReadBytes(ScriptResource)));

    [HttpGet("theme.css")]
    [AllowAnonymous]
    public IActionResult GetTheme()
    {
        var theme = themeBuilder.GetTheme(configSource.Current);
        return Revalidated(theme.ETag, () => Content(theme.Css, CssContentType));
    }

    /// <summary>
    /// Fonts, colours and tile sections of a design in an accent that are not saved yet, for the settings page's preview.
    /// </summary>
    /// <param name="design">One of <see cref="LibraryTileDesigns.All"/>; anything else gives the default.</param>
    /// <param name="accent">A <c>#RRGGBB</c> colour; anything else gives the default.</param>
    [HttpGet("tile-preview.css")]
    [Authorize(Policy = Policies.RequiresElevation)]
    public IActionResult GetTilePreview([FromQuery] string? design, [FromQuery] string? accent)
    {
        var css = ThemeBuilder.BuildTilePreview(design, accent);
        return Revalidated(HttpCaching.CreateETag(css), () => Content(css, CssContentType));
    }

    /// <summary>
    /// The background glow in an accent that is not saved yet, for the settings page: it shows the glow switch on the
    /// page behind it.
    /// </summary>
    /// <param name="accent">A <c>#RRGGBB</c> colour; anything else gives the default.</param>
    [HttpGet("glow-preview.css")]
    [Authorize(Policy = Policies.RequiresElevation)]
    public IActionResult GetGlowPreview([FromQuery] string? accent)
    {
        var css = ThemeBuilder.BuildGlowPreview(accent);
        return Revalidated(HttpCaching.CreateETag(css), () => Content(css, CssContentType));
    }

    [HttpGet("ambient-dark.js")]
    [AllowAnonymous]
    public IActionResult GetScript() =>
        Revalidated(ScriptETag.Value, () => File(EmbeddedResources.ReadBytes(ScriptResource), ScriptContentType));

    /// <summary>
    /// The texts of the client script and the settings page in every language (<see cref="StringTables"/>). The client
    /// script loads them with its settings, before anyone may have signed in.
    /// </summary>
    [HttpGet("strings")]
    [AllowAnonymous]
    public IActionResult GetStrings() =>
        Revalidated(StringTables.ETag, () => Content(StringTables.Json, JsonContentType));

    [HttpGet("fonts/{fileName}")]
    [AllowAnonymous]
    public IActionResult GetFont(string fileName)
    {
        var font = FontCatalog.Find(fileName);
        return font is null
            ? NotFound()
            : Revalidated(font.ETag, () => File(font.Content, FontCatalog.ContentType));
    }

    [HttpGet("client-config")]
    [AllowAnonymous]
    public ActionResult<ClientConfigDto> GetClientConfig() => ClientConfigDto.From(configSource.Current);

    [HttpGet("status")]
    [Authorize(Policy = Policies.RequiresElevation)]
    public ActionResult<StatusDto> GetStatus()
    {
        var status = injectionState.Status;
        var flashFixActive = status.Mode is InjectionMode.ServeTime or InjectionMode.IndexFile;
        return new StatusDto
        {
            Version = typeof(Plugin).Assembly.GetName().Version?.ToString() ?? UnknownVersion,
            InjectionMode = status.Mode.ToString(),
            FlashFixActive = flashFixActive,
            ScriptActive = flashFixActive,
            LastError = status.LastError,
            LastServedUtc = injectionState.LastServedUtc,
        };
    }

    private IActionResult Revalidated(string etag, Func<IActionResult> createContent)
    {
        HttpCaching.SetRevalidateHeaders(Response, etag);
        return HttpCaching.IsNotModified(Request, etag) ? StatusCode(StatusCodes.Status304NotModified) : createContent();
    }
}
