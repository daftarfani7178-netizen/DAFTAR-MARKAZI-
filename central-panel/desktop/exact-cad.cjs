'use strict';
const { execFile } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const path = require('node:path');
const { promisify } = require('node:util');
const { createCadContract } = require('../shared/exact-cad-contract.cjs');

const run = promisify(execFile);
const reader = path.join(__dirname, '.exact-cad-bin', 'exact-cad-reader.exe');
const contract = createCadContract();
const { planarNet } = require('../shared/planar-net.cjs');
const units = [0.001, 0.01, 1];

function validateLiveResponse(raw, requestId, mode, openings = []) {
  if (!raw || raw.requestId !== requestId || raw.mode !== mode || !Array.isArray(raw.entities)) throw Error('Wrong request');
  let details;
  if (raw.status === 'done' && mode === 'area' && (raw.entities.length > 1 || openings.length)) {
    if (!Array.isArray(raw.polygons) || raw.polygons.length !== raw.entities.length) throw Error('Missing polygon data');
    const ids = raw.entities.map(e => e.handle.toUpperCase());
    if (new Set(ids).size !== ids.length || raw.polygons.some(p => !ids.includes(p.handle.toUpperCase()))) throw Error('Wrong polygon identity');
    for (const p of raw.polygons) {
      const a = planarNet([p]).netArea, e = raw.entities.find(e => e.handle.toUpperCase() === p.handle.toUpperCase());
      if (Math.abs(a - e.area) > 1e-8 * Math.max(1, a, e.area)) throw Error('Polygon area disagrees with CAD');
    }
    const result = planarNet(raw.polygons, openings);
    raw = { ...raw, areaResult: { method:'planar-linear-net', handles:ids, netArea:result.netArea } };
    details = result;
  }
  const r = contract.measure(raw, { requestId, mode, documentId: raw.documentId });
  const factor = r.metersPerUnit;
  return { ...r, drawing: raw.drawing,
    ...(details ? { outerArea: details.outerArea*factor*factor, openingArea:details.openingArea*factor*factor,
      openingHandles: openings.map(h=>h.toUpperCase()) } : {}) };
}

function createExactCad() {
  let current;
  return {
    cancel() {
      current?.abort();
      return { status: 'cancelled' };
    },
    async read(request) {
      const { mode, unitless, openings = [] } = request ?? {};
      if (!['length', 'area'].includes(mode) || (unitless !== undefined && !units.includes(unitless)) || !Array.isArray(openings) || openings.length > 64 || openings.some(h => typeof h !== 'string' || !/^[a-f0-9]{1,32}$/i.test(h)) || (mode !== 'area' && openings.length))
        return { status: 'error', code: 'INVALID_REQUEST' };
      if (process.platform !== 'win32') return { status: 'error', code: 'WINDOWS_ONLY' };
      if (current) return { status: 'error', code: 'BUSY' };
      const requestId = randomBytes(16).toString('hex');
      const operation = new AbortController();
      current = operation;
      let raw;
      try {
        const { stdout } = await run(reader, [requestId, mode], {
          shell: false, windowsHide: true, timeout: 10000, maxBuffer: 512 * 1024, signal: operation.signal,
        });
        raw = JSON.parse(stdout);
      } catch (error) {
        if (operation.signal.aborted) return { status: 'cancelled' };
        return { status: 'error', code: error.code === 'ENOENT' ? 'READER_MISSING' : error.killed ? 'TIMEOUT' : 'READ_FAILED' };
      } finally {
        current = undefined;
      }
      if (raw?.code) return { status: 'error', code: raw.code };
      if (typeof raw?.documentId !== 'string' || !/^[A-F0-9]{64}$/.test(raw.documentId)
        || typeof raw.drawing !== 'string' || /[\x00-\x1f]/.test(raw.drawing) || raw.drawing.length > 256)
        return { status: 'error', code: 'INVALID_RESPONSE' };
      if (raw.status === 'done' && raw.insunits === 0 && unitless === undefined)
        return { status: 'error', code: 'UNITLESS' };
      if (raw.insunits === 0 && unitless !== undefined) raw.confirmedMetersPerUnit = unitless;
      try {
        return validateLiveResponse(raw, requestId, mode, openings);
      } catch {
        return { status: 'error', code: 'INVALID_RESPONSE' };
      }
    },
  };
}
module.exports = { createExactCad, validateLiveResponse };
