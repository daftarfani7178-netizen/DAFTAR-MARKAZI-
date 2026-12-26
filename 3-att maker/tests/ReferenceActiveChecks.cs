using System;
using System.Collections.Generic;
using System.Linq;
using System.IO;
using System.Collections;
using System.Web.Script.Serialization;
using AttributeMakerApp.Ac;
using AttributeMakerApp.Core;

class ReferenceActiveChecks
{
    static void Main()
    {
        var cases = new[] {
            new { Code="AB", Values=new[]{900d,300d,200d,1400d}, Length=2800d },
            new { Code="BN", Values=new[]{300d,100d}, Length=400d },
            new { Code="GK", Values=new[]{1100d,950d,2250d,250d}, Length=4800d },
            new { Code="S", Values=new[]{200d,150d}, Length=500d },
            new { Code="V", Values=new[]{400d,100d}, Length=500d },
            new { Code="W", Values=new[]{1000d,500d,250d}, Length=2500d },
        };
        foreach (var c in cases)
        {
            foreach (var kind in new[]{"long", "cross"})
            {
                var settings = new AmSettings(); settings.LongBar.Unit = "mm";
                var texts = new List<TextItem> { new TextItem {
                    Raw=kind=="long" ? "4Ø12 L=1000mm" : "4Ø12@150 L=1000mm",
                    Height=20, Position=new Vec3(0,0,0) } };
                AutoLabeler.Stats stats;
                var mode=kind=="long" ? LabelMode.Longitudinal : LabelMode.Stirrup;
                Func<string,double> read = name => {
                    if (!name.StartsWith("L")) throw new Exception("Reference dimension tag missing: "+name);
                    return c.Values[int.Parse(name.Substring(1))-1];
                };
                var rows=AutoLabeler.Build(texts,settings,mode,true,0,kind=="cross"?c.Code:null,
                    null,out stats,null,kind=="long"?c.Code:null,read);
                if(rows.Count!=1) throw new Exception(c.Code+" / "+kind+" did not create a label");
                var row=rows.Single().Data;
                var shape=c.Code+","+string.Join(",",c.Values.Select(v=>v.ToString(System.Globalization.CultureInfo.InvariantCulture)));
                if(row.Shape!=shape || Math.Abs(Listofer.ParseLengthCm(row.Length,"mm")-c.Length/10)>1e-8)
                    throw new Exception(c.Code+" / "+kind+" unexpected "+row.Shape+" "+row.Length);
            }
        }
        var s=new AmSettings(); s.LongBar.Unit="mm";
        var items=new List<TextItem>{new TextItem{Raw="4Ø12 L=1000mm",Height=20,Position=new Vec3(0,0,0)}};
        AutoLabeler.Stats st;
        var different=AutoLabeler.Build(items,s,LabelMode.Longitudinal,true,0,null,null,out st,null,"W",
            key=>new Dictionary<string,double>{{"L1",1100},{"L2",310},{"L3",170}}[key]).Single().Data;
        if(different.Shape!="W,1100,310,170" || Math.Abs(Listofer.ParseLengthCm(different.Length,"mm")-206)>1e-8)
            throw new Exception("W distinct input mismatch");
        s.ShapePresets.Add(new ShapePreset { Code="W", Kind="long", NotationExample="W,99", DimensionMapping="d1", LengthSegments="d1" });
        var custom=AutoLabeler.Build(items,s,LabelMode.Longitudinal,true,0,null,null,out st,null,"W",key=>10).Single().Data;
        if(custom.Shape!="W,10" || Math.Abs(Listofer.ParseLengthCm(custom.Length,"mm")-1)>1e-8)
            throw new Exception("Custom shape was overridden by reference library");
        var catalog=new JavaScriptSerializer().Deserialize<Dictionary<string,object>>(File.ReadAllText("reference-shapes.json"));
        var entries=((ArrayList)catalog["shapes"]).Cast<Dictionary<string,object>>().ToList();
        var builtins=new HashSet<string>(new[]{"C","L","TI","TL","TU"});
        int n=0;
        foreach(var item in entries.Where(x=>x.ContainsKey("suggestedDefinition") && !builtins.Contains((string)x["code"])))
        {
            string code=(string)item["code"];
            var dimensions=new Dictionary<string,double>();
            foreach(Dictionary<string,object> dim in (ArrayList)item["referenceDimensions"])
                dimensions[(string)dim["tag"]]=double.Parse((string)dim["value"],System.Globalization.CultureInfo.InvariantCulture);
            foreach(var kind in new[]{"long","cross"})
            {
                var cfg=new AmSettings(); cfg.LongBar.Unit="mm";
                var input=new List<TextItem>{new TextItem{Raw=kind=="long" ? "4Ø12 L=1000mm" : "4Ø12@150 L=1000mm",Height=20,Position=new Vec3(0,0,0)}};
                AutoLabeler.Stats stats;
                var row=AutoLabeler.Build(input,cfg,kind=="long" ? LabelMode.Longitudinal : LabelMode.Stirrup,
                    true,0,kind=="cross"?code:null,null,out stats,null,kind=="long"?code:null,
                    key=>dimensions[key]).Single().Data;
                if(row.Shape!=(string)item["notation"] || Math.Abs(Listofer.ParseLengthCm(row.Length,"mm")-Listofer.ParseLengthCm((string)item["length"],"mm"))>1e-8)
                    throw new Exception(code+" / "+kind+" sample mismatch: "+row.Shape+" "+row.Length);
            }
            n++;
        }
        if(n!=31) throw new Exception("Reference count mismatch: "+n);
        Console.WriteLine("PASS 31 reference shapes in both modes, independent W and custom-shape priority");
    }
}
