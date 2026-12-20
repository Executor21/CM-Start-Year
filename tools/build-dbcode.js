'use strict';
// Builds data/dbcode/<id>.json.gz: the changes the maker of a database made to cm0102.exe 3.9.68 for it
// (code, texts, names, added sections), so that the tool can build that database's exe from the
// original exe and then add the user's own patches.
// Usage: node tools/build-dbcode.js <original cm0102.exe> <id> "<title>" <maker's exe> ["<credit>"]
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const [orig, id, title, makerExe, credit] = process.argv.slice(2);
const o = fs.readFileSync(orig), m = fs.readFileSync(makerExe);
const EXE_SIZE = 0x6dc000;
if (crypto.createHash('sha256').update(o).digest('hex') !== '0c78e7da6d0bcb4603fa179449bbe6d1b6b5e1c627a22c445d14d489bd9bff86') throw new Error('not the original exe');
// end of the last section in the file (a log some tools add after it is left out)
const pe = m.readUInt32LE(0x3c), n = m.readUInt16LE(pe + 6), sec = pe + 24 + m.readUInt16LE(pe + 20);
let end = 0;
for (let i = 0; i < n; i++) { const s = sec + i * 40; end = Math.max(end, m.readUInt32LE(s + 20) + m.readUInt32LE(s + 16)); }
const runs = [];
for (let i = 0; i < EXE_SIZE; i++) {
  if (m[i] === o[i]) continue;
  const last = runs[runs.length - 1];
  if (last && last[0] + last[1].length === i) last[1].push(m[i]);
  else if (last && i - (last[0] + last[1].length) <= 4) { for (let k = last[0] + last[1].length; k <= i; k++) last[1].push(m[k]); }
  else runs.push([i, [m[i]]]);
}
const out = {
  id, title, credit: credit || '', from: path.basename(makerExe), size: end,
  sha256: crypto.createHash('sha256').update(m.subarray(0, end)).digest('hex'),
  runs: runs.map(([a, b]) => [a, Buffer.from(b).toString('base64')]),
  tail: m.subarray(EXE_SIZE, end).toString('base64'),
};
const file = path.join(__dirname, '..', 'data', 'dbcode', id + '.json.gz');
fs.writeFileSync(file, zlib.gzipSync(JSON.stringify(out), { level: 9 }));
console.log(id, 'runs', runs.length, 'bytes', runs.reduce((s, r) => s + r[1].length, 0), 'tail', end - EXE_SIZE, '->', fs.statSync(file).size, 'B');
