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
function picked(id, v) { for (const b of $(id).children) b.classList.toggle('on', b.dataset.v === v); }
function setTheme(t) { document.documentElement.dataset.theme = t; picked('pTheme', t); window.api.setSettings({ theme: t }); }
function setLang(l) { I18N.set(l); picked('pLang', l); window.api.setSettings({ lang: l }); }
function showModal(html, guide) { $('modalBody').innerHTML = html; $('modalBody').parentElement.classList.toggle('guide', !!guide); $('modal').classList.remove('hidden'); $('modalOk').focus(); }
$('modalOk').addEventListener('click', () => $('modal').classList.add('hidden'));
// the last result stands next to the buttons that made it: in Check And Fix, or at the bottom
function status(html, cls, top) {
  for (const id of ['status', 'fixMsg']) { const on = (id === 'fixMsg') === !!top; $(id).className = 'status ' + (cls || ''); $(id).innerHTML = on ? html : ''; }
}

// ------------------------------------------------------------ exe info
function renderExe() {
  const box = $('exeInfo');
  if (!EXE) { $('exePath').value = ''; box.innerHTML = ''; update(); return; }
  $('exePath').value = EXE.path;
  if (!EXE.ok) { box.innerHTML = '<span class="err">' + esc(EXE.error || 'Cannot read this file.') + '</span>'; update(); return; }
  const L = [];
  L.push('<span class="k">Version</span><span class="ok">3.9.68</span>' + (EXE.original ? ' (untouched original)' : ' (patched)') + (EXE.tapani ? ' &middot; <span class="warn">Tapani patch found</span>' : ''));
  L.push('<span class="k">Start year now</span><b>' + EXE.year + '</b> (' + esc(season(EXE.year)) + ')' + (EXE.dateShift ? ' &middot; with CM0102Patcher\'s date-shift code' : '')
    + (EXE.yearBlocked ? '<br><span class="k"></span><span class="warn">The year places of this exe hold other code (another patch or the maker of its database changed them): the start year stays ' + EXE.year + '.</span>' : ''));
  if (EXE.longAgoRight === false && !EXE.yearBlocked) L.push('<span class="k"></span><span class="warn">The transfer lists of the computer clubs still have the date of the original game: with this start year coaches get into the places of players and the game can stop with "transfer_manager..cpp 10691". Apply fixes it.</span>');
  if (EXE.firstWorldCupRight === false && !EXE.yearBlocked) L.push('<span class="k"></span><span class="warn">The first World Cup of this start year does not have its real nations: the game can stop with "world_cup..cpp 1438". Apply fixes it; then start a new game (a saved game is not repaired).</span>');
  if (EXE.seasonsRight === false && !EXE.yearBlocked) L.push('<span class="k"></span><span class="warn">' + (EXE.year < 1980
    ? 'This exe does not read the fixtures of seasons before 1980: no league match is played until then and the tables stay at zero. The first World Cup qualifiers also have the wrong year. Apply fixes both; then start a new game (a saved game is not repaired).'
    : 'Some World Cup qualifiers still have the year of the original game (2004) and are not played before it. Apply fixes it; then start a new game.') + '</span>');
  L.push('<span class="k">Season texts</span>' + esc(EXE.titles.long) + ' / ' + esc(EXE.titles.short));
  if (EXE.bosman) L.push('<span class="k">Bosman Edition</span><span class="warn">This exe belongs to CM 01-02 Bosman Edition, which only starts with the untouched exe. Bosman Edition has its own start year when you start a new game.</span>');
  L.push('<span class="k">Backup</span>' + (EXE.backup ? esc(EXE.backup.split(/[\\/]/).pop()) : 'none yet (made at the first change)'));
  const pr = EXE.problems || [];
  L.push('<span class="k">Patch check</span>' + (pr.length
    ? pr.map(p => '<span class="' + (p.level === 'stop' ? 'err' : 'warn') + '">' + esc(p.text) + '</span>').join('<br><span class="k"></span>')
    : '<span class="ok">no problem found</span> (no jump into missing code, no patch that does not suit this exe)'));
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
  $('keepHistory').checked = !!EXE.keepHistory;
  for (const o of INFO.options) {
    const st = EXE.options[o.id];
    const cb = $('opt_' + o.id), lab = cb.closest('label');
    cb.checked = st.state === 'on';
    cb.disabled = st.locked;
    lab.classList.toggle('locked', !!st.locked);
    const tag = lab.querySelector('.tag');
    tag.textContent = st.fit === 'done' ? '(on, fitted around other code)' : st.locked ? (EXE.tapani && o.tapaniOff ? '(not with Tapani patch)' : st.foreign ? '(other code here)' : '(needs the original exe)')
      : st.fit ? '(fitted around other code' + (st.fit !== 'fits' ? ': ' + st.fit : '') + ')' : st.state === 'other' ? '(partly / other patch)' : '';
    lab.title = st.fit === 'done' ? 'On, fitted around other code. To take it out, use the backup of the exe.' : st.locked && st.foreign ? 'This exe has code here that another patch or the maker of its database changed, so the tool does not write this option.'
      : st.fit ? 'Other code is where this option goes. The tool fits it around that code: ' + (st.fit !== 'fits' ? st.fit : 'nothing moved') + '. Your backup gives the exe back as it was.' : '';
  }
  $('noCd').checked = EXE.noCd.on; $('noCd').disabled = EXE.noCd.on;
  for (const id of EXT_BOXES) {
    const cb = $('ext_' + id); cb.checked = EXE.externals[id] === 'on';
    const blocked = !!(EXE.externalsBlocked && EXE.externalsBlocked[id]);
    cb.disabled = blocked; const lab = cb.closest('label'); if (lab) { lab.classList.toggle('locked', blocked); lab.title = blocked ? 'This exe has other code in the places this patch writes.' : ''; }
  }
  const sc = EXE.externals.school19 === 'on' ? 'school19' : EXE.externals.school21 === 'on' ? 'school21' : '';
  document.querySelector('input[name=school][value="' + sc + '"]').checked = true;
  const schoolBlocked = !!(EXE.externalsBlocked && (EXE.externalsBlocked.school19 || EXE.externalsBlocked.school21));
  document.querySelectorAll('input[name=school]').forEach(r => { r.disabled = schoolBlocked; });
  const other = Object.entries(EXE.externals).filter(([, s]) => s === 'other').map(([k]) => INFO.externals[k]);
  $('extInfo').innerHTML = other.length ? '<span class="warn">Other bytes are in the places of: ' + esc(other.join(', ')) + ' (another patch). Those cannot be added.</span>' : '';
  update();
}

