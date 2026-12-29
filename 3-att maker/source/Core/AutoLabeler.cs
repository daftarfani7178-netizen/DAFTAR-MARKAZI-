using System;
using System.Collections.Generic;
using System.Globalization;
using AttributeMakerApp.Ac;

namespace AttributeMakerApp.Core
{
    public enum LabelMode
    {
        Longitudinal,   // میلگرد طولی
        Stirrup,        // خاموت / سنجاقی
        Auto            // هر دو، بر اساس خود متن
    }

    public class LabelPlan
    {
        public LabelData Data;
        public BarCallout Callout;
        public string Kind = "";      // long | stirrup
    }

    /// <summary>
    /// متن‌های نقشه را به برچسب تبدیل می‌کند. همین کلاس هم از پنجرهٔ برنامه استفاده می‌شود
    /// و هم از حالت دسته‌ای، تا نتیجهٔ تست با نتیجهٔ کاربر یکی باشد.
    /// </summary>
    public static class AutoLabeler
    {
        public class Stats
        {
            public int Texts;
            public int Callouts;
            public int Made;
            public int Skipped;
            public int Long;
            public int Stirrup;
            public int NoLength;
            public int NoSection;
            public int ExcludedStirrup;
            public int ExcludedLongitudinal;
            public int AmbiguousCount;
            public List<string> Skips = new List<string>();
        }

        /// <summary>متن‌هایی که فقط طول دارند (L=) و باید به نزدیک‌ترین فراخوان وصل شوند.</summary>
        class LengthSpot
        {
            public TextItem Item;
            public double Value;
            public string RawText;
            public string Unit;
            public double Cm;
        }

