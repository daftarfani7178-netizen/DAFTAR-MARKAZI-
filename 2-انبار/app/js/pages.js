/* ============================================================
   pages.js — بالانس، سفارش، ورودی و مصالح
   ============================================================ */
(function (global) {
  'use strict';
  var U = global.U, UI = global.UI, Store = global.Store;
  var P = {};

  function q(s, r) { return UI.q(s, r); }
  function qa(s, r) { return UI.qa(s, r); }
  function e(s) { return U.esc(s); }
  function n(v, d) { return UI.num(U.parseNum(v), d); }
  function badge(status) {
    var s = Store.STATUS[status] || { label: status, cls: '' };
    return '<span class="badge ' + s.cls + '">' + s.label + '</span>';
  }
  function kpi(lbl, val, hint, cls) {
    return '<div class="kpi ' + (cls || '') + '"><div class="lbl">' + e(lbl) + '</div>' +
      '<div class="val">' + val + '</div>' + (hint ? '<div class="hint">' + e(hint) + '</div>' : '') + '</div>';
  }
  function card(title, body, actions) {
    return '<div class="card" style="margin-bottom:16px"><div class="card-h"><h2>' + e(title) + '</h2>' +
      (actions ? '<div>' + actions + '</div>' : '') + '</div><div class="card-b">' + body + '</div></div>';
  }
  function table(heads, rows, cls) {
    if (!rows.length) return '<div class="empty sm">ردیفی برای نمایش وجود ندارد.</div>';
    return '<div class="tbl-wrap"><table class="tbl ' + (cls || '') + '"><thead><tr>' +
      heads.map(function (h) { return '<th>' + e(h) + '</th>'; }).join('') +
      '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>';
  }
  function opts(list, selected, placeholder) {
    return '<option value="">' + e(placeholder || '— انتخاب —') + '</option>' + (list || []).map(function (o) {
      var v = typeof o === 'object' ? o.v : o, t = typeof o === 'object' ? o.t : o;
      return '<option value="' + e(v) + '"' + (String(v) === String(selected) ? ' selected' : '') + '>' + e(t) + '</option>';
    }).join('');
  }
  function dateInput(id, val) {
    var v = (val === undefined || val === null) ? U.jStr(U.todayJ()) : val;
    return '<input class="input num" data-type="jalali" id="' + id + '" value="' + e(v) + '" style="direction:ltr">';
  }
  function field(label, inner) {
    return '<div class="field"><label>' + e(label) + '</label>' + inner + '</div>';
  }
  function refresh() { if (global.App) App.render(); }
  function datalists() {
    var g = Store.get();
    return '<datalist id="mat-list">' + g.materials.map(function (m) {
      return '<option value="' + e(m.name) + '">' + e(m.spec || '') + '</option>';
    }).join('') + '</datalist>' +
      '<datalist id="dest-list">' + (g.settings.destinations || []).map(function (d) {
        return '<option value="' + e(d) + '"></option>';
      }).join('') + '</datalist>';
  }

  /* ---------- پیوست ---------- */
  function filesPanel(entity, id, files, onChange) {
    files = files || [];
    var html = '<div class="files-box" data-files-box="' + e(entity) + '">' +
      '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">' +
      '<label class="btn btn-sm btn-ghost" style="cursor:pointer">افزودن فایل' +
      '<input type="file" multiple style="display:none" data-file-input></label>' +
      '<span class="hint">پس از ذخیره سفارش، فایل‌ها بارگذاری می‌شوند.</span></div>';
    if (files.length) {
      html += '<div class="files-list">' + files.map(function (f, idx) {
        return '<div class="file-row"><span class="fi">' + e((f.name || '').split('.').pop().slice(0, 4).toUpperCase()) + '</span>' +
          '<a href="' + Store.fileUrl(entity, id, f.name) + '" target="_blank">' + e(f.name) + '</a>' +
          '<span class="fs">' + e(U.fmtNum(f.size || 0)) + ' بایت</span>' +
          '<button type="button" class="btn btn-xs btn-danger" data-rm-file="' + idx + '">حذف</button></div>';
      }).join('') + '</div>';
    }
    html += '</div>';
    setTimeout(function () {
      qa('[data-files-box]').forEach(function (box) {
        var inp = q('[data-file-input]', box);
        if (!inp || inp.__bound) return;
        inp.__bound = true;
        inp.addEventListener('change', function () {
          if (!id) { UI.toast('ابتدا سفارش را ذخیره کنید', 'warn'); inp.value = ''; return; }
          Array.prototype.forEach.call(inp.files, function (f) {
            Store.uploadFile(entity, id, f, function (res) {
              files.push({ name: res.name, size: res.size });
              if (onChange) onChange(files);
              UI.toast('فایل «' + res.name + '» بارگذاری شد', 'ok');
              var host = q('.files-list', box);
              if (!host) { host = UI.el('<div class="files-list"></div>'); box.appendChild(host); }
              host.insertAdjacentHTML('beforeend', '<div class="file-row"><span class="fi">' +
                e((res.name || '').split('.').pop().slice(0, 4).toUpperCase()) + '</span><a href="' +
                Store.fileUrl(entity, id, res.name) + '" target="_blank">' + e(res.name) + '</a>' +
                '<span class="fs">' + e(U.fmtNum(res.size)) + ' بایت</span></div>');
            });
          });
          inp.value = '';
        });
        box.addEventListener('click', function (ev) {
          var b = ev.target.closest('[data-rm-file]');
          if (!b) return;
          var i = +b.getAttribute('data-rm-file');
          UI.confirm('فایل «' + e(files[i].name) + '» حذف شود؟', { danger: true }).then(function (yes) {
            if (!yes) return;
            Store.deleteFile(entity, id, files[i].name).then(function () {
              files.splice(i, 1);
              if (onChange) onChange(files);
              b.closest('.file-row').remove();
            });
          });
        });
      });
    }, 0);
    return html;
  }

  /* ============================================================
     بالانس متریال
     ============================================================ */
  var balFilter = { q: '', category: '', status: '', showZero: false };
  P.balance = function () {
    var g = Store.get();
    var all = Store.balanceRows({});
    var active = all.filter(function (r) { return r.ordered || r.arrived || r.consumed; });
    var rows = Store.balanceRows(balFilter);
    if (!balFilter.showZero) {
      rows = rows.filter(function (r) { return r.ordered || r.arrived || r.consumed; });
    }
    var done = active.filter(function (r) { return r.status === 'تکمیل'; }).length;
    var moving = active.filter(function (r) { return r.status === 'در جریان'; }).length;
    var waiting = active.filter(function (r) { return r.status === 'در انتظار'; }).length;

    var html = '<div class="grid g-4" style="margin-bottom:16px">' +
      kpi('اقلام دارای گردش', U.toFa(active.length), 'بدون اقلام صفر') +
      kpi('تکمیل', U.toFa(done), 'سفارش و ورود برابر', 'ok') +
      kpi('در جریان', U.toFa(moving), 'بخشی رسیده') +
      kpi('در انتظار', U.toFa(waiting), 'هنوز ورودی ندارد', waiting ? 'danger' : 'ok') +
      '</div>';

    html += '<div class="filters">' +
      '<input class="input" data-f="q" placeholder="جستجوی شرح، کد یا مشخصات" value="' + e(balFilter.q) + '">' +
      '<select class="select" data-f="category">' + opts(g.settings.categories, balFilter.category, 'همه گروه‌ها') + '</select>' +
      '<select class="select" data-f="status">' + opts(['تکمیل', 'در جریان', 'در انتظار', 'بدون سفارش'], balFilter.status, 'همه وضعیت‌ها') + '</select>' +
      '<label class="check" style="white-space:nowrap"><input type="checkbox" data-f="showZero" ' + (balFilter.showZero ? 'checked' : '') + '> نمایش اقلام بدون گردش</label>' +
      '<div class="spacer"></div>' +
      '<button class="btn btn-sm btn-primary" data-act="new-order">سفارش جدید</button></div>';

    html += card('بالانس متریال — ' + e(g.settings.company.project || ''),
      table(['کد', 'شرح متریال', 'مشخصات', 'واحد', 'سفارش‌شده', 'وارده', 'مصرف', 'پای کار', 'مانده سفارش', 'وضعیت', ''],
        rows.map(function (r) {
          return '<tr class="' + (r.remaining > 0 && r.ordered > 0 ? 'row-warn' : '') + '">' +
            '<td class="num">' + e(r.code || '—') + '</td>' +
            '<td class="strong">' + e(r.name || '—') + '</td>' +
            '<td>' + e(r.spec || '—') + '</td>' +
            '<td class="center">' + e(r.unit || '—') + '</td>' +
            '<td class="num">' + n(r.ordered) + '</td>' +
            '<td class="num">' + n(r.arrived) + '</td>' +
            '<td class="num">' + n(r.consumed) + '</td>' +
            '<td class="num"><b>' + n(r.onSite) + '</b></td>' +
            '<td class="num">' + n(r.remaining) + '</td>' +
            '<td>' + badge(r.status) + '</td>' +
            '<td class="ops"><button class="btn btn-xs" data-use="' + e(r.key) + '">ثبت مصرف</button></td></tr>';
        }), 'tbl-compact'));
    return html + datalists();
  };
  P.bindBalance = function () {
    qa('[data-f]').forEach(function (inp) {
      if (inp.type === 'checkbox') {
        inp.addEventListener('change', function () {
          balFilter[inp.getAttribute('data-f')] = inp.checked; refresh();
        });
        return;
      }
      inp.addEventListener(inp.tagName === 'INPUT' ? 'input' : 'change', function () {
        balFilter[inp.getAttribute('data-f')] = inp.value; refresh();
      });
    });
    qa('[data-use]').forEach(function (b) {
      b.addEventListener('click', function () { usageDialog(b.getAttribute('data-use')); });
    });
  };

  function usageDialog(key) {
    var row = Store.balanceRows({}).filter(function (x) { return x.key === key; })[0];
    if (!row) return;
    var body = '<div class="alert info"><div class="ico">i</div><div><span class="msg">' +
      e(row.name) + ' — پای کار فعلی: ' + n(row.onSite) + ' ' + e(row.unit || '') + '</span></div></div>' +
      '<div class="grid g-3">' +
      field('تاریخ', dateInput('u-date')) +
      field('مقدار مصرف', '<input class="input num" id="u-qty" data-type="money" value="">') +
      field('محل مصرف', '<input class="input" id="u-dest" list="dest-list" value="">') +
      '</div>' + field('توضیحات', '<textarea class="textarea" id="u-note"></textarea>');
    var m = UI.modal({ title: 'ثبت مصرف متریال', body: body, size: 'wide',
      footer: '<button class="btn btn-primary" data-ok>ثبت مصرف</button><button class="btn btn-ghost" data-cancel>بستن</button>',
      onOpen: function (api) { UI.initForm(api.body); } });
    m.root.addEventListener('click', function (ev) {
      if (ev.target.closest('[data-cancel]')) return m.close();
      if (!ev.target.closest('[data-ok]')) return;
      var qty = U.parseNum(q('#u-qty', m.root).value);
      if (qty <= 0) { UI.toast('مقدار مصرف را وارد کنید', 'err'); return; }
      m.pendingUsageId = m.pendingUsageId || U.uid('us');
      Store.upsert('usages', { id: m.pendingUsageId,
        date: U.jStr(q('#u-date', m.root).value), code: row.code, name: row.name,
        spec: row.spec, unit: row.unit, qty: qty,
        dest: q('#u-dest', m.root).value.trim(), note: q('#u-note', m.root).value.trim()
      });
      if (Store.saveState() === 'error') { UI.toast('مصرف ذخیره نشد؛ فرم باز است، دوباره تلاش کنید.', 'err'); return; }
      UI.toast(Store.saveState() === 'saved' ? 'مصرف ذخیره شد' : 'مصرف در صف ذخیره است', 'ok'); m.close(); refresh();
    });
  }

  /* ============================================================
     سفارش کالا
     ============================================================ */
  P.orders = function () {
    var list = Store.getColl('orders').slice().sort(function (a, b) {
      return (U.jJDN(b.date) || 0) - (U.jJDN(a.date) || 0);
    });
    return '<div class="filters"><div class="spacer"></div>' +
      '<button class="btn btn-sm btn-primary" data-act="new-order">سفارش جدید</button></div>' +
      card('سفارش‌های کالا (' + U.toFa(list.length) + ')',
        table(['عملیات', 'شماره', 'تاریخ', 'درخواست‌کننده', 'واحد', 'مقصد', 'ردیف', 'وضعیت'],
          list.map(function (o) {
            return '<tr data-edit-order="' + o.id + '" style="cursor:pointer">' +
              '<td class="ops"><button class="btn btn-xs btn-primary" data-order-edit="' + o.id + '">ویرایش</button> ' +
              '<button class="btn btn-xs" data-order-print="' + o.id + '">چاپ فرم</button> ' +
              '<button class="btn btn-xs btn-danger" data-order-del="' + o.id + '">حذف</button></td>' +
              '<td class="strong">' + e(o.no) + '</td><td class="num">' + UI.jdate(o.date) + '</td>' +
              '<td>' + e(o.requester || '—') + '</td><td>' + e(o.unitName || '—') + '</td>' +
              '<td>' + e(o.destination || '—') + '</td><td class="num">' + U.toFa((o.items || []).length) + '</td>' +
              '<td>' + badge(o.status || 'ثبت‌شده') + '</td></tr>';
          })));
  };

  P.bindOrders = function () {
    qa('tr[data-edit-order]').forEach(function (tr) {
      tr.addEventListener('click', function (ev) {
        if (ev.target.closest('[data-order-print],[data-order-del]')) return;
        orderDialog(tr.getAttribute('data-edit-order'));
      });
    });
    qa('[data-order-print]').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var o = Store.byId('orders', b.getAttribute('data-order-print'));
        printOrder(o);
      });
    });
    qa('[data-order-del]').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        UI.confirm('سفارش حذف شود؟', { danger: true }).then(function (yes) {
          if (yes) { Store.remove('orders', b.getAttribute('data-order-del')); refresh(); }
        });
      });
    });
  };

  function printOrder(o) {
    if (!o) return;
    Store.exportOrder({
      no: o.no, date: o.date, requester: o.requester, unitName: o.unitName,
      destination: o.destination,
      items: (o.items || []).map(function (it) {
        return { name: it.name, spec: it.spec, unit: it.unit, qty: it.qty, dest: it.dest };
      })
    }).then(function () { UI.toast('فرم درخواست کالا تولید شد', 'ok'); })
      .catch(function (err) { UI.toast(err.message, 'err'); });
  }

  function orderDialog(id) {
    var g = Store.get();
    var o = id ? Store.byId('orders', id) : {};
    var rows = (o.items || []).map(function (r) { return Object.assign({}, r); });
    if (!rows.length) rows.push({ name: '', spec: '', unit: g.settings.defaultUnit || '', qty: '', dest: '' });

    function categories() {
      var set = {};
      g.materials.forEach(function (m) { set[m.category || 'بدون گروه'] = 1; });
      return Object.keys(set).sort(function (a, b) { return a.localeCompare(b, 'fa'); });
    }
    function materialsOf(cat) {
      return g.materials.filter(function (m) {
        return cat === 'بدون گروه' ? !m.category : m.category === cat;
      });
    }
    function materialOptions(cat, selectedId) {
      if (!cat) return '<option value="">— ابتدا گروه را انتخاب کنید —</option>';
      var list = materialsOf(cat);
      if (!list.length) return '<option value="">— متریالی در این گروه نیست —</option>';
      return '<option value="">— انتخاب متریال —</option>' + list.map(function (m) {
        return '<option value="' + m.id + '"' + (m.id === selectedId ? ' selected' : '') + '>' +
          e(m.name) + (m.spec ? ' — ' + e(m.spec) : '') + '</option>';
      }).join('');
    }
    function rowHtml(r, i) {
      var mat = r.materialId ? Store.byId('materials', r.materialId)
        : Store.matchMaterial(r.name, r.spec, r.code);
      var mid = mat ? mat.id : '';
      var cat = r.category || (mat && mat.category) || '';
      var code = r.code || (mat && mat.code) || '';
      var stock = Store.stockOf(r.name, r.spec, code);
      return '<tr data-row="' + i + '"><td class="num">' + U.toFa(i + 1) + '</td>' +
        '<td><select class="select" data-r="category">' + opts(categories(), cat, '— گروه —') + '</select></td>' +
        '<td><select class="select" data-r="materialId">' + materialOptions(cat, mid) + '</select></td>' +
        '<td class="num"><input class="input num" data-r="code" value="' + e(code) + '" readonly style="min-width:90px"></td>' +
        '<td><input class="input" data-r="spec" value="' + e(r.spec || (mat && mat.spec) || '') + '"></td>' +
        '<td><select class="select" data-r="unit">' + opts(g.settings.units, r.unit || (mat && mat.unit) || g.settings.defaultUnit, '—') + '</select></td>' +
        '<td class="num"><input class="input num" data-r="qty" data-type="money" value="' + e(r.qty || '') + '"></td>' +
        '<td><input class="input" data-r="dest" list="dest-list" value="' + e(r.dest || o.destination || '') + '"></td>' +
        '<td class="num" data-stock>' + n(stock) + ' <span class="mini">' + e(r.unit || '') + '</span></td>' +
        '<td class="center"><button class="btn btn-xs btn-danger" data-rm-row="' + i + '">×</button></td></tr>';
    }
    function rowsHtml() { return rows.map(rowHtml).join(''); }

    var header = '<div class="grid g-3">' +
      field('شماره سفارش', '<input class="input" id="o-no" value="' + e(o.no || Store.nextOrderNo()) + '" dir="ltr">') +
      field('تاریخ', dateInput('o-date', o.date)) +
      field('درخواست‌کننده', '<input class="input" id="o-req" value="' + e(o.requester || g.settings.defaultRequester || '') + '">') +
      field('واحد درخواست‌کننده', '<input class="input" id="o-unit" value="' + e(o.unitName || '') + '">') +
      field('مقصد / کارگاه', '<input class="input" id="o-dest" list="dest-list" value="' + e(o.destination || g.settings.company.project || '') + '">') +
      '</div>';

    var body = header + '<h3 class="sub-h">ردیف‌های سفارش</h3>' +
      '<div class="tbl-wrap"><table class="tbl tbl-compact"><thead><tr>' +
      '<th>ردیف</th><th>گروه متریال</th><th>شرح متریال</th><th>کد متریال</th><th>مشخصات</th>' +
      '<th>واحد</th><th>مقدار</th><th>محل مصرف</th><th>پای کار (نمایش)</th><th></th></tr></thead>' +
      '<tbody id="o-rows">' + rowsHtml() + '</tbody></table></div>' +
      '<div style="margin-top:10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap">' +
      '<button class="btn btn-sm" data-add-row>+ ردیف جدید</button>' +
      '<span class="hint">ابتدا گروه را انتخاب کنید؛ لیست متریال همان گروه و کد آن خودکار می‌آید. ستون «پای کار» چاپ نمی‌شود.</span></div>' +
      '<h3 class="sub-h">پیوست‌ها</h3>' + filesPanel('order', o.id, o.files || [], function (x) { o.files = x; });

    var m = UI.modal({ title: (id ? 'ویرایش ' : '') + 'سفارش کالا', body: body, size: 'xwide',
      footer: '<button class="btn btn-primary" data-ok>ذخیره سفارش</button>' +
        '<button class="btn" data-print>چاپ فرم درخواست</button>' +
        '<button class="btn btn-ghost" data-cancel>بستن</button>',
      onOpen: function (api) { UI.initForm(api.body); }
    });

    function readRow(tr, i) {
      var cat = q('[data-r="category"]', tr).value;
      var mid = q('[data-r="materialId"]', tr).value;
      var mat = mid ? Store.byId('materials', mid) : null;
      rows[i].category = cat;
      rows[i].materialId = mid;
      rows[i].code = mat ? String(mat.code || '') : '';
      rows[i].name = mat ? mat.name : '';
      rows[i].spec = q('[data-r="spec"]', tr).value.trim() || (mat ? (mat.spec || '') : '');
      rows[i].unit = q('[data-r="unit"]', tr).value || (mat ? mat.unit : '');
      rows[i].qty = U.parseNum(q('[data-r="qty"]', tr).value);
      rows[i].dest = q('[data-r="dest"]', tr).value.trim();
    }
    function syncRows() {
      qa('#o-rows tr', m.root).forEach(function (tr, i) { readRow(tr, i); });
    }
    function updateStock(i, tr) {
      var cell = q('[data-stock]', tr);
      if (!cell) return;
      var unit = q('[data-r="unit"]', tr).value;
      cell.innerHTML = n(Store.stockOf(rows[i].name, rows[i].spec, rows[i].code)) +
        ' <span class="mini">' + e(unit) + '</span>';
    }
    function bindRows() {
      qa('#o-rows [data-r]', m.root).forEach(function (inp) {
        if (inp.__b) return;
        inp.__b = true;
        inp.addEventListener('change', function () {
          var tr = inp.closest('tr'), i = +tr.getAttribute('data-row');
          var k = inp.getAttribute('data-r');
          if (k === 'category') {
            var cat = inp.value;
            q('[data-r="materialId"]', tr).innerHTML = materialOptions(cat, '');
            q('[data-r="code"]', tr).value = '';
            q('[data-r="spec"]', tr).value = '';
            q('[data-r="unit"]', tr).value = g.settings.defaultUnit || '';
            rows[i].category = cat; rows[i].materialId = ''; rows[i].code = '';
            rows[i].name = ''; rows[i].spec = '';
            updateStock(i, tr);
            return;
          }
          readRow(tr, i);
          if (k === 'materialId') {
            q('[data-r="code"]', tr).value = rows[i].code || '';
            q('[data-r="spec"]', tr).value = rows[i].spec || '';
            q('[data-r="unit"]', tr).value = rows[i].unit || '';
          }
          updateStock(i, tr);
        });
        inp.addEventListener('blur', function () {
          var tr = inp.closest('tr'), i = +tr.getAttribute('data-row');
          syncRows(); updateStock(i, tr);
        });
      });
      qa('[data-rm-row]', m.root).forEach(function (b) {
        if (b.__b) return; b.__b = true;
        b.addEventListener('click', function () {
          syncRows(); rows.splice(+b.getAttribute('data-rm-row'), 1);
          if (!rows.length) rows.push({ name: '', spec: '', unit: g.settings.defaultUnit || '', qty: '', dest: '' });
          q('#o-rows', m.root).innerHTML = rowsHtml(); bindRows();
        });
      });
      UI.initForm(m.root);
    }
    bindRows();
    q('[data-add-row]', m.root).addEventListener('click', function () {
      syncRows(); rows.push({ name: '', spec: '', unit: g.settings.defaultUnit || '', qty: '', dest: o.destination || '' });
      q('#o-rows', m.root).innerHTML = rowsHtml(); bindRows();
    });

    m.root.addEventListener('click', function (ev) {
      if (ev.target.closest('[data-cancel]')) return m.close();
      if (ev.target.closest('[data-print]')) {
        syncRows();
        var clean0 = rows.filter(function (r) { return r.name && U.parseNum(r.qty) > 0; });
        if (!clean0.length) { UI.toast('حداقل یک ردیف با شرح و مقدار لازم است', 'err'); return; }
        Store.exportOrder({
          no: q('#o-no', m.root).value.trim(), date: U.jStr(q('#o-date', m.root).value),
          requester: q('#o-req', m.root).value.trim(), unitName: q('#o-unit', m.root).value.trim(),
          destination: q('#o-dest', m.root).value.trim(),
          items: clean0.map(function (r) {
            return { code: r.code, name: r.name, spec: r.spec, unit: r.unit, qty: r.qty, dest: r.dest };
          })
        }).then(function () { UI.toast('فرم درخواست کالا تولید شد', 'ok'); })
          .catch(function (err) { UI.toast(err.message, 'err'); });
        return;
      }
      if (!ev.target.closest('[data-ok]')) return;
      syncRows();
      var no = q('#o-no', m.root).value.trim();
      var date = U.jStr(q('#o-date', m.root).value);
      if (!no || !date) { UI.toast('شماره و تاریخ سفارش الزامی است', 'err'); return; }
      var dup = Store.getColl('orders').some(function (x) { return x.no === no && x.id !== (o.id || ''); });
      if (dup) { UI.toast('شماره سفارش «' + no + '» قبلاً ثبت شده است', 'err'); return; }
      var clean = rows.filter(function (r) { return r.name && U.parseNum(r.qty) > 0; });
      if (!clean.length) { UI.toast('حداقل یک ردیف با شرح و مقدار لازم است', 'err'); return; }
      var obj = {
        no: no, date: date,
        requester: q('#o-req', m.root).value.trim(),
        unitName: q('#o-unit', m.root).value.trim(),
        destination: q('#o-dest', m.root).value.trim(),
        status: o.status || 'ثبت‌شده',
        notes: o.notes || '',
        items: clean.map(function (r) {
          var mat = r.materialId ? Store.byId('materials', r.materialId) : Store.matchMaterial(r.name, r.spec, r.code);
          return { code: (mat && mat.code) || r.code || '', name: r.name, spec: r.spec,
            unit: r.unit, qty: U.parseNum(r.qty), dest: r.dest || '',
            materialId: mat ? mat.id : (r.materialId || ''), category: r.category || (mat && mat.category) || '' };
        })
      };
      if (o.id) obj.id = o.id; else obj.id = U.uid('or');
      if (o.files) obj.files = o.files;
      Store.upsert('orders', obj);
      if (Store.saveState() === 'error') { o.id = obj.id; UI.toast('ذخیره قطعی نشد؛ فرم باز است، دوباره تلاش کنید.', 'err'); return; }
      UI.toast(Store.saveState() === 'saved' ? 'سفارش ذخیره شد' : 'سفارش در صف ذخیره است', 'ok'); m.close(); refresh();
    });
  }
  P.newOrder = function () { orderDialog(); };

  /* ============================================================
     ورودی متریال
     ============================================================ */
  function orderOptions(selected) {
    var list = Store.getColl('orders').slice().sort(function (a, b) {
      return (U.jJDN(b.date) || 0) - (U.jJDN(a.date) || 0);
    });
    return '<option value="">— بدون اتصال به سفارش —</option>' + list.map(function (o) {
      return '<option value="' + o.id + '"' + (o.id === selected ? ' selected' : '') + '>' +
        e(o.no) + ' — ' + e(o.requester || '') + ' (' + UI.jdate(o.date) + ')</option>';
    }).join('');
  }

  P.arrivals = function () {
    var list = Store.getColl('arrivals').slice().sort(function (a, b) {
      return (U.jJDN(b.date) || 0) - (U.jJDN(a.date) || 0);
    });
    return '<div class="filters"><div class="spacer"></div>' +
      '<button class="btn btn-sm" data-act="arrival-manual">ثبت دستی</button>' +
      '<button class="btn btn-sm btn-primary" data-act="arrival-import">واردات ASA / اکسل / RDF</button></div>' +
      card('ورودی‌های متریال (' + U.toFa(list.length) + ')',
        table(['عملیات', 'تاریخ', 'سفارش مرتبط', 'منبع', 'شماره/فایل', 'ردیف', 'مقدار کل', 'شرح'],
          list.map(function (a) {
            var total = (a.items || []).reduce(function (s, x) { return s + U.parseNum(x.qty); }, 0);
            var units = {};
            (a.items || []).forEach(function (x) { units[x.unit || ''] = 1; });
            var unitTxt = Object.keys(units).length === 1 ? Object.keys(units)[0] : '—';
            return '<tr><td class="ops"><button class="btn btn-xs btn-danger" data-arr-del="' + a.id + '">حذف</button></td>' +
              '<td class="num">' + UI.jdate(a.date) + '</td>' +
              '<td class="strong">' + e(a.orderNo || '—') + '</td>' +
              '<td>' + e(a.source || '—') + '</td>' +
              '<td>' + e(a.refNo || a.fileName || '—') + '</td>' +
              '<td class="num">' + U.toFa((a.items || []).length) + '</td>' +
              '<td class="num">' + n(total) + ' <span class="mini">' + e(unitTxt) + '</span></td>' +
              '<td class="hint">' + e((a.items || []).slice(0, 3).map(function (x) { return x.name || x.code; }).join('، ')) + '</td></tr>';
          })));
  };
  P.bindArrivals = function () {
    qa('[data-arr-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        UI.confirm('این ورودی حذف شود؟ بالانس به‌روز می‌شود.', { danger: true }).then(function (yes) {
          if (yes) { Store.remove('arrivals', b.getAttribute('data-arr-del')); refresh(); }
        });
      });
    });
  };

  function previewTable(rows) {
    return '<div class="tbl-wrap"><table class="tbl tbl-compact"><thead><tr>' +
      '<th>کد کالا</th><th>شرح</th><th>مقدار</th><th>واحد</th><th>تاریخ</th><th>طرف حساب</th><th>مشخصات</th><th>وضعیت</th></tr></thead><tbody>' +
      rows.map(function (r, i) {
        var mat = r.code ? Store.materialByCode(r.code) : null;
        var name = r.name || (mat && mat.name) || '';
        var unit = r.unit || (mat && mat.unit) || '';
        var spec = r.spec || (mat && mat.spec) || '';
        return '<tr data-prow="' + i + '">' +
          '<td><input class="input num" data-p="code" value="' + e(r.code || '') + '" style="min-width:100px"></td>' +
          '<td><input class="input" data-p="name" value="' + e(name) + '"></td>' +
          '<td class="num"><input class="input num" data-p="qty" data-type="money" value="' + e(r.qty || '') + '"></td>' +
          '<td><input class="input" data-p="unit" value="' + e(unit) + '" style="min-width:70px"></td>' +
          '<td><input class="input num" data-p="date" value="' + e(r.date || '') + '" style="min-width:90px"></td>' +
          '<td><input class="input" data-p="party" value="' + e(r.party || '') + '"></td>' +
          '<td class="hint">' + e(spec) + '</td>' +
          '<td>' + (mat ? '<span class="badge b-ok">موجود</span>' : '<span class="badge b-warn">جدید</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  P.arrivalImport = function () {
    var body = '<div class="alert info"><div class="ico">i</div><div><span class="msg">' +
      'فایل <b>ASA (Excel/XML)</b>، <b>اکسل</b> یا <b>RDF</b> را انتخاب کنید. ردیف‌ها بر اساس <b>کد کالا</b> خوانده می‌شوند و قبل از ثبت قابل ویرایش‌اند.</span></div></div>' +
      '<div class="grid g-3">' +
      field('تاریخ ورود', dateInput('arr-date')) +
      field('اتصال به برگه سفارش', '<select class="select" id="arr-order">' + orderOptions('') + '</select>') +
      field('فایل ورودی', '<input type="file" id="arr-file" accept=".xlsx,.xls,.xml,.rdf,.RDF">') +
      '</div><div id="arr-preview"><div class="empty sm">فایلی انتخاب نشده است.</div></div>';
    var m = UI.modal({ title: 'واردات ورودی متریال', body: body, size: 'xwide',
      footer: '<button class="btn btn-primary" data-commit disabled>ثبت ورودی</button>' +
        '<button class="btn btn-ghost" data-cancel>بستن</button>',
      onOpen: function (api) { UI.initForm(api.body); } });
    var parsed = null;
    q('#arr-file', m.root).addEventListener('change', function () {
      var f = this.files[0];
      if (!f) return;
      q('#arr-preview', m.root).innerHTML = '<div class="empty sm">در حال خواندن…</div>';
      Store.importArrivals(f).then(function (res) {
        if (!res.ok) throw new Error(res.error || 'خطای خواندن');
        parsed = res;
        var rows = (res.rows || []).slice(0, 300);
        if (!rows.length) {
          q('#arr-preview', m.root).innerHTML = '<div class="alert warn"><div class="ico">!</div><div><span class="ttl">ردیف قابل خواندن پیدا نشد</span><span class="msg">' +
            e(res.note || 'این فایل داده ورودی ندارد.') + '</span></div></div>';
          return;
        }
        q('#arr-preview', m.root).innerHTML =
          '<div class="alert ok"><div class="ico">✓</div><div><span class="msg">' +
          U.toFa(rows.length) + ' ردیف خوانده شد. ' + e(res.note || '') +
          ' مقادیر را در جدول زیر کنترل/اصلاح کنید.</span></div></div>' + previewTable(rows);
        UI.initForm(m.root);
        q('[data-commit]', m.root).disabled = false;
      }).catch(function (err) {
        q('#arr-preview', m.root).innerHTML = '<div class="alert critical"><div class="ico">!</div><div><span class="msg">' + e(err.message) + '</span></div></div>';
      });
    });
    m.root.addEventListener('click', function (ev) {
      if (ev.target.closest('[data-cancel]')) return m.close();
      var b = ev.target.closest('[data-commit]');
      if (!b || !parsed) return;
      var out = [];
      qa('[data-prow]', m.root).forEach(function (tr) {
        var o = {};
        qa('[data-p]', tr).forEach(function (inp) {
          var k = inp.getAttribute('data-p');
          o[k] = k === 'qty' ? U.parseNum(inp.value) : inp.value.trim();
        });
        if (o.qty > 0 && (o.code || o.name)) out.push(o);
      });
      if (!out.length) { UI.toast('هیچ ردیف معتبری وجود ندارد', 'err'); return; }
      b.disabled = true;
      var oid = q('#arr-order', m.root).value;
      var ord = oid ? Store.byId('orders', oid) : null;
      Store.commitArrivals({
        rows: out, date: U.jStr(q('#arr-date', m.root).value),
        fileName: parsed.fileName || '',
        source: parsed.rdf ? 'RDF' : 'ASA/اکسل',
        orderId: oid || '', orderNo: ord ? ord.no : ''
      }).then(function (res) {
        if (!res.ok) throw new Error(res.error || 'خطای ثبت');
        UI.toast(res.message || 'ورودی ثبت شد', 'ok');
        Store.reload(function () { m.close(); refresh(); });
      }).catch(function (err) { UI.toast(err.message, 'err'); b.disabled = false; });
    });
  };

  P.arrivalManual = function () {
    var g = Store.get();
    var body = '<div class="grid g-3">' +
      field('تاریخ', dateInput('am-date')) +
      field('منبع', '<input class="input" id="am-src" value="دستی">') +
      field('شماره/فاکتور', '<input class="input" id="am-ref" value="">') +
      '</div><div class="grid g-2">' +
      field('این ورودی مربوط به کدام برگه سفارش است؟', '<select class="select" id="am-order">' + orderOptions('') + '</select>') +
      '<div class="field"><label>&nbsp;</label><button class="btn btn-sm" id="am-load">بارگذاری ردیف‌های سفارش</button></div>' +
      '</div><h3 class="sub-h">ردیف‌ها</h3>' +
      '<div class="tbl-wrap"><table class="tbl tbl-compact"><thead><tr>' +
      '<th>کد کالا</th><th>شرح متریال (خودکار)</th><th>مشخصات</th><th>واحد</th><th>مقدار</th><th></th></tr></thead>' +
      '<tbody id="am-rows"></tbody></table></div>' +
      '<button class="btn btn-sm" id="am-add" style="margin-top:8px">+ ردیف</button>' +
      '<div class="hint" style="margin-top:6px">کد کالا را بزنید؛ شرح، مشخصات و واحد خودکار پر می‌شود و فقط مقدار را وارد کنید.</div>';
    var m = UI.modal({ title: 'ثبت دستی ورودی', body: body, size: 'wide',
      footer: '<button class="btn btn-primary" data-ok>ثبت ورودی</button><button class="btn btn-ghost" data-cancel>بستن</button>',
      onOpen: function (api) { UI.initForm(api.body); } });
    var rows = [{ code: '', name: '', spec: '', unit: g.settings.defaultUnit || '', qty: '' }];

    function renderRows() {
      q('#am-rows', m.root).innerHTML = rows.map(function (r, i) {
        return '<tr data-arow="' + i + '">' +
          '<td><input class="input num" data-ar="code" value="' + e(r.code || '') + '" placeholder="کد کالا"></td>' +
          '<td><input class="input" data-ar="name" value="' + e(r.name || '') + '" placeholder="با کد خودکار پر می‌شود"></td>' +
          '<td><input class="input" data-ar="spec" value="' + e(r.spec || '') + '"></td>' +
          '<td><select class="select" data-ar="unit">' + opts(g.settings.units, r.unit, '—') + '</select></td>' +
          '<td class="num"><input class="input num" data-ar="qty" data-type="' + (Store.receiptQuantity ? 'decimal' : 'money') + '" inputmode="decimal" value="' + e(r.qty || '') + '"></td>' +
          '<td><button class="btn btn-xs btn-danger" data-ar-rm="' + i + '">×</button></td></tr>';
      }).join('');
      UI.initForm(m.root);
      qa('#am-rows [data-ar]', m.root).forEach(function (inp) {
        inp.addEventListener('change', function () {
          var tr = inp.closest('tr'), i = +tr.getAttribute('data-arow');
          var k = inp.getAttribute('data-ar');
          rows[i][k] = k === 'qty' && !Store.receiptQuantity ? U.parseNum(inp.value) : inp.value.trim();
          if (k === 'code') {
            var mat = Store.materialByCode(rows[i].code);
            if (mat) {
              rows[i].name = mat.name; rows[i].spec = mat.spec || ''; rows[i].unit = mat.unit || rows[i].unit;
              q('[data-ar="name"]', tr).value = rows[i].name;
              q('[data-ar="spec"]', tr).value = rows[i].spec;
              q('[data-ar="unit"]', tr).value = rows[i].unit || '';
            } else if (rows[i].code) {
              UI.toast('کد ' + rows[i].code + ' در فهرست مصالح نیست؛ شرح را دستی وارد کنید', 'warn');
            }
          }
        });
      });
      qa('[data-ar-rm]', m.root).forEach(function (b) {
        b.addEventListener('click', function () {
          rows.splice(+b.getAttribute('data-ar-rm'), 1);
          if (!rows.length) rows.push({ code: '', name: '', spec: '', unit: g.settings.defaultUnit || '', qty: '' });
          renderRows();
        });
      });
    }
    renderRows();
    q('#am-add', m.root).addEventListener('click', function () {
      rows.push({ code: '', name: '', spec: '', unit: g.settings.defaultUnit || '', qty: '' });
      renderRows();
    });
    q('#am-load', m.root).addEventListener('click', function () {
      var oid = q('#am-order', m.root).value;
      var o = oid ? Store.byId('orders', oid) : null;
      if (!o) { UI.toast('ابتدا یک برگه سفارش انتخاب کنید', 'warn'); return; }
      rows = (o.items || []).map(function (it) {
        return { code: it.code || '', name: it.name || '', spec: it.spec || '', unit: it.unit || '', qty: '' };
      });
      if (!rows.length) rows = [{ code: '', name: '', spec: '', unit: g.settings.defaultUnit || '', qty: '' }];
      renderRows();
      UI.toast('ردیف‌های سفارش ' + o.no + ' بارگذاری شد؛ فقط مقدار را وارد کنید', 'ok');
    });
    m.root.addEventListener('click', function (ev) {
      if (ev.target.closest('[data-cancel]')) return m.close();
      if (!ev.target.closest('[data-ok]')) return;
      var checked = rows;
      if (Store.receiptQuantity) {
        try {
          checked = rows.map(function (r, i) {
            if (String(r.qty).trim() === '') return r;
            return Object.assign({}, r, { qty: Store.receiptQuantity(r.qty, i + 1) });
          });
        } catch (error) { UI.toast(error.message, 'err'); return; }
      }
      var items = checked.filter(function (r) { return (r.code || r.name) && U.parseNum(r.qty) > 0; }).map(function (r) {
        var mat = Store.materialByCode(r.code) || Store.matchMaterial(r.name, r.spec, r.code);
        return { code: (mat && mat.code) || r.code || '', name: r.name || (mat && mat.name) || '',
          spec: r.spec || (mat && mat.spec) || '', unit: r.unit || (mat && mat.unit) || '',
          qty: U.parseNum(r.qty), dest: '' };
      });
      if (!items.length) { UI.toast('حداقل یک ردیف با کد/شرح و مقدار لازم است', 'err'); return; }
      var oid = q('#am-order', m.root).value;
      var ord = oid ? Store.byId('orders', oid) : null;
      if (oid && Store.validateArrival && !Store.validateArrival(ord, items)) return;
      items.forEach(function (it) {
        var m0 = (it.code && Store.materialByCode(it.code)) || Store.materialByName(it.name, it.spec);
        if (!m0) {
          Store.upsert('materials', {
            code: it.code || '', name: it.name || ('کالای ' + it.code), spec: it.spec || '',
            unit: it.unit || '', category: U.detectCategory(it.name)
          });
        } else if ((!m0.spec && it.spec) || (!m0.unit && it.unit) || (!m0.category && it.name)) {
          if (!m0.spec && it.spec) m0.spec = it.spec;
          if (!m0.unit && it.unit) m0.unit = it.unit;
          if (!m0.category && it.name) m0.category = U.detectCategory(it.name);
          Store.upsert('materials', m0);
        }
      });
      m.pendingArrivalId = m.pendingArrivalId || U.uid('ar');
      Store.upsert('arrivals', { id: m.pendingArrivalId,
        date: U.jStr(q('#am-date', m.root).value), source: q('#am-src', m.root).value.trim(),
        refNo: q('#am-ref', m.root).value.trim(), items: items,
        orderId: oid || '', orderNo: ord ? ord.no : ''
      });
      if (Store.saveState() === 'error') { UI.toast('ورودی ذخیره نشد؛ فرم باز است، دوباره تلاش کنید.', 'err'); return; }
      UI.toast(Store.saveState() === 'saved' ? 'ورودی ذخیره شد' : 'ورودی در صف ذخیره است', 'ok'); m.close(); refresh();
    });
  };

  /* ============================================================
     مصالح
     ============================================================ */
  P.materials = function () {
    var g = Store.get();
    var list = Store.getColl('materials').slice().sort(function (a, b) {
      return String(a.code || '').localeCompare(String(b.code || ''));
    });
    return '<div class="filters">' +
      '<input class="input" data-mq placeholder="جستجوی شرح یا کد" value="">' +
      '<div class="spacer"></div>' +
      '<button class="btn btn-sm" data-act="material-import">واردات Book1.xlsx</button>' +
      '<button class="btn btn-sm btn-primary" data-act="material-new">متریال جدید</button></div>' +
      card('فهرست مصالح (' + U.toFa(list.length) + ')',
        table(['کد', 'شرح', 'مشخصات', 'واحد', 'گروه', 'عملیات'],
          list.map(function (m) {
            return '<tr data-mat-row="' + m.id + '"><td class="num">' + e(m.code || '—') + '</td>' +
              '<td class="strong">' + e(m.name) + '</td><td>' + e(m.spec || '—') + '</td>' +
              '<td class="center">' + e(m.unit || '—') + '</td><td>' + e(m.category || '—') + '</td>' +
              '<td class="ops"><button class="btn btn-xs" data-mat-edit="' + m.id + '">ویرایش</button> ' +
              '<button class="btn btn-xs btn-danger" data-mat-del="' + m.id + '">حذف</button></td></tr>';
          })));
  };
  P.bindMaterials = function () {
    qa('[data-mat-edit]').forEach(function (b) {
      b.addEventListener('click', function () { materialDialog(b.getAttribute('data-mat-edit')); });
    });
    qa('[data-mat-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        UI.confirm('این متریال حذف شود؟', { danger: true }).then(function (yes) {
          if (yes) { Store.remove('materials', b.getAttribute('data-mat-del')); refresh(); }
        });
      });
    });
    var q1 = q('[data-mq]');
    if (q1) q1.addEventListener('input', function () {
      var v = U.norm(this.value);
      qa('[data-mat-row]').forEach(function (tr) {
        tr.style.display = !v || U.norm(tr.textContent).indexOf(v) >= 0 ? '' : 'none';
      });
    });
  };

  function materialDialog(id) {
    var g = Store.get();
    var m0 = id ? Store.byId('materials', id) : {};
    var body = '<div class="grid g-2">' +
      field('کد کالا', '<input class="input num" data-field="code" value="' + e(m0.code || '') + '">') +
      field('شرح متریال', '<input class="input" data-field="name" value="' + e(m0.name || '') + '">') +
      field('مشخصات', '<input class="input" data-field="spec" value="' + e(m0.spec || '') + '">') +
      field('واحد', '<select class="select" data-field="unit">' + opts(g.settings.units, m0.unit || g.settings.defaultUnit, '—') + '</select>') +
      field('گروه', '<select class="select" data-field="category">' + opts(g.settings.categories, m0.category, '—') + '</select>') +
      '</div>';
    var m = UI.modal({ title: id ? 'ویرایش متریال' : 'متریال جدید', body: body, size: 'wide',
      footer: '<button class="btn btn-primary" data-ok>ذخیره</button><button class="btn btn-ghost" data-cancel>بستن</button>' });
    m.root.addEventListener('click', function (ev) {
      if (ev.target.closest('[data-cancel]')) return m.close();
      if (!ev.target.closest('[data-ok]')) return;
      var o = UI.readForm(m.root);
      if (!o.name) { UI.toast('شرح متریال الزامی است', 'err'); return; }
      if (m0.id) Object.assign(m0, o); else o.id = U.uid('mt'), m0 = o;
      Store.upsert('materials', m0); if (Store.saveState() === 'error') { UI.toast('متریال ذخیره نشد؛ فرم باز است، دوباره تلاش کنید.', 'err'); return; } UI.toast(Store.saveState() === 'saved' ? 'متریال ذخیره شد' : 'متریال در صف ذخیره است', 'ok'); m.close(); refresh();
    });
  }
  P.newMaterial = function () { materialDialog(); };

  P.materialImport = function () {
    var body = '<div class="alert info"><div class="ico">i</div><div><span class="msg">' +
      'فایل Book1.xlsx (کاتالوگ ASA) را انتخاب کنید. کد، شرح، واحد و گروه خوانده می‌شود.</span></div></div>' +
      '<div class="field"><label>فایل</label><input type="file" id="mat-file" accept=".xlsx"></div>' +
      '<div id="mat-preview"><div class="empty sm">فایلی انتخاب نشده است.</div></div>';
    var m = UI.modal({ title: 'واردات کاتالوگ مصالح', body: body, size: 'xwide',
      footer: '<button class="btn btn-primary" data-commit disabled>ثبت مصالح</button>' +
        '<button class="btn btn-ghost" data-cancel>بستن</button>' });
    var payload = null;
    q('#mat-file', m.root).addEventListener('change', function () {
      var f = this.files[0];
      if (!f) return;
      q('#mat-preview', m.root).innerHTML = '<div class="empty sm">در حال خواندن…</div>';
      Store.importMaterials(f).then(function (res) {
        if (!res.ok) throw new Error(res.error || 'خطای خواندن');
        payload = res;
        q('#mat-preview', m.root).innerHTML =
          '<div class="alert ok"><div class="ico">✓</div><div><span class="msg">' +
          U.toFa((res.rows || []).length) + ' قلم خوانده شد.</span></div></div>' +
          table(['کد', 'شرح', 'واحد', 'گروه'], (res.rows || []).slice(0, 30).map(function (r) {
            return '<tr><td class="num">' + e(r.PartNo || r.code || '') + '</td><td>' + e(r.PartNoDsc || r.name || '') +
              '</td><td class="center">' + e(r.UntName || r.unit || '') + '</td><td>' + e(r.PartGrpDsc || r.category || '') + '</td></tr>';
          }), 'tbl-compact');
        q('[data-commit]', m.root).disabled = !(res.rows || []).length;
      }).catch(function (err) {
        q('#mat-preview', m.root).innerHTML = '<div class="alert critical"><div class="ico">!</div><div><span class="msg">' + e(err.message) + '</span></div></div>';
      });
    });
    m.root.addEventListener('click', function (ev) {
      if (ev.target.closest('[data-cancel]')) return m.close();
      var b = ev.target.closest('[data-commit]');
      if (!b || !payload) return;
      b.disabled = true;
      Store.commitMaterials(payload).then(function (res) {
        if (!res.ok) throw new Error(res.error || 'خطای ثبت');
        UI.toast(res.message || 'مصالح ثبت شد', 'ok'); m.close(); refresh();
      }).catch(function (err) { UI.toast(err.message, 'err'); b.disabled = false; });
    });
  };

  /* ============================================================
     تنظیمات
     ============================================================ */
  P.settings = function () {
    var g = Store.get();
    var body = '<h3 class="sub-h">۱) مشخصات</h3><div class="grid g-2">' +
      field('نام شرکت', '<input class="input" data-s="company.name" value="' + e(g.settings.company.name) + '">') +
      field('پروژه پیش‌فرض', '<input class="input" data-s="company.project" value="' + e(g.settings.company.project) + '">') +
      field('درخواست‌کننده پیش‌فرض', '<input class="input" data-s="defaultRequester" value="' + e(g.settings.defaultRequester) + '">') +
      field('واحد پیش‌فرض', '<select class="select" data-s="defaultUnit">' + opts(g.settings.units, g.settings.defaultUnit, '—') + '</select>') +
      field('پیشوند شماره سفارش', '<input class="input" data-s="numbering.order" value="' + e(g.settings.numbering.order) + '">') +
      '</div><h3 class="sub-h">۲) فهرست‌ها (با کاما جدا کنید)</h3>' +
      field('واحدها', '<textarea class="textarea" data-l="units">' + e((g.settings.units || []).join('، ')) + '</textarea>') +
      field('گروه‌ها', '<textarea class="textarea" data-l="categories">' + e((g.settings.categories || []).join('، ')) + '</textarea>') +
      field('مقصدها / محل مصرف', '<textarea class="textarea" data-l="destinations">' + e((g.settings.destinations || []).join('، ')) + '</textarea>') +
      '<h3 class="sub-h">۳) داده و پشتیبان</h3>' +
      '<div class="alert ' + (Store.isServer() ? 'ok' : 'warn') + '"><div class="ico">' + (Store.isServer() ? '✓' : '!') + '</div><div>' +
      '<span class="ttl">' + (Store.isServer() ? 'حالت پوشه مشترک — نسخه ' + U.toFa(Store.rev()) : 'حالت مرورگر') + '</span>' +
      '<span class="msg" id="set-datadir">' + e((g.__info || {}).dataDir || '') + '</span></div></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">' +
      '<button class="btn btn-sm" data-act="backup">پشتیبان روی دیسک</button>' +
      '<button class="btn btn-sm" data-act="open-data">باز کردن پوشه داده‌ها</button>' +
      '<button class="btn btn-sm" data-act="download-json">دریافت پشتیبان JSON</button>' +
      '<button class="btn btn-sm btn-danger" data-act="quit">بستن برنامه</button></div>';
    return card('تنظیمات', body, '<button class="btn btn-sm btn-primary" data-act="save-settings">ذخیره تنظیمات</button>');
  };
  P.bindSettings = function () {
    Store.dataInfo().then(function (r) {
      var el = q('#set-datadir'); if (el && r && r.dataDir) el.textContent = r.dataDir;
    }).catch(function () { });
    qa('[data-act="save-settings"]').forEach(function (b) {
      b.addEventListener('click', function () {
        var g = Store.get();
        qa('[data-s]').forEach(function (i) { UI.setPath(g.settings, i.getAttribute('data-s'), i.value.trim()); });
        qa('[data-l]').forEach(function (i) {
          g.settings[i.getAttribute('data-l')] = i.value.split(/[،,]/).map(function (x) { return x.trim(); }).filter(Boolean);
        });
        Store.save(true); UI.toast(Store.saveState() === 'error' ? 'تنظیمات ذخیره نشد؛ دوباره تلاش کنید.' : Store.saveState() === 'saved' ? 'تنظیمات ذخیره شد' : 'تنظیمات در صف ذخیره است', Store.saveState() === 'error' ? 'err' : 'ok');
      });
    });
  };

  global.Pages = P;
})(window);
