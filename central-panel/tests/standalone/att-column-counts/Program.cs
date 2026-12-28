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
        var eligible = typeof(MainForm).GetMethod("SupportsMemberTypeCount", BindingFlags.Static | BindingFlags.NonPublic);
        foreach (var section in new[] { "column", "beam", "shearwall", "retaining" })
            Check((bool)eligible.Invoke(null, new object[] { section, true }), section + " transverse count");
        Check(!(bool)eligible.Invoke(null, new object[] { "foundation", true }) && !(bool)eligible.Invoke(null, new object[] { "beam", false }), "Count scope");
        var assembly = typeof(AutoLabeler).Assembly;
        var library = assembly.GetType("AttributeMakerApp.Core.ReferenceShapeLibrary");
        var find = library.GetMethod("Find", BindingFlags.Static | BindingFlags.NonPublic);
        var shape = (ShapePreset)find.Invoke(null, new object[] { "BD", "long" });
        var resolver = assembly.GetType("AttributeMakerApp.Core.ShapeDefinition").GetMethod("Resolve", BindingFlags.Public | BindingFlags.Static);
        settings.LongBar.Unit = "mm";
        Func<string,double> dimensions = name => name == "L2" ? 200 : name == "L1" ? 100 : throw new Exception("Unexpected dimension");
        var result = (Tuple<string,double>)resolver.Invoke(null, new object[] { shape, settings, 22, 400.0, 0.0, 0.0, dimensions });
        Check(result.Item1 == "BD,200,100" && result.Item2 == 400, "BD confirmed dimensions and remaining length");
        var bdItems = new List<TextItem> { new TextItem { Raw = "4T22 L=400mm", Position = new Vec3(0,0,0), Height = 2, Layer = "0" } };
        var bdPlans = AutoLabeler.Build(bdItems, settings, LabelMode.Longitudinal, true, 0, null, null, out stats,
            longShape: "BD", readDimension: dimensions, columnTypeCount: 10);
        Check(bdPlans.Count == 1 && bdPlans[0].Data.Shape == "BD,200,100" && bdPlans[0].Data.Extra["L1"] == "100" &&
            bdPlans[0].Data.Extra["L2"] == "200" && bdPlans[0].Data.Extra["L3"] == "100" &&
            bdPlans[0].Data.Extra["N2"] == "4", "BD dimensions and count reach block tags");
        try { resolver.Invoke(null, new object[] { shape, settings, 22, 300.0, 0.0, 0.0, dimensions }); throw new Exception("Zero remainder accepted"); }
        catch (TargetInvocationException ex) { Check(ex.InnerException is InvalidOperationException, "Invalid BD remainder"); }
        Action<string,double,double[],string> checkShape = (code, length, dims, notation) => {
            var preset = (ShapePreset)find.Invoke(null, new object[] { code, "long" });
            Func<string,double> readDimension = name => dims[int.Parse(name.Substring(1)) - 1];
            var actual = (Tuple<string,double>)resolver.Invoke(null, new object[] { preset, settings, 22, length, 0.0, 0.0, readDimension });
            Check(actual.Item1 == notation && Math.Abs(actual.Item2 - length) < 1e-8, code + " reference sample");
        };
        checkShape("BF",500,new double[]{100,200},"BF,100,200");
        checkShape("BXV",1800,new double[]{600,100},"BXV,600,100");
        checkShape("BY",1000,new double[]{200,600,200},"BY,200,600,200");
        checkShape("CHO",1200,new double[]{400,400,300},"CHO,400,400,300");
        checkShape("CI",1460,new double[]{1260,100},"CI,1260,100");
        checkShape("E",500,new double[]{100,200,100},"E,100,200,100");
        checkShape("LV",900,new double[]{100,200},"LV,100,200");
        checkShape("N",600,new double[]{200,100,100},"N,200,100,100");
        checkShape("NN",9380,new double[]{8880,250},"NN,8880,250");
        checkShape("OT",1700,new double[]{400,400,300,150},"OT,400,400,300,150");
        checkShape("OTH",1420,new double[]{320,300,100,100},"OTH,320,300,100,100");
        checkShape("Q",500,new double[]{100,200,100},"Q,100,200,100");
        checkShape("SHW",344,new double[]{60,12,200,12,60},"SHW,60,12,200,12,60");
        checkShape("SHW1",815,new double[]{60,15,595,15,100,30},"SHW1,60,15,595,15,100,30");
        checkShape("SHW2",377,new double[]{60,10,95,10,62,10,100,30},"SHW2,60,10,95,10,62,10,100,30");
        checkShape("US",340,new double[]{70,120,15},"US,70,120,15");
        checkShape("UUV",1700,new double[]{350},"UUV,350");
        checkShape("V1",100,new double[]{50},"V1,50");
        Console.WriteLine("ATT_COLUMN_COUNTS_PASS");
    }
}
