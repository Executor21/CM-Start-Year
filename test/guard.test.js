'use strict';
// Needs the untouched cm0102.exe 3.9.68: CM0102_EXE=path node --test test/guard.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const pt = require('../src/cm0102-core/exe/core/patcher');
const plan = require('../src/core/plan');
const guard = require('../src/cm0102-core/exe/core/guard');

const EXE = process.env.CM0102_EXE;
const base = EXE && fs.existsSync(EXE) ? new Uint8Array(fs.readFileSync(EXE)) : null;
const needExe = { skip: base ? false : 'set CM0102_EXE to the untouched cm0102.exe 3.9.68' };

const all = (d) => {
  const options = {}; for (const o of pt.OPTIONS) options[o.id] = true;
  const externals = {}; for (const id of Object.keys(pt.EXTERNAL)) if (id !== 'school21') externals[id] = true;
  return { year: 1985, yearMode: 'only', titles: true, options, externals, speed: 2500, currency: 2.5, resolution: '1280x800', noCd: true };
};

test('pristine data == original exe bytes', needExe, () => {
  for (const [o, v] of guard.ORIG) assert.strictEqual(base[o], v, 'offset 0x' + o.toString(16));
});

test('original exe: nothing blocked, everything applies, and can be undone again', needExe, () => {
  const d = plan.describeExe(base);
  assert.strictEqual(d.yearBlocked, false);
  for (const o of pt.OPTIONS) assert.strictEqual(d.options[o.id].foreign, false, o.id);
  const r = plan.patchExe(base, all());
  assert.deepStrictEqual(r.skipped, []);
  // on the patched exe every change back is allowed too
  const d2 = plan.describeExe(r.bytes);
  assert.strictEqual(d2.yearBlocked, false);
  for (const o of pt.OPTIONS) assert.strictEqual(d2.options[o.id].foreign, false, o.id);
  const options = {}; for (const o of pt.OPTIONS) options[o.id] = false;
  const back = plan.patchExe(r.bytes, { year: 2001, yearMode: 'only', titles: true, options, speed: 10000, resolution: '800x600' });
  assert.deepStrictEqual(back.skipped, []);
});

test('code changed by someone else: the option and the year are left alone', needExe, () => {
  const b = Uint8Array.from(base);
  const o = pt.OPTIONS.find(x => x.id === 'hideprivatebids');
  const [at] = pt.onList(o)[0];
  b[at] ^= 0x55;                                     // "another patch" there
  const yearSite = 0x140e5; b[yearSite] ^= 0x01;     // and at one year place
  const d = plan.describeExe(b);
  assert.strictEqual(d.options.hideprivatebids.locked, true);
  assert.strictEqual(d.options.hideprivatebids.foreign, true);
  assert.strictEqual(d.yearBlocked, true);
  const r = plan.patchExe(b, { year: 1970, yearMode: 'only', titles: false, options: { colouredattributes: true } });
  assert.ok(r.skipped.some(t => t.startsWith('Start year')));
  assert.deepStrictEqual(r.done, ['On: Enable coloured attributes']);
  assert.strictEqual(r.bytes[at], b[at]);
  assert.strictEqual(r.bytes[yearSite], b[yearSite]);
});

test('expanded part: a patch is not written over code that is there', needExe, () => {
  const b = pt.expand(Uint8Array.from(base));
  const o = pt.OPTIONS.find(x => x.id === 'showhiddenattributes');
  const far = pt.onList(o).find(([a]) => a >= 0x6dc000);
  assert.ok(far, 'the option writes into the expanded part');
  b[far[0]] = 0xcc;
  assert.strictEqual(plan.describeExe(b).options.showhiddenattributes.foreign, true);
});

const fit = require('../src/core/fit');
test('fit: a piece whose place in the added part is taken is moved, and its jumps follow', needExe, () => {
  const b = pt.expand(Uint8Array.from(base));
  b.fill(0x90, 0x6dd170, 0x6dd190);                  // "other code" where two idle-sensitivity pieces go
  const o = pt.OPTIONS.find(x => x.id === 'idlesensitivity');
  assert.strictEqual(plan.describeExe(b).options.idlesensitivity.fit, '2 pieces moved to an empty place');
  const r = fit.fitOption(b, o);
  assert.ifError(r.error);
  assert.strictEqual(r.moved.length, 2);
  for (let k = 0x6dd170; k < 0x6dd190; k++) assert.strictEqual(r.bytes[k], 0x90);
  // the hook leads to the moved piece, and the moved piece jumps where the original one did
  const ref = pt.setOption(pt.expand(Uint8Array.from(base)), o, true);
  const jmp = (buf, at, va) => va + 5 + (buf[at + 1] | (buf[at + 2] << 8) | (buf[at + 3] << 16) | (buf[at + 4] << 24));
  for (const [hook, from] of [[0x4f76fe, 0x6dd170], [0x1a8a10, 0x6dd180]]) {
    const m = r.moved.find(x => x.from === from);
    assert.strictEqual(jmp(r.bytes, hook, hook + 0x400000), m.to - 0x6dc000 + 0xde7000);
    for (const q of [0, 10]) {                          // the call and the jump back
      const a = jmp(r.bytes, m.to + q, m.to + q - 0x6dc000 + 0xde7000), z = jmp(ref, from + q, from + q - 0x6dc000 + 0xde7000);
      assert.strictEqual(a, z);
    }
  }
  // the next look sees it as on
  const d = plan.describeExe(r.bytes);
  assert.strictEqual(d.options.idlesensitivity.state, 'on');
  assert.strictEqual(d.options.idlesensitivity.fit, 'done');
});

test('fit: in the bug fixes a fix whose code is taken is left out with what jumps into it', needExe, () => {
  const b = Uint8Array.from(base);
  b[0x202f06] ^= 0xff;
  const r = fit.fitOption(b, pt.OPTIONS.find(x => x.id === 'bugfixes'));
  assert.ifError(r.error);
  assert.strictEqual(r.left.length, 1);
  assert.strictEqual(r.bytes[0x1986e3], base[0x1986e3]);       // the jump into it is not written
  assert.deepStrictEqual(guard.foreign(b, r.bytes), []);
  // another option on the same place: not written at all
  const s = Uint8Array.from(base); s[0x28d748] ^= 0xff;
  assert.ok(fit.fitOption(s, pt.OPTIONS.find(x => x.id === 'allowclosewindow')).error);
});

const dbc = require('../src/core/dbcode');
const crypto = require('crypto');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
test('database exes: the original comes back from a patched exe, and each maker\'s exe is built exactly', needExe, () => {
  const patched = plan.patchExe(base, all()).bytes;
  const orig = dbc.restoreOriginal(patched);
  assert.strictEqual(sha(orig), '0c78e7da6d0bcb4603fa179449bbe6d1b6b5e1c627a22c445d14d489bd9bff86');
  for (const p of dbc.list()) assert.strictEqual(sha(dbc.build(orig, p.id)), dbc.load(p.id).sha256, p.id);
  // the user's patches on the 70-71 exe: the ones the maker left room for go on
  const r = dbc.withUserPatches(dbc.build(orig, 'cm7071'), plan.describeExe(patched));
  assert.ok(r.done.some(t => /idle sensitivity.*fitted/.test(t)));
  assert.deepStrictEqual(r.skipped.sort(), ['On: Allow closing game window', 'On: Enable 7 substitutes']);
  assert.strictEqual(r.bytes[0x15a], 0x40);           // the maker's 20 MB stack stays
});
