'use strict';
// node --test test/dbnames.test.js
// Needs the original game: CM0102_EXE=<original cm0102.exe 3.9.68> (its Data folder next to it is the
// original database). CMSY_TEST_DB=<Data folder of another database> also runs the suggestions on that one.
// (The game's own load was run on the written exes in the Unicorn emulator of the CM 01/02 Bosman Edition
// tests: see README, "Database names".)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const dbn = require('../src/cm0102-core/exe/core/dbnames');
const pt = require('../src/cm0102-core/exe/core/patcher');
const N = require('../src/cm0102-core/exe/data/names.json');

const exePath = process.env.CM0102_EXE;
const EXE = exePath && fs.existsSync(exePath) ? new Uint8Array(fs.readFileSync(exePath)) : null;
const DATA = EXE ? path.join(path.dirname(exePath), fs.readdirSync(path.dirname(exePath)).find(f => /^data$/i.test(f)) || 'Data') : null;
const skip = EXE ? false : 'set CM0102_EXE to the original cm0102.exe 3.9.68';

const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
// bytes that differ, leaving out the area and the addresses of the error box texts
const LABEL_BYTES = new Set(N.labels.sites.flatMap(s => [s, s + 1, s + 2, s + 3]));
const diffOutside = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i] && (i < N.labels.start || i >= N.labels.end) && !LABEL_BYTES.has(i)) n++; return n; };

// the original database with some rows renamed, as a database of another era would have them
function renamedDb(db, renames) {
  const copy = {};
  for (const t of dbn.TABLES) copy[t] = { rows: db[t].rows.map(r => ({ ...r, name: renames[t] && renames[t][r.name] != null ? renames[t][r.name] : r.name })) };
  copy.nationName = db.nationName;
  return copy;
}

test('the original exe and database: every name is there, nothing to write', { skip }, () => {
  const a = dbn.analyse(EXE, dbn.readDatabase(DATA));
  assert.strictEqual(a.total, 1263);
  assert.strictEqual(a.missing, 0);
  assert.strictEqual(a.readable, true);
  assert.strictEqual(dbn.areaState(EXE), 'original');
  const ex = dbn.exeNames(EXE);
  assert.ok(ex.slots.every(s => s.writable && !s.changed));
});

test('label sites and name sites of the data match the exe', { skip }, () => {
  assert.deepStrictEqual(dbn.findLabelSites(EXE), N.labels.sites);
  for (const [name, list] of Object.entries(N.sites)) for (const [o, va] of list) {
    assert.strictEqual(u32(EXE, o), va);
    assert.strictEqual(dbn.textAt(EXE, dbn.vaToOffset(EXE, va)), name);
  }
});

test('renamed rows: suggestions, writing, reading back, original names again', { skip }, () => {
  const db = dbn.readDatabase(DATA);
  const renames = {
    nation: { Russia: 'USSR', Germany: 'Germany FR', 'Czech Republic': 'Czechoslovakia' },
    comp: { 'Belgian Fourth Division  A': 'Belgian Fourth Division A', 'English Conference': 'English Alliance Premier League' },
    club: { 'Atlético de Madrid': 'C. Atlético de Madrid' },
  };
  const other = renamedDb(db, renames);
  const a = dbn.analyse(EXE, other);
  const by = (n) => a.slots.find(s => s.original.includes(n));
  assert.strictEqual(by('Belgian Fourth Division  A').pick.name, 'Belgian Fourth Division A');
  assert.strictEqual(by('Belgian Fourth Division  A').pick.how, 'same');
  assert.strictEqual(by('Atlético de Madrid').pick.name, 'C. Atlético de Madrid');
  assert.strictEqual(by('Russia').pick.name, 'USSR');
  assert.strictEqual(by('Germany').pick.name, 'Germany FR');
  assert.strictEqual(by('English Conference').pick.name, 'English Alliance Premier League');
  assert.strictEqual(a.missing, 6);
  // each row given once
  const seen = new Set();
  for (const s of a.slots) if (!s.ok && s.dup == null) { const k = s.table + dbn.fold(s.pick.name); assert.ok(!seen.has(k), k); seen.add(k); }

  const picks = {};
  for (const s of a.slots) if (!s.ok && s.dup == null) picks[s.i] = s.pick.name;
  const w = dbn.writeNames(EXE, picks);
  assert.strictEqual(w.bytes.length, 0x8dc000);                 // expanded: the names go in the added part
  assert.strictEqual(dbn.areaState(w.bytes), 'ours');
  assert.ok(dbn.nickBlock(w.bytes));
  // in the original part only the addresses of the changed names change (and the expanded header)
  const changedSites = Object.keys(picks).reduce((n, i) => n + N.slots[i][1].reduce((m, x) => m + (N.sites[x] || []).length, 0), 0);
  const expanded = pt.expand(Uint8Array.from(EXE));
  let d = 0; for (let i = 0; i < EXE.length; i++) if (expanded[i] !== w.bytes[i]) d++;
  assert.ok(d > 0 && d <= changedSites * 4, 'changed ' + d);
  assert.strictEqual(dbn.analyse(w.bytes, other).missing, 0);
  // the error box texts are not touched
  for (const s of N.labels.sites) assert.strictEqual(u32(w.bytes, s), u32(EXE, s));
  for (let o = N.labels.start; o < N.labels.end; o++) assert.strictEqual(w.bytes[o], EXE[o]);
  // writing again keeps the names; one more name changes only that one
  const again = dbn.writeNames(w.bytes, {});
  assert.strictEqual(dbn.analyse(again.bytes, other).missing, 0);
  const russia = by('Russia').i;
  const one = dbn.writeNames(w.bytes, { [russia]: 'Russia' });
  assert.deepStrictEqual(dbn.exeNames(one.bytes).slots[russia].now, ['Russia']);
  assert.strictEqual(dbn.analyse(one.bytes, other).missing, 1);
  // original names: the exe equals the original outside the area
  const names = {}; N.slots.forEach(([, l], i) => { names[i] = l[0]; });
  const back = dbn.writeNames(w.bytes, names);
  for (let i = 0; i < EXE.length; i++) assert.strictEqual(back.bytes[i], expanded[i], 'offset 0x' + i.toString(16));
  assert.strictEqual(dbn.nickBlock(back.bytes), null);
  assert.strictEqual(dbn.analyse(back.bytes, db).missing, 0);
});

