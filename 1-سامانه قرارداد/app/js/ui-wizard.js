/* ============================================================
   ui-wizard.js — ساخت قرارداد: فرم، بررسی هوشمند، پیش‌نمایش، Word
   ============================================================ */
(function (global) {
  'use strict';
  var U = global.U, UI = global.UI, Store = global.Store, CLAUSES = global.CLAUSES;

  var draft = null;
  var step = 1;
  var host = null;
  var autoEnd = true;

  /* ---------------- مدل ---------------- */
  function blank() {
    var st = Store.get().settings;
    return {
      id: U.uid('ctr'),
      no: Store.nextContractNo(),
      date: U.jStr(U.todayJ()),
      subject: '', catId: '', scope: '',
      project: st.project || '', site: st.defaultSite || '', city: st.city || 'تهران',
      contractorId: '',
      items: [],
      amount: 0, manualAmount: false,
      durationDays: 0, durationMonths: 0, startDate: '', endDate: '',
      guaranteeMonths: (st.defaults && st.defaults.guaranteeMonths) || 6,
      level: 1,
      clauses: [],
      obligations: null,
      customObs: [],
      special: [],
      pay: Object.assign({}, st.defaults),
      emp: Object.assign({}, st.company),
      status: 'draft',
      signDate: '', approveDate: '', cancelDate: '', cancelNote: '',
      tempDeliveryDate: '', finalDeliveryDate: '',
      addenda: [],
      createdAt: new Date().toISOString()
    };
  }

  function openNew(preset) {
    draft = blank();
    if (preset) Object.assign(draft, preset);
    step = 1;
    autoEnd = true;
    render();
  }

  function openEdit(id) {
    var c = Store.contractById(id);
    if (!c) return;
    draft = U.clone(c);
    if (!draft.emp) draft.emp = U.clone(Store.get().settings.company);
    step = 1;
    autoEnd = false;
    render();
  }

  function ctxOf(d) {
    var con = Store.contractorById(d.contractorId) || {};
    return {
      level: d.level,
      emp: d.emp || Store.get().settings.company,
      con: {
        name: con.name || '', firstName: con.firstName || '', lastName: con.lastName || '',
        idNo: con.idNo || '', father: con.father || '', address: con.address || '',
        postal: con.postal || '', phone: con.phone || '', mobile: con.mobile || '',
        sheba: con.sheba || '', bank: con.bank || '',
        repName: con.repName || '', repId: con.repId || '', repAddress: con.repAddress || ''
      },
      c: {
        no: d.no, date: d.date, subject: d.subject, scope: d.scope,
        project: d.project, site: d.site, city: d.city,
        amount: d.manualAmount ? d.amount : itemsTotal(d.items),
        items: d.items, durationDays: d.durationDays, durationMonths: d.durationMonths,
        startDate: d.startDate, endDate: d.endDate, guaranteeMonths: d.guaranteeMonths
      },
      pay: d.pay,
      clauses: d.clauses,
      special: d.special,
      obligations: (d.obligations === undefined ? null : d.obligations),
      customObs: d.customObs || [],
      settings: Store.get().settings
    };
  }

  function probeOf(ctx) {
    return {
      amount: ctx.c.amount, items: ctx.c.items, date: ctx.c.date, no: ctx.c.no,
      durationDays: ctx.c.durationDays, durationMonths: ctx.c.durationMonths,
      startDate: ctx.c.startDate, subject: ctx.c.subject,
      guaranteeMonths: ctx.c.guaranteeMonths, clauses: ctx.clauses, con: ctx.con,
      retentionPct: ctx.pay.retentionPct, advance: ctx.pay.advance,
      penaltyPerDay: ctx.pay.penaltyPerDay, penaltyPct: ctx.pay.penaltyPct,
      bondPct: ctx.pay.bondPct, arbitrator: ctx.pay.arbitrator
    };
  }

  function itemsTotal(items) {
    return (items || []).reduce(function (a, it) {
      return a + U.parseNum(it.qty) * U.parseNum(it.price);
    }, 0);
  }

  function currentAmount() {
    return draft.manualAmount ? U.parseNum(draft.amount) : itemsTotal(draft.items);
  }

  /* ---------------- رندر کلی ---------------- */
  var STEPS = ['موضوع و سطح', 'طرفین قرارداد', 'آیتم‌ها و مبلغ', 'تعهدات پیمانکار', 'شرایط و پرداخت', 'بررسی هوشمند', 'پیش‌نمایش و تولید'];

  function render() {
    host = UI.q('#view');
    var html = '';
    html += '<div class="stepper" id="stepper">' + STEPS.map(function (s, i) {
      var n = i + 1;
      var cls = n === step ? 'active' : (n < step ? 'done' : '');
      return '<div class="step ' + cls + '" data-step="' + n + '"><span class="n">' +
        (n < step ? '' : U.toFa(n)) + '</span><span>' + s + '</span></div>';
    }).join('') + '</div>';
    html += '<div id="step-body"></div>';
    host.innerHTML = html;

    UI.qa('#stepper .step', host).forEach(function (s) {
      s.addEventListener('click', function () {
        var n = +s.getAttribute('data-step');
        if (n < step) { step = n; render(); }
        else if (validate(step, true)) { step = Math.min(n, step + 1); render(); }
      });
    });

    var body = UI.q('#step-body', host);
    ({ 1: step1, 2: step2, 3: step3, 4: stepObs, 5: stepCond, 6: stepReview, 7: stepFinal })[step](body);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function navBtns(backLabel, nextLabel) {
    return '<div style="display:flex;justify-content:space-between;margin-top:18px">' +
      (step > 1
        ? '<button class="btn btn-ghost" id="btn-prev">' + UI.ICONS.back + ' ' + (backLabel || 'مرحله قبل') + '</button>'
        : '<span></span>') +
      '<div style="display:flex;gap:8px">' +
      '<button class="btn btn-ghost" id="btn-save-draft">ذخیره پیش‌نویس</button>' +
      (step < STEPS.length ? '<button class="btn btn-primary" id="btn-next">' + (nextLabel || 'مرحله بعد') + ' ←</button>' : '') +
      '</div></div>';
  }

  function bindNav(body) {
    var prev = UI.q('#btn-prev', body);
    if (prev) prev.addEventListener('click', function () { step--; render(); });
    var next = UI.q('#btn-next', body);
    if (next) next.addEventListener('click', function () {
      if (!validate(step)) return;
      step++; render();
    });
    var sd = UI.q('#btn-save-draft', body);
    if (sd) sd.addEventListener('click', function () { save(true); });
  }

  function validate(s, quiet) {
    var errs = [];
    if (s === 1) {
      if (!draft.subject.trim()) errs.push('موضوع قرارداد را وارد کنید.');
      if (!U.jParse(draft.date)) errs.push('تاریخ قرارداد معتبر نیست.');
    }
    if (s === 2) {
      if (!draft.contractorId) errs.push('پیمانکار را انتخاب کنید.');
    }
    if (s === 3) {
      var valid = (draft.items || []).filter(function (i) { return i.desc && U.parseNum(i.price) > 0; });
      if (!valid.length) errs.push('حداقل یک آیتم با شرح و قیمت واحد لازم است.');
    }
    if (s === 5) {
      if (!U.parseNum(draft.durationDays) && !U.parseNum(draft.durationMonths)) {
        errs.push('مدت قرارداد را تعیین کنید.');
      }
    }
    if (errs.length && !quiet) {
      UI.toast(errs[0], 'err');
      return false;
    }
    return errs.length === 0;
  }

  /* ---------------- مرحله ۱ ---------------- */
  function step1(body) {
    var cats = CLAUSES.allCats();
    var html = '<div class="card"><div class="card-h"><h2>موضوع قرارداد و سطح تفصیل</h2>' +
      '<span class="sub">موضوع را بنویسید؛ دسته‌بندی خودکار پیشنهاد می‌شود</span></div><div class="card-b">';

    html += '<div class="field"><label class="req">موضوع قرارداد</label>' +
      '<textarea class="textarea" id="w-subject" placeholder="مثال: اجرای کامل عملیات آرماتوربندی، قالب‌بندی و بتن‌ریزی اسکلت بتنی بلوک E به همراه کلیه تجهیزات (بجز فونداسیون)">' +
      U.esc(draft.subject) + '</textarea>' +
      '<span class="hint" id="cat-hint"></span></div>';

    html += '<div class="row-2">' +
      '<div class="field"><label>دسته‌بندی موضوع</label><select class="select" id="w-cat">' +
      '<option value="">— تشخیص خودکار —</option>' +
      cats.map(function (c) {
        return '<option value="' + c.id + '"' + (draft.catId === c.id ? ' selected' : '') + '>' + U.esc(c.name) + '</option>';
      }).join('') + '</select></div>' +
      '<div class="field"><label>شماره قرارداد</label><input class="input" id="w-no" value="' + U.esc(draft.no) + '"></div>' +
      '</div>';

    html += '<div class="row-2">' +
      '<div class="field"><label class="req">تاریخ قرارداد</label><input class="input" data-type="jalali" id="w-date" value="' + U.esc(draft.date) + '"></div>' +
      '<div class="field"><label>پروژه</label><input class="input" id="w-project" value="' + U.esc(draft.project) + '"></div>' +
      '</div>';

    html += '<div class="field"><label>محل اجرا</label>' +
      '<textarea class="textarea" id="w-site" style="min-height:60px" placeholder="نشانی کارگاه / بلوک / طبقه">' + U.esc(draft.site) + '</textarea></div>';

    html += '<div class="field"><label>شرح دامنه کار (ماده موضوع قرارداد)</label>' +
      '<textarea class="textarea" id="w-scope" style="min-height:110px" placeholder="اگر خالی بماند، متن پیش‌فرض دسته‌بندی استفاده می‌شود">' + U.esc(draft.scope) + '</textarea>' +
      '<span class="hint">این متن در ماده ۲ قرارداد درج می‌شود. با انتخاب دسته‌بندی، متن پیش‌فرض بارگذاری می‌شود.</span></div>';

    html += '<div class="section-title">سطح تفصیل قرارداد</div><div class="grid g-3">';
    [{
      lv: 0, t: 'کوتاه (۴ تا ۵ صفحه)', d: 'همان قالب رسمی، با مواد و تعهدات کمتر — مناسب کارهای کوچک'
    }, {
      lv: 1, t: 'استاندارد (۱۲ تا ۱۳ صفحه)', d: 'همان قالب رسمی، مواد کامل + تعهدات انتخابی'
    }, {
      lv: 2, t: 'کامل — عیناً فایل شرکت (۱۶ صفحه)', d: 'همان فایل قراردادی که فرستادید، با همه مواد و پیوست‌ها'
    }].forEach(function (o) {
      html += '<label class="card" style="padding:12px;cursor:pointer;border-color:' +
        (draft.level === o.lv ? 'var(--brand)' : 'var(--line)') + ';background:' +
        (draft.level === o.lv ? 'var(--brand-soft)' : '#fff') + '">' +
        '<div class="check" style="align-items:flex-start"><input type="radio" name="w-level" value="' + o.lv + '"' +
        (draft.level === o.lv ? ' checked' : '') + '><span><b>' + o.t + '</b><br>' +
        '<span style="font-size:11.5px;color:var(--muted)">' + o.d + '</span></span></div></label>';
    });
    html += '</div>';

    html += '</div></div>';
    html += navBtns(null, 'طرفین قرارداد');
    body.innerHTML = html;

    var subj = UI.q('#w-subject', body), catSel = UI.q('#w-cat', body), hint = UI.q('#cat-hint', body);

    function detect() {
      var c = CLAUSES.findCat(subj.value, catSel.value || null);
      if (!catSel.value) {
        hint.innerHTML = 'دسته‌بندی تشخیص‌داده‌شده: <b>' + U.esc(c.name) + '</b>';
      } else {
        hint.innerHTML = '';
      }
      return c;
    }

    subj.addEventListener('input', function () { draft.subject = subj.value; detect(); });
    subj.addEventListener('blur', function () {
      if (!catSel.value && subj.value.trim()) {
        var c = CLAUSES.findCat(subj.value, null);
        catSel.value = c.id;
        applyCat(c, true);
      }
    });
    catSel.addEventListener('change', function () {
      draft.catId = catSel.value;
      if (catSel.value) {
        var c = CLAUSES.CATS.filter(function (x) { return x.id === catSel.value; })[0];
        applyCat(c, false);
      }
      detect();
    });

    function applyCat(c, onlyIfEmpty) {
      if (!c) return;
      draft.catId = c.id;
      if (!onlyIfEmpty || !draft.scope.trim()) {
        draft.scope = c.scope;
        UI.q('#w-scope', body).value = c.scope;
      }
      // پیشنهاد آیتم‌ها اگر خالی است
      if (!draft.items.length && c.items && c.items.length) {
        draft.items = c.items.map(function (it) {
          return { id: U.uid('it'), desc: it.desc, unit: it.unit, qty: it.qty, price: it.price };
        });
      }
      // تعهدات پیش‌فرض همان نوع قرارداد
      if (global.LIB && draft._obCat !== c.id) {
        draft.obligations = global.LIB.defaultSelection(global.LIB.merged(Store.get()), c.id);
        draft._obCat = c.id;
      }
      // پیشنهاد بندها (در سطح کوتاه، فقط بندهای انتخابی کاربر)
      if (draft.level >= 1) {
        (c.clauses || []).forEach(function (id) {
          if (draft.clauses.indexOf(id) < 0) draft.clauses.push(id);
        });
      }
    }

    UI.q('#w-no', body).addEventListener('input', function (e) { draft.no = e.target.value; });
    UI.q('#w-date', body).addEventListener('blur', function (e) {
      var p = U.jParse(e.target.value);
      if (p) { draft.date = U.jStr(p); e.target.value = draft.date; }
    });
    UI.q('#w-project', body).addEventListener('input', function (e) { draft.project = e.target.value; });
    UI.q('#w-site', body).addEventListener('input', function (e) { draft.site = e.target.value; });
    UI.q('#w-scope', body).addEventListener('input', function (e) { draft.scope = e.target.value; });

    UI.qa('input[name="w-level"]', body).forEach(function (r) {
      r.addEventListener('change', function () { draft.level = +r.value; render(); });
    });

    UI.initForm(body);
    detect();
    bindNav(body);
  }

  /* ---------------- مرحله ۲ ---------------- */
  function step2(body) {
    var con = Store.contractorById(draft.contractorId);
    var html = '<div class="grid g-2" style="align-items:start">';

    // پیمانکار
    html += '<div class="card"><div class="card-h"><h2>پیمانکار</h2>' +
      '<button class="btn btn-ghost btn-sm" id="btn-new-con">' + UI.ICONS.plus + ' پیمانکار جدید</button></div><div class="card-b">';
    html += '<div class="field"><label class="req">انتخاب پیمانکار</label>' +
      '<select class="select" id="w-con">' + UI.contractorOptions(draft.contractorId) + '</select></div>';
    if (con) {
      html += '<div style="background:var(--panel-2);border-radius:10px;padding:10px 12px;font-size:12.5px;line-height:1.9">' +
        '<div><b>نام:</b> ' + U.esc(con.name) + '</div>' +
        '<div><b>' + U.esc(con.idType || 'شناسه') + ':</b> ' + U.esc(con.idNo || '— ثبت نشده —') + '</div>' +
        '<div><b>تلفن:</b> ' + U.esc(con.mobile || con.phone || '—') + '</div>' +
        '<div><b>نشانی:</b> ' + U.esc(con.address || '—') + '</div>' +
        (con.repName ? '<div><b>نماینده:</b> ' + U.esc(con.repName) + '</div>' : '') +
        '</div>';
      if (!con.idNo) {
        html += UI.alertBox('warn', 'شماره شناسایی پیمانکار ثبت نشده',
          'برای تعهدنامه نیروی کار خارجی و قرارداد رسمی، کد ملی/شماره پاسپورت لازم است.');
      }
      html += '<div style="margin-top:10px"><button class="btn btn-ghost btn-sm" id="btn-edit-con">ویرایش مشخصات پیمانکار</button></div>';
    } else {
      html += UI.alertBox('info', 'پیمانکار انتخاب نشده', 'از فهرست انتخاب کنید یا پیمانکار جدید بسازید.');
    }
    html += '</div></div>';

    // کارفرما
    html += '<div class="card"><div class="card-h"><h2>کارفرما</h2><span class="sub">از تنظیمات قابل تغییر است</span></div><div class="card-b">';
    html += '<div class="field"><label>نام شرکت / کارفرما</label><input class="input" id="e-name" value="' + U.esc((draft.emp && draft.emp.name) || '') + '"></div>';
    html += '<div class="field"><label>نشانی</label><textarea class="textarea" id="e-addr" style="min-height:60px">' + U.esc((draft.emp && draft.emp.address) || '') + '</textarea></div>';
    html += '<div class="row-2">' +
      '<div class="field"><label>نماینده کارفرما</label><input class="input" id="e-rep" value="' + U.esc((draft.emp && draft.emp.rep) || '') + '"></div>' +
      '<div class="field"><label>سمت</label><input class="input" id="e-title" value="' + U.esc((draft.emp && draft.emp.repTitle) || '') + '"></div>' +
      '</div>';
    html += '</div></div>';
    html += '</div>';

    html += navBtns('موضوع و سطح', 'آیتم‌ها و مبلغ');
    body.innerHTML = html;

    UI.q('#w-con', body).addEventListener('change', function (e) {
      draft.contractorId = e.target.value;
      render();
    });
    var bnc = UI.q('#btn-new-con', body);
    if (bnc) bnc.addEventListener('click', function () {
      global.Registry.contractorForm(null);
      var t = setInterval(function () {
        if (!UI.q('.modal-overlay')) { clearInterval(t); render(); }
      }, 400);
    });
    var bec = UI.q('#btn-edit-con', body);
    if (bec) bec.addEventListener('click', function () {
      global.Registry.contractorForm(Store.contractorById(draft.contractorId));
      var t = setInterval(function () {
        if (!UI.q('.modal-overlay')) { clearInterval(t); render(); }
      }, 400);
    });

    if (!draft.emp) draft.emp = U.clone(Store.get().settings.company);
    UI.q('#e-name', body).addEventListener('input', function (e) { draft.emp.name = e.target.value; });
    UI.q('#e-addr', body).addEventListener('input', function (e) { draft.emp.address = e.target.value; });
    UI.q('#e-rep', body).addEventListener('input', function (e) { draft.emp.rep = e.target.value; });
    UI.q('#e-title', body).addEventListener('input', function (e) { draft.emp.repTitle = e.target.value; });

    bindNav(body);
  }

  /* ---------------- مرحله ۳ ---------------- */
  function step3(body) {
    if (!draft.items) draft.items = [];
    var html = '<div class="card"><div class="card-h"><h2>آیتم‌های قرارداد (جدول بها)</h2>' +
      '<span class="sub">مبلغ قرارداد از جمع آیتم‌ها محاسبه می‌شود</span></div><div class="card-b">';

    html += '<div class="sheet"><table class="grid-tbl" id="items-tbl"><thead><tr>' +
      '<th style="width:40px">ردیف</th><th>شرح آیتم</th><th style="width:90px">واحد</th>' +
      '<th style="width:100px">مقدار</th><th style="width:140px">قیمت واحد (ریال)</th>' +
      '<th style="width:150px">مبلغ (ریال)</th><th style="width:40px"></th></tr></thead><tbody>';

    if (!draft.items.length) {
      html += '<tr><td colspan="7" style="padding:16px;text-align:center;color:var(--muted)">' +
        'آیتمی اضافه نشده است.</td></tr>';
    }
    draft.items.forEach(function (it, i) {
      html += '<tr data-i="' + i + '">' +
        '<td class="calc">' + U.toFa(i + 1) + '</td>' +
        '<td><input class="txt" data-k="desc" value="' + U.esc(it.desc || '') + '"></td>' +
        '<td><input data-k="unit" value="' + U.esc(it.unit || '') + '" style="text-align:center"></td>' +
        '<td><input data-k="qty" value="' + (it.qty ? U.fmtNum(it.qty, 0) : '') + '" style="text-align:center"></td>' +
        '<td><input data-k="price" value="' + (it.price ? U.fmtNum(it.price) : '') + '" style="text-align:center"></td>' +
        '<td class="calc" data-sum>' + UI.money(U.parseNum(it.qty) * U.parseNum(it.price)) + '</td>' +
        '<td class="calc"><button class="btn btn-xs btn-ghost" data-del="' + i + '" title="حذف">×</button></td>' +
        '</tr>';
    });
    html += '</tbody><tfoot><tr><td colspan="5">جمع کل</td>' +
      '<td data-total>' + UI.money(itemsTotal(draft.items)) + '</td><td></td></tr></tfoot></table></div>';

    html += '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">' +
      '<button class="btn btn-ghost btn-sm" id="btn-add-item">' + UI.ICONS.plus + ' افزودن آیتم</button>' +
      '<button class="btn btn-ghost btn-sm" id="btn-load-cat">بارگذاری آیتم‌های پیش‌فرض موضوع</button>' +
      '</div>';

    html += '<div class="section-title">مبلغ قرارداد</div>' +
      '<div class="row-2"><div class="field"><label>مبلغ کل (ریال)</label>' +
      '<input class="input num" id="w-amount" value="' + UI.money(currentAmount()) + '"' + (draft.manualAmount ? '' : ' readonly') + '>' +
      '<span class="hint">' + U.moneyToWords(currentAmount(), 'ریال') + '</span></div>' +
      '<div class="field"><label>حالت مبلغ</label>' +
      '<label class="check" style="margin-top:8px"><input type="checkbox" id="w-manual"' + (draft.manualAmount ? ' checked' : '') + '>' +
      '<span>مبلغ را دستی وارد می‌کنم (مستقل از جمع آیتم‌ها)</span></label></div></div>';

    html += '</div></div>';
    html += navBtns('طرفین قرارداد', 'تعهدات پیمانکار');
    body.innerHTML = html;

    var tbl = UI.q('#items-tbl', body);

    function recalc() {
      var total = itemsTotal(draft.items);
      UI.qa('[data-i]', tbl).forEach(function (tr) {
        var i = +tr.getAttribute('data-i');
        var it = draft.items[i];
        var sum = U.parseNum(it.qty) * U.parseNum(it.price);
        var cell = UI.q('[data-sum]', tr);
        if (cell) cell.textContent = UI.money(sum);
      });
      var tf = UI.q('[data-total]', tbl);
      if (tf) tf.textContent = UI.money(total);
      if (!draft.manualAmount) {
        var am = UI.q('#w-amount', body);
        am.value = U.fmtNum(total);
        am.nextElementSibling.textContent = U.moneyToWords(total, 'ریال');
        draft.amount = total;
      }
    }

    tbl.addEventListener('input', function (e) {
      var inp = e.target;
      if (!inp.dataset.k) return;
      var tr = inp.closest('[data-i]');
      var i = +tr.getAttribute('data-i');
      var k = inp.dataset.k;
      draft.items[i][k] = (k === 'qty' || k === 'price') ? U.parseNum(inp.value) : inp.value;
      recalc();
    });
    tbl.addEventListener('blur', function (e) {
      var inp = e.target;
      if (!inp.dataset.k) return;
      if (inp.dataset.k === 'price' || inp.dataset.k === 'qty') {
        var n = U.parseNum(inp.value);
        inp.value = n ? U.fmtNum(n, inp.dataset.k === 'qty' ? 0 : 0) : '';
      }
    }, true);

    tbl.addEventListener('click', function (e) {
      var b = e.target.closest('[data-del]');
      if (!b) return;
      draft.items.splice(+b.getAttribute('data-del'), 1);
      step3(body);
    });

    UI.q('#btn-add-item', body).addEventListener('click', function () {
      draft.items.push({ id: U.uid('it'), desc: '', unit: 'مترمربع', qty: 0, price: 0 });
      step3(body);
    });

    UI.q('#btn-load-cat', body).addEventListener('click', function () {
      var c = CLAUSES.findCat(draft.subject, draft.catId || null);
      if (!c || !c.items.length) { UI.toast('آیتم پیش‌فرضی برای این موضوع تعریف نشده', 'err'); return; }
      draft.items = draft.items.concat(c.items.map(function (it) {
        return { id: U.uid('it'), desc: it.desc, unit: it.unit, qty: it.qty, price: it.price };
      }));
      step3(body);
    });

    UI.q('#w-manual', body).addEventListener('change', function (e) {
      draft.manualAmount = e.target.checked;
      var am = UI.q('#w-amount', body);
      am.readOnly = !draft.manualAmount;
      if (!draft.manualAmount) { draft.amount = itemsTotal(draft.items); am.value = U.fmtNum(draft.amount); }
      else { am.focus(); }
    });
    UI.q('#w-amount', body).addEventListener('blur', function (e) {
      if (!draft.manualAmount) return;
      var n = U.parseNum(e.target.value);
      draft.amount = n;
      e.target.value = U.fmtNum(n);
      e.target.nextElementSibling.textContent = U.moneyToWords(n, 'ریال');
    });

    bindNav(body);
  }

  /* ---------------- مرحله ۴: تعهدات پیمانکار ---------------- */
  function stepObs(body) {
    var db = Store.get();
    var list = global.LIB.merged(db);
    var cat = CLAUSES.findCat(draft.subject, draft.catId || null);
    var recIds = {};
    global.LIB.recommended(list, cat.id).forEach(function (g) { recIds[g.id] = true; });

    if (!draft.obligations) {
      draft.obligations = global.LIB.defaultSelection(list, cat.id);
    }
    draft.customObs = draft.customObs || [];

    var chosen = {};
    draft.obligations.forEach(function (id) { chosen[id] = true; });

    var html = '<div class="card"><div class="card-h"><h2>تعهدات پیمانکار</h2>' +
      '<span class="sub">' + UI.num(draft.obligations.length) + ' گروه انتخاب شده از ' + UI.num(list.length) + '</span>' +
      '</div><div class="card-b">';

    html += '<div class="alert info" style="margin-bottom:12px"><div class="ico">i</div><div>' +
      '<span class="msg">گروه‌های متناسب با موضوع «<b>' + U.esc(cat.name) + '</b>» با نشان <b>پیشنهادی</b> مشخص شده‌اند. ' +
      'هر گروه را می‌توانید انتخاب، ویرایش یا تعهد دلخواه اضافه کنید.</span></div></div>';

    html += '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">' +
      '<button class="btn btn-ghost btn-sm" id="ob-rec">انتخاب پیشنهادی‌ها</button>' +
      '<button class="btn btn-ghost btn-sm" id="ob-all">انتخاب همه</button>' +
      '<button class="btn btn-ghost btn-sm" id="ob-none">حذف همه انتخاب‌ها</button>' +
      '<div class="spacer"></div>' +
      '<button class="btn btn-primary btn-sm" id="ob-new">' + UI.ICONS.plus + ' تعهد سفارشی</button>' +
      '</div>';

    if (!draft.obligations.length) {
      html += '<div class="alert warn" style="margin-bottom:10px"><div class="ico">!</div><div>' +
        '<span class="msg">هیچ گروهی انتخاب نشده است؛ در این حالت ماده «تعهدات پیمانکار» فقط با یک بند کلی درج می‌شود. ' +
        'توصیه می‌شود حداقل گروه‌های پایه انتخاب شوند.</span></div></div>';
    }

    html += '<div class="ob-list">';
    list.forEach(function (g) {
      var isRec = !!recIds[g.id];
      var on = !!chosen[g.id];
      html += '<div class="ob-row' + (on ? ' on' : '') + '">' +
        '<label class="check" style="flex:1;align-items:flex-start">' +
        '<input type="checkbox" data-ob="' + g.id + '"' + (on ? ' checked' : '') + '>' +
        '<span style="flex:1"><b>' + U.esc(g.group) + '</b>' +
        ' <span class="badge b-info">' + UI.num(g.items.length) + ' بند</span>' +
        (isRec ? ' <span class="badge b-warn">پیشنهادی</span>' : '') +
        (g.edited ? ' <span class="badge">ویرایش‌شده</span>' : '') +
        (g.custom ? ' <span class="badge b-ok">سفارشی</span>' : '') +
        '<div class="ob-preview">' + U.esc((g.items[0] || '').slice(0, 110)) + (g.items[0] && g.items[0].length > 110 ? '…' : '') + '</div>' +
        '</span></label>' +
        '<button class="btn btn-xs btn-ghost" data-obedit="' + g.id + '" title="ویرایش متن">' + UI.ICONS.edit + '</button>' +
        (g.custom ? '<button class="btn btn-xs btn-ghost" data-obdel="' + g.id + '" title="حذف">×</button>' : '') +
        '</div>';
    });
    html += '</div>';

    // تعهدات اختصاصی این قرارداد
    if (draft.customObs.length) {
      html += '<div class="section-title">تعهدات ویژه این قرارداد</div>';
      draft.customObs.forEach(function (g, i) {
        html += '<div class="ob-row on"><div class="check" style="flex:1;align-items:flex-start">' +
          '<span style="flex:1"><b>' + U.esc(g.group || 'تعهد ویژه') + '</b>' +
          ' <span class="badge b-info">' + UI.num(g.items.length) + ' بند</span>' +
          '<div class="ob-preview">' + U.esc((g.items[0] || '').slice(0, 110)) + '</div></span></div>' +
          '<button class="btn btn-xs btn-ghost" data-cobedit="' + i + '">' + UI.ICONS.edit + '</button>' +
          '<button class="btn btn-xs btn-ghost" data-cobdel="' + i + '">×</button></div>';
      });
    }

    html += '</div></div>';
    html += navBtns('آیتم‌ها و مبلغ', 'شرایط و پرداخت');
    body.innerHTML = html;

    // رویدادها
    UI.qa('[data-ob]', body).forEach(function (cb) {
      cb.addEventListener('change', function () {
        var id = cb.getAttribute('data-ob');
        var i = draft.obligations.indexOf(id);
        if (cb.checked && i < 0) draft.obligations.push(id);
        if (!cb.checked && i >= 0) draft.obligations.splice(i, 1);
        var row = cb.closest('.ob-row');
        if (row) row.classList.toggle('on', cb.checked);
        var sub = UI.q('.card-h .sub', body);
        if (sub) sub.textContent = UI.num(draft.obligations.length) + ' گروه انتخاب شده از ' + UI.num(list.length);
      });
    });

    UI.q('#ob-rec', body).addEventListener('click', function () {
      draft.obligations = global.LIB.defaultSelection(list, cat.id);
      stepObs(body);
    });
    UI.q('#ob-all', body).addEventListener('click', function () {
      draft.obligations = list.map(function (g) { return g.id; });
      stepObs(body);
    });
    UI.q('#ob-none', body).addEventListener('click', function () {
      draft.obligations = [];
      stepObs(body);
    });
    UI.q('#ob-new', body).addEventListener('click', function () {
      editObligation({
        title: 'تعهد سفارشی', group: '', items: [''],
        onSave: function (g) {
          draft.customObs.push({ group: g.group, items: g.items });
          stepObs(body);
        }
      });
    });

    UI.qa('[data-obedit]', body).forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-obedit');
        var g = global.LIB.byId(list, id);
        if (!g) return;
        editObligation({
          title: 'ویرایش تعهدات', group: g.group, items: g.items.slice(),
          onSave: function (res) {
            var st = Store.get().settings;
            if (g.custom) {
              var c = (st.customObs || []).filter(function (x) { return x.id === id; })[0];
              if (c) { c.group = res.group; c.items = res.items; }
            } else {
              st.obOverrides = st.obOverrides || {};
              st.obOverrides[id] = { group: res.group, items: res.items };
            }
            Store.save(true);
            stepObs(body);
          }
        });
      });
    });

    UI.qa('[data-obdel]', body).forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-obdel');
        UI.confirm('این گروه تعهد سفارشی حذف شود؟', { danger: true, yes: 'حذف' }).then(function (ok) {
          if (!ok) return;
          var st = Store.get().settings;
          st.customObs = (st.customObs || []).filter(function (x) { return x.id !== id; });
          draft.obligations = draft.obligations.filter(function (x) { return x !== id; });
          Store.save(true);
          stepObs(body);
        });
      });
    });

    UI.qa('[data-cobedit]', body).forEach(function (b) {
      b.addEventListener('click', function () {
        var i = +b.getAttribute('data-cobedit');
        var g = draft.customObs[i];
        editObligation({
          title: 'ویرایش تعهد ویژه', group: g.group, items: g.items.slice(),
          onSave: function (res) {
            draft.customObs[i] = { group: res.group, items: res.items };
            stepObs(body);
          }
        });
      });
    });
    UI.qa('[data-cobdel]', body).forEach(function (b) {
      b.addEventListener('click', function () {
        draft.customObs.splice(+b.getAttribute('data-cobdel'), 1);
        stepObs(body);
      });
    });

    bindNav(body);
  }

  /* ---------- ویرایشگر تعهدات ---------- */
  function editObligation(opts) {
    var m = UI.modal({
      title: opts.title || 'ویرایش تعهدات',
      size: 'wide',
      body:
        '<div class="field"><label>عنوان گروه</label>' +
        '<input class="input" id="ob-title" value="' + U.esc(opts.group || '') + '" placeholder="مثال: ذ) الزامات اختصاصی آسانسور">' +
        '</div>' +
        '<div class="field"><label>بندها — هر خط یک بند</label>' +
        '<textarea class="textarea" id="ob-items" style="min-height:280px;line-height:2">' +
        U.esc((opts.items || []).join('\n')) + '</textarea>' +
        '<span class="hint">هر خط به‌صورت یک بند جداگانه در قرارداد درج می‌شود. با Enter خط جدید بسازید.</span></div>',
      footer: '<button class="btn btn-primary" data-act="ok">ذخیره</button>' +
        '<button class="btn btn-ghost" data-act="no">انصراف</button>'
    });
    m.root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.getAttribute('data-act') === 'no') { m.close(); return; }
      var group = UI.q('#ob-title', m.root).value.trim();
      var items = UI.q('#ob-items', m.root).value.split('\n')
        .map(function (t) { return t.trim(); })
        .filter(function (t) { return t.length > 2; });
      if (!items.length) { UI.toast('حداقل یک بند وارد کنید', 'err'); return; }
      m.close();
      opts.onSave({ group: group || 'تعهدات', items: items });
    });
  }

  /* ---------------- مرحله ۵ ---------------- */
  function stepCond(body) {
    var p = draft.pay;
    var html = '<div class="grid g-2" style="align-items:start">';

    // زمان‌بندی
    html += '<div class="card"><div class="card-h"><h2>زمان‌بندی</h2></div><div class="card-b">' +
      '<div class="row-2">' +
      '<div class="field"><label>تاریخ شروع کار</label><input class="input" data-type="jalali" id="d-start" value="' + U.esc(draft.startDate || '') + '"></div>' +
      '<div class="field"><label>مدت (روز)</label><input class="input num" id="d-days" value="' + (draft.durationDays ? U.fmtNum(draft.durationDays) : '') + '"></div>' +
      '</div>' +
      '<div class="row-2">' +
      '<div class="field"><label>مدت (ماه)</label><input class="input num" id="d-months" value="' + (draft.durationMonths ? U.fmtNum(draft.durationMonths) : '') + '"></div>' +
      '<div class="field"><label>تاریخ پایان قرارداد</label><input class="input" data-type="jalali" id="d-end" value="' + U.esc(draft.endDate || '') + '"></div>' +
      '</div>' +
      '<div class="row-2">' +
      '<div class="field"><label>مدت تجهیز کارگاه (روز)</label><input class="input num" data-field="pay.mobilizeDays" data-type="num" value="' + (p.mobilizeDays || '') + '"></div>' +
      '<div class="field"><label>دوره تضمین (ماه)</label><input class="input num" id="d-guar" value="' + (draft.guaranteeMonths || '') + '"></div>' +
      '</div>' +
      '<span class="hint">تاریخ پایان به‌صورت خودکار از تاریخ شروع + مدت محاسبه می‌شود؛ با ویرایش آن، مدت روز بازمحاسبه می‌گردد.</span>' +
      '</div></div>';

    // پرداخت
    html += '<div class="card"><div class="card-h"><h2>پرداخت و تضامین</h2></div><div class="card-b">' +
      '<div class="row-2">' +
      '<div class="field"><label>مبلغ پیش‌پرداخت (ریال)</label><input class="input num" data-field="pay.advance" data-type="money"></div>' +
      '<div class="field"><label>استهلاک پیش‌پرداخت (٪ هر صورت‌وضعیت)</label><input class="input num" data-field="pay.advanceRecoveryPct" data-type="num"></div>' +
      '</div>' +
      '<div class="row-3">' +
      '<div class="field"><label>حسن انجام کار (٪)</label><input class="input num" data-field="pay.retentionPct" data-type="num"></div>' +
      '<div class="field"><label>تضمین اجرای تعهدات (٪)</label><input class="input num" data-field="pay.bondPct" data-type="num"></div>' +
      '<div class="field"><label>ارزش افزوده (٪)</label><input class="input num" data-field="pay.vatPct" data-type="num"></div>' +
      '</div>' +
      '<div class="row-3">' +
      '<div class="field"><label>مهلت پرداخت (روز)</label><input class="input num" data-field="pay.paymentDays" data-type="num"></div>' +
      '<div class="field"><label>روز ارائه صورت‌وضعیت</label><input class="input num" data-field="pay.statementDay" data-type="num"></div>' +
      '<div class="field"><label>تعداد نسخ قرارداد</label><input class="input num" data-field="pay.copies" data-type="num"></div>' +
      '</div>' +
      '<div class="field"><label>نوع تضمین</label><input class="input" data-field="pay.bondType"></div>' +
      '</div></div>';

    // جرایم
    html += '<div class="card"><div class="card-h"><h2>جرایم و تعدیل</h2></div><div class="card-b">' +
      '<div class="row-2">' +
      '<div class="field"><label>جریمه تأخیر (ریال به ازای هر روز)</label><input class="input num" data-field="pay.penaltyPerDay" data-type="money"></div>' +
      '<div class="field"><label>سقف جرایم (٪ مبلغ قرارداد)</label><input class="input num" data-field="pay.penaltyCapPct" data-type="num"></div>' +
      '</div>' +
      '<div class="row-2">' +
      '<div class="field"><label>پرت مجاز مصالح (٪)</label><input class="input num" data-field="pay.wastePct" data-type="num"></div>' +
      '<div class="field"><label>محدوده افزایش/کاهش حجم (٪)</label><input class="input num" data-field="pay.qtyRangePct" data-type="num"></div>' +
      '</div>' +
      '<label class="check" style="margin-bottom:10px"><input type="checkbox" data-field="pay.noAdjust">' +
      '<span>شرط عدم تعدیل قیمت‌ها (به‌جز نیروی انسانی مطابق Manpower)</span></label>' +
      '<div class="field"><label>داور مرضی‌الطرفین (اختیاری)</label><input class="input" data-field="pay.arbitrator" placeholder="نام داور؛ خالی = ارجاع به مراجع قضایی"></div>' +
      '</div></div>';

    // مصالح
    html += '<div class="card"><div class="card-h"><h2>مصالح تأمینی کارفرما</h2></div><div class="card-b">' +
      '<div class="field"><label>فهرست مصالحی که کارفرما تأمین می‌کند</label>' +
      '<textarea class="textarea" data-field="pay.employerMaterials" style="min-height:90px" placeholder="میلگرد، بتن آماده، سیم آرماتوربندی، قالب…"></textarea>' +
      '<span class="hint">اگر خالی باشد و بند «مصالح کارفرما» فعال باشد، متن پیش‌فرض درج می‌شود.</span></div>' +
      '</div></div>';

    // شرایط خاص
    html += '<div class="card" style="grid-column:1/-1"><div class="card-h"><h2>شرایط خاص قرارداد</h2>' +
      '<button class="btn btn-ghost btn-sm" id="btn-add-special">' + UI.ICONS.plus + ' افزودن بند</button></div><div class="card-b" id="special-box"></div></div>';

    html += '</div>';
    html += navBtns('تعهدات پیمانکار', 'بررسی هوشمند');
    body.innerHTML = html;

    UI.bindForm(body, draft);
    UI.initForm(body);
    UI.qa('[data-field]', body).forEach(function (inp) {
      inp.addEventListener('change', function () {
        var patch = UI.readForm(body);
        draft.pay = Object.assign({}, draft.pay, patch.pay || {});
      });
    });

    // تاریخ‌ها
    var dStart = UI.q('#d-start', body), dDays = UI.q('#d-days', body),
      dMonths = UI.q('#d-months', body), dEnd = UI.q('#d-end', body), dG = UI.q('#d-guar', body);

    function syncEnd() {
      if (!autoEnd) return;
      if (draft.startDate && U.parseNum(draft.durationDays)) {
        draft.endDate = U.jAddDays(draft.startDate, U.parseNum(draft.durationDays));
        dEnd.value = draft.endDate;
      }
    }
    dStart.addEventListener('blur', function () {
      var p = U.jParse(dStart.value);
      draft.startDate = p ? U.jStr(p) : '';
      dStart.value = draft.startDate;
      syncEnd();
    });
    dDays.addEventListener('input', function () {
      draft.durationDays = U.parseNum(dDays.value);
      draft.durationMonths = draft.durationDays ? Math.round(draft.durationDays / 30.44) : 0;
      dMonths.value = draft.durationMonths || '';
      syncEnd();
    });
    dMonths.addEventListener('input', function () {
      draft.durationMonths = U.parseNum(dMonths.value);
      draft.durationDays = Math.round(draft.durationMonths * 30.44);
      dDays.value = draft.durationDays ? U.fmtNum(draft.durationDays) : '';
      syncEnd();
    });
    dEnd.addEventListener('blur', function () {
      var p = U.jParse(dEnd.value);
      if (!p) { dEnd.value = draft.endDate || ''; return; }
      draft.endDate = U.jStr(p);
      autoEnd = false;
      if (draft.startDate) {
        draft.durationDays = Math.max(0, U.jDiff(draft.startDate, draft.endDate));
        dDays.value = U.fmtNum(draft.durationDays);
        draft.durationMonths = Math.round(draft.durationDays / 30.44);
        dMonths.value = draft.durationMonths || '';
      }
    });
    dG.addEventListener('input', function () { draft.guaranteeMonths = U.parseNum(dG.value); });

    // شرایط خاص
    function renderSpecial() {
      var box = UI.q('#special-box', body);
      if (!draft.special.length) {
        box.innerHTML = '<p style="font-size:12.5px;color:var(--muted);margin:0">بند خاصی اضافه نشده است. ' +
          'هر بند دلخواه (مثلاً شرایط ویژه کارفرما) را اینجا بنویسید تا در قرارداد درج شود.</p>';
        return;
      }
      box.innerHTML = draft.special.map(function (s, i) {
        return '<div style="border:1px solid var(--line);border-radius:10px;padding:10px;margin-bottom:8px">' +
          '<div style="display:flex;gap:8px;margin-bottom:6px">' +
          '<input class="input" data-si="' + i + '" data-sk="title" value="' + U.esc(s.title || '') + '" placeholder="عنوان بند" style="flex:1">' +
          '<button class="btn btn-icon btn-ghost" data-sdel="' + i + '">×</button></div>' +
          '<textarea class="textarea" data-si="' + i + '" data-sk="body" style="min-height:70px" placeholder="متن بند">' +
          U.esc(s.body || '') + '</textarea></div>';
      }).join('');
    }
    renderSpecial();

    UI.q('#btn-add-special', body).addEventListener('click', function () {
      draft.special.push({ title: '', body: '' });
      renderSpecial();
    });
    body.addEventListener('input', function (e) {
      var t = e.target;
      if (t.dataset.si === undefined) return;
      draft.special[+t.dataset.si][t.dataset.sk] = t.value;
    });
    body.addEventListener('click', function (e) {
      var b = e.target.closest('[data-sdel]');
      if (!b) return;
      draft.special.splice(+b.getAttribute('data-sdel'), 1);
      renderSpecial();
    });

    bindNav(body);
  }

  /* ---------------- مرحله ۵ ---------------- */
  function stepReview(body) {
    var ctx = ctxOf(draft);
    var probe = probeOf(ctx);
    var results = CLAUSES.analyze(probe);

    var crit = results.filter(function (r) { return r.level === 'critical'; });
    var warn = results.filter(function (r) { return r.level === 'warn'; });
    var info = results.filter(function (r) { return r.level === 'info'; });
    var ok = results.filter(function (r) { return r.level === 'ok'; });

    var html = '<div class="grid g-2" style="align-items:start">';

    // آلارم‌ها
    html += '<div class="card"><div class="card-h"><h2>آلارم‌ها و موارد لازم</h2>' +
      '<span class="sub">' + UI.num(crit.length) + ' بحرانی | ' + UI.num(warn.length) + ' مهم</span></div><div class="card-b">';
    if (!crit.length && !warn.length && !info.length) {
      html += UI.alertBox('ok', 'همه موارد ضروری تکمیل است', 'هیچ آلارمی برای این قرارداد وجود ندارد.');
    }
    crit.concat(warn, info).forEach(function (r) {
      html += UI.alertBox(r.level, U.esc(r.title), U.esc(r.msg),
        r.add ? '<a href="#" data-add-clause="' + r.add + '">افزودن این بند به قرارداد ←</a>' : '');
    });
    if (ok.length) {
      html += '<div style="margin-top:8px;font-size:12px;color:var(--muted)">' +
        UI.num(ok.length) + ' مورد از الزامات قبلاً رعایت شده است.</div>';
    }
    html += '</div></div>';

    // چک‌لیست بندها
    html += '<div class="card"><div class="card-h"><h2>بندهای قرارداد</h2>' +
      '<button class="btn btn-ghost btn-sm" id="btn-add-all">افزودن همه پیشنهادها</button></div><div class="card-b">';

    var recommended = {};
    results.forEach(function (r) { if (r.add && r.level !== 'ok') recommended[r.add] = true; });

    html += '<div style="max-height:480px;overflow:auto">';
    CLAUSES.OPTIONAL.forEach(function (o) {
      var on = draft.clauses.indexOf(o.id) >= 0;
      html += '<label class="check" style="padding:7px 8px;border-radius:8px;background:' +
        (recommended[o.id] && !on ? 'var(--warn-soft)' : 'transparent') + ';margin-bottom:2px">' +
        '<input type="checkbox" data-clause="' + o.id + '"' + (on ? ' checked' : '') + '>' +
        '<span style="flex:1"><b>' + U.esc(o.title) + '</b>' +
        (recommended[o.id] && !on ? ' <span class="badge b-warn">پیشنهاد</span>' : '') +
        '</span></label>';
    });
    html += '</div>';
    html += '<div class="hint" style="margin-top:8px">مواد اصلی (طرفین، موضوع، مبلغ، مدت، پرداخت، کسور، فسخ، حل اختلاف) به‌صورت خودکار درج می‌شوند.</div>';
    html += '</div></div>';

    html += '</div>';
    html += navBtns('شرایط و پرداخت', 'پیش‌نمایش قرارداد');
    body.innerHTML = html;

    UI.qa('[data-clause]', body).forEach(function (cb) {
      cb.addEventListener('change', function () {
        var id = cb.getAttribute('data-clause');
        var i = draft.clauses.indexOf(id);
        if (cb.checked && i < 0) draft.clauses.push(id);
        if (!cb.checked && i >= 0) draft.clauses.splice(i, 1);
        render();
      });
    });
    UI.qa('[data-add-clause]', body).forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        var id = a.getAttribute('data-add-clause');
        if (draft.clauses.indexOf(id) < 0) draft.clauses.push(id);
        UI.toast('بند به قرارداد اضافه شد', 'ok');
        render();
      });
    });
    var all = UI.q('#btn-add-all', body);
    if (all) all.addEventListener('click', function () {
      Object.keys(recommended).forEach(function (id) {
        if (draft.clauses.indexOf(id) < 0) draft.clauses.push(id);
      });
      UI.toast('بندهای پیشنهادی اضافه شد', 'ok');
      render();
    });

    bindNav(body);
  }

  /* ---------------- مرحله ۶ ---------------- */
  function stepFinal(body) {
    var ctx = ctxOf(draft);
    var doc = CLAUSES.render(ctx);
    var probe = probeOf(ctx);
    var results = CLAUSES.analyze(probe);
    var crit = results.filter(function (r) { return r.level === 'critical'; });

    var html = '';

    html += '<div class="card" style="margin-bottom:14px"><div class="card-h">' +
      '<h2>پیش‌نمایش قرارداد</h2>' +
      '<span class="sub">' + UI.num(doc.articleCount) + ' ماده | سطح: ' +
      ['کوتاه', 'استاندارد', 'کامل'][draft.level] + ' | مبلغ: ' + UI.money(currentAmount()) + ' ریال</span></div>' +
      '<div class="card-b">';

    if (crit.length) {
      html += UI.alertBox('critical', 'قبل از تولید، موارد بحرانی زیر را بررسی کنید',
        crit.map(function (r) { return '• ' + U.esc(r.title); }).join('<br>'));
    }

    html += '<div class="preview-doc" id="doc-preview">' + blocksToHtml(doc.blocks) + '</div>';

    html += '<div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap">' +
      '<button class="btn btn-primary" id="btn-generate">' + UI.ICONS.download + ' تأیید و ساخت فایل Word</button>' +
      '<button class="btn btn-ghost" id="btn-print">چاپ / PDF</button>' +
      '<button class="btn btn-ghost" id="btn-save-only">ذخیره در سیستم</button>' +
      '<button class="btn btn-ghost" id="btn-copy">کپی متن</button>' +
      '</div>';
    html += '</div></div>';

    body.innerHTML = html;

    UI.q('#btn-generate', body).addEventListener('click', function () {
      UI.confirm('قرارداد با <b>' + UI.num(doc.articleCount) + ' ماده</b> و مبلغ <b>' +
        UI.money(currentAmount()) + ' ریال</b> ساخته شود؟<br>' +
        '<span style="font-size:12px;color:var(--muted)">فایل Word تولید و قرارداد در سیستم ثبت می‌شود.</span>',
        { yes: 'تأیید و ساخت' }).then(function (ok) {
        if (!ok) return;
        var c = save(false);
        buildDocx(c);
      });
    });

    UI.q('#btn-save-only', body).addEventListener('click', function () { save(false); });
    UI.q('#btn-print', body).addEventListener('click', function () {
      var ph = UI.q('#print-host');
      ph.innerHTML = '<div class="preview-doc">' + blocksToHtml(doc.blocks) + '</div>';
      window.print();
      setTimeout(function () { ph.innerHTML = ''; }, 500);
    });
    UI.q('#btn-copy', body).addEventListener('click', function () {
      var txt = blocksToText(doc.blocks);
      navigator.clipboard.writeText(txt).then(function () {
        UI.toast('متن قرارداد کپی شد', 'ok');
      }, function () { UI.toast('کپی ناموفق بود', 'err'); });
    });

    bindNav(body);
  }

  /* ---------------- ذخیره ---------------- */
  function save(silent) {
    var ctx = ctxOf(draft);
    var c = U.clone(draft);
    c.amount = ctx.c.amount;
    c.subject = draft.subject;
    c.emp = U.clone(draft.emp || {});
    // اگر تغییرات کارفرما مانده، در تنظیمات هم ذخیره کن
    if (c.emp && c.emp.name) {
      var st = Store.get().settings;
      st.company = Object.assign({}, st.company, c.emp);
    }
    Store.upsertContract(c);
    draft = c;
    if (silent) UI.toast('پیش‌نویس ذخیره شد', 'ok');
    return c;
  }

  /* ---------------- تولید Word ---------------- */
  function logoBytes() {
    if (!global.LOGO_B64) return null;
    var b64 = global.LOGO_B64.split(',')[1];
    var bin = atob(b64);
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  }

  function buildDocx(contract) {
    if (!contract) return;
    // قالب رسمی شرکت فقط برای سطح «کامل»؛ سطوح کوتاه و استاندارد از محتوای انتخابی ساخته می‌شوند
    if (Store.isServer() && contract.level === 2) { buildDocxServer(contract); return; }
    var d = U.clone(contract);
    if (!d.emp) d.emp = U.clone(Store.get().settings.company);
    var ctx = ctxOf(d);
    var doc = CLAUSES.render(ctx);
    var bytes = DOCX.build({
      title: 'قرارداد ' + (d.subject || ''),
      creator: (d.emp && d.emp.name) || 'دفتر فنی',
      blocks: doc.blocks,
      logo: logoBytes(),
      logoW: 1150000,
      logoH: 1015000,
      compact: d.level === 0,
      contractor: (con && con.name) || '',
      contractNo: d.no || ''
    });
    var con = Store.contractorById(d.contractorId);
    var fname = U.safeFile([
      d.date ? U.jStr(d.date).replace(/\//g, '-') : '',
      d.no || '',
      'قرارداد',
      (con && con.name) || '',
      (d.subject || '').slice(0, 40)
    ].filter(Boolean).join('-')) + '.docx';
    U.download(bytes, fname, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    UI.toast('فایل Word قرارداد ساخته شد', 'ok');
    setTimeout(function () { global.App.go('contracts'); }, 700);
  }


  /* ---------- تولید Word از قالب رسمی شرکت (نسخه نصبی) ---------- */
  function docxPayload(d) {
    var con = Store.contractorById(d.contractorId) || {};
    var emp = d.emp || Store.get().settings.company || {};
    var cat = CLAUSES.findCat(d.subject, d.catId || null);
    var items = (d.items || []).map(function (it) {
      var qty = U.parseNum(it.qty), price = U.parseNum(it.price);
      return { desc: it.desc || '', unit: it.unit || '', qty: qty, price: price, total: qty * price };
    });
    var total = items.reduce(function (a, x) { return a + x.total; }, 0);

    var intro = 'این قرارداد بین ' + (emp.name || '') + ' به آدرس ' + (emp.address || '') +
      ' به نمایندگی ' + (emp.rep || '') + ' که از این پس کارفرما نامیده می‌شود از یک‌طرف و ' +
      (con.name || '') + ' به شرح ذیل، که از این پس پیمانکار نامیده می‌شود، از طرف دیگر منعقد می‌گردد:';

    var repBlock = con.repName
      ? ('و ' + con.repName + (con.repId ? ' به کد ملی ' + con.repId : '') +
        (con.repAddress ? ' به نشانی ' + con.repAddress : '') +
        ' به عنوان نماینده تام‌الاختیار پیمانکار در کارگاه معرفی می‌گردد.')
      : 'پیمانکار متعهد است نماینده تام‌الاختیار خود را پیش از شروع عملیات به کارفرما معرفی نماید.';

    var durText = U.parseNum(d.durationMonths)
      ? (U.toFa(d.durationMonths) + ' ماه تقویمی')
      : (U.toFa(U.parseNum(d.durationDays)) + ' روز تقویمی');

    var advNote = d.pay.advanceNote ||
      ('چک‌های ضمانت پیش‌پرداخت به شرح توافق طرفین دریافت و پس از استهلاک کامل، عودت می‌گردد.');

    return {
      filename: U.safeFile('قرارداد ' + (d.no || '') + ' - ' + (con.name || '')),
      project: d.project || '',
      subject: d.subject || '',
      emp_name: emp.name || '', emp_address: emp.address || '', emp_rep: emp.rep || '',
      con_name: con.name || '', con_first: con.firstName || '', con_last: con.lastName || '',
      con_id: con.idNo || '', con_father: con.father || '',
      con_address: con.address || '', con_phone: con.mobile || con.phone || '',
      intro: intro, con_rep_block: repBlock,
      con_annex_line: 'آقای ' + ((con.firstName || '') + ' ' + (con.lastName || '')).trim() +
        ' به شماره ' + ((con.idType === 'شماره پاسپورت') ? 'پاسپورت ' : 'شناسایی ') + (con.idNo || '') +
        (con.father ? ' فرزند ' + con.father : '') +
        ' به آدرس: ' + (con.address || '') +
        ' تلفن همراه ' + (con.mobile || con.phone || '') + ' به‌عنوان پیمانکار',
      no: d.no || '', date: U.toFa(U.jStr(d.date || '')),
      scope: d.scope || cat.scope || '', site: d.site || '',
      amount: U.fmtFa(total, 0), amount_words: U.moneyToWords(total, 'ریال'),
      advance: U.fmtFa(U.parseNum(d.pay.advance), 0),
      advance_words: U.moneyToWords(d.pay.advance, 'ریال'),
      advance_note: advNote,
      sheba: con.sheba || '', bank: con.bank || '',
      start_date: U.toFa(U.jStr(d.startDate || d.date || '')),
      duration_text: durText,
      mobilize: U.toFa(U.parseNum(d.pay.mobilizeDays) || 0),
      retention: U.toFa(U.parseNum(d.pay.retentionPct) || 10),
      penalty: U.numToWords(U.parseNum(d.pay.penaltyPerDay) || 0),
      bond_pct: U.toFa(U.parseNum(d.pay.bondPct) || 20),
      guarantee: U.toFa(U.parseNum(d.guaranteeMonths) || 6),
      sign_emp: emp.name || '', sign_con: con.name || '',
      items: items, items_total: U.fmtFa(total, 0)
    };
  }

  function buildDocxServer(contract) {
    var d = U.clone(contract);
    if (!d.emp) d.emp = U.clone(Store.get().settings.company);
    var payload = docxPayload(d);
    UI.toast('در حال ساخت فایل Word با قالب رسمی…');
    fetch('api/contract-docx', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (r) {
      if (!r.ok) throw new Error('server ' + r.status);
      return r.blob();
    }).then(function (blob) {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = payload.filename + '.docx';
      document.body.appendChild(a); a.click();
      setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(a.href); }, 1500);
      UI.toast('فایل Word با قالب رسمی شرکت ساخته شد', 'ok');
      setTimeout(function () { global.App.go('contracts'); }, 700);
    }).catch(function (e) {
      console.error(e);
      UI.toast('خطا در ساخت فایل: ' + e.message, 'err');
    });
  }

  /* ---------------- تبدیل بلوک به HTML ---------------- */
  function inline(t) {
    return U.esc(t)
      .replace(/\[\[([^\]]+)\]\]/g, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/\n/g, '<br>');
  }

  function blocksToHtml(blocks) {
    var logo = (Store.get().settings.company && global.LOGO_B64) ? '<img class="doc-logo" src="assets/logo.png">' : '';
    var html = logo + '<hr class="doc-rule">';
    blocks.forEach(function (b) {
      switch (b.t) {
        case 'title': html += '<h2 class="doc-title">' + inline(b.text) + '</h2>'; break;
        case 'subtitle': html += '<h3 class="doc-sub">' + inline(b.text) + '</h3>'; break;
        case 'h': html += '<h4 class="doc-art">' + inline(b.text) + '</h4>'; break;
        case 'h2': html += '<p style="margin:12px 0 4px"><b style="color:#2e5c8a">' + inline(b.text) + '</b></p>'; break;
        case 'p': html += '<p class="doc-p">' + inline(b.text) + '</p>'; break;
        case 'small': html += '<p class="doc-p" style="font-size:12px">' + inline(b.text) + '</p>'; break;
        case 'note': html += '<div class="doc-note">' + inline(b.text) + '</div>'; break;
        case 'li': html += '<div class="doc-li" style="' + (b.level ? 'margin-right:18px' : '') + '">' + inline(b.text) + '</div>'; break;
        case 'spacer': html += '<div style="height:12px"></div>'; break;
        case 'pagebreak': html += '<hr style="border:none;border-top:1px dashed #cbd6e4;margin:22px 0">'; break;
        case 'hr': html += '<hr class="doc-rule">'; break;
        case 'table':
          html += '<table class="doc-tbl"><thead><tr>' + (b.head || []).map(function (h) {
            return '<th>' + inline(h) + '</th>';
          }).join('') + '</tr></thead><tbody>' + (b.rows || []).map(function (r, ri) {
            var cls = (b.totalRow && ri === b.rows.length - 1) ? ' class="total"' : '';
            return '<tr' + cls + '>' + r.map(function (c, ci) {
              var align = (b.aligns && b.aligns[ci]) === 'right' ? ' class="r"' : '';
              return '<td' + align + '>' + inline(c) + '</td>';
            }).join('') + '</tr>';
          }).join('') + '</tbody></table>';
          break;
        case 'kv':
          html += '<table class="doc-tbl" style="margin-bottom:18px">' + (b.rows || []).map(function (r) {
            return '<tr><td style="width:22%;background:#eef3f9;font-weight:700">' + inline(r[0]) +
              '</td><td class="r">' + inline(r[1]) + '</td></tr>';
          }).join('') + '</table>';
          break;
        case 'sign':
          html += '<div class="doc-sign"><div><b>' + inline(b.left || 'کارفرما') + '</b>' +
            (b.leftLines || []).map(function (l) { return '<div style="font-size:11.5px;color:#44546a">' + inline(l) + '</div>'; }).join('') +
            '<div class="line">امضاء و مهر</div></div>' +
            '<div><b>' + inline(b.right || 'پیمانکار') + '</b>' +
            (b.rightLines || []).map(function (l) { return '<div style="font-size:11.5px;color:#44546a">' + inline(l) + '</div>'; }).join('') +
            '<div class="line">امضاء و مهر</div></div></div>';
          break;
        default:
          if (b.text) html += '<p class="doc-p">' + inline(b.text) + '</p>';
      }
    });
    return html;
  }

  function blocksToText(blocks) {
    var out = [];
    blocks.forEach(function (b) {
      if (b.t === 'table') {
        out.push((b.head || []).join(' | '));
        (b.rows || []).forEach(function (r) { out.push(r.join(' | ')); });
      } else if (b.t === 'kv') {
        (b.rows || []).forEach(function (r) { out.push(r[0] + ': ' + r[1]); });
      } else if (b.text) {
        out.push(b.text.replace(/\*\*/g, '').replace(/\[\[|\]\]/g, ''));
      }
    });
    return out.join('\n');
  }

  /* ---------------- نمایش قرارداد موجود ---------------- */
  function previewContract(id) {
    var c = Store.contractById(id);
    if (!c) return;
    var d = U.clone(c);
    if (!d.emp) d.emp = U.clone(Store.get().settings.company);
    var ctx = ctxOf(d);
    var doc = CLAUSES.render(ctx);
    var m = UI.modal({
      title: 'پیش‌نمایش قرارداد ' + (c.no || ''),
      size: 'xwide',
      body: '<div class="preview-doc">' + blocksToHtml(doc.blocks) + '</div>',
      footer: '<button class="btn btn-primary" data-act="docx">' + UI.ICONS.download + ' دانلود Word</button>' +
        '<button class="btn btn-ghost" data-act="print">چاپ</button>' +
        '<button class="btn btn-ghost" data-act="close">بستن</button>'
    });
    m.root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      var a = b.getAttribute('data-act');
      if (a === 'close') m.close();
      if (a === 'docx') buildDocx(c);
      if (a === 'print') {
        UI.q('#print-host').innerHTML = '<div class="preview-doc">' + blocksToHtml(doc.blocks) + '</div>';
        window.print();
        setTimeout(function () { UI.q('#print-host').innerHTML = ''; }, 500);
      }
    });
  }

  global.Wizard = {
    openNew: openNew, openEdit: openEdit, render: render,
    buildDocx: buildDocx, previewContract: previewContract,
    blocksToHtml: blocksToHtml,
    editObligation: editObligation,
    getDraft: function () { return draft; }
  };
})(window);
