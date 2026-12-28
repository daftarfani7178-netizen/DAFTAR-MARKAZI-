using System;
using System.Collections.Generic;
using System.Reflection;
using AttributeMakerApp.Ac;
using AttributeMakerApp.Core;
using AttributeMakerApp.UI;

public class FakeAttribute { public string TagString { get; set; } public string TextString { get; set; } }
public class FakeBlock
{
    public bool Marked;
    public object[] GetAttributes() => new object[] {
        new FakeAttribute { TagString = "DES1", TextString = "T12" },
        new FakeAttribute { TagString = "N1", TextString = "10" },
        new FakeAttribute { TagString = "N2", TextString = "4" }
    };
    public void GetXData(string app, out object types, out object values)
    {
        types = null;
        values = Marked ? new object[] { app, "column-counts-v1" } : null;
    }
}

class Program
{
    static void Check(bool ok, string message) { if (!ok) throw new Exception(message); }
    static TextItem Note(string value) => new TextItem { Raw = value };
    static int Validate(params TextItem[] notes)
    {
        var method = typeof(MainForm).GetMethod("ValidateColumnCountNotes", BindingFlags.Static | BindingFlags.NonPublic);
        try { return (int)method.Invoke(null, new object[] { new List<TextItem>(notes) }); }
        catch (TargetInvocationException ex) { throw ex.InnerException; }
    }
    static void Reject(params TextItem[] notes)
    {
        try { Validate(notes); } catch (InvalidOperationException) { return; }
        throw new Exception("Missing, invalid or ambiguous column count was accepted");
    }
    static void Main()
    {
        Check(Validate(Note("n=10")) == 10 && Validate(Note("n=۱۰")) == 10, "English/Persian column count");
        Reject(); Reject(Note("n=0")); Reject(Note("n=10"), Note("n=10"));
        var settings = new AmSettings();
        var items = new List<TextItem> { new TextItem { Raw = "4T12 L=200cm", Position = new Vec3(0,0,0), Height = 2, Layer = "0" } };
        AutoLabeler.Stats stats;
        settings.Label.TextMultiplier = 1;
        var plans = AutoLabeler.Build(items, settings, LabelMode.Longitudinal, true, 0, null, null, out stats, columnTypeCount: 10);
        Check(plans.Count == 1 && plans[0].Data.ColumnCounts && plans[0].Data.Count == "10" && plans[0].Data.Extra["N2"] == "4", "N1/N2 plan");
        Check(Math.Abs(plans[0].Data.TextHeight - 2) < 1e-9, "Text multiplier is applied");
        var read = typeof(Acad).GetMethod("ReadLabelRow", BindingFlags.Static | BindingFlags.NonPublic);
        Check(((string[])read.Invoke(null, new object[] { new FakeBlock { Marked = true } }))[4] == "40", "Marked column report");
        Check(((string[])read.Invoke(null, new object[] { new FakeBlock { Marked = false } }))[4] == "10", "Legacy report unchanged");
        var row = typeof(Acad).GetMethod("NextRowBox", BindingFlags.Static | BindingFlags.NonPublic);
        var box = (double[])row.Invoke(null, new object[] { new double[] { 0,0,10,4 }, 6.0, 4.0, 1.0, new List<double[]> { new double[] { 11,0,17,4 } } });
        Check(box[0] >= 18 && box[1] == 0, "Continue row beyond occupied label");
        var line = typeof(Acad).GetMethod("LineObstacle", BindingFlags.Static | BindingFlags.NonPublic);
        var diagonal = (double[])line.Invoke(null, new object[] { 8.0, 3.0, 2.0, 9.0 });
        Check(diagonal.Length == 8 && diagonal[0] == 2 && diagonal[1] == 3 && diagonal[2] == 8 && diagonal[3] == 9 && diagonal[4] == 8 && diagonal[7] == 9, "Line bounds and endpoints");
        var overlaps = typeof(Acad).GetMethod("Overlaps", BindingFlags.Static | BindingFlags.NonPublic);
        Check((bool)overlaps.Invoke(null, new object[] { new double[] { 4,5,6,7 }, diagonal, 0.0 }), "Diagonal crossing");
        Check(!(bool)overlaps.Invoke(null, new object[] { new double[] { 2,3,3,4 }, diagonal, 0.0 }), "Diagonal bounding box is not solid");
        Console.WriteLine("ATT_COLUMN_COUNTS_PASS");
    }
}
