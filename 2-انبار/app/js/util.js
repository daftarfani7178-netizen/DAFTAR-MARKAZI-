/* ============================================================
   util.js — ابزارهای پایه: تاریخ شمسی، اعداد فارسی، پول، حروف
   ============================================================ */
(function (global) {
  'use strict';

  var U = {};

  /* ---------- ارقام ---------- */
  var FA = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  U.toFa = function (s) {
    return String(s == null ? '' : s).replace(/[0-9]/g, function (d) { return FA[+d]; });
  };
  U.toEn = function (s) {
    return String(s == null ? '' : s)
      .replace(/[۰-۹]/g, function (d) { return String(d.charCodeAt(0) - 1776); })
      .replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 1632); });
  };

  /* ---------- اعداد ---------- */
  U.parseNum = function (v) {
    if (v === null || v === undefined || v === '') return 0;
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    var s = U.toEn(String(v))
      .replace(/\u066B/g, '.').replace(/\u2212/g, '-')
      .replace(/[,\u066C\u060C\s\u00A0]/g, '')
      .replace(/[^\d.\-+]/g, '');
    var n = parseFloat(s);
    return isFinite(n) ? n : 0;
  };

  U.round = function (n, d) {
    var m = Math.pow(10, d || 0);
    return Math.round((n + Number.EPSILON) * m) / m;
  };

  U.fmtNum = function (n, d) {
    if (n === null || n === undefined || n === '' || !isFinite(n)) n = 0;
    var dec = d === undefined ? 0 : d;
    var s = Number(n).toFixed(dec);
    var parts = s.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.join('.');
  };

  U.fmtMoney = function (n) { return U.fmtNum(n, 0); };

  // قالب‌بندی فارسی: ارقام فارسی + جداکننده هزارگان «٬»
  U.fmtFa = function (n, d) {
    return U.toFa(U.fmtNum(n, d)).replace(/,/g, '\u066C');
  };

  /* مبلغ با حروف */
  var YK = ['', 'یک', 'دو', 'سه', 'چهار', 'پنج', 'شش', 'هفت', 'هشت', 'نه'];
  var DH = ['ده', 'یازده', 'دوازده', 'سیزده', 'چهارده', 'پانزده', 'شانزده', 'هفده', 'هجده', 'نوزده'];
  var DAH = ['', '', 'بیست', 'سی', 'چهل', 'پنجاه', 'شصت', 'هفتاد', 'هشتاد', 'نود'];
  var SD = ['', 'صد', 'دویست', 'سیصد', 'چهارصد', 'پانصد', 'ششصد', 'هفتصد', 'هشتصد', 'نهصد'];
  var GRP = ['', ' هزار', ' میلیون', ' میلیارد', ' هزار میلیارد', ' میلیون میلیارد', ' هزار میلیون میلیارد'];

  function threeDigitsToWords(n) {
    var out = [];
    var h = Math.floor(n / 100), r = n % 100;
    if (h) out.push(SD[h]);
    if (r >= 10 && r < 20) out.push(DH[r - 10]);
    else {
      var d = Math.floor(r / 10), y = r % 10;
      if (d) out.push(DAH[d]);
      if (y) out.push(YK[y]);
    }
    return out.join(' و ');
  }

  function belowMillion(n) {
    var th = Math.floor(n / 1000), rest = n % 1000, out = [];
    if (th) out.push(threeDigitsToWords(th) + ' هزار');
    if (rest) out.push(threeDigitsToWords(rest));
    return out.join(' و ');
  }

  U.numToWords = function (num) {
    num = Math.floor(Math.abs(U.parseNum(num)));
    if (num === 0) return 'صفر';
    var g = [];
    while (num > 0) { g.push(num % 1000); num = Math.floor(num / 1000); }
    var parts = [];
    if (g.length >= 5) {
      // خوانش طبیعی فارسی: 4,337 میلیارد (به‌جای «چهار هزار میلیارد و سیصد و سی و هفت میلیارد»)
      var hi = g[4] + (g[5] ? g[5] * 1000 : 0);
      if (g[3]) hi = hi * 1000 + g[3];
      if (hi) parts.push(belowMillion(hi) + ' میلیارد');
      if (g[2]) parts.push(threeDigitsToWords(g[2]) + ' میلیون');
      if (g[1]) parts.push(threeDigitsToWords(g[1]) + ' هزار');
      if (g[0]) parts.push(threeDigitsToWords(g[0]));
    } else {
      for (var i = g.length - 1; i >= 0; i--) {
        if (g[i]) parts.push(threeDigitsToWords(g[i]) + (GRP[i] || ''));
      }
    }
    return parts.join(' و ');
  };

  U.moneyToWords = function (n, unit) {
    unit = unit || 'ریال';
    var v = Math.round(U.parseNum(n));
    if (!v) return 'صفر ' + unit;
    return U.numToWords(v) + ' ' + unit;
  };

  /* ---------- تاریخ شمسی (الگوریتم jalaali) ---------- */
  function div(a, b) { return ~~(a / b); }
  function mod(a, b) { return a - ~~(a / b) * b; }

  var BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];

  function jalCal(jy, withoutLeap) {
    var bl = BREAKS.length, gy = jy + 621, leapJ = -14, jp = BREAKS[0], jm, jump = 0, leap = 0, n, i;
    for (i = 1; i < bl; i += 1) {
      jm = BREAKS[i];
      jump = jm - jp;
      if (jy < jm) break;
      leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
      jp = jm;
    }
    n = jy - jp;
    leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
    if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
    var leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
    var march = 20 + leapJ - leapG;
    if (!withoutLeap) {
      if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
      leap = mod(mod(n + 1, 33) - 1, 4);
      if (leap === -1) leap = 4;
    }
    return { leap: leap, gy: gy, march: march };
  }

  function g2d(gy, gm, gd) {
    var d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) +
      div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
    d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
    return d;
  }

  function d2g(jdn) {
    var j, i, gd, gm, gy;
    j = 4 * jdn + 139361631;
    j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
    i = div(mod(j, 1461), 4) * 5 + 308;
    gd = div(mod(i, 153), 5) + 1;
    gm = mod(div(i, 153), 12) + 1;
    gy = div(j, 1461) - 100100 + div(8 - gm, 6);
    return { gy: gy, gm: gm, gd: gd };
  }

  function j2d(jy, jm, jd) {
    var r = jalCal(jy, true);
    return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
  }

  function d2j(jdn) {
    var gy = d2g(jdn).gy, jy = gy - 621, r = jalCal(jy, false),
      jdn1f = g2d(gy, 3, r.march), jd, jm, k;
    k = jdn - jdn1f;
    if (k >= 0) {
      if (k <= 185) { jm = 1 + div(k, 31); jd = mod(k, 31) + 1; return { jy: jy, jm: jm, jd: jd }; }
      k -= 186;
    } else {
      jy -= 1; k += 179;
      if (r.leap === 1) k += 1;
    }
    jm = 7 + div(k, 30);
    jd = mod(k, 30) + 1;
    return { jy: jy, jm: jm, jd: jd };
  }

  U.J = {
    isLeap: function (jy) { return jalCal(jy, false).leap === 0; },
    monthLen: function (jy, jm) {
      if (jm <= 6) return 31;
      if (jm <= 11) return 30;
      return jalCal(jy, false).leap === 0 ? 30 : 29;
    },
    toJDN: function (jy, jm, jd) { return j2d(jy, jm, jd); },
    fromJDN: function (jdn) { return d2j(jdn); },
    fromDate: function (d) {
      return d2j(g2d(d.getFullYear(), d.getMonth() + 1, d.getDate()));
    },
    toDate: function (jy, jm, jd) {
      var g = d2g(j2d(jy, jm, jd));
      return new Date(g.gy, g.gm - 1, g.gd, 12, 0, 0);
    }
  };

  U.J.MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];

  U.todayJ = function () { return U.J.fromDate(new Date()); };

  U.jParse = function (s) {
    if (!s) return null;
    if (typeof s === 'object' && s.jy) return { jy: +s.jy, jm: +s.jm, jd: +s.jd };
    var t = U.toEn(String(s)).replace(/[^\d]/g, '-').split('-').filter(function (x) { return x !== ''; });
    if (t.length < 3) {
      // شاید 8 رقمی پیوسته
      var d8 = U.toEn(String(s)).replace(/\D/g, '');
      if (d8.length === 8) t = [d8.slice(0, 4), d8.slice(4, 6), d8.slice(6, 8)];
      else return null;
    }
    var jy = +t[0], jm = +t[1], jd = +t[2];
    if (jy < 100) jy += 1400;
    if (!jy || !jm || !jd || jm > 12 || jd > 31) return null;
    return { jy: jy, jm: jm, jd: jd };
  };

  U.jStr = function (o) {
    if (!o) return '';
    if (typeof o === 'string') { var p = U.jParse(o); return p ? U.jStr(p) : o; }
    return o.jy + '/' + String(o.jm).padStart(2, '0') + '/' + String(o.jd).padStart(2, '0');
  };

  U.jLong = function (s) {
    var p = U.jParse(s);
    if (!p) return s || '';
    return p.jd + ' ' + U.J.MONTHS[p.jm - 1] + ' ' + p.jy;
  };

  U.jJDN = function (s) {
    var p = U.jParse(s);
    if (!p) return null;
    return j2d(p.jy, p.jm, p.jd);
  };

  U.jDiff = function (a, b) {
    var x = U.jJDN(a), y = U.jJDN(b);
    if (x === null || y === null) return null;
    return y - x;
  };

  U.jAddDays = function (s, days) {
    var p = U.jParse(s);
    if (!p) return '';
    var r = d2j(j2d(p.jy, p.jm, p.jd) + Math.round(days || 0));
    return U.jStr(r);
  };

  U.jAddMonths = function (s, months) {
    var p = U.jParse(s);
    if (!p) return '';
    var jm = p.jm - 1 + Math.round(months || 0);
    var jy = p.jy + Math.floor(jm / 12);
    jm = ((jm % 12) + 12) % 12 + 1;
    var jd = Math.min(p.jd, U.J.monthLen(jy, jm));
    return U.jStr({ jy: jy, jm: jm, jd: jd });
  };

  U.daysBetween = function (fromStr, toStr) {
    var a = U.jJDN(fromStr), b = U.jJDN(toStr);
    if (a === null || b === null) return 0;
    return b - a;
  };

  /* ---------- عمومی ---------- */
  U.uid = function (p) {
    return (p || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  };

  U.esc = function (s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };

  U.clone = function (o) { return o == null ? o : JSON.parse(JSON.stringify(o)); };

  U.norm = function (s) {
    return String(s == null ? '' : s)
      .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک')
      .replace(/[\u064B-\u065F\u0670]/g, '')
      .replace(/\s+/g, ' ')
      .trim().toLowerCase();
  };

  /* ---------- تشخیص خودکار دیسیپلین ---------- */
  var DISC_RULES = [
    ['برق', ['سیم', 'کابل', 'کلید', 'پریز', 'تابلو', 'لامپ', 'چراغ', 'ترانس', 'ارت',
      'لوله برق', 'کنتور', 'فیوز', 'سرکابل', 'کابلشو', 'جعبه برق', 'شاسی', 'مهتابی']],
    ['مکانیک', ['لوله', 'اتصالات', 'شیر', 'پمپ', 'کولر', 'فن', 'رادیاتور', 'گاز',
      'فاضلاب', 'والو', 'فلنج', 'زنبوری', 'سه راه', 'چهار راه', 'تبدیل', 'بوشن',
      'مهره ماسوره', 'پکیج', 'چیلر', 'داکت', 'منبع', 'مبدل', 'ترموستات']],
    ['معماری', ['سرامیک', 'کاشی', 'سنگ', 'گچ', 'رنگ', 'پنجره', 'شیشه', 'آلومینیوم',
      'یونولیت', 'عایق', 'چوب', 'ام دی اف', 'دستگیره', 'قفل', 'پارکت', 'کاغذ دیواری',
      'سقف کاذب', 'تیغه', 'در', 'اسکوپ', 'قرنیز', 'کامپوزیت']],
    ['سازه', ['میلگرد', 'مش', 'آهن', 'تیرآهن', 'ورق', 'نبشی', 'ناودانی', 'پروفیل',
      'بتن', 'سیمان', 'شن', 'ماسه', 'خاک', 'آجر', 'بلوک', 'تیرچه', 'قالب', 'جوش',
      'الکترود', 'پیچ', 'مهره', 'استرند', 'آرماتور', 'خرپا', 'بولت', 'میخ', 'ساچمه',
      'ستون', 'تیر', 'دال', 'فونداسیون']]
  ];

  U.detectCategory = function (text) {
    var s = U.norm(text);
    var rules = [
      ['میلگرد،مش', ['میلگرد', 'مش', 'آرماتور', 'تیرچه', 'استرند', 'خرپا']],
      ['آهن', ['آهن', 'تیرآهن', 'نبشی', 'ناودانی', 'ورق', 'پروفیل', 'بولت', 'پیچ', 'مهره', 'ساچمه', 'میخ']],
      ['بتن', ['بتن', 'سیمان', 'شن', 'ماسه', 'خاک', 'آجر', 'بلوک', 'گچ', 'پوکه']],
      ['لوله و اتصالات', ['لوله', 'اتصالات', 'شیر', 'پمپ', 'فلنج', 'بوشن', 'تبدیل', 'زنبوری', 'ماسوره']],
      ['برق', ['سیم', 'کابل', 'کلید', 'پریز', 'تابلو', 'لامپ', 'چراغ', 'ترانس', 'فیوز', 'کنتور']],
      ['مصالح بنایی', ['کاشی', 'سرامیک', 'سنگ', 'رنگ', 'عایق', 'شیشه', 'قیر', 'یونولیت', 'پارکت']]
    ];
    for (var i = 0; i < rules.length; i++) {
      for (var j = 0; j < rules[i][1].length; j++) {
        if (s.indexOf(U.norm(rules[i][1][j])) >= 0) return rules[i][0];
      }
    }
    return 'سایر';
  };

  U.detectDiscipline = function (text, list) {
    var s = U.norm(text);
    if (!s) return 'سازه';
    for (var i = 0; i < DISC_RULES.length; i++) {
      var rule = DISC_RULES[i];
      for (var j = 0; j < rule[1].length; j++) {
        if (s.indexOf(U.norm(rule[1][j])) >= 0) {
          if (!list || list.indexOf(rule[0]) >= 0) return rule[0];
        }
      }
    }
    return 'سازه';
  };

  U.debounce = function (fn, ms) {
    var t;
    return function () {
      var a = arguments, self = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(self, a); }, ms || 250);
    };
  };

  U.bytesToBlob = function (u8, mime) {
    return new Blob([u8], { type: mime || 'application/octet-stream' });
  };

  U.download = function (u8, filename, mime) {
    var blob = U.bytesToBlob(u8, mime);
    if (global.navigator && global.navigator.msSaveOrOpenBlob) {
      global.navigator.msSaveOrOpenBlob(blob, filename); return;
    }
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 1500);
  };

  U.safeFile = function (s) {
    return String(s || '').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 80);
  };

  U.guidShort = function () { return Math.random().toString(36).slice(2, 8); };

  global.U = U;
})(window);
