'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),{execFile}=require('node:child_process');
const {readOfficeZip}=require('./office-font.cjs');
const MAX=16*1024*1024;
const extensions={docx:['docx','dotx','doc','dot','docm','dotm','rtf','odt','ott'],xlsx:['xlsx','xltx','xls','xlt','xlsm','xltm','xlsb','ods','ots'],pdf:['pdf','png','jpg','jpeg']};
const documentExtensions=['docx','xlsx','pdf'];
const normalizable=new Set(['docx','dotx','xlsx','xltx']);
const nativeOnlyMessage='این فرمت در کتابخانه محفوظ است؛ برای حفظ ساختار و ماکروها، کپی آن را در برنامه اصلی باز کنید. برای تکمیل و پیش‌نمایش داخلی، یک نسخه DOCX یا XLSX بدون ماکرو ذخیره و وارد کنید.';
const kindOf=ext=>Object.keys(extensions).find(k=>extensions[k].includes(ext));
function imageDimensions(bytes,ext){
 if(ext==='png'){
  if(bytes.length<24||!bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||bytes.toString('ascii',12,16)!=='IHDR')throw Error('تصویر PNG معتبر نیست.');
  return [bytes.readUInt32BE(16),bytes.readUInt32BE(20)];
 }
 if(bytes.length<4||bytes.readUInt16BE(0)!==0xffd8)throw Error('تصویر JPEG معتبر نیست.');
 let at=2;while(at+4<=bytes.length){
  if(bytes[at++]!==255)break;while(at<bytes.length&&bytes[at]===255)at++;
  const marker=bytes[at++];if(marker===0xd9||marker===0xda)break;
  if(marker===0x01||marker>=0xd0&&marker<=0xd7)continue;
  if(at+2>bytes.length)break;const length=bytes.readUInt16BE(at);if(length<2||at+length>bytes.length)break;
  if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)&&length>=8)return [bytes.readUInt16BE(at+5),bytes.readUInt16BE(at+3)];
  at+=length;
 }
 throw Error('ابعاد تصویر JPEG معتبر نیست.');
}
function validateTemplate(bytes,kind,ext,nativeImage){
 if(!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>MAX||kindOf(ext)!==kind)throw Error('نوع یا حجم قالب معتبر نیست (حداکثر ۱۶ مگابایت).');
 if(kind==='docx'||kind==='xlsx'){
  if(['doc','dot','xls','xlt'].includes(ext)){
   if(bytes.length<512||!bytes.subarray(0,8).equals(Buffer.from('d0cf11e0a1b11ae1','hex')))throw Error('ساختار فایل باینری Office معتبر نیست.');
   const hasStream=name=>bytes.includes(Buffer.from(name+'\0','utf16le'));
   if(kind==='docx'?!hasStream('WordDocument'):!(hasStream('Workbook')||hasStream('Book')))throw Error('نوع سند باینری Office با پسوند سازگار نیست.');
   return {nativeOnly:true};
  }
  if(ext==='rtf'){if(!/^\{\\rtf[1-9]/.test(bytes.subarray(0,16).toString('ascii')))throw Error('فایل RTF معتبر نیست.');return {nativeOnly:true}}
  if(['odt','ott','ods','ots'].includes(ext)){
   const entries=readOfficeZip(bytes,{opaque:true,openDocument:true}),mime=entries.find(e=>e.name==='mimetype')?.data.toString('ascii'),expected='application/vnd.oasis.opendocument.'+(kind==='docx'?'text':'spreadsheet')+(['ott','ots'].includes(ext)?'-template':'');
   if(mime!==expected||!entries.some(e=>e.name==='content.xml'))throw Error('محتوای OpenDocument با پسوند سازگار نیست.');return {nativeOnly:true};
  }
  const entries=readOfficeZip(bytes,{opaque:true}),names=new Set(entries.map(e=>e.name));
  if(kind==='docx'&&!names.has('word/document.xml')||kind==='xlsx'&&!names.has(ext==='xlsb'?'xl/workbook.bin':'xl/workbook.xml'))throw Error('محتوای فایل با نوع قالب سازگار نیست.');
  const manifest=entries.find(e=>e.name==='[Content_Types].xml').data.toString('utf8');
  const active=entries.some(e=>/(?:^|\/)_xmlsignatures\/|vbaProject\.bin$|activeX\/|macrosheets\//i.test(e.name))||/macroEnabled|vbaProject/i.test(manifest);
  if(!normalizable.has(ext)||active)return {nativeOnly:true};
  if(entries.some(e=>/\.(?:xml|rels)$/i.test(e.name)&&/<!DOCTYPE|<!ENTITY/i.test(e.data.toString('utf8'))))throw Error('ساختار XML قالب معتبر نیست.');
  const sources=entries.filter(e=>kind==='docx'?/^word\/(?:document|header\d*|footer\d*)\.xml$/.test(e.name):e.name==='xl/sharedStrings.xml'||/^xl\/worksheets\/sheet\d+\.xml$/.test(e.name));
  const text=sources.map(e=>e.data.toString('utf8').replace(/<[^>]+>/g,'')).join('\n');
  const hasBody=text.includes('{{متن}}'),hasTokens=/\{\{(?:شماره|تاریخ|موضوع|گیرنده|گیرنده‌عطف|ساعت|نوع|پروژه|رشته|محل|شرکت|واحد|امضا|سمت|اولویت|پیوست|رونوشت|متن)\}\}/.test(text);
  // Static XLSX templates may be uploaded; export requires a token or saved mapping.
  return {hasBody,hasTokens};
 }
 if(ext==='pdf'){
  if(!/^%PDF-\d\.\d/.test(bytes.subarray(0,16).toString('ascii'))||!bytes.subarray(Math.max(0,bytes.length-2048)).includes(Buffer.from('%%EOF')))throw Error('فایل PDF معتبر نیست.');
  return {};
 }
 const [w,h]=imageDimensions(bytes,ext);
 if(!w||!h||w>6000||h>6000||w*h>16000000)throw Error('ابعاد تصویر سربرگ بیش از حد مجاز است.');
 if(nativeImage){const image=nativeImage.createFromBuffer(bytes);if(image.isEmpty())throw Error('تصویر سربرگ قابل خواندن نیست.')}
 return {};
}
// Work on a document package, not a renamed template. Original bytes remain in the library.
function normalizeOfficeTemplate(bytes,kind,ext,zip){
 const v=validateTemplate(bytes,kind,ext);if(v.nativeOnly)throw Error(nativeOnlyMessage);
 if(ext===kind)return bytes;
 if(!['dotx','xltx'].includes(ext))throw Error(nativeOnlyMessage);
 const entries=readOfficeZip(bytes),manifest=entries.find(e=>e.name==='[Content_Types].xml');
 const base='application/vnd.openxmlformats-officedocument.'+(kind==='docx'?'wordprocessingml.':'spreadsheetml.');
 const before=base+'template.main+xml',after=base+(kind==='docx'?'document':'sheet')+'.main+xml',xml=manifest.data.toString('utf8');
 if(!xml.includes(before))throw Error('نوع محتوای قالب Office با پسوند سازگار نیست.');
 manifest.data=Buffer.from(xml.replace(before,after));
 return zip(entries);
}
// Windows' built-in PDF renderer, restricted to the selected, copied first page.
// No script execution-policy changes, executable loading inside Office, or shell interpolation.
const renderScript=`
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$storage=[Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime]
$pdfType=[Windows.Data.Pdf.PdfDocument,Windows.Data.Pdf,ContentType=WindowsRuntime]
$null=[Windows.Data.Pdf.PdfPageRenderOptions,Windows.Data.Pdf,ContentType=WindowsRuntime]
$null=[Windows.Storage.Streams.InMemoryRandomAccessStream,Windows.Storage.Streams,ContentType=WindowsRuntime]
$null=[Windows.Storage.Streams.DataReader,Windows.Storage.Streams,ContentType=WindowsRuntime]
$null=[Windows.Graphics.Imaging.BitmapEncoder,Windows.Graphics.Imaging,ContentType=WindowsRuntime]
$methods=[System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 }
$generic=$methods | Where-Object { $_.IsGenericMethodDefinition -and $_.GetGenericArguments().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq ('IAsyncOperation' + [char]96 + '1') } | Select-Object -First 1
$actionMethod=$methods | Where-Object { -not $_.IsGenericMethod -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction' } | Select-Object -First 1
if(-not $generic -or -not $actionMethod){throw 'Windows PDF async runtime unavailable'}
function Await-Result($operation,[type]$resultType){
 $task=$generic.MakeGenericMethod($resultType).Invoke($null,@($operation))
 return $task.GetAwaiter().GetResult()
}
$file=Await-Result ($storage::GetFileFromPathAsync($env:DM_PDF_INPUT)) $storage
$pdf=Await-Result ($pdfType::LoadFromFileAsync($file)) $pdfType
if($pdf.PageCount -lt 1 -or $pdf.IsPasswordProtected){throw 'PDF empty or encrypted'}
$index=[int]$env:DM_PDF_PAGE
if($index -lt 0 -or $index -ge $pdf.PageCount){throw 'PDF page out of range'}
$page=$pdf.GetPage([uint32]$index)
$stream=[Windows.Storage.Streams.InMemoryRandomAccessStream,Windows.Storage.Streams,ContentType=WindowsRuntime]::new()
try{
 $options=[Windows.Data.Pdf.PdfPageRenderOptions,Windows.Data.Pdf,ContentType=WindowsRuntime]::new()
 $width=[double]$page.Size.Width;$height=[double]$page.Size.Height
 if($width -le 0 -or $height -le 0 -or $width/$height -gt 4 -or $height/$width -gt 4){throw 'Invalid PDF page size'}
 $scale=[Math]::Min(1240/$width,1754/$height)
 $options.DestinationWidth=[uint32][Math]::Max(1,[Math]::Round($width*$scale))
 $options.DestinationHeight=[uint32][Math]::Max(1,[Math]::Round($height*$scale))
 $options.BitmapEncoderId=[Windows.Graphics.Imaging.BitmapEncoder,Windows.Graphics.Imaging,ContentType=WindowsRuntime]::PngEncoderId
 $task=$actionMethod.Invoke($null,@($page.RenderToStreamAsync($stream,$options)))
 $task.GetAwaiter().GetResult()
 if($stream.Size -lt 24 -or $stream.Size -gt 16777216){throw 'Invalid raster size'}
 $reader=[Windows.Storage.Streams.DataReader,Windows.Storage.Streams,ContentType=WindowsRuntime]::new($stream.GetInputStreamAt(0))
 try{
  $count=Await-Result ($reader.LoadAsync([uint32]$stream.Size)) ([uint32])
  if($count -ne $stream.Size){throw 'Incomplete raster'}
  $bytes=[byte[]]::new([int]$count)
  $reader.ReadBytes($bytes)
  [IO.File]::WriteAllBytes($env:DM_PDF_OUTPUT,$bytes)
 }finally{$reader.Dispose()}
}finally{$stream.Dispose();$page.Dispose()}
`;
async function rasterizePdf(input,output,page=0){
 if(!Number.isInteger(page)||page<0||page>=200)throw Error('شماره صفحه معتبر نیست.');
 if(process.platform!=='win32')throw Error('قالب PDF مستقیم در این سیستم پشتیبانی نمی‌شود؛ تصویر PNG یا JPG سربرگ را وارد کنید.');
 const exe=path.join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe');
 const command=Buffer.from(renderScript,'utf16le').toString('base64');
 try{
  await new Promise((resolve,reject)=>execFile(exe,['-NoLogo','-NoProfile','-NonInteractive','-EncodedCommand',command],{windowsHide:true,timeout:25000,maxBuffer:128*1024,env:{...process.env,DM_PDF_INPUT:input,DM_PDF_OUTPUT:output,DM_PDF_PAGE:String(page)}},(e,stdout,stderr)=>e?reject(Error((stderr||e.message).slice(0,2000))):resolve()));
  const stat=await fs.stat(output);if(!stat.isFile()||stat.size>MAX)throw Error('Invalid raster');
  const bytes=await fs.readFile(output);validateTemplate(bytes,'pdf','png');return bytes;
 }catch(e){await fs.rm(output,{force:true}).catch(()=>{});throw Error('تبدیل صفحه اول قالب PDF ناموفق بود. از PDF بدون رمز یا تصویر سربرگ استفاده کنید. ('+String(e.message).slice(0,220)+')')}
}
module.exports={MAX,extensions,documentExtensions,nativeOnlyMessage,kindOf,validateTemplate,normalizeOfficeTemplate,imageDimensions,rasterizePdf};