        /// <summary>کادر همهٔ متن‌های نقشه؛ همهٔ برچسب‌ها باید از آن‌ها دوری کنند.</summary>
        public static List<LabelPlan> Build(List<TextItem> items, AmSettings s, LabelMode mode,
                                            bool autoSize, int maxLabels, string stirrupCode,
                                            List<double[]> blockBoxes, out Stats stats, Func<double,double,double> choosePinDimension = null, string longShape = null, Func<string,double> readDimension = null, Func<BarCallout,Tuple<double,double>> readSection = null, string sectionInputUnit = null, string spacingInputUnit = null, string lengthInputUnit = null, int? columnTypeCount = null, CrossZone crossZone = null, Func<BarCallout,int> resolveSpacing = null, Func<bool> cancelled = null)
        {
            stats = new Stats { Texts = items == null ? 0 : items.Count };
            var plans = new List<LabelPlan>();
            if (items == null || items.Count == 0) return plans;

            var obstacles = new List<double[]>(items.Count + (blockBoxes == null ? 0 : blockBoxes.Count));
            foreach (var it in items)
            {
                try
                {
                    it.EnsureBox();
                    obstacles.Add(new[] { it.MinX, it.MinY, it.MaxX, it.MaxY });
                }
                catch { }
            }

            // بلاک‌های نقشه هم مانع‌اند؛ برچسب تازه روی هیچ بلاکی نمی‌نشیند
            if (blockBoxes != null)
                foreach (var b in blockBoxes)
                    if (b != null && b.Length >= 4) obstacles.Add(b);

            var cfg = s.LongBar;

            // ۱) همهٔ فراخوان‌ها
            var callouts = new List<BarCallout>();
            var lengthSpots = new List<LengthSpot>();
            foreach (var it in items)
            {
                if (cancelled?.Invoke()==true) throw new OperationCanceledException();
                var list = TextParser.ParseAll(it.Raw, cfg);
                if (list.Count > 0)
                {
                    foreach (var c in list)
                    {
                        c.Source = it;
                        if (crossZone != null && it == crossZone.Source && list.IndexOf(c) == crossZone.Ordinal) crossZone.Reading = c;
                        if (c.HasSpacing && !string.IsNullOrEmpty(spacingInputUnit))
                            c.SpacingRaw = ConvertSpacing(c.SpacingRaw, spacingInputUnit, cfg.Unit);
                        callouts.Add(c);
                    }
                }
                else
                {
                    double v; string u; double cm;
                    if (TryLength(it, cfg, out v, out u, out cm))
                        lengthSpots.Add(new LengthSpot { Item = it, Value = v, RawText = RawLengthText(it.Raw), Unit = u, Cm = cm });
                }
            }
            stats.Callouts = callouts.Count;
            var countOwners = crossZone == null ? CountOwners(items, callouts) : new Dictionary<TextItem, int>();

            // ۲) ساخت برچسب
            var scope = crossZone == null ? callouts : new List<BarCallout> { crossZone.Reading };
            if (crossZone != null) stats.Callouts = 1;
            foreach (var c in scope)
            {
                if (cancelled?.Invoke()==true) throw new OperationCanceledException();
                if (maxLabels > 0 && plans.Count >= maxLabels) break;

                var src = c.Source;
                if (src == null) continue;

                bool wantStirrup;
                if (mode == LabelMode.Stirrup)
                {
                    // در حالت عرضی فقط خاموت/سنجاقی
                    bool tie = c.HasSpacing || c.Legs > 0 || c.Suffix == "Ties";
                    double sectionA, sectionB;
                    if (!tie && !c.HasLength)
                        tie = FindSection(items, src, out sectionA, out sectionB, sectionInputUnit ?? cfg.Unit);
                    if (!tie) { stats.ExcludedLongitudinal++; continue; }
                    wantStirrup = true;
                }
                else if (mode == LabelMode.Longitudinal)
                {
                    // A wall horizontal distribution bar may contain @ even without
                    // an explicit quantity. Explicit longitudinal mode owns this choice.
                    if (c.IsStirrup && !c.HasSpacing)
                    {
                        stats.ExcludedStirrup++;
                        if (stats.Skips.Count < 40) stats.Skips.Add("stirrup-in-long: " + c.Raw);
                        continue;
                    }
                    wantStirrup = false;
                }
                else
                {
                    // حالت خودکار: خاموتِ چندشاخه مثل «4Ø8@15» هم خاموت است،
                    // ولی «14#20@100» میلگرد توزیعی است.
                    // قاعدهٔ خودکار: فاصله + بی‌طول + قطر کوچک + تعداد کم = خاموت
                    // «2X28Ø12@25» یا «14#20@100» میلگرد توزیعی‌اند، نه خاموت.
                    wantStirrup = c.IsStirrup ||
                                  (c.HasSpacing && !c.HasLength && c.Diameter <= 16 && c.Count <= 10);
                }

                if (!wantStirrup)
                {
                    double lenRaw; string lenUnit, lenText;
                    if (!ResolveLength(c, lengthSpots, cfg, out lenRaw, out lenText, out lenUnit))
                    {
                        stats.NoLength++;
                        if (stats.Skips.Count < 40) stats.Skips.Add("noL: " + c.Raw);
                        continue;
                    }

                    int count = c.Count;
                    int nEq;
                    if (countOwners.TryGetValue(src,out nEq))
                    {
                        if (nEq <= 0) { stats.AmbiguousCount++; continue; }
                        count = nEq;
                    }

                    if (c.HasSpacing && !c.ExplicitCount && count==1 && !countOwners.ContainsKey(src)
                        && resolveSpacing!=null && s.UsesSpacing("long"))
                        count=resolveSpacing(c);
                    if (c.HasSpacing && string.IsNullOrEmpty(spacingInputUnit) && !string.IsNullOrEmpty(lengthInputUnit))
                        c.SpacingRaw=ConvertSpacing(c.SpacingRaw,lengthInputUnit,cfg.Unit);

                    string shape = longShape ?? s.Shapes.Straight;
                    double lengthMm = TextParser.ToCm(lenRaw, string.IsNullOrEmpty(lenUnit) ? lengthInputUnit : lenUnit, cfg) * 10;
                    Dictionary<string,double> shapeDimensions = null;
                    var custom = s.ShapePresets.Find(p => p.Kind == "long" && Same(p.Code, shape));
                    if (custom == null && !Same(shape, s.Shapes.Straight) && !Same(shape, s.Shapes.OneEnd) && !Same(shape, s.Shapes.TwoEnd))
                        custom = ReferenceShapeLibrary.Find(shape, "long");
                    if (custom != null)
                    {
                        var mapped = ShapeDefinition.ResolveWithDimensions(custom, s, c.Diameter, lengthMm, 0, 0, readDimension, out shapeDimensions);
                        shape = mapped.Item1;
                        lengthMm = mapped.Item2;
                    }

                    double labelHeight = LabelH(s, src, autoSize);
                    var label = MakeData(s, src, c, cfg.LengthFromMm(lengthMm), shape, count, labelHeight, obstacles);
                    AttachShapeDimensions(label, shapeDimensions, cfg);
                    plans.Add(new LabelPlan
                    {
                        Kind = "long",
                        Callout = c,
                        Data = label
                    });
                    stats.Long++;
                }
                else
                {
                    double secA, secB;
                    bool hasSec = FindSection(items, src, out secA, out secB, sectionInputUnit ?? cfg.Unit);
                    double h90 = s.HookTotalCm(s.StirrupBends, c.Diameter);
                    double h135 = s.HookTotalCm(s.StirrupBends135, c.Diameter);

                    int count = crossZone == null ? c.Count : crossZone.Quantity ?? throw new InvalidOperationException("تعداد عرضی مشخص نیست.");
                    int nEq;
                    if (countOwners.TryGetValue(src,out nEq))
                    {
                        if (nEq <= 0) { stats.AmbiguousCount++; continue; }
                        count = nEq;
                    }

                    double total; string shape;
                    Dictionary<string,double> shapeDimensions = null;
                    string code = string.IsNullOrWhiteSpace(stirrupCode) ? s.Shapes.Stirrup : stirrupCode.Trim();
                    var preset = s.ShapePresets.Find(p => p.Kind == "cross" && Same(p.Code, code));
                    if (preset == null && !Same(code, s.Shapes.Stirrup) && !Same(code, s.Shapes.Crosstie) && !Same(code, s.Shapes.Crosstie90))
                        preset = ReferenceShapeLibrary.Find(code, "cross");
                    if (preset == null && !Same(code, s.Shapes.Stirrup) && !Same(code, s.Shapes.Crosstie) && !Same(code, s.Shapes.Crosstie90))
                        throw new InvalidOperationException("تعریف هندسی این شکل در دسترس نیست.");
                    bool isCrosstie = Same(code, s.Shapes.Crosstie);
                    bool isCrosstie90 = Same(code, s.Shapes.Crosstie90);

                    // The selected text often contains only diameter and spacing.
                    // Search the drawing for nearby section text when needed.
                    bool needsSection = preset == null || ShapeDefinition.Requires(preset, "wide") || ShapeDefinition.Requires(preset, "narrow");
                    if (!hasSec && needsSection && mode == LabelMode.Stirrup && readSection != null)
                    {
                        var section = readSection(c);
                        if (section != null)
                        {
                            secA = section.Item1; secB = section.Item2;
                            if (secA <= 0 || secB <= 0 || double.IsNaN(secA) || double.IsNaN(secB) || double.IsInfinity(secA) || double.IsInfinity(secB))
                                throw new InvalidOperationException("ابعاد مقطع باید بزرگ‌تر از صفر باشد.");
                            hasSec = true;
                        }
                    }

                    if (!hasSec && needsSection)
                    {
                        stats.NoSection++;
                        if (stats.Skips.Count < 40) stats.Skips.Add("noSection: " + c.Raw);
                        continue;
                    }

                    if (hasSec && needsSection)
                    {
                        double cover = CoverInMm(s);
                        // DES3 follows the original block format: section spans in mm,
                        // hook table entries in cm. DES2 must sum like units only.
                        double bigMm = Math.Max(secA, secB) - 2 * cover;
                        double smallMm = Math.Min(secA, secB) - 2 * cover;
                        double big = bigMm / 10.0, small = smallMm / 10.0;
                        if (big <= 0 || small <= 0)
                        {
                            stats.NoSection++;
                            if (stats.Skips.Count < 40) stats.Skips.Add("cover>sec: " + c.Raw);
                            continue;
                        }
                        if (preset != null)
                        {
                            double lengthMm = 0, rawLength; string lengthUnit, lengthText;
                            if (ShapeDefinition.Requires(preset, "length"))
                            {
                                if (!ResolveLength(c, lengthSpots, cfg, out rawLength, out lengthText, out lengthUnit))
                                {
                                    stats.NoLength++;
                                    if (stats.Skips.Count < 40) stats.Skips.Add("noLength: " + c.Raw);
                                    continue;
                                }
                                lengthMm = TextParser.ToCm(rawLength, string.IsNullOrEmpty(lengthUnit) ? lengthInputUnit : lengthUnit, cfg) * 10;
                            }
                            var mapped = ShapeDefinition.ResolveWithDimensions(preset, s, c.Diameter, lengthMm, bigMm, smallMm, readDimension, out shapeDimensions);
                            shape = mapped.Item1; total = mapped.Item2 / 10;
                        }
                        else if (isCrosstie || isCrosstie90)
                        {
                            if (Math.Abs(secA-secB) > 1e-6)
                            {
                                if (choosePinDimension == null)
                                    throw new InvalidOperationException("بُعد سنجاقی را مشخص کنید.");
                                double selected = choosePinDimension(secA,secB);
                                if (selected != secA && selected != secB) throw new OperationCanceledException();
                                smallMm = selected - 2 * cover; small = smallMm / 10;
                            }
                            total = small + h135 + (isCrosstie ? h135 : h90);
                            double unitFactor = LabelSettings.UnitFactor(cfg.Unit);
                            shape = code + "," + Fmt(smallMm / unitFactor);
                            if (isCrosstie90) shape += "," + Fmt(h90 * 10 / unitFactor) + "," + Fmt(h135 * 10 / unitFactor);
                        }
                        else
                        {
                            total = 2 * (big + small) + 2 * h135;
                            shape = code + Fmt(bigMm / LabelSettings.UnitFactor(cfg.Unit)) + "," + Fmt(smallMm / LabelSettings.UnitFactor(cfg.Unit));
                        }
                    }
                    else
                    {
                        if (preset == null)
                        {
                            stats.NoSection++;
                            if (stats.Skips.Count < 40) stats.Skips.Add("noSec-auto: " + c.Raw);
                            continue;
                        }
                        double mm = 0, lenRaw = 0; string lenUnit = null, lenText = null;
                        if (ShapeDefinition.Requires(preset, "length") && !ResolveLength(c, lengthSpots, cfg, out lenRaw, out lenText, out lenUnit))
                        {
                            stats.NoLength++;
                            if (stats.Skips.Count < 40) stats.Skips.Add("noLength: " + c.Raw);
                            continue;
                        }
                        if (ShapeDefinition.Requires(preset, "length")) mm = TextParser.ToCm(lenRaw, string.IsNullOrEmpty(lenUnit) ? lengthInputUnit : lenUnit, cfg) * 10;
                        var mapped = ShapeDefinition.ResolveWithDimensions(preset, s, c.Diameter, mm, 0, 0, readDimension, out shapeDimensions);
                        shape = mapped.Item1; total = mapped.Item2 / 10;
                    }

                    double labelHeightS = LabelH(s, src, autoSize);
                    var label = MakeData(s, src, c, cfg.LengthFromMm(total * 10), shape, count, labelHeightS, obstacles);
                    if (crossZone != null) { label.CrossKey = crossZone.HandleKey; label.CrossCode = code; }
                    AttachShapeDimensions(label, shapeDimensions, cfg);
                    plans.Add(new LabelPlan
                    {
                        Kind = "stirrup",
                        Callout = c,
                        Data = label
                    });
                    stats.Stirrup++;
                }
            }

            stats.Made = plans.Count;
            if (columnTypeCount.HasValue)
            {
                if (columnTypeCount.Value <= 0) throw new InvalidOperationException("تعداد تیپ ستون معتبر نیست.");
                foreach (var plan in plans)
                {
                    plan.Data.ColumnCounts = true;
                    plan.Data.Extra = plan.Data.Extra ?? new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
                    plan.Data.Extra["N2"] = plan.Data.Count;
                    plan.Data.Count = columnTypeCount.Value.ToString(CultureInfo.InvariantCulture);
                }
            }
            stats.Skipped = stats.Callouts - plans.Count;
            return plans;
        }

