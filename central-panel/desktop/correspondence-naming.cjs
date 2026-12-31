'use strict';
// Functions preserved from legacy main.js at cbe835d9eddee02b32a9a6fcf1b94f6bb7e50060; settings passed explicitly.
const DEFAULT_NAME_PATTERNS = {
  checklist: '{نوع} {شماره} - {تاریخ}',
  permit: '{نوع} {شماره} - {تاریخ}',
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
// null preserves the pre-existing free-form pattern. Empty string is a valid separator.
function validSeparator(value) {
  return value===null||typeof value==='string'&&value.length<=12&&!/[\\/:*?"<>|{}\x00-\x1f]/.test(value);
}
function cleanComponent(value) {
  return String(value||'').replace(/[\\/]/g,'-').replace(/[:*?"<>|\x00-\x1f]/g,' ').replace(/\s+/g,' ').trim();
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
    'مرجع نقشه': f.drawingRef || '',
    'شماره مرجع': f.reference || '',
    'رئیس جلسه': f.chairman || '',
    'دبیر جلسه': f.secretary || '',
    'ساعت شروع': f.timeStart || '',
    'ساعت پایان': f.timeEnd || '',
    'سمت': f.senderTitle || '',
    'ساعت': fa(pad(now.getHours()) + '-' + pad(now.getMinutes())),
  };
}

/**
 * Renders the user's naming pattern for a document.
 * Empty tokens are removed together with the separator they leave behind,
 * so "نامه - {موضوع} - {تاریخ}" never turns into "نامه -  - ۱۴۰۵/۰۹/۱۰".
 */
function buildBaseName(doc, meta, patternsOverride, separators) {
  const patterns = patternsOverride || DEFAULT_NAME_PATTERNS;
  const kind = doc && doc.kind;
  let pattern = (patterns && patterns[kind]) || DEFAULT_NAME_PATTERNS[kind] || '{نوع} - {تاریخ}';
  pattern = String(pattern).trim();
  if (!pattern) pattern = DEFAULT_NAME_PATTERNS[kind] || '{نوع} - {تاریخ}';

  const tokens = nameTokens(doc || {}, meta || {});
  const separator=separators?.[kind];
  if(typeof separator==='string'&&validSeparator(separator)){
    const chunks=pattern.match(/\{[^{}]*\}|[^{}]+|[{}]/g)||[];
    const parts=chunks.map(raw=>/^\{[^{}]*\}$/.test(raw)?cleanComponent(tokens[raw.slice(1,-1).trim()]):cleanComponent(raw)).filter(Boolean);
    return sanitize(parts.join(separator)).replace(/[. ]+$/g,'')||sanitize(meta?.kindLabel)||'سند';
  }


  let out = pattern.replace(/\{([^{}]*)\}/g, (_m, rawKey) => {
    const key = String(rawKey).trim();
    return Object.prototype.hasOwnProperty.call(tokens, key) ? String(tokens[key] || '') : '';
  });

  out = out
    .replace(/[ \t\u00a0]+/g, ' ')
    // collapse separators that became empty: "a - - b" -> "a - b"
    .replace(/(\s[-–—_]\s*)+/g, ' - ')
    .replace(/(?:\s[-–—_]){2,}(?=\s|$)/g, ' -')
    .replace(/^[\s\-–—_]+/, '')
    .replace(/[\s\-–—_]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();

  return sanitize(out) || sanitize(meta && meta.kindLabel) || 'سند';
}
module.exports={DEFAULT_SETTINGS,DEFAULT_NAME_PATTERNS,buildBaseName,validSeparator};
