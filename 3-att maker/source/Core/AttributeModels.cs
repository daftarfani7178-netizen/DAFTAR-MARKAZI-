using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using System.Web.Script.Serialization;

namespace AttributeMakerApp.Core
{
    /// <summary>یک اتریبیوت داخل بلاک: تگ و مختصاتش در دستگاه مختصات تعریف بلاک.</summary>
    public class AttrTag
    {
        public string Tag { get; set; }
        public double X { get; set; }
        public double Y { get; set; }
        public double H { get; set; }
    }

    /// <summary>یک «حالت اتریبیوت» — یعنی یک بلاک برچسب که کاربر می‌تواند انتخاب کند.</summary>
    public class AttributeModel
    {
        /// <summary>همان نام بلاک؛ فایل DWG هم به همین نام ذخیره می‌شود.</summary>
        public string Id { get; set; }

        public string Title { get; set; }

        /// <summary>نام فایل داخل پوشهٔ مدل‌ها (نه مسیر کامل).</summary>
        public string File { get; set; }

        /// <summary>مدل‌های همراه برنامه در exe جاسازی شده‌اند و پاک‌شدنشان فایل را از بین نمی‌برد.</summary>
        public bool BuiltIn { get; set; }

        /// <summary>نام تصویر پیش‌نمایش؛ تصاویر کاربر در پوشه پیش‌نمایش مدل نگهداری می‌شوند.</summary>
        public string Preview { get; set; }

        public List<AttrTag> Tags { get; set; }

        public string AddedAt { get; set; }
    }

    /// <summary>
    /// انبار مدل‌های اتریبیوت.
    ///
    /// سه مدل همراه برنامه داخل exe جاسازی شده‌اند و در اولین اجرا در
    /// <c>%LOCALAPPDATA%\AttributeMaker\models</c> نوشته می‌شوند. مدل‌هایی که کاربر
    /// از اتوکد اضافه می‌کند هم در همین پوشه ذخیره و در <c>models.json</c> فهرست می‌شوند؛
    /// دیگر هیچ‌وقت به فایل «حالت اتریبیوت.dwg» بیرونی نیاز نیست.
    /// </summary>
    public static class AttributeLibrary
    {
        static readonly object Sync = new object();

        class Index
        {
            public int Version { get; set; }
            public List<AttributeModel> Models { get; set; }
        }

        /* ---------- مسیرها ---------- */

        public static string Root
        {
            get
            {
                string dir = ProfilePaths.DirectoryFor(Environment.SpecialFolder.LocalApplicationData, "models");
                if (!Directory.Exists(dir)) Directory.CreateDirectory(dir);
                return dir;
            }
        }

        public static string IndexPath { get { return Path.Combine(Root, "models.json"); } }
        public static string PreviewRoot
        {
            get
            {
                string dir = Path.Combine(Root, "previews");
                Directory.CreateDirectory(dir);
                return dir;
            }
        }

        public static string FullPath(AttributeModel m)
        {
            if (m == null || string.IsNullOrEmpty(m.File)) return "";
            return Path.IsPathRooted(m.File) ? m.File : Path.Combine(Root, m.File);
        }

        /* ---------- مدل‌های همراه برنامه ---------- */

        static List<AttributeModel> BuiltInTemplates()
        {
            // تگ‌ها از روی تعریف بلاک‌های «حالت اتریبیوت» خوانده شده‌اند (فقط برای نمایش)
            Func<string, double, double, AttrTag> t = (tag, x, y) =>
                new AttrTag { Tag = tag, X = x, Y = y, H = 1 };

            return new List<AttributeModel>
            {
                new AttributeModel
                {
                    Id = "ASFFA", Title = "مدل ۱ — ASFFA", File = "ASFFA.dwg",
                    BuiltIn = true, Preview = "block_ASFFA.png",
                    Tags = new List<AttrTag>
                    {
                        t("PO",3.7,4.7), t("DES1",7.4,8.2), t("Des2",7.4,5.6), t("DES3",7.4,3.1),
                        t("DES4",7.4,0.7), t("DES5",4.2,2.3), t("N1",0.5,6.8), t("N2",0.5,4.7), t("N3",0.5,2.4)
                    }
                },
                new AttributeModel
                {
                    Id = "POSSSSS", Title = "مدل ۲ — POSSSSS", File = "POSSSSS.dwg",
                    BuiltIn = true, Preview = "block_POSSSSS.png",
                    Tags = new List<AttrTag>
                    {
                        t("PO",4.5,4.3), t("DES1",8.2,7.8), t("DES2",8.2,5.3), t("DES3",8.2,2.8),
                        t("DES4",8.2,0.4), t("DES5",3.8,1.9), t("DES6",6.1,2), t("N1",0.9,5.5),
                        t("N2",0.9,3.9), t("N3",0.9,2.4)
                    }
                },
                new AttributeModel
                {
                    Id = "POIS", Title = "مدل ۳ — POIS", File = "POIS.dwg",
                    BuiltIn = true, Preview = "block_POIS.png",
                    Tags = new List<AttrTag>
                    {
                        t("PO",4.1,4.3), t("Des1",7.8,7.8), t("Des2",7.8,5.3), t("DES3",7.8,2.7),
                        t("DES4",7.8,0.4), t("DES5",4.6,1.9), t("N1",0.9,6.4), t("N2",0.9,4.3), t("N3",0.9,2)
                    }
                }
            };
        }

