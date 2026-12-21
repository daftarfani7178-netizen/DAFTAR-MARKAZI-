using System;
using System.Collections.Generic;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using AttributeMakerApp.Ac;
using AttributeMakerApp.Core;

namespace AttributeMakerApp.UI
{
    public class MainForm : Form
    {
        readonly Acad _acad = new Acad();
        AmSettings _settings;

        public AmSettings Settings { get { return _settings; } }
        public bool AcadConnected { get { return _acad.Connected; } }
        public string LastMessage { get; private set; }

        Panel _pageHost;
        readonly List<Control> _pages = new List<Control>();
        readonly List<Theme.Nav> _navs = new List<Theme.Nav>();
        Label _pageTitle, _pageSub;
        Label _statConn, _statUnit, _statScale, _statModel;

        public MainForm()
        {
            _settings = AmSettings.Load();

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
            FormClosing += (s, e) => _settings.Save();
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
                Card("میلگرد طولی", "واحد، قلاب، وصله و نمادها", "gear", () => OpenSettings(0)),
                Card("دورگیر و سنجاقی", "کاور، محدوده و کد شکل عرضی", "circle", () => OpenSettings(1)),
                Card("تنظیمات خم", "جدول خم ۹۰، ۱۳۵ و ۱۸۰ برای هر سایز", "hook", () => OpenSettings(2)),
                Card("رندسازی طول", "تبدیل بازهٔ طول به مقدار محاسبه", "grid", () => OpenSettings(3)),
                Card("تنظیمات برچسب", "مقیاس، ارتفاع و محل قرارگیری", "tag", () => OpenSettings(4)),
                Card("اتریبیوت ها", "انتخاب مدل اتریبیوت برای درج", "bubble", () => OpenSettings(5)));
        }

        Control PageTools()
        {
            return Page("ابزار نقشه", "تبدیل و پاک‌سازی موجودیت‌های اتوکد",
                Card("حذف", "پاک‌کردن موجودیت‌های انتخاب‌شده", "trash", Delete, true),
                Card("تبدیل PL به میلگرد", "پلی‌لاین را به میلگرد تبدیل کن", "swap", PlToRebar),
                Card("تبدیل PL به خاموت", "پلی‌لاین را به خاموت تبدیل کن", "swap", PlToStirrup),
                Card("تبدیل f به خطوط", "متن f را به خط تبدیل کن", "text", F2Lines),
                Card("Text به Mtext", "تبدیل متن ساده به چندخطی", "mtext", TextToMText),
                Card("Mtext به Text", "تبدیل متن چندخطی به ساده", "text", MTextToText));
        }