        static void AttachShapeDimensions(LabelData label, Dictionary<string,double> dimensions, LongBarSettings settings)
        {
            if (dimensions == null || dimensions.Count == 0) return;
            label.Extra = label.Extra ?? new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
            foreach (var dimension in dimensions) label.Extra[dimension.Key] = settings.DimensionFromMm(dimension.Value);
        }

        // A standalone N= may belong to only one nearby callout. A tie,
        // conflicting counts or multiple callouts in one text require review.
        public static Dictionary<TextItem, int> CountOwners(List<TextItem> items, List<BarCallout> callouts)
        {
            var owners = new Dictionary<TextItem, int>();
            var groups = new Dictionary<TextItem, int>();
            foreach (var c in callouts)
            {
                if (c.Source == null) continue;
                int count;
                groups.TryGetValue(c.Source, out count);
                groups[c.Source] = count + 1;
            }
            var explicitSources = new HashSet<TextItem>();
            foreach (var g in groups)
            {
                int n;
                if (TextParser.TryParseNEquals(g.Key.Raw, out n))
                {
                    owners[g.Key] = g.Value == 1 ? n : 0;
                    explicitSources.Add(g.Key);
                }
            }
            foreach (var note in items)
            {
                int n;
                if (groups.ContainsKey(note) || !TextParser.TryParseNEquals(note.Raw, out n)) continue;
                double best = double.MaxValue;
                var candidates = new List<TextItem>();
                foreach (var g in groups)
                {
                    var src = g.Key;
                    if (!string.Equals(src.Layer, note.Layer, StringComparison.OrdinalIgnoreCase) ||
                        !string.Equals(src.BlockName, note.BlockName, StringComparison.OrdinalIgnoreCase)) continue;
                    double distance = src.Position.DistanceTo(note.Position);
                    if (distance > 40 * Math.Max(src.Height, 0.5)) continue;
                    candidates.Add(src);
                    best = Math.Min(best, distance);
                }
                var near = new List<TextItem>();
                foreach (var src in candidates)
                    if (src.Position.DistanceTo(note.Position) <= best + 0.5 * Math.Max(0.5, Math.Max(src.Height, note.Height))) near.Add(src);
                foreach (var src in near)
                {
                    if (explicitSources.Contains(src)) continue;
                    int prev;
                    bool conflict = owners.TryGetValue(src, out prev) && prev != n;
                    owners[src] = near.Count == 1 && groups[src] == 1 && !conflict ? n : 0;
                }
            }
            return owners;
        }

