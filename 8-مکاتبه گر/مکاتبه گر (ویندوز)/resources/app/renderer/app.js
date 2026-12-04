'use strict';

/* ============================================================ helpers */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

const editor = $('#editor');

function todayJalali() {
  try {
    const p = new Intl.DateTimeFormat('fa-IR', { year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
    const g = (t) => (p.find((x) => x.type === t) || {}).value || '';
    return `${g('year')}/${g('month')}/${g('day')}`;
  } catch (_) {
    return '';
  }
}

function faNum(n) {
  return String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d]);
}

function faDateTime(iso) {
  try {
    return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
  } catch (_) {
    return iso || '';
  }
}

function fmtSize(bytes) {
  if (!bytes) return '—';
  if (bytes < 1024) return faNum(bytes) + ' بایت';
  if (bytes < 1024 * 1024) return faNum(Math.round(bytes / 1024)) + ' کیلوبایت';
  return faNum((bytes / 1048576).toFixed(1)) + ' مگابایت';
}

function rgbToHex(v) {
  if (!v) return null;
  const m = String(v).match(/rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
  if (!m) return null;
  const h = (n) => (+n).toString(16).padStart(2, '0').toUpperCase();
  return h(m[1]) + h(m[2]) + h(m[3]);
}

function debounce(fn, ms) {
  let t;
  return (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
}

/* ============================================================ schemas */
const LETTER_SUB = {
  contractor: { label: 'نامه به پیمانکار', short: 'به پیمانکار' },
  employer: { label: 'نامه به کارفرما', short: 'به کارفرما' },
  consultant: { label: 'نامه به مشاور', short: 'به مشاور' },
  internal: { label: 'نامه داخلی', short: 'داخلی' },
};

const ORG_FIELDS = [
  { k: 'org', l: 'نام سازمان / شرکت', ph: 'شرکت مهندسی ...' },
  { k: 'orgSub', l: 'واحد / زیرمجموعه', ph: 'دفتر فنی و مهندسی' },
];

const SCHEMAS = {
  minutes: {
    label: 'صورت‌جلسه',
    placeholder: 'مذاکرات و مصوبات جلسه را اینجا بنویسید…',
    groups: [
      { title: 'سربرگ', fields: ORG_FIELDS },
      {
        title: 'مشخصات جلسه',
        fields: [
          { k: 'number', l: 'شماره صورت‌جلسه', ph: 'مثلاً ۱۴۰۳/۱۲', primary: true, span: 1 },
          { k: 'date', l: 'تاریخ', type: 'date', primary: true, span: 1 },
          { k: 'subject', l: 'موضوع جلسه', primary: true, span: 2, ph: 'جلسه هماهنگی فنی پروژه ...' },
          { k: 'place', l: 'محل برگزاری', wide: true, ph: 'سالن جلسات دفتر مرکزی' },
          { k: 'timeStart', l: 'ساعت شروع', ph: '۱۰:۰۰' },
          { k: 'timeEnd', l: 'ساعت پایان', ph: '۱۲:۰۰' },
          { k: 'chairman', l: 'رئیس جلسه' },
          { k: 'secretary', l: 'دبیر جلسه' },
          { k: 'agenda', l: 'دستور جلسه', type: 'textarea', wide: true, ph: 'مواردی که باید بررسی شود...' },
        ],
      },
    ],
    attendees: true,
  },

  letter: {
    label: 'نامه',
    placeholder: 'متن نامه را اینجا بنویسید…',
    groups: [
      { title: 'سربرگ', fields: ORG_FIELDS },
      {
        title: 'مشخصات نامه',
        fields: [
          { k: 'number', l: 'شماره نامه', ph: 'مثلاً ۱۴۰۳/۸۵', primary: true, span: 1 },
          { k: 'date', l: 'تاریخ', type: 'date', primary: true, span: 1 },
          { k: 'subject', l: 'موضوع نامه', primary: true, span: 2, ph: 'درخواست تأمین مصالح ...' },
          { k: 'recipient', l: 'گیرنده', primary: true, span: 4, ph: 'شرکت پیمانکاری ...' },
          { k: 'recipientAttn', l: 'عطف به / شخص خاص', wide: true, ph: 'جناب آقای مهندس ...' },
          { k: 'attachment', l: 'پیوست', ph: 'مثلاً ۲ برگ' },
          { k: 'reference', l: 'بازگشت به نامه شماره', ph: 'در صورت وجود' },
          { k: 'greeting', l: 'متن آغازین', wide: true, ph: 'با سلام و احترام،' },
        ],
      },
      {
        title: 'امضا و رونوشت',
        fields: [
          { k: 'sender', l: 'امضاکننده' },
          { k: 'senderTitle', l: 'سمت' },
          { k: 'closing', l: 'متن پایانی', ph: 'با احترام' },
          { k: 'cc', l: 'رونوشت', ph: 'در صورت وجود' },
        ],
      },
    ],
  },

  tq: {
    label: 'استعلام فنی (TQ)',
    placeholder: 'شرح ابهام یا سؤال فنی را اینجا بنویسید…',
    groups: [
      { title: 'سربرگ', fields: ORG_FIELDS },
      {
        title: 'مشخصات استعلام',
        fields: [
          { k: 'number', l: 'شماره TQ', ph: 'مثلاً TQ-021', primary: true, span: 1 },
          { k: 'date', l: 'تاریخ', type: 'date', primary: true, span: 1 },
          { k: 'subject', l: 'موضوع', primary: true, span: 2, ph: 'ابهام در جزئیات اجرایی ...' },
          { k: 'project', l: 'پروژه', primary: true, span: 4, ph: 'نام پروژه' },
          { k: 'discipline', l: 'رشته', ph: 'سازه / معماری / تأسیسات' },
          { k: 'priority', l: 'اولویت', ph: 'عادی' },
          { k: 'drawingRef', l: 'مرجع نقشه', ph: 'نقشه شماره ...' },
          { k: 'location', l: 'بخش / موقعیت', ph: 'محور ... طبقه ...' },
        ],
      },
      {
        title: 'پاسخ و اثرات',
        fields: [
          { k: 'answer', l: 'پاسخ / نظر مشاور', type: 'textarea', wide: true, ph: 'پاسخ دریافت‌شده ...' },
          { k: 'impact', l: 'اثر بر برنامه / هزینه', type: 'textarea', wide: true, ph: 'در صورت وجود' },
        ],
      },
      {
        title: 'امضا',
        fields: [
          { k: 'sender', l: 'تهیه‌کننده' },
          { k: 'senderTitle', l: 'سمت تهیه‌کننده' },
          { k: 'reviewer', l: 'تأییدکننده' },
          { k: 'reviewerTitle', l: 'سمت تأییدکننده' },
        ],
      },
    ],
  },
};

/* ============================================================ state */
const state = {
  view: 'minutes',
  sub: 'contractor',
  format: 'docx',
  mode: 'edit',
  settings: {},
  fields: {},
  attendees: [],
  ready: false,
};

const store = {};
const LS_KEY = 'mokatebeh.work.v1';

function keyOf(kind, sub) {
  const k = kind || state.view;
  const s = sub || state.sub;
  return k === 'letter' ? `letter:${s}` : k;
}

function schemaFor() {
  if (state.view === 'letter') return SCHEMAS.letter;
  return SCHEMAS[state.view] || SCHEMAS.minutes;
}

function defaultsFor(kind, sub) {
  const s = state.settings || {};
  const base = { org: s.org || '', orgSub: s.orgSub || '', date: todayJalali() };
  if (kind === 'letter') {
    return {
      ...base,
      greeting: 'با سلام و احترام،',
      closing: 'با احترام',
      sender: s.sender || '',
      senderTitle: s.senderTitle || '',
      subject: '',
      recipient: sub === 'contractor' ? 'شرکت پیمانکاری ' : sub === 'employer' ? 'کارفرمای محترم ' : sub === 'consultant' ? 'شرکت مشاور ' : '',
    };
  }
  if (kind === 'minutes') return { ...base, timeStart: '', timeEnd: '', chairman: '', secretary: '' };
  return { ...base, priority: 'عادی', sender: s.sender || '', senderTitle: s.senderTitle || '' };
}

/* ============================================================ persist */
const saveLocal = debounce(() => {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify({ store, view: state.view, sub: state.sub, format: state.format }));
  } catch (_) {
    /* ignore */
  }
}, 500);

