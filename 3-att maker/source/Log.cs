using System;
using System.IO;

namespace AttributeMakerApp
{
    public static class Log
    {
        static readonly object _lock = new object();
        public static string Path { get { return System.IO.Path.Combine(System.IO.Path.GetTempPath(), "am_log.txt"); } }

        public static void Write(string msg)
        {
            try
            {
                lock (_lock)
                {
                    File.AppendAllText(Path,
                        DateTime.Now.ToString("HH:mm:ss.fff") + "  " + msg + Environment.NewLine,
                        System.Text.Encoding.UTF8);
                }
            }
            catch { }
        }

        public static void Clear()
        {
            try { File.WriteAllText(Path, "=== Attribute Maker log ===\r\n", System.Text.Encoding.UTF8); }
            catch { }
        }
    }
}
