import {execFileSync} from 'node:child_process';
import {existsSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';

const framework=path.join(process.env.SystemRoot||'C:\\Windows','Microsoft.NET','Framework64','v4.0.30319');
const compiler=path.join(framework,'csc.exe');
const desktop=fileURLToPath(new URL('../desktop/',import.meta.url));

if(process.platform==='win32'&&existsSync(compiler)){
 test('CAD rebar blocks keep line geometry when they contain attribute definitions',()=>{
  const dir=mkdtempSync(path.join(tmpdir(),'dm-cad-figure-test-'));
  try{
   const source=path.join(dir,'CadFigureTest.cs'),output=path.join(dir,'CadFigureTest.exe');
   writeFileSync(source,`using System;
using System.Collections.Generic;
using System.Dynamic;
using System.Reflection;
using System.Runtime.InteropServices;

internal static class CadFigureTest
{
    private static object Values(params object[] pairs)
    {
        IDictionary<string, object> values = new ExpandoObject();
        for (int i = 0; i < pairs.Length; i += 2)
            values.Add((string)pairs[i], pairs[i+1]);
        return values;
    }

    private static int Main()
    {
        var zero = new double[] {0, 0, 0};
        var normal = new double[] {0, 0, 1};
        var parts = new object[] {
            Values("Visible", true, "ObjectName", "AcDbAttributeDefinition"),
            Values("Visible", true, "ObjectName", "AcDbLine",
                "StartPoint", zero, "EndPoint", new double[] {10, 0, 0})
        };
        var block = Values("IsXRef", false, "IsLayout", false, "Origin", zero, "Count", parts.Length,
            "Item", new Func<int, object>(i => parts[i]));
        var drawing = Values("Blocks", Values("Item", new Func<string, object>(name => block)));
        var rebar = Values("Name", "Rebar", "Normal", normal, "InsertionPoint", new double[] {2, 3, 0},
            "XScaleFactor", 1.0, "YScaleFactor", 1.0, "ZScaleFactor", 1.0, "Rotation", 0.0);
        var read = typeof(ExactCadReader).GetMethod("ReadBlockPaths", BindingFlags.NonPublic | BindingFlags.Static);
        var paths = (List<double[][]>)read.Invoke(null, new object[] {rebar, drawing});
        if (paths.Count != 1 || paths[0].Length != 2 ||
            paths[0][0][0] != 2 || paths[0][0][1] != 3 ||
            paths[0][1][0] != 12 || paths[0][1][1] != 3)
            throw new InvalidOperationException("Expected only the actual bar line at its inserted position.");
        var ellipse = Values("Visible", true, "ObjectName", "AcDbEllipse", "Normal", normal,
            "Center", zero, "MajorAxis", new double[] {4, 0, 0}, "MinorAxis", new double[] {0, 2, 0},
            "StartParameter", 0.0, "EndParameter", Math.PI / 2);
        var spline = Values("Visible", true, "ObjectName", "AcDbSpline", "Degree", 2,
            "ControlPoints", new double[] {1, 0, 0, 1, 1, 0, 0, 1, 0},
            "Knots", new double[] {0, 0, 0, 1, 1, 1}, "Weights", new double[] {1, Math.Sqrt(.5), 1});
        parts[0] = ellipse;
        parts[1] = spline;
        var curves = (List<double[][]>)read.Invoke(null, new object[] {rebar, drawing});
        if (curves.Count != 2) throw new InvalidOperationException("Expected both real CAD curves.");
        var end = curves[0][curves[0].Length-1];
        var midpoint = curves[1][curves[1].Length/2];
        if (Math.Abs(end[0] - 2) > 1e-8 || Math.Abs(end[1] - 5) > 1e-8 ||
            Math.Abs(midpoint[0] - 2 - Math.Sqrt(.5)) > 1e-8 ||
            Math.Abs(midpoint[1] - 3 - Math.Sqrt(.5)) > 1e-8)
            throw new InvalidOperationException("Expected ellipse axes and a rational quarter-circle midpoint.");
        var classify = typeof(ExactCadReader).GetMethod("ComFailureCode", BindingFlags.NonPublic | BindingFlags.Static);
        var faultCodes = new Dictionary<int,string> {
            {unchecked((int)0x800706BA), "READ_FAILED"}, {unchecked((int)0x80010108), "READ_FAILED"},
            {unchecked((int)0x80010001), "BUSY"}, {unchecked((int)0x80070005), "COM_UNAVAILABLE"}
        };
        foreach(var fault in faultCodes)
            if ((string)classify.Invoke(null, new object[] {new COMException(null, fault.Key)}) != fault.Value)
                throw new InvalidOperationException("COM failures must distinguish disconnects from unavailable or busy servers.");
        return 0;
    }
}
`);
   execFileSync(compiler,['/nologo','/target:exe','/main:CadFigureTest','/out:'+output,
    '/r:'+path.join(framework,'System.Web.Extensions.dll'),
    source,path.join(desktop,'exact-cad-reader.cs'),path.join(desktop,'exact-cad-regions.cs')],{windowsHide:true});
   execFileSync(output,[],{windowsHide:true});
  }finally{
   rmSync(dir,{force:true,recursive:true});
  }
 });
}
