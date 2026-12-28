using System;
using System.Collections.Generic;
using System.Globalization;
using System.Text.RegularExpressions;

namespace AttributeMakerApp.Core
{
    internal static class ShapeDefinition
    {
        public static bool Requires(ShapePreset shape, string name)
        {
            foreach (string item in ((shape.DimensionMapping ?? "") + "," + (shape.LengthSegments ?? "")).Split(','))
                if (string.Equals(item.Trim(), name, StringComparison.OrdinalIgnoreCase) ||
                    (string.Equals(name, "length", StringComparison.OrdinalIgnoreCase) && string.Equals(item.Trim(), "remaining", StringComparison.OrdinalIgnoreCase))) return true;
            return false;
        }

        public static Tuple<string,double> Resolve(ShapePreset shape, AmSettings settings, int diameter,
            double length, double wide, double narrow, Func<string,double> readDimension = null)
        {
            Dictionary<string,double> ignored;
            return ResolveWithDimensions(shape, settings, diameter, length, wide, narrow, readDimension, out ignored);
        }

        public static Tuple<string,double> ResolveWithDimensions(ShapePreset shape, AmSettings settings, int diameter,
            double length, double wide, double narrow, Func<string,double> readDimension, out Dictionary<string,double> dimensions)
        {
            var values = new Dictionary<string,double>(StringComparer.OrdinalIgnoreCase)
            {
                ["length"] = length, ["wide"] = wide, ["narrow"] = narrow,
                ["bend90"] = 10 * settings.HookTotalCm(shape.Kind == "long" ? settings.LongBends : settings.StirrupBends, diameter),
                ["bend180"] = 10 * settings.HookTotalCm(shape.Kind == "long" ? settings.LongBends180 : settings.StirrupBends180, diameter)
            };
            if (shape.Kind == "cross")
                values["bend135"] = 10 * settings.HookTotalCm(settings.StirrupBends135, diameter);
            double Get(string name)
            {
                name = name.Trim();
                double value;
                if (string.Equals(name, "remaining", StringComparison.OrdinalIgnoreCase) && !values.ContainsKey(name))
                {
                    var segments = (shape.LengthSegments ?? "").Split(',');
                    int remainingCount = 0;
                    double used = 0;
                    foreach (var segment in segments)
                    {
                        if (string.Equals(segment.Trim(), "remaining", StringComparison.OrdinalIgnoreCase)) remainingCount++;
                        else used += Get(segment);
                    }
                    if (remainingCount == 0 || length <= 0 || double.IsInfinity(length) || double.IsNaN(length) || length - used <= 0)
                        throw new InvalidOperationException("طول باقی‌ماندهٔ شکل معتبر نیست؛ طول کل باید از مجموع قطعات مشخص بیشتر باشد.");
                    values[name] = (length - used) / remainingCount;
                }
                if (!values.TryGetValue(name, out value) && Regex.IsMatch(name, @"^d[1-9][0-9]?$") && readDimension != null)
                {
                    var promptName = shape.Id != null && shape.Id.StartsWith("reference:", StringComparison.Ordinal)
                        ? "L" + name.Substring(1) : name;
                    value = readDimension(promptName);
                    values[name] = value;
                }
                if (!values.ContainsKey(name) || value <= 0 || double.IsInfinity(value) || double.IsNaN(value))
                    throw new InvalidOperationException("بُعد یا خم شکل مشخص نشده است: " + name);
                return value;
            }
            if (string.IsNullOrWhiteSpace(shape.NotationExample) || string.IsNullOrWhiteSpace(shape.LengthSegments))
                throw new InvalidOperationException("نمونه نوشتار و اجزای طول شکل را تعیین کنید.");
            var fields = string.IsNullOrWhiteSpace(shape.DimensionMapping) ? new string[0] : shape.DimensionMapping.Split(',');
            int index = 0;
            string example = TextParser.NormalizeDigits(shape.NotationExample);
            string prefix = "";
            if (!string.IsNullOrWhiteSpace(shape.Code) && Regex.IsMatch(shape.Code, "[0-9]") &&
                example.StartsWith(shape.Code, StringComparison.OrdinalIgnoreCase))
            {
                prefix = example.Substring(0, shape.Code.Length);
                example = example.Substring(shape.Code.Length);
            }
            string notation = prefix + Regex.Replace(example, @"[0-9]+(?:\.[0-9]+)?", match =>
            {
                if (index >= fields.Length) throw new InvalidOperationException("نگاشت عددهای شکل ناقص است.");
                return (Get(fields[index++]) / LabelSettings.UnitFactor(settings.LongBar.Unit)).ToString("0.#########", CultureInfo.InvariantCulture);
            });
            if (index != fields.Length) throw new InvalidOperationException("تعداد نگاشت‌ها با نمونه نوشتار یکسان نیست.");
            double total = 0;
            foreach (var segment in shape.LengthSegments.Split(',')) total += Get(segment);
            dimensions = new Dictionary<string,double>(StringComparer.OrdinalIgnoreCase);
            foreach (var entry in values)
                if (Regex.IsMatch(entry.Key, @"^d[1-9][0-9]?$") && entry.Value > 0)
                    dimensions["L" + entry.Key.Substring(1)] = entry.Value;
            if (values.ContainsKey("remaining"))
            {
                string tag = (shape.RemainingDimension ?? "").Trim().ToUpperInvariant();
                if (!Regex.IsMatch(tag, @"^L[1-9][0-9]?$") || dimensions.ContainsKey(tag))
                    throw new InvalidOperationException("تگ طول باقیمانده را در تعریف شکل تعیین کنید. تگ نباید با ابعاد دیگر مشترک باشد.");
                dimensions[tag] = values["remaining"];
            }
            return Tuple.Create(notation, total);
        }
    }
}
