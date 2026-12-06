using Jellyfin.Plugin.AmbientDark.Api;
using Jellyfin.Plugin.AmbientDark.Avatars;
using Jellyfin.Plugin.AmbientDark.Configuration;
using Jellyfin.Plugin.AmbientDark.Injection;
using Jellyfin.Plugin.AmbientDark.Repository;
using Jellyfin.Plugin.AmbientDark.Services;
using MediaBrowser.Controller;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using Moq;

namespace Jellyfin.Plugin.AmbientDark.Tests;

public sealed class PluginServiceRegistratorTests
{
    [Theory]
    [InlineData(typeof(IAmbientDarkConfigurationSource))]
    [InlineData(typeof(ILibraryCoverSource))]
    [InlineData(typeof(ThemeBuilder))]
    [InlineData(typeof(InjectionState))]
    [InlineData(typeof(IndexHtmlFile))]
    [InlineData(typeof(BrandingImport))]
    [InlineData(typeof(InjectionCoordinator))]
    [InlineData(typeof(AvatarStore))]
    [InlineData(typeof(ProfileImageApplier))]
    [InlineData(typeof(OwnUploadFilter))]
    [InlineData(typeof(OwnRepository))]
    [InlineData(typeof(RepositoryCheck))]
    public void RegisterServices_AddsSingletons(Type serviceType)
    {
        var services = Register();

        Assert.Contains(services, d => d.ServiceType == serviceType && d.Lifetime == ServiceLifetime.Singleton);
    }

    [Fact]
    public void RegisterServices_AddsStartupFilterAndHostedServices()
    {
        var services = Register();

        Assert.Contains(services, d => d.ServiceType == typeof(IStartupFilter) && d.ImplementationType == typeof(IndexHtmlStartupFilter));
        Assert.Contains(services, d => d.ServiceType == typeof(IHostedService) && d.ImplementationType == typeof(WebInjector));
        Assert.Contains(services, d => d.ServiceType == typeof(IHostedService) && d.ImplementationType == typeof(RepositoryRegistrar));
    }

    [Fact]
    public void RegisterServices_AddsOwnUploadFilterToMvc()
    {
        using var provider = Register().BuildServiceProvider();

        var filters = provider.GetRequiredService<IOptions<MvcOptions>>().Value.Filters;

        Assert.Contains(filters, f => f is ServiceFilterAttribute s && s.ServiceType == typeof(OwnUploadFilter));
    }

    private static ServiceCollection Register()
    {
        var services = new ServiceCollection();
        new PluginServiceRegistrator().RegisterServices(services, Mock.Of<IServerApplicationHost>());
        return services;
    }
}
