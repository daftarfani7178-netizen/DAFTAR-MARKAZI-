using System;
using System.Collections.Generic;
using System.Drawing;
using System.Windows.Forms;
using AttributeMakerApp.Core;

namespace AttributeMakerApp.UI
{
    internal static class Fb
    {
        /// <summary>.container کارت fields که خودش میشکند و مرتب میچیند.</summary>
        public static FlowLayoutPanel Fields()
        {
            return new FlowLayoutPanel
            {
                Dock = DockStyle.Top,
                AutoSize = true,
                AutoSizeMode = AutoSizeMode.GrowAndShrink,
                FlowDirection = FlowDirection.LeftToRight,
                WrapContents = true,
                RightToLeft = RightToLeft.Yes,
                BackColor = Color.Transparent,
                Margin = new Padding(0),
                Padding = new Padding(0)
            };
        }

        /// <summary>کارت تنظیمات با سربرگ آیکون دار و بدنهٔ خودش.</summary>
        public static Theme.Card Section(string title, string sub, string icon, Control body, Control actions = null)
        {
            var card = new Theme.Card
            {
                Dock = DockStyle.Top,
                AutoSize = true,
                AutoSizeMode = AutoSizeMode.GrowAndShrink,
                Margin = new Padding(0, 0, 0, 14),
                Padding = new Padding(0)
            };

            var head = new Panel { Dock = DockStyle.Top, Height = 66, BackColor = Color.Transparent, Margin = new Padding(0) };
            head.Controls.Add(new Theme.SectionHead
            {
                Title = title,
                Sub = sub,
                Kind = icon,
                Dock = DockStyle.Fill
            });

            if (actions != null)
            {
                actions.Dock = DockStyle.Left;
                head.Controls.Add(actions);
            }

            body.Dock = DockStyle.Top;
            body.Margin = new Padding(16, 6, 16, 16);
            card.Controls.Add(body);
            card.Controls.Add(head);
            return card;
        }

        /// <summary>یک فیلد: برچسب بالا، ورودیوسط، راهنمای اختیاری پائین.</summary>
        public static Panel Field(string label, Control input, string hint = "", int width = 302)
        {
            var p = new Panel
            {
                Width = width,
                Height = string.IsNullOrEmpty(hint) ? 70 : 88,
                Margin = new Padding(6, 4, 6, 4),
                BackColor = Color.Transparent
            };

            StyleInput(input);
            input.Dock = DockStyle.Fill;
            input.Margin = new Padding(0, 2, 0, 0);
            p.Controls.Add(input);

            if (!string.IsNullOrEmpty(hint))
                p.Controls.Add(new Label
                {
                    Text = hint,
                    Dock = DockStyle.Bottom,
                    Height = 18,
                    Font = Theme.F(7.8f),
                    ForeColor = Theme.Dim,
                    TextAlign = ContentAlignment.MiddleRight,
                    BackColor = Color.Transparent,
                    Margin = new Padding(0)
                });

            p.Controls.Add(new Label
            {
                Text = label,
                Dock = DockStyle.Top,
                Height = 20,
                Font = Theme.F(8.6f),
                ForeColor = Theme.Muted,
                TextAlign = ContentAlignment.MiddleRight,
                BackColor = Color.Transparent,
                Margin = new Padding(0)
            });
            return p;
        }

