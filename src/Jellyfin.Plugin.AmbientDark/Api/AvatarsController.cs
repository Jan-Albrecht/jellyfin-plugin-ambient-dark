using Jellyfin.Plugin.AmbientDark.Avatars;
using Jellyfin.Plugin.AmbientDark.Configuration;
using MediaBrowser.Common.Api;
using MediaBrowser.Controller.Net;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace Jellyfin.Plugin.AmbientDark.Api;

/// <summary>
/// Avatar gallery: signed-in users list and apply images, admins manage them.
/// </summary>
[ApiController]
[Route("AmbientDark/avatars")]
[Authorize]
public sealed class AvatarsController(
    AvatarStore store,
    ProfileImageApplier applier,
    IAuthorizationContext authorizationContext,
    IAmbientDarkConfigurationSource configSource) : ControllerBase
{
    // Room for the multipart boundaries and headers around one image.
    private const long MultipartOverheadBytes = 64 * 1024;
    private const long MaxUploadRequestBytes = AvatarStore.MaxFileBytes + MultipartOverheadBytes;

    [HttpGet]
    public ActionResult<IEnumerable<AvatarDto>> GetAvatars() =>
        Ok(AvatarGroups.Arrange(store.List()).Select(avatar => AvatarDto.From(avatar)));

    [HttpGet("{id}")]
    public IActionResult GetAvatar([FromRoute] string id)
    {
        var avatar = FindAvatar(id);
        if (avatar is null)
        {
            return NotFound();
        }

        var path = store.GetFilePath(avatar.Value.Entry);
        return System.IO.File.Exists(path) ? PhysicalFile(path, avatar.Value.Format.MimeType) : NotFound();
    }

    [HttpPost]
    [Authorize(Policy = Policies.RequiresElevation)]
    [RequestSizeLimit(MaxUploadRequestBytes)]
    public async Task<ActionResult<AvatarDto>> UploadAvatar(IFormFile? file, CancellationToken cancellationToken)
    {
        if (file is null || file.Length == 0)
        {
            return BadRequest(new ErrorDto { Code = AvatarValidationException.NoImage, Message = "No image received." });
        }

        try
        {
            var stream = file.OpenReadStream();
            await using (stream.ConfigureAwait(false))
            {
                var entry = await store.AddAsync(stream, file.FileName, cancellationToken).ConfigureAwait(false);
                return AvatarDto.From(entry);
            }
        }
        catch (AvatarValidationException ex)
        {
            return BadRequest(new ErrorDto { Code = ex.Code, Message = ex.Message });
        }
    }

    [HttpDelete("{id}")]
    [Authorize(Policy = Policies.RequiresElevation)]
    public IActionResult DeleteAvatar([FromRoute] string id) =>
        AvatarStore.IsValidId(id) && store.Delete(id) ? NoContent() : NotFound();

    [HttpPost("order")]
    [Authorize(Policy = Policies.RequiresElevation)]
    public IActionResult ReorderAvatars([FromBody] AvatarOrderRequest request)
    {
        store.Reorder([.. request.Ids.Where(AvatarStore.IsValidId)]);
        return NoContent();
    }

    /// <summary>Sets the image as the calling user's picture; the user id comes from the token only.</summary>
    [HttpPost("{id}/apply")]
    public async Task<IActionResult> ApplyAvatar([FromRoute] string id)
    {
        if (!configSource.Current.EnableAvatarGallery)
        {
            return StatusCode(StatusCodes.Status403Forbidden);
        }

        var avatar = FindAvatar(id);
        if (avatar is null)
        {
            return NotFound();
        }

        var authorization = await authorizationContext.GetAuthorizationInfo(Request).ConfigureAwait(false);
        if (authorization.UserId == Guid.Empty)
        {
            return Unauthorized();
        }

        var path = store.GetFilePath(avatar.Value.Entry);
        var result = await applier.ApplyAsync(authorization.UserId, path, avatar.Value.Format).ConfigureAwait(false);
        return result switch
        {
            ApplyAvatarResult.Applied => NoContent(),
            ApplyAvatarResult.UserNotFound => NotFound(),
            _ => BadRequest("This user's picture cannot be changed."),
        };
    }

    private (AvatarEntry Entry, AvatarImageFormat Format)? FindAvatar(string id)
    {
        var entry = AvatarStore.IsValidId(id) ? store.Find(id) : null;
        var format = entry is null ? null : ImageSniffer.FromFileName(entry.FileName);
        return entry is null || format is null ? null : (entry, format);
    }
}
