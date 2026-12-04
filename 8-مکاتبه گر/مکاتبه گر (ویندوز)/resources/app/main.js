'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

const APP_ID = 'MokatebehGar';
app.setName('مکاتبه‌گر');
app.setAppUserModelId(APP_ID);

// Software rendering: guarantees the window paints even on old/incompatible
// GPU drivers (a very common cause of "the app starts but no window appears").
try {
  app.disableHardwareAcceleration();
} catch (_) {
  /* ignore */
}

const DATA_DIR = path.join(app.getPath('appData'), APP_ID);
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');
const ARCHIVE_FILE = path.join(DATA_DIR, 'archive.json');
const LOG_FILE = path.join(DATA_DIR, 'startup.log');

// Keep caches, settings and the archive in a single ASCII-named folder.
try {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  app.setPath('userData', DATA_DIR);
} catch (_) {
  /* keep the default userData folder if ours is not writable */
}

function logStartup(msg) {
  try {
    fs.appendFileSync(LOG_FILE, `[${new Date().toISOString()}] ${msg}\r\n`, 'utf8');
  } catch (_) {
    /* ignore */
  }
}

logStartup(
  `--- start pid=${process.pid} electron=${process.versions.electron} argv=${process.argv
    .slice(1)
    .join(' ')}`
);

process.on('uncaughtException', (err) => {
  logStartup(`uncaughtException: ${err && err.stack ? err.stack : err}`);
});

process.on('unhandledRejection', (err) => {
  logStartup(`unhandledRejection: ${err && err.stack ? err.stack : err}`);
});

const DEFAULT_NAME_PATTERNS = {
  minutes: '{نوع} {شماره} - {تاریخ}',
  letter: '{نوع} - {موضوع} - {تاریخ}',
  tq: '{نوع} {شماره} - {تاریخ}',
};

const DEFAULT_SETTINGS = {
  org: '',
  orgSub: '',
  sender: '',
  senderTitle: 'مدیر پروژه',
  outputDir: '',
  askEveryTime: true,
  namePatterns: { ...DEFAULT_NAME_PATTERNS },
};

function ensureDirs() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  } catch (_) {
    /* ignore */
  }
}

function readJson(file, fallback) {
  try {
    const raw = fs.readFileSync(file, 'utf8');
    const v = JSON.parse(raw);
    return v == null ? fallback : v;
  } catch (_) {
    return fallback;
  }
}

function writeJson(file, value) {
  ensureDirs();
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2), 'utf8');
  fs.renameSync(tmp, file);
}

function getSettings() {
  const s = readJson(SETTINGS_FILE, {});
  const merged = { ...DEFAULT_SETTINGS, ...(s && typeof s === 'object' ? s : {}) };
  merged.namePatterns = { ...DEFAULT_NAME_PATTERNS, ...(merged.namePatterns || {}) };
  return merged;
}

function getArchive() {
  const a = readJson(ARCHIVE_FILE, []);
  return Array.isArray(a) ? a : [];
}

function setArchive(list) {
  writeJson(ARCHIVE_FILE, list);
}

function sanitize(name) {
  return String(name || '')
    .replace(/[\\/]/g, '-')
    .replace(/[:*?"<>|\r\n\t]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
}

/** Tokens usable inside a file-name pattern. */
function nameTokens(doc, meta) {
  const f = doc.fields || {};
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const fa = (v) => String(v).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d]);
  return {
    'نوع': meta.fileLabel || meta.kindLabel || '',
    'شماره': f.number || '',
    'تاریخ': f.date || '',
    'موضوع': meta.title || f.subject || '',
    'گیرنده': f.recipient || '',
    'گیرنده‌عطف': f.recipientAttn || '',
    'پروژه': f.project || '',
    'رشته': f.discipline || '',
    'محل': f.place || '',
    'شرکت': f.org || '',
    'امضا': f.sender || '',
    'اولویت': f.priority || '',
    'ساعت': fa(pad(now.getHours()) + '-' + pad(now.getMinutes())),
  };
}

