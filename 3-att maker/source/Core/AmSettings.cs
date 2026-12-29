using System;
using System.Collections.Generic;
using System.IO;
using System.Globalization;
using System.Web.Script.Serialization;

namespace AttributeMakerApp.Core
{
    public class BendRow
    {
        public int Diameter { get; set; }
        public double ArcCm { get; set; }
        public double TailCm { get; set; }
        public double TotalCm { get; set; }
    }

    public class LongBarSettings
    {
        public string Unit { get; set; } = "mm";
        public string SectionCountSymbol { get; set; } = "No.=";
        public bool SectionCountAuto { get; set; } = true;
        public string RebarSymbol { get; set; } = "T";
        public bool RebarSymbolAuto { get; set; } = true;

        public string MulSymbol { get; set; } = "X";
        public string SpacingSymbol { get; set; } = "@";
        public string LengthSymbol { get; set; } = "L=";
        /// <summary>واحد اعداد L= وقتی در متن واحد نوشته نشده باشد: mm / cm / m</summary>
        public string LengthUnit { get; set; } = "mm"; // legacy unit of old unitless labels
        public string LengthFromMm(double mm)
        {
            return "L=" + DimensionFromMm(mm) + Unit;
        }

        public string DimensionFromMm(double mm)
        {
            return (mm / LabelSettings.UnitFactor(Unit)).ToString("0.#########", CultureInfo.InvariantCulture);
        }

        public string GeometryLength(double length)
        {
            return LengthFromMm(length * LabelSettings.UnitFactor(Unit));
        }

        public string LPosMode { get; set; } = "auto";
        public bool AllowBareNumber { get; set; } = false;

        /// <summary>اگر روشن باشد، به‌جای انتخاب دستی، همهٔ متن‌های نقشه خوانده می‌شود.</summary>
        public bool WholeDrawing { get; set; } = false;

        public double LinkMinFactor { get; set; } = 1;
        public double LinkMaxFactor { get; set; } = 15;
        public double LinkFallbackFactor { get; set; } = 60;
        public double CountFactor { get; set; } = 1;

        public int ColumnRangeRight { get; set; } = 6;
        public int ColumnRangeLeft { get; set; } = 4;
    }

    public class StirrupSettings
    {
        public string ElementType { get; set; } = "beam";
        public double CoverCm { get; set; } = 4;
        public string CoverUnit { get; set; } = "cm";
        public double RegionHeightCm { get; set; } = 9;
        public double TypeCount { get; set; } = 1;
        public string AxisShape { get; set; } = "circle";
        public bool UseLayer { get; set; }
        public string LayerName { get; set; } = "";
    }

    public class PlSettings
    {
        public string Symbol { get; set; } = "T";
        public double Diameter { get; set; } = 18;
        public bool UseLayer { get; set; }
        public string LayerName { get; set; } = "";
        public double Scale { get; set; } = 100; // legacy ratio denominator
        public double ScaleNumerator { get; set; } = 1;
        public double ScaleDenominator { get; set; } = 1;
        public double MeasurementFactor
        {
            get
            {
                if (!(ScaleNumerator > 0) || !(ScaleDenominator > 0) ||
                    double.IsInfinity(ScaleNumerator) || double.IsInfinity(ScaleDenominator))
                    throw new ArgumentException("نسبت برداشت باید مثبت و معتبر باشد.");
                return ScaleDenominator / ScaleNumerator;
            }
        }
        public double SumByLengthM { get; set; }
        public double SpacingCm { get; set; } = 15;
        public double StockLengthM { get; set; } = 12;
    }

    /// <summary>یک «شکل» دلخواه که کاربر تعریف می‌کند و کدش در اتریبیوت شکل نوشته می‌شود.</summary>
    public class ShapePreset
    {
        public string Id { get; set; }
        public string Title { get; set; }
        public string Code { get; set; }
        public string NotationExample { get; set; } = "";
        public string DimensionMapping { get; set; } = "";
        public string LengthSegments { get; set; } = "";
        public string RemainingDimension { get; set; } = "";
        public int DefinitionVersion { get; set; } = 1;

