'use strict';
/**
 * xlsx.js — dependency-free OOXML spreadsheet generator, RTL sheet view,
 * B Nazanin everywhere, "B Nazanin" as the workbook default font.
 */
const { zip } = require('./zip');
const { compose, nonEmpty } = require('./compose');

const FONT = 'B Nazanin';

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '');
}

function colName(n) {
  let s = '';
  let x = n;
  while (x > 0) {
    const m = (x - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    x = Math.floor((x - 1) / 26);
  }
  return s;
}

/**
 * Excel does not run the full Unicode bidi algorithm on cell text unless the
 * paragraph direction is forced, so a leading digit/punctuation would jump to
 * the left of a right-aligned cell. A leading RLM pins the paragraph to RTL.
 */
function rtlGuard(s) {
  if (!s) return s;
  if (/^[0-9A-Za-z\u06F0-\u06F9\u0660-\u0669(\\[\-•.)]/.test(s)) return '\u200F' + s;
  return s;
}

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="1"><numFmt numFmtId="164" formatCode="General"/></numFmts>
<fonts count="6">
<font><sz val="11"/><name val="${FONT}"/><family val="2"/><charset val="178"/></font>
<font><b/><sz val="11"/><name val="${FONT}"/><family val="2"/><charset val="178"/></font>
<font><b/><sz val="16"/><name val="${FONT}"/><family val="2"/><charset val="178"/></font>
<font><b/><sz val="13"/><name val="${FONT}"/><family val="2"/><charset val="178"/></font>
<font><sz val="9"/><color rgb="FF6B7280"/><name val="${FONT}"/><family val="2"/><charset val="178"/></font>
<font><i/><sz val="9"/><color rgb="FF6B7280"/><name val="${FONT}"/><family val="2"/><charset val="178"/></font>
</fonts>
<fills count="5">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFE9EDF2"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFF4F6F8"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFDCE3EA"/><bgColor indexed="64"/></patternFill></fill>
</fills>
<borders count="3">
<border><left/><right/><top/><bottom/><diagonal/></border>
<border><left style="thin"><color rgb="FFBFC5CC"/></left><right style="thin"><color rgb="FFBFC5CC"/></right><top style="thin"><color rgb="FFBFC5CC"/></top><bottom style="thin"><color rgb="FFBFC5CC"/></bottom><diagonal/></border>
<border><left/><right/><top/><bottom style="thin"><color rgb="FF9AA4B0"/></bottom><diagonal/></border>
</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="14">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"><alignment horizontal="right" vertical="center" wrapText="1" readingOrder="2"/></xf>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1" readingOrder="2"/></xf>
<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1" readingOrder="2"/></xf>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1" readingOrder="2"/></xf>
<xf numFmtId="0" fontId="1" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1" readingOrder="2"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1" readingOrder="2"/></xf>
<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1" readingOrder="2"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1" readingOrder="2"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="right" vertical="top" wrapText="1" readingOrder="2"/></xf>
<xf numFmtId="0" fontId="3" fillId="4" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1" readingOrder="2"/></xf>
<xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1" readingOrder="2"/></xf>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="right" vertical="top" wrapText="1" readingOrder="2"/></xf>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1" readingOrder="2"/></xf>
<xf numFmtId="0" fontId="5" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1" readingOrder="2"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

// style indexes
const S = {
  default: 0,
  title: 1,
  sub: 2,
  docTitle: 3,
  label: 4,
  value: 5,
  th: 6,
  td: 7,
  body: 8,
  section: 9,
  small: 10,
  boldBody: 11,
  signName: 12,
  signRole: 13,
};

function sheetNameFor(kind) {
  return kind === 'minutes' ? 'صورت جلسه' : kind === 'letter' ? 'نامه' : 'TQ';
}

function plainRuns(runs) {
  return (runs || []).map((r) => r.text || '').join('');
}

function buildXlsx(doc) {
  const { els, title } = compose(doc);
  const f = doc.fields || {};

  // ---- determine column count ----
  let tableMax = 4;
  const scan = (arr) => {
    for (const el of arr) if (el.e === 'table') tableMax = Math.max(tableMax, Math.max(...el.rows.map((r) => r.length), 1));
  };
  scan(els);
  const NC = Math.max(4, Math.min(tableMax, 8));

  const widths = [];
  for (let i = 0; i < NC; i++) {
    const base = i < 4 ? [16, 30, 16, 30][i] : 20;
    widths.push(base);
  }

  // ---- row buffer ----
  const rows = [];
  const merges = [];

  function addRow(cells, height) {
    rows.push({ cells, height });
    return rows.length; // 1-based row index
  }

  function span(k) {
    if (k >= NC) return Array.from({ length: k }, () => 1);
    const base = Math.floor(NC / k);
    const rem = NC % k;
    const spans = Array.from({ length: k }, () => base);
    for (let i = 0; i < rem; i++) spans[k - 1 - i] += 1;
    return spans;
  }

  function mergedRow(cells, style, height) {
    const r = addRow(
      cells.map((c, i) => ({ v: c.v, s: c.s != null ? c.s : style })),
      height
    );
    if (cells.length > 1) merges.push({ r, c1: 1, c2: cells.length });
    return r;
  }

  function fullRow(value, style, height) {
    const cells = [];
    for (let i = 0; i < NC; i++) cells.push({ v: i === 0 ? value : '', s: style });
    return mergedRow(cells, style, height);
  }

  function blank() {
    addRow(Array.from({ length: NC }, () => ({ v: '', s: S.default })), 8);
  }

  // ---- header ----
  const org = (f.org || '').trim();
  const dept = (f.orgSub || '').trim();
  if (nonEmpty(org)) fullRow(org, S.title, 26);
  if (nonEmpty(dept)) fullRow(dept, S.sub, 20);
  if (nonEmpty(org) || nonEmpty(dept)) blank();

  // ---- body ----
  for (const el of els) {
    switch (el.e) {
      case 'letterhead':
        break; // already emitted
      case 'title':
        fullRow(el.text, S.docTitle, 28);
        break;
      case 'title2':
        fullRow(el.text, S.sub, 22);
        break;
      case 'subtitle':
        fullRow(el.text, S.sub, 20);
        blank();
        break;
      case 'section': {
        blank();
        const r = addRow(
          Array.from({ length: NC }, (_, i) => ({ v: i === 0 ? el.text : '', s: S.section })),
          24
        );
        merges.push({ r, c1: 1, c2: NC });
        break;
      }
      case 'kv': {
        for (const row of el.rows) {
          const cells = [];
          for (const pair of row) {
            cells.push({ v: pair.label, s: S.label });
            cells.push({ v: pair.value || '—', s: S.value });
          }
          while (cells.length < NC) cells.push({ v: '', s: cells.length % 2 === 0 ? S.label : S.value });
          addRow(cells.slice(0, NC), null);
        }
        blank();
        break;
      }
      case 'metaLeft': {
        for (const it of el.items) {
          const cells = [
            { v: it.label, s: S.label },
            { v: '', s: S.label },
            { v: it.value, s: S.value },
          ];
          for (let i = 3; i < NC; i++) cells.push({ v: '', s: S.value });
          const r = addRow(cells, null);
          merges.push({ r, c1: 1, c2: 2 });
          if (NC > 3) merges.push({ r, c1: 3, c2: NC });
        }
        blank();
        break;
      }
      case 'p': {
        const txt = plainRuns(el.runs);
        if (!nonEmpty(txt)) break;
        const r = addRow(Array.from({ length: NC }, (_, i) => ({ v: i === 0 ? txt : '', s: S.body })), null);
        if (NC > 1) merges.push({ r, c1: 1, c2: NC });
        break;
      }
      case 'h': {
        const txt = plainRuns(el.runs);
        if (!nonEmpty(txt)) break;
        const r = addRow(Array.from({ length: NC }, (_, i) => ({ v: i === 0 ? txt : '', s: S.boldBody })), null);
        if (NC > 1) merges.push({ r, c1: 1, c2: NC });
        break;
      }
      case 'list': {
        (el.items || []).forEach((it, i) => {
          const marker = el.ordered ? `${i + 1}.` : '•';
          const txt = marker + '  ' + plainRuns(it.runs);
          const pad = (it.level || 0) * 3;
          const r = addRow(
            Array.from({ length: NC }, (_, k) => ({ v: k === 0 ? ' '.repeat(pad) + txt : '', s: S.body })),
            null
          );
          if (NC > 1) merges.push({ r, c1: 1, c2: NC });
        });
        break;
      }
      case 'table': {
        const k = Math.max(...el.rows.map((r) => r.length), 1);
        const spans = span(k);
        blank();
        for (const row of el.rows) {
          const cells = [];
          let ci = 0;
          for (let i = 0; i < k; i++) {
            const cell = row[i] || {};
            const txt = cell.runs ? plainRuns(cell.runs) : cell.text != null ? String(cell.text) : '';
            cells.push({ v: txt, s: cell.header ? S.th : S.td });
            for (let s = 1; s < spans[i]; s++) cells.push({ v: '', s: cell.header ? S.th : S.td });
            ci += spans[i];
          }
          const r = addRow(cells, 22);
          let c = 1;
          for (let i = 0; i < k; i++) {
            if (spans[i] > 1) merges.push({ r, c1: c, c2: c + spans[i] - 1 });
            c += spans[i];
          }
        }
        blank();
        break;
      }
      case 'boxed': {
        const r = addRow(Array.from({ length: NC }, (_, i) => ({ v: i === 0 ? el.text : '', s: S.body })), null);
        if (NC > 1) merges.push({ r, c1: 1, c2: NC });
        blank();
        break;
      }
      case 'sign': {
        blank();
        if (el.side === 'spread') {
          const items = el.items;
          const k = Math.min(items.length, NC);
          const spans = span(k);
          const mk = (val, style) => {
            const cells = [];
            for (let i = 0; i < k; i++) {
              cells.push({ v: val(items[i]), s: style });
              for (let s = 1; s < spans[i]; s++) cells.push({ v: '', s: style });
            }
            return cells;
          };
          const r1 = addRow(mk(() => 'نام و امضا: ....................', S.td), 22);
          const r2 = addRow(mk((it) => it.name || '', S.signName), 20);
          const r3 = addRow(mk((it) => it.role || '', S.signRole), 18);
          for (const rr of [r1, r2, r3]) {
            let c = 1;
            for (let i = 0; i < k; i++) {
              if (spans[i] > 1) merges.push({ r: rr, c1: c, c2: c + spans[i] - 1 });
              c += spans[i];
            }
          }
        } else {
          const it = el.items[0] || {};
          blank();
          const r1 = addRow(Array.from({ length: NC }, (_, i) => ({ v: i === 0 ? 'با احترام' : '', s: S.body })), null);
          if (NC > 1) merges.push({ r: r1, c1: 1, c2: NC });
          const r2 = addRow(Array.from({ length: NC }, (_, i) => ({ v: i === 0 ? it.name || '' : '', s: S.boldBody })), null);
          if (NC > 1) merges.push({ r: r2, c1: 1, c2: NC });
          const r3 = addRow(Array.from({ length: NC }, (_, i) => ({ v: i === 0 ? it.role || '' : '', s: S.small })), null);
          if (NC > 1) merges.push({ r: r3, c1: 1, c2: NC });
        }
        break;
      }
      case 'gap':
        blank();
        break;
      case 'hr':
        blank();
        break;
      default:
        break;
    }
  }

  // ---- sheet xml ----
  let sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  sheet += '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">';
  sheet += '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>';
  sheet += `<sheetViews><sheetView rightToLeft="1" tabSelected="1" showGridLines="0" workbookViewId="0"/></sheetViews>`;
  sheet += '<sheetFormatPr defaultRowHeight="18"/>';
  sheet += '<cols>';
  widths.forEach((w, i) => {
    sheet += `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`;
  });
  sheet += '</cols>';
  sheet += '<sheetData>';

  rows.forEach((row, ri) => {
    const rn = ri + 1;
    sheet += row.height ? `<row r="${rn}" ht="${row.height}" customHeight="1">` : `<row r="${rn}">`;
    row.cells.forEach((cell, ci) => {
      const ref = colName(ci + 1) + rn;
      const v = cell.v == null ? '' : String(cell.v);
      const sAttr = cell.s ? ` s="${cell.s}"` : '';
      if (v === '') {
        sheet += `<c r="${ref}"${sAttr}/>`;
      } else {
        sheet += `<c r="${ref}"${sAttr} t="inlineStr"><is><t xml:space="preserve">${esc(rtlGuard(v))}</t></is></c>`;
      }
    });
    sheet += '</row>';
  });

  sheet += '</sheetData>';
  if (merges.length) {
    sheet += `<mergeCells count="${merges.length}">`;
    for (const m of merges) {
      sheet += `<mergeCell ref="${colName(m.c1)}${m.r}:${colName(m.c2)}${m.r}"/>`;
    }
    sheet += '</mergeCells>';
  }
  sheet += '<printOptions horizontalCentered="1"/>';
  sheet += '<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>';
  sheet += '<pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/>';
  sheet += '</worksheet>';

  const sheetName = sheetNameFor(doc.kind);
  const safeName = sheetName.replace(/[\\\/\?\*\[\]:]/g, '').slice(0, 31);

  const workbook =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<workbookPr/>' +
    '<bookViews><workbookView xWindow="0" yWindow="0" windowWidth="20000" windowHeight="12000"/></bookViews>' +
    `<sheets><sheet name="${esc(safeName)}" sheetId="1" r:id="rId1"/></sheets>` +
    '<calcPr calcId="171027"/>' +
    '</workbook>';

  const workbookRels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
    '</Relationships>';

  const contentTypes =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
    '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>' +
    '</Types>';

  const rootRels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
    '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>' +
    '</Relationships>';

  const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const core =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ' +
    'xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
    `<dc:title>${esc(title)}</dc:title><dc:creator>مکاتبه‌گر</dc:creator><cp:lastModifiedBy>مکاتبه‌گر</cp:lastModifiedBy>` +
    `<dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified>` +
    '</cp:coreProperties>';

  const app =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" ' +
    'xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">' +
    '<Application>MokatebehGar</Application></Properties>';

  return zip([
    { name: '[Content_Types].xml', data: contentTypes },
    { name: '_rels/.rels', data: rootRels },
    { name: 'xl/workbook.xml', data: workbook },
    { name: 'xl/_rels/workbook.xml.rels', data: workbookRels },
    { name: 'xl/styles.xml', data: STYLES },
    { name: 'xl/worksheets/sheet1.xml', data: sheet },
    { name: 'docProps/core.xml', data: core },
    { name: 'docProps/app.xml', data: app },
  ]);
}

module.exports = { buildXlsx };
