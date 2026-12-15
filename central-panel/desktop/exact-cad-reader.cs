using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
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
        if (args.Length < 2 || args.Length > 4 || !Regex.IsMatch(args[0], "^[0-9a-f]{32}$")) return 2;
        var operation = args[1];
        var directArea = operation == "area-current" || operation == "area-pick" || operation == "area-verify";
        var interactive = operation == "area-pick" || operation == "length-pick" || operation == "table-pick" || operation == "shapes-pick";
        var tableVerify = operation == "table-verify";
        var verify = operation == "area-verify" || operation == "length-verify" || tableVerify;
        if (!directArea && !interactive && !verify && operation != "area" && operation != "length" && operation != "status" && operation != "attributes" && operation != "total-blocks" && operation != "total-polygons" && operation != "total-routes") return 2;
        var mode = directArea ? "area" : operation == "shapes-pick" ? "shapes" : operation == "table-pick" || tableVerify ? "table" : interactive || verify ? "length" : operation;
        var openings = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        string[] previousHandles = null;
        string previousDocument = null;
        if (verify)
        {
            if (args.Length < 3 || args[2].Length > (tableVerify ? 27000 : 16960)) return 2;
            var scope = args[2].Split(':');
            if (scope.Length != 2 || !Regex.IsMatch(scope[0], "^[0-9A-F]{64}$")) return 2;
            previousDocument = scope[0];
            previousHandles = scope[1].Split(',');
            if (previousHandles.Length > (tableVerify ? 2000 : 512)) return 2;
            var unique = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var handle in previousHandles)
                if (!Regex.IsMatch(handle, "^[0-9A-Fa-f]{1,32}$") || !unique.Add(handle)) return 2;
        }
        else if (args.Length >= 3 && args[2].Length > 0)
        {
            if (mode != "area" || args[2].Length > 2111) return 2;
            foreach (var handle in args[2].Split(','))
                if (!Regex.IsMatch(handle, "^[0-9A-Fa-f]{1,32}$") || !openings.Add(handle.ToUpperInvariant())) return 2;
            if (openings.Count > 64) return 2;
        }
        var allowedTypes = new HashSet<string>(StringComparer.Ordinal);
        if (args.Length == 4) {
            if (mode != "length" && mode != "area" || args[3].Length > 140) return 2;
            var valid = mode == "length" ? "LINE,LWPOLYLINE,POLYLINE,ARC,CIRCLE,LINEAR_DIMENSION,REGION,HATCH" : "LWPOLYLINE,POLYLINE,CIRCLE,ELLIPSE,SPLINE,HATCH,REGION";
            var accepted = new HashSet<string>(valid.Split(','), StringComparer.Ordinal);
            foreach(var t in args[3].Split(',')) if(!accepted.Contains(t) || !allowedTypes.Add(t)) return 2;
        }
        try
        {
            // Generic ROT lookup is ambiguous with multiple full AutoCAD processes.
            if (MultipleCadProcesses()) return Reply("MULTIPLE_CAD_INSTANCES");
            dynamic application;
            try { application = Marshal.GetActiveObject("AutoCAD.Application"); }
            catch (COMException) { return Reply("NOT_CONNECTED"); }
            if (!application.GetAcadState().IsQuiescent) return Reply("BUSY");
            if (application.Documents.Count == 0) return Reply("NO_DRAWING");
            dynamic document = application.ActiveDocument;
            var cadVersion = (string)application.Version;
            var secureLoad = ReadSecureLoad((object)document, cadVersion);
            // External COM reading does not load executable code inside AutoCAD. Do not alter SECURELOAD.
            if (secureLoad.HasValue && (secureLoad.Value < 0 || secureLoad.Value > 2)) return Reply("INVALID_SECURELOAD");
            // Composite region workspace is a separate, more privileged operation.
            if (!directArea && mode == "area" && secureLoad == 0) return Reply("UNSAFE_SECURELOAD");
            var fullName = (string)document.FullName;
            if (String.IsNullOrWhiteSpace((string)document.Path) || String.IsNullOrWhiteSpace(fullName))
                return Reply("UNSAVED_DRAWING");
            var documentId = Identity(fullName, (long)application.HWND, (long)document.HWND);
            var insunits = Convert.ToInt32((object)document.GetVariable("INSUNITS"), Invariant);
            if (mode == "status")
            {
                Console.WriteLine(Json.Serialize(new { version = 1, requestId = args[0], mode = "status", status = "ready",
                    documentId, drawing = (string)document.Name, cadVersion, insunits, secureLoad }));
                return 0;
            }
            bool preselected = false;
            object[] selected;
            if (interactive)
            {
                // Prefer an existing explicit pickfirst selection for table import; otherwise prompt in CAD.
                selected = null;
                if (directArea || mode == "table" || mode == "shapes" || (mode == "length" && allowedTypes.Count > 0)) {
                    try { selected = ReadSelection((object)document.PickfirstSelectionSet, mode == "shapes" ? 512 : 2000); }
                    catch (COMException error) { if (IsDisconnectedOrBusy(error)) throw; }
                    if (selected != null && selected.Length > 0) { preselected = true; Console.Error.WriteLine("EXTRACTING"); }
                }
                if (selected == null || selected.Length == 0)
                    selected = SelectInAutoCAD((object)document, new IntPtr((long)application.HWND), args[0], mode == "table" ? 2000 : 512, allowedTypes);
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
                var tableHandles = new List<string>();
                var tableHandleSet = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                foreach (object obj in selected) {
                    string h = (string)((dynamic)obj).Handle;
                    if (!Regex.IsMatch(h, "^[0-9a-fA-F]{1,32}$") || !tableHandleSet.Add(h)) return Reply("INVALID_TABLE");
                    tableHandles.Add(h.ToUpperInvariant());
                }
                if (tableHandles.Count > 0 && documentId.Length + 1 + String.Join(",", tableHandles).Length > 27000)
                    return Reply("SELECTION_LIMIT");
                try { table = ReadTable(selected, (object)document); }
                catch (InvalidOperationException) { return Reply(tableVerify ? "SELECTION_CHANGED" : "INVALID_TABLE"); }
                catch (Microsoft.CSharp.RuntimeBinder.RuntimeBinderException) { return Reply("CAD_TABLE_API"); }
                catch (COMException error) { if (IsDisconnectedOrBusy(error)) throw; return Reply("CAD_TABLE_API"); }
                dynamic check = application.ActiveDocument;
                if (Identity((string)check.FullName, (long)application.HWND, (long)check.HWND) != documentId
                    || Convert.ToInt32((object)check.GetVariable("INSUNITS"), Invariant) != insunits
                    || ReadSecureLoad((object)check, cadVersion) != secureLoad)
                    return Reply("DRAWING_CHANGED");
                Json.MaxJsonLength = 4 * 1024 * 1024;
                Console.WriteLine(Json.Serialize(new { version = 1, requestId = args[0], mode, documentId,
                    drawing = (string)document.Name, insunits, secureLoad, status = selected.Length == 0 ? "empty" : "done", tableHandles, table }));
                return 0;
            }
            if (mode == "shapes") {
                var shapes = new List<object>();
                var rejected = new List<object>();
                int points = 0;
                foreach (object obj in selected) {
                    dynamic entity = obj;
                    string handle = (string)entity.Handle, type = (string)entity.ObjectName;
                    if (type != "AcDbBlockReference") { rejected.Add(new {handle,type,reason="SELECT_BLOCK"}); continue; }
                    string name = (string)entity.Name;
                    try {
                        if (IsPositionLabel(obj)) { rejected.Add(new {handle,name,reason="ANNOTATION"}); continue; }
                        var paths = ReadBlockPaths(obj,(object)document);
                        int n = 0; foreach(var line in paths) n += line.Length;
                        if(points+n>100000) throw new InvalidOperationException("Geometry budget");
                        points += n; shapes.Add(new {handle,name,paths});
                    } catch(COMException error) { if(IsDisconnectedOrBusy(error))throw; rejected.Add(new {handle,name,reason="UNSUPPORTED_GEOMETRY"}); }
                      catch(InvalidOperationException) { rejected.Add(new {handle,name,reason="UNSUPPORTED_GEOMETRY"}); }
                      catch(Microsoft.CSharp.RuntimeBinder.RuntimeBinderException) { rejected.Add(new {handle,name,reason="UNSUPPORTED_GEOMETRY"}); }
                }
                dynamic check=application.ActiveDocument;
                if(Identity((string)check.FullName,(long)application.HWND,(long)check.HWND)!=documentId ||
                   ReadSecureLoad((object)check, cadVersion)!=secureLoad ||
                   Convert.ToInt32((object)check.GetVariable("INSUNITS"),Invariant)!=insunits) return Reply("DRAWING_CHANGED");
                Json.MaxJsonLength=4*1024*1024;
                Console.WriteLine(Json.Serialize(new {version=1,requestId=args[0],mode,documentId,drawing=(string)document.Name,insunits,secureLoad,status=shapes.Count==0?"empty":"done",shapes,rejected}));
                return 0;
            }
            if (mode == "total-blocks" || mode == "total-polygons" || mode == "total-routes") {
                if (selected.Length > 512) return Reply("SELECTION_LIMIT");
                var items = new List<object>();
                int blockBudget=4096;
                var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                foreach (object obj in selected) {
                    dynamic entity = obj;
                    string h = (string)entity.Handle, type = (string)entity.ObjectName;
                    if (!Regex.IsMatch(h, "^[0-9a-fA-F]{1,32}$")) return Reply("UNSUPPORTED_ENTITY");
                    h = h.ToUpperInvariant();
                    if (!seen.Add(h)) continue;
                    if (mode == "total-blocks") {
                        if (type != "AcDbBlockReference") return Reply("SELECT_BLOCK");
                        var attrs = new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
                        if ((bool)entity.HasAttributes) foreach (var value in (Array)entity.GetAttributes()) {
                            dynamic att = value; string tag = (string)att.TagString, val = (string)att.TextString;
                            if (String.IsNullOrWhiteSpace(tag) || tag.Length > 128 || val.Length > 512 || attrs.ContainsKey(tag)) return Reply("INVALID_ATTRIBUTES");
                            attrs.Add(tag,val);
                        }
                        if (attrs.Count > 64) return Reply("INVALID_ATTRIBUTES");
                        object preview=null;
                        if (blockBudget>0 && selected.Length<=64) {
                            try {
                                var blockPaths=ReadBlockPaths(obj,(object)document);
                                int size=blockPaths.Sum(line=>line.Length);
                                if (size<=blockBudget) {
                                    preview=blockPaths.Select(line=>line.Select(pt=>new[]{pt[0],pt[1]}).ToArray()).ToArray();
                                    blockBudget-=size;
                                }
                            } catch { /* A block may contain unsupported curves. Preserve the count. */ }
                        }
                        items.Add(new {handle=h, name=BlockDisplayName(obj,cadVersion), attributes=attrs, preview});
                    } else if (mode == "total-polygons") {
                        object polygon;
                        if (type != "AcDbPolyline" || !(bool)entity.Closed || !TryLinearPolygon(obj,h,out polygon)) return Reply("UNSUPPORTED_AREA");
                        items.Add(polygon);
                    } else {
                        if (type != "AcDbLine") return Reply("UNSUPPORTED_LENGTH");
                        var a = (Array)entity.StartPoint; var b = (Array)entity.EndPoint;
                        if(a.Length != 3 || b.Length != 3) return Reply("UNSUPPORTED_LENGTH");
                        var from = new double[3]; var to = new double[3];
                        for(int j=0;j<3;j++){from[j]=Convert.ToDouble(a.GetValue(j));to[j]=Convert.ToDouble(b.GetValue(j));}
                        items.Add(new {handle=h,from,to,layer=(string)entity.Layer});
                    }
                }
                dynamic checkedDoc = application.ActiveDocument;
                if (Identity((string)checkedDoc.FullName, (long)application.HWND, (long)checkedDoc.HWND) != documentId
                    || Convert.ToInt32((object)checkedDoc.GetVariable("INSUNITS"), Invariant) != insunits
                    || ReadSecureLoad((object)checkedDoc,cadVersion) != secureLoad) return Reply("DRAWING_CHANGED");
                Json.MaxJsonLength = 4 * 1024 * 1024;
                Console.WriteLine(Json.Serialize(new {version=1, requestId=args[0], mode, documentId, drawing=(string)document.Name, insunits, status=items.Count==0?"empty":"done", items}));
                return 0;
            }
            if (allowedTypes.Count > 0) selected = selected.Where(o => allowedTypes.Contains(CanonicalType((string)((dynamic)o).ObjectName))).ToArray();
            int selectionCount = selected.Length;
            var entities = new List<object>();
            int previewBudget = 8192;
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
                    if(attributes.Count > 0) blocks.Add(new { handle, name = BlockDisplayName((object)entity, cadVersion), attributes });
                    if(blocks.Count > 512) return Reply("SELECTION_LIMIT");
                    continue;
                }
                var type = CanonicalType(objectName);
                if (type == null || !Regex.IsMatch(handle, "^[0-9a-fA-F]{1,32}$")) return Reply("UNSUPPORTED_ENTITY");
                if (!handles.Add(handle)) continue;
                if (mode == "area")
                {
                    if (!ClosedArea(entity, type)) return Reply("UNSUPPORTED_AREA");
                    double area;
                    try { area = (double)entity.Area; }
                    catch (COMException ex) {
                        if (type != "HATCH" || IsDisconnectedOrBusy(ex)) throw;
                        return Reply("HATCH_AREA_UNAVAILABLE");
                    }
                    entities.Add(new { handle, type, closed = true, area, preview = allowedTypes.Count > 0 ? Preview((object)entity,ref previewBudget) : null });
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
                        case "HATCH":
                            if (!allowedTypes.Contains("HATCH")) return Reply("UNSUPPORTED_LENGTH");
                            try { length = HatchBoundaryLength((object)entity); }
                            catch (COMException error) { if(IsDisconnectedOrBusy(error))throw; return Reply("HATCH_BOUNDARY_UNAVAILABLE"); }
                            catch (Exception) { return Reply("HATCH_BOUNDARY_UNAVAILABLE"); }
                            break;
                        case "LINEAR_DIMENSION": length = (double)entity.Measurement; break;
                        case "LINE": case "LWPOLYLINE": case "POLYLINE": length = (double)entity.Length; break;
                        default: return Reply("UNSUPPORTED_LENGTH");
                    }
                    entities.Add(new { handle, type, length, preview = allowedTypes.Count > 0 ? Preview((object)entity,ref previewBudget) : null });
                }
            }
            object areaResult = null;
            // Read-only takeoff never enters the composite region workspace.
            if (directArea && entities.Count > 1 && !allLinearPolygons) return Reply("COMPOSITE_AREA");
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
                || ReadSecureLoad((object)after, cadVersion) != secureLoad)
                return Reply("DRAWING_CHANGED");
            Console.WriteLine(Json.Serialize(new { version = 1, requestId = args[0], mode, documentId,
                drawing = (string)document.Name, drawingKey = Identity(fullName, 0L, 0L), insunits, status = (mode == "attributes" ? blocks.Count : entities.Count) == 0 ? "empty" : "done", entities, polygons, areaResult, blocks, preselected }));
            return 0;
        }
        catch (COMException error)
        {
            return Reply(ComFailureCode(error));
        }
        catch (Exception) { return Reply("READ_FAILED"); }
    }

    private static double[] Point(object value)
    {
        var a = (Array)value;
        if (a.Length != 3) throw new InvalidOperationException();
        return new double[] { Convert.ToDouble(a.GetValue(0), Invariant), Convert.ToDouble(a.GetValue(1), Invariant), Convert.ToDouble(a.GetValue(2), Invariant) };
    }
    private static object ReadTable(object[] selected, object documentObject)
    {
        if (selected.Length == 0) return null;
        var lines = new List<object>();
        var texts = new List<object>();
        var figures = new List<object>();
        int figurePoints = 0;
        int geometryTextBudget = 500000;
        foreach (object obj in selected)
        {
            dynamic e = obj;
            string type = (string)e.ObjectName;
            if (type == "AcDbTable") {
                if (selected.Length != 1) throw new InvalidOperationException("Select a single table");
                int nr = (int)e.Rows, nc = (int)e.Columns;
                if (nr < 1 || nr > 2500 || nc < 1 || nc > 200 || (long)nr * nc > 20000) throw new InvalidOperationException("Table size");
                int textBudget = 500000;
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
                        if(row[c].Length>4000 || (textBudget -= row[c].Length)<0) throw new InvalidOperationException("Cell length or table text budget");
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
                if(text.Length>4000 || (geometryTextBudget -= text.Length)<0)throw new InvalidOperationException("Cell length or table text budget");
                texts.Add(new {p=new double[]{(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2},text,rotation=(double)e.Rotation, multiline=type=="AcDbMText"});
            }
            else if(type == "AcDbBlockReference")
            {
                var p = Point((object)e.InsertionPoint);
                // A block insertion point need not lie inside its visible figure or table cell.
                try { object lo=null,hi=null;e.GetBoundingBox(ref lo,ref hi);var a=Point(lo);var b=Point(hi);p=new double[]{(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2}; } catch (COMException error) { if(IsDisconnectedOrBusy(error))throw; }
                string handle = (string)e.Handle, name = (string)e.Name;
                try {
                    var paths = ReadBlockPaths((object)e, documentObject);
                    int points = 0;
                    foreach (var segment in paths) points += segment.Length;
                    if (figurePoints + points > 40000) throw new InvalidOperationException("GEOMETRY_LIMIT");
                    figurePoints += points;
                    figures.Add(new { p, handle, name, paths });
                } catch (COMException error) {
                    if (IsDisconnectedOrBusy(error)) throw;
                    figures.Add(new { p, handle, name, warning = "UNSUPPORTED_GEOMETRY" });
                } catch (InvalidOperationException error) {
                    figures.Add(new { p, handle, name, warning = error.Message == "GEOMETRY_LIMIT" ? "GEOMETRY_LIMIT" : "UNSUPPORTED_GEOMETRY" });
                } catch (Microsoft.CSharp.RuntimeBinder.RuntimeBinderException) {
                    figures.Add(new { p, handle, name, warning = "UNSUPPORTED_GEOMETRY" });
                }
            }
            else throw new InvalidOperationException("Unsupported table entity");
            if(lines.Count>4000||texts.Count>2000)throw new InvalidOperationException("Table complexity");
        }
        return new {lines,texts,figures};
    }

    // Read-only traversal. Never Explode, Copy or execute an AutoCAD command.
    private static List<double[][]> ReadBlockPaths(object root, object documentObject)
    {
        var paths = new List<double[][]>();
        int count = 0;
        WalkBlock(root, documentObject, p => p, new HashSet<string>(StringComparer.OrdinalIgnoreCase), 0, paths, ref count);
        if (paths.Count == 0) throw new InvalidOperationException("Empty block");
        return paths;
    }
    private static void AppendCurve(object entity, string type, Func<double[],double[]> transform, List<double[][]> paths, ref int count)
    {
        dynamic child = entity;
        if (type == "AcDbLine") {
            AddFigurePath(paths, new double[][]{transform(Point((object)child.StartPoint)),transform(Point((object)child.EndPoint))}, ref count);
        } else if (type == "AcDbArc" || type == "AcDbCircle") {
            RequireFigureXY(Point((object)child.Normal));
            var center = Point((object)child.Center);
            double radius = (double)child.Radius;
            double start = type == "AcDbCircle" ? 0 : (double)child.StartAngle;
            double sweep = type == "AcDbCircle" ? 2*Math.PI : (double)child.EndAngle-start;
            if (sweep <= 0) sweep += 2*Math.PI;
            if (!FigureFinite(radius) || radius <= 0 || !FigureFinite(sweep) || sweep <= 0 || sweep > 2*Math.PI+1e-8) throw new InvalidOperationException("Curve");
            AddFigurePath(paths, FigureArcPoints(center,radius,start,sweep,transform), ref count);
        } else if (type == "AcDbEllipse") {
            RequireFigureXY(Point((object)child.Normal));
            var curve = FigureEllipsePoints(Point((object)child.Center), Point((object)child.MajorAxis),
                Point((object)child.MinorAxis), (double)child.StartParameter, (double)child.EndParameter, transform);
            AddFigurePath(paths, curve, ref count);
        } else if (type == "AcDbSpline") {
            AddFigurePath(paths, FigureSplinePoints((Array)child.ControlPoints, (Array)child.Knots,
                (Array)child.Weights, (int)child.Degree, transform), ref count);
        } else if (type == "AcDbPolyline" || type == "AcDb2dPolyline") {
            RequireFigureXY(Point((object)child.Normal));
            var coords = (Array)child.Coordinates;
            int stride=type=="AcDb2dPolyline"?3:2;
            if (stride==3 && (int)child.Type!=0) throw new InvalidOperationException("Fitted curve");
            int n = coords.Length/stride;
            if (coords.Length%stride != 0 || n<2 || n>512) throw new InvalidOperationException("GEOMETRY_LIMIT");
            int edges = (bool)child.Closed ? n : n-1;
            double z = (double)child.Elevation;
            for (int j=0;j<edges;j++) {
                int k=(j+1)%n;
                var a=new double[]{Convert.ToDouble(coords.GetValue(stride*j),Invariant),Convert.ToDouble(coords.GetValue(stride*j+1),Invariant),z};
                var b=new double[]{Convert.ToDouble(coords.GetValue(stride*k),Invariant),Convert.ToDouble(coords.GetValue(stride*k+1),Invariant),z};
                double bulge=(double)child.GetBulge(j);
                if (!FigureFinite(bulge)) throw new InvalidOperationException("Curve");
                if (Math.Abs(bulge)<1e-10) AddFigurePath(paths,new double[][]{transform(a),transform(b)},ref count);
                else {
                    double dx=b[0]-a[0],dy=b[1]-a[1],chord=Math.Sqrt(dx*dx+dy*dy);
                    if (chord<=0) throw new InvalidOperationException("Curve");
                    double offset=chord*(1-bulge*bulge)/(4*bulge);
                    var center=new double[]{(a[0]+b[0])/2-dy/chord*offset,(a[1]+b[1])/2+dx/chord*offset,z};
                    double radius=chord*(1+bulge*bulge)/(4*Math.Abs(bulge));
                    double start=Math.Atan2(a[1]-center[1],a[0]-center[0]);
                    var curve=FigureArcPoints(center,radius,start,4*Math.Atan(bulge),transform);
                    curve[0]=transform(a);curve[curve.Length-1]=transform(b);
                    AddFigurePath(paths,curve,ref count);
                }
            }
        } else throw new InvalidOperationException("Unsupported block entity");
    }

    // Preview is optional. Never substitute a bounding box for an unavailable boundary.
    private static object Preview(object obj, ref int budget)
    {
        dynamic e = obj;
        string layer = "";
        try { layer = (string)e.Layer; } catch {}
        if (budget < 2) return new { layer };
        try {
            string name = (string)e.ObjectName;
            var paths = new List<double[][]>();
            int count = 0;
            if (name == "AcDbHatch") {
                int loops = (int)e.NumberOfLoops;
                if (loops < 1 || loops > 128) return new { layer };
                for (short i=0;i<loops;i++) {
                    object raw=null; e.GetLoopAt(i,ref raw);
                    var array=raw as Array;
                    foreach (object edge in array==null ? new[]{raw} : array.Cast<object>().ToArray())
                        AppendCurve(edge,(string)((dynamic)edge).ObjectName,p=>p,paths,ref count);
                }
            } else if (name.EndsWith("Dimension", StringComparison.Ordinal)) {
                var a=Point((object)e.ExtLine1Point);
                var b=Point((object)e.ExtLine2Point);
                AddFigurePath(paths,new[]{a,b},ref count);
            } else AppendCurve(obj,name,p=>p,paths,ref count);
            if (count>budget) return new { layer };
            budget-=count;
            return new { layer, paths=paths.Select(line=>line.Select(pt=>new[]{pt[0],pt[1]}).ToArray()).ToArray() };
        } catch { return new { layer }; }
    }

    private static void WalkBlock(object reference, object documentObject, Func<double[],double[]> parent,
        HashSet<string> ancestors, int depth, List<double[][]> paths, ref int count)
    {
        if (depth >= 8) throw new InvalidOperationException("GEOMETRY_LIMIT");
        dynamic e = reference, document = documentObject;
        RequireFigureXY(Point((object)e.Normal));
        string name = (string)e.Name; // actual definition, not EffectiveName
        if (!ancestors.Add(name)) throw new InvalidOperationException("Recursive block");
        try {
            dynamic block = document.Blocks.Item(name);
            if ((bool)block.IsXRef || (bool)block.IsLayout) throw new InvalidOperationException("External block");
            var origin = Point((object)block.Origin);
            var insert = Point((object)e.InsertionPoint);
            double sx = (double)e.XScaleFactor, sy = (double)e.YScaleFactor, sz = (double)e.ZScaleFactor, angle = (double)e.Rotation;
            if (!FigureFinite(sx) || !FigureFinite(sy) || !FigureFinite(sz) || sx == 0 || sy == 0 || sz == 0 || !FigureFinite(angle)) throw new InvalidOperationException("Transform");
            double co = Math.Cos(angle), si = Math.Sin(angle);
            Func<double[],double[]> transform = p => {
                double x = (p[0]-origin[0])*sx, y = (p[1]-origin[1])*sy;
                var q = parent(new double[]{insert[0]+x*co-y*si,insert[1]+x*si+y*co,insert[2]+(p[2]-origin[2])*sz});
                foreach (double v in q) if (!FigureFinite(v)) throw new InvalidOperationException("Transform");
                return q;
            };
            int entities = Convert.ToInt32((object)block.Count, Invariant);
            if (entities > 512) throw new InvalidOperationException("GEOMETRY_LIMIT");
            for (int i=0;i<entities;i++) {
                dynamic child = block.Item(i);
                if (!(bool)child.Visible) continue;
                string type = (string)child.ObjectName;
                if (type == "AcDbAttributeDefinition" || type == "AcDbText" || type == "AcDbMText" ||
                    type.StartsWith("AcDb", StringComparison.Ordinal) && type.EndsWith("Dimension", StringComparison.Ordinal)) continue;
                if (type == "AcDbBlockReference") {
                    WalkBlock((object)child, documentObject, transform, ancestors, depth+1, paths, ref count);
                    continue;
                }
                AppendCurve((object)child, type, transform, paths, ref count);
            }
        } finally { ancestors.Remove(name); }
    }
    private static bool FigureFinite(double n) { return !Double.IsNaN(n) && !Double.IsInfinity(n); }
    private static bool IsPositionLabel(dynamic reference)
    {
        if (!(bool)reference.HasAttributes) return false;
        bool position = false, description = false;
        foreach (object item in (Array)reference.GetAttributes())
        {
            string tag = ((string)((dynamic)item).TagString).Trim().ToUpperInvariant();
            if (Regex.IsMatch(tag, "^L[1-9][0-9]*$")) return false;
            if (tag == "PO") position = true;
            if (tag == "DES1") description = true;
        }
        return position && description;
    }
    private static double[][] FigureEllipsePoints(double[] center, double[] major, double[] minor,
        double start, double end, Func<double[],double[]> transform)
    {
        double sweep = end - start;
        if (sweep <= 0) sweep += 2*Math.PI;
        if (!FigureFinite(start) || !FigureFinite(sweep) || sweep <= 0 || sweep > 2*Math.PI+1e-8)
            throw new InvalidOperationException("Ellipse parameters");
        int steps = Math.Max(2, (int)Math.Ceiling(sweep/(Math.PI/72)));
        var points = new double[steps+1][];
        for (int i=0; i<=steps; i++)
        {
            double angle = start+sweep*i/steps, co = Math.Cos(angle), si = Math.Sin(angle);
            points[i] = transform(new double[]{center[0]+major[0]*co+minor[0]*si,
                center[1]+major[1]*co+minor[1]*si,center[2]+major[2]*co+minor[2]*si});
        }
        return points;
    }
    private static double[][] FigureSplinePoints(Array controls, Array knots, Array weights, int degree,
        Func<double[],double[]> transform)
    {
        int n = controls.Length/3;
        if (controls.Length%3 != 0 || degree < 1 || degree > 25 || n <= degree || n > 512 ||
            knots.Length != n+degree+1 || weights.Length != n)
            throw new InvalidOperationException("Spline data");
        var splineKnots = new double[knots.Length];
        for (int i=0; i<splineKnots.Length; i++)
        {
            splineKnots[i] = Convert.ToDouble(knots.GetValue(i), Invariant);
            if (!FigureFinite(splineKnots[i]) || i > 0 && splineKnots[i] < splineKnots[i-1])
                throw new InvalidOperationException("Spline knots");
        }
        var weighted = new double[n,4];
        for (int i=0; i<n; i++)
        {
            double weight = Convert.ToDouble(weights.GetValue(i), Invariant);
            if (!FigureFinite(weight) || weight <= 0) throw new InvalidOperationException("Spline weights");
            weighted[i,3] = weight;
            for (int coordinate=0; coordinate<3; coordinate++)
                weighted[i,coordinate] = weight*Convert.ToDouble(controls.GetValue(3*i+coordinate), Invariant);
        }
        var points = new List<double[]>();
        // Sample every nonempty knot span with homogeneous de Boor evaluation.
        // The control polygon is not the displayed curve.
        for (int span=degree; span<n; span++)
        {
            double start = splineKnots[span], end = splineKnots[span+1];
            if (end <= start) continue;
            const int steps = 16;
            if (points.Count+steps+1 > 4096) throw new InvalidOperationException("GEOMETRY_LIMIT");
            for (int sample=0; sample<=steps; sample++)
            {
                if (sample == 0 && points.Count > 0) continue;
                double t = sample == steps ? end : start+(end-start)*sample/steps;
                var state = new double[degree+1,4];
                for (int j=0; j<=degree; j++)
                    for (int axis=0; axis<4; axis++) state[j,axis] = weighted[span-degree+j,axis];
                for (int level=1; level<=degree; level++)
                    for (int j=degree; j>=level; j--)
                    {
                        int i = span-degree+j;
                        double range = splineKnots[i+degree-level+1]-splineKnots[i];
                        double alpha = range == 0 ? 0 : (t-splineKnots[i])/range;
                        for (int axis=0; axis<4; axis++)
                            state[j,axis] = (1-alpha)*state[j-1,axis]+alpha*state[j,axis];
                    }
                double w = state[degree,3];
                points.Add(transform(new double[]{state[degree,0]/w,state[degree,1]/w,state[degree,2]/w}));
            }
        }
        if (points.Count < 2) throw new InvalidOperationException("Empty spline");
        return points.ToArray();
    }
    private static void RequireFigureXY(double[] n) {
        foreach (double v in n) if (!FigureFinite(v)) throw new InvalidOperationException("Normal");
        if (Math.Abs(n[0])>1e-9 || Math.Abs(n[1])>1e-9 || Math.Abs(n[2]-1)>1e-9) throw new InvalidOperationException("Non-XY plane");
    }
    private static double[][] FigureArcPoints(double[] center,double radius,double start,double sweep,Func<double[],double[]> transform) {
        if (!FigureFinite(radius)||radius<=0||!FigureFinite(start)||!FigureFinite(sweep)) throw new InvalidOperationException("Curve");
        // Sample actual curves at at most 2.5-degree intervals for display, not measurement.
        int steps=Math.Max(2,(int)Math.Ceiling(Math.Abs(sweep)/(Math.PI/72)));
        if (steps>145) throw new InvalidOperationException("GEOMETRY_LIMIT");
        var points=new double[steps+1][];
        for(int i=0;i<=steps;i++){
            double a=start+sweep*i/steps;
            points[i]=transform(new double[]{center[0]+radius*Math.Cos(a),center[1]+radius*Math.Sin(a),center[2]});
        }
        return points;
    }
    private static void AddFigurePath(List<double[][]> paths,double[][] points,ref int count) {
        count+=points.Length;
        if (count>4096 || paths.Count>=128) throw new InvalidOperationException("GEOMETRY_LIMIT");
        paths.Add(points);
    }

    // EffectiveName is a newer API (dynamic blocks, AutoCAD 2006).
    // On older releases ordinary block Name is the correct identity.
    private static bool MultipleCadProcesses()
    {
        int session;
        using (var self = System.Diagnostics.Process.GetCurrentProcess()) session = self.SessionId;
        var processes = System.Diagnostics.Process.GetProcessesByName("acad");
        int count = 0;
        try {
            foreach (var process in processes) {
                try { if (!process.HasExited && process.SessionId == session) count++; }
                catch (InvalidOperationException) { }
            }
            return count > 1;
        } finally { foreach (var process in processes) process.Dispose(); }
    }

    private static string BlockDisplayName(object value, string version)
    {
        dynamic entity = value;
        var match = Regex.Match(version ?? "", @"^(\d+)\.(\d+)");
        int major, minor;
        if (match.Success && Int32.TryParse(match.Groups[1].Value, out major) &&
            Int32.TryParse(match.Groups[2].Value, out minor) &&
            (major < 16 || (major == 16 && minor < 2))) return (string)entity.Name;
        return (string)entity.EffectiveName;
    }

    // Legacy AutoCAD may not expose SECURELOAD at all. Never write it.
    // Only a confirmed pre-2014 version may report unavailable; modern
    // errors and actual disconnection must not be treated as legacy.
    private static int? ReadSecureLoad(object value, string version)
    {
        dynamic document = value;
        try { return Convert.ToInt32((object)document.GetVariable("SECURELOAD"), Invariant); }
        catch (COMException error)
        {
            if (IsDisconnectedOrBusy(error)) throw;
            var match = Regex.Match(version ?? "", @"^(\d+)\.(\d+)");
            int major, minor;
            if (match.Success && Int32.TryParse(match.Groups[1].Value, out major) &&
                Int32.TryParse(match.Groups[2].Value, out minor) &&
                (major < 19 || (major == 19 && minor == 0))) return null;
            throw;
        }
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

    // After Enter, AutoCAD may briefly reject COM calls while exiting selection.
    // Only retry operations on our existing set, never SelectOnScreen itself.
    private static T WithSelectionRetry<T>(Func<T> action)
    {
        for (int attempt = 0; ; attempt++)
        {
            try { return action(); }
            catch (COMException error)
            {
                if (!IsBusy(error) || attempt >= 3) throw;
                System.Threading.Thread.Sleep(60 << attempt);
            }
        }
    }

    private static object[] SelectInAutoCAD(dynamic document, IntPtr window, string requestId, int limit, HashSet<string> allowedTypes)
    {
        dynamic selection = document.SelectionSets.Add("DaftarMarkazi_" + requestId);
        try
        {
            if (IsIconic(window)) ShowWindowAsync(window, 9);
            SetForegroundWindow(window);
            try
            {
                Console.Error.WriteLine("PICKING");
                if (allowedTypes.Count == 0) selection.SelectOnScreen();
                else {
                    // Same DXF group-0 filter as MetreCAD ssget, scoped to this pick.
                    var dxf = allowedTypes.Select(t => t == "LINEAR_DIMENSION" ? "DIMENSION" : t).Distinct().ToArray();
                    selection.SelectOnScreen(new short[] { 0 }, new object[] { String.Join(",", dxf) });
                }
            }
            catch (COMException error)
            {
                if (IsDisconnectedOrBusy(error)) throw;
                return null;
            }
            Console.Error.WriteLine("EXTRACTING");
            return WithSelectionRetry(() => ReadSelection((object)selection, limit));
        }
        finally {
            // Closing the CAD process while selecting can also invalidate the set.
            // Do not replace the original cancellation/disconnect with cleanup failure.
            try { WithSelectionRetry(() => { selection.Delete(); return true; }); }
            catch (COMException error) { if (!IsDisconnected(error)) throw; }
        }
    }

    private static bool IsBusy(COMException error)
    {
        return error.ErrorCode == unchecked((int)0x80010001) || error.ErrorCode == unchecked((int)0x8001010A);
    }

    private static bool IsDisconnectedOrBusy(COMException error)
    {
        return IsBusy(error) || IsDisconnected(error);
    }

    private static bool IsDisconnected(COMException error)
    {
        return error.ErrorCode == unchecked((int)0x80010108)
            || error.ErrorCode == unchecked((int)0x800706BA) || error.ErrorCode == unchecked((int)0x800706BE);
    }

    private static string ComFailureCode(COMException error)
    {
        if (IsBusy(error)) return "BUSY";
        if (IsDisconnected(error)) return "READ_FAILED";
        return "COM_UNAVAILABLE";
    }

    private static string Identity(string fullName, long application, long document)
    {
        using (var sha = SHA256.Create())
        {
            var input = fullName.ToUpperInvariant() + "|" + application + "|" + document;
            return BitConverter.ToString(sha.ComputeHash(Encoding.UTF8.GetBytes(input))).Replace("-", "");
        }
    }

    // Read associative boundary curves only; never create boundaries or modify the drawing.
    // The result is total perimeter of all loops, including islands, NOT wall-axis length.
    private static double HatchBoundaryLength(object value)
    {
        dynamic hatch = value;
        if (!(bool)hatch.AssociativeHatch) throw new InvalidOperationException();
        int count = hatch.NumberOfLoops;
        if(count < 1 || count > 64) throw new InvalidOperationException();
        double total = 0; var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        for(short i=0;i<count;i++) {
            object raw=null; hatch.GetLoopAt(i,ref raw);
            var arr=raw as Array; var edges=arr==null?new[]{raw}:arr.Cast<object>().ToArray();
            if(edges.Length<1||edges.Length>512)throw new InvalidOperationException();
            foreach(var edge in edges) {
                if(edge==null||!Marshal.IsComObject(edge))throw new InvalidOperationException();
                dynamic e=edge; string handle=(string)e.Handle;
                if(!seen.Add(handle))throw new InvalidOperationException();
                double n;
                switch(CanonicalType((string)e.ObjectName)) {
                    case "LINE": case "LWPOLYLINE": case "POLYLINE": n=(double)e.Length;break;
                    case "ARC": n=(double)e.ArcLength;break;
                    case "CIRCLE": n=(double)e.Circumference;break;
                    case "REGION": n=(double)e.Perimeter;break;
                    default:throw new InvalidOperationException();
                }
                if(Double.IsNaN(n)||Double.IsInfinity(n)||n<=0)throw new InvalidOperationException();total+=n;
            }
        }
        if(Double.IsNaN(total)||Double.IsInfinity(total)||total<=0)throw new InvalidOperationException();return total;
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
