'use strict';
// "Check And Fix": what is wrong with the open exe and its database, each with its ways out and one marked.
// Pure: it gets what the window already knows (describe, analyseNames) and gives a list; `exeStep` makes the
// new exe of the ways that change only the exe. The caller shows it, asks once and writes it as one change.
const sy = require('../cm0102-core/exe/core/startyear');
const pt = require('../cm0102-core/exe/core/patcher');
const guard = require('../cm0102-core/exe/core/guard');

const LEAVE = { id: 'leave', label: 'Leave it as it is', text: 'Nothing changes here.' };
const season = (y) => y + '/' + String(y + 1).slice(2);
const n = (x) => x.toLocaleString('en-US');

// the year of a database, from the winners of its leagues: the last year that is about as full as the one before
// it, or the next one when that year is full and nothing comes after it (a season that has not begun has no
// winners). A few rows of a later year do not count. Only years before 2001 are an answer (else null).
function historyYear(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), c = new Map();
  for (let i = 0; i + 26 <= bytes.length; i += 26) { const y = v.getInt16(i + 8, true); c.set(y, (c.get(y) || 0) + 1); }
  const last = [...c.keys()].sort((a, b) => b - a).find(y => c.get(y) >= 20 && c.get(y) >= (c.get(y - 1) || 0) / 2);
  const full = c.get(last) >= 0.9 * Math.max(...[1, 2, 3].map(k => c.get(last - k) || 0)) && !c.get(last + 1), y = full ? last + 1 : last;
  return y >= sy.MIN_YEAR && y < sy.BASE_YEAR ? y : null;
}
// about the year of a database, from its players: one in twenty is younger than 17 or so
function birthYear(births) {
  if (!births) return null;
  const l = Object.entries(births.players).map(([y, [k]]) => [Number(y), k]).sort((a, b) => b[0] - a[0]);
  let left = l.reduce((a, x) => a + x[1], 0) / 20;
  if (left < 50) return null;
  for (const [y, k] of l) if ((left -= k) <= 0) return y + 17;
  return null;
}

