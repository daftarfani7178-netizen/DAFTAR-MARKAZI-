using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text.RegularExpressions;

namespace AttributeMakerApp.Core
{
    // One zone is one spacing callout. All shapes in this zone share its source,
    // input counts and section. Never infer an end count from an adjacent member.
    public sealed class CrossZone
    {
        public TextItem Source;
        public int Ordinal;
        public BarCallout Reading;
        public bool Explicit;
        public int? Quantity;
        public int? TypeCount;
        public string Preview;
        public string HandleKey;
        public string Problem;
        public readonly List<TextItem> Nearby = new List<TextItem>();
        public string Location => string.Format(CultureInfo.InvariantCulture, "{0} @ ({1:0.###}, {2:0.###})",
            Preview, Source.X, Source.Y);
    }

    public static class CrossReading
    {
        static readonly Regex Count = new Regex(@"(?<![a-z])n\s*[:=]\s*(?<value>[0-9]+)(?![0-9]|[.,٫٬][0-9])", RegexOptions.IgnoreCase);
        static string Clean(string text) => TextParser.NormalizeDigits(TextParser.Clean(text ?? "")).Trim();

        public static int? Positive(string text)
        {
            int value;
            var digits = TextParser.NormalizeDigits(text ?? "").Trim();
            return Regex.IsMatch(digits, @"^[0-9]+$") && int.TryParse(digits, out value) && value > 0 ? (int?)value : null;
        }

        public static int? Standalone(string text)
        {
            string s = Clean(text);
            var m = Count.Match(s);
            return m.Success && m.Index == 0 && m.Length == s.Length ? Positive(m.Groups["value"].Value) : null;
        }

        static bool SameContent(TextItem a, TextItem b)
        {
            return string.Equals(a.BlockName, b.BlockName, StringComparison.OrdinalIgnoreCase) &&
                   string.Equals(a.Layer, b.Layer, StringComparison.OrdinalIgnoreCase);
        }

