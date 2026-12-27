using System;
using System.Collections.Generic;
using System.IO;
using System.Web.Script.Serialization;
using AttributeMakerApp.Core;

class TransverseChecks
{
    static int checks;
    static void Check(bool condition, string message) { checks++; if (!condition) throw new Exception(message); }
    static TextItem Text(string text, double x) { return new TextItem { Raw = text, Height = 0.18, Position = new Vec3(x, 0, 0) }; }
    static void Main(string[] args)
    {
        var s = new AmSettings(); s.LongBar.Unit = "cm"; s.Stirrup.CoverCm = 4;
        s.StirrupBends = new List<BendRow> { new BendRow { Diameter = 12, TotalCm = 9 } };
        s.StirrupBends135 = new List<BendRow> { new BendRow { Diameter = 12, TotalCm = 15 } };
        var input = new List<TextItem> { Text("#12@100", 0) };
        foreach (var pair in new[] { Tuple.Create("TO",358d), Tuple.Create("C",122d), Tuple.Create("L",96d) })
        {
            AutoLabeler.Stats st; int requests = 0;
            var plans = AutoLabeler.Build(input,s,LabelMode.Stirrup,true,0,pair.Item1,null,out st,
                (a,b) => pair.Item1 == "C" ? Math.Max(a,b) : Math.Min(a,b),null,null,
                c => { requests++; Check(c.Raw.Contains("#12@100"),"requested section identifies callout"); return Tuple.Create(800d,1000d); });
            Check(plans.Count == 1 && requests == 1,"one plan with explicitly entered section: " + pair.Item1);
            Check(Math.Abs(Listofer.ParseLengthCm(plans[0].Data.Length,"cm")-pair.Item2)<0.0001,"length: " + pair.Item1);
        }
        AutoLabeler.Stats stats; int dimensionCalls=0, sectionCalls=0;
        s.ShapePresets.Add(new ShapePreset {Code="TEST",Kind="cross",NotationExample="TEST,400,200",DimensionMapping="d1,d2",LengthSegments="d1,d2"});
        var custom=AutoLabeler.Build(input,s,LabelMode.Stirrup,true,0,"TEST",null,out stats,null,null,
            name => { dimensionCalls++; return name=="d1" ? 400 : 200; }, c => { sectionCalls++; return Tuple.Create(800d,1000d); });
        Check(custom.Count==1 && custom[0].Data.Shape=="TEST,40,20","custom shape without unrelated section or L");
        Check(dimensionCalls==2 && sectionCalls==0,"only required dimensions requested");
        Check(Math.Abs(Listofer.ParseLengthCm(custom[0].Data.Length,"cm")-60)<0.0001,"custom segment length");
        var absent=AutoLabeler.Build(input,s,LabelMode.Stirrup,true,0,"TO",null,out stats);
        Check(absent.Count==0 && stats.NoSection==1,"no section is never guessed");
        var notFound=AutoLabeler.Build(input,s,LabelMode.Stirrup,true,0,"TO",null,out stats,null,null,null,c=>null);
        Check(notFound.Count==0 && stats.NoSection==1,"missing section is not guessed");
        var bad=AutoLabeler.Build(input,s,LabelMode.Stirrup,true,0,"TO",null,out stats,null,null,null,c=>Tuple.Create(50d,50d));
        Check(bad.Count==0 && stats.NoSection==1,"cover larger than section rejected");
        s.ShapePresets.Add(new ShapePreset {Code="LEN",Kind="cross",NotationExample="LEN,100",DimensionMapping="length",LengthSegments="length"});
        var lengthInput=new List<TextItem>{Text("#12@100 L=200cm",0)};
        var length=AutoLabeler.Build(lengthInput,s,LabelMode.Stirrup,true,0,"LEN",null,out stats);
        Check(length.Count==1 && Math.Abs(Listofer.ParseLengthCm(length[0].Data.Length,"cm")-200)<0.0001,"explicit length-only preset");
        var longitudinal=AutoLabeler.Build(new List<TextItem>{Text("4T12 L=200cm",0)},s,LabelMode.Stirrup,true,0,"LEN",null,out stats);
        Check(longitudinal.Count==0 && stats.ExcludedLongitudinal==1,"longitudinal text not silently classified as transverse");
        double sectionA, sectionB;
        bool inferred;
        var source=Text("#12@100",0);
        var nearby=new List<TextItem>{source,Text("800x800",6.87)};
        Check(!AutoLabeler.FindSection(nearby,source,out sectionA,out sectionB,"cm"),"configured unit is not silently changed");
        Check(AutoLabeler.FindSection(nearby,source,out sectionA,out sectionB,out inferred,"cm",true) && inferred && sectionA==800 && sectionB==800,"drawing section mm interpretation requires confirmation");
        nearby.Add(Text("700x700",6.9));
        Check(!AutoLabeler.FindSection(nearby,source,out sectionA,out sectionB,out inferred,"cm",true),"equally near conflicting sections rejected");
        Check(!TextParser.TryParseSection("800x800cm",out sectionA,out sectionB,"cm",true),"explicit oversized unit is not reinterpreted");
        Check(AutoLabeler.ConvertSpacing("100", "mm", "cm") == "10", "mm spacing to cm");
        Check(AutoLabeler.ConvertSpacing("10", "cm", "mm") == "100", "cm spacing to mm");
        Check(AutoLabeler.ConvertSpacing("10", "cm", "cm") == "10", "same spacing unit");
        Check(AutoLabeler.ConvertSpacing("100mm", "cm", "cm") == "10cm", "explicit spacing unit takes priority");
        var converted = AutoLabeler.Build(input,s,LabelMode.Stirrup,true,0,"TO",null,out stats,null,null,null,c=>Tuple.Create(800d,1000d),"mm","mm");
        Check(converted.Count==1 && converted[0].Data.Diameter.EndsWith("@10"), "spacing conversion reaches attribute output");
        Check(TextParser.TryParseSection("800x1000",out sectionA,out sectionB,"mm") && sectionA==800 && sectionB==1000,"section input mm");
        Check(TextParser.TryParseSection("80x100",out sectionA,out sectionB,"cm") && sectionA==800 && sectionB==1000,"section input cm");
        AutoLabeler.Stats lengthStats;
        var longitudinalMm = AutoLabeler.Build(new List<TextItem>{Text("4T12 L=2000",0)},s,LabelMode.Longitudinal,true,0,null,null,out lengthStats,null,null,null,null,null,null,"mm");
        Check(longitudinalMm.Count==1 && Math.Abs(Listofer.ParseLengthCm(longitudinalMm[0].Data.Length,"cm")-200)<0.0001,"unitless length uses selected mm");
        var longitudinalExplicit = AutoLabeler.Build(new List<TextItem>{Text("4T12 L=200cm",0)},s,LabelMode.Longitudinal,true,0,null,null,out lengthStats,null,null,null,null,null,null,"mm");
        Check(longitudinalExplicit.Count==1 && Math.Abs(Listofer.ParseLengthCm(longitudinalExplicit[0].Data.Length,"cm")-200)<0.0001,"explicit length unit takes priority");
        s.StirrupBends180 = new List<BendRow> { new BendRow { Diameter = 12, TotalCm = 18 } };
        var references = new JavaScriptSerializer().Deserialize<List<Dictionary<string,string>>>(File.ReadAllText(args[0]));
        foreach (var reference in references)
        {
            s.ShapePresets.Clear();
            s.ShapePresets.Add(new ShapePreset {Code=reference["code"],Kind="cross",NotationExample=reference["notation"],DimensionMapping=reference["mapping"],LengthSegments=reference["segments"]});
            var plans=AutoLabeler.Build(lengthInput,s,LabelMode.Stirrup,true,0,reference["code"],null,out stats,
                (a,b)=>a,null,name=>400,c=>Tuple.Create(800d,1000d));
            Check(plans.Count==1,"reference shape accepted with required inputs: "+reference["code"]);
        }
        Console.WriteLine(checks+" transverse checks passed");
    }
}
