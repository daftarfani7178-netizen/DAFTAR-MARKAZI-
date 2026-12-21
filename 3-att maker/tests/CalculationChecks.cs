// Compile beside a temporary copy of the Release assembly using .NET Framework csc:
// csc /r:AttributeMaker.exe CalculationChecks.cs
using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using AttributeMakerApp.Ac;
using AttributeMakerApp.Core;

public class CalculationChecks
{
    static int checks;
    static void Equal(object expected, object actual)
    {
        if (!object.Equals(expected, actual))
            throw new Exception("Expected " + expected + ", got " + actual);
        checks++;
    }

    public class Attribute
    {
        public string TagString, TextString;
        public Attribute(string tag, string value) { TagString = tag; TextString = value; }
    }

    public class Block
    {
        public Attribute[] Values;
        public Attribute[] GetAttributes() { return Values; }
    }

    static void Main(string[] args)
    {
        var midpoint = typeof(Acad).GetMethod("MidpointByLength", BindingFlags.NonPublic | BindingFlags.Static);
        foreach (double bulge in new[] { -1.0, -0.5, 0.0, 0.5, 2.0 })
        {
            var points = new List<Pt2> { new Pt2(10, 3), new Pt2(110, 3) };
            var p = (Vec3)midpoint.Invoke(null, new object[] { points, new List<double> { bulge }, false });
            Equal(60.0, Math.Round(p.X, 6));
            Equal(3 - 50 * bulge, Math.Round(p.Y, 6));
        }
        if (args.Contains("--midpoint")) { Console.WriteLine(checks + " midpoint checks passed"); return; }

        var s = new AmSettings();
        foreach (var drawing in new[] { "mm", "cm", "m" })
        foreach (var unit in new[] { "mm", "cm", "m" })
        {
            s.LongBar.Unit = drawing;
            s.LongBar.LengthUnit = unit;
            double raw = drawing == "mm" ? 4525 : drawing == "cm" ? 452.5 : 4.525;
            string label = s.LongBar.GeometryLength(raw);
            Equal(452.5, Math.Round(Listofer.ParseLengthCm(label, unit), 6));
            Equal("L=480cm", s.RoundedLength(label));
        }
        s.LongBar.LengthUnit = "mm";
        foreach (var pair in new[] {
            "4199|4199", "4200|450cm", "4500|450cm", "4501|480cm", "4801|500cm",
            "5001|520cm", "5201|550cm", "5501|600cm", "6000|600cm", "6001|6001" })
        {
            var parts = pair.Split('|');
            Equal("L=" + parts[1], s.RoundedLength("L=" + parts[0]));
        }
        Equal("P=4800", s.RoundedLength("P=4800"));

        // DES3 carries the original section spans in mm, DES2 is the total in cm.
        var texts = new List<TextItem> {
            new TextItem { Raw = "6Ø8@12", Height = 10, Position = new Vec3(5,0,0) },
            new TextItem { Raw = "65x45cm", Height = 10, Position = new Vec3(5,20,0) }
        };
        foreach (var expected in new[] { "TO570,370|212", "C,370,12,12|61", "L,370,9,12|58", "ZX570,370|212" })
        {
            var parts = expected.Split('|');
            string code = new string(parts[0].TakeWhile(char.IsLetter).ToArray());
            AutoLabeler.Stats stats;
            var data = AutoLabeler.Build(texts, s, LabelMode.Stirrup, true, 0, code, null, out stats).Single().Data;
            Equal(parts[0], data.Shape);
            Equal("L=" + parts[1] + "cm", data.Length);
        }

        var rowReader = typeof(Acad).GetMethod("ReadLabelRow", BindingFlags.NonPublic | BindingFlags.Static);
        foreach (var tags in new[] {
            new[] { new Attribute("N1", "7"), new Attribute("N", " ") },
            new[] { new Attribute("N", ""), new Attribute("N1", "7") },
            new[] { new Attribute("N1", "8"), new Attribute("N", "7") } })
        {
            var block = new Block { Values = tags.Concat(new[] { new Attribute("DES1","T16@125") }).ToArray() };
            var row = (string[])rowReader.Invoke(null, new object[] { block });
            Equal("7", row[4]);
            Equal(16, Listofer.ParseDiameter(row[1]));
        }
        Console.WriteLine(checks + " checks passed");
    }
}
