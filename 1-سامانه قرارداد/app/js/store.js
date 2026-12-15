/* ============================================================
   store.js — مدل داده، ذخیره‌سازی، محاسبات مشتق و آلارم‌ها
   ============================================================ */
(function (global) {
  'use strict';

  var U = global.U;
  var KEY = 'bsc_contracts_v1';
  var memOnly = false;

  var DEFAULT_SETTINGS = {
    company: {
      name: 'شرکت بناسازان سیاح',
      address: 'تهران - اتوبان اشرفی اصفهانی - رونیکا پالاس بلوک B واحد 281',
      rep: 'داود اسلامی',
      repTitle: 'مدیرعامل',
      regNo: '',
      econCode: '',
      phone: ''
    },
    project: 'مجتمع مسکونی سبلان',
    city: 'تهران',
    defaultSite: 'تهران، تهرانپارس، خیابان استخر، تقاطع خیابان استقلال — مجتمع مسکونی سبلان',
    customCats: [],
    customObs: [],
    obOverrides: {},
    defaults: {
      retentionPct: 10,
      vatPct: 0,
      bondPct: 20,
      bondType: 'چک صیادی به نام کارفرما',
      penaltyCapPct: 15,
      guaranteeMonths: 6,
      statementDay: 25,
      mobilizeDays: 10,
      copies: 2,
      wastePct: 2,
      qtyRangePct: 50,
      noAdjust: true,
      paymentDays: 30,
      advanceRecoveryPct: 10,
      insurancePct: 0,
      penaltyPerDay: 0,
      penaltyPct: 0.1
    }
  };

  var DB = null;

  /* ---------------- بارگذاری / ذخیره ---------------- */
  var serverMode = false;   // اجرا از طریق نسخه EXE (ذخیره در فایل مشترک)
  var saveState = 'idle';   // idle | saving | saved | error | conflict
  var dataPath = '';
  var REV = 0;              // شماره نسخه داده‌های سرور
  var serverInfo = null;    // آدرس شبکه و مشخصات سرور
  var saving = false;       // در حال ارسال ذخیره
  var saveAgain = false;
  var pollTimer = null;
  var lastSyncAt = 0;
  var fails = 0;            // تعداد خطاهای پیاپی ارتباط

  function normalize(db) {
    if (!db || typeof db !== 'object') return null;
    if (!db.v) db.v = 1;
    ['contractors', 'contracts', 'statements', 'inquiries'].forEach(function (key) {
      if (!Array.isArray(db[key])) db[key] = [];
    });
    db.settings = Object.assign({}, U.clone(DEFAULT_SETTINGS), db.settings || {});
    db.settings.company = Object.assign({}, DEFAULT_SETTINGS.company, db.settings.company || {});
    db.settings.defaults = Object.assign({}, DEFAULT_SETTINGS.defaults, db.settings.defaults || {});
    if (!db.settings.customCats) db.settings.customCats = [];
    if (!db.settings.customObs) db.settings.customObs = [];
    if (!db.settings.obOverrides) db.settings.obOverrides = {};
    if (!db.settings.defaultSite) db.settings.defaultSite = DEFAULT_SETTINGS.defaultSite;
    return db;
  }

  function loadLocal() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); }
    catch (e) { memOnly = true; }
    if (raw) {
      try {
        DB = normalize(JSON.parse(raw));
        if (DB) return true;
      } catch (e) { console.warn('داده‌های ذخیره‌شده خراب است', e); }
    }
    DB = null;
    return false;
  }

  // راه‌اندازی: اگر نسخه EXE باشد داده از سرور مشترک خوانده می‌شود، وگرنه از حافظه مرورگر
  function init(cb) {
    var finished = false;
    function done() { if (finished) return; finished = true; cb(); }

    function fallback() {
      if (!loadLocal()) { DB = seed(); }
      save(true);
      done();
    }

    try {
      fetch('api/ping', { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (p) {
          if (!p || p.app !== 'bana-contracts') return fallback();
          serverMode = true;
          serverInfo = p;
          REV = p.rev || 0;
          return fetch('api/state', { cache: 'no-store' })
            .then(function (r) {
              if (!r.ok) throw new Error('contract state unavailable');
              return r.json();
            })
            .then(function (remote) {
              if (remote && remote.rev) REV = remote.rev;
              DB = normalize(remote || {});
              done();
              startPolling();
            });
        })
        .catch(function () {
          if (!serverMode) return fallback();
          if (!loadLocal()) DB = normalize({});
          saveState = 'error';
          done();
          startPolling();
        });
    } catch (e) { fallback(); }
  }

  /* ---------------- همگام‌سازی زنده با سرور مشترک ---------------- */
  function adopt(remote) {
    if (!remote || !remote.contracts) return false;
    if (typeof remote.rev === 'number') REV = remote.rev;
    DB = normalize(remote);
    try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) { /* ignore */ }
    return true;
  }

  function startPolling() {
    if (!serverMode || pollTimer) return;
    var loop = function () {
      if (!serverMode) return;
      // اگر ذخیره‌ای در جریان است، فعلاً صبر کن تا از تداخل جلوگیری شود
      if (saving || saveTimer) { pollTimer = setTimeout(loop, 1200); return; }
      var url = 'api/sync?rev=' + REV + '&t=' + Date.now();
      fetch(url, { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (res) {
          if (!saving && !saveTimer && res && res.changed && res.contracts && res.rev > REV) {
            adopt(res);
            lastSyncAt = Date.now();
            if (global.App && global.App.onRemoteChange) global.App.onRemoteChange();
          }
          if (fails >= 3 && global.App && global.App.onConnection) global.App.onConnection(true);
          fails = 0;
          pollTimer = setTimeout(loop, res && res.changed ? 400 : 1500);
        })
        .catch(function () {
          fails++;
          if (fails === 3 && global.App && global.App.onConnection) global.App.onConnection(false);
          pollTimer = setTimeout(loop, 3000);
        });
    };
    pollTimer = setTimeout(loop, 800);
  }

  function stopPolling() {
    if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
  }

  var saveTimer = null;
  function save(now) {
    DB.updatedAt = new Date().toISOString();
    var doIt = function () {
      saveTimer = null;
      try { localStorage.setItem(KEY, JSON.stringify(DB)); }
      catch (e) { memOnly = true; }

      if (serverMode) {
        if (saving) { saveAgain = true; return; }
        saving = true;
        saveState = 'saving';
        if (global.App && global.App.onSaveState) global.App.onSaveState(saveState);
        var body = JSON.stringify(DB);
        // rev باید آخرین نسخه شناخته‌شده باشد
        try {
          var tmp = JSON.parse(body);
          tmp.rev = REV;
          body = JSON.stringify(tmp);
        } catch (e) { /* ignore */ }

        fetch('api/state', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: body
        }).then(function (r) {
          if (r.status === 409) {
            return r.json().then(function (remote) {
              // کاربر دیگری هم‌زمان ذخیره کرده است → نسخه سرور پذیرفته می‌شود
              if (!saveAgain && !saveTimer) adopt(remote);
              saveState = 'conflict';
              if (global.App && global.App.onSaveState) global.App.onSaveState(saveState);
              if (!saveAgain && !saveTimer && global.App && global.App.onRemoteChange) global.App.onRemoteChange(true);
            });
          }
          return r.json().then(function (res) {
            if (res && res.merged && res.contracts) {
              // تغییرات من و همکارم با هم ذخیره شد
              if (saveAgain || saveTimer) return;
              adopt(res);
              saveState = 'saved';
              if (global.App && global.App.onSaveState) global.App.onSaveState(saveState);
              if (global.App && global.App.onMerge) global.App.onMerge();
              return;
            }
            if (res && res.rev) REV = res.rev;
            saveState = r.ok ? 'saved' : 'error';
            if (global.App && global.App.onSaveState) global.App.onSaveState(saveState);
          });
        }).catch(function () {
          saveState = 'error';
          if (global.App && global.App.onSaveState) global.App.onSaveState(saveState);
        }).then(function () {
          saving = false;
          if (saveAgain) {
            saveAgain = false;
            if (!saveTimer) doIt();
          }
        });
      }
    };
    if (now) { clearTimeout(saveTimer); doIt(); return; }
    clearTimeout(saveTimer);
    saveTimer = setTimeout(doIt, 250);
  }

  function serverBackup() {
    return fetch('api/backup', { method: 'POST' })
      .then(function (r) { return r.json(); });
  }
  function dataInfo() {
    return fetch('api/info', { cache: 'no-store' }).then(function (r) { return r.json(); });
  }

  /* ---------------- داده‌ی نمونه ---------------- */
  function seed() {
    var today = U.jStr(U.todayJ());
    var d = function (off) { return U.jAddDays(today, off); };

    var db = {
      v: 1,
      settings: U.clone(DEFAULT_SETTINGS),
      contractors: [],
      contracts: [],
      statements: []
    };

    function con(o) {
      var c = {
        id: U.uid('con'),
        firstName: '', lastName: '', name: '', company: '',
        idNo: '', idType: 'کد ملی', father: '', address: '', postal: '',
        phone: '', mobile: '', email: '', sheba: '', bank: '',
        repName: '', repId: '', repAddress: '', notes: '',
        createdAt: new Date().toISOString()
      };
      for (var k in o) c[k] = o[k];
      if (!c.name) c.name = (c.firstName + ' ' + c.lastName).trim() || c.company;
      db.contractors.push(c);
      return c;
    }

    var c1 = con({
      firstName: 'عبدالعزیز', lastName: 'رسولی', name: 'عبدالعزیز رسولی',
      idNo: 'P09257535', idType: 'شماره پاسپورت', father: 'نذیر',
      address: 'خیابان پیروزی، خیابان طبرسی، بن‌بست آذرجو، پلاک ۲، واحد ۲', postal: '',
      mobile: '09192273195', sheba: 'IR9601200100000010773985216', bank: 'ملت',
      repName: 'حسین کریمی', repId: '0630053537',
      repAddress: 'تهرانپارس، خیابان احسان، خیابان ۱۷ غربی، کوچه اول، پلاک ۱۲'
    });
    var c2 = con({ firstName: 'احسان', lastName: 'فرزین', name: 'احسان فرزین', idNo: '0079XXXXXX', father: '—', address: 'تهران', mobile: '0912XXXXXXX' });
    var c3 = con({ firstName: 'حمزه', lastName: 'زارعی', name: 'حمزه زارعی', idNo: '2299XXXXXX', address: 'تهران', mobile: '0912XXXXXXX' });
    var c4 = con({ firstName: 'یوسف', lastName: 'عبدالی', name: 'یوسف عبدالی', idNo: '0450XXXXXX', address: 'تهران', mobile: '0912XXXXXXX' });
    var c5 = con({ firstName: 'حسن', lastName: 'حقیقت', name: 'حسن حقیقت', idNo: '1288XXXXXX', address: 'تهران', mobile: '0912XXXXXXX' });
    var c6 = con({ firstName: 'علی', lastName: 'تیموری', name: 'علی تیموری', idNo: '', address: 'تهران', mobile: '0912XXXXXXX' });

    function ctr(o) {
      var c = {
        id: U.uid('ctr'), no: '', date: today, subject: '', catId: 'general',
        scope: '', project: db.settings.project, site: '', city: 'تهران',
        contractorId: '', items: [], amount: 0,
        durationDays: 0, durationMonths: 0, startDate: '', endDate: '',
        guaranteeMonths: 6, level: 1, clauses: [], special: [],
        pay: {}, status: 'draft',
        signDate: '', approveDate: '', cancelDate: '', cancelNote: '',
        tempDeliveryDate: '', finalDeliveryDate: '',
        addenda: [], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
      };
      for (var k in o) c[k] = o[k];
      c.pay = Object.assign({}, db.settings.defaults, c.pay || {});
      if (!c.endDate && (c.startDate || c.date) && c.durationDays) {
        c.endDate = U.jAddDays(c.startDate || c.date, c.durationDays);
      }
      db.contracts.push(c);
      return c;
    }

    // قرارداد اصلی (منبع: قرارداد اجرای اسکلت بتنی بلوک E)
    var itemsE = [
      { desc: 'اجرای کامل آرماتوربندی، قالب‌بندی یک‌طرفه و بتن‌ریزی دیوارهای حائل یک‌طرفه، به ازای هر مترمربع سطح دیوار، با حداکثر ارتفاع ۴ متر', unit: 'مترمربع', qty: 500, price: 34000000 },
      { desc: 'اجرای کامل آرماتوربندی، قالب‌بندی دوطرفه و بتن‌ریزی دیوارهای حائل دوطرفه، به ازای هر مترمربع سطح دیوار', unit: 'مترمربع', qty: 5331, price: 34000000 },
      { desc: 'اجرای کامل آرماتوربندی، قالب‌بندی دوطرفه و بتن‌ریزی دیوارهای برشی مطابق نقشه‌های سازه‌ای', unit: 'مترمربع', qty: 20883, price: 38000000 },
      { desc: 'اجرای کامل آرماتوربندی، قالب‌بندی و بتن‌ریزی سقف، تیرها، ستون‌ها، رمپ، پله‌ها و خرپشته‌ها در طبقات فوقانی (طبقه اول تا آخر)', unit: 'مترمربع', qty: 83000, price: 36000000 },
      { desc: 'اجرای کامل آرماتوربندی، قالب‌بندی و بتن‌ریزی سقف، تیر، ستون، رمپ و پله‌ها در طبقه همکف با ارتفاع مفید ۷ متر شامل داربست‌بندی', unit: 'مترمربع', qty: 5500, price: 65000000 }
    ].map(function (x) { return { id: U.uid('it'), desc: x.desc, unit: x.unit, qty: x.qty, price: x.price }; });

    var k1 = ctr({
      no: '405-01-17', date: d(-24), subject: 'اجرای کامل عملیات آرماتوربندی، قالب‌بندی و بتن‌ریزی اسکلت بتنی بلوک E به همراه کلیه تجهیزات (بجز فونداسیون)',
      catId: 'concrete', project: 'مجتمع مسکونی سبلان',
      site: 'ساختمان بلوک E، مجتمع مسکونی سبلان، واقع در تهران، تهرانپارس، خیابان استخر تقاطع خیابان استقلال',
      obligations: (global.LIB ? global.LIB.defaultSelection(global.LIB.merged(db), 'concrete') : []),
      contractorId: c1.id, items: itemsE, amount: 4337308000000,
      durationDays: 730, durationMonths: 24, startDate: d(-20), endDate: d(710),
      guaranteeMonths: 6, level: 2,
      clauses: ['materials-employer', 'concrete-tech', 'hse', 'labor-law', 'foreign-labor', 'waste', 'asbuilt', 'delay-penalty', 'changes', 'vat'],
      status: 'approved', signDate: d(-24), approveDate: d(-22),
      pay: {
        advance: 300000000000, advanceRecoveryPct: 10, bondPct: 20, bondType: 'چک صیادی',
        penaltyPerDay: 5000000000, penaltyCapPct: 15, retentionPct: 10, statementDay: 25,
        mobilizeDays: 10, copies: 2, wastePct: 2, qtyRangePct: 50, noAdjust: true, paymentDays: 30,
        employerMaterials: 'میلگرد (آرماتور)، بتن آماده (همراه با پمپ هوایی/زمینی یا باکت تاور)، سیم آرماتوربندی، قالب‌بندی، میخ، اسپیسر، روغن قالب، لوله غلاف بولت، تجهیزات کیورینگ بتن، رابیتس و قطعات مدفون در بتن',
        arbitrator: 'جناب آقای مهندس نوروزی'
      }
    });

    var k2 = ctr({
      no: '405-01-14', date: d(-33), subject: 'اجرای کامل عملیات آرماتوربندی، قالب‌بندی و بتن‌ریزی فونداسیون بلوک C',
      catId: 'concrete', contractorId: c1.id,
      obligations: (global.LIB ? global.LIB.defaultSelection(global.LIB.merged(db), 'concrete') : []),
      site: 'فونداسیون بلوک C، مجتمع مسکونی سبلان',
      items: [{ id: U.uid('it'), desc: 'اجرای فونداسیون بلوک C (مترمربع)', unit: 'مترمربع', qty: 2500, price: 52000000 }],
      amount: 130000000000, durationDays: 60, durationMonths: 2, startDate: d(-30), endDate: d(30),
      guaranteeMonths: 6, level: 1, status: 'signed', signDate: d(-33),
      clauses: ['materials-employer', 'concrete-tech', 'hse', 'labor-law', 'delay-penalty'],
      pay: { penaltyPerDay: 500000000, arbitrator: 'جناب آقای مهندس نوروزی' }
    });

    var k3 = ctr({
      no: '405-01-15', date: d(-33), subject: 'اجرای کامل عملیات آرماتوربندی، قالب‌بندی و بتن‌ریزی فونداسیون بلوک D',
      catId: 'concrete', contractorId: c2.id,
      obligations: (global.LIB ? global.LIB.defaultSelection(global.LIB.merged(db), 'concrete') : []),
      site: 'فونداسیون بلوک D، مجتمع مسکونی سبلان',
      items: [{ id: U.uid('it'), desc: 'اجرای فونداسیون بلوک D (مترمربع)', unit: 'مترمربع', qty: 2500, price: 52000000 }],
      amount: 130000000000, durationDays: 60, durationMonths: 2, startDate: d(-30), endDate: d(4),
      guaranteeMonths: 6, level: 1, status: 'signed', signDate: d(-33),
      clauses: ['materials-employer', 'concrete-tech', 'hse', 'labor-law'],
      pay: { penaltyPerDay: 500000000 }
    });

    var k4 = ctr({
      no: '405-01-11', date: d(-34), subject: 'نصب بچینگ پلانت',
      catId: 'general', contractorId: c3.id, site: 'محوطه کارگاه پروژه سبلان',
      items: [{ id: U.uid('it'), desc: 'نصب و راه‌اندازی بچینگ پلانت', unit: 'مقطوع', qty: 1, price: 2500000000 }],
      amount: 2500000000, durationDays: 30, startDate: d(-34), endDate: d(-4),
      guaranteeMonths: 12, level: 1, status: 'approved', signDate: d(-34), approveDate: d(-33),
      clauses: ['testing', 'hse', 'labor-law', 'delay-penalty', 'warranty-equipment'],
      pay: { penaltyPerDay: 50000000, guaranteeMonths: 12 }
    });

    var k5 = ctr({
      no: '405-01-13', date: d(-19), subject: 'خرید تاور کرین MC25',
      catId: 'supply', contractorId: c4.id, site: 'کارگاه پروژه سبلان',
      items: [{ id: U.uid('it'), desc: 'خرید و تحویل تاور کرین MC25 مطابق مشخصات فنی', unit: 'دستگاه', qty: 1, price: 320000000000 }],
      amount: 320000000000, durationDays: 30, startDate: d(-19), endDate: d(11),
      guaranteeMonths: 12, level: 1, status: 'draft',
      clauses: ['warranty-equipment', 'transport', 'vat'],
      pay: { penaltyPerDay: 2000000000, bondPct: 10 }
    });

    var k6 = ctr({
      no: '405-01-01', date: d(-180), subject: 'نصب بچینگ پلانت',
      catId: 'general', contractorId: c5.id, site: 'محوطه کارگاه',
      items: [{ id: U.uid('it'), desc: 'نصب بچینگ پلانت', unit: 'مقطوع', qty: 1, price: 4000000000 }],
      amount: 4000000000, durationDays: 31, startDate: d(-180), endDate: d(-149),
      guaranteeMonths: 6, level: 0, status: 'canceled', cancelDate: d(-100), cancelNote: 'عدم شروع کار در موعد مقرر',
      clauses: ['hse'], pay: {}
    });

    var k7 = ctr({
      no: '405-01-06', date: d(-10), subject: 'اجرای عملیات برش و رزوه‌زنی میلگرد',
      catId: 'general', contractorId: c6.id, site: 'کارگاه پروژه سبلان',
      items: [{ id: U.uid('it'), desc: 'برش و رزوه‌زنی میلگرد (به ازای هر سر میلگرد)', unit: 'عدد', qty: 20000, price: 0 }],
      amount: 0, durationDays: 0, guaranteeMonths: 0, level: 1, status: 'draft',
      clauses: [], pay: { penaltyPerDay: 0 }
    });

    // صورت‌وضعیت‌های نمونه برای قرارداد اصلی
    function rizFor(contract, itemIdx, qty, note) {
      var it = contract.items[itemIdx];
      return {
        id: U.uid('rz'), itemId: it.id, desc: it.desc.slice(0, 60), unit: it.unit,
        count: qty, len: 1, wid: 1, hgt: 1, coef: 1, note: note || ''
      };
    }

    db.statements.push({
      id: U.uid('st'), contractId: k1.id, no: 1, seq: 1,
      date: d(-60), periodFrom: U.jAddMonths(d(-90), 0), periodTo: d(-61), letterNo: '',
      type: 'صورت وضعیت', status: 'approved',
      riz: [rizFor(k1, 2, 3200, 'دیوار برشی طبقه منفی ۳'), rizFor(k1, 3, 5400, 'سقف طبقه منفی ۳')],
      deductions: { penalties: 0, other: 0 }, notes: '',
      createdAt: new Date().toISOString()
    });
    db.statements.push({
      id: U.uid('st'), contractId: k1.id, no: 2, seq: 2,
      date: d(-30), periodFrom: d(-60), periodTo: d(-31), letterNo: 'N-1405-221',
      type: 'صورت وضعیت', status: 'approved',
      riz: [rizFor(k1, 2, 4100, 'دیوار برشی طبقه منفی ۲'), rizFor(k1, 3, 6200, 'سقف طبقه منفی ۲')],
      deductions: { penalties: 0, other: 0 }, notes: '',
      createdAt: new Date().toISOString()
    });

    db.statements.push({
      id: U.uid('st'), contractId: k4.id, no: 1, seq: 1,
      date: d(-6), periodFrom: d(-34), periodTo: d(-6), letterNo: '',
      type: 'صورت وضعیت', status: 'draft',
      riz: [{ id: U.uid('rz'), itemId: k4.items[0].id, desc: 'نصب بچینگ پلانت — مرحله اول', unit: 'مقطوع', count: 0.6, len: 1, wid: 1, hgt: 1, coef: 1, note: '' }],
      deductions: { penalties: 0, other: 0 }, notes: '',
      createdAt: new Date().toISOString()
    });

    db._seeded = true;
    return db;
  }

  /* ---------------- دسترسی‌ها ---------------- */
  function get() { return DB; }

  function contractorById(id) {
    return DB.contractors.filter(function (c) { return c.id === id; })[0] || null;
  }
  function contractById(id) {
    return DB.contracts.filter(function (c) { return c.id === id; })[0] || null;
  }
  function statementsOf(cid) {
    return DB.statements.filter(function (s) { return s.contractId === cid; })
      .sort(function (a, b) { return (a.seq || a.no) - (b.seq || b.no); });
  }

  function upsertContract(c) {
    c.updatedAt = new Date().toISOString();
    var i = DB.contracts.findIndex(function (x) { return x.id === c.id; });
    if (i >= 0) DB.contracts[i] = c; else DB.contracts.push(c);
    save();
    return c;
  }
  function removeContract(id) {
    DB.contracts = DB.contracts.filter(function (c) { return c.id !== id; });
    DB.statements = DB.statements.filter(function (s) { return s.contractId !== id; });
    save();
  }
  function upsertContractor(c) {
    var i = DB.contractors.findIndex(function (x) { return x.id === c.id; });
    if (i >= 0) DB.contractors[i] = c; else DB.contractors.push(c);
    save();
    return c;
  }
  function removeContractor(id) {
    DB.contractors = DB.contractors.filter(function (c) { return c.id !== id; });
    save();
  }
  function upsertStatement(s) {
    var i = DB.statements.findIndex(function (x) { return x.id === s.id; });
    if (i >= 0) DB.statements[i] = s; else DB.statements.push(s);
    save();
    return s;
  }
  function removeStatement(id) {
    DB.statements = DB.statements.filter(function (s) { return s.id !== id; });
    save();
  }

  /* ---------------- استعلام‌ها ---------------- */
  function upsertInquiry(x) {
    x.updatedAt = new Date().toISOString();
    var i = DB.inquiries.findIndex(function (y) { return y.id === x.id; });
    if (i >= 0) DB.inquiries[i] = x; else DB.inquiries.push(x);
    save();
    return x;
  }
  function removeInquiry(id) {
    DB.inquiries = DB.inquiries.filter(function (x) { return x.id !== id; });
    save();
  }
  function inquiryById(id) {
    return DB.inquiries.filter(function (x) { return x.id === id; })[0] || null;
  }

  // شماره استعلام: ES-1405-01
  function nextInquiryNo() {
    var jy = U.todayJ().jy;
    var max = 0;
    DB.inquiries.forEach(function (x) {
      var m = /ES-(\d{4})-(\d+)/.exec(String(x.no || '').replace(/[۰-۹]/g, function (d) {
        return d.charCodeAt(0) - 1776;
      }));
      if (m && +m[1] === jy && +m[2] > max) max = +m[2];
    });
    return 'ES-' + jy + '-' + String(max + 1).padStart(2, '0');
  }

  // جمع مبلغ یک استعلام
  function inquiryTotal(x) {
    var t = 0;
    (x.items || []).forEach(function (it) {
      t += (U.parseNum(it.qty) || 0) * (U.parseNum(it.price) || 0);
    });
    return t;
  }

  function nextContractNo() {
    var jy = U.todayJ().jy, yy = String(jy).slice(-3);
    var prefix = yy + '-01-';
    var max = 0;
    DB.contracts.forEach(function (c) {
      var m = /^(\d{3})-(\d{2})-(\d+)$/.exec(String(c.no || '').replace(/[۰-۹]/g, function (d) { return d.charCodeAt(0) - 1776; }));
      if (m && +m[3] > max) max = +m[3];
    });
    return prefix + String(max + 1).padStart(2, '0');
  }

  function nextStatementNo(cid) {
    var list = statementsOf(cid);
    var max = 0;
    list.forEach(function (s) { if (U.parseNum(s.no) > max) max = U.parseNum(s.no); });
    return max + 1;
  }

  /* ---------------- محاسبات ---------------- */
  function itemsTotal(items) {
    return (items || []).reduce(function (a, it) {
      return a + U.parseNum(it.qty) * U.parseNum(it.price);
    }, 0);
  }

  function addendaAmount(c) {
    return (c.addenda || []).reduce(function (a, x) { return a + U.parseNum(x.amountDelta); }, 0);
  }
  function addendaDays(c) {
    return (c.addenda || []).reduce(function (a, x) { return a + U.parseNum(x.daysDelta); }, 0);
  }
  function effAmount(c) {
    return U.parseNum(c.amount) + addendaAmount(c);
  }
  function effEnd(c) {
    if (!c.endDate) return '';
    var extra = addendaDays(c);
    return extra ? U.jAddDays(c.endDate, extra) : c.endDate;
  }
  function effDuration(c) {
    return U.parseNum(c.durationDays) + addendaDays(c);
  }

  /* مقدار هر آیتم در یک صورت‌وضعیت از ریز متره */
  function blankish(v) { return v === '' || v === null || v === undefined; }

  function rizQty(row) {
    // ردیف کاملاً خالی هیچ مقداری تولید نمی‌کند
    if (blankish(row.count) && blankish(row.len) && blankish(row.wid) &&
        blankish(row.hgt) && blankish(row.coef)) return 0;
    var c = blankish(row.count) ? 1 : U.parseNum(row.count);
    var l = blankish(row.len) ? 1 : U.parseNum(row.len);
    var w = blankish(row.wid) ? 1 : U.parseNum(row.wid);
    var h = blankish(row.hgt) ? 1 : U.parseNum(row.hgt);
    var k = blankish(row.coef) ? 1 : U.parseNum(row.coef);
    if (!l) l = 1; if (!w) w = 1; if (!h) h = 1; if (!k) k = 1;
    return c * l * w * h * k;
  }

  function stQtyByItem(st) {
    var map = {};
    (st.riz || []).forEach(function (r) {
      if (!r.itemId) return;
      map[r.itemId] = (map[r.itemId] || 0) + rizQty(r);
    });
    return map;
  }

  /* مبالغ یک صورت‌وضعیت */
  function stCalc(contract, st) {
    var qtyMap = stQtyByItem(st);
    var rows = (contract.items || []).map(function (it) {
      var curQty = U.round(qtyMap[it.id] || 0, 3);
      var price = U.parseNum(it.price);
      var ov = (st.overrides || {})[it.id] || {};
      var claimed = U.round(curQty * price, 0);
      var approved = ov.approved === undefined || ov.approved === '' ? claimed : U.parseNum(ov.approved);
      return {
        item: it, qty: curQty, price: price,
        claimed: claimed, approved: approved,
        prevQty: 0, prevApproved: 0, cumQty: curQty, cumApproved: approved,
        contractQty: U.parseNum(it.qty), contractAmount: U.parseNum(it.qty) * price
      };
    });

    // مقادیر تجمعی دوره‌های قبل
    var prev = { qty: {}, amount: {} };
    statementsOf(contract.id).forEach(function (s) {
      if ((s.seq || s.no) >= (st.seq || st.no)) return;
      var q = stQtyByItem(s);
      (contract.items || []).forEach(function (it) {
        prev.qty[it.id] = (prev.qty[it.id] || 0) + (q[it.id] || 0);
        var amt = U.parseNum(it.price) * (q[it.id] || 0);
        var ov = (s.overrides || {})[it.id] || {};
        var app = ov.approved === undefined || ov.approved === '' ? amt : U.parseNum(ov.approved);
        prev.amount[it.id] = (prev.amount[it.id] || 0) + app;
      });
    });

    rows.forEach(function (r) {
      r.prevQty = U.round(prev.qty[r.item.id] || 0, 3);
      r.prevApproved = U.round(prev.amount[r.item.id] || 0, 0);
      r.cumQty = U.round(r.prevQty + r.qty, 3);
      r.cumApproved = U.round(r.prevApproved + r.approved, 0);
    });

    var grossClaimed = rows.reduce(function (a, r) { return a + r.claimed; }, 0);
    var grossApproved = rows.reduce(function (a, r) { return a + r.approved; }, 0);
    var prevGross = rows.reduce(function (a, r) { return a + r.prevApproved; }, 0);
    var cumGross = rows.reduce(function (a, r) { return a + r.cumApproved; }, 0);

    var d = st.deductions || {};
    var pctRet = d.retentionPct === undefined ? U.parseNum(contract.pay.retentionPct) : U.parseNum(d.retentionPct);
    var retention = U.round(grossApproved * pctRet / 100, 0);

    // استهلاک پیش‌پرداخت
    var advance = U.parseNum(contract.pay.advance);
    var recPct = U.parseNum(contract.pay.advanceRecoveryPct);
    var advanceRecovery = 0;
    if (advance > 0 && recPct > 0) {
      var alreadyRecovered = 0;
      statementsOf(contract.id).forEach(function (s) {
        if ((s.seq || s.no) >= (st.seq || st.no)) return;
        var c2 = stCalcLite(contract, s);
        alreadyRecovered += c2.advanceRecovery;
      });
      var want = U.round(grossApproved * recPct / 100, 0);
      advanceRecovery = Math.min(want, Math.max(0, advance - alreadyRecovered));
    }

    var penalties = U.parseNum(d.penalties);
    var other = U.parseNum(d.other);
    var net = grossApproved - retention - advanceRecovery - penalties - other;
    var vatPct = d.vatPct === undefined ? U.parseNum(contract.pay.vatPct) : U.parseNum(d.vatPct);
    var vat = U.round(net * vatPct / 100, 0);

    return {
      rows: rows, grossClaimed: grossClaimed, grossApproved: grossApproved,
      prevGross: prevGross, cumGross: cumGross,
      retentionPct: pctRet, retention: retention,
      advanceRecovery: advanceRecovery, penalties: penalties, other: other,
      net: net, vatPct: vatPct, vat: vat, payable: net + vat,
      periodAmount: grossApproved - prevGross
    };
  }

  // نسخه سبک برای محاسبه استهلاک تجمعی (بدون بازگشت)
  function stCalcLite(contract, st) {
    var q = stQtyByItem(st);
    var gross = 0;
    (contract.items || []).forEach(function (it) {
      var amt = U.round((q[it.id] || 0) * U.parseNum(it.price), 0);
      var ov = (st.overrides || {})[it.id] || {};
      gross += (ov.approved === undefined || ov.approved === '' ? amt : U.parseNum(ov.approved));
    });
    var d = st.deductions || {};
    var recPct = U.parseNum(contract.pay.advanceRecoveryPct);
    return { gross: gross, advanceRecovery: U.round(gross * recPct / 100, 0) };
  }

  function cumulative(cid) {
    var c = contractById(cid);
    if (!c) return { approved: 0, claimed: 0, count: 0, lastDate: '' };
    var list = statementsOf(cid);
    var approved = 0, claimed = 0, lastDate = '';
    list.forEach(function (s) {
      var r = stCalc(c, s);
      approved += r.grossApproved;
      claimed += r.grossClaimed;
      if (s.date > lastDate) lastDate = s.date;
    });
    return { approved: approved, claimed: claimed, count: list.length, lastDate: lastDate };
  }

  /* ---------------- وضعیت و آلارم قرارداد ---------------- */
  var STATUS = {
    draft: { label: 'پیش‌نویس', cls: 'st-draft' },
    signed: { label: 'امضا شده', cls: 'st-signed' },
    approved: { label: 'تأیید شده', cls: 'st-approved' },
    canceled: { label: 'ملغی شده', cls: 'st-canceled' }
  };

  function stats(c) {
    var today = U.jStr(U.todayJ());
    var end = effEnd(c);
    var daysLeft = end ? U.jDiff(today, end) : null;
    var amount = effAmount(c);
    var cum = cumulative(c.id);
    var remaining = amount - cum.approved;
    var progress = amount > 0 ? cum.approved / amount : 0;
    var con = contractorById(c.contractorId);

    var alerts = [];
    if (c.status !== 'canceled') {
      if (daysLeft !== null && daysLeft < 0) {
        alerts.push({
          level: 'critical', kind: 'duration',
          text: 'مدت قرارداد ' + U.toFa(Math.abs(daysLeft)) + ' روز گذشته است',
          hint: 'تمدید مدت یا تنظیم الحاقیه لازم است'
        });
      } else if (daysLeft !== null && daysLeft <= 14) {
        alerts.push({
          level: 'warn', kind: 'duration',
          text: daysLeft === 0 ? 'امروز آخرین روز قرارداد است' : 'تنها ' + U.toFa(daysLeft) + ' روز تا پایان قرارداد',
          hint: 'در صورت نیاز، الحاقیه تمدید مدت را آماده کنید'
        });
      }
      if (amount > 0 && remaining < 0) {
        alerts.push({
          level: 'critical', kind: 'amount',
          text: 'مبلغ صورت‌وضعیت‌ها ' + U.toFa(U.fmtNum(Math.abs(remaining))) + ' ریال از مبلغ قرارداد بیشتر شده',
          hint: 'الحاقیه افزایش مبلغ یا اصلاح صورت‌وضعیت لازم است'
        });
      } else if (amount > 0 && progress >= 0.9) {
        alerts.push({
          level: 'warn', kind: 'amount',
          text: 'بیش از ' + U.toFa(Math.round(progress * 100)) + '٪ مبلغ قرارداد صورت‌وضعیت شده',
          hint: 'باقیمانده: ' + U.toFa(U.fmtNum(remaining)) + ' ریال'
        });
      }
      if (c.status === 'draft') {
        var age = c.createdAt ? Math.floor((Date.now() - new Date(c.createdAt).getTime()) / 86400000) : 0;
        if (age >= 7) alerts.push({ level: 'warn', kind: 'status', text: 'قرارداد ' + U.toFa(age) + ' روز در وضعیت پیش‌نویس است', hint: 'تعیین تکلیف امضا/لغو' });
      }
      if (c.status === 'signed' && !c.approveDate) {
        alerts.push({ level: 'info', kind: 'status', text: 'قرارداد امضا شده ولی تأیید نهایی ثبت نشده', hint: 'وضعیت را به «تأیید شده» تغییر دهید' });
      }
      if (cum.count === 0 && c.status === 'approved' && daysLeft !== null && daysLeft < 30 && daysLeft > -365) {
        alerts.push({ level: 'info', kind: 'statement', text: 'هنوز صورت‌وضعیتی برای این قرارداد ثبت نشده', hint: 'صورت‌وضعیت دوره اول را ایجاد کنید' });
      }
      if (c.status === 'approved' && daysLeft !== null && daysLeft < 0 && !(c.addenda || []).length) {
        alerts.push({ level: 'critical', kind: 'addendum', text: 'قرارداد منقضی شده و الحاقیه‌ای ثبت نشده', hint: 'الحاقیه تمدید/افزایش مبلغ ثبت کنید' });
      }
      if (c.tempDeliveryDate && !c.finalDeliveryDate && c.guaranteeMonths) {
        var gEnd = U.jAddMonths(c.tempDeliveryDate, U.parseNum(c.guaranteeMonths));
        var gLeft = U.jDiff(today, gEnd);
        if (gLeft !== null && gLeft <= 30) {
          alerts.push({ level: 'info', kind: 'warranty', text: 'دوره تضمین تا ' + U.toFa(gLeft) + ' روز دیگر پایان می‌یابد', hint: 'زمان تحویل قطعی و آزادسازی حسن انجام کار' });
        }
      }
    }
    return {
      contractor: con, amount: amount, cum: cum, remaining: remaining,
      progress: progress, daysLeft: daysLeft, end: end, alerts: alerts,
      status: STATUS[c.status] || STATUS.draft
    };
  }

  function allAlerts() {
    var out = [];
    DB.contracts.forEach(function (c) {
      if (c.status === 'canceled') return;
      var s = stats(c);
      s.alerts.forEach(function (a) {
        out.push({
          contractId: c.id, contractNo: c.no, subject: c.subject,
          contractor: (s.contractor && s.contractor.name) || '—',
          level: a.level, kind: a.kind, text: a.text, hint: a.hint
        });
      });
    });
    var order = { critical: 0, warn: 1, info: 2 };
    out.sort(function (a, b) { return order[a.level] - order[b.level]; });
    return out;
  }

  /* ---------------- پشتیبان ---------------- */
  function exportJson() {
    return JSON.stringify(DB, null, 2);
  }
  function importJson(text) {
    var obj = JSON.parse(text);
    if (!obj || !Array.isArray(obj.contracts)) throw new Error('فایل پشتیبان معتبر نیست');
    DB = normalize(obj);
    save(true);
  }
  function reset(keepSettings) {
    var previous = keepSettings ? { settings: DB.settings } : {};
    DB = normalize(previous);
    save(true);
  }

  global.Store = {
    init: init, save: save, get: get,
    isServer: function () { return serverMode; },
    saveState: function () { return saveState; },
    rev: function () { return REV; },
    serverInfo: function () { return serverInfo; },
    lastSyncAt: function () { return lastSyncAt; },
    syncNow: function () {
      return fetch('api/state', { cache: 'no-store' })
        .then(function (r) { return r.json(); })
        .then(function (remote) {
          if (adopt(remote) && global.App && global.App.onRemoteChange) global.App.onRemoteChange();
        });
    },
    serverBackup: serverBackup, dataInfo: dataInfo,
    contractorById: contractorById, contractById: contractById, statementsOf: statementsOf,
    upsertContract: upsertContract, removeContract: removeContract,
    upsertContractor: upsertContractor, removeContractor: removeContractor,
    upsertStatement: upsertStatement, removeStatement: removeStatement,
    upsertInquiry: upsertInquiry, removeInquiry: removeInquiry, inquiryById: inquiryById,
    nextInquiryNo: nextInquiryNo, inquiryTotal: inquiryTotal,
    nextContractNo: nextContractNo, nextStatementNo: nextStatementNo,
    itemsTotal: itemsTotal, addendaAmount: addendaAmount, addendaDays: addendaDays,
    effAmount: effAmount, effEnd: effEnd, effDuration: effDuration,
    rizQty: rizQty, stCalc: stCalc, cumulative: cumulative, stats: stats,
    allAlerts: allAlerts, STATUS: STATUS,
    exportJson: exportJson, importJson: importJson, reset: reset,
    isMemOnly: function () { return memOnly; },
    DEFAULT_SETTINGS: DEFAULT_SETTINGS
  };
})(window);