// info: describe() of the exe; names: analyseNames(); ctx: { historyYear, birthYear, backupGood }
function problems(info, names, ctx) {
  const out = [];
  if (!info || !info.ok) return out;
  const add = (p) => { p.recommended = (p.ways.find(w => w.rec) || p.ways[0]).id; out.push(p); };
  const d = info.data || {};

  // code that jumps into nothing
  const stops = (info.problems || []).filter(p => p.level === 'stop');
  if (stops.length) add({ id: 'hook', level: 'stop', title: 'Code that jumps into nothing', text: stops.map(p => p.text).join('\n'), ways: [
    ...(ctx.backupGood ? [{ id: 'backup', rec: true, label: 'Put back the backup of the exe', text: 'The backup next to the exe does not have this fault. Patches that went in after it are lost.' }] : []),
    { id: 'hand', rec: !ctx.backupGood, label: 'I put it right myself', text: 'Choose an exe without this fault, or put the whole patch in again with the tool it came from.' }] });

  // the database asks for the code of its maker, or only for its names
  const own = names && names.ok ? names.own || [] : [], dbcode = names && names.ok ? names.dbcode || [] : [];
  let make = false;
  if (names && names.ok && names.readable && (names.missing || (names.ours && (own.length || dbcode.length)))) {
    const fits = own.filter(x => x.missing === 0), from = fits.length ? fits : own;
    const src = from.length ? from.map(x => ({ id: 'make:exe:' + x.path, name: x.name })) : dbcode.map(x => ({ id: 'make:id:' + x.id, name: x.title + ' (kept in the tool)' }));
    const canNames = names.missing && names.area !== 'unknown', left = names.slots.filter(s => !s.pick || !s.writable).length;
    const guess = names.slots.filter(s => s.pick && (s.pick.how === 'near' || s.pick.how === 'guess')).length;
    // the exe already is what its maker made (Saturn's own looks for some names that its database lacks, and works)
    const done = names.makerExe && from.some(x => x.missing === names.missing);
    if (done) { /* nothing to put right */ } else if (src.length) {
      make = true;
      add({ id: 'maker', level: 'stop', title: 'This database needs the code of its maker', text: 'Its maker changed the code of the game too: dates, competitions, rules of its time. Without that code the game stops or crashes.', ways: [
        ...src.map((s, i) => ({ id: s.id, rec: i === 0, label: 'Make the exe from ' + s.name, text: 'The code of the maker, with your patches on top. The start year becomes that of the maker.' })), LEAVE] });
    } else if (names.makerExe) {
      add({ id: 'names', level: 'tip', title: 'This exe has the code of a maker', text: n(names.missing) + ' names look missing, but that code may find them in another way.', ways: [
        { id: 'leave', rec: true, label: 'Use it as it is', text: 'Right when this exe came with this database.' }, { id: 'open', label: 'Open the list of names', text: 'You choose the row of the database for each name.' }] });
    } else {
      const short = Object.keys(names.short || {}).length > 0, sure = canNames && !left && !guess && !short && names.missing <= 100;
      const all = canNames && !left && !short;
      add({ id: 'names', level: 'stop', title: 'The database lacks ' + n(names.missing) + ' names that the exe looks for', text: 'The game stops with "index.cpp 5809" when it does not find one of them.' + (short ? ' The database has fewer rows than the exe needs, so some names stay missing until rows are added (CM Database Tool).' : ''), ways: [
        ...(all ? [{ id: 'write', rec: sure, label: 'Write the names of this database into the exe', text: guess ? n(guess) + ' of them are a guess: look at them in the list first.' : 'Every name has a row that fits it.' }] : []),
        { id: 'hand', rec: !sure, label: 'I put the exe of this database next to mine', text: 'When the database came with its own exe: copy that one here under another name and press F5. The code of its maker is then taken from it. With so many names missing, the names alone are often not enough.' },
        { id: 'open', label: 'Open the list of names', text: 'You choose the row of the database for each name.' }, LEAVE] });
    }
  }

  // Load All Competitions with a database of an older season
  for (const p of (info.problems || []).filter(x => x.level !== 'stop')) {
    const can = p.id && pt.EXTERNAL[p.id] && info.externals[p.id] === 'on' && !(info.externalsBlocked || {})[p.id];
    if (can && !make) add({ id: 'rule:' + p.id, level: 'warn', title: pt.EXTERNAL[p.id].label + ' does not suit this exe', text: p.text, ways: [
      { id: 'out:' + p.id, rec: true, label: 'Take it out', text: 'Only this patch goes out, the others stay.' }, LEAVE] });
    else if (!make) add({ id: 'rule:' + (p.id || out.length), level: 'warn', title: 'A patch that may cause a problem', text: p.text, ways: [{ id: 'hand', rec: true, label: 'I look at it myself', text: 'This tool cannot take it out.' }] });
  }

  // an old start year that an older version, or another tool, wrote only in part
  if (!make && !info.yearBlocked && (info.longAgoRight === false || info.seasonsRight === false || info.firstWorldCupRight === false)) {
    const t = [];
    if (info.longAgoRight === false) t.push('The transfer lists of the computer clubs still have the date of the original game: the game can stop with "transfer_manager..cpp 10691".');
    if (info.seasonsRight === false) t.push(info.year < 1980 ? 'No league match is played before 1980.' : 'Some World Cup qualifiers are not played before 2004.');
    if (info.firstWorldCupRight === false) t.push('The first World Cup does not have its real nations: the game can stop with "world_cup..cpp 1438".');
    add({ id: 'year', level: 'stop', title: 'The start year ' + info.year + ' is not whole', text: t.join(' '), ways: [
      { id: 'whole', rec: true, label: 'Write the numbers that are missing', text: 'The year stays ' + info.year + '. Start a new game after it: a saved game is not repaired.' }, LEAVE] });
  }

  // a database of an older season with an exe that starts in 2001: the year is a reading of its winners, and its
  // players must agree with it
  // the exe that came with the database, next to this one, knows the year for certain
  const ownExe = own.find(x => x.missing === 0 && x.year >= sy.MIN_YEAR && x.year < sy.BASE_YEAR), ownYear = ownExe && ownExe.year;
  if (!make && !stops.length && !info.yearBlocked && info.year === sy.BASE_YEAR && !info.bosman && (ownYear || (ctx.historyYear && ctx.birthYear)) && d.folder && !d.originalDb && d.dataYearFrom !== 'marker') {
    const y = ctx.historyYear, by = ctx.birthYear, agree = y < 2000 && by >= y - 4 && by <= y + 2;   // some databases of 2001 end like one of 2000
    const mine = { id: 'hand', label: 'I choose the year myself', text: 'Write it in the box Start Year and press Apply.' };
    if (ownYear) add({ id: 'older', level: 'warn', title: 'The exe of this database starts in ' + ownYear + ', yours in 2001', text: 'Found next to yours: ' + ownExe.name + '.', ways: [
      { id: 'start:' + ownYear, rec: true, label: 'Start the game in ' + ownYear, text: 'Only the exe changes. No date of the database is moved.' },
      { id: 'make:exe:' + ownExe.path, label: 'Make the exe from ' + ownExe.name, text: 'The code of the maker, with your patches on top. The start year becomes that of the maker.' }, LEAVE] });
    else if (agree) add({ id: 'older', level: 'warn', title: 'The database looks like one of ' + season(y) + ', the exe starts in 2001', text: 'The winners of its leagues end there, and the ages of its players fit. Look if this is the season of your database.', ways: [
      { id: 'start:' + y, rec: true, label: 'Start the game in ' + y, text: 'Only the exe changes. No date of the database is moved.' }, mine, LEAVE] });
    else if (by < 1998) add({ id: 'older', level: 'warn', title: 'The database looks older than 2001, the exe starts in 2001', text: 'Its players fit a season near ' + by + ', the winners of its leagues another one.', ways: [{ ...mine, rec: true }, LEAVE] });
  }

  if (d.folder && d.euroCfg === false && !info.bosman) add({ id: 'euro', level: 'tip', title: 'There is no euro.cfg in the Data folder', text: 'Each database comes with its own. Without it a new game can stop at "Initialising game data". Some older databases are meant to be played without one.', ways: [
    { id: 'hand', rec: true, label: 'I copy it myself', text: 'Copy the euro.cfg of this database into the Data folder, if it has one.' }] });
  if (d.missing && d.missing.length) add({ id: 'files', level: 'warn', title: 'Files are missing from the Data folder', text: 'Missing: ' + d.missing.join(', ') + '. The dates of this database cannot be moved.', ways: [
    { id: 'hand', rec: true, label: 'I copy them myself', text: 'Copy them from the database you installed.' }] });
  const rank = { stop: 0, warn: 1, tip: 2 };
  return out.sort((a, b) => rank[a.level] - rank[b.level]);
}

