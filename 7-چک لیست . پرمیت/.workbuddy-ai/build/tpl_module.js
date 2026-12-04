/* ============ قالب سفارشی: بارگذاری فرمت چک‌لیست / پرمیت ============ */
const TPL_LABELS = {
  "کارفرما": "کارفرما",
  "پروژه": "پروژه",
  "مشاور طراح": "مشاور طراح",
  "مشاور": "مشاور طراح",
  "دستگاه نظارت": "دستگاه نظارت",
  "نظارت": "دستگاه نظارت",
  "پیمانکار": "پیمانکار",
  "شماره قرارداد": "شماره قرارداد",
  "قرارداد": "شماره قرارداد",
  "تاریخ قرارداد": "تاریخ قرارداد",
  "موقعیت": "موقعیت",
  "نقشه/دستورکار": "نقشه/دستورکار",
  "نقشه / دستورکار": "نقشه/دستورکار"
};

const TPL = (function () {
  const dec = new TextDecoder();
  const enc = new TextEncoder();

  const unesc = s => String(s)
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (m, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(+d))
    .replace(/&amp;/g, "&");

  function colIndex(col) {
    let n = 0;
    for (let i = 0; i < col.length; i++) n = n * 26 + (col.charCodeAt(i) - 64);
    return n;
  }
  function colName(n) {
    let s = "";
    while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); }
    return s;
  }
  const nextCol = c => colName(colIndex(c) + 1);

  /* ---------- zip ---------- */
  async function unzipRaw(buf) {
    const dv = new DataView(buf);
    let eocd = -1;
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 70000); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error("فایل یک بستهٔ xlsx معتبر نیست");
    const count = dv.getUint16(eocd + 10, true);
    let off = dv.getUint32(eocd + 16, true);
    const out = [];
    for (let k = 0; k < count; k++) {
      if (dv.getUint32(off, true) !== 0x02014b50) break;
      const method = dv.getUint16(off + 10, true);
      const csize = dv.getUint32(off + 20, true);
      const nameLen = dv.getUint16(off + 28, true);
      const extraLen = dv.getUint16(off + 30, true);
      const cmtLen = dv.getUint16(off + 32, true);
      const lo = dv.getUint32(off + 42, true);
      const name = dec.decode(new Uint8Array(buf, off + 46, nameLen));
      const lnameLen = dv.getUint16(lo + 26, true);
      const lextraLen = dv.getUint16(lo + 28, true);
      const start = lo + 30 + lnameLen + lextraLen;
      out.push({ name, method, raw: new Uint8Array(buf, start, csize) });
      off += 46 + nameLen + extraLen + cmtLen;
    }
    return out;
  }

  async function inflate(u8) {
    if (typeof DecompressionStream === "undefined") throw new Error("این مرورگر از خواندن xlsx پشتیبانی نمی‌کند");
    const s = new Blob([u8]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(s).arrayBuffer());
  }

  async function readZip(buf) {
    const list = await unzipRaw(buf);
    const files = new Map();
    for (const e of list) files.set(e.name, e.method === 0 ? e.raw : await inflate(e.raw));
    return files;
  }

  /* ---------- xml ---------- */
  function texts(xml) {
    let out = "", re = /<t\b[^>]*>([\s\S]*?)<\/t>/g, m;
    while ((m = re.exec(xml))) out += unesc(m[1]);
    return out;
  }

  function parseShared(xml) {
    const arr = [];
    if (!xml) return arr;
    const re = /<si>([\s\S]*?)<\/si>/g;
    let m;
    while ((m = re.exec(xml))) arr.push(texts(m[1]));
    return arr;
  }

  function cellText(c, ss) {
    if (!c) return "";
    if (c.t === "s") {
      const v = (c.body.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
      return ss[+v] || "";
    }
    if (c.t === "inlineStr") return texts(c.body);
    const v = (c.body.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
    return v === undefined ? "" : unesc(v);
  }

  function parseRows(xml, ss) {
    const rows = [];
    const rowRe = /<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g;
    let m;
    while ((m = rowRe.exec(xml))) {
      const attrs = m[1] || "", body = m[2] || "";
      const num = +((attrs.match(/\br="(\d+)"/) || [])[1] || 0);
      if (!num) continue;
      const ht = (attrs.match(/\bht="([\d.]+)"/) || [])[1];
      const cells = [];
      const cellRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
      let cm;
      while ((cm = cellRe.exec(body))) {
        const ca = cm[1] || "", cb = cm[2] || "";
        const ref = (ca.match(/\br="([A-Z]+)(\d+)"/) || []);
        if (!ref[1]) continue;
        const c = {
          col: ref[1],
          s: (ca.match(/\bs="(\d+)"/) || [])[1] || null,
          t: (ca.match(/\bt="([^"]+)"/) || [])[1] || null,
          body: cb
        };
        c.text = cellText(c, ss);
        cells.push(c);
      }
      cells.sort((a, b) => colIndex(a.col) - colIndex(b.col));
      rows.push({ num, ht, attrs, cells, raw: m[0], dirty: false });
    }
    return rows;
  }

  function cellXml(col, num, style, value) {
    const ref = col + num;
    const s = style ? ' s="' + style + '"' : "";
    if (value === null || value === undefined || value === "") return '<c r="' + ref + '"' + s + "/>";
    if (typeof value === "number") return '<c r="' + ref + '"' + s + "><v>" + value + "</v></c>";
    return '<c r="' + ref + '"' + s + ' t="inlineStr"><is><t xml:space="preserve">' + esc(value) + "</t></is></c>";
  }

  function rowXml(row) {
    const attrs = (row.attrs || "").replace(/\br="\d+"/, "").trim();
    let head = '<row r="' + row.num + '"' + (attrs ? " " + attrs : "");
    if (row.ht && !/ht="/.test(attrs)) head += ' ht="' + row.ht + '" customHeight="1"';
    const cells = row.cells.map(c => cellXml(c.col, row.num, c.s, c.value !== undefined ? c.value : c.text));
    return head + ">" + cells.join("") + "</row>";
  }

  function shiftRow(row, delta) {
    const num = row.num + delta;
    const xml = row.raw
      .replace(/(<row\b[^>]*?)\br="\d+"/, '$1r="' + num + '"')
      .replace(/(<c\b[^>]*?)\br="([A-Z]+)\d+"/g, '$1r="$2' + num + '"');
    return { num, xml };
  }

  function parseMerges(xml) {
    const out = [];
    const re = /<mergeCell\b[^>]*ref="([A-Z]+\d+):([A-Z]+\d+)"/g;
    let m;
    while ((m = re.exec(xml))) {
      const a = m[1].match(/([A-Z]+)(\d+)/), b = m[2].match(/([A-Z]+)(\d+)/);
      out.push({ c1: a[1], r1: +a[2], c2: b[1], r2: +b[2], ref: m[1] + ":" + m[2] });
    }
    return out;
  }

  function mergeOwner(merges, col, row) {
    const ci = colIndex(col);
    for (const m of merges) {
      if (row >= m.r1 && row <= m.r2 && ci >= colIndex(m.c1) && ci <= colIndex(m.c2)) return m;
    }
    return null;
  }

  /* ---------- fill meta ---------- */
  function fillMeta(rows, merges, meta) {
    let n = 0;
    for (const row of rows) {
      for (const c of row.cells) {
        const t = (c.text || "").trim().replace(/\s*:\s*$/, "").replace(/\s+/g, " ");
        const key = TPL_LABELS[t];
        if (!key || !meta[key]) continue;
        let targetCol = nextCol(c.col);
        const own = mergeOwner(merges, targetCol, row.num);
        let targetRow = row.num, target = targetCol;
        if (own) { targetCol = own.c1; targetRow = own.r1; }
        const tr = rows.find(r => r.num === targetRow) || row;
        let cell = tr.cells.find(x => x.col === targetCol);
        if (!cell) {
          cell = { col: targetCol, s: c.s, t: null, body: "", text: "" };
          tr.cells.push(cell);
          tr.cells.sort((a, b) => colIndex(a.col) - colIndex(b.col));
        }
        cell.value = meta[key];
        cell.text = meta[key];
        tr.dirty = true;
        n++;
      }
    }
    return n;
  }

  /* ---------- main ---------- */
  async function generate(buf, opts) {
    const files = await readZip(buf);
    const wbXml = dec.decode(files.get("xl/workbook.xml") || new Uint8Array());
    const relsXml = dec.decode(files.get("xl/_rels/workbook.xml.rels") || new Uint8Array());
    let sheetPath = "xl/worksheets/sheet1.xml";
    const sm = wbXml.match(/<sheet\b[^>]*?r:id="([^"]+)"/);
    if (sm) {
      const rm = relsXml.match(new RegExp('<Relationship\\b[^>]*?Id="' + sm[1] + '"[^>]*?Target="([^"]+)"'));
      if (rm) sheetPath = rm[1].startsWith("/") ? rm[1].slice(1) : "xl/" + rm[1].replace(/^\.\//, "");
    }
    const sheetEntry = files.get(sheetPath);
    if (!sheetEntry) throw new Error("شیت اصلی فایل پیدا نشد");
    let sheetXml = dec.decode(sheetEntry);
    const ssXml = files.get("xl/sharedStrings.xml");
    const ss = parseShared(ssXml ? dec.decode(ssXml) : "");

    const rows = parseRows(sheetXml, ss);
    if (!rows.length) throw new Error("فایل خالی است");
    const merges = parseMerges(sheetXml);
    const metaFilled = fillMeta(rows, merges, opts.meta || {});

    let info = { metaLabels: metaFilled, items: 0, headerRow: null };

    if (opts.mode === "checklist") {
      // header row = the one containing ردیف
      let header = null, idxCol = null;
      for (const r of rows) {
        if (r.num > 30) break;
        const c = r.cells.find(x => (x.text || "").trim() === "ردیف");
        if (c) { header = r; idxCol = c.col; break; }
      }
      if (!header) throw new Error("سطر «ردیف» در فایل پیدا نشد؛ ساختار چک‌لیست شناسایی نشد");
      info.headerRow = header.num;

      let itemCol = null;
      const cand = header.cells.find(x => /موارد\s*کنترل/.test(x.text || ""));
      itemCol = cand ? cand.col : nextCol(idxCol);

      const isNum = t => /^\d+$/.test((t || "").trim());
      const after = rows.filter(r => r.num > header.num);
      let blockStart = 0, blockEnd = -1;
      const firstIdx = after.findIndex(r => isNum((r.cells.find(c => c.col === idxCol) || {}).text));
      if (firstIdx > -1) {
        blockStart = after[firstIdx].num;
        let last = blockStart;
        for (let i = firstIdx; i < after.length; i++) {
          const t = (after[i].cells.find(c => c.col === idxCol) || {}).text;
          if (isNum(t)) last = after[i].num; else break;
        }
        blockEnd = last;
      } else {
        blockStart = header.num + 1;
        blockEnd = header.num;
      }

      // choose the real item column (longest text among candidate + next)
      if (blockEnd >= blockStart) {
        const block = rows.filter(r => r.num >= blockStart && r.num <= blockEnd);
        const score = col => block.reduce((a, r) => a + ((r.cells.find(c => c.col === col) || {}).text || "").length, 0);
        const opts2 = [itemCol, nextCol(itemCol)].filter(Boolean);
        itemCol = opts2.sort((a, b) => score(b) - score(a))[0];
      }

      const tplRow = rows.find(r => r.num === blockStart) || rows.find(r => r.num === header.num + 1) ||
        { num: 0, ht: null, cells: [], attrs: "" };
      const baseCells = tplRow.cells.map(c => ({ col: c.col, s: c.s }));
      if (!baseCells.some(c => c.col === idxCol)) baseCells.push({ col: idxCol, s: null });
      if (!baseCells.some(c => c.col === itemCol)) baseCells.push({ col: itemCol, s: null });
      if (statusCol && !baseCells.some(c => c.col === statusCol)) baseCells.push({ col: statusCol, s: null });
      baseCells.sort((a, b) => colIndex(a.col) - colIndex(b.col));

      const statusHdr = header.cells.find(x => (x.text || "").trim() === "وضعیت");
      const statusCol = statusHdr ? statusHdr.col : null;

      const items = opts.items || [];
      const oldCount = Math.max(0, blockEnd - blockStart + 1);
      const delta = items.length - oldCount;

      const out = [];
      for (const r of rows) if (r.num < blockStart) out.push(r.dirty ? { num: r.num, xml: rowXml(r) } : { num: r.num, xml: r.raw });

      items.forEach((text, i) => {
        const num = blockStart + i;
        const cells = baseCells.map(c => {
          if (c.col === idxCol) return { col: c.col, s: c.s, value: i + 1 };
          if (c.col === itemCol) return { col: c.col, s: c.s, value: text };
          if (statusCol && c.col === statusCol) return { col: c.col, s: c.s, value: (opts.done || []).indexOf(i + 1) > -1 ? "✔" : "" };
          return { col: c.col, s: c.s, value: "" };
        });
        out.push({ num, xml: rowXml({ num, ht: tplRow.ht, attrs: tplRow.attrs, cells }) });
      });

      for (const r of rows) {
        if (r.num > blockEnd) out.push(shiftRow(r, delta));
      }

      const body = "<sheetData>" + out.map(o => o.xml).join("") + "</sheetData>";
      sheetXml = sheetXml.replace(/<sheetData>[\s\S]*?<\/sheetData>/, body);
      if (!/<sheetData>/.test(sheetXml)) sheetXml = sheetXml.replace("</worksheet>", body + "</worksheet>");

      // merges below the block
      if (delta !== 0) {
        sheetXml = sheetXml.replace(/(<mergeCell\b[^>]*?ref=")([A-Z]+)(\d+):([A-Z]+)(\d+)(")/g, (all, p1, c1, r1, c2, r2, p6) => {
          const n1 = +r1 > blockEnd ? +r1 + delta : +r1;
          const n2 = +r2 > blockEnd ? +r2 + delta : +r2;
          return p1 + c1 + n1 + ":" + c2 + n2 + p6;
        });
      }

      // dimension
      const lastRow = out.reduce((a, o) => Math.max(a, o.num), 1);
      const lastCol = out.length
        ? (out[out.length - 1].xml.match(/r="([A-Z]+)\d+"/g) || []).map(x => x.replace(/[^A-Z]/g, "")).sort((a, b) => colIndex(b) - colIndex(a))[0] || "A"
        : "A";
      sheetXml = sheetXml.replace(/<dimension\b[^>]*ref="[^"]*"/, '<dimension ref="A1:' + lastCol + lastRow + '"');

      info.items = items.length;
      info.itemCol = itemCol;
      info.indexCol = idxCol;
    } else {
      // permit / form: only meta + dirty rows
      const out = rows.map(r => r.dirty ? { num: r.num, xml: rowXml(r) } : { num: r.num, xml: r.raw });
      const body = "<sheetData>" + out.map(o => o.xml).join("") + "</sheetData>";
      sheetXml = sheetXml.replace(/<sheetData>[\s\S]*?<\/sheetData>/, body);
    }

    if (opts.dryRun) return { info };

    files.set(sheetPath, enc.encode(sheetXml));

    const list = [];
    for (const [name, data] of files) list.push({ name, data });
    return { blob: XLSX.zip(list), info };
  }

  return { generate };
})();
