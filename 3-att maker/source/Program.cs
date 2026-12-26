using System;
using System.IO;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace AttributeMakerApp
{
    public static class OfficeHost
    {
        public static Form Create(string theme, bool classic)
        {
            Embedded.Start();
            AttributeMakerApp.Ac.ComRetryFilter.Register();
            return CreatePage(theme, classic);
        }

        [MethodImpl(MethodImplOptions.NoInlining)]
        private static Form CreatePage(string theme, bool classic)
        {
            if (classic) return new UI.MainForm();
            return new UI.WebShellForm(theme, true);
        }
    }

    internal static class Program
    {
        [STAThread]
        static void Main(string[] args)
        {
            if (args != null && args.Length == 3 && args[0] == "--render-block-preview")
            {
                try { Core.BlockPreview.RenderPng(args[1], args[2], true); Environment.ExitCode = 0; }
                catch { Environment.ExitCode = 1; }
                return;
            }
            Embedded.Start();          // بارگذاری اسمبلی‌ها و لودر جاسازی‌شده

            AttributeMakerApp.Ac.ComRetryFilter.Register();
            Log.Clear();
            Log.Write("app start");

            if (args != null && args.Length > 0 && args[0] == "--batch")
            {
                Environment.ExitCode = Batch.Run(args);
                return;
            }

            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            string officeTheme = args != null && args.Length == 2 && args[0] == "--office-theme" &&
                (args[1] == "light" || args[1] == "dark") ? args[1] : null;
            var shell = NewShell(officeTheme);
            string hostFile = Environment.GetEnvironmentVariable("DM_NATIVE_HWND_FILE");
            if (!string.IsNullOrWhiteSpace(hostFile))
                shell.Shown += (sender, e) => File.WriteAllText(hostFile,
                    shell.Handle.ToInt64() + "|" + System.Diagnostics.Process.GetCurrentProcess().Id);
            Application.Run(shell);

            // اگر WebView2 در دسترس نبود، رابط کلاسیک اجرا می‌شود
            if (shell.FallbackToClassic)
            {
                Log.Write("running classic UI fallback");
                Application.Run(new UI.MainForm());
            }
        }

        /// <summary>
        /// ساخت پوسته در متدی جداگانه تا JIT پیش از اجرای Embedded.Start
        /// به سراغ اسمبلی‌های WebView2 نرود.
        /// </summary>
        [MethodImpl(MethodImplOptions.NoInlining)]
        static UI.WebShellForm NewShell(string officeTheme)
        {
            return new UI.WebShellForm(officeTheme, !string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("DM_NATIVE_HWND_FILE")));
        }
    }

    /// <summary>
    /// WebView2 در قالب منابع جاسازی‌شده همراه exe است تا برنامه تک‌فایل بماند.
    /// </summary>
    internal static class Embedded
    {
        const string CoreName = "Microsoft.Web.WebView2.Core";
        const string WinFormsName = "Microsoft.Web.WebView2.WinForms";

        static bool _done;

        public static void Start()
        {
            if (_done) return;
            _done = true;

            AppDomain.CurrentDomain.AssemblyResolve += Resolve;
            TryLoadNativeLoader();
        }

        static Assembly Resolve(object sender, ResolveEventArgs e)
        {
            string simple;
            try { simple = new AssemblyName(e.Name).Name; }
            catch { return null; }

            if (!string.Equals(simple, CoreName, StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(simple, WinFormsName, StringComparison.OrdinalIgnoreCase))
                return null;

            var asm = typeof(Embedded).Assembly;
            using (var st = asm.GetManifestResourceStream("AttributeMakerApp.Deps." + simple + ".dll"))
            {
                if (st == null) return null;
                var buf = new byte[st.Length];
                int read = 0;
                while (read < buf.Length)
                {
                    int n = st.Read(buf, read, buf.Length - read);
                    if (n <= 0) break;
                    read += n;
                }
                return Assembly.Load(buf);
            }
        }

        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        static extern IntPtr LoadLibrary(string path);

        /// <summary>
        /// WebView2Loader.dll بومی است؛ یک‌بار از منبع جاسازی‌شده روی دیسک
        /// نوشته و با مسیر کامل بارگذاری می‌شود تا Core آن را پیدا کند.
        /// </summary>
        static void TryLoadNativeLoader()
        {
            try
            {
                string dir = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "AttributeMaker", "native");
                Directory.CreateDirectory(dir);

                string dll = Path.Combine(dir, "WebView2Loader.dll");
                var asm = typeof(Embedded).Assembly;

                bool needWrite = true;
                if (File.Exists(dll))
                {
                    try { needWrite = new FileInfo(dll).Length == 0; } catch { }
                    if (!needWrite) needWrite = false;
                }

                if (needWrite)
                {
                    using (var st = asm.GetManifestResourceStream("AttributeMakerApp.Deps.WebView2Loader.dll"))
                    {
                        if (st == null) return;
                        using (var fs = File.Create(dll))
                            st.CopyTo(fs);
                    }
                }

                if (LoadLibrary(dll) == IntPtr.Zero)
                    Log.Write("WebView2Loader load failed: " + Marshal.GetLastWin32Error());
            }
            catch (Exception ex)
            {
                Log.Write("native loader: " + ex.Message);
            }
        }
    }
}
