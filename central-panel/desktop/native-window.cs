using System;
using System.Runtime.InteropServices;

internal static class NativeWindow
{
    [DllImport("user32.dll")] static extern bool SetLayeredWindowAttributes(IntPtr window, uint color, byte alpha, uint flags);
    [DllImport("user32.dll", SetLastError=true)] static extern IntPtr SetParent(IntPtr child, IntPtr parent);
    [DllImport("user32.dll")] static extern IntPtr GetParent(IntPtr window);
    [DllImport("user32.dll")] static extern bool IsWindow(IntPtr window);
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr window, int index);
    [DllImport("user32.dll", SetLastError=true)] static extern int SetWindowLong(IntPtr window, int index, int value);
    [DllImport("user32.dll", SetLastError=true)] static extern bool SetWindowPos(IntPtr window, IntPtr after, int x, int y, int width, int height, uint flags);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr window, int command);
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr window, uint message, IntPtr wParam, IntPtr lParam);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);

    static int Main(string[] args)
    {
        try {
            var child = new IntPtr(long.Parse(args[1]));
            var parent = new IntPtr(long.Parse(args[2]));
            uint process;
            GetWindowThreadProcessId(child, out process);
            if (!IsWindow(child) || process != uint.Parse(args[3])) return 2;
            if (args[0] == "close") return PostMessage(child, 0x10, IntPtr.Zero, IntPtr.Zero) ? 0 : 3;
            if (args[0] == "hide") { ShowWindow(child, 0); return 0; }
            if (!IsWindow(parent)) return 2;
            if (args[0] == "attach") {
                int style = GetWindowLong(child, -16);
                SetWindowLong(child, -16, (style & ~unchecked((int)0x80CF0000)) | 0x40000000 | 0x04000000);
                SetParent(child, parent);
                if (GetParent(child) != parent) return 4;
                // Qt paints a raster surface which Chromium otherwise covers.
                if (args.Length > 8 && args[8] == "coupler") {
                    SetWindowLong(child, -20, GetWindowLong(child, -20) | 0x80000);
                    if (!SetLayeredWindowAttributes(child, 0, 255, 2)) return 6;
                }
            }
            if (GetParent(child) != parent) return 4;
            return SetWindowPos(child, IntPtr.Zero, int.Parse(args[4]), int.Parse(args[5]),
                int.Parse(args[6]), int.Parse(args[7]), 0x0010 | 0x0040 | 0x0020) ? 0 : 5;
        } catch (Exception error) { Console.Error.WriteLine(error.Message); return 1; }
    }
}