function persistCurrent() {
  if (!state.ready) return;
  store[keyOf()] = {
    fields: { ...state.fields },
    attendees: JSON.parse(JSON.stringify(state.attendees || [])),
    html: editor.innerHTML,
  };
  saveLocal();
}

/* ============================================================ fields UI */
function fieldEl(f) {
  const wrap = document.createElement('label');
  wrap.className = 'fl' + (f.wide ? ' wide' : '') + (f.primary ? ` sp${f.span || 1}` : '');
  const lab = document.createElement('span');
  lab.textContent = f.l;
  wrap.appendChild(lab);

  let input;
  if (f.type === 'textarea') {
    input = document.createElement('textarea');
    input.rows = 2;
  } else {
    input = document.createElement('input');
    input.type = 'text';
  }
  input.value = state.fields[f.k] || '';
  input.placeholder = f.ph || '';
  input.addEventListener('input', () => {
    state.fields[f.k] = input.value;
    updateDockMeta();
    saveLocalSoon();
  });

  if (f.type === 'date') {
    const row = document.createElement('div');
    row.className = 'date-row';
    row.appendChild(input);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'امروز';
    btn.addEventListener('click', () => {
      input.value = todayJalali();
      state.fields[f.k] = input.value;
      updateDockMeta();
      saveLocalSoon();
    });
    row.appendChild(btn);
    wrap.appendChild(row);
  } else {
    wrap.appendChild(input);
  }
  return wrap;
}

const saveLocalSoon = debounce(() => persistCurrent(), 700);

function renderFields() {
  const schema = schemaFor();
  const primary = $('#fieldsPrimary');
  const more = $('#fieldsMore');
  primary.innerHTML = '';
  more.innerHTML = '';

  for (const g of schema.groups) {
    const sec = document.createElement('div');
    sec.className = 'fsec';
    sec.textContent = g.title;
    more.appendChild(sec);
    for (const f of g.fields) {
      if (f.primary) primary.appendChild(fieldEl(f));
      else more.appendChild(fieldEl(f));
    }
  }

  if (schema.attendees) more.appendChild(attendeesEl());

  $('#fieldsTitle').textContent = state.view === 'letter' ? LETTER_SUB[state.sub].label : schema.label;
  updateMoreBadge();
}

function updateMoreBadge() {
  const btn = $('#btnMoreFields');
  const more = $('#fieldsMore');
  const open = !more.hidden;
  btn.querySelector('span').textContent = open ? 'بستن مشخصات' : 'سایر مشخصات';
  btn.classList.toggle('open', open);
}

function attendeesEl() {
  const wrap = document.createElement('div');
  wrap.className = 'att-wrap';

  const head = document.createElement('div');
  head.className = 'att-head';
  head.innerHTML = '<span>حاضرین جلسه</span>';
  const addBtn = document.createElement('button');
  addBtn.type = 'button';
  addBtn.className = 'att-add';
  addBtn.textContent = '+ افزودن نفر';
  head.appendChild(addBtn);
  wrap.appendChild(head);

  const list = document.createElement('div');
  wrap.appendChild(list);

  function rowEl(item, idx) {
    const row = document.createElement('div');
    row.className = 'att-row';
    const mk = (key, ph) => {
      const i = document.createElement('input');
      i.type = 'text';
      i.placeholder = ph;
      i.value = item[key] || '';
      i.addEventListener('input', () => {
        item[key] = i.value;
        saveLocalSoon();
      });
      return i;
    };
    row.appendChild(mk('name', 'نام و نام خانوادگی'));
    row.appendChild(mk('role', 'سمت'));
    row.appendChild(mk('org', 'سازمان'));
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'att-del';
    del.textContent = '×';
    del.title = 'حذف';
    del.addEventListener('click', () => {
      state.attendees.splice(idx, 1);
      rebuild();
    });
    row.appendChild(del);
    return row;
  }

  function rebuild() {
    list.innerHTML = '';
    if (!state.attendees.length) {
      const hint = document.createElement('div');
      hint.style.cssText = 'padding:10px 12px;font-size:11px;color:#5d6b7d;';
      hint.textContent = 'هنوز کسی اضافه نشده است.';
      list.appendChild(hint);
      return;
    }
    state.attendees.forEach((a, i) => list.appendChild(rowEl(a, i)));
  }

  addBtn.addEventListener('click', () => {
    state.attendees.push({ name: '', role: '', org: '' });
    rebuild();
    saveLocalSoon();
  });

  rebuild();
  return wrap;
}

/* ============================================================ block parsing */
const BLOCK_TAGS = new Set([
  'p', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'blockquote', 'pre',
  'section', 'article', 'header', 'footer', 'address', 'figure', 'figcaption',
]);

function alignOf(el) {
  const a = el.style && el.style.textAlign;
  return a === 'right' || a === 'center' || a === 'justify' || a === 'left' ? a : null;
}

function mergeStyle(st, el) {
  const s = { ...st };
  const tag = el.tagName.toLowerCase();
  if (tag === 'b' || tag === 'strong') s.b = true;
  if (tag === 'i' || tag === 'em') s.i = true;
  if (tag === 'u') s.u = true;
  if (tag === 's' || tag === 'strike' || tag === 'del') s.st = true;

  const cs = el.style;
  if (cs) {
    if (cs.fontWeight === 'bold' || parseInt(cs.fontWeight, 10) >= 600) s.b = true;
    if (cs.fontStyle === 'italic') s.i = true;
    if (cs.textDecoration && cs.textDecoration.includes('underline')) s.u = true;
    if (cs.textDecoration && cs.textDecoration.includes('line-through')) s.st = true;
    if (cs.fontSize) {
      const n = parseFloat(cs.fontSize);
      if (n) s.sz = Math.round(n * 0.75 * 10) / 10;
    }
    if (cs.color) {
      const hex = rgbToHex(cs.color);
      if (hex) s.color = hex;
    }
  }
  return s;
}

function flatten(node, style, out) {
  for (const ch of node.childNodes) {
    if (ch.nodeType === 3) {
      if (ch.nodeValue) out.push({ type: 'text', text: ch.nodeValue, style });
      continue;
    }
    if (ch.nodeType !== 1) continue;
    const tag = ch.tagName.toLowerCase();
    if (tag === 'br') {
      out.push({ type: 'br' });
      continue;
    }
    if (tag === 'script' || tag === 'style') continue;

    const st = mergeStyle(style, ch);
    if (tag === 'table') {
      out.push({ type: 'table', node: ch });
      continue;
    }
    if (tag === 'hr') {
      out.push({ type: 'hr' });
      continue;
    }
    if (tag === 'ul' || tag === 'ol') {
      out.push({ type: 'liststart', kind: tag, align: alignOf(ch) });
      flatten(ch, st, out);
      out.push({ type: 'listend' });
      continue;
    }
    if (BLOCK_TAGS.has(tag)) {
      out.push({
        type: 'blockstart',
        tag,
        align: alignOf(ch),
        heading: /^h[1-6]$/.test(tag) ? +tag[1] : 0,
        isLi: tag === 'li',
      });
      flatten(ch, st, out);
      out.push({ type: 'blockend', tag });
      continue;
    }
    flatten(ch, st, out);
  }
}

