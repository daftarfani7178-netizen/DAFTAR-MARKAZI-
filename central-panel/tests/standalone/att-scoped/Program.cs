using System;
using System.Collections.Generic;
using System.Reflection;
using AttributeMakerApp.Ac;
using AttributeMakerApp.Core;

class Program
{
    static void Check(bool condition, string message) { if (!condition) throw new Exception(message); }
    static void Main()
    {
        var compact = typeof(Acad).GetMethod("CompactLisp", BindingFlags.Static | BindingFlags.NonPublic);
        var actual = (string)compact.Invoke(null, new object[] { " (progn  (write-line \"a (b)  c\" f)  (princ)) " });
        Check(actual == "(progn(write-line \"a (b)  c\" f)(princ)) ", "Lisp formatting must preserve quoted text and spaces");
        var assembly = typeof(AutoLabeler).Assembly;
        var find = assembly.GetType("AttributeMakerApp.Core.ReferenceShapeLibrary").GetMethod("Find", BindingFlags.Static | BindingFlags.NonPublic);
        var resolve = assembly.GetType("AttributeMakerApp.Core.ShapeDefinition").GetMethod("ResolveWithDimensions", BindingFlags.Static | BindingFlags.Public);
        var settings = new AmSettings(); settings.LongBar.Unit = "mm";
        Action<string,double,double[],string,double,string,double> check = (code, length, values, notation, total, tag, tagValue) => {
            var preset = (ShapePreset)find.Invoke(null, new object[] { code, "long" });
            Check(preset != null, code + " is available");
            Func<string,double> read = name => values[int.Parse(name.Substring(1)) - 1];
            object[] args = { preset, settings, 20, length, 0.0, 0.0, read, null };
            var result = (Tuple<string,double>)resolve.Invoke(null, args);
            var dimensions = (Dictionary<string,double>)args[7];
            Check(result.Item1 == notation && Math.Abs(result.Item2 - total) < 1e-8, code + " notation and length");
            Check(Math.Abs(dimensions[tag] - tagValue) < 1e-8, code + " attribute dimension");
        };
        check("BNE", 6000, new double[0], "BNE,", 6000, "L1", 3000);
        check("BV", 750, new[] {600.0, 150.0}, "BV,600,150", 750, "L2", 150);
        check("BZ", 1000, new[] {300.0}, "BZ,300", 1000, "L2", 200);
        check("KHA", 610, new[] {80.0,100.0,250.0}, "KHA,80,100,250", 610, "L3", 250);
        check("U2", 240, new[] {80.0}, "U2,80", 240, "L2", 80);
        Console.WriteLine("ATT_SCOPED_PASS");
    }
}
