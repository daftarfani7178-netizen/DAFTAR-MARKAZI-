'use strict';
/**
 * docx.js — dependency-free OOXML Word generator tuned for Persian (RTL).
 * Everything is written with w:bidi / w:rtl / w:cs so Word treats the text
 * as right-to-left complex script and uses "B Nazanin".
 */
const { zip } = require('./zip');
const { compose, plain, nonEmpty } = require('./compose');

const FONT = 'B Nazanin';
const PAGE_W = 11906; // A4 twips
const PAGE_H = 16838;
const MARGIN = 1134; // 2 cm
const USABLE = PAGE_W - MARGIN * 2;

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\u000b/g, ' ');
}

function normPt(v, fallback) {
  if (!v && v !== 0) return fallback;
  const n = Number(v);
  if (!isFinite(n) || n <= 0) return fallback;
  return n > 40 ? n * 0.75 : n; // px -> pt
}

/** Run properties. `para` = true strips <w:rtl/> (invalid inside pPr). */
function rPr(o = {}, para) {
  const pt = normPt(o.sz, 12);
  const half = Math.max(2, Math.round(pt * 2));
  let x = `<w:rPr><w:rFonts w:ascii="${FONT}" w:hAnsi="${FONT}" w:eastAsia="${FONT}" w:cs="${FONT}"/>`;
  if (o.b) x += '<w:b/><w:bCs/>';
  if (o.i) x += '<w:i/><w:iCs/>';
  if (o.st) x += '<w:strike/>';
  if (o.color) x += `<w:color w:val="${o.color}"/>`;
  x += `<w:sz w:val="${half}"/><w:szCs w:val="${half}"/>`;
  if (o.u) x += '<w:u w:val="single"/>';
  if (!para && o.rtl !== false) x += '<w:rtl/>';
  x += '</w:rPr>';
  return x;
}

function runsXml(runs, base = {}) {
  let out = '';
  for (const r of runs || []) {
    if (!r || r.text == null) continue;
    const txt = String(r.text);
    if (!txt) continue;
    const o = {
      b: base.b || r.b,
      i: base.i || r.i,
      u: base.u || r.u,
      st: base.st || r.st,
      color: r.color || base.color,
      sz: r.sz || base.sz,
    };
    const chunks = txt.split('\n');
    out += `<w:r>${rPr(o)}`;
    chunks.forEach((c, i) => {
      if (i) out += '<w:br/>';
      if (c) out += `<w:t xml:space="preserve">${esc(c)}</w:t>`;
    });
    out += '</w:r>';
  }
  return out;
}

const BORDER_RULE = (color = '9aa0a6', sz = 6) =>
  `<w:pBdr><w:bottom w:val="single" w:sz="${sz}" w:space="4" w:color="${color}"/></w:pBdr>`;

function pXml(runs, o = {}) {
  const align = o.align === 'center' ? 'center' : o.align === 'left' ? 'left' : 'both';
  const after = o.after != null ? o.after : 120;
  const before = o.before != null ? o.before : 0;
  const line = o.line || 320;
  // CT_PPr child order: keepNext, pBdr, bidi, spacing, ind, jc, rPr
  let pPr = '<w:pPr>';
  if (o.keepNext) pPr += '<w:keepNext/>';
  if (o.bdr) pPr += o.bdr;
  pPr += '<w:bidi/>';
  pPr += `<w:spacing w:before="${before}" w:after="${after}" w:line="${line}" w:lineRule="auto"/>`;
  if (o.ind) pPr += o.ind;
  pPr += `<w:jc w:val="${align}"/>`;
  pPr += rPr({ sz: o.sz, b: o.b }, true);
  pPr += '</w:pPr>';
  const body = typeof runs === 'string' ? `<w:r>${rPr({ sz: o.sz, b: o.b })}<w:t xml:space="preserve">${esc(runs)}</w:t></w:r>` : runsXml(runs, { sz: o.sz, b: o.b });
  return `<w:p>${pPr}${body || ''}</w:p>`;
}

function emptyP() {
  return `<w:p><w:pPr><w:bidi/><w:spacing w:before="0" w:after="0" w:line="140" w:lineRule="exact"/><w:rPr><w:sz w:val="6"/><w:szCs w:val="6"/></w:rPr></w:pPr></w:p>`;
}

