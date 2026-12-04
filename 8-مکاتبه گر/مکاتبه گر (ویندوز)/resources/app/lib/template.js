'use strict';
/**
 * template.js — fills an uploaded Word/Excel template with the document text.
 *
 * The template file is opened as a ZIP, only its XML text is touched, and
 * everything else (styles, headers, logos, fonts, column widths, merges…)
 * is written back byte-for-byte. That is what keeps the uploaded format
 * exactly as it was.
 */
const { unzip } = require('./unzip');
const { zip } = require('./zip');
const { buildTokens, plainBody } = require('./tokens');

/* --------------------------------------------------------------- xml utils */

function escXml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function decodeXml(s) {
  return String(s)
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, d) => String.fromCharCode(+d))
    .replace(/&amp;/g, '&');
}

/** All text nodes of a given tag, with their position in the raw xml. */
function textNodes(xml, tag) {
  const re = new RegExp(`<${tag}(\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'g');
  const out = [];
  let m;
  while ((m = re.exec(xml))) {
    const inner = m[2];
    out.push({
      start: m.index,
      end: m.index + m[0].length,
      attrs: m[1] || '',
      text: decodeXml(inner),
      raw: m[0],
    });
  }
  return out;
}

function rebuild(xml, nodes, texts, tag) {
  let out = '';
  let last = 0;
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    out += xml.slice(last, n.start);
    out += `<${tag}${n.attrs}>${escXml(texts[i])}</${tag}>`;
    last = n.end;
  }
  out += xml.slice(last);
  return out;
}

/**
 * Replaces `{{token}}` even when Word/Excel split it across several text runs.
 * @returns {{xml:string, count:number}}
 */
function replaceToken(xml, tag, token, value) {
  const needle = `{{${token}}}`;
  let count = 0;
  for (let guard = 0; guard < 200; guard++) {
    const nodes = textNodes(xml, tag);
    if (!nodes.length) break;
    const texts = nodes.map((n) => n.text);
    const plain = texts.join('');
    const at = plain.indexOf(needle);
    if (at < 0) break;

    const end = at + needle.length;
    let pos = 0;
    let sNode = -1;
    let sOff = 0;
    let eNode = -1;
    let eOff = 0;
    for (let i = 0; i < texts.length; i++) {
      const s = pos;
      const e = pos + texts[i].length;
      if (sNode < 0 && at >= s && at < e) {
        sNode = i;
        sOff = at - s;
      }
      if (end > s && end <= e) {
        eNode = i;
        eOff = end - s;
        break;
      }
      pos = e;
    }
    if (sNode < 0 || eNode < 0) break;

    const before = texts[sNode].slice(0, sOff);
    const after = texts[eNode].slice(eOff);
    texts[sNode] = before + String(value == null ? '' : value) + after;
    for (let i = sNode + 1; i <= eNode; i++) texts[i] = '';
    xml = rebuild(xml, nodes, texts, tag);
    count++;
  }
  return { xml, count };
}

function replaceAllTokens(xml, tag, tokens) {
  let total = 0;
  for (const key of Object.keys(tokens)) {
    if (key === 'متن') continue;
    const r = replaceToken(xml, tag, key, tokens[key]);
    xml = r.xml;
    total += r.count;
  }
  return { xml, count: total };
}

/* --------------------------------------------------------------- docx body */

const DEFAULT_RPR =
  '<w:rPr><w:rFonts w:ascii="B Nazanin" w:hAnsi="B Nazanin" w:cs="B Nazanin"/><w:sz w:val="24"/><w:szCs w:val="24"/><w:rtl/></w:rPr>';
const DEFAULT_PPR =
  '<w:pPr><w:bidi/><w:spacing w:before="0" w:after="120" w:line="300" w:lineRule="auto"/><w:jc w:val="both"/></w:pPr>';

function normalizePPr(pPr) {
  let out = pPr || DEFAULT_PPR;
  if (/^<w:pPr\/>$/.test(out)) out = '<w:pPr></w:pPr>';
  if (!/<w:bidi\/>/.test(out)) out = out.replace('<w:pPr>', '<w:pPr><w:bidi/>');
  return out;
}

function normalizeRPr(rPr) {
  let out = rPr || DEFAULT_RPR;
  if (/^<w:rPr\/>$/.test(out)) out = '<w:rPr></w:rPr>';
  if (!/<w:rtl\/>/.test(out)) out = out.replace('</w:rPr>', '<w:rtl/></w:rPr>');
  return out;
}

function withMarks(rPr, o) {
  let out = rPr;
  if (o && o.b && !/<w:b\/>/.test(out)) out = out.replace('</w:rPr>', '<w:b/><w:bCs/></w:rPr>');
  if (o && o.i && !/<w:i\/>/.test(out)) out = out.replace('</w:rPr>', '<w:i/><w:iCs/></w:rPr>');
  return out;
}

function runXml(text, baseRPr, o) {
  const rPr = withMarks(baseRPr, o || {});
  return `<w:r>${rPr}<w:t xml:space="preserve">${escXml(text)}</w:t></w:r>`;
}

function runsXml(runs, baseRPr) {
  return (runs || [])
    .map((r) => (r && r.text != null ? runXml(r.text, baseRPr, { b: r.b, i: r.i }) : ''))
    .join('');
}

function paraXml(inner, basePPr) {
  return `<w:p>${normalizePPr(basePPr)}${inner}</w:p>`;
}

function tableXml(rows, baseRPr) {
  if (!rows || !rows.length) return '';
  const cols = Math.max(...rows.map((r) => (r || []).length));
  const w = Math.floor(9000 / Math.max(1, cols));
  const border =
    '<w:tblBorders><w:top w:val="single" w:sz="6" w:color="7F7F7F"/><w:left w:val="single" w:sz="6" w:color="7F7F7F"/><w:bottom w:val="single" w:sz="6" w:color="7F7F7F"/><w:right w:val="single" w:sz="6" w:color="7F7F7F"/><w:insideH w:val="single" w:sz="6" w:color="7F7F7F"/><w:insideV w:val="single" w:sz="6" w:color="7F7F7F"/></w:tblBorders>';
  let x = `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:bidiVisual/>${border}</w:tblPr><w:tblGrid>`;
  for (let i = 0; i < cols; i++) x += `<w:gridCol w:w="${w}"/>`;
  x += '</w:tblGrid>';
  for (const row of rows) {
    x += '<w:tr><w:trPr><w:cantSplit/></w:trPr>';
    for (let c = 0; c < cols; c++) {
      const cell = (row || [])[c] || {};
      const pPr = `<w:pPr><w:bidi/><w:spacing w:before="20" w:after="20" w:line="260" w:lineRule="auto"/><w:jc w:val="${
        cell.header ? 'center' : cell.align || 'right'
      }"/></w:pPr>`;
      const rPr = withMarks(baseRPr, { b: cell.header });
      x += `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/></w:tcPr><w:p>${pPr}${runXml(
        cell.text || '',
        rPr
      )}</w:p></w:tc>`;
    }
    x += '</w:tr>';
  }
  return x + '</w:tbl>';
}

