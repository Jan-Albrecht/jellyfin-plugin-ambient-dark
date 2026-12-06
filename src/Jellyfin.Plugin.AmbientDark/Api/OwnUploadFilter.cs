using Jellyfin.Data;
using Jellyfin.Database.Implementations.Enums;
using Jellyfin.Plugin.AmbientDark.Configuration;
using MediaBrowser.Controller.Net;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Abstractions;
using Microsoft.AspNetCore.Mvc.Controllers;
using Microsoft.AspNetCore.Mvc.Filters;

namespace Jellyfin.Plugin.AmbientDark.Api;

/// <summary>
/// With <see cref="PluginConfiguration.AllowOwnUploads"/> off, refuses Jellyfin's own profile picture
/// uploads for non-admins, so users can only pick gallery images. Gallery picks go through
/// <c>/AmbientDark/avatars/{id}/apply</c> and are not affected; deleting a picture stays allowed.
/// </summary>
public sealed class OwnUploadFilter(
    IAmbientDarkConfigurationSource configSource,
    IAuthorizationContext authorizationContext) : IAsyncActionFilter
{
    public const string RefusedMessage = "Profile pictures can only be chosen from the avatar gallery.";

    // Jellyfin 12.1 ImageController: PostUserImage, PostUserImageLegacy and PostUserImageByIndexLegacy.
    private const string ImageControllerName = "Image";
    private const string UploadActionPrefix = "PostUserImage";

    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        if (await IsRefusedAsync(context).ConfigureAwait(false))
        {
            context.Result = new ObjectResult(RefusedMessage) { StatusCode = StatusCodes.Status403Forbidden };
            return;
        }

        await next().ConfigureAwait(false);
    }

    public static bool IsProfileImageUpload(ActionDescriptor descriptor) =>
        descriptor is ControllerActionDescriptor action
        && string.Equals(action.ControllerName, ImageControllerName, StringComparison.Ordinal)
        && action.ActionName.StartsWith(UploadActionPrefix, StringComparison.Ordinal);

    private async Task<bool> IsRefusedAsync(ActionExecutingContext context)
    {
        if (configSource.Current.AllowOwnUploads || !IsProfileImageUpload(context.ActionDescriptor))
        {
            return false;
        }

        // No user in the token: leave the answer to Jellyfin's own [Authorize].
        var authorization = await authorizationContext.GetAuthorizationInfo(context.HttpContext.Request).ConfigureAwait(false);
        return authorization.User is { } user && !user.HasPermission(PermissionKind.IsAdministrator);
    }
}
