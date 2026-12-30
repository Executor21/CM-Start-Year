'use strict';
// Every text that the window shows has its Greek text.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const EL = require('../src/renderer/lang_el');
const low = new Map(Object.entries(EL.text).map(([k, v]) => [k.toLowerCase(), v]));
function tr(s) {
  const t = low.get(s.toLowerCase()); if (t !== undefined) return t;
  for (const [re, to] of EL.patterns) { const m = re.exec(s); if (m) return typeof to === 'function' ? to(...m.slice(1).map(x => x === undefined ? '' : x), tr) : to.replace(/\$(\d)/g, (_, n) => m[n] ?? ''); }
  const l = s.split(/(?<=[.!?]) (?=[A-Z0-9])/).map(x => (x === s ? null : tr(x)));
  return l.length > 1 && l.every(x => x !== null) ? l.join(' ') : null;
}
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const greek = (list) => { assert.deepEqual([...new Set(list)].filter(s => tr(s) === null), []); for (const s of list) assert.ok(!/undefined|\$\d/.test(tr(s)), tr(s)); };
const lit = (s) => [...s.matchAll(/'((?:[^'\\]|\\.)+)'/g)].map(m => m[1].replace(/\\'/g, "'"));

test('labels and tips of the window', () => {
  const html = read('src/renderer/index.html').replace(/<(script|style|title)[\s\S]*?<\/\1>/g, '').replace(/<span class="pick notr"[\s\S]*?<\/span>/, '').replace(/&amp;/g, '&');
  greek([...html.matchAll(/>([^<>]+)</g)].map(m => m[1].trim()).concat([...html.matchAll(/ (?:title|placeholder)="([^"]+)"/g)].map(m => m[1])).filter(s => /[a-z]{2}/i.test(s) && !/^(NO-CD|PA180|&|Assistant Pick IX|Load All Comp)/.test(s)));
});
test('menu bar and the window that chooses the exe', () => {
  const l = [...read('main.js').matchAll(/\bT\('((?:[^'\\]|\\.)+)'\)/g)].map(m => m[1].replace(/\\'/g, "'"));
  assert.ok(l.length > 14); assert.deepEqual(l.filter(s => EL.text[s] === undefined), []);
});
test('How To Use', () => { const app = read('src/renderer/app.js'), a = app.indexOf('const GUIDE = ['); const l = lit(app.slice(a, app.indexOf('\n];', a))); assert.ok(l.length > 8); greek(l); });
test('Check And Fix: titles, ways and notes', () => {
  const src = read('src/core/solve.js'), l = [...src.matchAll(/(?:label|text|title): '((?:[^'\\]|\\.)+)'(?! \+)/g)].map(m => m[1].replace(/\\'/g, "'"));
  assert.ok(l.length > 25);
  greek([...l, '3 of 4 findings are put right in one go with the ways that are marked.', 'Make the exe from CM 70-71 v3 (kept in the tool)', 'Make the exe from a.exe', 'The database lacks 1,020 names that the exe looks for', '12 of them are a guess: look at them in the list first.', 'Load All Competitions does not suit this exe',
    'The start year 1970 is not whole', 'The year stays 1970. Start a new game after it: a saved game is not repaired.', 'The database looks like one of 1996/97, the exe starts in 2001', 'Its players fit a season near 1994, the winners of its leagues another one.', 'Start the game in 1996', 'The exe of this database starts in 1991, yours in 2001', 'Found next to yours: CM91.exe.', 'The game starts in 1996. Taken out: Load All Competitions.',
    'Missing: index.dat. The dates of this database cannot be moved.', 'The exe has the code of cm77.exe.', 'Your patches on it: On: a, On: b.', '561 names of this database go into the exe.', '475 names look missing, but that code may find them in another way.']);
});