        public static void AttachBlockObstacles(List<LabelPlan> plans, Func<List<double[]>> read)
        {
            if (plans == null || plans.Count == 0) return;
            var boxes = read();
            if (boxes == null) return;
            var obstacles = plans[0].Data.Obstacles;
            if (obstacles == null) return;
            foreach (var box in boxes) if (box != null && box.Length >= 4) obstacles.Add(box);
        }

        static LabelData MakeData(AmSettings s, TextItem src, BarCallout c, string length, string shape,
                                  int count, double labelHeight, List<double[]> obstacles)
        {
            src.EnsureBox();
            return new LabelData
            {
                Position = string.IsNullOrEmpty(c.Position) ? "//" : c.Position,
                Diameter = s.LongBar.RebarSymbol + c.Diameter + (c.HasSpacing ? "@" + c.SpacingRaw : ""),
                Length = length,
                Shape = shape,
                Count = count.ToString(),
                Partial = c.Partial.ToString(),
                InsertPoint = new Vec3(src.MaxX, (src.MinY + src.MaxY) / 2, 0),
                TextHeight = labelHeight,
                Layer = src.Layer,
                Placement = s.Label.Placement,
                PlacementGapFactor = s.Label.PlacementGapFactor,
                AvoidMinX = src.MinX, AvoidMaxX = src.MaxX,
                AvoidMinY = src.MinY, AvoidMaxY = src.MaxY,
                Obstacles = obstacles
            };
        }

