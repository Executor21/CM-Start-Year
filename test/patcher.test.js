'use strict';
// Needs the untouched cm0102.exe 3.9.68: CM0102_EXE=path node --test test/patcher.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const pt = require('../src/cm0102-core/exe/core/patcher');
const plan = require('../src/core/plan');
const ds = require('../src/core/datashift');
const rgn = require('../src/core/rgn');

const EXE = process.env.CM0102_EXE;
const base = EXE && fs.existsSync(EXE) ? new Uint8Array(fs.readFileSync(EXE)) : null;
const needExe = { skip: base ? false : 'set CM0102_EXE to the untouched cm0102.exe 3.9.68' };

function diff(a, b) {
  const out = new Map();
  for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) out.set(i, b[i]);
  return out;
}
function parseRef(s) { const m = new Map(); for (const p of s.split(',').filter(Boolean)) { const [o, v] = p.split(':'); m.set(parseInt(o, 16), parseInt(v, 16)); } return m; }

test('NO-CD == CM0102Patcher NoCDPatch (pristine exe)', needExe, () => {
  const [count, list] = fs.readFileSync(path.join(__dirname, 'fixtures/cm0102patcher-nocd.txt'), 'utf8').trim().split(/\s+/);
  const buf = Uint8Array.from(base);
  assert.strictEqual(pt.applyNoCd(buf), Number(count));
  const want = parseRef(list);
  const got = diff(base, buf);
  // the reference lists every byte written, also those that keep their value
  for (const [o, v] of got) assert.strictEqual(want.get(o), v, 'offset 0x' + o.toString(16));
  for (const [o, v] of want) assert.strictEqual(buf[o], v);
  assert.ok(pt.noCdState(buf).on);
  assert.strictEqual(pt.applyNoCd(buf), 0, 'second run finds nothing');
});

test('screen resolution == CM0102Patcher ResolutionChanger (sites)', needExe, () => {
  for (const line of fs.readFileSync(path.join(__dirname, 'fixtures/cm0102patcher-resolution.txt'), 'utf8').trim().split('\n')) {
    const [key, , list] = line.split(' ');
    const [w, h] = key.split('x').map(Number);
    const buf = Uint8Array.from(base);
    pt.setResolution(buf, w, h);
    for (const [o, v] of parseRef(list)) assert.strictEqual(buf[o], v, key + ' 0x' + o.toString(16));
    assert.deepStrictEqual(pt.getResolution(buf), { width: w, height: h });
  }
});

test('options: on, detected, off again', needExe, () => {
  for (const o of pt.OPTIONS) {
    let buf = Uint8Array.from(base);
    assert.notStrictEqual(pt.optionState(buf, o), 'on', o.id + ' off at start');
    buf = pt.setOption(buf, o, true);
    assert.strictEqual(pt.optionState(buf, o), 'on', o.id);
    buf = pt.setOption(buf, o, false);
    assert.notStrictEqual(pt.optionState(buf, o), 'on', o.id + ' off again');
  }
});

test('plan: only what was asked is written, and School U19/U21 switch', needExe, () => {
  const d0 = plan.describeExe(base);
  const same = plan.patchExe(base, { year: 2001, titles: true, options: {}, externals: {} });
  assert.deepStrictEqual(diff(base, same.bytes).size, 0);
  assert.deepStrictEqual(same.done, []);
  const a = plan.patchExe(base, { year: 2001, options: { colouredattributes: true }, speed: 2500, currency: 2.5, externals: { loadallcomps: true }, school: 'school19' });
  const d1 = plan.describeExe(a.bytes);
  assert.strictEqual(d1.options.colouredattributes.state, 'on');
  assert.strictEqual(d1.speed, 2500);
  assert.strictEqual(d1.currency, 2.5);
  assert.strictEqual(d1.externals.loadallcomps, 'on');
  assert.strictEqual(d1.externals.school19, 'on');
  const b = plan.patchExe(a.bytes, { school: 'school21' });
  const d2 = plan.describeExe(b.bytes);
  assert.strictEqual(d2.externals.school19, 'off');
  assert.strictEqual(d2.externals.school21, 'on');
  assert.strictEqual(d2.options.colouredattributes.state, 'on', 'untouched options stay');
  const c = plan.patchExe(b.bytes, { school: '', externals: { assistantpick: true } });
  const d3 = plan.describeExe(c.bytes);
  assert.strictEqual(d3.externals.assistantpick, 'on');
  assert.ok(d3.expanded);
  assert.strictEqual(d3.externals.school21, 'off');
  assert.strictEqual(d0.externals.assistantpick, 'off');
});

