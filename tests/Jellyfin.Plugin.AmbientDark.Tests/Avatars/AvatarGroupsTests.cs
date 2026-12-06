using Jellyfin.Plugin.AmbientDark.Avatars;

namespace Jellyfin.Plugin.AmbientDark.Tests.Avatars;

public sealed class AvatarGroupsTests
{
    [Theory]
    [InlineData("basic-ava1", "Basic", "ava1")]
    [InlineData("cars-red porsche", "Cars", "red porsche")]
    [InlineData("sci fi-ship", "Sci fi", "ship")]
    [InlineData("spider-man-2", "Spider", "man-2")]
    [InlineData("ägypten-pyramide", "Ägypten", "pyramide")]
    [InlineData("cars - blue", "Cars", "blue")]
    [InlineData("CARS-red", "CARS", "red")]
    public void Parse_PrefixBeforeFirstDash_IsTheGroup(string label, string group, string caption)
    {
        Assert.Equal(new AvatarName(group, caption), AvatarGroups.Parse(label));
    }

    [Theory]
    [InlineData("Robot")]
    [InlineData("-ava1")]
    [InlineData("cars-")]
    [InlineData(" - ")]
    [InlineData("Avatar")]
    public void Parse_NoUsablePrefix_HasNoGroupAndKeepsTheWholeName(string label)
    {
        Assert.Equal(new AvatarName(null, label), AvatarGroups.Parse(label));
    }

    [Fact]
    public void Arrange_SortsGroupsAToZ_KeepsAdminOrderInside_PutsUngroupedLast()
    {
        var entries = new[]
        {
            Entry("cars-b", 0), Entry("Robot", 1), Entry("basic-a", 2), Entry("Owl", 3), Entry("basic-c", 4), Entry("ägypten-x", 5),
        };

        var arranged = AvatarGroups.Arrange(entries);

        Assert.Equal(
            ["ägypten-x", "basic-a", "basic-c", "cars-b", "Robot", "Owl"],
            arranged.Select(avatar => avatar.Entry.Label));
        Assert.Equal(["Ägypten", "Basic", "Basic", "Cars", null, null], arranged.Select(avatar => avatar.Group));
        Assert.Equal(["x", "a", "c", "b", "Robot", "Owl"], arranged.Select(avatar => avatar.Caption));
    }

    [Fact]
    public void Arrange_SpellingsThatDifferOnlyInCase_AreOneGroupNamedAfterTheFirstImage()
    {
        var entries = new[] { Entry("CARS-late", 7), Entry("cars-early", 1), Entry("Cars-middle", 4) };

        var arranged = AvatarGroups.Arrange(entries);

        Assert.All(arranged, avatar => Assert.Equal("Cars", avatar.Group));
        Assert.Equal(["early", "middle", "late"], arranged.Select(avatar => avatar.Caption));
    }

    [Fact]
    public void Arrange_Nothing_IsEmpty()
    {
        Assert.Empty(AvatarGroups.Arrange([]));
    }

    private static AvatarEntry Entry(string label, int order) =>
        new() { Id = label, FileName = label + ".png", Label = label, Order = order };
}
