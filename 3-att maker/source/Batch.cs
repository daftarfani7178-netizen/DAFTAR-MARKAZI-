using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using System.Windows.Forms;
using AttributeMakerApp.Ac;
using AttributeMakerApp.Core;

namespace AttributeMakerApp
{
    /// <summary>
    /// اجرای دسته‌ای بدون پنجره — برای تست روی انبوه نقشه‌ها.
    /// نمونه:
    ///   AttributeMaker.exe --batch "C:\in.dwg" "C:\out.dwg" long 500 mm
    /// پارامترها: ورودی، خروجی، حالت (long|stirrup|auto)، حداکثر برچسب (۰=بی‌نهایت)، واحد نقشه
    /// نتیجه در فایل کنار خروجی با پسوند .batch.txt نوشته می‌شود.
    /// </summary>
    internal static class Batch
    {
        static StringBuilder _log = new StringBuilder();

        static void W(string s)
        {
            _log.AppendLine(s);
            Log.Write("[batch] " + s);
        }

        public static int Run(string[] args)
        {
            if (args.Length < 4)
            {
                Console.Error.WriteLine("usage: --batch <in.dwg> <out.dwg> <long|stirrup|auto> [max] [unit]");
                return 2;
            }

            string inPath = args[1];
            string outPath = args[2];
            string modeText = args[3].ToLowerInvariant();
            int maxLabels = 0;
            if (args.Length > 4) int.TryParse(args[4], out maxLabels);

            var settings = AmSettings.Load();
            if (args.Length > 5 && !string.IsNullOrWhiteSpace(args[5]))
                settings.LongBar.Unit = args[5];

            LabelMode mode = modeText == "stirrup" ? LabelMode.Stirrup
                           : modeText == "auto" ? LabelMode.Auto
                           : LabelMode.Longitudinal;

            string logPath = Path.ChangeExtension(outPath, ".batch.txt");
            int exit = 0;
            dynamic doc = null;
            try
            {
                var acad = new Acad();
                if (!acad.Connect(true))
                {
                    W("ERROR connect: " + acad.LastError);
                    return 3;
                }

                dynamic app = System.Runtime.InteropServices.Marshal.GetActiveObject("AutoCAD.Application");
                doc = app.Documents.Open(inPath, false);

                var items = acad.AllTextsDeep();
                W("texts=" + items.Count);

                double labelH = settings.Label.AutoSize ? 0 : settings.Label.DrawingHeight(settings.LongBar.Unit);
                W("unit=" + settings.LongBar.Unit + " labelH=" + labelH.ToString("0.####") +
                  " scale=" + settings.Label.ScaleText + " cover=" + settings.Stirrup.CoverCm + settings.Stirrup.CoverUnit);

                AutoLabeler.Stats stats;
                var plans = AutoLabeler.Build(items, settings, mode, settings.Label.AutoSize, maxLabels, null,
                                              null, out stats);
                AutoLabeler.AttachBlockObstacles(plans, acad.AllBlockBoxes);

                int made = 0;
                foreach (var p in plans)
                    if (acad.CreateLabel(p.Data, settings.AttributeBlock, settings.AttributeTemplate)) made++;

                W(string.Format("mode={0} callouts={1} planned={2} made={3} long={4} stirrup={5} noL={6} noSec={7} excludedStirrup={8} excludedLong={9} ambiguousN={10}",
                    modeText, stats.Callouts, stats.Made, made, stats.Long, stats.Stirrup, stats.NoLength, stats.NoSection, stats.ExcludedStirrup, stats.ExcludedLongitudinal, stats.AmbiguousCount));

                int shown = 0;
                foreach (var p in plans)
                {
                    if (shown++ >= 12) break;
                    W(string.Format("  e.g. {0} | {1} | {2} | n={3} | PN={4}",
                        p.Data.Diameter, p.Data.Length, p.Data.Shape, p.Data.Count, p.Data.Partial));
                }
                foreach (var sk in stats.Skips) W("  skip " + sk);

                doc.SaveAs(outPath);
                W("saved " + outPath);
                exit = made > 0 ? 0 : 5;
            }
            catch (Exception ex)
            {
                W("ERROR: " + ex.Message);
                exit = 6;
            }
            finally
            {
                try { if (doc != null) doc.Close(false); } catch { }
                try { File.WriteAllText(logPath, _log.ToString(), new UTF8Encoding(false)); } catch { }
            }
            return exit;
        }
    }
}