const BORDERS = (sz = 4, color = '7f7f7f') => `<w:tblBorders>
<w:top w:val="single" w:sz="${sz}" w:space="0" w:color="${color}"/>
<w:left w:val="single" w:sz="${sz}" w:space="0" w:color="${color}"/>
<w:bottom w:val="single" w:sz="${sz}" w:space="0" w:color="${color}"/>
<w:right w:val="single" w:sz="${sz}" w:space="0" w:color="${color}"/>
<w:insideH w:val="single" w:sz="${sz}" w:space="0" w:color="${color}"/>
<w:insideV w:val="single" w:sz="${sz}" w:space="0" w:color="${color}"/>
</w:tblBorders>`;

const NO_BORDERS = `<w:tblBorders>
<w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/>
<w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/>
<w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/>
<w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/>
<w:insideH w:val="none" w:sz="0" w:space="0" w:color="auto"/>
<w:insideV w:val="none" w:sz="0" w:space="0" w:color="auto"/>
</w:tblBorders>`;

/**
 * @param {Array<Array<{runs?, text?, header?, align?, colspan?, fill?}>>} rows
 * @param {{widths?:number[], borders?:string, headerFill?:string, fontSz?:number}} o
 */
function tableXml(rows, o = {}) {
  const widths = o.widths && o.widths.length ? o.widths : null;
  const nCols = widths ? widths.length : Math.max(...rows.map((r) => r.reduce((a, c) => a + (c.colspan || 1), 0)));
  const colW = widths
    ? widths.map((w) => Math.round((w / widths.reduce((a, b) => a + b, 0)) * USABLE))
    : Array.from({ length: nCols }, () => Math.round(USABLE / nCols));

  let x = `<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="${USABLE}" w:type="dxa"/><w:jc w:val="center"/>`;
  x += o.borders || BORDERS();
  x += '<w:tblLayout w:type="fixed"/>';
  x += `<w:tblCellMar><w:top w:w="60" w:type="dxa"/><w:left w:w="90" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/><w:right w:w="90" w:type="dxa"/></w:tblCellMar>`;
  x += '</w:tblPr><w:tblGrid>';
  for (const w of colW) x += `<w:gridCol w:w="${w}"/>`;
  x += '</w:tblGrid>';

  rows.forEach((row, ri) => {
    x += '<w:tr><w:trPr><w:cantSplit/></w:trPr>';
    let ci = 0;
    for (const cell of row) {
      const span = cell.colspan || 1;
      let w = 0;
      for (let k = 0; k < span; k++) w += colW[ci + k] || 0;
      ci += span;
      const isHead = !!cell.header;
      const fill = cell.fill || (isHead ? o.headerFill || 'EFEFEF' : null);
      let tcPr = '<w:tcPr>';
      tcPr += `<w:tcW w:w="${w}" w:type="dxa"/>`;
      if (span > 1) tcPr += `<w:gridSpan w:val="${span}"/>`;
      if (fill) tcPr += `<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>`;
      tcPr += '<w:vAlign w:val="center"/></w:tcPr>';

      const sz = cell.sz || o.fontSz || 12;
      let body = '';
      if (cell.runs && cell.runs.length) {
        body = pXml(cell.runs, { align: cell.align || (isHead ? 'center' : 'right'), sz, b: isHead || cell.b, after: 0, line: 260 });
      } else {
        body = pXml(cell.text != null ? String(cell.text) : '', { align: cell.align || (isHead ? 'center' : 'right'), sz, b: isHead || cell.b, after: 0, line: 260 });
      }
      x += `<w:tc>${tcPr}${body}</w:tc>`;
    }
    // pad missing cells
    let used = row.reduce((a, c) => a + (c.colspan || 1), 0);
    while (used < nCols) {
      x += `<w:tc><w:tcPr><w:tcW w:w="${colW[used] || 0}" w:type="dxa"/></w:tcPr>${pXml('', { after: 0 })}</w:tc>`;
      used++;
    }
    x += '</w:tr>';
  });
  x += '</w:tbl>';
  return x;
}

function letterheadXml(org, dept, center) {
  if (!nonEmpty(org) && !nonEmpty(dept)) return '';
  const al = center ? 'center' : 'right';
  let x = '';
  if (nonEmpty(org)) x += pXml([{ text: org, b: true, sz: 15 }], { align: al, after: 20, line: 280 });
  if (nonEmpty(dept)) x += pXml([{ text: dept, sz: 10.5, color: '595959' }], { align: al, after: 40, line: 260 });
  return x;
}

