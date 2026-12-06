namespace Jellyfin.Plugin.AmbientDark.Tests.Helpers;

/// <summary>Paths inside the repository, for tests that check files which are not built into the dll.</summary>
internal static class RepositoryPaths
{
    private const string SolutionFile = "Jellyfin.Plugin.AmbientDark.slnx";

    /// <summary>The folder that holds the solution file, found by walking up from the test output.</summary>
    public static string Root { get; } = FindRoot();

    public static string Combine(params string[] parts) => Path.Combine([Root, .. parts]);

    private static string FindRoot()
    {
        for (var folder = new DirectoryInfo(AppContext.BaseDirectory); folder is not null; folder = folder.Parent)
        {
            if (File.Exists(Path.Combine(folder.FullName, SolutionFile)))
            {
                return folder.FullName;
            }
        }

        throw new InvalidOperationException($"{SolutionFile} not found above {AppContext.BaseDirectory}");
    }
}
