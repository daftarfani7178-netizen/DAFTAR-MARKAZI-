const { app, BrowserWindow, ipcMain, dialog, Menu, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFile, spawn } = require('child_process');

let win = null;
let cadRun = null;
const CAD_REQUEST_MS = 180000;
function dropCadRun(run) { if (cadRun === run) cadRun = null; if (run?.dir) try { fs.rmSync(run.dir, {recursive:true,force:true}); } catch {} }
function readCadStatus(run) { try { return fs.readFileSync(run.statusPath,'utf8').replace(/^\uFEFF/,'').trim(); } catch { return null; } }

function createWindow() {
  win = new BrowserWindow({
    width: 1500,
    height: 920,
    minWidth: 1080,
    minHeight: 660,
    backgroundColor: '#F2F5F9',
    title: 'متره بتن — قالب، سطح و حجم',
    icon: path.join(__dirname, 'icon.ico'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false
    }
  });

  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, 'index.html'));

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

/* ---------- save xlsx ---------- */
ipcMain.handle('save-binary', async (e, { name, b64 }) => {
  const res = await dialog.showSaveDialog(win, {
    title: 'ذخیره فایل اکسل',
    defaultPath: path.join(app.getPath('documents'), name),
    filters: [{ name: 'Excel Workbook', extensions: ['xlsx'] }]
  });
  if (res.canceled || !res.filePath) return null;
  fs.writeFileSync(res.filePath, Buffer.from(b64, 'base64'));
  return res.filePath;
});

/* ---------- save project json ---------- */
ipcMain.handle('save-text', async (e, { name, text }) => {
  const res = await dialog.showSaveDialog(win, {
    title: 'ذخیره پروژه',
    defaultPath: path.join(app.getPath('documents'), name),
    filters: [{ name: 'Project JSON', extensions: ['json'] }]
  });
  if (res.canceled || !res.filePath) return null;
  fs.writeFileSync(res.filePath, '\ufeff' + text, 'utf8');
  return res.filePath;
});

/* ---------- open project json ---------- */
ipcMain.handle('open-text', async () => {
  const res = await dialog.showOpenDialog(win, {
    title: 'بازکردن پروژه',
    properties: ['openFile'],
    filters: [{ name: 'Project JSON', extensions: ['json'] }]
  });
  if (res.canceled || !res.filePaths.length) return null;
  const data = fs.readFileSync(res.filePaths[0], 'utf8').replace(/^\ufeff/, '');
  return { path: res.filePaths[0], data };
});

/* ---------- read the AutoCAD export file ---------- */
ipcMain.handle('read-cad', async () => {
  const run = cadRun;
  if (!run || Date.now() >= run.expires || !/^DONE\|/.test(readCadStatus(run)||'')) return null;
  try {
    const stat=fs.statSync(run.dataPath);
    if(!stat.isFile()||!stat.size||stat.size>4*1024*1024)return null;
    const buf=fs.readFileSync(run.dataPath);
    const encoding=(readCadStatus(run)||'').split('|')[3];
    let text;
    if(encoding==='UTF8')text=new TextDecoder('utf-8',{fatal:true}).decode(buf);
    else if(/^ANSI_125[0-8]$/.test(encoding||''))text=new TextDecoder('windows-'+encoding.slice(5),{fatal:true}).decode(buf);
    else if(buf.every(b=>b<128))text=buf.toString('ascii');
    else return null;
    if(!text.startsWith('TYPE|LAYER|LENGTH|AREA|NAME|ATTR'))return null;
    return {path:run.dataPath,text};
  } catch { return null; } finally { dropCadRun(run); }
});

/* ---------- export the LISP plugin ---------- */
ipcMain.handle('save-plugin', async () => {
  const src = path.join(__dirname, 'cad', 'MetreCAD.lsp');
  if (!fs.existsSync(src)) return null;
  const res = await dialog.showSaveDialog(win, {
    title: 'ذخیره پلاگین اتوکد',
    defaultPath: path.join(app.getPath('documents'), 'MetreCAD.lsp'),
    filters: [{ name: 'AutoLISP', extensions: ['lsp'] }]
  });
  if (res.canceled || !res.filePath) return null;
  fs.copyFileSync(src, res.filePath);
  return res.filePath;
});

/* ============================================================
   اتصال خودکار به اتوکد  (بدون APPLOAD)
   اتصال COM با LOAD عادی؛ بدون تغییر سیاست امنیتی AutoCAD.
   ============================================================ */
