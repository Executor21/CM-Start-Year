'use strict';
const $ = (id) => document.getElementById(id);
let INFO = null;      // app:info
let EXE = null;       // describe() result
const EXT_BOXES = ['assistantpick', 'loadallcomps', 'veryyoung', 'veryold', 'staffages'];

function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function season(y) { return y + '/' + String(y + 1).slice(2); }
function yearValue() { const v = Number($('year').value); return Number.isInteger(v) ? v : NaN; }
function mode() { return document.querySelector('input[name=mode]:checked').value; }
function school() { const r = document.querySelector('input[name=school]:checked'); return r ? r.value : ''; }
function setTheme(t) { document.documentElement.dataset.theme = t; window.api.setSettings({ theme: t }); }
function showModal(html) { $('modalBody').innerHTML = html; $('modal').classList.remove('hidden'); $('modalOk').focus(); }
$('modalOk').addEventListener('click', () => $('modal').classList.add('hidden'));
function status(html, cls) { $('status').className = 'status ' + (cls || ''); $('status').innerHTML = html; }

// ------------------------------------------------------------ exe info
function renderExe() {
  const box = $('exeInfo');
  if (!EXE) { $('exePath').value = ''; box.innerHTML = ''; update(); return; }
  $('exePath').value = EXE.path;
  if (!EXE.ok) { box.innerHTML = '<span class="err">' + esc(EXE.error || 'Cannot read this file.') + '</span>'; update(); return; }
  const L = [];
  L.push('<span class="k">Version</span><span class="ok">3.9.68</span>' + (EXE.original ? ' (untouched original)' : ' (patched)') + (EXE.tapani ? ' &middot; <span class="warn">Tapani patch found</span>' : ''));
  L.push('<span class="k">Start year now</span><b>' + EXE.year + '</b> (' + esc(season(EXE.year)) + ')' + (EXE.dateShift ? ' &middot; with CM0102Patcher\'s date-shift code' : ''));
  L.push('<span class="k">Season texts</span>' + esc(EXE.titles.long) + ' / ' + esc(EXE.titles.short));
  if (EXE.bosman) L.push('<span class="k">Bosman Edition</span><span class="warn">This exe belongs to CM 01-02 Bosman Edition, which only starts with the untouched exe. Bosman Edition has its own start year when you start a new game.</span>');
  L.push('<span class="k">Backup</span>' + (EXE.backup ? esc(EXE.backup.split(/[\\/]/).pop()) : 'none yet (made at the first change)'));
  box.innerHTML = L.join('<br>');
  fillForm();
}

// put what the exe has now into the form
function fillForm() {
  if (!EXE || !EXE.ok) return;
  $('year').value = EXE.year;
  // the way the year was changed last time: date-shift code in the exe, or Data dates moved with the year
  const moved = EXE.dateShift || (EXE.year !== INFO.base && EXE.data && EXE.data.dataYear === EXE.year);
  document.querySelector('input[name=mode][value=' + (moved ? 'patcher' : 'only') + ']').checked = true;
  $('speed').value = String(EXE.speed);
  if (!$('speed').value) { const o = document.createElement('option'); o.value = String(EXE.speed); o.textContent = 'other (' + EXE.speed + ')'; $('speed').appendChild(o); $('speed').value = String(EXE.speed); }
  $('currency').value = EXE.currencyPatched ? EXE.currency : 1;
  const res = EXE.resolution.width + 'x' + EXE.resolution.height;
  $('resolution').value = res;
  if (!$('resolution').value) { const o = document.createElement('option'); o.value = res; o.textContent = res.replace('x', ' x '); $('resolution').appendChild(o); $('resolution').value = res; }
  $('convertPictures').checked = false;
  $('cutHistory').checked = false;
  for (const o of INFO.options) {
    const st = EXE.options[o.id];
    const cb = $('opt_' + o.id), lab = cb.closest('label');
    cb.checked = st.state === 'on';
    cb.disabled = st.locked;
    lab.classList.toggle('locked', !!st.locked);
    const tag = lab.querySelector('.tag');
    tag.textContent = st.locked ? (EXE.tapani && o.tapaniOff ? '(not with Tapani patch)' : '(needs the original exe)') : st.state === 'other' ? '(partly / other patch)' : '';
  }
  $('noCd').checked = EXE.noCd.on; $('noCd').disabled = EXE.noCd.on;
  for (const id of EXT_BOXES) $('ext_' + id).checked = EXE.externals[id] === 'on';
  const sc = EXE.externals.school19 === 'on' ? 'school19' : EXE.externals.school21 === 'on' ? 'school21' : '';
  document.querySelector('input[name=school][value="' + sc + '"]').checked = true;
  const other = Object.entries(EXE.externals).filter(([, s]) => s === 'other').map(([k]) => INFO.externals[k]);
  $('extInfo').innerHTML = other.length ? '<span class="warn">Other bytes are in the places of: ' + esc(other.join(', ')) + ' (another patch). Those cannot be added.</span>' : '';
  update();
}

