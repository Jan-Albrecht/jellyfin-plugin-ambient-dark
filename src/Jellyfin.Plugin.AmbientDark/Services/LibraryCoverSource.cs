using MediaBrowser.Controller.Entities;
using MediaBrowser.Controller.Library;
using MediaBrowser.Model.Entities;
using MediaBrowser.Model.IO;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.AmbientDark.Services;

/// <summary>
/// Finds the libraries with a picture a person set (Dashboard → Libraries → ⋮ → Edit images).
/// Jellyfin generates a collage for every library and stores it in the library's internal metadata
/// folder; it never replaces a picture stored anywhere else (BaseDynamicImageProvider, 12.1). Ambient Dark
/// uses the same rule, so the generated collage still gets the Ambient Dark cover.
/// </summary>
public sealed class LibraryCoverSource(
    ILibraryManager libraryManager,
    IFileSystem fileSystem,
    ILogger<LibraryCoverSource> logger) : ILibraryCoverSource
{
    public IReadOnlyList<Guid> GetOwnCoverIds()
    {
        try
        {
            return [.. libraryManager.GetUserRootFolder().Children.Where(HasOwnCover).Select(library => library.Id).Order()];
        }
        catch (Exception ex)
        {
            // Broad on purpose: the library lookup reaches into Jellyfin's database and file system, and
            // theme.css (also needed on the sign-in page) must never fail because of it. Every library
            // then gets the Ambient Dark cover.
            logger.LogWarning(ex, "Ambient Dark: could not read the library pictures");
            return [];
        }
    }

    /// <summary>The card shows the Primary picture; it is the person's own unless Jellyfin generated it.</summary>
    internal bool HasOwnCover(BaseItem library)
    {
        var image = library.GetImageInfo(ImageType.Primary, 0);
        return image is not null && !IsGenerated(library, image);
    }

    private bool IsGenerated(BaseItem library, ItemImageInfo image) =>
        image.IsLocalFile && fileSystem.ContainsSubPath(library.GetInternalMetadataPath(), image.Path);
}
