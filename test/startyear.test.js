'use strict';
// node --test test/startyear.test.js
// Needs the original cm0102.exe 3.9.68: set CM0102_EXE=<path> (else the exe tests are skipped).
// test/fixtures/cm0102patcher-2.33-reference.txt holds, for every year 1950-2100 but 2001, the bytes that
// CM0102Patcher 2.33's own YearChanger.ApplyYearChangeToExe (C#, run with .NET 8) writes into that exe.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const sy = require('../src/cm0102-core/exe/core/startyear');
const PATCHES = require('../src/cm0102-core/exe/data/patches.json');
const OTHER = require('./fixtures/other-patches.json');

const exePath = process.env.CM0102_EXE;
const EXE = exePath && fs.existsSync(exePath) ? new Uint8Array(fs.readFileSync(exePath)) : null;
const skip = EXE ? false : 'set CM0102_EXE to the original cm0102.exe 3.9.68';

function apply(buf, list) { for (const [o, h] of list) Buffer.from(h, 'hex').forEach((v, i) => { buf[o + i] = v; }); }
function same(a, b) { return Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0; }
function diff(a, b) { const out = []; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) out.push(i.toString(16) + ':' + b[i].toString(16).padStart(2, '0')); return out.join(','); }

test('the exe is the original 3.9.68', { skip }, () => {
  assert.strictEqual(crypto.createHash('sha256').update(EXE).digest('hex'), sy.PRISTINE_SHA256);
  assert.deepStrictEqual(sy.inspect(EXE), { ok: true, year: 2001, dateShift: false, keepHistory: false, longAgoRight: true, firstWorldCupRight: true, seasonsRight: true, titles: { short: '01/02', long: '2001/02' }, size: EXE.length });
});

test('writeYear writes exactly what CM0102Patcher 2.33 writes, every year', { skip }, () => {
  const ref = fs.readFileSync(path.join(__dirname, 'fixtures', 'cm0102patcher-2.33-reference.txt'), 'utf8').trim().split('\n');
  assert.strictEqual(ref.length, 150);
  for (const line of ref) {
    const [y, size, d] = line.split(' ');
    const b = Uint8Array.from(EXE);
    sy.writeYear(b, Number(y));
    assert.strictEqual(String(b.length), size);
    assert.strictEqual(diff(EXE, b), d || '', 'year ' + y);
  }
});

test('2001 on the original changes nothing', { skip }, () => {
  const r = sy.setStartYear(EXE, 2001);
  assert.strictEqual(r.changedBytes, 0);
  assert.ok(same(r.bytes, EXE));
});

test('every year goes back to the original, and changes do not stack', { skip }, () => {
  const direct = new Map();
  for (let y = sy.MIN_YEAR; y <= sy.MAX_YEAR; y++) direct.set(y, sy.setStartYear(EXE, y).bytes);
  // before 2001 the change also adds Tapani's space maker and Euro fix; those stay
  const tapani = Uint8Array.from(EXE);
  apply(tapani, PATCHES.tapanispacemaker);
  apply(tapani, PATCHES.tapanieurofix);
  for (let y = sy.MIN_YEAR; y <= sy.MAX_YEAR; y++) {
    const b = direct.get(y);
    assert.strictEqual(sy.currentYear(b), y);
    assert.ok(same(sy.setStartYear(b, 2001).bytes, y < 2001 ? tapani : EXE), 'back from ' + y);
  }
  for (const from of [1950, 1989, 1991, 1993, 1994, 1997, 1999, 2000, 2003, 2012, 2019, 2025, 2100])
    for (let to = sy.MIN_YEAR; to <= sy.MAX_YEAR; to++) {
      const want = from < 2001 && to >= 2001 ? sy.setStartYear(tapani, to).bytes : direct.get(to);
      assert.ok(same(sy.setStartYear(direct.get(from), to).bytes, want), from + ' -> ' + to);
    }
});

test('season texts', { skip }, () => {
  const b = sy.setStartYear(EXE, 2025).bytes;
  assert.deepStrictEqual(sy.titles(b), { short: '25/26', long: '2025/26' });
  const n = sy.setStartYear(EXE, 2025, { titles: false }).bytes;
  assert.deepStrictEqual(sy.titles(n), { short: '01/02', long: '2001/02' });
  assert.strictEqual(sy.currentYear(n), 2025);
});

test('an exe from CM0102Patcher with its date shift: the shift is taken out', { skip }, () => {
  for (const y of [2005, 2012, 2025]) {
    const b = Uint8Array.from(EXE);
    sy.writeYear(b, y);                          // CM0102Patcher "new method": year ...
    apply(b, PATCHES.datecalcpatch);             // ... plus the hooks that move the dates
    apply(b, PATCHES.datecalcpatchjumps);
    apply(b, PATCHES.comphistory_datecalcpatch);
    assert.strictEqual(sy.inspect(b).dateShift, true);
    const r = sy.setStartYear(b, 2010);
    assert.strictEqual(r.removedDateShift, true);
    assert.strictEqual(r.fromYear, y);
    assert.strictEqual(sy.inspect(r.bytes).dateShift, false);
    assert.ok(same(r.bytes, sy.setStartYear(EXE, 2010).bytes), 'from ' + y);
    assert.ok(same(sy.setStartYear(b, 2001).bytes, EXE));
  }
});

