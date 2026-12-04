using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Text;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace AttributeMakerApp.UI
{
    /// <summary>پالت و اجزای ظاهری برنامه — تم تیره با لهجهٔ فیروزه‌ای.</summary>
    public static class Theme
    {
        public static readonly Color Bg = Color.FromArgb(7, 11, 18);
        public static readonly Color Panel = Color.FromArgb(15, 23, 36);
        public static readonly Color Panel2 = Color.FromArgb(12, 20, 32);
        public static readonly Color Line = Color.FromArgb(27, 38, 55);
        public static readonly Color Line2 = Color.FromArgb(38, 52, 73);
        public static readonly Color Txt = Color.FromArgb(231, 238, 251);
        public static readonly Color Muted = Color.FromArgb(139, 156, 180);
        public static readonly Color Dim = Color.FromArgb(94, 112, 138);
        public static readonly Color Accent = Color.FromArgb(56, 189, 248);
        public static readonly Color AccentDeep = Color.FromArgb(14, 165, 233);
        public static readonly Color Accent2 = Color.FromArgb(34, 211, 238);
        public static readonly Color Amber = Color.FromArgb(251, 191, 36);
        public static readonly Color Green = Color.FromArgb(52, 211, 153);
        public static readonly Color Red = Color.FromArgb(248, 113, 113);
        public static readonly Color RedBg = Color.FromArgb(42, 18, 22);
        public static readonly Color BtnBg = Color.FromArgb(16, 26, 40);
        public static readonly Color BtnHover = Color.FromArgb(21, 34, 52);

        static string _family;
        static readonly PrivateFontCollection _fonts = new PrivateFontCollection();
        [DllImport("gdi32.dll")]
        private static extern IntPtr AddFontMemResourceEx(IntPtr data, uint length, IntPtr reserved, out uint count);

        static Theme()
        {
            // همان فونت برنامهٔ مرجع (Vazirmatn) داخل exe قرار میگیرد تا روی هر سیستمی یکسان دیده شود.
            try
            {
                var asm = typeof(Theme).Assembly;
                var names = asm.GetManifestResourceNames();

                foreach (var n in names)
                    if (n.EndsWith(".ttf", StringComparison.OrdinalIgnoreCase) &&
                        n.IndexOf("Vazirmatn", StringComparison.OrdinalIgnoreCase) >= 0)
                        AddFont(asm, n);

                foreach (var n in names)
                    if (n.EndsWith(".ttf", StringComparison.OrdinalIgnoreCase) &&
                        n.IndexOf("Vazirmatn", StringComparison.OrdinalIgnoreCase) < 0)
                        AddFont(asm, n);
            }
            catch { }
        }

        static void AddFont(System.Reflection.Assembly asm, string resourceName)
        {
            try
            {
                using (var st = asm.GetManifestResourceStream(resourceName))
                {
                    if (st == null) return;
                    var buf = new byte[st.Length];
                    st.Read(buf, 0, buf.Length);
                    IntPtr memory = Marshal.AllocHGlobal(buf.Length);
                    Marshal.Copy(buf, 0, memory, buf.Length);
                    _fonts.AddMemoryFont(memory, buf.Length);
                    uint added;
                    AddFontMemResourceEx(memory, (uint)buf.Length, IntPtr.Zero, out added);
                }
            }
            catch { }
        }

        public static string Family
        {
            get
            {
                if (_family != null) return _family;
                _family = "Tahoma";
                try
                {
                    foreach (var f in _fonts.Families)
                        if (f.Name.IndexOf("Vazirmatn", StringComparison.OrdinalIgnoreCase) >= 0)
                        { _family = f.Name; return _family; }

                    foreach (var f in _fonts.Families)
                        if (f.Name.IndexOf("IRANSans", StringComparison.OrdinalIgnoreCase) >= 0)
                        { _family = f.Name; return _family; }
                }
                catch { }

                foreach (var name in new[] { "Vazirmatn", "IRANSans", "Vazir", "Segoe UI" })
                {
                    try
                    {
                        using (var f = new FontFamily(name)) { _family = name; break; }
                    }
                    catch { }
                }
                return _family;
            }
        }

        public static Font F(float size, FontStyle style = FontStyle.Regular)
        {
            try
            {
                foreach (FontFamily face in _fonts.Families)
                    if (face.Name == Family) return new Font(face, size, style);
                return new Font(Family, size, style);
            }
            catch { return new Font("Tahoma", size, style); }
        }

        public static GraphicsPath Round(Rectangle r, int radius)
        {
            var p = new GraphicsPath();
            int d = Math.Max(1, Math.Min(radius * 2, Math.Min(r.Width, r.Height)));
            p.AddArc(r.X, r.Y, d, d, 180, 90);
            p.AddArc(r.Right - d - 1, r.Y, d, d, 270, 90);
            p.AddArc(r.Right - d - 1, r.Bottom - d - 1, d, d, 0, 90);
            p.AddArc(r.X, r.Bottom - d - 1, d, d, 90, 90);
            p.CloseFigure();
            return p;
        }

        /// <summary>پنل گرد با حاشیه — پایهٔ کارت‌ها.</summary>
        public class Card : Panel
        {
            public int Radius = 14;
            public Color Fill = Panel;
            public Color BorderColor = Line;

            public Card()
            {
                SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer |
                         ControlStyles.UserPaint | ControlStyles.ResizeRedraw, true);
                BackColor = Bg;
            }

            protected override void OnPaint(PaintEventArgs e)
            {
                var g = e.Graphics;
                g.SmoothingMode = SmoothingMode.AntiAlias;
                var r = new Rectangle(0, 0, Width - 1, Height - 1);
                using (var path = Round(r, Radius))
                using (var b = new SolidBrush(Fill))
                using (var p = new Pen(BorderColor))
                {
                    g.FillPath(b, path);
                    g.DrawPath(p, path);
                }
                base.OnPaint(e);
            }
        }

        /// <summary>دکمهٔ گرد با حالت hover و لهجهٔ رنگی.</summary>
        public class Btn : Button
        {
            public int Radius = 10;
            public bool Accent;
            public bool Danger;
            public bool Ghost;
            public string Sub;              // خط دوم (برای کارت‌های بزرگ)
            public bool AlignRight;

            bool _hover, _down;

            public Btn()
            {
                SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer |
                         ControlStyles.UserPaint | ControlStyles.ResizeRedraw, true);
                FlatStyle = FlatStyle.Flat;
                FlatAppearance.BorderSize = 0;
                BackColor = Bg;
                Cursor = Cursors.Hand;
                Font = F(9f);
                ForeColor = Txt;
                RightToLeft = RightToLeft.Yes;
            }

            protected override void OnMouseEnter(EventArgs e) { _hover = true; Invalidate(); base.OnMouseEnter(e); }
            protected override void OnMouseLeave(EventArgs e) { _hover = false; _down = false; Invalidate(); base.OnMouseLeave(e); }
            protected override void OnMouseDown(MouseEventArgs e) { _down = true; Invalidate(); base.OnMouseDown(e); }
            protected override void OnMouseUp(MouseEventArgs e) { _down = false; Invalidate(); base.OnMouseUp(e); }

            protected override void OnPaint(PaintEventArgs e)
            {
                var g = e.Graphics;
                g.SmoothingMode = SmoothingMode.AntiAlias;

                Color fill, border, text;
                if (Danger) { fill = RedBg; border = Color.FromArgb(127, 29, 29); text = Color.FromArgb(252, 165, 165); }
                else if (Accent) { fill = AccentDeep; border = Accent2; text = Color.White; }
                else if (Ghost) { fill = _hover ? BtnHover : Bg; border = Line; text = _hover ? Txt : Muted; }
                else { fill = _hover ? BtnHover : BtnBg; border = _hover ? Line2 : Line; text = Txt; }

                if (_down) fill = ControlPaint.Dark(fill, 0.06f);

                var r = new Rectangle(0, 0, Width - 1, Height - 1);
                using (var path = Round(r, Radius))
                using (var b = new SolidBrush(fill))
                using (var p = new Pen(border))
                {
                    g.FillPath(b, path);
                    g.DrawPath(p, path);
                }

                var flags = TextFormatFlags.VerticalCenter | TextFormatFlags.WordEllipsis |
                            (AlignRight || RightToLeft == RightToLeft.Yes
                                ? TextFormatFlags.Right
                                : TextFormatFlags.HorizontalCenter);
                flags |= TextFormatFlags.RightToLeft;

                if (!string.IsNullOrEmpty(Sub))
                {
                    var top = new Rectangle(12, 8, Width - 24, Height / 2 - 2);
                    var bot = new Rectangle(12, Height / 2 - 2, Width - 24, Height / 2 - 6);
                    TextRenderer.DrawText(g, Text, F(9.5f, FontStyle.Bold), top, text, flags);
                    TextRenderer.DrawText(g, Sub, F(8f), bot, Muted, flags);
                }
                else
                {
                    var rect = new Rectangle(6, 0, Width - 12, Height);
                    TextRenderer.DrawText(g, Text, Font, rect, text, flags);
                }
            }
        }

        /// <summary>نشان برنامه — مربع گرد با گرادیان فیروزه‌ای.</summary>
        public class BrandMark : Control
        {
            public BrandMark()
            {
                SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer |
                         ControlStyles.UserPaint | ControlStyles.ResizeRedraw |
                         ControlStyles.SupportsTransparentBackColor, true);
                BackColor = Bg;
            }

            protected override void OnPaint(PaintEventArgs e)
            {
                var g = e.Graphics;
                g.SmoothingMode = SmoothingMode.AntiAlias;
                var r = new Rectangle(0, 0, Width - 1, Height - 1);
                using (var path = Round(r, 14))
                using (var b = new LinearGradientBrush(r, Accent2, Color.FromArgb(7, 89, 133), 150f))
                    g.FillPath(b, path);

                using (var pen = new Pen(Color.FromArgb(235, 255, 255, 255), 2f))
                {
                    float cx = Width / 2f, cy = Height / 2f;
                    float w = Width * 0.52f, h = Height * 0.5f;
                    for (int i = 0; i < 3; i++)
                    {
                        float y = cy - h / 2 + i * h / 2;
                        g.DrawLine(pen, cx - w / 2, y, cx + w / 2, y);
                    }
                    using (var dim = new Pen(Color.FromArgb(120, 255, 255, 255), 1.6f))
                    {
                        g.DrawLine(dim, cx - w / 5, cy - h / 1.5f, cx - w / 5, cy + h / 1.5f);
                        g.DrawLine(dim, cx + w / 5, cy - h / 1.5f, cx + w / 5, cy + h / 1.5f);
                    }
                }
            }
        }



        /// <summary>سربرگ یک بخش تنظیمات: آیکون، عنوان و توضیح کوتاه.</summary>
        public class SectionHead : Control
        {
            public string Title = "";
            public string Sub = "";
            public string Kind = "gear";

            public SectionHead()
            {
                SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer |
                         ControlStyles.UserPaint | ControlStyles.ResizeRedraw |
                         ControlStyles.SupportsTransparentBackColor, true);
                BackColor = Color.Transparent;
                ForeColor = Txt;
            }

            protected override void OnPaint(PaintEventArgs e)
            {
                var g = e.Graphics;
                g.SmoothingMode = SmoothingMode.AntiAlias;

                int size = 36;
                var box = new Rectangle(Width - size - 18, (Height - size) / 2, size, size);
                using (var halo = new SolidBrush(Color.FromArgb(24, Accent)))
                using (var hp = Round(new Rectangle(box.X - 4, box.Y - 4, box.Width + 8, box.Height + 8), 11))
                    g.FillPath(halo, hp);
                Icon(g, box, Kind, Accent);

                int textW = Math.Max(20, Width - size - 58);
                var flags = TextFormatFlags.Right | TextFormatFlags.VerticalCenter | TextFormatFlags.RightToLeft;
                TextRenderer.DrawText(g, Title, F(10.5f, FontStyle.Bold),
                    new Rectangle(16, 8, textW, 24), Txt, flags);
                TextRenderer.DrawText(g, Sub, F(8.4f),
                    new Rectangle(16, 32, textW, 20), Muted, flags);
            }
        }

        /// <summary>چکباکس تیره با علامت گرد و فونت برنامه.</summary>
        public class Check : CheckBox
        {
            bool _hover;

            public Check()
            {
                SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer |
                         ControlStyles.UserPaint | ControlStyles.ResizeRedraw |
                         ControlStyles.SupportsTransparentBackColor, true);
                BackColor = Color.Transparent;
                ForeColor = Txt;
                Font = F(9.2f);
                RightToLeft = RightToLeft.Yes;
                Cursor = Cursors.Hand;
            }

            protected override void OnMouseEnter(EventArgs e) { _hover = true; Invalidate(); base.OnMouseEnter(e); }
            protected override void OnMouseLeave(EventArgs e) { _hover = false; Invalidate(); base.OnMouseLeave(e); }

            protected override void OnPaint(PaintEventArgs e)
            {
                var g = e.Graphics;
                g.SmoothingMode = SmoothingMode.AntiAlias;

                int s = 17;
                var r = new Rectangle(Width - s - 2, (Height - s) / 2, s, s);
                Color fill = Checked ? AccentDeep : (_hover ? BtnHover : Color.FromArgb(10, 18, 32));
                Color edge = Checked ? Accent : (_hover ? Line2 : Line);

                using (var path = Round(r, 5))
                using (var b = new SolidBrush(fill))
                using (var p = new Pen(edge))
                {
                    g.FillPath(b, path);
                    g.DrawPath(p, path);
                }

                if (Checked)
                {
                    using (var p = new Pen(Color.White, 2f))
                    {
                        p.StartCap = LineCap.Round; p.EndCap = LineCap.Round;
                        g.DrawLine(p, r.X + 4, r.Y + 8, r.X + 7, r.Y + 11);
                        g.DrawLine(p, r.X + 7, r.Y + 11, r.X + 13, r.Y + 5);
                    }
                }

                var tr = new Rectangle(0, 0, Math.Max(2, Width - s - 10), Height);
                TextRenderer.DrawText(g, Text, Font, tr, ForeColor,
                    TextFormatFlags.Right | TextFormatFlags.VerticalCenter | TextFormatFlags.RightToLeft);
            }
        }

        /// <summary>کارت اکشن بزرگ: آیکون + عنوان + توضیح.</summary>
        public class ActionCard : Control
        {
            public string Title = "";
            public string Sub = "";
            public string Kind = "circle";
            public bool Danger;
            bool _hover, _down;

            public ActionCard()
            {
                SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer |
                         ControlStyles.UserPaint | ControlStyles.ResizeRedraw |
                         ControlStyles.SupportsTransparentBackColor, true);
                BackColor = Bg;
                Cursor = Cursors.Hand;
            }

            protected override void OnMouseEnter(EventArgs e) { _hover = true; Invalidate(); base.OnMouseEnter(e); }
            protected override void OnMouseLeave(EventArgs e) { _hover = false; _down = false; Invalidate(); base.OnMouseLeave(e); }
            protected override void OnMouseDown(MouseEventArgs e) { _down = true; Invalidate(); base.OnMouseDown(e); }
            protected override void OnMouseUp(MouseEventArgs e) { _down = false; Invalidate(); base.OnMouseUp(e); }

            protected override void OnPaint(PaintEventArgs e)
            {
                var g = e.Graphics;
                g.SmoothingMode = SmoothingMode.AntiAlias;

                Color fill = Danger ? RedBg : (_hover ? Color.FromArgb(21, 33, 50) : Panel);
                Color border = Danger ? Color.FromArgb(127, 29, 29) : (_hover ? Color.FromArgb(56, 189, 248) : Line);
                if (_down) fill = ControlPaint.Dark(fill, 0.05f);

                var r = new Rectangle(0, 0, Width - 1, Height - 1);
                using (var path = Round(r, 14))
                using (var b = new SolidBrush(fill))
                using (var p = new Pen(border))
                {
                    g.FillPath(b, path);
                    g.DrawPath(p, path);
                }

                int iconSize = 40;
                var iconRect = new Rectangle(Width - iconSize - 26, (Height - iconSize) / 2, iconSize, iconSize);
                using (var halo = new SolidBrush(Danger ? Color.FromArgb(60, 248, 113, 113) : Color.FromArgb(28, 56, 189, 248)))
                using (var hp = Round(new Rectangle(iconRect.X - 8, iconRect.Y - 8, iconRect.Width + 16, iconRect.Height + 16), 12))
                    g.FillPath(halo, hp);

                Icon(g, iconRect, Kind, Danger ? Red : Accent);

                var titleRect = new Rectangle(16, Height / 2 - 30, Width - iconSize - 70, 28);
                var subRect = new Rectangle(16, Height / 2 - 2, Width - iconSize - 70, 40);

                TextRenderer.DrawText(g, Title, F(11f, FontStyle.Bold), titleRect,
                    Danger ? Color.FromArgb(252, 165, 165) : Txt,
                    TextFormatFlags.Right | TextFormatFlags.VerticalCenter | TextFormatFlags.RightToLeft);

                TextRenderer.DrawText(g, Sub, F(8.2f), subRect, Muted,
                    TextFormatFlags.Right | TextFormatFlags.WordBreak | TextFormatFlags.RightToLeft);
            }
        }

        /// <summary>دکمهٔ ناوبری کنار‌صفحه.</summary>
        public class Nav : Control
        {
            public string Kind = "circle";
            public bool Active;
            bool _hover;

            public Nav()
            {
                SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer |
                         ControlStyles.UserPaint | ControlStyles.ResizeRedraw |
                         ControlStyles.SupportsTransparentBackColor, true);
                BackColor = Panel2;
                Cursor = Cursors.Hand;
                Height = 46;
                Font = F(9.5f);
            }

            protected override void OnMouseEnter(EventArgs e) { _hover = true; Invalidate(); base.OnMouseEnter(e); }
            protected override void OnMouseLeave(EventArgs e) { _hover = false; Invalidate(); base.OnMouseLeave(e); }

            protected override void OnPaint(PaintEventArgs e)
            {
                var g = e.Graphics;
                g.SmoothingMode = SmoothingMode.AntiAlias;

                if (Active)
                {
                    using (var b = new SolidBrush(Color.FromArgb(26, 56, 189, 248)))
                    using (var path = Round(new Rectangle(10, 4, Width - 20, Height - 8), 10))
                        g.FillPath(b, path);
                    using (var p = new Pen(Accent, 2.6f))
                        g.DrawLine(p, Width - 5, 10, Width - 5, Height - 10);
                }
                else if (_hover)
                {
                    using (var b = new SolidBrush(BtnHover))
                    using (var path = Round(new Rectangle(10, 4, Width - 20, Height - 8), 10))
                        g.FillPath(b, path);
                }

                var iconRect = new Rectangle(Width - 46, (Height - 18) / 2, 18, 18);
                Icon(g, iconRect, Kind, Active ? Accent : Muted);

                TextRenderer.DrawText(g, Text, Active ? F(9.5f, FontStyle.Bold) : F(9.5f),
                    new Rectangle(12, 0, Width - 58, Height), Active ? Txt : Muted,
                    TextFormatFlags.Right | TextFormatFlags.VerticalCenter | TextFormatFlags.RightToLeft);
            }
        }

        /// <summary>آیکون‌های خطی ساده (بدون فایل تصویر).</summary>
        public static void Icon(Graphics g, Rectangle r, string kind, Color c)
        {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            float x = r.X, y = r.Y, w = r.Width, h = r.Height;
            using (var p = new Pen(c, 1.9f))
            {
                p.StartCap = LineCap.Round; p.EndCap = LineCap.Round; p.LineJoin = LineJoin.Round;

                switch (kind)
                {
                    case "bar":
                        for (int i = 0; i < 3; i++)
                            g.DrawLine(p, x + w * .16f, y + h * (.28f + i * .22f), x + w * .84f, y + h * (.28f + i * .22f));
                        using (var d = new Pen(Color.FromArgb(110, c), 1.4f))
                        {
                            g.DrawLine(d, x + w * .36f, y + h * .12f, x + w * .36f, y + h * .88f);
                            g.DrawLine(d, x + w * .66f, y + h * .12f, x + w * .66f, y + h * .88f);
                        }
                        break;

                    case "stirrup":
                        using (var path = Round(new Rectangle((int)(x + w * .18f), (int)(y + h * .22f), (int)(w * .64f), (int)(h * .56f)), 6))
                            g.DrawPath(p, path);
                        g.DrawLine(p, x + w * .18f, y + h * .22f, x + w * .30f, y + h * .10f);
                        break;

                    case "plus":
                        g.DrawEllipse(p, x + w * .14f, y + h * .14f, w * .72f, h * .72f);
                        g.DrawLine(p, x + w * .5f, y + h * .32f, x + w * .5f, y + h * .68f);
                        g.DrawLine(p, x + w * .32f, y + h * .5f, x + w * .68f, y + h * .5f);
                        break;

                    case "hook":
                        g.DrawLine(p, x + w * .2f, y + h * .78f, x + w * .72f, y + h * .78f);
                        g.DrawArc(p, x + w * .52f, y + h * .34f, w * .4f, h * .44f, 90, -180);
                        break;

                    case "gear":
                        g.DrawEllipse(p, x + w * .28f, y + h * .28f, w * .44f, h * .44f);
                        for (int i = 0; i < 6; i++)
                        {
                            double a = i * Math.PI / 3;
                            g.DrawLine(p,
                                (float)(x + w * .5 + Math.Cos(a) * w * .3f), (float)(y + h * .5 + Math.Sin(a) * h * .3f),
                                (float)(x + w * .5 + Math.Cos(a) * w * .44f), (float)(y + h * .5 + Math.Sin(a) * h * .44f));
                        }
                        break;

                    case "tag":
                        g.DrawRectangle(p, x + w * .16f, y + h * .22f, w * .5f, h * .56f);
                        using (var path = new GraphicsPath())
                        {
                            path.AddLines(new[]
                            {
                                new PointF(x + w * .66f, y + h * .22f),
                                new PointF(x + w * .88f, y + h * .5f),
                                new PointF(x + w * .66f, y + h * .78f)
                            });
                            g.DrawPath(p, path);
                        }
                        break;

                    case "bubble":
                        g.DrawEllipse(p, x + w * .12f, y + h * .12f, w * .62f, h * .62f);
                        g.DrawLine(p, x + w * .55f, y + h * .66f, x + w * .82f, y + h * .88f);
                        break;

                    case "trash":
                        g.DrawLine(p, x + w * .2f, y + h * .28f, x + w * .8f, y + h * .28f);
                        g.DrawRectangle(p, x + w * .28f, y + h * .28f, w * .44f, h * .54f);
                        g.DrawLine(p, x + w * .4f, y + h * .2f, x + w * .6f, y + h * .2f);
                        break;

                    case "swap":
                        g.DrawLine(p, x + w * .2f, y + h * .36f, x + w * .8f, y + h * .36f);
                        g.DrawLine(p, x + w * .68f, y + h * .24f, x + w * .8f, y + h * .36f);
                        g.DrawLine(p, x + w * .8f, y + h * .64f, x + w * .2f, y + h * .64f);
                        g.DrawLine(p, x + w * .32f, y + h * .76f, x + w * .2f, y + h * .64f);
                        break;

                    case "list":
                        for (int i = 0; i < 3; i++)
                        {
                            g.DrawEllipse(p, x + w * .16f, y + h * (.24f + i * .26f), w * .1f, h * .1f);
                            g.DrawLine(p, x + w * .36f, y + h * (.29f + i * .26f), x + w * .84f, y + h * (.29f + i * .26f));
                        }
                        break;

                    case "circle":
                        g.DrawEllipse(p, x + w * .14f, y + h * .14f, w * .72f, h * .72f);
                        g.DrawEllipse(p, x + w * .38f, y + h * .38f, w * .24f, h * .24f);
                        break;

                    case "grid":
                        g.DrawRectangle(p, x + w * .16f, y + h * .2f, w * .68f, h * .6f);
                        g.DrawLine(p, x + w * .16f, y + h * .4f, x + w * .84f, y + h * .4f);
                        g.DrawLine(p, x + w * .16f, y + h * .6f, x + w * .84f, y + h * .6f);
                        g.DrawLine(p, x + w * .45f, y + h * .2f, x + w * .45f, y + h * .8f);
                        break;

                    case "text":
                        g.DrawLine(p, x + w * .2f, y + h * .22f, x + w * .8f, y + h * .22f);
                        g.DrawLine(p, x + w * .5f, y + h * .22f, x + w * .5f, y + h * .8f);
                        break;

                    case "mtext":
                        g.DrawLine(p, x + w * .16f, y + h * .22f, x + w * .66f, y + h * .22f);
                        g.DrawLine(p, x + w * .41f, y + h * .22f, x + w * .41f, y + h * .56f);
                        for (int i = 0; i < 2; i++)
                            g.DrawLine(p, x + w * .16f, y + h * (.68f + i * .14f), x + w * .84f, y + h * (.68f + i * .14f));
                        break;

                    default:
                        g.DrawEllipse(p, x + w * .2f, y + h * .2f, w * .6f, h * .6f);
                        break;
                }
            }
        }

        /// <summary>رنگ‌آمیزی تیرهٔ کنترل‌های استاندارد در فرم‌ها.</summary>
        public static void Apply(Control root)
        {
            if (root == null) return;

            if (root is Form)
            {
                root.BackColor = Bg;
                root.ForeColor = Txt;
                root.Font = F(9f);
            }
            else if (root is Label)
            {
                root.BackColor = Color.Transparent;
                root.ForeColor = Txt;
                root.Font = F(9f);
            }
            else if (root is DataGridView)
            {
                var g = (DataGridView)root;
                g.BackgroundColor = Panel;
                g.GridColor = Line;
                g.BorderStyle = BorderStyle.None;
                g.EnableHeadersVisualStyles = false;
                g.ColumnHeadersDefaultCellStyle.BackColor = Panel2;
                g.ColumnHeadersDefaultCellStyle.ForeColor = Muted;
                g.ColumnHeadersDefaultCellStyle.SelectionBackColor = Panel2;
                g.ColumnHeadersDefaultCellStyle.Font = F(9f, FontStyle.Bold);
                g.DefaultCellStyle.BackColor = Panel;
                g.DefaultCellStyle.ForeColor = Txt;
                g.DefaultCellStyle.SelectionBackColor = Color.FromArgb(30, 58, 84);
                g.DefaultCellStyle.SelectionForeColor = Txt;
                g.RowHeadersDefaultCellStyle.BackColor = Panel2;
                g.AlternatingRowsDefaultCellStyle.BackColor = Color.FromArgb(12, 20, 32);
                g.Font = F(9f);
            }
            else if (root is TextBox || root is NumericUpDown || root is ComboBox)
            {
                root.BackColor = Color.FromArgb(10, 18, 32);
                root.ForeColor = Txt;
                root.Font = F(10f);
            }
            else if (root is CheckBox || root is RadioButton)
            {
                if (!(root is Check))
                {
                    root.BackColor = Color.Transparent;
                    root.ForeColor = Txt;
                }
                root.Font = F(9.2f);
            }
            else if (root is Button && !(root is Btn))
            {
                var b = (Button)root;
                b.FlatStyle = FlatStyle.Flat;
                b.FlatAppearance.BorderColor = Line2;
                b.FlatAppearance.BorderSize = 1;
                b.BackColor = BtnBg;
                b.ForeColor = Txt;
                b.Font = F(9f);
            }
            else if (root is TabControl)
            {
                var tc = (TabControl)root;
                tc.Font = F(9f);
                tc.BackColor = Panel2;
                foreach (TabPage tp in tc.TabPages) { tp.BackColor = Bg; tp.ForeColor = Txt; }
                if (!object.Equals(tc.Tag, "themed"))
                {
                    tc.Tag = "themed";
                    tc.DrawMode = TabDrawMode.OwnerDrawFixed;
                    tc.DrawItem += (s2, e2) =>
                    {
                        var g = e2.Graphics;
                        var page = tc.TabPages[e2.Index];
                        var rect = tc.GetTabRect(e2.Index);
                        bool sel = tc.SelectedIndex == e2.Index;
                        using (var b = new SolidBrush(sel ? Panel : Panel2)) g.FillRectangle(b, rect);
                        TextRenderer.DrawText(g, page.Text, F(9f, sel ? FontStyle.Bold : FontStyle.Regular), rect,
                            sel ? Txt : Muted,
                            TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.RightToLeft);
                    };
                }
            }

            foreach (Control c in root.Controls) Apply(c);
        }
    }
}
