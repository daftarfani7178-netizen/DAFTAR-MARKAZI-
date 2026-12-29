using System;
using System.Collections.Generic;
using System.Linq;
using System.Globalization;
using System.IO;
using System.Threading;
using AttributeMakerApp.Core;

namespace AttributeMakerApp.Ac
{
    public partial class Acad
    {
        const string RowApp = "DM_ATT_CROSS_V1";

        sealed class OwnedLabel
        {
            public object Block;
            public string ShapeCode, Handle, Value;
            public bool First;
            public double[] Bounds;
            public double[] Origin;
            public double[] At(double x, double y) => new[]{x,y,x+Bounds[2]-Bounds[0],y+Bounds[3]-Bounds[1]};
            public void Place(double[] rect)
            {
                ((dynamic)Block).InsertionPoint=new[]{Origin[0]+rect[0]-Bounds[0], Origin[1]+rect[1]-Bounds[1],Origin[2]};
            }
        }

        readonly Dictionary<string,List<OwnedLabel>> _managedRows =
            new Dictionary<string,List<OwnedLabel>>(StringComparer.OrdinalIgnoreCase);
        List<double[]> _nearCross;
        double[] _crossWindow, _zoneRange;

        // Get handles of ATT Maker's own blocks only. The .tmp contains handles, never user text.
        IEnumerable<string> ManagedHandles()
        {
            string temp = Path.Combine(Path.GetTempPath(),"dmrow-"+Guid.NewGuid().ToString("N")+".tmp");
            try
            {
                string command=@"((lambda (/ ss f i)
                  (setq f (open ""$file"" ""w""))
                  (if (setq ss (ssget ""_X"" '((0 . ""INSERT"") (410 . ""Model"") (-3 (""DM_ATT_CROSS_V1"")))))
                    (progn (setq i 0)
                      (repeat (sslength ss)
                        (write-line (cdr (assoc 5 (entget (ssname ss i)))) f)
                        (setq i (1+ i)))))
                  (write-line ""END"" f) (close f) (princ))) ";
                SendCommandCancellable(CompactLisp(command.Replace("$file",temp.Replace('\\','/').Replace("\"","\\\""))));
                var elapsed=System.Diagnostics.Stopwatch.StartNew();
                while (elapsed.ElapsedMilliseconds < 10000)
                {
                    if (StopLabelCreation()) { PressEsc(false); throw new OperationCanceledException(); }
                    if (File.Exists(temp))
                    {
                        try {
                            var lines=File.ReadAllLines(temp);
                            if (lines.Length>0 && lines[lines.Length-1]=="END")
                                return lines.Take(lines.Length-1).ToArray();
                        } catch(IOException){}
                    }
                    Thread.Sleep(35);
                }
                PressEsc(false);
                throw new TimeoutException("شناسه ردیف‌های قبلی خوانده نشد؛ برای پیشگیری از درج تکراری ادامه متوقف شد.");
            }
            finally { try{File.Delete(temp);}catch(IOException){} }
        }

        static OwnedLabel InspectOwned(object obj, string code, bool first, string value)
        {
            dynamic block=obj;
            double[] lo,hi;
            if (!GetBox((object)block,out lo,out hi) || hi[0]<=lo[0] || hi[1]<=lo[1])
                throw new InvalidOperationException("ابعاد برچسب ردیف تأیید نشد.");
            return new OwnedLabel { Block=obj,Handle=(string)block.Handle,ShapeCode=code,First=first,Value=value,
                Bounds=new[]{lo[0],lo[1],hi[0],hi[1]},Origin=(double[])block.InsertionPoint };
        }

        static string[] ReadRowFields(object entity)
        {
            object types=null,values=null;
            ((dynamic)entity).GetXData(RowApp,out types,out values);
            return (values as Array)?.Cast<object>().Select(Convert.ToString).ToArray();
        }

