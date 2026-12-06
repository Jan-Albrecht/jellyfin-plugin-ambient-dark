using Jellyfin.Plugin.AmbientDark.Api;
using Jellyfin.Plugin.AmbientDark.Avatars;
using Jellyfin.Plugin.AmbientDark.Configuration;
using Jellyfin.Plugin.AmbientDark.Injection;
using Jellyfin.Plugin.AmbientDark.Repository;
using Jellyfin.Plugin.AmbientDark.Services;
using MediaBrowser.Controller;
using MediaBrowser.Controller.Plugins;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.DependencyInjection;

namespace Jellyfin.Plugin.AmbientDark;

/// <summary>
/// Registers the Ambient Dark services with Jellyfin.
/// </summary>
public sealed class PluginServiceRegistrator : IPluginServiceRegistrator
{
    public void RegisterServices(IServiceCollection serviceCollection, IServerApplicationHost applicationHost)
    {
        serviceCollection.AddSingleton<IAmbientDarkConfigurationSource, PluginConfigurationSource>();
        serviceCollection.AddSingleton<ILibraryCoverSource, LibraryCoverSource>();
        serviceCollection.AddSingleton<ThemeBuilder>();
        serviceCollection.AddSingleton<InjectionState>();
        serviceCollection.AddSingleton<IndexHtmlFile>();
        serviceCollection.AddSingleton<BrandingImport>();
        serviceCollection.AddSingleton<InjectionCoordinator>();
        serviceCollection.AddSingleton<AvatarStore>();
        serviceCollection.AddSingleton<ProfileImageApplier>();
        serviceCollection.AddSingleton<OwnUploadFilter>();
        serviceCollection.AddSingleton<OwnRepository>();
        serviceCollection.AddSingleton<RepositoryCheck>();
        serviceCollection.Configure<MvcOptions>(options => options.Filters.AddService<OwnUploadFilter>());
        serviceCollection.AddTransient<IStartupFilter, IndexHtmlStartupFilter>();
        serviceCollection.AddHostedService<WebInjector>();
        serviceCollection.AddHostedService<RepositoryRegistrar>();
    }
}
