using System;
using System.Collections.Generic;
using System.Globalization;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

internal static class ExactCadReader
{
    private static readonly CultureInfo Invariant = CultureInfo.InvariantCulture;
    private static readonly JavaScriptSerializer Json = new JavaScriptSerializer();

    [DllImport("user32.dll")]
    private static extern bool SetForegroundWindow(IntPtr window);

    [DllImport("user32.dll")]
    private static extern bool IsIconic(IntPtr window);

    [DllImport("user32.dll")]
    private static extern bool ShowWindowAsync(IntPtr window, int command);

    [STAThread]
    private static int Main(string[] args)
    {
        Console.OutputEncoding = new UTF8Encoding(false);
        if (args.Length < 2 || args.Length > 3 || !Regex.IsMatch(args[0], "^[0-9a-f]{32}$")) return 2;
        var operation = args[1];
        var interactive = operation == "length-pick" || operation == "table-pick";
        var verify = operation == "length-verify";
        if (!interactive && !verify && operation != "area" && operation != "length" && operation != "status" && operation != "attributes") return 2;
        var mode = operation == "table-pick" ? "table" : interactive || verify ? "length" : operation;
        var openings = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        string[] previousHandles = null;
        string previousDocument = null;
        if (verify)
        {
            if (args.Length != 3 || args[2].Length > 16960) return 2;
            var scope = args[2].Split(':');
            if (scope.Length != 2 || !Regex.IsMatch(scope[0], "^[0-9A-F]{64}$")) return 2;
            previousDocument = scope[0];
            previousHandles = scope[1].Split(',');
            if (previousHandles.Length > 512) return 2;
            var unique = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var handle in previousHandles)
                if (!Regex.IsMatch(handle, "^[0-9A-Fa-f]{1,32}$") || !unique.Add(handle)) return 2;
        }
        else if (args.Length == 3 && args[2].Length > 0)
        {
            if (mode != "area" || args[2].Length > 2111) return 2;
            foreach (var handle in args[2].Split(','))
                if (!Regex.IsMatch(handle, "^[0-9A-Fa-f]{1,32}$") || !openings.Add(handle.ToUpperInvariant())) return 2;
            if (openings.Count > 64) return 2;
        }
        try
        {
            dynamic application;
            try { application = Marshal.GetActiveObject("AutoCAD.Application"); }
            catch (COMException) { return Reply("NOT_CONNECTED"); }
            if (!application.GetAcadState().IsQuiescent) return Reply("BUSY");
            if (application.Documents.Count == 0) return Reply("NO_DRAWING");
            dynamic document = application.ActiveDocument;
            var secureLoad = Convert.ToInt32((object)document.GetVariable("SECURELOAD"), Invariant);
            if (secureLoad != 1 && secureLoad != 2) return Reply("UNSAFE_SECURELOAD");
            var fullName = (string)document.FullName;
            if (String.IsNullOrWhiteSpace((string)document.Path) || String.IsNullOrWhiteSpace(fullName))
                return Reply("UNSAVED_DRAWING");
            var documentId = Identity(fullName, (long)application.HWND, (long)document.HWND);
            var insunits = Convert.ToInt32((object)document.GetVariable("INSUNITS"), Invariant);
            if (mode == "status")
            {
                Console.WriteLine(Json.Serialize(new { version = 1, requestId = args[0], mode = "status", status = "ready",
                    documentId, drawing = (string)document.Name, cadVersion = (string)application.Version, insunits, secureLoad }));
                return 0;
            }
            object[] selected;
            if (interactive)
            {
                selected = SelectInAutoCAD((object)document, new IntPtr((long)application.HWND), args[0], mode == "table" ? 2000 : 512);
                if (selected == null) return Reply("SELECTION_CANCELLED");
            }
            else if (verify)
            {
                if (documentId != previousDocument) return Reply("DRAWING_CHANGED");
                selected = new object[previousHandles.Length];
                try
                {
                    for (int i = 0; i < previousHandles.Length; i++) selected[i] = document.HandleToObject(previousHandles[i]);
                }
                catch (COMException error)
                {
                    if (IsDisconnectedOrBusy(error)) throw;
                    return Reply("SELECTION_CHANGED");
                }
            }
            else selected = ReadSelection((object)document.PickfirstSelectionSet, 2000);
            if (selected.Length > (interactive && mode != "table" ? 512 : 2000)) return Reply("SELECTION_LIMIT");
            if (mode == "table") {
                object table;
                try { table = ReadTable(selected); }
                catch (InvalidOperationException) { return Reply("INVALID_TABLE"); }
                dynamic check = application.ActiveDocument;
                if (Identity((string)check.FullName, (long)application.HWND, (long)check.HWND) != documentId
                    || Convert.ToInt32((object)check.GetVariable("INSUNITS"), Invariant) != insunits
                    || Convert.ToInt32((object)check.GetVariable("SECURELOAD"), Invariant) != secureLoad)
                    return Reply("DRAWING_CHANGED");
                Json.MaxJsonLength = 4 * 1024 * 1024;
                Console.WriteLine(Json.Serialize(new { version = 1, requestId = args[0], mode, documentId,
                    drawing = (string)document.Name, insunits, secureLoad, status = selected.Length == 0 ? "empty" : "done", table }));
                return 0;
            }
            int selectionCount = selected.Length;
            var entities = new List<object>();
            var blocks = new List<object>();
            var polygons = new List<object>();
            var areaSources = new List<CadAreaSource>();
            bool allLinearPolygons = true;
            var handles = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            for (int i = 0; i < selectionCount; i++)
            {
                dynamic entity = selected[i];
                var handle = (string)entity.Handle;
                var objectName = (string)entity.ObjectName;
                if (mode == "attributes") {
                    if (!Regex.IsMatch(handle, "^[0-9a-fA-F]{1,32}$")) return Reply("UNSUPPORTED_ENTITY");
                    if (objectName != "AcDbBlockReference" || !handles.Add(handle) || !(bool)entity.HasAttributes) continue;
                    var attributes = new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
                    foreach (var value in (Array)entity.GetAttributes()) {
                        dynamic att = value; string tag = (string)att.TagString, text = (string)att.TextString;
                        if (String.IsNullOrWhiteSpace(tag) || tag.Length > 128 || text.Length > 512 || attributes.ContainsKey(tag)) return Reply("INVALID_ATTRIBUTES");
                        attributes.Add(tag,text);
                    }
                    if(attributes.Count > 64) return Reply("INVALID_ATTRIBUTES");
                    if(attributes.Count > 0) blocks.Add(new { handle, name = (string)entity.EffectiveName, attributes });
                    if(blocks.Count > 512) return Reply("SELECTION_LIMIT");
                    continue;
                }
                var type = CanonicalType(objectName);
                if (type == null || !Regex.IsMatch(handle, "^[0-9a-fA-F]{1,32}$")) return Reply("UNSUPPORTED_ENTITY");
                if (!handles.Add(handle)) continue;
                if (mode == "area")
                {
                    if (!ClosedArea(entity, type)) return Reply("UNSUPPORTED_AREA");
                    var area = (double)entity.Area;
                    entities.Add(new { handle, type, closed = true, area });
                    areaSources.Add(new CadAreaSource { Handle = handle, Type = type, Entity = entity, Area = area });
                    if (selectionCount > 1) {
                        object polygon;
                        if (type != "LWPOLYLINE" || !TryLinearPolygon((object)entity, handle, out polygon)) allLinearPolygons = false;
                        else polygons.Add(polygon);
                    }
                }
                else
                {
                    double length;
                    switch (type)
                    {
                        case "ARC": length = (double)entity.ArcLength; break;
                        case "CIRCLE": length = (double)entity.Circumference; break;
                        case "REGION": length = (double)entity.Perimeter; type = "REGION"; break;
                        case "LINEAR_DIMENSION": length = (double)entity.Measurement; break;
                        case "LINE": case "LWPOLYLINE": case "POLYLINE": length = (double)entity.Length; break;
                        default: return Reply("UNSUPPORTED_LENGTH");
                    }
                    entities.Add(new { handle, type, length });
                }
            }
            object areaResult = null;
            if (mode == "area" && entities.Count > 1 && !allLinearPolygons)
            {
                try
                {
                    foreach (var source in areaSources)
                        if (source.Type == "HATCH" && !(bool)((dynamic)source.Entity).AssociativeHatch)
                            return Reply("NONASSOCIATIVE_HATCH");
                    using (var workspace = new CadRegionWorkspace((object)application, (object)document))
                        areaResult = workspace.Measure(areaSources, openings);
                }
                catch (COMException error)
                {
                    if (IsDisconnectedOrBusy(error)) throw;
                    return Reply("COMPOSITE_AREA");
                }
                catch (Exception) { return Reply("COMPOSITE_AREA"); }
            }
            dynamic after = application.ActiveDocument;
            if (Identity((string)after.FullName, (long)application.HWND, (long)after.HWND) != documentId
                || Convert.ToInt32((object)after.GetVariable("INSUNITS"), Invariant) != insunits
                || Convert.ToInt32((object)after.GetVariable("SECURELOAD"), Invariant) != secureLoad)
                return Reply("DRAWING_CHANGED");
            Console.WriteLine(Json.Serialize(new { version = 1, requestId = args[0], mode, documentId,
                drawing = (string)document.Name, drawingKey = Identity(fullName, 0L, 0L), insunits, status = (mode == "attributes" ? blocks.Count : entities.Count) == 0 ? "empty" : "done", entities, polygons, areaResult, blocks }));
            return 0;
        }
        catch (COMException error)
        {
            return Reply(IsBusy(error) ? "BUSY" : "COM_UNAVAILABLE");
        }
        catch (Exception) { return Reply("READ_FAILED"); }
    }

    private static double[] Point(object value)
    {
        var a = (Array)value;
        if (a.Length != 3) throw new InvalidOperationException();
        return new double[] { Convert.ToDouble(a.GetValue(0), Invariant), Convert.ToDouble(a.GetValue(1), Invariant), Convert.ToDouble(a.GetValue(2), Invariant) };
    }
    private static object ReadTable(object[] selected)
    {
        if (selected.Length == 0) return null;
        var lines = new List<object>();
        var texts = new List<object>();
        var figures = new List<object>();
        foreach (object obj in selected)
        {
            dynamic e = obj;
            string type = (string)e.ObjectName;
            if (type == "AcDbTable") {
                if (selected.Length != 1) throw new InvalidOperationException("Select a single table");
                int nr = (int)e.Rows, nc = (int)e.Columns;
                if (nr < 1 || nr > 500 || nc < 1 || nc > 40) throw new InvalidOperationException("Table size");
                var cells = new List<string[]>();
                var merges = new List<int[]>();
                for (int r=0; r<nr; r++) {
                    var row = new string[nc];
                    for (int c=0; c<nc; c++) {
                        int r0=0,r1=0,c0=0,c1=0;
                        bool merged = (bool)e.IsMergedCell(r,c,out r0,out r1,out c0,out c1);
                        if (merged && (r != r0 || c != c0)) { row[c]=""; continue; }
                        if (merged) merges.Add(new int[] {r0,c0,r1,c1});
                        row[c] = (string)e.GetText(r,c);
                        if(row[c].Length>4000) throw new InvalidOperationException("Cell length");
                    }
                    cells.Add(row);
                }
                return new { native = new { cells, merges } };
            }
            if(type == "AcDbLine") lines.Add(new {a=Point((object)e.StartPoint),b=Point((object)e.EndPoint),handle=(string)e.Handle});
            else if(type == "AcDbPolyline") {
                var normal=Point((object)e.Normal);
                if(Math.Abs(normal[0])>1e-9||Math.Abs(normal[1])>1e-9||Math.Abs(normal[2]-1)>1e-9) throw new InvalidOperationException("Polyline plane");
                var a=(Array)e.Coordinates; int n=a.Length/2;
                if(n<2||n>4000)throw new InvalidOperationException("Polyline length");
                int edges=(bool)e.Closed?n:n-1;double z=(double)e.Elevation;
                for(int i=0;i<edges;i++){
                    if(Math.Abs((double)e.GetBulge(i))>1e-10)throw new InvalidOperationException("Curved grid");
                    int j=(i+1)%n;
                    lines.Add(new {a=new double[]{Convert.ToDouble(a.GetValue(i*2)),Convert.ToDouble(a.GetValue(i*2+1)),z},b=new double[]{Convert.ToDouble(a.GetValue(j*2)),Convert.ToDouble(a.GetValue(j*2+1)),z}});
                }
            }
            else if(type=="AcDbText"||type=="AcDbMText"){
                object lo=null,hi=null;e.GetBoundingBox(ref lo,ref hi);var a=Point(lo);var b=Point(hi);
                string text=(string)e.TextString;
                if(text.Length>4000)throw new InvalidOperationException("Cell length");
                texts.Add(new {p=new double[]{(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2},text,rotation=(double)e.Rotation, multiline=type=="AcDbMText"});
            }
            else if(type == "AcDbBlockReference")
            {
                figures.Add(new { p=Point((object)e.InsertionPoint), handle=(string)e.Handle, name=(string)e.Name });
            }
            else throw new InvalidOperationException("Unsupported table entity");
            if(lines.Count>4000||texts.Count>2000)throw new InvalidOperationException("Table complexity");
        }
        return new {lines,texts,figures};
    }

    private static int Reply(string code) { Console.WriteLine(Json.Serialize(new { code })); return 0; }

    private static object[] ReadSelection(dynamic selection, int maxCount)
    {
        int count = selection.Count;
        var objects = new object[Math.Min(count, maxCount + 1)];
        if (count <= maxCount)
            for (int i = 0; i < count; i++) objects[i] = selection.Item(i);
        return objects;
    }

    private static object[] SelectInAutoCAD(dynamic document, IntPtr window, string requestId, int limit)
    {
        dynamic selection = document.SelectionSets.Add("DaftarMarkazi_" + requestId);
        try
        {
            if (IsIconic(window)) ShowWindowAsync(window, 9);
            SetForegroundWindow(window);
            try
            {
                Console.Error.WriteLine("PICKING");
                selection.SelectOnScreen();
            }
            catch (COMException error)
            {
                if (IsDisconnectedOrBusy(error)) throw;
                return null;
            }
            Console.Error.WriteLine("EXTRACTING");
            return ReadSelection((object)selection, limit);
        }
        finally { selection.Delete(); }
    }

    private static bool IsBusy(COMException error)
    {
        return error.ErrorCode == unchecked((int)0x80010001) || error.ErrorCode == unchecked((int)0x8001010A);
    }

    private static bool IsDisconnectedOrBusy(COMException error)
    {
        return IsBusy(error) || error.ErrorCode == unchecked((int)0x80010108)
            || error.ErrorCode == unchecked((int)0x800706BA) || error.ErrorCode == unchecked((int)0x800706BE);
    }

    private static string Identity(string fullName, long application, long document)
    {
        using (var sha = SHA256.Create())
        {
            var input = fullName.ToUpperInvariant() + "|" + application + "|" + document;
            return BitConverter.ToString(sha.ComputeHash(Encoding.UTF8.GetBytes(input))).Replace("-", "");
        }
    }

    private static string CanonicalType(string type)
    {
        switch (type)
        {
            case "AcDbLine": return "LINE";
            case "AcDbPolyline": return "LWPOLYLINE";
            case "AcDb2dPolyline": return "POLYLINE";
            case "AcDbArc": return "ARC";
            case "AcDbCircle": return "CIRCLE";
            case "AcDbEllipse": return "ELLIPSE";
            case "AcDbSpline": return "SPLINE";
            case "AcDbHatch": return "HATCH";
            case "AcDbRegion": return "REGION";
            case "AcDbRotatedDimension": case "AcDbAlignedDimension": return "LINEAR_DIMENSION";
            default: return null;
        }
    }

    // Read coordinates only; reject bulges and non-WCS-XY planes. No drawing edits.
    private static bool TryLinearPolygon(object value, string handle, out object polygon)
    {
        polygon = null;
        dynamic entity = value;
        try {
            var normal = (Array)entity.Normal;
            if (normal.Length != 3 || Math.Abs(Convert.ToDouble(normal.GetValue(0))) > 1e-10
                || Math.Abs(Convert.ToDouble(normal.GetValue(1))) > 1e-10
                || Math.Abs(Convert.ToDouble(normal.GetValue(2)) - 1) > 1e-10) return false;
            var coordinates = (Array)entity.Coordinates;
            if (coordinates.Length < 6 || coordinates.Length % 2 != 0 || coordinates.Length > 512) return false;
            var points = new List<double[]>();
            for (int i = 0; i < coordinates.Length / 2; i++) {
                if (Math.Abs((double)entity.GetBulge(i)) > 1e-12) return false;
                points.Add(new double[] { Convert.ToDouble(coordinates.GetValue(i*2)), Convert.ToDouble(coordinates.GetValue(i*2+1)) });
            }
            polygon = new { handle, elevation = (double)entity.Elevation, points };
            return true;
        } catch { return false; }
    }

    private static bool ClosedArea(dynamic entity, string type)
    {
        switch (type)
        {
            case "CIRCLE": case "HATCH": case "REGION": return true;
            case "ELLIPSE": return Math.Abs((double)entity.EndParameter - (double)entity.StartParameter - 2 * Math.PI) < 1e-8;
            case "LWPOLYLINE": case "POLYLINE": return (bool)entity.Closed;
            case "SPLINE": return (bool)entity.Closed && (bool)entity.IsPlanar;
            default: return false;
        }
    }
}
