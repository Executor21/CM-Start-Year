'use strict';
// Builds data/names.json, what the "Database names" part needs from the untouched cm0102.exe 3.9.68:
//   slots   the 1,263 names the game looks up at every load (set_key_ids 0x601a40; "index.cpp 5809" when a
//           database has no row with one of a slot's names), [table, [names]] in the game's order
//   sites   for each of those names, the file offsets of the 4-byte addresses that point at its text, with
//           the address there in the original: [[offset, address], ...]
//   labels  the file offsets of the 1,234 texts that the error box names (PUSH before CALL 0x60d780) and the
//           area that holds those texts, which the tool takes for the new names
//   si      the names of the original database (Data of 3.9.68), per table in row order (clubs with nation),
//           used to see which row of another database took the place of an original row
// Usage: node tools/build-names.js <original cm0102.exe> <original Data folder> <CM Database Tool src/core>
// (slots and sites come from CM Database Tool 3.0.18's gamekeys.ts and keysites.ts, made from the same exe.)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const sy = require('../src/cm0102-core/exe/core/startyear');
const dbn = require('../src/cm0102-core/exe/core/dbnames');

const [exePath, dataDir, dbtool] = process.argv.slice(2);
const exe = fs.readFileSync(exePath);
const sha = crypto.createHash('sha256').update(exe).digest('hex');
if (sha !== sy.PRISTINE_SHA256) { console.error('Not the original cm0102.exe 3.9.68 (SHA-256 ' + sha + ')'); process.exit(1); }

const tsValue = (file, name) => {
  const t = fs.readFileSync(path.join(dbtool, file), 'utf8');
  const m = t.match(new RegExp('export const ' + name + '[^=]*=\\s*(.*?);\\s*$', 'm'));
  return JSON.parse(m[1]);
};
const slots = tsValue('gamekeys.ts', 'KEY_SLOTS');
const keySites = tsValue('keysites.ts', 'KEY_SITES');
const u32 = (o) => exe.readUInt32LE(o);

const sites = {};
for (const [, names] of slots) for (const n of names) {
  if (sites[n]) continue;
  sites[n] = (keySites[n] || []).map(o => [o, u32(o)]);
  for (const [o, va] of sites[n]) {
    const t = dbn.textAt(exe, dbn.vaToOffset(exe, va));
    if (t !== n) throw new Error('site ' + o + ' of ' + n + ' points at ' + t);
  }
}

// labels of the error box
const labelSites = dbn.findLabelSites(exe);
const vas = [...new Set(labelSites.map(u32))].sort((a, b) => a - b);
const start = dbn.vaToOffset(exe, vas[0]);
const lastOff = dbn.vaToOffset(exe, vas[vas.length - 1]);
let end = lastOff; while (exe[end] !== 0) end++; end++;
end = (end + 3) & ~3;
// texts in the area that something else points at stay where they are
const labelSet = new Set(labelSites);
const starts = new Set(vas);
const protect = [];
for (let o = 0; o + 4 <= exe.length; o++) {
  const v = exe.readUInt32LE(o);
  if (starts.has(v) && !labelSet.has(o)) {
    const off = dbn.vaToOffset(exe, v); let e = off; while (exe[e] !== 0) e++;
    if (!protect.some(([a]) => a === off)) protect.push([off, e + 1 - off]);
  }
}
protect.sort((a, b) => a[0] - b[0]);

// Names of set_key_ids that the load does not check (the "code" keys, e.g. Northern Irish Group A to D):
// a row with one of them is taken by that key, so it cannot stand in for a missing name.
// The chains: PUSH name, then (a few bytes on) CALL 0x951c50 (compare) in the parts of set_key_ids for each table.
const CHAINS = { colour: [0x603800, 0x604278], nation: [0x60d810, 0x60efd0], continent: [0x604278, 0x604347],
  comp: [0x60efd0, 0x6115e0], award: [0x6115e0, 0x6146b0], club: [0x6146b0, 0x61f000] };
const code = {};
for (const [t, [a, e]] of Object.entries(CHAINS)) {
  const seen = new Set();
  for (let o = a - 0x400000; o < e - 0x400000; o++) {
    if (exe[o] !== 0x68) continue;
    let call = false;
    for (let k = 5; k <= 12 && !call; k++) call = exe[o + k] === 0xe8 && ((o + k + 5 + 0x400000 + exe.readInt32LE(o + k + 1)) >>> 0) === 0x951c50;
    if (!call) continue;
    const n = dbn.textAt(exe, dbn.vaToOffset(exe, u32(o + 1)));
    if (n) seen.add(n);
  }
  const inSlots = new Set(slots.filter(([st]) => st === t).flatMap(([, l]) => l.map(dbn.fold)));
  const other = new Set(slots.filter(([st]) => st !== t).flatMap(([, l]) => l.map(dbn.fold)));
  code[t] = [...seen].filter(n => !inSlots.has(dbn.fold(n)) && !other.has(dbn.fold(n)));
  const lost = [...inSlots].filter(n => ![...seen].some(x => dbn.fold(x) === n));
  if (lost.length) throw new Error(t + ': names of the slots not found in the chain: ' + lost.slice(0, 5));
}

// names of the original database
const db = dbn.readDatabase(dataDir);
const si = {};
for (const t of dbn.TABLES) si[t] = db[t].rows.map(r => (t === 'club' ? [r.name, db.nationName(r.nation)] : r.name));

const out = { exe: sha, slots, sites, code, labels: { sites: labelSites, start, end, protect }, si };
fs.writeFileSync(path.join(__dirname, '..', 'data', 'names.json'), JSON.stringify(out));
console.log('code', Object.entries(code).map(([t, l]) => t + ' ' + l.length).join(', '));
console.log('slots', slots.length, 'names', Object.keys(sites).length, 'label sites', labelSites.length,
  'area', start.toString(16), end.toString(16), end - start, 'protected', protect.length, protect.map(([o, n]) => exe.toString('latin1', o, o + n - 1)).join(', '));
