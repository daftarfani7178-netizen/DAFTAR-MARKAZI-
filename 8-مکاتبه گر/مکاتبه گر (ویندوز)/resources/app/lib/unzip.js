'use strict';
/**
 * Minimal ZIP reader (stored + deflate). Zero dependencies — Node's zlib only.
 * Enough for .docx / .xlsx (which are plain ZIP containers).
 */
const zlib = require('zlib');

function findEOCD(buf) {
  const min = Math.max(0, buf.length - 0xffff - 22);
  for (let i = buf.length - 22; i >= min; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) return i;
  }
  return -1;
}

/**
 * @param {Buffer} buf
 * @returns {Array<{name:string, data:Buffer, method:number}>}
 */
function unzip(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 22) throw new Error('ZIP: فایل خیلی کوچک است');
  const eocd = findEOCD(buf);
  if (eocd < 0) throw new Error('ZIP: ساختار فایل معتبر نیست');

  const count = buf.readUInt16LE(eocd + 10);
  const cdOffset = buf.readUInt32LE(eocd + 16);
  const entries = [];
  let p = cdOffset;

  for (let i = 0; i < count; i++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) break;
    const flags = buf.readUInt16LE(p + 8);
    const method = buf.readUInt16LE(p + 10);
    const compSize = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const localOffset = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);

    if (localOffset + 30 <= buf.length && buf.readUInt32LE(localOffset) === 0x04034b50) {
      const lNameLen = buf.readUInt16LE(localOffset + 26);
      const lExtraLen = buf.readUInt16LE(localOffset + 28);
      const dataStart = localOffset + 30 + lNameLen + lExtraLen;
      const raw = buf.subarray(dataStart, dataStart + compSize);
      let data;
      if (method === 0) data = Buffer.from(raw);
      else if (method === 8) data = zlib.inflateRawSync(raw);
      else if (method === 12) data = zlib.inflateRawSync(raw); // bzip2 marker, try deflate
      else data = Buffer.alloc(0);
      entries.push({ name, data, method, flags });
    }
    p += 46 + nameLen + extraLen + commentLen;
  }

  if (!entries.length) throw new Error('ZIP: هیچ فایلی داخل بسته پیدا نشد');
  return entries;
}

function entryText(entries, name) {
  const e = entries.find((x) => x.name === name);
  return e ? e.data.toString('utf8') : null;
}

function replaceEntry(entries, name, data) {
  const e = entries.find((x) => x.name === name);
  if (!e) return false;
  e.data = Buffer.isBuffer(data) ? data : Buffer.from(String(data), 'utf8');
  return true;
}

module.exports = { unzip, entryText, replaceEntry };
