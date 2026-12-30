using System;
using System.Collections.Generic;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using AttributeMakerApp.Ac;
using AttributeMakerApp.Core;

namespace AttributeMakerApp.UI
{
    public class MainForm : Form
    {
        readonly Acad _acad = new Acad();
        public string OfficeTheme { get; set; }
        AmSettings _settings;

        public AmSettings Settings { get { return _settings; } }
        public bool AcadConnected { get { return _acad.Connected; } }
        public string LastMessage { get; private set; }

        Panel _pageHost;
        readonly List<Control> _pages = new List<Control>();
        readonly List<Theme.Nav> _navs = new List<Theme.Nav>();
        Label _pageTitle, _pageSub;
        Label _statConn, _statUnit, _statScale, _statModel;

        public MainForm() : this(AmSettings.Load()) { }

        internal MainForm(AmSettings settings)
        {
            _settings = settings;

            AutoScaleDimensions = new SizeF(96F, 96F);
            AutoScaleMode = AutoScaleMode.Dpi;
            FormBorderStyle = FormBorderStyle.None;
            StartPosition = FormStartPosition.CenterScreen;
            ClientSize = new Size(1040, 700);
            BackColor = Theme.Bg;
            Font = Theme.F(9f);
            RightToLeft = RightToLeft.Yes;
            Text = "Attribute Maker";
            DoubleBuffered = true;
            MinimumSize = new Size(900, 620);

            BuildUi();
            ShowPage(0);
            RefreshStats();

            Shown += (s, e) => { TryConnect(false); RefreshStats(); };
            FormClosing += (s, e) => { try { _settings.Save(); } catch (Exception ex) { Log.Write(ex.Message); } };
        }

        // ------------------------------------------------ window dragging

        const int WM_NCLBUTTONDOWN = 0xA1;
        const int HTCAPTION = 0x2;

        [DllImport("user32.dll")]
        static extern bool ReleaseCapture();

        [DllImport("user32.dll")]
        static extern IntPtr SendMessage(IntPtr hWnd, int msg, int wParam, int lParam);

        void BeginWindowDrag()
        {
            if (WindowState == FormWindowState.Maximized) return;
            ReleaseCapture();
            SendMessage(Handle, WM_NCLBUTTONDOWN, HTCAPTION, 0);
        }

        void HookDrag(Control c)
        {
            c.MouseDown += (s, e) => { if (e.Button == MouseButtons.Left) BeginWindowDrag(); };
        }

        // ------------------------------------------------------------ layout

        void BuildUi()
        {
            var content = new Panel { Dock = DockStyle.Fill, BackColor = Theme.Bg };
            content.Controls.Add(BuildPageHost());
            content.Controls.Add(BuildTopBar());

            Controls.Add(content);
            Controls.Add(BuildSidebar());
            Controls.Add(BuildWindowStrip());
        }

        Control BuildSidebar()
        {
            var side = new Panel { Dock = DockStyle.Right, Width = 244, BackColor = Theme.Panel2 };
            side.Paint += (s, e) =>
            {
                using (var p = new Pen(Theme.Line))
                    e.Graphics.DrawLine(p, 0, 0, 0, side.Height);
            };

            var brand = new Panel { Dock = DockStyle.Top, Height = 96, BackColor = Theme.Panel2 };
            HookDrag(brand);
            var mark = new Theme.BrandMark { Size = new Size(44, 44), Location = new Point(196, 24) };
            HookDrag(mark);
            var t1 = new Label
            {
                Text = "ATTRIBUTE MAKER",
                ForeColor = Theme.Txt,
                Font = Theme.F(10.5f, FontStyle.Bold),
                AutoSize = false,
                Height = 22,
                Width = 176,
                Location = new Point(12, 30),
                TextAlign = ContentAlignment.MiddleRight,
                BackColor = Color.Transparent
            };
            var t2 = new Label
            {
                Text = "نسخهٔ ۲ — اتوکد",
                ForeColor = Theme.Dim,
                Font = Theme.F(8f),
                AutoSize = false,
                Height = 18,
                Width = 176,
                Location = new Point(12, 52),
                TextAlign = ContentAlignment.MiddleRight,
                BackColor = Color.Transparent
            };
            brand.Controls.Add(t2);
            brand.Controls.Add(t1);
            brand.Controls.Add(mark);

            var navHost = new Panel { Dock = DockStyle.Top, Height = 200, BackColor = Theme.Panel2, Padding = new Padding(0, 6, 0, 0) };
            string[] titles = { "میلگردها", "تنظیمات", "ابزار نقشه", "خروجی" };
            string[] kinds = { "bar", "gear", "swap", "list" };
            for (int i = titles.Length - 1; i >= 0; i--)
            {
                int idx = i;
                var nav = new Theme.Nav
                {
                    Text = titles[i],
                    Kind = kinds[i],
                    Dock = DockStyle.Top,
                    Height = 46
                };
                nav.Click += (s, e) => ShowPage(idx);
                _navs.Insert(0, nav);
                navHost.Controls.Add(nav);
            }

            var status = new Panel { Dock = DockStyle.Bottom, Height = 186, BackColor = Theme.Panel2, Padding = new Padding(14, 8, 14, 14) };
            status.Paint += (s, e) =>
            {
                using (var p = new Pen(Theme.Line))
                    e.Graphics.DrawLine(p, 14, 6, status.Width - 14, 6);
            };

            _statConn = StatusRow(status, "اتصال به اتوکد", "—", 20);
            _statUnit = StatusRow(status, "واحد نقشه", "—", 60);
            _statScale = StatusRow(status, "مقیاس برچسب", "—", 100);
            _statModel = StatusRow(status, "مدل اتریبیوت", "—", 140);

            var close = new Theme.Btn { Text = "خروج", Dock = DockStyle.Bottom, Height = 38, Danger = true, Radius = 10 };
            close.Click += (s, e) => Close();

            side.Controls.Add(navHost);
            side.Controls.Add(brand);
            side.Controls.Add(status);
            side.Controls.Add(close);
            return side;
        }

        Control BuildWindowStrip()
        {
            var win = new Panel { Dock = DockStyle.Top, Height = 34, BackColor = Theme.Panel2 };
            var x = new Theme.Btn
            {
                Text = "✕", Dock = DockStyle.Right, Width = 46, Radius = 0,
                Font = Theme.F(10f), ForeColor = Theme.Muted
            };
            x.Click += (s, e) => Close();
            var min = new Theme.Btn
            {
                Text = "—", Dock = DockStyle.Right, Width = 46, Radius = 0,
                Font = Theme.F(10f, FontStyle.Bold), ForeColor = Theme.Muted
            };
            min.Click += (s, e) => WindowState = FormWindowState.Minimized;
            win.Controls.Add(x);
            win.Controls.Add(min);
            win.BringToFront();
            return win;
        }

        Label StatusRow(Panel host, string caption, string value, int top)
        {
            var cap = new Label
            {
                Text = caption,
                ForeColor = Theme.Dim,
                Font = Theme.F(7.8f),
                AutoSize = false,
                Height = 16,
                Width = host.Width - 28,
                Location = new Point(14, top),
                TextAlign = ContentAlignment.MiddleRight,
                Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right,
                BackColor = Color.Transparent
            };
            var val = new Label
            {
                Text = value,
                ForeColor = Theme.Txt,
                Font = Theme.F(9f, FontStyle.Bold),
                AutoSize = false,
                Height = 18,
                Width = host.Width - 28,
                Location = new Point(14, top + 15),
                TextAlign = ContentAlignment.MiddleRight,
                Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right,
                BackColor = Color.Transparent
            };
            host.Controls.Add(val);
            host.Controls.Add(cap);
            return val;
        }

        Control BuildTopBar()
        {
            var bar = new Panel { Dock = DockStyle.Top, Height = 96, BackColor = Theme.Bg, Padding = new Padding(26, 18, 26, 10) };
            bar.Paint += (s, e) =>
            {
                using (var p = new Pen(Theme.Line))
                    e.Graphics.DrawLine(p, 0, bar.Height - 1, bar.Width, bar.Height - 1);
            };
            HookDrag(bar);

            _pageTitle = new Label
            {
                Text = "میلگردها",
                ForeColor = Theme.Txt,
                Font = Theme.F(15f, FontStyle.Bold),
                AutoSize = false,
                Height = 32,
                Dock = DockStyle.Top,
                TextAlign = ContentAlignment.MiddleLeft,
                BackColor = Color.Transparent
            };
            _pageSub = new Label
            {
                Text = "",
                ForeColor = Theme.Muted,
                Font = Theme.F(8.8f),
                AutoSize = false,
                Height = 22,
                Dock = DockStyle.Top,
                TextAlign = ContentAlignment.MiddleLeft,
                BackColor = Color.Transparent
            };
            HookDrag(_pageTitle);
            HookDrag(_pageSub);

            bar.Controls.Add(_pageSub);
            bar.Controls.Add(_pageTitle);
            return bar;
        }

        Control BuildPageHost()
        {
            _pageHost = new Panel { Dock = DockStyle.Fill, BackColor = Theme.Bg, Padding = new Padding(22, 16, 22, 16), AutoScroll = true };
            _pages.Add(PageRebar());
            _pages.Add(PageSettings());
            _pages.Add(PageTools());
            _pages.Add(PageOutput());
            foreach (var p in _pages) { p.Visible = false; _pageHost.Controls.Add(p); }
            return _pageHost;
        }

