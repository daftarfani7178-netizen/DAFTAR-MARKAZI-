/* ============================================================
   stmt-xlsx.js — خروجی اکسل صورت وضعیت با ۶ شیت
   data | ریز متره | خلاصه متره | ریز مالی | خلاصه مالی | روکش
   ============================================================ */
(function (global) {
  'use strict';
  var U = global.U, Store = global.Store;
  var S;

  function faDate(s) { return s ? U.toFa(U.jStr(s)) : ''; }
  var codeMap = {};
  function code(it) { return codeMap[it.id] || String(it.id || '').slice(-6); }

  function build(contract, st) {
    S = XLSX.S;
    var con = Store.contractorById(contract.contractorId) || {};
    var calc = Store.stCalc(contract, st);
    var settings = Store.get().settings || {};
    var items = calc.rows.map(function (row) { return row.item; });
    function input(v) {
      return v == null || v === '' ? '' : U.parseNum(v);
    }
    // Excel ROUND rounds negative ties away from zero. Use the panel's tie direction.
    function roundRial(expr) {
      return 'INT((' + expr + ')+0.5)';
    }
    var riz = st.riz || [];
    items.forEach(function (it, i) { codeMap[it.id] = 'IT-' + (i + 1); });

    /* ================= ۱) data ================= */
    var dataRows = [
      [{ v: 'مشخصات پیمانکار', s: S.SECTION }, null, null],
      [{ v: 'پیمانکار :', s: S.LABEL }, null, { v: con.name || '', s: S.VALUE }],
      [{ v: 'موضوع قرارداد:', s: S.LABEL }, null, { v: contract.subject || '', s: S.VALUE }],
      [{ v: 'شماره قرارداد :', s: S.LABEL }, null, { v: contract.no || '', s: S.VALUE }],
      [null],
      [{ v: 'مشخصات قرارداد', s: S.SECTION }, null, null],
      [{ v: 'عنوان', s: S.LABEL }, null, { v: contract.project || '', s: S.VALUE }],
      [{ v: 'پیمانکار', s: S.LABEL }, null, { v: con.name || '', s: S.VALUE }],
      [{ v: 'شماره', s: S.LABEL }, null, { v: contract.no || '', s: S.VALUE }],
      [{ v: 'تاریخ ابلاغ', s: S.LABEL }, null, { v: faDate(contract.date), s: S.VALUE }],
      [{ v: 'مبلغ پیمان', s: S.LABEL }, null, { v: Store.effAmount(contract), s: S.MONEY }],
      [{ v: 'مدت قرارداد (روز)', s: S.LABEL }, null, { v: Store.effDuration(contract), s: S.VALUE }],
      [null],
      [{ v: 'مشخصات صورت وضعیت', s: S.SECTION }, null, null],
      [{ v: 'نوع (صورت هزینه/صورت وضعیت):', s: S.LABEL }, null, { v: st.type || 'صورت وضعیت', s: S.VALUE }],
      [{ v: 'شماره صورت وضعیت:', s: S.LABEL }, null, { v: st.no, s: S.VALUE }],
      [{ v: 'دوره کارکرد:', s: S.LABEL }, null, { v: 'از ' + faDate(st.periodFrom) + ' الی ' + faDate(st.periodTo), s: S.VALUE }],
      [{ v: 'تاریخ تنظیم', s: S.LABEL }, null, { v: faDate(st.date), s: S.VALUE }],
      [{ v: 'شماره نامه پیمانکار', s: S.LABEL }, null, { v: st.letterNo || '', s: S.VALUE }],
      [null],
      [{ v: 'مبالغ کلیدی این دوره', s: S.SECTION }, null, null],
      [{ v: 'مبلغ ناخالص دوره', s: S.LABEL }, null, { v: calc.grossApproved, s: S.MONEY }],
      [{ v: 'مبلغ صورت وضعیت‌های قبلی', s: S.LABEL }, null, { v: calc.prevGross, s: S.MONEY }],
      [{ v: 'کارکرد تجمعی', s: S.LABEL }, null, { v: calc.cumGross, s: S.MONEY }],
      [{ v: 'باقیمانده قرارداد', s: S.LABEL }, null, { v: Store.effAmount(contract) - calc.cumGross, s: S.MONEY }],
      [{ v: 'مبلغ قابل پرداخت', s: S.LABEL }, null, { v: calc.payable, s: S.MONEY }],
      [null],
      [{ v: 'این شیت به‌صورت خودکار توسط سامانه قرارداد و صورت‌وضعیت پر شده است. برای بازمحاسبه، فایل را در Excel باز کنید.', s: S.NOTE }]
    ];

    var dataSheet = {
      name: 'data',
      cols: [26, 3, 52],
      rows: dataRows,
      merges: ['A1:C1', 'A6:C6', 'A14:C14', 'A21:C21'],
      rowHeights: { 1: 22, 6: 22, 14: 22, 21: 22 },
      gridlines: false
    };

    /* ================= ۲) ریز متره ================= */
    var rzRows = [];
    var rzMerges = [];
    var rizStart = 5;

    function pushRz(cells, mergeAll) {
      rzRows.push(cells);
      var rowNo = rzRows.length;      // 1-based
      if (mergeAll) rzMerges.push('A' + rowNo + ':M' + rowNo);
      return rowNo;
    }

    pushRz([{ v: 'ریز متره کارکرد پیمانکاران جزء', s: S.TITLE }], true);
    pushRz([{
      v: (settings.company && settings.company.name ? settings.company.name + '  |  ' : '') +
        'پروژه: ' + (contract.project || '') + '  |  پیمانکار: ' + (con.name || '') +
        '  |  قرارداد: ' + (contract.no || '') + '  |  صورت وضعیت: ' + U.toFa(st.no), s: S.SUB
    }], true);
    pushRz([{
      v: 'دوره کارکرد: از ' + faDate(st.periodFrom) + ' الی ' + faDate(st.periodTo) +
        '  |  تاریخ تنظیم: ' + faDate(st.date) + '  |  شماره نامه: ' + (st.letterNo || '—'), s: S.SUB
    }], true);
    pushRz([
      { v: 'ردیف', s: S.TH }, { v: 'شرح / POS', s: S.TH }, { v: 'واحد', s: S.TH },
      { v: 'تعداد', s: S.TH }, { v: 'طول / سطح', s: S.TH }, { v: 'عرض / سایز', s: S.TH },
      { v: 'ارتفاع / حجم', s: S.TH }, { v: 'ضریب', s: S.TH }, { v: 'وزن واحد', s: S.TH },
      { v: 'جمع جزء', s: S.TH }, { v: 'جمع کل', s: S.TH }, { v: 'ملاحظات', s: S.TH },
      { v: 'کد آیتم', s: S.TH }
    ]);

    items.forEach(function (it, idx) {
      pushRz([{
        v: 'آیتم ' + U.toFa(idx + 1) + ': ' + it.desc + '    (واحد: ' + (it.unit || '—') +
          '  |  مقدار قراردادی: ' + U.fmtFa(it.qty, 0) + ')', s: S.SECTION
      }], true);

      var rows = riz.filter(function (x) { return x.itemId === it.id; });
      if (!rows.length) rows = [{ id: 'tmp', itemId: it.id, desc: '', unit: it.unit, count: '', len: '', wid: '', hgt: '', coef: '', note: '' }];

      rows.forEach(function (row, i) {
        var rn = rzRows.length + 1;
        rzRows.push([
          { v: i + 1, s: S.TDC },
          { v: row.desc || '', s: S.TD },
          { v: row.unit || it.unit || '', s: S.TDC },
          { v: input(row.count), s: S.INPUT },
          { v: input(row.len), s: S.INPUT },
          { v: input(row.wid), s: S.INPUT },
          { v: input(row.hgt), s: S.INPUT },
          { v: input(row.coef), s: S.INPUT },
          { v: '', s: S.INPUT },
          { f: 'IF(COUNT(D' + rn + ':H' + rn + ')=0,"",PRODUCT(D' + rn + ':H' + rn + '))', s: S.QTY },
          { f: 'IF(J' + rn + '="","",J' + rn + ')', s: S.QTY },
          { v: row.note || '', s: S.TD },
          { v: code(it), s: S.TDCSMALL }
        ]);
      });
    });

    var rizLast = rzRows.length;
    pushRz([
      { v: 'جمع کل', s: S.TOTALLBL }, { v: '', s: S.TOTALLBL }, { v: '', s: S.TOTALLBL },
      { v: '', s: S.TOTALMONEY }, { v: '', s: S.TOTALMONEY }, { v: '', s: S.TOTALMONEY },
      { v: '', s: S.TOTALMONEY }, { v: '', s: S.TOTALMONEY }, { v: '', s: S.TOTALMONEY },
      { f: 'SUM(J' + rizStart + ':J' + rizLast + ')', s: S.TOTALMONEY },
      { f: 'SUM(K' + rizStart + ':K' + rizLast + ')', s: S.TOTALMONEY },
      { v: '', s: S.TOTALLBL }, { v: '', s: S.TOTALLBL }
    ]);
    pushRz([null]);
    pushRz([{ v: 'دفتر فنی پیمانکار: ......................   امضاء: ......................' +
      '        سرپرست کارگاه پیمانکار: ......................   امضاء: ......................', s: S.SIGN }], true);
    pushRz([{ v: 'کارشناس اجرا کارفرما: ......................   امضاء: ......................' +
      '        سرپرست دفتر فنی کارفرما: ......................   امضاء: ......................', s: S.SIGN }], true);

    var rizSheet = {
      name: 'ریز متره',
      cols: [6, 46, 10, 9, 10, 10, 10, 9, 10, 13, 13, 26, 10],
      rows: rzRows,
      merges: rzMerges,
      freeze: 'A5',
      landscape: true,
      rowHeights: { 1: 26, 2: 20, 3: 18, 4: 34 },
      footer: 'ریز متره — صورت وضعیت ' + U.toFa(st.no)
    };

    /* ================= ۳) خلاصه متره ================= */
    var khRows = [];
    khRows.push([{ v: 'خلاصه متره', s: S.TITLE }]);
    khRows.push([{ v: 'پیمانکار: ' + (con.name || '') + '   |   قرارداد: ' + (contract.no || '') +
      '   |   صورت وضعیت شماره ' + U.toFa(st.no) + '   |   دوره: ' + faDate(st.periodFrom) + ' تا ' + faDate(st.periodTo), s: S.SUB }]);
    khRows.push([null]);
    khRows.push([
      { v: 'ردیف', s: S.TH }, { v: 'شرح آیتم', s: S.TH }, { v: 'واحد', s: S.TH },
      { v: 'مقدار دوره', s: S.TH }, { v: 'مقدار تجمعی', s: S.TH }, { v: 'مقدار قراردادی', s: S.TH },
      { v: 'مانده', s: S.TH }, { v: 'پیشرفت', s: S.TH }, { v: 'کد آیتم', s: S.TH }
    ]);

    calc.rows.forEach(function (row, i) {
      var n = 5 + i;
      khRows.push([
        { v: i + 1, s: S.TDC },
        { v: row.item.desc, s: S.TD },
        { v: row.item.unit || '', s: S.TDC },
        { f: "ROUND(SUMIF('ریز متره'!$M$5:$M$" + rizLast + ",I" + n + ",'ریز متره'!$K$5:$K$" + rizLast + "),3)", s: S.QTY },
        { f: 'D' + n + '+' + row.prevQty, s: S.QTY },
        { v: row.contractQty, s: S.QTY },
        { f: 'F' + n + '-E' + n, s: S.QTY },
        { f: 'IF(F' + n + '=0,0,E' + n + '/F' + n + ')', s: S.PCT },
        { v: code(row.item), s: S.TDCSMALL }
      ]);
    });
    var khEnd = 4 + calc.rows.length;
    khRows.push([
      { v: 'جمع', s: S.TOTALLBL }, { v: '', s: S.TOTALLBL }, { v: '', s: S.TOTALLBL },
      { f: 'SUM(D5:D' + khEnd + ')', s: S.TOTALMONEY },
      { v: '', s: S.TOTALMONEY }, { v: '', s: S.TOTALMONEY },
      { v: '', s: S.TOTALMONEY }, { v: '', s: S.TOTALMONEY }, { v: '', s: S.TOTALMONEY }
    ]);

    var kholaseSheet = {
      name: 'خلاصه متره',
      cols: [6, 50, 10, 15, 15, 15, 15, 10, 10],
      rows: khRows,
      merges: ['A1:I1', 'A2:I2'],
      freeze: 'A5',
      landscape: true,
      rowHeights: { 1: 26, 2: 20, 4: 34 },
      footer: 'خلاصه متره — صورت وضعیت ' + U.toFa(st.no)
    };

    /* ================= ۴) ریز مالی ================= */
    var mlRows = [];
    mlRows.push([{ v: 'برگه مالی کارکرد پیمانکاران جزء (ریز مالی)', s: S.TITLE }]);
    mlRows.push([{ v: 'پیمانکار: ' + (con.name || '') + '   |   قرارداد: ' + (contract.no || '') +
      '   |   صورت وضعیت شماره ' + U.toFa(st.no) + '   |   تاریخ تنظیم: ' + faDate(st.date), s: S.SUB }]);
    mlRows.push([null]);
    mlRows.push([
      { v: 'ردیف', s: S.TH }, { v: 'شرح', s: S.TH }, { v: 'واحد', s: S.TH },
      { v: 'قبلی تأییدشده (مقدار)', s: S.TH }, { v: 'فعلی ادعایی (مقدار)', s: S.TH },
      { v: 'فعلی تأییدشده (مقدار)', s: S.TH }, { v: 'تجمعی ادعایی', s: S.TH },
      { v: 'تجمعی تأییدشده', s: S.TH }, { v: 'قیمت واحد', s: S.TH },
      { v: 'مبلغ دوره (ریال)', s: S.TH }, { v: 'مبلغ تجمعی (ریال)', s: S.TH },
      { v: 'ملاحظات', s: S.TH }
    ]);

    calc.rows.forEach(function (row, i) {
      var n = 5 + i;
      var ov = (st.overrides || {})[row.item.id];
      var manual = ov && ov.approved != null && ov.approved !== '';
      mlRows.push([
        { v: i + 1, s: S.TDC },
        { v: row.item.desc, s: S.TD },
        { v: row.item.unit || '', s: S.TDC },
        { v: row.prevQty, s: S.QTY },
        { f: "'خلاصه متره'!D" + n, s: S.QTY },
        manual ? { v: row.price ? row.approved / row.price : '', s: S.QTY } : { f: 'E' + n, s: S.QTY },
        { f: 'D' + n + '+E' + n, s: S.QTY },
        { f: 'D' + n + '+F' + n, s: S.QTY },
        { v: row.price, s: S.MONEY },
        manual ? { v: row.approved, s: S.MONEY } : { f: roundRial('F' + n + '*I' + n), s: S.MONEY },
        { f: 'J' + n + '+' + row.prevApproved, s: S.MONEY },
        { v: manual ? 'اصلاح دستی' : '', s: S.SMALL }
      ]);
    });
    var mlEnd = 4 + calc.rows.length;
    mlRows.push([
      { v: 'جمع کل', s: S.TOTALLBL }, { v: '', s: S.TOTALLBL }, { v: '', s: S.TOTALLBL },
      { v: '', s: S.TOTALMONEY }, { v: '', s: S.TOTALMONEY }, { v: '', s: S.TOTALMONEY },
      { v: '', s: S.TOTALMONEY }, { v: '', s: S.TOTALMONEY }, { v: '', s: S.TOTALMONEY },
      { f: 'SUM(J5:J' + mlEnd + ')', s: S.TOTALMONEY },
      { f: 'SUM(K5:K' + mlEnd + ')', s: S.TOTALMONEY },
      { v: '', s: S.TOTALLBL }
    ]);

    var maliSheet = {
      name: 'ریز مالی',
      cols: [6, 50, 10, 15, 15, 15, 15, 15, 16, 18, 18, 20],
      rows: mlRows,
      merges: ['A1:L1', 'A2:L2'],
      freeze: 'A5',
      landscape: true,
      rowHeights: { 1: 26, 2: 20, 4: 40 },
      footer: 'ریز مالی — صورت وضعیت ' + U.toFa(st.no)
    };

    /* ================= ۵) خلاصه مالی ================= */
    var sumJ = "SUM('ریز مالی'!J5:J" + mlEnd + ")";
    var sumK = "SUM('ریز مالی'!K5:K" + mlEnd + ")";
    var recRate = calc.recoveryPct ?? U.parseNum(contract.pay.advanceRecoveryPct);
    var advance = calc.recoveryLimit ?? Math.max(0, U.parseNum(contract.pay.advance));

    var kmRows = [
      [{ v: 'خلاصه مالی صورت وضعیت', s: S.TITLE }],
      [{ v: (con.name || '') + '   |   قرارداد ' + (contract.no || '') + '   |   صورت وضعیت ' + U.toFa(st.no), s: S.SUB }],
      [null],
      [{ v: 'شرح', s: S.TH }, { v: '', s: S.TH }, { v: '', s: S.TH }, { v: 'درصد', s: S.TH }, { v: 'مبلغ (ریال)', s: S.TH }],
      [{ v: 'مبلغ ناخالص صورت وضعیت (دوره)', s: S.LABEL }, null, null, { v: '', s: S.TDC }, { f: sumJ, s: S.MONEY }],
      [{ v: 'مبلغ صورت وضعیت‌های قبلی', s: S.LABEL }, null, null, { v: '', s: S.TDC }, { v: calc.prevGross, s: S.MONEY }],
      [{ v: 'کارکرد تجمعی تا این دوره', s: S.LABEL }, null, null, { v: '', s: S.TDC }, { f: sumK, s: S.MONEY }],
      [{ v: 'کسر حسن انجام کار', s: S.LABEL }, null, null, { v: calc.retentionPct, s: S.TDC }, { f: roundRial('E5*D8/100'), s: S.MONEY }],
      [{ v: 'استهلاک پیش‌پرداخت', s: S.LABEL }, null, null, { v: recRate, s: S.TDC }, { f: 'MIN(MAX(0,' + roundRial('E5*D9/100') + '),' + advance + ')', s: S.MONEY }],
      [{ v: 'جرایم', s: S.LABEL }, null, null, { v: '', s: S.TDC }, { v: calc.penalties, s: S.MONEY }],
      [{ v: 'سایر کسور', s: S.LABEL }, null, null, { v: '', s: S.TDC }, { v: calc.other, s: S.MONEY }],
      [{ v: 'خالص قابل پرداخت', s: S.TOTALLBL }, null, null, { v: '', s: S.TOTALMONEY }, { f: 'E5-E8-E9-E10-E11', s: S.TOTALMONEY }],
      [{ v: 'مالیات بر ارزش افزوده', s: S.LABEL }, null, null, { v: calc.vatPct, s: S.TDC }, { f: roundRial('E12*D13/100'), s: S.MONEY }],
      [{ v: 'مبلغ قابل پرداخت', s: S.TOTALLBL }, null, null, { v: '', s: S.TOTALMONEY }, { f: 'E12+E13', s: S.TOTALMONEY }],
      [null],
      [{ v: 'مبلغ قابل پرداخت به حروف:', s: S.LABEL }, null, null, { v: U.moneyToWords(calc.payable, 'ریال'), s: S.VALUE }, null],
      [null],
      [{ v: 'توضیحات:', s: S.LABEL }, null, null, { v: st.notes || '', s: S.VALUE }, null],
      [null],
      [{ v: 'دفتر فنی پیمانکار: ..............................        امضاء: ..............................', s: S.SIGN }],
      [{ v: 'سرپرست کارگاه پیمانکار: ..............................        امضاء: ..............................', s: S.SIGN }],
      [{ v: 'کارشناس اجرا کارفرما: ..............................        امضاء: ..............................', s: S.SIGN }],
      [{ v: 'سرپرست دفتر فنی کارفرما: ..............................        امضاء: ..............................', s: S.SIGN }]
    ];

    var kholaseMaliSheet = {
      name: 'خلاصه مالی',
      cols: [40, 2, 2, 10, 26],
      rows: kmRows,
      merges: ['A1:E1', 'A2:E2', 'A4:C4', 'A5:C5', 'A6:C6', 'A7:C7', 'A8:C8', 'A9:C9', 'A10:C10',
        'A11:C11', 'A12:C12', 'A13:C13', 'A14:C14', 'A16:C16', 'A18:C18',
        'A20:E20', 'A21:E21', 'A22:E22', 'A23:E23', 'D16:E16', 'D18:E18'],
      rowHeights: { 1: 26, 2: 20, 4: 24, 12: 24, 14: 26 },
      footer: 'خلاصه مالی — صورت وضعیت ' + U.toFa(st.no)
    };

    /* ================= ۶) روکش ================= */
    var cvRows = [
      [{ v: 'درخواست پرداخت صورت وضعیت پیمانکاران جزء', s: S.TITLE }],
      [{ v: (settings.company && settings.company.name ? settings.company.name : '') + '  —  پروژه ' + (contract.project || ''), s: S.SUB }],
      [null],
      [{ v: '۱- عنوان پروژه', s: S.LABEL }, null, null, { v: contract.project || '', s: S.VALUE }],
      [{ v: '۲- پیمانکار', s: S.LABEL }, null, null, { v: con.name || '', s: S.VALUE }],
      [{ v: '۳- شماره قرارداد', s: S.LABEL }, null, null, { v: contract.no || '', s: S.VALUE }],
      [{ v: '۴- تاریخ عقد قرارداد', s: S.LABEL }, null, null, { v: faDate(contract.date), s: S.VALUE }],
      [{ v: '۵- مبلغ کل قرارداد (ریال)', s: S.LABEL }, null, null, { v: Store.effAmount(contract), s: S.MONEY }],
      [{ v: '۶- تاریخ تنظیم صورت وضعیت', s: S.LABEL }, null, null, { v: faDate(st.date), s: S.VALUE }],
      [{ v: '۷- شماره این صورت وضعیت', s: S.LABEL }, null, null, { v: st.no, s: S.VALUE }],
      [{ v: '۸- شماره نامه پیمانکار', s: S.LABEL }, null, null, { v: st.letterNo || '', s: S.VALUE }],
      [{ v: 'دوره کارکرد', s: S.LABEL }, null, null, { v: 'از ' + faDate(st.periodFrom) + ' الی ' + faDate(st.periodTo), s: S.VALUE }],
      [{ v: '۹- کارکرد تجمعی بر اساس این صورت وضعیت', s: S.LABEL }, null, null, { f: "'خلاصه مالی'!E7", s: S.MONEY }],
      [{ v: '۱۰- کارکرد بر اساس صورت وضعیت قبلی', s: S.LABEL }, null, null, { f: "'خلاصه مالی'!E6", s: S.MONEY }],
      [{ v: '۱۱- مبلغ ناخالص قابل پرداخت (تفاضل دو ردیف بالا)', s: S.TOTALLBL }, null, null, { f: "'خلاصه مالی'!E5", s: S.TOTALMONEY }],
      [{ v: '۱۲- کسورات', s: S.SECTION }, null, null, { v: '', s: S.SECTION }],
      [{ v: '۱۳- کسر حسن انجام کار', s: S.LABEL }, null, null, { f: "'خلاصه مالی'!E8", s: S.MONEY }],
      [{ v: '۱۴- استهلاک پیش‌پرداخت', s: S.LABEL }, null, null, { f: "'خلاصه مالی'!E9", s: S.MONEY }],
      [{ v: '۱۵- جرایم و سایر کسور', s: S.LABEL }, null, null, { f: "'خلاصه مالی'!E10+'خلاصه مالی'!E11", s: S.MONEY }],
      [{ v: '۱۶- قابل پرداخت پس از کسورات', s: S.LABEL }, null, null, { f: "'خلاصه مالی'!E12", s: S.MONEY }],
      [{ v: '۱۷- مالیات بر ارزش افزوده', s: S.LABEL }, null, null, { f: "'خلاصه مالی'!E13", s: S.MONEY }],
      [{ v: '۱۸- مجموع قابل پرداخت', s: S.TOTALLBL }, null, null, { f: "'خلاصه مالی'!E14", s: S.TOTALMONEY }],
      [null],
      [{ v: 'مبلغ قابل پرداخت به حروف:', s: S.LABEL }, null, null, { v: U.moneyToWords(calc.payable, 'ریال'), s: S.VALUE }],
      [null],
      [{ v: '۱۹- توضیحات', s: S.LABEL }, null, null, { v: st.notes || '', s: S.VALUE }],
      [null],
      [{ v: 'پیمانکار: ......................', s: S.SIGN }, { v: '', s: S.SIGN },
        { v: 'کارشناس اجرایی: ......................', s: S.SIGN }, { v: 'مدیر پروژه: ......................', s: S.SIGN }],
      [{ v: 'امضاء', s: S.SMALL }, { v: '', s: S.SMALL }, { v: 'امضاء', s: S.SMALL }, { v: 'امضاء', s: S.SMALL }]
    ];

    var coverSheet = {
      name: 'روکش',
      cols: [46, 4, 4, 40],
      rows: cvRows,
      merges: ['A1:D1', 'A2:D2', 'A4:C4', 'A5:C5', 'A6:C6', 'A7:C7', 'A8:C8', 'A9:C9', 'A10:C10',
        'A11:C11', 'A12:C12', 'A13:C13', 'A14:C14', 'A15:C15', 'A16:D16', 'A17:C17', 'A18:C18',
        'A19:C19', 'A20:C20', 'A21:C21', 'A22:C22', 'A24:C24', 'A26:C26'],
      rowHeights: { 1: 30, 2: 22, 16: 22, 22: 26 },
      footer: 'روکش صورت وضعیت ' + U.toFa(st.no)
    };

    return XLSX.build({
      title: 'صورت وضعیت ' + st.no + ' — ' + (con.name || ''),
      creator: (settings.company && settings.company.name) || 'دفتر فنی',
      sheets: [dataSheet, rizSheet, kholaseSheet, maliSheet, kholaseMaliSheet, coverSheet]
    });
  }

  global.StmtXlsx = { build: build };
})(window);