        Control PageOutput()
        {
            return Page("خروجی", "لیستوفر، رندسازی و فایل اکسل",
                Card("لیستوفرگیری", "جمع‌بندی وزن و تعداد برچسب‌ها", "list", ShowListofer),
                Card("رندسازی", "گرد کردن طول و تعداد", "circle", Round),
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
                if (!_acad.Picking) return;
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
            string id = _settings.ModelFor(_settings.ActiveSection, role);
            if (string.IsNullOrWhiteSpace(id) || string.Equals(id, "buble", StringComparison.OrdinalIgnoreCase))
                return _acad.CreateLabel(d);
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

        public int CreatedCount { get; private set; }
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
                _geomLengths.Add(Math.Round(g.Length, 3));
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
            if (_geomHandles.Count == 0 || _geomDrawing != (string)_acad.Doc.FullName)
                throw new InvalidOperationException("هندسه را دوباره در نقشهٔ فعال انتخاب کنید.");

            double h = _settings.Label.AutoSize ? 2.5 : _settings.Label.DrawingHeight(_settings.LongBar.Unit);

            // همهٔ متن‌های نقشه به‌عنوان مانع، تا برچسب روی هیچ متنی نیفتد
            List<double[]> obstacles = null;
            try
            {
                var texts = _acad.AllTexts();
                obstacles = new List<double[]>(texts.Count + 32);
                foreach (var t in texts)
                {
                    t.EnsureBox();
                    obstacles.Add(new[] { t.MinX, t.MinY, t.MaxX, t.MaxY });
                }
                foreach (var b in _acad.AllBlockBoxes()) obstacles.Add(b);
            }
            catch { }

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
                    Length = "L=" + len.ToString("0"),
                    Shape = val("DES3", ""),
                    Count = val("N1", val("N", "1")),
                    Partial = val("PN", "1"),
                    InsertPoint = new Vec3(mid.X, mid.Y, 0),
                    TextHeight = h,
                    Layer = "",
                    Placement = _settings.Label.Placement,
                    AvoidMinX = box[0] - h * 0.3,
                    AvoidMaxX = box[2] + h * 0.3,
                    AvoidMinY = box[1] - h * 0.3,
                    AvoidMaxY = box[3] + h * 0.3,
                    Obstacles = obstacles,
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
            }

            Log.Write("geom labels: " + made + " از " + _geomHandles.Count);
            if (made == 0) throw new InvalidOperationException("درج انجام نشد. " + _acad.LastError);
            CreatedCount = made;
            int failed = _geomHandles.Count - made;
            _geomHandles.Clear();
            return made + " اتریبیوت ثبت شد." + (failed > 0 ? " خطای درج: " + failed : "");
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

        public string RunWebAction(string action, string arg = null)
        {
            CreatedCount = 0;
            LastMessage = null;
            try
            {
                // هر دستوری که به اتوکد نیاز دارد، خودش وصل می‌شود
                if (!_acad.Connected) TryConnect(true);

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
                    case "labelsone": MakeLabelsOneEnd(); break;
                    case "delete": Delete(); break;
                    case "plrebar": PlToRebar(); break;
                    case "plstirrup": PlToStirrup(); break;
                    case "f2lines": F2Lines(); break;
                    case "texttomtext": TextToMText(); break;
                    case "mtexttotext": MTextToText(); break;
                    case "listofer": ShowListofer(); break;
                    case "round": Round(); break;
                    case "excel": Excel(); break;
                    case "rescale": RescaleSelectedLabels(); break;
                    default: LastMessage = "دستور ناشناخته: " + action; break;
                }
            }
            catch (Exception ex)
            {
                LastMessage = "خطا: " + ex.Message;
                Log.Write("web action " + action + ": " + ex);
            }
            if (_acad.CancelRequested)
            {
                LastMessage = "لغو شد";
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

        /// <summary>
        /// عکس پس‌زمینهٔ انتخابی را داخل پوشهٔ وب برنامه کپی می‌کند و نامش را برمی‌گرداند.
        /// عکس قبلی پاک می‌شود تا پوشه بزرگ نشود.
        /// </summary>
        public string SetBackgroundImage(string source)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(source) || !File.Exists(source)) return null;

                string root = ProfilePaths.DirectoryFor(Environment.SpecialFolder.LocalApplicationData, "web");
                Directory.CreateDirectory(root);

                foreach (var f in Directory.GetFiles(root, "bg_*"))
                {
                    try { File.Delete(f); } catch { }
                }

                string ext = Path.GetExtension(source).ToLowerInvariant();
                if (ext == ".jpeg") ext = ".jpg";
                if (ext.Length < 2) ext = ".jpg";

                string name = "bg_" + DateTime.Now.Ticks + ext;
                File.Copy(source, Path.Combine(root, name), true);

                _settings.BackgroundImage = name;
                _settings.Save();
                Log.Write("background image: " + name);
                return name;
            }
            catch (Exception ex)
            {
                Log.Write("SetBackgroundImage: " + ex.Message);
                return null;
            }
        }

        /* ---------- لایهٔ بخش‌ها ---------- */

        /// <summary>بخش فعال برنامه را عوض می‌کند (ستون، تیر، فونداسیون، دیوار…).</summary>
        public string SetSection(string section)
        {
            if (string.IsNullOrWhiteSpace(section)) return _settings.ActiveSection;

            _settings.ActiveSection = section.Trim().ToLowerInvariant();
            _settings.Save();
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

            _settings.Save();
            Log.Write("scope: " + key + " -> " + (on ? modelId : "(empty)"));
            return on ? "مدل به این بخش وصل شد" : "مدل از این بخش جدا شد";
        }

        bool TryConnect(bool startIfMissing)
        {
            if (_acad.Connected) return true;
            if (!_acad.Connect(startIfMissing))
            {
                Info("اتصال برقرار نشد — اتوکد را باز کن");
                return false;
            }
            Info("متصل به اتوکد ✓");
            return true;
        }

        bool RequireAcad()
        {
            // اتصال خودکار؛ بدون پرسش و بدون دکمهٔ جداگانه
            if (TryConnect(true)) return true;
            Info("اتصال به اتوکد برقرار نشد — اتوکد نصب یا باز است؟");
            return false;
        }

        /// <summary>
        /// دیگر پیام «select in Autocad» نشان داده نمی‌شود؛ نوار انتظارِ خود برنامه
        /// (با دکمهٔ لغو) همان کار را می‌کند.
        /// </summary>
        bool SelectInAcad()
        {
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

        /// <summary>همان ساخت میلگرد طولی، ولی کد شکلِ یک سر خم نوشته می‌شود.</summary>
        void MakeLabelsOneEnd()
        {
            string old = _settings.LongBar.BentMode;
            try
            {
                _settings.LongBar.BentMode = "one";
                MakeLabelsCore();
            }
            finally { _settings.LongBar.BentMode = old; }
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
            if (items.Count == 0) { Info("متنی خوانده نشد."); return; }

            Log.Write("labels: picked " + items.Count + " texts");

            AutoLabeler.Stats st;
            var plans = AutoLabeler.Build(items, _settings, LabelMode.Longitudinal,
                                          _settings.Label.AutoSize, 0, null,
                                          null, out st);
            AutoLabeler.AttachBlockObstacles(plans, _acad.AllBlockBoxes);

            if (_forcedShape != null)
                foreach (var p in plans) p.Data.Shape = _forcedShape;

            int made = 0, failed = 0;
            foreach (var p in plans)
            {
                if (CreateLabelSmart(p.Data)) made++;
                else failed++;
            }

            CreatedCount = made;
            Log.Write("labels: made=" + made + " failed=" + failed + " callouts=" + st.Callouts +
                      " noL=" + st.NoLength + " noSec=" + st.NoSection + " excludedStirrup=" + st.ExcludedStirrup + " ambiguousN=" + st.AmbiguousCount);
            string msg = string.Format("{0} برچسب ساخته شد؛ {1} بدون طول، {2} خاموت خارج از حالت طولی، {3} تعداد مبهم، {4} خطای درج.",
                                       made, st.NoLength, st.ExcludedStirrup, st.AmbiguousCount, failed);
            Info(made > 0 ? msg : failed > 0 ? "درج برچسب انجام نشد. " + _acad.LastError :
                "متن انتخاب‌شده مشخصات کافی برای ساخت برچسب ندارد.");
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
        static string ShapeHook(string code, double hook)
        {
            return code + "," + hook.ToString("0");
        }

        string ShapeText(string code, double total)
        {
            if (string.Equals(code, _settings.Shapes.Straight, StringComparison.OrdinalIgnoreCase))
                return code;
            return code + "," + total.ToString("0");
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

            var items = PickWorkTexts();
            if (items.Count == 0) { Info("متنی خوانده نشد."); return; }
            Log.Write("stirrups: code=" + code + " picked=" + items.Count);

            AutoLabeler.Stats st;
            var plans = AutoLabeler.Build(items, _settings, LabelMode.Stirrup,
                                          _settings.Label.AutoSize, 0, code,
                                          null, out st);
            AutoLabeler.AttachBlockObstacles(plans, _acad.AllBlockBoxes);

            int made = 0, failed = 0;
            foreach (var p in plans)
            {
                if (CreateLabelSmart(p.Data, "cross")) made++;
                else failed++;
            }

            CreatedCount = made;
            if (made == 0)
            {
                Info(failed > 0 ? "درج برچسب عرضی انجام نشد. " + _acad.LastError :
                     "متن انتخاب‌شده مشخصات کافی برای ساخت برچسب عرضی ندارد.");
                return;
            }
            Log.Write("stirrups: made=" + made + " failed=" + failed + " noSec=" + st.NoSection);
            Info(string.Format("{0} برچسب عرضی ساخته شد؛ {1} بدون مقطع/طول، {2} طولی خارج از حالت عرضی، {3} تعداد مبهم، {4} خطای درج.",
                               made, st.NoSection, st.ExcludedLongitudinal, st.AmbiguousCount, failed));
        }

        void PlToRebar()
        {
            if (!RequireAcad()) return;
            SelectInAcad();
            var handles = _acad.PickHandles("LWPOLYLINE,POLYLINE", "AcDbPolyline,AcDb2dPolyline");
            if (handles.Count == 0) { Info("پلی‌لاینی انتخاب نشد."); return; }

            int made = 0, pieces = 0;
            foreach (var h in handles)
            {
                var pl = _acad.ReadPolyline(h);
                if (pl == null) continue;

                List<double> turns;
                double dev = PlGeom.DevelopedLength(pl.Points, pl.Bulges, pl.Closed, out turns);
                if (dev <= 0) continue;

                double scale = _settings.Pl.Scale <= 0 ? 1 : _settings.Pl.Scale;
                double totalCm = dev / scale * 100.0 + _settings.Pl.SumByLengthM * 100.0;

                double stockCm = _settings.Pl.StockLengthM * 100.0;
                double lapCm = _settings.LongBar.LapFixedCm;

                var list = PlGeom.Split(totalCm, stockCm, lapCm);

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
                    double cut = pc.LengthCm + (pc.HasLap ? lapCm : 0);

                    if (CreateLabelSmart(new LabelData
                    {
                        Position = "//",
                        Diameter = _settings.Pl.Symbol + _settings.Pl.Diameter.ToString("0"),
                        Length = "L=" + cut.ToString("0.##", CultureInfo.InvariantCulture) + "cm",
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
            var handles = _acad.PickHandles("LWPOLYLINE,POLYLINE", "AcDbPolyline,AcDb2dPolyline");
            if (handles.Count == 0) { Info("پلی‌لاینی انتخاب نشد."); return; }

            int made = 0;
            foreach (var h in handles)
            {
                var pl = _acad.ReadPolyline(h);
                if (pl == null) continue;

                List<double> turns;
                double dev = PlGeom.DevelopedLength(pl.Points, pl.Bulges, pl.Closed, out turns);
                if (dev <= 0) continue;

                double scale = _settings.Pl.Scale <= 0 ? 1 : _settings.Pl.Scale;
                double cm = dev / scale * 100.0;
                double hook = _settings.HookTotalCm(_settings.StirrupBends, (int)_settings.Pl.Diameter);
                double total = cm + 2 * hook;

                if (_acad.CreateLabel(new LabelData
                {
                    Position = "//",
                    Diameter = _settings.Pl.Symbol + _settings.Pl.Diameter.ToString("0"),
                    Length = "L=" + total.ToString("0.##", CultureInfo.InvariantCulture) + "cm",
                    Shape = ShapeText(_settings.Shapes.Stirrup, total),
                    Count = Math.Max(1, Math.Round(_settings.Stirrup.TypeCount)).ToString(),
                    InsertPoint = new Vec3(pl.Mid.X, pl.Mid.Y + Math.Max(pl.Length * 0.03, 10), 0),
                    TextHeight = 2.5,
                    Layer = pl.Layer
                })) made++;
            }

            Log.Write("pl2stirrup: made=" + made);
            Info(made + " خاموت ساخته شد.");
        }

        void F2Lines()
        {
            if (!RequireAcad()) return;
            SelectInAcad();
            var handles = _acad.PickHandles("INSERT", "AcDbBlockReference");
            if (handles.Count == 0) { Info("بلوکی انتخاب نشد."); return; }

            int ok = 0, failed = 0;
            foreach (var h in handles)
            {
                if (_acad.ExplodeBlock(h) >= 0) ok++;
                else failed++;
            }

            Log.Write("f2lines: exploded=" + ok + " failed=" + failed);
            Info(string.Format("{0} بلوک به خطوط تبدیل شد، {1} مورد رد شد.", ok, failed));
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
                    data.Add(new object[] { i++, r.Pos, r.Diameter, r.Shape, Math.Round(r.LengthCm, 1), r.Count, Math.Round(r.WeightKg, 2), r.Note });
                Listofer.ExportXlsx(sfd.FileName, new[] { "#", "پوز", "قطر", "شکل", "طول (cm)", "تعداد", "وزن (kg)", "یادداشت" }, data, "Listofer");
                Info("ذخیره شد: " + Path.GetFileName(sfd.FileName));
            }
        }

        void Round()
        {
            if (!RequireAcad()) return;
            SelectInAcad();
            var handles = _acad.PickBlockHandles();
            var plan = new List<Tuple<string,string,string>>();
            foreach (var h in handles)
            {
                if (!_acad.IsAppLabel(h)) continue;
                var data = _acad.ReadLabelByHandle(h);
                if (data == null || !System.Text.RegularExpressions.Regex.IsMatch(data[1] ?? "", @"^\s*L\s*=", System.Text.RegularExpressions.RegexOptions.IgnoreCase)) continue;
                double cm = Listofer.ParseLengthCm(data[1], _settings.LongBar.LengthUnit);
                if (cm <= 0) continue;
                foreach (var r in _settings.RoundRules)
                {
                    if (cm / 100.0 >= r.FromM - 1e-6 && cm / 100.0 < r.ToM + 1e-6)
                    {
                        string next = "L=" + (r.ConsiderM * 100).ToString("0.##", CultureInfo.InvariantCulture) + "cm";
                        if (next != data[1]) plan.Add(Tuple.Create(h,data[1],next));
                        break;
                    }
                }
            }
            if (plan.Count == 0) { Info("برچسب معتبر قابل رند یافت نشد."); return; }
            if (MessageBox.Show("تعداد برچسب منتخب قابل رند: " + plan.Count + "\nنمونه: " + plan[0].Item2 + " → " + plan[0].Item3 + "\nفقط همین برچسب‌ها تغییر کنند؟", "تأیید رند", MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return;
            int changed = 0;
            dynamic doc = _acad.Doc;
            bool undo = false;
            try
            {
                doc.StartUndoMark(); undo = true;
                foreach (var entry in plan)
                {
                    try
                    {
                        if (!_acad.IsAppLabel(entry.Item1)) continue;
                        var data = _acad.ReadLabelByHandle(entry.Item1);
                        if (data == null || data[1] != entry.Item2) continue;
                        if (_acad.UpdateLabelByHandle(entry.Item1, entry.Item3, data[2])) changed++;
                    }
                    catch (Exception ex) { Log.Write("Round: " + ex.Message); }
                }
            }
            finally { if (undo) doc.EndUndoMark(); }
            Info(changed + " برچسب رند شد؛ " + (plan.Count - changed) + " مورد تغییر نکرد.");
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

        void TextToMText()
        {
            if (!RequireAcad()) return;
            SelectInAcad();
            var items = _acad.PickTexts("TEXT");
            int n = 0;
            foreach (var it in items)
            {
                try
                {
                    dynamic e = _acad.Doc.HandleToObject(it.Handle);
                    _acad.CreateText(it.Raw, it.Position, it.Height);
                    e.Delete();
                    n++;
                }
                catch { }
            }
            Info(n + " متن تبدیل شد.");
        }

        void MTextToText()
        {
            if (!RequireAcad()) return;
            SelectInAcad();
            var items = _acad.PickTexts("MTEXT");
            int n = 0;
            foreach (var it in items)
            {
                try
                {
                    dynamic e = _acad.Doc.HandleToObject(it.Handle);
                    var lines = it.Raw.Replace("\\P", "\n").Split('\n');
                    double y = it.Y;
                    foreach (var line in lines)
                    {
                        if (string.IsNullOrWhiteSpace(line)) continue;
                        _acad.CreateText(line.Trim(), new Vec3(it.X, y, 0), it.Height);
                        y -= it.Height * 1.6;
                        n++;
                    }
                    e.Delete();
                }
                catch { }
            }
            Info(n + " خط ساخته شد.");
        }
    }
}
