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
    [DllImport("user32.dll")] static extern int SetWindowRgn(IntPtr window, IntPtr region, bool redraw);
    [DllImport("gdi32.dll")] static extern IntPtr CreateRectRgn(int left, int top, int right, int bottom);
    [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr obj);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr window, int command);
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr window, uint message, IntPtr wParam, IntPtr lParam);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);

    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr window, int attribute, ref int value, int size);
    [DllImport("dwmapi.dll")] static extern int DwmExtendFrameIntoClientArea(IntPtr window, ref Margins margins);
    [StructLayout(LayoutKind.Sequential)] struct Margins { public int Left, Right, Top, Bottom; }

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
                // A hosted HWND has no desktop non-client frame.
                int disabled = 1;
                DwmSetWindowAttribute(child, 2, ref disabled, sizeof(int));
                var margins = new Margins();
                DwmExtendFrameIntoClientArea(child, ref margins);
                // Qt paints a raster surface which Chromium otherwise covers.
                if (args.Length > 8 && args[8] == "coupler") {
                    SetWindowLong(child, -20, GetWindowLong(child, -20) | 0x80000);
                    if (!SetLayeredWindowAttributes(child, 0, 255, 2)) return 6;
                }
            }
            if (GetParent(child) != parent) return 4;
            int width = int.Parse(args[6]), height = int.Parse(args[7]);
            if (!SetWindowPos(child, IntPtr.Zero, int.Parse(args[4]), int.Parse(args[5]), width, height, 0x0010 | 0x0040)) return 5;
            // Clip native paint to the actual Electron viewport, including on DPI changes.
            IntPtr region = CreateRectRgn(0, 0, width, height);
            if (region == IntPtr.Zero) return 7;
            if (SetWindowRgn(child, region, true) == 0) { DeleteObject(region); return 7; }
            return 0;
        } catch (Exception error) { Console.Error.WriteLine(error.Message); return 1; }
    }
}
