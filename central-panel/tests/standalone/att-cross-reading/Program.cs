using System;
using System.Collections.Generic;
using System.Linq;
using AttributeMakerApp.Core;

public class TestBlock
{
    public double[] InsertionPoint {get;set;} = new double[3];
    public double Scale=1;
    public void ScaleEntity(double[] point,double ratio) {Scale*=ratio;}
    public void GetBoundingBox(out object a,out object b) {
        a=InsertionPoint;
        b=new[]{InsertionPoint[0]+6*Scale,InsertionPoint[1]+3*Scale,0};
    }
}

class Program
{
    static TextItem Note(string text,double x=0,double y=0) => new TextItem {
        Raw=text, Height=1, Position=new Vec3(x,y,0), Layer="REBAR"
    };

    static void Check(bool result, string detail)
    {
        if(!result) throw new InvalidOperationException(detail);
    }

    static void Main(string[] args)
    {
        var settings=new AmSettings();
        List<CrossZone> Read(params TextItem[] texts) =>
            CrossReading.Resolve(texts.ToList(),settings,true,"mm");

        if(args.Contains("aligned-notes"))
        {
            TextItem Aligned(string raw,double y,double start,double left,double right)
            {
                var item=Note(raw,start,y);
                item.Height=.18;item.MinX=left;item.MaxX=right;item.MinY=y;item.MaxY=y+.18;
                return item;
            }
            var first=Aligned("#12@100",138.162,20.355,20.381,21.615);
            var qty=Aligned(" n=15",138.162,21.992,22.206,22.875);
            var second=Aligned("#12@75",141.281,20.355,20.381,21.443);
            var qty2=Aligned(" n=9",141.281,21.821,22.035,22.523);
            var pair=Read(first,qty,second,qty2);
            Check(pair.Count==2 && pair.All(z=>z.TypeCount==null) && pair[0].Quantity==15 && pair[1].Quantity==9,"N2 only");
            var title=Note("n=22",20.93,13.86);title.Layer="TITLE";
            Check(Read(first,qty,second,qty2,title).All(z=>z.TypeCount==22),"separate title N1");
            Check(!Read(first,Aligned(" n=15",138.162,25,25.2,26)).Single().Explicit,"remote count");
            Console.WriteLine("aligned count OK");
            return;
        }
        if(args.Contains("spacing-units"))
        {
            settings.LongBar.Unit="cm";
            var items=new List<TextItem>{Note("#12@100 L=4000mm")};
            AutoLabeler.Stats stats;
            var plan=AutoLabeler.Build(items,settings,LabelMode.Longitudinal,true,0,null,null,out stats,
                lengthInputUnit:"mm",resolveSpacing:b=>settings.SpacingCount(630,decimal.Parse(b.SpacingRaw))).Single();
            Check(plan.Data.Diameter.EndsWith("@10") && plan.Data.Count=="7","unit conversion");
            try {
                AutoLabeler.Build(items,settings,LabelMode.Longitudinal,true,0,null,null,out stats,cancelled:()=>true);
                throw new Exception("parse cancellation ignored");
            } catch(OperationCanceledException) {}
            Console.WriteLine("units and parse cancellation OK");
            return;
        }
        if(args.Contains("strip"))
        {
            var acad=new AttributeMakerApp.Ac.Acad();
            var block=new TestBlock();
            var data=new AttributeMakerApp.Ac.LabelData {TextHeight=1,Placement="right",AvoidMinX=-1,AvoidMinY=-1,AvoidMaxX=1,AvoidMaxY=1,
                Obstacles=new List<double[]> {new[]{1d,-100,14,100},new[]{19.9,-100,100,100}}};
            var place=acad.GetType().GetMethod("PlaceInserted",System.Reflection.BindingFlags.NonPublic|System.Reflection.BindingFlags.Instance);
            var box=(double[])place.Invoke(acad,new object[]{block,data,1d,null});
            Check(Math.Abs(block.Scale-.8)<.0001 && box[0]>14 && box[2]<19.9,"shrink should keep search radius");
            Console.WriteLine("dense strip OK");
            return;
        }
        if(args.Contains("placement"))
        {
            var acad=new AttributeMakerApp.Ac.Acad();
            var block=new TestBlock();
            var data=new AttributeMakerApp.Ac.LabelData {TextHeight=1,AvoidMinX=-1,AvoidMinY=-1,AvoidMaxX=1,AvoidMaxY=1,
                Obstacles=new List<double[]> {new[]{-100d,-100,-3,100},new[]{3d,-100,100,100},new[]{-100d,3,100,100},new[]{-100d,-100,100,-3}}};
            var place=acad.GetType().GetMethod("PlaceInserted",System.Reflection.BindingFlags.NonPublic|System.Reflection.BindingFlags.Instance);
            var box=(double[])place.Invoke(acad,new object[]{block,data,1d,null});
            Check(block.Scale>0 && block.Scale<1 && box[0]>-3 && box[1]>-3 && box[2]<3 && box[3]<3,"shrink");
            acad.CancelRequested=true;
            try {place.Invoke(acad,new object[]{new TestBlock(),data,1d,null});throw new Exception("cancel ignored");}
            catch(System.Reflection.TargetInvocationException ex) when(ex.InnerException is OperationCanceledException) {}
            Console.WriteLine("placement and stop OK");
            return;
        }
        if(args.Contains("spacing"))
        {
            Check(settings.SpacingCount(630,100)==7 && settings.SpacingCount(680,100)==8 && settings.SpacingCount(650,100)==8,"nearest");
            settings.SpacingAddOne=false;
            settings.SpacingRounding="up";
            Check(settings.SpacingCount(630,100)==7,"ceil");
            settings.SpacingRounding="down";
            Check(settings.SpacingCount(680,100)==6,"floor");
            settings.ActiveSection="shearwall";
            int prompts=0;
            string Count(string text) {
                AutoLabeler.Stats stats;
                return AutoLabeler.Build(new List<TextItem>{Note(text)},settings,LabelMode.Longitudinal,true,0,null,null,out stats,
                    lengthInputUnit:"mm",resolveSpacing:b=>{prompts++;return 8;}).Single().Data.Count;
            }
            Check(Count("#12@100 L=4000mm")=="8","missing");
            Check(Count("1T12@100 L=4000mm")=="1","explicit one");
            Check(Count("#12@100 L=4000mm n=4")=="4","inline");
            settings.SpacingTargets["shearwall_long"]=false;
            Check(Count("#12@100 L=4000mm")=="1" && prompts==1 && settings.UsesSpacing("cross"),"scope");
            Check(Read(Note("1T12@100")).Single().Explicit && !Read(Note("#12@100")).Single().Explicit,"cross");
            Console.WriteLine("spacing OK");
            return;
        }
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
