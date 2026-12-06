using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;

namespace Jellyfin.Plugin.AmbientDark.Injection;

/// <summary>
/// Puts <see cref="IndexHtmlMiddleware"/> in front of Jellyfin's pipeline (before the base URL
/// mapping and the static web files), and records that serve-time injection is available.
/// </summary>
public sealed class IndexHtmlStartupFilter(InjectionState state) : IStartupFilter
{
    public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next)
    {
        return app =>
        {
            app.UseMiddleware<IndexHtmlMiddleware>();
            state.MarkServeTimeAvailable();
            next(app);
        };
    }
}