const PS_EXE = 'power' + 'shell.exe';

function runPS(script, timeout = 20000) {
  const b64 = Buffer.from(script, 'utf16le').toString('base64');
  return new Promise((resolve) => {
    execFile(
      PS_EXE,
      ['-NoProfile', '-NonInteractive', '-EncodedCommand', b64],
      { timeout, windowsHide: true, maxBuffer: 4 * 1024 * 1024 },
      (err, stdout, stderr) => {
        resolve({
          err: err ? String(err.message || err) : null,
          out: String(stdout || '').trim(),
          errOut: String(stderr || '').trim()
        });
      }
    );
  });
}

const PING_SCRIPT = [
  "$ProgressPreference = 'SilentlyContinue'",
  "$ErrorActionPreference = 'Stop'",
  "$acad = $null",
  "if (@(Get-Process acad -ErrorAction SilentlyContinue | Where-Object { $_.SessionId -eq [Diagnostics.Process]::GetCurrentProcess().SessionId }).Count -gt 1) { Write-Output 'MULTIPLE_CAD_INSTANCES'; exit 0 }",
  "try { $acad = [Runtime.InteropServices.Marshal]::GetActiveObject('AutoCAD.Application') } catch { Write-Output 'NOACAD'; exit 0 }",
  "$ver = ''",
  "try { $ver = $acad.Version } catch { }",
  "try { $doc = $acad.ActiveDocument; Write-Output ('OK|' + $ver + '|' + $doc.Name + '|' + $acad.HWND + '|' + $doc.HWND) } catch { Write-Output ('BUSY|' + $ver) }"
].join('\r\n');

