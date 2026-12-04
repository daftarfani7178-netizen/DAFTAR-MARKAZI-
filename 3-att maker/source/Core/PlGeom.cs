using System;
using System.Collections.Generic;

namespace AttributeMakerApp.Core
{
    public struct Pt2
    {
        public double X, Y;
        public Pt2(double x, double y) { X = x; Y = y; }

        public double DistanceTo(Pt2 o)
        {
            double dx = o.X - X, dy = o.Y - Y;
            return Math.Sqrt(dx * dx + dy * dy);
        }
    }

    public class PlPiece
    {
        public double LengthCm;
        public bool HasLap;
    }

    /// <summary>
    /// هندسهٔ پلی‌لاین میلگرد — همان منطق نسخهٔ پلاگین، ولی بدون وابستگی به AutoCAD
    /// تا از طریق COM هم قابل استفاده باشد.
    /// </summary>
    public static class PlGeom
    {
        /// <summary>طول بازشدهٔ پلی‌لاین (با احتساب کمان‌ها) و زاویهٔ گوشه‌های واقعی.</summary>
        public static double DevelopedLength(List<Pt2> pts, List<double> bulges, bool closed, out List<double> turns)
        {
            turns = new List<double>();
            if (pts == null || pts.Count < 2) return 0;

            var p = new List<Pt2>(pts);
            var b = new List<double>(bulges ?? new List<double>());
            while (b.Count < p.Count) b.Add(0);

            if (closed && p.Count > 1) { p.Add(p[0]); b.Add(0); }

            double total = 0;
            var dirs = new List<double>();

            for (int i = 0; i < p.Count - 1; i++)
            {
                double chord = p[i].DistanceTo(p[i + 1]);
                double bulge = b[i];

                if (Math.Abs(bulge) > 1e-9 && chord > 1e-9)
                {
                    double theta = 4.0 * Math.Atan(Math.Abs(bulge));
                    double r = chord / (2.0 * Math.Sin(theta / 2.0));
                    total += Math.Abs(r * theta);
                }
                else
                {
                    total += chord;
                }

                dirs.Add(Math.Atan2(p[i + 1].Y - p[i].Y, p[i + 1].X - p[i].X));
            }

            for (int i = 1; i < dirs.Count; i++)
            {
                double d = Math.Abs(dirs[i] - dirs[i - 1]);
                while (d > Math.PI) d = Math.Abs(d - 2 * Math.PI);
                double deg = d * 180.0 / Math.PI;
                if (deg > 12) turns.Add(deg);
            }

            return total;
        }

        /// <summary>کد شکل از روی امضای گوشه‌ها.</summary>
        /// <summary>نوع شکل بر اساس خم‌ها: straight | one | two | multi</summary>
        public static string ShapeKind(List<double> turns)
        {
            if (turns == null || turns.Count == 0) return "straight";
            if (turns.Count == 1) return "one";
            if (turns.Count == 2) return "two";
            return "multi";
        }

        /// <summary>برش حریصانه در طول شاخه؛ هر اورلب یک قطعه به قطعهٔ بعد اضافه می‌کند.</summary>
        public static List<PlPiece> Split(double totalCm, double stockCm, double lapCm)
        {
            var list = new List<PlPiece>();
            if (totalCm <= 0) return list;
            if (stockCm <= 0) stockCm = 1200;

            if (lapCm < 0 || (totalCm > stockCm && lapCm >= stockCm))
                throw new ArgumentException("طول وصله باید نامنفی و کمتر از طول شاخه باشد.");
            double remaining = totalCm;
            bool first = true;

            while (remaining > 0.000001)
            {
                double net = Math.Min(remaining, first ? stockCm : stockCm - lapCm);
                list.Add(new PlPiece { LengthCm = net, HasLap = !first });
                remaining -= net;
                first = false;
            }
            return list;
        }
    }
}
