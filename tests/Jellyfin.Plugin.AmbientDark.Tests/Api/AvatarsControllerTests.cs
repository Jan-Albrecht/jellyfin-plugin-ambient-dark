using Jellyfin.Database.Implementations.Entities;
using Jellyfin.Plugin.AmbientDark.Api;
using Jellyfin.Plugin.AmbientDark.Avatars;
using Jellyfin.Plugin.AmbientDark.Configuration;
using Jellyfin.Plugin.AmbientDark.Tests.Avatars;
using Jellyfin.Plugin.AmbientDark.Tests.Helpers;
using MediaBrowser.Controller;
using MediaBrowser.Controller.Library;
using MediaBrowser.Controller.Net;
using MediaBrowser.Controller.Providers;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;

namespace Jellyfin.Plugin.AmbientDark.Tests.Api;

public sealed class AvatarsControllerTests : IDisposable
{
    private const string UnknownId = "0123456789abcdef0123456789abcdef";

    private readonly TestDirectory _directory = new();
    private readonly AvatarStore _store;
    private readonly Mock<IUserManager> _users = new();
    private readonly Mock<IAuthorizationContext> _auth = new();
    private readonly FakeConfigurationSource _config = new();
    private readonly AvatarsController _controller;

    public AvatarsControllerTests()
    {
        _store = new AvatarStore(PathsMock.Create(_directory.Path).Object, NullLogger<AvatarStore>.Instance);
        var serverPaths = new Mock<IServerApplicationPaths>();
        serverPaths.SetupGet(p => p.UserConfigurationDirectoryPath).Returns(_directory.Combine("users"));
        var applier = new ProfileImageApplier(_users.Object, Mock.Of<IProviderManager>(), serverPaths.Object, NullLogger<ProfileImageApplier>.Instance);
        _controller = new AvatarsController(_store, applier, _auth.Object, _config)
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() },
        };
    }

    public void Dispose() => _directory.Dispose();

    private Task<AvatarEntry> AddAvatarAsync() =>
        _store.AddAsync(new MemoryStream(ImageSnifferTests.PngBytes), "cat.png", CancellationToken.None);

    // AuthorizationInfo.UserId is derived from User in Jellyfin 12.1; null means "no user in the token".
    private void SignInAs(User? user) =>
        _auth.Setup(a => a.GetAuthorizationInfo(It.IsAny<HttpRequest>())).ReturnsAsync(new AuthorizationInfo { User = user });

    private static FormFile CreateFormFile(byte[] data, string name) =>
        new(new MemoryStream(data), 0, data.Length, "file", name);

    [Fact]
    public async Task GetAvatars_ListsStoredImages()
    {
        var entry = await AddAvatarAsync();

        var result = Assert.IsType<OkObjectResult>(_controller.GetAvatars().Result);
        var dto = Assert.Single(Assert.IsAssignableFrom<IEnumerable<AvatarDto>>(result.Value));

        Assert.Equal(entry.Id, dto.Id);
        Assert.Equal("cat", dto.Label);
        Assert.Null(dto.Group);
        Assert.Equal("cat", dto.Caption);
        Assert.Equal("AmbientDark/avatars/" + entry.Id, dto.Url);
    }

    [Fact]
    public async Task GetAvatars_ListsGroupsAToZ_WithCaptions()
    {
        foreach (var name in new[] { "cars-red_porsche.png", "Robot.png", "basic-ava1.png" })
        {
            await _store.AddAsync(new MemoryStream(ImageSnifferTests.PngBytes), name, CancellationToken.None);
        }

        var result = Assert.IsType<OkObjectResult>(_controller.GetAvatars().Result);
        var dtos = Assert.IsAssignableFrom<IEnumerable<AvatarDto>>(result.Value).ToList();

        Assert.Equal(["Basic", "Cars", null], dtos.Select(dto => dto.Group));
        Assert.Equal(["ava1", "red porsche", "Robot"], dtos.Select(dto => dto.Caption));
        Assert.Equal("cars-red porsche", dtos[1].Label);
    }

    [Fact]
    public async Task UploadAvatar_ReturnsGroupAndCaption()
    {
        var result = await _controller.UploadAvatar(CreateFormFile(ImageSnifferTests.PngBytes, "cars-ava2.png"), CancellationToken.None);

        var dto = Assert.IsType<AvatarDto>(result.Value);
        Assert.Equal("Cars", dto.Group);
        Assert.Equal("ava2", dto.Caption);
    }

    [Fact]
    public async Task GetAvatar_ReturnsFileWithMimeType()
    {
        var entry = await AddAvatarAsync();

        var result = Assert.IsType<PhysicalFileResult>(_controller.GetAvatar(entry.Id));

        Assert.Equal("image/png", result.ContentType);
    }

    [Theory]
    [InlineData(UnknownId)]
    [InlineData("../../secret")]
    public void GetAvatar_UnknownOrInvalidId_Returns404(string id) =>
        Assert.IsType<NotFoundResult>(_controller.GetAvatar(id));

    [Fact]
    public async Task GetAvatar_FileMissing_Returns404()
    {
        var entry = await AddAvatarAsync();
        File.Delete(_store.GetFilePath(entry));

        Assert.IsType<NotFoundResult>(_controller.GetAvatar(entry.Id));
    }

    [Fact]
    public async Task UploadAvatar_ValidImage_ReturnsDto()
    {
        var result = await _controller.UploadAvatar(CreateFormFile(ImageSnifferTests.PngBytes, "dog.png"), CancellationToken.None);

        Assert.Equal("dog", result.Value!.Label);
        Assert.Single(_store.List());
    }

    [Fact]
    public async Task UploadAvatar_WrongTypeOrEmpty_Returns400()
    {
        var wrongType = await _controller.UploadAvatar(CreateFormFile("GIF89a"u8.ToArray(), "a.gif"), CancellationToken.None);
        var empty = await _controller.UploadAvatar(null, CancellationToken.None);

        Assert.Equal(AvatarValidationException.UnsupportedFormat, RefusalOf(wrongType).Code);
        Assert.Equal("Only PNG, JPEG and WebP images are allowed.", RefusalOf(wrongType).Message);
        Assert.Equal(AvatarValidationException.NoImage, RefusalOf(empty).Code);
        Assert.Equal("No image received.", RefusalOf(empty).Message);
    }

    // The settings page words the refusal in the admin's language by its code.
    [Fact]
    public async Task UploadAvatar_TooLarge_Returns400WithItsCode()
    {
        var data = new byte[AvatarStore.MaxFileBytes + 1];
        ImageSnifferTests.PngBytes.CopyTo(data, 0);

        var result = await _controller.UploadAvatar(CreateFormFile(data, "big.png"), CancellationToken.None);

        Assert.Equal(AvatarValidationException.TooLarge, RefusalOf(result).Code);
        Assert.Empty(_store.List());
    }

    private static ErrorDto RefusalOf(ActionResult<AvatarDto> result) =>
        Assert.IsType<ErrorDto>(Assert.IsType<BadRequestObjectResult>(result.Result).Value);

    [Fact]
    public async Task DeleteAvatar_KnownAndUnknown()
    {
        var entry = await AddAvatarAsync();

        Assert.IsType<NoContentResult>(_controller.DeleteAvatar(entry.Id));
        Assert.IsType<NotFoundResult>(_controller.DeleteAvatar(entry.Id));
        Assert.IsType<NotFoundResult>(_controller.DeleteAvatar("bad id"));
    }

    [Fact]
    public async Task ReorderAvatars_IgnoresInvalidIds()
    {
        var first = await AddAvatarAsync();
        var second = await AddAvatarAsync();

        var result = _controller.ReorderAvatars(new AvatarOrderRequest { Ids = ["../x", second.Id, first.Id] });

        Assert.IsType<NoContentResult>(result);
        Assert.Equal([second.Id, first.Id], _store.List().Select(e => e.Id));
    }

    [Fact]
    public async Task ApplyAvatar_SetsCallersPicture()
    {
        var entry = await AddAvatarAsync();
        var user = new User("dana", "provider", "reset");
        _users.Setup(u => u.GetUserById(user.Id)).Returns(user);
        SignInAs(user);

        Assert.IsType<NoContentResult>(await _controller.ApplyAvatar(entry.Id));
        Assert.EndsWith("profile.png", user.ProfileImage!.Path, StringComparison.Ordinal);
    }

    [Fact]
    public async Task ApplyAvatar_GalleryOff_Returns403()
    {
        var entry = await AddAvatarAsync();
        _config.Current = new PluginConfiguration { EnableAvatarGallery = false };

        var result = Assert.IsType<StatusCodeResult>(await _controller.ApplyAvatar(entry.Id));

        Assert.Equal(StatusCodes.Status403Forbidden, result.StatusCode);
    }

    [Fact]
    public async Task ApplyAvatar_UnknownAvatar_Returns404() =>
        Assert.IsType<NotFoundResult>(await _controller.ApplyAvatar(UnknownId));

    [Fact]
    public async Task ApplyAvatar_NoUserInToken_Returns401()
    {
        var entry = await AddAvatarAsync();
        SignInAs(null);

        Assert.IsType<UnauthorizedResult>(await _controller.ApplyAvatar(entry.Id));
    }

    [Fact]
    public async Task ApplyAvatar_UserGone_Returns404()
    {
        var entry = await AddAvatarAsync();
        SignInAs(new User("deleted", "provider", "reset"));

        Assert.IsType<NotFoundResult>(await _controller.ApplyAvatar(entry.Id));
    }

    [Fact]
    public async Task ApplyAvatar_InvalidUserName_Returns400()
    {
        var entry = await AddAvatarAsync();
        var user = new User(Path.Combine("..", "x"), "provider", "reset");
        _users.Setup(u => u.GetUserById(user.Id)).Returns(user);
        SignInAs(user);

        Assert.IsType<BadRequestObjectResult>(await _controller.ApplyAvatar(entry.Id));
    }
}
