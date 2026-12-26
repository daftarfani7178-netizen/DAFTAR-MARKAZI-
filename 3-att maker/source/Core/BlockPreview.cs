using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;

namespace AttributeMakerApp.Core
{
    internal static class BlockPreview
    {
        // Render the actual AutoCAD metafile at its native aspect ratio and trim white margins.
        public static void RenderPng(string metafilePath, string pngPath, bool darkBackground = false)
        {
            using (var source = Image.FromFile(metafilePath))
            {
                double scale = 900.0 / Math.Max(source.Width, source.Height);
                int width = Math.Max(1, (int)Math.Round(source.Width * scale));
                int height = Math.Max(1, (int)Math.Round(source.Height * scale));
                using (var canvas = new Bitmap(width, height))
                {
                    using (var graphics = Graphics.FromImage(canvas))
                    {
                        graphics.Clear(darkBackground ? Color.FromArgb(17, 24, 39) : Color.White);
                        graphics.DrawImage(source, 0, 0, width, height);
                    }
                    int left = width, top = height, right = -1, bottom = -1;
                    for (int y = 0; y < height; y++)
                        for (int x = 0; x < width; x++)
                        {
                            Color pixel = canvas.GetPixel(x, y);
                            if (darkBackground ? (pixel.R == 17 && pixel.G == 24 && pixel.B == 39)
                                               : (pixel.R >= 248 && pixel.G >= 248 && pixel.B >= 248)) continue;
                            left = Math.Min(left, x); right = Math.Max(right, x);
                            top = Math.Min(top, y); bottom = Math.Max(bottom, y);
                        }
                    if (right < left || bottom < top)
                        throw new InvalidOperationException("AutoCAD returned an empty preview.");
                    var rectangle = Rectangle.FromLTRB(Math.Max(0, left - 12), Math.Max(0, top - 12),
                        Math.Min(width, right + 13), Math.Min(height, bottom + 13));
                    using (var cropped = canvas.Clone(rectangle, PixelFormat.Format24bppRgb))
                        cropped.Save(pngPath, ImageFormat.Png);
                }
            }
        }
    }
}
