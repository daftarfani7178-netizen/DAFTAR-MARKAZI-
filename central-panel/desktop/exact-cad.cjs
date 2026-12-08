'use strict';
const { execFile } = require('node:child_process');
const { createHash, randomBytes } = require('node:crypto');
const path = require('node:path');
const { promisify } = require('node:util');
const { createCadContract } = require('../shared/exact-cad-contract.cjs');

const run = promisify(execFile);
const reader = path.join(__dirname, '.exact-cad-bin', 'exact-cad-reader.exe');
const contract = createCadContract();
const { planarNet } = require('../shared/planar-net.cjs');
const units = [0.001, 0.01, 1];
const safeText = (value, limit) => typeof value === 'string' && value.trim() && value.length <= limit && !/[\x00-\x1f]/.test(value);
const errorResult = code => ({ status: 'error', code });

function validateConnection(raw, requestId) {
  if (raw?.version !== 1 || raw.requestId !== requestId || raw.mode !== 'status' || raw.status !== 'ready'
    || !safeText(raw.cadVersion, 64) || !Number.isInteger(raw.insunits) || raw.insunits < 0)
    return errorResult('INVALID_RESPONSE');
  return { status: 'ready', drawing: raw.drawing, cadVersion: raw.cadVersion, insunits: raw.insunits };
}

function validateLiveResponse(raw, requestId, mode, openings = [], expectedSelection) {
  if (!raw || raw.requestId !== requestId || raw.mode !== mode || !Array.isArray(raw.entities)) throw Error('Wrong request');
  if (raw.areaResult === null) {
    raw = { ...raw };
    delete raw.areaResult;
  }
  const selection = createHash('sha256').update(JSON.stringify([raw.documentId, raw.insunits, raw.confirmedMetersPerUnit,
    raw.entities.map(e => [e.handle.toUpperCase(), e.type, e.area, e.length]).sort(),
    Array.isArray(raw.polygons) ? raw.polygons.map(p => [p.handle, p.elevation, p.points]).sort() : []
  ])).digest('hex');
  if (expectedSelection && selection !== expectedSelection) throw Error('CAD selection changed');
  let details;
  if (raw.status === 'done' && mode === 'area' && (raw.entities.length > 1 || openings.length)) {
    const ids = raw.entities.map(e => e.handle.toUpperCase());
    const selected = openings.map(h=>h.toUpperCase()).sort();
    if (new Set(ids).size !== ids.length || new Set(selected).size !== selected.length || selected.some(h=>!ids.includes(h))) throw Error('Wrong area identity');
    const native = raw.areaResult;
    if (native?.method === 'cad-boolean-net') {
      const { outerArea, openingArea, netArea, openingHandles } = native;
      if (![outerArea, openingArea, netArea].every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0)
        || !Array.isArray(openingHandles) || JSON.stringify([...openingHandles].sort()) !== JSON.stringify(selected)
        || Math.abs(outerArea - openingArea - netArea) > 1e-8 * Math.max(outerArea, 1e-6))
        throw Error('Inconsistent native area');
      const bounds = raw.entities.reduce((sum,e)=>{
        const role = selected.includes(e.handle.toUpperCase()) ? 'opening' : 'outer';
        sum[role] += e.area;
        return sum;
      },{outer:0,opening:0});
      if (outerArea > bounds.outer + 1e-8 * Math.max(bounds.outer, 1e-6)
        || openingArea > bounds.opening + 1e-8 * Math.max(bounds.opening, 1e-6)
        || (!selected.length && openingArea !== 0)) throw Error('Invalid native area bounds');
      details = native;
    } else {
      if (native !== undefined || !Array.isArray(raw.polygons) || raw.polygons.length !== raw.entities.length) throw Error('Missing polygon data');
      if (new Set(raw.polygons.map(p=>p.handle.toUpperCase())).size!==ids.length || raw.polygons.some(p=>!ids.includes(p.handle.toUpperCase()))) throw Error('Wrong polygon identity');
      for (const p of raw.polygons) {
        const a = planarNet([p]).netArea, e = raw.entities.find(e => e.handle.toUpperCase() === p.handle.toUpperCase());
        if (Math.abs(a - e.area) > 1e-8 * Math.max(1, a, e.area)) throw Error('Polygon area disagrees with CAD');
      }
      details = planarNet(raw.polygons, openings);
      raw = { ...raw, areaResult: { method:'planar-linear-net', handles:ids, netArea:details.netArea } };
    }
  }
  const r = contract.measure(raw, { requestId, mode, documentId: raw.documentId });
  const factor = r.metersPerUnit;
  const lines = mode === 'length' && r.status === 'done'
    ? [...new Map(raw.entities.map(e => [e.handle.toUpperCase(), { handle: e.handle.toUpperCase(), type: e.type, length: e.length * factor }])).values()]
    : undefined;
  return { ...r, drawing: raw.drawing, selection,
    ...(lines ? { lines } : {}),
    ...(mode==='area' && r.status==='done' ? { candidates: raw.entities.map(e=>({handle:e.handle.toUpperCase(),type:e.type,area:e.area*factor*factor})) } : {}),
    ...(details ? { outerArea: details.outerArea*factor*factor, openingArea:details.openingArea*factor*factor,
      openingHandles: openings.map(h=>h.toUpperCase()) } : {}) };
}

