/* ============================================================
   ui-common.js — ابزارهای رابط کاربری مشترک
   ============================================================ */
(function (global) {
  'use strict';
  var U = global.U;

  function q(sel, root) { return (root || document).querySelector(sel); }
  function qa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function el(html) {
    var d = document.createElement('div');
    d.innerHTML = String(html).trim();
    return d.firstElementChild;
  }

  /* ---------- توست ---------- */
  function toast(msg, type, ms) {
    var host = q('#toast-host');
    var t = el('<div class="toast ' + (type || '') + '">' + U.esc(msg) + '</div>');
    host.appendChild(t);
    setTimeout(function () {
      t.style.opacity = '0';
      t.style.transform = 'translateY(8px)';
      t.style.transition = '.2s';
      setTimeout(function () { t.remove(); }, 220);
    }, ms || 3200);
  }

  /* ---------- مودال ---------- */
  var modalStack = [];
  function modal(opts) {
    opts = opts || {};
    var overlay = el('<div class="modal-overlay"></div>');
    var cls = opts.size === 'wide' ? ' wide' : (opts.size === 'xwide' ? ' xwide' : '');
    var box = el('<div class="modal' + cls + '"></div>');
    box.innerHTML =
      '<div class="modal-h"><h3>' + U.esc(opts.title || '') + '</h3>' +
      '<button class="close-x" aria-label="بستن">×</button></div>' +
      '<div class="modal-b">' + (opts.body || '') + '</div>' +
      (opts.footer === null ? '' : '<div class="modal-f">' + (opts.footer || '') + '</div>');
    overlay.appendChild(box);
    q('#modal-host').appendChild(overlay);

    function close() {
      overlay.remove();
      modalStack = modalStack.filter(function (m) { return m !== api; });
      if (opts.onClose) opts.onClose();
    }
    var api = { root: box, overlay: overlay, close: close, body: q('.modal-b', box) };

    q('.close-x', box).addEventListener('click', close);
    overlay.addEventListener('mousedown', function (e) {
      if (e.target === overlay && opts.dismissable !== false) close();
    });
    modalStack.push(api);
    if (opts.onOpen) setTimeout(function () { opts.onOpen(api); }, 0);
    return api;
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && modalStack.length) {
      var m = modalStack[modalStack.length - 1];
      if (m.overlay.getAttribute('data-locked') !== '1') m.close();
    }
  });

  function confirmDialog(msg, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var m = modal({
        title: opts.title || 'تأیید عملیات',
        size: '',
        body: '<p style="font-size:13.5px;line-height:1.9;margin:0">' + msg + '</p>',
        footer: '<button class="btn ' + (opts.danger ? 'btn-danger' : 'btn-primary') + '" data-act="yes">' +
          (opts.yes || 'تأیید') + '</button><button class="btn btn-ghost" data-act="no">انصراف</button>'
      });
      m.root.addEventListener('click', function (e) {
        var b = e.target.closest('[data-act]');
        if (!b) return;
        m.close();
        resolve(b.getAttribute('data-act') === 'yes');
      });
    });
  }

  function promptDialog(title, label, value) {
    return new Promise(function (resolve) {
      var m = modal({
        title: title,
        body: '<div class="field"><label>' + U.esc(label) + '</label>' +
          '<textarea class="textarea" id="pd-val">' + U.esc(value || '') + '</textarea></div>',
        footer: '<button class="btn btn-primary" data-act="ok">ثبت</button>' +
          '<button class="btn btn-ghost" data-act="no">انصراف</button>'
      });
      m.root.addEventListener('click', function (e) {
        var b = e.target.closest('[data-act]');
        if (!b) return;
        var v = q('#pd-val', m.root).value;
        m.close();
        resolve(b.getAttribute('data-act') === 'ok' ? v : null);
      });
    });
  }

  /* ---------- فرم ---------- */
  function getPath(obj, path) {
    return path.split('.').reduce(function (o, k) {
      return (o === null || o === undefined) ? undefined : o[k];
    }, obj);
  }
  function setPath(obj, path, val) {
    var parts = path.split('.'), o = obj;
    for (var i = 0; i < parts.length - 1; i++) {
      if (o[parts[i]] === undefined || o[parts[i]] === null || typeof o[parts[i]] !== 'object') o[parts[i]] = {};
      o = o[parts[i]];
    }
    o[parts[parts.length - 1]] = val;
    return obj;
  }

  function bindForm(root, obj) {
    qa('[data-field]', root).forEach(function (inp) {
      var path = inp.getAttribute('data-field');
      var v = getPath(obj, path);
      var type = inp.getAttribute('data-type');
      if (inp.type === 'checkbox') {
        inp.checked = !!v;
      } else if (v === undefined || v === null) {
        inp.value = '';
      } else if (type === 'money') {
        inp.value = U.parseNum(v) ? U.fmtNum(U.parseNum(v)) : '';
      } else {
        inp.value = v;
      }
    });
    qa('[data-list]', root).forEach(function (inp) {
      // select با گزینه‌های پویا
    });
  }

  function readForm(root) {
    var out = {};
    qa('[data-field]', root).forEach(function (inp) {
      var path = inp.getAttribute('data-field');
      var type = inp.getAttribute('data-type');
      var val;
      if (inp.type === 'checkbox') val = inp.checked;
      else if (type === 'num' || type === 'money') val = U.parseNum(inp.value);
      else if (type === 'int') val = Math.round(U.parseNum(inp.value));
      else val = inp.value.trim();
      setPath(out, path, val);
    });
    return out;
  }

  // فرمت‌دهی زنده‌ی مبالغ
  function attachMoneyFormat(root) {
    qa('input[data-type="money"]', root).forEach(function (inp) {
      if (inp.__money) return;
      inp.__money = true;
      inp.addEventListener('blur', function () {
        var n = U.parseNum(inp.value);
        inp.value = n ? U.fmtNum(n) : '';
      });
      inp.addEventListener('focus', function () {
        var n = U.parseNum(inp.value);
        inp.value = n ? String(n) : '';
      });
      inp.addEventListener('input', function () {
        if (inp.__fmt) return;
      });
    });
  }

  // نرمال‌سازی تاریخ شمسی
  function attachJalali(root) {
    qa('input[data-type="jalali"]', root).forEach(function (inp) {
      if (inp.__jal) return;
      inp.__jal = true;
      inp.setAttribute('placeholder', '۱۴۰۵/۰۸/۲۵');
      inp.setAttribute('dir', 'ltr');
      inp.style.textAlign = 'center';
      inp.addEventListener('blur', function () {
        var p = U.jParse(inp.value);
        inp.value = p ? U.jStr(p) : '';
      });
    });
  }

  function initForm(root) {
    attachMoneyFormat(root);
    attachJalali(root);
  }

  /* ---------- نمایش ---------- */
  function money(n) { return U.fmtFa(n, 0); }
  function num(n, d) { return U.fmtFa(n, d); }
  function pct(x) { return U.toFa((Math.round(x * 1000) / 10).toString()) + '٪'; }
  function jdate(s) { return s ? U.toFa(U.jStr(s)) : '—'; }
  function jdateLong(s) { return s ? U.toFa(U.jLong(s)) : '—'; }

  function statusBadge(status) {
    var S = global.Store.STATUS[status] || global.Store.STATUS.draft;
    return '<span class="badge ' + S.cls + '">' + S.label + '</span>';
  }

  function alertBox(level, title, msg, extra) {
    var ico = { critical: '!', warn: '!', info: 'i', ok: '✓' }[level] || 'i';
    return '<div class="alert ' + level + '"><div class="ico">' + ico + '</div><div>' +
      (title ? '<span class="ttl">' + title + '</span>' : '') +
      (msg ? '<span class="msg">' + msg + '</span>' : '') +
      (extra ? '<div class="hint">' + extra + '</div>' : '') + '</div></div>';
  }

  function empty(icon, title, desc, actionHtml) {
    return '<div class="empty"><div class="ico">' + icon + '</div><h3>' + title + '</h3>' +
      '<p>' + desc + '</p>' + (actionHtml || '') + '</div>';
  }

  /* ---------- انتخاب پیمانکار ---------- */
  function contractorOptions(selected) {
    var list = global.Store.get().contractors.slice().sort(function (a, b) {
      return String(a.name).localeCompare(String(b.name), 'fa');
    });
    return '<option value="">— انتخاب پیمانکار —</option>' + list.map(function (c) {
      return '<option value="' + c.id + '"' + (c.id === selected ? ' selected' : '') + '>' +
        U.esc(c.name) + (c.idNo ? ' — ' + U.esc(c.idNo) : '') + '</option>';
    }).join('');
  }

  /* ---------- آیکن ---------- */
  var ICONS = {
    download: '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/></svg>',
    plus: '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>',
    edit: '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>',
    doc: '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6z"/></svg>',
    xls: '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm-2 12h-3v3h-2v-3H9v-2h3V9h2v4h3v2z"/></svg>',
    back: '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/></svg>',
    eye: '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zm0 12a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"/></svg>',
    warn: '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z"/></svg>'
  };

  global.UI = {
    q: q, qa: qa, el: el, toast: toast, modal: modal, confirm: confirmDialog, prompt: promptDialog,
    bindForm: bindForm, readForm: readForm, initForm: initForm, getPath: getPath, setPath: setPath,
    money: money, num: num, pct: pct, jdate: jdate, jdateLong: jdateLong,
    statusBadge: statusBadge, alertBox: alertBox, empty: empty,
    contractorOptions: contractorOptions, ICONS: ICONS
  };
})(window);