test('other patches in the same places are kept', { skip }, () => {
  const b = Uint8Array.from(EXE);
  const fixes = OTHER.bugfixes.filter(([o]) => o < EXE.length);   // the rest needs an expanded exe
  assert.ok(fixes.length >= 5);
  apply(b, fixes);
  const withFix = Uint8Array.from(b);
  const y = sy.setStartYear(b, 2010).bytes;
  for (const [o, h] of fixes) assert.strictEqual(Buffer.from(y.subarray(o, o + h.length / 2)).toString('hex'), h);
  assert.ok(same(sy.setStartYear(y, 2001).bytes, withFix));
});

test('refuses other files and years', { skip }, () => {
  assert.throws(() => sy.setStartYear(new Uint8Array(100), 2010), /3\.9\.68/);
  assert.throws(() => sy.setStartYear(EXE, 1949), /year/);
  assert.throws(() => sy.setStartYear(EXE, 2101), /year/);
  assert.deepStrictEqual(sy.inspect(new Uint8Array(10)), { ok: false });
});

test('keepHistory: date-shift code without the competition history hook', { skip }, () => {
  const a = sy.setStartYear(EXE, 2016, { dateShift: true }).bytes;
  const b = sy.setStartYear(EXE, 2016, { dateShift: true, keepHistory: true }).bytes;
  assert.strictEqual(sy.inspect(a).keepHistory, false);
  assert.strictEqual(sy.inspect(b).keepHistory, true);
  assert.strictEqual(sy.inspect(b).dateShift, true);
  // the hook bytes are the only difference
  const hookBytes = new Set();
  for (const [o, h] of PATCHES.comphistory_datecalcpatch) for (let i = 0; i < h.length / 2; i++) hookBytes.add(o + i);
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) assert.ok(hookBytes.has(i) || (i >= 0x566f29 && i < 0x566f32), 'byte ' + i.toString(16));
  assert.ok(sy.removeDateShift(Uint8Array.from(b)) === undefined);
  const c = Uint8Array.from(b); sy.removeDateShift(c);
  assert.ok(!sy.hasDateShift(c).any);
});

test('shiftHistory skips nothing by itself; COMP_HISTORY names the three competition files', () => {
  const ds = require('../src/core/datashift');
  assert.deepStrictEqual(ds.COMP_HISTORY, ['club_comp_history.dat', 'nation_comp_history.dat', 'staff_comp_history.dat']);
});

test('before 2001 the "long ago" of the transfer lists moves with the year, from 2001 on it stays', { skip }, () => {
  const plan = require('../src/core/plan');
  assert.deepStrictEqual(sy.longAgo(EXE), [1997, 1997]);
  for (const o of sy.LONG_AGO) assert.strictEqual(EXE[o - 1], 0x68);             // push 1997
  for (const [y, want] of [[1950, 1946], [1970, 1966], [1980, 1976], [1996, 1992], [2000, 1996], [2001, 1997], [2012, 1997]]) {
    const b = sy.setStartYear(EXE, y).bytes;
    assert.deepStrictEqual(sy.longAgo(b), [want, want], 'year ' + y);
    assert.ok(sy.inspect(b).longAgoRight);
    assert.deepStrictEqual(sy.longAgo(sy.setStartYear(b, 2001).bytes), [1997, 1997]);
  }
  // an exe of CM Start Year 2.7 (no fix yet): Apply with the same year writes only the two numbers
  const old = sy.setStartYear(EXE, 1980).bytes;
  for (const o of sy.LONG_AGO) { old[o] = 0xcd; old[o + 1] = 0x07; }
  assert.strictEqual(sy.inspect(old).longAgoRight, false);
  const r = plan.patchExe(old, { year: 1980, yearMode: 'only', titles: true });
  assert.strictEqual(r.done.length, 1);
  assert.deepStrictEqual(r.skipped, []);
  assert.ok(same(r.bytes, sy.setStartYear(EXE, 1980).bytes));
  assert.deepStrictEqual(plan.patchExe(r.bytes, { year: 1980, yearMode: 'only', titles: true }).done, []);
  // other numbers there (another patch) are not written over
  const foreign = Uint8Array.from(old); foreign[sy.LONG_AGO[0]] = 0x11;
  const f = plan.patchExe(foreign, { year: 1980, yearMode: 'only', titles: true });
  assert.deepStrictEqual(f.done, []);
  assert.strictEqual(f.skipped.length, 1);
});