test('the database\'s own exe is the first suggestion', { skip }, () => {
  const db = dbn.readDatabase(DATA);
  const other = renamedDb(db, { nation: { Russia: 'USSR', Ukraine: 'Ukrainian SSR' } });
  // its maker's exe: Russia -> "Ukrainian SSR" (on purpose, to see it win over the place in the list)
  const maker = dbn.writeNames(EXE, { [N.slots.findIndex(s => s[1].includes('Russia'))]: 'Ukrainian SSR' }).bytes;
  const a = dbn.analyse(EXE, other, [{ name: 'maker.exe', bytes: maker }]);
  const s = a.slots.find(x => x.original.includes('Russia'));
  assert.strictEqual(s.pick.name, 'Ukrainian SSR');
  assert.strictEqual(s.pick.how, 'ref');
});

test('a row of a key the load does not check is never suggested', { skip }, () => {
  assert.ok(N.code.comp.includes('Northern Irish Group C'));
  const db = dbn.readDatabase(DATA);
  const other = renamedDb(db, { comp: { 'northern irish gold cup': 'Gold Cup of Ulster' } });
  const a = dbn.analyse(EXE, other);
  for (const s of a.slots) if (!s.ok && s.pick) assert.ok(!/^Northern Irish Group [A-D]$/.test(s.pick.name), s.pick.name);
});

test('another database (CMSY_TEST_DB): every missing name gets a row', { skip: skip || (!process.env.CMSY_TEST_DB && 'set CMSY_TEST_DB') }, () => {
  const other = dbn.readDatabase(process.env.CMSY_TEST_DB);
  const a = dbn.analyse(EXE, other);
  const picks = {};
  for (const s of a.slots) if (!s.ok && s.dup == null) { assert.ok(s.pick, s.original[0]); picks[s.i] = s.pick.name; }
  const w = dbn.writeNames(EXE, picks);
  assert.strictEqual(dbn.analyse(w.bytes, other).missing, 0);
});

test('names written by 1.4-1.6 (error box texts) are moved to the added part', { skip }, () => {
  const old = Uint8Array.from(EXE);
  const sig = 'CM Start Year names 1';
  for (let k = 0; k < sig.length; k++) old[N.labels.start + k] = sig.charCodeAt(k);
  old[N.labels.start + sig.length] = 0;
  assert.strictEqual(dbn.areaState(old), 'ours');
  const w = dbn.writeNames(old, {});
  for (let o = N.labels.start; o < N.labels.end; o++) assert.strictEqual(w.bytes[o], EXE[o]);
  assert.strictEqual(dbn.areaState(w.bytes), 'original');
});

test('a new name for one competition leaves the name of another alone (Belgian Third Division and Belgian Third Division A)', { skip }, () => {
  const first = (n) => N.slots.findIndex(([, list]) => list[0] === n), a = first('Belgian Third Division'), b = first('Belgian Third Division A');
  assert.ok(a >= 0 && b >= 0 && a !== b && N.slots[a][1].includes('Belgian Third Division A'));
  const w = dbn.writeNames(EXE, { [a]: 'Test League' }), names = dbn.exeNames(w.bytes);
  const site = N.sites['Belgian Third Division A'][0];
  assert.strictEqual(u32(w.bytes, site[0]), site[1]);
  const w2 = dbn.writeNames(w.bytes, { [b]: 'Other League' });
  assert.notStrictEqual(u32(w2.bytes, site[0]), site[1]);
  assert.strictEqual(u32(w2.bytes, N.sites['Belgian Third Division'][0][0]) !== N.sites['Belgian Third Division'][0][1], true);
  void names;
});

test('no address of a name is in the table of random numbers or inside other code', () => {
  const N = require('../src/cm0102-core/exe/data/names.json');
  for (const [at] of Object.values(N.sites).flat()) {
    assert.ok(at !== 0xc61dd, '0x4c61dd is code of ConmebolSeeding::update_for_new_season');
    assert.ok(at < 0x567000 || at % 4 === 0, '0x' + at.toString(16) + ' is not an aligned pointer');
  }
});
