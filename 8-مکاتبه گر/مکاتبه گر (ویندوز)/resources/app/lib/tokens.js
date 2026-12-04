'use strict';
/** Shared placeholder tokens for file names and for document templates. */

const FA = '۰۱۲۳۴۵۶۷۸۹';

function faNum(v) {
  return String(v == null ? '' : v).replace(/\d/g, (d) => FA[+d]);
}

function runText(runs) {
  return (runs || []).map((r) => (r && r.text != null ? r.text : '')).join('');
}

/** Plain-text rendering of the editor blocks (used by {{متن}} in Excel cells). */
function plainBody(blocks) {
  const out = [];
  for (const b of blocks || []) {
    if (!b) continue;
    if (b.t === 'p' || b.t === 'h') out.push(runText(b.runs));
    else if (b.t === 'ul' || b.t === 'ol') {
      let n = 0;
      for (const it of b.items || []) {
        n++;
        const mark = b.t === 'ol' ? `${faNum(n)}. ` : '• ';
        out.push('　'.repeat(it.level || 0) + mark + runText(it.runs));
      }
    } else if (b.t === 'table') {
      for (const row of b.rows || []) {
        out.push((row || []).map((c) => (c && c.text != null ? c.text : '')).join(' | '));
      }
    }
  }
  return out.join('\n');
}

function buildTokens(doc, meta) {
  const f = (doc && doc.fields) || {};
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return {
    'نوع': (meta && (meta.fileLabel || meta.kindLabel)) || '',
    'شماره': f.number || '',
    'تاریخ': f.date || '',
    'موضوع': (meta && meta.title) || f.subject || '',
    'گیرنده': f.recipient || '',
    'گیرنده‌عطف': f.recipientAttn || '',
    'پروژه': f.project || '',
    'رشته': f.discipline || '',
    'محل': f.place || '',
    'شرکت': f.org || '',
    'واحد': f.orgSub || '',
    'امضا': f.sender || '',
    'سمت': f.senderTitle || '',
    'اولویت': f.priority || '',
    'پیوست': f.attachment || '',
    'رونوشت': f.cc || '',
    'ساعت': faNum(pad(now.getHours()) + ':' + pad(now.getMinutes())),
    'متن': plainBody(doc && doc.blocks),
  };
}

module.exports = { buildTokens, plainBody, faNum };