        /// <summary>long = میلگرد اصلی ، cross = میلگرد عرضی</summary>
        public string Kind { get; set; } = "cross";

        /// <summary>
        /// بخش‌هایی که این خم در آن‌ها دیده می‌شود (ستون، تیر، …).
        /// خالی یعنی در همهٔ بخش‌ها؛ خم تازه فقط در بخش فعال ساخته می‌شود.
        /// </summary>
        public List<string> Sections { get; set; } = new List<string>();
    }

    public class ShapeMap
    {
        public string Straight { get; set; } = "TI";
        public string OneEnd { get; set; } = "TL";
        public string TwoEnd { get; set; } = "TU";
        public string Stirrup { get; set; } = "TO";
        public string Crosstie { get; set; } = "C";
        public string Crosstie90 { get; set; } = "L";
    }

    public class LabelSettings
    {
        /// <summary>اگر روشن باشد، اندازهٔ برچسب از ارتفاع متنِ خودِ نقشه گرفته می‌شود.</summary>
        public bool AutoSize { get; set; } = false;
        public double TextMultiplier { get; set; } = 0.5;

        /// <summary>مخرج مقیاس نقشه: ۱ یعنی 1:1، ۱۰۰ یعنی 1:100</summary>
        public int Scale { get; set; } = 100;

        /// <summary>اگر روشن باشد مقیاس برعکس است: ۱۰۰ یعنی 100:1 (نقشه بزرگ‌نمایی‌شده)</summary>
        public bool ScaleUp { get; set; } = false;

        /// <summary>ارتفاع متن برچسب روی کاغذ (میلی‌متر)</summary>
        public double PaperHeightMm { get; set; } = 2.5;

        /// <summary>محل نشستن برچسب نسبت به متن: right | left | top</summary>
        public string Placement { get; set; } = "auto";
        public double PlacementGapFactor { get; set; } = 0.55;
        public bool AlignInRow { get; set; } = false;

        public static int[] Scales = { 1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500 };

        /// <summary>همهٔ گزینه‌های 1:N و N:1</summary>
        public static string[] ScaleLabels()
        {
            var list = new List<string>();
            list.Add("1:1");
            foreach (int n in Scales) if (n != 1) list.Add("1:" + n);
            foreach (int n in Scales) if (n != 1) list.Add(n + ":1");
            return list.ToArray();
        }

        public string ScaleText { get { return ScaleUp ? Scale + ":1" : "1:" + Scale; } }

        /// <summary>ضریبی که ارتفاع کاغذ را به ارتفاع نقشه تبدیل می‌کند.</summary>
        public double Factor
        {
            get
            {
                double n = Math.Max(Scale, 1);
                return ScaleUp ? 1.0 / n : n;
            }
        }

        /// <summary>متن مقیاس را می‌خواند و روی تنظیمات می‌نشاند. مثلاً "1:100" یا "100:1"</summary>
        public void SetFromText(string text)
        {
            if (string.IsNullOrEmpty(text)) return;
            int i = text.IndexOf(':');
            if (i < 0)
            {
                int v0;
                if (int.TryParse(text, out v0) && v0 > 0) { Scale = v0; ScaleUp = false; }
                return;
            }
            int a, b;
            if (!int.TryParse(text.Substring(0, i), out a)) return;
            if (!int.TryParse(text.Substring(i + 1), out b)) return;
            if (a <= 0 || b <= 0) return;
            if (b == 1) { Scale = a; ScaleUp = true; }
            else { Scale = b; ScaleUp = false; }
        }

        public static double UnitFactor(string unit)
        {
            if (string.Equals(unit, "cm", StringComparison.OrdinalIgnoreCase)) return 10;
            if (string.Equals(unit, "m", StringComparison.OrdinalIgnoreCase)) return 1000;
            return 1;
        }

