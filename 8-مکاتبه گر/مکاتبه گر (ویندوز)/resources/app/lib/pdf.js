'use strict';
/**
 * pdf.js — renders the same element model to HTML and prints it with
 * Chromium's printToPDF, so Persian shaping/bidi is handled natively and
 * B Nazanin is embedded in the output.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { compose } = require('./compose');

const FONT_DIR = path.join(__dirname, '..', 'renderer', 'fonts');

let _fonts = null;
function fontCss() {
  if (_fonts) return _fonts;
  const reg = fs.readFileSync(path.join(FONT_DIR, 'BNazanin.ttf')).toString('base64');
  const bold = fs.readFileSync(path.join(FONT_DIR, 'BNazanin-Bold.ttf')).toString('base64');
  _fonts =
    `@font-face{font-family:'BNazanin';src:url(data:font/ttf;base64,${reg}) format('truetype');font-weight:400;font-style:normal;}` +
    `@font-face{font-family:'BNazanin';src:url(data:font/ttf;base64,${bold}) format('truetype');font-weight:700;font-style:normal;}`;
  return _fonts;
}

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function runsHtml(runs, base) {
  let out = '';
  for (const r of runs || []) {
    if (r.text == null) continue;
    const txt = esc(r.text).replace(/\n/g, '<br>');
    if (!txt) continue;
    const cls = [];
    const st = [];
    if (r.b || (base && base.b)) cls.push('b');
    if (r.i) cls.push('i');
    if (r.u) cls.push('u');
    if (r.st) cls.push('st');
    if (r.color) st.push(`color:${r.color}`);
    if (r.sz) {
      const n = Number(r.sz);
      if (isFinite(n) && n > 0) st.push(`font-size:${n > 40 ? n * 0.75 : n}pt`);
    }
    const clsAttr = cls.length ? ` class="${cls.join(' ')}"` : '';
    const stAttr = st.length ? ` style="${st.join(';')}"` : '';
    out += `<span${clsAttr}${stAttr}>${txt}</span>`;
  }
  return out;
}

function plain(runs) {
  return (runs || []).map((r) => r.text || '').join('');
}

function renderEls(els) {
  let h = '';
  for (const el of els) {
    switch (el.e) {
      case 'letterhead': {
        if (!el.org && !el.dept) break;
        h += `<div class="lh${el.center ? ' center' : ''}">`;
        if (el.org) h += `<div class="org">${esc(el.org)}</div>`;
        if (el.dept) h += `<div class="dept">${esc(el.dept)}</div>`;
        h += '</div>';
        break;
      }
      case 'title':
        h += `<div class="doc-title">${esc(el.text)}</div>`;
        break;
      case 'title2':
        h += `<div class="doc-title2">${esc(el.text)}</div>`;
        break;
      case 'subtitle':
        h += `<div class="doc-sub">${esc(el.text)}</div>`;
        break;
      case 'section':
        h += `<div class="sec">${esc(el.text)}</div>`;
        break;
      case 'kv': {
        h += '<table class="kv">';
        for (const row of el.rows) {
          const n = row.length;
          h += '<tr>';
          for (const p of row) {
            h += `<td class="lbl" style="width:${Math.round(13 / n)}%">${esc(p.label)}</td>`;
            h += `<td class="val" style="width:${Math.round(37 / n)}%">${esc(p.value || '—')}</td>`;
          }
          h += '</tr>';
        }
        h += '</table>';
        break;
      }
      case 'metaLeft': {
        h += '<table class="meta"><tr><td class="sp"></td><td class="box">';
        for (const it of el.items) {
          h += `<div class="meta-line"><b>${esc(it.label)}:</b> ${esc(it.value)}</div>`;
        }
        h += '</td></tr></table>';
        break;
      }
      case 'p': {
        const txt = runsHtml(el.runs);
        if (!txt) break;
        const cls = ['para'];
        if (el.align === 'center') cls.push('c');
        else if (el.align === 'left') cls.push('l');
        else if (el.align === 'right') cls.push('r');
        else cls.push('j');
        if (el.small) cls.push('small');
        if (el.tight) cls.push('tight');
        if (el.underlineSubject) cls.push('subject');
        if (el.before) h += `<div style="height:${el.before / 20}pt"></div>`;
        h += `<p class="${cls.join(' ')}">${txt}</p>`;
        break;
      }
      case 'h': {
        const lv = el.level || 1;
        h += `<div class="h h${lv}">${runsHtml(el.runs)}</div>`;
        break;
      }
      case 'list': {
        h += '<ul class="lst">';
        el.items.forEach((it, i) => {
          const marker = el.ordered ? `${i + 1}.` : '•';
          const lvl = it.level || 0;
          h += `<li style="padding-right:${11 + lvl * 16}pt;text-indent:-11pt">${marker}&nbsp;&nbsp;${runsHtml(it.runs)}</li>`;
        });
        h += '</ul>';
        break;
      }
      case 'table': {
        h += '<table class="grid"><tbody>';
        for (const row of el.rows) {
          h += '<tr>';
          for (const c of row) {
            const tag = c.header ? 'th' : 'td';
            const span = c.colspan && c.colspan > 1 ? ` colspan="${c.colspan}"` : '';
            const al = c.align === 'center' ? ' style="text-align:center"' : '';
            h += `<${tag}${span}${al}>${c.runs ? runsHtml(c.runs) : esc(c.text || '')}</${tag}>`;
          }
          h += '</tr>';
        }
        h += '</tbody></table>';
        break;
      }
      case 'boxed':
        h += `<div class="boxed">${esc(el.text).replace(/\n/g, '<br>')}</div>`;
        break;
      case 'sign': {
        if (el.side === 'spread') {
          const n = el.items.length || 1;
          h += '<table class="sign spread"><tr>';
          for (const it of el.items) {
            h += '<td>';
            h += '<div class="sign-line">نام و امضا: ................................</div>';
            h += `<div class="sign-name">${esc(it.name || '')}</div>`;
            h += `<div class="sign-role">${esc(it.role || '')}</div>`;
            h += '</td>';
          }
          h += '</tr></table>';
        } else {
          const it = el.items[0] || {};
          h += '<table class="sign one"><tr><td class="sp"></td><td class="box">';
          h += `<div class="respect">${esc(el.closing || 'با احترام')}</div>`;
          h += '<div class="sign-line">................................</div>';
          h += `<div class="sign-name">${esc(it.name || '')}</div>`;
          h += `<div class="sign-role">${esc(it.role || '')}</div>`;
          h += '</td></tr></table>';
        }
        break;
      }
      case 'gap':
        h += `<div style="height:${(el.h || 200) / 20}pt"></div>`;
        break;
      case 'hr':
        h += '<hr class="rule">';
        break;
      default:
        break;
    }
  }
  return h;
}

const BASE_CSS = `
*{box-sizing:border-box;}
html,body{margin:0;padding:0;background:#fff;}
body{
  font-family:'BNazanin','B Nazanin','Segoe UI',Tahoma,Arial,sans-serif;
  font-size:12pt; line-height:1.9; color:#14181d; direction:rtl;
  -webkit-print-color-adjust:exact; print-color-adjust:exact;
  text-align:justify;
}
b,.b{font-weight:700;}
.i{font-style:italic;}
.u{text-decoration:underline;}
.st{text-decoration:line-through;}
.lh{margin:0 0 4pt;}
.lh .org{font-size:15pt;font-weight:700;line-height:1.5;}
.lh .dept{font-size:10.5pt;color:#5b6470;line-height:1.5;}
.lh.center{text-align:center;}
.lh.center+.doc-title{margin-top:2pt;}
.doc-title{text-align:center;font-size:17pt;font-weight:700;margin:8pt 0 3pt;line-height:1.5;}
.doc-title2{text-align:center;font-size:13.5pt;font-weight:700;margin:0 0 10pt;line-height:1.5;color:#2b3138;}
.doc-sub{text-align:center;font-size:12.5pt;color:#404850;margin:0 0 12pt;}
.sec{
  font-size:12.5pt;font-weight:700;margin:14pt 0 6pt;padding-bottom:2pt;
  border-bottom:0.8pt solid #cfd5dc; page-break-after:avoid;
}
table.kv{width:100%;border-collapse:collapse;margin:6pt 0 12pt;page-break-inside:avoid;}
table.kv td{border:0.7pt solid #b6bec7;padding:3.5pt 7pt;vertical-align:middle;font-size:11pt;}
table.kv td.lbl{background:#f1f4f7;font-weight:700;}
table.kv td.val{color:#14181d;}
table.meta{width:100%;border-collapse:collapse;margin:2pt 0 10pt;}
table.meta td.sp{width:56%;}
table.meta td.box{width:44%;vertical-align:top;font-size:11pt;line-height:1.7;}
.meta-line{white-space:nowrap;}
p.para{margin:0 0 5pt;text-align:justify;}
p.para.c{text-align:center;}
p.para.l{text-align:left;direction:ltr;}
p.para.r{text-align:right;}
p.para.j{text-align:justify;}
p.para.small{font-size:10.5pt;color:#4a525b;}
p.para.tight{margin-bottom:2pt;}
p.para.subject{border-bottom:0.8pt solid #4a525b;padding-bottom:2pt;margin-bottom:9pt;}
.h{margin:12pt 0 5pt;font-weight:700;page-break-after:avoid;}
.h1{font-size:14.5pt;} .h2{font-size:13.5pt;} .h3{font-size:12.5pt;}
ul.lst{list-style:none;margin:0 0 7pt;padding:0;}
ul.lst li{margin-bottom:3pt;text-align:justify;}
table.grid{width:100%;border-collapse:collapse;margin:7pt 0 8pt;page-break-inside:auto;}
table.grid th,table.grid td{border:0.7pt solid #b6bec7;padding:4pt 6pt;font-size:10.5pt;vertical-align:middle;line-height:1.7;}
table.grid th{background:#e9edf2;font-weight:700;text-align:center;}
table.grid tr{page-break-inside:avoid;}
.boxed{
  border:0.7pt solid #c3cad3;background:#fafbfc;padding:8pt 10pt;font-size:11.5pt;
  line-height:1.85;text-align:justify;margin:2pt 0 10pt;page-break-inside:avoid;
}
table.sign{width:100%;border-collapse:collapse;page-break-inside:avoid;}
table.sign.one td.sp{width:56%;}
table.sign.one td.box{width:44%;vertical-align:top;text-align:right;}
table.sign.spread td{text-align:center;vertical-align:top;padding:0 6pt;}
.respect{font-size:12pt;margin-bottom:14pt;}
.sign-line{font-size:10.5pt;color:#3c444d;margin-bottom:2pt;}
.sign-name{font-size:12pt;font-weight:700;}
.sign-role{font-size:10.5pt;color:#5b6470;}
hr.rule{border:0;border-top:0.7pt solid #cfd5dc;margin:10pt 0;}
.page-break{page-break-after:always;}
`;

function buildHtml(doc, forPreview, opts) {
  const composed = compose(doc);
  const bg = opts && opts.bg ? String(opts.bg) : null;
  // With an uploaded letterhead the template already carries the company
  // header, so the built-in one would be printed twice.
  const els = bg ? composed.els.filter((e) => e && e.e !== 'letterhead') : composed.els;
  const content = renderEls(els);

  // The print pipeline gets its margins from printToPDF options; the on-screen
  // preview must reproduce them itself.
  const previewCss = forPreview
    ? `@media screen{
        html{background:#e8eaee;}
        body{width:210mm;max-width:100%;min-height:297mm;margin:0 auto;
             padding:0.72in 0.72in 0.78in;box-sizing:border-box;background:#fff;}
      }`
    : '';

  const padTop = opts && Number.isFinite(Number(opts.pad)) ? Number(opts.pad) : 1;
  const bgCss = bg
    ? `
      html,body{background:transparent !important;}
      .tpl-bg{position:fixed;top:0;left:0;width:210mm;height:297mm;z-index:0;
              background:url('${bg}') center center / 100% 100% no-repeat;}
      .tpl-content{position:relative;z-index:1;padding:${padTop}in 0.72in 0.78in;}
      @media screen{
        html{background:#e8eaee !important;}
        body{width:210mm;max-width:100%;min-height:297mm;margin:0 auto;background:#fff !important;}
        .tpl-bg{display:none;}
      }
    `
    : '';

  const body = bg ? `<div class="tpl-bg"></div><div class="tpl-content">${content}</div>` : content;

  return (
    '<!DOCTYPE html><html dir="rtl" lang="fa"><head><meta charset="utf-8">' +
    `<style>${fontCss()}${BASE_CSS}${previewCss}${bgCss}</style></head><body>${body}</body></html>`
  );
}

/**
 * @param {object} doc
 * @param {import('electron').BrowserWindow} parent
 * @param {{bg?:string}} [opts]  bg = data-URL of a letterhead image
 * @returns {Promise<Buffer>}
 */