test('before 2001 the first season with fixtures and the first qualifiers move with the year', { skip }, () => {
  const plan = require('../src/core/plan');
  const u16 = (b, o) => b[o] | (b[o + 1] << 8);
  const read = (b) => [sy.FIXTURES_FROM, ...sy.QUALIFIERS].map(o => u16(b, o));   // fixtures, Europe, South America, Asia
  assert.deepStrictEqual(read(EXE), [1980, 2004, 2004, 2004]);
  assert.strictEqual(Buffer.from(EXE.subarray(sy.FIXTURES_FROM - 7, sy.FIXTURES_FROM)).toString('hex'), '6681bf30110000');   // cmp word [edi+0x1130]
  for (const o of sy.QUALIFIERS) assert.strictEqual(EXE[o - 1], 0xb8);   // mov eax, 2004
  for (const [y, want] of [[1950, [1950, 1952, 1952, 1952]], [1965, [1965, 1968, 1968, 1968]], [1970, [1970, 1972, 1972, 1972]], [1976, [1976, 1976, 1976, 1976]],
    [1977, [1977, 1980, 1980, 1980]], [1979, [1979, 1980, 1980, 1980]], [1980, [1980, 1980, 1980, 1980]], [1990, [1980, 1992, 1992, 1992]],
    [1997, [1980, 2000, 2000, 2000]], [2000, [1980, 2000, 2000, 2000]], [2001, [1980, 2004, 2004, 2004]], [2002, [1980, 2004, 2004, 2004]]]) {
    const b = sy.setStartYear(EXE, y).bytes;
    assert.deepStrictEqual(read(b), want, 'year ' + y);
    assert.deepStrictEqual(read(sy.setStartYear(b, 2001).bytes), [1980, 2004, 2004, 2004]);
  }
  for (let y = sy.MIN_YEAR; y < 2001; y++) {
    const b = sy.setStartYear(EXE, y).bytes, rec = new Map(), own = new Map();
    assert.ok(sy.inspect(b).seasonsRight);
    assert.ok(u16(b, sy.FIXTURES_FROM) <= y, 'fixtures ' + y);
    for (const o of sy.QUALIFIERS) assert.ok(u16(b, o) <= y + 3, 'qualifiers ' + y);   // never later than the next campaign
    sy.writeYear(Uint8Array.from(EXE), y, rec); sy.writeSeasons(Uint8Array.from(EXE), y, own);
    for (const o of own.keys()) assert.ok(!rec.has(o), 'year ' + y + ': CM0102Patcher writes ' + o.toString(16) + ' itself');
  }
  // an exe of CM Start Year 2.8: Apply with the same year writes only the missing numbers
  const old = sy.setStartYear(EXE, 1970).bytes;
  for (const [o] of sy.seasonSites(1970)) { old[o] = EXE[o]; old[o + 1] = EXE[o + 1]; }
  assert.strictEqual(sy.inspect(old).seasonsRight, false);
  assert.strictEqual(sy.inspect(old).longAgoRight, true);
  const r = plan.patchExe(old, { year: 1970, yearMode: 'only', titles: true });
  assert.deepStrictEqual(r.done, ['League matches and World Cup qualifiers fit the start year']);
  assert.deepStrictEqual(r.skipped, []);
  assert.ok(same(r.bytes, sy.setStartYear(EXE, 1970).bytes));
  assert.deepStrictEqual(plan.patchExe(r.bytes, { year: 1970, yearMode: 'only', titles: true }).done, []);
  // another number there (an exe of a database's maker) is not written over
  const foreign = Uint8Array.from(old); foreign[sy.FIXTURES_FROM] = 0xae;
  const f = plan.patchExe(foreign, { year: 1970, yearMode: 'only', titles: true });
  assert.deepStrictEqual(f.done, []);
  assert.strictEqual(f.skipped.length, 1);
});

test('a game that starts the summer before a World Cup has the 32 nations of it', { skip: !EXE }, () => {
  for (const y of [2005, 2009, 2013, 2017, 2021, 2025]) {
    const b = sy.setStartYear(EXE, y).bytes, list = sy.FIRST_WORLD_CUP[y]; assert.ok(list.length > 10); assert.ok(sy.inspect(b).firstWorldCupRight);
    for (const [o, h] of list) assert.strictEqual(Buffer.from(b.subarray(o, o + h.length / 2)).toString('hex'), h);
    assert.strictEqual(b[0x52dfc8] | b[0x52dfc9] << 8, y + 1);   // the year of that World Cup
    assert.ok(Buffer.from(sy.setStartYear(b, 2001).bytes).equals(Buffer.from(EXE)));
    // an exe that an older version made gets only what is missing
    const old = Uint8Array.from(b); for (const [o, h] of list) for (let i = 0; i < h.length / 2; i++) old[o + i] = EXE[o + i]; assert.strictEqual(sy.inspect(old).firstWorldCupRight, false);
  }
  for (const y of [2002, 2020, 2022]) assert.strictEqual(sy.FIRST_WORLD_CUP[y], undefined);
});
