using System;
using System.Collections.Generic;
using System.Linq;
using AttributeMakerApp.Core;

class Program
{
    static TextItem Note(string text,double x=0,double y=0) => new TextItem {
        Raw=text, Height=1, Position=new Vec3(x,y,0), Layer="REBAR"
    };

    static void Check(bool result, string detail)
    {
        if(!result) throw new InvalidOperationException(detail);
    }

    static void Main()
    {
        var settings=new AmSettings();
        List<CrossZone> Read(params TextItem[] texts) =>
            CrossReading.Resolve(texts.ToList(),settings,true,"mm");

        var a=Note("#12@100 n=4");
        a.Handle="A";
        var b=Note("#12@150 n=6",0,-8);
        b.Handle="B";
        var member=Note("n=۱۰",0,-14);
        var zones=Read(member,b,a,a);
        Check(zones.Count==2 && zones.All(z=>z.TypeCount==10),"shared member and duplicate selection");
        foreach(var z in zones)
        {
            int quantity=z.Source==a?4:6;
            foreach(string code in new[]{"TO","C","L"})
            {
                AutoLabeler.Stats stats;
                var plans=AutoLabeler.Build(new List<TextItem>{z.Source},settings,LabelMode.Stirrup,true,0,code,
                    null,out stats,(x,y)=>x,readSection:bar=>Tuple.Create(600d,500d),sectionInputUnit:"mm",
                    spacingInputUnit:"mm",columnTypeCount:z.TypeCount,crossZone:z);
                var d=plans.Single().Data;
                Check(d.Count=="10" && d.Extra["N2"]==quantity.ToString() && d.Shape.StartsWith(code),
                      z.Location+" "+code);
            }
        }
        Check(Read(a).Single().TypeCount==null,"missing N1");
        Check(Read(a, Note("n=10",0,-1.55)).Single().TypeCount==10,"explicit N2 with selected member");
        var separate=Read(Note("#12@100"),Note("n=4",4.7),member).Single();
        Check(separate.TypeCount==10 && separate.Quantity==4,"adjacent text");
        var ambiguous=Read(Note("#12@100"),Note("n=4",0,-1.8)).Single();
        Check(ambiguous.Quantity==null && ambiguous.TypeCount==null,"ambiguous near note");
        Check(Read(Note("#12@100 n=0"),member).Single().Quantity==null,"zero");
        Check(Read(Note("#12@100 n=3.5"),member).Single().Quantity==null,"fraction");
        Check(Read(a,member,Note("n=11",0,-14)).Single().TypeCount==null,"conflicting type notes");
        Check(CrossReading.Positive("۴۲")==42 && CrossReading.Positive("-1")==null &&
              CrossReading.Positive("1.2")==null && CrossReading.Positive("0")==null &&
              CrossReading.Positive("2147483648")==null,"manual count");
        var rich=Read(Note(@"#12@100 n=4\Pn=10")).Single();
        Check(rich.TypeCount==10 && rich.Quantity==4,"standalone MTEXT paragraph");
        var multi=Read(Note(@"#12@100 n=4\P#12@150 n=6\Pn=10"));
        Check(multi.Count==2 && multi.All(z=>z.TypeCount==10) &&
              multi[0].Quantity==4 && multi[1].Quantity==6,"multi-zone MTEXT");
        Console.WriteLine("Count ownership and six transverse plans OK");
    }
}
