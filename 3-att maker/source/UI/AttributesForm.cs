using System;
using System.Drawing;
using System.IO;
using System.Windows.Forms;
using AttributeMakerApp.Core;

namespace AttributeMakerApp.UI
{
    /// <summary>
    /// انتخاب مدل اتریبیوت. سه مدل از فایل «حالت اتریبیوت» بههمراه تصویرشان،
    /// بهعلاوهٔ برچسب پیشفرض خود برنامه.
    /// </summary>
    public class AttributesForm : FormBase
    {
        class Model
        {
            public string Block;
            public string Title;
            public string Image;
        }

        static readonly Model[] Models =
        {
            new Model { Block = "ASFFA",   Title = "مدل ۱ — ASFFA",   Image = "block_ASFFA.png" },
            new Model { Block = "POSSSSS", Title = "مدل ۲ — POSSSSS", Image = "block_POSSSSS.png" },
            new Model { Block = "POIS",    Title = "مدل ۳ — POIS",    Image = "block_POIS.png" }
        };

        readonly Theme.Check[] _radios = new Theme.Check[3];
        readonly TextBox _template;
        Theme.Check _defaultRadio;

        public string SelectedBlock = "";
        public string TemplatePath = "";

        public AttributesForm(AmSettings s) : base(s, "اتریبیوت ها")
        {
            ClientSize = new Size(960, 720);
            var host = new Panel { Dock = DockStyle.Fill, AutoScroll = true, Padding = new Padding(4, 4, 4, 0) };

            var cards = new TableLayoutPanel
            {
                Dock = DockStyle.Fill,
                Height = 350,
                ColumnCount = 3,
                RowCount = 1,
                BackColor = Color.Transparent,
                Margin = new Padding(0)
            };
            for (int i = 0; i < 3; i++) cards.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 33.33f));
            for (int i = 0; i < Models.Length; i++) cards.Controls.Add(Card(i), i, 0);
            var modelSection = Fb.Section("مدل اتریبیوت", "چیدمان و رنگ داخل بلاک دقیقاً حفظ میشود", "bubble", cards);

            var f = Fb.Fields();
            _defaultRadio = Fb.Chk("برچسب پیشفرض برنامه (buble)", string.IsNullOrWhiteSpace(s.AttributeBlock));
            _defaultRadio.CheckedChanged += (a, b) =>
            {
                if (!_defaultRadio.Checked) return;
                for (int i = 0; i < _radios.Length; i++)
                    if (_radios[i] != null) _radios[i].Checked = false;
            };
            f.Controls.Add(Fb.Field("", _defaultRadio, "همان برچسبی که تا قبل از این ساخته میشد"));

            _template = Fb.Txt(string.IsNullOrWhiteSpace(s.AttributeTemplate) ? DefaultTemplatePath() : s.AttributeTemplate);
            var browse = Fb.Btn("انتخاب");
            browse.Width = 90;
            browse.Click += (a, b) =>
            {
                using (var ofd = new OpenFileDialog { Filter = "AutoCAD Drawing|*.dwg", FileName = "حالت اتریبیوت.dwg" })
                {
                    if (ofd.ShowDialog(this) == DialogResult.OK) _template.Text = ofd.FileName;
                }
            };
            f.Controls.Add(Fb.Field("فایل قالب اتریبیوت", Fb.Pair(_template, browse, 96), "DWG حاوی سه بلاک مدل"));

            var choiceSection = Fb.Section("پیشفرض و قالب", "قالب هنگام لود نقشه خوانده میشود", "grid", f);

            host.Controls.Add(choiceSection);
            host.Controls.Add(modelSection);

            Controls.Add(host);
            Controls.Add(Buttons());

            Ok.Click += (a, b) =>
            {
                string original = S.AttributeBlock;
                SelectedBlock = "";
                for (int i = 0; i < _radios.Length; i++)
                    if (_radios[i] != null && _radios[i].Checked) SelectedBlock = Models[i].Block;

                // مدل‌هایی که از رابط جدید اضافه شده‌اند در این فرم نیستند؛ انتخابشان پاک نشود
                if (SelectedBlock == "" && !_defaultRadio.Checked && !string.IsNullOrWhiteSpace(original))
                    SelectedBlock = original;

                TemplatePath = _template.Text.Trim();
                S.AttributeBlock = SelectedBlock;
                S.AttributeTemplate = TemplatePath;
                S.Save();
            };
        }

        static string DefaultTemplatePath()
        {
            try
            {
                string p = Path.Combine(Application.StartupPath, "حالت اتریبیوت.dwg");
                if (File.Exists(p)) return p;

                string desktop = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.Desktop), "my tests", "att maker", "حالت اتریبیوت.dwg");
                if (File.Exists(desktop)) return desktop;
            }
            catch { }
            return "";
        }

        Control Card(int index)
        {
            var m = Models[index];

            var card = new Theme.Card
            {
                Dock = DockStyle.Fill,
                Margin = new Padding(6),
                Radius = 14,
                Padding = new Padding(8)
            };

            var pic = new PictureBox
            {
                Dock = DockStyle.Fill,
                SizeMode = PictureBoxSizeMode.Zoom,
                BackColor = Theme.Panel
            };
            var img = LoadImage(m.Image);
            if (img != null) pic.Image = img;

            var rb = new Theme.Check
            {
                Text = m.Title,
                Dock = DockStyle.Bottom,
                Height = 34,
                Checked = string.Equals(m.Block, S.AttributeBlock, StringComparison.OrdinalIgnoreCase)
            };
            rb.CheckedChanged += (a, b) =>
            {
                if (!rb.Checked) return;
                _defaultRadio.Checked = false;
                for (int i = 0; i < _radios.Length; i++)
                    if (i != index && _radios[i] != null) _radios[i].Checked = false;
            };
            _radios[index] = rb;

            Action pick = () =>
            {
                rb.Checked = true;
                _defaultRadio.Checked = false;
            };
            card.Click += (a, b) => pick();
            pic.Click += (a, b) => pick();
            rb.Click += (a, b) => pick();

            card.Controls.Add(pic);
            card.Controls.Add(rb);
            return card;
        }

        static Image LoadImage(string fileName)
        {
            try
            {
                var asm = typeof(AttributesForm).Assembly;
                foreach (var n in asm.GetManifestResourceNames())
                {
                    if (!n.EndsWith(fileName, StringComparison.OrdinalIgnoreCase)) continue;
                    using (var st = asm.GetManifestResourceStream(n))
                    using (var tmp = Image.FromStream(st))
                        return new Bitmap(tmp);
                }
            }
            catch { }
            return null;
        }
    }
}