        public static List<CrossZone> Resolve(List<TextItem> selection, AmSettings settings, bool useType, string sectionUnit)
        {
            var result = new List<CrossZone>();
            var free = new List<TextItem>();
            var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            var context = new List<TextItem>();
            foreach (var text in selection)
            {
                if (text == null || string.IsNullOrWhiteSpace(text.Raw)) continue;
                if (!string.IsNullOrWhiteSpace(text.Handle) && !seen.Add(text.Handle)) continue;
                text.EnsureBox();
                var groups = TextParser.ParseAll(text.Raw, settings.LongBar);
                var raw = Clean(text.Raw);
                var tokens = Count.Matches(raw);
                if (groups.Count == 0)
                {
                    if (Regex.IsMatch(raw, @"^n\s*[:=]", RegexOptions.IgnoreCase)) free.Add(text);
                    else context.Add(text);
                    continue;
                }
                // A separate MTEXT paragraph can describe the member. Never lend its
                // n= token to a spacing callout in another paragraph.
                var paragraphs=raw.Split('\n').Select(v=>v.Trim()).Where(v=>v.Length>0).ToList();
                var separate=paragraphs.Where(line=>Standalone(line).HasValue).ToList();
                var calloutText=string.Join("\n",paragraphs.Where(line=>!Standalone(line).HasValue));
                if (separate.Count>0)
                {
                    tokens=Count.Matches(calloutText);
                    foreach(var line in separate)
                        free.Add(new TextItem {Raw=line, Height=text.Height, Layer=text.Layer,
                            BlockName=text.BlockName,Position=new Vec3(text.X,text.Y-paragraphs.IndexOf(line)*text.Height*1.5,0)});
                }
                int index = 0;
                foreach (var bar in groups)
                {
                    int number = index++;
                    bar.Source=text;
                    double a,b;
                    if (!bar.HasSpacing && bar.Legs == 0 && bar.Suffix != "Ties" &&
                        (bar.HasLength || !AutoLabeler.FindSection(selection, text, out a, out b, sectionUnit))) continue;
                    var zone = new CrossZone { Reading=bar, Explicit=bar.ExplicitCount || bar.Count>1, Source=text, Ordinal=number, Quantity=bar.Count,
                        HandleKey=text.Handle+":"+number, Preview=(bar.Raw??text.Raw).Trim() };
                    if (zone.Preview.Length>65) zone.Preview=zone.Preview.Substring(0,65);
                    var local = Count.Matches(Clean(bar.Raw));
                    // TEXT and MTEXT with just one callout also own their format-wrapped count.
                    if (groups.Count==1) local=tokens;
                    if (local.Count==1)
                    {
                        zone.Quantity=Positive(local[0].Groups["value"].Value);
                        zone.Explicit=true;
                    }
                    if (local.Count>1 || (groups.Count>1 && tokens.Count>0 && local.Count==0) ||
                        (local.Count==0 && Regex.IsMatch(calloutText, @"(?i)n\s*[:=]")))
                        zone.Quantity=null;
                    if (bar.Count>1 && local.Count==1 && zone.Quantity!=bar.Count) zone.Quantity=null;
                    if (!zone.Quantity.HasValue) zone.Problem="تعداد متن عرضی نامعتبر یا چندمعناست";
                    result.Add(zone);
                }
            }
            if (result.Count==0) return result;
            var typeNotes = new List<TextItem>();
            foreach (var note in free.OrderBy(n=>result.Min(z=>Gap(n,z.Source))))
            {
                var value=Standalone(note.Raw);
                if (!value.HasValue) { typeNotes.Add(note); continue; }
                var near = result.Where(z=>SameContent(note,z.Source)).Select(z=>new {
                    Zone=z, Distance=NoteGap(note,z.Source) }).OrderBy(x=>x.Distance).ToList();
                if (near.Count==0 || near[0].Distance>3.0)
                {
                    typeNotes.Add(note);
                    continue;
                }
                var closest=near[0].Distance;
                var owners=near.Where(x=>x.Distance<=closest+.45).ToList();
                bool nearSection=context.Any(x=>{
                    double a,b;
                    return TextParser.TryParseSection(x.Raw,out a,out b,sectionUnit) && Gap(x,note)<=closest+.4;
                });
                if (nearSection) { typeNotes.Add(note); continue; }
                if (owners.Count!=1)
                {
                    foreach (var match in owners)
                        if (!HasCount(match.Zone)) MarkUnclear(match.Zone);
                    typeNotes.Add(note);
                    continue;
                }
                var z1=owners[0].Zone;
                if (HasCount(z1))
                {
                    // An inline count already owns N2. The only separate count is the member note.
                    typeNotes.Add(note);
                    continue;
                }
                double ht=Math.Max(.000001, Math.Max(note.Height,z1.Source.Height));
                bool attached=Math.Abs(note.Y-z1.Source.Y)<=ht*.4 && (closest<=1.5 ||
                    (HasLeadingSpace(note) && closest<=3 && note.X>=z1.Source.MaxX));
                if (!useType || attached || (free.Count>1 && free.All(other=>other==note || Gap(other,z1.Source)>closest+.45)))
                {
                    z1.Quantity=value;
                    z1.Nearby.Add(note);
                    z1.Explicit=true;
                }
                else
                {
                    MarkUnclear(z1);
                    typeNotes.Add(note);
                }
            }
            int? shared = typeNotes.Count==1 ? Standalone(typeNotes[0].Raw) : null;
            foreach (var z in result)
            {
                if (useType && (string.IsNullOrEmpty(z.Problem) || free.Count==1 && z.Explicit))
                {
                    if (shared.HasValue && (free.Count>1 || z.Explicit || Gap(typeNotes[0],z.Source)>3))
                        z.TypeCount=shared;
                    else if (typeNotes.Count>1)
                    {
                        var nearby=typeNotes.Where(n=>SameContent(n,z.Source)).OrderBy(n=>Gap(n,z.Source)).ToList();
                        if (nearby.Count>0 && Gap(nearby[0],z.Source)<=24 &&
                            (nearby.Count==1 || Gap(nearby[1],z.Source)-Gap(nearby[0],z.Source)>3))
                            z.TypeCount=Standalone(nearby[0].Raw);
                    }
                }
                z.Nearby.AddRange(context);
            }
            return result;
        }

        static void MarkUnclear(CrossZone zone)
        {
            zone.Quantity=null;
            zone.Problem="تعداد جدا میان متن میلگرد و تیپ عضو مبهم است";
        }

        static bool HasCount(CrossZone z) => z.Explicit || !z.Quantity.HasValue;

        static bool HasLeadingSpace(TextItem note) => !string.IsNullOrEmpty(note.Raw) && char.IsWhiteSpace(note.Raw[0]);

        // AutoCAD omits leading blanks from the ink box of an aligned " n=..." note.
        // Only include the insertion point for a nearby right-hand note on the same baseline.
        static double NoteGap(TextItem note,TextItem source)
        {
            double gap=Gap(note,source);
            double h=Math.Max(.000001,Math.Max(note.Height,source.Height));
            if (HasLeadingSpace(note) && Math.Abs(note.Y-source.Y)<=h*.4 &&
                note.X>=source.MaxX && note.X<=note.MinX && note.MinX-note.X<=2*h)
                return Math.Min(gap,(note.X-source.MaxX)/h);
            return gap;
        }

        static double Gap(TextItem a,TextItem b)
        {
            double dx=Math.Max(0,Math.Max(a.MinX-b.MaxX,b.MinX-a.MaxX));
            double dy=Math.Max(0,Math.Max(a.MinY-b.MaxY,b.MinY-a.MaxY));
            return Math.Sqrt(dx*dx+dy*dy)/Math.Max(.000001,Math.Max(a.Height,b.Height));
        }
    }
}
