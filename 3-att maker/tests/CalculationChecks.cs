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
        if (!(expected is double && actual is double ? Math.Abs((double)expected-(double)actual)<1e-8 : object.Equals(expected, actual)))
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

    public class Selection
    {
        public int Count { get; set; }
    }

    public class Drawing
    {
        public Selection PickfirstSelectionSet = new Selection();
        public bool Clears;
        public int CommandCount;
        public void SendCommand(string command)
        {
            CommandCount++;
            if (Clears) PickfirstSelectionSet.Count=0;
        }
    }

    static void Main(string[] args)
    {
        if (args.Contains("--connection"))
        {
            var filter = new ComRetryFilter();
            Equal(250,filter.RetryRejectedCall(IntPtr.Zero,0,2));
            Equal(250,filter.RetryRejectedCall(IntPtr.Zero,1999,2));
            Equal(-1,filter.RetryRejectedCall(IntPtr.Zero,2000,2));
            Equal(-1,filter.RetryRejectedCall(IntPtr.Zero,0,1));
            Equal(250,filter.RetryRejectedCall(IntPtr.Zero,0,2));
            var clear=typeof(Acad).GetMethod("ClearInteractivePick",BindingFlags.NonPublic|BindingFlags.Static);
            var drawing=new Drawing{Clears=true};
            drawing.PickfirstSelectionSet.Count=3;
            Equal(true,clear.Invoke(null,new object[]{drawing}));
            Equal(0,drawing.PickfirstSelectionSet.Count);
            Equal(1,drawing.CommandCount);
            Equal(true,clear.Invoke(null,new object[]{drawing}));
            Equal(1,drawing.CommandCount);
            drawing.Clears=false;
            drawing.PickfirstSelectionSet.Count=2;
            Equal(false,clear.Invoke(null,new object[]{drawing}));
            Equal(2,drawing.CommandCount);
            Console.WriteLine(checks+" connection and selection checks passed");
            return;
        }
        if (args.Contains("--catalog"))
        {
            var catalog = new System.Web.Script.Serialization.JavaScriptSerializer()
                .Deserialize<Dictionary<string,object>>(System.IO.File.ReadAllText("reference-shapes.json"));
            int validated=0;
            foreach (Dictionary<string,object> item in (System.Collections.ArrayList)catalog["shapes"])
            {
                if (!item.ContainsKey("suggestedDefinition")) continue;
                var definition=(Dictionary<string,object>)item["suggestedDefinition"];
                var settings=new AmSettings();
                settings.LongBar.Unit="mm";
                string code=(string)item["code"];
                settings.ShapePresets.Add(new ShapePreset { Code=code,Kind="long",
                    NotationExample=(string)item["notation"],
                    DimensionMapping=(string)definition["DimensionMapping"],
                    LengthSegments=(string)definition["LengthSegments"] });
                var dimensions=new Dictionary<string,double>();
                foreach (Dictionary<string,object> dimension in (System.Collections.ArrayList)item["referenceDimensions"])
                    dimensions["d"+((string)dimension["tag"]).Substring(1)]=double.Parse((string)dimension["value"],System.Globalization.CultureInfo.InvariantCulture);
                var texts=new List<TextItem>{new TextItem{Raw="4Ø12 L=100",Height=20,Position=new Vec3(0,0,0)}};
                AutoLabeler.Stats stats;
                var result=AutoLabeler.Build(texts,settings,LabelMode.Longitudinal,true,0,null,null,out stats,null,code,name=>dimensions[name]).Single().Data;
                Equal((string)item["notation"],result.Shape);
                Equal(Listofer.ParseLengthCm((string)item["length"],"mm"),Listofer.ParseLengthCm(result.Length,"mm"));
                validated++;
            }
            Equal(36,validated);
            var all = ((System.Collections.ArrayList)catalog["shapes"]).Cast<Dictionary<string,object>>().ToList();
            Equal(61,all.Count);
            foreach(var omitted in new[]{"A","BS","CH","OV","TNN","Z"})
                Equal(false,all.Any(x=>String.Equals((string)x["code"],omitted,StringComparison.OrdinalIgnoreCase)));
            Equal(61,all.Select(x=>(string)x["code"]).Distinct(StringComparer.OrdinalIgnoreCase).Count());
            foreach (var id in new[]{"U2","V1","SHW1","SHW2","BNE"})
            {
                var shape=all.Single(x=>(string)x["code"]==id);
                Equal(true,((string)shape["notation"]).StartsWith(id+",",StringComparison.OrdinalIgnoreCase));
                Equal(false,shape.ContainsKey("suggestedDefinition"));
            }
            var closed = all.Single(x=>(string)x["code"]=="TO");
            var spans = ((System.Collections.ArrayList)closed["referenceDimensions"]).Cast<Dictionary<string,object>>()
                .ToDictionary(x=>(string)x["tag"],x=>double.Parse((string)x["value"],System.Globalization.CultureInfo.InvariantCulture));
            var sum = ((System.Collections.ArrayList)closed["referenceLengthSegments"]).Cast<string>().Sum(tag=>spans[tag]);
            Equal(Listofer.ParseLengthCm((string)closed["length"],"mm"),sum/10.0);
            Console.WriteLine(validated+" catalog sample definitions passed");
            return;
        }
        if (args.Contains("--custom-map"))
        {
            var settings=new AmSettings();
            settings.LongBar.Unit="mm";
            settings.ShapePresets.Add(new ShapePreset{Id="qa",Code="TB",Kind="long",NotationExample="TB,200,100",DimensionMapping="d1,d2",LengthSegments="d1,d2,d2"});
            var json=new System.Web.Script.Serialization.JavaScriptSerializer().Serialize(settings);
            var restored=new System.Web.Script.Serialization.JavaScriptSerializer().Deserialize<AmSettings>(json);
            int calls=0;
            var input=new List<TextItem>{new TextItem{Raw="4Ø12 L=500",Height=20,Position=new Vec3(0,0,0)}};
            AutoLabeler.Stats stats;
            var plan=AutoLabeler.Build(input,restored,LabelMode.Longitudinal,true,0,null,null,out stats,null,"TB",name=>{calls++;return name=="d1"?300:80;}).Single().Data;
            Equal("TB,300,80",plan.Shape);
            Equal("L=460mm",plan.Length);
            Equal(2,calls);
            Equal("qa",restored.ShapePresets[0].Id);
            Console.WriteLine(checks+" custom shape checks passed");
            return;
        }
        if (args.Contains("--placement"))
        {
            var sides = typeof(Acad).GetMethod("SideOrder", BindingFlags.NonPublic|BindingFlags.Static);
            var candidates = typeof(Acad).GetMethod("Candidates", BindingFlags.NonPublic|BindingFlags.Static);
            var overlaps = typeof(Acad).GetMethod("Overlaps", BindingFlags.NonPublic|BindingFlags.Static);
            // A 0.50-wide revision cloud in the column fixture crossed a label
            // despite the gap reported by GetBoundingBox. Check both sides of its stroke.
            var stroke = typeof(Acad).GetMethod("AddPolylineObstacle", BindingFlags.NonPublic|BindingFlags.Static);
            var bounds = new List<double[]>();
            stroke.Invoke(null,new object[] {bounds,0d,0d,.46d,0d,.52056705,.5d,0});
            Equal(true,bounds.Count>1);
            Equal(true,bounds.Any(ob=> (bool)overlaps.Invoke(null,new object[]{new[]{.12,-.36,.30,-.34},ob,0d})));
            Equal(false,bounds.Any(ob=> (bool)overlaps.Invoke(null,new object[]{new[]{.12,-.55,.30,-.45},ob,0d})));
            bounds.Clear();
            stroke.Invoke(null,new object[] {bounds,0d,0d,10d,0d,0d,.5d,0});
            Equal(true,bounds.Any(ob=> (bool)overlaps.Invoke(null,new object[]{new[]{1d,.19,2d,.22},ob,0d})));
            Equal(false,bounds.Any(ob=> (bool)overlaps.Invoke(null,new object[]{new[]{1d,.26,2d,.27},ob,0d})));
            var source = new LabelData { AvoidMinX=0, AvoidMinY=0, AvoidMaxX=20, AvoidMaxY=10 };
            var directions = (string[])sides.Invoke(null,new object[]{"auto"});
            Equal(8,directions.Distinct().Count());
            foreach (string direction in directions)
            {
                Equal(direction, ((string[])sides.Invoke(null,new object[]{direction})).Single());
                var positions=(IEnumerable<double[]>)candidates.Invoke(null,new object[]{direction,source,8d,4d,2d,10d,5d});
                foreach (var point in positions)
                {
                    var box=new[]{point[0],point[1],point[0]+8,point[1]+4};
                    Equal(false, overlaps.Invoke(null,new object[]{box,new double[]{0,0,20,10},0d}));
                    Equal(true, overlaps.Invoke(null,new object[]{box,new[]{point[0]+1,point[1],point[0]+1,point[1]+4},.01d}));
                }
            }
            Equal(false, overlaps.Invoke(null,new object[]{new double[]{0,8,2,10},new double[]{0,0,10,10,0,0,10,10},.01d}));
            Equal(true, overlaps.Invoke(null,new object[]{new double[]{4,4,6,6},new double[]{0,0,10,10,0,0,10,10},.01d}));
            var settings = new AmSettings();
            settings.StirrupBends135 = new List<BendRow>{new BendRow{Diameter=8,TotalCm=15}};
            settings.Stirrup.CoverCm=4;
            foreach (string unit in new[]{"mm","cm","m"})
            {
                settings.LongBar.Unit=unit;
                string dimension=unit=="mm"?"1000x1040":unit=="cm"?"100x104":"1x1.04";
                var input=new List<TextItem>{new TextItem{Raw="4Ø8@10",Height=20,Position=new Vec3(0,0,0)},new TextItem{Raw=dimension,Height=20,Position=new Vec3(5,20,0)}};
                AutoLabeler.Stats stats;
                var plan=AutoLabeler.Build(input,settings,LabelMode.Stirrup,true,0,"TO",null,out stats).Single();
                Equal("L="+(4060/LabelSettings.UnitFactor(unit)).ToString("0.##",System.Globalization.CultureInfo.InvariantCulture)+unit,plan.Data.Length);
            }
            Console.WriteLine(checks+" placement and 406cm checks passed");
            return;
        }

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
        s.Stirrup.CoverCm = 4;
        s.StirrupBends = new List<BendRow> { new BendRow { Diameter=8, TotalCm=9 } };
        s.StirrupBends135 = new List<BendRow> { new BendRow { Diameter=8, TotalCm=15 } };
        foreach (var unit in new[] {"mm","cm","m"})
        {
            s.LongBar.Unit = unit;
            double factor = LabelSettings.UnitFactor(unit);
            Equal("L=" + (4060/factor).ToString("0.###", System.Globalization.CultureInfo.InvariantCulture) + unit, s.LongBar.LengthFromMm(4060));
            Equal((4062.5/factor).ToString("0.####", System.Globalization.CultureInfo.InvariantCulture), s.LongBar.DimensionFromMm(4062.5));
            Equal(406.0, Listofer.ParseLengthCm(s.LongBar.LengthFromMm(4060), unit));
            string section = unit=="mm"?"800×1000":unit=="cm"?"80*100":"0.8 x 1";
            var texts = new List<TextItem> {
                new TextItem { Raw="6Ø8@12", Height=20, Position=new Vec3(5,0,0) },
                new TextItem { Raw=section, Height=20, Position=new Vec3(5,20,0) }
            };
            foreach (double multiplier in new[]{0.25,0.5,2.0,4.0})
            {
                s.Label.TextMultiplier=multiplier;
                AutoLabeler.Stats st;
                var data=AutoLabeler.Build(texts,s,LabelMode.Stirrup,true,0,"TO",null,out st).Single().Data;
                Equal(358.0,Listofer.ParseLengthCm(data.Length,unit));
                Equal(20*multiplier,data.TextHeight);
                Equal("TO"+(920/factor).ToString("0.###",System.Globalization.CultureInfo.InvariantCulture)+","+(720/factor).ToString("0.###",System.Globalization.CultureInfo.InvariantCulture),data.Shape);
                Equal(true, data.InsertPoint.Y < 20);
            }
            AutoLabeler.Stats st2;
            var pin=AutoLabeler.Build(texts,s,LabelMode.Stirrup,true,0,"C",null,out st2,(a,b)=>Math.Max(a,b)).Single().Data;
            Equal(122.0,Listofer.ParseLengthCm(pin.Length,unit));
            var mixed=AutoLabeler.Build(texts,s,LabelMode.Stirrup,true,0,"L",null,out st2,(a,b)=>Math.Min(a,b)).Single().Data;
            Equal(96.0,Listofer.ParseLengthCm(mixed.Length,unit));
            s.ShapePresets = new List<ShapePreset>{new ShapePreset{ Code="TB", Kind="cross", NotationExample="S,200,100", DimensionMapping="wide,bend90", LengthSegments="wide,bend90,bend90" }};
            var custom=AutoLabeler.Build(texts,s,LabelMode.Stirrup,true,0,"TB",null,out st2).Single().Data;
            Equal(110.0,Listofer.ParseLengthCm(custom.Length,unit));
            Equal("S,"+(920/factor).ToString("0.###",System.Globalization.CultureInfo.InvariantCulture)+","+(90/factor).ToString("0.###",System.Globalization.CultureInfo.InvariantCulture),custom.Shape);
            double x,y;
            Equal(true,TextParser.TryParseSection(section,out x,out y,unit));
            Equal(800.0,x); Equal(1000.0,y);
            Equal(false,TextParser.TryParseSection("2x12Ø18",out x,out y,unit));
        }
        s.LongBar.Unit="mm"; s.LongBar.LengthUnit="cm";
        s.Pl.ScaleNumerator=1; s.Pl.ScaleDenominator=50;
        Equal("L=4000mm",s.LongBar.GeometryLength(80*s.Pl.MeasurementFactor));
        Equal("L=80mm",s.LongBar.GeometryLength(80));
        Equal(452.3,Listofer.ParseLengthCm(s.LongBar.LengthFromMm(4523),"mm"));
        var previous = new AmSettings { Version=10 };
        previous.Stirrup.CoverCm=40; previous.Stirrup.CoverUnit="mm";
        previous.NormalizePhase3();
        Equal(4.0,previous.Stirrup.CoverCm); Equal("cm",previous.Stirrup.CoverUnit);
        previous.NormalizePhase3(); Equal(4.0,previous.Stirrup.CoverCm);
        var pickCalls=0;
        var equalText=new List<TextItem>{
          new TextItem{Raw="۱۰Ø۸",Height=10,Position=new Vec3(0,0,0)},
          new TextItem{Raw="۸۰۰×۸۰۰",Height=10,Position=new Vec3(0,20,0)}
        };
        AutoLabeler.Stats equalStats;
        var equal=AutoLabeler.Build(equalText,s,LabelMode.Stirrup,true,0,"C",null,out equalStats,(a,b)=>{pickCalls++;return a;}).Single().Data;
        Equal(0,pickCalls);
        Equal(102.0,Listofer.ParseLengthCm(equal.Length,"mm"));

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
