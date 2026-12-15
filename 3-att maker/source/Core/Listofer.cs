using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Text;

namespace AttributeMakerApp.Core
{
    public class ListoferRow
    {
        public string Pos = "";
        public string DiameterText = "";
        public int Diameter = 0;
        public string Shape = "";
        public double LengthCm = 0;
        public double Count = 0;
        public string Note = "";

        public double LengthM { get { return LengthCm / 100.0; } }
        public double WeightKg { get { return LengthM * Count * Diameter * Diameter / 162.0; } }
    }

    /// <summary>Minimal ZIP writer (deflate) so we do not depend on System.IO.Compression.dll.</summary>
    internal class MiniZip : IDisposable
    {
        class Entry
        {
            public string Name;
            public uint Crc;
            public int CompSize;
            public int RawSize;
            public int Offset;
        }

        readonly Stream _out;
        readonly List<Entry> _entries = new List<Entry>();

        public MiniZip(Stream output) { _out = output; }

        static uint[] _crcTable;
        static uint Crc32(byte[] data)
        {
            if (_crcTable == null)
            {
                _crcTable = new uint[256];
                for (uint i = 0; i < 256; i++)
                {
                    uint c = i;
                    for (int k = 0; k < 8; k++) c = (c & 1) != 0 ? 0xEDB88320u ^ (c >> 1) : c >> 1;
                    _crcTable[i] = c;
                }
            }
            uint crc = 0xFFFFFFFFu;
            foreach (var b in data) crc = _crcTable[(crc ^ b) & 0xFF] ^ (crc >> 8);
            return crc ^ 0xFFFFFFFFu;
        }

        public void Add(string name, string content)
        {
            var raw = new UTF8Encoding(false).GetBytes(content);
            var comp = new MemoryStream();
            using (var ds = new DeflateStream(comp, CompressionMode.Compress, true))
                ds.Write(raw, 0, raw.Length);
            var compBytes = comp.ToArray();

            var e = new Entry
            {
                Name = name,
                Crc = Crc32(raw),
                CompSize = compBytes.Length,
                RawSize = raw.Length,
                Offset = (int)_out.Position
            };

            var nameBytes = Encoding.ASCII.GetBytes(name);
            WriteUInt(0x04034b50);
            WriteShort(20);
            WriteShort(0x0800);          // UTF-8 names
            WriteShort(8);               // deflate
            WriteShort(0); WriteShort(0); // time/date
            WriteUInt(e.Crc);
            WriteUInt((uint)e.CompSize);
            WriteUInt((uint)e.RawSize);
            WriteShort((short)nameBytes.Length);
            WriteShort(0);
            _out.Write(nameBytes, 0, nameBytes.Length);
            _out.Write(compBytes, 0, compBytes.Length);

            _entries.Add(e);
        }

        void WriteUInt(uint v) { _out.WriteByte((byte)(v & 0xFF)); _out.WriteByte((byte)((v >> 8) & 0xFF)); _out.WriteByte((byte)((v >> 16) & 0xFF)); _out.WriteByte((byte)((v >> 24) & 0xFF)); }
        void WriteShort(int v) { _out.WriteByte((byte)(v & 0xFF)); _out.WriteByte((byte)((v >> 8) & 0xFF)); }

        public void Dispose()
        {
            int cdStart = (int)_out.Position;
            foreach (var e in _entries)
            {
                var nameBytes = Encoding.ASCII.GetBytes(e.Name);
                WriteUInt(0x02014b50);
                WriteShort(20); WriteShort(20);
                WriteShort(0x0800);
                WriteShort(8);
                WriteShort(0); WriteShort(0);
                WriteUInt(e.Crc);
                WriteUInt((uint)e.CompSize);
                WriteUInt((uint)e.RawSize);
                WriteShort((short)nameBytes.Length);
                WriteShort(0); WriteShort(0);
                WriteShort(0); WriteShort(0);
                WriteUInt(0);
                WriteUInt((uint)e.Offset);
                _out.Write(nameBytes, 0, nameBytes.Length);
            }
            int cdSize = (int)_out.Position - cdStart;
            WriteUInt(0x06054b50);
            WriteShort(0); WriteShort(0);
            WriteShort(_entries.Count); WriteShort(_entries.Count);
            WriteUInt((uint)cdSize);
            WriteUInt((uint)cdStart);
            WriteShort(0);
            _out.Flush();
        }
    }

    public static class Listofer
    {
        public static int ParseDiameter(string d1)
        {
            if (string.IsNullOrEmpty(d1)) return 0;
            var s = TextParser.NormalizeDigits(d1);
            int spacing = s.IndexOf('@');
            if (spacing >= 0) s = s.Substring(0, spacing);
            int diameter = 0;
            foreach (System.Text.RegularExpressions.Match m in System.Text.RegularExpressions.Regex.Matches(s, @"\d+"))
            {
                int v;
                if (int.TryParse(m.Value, out v)) diameter = v;
            }
            return diameter;
        }

        public static double ParseNumber(string s)
        {
            if (string.IsNullOrEmpty(s)) return 0;
            s = TextParser.NormalizeDigits(s);
            s = System.Text.RegularExpressions.Regex.Replace(s, @"(?<=\d)٬(?=\d{3}(?:٬|\D|$))", "").Replace('٫', '.');
            var m = System.Text.RegularExpressions.Regex.Match(s, @"\d+(?:[.,]\d+)?");
            if (!m.Success) return 0;
            double v;
            double.TryParse(m.Value.Replace(',', '.'), NumberStyles.Any, CultureInfo.InvariantCulture, out v);
            return v;
        }