        Control Page(string title, string sub, params Control[] cards)
        {
            var page = new Panel { Dock = DockStyle.Fill, BackColor = Theme.Bg, Visible = false, AutoScroll = true };
            page.Tag = new[] { title, sub };

            var grid = new TableLayoutPanel
            {
                Dock = DockStyle.Top,
                ColumnCount = 2,
                AutoSize = true,
                AutoSizeMode = AutoSizeMode.GrowAndShrink,
                BackColor = Theme.Bg
            };
            grid.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50));
            grid.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50));

            int rows = (cards.Length + 1) / 2;
            for (int i = 0; i < rows; i++) grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 132));

            for (int i = 0; i < cards.Length; i++)
            {
                var host = new Panel { Dock = DockStyle.Fill, BackColor = Theme.Bg, Margin = new Padding(6) };
                cards[i].Dock = DockStyle.Fill;
                host.Controls.Add(cards[i]);
                grid.Controls.Add(host, i % 2, i / 2);
            }

            page.Controls.Add(grid);
            return page;
        }

        Theme.ActionCard Card(string title, string sub, string kind, Action action, bool danger = false)
        {
            var c = new Theme.ActionCard { Title = title, Sub = sub, Kind = kind, Danger = danger };
            c.Click += (s, e) => { try { action(); } catch (Exception ex) { Info("خطا: " + ex.Message); } };
            return c;
        }

        Control PageRebar()
        {
            return Page("میلگردها", "برچسب میلگرد را از متن‌های انتخاب‌شده یا کل نقشه بساز",
                Card("میلگردهای طولی", "خواندن متن، ساخت برچسب و درج در نقشه", "bar", () => MakeLabels(true)),
                Card("دوبخشی و سنجاقی", "خاموت، سنجاقی و بست با محاسبهٔ مقطع", "stirrup", Stirrups),
                Card("ایجاد کردن میلگردها", "همان مسیر طولی با تنظیمات فعلی", "plus", () => MakeLabels(false)),
                Card("تبدیل به یک سر خم", "برچسب‌های انتخاب‌شده را یک‌سرخم کن", "hook", ConvertToOneEnd));
        }

        Control PageSettings()
        {
            return Page("تنظیمات", "همهٔ تنظیمات در یک پوستهٔ مرتب و یکپارچه",
                Card("میلگرد طولی", "واحد و نمادها", "gear", () => OpenSettings(0)),
                Card("دورگیر و سنجاقی", "کاور، محدوده و کد شکل عرضی", "circle", () => OpenSettings(1)),
                Card("تنظیمات خم", "جدول خم ۹۰، ۱۳۵ و ۱۸۰ برای هر سایز", "hook", () => OpenSettings(2)),
                Card("تنظیمات برچسب", "مقیاس، ارتفاع و محل قرارگیری", "tag", () => OpenSettings(3)),
                Card("اتریبیوت ها", "انتخاب مدل اتریبیوت برای درج", "bubble", () => OpenSettings(4)));
        }

        Control PageTools()
        {
            return Page("ابزار نقشه", "تبدیل و پاک‌سازی موجودیت‌های اتوکد",
                Card("حذف", "پاک‌کردن موجودیت‌های انتخاب‌شده", "trash", Delete, true),
                Card("تبدیل PL به میلگرد", "پلی‌لاین را به میلگرد تبدیل کن", "swap", PlToRebar),
                Card("تبدیل PL به خاموت", "پلی‌لاین را به خاموت تبدیل کن", "swap", PlToStirrup),
                Card("Mtext به Text", "تبدیل متن چندخطی به ساده", "text", MTextToText));
        }

        Control PageOutput()
        {
            return Page("خروجی", "لیستوفر و فایل اکسل",
                Card("لیستوفرگیری", "جمع‌بندی وزن و تعداد برچسب‌ها", "list", ShowListofer),
                Card("خروجی اکسل", "ساخت فایل اکسل از لیستوفر", "grid", Excel));
        }

        void ShowPage(int index)
        {
            for (int i = 0; i < _pages.Count; i++) _pages[i].Visible = (i == index);
            for (int i = 0; i < _navs.Count; i++) { _navs[i].Active = (i == index); _navs[i].Invalidate(); }

            var tag = _pages[index].Tag as string[];
            if (tag != null && _pageTitle != null)
            {
                _pageTitle.Text = tag[0];
                _pageSub.Text = tag[1];
            }
        }

        void RefreshStats()
        {
            try
            {
                if (_statConn != null)
                {
                    _statConn.Text = _acad.Connected ? "متصل" : "قطع";
                    _statConn.ForeColor = _acad.Connected ? Theme.Green : Theme.Red;
                }
                if (_statUnit != null) _statUnit.Text = (_settings.LongBar.Unit ?? "m");
                if (_statScale != null) _statScale.Text = _settings.Label.ScaleText;
                if (_statModel != null)
                {
                    _statModel.Text = string.IsNullOrWhiteSpace(_settings.AttributeBlock) ? "buble" : _settings.AttributeBlock;
                    _statModel.ForeColor = Theme.Accent;
                }
            }
            catch { }
        }

        /// <summary>ارتفاع متن برچسب: یا از مقیاس انتخابی، یا همان ارتفاع متن نقشه.</summary>
        double LabelHeight(double sourceHeight)
        {
            if (_settings.Label.AutoSize) return Math.Max(sourceHeight, 0.0001);
            return Math.Max(_settings.Label.DrawingHeight(_settings.LongBar.Unit), 0.0001);
        }

        void Info(string msg)
        {
            LastMessage = msg;
        }

        /// <summary>پل ارتباطی UI وب با همان موتور قبلی؛ هیچ منطق تکراری ساخته نمیشود.</summary>
        /// <summary>شروع/پایان انتظار انتخاب در اتوکد.</summary>
        internal Action<IntPtr> RequestDrawingFocus { set { _acad.RequestDrawingFocus=value; } }
        internal bool StopPending => _acad.StopPending;
        internal void FocusDrawing() { _acad.FocusAcad(); }

        public event Action<bool> PickStateChanged
        {
            add { _acad.PickStateChanged += value; }
            remove { _acad.PickStateChanged -= value; }
        }

        /// <summary>لغو انتخاب در حال انتظار (دکمهٔ لغو در نوار انتظار).</summary>
        public void CancelCurrent()
        {
            try
            {
                _acad.CancelRequested = true;
                Log.Write("cancel requested from UI");
            }
            catch { }
        }

        public string ConnectAcad(bool startIfMissing)
        {
            LastMessage = null;
            TryConnect(startIfMissing);
            RefreshStats();
            return LastMessage ?? (AcadConnected ? "متصل" : "قطع");
        }

        int InsertPlans(List<LabelPlan> plans, string role, out int failed)
        {
            int made = 0;
            failed = 0;
            _acad.SetPlacementBatch(plans.Count > 2);
            try
            {
                foreach (var plan in plans)
                {
                    if (_acad.StopLabelCreation()) break;
                    plan.Data.ScanDrawingNearPlacement = true;
                    if (CreateLabelSmart(plan.Data, role)) made++;
                    else { failed++; _insertErrors.Add((plan.Callout?.Source?.Handle??"")+" — "+_acad.LastError); }
                    CreatedCount=made;
                    if (_acad.UnsafePartialLabel) break;
                }
                return made;
            }
            finally { _acad.SetPlacementBatch(false); }
        }

        /// <summary>
        /// برچسب را با مدل انتخاب‌شده می‌سازد. مدل از انبار داخلی برنامه می‌آید،
        /// پس هیچ فایل اتوکد بیرونی لازم نیست؛ اگر مدل نباشد بلوک پیش‌فرض درج می‌شود.
        /// </summary>
        bool CreateLabelSmart(LabelData d)
        {
            return CreateLabelSmart(d, "main");
        }

        /// <summary>
        /// همان ساخت برچسب، ولی مدل از بخش فعال و نقش خواسته‌شده انتخاب می‌شود.
        /// نقش‌ها: main = میلگرد اصلی، cross = میلگرد عرضی، geom = ساخت از هندسه.
        /// </summary>
        bool CreateLabelSmart(LabelData d, string role)
        {
            d.AlignInRow = _settings.Label.AlignInRow || role == "cross";
            string id = _settings.ModelFor(_settings.ActiveSection, role);
            if (string.IsNullOrWhiteSpace(id) || string.Equals(id, "buble", StringComparison.OrdinalIgnoreCase))
                return _acad.CreateLabel(d, "buble", null);
            var model = AttributeLibrary.Find(id);
            if (model == null) { _acad.LastError = "مدل انتخاب‌شده در فهرست نیست."; return false; }

            string tpl = AttributeLibrary.TemplateFor(model.Id);
            if (string.IsNullOrEmpty(tpl))
            {
                _acad.LastError = "فایل مدل انتخاب‌شده در دسترس نیست.";
                return false;
            }
            return _acad.CreateLabel(d, model.Id, tpl);
        }

        /// <summary>انتخاب یک بلاک در اتوکد و خواندن مشخصاتش برای ساخت مدل تازه.</summary>
        public Acad.BlockModelInfo PickModelFromCad(out string error)
        {
            error = null;
            LastMessage = null;
            if (!_acad.Connected && !_acad.Connect(true))
            {
                error = "اتصال به اتوکد برقرار نشد. اتوکد را باز کن و دوباره امتحان کن.";
                return null;
            }
            try
            {
                var info = _acad.PickAttributeModel(out error);
                RefreshStats();
                return info;
            }
            catch (Exception ex)
            {
                Log.Write("PickModelFromCad: " + ex);
                error = "خطا در خواندن بلاک: " + ex.Message;
                return null;
            }
        }

        public bool ExportModelBlock(string name, string target, out string error)
        {
            error = null;
            if (_acad.ExportBlockTo(name, target)) return true;
            error = _acad.LastError;
            return false;
        }

        /* ---------- ساخت اتریبیوت از خط و پلی‌لاین ---------- */

        bool _creatingLabels;
        public int CreatedCount { get; private set; }
        public bool IncompleteLabels { get; private set; }
        public bool Picking { get { return _acad.Picking; } }
        public bool SelectionCancelled { get { return _acad.CancelRequested; } }
        public void ResetCancellation() { if (!_acad.Picking) _acad.CancelRequested = false; }
        string _geomDrawing;
        readonly List<string> _geomHandles = new List<string>();
        readonly List<double> _geomLengths = new List<double>();
        readonly List<double[]> _geomBoxes = new List<double[]>();
        readonly List<Vec3> _geomMids = new List<Vec3>();

        /// <summary>خط/پلی‌لاین را می‌گیرد و اطلاعات لازم برای فرم جزئیات را برمی‌گرداند.</summary>
        public object PickGeometryForAttribute(out string error)
        {
            error = null;
            _geomHandles.Clear(); _geomLengths.Clear(); _geomBoxes.Clear(); _geomMids.Clear();

            if (!_acad.Connected && !_acad.Connect(true))
            {
                error = "اتصال به اتوکد برقرار نشد.";
                return null;
            }

            _geomDrawing = (string)_acad.Doc.FullName;
            _acad.FocusAcad();
            var handles = _acad.PickHandles("LINE,LWPOLYLINE,POLYLINE", "AcDbLine,AcDbPolyline,AcDb2dPolyline", true);
            if (handles.Count == 0)
            {
                error = _acad.LastError == "لغو شد" ? "لغو شد" : "خط یا پلی‌لاینی انتخاب نشد.";
                return null;
            }

            foreach (var h in handles)
            {
                var g = _acad.GeometryInfo(h);
                if (g == null || g.Length <= 0) continue;
                _geomHandles.Add(h);
                _geomLengths.Add(g.Length * _settings.Pl.MeasurementFactor);
                _geomBoxes.Add(new[] { g.MinX, g.MinY, g.MaxX, g.MaxY });
                _geomMids.Add(g.Mid);
            }

            if (_geomHandles.Count == 0)
            {
                error = "طول هندسهٔ انتخاب‌شده صفر است.";
                return null;
            }

            var model = AttributeLibrary.Find(_settings.ModelFor(_settings.ActiveSection, "geom"));
            var tags = new List<string>();
            if (model != null && model.Tags != null)
                foreach (var t in model.Tags) tags.Add(t.Tag);
            if (model == null) tags.Add("N");

            return new
            {
                count = _geomHandles.Count,
                lengths = _geomLengths,
                tags = tags,
                model = model != null ? model.Id : "buble",
                unit = _settings.LongBar.Unit,
                shape = _settings.Shapes.Stirrup
            };
        }

        /// <summary>با مقادیر فرم، برای هر هندسهٔ انتخاب‌شده یک برچسب می‌سازد.</summary>
        public string CreateGeometryLabels(Dictionary<string, string> values)
        {
            CreatedCount = 0;
            _acad.BeginLabelSequence();
            _acad.FocusAcad();
            if (_geomHandles.Count == 0 || _geomDrawing != (string)_acad.Doc.FullName)
                throw new InvalidOperationException("هندسه را دوباره در نقشهٔ فعال انتخاب کنید.");

            double h = _settings.Label.AutoSize ? 2.5 : _settings.Label.DrawingHeight(_settings.LongBar.Unit);

            Func<string, string, string> val = (k, def) =>
            {
                string v;
                return values != null && values.TryGetValue(k, out v) && !string.IsNullOrEmpty(v) ? v : def;
            };

            int made = 0;
            for (int i = 0; i < _geomHandles.Count; i++)
            {
                var box = _geomBoxes[i];
                var mid = _geomMids[i];
                double len = _geomLengths[i];

                var d = new LabelData
                {
                    Position = val("PO", "//"),
                    Diameter = val("DES1", ""),
                    Length = _settings.LongBar.GeometryLength(len),
                    Shape = val("DES3", ""),
                    Count = val("N1", val("N", "1")),
                    Partial = val("PN", "1"),
                    InsertPoint = new Vec3(mid.X, mid.Y, 0),
                    TextHeight = h,
                    Layer = "",
                    Placement = _settings.Label.Placement,
                    PlacementGapFactor = _settings.Label.PlacementGapFactor,
                    AvoidMinX = box[0] - h * 0.3,
                    AvoidMaxX = box[2] + h * 0.3,
                    AvoidMinY = box[1] - h * 0.3,
                    AvoidMaxY = box[3] + h * 0.3,
                    ScanDrawingNearPlacement = true,
                    Extra = new Dictionary<string, string>()
                };

                if (values != null)
                {
                    foreach (var kv in values)
                    {
                        string tag = (kv.Key ?? "").ToUpperInvariant();
                        if (tag == "PO" || tag == "DES1" || tag == "DES2" || tag == "DES3") continue;
                        d.Extra[tag] = kv.Value;
                    }
                }

                if (CreateLabelSmart(d, "geom")) made++;
                if (_acad.UnsafePartialLabel) break;
            }

            Log.Write("geom labels: " + made + " از " + _geomHandles.Count);
            if (made == 0) throw new InvalidOperationException("درج انجام نشد. " + _acad.LastError);
            CreatedCount = made;
            int failed = _geomHandles.Count - made;
            _geomHandles.Clear();
            return made + " اتریبیوت ثبت شد." + (failed > 0 ? " موارد ثبت‌نشده: " + failed + ". " + _acad.LastError : "");
        }

        /// <summary>یک متن را در اتوکد انتخاب می‌کند و مقدارش را برمی‌گرداند (برای پر کردن فیلدها).</summary>
        public string PickTextValue(out string error)
        {
            error = null;
            if (!_acad.Connected && !_acad.Connect(true))
            {
                error = "اتصال به اتوکد برقرار نشد.";
                return null;
            }

            var items = _acad.PickTexts("TEXT,MTEXT");
            if (items.Count == 0)
            {
                error = _acad.LastError == "لغو شد" ? "لغو شد" : "متنی انتخاب نشد.";
                return null;
            }

            string raw = (items[0].Raw ?? "").Trim();
            return raw;
        }

        /// <summary>ردیف‌های لیستوفر را برای نمایش در رابط می‌خواند.</summary>
        public List<string[]> ReadLabelRows(out string error)
        {
            error = null;
            if (!_acad.Connected && !_acad.Connect(true))
            {
                error = "اتصال به اتوکد برقرار نشد. اتوکد را باز کن.";
                return null;
            }
            try { return _acad.ReadLabels(); }
            catch (Exception ex)
            {
                error = "خواندن برچسب‌ها ناموفق بود: " + ex.Message;
                return null;
            }
        }

        readonly List<string> _insertErrors = new List<string>();
        public string RunWebAction(string action, string arg = null)
        {
            _insertErrors.Clear();
            IncompleteLabels = false;
            CreatedCount = 0;
            LastMessage = null;
            bool actionFailed = false;
            try
            {
                // هر دستوری که به اتوکد نیاز دارد، خودش وصل می‌شود
                if (_acad.CancelRequested) throw new OperationCanceledException();
                if (!_acad.Connected && !TryConnect(true)) return LastMessage ?? "اتصال برقرار نشد.";
                if (!_acad.CanStartCadOperation()) return _acad.LastError;

                _creatingLabels = action == "create" || action == "labels" || action == "labelsone" || action == "stirrups";

                if (_acad.CancelRequested) throw new OperationCanceledException();
                if (_creatingLabels) _acad.BeginLabelSequence();
                if (_creatingLabels) _acad.FocusAcad();
                switch ((action ?? "").ToLowerInvariant())
                {
                    case "labels":
                        if (string.IsNullOrWhiteSpace(arg)) MakeLabels(true);
                        else MakeLabelsForced(arg);
                        break;
                    case "stirrups": Stirrups(arg); break;
                    case "create": MakeLabels(false); break;
                    case "oneend": LabelsToOneEnd(); break;
                    case "twoend": LabelsToTwoEnd(); break;
                    case "labelsone": MakeLabelsOneEnd(arg); break;
                    case "delete": Delete(); break;
                    case "plrebar": PlToRebar(); break;
                    case "plstirrup": PlToStirrup(); break;
                    case "mtexttotext": MTextToText(); break;
                    case "listofer": ShowListofer(); break;
                    case "excel": Excel(); break;
                    case "rescale": RescaleSelectedLabels(); break;
                    default: LastMessage = "دستور ناشناخته: " + action; break;
                }
            }
            catch (OperationCanceledException)
            {
                LastMessage = CreatedCount > 0 ? "عملیات لغو شد؛ برچسب‌های ثبت‌شده حفظ شدند." : "عملیات لغو شد؛ برچسبی ساخته نشد.";
            }
            catch (Exception ex)
            {
                actionFailed = true;
                LastMessage = "خطا: " + ex.Message;
                Log.Write("web action " + action + ": " + ex);
            }
            _creatingLabels = false;

            if (actionFailed || _acad.CancelRequested) IncompleteLabels = true;
            if (_acad.CancelRequested)
            {
                if (!actionFailed) LastMessage = "عملیات متوقف شد. تعداد ثبت‌شده: " + CreatedCount + "\n" + LastMessage;
                _acad.CancelRequested = false;
            }

            RefreshStats();
            return LastMessage ?? "";
        }

        public void ReloadSettings()
        {
            _settings = AmSettings.Load();
            RefreshStats();
        }

        /* ---------- لایهٔ بخش‌ها ---------- */

        /// <summary>بخش فعال برنامه را عوض می‌کند (ستون، تیر، فونداسیون، دیوار…).</summary>
        public string SetSection(string section)
        {
            if (string.IsNullOrWhiteSpace(section)) return _settings.ActiveSection;

            var previous = _settings.ActiveSection;
            _settings.ActiveSection = section.Trim().ToLowerInvariant();
            try { _settings.Save(); }
            catch { _settings.ActiveSection = previous; throw; }
            RefreshStats();
            Log.Write("section: " + _settings.ActiveSection);
            return _settings.ActiveSection;
        }

        /// <summary>
        /// یک مدل اتریبیوت را به بخش و نقش مشخصی وصل یا از آن جدا می‌کند.
        /// کلید به شکل «بخش|نقش» است؛ با خالی‌شدن، همان بخش به مدل کلی برمی‌گردد.
        /// </summary>
        public string SetModelScope(string modelId, string key, bool on)
        {
            if (string.IsNullOrWhiteSpace(key)) return "کلید نامعتبر";

            if (_settings.SectionModels == null)
                _settings.SectionModels = new Dictionary<string, string>();

            var previousModels = new Dictionary<string,string>(_settings.SectionModels, _settings.SectionModels.Comparer);
            if (on)
            {
                _settings.SectionModels[key] = modelId ?? "";
            }
            else
            {
                string cur;
                if (_settings.SectionModels.TryGetValue(key, out cur) &&
                    string.Equals(cur, modelId ?? "", StringComparison.OrdinalIgnoreCase))
                    _settings.SectionModels.Remove(key);
            }

            try { _settings.Save(); }
            catch { _settings.SectionModels = previousModels; throw; }
            Log.Write("scope: " + key + " -> " + (on ? modelId : "(empty)"));
            return on ? "مدل به این بخش وصل شد" : "مدل از این بخش جدا شد";
        }

        bool TryConnect(bool startIfMissing)
        {
            if (_acad.Connected) return true;
            if (!_acad.Connect(startIfMissing))
            {
                Info(string.IsNullOrWhiteSpace(_acad.LastError) ? "اتصال برقرار نشد — اتوکد را باز کن" : _acad.LastError);
                return false;
            }
            Info("متصل به اتوکد ✓");
            return true;
        }

        bool RequireAcad()
        {
            // اتصال خودکار؛ بدون پرسش و بدون دکمهٔ جداگانه
            if (TryConnect(true)) return true;
            Info(string.IsNullOrWhiteSpace(_acad.LastError) ? "اتصال به اتوکد برقرار نشد" : _acad.LastError);
            return false;
        }

        /// <summary>
        /// دیگر پیام «select in Autocad» نشان داده نمی‌شود؛ نوار انتظارِ خود برنامه
        /// (با دکمهٔ لغو) همان کار را می‌کند.
        /// </summary>
        bool SelectInAcad()
        {
            _acad.FocusAcad();
            return true;
        }

        // ------------------------------------------------------------- commands

        void MakeLabels(bool longitudinal) { MakeLabelsCore(); }

        /// <summary>ساخت برچسب طولی با کد شکل اجباری (برای خم‌های دلخواه بخش «میلگرد اصلی»).</summary>
        void MakeLabelsForced(string shapeCode)
        {
            _forcedShape = string.IsNullOrWhiteSpace(shapeCode) ? null : shapeCode.Trim();
            try { MakeLabelsCore(); }
            finally { _forcedShape = null; }
        }

        string _forcedShape;

        static bool IsColumnCountNote(TextItem item)
        {
            return item != null && System.Text.RegularExpressions.Regex.IsMatch(
                TextParser.NormalizeDigits(item.Raw ?? ""), @"^\s*[nN]\s*[=:]\s*\d+\s*$");
        }

        static int ValidateColumnCountNotes(List<TextItem> notes)
        {
            int n;
            if (notes == null || notes.Count != 1 || !IsColumnCountNote(notes[0]) ||
                !TextParser.TryParseNEquals(notes[0].Raw, out n) || n <= 0)
                throw new InvalidOperationException("تعداد تیپ عضو پیدا نشد یا مبهم است؛ یک متن n= معتبر انتخاب کنید.");
            return n;
        }

        DialogResult ShowDuringAction(Form dialog)
        {
            if (_acad.CancelRequested) throw new OperationCanceledException();
            using (var stop=new System.Windows.Forms.Timer { Interval=75 })
            {
                stop.Tick+=(sender,args)=>{
                    if (_acad.CancelRequested && dialog.Visible) dialog.DialogResult=DialogResult.Cancel;
                };
                stop.Start();
                var result=dialog.ShowDialog();
                if (_acad.CancelRequested) throw new OperationCanceledException();
                return result;
            }
        }

        int ReadSpacingRange(BarCallout bar,string unit)
        {
            var match=System.Text.RegularExpressions.Regex.Match(bar.SpacingRaw,@"^([0-9]+(?:[.,][0-9]+)?)(mm|cm|m)?$");
            decimal spacing;
            if (!match.Success || !decimal.TryParse(match.Groups[1].Value.Replace(',','.'),System.Globalization.NumberStyles.AllowDecimalPoint,
                System.Globalization.CultureInfo.InvariantCulture,out spacing) || spacing<=0)
                throw new InvalidOperationException("فاصله باید عدد مثبت باشد.");
            if (match.Groups[2].Success) unit=match.Groups[2].Value;
            bool light=string.Equals(OfficeTheme ?? _settings.Theme,"light",StringComparison.OrdinalIgnoreCase);
            using(var f=new Form {Text="محدودهٔ اجرای فاصله",TopMost=true,StartPosition=FormStartPosition.CenterScreen,
                FormBorderStyle=FormBorderStyle.FixedDialog,ClientSize=new Size(490,242),MaximizeBox=false,MinimizeBox=false,
                RightToLeft=RightToLeft.Yes,Font=Theme.F(10f),BackColor=light?Color.White:Color.FromArgb(29,32,37),
                ForeColor=light?Color.Black:Color.White})
            {
                var title=new Label {Left=12,Top=8,Width=466,Height=76,TextAlign=ContentAlignment.MiddleCenter,
                    Text=bar.Raw+"\nطول محدوده برای فاصلهٔ "+spacing+" بر حسب "+unit+" چقدر است؟"};
                var input=new TextBox {Left=85,Width=320,Top=90,RightToLeft=RightToLeft.No,TextAlign=HorizontalAlignment.Center};
                var result=new Label {Left=10,Width=470,Top=127,Height=40,TextAlign=ContentAlignment.MiddleCenter};
                var ok=new Button {Text="تأیید",Left=250,Width=150,Top=184,Height=40,FlatStyle=FlatStyle.Flat,Enabled=false,DialogResult=DialogResult.OK};
                var cancel=new Button {Text="لغو",Left=90,Width=150,Top=184,Height=40,FlatStyle=FlatStyle.Flat,DialogResult=DialogResult.Cancel};
                int value=0;
                input.TextChanged+=(sender,args)=>{
                    value=0;
                    decimal range;
                    if(decimal.TryParse(TextParser.NormalizeDigits(input.Text.Trim()).Replace('٫','.').Replace(',','.'),
                        System.Globalization.NumberStyles.AllowDecimalPoint,System.Globalization.CultureInfo.InvariantCulture,out range) && range>0)
                        try {value=_settings.SpacingCount(range,spacing);} catch(OverflowException) {}
                    ok.Enabled=value>0;
                    result.Text=value>0 ? "تعداد میلگرد در محدوده  "+value : "محدوده باید به تعداد مثبت و معتبر برسد.";
                };
                f.Controls.AddRange(new Control[]{title,input,result,ok,cancel});
                f.AcceptButton=ok; f.CancelButton=cancel;
                if(ShowDuringAction(f)!=DialogResult.OK || value<=0) throw new OperationCanceledException();
                return value;
            }
        }

        int ReadPositiveCount(bool transverse, string detail = "")
        {
            bool light = string.Equals(OfficeTheme ?? _settings.Theme,"light",StringComparison.OrdinalIgnoreCase);
            Color back = light ? Color.FromArgb(250,250,251) : Color.FromArgb(29,32,37);
            Color fore = light ? Color.FromArgb(31,37,45) : Color.FromArgb(235,238,244);
            string title = transverse ? "تعداد میلگرد عرضی در این محدوده (N2)" : "تعداد تیپ عضو (N1)";
            using (var f = new Form { Text=title, TopMost=true, ShowInTaskbar=false, ClientSize=new Size(550,264),
                AutoScaleMode=AutoScaleMode.Dpi, FormBorderStyle=FormBorderStyle.FixedDialog,
                MaximizeBox=false, MinimizeBox=false, RightToLeft=RightToLeft.Yes, RightToLeftLayout=true,
                StartPosition=FormStartPosition.CenterScreen, Font=Theme.F(9f), BackColor=back, ForeColor=fore })
            {
                var hint = new Label { Left=16, Top=10, Width=518, Height=82, TextAlign=ContentAlignment.MiddleCenter,
                    Text=title+" مشخص نیست. یک متن تعداد مستقل را از نقشه بخوانید یا عدد صحیح مثبت وارد کنید.\n"+detail };
                var caption = new Label { Text="وارد کردن دستی", Top=102, Left=33, Width=170, Height=37,
                    TextAlign=ContentAlignment.MiddleCenter };
                var input = new TextBox { Left=209,Top=106,Width=299,MaxLength=15,RightToLeft=RightToLeft.No,
                    TextAlign=HorizontalAlignment.Center,ForeColor=fore,BackColor=light?Color.White:Color.FromArgb(44,48,56), Font=Theme.F(11f) };
                var error = new Label { Left=20,Width=510,Height=38,Top=145,TextAlign=ContentAlignment.MiddleCenter,
                    ForeColor=light?Color.Firebrick:Color.LightSalmon };
                Button ButtonFor(string name,int left,DialogResult result)
                {
                    var button = new Button { Text=name,Left=left,Width=156,Height=42,Top=197,FlatStyle=FlatStyle.Flat,
                        BackColor=back,ForeColor=fore,DialogResult=result,Cursor=Cursors.Hand };
                    button.FlatAppearance.BorderColor=light?Color.Silver:Color.FromArgb(86,92,105);
                    return button;
                }
                var save=ButtonFor("تأیید تعداد",22,DialogResult.None);
                save.BackColor=Color.FromArgb(70,78,166); save.ForeColor=Color.White;
                var pick=ButtonFor("خواندن از نقشه",193,DialogResult.Yes);
                var cancel=ButtonFor("انصراف",364,DialogResult.Cancel);
                int? manual=null;
                save.Click+=(s,e)=>{
                    manual=CrossReading.Positive(input.Text);
                    if (!manual.HasValue) {error.Text="فقط عدد صحیح مثبت مجاز است.";input.Focus();input.SelectAll();return;}
                    f.DialogResult=DialogResult.OK;
                };
                f.Controls.AddRange(new Control[] { hint,caption,input,error,save,pick,cancel });
                f.AcceptButton=save;f.CancelButton=cancel;f.Shown+=(s,e)=>input.Focus();
                while (true)
                {
                    var result=ShowDuringAction(f);
                    if (result==DialogResult.OK && manual.HasValue) return manual.Value;
                    if (result!=DialogResult.Yes) throw new OperationCanceledException();
                    _acad.FocusAcad();
                    var notes=_acad.PickTexts();
                    if (_acad.CancelRequested) throw new OperationCanceledException();
                    int? selected=notes.Count==1?CrossReading.Standalone(notes[0].Raw):null;
                    if (!selected.HasValue && notes.Count==1) selected=CrossReading.Positive(notes[0].Raw);
                    if (selected.HasValue) return selected.Value;
                    error.Text="یک متن مستقل مانند n=10 انتخاب کنید.";
                }
            }
        }


        DialogResult ConfirmMemberCountSelection()
        {
            bool light = string.Equals(OfficeTheme ?? _settings.Theme, "light", StringComparison.OrdinalIgnoreCase);
            using (var form = new Form { Text = "تعداد تیپ عضو", ClientSize = new Size(520, 150),
                StartPosition = FormStartPosition.CenterScreen, FormBorderStyle = FormBorderStyle.FixedDialog,
                TopMost = true, MaximizeBox = false, MinimizeBox = false, RightToLeft = RightToLeft.Yes, RightToLeftLayout = true,
                BackColor = light ? Color.FromArgb(250,250,251) : Color.FromArgb(29,32,37),
                ForeColor = light ? Color.FromArgb(32,38,45) : Color.FromArgb(235,238,244), Font = Theme.F(9f) })
            {
                var text = new Label { Dock = DockStyle.Top, Height = 83, TextAlign = ContentAlignment.MiddleCenter,
                    Padding = new Padding(12), Text = "تعداد تیپ عضو پیدا نشد. متن n= را انتخاب کنید یا برای صرف‌نظر کردن مقدار ۱ را بپذیرید." };
                var select = new Button { Text = "انتخاب در نقشه", Left = 340, Top = 95, Width = 155, Height = 38, DialogResult = DialogResult.OK };
                var skip = new Button { Text = "صرف‌نظر؛ تعداد ۱", Left = 175, Top = 95, Width = 155, Height = 38, DialogResult = DialogResult.Ignore };
                var cancel = new Button { Text = "انصراف", Left = 25, Top = 95, Width = 140, Height = 38, DialogResult = DialogResult.Cancel };
                foreach (var b in new[] { select, skip, cancel }) { b.FlatStyle = FlatStyle.Flat; b.ForeColor = form.ForeColor; b.Cursor = Cursors.Hand; }
                form.Controls.Add(text); form.Controls.Add(select); form.Controls.Add(skip); form.Controls.Add(cancel);
                form.AcceptButton = select; form.CancelButton = cancel;
                return ShowDuringAction(form);
            }
        }

        static bool SupportsMemberTypeCount(string section, bool transverse)
        {
            section = section ?? "";
            return string.Equals(section, "column", StringComparison.OrdinalIgnoreCase) ||
                (transverse && (string.Equals(section, "beam", StringComparison.OrdinalIgnoreCase) ||
                    string.Equals(section, "shearwall", StringComparison.OrdinalIgnoreCase) ||
                    string.Equals(section, "retaining", StringComparison.OrdinalIgnoreCase)));
        }

        int? ReadMemberTypeCount(List<TextItem> items, bool transverse)
        {
            if (!SupportsMemberTypeCount(_settings.ActiveSection, transverse)) return null;
            var notes = items.FindAll(IsColumnCountNote);
            if (notes.Count == 0)
            {
                var choice = ConfirmMemberCountSelection();
                if (choice == DialogResult.Ignore) return 1;
                if (choice != DialogResult.OK) throw new OperationCanceledException();
                _acad.FocusAcad();
                notes = _acad.PickTexts().FindAll(IsColumnCountNote);
                if (_acad.CancelRequested) throw new OperationCanceledException();
            }
            int n = ValidateColumnCountNotes(notes);
            items.RemoveAll(IsColumnCountNote);
            return n;
        }

        /// <summary>همان ساخت میلگرد طولی، ولی کد شکلِ یک سر خم نوشته می‌شود.</summary>
        void MakeLabelsOneEnd(string code)
        {
            if (string.IsNullOrWhiteSpace(code)) code = _settings.Shapes.OneEnd;
            MakeLabelsForced(string.IsNullOrWhiteSpace(code) ? "TL" : code);
        }

        /// <summary>متن‌های ورودی: یا انتخاب کاربر، یا کل نقشه (بسته به تنظیمات).</summary>
        List<TextItem> PickWorkTexts()
        {
            Log.Write("pickwork: whole=" + _settings.LongBar.WholeDrawing);
            if (_settings.LongBar.WholeDrawing)
            {
                Info("در حال خواندن کل نقشه…");
                Application.DoEvents();
                return _acad.AllTextsDeep();
            }
            SelectInAcad();
            return _acad.PickTexts();
        }

        void MakeLabelsCore()
        {
            if (!RequireAcad()) return;
            var items = PickWorkTexts();
            if (items.Count == 0) { Info(string.IsNullOrWhiteSpace(_acad.LastError) ? "متنی خوانده نشد." : _acad.LastError); return; }

            Log.Write("labels: picked " + items.Count + " texts");

            int? columnTypeCount = ReadMemberTypeCount(items, false);

            string lengthInputUnit = ChooseInputUnit("واحد طول میلگرد", "طول و فاصلهٔ @ بدون واحد در متن انتخاب‌شده با چه واحدی نوشته شده‌اند؟");
            if (lengthInputUnit == null) throw new OperationCanceledException();

            AutoLabeler.Stats st;
            var plans = AutoLabeler.Build(items, _settings, LabelMode.Longitudinal,
                                          _settings.Label.AutoSize, 0, null,
                                          null, out st, ChoosePinDimension, _forcedShape, ReadShapeDimension, null, null, null, lengthInputUnit, columnTypeCount,
                                          resolveSpacing:bar=>ReadSpacingRange(bar,lengthInputUnit),cancelled:()=>_acad.CancelRequested);
            if (_acad.StopLabelCreation()) return;
            int failed;
            int made = InsertPlans(plans, "main", out failed);

            CreatedCount = made;
            Log.Write("labels: made=" + made + " failed=" + failed + " callouts=" + st.Callouts +
                      " noL=" + st.NoLength + " noSec=" + st.NoSection + " excludedStirrup=" + st.ExcludedStirrup);
            string msg = string.Format("{0} برچسب ساخته شد؛ {1} بدون طول، {2} خاموت خارج از حالت طولی، {3} خطای درج.",
                                       made, st.NoLength, st.ExcludedStirrup, failed) + (st.AmbiguousCount > 0 ? " تعداد مبهم: " + st.AmbiguousCount : "") +
                                       (failed > 0 && !string.IsNullOrWhiteSpace(_acad.LastError) ? " علت آخرین خطا: " + _acad.LastError : "");
            IncompleteLabels = failed>0 || st.NoLength>0 || st.AmbiguousCount>0 || made<plans.Count;
            Info("طولی · " + msg + (st.Skips.Count == 0 ? "" : "\n"+string.Join("\n",st.Skips)) +
                (_insertErrors.Count == 0 ? "" : "\n"+string.Join("\n",_insertErrors)));
        }

        void OpenSettings(int page)
        {
            using (var f = new SettingsShell(_settings, page))
            {
                f.ShowDialog(this);
                if (f.ApplyLabelToSelection) RescaleSelectedLabels();
            }

            if (page == 5)
                Info(string.IsNullOrEmpty(_settings.AttributeBlock)
                    ? "برچسب پیش\u200cفرض برنامه استفاده می\u200cشود."
                    : "مدل اتریبیوت: " + _settings.AttributeBlock);

            RefreshStats();
        }

        void RescaleSelectedLabels()
        {
            if (!RequireAcad()) return;
            SelectInAcad();
            var handles = _acad.PickBlockHandles();
            if (handles.Count == 0) { Info("برچسبی انتخاب نشد."); return; }

            double refH = _acad.BlockTextHeight("buble");
            double target = _settings.Label.DrawingHeight(_settings.LongBar.Unit);
            double scale = target / Math.Max(refH, 0.0001);

            int ok = 0, bad = 0;
            foreach (var h in handles)
            {
                if (_acad.SetLabelScale(h, scale)) ok++;
                else bad++;
            }
            Log.Write("rescale: ok=" + ok + " bad=" + bad + " scale=" + scale.ToString("0.#####"));
            Info(string.Format("{0} برچسب به اندازهٔ {1} تغییر کرد ({2} مورد رد شد).",
                ok, target.ToString("0.####"), bad));
        }

        /// <summary>کد شکل؛ برای میلگرد ساده فقط کد بدون طول نوشته می‌شود.</summary>
        /// <summary>کاور به میلی‌متر (ابعاد مقطع همیشه میلی‌متر نوشته می‌شوند).</summary>
        double CoverInMm()
        {
            switch ((_settings.Stirrup.CoverUnit ?? "cm").ToLowerInvariant())
            {
                case "m": return _settings.Stirrup.CoverCm * 1000;
                case "mm": return _settings.Stirrup.CoverCm;
                default: return _settings.Stirrup.CoverCm * 10;
            }
        }

        static List<double[]> AvoidBoxes(List<TextItem> items)
        {
            var list = new List<double[]>();
            foreach (var it in items)
            {
                it.EnsureBox();
                list.Add(new double[] { it.MinX, it.MinY, it.MaxX, it.MaxY });
            }
            return list;
        }

        /// <summary>متن «n=14» را در خود متن یا نزدیک‌ترین متن پیدا می‌کند.</summary>
        static bool FindNEquals(List<TextItem> items, TextItem self, out int n)
        {
            if (TextParser.TryParseNEquals(self.Raw, out n)) return true;
            n = 0;
            double h = Math.Max(self.Height, 0.5);
            double maxD = 40 * h, best = double.MaxValue;
            foreach (var o in items)
            {
                if (o == self) continue;
                int v;
                if (!TextParser.TryParseNEquals(o.Raw, out v)) continue;
                double dx = o.X - self.X, dy = o.Y - self.Y;
                double dist = Math.Sqrt(dx * dx + dy * dy);
                if (dist > maxD || dist >= best) continue;
                best = dist; n = v;
            }
            return n > 0;
        }

        /// <summary>نزدیک‌ترین متنِ ابعاد مقطع (مثل 70x70) به متن خاموت را پیدا می‌کند.</summary>
        static bool FindSection(List<TextItem> items, TextItem self, out double a, out double b)
        {
            if (TextParser.TryParseSection(self.Raw, out a, out b)) return true;
            a = 0; b = 0;
            double h = Math.Max(self.Height, 0.5);
            double maxD = 40 * h;
            double best = double.MaxValue;
            foreach (var o in items)
            {
                if (o == self) continue;
                double x, y;
                if (!TextParser.TryParseSection(o.Raw, out x, out y)) continue;
                double dx = o.X - self.X, dy = o.Y - self.Y;
                double dist = Math.Sqrt(dx * dx + dy * dy);
                if (dist > maxD || dist >= best) continue;
                best = dist; a = x; b = y;
            }
            return a > 0 && b > 0;
        }

        static bool Same(string a, string b)
        {
            return string.Equals((a ?? "").Trim(), (b ?? "").Trim(), StringComparison.OrdinalIgnoreCase);
        }

        /// <summary>کد شکل میلگرد عرضی با پارامترهای خم.</summary>
        string ShapeStirrup(string code, double straight, double h90, double h135)
        {
            string t = Fmt(straight);
            if (Same(code, _settings.Shapes.Crosstie))
                return code + "," + t + "," + Fmt(h135) + "," + Fmt(h135);
            if (Same(code, _settings.Shapes.Crosstie90))
                return code + "," + t + "," + Fmt(h90) + "," + Fmt(h135);
            if (Same(code, _settings.Shapes.Stirrup))
                return code + "," + t + "," + Fmt(h90) + "," + Fmt(h90);
            return code + "," + t;
        }

        static string Fmt(double v)
        {
            return v.ToString("0.##");
        }

        /// <summary>کد شکل با پارامتر خم: مثلاً TL,140</summary>
        string ShapeHook(string code, double hook)
        {
            return code + "," + _settings.LongBar.DimensionFromMm(hook * 10);
        }

        string ShapeText(string code, double total)
        {
            if (string.Equals(code, _settings.Shapes.Straight, StringComparison.OrdinalIgnoreCase))
                return code;
            return code + "," + _settings.LongBar.DimensionFromMm(total * 10);
        }

        void ConvertToOneEnd()
        {
            if (!RequireAcad()) return;

            using (var f = new ConvertTargetForm(_settings))
            {
                if (f.ShowDialog(this) != DialogResult.OK) return;
            }

            LabelsToOneEnd();
        }

        void LabelsToOneEnd()
        {
            SelectInAcad();
            var handles = _acad.PickBlockHandles();
            if (handles.Count == 0) { Info("برچسبی انتخاب نشد."); return; }

            int changed = 0, skipped = 0;
            foreach (var h in handles)
            {
                var info = _acad.ReadLabelByHandle(h);
                if (info == null) { skipped++; continue; }
                double len = Listofer.ParseNumber(info[1]);
                int dia = Listofer.ParseDiameter(info[0]);
                if (len <= 0 || dia <= 0) { skipped++; continue; }

                double hook = _settings.HookTotalCm(_settings.LongBends, dia);
                string shape = ShapeHook(_settings.Shapes.OneEnd, hook);
                if (_acad.UpdateLabelByHandle(h, info[1], shape)) changed++;
                else skipped++;
            }
            Log.Write("oneend: labels changed=" + changed + " skipped=" + skipped);
            Info(string.Format("{0} برچسب یک سر خم شد، {1} مورد رد شد.", changed, skipped));
        }

        /// <summary>برچسب‌های انتخاب‌شده را «دو سر خم» می‌کند (کد پیش‌فرض TU).</summary>
        void LabelsToTwoEnd()
        {
            if (!RequireAcad()) return;
            SelectInAcad();
            var handles = _acad.PickBlockHandles();
            if (handles.Count == 0) { Info("برچسبی انتخاب نشد."); return; }

            int changed = 0, skipped = 0;
            foreach (var h in handles)
            {
                var info = _acad.ReadLabelByHandle(h);
                if (info == null) { skipped++; continue; }

                double len = Listofer.ParseNumber(info[1]);
                int dia = Listofer.ParseDiameter(info[0]);
                if (len <= 0 || dia <= 0) { skipped++; continue; }

                double hook = _settings.HookTotalCm(_settings.LongBends, dia);
                string shape = ShapeHook(_settings.Shapes.TwoEnd, hook);
                if (_acad.UpdateLabelByHandle(h, info[1], shape)) changed++;
                else skipped++;
            }

            Log.Write("twoend: labels changed=" + changed + " skipped=" + skipped);
            Info(string.Format("{0} برچسب دو سر خم شد، {1} مورد رد شد.", changed, skipped));
        }

        void Stirrups()
        {
            Stirrups(null);
        }

        /// <summary>اگر کد شکل از رابط آمده باشد، پنجرهٔ WinForms باز نمی‌شود.</summary>
        double ReadShapeDimension(string name)
        {
            using (var dialog = new Form { Text = "اندازه واقعی " + name + " (" + _settings.LongBar.Unit + ")",
                Width = 360, Height = 150, StartPosition = FormStartPosition.CenterScreen,
                FormBorderStyle = FormBorderStyle.FixedDialog, TopMost=true, MaximizeBox=false, MinimizeBox=false, RightToLeft=RightToLeft.Yes })
            {
                var input = new NumericUpDown { Dock=DockStyle.Top, DecimalPlaces=4, Minimum=0.0001m, Maximum=100000000m, Value=1 };
                var accept = new Button { Text="تأیید", Dock=DockStyle.Bottom, DialogResult=DialogResult.OK };
                dialog.Controls.Add(input);
                dialog.Controls.Add(accept);
                dialog.AcceptButton=accept;
                var result=ShowDuringAction(dialog);
                _acad.FocusAcad();
                if (result!=DialogResult.OK) throw new OperationCanceledException();
                return (double)input.Value * LabelSettings.UnitFactor(_settings.LongBar.Unit);
            }
        }

        double ChoosePinDimension(double a, double b)
        {
            bool light = string.Equals(OfficeTheme ?? _settings.Theme, "light", StringComparison.OrdinalIgnoreCase);
            var background = light ? Color.FromArgb(250, 250, 251) : Color.FromArgb(29, 32, 37);
            var foreground = light ? Color.FromArgb(32, 38, 45) : Color.FromArgb(235, 238, 244);
            var buttonBg = light ? Color.White : Color.FromArgb(48, 58, 91);
            var border = light ? Color.FromArgb(191, 198, 208) : Color.FromArgb(130, 144, 194);
            using (var form = new Form { Text = "انتخاب بُعد سنجاقی", ClientSize = new Size(420, 180),
                StartPosition = FormStartPosition.CenterScreen, FormBorderStyle = FormBorderStyle.FixedDialog, TopMost = true,
                MaximizeBox = false, MinimizeBox = false, RightToLeft = RightToLeft.Yes, RightToLeftLayout = true,
                BackColor = background, ForeColor = foreground, Font = Theme.F(9f) })
            {
                double chosen = 0;
                var heading = new Label { Text = "سنجاقی برای کدام بُعد مقطع ساخته شود؟", Dock = DockStyle.Top,
                    Height = 60, TextAlign = ContentAlignment.MiddleCenter, Font = Theme.F(10f, FontStyle.Bold), ForeColor = foreground };
                var row = new FlowLayoutPanel { Dock = DockStyle.Top, Height = 58, FlowDirection = FlowDirection.RightToLeft,
                    Padding = new Padding(35, 4, 35, 4), WrapContents = false };
                foreach (double dimension in new[] { a, b })
                {
                    var button = new Button { Width = 165, Height = 42, FlatStyle = FlatStyle.Flat, BackColor = buttonBg,
                        ForeColor = foreground, Cursor = Cursors.Hand, TextAlign = ContentAlignment.MiddleCenter,
                        Text = (dimension / LabelSettings.UnitFactor(_settings.LongBar.Unit)).ToString("0.###") + " " + _settings.LongBar.Unit };
                    button.FlatAppearance.BorderColor = border;
                    button.Click += (sender, args) => { chosen = dimension; form.DialogResult = DialogResult.OK; };
                    row.Controls.Add(button);
                }
                var cancel = new Button { Text = "لغو", Width = 90, Height = 30, FlatStyle = FlatStyle.Flat, BackColor = buttonBg,
                    ForeColor = foreground, DialogResult = DialogResult.Cancel, Anchor = AnchorStyles.Bottom, Left = 165, Top = 135 };
                cancel.FlatAppearance.BorderColor = border;
                form.Controls.Add(cancel); form.Controls.Add(row); form.Controls.Add(heading); form.CancelButton = cancel;
                ShowDuringAction(form);
                _acad.FocusAcad();
                return chosen;
            }
        }

        string ChooseInputUnit(string title, string question)
        {
            bool light = string.Equals(OfficeTheme ?? _settings.Theme, "light", StringComparison.OrdinalIgnoreCase);
            using (var form = new Form { Text = title, ClientSize = new Size(460, 185),
                StartPosition = FormStartPosition.CenterScreen, FormBorderStyle = FormBorderStyle.FixedDialog,
                TopMost = true, MaximizeBox = false, MinimizeBox = false, RightToLeft = RightToLeft.Yes, RightToLeftLayout = true,
                BackColor = light ? Color.FromArgb(250, 250, 251) : Color.FromArgb(29, 32, 37),
                ForeColor = light ? Color.FromArgb(32, 38, 45) : Color.FromArgb(235, 238, 244), Font = Theme.F(9f) })
            {
                var text = new Label { Dock = DockStyle.Top, Height = 106, TextAlign = ContentAlignment.MiddleCenter,
                    Padding = new Padding(15), Text = question };
                var yes = new Button { Text = "میلی‌متر است", Width = 150, Height = 40, Left = 240, Top = 115, DialogResult = DialogResult.Yes };
                var no = new Button { Text = "سانتی‌متر است", Width = 150, Height = 40, Left = 70, Top = 115, DialogResult = DialogResult.No };
                foreach (var button in new[] { yes, no })
                {
                    button.FlatStyle = FlatStyle.Flat;
                    button.BackColor = light ? Color.White : Color.FromArgb(48, 58, 91);
                    button.ForeColor = form.ForeColor;
                    button.FlatAppearance.BorderColor = light ? Color.FromArgb(191, 198, 208) : Color.FromArgb(130, 144, 194);
                    button.Cursor = Cursors.Hand;
                }
                form.Controls.Add(text); form.Controls.Add(yes); form.Controls.Add(no);
                var result = ShowDuringAction(form);
                if (result == DialogResult.Yes) return "mm";
                if (result == DialogResult.No) return "cm";
                return null;
            }
        }

        static bool SameCrossCode(string x, string y) => string.Equals(x,y,StringComparison.OrdinalIgnoreCase);

        void Stirrups(string code)
        {
            if (!RequireAcad()) return;

            if (string.IsNullOrWhiteSpace(code))
            {
                using (var f = new StirrupKindForm(_settings.Shapes))
                {
                    if (f.ShowDialog(this) != DialogResult.OK) return;
                    code = f.Code;
                }
            }

            // Single selection, no document-wide look-up for the member note.
            SelectInAcad();
            object selectedDrawing=Acad.Retry<object>(()=>(object)_acad.Doc,3);
            var items = _acad.PickTexts();
            if (_acad.CancelRequested) throw new OperationCanceledException();
            if (items.Count == 0) { Info(string.IsNullOrWhiteSpace(_acad.LastError) ? "متنی انتخاب نشد." : _acad.LastError); return; }
            var codes = new List<string>();
            foreach (string part in code.Split('|'))
            {
                string token=part.Trim();
                if (token.Length>0 && !codes.Exists(x=>SameCrossCode(x,token))) codes.Add(token);
            }
            if (codes.Count==0) throw new InvalidOperationException("حداقل یک شکل انتخاب کنید.");
            string first=_settings.Shapes.Stirrup;
            int rank(string key) => SameCrossCode(key,"TO") ? 0 : SameCrossCode(key,first) ? 1 : 2;
            codes.Sort((x,y)=>rank(x)!=rank(y)?rank(x).CompareTo(rank(y)):StringComparer.OrdinalIgnoreCase.Compare(x,y));
            bool member=SupportsMemberTypeCount(_settings.ActiveSection,true);
            var zones = CrossReading.Resolve(items, _settings, member, _settings.LongBar.Unit);
            if (zones.Count==0) {Info("متن قطر و فاصله میلگرد عرضی شناسایی نشد. متن انتخاب‌شده را بررسی کنید.");return;}
            // Resolve N1 once before asking for per-callout N2 values or building any shape.
            var pendingTypes=zones.Where(z=>!z.TypeCount.HasValue).ToList();
            if (member && pendingTypes.Count>0)
            {
                var locations=string.Join("\n",pendingTypes.Take(2).Select(z=>z.Location));
                string detail=pendingTypes.Count==1 ? "یک محدوده بدون تیپ مشخص" :
                    "تعداد تیپ مشترک برای "+pendingTypes.Count+" محدودهٔ فاقد تیپ در این انتخاب";
                int sharedType=ReadPositiveCount(false,detail+"\n"+locations);
                foreach (var zone in pendingTypes) zone.TypeCount=sharedType;
            }
            foreach (var zone in zones)
            {
                if (_acad.StopLabelCreation()) throw new OperationCanceledException();
                if (!zone.Quantity.HasValue)
                    zone.Quantity=ReadPositiveCount(true,zone.Location+"\n"+zone.Problem);
            }

            string sectionInputUnit = ChooseInputUnit("واحد ابعاد مقطع", "ابعاد بدون واحد ستون یا تیر در نقشه با چه واحدی نوشته شده‌اند؟");
            if (sectionInputUnit == null) throw new OperationCanceledException();
            string spacingInputUnit = ChooseInputUnit("واحد فاصله میلگردها", "فاصلهٔ میلگردها از یکدیگر (عدد بعد از @) در متن انتخاب‌شده بر حسب میلی‌متر است یا سانتی‌متر؟ مقدار در واحد تنظیم‌شدهٔ " + _settings.LongBar.Unit + " درج می‌شود.");
            if (spacingInputUnit == null) throw new OperationCanceledException();
            if (_settings.UsesSpacing("cross"))
                foreach(var z in zones.Where(x=>!x.Explicit && x.Reading.HasSpacing && string.IsNullOrEmpty(x.Problem)))
                    z.Quantity=ReadSpacingRange(z.Reading,spacingInputUnit);
            var issues = new List<string>();
            var pending = new List<LabelPlan>();
            var pins = new Dictionary<Tuple<double,double>,double>();
            var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            var watch = System.Diagnostics.Stopwatch.StartNew();
            foreach (var zone in zones)
            {
                Tuple<double,double> cached=null;
                bool looked=false;
                var dimensions = new Dictionary<string,double>();
                var area=new List<TextItem> {zone.Source};
                area.AddRange(zone.Nearby);
                foreach (var key in codes)
                {
                    if (_acad.StopLabelCreation()) throw new OperationCanceledException();
                    string title = key+" · "+zone.Location;
                    try
                    {
                        AutoLabeler.Stats st;
                        var list=AutoLabeler.Build(area, _settings, LabelMode.Stirrup, _settings.Label.AutoSize, 0, key,
                            null, out st, (a,b)=>{
                                var pair=Tuple.Create(a,b);
                                if (!pins.ContainsKey(pair)) pins.Add(pair,ChoosePinDimension(a,b));
                                return pins[pair];
                            }, null, name=>{
                                string id=key+"|"+name;
                                if (!dimensions.ContainsKey(id)) dimensions[id]=ReadShapeDimension(name);
                                return dimensions[id];
                            }, callout=>{
                                if (!looked)
                                {
                                    looked=true;
                                    var texts=_acad.NearbySectionTexts(callout.Source, sectionInputUnit);
                                    double x,y;
                                    if (AutoLabeler.FindSection(texts,callout.Source,out x,out y,sectionInputUnit))
                                        cached=Tuple.Create(x,y);
                                    else throw new InvalidOperationException("ابعاد مقطع خوانده نشد یا چند مقطع محتمل است.");
                                }
                                return cached;
                            },sectionInputUnit,spacingInputUnit,null,zone.TypeCount,zone,cancelled:()=>_acad.CancelRequested);
                        if (list.Count!=1)
                        {
                            issues.Add(title+" — "+(st.NoSection>0?"ابعاد مقطع یا کاور نامعتبر":st.NoLength>0?"طول لازم پیدا نشد":st.AmbiguousCount>0?"تعداد نامشخص":"خواندن مشخصات کامل نشد"));
                            continue;
                        }
                        var plan=list[0];
                        plan.Data.CrossFirst=rank(key)<2;
                        if (seen.Add(plan.Data.CrossKey+"|"+key)) pending.Add(plan);
                    }
                    catch (OperationCanceledException) {throw;}
                    catch (Exception ex) {issues.Add(title+" — "+ex.Message);}
                }
            }
            // Prompting and dimension resolution finish before opening the undo mark.
            int requested=zones.Count*codes.Count,duplicates=0;
            if (pending.Count>0)
            {
                object drawing=selectedDrawing;
                if (!object.Equals(drawing,Acad.Retry<object>(()=>(object)_acad.Doc,3)))
                    throw new InvalidOperationException("نقشهٔ فعال تغییر کرد. انتخاب را در نقشهٔ اولیه انجام دهید.");
                bool mark=false;
                try
                {
                    try { ((dynamic)drawing).StartUndoMark(); mark=true; }
                    catch(Exception err) {issues.Add("امکان تشکیل گروه Undo در این نقشه وجود نداشت: "+err.Message);}
                    _acad.PrepareCrossRows(pending);
                    _acad.SetPlacementBatch(true);
                    foreach (var plan in pending)
                    {
                        if (_acad.StopLabelCreation()) break;
                        if (!object.Equals(drawing,Acad.Retry<object>(()=>(object)_acad.Doc,3)))
                            throw new InvalidOperationException("نقشه فعال عوض شد؛ ادامه عملیات متوقف شد.");
                        var d=plan.Data;
                        string title=d.CrossCode+" · "+plan.Callout.Source.Handle;
                        bool present;
                        try { present=_acad.SameCrossLabel(d); }
                        catch(Exception error) { issues.Add(title+" — "+error.Message); continue; }
                        if (present)
                        {
                            duplicates++;
                            issues.Add(title+" — برچسب قبلی این شکل حفظ شد.");
                            continue;
                        }
                        d.ScanDrawingNearPlacement=true;
                        if (CreateLabelSmart(d,"cross"))
                        {
                            CreatedCount++;
                            if (!string.IsNullOrWhiteSpace(d.CrossWarning)) issues.Add(title+" — "+d.CrossWarning);
                        }
                        else issues.Add(title+" — "+(_acad.LastError??"خطای درج"));
                        if (_acad.UnsafePartialLabel) break;
                    }
                }
                finally
                {
                    _acad.SetPlacementBatch(false);
                    _acad.EndCrossRows();
                    if (mark) try { ((dynamic)drawing).EndUndoMark(); }
                        catch (Exception ex) { issues.Add("بسته‌شدن گروه Undo تأیید نشد. "+ex.Message); }
                }
            }
            int missed=requested-CreatedCount-duplicates;
            string result=string.Format("عرضی، {0} محدوده و {1} شکل\nساخته شد: {2} | موجود: {3} | ساخته‌نشده: {4}",
                zones.Count,codes.Count,CreatedCount,duplicates,missed);
            IncompleteLabels = missed>0 || issues.Count>duplicates;
            if (missed>0) result+="\nعملیات ناقص ماند.";
            if (issues.Count>0) result+="\n"+string.Join("\n",issues);
            Log.Write("cross batch: zones="+zones.Count+" plans="+requested+" made="+CreatedCount+" ms="+watch.ElapsedMilliseconds);
            Info(result);
        }

        void PlToRebar()
        {
            if (!RequireAcad()) return;
            SelectInAcad();
            var handles = _acad.PickHandles("LWPOLYLINE,POLYLINE", "AcDbPolyline,AcDb2dPolyline", true);
            if (handles.Count == 0) { Info("پلی‌لاینی انتخاب نشد."); return; }

            int made = 0, pieces = 0;
            foreach (var h in handles)
            {
                var pl = _acad.ReadPolyline(h);
                if (pl == null) continue;

                List<double> turns;
                double dev = PlGeom.DevelopedLength(pl.Points, pl.Bulges, pl.Closed, out turns);
                if (dev <= 0) continue;

                double factor = _settings.Pl.MeasurementFactor * LabelSettings.UnitFactor(_settings.LongBar.Unit) / 10.0;
                double totalCm = dev * factor + _settings.Pl.SumByLengthM * 100.0;

                double stockCm = _settings.Pl.StockLengthM * 100.0;
                var list = PlGeom.Split(totalCm, stockCm, 0);

                // کد شکل از تنظیمات خوانده می‌شود، نه از کد ثابت
                string kind = PlGeom.ShapeKind(turns);
                string shape = kind == "straight" ? _settings.Shapes.Straight
                             : kind == "one" ? _settings.Shapes.OneEnd
                             : _settings.Shapes.TwoEnd;

                double offset = Math.Max(pl.Length * 0.02, 10);
                bool madeAny = false;
                for (int i = 0; i < list.Count; i++)
                {
                    var pc = list[i];
                    double cut = pc.LengthCm;

                    if (CreateLabelSmart(new LabelData
                    {
                        Position = "//",
                        Diameter = _settings.Pl.Symbol + _settings.Pl.Diameter.ToString("0"),
                        Length = _settings.LongBar.LengthFromMm(cut * 10),
                        Shape = ShapeText(shape, cut),
                        Count = "1",
                        InsertPoint = new Vec3(pl.Mid.X, pl.Mid.Y + offset + i * offset * 1.6, 0),
                        TextHeight = 2.5,
                        Layer = pl.Layer
                    }, "main")) { pieces++; madeAny = true; }
                }
                if (madeAny) made++;
            }

            Log.Write("pl2rebar: polylines=" + made + " pieces=" + pieces);
            Info(string.Format("{0} پلی‌لاین تبدیل شد، {1} قطعه ساخته شد.", made, pieces));
        }

        void PlToStirrup()
        {
            if (!RequireAcad()) return;
            SelectInAcad();
            var handles = _acad.PickHandles("LWPOLYLINE,POLYLINE", "AcDbPolyline,AcDb2dPolyline", true);
            if (handles.Count == 0) { Info("پلی‌لاینی انتخاب نشد."); return; }

            int made = 0;
            foreach (var h in handles)
            {
                var pl = _acad.ReadPolyline(h);
                if (pl == null) continue;

                List<double> turns;
                double dev = PlGeom.DevelopedLength(pl.Points, pl.Bulges, pl.Closed, out turns);
                if (dev <= 0) continue;

                double factor = _settings.Pl.MeasurementFactor * LabelSettings.UnitFactor(_settings.LongBar.Unit) / 10.0;
                double cm = dev * factor;
                double hook = _settings.HookTotalCm(_settings.StirrupBends, (int)_settings.Pl.Diameter);
                double total = cm + 2 * hook;

                if (CreateLabelSmart(new LabelData
                {
                    Position = "//",
                    Diameter = _settings.Pl.Symbol + _settings.Pl.Diameter.ToString("0"),
                    Length = _settings.LongBar.LengthFromMm(total * 10),
                    Shape = ShapeText(_settings.Shapes.Stirrup, total),
                    Count = Math.Max(1, Math.Round(_settings.Stirrup.TypeCount)).ToString(),
                    InsertPoint = new Vec3(pl.Mid.X, pl.Mid.Y + Math.Max(pl.Length * 0.03, 10), 0),
                    TextHeight = 2.5,
                    Layer = pl.Layer
                }, "cross")) made++;
            }

            Log.Write("pl2stirrup: made=" + made);
            Info(made + " خاموت ساخته شد.");
        }

        void ShowListofer()
        {
            if (!RequireAcad()) return;
            var rows = _acad.ReadLabels();
            if (rows.Count == 0) { Info("برچسبی در نقشه نیست."); return; }
            using (var f = new ListoferForm(rows)) f.ShowDialog(this);
            Info(rows.Count + " برچسب خوانده شد.");
        }

        void Excel()
        {
            if (!RequireAcad()) return;
            var rows = _acad.ReadLabels();
            if (rows.Count == 0) { Info("برچسبی در نقشه نیست."); return; }

            using (var sfd = new SaveFileDialog { Filter = "Excel Workbook|*.xlsx", FileName = "listofer.xlsx" })
            {
                if (sfd.ShowDialog(this) != DialogResult.OK) return;
                var list = Listofer.Build(rows, _settings.LongBar.LengthUnit);
                var data = new List<object[]>();
                int i = 1;
                foreach (var r in list)
                    data.Add(new object[] { i++, r.Pos, r.Diameter, r.Shape, r.LengthCm, r.Count, Math.Round(r.WeightKg, 2), r.Note });
                Listofer.ExportXlsx(sfd.FileName, new[] { "#", "پوز", "قطر", "شکل", "طول (cm)", "تعداد", "وزن (kg)", "یادداشت" }, data, "Listofer");
                Info("ذخیره شد: " + Path.GetFileName(sfd.FileName));
            }
        }

        /// <summary>
        /// فقط بلوک‌های برچسبی که خود برنامه ساخته را پاک می‌کند.
        /// هیچ متن، خط یا بلوک دیگری دست نمی‌خورد.
        /// </summary>
        void Delete()
        {
            if (!RequireAcad()) return;
            SelectInAcad();

            var handles = _acad.PickBlockHandles();
            if (handles.Count == 0) { Info("برچسبی انتخاب نشد."); return; }

            int removed = 0, skipped = 0;
            foreach (var h in handles)
            {
                if (!_acad.IsAppLabel(h)) { skipped++; continue; }
                try
                {
                    dynamic e = _acad.Doc.HandleToObject(h);
                    e.Delete();
                    removed++;
                }
                catch { skipped++; }
            }

            Log.Write("delete: removed=" + removed + " skipped=" + skipped);
            Info(removed + " برچسب حذف شد" + (skipped > 0 ? "، " + skipped + " مورد دست‌نخورده ماند." : "."));
        }

        void MTextToText()
        {
            if (!RequireAcad()) return;
            SelectInAcad();
            var items = _acad.PickTexts("MTEXT");
            int made = 0, failed = 0;
            if (!items.Exists(item => item.IsMText)) return;
            dynamic doc = _acad.Doc;
            doc.StartUndoMark();
            try
            {
                foreach (var it in items)
                {
                    if (_acad.StopLabelCreation()) break;
                    if (!it.IsMText) continue;
                    int lines = _acad.ConvertMText((object)doc, it);
                    if (lines == 0) failed++;
                    made += lines;
                }
            }
            finally { doc.EndUndoMark(); }
            Info(made + " خط ساخته شد. موارد تبدیل‌نشده: " + failed);
        }
    }
}
