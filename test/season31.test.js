'use strict';
// 3.1: the season that a database is really of, and the first World Cup of an exe that an older version made.
// CM0102_EXE = the untouched cm0102.exe 3.9.68; CMSY_CLEAN_DATA = Data of CM 01/02; CMSY_UPDATES = Data folders of updates with their season, "2018=<folder>;2020=<folder>;0=<folder>"
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const ry = require('../src/core/realyear'), sy = require('../src/cm0102-core/exe/core/startyear'), solve = require('../src/core/solve');
const EXE = process.env.CM0102_EXE, CLEAN = process.env.CMSY_CLEAN_DATA, UPDATES = (process.env.CMSY_UPDATES || '').split(';').filter(Boolean).map(x => [Number(x.slice(0, x.indexOf('='))), x.slice(x.indexOf('=') + 1)]);
const season = (d) => { const own = ry.knownSeason(d), by = ry.birthShift(d).by; return own || (by ? ry.BASE + by : 0); };

test('the season of the updates of the community', { skip: !UPDATES.length }, () => { for (const [y, d] of UPDATES) assert.strictEqual(season(d), y, d); });
test('nothing is said of the original database', { skip: !CLEAN }, () => { assert.strictEqual(season(CLEAN), 0); assert.strictEqual(ry.birthShift(CLEAN).original, true); });
test('the numbers of the births are in the program', () => assert.ok(fs.statSync(path.join(__dirname, '..', 'src', 'data', 'births2001.bin.gz')).size > 500000));
test('an exe of an older version with a start in 2017 gets the nations of its first World Cup', { skip: !EXE }, () => {
  const orig = new Uint8Array(fs.readFileSync(EXE)), right = sy.setStartYear(orig, 2017).bytes, old = Uint8Array.from(right);
  for (const [o, h] of sy.FIRST_WORLD_CUP[2017]) for (let i = 0; i < h.length / 2; i++) old[o + i] = orig[o + i];
  const list = solve.problems(sy.inspect(old), null, {}), y = list.find(p => p.id === 'year'); assert.ok(y); assert.strictEqual(y.recommended, 'whole'); assert.match(y.text, /first World Cup/);
  assert.ok(Buffer.from(solve.exeStep(old, 'whole').bytes).equals(Buffer.from(right)));
});
test('every start year goes into the untouched exe', { skip: !EXE }, () => {
  const { patchExe } = require('../src/core/plan'), orig = new Uint8Array(fs.readFileSync(EXE));
  for (let year = sy.MIN_YEAR; year <= sy.MAX_YEAR; year++) for (const yearMode of ['only', 'patcher']) {
    const r = patchExe(orig, { year, yearMode, titles: true, options: {} }); assert.deepStrictEqual(r.skipped, [], year + ' ' + yearMode); assert.strictEqual(sy.currentYear(r.bytes), year);
  }
});
