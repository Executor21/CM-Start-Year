'use strict';
// Builds data/original.json: the original bytes of every place a start-year change (any year
// MIN_YEAR..MAX_YEAR) writes, taken from the untouched cm0102.exe 3.9.68 (SHA-256 checked).
// Bytes of Tapani's space maker and Euro fix are left out (general fixes, kept when going back to 2001).
// Usage: node tools/build-original.js <path to original cm0102.exe>
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const sy = require('../src/cm0102-core/exe/core/startyear');
const PATCHES = require('../src/cm0102-core/exe/data/patches.json');

const exe = fs.readFileSync(process.argv[2]);
const sha = crypto.createHash('sha256').update(exe).digest('hex');
if (sha !== sy.PRISTINE_SHA256) { console.error('Not the original cm0102.exe 3.9.68 (SHA-256 ' + sha + ')'); process.exit(1); }

const keep = new Set();
for (const name of ['tapanispacemaker', 'tapanieurofix'])
  for (const [o, h] of PATCHES[name]) for (let i = 0; i < h.length / 2; i++) keep.add(o + i);

const touched = new Set();
for (let y = sy.MIN_YEAR; y <= sy.MAX_YEAR; y++) {
  const b = Uint8Array.from(exe);
  if (y !== sy.BASE_YEAR) { sy.writeYear(b, y); sy.writeOldYears(b, y); }
  sy.writeTitles(b, y);
  for (let i = 0; i < b.length; i++) if (b[i] !== exe[i] && !keep.has(i)) touched.add(i);
}
const pos = [...touched].sort((a, b) => a - b);
const ranges = [];
for (const p of pos) {
  const last = ranges[ranges.length - 1];
  if (last && last.end === p) { last.end++; } else ranges.push({ start: p, end: p + 1 });
}
const out = { source: 'cm0102.exe 3.9.68, SHA-256 ' + sha, ranges: ranges.map(r => [r.start, exe.subarray(r.start, r.end).toString('hex')]) };
fs.writeFileSync(path.join(__dirname, '..', 'data', 'original.json'), JSON.stringify(out));
console.log(ranges.length + ' ranges, ' + pos.length + ' bytes');
