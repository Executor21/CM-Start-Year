'use strict';
// Builds data/pristine.json: the bytes of the original cm0102.exe 3.9.68 at every offset that one of
// this tool's changes can write (all options, extra patches, every start year, date-shift code,
// currency, resolutions, speed, No CD). The guard (src/core/guard.js) uses it so that the tool only
// writes where an exe still has the original bytes, or bytes that the tool itself would write.
// Usage: node tools/build-pristine.js <original cm0102.exe>
const fs = require('fs');
const path = require('path');
const sy = require('../src/cm0102-core/exe/core/startyear');
const pt = require('../src/cm0102-core/exe/core/patcher');

const exe = new Uint8Array(fs.readFileSync(process.argv[2]));
if (!sy.isV3968(exe)) throw new Error('not cm0102.exe 3.9.68');
const touched = new Set();
const note = (out) => { for (let i = 0; i < Math.min(out.length, exe.length); i++) if (out[i] !== exe[i]) touched.add(i); };
const copy = () => Uint8Array.from(exe);

for (const o of pt.OPTIONS) note(pt.setOption(copy(), o, true));
for (const id of Object.keys(pt.EXTERNAL)) note(pt.setExternal(copy(), id, true));
for (let y = sy.MIN_YEAR; y <= sy.MAX_YEAR; y++) {
  const rec = new Map(); const b = copy(); sy.writeYear(b, y, rec); sy.writeOldYears(b, y, rec); sy.writeTitles(b, y);
  for (const o of rec.keys()) touched.add(o);
  note(b);
}
{ const b = copy(); sy.addDateShift(b); note(b); }
{ const b = copy(); pt.setCurrency(b, 2.5); note(b); }
for (const [w, h] of pt.RESOLUTIONS) { const b = copy(); pt.setResolution(b, w, h); note(b); }
{ const b = copy(); pt.setSpeed(b, 1); note(b); for (let i = 0x5472cd; i < 0x5472d2; i++) touched.add(i); }
{ const b = copy(); pt.applyNoCd(b); note(b); }
{ note(pt.expand(copy())); for (const [o, h] of pt.P.addextraspaceheader) for (let i = 0; i < h.length / 2; i++) touched.add(o + i); }

// the database names: name places, the error-box label places and the label texts (CM Start Year 1.4)
const N = require('../src/cm0102-core/exe/data/names.json');
for (const list of Object.values(N.sites)) for (const [o] of list) for (let i = 0; i < 4; i++) touched.add(o + i);
for (const o of N.labels.sites) for (let i = 0; i < 4; i++) touched.add(o + i);
for (let o = N.labels.start; o < N.labels.end; o++) touched.add(o);

const offs = [...touched].filter(o => o < exe.length).sort((a, b) => a - b);
const ranges = [];
for (const o of offs) {
  const last = ranges[ranges.length - 1];
  if (last && last[0] + last[1].length / 2 === o) last[1] += exe[o].toString(16).padStart(2, '0');
  else ranges.push([o, exe[o].toString(16).padStart(2, '0')]);
}
fs.writeFileSync(path.join(__dirname, '..', 'data', 'pristine.json'), JSON.stringify({ note: 'bytes of the original cm0102.exe 3.9.68 where this tool can write', ranges }));
console.log('offsets', offs.length, 'ranges', ranges.length);