        static bool Same(string a, string b)
        {
            return string.Equals(a ?? "", b ?? "", StringComparison.OrdinalIgnoreCase);
        }

        /// <summary>فایل جاسازی‌شدهٔ یک مدل داخلی را روی دیسک می‌نویسد.</summary>
        static bool ExtractBuiltIn(string id, string target)
        {
            try
            {
                var asm = typeof(AttributeLibrary).Assembly;
                string wanted = "Models." + id + ".dwg";

                foreach (var name in asm.GetManifestResourceNames())
                {
                    if (!name.EndsWith(wanted, StringComparison.OrdinalIgnoreCase)) continue;
                    using (var st = asm.GetManifestResourceStream(name))
                    {
                        if (st == null) continue;
                        var buf = new byte[st.Length];
                        int read = 0;
                        while (read < buf.Length)
                        {
                            int n = st.Read(buf, read, buf.Length - read);
                            if (n <= 0) break;
                            read += n;
                        }
                        Directory.CreateDirectory(Path.GetDirectoryName(target));
                        File.WriteAllBytes(target, buf);
                        return true;
                    }
                }
                Log.Write("attribute model resource missing: " + id);
            }
            catch (Exception ex) { Log.Write("ExtractBuiltIn(" + id + "): " + ex.Message); }
            return false;
        }

        /* ---------- خواندن و نوشتن فهرست ---------- */

        public static List<AttributeModel> Load()
        {
            lock (Sync)
            {
                // خواندن فهرست برای هر برچسب گران است؛ یک نسخهٔ کش‌شده نگه می‌داریم
                if (_cache != null && File.Exists(IndexPath) &&
                    File.GetLastWriteTimeUtc(IndexPath) == _cacheStamp)
                {
                    MaybeSweep();
                    return _cache;
                }

                bool firstRun = !File.Exists(IndexPath);
                List<AttributeModel> list = null;
                bool dirty = firstRun;

                if (!firstRun)
                {
                    try
                    {
                        string json = File.ReadAllText(IndexPath, Encoding.UTF8);
                        var idx = new JavaScriptSerializer().Deserialize<Index>(json);
                        if (idx != null) list = idx.Models;
                    }
                    catch (Exception ex) { Log.Write("models index: " + ex.Message); }
                }

                if (list == null)
                {
                    list = firstRun ? Seed() : new List<AttributeModel>();
                    dirty = true;
                }

                // مدل‌های داخلی که در فهرست مانده‌اند ولی فایلشان نیست، دوباره بیرون کشیده می‌شوند
                foreach (var m in list)
                {
                    if (!m.BuiltIn) continue;
                    string path = FullPath(m);
                    if (File.Exists(path)) continue;
                    if (ExtractBuiltIn(m.Id, path)) dirty = true;
                }

                // مدل‌های کاربر که فایلشان پاک شده، از فهرست حذف می‌شوند
                if (list.RemoveAll(m => !m.BuiltIn && !File.Exists(FullPath(m))) > 0) dirty = true;

                var builtinTags = BuiltInTemplates();
                foreach (var m in list)
                {
                    if (string.IsNullOrWhiteSpace(m.Title)) m.Title = m.Id;
                    if (m.Tags == null) m.Tags = new List<AttrTag>();

                    // فهرست‌های قدیمی تگ مدل‌های داخلی را نداشتند
                    if (m.BuiltIn && m.Tags.Count == 0)
                    {
                        var tpl = builtinTags.Find(b => Same(b.Id, m.Id));
                        if (tpl != null && tpl.Tags != null && tpl.Tags.Count > 0)
                        {
                            m.Tags = tpl.Tags;
                            dirty = true;
                        }
                    }
                }

                _cache = list;
                if (dirty) Save(list);
                else _cacheStamp = File.Exists(IndexPath) ? File.GetLastWriteTimeUtc(IndexPath) : DateTime.MinValue;

                SweepOrphans(list);
                _lastSweep = DateTime.UtcNow;
                return list;
            }
        }

