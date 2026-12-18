namespace Jellyfin.Plugin.AmbientDark.Repository;

/// <summary>
/// Why a repository's manifest can't be used. <see cref="Code"/> names a problem the settings page words in the admin's
/// language, with <see cref="Args"/> for its placeholders; it is <c>null</c> for an error .NET describes, which the page
/// shows as it is. <see cref="Message"/> is the English text.
/// </summary>
public sealed record RepositoryProblem(string? Code, string Message, IReadOnlyList<string> Args)
{
    // The problems the settings page words itself (PROBLEM_KEYS in configPage.js; tests/js/shared-rules.test.mjs
    // compares both lists).

    /// <summary>The manifest didn't come in time; the one argument is the time waited, in seconds.</summary>
    public const string NoAnswer = "noAnswer";

    public const string NotInManifest = "notInManifest";

    /// <summary>The manifest lists the plugin without a version, which Jellyfin drops as if it weren't listed.</summary>
    public const string NoVersion = "noVersion";

    /// <summary>An error .NET describes in <paramref name="message"/>.</summary>
    public static RepositoryProblem Described(string message) => new(null, message, []);
}
