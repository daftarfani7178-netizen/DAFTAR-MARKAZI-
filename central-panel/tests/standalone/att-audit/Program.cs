using System;
using System.Collections.Generic;
using AttributeMakerApp.Core;
class Program {
 static TextItem T(string raw,double x,string layer="0"){return new TextItem{Raw=raw,Position=new Vec3(x,0,0),Height=1,Layer=layer};}
 static void Check(bool ok,string msg){if(!ok)throw new Exception(msg);}
 static void Main(){
  var a=T("4T22 L=5m",0);var b=T("5T22 L=5m",10);var note=T("N=12",1);
  var callouts=new List<BarCallout>{new BarCallout{Source=a},new BarCallout{Source=b}};
  var owners=AutoLabeler.CountOwners(new List<TextItem>{a,b,note},callouts);
  Check(owners[a]==12&&!owners.ContainsKey(b),"N belongs to one callout");
  owners=AutoLabeler.CountOwners(new List<TextItem>{a,b,T("N=12",5)},callouts);
  Check(owners[a]==0&&owners[b]==0,"equidistant N rejected");
  owners=AutoLabeler.CountOwners(new List<TextItem>{a,b,T("N=12",1,"other")},callouts);
  Check(owners.Count==0,"unrelated layer");
  owners=AutoLabeler.CountOwners(new List<TextItem>{a,b,note,T("N=13",2)},callouts);
  Check(owners[a]==0,"conflicting notes");
  AutoLabeler.AttachBlockObstacles(new List<LabelPlan>(),()=>{throw new Exception("unnecessary scan");});
  Check(Math.Abs(Listofer.ParseNumber("۱٬۲۰۰")-1200)<1e-9,"Persian grouping");
  Console.WriteLine("ATT_AUDIT_PASS");
 }
}
