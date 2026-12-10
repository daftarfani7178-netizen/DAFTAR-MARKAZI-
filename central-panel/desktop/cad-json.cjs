'use strict';
function decodeCadJson(buffer) {
  const prefix = buffer.subarray(0, 80).toString('ascii');
  const marker = /^\{"legacyEncoding":"ANSI_(125[0-8])",/.exec(prefix);
  const text = new TextDecoder(marker ? 'windows-' + marker[1] : 'utf-8', {fatal:true}).decode(buffer);
  const raw = JSON.parse(text.replace(/^\ufeff/, ''));
  if (marker && (!raw || (!raw.native && !raw.lines))) throw Error('Invalid legacy CAD file');
  return raw;
}
module.exports={decodeCadJson};
