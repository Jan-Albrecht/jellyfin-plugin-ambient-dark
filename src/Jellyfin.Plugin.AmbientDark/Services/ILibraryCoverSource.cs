namespace Jellyfin.Plugin.AmbientDark.Services;

/// <summary>
/// Libraries that keep their own picture instead of the Ambient Dark cover.
/// </summary>
public interface ILibraryCoverSource
{
    /// <summary>IDs of the libraries whose picture a person set, sorted so equal sets compare equal.</summary>
    IReadOnlyList<Guid> GetOwnCoverIds();
}