function collectInline(node, style, out) {
  for (const ch of node.childNodes) {
    if (ch.nodeType === 3) {
      if (ch.nodeValue) out.push({ ...style, text: ch.nodeValue });
      continue;
    }
    if (ch.nodeType !== 1) continue;
    const tag = ch.tagName.toLowerCase();
    if (tag === 'br') {
      out.push({ text: '\n' });
      continue;
    }
    if (tag === 'script' || tag === 'style') continue;
    collectInline(ch, mergeStyle(style, ch), out);
  }
}

function parseTable(tbl) {
  const rows = [];
  const trs = Array.from(tbl.querySelectorAll('tr'));
  for (const tr of trs) {
    const cells = [];
    for (const td of tr.children) {
      const tag = td.tagName.toLowerCase();
      if (tag !== 'td' && tag !== 'th') continue;
      const runs = [];
      collectInline(td, {}, runs);
      const merged = [];
      for (const r of runs) {
        if (r.text === '\n' && merged.length) merged[merged.length - 1].text += '\n';
        else merged.push(r);
      }
      cells.push({
        runs: merged,
        header: tag === 'th',
        colspan: td.colSpan || 1,
        align: td.style.textAlign || null,
      });
    }
    if (cells.length) rows.push(cells);
  }
  return { t: 'table', rows };
}

function parseBlocks(root) {
  const tokens = [];
  flatten(root, {}, tokens);

  const blocks = [];
  let runs = [];
  const ctx = { align: 'justify', heading: 0 };
  const stack = [];

  function flush() {
    if (!runs.length) return;
    const lines = [[]];
    for (const r of runs) {
      if (r.br) lines.push([]);
      else lines[lines.length - 1].push(r);
    }
    for (const line of lines) {
      const use = line.filter((r) => r.text != null && r.text.replace(/[\s\u200b]/g, '') !== '');
      if (!use.length) continue;
      const cur = stack[stack.length - 1];
      if (cur) {
        const item = { runs: use, level: stack.length - 1 };
        const last = blocks[blocks.length - 1];
        if (last && last.t === cur.kind) last.items.push(item);
        else blocks.push({ t: cur.kind, align: cur.align, items: [item] });
      } else {
        blocks.push({ t: ctx.heading ? 'h' : 'p', level: ctx.heading, align: ctx.align, runs: use });
      }
    }
    runs = [];
  }

  for (const tk of tokens) {
    switch (tk.type) {
      case 'text':
        runs.push({ ...tk.style, text: tk.text });
        break;
      case 'br':
        runs.push({ br: true });
        break;
      case 'blockstart':
        flush();
        if (!tk.isLi) {
          ctx.heading = tk.heading;
          if (tk.align) ctx.align = tk.align;
        }
        break;
      case 'blockend':
        flush();
        break;
      case 'liststart':
        flush();
        stack.push({ kind: tk.kind, align: tk.align || 'justify' });
        break;
      case 'listend':
        flush();
        stack.pop();
        break;
      case 'table':
        flush();
        blocks.push(parseTable(tk.node));
        break;
      case 'hr':
        flush();
        blocks.push({ t: 'hr' });
        break;
      default:
        break;
    }
  }
  flush();
  return blocks;
}

function buildDoc() {
  return {
    kind: state.view,
    subKind: state.view === 'letter' ? state.sub : null,
    fields: {
      ...state.fields,
      attendees: (state.attendees || []).map((a) => ({ name: a.name || '', role: a.role || '', org: a.org || '' })),
    },
    blocks: parseBlocks(editor),
    html: editor.innerHTML,
  };
}

/* ============================================================ toolbar */
let savedRange = null;

document.addEventListener('selectionchange', () => {
  const sel = window.getSelection();
  if (sel && sel.rangeCount && editor.contains(sel.anchorNode)) {
    savedRange = sel.getRangeAt(0).cloneRange();
  }
});

function restoreSel() {
  if (!savedRange) return;
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(savedRange);
  editor.focus();
}

$$('#toolbar .tbtn[data-cmd]').forEach((btn) => {
  btn.addEventListener('mousedown', (e) => e.preventDefault());
  btn.addEventListener('click', () => {
    const cmd = btn.dataset.cmd;
    editor.focus();
    try {
      document.execCommand(cmd, false, null);
    } catch (_) {
      /* ignore */
    }
    syncToolbar();
    persistCurrent();
  });
});

$('#selBlock').addEventListener('change', (e) => {
  const v = e.target.value;
  restoreSel();
  try {
    document.execCommand('formatBlock', false, `<${v}>`);
  } catch (_) {
    /* ignore */
  }
  persistCurrent();
});

$('#selSize').addEventListener('change', (e) => {
  const pt = e.target.value;
  if (!pt) return;
  restoreSel();
  try {
    document.execCommand('fontSize', false, '7');
    Array.from(editor.querySelectorAll('font[size="7"]')).forEach((f) => {
      const span = document.createElement('span');
      span.style.fontSize = pt + 'pt';
      while (f.firstChild) span.appendChild(f.firstChild);
      f.replaceWith(span);
    });
  } catch (_) {
    /* ignore */
  }
  e.target.value = '';
  persistCurrent();
});

function syncToolbar() {
  ['bold', 'italic', 'underline', 'strikeThrough', 'insertUnorderedList', 'insertOrderedList', 'justifyRight', 'justifyCenter', 'justifyFull'].forEach((c) => {
    const b = $(`#toolbar .tbtn[data-cmd="${c}"]`);
    if (!b) return;
    let on = false;
    try {
      on = document.queryCommandState(c);
    } catch (_) {
      on = false;
    }
    b.classList.toggle('on', !!on);
  });
}

document.addEventListener('selectionchange', () => {
  if (document.activeElement === editor) syncToolbar();
});

/* table modal */
$('#btnTable').addEventListener('mousedown', (e) => e.preventDefault());
$('#btnTable').addEventListener('click', () => openModal('tableModal'));

$('#btnInsertTable').addEventListener('click', () => {
  const rows = Math.max(1, Math.min(30, +$('#tblRows').value || 3));
  const cols = Math.max(1, Math.min(10, +$('#tblCols').value || 3));
  const withHeader = $('#tblHeader').checked;
  closeModal('tableModal');

  let html = '<table>';
  let bodyStart = 0;
  if (withHeader) {
    html += '<thead><tr>';
    for (let c = 0; c < cols; c++) html += '<th><br></th>';
    html += '</tr></thead>';
    bodyStart = 1;
  }
  html += '<tbody>';
  for (let r = bodyStart; r < rows; r++) {
    html += '<tr>';
    for (let c = 0; c < cols; c++) html += '<td><br></td>';
    html += '</tr>';
  }
  html += '</tbody></table><p><br></p>';

  editor.focus();
  restoreSel();
  try {
    document.execCommand('insertHTML', false, html);
  } catch (_) {
    /* ignore */
  }
  persistCurrent();
});

/* ============================================================ navigation */
const NAV_ITEMS = $$('.nav-item[data-view]');
const LETTER_SUBS = $$('.nav-sub-item');