function kvXml(rows) {
  const out = [];
  for (const row of rows) {
    const cells = [];
    for (const pair of row) {
      cells.push({ text: pair.label + ':', header: true, align: 'right', fill: 'F2F2F2', sz: 11 });
      cells.push({ text: pair.value || '—', align: 'right', sz: 11 });
    }
    while (cells.length < 4) cells.push({ text: '', header: true, fill: 'F2F2F2' }, { text: '' });
    out.push(cells);
  }
  return tableXml(out, { widths: [1500, 3319, 1500, 3319], fontSz: 11 });
}

function signSpreadXml(items) {
  if (!items.length) return '';
  const n = items.length;
  const w = Array.from({ length: n }, () => 100 / n);
  const row = items.map(() => ({ runs: [{ text: 'نام و امضا: ................................', sz: 11 }], align: 'center' }));
  const names = items.map((it) => ({ runs: [{ text: it.name || '', b: true, sz: 11.5 }], align: 'center' }));
  const roles = items.map((it) => ({ runs: [{ text: it.role || '', sz: 10.5, color: '595959' }], align: 'center' }));
  return tableXml([row, names, roles], { widths: w, borders: NO_BORDERS });
}

/** Sign block rendered as a 2-col borderless table with the block in the LEFT cell. */
function signXmlLetter(item, closing) {
  const cellXml =
    pXml([{ text: closing || 'با احترام', sz: 12 }], { align: 'right', after: 200, before: 160 }) +
    pXml([{ text: '................................', sz: 12 }], { align: 'right', after: 40 }) +
    pXml([{ text: item.name || '', b: true, sz: 12 }], { align: 'right', after: 0 }) +
    pXml([{ text: item.role || '', sz: 10.5, color: '595959' }], { align: 'right', after: 0 });
  const w = [Math.round(USABLE * 0.55), Math.round(USABLE * 0.45)];
  let x = `<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="${USABLE}" w:type="dxa"/><w:jc w:val="center"/>${NO_BORDERS}<w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="${w[0]}"/><w:gridCol w:w="${w[1]}"/></w:tblGrid>`;
  x += `<w:tr><w:trPr><w:cantSplit/></w:trPr><w:tc><w:tcPr><w:tcW w:w="${w[0]}" w:type="dxa"/></w:tcPr>${emptyP()}</w:tc>`;
  x += `<w:tc><w:tcPr><w:tcW w:w="${w[1]}" w:type="dxa"/></w:tcPr>${cellXml}</w:tc></w:tr></w:tbl>`;
  return x;
}

function boxedXml(text) {
  const w = USABLE;
  const cell = pXml([{ text }], { align: 'justify', sz: 12, after: 0 });
  let x = `<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="${w}" w:type="dxa"/><w:jc w:val="center"/>${BORDERS(4, 'bfbfbf')}<w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="${w}"/></w:tblGrid>`;
  x += `<w:tr><w:trPr><w:cantSplit/></w:trPr><w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="FAFAFA"/></w:tcPr>${cell}</w:tc></w:tr></w:tbl>`;
  return x;
}

