using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Web.Script.Serialization;

namespace AttributeMakerApp.Core
{
    internal static class ReferenceShapeLibrary
    {
        private static readonly Lazy<List<Dictionary<string, string>>> Entries =
            new Lazy<List<Dictionary<string, string>>>(() =>
            {
                var asm = typeof(ReferenceShapeLibrary).Assembly;
                var resource = asm.GetManifestResourceNames().Single(n => n.EndsWith("reference-active.json", StringComparison.OrdinalIgnoreCase));
                using (var reader = new StreamReader(asm.GetManifestResourceStream(resource)))
                    return new JavaScriptSerializer().Deserialize<List<Dictionary<string, string>>>(reader.ReadToEnd());
            });

        internal static ShapePreset Find(string code, string kind)
        {
            var item = Entries.Value.Find(e => string.Equals(e["code"], code, StringComparison.OrdinalIgnoreCase));
            return item == null ? null : new ShapePreset {
                Id = "reference:" + item["code"], Title = item["code"], Code = item["code"], Kind = kind,
                NotationExample = item["notation"], DimensionMapping = item["mapping"], LengthSegments = item["segments"],
                RemainingDimension = item.ContainsKey("remainingTag") ? item["remainingTag"] : ""
            };
        }
    }
}
