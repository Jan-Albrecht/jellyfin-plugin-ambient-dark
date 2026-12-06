using Jellyfin.Database.Implementations.Entities;
using MediaBrowser.Controller;
using MediaBrowser.Controller.Library;
using MediaBrowser.Controller.Providers;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.AmbientDark.Avatars;

/// <summary>Outcome of setting a gallery image as profile picture.</summary>
public enum ApplyAvatarResult
{
    Applied,
    UserNotFound,
    InvalidUser,
}

/// <summary>
/// Sets a gallery image as the user's profile picture, the same way Jellyfin 12.1's
/// ImageController does for uploads. The result is a normal Jellyfin profile
/// picture, so native apps show it too.
/// </summary>
public sealed class ProfileImageApplier(
    IUserManager userManager,
    IProviderManager providerManager,
    IServerApplicationPaths applicationPaths,
    ILogger<ProfileImageApplier> logger)
{
    private const string ProfileFileName = "profile";

    public async Task<ApplyAvatarResult> ApplyAsync(Guid userId, string sourcePath, AvatarImageFormat format)
    {
        var user = userManager.GetUserById(userId);
        if (user is null)
        {
            return ApplyAvatarResult.UserNotFound;
        }

        var usersRoot = applicationPaths.UserConfigurationDirectoryPath;
        var userFolder = Path.Combine(usersRoot, user.Username);
        if (!PathGuard.IsInside(userFolder, usersRoot))
        {
            return ApplyAvatarResult.InvalidUser;
        }

        await RemoveCurrentImageAsync(user, userFolder).ConfigureAwait(false);

        var targetPath = Path.Combine(userFolder, ProfileFileName + format.Extension);
        var source = File.OpenRead(sourcePath);
        await using (source.ConfigureAwait(false))
        {
            await providerManager.SaveImage(source, format.MimeType, targetPath).ConfigureAwait(false);
        }

        user.ProfileImage = new ImageInfo(targetPath);
        await userManager.UpdateUserAsync(user).ConfigureAwait(false);
        return ApplyAvatarResult.Applied;
    }

    private async Task RemoveCurrentImageAsync(User user, string userFolder)
    {
        if (user.ProfileImage is null)
        {
            return;
        }

        var oldPath = user.ProfileImage.Path;
        if (PathGuard.IsInside(oldPath, userFolder))
        {
            TryDeleteFile(oldPath);
        }

        await userManager.ClearProfileImageAsync(user).ConfigureAwait(false);
    }

    private void TryDeleteFile(string path)
    {
        try
        {
            File.Delete(path);
        }
        catch (IOException ex)
        {
            logger.LogWarning(ex, "Ambient Dark: could not delete the old profile picture {Path}", path);
        }
    }
}