function renderEls(els) {
  let x = '';
  for (const el of els) {
    switch (el.e) {
      case 'letterhead':
        x += letterheadXml(el.org, el.dept, el.center);
        break;
      case 'title':
        x += pXml([{ text: el.text, b: true, sz: 17 }], { align: 'center', after: 80, before: 120, line: 300 });
        break;
      case 'title2':
        x += pXml([{ text: el.text, b: true, sz: 13.5 }], { align: 'center', after: 120, line: 280 });
        break;
      case 'subtitle':
        x += pXml([{ text: el.text, sz: 12.5, color: '404040' }], { align: 'center', after: 160, line: 280 });
        break;
      case 'section':
        x += pXml([{ text: el.text, b: true, sz: 12.5 }], { align: 'right', after: 100, before: 220, bdr: BORDER_RULE('d0d0d0', 6), keepNext: true });
        break;
      case 'kv':
        x += kvXml(el.rows);
        x += emptyP();
        break;
      case 'metaLeft': {
        const cellXml = el.items.map((it) => pXml([{ text: it.label + ': ', b: true, sz: 11 }, { text: it.value, sz: 11 }], { align: 'left', after: 0, line: 260 })).join('');
        const w = [Math.round(USABLE * 0.58), Math.round(USABLE * 0.42)];
        x += `<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="${USABLE}" w:type="dxa"/><w:jc w:val="center"/>${NO_BORDERS}<w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="${w[0]}"/><w:gridCol w:w="${w[1]}"/></w:tblGrid>`;
        x += `<w:tr><w:trPr><w:cantSplit/></w:trPr><w:tc><w:tcPr><w:tcW w:w="${w[0]}" w:type="dxa"/></w:tcPr>${emptyP()}</w:tc>`;
        x += `<w:tc><w:tcPr><w:tcW w:w="${w[1]}" w:type="dxa"/></w:tcPr>${cellXml}</w:tc></w:tr></w:tbl>`;
        x += emptyP();
        break;
      }
      case 'p': {
        const opts = { align: el.align, sz: el.small ? 10 : 12, after: el.tight ? 60 : 120, before: el.before || 0 };
        if (el.underlineSubject) opts.bdr = BORDER_RULE('404040', 4);
        x += pXml(el.runs, opts);
        break;
      }
      case 'h': {
        const sz = el.level === 1 ? 14.5 : el.level === 2 ? 13.5 : 12.5;
        x += pXml(el.runs, { align: el.align === 'center' ? 'center' : 'right', sz, b: true, after: 90, before: 180, keepNext: true });
        break;
      }
      case 'list': {
        const items = el.items || [];
        items.forEach((it, i) => {
          const marker = el.ordered ? `${i + 1}.` : '•';
          const lvl = it.level || 0;
          x += pXml(
            [{ text: marker + '\u00a0\u00a0', b: el.ordered }, ...(it.runs || [])],
            { align: el.align === 'center' ? 'center' : 'both', after: 60, ind: `<w:ind w:right="${360 + lvl * 360}" w:hanging="360"/>` }
          );
        });
        break;
      }
      case 'table': {
        const rows = (el.rows || []).map((r) =>
          r.map((c) => ({ runs: c.runs, text: c.text, header: c.header, align: c.align, colspan: c.colspan }))
        );
        if (!rows.length) break;
        x += tableXml(rows, { fontSz: 10.5 });
        x += emptyP();
        break;
      }
      case 'boxed':
        x += boxedXml(el.text);
        x += emptyP();
        break;
      case 'sign':
        if (el.side === 'end') x += signXmlLetter(el.items[0], el.closing);
        else x += signSpreadXml(el.items);
        break;
      case 'gap':
        x += `<w:p><w:pPr><w:bidi/><w:spacing w:before="0" w:after="${el.h || 200}" w:line="240" w:lineRule="auto"/></w:pPr></w:p>`;
        break;
      case 'hr':
        x += pXml('', { bdr: BORDER_RULE('bfbfbf', 4), after: 120 });
        break;
      default:
        break;
    }
  }
  return x;
}

