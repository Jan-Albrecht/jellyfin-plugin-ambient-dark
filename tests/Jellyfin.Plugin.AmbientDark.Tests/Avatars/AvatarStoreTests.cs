using Jellyfin.Plugin.AmbientDark.Avatars;
using Jellyfin.Plugin.AmbientDark.Tests.Helpers;
using Microsoft.Extensions.Logging.Abstractions;

namespace Jellyfin.Plugin.AmbientDark.Tests.Avatars;

public sealed class AvatarStoreTests : IDisposable
{
    private readonly TestDirectory _directory = new();
    private readonly AvatarStore _store;

    public AvatarStoreTests()
    {
        _store = new AvatarStore(PathsMock.Create(_directory.Path).Object, NullLogger<AvatarStore>.Instance);
    }

    public void Dispose() => _directory.Dispose();

    private Task<AvatarEntry> AddAsync(byte[] data, string name = "robot_blue.png") =>
        _store.AddAsync(new MemoryStream(data), name, CancellationToken.None);

    [Fact]
    public async Task AddAsync_StoresFileAndEntry()
    {
        var entry = await AddAsync(ImageSnifferTests.PngBytes);

        Assert.True(AvatarStore.IsValidId(entry.Id));
        Assert.Equal(entry.Id + ".png", entry.FileName);
        Assert.Equal("robot blue", entry.Label);
        Assert.Equal(ImageSnifferTests.PngBytes, File.ReadAllBytes(_store.GetFilePath(entry)));
        Assert.Equal(entry.Id, Assert.Single(_store.List()).Id);
    }

    [Fact]
    public async Task AddAsync_UsesDetectedTypeNotFileName()
    {
        var entry = await AddAsync(ImageSnifferTests.JpegBytes, "fake.png");

        Assert.EndsWith(".jpg", entry.FileName, StringComparison.Ordinal);
    }

    [Fact]
    public async Task AddAsync_RejectsUnknownType()
    {
        var refusal = await Assert.ThrowsAsync<AvatarValidationException>(() => AddAsync("GIF89a"u8.ToArray(), "a.gif"));

        Assert.Equal(AvatarValidationException.UnsupportedFormat, refusal.Code);
    }

    [Fact]
    public async Task AddAsync_RejectsTooLargeFile()
    {
        var data = new byte[AvatarStore.MaxFileBytes + 1];
        ImageSnifferTests.PngBytes.CopyTo(data, 0);

        var refusal = await Assert.ThrowsAsync<AvatarValidationException>(() => AddAsync(data));

        Assert.Equal(AvatarValidationException.TooLarge, refusal.Code);
        Assert.Empty(_store.List());
    }

    [Fact]
    public async Task Reorder_PutsListedIdsFirst()
    {
        var first = await AddAsync(ImageSnifferTests.PngBytes, "one.png");
        var second = await AddAsync(ImageSnifferTests.PngBytes, "two.png");
        var third = await AddAsync(ImageSnifferTests.PngBytes, "three.png");

        _store.Reorder([third.Id, "unknown", first.Id]);

        Assert.Equal([third.Id, first.Id, second.Id], _store.List().Select(e => e.Id));
    }

    [Fact]
    public async Task Delete_RemovesEntryAndFile()
    {
        var entry = await AddAsync(ImageSnifferTests.PngBytes);

        Assert.True(_store.Delete(entry.Id));
        Assert.False(File.Exists(_store.GetFilePath(entry)));
        Assert.Null(_store.Find(entry.Id));
        Assert.False(_store.Delete(entry.Id));
    }

    [Fact]
    public void List_DamagedIndex_ReturnsEmpty()
    {
        _directory.WriteFile(Path.Combine("plugins", "configurations", "AmbientDark", "avatars.json"), "{ not json");

        Assert.Empty(_store.List());
    }

    [Theory]
    [InlineData("0123456789abcdef0123456789abcdef", true)]
    [InlineData("0123456789ABCDEF0123456789ABCDEF", false)]
    [InlineData("../avatars.json", false)]
    [InlineData(null, false)]
    public void IsValidId_AcceptsOnlyStoreIds(string? id, bool expected) => Assert.Equal(expected, AvatarStore.IsValidId(id));

    [Theory]
    [InlineData("cat.png", "cat")]
    [InlineData(".png", "Avatar")]
    [InlineData(null, "Avatar")]
    public void CreateLabel_FromFileName(string? fileName, string expected) =>
        Assert.Equal(expected, AvatarStore.CreateLabel(fileName));

    [Fact]
    public void CreateLabel_LongName_IsShortened() =>
        Assert.Equal(AvatarStore.MaxLabelLength, AvatarStore.CreateLabel(new string('x', 100) + ".png").Length);
}