function updateNav() {
  NAV_ITEMS.forEach((b) => {
    const v = b.dataset.view;
    b.classList.toggle('on', v === state.view);
  });
  const parent = $('.nav-parent');
  if (state.view === 'letter') {
    parent.classList.add('on', 'open');
    $('#letterSub').classList.add('open');
  } else {
    parent.classList.remove('on');
  }
  LETTER_SUBS.forEach((b) => b.classList.toggle('on', state.view === 'letter' && b.dataset.sub === state.sub));
}

function showView(name) {
  $('#viewEditor').hidden = name !== 'editor';
  $('#viewArchive').hidden = name !== 'archive';
  $('#viewTemplates').hidden = name !== 'templates';
}

function activate(kind, sub) {
  if (kind === 'archive' || kind === 'templates') {
    persistCurrent();
    state.view = kind;
    updateNav();
    showView(kind);
    if (kind === 'archive') loadArchive();
    else loadTemplates();
    return;
  }

  persistCurrent();
  state.view = kind;
  if (sub) state.sub = sub;
  state.lastEditor = { kind, sub: state.sub };
  showView('editor');

  const k = keyOf();
  const d = store[k];
  if (d) {
    state.fields = { ...d.fields };
    state.attendees = d.attendees ? JSON.parse(JSON.stringify(d.attendees)) : [];
    editor.innerHTML = d.html || '';
  } else {
    state.fields = defaultsFor(kind, sub);
    state.attendees = [];
    editor.innerHTML = '';
  }

  const schema = schemaFor();
  editor.setAttribute('data-ph', schema.placeholder);
  $('#paperTag').textContent = kind === 'letter' ? LETTER_SUB[state.sub].label : schema.label;

  renderFields();
  updateNav();
  updateDockMeta();
  setMode('edit');
  state.ready = true;
  $('#scrollArea').scrollTop = 0;
}

NAV_ITEMS.forEach((b) => {
  b.addEventListener('click', () => {
    const v = b.dataset.view;
    if (v === 'letter') {
      activate('letter', state.sub);
      $('#letterSub').classList.add('open');
      $('.nav-parent').classList.add('open');
    } else {
      activate(v);
    }
  });
});

LETTER_SUBS.forEach((b) => {
  b.addEventListener('click', () => activate('letter', b.dataset.sub));
});

/* ============================================================ mode */
function setMode(mode) {
  state.mode = mode;
  const isPrev = mode === 'preview';
  $('#paper').hidden = isPrev;
  $('#previewShell').hidden = !isPrev;
  $$('#modeSeg button').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
  $('#toolbar').style.opacity = isPrev ? '.45' : '1';
  $('#toolbar').style.pointerEvents = isPrev ? 'none' : 'auto';
  if (isPrev) refreshPreview();
}

$$('#modeSeg button').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));

const refreshPreview = debounce(async () => {
  try {
    const html = await window.api.previewHtml(buildDoc());
    const f = $('#previewFrame');
    if (!f) return;
    f.onload = () => {
      try {
        const h = f.contentDocument && f.contentDocument.documentElement.scrollHeight;
        if (h && h > 200) f.dataset.h = String(h);
      } catch (_) {
        /* ignore */
      }
      fitPreview();
    };
    f.srcdoc = html;
  } catch (_) {
    /* ignore */
  }
}, 260);

function fitPreview() {
  const stage = $('#previewStage');
  const page = $('#previewPage');
  const f = $('#previewFrame');
  if (!stage || !page || !f) return;
  const avail = stage.clientWidth - 42; // padding + scrollbar allowance
  const s = Math.min(1, Math.max(0.3, avail / 794));
  const h = Number(f.dataset.h) || 1123;
  f.style.height = h + 'px';
  f.style.transform = `scale(${s})`;
  page.style.width = Math.floor(794 * s) + 'px';
  page.style.height = Math.floor(h * s) + 'px';
}

window.addEventListener('resize', () => {
  if (state.mode === 'preview') fitPreview();
});

/* ============================================================ format + export */
$$('#formatSeg button').forEach((b) => {
  b.addEventListener('click', () => {
    state.format = b.dataset.fmt;
    $$('#formatSeg button').forEach((x) => x.classList.toggle('on', x === b));
    refreshTemplateSelect();
    updateDockMeta();
    saveLocal();
  });
});

function docTitlePreview() {
  const f = state.fields;
  if (state.view === 'letter') return f.subject || LETTER_SUB[state.sub].label;
  if (state.view === 'minutes') return 'صورت‌جلسه' + (f.number ? ' ' + f.number : '');
  return 'استعلام فنی' + (f.number ? ' ' + f.number : '');
}

function updateDockMeta() {
  const ext = state.format === 'docx' ? 'docx' : state.format === 'xlsx' ? 'xlsx' : 'pdf';
  const nm = docTitlePreview().replace(/[\\/:*?"<>|]/g, ' ').trim();
  $('#dockMeta').textContent = `فایل: ${nm}.${ext}`;
}

let exporting = false;
async function doExport() {
  if (exporting) return;
  exporting = true;
  const btn = $('#btnExport');
  btn.disabled = true;
  const original = btn.innerHTML;
  btn.textContent = 'در حال ساخت فایل…';
  try {
    const doc = buildDoc();
    const templateId = (state.tplByFormat && state.tplByFormat[state.format]) || null;
    const res = await window.api.exportRun({ doc, format: state.format, templateId });
    if (!res || res.ok === false) {
      if (res && res.canceled) return;
      toast('صدور فایل انجام نشد', (res && res.error) || 'خطای نامشخص', 'err');
      return;
    }
    renderArchiveList(res.list || []);
    const appName = state.format === 'docx' ? 'Word' : state.format === 'xlsx' ? 'Excel' : 'PDF';
    toast('فایل با موفقیت صادر شد', res.path, 'ok', {
      label: `ادامه کار در ${appName}`,
      onClick: () => window.api.openPath(res.path),
    });
  } catch (e) {
    toast('خطا در صدور فایل', String(e && e.message ? e.message : e), 'err');
  } finally {
    exporting = false;
    btn.disabled = false;
    btn.innerHTML = original;
  }
}

$('#btnExport').addEventListener('click', doExport);

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault();
    doExport();
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
    e.preventDefault();
    setMode(state.mode === 'preview' ? 'edit' : 'preview');
  }
  if (e.key === 'Escape') {
    ['settingsModal', 'confirmModal', 'tableModal'].forEach((id) => {
      const m = document.getElementById(id);
      if (m && !m.hidden) m.hidden = true;
    });
  }
});

/* ============================================================ new doc */
$('#btnNew').addEventListener('click', async () => {
  const hasContent = editor.innerText.trim().length > 0;
  if (hasContent) {
    const c = await confirmDialog({
      title: 'سند جدید',
      text: 'محتوای فعلی این بخش پاک شود و سند تازه‌ای شروع شود؟',
      actions: [
        { label: 'انصراف', value: false, kind: 'ghost' },
        { label: 'شروع سند جدید', value: true, kind: 'primary' },
      ],
    });
    if (!c) return;
  }
  delete store[keyOf()];
  state.fields = defaultsFor(state.view, state.sub);
  state.attendees = [];
  editor.innerHTML = '';
  renderFields();
  updateDockMeta();
  saveLocal();
  toast('سند جدید آماده است', '', 'info');
});

/* ============================================================ archive */
let archiveCache = [];
let archiveLoaded = false;

async function loadArchive() {
  const list = await window.api.archiveList();
  archiveCache = Array.isArray(list) ? list : [];
  archiveLoaded = true;
  renderArchiveList(archiveCache);
}

function renderArchiveList(list) {
  archiveCache = Array.isArray(list) ? list : [];
  $('#archCount').textContent = faNum(archiveCache.length);
  applyArchiveFilter();
}

