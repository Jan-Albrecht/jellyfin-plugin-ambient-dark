namespace Jellyfin.Plugin.AmbientDark.Avatars;

/// <summary>One gallery image as stored in <c>avatars.json</c>.</summary>
public sealed class AvatarEntry
{
    public string Id { get; set; } = string.Empty;

    public string FileName { get; set; } = string.Empty;

    public string Label { get; set; } = string.Empty;

    public int Order { get; set; }
}

/// <summary>
/// An upload was rejected (type or size). <see cref="Code"/> names the reason for the settings page, which words it in
/// the admin's language; the message is the English text.
/// </summary>
public sealed class AvatarValidationException(string code, string message) : Exception(message)
{
    // The reasons an upload is refused, as the settings page knows them (ERROR_KEYS in configPage.js;
    // tests/js/shared-rules.test.mjs compares both lists).
    public const string NoImage = "noImage";
    public const string UnsupportedFormat = "unsupportedFormat";
    public const string TooLarge = "tooLarge";

    /// <summary>One of the reasons above.</summary>
    public string Code { get; } = code;
}