function buildSendScript(lspPath, modes, statusPath, sentPath, dataPath, selectMode, identity) {
  const psPath = value => value.replace(/\\/g, '/').replace(/'/g, "''");
  const lsp = psPath(lspPath);
  const st = psPath(statusPath);
  const sn = psPath(sentPath);
  const data = psPath(dataPath);
  if(!/^\d+\|\d+$/.test(identity))throw Error('Invalid CAD identity');
  const [appWindow,docWindow]=identity.split('|');

  const lines = [
    "$ProgressPreference = 'SilentlyContinue'",
    "$ErrorActionPreference = 'Continue'",
    "function WriteSt($v) { Set-Content -LiteralPath '" + st + "' -Value $v -Encoding ASCII -ErrorAction SilentlyContinue }",
    "$acad = $null",
    "for ($i = 0; $i -lt 10; $i++) { try { $acad = [Runtime.InteropServices.Marshal]::GetActiveObject('AutoCAD.Application'); break } catch { Start-Sleep -Milliseconds 400 } }",
    "if ($acad -eq $null) { WriteSt 'FAIL|NOACAD'; exit 0 }",
    "$doc = $null",
    "for ($i = 0; $i -lt 10; $i++) { try { $doc = $acad.ActiveDocument; break } catch { Start-Sleep -Milliseconds 400 } }",
    "if ($doc -eq $null) { WriteSt 'FAIL|NODOC'; exit 0 }",
    "if ([string]$acad.HWND -ne '" + appWindow + "' -or [string]$doc.HWND -ne '" + docWindow + "') { WriteSt 'FAIL|DRAWING_CHANGED'; exit 0 }",
    "try { if (-not $acad.GetAcadState().IsQuiescent) { WriteSt 'FAIL|BUSY'; exit 0 } } catch { WriteSt 'FAIL|BUSY'; exit 0 }",
    "$lsp = '" + lsp + "'",
    "$statusFile = '" + st + "'",
    "$dataFile = '" + data + "'",
    "$modes = '" + modes + "'",
    "$selMode = '" + selectMode + "'",
    "if ($selMode -ne 'current') {",
    "  try { Add-Type -AssemblyName Microsoft.VisualBasic -ErrorAction SilentlyContinue; [Microsoft.VisualBasic.Interaction]::AppActivate($acad.Caption) | Out-Null } catch { }",
    "  Start-Sleep -Milliseconds 400",
    "}",
    "$q = [char]34",
    "$cmd = '(progn (setq *dm-mc-load-ok* (and (boundp (quote *mc-bridge-version*)) (= *mc-bridge-version* 3))) (if (not *dm-mc-load-ok*) (setq *dm-mc-load-ok* (not (vl-catch-all-error-p (vl-catch-all-apply (quote load) (list ' + $q + $lsp + $q + ')))))) (if *dm-mc-load-ok* (mc:run ' + $q + $dataFile + $q + ' ' + $q + $statusFile + $q + ' ' + $q + $modes + $q + ' ' + $q + $selMode + $q + ') (if (setq *dm-mc-status* (open ' + $q + $statusFile + $q + ' ' + $q + 'w' + $q + ')) (progn (write-line ' + $q + 'FAIL|LISP_LOAD_BLOCKED' + $q + ' *dm-mc-status*) (close *dm-mc-status*)))) (princ))'",
    "$sent = $false",
    "$lastErr = ''",
    "for ($i = 0; $i -lt 6; $i++) {",
    "  try { if ([string]$acad.ActiveDocument.HWND -ne '" + docWindow + "') { WriteSt 'FAIL|DRAWING_CHANGED'; exit 0 }; $doc.SendCommand($cmd + \"`n\"); $sent = $true; break }",
    "  catch { $lastErr = $_.Exception.Message; Start-Sleep -Milliseconds 700 }",
    "}",
    "if ($sent) { Set-Content -LiteralPath '" + sn + "' -Value 'SENT' -Encoding ASCII -ErrorAction SilentlyContinue }",
    "else { WriteSt ('FAIL|BUSY|' + $lastErr) }"
  ];
  return lines.join('\r\n');
}

ipcMain.handle('cad-connect', async (e, payload={}) => {
  const src = path.join(__dirname, 'cad', 'MetreCAD.lsp');
  if (!fs.existsSync(src)) return {ok:false,code:'NOLSP'};
  if(cadRun && Date.now()<cadRun.expires && !/^(DONE|FAIL|EMPTY)\|/.test(readCadStatus(cadRun)||''))return {ok:false,code:'BUSY'};
  if(cadRun)dropCadRun(cadRun);
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dm-cad-'));
  const run={dir,statusPath:path.join(dir,'status.txt'),sentPath:path.join(dir,'sent.txt'),dataPath:path.join(dir,'data.txt'),expires:Date.now()+CAD_REQUEST_MS};
  cadRun=run;
  try{
    const pr=await runPS(PING_SCRIPT,15000),out=pr.out||'';
    if(!out.startsWith('OK|')){
      const code=['NOACAD','BUSY','MULTIPLE_CAD_INSTANCES'].find(c=>out.startsWith(c))||'UNKNOWN';
      dropCadRun(run);return {ok:false,code,detail:(pr.errOut||pr.err||out).slice(0,400)};
    }
    const parts=out.split('|'),identity=parts.slice(-2).join('|');
    const modes=Array.isArray(payload.modes)?payload.modes.filter(m=>['line','dim','att'].includes(m)):[];
    const m=modes.length?modes.join(','):'line,dim,att',sm=payload.selectMode==='current'?'current':'pick';
    const script=buildSendScript(src,m,run.statusPath,run.sentPath,run.dataPath,sm,identity);
    const b64=Buffer.from(script,'utf16le').toString('base64');
    const child=spawn(PS_EXE,['-NoProfile','-NonInteractive','-EncodedCommand',b64],{stdio:'ignore',windowsHide:true});
    child.on('error',()=>{if(cadRun===run)try{fs.writeFileSync(run.statusPath,'FAIL|BUSY','ascii')}catch{}});
    child.unref();
    return {ok:true,code:'SENT',info:{version:parts[1],doc:parts.slice(2,-2).join('|')}};
  }catch(error){dropCadRun(run);return {ok:false,code:'UNKNOWN',detail:String(error.message).slice(0,400)}}
});

/* ---------- تست اتصال (عیب‌یابی) ---------- */
ipcMain.handle('cad-test', async () => {
  const pr = await runPS(PING_SCRIPT, 15000);
  return {
    out: (pr.out||'').startsWith('OK|')?pr.out.split('|').slice(0,-2).join('|'):pr.out||'',
    err: (pr.errOut || pr.err || '').slice(0, 500),
    ok: (pr.out || '').includes('OK|')
  };
});

/* ---------- وضعیت خروجی اتوکد ---------- */
ipcMain.handle('cad-status', async () => {
  const run=cadRun;if(!run)return null;
  if(Date.now()>=run.expires){dropCadRun(run);return {status:'FAIL|TIMEOUT',sent:null}}
  const status=readCadStatus(run);
  let sent=null;try{sent=fs.readFileSync(run.sentPath,'utf8').trim()}catch{}
  if(status&&/^(FAIL|EMPTY)\|/.test(status))dropCadRun(run);
  return status||sent?{status,sent}:null;
});