        /// <summary>ارتفاع متن برچسب در واحدهای خود نقشه.</summary>
        public double DrawingHeight(string unit)
        {
            double h = Math.Max(PaperHeightMm, 0.3) * Factor / UnitFactor(unit);
            return Math.Round(h, 6);
        }
    }

    public class AmSettings
    {
        public int Version { get; set; } = 11;

        /// <summary>نام بلوک برچسب انتخاب‌شده در بخش «اتریبیوت ها». خالی = بلوک پیش‌فرض برنامه (buble).</summary>
        public string AttributeBlock { get; set; } = "";

        /// <summary>مسیر فایل «حالت اتریبیوت.dwg» برای وقتی بلوک در نقشه نیست.</summary>
        public string AttributeTemplate { get; set; } = "";

        /// <summary>
        /// بخش فعال ساختمان: ستون، تیر، فونداسیون، دیوار برشی یا دیوار حائل.
        /// هر بخش مدل اتریبیوت خودش را برای میلگرد اصلی، عرضی و هندسه دارد.
        /// </summary>
        public Dictionary<string,bool> SpacingTargets { get; set; } = new Dictionary<string,bool>();
        public string SpacingRounding { get; set; } = "nearest";
        public bool SpacingAddOne { get; set; } = true;

        public bool UsesSpacing(string direction)
        {
            bool enabled;
            return SpacingTargets == null || !SpacingTargets.TryGetValue(ActiveSection+"_"+direction,out enabled) || enabled;
        }

        public int SpacingCount(decimal range, decimal spacing)
        {
            if (range<=0 || spacing<=0) throw new System.ArgumentOutOfRangeException();
            decimal q=range/spacing;
            decimal n=SpacingRounding=="up" ? decimal.Ceiling(q) : SpacingRounding=="down" ? decimal.Floor(q)
                : decimal.Round(q,0,MidpointRounding.AwayFromZero);
            return checked((int)n + (SpacingAddOne ? 1 : 0));
        }

        public string ActiveSection { get; set; } = "column";

        /// <summary>
        /// مدل اتریبیوت هر بخش و هر نقش. کلید به شکل «بخش|نقش» است، مثلاً <c>column|main</c>.
        /// نقش‌ها: main = میلگرد اصلی، cross = میلگرد عرضی، geom = ساخت از خط و پلی‌لاین.
        /// مقدار خالی یعنی از مدل پیش‌فرض کلی (<see cref="AttributeBlock"/>) استفاده شود.
        /// </summary>
        public Dictionary<string, string> SectionModels { get; set; } = new Dictionary<string, string>();

        /// <summary>مدل اتریبیوت یک بخش و نقش مشخص؛ در نبودش مدل کلی برمی‌گردد.</summary>
        public string ModelFor(string section, string role)
        {
            string key = (string.IsNullOrWhiteSpace(section) ? "column" : section) + "|" +
                         (string.IsNullOrWhiteSpace(role) ? "main" : role);

            string id;
            if (SectionModels != null && SectionModels.TryGetValue(key, out id) && !string.IsNullOrWhiteSpace(id))
                return id;

            return AttributeBlock ?? "";
        }
        public ShapeMap Shapes { get; set; } = new ShapeMap();

        /// <summary>شکل‌های دلخواه کاربر (کنار سه شکل پیش‌فرض).</summary>
        public List<ShapePreset> ShapePresets { get; set; } = new List<ShapePreset>();

        // Per-section visibility is separate from definitions used by drawings.
        public Dictionary<string, List<string>> ShapeSectionSelections { get; set; } = new Dictionary<string, List<string>>();
        public List<string> ArchivedShapeIds { get; set; } = new List<string>();

        /// <summary>مقادیر پیش‌فرض فرم «جزئیات اتریبیوت» بر اساس تگ.</summary>
        public Dictionary<string, string> GeomDefaults { get; set; } = new Dictionary<string, string>();