async function buildPdf(doc, parent, opts) {
  const { BrowserWindow } = require('electron');
  const bg = opts && opts.bg;
  const html = buildHtml(doc, false, opts);
  const tmp = path.join(os.tmpdir(), `mokatebeh-${Date.now()}-${Math.random().toString(36).slice(2)}.html`);
  fs.writeFileSync(tmp, html, 'utf8');

  const win = new BrowserWindow({
    show: false,
    width: 900,
    height: 1200,
    webPreferences: { javascript: true, sandbox: false, contextIsolation: true, offscreen: false },
  });

  try {
    await win.loadFile(tmp);
    try {
      await win.webContents.executeJavaScript(
        'document.fonts.ready.then(()=>true).catch(()=>true)',
        true
      );
    } catch (_) {
      /* ignore */
    }
    await new Promise((r) => setTimeout(r, 180));

    const boldB64 = fs.readFileSync(path.join(FONT_DIR, 'BNazanin-Bold.ttf')).toString('base64');
    const footer = `<div style="width:100%;font-family:'BNazanin';font-size:9pt;color:#808080;text-align:center;direction:rtl;">
      <style>@font-face{font-family:'BNazanin';src:url(data:font/ttf;base64,${boldB64}) format('truetype');font-weight:700;}</style>
      صفحه <span class="pageNumber"></span> از <span class="totalPages"></span></div>`;

    const pdf = await win.webContents.printToPDF(
      bg
        ? {
            pageSize: 'A4',
            printBackground: true,
            displayHeaderFooter: false,
            margins: { top: 0, bottom: 0, left: 0, right: 0 },
            preferCSSPageSize: false,
            generateDocumentOutline: false,
          }
        : {
            pageSize: 'A4',
            printBackground: true,
            displayHeaderFooter: true,
            headerTemplate: '<div></div>',
            footerTemplate: footer,
            margins: { top: 0.72, bottom: 0.78, left: 0.72, right: 0.72 },
            preferCSSPageSize: false,
            generateDocumentOutline: false,
          }
    );
    return pdf;
  } finally {
    try {
      if (!win.isDestroyed()) win.destroy();
    } catch (_) {
      /* ignore */
    }
    try {
      fs.unlinkSync(tmp);
    } catch (_) {
      /* ignore */
    }
  }
}

module.exports = { buildPdf, buildHtml };
