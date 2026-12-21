using System;
using System.IO;

namespace AttributeMakerApp.Core
{
    internal static class ProfilePaths
    {
        public static string DirectoryFor(Environment.SpecialFolder folder, string child = "")
        {
            string isolated = Environment.GetEnvironmentVariable("DM_ATT_PROFILE");
            string root = string.IsNullOrWhiteSpace(isolated)
                ? Path.Combine(Environment.GetFolderPath(folder), "AttributeMaker")
                : Path.GetFullPath(isolated);
            return Path.Combine(root, child);
        }
    }
}
