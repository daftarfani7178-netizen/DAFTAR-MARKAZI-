using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;
using AttributeMakerApp.Core;

namespace AttributeMakerApp.Ac
{
    public class LabelData
    {
        public string Position = "//";
        public string Diameter = "";
        public string Length = "";
        public string Shape = "";
        public string Count = "1";
        public string Partial = "1";
        public bool ColumnCounts;
        public Vec3 InsertPoint;
        public double TextHeight = 2.5;
        public string Layer = "";

        /// <summary>right | left | top | none — برچسب کجا نسبت به متن بنشیند</summary>
        public string Placement = "auto";
        public double PlacementGapFactor = 0.55;
        public bool AlignInRow;
        public double AvoidMinX, AvoidMaxX, AvoidMinY, AvoidMaxY;
        public List<double[]> Avoid;   // کادر بقیهٔ متن‌ها که برچسب نباید رویشان بیفتد

        /// <summary>کادر همهٔ متن‌های نقشه؛ برچسب هرگز نباید روی هیچ‌کدام بیفتد.</summary>
        public List<double[]> Obstacles;
        public bool ScanDrawingNearPlacement;
        internal string CrossKey, CrossCode, CrossWarning;
        internal bool CrossFirst;
        internal Action CrossRollback, CrossCommit;

        /// <summary>مقادیر دلخواه برای بقیهٔ تگ‌ها (کلید با حروف بزرگ).</summary>
        public Dictionary<string, string> Extra;
    }

    public partial class Acad
    {
        dynamic _app;
        public string LastError = "";

        public bool Connected
        {
            get
            {
                try { return _app != null && _app.ActiveDocument != null; }
                catch { return false; }
            }
        }

        public dynamic Doc { get { return _app.ActiveDocument; } }

        public bool Connect(bool startIfMissing)
        {
            LastError = "";
            try
            {
                _app = Marshal.GetActiveObject("AutoCAD.Application");
                // The ROT entry alone does not mean the drawing is ready.
                bool ready = Retry(() => (object)_app.ActiveDocument != null, 2);
                if (!ready) { LastError = "نقشهٔ فعال در اتوکد وجود ندارد."; return false; }
                CacheHwnd();
                Log.Write("connect: attached to running AutoCAD");
                return true;
            }
            catch (COMException ex) when (ex.HResult == RPC_E_CALL_REJECTED || ex.HResult == RPC_E_SERVERCALL_RETRYLATER)
            {
                LastError = "اتوکد مشغول فرمان دیگری است. پس از پایان فرمان دوباره تلاش کنید.";
                Log.Write("connect: server busy " + ex.HResult.ToString("X8"));
                return false;
            }
            catch (Exception ex)
            {
                LastError = ex.Message;
                Log.Write("connect: " + ex.Message);
            }

            // A running process may be starting or may temporarily reject COM.
            // Starting a second process in either case risks selecting a different drawing.
            if (System.Diagnostics.Process.GetProcessesByName("acad").Length > 0)
            {
                LastError = "اتوکد باز است اما اتصال یا نقشهٔ فعال هنوز آماده نیست.";
                return false;
            }
            if (!startIfMissing) return false;

            try
            {
                var t = Type.GetTypeFromProgID("AutoCAD.Application");
                if (t == null) { LastError = "AutoCAD نصب نیست"; return false; }
                _app = Activator.CreateInstance(t);
                _app.Visible = true;
                Log.Write("connect: started a new AutoCAD instance");
                CacheHwnd();
                return true;
            }
            catch (Exception ex)
            {
                LastError = ex.Message;
                Log.Write("connect: failed to start (" + ex.Message + ")");
                return false;
            }
        }

        public bool CanStartCadOperation()
        {
            LastError = "";
            UnsafePartialLabel = false;
            if (_commandWorker != null && _commandWorker.IsAlive)
            {
                LastError = "فرمان قبلی اتوکد هنوز در حال توقف است؛ کمی بعد دوباره تلاش کنید.";
                return false;
            }
            try
            {
                if (Convert.ToInt32(Doc.GetVariable("CMDACTIVE")) == 0) return true;
                LastError = "فرمان جاری اتوکد را کامل کنید و دوباره تلاش کنید.";
            }
            catch (COMException ex) when (ex.HResult == RPC_E_CALL_REJECTED || ex.HResult == RPC_E_SERVERCALL_RETRYLATER)
            {
                LastError = "اتوکد مشغول است؛ پس از پایان فرمان دوباره تلاش کنید.";
            }
            catch (Exception ex) { LastError = "نقشهٔ فعال آماده نیست: " + ex.Message; }
            Log.Write("cad operation refused: " + LastError);
            return false;
        }

        const int RPC_E_CALL_REJECTED = unchecked((int)0x80010001);
        const int RPC_E_SERVERCALL_RETRYLATER = unchecked((int)0x8001010A);

        /// <summary>هر تماس COM را تا ۲۰ ثانیه دوباره تلاش می‌کند اگر اتوکد مشغول باشد.</summary>
        [ThreadStatic] internal static Func<bool> StopRetry;
        public static T Retry<T>(Func<T> call, int seconds = 20)
        {
            var sw = System.Diagnostics.Stopwatch.StartNew();
            while (true)
            {
                try { return call(); }
                catch (COMException ex)
                {
                    bool busy = ex.HResult == RPC_E_CALL_REJECTED || ex.HResult == RPC_E_SERVERCALL_RETRYLATER;
                    if (!busy || sw.Elapsed.TotalSeconds > seconds)
                        throw;
                    if (StopRetry?.Invoke()==true) throw new OperationCanceledException();
                    Thread.Sleep(250);
                }
            }
        }

        public static void Retry(Action call, int seconds = 20)
        {
            Retry<object>(() => { call(); return null; }, seconds);
        }

        /* ---------- انتخاب تعاملی، با امکان لغو از رابط برنامه ---------- */

        /// <summary>با زدن «لغو» در نوار انتظار، true می‌شود.</summary>
        public volatile bool CancelRequested;

        /// <summary>شروع/پایان انتظار برای انتخاب در اتوکد (برای نمایش دکمهٔ لغو).</summary>
        public event Action<bool> PickStateChanged;

        int _hwnd;
        internal Action<IntPtr> RequestDrawingFocus;
        internal bool StopPending => (_pickWorker != null && _pickWorker.IsAlive) ||
            (_commandWorker != null && _commandWorker.IsAlive);

        // The embedded UI thread shares its input queue with the panel; the CAD worker does not.
        void ActivateDrawing(IntPtr target)
        {
            if (DrawingHasFocus()) return;
            if (RequestDrawingFocus!=null) RequestDrawingFocus(target);
            else SetForegroundWindow(target);
            for(int i=0;i<12 && !DrawingHasFocus();i++) Thread.Sleep(15);
        }
        Thread _pickWorker;
        Thread _commandWorker;
        public bool UnsafePartialLabel { get; private set; }
        bool _pickInProgress;
        public bool StopLabelCreation()
        {
            if (CancelRequested) return true;
            Application.DoEvents();
            if (DrawingHasFocus() && GetAsyncKeyState(27) < 0) CancelRequested = true;
            return CancelRequested;
        }

        public bool Picking { get { return _pickInProgress; } }

        [DllImport("user32.dll")]
        static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll")]
        static extern short GetAsyncKeyState(int key);
        [DllImport("user32.dll")]
        static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);

        bool DrawingHasFocus()
        {
            uint foreground, cad;
            GetWindowThreadProcessId(GetForegroundWindow(), out foreground);
            GetWindowThreadProcessId((IntPtr)_hwnd, out cad);
            return cad != 0 && foreground == cad;
        }

        void CacheHwnd()
        {
            try
            {
                if (_app == null) return;
                int h = (int)_app.HWND;
                if (h != 0) _hwnd = h;
            }
            catch { }
        }