        public void PrepareCrossRows(List<LabelPlan> plans)
        {
            EndCrossRows();
            var keys = new HashSet<string>(plans.Select(p=>p.Data.CrossKey),StringComparer.OrdinalIgnoreCase);
            if (keys.Any(k=>string.IsNullOrEmpty(k)||k.StartsWith(":")))
                throw new InvalidOperationException("شناسه پایدار متن در نقشه خوانده نشد.");
            _zoneRange = new[]{plans.Min(p=>p.Data.AvoidMinX),plans.Min(p=>p.Data.AvoidMinY),
                plans.Max(p=>p.Data.AvoidMaxX),plans.Max(p=>p.Data.AvoidMaxY)};
            try { object app = Doc.RegisteredApplications.Item(RowApp); } catch { Doc.RegisteredApplications.Add(RowApp); }
            foreach (var handle in ManagedHandles())
            {
                if (StopLabelCreation()) throw new OperationCanceledException();
                object entity=Retry<object>(()=>(object)Doc.HandleToObject(handle),3);
                dynamic br=entity;
                var fields=Retry(()=>ReadRowFields(entity),3);
                if (fields==null || fields.Length!=6 || !keys.Contains(fields[1])) continue;
                var row=GetCrossRow(fields[1]);
                var saved=Retry(()=>InspectOwned(entity,fields[2],fields[3]=="1",fields[4]),3);
                if (!string.Equals(saved.Handle,fields[5],StringComparison.OrdinalIgnoreCase))
                {
                    // A manually copied reference inherits XData but is a different object.
                    continue;
                }
                // A manual edit to the saved quantities or dimensions invalidates auto-movement.
                var tags=new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
                Retry(()=>{
                    foreach(dynamic att in br.GetAttributes()) tags[(string)att.TagString]=(string)att.TextString;
                },3);
                var parts=saved.Value.Split('|');
                var names=new[]{"DES1",tags.ContainsKey("N1")?"N1":"N","N2","DES2","DES3"};
                if (parts.Length!=names.Length || names.Where((tag,i)=>tags.ContainsKey(tag) && tags[tag]!=parts[i]).Any())
                    throw new InvalidOperationException("اطلاعات ردیف قبلی دستی تغییر کرده است. متن و برچسب قبلی را کنترل کنید.");
                row.Add(saved);
            }
        }

        public void EndCrossRows()
        {
            _managedRows.Clear();
            _nearCross=null; _crossWindow=null; _zoneRange=null;
        }

        List<OwnedLabel> GetCrossRow(string key)
        {
            List<OwnedLabel> row;
            if (!_managedRows.TryGetValue(key,out row)) _managedRows[key]=row=new List<OwnedLabel>();
            return row;
        }

        static string Description(LabelData data)
        {
            string count;
            if(data.Extra==null||!data.Extra.TryGetValue("N2",out count))count="";
            return string.Join("|",data.Diameter,data.Count,count,data.Length,data.Shape);
        }

        public bool SameCrossLabel(LabelData data)
        {
            var matches=GetCrossRow(data.CrossKey).Where(x=>string.Equals(x.ShapeCode,data.CrossCode,StringComparison.OrdinalIgnoreCase)).ToList();
            if (matches.Count==0) return false;
            if (matches.Count!=1 || matches[0].Value!=Description(data))
                throw new InvalidOperationException("این شکل قبلاً با تعداد یا ابعاد متفاوت ثبت شده یا چند نمونه دارد. برچسب‌های ردیف را بررسی کنید.");
            return true;
        }