function blocksToDocx(blocks, basePPr, baseRPr) {
  let out = '';
  for (const b of blocks || []) {
    if (!b) continue;
    if (b.t === 'p' || b.t === 'h') {
      let pPr = basePPr;
      if (b.t === 'h') {
        pPr = normalizePPr(basePPr).replace(
          '</w:pPr>',
          `<w:keepNext/><w:outlineLvl w:val="${Math.max(0, (b.level || 1) - 1)}"/></w:pPr>`
        );
      }
      out += paraXml(runsXml(b.runs, baseRPr), pPr);
    } else if (b.t === 'ul' || b.t === 'ol') {
      let n = 0;
      for (const it of b.items || []) {
        n++;
        const mark = b.t === 'ol' ? `${n}. ` : '• ';
        const ind = `<w:ind w:right="${(it.level || 0) * 360}"/>`;
        const pPr = normalizePPr(basePPr).replace('</w:pPr>', `${ind}</w:pPr>`);
        out += paraXml(runXml(mark, baseRPr) + runsXml(it.runs, baseRPr), pPr);
      }
    } else if (b.t === 'table') {
      out += tableXml(b.rows, baseRPr);
      out += paraXml('', basePPr);
    }
  }
  return out;
}

/** Finds the paragraph that contains {{متن}} alone and returns its parts. */
function findBodyParagraph(xml) {
  const re = /<w:p(\s[^>]*)?>[\s\S]*?<\/w:p>/g;
  let m;
  while ((m = re.exec(xml))) {
    const raw = m[0];
    const texts = textNodes(raw, 'w:t').map((n) => n.text);
    const plain = texts.join('');
    if (plain.indexOf('{{متن}}') < 0) continue;
    const rest = plain.replace(/\{\{[^{}]*\}\}/g, '').replace(/[\s\u200c\u200f]/g, '');
    if (rest.length > 0) continue; // token shares the line with real text
    const pPr = (raw.match(/<w:pPr>[\s\S]*?<\/w:pPr>/) || [null])[0];
    const rPr = (raw.match(/<w:rPr>[\s\S]*?<\/w:rPr>/) || [null])[0];
    return { start: m.index, end: m.index + raw.length, pPr, rPr };
  }
  return null;
}