function buildDocx(doc) {
  const { els, title } = compose(doc);
  const body = renderEls(els);

  const sectPr =
    '<w:sectPr>' +
    '<w:footerReference w:type="default" r:id="rId3"/>' +
    `<w:pgSz w:w="${PAGE_W}" w:h="${PAGE_H}"/>` +
    `<w:pgMar w:top="${MARGIN}" w:right="${MARGIN}" w:bottom="${MARGIN}" w:left="${MARGIN}" w:header="708" w:footer="708" w:gutter="0"/>` +
    '<w:cols w:space="425"/>' +
    '<w:bidi/>' +
    '<w:docGrid w:linePitch="360"/>' +
    '</w:sectPr>';

  const documentXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
    'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">' +
    `<w:body>${body}${sectPr}</w:body></w:document>`;

  const footerXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<w:p><w:pPr><w:bidi/><w:jc w:val="center"/><w:spacing w:before="0" w:after="0"/>' +
    rPr({ sz: 9, color: '808080' }, true) +
    '</w:pPr>' +
    `<w:r>${rPr({ sz: 9, color: '808080' })}<w:t xml:space="preserve">صفحه </w:t></w:r>` +
    `<w:r>${rPr({ sz: 9, color: '808080' })}<w:fldChar w:fldCharType="begin"/></w:r>` +
    `<w:r>${rPr({ sz: 9, color: '808080' })}<w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>` +
    `<w:r>${rPr({ sz: 9, color: '808080' })}<w:fldChar w:fldCharType="separate"/></w:r>` +
    `<w:r>${rPr({ sz: 9, color: '808080' })}<w:t>1</w:t></w:r>` +
    `<w:r>${rPr({ sz: 9, color: '808080' })}<w:fldChar w:fldCharType="end"/></w:r>` +
    `<w:r>${rPr({ sz: 9, color: '808080' })}<w:t xml:space="preserve"> از </w:t></w:r>` +
    `<w:r>${rPr({ sz: 9, color: '808080' })}<w:fldChar w:fldCharType="begin"/></w:r>` +
    `<w:r>${rPr({ sz: 9, color: '808080' })}<w:instrText xml:space="preserve"> NUMPAGES </w:instrText></w:r>` +
    `<w:r>${rPr({ sz: 9, color: '808080' })}<w:fldChar w:fldCharType="separate"/></w:r>` +
    `<w:r>${rPr({ sz: 9, color: '808080' })}<w:t>1</w:t></w:r>` +
    `<w:r>${rPr({ sz: 9, color: '808080' })}<w:fldChar w:fldCharType="end"/></w:r>` +
    '</w:p></w:ftr>';

  const stylesXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    '<w:docDefaults><w:rPrDefault><w:rPr>' +
    `<w:rFonts w:ascii="${FONT}" w:hAnsi="${FONT}" w:eastAsia="${FONT}" w:cs="${FONT}"/>` +
    '<w:sz w:val="24"/><w:szCs w:val="24"/>' +
    '<w:lang w:val="en-US" w:eastAsia="fa-IR" w:bidi="fa-IR"/>' +
    '</w:rPr></w:rPrDefault>' +
    '<w:pPrDefault><w:pPr><w:bidi/><w:spacing w:before="0" w:after="120" w:line="320" w:lineRule="auto"/><w:jc w:val="both"/></w:pPr></w:pPrDefault>' +
    '</w:docDefaults>' +
    '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/>' +
    `<w:rPr><w:rFonts w:ascii="${FONT}" w:hAnsi="${FONT}" w:cs="${FONT}"/><w:sz w:val="24"/><w:szCs w:val="24"/><w:rtl/></w:rPr></w:style>` +
    '<w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:tblPr>' + BORDERS(4, '7f7f7f') + '</w:tblPr></w:style>' +
    '</w:styles>';

  const settingsXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    '<w:zoom w:percent="100"/><w:defaultTabStop w:val="720"/>' +
    '<w:characterSpacingControl w:val="doNotCompress"/>' +
    '<w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat>' +
    '<w:themeFontLang w:val="en-US" w:eastAsia="fa-IR" w:bidi="fa-IR"/>' +
    '<w:clrSchemeMapping w:bg1="light1" w:t1="dark1" w:bg2="light2" w:t2="dark2" w:accent1="accent1" w:accent2="accent2" w:accent3="accent3" w:accent4="accent4" w:accent5="accent5" w:accent6="accent6" w:hyperlink="hyperlink" w:followedHyperlink="followedHyperlink"/>' +
    '</w:settings>';

  const fontTableXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:fonts xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    `<w:font w:name="${FONT}"><w:charset w:val="B2"/><w:family w:val="swiss"/><w:pitch w:val="variable"/></w:font>` +
    '</w:fonts>';

  const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const coreXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ' +
    'xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" ' +
    'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
    `<dc:title>${esc(title)}</dc:title><dc:creator>مکاتبه‌گر</dc:creator><cp:lastModifiedBy>مکاتبه‌گر</cp:lastModifiedBy>` +
    `<dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created>` +
    `<dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified>` +
    '</cp:coreProperties>';

  const appXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" ' +
    'xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">' +
    '<Application>MokatebehGar</Application><DocSecurity>0</DocSecurity><ScaleCrop>false</ScaleCrop>' +
    '</Properties>';

  const contentTypes =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
    '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
    '<Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>' +
    '<Override PartName="/word/fontTable.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml"/>' +
    '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>' +
    '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
    '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>' +
    '</Types>';

  const rootRels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
    '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>' +
    '</Relationships>';

  const docRels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>' +
    '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>' +
    '<Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/fontTable" Target="fontTable.xml"/>' +
    '</Relationships>';

  return zip([
    { name: '[Content_Types].xml', data: contentTypes },
    { name: '_rels/.rels', data: rootRels },
    { name: 'word/document.xml', data: documentXml },
    { name: 'word/_rels/document.xml.rels', data: docRels },
    { name: 'word/styles.xml', data: stylesXml },
    { name: 'word/settings.xml', data: settingsXml },
    { name: 'word/fontTable.xml', data: fontTableXml },
    { name: 'word/footer1.xml', data: footerXml },
    { name: 'docProps/core.xml', data: coreXml },
    { name: 'docProps/app.xml', data: appXml },
  ]);
}

module.exports = { buildDocx };
