using System.Text.Json.Nodes;

namespace Jellyfin.Plugin.AmbientDark.Services;

/// <summary>
/// The texts of the client script and the settings page in every language, from <c>Resources/strings/&lt;language&gt;.json</c>,
/// as one JSON object: <c>{ "en": { "key": "text", … }, "de": { … } }</c>. The pages pick the language Jellyfin shows
/// them in; English has every key.
/// </summary>
public static class StringTables
{
    private const string Folder = "strings";
    private const string Extension = ".json";

    private static readonly Lazy<string> AllLanguages = new(() => Combine(EmbeddedResources.ListFolder(Folder)));
    private static readonly Lazy<string> AllLanguagesETag = new(() => HttpCaching.CreateETag(AllLanguages.Value));

    /// <summary>Every language's texts, as the JSON object the pages read.</summary>
    public static string Json => AllLanguages.Value;

    public static string ETag => AllLanguagesETag.Value;

    /// <summary>The language of a strings file: its name without folder and extension (<c>strings.de.json</c> is <c>de</c>).</summary>
    /// <param name="relativeName">Path below <c>Resources</c> with dots, as <see cref="EmbeddedResources.ListFolder"/> gives it.</param>
    internal static string LanguageOf(string relativeName) => relativeName[(Folder.Length + 1)..^Extension.Length];

    /// <summary>Joins the strings files into one object, each under its language. A file that isn't JSON throws.</summary>
    internal static string Combine(IEnumerable<string> relativeNames)
    {
        var languages = new JsonObject();
        foreach (var name in relativeNames)
        {
            languages[LanguageOf(name)] = JsonNode.Parse(EmbeddedResources.ReadText(name));
        }

        return languages.ToJsonString();
    }
}