// one way that changes only the exe. Returns { bytes, note } or throws.
function exeStep(buf, way) {
  const put = (fn, note) => {
    const next = fn(Uint8Array.from(buf));
    if (guard.foreign(buf, next).length) throw new Error('Other code is in those places of the exe.');
    return { bytes: next, note };
  };
  const year = sy.currentYear(buf);
  if (way === 'whole') return put((b) => { if (!sy.longAgoRight(b)) sy.writeLongAgo(b, year); if (!sy.seasonsRight(b)) sy.writeSeasons(b, year); if (!sy.firstWorldCupRight(b)) sy.writeFirstWorldCup(b, year); return b; }, 'The numbers of the start year are whole.');
  if (way.startsWith('out:')) { const id = way.slice(4); return put((b) => pt.setExternal(b, id, false), 'Taken out: ' + pt.EXTERNAL[id].label + '.'); }
  if (way.startsWith('start:')) {
    const to = Number(way.slice(6));
    const all = to < sy.BASE_YEAR && pt.externalState(buf, 'loadallcomps') === 'on';   // it does not suit an older season
    return put((b) => sy.setStartYear(all ? pt.setExternal(b, 'loadallcomps', false) : b, to, { titles: true }).bytes, 'The game starts in ' + to + '.' + (all ? ' Taken out: ' + pt.EXTERNAL.loadallcomps.label + '.' : ''));
  }
  throw new Error('Unknown way: ' + way);
}

module.exports = { problems, exeStep, historyYear, birthYear };