        static string LengthText(string rawText, string unit)
        {
            string s = "L=" + (string.IsNullOrEmpty(rawText) ? "0" : rawText);
            if (!string.IsNullOrEmpty(unit)) s += unit;
            return s;
        }

        static string RawLengthText(string raw)
        {
            var m = System.Text.RegularExpressions.Regex.Match(TextParser.Clean(raw),
                @"(?<![A-Za-z])L\s*=\s*(?<v>\d+(?:[.,]\d+)?)", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
            if (m.Success) return m.Groups["v"].Value.Replace(',', '.');
            m = System.Text.RegularExpressions.Regex.Match(TextParser.Clean(raw), @"\(\s*(?<v>\d{2,6}(?:[.,]\d+)?)");
            if (m.Success) return m.Groups["v"].Value.Replace(',', '.');
            return "";
        }

        static bool ResolveLength(BarCallout c, List<LengthSpot> spots, LongBarSettings cfg,
                                  out double value, out string rawText, out string unit)
        {
            if (c.HasLength)
            {
                value = c.Length.Value;
                rawText = string.IsNullOrEmpty(c.LengthRawText) ? value.ToString("0.##") : c.LengthRawText;
                unit = c.LengthUnit ?? "";
                return true;
            }

            value = 0; rawText = ""; unit = "";
            var src = c.Source;
            if (src == null || spots.Count == 0) return false;

            double h = Math.Max(src.Height, 0.5);
            double maxD = 15 * h;          // فقط طولِ چسبیده به همان فراخوان؛ نه جزئیات همسایه
            double best = double.MaxValue;
            LengthSpot hit = null;
            foreach (var sp in spots)
            {
                double d = sp.Item.Position.DistanceTo(src.Position);
                if (d > maxD) continue;
                if (d < best) { best = d; hit = sp; }
            }
            if (hit == null) return false;
            value = hit.Value;
            rawText = string.IsNullOrEmpty(hit.RawText) ? hit.Value.ToString("0.##") : hit.RawText;
            unit = hit.Unit;
            return true;
        }

        static bool TryLength(TextItem it, LongBarSettings cfg, out double value, out string unit, out double cm)
        {
            return TextParser.TryParseAnyLength(it.Raw, cfg, out value, out unit, out cm);
        }

        public static bool FindNEquals(List<TextItem> items, TextItem self, out int n)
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

        public static bool FindSection(List<TextItem> items, TextItem self, out double a, out double b, string unit = "mm")
        {
            bool inferred;
            return FindSection(items, self, out a, out b, out inferred, unit, false);
        }

        public static bool FindSection(List<TextItem> items, TextItem self, out double a, out double b,
                                       out bool inferredMillimeters, string unit, bool allowMillimeterFallback)
        {
            inferredMillimeters = false;
            if (TextParser.TryParseSection(self.Raw, out a, out b, unit, allowMillimeterFallback))
            {
                double strictA, strictB;
                inferredMillimeters = !TextParser.TryParseSection(self.Raw, out strictA, out strictB, unit);
                return true;
            }
            a = 0; b = 0;
            double h = Math.Max(self.Height, 0.5);
            double maxD = 40 * h;
            double best = double.MaxValue;
            bool ambiguous = false;
            foreach (var o in items)
            {
                if (o == self) continue;
                double x, y;
                if (!TextParser.TryParseSection(o.Raw, out x, out y, unit, allowMillimeterFallback)) continue;
                double dx = o.X - self.X, dy = o.Y - self.Y;
                double dist = Math.Sqrt(dx * dx + dy * dy);
                if (dist > maxD) continue;
                double tolerance = Math.Max(self.Height, 0.001);
                if (dist < best - tolerance) {
                    best = dist; a = x; b = y; ambiguous = false;
                    double strictA, strictB;
                    inferredMillimeters = !TextParser.TryParseSection(o.Raw, out strictA, out strictB, unit);
                }
                else if (Math.Abs(dist - best) <= tolerance &&
                         (Math.Abs(Math.Min(a,b)-Math.Min(x,y)) > 0.01 || Math.Abs(Math.Max(a,b)-Math.Max(x,y)) > 0.01))
                    ambiguous = true;
            }
            if (ambiguous) { a = b = 0; inferredMillimeters = false; return false; }
            return a > 0 && b > 0;
        }

        public static double CoverInMm(AmSettings s)
        {
            switch ((s.Stirrup.CoverUnit ?? "cm").ToLowerInvariant())
            {
                case "m": return s.Stirrup.CoverCm * 1000;
                case "mm": return s.Stirrup.CoverCm;
                default: return s.Stirrup.CoverCm * 10;
            }
        }

        static string Fmt(double v) { return v.ToString("0.#########", CultureInfo.InvariantCulture); }

        public static string ConvertSpacing(string raw, string inputUnit, string outputUnit)
        {
            var match = System.Text.RegularExpressions.Regex.Match(raw ?? "", @"^\s*(\d+(?:[.,]\d+)?)\s*(mm|cm|m)?\s*$", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
            if (!match.Success) throw new InvalidOperationException("فاصله میلگرد نامعتبر است.");
            double value = double.Parse(match.Groups[1].Value.Replace(',', '.'), CultureInfo.InvariantCulture);
            string sourceUnit = match.Groups[2].Success ? match.Groups[2].Value : inputUnit;
            double result = value * LabelSettings.UnitFactor(sourceUnit) / LabelSettings.UnitFactor(outputUnit);
            return Fmt(result) + (match.Groups[2].Success ? outputUnit : "");
        }

        static bool Same(string a, string b)
        {
            return string.Equals((a ?? "").Trim(), (b ?? "").Trim(), StringComparison.OrdinalIgnoreCase);
        }

        static double LabelH(AmSettings s, TextItem src, bool autoSize)
        {
            return Math.Max(src.Height * s.Label.TextMultiplier, 0.0001);
        }
    }
}