        [DllImport("user32.dll")]
        static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);

        /// <summary>ESC به پنجرهٔ اتوکد تا انتخابِ در حال انتظار لغو شود.</summary>
        void PressEsc(bool requirePickWorker = true)
        {
            try
            {
                if (_hwnd == 0) CacheHwnd();
                if (_hwnd == 0) return;

                if (IsIconic((IntPtr)_hwnd)) ShowWindow((IntPtr)_hwnd, 9);
                ActivateDrawing((IntPtr)_hwnd);
                Thread.Sleep(120);

                for (int i = 0; i < 2; i++)
                {
                    if (!DrawingHasFocus() || (requirePickWorker && (_pickWorker == null || !_pickWorker.IsAlive))) break;
                    keybd_event(0x1B, 0, 0, UIntPtr.Zero);
                    Thread.Sleep(50);
                    keybd_event(0x1B, 0, 2, UIntPtr.Zero);   // KEYEVENTF_KEYUP
                    Thread.Sleep(120);
                }
                Log.Write("pick: stop requested; CAD foreground="+DrawingHasFocus());
            }
            catch (Exception ex) { Log.Write("PressEsc: " + ex.Message); }
        }

        /// <summary>
        /// فرمان انتخاب روی رشتهٔ جداگانه و با اتصال مستقل به اتوکد اجرا می‌شود
        /// تا رابط کاربری قفل نشود و دکمهٔ لغو اثر کند.
        /// </summary>
        bool RunPickOffThread(string lisp, int timeoutMs)
        {
            if (_pickInProgress || (_pickWorker != null && _pickWorker.IsAlive)) { LastError = "عملیات انتخاب قبلی هنوز در حال اجراست."; return false; }
            if (CancelRequested) throw new OperationCanceledException();
            LastError = "";
            Exception err = null;
            CacheHwnd();
            long expectedApp, expectedDoc;
            string expectedName;
            try {
                expectedApp = Convert.ToInt64((object)_app.HWND);
                dynamic target = _app.ActiveDocument;
                expectedDoc = Convert.ToInt64((object)target.HWND);
                expectedName = (string)target.FullName;
            } catch (Exception ex) { LastError = ex.Message; return false; }
            if (!lisp.Contains("ssget \"X\"") && !DrawingHasFocus())
            {
                ActivateDrawing((IntPtr)_hwnd);
                if (!DrawingHasFocus())
                {
                    LastError="اتوکد فعال نشد. ابتدا در نقشه انتخاب کنید و دوباره دکمهٔ برداشت را بزنید.";
                    return false;
                }
            }
            _pickInProgress = true;

            var onPick = PickStateChanged;
            if (onPick != null) { try { onPick(true); } catch { } }

            var worker = new Thread(() =>
            {
                try
                {
                    // اتوکد اگر مشغول باشد تماس را رد می‌کند؛ مثل بقیهٔ تماس‌ها دوباره تلاش می‌شود
                    Retry<object>(() =>
                    {
                        if (CancelRequested) throw new OperationCanceledException();
                        dynamic app = Marshal.GetActiveObject("AutoCAD.Application");
                        dynamic doc = app.ActiveDocument;
                        if (CancelRequested) throw new OperationCanceledException();
                        if (Convert.ToInt64((object)app.HWND) != expectedApp || Convert.ToInt64((object)doc.HWND) != expectedDoc || !String.Equals((string)doc.FullName, expectedName, StringComparison.OrdinalIgnoreCase))
                            throw new InvalidOperationException("نقشه یا نمونه اتوکد تغییر کرده است.");
                        doc.SendCommand(lisp);
                        return null;
                    }, 40);
                }
                catch (Exception ex)
                {
                    Log.Write("pick worker: " + ex.Message);
                    err = ex;
                }
            });
            worker.SetApartmentState(ApartmentState.STA);
            worker.IsBackground = true;
            _pickWorker = worker;
            worker.Start();

            var sw = System.Diagnostics.Stopwatch.StartNew();
            while (worker.IsAlive && sw.ElapsedMilliseconds < timeoutMs)
            {
                Application.DoEvents();
                if (DrawingHasFocus() && GetAsyncKeyState(27) < 0)
                    CancelRequested = true;
                if (CancelRequested) { PressEsc(); break; }
                Thread.Sleep(25);
            }

            if (worker.IsAlive && !CancelRequested) { CancelRequested = true; PressEsc(); }
            // پس از لغو کمی فرصت بده تا SendCommand برگردد
            var sw2 = System.Diagnostics.Stopwatch.StartNew();
            while (worker.IsAlive && sw2.ElapsedMilliseconds < 6000)
            {
                Application.DoEvents();
                Thread.Sleep(25);
            }

            if (onPick != null) { try { onPick(false); } catch { } }
            _pickInProgress = false;

            if (worker.IsAlive) { CancelRequested = true; LastError = "اتوکد پاسخ نداد."; return false; }
            if (!CancelRequested && err != null) { LastError = err.Message; return false; }
            try {
                dynamic actual = _app.ActiveDocument;
                if (Convert.ToInt64((object)_app.HWND) != expectedApp || Convert.ToInt64((object)actual.HWND) != expectedDoc || !String.Equals((string)actual.FullName, expectedName, StringComparison.OrdinalIgnoreCase)) { LastError = "نقشه یا نمونه اتوکد تغییر کرده است."; return false; }
                // Esc can end ssget between two UI ticks, including in AutoCAD's floating prompt.
                if (CancelRequested || (!lisp.Contains("ssget \"X\"") && (int)actual.PickfirstSelectionSet.Count == 0))
                {
                    CancelRequested = true;
                    LastError = "لغو شد";
                    ClearInteractivePick((object)actual);
                    return false;
                }
            } catch (Exception ex) { LastError = ex.Message; return false; }
            return true;
        }

        // SendCommand may block until a long AutoCAD script finishes. Keep it off
        // the UI thread so the user can cancel or close the host while it runs.
        void SendCommandCancellable(string command)
        {
            if (_commandWorker != null && _commandWorker.IsAlive)
                throw new InvalidOperationException("فرمان قبلی اتوکد هنوز در حال توقف است.");
            CacheHwnd();
            long expectedApp = Convert.ToInt64((object)_app.HWND);
            dynamic target = _app.ActiveDocument;
            long expectedDoc = Convert.ToInt64((object)target.HWND);
            string expectedName = (string)target.FullName;
            Exception error = null;
            var worker = new Thread(() =>
            {
                try
                {
                    Retry<object>(() =>
                    {
                        if (CancelRequested) throw new OperationCanceledException();
                        dynamic app = Marshal.GetActiveObject("AutoCAD.Application");
                        dynamic doc = app.ActiveDocument;
                        if (CancelRequested) throw new OperationCanceledException();
                        if (Convert.ToInt64((object)app.HWND) != expectedApp ||
                            Convert.ToInt64((object)doc.HWND) != expectedDoc ||
                            !String.Equals((string)doc.FullName, expectedName, StringComparison.OrdinalIgnoreCase))
                            throw new InvalidOperationException("نقشه یا نمونه اتوکد تغییر کرده است.");
                        doc.SendCommand(command);
                        return null;
                    }, 40);
                }
                catch (Exception ex) { error = ex; }
            });
            worker.SetApartmentState(ApartmentState.STA);
            worker.IsBackground = true;
            _commandWorker = worker;
            worker.Start();
            var watch = System.Diagnostics.Stopwatch.StartNew();
            while (worker.IsAlive && watch.ElapsedMilliseconds < 60000)
            {
                if (StopLabelCreation()) break;
                Thread.Sleep(25);
            }
            if (worker.IsAlive)
            {
                bool cancelled = CancelRequested;
                CancelRequested = true;
                PressEsc(false);
                var stopping = System.Diagnostics.Stopwatch.StartNew();
                while (worker.IsAlive && stopping.ElapsedMilliseconds < 6000)
                {
                    Application.DoEvents();
                    Thread.Sleep(25);
                }
                if (cancelled) throw new OperationCanceledException();
                throw new TimeoutException("پردازش نقشه در اتوکد بیش از حد طول کشید.");
            }
            if (CancelRequested) throw new OperationCanceledException();
            if (error != null) throw new InvalidOperationException("فرمان اتوکد اجرا نشد: " + error.Message, error);
        }

        static bool ClearInteractivePick(object drawing)
        {
            try
            {
                dynamic doc = drawing;
                if ((int)doc.PickfirstSelectionSet.Count > 0)
                    doc.SendCommand("(sssetfirst nil nil) (princ) ");
                return Retry(() => (int)doc.PickfirstSelectionSet.Count == 0, 2);
            }
            catch (Exception ex) { Log.Write("pick cleanup: " + ex.Message); return false; }
        }

        static double[] Pt(Vec3 p) { return new double[] { p.X, p.Y, p.Z }; }

        // ---------------------------------------------------------------- texts

        public List<TextItem> AllTexts()
        {
            var list = new List<TextItem>();
            try
            {
                foreach (dynamic ent in ModelEntities("TEXT,MTEXT"))
                {
                    var ti = ToItem(ent, "");
                    if (ti != null) list.Add(ti);
                }
            }
            catch (Exception ex) { Log.Write("AllTexts failed: " + ex.Message); }
            return list;
        }

        /// <summary>
        /// کادر همهٔ بلاک‌های نقشه. برچسب تازه نباید روی هیچ بلاکی بیفتد،
        /// پس این‌ها هم مثل متن‌ها مانع حساب می‌شوند.
        /// </summary>
        public List<double[]> AllBlockBoxes()
        {
            return ObstacleBoxes(false);
        }

        // AutoCAD's command line has a finite input length. Keep string literals
        // intact while removing whitespace that is redundant beside parentheses.
        internal static string CompactLisp(string command)
        {
            var result = new System.Text.StringBuilder(command.Length);
            bool quoted = false, escape = false;
            for (int i = 0; i < command.Length; i++)
            {
                char c = command[i];
                if (quoted)
                {
                    result.Append(c);
                    if (c == '"' && !escape) quoted = false;
                    if (c == '\\' && !escape) escape = true; else escape = false;
                    continue;
                }
                if (c == '"') { quoted = true; result.Append(c); continue; }
                if (char.IsWhiteSpace(c))
                {
                    int j = i + 1;
                    while (j < command.Length && char.IsWhiteSpace(command[j])) j++;
                    char previous = result.Length == 0 ? '\0' : result[result.Length - 1];
                    char next = j == command.Length ? '\0' : command[j];
                    if (previous != '\0' && next != '\0' && previous != '(' && previous != ')' && next != '(' && next != ')') result.Append(' ');
                    i = j - 1;
                    continue;
                }
                result.Append(c);
            }
            return result.Append(' ').ToString();
        }

        public List<double[]> ObstacleBoxes(bool includeText)
        {
            return ObstacleBoxesCore(includeText, null, null);
        }

        List<double[]> ObstacleBoxesCore(bool includeText, double[] scope, string excludeHandle)
        {
            if (scope == null) _placed.Clear();
            string types = "TEXT,MTEXT,INSERT,LINE,LWPOLYLINE,POLYLINE,DIMENSION,ARC,CIRCLE,SOLID,HATCH,ELLIPSE,SPLINE,LEADER,MULTILEADER";
            var watch = System.Diagnostics.Stopwatch.StartNew();
            var boxes = new List<double[]>();
            string file = Path.Combine(Path.GetTempPath(), "amb" + Guid.NewGuid().ToString("N").Substring(0, 16) + ".tmp");
            try
            {
                // One in-process pass avoids a COM round trip for every drawing entity.
                string command = @"((lambda (/ ss i f lo hi obj e ed ty la ln lr lc j n p q w ax ay bx by sx sy ex ey)
                    (vl-load-com)
                    (setq sx $sx sy $sy ex $ex ey $ey)
                    (setq f (open ""$path"" ""w""))
                    (if (setq ss (ssget ""_X"" '((0 . ""$types"") (410 . ""Model""))))
                        (foreach i (ssnamex ss)
                            (setq e (cadr i) ed (entget e) ty (cdr (assoc 0 ed))
                                  ln (cdr (assoc 8 ed)) lr (assoc ln lc))
                            (if (not lr)
                              (progn (setq la (tblsearch ""LAYER"" ln)
                                           lr (cons ln (and (>= (cdr (assoc 62 la)) 0) (= 0 (logand 1 (cdr (assoc 70 la)))))))
                                     (setq lc (cons lr lc))))
                            (if (and (cdr lr) (/= (cdr (assoc 5 ed)) ""$exclude"") (or (/= ty ""TEXT"") (/= (cdr (assoc 1 ed)) """")))
                              (if (= ty ""LINE"")
                                (progn (setq p (cdr (assoc 10 ed)) q (cdr (assoc 11 ed)))
                                  (if $linehit (write-line (strcat ""L "" (rtos (car p) 2 14) "" "" (rtos (cadr p) 2 14) "" ""
                                    (rtos (car q) 2 14) "" "" (rtos (cadr q) 2 14)) f)))
                              (if (and (setq obj (vlax-ename->vla-object e)) (not (vl-catch-all-error-p (vl-catch-all-apply 'vla-getboundingbox (list obj 'lo 'hi)))))
                                (progn
                                  (setq lo (vlax-safearray->list lo) hi (vlax-safearray->list hi)
                                        ax (car lo) ay (cadr lo) bx (car hi) by (cadr hi))
                                  (if $boxhit
                              (if (and (= ty ""LWPOLYLINE"") (equal (cdr (assoc 210 ed)) '(0.0 0.0 1.0) 1e-9))
                                (progn
                                  (setq j 0 n (fix (vlax-curve-getEndParam e))
                                    w (apply 'max (cons 0.0 (mapcar 'cdr (vl-remove-if-not '(lambda (x) (member (car x) '(40 41 43))) ed)))))
                                  (repeat n
                                    (setq p (vlax-curve-getPointAtParam e j) q (vlax-curve-getPointAtParam e (1+ j)))
                                    (write-line (strcat ""P "" (rtos (car p) 2 14) "" "" (rtos (cadr p) 2 14) "" ""
                                      (rtos (car q) 2 14) "" "" (rtos (cadr q) 2 14) "" "" (rtos (vla-getbulge obj j) 2 14) "" "" (rtos w 2 14)) f)
                                    (setq j (1+ j))))
                                (write-line (strcat (rtos ax 2 14) "" "" (rtos ay 2 14) "" "" (rtos bx 2 14) "" "" (rtos by 2 14)) f))))
                                (progn (write-line ""!"" f) (close f) (quit)))))))
                    (write-line ""END"" f) (close f) (princ))) ";
                string lineHit = "T", boxHit = "T";
                string x1 = "0", y1 = "0", x2 = "0", y2 = "0";
                if (scope != null)
                {
                    x1 = scope[0].ToString("R", System.Globalization.CultureInfo.InvariantCulture); y1 = scope[1].ToString("R", System.Globalization.CultureInfo.InvariantCulture);
                    x2 = scope[2].ToString("R", System.Globalization.CultureInfo.InvariantCulture); y2 = scope[3].ToString("R", System.Globalization.CultureInfo.InvariantCulture);
                    lineHit = "(and (>= (max (car p) (car q)) sx) (<= (min (car p) (car q)) ex) (>= (max (cadr p) (cadr q)) sy) (<= (min (cadr p) (cadr q)) ey))";
                    boxHit = "(and (>= bx sx) (<= ax ex) (>= by sy) (<= ay ey))";
                }
                command = command.Replace("$types", types).Replace("$path", file.Replace('\\', '/'))
                    .Replace("$exclude", excludeHandle ?? "").Replace("$linehit", lineHit).Replace("$boxhit", boxHit)
                    .Replace("$sx", x1).Replace("$sy", y1).Replace("$ex", x2).Replace("$ey", y2);
                command = CompactLisp(command);
                if (command.Length > 2000) throw new InvalidOperationException("فرمان خواندن اشیای نقشه بیش از حد طولانی است: " + command.Length);
                SendCommandCancellable(command);
                // SendCommand can return while AutoCAD is still writing the file.
                // Wait for its complete, closed output without blocking the cancel button.
                string[] lines = null;
                var wait = System.Diagnostics.Stopwatch.StartNew();
                while (wait.ElapsedMilliseconds < 60000)
                {
                    if (StopLabelCreation()) { PressEsc(false); throw new OperationCanceledException(); }
                    try
                    {
                        if (File.Exists(file))
                        {
                            var candidate = File.ReadAllLines(file);
                            if (candidate.Length > 0 && candidate[candidate.Length - 1] == "!")
                                throw new InvalidOperationException("کادر یکی از اشیای نقشه خوانده نشد؛ برای جلوگیری از هم‌پوشانی درج متوقف شد.");
                            if (candidate.Length > 0 && candidate[candidate.Length - 1] == "END") { lines = candidate; break; }
                        }
                    }
                    catch (IOException) { /* AutoCAD still owns the file. */ }
                    Thread.Sleep(50);
                }
                if (lines == null) { PressEsc(false); throw new TimeoutException("خواندن محدوده اشیای نقشه کامل نشد؛ دوباره تلاش کنید."); }
                foreach (string line in lines)
                {
                    if (line == "END") break;
                    string[] fields = line.Split(new[] { ' ' }, StringSplitOptions.RemoveEmptyEntries);
                    if (fields.Length == 5 && fields[0] == "L")
                    {
                        var values = Array.ConvertAll(fields, value => value == "L" ? 0 : double.Parse(value.Replace(',', '.'), System.Globalization.CultureInfo.InvariantCulture));
                        boxes.Add(LineObstacle(values[1], values[2], values[3], values[4]));
                        continue;
                    }
                    if (fields.Length == 7 && fields[0] == "P")
                    {
                        var values = Array.ConvertAll(fields, value => value == "P" ? 0 : double.Parse(value.Replace(',', '.'), System.Globalization.CultureInfo.InvariantCulture));
                        AddPolylineObstacle(boxes, values[1], values[2], values[3], values[4], values[5], values[6]);
                        continue;
                    }
                    var box = Array.ConvertAll(fields, value => double.Parse(value.Replace(',', '.'), System.Globalization.CultureInfo.InvariantCulture));
                    if (box[2] >= box[0] && box[3] >= box[1]) boxes.Add(box);
                }
            }
            catch (OperationCanceledException) { throw; }
            catch (Exception ex)
            {
                Log.Write("bounds failed: " + ex.Message);
                throw new InvalidOperationException("خواندن اشیای اطراف برچسب انجام نشد: " + ex.Message, ex);
            }
            finally { try { File.Delete(file); } catch { } }
            Log.Write(types + " boxes: " + boxes.Count + " in " + watch.ElapsedMilliseconds + " ms");
            return boxes;
        }

        internal static double[] LineObstacle(double x, double y, double x2, double y2)
        {
            return new[] { Math.Min(x, x2), Math.Min(y, y2), Math.Max(x, x2), Math.Max(y, y2), x, y, x2, y2 };
        }

        IEnumerable<object> ModelEntities(string types, bool attributesOnly = false)
        {
            dynamic doc = Doc;
            dynamic selection = null;
            try
            {
                try
                {
                    selection = doc.SelectionSets.Add("AM_" + Guid.NewGuid().ToString("N"));
                    short[] codes = attributesOnly ? new short[] { 0, 410, 66 } : new short[] { 0, 410 };
                    object[] values = attributesOnly ? new object[] { types, "Model", (short)1 } : new object[] { types, "Model" };
                    selection.Select(5, Type.Missing, Type.Missing, codes, values);
                }
                catch (Exception ex)
                {
                    Log.Write("selection filter: " + ex.Message);
                    if (selection != null) try { selection.Delete(); } catch { }
                    selection = null;
                }
                foreach (dynamic entity in selection ?? doc.ModelSpace)
                    yield return entity;
            }
            finally { if (selection != null) try { selection.Delete(); } catch { } }
        }

        // ------------------------------------------------ texts inside blocks

        class Xf
        {
            public double X, Y, Rot, Sx, Sy;
            public Vec3 Apply(Vec3 p)
            {
                double x = p.X * Sx, y = p.Y * Sy;
                double c = Math.Cos(Rot), s = Math.Sin(Rot);
                return new Vec3(X + x * c - y * s, Y + x * s + y * c, 0);
            }
        }

        static bool IsLabelBlock(string name)
        {
            if (string.IsNullOrEmpty(name)) return false;
            var n = name.ToUpperInvariant();
            return n.Contains("BUBLE") || n.Contains("BUBBLE") || n == "TITLE" || n.StartsWith("*TITLE");
        }

        Xf XfOf(dynamic br)
        {
            var xf = new Xf { Sx = 1, Sy = 1 };
            try { double[] ip = (double[])br.InsertionPoint; xf.X = ip[0]; xf.Y = ip[1]; } catch { }
            try { xf.Rot = (double)br.Rotation; } catch { }
            try
            {
                var sc = AsDoubles(br.ScaleFactors);
                if (sc != null && sc.Length >= 2) { xf.Sx = sc[0]; xf.Sy = sc[1]; }
            }
            catch { }
            if (Math.Abs(xf.Sx) < 1e-9) xf.Sx = 1;
            if (Math.Abs(xf.Sy) < 1e-9) xf.Sy = 1;
            return xf;
        }

        static TextItem Clone(TextItem t)
        {
            return new TextItem
            {
                Handle = t.Handle,
                Raw = t.Raw,
                Position = t.Position,
                Height = t.Height,
                IsMText = t.IsMText,
                Layer = t.Layer,
                BlockName = t.BlockName
            };
        }

        TextItem Transformed(TextItem t, Xf xf)
        {
            var c = Clone(t);
            c.Position = xf.Apply(t.Position);
            c.Height = t.Height * Math.Abs(xf.Sy);
            c.MinX = c.MaxX = 0;   // کادر باید از خود اتوکد گرفته شود
            return c;
        }

        /// <summary>متن‌های داخل یک تعریف بلوک، در دستگاه مختصات همان بلوک.</summary>
        List<TextItem> BlockTexts(string name, Dictionary<string, List<TextItem>> cache, int depth)
        {
            List<TextItem> cached;
            if (cache.TryGetValue(name, out cached)) return cached;

            var res = new List<TextItem>();
            cache[name] = res;   // جلوگیری از بازگشت بی‌پایان

            if (depth > 3) return res;
            try
            {
                dynamic target = Doc.Blocks.Item(name);
                if (target == null) return res;

                foreach (dynamic e in target)
                {
                    var ti = ToItem(e, "");
                    if (ti != null) { ti.BlockName = name; res.Add(ti); continue; }

                    try
                    {
                        if ((string)e.ObjectName != "AcDbBlockReference") continue;
                        string child = (string)e.Name;
                        if (IsLabelBlock(child)) continue;
                        var kids = BlockTexts(child, cache, depth + 1);
                        if (kids.Count == 0) continue;
                        var xf = XfOf(e);
                        foreach (var k in kids) res.Add(Transformed(k, xf));
                    }
                    catch { }
                }
            }
            catch (Exception ex) { Log.Write("BlockTexts(" + name + "): " + ex.Message); }
            return res;
        }

        /// <summary>
        /// همهٔ متن‌های نقشه: مدل‌اسپیس + متن‌های داخل بلوک‌ها (چند سطح تودرتو) با مختصات جهانی.
        /// نقشه‌هایی مثل امیدنگار و اتو سازه همهٔ متنشان داخل بلوک است و با انتخاب معمولی دیده نمی‌شوند.
        /// </summary>
        public List<TextItem> AllTextsDeep(int maxInserts = 60000)
        {
            var list = new List<TextItem>();
            var cache = new Dictionary<string, List<TextItem>>(StringComparer.OrdinalIgnoreCase);
            int inserts = 0;

            try
            {
                int scanned = 0;
                foreach (dynamic ent in ModelEntities("TEXT,MTEXT,INSERT"))
                {
                    if (++scanned % 32 == 0 && StopLabelCreation()) return new List<TextItem>();
                    var ti = ToItem(ent, "");
                    if (ti != null) { list.Add(ti); continue; }

                    try
                    {
                        if ((string)ent.ObjectName != "AcDbBlockReference") continue;
                        string bn = (string)ent.Name;
                        if (IsLabelBlock(bn)) continue;
                        if (++inserts > maxInserts) continue;

                        var kids = BlockTexts(bn, cache, 0);
                        if (kids.Count == 0) continue;

                        var xf = XfOf(ent);
                        foreach (var k in kids) list.Add(Transformed(k, xf));
                    }
                    catch { }
                }
            }
            catch (Exception ex) { Log.Write("AllTextsDeep failed: " + ex.Message); }

            Log.Write("AllTextsDeep: texts=" + list.Count + " inserts=" + inserts + " blocks=" + cache.Count);
            return list;
        }

        // Search only around the selected callout before falling back to the
        // complete drawing. The same radius is used by AutoLabeler.FindSection.
        public List<TextItem> NearbySectionTexts(TextItem source, string unit)
        {
            var list = new List<TextItem>();
            var cache = new Dictionary<string, List<TextItem>>(StringComparer.OrdinalIgnoreCase);
            dynamic selection = null;
            var watch = System.Diagnostics.Stopwatch.StartNew();
            try
            {
                double radius = 40 * Math.Max(source.Height, 0.5);
                selection = Doc.SelectionSets.Add("AM_" + Guid.NewGuid().ToString("N"));
                selection.Select(1,
                    new double[] { source.X - radius, source.Y - radius, source.Position.Z },
                    new double[] { source.X + radius, source.Y + radius, source.Position.Z },
                    new short[] { 0, 410 }, new object[] { "TEXT,MTEXT,INSERT", "Model" });
                foreach (dynamic ent in selection)
                {
                    if (StopLabelCreation()) return new List<TextItem>();
                    string type = (string)ent.ObjectName;
                    if (type == "AcDbText" || type == "AcDbMText")
                    {
                        double a, b;
                        if (!TextParser.TryParseSection((string)ent.TextString, out a, out b, unit, true)) continue;
                        var item = ToItem(ent, "");
                        if (item != null && item.Position.DistanceTo(source.Position) <= radius) list.Add(item);
                    }
                    else if (type == "AcDbBlockReference")
                    {
                        string name = (string)ent.Name;
                        if (IsLabelBlock(name)) continue;
                        var xf = XfOf(ent);
                        foreach (var child in BlockTexts(name, cache, 0))
                        {
                            double a, b;
                            if (TextParser.TryParseSection(child.Raw, out a, out b, unit, true))
                            {
                                var item = Transformed(child, xf);
                                if (item.Position.DistanceTo(source.Position) <= radius) list.Add(item);
                            }
                        }
                    }
                }
            }
            catch (Exception ex)
            {
                Log.Write("nearby section search failed: " + ex.Message);
                list.Clear();
            }
            finally { if (selection != null) try { selection.Delete(); } catch { } }
            Log.Write("nearby sections: " + list.Count + " in " + watch.ElapsedMilliseconds + " ms");
            // Crossing selection can miss off-screen objects in some CAD versions.
            return list.Count == 0 && !CancelRequested ? AllTextsDeep() : list;
        }

        TextItem ToItem(dynamic ent, string handle)
        {
            try
            {
                string name = ent.ObjectName;
                if (name != "AcDbText" && name != "AcDbMText") return null;
                var ti = new TextItem
                {
                    Handle = string.IsNullOrEmpty(handle) ? (string)ent.Handle : handle,
                    Raw = (string)ent.TextString,
                    Layer = (string)ent.Layer,
                    IsMText = name == "AcDbMText"
                };
                double[] ip = (double[])ent.InsertionPoint;
                ti.Position = new Vec3(ip[0], ip[1], ip[2]);
                ti.Height = (double)ent.Height;
                double[] mn, mx;
                if (GetBox(ent, out mn, out mx))
                {
                    ti.MinX = mn[0]; ti.MinY = mn[1];
                    ti.MaxX = mx[0]; ti.MaxY = mx[1];
                }
                return ti;
            }
            catch (Exception ex)
            {
                Log.Write("ToItem failed: " + ex.Message);
                return null;
            }
        }

        /// <summary>Asks AutoCAD for a selection with an inline expression (no LISP file, no SECURELOAD issue).</summary>
        public List<TextItem> PickTexts(string filter = "TEXT,MTEXT", bool wholeDatabase = false)
        {
            var result = new List<TextItem>();
            if (!CanStartCadOperation()) return result;

            // 0) اگر کاربر از قبل در اتوکد انتخاب کرده باشد، همان را می‌خوانیم
            try
            {
                if (CancelRequested) return result;
                int pre = (int)Doc.PickfirstSelectionSet.Count;
                Log.Write("pick: pre-existing selection = " + pre);
                if (pre > 0)
                {
                    dynamic preSel = Doc.PickfirstSelectionSet;
                    foreach (dynamic ent in preSel)
                    {
                        if (StopLabelCreation()) return new List<TextItem>();
                        var t0 = ToItem(ent, "");
                        if (t0 != null && (filter != "MTEXT" || t0.IsMText)) result.Add(t0);
                    }
                    if (result.Count > 0)
                    {
                        Log.Write("pick: used pre-existing selection, texts = " + result.Count);
                        if (!wholeDatabase && !ClearInteractivePick((object)Doc))
                        {
                            LastError = "پاک کردن انتخاب قبلی انجام نشد؛ برای جلوگیری از درج تکراری عملیات متوقف شد.";
                            return new List<TextItem>();
                        }
                        return result;
                    }
                    result.Clear();
                }
            }
            catch (Exception ex) { Log.Write("pick: pre-check failed: " + ex.Message); }

            string expr = wholeDatabase
                ? "(progn (sssetfirst nil (ssget \"X\" '((0 . \"" + filter + "\")))) (princ)) "
                : "(progn (sssetfirst nil (ssget '((0 . \"" + filter + "\")))) (princ)) ";
            Log.Write("pick: sending " + expr.Trim());

            if (!RunPickOffThread(expr, 300000))
            {
                Log.Write("pick: aborted (" + LastError + ")");
                return result;
            }

            if (CancelRequested)
            {
                LastError = "لغو شد";
                Log.Write("pick: cancelled by user");
                return result;
            }

            try
            {
                int count = Retry(() => (int)Doc.PickfirstSelectionSet.Count, 8);
                Log.Write("pick: pickfirst count = " + count);
                if (count > 0)
                {
                    dynamic sel = Doc.PickfirstSelectionSet;
                    foreach (dynamic ent in sel)
                    {
                        if (StopLabelCreation()) return new List<TextItem>();
                        var ti = ToItem(ent, "");
                        if (ti != null) result.Add(ti);
                    }
                    // Do not reuse a completed interactive text pick as the next input.
                    if (!wholeDatabase && !ClearInteractivePick((object)Doc))
                    {
                        LastError = "پاک کردن انتخاب انجام نشد؛ درج متوقف شد.";
                        result.Clear();
                    }
                }
            }
            catch (Exception ex) { Log.Write("pick: reading selection failed: " + ex.Message); }

            Log.Write("pick: read " + result.Count + " texts");
            return result;
        }

        /// <summary>کادر محصور یک موجودیت را از اتوکد می‌خواند.</summary>
        public static bool GetBox(dynamic ent, out double[] min, out double[] max)
        {
            min = null; max = null;
            try
            {
                object a=null, b=null;
                ent.GetBoundingBox(out a, out b);
                min = a as double[];
                max = b as double[];
                return min != null && max != null;
            }
            catch { }
            try
            {
                var args = new object[] { null, null };
                ent.GetType().InvokeMember("GetBoundingBox",
                    System.Reflection.BindingFlags.InvokeMethod, null, ent, args);
                min = args[0] as double[];
                max = args[1] as double[];
                return min != null && max != null;
            }
            catch (Exception ex) { Log.Write("GetBox: " + ex.Message); return false; }
        }

        public TextItem ReadByHandle(string handle)
        {
            try { return ToItem(Doc.HandleToObject(handle), handle); }
            catch (Exception ex)
            {
                Log.Write("ReadByHandle(" + handle + ") failed: " + ex.Message);
                return null;
            }
        }

        // ------------------------------------------------ existing labels

        public List<string> PickBlockHandles(bool all = false)
        {
            var handles = new List<string>();
            string expr = all
                ? "(progn (sssetfirst nil (ssget \"X\" '((0 . \"INSERT\")))) (princ)) "
                : "(progn (sssetfirst nil (ssget '((0 . \"INSERT\")))) (princ)) ";
            if (!RunPickOffThread(expr, 300000)) return handles;
            if (CancelRequested) { LastError = "لغو شد"; return handles; }

            try
            {
                int count = Retry(() => (int)Doc.PickfirstSelectionSet.Count, 8);
                if (count > 0)
                {
                    dynamic sel = Retry(() => Doc.PickfirstSelectionSet);
                    foreach (dynamic ent in sel)
                    {
                        try
                        {
                            if ((string)ent.ObjectName != "AcDbBlockReference") continue;
                            if (!(bool)ent.HasAttributes) continue;
                            handles.Add((string)ent.Handle);
                        }
                        catch { }
                    }
                }
            }
            catch (Exception ex) { Log.Write("pickblocks read: " + ex.Message); }

            Log.Write("pickblocks: " + handles.Count + " blocks");
            return handles;
        }

        public string[] ReadLabelByHandle(string handle)
        {
            try
            {
                dynamic br = Doc.HandleToObject(handle);
                if (!(bool)br.HasAttributes) return null;
                string d1 = "", d2 = "", d3 = "";
                var atts = (System.Array)br.GetAttributes();
                foreach (dynamic a in atts)
                {
                    string tag = ((string)a.TagString).ToUpperInvariant();
                    if (tag == "DES1") d1 = (string)a.TextString;
                    else if (tag == "DES2") d2 = (string)a.TextString;
                    else if (tag == "DES3") d3 = (string)a.TextString;
                }
                return new[] { d1, d2, d3 };
            }
            catch (Exception ex) { Log.Write("ReadLabelByHandle: " + ex.Message); return null; }
        }

        public bool UpdateLabelByHandle(string handle, string des2, string des3)
        {
            try
            {
                dynamic br = Doc.HandleToObject(handle);
                if (!(bool)br.HasAttributes) return false;
                var atts = (System.Array)br.GetAttributes();
                foreach (dynamic a in atts)
                {
                    string tag = ((string)a.TagString).ToUpperInvariant();
                    if (tag == "DES2") a.TextString = des2;
                    else if (tag == "DES3") a.TextString = des3;
                    try { a.Update(); } catch { }
                }
                try { br.Update(); } catch { }
                return true;
            }
            catch (Exception ex) { Log.Write("UpdateLabelByHandle: " + ex.Message); return false; }
        }

        // --------------------------------------------------------------- blocks

        bool _blockReady;
        string _blockDoc;

        public bool EnsureLabelBlock()
        {
            string docName = "";
            try { docName = (string)Doc.Name; } catch { }

            if (_blockReady && _blockDoc == docName) return true;
            _blockDoc = docName;
            try
            {
                if (BlockExists("buble"))
                {
                    Log.Write("block: buble already exists");
                    EnsurePartialAttribute();
                    RelayoutLabelBlock();
                    _blockReady = true;
                    return true;
                }

                Log.Write("block: creating buble (entities + -BLOCK)");

                string att = "(entmake '((0 . \"ATTDEF\") (8 . \"0\") (10 {0} {1} 0.0) (40 . {2}) (1 . \"{3}\") (2 . \"{4}\") (3 . \"{4}\") (70 . 0))) (ssadd (entlast) ss) ";
                string lsp =
                    "(progn (setq ss (ssadd)) " +
                    "(entmake '((0 . \"CIRCLE\") (8 . \"0\") (10 0.0 0.0 0.0) (40 . 4.0))) (ssadd (entlast) ss) " +
                    string.Format(att, "-1.2", "-0.85", "2.4", "//", "PO") +
                    string.Format(att, "5.0", "1.2", "1.8", "", "Des1") +
                    string.Format(att, "5.0", "-1.2", "1.8", "", "Des2") +
                    string.Format(att, "5.0", "-3.4", "1.5", "", "Des3") +
                    string.Format(att, "5.0", "-5.2", "1.5", "", "n") +
                    string.Format(att, "5.0", "-7.0", "1.5", "1", "PN") +
                    "(command \"_.-BLOCK\" \"buble\" \"0,0\" ss \"\") (princ)) ";

                Log.Write("block: lisp length = " + lsp.Length);
                Retry(() => Doc.SendCommand(lsp));
                bool ok = WaitBlock("buble", 2000);
                Log.Write("block: result = " + ok);
                if (!ok) { LastError = "ساخت بلوک buble انجام نشد"; return false; }
                _blockReady = true;
                return true;
            }
            catch (Exception ex)
            {
                Log.Write("block: creation failed: " + ex.Message);
                LastError = ex.Message;
                return false;
            }
        }

        /// <summary>جای اتریبیوت‌های بلوک موجود را با چیدمان مرتب بازنویسی می‌کند (بدون تعریف مجدد بلوک).</summary>
        void RelayoutLabelBlock()
        {
            try
            {
                string lsp =
                    "(progn (setq e (entnext (tblobjname \"BLOCK\" \"buble\"))) " +
                    "(while (and e (/= \"ENDBLK\" (cdr (assoc 0 (entget e))))) " +
                    "(setq ed (entget e)) " +
                    "(if (= \"ATTDEF\" (cdr (assoc 0 ed))) (progn " +
                    "(setq tg (strcase (cdr (assoc 2 ed))) np nil nh nil) " +
                    "(cond ((= tg \"PO\") (setq np (list -1.2 -0.85 0.0) nh 2.4)) " +
                    "((= tg \"DES1\") (setq np (list 5.0 1.2 0.0) nh 1.8)) " +
                    "((= tg \"DES2\") (setq np (list 5.0 -1.2 0.0) nh 1.8)) " +
                    "((= tg \"DES3\") (setq np (list 5.0 -3.4 0.0) nh 1.5)) " +
                    "((= tg \"N\") (setq np (list 5.0 -5.2 0.0) nh 1.5)) " +
                    "((= tg \"PN\") (setq np (list 5.0 -7.0 0.0) nh 1.5))) " +
                    "(if np (progn (setq ed (subst (cons 10 np) (assoc 10 ed) ed)) " +
                    "(setq ed (subst (cons 40 nh) (assoc 40 ed) ed)) (entmod ed))))) " +
                    "(setq e (entnext e))) (princ)) ";

                Retry(() => Doc.SendCommand(lsp));
                Thread.Sleep(300);
                Log.Write("block: relayout done");
            }
            catch (Exception ex) { Log.Write("block: relayout failed: " + ex.Message); }
        }

        /// <summary>اگر بلوک قدیمی اتریبیوت PN نداشت، به تعریفش اضافه می‌کند.</summary>
        void EnsurePartialAttribute()
        {
            try
            {
                dynamic b = Doc.Blocks.Item("buble");

                dynamic nAtt = null;
                bool hasPn = false;
                foreach (dynamic e in b)
                {
                    try
                    {
                        if ((string)e.ObjectName != "AcDbAttributeDefinition") continue;
                        string tag = ((string)e.TagString).ToUpperInvariant();
                        if (tag == "PN") hasPn = true;
                        if (tag == "N") nAtt = e;
                    }
                    catch { }
                }
                if (hasPn) return;

                double[] p = nAtt != null ? (double[])nAtt.InsertionPoint : new double[] { 0, -6, 0 };
                double h = nAtt != null ? (double)nAtt.Height : 1.9;
                try
                {
                    b.AddAttribute(h, 0, "PN", new double[] { p[0], p[1] - h * 1.5, p[2] }, "PN", "1");
                    Log.Write("block: PN attribute added to buble");
                }
                catch (Exception ex) { Log.Write("block: PN add failed: " + ex.Message); }
            }
            catch (Exception ex) { Log.Write("EnsurePartialAttribute: " + ex.Message); }
        }

        /// <summary>منتظر می‌ماند تا بلاک ساخته شود، بدون مکث ثابت.</summary>
        bool WaitBlock(string name, int maxMs)
        {
            var sw = System.Diagnostics.Stopwatch.StartNew();
            while (sw.ElapsedMilliseconds < maxMs)
            {
                if (BlockExists(name)) return true;
                Application.DoEvents();
                Thread.Sleep(60);
            }
            return BlockExists(name);
        }

        bool BlockExists(string name)
        {
            try
            {
                return Doc.Blocks.Item(name) != null;
            }
            catch { }
            return false;
        }

        string _blockTextHeightDoc = "";
        readonly Dictionary<string, double> _blockHeights = new Dictionary<string, double>(StringComparer.OrdinalIgnoreCase);

        // کادر برچسب‌هایی که در همین نقشه گذاشته شده‌اند، تا روی هم نیفتند
        readonly List<double[]> _placed = new List<double[]>();
        string _placedDoc = "";
        double[] _rowLast;

        // Reuse a horizontal strip only while inserting a single, already selected batch.
        // Newly inserted labels are checked separately through _placed.
        bool _inPlacementBatch;
        List<double[]> _rowObstacles;
        double _rowBottom, _rowTop;

        public void SetPlacementBatch(bool active)
        {
            _inPlacementBatch = active;
            _rowObstacles = null;
        }

        List<double[]> RowObstacles(double bottom, double top, string exclude)
        {
            if (_inPlacementBatch && _rowObstacles != null && bottom >= _rowBottom && top <= _rowTop)
                return _rowObstacles;
            double extra = _inPlacementBatch ? top - bottom : 0;
            var boxes = ObstacleBoxesCore(true, new[] { -1e100, bottom, 1e100, top + extra }, exclude);
            if (_inPlacementBatch)
            {
                _rowBottom = bottom;
                _rowTop = top + extra;
                _rowObstacles = boxes;
            }
            return boxes;
        }

        public void BeginLabelSequence() { _rowLast = null; _placed.Clear(); }

        public bool SetRowAnchor(string handle)
        {
            try
            {
                dynamic block = Doc.HandleToObject(handle);
                if ((string)block.ObjectName != "AcDbBlockReference" || !(bool)block.HasAttributes ||
                    ReadLabelRow((object)block) == null) return false;
                double[] min, max;
                if (!GetBox(block, out min, out max)) return false;
                _placed.Clear();
                _placedDoc = (string)Doc.Name;
                _rowLast = new[] { min[0], min[1], max[0], max[1] };
                return true;
            }
            catch (Exception ex) { Log.Write("row anchor: " + ex.Message); return false; }
        }

        // Keep the row horizontal and move past each intersecting obstacle.
        internal static double[] NextRowBox(double[] previous, double width, double height,
                                            double gap, IEnumerable<double[]> obstacles)
        {
            double x = previous[2] + gap, y = previous[1];
            var remaining = new List<double[]>(obstacles);
            while (true)
            {
                double next = x;
                var candidate = new[] { x, y, x + width, y + height };
                foreach (var obstacle in remaining)
                    if (Overlaps(candidate, obstacle, gap * 0.16)) next = Math.Max(next, obstacle[2] + gap);
                if (next <= x) return candidate;
                x = next;
            }
        }

        double[] AvoidPlacedLabels(LabelData d, double[] box, ref double[] ip)
        {
            string docName = "";
            try { docName = (string)Doc.Name; } catch { }
            if (_placedDoc != docName) { _placed.Clear(); _rowLast = null; _placedDoc = docName; }

            double gap = Math.Max(d.TextHeight * 0.5, 1e-6);

            for (int k = 0; k < 25; k++)
            {
                double push = double.MinValue;
                foreach (var o in _placed)
                {
                    bool hit = box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1];
                    if (hit && o[2] > push) push = o[2];
                }
                if (push == double.MinValue) break;

                double dx = (push + gap) - box[0];
                if (dx <= 1e-9) break;

                ip[0] += dx;
                box[0] += dx;
                box[2] += dx;
            }

            _placed.Add(new[] { box[0], box[1], box[2], box[3] });
            return box;
        }

        /// <summary>
        /// ارتفاع واقعی متنِ اتریبیوت‌های داخل بلوک برچسب را می‌خواند تا مقیاس درج
        /// دقیقاً همان ارتفاعی را بدهد که کاربر خواسته (بلوکِ لیستوفر ساز و بلوک خودمان ارتفاع یکسان ندارند).
        /// </summary>
        public double BlockTextHeight(string name)
        {
            // ارتفاع هر بلوک به ازای هر نقشه جداگانه کش می‌شود
            string docName = "";
            try { docName = (string)Doc.Name; } catch { }
            if (_blockTextHeightDoc != docName) { _blockTextHeightDoc = docName; _blockHeights.Clear(); }

            double cached;
            if (_blockHeights.TryGetValue(name ?? "", out cached) && cached > 0) return cached;
            double height = 0;
            try
            {
                dynamic b = Doc.Blocks.Item(name);
                foreach (dynamic e in b)
                {
                    try
                    {
                        if ((string)e.ObjectName != "AcDbAttributeDefinition") continue;
                        double h = (double)e.Height;
                        if (h > height) height = h;
                    }
                    catch { }
                }
            }
            catch { }
            if (height <= 0) height = 1.9;
            _blockHeights[name ?? ""] = height;
            Log.Write("label: block text height = " + height + " (" + name + ")");
            return height;
        }

        /* ---------- جایگذاری هوشمند برچسب ---------- */

        // Bound each arc by chords with padding for both sagitta and physical width.
        static void AddPolylineObstacle(List<double[]> boxes, double x, double y, double x2, double y2,
                                        double bulge, double width, int depth = 0)
        {
            double dx=x2-x, dy=y2-y;
            double chord = Math.Sqrt(dx*dx+dy*dy);
            double sagitta = Math.Abs(bulge) * chord / 2;
            if (depth < 5 && sagitta > Math.Max(1e-7,Math.Max(chord * .01,width * .03)))
            {
                double mx=(x+x2+dy*bulge)/2, my=(y+y2-dx*bulge)/2;
                double half=bulge/(1+Math.Sqrt(1+bulge*bulge));
                AddPolylineObstacle(boxes,x,y,mx,my,half,width,depth+1);
                AddPolylineObstacle(boxes,mx,my,x2,y2,half,width,depth+1);
                return;
            }
            double pad = width/2 + sagitta;
            boxes.Add(new[] { Math.Min(x,x2)-pad, Math.Min(y,y2)-pad,
                Math.Max(x,x2)+pad, Math.Max(y,y2)+pad, x,y,x2,y2,pad });
        }

        static bool Overlaps(double[] a, double[] b, double margin)
        {
            if (!(a[0] < b[2] + margin && a[2] > b[0] - margin &&
                   a[1] < b[3] + margin && a[3] > b[1] - margin)) return false;
            if (b.Length < 8) return true;
            if (b.Length == 9) margin += b[8];
            double dx = b[6] - b[4], dy = b[7] - b[5], lo = 0, hi = 1;
            return Clip(-dx, b[4] - a[0] + margin, ref lo, ref hi)
                && Clip(dx, a[2] + margin - b[4], ref lo, ref hi)
                && Clip(-dy, b[5] - a[1] + margin, ref lo, ref hi)
                && Clip(dy, a[3] + margin - b[5], ref lo, ref hi);
        }

        static bool Clip(double p, double q, ref double lo, ref double hi)
        {
            if (Math.Abs(p) < 1e-12) return q >= 0;
            double t = q / p;
            if (p < 0) lo = Math.Max(lo, t); else hi = Math.Min(hi, t);
            return lo <= hi;
        }

        bool HitsAny(double[] box, LabelData d, List<double[]> nearby)
        {
            double margin = Math.Max(d.TextHeight * 0.08, 1e-6);
            foreach (var obstacle in nearby)
                if (Overlaps(box, obstacle, margin)) return true;
            return Overlaps(box, new[] { d.AvoidMinX,d.AvoidMinY,d.AvoidMaxX,d.AvoidMaxY }, margin);
        }

        static double GapDistance(double[] b, LabelData d)
        {
            double dx = Math.Max(0, Math.Max(d.AvoidMinX - b[2], b[0] - d.AvoidMaxX));
            double dy = Math.Max(0, Math.Max(d.AvoidMinY - b[3], b[1] - d.AvoidMaxY));
            return Math.Sqrt(dx * dx + dy * dy);
        }

        static string[] SideOrder(string preferred)
        {
            var directions = new[] { "right", "top", "bottom", "left", "top-right", "top-left", "bottom-right", "bottom-left" };
            return Array.IndexOf(directions, preferred) >= 0 ? new[] { preferred } : directions;
        }

        /// <summary>سه حالت هم‌ترازی برای هر سمت (وسط، بالا‌تراز، پایین‌تراز).</summary>
        static System.Collections.Generic.IEnumerable<double[]> Candidates(
            string side, LabelData d, double bw, double bh, double gap, double cx, double cy)
        {
            double h = d.AvoidMaxY - d.AvoidMinY;
            double w = d.AvoidMaxX - d.AvoidMinX;

            if (side.Contains("-"))
            {
                double x = side.EndsWith("right") ? d.AvoidMaxX + gap : d.AvoidMinX - gap - bw;
                double y = side.StartsWith("top") ? d.AvoidMaxY + gap : d.AvoidMinY - gap - bh;
                yield return new[] { x, y };
            }
            else if (side == "right" || side == "left")
            {
                double x = side == "right" ? d.AvoidMaxX + gap : d.AvoidMinX - gap - bw;
                yield return new[] { x, cy - bh / 2 };
                yield return new[] { x, d.AvoidMaxY - bh };
                yield return new[] { x, d.AvoidMinY };
                yield return new[] { x, d.AvoidMaxY - bh * 0.5 };
                yield return new[] { x, d.AvoidMinY - bh * 0.5 };
            }
            else
            {
                double y = side == "top" ? d.AvoidMaxY + gap : d.AvoidMinY - gap - bh;
                yield return new[] { cx - bw / 2, y };
                yield return new[] { d.AvoidMinX, y };
                yield return new[] { d.AvoidMaxX - bw, y };
                yield return new[] { cx - bw * 0.75, y };
                yield return new[] { cx + bw * 0.25, y };
            }
        }

        /// <summary>
        /// جای برچسب را طوری انتخاب می‌کند که هیچ بخشی از آن روی هیچ متنی نیفتد و
        /// در عین حال نزدیک‌ترین فاصله به متن خودش را داشته باشد.
        /// اگر جای خالی نبود، ساخت لغو می‌شود و اندازهٔ برچسب تغییر نمی‌کند.
        /// </summary>
        double[] PlaceInserted(dynamic br, LabelData d, ref double scale, out double[] ip)
        {
            string docName = "";
            try { docName = (string)Doc.Name; } catch { }
            if (_placedDoc != docName) { _placed.Clear(); _rowLast = null; _rowObstacles = null; _placedDoc = docName; }

            double s0 = Math.Max(scale, 1e-9);
            double[] ip0 = (double[])br.InsertionPoint;
            ip = ip0;

            double[] mn, mx;
            if (!GetBox(br, out mn, out mx))
                throw new InvalidOperationException("کادر واقعی برچسب خوانده نشد.");

            // کادر واقعیِ همین رفرنس، نسبت به نقطهٔ درج (مستقل از موقعیت)
            double offL = mn[0] - ip0[0], offB = mn[1] - ip0[1];
            double offR = mx[0] - ip0[0], offT = mx[1] - ip0[1];

            if (!string.IsNullOrEmpty(d.CrossKey))
            {
                double[] crossBox;
                if (PlaceCrossRow((object)br,d,mn,mx,ip0,out ip,out crossBox))return crossBox;
            }
            if (string.IsNullOrEmpty(d.CrossKey) && d.AlignInRow && _rowLast != null)
            {
                var obstacles = new List<double[]>();
                if (d.Obstacles != null) obstacles.AddRange(d.Obstacles);
                obstacles.AddRange(_placed);
                if (d.AvoidMaxX > d.AvoidMinX && d.AvoidMaxY > d.AvoidMinY)
                    obstacles.Add(new[] { d.AvoidMinX, d.AvoidMinY, d.AvoidMaxX, d.AvoidMaxY });
                double gap = Math.Max(d.TextHeight * Math.Max(d.PlacementGapFactor, .1), 1e-6);
                if (d.ScanDrawingNearPlacement)
                {
                    double margin = gap * .16;
                    obstacles.AddRange(RowObstacles(_rowLast[1] - margin, _rowLast[1] + (offT-offB) + margin, (string)br.Handle));
                }
                var rowBox = NextRowBox(_rowLast, offR-offL, offT-offB, gap, obstacles);
                ip = new[] { rowBox[0]-offL, rowBox[1]-offB, ip0[2] };
                var rowIp = ip;
                Retry(() => br.InsertionPoint = new[] { rowIp[0], rowIp[1], rowIp[2] });
                _placed.Add(rowBox);
                return rowBox;
            }

            bool hasText = d.AvoidMaxX > d.AvoidMinX && d.AvoidMaxY > d.AvoidMinY;

            if ((d.Placement == "none" && string.IsNullOrEmpty(d.CrossKey)) || !hasText)
            {
                var b0 = new[] { mn[0], mn[1], mx[0], mx[1] };
                _placed.Add(b0);
                return b0;
            }

            double textCx = (d.AvoidMinX + d.AvoidMaxX) / 2;
            double textCy = (d.AvoidMinY + d.AvoidMaxY) / 2;
            double gapBase = Math.Max(d.TextHeight * Math.Max(d.PlacementGapFactor, 0), 1e-6);

            double bw = offR - offL, bh = offT - offB;
            double step = Math.Max(gapBase * 0.9, Math.Min(bw,bh) * 0.35);
            double reach = gapBase + 13 * step + 2 * Math.Max(bw,bh);
            var nearby = new List<double[]>();
            var search = new[] { d.AvoidMinX-reach,d.AvoidMinY-reach,d.AvoidMaxX+reach,d.AvoidMaxY+reach };
            if (d.ScanDrawingNearPlacement)
                nearby.AddRange(LocalObstacles(d, search, (string)br.Handle));
            foreach (var source in new[] { d.Obstacles, _placed })
                if (source != null)
                    foreach (var obstacle in source)
                        if (search[0] <= obstacle[2] && search[2] >= obstacle[0] &&
                            search[1] <= obstacle[3] && search[3] >= obstacle[1])
                            nearby.Add(obstacle);

            double[] bestBox = null;
            double bestDist = double.MaxValue;
            // Probe smaller rectangles in memory. Scale the same reference only once.
            double factor=1;
            for(int attempt=0;attempt<32;attempt++)
            {
                if (StopLabelCreation()) throw new OperationCanceledException();
                foreach (string side in SideOrder(d.Placement == "none" ? "auto" : d.Placement))
                {
                    // Keep searching the original neighbourhood when shrinking the block.
                    // A dense strip next to a note may hide a much larger free interval beyond it.
                    for (int n=0; n<(attempt==0 ? 14 : 40); n++)
                    {
                        double offset=n<14 ? n*step*factor : (n-13)*step*.5;
                        double gap=Math.Max(gapBase*factor,Math.Max(d.TextHeight*.081,1.01e-6))+offset;
                        if (gap > bestDist) continue;
                        foreach (var candidate in Candidates(side,d,bw*factor,bh*factor,gap,textCx,textCy))
                        {
                            var box = new[] {candidate[0],candidate[1],candidate[0]+bw*factor,candidate[1]+bh*factor};
                            if (HitsAny(box,d,nearby)) continue;
                            double distance=GapDistance(box,d);
                            if (distance < bestDist-1e-9) { bestDist=distance; bestBox=box; }
                        }
                    }
                }
                if(bestBox!=null)break;
                factor*=.8;
                if(Math.Min(bw,bh)*factor<1e-6)break;
            }
            if(bestBox==null)
                throw new InvalidOperationException("در محدودهٔ مجاز حتی با کوچک‌سازی نیز جای بدون تداخل پیدا نشد.");
            if(factor<1)
            {
                double ratio=factor;
                Retry(()=>{br.ScaleEntity(ip0,ratio);},3);
                scale*=ratio;
                if(!GetBox(br,out mn,out mx))
                    throw new InvalidOperationException("ابعاد برچسب پس از تغییر مقیاس خوانده نشد.");
                offL=mn[0]-ip0[0]; offB=mn[1]-ip0[1];
                bestBox[2]=bestBox[0]+mx[0]-mn[0];
                bestBox[3]=bestBox[1]+mx[1]-mn[1];
                if (HitsAny(bestBox,d,nearby))
                    throw new InvalidOperationException("ابعاد واقعی بلوک کوچک‌شده با مانع تداخل دارد.");
                d.CrossWarning=(d.CrossWarning+" مقیاس برچسب به "+factor.ToString("P1")+" کاهش یافت.").Trim();
            }
            ip = new[] { bestBox[0]-offL,bestBox[1]-offB,ip0[2] };

            var finalIp = ip;
            Retry(() => br.InsertionPoint = new[] { finalIp[0], finalIp[1], finalIp[2] });
            double[] actualMin,actualMax;
            if (!GetBox((object)br,out actualMin,out actualMax))
                throw new InvalidOperationException("خواندن محل نهایی برچسب ممکن نشد.");
            bestBox=new[]{actualMin[0],actualMin[1],actualMax[0],actualMax[1]};
            if(HitsAny(bestBox,d,nearby))
                throw new InvalidOperationException("محل نهایی برچسب با مانع تداخل دارد.");
            _placed.Add(bestBox);

            Log.Write("place: obs=" + (d.Obstacles == null ? -1 : d.Obstacles.Count) +
                      " box=" + bestBox[0].ToString("0.#") + "," + bestBox[1].ToString("0.#") + ".." +
                      bestBox[2].ToString("0.#") + "," + bestBox[3].ToString("0.#") +
                      " s=" + scale.ToString("0.###") + " d=" + bestDist.ToString("0.##"));
            return bestBox;
        }

        /// <summary>کادر تعریف بلاک در دستگاه مختصات بلاک، ضرب در مقیاس و جابه‌جا با نقطهٔ درج.</summary>
        static double[] BoxAt(double[] defBox, double scale, double[] ip)
        {
            return new[]
            {
                ip[0] + defBox[0] * scale,
                ip[1] + defBox[1] * scale,
                ip[0] + defBox[2] * scale,
                ip[1] + defBox[3] * scale
            };
        }

        readonly Dictionary<string, double[]> _defExact = new Dictionary<string, double[]>(StringComparer.OrdinalIgnoreCase);
        string _defExactDoc = "";

        /// <summary>
        /// کادر واقعی تعریف بلاک (همهٔ موجودیت‌ها، نه فقط اتریبیوت‌ها).
        /// یک‌بار برای هر بلاک در هر نقشه حساب و کش می‌شود تا در ساخت هر برچسب
        /// دیگر GetBoundingBox صدا زده نشود — این تماس گران‌ترین بخش بود.
        /// </summary>
        double[] DefBoxExact(string name)
        {
            string docName = "";
            try { docName = (string)Doc.Name; } catch { }
            if (_defExactDoc != docName) { _defExact.Clear(); _defExactDoc = docName; }

            double[] cached;
            if (_defExact.TryGetValue(name ?? "", out cached)) return cached;

            // دقیق‌ترین راه: یک رفرنس موقت با مقیاس ۱ درج و کادرش خوانده می‌شود.
            // GetBoundingBox روی موجودیت‌های داخل تعریف بلاک جواب نمی‌دهد.
            try
            {
                dynamic ms = Doc.ModelSpace;
                dynamic probe = ms.InsertBlock(new double[] { 0, 0, 0 }, name, 1.0, 1.0, 1.0, 0);
                double[] pmn, pmx;
                bool ok = GetBox(probe, out pmn, out pmx);
                try { probe.Delete(); } catch { }

                if (ok && pmn != null && pmx != null && pmx[0] > pmn[0] && pmx[1] > pmn[1])
                {
                    var measured = new[] { pmn[0], pmn[1], pmx[0], pmx[1] };
                    _defExact[name ?? ""] = measured;
                    Log.Write("def box " + name + " (measured) = " + measured[0].ToString("0.##") + "," +
                              measured[1].ToString("0.##") + " .. " + measured[2].ToString("0.##") + "," +
                              measured[3].ToString("0.##"));
                    return measured;
                }
            }
            catch (Exception ex) { Log.Write("DefBoxExact measure(" + name + "): " + ex.Message); }

            double minx = double.MaxValue, miny = double.MaxValue;
            double maxx = double.MinValue, maxy = double.MinValue;

            try
            {
                dynamic b = Doc.Blocks.Item(name);

                foreach (dynamic e in b)
                {
                    double[] mn, mx;
                    if (GetBox(e, out mn, out mx) && mn != null && mx != null && mn.Length >= 2 && mx.Length >= 2)
                    {
                        minx = Math.Min(minx, mn[0]);
                        miny = Math.Min(miny, mn[1]);
                        maxx = Math.Max(maxx, mx[0]);
                        maxy = Math.Max(maxy, mx[1]);
                        continue;
                    }

                    // GetBoundingBox برای ATTDEF داخل تعریف بلاک خطا می‌دهد؛
                    // کادرش را از نقطهٔ درج و ارتفاع متن حساب می‌کنیم.
                    try
                    {
                        if ((string)e.ObjectName != "AcDbAttributeDefinition") continue;
                        double[] p = (double[])e.InsertionPoint;
                        double h = (double)e.Height;
                        string txt = (string)e.TextString ?? "";
                        double w = Math.Max(txt.Length, 2) * h * 0.6;

                        minx = Math.Min(minx, p[0]);
                        maxx = Math.Max(maxx, p[0] + w);
                        miny = Math.Min(miny, p[1] - h * 0.2);
                        maxy = Math.Max(maxy, p[1] + h * 0.9);
                    }
                    catch { }
                }
            }
            catch (Exception ex) { Log.Write("DefBoxExact(" + name + "): " + ex.Message); }

            var res = (maxx > minx && maxy > miny)
                ? new[] { minx, miny, maxx, maxy }
                : new[] { -1.0, -1.0, 1.0, 1.0 };

            _defExact[name ?? ""] = res;
            Log.Write("def box " + name + " = " + res[0].ToString("0.##") + "," + res[1].ToString("0.##") +
                      " .. " + res[2].ToString("0.##") + "," + res[3].ToString("0.##"));
            return res;
        }

        /// <summary>بلوک را طوری جابه‌جا می‌کند که روی متن نیفتد و کنارِ آن بنشیند.</summary>
        double[] PlaceBeside(LabelData d, string blockName, double scale, ref double[] ip)
        {
            double[] def = DefBoxExact(blockName);
            double[] box = BoxAt(def, scale, ip);

            if (d.Placement == "none") return box;
            if (d.AvoidMaxX <= d.AvoidMinX || d.AvoidMaxY <= d.AvoidMinY) return box;

            double offMinX = def[0] * scale;
            double offMaxX = def[2] * scale;
            double offMinY = def[1] * scale;
            double offMaxY = def[3] * scale;

            double gap = Math.Max(d.TextHeight * 0.5, 1e-6);
            double textCy = (d.AvoidMinY + d.AvoidMaxY) / 2;
            double nx = ip[0], ny = ip[1];

            if (d.Placement == "left")
            {
                nx = (d.AvoidMinX - gap) - offMaxX;
                ny = textCy - (offMinY + offMaxY) / 2;
            }
            else if (d.Placement == "top")
            {
                nx = d.AvoidMinX - offMinX;
                ny = (d.AvoidMaxY + gap) - offMinY;
            }
            else
            {
                nx = (d.AvoidMaxX + gap) - offMinX;
                ny = textCy - (offMinY + offMaxY) / 2;
            }

            ip = new[] { nx, ny, ip[2] };
            box = BoxAt(def, scale, ip);

            // اگر برچسب روی متن دیگری افتاد، تا بیرون آمدن از آن جابه‌جا می‌شود
            if (d.Avoid != null)
            {
                for (int k = 0; k < 8; k++)
                {
                    double push = double.MinValue;
                    foreach (var o in d.Avoid)
                    {
                        bool hit = box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1];
                        if (hit && o[2] > push) push = o[2];
                    }
                    if (push == double.MinValue) break;

                    double dx = (push + gap) - box[0];
                    if (dx <= 0) break;

                    ip[0] += dx;
                    box[0] += dx;
                    box[2] += dx;
                }
            }
            return box;
        }

        public bool SetLabelScale(string handle, double scale)
        {
            try
            {
                dynamic br = Doc.HandleToObject(handle);
                br.XScaleFactor = scale;
                br.YScaleFactor = scale;
                br.ZScaleFactor = scale;
                try { br.Update(); } catch { }
                return true;
            }
            catch (Exception ex) { Log.Write("SetLabelScale: " + ex.Message); return false; }
        }

        public bool CreateLabel(LabelData d)
        {
            return CreateLabel(d, "", "");
        }

        /// <summary>
        /// اگر بلوک انتخاب‌شده در «اتریبیوت ها» ست شده باشد همان درج می‌شود؛
        /// چیدمان و رنگ بلوک دست‌نخورده می‌ماند و فقط مقدار اتریبیوت‌ها نوشته می‌شود.
        /// </summary>
        public bool CreateLabel(LabelData d, string blockName, string templatePath)
        {
            if (StopLabelCreation()) throw new OperationCanceledException();
            bool custom = !string.IsNullOrWhiteSpace(blockName) &&
                          !string.Equals(blockName.Trim(), "buble", StringComparison.OrdinalIgnoreCase);
            if (!custom && d.ColumnCounts)
            {
                LastError = "مدل انتخاب‌شده تگ‌های N1 و N2 را ندارد؛ مدل مناسب عضو انتخاب کنید.";
                return false;
            }
            if (!custom) return CreateLabelCore(d);

            if (!EnsureCustomBlock(blockName.Trim(), templatePath))
            {
                if (string.IsNullOrEmpty(LastError)) LastError = "بلوک " + blockName + " در نقشه نیست";
                return false;
            }
            return CreateCustomLabel(d, blockName.Trim());
        }

        bool CreateCustomLabel(LabelData d, string blockName)
        {
            dynamic br = null;
            try
            {
                dynamic ms = Doc.ModelSpace;
                double refH = BlockTextHeight(blockName);
                double target = d.TextHeight > 0 ? d.TextHeight : 0.1;
                double scale = target / Math.Max(refH, 1e-9);

                if (StopLabelCreation()) throw new OperationCanceledException();
                br = Retry(() => ms.InsertBlock(new[] { d.InsertPoint.X, d.InsertPoint.Y, d.InsertPoint.Z },
                                                         blockName, scale, scale, scale, 0));

                if (!(bool)br.HasAttributes && d.ColumnCounts) throw new InvalidOperationException("بلوک انتخابی اتریبیوت قابل‌نوشتن N1 و N2 ندارد.");
                if (br.HasAttributes)
                {
                    var atts = (System.Array)br.GetAttributes();
                    bool hasN1 = false, hasN2 = false;
                    foreach (dynamic a in atts)
                    {
                        string tag = ((string)a.TagString).ToUpperInvariant();
                        if (tag == "N1") hasN1 = true;
                        if (tag == "N2") hasN2 = true;
                        switch (tag)
                        {
                            case "PO": a.TextString = d.Position; break;
                            case "DES1": a.TextString = d.Diameter; break;
                            case "DES2": a.TextString = d.Length; break;
                            case "DES3": a.TextString = d.Shape; break;
                            case "N":
                            case "N1": a.TextString = d.Count; break;
                            case "TN":
                            case "PN": a.TextString = d.Partial; break;
                            default:
                                {
                                    string extra;
                                    if (d.Extra != null && d.Extra.TryGetValue(tag, out extra))
                                    {
                                        a.TextString = extra;
                                        break;
                                    }
                                    continue;   // بقیهٔ اتریبیوت‌ها دست‌نخورده می‌مانند
                                }
                        }
                        // Update هر اتریبیوت یک Regen کامل راه می‌اندازد و برای بلوک‌های
                        // وارداتی چند صد میلی‌ثانیه طول می‌کشد؛ یک‌بار روی خود بلاک انجام می‌شود.
                    }
                    if (d.ColumnCounts && (!hasN1 || !hasN2))
                        throw new InvalidOperationException("مدل انتخاب‌شده تگ‌های N1 و N2 را ندارد؛ برچسب ساخته نشد.");
                }

                if (d.ColumnCounts)
                {
                    try { Doc.RegisteredApplications.Add("DM_ATT_COLUMN_V1"); } catch { }
                    br.SetXData(new short[] { 1001, 1000 }, new object[] { "DM_ATT_COLUMN_V1", "column-counts-v1" });
                }

                // حالا که متن اتریبیوت‌ها نوشته شده، کادر واقعی معلوم است
                double[] ip;
                if (StopLabelCreation()) throw new OperationCanceledException();
                var placedBox = PlaceInserted(br, d, ref scale, out ip);

                try { br.Update(); } catch { }
                VerifyInserted((object)br);
                FinishCross((object)br,d,placedBox);
                if (d.AlignInRow && string.IsNullOrEmpty(d.CrossKey)) _rowLast = placedBox;
                return true;
            }
            catch (Exception ex)
            {
                bool rollbackFailed = false;
                if (d.CrossRollback != null)
                {
                    try { d.CrossRollback(); } catch (Exception rb) { rollbackFailed=true; Log.Write(rb.Message); }
                    finally { d.CrossRollback=null; d.CrossCommit=null; }
                }
                if (br != null) try { br.Delete(); } catch (Exception cleanup) { rollbackFailed = true; Log.Write("rollback: " + cleanup.Message); }
                UnsafePartialLabel = rollbackFailed;
                Log.Write("custom label: FAILED " + ex.Message);
                LastError = ex.Message + (rollbackFailed ? " حذف برچسب ناقص تأیید نشد؛ پیش از تلاش مجدد نقشه را بررسی کنید." : "");
                return false;
            }
        }

        readonly Dictionary<string, double[]> _blockBox = new Dictionary<string, double[]>(StringComparer.OrdinalIgnoreCase);

        /// <summary>
        /// کادر بلوک در مختصات تعریف بلوک، از روی اتریبیوت‌ها.
        /// (GetBoundingBox روی موجودیت‌های داخل تعریف بلوک جواب نمی‌دهد.)
        /// </summary>
        double[] BlockDefBox(string name)
        {
            double[] cached;
            if (_blockBox.TryGetValue(name ?? "", out cached)) return cached;

            double minx = double.MaxValue, miny = double.MaxValue, maxx = double.MinValue, maxy = double.MinValue;
            try
            {
                dynamic b = Doc.Blocks.Item(name);

                foreach (dynamic e in b)
                {
                    try
                    {
                        if ((string)e.ObjectName != "AcDbAttributeDefinition") continue;
                        double[] p = (double[])e.InsertionPoint;
                        double h = (double)e.Height;
                        string txt = (string)e.TextString ?? "";
                        double w = Math.Max(txt.Length, 2) * h * 0.6;

                        minx = Math.Min(minx, p[0]);
                        maxx = Math.Max(maxx, p[0] + w);
                        miny = Math.Min(miny, p[1] - h * 0.3);
                        maxy = Math.Max(maxy, p[1] + h * 0.9);
                    }
                    catch { }
                }
            }
            catch (Exception ex) { Log.Write("BlockDefBox(" + name + "): " + ex.Message); }

            var res = (maxx > minx && maxy > miny)
                ? new[] { minx, miny, maxx, maxy }
                : new[] { 0.0, 0.0, 1.0, 1.0 };
            _blockBox[name ?? ""] = res;
            Log.Write("block def box " + name + " = " + res[0].ToString("0.##") + "," + res[1].ToString("0.##") +
                      " .. " + res[2].ToString("0.##") + "," + res[3].ToString("0.##"));
            return res;
        }

        /// <summary>جاگذاری بلوک سفارشی بر اساس کادر تعریفش، نه کادر رفرنس.</summary>
        double[] PlaceBesideCustom(LabelData d, string blockName, double scale, ref double[] ip)
        {
            double[] bb = BlockDefBox(blockName);
            double[] box = BoxAt(bb, scale, ip);

            if (d.Placement == "none") return box;
            if (d.AvoidMaxX <= d.AvoidMinX || d.AvoidMaxY <= d.AvoidMinY) return box;

            try
            {
                double offMinX = bb[0] * scale;
                double offMaxX = bb[2] * scale;
                double offMinY = bb[1] * scale;
                double offMaxY = bb[3] * scale;

                double gap = Math.Max(d.TextHeight * 1.2, 1e-6);   // بلوک‌های سفارشی عدد چپ‌چین دارند
                double textCy = (d.AvoidMinY + d.AvoidMaxY) / 2;
                double nx = ip[0], ny = ip[1];

                if (d.Placement == "left")
                {
                    nx = (d.AvoidMinX - gap) - offMaxX;
                    ny = textCy - (offMinY + offMaxY) / 2;
                }
                else if (d.Placement == "top")
                {
                    nx = d.AvoidMinX - offMinX;
                    ny = (d.AvoidMaxY + gap) - offMinY;
                }
                else
                {
                    nx = (d.AvoidMaxX + gap) - offMinX;
                    ny = textCy - (offMinY + offMaxY) / 2;
                }

                ip = new[] { nx, ny, ip[2] };
                box = BoxAt(bb, scale, ip);
            }
            catch (Exception ex) { Log.Write("PlaceBesideCustom: " + ex.Message); }

            return box;
        }

        /// <summary>اطلاعات یک بلاک دارای اتریبیوت، برای ساخت مدل تازه در برنامه.</summary>
        public class BlockModelInfo
        {
            public string Name;
            public string Handle;
            public double MinX, MinY, MaxX, MaxY;
            public List<AttrTag> Tags = new List<AttrTag>();
            public string PreviewFile;
        }

        /// <summary>
        /// پنجرهٔ اتوکد را جلو می‌آورد. بدون این کار، وقتی کاربر از رابط برنامه
        /// روی «انتخاب از اتوکد» می‌زند، ssget منتظر کلیک در پنجرهٔ پشت می‌ماند.
        /// </summary>
        public void FocusAcad()
        {
            try
            {
                if (_app == null) return;
                try { if (!(bool)_app.Visible) _app.Visible = true; } catch { }

                int hwnd = 0;
                try { hwnd = (int)_app.HWND; } catch { }
                if (hwnd == 0) return;

                if (IsIconic((IntPtr)hwnd)) ShowWindow((IntPtr)hwnd, 9);
                ActivateDrawing((IntPtr)hwnd);
                Log.Write("acad focus=" + DrawingHasFocus() + " hwnd=" + hwnd);
            }
            catch (Exception ex) { Log.Write("FocusAcad: " + ex.Message); }
        }

        [DllImport("user32.dll")]
        static extern bool SetForegroundWindow(IntPtr hWnd);

        [DllImport("user32.dll")]
        static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
        [DllImport("user32.dll")]
        static extern bool IsIconic(IntPtr hWnd);

        /// <summary>
        /// کاربر در اتوکد یک بلاک انتخاب می‌کند و مشخصاتش برمی‌گردد.
        /// برخلاف PickBlockHandles، با Esc فوراً لغو می‌شود.
        /// </summary>
        List<string> PickBlockModelHandles(int seconds = 120)
        {
            var handles = new List<string>();

            string expr = "(progn (sssetfirst nil (ssget '((0 . \"INSERT\")))) (princ)) ";
            if (!RunPickOffThread(expr, seconds * 1000)) return handles;
            if (CancelRequested) { LastError = "لغو شد"; return handles; }

            try
            {
                int count = Retry(() => (int)Doc.PickfirstSelectionSet.Count, 8);
                if (count > 0)
                {
                    dynamic sel = Retry(() => Doc.PickfirstSelectionSet);
                    foreach (dynamic ent in sel)
                    {
                        try
                        {
                            if ((string)ent.ObjectName != "AcDbBlockReference") continue;
                            if (!(bool)ent.HasAttributes) continue;
                            handles.Add((string)ent.Handle);
                        }
                        catch { }
                    }
                }
            }
            catch (Exception ex) { Log.Write("pick model block read: " + ex.Message); }

            Log.Write("pick model block: " + handles.Count + " candidates");
            return handles;
        }

        /// <summary>مشخصات بلاک انتخاب‌شده را می‌خواند؛ فایل بلاک را هم نمی‌سازد.</summary>
        public BlockModelInfo PickAttributeModel(out string error)
        {
            error = null;
            var handles = PickBlockModelHandles();
            if (handles.Count == 0) { error = "بلاکی انتخاب نشد."; return null; }
            if (handles.Count != 1) { error = "فقط یک بلاک دارای اتریبیوت انتخاب کن."; return null; }

            dynamic ent = null;
            try { ent = Retry(() => Doc.HandleToObject(handles[0])); }
            catch (Exception ex) { error = "خواندن بلاک ناموفق بود: " + ex.Message; return null; }

            string name = "";
            try { name = (string)ent.EffectiveName; } catch { }
            if (string.IsNullOrWhiteSpace(name)) { try { name = (string)ent.Name; } catch { } }

            if (string.IsNullOrWhiteSpace(name) || name.StartsWith("*"))
            {
                error = "این بلاک داینامیک یا بی‌نام است. یک بلاک معمولیِ دارای اتریبیوت انتخاب کن.";
                return null;
            }

            var info = ReadBlockDefinition(name);
            info.Handle = handles[0];
            if (info.Tags.Count == 0)
            {
                error = "بلاک «" + name + "» هیچ اتریبیوتی ندارد.";
                return null;
            }
            info.PreviewFile = CaptureModelPreview(info.Handle);
            return info;
        }

        string CaptureModelPreview(string handle)
        {
            string temp = Path.Combine(Path.GetTempPath(), "am_preview_" + Guid.NewGuid().ToString("N"));
            string wmf = temp + ".wmf", png = temp + ".png";
            dynamic doc = Doc;
            bool zoomed = false;
            try
            {
                dynamic selected = doc.PickfirstSelectionSet;
                if ((int)selected.Count != 1 || !string.Equals((string)selected.Item(0).Handle, handle, StringComparison.OrdinalIgnoreCase))
                    return null;
                dynamic block = selected.Item(0);
                object minimum = null, maximum = null;
                block.GetBoundingBox(out minimum, out maximum);
                var lo = (double[])minimum;
                var hi = (double[])maximum;
                double margin = Math.Max(hi[0] - lo[0], hi[1] - lo[1]) * 0.15;
                if (margin <= 0) return null;
                _app.ZoomWindow(new[] { lo[0] - margin, lo[1] - margin, lo[2] },
                    new[] { hi[0] + margin, hi[1] + margin, hi[2] });
                zoomed = true;
                doc.Export(temp, "WMF", selected);
                if (!File.Exists(wmf)) return null;
                BlockPreview.RenderPng(wmf, png);
                return png;
            }
            catch (Exception ex)
            {
                Log.Write("model preview: " + ex.Message);
                return null;
            }
            finally
            {
                if (zoomed) try { _app.ZoomPrevious(); } catch (Exception ex) { Log.Write("preview zoom restore: " + ex.Message); }
                try { if (File.Exists(wmf)) File.Delete(wmf); } catch { }
            }
        }

        /// <summary>تگ و مختصات اتریبیوت‌های یک تعریف بلاک در نقشه.</summary>
        public BlockModelInfo ReadBlockDefinition(string name)
        {
            var info = new BlockModelInfo { Name = name };
            double minx = double.MaxValue, miny = double.MaxValue;
            double maxx = double.MinValue, maxy = double.MinValue;

            try
            {
                dynamic b = Doc.Blocks.Item(name);

                foreach (dynamic e in b)
                {
                    try
                    {
                        if ((string)e.ObjectName != "AcDbAttributeDefinition") continue;
                        double[] p = (double[])e.InsertionPoint;
                        double h = (double)e.Height;
                        string tag = (string)e.TagString ?? "";

                        info.Tags.Add(new AttrTag { Tag = tag, X = p[0], Y = p[1], H = h });

                        minx = Math.Min(minx, p[0]);
                        maxx = Math.Max(maxx, p[0] + Math.Max(tag.Length, 2) * h * 0.55);
                        miny = Math.Min(miny, p[1]);
                        maxy = Math.Max(maxy, p[1] + h);
                    }
                    catch { }
                }
            }
            catch (Exception ex) { Log.Write("ReadBlockDefinition(" + name + "): " + ex.Message); }

            info.MinX = minx == double.MaxValue ? 0 : minx;
            info.MinY = miny == double.MaxValue ? 0 : miny;
            info.MaxX = maxx == double.MinValue ? 1 : maxx;
            info.MaxY = maxy == double.MinValue ? 1 : maxy;

            Log.Write("block model " + name + ": " + info.Tags.Count + " attrs");
            return info;
        }

        /// <summary>بلاک را با WBLOCK به یک فایل DWG مستقل تبدیل می‌کند.</summary>
        public bool ExportBlockTo(string name, string target)
        {
            LastError = "";
            try
            {
                if (!BlockExists(name)) { LastError = "بلاک «" + name + "» در نقشه نیست."; return false; }

                string dir = Path.GetDirectoryName(target);
                if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
                if (File.Exists(target)) File.Delete(target);

                // Pickfirst would make -WBLOCK prompt for a base point instead of a block name.
                string path = target.Replace('\\', '/');
                if (name.IndexOfAny(new[] { '"', '\\', '\r', '\n' }) >= 0)
                    throw new InvalidOperationException("نام بلاک برای ذخیره معتبر نیست.");
                string cmd = "(progn (sssetfirst nil nil) (command-s \"_.-WBLOCK\" \"" +
                             path + "\" \"" + name + "\") (princ)) ";
                Retry(() => Doc.SendCommand(cmd));
                var fi = new FileInfo(target);
                if (fi.Exists && fi.Length > 1024) return true;

                LastError = "ساخت فایل بلاک انجام نشد.";
                return false;
            }
            catch (Exception ex)
            {
                LastError = ex.Message;
                Log.Write("ExportBlockTo(" + name + "): " + ex.Message);
                return false;
            }
        }

        // بلوک‌هایی که در این نقشه مطمئن شده‌ایم وجود دارند؛ وگرنه برای هر برچسب
        // تمام تعریف‌های بلاک نقشه پیمایش می‌شد.
        readonly HashSet<string> _ensured = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        string _ensuredDoc = "";

        /// <summary>اگر بلوک در نقشه نباشد، از فایل «حالت اتریبیوت» بیرون کشیده و درج می‌شود.</summary>
        public bool EnsureCustomBlock(string name, string template)
        {
            string docName = "";
            try { docName = (string)Doc.Name; } catch { }
            if (_ensuredDoc != docName) { _ensured.Clear(); _ensuredDoc = docName; }

            if (_ensured.Contains(name)) return true;
            if (BlockExists(name)) { _ensured.Add(name); return true; }

            if (string.IsNullOrWhiteSpace(template) || !File.Exists(template))
            {
                LastError = "فایل حالت اتریبیوت پیدا نشد: " + template;
                return false;
            }

            try
            {
                // اگر خودِ فایل قالب همان فایل بلاک باشد (مدل‌های ذخیره‌شده در برنامه)
                // نیازی به WBLOCK نیست و مستقیم درج می‌شود.
                bool standalone = string.Equals(
                    Path.GetFileNameWithoutExtension(template), name, StringComparison.OrdinalIgnoreCase);

                // نام فایل باید دقیقاً نام بلوک باشد، وگرنه موقع درج، بلوک به نام فایل ساخته می‌شود
                string dir = Path.Combine(Path.GetTempPath(), "am_blocks");
                Directory.CreateDirectory(dir);
                string tmp = standalone ? template : Path.Combine(dir, name + ".dwg");
                string tmpL = tmp.Replace("\\", "/");

                bool needBuild = !standalone && (!File.Exists(tmp) ||
                                 File.GetLastWriteTime(tmp) < File.GetLastWriteTime(template));
                if (needBuild)
                {
                    dynamic work = Doc;
                    dynamic tdoc = null;

                    // اگر قالب از قبل باز است همان را فعال کن، وگرنه باز کن (و بعد ببند)
                    try
                    {
                        foreach (dynamic d in _app.Documents)
                        {
                            try
                            {
                                if (string.Equals((string)d.FullName, template, StringComparison.OrdinalIgnoreCase)) { tdoc = d; break; }
                            }
                            catch { }
                        }
                    }
                    catch { }

                    bool openedHere = false;
                    if (tdoc == null)
                    {
                        tdoc = _app.Documents.Open(template, true);
                        openedHere = true;
                        Thread.Sleep(600);
                    }

                    try { tdoc.Activate(); } catch { }
                    Thread.Sleep(400);

                    tdoc.SendCommand("(progn (command \"_.-WBLOCK\" \"" + tmpL + "\" \"" + name + "\") (princ)) ");
                    Thread.Sleep(1200);

                    if (openedHere) { try { tdoc.Close(false); } catch { } }
                    try { work.Activate(); } catch { }
                    Thread.Sleep(500);
                }

                if (!File.Exists(tmp))
                {
                    LastError = "ساخت فایل موقت بلوک " + name + " انجام نشد";
                    return false;
                }

                // درج فایل موقت با نام خودش، بدون پرسش اتریبیوت، و پاک‌کردن رفرنس
                string lsp = "(progn (setq am_ar (getvar \"ATTREQ\")) (setvar \"ATTREQ\" 0) " +
                             "(command \"_.-INSERT\" \"" + tmpL + "\" \"0,0\" \"1\" \"1\" \"0\") " +
                             "(setvar \"ATTREQ\" am_ar) (entdel (entlast)) (princ)) ";
                Retry(() => Doc.SendCommand(lsp));
                bool ok = WaitBlock(name, 3000);
                Log.Write("custom block import " + name + " -> " + ok);
                if (!ok) LastError = "بلوک " + name + " از فایل قالب درج نشد";
                else _ensured.Add(name);
                return ok;
            }
            catch (Exception ex)
            {
                Log.Write("EnsureCustomBlock(" + name + ") failed: " + ex.Message);
                LastError = ex.Message;
                return false;
            }
        }

        bool CreateLabelCore(LabelData d)
        {
            dynamic br = null;
            try
            {
                if (!EnsureLabelBlock()) return false;

                dynamic ms = Doc.ModelSpace;
                double refH = BlockTextHeight("buble");
                double target = d.TextHeight > 0 ? d.TextHeight : 0.1;
                double scale = target / Math.Max(refH, 1e-9);

                if (StopLabelCreation()) throw new OperationCanceledException();
                br = Retry(() => ms.InsertBlock(new[] { d.InsertPoint.X, d.InsertPoint.Y, d.InsertPoint.Z },
                                                         "buble", scale, scale, scale, 0));

                if (br.HasAttributes)
                {
                    var atts = (System.Array)br.GetAttributes();
                    Log.Write("label: attributes on new block = " + atts.Length);
                    dynamic nAtt = null;
                    bool hasPn = false;
                    foreach (dynamic a in atts)
                    {
                        string tag = ((string)a.TagString).ToUpperInvariant();
                        switch (tag)
                        {
                            case "PO": a.TextString = d.Position; break;
                            case "DES1": a.TextString = d.Diameter; break;
                            case "DES2": a.TextString = d.Length; break;
                            case "DES3": a.TextString = d.Shape; break;
                            case "N": a.TextString = d.Count; nAtt = a; break;
                            case "PN": a.TextString = d.Partial; hasPn = true; break;
                        }
                        try { a.Update(); } catch { }
                    }

                    // بلوک قدیمی PN ندارد → تعداد در پارتیکال ضرب می‌شود
                    int nv = 0, pv = 0;
                    if (!hasPn && nAtt != null
                        && int.TryParse(d.Count, out nv) && int.TryParse(d.Partial, out pv) && pv > 1)
                    {
                        nAtt.TextString = (nv * pv).ToString();
                        try { nAtt.Update(); } catch { }
                    }
                }
                else
                {
                    Log.Write("label: block inserted but HasAttributes = false");
                }

                try { br.Update(); } catch { }
                double[] ip;
                if (StopLabelCreation()) throw new OperationCanceledException();
                var placedBox = PlaceInserted(br, d, ref scale, out ip);
                try { br.Update(); } catch { }
                VerifyInserted((object)br);
                if (d.AlignInRow) _rowLast = placedBox;
                return true;
            }
            catch (Exception ex)
            {
                bool rollbackFailed = false;
                if (br != null) try { br.Delete(); } catch (Exception cleanup) { rollbackFailed = true; Log.Write("rollback: " + cleanup.Message); }
                UnsafePartialLabel = rollbackFailed;
                Log.Write("label: FAILED " + ex);
                LastError = ex.Message + (rollbackFailed ? " حذف برچسب ناقص تأیید نشد؛ پیش از تلاش مجدد نقشه را بررسی کنید." : "");
                return false;
            }
        }

        /// <summary>
        /// آیا این بلوک، برچسبی است که خود برنامه ساخته؟
        /// هم نام بلاک باید از مدل‌های برنامه باشد، هم تگ‌های PO و DES داشته باشد.
        /// </summary>
        public bool IsAppLabel(string handle)
        {
            try
            {
                dynamic e = Retry(() => Doc.HandleToObject(handle));
                if (e == null) return false;
                if ((string)e.ObjectName != "AcDbBlockReference") return false;

                string name = "";
                try { name = (string)e.EffectiveName; } catch { }
                if (string.IsNullOrWhiteSpace(name)) { try { name = (string)e.Name; } catch { } }
                if (string.IsNullOrWhiteSpace(name)) return false;

                bool known = string.Equals(name, "buble", StringComparison.OrdinalIgnoreCase) ||
                             AttributeLibrary.Find(name) != null;
                if (!known) return false;

                if (!(bool)e.HasAttributes) return false;

                bool hasPo = false, hasDes = false;
                foreach (dynamic a in (System.Array)e.GetAttributes())
                {
                    string tag = ((string)a.TagString).ToUpperInvariant();
                    if (tag == "PO") hasPo = true;
                    else if (tag.StartsWith("DES")) hasDes = true;
                }
                return hasPo && hasDes;
            }
            catch (Exception ex)
            {
                Log.Write("IsAppLabel(" + handle + "): " + ex.Message);
                return false;
            }
        }

        static string[] ReadLabelRow(dynamic ent)
        {
            string po = "", d1 = "", d2 = "", d3 = "", n = "", n2 = "";
            var atts = (System.Array)ent.GetAttributes();
            foreach (dynamic a in atts)
            {
                string tag = ((string)a.TagString).ToUpperInvariant();
                string val = (string)a.TextString;
                switch (tag)
                {
                    case "PO": po = val; break;
                    case "DES1": d1 = val; break;
                    case "DES2": d2 = val; break;
                    case "DES3": d3 = val; break;
                    case "N1": if (string.IsNullOrWhiteSpace(n)) n = val; break;
                    case "N2": n2 = val; break;
                    case "N": if (!string.IsNullOrWhiteSpace(val)) n = val; break;
                }
            }
            // Only new, explicitly marked column labels use N1 × N2. Legacy
            // labels retain their existing interpretation and are never rewritten.
            try
            {
                object types=null, values=null;
                ent.GetXData("DM_ATT_COLUMN_V1", out types, out values);
                var data = values as System.Array;
                bool marked = false;
                if (data != null) foreach (var value in data) if (Convert.ToString(value) == "column-counts-v1") marked = true;
                int a, b;
                if (marked && int.TryParse(TextParser.NormalizeDigits(n), out a) && int.TryParse(TextParser.NormalizeDigits(n2), out b))
                    n = ((long)a * b).ToString();
            }
            catch (Exception ex) { Log.Write("column count metadata read: " + ex.Message); }
            if (string.IsNullOrEmpty(d1) && string.IsNullOrEmpty(d2) && string.IsNullOrEmpty(d3)) return null;
            return new[] { po, d1, d2, d3, n };
        }

        void VerifyInserted(object reference)
        {
            dynamic block = reference;
            string handle = (string)block.Handle;
            dynamic saved = Retry(() => Doc.HandleToObject(handle));
            if (!Retry<bool>(()=>(bool)saved.HasAttributes,3) || Retry<string[]>(()=>ReadLabelRow((object)saved),3) == null)
                throw new InvalidOperationException("بلوک درج‌شده فاقد مشخصات قابل خواندن در لیستوفر است.");
        }

        public List<string[]> ReadLabels()
        {
            var rows = new List<string[]>();
            try
            {
                foreach (dynamic ent in ModelEntities("INSERT", true))
                {
                    try
                    {
                        if ((string)ent.ObjectName != "AcDbBlockReference") continue;
                        if (!(bool)ent.HasAttributes) continue;

                        var row = ReadLabelRow((object)ent);
                        if (row != null) rows.Add(row);
                    }
                    catch { }
                }
            }
            catch (Exception ex) { Log.Write("ReadLabels failed: " + ex.Message); }
            return rows;
        }

        // Keep all writes in the selected entity's space, even if the active document changes.
        public int ConvertMText(object drawing, TextItem item)
        {
            if (!item.IsMText) return 0;
            dynamic doc = drawing;
            var created = new List<object>();
            try
            {
                dynamic source = doc.HandleToObject(item.Handle);
                if (source.ObjectName != "AcDbMText" || (string)source.TextString != item.Raw)
                    throw new InvalidOperationException("متن انتخابی تغییر کرده است.");
                // A locked source rejects deletion and can leave the first new line stranded.
                string layerName=Retry<string>(()=>(string)source.Layer,3);
                if (!string.Equals(layerName,item.Layer,StringComparison.OrdinalIgnoreCase) ||
                    Retry<bool>(()=>(bool)doc.Layers.Item(layerName).Lock,3))
                {
                    Log.Write("MText skipped: locked or changed layer " + item.Handle);
                    return 0;
                }
                dynamic space = doc.ObjectIDToObject(source.OwnerID);
                double y = item.Y;
                foreach (var line in item.Raw.Replace("\\P", "\n").Split('\n'))
                {
                    if (string.IsNullOrWhiteSpace(line)) continue;
                    if (StopLabelCreation()) throw new OperationCanceledException();
                    dynamic text = space.AddText(line.Trim(), Pt(new Vec3(item.X, y, item.Position.Z)), item.Height);
                    if (text == null) throw new InvalidOperationException("ساخت خط متن انجام نشد.");
                    created.Add((object)text);
                    text.Layer = item.Layer;
                    y -= item.Height * 1.6;
                }
                if (created.Count == 0) return 0;
                if (StopLabelCreation()) throw new OperationCanceledException();
                source.Delete();
                return created.Count;
            }
            catch (Exception ex)
            {
                bool incomplete = false;
                foreach (dynamic line in created)
                    try { Retry(()=>line.Delete(),3); } catch (Exception cleanup) { incomplete = true; Log.Write(cleanup.Message); }
                if (incomplete) throw new InvalidOperationException("حذف خطوط ناقص تأیید نشد. عملیات را با Undo برگردانید.", ex);
                if (ex is OperationCanceledException) throw;
                Log.Write("MText " + item.Handle + ": " + ex.Message);
                return 0;
            }
        }

        // ------------------------------------------------ polylines & blocks

        public class PlInfo
        {
            public string Handle = "";
            public string ObjectName = "";
            public string Layer = "";
            public List<Pt2> Points = new List<Pt2>();
            public List<double> Bulges = new List<double>();
            public bool Closed;
            public double Length;
            public Vec3 Mid;
        }

        bool MatchesName(dynamic ent, string[] names)
        {
            if (names.Length == 0) return true;
            string n = (string)ent.ObjectName;
            foreach (var x in names)
                if (string.Equals(n, x, StringComparison.OrdinalIgnoreCase)) return true;
            return false;
        }

        /// <summary>
        /// انتخاب عمومی از اتوکد: اول انتخاب قبلی کاربر، بعد درخواست ssget با فیلتر نوع موجودیت.
        /// </summary>
        public List<string> PickHandles(string dxfTypes, string objectNames, bool releasePick = false)
        {
            var handles = new List<string>();
            if (!CanStartCadOperation()) return handles;
            var names = string.IsNullOrEmpty(objectNames)
                ? new string[0]
                : objectNames.Split(',');

            try
            {
                dynamic pre = Doc.PickfirstSelectionSet;
                int preCount = (int)pre.Count;
                if (preCount > 0)
                {
                    foreach (dynamic ent in pre)
                    {
                        try
                        {
                            if (!MatchesName(ent, names)) continue;
                            handles.Add((string)ent.Handle);
                        }
                        catch { }
                    }
                    if (handles.Count > 0)
                    {
                        Log.Write("pick(" + dxfTypes + "): pre-existing = " + handles.Count);
                        if (releasePick && !ClearInteractivePick((object)Doc))
                        {
                            LastError = "پاک کردن انتخاب انجام نشد؛ عملیات متوقف شد.";
                            handles.Clear();
                        }
                        return handles;
                    }
                }
            }
            catch (Exception ex) { Log.Write("pick(" + dxfTypes + "): pre-check failed: " + ex.Message); }

            string expr = "(progn (sssetfirst nil (ssget '((0 . \"" + dxfTypes + "\")))) (princ)) ";
            Log.Write("pick(" + dxfTypes + "): sending " + expr.Trim());

            if (!RunPickOffThread(expr, 300000)) return handles;
            if (CancelRequested) { LastError = "لغو شد"; return handles; }

            try
            {
                int count = (int)Doc.PickfirstSelectionSet.Count;
                if (count > 0)
                {
                    dynamic sel = Doc.PickfirstSelectionSet;
                    foreach (dynamic ent in sel)
                    {
                        try
                        {
                            if (!MatchesName(ent, names)) continue;
                            handles.Add((string)ent.Handle);
                        }
                        catch { }
                    }
                }
            }
            catch (Exception ex) { Log.Write("pick(" + dxfTypes + "): read failed: " + ex.Message); }

            if (releasePick && !ClearInteractivePick((object)Doc))
            {
                LastError = "پاک کردن انتخاب انجام نشد؛ عملیات متوقف شد.";
                handles.Clear();
            }
            Log.Write("pick(" + dxfTypes + "): " + handles.Count + " entities");
            return handles;
        }

        /// <summary>اطلاعات یک خط یا پلی‌لاین: نقطهٔ میانی، طول و کادر.</summary>
        public class GeomInfo
        {
            public Vec3 Mid;
            public double Length;
            public double MinX, MinY, MaxX, MaxY;
        }

        public GeomInfo GeometryInfo(string handle)
        {
            try
            {
                dynamic e = Retry(() => Doc.HandleToObject(handle));
                if (e == null) return null;
                string on = (string)e.ObjectName;

                var g = new GeomInfo();
                double[] mn, mx;
                if (GetBox(e, out mn, out mx) && mn != null && mx != null)
                {
                    g.MinX = mn[0]; g.MinY = mn[1]; g.MaxX = mx[0]; g.MaxY = mx[1];
                }

                if (on == "AcDbLine")
                {
                    double[] a = AsDoubles((object)e.StartPoint);
                    double[] b = AsDoubles((object)e.EndPoint);
                    if (a == null || b == null) return null;

                    double dx = b[0] - a[0], dy = b[1] - a[1];
                    g.Length = Math.Sqrt(dx * dx + dy * dy);
                    g.Mid = new Vec3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0);
                    return g;
                }

                var pl = ReadPolyline(handle);
                if (pl != null && pl.Length > 0)
                {
                    g.Length = pl.Length;
                    g.Mid = pl.Mid;
                    return g;
                }
            }
            catch (Exception ex) { Log.Write("GeometryInfo(" + handle + "): " + ex.Message); }
            return null;
        }

        /// <summary>آرایهٔ variant را به double[] تبدیل می‌کند — نتیجهٔ متدهای COM همیشه مستقیم cast نمی‌شود.</summary>
        static double[] AsDoubles(object v)
        {
            if (v == null) return null;
            var d = v as double[];
            if (d != null) return d;

            var a = v as System.Array;
            if (a == null) return null;

            var r = new double[a.Length];
            for (int i = 0; i < a.Length; i++) r[i] = Convert.ToDouble(a.GetValue(i));
            return r;
        }

        /// <summary>رأس‌ها، بلج‌ها، طول و نقطهٔ میانی یک پلی‌لاین.</summary>
        public PlInfo ReadPolyline(string handle)
        {
            try
            {
                dynamic e = Doc.HandleToObject(handle);
                var info = new PlInfo
                {
                    Handle = handle,
                    ObjectName = (string)e.ObjectName,
                    Layer = (string)e.Layer
                };

                try { info.Closed = (bool)e.Closed; } catch { }
                try { info.Length = (double)e.Length; } catch { }

                double[] c = AsDoubles(e.Coordinates);
                // LWPOLYLINE جفت x,y می‌دهد؛ POLYLINE سه‌تایی x,y,z
                int step = string.Equals(info.ObjectName, "AcDbPolyline", StringComparison.OrdinalIgnoreCase) ? 2 : 3;
                if (c != null)
                    for (int i = 0; i + step - 1 < c.Length; i += step)
                        info.Points.Add(new Pt2(c[i], c[i + 1]));

                for (int i = 0; i < info.Points.Count; i++)
                {
                    double b = 0;
                    try { b = (double)e.GetBulge(i); } catch { }
                    info.Bulges.Add(b);
                }

                if (info.Points.Count == 0) return null;

                info.Mid = MidpointByLength(info.Points, info.Bulges, info.Closed);

                return info;
            }
            catch (Exception ex)
            {
                Log.Write("ReadPolyline(" + handle + ") failed: " + ex.Message);
                return null;
            }
        }

        /// <summary>نقطهٔ وسط بر اساس نصف طول بازشده — جایگزین GetPointAtDist.</summary>
        static Vec3 MidpointByLength(List<Pt2> pts, List<double> bulges, bool closed)
        {
            var p = new List<Pt2>(pts);
            var b = new List<double>(bulges ?? new List<double>());
            while (b.Count < p.Count) b.Add(0);
            if (closed && p.Count > 1) { p.Add(p[0]); b.Add(0); }

            var lens = new List<double>();
            double total = 0;
            for (int i = 0; i < p.Count - 1; i++)
            {
                double chord = p[i].DistanceTo(p[i + 1]);
                double bulge = b[i];
                double seg = chord;
                if (Math.Abs(bulge) > 1e-9 && chord > 1e-9)
                {
                    double theta = 4.0 * Math.Atan(Math.Abs(bulge));
                    double r = chord / (2.0 * Math.Sin(theta / 2.0));
                    seg = Math.Abs(r * theta);
                }
                lens.Add(seg);
                total += seg;
            }

            double half = total / 2.0, acc = 0;
            for (int i = 0; i < lens.Count; i++)
            {
                if (acc + lens[i] >= half)
                {
                    double t = lens[i] <= 1e-9 ? 0 : (half - acc) / lens[i];
                    double dx = p[i + 1].X - p[i].X, dy = p[i + 1].Y - p[i].Y;
                    double bulge = b[i];
                    if (Math.Abs(bulge) <= 1e-9 || lens[i] <= 1e-9)
                        return new Vec3(p[i].X + dx * t, p[i].Y + dy * t, 0);

                    // Rotate the start radius by the signed fraction of the included angle.
                    double offset = (1 - bulge * bulge) / (4 * bulge);
                    double rx = -dx / 2 + dy * offset, ry = -dy / 2 - dx * offset;
                    double angle = 4 * Math.Atan(bulge) * t;
                    double sin = Math.Sin(angle), cosMinusOne = Math.Cos(angle) - 1;
                    return new Vec3(p[i].X + rx * cosMinusOne - ry * sin,
                                    p[i].Y + rx * sin + ry * cosMinusOne, 0);
                }
                acc += lens[i];
            }

            return new Vec3(p[0].X, p[0].Y, 0);
        }

        /// <summary>بلوک را به موجودیت‌های سازنده‌اش باز می‌کند و بلوک اصلی را حذف می‌کند. تعداد اجزای ساخته‌شده یا -۱.</summary>
        public int ExplodeBlock(string handle)
        {
            try
            {
                dynamic br = Doc.HandleToObject(handle);
                if ((string)br.ObjectName != "AcDbBlockReference") return -1;

                var arr = (System.Array)br.Explode();
                int n = arr == null ? 0 : arr.Length;

                try { br.Delete(); }
                catch (Exception ex) { Log.Write("ExplodeBlock delete(" + handle + "): " + ex.Message); }

                return n;
            }
            catch (Exception ex)
            {
                Log.Write("ExplodeBlock(" + handle + ") failed: " + ex.Message);
                return -1;
            }
        }
    }
}