        /* ---------- ظاهر برنامه ---------- */

        /// <summary>تم رنگی: dark, midnight, slate, light, emerald, plum.</summary>
        public string Theme { get; set; } = "dark";

        /// <summary>حالت شیشه‌ای/مات: پنل‌ها نیمه‌شفاف با بلور پشت می‌شوند.</summary>
        public bool Glass { get; set; } = false;

        /// <summary>نام فایل عکس پس‌زمینه داخل پوشهٔ وب برنامه؛ خالی یعنی بدون عکس.</summary>
        public string BackgroundImage { get; set; } = "";

        /// <summary>شفافیت عکس پس‌زمینه، ۰ تا ۱۰۰.</summary>
        public int BackgroundOpacity { get; set; } = 100;

        /// <summary>میزان محو بودن عکس پس‌زمینه، ۰ تا ۳۰ پیکسل.</summary>
        public int BackgroundBlur { get; set; } = 0;
        public LabelSettings Label { get; set; } = new LabelSettings();
        public LongBarSettings LongBar { get; set; } = new LongBarSettings();
        public StirrupSettings Stirrup { get; set; } = new StirrupSettings();
        public PlSettings Pl { get; set; } = new PlSettings();
        // میلگرد عرضی — سه زاویه
        public List<BendRow> StirrupBends { get; set; } = DefaultStirrupBends();          // ۹۰
        public List<BendRow> StirrupBends135 { get; set; } = DefaultStirrupBends135();
        public List<BendRow> StirrupBends180 { get; set; } = DefaultStirrupBends180();

        // میلگرد طولی — دو زاویه
        public List<BendRow> LongBends { get; set; } = DefaultLongBends();                // ۹۰
        public List<BendRow> LongBends180 { get; set; } = DefaultLongBends180();

        public static List<BendRow> DefaultStirrupBends()
        {
            // مقدار خم میلگرد عرضی به ازای هر سایز (در واحد نقشه)
            var r = new List<BendRow>();
            int[] d = { 10, 12, 14, 16, 18, 20, 22, 25, 28, 32 };
            double[] hook = { 9, 10, 11, 12, 13, 14, 15, 16.5, 18, 20 };
            for (int i = 0; i < d.Length; i++)
                r.Add(new BendRow { Diameter = d[i], ArcCm = 0, TailCm = 0, TotalCm = hook[i] });
            return r;
        }

        public static List<BendRow> DefaultLongBends()
        {
            // مقدار خم میلگرد طولی به ازای هر سایز (در واحد نقشه)
            var r = new List<BendRow>();
            int[] d = { 10, 12, 14, 16, 18, 20, 22, 25, 28, 32 };
            double[] hook = { 140, 170, 200, 220, 250, 280, 300, 350, 400, 450 };
            for (int i = 0; i < d.Length; i++)
                r.Add(new BendRow { Diameter = d[i], ArcCm = 0, TailCm = 0, TotalCm = hook[i] });
            return r;
        }

        public static List<BendRow> DefaultStirrupBends135()
        {
            // قلاب ۱۳۵ ≈ ۱۰db (همان قاعدهٔ چهار سایز اول خودت: ۱۲، ۱۳، ۱۴، ۱۶)
            var r = new List<BendRow>();
            int[] d = { 10, 12, 14, 16, 18, 20, 22, 25, 28, 32 };
            double[] hook = { 12, 13, 14, 16, 18, 20, 22, 25, 28, 32 };
            for (int i = 0; i < d.Length; i++)
                r.Add(new BendRow { Diameter = d[i], ArcCm = 0, TailCm = 0, TotalCm = hook[i] });
            return r;
        }

