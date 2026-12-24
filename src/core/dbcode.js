'use strict';
// Exes of databases, built by the tool: the changes that the maker of an old database made to
// cm0102.exe 3.9.68 (data/dbcode/*.json.gz, from tools/build-dbcode.js) are put on the original exe,
// and then the user's own patches go on top, fitted around the maker's code.
// The original exe comes from the user's exe: every byte the tool can change is set back
// (data/pristine.json); the caller checks that the result is the untouched 3.9.68 exe.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const guard = require('../cm0102-core/exe/core/guard');
const plan = require('./plan');
const pt = require('../cm0102-core/exe/core/patcher');
const check = require('../cm0102-core/exe/core/check');

const DIR = path.join(__dirname, '..', '..', 'data', 'dbcode');
const EXE_SIZE = 0x6dc000;
const cache = new Map();

function list() {
  return fs.readdirSync(DIR).filter(f => f.endsWith('.json.gz')).map(f => load(f.replace(/\.json\.gz$/, ''))).map(p => ({ id: p.id, title: p.title, from: p.from, credit: p.credit }));
}
function load(id) {
  if (!cache.has(id)) cache.set(id, JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(DIR, id + '.json.gz'))).toString('utf8')));
  return cache.get(id);
}

// the user's exe with every byte the tool can change set back to the original
function restoreOriginal(buf) {
  const out = Uint8Array.from(buf.subarray(0, EXE_SIZE));
  for (const [o, v] of guard.ORIG) out[o] = v;
  return out;
}

// the maker's exe, from the original exe
function build(original, id) {
  const p = load(id);
  const out = new Uint8Array(p.size);
  out.set(original.subarray(0, EXE_SIZE));
  for (const [o, b64] of p.runs) out.set(Buffer.from(b64, 'base64'), o);
  out.set(Buffer.from(p.tail, 'base64'), EXE_SIZE);
  return out;
}

// A maker's exe as it is on disk, without what some tools append after its last section (a log).
function fromMakerExe(bytes) {
  const b = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length);
  const pe = b.readUInt32LE(0x3c), n = b.readUInt16LE(pe + 6), sec = pe + 24 + b.readUInt16LE(pe + 20);
  let end = 0;
  for (let i = 0; i < n; i++) { const s = sec + i * 40; end = Math.max(end, b.readUInt32LE(s + 20) + b.readUInt32LE(s + 16)); }
  return Uint8Array.from(bytes.subarray(0, Math.min(end || bytes.length, bytes.length)));
}

// The database's exe with the user's patches: every option, extra patch, No CD that is on in the user's
// exe goes on (options the maker switched on stay on); speed, currency and resolution as in the user's exe.
function withUserPatches(base, user) {
  const options = {};
  for (const o of pt.OPTIONS) if (user.options[o.id] && user.options[o.id].state === 'on') options[o.id] = true;
  const externals = {};
  const before = plan.describeExe(base);
  const leftOut = [];
  for (const [id, st] of Object.entries(user.externals)) {
    if (st !== 'on') continue;
    // patches that do not suit a database whose maker rewrote the game's code (patch check rules)
    const probe = pt.setExternal(Uint8Array.from(base), id, true);
    const bad = check.checkRules(probe, { year: before.year, makerCode: true }).filter(p => p.id === id);
    if (bad.length && before.externals[id] !== 'on') { leftOut.push(check.describe(bad[0])); continue; }
    externals[id] = true;
  }
  const r = plan.patchExe(base, {
    year: null, options, externals, speed: user.speed,
    currency: user.currencyPatched ? user.currency : null,
    resolution: user.resolution.width + 'x' + user.resolution.height, noCd: user.noCd.on,
  });
  // options that the maker's code leaves no place for
  for (const o of pt.OPTIONS) if (options[o.id] && before.options[o.id].locked && before.options[o.id].state !== 'on') r.skipped.push('On: ' + o.label);
  r.leftOut = leftOut;
  return r;
}

module.exports = { list, load, restoreOriginal, build, withUserPatches, fromMakerExe };
