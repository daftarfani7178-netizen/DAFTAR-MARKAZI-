const { app, BrowserWindow, ipcMain, dialog, Menu, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFile, spawn } = require('child_process');

let win = null;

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
  const p = path.join(os.tmpdir(), 'metre-cad.txt');
  if (!fs.existsSync(p)) return null;
  const buf = fs.readFileSync(p);
  let text = buf.toString('utf8');
  // fallback: if the file is not valid UTF-8 (old AutoCAD ANSI output)
  if (text.includes('\uFFFD')) text = buf.toString('latin1');
  return { path: p, text };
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
  "try { $acad = [Runtime.InteropServices.Marshal]::GetActiveObject('AutoCAD.Application') } catch { Write-Output 'NOACAD'; exit 0 }",
  "$ver = ''",
  "try { $ver = $acad.Version } catch { }",
  "try { $doc = $acad.ActiveDocument; Write-Output ('OK|' + $ver + '|' + $doc.Name) } catch { Write-Output ('BUSY|' + $ver) }"
].join('\r\n');

function buildSendScript(lspPath, modes, statusPath, sentPath, selectMode) {
  const psPath = value => value.replace(/\\/g, '/').replace(/'/g, "''");
  const lsp = psPath(lspPath);
  const st = psPath(statusPath);
  const sn = psPath(sentPath);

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
    "$lsp = '" + lsp + "'",
    "$statusFile = '" + st + "'",
    "$modes = '" + modes + "'",
    "$selMode = '" + selectMode + "'",
    "if ($selMode -ne 'current') {",
    "  try { Add-Type -AssemblyName Microsoft.VisualBasic -ErrorAction SilentlyContinue; [Microsoft.VisualBasic.Interaction]::AppActivate($acad.Caption) | Out-Null } catch { }",
    "  Start-Sleep -Milliseconds 400",
    "}",
    "$q = [char]34",
    "$fn = if ($selMode -eq 'current') { '(c:METRESEL)' } else { '(c:METRE)' }",
    "$cmd = '(progn (setq *dm-mc-load-ok* (and (boundp (quote *mc-bridge-version*)) (= *mc-bridge-version* 2))) (if (not *dm-mc-load-ok*) (setq *dm-mc-load-ok* (not (vl-catch-all-error-p (vl-catch-all-apply (quote load) (list ' + $q + $lsp + $q + ')))))) (if *dm-mc-load-ok* (progn (setq *mc-modes* ' + $q + $modes + $q + ') ' + $fn + ') (progn (prompt ' + $q + 'MetreCAD: built-in tool could not be loaded by AutoCAD.' + $q + ') (if (setq *dm-mc-status* (open ' + $q + $statusFile + $q + ' ' + $q + 'w' + $q + ')) (progn (write-line ' + $q + 'FAIL|LISP_LOAD_BLOCKED' + $q + ' *dm-mc-status*) (close *dm-mc-status*))))) (princ))'",
    "$sent = $false",
    "$lastErr = ''",
    "for ($i = 0; $i -lt 6; $i++) {",
    "  try { $doc.SendCommand($cmd + \"`n\"); $sent = $true; break }",
    "  catch { $lastErr = $_.Exception.Message; Start-Sleep -Milliseconds 700 }",
    "}",
    "if ($sent) { Set-Content -LiteralPath '" + sn + "' -Value 'SENT' -Encoding ASCII -ErrorAction SilentlyContinue }",
    "else { WriteSt ('FAIL|BUSY|' + $lastErr) }"
  ];
  return lines.join('\r\n');
}

ipcMain.handle('cad-connect', async (e, { modes, selectMode }) => {
  const src = path.join(__dirname, 'cad', 'MetreCAD.lsp');
  if (!fs.existsSync(src)) return { ok: false, code: 'NOLSP' };

  const tmp = os.tmpdir();
  const lspPath = src;
  const statusPath = path.join(tmp, 'metre-status.txt');
  const sentPath = path.join(tmp, 'metre-sent.txt');

  try { fs.unlinkSync(statusPath); } catch (err) { /* ignore */ }
  try { fs.unlinkSync(sentPath); } catch (err) { /* ignore */ }

  const pr = await runPS(PING_SCRIPT, 15000);
  const out = pr.out || '';

  if (out.includes('NOACAD')) return { ok: false, code: 'NOACAD', detail: pr.errOut || pr.err };
  if (out.includes('BUSY')) return { ok: false, code: 'BUSY', detail: out };
  if (!out.includes('OK|')) return { ok: false, code: 'UNKNOWN', detail: (pr.errOut || pr.err || out || 'empty').slice(0, 400) };

  const parts = out.split('|');
  const info = { version: parts[1] || '', doc: parts.slice(2).join('|') || '' };

  const m = (modes && modes.length ? modes.join(',') : 'line,dim,att').replace(/[^a-z,]/g, '');
  const sm = (selectMode === 'current') ? 'current' : 'pick';
  const script = buildSendScript(lspPath, m, statusPath, sentPath, sm);
  const b64 = Buffer.from(script, 'utf16le').toString('base64');

  /* بدون detached: فرآیند باید به دسکتاپ دسترسی داشته باشد تا COM کار کند */
  const child = spawn(PS_EXE,
    ['-NoProfile', '-NonInteractive', '-EncodedCommand', b64],
    { stdio: 'ignore', windowsHide: true });
  child.unref();

  return { ok: true, code: 'SENT', info };
});

/* ---------- تست اتصال (عیب‌یابی) ---------- */
ipcMain.handle('cad-test', async () => {
  const pr = await runPS(PING_SCRIPT, 15000);
  return {
    out: pr.out || '',
    err: (pr.errOut || pr.err || '').slice(0, 500),
    ok: (pr.out || '').includes('OK|')
  };
});

/* ---------- وضعیت خروجی اتوکد ---------- */
ipcMain.handle('cad-status', async () => {
  const tmp = os.tmpdir();
  const sp = path.join(tmp, 'metre-status.txt');
  const np = path.join(tmp, 'metre-sent.txt');
  let status = null, sent = null;
  try { if (fs.existsSync(sp)) status = fs.readFileSync(sp, 'utf8').replace(/^\uFEFF/, '').trim(); } catch (e) { /* ignore */ }
  try { if (fs.existsSync(np)) sent = fs.readFileSync(np, 'utf8').replace(/^\uFEFF/, '').trim(); } catch (e) { /* ignore */ }
  if (!status && !sent) return null;
  return { status, sent };
});
