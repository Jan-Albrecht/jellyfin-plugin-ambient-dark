using Jellyfin.Plugin.AmbientDark.Services;
using MediaBrowser.Controller.Entities;
using MediaBrowser.Controller.Library;
using MediaBrowser.Model.Entities;
using MediaBrowser.Model.IO;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;

namespace Jellyfin.Plugin.AmbientDark.Tests.Services;

/// <summary>
/// Where Jellyfin 12.1 keeps library pictures: its generated collage in the library's internal metadata
/// folder (<c>&lt;data&gt;/metadata/library/xx/&lt;id&gt;/poster.png</c>), a picture set under Dashboard → Libraries
/// in the library's own folder (<c>&lt;config&gt;/root/default/&lt;name&gt;/poster.jpg</c>).
/// </summary>
public sealed class LibraryCoverSourceTests
{
    private static readonly Guid First = Guid.Parse("f0e1d2c3b4a5469788796a5b4c3d2e1f");
    private static readonly Guid Second = Guid.Parse("0a6b1d2e3f4a5b6c7d8e9f0a1b2c3d4e");
    private static readonly Guid Third = Guid.Parse("5c4b3a29181706f5e4d3c2b1a0f9e8d7");

    private readonly Mock<ILibraryManager> _libraryManager = new();

    [Fact]
    public void HasOwnCover_NoPicture_IsFalse() =>
        Assert.False(CreateSource().HasOwnCover(Library(First)));

    [Fact]
    public void HasOwnCover_GeneratedCollage_IsFalse() =>
        Assert.False(CreateSource().HasOwnCover(Library(First, Image(ImageType.Primary, GeneratedPicture(First)))));

    [Fact]
    public void HasOwnCover_PictureInTheLibraryFolder_IsTrue() =>
        Assert.True(CreateSource().HasOwnCover(Library(First, Image(ImageType.Primary, OwnPicture("Abenteuer")))));

    [Fact]
    public void HasOwnCover_RemotePicture_IsTrue() =>
        Assert.True(CreateSource().HasOwnCover(Library(First, Image(ImageType.Primary, "https://example.org/cover.jpg"))));

    [Fact]
    public void HasOwnCover_OnlyOtherTypesSetByHand_IsFalse()
    {
        var library = Library(
            First,
            Image(ImageType.Primary, GeneratedPicture(First)),
            Image(ImageType.Thumb, OwnPicture("Abenteuer", "landscape.jpg")),
            Image(ImageType.Backdrop, OwnPicture("Abenteuer", "backdrop.jpg")));

        Assert.False(CreateSource().HasOwnCover(library));
    }

    [Fact]
    public void GetOwnCoverIds_ReturnsOnlyLibrariesWithOwnPictures_Sorted()
    {
        SetLibraries(
            Library(Third, Image(ImageType.Primary, OwnPicture("Horror"))),
            Library(First, Image(ImageType.Primary, GeneratedPicture(First))),
            Library(Second, Image(ImageType.Primary, OwnPicture("Action"))));

        Assert.Equal([Second, Third], CreateSource().GetOwnCoverIds());
    }

    [Fact]
    public void GetOwnCoverIds_NoLibraries_IsEmpty()
    {
        SetLibraries();

        Assert.Empty(CreateSource().GetOwnCoverIds());
    }

    [Fact]
    public void GetOwnCoverIds_LibrariesUnreadable_IsEmptyAndLogsAWarning()
    {
        var logger = new Mock<ILogger<LibraryCoverSource>>();
        _libraryManager.Setup(m => m.GetUserRootFolder()).Throws(new InvalidOperationException("not ready"));

        var ids = new LibraryCoverSource(_libraryManager.Object, FileSystem(), logger.Object).GetOwnCoverIds();

        Assert.Empty(ids);
        logger.Verify(
            l => l.Log(
                LogLevel.Warning,
                It.IsAny<EventId>(),
                It.IsAny<It.IsAnyType>(),
                It.IsAny<InvalidOperationException>(),
                It.IsAny<Func<It.IsAnyType, Exception?, string>>()),
            Times.Once);
    }

    private LibraryCoverSource CreateSource() =>
        new(_libraryManager.Object, FileSystem(), NullLogger<LibraryCoverSource>.Instance);

    private void SetLibraries(params BaseItem[] libraries)
    {
        var root = new Mock<Folder> { CallBase = true };
        root.SetupGet(r => r.Children).Returns(libraries);
        _libraryManager.Setup(m => m.GetUserRootFolder()).Returns(root.Object);
    }

    /// <summary>A library whose internal metadata folder is where Jellyfin 12.1 puts it.</summary>
    private static CollectionFolder Library(Guid id, params ItemImageInfo[] images)
    {
        var library = new Mock<CollectionFolder> { CallBase = true };
        library.Setup(l => l.GetInternalMetadataPath()).Returns(InternalMetadataFolder(id));
        library.Object.Id = id;
        library.Object.ImageInfos = images;
        return library.Object;
    }

    private static ItemImageInfo Image(ImageType type, string path) => new() { Type = type, Path = path };

    private static string InternalMetadataFolder(Guid id)
    {
        var name = id.ToString("N");
        return Path.Combine("data", "metadata", "library", name[..2], name);
    }

    private static string GeneratedPicture(Guid id) => Path.Combine(InternalMetadataFolder(id), "poster.png");

    private static string OwnPicture(string library, string file = "poster.jpg") =>
        Path.Combine("config", "root", "default", library, file);

    /// <summary>ContainsSubPath as Jellyfin's ManagedFileSystem implements it.</summary>
    private static IFileSystem FileSystem()
    {
        var fileSystem = new Mock<IFileSystem>();
        fileSystem
            .Setup(f => f.ContainsSubPath(It.IsAny<string>(), It.IsAny<string>()))
            .Returns((string parent, string path) =>
                path.Contains(Path.TrimEndingDirectorySeparator(parent) + Path.DirectorySeparatorChar, StringComparison.Ordinal));
        return fileSystem.Object;
    }
}