/**
 * Renders the user's naming pattern for a document.
 * Empty tokens are removed together with the separator they leave behind,
 * so "نامه - {موضوع} - {تاریخ}" never turns into "نامه -  - ۱۴۰۵/۰۹/۱۰".
 */
function buildBaseName(doc, meta, patternsOverride) {
  const patterns = patternsOverride || getSettings().namePatterns || DEFAULT_NAME_PATTERNS;
  const kind = doc && doc.kind;
  let pattern = (patterns && patterns[kind]) || DEFAULT_NAME_PATTERNS[kind] || '{نوع} - {تاریخ}';
  pattern = String(pattern).trim();
  if (!pattern) pattern = DEFAULT_NAME_PATTERNS[kind] || '{نوع} - {تاریخ}';

  const tokens = nameTokens(doc || {}, meta || {});

  let out = pattern.replace(/\{([^{}]*)\}/g, (_m, rawKey) => {
    const key = String(rawKey).trim();
    return Object.prototype.hasOwnProperty.call(tokens, key) ? String(tokens[key] || '') : '';
  });

  out = out
    .replace(/[ \t\u00a0]+/g, ' ')
    // collapse separators that became empty: "a - - b" -> "a - b"
    .replace(/(\s[-–—_]\s*)+/g, ' - ')
    .replace(/^[\s\-–—_]+/, '')
    .replace(/[\s\-–—_]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();

  return sanitize(out) || sanitize(meta && meta.kindLabel) || 'سند';
}

function defaultOutputDir() {
  const s = getSettings();
  if (s.outputDir && fs.existsSync(s.outputDir)) return s.outputDir;
  const docs = app.getPath('documents');
  const dir = path.join(docs, 'مکاتبه گر');
  try {
    fs.mkdirSync(dir, { recursive: true });
  } catch (_) {
    return docs;
  }
  return dir;
}

let mainWindow = null;
let windowShown = false;

function showWindow(reason) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (windowShown && mainWindow.isVisible()) return;
  try {
    if (mainWindow.isMinimized()) mainWindow.restore();
    // Pulse always-on-top so the window cannot open behind other windows
    // (Windows blocks plain focus stealing from a background launch).
    mainWindow.setAlwaysOnTop(true, 'screen-saver');
    mainWindow.show();
    mainWindow.moveTop();
    mainWindow.focus();
    setTimeout(() => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      try {
        mainWindow.setAlwaysOnTop(false);
      } catch (_) {
        /* ignore */
      }
    }, 600);
    windowShown = true;
    const b = mainWindow.getBounds();
    logStartup(
      `window shown (${reason}) visible=${mainWindow.isVisible()} min=${
        mainWindow.isMinimized()
      } focus=${mainWindow.isFocused()} bounds=${b.x},${b.y},${b.width},${b.height}`
    );
  } catch (err) {
    logStartup(`show failed (${reason}): ${err && err.message ? err.message : err}`);
  }
}

