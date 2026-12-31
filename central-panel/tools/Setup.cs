using System;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Text;
[assembly: System.Reflection.AssemblyProduct("Daftar Markazi")]
[assembly: System.Reflection.AssemblyInformationalVersion("PANEL_VERSION")]
class Setup {
 static int Main() {
  AppContext.SetSwitch("Switch.System.IO.UseLegacyPathHandling",false);
  AppContext.SetSwitch("Switch.System.IO.BlockLongPaths",false);
  return Install();
 }
 static int Install() {
  try {
   var home=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"DaftarMarkazi","Panel");
   Directory.CreateDirectory(home);
   if((File.GetAttributes(home)&FileAttributes.ReparsePoint)!=0)throw new IOException("Linked install directory");
   var name="release-"+Guid.NewGuid().ToString("N");
   var dir=Path.Combine(home,name);
   var launcher=Path.Combine(home,"launch.cmd");
   var previous="-";
   if(File.Exists(launcher)){
    var match=System.Text.RegularExpressions.Regex.Match(File.ReadAllText(launcher),@"^@rem (release-[a-zA-Z0-9]+) ");
    if(!match.Success)throw new IOException("Unknown launcher");
    previous=match.Groups[1].Value;
   }
   using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("payload")){
    using(var sha=System.Security.Cryptography.SHA256.Create())
     if(BitConverter.ToString(sha.ComputeHash(stream)).Replace("-","")!="PAYLOAD_HASH")throw new IOException("Invalid payload");
    stream.Position=0;
    var root=dir.StartsWith(@"\\") ? @"\\?\UNC\"+dir.Substring(2) : @"\\?\"+dir;
    using(var archive=new ZipArchive(stream,ZipArchiveMode.Read)){
     foreach(var entry in archive.Entries){
      var relative=entry.FullName.Replace('/','\\');
      foreach(var part in relative.TrimEnd('\\').Split('\\'))
       if(part.Length==0||part.EndsWith(".")||part.EndsWith(" ")||part.Contains(":"))throw new IOException("Invalid entry");
      var target=root+"\\"+relative;
      Directory.CreateDirectory(target.Substring(0,target.LastIndexOf('\\')));
      if(!relative.EndsWith("\\"))entry.ExtractToFile(target,false);
     }
    }
   }
   var temp=Path.Combine(home,name+".tmp");
   File.WriteAllText(temp,"@rem "+name+" "+previous+"\r\n@echo off\r\ncd /d \"%~dp0"+name+"\\central-panel\" || exit /b 1\r\nstart \"\" \"node_modules\\electron\\dist\\electron.exe\" .\r\n",Encoding.ASCII);
   if(File.Exists(launcher))File.Replace(temp,launcher,null);else File.Move(temp,launcher);
   Console.WriteLine(launcher);
   return 0;
  }catch(Exception e){Console.Error.WriteLine(e.Message);return 1;}
 }
}
