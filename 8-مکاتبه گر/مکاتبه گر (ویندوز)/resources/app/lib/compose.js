'use strict';
/**
 * compose.js — turns a document model into a neutral element list that all
 * three exporters (Word / Excel / PDF) render identically.
 */

const KIND_LABEL = {
  minutes: 'صورت‌جلسه',
  letter: 'نامه',
  tq: 'استعلام فنی (TQ)',
};

const LETTER_SUB_LABEL = {
  contractor: 'به پیمانکار',
  employer: 'به کارفرما',
  consultant: 'به مشاور',
  internal: 'داخلی',
};

function plain(runs) {
  return (runs || []).map((r) => r.text || '').join('');
}

function nonEmpty(s) {
  return typeof s === 'string' && s.trim().length > 0;
}

function blocksHaveContent(blocks) {
  if (!Array.isArray(blocks) || !blocks.length) return false;
  return blocks.some((b) => {
    if (b.t === 'p' || b.t === 'h') return nonEmpty(plain(b.runs));
    if (b.t === 'ul' || b.t === 'ol') return (b.items || []).some((i) => nonEmpty(plain(i.runs)));
    if (b.t === 'table') return (b.rows || []).length > 0;
    if (b.t === 'hr') return true;
    return false;
  });
}

/** Push editor blocks into the element stream. */
function pushBlocks(els, blocks, opts = {}) {
  for (const b of blocks || []) {
    if (b.t === 'p') {
      if (!nonEmpty(plain(b.runs))) continue;
      els.push({ e: 'p', runs: b.runs, align: b.align || 'justify' });
    } else if (b.t === 'h') {
      if (!nonEmpty(plain(b.runs))) continue;
      els.push({ e: 'h', level: b.level || 1, runs: b.runs, align: b.align || 'right' });
    } else if (b.t === 'ul' || b.t === 'ol') {
      const items = (b.items || []).filter((i) => nonEmpty(plain(i.runs)));
      if (!items.length) continue;
      els.push({ e: 'list', ordered: b.t === 'ol', items, align: b.align || 'justify' });
    } else if (b.t === 'table') {
      if (!(b.rows || []).length) continue;
      els.push({ e: 'table', rows: b.rows });
    } else if (b.t === 'hr') {
      els.push({ e: 'hr' });
    }
  }
}

function kvRow(pairs) {
  return pairs.filter((p) => nonEmpty(p.label));
}

/**
 * @param {object} doc  {kind, subKind, fields, blocks}
 * @returns {{els:Array, title:string, subtitle:string, kindLabel:string}}
 */
