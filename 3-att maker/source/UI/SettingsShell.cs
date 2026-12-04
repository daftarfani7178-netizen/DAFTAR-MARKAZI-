using System;
using System.Collections.Generic;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using AttributeMakerApp.Core;

namespace AttributeMakerApp.UI
{
    /// <summary>
    /// پوستهٔ یکپارچهٔ تنظیمات: ناوبری کنارصفحه + کارتهای مرتب + ذخیرهٔ متمرکز.
    /// </summary>
    public class SettingsShell : Form
    {
        const int WM_NCLBUTTONDOWN = 0xA1;
        const int HTCAPTION = 0x2;

        [DllImport("user32.dll")] static extern bool ReleaseCapture();
        [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr hWnd, int msg, int wParam, int lParam);

        readonly AmSettings _s;
        readonly Panel _host;
        readonly List<FormBase> _pages = new List<FormBase>();
        readonly List<Theme.Nav> _navs = new List<Theme.Nav>();
        readonly Label _pageTitle, _pageSub;
        Label _saved;
        FormBase _current;

        static readonly string[] Titles =
        {
            "میلگرد طولی", "دورگیر و سنجاقی", "خم", "رندسازی", "برچسب", "اتریبیوت ها"
        };
        static readonly string[] Subs =
        {
            "واحد، قلاب، وصله و نمادها",
            "کاور، محدوده و کد شکل عرضی",
            "جدول خم ۹۰، ۱۳۵ و ۱۸۰ درجه",
            "تبدیل بازهٔ طول به مقدار محاسبه",
            "مقیاس، ارتفاع و محل برچسب",
            "انتخاب مدل بلاک برای درج اتریبیوت"
        };
        static readonly string[] Kinds =
        {
            "bar", "stirrup", "hook", "grid", "tag", "bubble"
        };

        public bool ApplyLabelToSelection { get; private set; }

        public SettingsShell(AmSettings s, int page = 0)
        {
            _s = s;
            for (int i = 0; i < Titles.Length; i++) _pages.Add(null);

            AutoScaleDimensions = new SizeF(96F, 96F);
            AutoScaleMode = AutoScaleMode.Dpi;
            FormBorderStyle = FormBorderStyle.None;
            StartPosition = FormStartPosition.CenterScreen;
            ClientSize = new Size(1120, 760);
            MinimumSize = new Size(980, 680);
            BackColor = Theme.Bg;
            Font = Theme.F(9f);
            ForeColor = Theme.Txt;
            RightToLeft = RightToLeft.Yes;
            RightToLeftLayout = true;
            Text = "تنظیمات";
            ShowInTaskbar = false;
            DoubleBuffered = true;

            var content = new Panel { Dock = DockStyle.Fill, BackColor = Theme.Bg };
            _host = new Panel
            {
                Dock = DockStyle.Fill,
                BackColor = Theme.Bg,
                Padding = new Padding(8, 4, 8, 8),
                AutoScroll = true
            };

            var header = new Panel { Dock = DockStyle.Top, Height = 90, BackColor = Theme.Bg, Padding = new Padding(28, 18, 28, 8) };
            header.Paint += (a, b) =>
            {
                using (var p = new Pen(Theme.Line))
                    b.Graphics.DrawLine(p, 0, header.Height - 1, header.Width, header.Height - 1);
            };
            HookDrag(header);

            _pageTitle = new Label
            {
                Text = "تنظیمات",
                Dock = DockStyle.Top,
                Height = 34,
                Font = Theme.F(15f, FontStyle.Bold),
                ForeColor = Theme.Txt,
                BackColor = Color.Transparent,
                TextAlign = ContentAlignment.MiddleLeft
            };
            _pageSub = new Label
            {
                Text = "",
                Dock = DockStyle.Top,
                Height = 22,
                Font = Theme.F(8.8f),
                ForeColor = Theme.Muted,
                BackColor = Color.Transparent,
                TextAlign = ContentAlignment.MiddleLeft
            };
            HookDrag(_pageTitle);
            HookDrag(_pageSub);
            header.Controls.Add(_pageSub);
            header.Controls.Add(_pageTitle);

            content.Controls.Add(_host);
            content.Controls.Add(header);

            Controls.Add(content);
            Controls.Add(BuildSidebar());
            Controls.Add(BuildWindowStrip());

            Shown += (s, e) =>
            {
                PerformLayout();
                ResetScroll(this);
            };
            ShowPage(page < 0 || page >= Titles.Length ? 0 : page);
        }

