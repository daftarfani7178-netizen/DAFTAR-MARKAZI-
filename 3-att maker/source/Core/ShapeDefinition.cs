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
                if (string.Equals(item.Trim(), name, StringComparison.OrdinalIgnoreCase)) return true;
            return false;
        }

        public static Tuple<string,double> Resolve(ShapePreset shape, AmSettings settings, int diameter,
            double length, double wide, double narrow, Func<string,double> readDimension = null)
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
            return Tuple.Create(notation, total);
        }
    }
}