function applyArchiveFilter() {
  const q = ($('#archSearch').value || '').trim().toLowerCase();
  const kind = $('#archFilter').value;
  const fmt = $('#archFormat').value;

  const rows = archiveCache.filter((it) => {
    if (kind && it.kind !== kind) return false;
    if (fmt && it.format !== fmt) return false;
    if (q) {
      const hay = [it.title, it.number, it.date, it.kindLabel, it.fileName, it.subtitle].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const listEl = $('#archList');
  const emptyEl = $('#archEmpty');
  listEl.innerHTML = '';

  $('#archSummary').textContent = archiveCache.length
    ? `${faNum(archiveCache.length)} فایل صادرشده — ${faNum(rows.length)} مورد نمایش داده می‌شود`
    : 'همه فایل‌های صادرشده در یک جا';

  if (!rows.length) {
    emptyEl.hidden = false;
    const h = emptyEl.querySelector('h3');
    const p = emptyEl.querySelector('p');
    if (archiveCache.length) {
      h.textContent = 'موردی پیدا نشد';
      p.textContent = 'فیلترها یا عبارت جست‌وجو را تغییر دهید.';
    } else {
      h.textContent = 'آرشیو خالی است';
      p.textContent = 'هر سندی که صادر کنید، به‌صورت خودکار اینجا ثبت می‌شود.';
    }
    return;
  }
  emptyEl.hidden = true;

  for (const it of rows) {
    listEl.appendChild(archiveRow(it));
  }
}

function archiveRow(it) {
  const row = document.createElement('div');
  row.className = 'arch-row';

  const ico = document.createElement('div');
  ico.className = 'arch-ico ' + it.format;
  ico.textContent = it.format === 'docx' ? 'W' : it.format === 'xlsx' ? 'X' : 'PDF';
  row.appendChild(ico);

  const main = document.createElement('div');
  main.className = 'arch-main';

  const title = document.createElement('div');
  title.className = 'arch-title';
  const kindTag = document.createElement('span');
  kindTag.className = 'arch-kind';
  kindTag.textContent =
    it.kind === 'letter' && it.subKind && LETTER_SUB[it.subKind] ? LETTER_SUB[it.subKind].short : it.kindLabel;
  const titleText = document.createElement('span');
  titleText.textContent = it.title || 'بدون عنوان';
  titleText.style.overflow = 'hidden';
  titleText.style.textOverflow = 'ellipsis';
  titleText.style.whiteSpace = 'nowrap';
  title.appendChild(kindTag);
  title.appendChild(titleText);
  main.appendChild(title);

  const meta = document.createElement('div');
  meta.className = 'arch-meta';
  const parts = [];
  if (it.number) parts.push('شماره: ' + it.number);
  if (it.date) parts.push('تاریخ: ' + it.date);
  parts.push(faDateTime(it.createdAt));
  parts.push(fmtSize(it.size));
  meta.textContent = parts.join('   •   ');
  main.appendChild(meta);

  row.appendChild(main);

  const acts = document.createElement('div');
  acts.className = 'arch-actions';

  const mk = (title, svg, cls, fn) => {
    const b = document.createElement('button');
    b.className = 'act' + (cls ? ' ' + cls : '');
    b.title = title;
    b.innerHTML = svg;
    b.addEventListener('click', fn);
    return b;
  };

  acts.appendChild(
    mk('باز کردن فایل', '<svg viewBox="0 0 24 24" width="15" height="15"><path d="M14 4h6v6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 4 11 13" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M18 14.5V19a1.6 1.6 0 0 1-1.6 1.6H5A1.6 1.6 0 0 1 3.4 19V7.6A1.6 1.6 0 0 1 5 6h4.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>', '', async () => {
      const r = await window.api.archiveOpen({ id: it.id });
      if (!r || !r.ok) toast('فایل باز نشد', (r && r.error === 'missing') ? 'فایل در مسیر ذخیره‌شده پیدا نشد.' : (r && r.error) || '', 'err');
    })
  );

  acts.appendChild(
    mk('ویرایش مجدد در برنامه', '<svg viewBox="0 0 24 24" width="15" height="15"><path d="M4.5 19.5h4l10-10a2.1 2.1 0 0 0-3-3l-10 10z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M14.4 7.6l2 2" stroke="currentColor" stroke-width="1.6"/></svg>', '', () => reopenFromArchive(it))
  );

  acts.appendChild(
    mk('نمایش در پوشه', '<svg viewBox="0 0 24 24" width="15" height="15"><path d="M3.4 8.2V6.6A1.6 1.6 0 0 1 5 5h3.6l1.7 2h8.7A1.6 1.6 0 0 1 20.6 8.6v9.8A1.6 1.6 0 0 1 19 20H5a1.6 1.6 0 0 1-1.6-1.6z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>', '', async () => {
      const r = await window.api.archiveReveal({ id: it.id });
      if (!r || !r.ok) toast('پوشه باز نشد', 'فایل در مسیر ذخیره‌شده پیدا نشد.', 'err');
    })
  );

  acts.appendChild(
    mk('حذف', '<svg viewBox="0 0 24 24" width="15" height="15"><path d="M5.5 7.5h13M9.5 7.5V5.4h5v2.1M7 7.5l.8 11.1h8.4L17 7.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>', 'del', async () => {
      const choice = await confirmDialog({
        title: 'حذف مورد از آرشیو',
        text: `«${it.title}» از آرشیو حذف شود؟`,
        warn: 'گزینه «حذف کامل» فایل ذخیره‌شده روی دیسک را هم پاک می‌کند و قابل بازگشت نیست.',
        actions: [
          { label: 'انصراف', value: null, kind: 'ghost' },
          { label: 'حذف از آرشیو', value: 'archive', kind: 'ghost' },
          { label: 'حذف کامل (فایل هم پاک شود)', value: 'full', kind: 'danger' },
        ],
      });
      if (!choice) return;
      const r = await window.api.archiveRemove({ id: it.id, deleteFile: choice === 'full' });
      if (r && r.ok) {
        renderArchiveList(r.list || []);
        toast('مورد حذف شد', choice === 'full' ? 'فایل هم از دیسک پاک شد.' : 'فقط از آرشیو حذف شد.', 'info');
      }
    })
  );

  row.appendChild(acts);
  return row;
}

function reopenFromArchive(it) {
  const doc = it && it.doc;
  if (!doc) {
    toast('این مورد قابل بازگشایی نیست', 'نسخه قدیمی آرشیو، متن سند را ذخیره نکرده است.', 'err');
    return;
  }
  activate(doc.kind, doc.subKind || undefined);
  state.fields = { ...(doc.fields || {}) };
  state.attendees = doc.fields && Array.isArray(doc.fields.attendees)
    ? JSON.parse(JSON.stringify(doc.fields.attendees))
    : [];
  renderFields();
  editor.innerHTML = doc.html || '';
  updateDockMeta();
  $('#scrollArea').scrollTop = 0;
  toast('سند در ویرایشگر باز شد', it.title || '', 'info');
}

$('#archSearch').addEventListener('input', applyArchiveFilter);
$('#archFilter').addEventListener('change', applyArchiveFilter);
$('#archFormat').addEventListener('change', applyArchiveFilter);

/* ============================================================ templates */
const TPL_KIND_LABEL = { docx: 'ورد', xlsx: 'اکسل', pdf: 'پی‌دی‌اف' };
const TPL_ACCEPT = { docx: ['docx'], xlsx: ['xlsx'], pdf: ['pdf', 'png', 'jpg', 'jpeg'] };
const TPL_PREF_KEY = 'mokatebeh.tpl.v1';

const tplState = { list: [], kind: 'docx', limit: 100 };

function tplPrefsLoad() {
  state.tplByFormat = { docx: '', xlsx: '', pdf: '' };
  try {
    const raw = JSON.parse(localStorage.getItem(TPL_PREF_KEY) || 'null');
    if (raw && typeof raw === 'object') {
      for (const k of ['docx', 'xlsx', 'pdf']) state.tplByFormat[k] = raw[k] || '';
    }
  } catch (_) {
    /* ignore */
  }
}

function tplPrefsSave() {
  try {
    localStorage.setItem(TPL_PREF_KEY, JSON.stringify(state.tplByFormat || {}));
  } catch (_) {
    /* ignore */
  }
}

function tplOfKind(kind) {
  return tplState.list.filter((t) => t.kind === kind);
}

function tplErrMsg(code) {
  if (code === 'limit') return 'سقف ۱۰۰ قالب پر شده';
  if (code === 'unsupported') return 'پسوند پشتیبانی نمی‌شود';
  if (code === 'empty') return 'فایل خالی است';
  if (code === 'missing') return 'فایل پیدا نشد';
  return String(code || 'خطا');
}

function updateTplCount() {
  const el = $('#tplCount');
  if (el) el.textContent = faNum(tplState.list.length);
}

async function loadTemplates() {
  try {
    const r = await window.api.tplList();
    tplState.list = (r && r.list) || [];
    tplState.limit = (r && r.limit) || 100;
  } catch (_) {
    tplState.list = [];
  }
  updateTplCount();
  renderTemplates();
  refreshTemplateSelect();
}

function tplIconSvg(kind) {
  if (kind === 'xlsx') {
    return '<svg viewBox="0 0 24 24" width="30" height="30"><rect x="4.5" y="4.5" width="15" height="15" rx="2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M9 9l6 6M15 9l-6 6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>';
  }
  if (kind === 'pdf') {
    return '<svg viewBox="0 0 24 24" width="30" height="30"><path d="M6.5 3.5h7L17 7v13.5H6.5z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M13 3.5V7h4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M9 13h6M9 16.2h4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>';
  }
  return '<svg viewBox="0 0 24 24" width="30" height="30"><path d="M6.5 3.5h7L17 7v13.5H6.5z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M13 3.5V7h4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M9 12.5h6M9 16h4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>';
}

function renderTemplates() {
  const kind = tplState.kind;
  const items = tplOfKind(kind);
  const grid = $('#tplGrid');
  const empty = $('#tplEmpty');
  if (!grid) return;

  grid.innerHTML = '';
  empty.hidden = items.length > 0;

  const hint = $('#tplDropHint');
  if (hint) hint.textContent = 'پسوندهای مجاز: ' + TPL_ACCEPT[kind].join(' · ');
  const sum = $('#tplSummary');
  if (sum) {
    sum.textContent = `${faNum(items.length)} قالب ${TPL_KIND_LABEL[kind]} از ${faNum(
      tplState.limit
    )} — قالب‌های خودتان را نگه دارید و موقع صدور انتخاب کنید`;
  }
  $$('#tplTabs .tpl-tab').forEach((b) => b.classList.toggle('on', b.dataset.kind === kind));

  for (const t of items) grid.appendChild(tplCard(t));
}

function tplCard(t) {
  const card = document.createElement('div');
  card.className = 'tpl-card';

  const th = document.createElement('div');
  th.className = 'tpl-thumb';
  const ph = document.createElement('div');
  ph.className = 'ph';
  ph.innerHTML = tplIconSvg(t.kind) + `<span>${t.ext.toUpperCase()}</span>`;
  th.appendChild(ph);
  card.appendChild(th);

  if (t.kind === 'pdf') {
    window.api.tplThumb({ id: t.id }).then((r) => {
      if (!r || !r.ok || !r.dataUrl) return;
      const img = document.createElement('img');
      img.src = r.dataUrl;
      img.alt = t.name;
      th.innerHTML = '';
      th.appendChild(img);
      const b = document.createElement('span');
      b.className = 'tpl-badge';
      b.textContent = t.ext === 'pdf' ? 'PDF' : 'تصویر';
      th.appendChild(b);
    });
  }

  const body = document.createElement('div');
  body.className = 'tpl-body';
  const nm = document.createElement('div');
  nm.className = 'tpl-name';
  nm.textContent = t.name;
  nm.title = t.name;
  const sub = document.createElement('div');
  sub.className = 'tpl-sub';
  sub.textContent = `${t.fileName} · ${fmtSize(t.size)}`;
  sub.title = t.fileName;
  body.appendChild(nm);
  body.appendChild(sub);

  if (t.kind === 'pdf') {
    const pad = document.createElement('select');
    pad.className = 'tpl-pad';
    pad.title = 'فاصله متن از بالای صفحه — اگر سربرگ بلند است، بیشتر کنید';
    for (const [v, label] of [
      ['0.5', 'حاشیه بالا: کم'],
      ['1', 'حاشیه بالا: معمولی'],
      ['1.4', 'حاشیه بالا: زیاد'],
      ['1.8', 'حاشیه بالا: خیلی زیاد'],
    ]) {
      const o = document.createElement('option');
      o.value = v;
      o.textContent = label;
      pad.appendChild(o);
    }
    pad.value = String(t.padTop || 1);
    if (!Array.from(pad.options).some((o) => o.value === pad.value)) {
      const o = document.createElement('option');
      o.value = String(t.padTop || 1);
      o.textContent = `حاشیه بالا: ${faNum(t.padTop || 1)} اینچ`;
      pad.appendChild(o);
      pad.value = o.value;
    }
    pad.addEventListener('change', async () => {
      try {
        const r = await window.api.tplSetPad({ id: t.id, padTop: Number(pad.value) });
        if (r && r.list) tplState.list = r.list;
      } catch (_) {
        /* ignore */
      }
    });
    body.appendChild(pad);
  }

  card.appendChild(body);

  const acts = document.createElement('div');
  acts.className = 'tpl-actions';

  const use = document.createElement('button');
  use.className = 'use';
  use.textContent = 'استفاده';
  use.addEventListener('click', () => useTemplate(t));

  const ren = document.createElement('button');
  ren.className = 'ren';
  ren.textContent = 'تغییر نام';
  ren.addEventListener('click', () => startRenameTemplate(t, nm));

  const del = document.createElement('button');
  del.className = 'del';
  del.textContent = 'حذف';
  del.addEventListener('click', () => deleteTemplate(t));

  acts.appendChild(use);
  acts.appendChild(ren);
  acts.appendChild(del);
  card.appendChild(acts);

  return card;
}

function startRenameTemplate(t, nameEl) {
  const input = document.createElement('input');
  input.className = 'tpl-rename';
  input.value = t.name;
  nameEl.replaceWith(input);
  input.focus();
  input.select();

  let done = false;
  const commit = async () => {
    if (done) return;
    done = true;
    const v = input.value.trim();
    if (v && v !== t.name) {
      try {
        const r = await window.api.tplRename({ id: t.id, name: v });
        if (r && r.list) tplState.list = r.list;
      } catch (_) {
        /* ignore */
      }
      refreshTemplateSelect();
    }
    renderTemplates();
  };

  input.addEventListener('blur', commit);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      input.blur();
    } else if (e.key === 'Escape') {
      input.value = t.name;
      input.blur();
    }
  });
}