        public static List<BendRow> DefaultStirrupBends180()
        {
            // قلاب ۱۸۰ ≈ ۱۲db (نیم‌دایره با شعاع ۲٫۵db + دنبالهٔ ۴db)
            var r = new List<BendRow>();
            int[] d = { 10, 12, 14, 16, 18, 20, 22, 25, 28, 32 };
            double[] hook = { 12, 14, 17, 19, 22, 24, 26, 30, 34, 38 };
            for (int i = 0; i < d.Length; i++)
                r.Add(new BendRow { Diameter = d[i], ArcCm = 0, TailCm = 0, TotalCm = hook[i] });
            return r;
        }

        public static List<BendRow> DefaultLongBends180()
        {
            // همان قاعدهٔ ۱۲db
            var r = new List<BendRow>();
            int[] d = { 10, 12, 14, 16, 18, 20, 22, 25, 28, 32 };
            double[] hook = { 12, 14, 17, 19, 22, 24, 26, 30, 34, 38 };
            for (int i = 0; i < d.Length; i++)
                r.Add(new BendRow { Diameter = d[i], ArcCm = 0, TailCm = 0, TotalCm = hook[i] });
            return r;
        }

        public double HookTotalCm(List<BendRow> table, int dia)
        {
            var row = table.Find(x => x.Diameter == dia && x.TotalCm > 0);
            if (row != null) return row.TotalCm;

            var filled = table.FindAll(x => x.TotalCm > 0);
            filled.Sort((a, b) => Math.Abs(a.Diameter - dia).CompareTo(Math.Abs(b.Diameter - dia)));
            return filled.Count > 0 ? filled[0].TotalCm : 0;
        }

        static string Folder
        {
            get
            {
                var dir = ProfilePaths.DirectoryFor(Environment.SpecialFolder.ApplicationData);
                if (!Directory.Exists(dir)) Directory.CreateDirectory(dir);
                return dir;
            }
        }

        public static string FilePath { get { return Path.Combine(Folder, "settings.json"); } }