function createWindow() {
  const options = {
    width: 1360,
    height: 880,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: '#0f1115',
    // Show immediately: never depend on 'ready-to-show', which can silently
    // never fire on some Windows/GPU combinations, leaving a hidden process.
    show: true,
    icon: path.join(__dirname, 'renderer', 'icon.png'),
    titleBarStyle: 'hidden',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
    },
  };

  try {
    options.titleBarOverlay = {
      color: '#0f1115',
      symbolColor: '#b9c4d0',
      height: 44,
    };
  } catch (_) {
    /* ignore */
  }

  mainWindow = new BrowserWindow(options);
  logStartup('window created');

  Menu.setApplicationMenu(null);

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html')).catch((err) => {
    logStartup(`loadFile failed: ${err && err.message ? err.message : err}`);
    showWindow('loadFile-failed');
  });

  mainWindow.once('ready-to-show', () => showWindow('ready-to-show'));
  mainWindow.webContents.once('did-finish-load', () => showWindow('did-finish-load'));

  mainWindow.webContents.on('did-fail-load', (_e, code, desc, url) => {
    logStartup(`did-fail-load ${code} ${desc} ${url}`);
    showWindow('did-fail-load');
  });

  mainWindow.webContents.on('render-process-gone', (_e, details) => {
    logStartup(`render-process-gone: ${JSON.stringify(details)}`);
  });

  // Last-resort safety net so the window can never stay hidden.
  setTimeout(() => {
    if (!windowShown) showWindow('fallback-timeout');
  }, 2500);

  mainWindow.once('closed', () => {
    logStartup('window closed');
    mainWindow = null;
    windowShown = false;
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
}

const gotLock = app.requestSingleInstanceLock();
logStartup(`single-instance lock: ${gotLock}`);

if (!gotLock) {
  // Another copy is already running — surface that window instead of piling up.
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) {
      createWindow();
      return;
    }
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });

  app.whenReady().then(() => {
    logStartup('app ready');
    ensureDirs();
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}

/* ------------------------------------------------------------- templates */

const TEMPLATE_LIMIT = 100;
const TPL_KINDS = {
  docx: ['docx'],
  xlsx: ['xlsx'],
  pdf: ['pdf', 'png', 'jpg', 'jpeg'],
};

function tplDir() {
  const d = path.join(DATA_DIR, 'templates');
  try {
    fs.mkdirSync(d, { recursive: true });
  } catch (_) {
    /* ignore */
  }
  return d;
}

function getTemplates() {
  const list = readJson(path.join(tplDir(), 'index.json'), []);
  return Array.isArray(list) ? list : [];
}

function setTemplates(list) {
  writeJson(path.join(tplDir(), 'index.json'), list);
}

function tplKindOf(ext) {
  const e = String(ext || '').toLowerCase().replace(/^\./, '');
  if (e === 'docx') return 'docx';
  if (e === 'xlsx') return 'xlsx';
  if (['pdf', 'png', 'jpg', 'jpeg'].includes(e)) return 'pdf';
  return null;
}

/** Copies an uploaded file into the library. Returns the new entry or an error code. */
function addTemplateFromFile(srcPath, kind, displayName) {
  const ext = path.extname(srcPath).toLowerCase().replace('.', '');
  const detected = tplKindOf(ext);
  if (!detected) return { error: 'unsupported' };
  const k = kind || detected;
  if (!TPL_KINDS[k] || !TPL_KINDS[k].includes(ext)) return { error: 'unsupported' };
  if (k !== detected) return { error: 'unsupported' };

  const list = getTemplates();
  const count = list.filter((t) => t.kind === k).length;
  if (count >= TEMPLATE_LIMIT) return { error: 'limit' };

  const stat = fs.statSync(srcPath);
  if (!stat.size) return { error: 'empty' };

  const id = `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const dest = path.join(tplDir(), `${id}.${ext}`);
  fs.copyFileSync(srcPath, dest);

  const entry = {
    id,
    kind: k,
    name: displayName || path.basename(srcPath, path.extname(srcPath)),
    fileName: path.basename(srcPath),
    ext,
    size: stat.size,
    createdAt: new Date().toISOString(),
    padTop: k === 'pdf' ? 1 : 0.72,
  };
  list.unshift(entry);
  setTemplates(list);
  return { entry, list };
}

/** First page of a PDF → PNG (used as the page background of the output). */
async function rasterizePdf(pdfPath, outPng) {
  const { BrowserWindow } = require('electron');
  const win = new BrowserWindow({
    show: false,
    width: 700,
    height: 990,
    useContentSize: true,
    webPreferences: { sandbox: false, backgroundThrottling: false },
  });
  try {
    const url =
      'file:///' + String(pdfPath).replace(/\\/g, '/') + '#toolbar=0&navpanes=0&scrollbar=0&view=Fit';
    await win.loadURL(url);
    await new Promise((r) => setTimeout(r, 2300));
    const img = await win.webContents.capturePage();
    fs.writeFileSync(outPng, img.toPNG());
    return true;
  } catch (err) {
    logStartup(`rasterizePdf failed: ${err && err.message ? err.message : err}`);
    return false;
  } finally {
    try {
      win.destroy();
    } catch (_) {
      /* ignore */
    }
  }
}

/** Returns a data-URL background for a pdf/image template (cached on disk). */
async function templateBackground(entry) {
  if (!entry) return null;
  const src = path.join(tplDir(), `${entry.id}.${entry.ext}`);
  if (!fs.existsSync(src)) return null;

  if (entry.ext === 'png' || entry.ext === 'jpg' || entry.ext === 'jpeg') {
    const mime = entry.ext === 'png' ? 'image/png' : 'image/jpeg';
    return `data:${mime};base64,${fs.readFileSync(src).toString('base64')}`;
  }

  const bgPath = path.join(tplDir(), `${entry.id}.bg.png`);
  if (!fs.existsSync(bgPath)) {
    const ok = await rasterizePdf(src, bgPath);
    if (!ok) return null;
  }
  return `data:image/png;base64,${fs.readFileSync(bgPath).toString('base64')}`;
}

/* ------------------------------------------------------------------ IPC */

ipcMain.handle('tpl:list', () => ({ list: getTemplates(), limit: TEMPLATE_LIMIT }));

ipcMain.handle('tpl:pick', async (_e, { kind }) => {
  const exts = TPL_KINDS[kind] || ['docx', 'xlsx', 'pdf'];
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'انتخاب فایل قالب',
    properties: ['openFile', 'multiSelections'],
    filters: [
      {
        name:
          kind === 'docx'
            ? 'قالب Word'
            : kind === 'xlsx'
            ? 'قالب Excel'
            : 'قالب PDF یا تصویر سربرگ',
        extensions: exts,
      },
    ],
  });
  if (res.canceled || !res.filePaths.length) return { ok: false, canceled: true };

  const added = [];
  const errors = [];
  for (const p of res.filePaths) {
    const r = addTemplateFromFile(p, kind, null);
    if (r.error) errors.push({ file: path.basename(p), error: r.error });
    else added.push(r.entry);
  }
  return { ok: true, added, errors, list: getTemplates() };
});

ipcMain.handle('tpl:addPaths', async (_e, { kind, paths: list }) => {
  const added = [];
  const errors = [];
  for (const p of list || []) {
    try {
      if (!fs.existsSync(p) || !fs.statSync(p).isFile()) {
        errors.push({ file: path.basename(p), error: 'missing' });
        continue;
      }
      const r = addTemplateFromFile(p, kind, null);
      if (r.error) errors.push({ file: path.basename(p), error: r.error });
      else added.push(r.entry);
    } catch (err) {
      errors.push({ file: path.basename(p), error: String(err && err.message) });
    }
  }
  return { ok: true, added, errors, list: getTemplates() };
});

ipcMain.handle('tpl:remove', (_e, { id }) => {
  const list = getTemplates();
  const idx = list.findIndex((t) => t.id === id);
  if (idx < 0) return { ok: false, list };
  const it = list[idx];
  list.splice(idx, 1);
  setTemplates(list);
  for (const f of [`${it.id}.${it.ext}`, `${it.id}.bg.png`]) {
    try {
      const p = path.join(tplDir(), f);
      if (fs.existsSync(p)) fs.unlinkSync(p);
    } catch (_) {
      /* ignore */
    }
  }
  return { ok: true, list };
});

ipcMain.handle('tpl:rename', (_e, { id, name }) => {
  const list = getTemplates();
  const it = list.find((t) => t.id === id);
  if (!it) return { ok: false, list };
  it.name = String(name || '').trim().slice(0, 80) || it.name;
  setTemplates(list);
  return { ok: true, list };
});

ipcMain.handle('tpl:setPad', (_e, { id, padTop }) => {
  const list = getTemplates();
  const it = list.find((t) => t.id === id);
  if (!it) return { ok: false, list };
  const v = Number(padTop);
  it.padTop = Number.isFinite(v) ? Math.min(3, Math.max(0.3, v)) : 1;
  setTemplates(list);
  return { ok: true, list };
});

ipcMain.handle('tpl:open', async (_e, { id }) => {
  const it = getTemplates().find((t) => t.id === id);
  if (!it) return { ok: false };
  const p = path.join(tplDir(), `${it.id}.${it.ext}`);
  if (!fs.existsSync(p)) return { ok: false, error: 'missing' };
  const err = await shell.openPath(p);
  return err ? { ok: false, error: err } : { ok: true };
});

ipcMain.handle('tpl:thumb', async (_e, { id }) => {
  const it = getTemplates().find((t) => t.id === id);
  if (!it) return { ok: false };
  try {
    if (it.kind === 'pdf') {
      const bg = await templateBackground(it);
      return bg ? { ok: true, dataUrl: bg } : { ok: false };
    }
  } catch (_) {
    /* ignore */
  }
  return { ok: false };
});

ipcMain.handle('app:info', () => ({
  version: app.getVersion(),
  dataDir: DATA_DIR,
  defaultOutputDir: defaultOutputDir(),
}));

ipcMain.handle('settings:get', () => getSettings());

ipcMain.handle('settings:save', (_e, patch) => {
  const next = { ...getSettings(), ...(patch || {}) };
  writeJson(SETTINGS_FILE, next);
  return next;
});

ipcMain.handle('archive:list', () => getArchive());

ipcMain.handle('archive:remove', (_e, { id, deleteFile }) => {
  const list = getArchive();
  const idx = list.findIndex((x) => x.id === id);
  if (idx < 0) return { ok: false, list };
  const item = list[idx];
  list.splice(idx, 1);
  setArchive(list);
  if (deleteFile && item.path) {
    try {
      if (fs.existsSync(item.path)) fs.unlinkSync(item.path);
    } catch (_) {
      /* ignore */
    }
  }
  return { ok: true, list };
});

ipcMain.handle('archive:clear', (_e, { deleteFiles }) => {
  const list = getArchive();
  if (deleteFiles) {
    for (const it of list) {
      try {
        if (it.path && fs.existsSync(it.path)) fs.unlinkSync(it.path);
      } catch (_) {
        /* ignore */
      }
    }
  }
  setArchive([]);
  return { ok: true, list: [] };
});

ipcMain.handle('archive:open', async (_e, { id }) => {
  const item = getArchive().find((x) => x.id === id);
  if (!item || !item.path) return { ok: false, error: 'notfound' };
  if (!fs.existsSync(item.path)) return { ok: false, error: 'missing', path: item.path };
  const err = await shell.openPath(item.path);
  return err ? { ok: false, error: err } : { ok: true };
});

ipcMain.handle('archive:reveal', (_e, { id }) => {
  const item = getArchive().find((x) => x.id === id);
  if (!item || !item.path) return { ok: false };
  if (!fs.existsSync(item.path)) return { ok: false, error: 'missing' };
  shell.showItemInFolder(item.path);
  return { ok: true };
});

ipcMain.handle('dialog:pickFolder', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'انتخاب پوشه ذخیره خروجی‌ها',
    properties: ['openDirectory', 'createDirectory'],
    defaultPath: defaultOutputDir(),
  });
  if (res.canceled || !res.filePaths.length) return null;
  return res.filePaths[0];
});

ipcMain.handle('shell:openPath', async (_e, p) => {
  if (!p) return { ok: false };
  const err = await shell.openPath(p);
  return err ? { ok: false, error: err } : { ok: true };
});

ipcMain.handle('preview:html', (_e, doc) => {
  try {
    const { buildHtml } = require('./lib/pdf');
    return buildHtml(doc, true);
  } catch (err) {
    return `<html dir="rtl"><body style="font-family:Tahoma;padding:24px;color:#a00">خطا در ساخت پیش‌نمایش: ${String(
      err && err.message ? err.message : err
    )}</body></html>`;
  }
});

ipcMain.handle('name:preview', (_e, payload) => {
  const { doc, patterns } = payload || {};
  try {
    const { compose } = require('./lib/compose');
    const meta = compose(doc || { kind: 'minutes', fields: {}, blocks: [] });
    return { ok: true, name: buildBaseName(doc, meta, patterns) };
  } catch (err) {
    return { ok: false, name: '', error: String(err && err.message ? err.message : err) };
  }
});

ipcMain.handle('export:run', async (_e, payload) => {
  const { doc, format, forceDialog, templateId } = payload || {};
  if (!doc || !format) return { ok: false, error: 'bad-request' };

  const { compose } = require('./lib/compose');
  const { buildDocx } = require('./lib/docx');
  const { buildXlsx } = require('./lib/xlsx');
  const { buildPdf } = require('./lib/pdf');

  const meta = compose(doc);
  const baseName = buildBaseName(doc, meta);

  const tpl = templateId ? getTemplates().find((t) => t.id === templateId) : null;
  const useTpl = tpl && tpl.kind === format ? tpl : null;
  if (templateId && !useTpl) {
    logStartup(`template ${templateId} ignored: kind mismatch or missing`);
  }

  const ext = format === 'docx' ? 'docx' : format === 'xlsx' ? 'xlsx' : 'pdf';
  const outDir = defaultOutputDir();
  let target = path.join(outDir, `${baseName}.${ext}`);

  const settings = getSettings();
  const mustAsk = forceDialog || settings.askEveryTime;
  if (mustAsk) {
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'ذخیره خروجی',
      defaultPath: target,
      filters: [
        {
          name: ext === 'docx' ? 'Word Document' : ext === 'xlsx' ? 'Excel Workbook' : 'PDF Document',
          extensions: [ext],
        },
      ],
    });
    if (res.canceled || !res.filePath) return { ok: false, canceled: true };
    target = res.filePath;
    if (!path.extname(target)) target += '.' + ext;
  } else {
    let n = 1;
    while (fs.existsSync(target)) {
      n++;
      target = path.join(outDir, `${baseName} (${n}).${ext}`);
    }
  }

  try {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    let buf;
    if (useTpl) {
      const src = path.join(tplDir(), `${useTpl.id}.${useTpl.ext}`);
      if (!fs.existsSync(src)) return { ok: false, error: 'فایل قالب پیدا نشد' };
      if (format === 'docx') {
        const { applyDocxTemplate } = require('./lib/template');
        buf = applyDocxTemplate(fs.readFileSync(src), doc, meta);
      } else if (format === 'xlsx') {
        const { applyXlsxTemplate } = require('./lib/template');
        buf = applyXlsxTemplate(fs.readFileSync(src), doc, meta);
      } else {
        const bg = await templateBackground(useTpl);
        buf = await buildPdf(doc, mainWindow, bg ? { bg, pad: useTpl.padTop || 1 } : {});
      }
    } else if (format === 'docx') buf = buildDocx(doc);
    else if (format === 'xlsx') buf = buildXlsx(doc);
    else buf = await buildPdf(doc, mainWindow);

    fs.writeFileSync(target, buf);

    const stat = fs.statSync(target);
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      kind: doc.kind,
      subKind: doc.subKind || null,
      kindLabel: meta.kindLabel,
      title: meta.title || 'بدون عنوان',
      subtitle: meta.subtitle || '',
      number: (doc.fields && doc.fields.number) || '',
      date: (doc.fields && doc.fields.date) || '',
      format,
      path: target,
      fileName: path.basename(target),
      size: stat.size,
      createdAt: new Date().toISOString(),
      templateId: useTpl ? useTpl.id : null,
      templateName: useTpl ? useTpl.name : null,
      doc: JSON.parse(JSON.stringify(doc)),
    };
    const list = getArchive();
    list.unshift(entry);
    setArchive(list);

    return { ok: true, path: target, entry, list };
  } catch (err) {
    return { ok: false, error: String(err && err.message ? err.message : err) };
  }
});