test('plan: year the CM0102Patcher way adds the date-shift code only from 2002 on', needExe, () => {
  const a = plan.patchExe(base, { year: 2010, yearMode: 'patcher', titles: true });
  assert.ok(plan.describeExe(a.bytes).dateShift);
  const b = plan.patchExe(a.bytes, { year: 2010, yearMode: 'only', titles: true });
  assert.ok(!plan.describeExe(b.bytes).dateShift);
  const c = plan.patchExe(base, { year: 2010, yearMode: 'patcher', titles: true, originalDb: true });
  assert.ok(!plan.describeExe(c.bytes).dateShift, 'original SI database: Data files are moved instead');
  const e = plan.patchExe(base, { year: 1995, yearMode: 'patcher', titles: true });
  assert.ok(!plan.describeExe(e.bytes).dateShift);
  assert.strictEqual(plan.describeExe(e.bytes).year, 1995);
});

// ------------------------------------------------------------ Data files (no exe needed)
test('moveDate keeps day and month (CM0102Patcher sets dates after 31 Jan to 1 Jan)', () => {
  // day 41 (10 Feb) 1977, back 11 years
  assert.strictEqual(ds.moveDate(41, 1977, -11), 41);
  assert.strictEqual(ds.moveDate(41, 1977, -11, true), 1);
  // 31 Dec of a leap year into a common year
  assert.strictEqual(ds.moveDate(366, 1980, 1), 365);
  // 1 Mar of a common year into a leap year: still 1 March
  assert.strictEqual(ds.moveDate(60, 1981, -1), 61);
});

function historyRows(spec, years) {
  const b = new Uint8Array(spec.size * years.length);
  const v = new DataView(b.buffer);
  years.forEach((y, i) => {
    v.setInt32(i * spec.size, 100 + i, true);
    for (const off of spec.years) v.setInt16(i * spec.size + off, y, true);
  });
  return b;
}

test('cutHistory keeps the start year, deletes later years and renumbers', () => {
  const spec = ds.HISTORY.find(h => h.file === 'club_comp_history.dat');
  const rows = historyRows(spec, [1988, 1990, 1991, 2001, 1989]);
  const r = ds.cutHistory(rows, spec, 1991, 0);
  assert.strictEqual(r.kept, 3);
  assert.strictEqual(r.removed, 2);
  const v = new DataView(r.bytes.buffer, r.bytes.byteOffset, r.bytes.byteLength);
  assert.deepStrictEqual([0, 1, 2].map(i => v.getInt16(i * spec.size + spec.years[0], true)), [1988, 1990, 1989]);
  assert.deepStrictEqual([0, 1, 2].map(i => v.getInt32(i * spec.size, true)), [0, 1, 2]);
  const n = ds.cutHistory(rows, spec, 1991, 50);
  assert.strictEqual(new DataView(n.bytes.buffer).getInt32(0, true), 50, 'nation ids follow club ids');
});

test('rgn: write(read()) is the same file, resize gives the asked size', () => {
  const w = 8, h = 6;
  const rgb = new Uint8Array(w * h * 3).map((_, i) => (i * 37) & 0xff);
  const bytes = rgn.write(rgn.read(rgn.write({ width: w, height: h, rgb })));
  assert.deepStrictEqual(rgn.write(rgn.read(bytes)), bytes);
  assert.deepStrictEqual(rgn.size(rgn.convert(bytes, 16, 10)), { width: 16, height: 10 });
});