        /// <summary>
        /// فایل‌های DWG‌ای که دیگر در فهرست نیستند پاک می‌شوند. اگر اتوکد فایلی را
        /// قفل کرده باشد، حذف در اجرای بعدی انجام می‌شود.
        /// </summary>
        static void SweepOrphans(List<AttributeModel> list)
        {
            try
            {
                var keep = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                foreach (var m in list)
                {
                    string p = FullPath(m);
                    if (!string.IsNullOrEmpty(p)) keep.Add(Path.GetFileName(p));
                }

                foreach (var f in Directory.GetFiles(Root, "*.dwg"))
                {
                    string name = Path.GetFileName(f);
                    if (keep.Contains(name)) continue;
                    try
                    {
                        File.Delete(f);
                        Log.Write("models: orphan removed " + name);
                    }
                    catch { /* فایل قفل است؛ دفعهٔ بعد */ }
                }
            }
            catch { }
        }

        static List<AttributeModel> _cache;
        static DateTime _cacheStamp;
        static DateTime _lastSweep = DateTime.MinValue;

        static void MaybeSweep()
        {
            if ((DateTime.UtcNow - _lastSweep).TotalSeconds < 20) return;
            _lastSweep = DateTime.UtcNow;
            SweepOrphans(_cache);
        }

        static List<AttributeModel> Seed()
        {
            var list = new List<AttributeModel>();
            foreach (var b in BuiltInTemplates())
            {
                string path = FullPath(b);
                if (!File.Exists(path) && !ExtractBuiltIn(b.Id, path))
                {
                    Log.Write("seed: skipped " + b.Id);
                    continue;
                }
                list.Add(b);
            }
            return list;
        }

        public static void Save(List<AttributeModel> list, bool strict = false)
        {
            string temp = Path.Combine(Root, ".models-" + Guid.NewGuid().ToString("N") + ".tmp");
            try
            {
                var idx = new Index { Version = 1, Models = list ?? new List<AttributeModel>() };
                string json = new JavaScriptSerializer().Serialize(idx);
                File.WriteAllText(temp, json, Encoding.UTF8);
                if (File.Exists(IndexPath)) File.Replace(temp, IndexPath, null);
                else File.Move(temp, IndexPath);
                _cache = idx.Models;
                _cacheStamp = File.GetLastWriteTimeUtc(IndexPath);
            }
            catch (Exception ex) { Log.Write("models save: " + ex.Message); if (strict) throw; }
            finally { try { if (File.Exists(temp)) File.Delete(temp); } catch { } }
        }

        /* ---------- عملیات ---------- */

        internal static void ImportStandaloneModels(AmSettings settings)
        {
            string folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                                         "AttributeMaker", "models");
            string index = Path.Combine(folder, "models.json");
            var missing = new List<AttributeModel>();
            if (File.Exists(index))
            {
                var source = new JavaScriptSerializer().Deserialize<Index>(File.ReadAllText(index));
                foreach (var model in source.Models)
                {
                    if (model.BuiltIn || Find(model.Id) != null) continue;
                    if (model.File != Path.GetFileName(model.File) || !Same(model.File, model.Id + ".dwg"))
                        continue;
                    if (File.Exists(Path.Combine(folder, model.File))) missing.Add(model);
                }
            }
            foreach (var model in missing)
            {
                string preview = string.IsNullOrEmpty(model.Preview) ? null :
                    Path.Combine(folder, "previews", Path.GetFileName(model.Preview));
                AddModel(Path.Combine(folder, model.File), model.Title, model.Tags, preview);
            }
            var ids = new List<string>(settings.SectionModels.Values) { settings.AttributeBlock };
            foreach (var id in ids)
                if (!string.IsNullOrWhiteSpace(id) && !Same(id, "buble") && string.IsNullOrEmpty(TemplateFor(id)))
                    throw new InvalidOperationException("فایل مدل در دسترس نیست: " + id);
        }

        public static AttributeModel Find(string id)
        {
            if (string.IsNullOrWhiteSpace(id)) return null;
            var list = Load();
            return list.Find(m => Same(m.Id, id));
        }

