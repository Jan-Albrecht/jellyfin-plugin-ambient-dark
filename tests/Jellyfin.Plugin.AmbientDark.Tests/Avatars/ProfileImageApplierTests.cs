using Jellyfin.Database.Implementations.Entities;
using Jellyfin.Plugin.AmbientDark.Avatars;
using Jellyfin.Plugin.AmbientDark.Tests.Helpers;
using MediaBrowser.Controller;
using MediaBrowser.Controller.Library;
using MediaBrowser.Controller.Providers;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;

namespace Jellyfin.Plugin.AmbientDark.Tests.Avatars;

public sealed class ProfileImageApplierTests : IDisposable
{
    private readonly TestDirectory _directory = new();
    private readonly Mock<IUserManager> _users = new();
    private readonly Mock<IProviderManager> _providers = new();
    private readonly ProfileImageApplier _applier;
    private readonly string _source;

    public ProfileImageApplierTests()
    {
        var paths = new Mock<IServerApplicationPaths>();
        paths.SetupGet(p => p.UserConfigurationDirectoryPath).Returns(UsersRoot);
        _applier = new ProfileImageApplier(_users.Object, _providers.Object, paths.Object, NullLogger<ProfileImageApplier>.Instance);
        _source = _directory.WriteFile("gallery.png", "png");
    }

    private string UsersRoot => _directory.Combine("users");

    public void Dispose() => _directory.Dispose();

    private User AddUser(string name)
    {
        var user = new User(name, "provider", "reset");
        _users.Setup(u => u.GetUserById(user.Id)).Returns(user);
        return user;
    }

    [Fact]
    public async Task ApplyAsync_UnknownUser_ReturnsUserNotFound() =>
        Assert.Equal(ApplyAvatarResult.UserNotFound, await _applier.ApplyAsync(Guid.NewGuid(), _source, ImageSniffer.Png));

    [Fact]
    public async Task ApplyAsync_UserNameEscapingFolder_IsRejected()
    {
        var user = AddUser(Path.Combine("..", "outside"));

        Assert.Equal(ApplyAvatarResult.InvalidUser, await _applier.ApplyAsync(user.Id, _source, ImageSniffer.Png));
        _users.Verify(u => u.UpdateUserAsync(It.IsAny<User>()), Times.Never);
    }

    [Fact]
    public async Task ApplyAsync_SavesImageAndUpdatesUser()
    {
        var user = AddUser("alice");
        var expectedPath = Path.Combine(UsersRoot, "alice", "profile.webp");

        var result = await _applier.ApplyAsync(user.Id, _source, ImageSniffer.Webp);

        Assert.Equal(ApplyAvatarResult.Applied, result);
        Assert.Equal(expectedPath, user.ProfileImage!.Path);
        _providers.Verify(p => p.SaveImage(It.IsAny<Stream>(), "image/webp", expectedPath), Times.Once);
        _users.Verify(u => u.UpdateUserAsync(user), Times.Once);
        _users.Verify(u => u.ClearProfileImageAsync(It.IsAny<User>()), Times.Never);
    }

    [Fact]
    public async Task ApplyAsync_ReplacesOldPictureInUserFolder()
    {
        var user = AddUser("bob");
        var oldPath = _directory.WriteFile(Path.Combine("users", "bob", "profile.jpg"), "old");
        user.ProfileImage = new ImageInfo(oldPath);

        await _applier.ApplyAsync(user.Id, _source, ImageSniffer.Png);

        Assert.False(File.Exists(oldPath));
        _users.Verify(u => u.ClearProfileImageAsync(user), Times.Once);
    }

    [Fact]
    public async Task ApplyAsync_OldPictureOutsideUserFolder_IsNotDeleted()
    {
        var user = AddUser("carol");
        var foreignPath = _directory.WriteFile("elsewhere.png", "keep");
        user.ProfileImage = new ImageInfo(foreignPath);

        await _applier.ApplyAsync(user.Id, _source, ImageSniffer.Png);

        Assert.True(File.Exists(foreignPath));
        _users.Verify(u => u.ClearProfileImageAsync(user), Times.Once);
    }
}