test('Data dates: only the year moves, and back again gives the same bytes', () => {
  // one staff row of 157 bytes in a table that index.dat describes
  const index = new Uint8Array(8 + 67);
  const iv = new DataView(index.buffer);
  index.set(Array.from('staff.dat', c => c.charCodeAt(0)), 8);
  iv.setInt32(8 + 51, 6, true); iv.setInt32(8 + 55, 1, true); iv.setInt32(8 + 59, 0, true); iv.setInt32(8 + 63, 1, true);
  const staff = new Uint8Array(157);
  const v = new DataView(staff.buffer);
  v.setInt16(16, 59, true); v.setInt16(18, 1980, true); v.setInt32(20, 0, true);   // day 59 of 1980, flag 0
  v.setInt16(24, 1980, true);
  v.setInt16(70, 180, true); v.setInt16(72, 2004, true); v.setInt32(74, 1, true);  // contract end, flag 1
  const moved = ds.shiftStaff(staff, index, -11);
  const mv = new DataView(moved.buffer);
  assert.deepStrictEqual([mv.getInt16(16, true), mv.getInt16(18, true), mv.getInt32(20, true), mv.getInt16(24, true)], [59, 1969, 0, 1969]);
  assert.deepStrictEqual([mv.getInt16(70, true), mv.getInt16(72, true), mv.getInt32(74, true)], [180, 1993, 1]);
  assert.deepStrictEqual(ds.shiftStaff(moved, index, 11), staff);
});

test('nation competition history moves in whole 4-year steps', () => {
  assert.deepStrictEqual([9, 8, 4, 3, 0, -1, -4, -11, -12].map(ds.nationStep), [8, 8, 4, 0, 0, -4, -4, -12, -12]);
  const spec = ds.HISTORY.find(h => h.file === 'nation_comp_history.dat');
  const rows = historyRows(spec, [1998, 2000, 2001]);
  const out = new DataView(ds.shiftHistory(rows, spec, -11).buffer);
  assert.deepStrictEqual([0, 1, 2].map(i => out.getInt16(i * spec.size + 8, true)), [1986, 1988, 1989]);
  const pat = new DataView(ds.shiftHistory(rows, spec, -11, true).buffer);
  assert.deepStrictEqual([0, 1, 2].map(i => pat.getInt16(i * spec.size + 8, true)), [1988, 1990, 1991], 'CM0102Patcher: inc + 1');
});

test('referees: year of birth moves, empty dates stay', () => {
  const b = new Uint8Array(43 * 2);
  const v = new DataView(b.buffer);
  v.setInt16(0x0e, 1958, true); v.setInt16(43 + 0x0e, 1900, true);
  const o = new DataView(ds.shiftOfficials(b, 19).buffer);
  assert.deepStrictEqual([o.getInt16(0x0e, true), o.getInt16(43 + 0x0e, true)], [1977, 1900]);
});

test('date-shift code: nation rows in 4-year steps, and it comes out cleanly', needExe, () => {
  const sy = require('../src/cm0102-core/exe/core/startyear');
  const a = sy.setStartYear(base, 2010, { dateShift: true }).bytes;
  assert.strictEqual(sy.nationStepCode(a), 'tool');
  assert.strictEqual(diff(base, sy.setStartYear(a, 2001, {}).bytes).size, 0);
  const p = Uint8Array.from(base); sy.writeYear(p, 2010); sy.addDateShift(p, true);
  assert.strictEqual(sy.nationStepCode(p), 'patcher');
  const fixed = plan.patchExe(p, { year: 2010, yearMode: 'patcher', titles: false });
  assert.strictEqual(sy.nationStepCode(fixed.bytes), 'tool', 'a CM0102Patcher exe gets the fixed hook');
  const keep = plan.patchExe(base, { year: 2001, currency: 1, speed: 10000 });
  assert.strictEqual(diff(base, keep.bytes).size, 0, 'currency 1 on an exe without the patch writes nothing');
});

test('age patches: exact bytes, on and off again, together with a year change', needExe, () => {
  const ids = ['veryyoung', 'veryold', 'staffages'];
  const on = plan.patchExe(base, { externals: Object.fromEntries(ids.map(i => [i, true])) }).bytes;
  const d = diff(base, on);
  assert.deepStrictEqual([...d.entries()].sort((a, b) => a[0] - b[0]), [[0x13684d, 0x01], [0x136852, 0x63], [0x137c72, 0x14], [0x137c76, 0x5a]]);
  const info = plan.describeExe(on);
  for (const i of ids) assert.strictEqual(info.externals[i], 'on');
  // a year change leaves them alone
  const y = plan.patchExe(on, { year: 1995, yearMode: 'patcher' }).bytes;
  for (const [o, v] of d) assert.strictEqual(y[o], v);
  const off = plan.patchExe(on, { externals: Object.fromEntries(ids.map(i => [i, false])) }).bytes;
  assert.strictEqual(diff(base, off).size, 0);
});