// ------------------------------------------------------------ what the Data folder will get
// the start year of the exe after Apply
function startYear() { return mode() === 'data' && EXE && EXE.ok ? EXE.year : yearValue(); }
// the year the game moves the dates by while it loads (CM0102Patcher's date-shift code), after Apply
function loadShift() {
  if (!EXE || !EXE.ok) return 0;
  if (mode() === 'data') return EXE.dateShift ? EXE.year - INFO.base : 0;
  const y = yearValue();
  return mode() === 'patcher' && y > INFO.base && !(EXE.data && EXE.data.originalDb) ? y - INFO.base : 0;
}

function dataPlan() {
  const d = EXE && EXE.ok ? EXE.data : null;
  const y = startYear();
  if (!d || !d.folder || !Number.isInteger(y)) return null;
  const now = d.dataYear != null ? d.dataYear : INFO.base;
  let target;
  if (mode() === 'data') target = now + (Number($('dataYears').value) || 0);
  else if (mode() === 'patcher') target = (y < INFO.base || d.originalDb) ? y : INFO.base;
  else target = now;
  const shift = target - now;
  // history rows after the start year (after the move of the dates)
  const last = d.lastYears ? Math.max(...Object.values(d.lastYears).filter(Number.isFinite)) : -Infinity;
  const cut = $('cutHistory').checked && y < INFO.base && last + shift > y;
  return { d, target, shift, cut };
}

// ages at the start, by the game's own rule (age = start - birth year - (day > 194)), and the
// limits of its new-game set-up: players 14 to 50, non-players up to 75 (outside them it gives a new date of
// birth, but from the same birth year, so the age stays wrong)
function ageLimits() {
  const on = (id) => $('ext_' + id).checked;
  return { pMin: on('veryyoung') ? 1 : 14, pMax: on('veryold') ? 99 : 50, sMin: on('staffages') ? 20 : 29, sMax: on('staffages') ? 90 : 75 };
}
const BASE_LIMITS = { pMin: 14, pMax: 50, sMin: 29, sMax: 75 };
function ageCounts(births, start, move, lim) {
  lim = lim || BASE_LIMITS;
  const c = { young: 0, old: 0, oldStaff: 0, unborn: 0 };
  if (!births) return null;
  for (const [yr, [n, late]] of Object.entries(births.players)) {
    const b = Number(yr) + move;
    const agesEarly = start - b, agesLate = start - b - 1;
    for (const [age, k] of [[agesEarly, n - late], [agesLate, late]]) {
      if (age < lim.pMin) c.young += k; if (age < 0) c.unborn += k; if (age > lim.pMax) c.old += k;
    }
  }
  for (const [yr, [n, late]] of Object.entries(births.nonPlayers)) {
    const b = Number(yr) + move;
    if (start - b > lim.sMax) c.oldStaff += n - late; if (start - b - 1 > lim.sMax) c.oldStaff += late;
  }
  // nations whose under-21 side has fewer than 16 players young enough (born in start - 20 or later)
  c.shortU21 = 0;
  for (const m of births.bigNations || []) {
    let k = 0;
    for (const [yr, n] of Object.entries(m)) if (Number(yr) + move >= start - 20) k += n;
    if (k < 16) c.shortU21++;
  }
  c.bigNations = (births.bigNations || []).length;
  // clubs that keep fewer than 15 players of 14 or older (the game needs 15 for a match)
  c.shortClubs = 0;
  for (const m of births.clubs || []) {
    let k = 0;
    for (const [yr, n] of Object.entries(m)) if (start - (Number(yr) + move) >= 14) k += n;
    if (k < 15) c.shortClubs++;
  }
  return c;
}