function createExactCad() {
  let current;
  async function query(mode, openings = []) {
    if (process.platform !== 'win32') return { error: errorResult('WINDOWS_ONLY') };
    if (current) return { error: errorResult('BUSY') };
    const requestId = randomBytes(16).toString('hex');
    const operation = new AbortController();
    current = operation;
    try {
      const args = [requestId, mode];
      if (openings.length) args.push(openings.map(h => h.toUpperCase()).join(','));
      const { stdout } = await run(reader, args, {
        shell: false, windowsHide: true, timeout: 10000, maxBuffer: 512 * 1024, signal: operation.signal,
      });
      const raw = JSON.parse(stdout);
      if (raw?.code) return { error: errorResult(raw.code) };
      if (typeof raw?.documentId !== 'string' || !/^[A-F0-9]{64}$/.test(raw.documentId) || !safeText(raw.drawing, 256))
        return { error: errorResult('INVALID_RESPONSE') };
      return { raw, requestId };
    } catch (error) {
      if (operation.signal.aborted) return { error: { status: 'cancelled' } };
      return { error: errorResult(error.code === 'ENOENT' ? 'READER_MISSING' : error.killed ? 'TIMEOUT' : 'READ_FAILED') };
    } finally {
      current = undefined;
    }
  }
  return {
    cancel() {
      current?.abort();
      return { status: 'cancelled' };
    },
    async probe() {
      const { raw, requestId, error } = await query('status');
      return error ?? validateConnection(raw, requestId);
    },
    async read(request) {
      const { mode, unitless, openings = [], selection } = request ?? {};
      if (!['length', 'area'].includes(mode) || (unitless !== undefined && !units.includes(unitless)) || !Array.isArray(openings) || openings.length > 64 || openings.some(h => typeof h !== 'string' || !/^[a-f0-9]{1,32}$/i.test(h)) || (mode !== 'area' && openings.length) || (selection !== undefined && (typeof selection !== 'string' || !/^[a-f0-9]{64}$/.test(selection))))
        return { status: 'error', code: 'INVALID_REQUEST' };
      const { raw, requestId, error } = await query(mode, openings);
      if (error) return error;
      if (raw.status === 'done' && raw.insunits === 0 && unitless === undefined)
        return { status: 'error', code: 'UNITLESS' };
      if (raw.insunits === 0 && unitless !== undefined) raw.confirmedMetersPerUnit = unitless;
      try {
        return validateLiveResponse(raw, requestId, mode, openings, selection);
      } catch (error) {
        const codes = { 'CAD selection changed': 'SELECTION_CHANGED', 'Noncoplanar polygons': 'NONCOPLANAR',
          'Self-intersecting polygon': 'SELF_INTERSECTION', 'Opening outside outer surface': 'OPENING_OUTSIDE' };
        return { status: 'error', code: codes[error.message] ?? 'INVALID_RESPONSE' };
      }
    },
  };
}
module.exports = { createExactCad, validateConnection, validateLiveResponse };