        public static Control Pair(Control main, Control side, int sideWidth = 108)
        {
            var p = new TableLayoutPanel
            {
                Dock = DockStyle.Fill,
                ColumnCount = 2,
                RowCount = 1,
                RightToLeft = RightToLeft.Yes,
                Margin = new Padding(0)
            };
            p.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
            p.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, sideWidth));
            p.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
            main.Dock = DockStyle.Fill;
            side.Dock = DockStyle.Fill;
            p.Controls.Add(main, 0, 0);
            p.Controls.Add(side, 1, 0);
            return p;
        }

        public static void StyleInput(Control c)
        {
            c.Font = Theme.F(10f);
            c.ForeColor = Theme.Txt;
            if (c is ComboBox) c.BackColor = Color.FromArgb(10, 18, 32);
            else if (c is TextBox || c is NumericUpDown) c.BackColor = Color.FromArgb(10, 18, 32);
        }

        public static Label Hint(string text)
        {
            return new Label
            {
                Text = text,
                Dock = DockStyle.Top,
                Height = 22,
                Font = Theme.F(8.2f),
                ForeColor = Theme.Dim,
                TextAlign = ContentAlignment.MiddleRight,
                BackColor = Color.Transparent,
                Margin = new Padding(0, 0, 0, 6)
            };
        }

        public static NumericBox Num(double v, int decimals = 2, double max = 1000000)
        {
            return new NumericBox(v, decimals, max);
        }

        public static Combo Cmb(params string[] items)
        {
            var c = new Combo();
            c.Items.AddRange(items);
            if (c.Items.Count > 0) c.SelectedIndex = 0;
            Fb.StyleInput(c);
            return c;
        }

        public static Theme.Check Chk(string text, bool v)
        {
            return new Theme.Check { Text = text, Checked = v, AutoSize = false, Height = 30, Dock = DockStyle.Fill };
        }

        public static TextBox Txt(string v)
        {
            var t = new TextBox { Text = v ?? "" };
            Fb.StyleInput(t);
            return t;
        }

        public static Theme.Btn Btn(string text, bool accent = false, bool ghost = false)
        {
            return new Theme.Btn
            {
                Text = text,
                Accent = accent,
                Ghost = ghost,
                Height = 34,
                Radius = 9,
                Font = Theme.F(9.2f, accent ? FontStyle.Bold : FontStyle.Regular)
            };
        }
    }

    public class NumericBox : NumericUpDown
    {
        public NumericBox(double v, int dec, double max)
        {
            DecimalPlaces = dec;
            Maximum = (decimal)max;
            Minimum = 0;
            Increment = dec == 0 ? 1 : 0.5m;
            Value = (decimal)Math.Min(Math.Max(v, 0), max);
            ThousandsSeparator = false;
            TextAlign = HorizontalAlignment.Right;
            Font = Theme.F(10f);
            ForeColor = Theme.Txt;
            BackColor = Color.FromArgb(10, 18, 32);
        }
    }

    public class Combo : ComboBox
    {
        public Combo()
        {
            DropDownStyle = ComboBoxStyle.DropDownList;
            Font = Theme.F(10f);
            ForeColor = Theme.Txt;
            BackColor = Color.FromArgb(10, 18, 32);
        }
        public string Val { get { return SelectedItem == null ? "" : SelectedItem.ToString(); } set { SelectedItem = value; } }
    }

    public class FormBase : Form
    {
        protected readonly AmSettings S;
        protected Button Ok;
        Panel _titleBar, _footer;
        bool _embedded;

        protected FormBase(AmSettings s, string title)
        {
            S = s;
            Text = title;
            RightToLeft = RightToLeft.Yes;
            RightToLeftLayout = true;
            Font = Theme.F(9f);
            BackColor = Theme.Bg;
            ForeColor = Theme.Txt;
            StartPosition = FormStartPosition.CenterScreen;
            FormBorderStyle = FormBorderStyle.None;
            MaximizeBox = false;
            MinimizeBox = false;
            ShowInTaskbar = false;
            ClientSize = new Size(900, 620);
        }

        /// <summary>فرم را به صفحهای قابل جاسازی در پوستهٔ تنظیمات تبدیل میکند.</summary>
        public void PrepareForEmbedding()
        {
            _embedded = true;
            TopLevel = false;
            FormBorderStyle = FormBorderStyle.None;
            ShowInTaskbar = false;
            StartPosition = FormStartPosition.Manual;
            Dock = DockStyle.Fill;
            BackColor = Theme.Bg;
        }

        /// <summary>همان کاری را که دکمهٔ OK میکرد انجام میدهد، بدون بستهشدن فرم.</summary>
        public virtual void SaveSettings()
        {
            try { if (Ok != null) Ok.PerformClick(); }
            catch { }
        }

        [System.Runtime.InteropServices.DllImport("user32.dll")]
        static extern bool ReleaseCapture();

        [System.Runtime.InteropServices.DllImport("user32.dll")]
        static extern IntPtr SendMessage(IntPtr hWnd, int msg, int wParam, int lParam);

        /// <summary>سربرگ سفارشی، چون قاب پنجرهٔ ویندوز روشن است و با تم تیره نمی‌خواند.</summary>
        void BuildTitleBar()
        {
            _titleBar = new Panel { Dock = DockStyle.Top, Height = 46, BackColor = Theme.Panel2 };

            var t = new Label
            {
                Text = Text,
                ForeColor = Theme.Txt,
                Font = Theme.F(9.5f, FontStyle.Bold),
                Dock = DockStyle.Fill,
                TextAlign = ContentAlignment.MiddleRight,
                Padding = new Padding(0, 0, 56, 0),
                BackColor = Color.Transparent
            };

            var win = new Panel { Dock = DockStyle.Right, Width = 88, BackColor = Theme.Panel2 };
            var close = new Theme.Btn
            {
                Text = "✕",
                Dock = DockStyle.Right,
                Width = 44,
                Radius = 0,
                Font = Theme.F(10f),
                ForeColor = Theme.Muted
            };
            close.Click += (a, b) => { DialogResult = DialogResult.Cancel; Close(); };

            var min = new Theme.Btn
            {
                Text = "—",
                Dock = DockStyle.Right,
                Width = 44,
                Radius = 0,
                Font = Theme.F(10f, FontStyle.Bold),
                ForeColor = Theme.Muted
            };
            min.Click += (a, b) => WindowState = FormWindowState.Minimized;

            win.Controls.Add(close);
            win.Controls.Add(min);

            Action drag = () =>
            {
                ReleaseCapture();
                SendMessage(Handle, 0xA1, 0x2, 0);
            };
            _titleBar.MouseDown += (a, b) => { if (b.Button == MouseButtons.Left) drag(); };
            t.MouseDown += (a, b) => { if (b.Button == MouseButtons.Left) drag(); };

            _titleBar.Controls.Add(t);
            _titleBar.Controls.Add(win);
            _titleBar.Paint += (a, b) =>
            {
                using (var pen = new Pen(Theme.Line))
                    b.Graphics.DrawLine(pen, 0, _titleBar.Height - 1, _titleBar.Width, _titleBar.Height - 1);
            };
        }

        protected override void OnLoad(EventArgs e)
        {
            base.OnLoad(e);
            Theme.Apply(this);
            BackColor = Theme.Bg;

            if (!_embedded && _titleBar == null)
            {
                BuildTitleBar();
                Controls.Add(_titleBar);
            }
            if (_footer != null) _footer.Visible = !_embedded;
        }

        protected Panel Buttons()
        {
            var p = new Panel { Dock = DockStyle.Bottom, Height = 52, Padding = new Padding(0, 6, 0, 6) };
            var ok = new Theme.Btn { Text = "ذخیره", Dock = DockStyle.Left, Width = 122, Accent = true };
            Ok = ok;
            var cancel = new Theme.Btn { Text = "بستن", Dock = DockStyle.Left, Width = 100, Ghost = true };
            p.Controls.Add(cancel);
            p.Controls.Add(ok);
            AcceptButton = ok;
            CancelButton = cancel;
            _footer = p;
            return p;
        }
    }

    public class MilgerdForm : FormBase
    {
        Combo unit, bent, lapMode, lpos, lenUnit;
        Theme.Check wholeDrawing;
        NumericBox hookFactor, over12, lapFixed, lapMin, fc, fy, psi, linkMin, linkMax, countFactor, colR, colL;
        Theme.Check over12On, secAuto, symAuto;
        TextBox secSym, rebarSym, mulSym, spSym, lenSym;
        TextBox txtStraight, txtOneEnd, txtTwoEnd;

        public MilgerdForm(AmSettings s, int openTab = -1) : base(s, "تنظیمات میلگرد طولی")
        {
            var c = s.LongBar;
            var host = new Panel { Dock = DockStyle.Fill, AutoScroll = true, Padding = new Padding(4, 4, 4, 0) };

            var f1 = Fb.Fields();
            unit = Fb.Cmb("mm", "cm", "m"); unit.Val = c.Unit;
            lenUnit = Fb.Cmb("mm", "cm", "m"); lenUnit.Val = string.IsNullOrWhiteSpace(c.LengthUnit) ? "mm" : c.LengthUnit;
            countFactor = Fb.Num(c.CountFactor, 2);
            colR = Fb.Num(c.ColumnRangeRight, 0);
            colL = Fb.Num(c.ColumnRangeLeft, 0);
            wholeDrawing = Fb.Chk("خواندن کل نقشه", c.WholeDrawing);
            f1.Controls.Add(Fb.Field("واحد طول میلگرد در نقشه", unit, "واحدی که اعداد نقشه با آن نوشته شدهاند"));
            f1.Controls.Add(Fb.Field("واحد اعداد L= وقتی واحد نوشته نشده", lenUnit, "معمولاً mm یا cm"));
            f1.Controls.Add(Fb.Field("ضریب تعداد", countFactor, "هر تعداد یافتهشده × این مقدار"));
            f1.Controls.Add(Fb.Field("محدوده تشخیص ستون — از راست", colR));
            f1.Controls.Add(Fb.Field("محدوده تشخیص ستون — از چپ", colL));
            f1.Controls.Add(Fb.Field("حالت خواندن", wholeDrawing, "روشن = بدون انتخاب دستی، کل نقشه خوانده میشود"));
            var s1 = Fb.Section("واحدها و خواندن نقشه", "پایهٔ تفسیر متنهای نقشه", "gear", f1);

            var f2 = Fb.Fields();
            bent = Fb.Cmb("یک سر خم", "دو سر خم"); bent.SelectedIndex = c.BentMode == "one" ? 0 : 1;
            hookFactor = Fb.Num(c.HookFactor, 1);
            f2.Controls.Add(Fb.Field("تبدیل به میلگرد خمدار", bent, "کدام سرها خم شوند"));
            f2.Controls.Add(Fb.Field("طول قلاب", hookFactor, "× قطر میلگرد"));
            var s2 = Fb.Section("قلاب و خم", "طول اضافهشده به دو سر میلگرد", "hook", f2);

            var f3 = Fb.Fields();
            over12On = Fb.Chk("وصله بیش از ۱۲ متر فعال", c.Over12Enabled);
            over12 = Fb.Num(c.Over12ThresholdM, 2);
            lapMode = Fb.Cmb("مقدار ثابت", "روابط مبحث ۹"); lapMode.SelectedIndex = c.LapMode == "fixed" ? 0 : 1;
            lapFixed = Fb.Num(c.LapFixedCm, 1);
            lapMin = Fb.Num(c.LapMinCm, 1);
            fc = Fb.Num(c.Fc, 1);
            fy = Fb.Num(c.Fy, 1);
            psi = Fb.Num(c.PsiFactor, 2, 100);
            f3.Controls.Add(Fb.Field("فعال باشد", over12On));
            f3.Controls.Add(Fb.Field("آستانه طول", over12, "متر"));
            f3.Controls.Add(Fb.Field("روش محاسبه طول وصله", lapMode));
            f3.Controls.Add(Fb.Field("طول وصله ثابت", lapFixed, "cm"));
            f3.Controls.Add(Fb.Field("حداقل طول وصله", lapMin, "cm"));
            f3.Controls.Add(Fb.Field("F'c", fc, "kg/cm²"));
            f3.Controls.Add(Fb.Field("Fy", fy, "kg/cm²"));
            f3.Controls.Add(Fb.Field("ضریب ψeψs/λ", psi));
            var s3 = Fb.Section("وصلهٔ بیش از ۱۲ متر", "محاسبهٔ طول وصله هنگام تجاوز از آستانه", "plus", f3);

            var f4 = Fb.Fields();
            rebarSym = Fb.Txt(c.RebarSymbol);
            symAuto = Fb.Chk("تشخیص خودکار", c.RebarSymbolAuto);
            secSym = Fb.Txt(c.SectionCountSymbol);
            secAuto = Fb.Chk("تشخیص خودکار", c.SectionCountAuto);
            mulSym = Fb.Txt(c.MulSymbol);
            spSym = Fb.Txt(c.SpacingSymbol);
            lenSym = Fb.Txt(c.LengthSymbol);
            lpos = Fb.Cmb("تشخیص خودکار", "ابتدا متن", "اواسط متن"); lpos.SelectedIndex = c.LPosMode == "auto" ? 0 : (c.LPosMode == "start" ? 1 : 2);
            linkMin = Fb.Num(c.LinkMinFactor, 1);
            linkMax = Fb.Num(c.LinkMaxFactor, 1);
            f4.Controls.Add(Fb.Field("نماد میلگرد", rebarSym));
            f4.Controls.Add(Fb.Field("", symAuto));
            f4.Controls.Add(Fb.Field("نماد تعداد تیپ", secSym));
            f4.Controls.Add(Fb.Field("", secAuto));
            f4.Controls.Add(Fb.Field("نماد ضریب (X)", mulSym));
            f4.Controls.Add(Fb.Field("نماد فاصله (@)", spSym));
            f4.Controls.Add(Fb.Field("نماد طول (L=)", lenSym));
            f4.Controls.Add(Fb.Field("موقعیت L=", lpos));
            f4.Controls.Add(Fb.Field("حداقل فاصله متن", linkMin, "× ارتفاع متن"));
            f4.Controls.Add(Fb.Field("حداکثر فاصله متن", linkMax, "× ارتفاع متن"));
            var s4 = Fb.Section("نمادها و فاصلهٔ برچسبها", "از متنهای غیراستاندارد نقشه هم خوانده میشود", "tag", f4);

            var f5 = Fb.Fields();
            txtStraight = Fb.Txt(s.Shapes.Straight);
            txtOneEnd = Fb.Txt(s.Shapes.OneEnd);
            txtTwoEnd = Fb.Txt(s.Shapes.TwoEnd);
            f5.Controls.Add(Fb.Field("میلگرد ساده (دو سر ساده)", txtStraight));
            f5.Controls.Add(Fb.Field("یک سر خم", txtOneEnd));
            f5.Controls.Add(Fb.Field("دو سر خم", txtTwoEnd));
            var s5 = Fb.Section("کد شکلها", "مقداری که در اتریبیوت کد شکل نوشته میشود", "text", f5);

            host.Controls.Add(s5);
            host.Controls.Add(s4);
            host.Controls.Add(s3);
            host.Controls.Add(s2);
            host.Controls.Add(s1);

            Controls.Add(host);
            Controls.Add(Buttons());
            Ok.Click += (s2, e) => SaveAll();
        }

        void SaveAll()
        {
            var c = S.LongBar;
            c.Unit = unit.Val;
            c.BentMode = bent.SelectedIndex == 0 ? "one" : "two";
            c.HookFactor = (double)hookFactor.Value;
            c.CountFactor = (double)countFactor.Value;
            c.ColumnRangeRight = (int)colR.Value;
            c.ColumnRangeLeft = (int)colL.Value;
            c.Over12Enabled = over12On.Checked;
            c.Over12ThresholdM = (double)over12.Value;
            c.LapMode = lapMode.SelectedIndex == 0 ? "fixed" : "mabhas9";
            c.LapFixedCm = (double)lapFixed.Value;
            c.LapMinCm = (double)lapMin.Value;
            c.Fc = (double)fc.Value;
            c.Fy = (double)fy.Value;
            c.PsiFactor = (double)psi.Value;
            c.RebarSymbol = rebarSym.Text;
            c.RebarSymbolAuto = symAuto.Checked;
            c.SectionCountSymbol = secSym.Text;
            c.SectionCountAuto = secAuto.Checked;
            c.MulSymbol = mulSym.Text;
            c.SpacingSymbol = spSym.Text;
            c.LengthSymbol = lenSym.Text;
            c.LPosMode = lpos.SelectedIndex == 0 ? "auto" : (lpos.SelectedIndex == 1 ? "start" : "middle");
            c.LengthUnit = lenUnit.Val;
            c.WholeDrawing = wholeDrawing.Checked;
            c.LinkMinFactor = (double)linkMin.Value;
            c.LinkMaxFactor = (double)linkMax.Value;
            S.Shapes.Straight = txtStraight.Text.Trim();
            S.Shapes.OneEnd = txtOneEnd.Text.Trim();
            S.Shapes.TwoEnd = txtTwoEnd.Text.Trim();
            S.Save();
        }
    }

    public class KhamootForm : FormBase
    {
        Combo type, axis, coverUnit, unit;
        NumericBox cover, region, typeCount;
        Theme.Check useLayer;
        TextBox layer;
        TextBox txtStirrup, txtCrosstie, txtCrosstie90;

        public KhamootForm(AmSettings s) : base(s, "تنظیمات دورگیر و سنجاقی")
        {
            var c = s.Stirrup;
            var host = new Panel { Dock = DockStyle.Fill, AutoScroll = true, Padding = new Padding(4, 4, 4, 0) };

            var f1 = Fb.Fields();
            unit = Fb.Cmb("mm", "cm", "m"); unit.Val = s.LongBar.Unit;
            type = Fb.Cmb("ستون", "تیر"); type.SelectedIndex = c.ElementType == "column" ? 0 : 1;
            cover = Fb.Num(c.CoverCm, 1);
            coverUnit = Fb.Cmb("mm", "cm", "m");
            coverUnit.SelectedItem = string.IsNullOrEmpty(c.CoverUnit) ? "cm" : c.CoverUnit;
            if (coverUnit.SelectedIndex < 0) coverUnit.SelectedIndex = 1;
            region = Fb.Num(c.RegionHeightCm, 1);
            typeCount = Fb.Num(c.TypeCount, 1);
            axis = Fb.Cmb("دایره", "بیضی"); axis.SelectedIndex = c.AxisShape == "circle" ? 0 : 1;
            f1.Controls.Add(Fb.Field("واحد نقشه", unit));
            f1.Controls.Add(Fb.Field("نوع نقشه", type));
            f1.Controls.Add(Fb.Field("کاور میلگردهای عرضی", Fb.Pair(cover, coverUnit, 100), "واحد کاور را جداگانه انتخاب کنید"));
            f1.Controls.Add(Fb.Field("ارتفاع محدودهٔ تیر", region, "cm"));
            f1.Controls.Add(Fb.Field("تعداد تیپ مشابه تیر", typeCount));
            f1.Controls.Add(Fb.Field("دایرههای آکس بندی", axis));
            var s1 = Fb.Section("تنظیمات هندسی", "نوع عضو، کاور و محدودهٔ تشخیص", "circle", f1);

            var f2 = Fb.Fields();
            useLayer = Fb.Chk("محدود به لایه", c.UseLayer);
            layer = Fb.Txt(c.LayerName);
            f2.Controls.Add(Fb.Field("تشخیص خاموت فقط از لایه", useLayer));
            f2.Controls.Add(Fb.Field("نام لایه", layer, "وقتی گزینهٔ بالا فعال باشد"));
            var s2 = Fb.Section("لایه و تشخیص", "اگر متن خاموت در لایهٔ مشخصی است", "list", f2);

            var f3 = Fb.Fields();
            txtStirrup = Fb.Txt(s.Shapes.Stirrup);
            txtCrosstie = Fb.Txt(s.Shapes.Crosstie);
            txtCrosstie90 = Fb.Txt(s.Shapes.Crosstie90);
            f3.Controls.Add(Fb.Field("خاموت / دورگیر", txtStirrup));
            f3.Controls.Add(Fb.Field("سنجاقی — دو سر ۱۳۵", txtCrosstie));
            f3.Controls.Add(Fb.Field("سنجاقی — یک سر ۹۰ و یک سر ۱۳۵", txtCrosstie90));
            var s3 = Fb.Section("کد شکلها", "مقداری که در اتریبیوت کد شکل نوشته میشود", "text", f3);

            host.Controls.Add(s3);
            host.Controls.Add(s2);
            host.Controls.Add(s1);

            Controls.Add(host);
            Controls.Add(Buttons());

            Ok.Click += (s2, e) =>
            {
                S.LongBar.Unit = unit.Val;
                c.ElementType = type.SelectedIndex == 0 ? "column" : "beam";
                c.CoverCm = (double)cover.Value;
                c.CoverUnit = coverUnit.Val;
                c.RegionHeightCm = (double)region.Value;
                c.TypeCount = (double)typeCount.Value;
                c.AxisShape = axis.SelectedIndex == 0 ? "circle" : "ellipse";
                c.UseLayer = useLayer.Checked;
                c.LayerName = layer.Text;
                S.Shapes.Stirrup = txtStirrup.Text.Trim();
                S.Shapes.Crosstie = txtCrosstie.Text.Trim();
                S.Shapes.Crosstie90 = txtCrosstie90.Text.Trim();
                S.Save();
            };
        }
    }

    public class RoundForm : FormBase
    {
        readonly DataGridView dgv;

        public RoundForm(AmSettings s) : base(s, "رندسازی طول میلگرد")
        {
            var host = new Panel { Dock = DockStyle.Fill, AutoScroll = true, Padding = new Padding(4, 4, 4, 0) };

            var gridHost = new Panel { Dock = DockStyle.Fill, Height = 360 };
            gridHost.Controls.Add(Fb.Hint("مقادیر میلگرد را بر اساس بازهٔ طول، به مقدار دلخواه تغییر میدهد."));

            dgv = new DataGridView
            {
                Dock = DockStyle.Fill,
                AllowUserToAddRows = true,
                AllowUserToDeleteRows = true,
                AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill,
                RightToLeft = RightToLeft.Yes,
                RowHeadersVisible = false,
                Font = Theme.F(9.5f)
            };
            dgv.RowTemplate.Height = 30;
            dgv.ColumnHeadersHeight = 34;
            dgv.Columns.Add("from", "از (متر)");
            dgv.Columns.Add("to", "تا (متر)");
            dgv.Columns.Add("in", "در نقشهها");
            dgv.Columns.Add("cons", "در نظر بگیر");

            foreach (var r in s.RoundRules)
                dgv.Rows.Add(r.FromM, r.ToM, r.InDrawingM, r.ConsiderM);
            gridHost.Controls.Add(dgv);

            var actions = new FlowLayoutPanel
            {
                Width = 250,
                Height = 36,
                FlowDirection = FlowDirection.RightToLeft,
                WrapContents = false,
                BackColor = Color.Transparent,
                Margin = new Padding(0)
            };
            var def = Fb.Btn("پیشفرض", ghost: true); def.Width = 104; def.Margin = new Padding(3, 0, 3, 0);
            var clr = Fb.Btn("پاک کردن", ghost: true); clr.Width = 124; clr.Margin = new Padding(3, 0, 3, 0);
            def.Click += (a, b) =>
            {
                dgv.Rows.Clear();
                foreach (var r in RoundRule.Defaults()) dgv.Rows.Add(r.FromM, r.ToM, r.InDrawingM, r.ConsiderM);
            };
            clr.Click += (a, b) => dgv.Rows.Clear();
            actions.Controls.Add(def);
            actions.Controls.Add(clr);

            host.Controls.Add(Fb.Section("جدول رندسازی", "بازهٔ طول → مقداری که در محاسبه لحاظ شود", "grid", gridHost, actions));
            Controls.Add(host);
            Controls.Add(Buttons());

            Ok.Click += (s2, e) =>
            {
                var list = new List<RoundRule>();
                foreach (DataGridViewRow row in dgv.Rows)
                {
                    if (row.IsNewRow) continue;
                    double f, t, i2, c2;
                    if (!BendForm.TryDouble(row.Cells[0].Value, out f)) continue;
                    if (!BendForm.TryDouble(row.Cells[1].Value, out t)) continue;
                    BendForm.TryDouble(row.Cells[2].Value, out i2);
                    BendForm.TryDouble(row.Cells[3].Value, out c2);
                    list.Add(new RoundRule { FromM = f, ToM = t, InDrawingM = i2, ConsiderM = c2 });
                }
                s.RoundRules = list;
                s.Save();
            };
        }
    }

    public class StirrupKindForm : Form
    {
        public string Code = "";

        public StirrupKindForm(ShapeMap m)
        {
            Text = "نوع میلگرد عرضی";
            RightToLeft = RightToLeft.Yes;
            RightToLeftLayout = true;
            Font = Theme.F(9f);
            BackColor = Theme.Bg;
            ForeColor = Theme.Txt;
            FormBorderStyle = FormBorderStyle.FixedDialog;
            StartPosition = FormStartPosition.CenterParent;
            MaximizeBox = false; MinimizeBox = false;
            ClientSize = new Size(340, 190);

            var r1 = new RadioButton { Text = "خاموت / دورگیر  (" + m.Stirrup + ")", Dock = DockStyle.Top, Height = 34, Checked = true, ForeColor = Theme.Txt, BackColor = Color.Transparent };
            var r2 = new RadioButton { Text = "سنجاقی — یک سر ۹۰، یک سر ۱۳۵  (" + m.Crosstie90 + ")", Dock = DockStyle.Top, Height = 34, ForeColor = Theme.Txt, BackColor = Color.Transparent };
            var r3 = new RadioButton { Text = "سنجاقی — دو سر ۱۳۵  (" + m.Crosstie + ")", Dock = DockStyle.Top, Height = 34, ForeColor = Theme.Txt, BackColor = Color.Transparent };

            var ok = new Theme.Btn { Text = "OK", DialogResult = DialogResult.OK, Dock = DockStyle.Left, Width = 100, Accent = true };
            var cancel = new Theme.Btn { Text = "بستن", DialogResult = DialogResult.Cancel, Dock = DockStyle.Left, Width = 80, Ghost = true };
            var bar = new Panel { Dock = DockStyle.Bottom, Height = 40 };
            bar.Controls.Add(cancel); bar.Controls.Add(ok);

            Controls.Add(r1); Controls.Add(r2); Controls.Add(r3); Controls.Add(bar);
            AcceptButton = ok; CancelButton = cancel;

            ok.Click += (s, e) =>
            {
                Code = r1.Checked ? m.Stirrup : (r2.Checked ? m.Crosstie90 : m.Crosstie);
            };
        }
    }

    public class ConvertTargetForm : Form
    {
        public bool OnTexts = false;

        public ConvertTargetForm(AmSettings s)
        {
            Text = "تبدیل به یک سر خم";
            RightToLeft = RightToLeft.Yes;
            RightToLeftLayout = true;
            Font = Theme.F(9f);
            BackColor = Theme.Bg;
            ForeColor = Theme.Txt;
            FormBorderStyle = FormBorderStyle.FixedDialog;
            StartPosition = FormStartPosition.CenterParent;
            MaximizeBox = false; MinimizeBox = false; ShowInTaskbar = false;
            ClientSize = new Size(430, 148);

            var r1 = new RadioButton
            {
                Text = "روی برچسب‌های موجود (اتریبیوت‌ها) — تغییر کد شکل",
                Dock = DockStyle.Top,
                Height = 36,
                Checked = true,
                ForeColor = Theme.Txt,
                BackColor = Color.Transparent
            };

            var hint = new Label
            {
                Text = "طول کل دست نمی‌خورد؛ فقط کد شکل و مقدار خم نوشته می‌شود.",
                Dock = DockStyle.Top,
                Height = 26,
                ForeColor = Theme.Dim,
                BackColor = Color.Transparent,
                Font = Theme.F(8.5f),
                TextAlign = ContentAlignment.MiddleCenter
            };

            var ok = new Theme.Btn { Text = "OK", DialogResult = DialogResult.OK, Dock = DockStyle.Left, Width = 100, Accent = true };
            var cancel = new Theme.Btn { Text = "بستن", DialogResult = DialogResult.Cancel, Dock = DockStyle.Left, Width = 80, Ghost = true };
            var bar = new Panel { Dock = DockStyle.Bottom, Height = 40 };
            bar.Controls.Add(cancel); bar.Controls.Add(ok);

            Controls.Add(hint); Controls.Add(r1); Controls.Add(bar);
            AcceptButton = ok; CancelButton = cancel;

            ok.Click += (s2, e) => { OnTexts = false; };
        }
    }

    public class BendForm : FormBase
    {
        DataGridView gLong90, gLong180, gStir90, gStir135, gStir180;

        public BendForm(AmSettings s) : base(s, "تنظیمات خم")
        {
            ClientSize = new Size(1040, 760);
            var host = new Panel { Dock = DockStyle.Fill, AutoScroll = true, Padding = new Padding(4, 4, 4, 0) };

            var longHost = new Panel { Dock = DockStyle.Fill, Height = 350 };
            gLong90 = BendGrid(s.LongBends);
            gLong180 = BendGrid(s.LongBends180);
            longHost.Controls.Add(BendBlock(gLong90, "خم ۹۰ درجه", "میلگرد طولی"));
            longHost.Controls.Add(BendBlock(gLong180, "خم ۱۸۰ درجه", "میلگرد طولی"));

            var stirHost = new Panel { Dock = DockStyle.Fill, Height = 520 };
            gStir90 = BendGrid(s.StirrupBends);
            gStir135 = BendGrid(s.StirrupBends135);
            gStir180 = BendGrid(s.StirrupBends180);
            stirHost.Controls.Add(BendBlock(gStir90, "خم ۹۰ درجه", "میلگرد عرضی"));
            stirHost.Controls.Add(BendBlock(gStir135, "خم ۱۳۵ درجه", "میلگرد عرضی"));
            stirHost.Controls.Add(BendBlock(gStir180, "خم ۱۸۰ درجه", "میلگرد عرضی"));

            host.Controls.Add(Fb.Section("میلگرد عرضی", "خاموت و سنجاقی — ۹۰ / ۱۳۵ / ۱۸۰ درجه", "stirrup", stirHost));
            host.Controls.Add(Fb.Section("میلگرد طولی", "طول خم برای هر قطر", "bar", longHost));

            Controls.Add(host);
            Controls.Add(Buttons());

            Shown += (s2, e) =>
            {
                foreach (var g in new[] { gLong90, gLong180, gStir90, gStir135, gStir180 })
                {
                    if (g == null) continue;
                    g.ClearSelection();
                    if (g.Rows.Count > 0) g.FirstDisplayedScrollingRowIndex = 0;
                }
            };

            Ok.Click += (s2, e) =>
            {
                if (!ValidateBends()) { DialogResult = DialogResult.None; return; }

                S.LongBends = ReadBends(gLong90, S.LongBends);
                S.LongBends180 = ReadBends(gLong180, S.LongBends180);
                S.StirrupBends = ReadBends(gStir90, S.StirrupBends);
                S.StirrupBends135 = ReadBends(gStir135, S.StirrupBends135);
                S.StirrupBends180 = ReadBends(gStir180, S.StirrupBends180);
                S.Save();
            };
        }

        static Theme.Card BendBlock(DataGridView grid, string title, string sub)
        {
            var card = new Theme.Card
            {
                Dock = DockStyle.Top,
                Height = 166,
                Radius = 12,
                Margin = new Padding(0, 0, 0, 12)
            };
            card.Controls.Add(grid);
            card.Controls.Add(HeadPlus(title, grid, sub));
            return card;
        }

        /// <summary>عنوان جدول + دکمهٔ «+» و «−» برای اضافه/حذف سایز.</summary>
        static Control HeadPlus(string text, DataGridView grid, string sub = "")
        {
            var p = new Panel { Dock = DockStyle.Top, Height = 44, BackColor = Color.Transparent, Margin = new Padding(0) };

            var actions = new Panel
            {
                Dock = DockStyle.Left,
                Width = 88,
                Height = 36,
                BackColor = Color.Transparent,
                Margin = new Padding(0)
            };

            var btn = new Theme.Btn
            {
                Text = "+",
                Dock = DockStyle.Left,
                Width = 38,
                Height = 32,
                Radius = 8,
                Accent = true,
                Font = Theme.F(11f, FontStyle.Bold),
                Margin = new Padding(0, 0, 4, 0)
            };
            btn.Click += (s, e) => AddSizeRow(grid);

            var del = new Theme.Btn
            {
                Text = "−",
                Dock = DockStyle.Left,
                Width = 38,
                Height = 32,
                Radius = 8,
                Danger = true,
                Font = Theme.F(12f, FontStyle.Bold),
                Margin = new Padding(0, 0, 4, 0)
            };
            del.Click += (s, e) => DeleteSelectedRows(grid);

            var l = new Theme.SectionHead
            {
                Title = text,
                Sub = sub,
                Kind = "hook",
                Dock = DockStyle.Fill
            };

            actions.Controls.Add(btn);
            actions.Controls.Add(del);
            p.Controls.Add(l);
            p.Controls.Add(actions);
            return p;
        }

        static readonly int[] StandardDiameters = { 6, 8, 10, 12, 14, 16, 18, 20, 22, 25, 28, 32, 36, 40 };

        /// <summary>ردیف را از جای خودش برمی‌دارد و در جای ردیف هدف می‌گذارد.</summary>
        static void MoveRow(DataGridView g, int from, int to)
        {
            if (g == null) return;
            if (from < 0 || to < 0 || from == to) return;

            var rows = new List<object[]>();
            foreach (DataGridViewRow r in g.Rows)
            {
                if (r.IsNewRow) continue;
                var vals = new object[g.ColumnCount];
                for (int c = 0; c < g.ColumnCount; c++) vals[c] = r.Cells[c].Value;
                rows.Add(vals);
            }

            if (from >= rows.Count) return;
            if (to > rows.Count - 1) to = rows.Count - 1;

            var moved = rows[from];
            rows.RemoveAt(from);
            rows.Insert(to, moved);

            g.Rows.Clear();
            foreach (var v in rows) g.Rows.Add(v);

            try
            {
                if (g.Rows.Count > 0)
                {
                    g.CurrentCell = g.Rows[to].Cells[0];
                    g.Rows[to].Selected = true;
                }
            }
            catch { }
        }

        static void ClearDropHint(DataGridView g)
        {
            if (g == null) return;
            foreach (DataGridViewRow r in g.Rows)
            {
                if (r.IsNewRow) continue;
                r.DefaultCellStyle.BackColor = Theme.Panel;
            }
        }

        /// <summary>ردیف (یا ردیف‌های) انتخاب‌شده را حذف می‌کند.</summary>
        static void DeleteSelectedRows(DataGridView g)
        {
            if (g == null) return;

            var targets = new List<DataGridViewRow>();
            foreach (DataGridViewRow r in g.SelectedRows)
                if (!r.IsNewRow) targets.Add(r);

            if (targets.Count == 0)
            {
                var cur = g.CurrentRow;
                if (cur != null && !cur.IsNewRow) targets.Add(cur);
            }
            if (targets.Count == 0) return;

            int firstIdx = targets[0].Index;
            g.SuspendLayout();
            foreach (var r in targets)
            {
                try { if (!r.IsNewRow) g.Rows.Remove(r); } catch { }
            }
            g.ResumeLayout();

            try
            {
                if (g.Rows.Count > 0)
                {
                    int idx = Math.Min(firstIdx, g.Rows.Count - 1);
                    g.CurrentCell = g.Rows[idx].Cells[0];
                }
            }
            catch { }
        }

        /// <summary>یک ردیف سایز جدید اضافه می‌کند: اولین قطری که در جدول نیست.</summary>
        static void AddSizeRow(DataGridView g)
        {
            if (g == null) return;

            var used = new HashSet<int>();
            foreach (DataGridViewRow r in g.Rows)
            {
                if (r.IsNewRow) continue;
                int d;
                if (TryInt(r.Cells[0].Value, out d)) used.Add(d);
            }

            int next = 0;
            foreach (int d in StandardDiameters)
                if (!used.Contains(d)) { next = d; break; }

            int idx = g.Rows.Add(next > 0 ? (object)next : null, "");
            try
            {
                g.FirstDisplayedScrollingRowIndex = idx;
                g.CurrentCell = g.Rows[idx].Cells[1];
                g.BeginEdit(true);
            }
            catch { }
        }

        // ---------------------------------------------------------- اعداد جدول خم

        /// <summary>ارقام فارسی/عربی و جداکننده‌های اعشار را به شکل قابل‌پارس تبدیل می‌کند.</summary>
        internal static string NormNum(object v)
        {
            string s = TextParser.NormalizeDigits(Convert.ToString(v) ?? "").Trim();
            return s.Replace('٫', '.').Replace('،', '.').Replace(',', '.').Replace(" ", "");
        }

        internal static bool TryInt(object v, out int n)
        {
            n = 0;
            string s = NormNum(v);
            if (s.Length == 0) return false;
            return int.TryParse(s, System.Globalization.NumberStyles.Integer,
                                System.Globalization.CultureInfo.InvariantCulture, out n);
        }

        internal static bool TryDouble(object v, out double d)
        {
            d = 0;
            string s = NormNum(v);
            if (s.Length == 0) return false;
            return double.TryParse(s, System.Globalization.NumberStyles.Float,
                                   System.Globalization.CultureInfo.InvariantCulture, out d);
        }

        static DataGridView BendGrid(List<BendRow> rows)
        {
            var g = new DataGridView
            {
                Dock = DockStyle.Fill,
                AllowUserToAddRows = false,
                AllowUserToDeleteRows = true,
                AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill,
                RowHeadersVisible = false,
                ScrollBars = ScrollBars.Vertical,
                BackgroundColor = Theme.Panel,
                ColumnHeadersHeight = 30,
                ColumnHeadersHeightSizeMode = DataGridViewColumnHeadersHeightSizeMode.DisableResizing
            };
            g.RowTemplate.Height = 28;
            g.Font = Theme.F(9.5f);
            g.AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.None;
            g.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "Ø", Width = 110 });
            g.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "مقدار خم", AutoSizeMode = DataGridViewAutoSizeColumnMode.Fill });

            if (rows != null)
                foreach (var r in rows)
                    g.Rows.Add(r.Diameter, r.TotalCm > 0 ? (object)r.TotalCm : "");

            // جلوی تایپ حرف و علامت را می‌گیرد؛ اگر ورودی عدد نباشد از سلول خارج نمی‌شود
            g.CellValidating += (s, e) =>
            {
                if (e.RowIndex < 0 || e.ColumnIndex < 0) return;
                if (e.RowIndex < g.Rows.Count && g.Rows[e.RowIndex].IsNewRow) return;

                string txt = Convert.ToString(e.FormattedValue ?? "").Trim();
                if (txt.Length == 0) return;   // خالی = پاک کردن مقدار

                if (e.ColumnIndex == 0)
                {
                    int d;
                    if (!TryInt(txt, out d) || d < 6 || d > 40)
                    {
                        e.Cancel = true;
                        g.Rows[e.RowIndex].ErrorText = "قطر باید عددی بین ۶ و ۴۰ باشد";
                    }
                }
                else
                {
                    double v;
                    if (!TryDouble(txt, out v) || v < 0 || v > 100000)
                    {
                        e.Cancel = true;
                        g.Rows[e.RowIndex].ErrorText = "مقدار خم باید عدد باشد";
                    }
                }
            };
            g.CellEndEdit += (s, e) =>
            {
                if (e.RowIndex >= 0 && e.RowIndex < g.Rows.Count) g.Rows[e.RowIndex].ErrorText = "";
            };

            // کلید Delete ردیف انتخاب‌شده را حذف می‌کند (نه فقط محتوای سلول)
            g.KeyDown += (s, e) =>
            {
                if (e.KeyCode != Keys.Delete) return;
                if (g.IsCurrentCellInEditMode) return;   // وسط تایپ، Delete باید متن را پاک کند
                DeleteSelectedRows(g);
                e.Handled = true;
                e.SuppressKeyPress = true;
            };

            // کلیک روی هر سلول، کل ردیف را انتخاب می‌کند تا معلوم باشد کدام حذف می‌شود
            g.SelectionMode = DataGridViewSelectionMode.FullRowSelect;
            g.MultiSelect = true;

            // ------------------------------------------------ جابه‌جایی ردیف با موس
            int dragRow = -1;
            g.AllowDrop = true;

            g.MouseDown += (s, e) =>
            {
                dragRow = -1;
                if (e.Button != MouseButtons.Left) return;
                var hit = g.HitTest(e.X, e.Y);
                if (hit.RowIndex >= 0 && hit.RowIndex < g.Rows.Count && !g.Rows[hit.RowIndex].IsNewRow)
                    dragRow = hit.RowIndex;
            };

            g.MouseMove += (s, e) =>
            {
                if (dragRow < 0 || e.Button != MouseButtons.Left) return;
                if (g.IsCurrentCellInEditMode) return;

                var hit = g.HitTest(e.X, e.Y);
                if (hit.RowIndex < 0 || hit.RowIndex == dragRow) return;
                if (hit.RowIndex >= g.Rows.Count || g.Rows[hit.RowIndex].IsNewRow) return;

                try { g.DoDragDrop("row:" + dragRow, DragDropEffects.Move); } catch { }
            };

            g.DragOver += (s, e) =>
            {
                var pt = g.PointToClient(new Point(e.X, e.Y));
                var hit = g.HitTest(pt.X, pt.Y);
                bool ok = hit.RowIndex >= 0 && hit.RowIndex < g.Rows.Count && !g.Rows[hit.RowIndex].IsNewRow;
                e.Effect = ok ? DragDropEffects.Move : DragDropEffects.None;

                for (int i = 0; i < g.Rows.Count; i++)
                {
                    if (g.Rows[i].IsNewRow) continue;
                    g.Rows[i].DefaultCellStyle.BackColor =
                        (ok && i == hit.RowIndex) ? Color.FromArgb(30, 58, 84) : Theme.Panel;
                }
            };

            g.DragLeave += (s, e) => ClearDropHint(g);

            g.DragDrop += (s, e) =>
            {
                ClearDropHint(g);
                var pt = g.PointToClient(new Point(e.X, e.Y));
                var hit = g.HitTest(pt.X, pt.Y);
                int target = hit.RowIndex;
                if (dragRow >= 0 && target >= 0 && target != dragRow)
                    MoveRow(g, dragRow, target);
                dragRow = -1;
            };

            g.MouseUp += (s, e) => { dragRow = -1; ClearDropHint(g); };

            return g;
        }

        /// <summary>
        /// جدول را می‌خواند. ردیفی که مقدارش خالی یا نامعتبر باشد حذف نمی‌شود؛
        /// مقدار قبلی همان قطر حفظ می‌شود تا سایز میلگرد از جدول نپرد.
        /// </summary>
        static List<BendRow> ReadBends(DataGridView g, List<BendRow> fallback)
        {
            var list = new List<BendRow>();
            if (g == null) return list;

            foreach (DataGridViewRow row in g.Rows)
            {
                if (row.IsNewRow) continue;

                string dtxt = NormNum(row.Cells[0].Value);
                string vtxt = NormNum(row.Cells[1].Value);
                if (dtxt.Length == 0 && vtxt.Length == 0) continue;      // ردیف کاملاً خالی

                int d;
                if (!TryInt(row.Cells[0].Value, out d) || d < 6 || d > 40) continue;   // قطر نامعتبر

                double total;
                if (vtxt.Length == 0)
                {
                    total = 0;                                            // کاربر مقدار را پاک کرده
                }
                else if (!TryDouble(row.Cells[1].Value, out total) || total < 0)
                {
                    var old = fallback == null ? null : fallback.Find(x => x.Diameter == d);
                    total = old != null ? old.TotalCm : 0;                 // ورودی خراب → مقدار قبلی
                }

                list.Add(new BendRow { Diameter = d, ArcCm = 0, TailCm = 0, TotalCm = total });
            }
            return list;
        }

        /// <summary>قبل از ذخیره، همهٔ سلول‌ها را چک می‌کند. اگر جایی حرف باشد ذخیره انجام نمی‌شود.</summary>
        bool ValidateBends()
        {
            foreach (var g in new[] { gLong90, gLong180, gStir90, gStir135, gStir180 })
            {
                if (g == null) continue;
                foreach (DataGridViewRow row in g.Rows)
                {
                    if (row.IsNewRow) continue;
                    string dtxt = NormNum(row.Cells[0].Value);
                    string vtxt = NormNum(row.Cells[1].Value);
                    if (dtxt.Length == 0 && vtxt.Length == 0) continue;

                    int d;
                    if (!TryInt(row.Cells[0].Value, out d) || d < 6 || d > 40)
                    {
                        MessageBox.Show("قطر در ردیف " + (row.Index + 1) + " عددی بین ۶ و ۴۰ نیست.\nمقدار را اصلاح کن یا ردیف را حذف کن.",
                                        "تنظیمات خم", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                        try { g.CurrentCell = row.Cells[0]; } catch { }
                        return false;
                    }
                    if (vtxt.Length > 0)
                    {
                        double v;
                        if (!TryDouble(row.Cells[1].Value, out v) || v < 0)
                        {
                            MessageBox.Show("مقدار خم برای Ø" + d + " عدد نیست.\nمقدار را اصلاح کن یا خانه را خالی بگذار.",
                                            "تنظیمات خم", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                            try { g.CurrentCell = row.Cells[1]; } catch { }
                            return false;
                        }
                    }
                }
            }
            return true;
        }
    }

    public class LabelForm : FormBase
    {
        public bool ApplyToSelection;
        public event Action ApplyRequested;

        Combo scale, place;
        NumericBox paper;
        Theme.Check auto;
        Label preview;

        public LabelForm(AmSettings s) : base(s, "تنظیمات برچسب")
        {
            ClientSize = new Size(900, 620);
            var host = new Panel { Dock = DockStyle.Fill, AutoScroll = true, Padding = new Padding(4, 4, 4, 0) };

            var f1 = Fb.Fields();
            scale = Fb.Cmb();
            foreach (string t in LabelSettings.ScaleLabels()) scale.Items.Add(t);
            scale.SelectedItem = s.Label.ScaleText;
            if (scale.SelectedIndex < 0) scale.SelectedIndex = 0;
            paper = Fb.Num(s.Label.PaperHeightMm, 2, 100);
            auto = Fb.Chk("اندازهٔ خودکار از متن نقشه", s.Label.AutoSize);
            place = Fb.Cmb("راست متن", "چپ متن", "بالای متن");
            place.SelectedIndex = s.Label.Placement == "left" ? 1 : (s.Label.Placement == "top" ? 2 : 0);

            f1.Controls.Add(Fb.Field("مقیاس نقشه", scale));
            f1.Controls.Add(Fb.Field("ارتفاع متن روی کاغذ", paper, "mm"));
            f1.Controls.Add(Fb.Field("اندازهٔ خودکار", auto, "ارتفاع متن نقشه مبنا قرار میگیرد"));
            f1.Controls.Add(Fb.Field("محل برچسب نسبت به متن", place));
            var s1 = Fb.Section("مقیاس و اندازه", "ارتفاع اتریبیوتها درون نقشه", "tag", f1);

            var previewHost = new Panel { Dock = DockStyle.Fill, Height = 170 };
            preview = new Label
            {
                Text = "",
                Dock = DockStyle.Fill,
                Font = Theme.F(11f, FontStyle.Bold),
                ForeColor = Theme.Accent,
                BackColor = Color.Transparent,
                TextAlign = ContentAlignment.MiddleCenter,
                RightToLeft = RightToLeft.No
            };
            previewHost.Controls.Add(preview);
            previewHost.Controls.Add(Fb.Hint("پیشنمایش بر اساس تنظیمات فعلی"));

            var apply = Fb.Btn("اعمال روی برچسبهای انتخابشده", accent: true);
            apply.Width = 230;
            apply.Margin = new Padding(10, 4, 0, 0);
            apply.Click += (s2, e) =>
            {
                SaveAll();
                ApplyToSelection = true;
                if (ApplyRequested != null) ApplyRequested();
                else { DialogResult = DialogResult.OK; Close(); }
            };
            previewHost.Controls.Add(apply);
            var s2 = Fb.Section("پیشنمایش و اعمال سریع", "همان اندازهای که در نقشه نوشته میشود", "bubble", previewHost);

            host.Controls.Add(s2);
            host.Controls.Add(s1);

            Controls.Add(host);
            Controls.Add(Buttons());

            scale.SelectedIndexChanged += (s2, e) => UpdatePreview();
            paper.ValueChanged += (s2, e) => UpdatePreview();
            auto.CheckedChanged += (s2, e) => UpdatePreview();
            UpdatePreview();

            Ok.Click += (s2, e) => SaveAll();
        }

        void SaveAll()
        {
            S.Label.SetFromText(scale.Val);
            S.Label.PaperHeightMm = (double)paper.Value;
            S.Label.AutoSize = auto.Checked;
            S.Label.Placement = place.SelectedIndex == 1 ? "left" : (place.SelectedIndex == 2 ? "top" : "right");
            S.Save();
        }

        void UpdatePreview()
        {
            if (preview == null) return;
            var tmp = new LabelSettings { PaperHeightMm = (double)paper.Value };
            tmp.SetFromText(scale.Val);
            double h = tmp.DrawingHeight(S.LongBar.Unit);
            preview.Text = auto.Checked
                ? "AUTO  ·  " + tmp.ScaleText
                : h.ToString("0.#####") + " " + S.LongBar.Unit + "   |   " +
                  ((double)paper.Value).ToString("0.##") + " mm @ " + tmp.ScaleText;
        }
    }
}