async function deleteTemplate(t) {
  const v = await confirmDialog({
    title: 'حذف قالب',
    text: `«${t.name}» از کتابخانه حذف شود؟ فایل اصلی شما روی دیسک دست‌نخورده می‌ماند.`,
    warn: 'این کار قابل بازگشت نیست.',
    actions: [
      { label: 'انصراف', value: false, kind: 'ghost' },
      { label: 'حذف قالب', value: true, kind: 'danger' },
    ],
  });
  if (!v) return;
  try {
    const r = await window.api.tplRemove({ id: t.id });
    if (r && r.list) tplState.list = r.list;
  } catch (_) {
    /* ignore */
  }
  if (state.tplByFormat && state.tplByFormat[t.kind] === t.id) {
    state.tplByFormat[t.kind] = '';
    tplPrefsSave();
  }
  updateTplCount();
  renderTemplates();
  refreshTemplateSelect();
  toast('قالب حذف شد', t.name, 'ok');
}

function useTemplate(t) {
  state.format = t.kind;
  state.tplByFormat[t.kind] = t.id;
  tplPrefsSave();
  $$('#formatSeg button').forEach((b) => b.classList.toggle('on', b.dataset.fmt === state.format));
  refreshTemplateSelect();
  updateDockMeta();
  saveLocal();
  const back = state.lastEditor || { kind: 'minutes', sub: null };
  activate(back.kind, back.sub);
  toast('قالب انتخاب شد', `${t.name} — خروجی ${TPL_KIND_LABEL[t.kind]}`, 'ok');
}