        List<double[]> LocalObstacles(LabelData d,double[] scope,string exclude)
        {
            if (string.IsNullOrEmpty(d.CrossKey)) return ObstacleBoxesCore(true,scope,exclude);
            if (_nearCross==null || scope[0]<_crossWindow[0] || scope[1]<_crossWindow[1] ||
                scope[2]>_crossWindow[2] || scope[3]>_crossWindow[3])
            {
                double dx=(scope[2]-scope[0])*.65,dy=(scope[3]-scope[1])*.65;
                _crossWindow=new[]{scope[0]-dx,scope[1]-dy,scope[2]+dx,scope[3]+dy};
                // The spatial query scans ModelSpace once. Include adjacent selected zones up front.
                if (_zoneRange!=null)
                {
                    var source=new[]{d.AvoidMinX,d.AvoidMinY,d.AvoidMaxX,d.AvoidMaxY};
                    for(int i=0;i<4;i++)
                    {
                        double pad=i%2==0?dx:dy;
                        double delta=_zoneRange[i]-source[i];
                        double extra=i<2?Math.Min(0,delta):Math.Max(0,delta);
                        _crossWindow[i]+=Math.Max(-4*pad,Math.Min(4*pad,extra));
                    }
                }
                _nearCross=null;
                _nearCross=ObstacleBoxesCore(true,_crossWindow,exclude);
            }
            return _nearCross;
        }

        void FinishCross(object entity, LabelData d, double[] box)
        {
            if (string.IsNullOrEmpty(d.CrossKey))return;
            dynamic br=entity;
            var entry=InspectOwned(entity,d.CrossCode,d.CrossFirst,Description(d));
            br.SetXData(new short[]{1001,1000,1000,1000,1000,1000},
                new object[]{RowApp,d.CrossKey,d.CrossCode,d.CrossFirst?"1":"0",entry.Value,entry.Handle});
            if (d.CrossCommit!=null) d.CrossCommit();
            d.CrossCommit=null;
            entry.Bounds=box;
            GetCrossRow(d.CrossKey).Add(entry);
            d.CrossRollback=null;
        }

