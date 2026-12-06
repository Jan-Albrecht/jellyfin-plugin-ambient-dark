using Jellyfin.Data;
using Jellyfin.Database.Implementations.Entities;
using Jellyfin.Database.Implementations.Enums;
using Jellyfin.Plugin.AmbientDark.Api;
using Jellyfin.Plugin.AmbientDark.Configuration;
using Jellyfin.Plugin.AmbientDark.Tests.Helpers;
using MediaBrowser.Controller.Net;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Abstractions;
using Microsoft.AspNetCore.Mvc.Controllers;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Routing;
using Moq;

namespace Jellyfin.Plugin.AmbientDark.Tests.Api;

public sealed class OwnUploadFilterTests
{
    private const string ImageController = "Image";

    private readonly Mock<IAuthorizationContext> _auth = new();
    private readonly FakeConfigurationSource _config = new(new PluginConfiguration { AllowOwnUploads = false });
    private readonly OwnUploadFilter _filter;

    public OwnUploadFilterTests()
    {
        _filter = new OwnUploadFilter(_config, _auth.Object);
        SignInAs(new User("dana", "provider", "reset"));
    }

    private void SignInAs(User? user) =>
        _auth.Setup(a => a.GetAuthorizationInfo(It.IsAny<HttpRequest>())).ReturnsAsync(new AuthorizationInfo { User = user });

    private static ActionDescriptor Action(string controller, string action) =>
        new ControllerActionDescriptor { ControllerName = controller, ActionName = action };

    /// <summary>Runs the filter; returns the refusal (or null) and whether Jellyfin's action ran.</summary>
    private async Task<(ObjectResult? Refusal, bool ActionRan)> RunAsync(ActionDescriptor descriptor)
    {
        var actionContext = new ActionContext(new DefaultHttpContext(), new RouteData(), descriptor);
        var filters = new List<IFilterMetadata>();
        var controller = new object();
        var context = new ActionExecutingContext(actionContext, filters, new Dictionary<string, object?>(), controller);
        var actionRan = false;

        await _filter.OnActionExecutionAsync(context, () =>
        {
            actionRan = true;
            return Task.FromResult(new ActionExecutedContext(actionContext, filters, controller));
        });

        return (context.Result as ObjectResult, actionRan);
    }

    [Theory]
    [InlineData("PostUserImage")]
    [InlineData("PostUserImageLegacy")]
    [InlineData("PostUserImageByIndexLegacy")]
    public async Task Upload_OwnUploadsOff_NonAdmin_Returns403(string action)
    {
        var (refusal, actionRan) = await RunAsync(Action(ImageController, action));

        Assert.False(actionRan);
        Assert.Equal(StatusCodes.Status403Forbidden, refusal!.StatusCode);
        Assert.Equal(OwnUploadFilter.RefusedMessage, refusal.Value);
    }

    [Fact]
    public async Task Upload_OwnUploadsOn_IsAllowed()
    {
        _config.Current = new PluginConfiguration { AllowOwnUploads = true };

        var (refusal, actionRan) = await RunAsync(Action(ImageController, "PostUserImage"));

        Assert.True(actionRan);
        Assert.Null(refusal);
    }

    [Fact]
    public async Task Upload_Admin_IsAllowed()
    {
        var admin = new User("root", "provider", "reset");
        admin.SetPermission(PermissionKind.IsAdministrator, true);
        SignInAs(admin);

        var (refusal, actionRan) = await RunAsync(Action(ImageController, "PostUserImage"));

        Assert.True(actionRan);
        Assert.Null(refusal);
    }

    [Fact]
    public async Task Upload_NoUserInToken_IsLeftToJellyfin()
    {
        SignInAs(null);

        var (refusal, actionRan) = await RunAsync(Action(ImageController, "PostUserImage"));

        Assert.True(actionRan);
        Assert.Null(refusal);
    }

    [Theory]
    [InlineData(ImageController, "DeleteUserImage")]
    [InlineData(ImageController, "DeleteUserImageLegacy")]
    [InlineData(ImageController, "GetUserImage")]
    [InlineData(ImageController, "PostItemImage")]
    [InlineData("Avatars", "PostUserImage")]
    public async Task OtherActions_AreAllowed(string controller, string action)
    {
        var (refusal, actionRan) = await RunAsync(Action(controller, action));

        Assert.True(actionRan);
        Assert.Null(refusal);
        _auth.Verify(a => a.GetAuthorizationInfo(It.IsAny<HttpRequest>()), Times.Never);
    }

    [Fact]
    public void IsProfileImageUpload_NonControllerAction_IsFalse() =>
        Assert.False(OwnUploadFilter.IsProfileImageUpload(new ActionDescriptor()));
}