function renderAges() {
  const box = $('ageInfo');
  const p = dataPlan();
  const y = startYear();
  if (!p || !EXE.data.births || !(y >= INFO.min)) { box.innerHTML = ''; return; }
  const move = (p.target - (p.d.dataYear != null ? p.d.dataYear : INFO.base)) + loadShift();
  const lim = ageLimits();
  const now = ageCounts(EXE.data.births, y, move, lim);
  const ref = ageCounts(EXE.data.births, INFO.base, 0, lim);
  const f = (n, r) => (n > r * 2 + 50 ? '<span class="warn">' + n.toLocaleString() + '</span>' : n.toLocaleString()) + ' (2001: ' + r.toLocaleString() + ')';
  box.innerHTML = '<b>Ages on the first day of ' + y + '/' + String(y + 1).slice(2) + ':</b> players under ' + lim.pMin + ': ' + f(now.young, ref.young)
    + ', not yet born: ' + f(now.unborn, ref.unborn) + ', players over ' + lim.pMax + ': ' + f(now.old, ref.old) + ', non-players over ' + lim.sMax + ': ' + f(now.oldStaff, ref.oldStaff)
    + '. Large nations with fewer than 16 players for their under-21 side: ' + (now.shortU21 > ref.shortU21 + 3 ? '<span class="warn">' + now.shortU21 + '</span>' : now.shortU21) + ' of ' + now.bigNations + ' (2001: ' + ref.shortU21 + '). Clubs with fewer than 15 players of 14 or older: '
    + (now.shortClubs > ref.shortClubs + 3 ? '<span class="warn">' + now.shortClubs + '</span>' : now.shortClubs) + ' (2001: ' + ref.shortClubs + ').'
    + '<br>The game keeps players from ' + lim.pMin + ' to ' + lim.pMax + ' and non-players from ' + lim.sMin + ' to ' + lim.sMax + ' (others get a new date of birth in the same year, so their age stays wrong), and gives the under-21 sides of large nations no stand-in players: a club or side with fewer than 15 players stops a match with "virtual_staff..cpp 195" and "match_eng..cpp 612", then the game crashes. Moving the dates with the year (the second or third choice above) keeps these as in 2001.';
}

function update() {
  const y = yearValue();
  const valid = INFO && y >= INFO.min && y <= INFO.max;
  $('season').textContent = valid ? season(y) : '';
  const usable = EXE && EXE.ok;
  $('bApply').disabled = !(usable && (mode() === 'data' ? Number.isInteger(Number($('dataYears').value)) && Number($('dataYears').value) !== 0 : valid));
  $('bRevert').disabled = !usable;
  $('bBackup').disabled = !(EXE && EXE.backup);
  const dataMode = mode() === 'data';
  $('year').disabled = dataMode; $('bMinus').disabled = dataMode; $('bPlus').disabled = dataMode;
  $('dataYears').disabled = !dataMode;
  const sy0 = usable ? startYear() : y;
  const before = (valid || dataMode) && sy0 < INFO.base;
  $('cutHistory').disabled = !before;
  $('cutRow').classList.toggle('disabled', !before);
  $('cutText').textContent = before
    ? 'Delete the history of ' + (sy0 + 1) + ' and later (club and nation competition winners, staff histories). Winners up to ' + sy0 + ' stay.'
    : 'Before 2001: delete the history of the years after the start year (only for a start year before 2001)';
  const res = $('resolution').value;
  $('picRow').classList.toggle('disabled', res === '800x600');
  $('convertPictures').disabled = res === '800x600';
  // Data line
  const box = $('dataInfo');
  if (!usable) { box.innerHTML = ''; return; }
  const d = EXE.data;
  if (!d.folder) { box.innerHTML = '<span class="warn">No Data folder next to this exe.</span>'; return; }
  const L = [];
  const last = d.lastYears ? Math.max(...Object.values(d.lastYears).filter(Number.isFinite)) : null;
  L.push('Data folder: dates are for a ' + (d.dataYear != null ? d.dataYear : '?') + ' start' + (d.dataYearFrom === 'guess' ? ' (guessed)' : '')
    + (Number.isFinite(last) ? '; history goes up to ' + last : '') + (d.originalDb ? '; original SI database' : '') + '.');
  if (d.missing && d.missing.length) L.push('<span class="warn">Missing: ' + esc(d.missing.join(', ')) + '</span>');
  const p = valid ? dataPlan() : null;
  if (p) {
    const what = [];
    if (p.shift) what.push('dates moved by ' + (p.shift > 0 ? '+' : '') + p.shift + ' years (to a ' + p.target + ' start)');
    if (p.cut) what.push('history from ' + (startYear() + 1) + ' on deleted');
    L.push(what.length ? '<b>Apply will change the Data files:</b> ' + what.join(', ') + '. They are copied to Data\\CM Start Year backup\\ first.' : 'Apply will not change the Data files.');
  }
  if (mode() === 'data' && EXE.dateShift) L.push('<span class="warn">This exe has CM0102Patcher\'s date-shift code: the game adds ' + (EXE.year - INFO.base) + ' years to these dates again while it loads.</span>');
  box.innerHTML = L.join('<br>');
  renderAges();
}

