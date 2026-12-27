using System;
using System.Collections.Generic;
using System.Reflection;
using AttributeMakerApp.Ac;

class LabelRowChecks
{
    static void Main()
    {
        var method = typeof(Acad).GetMethod("NextRowBox", BindingFlags.Static | BindingFlags.NonPublic);
        var obstacles = new List<double[]> { new[] { 4d, 2d, 6d, 4d }, new[] { 9d, 2d, 10d, 4d } };
        var box = (double[])method.Invoke(null, new object[] { new[] { 0d, 2d, 3d, 4d }, 2d, 2d, 1d, obstacles });
        if (box[0] != 11 || box[1] != 2 || box[2] != 13 || box[3] != 4)
            throw new Exception("Labels did not stay in one row while avoiding obstacles.");
        var next = (double[])method.Invoke(null, new object[] { box, 2d, 2d, 1d, new List<double[]>() });
        if (next[0] != 14 || next[1] != 2) throw new Exception("Next label was not placed beside the preceding label.");
        Console.WriteLine("Label row checks passed");
    }
}
