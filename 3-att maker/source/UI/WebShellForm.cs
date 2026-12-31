using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Windows.Forms;
using System.Web.Script.Serialization;
using AttributeMakerApp.Ac;
using AttributeMakerApp.Core;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace AttributeMakerApp.UI
{
    /// <summary>
    /// پوستهٔ اصلی مبتنی بر Chromium. تمام رابط کاربری HTML/CSS/JS است و
    /// موتور قبلی (AutoCAD / پردازش متن) به‌عنوان بک‌اند همان‌جا باقی مانده است.
    /// </summary>
    public class WebShellForm : Form
    {
        readonly MainForm _engine;
        readonly WebView2 _web;
        string _webRoot;
        string _officeTheme;
        string _officeAccent = "#2365cd";
        DateTime _officeThemeStamp;
        string _officeFont, _officeFontData;
        int _officeScale = 100;
        string _officeFinish = "ambient";
        readonly bool _embedded;
        System.Windows.Forms.Timer _officeThemeTimer;

        bool _drawingAction;
        bool _closeWhenIdle;
        bool _addingModel;
        bool _busy;

        public WebView2 Browser { get { return _web; } }

        /// <summary>اگر رابط Chromium بالا نیاید، نسخهٔ کلاسیک اجرا می‌شود.</summary>
        public bool FallbackToClassic { get; private set; }

        public WebShellForm(string officeTheme = null, bool embedded = false)
        {
            _officeTheme = officeTheme;
            _embedded = embedded;
            _engine = new MainForm();
            _engine.OfficeTheme = officeTheme;

            Text = "Attribute Maker";
            StartPosition = FormStartPosition.CenterScreen;

            // اندازهٔ اولیه بر اساس فضای واقعی صفحه (پیکسل فیزیکی)
            var wa = Screen.PrimaryScreen.WorkingArea;
            int w = Math.Min(1360, (int)(wa.Width * 0.94));
            int h = Math.Min(900, (int)(wa.Height * 0.94));
            ClientSize = new Size(w, h);
            MinimumSize = embedded ? Size.Empty : new Size(1000, 660);
            BackColor = officeTheme == "light" ? Color.FromArgb(241, 245, 251) : Color.FromArgb(17, 25, 44);
            FormBorderStyle = FormBorderStyle.None;   // قاب اختصاصی داخل HTML
            MaximizeBox = true;
            MinimizeBox = true;
            ShowInTaskbar = !embedded;

            try
            {
                using (var st = typeof(WebShellForm).Assembly.GetManifestResourceStream("AttributeMakerApp.Assets.app.ico"))
                    if (st != null) Icon = new Icon(st);
            }
            catch { }

            _web = new WebView2 { Dock = DockStyle.Fill };
            if (_embedded) _web.DefaultBackgroundColor = BackColor;
            Controls.Add(_web);

            _engine.PickStateChanged += OnPickState;

            var themeFile = Environment.GetEnvironmentVariable("DM_NATIVE_THEME_FILE");
            if (_embedded && !string.IsNullOrWhiteSpace(themeFile))
            {
                _officeThemeTimer = new System.Windows.Forms.Timer { Interval = 100 };
                _officeThemeTimer.Tick += (s, e) => SyncOfficeTheme(themeFile);
                SyncOfficeTheme(themeFile);
                _officeThemeTimer.Start();
            }

            Load += async (s, e) => await InitAsync();
            FormClosing += (s, e) =>
            {
                if (_busy || _addingModel || _engine.Picking)
                {
                    _closeWhenIdle = true;
                    CancelAction();
                    e.Cancel = true;
                    return;
                }
                if (_officeThemeTimer != null) _officeThemeTimer.Stop();
                try { _engine.Settings.Save(); } catch (Exception error) { Log.Write(error.Message); }
                try { _engine.Dispose(); } catch { }
            };
        }

        void SyncOfficeTheme(string themeFile)
        {
            try
            {
                var stamp = File.GetLastWriteTimeUtc(themeFile);
                if (stamp == _officeThemeStamp) return;
                var parts = File.ReadAllText(themeFile).Trim().Split('|');
                if (parts.Length != 3 && parts.Length != 5) return;
                int scale;
                var fontRoot = Environment.GetEnvironmentVariable("DM_FONT_ROOT");
                if (parts.Length == 5 && !string.IsNullOrEmpty(fontRoot) &&
                    System.Text.RegularExpressions.Regex.IsMatch(parts[3], @"^[a-z0-9-]+\.ttf$") &&
                    int.TryParse(parts[4], out scale) && scale >= 90 && scale <= 120 &&
                    (_officeFont != parts[3] || _officeScale != scale))
                {
                    if (_officeFont != parts[3]) _officeFontData = Convert.ToBase64String(File.ReadAllBytes(System.IO.Path.Combine(fontRoot, parts[3])));
                    _officeFont = parts[3];
                    _officeScale = scale;
                    _officeTheme = null;
                }
                _officeThemeStamp = stamp;
                string theme = parts[0];
                if (parts.Length >= 3 && System.Text.RegularExpressions.Regex.IsMatch(parts[1], "^#[A-Fa-f0-9]{6}$") &&
                    Array.IndexOf(new[] { "minimal", "ambient", "satin", "frost" }, parts[2]) >= 0 &&
                    (_officeAccent != parts[1] || _officeFinish != parts[2]))
                {
                    _officeAccent = parts[1];
                    _officeFinish = parts[2];
                    _officeTheme = null;
                }
                if ((theme != "light" && theme != "dark") || theme == _officeTheme) return;
                _officeTheme = theme;
                BackColor = theme == "light" ? Color.FromArgb(241, 245, 251) : Color.FromArgb(17, 25, 44);
                _web.DefaultBackgroundColor = BackColor;
                _engine.OfficeTheme = theme;
                ApplyOfficeTheme();
            }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
        }

        void ApplyOfficeTheme()
        {
            if (_web.CoreWebView2 == null || (_officeTheme != "light" && _officeTheme != "dark")) return;
            if (_officeFontData != null)
            {
                _web.ZoomFactor = _officeScale / 100.0;
                _web.CoreWebView2.ExecuteScriptAsync("(()=>{let s=document.getElementById('panelTypeface');if(!s){s=document.createElement('style');s.id='panelTypeface';document.head.append(s)}s.textContent='@font-face{font-family:OfficeUI;src:url(data:font/ttf;base64," + _officeFontData + ")}body,button,input,textarea,select{font-family:OfficeUI,Vazirmatn,sans-serif!important}'})()");
            }
            _web.CoreWebView2.ExecuteScriptAsync("document.documentElement.style.setProperty('--panel-color','" + _officeAccent + "');document.documentElement.dataset.finish='" + _officeFinish + "';document.documentElement.dataset.officeTheme='" + _officeTheme + "';document.documentElement.dataset.theme='" + (_officeTheme == "light" ? "light" : "emerald") + "';");
        }

        /* ---------- نوار عنوان تیرهٔ ویندوز ---------- */

        [System.Runtime.InteropServices.DllImport("dwmapi.dll", PreserveSig = true)]
        static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int value, int size);

        [System.Runtime.InteropServices.DllImport("user32.dll")]
        static extern bool SetWindowPos(IntPtr hWnd, IntPtr after, int x, int y, int cx, int cy, uint flags);

        const uint SWP_NOMOVE = 0x0002, SWP_NOSIZE = 0x0001, SWP_NOZORDER = 0x0004, SWP_FRAMECHANGED = 0x0020;

        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            ApplyDarkFrame();
        }

        protected override void OnShown(EventArgs e)
        {
            base.OnShown(e);
            ApplyDarkFrame();
        }

        protected override void OnActivated(EventArgs e)
        {
            base.OnActivated(e);
            ApplyDarkFrame();
        }

        void ApplyDarkFrame()
        {
            if (!IsHandleCreated || _embedded) return;
            try
            {
                int on = 1;
                // DWMWA_USE_IMMERSIVE_DARK_MODE — 20 در ویندوز ۱۰/۱۱ جدید، 19 در بیلدهای قدیمی‌تر
                if (DwmSetWindowAttribute(Handle, 20, ref on, sizeof(int)) != 0)
                    DwmSetWindowAttribute(Handle, 19, ref on, sizeof(int));

                // رنگ نوار عنوان و متن — فقط ویندوز ۱۱؛ در ویندوز ۱۰ نادیده گرفته می‌شود
                int caption = Bgr(Color.FromArgb(9, 14, 22));
                DwmSetWindowAttribute(Handle, 35, ref caption, sizeof(int));

                int text = Bgr(Color.FromArgb(231, 238, 251));
                DwmSetWindowAttribute(Handle, 36, ref text, sizeof(int));

                int border = Bgr(Color.FromArgb(27, 38, 55));
                DwmSetWindowAttribute(Handle, 34, ref border, sizeof(int));

                // اجبار ویندوز به ترسیم دوبارهٔ قاب
                SetWindowPos(Handle, IntPtr.Zero, 0, 0, 0, 0,
                    SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_FRAMECHANGED);
            }
            catch { }
        }

        static int Bgr(Color c)
        {
            return c.R | (c.G << 8) | (c.B << 16);
        }

        const int WM_NCLBUTTONDOWN = 0x00A1;

        [System.Runtime.InteropServices.DllImport("user32.dll")]
        static extern bool ReleaseCapture();

        [System.Runtime.InteropServices.DllImport("user32.dll")]
        static extern IntPtr SendMessage(IntPtr hWnd, int msg, IntPtr wParam, IntPtr lParam);

        [System.Runtime.InteropServices.DllImport("user32.dll")]
        static extern bool SetForegroundWindow(IntPtr hWnd);

        /// <summary>شروع حلقهٔ بومی جابه‌جایی پنجره (همان کاری که نوار عنوان ویندوز می‌کند).</summary>
        void StartDrag()
        {
            if (!IsHandleCreated) return;
            try
            {
                ReleaseCapture();
                SendMessage(Handle, WM_NCLBUTTONDOWN, (IntPtr)2, IntPtr.Zero);   // HTCAPTION
            }
            catch (Exception ex) { Log.Write("StartDrag: " + ex.Message); }
        }

        /// <summary>شروع تغییر اندازه از لبه یا گوشهٔ مشخص.</summary>
        void StartResize(int hitTest)
        {
            if (!IsHandleCreated) return;
            if (WindowState == FormWindowState.Maximized) return;
            try
            {
                ReleaseCapture();
                SendMessage(Handle, WM_NCLBUTTONDOWN, (IntPtr)hitTest, IntPtr.Zero);
            }
            catch (Exception ex) { Log.Write("StartResize: " + ex.Message); }
        }

        [System.Runtime.InteropServices.DllImport("user32.dll")]
        static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

        /// <summary>بعد از انتخاب بلاک در اتوکد، پنجرهٔ برنامه دوباره جلو می‌آید.</summary>
        [System.Runtime.InteropServices.DllImport("user32.dll")]
        static extern IntPtr GetAncestor(IntPtr window, uint flags);

        void RestoreFocus()
        {
            try
            {
                if (!IsHandleCreated) return;
                if (_embedded)
                {
                    SetForegroundWindow(GetAncestor(Handle, 2));
                    _web.Focus();
                    return;
                }
                if (WindowState == FormWindowState.Minimized) ShowWindow(Handle, 9);   // SW_RESTORE
                SetForegroundWindow(Handle);
                Activate();
            }
            catch { }
        }

        /* ---------- تغییر اندازهٔ پنجرهٔ بدون قاب ---------- */

        const int WM_NCHITTEST = 0x0084;
        const int HTCLIENT = 1;

        protected override CreateParams CreateParams
        {
            get
            {
                var cp = base.CreateParams;
                if (!_embedded) cp.ClassStyle |= 0x20000;   // CS_DROPSHADOW only for standalone
                return cp;
            }
        }

        protected override void WndProc(ref Message m)
        {
            if (m.Msg == WM_NCHITTEST && WindowState == FormWindowState.Normal)
            {
                base.WndProc(ref m);
                if ((int)m.Result == HTCLIENT)
                {
                    var sp = new Point(unchecked((short)(long)m.LParam), unchecked((short)((long)m.LParam >> 16)));
                    var p = PointToClient(sp);

                    // نوار عنوان: کشیدن پنجره با ماوس (دکمه‌ها در ۱۴۰ پیکسل آخر سمت راست)
                    if (p.Y >= 0 && p.Y < TitleBarHeight && p.X < ClientSize.Width - 142)
                    {
                        m.Result = (IntPtr)2;   // HTCAPTION
                        return;
                    }

                    const int edge = 7;
                    bool left = p.X <= edge;
                    bool right = p.X >= ClientSize.Width - edge;
                    bool top = p.Y <= edge;
                    bool bottom = p.Y >= ClientSize.Height - edge;

                    if (top && left) m.Result = (IntPtr)13;         // HTTOPLEFT
                    else if (top && right) m.Result = (IntPtr)14;   // HTTOPRIGHT
                    else if (bottom && left) m.Result = (IntPtr)16; // HTBOTTOMLEFT
                    else if (bottom && right) m.Result = (IntPtr)17;// HTBOTTOMRIGHT
                    else if (left) m.Result = (IntPtr)10;           // HTLEFT
                    else if (right) m.Result = (IntPtr)11;          // HTRIGHT
                    else if (top) m.Result = (IntPtr)12;            // HTTOP
                    else if (bottom) m.Result = (IntPtr)15;         // HTBOTTOM
                }
                return;
            }
            base.WndProc(ref m);
        }

        public const int TitleBarHeight = 36;

        /// <summary>بیشینه/بازگردانی و اطلاع‌دادن به رابط کاربری.</summary>
        public void ToggleMaximize()
        {
            if (WindowState == FormWindowState.Maximized)
            {
                WindowState = FormWindowState.Normal;
            }
            else
            {
                // پنجرهٔ بدون قاب نباید نوار وظیفه را بپوشاند
                try { MaximizedBounds = Screen.FromHandle(Handle).WorkingArea; } catch { }
                WindowState = FormWindowState.Maximized;
            }
        }

        protected override void OnResize(EventArgs e)
        {
            base.OnResize(e);
            NotifyState();
        }

        void OnPickState(bool active)
        {
            try
            {
                if (InvokeRequired) { BeginInvoke(new Action<bool>(OnPickState), active); return; }

                if (_stopJob && _drawingAction) return;
                if (active)
                {
                    ShowProgress("انتخاب در اتوکد", true);
                    if (!_drawingAction) _engine.FocusDrawing();
                }
                else if (_drawingAction && !_engine.SelectionCancelled)
                    ShowProgress("در حال ساخت اتریبیوت…", true);
                else if (_addingModel && !_engine.SelectionCancelled)
                    ShowProgress("اتریبیوت در حال اضافه شدن به برنامه است…", false);
                else
                {
                    HideProgress();
                    if (!_drawingAction && !_addingModel && _embedded) RestoreFocus();
                }
            }
            catch (Exception ex) { Log.Write("pick controls: " + ex.Message); }
        }

        void ShowProgress(string text, bool cancellable)
        {
            _web.CoreWebView2.PostWebMessageAsJson(new JavaScriptSerializer().Serialize(
                new { progress = text, cancellable }));
        }

        void HideProgress()
        {
            ShowProgress("", false);
        }

        void NotifyState()
        {
            try
            {
                if (_web == null || _web.CoreWebView2 == null) return;
                string js = "window.__winState && window.__winState(" +
                    (WindowState == FormWindowState.Maximized ? "true" : "false") + ")";
                _web.CoreWebView2.ExecuteScriptAsync(js);
            }
            catch { }
        }

        async System.Threading.Tasks.Task InitAsync()
        {
            try
            {
                _webRoot = EnsureWebAssets();

                // اگر نسخهٔ ثابت WebView2 کنار برنامه باشد از همان استفاده می‌شود
                // (مثل Electron؛ برنامه دیگر به نصب‌بودن Runtime روی سیستم وابسته نیست)
                CoreWebView2Environment env = null;
                string localRuntime = FindLocalRuntime();
                string profile = Environment.GetEnvironmentVariable("DM_ATT_PROFILE");
                if (localRuntime != null || !string.IsNullOrWhiteSpace(profile))
                {
                    Log.Write("using local WebView2 runtime: " + localRuntime);
                    env = await CoreWebView2Environment.CreateAsync(localRuntime,
                        string.IsNullOrWhiteSpace(profile) ? null : Path.Combine(Path.GetFullPath(profile), "browser"), null);
                }

                await _web.EnsureCoreWebView2Async(env);

                var core = _web.CoreWebView2;
                core.Settings.AreDevToolsEnabled = false;
                core.Settings.AreDefaultContextMenusEnabled = false;
                core.Settings.IsStatusBarEnabled = false;
                core.Settings.IsZoomControlEnabled = false;
                core.Settings.AreBrowserAcceleratorKeysEnabled = false;

                core.SetVirtualHostNameToFolderMapping(
                    "app.local", _webRoot, CoreWebView2HostResourceAccessKind.Deny);
                core.SetVirtualHostNameToFolderMapping(
                    "model-previews.local", AttributeLibrary.PreviewRoot, CoreWebView2HostResourceAccessKind.DenyCors);

                core.NavigationStarting += (s2, e2) => e2.Cancel = !IsLocalView(e2.Uri);
                core.NewWindowRequested += (s2, e2) => e2.Handled = true;

                core.WebMessageReceived += OnWebMessage;
                core.NavigationCompleted += (s2, e2) => { ApplyOfficeTheme(); NotifyState(); };
                core.Navigate("https://app.local/index.html" + (_officeTheme == null ? "" : "?office-theme=" + _officeTheme) +
                    (_embedded ? (_officeTheme == null ? "?" : "&") + "embedded=1" : ""));
            }
            catch (WebView2RuntimeNotFoundException)
            {
                Log.Write("WebView2 runtime missing — falling back to classic UI");
                FallbackToClassic = true;
                Close();
            }
            catch (Exception ex)
            {
                Log.Write("web shell init failed: " + ex);
                FallbackToClassic = true;
                Close();
            }
        }

        /// <summary>
        /// پوشهٔ نسخهٔ ثابت WebView2 در کنار exe (اختیاری). اگر موجود باشد،
        /// برنامه دیگر به Runtime نصب‌شده روی ویندوز نیاز ندارد.
        /// </summary>
        static string FindLocalRuntime()
        {
            try
            {
                foreach (var name in new[] { "WebView2Runtime", "runtime" })
                {
                    string dir = Path.Combine(Application.StartupPath, name);
                    if (File.Exists(Path.Combine(dir, "msedgewebview2.exe"))) return dir;
                }
            }
            catch { }
            return null;
        }

        static string EnsureWebAssets()
        {
            string root = ProfilePaths.DirectoryFor(Environment.SpecialFolder.LocalApplicationData, "web");
            string fonts = Path.Combine(root, "fonts");
            string assets = Path.Combine(root, "assets");
            Directory.CreateDirectory(root);
            Directory.CreateDirectory(fonts);
            Directory.CreateDirectory(assets);

            var asm = typeof(WebShellForm).Assembly;
            foreach (var name in asm.GetManifestResourceNames())
            {
                string file = null;

                if (name.EndsWith("index.html", StringComparison.OrdinalIgnoreCase)) file = "index.html";
                else if (name.EndsWith("styles.css", StringComparison.OrdinalIgnoreCase)) file = "styles.css";
                else if (name.EndsWith("app.js", StringComparison.OrdinalIgnoreCase)) file = "app.js";
                else if (name.EndsWith("reference-shapes.json", StringComparison.OrdinalIgnoreCase)) file = "reference-shapes.json";
                else if (name.EndsWith("reference-active.json", StringComparison.OrdinalIgnoreCase)) file = "reference-active.json";
                else if (name.EndsWith("reference-geometry.json", StringComparison.OrdinalIgnoreCase)) file = "reference-geometry.json";
                else if (name.EndsWith(".ttf", StringComparison.OrdinalIgnoreCase) &&
                         name.IndexOf("Vazirmatn", StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    int i = name.LastIndexOf("Vazirmatn", StringComparison.OrdinalIgnoreCase);
                    file = Path.Combine("fonts", name.Substring(i));
                }
                else if (name.EndsWith(".png", StringComparison.OrdinalIgnoreCase) &&
                         name.IndexOf("block_", StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    int i = name.LastIndexOf("block_", StringComparison.OrdinalIgnoreCase);
                    file = Path.Combine("assets", name.Substring(i));
                }

                if (file == null) continue;

                using (var st = asm.GetManifestResourceStream(name))
                {
                    if (st == null) continue;
                    using (var output = File.Create(Path.Combine(root, file))) st.CopyTo(output);
                }
            }

            return root;
        }

        static bool IsLocalView(string address)
        {
            Uri uri;
            return Uri.TryCreate(address, UriKind.Absolute, out uri) && uri.Scheme == Uri.UriSchemeHttps && uri.IsDefaultPort &&
                uri.Host == "app.local" && uri.AbsolutePath == "/index.html";
        }

        AttributeModel ImportDrawingModel(string title)
        {
            string error;
            var info = _engine.PickModelFromCad(out error);
            if (info == null) throw new InvalidOperationException(error ?? "بلاکی انتخاب نشد.");
            string directory = Path.Combine(Path.GetTempPath(), "am_models_pending", Guid.NewGuid().ToString("N"));
            string safe = info.Name;
            foreach (char c in Path.GetInvalidFileNameChars()) safe = safe.Replace(c, '_');
            string file = Path.Combine(directory, safe + ".dwg");
            try
            {
                Directory.CreateDirectory(directory);
                if (!_engine.ExportModelBlock(info.Name, file, out error))
                    throw new IOException(error ?? "ساخت فایل بلاک انجام نشد.");
                var model = AttributeLibrary.AddModel(file, string.IsNullOrWhiteSpace(title) ? info.Name : title,
                                                      info.Tags, info.PreviewFile);
                var oldModel = _engine.Settings.AttributeBlock;
                _engine.Settings.AttributeBlock = model.Id;
                try { _engine.Settings.Save(); }
                catch { _engine.Settings.AttributeBlock = oldModel; throw; }
                _engine.ReloadSettings();
                return model;
            }
            finally
            {
                try { File.Delete(file); Directory.Delete(directory); } catch (IOException) { }
                if (!string.IsNullOrEmpty(info.PreviewFile)) try { File.Delete(info.PreviewFile); } catch (IOException) { }
            }
        }

        void OnWebMessage(object sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            if (!IsLocalView(e.Source)) return;
            // Leave the WebView callback before the CAD wait loop so Cancel can be delivered.
            string json = e.WebMessageAsJson;
            BeginInvoke(new Action(() => HandleMessage(json)));
        }

        // Keep WebView2's STA free, even while AutoCAD blocks a synchronous COM call.
        // The job owns its forms, COM references and selection state on a separate STA.
        volatile MainForm _job;
        volatile bool _stopJob;

        void CancelAction()
        {
            if (_drawingAction) _stopJob=true;
            if (_drawingAction && _job!=null) _job?.CancelCurrent();
            else _engine.CancelCurrent();
        }

        System.Threading.Tasks.Task<Tuple<string,int,bool>> RunDrawingJob(string action,string arg)
        {
            var done=new System.Threading.Tasks.TaskCompletionSource<Tuple<string,int,bool>>(
                System.Threading.Tasks.TaskCreationOptions.RunContinuationsAsynchronously);
            var config=_engine.Settings;
            Action<IntPtr> focus=target=>Invoke(new Action(()=>{
                if (!IsDisposed && _drawingAction) SetForegroundWindow(target);
            }));
            string theme=_officeTheme;
            var thread=new System.Threading.Thread(()=>
            {
                try
                {
                    AttributeMakerApp.Ac.ComRetryFilter.Register();
                    using (var form=new MainForm(config) { OfficeTheme=theme, RequestDrawingFocus=focus })
                    {
                        _job=form;
                        AttributeMakerApp.Ac.Acad.StopRetry=()=>_stopJob;
                        form.PickStateChanged+=OnPickState;
                        try
                        {
                            if (_stopJob) throw new OperationCanceledException();
                            string result=form.RunWebAction(action,arg);
                            if (form.StopPending)
                                throw new TimeoutException("فرمان اتوکد هنوز پایان نیافته است. در نقشه Esc بزنید و پیش از برداشت بعدی پایان فرمان را بررسی کنید.");
                            done.TrySetResult(Tuple.Create(result,form.CreatedCount,
                                form.IncompleteLabels || _stopJob));
                        }
                        finally { AttributeMakerApp.Ac.Acad.StopRetry=null; form.PickStateChanged-=OnPickState; _job=null; }
                    }
                }
                catch (Exception ex) { done.TrySetException(ex); }
            });
            thread.IsBackground=true;
            thread.SetApartmentState(System.Threading.ApartmentState.STA);
            thread.Start();
            return done.Task;
        }

        async void HandleMessage(string requestJson)
        {
            if (IsDisposed || Disposing) return;
            object id = "";
            try
            {
                var msg = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(requestJson);
                if (msg == null) return;

                // شناسه را با نوع اصلی‌اش نگه می‌داریم تا در پاسخ هم عدد بماند
                id = msg.ContainsKey("id") ? msg["id"] : "";
                string type = Convert.ToString(msg.ContainsKey("type") ? msg["type"] : "");
                object payload = msg.ContainsKey("payload") ? msg["payload"] : null;

                if ((_engine.Picking || _busy || _addingModel) && type != "cancel")
                    throw new InvalidOperationException("انتخاب در حال اجراست.");
                if (type != "cancel") _engine.ResetCancellation();
                object data = null;
                string message = null;

                switch ((type ?? "").ToLowerInvariant())
                {
                    case "state":
                        data = new
                        {
                            connected = _engine.AcadConnected,
                            unit = _engine.Settings.LongBar.Unit,
                            scale = _engine.Settings.Label.ScaleText,
                            model = string.IsNullOrWhiteSpace(_engine.Settings.AttributeBlock)
                                ? "buble" : _engine.Settings.AttributeBlock,
                            section = _engine.Settings.ActiveSection
                        };
                        break;

                    case "settings":
                        data = _engine.Settings;
                        break;

                    case "importstandalone":
                        if (!_embedded || _busy) throw new InvalidOperationException("ورود تنظیمات اکنون ممکن نیست.");
                        AmSettings.ImportStandalone();
                        _engine.ReloadSettings();
                        data = _engine.Settings;
                        break;

                    case "savesettings":
                        {
                            var json = new JavaScriptSerializer().Serialize(payload);
                            if (json == null || json.IndexOf("\"LongBar\"", StringComparison.Ordinal) < 0)
                                throw new Exception("تنظیمات دریافتی ناقص است؛ ذخیره انجام نشد.");

                            var s = new JavaScriptSerializer().Deserialize<AmSettings>(json);
                            if (s == null || s.LongBar == null) throw new Exception("تنظیمات دریافتی معتبر نیست.");

                            // اگر نسخهٔ قدیمی رابط این بخش‌ها را نفرستد، مقادیر فعلی حفظ می‌شوند
                            if (s.SectionModels == null)
                                s.SectionModels = _engine.Settings.SectionModels ?? new Dictionary<string, string>();
                            if (string.IsNullOrWhiteSpace(s.ActiveSection))
                                s.ActiveSection = _engine.Settings.ActiveSection;

                            s.NormalizePhase3();
                            var validatedFactor = s.Pl.MeasurementFactor;
                            if (!(validatedFactor > 0) || double.IsInfinity(validatedFactor)) throw new ArgumentException("نسبت برداشت نامعتبر است.");
                            s.Save();
                            _engine.ReloadSettings();
                            data = new { message = "ذخیره شد" };
                            message = "ذخیره شد";
                            break;
                        }

                    case "cancel":
                        CancelAction();
                        if (_drawingAction) ShowProgress("در حال توقف عملیات…",false);
                        message = "درخواست لغو";
                        break;

                    case "action":
                        {
                            if (_busy) throw new Exception("یک عملیات دیگر در حال اجراست.");

                            string action = "";
                            string arg = null;


                            var dict = payload as Dictionary<string, object>;
                            if (dict != null)
                            {
                                action = Convert.ToString(dict.ContainsKey("action") ? dict["action"] : "");
                                if (dict.ContainsKey("arg") && dict["arg"] != null)
                                    arg = Convert.ToString(dict["arg"]);

                            }
                            else action = Convert.ToString(payload);

                            bool labels = action == "create" || action == "labels" || action == "labelsone" || action == "stirrups";
                            _stopJob=false;
                            int created=0;
                            bool partial=false;
                            _drawingAction = true;
                            _busy = true;
                            try
                            {
                                if (labels) ShowProgress("در حال آماده‌سازی…", true);
                                if (labels)
                                {
                                    var result=await RunDrawingJob(action,arg);
                                    message=result.Item1;
                                    created=result.Item2;
                                    partial=result.Item3;
                                }
                                else
                                {
                                    message = _engine.RunWebAction(action, arg);
                                    created=_engine.CreatedCount;
                                    partial=_engine.IncompleteLabels;
                                }
                            }
                            finally
                            {
                                HideProgress();
                                _busy = false;
                                _drawingAction = false;
                            }
                            if (labels && created == 0 && string.IsNullOrWhiteSpace(message))
                                throw new InvalidOperationException(string.IsNullOrWhiteSpace(message) ? "برچسبی ثبت نشد." : message);
                            data = new { message = message, created = created, partial = partial };
                            break;
                        }

                    case "picktext":
                        {
                            string err;
                            string value;
                            try { value = _engine.PickTextValue(out err); }
                            finally { RestoreFocus(); }
                            if (value == null) throw new Exception(err ?? "متنی انتخاب نشد.");
                            data = new { value = value };
                            message = "مقدار خوانده شد";
                            break;
                        }

                    case "geompick":
                        {
                            string err;
                            object info;
                            _drawingAction = true;
                            _busy = true;
                            _engine.FocusDrawing();
                            try { info = _engine.PickGeometryForAttribute(out err); }
                            finally
                            {
                                _drawingAction = false;
                                _busy = false;
                                HideProgress();
                                RestoreFocus();
                            }
                            if (info == null) throw new Exception(err ?? "هندسه‌ای انتخاب نشد.");
                            data = info;
                            message = "هندسه خوانده شد";
                            break;
                        }

                    case "geomcreate":
                        {
                            var dict = payload as Dictionary<string, object>;
                            var values = new Dictionary<string, string>();
                            if (dict != null)
                                foreach (var kv in dict) values[kv.Key] = Convert.ToString(kv.Value);

                            _busy = true;
                            try { message = _engine.CreateGeometryLabels(values); }
                            finally { _busy = false; }
                            data = new { message = message, created = _engine.CreatedCount };
                            break;
                        }

                    case "listofer":
                        {
                            string err;
                            var rows = _engine.ReadLabelRows(out err);
                            if (rows == null) throw new Exception(err ?? "خواندن برچسب‌ها ناموفق بود.");
                            data = new { rows = rows, count = rows.Count };
                            message = rows.Count == 0 ? "برچسبی در نقشه نیست." : rows.Count + " برچسب خوانده شد.";
                            break;
                        }

                    case "connect":
                        {
                            bool start = false;
                            try { start = Convert.ToBoolean(payload); } catch { }
                            message = _engine.ConnectAcad(start);
                            data = new { message = message, connected = _engine.AcadConnected };
                            break;
                        }

                    case "picktemplate":
                        {
                            using (var ofd = new OpenFileDialog
                            {
                                Filter = "AutoCAD Drawing|*.dwg",
                                FileName = "حالت اتریبیوت.dwg",
                                Title = "انتخاب فایل قالب اتریبیوت"
                            })
                            {
                                data = ofd.ShowDialog(this) == DialogResult.OK ? ofd.FileName : "";
                            }
                            break;
                        }

                    case "section":
                        {
                            string sec = _engine.SetSection(Convert.ToString(payload));
                            data = new { section = sec };
                            message = "بخش فعال تغییر کرد";
                            break;
                        }

                    case "modelscope":
                        {
                            var dict = payload as Dictionary<string, object>;
                            if (dict == null) throw new Exception("درخواست نامعتبر.");

                            string modelId = dict.ContainsKey("id") ? Convert.ToString(dict["id"]) : "";
                            string key = dict.ContainsKey("key") ? Convert.ToString(dict["key"]) : "";
                            bool on = dict.ContainsKey("on") && Convert.ToBoolean(dict["on"]);

                            message = _engine.SetModelScope(modelId, key, on);
                            data = new { sectionModels = _engine.Settings.SectionModels };
                            break;
                        }

                    case "models":
                        {
                            data = new
                            {
                                models = AttributeLibrary.Load(),
                                active = _engine.Settings.AttributeBlock ?? ""
                            };
                            break;
                        }

                    case "modelpick":
                        {
                            _addingModel = true;
                            try
                            {
                                var m = ImportDrawingModel(Convert.ToString(payload));
                                message = "مدل «" + m.Title + "» اضافه شد";
                                data = new { models = AttributeLibrary.Load(), active = m.Id, message };
                            }
                            finally
                            {
                                _addingModel = false;
                                HideProgress();
                                RestoreFocus();
                            }
                            break;
                        }

                    case "modeldelete":
                        {
                            string modelId = Convert.ToString(payload);
                            if (!AttributeLibrary.RemoveModel(modelId))
                                throw new Exception("مدل پیدا نشد.");

                            if (string.Equals(_engine.Settings.AttributeBlock, modelId, StringComparison.OrdinalIgnoreCase))
                            {
                                _engine.Settings.AttributeBlock = "";
                                try { _engine.Settings.Save(); }
                                catch { _engine.Settings.AttributeBlock = modelId; throw; }
                                _engine.ReloadSettings();
                            }

                            data = new
                            {
                                models = AttributeLibrary.Load(),
                                active = _engine.Settings.AttributeBlock ?? ""
                            };
                            message = "مدل حذف شد";
                            break;
                        }

                    case "modelreset":
                        {
                            AttributeLibrary.ResetBuiltIns();
                            data = new
                            {
                                models = AttributeLibrary.Load(),
                                active = _engine.Settings.AttributeBlock ?? ""
                            };
                            message = "مدل‌های پیش‌فرض بازگردانده شد";
                            break;
                        }

                    case "modelselect":
                        {
                            string modelId = Convert.ToString(payload) ?? "";
                            var beforeSelection = _engine.Settings.AttributeBlock;
                            _engine.Settings.AttributeBlock = modelId;
                            try { _engine.Settings.Save(); }
                            catch { _engine.Settings.AttributeBlock = beforeSelection; throw; }
                            _engine.ReloadSettings();

                            data = new { active = _engine.Settings.AttributeBlock ?? "" };
                            message = string.IsNullOrEmpty(modelId) ? "برچسب پیش‌فرض فعال شد" : "مدل فعال شد";
                            break;
                        }

                    case "drag":
                        StartDrag();
                        break;

                    case "resize":
                        {
                            int ht = 0;
                            try { ht = Convert.ToInt32(payload); } catch { }
                            if (ht > 0) StartResize(ht);
                            break;
                        }

                    case "minimize":
                        WindowState = FormWindowState.Minimized;
                        break;

                    case "maximize":
                        ToggleMaximize();
                        break;

                    case "close":
                        Close();
                        break;

                    default:
                        throw new Exception("دستور ناشناخته: " + type);
                }

                if (type != "cancel" && _engine.SelectionCancelled) throw new OperationCanceledException();
                Reply(id, true, data, message);
            }
            catch (Exception ex)
            {
                Reply(id, false, null, _engine.SelectionCancelled ? "لغو شد" : ex.Message);
            }
            finally
            {
                if (_closeWhenIdle && !_busy && !_addingModel && !_engine.Picking && !IsDisposed)
                {
                    _closeWhenIdle = false;
                    BeginInvoke(new Action(Close));
                }
            }
        }

        void Reply(object id, bool ok, object data, string message)
        {
            try
            {
                if (_web == null || _web.CoreWebView2 == null) return;
                var json = new JavaScriptSerializer().Serialize(new
                {
                    id,
                    ok,
                    data,
                    message
                });
                _web.CoreWebView2.PostWebMessageAsJson(json);
            }
            catch (Exception ex)
            {
                Log.Write("bridge reply failed: " + ex.Message);
            }
        }
    }
}
