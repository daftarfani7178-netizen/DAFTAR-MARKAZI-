using System;
using System.Collections.Generic;
using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace AttributeMakerApp.Core
{
    public struct Vec3
    {
        public double X, Y, Z;
        public Vec3(double x, double y, double z) { X = x; Y = y; Z = z; }
        public double DistanceTo(Vec3 o)
        {
            double dx = X - o.X, dy = Y - o.Y;
            return Math.Sqrt(dx * dx + dy * dy);
        }
    }

    public class TextItem
    {
        public string Handle = "";
        public string Raw = "";
        public Vec3 Position;
        public double Height;
        public bool IsMText;
        public string Layer = "";
        public string BlockName = "";           // اگر متن داخل بلوک باشد، نام بلوک
        public double MinX, MinY, MaxX, MaxY;   // کادر دور متن (از خود اتوکد)
        public double X { get { return Position.X; } }
        public double Y { get { return Position.Y; } }

        /// <summary>اگر کادر واقعی نیامده باشد، با تخمین پر می‌شود.</summary>
        public void EnsureBox()
        {
            if (MaxX > MinX && MaxY > MinY) return;
            double h = Height > 0 ? Height : 1;
            MinX = X;
            MinY = Y - h * 0.25;
            MaxX = X + Math.Max((Raw ?? "").Length, 1) * h * 0.62;
            MaxY = Y + h;
        }
    }

    /// <summary>یک گروه میلگرد که از یک متن نقشه خوانده شده است.</summary>
    public class BarCallout
    {
        public TextItem Source;
        public string Raw = "";

        public int Partial = 1;          // ضریب/پارتیکال: 2x1T25 → ۲ ، *2T10 → ۲
        public bool ExplicitCount;
        public int Count = 1;            // تعداد
        public int Diameter = 0;         // قطر
        public int Legs = 0;             // تعداد شاخه در خاموت مرکب: 24x(3Ø8) → ۳
        public string SpacingRaw = "";   // همان‌طور که در نقشه نوشته شده: "75" یا "25cm"
        public double? Length;           // عدد خام L=
        public string LengthRawText = "";// عدد همان‌طور که نوشته شده: 4.00
        public string LengthUnit = "";   // mm / cm / m (خالی = واحد پیش‌فرض)
        public double LengthCm;          // تبدیل‌شده به سانتی‌متر
        public string Suffix = "";       // Cont. / Add / TYP / TOP / BOT / Torsion ...
        public string Position = "";     // شمارهٔ پوز: -11 یا pos.T1b
        public bool IsStirrup;           // خاموت/سنجاقی (دارای فاصله و بدون طول)
        public bool HasSpacing { get { return !string.IsNullOrEmpty(SpacingRaw); } }
        public bool HasLength { get { return Length.HasValue; } }

        public string DiameterText(string symbol)
        {
            string s = symbol + Diameter.ToString();
            if (HasSpacing) s += "@" + SpacingRaw;
            return s;
        }
    }

    public class ParsedText
    {
        public TextItem Item;
        public double? Length;
        public int? Count;
        public int? Diameter;
        public int? SectionCount;
        public TextItem CountSource;
        public TextItem SectionSource;
        public List<BarCallout> Callouts = new List<BarCallout>();

        public bool IsLength { get { return Length.HasValue; } }
        public bool IsCountDiam { get { return Count.HasValue && Diameter.HasValue; } }
    }

    public static class TextParser
    {
        static readonly char[] PersianDigits = { '۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹' };
        static readonly char[] ArabicDigits = { '٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩' };

        // حداکثر تعداد معقول برای یک فراخوان میلگرد؛ بیشتر از این یعنی عدد ابعاد است
        const int MaxReasonableCount = 400;

        public static string NormalizeDigits(string s)
        {
            if (string.IsNullOrEmpty(s)) return s;
            var sb = new StringBuilder(s.Length);
            foreach (var ch in s)
            {
                int idx = Array.IndexOf(PersianDigits, ch);
                if (idx < 0) idx = Array.IndexOf(ArabicDigits, ch);
                if (idx >= 0) sb.Append((char)('0' + idx));
                else if (ch == '\u066B' || ch == '\u060C') sb.Append('.');
                else sb.Append(ch);
            }
            return sb.ToString();
        }

        /// <summary>ضریب ابتدای متن: «2x1T25» → ۲ ، «*2T10@70» → ۲ ، «+1xT10@75» → ۱</summary>
        public static int ParsePartial(string text)
        {
            if (string.IsNullOrEmpty(text)) return 1;
            var clean = NormalizeDigits(text);
            int v;

            var m = Regex.Match(clean, @"^\s*(\d+)\s*[xX×*]\s*\d+");
            if (m.Success && int.TryParse(m.Groups[1].Value, out v) && v > 0) return v;

            m = Regex.Match(clean, @"^\s*[*+]\s*(\d+)\s*[xX]?\s*[TØΦφФ#FfDdت]");
            if (m.Success && int.TryParse(m.Groups[1].Value, out v) && v > 0) return v;

            return 1;
        }

        /// <summary>«n=14» → ۱۴</summary>
        public static bool TryParseNEquals(string text, out int n)
        {
            n = 0;
            if (string.IsNullOrEmpty(text)) return false;
            var m = Regex.Match(NormalizeDigits(text), @"[nN]\s*[=:]\s*(\d+)");
            return m.Success && int.TryParse(m.Groups[1].Value, out n) && n > 0;
        }

        /// <summary>ابعاد مقطع را از متنی مثل 70x70 یا 55*60 یا 40x40cm می‌خواند (همیشه میلی‌متر).</summary>
        public static bool TryParseSection(string text, out double a, out double b, string drawingUnit = "mm", bool allowMillimeterFallback = false)
        {
            a = 0; b = 0;
            if (string.IsNullOrEmpty(text)) return false;
            var s = NormalizeDigits(text);
            var m = Regex.Match(s, @"(?<![0-9A-Za-z.])(\d+(?:[.,]\d+)?)\s*[xX×*]\s*(\d+(?:[.,]\d+)?)(?:\s*(?<u>mm|cm|m)\b)?(?![0-9A-Za-z.ØΦφФ#ت])",
                RegexOptions.IgnoreCase);
            if (!m.Success) return false;
            if (!double.TryParse(m.Groups[1].Value.Replace(',', '.'), NumberStyles.Any, CultureInfo.InvariantCulture, out a)) return false;
            if (!double.TryParse(m.Groups[2].Value.Replace(',', '.'), NumberStyles.Any, CultureInfo.InvariantCulture, out b)) return false;

            double rawA = a, rawB = b;
            string u = m.Groups["u"].Success ? m.Groups["u"].Value.ToLowerInvariant() : "";
            if (u == "cm") { a *= 10; b *= 10; }
            else if (u == "m") { a *= 1000; b *= 1000; }
            else if (u.Length == 0) { a *= LabelSettings.UnitFactor(drawingUnit); b *= LabelSettings.UnitFactor(drawingUnit); }   // 40x40 → 400x400

            // Some drawings label column dimensions in mm even when the drawing
            // length unit is cm. Fall back only when the configured unit is
            // outside the supported section range and the mm interpretation fits.
            if (allowMillimeterFallback && u.Length == 0 && (a > 5000 || b > 5000) && rawA >= 100 && rawB >= 100 && rawA <= 5000 && rawB <= 5000)
            { a = rawA; b = rawB; }
            // اعداد کوچک (مثل 2x1 در «2x1T25») ابعاد مقطع نیستند
            return a >= 100 && b >= 100 && a <= 5000 && b <= 5000;
        }

        /// <summary>کدهای قالب‌بندی MText را پاک می‌کند و %%c را به Ø تبدیل می‌کند.</summary>
        public static string Clean(string s)
        {
            if (string.IsNullOrEmpty(s)) return "";
            s = s.Replace("\\P", "\n").Replace("\\p", "\n");
            s = Regex.Replace(s, @"\\[A-Za-z][^;\\]*;", " ");      // \A1; \H1.5x; \fTahoma|b0|i0;
            s = Regex.Replace(s, @"\\[A-Za-z]", " ");               // \L \O \~ باقی‌مانده
            s = Regex.Replace(s, @"[{}]", " ");
            s = s.Replace("%%d", "°").Replace("%%D", "°")
                 .Replace("%%c", "Ø").Replace("%%C", "Ø")
                 .Replace("%%p", "±").Replace("%%P", "±")
                 .Replace("%%u", " ").Replace("%%U", " ");
            s = NormalizeDigits(s);
            s = Regex.Replace(s, @"[ \t]+", " ");
            return s.Trim();
        }

        // ------------------------------------------------------------------ bars

        static readonly Regex RxBar = new Regex(
            @"(?<pre>(?<pn>\d{1,3})\s*[xX×*]\s*)?(?<cnt>\d{1,3})?\s*(?<sym>Ø|Φ|φ|Ф|T|F|D|d|#|ت|”|“|""|″)\s*(?<dia>\d{1,2})(?!\d)",
            RegexOptions.IgnoreCase);

        // قطر بدون نماد: «8@10cm» یا «2 14@15cm»
        static readonly Regex RxBareAt = new Regex(
            @"(?<![0-9.,])(?:(?<cnt>\d{1,3})\s+)?(?<dia>\d{1,2})\s*@\s*(?<sp>\d+(?:[.,]\d+)?)\s*(?<u>mm|cm|m\b)?",
            RegexOptions.IgnoreCase);

        // خاموت مرکب: 24x(3Ø8)@15cm  →  ۲۴ خاموت سه‌شاخه
        static readonly Regex RxLegs = new Regex(
            @"(?<cnt>\d{1,3})\s*[xX×*]\s*\(\s*(?<legs>\d{1,3})\s*(?<sym>Ø|Φ|φ|Ф|T|F|D|d|#|ت|”|“|""|″)\s*(?<dia>\d{1,2})\s*\)",
            RegexOptions.IgnoreCase);

        // قطر بدون نماد و بدون فاصله: «2 20» در متنی که خط L= دارد
        static readonly Regex RxBarePair = new Regex(
            @"^\s*(?<cnt>\d{1,3})\s+(?<dia>\d{1,2})\s*$");

        static readonly Regex RxSpacing = new Regex(
            @"^\s*@\s*(?<sp>\d+(?:[.,]\d+)?)\s*(?<u>mm|cm|m\b)?",
            RegexOptions.IgnoreCase);

        static readonly Regex RxLength = new Regex(
            @"(?<![A-Za-z])L\s*=\s*(?<v>\d+(?:[.,]\d+)?)\s*(?<u>mm|cm|m\b)?",
            RegexOptions.IgnoreCase);

        // طول داخل پرانتز: «3Ø16(1070cm)» یا «2Ø20(210)»
        static readonly Regex RxParenLength = new Regex(
            @"\(\s*(?<v>\d{2,6}(?:[.,]\d+)?)\s*(?<u>mm|cm|m\b)?\s*\)",
            RegexOptions.IgnoreCase);

        /// <summary>متن را به خطوط می‌شکند؛ هر خط جداگانه پارس می‌شود (چون MText چندخطی است).</summary>
        static List<string> Lines(string raw)
        {
            var clean = Clean(raw);
            var list = new List<string>();
            foreach (var l in clean.Split('\n'))
            {
                var t = l.Trim();
                if (t.Length > 0) list.Add(t);
            }
            return list;
        }

        static string NormalizeParenProducts(string s)
        {
            // (2*8)Ø10  →  2x8Ø10
            s = Regex.Replace(s, @"\(\s*(\d{1,3})\s*[*xX×]\s*(\d{1,3})\s*\)", "$1x$2");
            // 2x(1 F 8) → 2x1 F 8     (پرانتز بعد از ضرب)
            s = Regex.Replace(s, @"(\d\s*[xX×]\s*)\(\s*", "$1");
            s = Regex.Replace(s, @"\)\s*@", " @");
            return s;
        }

        static bool IsValidDia(int d)
        {
            return d >= 6 && d <= 40;
        }

        /// <summary>همهٔ گروه‌های میلگرد یک متن. برای «1Ø20+2Ø16,L=630cm» دو گروه برمی‌گرداند.</summary>
        public static List<BarCallout> ParseAll(string raw, LongBarSettings cfg)
        {
            var result = new List<BarCallout>();
            if (string.IsNullOrEmpty(raw)) return result;

            var allLines = Lines(raw);
            bool textHasLength = false;
            foreach (var l in allLines) if (RxLength.IsMatch(l)) { textHasLength = true; break; }

            foreach (var line in allLines)
            {
                // خاموت مرکب: «24x(3Ø8)@15cm» → ۲۴ خاموت، هر کدام ۳ شاخه Ø8
                var lm0 = RxLegs.Match(line);
                if (lm0.Success)
                {
                    int lc, ll, ld;
                    if (int.TryParse(lm0.Groups["cnt"].Value, out lc) &&
                        int.TryParse(lm0.Groups["legs"].Value, out ll) &&
                        int.TryParse(lm0.Groups["dia"].Value, out ld) &&
                        IsValidDia(ld) && lc > 0 && lc <= MaxReasonableCount)
                    {
                        var cl = new BarCallout
                        {
                            Raw = line,
                            Count = lc, ExplicitCount = true,
                            Partial = 1,
                            Legs = ll,
                            Diameter = ld,
                            IsStirrup = true,
                            Suffix = DetectSuffix(line)
                        };
                        var sp0 = RxSpacing.Match(line.Substring(lm0.Index + lm0.Length));
                        if (sp0.Success)
                        {
                            cl.SpacingRaw = sp0.Groups["sp"].Value.Replace(',', '.') +
                                            (sp0.Groups["u"].Success ? sp0.Groups["u"].Value.ToLowerInvariant() : "");
                        }
                        double lv0, lcm0; string lu0;
                        if (TryFirstLength(allLines, cfg, out lv0, out lu0, out lcm0))
                        {
                            cl.Length = lv0; cl.LengthUnit = lu0; cl.LengthCm = lcm0;
                        }
                        result.Add(cl);
                        continue;
                    }
                }

                var s = NormalizeParenProducts(line);

                // طول‌های خط (ممکن است هر گروه طول خودش را داشته باشد)
                var lengths = new List<double?>();
                var lengthUnits = new List<string>();
                var lengthRaw = new List<string>();
                var lengthPos = new List<int>();
                foreach (Match lm in RxLength.Matches(s))
                {
                    double v;
                    bool ok = double.TryParse(lm.Groups["v"].Value.Replace(',', '.'),
                        NumberStyles.Any, CultureInfo.InvariantCulture, out v);
                    // «L=100% Lj» درصد وصله است، نه طول
                    int after = lm.Index + lm.Length;
                    bool percent = after < s.Length && s.Substring(after).TrimStart().StartsWith("%");
                    if (!ok || percent) { lengths.Add(null); lengthUnits.Add(""); lengthRaw.Add(""); }
                    else
                    {
                        lengths.Add(v);
                        lengthUnits.Add(lm.Groups["u"].Success ? lm.Groups["u"].Value.ToLowerInvariant() : "");
                        lengthRaw.Add(lm.Groups["v"].Value.Replace(',', '.'));
                    }
                    lengthPos.Add(lm.Index);
                }

                // اگر L= نبود، طول داخل پرانتز را قبول کن: 3Ø16(1070cm)
                if (lengths.Count == 0)
                {
                    var pm2 = RxParenLength.Match(s);
                    if (pm2.Success)
                    {
                        double v2;
                        if (double.TryParse(pm2.Groups["v"].Value.Replace(',', '.'),
                            NumberStyles.Any, CultureInfo.InvariantCulture, out v2))
                        {
                            lengths.Add(v2);
                            lengthUnits.Add(pm2.Groups["u"].Success ? pm2.Groups["u"].Value.ToLowerInvariant() : "");
                            lengthRaw.Add(pm2.Groups["v"].Value.Replace(',', '.'));
                            lengthPos.Add(pm2.Index);
                        }
                    }
                }

                int defaultLen = -1;   // اگر فقط یک L= در خط باشد، برای همهٔ گروه‌ها
                if (lengths.Count == 1) defaultLen = 0;

                var tokenMatches = RxBar.Matches(s);
                if (tokenMatches.Count == 0)
                {
                    // متن‌هایی که قطر بدون نماد نوشته شده: «8@10cm» یا «2 14@15cm»
                    var bare = ParseBare(line, cfg, textHasLength);
                    if (bare != null)
                    {
                        if (!bare.HasLength)
                        {
                            double lv, lcm; string lu;
                            if (TryFirstLength(allLines, cfg, out lv, out lu, out lcm))
                            {
                                bare.Length = lv; bare.LengthUnit = lu; bare.LengthCm = lcm;
                            }
                        }
                        result.Add(bare);
                    }
                    continue;
                }

                int groupIndex = 0;
                foreach (Match m in tokenMatches)
                {
                    int dia;
                    if (!int.TryParse(m.Groups["dia"].Value, out dia) || !IsValidDia(dia)) continue;

                    var c = new BarCallout
                    {
                        Source = null,
                        Raw = line,
                        Diameter = dia
                    };

                    // --- تعداد و پارتیکال
                    int pn = 0, cnt = 0;
                    if (m.Groups["pn"].Success) int.TryParse(m.Groups["pn"].Value, out pn);
                    if (m.Groups["cnt"].Success) int.TryParse(m.Groups["cnt"].Value, out cnt);

                    bool leadingStar = Regex.IsMatch(s.Substring(0, m.Index), @"^\s*[*+]\s*$");
                    if (leadingStar && cnt > 0)
                    {
                        // *2T10@100  →  پارتیکال ۲، تعداد ۱
                        if (pn == 0) pn = cnt;
                        cnt = 1;
                    }
                    else if (leadingStar && cnt == 0 && pn == 0)
                    {
                        var pm = Regex.Match(s, @"^\s*[*+]\s*(\d{1,3})");
                        if (pm.Success) { int.TryParse(pm.Groups[1].Value, out pn); }
                    }

                    if (cnt > MaxReasonableCount) cnt = 0;   // عدد ابعاد، نه تعداد

                    c.Partial = pn > 0 ? pn : 1;
                    c.ExplicitCount = cnt > 0 && !leadingStar;
                    c.Count = cnt > 0 ? cnt : 1;

                    // --- فاصله (@)
                    int after2 = m.Index + m.Length;
                    var sm = RxSpacing.Match(s.Substring(after2));
                    if (sm.Success)
                    {
                        c.SpacingRaw = sm.Groups["sp"].Value.Replace(',', '.');
                        if (sm.Groups["u"].Success) c.SpacingRaw += sm.Groups["u"].Value.ToLowerInvariant();
                        after2 += sm.Length;
                    }

                    // --- طول
                    int li = -1;
                    for (int k = 0; k < lengthPos.Count; k++)
                        if (lengthPos[k] > m.Index) { li = k; break; }
                    if (li < 0 && defaultLen >= 0) li = 0;
                    if (li >= 0 && lengths[li].HasValue)
                    {
                        c.Length = lengths[li];
                        c.LengthUnit = lengthUnits[li];
                        c.LengthRawText = li < lengthRaw.Count ? lengthRaw[li] : "";
                        c.LengthCm = ToCm(lengths[li].Value, lengthUnits[li], cfg);
                    }
                    else if (defaultLen >= 0 && lengths[0].HasValue)
                    {
                        c.Length = lengths[0];
                        c.LengthUnit = lengthUnits[0];
                        c.LengthRawText = lengthRaw.Count > 0 ? lengthRaw[0] : "";
                        c.LengthCm = ToCm(lengths[0].Value, lengthUnits[0], cfg);
                    }

                    // --- شمارهٔ پوز انتهای متن:  #10@100-11
                    var posm = Regex.Match(s.Substring(after2), @"^\s*-\s*(\d{1,3}(?:\s*,\s*\d{1,3})*)");
                    if (posm.Success) c.Position = posm.Groups[1].Value.Replace(" ", "");

                    // --- پسوند
                    c.Suffix = DetectSuffix(s);

                    // خاموت: فاصله دارد، طول ندارد و تعدادِ صریح ندارد.
                    // «14#20@100» یعنی ۱۴ میلگرد توزیعی، نه خاموت.
                    c.IsStirrup = c.Legs > 0 || (c.HasSpacing && !c.HasLength && c.Count <= 1);
                    result.Add(c);
                    groupIndex++;
                }
            }

            return result;
        }

        /// <summary>طول از هر شکلی: L=3500 ، (L=3500) ، (1070cm)</summary>
        public static bool TryParseAnyLength(string raw, LongBarSettings cfg, out double value, out string unit, out double cm)
        {
            value = 0; unit = ""; cm = 0;
            if (string.IsNullOrEmpty(raw)) return false;
            var clean = Clean(raw);

            var m = RxLength.Match(clean);
            if (m.Success)
            {
                int after = m.Index + m.Length;
                bool percent = after < clean.Length && clean.Substring(after).TrimStart().StartsWith("%");
                if (!percent && double.TryParse(m.Groups["v"].Value.Replace(',', '.'),
                        NumberStyles.Any, CultureInfo.InvariantCulture, out value))
                {
                    unit = m.Groups["u"].Success ? m.Groups["u"].Value.ToLowerInvariant() : "";
                    cm = ToCm(value, unit, cfg);
                    return true;
                }
            }

            var p = RxParenLength.Match(clean);
            if (p.Success && double.TryParse(p.Groups["v"].Value.Replace(',', '.'),
                    NumberStyles.Any, CultureInfo.InvariantCulture, out value))
            {
                unit = p.Groups["u"].Success ? p.Groups["u"].Value.ToLowerInvariant() : "";
                cm = ToCm(value, unit, cfg);
                return true;
            }

            value = 0; unit = ""; cm = 0;
            return false;
        }

        /// <summary>اولین L= معتبر در چند خط.</summary>
        static bool TryFirstLength(List<string> lines, LongBarSettings cfg, out double value, out string unit, out double cm)
        {
            value = 0; unit = ""; cm = 0;
            foreach (var l in lines)
            {
                var m = RxLength.Match(l);
                if (!m.Success) continue;
                int after = m.Index + m.Length;
                if (after < l.Length && l.Substring(after).TrimStart().StartsWith("%")) continue;   // L=100% Lj
                if (!double.TryParse(m.Groups["v"].Value.Replace(',', '.'), NumberStyles.Any, CultureInfo.InvariantCulture, out value)) continue;
                unit = m.Groups["u"].Success ? m.Groups["u"].Value.ToLowerInvariant() : "";
                cm = ToCm(value, unit, cfg);
                return true;
            }
            return false;
        }

        /// <summary>قطر بدون نماد (فونت سیمبل خراب شده): «8@10cm» ، «2 14@15cm» ، «2 20» + خط L=</summary>
        static BarCallout ParseBare(string line, LongBarSettings cfg, bool textHasLength)
        {
            var m = RxBareAt.Match(line);
            if (m.Success)
            {
                int dia;
                if (int.TryParse(m.Groups["dia"].Value, out dia) && IsValidDia(dia))
                {
                    int cnt = 0;
                    if (m.Groups["cnt"].Success) int.TryParse(m.Groups["cnt"].Value, out cnt);
                    if (cnt > MaxReasonableCount) cnt = 0;
                    return new BarCallout
                    {
                        Raw = line,
                        ExplicitCount = cnt > 0, Count = cnt > 0 ? cnt : 1,
                        Diameter = dia,
                        SpacingRaw = m.Groups["sp"].Value.Replace(',', '.') +
                                     (m.Groups["u"].Success ? m.Groups["u"].Value.ToLowerInvariant() : ""),
                        IsStirrup = true,
                        Suffix = DetectSuffix(line)
                    };
                }
            }

            if (textHasLength)
            {
                var p = RxBarePair.Match(line);
                if (p.Success)
                {
                    int dia, cnt;
                    if (int.TryParse(p.Groups["dia"].Value, out dia) && IsValidDia(dia) &&
                        int.TryParse(p.Groups["cnt"].Value, out cnt) && cnt > 0 && cnt <= MaxReasonableCount)
                    {
                        var c = new BarCallout { Raw = line, Count = cnt, Diameter = dia, Suffix = DetectSuffix(line) };
                        return c;
                    }
                }
            }
            return null;
        }

        static string DetectSuffix(string s)
        {
            var up = s.ToUpperInvariant();
            if (up.Contains("TORSION")) return "Torsion";
            if (up.Contains("TIES") || up.Contains("TIE")) return "Ties";
            if (up.Contains("CONT")) return "Cont.";
            if (up.Contains("ADD")) return "Add";
            if (up.Contains("TYP")) return "TYP";
            if (up.Contains("TOP") || Regex.IsMatch(up, @"\.\s*T\b")) return "Top";
            if (up.Contains("BOT") || Regex.IsMatch(up, @"\.\s*B\b")) return "Bot";
            if (up.Contains("VER")) return "Ver";
            if (up.Contains("HOR")) return "Hor";
            if (up.Contains("EACH SIDE")) return "Each";
            return "";
        }

        /// <summary>تبدیل طول به سانتی‌متر. واحد خالی یعنی واحد پیش‌فرض تنظیمات.</summary>
        public static double ToCm(double v, string unit, LongBarSettings cfg)
        {
            string u = (unit ?? "").Trim().ToLowerInvariant();
            if (u.Length == 0) u = (cfg != null && !string.IsNullOrWhiteSpace(cfg.Unit)) ? cfg.Unit.Trim().ToLowerInvariant() : "mm";
            if (u == "m") return v * 100.0;
            if (u == "cm") return v;
            return v / 10.0;      // mm
        }

        public static bool LooksLikeBarText(string raw)
        {
            if (string.IsNullOrEmpty(raw)) return false;
            foreach (var line in Lines(raw))
            {
                foreach (Match m in RxBar.Matches(NormalizeParenProducts(line)))
                {
                    int d;
                    if (int.TryParse(m.Groups["dia"].Value, out d) && IsValidDia(d)) return true;
                }
            }
            return false;
        }

        // ------------------------------------------------------- legacy helpers

        public static bool TryParseLength(string clean, LongBarSettings cfg, out double value)
        {
            value = 0;
            if (string.IsNullOrEmpty(clean)) return false;
            var m = RxLength.Match(clean);
            if (m.Success)
                return double.TryParse(m.Groups[1].Value.Replace(',', '.'), NumberStyles.Any, CultureInfo.InvariantCulture, out value);

            var m2 = Regex.Match(clean, @"^\s*(\d+(?:[.,]\d+)?)\s*$");
            if (m2.Success && cfg.AllowBareNumber)
                return double.TryParse(m2.Groups[1].Value.Replace(',', '.'), NumberStyles.Any, CultureInfo.InvariantCulture, out value);

            return false;
        }

        public static bool TryParseCountDiam(string clean, LongBarSettings cfg, out int count, out int diam)
        {
            count = 1; diam = 0;
            if (string.IsNullOrEmpty(clean)) return false;
            var list = ParseAll(clean, cfg);
            if (list.Count == 0) return false;
            count = list[0].Count;
            diam = list[0].Diameter;
            return true;
        }

        public static bool TryParseSectionCount(string clean, LongBarSettings cfg, out int n)
        {
            n = 0;
            if (string.IsNullOrEmpty(clean)) return false;
            var sym = (cfg.SectionCountSymbol ?? "No.=").Trim();
            var body = sym.Replace("=", "").Trim();
            if (body.Length == 0) return false;
            var rx = new Regex(Regex.Escape(body) + @"\s*[=:٫]?\s*(\d+)", RegexOptions.IgnoreCase);
            var m = rx.Match(clean);
            if (m.Success) { n = int.Parse(m.Groups[1].Value); return true; }
            return false;
        }

        /// <summary>متن‌های طول را به نزدیک‌ترین متن قطر/تعداد وصل می‌کند.</summary>
        public static List<ParsedText> Link(List<TextItem> items, LongBarSettings cfg)
        {
            var parsed = new List<ParsedText>();
            foreach (var it in items)
            {
                var p = new ParsedText { Item = it };
                var clean = Clean(it.Raw);
                p.Callouts = ParseAll(it.Raw, cfg);
                if (p.Callouts.Count > 0)
                {
                    p.Count = p.Callouts[0].Count;
                    p.Diameter = p.Callouts[0].Diameter;
                }
                double len;
                if (TryParseLength(clean, cfg, out len)) p.Length = len;
                int n;
                if (TryParseSectionCount(clean, cfg, out n)) p.SectionCount = n;
                parsed.Add(p);
            }

            var countItems = parsed.FindAll(x => x.IsCountDiam);
            var used = new HashSet<TextItem>();

            foreach (var L in parsed.FindAll(x => x.IsLength))
            {
                // اگر خودِ متن قطر و تعداد دارد، به متن دیگری وصل نمی‌شود
                if (L.Callouts.Count > 0) continue;

                double h = Math.Max(L.Item.Height, 0.5);
                double minD = cfg.LinkMinFactor * h;
                double maxD = cfg.LinkMaxFactor * h;

                ParsedText best = null, fallback = null;
                double bestD = double.MaxValue, fbD = double.MaxValue;

                foreach (var cd in countItems)
                {
                    double dist = cd.Item.Position.DistanceTo(L.Item.Position);
                    if (dist < minD || dist > maxD) continue;
                    if (!used.Contains(cd.Item) && dist < bestD) { bestD = dist; best = cd; }
                    if (dist < fbD) { fbD = dist; fallback = cd; }
                }

                if (best == null)
                {
                    double relaxed = Math.Max(maxD, cfg.LinkFallbackFactor * h);
                    foreach (var cd in countItems)
                    {
                        double dist = cd.Item.Position.DistanceTo(L.Item.Position);
                        if (dist > relaxed) continue;
                        if (!used.Contains(cd.Item) && dist < bestD) { bestD = dist; best = cd; }
                        if (dist < fbD) { fbD = dist; fallback = cd; }
                    }
                    if (best == null) best = fallback;
                }
                if (best != null)
                {
                    L.Count = best.Count;
                    L.Diameter = best.Diameter;
                    L.CountSource = best.Item;
                    L.Callouts = best.Callouts;
                    used.Add(best.Item);
                }
            }

            var sectionItems = parsed.FindAll(x => x.SectionCount.HasValue);
            foreach (var L in parsed.FindAll(x => x.IsLength))
            {
                if (L.CountSource == null) continue;
                var cd = parsed.Find(x => x.Item == L.CountSource);
                if (cd == null || cd.SectionSource != null) continue;

                double h = Math.Max(cd.Item.Height, 0.5);
                double maxD = Math.Max(cfg.LinkMaxFactor * h, 10 * h);
                ParsedText best = null;
                double bestD = double.MaxValue;
                foreach (var sc in sectionItems)
                {
                    if (sc.Item == cd.Item) continue;
                    double dist = sc.Item.Position.DistanceTo(cd.Item.Position);
                    if (dist > maxD) continue;
                    if (dist < bestD) { bestD = dist; best = sc; }
                }
                if (best != null)
                {
                    cd.SectionCount = best.SectionCount;
                    cd.SectionSource = best.Item;
                    L.SectionCount = best.SectionCount;
                }
            }

            return parsed;
        }
    }
}
