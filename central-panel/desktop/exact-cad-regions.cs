using System;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.InteropServices;

internal sealed class CadAreaSource
{
    internal string Handle, Type;
    internal object Entity;
    internal double Area;
}

// ObjectDBX owns every temporary boundary and region. Never transform, erase,
// or call Boolean or AddRegion on objects from the user's drawing.
internal sealed class CadRegionWorkspace : IDisposable
{
    private const int UnionOperation = 0;
    private const int SubtractOperation = 2;
    private readonly object database, space, document;
    private double? elevation;

    internal CadRegionWorkspace(object application, object sourceDocument)
    {
        database = ((dynamic)application).GetInterfaceObject("ObjectDBX.AxDbDocument.24");
        space = ((dynamic)database).ModelSpace;
        document = sourceDocument;
    }

    internal object Measure(List<CadAreaSource> sources, HashSet<string> openings)
    {
        if (sources.Count > 64 || openings.Count >= sources.Count
            || openings.Any(h => !sources.Any(s => String.Equals(s.Handle, h, StringComparison.OrdinalIgnoreCase))))
            throw new InvalidOperationException("Opening selection or region limit");
        object outer = null, holes = null;
        foreach (var source in sources)
        {
            object region = source.Type == "HATCH" ? ConvertHatch(source.Entity) : ConvertBoundary(source.Entity, source.Type);
            if (!Near(Area(region), source.Area)) throw new InvalidOperationException("Region differs from source CAD area");
            CheckPlane(region);
            if (openings.Contains(source.Handle)) holes = Union(holes, region);
            else outer = Union(outer, region);
        }
        var outerArea = Area(outer);
        var openingArea = holes == null ? 0 : Area(holes);
        var netArea = holes == null ? outerArea : Subtract(outer, holes);
        return new {
            method = "cad-boolean-net", handles = sources.Select(s => s.Handle).ToArray(),
            openingHandles = openings.OrderBy(h => h).ToArray(), netArea, outerArea, openingArea
        };
    }

    private object ConvertBoundary(object entity, string type)
    {
        var copies = Clone(new[] { entity });
        if (type == "REGION") return copies[0];
        return BuildLoop(copies);
    }

    private object ConvertHatch(dynamic hatch)
    {
        int count = hatch.NumberOfLoops;
        if (count < 1 || count > 16) throw new InvalidOperationException("Hatch loop limit");
        var regions = new List<object>();
        for (short i = 0; i < count; i++)
        {
            object raw = null;
            hatch.GetLoopAt(i, ref raw);
            var array = raw as Array;
            var edges = array == null ? new[] { raw } : array.Cast<object>().ToArray();
            if (edges.Length < 1 || edges.Length > 128 || edges.Any(o => o == null || !Marshal.IsComObject(o)))
                throw new InvalidOperationException("Hatch boundary objects unavailable");
            var copied = Clone(edges);
            var region = copied.Length == 1 && (string)((dynamic)copied[0]).ObjectName == "AcDbRegion"
                ? copied[0] : BuildLoop(copied);
            CheckPlane(region);
            regions.Add(region);
        }
        var ordered = regions.OrderByDescending(Area).ToArray();
        var sizes = ordered.Select(Area).ToArray();
        var levels = new int[ordered.Length];
        for (int i = 1; i < ordered.Length; i++)
        {
            for (int j = 0; j < i; j++)
            {
                double union = Area(Union(((dynamic)ordered[j]).Copy(), ((dynamic)ordered[i]).Copy()));
                if (Near(union, sizes[j]) && !Near(sizes[i], sizes[j])) levels[i]++;
                else if (!Near(union, sizes[j] + sizes[i])) throw new InvalidOperationException("Intersecting hatch loops");
            }
        }
        object filled = null;
        for (int i = 0; i < ordered.Length; i++)
        {
            if (levels[i] % 2 == 0) filled = Union(filled, ordered[i]);
            else if (Subtract(filled, ordered[i]) == 0) throw new InvalidOperationException("Degenerate hatch");
        }
        return filled;
    }

    private object[] Clone(object[] entities)
    {
        var copied = (Array)((dynamic)document).CopyObjects(Wrap(entities), space);
        if (copied.Length != entities.Length) throw new InvalidOperationException("Incomplete CAD clone");
        return copied.Cast<object>().ToArray();
    }

    private object BuildLoop(object[] edges)
    {
        var regions = (Array)((dynamic)space).AddRegion(Wrap(edges));
        if (regions.Length != 1) throw new InvalidOperationException("Invalid or ambiguous CAD loop");
        return regions.GetValue(0);
    }

    private static DispatchWrapper[] Wrap(object[] entities)
    {
        return entities.Select(e => new DispatchWrapper(e)).ToArray();
    }

    private static object Union(object first, object second)
    {
        if (first == null) return second;
        var a = Area(first);
        var b = Area(second);
        ((dynamic)first).Boolean(UnionOperation, second);
        var actual = Area(first);
        if ((actual < Math.Max(a, b) && !Near(actual, Math.Max(a, b))) || (actual > a + b && !Near(actual, a + b)))
            throw new InvalidOperationException("Invalid CAD union");
        return first;
    }

    private static double Subtract(object outer, object holes)
    {
        var gross = Area(outer);
        var deducted = Area(holes);
        var containment = Area(Union(((dynamic)outer).Copy(), ((dynamic)holes).Copy()));
        if (!Near(containment, gross)) throw new InvalidOperationException("Opening outside outer region");
        if (Near(gross, deducted)) return 0;
        ((dynamic)outer).Boolean(SubtractOperation, holes);
        var net = Area(outer);
        if (!Near(net, gross - deducted)) throw new InvalidOperationException("Invalid CAD subtraction");
        return net;
    }

    private void CheckPlane(dynamic region)
    {
        var normal = (Array)region.Normal;
        object min, max;
        region.GetBoundingBox(out min, out max);
        var low = (double)((Array)min).GetValue(2);
        var high = (double)((Array)max).GetValue(2);
        if (Math.Abs((double)normal.GetValue(0)) > 1e-10 || Math.Abs((double)normal.GetValue(1)) > 1e-10
            || Math.Abs(high - low) > 1e-8 || (elevation.HasValue && Math.Abs(elevation.Value - low) > 1e-8))
            throw new InvalidOperationException("Regions must share a horizontal plane");
        elevation = low;
    }

    private static double Area(dynamic region)
    {
        double value = region.Area;
        if (Double.IsNaN(value) || Double.IsInfinity(value) || value <= 0)
            throw new InvalidOperationException("Invalid region area");
        return value;
    }

    private static bool Near(double a, double b)
    {
        return Math.Abs(a - b) <= 1e-8 * Math.Max(1e-6, Math.Max(Math.Abs(a), Math.Abs(b)));
    }

    public void Dispose()
    {
        Marshal.ReleaseComObject(space);
        Marshal.ReleaseComObject(database);
    }
}
