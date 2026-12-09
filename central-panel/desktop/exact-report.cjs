'use strict';
const { writeFile } = require('node:fs/promises');
const path = require('node:path');
const { createExactEngine } = require('../shared/exact-geometry.cjs');
const { createProjectTools } = require('../shared/exact-project.cjs');
const catalog = require('../shared/exact-models.cjs');

const tools = createProjectTools(createExactEngine(), catalog);
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

function renderExactReport(raw) {
  const project = tools.parse(raw);
  if (!project.rows.length) throw Error('دست‌کم یک قلم ثبت کنید.');
  const table = ([head, ...rows]) => '<table><thead><tr>' + head.map(v => '<th>' + escape(v) + '</th>').join('')
    + '</tr></thead><tbody>' + rows.map(row => '<tr>' + row.map(v => '<td>' + escape(v) + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
  return '<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><title>متره دقیق و لیستوفر</title>'
    + '<style>body{font:11px "Segoe UI",sans-serif;color:#171719}h1{font-size:20px}table{border-collapse:collapse;width:100%;table-layout:fixed}th,td{border:1px solid #aaa;padding:4px;overflow-wrap:anywhere;text-align:start}th{background:#eef0ff;color:#1d1c1a}tr{break-inside:avoid}thead{display:table-header-group}</style>'
    + '<h1>متره دقیق و لیستوفر</h1><p>پروژه — ' + escape(project.name) + '</p><h2>ریز متره</h2>'
    + table(tools.table(project).map(row => [row[2],row[3],row[4],row[5],row[6],row[9],row[11],row[17],row[19],row[13],row[15],row[16]])) + '<h2>خلاصهٔ اقلام</h2>' + table(tools.summaryTable(project));
}

function createExactReportHandler(win, preview = false) {
  const { app, dialog, session, WebContentsView } = require('electron');
  let busy = false;
  return async raw => {
    if (busy) throw Error('گزارش دیگری در حال آماده‌سازی است.');
    busy = true;
    let view;
    try {
      const {styledHtml,currentFamily}=require('./office-font.cjs');
      const html = await styledHtml(renderExactReport(raw),await currentFamily());
      if (Buffer.byteLength(html) > 4 * 1024 * 1024) throw Error('گزارش بیش از حد بزرگ است.');
      const target = preview ? null : await dialog.showSaveDialog(win, {
        title: 'چاپ متره دقیق به PDF', defaultPath: path.join(app.getPath('documents'), 'exact-takeoff.pdf'),
        filters: [{ name: 'PDF', extensions: ['pdf'] }],
      });
      if (!preview && (target.canceled || !target.filePath)) return { status: 'cancelled' };
      if (!preview && path.extname(target.filePath).toLowerCase() !== '.pdf') throw Error('پسوند فایل PDF لازم است.');
      const isolated = session.fromPartition('dm-exact-report');
      isolated.setPermissionCheckHandler(() => false);
      isolated.setPermissionRequestHandler((_contents, _permission, reply) => reply(false));
      isolated.webRequest.onBeforeRequest((request, reply) => reply({ cancel: !(request.url.startsWith('data:text/html;base64,')||/^data:font\/(ttf|otf);base64,/.test(request.url)) }));
      view = new WebContentsView({ webPreferences: { session: isolated, sandbox: true, javascript: false, nodeIntegration: false, backgroundThrottling: false } });
      const contents = view.webContents;
      contents.setWindowOpenHandler(() => ({ action: 'deny' }));
      await contents.loadURL('data:text/html;base64,' + Buffer.from(html).toString('base64'));
      const pdf = await contents.printToPDF({ pageSize: 'A3', landscape: true, printBackground: true, margins: { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 } });
      if(preview)return await require('./pdf-preview.cjs').showPdfPreview(win,pdf,'exact-takeoff.pdf');
      await writeFile(target.filePath, pdf);
      const openError=await require('./output-preferences.cjs').openProduced(target.filePath);
      if(openError&&!win.isDestroyed())await dialog.showMessageBox(win,{type:'warning',title:'فایل ذخیره شد',message:'PDF ذخیره شد؛ باز شدن خودکار ناموفق بود.',detail:openError,buttons:['تأیید']}).catch(()=>{});
      return { status: 'done', openError };
    } finally {
      if (view && !view.webContents.isDestroyed()) view.webContents.close();
      busy = false;
    }
  };
}
module.exports = { createExactReportHandler, renderExactReport };
