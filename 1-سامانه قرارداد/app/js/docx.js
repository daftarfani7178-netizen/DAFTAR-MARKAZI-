/* ============================================================
   docx.js — سازنده‌ی فایل Word با قالب رسمی شرکت بناسازان سیاح
   - کادر دور صفحه (pgBorders)
   - سرصفحه: جدول سه‌ستونه (پیمانکار و شماره | عنوان | لوگو)
   - پاورقی: شماره صفحه + کد سند
   - فونت: B Nazanin (متن) / B Titr (عنوان‌ها) — همانند فایل اصلی شرکت
   ============================================================ */
(function (global) {
  'use strict';

  var W_NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
    'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" ' +
    'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
    'xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';

  var FONT_BODY = 'B Nazanin';
  var FONT_TITLE = 'B Titr';
  var FONT_LATIN = 'Times New Roman';
  var DOC_CODE = 'CON -WI-001-00';

  var LINE = 276, AFTER = 100;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
  }

  function fonts(cs) {
    return '<w:rFonts w:ascii="' + FONT_LATIN + '" w:hAnsi="' + FONT_LATIN +
      '" w:cs="' + (cs || FONT_BODY) + '" w:hint="cs"/>';
  }

  /* ---------- ران با پشتیبانی از **بولد** و شکست خط ---------- */
  function runs(text, o) {
    o = o || {};
    var sz = o.sz || 24;
    var color = o.color ? '<w:color w:val="' + o.color + '"/>' : '';
    var base = fonts(o.font) +
      (o.bold ? '<w:b/><w:bCs/>' : '') +
      (o.italic ? '<w:i/><w:iCs/>' : '') +
      color +
      '<w:sz w:val="' + sz + '"/><w:szCs w:val="' + sz + '"/>' +
      (o.underline ? '<w:u w:val="single"/>' : '') +
      '<w:rtl/>';

    // [[...]] = متن لاتین/عددی که باید چپ‌به‌راست بماند
    var parts = String(text == null ? '' : text).split(/(\*\*[^*]+\*\*|\[\[[^\]]+\]\])/g);
    var out = '';
    parts.forEach(function (p) {
      if (!p) return;
      var isBold = /^\*\*[^*]+\*\*$/.test(p);
      var isLtr = /^\[\[[^\]]+\]\]$/.test(p);
      var t = isBold ? p.slice(2, -2) : (isLtr ? p.slice(2, -2) : p);
      var rpr = base.replace('<w:b/><w:bCs/>', (isBold || o.bold) ? '<w:b/><w:bCs/>' : '');
      if (isLtr) rpr = rpr.replace('<w:rtl/>', '<w:rtl w:val="0"/>');
      t.split('\n').forEach(function (line, i) {
        if (i > 0) out += '<w:r><w:rPr>' + rpr + '</w:rPr><w:br/></w:r>';
        if (line === '') return;
        out += '<w:r><w:rPr>' + rpr + '</w:rPr><w:t xml:space="preserve">' + esc(line) + '</w:t></w:r>';
      });
    });
    return out;
  }

  // در پاراگراف راست‌به‌چپ، left/right در ورد برعکس عمل می‌کند
  function jcVal(a) {
    if (a === 'right') return 'left';
    if (a === 'left') return 'right';
    return a || 'both';
  }

  // ترتیب عناصر pPr مطابق استاندارد OOXML
  function pPr(o) {
    o = o || {};
    var jc = jcVal(o.align);
    var s = '<w:pPr>';
    if (o.style) s += '<w:pStyle w:val="' + o.style + '"/>';
    if (o.keepNext) s += '<w:keepNext/>';
    if (o.borderBottom) s += '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="auto"/></w:pBdr>';
    if (o.shade) s += '<w:shd w:val="clear" w:color="auto" w:fill="' + o.shade + '"/>';
    s += '<w:bidi/>';
    s += '<w:spacing w:before="' + Math.round((o.before || 0) * (LINE / 276)) + '" w:after="' +
      Math.round((o.after === undefined ? AFTER : o.after) * (LINE / 276)) +
      '" w:line="' + (o.line || LINE) + '" w:lineRule="auto"/>';
    if (o.indent) s += '<w:ind w:right="' + o.indent + '" w:left="0"' + (o.hanging ? ' w:hanging="' + o.hanging + '"' : '') + '/>';
    s += '<w:jc w:val="' + jc + '"/>';
    s += '<w:rPr><w:rtl/></w:rPr></w:pPr>';
    return s;
  }

  function para(text, o) {
    o = o || {};
    return '<w:p>' + pPr(o) + runs(text, o) + '</w:p>';
  }

  function emptyPara(after) {
    return '<w:p>' + pPr({ after: after || 0 }) + '</w:p>';
  }

  function cellPara(text, o) {
    o = o || {};
    return '<w:p>' + pPr({ align: o.align || 'right', after: 0, line: 240 }) +
      runs(text, { bold: o.bold, sz: o.sz || 22, font: o.font }) + '</w:p>';
  }

  /* ---------- جدول ---------- */
  function table(b) {
    var widths = b.widths || [];
    var cols = (b.head ? b.head.length : (b.rows[0] || []).length);
    if (!widths.length) {
      for (var i = 0; i < cols; i++) widths.push(Math.round(100 / cols));
    }
    var grid = widths.map(function (w) {
      return '<w:gridCol w:w="' + Math.round(w * 94) + '"/>';
    }).join('');

    var borders = '<w:tblBorders>' +
      ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(function (s) {
        return '<w:' + s + ' w:val="single" w:sz="6" w:space="0" w:color="auto"/>';
      }).join('') + '</w:tblBorders>';

    var xml = '<w:tbl><w:tblPr><w:bidiVisual/>' +
      '<w:tblW w:w="5000" w:type="pct"/><w:jc w:val="center"/>' +
      borders + '<w:tblLayout w:type="fixed"/>' +
      '<w:tblCellMar><w:top w:w="30" w:type="dxa"/><w:left w:w="60" w:type="dxa"/>' +
      '<w:bottom w:w="30" w:type="dxa"/><w:right w:w="60" w:type="dxa"/></w:tblCellMar>' +
      '</w:tblPr>' +
      '<w:tblGrid>' + grid + '</w:tblGrid>';

    function row(cells, isHead, fill) {
      var r = '<w:tr><w:trPr><w:cantSplit/>' + (isHead ? '<w:tblHeader/>' : '') + '</w:trPr>';
      cells.forEach(function (c, i) {
        var w = widths[i] || Math.round(100 / cols);
        var shd = fill ? '<w:shd w:val="clear" w:color="auto" w:fill="' + fill + '"/>' : '';
        r += '<w:tc><w:tcPr><w:tcW w:w="' + Math.round(w * 94) + '" w:type="dxa"/>' + shd +
          '<w:vAlign w:val="center"/></w:tcPr>' +
          cellPara(c, {
            bold: isHead, sz: b.sz || 22,
            align: isHead ? 'center' : (b.aligns && b.aligns[i]) || 'right'
          }) +
          '</w:tc>';
      });
      return r + '</w:tr>';
    }

    if (b.head) xml += row(b.head, true, null);
    (b.rows || []).forEach(function (cells, ri) {
      var fill = (b.totalRow && ri === b.rows.length - 1) ? 'F2F2F2' : null;
      xml += row(cells, false, fill);
    });

    return xml + '</w:tbl>' + emptyPara(120);
  }

  function kvTable(rows, labelW) {
    var lw = labelW || 24;
    var xml = '<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="5000" w:type="pct"/>' +
      '<w:jc w:val="center"/><w:tblBorders>' +
      ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(function (s) {
        return '<w:' + s + ' w:val="single" w:sz="6" w:space="0" w:color="auto"/>';
      }).join('') + '</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr>' +
      '<w:tblGrid><w:gridCol w:w="' + Math.round(lw * 94) + '"/><w:gridCol w:w="' +
      Math.round((100 - lw) * 94) + '"/></w:tblGrid>';

    rows.forEach(function (r) {
      xml += '<w:tr><w:trPr><w:cantSplit/></w:trPr>' +
        '<w:tc><w:tcPr><w:tcW w:w="' + Math.round(lw * 94) + '" w:type="dxa"/>' +
        '<w:vAlign w:val="center"/></w:tcPr>' +
        cellPara(r[0], { bold: true, align: 'center' }) + '</w:tc>' +
        '<w:tc><w:tcPr><w:tcW w:w="' + Math.round((100 - lw) * 94) + '" w:type="dxa"/>' +
        '<w:vAlign w:val="center"/></w:tcPr>' + cellPara(r[1], { align: 'right' }) + '</w:tc></w:tr>';
    });
    return xml + '</w:tbl>' + emptyPara(120);
  }

  function signBlock(b) {
    var left = b.left || 'کارفرما';
    var right = b.right || 'پیمانکار';
    function side(title, lines) {
      var s = '<w:p>' + pPr({ align: 'center', after: 40 }) + runs(title, { bold: true, sz: 24 }) + '</w:p>';
      (lines || []).forEach(function (l) {
        s += '<w:p>' + pPr({ align: 'center', after: 20 }) + runs(l, { sz: 22 }) + '</w:p>';
      });
      s += '<w:p>' + pPr({ align: 'center', after: 0 }) + runs('امضاء و مهر', { sz: 22 }) + '</w:p>';
      s += '<w:p>' + pPr({ align: 'center', after: 0 }) + runs('...................................', { sz: 22 }) + '</w:p>';
      return s;
    }
    return '<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="5000" w:type="pct"/><w:jc w:val="center"/>' +
      '<w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/>' +
      '<w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders>' +
      '<w:tblLayout w:type="fixed"/></w:tblPr>' +
      '<w:tblGrid><w:gridCol w:w="4500"/><w:gridCol w:w="4500"/></w:tblGrid>' +
      '<w:tr><w:tc><w:tcPr><w:tcW w:w="4500" w:type="dxa"/></w:tcPr>' + side(left, b.leftLines) + '</w:tc>' +
      '<w:tc><w:tcPr><w:tcW w:w="4500" w:type="dxa"/></w:tcPr>' + side(right, b.rightLines) + '</w:tc></w:tr>' +
      '</w:tbl>' + emptyPara(120);
  }

  /* ---------- صفحه اول (روی جلد) ---------- */
  function cover(b) {
    var out = '';
    out += para('پروژه:  ' + (b.project || ''), { align: 'center', sz: 24, after: 240 });
    out += para('موضوع قرارداد:', { align: 'center', sz: 24, bold: true, after: 60 });
    out += para(b.subject || '', { align: 'center', sz: 28, bold: true, after: 280, line: 300 });
    out += para('کارفرما: ' + (b.employer || ''), { align: 'center', sz: 24, after: 160 });
    out += para('پیمانکار: ' + (b.contractor || ''), { align: 'center', sz: 24, after: 160 });
    out += para('شماره: ' + (b.no || ''), { align: 'center', sz: 24, after: 160 });
    out += para('تاریخ قرارداد: ' + (b.date || ''), { align: 'center', sz: 24, after: 160 });
    return out;
  }

  function blockXml(b) {
    switch (b.t) {
      case 'cover': return cover(b);
      case 'title':
        return para(b.text, { align: 'center', bold: true, sz: 32, after: 160, before: 100, font: FONT_TITLE });
      case 'subtitle':
        return para(b.text, { align: 'center', bold: true, sz: 26, after: 200 });
      case 'h':
        return para(b.text, { align: 'right', bold: true, sz: 24, before: 220, after: 100, underline: true, keepNext: true });
      case 'h2':
        return para(b.text, { align: 'right', bold: true, sz: 24, before: 120, after: 60, keepNext: true });
      case 'p':
        return para(b.text, { align: b.align || 'both', after: b.after === undefined ? 100 : b.after, bold: b.bold, sz: b.sz || 24 });
      case 'small':
        return para(b.text, { align: 'both', after: 60, sz: 22 });
      case 'note':
        return para(b.text, { align: 'both', after: 80, sz: 22, indent: 300 });
      case 'li':
        return para((b.level ? '–  ' : '•  ') + b.text, {
          align: 'both', after: 40, sz: 24,
          indent: 280 + (b.level ? 300 : 0)
        });
      case 'table': return table(b);
      case 'kv': return kvTable(b.rows, b.labelW);
      case 'sign': return signBlock(b);
      case 'spacer':
        return '<w:p>' + pPr({ after: 0 }) + runs('\u00A0', { sz: 2 }) + '</w:p>';
      case 'pagebreak':
        return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
      case 'hr':
        return '<w:p>' + pPr({ align: 'center', after: 100, borderBottom: true }) + '</w:p>';
      default:
        return b.text ? para(b.text, {}) : '';
    }
  }

  /* ---------- سرصفحه: جدول سه‌ستونه ---------- */
  function headerXml(opts) {
    var logo = '';
    if (opts.logo) {
      var cx = opts.logoW || 1150000, cy = opts.logoH || 1015000;
      logo = '<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0">' +
        '<wp:extent cx="' + cx + '" cy="' + cy + '"/><wp:effectExtent l="0" t="0" r="0" b="0"/>' +
        '<wp:docPr id="101" name="CompanyLogo"/>' +
        '<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
        '<pic:pic><pic:nvPicPr><pic:cNvPr id="101" name="logo.png"/><pic:cNvPicPr/></pic:nvPicPr>' +
        '<pic:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>' +
        '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm>' +
        '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic>' +
        '</a:graphicData></a:graphic></wp:inline></w:drawing></w:r>';
    }

    var bd = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(function (s) {
      return '<w:' + s + ' w:val="single" w:sz="12" w:space="0" w:color="auto"/>';
    }).join('');

    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:hdr ' + W_NS + '>' +
      '<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="10497" w:type="dxa"/>' +
      '<w:tblInd w:w="-331" w:type="dxa"/>' +
      '<w:tblBorders>' + bd + '</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr>' +
      '<w:tblGrid><w:gridCol w:w="2079"/><w:gridCol w:w="6429"/><w:gridCol w:w="1989"/></w:tblGrid>' +
      '<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="1300"/></w:trPr>' +
      '<w:tc><w:tcPr><w:tcW w:w="2079" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>' +
      cellPara('پیمانکار: ' + (opts.contractor || ''), { align: 'right', sz: 20 }) +
      emptyPara(0) +
      cellPara('شماره قرارداد: [[' + (opts.contractNo || '') + ']]', { align: 'right', sz: 20 }) +
      '</w:tc>' +
      '<w:tc><w:tcPr><w:tcW w:w="6429" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>' +
      '<w:p><w:pPr><w:bidi/><w:jc w:val="center"/><w:spacing w:after="0"/></w:pPr>' +
      runs(opts.headerTitle || 'قرارداد اجرا با پیمانکاران فرع', { bold: true, sz: 30, font: FONT_TITLE }) +
      '</w:p></w:tc>' +
      '<w:tc><w:tcPr><w:tcW w:w="1989" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>' +
      '<w:p><w:pPr><w:bidi/><w:jc w:val="center"/><w:spacing w:after="0"/></w:pPr>' + logo + '</w:p>' +
      '</w:tc></w:tr></w:tbl>' +
      '<w:p><w:pPr><w:bidi/><w:spacing w:after="0" w:line="120" w:lineRule="auto"/></w:pPr></w:p>' +
      '</w:hdr>';
  }

  /* ---------- پاورقی: شماره صفحه + کد سند ---------- */
  function footerXml() {
    var rpr = fonts() + '<w:sz w:val="20"/><w:szCs w:val="20"/><w:rtl/>';
    var fld = function (instr) {
      return '<w:r><w:rPr>' + rpr + '</w:rPr><w:fldChar w:fldCharType="begin"/></w:r>' +
        '<w:r><w:rPr>' + rpr + '</w:rPr><w:instrText xml:space="preserve"> ' + instr + ' </w:instrText></w:r>' +
        '<w:r><w:rPr>' + rpr + '</w:rPr><w:fldChar w:fldCharType="separate"/></w:r>' +
        '<w:r><w:rPr>' + rpr + '</w:rPr><w:t>1</w:t></w:r>' +
        '<w:r><w:rPr>' + rpr + '</w:rPr><w:fldChar w:fldCharType="end"/></w:r>';
    };
    var nob = '<w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/>' +
      '<w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders>';
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:ftr ' + W_NS + '>' +
      '<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="9922" w:type="dxa"/><w:tblInd w:w="0" w:type="dxa"/>' + nob +
      '<w:tblLayout w:type="fixed"/></w:tblPr>' +
      '<w:tblGrid><w:gridCol w:w="2000"/><w:gridCol w:w="5922"/><w:gridCol w:w="2000"/></w:tblGrid>' +
      '<w:tr>' +
      '<w:tc><w:tcPr><w:tcW w:w="2000" w:type="dxa"/></w:tcPr>' +
      '<w:p><w:pPr><w:bidi/><w:jc w:val="left"/><w:spacing w:after="0"/></w:pPr>' +
      '<w:r><w:rPr>' + fonts() + '<w:sz w:val="18"/><w:szCs w:val="18"/><w:rtl/></w:rPr>' +
      '<w:t xml:space="preserve">' + DOC_CODE + '</w:t></w:r>' +
      '</w:p></w:tc>' +
      '<w:tc><w:tcPr><w:tcW w:w="5922" w:type="dxa"/></w:tcPr>' +
      '<w:p><w:pPr><w:bidi/><w:jc w:val="center"/><w:spacing w:after="0"/></w:pPr>' +
      '<w:r><w:rPr>' + rpr + '</w:rPr><w:t xml:space="preserve">صفحه </w:t></w:r>' +
      fld('PAGE') +
      '<w:r><w:rPr>' + rpr + '</w:rPr><w:t xml:space="preserve"> از </w:t></w:r>' +
      fld('NUMPAGES') +
      '</w:p></w:tc>' +
      '<w:tc><w:tcPr><w:tcW w:w="2000" w:type="dxa"/></w:tcPr>' +
      '<w:p><w:pPr><w:bidi/><w:spacing w:after="0"/></w:pPr></w:p></w:tc>' +
      '</w:tr></w:tbl>' +
      '</w:ftr>';
  }

  function stylesXml() {
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:styles ' + W_NS + '>' +
      '<w:docDefaults><w:rPrDefault><w:rPr>' +
      '<w:rFonts w:ascii="' + FONT_LATIN + '" w:hAnsi="' + FONT_LATIN + '" w:cs="' + FONT_BODY + '"/>' +
      '<w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="en-US" w:bidi="fa-IR"/>' +
      '</w:rPr></w:rPrDefault>' +
      '<w:pPrDefault><w:pPr><w:bidi/><w:spacing w:after="100" w:line="276" w:lineRule="auto"/>' +
      '<w:jc w:val="both"/></w:pPr></w:pPrDefault></w:docDefaults>' +
      '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' +
      '<w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:tblPr>' +
      '<w:tblBorders><w:top w:val="single" w:sz="6" w:space="0" w:color="auto"/>' +
      '<w:left w:val="single" w:sz="6" w:space="0" w:color="auto"/>' +
      '<w:bottom w:val="single" w:sz="6" w:space="0" w:color="auto"/>' +
      '<w:right w:val="single" w:sz="6" w:space="0" w:color="auto"/>' +
      '<w:insideH w:val="single" w:sz="6" w:space="0" w:color="auto"/>' +
      '<w:insideV w:val="single" w:sz="6" w:space="0" w:color="auto"/>' +
      '</w:tblBorders></w:tblPr></w:style>' +
      '</w:styles>';
  }

  function settingsXml() {
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:settings ' + W_NS + '>' +
      '<w:zoom w:percent="100"/><w:bordersDoNotSurroundHeader/>' +
      '<w:defaultTabStop w:val="720"/><w:characterSpacingControl w:val="doNotCompress"/>' +
      '<w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat>' +
      '<w:themeFontLang w:val="en-US" w:bidi="fa-IR"/>' +
      '</w:settings>';
  }

  function build(opts) {
    LINE = opts.compact ? 252 : 276;
    AFTER = opts.compact ? 60 : 100;
    var blocks = opts.blocks || [];
    var body = blocks.map(blockXml).join('');

    // کادر دور صفحه + حاشیه‌های فایل اصلی شرکت
    var sectPr = '<w:sectPr>' +
      (opts.header === false ? '' : '<w:headerReference w:type="default" r:id="rId3"/>') +
      '<w:footerReference w:type="default" r:id="rId4"/>' +
      '<w:pgSz w:w="11906" w:h="16838"/>' +
      '<w:pgMar w:top="994" w:right="991" w:bottom="288" w:left="993" w:header="619" w:footer="510" w:gutter="0"/>' +
      '<w:pgBorders>' +
      '<w:top w:val="single" w:sz="18" w:space="0" w:color="auto"/>' +
      '<w:left w:val="single" w:sz="18" w:space="12" w:color="auto"/>' +
      '<w:bottom w:val="single" w:sz="18" w:space="0" w:color="auto"/>' +
      '<w:right w:val="single" w:sz="18" w:space="14" w:color="auto"/>' +
      '</w:pgBorders>' +
      '<w:cols w:space="708"/><w:bidi/><w:rtlGutter/>' +
      '<w:docGrid w:linePitch="360"/></w:sectPr>';

    var document = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document ' + W_NS + '><w:body>' + body + sectPr + '</w:body></w:document>';

    var hasLogo = !!opts.logo;

    var ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      (hasLogo ? '<Default Extension="png" ContentType="image/png"/>' : '') +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
      '<Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>' +
      (opts.header === false ? '' : '<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>') +
      '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>' +
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
      '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>' +
      '</Types>';

    var rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
      '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>' +
      '</Relationships>';

    var docRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>' +
      (opts.header === false ? '' : '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>') +
      '<Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>' +
      '</Relationships>';

    var now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    var core = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ' +
      'xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" ' +
      'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
      '<dc:title>' + esc(opts.title || 'قرارداد') + '</dc:title>' +
      '<dc:creator>' + esc(opts.creator || 'دفتر فنی') + '</dc:creator>' +
      '<dcterms:created xsi:type="dcterms:W3CDTF">' + now + '</dcterms:created>' +
      '<dcterms:modified xsi:type="dcterms:W3CDTF">' + now + '</dcterms:modified>' +
      '</cp:coreProperties>';

    var app = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" ' +
      'xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">' +
      '<Application>Contract Manager</Application></Properties>';

    var files = [
      { name: '[Content_Types].xml', data: ct },
      { name: '_rels/.rels', data: rootRels },
      { name: 'docProps/core.xml', data: core },
      { name: 'docProps/app.xml', data: app },
      { name: 'word/document.xml', data: document },
      { name: 'word/_rels/document.xml.rels', data: docRels },
      { name: 'word/styles.xml', data: stylesXml() },
      { name: 'word/settings.xml', data: settingsXml() },
      { name: 'word/footer1.xml', data: footerXml() }
    ];

    if (opts.header !== false) {
      files.push({ name: 'word/header1.xml', data: headerXml(opts) });
      files.push({
        name: 'word/_rels/header1.xml.rels',
        data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          (hasLogo ? '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/logo.png"/>' : '') +
          '</Relationships>'
      });
      if (hasLogo) files.push({ name: 'word/media/logo.png', data: opts.logo });
    }

    return ZIP.build(files);
  }

  global.DOCX = { build: build };
})(window);
