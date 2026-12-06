using Jellyfin.Plugin.AmbientDark.Injection;
using Jellyfin.Plugin.AmbientDark.Tests.Helpers;
using MediaBrowser.Common.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;

namespace Jellyfin.Plugin.AmbientDark.Tests.Injection;

public sealed class IndexHtmlFileTests : IDisposable
{
    private const string Page = "<html><head></head><body></body></html>";

    private readonly TestDirectory _directory = new();

    public void Dispose() => _directory.Dispose();

    private IndexHtmlFile CreateFile() =>
        new(PathsMock.Create(_directory.Path).Object, NullLogger<IndexHtmlFile>.Instance);

    private string WriteIndex(string content = Page) => _directory.WriteFile(Path.Combine("web", "index.html"), content);

    [Fact]
    public void TryApply_WritesBlock()
    {
        var path = WriteIndex();

        Assert.True(CreateFile().TryApply(IndexHtmlPatcher.BuildBlock(true), out var error));
        Assert.Null(error);
        Assert.Contains(IndexHtmlPatcher.StartMarker, File.ReadAllText(path), StringComparison.Ordinal);
    }

    [Fact]
    public void TryRemove_RestoresFile()
    {
        var path = WriteIndex();
        var file = CreateFile();
        file.TryApply(IndexHtmlPatcher.BuildBlock(true), out _);

        Assert.True(file.TryRemove(out _));
        Assert.Equal(Page, File.ReadAllText(path));
    }

    [Fact]
    public void TryRemove_Unchanged_DoesNotWrite()
    {
        var path = WriteIndex();
        File.SetAttributes(path, FileAttributes.ReadOnly);

        Assert.True(CreateFile().TryRemove(out var error));
        Assert.Null(error);
    }

    [Fact]
    public void TryApply_ReadOnlyFile_ReportsError()
    {
        var path = WriteIndex();
        File.SetAttributes(path, FileAttributes.ReadOnly);

        Assert.False(CreateFile().TryApply(IndexHtmlPatcher.BuildBlock(true), out var error));
        Assert.Contains("read-only", error, StringComparison.Ordinal);
    }

    [Fact]
    public void TryApply_MissingFile_ReportsError()
    {
        Assert.False(CreateFile().TryApply(IndexHtmlPatcher.BuildBlock(true), out var error));
        Assert.Contains("not found", error, StringComparison.Ordinal);
    }

    [Fact]
    public void TryApply_NoWebFolder_ReportsError()
    {
        var paths = new Mock<IApplicationPaths>();
        paths.SetupGet(p => p.WebPath).Returns(string.Empty);
        var file = new IndexHtmlFile(paths.Object, NullLogger<IndexHtmlFile>.Instance);

        Assert.False(file.TryApply(IndexHtmlPatcher.BuildBlock(true), out var error));
        Assert.Contains("not configured", error, StringComparison.Ordinal);
    }
}
