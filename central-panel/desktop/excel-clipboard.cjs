'use strict';

function readExcelClipboard(xml, grid, destinationRow, destinationColumn, valuesOnly = false) {
  if (typeof xml !== 'string' || !xml || xml.length > 2 * 1024 * 1024 || /<!DOCTYPE|<!ENTITY/i.test(xml)) return null;

  const ns = 'urn:schemas-microsoft-com:office:spreadsheet';
  const document = new DOMParser().parseFromString(xml.replace(/\0+$/, ''), 'application/xml');
  const workbook = document.documentElement;
  if (workbook.localName !== 'Workbook' || workbook.namespaceURI !== ns) return null;
  const children = (parent, name) => Array.from(parent?.children || []).filter(node => node.localName === name && node.namespaceURI === ns);
  const child = (parent, name) => children(parent, name)[0];
  const attr = (node, name) => node?.getAttributeNS(ns, name) ?? null;
  const table = child(child(workbook, 'Worksheet'), 'Table');
  if (!table) return null;

  const rowCount = Number(attr(table, 'ExpandedRowCount'));
  const columnCount = Number(attr(table, 'ExpandedColumnCount'));
  if (!Number.isInteger(rowCount) || rowCount < 1 || rowCount > grid.R ||
      !Number.isInteger(columnCount) || columnCount < 1 || columnCount > grid.C) return null;

  const cells = Array.from({length: rowCount}, () => Array(columnCount).fill(''));
  const styles = {}, widths = {}, heights = {}, merges = [], occupied = new Set();
  const templates = new Map(children(child(workbook, 'Styles'), 'Style').map(style => [attr(style, 'ID'), style]));
  const baseStyle = templates.get('Default');
  const styleCache = new Map();
  const formulas = [];
  function cellStyle(id) {
    if (styleCache.has(id)) return styleCache.get(id);
    const template = templates.get(id);
    const result = {};
    const font = child(template, 'Font') || child(baseStyle, 'Font');
    const family = attr(font, 'FontName'), size = Math.round(Number(attr(font, 'Size')));
    if (family) result.font = family;
    if (size) result.size = size;
    if (attr(font, 'Bold') === '1') result.bold = true;
    if (attr(font, 'Italic') === '1') result.italic = true;
    const color = attr(font, 'Color'), fill = attr(child(template, 'Interior'), 'Color');
    if (/^#[0-9a-f]{6}$/i.test(color || '')) result.color = color;
    if (/^#[0-9a-f]{6}$/i.test(fill || '')) result.fill = fill;
    const alignment = child(template, 'Alignment') || child(baseStyle, 'Alignment');
    const horizontal = attr(alignment, 'Horizontal')?.toLowerCase();
    const vertical = attr(alignment, 'Vertical')?.toLowerCase();
    if (horizontal) result.align = horizontal;
    if (vertical) result.vertical = vertical === 'center' ? 'middle' : vertical;
    const direction = attr(alignment, 'ReadingOrder');
    if (direction === 'LeftToRight' || direction === 'RightToLeft') result.direction = direction === 'LeftToRight' ? 'ltr' : 'rtl';
    if (attr(alignment, 'WrapText') === '1') result.wrap = true;
    const numberFormat = attr(child(template, 'NumberFormat'), 'Format');
    const decimals = /^(#,#(?:#)?0|0)\.(0{1,2})$/.exec(numberFormat || '');
    if (numberFormat === 'Fixed' || numberFormat === 'Standard' || decimals) {
      result.format = 'number';
      result.decimals = decimals ? decimals[2].length : 2;
      result.thousands = numberFormat === 'Standard' || decimals?.[1].startsWith('#') === true;
    }
    const borders = child(template, 'Borders') || child(baseStyle, 'Borders');
    if (borders) result.borders = children(borders, 'Border')
      .filter(border => attr(border, 'LineStyle') !== 'None')
      .map(border => attr(border, 'Position')?.toLowerCase());
    styleCache.set(id, result);
    return result;
  }

  const pixels = points => Number(points) * 4 / 3;
  let c = 0;
  for (const column of children(table, 'Column')) {
    c = attr(column, 'Index') === null ? c : Number(attr(column, 'Index')) - 1;
    const span = Number(attr(column, 'Span'));
    if (!Number.isInteger(c) || !Number.isInteger(span) || c < 0 || span < 0 || c + span >= columnCount) return null;
    const width = pixels(attr(column, 'Width'));
    for (let i = 0; i <= span; i++, c++) if (width > 0) widths[c] = Math.max(40, Math.min(600, width));
  }

  let r = 0;
  for (const row of children(table, 'Row')) {
    r = attr(row, 'Index') === null ? r : Number(attr(row, 'Index')) - 1;
    if (!Number.isInteger(r) || r < 0 || r >= rowCount) return null;
    const height = pixels(attr(row, 'Height'));
    if (height > 0) heights[r] = Math.max(20, Math.min(300, height));
    c = 0;
    for (const cell of children(row, 'Cell')) {
      const index = attr(cell, 'Index');
      if (index !== null) c = Number(index) - 1;
      else while (occupied.has(r + ',' + c)) c++;
      const across = Number(attr(cell, 'MergeAcross')), down = Number(attr(cell, 'MergeDown'));
      if (![c, across, down].every(Number.isInteger) || c < 0 || across < 0 || down < 0 ||
          c + across >= columnCount || r + down >= rowCount) return null;
      for (let y = r; y <= r + down; y++) {
        for (let x = c; x <= c + across; x++) {
          const key = y + ',' + x;
          if (occupied.has(key)) return null;
          occupied.add(key);
        }
      }
      if (across || down) merges.push([r, c, r + down, c + across]);
      const data = child(cell, 'Data'), raw = data?.textContent ?? '', style = {...cellStyle(attr(cell, 'StyleID'))};
      if (attr(data, 'Type') === 'Number' && raw && Number.isFinite(Number(raw))) {
        cells[r][c] = String(Number(raw));
        style.numeric = true;
      } else {
        cells[r][c] = raw;
        if (attr(data, 'Type') === 'String' && /^\s*[=+\-\d]/.test(raw)) style.format = 'text';
      }
      styles[r + ',' + c] = style;
      const formula = attr(cell, 'Formula');
      if (formula && !valuesOnly) formulas.push({r, c, formula});
      c += across + 1;
    }
    r++;
  }

  // Only transplant formulas with precedents inside the copied range. An external
  // reference could silently compute a different result in the destination.
  let cachedFormulas = 0;
  const rowEnd = destinationRow + rowCount, columnEnd = destinationColumn + columnCount;
  for (const {r, c, formula} of formulas) {
    let supported = formula.startsWith('=') && formula.length <= 1000;
    const reference = /"(?:[^"]|"")*"|\bR(\[-?\d+\]|\d+)?C(\[-?\d+\]|\d+)?(?![\w[])/gi;
    const convert = (axis, current) => !axis ? current : axis[0] === '[' ? current + Number(axis.slice(1, -1)) : Number(axis) - 1;
    const translated = formula.replace(reference, (token, row, column) => {
      if (token.startsWith('"')) return token;
      const y = convert(row, destinationRow + r), x = convert(column, destinationColumn + c);
      if (y < destinationRow || y >= rowEnd || x < destinationColumn || x >= columnEnd) {
        supported = false;
        return '';
      }
      return (column && column[0] !== '[' ? '$' : '') + grid.col(x) +
        (row && row[0] !== '[' ? '$' : '') + (y + 1);
    });
    const syntax = translated.replace(/"(?:[^"]|"")*"|\$?[A-Z]{1,2}\$?[1-9]\d{0,3}|\b(?:SUM|COUNT|AVERAGE|MIN|MAX|ROUND|IF|SUMIF)(?=\s*\()/gi, '');
    if (!supported || /[^0-9.,eE+*/^():<>=\s%-]/.test(syntax)) {
      cachedFormulas++;
      continue;
    }
    cells[r][c] = translated;
    if (styles[r + ',' + c].format === 'text') delete styles[r + ',' + c].format;
  }
  return {cells, styles, merges, widths, heights, cachedFormulas};
}

module.exports = {readExcelClipboard};
