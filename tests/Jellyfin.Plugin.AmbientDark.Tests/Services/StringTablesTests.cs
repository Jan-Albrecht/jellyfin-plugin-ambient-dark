using System.Text.Json;
using Jellyfin.Plugin.AmbientDark.Services;
using Jellyfin.Plugin.AmbientDark.Tests.Helpers;

namespace Jellyfin.Plugin.AmbientDark.Tests.Services;

public sealed class StringTablesTests
{
    /// <summary>The language the pages fall back to for a key another language lacks.</summary>
    private const string FallbackLanguage = "en";

    [Fact]
    public void Json_HoldsEveryStringsFileUnderItsLanguage()
    {
        var folder = RepositoryPaths.Combine("src", "Jellyfin.Plugin.AmbientDark", "Resources", "strings");
        var files = Directory.GetFiles(folder, "*.json").Select(file => Path.GetFileNameWithoutExtension(file)).Order(StringComparer.Ordinal);

        using var document = JsonDocument.Parse(StringTables.Json);
        var languages = document.RootElement.EnumerateObject().Select(language => language.Name).Order(StringComparer.Ordinal);

        Assert.Equal(files.ToArray(), languages.ToArray());
    }

    [Fact]
    public void Json_GivesEachLanguageAFlatObjectOfTexts()
    {
        using var document = JsonDocument.Parse(StringTables.Json);

        foreach (var language in document.RootElement.EnumerateObject())
        {
            Assert.Equal(JsonValueKind.Object, language.Value.ValueKind);
            Assert.All(language.Value.EnumerateObject(), text => Assert.Equal(JsonValueKind.String, text.Value.ValueKind));
        }
    }

    [Fact]
    public void Json_HasTheLanguageThePagesFallBackTo()
    {
        using var document = JsonDocument.Parse(StringTables.Json);

        Assert.True(document.RootElement.TryGetProperty(FallbackLanguage, out var texts));
        Assert.NotEmpty(texts.EnumerateObject());
    }

    [Theory]
    [InlineData("strings.en.json", "en")]
    [InlineData("strings.pt-br.json", "pt-br")]
    public void LanguageOf_IsTheFileNameWithoutFolderAndExtension(string relativeName, string language)
    {
        Assert.Equal(language, StringTables.LanguageOf(relativeName));
    }

    [Fact]
    public void Combine_WithoutFiles_IsAnEmptyObject()
    {
        Assert.Equal("{}", StringTables.Combine([]));
    }

    [Fact]
    public void ETag_IsTheHashOfTheJson()
    {
        Assert.Equal(HttpCaching.CreateETag(StringTables.Json), StringTables.ETag);
    }
}