        /// <summary>مسیر فایل DWG مدل؛ رشتهٔ خالی اگر مدل پیدا نشود.</summary>
        public static string TemplateFor(string id)
        {
            var m = Find(id);
            if (m == null) return "";
            string path = FullPath(m);
            if (!File.Exists(path) && m.BuiltIn) ExtractBuiltIn(m.Id, path);
            return File.Exists(path) ? path : "";
        }

        static string CleanId(string raw)
        {
            string s = (raw ?? "").Trim();
            if (s.Length == 0) s = "MODEL";
            foreach (char c in Path.GetInvalidFileNameChars()) s = s.Replace(c, '_');
            s = s.Replace('.', '_');
            return s;
        }

        /// <summary>
        /// یک مدل تازه از فایل DWG می‌سازد (فایل معمولاً خروجی WBLOCK از اتوکد است).
        /// نام فایل عیناً نام بلاک می‌شود، چون درج DWG در اتوکد بلاک را به نام فایل می‌سازد.
        /// </summary>
        public static AttributeModel AddModel(string sourceDwg, string title, List<AttrTag> tags, string previewFile = null)
        {
            lock (Sync)
            {
                if (string.IsNullOrWhiteSpace(sourceDwg) || !File.Exists(sourceDwg))
                    throw new Exception("فایل بلاک پیدا نشد.");

                var list = Load();
                string baseId = CleanId(Path.GetFileNameWithoutExtension(sourceDwg));
                string id = baseId;
                int n = 2;
                while (list.Exists(m => Same(m.Id, id)) || File.Exists(Path.Combine(Root, id + ".dwg"))) id = baseId + n++;

                string dest = Path.Combine(Root, id + ".dwg");
                string preview = "";
                AttributeModel model = null;
                bool copied = false;
                try
                {
                    File.Copy(sourceDwg, dest);
                    copied = true;
                    if (!string.IsNullOrEmpty(previewFile) && File.Exists(previewFile))
                    {
                        preview = Guid.NewGuid().ToString("N") + ".png";
                        File.Copy(previewFile, Path.Combine(PreviewRoot, preview));
                    }
                    model = new AttributeModel
                    {
                        Id = id,
                        Title = string.IsNullOrWhiteSpace(title) ? id : title.Trim(),
                        File = id + ".dwg",
                        BuiltIn = false,
                        Preview = preview,
                        Tags = tags ?? new List<AttrTag>(),
                        AddedAt = DateTime.Now.ToString("yyyy-MM-dd HH:mm")
                    };
                    list.Add(model);
                    Save(list, true);
                    Log.Write("attribute model added: " + id + " (" + dest + ")");
                    return model;
                }
                catch
                {
                    if (model != null) list.Remove(model);
                    if (copied) try { File.Delete(dest); } catch { }
                    if (preview != "") try { File.Delete(Path.Combine(PreviewRoot, preview)); } catch { }
                    throw;
                }
            }
        }

        public static bool RemoveModel(string id)
        {
            lock (Sync)
            {
                var list = Load();
                var m = list.Find(x => Same(x.Id, id));
                if (m == null) return false;

                list.Remove(m);
                if (!m.BuiltIn)
                {
                    try { File.Delete(FullPath(m)); }
                    catch { /* اگر اتوکد فایل را گرفته باشد، SweepOrphans بعداً پاکش می‌کند */ }
                    if (!string.IsNullOrEmpty(m.Preview) && System.Text.RegularExpressions.Regex.IsMatch(m.Preview, @"^[a-f0-9]{32}\.png$"))
                        try { File.Delete(Path.Combine(PreviewRoot, m.Preview)); } catch { }
                }
                Save(list);
                SweepOrphans(list);
                return true;
            }
        }

        /// <summary>سه مدل همراه برنامه را برمی‌گرداند (بدون دست‌زدن به مدل‌های کاربر).</summary>
        public static List<AttributeModel> ResetBuiltIns()
        {
            lock (Sync)
            {
                var list = Load();
                foreach (var b in BuiltInTemplates())
                {
                    string path = FullPath(b);
                    if (!File.Exists(path)) ExtractBuiltIn(b.Id, path);

                    var existing = list.Find(m => Same(m.Id, b.Id));
                    if (existing == null) list.Add(b);
                    else { existing.BuiltIn = true; existing.File = b.File; existing.Preview = b.Preview; }
                }
                Save(list);
                return list;
            }
        }
    }
}