function refreshTemplateSelect() {
  const sel = $('#selTemplate');
  if (!sel) return;
  const items = tplOfKind(state.format);
  const current = (state.tplByFormat && state.tplByFormat[state.format]) || '';
  sel.innerHTML = '';
  const o = document.createElement('option');
  o.value = '';
  o.textContent = 'پیش‌فرض برنامه';
  sel.appendChild(o);
  for (const t of items) {
    const op = document.createElement('option');
    op.value = t.id;
    op.textContent = t.name;
    sel.appendChild(op);
  }
  if (current && items.some((t) => t.id === current)) {
    sel.value = current;
  } else {
    sel.value = '';
    if (state.tplByFormat && state.tplByFormat[state.format]) {
      state.tplByFormat[state.format] = '';
      tplPrefsSave();
    }
  }
  sel.title = items.length
    ? 'قالب آماده برای این نوع خروجی'
    : 'هنوز قالبی برای این نوع اضافه نکرده‌اید — از بخش «فرمت‌ها» اضافه کنید';
}

function handleTplAdd(r) {
  if (!r) return;
  if (r.list) tplState.list = r.list;
  updateTplCount();
  renderTemplates();
  refreshTemplateSelect();

  const added = (r.added || []).length;
  if (added) toast(`${faNum(added)} قالب اضافه شد`, '', 'ok');
  if (r.errors && r.errors.length) {
    toast(
      'بعضی فایل‌ها اضافه نشدند',
      r.errors.map((e) => `${e.file}: ${tplErrMsg(e.error)}`).join(' · '),
      'err'
    );
  }
}

async function pickTemplates() {
  try {
    const r = await window.api.tplPick({ kind: tplState.kind });
    if (r && r.ok) handleTplAdd(r);
  } catch (e) {
    toast('افزودن قالب انجام نشد', String(e && e.message ? e.message : e), 'err');
  }
}

async function addTemplatePaths(paths, kind) {
  if (!paths || !paths.length) return;
  try {
    const r = await window.api.tplAddPaths({ kind: kind || null, paths });
    handleTplAdd(r);
  } catch (e) {
    toast('افزودن قالب انجام نشد', String(e && e.message ? e.message : e), 'err');
  }
}

/* ---- template view wiring ---- */
$$('#tplTabs .tpl-tab').forEach((b) => {
  b.addEventListener('click', () => {
    tplState.kind = b.dataset.kind;
    renderTemplates();
  });
});

$('#btnTplAdd').addEventListener('click', pickTemplates);
$('#tplDrop').addEventListener('click', pickTemplates);

$('#tplDrop').addEventListener('dragover', (e) => {
  e.preventDefault();
  e.stopPropagation();
  $('#tplDrop').classList.add('over');
});
$('#tplDrop').addEventListener('dragleave', () => $('#tplDrop').classList.remove('over'));
$('#tplDrop').addEventListener('drop', (e) => {
  e.preventDefault();
  e.stopPropagation();
  $('#tplDrop').classList.remove('over');
  const files = Array.from((e.dataTransfer && e.dataTransfer.files) || []);
  const paths = files.map((f) => window.api.pathForFile(f)).filter(Boolean);
  addTemplatePaths(paths, tplState.kind);
});

$('#selTemplate').addEventListener('change', () => {
  if (!state.tplByFormat) state.tplByFormat = {};
  state.tplByFormat[state.format] = $('#selTemplate').value || '';
  tplPrefsSave();
  updateDockMeta();
});

/* drop a template file anywhere in the window */
window.addEventListener('dragover', (e) => {
  if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) e.preventDefault();
});
window.addEventListener('drop', (e) => {
  if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
  e.preventDefault();
  const files = Array.from(e.dataTransfer.files || []);
  const paths = files.map((f) => window.api.pathForFile(f)).filter(Boolean);
  if (!paths.length) return;
  if (state.view !== 'templates') activate('templates');
  addTemplatePaths(paths, null);
});

/* ============================================================ settings */
const DEFAULT_NAME_PATTERNS = {
  minutes: '{نوع} {شماره} - {تاریخ}',
  letter: '{نوع} - {موضوع} - {تاریخ}',
  tq: '{نوع} {شماره} - {تاریخ}',
};

let activePatternKind = 'minutes';

function collectPatterns() {
  return {
    minutes: ($('#setNameMinutes') || {}).value || '',
    letter: ($('#setNameLetter') || {}).value || '',
    tq: ($('#setNameTq') || {}).value || '',
  };
}

/** A light-weight doc for the name preview: the saved content of that section. */
function docForPreview(kind) {
  const sub = kind === 'letter' ? state.sub : null;
  const saved = store[keyOf(kind, sub)];
  const fields = saved ? { ...saved.fields } : defaultsFor(kind, sub);
  return { kind, subKind: sub, fields, blocks: [] };
}

const NP_LABEL = { minutes: 'صورت‌جلسه', letter: 'نامه', tq: 'استعلام فنی (TQ)' };

let previewSeq = 0;

async function updateNamePreview() {
  const el = $('#setNamePreview');
  if (!el) return;
  const lab = $('#npPreviewLabel');
  if (lab) lab.textContent = `نمونه نام فایل — ${NP_LABEL[activePatternKind] || ''}`;
  const seq = ++previewSeq;
  try {
    const r = await window.api.previewName({
      doc: docForPreview(activePatternKind),
      patterns: collectPatterns(),
    });
    if (seq !== previewSeq) return;
    el.textContent = r && r.ok && r.name ? `${r.name}.docx` : '—';
  } catch (_) {
    if (seq === previewSeq) el.textContent = '—';
  }
}

function insertNameToken(token) {
  const input =
    $('.np-input.active') ||
    document.querySelector(`.np-input[data-kind="${activePatternKind}"]`) ||
    $('#setNameMinutes');
  if (!input) return;
  const start = input.selectionStart == null ? input.value.length : input.selectionStart;
  const end = input.selectionEnd == null ? input.value.length : input.selectionEnd;
  const before = input.value.slice(0, start);
  const after = input.value.slice(end);
  const needSpace = before.length > 0 && !/[\s\-–—_/]$/.test(before);
  const text = (needSpace ? ' ' : '') + token;
  input.value = before + text + after;
  const pos = (before + text).length;
  input.focus();
  try {
    input.setSelectionRange(pos, pos);
  } catch (_) {
    /* ignore */
  }
  updateNamePreview();
}

