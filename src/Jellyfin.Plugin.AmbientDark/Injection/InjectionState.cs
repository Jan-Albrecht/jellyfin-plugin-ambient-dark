namespace Jellyfin.Plugin.AmbientDark.Injection;

/// <summary>How the theme reaches the browser.</summary>
public enum InjectionMode
{
    /// <summary>Not decided yet (server still starting).</summary>
    None,

    /// <summary>Inserted into index.html while it is served (no flash, no disk writes).</summary>
    ServeTime,

    /// <summary>index.html in the web folder was rewritten (no flash).</summary>
    IndexFile,

    /// <summary>Fallback: <c>@import</c> in Branding → Custom CSS (short flash, no client script).</summary>
    Branding,
}

/// <summary>The chosen mode and why the better modes were not used.</summary>
public sealed record InjectionStatus(InjectionMode Mode, string? LastError);

/// <summary>
/// Shared state between the startup filter, the middleware, the injector and the status endpoint.
/// </summary>
public sealed class InjectionState
{
    private volatile bool _serveTimeAvailable;
    private volatile InjectionStatus _status = new(InjectionMode.None, null);
    private long _lastServedTicks;

    public bool ServeTimeAvailable => _serveTimeAvailable;

    public InjectionStatus Status => _status;

    public DateTimeOffset? LastServedUtc
    {
        get
        {
            var ticks = Interlocked.Read(ref _lastServedTicks);
            return ticks == 0 ? null : new DateTimeOffset(ticks, TimeSpan.Zero);
        }
    }

    public void MarkServeTimeAvailable() => _serveTimeAvailable = true;

    public void SetStatus(InjectionStatus status) => _status = status;

    public void MarkServed(DateTimeOffset timestamp) => Interlocked.Exchange(ref _lastServedTicks, timestamp.UtcTicks);
}