/* ---------------------------------------------------------------- docx api */

function applyDocxTemplate(buffer, doc, meta) {
  const entries = unzip(buffer);
  const tokens = buildTokens(doc, meta);
  const bodyXml = plainBody(doc.blocks);

  const docEntry = entries.find((e) => e.name === 'word/document.xml');
  if (!docEntry) throw new Error('این فایل یک سند Word معتبر نیست (document.xml پیدا نشد)');

  let xml = docEntry.data.toString('utf8');
  let used = 0;

  const body = findBodyParagraph(xml);
  if (body) {
    const generated = blocksToDocx(doc.blocks, body.pPr, body.rPr);
    xml = xml.slice(0, body.start) + generated + xml.slice(body.end);
    used++;
  }

  // inline {{متن}} (shares its line with other text) → flattened single line
  const flat = bodyXml.replace(/\s*\n+\s*/g, ' — ');
  const mt = replaceToken(xml, 'w:t', 'متن', flat);
  xml = mt.xml;
  used += mt.count;

  const rest = replaceAllTokens(xml, 'w:t', tokens);
  xml = rest.xml;

  if (!used) {
    // no placeholder at all → append the text at the end of the document
    const generated = blocksToDocx(doc.blocks, null, null);
    const sect = xml.lastIndexOf('<w:sectPr');
    if (sect > 0) xml = xml.slice(0, sect) + generated + xml.slice(sect);
    else xml = xml.replace('</w:body>', generated + '</w:body>');
  }

  docEntry.data = Buffer.from(xml, 'utf8');

  // headers / footers can carry {{شماره}} etc. too
  for (const e of entries) {
    if (/^word\/(header|footer)\d*\.xml$/.test(e.name)) {
      let h = e.data.toString('utf8');
      h = replaceAllTokens(h, 'w:t', tokens).xml;
      e.data = Buffer.from(h, 'utf8');
    }
  }

  return zip(entries.map((e) => ({ name: e.name, data: e.data })));
}

/* ---------------------------------------------------------------- xlsx api */

function applyXlsxTemplate(buffer, doc, meta) {
  const entries = unzip(buffer);
  const tokens = buildTokens(doc, meta);
  const bodyText = plainBody(doc.blocks);

  const targets = entries.filter(
    (e) => e.name === 'xl/sharedStrings.xml' || /^xl\/worksheets\/sheet\d+\.xml$/.test(e.name)
  );
  if (!targets.length) throw new Error('این فایل یک فایل اکسل معتبر نیست');

  for (const e of targets) {
    let xml = e.data.toString('utf8');
    // {{متن}} → multi-line cell text (Excel keeps the line breaks with wrap on)
    const mt = replaceToken(xml, 't', 'متن', bodyText);
    xml = mt.xml;
    xml = replaceAllTokens(xml, 't', tokens).xml;
    e.data = Buffer.from(xml, 'utf8');
  }

  return zip(entries.map((e) => ({ name: e.name, data: e.data })));
}

module.exports = { applyDocxTemplate, applyXlsxTemplate };