function fillSettings() {
  const s = state.settings || {};
  $('#setOrg').value = s.org || '';
  $('#setOrgSub').value = s.orgSub || '';
  $('#setSender').value = s.sender || '';
  $('#setSenderTitle').value = s.senderTitle || '';
  $('#setOutputDir').value = s.outputDir || '';
  $('#setOutputDir').placeholder = state.info ? state.info.defaultOutputDir : '';
  $('#setAskEveryTime').checked = s.askEveryTime !== false;

  const np = { ...DEFAULT_NAME_PATTERNS, ...(s.namePatterns || {}) };
  $('#setNameMinutes').value = np.minutes || '';
  $('#setNameLetter').value = np.letter || '';
  $('#setNameTq').value = np.tq || '';

  if (state.info) {
    $('#setDataDir').textContent = state.info.dataDir;
    $('#setVersion').textContent = state.info.version;
  }
}

$('#btnSettings').addEventListener('click', () => {
  fillSettings();
  const first = $('#setNameMinutes');
  if (first) {
    activePatternKind = 'minutes';
    $$('.np-input').forEach((i) => i.classList.toggle('active', i === first));
  }
  updateNamePreview();
  openModal('settingsModal');
});

/* ---- file-name pattern controls ---- */
function setActivePattern(input) {
  if (!input) return;
  activePatternKind = input.dataset.kind || 'minutes';
  $$('.np-input').forEach((i) => i.classList.toggle('active', i === input));
  updateNamePreview();
}

$$('.np-input').forEach((input) => {
  ['focus', 'pointerdown', 'mousedown', 'click', 'input', 'keyup'].forEach((ev) =>
    input.addEventListener(ev, () => setActivePattern(input))
  );
});

$('#npTokens').addEventListener('click', (e) => {
  const btn = e.target.closest('.token');
  if (!btn) return;
  e.preventDefault();
  insertNameToken(btn.dataset.token || '');
});

$('#btnResetNames').addEventListener('click', () => {
  $('#setNameMinutes').value = DEFAULT_NAME_PATTERNS.minutes;
  $('#setNameLetter').value = DEFAULT_NAME_PATTERNS.letter;
  $('#setNameTq').value = DEFAULT_NAME_PATTERNS.tq;
  updateNamePreview();
});

$('#btnPickFolder').addEventListener('click', async () => {
  const dir = await window.api.pickFolder();
  if (dir) $('#setOutputDir').value = dir;
});

$('#btnSaveSettings').addEventListener('click', async () => {
  const patch = {
    org: $('#setOrg').value.trim(),
    orgSub: $('#setOrgSub').value.trim(),
    sender: $('#setSender').value.trim(),
    senderTitle: $('#setSenderTitle').value.trim(),
    outputDir: $('#setOutputDir').value.trim(),
    askEveryTime: $('#setAskEveryTime').checked,
    namePatterns: {
      minutes: $('#setNameMinutes').value.trim() || DEFAULT_NAME_PATTERNS.minutes,
      letter: $('#setNameLetter').value.trim() || DEFAULT_NAME_PATTERNS.letter,
      tq: $('#setNameTq').value.trim() || DEFAULT_NAME_PATTERNS.tq,
    },
  };
  state.settings = await window.api.saveSettings(patch);

  // refresh empty org fields in the current doc
  if (!state.fields.org) {
    state.fields.org = patch.org;
    if (!state.fields.orgSub) state.fields.orgSub = patch.orgSub;
    renderFields();
  }
  closeModal('settingsModal');
  toast('تنظیمات ذخیره شد', '', 'ok');
});

/* ============================================================ modals */
function openModal(id) {
  const m = document.getElementById(id);
  if (m) m.hidden = false;
}
function closeModal(id) {
  const m = document.getElementById(id);
  if (m) m.hidden = true;
}

$$('[data-close]').forEach((b) => b.addEventListener('click', () => closeModal(b.dataset.close)));
$$('.modal-backdrop').forEach((m) => {
  m.addEventListener('mousedown', (e) => {
    if (e.target === m && m.id !== 'confirmModal') m.hidden = true;
  });
});

function confirmDialog({ title, text, warn, actions }) {
  return new Promise((resolve) => {
    $('#confirmTitle').textContent = title;
    $('#confirmText').textContent = text || '';
    const w = $('#confirmWarn');
    if (warn) {
      w.textContent = warn;
      w.hidden = false;
    } else {
      w.hidden = true;
    }
    const foot = $('#confirmFoot');
    foot.innerHTML = '';
    for (const a of actions) {
      const b = document.createElement('button');
      b.className = 'btn ' + (a.kind || 'ghost');
      b.textContent = a.label;
      b.addEventListener('click', () => {
        closeModal('confirmModal');
        resolve(a.value);
      });
      foot.appendChild(b);
    }
    openModal('confirmModal');
  });
}

/* ============================================================ toast */
function toast(title, sub, kind, action) {
  const wrap = $('#toastWrap');
  const el = document.createElement('div');
  el.className = 'toast ' + (kind || 'ok');

  const dot = document.createElement('span');
  dot.className = 'toast-dot';
  el.appendChild(dot);

  const body = document.createElement('div');
  body.className = 'toast-body';
  const t = document.createElement('div');
  t.className = 'toast-title';
  t.textContent = title;
  body.appendChild(t);
  if (sub) {
    const s = document.createElement('div');
    s.className = 'toast-sub';
    s.textContent = sub;
    body.appendChild(s);
  }
  if (action) {
    const a = document.createElement('a');
    a.className = 'toast-act';
    a.textContent = action.label;
    a.addEventListener('click', action.onClick);
    body.appendChild(a);
  }
  el.appendChild(body);

  wrap.appendChild(el);
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 240);
  }, action ? 8000 : 4200);
}

/* ============================================================ collapse */
$('#btnMoreFields').addEventListener('click', () => {
  const more = $('#fieldsMore');
  more.hidden = !more.hidden;
  updateMoreBadge();
});

/* ============================================================ editor events */
editor.addEventListener('input', () => {
  persistCurrent();
  if (state.mode === 'preview') refreshPreview();
});

editor.addEventListener('paste', (e) => {
  e.preventDefault();
  const text = (e.clipboardData || window.clipboardData).getData('text/plain');
  if (!text) return;
  const html = text
    .split(/\n{2,}/)
    .map((p) => `<p>${p.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br>')}</p>`)
    .join('');
  document.execCommand('insertHTML', false, html);
  persistCurrent();
});

editor.addEventListener('blur', () => persistCurrent());

/* ============================================================ init */
(async function init() {
  state.settings = await window.api.getSettings();
  state.info = await window.api.info();

  try {
    const saved = JSON.parse(localStorage.getItem(LS_KEY) || 'null');
    if (saved && saved.store) {
      Object.assign(store, saved.store);
      if (saved.format) state.format = saved.format;
      if (saved.sub) state.sub = saved.sub;
    }
  } catch (_) {
    /* ignore */
  }

  $$('#formatSeg button').forEach((b) => b.classList.toggle('on', b.dataset.fmt === state.format));

  tplPrefsLoad();
  await loadTemplates();

  activate('minutes');
  setMode('edit');
  state.ready = true;

  const count = await window.api.archiveList();
  $('#archCount').textContent = faNum(Array.isArray(count) ? count.length : 0);
  archiveCache = Array.isArray(count) ? count : [];

  $('#sideFootText').textContent = 'ذخیره‌سازی محلی · آفلاین';
})();