function compose(doc) {
  const f = doc.fields || {};
  const els = [];
  let title = '';
  let subtitle = '';

  const org = (f.org || '').trim();
  const dept = (f.orgSub || '').trim();

  if (doc.kind === 'letter') {
    const sub = LETTER_SUB_LABEL[doc.subKind] || 'نامه';
    title = nonEmpty(f.subject) ? f.subject.trim() : sub;
    subtitle = sub;

    els.push({ e: 'letterhead', org, dept });

    const meta = [];
    if (nonEmpty(f.number)) meta.push({ label: 'شماره', value: f.number.trim() });
    if (nonEmpty(f.date)) meta.push({ label: 'تاریخ', value: f.date.trim() });
    if (nonEmpty(f.attachment)) meta.push({ label: 'پیوست', value: f.attachment.trim() });
    if (nonEmpty(f.reference)) meta.push({ label: 'بازگشت به نامه شماره', value: f.reference.trim() });
    if (meta.length) els.push({ e: 'metaLeft', items: meta });

    if (nonEmpty(f.recipient)) {
      els.push({
        e: 'p',
        align: 'right',
        runs: [
          { text: 'به: ', b: true },
          { text: f.recipient.trim(), b: true },
        ],
        tight: true,
      });
    }
    if (nonEmpty(f.recipientAttn)) {
      els.push({ e: 'p', align: 'right', runs: [{ text: 'عطف به: ' + f.recipientAttn.trim() }], tight: true });
    }
    if (nonEmpty(f.subject)) {
      els.push({
        e: 'p',
        align: 'right',
        runs: [{ text: 'موضوع: ', b: true }, { text: f.subject.trim(), b: true }],
        underlineSubject: true,
        tight: true,
      });
    }
    if (nonEmpty(f.greeting)) {
      els.push({ e: 'p', align: 'right', runs: [{ text: f.greeting.trim() }], tight: true });
    }

    els.push({ e: 'gap', h: 60 });
    pushBlocks(els, doc.blocks);

    els.push({
      e: 'sign',
      items: [{ name: f.sender || '', role: f.senderTitle || '', org }],
      side: 'end',
      closing: nonEmpty(f.closing) ? f.closing.trim() : 'با احترام',
    });

    if (nonEmpty(f.cc)) {
      els.push({ e: 'p', align: 'right', runs: [{ text: 'رونوشت: ', b: true }, { text: f.cc.trim() }], small: true, before: 240 });
    }
    if (nonEmpty(f.footerNote)) {
      els.push({ e: 'p', align: 'right', runs: [{ text: f.footerNote.trim() }], small: true });
    }
    return { els, title, subtitle, kindLabel: KIND_LABEL.letter, org, dept, fileLabel: 'نامه ' + (LETTER_SUB_LABEL[doc.subKind] || '') };
  }

  if (doc.kind === 'minutes') {
    title = 'صورت‌جلسه' + (nonEmpty(f.number) ? ' شماره ' + f.number.trim() : '');
    subtitle = nonEmpty(f.subject) ? f.subject.trim() : '';

    els.push({ e: 'letterhead', org, dept, center: true });
    els.push({ e: 'title', text: title });
    if (subtitle) els.push({ e: 'subtitle', text: subtitle });

    const row1 = kvRow([
      { label: 'شماره', value: f.number },
      { label: 'تاریخ', value: f.date },
    ]);
    const row2 = kvRow([
      { label: 'محل برگزاری', value: f.place },
      { label: 'ساعت', value: [f.timeStart, f.timeEnd].filter(nonEmpty).join(' تا ') },
    ]);
    const row3 = kvRow([
      { label: 'رئیس جلسه', value: f.chairman },
      { label: 'دبیر جلسه', value: f.secretary },
    ]);
    const kvRows = [row1, row2, row3].filter((r) => r.length);
    if (kvRows.length) els.push({ e: 'kv', rows: kvRows });

    const attendees = (f.attendees || []).filter((a) => nonEmpty(a.name) || nonEmpty(a.role));
    if (attendees.length) {
      els.push({ e: 'section', text: 'حاضرین جلسه' });
      els.push({
        e: 'table',
        rows: [
          [
            { text: 'ردیف', header: true, align: 'center' },
            { text: 'نام و نام خانوادگی', header: true, align: 'center' },
            { text: 'سمت / سازمان', header: true, align: 'center' },
            { text: 'امضا', header: true, align: 'center' },
          ],
          ...attendees.map((a, i) => [
            { text: String(i + 1), align: 'center' },
            { text: a.name || '' },
            { text: a.role || '' },
            { text: '' },
          ]),
        ],
        widths: [8, 34, 38, 20],
      });
    }

    if (nonEmpty(f.agenda)) {
      els.push({ e: 'section', text: 'دستور جلسه' });
      els.push({ e: 'p', runs: [{ text: f.agenda.trim() }], align: 'justify' });
    }

    if (blocksHaveContent(doc.blocks)) {
      els.push({ e: 'section', text: 'متن و مصوبات جلسه' });
      pushBlocks(els, doc.blocks);
    }

    const signers = (f.attendees || []).filter((a) => nonEmpty(a.name)).slice(0, 3);
    // When an attendees table is present it already carries a signature column,
    // so a separate signature block would be redundant (and can push a blank page).
    if (!attendees.length) {
      const signItems = signers.length
        ? signers.map((a) => ({ name: a.name, role: a.role || '' }))
        : [{ name: f.chairman || '', role: 'رئیس جلسه' }];
      if (signItems.some((s) => nonEmpty(s.name))) {
        els.push({ e: 'gap', h: 140 });
        els.push({ e: 'sign', items: signItems, side: 'spread' });
      }
    }
    return { els, title, subtitle, kindLabel: KIND_LABEL.minutes, org, dept, fileLabel: 'صورت‌جلسه' };
  }

  // ---- TQ ----
  title = 'استعلام فنی' + (nonEmpty(f.number) ? ' — ' + f.number.trim() : '');
  subtitle = nonEmpty(f.subject) ? f.subject.trim() : '';

  els.push({ e: 'letterhead', org, dept, center: true });
  els.push({ e: 'title', text: 'Technical Query' });
  els.push({ e: 'title2', text: title });

  const tq1 = kvRow([
    { label: 'شماره TQ', value: f.number },
    { label: 'تاریخ', value: f.date },
  ]);
  const tq2 = kvRow([
    { label: 'پروژه', value: f.project },
    { label: 'رشته', value: f.discipline },
  ]);
  const tq3 = kvRow([
    { label: 'مرجع نقشه', value: f.drawingRef },
    { label: 'اولویت', value: f.priority },
  ]);
  const tq4 = kvRow([
    { label: 'موضوع', value: f.subject },
    { label: 'بخش', value: f.location },
  ]);
  const rows = [tq1, tq2, tq3, tq4].filter((r) => r.length);
  if (rows.length) els.push({ e: 'kv', rows });

  if (blocksHaveContent(doc.blocks)) {
    els.push({ e: 'section', text: 'شرح ابهام / سؤال فنی' });
    pushBlocks(els, doc.blocks);
  }

  if (nonEmpty(f.answer)) {
    els.push({ e: 'section', text: 'پاسخ / نظر مشاور' });
    els.push({ e: 'boxed', text: f.answer.trim() });
  }

  if (nonEmpty(f.impact)) {
    els.push({ e: 'section', text: 'اثر بر برنامه / هزینه' });
    els.push({ e: 'p', runs: [{ text: f.impact.trim() }], align: 'justify' });
  }

  const signItems = [];
  if (nonEmpty(f.sender)) signItems.push({ name: f.sender, role: f.senderTitle || 'تهیه‌کننده' });
  if (nonEmpty(f.reviewer)) signItems.push({ name: f.reviewer, role: f.reviewerTitle || 'تأییدکننده' });
  if (signItems.length) {
    els.push({ e: 'gap', h: 140 });
    els.push({ e: 'sign', items: signItems, side: 'spread' });
  }

  return { els, title, subtitle, kindLabel: KIND_LABEL.tq, org, dept, fileLabel: 'استعلام فنی' };
}

module.exports = { compose, KIND_LABEL, LETTER_SUB_LABEL, plain, nonEmpty };
