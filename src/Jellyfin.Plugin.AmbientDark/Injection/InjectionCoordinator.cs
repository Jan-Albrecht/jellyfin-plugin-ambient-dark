using Jellyfin.Plugin.AmbientDark.Configuration;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.AmbientDark.Injection;

/// <summary>
/// Picks the best way to load the theme: serve-time injection, then rewriting index.html,
/// then the Branding <c>@import</c>. Cleans up whatever the chosen mode doesn't need.
/// </summary>
public sealed class InjectionCoordinator(
    IndexHtmlFile indexFile,
    BrandingImport branding,
    InjectionState state,
    ILogger<InjectionCoordinator> logger)
{
    private const string SwitchedOffMessage = "Loading from index.html is switched off in the settings.";
    private const string NoMiddlewareMessage = "Serve-time injection is not active in this server.";

    public InjectionStatus Apply(PluginConfiguration config)
    {
        var status = ChooseAndApply(config);
        state.SetStatus(status);
        logger.LogInformation("Ambient Dark: theme is loaded via {Mode}", status.Mode);
        return status;
    }

    /// <summary>Removes everything the plugin added outside its own folder (uninstall).</summary>
    public void RemoveAll()
    {
        RemoveFileBlock();
        branding.RemoveImport();
    }

    public void RemoveFileBlock()
    {
        if (!indexFile.TryRemove(out var error))
        {
            logger.LogDebug("Ambient Dark: index.html not cleaned: {Error}", error);
        }
    }

    private InjectionStatus ChooseAndApply(PluginConfiguration config)
    {
        if (!config.InjectIntoIndexHtml)
        {
            return UseBranding(SwitchedOffMessage);
        }

        if (state.ServeTimeAvailable)
        {
            RemoveFileBlock();
            branding.RemoveImport();
            return new InjectionStatus(InjectionMode.ServeTime, null);
        }

        var block = IndexHtmlPatcher.BuildBlock(ClientFeatures.AnyEnabled(config));
        if (indexFile.TryApply(block, out var fileError))
        {
            branding.RemoveImport();
            return new InjectionStatus(InjectionMode.IndexFile, NoMiddlewareMessage);
        }

        return UseBranding(NoMiddlewareMessage + " " + fileError);
    }

    private InjectionStatus UseBranding(string reason)
    {
        RemoveFileBlock();
        branding.EnsureImport();
        return new InjectionStatus(InjectionMode.Branding, reason);
    }
}