// ------------------------------------------------------------ actions
async function loadExe(path) { EXE = path ? await window.api.describe(path) : null; status(''); renderExe(); }
async function choose() { const r = await window.api.choose(); if (!r) return; EXE = r; status(''); renderExe(); }

function request() {
  const options = {};
  for (const o of INFO.options) { const cb = $('opt_' + o.id); if (!cb.disabled) options[o.id] = cb.checked; }
  const externals = {};
  for (const id of EXT_BOXES) externals[id] = $('ext_' + id).checked;
  return {
    exe: EXE.path, year: yearValue(), yearMode: mode(), dataYears: Number($('dataYears').value), titles: $('titles').checked, cutHistory: $('cutHistory').checked && !$('cutHistory').disabled,
    options, speed: Number($('speed').value), currency: Number($('currency').value) || null, resolution: $('resolution').value,
    convertPictures: $('convertPictures').checked && !$('convertPictures').disabled, noCd: $('noCd').checked, externals, school: school(),
  };
}

async function apply() {
  if (!EXE || !EXE.ok) return;
  $('bApply').disabled = true;
  status('');
  const r = await window.api.apply(request());
  $('progress').textContent = '';
  if (r.canceled) { update(); return; }
  if (!r.ok) { status(esc(r.error), 'err'); update(); return; }
  EXE = r.info;
  renderExe();
  if (r.same) { status('Nothing to change: the exe and the Data folder already are like this.', 'ok'); return; }
  const L = ['<b>Done.</b><ul>' + r.done.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>'];
  if (r.backupMade) L.push('Backup of the exe as it was: ' + esc(r.backupMade.split(/[\\/]/).pop()));
  if (r.dataBackup) L.push('Data files as they were: ' + esc(r.dataBackup));
  L.push('Start a new game. Saved games that began in another start year should be played with the exe they began with.');
  status(L.join('<br>'), 'ok');
}

async function restoreBackup() {
  if (!EXE) return;
  const r = await window.api.restoreBackup(EXE.path);
  if (r.canceled) return;
  if (!r.ok) { status(esc(r.error), 'err'); return; }
  EXE = r.info; renderExe();
  status('The exe backup was put back. Data files were not changed (their backups are in Data\\CM Start Year backup\\).', 'ok');
}

function step(d) {
  let y = yearValue();
  if (!Number.isInteger(y)) y = EXE && EXE.ok ? EXE.year : INFO.base;
  $('year').value = Math.min(INFO.max, Math.max(INFO.min, y + d));
  update();
}

function suggested() {
  for (const o of INFO.options) { const cb = $('opt_' + o.id); if (!cb.disabled) cb.checked = INFO.suggested.options.includes(o.id); }
  $('currency').value = INFO.suggested.currency;
  $('speed').value = String(INFO.suggested.speed);
  update();
}

// a question from the main process (Data change, Bosman warning, restore), in the app's own look
let ASK = null;
function showAsk(q) {
  ASK = q;
  $('askIcon').textContent = q.type === 'warning' ? '!' : 'i';
  $('askIcon').className = 'askIcon ' + q.type;
  $('askMsg').textContent = q.message;
  $('askDetail').textContent = q.detail;
  const box = $('askButtons'); box.innerHTML = '';
  q.buttons.forEach((label, i) => {
    const b = document.createElement('button');
    b.className = 'btn' + (i === q.defaultId ? ' def' : '');
    b.textContent = label;
    b.addEventListener('click', () => answerAsk(i));
    box.appendChild(b);
  });
  $('ask').classList.remove('hidden');
  const def = box.children[q.defaultId]; if (def) def.focus();
}
function answerAsk(i) {
  if (!ASK) return;
  const id = ASK.id; ASK = null;
  $('ask').classList.add('hidden');
  window.api.answer(id, i);
}
document.addEventListener('keydown', (e) => { if (ASK && e.key === 'Escape') answerAsk(ASK.cancelId); });

async function init() {
  window.api.onAsk(showAsk);
  INFO = await window.api.info();
  const s = await window.api.getSettings();
  if (s.theme) document.documentElement.dataset.theme = s.theme;
  if (typeof s.titles === 'boolean') $('titles').checked = s.titles;
  $('year').min = INFO.min; $('year').max = INFO.max; $('year').value = INFO.base;
  for (const sp of INFO.speeds) { const o = document.createElement('option'); o.value = String(sp.value); o.textContent = sp.label; $('speed').appendChild(o); }
  $('speed').value = '10000';
  for (const r of INFO.resolutions) { const o = document.createElement('option'); o.value = r; o.textContent = r.replace('x', ' x '); $('resolution').appendChild(o); }
  $('resolution').value = '800x600';
  $('currency').value = 1;
  $('options').innerHTML = INFO.options.map(o => '<label class="check"><input id="opt_' + o.id + '" type="checkbox"> <span>' + esc(o.label) + '<span class="tag"></span></span></label>').join('');
  document.querySelector('input[name=school][value=""]').checked = true;

  $('bChoose').addEventListener('click', choose);
  $('bMinus').addEventListener('click', () => step(-1));
  $('bPlus').addEventListener('click', () => step(1));
  $('bReset').addEventListener('click', () => { $('year').value = INFO.base; update(); });
  $('year').addEventListener('input', update);
  $('dataYears').addEventListener('input', update);
  for (const id of ['cutHistory', 'resolution', 'ext_veryyoung', 'ext_veryold', 'ext_staffages']) $(id).addEventListener('change', update);
  for (const r of document.querySelectorAll('input[name=mode]')) r.addEventListener('change', update);
  $('titles').addEventListener('change', () => window.api.setSettings({ titles: $('titles').checked }));
  $('bApply').addEventListener('click', apply);
  $('bRevert').addEventListener('click', () => { fillForm(); status(''); });
  $('bSuggested').addEventListener('click', suggested);
  $('bBackup').addEventListener('click', restoreBackup);
  window.api.onProgress((t) => { $('progress').textContent = t; });
  window.api.onMenu((a) => {
    if (a === 'open') choose();
    else if (a === 'openFolder') { if (EXE) window.api.openFolder(EXE.path); }
    else if (a === 'themeDark') setTheme('dark');
    else if (a === 'themeLight') setTheme('light');
    else if (a === 'about') showModal('<b>CM Start Year ' + esc(INFO.version) + '</b><br>Start year and CM0102Patcher options for Championship Manager 01/02 (cm0102.exe 3.9.68).<br><br>'
      + 'The exe changes are those of CM0102Patcher by Nick (with work by Tapani, Saturn, xeno and the champman0102.co.uk community). '
      + 'Extra patches: Assistant Pick IX, Find Player Search - School, Load All Competitions, Allow Very Young Players, Allow Young And Old (staff), by their authors (CM0102Patcher Misc Patches). Allow Very Old Players: this tool.<br><br>Code: MIT licence, Executor21.');
  });
  if (s.exe) await loadExe(s.exe);
  update();
}

init();