        internal static string StandalonePath
        {
            get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
                                      "AttributeMaker", "settings.json"); }
        }

        public static AmSettings Load()
        {
            if (!File.Exists(FilePath) && !string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("DM_ATT_PROFILE"))
                && File.Exists(StandalonePath))
            {
                try { return ImportStandalone(); }
                catch (Exception ex) { Log.Write("Standalone settings: " + ex.Message); }
            }
            return ReadSettings(FilePath, false);
        }

        internal static AmSettings ImportStandalone()
        {
            if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("DM_ATT_PROFILE")) || !File.Exists(StandalonePath))
                throw new InvalidOperationException("تنظیمات نسخهٔ مستقل پیدا نشد.");
            var settings = ReadSettings(StandalonePath, true);
            AttributeLibrary.ImportStandaloneModels(settings);
            if (File.Exists(FilePath))
            {
                var current = ReadSettings(FilePath, false);
                settings.Theme = current.Theme;
                settings.BackgroundImage = current.BackgroundImage;
                settings.BackgroundOpacity = current.BackgroundOpacity;
                settings.BackgroundBlur = current.BackgroundBlur;
            }
            else settings.BackgroundImage = "";
            string temp = FilePath + "." + Guid.NewGuid().ToString("N") + ".tmp";
            try
            {
                File.WriteAllText(temp, new JavaScriptSerializer().Serialize(settings), System.Text.Encoding.UTF8);
                if (File.Exists(FilePath)) File.Replace(temp, FilePath, FilePath + ".before-import");
                else File.Move(temp, FilePath);
            }
            finally { if (File.Exists(temp)) File.Delete(temp); }
            return settings;
        }

        static AmSettings ReadSettings(string path, bool importing)
        {
            try
            {
                if (File.Exists(path))
                {
                    var json = File.ReadAllText(path, System.Text.Encoding.UTF8);
                    var s = new JavaScriptSerializer().Deserialize<AmSettings>(json);
                    if (s != null)
                    {
                        if (s.Label == null) s.Label = new LabelSettings();
                        // جدول خم اگر خالی/ناقص باشد برنامه مقدار قلاب ۰ می‌دهد و شکل‌ها خراب می‌شوند
                        if (s.LongBends == null || s.LongBends.Count == 0) s.LongBends = DefaultLongBends();
                        if (s.StirrupBends == null || s.StirrupBends.Count == 0) s.StirrupBends = DefaultStirrupBends();
                        if (s.StirrupBends135 == null || s.StirrupBends135.Count == 0) s.StirrupBends135 = DefaultStirrupBends135();
                        if (s.StirrupBends180 == null) s.StirrupBends180 = DefaultStirrupBends180();
                        if (s.LongBends180 == null) s.LongBends180 = DefaultLongBends180();
                        if (s.Shapes == null) s.Shapes = new ShapeMap();
                        if (s.ShapePresets == null) s.ShapePresets = new List<ShapePreset>();
                        if (s.ShapeSectionSelections == null) s.ShapeSectionSelections = new Dictionary<string, List<string>>();
                        if (s.ArchivedShapeIds == null) s.ArchivedShapeIds = new List<string>();
                        if (s.GeomDefaults == null) s.GeomDefaults = new Dictionary<string, string>();
                        if (s.SectionModels == null) s.SectionModels = new Dictionary<string, string>();
                        if (string.IsNullOrWhiteSpace(s.Theme)) s.Theme = "dark";
                        if (s.BackgroundOpacity < 0) s.BackgroundOpacity = 0;
                        if (s.BackgroundOpacity > 100) s.BackgroundOpacity = 100;
                        if (s.BackgroundBlur < 0) s.BackgroundBlur = 0;
                        if (s.BackgroundBlur > 30) s.BackgroundBlur = 30;
                        if (string.IsNullOrWhiteSpace(s.ActiveSection)) s.ActiveSection = "column";
                        if (s.LongBar == null) s.LongBar = new LongBarSettings();

                        if (json.IndexOf("\"Version\"", StringComparison.OrdinalIgnoreCase) < 0)
                            s.Version = 0;
                        s.NormalizePhase3();
                        return s;
                    }
                }
            }
            catch { }
            if (importing) throw new InvalidOperationException("فایل تنظیمات نسخهٔ مستقل معتبر نیست.");
            return new AmSettings();
        }

        public void NormalizePhase3()
        {
            if (Pl == null) Pl = new PlSettings();
            if (Stirrup == null) Stirrup = new StirrupSettings();
            if (Version < 11)
            {
                Label.TextMultiplier = 1;
                if (Pl.Scale > 0) { Pl.ScaleNumerator = Pl.Scale * LabelSettings.UnitFactor(LongBar.Unit) / 1000.0; Pl.ScaleDenominator = 1; }
                Version = 11;
            }
            if (!string.IsNullOrWhiteSpace(Stirrup.CoverUnit) && Stirrup.CoverUnit != "cm")
            {
                Stirrup.CoverCm *= LabelSettings.UnitFactor(Stirrup.CoverUnit) / 10.0;
                Stirrup.CoverUnit = "cm";
            }
            else if (string.IsNullOrWhiteSpace(Stirrup.CoverUnit)) Stirrup.CoverUnit = "cm";
        }

        public void Save()
        {
            string file = FilePath;
            string temp = file + "." + Guid.NewGuid().ToString("N") + ".tmp";
            try
            {
                var json = new JavaScriptSerializer().Serialize(this);
                File.WriteAllText(temp, json, System.Text.Encoding.UTF8);
                if (File.Exists(file)) File.Replace(temp, file, null);
                else File.Move(temp, file);
            }
            catch (Exception ex)
            {
                Log.Write("Settings save: " + ex.Message);
                throw new IOException("ذخیره تنظیمات انجام نشد. مسیر و دسترسی نوشتن را بررسی کنید.", ex);
            }
            finally { try { File.Delete(temp); } catch (IOException) { } }
        }
    }
}