        // A row can include existing blocks only when the source handle and callout
        // ordinal agree and their current geometry still describes a local, horizontal row.
        bool PlaceCrossRow(object block, LabelData d, double[] min, double[] max, double[] origin, out double[] ip, out double[] result)
        {
            ip=origin;result=null;
            var row=GetCrossRow(d.CrossKey);
            if (row.Count==0)return false;
            double width=max[0]-min[0],height=max[1]-min[1];
            double gap=Math.Max(1e-6,d.TextHeight*Math.Max(.12,d.PlacementGapFactor));
            var current=new OwnedLabel { Block=block,ShapeCode=d.CrossCode,First=d.CrossFirst,
                Bounds=new[]{min[0],min[1],max[0],max[1]},Origin=origin,Handle=(string)((dynamic)block).Handle };
            var ordered=row.Concat(new[]{current}).OrderBy(x=>x.First?0:1)
                .ThenBy(x=>x.ShapeCode,StringComparer.OrdinalIgnoreCase).ToList();
            double total=ordered.Sum(x=>x.Bounds[2]-x.Bounds[0])+gap*(ordered.Count-1);
            double left=row.Min(x=>x.Bounds[0]),baseY=row[0].Bounds[1];
            double tallest=ordered.Max(x=>x.Bounds[3]-x.Bounds[1]);
            double reach=2*Math.Max(width,tallest)+gap*16;
            if(row.Any(t=>Math.Abs(t.Bounds[1]-baseY)>gap*.22 ||
                GapDistance(t.Bounds,d)>reach+total ||
                Math.Abs(((double[])((dynamic)t.Block).InsertionPoint)[2]-origin[2])>1e-6))
            {
                d.CrossWarning="ردیف قبلی جابه‌جا شده یا هم‌تراز نیست. عضو جدید جداگانه جانمایی شد.";
                return false;
            }
            double slide=Math.Max(gap*2,width*1.12);
            var search=new[]{left-slide-gap,baseY-gap,left+total+slide+gap,baseY+tallest+gap};
            var blocked=new List<double[]>(LocalObstacles(d,search,current.Handle));
            blocked.AddRange(_placed);
            foreach(var prior in row)
            {
                // One matching INSERT obstacle. Co-located third party entities stay obstacles.
                int item=blocked.FindIndex(b=>SameRect(b,prior.Bounds,gap*.003));
                if (item>=0) blocked.RemoveAt(item);
                int own=blocked.FindLastIndex(b=>ReferenceEquals(b,prior.Bounds));
                if (own>=0) blocked.RemoveAt(own);
            }
            if(d.Obstacles!=null)blocked.AddRange(d.Obstacles);
            blocked.Add(new[]{d.AvoidMinX,d.AvoidMinY,d.AvoidMaxX,d.AvoidMaxY});
            for (int step=0;step<=24;step++)
            {
                double dx=step==0?0:((step+1)/2)*(step%2==1?-1:1)*slide/12;
                var next=new Dictionary<OwnedLabel,double[]>();
                double x=left+dx;
                bool fits=true;
                foreach (var entry in ordered)
                {
                    var rect=entry.At(x,baseY);
                    if (blocked.Any(b=>Overlaps(rect,b,gap*.12))) { fits=false;break; }
                    next[entry]=rect;
                    x=rect[2]+gap;
                }
                if (!fits) continue;
                var shifted=new List<OwnedLabel>();
                try
                {
                    foreach (var entry in row)
                    {
                        if (SameRect(entry.Bounds,next[entry],gap*.002)) continue;
                        if (StopLabelCreation())throw new OperationCanceledException();
                        shifted.Add(entry);
                        entry.Place(next[entry]);
                    }
                    current.Place(next[current]);
                    foreach (var e in shifted.Concat(new[]{current}))
                    {
                        var actual=InspectOwned(e.Block,e.ShapeCode,e.First,e.Value);
                        if(!SameRect(actual.Bounds,next[e],gap*.006))
                            throw new InvalidOperationException("تطبیق محل نهایی ردیف ناموفق بود.");
                    }
                }
                catch(Exception e)
                {
                    RestoreRow(shifted);
                    if (e is OperationCanceledException) throw;
                    d.CrossWarning="جابه‌جایی قبلی مطمئن نبود. برچسب جداگانه جانمایی شد.";
                    return false;
                }
                d.CrossRollback=()=>RestoreRow(shifted);
                d.CrossCommit=()=>{
                    foreach (var p in shifted)
                    {
                        _placed.Remove(p.Bounds);
                        p.Origin=new[]{p.Origin[0]+next[p][0]-p.Bounds[0],p.Origin[1]+next[p][1]-p.Bounds[1],p.Origin[2]};
                        p.Bounds=next[p];
                        _placed.Add(p.Bounds);
                    }
                    if (shifted.Count>0) _nearCross=null;
                };
                result=next[current];
                ip=(double[])((dynamic)block).InsertionPoint;
                _placed.Add(result);
                return true;
            }
            d.CrossWarning="در ردیف قبلی فضای آزاد کافی نبود. برچسب در نزدیک‌ترین محل مجاز قرار گرفت.";
            return false;
        }

        static bool SameRect(double[] a,double[] b,double epsilon)
        {
            return a.Length==4 && b.Length==4 && Enumerable.Range(0,4).All(i=>Math.Abs(a[i]-b[i])<=epsilon);
        }

        void RestoreRow(List<OwnedLabel> changed)
        {
            bool failed=false;
            foreach(var entry in changed)
            {
                try
                {
                    var fresh=InspectOwned(entry.Block,entry.ShapeCode,entry.First,entry.Value);
                    if(!SameRect(entry.Bounds,fresh.Bounds,1e-8))
                        ((dynamic)entry.Block).InsertionPoint=entry.Origin;
                }
                catch(Exception error){ failed=true; Log.Write(error.Message); }
            }
            if (failed)
            {
                UnsafePartialLabel=true;
                throw new InvalidOperationException("بازگشت ردیف تأیید نشد. پیش از ادامه Undo را بررسی کنید.");
            }
        }
    }
}
