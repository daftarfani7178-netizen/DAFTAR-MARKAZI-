/* ============================================================
   ui-inquiries.js — بخش استعلام قیمت (پیمانکار / مشاور / مصالح)
   ============================================================ */
(function (global) {
  'use strict';
  var U = global.U, UI = global.UI, Store = global.Store, CLAUSES = global.CLAUSES;

  var KINDS = [
    { id: 'contractor', t: 'پیمانکار' },
    { id: 'consultant', t: 'مشاور' },
    { id: 'material', t: 'مصالح' }
  ];
  var STATUS = [
    { id: 'draft', t: 'پیش‌نویس', cls: '' },
    { id: 'sent', t: 'ارسال‌شده', cls: 'b-info' },
    { id: 'received', t: 'دریافت پاسخ', cls: 'b-warn' },
    { id: 'approved', t: 'تأییدشده', cls: 'b-ok' },
    { id: 'rejected', t: 'رد‌شده', cls: 'b-danger' }
  ];

  function kindTitle(id) {
    for (var i = 0; i < KINDS.length; i++) if (KINDS[i].id === id) return KINDS[i].t;
    return '—';
  }
  function statusOf(id) {
    for (var i = 0; i < STATUS.length; i++) if (STATUS[i].id === id) return STATUS[i];
    return STATUS[0];
  }
  function statusBadge(id) {
    var s = statusOf(id);
    return '<span class="badge ' + s.cls + '">' + s.t + '</span>';
  }
  function partyName(x) {
    if (!x) return '—';
    if (x.legal === 'company') return (x.company && x.company.name) || '—';
    var p = x.person || {};
    return ((p.first || '') + ' ' + (p.last || '')).trim() || '—';
  }
  function blank() {
    return {
      id: 'iq' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      no: Store.nextInquiryNo(),
      date: U.jStr(U.todayJ()),
      kind: 'contractor', legal: 'person',
      subject: '', catId: '',
      person: { first: '', last: '', idNo: '', nationalId: '', postal: '', address: '', phone: '', mobile: '' },
      company: { name: '', regNo: '', nationalId: '', econCode: '', address: '', phone: '',
        ceoName: '', ceoFather: '', ceoNational: '', ceoId: '', chairName: '', chairFather: '', chairNational: '', chairId: '' },
      scope: [], items: [], status: 'draft', files: [], notes: '',
      createdAt: new Date().toISOString()
    };
  }

  /* ================= فهرست استعلام‌ها ================= */
  var filter = { q: '', kind: '', status: '' };

  function render(root) {
    var db = Store.get();
    var list = (db.inquiries || []).slice().sort(function (a, b) {
      return String(b.no || '').localeCompare(String(a.no || ''));
    });

    var counts = { all: list.length, contractor: 0, consultant: 0, material: 0, approved: 0 };
    list.forEach(function (x) {
      counts[x.kind] = (counts[x.kind] || 0) + 1;
      if (x.status === 'approved') counts.approved++;
    });

    var html = '<div class="card"><div class="card-h">' +
      '<h2>استعلام قیمت</h2>' +
      '<span class="sub">' + UI.num(list.length) + ' استعلام — ' + UI.num(counts.approved) + ' تأییدشده</span>' +
      '</div><div class="card-b">';

    html += '<div class="inq-toolbar">' +
      '<button class="btn btn-primary" id="iq-new">استعلام جدید</button>' +
      '<button class="btn btn-ghost" id="iq-summary">خلاصه و مقایسه استعلام‌ها</button>' +
      '<div class="spacer"></div>' +
      '<input class="input" id="iq-q" placeholder="جستجو: نام، موضوع، مصالح، شماره…" value="' + U.esc(filter.q) + '" style="max-width:280px">' +
      '</div>';

    html += '<div class="inq-chips">';
    [['', 'همه'], ['contractor', 'پیمانکار'], ['consultant', 'مشاور'], ['material', 'مصالح']].forEach(function (k) {
      html += '<button class="chip' + (filter.kind === k[0] ? ' on' : '') + '" data-kind="' + k[0] + '">' +
        k[1] + ' <b>' + UI.num(k[0] ? (counts[k[0]] || 0) : counts.all) + '</b></button>';
    });
    html += '<span class="chip-sep"></span>';
    [['', 'همه وضعیت‌ها'], ['draft', 'پیش‌نویس'], ['sent', 'ارسال‌شده'], ['received', 'دریافت پاسخ'], ['approved', 'تأییدشده']].forEach(function (k) {
      html += '<button class="chip' + (filter.status === k[0] ? ' on' : '') + '" data-status="' + k[0] + '">' + k[1] + '</button>';
    });
    html += '</div>';

    var rows = list.filter(function (x) {
      if (filter.kind && x.kind !== filter.kind) return false;
      if (filter.status && x.status !== filter.status) return false;
      if (filter.q) {
        var hay = [x.no, x.subject, partyName(x), (x.company || {}).name, (x.person || {}).last,
          (x.person || {}).first, catName(x.catId)].join(' ');
        if (hay.toLowerCase().indexOf(filter.q.toLowerCase()) < 0) return false;
      }
      return true;
    });

    if (!rows.length) {
      html += '<div class="empty">هنوز استعلامی ثبت نشده است. با دکمه «استعلام جدید» شروع کنید.</div>';
    } else {
      html += '<div class="tbl-wrap"><table class="tbl inq-tbl"><thead><tr>' +
        '<th style="width:90px">شماره</th><th style="width:80px">نوع</th><th>طرف استعلام</th>' +
        '<th>موضوع / حوزه</th><th style="width:88px">تاریخ</th><th style="width:120px">مبلغ</th>' +
        '<th style="width:96px">وضعیت</th><th style="width:60px">اسکن</th><th style="width:120px">عملیات</th>' +
        '</tr></thead><tbody>';
      rows.forEach(function (x) {
        var total = Store.inquiryTotal(x);
        html += '<tr data-id="' + x.id + '">' +
          '<td><b>' + U.esc(x.no) + '</b></td>' +
          '<td>' + kindTitle(x.kind) + '</td>' +
          '<td><b>' + U.esc(partyName(x)) + '</b>' +
          (x.legal === 'company' ? ' <span class="badge">حقوقی</span>' : ' <span class="badge">حقیقی</span>') + '</td>' +
          '<td>' + U.esc(x.subject || '—') +
          (x.catId ? '<div class="mini">' + U.esc(catName(x.catId)) + '</div>' : '') + '</td>' +
          '<td>' + UI.jdate(x.date) + '</td>' +
          '<td class="num">' + (total ? UI.money(total) : '—') + '</td>' +
          '<td>' + statusBadge(x.status) + '</td>' +
          '<td class="num">' + ((x.files || []).length ? UI.num(x.files.length) + ' فایل' : '—') + '</td>' +
          '<td class="ops">' +
          '<button class="btn btn-xs btn-ghost" data-open="' + x.id + '">مشاهده</button>' +
          '<button class="btn btn-xs btn-ghost" data-edit="' + x.id + '">ویرایش</button>' +
          '</td></tr>';
      });
      html += '</tbody></table></div>';
    }

    html += '</div></div>';
    root.innerHTML = html;

    UI.q('#iq-new', root).addEventListener('click', function () { global.App.go('inquiry', { id: 'new' }); });
    UI.q('#iq-summary', root).addEventListener('click', function () { global.App.go('inquiry-summary'); });

    var q = UI.q('#iq-q', root);
    q.addEventListener('input', function () {
      filter.q = q.value;
      clearTimeout(q._t);
      q._t = setTimeout(function () { render(root); var n = UI.q('#iq-q', root); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 220);
    });
    UI.qa('[data-kind]', root).forEach(function (b) {
      b.addEventListener('click', function () { filter.kind = b.getAttribute('data-kind'); render(root); });
    });
    UI.qa('[data-status]', root).forEach(function (b) {
      b.addEventListener('click', function () { filter.status = b.getAttribute('data-status'); render(root); });
    });
    UI.qa('[data-open]', root).forEach(function (b) {
      b.addEventListener('click', function () { openDetail(b.getAttribute('data-open')); });
    });
    UI.qa('[data-edit]', root).forEach(function (b) {
      b.addEventListener('click', function () { global.App.go('inquiry', { id: b.getAttribute('data-edit') }); });
    });
  }

  function catName(id) {
    if (!id) return '';
    var c = CLAUSES.allCats().filter(function (x) { return x.id === id; })[0];
    return c ? c.name : '';
  }

  /* ================= فرم استعلام ================= */
  function openForm(root, id) {
    var isNew = (id === 'new');
    var x = isNew ? blank() : U.clone(Store.inquiryById(id));
    if (!x) { global.App.go('inquiries'); return; }
    x.person = x.person || {};
    x.company = x.company || {};
    x.scope = x.scope || [];
    x.items = x.items || [];
    x.files = x.files || [];

    var cats = CLAUSES.allCats();
    var html = '<div class="card"><div class="card-h"><h2>' +
      (isNew ? 'استعلام جدید' : 'ویرایش استعلام ' + U.esc(x.no)) + '</h2>' +
      '<span class="sub">فرم پیشنهاد قیمت پیمانکاران / فروشندگان</span></div><div class="card-b">';

    /* --- ۱: مشخصات --- */
    html += '<div class="fsec"><div class="fsec-h">۱) مشخصات استعلام</div><div class="grid g-4">' +
      field('شماره استعلام', '<input class="input" id="f-no" value="' + U.esc(x.no) + '">') +
      field('تاریخ', '<input class="input" id="f-date" value="' + U.esc(x.date) + '" placeholder="1405/08/01">') +
      field('نوع استعلام', select('f-kind', KINDS, x.kind)) +
      field('وضعیت', select('f-status', STATUS, x.status)) +
      '</div>' +
      field('موضوع استعلام', '<input class="input" id="f-subject" value="' + U.esc(x.subject) + '" placeholder="مثال: سرویس بهداشتی کمپ کارگری">') +
      '</div>';

    /* --- ۲: طرف --- */
    html += '<div class="fsec"><div class="fsec-h">۲) مشخصات طرف استعلام' +
      '<span class="seg"><label><input type="radio" name="f-legal" value="person"' + (x.legal !== 'company' ? ' checked' : '') + '> شخص حقیقی</label>' +
      '<label><input type="radio" name="f-legal" value="company"' + (x.legal === 'company' ? ' checked' : '') + '> شخص حقوقی</label></span>' +
      '</div>';

    html += '<div id="pane-person" style="' + (x.legal === 'company' ? 'display:none' : '') + '">' +
      '<div class="grid g-3">' +
      field('نام', input('p-first', x.person.first)) +
      field('نام خانوادگی', input('p-last', x.person.last)) +
      field('شماره شناسنامه', input('p-idno', x.person.idNo)) +
      field('کد ملی', input('p-national', x.person.nationalId)) +
      field('کد پستی', input('p-postal', x.person.postal)) +
      field('تلفن همراه', input('p-mobile', x.person.mobile)) +
      '</div>' +
      '<div class="grid g-2">' +
      field('آدرس', input('p-address', x.person.address)) +
      field('تلفن ثابت', input('p-phone', x.person.phone)) +
      '</div></div>';

    html += '<div id="pane-company" style="' + (x.legal === 'company' ? '' : 'display:none') + '">' +
      '<div class="grid g-4">' +
      field('نام شرکت', input('c-name', x.company.name)) +
      field('شماره ثبت', input('c-reg', x.company.regNo)) +
      field('شناسه ملی', input('c-national', x.company.nationalId)) +
      field('کد اقتصادی', input('c-econ', x.company.econCode)) +
      '</div>' +
      '<div class="sub-h">مدیرعامل</div>' +
      '<div class="grid g-4">' +
      field('نام و نام خانوادگی', input('c-ceo', x.company.ceoName)) +
      field('نام پدر', input('c-ceo-father', x.company.ceoFather)) +
      field('کد ملی', input('c-ceo-national', x.company.ceoNational)) +
      field('شماره شناسنامه', input('c-ceo-id', x.company.ceoId)) +
      '</div>' +
      '<div class="sub-h">رئیس هیئت‌مدیره</div>' +
      '<div class="grid g-4">' +
      field('نام و نام خانوادگی', input('c-chair', x.company.chairName)) +
      field('نام پدر', input('c-chair-father', x.company.chairFather)) +
      field('کد ملی', input('c-chair-national', x.company.chairNational)) +
      field('شماره شناسنامه', input('c-chair-id', x.company.chairId)) +
      '</div>' +
      '<div class="grid g-2">' +
      field('نشانی شرکت', input('c-address', x.company.address)) +
      field('تلفن شرکت', input('c-phone', x.company.phone)) +
      '</div></div>';
    html += '</div>';

    /* --- ۳: شرح خدمات --- */
    html += '<div class="fsec"><div class="fsec-h">۳) حوزه و شرح خدمات</div>' +
      '<div class="grid g-2">' +
      field('حوزه کاری (نوع خدمات ساختمانی)', '<div class="inline">' +
        '<select class="select" id="f-cat" style="flex:1"><option value="">— انتخاب حوزه —</option>' +
        cats.map(function (c) {
          return '<option value="' + c.id + '"' + (x.catId === c.id ? ' selected' : '') + '>' + U.esc(c.name) + '</option>';
        }).join('') + '</select>' +
        '<button class="btn btn-ghost btn-sm" id="f-load-scope">بارگذاری آیتم‌های حوزه</button></div>') +
      '</div>' +
      '<div class="hint" style="margin-bottom:8px">آیتم‌های شرح خدمات را تیک بزنید؛ هر مورد قابل ویرایش است و می‌توانید بند دلخواه اضافه کنید.</div>' +
      '<div id="scope-list" class="scope-list"></div>' +
      '<div style="display:flex;gap:8px;margin-top:8px">' +
      '<button class="btn btn-ghost btn-sm" id="f-add-scope">+ افزودن بند دلخواه</button>' +
      '<button class="btn btn-ghost btn-sm" id="f-sel-all">انتخاب همه</button>' +
      '<button class="btn btn-ghost btn-sm" id="f-sel-none">حذف انتخاب‌ها</button>' +
      '</div></div>';

    /* --- ۴: اقلام --- */
    html += '<div class="fsec"><div class="fsec-h">۴) اقلام و قیمت</div>' +
      '<div class="hint" style="margin-bottom:8px">مقدار کار را از طرف خودتان وارد کنید؛ ستون قیمت را وقتی پاسخ استعلام رسید پر کنید.</div>' +
      '<div class="tbl-wrap"><table class="tbl" id="items-tbl"><thead><tr>' +
      '<th style="width:46px">ردیف</th><th>شرح</th><th style="width:90px">واحد</th>' +
      '<th style="width:100px">مقدار</th><th style="width:130px">قیمت واحد</th>' +
      '<th style="width:130px">قیمت کل</th><th style="width:44px"></th>' +
      '</tr></thead><tbody></tbody></table></div>' +
      '<div style="display:flex;gap:8px;margin-top:8px">' +
      '<button class="btn btn-ghost btn-sm" id="f-add-item">+ افزودن ردیف</button>' +
      '<button class="btn btn-ghost btn-sm" id="f-items-from-cat">پر کردن از آیتم‌های حوزه</button>' +
      '<div class="spacer"></div><div class="tot">جمع: <b id="items-total">—</b></div>' +
      '</div></div>';

    /* --- ۵: توضیحات --- */
    html += '<div class="fsec"><div class="fsec-h">۵) توضیحات</div>' +
      '<textarea class="textarea" id="f-notes" style="min-height:70px">' + U.esc(x.notes || '') + '</textarea></div>';

    html += '<div class="form-actions">' +
      '<button class="btn btn-primary" id="f-save">ذخیره استعلام</button>' +
      '<button class="btn btn-ghost" id="f-save-print">ذخیره و دریافت فرم Word</button>' +
      '<button class="btn btn-ghost" id="f-cancel">انصراف</button>' +
      '</div>';

    html += '</div></div>';
    root.innerHTML = html;

    /* ---- شرح خدمات ---- */
    function paintScope() {
      var box = UI.q('#scope-list', root);
      if (!x.scope.length) {
        box.innerHTML = '<div class="empty sm">هنوز بندی اضافه نشده است. حوزه را انتخاب و «بارگذاری آیتم‌های حوزه» را بزنید.</div>';
        return;
      }
      box.innerHTML = x.scope.map(function (it, i) {
        return '<div class="scope-row' + (it.on ? ' on' : '') + '">' +
          '<label class="check"><input type="checkbox" data-sc="' + i + '"' + (it.on ? ' checked' : '') + '></label>' +
          '<input class="input" data-sct="' + i + '" value="' + U.esc(it.t) + '">' +
          '<button class="btn btn-xs btn-ghost" data-scdel="' + i + '" title="حذف">×</button>' +
          '</div>';
      }).join('');
      UI.qa('[data-sc]', box).forEach(function (cb) {
        cb.addEventListener('change', function () {
          x.scope[+cb.getAttribute('data-sc')].on = cb.checked;
          cb.closest('.scope-row').classList.toggle('on', cb.checked);
        });
      });
      UI.qa('[data-sct]', box).forEach(function (inp) {
        inp.addEventListener('input', function () { x.scope[+inp.getAttribute('data-sct')].t = inp.value; });
      });
      UI.qa('[data-scdel]', box).forEach(function (b) {
        b.addEventListener('click', function () { x.scope.splice(+b.getAttribute('data-scdel'), 1); paintScope(); });
      });
    }
    paintScope();

    UI.q('#f-load-scope', root).addEventListener('click', function () {
      var cid = UI.q('#f-cat', root).value;
      if (!cid) { UI.toast('اول حوزه کاری را انتخاب کنید', 'err'); return; }
      var cat = cats.filter(function (c) { return c.id === cid; })[0];
      x.catId = cid;
      var have = {};
      x.scope.forEach(function (s) { have[s.t] = 1; });
      (cat.items || []).forEach(function (it) {
        if (!it.desc || have[it.desc]) return;
        x.scope.push({ t: it.desc, on: true });
      });
      paintScope();
      UI.toast('آیتم‌های «' + cat.name + '» اضافه شد', 'ok');
    });
    UI.q('#f-add-scope', root).addEventListener('click', function () {
      x.scope.push({ t: '', on: true });
      paintScope();
      var inputs = UI.qa('[data-sct]', root);
      if (inputs.length) inputs[inputs.length - 1].focus();
    });
    UI.q('#f-sel-all', root).addEventListener('click', function () {
      x.scope.forEach(function (s) { s.on = true; }); paintScope();
    });
    UI.q('#f-sel-none', root).addEventListener('click', function () {
      x.scope.forEach(function (s) { s.on = false; }); paintScope();
    });

    /* ---- اقلام ---- */
    function paintItems() {
      var tb = UI.q('#items-tbl tbody', root);
      tb.innerHTML = x.items.map(function (it, i) {
        var total = (U.parseNum(it.qty) || 0) * (U.parseNum(it.price) || 0);
        return '<tr>' +
          '<td class="num">' + UI.num(i + 1) + '</td>' +
          '<td><input class="input sm" data-it="desc" data-i="' + i + '" value="' + U.esc(it.desc || '') + '"></td>' +
          '<td><input class="input sm" data-it="unit" data-i="' + i + '" value="' + U.esc(it.unit || '') + '"></td>' +
          '<td><input class="input sm num" data-it="qty" data-i="' + i + '" value="' + U.esc(it.qty || '') + '"></td>' +
          '<td><input class="input sm num" data-it="price" data-i="' + i + '" value="' + U.esc(it.price || '') + '"></td>' +
          '<td class="num total">' + (total ? UI.money(total) : '—') + '</td>' +
          '<td><button class="btn btn-xs btn-ghost" data-idel="' + i + '">×</button></td>' +
          '</tr>';
      }).join('') || '<tr><td colspan="7" class="empty sm">ردیفی وجود ندارد</td></tr>';

      UI.qa('[data-it]', tb).forEach(function (inp) {
        inp.addEventListener('input', function () {
          var i = +inp.getAttribute('data-i'), k = inp.getAttribute('data-it');
          x.items[i][k] = inp.value;
          if (k === 'qty' || k === 'price') {
            var tr = inp.closest('tr');
            var t = (U.parseNum(x.items[i].qty) || 0) * (U.parseNum(x.items[i].price) || 0);
            UI.q('.total', tr).textContent = t ? UI.money(t) : '—';
            updateTotal();
          }
        });
      });
      UI.qa('[data-idel]', tb).forEach(function (b) {
        b.addEventListener('click', function () { x.items.splice(+b.getAttribute('data-idel'), 1); paintItems(); });
      });
      updateTotal();
    }
    function updateTotal() {
      var t = Store.inquiryTotal(x);
      UI.q('#items-total', root).textContent = t ? UI.money(t) + ' ریال' : '—';
    }
    paintItems();

    UI.q('#f-add-item', root).addEventListener('click', function () {
      x.items.push({ desc: '', unit: '', qty: '', price: '' });
      paintItems();
    });
    UI.q('#f-items-from-cat', root).addEventListener('click', function () {
      var cid = UI.q('#f-cat', root).value;
      if (!cid) { UI.toast('اول حوزه کاری را انتخاب کنید', 'err'); return; }
      var cat = cats.filter(function (c) { return c.id === cid; })[0];
      (cat.items || []).forEach(function (it) {
        x.items.push({ desc: it.desc, unit: it.unit || '', qty: it.qty || '', price: it.price || '' });
      });
      paintItems();
    });

    /* ---- نوع شخص ---- */
    UI.qa('input[name="f-legal"]', root).forEach(function (r) {
      r.addEventListener('change', function () {
        x.legal = r.value;
        UI.q('#pane-person', root).style.display = x.legal === 'company' ? 'none' : '';
        UI.q('#pane-company', root).style.display = x.legal === 'company' ? '' : 'none';
      });
    });

    /* ---- ذخیره ---- */
    function collect() {
      x.no = UI.q('#f-no', root).value.trim() || x.no;
      x.date = UI.q('#f-date', root).value.trim() || x.date;
      x.kind = UI.q('#f-kind', root).value;
      x.status = UI.q('#f-status', root).value;
      x.subject = UI.q('#f-subject', root).value.trim();
      x.catId = UI.q('#f-cat', root).value;
      x.notes = UI.q('#f-notes', root).value;
      x.person = {
        first: UI.q('#p-first', root).value.trim(), last: UI.q('#p-last', root).value.trim(),
        idNo: UI.q('#p-idno', root).value.trim(), nationalId: UI.q('#p-national', root).value.trim(),
        postal: UI.q('#p-postal', root).value.trim(), address: UI.q('#p-address', root).value.trim(),
        phone: UI.q('#p-phone', root).value.trim(), mobile: UI.q('#p-mobile', root).value.trim()
      };
      x.company = {
        name: UI.q('#c-name', root).value.trim(), regNo: UI.q('#c-reg', root).value.trim(),
        nationalId: UI.q('#c-national', root).value.trim(), econCode: UI.q('#c-econ', root).value.trim(),
        ceoName: UI.q('#c-ceo', root).value.trim(), ceoFather: UI.q('#c-ceo-father', root).value.trim(),
        ceoNational: UI.q('#c-ceo-national', root).value.trim(), ceoId: UI.q('#c-ceo-id', root).value.trim(),
        chairName: UI.q('#c-chair', root).value.trim(), chairFather: UI.q('#c-chair-father', root).value.trim(),
        chairNational: UI.q('#c-chair-national', root).value.trim(), chairId: UI.q('#c-chair-id', root).value.trim(),
        address: UI.q('#c-address', root).value.trim(), phone: UI.q('#c-phone', root).value.trim()
      };
      if (x.legal !== 'company' && !x.person.first && !x.person.last) return 'نام طرف استعلام را وارد کنید.';
      if (x.legal === 'company' && !x.company.name) return 'نام شرکت را وارد کنید.';
      if (!x.subject) return 'موضوع استعلام را وارد کنید.';
      return '';
    }

    function doSave() {
      var err = collect();
      if (err) { UI.toast(err, 'err'); return false; }
      Store.upsertInquiry(x);
      return true;
    }

    UI.q('#f-save', root).addEventListener('click', function () {
      if (!doSave()) return;
      UI.toast('استعلام ذخیره شد', 'ok');
      global.App.go('inquiries');
    });
    UI.q('#f-save-print', root).addEventListener('click', function () {
      if (!doSave()) return;
      printForm(x.id);
    });
    UI.q('#f-cancel', root).addEventListener('click', function () { global.App.go('inquiries'); });
  }

  /* ================= جزئیات ================= */
  function openDetail(id) {
    var x = Store.inquiryById(id);
    if (!x) return;
    var total = Store.inquiryTotal(x);
    var scopeOn = (x.scope || []).filter(function (s) { return s.on; });

    var body = '<div class="inq-detail">' +
      '<div class="grid g-2" style="gap:10px 18px">' +
      kv('شماره استعلام', '<b>' + U.esc(x.no) + '</b>') +
      kv('تاریخ', UI.jdate(x.date)) +
      kv('نوع', kindTitle(x.kind)) +
      kv('وضعیت', statusBadge(x.status)) +
      kv('حوزه', catName(x.catId) || '—') +
      kv('مبلغ', total ? UI.money(total) + ' ریال' : '—') +
      '</div>' +
      '<div class="sub-h">طرف استعلام (' + (x.legal === 'company' ? 'حقوقی' : 'حقیقی') + ')</div>' +
      '<div class="grid g-2" style="gap:8px 18px">' + partyRows(x) + '</div>' +
      '<div class="sub-h">موضوع</div><div class="txt">' + U.esc(x.subject || '—') + '</div>';

    if (scopeOn.length) {
      body += '<div class="sub-h">شرح خدمات</div><ul class="scope-view">' +
        scopeOn.map(function (s) { return '<li>' + U.esc(s.t) + '</li>'; }).join('') + '</ul>';
    }
    if ((x.items || []).length) {
      body += '<div class="sub-h">اقلام</div><div class="tbl-wrap"><table class="tbl"><thead><tr>' +
        '<th style="width:44px">ردیف</th><th>شرح</th><th style="width:80px">واحد</th><th style="width:90px">مقدار</th>' +
        '<th style="width:120px">قیمت واحد</th><th style="width:120px">قیمت کل</th></tr></thead><tbody>' +
        x.items.map(function (it, i) {
          var t = (U.parseNum(it.qty) || 0) * (U.parseNum(it.price) || 0);
          return '<tr><td class="num">' + UI.num(i + 1) + '</td><td>' + U.esc(it.desc) + '</td>' +
            '<td>' + U.esc(it.unit || '') + '</td><td class="num">' + U.esc(it.qty || '') + '</td>' +
            '<td class="num">' + (it.price ? UI.money(it.price) : '—') + '</td>' +
            '<td class="num">' + (t ? UI.money(t) : '—') + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    if (x.notes) body += '<div class="sub-h">توضیحات</div><div class="txt">' + U.esc(x.notes) + '</div>';

    body += '<div class="sub-h">اسکن و مدارک</div><div id="files-host"></div>';
    body += '</div>';

    var m = UI.modal({
      title: 'استعلام ' + x.no,
      size: 'xwide',
      body: body,
      footer:
        '<button class="btn btn-primary" data-act="print">دریافت فرم Word</button>' +
        '<button class="btn btn-ghost" data-act="approve">تأیید استعلام</button>' +
        '<button class="btn btn-ghost" data-act="edit">ویرایش</button>' +
        '<button class="btn btn-danger" data-act="del">حذف</button>' +
        '<div class="spacer"></div><button class="btn btn-ghost" data-act="close">بستن</button>'
    });

    filesPanel(UI.q('#files-host', m.root), 'inquiry', x.id, {
      files: x.files,
      onChange: function (list) { x.files = list; Store.upsertInquiry(x); }
    });

    m.root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      var act = b.getAttribute('data-act');
      if (act === 'close') m.close();
      if (act === 'edit') { m.close(); global.App.go('inquiry', { id: x.id }); }
      if (act === 'print') printForm(x.id);
      if (act === 'approve') {
        x.status = 'approved';
        Store.upsertInquiry(x);
        m.close();
        UI.toast('استعلام تأیید شد', 'ok');
        if (global.App.currentView() === 'inquiries') global.App.rerender();
      }
      if (act === 'del') {
        UI.confirm('این استعلام حذف شود؟<br><span style="font-size:12px;color:var(--muted)">' +
          'فایل‌های اسکن‌شده هم از فهرست حذف می‌شوند.</span>', { danger: true, yes: 'حذف' }).then(function (ok) {
          if (!ok) return;
          deleteAllFiles('inquiry', x.id, x.files || []).then(function () {
            Store.removeInquiry(x.id);
            m.close();
            global.App.rerender();
            UI.toast('استعلام حذف شد', 'ok');
          });
        });
      }
    });
  }

  function partyRows(x) {
    var rows = '';
    if (x.legal === 'company') {
      var c = x.company || {};
      rows += kv('نام شرکت', U.esc(c.name || '—'));
      rows += kv('شماره ثبت', U.esc(c.regNo || '—'));
      rows += kv('شناسه ملی', U.esc(c.nationalId || '—'));
      rows += kv('کد اقتصادی', U.esc(c.econCode || '—'));
      rows += kv('مدیرعامل', U.esc(c.ceoName || '—') + (c.ceoNational ? ' — کد ملی ' + U.esc(c.ceoNational) : ''));
      rows += kv('رئیس هیئت‌مدیره', U.esc(c.chairName || '—'));
      rows += kv('نشانی', U.esc(c.address || '—'));
      rows += kv('تلفن', U.esc(c.phone || '—'));
    } else {
      var p = x.person || {};
      rows += kv('نام و نام خانوادگی', U.esc(((p.first || '') + ' ' + (p.last || '')).trim() || '—'));
      rows += kv('کد ملی', U.esc(p.nationalId || '—'));
      rows += kv('شماره شناسنامه', U.esc(p.idNo || '—'));
      rows += kv('کد پستی', U.esc(p.postal || '—'));
      rows += kv('نشانی', U.esc(p.address || '—'));
      rows += kv('تلفن ثابت', U.esc(p.phone || '—'));
      rows += kv('همراه', U.esc(p.mobile || '—'));
    }
    return rows;
  }

  function kv(k, v) {
    return '<div class="kv"><span>' + k + '</span><b>' + v + '</b></div>';
  }
  function field(label, inner) {
    return '<div class="field"><label>' + label + '</label>' + inner + '</div>';
  }
  function input(id, val) {
    return '<input class="input" id="' + id + '" value="' + U.esc(val || '') + '">';
  }
  function select(id, list, val) {
    return '<select class="select" id="' + id + '">' + list.map(function (o) {
      return '<option value="' + o.id + '"' + (val === o.id ? ' selected' : '') + '>' + o.t + '</option>';
    }).join('') + '</select>';
  }

  /* ================= خلاصه و مقایسه ================= */
  function renderSummary(root) {
    var db = Store.get();
    var list = (db.inquiries || []).filter(function (x) { return x.status !== 'rejected'; });
    var byCat = {};
    list.forEach(function (x) {
      var k = x.catId || 'other';
      (byCat[k] = byCat[k] || []).push(x);
    });

    var html = '<div class="card"><div class="card-h"><h2>خلاصه و مقایسه استعلام‌ها</h2>' +
      '<span class="sub">بر اساس حوزه کاری — استعلام‌های تأییدشده مشخص شده‌اند</span></div><div class="card-b">' +
      '<div style="margin-bottom:10px"><button class="btn btn-ghost btn-sm" id="sm-back">بازگشت به فهرست</button></div>';

    var keys = Object.keys(byCat).sort(function (a, b) { return byCat[b].length - byCat[a].length; });
    if (!keys.length) html += '<div class="empty">استعلامی برای مقایسه وجود ندارد.</div>';

    keys.forEach(function (k) {
      var arr = byCat[k].slice().sort(function (a, b) { return Store.inquiryTotal(a) - Store.inquiryTotal(b); });
      var approved = arr.filter(function (x) { return x.status === 'approved'; })[0];
      html += '<div class="cmp-block"><div class="cmp-h">' + U.esc(k === 'other' ? 'بدون حوزه' : catName(k)) +
        ' <span class="badge">' + UI.num(arr.length) + ' استعلام</span>' +
        (approved ? ' <span class="badge b-ok">تأییدشده: ' + U.esc(partyName(approved)) + '</span>' : '') + '</div>';
      html += '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
        '<th style="width:90px">شماره</th><th>طرف استعلام</th><th style="width:80px">نوع</th>' +
        '<th style="width:120px">مبلغ</th><th style="width:96px">وضعیت</th><th style="width:70px">اسکن</th><th style="width:80px"></th>' +
        '</tr></thead><tbody>';
      arr.forEach(function (x) {
        var t = Store.inquiryTotal(x);
        html += '<tr' + (x.status === 'approved' ? ' class="row-ok"' : '') + '>' +
          '<td><b>' + U.esc(x.no) + '</b></td><td>' + U.esc(partyName(x)) + '</td>' +
          '<td>' + kindTitle(x.kind) + '</td>' +
          '<td class="num">' + (t ? UI.money(t) : '—') + '</td>' +
          '<td>' + statusBadge(x.status) + '</td>' +
          '<td class="num">' + ((x.files || []).length || '—') + '</td>' +
          '<td><button class="btn btn-xs btn-ghost" data-open="' + x.id + '">مشاهده</button></td></tr>';
      });
      html += '</tbody></table></div></div>';
    });

    html += '</div></div>';
    root.innerHTML = html;
    UI.q('#sm-back', root).addEventListener('click', function () { global.App.go('inquiries'); });
    UI.qa('[data-open]', root).forEach(function (b) {
      b.addEventListener('click', function () { openDetail(b.getAttribute('data-open')); });
    });
  }

  /* ================= فایل‌ها (اسکن) ================= */
  function filesPanel(host, entity, id, opts) {
    opts = opts || {};
    var files = opts.files || [];

    function paint() {
      var canUpload = Store.isServer();
      var html = '<div class="files-box">';
      if (canUpload) {
        html += '<label class="btn btn-ghost btn-sm file-btn">افزودن اسکن (PDF / تصویر)' +
          '<input type="file" id="fx-input" accept=".pdf,.jpg,.jpeg,.png,.webp,.tif,.tiff" multiple style="display:none"></label>';
      } else {
        html += '<div class="hint">آپلود اسکن فقط در نسخه اجرایی (EXE) فعال است.</div>';
      }
      if (!files.length) {
        html += '<div class="empty sm" style="margin-top:8px">فایلی بایگانی نشده است.</div>';
      } else {
        html += '<div class="files-list">';
        files.forEach(function (f, i) {
          var url = 'api/file/' + entity + '/' + encodeURIComponent(id) + '/' + encodeURIComponent(f.name);
          html += '<div class="file-row">' +
            '<span class="fi">' + (/\.pdf$/i.test(f.name) ? 'PDF' : 'IMG') + '</span>' +
            '<a href="' + url + '" target="_blank" rel="noopener">' + U.esc(f.name) + '</a>' +
            '<span class="fs">' + (f.size ? Math.round(f.size / 1024) + ' KB' : '') + '</span>' +
            '<button class="btn btn-xs btn-ghost" data-fdel="' + i + '" title="حذف">×</button>' +
            '</div>';
        });
        html += '</div>';
      }
      html += '</div>';
      host.innerHTML = html;

      var inp = UI.q('#fx-input', host);
      if (inp) {
        inp.addEventListener('change', function () {
          var fl = Array.prototype.slice.call(inp.files || []);
          if (!fl.length) return;
          var chain = Promise.resolve();
          fl.forEach(function (f) {
            chain = chain.then(function () { return uploadFile(entity, id, f); });
          });
          chain.then(function () { paint(); })
            .catch(function (e) { UI.toast('خطا در آپلود: ' + e.message, 'err'); });
        });
      }
      UI.qa('[data-fdel]', host).forEach(function (b) {
        b.addEventListener('click', function () {
          var i = +b.getAttribute('data-fdel');
          var f = files[i];
          UI.confirm('فایل «' + U.esc(f.name) + '» حذف شود؟', { danger: true, yes: 'حذف' }).then(function (ok) {
            if (!ok) return;
            deleteFile(entity, id, f.name).then(function () {
              files.splice(i, 1);
              if (opts.onChange) opts.onChange(files);
              paint();
              UI.toast('فایل حذف شد', 'ok');
            });
          });
        });
      });
    }
    paint();
  }

  function uploadFile(entity, id, file) {
    var url = 'api/upload?entity=' + encodeURIComponent(entity) + '&id=' + encodeURIComponent(id) +
      '&name=' + encodeURIComponent(file.name);
    return fetch(url, { method: 'POST', body: file })
      .then(function (r) {
        if (!r.ok) throw new Error('server ' + r.status);
        return r.json();
      })
      .then(function (res) {
        // افزودن به رکورد
        var rec = entity === 'inquiry' ? Store.inquiryById(id)
          : (entity === 'contract' ? Store.contractById(id) : null);
        if (rec) {
          rec.files = rec.files || [];
          if (!rec.files.some(function (f) { return f.name === file.name; })) {
            rec.files.push({ name: file.name, size: file.size, at: new Date().toISOString() });
          }
          if (entity === 'inquiry') Store.upsertInquiry(rec);
          else Store.upsertContract(rec);
        }
        return res;
      });
  }

  function deleteFile(entity, id, name) {
    return fetch('api/delete-file', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entity: entity, id: id, name: name })
    }).catch(function () { /* ignore */ });
  }

  function deleteAllFiles(entity, id, files) {
    var chain = Promise.resolve();
    (files || []).forEach(function (f) {
      chain = chain.then(function () { return deleteFile(entity, id, f.name); });
    });
    return chain;
  }

  /* ================= چاپ فرم ================= */
  function printForm(id) {
    var x = Store.inquiryById(id);
    if (!x) return;
    if (!Store.isServer()) { UI.toast('تولید فایل Word فقط در نسخه اجرایی فعال است', 'err'); return; }
    UI.toast('در حال ساخت فرم Word…');
    fetch('api/rfq-docx', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload(x))
    }).then(function (r) {
      if (!r.ok) throw new Error('server ' + r.status);
      return r.blob();
    }).then(function (blob) {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = U.safeFile('استعلام ' + x.no + ' - ' + partyName(x)) + '.docx';
      document.body.appendChild(a); a.click();
      setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(a.href); }, 1500);
      UI.toast('فرم استعلام ساخته شد', 'ok');
    }).catch(function (e) {
      UI.toast('خطا در ساخت فرم: ' + e.message, 'err');
    });
  }

  function payload(x) {
    var emp = (Store.get().settings.company || {});
    var scopeOn = (x.scope || []).filter(function (s) { return s.on; }).map(function (s) { return s.t; });
    return {
      filename: U.safeFile('استعلام ' + x.no),
      no: x.no, date: U.toFa(U.jStr(x.date || '')),
      kind: kindTitle(x.kind),
      subject: x.subject || '',
      employer: emp.name || 'شرکت بناسازان سیاح',
      legal: x.legal,
      person: x.person || {}, company: x.company || {},
      scope: scopeOn,
      items: (x.items || []).map(function (it) {
        return {
          desc: it.desc || '', unit: it.unit || '',
          qty: U.parseNum(it.qty), price: U.parseNum(it.price),
          total: (U.parseNum(it.qty) || 0) * (U.parseNum(it.price) || 0)
        };
      }),
      total: Store.inquiryTotal(x)
    };
  }

  global.Inquiries = {
    render: render, openForm: openForm, openDetail: openDetail,
    renderSummary: renderSummary, filesPanel: filesPanel,
    kindTitle: kindTitle, partyName: partyName, statusBadge: statusBadge
  };
})(window);
