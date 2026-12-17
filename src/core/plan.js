'use strict';
// What the tool reads from an exe, and the exe part of one "Apply". Pure functions.
const sy = require('./startyear');
const pt = require('./patcher');

function describeExe(buf) {
  const base = sy.inspect(buf);
  if (!base.ok) return base;
  const tapani = pt.isTapani(buf);
  const options = {};
  for (const o of pt.OPTIONS) {
    const state = pt.optionState(buf, o);
    options[o.id] = { state, locked: !!((tapani && o.tapaniOff) || (o.needOriginal && state === 'other')) };
  }
  const externals = {};
  for (const id of Object.keys(pt.EXTERNAL)) externals[id] = pt.externalState(buf, id);
  const res = pt.getResolution(buf);
  return {
    ...base, nationStep: sy.nationStepCode(buf), tapani, expanded: pt.isExpanded(buf), options, externals,
    speed: pt.getSpeed(buf), currency: pt.getCurrency(buf), currencyPatched: pt.currencyApplied(buf),
    resolution: res, noCd: pt.noCdState(buf),
  };
}

// req: { year, yearMode: 'only' | 'patcher', titles, originalDb, options: {id: bool}, speed, currency,
//        resolution: 'WxH', noCd: bool, externals: {id: bool}, school: '' | 'school19' | 'school21' }
// Only what differs from the exe is written. Returns { bytes, done: [text], dataShiftCode: bool }.
function patchExe(input, req) {
  const before = describeExe(input);
  if (!before.ok) throw new Error('This is not cm0102.exe 3.9.68.');
  let buf = Uint8Array.from(input);
  const done = [];

  // start year
  if (req.year != null) {
    const wantShift = req.yearMode === 'patcher' && req.year > 2001 && !req.originalDb;
    const yearSame = before.year === req.year && before.dateShift === wantShift && (!wantShift || before.nationStep === 'tool');
    const y = String(req.year), n = String(req.year + 1);
    const titlesSame = !req.titles || (before.titles.short === y.slice(2) + '/' + n.slice(2) && before.titles.long === y + '/' + n.slice(2));
    if (!yearSame || !titlesSame) {
      const r = sy.setStartYear(buf, req.year, { titles: req.titles, dateShift: wantShift });
      buf = r.bytes;
      done.push('Start year ' + req.year + '/' + String(req.year + 1).slice(2) + (wantShift ? ' with CM0102Patcher\'s date-shift code' : ''));
      if (r.removedDateShift) done.push('CM0102Patcher\'s date-shift code taken out');
    }
  }

  // on/off options
  for (const o of pt.OPTIONS) {
    if (!req.options || !(o.id in req.options)) continue;
    const want = !!req.options[o.id];
    const st = before.options[o.id];
    if (st.locked) continue;
    if ((st.state === 'on') === want) continue;
    buf = pt.setOption(buf, o, want);
    done.push((want ? 'On: ' : 'Off: ') + o.label);
  }

  if (req.speed && req.speed !== before.speed) { pt.setSpeed(buf, req.speed); done.push('Game speed ' + (pt.SPEEDS.find(s => s.value === req.speed) || { label: req.speed }).label); }
  if (req.currency != null && req.currency > 0 && (before.currencyPatched ? req.currency !== before.currency : req.currency !== 1)) {
    pt.setCurrency(buf, req.currency); done.push('Currency inflation x' + req.currency);
  }
  if (req.resolution) {
    const [w, h] = req.resolution.split('x').map(Number);
    if (w !== before.resolution.width || h !== before.resolution.height) {
      pt.setResolution(buf, w, h); done.push('Screen resolution ' + w + ' x ' + h);
    }
  }
  if (req.noCd && !before.noCd.on) { const n = pt.applyNoCd(buf); done.push('No CD needed (' + n + ' checks)'); }

  // third-party patches
  const ext = { ...(req.externals || {}) };
  if (req.school !== undefined) { ext.school19 = req.school === 'school19'; ext.school21 = req.school === 'school21'; }
  // the two School patches use the same bytes: switch one off before the other goes on
  const order = Object.keys(ext).sort((a, b) => (ext[a] ? 1 : 0) - (ext[b] ? 1 : 0));
  for (const id of order) {
    const want = !!ext[id];
    const st = pt.externalState(buf, id);
    if (want && st === 'on') continue;
    if (!want && st !== 'on') continue;
    if (want && st === 'other') throw new Error(pt.EXTERNAL[id].label + ': the exe has other bytes in the places this patch changes (another patch is there). It was not applied.');
    buf = pt.setExternal(buf, id, want);
    done.push((want ? 'On: ' : 'Off: ') + pt.EXTERNAL[id].label);
  }
  return { bytes: buf, done };
}

// CM0102Patcher's suggested options for an exe it has never patched.
const SUGGESTED = {
  options: ['colouredattributes', 'disableunprotectedcontracts', 'disablesplashscreen', 'disablecdremove', 'sevensubs', 'regenfixes',
    'idlesensitivity', 'allowclosewindow', 'showstarplayers', 'jobsabroadboost', 'remove3playerlimit', 'portable', 'positionintacticsview'],
  currency: 2.5, speed: 2500,
};

module.exports = { describeExe, patchExe, SUGGESTED };
