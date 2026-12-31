'use strict';
// Check And Fix and Undo Last Change, through the real handlers of main.js (Electron replaced by a stub).
// CM0102_EXE = the untouched cm0102.exe 3.9.68; CMSY_OLD_DATA = Data folders of old databases, separated with ;
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), Module = require('module');
const EXE = process.env.CM0102_EXE, OLD = (process.env.CMSY_OLD_DATA || '').split(';').filter(Boolean);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cmsy-')), H = {};
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
process.env.CMSY_TEST_ANSWER = '0';
const load = Module._load;
Module._load = (r, ...a) => r === 'electron' ? { app: { setName() {}, setPath() {}, getPath: () => path.join(tmp, 'user'), getVersion: () => '3.1.0', whenReady: () => ({ then() {} }), on() {} }, BrowserWindow: class {}, Menu: {}, dialog: {}, ipcMain: { handle: (k, f) => { H[k] = f; } }, shell: {} } : load(r, ...a);
require('../main.js');
Module._load = load;
const sy = require('../src/cm0102-core/exe/core/startyear'), pt = require('../src/cm0102-core/exe/core/patcher'), solve = require('../src/core/solve'), { UndoStore } = require('../src/core/undo');
const call = (k, ...a) => H[k](null, ...a), rec = (l) => Object.fromEntries(l.map(p => [p.id, p.recommended]));
let n = 0;
const game = (bytes, data) => { const d = path.join(tmp, 'game' + ++n); fs.mkdirSync(d); fs.writeFileSync(path.join(d, 'cm0102.exe'), bytes); if (data) fs.symlinkSync(data, path.join(d, 'Data')); return path.join(d, 'cm0102.exe'); };
const u8 = (b) => new Uint8Array(b.buffer, b.byteOffset, b.length);

test('the year of a database, from its winners', () => {
  const rows = (o) => { const l = Object.entries(o).flatMap(([y, k]) => Array(k).fill(Number(y))), b = Buffer.alloc(l.length * 26); l.forEach((y, i) => b.writeInt16LE(y, i * 26 + 8)); return u8(b); };
  assert.equal(solve.historyYear(rows({ 1987: 163, 1988: 163, 1989: 152, 1990: 39 })), 1989);
  assert.equal(solve.historyYear(rows({ 1990: 126, 1991: 133, 1992: 139 })), 1993);   // full, and nothing after it
  assert.equal(solve.historyYear(rows({ 1993: 152, 1994: 156, 1999: 1 })), 1995);
  assert.equal(solve.historyYear(rows({ 1999: 151, 2000: 150, 2001: 95 })), null);
  assert.equal(solve.birthYear({ players: { 1960: [900, 0], 1978: [100, 0] } }), 1995);
  assert.equal(solve.birthYear(null), null);
});
test('undo: the files as they were, also one that did not exist', () => {
  const u = new UndoStore(() => path.join(tmp, 'undo')), a = path.join(tmp, 'a'), b = path.join(tmp, 'b');
  fs.writeFileSync(a, '1'); u.begin(a); u.keep(a); fs.writeFileSync(a, '2'); u.keep(a); u.keep(b); fs.writeFileSync(b, 'x'); u.commit();
  assert.ok(u.has(a) && !u.has(b)); assert.deepEqual(u.look().changed, []);
  u.begin(a); u.keep(a); u.abort(); assert.ok(u.has(a));   // a change that failed does not take the place of the last one
  fs.writeFileSync(b, 'y'); assert.deepEqual(u.look().changed, [b]);
  u.back((f, c) => fs.writeFileSync(f, c));
  assert.equal(fs.readFileSync(a, 'utf8'), '1'); assert.ok(!fs.existsSync(b) && !u.has(a));
});
test('an old start year that is not whole, and Load All Competitions', { skip: !EXE }, async () => {
  const orig = fs.readFileSync(EXE), right = sy.setStartYear(u8(orig), 1970).bytes, half = Uint8Array.from(right);
  for (const o of [...sy.seasonSites(1970).map(x => x[0]), ...sy.LONG_AGO]) { half[o] = orig[o]; half[o + 1] = orig[o + 1]; }   // as CM0102Patcher or an older version leaves it
  const exe = game(pt.setExternal(half, 'loadallcomps', true)), was = fs.readFileSync(exe);
  const { list } = await call('solve:list', exe);
  assert.deepEqual(list.map(p => p.id), ['year', 'rule:loadallcomps']);
  const r = await call('solve:apply', exe, rec(list)); assert.ok(r.ok, r.error); assert.equal(r.notes.length, 2);
  assert.deepEqual((await call('solve:list', exe)).list, []);
  const got = fs.readFileSync(exe); assert.equal(Buffer.compare(got.subarray(0, right.length), Buffer.from(right)), 0);
  assert.ok((await call('undo:last', exe)).ok); assert.equal(Buffer.compare(fs.readFileSync(exe), was), 0);
  assert.equal((await call('undo:last', exe)).ok, false);
});
test('the untouched exe has nothing to put right', { skip: !EXE }, async () => assert.deepEqual((await call('solve:list', game(fs.readFileSync(EXE)))).list, []));
test('old databases: do all recommended, nothing that stops the game is left, one undo', { skip: !EXE || !OLD.length }, async () => {
  for (const d of OLD) {
    const orig = fs.readFileSync(EXE), exe = game(orig, d), { list } = await call('solve:list', exe); assert.ok(list.length, d);
    const r = await call('solve:apply', exe, rec(list)); assert.ok(r.ok, d + ': ' + r.error);
    const left = (await call('solve:list', exe)).list.filter(p => !['hand', 'leave', 'open'].includes(p.recommended)); assert.deepEqual(left, [], d);
    assert.ok(r.info.year < 2001 || list.some(p => p.recommended === 'hand'), d);   // 94-95, 97-98 and 00-01 do not say their year for sure
    assert.ok((await call('undo:last', exe)).ok); assert.equal(Buffer.compare(fs.readFileSync(exe), orig), 0, d);
  }
});
test('Undo takes back the Data files and the year marker too', { skip: !EXE || !OLD.length }, async () => {
  const d = path.join(tmp, 'data'); fs.mkdirSync(d); for (const f of fs.readdirSync(OLD[0])) if (/\.(dat|cfg)$/i.test(f)) fs.copyFileSync(path.join(OLD[0], f), path.join(d, f));
  const exe = game(fs.readFileSync(EXE), d), files = fs.readdirSync(d), was = files.map(f => fs.readFileSync(path.join(d, f)));
  const r = await call('exe:apply', { exe, yearMode: 'data', dataYears: 3, year: 2001 }); assert.ok(r.ok && !r.same, r.error);
  assert.ok(fs.existsSync(path.join(d, 'CM Start Year.json')));
  assert.ok((await call('undo:last', exe)).ok);
  files.forEach((f, i) => assert.equal(Buffer.compare(fs.readFileSync(path.join(d, f)), was[i]), 0, f)); assert.ok(!fs.existsSync(path.join(d, 'CM Start Year.json')));
});
