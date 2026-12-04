/* app.js — پوسته و مسیریابی «سفارش و بالانس متریال» */
(function (global) {
  'use strict';
  var U = global.U, UI = global.UI, Store = global.Store, Pages = global.Pages;

  var TITLES = {
    balance: ['بالانس متریال', 'سفارش‌شده، وارده، پای کار و مانده'],
    orders: ['سفارش کالا', 'ثبت درخواست و چاپ فرم شرکت'],
    arrivals: ['ورودی متریال', 'واردات ASA / اکسل و ثبت دستی'],
    materials: ['مصالح', 'فهرست کد، شرح، مشخصات و واحد'],
    settings: ['تنظیمات', 'شرکت، فهرست‌ها، پشتیبان و داده']
  };
  var current = 'balance';

  function shell() {
    document.body.innerHTML =
      '<div id="app"><aside class="sidebar">' +
      '<div class="brand"><img src="assets/logo.png" alt="لوگو" class="brand-logo">' +
      '<div class="brand-text"><strong>بناسازان سیاح</strong><span>سفارش و بالانس متریال</span></div></div>' +
      '<nav class="nav" id="nav">' +
      '<button type="button" class="nav-item" data-view="balance"><svg viewBox="0 0 24 24"><path d="M3 3h18v4H3V3zm2 6h14v12H5V9zm4 2v8h2v-8H9zm4 0v8h2v-8h-2z"/></svg><span>بالانس متریال</span></button>' +
      '<button type="button" class="nav-item" data-view="orders"><svg viewBox="0 0 24 24"><path d="M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 16H5V5h14v14zM7 9h10v2H7V9zm0 4h10v2H7v-2z"/></svg><span>سفارش کالا</span></button>' +
      '<button type="button" class="nav-item" data-view="arrivals"><svg viewBox="0 0 24 24"><path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/></svg><span>ورودی متریال</span></button>' +
      '<button type="button" class="nav-item" data-view="materials"><svg viewBox="0 0 24 24"><path d="M21 8h-3V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h3v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10a2 2 0 0 0-2-2zM4 16V6h12v2h-3a2 2 0 0 0-2 2v6H4zm14 4H11v-9h7v9z"/></svg><span>مصالح</span></button>' +
      '<button type="button" class="nav-item" data-view="settings"><svg viewBox="0 0 24 24"><path d="M19.14 12.94a7.6 7.6 0 0 0 .06-.94c0-.32-.02-.64-.07-.94l2.03-1.58-1.92-3.32-2.39.96a7.3 7.3 0 0 0-1.62-.94l-.36-2.54h-3.84l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96-1.92 3.32 2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58 1.92 3.32 2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54h3.84l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96 1.92-3.32-2.01-1.58zM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2z"/></svg><span>تنظیمات</span></button>' +
      '</nav><div class="sidebar-foot">' +
      '<div class="mini-stat"><span id="sb-materials">۰</span><small>قلم مصالح</small></div>' +
      '<div class="mini-stat"><span id="sb-open">۰</span><small>سفارش در جریان</small></div>' +
      '<button class="btn btn-ghost btn-sm w-full" data-act="backup">پشتیبان‌گیری</button></div></aside>' +
      '<main class="main"><header class="topbar"><div class="topbar-title">' +
      '<h1 id="page-title"></h1><p id="page-sub"></p></div><div class="topbar-actions">' +
      '<span class="save-state" id="save-state"></span><div class="today" id="today-box"></div>' +
      '<button class="btn btn-primary" id="btn-new">سفارش جدید</button></div></header>' +
      '<div id="view" class="view"></div></main></div>' +
      '<div id="modal-host"></div><div id="toast-host" class="toast-host"></div><div id="print-host"></div>';

    UI.qa('.nav-item').forEach(function (a) {
      a.addEventListener('click', function () { go(a.getAttribute('data-view')); });
    });
    UI.q('#btn-new').addEventListener('click', function () {
      if (current === 'materials') Pages.newMaterial();
      else if (current === 'arrivals') Pages.arrivalManual();
      else Pages.newOrder();
    });
    document.addEventListener('click', function (ev) { globalActions(ev); });
  }

  function updateSaveState() {
    var el = UI.q('#save-state');
    if (!el) return;
    var st = Store.saveState();
    var map = { saving: 'در حال ذخیره…', saved: 'ذخیره شد', error: 'خطا در ذخیره', conflict: 'ادغام با نسخه همکار', idle: '' };
    el.textContent = Store.isServer() ? (map[st] || '') + (st === 'saved' ? ' · پوشه مشترک — نسخه ' + U.toFa(Store.rev()) : '') : 'حافظه مرورگر';
    el.className = 'save-state ' + (st === 'error' ? 'err' : st === 'saved' || st === 'conflict' ? 'ok' : '');
  }

  function render() {
    var t = TITLES[current] || TITLES.balance;
    UI.q('#page-title').textContent = t[0];
    UI.q('#page-sub').textContent = t[1];
    UI.q('#today-box').textContent = U.toFa(U.jStr(U.todayJ()));
    var db = Store.get();
    UI.q('#sb-materials').textContent = U.toFa(db.materials.length);
    UI.q('#sb-open').textContent = U.toFa(Store.balanceRows({ status: 'در جریان' }).length +
      Store.balanceRows({ status: 'در انتظار' }).length);

    var active = document.activeElement;
    var fkey = active && active.getAttribute ? active.getAttribute('data-f') : null;
    var caret = null;
    try { caret = active && active.selectionStart; } catch (e) { }

    var fn = { balance: Pages.balance, orders: Pages.orders, arrivals: Pages.arrivals,
      materials: Pages.materials, settings: Pages.settings }[current] || Pages.balance;
    UI.q('#view').innerHTML = fn();
    ({ balance: Pages.bindBalance, orders: Pages.bindOrders, arrivals: Pages.bindArrivals,
      materials: Pages.bindMaterials, settings: Pages.bindSettings }[current] || function () { })();

    if (fkey) {
      var el = UI.q('[data-f="' + fkey + '"]');
      if (el) {
        el.focus();
        if (caret !== null) { try { el.setSelectionRange(caret, caret); } catch (e) { } }
      }
    }
    updateSaveState();
  }

  function go(id) {
    current = id || 'balance';
    if (location.hash !== '#' + current) {
      try { history.replaceState(null, '', '#' + current); } catch (e) { }
    }
    UI.qa('.nav-item').forEach(function (n) {
      var active = n.getAttribute('data-view') === current;
      n.classList.toggle('active', active);
      if (active) n.setAttribute('aria-current', 'page');
      else n.removeAttribute('aria-current');
    });
    render();
  }

  function globalActions(ev) {
    var b = ev.target.closest('[data-act]');
    if (!b) return;
    var a = b.getAttribute('data-act');
    if (a === 'new-order') Pages.newOrder();
    else if (a === 'material-new') Pages.newMaterial();
    else if (a === 'material-import') Pages.materialImport();
    else if (a === 'arrival-import') Pages.arrivalImport();
    else if (a === 'arrival-manual') Pages.arrivalManual();
    else if (a === 'backup') Store.serverBackup().then(function (r) {
      UI.toast(r.ok ? 'پشتیبان تهیه شد: ' + r.file : (r.error || 'خطای پشتیبان'), r.ok ? 'ok' : 'err');
    });
    else if (a === 'open-data') fetch('api/open-data', { method: 'POST' }).then(function (x) { return x.json(); })
      .then(function (r) { UI.toast(r.ok ? 'پوشه داده باز شد' : (r.error || 'خطا'), r.ok ? 'ok' : 'err'); });
    else if (a === 'download-json') {
      var blob = new Blob([JSON.stringify(Store.get(), null, 2)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      link.href = url; link.download = 'material-backup-' + U.todayJ().jy + '.json';
      document.body.appendChild(link); link.click();
      setTimeout(function () { URL.revokeObjectURL(url); link.remove(); }, 1500);
    }
    else if (a === 'quit') UI.confirm('برنامه بسته شود؟', { danger: true }).then(function (yes) {
      if (yes) Store.quit();
    });
  }

  global.App = {
    go: go, render: render, onSaveState: updateSaveState,
    onRemoteChange: function () { render(); },
    onMerge: function () { UI.toast('تغییرات شما و همکارتان ادغام شد', 'ok'); render(); },
    onConnection: function (ok) { if (!ok) UI.toast('ارتباط با سرور قطع شد', 'err'); }
  };

  document.addEventListener('DOMContentLoaded', function () {
    shell();
    global.officeTheme();
    Store.init(function () {
      var initial = (location.hash || '').replace('#', '');
      go(TITLES[initial] ? initial : 'balance');
    });
    window.addEventListener('hashchange', function () {
      var v = (location.hash || '').replace('#', '');
      if (TITLES[v] && v !== current) go(v);
    });
  });
})(window);
