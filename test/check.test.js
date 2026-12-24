'use strict';
// Needs the untouched cm0102.exe 3.9.68: CM0102_EXE=path node --test test/check.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const pt = require('../src/cm0102-core/exe/core/patcher');
const plan = require('../src/core/plan');
const check = require('../src/cm0102-core/exe/core/check');

const EXE = process.env.CM0102_EXE;
const base = EXE && fs.existsSync(EXE) ? new Uint8Array(fs.readFileSync(EXE)) : null;
const needExe = { skip: base ? false : 'set CM0102_EXE to the untouched cm0102.exe 3.9.68' };
const idle = () => pt.OPTIONS.find(o => o.id === 'idlesensitivity');

test('original exe and every patch of the tool: no problem', needExe, () => {
  assert.deepStrictEqual(check.checkExe(base, { year: 2001 }), []);
  const options = {}; for (const o of pt.OPTIONS) options[o.id] = true;
  const externals = {}; for (const id of Object.keys(pt.EXTERNAL)) if (id !== 'school21' && id !== 'loadallcomps') externals[id] = true;
  const r = plan.patchExe(base, { year: 1985, yearMode: 'only', titles: true, options, externals, speed: 2500, currency: 2.5, resolution: '1280x800', noCd: true });
  assert.deepStrictEqual(r.problems, []);
  assert.deepStrictEqual(check.checkHooks(r.bytes), []);
});

test('a patch with a missing part, or written to an exe that was not expanded, is found', needExe, () => {
  const b = pt.setOption(pt.expand(Uint8Array.from(base)), idle(), true);
  assert.strictEqual(check.checkHooks(b).length, 0);
  const holed = Uint8Array.from(b);
  for (const k of idle().patches) for (const [o, h] of pt.P[k]) if (o >= 0x6dc000) holed.fill(0, o, o + h.length / 2);
  const p = check.checkHooks(holed);
  assert.ok(p.length > 0 && p.every(x => x.level === 'stop' && x.why === 'empty'));
  const cut = b.slice(0, base.length);
  assert.ok(check.checkHooks(cut).every(x => x.why === 'outside the exe') && check.checkHooks(cut).length > 0);
});

test('Load All Competitions with a start year before 2001 is a warning of the write', needExe, () => {
  const r = plan.patchExe(base, { year: 1970, yearMode: 'only', titles: true, externals: { loadallcomps: true } });
  assert.strictEqual(r.problems.length, 1);
  assert.strictEqual(r.problems[0].id, 'loadallcomps');
  assert.strictEqual(r.problems[0].level, 'warn');
  const ok = plan.patchExe(base, { year: 2001, externals: { loadallcomps: true } });
  assert.deepStrictEqual(ok.problems, []);
});