        /// <summary>طول برچسب را با واحدش می‌خواند و به سانتی‌متر تبدیل می‌کند (L=3m → 300).</summary>
        public static double ParseLengthCm(string s, string defaultUnit)
        {
            if (string.IsNullOrEmpty(s)) return 0;
            s = TextParser.NormalizeDigits(s);
            s = System.Text.RegularExpressions.Regex.Replace(s, @"(?<=\d)٬(?=\d{3}(?:٬|\D|$))", "").Replace('٫', '.');
            var m = System.Text.RegularExpressions.Regex.Match(s,
                @"(\d+(?:[.,]\d+)?)\s*(?<u>mm|cm|m\b)?", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
            if (!m.Success) return 0;
            double v;
            if (!double.TryParse(m.Groups[1].Value.Replace(',', '.'), NumberStyles.Any, CultureInfo.InvariantCulture, out v)) return 0;

            string u = m.Groups["u"].Success ? m.Groups["u"].Value.ToLowerInvariant() : (defaultUnit ?? "cm").ToLowerInvariant();
            if (u == "m") return v * 100.0;
            if (u == "mm") return v / 10.0;
            return v;
        }

        public static List<ListoferRow> Build(List<string[]> labels)
        {
            return Build(labels, "cm");
        }

        public static List<ListoferRow> Build(List<string[]> labels, string lengthUnit)
        {
            var rows = new List<ListoferRow>();
            foreach (var l in labels)
            {
                var r = new ListoferRow
                {
                    Pos = l[0],
                    DiameterText = l[1],
                    Diameter = ParseDiameter(l[1]),
                    LengthCm = ParseLengthCm(l[2], lengthUnit),
                    Count = ParseNumber(l[4]),
                    Shape = l[3]
                };
                if (r.Diameter == 0) r.Note = "قطر نامشخص";
                else if (r.LengthCm <= 0) r.Note = "طول نامشخص";
                rows.Add(r);
            }
            return rows;
        }

        static string Col(int i)
        {
            var s = "";
            i++;
            while (i > 0)
            {
                int m = (i - 1) % 26;
                s = (char)('A' + m) + s;
                i = (i - 1) / 26;
            }
            return s;
        }

        static string Esc(string s)
        {
            if (s == null) return "";
            return s.Replace("&", "&amp;").Replace("<", "&lt;").Replace(">", "&gt;").Replace("\"", "&quot;");
        }

        public static void ExportXlsx(string path, string[] headers, List<object[]> rows, string sheetName)
        {
            string temp = Path.Combine(Path.GetDirectoryName(Path.GetFullPath(path)), "." + Path.GetFileName(path) + "." + Guid.NewGuid().ToString("N") + ".tmp");
            try {
            using (var fs = new FileStream(temp, FileMode.CreateNew, FileAccess.Write))
            using (var zip = new MiniZip(fs))
            {
                zip.Add("[Content_Types].xml",
                    "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>" +
                    "<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\">" +
                    "<Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/>" +
                    "<Default Extension=\"xml\" ContentType=\"application/xml\"/>" +
                    "<Override PartName=\"/xl/workbook.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml\"/>" +
                    "<Override PartName=\"/xl/worksheets/sheet1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/>" +
                    "</Types>");

                zip.Add("_rels/.rels",
                    "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>" +
                    "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">" +
                    "<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"xl/workbook.xml\"/>" +
                    "</Relationships>");

                zip.Add("xl/workbook.xml",
                    "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>" +
                    "<workbook xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\" " +
                    "xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\">" +
                    "<sheets><sheet name=\"" + Esc(sheetName ?? "Listofer") + "\" sheetId=\"1\" r:id=\"rId1\"/></sheets></workbook>");

                zip.Add("xl/_rels/workbook.xml.rels",
                    "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>" +
                    "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">" +
                    "<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\" Target=\"worksheets/sheet1.xml\"/>" +
                    "</Relationships>");

                var sb = new StringBuilder();
                sb.Append("<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>");
                sb.Append("<worksheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\">");
                sb.Append("<sheetViews><sheetView rightToLeft=\"1\" workbookViewId=\"0\"/></sheetViews>");
                sb.Append("<sheetFormatPr defaultRowHeight=\"18\"/>");
                sb.Append("<sheetData>");

                sb.Append("<row r=\"1\">");
                for (int c = 0; c < headers.Length; c++)
                    sb.Append("<c r=\"").Append(Col(c)).Append("1\" t=\"inlineStr\"><is><t>").Append(Esc(headers[c])).Append("</t></is></c>");
                sb.Append("</row>");

                for (int r = 0; r < rows.Count; r++)
                {
                    sb.Append("<row r=\"").Append(r + 2).Append("\">");
                    for (int c = 0; c < rows[r].Length; c++)
                    {
                        var v = rows[r][c];
                        var cell = Col(c) + (r + 2);
                        if (v is double || v is int || v is float || v is decimal)
                        {
                            sb.Append("<c r=\"").Append(cell).Append("\"><v>")
                              .Append(Convert.ToString(v, CultureInfo.InvariantCulture)).Append("</v></c>");
                        }
                        else
                        {
                            sb.Append("<c r=\"").Append(cell).Append("\" t=\"inlineStr\"><is><t>")
                              .Append(Esc(Convert.ToString(v))).Append("</t></is></c>");
                        }
                    }
                    sb.Append("</row>");
                }

                sb.Append("</sheetData></worksheet>");
                zip.Add("xl/worksheets/sheet1.xml", sb.ToString());
            }
            if (File.Exists(path)) File.Replace(temp, path, null); else File.Move(temp, path);
            } finally { if (File.Exists(temp)) File.Delete(temp); }
        }
    }
}
