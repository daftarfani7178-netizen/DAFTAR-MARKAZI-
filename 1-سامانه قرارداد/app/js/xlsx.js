/* ============================================================
   xlsx.js — سازنده‌ی فایل Excel (xlsx) با شیت‌های راست‌به‌چپ،
   استایل، فرمول، ادغام سلول و تنظیمات چاپ — بدون کتابخانه‌ی خارجی
   ============================================================ */
(function (global) {
  'use strict';

  /* ---------- تعریف استایل‌ها ---------- */
  // فونت‌ها
  var FONTS = [
    '<font><sz val="10"/><name val="Tahoma"/><family val="2"/><charset val="178"/></font>',            // 0
    '<font><b/><sz val="10"/><name val="Tahoma"/><family val="2"/><charset val="178"/></font>',        // 1
    '<font><b/><sz val="14"/><name val="Tahoma"/><family val="2"/><charset val="178"/></font>',        // 2
    '<font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Tahoma"/><family val="2"/><charset val="178"/></font>', // 3
    '<font><sz val="8"/><name val="Tahoma"/><family val="2"/><charset val="178"/></font>',             // 4
    '<font><b/><sz val="11"/><name val="Tahoma"/><family val="2"/><charset val="178"/></font>',        // 5
    '<font><b/><sz val="12"/><name val="Tahoma"/><family val="2"/><charset val="178"/></font>',        // 6
    '<font><sz val="9"/><name val="Tahoma"/><family val="2"/><charset val="178"/></font>'              // 7
  ];

  // پرکننده‌ها
  var FILLS = [
    '<fill><patternFill patternType="none"/></fill>',                                                  // 0
    '<fill><patternFill patternType="gray125"/></fill>',                                               // 1
    '<fill><patternFill patternType="solid"><fgColor rgb="FFDDEBF7"/><bgColor indexed="64"/></patternFill></fill>', // 2 آبی روشن
    '<fill><patternFill patternType="solid"><fgColor rgb="FF1F4E79"/><bgColor indexed="64"/></patternFill></fill>', // 3 آبی تیره
    '<fill><patternFill patternType="solid"><fgColor rgb="FFFFF2CC"/><bgColor indexed="64"/></patternFill></fill>', // 4 زرد
    '<fill><patternFill patternType="solid"><fgColor rgb="FFE2EFDA"/><bgColor indexed="64"/></patternFill></fill>', // 5 سبز
    '<fill><patternFill patternType="solid"><fgColor rgb="FFFCE4E4"/><bgColor indexed="64"/></patternFill></fill>', // 6 قرمز
    '<fill><patternFill patternType="solid"><fgColor rgb="FFF2F2F2"/><bgColor indexed="64"/></patternFill></fill>', // 7 خاکستری
    '<fill><patternFill patternType="solid"><fgColor rgb="FFFFF9E6"/><bgColor indexed="64"/></patternFill></fill>'  // 8 کرم
  ];

  function bd(color) {
    return '<border><left style="thin"><color rgb="' + color + '"/></left>' +
      '<right style="thin"><color rgb="' + color + '"/></right>' +
      '<top style="thin"><color rgb="' + color + '"/></top>' +
      '<bottom style="thin"><color rgb="' + color + '"/></bottom><diagonal/></border>';
  }

  var BORDERS = [
    '<border><left/><right/><top/><bottom/><diagonal/></border>',                                     // 0
    bd('FF9DA9B5'),                                                                                    // 1
    '<border><left/><right/><top/><bottom style="medium"><color rgb="FF1F4E79"/></bottom><diagonal/></border>', // 2
    bd('FF1F4E79')                                                                                     // 3
  ];

  var NUMFMTS = [
    '<numFmt numFmtId="164" formatCode="#,##0"/>',
    '<numFmt numFmtId="165" formatCode="#,##0;[Red]-#,##0"/>',
    '<numFmt numFmtId="166" formatCode="0%"/>',
    '<numFmt numFmtId="167" formatCode="#,##0.00"/>',
    '<numFmt numFmtId="168" formatCode="#,##0.###"/>'
  ];

  // [font, fill, border, numFmt, hAlign, vAlign, wrap, indent]
  var XFS = [
    /* 0  default   */ [0, 0, 0, 0, 'right', 'center', 0],
    /* 1  title     */ [2, 0, 0, 0, 'center', 'center', 0],
    /* 2  subtitle  */ [1, 0, 0, 0, 'center', 'center', 0],
    /* 3  th        */ [3, 3, 1, 0, 'center', 'center', 1],
    /* 4  td        */ [0, 0, 1, 0, 'right', 'center', 1],
    /* 5  tdc       */ [0, 0, 1, 0, 'center', 'center', 1],
    /* 6  money     */ [0, 0, 1, 164, 'center', 'center', 0],
    /* 7  totalLbl  */ [1, 7, 1, 0, 'right', 'center', 1],
    /* 8  totalMoney*/ [1, 7, 1, 164, 'center', 'center', 0],
    /* 9  section   */ [1, 2, 1, 0, 'center', 'center', 1],
    /* 10 label     */ [1, 0, 1, 0, 'right', 'center', 1],
    /* 11 value     */ [0, 0, 1, 0, 'right', 'center', 1],
    /* 12 small     */ [4, 0, 1, 0, 'center', 'center', 1],
    /* 13 note      */ [0, 0, 0, 0, 'right', 'center', 1],
    /* 14 money2    */ [0, 0, 1, 167, 'center', 'center', 0],
    /* 15 sign      */ [1, 0, 0, 0, 'center', 'center', 0],
    /* 16 moneyNoB  */ [0, 0, 0, 164, 'center', 'center', 0],
    /* 17 pct       */ [0, 0, 1, 166, 'center', 'center', 0],
    /* 18 yellow    */ [1, 4, 1, 164, 'center', 'center', 0],
    /* 19 greenMoney*/ [1, 5, 1, 164, 'center', 'center', 0],
    /* 20 redMoney  */ [1, 6, 1, 164, 'center', 'center', 0],
    /* 21 th2       */ [1, 2, 1, 0, 'center', 'center', 1],
    /* 22 moneyBig  */ [6, 8, 1, 164, 'center', 'center', 0],
    /* 23 left      */ [0, 0, 1, 0, 'left', 'center', 1],
    /* 24 wrapNoB   */ [0, 0, 0, 0, 'right', 'center', 1],
    /* 25 labelL    */ [1, 0, 1, 0, 'center', 'center', 1],
    /* 26 input     */ [0, 8, 1, 0, 'center', 'center', 1],
    /* 27 inputMoney*/ [0, 8, 1, 164, 'center', 'center', 0],
    /* 28 thBig     */ [3, 3, 1, 0, 'center', 'center', 1],
    /* 29 tdcSmall  */ [7, 0, 1, 0, 'center', 'center', 1],
    /* 30 green     */ [1, 5, 1, 0, 'center', 'center', 1],
    /* 31 red       */ [1, 6, 1, 0, 'center', 'center', 1],
    /* 32 moneyGray */ [0, 7, 1, 164, 'center', 'center', 0],
    /* 33 qty       */ [0, 0, 1, 0, 'center', 'center', 0],
    /* 34 qtyInput  */ [0, 8, 1, 0, 'center', 'center', 0]
  ];

  var S = {
    DEF: 0, TITLE: 1, SUB: 2, TH: 3, TD: 4, TDC: 5, MONEY: 6, TOTALLBL: 7,
    TOTALMONEY: 8, SECTION: 9, LABEL: 10, VALUE: 11, SMALL: 12, NOTE: 13,
    MONEY2: 14, SIGN: 15, MONEYNOB: 16, PCT: 17, YELLOW: 18, GREENMONEY: 19,
    REDMONEY: 20, TH2: 21, MONEYBIG: 22, LEFT: 23, WRAPNOB: 24, LABELL: 25,
    INPUT: 26, INPUTMONEY: 27, THBIG: 28, TDCSMALL: 29, GREEN: 30, RED: 31, MONEYGRAY: 32,
    QTY: 33, QTYINPUT: 34
  };

  function stylesXml() {
    var xfs = XFS.map(function (x) {
      var numFmt = x[3] ? x[3] : 0;
      var attrs = ' numFmtId="' + numFmt + '" fontId="' + x[0] + '" fillId="' + x[1] + '" borderId="' + x[2] + '" xfId="0"';
      if (x[0]) attrs += ' applyFont="1"';
      if (x[1]) attrs += ' applyFill="1"';
      if (x[2]) attrs += ' applyBorder="1"';
      if (x[3]) attrs += ' applyNumberFormat="1"';
      attrs += ' applyAlignment="1"';
      return '<xf' + attrs + '><alignment horizontal="' + x[4] + '" vertical="' + x[5] +
        '" wrapText="' + (x[6] ? 1 : 0) + '" readingOrder="2"/></xf>';
    }).join('');

    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<numFmts count="' + NUMFMTS.length + '">' + NUMFMTS.join('') + '</numFmts>' +
      '<fonts count="' + FONTS.length + '">' + FONTS.join('') + '</fonts>' +
      '<fills count="' + FILLS.length + '">' + FILLS.join('') + '</fills>' +
      '<borders count="' + BORDERS.length + '">' + BORDERS.join('') + '</borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="' + XFS.length + '">' + xfs + '</cellXfs>' +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
      '<dxfs count="0"/></styleSheet>';
  }

  /* ---------- ابزار ---------- */
  function colName(n) { // 1 => A
    var s = '';
    while (n > 0) {
      var m = (n - 1) % 26;
      s = String.fromCharCode(65 + m) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  function xmlEsc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
  }

  function splitRef(ref) { // "B7" => {c:2, r:7}
    var m = /^([A-Z]+)(\d+)$/.exec(String(ref).toUpperCase());
    if (!m) return null;
    var col = 0;
    for (var i = 0; i < m[1].length; i++) col = col * 26 + (m[1].charCodeAt(i) - 64);
    return { c: col, r: +m[2] };
  }

  /* ---------- ساخت شیت ---------- */
  function sheetXml(sheet) {
    var rows = sheet.rows || [];
    var maxCol = 1, maxRow = rows.length;
    rows.forEach(function (r) { if (r && r.length > maxCol) maxCol = r.length; });

    // ابعاد
    var dim = 'A1:' + colName(maxCol) + Math.max(1, maxRow);

    var colsXml = '';
    if (sheet.cols && sheet.cols.length) {
      colsXml = '<cols>' + sheet.cols.map(function (c, i) {
        if (!c) return '';
        var w = typeof c === 'number' ? c : c.w;
        return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + (w || 10) +
          '" customWidth="1"/>';
      }).join('') + '</cols>';
    }

    var rowsXml = rows.map(function (row, ri) {
      var rIdx = ri + 1;
      var h = sheet.rowHeights && sheet.rowHeights[rIdx];
      var cells = (row || []).map(function (cell, ci) {
        if (cell === null || cell === undefined || cell === '') return '';
        var ref = colName(ci + 1) + rIdx;
        var style = S.DEF, val = cell, formula = null, type = null;

        if (typeof cell === 'object') {
          style = cell.s === undefined ? S.DEF : cell.s;
          val = cell.v;
          formula = cell.f;
          type = cell.t;
        }
        if (formula) {
          return '<c r="' + ref + '" s="' + style + '"><f>' + xmlEsc(formula) + '</f></c>';
        }
        if (val === null || val === undefined || val === '') {
          return style ? '<c r="' + ref + '" s="' + style + '"/>' : '';
        }
        if (typeof val === 'number' && isFinite(val)) {
          return '<c r="' + ref + '" s="' + style + '"><v>' + val + '</v></c>';
        }
        if (type === 'n') {
          return '<c r="' + ref + '" s="' + style + '"><v>' + Number(val) + '</v></c>';
        }
        return '<c r="' + ref + '" s="' + style + '" t="inlineStr"><is><t xml:space="preserve">' +
          xmlEsc(val) + '</t></is></c>';
      }).join('');

      var attrs = ' r="' + rIdx + '"';
      if (h) attrs += ' ht="' + h + '" customHeight="1"';
      if (!cells) return '<row' + attrs + '/>';
      return '<row' + attrs + '>' + cells + '</row>';
    }).join('');

    var merges = '';
    if (sheet.merges && sheet.merges.length) {
      merges = '<mergeCells count="' + sheet.merges.length + '">' +
        sheet.merges.map(function (m) { return '<mergeCell ref="' + m + '"/>'; }).join('') +
        '</mergeCells>';
    }

    var pane = '';
    if (sheet.freeze) {
      var f = splitRef(sheet.freeze);
      if (f) {
        var xSplit = f.c > 1 ? (f.c - 1) : 0;
        var ySplit = f.r > 1 ? (f.r - 1) : 0;
        var tl = colName(f.c) + f.r;
        var active = ySplit && xSplit ? 'bottomRight' : (ySplit ? 'bottomLeft' : 'topRight');
        pane = '<pane' + (xSplit ? ' xSplit="' + xSplit + '"' : '') +
          (ySplit ? ' ySplit="' + ySplit + '"' : '') +
          ' topLeftCell="' + tl + '" activePane="' + active + '" state="frozen"/>';
      }
    }

    var view = '<sheetView' + (sheet.rtl === false ? '' : ' rightToLeft="1"') +
      (sheet.gridlines ? '' : ' showGridLines="0"') +
      (sheet.selected ? ' tabSelected="1"' : '') +
      ' workbookViewId="0">' + pane + '</sheetView>';

    var orient = sheet.landscape ? 'landscape' : 'portrait';
    var paper = sheet.paper || 9; // A4

    var headerFooter = '';
    if (sheet.footer) {
      headerFooter = '<headerFooter><oddFooter>&amp;C' + xmlEsc(sheet.footer) + '</oddFooter></headerFooter>';
    }

    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' +
      '<dimension ref="' + dim + '"/>' +
      '<sheetViews>' + view + '</sheetViews>' +
      '<sheetFormatPr defaultRowHeight="' + (sheet.defaultRowHeight || 18) + '"/>' +
      colsXml +
      '<sheetData>' + rowsXml + '</sheetData>' +
      merges +
      '<printOptions horizontalCentered="1"/>' +
      '<pageMargins left="0.25" right="0.25" top="0.4" bottom="0.4" header="0.2" footer="0.2"/>' +
      '<pageSetup paperSize="' + paper + '" orientation="' + orient + '" fitToWidth="1" fitToHeight="0"/>' +
      headerFooter +
      '</worksheet>';
  }

  function build(opts) {
    var sheets = opts.sheets || [];
    if (!sheets.length) throw new Error('حداقل یک شیت لازم است');

    var contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      sheets.map(function (s, i) {
        return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ' +
          'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
      }).join('') +
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
      '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>' +
      '</Types>';

    var rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
      '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>' +
      '</Relationships>';

    var wbSheets = sheets.map(function (s, i) {
      return '<sheet name="' + xmlEsc(s.name || ('Sheet' + (i + 1))) + '" sheetId="' + (i + 1) +
        '" r:id="rId' + (i + 1) + '"/>';
    }).join('');

    var workbook = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<workbookPr/>' +
      '<bookViews><workbookView xWindow="0" yWindow="0" windowWidth="28800" windowHeight="16000"/></bookViews>' +
      '<sheets>' + wbSheets + '</sheets>' +
      '<calcPr calcId="171027" fullCalcOnLoad="1"/></workbook>';

    var wbRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      sheets.map(function (s, i) {
        return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>';
      }).join('') +
      '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      '</Relationships>';

    var now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    var core = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ' +
      'xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" ' +
      'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
      '<dc:title>' + xmlEsc(opts.title || 'صورت وضعیت') + '</dc:title>' +
      '<dc:creator>' + xmlEsc(opts.creator || 'دفتر فنی') + '</dc:creator>' +
      '<cp:lastModifiedBy>' + xmlEsc(opts.creator || 'دفتر فنی') + '</cp:lastModifiedBy>' +
      '<dcterms:created xsi:type="dcterms:W3CDTF">' + now + '</dcterms:created>' +
      '<dcterms:modified xsi:type="dcterms:W3CDTF">' + now + '</dcterms:modified>' +
      '</cp:coreProperties>';

    var app = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" ' +
      'xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">' +
      '<Application>Contract Manager</Application><DocSecurity>0</DocSecurity></Properties>';

    var files = [
      { name: '[Content_Types].xml', data: contentTypes },
      { name: '_rels/.rels', data: rootRels },
      { name: 'docProps/core.xml', data: core },
      { name: 'docProps/app.xml', data: app },
      { name: 'xl/workbook.xml', data: workbook },
      { name: 'xl/_rels/workbook.xml.rels', data: wbRels },
      { name: 'xl/styles.xml', data: stylesXml() }
    ];

    sheets.forEach(function (s, i) {
      files.push({ name: 'xl/worksheets/sheet' + (i + 1) + '.xml', data: sheetXml(s) });
    });

    return ZIP.build(files);
  }

  global.XLSX = { build: build, S: S, colName: colName };
})(window);