// ------------------------------------------------------------ what the Data folder will get
// the start year of the exe after Apply
function startYear() { return (mode() === 'data' || mode() === 'comp') && EXE && EXE.ok ? EXE.year : yearValue(); }
// the year the game moves the dates by while it loads (CM0102Patcher's date-shift code), after Apply
function loadShift() {
  if (!EXE || !EXE.ok) return 0;
  if (mode() === 'data' || mode() === 'comp') return EXE.dateShift ? EXE.year - INFO.base : 0;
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
  const shift = mode() === 'comp' ? 0 : target - now;
  // history rows after the start year (after the move of the dates)
  const last = d.lastYears ? Math.max(...Object.values(d.lastYears).filter(Number.isFinite)) : -Infinity;
  const cut = $('cutHistory').checked;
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

// the season that the database is really of: an update of the community has the dates of 2001
function renderSeason() {
  const box = $('seasonTip'), d = EXE && EXE.ok && EXE.data, r = d && d.season, on = !!r && !EXE.yearBlocked && EXE.year !== r.year;
  box.classList.toggle('hidden', !on); if (!on) { box.innerHTML = ''; return; }
  box.innerHTML = '<span class="tagok">Recommended</span> <b>Start year ' + r.year + ' (' + esc(season(r.year)) + ').</b> <span>' + (r.known ? 'This is the database of the Bosman Edition for that season. Its dates do not say it: with moved dates everybody is one year younger than he was.' : 'This database is an update for that season with its dates moved back to 2001: ' + r.people.toLocaleString() + ' people of the original database show it.') + ' With 2001 it plays too.</span> <button id="bSeason" class="btn">Use ' + r.year + '</button>';
  $('bSeason').addEventListener('click', () => {
    $('year').value = r.year; document.querySelector('input[name=mode][value=patcher]').checked = true;
    // winners that stand in their real years already (Saturn) must not move with the people
    const last = d.lastYears && d.lastYears['club_comp_history.dat']; $('keepHistory').checked = Number.isFinite(last) && last > INFO.base + 1 && last >= r.year - 1; update();
  });
}

function update() {
  const y = yearValue();
  const valid = INFO && y >= INFO.min && y <= INFO.max;
  $('season').textContent = valid ? season(y) : '';
  const usable = EXE && EXE.ok; renderSeason();
  $('bApply').disabled = !(usable && (mode() === 'data' ? Number.isInteger(Number($('dataYears').value)) && Number($('dataYears').value) !== 0 : mode() === 'comp' ? Number.isInteger(Number($('compYears').value)) && Number($('compYears').value) !== 0 : valid));
  $('bRevert').disabled = !usable;
  $('bBackup').disabled = !(EXE && EXE.backup); $('bUndo').disabled = !(EXE && EXE.canUndo);
  const dataMode = mode() === 'data' || mode() === 'comp';
  const yearFixed = dataMode || !!(usable && EXE.yearBlocked);
  $('year').disabled = yearFixed; $('bMinus').disabled = yearFixed; $('bPlus').disabled = yearFixed;
  $('dataYears').disabled = mode() !== 'data';
  $('compYears').disabled = mode() !== 'comp';
  const sy0 = usable ? startYear() : y;
  const before = valid || dataMode;
  $('keepHistory').disabled = mode() === 'only' || mode() === 'comp';
  $('cutHistory').disabled = !before;
  $('cutRow').classList.toggle('disabled', !before);
  $('cutText').textContent = before
    ? 'Delete The History Of ' + (sy0 + 1) + ' And Later (club and nation competition winners, staff histories). Winners up to ' + sy0 + ' stay.'
    : 'Delete The History Of The Years After The Start Year';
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
  if (d.euroCfg === false && !EXE.bosman) L.push('<span class="warn">There is no euro.cfg in the Data folder. Each database comes with its own euro.cfg (the European competitions\' set-up); without it, or with the one of another database, a new game can stop at "Initialising game data". Copy the euro.cfg of this database into the Data folder. Some older databases are meant to be played without one.</span>');
  const p = valid ? dataPlan() : null;
  if (p) {
    const what = [];
    if (p.shift) what.push('dates moved by ' + (p.shift > 0 ? '+' : '') + p.shift + ' years (to a ' + p.target + ' start)');
    if (mode() === 'comp') what.push('competition histories moved by ' + (Number($('compYears').value) > 0 ? '+' : '') + Number($('compYears').value) + ' years');
    if (p.cut) what.push('history from ' + (startYear() + 1) + ' on deleted');
    L.push(what.length ? '<b>Apply will change the Data files:</b> ' + what.join(', ') + '. They are copied to Data\\CM Start Year backup\\ first.' : 'Apply will not change the Data files.');
  }
  if (mode() === 'data' && EXE.dateShift) L.push('<span class="warn">This exe has CM0102Patcher\'s date-shift code: the game adds ' + (EXE.year - INFO.base) + ' years to these dates again while it loads.</span>');
  box.innerHTML = L.join('<br>');
  renderAges();
}


// ------------------------------------------------------------ database names
let NAMES = null;     // names:analyse result
const KIND = { club: 'Club', comp: 'Competition', nation: 'Nation', award: 'Award', colour: 'Colour', continent: 'Continent' };
const SURE = new Set(['ref', 'same']);
const CHECK = new Set(['near', 'guess']);
async function loadNames() {
  NAMES = null; FIX = null; renderNames(); renderFix();
  if (!EXE || !EXE.ok) return;
  if (EXE.data && EXE.data.folder) $('namesInfo').textContent = 'Checking the names of the database...';
  const path = EXE.path, my = ++fixSeq;
  const r = await window.api.problems(path);
  if (my !== fixSeq || !EXE || EXE.path !== path) return;
  NAMES = r.names; renderNames();
  FIX = r.list; PICKS = Object.fromEntries(FIX.map(p => [p.id, p.recommended])); renderFix();
}

// ------------------------------------------------------------ check and fix
let FIX = null, PICKS = {}, fixSeq = 0;      // solve:list result, the way chosen for each problem
const LEVEL = { stop: ['bad', 'Stops The Game'], warn: ['part', 'Warning'], tip: ['off', 'Suggestion'] };
const works = (w) => !['leave', 'hand', 'open'].includes(w);
function renderFix() {
  const top = $('fixTop'), body = $('fixBody'), count = $('fixCount'), n = FIX ? FIX.filter(p => p.level !== 'tip').length : 0;
  count.textContent = n; count.classList.toggle('hidden', !n); top.className = '';
  if (!EXE || !EXE.ok) { top.innerHTML = '<span class="muted">Choose the game\'s cm0102.exe.</span>'; body.innerHTML = ''; return; }
  if (!FIX) { top.innerHTML = '<span class="muted">Checking the exe and the database...</span>'; body.innerHTML = ''; return; }
  if (!FIX.length) { top.innerHTML = '<span class="ok">Everything is in order.</span>'; body.innerHTML = ''; return; }
  const auto = FIX.filter(p => works(p.recommended)).length, hand = FIX.some(p => p.recommended === 'hand' || p.recommended === 'open');
  const same = FIX.every(p => PICKS[p.id] === p.recommended), any = Object.values(PICKS).some(works);
  top.className = 'advice';
  top.innerHTML = '<b>Recommended</b><p><span>' + (auto ? auto + ' of ' + FIX.length + ' findings are put right in one go with the ways that are marked.' : hand ? 'What is left needs you.' : 'What is left does no harm.') + '</span></p>'
    + (any ? '<button id="bFixAll" class="btn def">' + (same ? 'Do All Recommended' : 'Do What Is Chosen') + '</button> ' : '') + (same ? '' : '<button id="bFixBack" class="btn">Choose The Recommended Again</button>');
  body.innerHTML = FIX.map(p => '<div class="problem"><b>' + esc(p.title) + '</b> <span class="pill ' + LEVEL[p.level][0] + '">' + LEVEL[p.level][1] + '</span><div class="muted">' + esc(p.text) + '</div>'
    + p.ways.map(o => '<label class="way' + (o.id === p.recommended ? ' rec' : '') + '"><input type="radio" name="' + esc('w ' + p.id) + '" data-id="' + esc(p.id) + '" value="' + esc(o.id) + '"' + (PICKS[p.id] === o.id ? ' checked' : '') + '><b>' + esc(o.label) + '</b>' + (o.id === p.recommended ? ' <span class="pill on">Recommended</span>' : '') + '<div class="muted small">' + esc(o.text) + '</div></label>'
      + (o.id === 'open' && PICKS[p.id] === 'open' ? '<button class="btn openList">Open The List…</button>' : '')).join('') + '</div>').join('');
  const go = $('bFixAll'), back = $('bFixBack');
  if (go) go.addEventListener('click', doFix);
  if (back) back.addEventListener('click', () => { PICKS = Object.fromEntries(FIX.map(p => [p.id, p.recommended])); renderFix(); });
  body.querySelectorAll('.openList').forEach(b => b.addEventListener('click', openNames));
  body.querySelectorAll('input[type=radio]').forEach(i => i.addEventListener('change', () => { PICKS[i.dataset.id] = i.value; renderFix(); }));
}
async function doFix() {
  $('bFixAll').disabled = true;
  const r = await window.api.solve(EXE.path, PICKS);
  if (r.canceled) { renderFix(); return; }
  if (!r.ok) { status(esc(r.error), 'err', true); renderFix(); return; }
  EXE = r.info; renderExe(); loadNames();
  if (r.same) { status('Nothing to change: the exe and the Data folder already are like this.', 'ok', true); return; }
  status('<b>Done.</b><ul>' + r.notes.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>' + (r.backupMade ? 'Backup of the exe as it was: ' + esc(r.backupMade.split(/[\\/]/).pop()) + '<br>' : '') + 'Start a new game: a saved game keeps what it began with.', 'ok', true);
}
async function undoLast() {
  if (!EXE) return;
  const r = await window.api.undo(EXE.path);
  if (r.canceled) return;
  if (!r.ok) { status(esc(r.error), 'err'); return; }
  EXE = r.info; renderExe(); loadNames();
  status('The last change was undone.', 'ok');
}
function renderNames() {
  const box = $('namesInfo');
  $('bNames').disabled = true; $('bNamesOrig').disabled = true;
  if (!EXE || !EXE.ok) { box.innerHTML = ''; return; }
  if (!EXE.data || !EXE.data.folder) { box.innerHTML = '<span class="warn">No Data folder next to this exe.</span>'; return; }
  if (!NAMES) { box.innerHTML = ''; return; }
  if (!NAMES.ok) { box.innerHTML = '<span class="err">' + esc(NAMES.error) + '</span>'; return; }
  const L = [];
  if (!NAMES.readable) { box.innerHTML = '<span class="warn">The names in this exe cannot be read (it is not built like CM 3.9.68), so they cannot be checked or fixed.</span>'; return; }
  const already = NAMES.makerExe && (NAMES.own || []).some(x => x.missing === NAMES.missing);   // this exe is the maker's own already
  if (!NAMES.missing) L.push('<span class="ok">The database has all ' + NAMES.total.toLocaleString() + ' names the exe looks for when the game loads.</span>');
  else if (NAMES.makerExe && (!(NAMES.own || []).length || already)) L.push('<span class="warn"><b>This exe already has its maker\'s code</b></span> (another tool or the maker of a database changed the game\'s code, like Saturn\'s exe). '
    + 'The tool reads ' + NAMES.missing.toLocaleString() + ' of ' + NAMES.total.toLocaleString() + ' names as missing, but that code may find them another way. <b>If this exe came with this database, use it as it is</b>: "Fix names" can make it crash. '
    + 'To add your patches: rename it (for example "cm0102 saturn.exe"), put your own cm0102.exe in its place and open that one; then "Make it from cm0102 saturn.exe" appears here.');
  else L.push('<span class="warn">The database has no row for ' + NAMES.missing.toLocaleString() + ' of the ' + NAMES.total.toLocaleString() + ' names the exe looks for.</span> The game would stop with "index.cpp 5809". "Fix names" writes the names of this database into the exe.');
  // where the database's code can come from: its own exe next to it (as its maker has it now), else the
  // changes the tool carries
  // the database's own exe: the one whose names all fit, else any that comes with it (Saturn's exe looks for
  // some names its database does not have and still is the exe the database works with)
  const ownAll = (NAMES.missing || NAMES.ours) && !already ? (NAMES.own || []) : [];
  const ownFit = ownAll.filter(x => x.missing === 0).length ? ownAll.filter(x => x.missing === 0) : ownAll;
  const sources = ownFit.length ? ownFit.map(x => ({ exe: x.path, label: x.name })) : (NAMES.dbcode || []).map(x => ({ id: x.id, label: x.title + ' (kept in the tool)' }));
  const known = sources;
  if (sources.length) {
    L.push('<span class="warn"><b>This database needs its maker\'s code</b></span> (dates, competitions, rules of its time), not only its names. '
      + 'The tool can make your exe the exe of this database: the maker\'s code, taken ' + (ownFit.length ? 'from the exe that comes with it' : 'from the changes the tool carries') + ', with your patches on top. '
      + sources.map((x, i) => '<button class="makeDb" data-i="' + i + '">Make it from ' + esc(x.label) + '</button>').join(' ')
      + '<br><span class="warn">"Fix names" alone gives this exe only the names: the game can still stop later (date..cpp, competitions) without the maker\'s code.</span>');
  } else if (NAMES.missing && NAMES.restorable === false && (NAMES.dbcode || []).length === 0 && (NAMES.own || []).length) {
    L.push('<span class="warn">This exe has changes the tool does not know, so it cannot build a database\'s exe from it.</span>');
  } else if (NAMES.missing && !NAMES.makerExe) {
    L.push('<span class="note">If this database came with its own exe (Saturn, the old databases), put that exe next to this one with another name (for example "' + esc('cm0102 maker.exe') + '"): the tool then makes your exe from it. "Fix names" alone is enough only for databases whose maker changed nothing but the data.</span>');
  }
  const fit = [];
  if (fit.length) {
    L.push('<span class="warn"><b>This database comes with its own exe</b>, made for it by its maker: ' + fit.map(x => esc(x.name) + ' (start year ' + x.year + ')').join(', ')
      + '. Such exes often have much of the game\'s code changed too (dates, competitions), not only the names, so the game may need that exe even after "Fix names".</span> '
      + fit.map((x, i) => '<button class="useOwn" data-i="' + i + '">Use ' + esc(x.name) + '</button>').join(' ')
      + '<br>The patches below are then added to that exe only where it still has the original code.');
  }
  if (NAMES.refs.length) L.push('Exe of this database found: ' + esc(NAMES.refs.join(', ')) + ' (its names are used as suggestions).');
  if (NAMES.written) L.push(NAMES.written.toLocaleString() + ' names of this exe differ from the original exe' + (NAMES.ours ? ' (written by this tool)' : '') + '.');
  if (NAMES.area === 'unknown') L.push('<span class="warn">This exe has other changes where the tool writes the names (the texts of the "index.cpp" error box): names cannot be written into it.</span>');
  const short = Object.entries(NAMES.short || {});
  if (short.length) L.push('<span class="warn">This database has too few rows for every name: ' + esc(short.map(([t, x]) => x.rows + ' ' + KIND[t].toLowerCase() + ' names, the exe needs ' + x.need).join('; ')) + '. Add rows (for example with CM Database Tool) for the rest.</span>');
  if (NAMES.notWritable) L.push('<span class="warn">' + NAMES.notWritable + ' names are in places another patch changed: those cannot be written.</span>');
  if (NAMES.unknown) L.push('<span class="note">' + NAMES.unknown + ' names are in code another patch moved, so this exe does not look for them there: they are not checked.</span>');
  box.innerHTML = L.join('<br>');
  box.querySelectorAll('.makeDb').forEach(b => b.addEventListener('click', () => makeDbExe(known[Number(b.dataset.i)])));
  box.querySelectorAll('.useOwn').forEach(b => b.addEventListener('click', () => loadExe(fit[Number(b.dataset.i)].path)));
  $('bNames').disabled = !NAMES.missing || NAMES.area === 'unknown';
  $('bNamesOrig').disabled = !NAMES.ours;
}

function rowSet(table) {
  if (!NAMES._rows) NAMES._rows = {};
  if (!NAMES._rows[table]) { const m = new Map(); for (const n of NAMES.rows[table]) if (!m.has(n.toLowerCase())) m.set(n.toLowerCase(), n); NAMES._rows[table] = m; }
  return NAMES._rows[table];
}
const lower = (s) => s.replace(/[A-Z]/g, c => c.toLowerCase());
// The list of rows under a name box. It opens whole, with a scroll bar, at the row the box has now; typing makes it shorter.
let PICK = null;   // { input, shown, list, act, typed }
function sortedRows(table) {   // A to Z
  if (!NAMES._sorted) NAMES._sorted = {};
  return NAMES._sorted[table] || (NAMES._sorted[table] = NAMES.rows[table].filter(Boolean).sort(new Intl.Collator('en').compare));
}
function closePick() { PICK = null; $('pickMenu').classList.add('hidden'); $('pickMenu').replaceChildren(); }
function openPick(input, typed) {
  const menu = $('pickMenu'), rows = sortedRows(input.dataset.t), now = lower(input.value.trim()), q = typed ? now : '';
  const shown = q ? [...rows.filter(n => lower(n).startsWith(q)), ...rows.filter(n => !lower(n).startsWith(q) && lower(n).includes(q))] : rows;
  const at = typed || !now ? -1 : shown.findIndex(n => lower(n) === now);
  const p = PICK = { input, shown, list: null, act: -1, at, typed };
  menu.classList.remove('hidden'); menu.scrollTop = 0;
  const r = input.getBoundingClientRect(), below = window.innerHeight - r.bottom - 10, above = r.top - 10, up = below < 200 && above > below;
  menu.style.left = r.left + 'px'; menu.style.width = r.width + 'px'; menu.style.maxHeight = Math.max(100, Math.min(300, up ? above : below)) + 'px';
  menu.style.top = up ? 'auto' : (r.bottom + 2) + 'px'; menu.style.bottom = up ? (window.innerHeight - r.top + 2) + 'px' : 'auto';
  if (!shown.length) { menu.innerHTML = '<div class="pickNone">Nothing found</div>'; return; }
  const body = document.createElement('div'); menu.replaceChildren(body);
  p.list = longList(body, { total: shown.length, scroller: menu, current: at, row: (i) => {
    const d = document.createElement('div'); d.className = 'pickItem' + (i === p.act ? ' act' : '') + (i === at ? ' now' : ''); d.textContent = shown[i] || '\u00a0'; d.dataset.i = i; return d;
  } });
  p.list.refresh();
}
function takePick(name) { const input = PICK.input; closePick(); input.value = name; input.dispatchEvent(new Event('input')); }
function movePick(step) {
  const p = PICK; if (!p || !p.list) return;
  const mark = (on) => { const e = p.list.element(p.act); if (e) e.classList.toggle('act', on); };
  mark(false);
  p.act = Math.max(0, Math.min(p.shown.length - 1, (p.act < 0 ? p.at : p.act) + step)); p.list.show(p.act);
  mark(true);
}
$('pickMenu').addEventListener('mousedown', (e) => { e.preventDefault(); const d = e.target.closest('.pickItem'); if (d && PICK) takePick(PICK.shown[Number(d.dataset.i)]); });
document.querySelector('.namesTable').addEventListener('scroll', closePick);
window.addEventListener('resize', closePick);
function pickList(input) {
  input.addEventListener('focus', () => openPick(input, false));
  input.addEventListener('click', () => { if (!PICK) openPick(input, false); });
  input.addEventListener('blur', closePick);
  input.addEventListener('input', (e) => { if (e.isTrusted) openPick(input, true); });
  input.addEventListener('keydown', (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1, PageDown: 10, PageUp: -10 }[e.key];
    if (step) { e.preventDefault(); if (PICK) movePick(step); else openPick(input, false); }
    else if (e.key === 'Enter' && PICK && PICK.act >= 0) { e.preventDefault(); takePick(PICK.shown[PICK.act]); }
    else if (e.key === 'Escape' && PICK) { e.stopPropagation(); closePick(); }
  });
}
function openNames() {
  if (!NAMES || !NAMES.ok) return;
  const sure = NAMES.slots.filter(s => s.pick && SURE.has(s.pick.how)).length;
  const check = NAMES.slots.filter(s => !s.pick || CHECK.has(s.pick.how)).length;
  $('namesHead').innerHTML = NAMES.missing.toLocaleString() + ' names the exe looks for are not in this database. For each one, choose the row of the database that takes its place (the game gives that row the rules of the old one: league size, promotions, cups).'
    + '<br><span class="ok">Green</span>: the database\'s own exe or the same name written another way (' + sure + '). <span class="warn">Yellow</span>: a guess, check it (' + check + '). Others: the row in the same place of the list or with a similar name. A row can stand in for only one name.';
  const body = $('namesBody');
  body.innerHTML = NAMES.slots.map((s, k) => {
    const how = s.pick ? s.pick.how : '';
    const chips = s.options.filter(o => !s.pick || o.name !== s.pick.name).slice(0, 4).map(o => '<button class="chip" data-k="' + k + '" data-v="' + esc(o.name) + '" title="' + esc(NAMES.how[o.how]) + '">' + esc(o.name) + '</button>').join('');
    return '<tr data-k="' + k + '" class="' + (SURE.has(how) ? 'sure' : CHECK.has(how) || !how ? 'check' : '') + '">'
      + '<td>' + KIND[s.table] + '</td><td>' + esc(s.looks.join(' / ')) + (s.writable ? '' : ' <span class="warn">(cannot be written)</span>') + '</td>'
      + '<td><input type="text" autocomplete="off" data-t="' + s.table + '" value="' + esc(s.pick ? s.pick.name : '') + '"' + (s.writable ? '' : ' disabled') + '></td>'
      + '<td><span class="why">' + esc(how ? NAMES.how[how] : 'no suggestion') + '</span><br>' + chips + '</td></tr>';
  }).join('');
  for (const c of body.querySelectorAll('.chip')) c.addEventListener('click', () => { const tr = c.closest('tr'); tr.querySelector('input').value = c.dataset.v; tr.querySelector('.why').textContent = 'your choice'; tr.className = ''; checkNames(); });
  for (const i of body.querySelectorAll('input')) pickList(i);
  for (const i of body.querySelectorAll('input')) i.addEventListener('input', () => { const tr = i.closest('tr'); tr.querySelector('.why').textContent = 'your choice'; tr.className = ''; checkNames(); });
  $('namesFilter').value = 'all'; $('namesFind').value = '';
  filterNames(); checkNames();
  $('namesDlg').classList.remove('hidden');
}
function filterNames() {
  const f = $('namesFilter').value, q = lower($('namesFind').value.trim());
  for (const tr of $('namesBody').children) {
    const s = NAMES.slots[Number(tr.dataset.k)];
    const val = tr.querySelector('input').value;
    let show = f === 'all' || tr.classList.contains('check') || tr.classList.contains('bad');
    if (q) show = show && (lower(s.looks.join(' ')).includes(q) || lower(val).includes(q));
    tr.classList.toggle('hidden', !show);
  }
}
// every name must be a row of the database that nothing else takes
function checkNames() {
  const picks = {}, seen = new Map(), bad = [];
  for (const tr of $('namesBody').children) {
    const s = NAMES.slots[Number(tr.dataset.k)];
    const input = tr.querySelector('input');
    if (input.disabled) continue;
    const v = input.value.trim();
    let why = '';
    const row = v ? rowSet(s.table).get(v.toLowerCase()) : null;
    if (!v && NAMES.short && NAMES.short[s.table]) { tr.classList.remove('bad'); tr.title = 'no row left: stays missing'; continue; }
    if (!v) why = 'empty';
    else if (!row) why = 'not a row of this database';
    else if (NAMES.used[s.table].includes(lower(row))) why = 'already found for another name';
    else { const key = s.table + '|' + lower(row); if (seen.has(key)) why = 'chosen twice'; else seen.set(key, s.i); }
    tr.classList.toggle('bad', !!why);
    tr.title = why;
    if (why) bad.push(s.looks[0] + ': ' + why); else picks[s.i] = row;
  }
  const left = NAMES.slots.filter(s => !(s.i in picks)).length;
  $('namesMsg').innerHTML = !bad.length && left ? '<span class="warn">' + left + ' names have no row left in this database and stay missing: the game still stops until rows are added for them.</span>' : bad.length ? '<span class="warn">' + bad.length + ' to fix (red): ' + esc(bad.slice(0, 3).join('; ')) + (bad.length > 3 ? '...' : '') + '</span>' : '';
  $('namesWrite').disabled = bad.length > 0;
  return bad.length ? null : picks;
}
async function writeNames() {
  const picks = checkNames();
  if (!picks) return;
  $('namesWrite').disabled = true;
  const r = await window.api.applyNames(EXE.path, picks, false);
  if (r.make) { $('namesDlg').classList.add('hidden'); makeDbExe(r.make); return; }
  if (r.canceled) { $('namesWrite').disabled = false; return; }
  if (!r.ok) { $('namesMsg').innerHTML = '<span class="err">' + esc(r.error) + '</span>'; $('namesWrite').disabled = false; return; }
  $('namesDlg').classList.add('hidden');
  EXE = r.info; NAMES = r.names; renderExe(); renderNames();
  status('<b>Done.</b> ' + Object.keys(picks).length.toLocaleString() + ' names of this database written into ' + esc(EXE.name) + '.'
    + (NAMES.ok && NAMES.missing ? ' <span class="warn">Still missing: ' + NAMES.missing + ' (in code another patch or the maker of a database changed). The game will stop at them: this database probably needs its maker\'s exe (put it next to this one with another name and use "Make it from").</span>' : ' The database now has every name the exe looks for.')
    + (r.backupMade ? '<br>Backup of the exe as it was: ' + esc(r.backupMade.split(/[\\/]/).pop()) : ''), 'ok');
}
async function originalNames() {
  if (!EXE || !NAMES) return;
  const r = await window.api.applyNames(EXE.path, null, true);
  if (!r.ok) { status(esc(r.error), 'err'); return; }
  EXE = r.info; NAMES = r.names; renderExe(); renderNames();
  status('The exe looks for its own names again.', 'ok');
}

// ------------------------------------------------------------ actions
async function makeDbExe(src) {
  if (!EXE) return;
  status('Building the exe...');
  const r = await window.api.makeDbExe(EXE.path, { exe: src.exe || null, id: src.id || null });
  if (r.canceled) { status(''); return; }
  if (!r.ok) { status(esc(r.error), 'err'); return; }
  EXE = r.info; renderExe(); loadNames();
  const L = ['<b>Done: ' + esc(EXE.name) + ' is now the exe of this database (the code of ' + esc(r.title) + ', with your patches).</b><ul>' + r.done.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>'];
  if (r.skipped.length) L.push('<span class="warn">Not possible on it (the maker changed the same code):</span><ul>' + r.skipped.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>');
  if (r.backupMade) L.push('Backup of the exe as it was: ' + esc(r.backupMade.split(/[\\/]/).pop()));
  status(L.join('<br>'), 'ok');
}
async function loadExe(path) { EXE = path ? await window.api.describe(path) : null; status(''); renderExe(); loadNames(); }
async function choose() { const r = await window.api.choose(); if (!r) return; EXE = r; status(''); renderExe(); loadNames(); }

function request() {
  const options = {};
  for (const o of INFO.options) { const cb = $('opt_' + o.id); if (!cb.disabled) options[o.id] = cb.checked; }
  const externals = {};
  for (const id of EXT_BOXES) externals[id] = $('ext_' + id).checked;
  return {
    exe: EXE.path, year: yearValue(), yearMode: mode(), dataYears: Number($('dataYears').value), compYears: Number($('compYears').value), titles: $('titles').checked, cutHistory: $('cutHistory').checked && !$('cutHistory').disabled, keepHistory: $('keepHistory').checked && !$('keepHistory').disabled,
    options, speed: Number($('speed').value), currency: Number($('currency').value) || null, resolution: $('resolution').value,
    convertPictures: $('convertPictures').checked && !$('convertPictures').disabled, noCd: $('noCd').checked, externals, school: school(),
  };
}

// Warning before Apply: large nations whose under-21 side would have too few players (more than in 2001)
function u21Warning() {
  const p = dataPlan(), y = startYear();
  if (!p || !EXE.data || !EXE.data.births || !(y >= INFO.min) || mode() === 'comp') return null;
  const move = (p.target - (p.d.dataYear != null ? p.d.dataYear : INFO.base)) + loadShift();
  const lim = ageLimits();
  const now = ageCounts(EXE.data.births, y, move, lim), ref = ageCounts(EXE.data.births, INFO.base, 0, lim);
  return now.shortU21 > ref.shortU21 ? now.shortU21 + ' of ' + now.bigNations + ' large nations (2001: ' + ref.shortU21 + ')' : null;
}
function askLocal(q) {
  return new Promise((resolve) => { showAsk(Object.assign({ id: 0, local: resolve }, q)); });
}

async function apply() {
  if (!EXE || !EXE.ok) return;
  const w = u21Warning();
  if (w) {
    const a = await askLocal({
      type: 'warning', message: 'Under-21 Sides Would Have Too Few Players',
      detail: 'With these settings ' + w + ' would have fewer than 16 players for their under-21 side. The game gives large nations (more than 500 people) no stand-in players, so a match of such a side stops with "virtual_staff..cpp 195" and "match_eng..cpp 612", and the game then crashes.\n\nMoving the dates with the year (the second or third choice) keeps these as in 2001.\n\nApply anyway?',
      buttons: ['Cancel', 'Apply Anyway'], defaultId: 0, cancelId: 0,
    });
    if (a !== 1) return;
  }
  $('bApply').disabled = true;
  status('');
  const r = await window.api.apply(request());
  $('progress').textContent = '';
  if (r.canceled) { update(); return; }
  if (!r.ok) { status(esc(r.error), 'err'); update(); return; }
  EXE = r.info;
  renderExe();
  loadNames();
  const skippedHtml = r.skipped && r.skipped.length ? '<span class="warn">Not done, because the exe has other code in those places (another patch or the maker of its database changed it):</span><ul>' + r.skipped.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>' : '';
  if (r.same) { status((skippedHtml || '') + 'Nothing to change: the exe and the Data folder already are like this.', skippedHtml ? 'warn' : 'ok'); return; }
  const L = ['<b>Done.</b><ul>' + r.done.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>'];
  if (skippedHtml) L.push(skippedHtml);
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
  EXE = r.info; renderExe(); loadNames();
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
  const id = ASK.id, local = ASK.local; ASK = null;
  $('ask').classList.add('hidden');
  if (local) local(i); else window.api.answer(id, i);
}
document.addEventListener('keydown', (e) => {
  if (ASK && e.key === 'Escape') answerAsk(ASK.cancelId);
  else if (e.key === 'Escape' && !$('namesDlg').classList.contains('hidden')) $('namesDlg').classList.add('hidden');
});

const GUIDE = [
  ['Change The Start Year', ['Choose the cm0102.exe of your game and write the year.', 'Only The Start Year is right for a database of that season. The second choice moves the dates of people and winners too, so a database of 2001 can start in another year.', 'Press Apply and start a new game: a saved game keeps the year it began with.', 'Close the game first: Windows does not let anyone change an exe that is running.']],
  ['Check And Fix', ['Looks at the exe and at its database: names that are missing, the code of the maker of an old database, a start year that is not whole, a patch that does not suit an old season. Every problem has its ways out, and one is marked Recommended. Do All Recommended does them in one go.']],
  ['Go Back', ['Undo Last Change puts the exe and the Data files back as they were before the last change. Restore Exe Backup brings back the exe from before the first change.']],
  ['Good To Know', ['Works only with the original exe, version 3.9.68. The launcher of CM 01-02 Bosman Edition does not start a changed exe.', 'Put the exe that comes with an old database next to yours, under another name: this tool then takes the code of its maker from it.']],
];
const showGuide = () => showModal('<div class="guideText">' + GUIDE.map(([h, l]) => '<h3>' + h + '</h3>' + l.map(t => '<div>' + esc(t) + '</div>').join('')).join('') + '</div>', true);

async function init() {
  window.api.onAsk(showAsk);
  INFO = await window.api.info();
  const s = await window.api.getSettings();
  document.documentElement.dataset.theme = s.theme === 'light' ? 'light' : 'dark'; picked('pTheme', s.theme === 'light' ? 'light' : 'dark');
  I18N.set(s.lang); picked('pLang', I18N.lang());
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
  $('compYears').addEventListener('input', update);
  for (const id of ['compYears', 'dataYears', 'keepHistory', 'cutHistory', 'resolution', 'ext_veryyoung', 'ext_veryold', 'ext_staffages']) $(id).addEventListener('change', update);
  for (const r of document.querySelectorAll('input[name=mode]')) r.addEventListener('change', update);
  $('titles').addEventListener('change', () => window.api.setSettings({ titles: $('titles').checked }));
  $('bApply').addEventListener('click', apply);
  $('bRevert').addEventListener('click', () => { fillForm(); status(''); });
  $('bSuggested').addEventListener('click', suggested);
  $('bBackup').addEventListener('click', restoreBackup);
  $('bUndo').addEventListener('click', undoLast);
  $('bHelp').addEventListener('click', showGuide);
  for (const b of $('pTheme').children) b.addEventListener('click', () => setTheme(b.dataset.v));
  for (const b of $('pLang').children) b.addEventListener('click', () => setLang(b.dataset.v));
  $('bNames').addEventListener('click', openNames);
  $('bNamesOrig').addEventListener('click', originalNames);
  $('namesCancel').addEventListener('click', () => $('namesDlg').classList.add('hidden'));
  $('namesWrite').addEventListener('click', writeNames);
  $('namesFilter').addEventListener('change', filterNames);
  $('namesFind').addEventListener('input', filterNames);
  $('namesReset').addEventListener('click', openNames);
  window.api.onProgress((t) => { $('progress').textContent = t; });
  window.api.onMenu((a) => {
    if (a === 'open') choose();
    else if (a === 'openFolder') { if (EXE) window.api.openFolder(EXE.path); }
    else if (a === 'undo') undoLast();
    else if (a === 'restore') { if (EXE && EXE.backup) restoreBackup(); }
    else if (a === 'rescan') { if (EXE) loadExe(EXE.path); }
    else if (a === 'guide') showGuide();
    else if (a === 'langEn') setLang('en');
    else if (a === 'langEl') setLang('el');
    else if (a === 'themeDark') setTheme('dark');
    else if (a === 'themeLight') setTheme('light');
    else if (a === 'about') showModal('<b>CM Start Year</b><br>Version ' + esc(INFO.version) + '<br><br>Start year and CM0102Patcher options for Championship Manager 01/02 (cm0102.exe 3.9.68).<br><br>'
      + 'The exe changes are those of CM0102Patcher by Nick (with work by Tapani, Saturn, xeno and the champman0102.co.uk community). '
      + 'Extra patches: Assistant Pick IX, Find Player Search - School, Load All Competitions, Allow Very Young Players, Allow Young And Old (staff), by their authors (CM0102Patcher Misc Patches). Allow Very Old Players: this tool.<br>Database names: the list of names the game looks up comes from CM Database Tool (made with the key table of the CM 01/02 Bosman Edition source).<br><br>Free and open source software (MIT license): everyone can take the code.<br>Parts of CM 01-02 Bosman Edition (maxevans60): PolyForm Noncommercial, not for sale.<br><a href="https://github.com/Executor21/CM-Start-Year" target="_blank">github.com/Executor21/CM-Start-Year</a><br><br>\u00a9 2026 Executor21');
  });
  if (s.exe) await loadExe(s.exe);
  update();
}

init();
