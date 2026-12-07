'use strict';
const { execFile } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const path = require('node:path');
const { promisify } = require('node:util');
const { createCadContract } = require('../shared/exact-cad-contract.cjs');

const run = promisify(execFile);
const reader = path.join(__dirname, '.exact-cad-bin', 'exact-cad-reader.exe');
const contract = createCadContract();
const units = [0.001, 0.01, 1];

function createExactCad() {
  let current;
  return {
    cancel() {
      current?.abort();
      return { status: 'cancelled' };
    },
    async read(request) {
      const { mode, unitless } = request ?? {};
      if (!['length', 'area'].includes(mode) || (unitless !== undefined && !units.includes(unitless)))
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
        return { ...contract.measure(raw, { requestId, mode, documentId: raw.documentId }), drawing: raw.drawing };
      } catch {
        return { status: 'error', code: 'INVALID_RESPONSE' };
      }
    },
  };
}
module.exports = { createExactCad };
