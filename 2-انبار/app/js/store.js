/* ============================================================
   store.js — سفارش و بالانس متریال (نسخه کوچک‌شده)
   rev + ادغام سه‌طرفه + long-poll، همان الگوی نرم‌افزار قرارداد
   ============================================================ */
(function (global) {
  'use strict';
  var U = global.U;

  var KEY = 'bana_material_v2';
  var COLLECTIONS = ['materials', 'orders', 'arrivals', 'usages'];

  var DEFAULT_DB = {
    v: 2, rev: 0, updatedAt: '',
    settings: {
      company: { name: 'شرکت بنا سازان سیاح', project: 'پروژه ماهان' },
      defaultRequester: '', defaultUnit: 'کیلوگرم',
      units: ['کیلوگرم', 'تن', 'متر', 'مترمربع', 'مترمکعب', 'عدد', 'شاخه', 'ورق', 'کیسه',
        'لیتر', 'ظرفیت', 'بسته', 'حلب', 'بشکه', 'برگ', 'دست', 'جفت'],
      categories: ['میلگرد', 'آهن', 'بتن', 'سیمان', 'مصالح بنایی', 'لوله و اتصالات',
        'برق', 'عایق', 'رنگ', 'سایر'],
      destinations: ['پروژه ماهان', 'کارگاه', 'ساختمان A', 'ساختمان B', 'محوطه'],
      numbering: { order: 'WH-Q' }
    },
    materials: [], orders: [], arrivals: [], usages: []
  };

  var DB = null;
  var serverMode = false;
  var serverInfo = null;
  var REV = 0;
  var saveState = 'idle';
  var saving = false;
  var saveAgain = false;
  var saveTimer = null;
  var pollTimer = null;
  var fails = 0;

  function normalize(db) {
    if (!db || typeof db !== 'object') db = {};
    var out = {};
    Object.keys(DEFAULT_DB).forEach(function (k) { out[k] = DEFAULT_DB[k]; });
    Object.keys(db).forEach(function (k) { out[k] = db[k]; });
    out.settings = Object.assign({}, DEFAULT_DB.settings, db.settings || {});
    out.settings.company = Object.assign({}, DEFAULT_DB.settings.company, (db.settings || {}).company || {});
    out.settings.numbering = Object.assign({}, DEFAULT_DB.settings.numbering, (db.settings || {}).numbering || {});
    ['units', 'categories', 'destinations'].forEach(function (k) {
      if (!Array.isArray(out.settings[k]) || !out.settings[k].length) {
        out.settings[k] = DEFAULT_DB.settings[k].slice();
      }
    });
    COLLECTIONS.forEach(function (k) { if (!Array.isArray(out[k])) out[k] = []; });

    /* --- مهاجرت از نسخه انبارداری --- */
    if (!out.materials.length && Array.isArray(db.items) && db.items.length) {
      out.materials = db.items.map(function (it) {
        return {
          id: it.id || U.uid('mt'), code: String(it.code || ''),
          name: it.name || '', spec: it.spec || '', unit: it.unit || '',
          category: it.groupName || '', active: it.active !== false,
          createdAt: it.createdAt || '', updatedAt: it.updatedAt || ''
        };
      });
    }
    if (!out.arrivals.length && Array.isArray(db.receipts) && db.receipts.length) {
      out.arrivals = db.receipts.filter(function (r) { return r.status !== 'لغو'; }).map(function (r) {
        return {
          id: r.id || U.uid('ar'), no: r.no || '', date: r.date || '',
          source: r.source || 'قدیمی', refNo: r.no || '',
          items: (r.items || []).map(function (x) {
            var it = (db.items || []).filter(function (y) { return y.id === x.itemId; })[0] || {};
            return { code: it.code || '', name: it.name || '', spec: x.spec || it.spec || '',
              unit: it.unit || '', qty: U.parseNum(x.qty), dest: r.costCenter || '' };
          }),
          createdAt: r.createdAt || '', updatedAt: r.updatedAt || ''
        };
      });
    }
    if (!out.orders.length && Array.isArray(db.requests) && db.requests.length) {
      out.orders = db.requests.map(function (q) {
        return {
          id: q.id || U.uid('or'), no: q.no || '', date: q.date || '',
          requester: q.destName || '', unitName: '', destination: '',
          status: q.status || 'ثبت‌شده', notes: '',
          items: (q.items || []).map(function (x) {
            var it = (db.items || []).filter(function (y) { return y.id === x.itemId; })[0] || {};
            return { code: it.code || '', name: it.name || '', spec: x.spec || it.spec || '',
              unit: it.unit || '', qty: U.parseNum(x.qty), dest: '' };
          }),
          createdAt: q.createdAt || '', updatedAt: q.updatedAt || ''
        };
      });
    }
    out.v = 2;
    return out;
  }

  function loadLocal() {
    try {
      var raw = localStorage.getItem(KEY);
      return normalize(raw ? JSON.parse(raw) : null);
    } catch (e) { return normalize({}); }
  }

  function init(cb) {
    var done = false;
    function finish() { if (!done) { done = true; cb(); } }
    fetch('api/ping', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (p) {
        if (!p || p.app !== 'bana-warehouse') throw new Error('offline');
        serverMode = true;
        serverInfo = p;
        REV = p.rev || 0;
        return fetch('api/state', { cache: 'no-store' })
          .then(function (r) {
            if (!r.ok) throw new Error('warehouse state unavailable');
            return r.json();
          })
          .then(function (remote) {
            DB = normalize(remote);
            if (remote && typeof remote.rev === 'number') REV = remote.rev;
            finish();
            startPolling();
          });
      })
      .catch(function () {
        DB = loadLocal();
        if (serverMode) saveState = 'error';
        finish();
        if (serverMode) startPolling();
      });
  }

  function notify() { if (global.App && global.App.onSaveState) global.App.onSaveState(saveState); }

  function adopt(remote) {
    if (!remote) return false;
    if (typeof remote.rev === 'number') REV = remote.rev;
    DB = normalize(remote);
    return true;
  }

  function save(now) {
    if (!DB) return;
    DB.updatedAt = new Date().toISOString();
    var localSaved = true;
    try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) { localSaved = false; }
    if (!serverMode) { saveState = localSaved ? 'saved' : 'error'; notify(); return localSaved; }
    var doIt = function () {
      saveTimer = null;
      if (!serverMode) { saveState = 'saved'; notify(); return; }
      if (saving) { saveAgain = true; return; }
      saving = true; saveState = 'saving'; notify();
      var body = U.clone(DB);
      body.rev = REV;
      fetch('api/state', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      }).then(function (r) {
        if (r.status === 409) {
          return r.json().then(function (remote) {
            if (!saveAgain && !saveTimer) adopt(remote);
            saveState = 'conflict'; notify();
            if (!saveAgain && !saveTimer && global.App && global.App.onRemoteChange) global.App.onRemoteChange();
          });
        }
        return r.json().then(function (res) {
          if (res && res.merged && res.materials) {
            if (saveAgain || saveTimer) return;
            adopt(res); saveState = 'saved'; notify();
            if (global.App && global.App.onMerge) global.App.onMerge();
            return;
          }
          if (res && typeof res.rev === 'number') REV = res.rev;
          saveState = r.ok ? 'saved' : 'error'; notify();
        });
      }).catch(function () { saveState = 'error'; notify(); })
        .then(function () {
          saving = false;
          if (saveAgain) {
            saveAgain = false;
            if (!saveTimer) doIt();
          }
        });
    };
    if (now) { clearTimeout(saveTimer); doIt(); return; }
    clearTimeout(saveTimer);
    saveTimer = setTimeout(doIt, 220);
  }

  function reload(cb) {
    if (!serverMode) { if (cb) cb(); return; }
    fetch('api/state', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (remote) { adopt(remote); if (cb) cb(); })
      .catch(function () { if (cb) cb(); });
  }

  function startPolling() {
    if (!serverMode || pollTimer) return;
    var loop = function () {
      if (saving || saveTimer) { pollTimer = setTimeout(loop, 1200); return; }
      fetch('api/sync?rev=' + REV + '&wait=0&t=' + Date.now(), { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (res) {
          if (!saving && !saveTimer && res && res.changed && res.rev > REV) {
            adopt(res);
            if (global.App && global.App.onRemoteChange) global.App.onRemoteChange();
          }
          fails = 0;
          pollTimer = setTimeout(loop, 900);
        })
        .catch(function () {
          fails++;
          if (fails === 3 && global.App && global.App.onConnection) global.App.onConnection(false);
          pollTimer = setTimeout(loop, 3000);
        });
    };
    pollTimer = setTimeout(loop, 800);
  }

  /* ---------- کمکی‌ها ---------- */
  function get() { return DB; }
  function getColl(name) { return DB[name] || []; }
  function byId(coll, id) { return (DB[coll] || []).filter(function (x) { return x.id === id; })[0] || null; }
  function upsert(coll, x) {
    if (!x.id) x.id = U.uid(coll.slice(0, 2));
    x.updatedAt = new Date().toISOString();
    if (!x.createdAt) x.createdAt = x.updatedAt;
    var i = DB[coll].findIndex(function (y) { return y.id === x.id; });
    if (i >= 0) DB[coll][i] = x; else DB[coll].push(x);
    save();
    return x;
  }
  function remove(coll, id) { DB[coll] = DB[coll].filter(function (x) { return x.id !== id; }); save(); }

  function normalizeCode(code) {
    return U.toEn(code == null ? '' : code).trim();
  }
  function materialKey(code, name, spec) {
    var normalized = normalizeCode(code);
    return normalized ? 'c:' + normalized : 'n:' + U.norm(name) + '|' + U.norm(spec);
  }
  function materialByCode(code) {
    code = normalizeCode(code);
    if (!code) return null;
    return DB.materials.find(function (m) { return normalizeCode(m.code) === code; }) || null;
  }
  function materialByName(name, spec) {
    var n = U.norm(name), s = U.norm(spec);
    var list = DB.materials.filter(function (m) { return U.norm(m.name) === n; });
    if (!list.length && n) {
      list = DB.materials.filter(function (m) { return U.norm(m.name).indexOf(n) >= 0; });
    }
    if (list.length > 1 && s) {
      var exact = list.filter(function (m) { return U.norm(m.spec) === s; });
      if (exact.length) return exact[0];
    }
    return list[0] || null;
  }
  function matchMaterial(name, spec, code) {
    return materialByCode(code) || materialByName(name, spec) || null;
  }

  function nextOrderNo() {
    var prefix = (DB.settings.numbering || {}).order || 'WH-Q';
    var jy = U.todayJ().jy, max = 0;
    DB.orders.forEach(function (o) {
      var m = new RegExp(prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '-(\\d{4})-(\\d+)').exec(o.no || '');
      if (m && +m[1] === jy) max = Math.max(max, +m[2]);
    });
    return prefix + '-' + jy + '-' + String(max + 1).padStart(4, '0');
  }

  /* ---------- بالانس ---------- */
  function balanceRows(filters) {
    filters = filters || {};
    var map = {};
    function ensure(code, name, spec, unit, cat) {
      var k = materialKey(code, name, spec);
      if (!map[k]) {
        map[k] = { key: k, code: code || '', name: name || '', spec: spec || '',
          unit: unit || '', category: cat || '', ordered: 0, arrived: 0, consumed: 0,
          lastDate: '', lastSource: '' };
      } else {
        var r = map[k];
        if (!r.code && code) r.code = code;
        if (!r.name && name) r.name = name;
        if (!r.unit && unit) r.unit = unit;
        if (!r.category && cat) r.category = cat;
      }
      return map[k];
    }
    DB.materials.forEach(function (m) { ensure(m.code, m.name, m.spec, m.unit, m.category); });
    DB.orders.forEach(function (o) {
      (o.items || []).forEach(function (it) {
        var r = ensure(it.code, it.name, it.spec, it.unit);
        r.ordered = U.round(r.ordered + U.parseNum(it.qty), 3);
        if (o.date && (!r.lastDate || U.jJDN(o.date) > U.jJDN(r.lastDate))) { r.lastDate = o.date; r.lastSource = 'سفارش'; }
      });
    });
    DB.arrivals.forEach(function (a) {
      (a.items || []).forEach(function (it) {
        var r = ensure(it.code, it.name, it.spec, it.unit);
        r.arrived = U.round(r.arrived + U.parseNum(it.qty), 3);
        if (a.date && (!r.lastDate || U.jJDN(a.date) >= U.jJDN(r.lastDate))) { r.lastDate = a.date; r.lastSource = 'ورود'; }
      });
    });
    DB.usages.forEach(function (u) {
      var r = ensure(u.code, u.name, u.spec, u.unit);
      r.consumed = U.round(r.consumed + U.parseNum(u.qty), 3);
    });
    var rows = Object.keys(map).map(function (k) {
      var r = map[k];
      r.onSite = U.round(r.arrived - r.consumed, 3);
      r.remaining = U.round(r.ordered - r.arrived, 3);
      r.status = (r.ordered > 0 && r.remaining <= 0) ? 'تکمیل'
        : (r.ordered > 0 && r.arrived > 0) ? 'در جریان'
          : (r.ordered > 0) ? 'در انتظار'
            : (r.arrived > 0 ? 'ورود بدون سفارش' : 'بدون سفارش');
      return r;
    });
    if (filters.q) {
      var q = U.norm(filters.q);
      rows = rows.filter(function (r) {
        return U.norm(r.name).indexOf(q) >= 0 || normalizeCode(r.code).includes(normalizeCode(filters.q)) ||
          U.norm(r.spec).indexOf(q) >= 0;
      });
    }
    if (filters.category) rows = rows.filter(function (r) { return r.category === filters.category; });
    if (filters.status) rows = rows.filter(function (r) { return r.status === filters.status; });
    rows.sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'fa'); });
    return rows;
  }

  function stockOf(name, spec, code) {
    var rows = balanceRows({});
    var k = materialKey(code, name, spec);
    var r = rows.filter(function (x) { return x.key === k; })[0];
    if (!r) {
      var m = matchMaterial(name, spec, code);
      if (m) {
        k = materialKey(m.code, m.name, m.spec);
        r = rows.filter(function (x) { return x.key === k; })[0];
      }
    }
    return r ? r.onSite : 0;
  }

  /* ---------- فایل‌ها ---------- */
  function uploadFile(entity, id, file, cb) {
    if (!serverMode) { if (global.UI) UI.toast('فایل‌ها فقط در حالت پوشه مشترک ذخیره می‌شوند', 'warn'); return; }
    var url = 'api/upload?entity=' + encodeURIComponent(entity) + '&id=' + encodeURIComponent(id) +
      '&name=' + encodeURIComponent(file.name);
    fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (res && res.ok && cb) cb(res);
        else if (global.UI) UI.toast(res.error || 'خطای آپلود', 'err');
      }).catch(function () { if (global.UI) UI.toast('خطای ارتباط در آپلود', 'err'); });
  }
  function deleteFile(entity, id, name) {
    return fetch('api/delete-file', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entity: entity, id: id, name: name })
    }).then(function (r) { return r.json(); });
  }
  function fileUrl(entity, id, name) {
    return 'api/file/' + encodeURIComponent(entity) + '/' + encodeURIComponent(id) + '/' + encodeURIComponent(name);
  }

  function importArrivals(file) {
    return fetch('api/import?kind=arrivals&name=' + encodeURIComponent(file.name), {
      method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file
    }).then(function (r) { return r.json(); });
  }
  function commitArrivals(payload) {
    return fetch('api/import?kind=arrivals-commit', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (r) { return r.json(); });
  }
  function importMaterials(file) {
    return fetch('api/import?kind=materials&name=' + encodeURIComponent(file.name), {
      method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file
    }).then(function (r) { return r.json(); });
  }
  function commitMaterials(payload) {
    return fetch('api/import?kind=materials-commit', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (r) { return r.json(); });
  }
  function exportOrder(order) {
    return fetch('api/order-docx', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(order)
    }).then(function (r) {
      if (!r.ok) return r.json().then(function (e) { throw new Error(e.error || 'خطای تولید فرم'); });
      return r.blob().then(function (blob) {
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'درخواست-کالا-' + (order.no || '') + '.docx';
        document.body.appendChild(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
      });
    });
  }
  function serverBackup() { return fetch('api/backup', { method: 'POST' }).then(function (r) { return r.json(); }); }
  function dataInfo() { return fetch('api/info', { cache: 'no-store' }).then(function (r) { return r.json(); }); }
  function quit() { return fetch('api/quit', { method: 'POST' }).then(function (r) { return r.json(); }); }

  var STATUS = {
    'تکمیل': { label: 'تکمیل', cls: 'b-ok' },
    'در جریان': { label: 'در جریان', cls: 'b-warn' },
    'در انتظار': { label: 'در انتظار', cls: 'b-info' },
    'ورود بدون سفارش': { label: 'ورود بدون سفارش', cls: 'b-warn' },
    'بدون سفارش': { label: 'بدون سفارش', cls: '' },
    'ثبت‌شده': { label: 'ثبت‌شده', cls: 'b-ok' }
  };

  global.Store = {
    init: init, get: get, isServer: function () { return serverMode; },
    serverInfo: function () { return serverInfo; }, rev: function () { return REV; },
    save: save, reload: reload, saveState: function () { return saveState; },
    getColl: getColl, byId: byId, upsert: upsert, remove: remove,
    materialByCode: materialByCode, materialByName: materialByName, matchMaterial: matchMaterial,
    nextOrderNo: nextOrderNo, balanceRows: balanceRows, stockOf: stockOf,
    uploadFile: uploadFile, deleteFile: deleteFile, fileUrl: fileUrl,
    importArrivals: importArrivals, commitArrivals: commitArrivals,
    importMaterials: importMaterials, commitMaterials: commitMaterials,
    exportOrder: exportOrder, serverBackup: serverBackup, dataInfo: dataInfo, quit: quit,
    STATUS: STATUS, normalize: normalize
  };
})(window);