        Control BuildSidebar()
        {
            var side = new Panel { Dock = DockStyle.Right, Width = 252, BackColor = Theme.Panel2 };
            side.Paint += (a, b) =>
            {
                using (var p = new Pen(Theme.Line))
                    b.Graphics.DrawLine(p, 0, 0, 0, side.Height);
            };

            var brand = new Panel { Dock = DockStyle.Top, Height = 88, BackColor = Theme.Panel2 };
            HookDrag(brand);
            var mark = new Theme.BrandMark { Size = new Size(42, 42), Location = new Point(204, 24) };
            HookDrag(mark);
            var t1 = new Label
            {
                Text = "تنظیمات برنامه",
                ForeColor = Theme.Txt,
                Font = Theme.F(10.5f, FontStyle.Bold),
                AutoSize = false,
                Height = 22,
                Width = 148,
                Location = new Point(12, 24),
                TextAlign = ContentAlignment.MiddleRight,
                BackColor = Color.Transparent
            };
            var t2 = new Label
            {
                Text = "ATTRIBUTE MAKER",
                ForeColor = Theme.Dim,
                Font = Theme.F(8f),
                AutoSize = false,
                Height = 18,
                Width = 148,
                Location = new Point(12, 46),
                TextAlign = ContentAlignment.MiddleRight,
                BackColor = Color.Transparent
            };
            brand.Controls.Add(t2);
            brand.Controls.Add(t1);
            brand.Controls.Add(mark);

            var navHost = new Panel { Dock = DockStyle.Top, Height = Titles.Length * 50, BackColor = Theme.Panel2, Padding = new Padding(0, 6, 0, 0) };
            for (int i = Titles.Length - 1; i >= 0; i--)
            {
                int idx = i;
                var nav = new Theme.Nav
                {
                    Text = Titles[i],
                    Kind = Kinds[i],
                    Dock = DockStyle.Top,
                    Height = 50
                };
                nav.Click += (a, b) => ShowPage(idx);
                _navs.Insert(0, nav);
                navHost.Controls.Add(nav);
            }

            var footer = new Panel { Dock = DockStyle.Bottom, Height = 138, BackColor = Theme.Panel2, Padding = new Padding(14, 10, 14, 12) };
            _saved = new Label
            {
                Text = "",
                Dock = DockStyle.Bottom,
                Height = 20,
                Font = Theme.F(8f),
                ForeColor = Theme.Green,
                BackColor = Color.Transparent,
                TextAlign = ContentAlignment.MiddleCenter
            };
            var close = new Theme.Btn { Text = "بستن", Dock = DockStyle.Top, Height = 36, Ghost = true, Radius = 9 };
            close.Click += (a, b) => { SaveAll(); DialogResult = DialogResult.OK; Close(); };
            var save = new Theme.Btn { Text = "ذخیرهٔ تنظیمات", Dock = DockStyle.Top, Height = 40, Accent = true, Radius = 10 };
            save.Click += (a, b) => SaveAll();
            footer.Controls.Add(_saved);
            footer.Controls.Add(close);
            footer.Controls.Add(save);

            side.Controls.Add(navHost);
            side.Controls.Add(brand);
            side.Controls.Add(footer);
            return side;
        }

        Control BuildWindowStrip()
        {
            var win = new Panel { Dock = DockStyle.Top, Height = 34, BackColor = Theme.Panel2 };
            var x = new Theme.Btn { Text = "✕", Dock = DockStyle.Right, Width = 46, Radius = 0, Font = Theme.F(10f), ForeColor = Theme.Muted };
            x.Click += (a, b) => { SaveAll(); DialogResult = DialogResult.Cancel; Close(); };
            var min = new Theme.Btn { Text = "—", Dock = DockStyle.Right, Width = 46, Radius = 0, Font = Theme.F(10f, FontStyle.Bold), ForeColor = Theme.Muted };
            min.Click += (a, b) => WindowState = FormWindowState.Minimized;
            win.Controls.Add(x);
            win.Controls.Add(min);
            win.BringToFront();
            return win;
        }

        void HookDrag(Control c)
        {
            c.MouseDown += (a, b) =>
            {
                if (b.Button != MouseButtons.Left || WindowState == FormWindowState.Maximized) return;
                ReleaseCapture();
                SendMessage(Handle, WM_NCLBUTTONDOWN, HTCAPTION, 0);
            };
        }

        FormBase PageAt(int index)
        {
            if (_pages[index] != null) return _pages[index];

            FormBase p;
            switch (index)
            {
                case 1: p = new KhamootForm(_s); break;
                case 2: p = new BendForm(_s); break;
                case 3: p = new RoundForm(_s); break;
                case 4: p = new LabelForm(_s); break;
                case 5: p = new AttributesForm(_s); break;
                default: p = new MilgerdForm(_s); break;
            }

            if (p is LabelForm label)
                label.ApplyRequested += () => ApplyLabelToSelection = true;

            p.PrepareForEmbedding();
            _pages[index] = p;
            return p;
        }

        void ShowPage(int index)
        {
            if (_current != null) _current.Visible = false;

            var p = PageAt(index);
            if (p.Parent == null) _host.Controls.Add(p);
            p.Visible = true;
            _current = p;

            for (int i = 0; i < _navs.Count; i++) _navs[i].Active = i == index;
            _pageTitle.Text = Titles[index];
            _pageSub.Text = Subs[index];
            _saved.Text = "";
            PerformLayout();
            ResetScroll(this);
        }

        static void ResetScroll(Control root)
        {
            var p = root as Panel;
            if (p != null && p.AutoScroll) p.AutoScrollPosition = Point.Empty;
            foreach (Control c in root.Controls) ResetScroll(c);
        }

        void SaveAll()
        {
            foreach (var p in _pages)
            {
                if (p == null) continue;
                try { p.SaveSettings(); }
                catch (Exception ex) { _saved.ForeColor = Theme.Red; _saved.Text = "خطا: " + ex.Message; return; }
            }
            _saved.ForeColor = Theme.Green;
            _saved.Text = "ذخیره شد";
        }
    }
}
