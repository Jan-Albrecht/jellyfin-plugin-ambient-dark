namespace Jellyfin.Plugin.AmbientDark.Avatars;

/// <summary>One gallery image as stored in <c>avatars.json</c>.</summary>
public sealed class AvatarEntry
{
    public string Id { get; set; } = string.Empty;

    public string FileName { get; set; } = string.Empty;

    public string Label { get; set; } = string.Empty;

    public int Order { get; set; }
}

/// <summary>An upload was rejected (type or size); the message is shown to the admin.</summary>
public sealed class AvatarValidationException(string message) : Exception(message);
