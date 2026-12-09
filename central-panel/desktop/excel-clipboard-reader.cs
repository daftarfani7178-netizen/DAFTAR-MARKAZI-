using System;
using System.IO;
using System.Text;
using System.Web.Script.Serialization;
using System.Windows.Forms;

internal static class ExcelClipboardReader
{
    private const int Limit = 2 * 1024 * 1024;

    [STAThread]
    private static int Main()
    {
        try
        {
            var data = Clipboard.GetDataObject();
            if (data == null || !data.GetDataPresent("XML Spreadsheet", false)) return 0;
            var xml = Read(data, "XML Spreadsheet");
            if (xml.Length == 0) return 0;
            var text = Read(data, DataFormats.UnicodeText);
            var html = Read(data, DataFormats.Html);
            var serializer = new JavaScriptSerializer { MaxJsonLength = 12 * Limit };
            Console.OutputEncoding = new UTF8Encoding(false);
            Console.WriteLine(serializer.Serialize(new { text, html, xml }));
            return 0;
        }
        catch (System.Runtime.InteropServices.ExternalException)
        {
            return 1;
        }
    }

    private static string Read(IDataObject data, string format)
    {
        var value = data.GetData(format, false);
        var text = value as string;
        var bytes = value as MemoryStream;
        if (bytes != null)
        {
            if (bytes.Length > Limit) return "";
            using (var reader = new StreamReader(bytes, new UTF8Encoding(false), true, 1024, true))
                text = reader.ReadToEnd().TrimEnd('\0');
        }
        return text == null ? "" : text.Substring(0, Math.Min(text.Length, Limit + 1));
    }
}
