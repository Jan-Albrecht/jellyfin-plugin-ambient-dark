using Jellyfin.Plugin.AmbientDark.Configuration;
using Jellyfin.Plugin.AmbientDark.Injection;
using Jellyfin.Plugin.AmbientDark.Repository;
using MediaBrowser.Common.Configuration;
using MediaBrowser.Common.Plugins;
using MediaBrowser.Controller.Configuration;
using MediaBrowser.Model.Plugins;
using MediaBrowser.Model.Serialization;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.AmbientDark;

/// <summary>
/// Ambient Dark plugin entry point: holds the configuration and serves the admin page.
/// </summary>
public class Plugin : BasePlugin<PluginConfiguration>, IHasWebPages
{
    /// <summary>Fixed plugin id. Never change it after the first release.</summary>
    public static readonly Guid PluginId = new("565ef841-7f04-45ca-959b-3e0efd29738d");

    /// <summary>Page name the admin page uses to load its script (<c>__plugin/{name}</c>).</summary>
    public const string ConfigScriptPageName = "AmbientDarkConfigJs";

    private const string ConfigResourcePrefix = "Jellyfin.Plugin.AmbientDark.Configuration.";

    private readonly IServerConfigurationManager _configurationManager;
    private readonly ILoggerFactory _loggerFactory;

    public Plugin(
        IApplicationPaths applicationPaths,
        IXmlSerializer xmlSerializer,
        IServerConfigurationManager configurationManager,
        ILoggerFactory loggerFactory)
        : base(applicationPaths, xmlSerializer)
    {
        _configurationManager = configurationManager;
        _loggerFactory = loggerFactory;
        Instance = this;
    }

    /// <summary>The running plugin instance, for access from services.</summary>
    public static Plugin? Instance { get; private set; }

    public override string Name => "Ambient Dark";

    public override Guid Id => PluginId;

    /// <summary>Same text as <c>description</c> in plugin-info.json, which the plugin catalogue shows.</summary>
    public override string Description =>
        "Dark theme for the Jellyfin web interface: one accent colour restyles everything, with no flash of the "
        + "default theme. Plus an avatar gallery for user profile pictures and a few web extras.";

    public IEnumerable<PluginPageInfo> GetPages()
    {
        return
        [
            new PluginPageInfo { Name = Name, EmbeddedResourcePath = ConfigResourcePrefix + "configPage.html" },
            new PluginPageInfo { Name = ConfigScriptPageName, EmbeddedResourcePath = ConfigResourcePrefix + "configPage.js" },
        ];
    }

    /// <summary>
    /// Removes the index.html block, the Branding @import and the plugin's own repository entry, whose
    /// manifest goes away with the plugin.
    /// </summary>
    public override void OnUninstalling()
    {
        var coordinator = new InjectionCoordinator(
            new IndexHtmlFile(ApplicationPaths, _loggerFactory.CreateLogger<IndexHtmlFile>()),
            new BrandingImport(_configurationManager),
            new InjectionState(),
            _loggerFactory.CreateLogger<InjectionCoordinator>());
        coordinator.RemoveAll();
        new OwnRepository(_configurationManager).Remove();
        base.OnUninstalling();
    }
}
