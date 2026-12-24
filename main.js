'use strict';
const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const sy = require('./src/cm0102-core/exe/core/startyear');
const pt = require('./src/cm0102-core/exe/core/patcher');
const plan = require('./src/core/plan');
const ds = require('./src/core/datashift');
const rgn = require('./src/core/rgn');
const dbn = require('./src/cm0102-core/exe/core/dbnames');
const dbc = require('./src/core/dbcode');

const APP_NAME = 'CM Start Year';
app.setName(APP_NAME);
// settings in %APPDATA%\CM Start Year, also for the portable exe
app.setPath('userData', path.join(app.getPath('appData'), APP_NAME));

let win = null;

const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
function readSettings() { try { return JSON.parse(fs.readFileSync(settingsFile(), 'utf8')); } catch (e) { return {}; } }
function writeSettings(obj) {
  try { fs.mkdirSync(path.dirname(settingsFile()), { recursive: true }); fs.writeFileSync(settingsFile(), JSON.stringify(obj, null, 2)); } catch (e) { /* ignore */ }
}
function patchSettings(p) { const s = { ...readSettings(), ...p }; writeSettings(s); return s; }

const send = (action) => { if (win && !win.isDestroyed()) win.webContents.send('menu', action); };

function buildMenu() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: '&File', submenu: [
      { label: '&Open cm0102.exe…', accelerator: 'CmdOrCtrl+O', click: () => send('open') },
      { label: 'Open The Game &Folder', click: () => send('openFolder') },
      { type: 'separator' },
      { label: 'E&xit', click: () => app.quit() },
    ] },
    { label: '&View', submenu: [
      { label: '&Dark Theme', click: () => send('themeDark') },
      { label: '&Light Theme', click: () => send('themeLight') },
    ] },
    { label: '&Help', submenu: [
      { label: '&About ' + APP_NAME, click: () => send('about') },
    ] },
  ]));
}

function createWindow() {
  const s = readSettings();
  const b = s.bounds || {};
  win = new BrowserWindow({
    width: b.width || 980, height: b.height || 860, x: b.x, y: b.y, minWidth: 760, minHeight: 560,
    title: APP_NAME, backgroundColor: '#0f1626', icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  if (s.maximized) win.maximize();
  buildMenu();
  win.loadFile(path.join(__dirname, 'src', 'renderer', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\/github\.com\/Executor21\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.on('close', () => {
    const cur = readSettings();
    cur.maximized = win.isMaximized();
    if (!win.isMaximized() && !win.isMinimized()) cur.bounds = win.getBounds();
    writeSettings(cur);
  });
  win.on('closed', () => { win = null; });
}

// ---------------------------------------------------------------- files

const BACKUP_SUFFIX = '.before-start-year.bak';
const MARKER = 'CM Start Year.json';      // in Data: the year the dates of the Data files are for
const DATA_FILES = ['index.dat', 'staff.dat', 'player_setup.cfg', ...ds.HISTORY.map(h => h.file)];

// a file in a folder, whatever its case (the game's files differ in case between installs)
function findFile(dir, name) {
  try {
    const hit = fs.readdirSync(dir).find(f => f.toLowerCase() === name.toLowerCase());
    return hit ? path.join(dir, hit) : null;
  } catch (e) { return null; }
}
function dataDir(exe) { return findFile(path.dirname(exe), 'Data'); }

// Bosman Edition next to (or above) this exe: its launcher only runs an untouched cm0102.exe.
function bosmanFolder(exe) {
  const dir = path.dirname(exe);
  for (const d of [dir, path.dirname(dir)]) {
    try { if (fs.readdirSync(d).some(f => /^CM 01-02 Bosman Edition\.exe$/i.test(f))) return d; } catch (e) { /* ignore */ }
  }
  return null;
}

const u8 = (b) => new Uint8Array(b.buffer, b.byteOffset, b.length);

function readMarker(dd) {
  try { return JSON.parse(fs.readFileSync(path.join(dd, MARKER), 'utf8')); } catch (e) { return null; }
}

// Birth years of players and non-players (for the age check of the screen): { players: {year: [n, nLate]},
// nonPlayers: {...} }, nLate = born after day 194 (the game's age rule: 2001 - year - (day > 194)).
function birthYears(staff, index) {
  const t = ds.staffTable(ds.readIndex(index));
  if (t.size !== 157) return null;
  const v = new DataView(staff.buffer, staff.byteOffset, staff.byteLength);
  const out = { players: {}, nonPlayers: {}, bigNations: [], clubs: [] };
  const clubBirths = new Map();
  const staffPerNation = new Map(), u21 = new Map();
  for (let i = 0; i < t.count; i++) {
    const p = t.offset + i * t.size;
    if (p + t.size > staff.length) break;
    const day = v.getInt16(p + 16, true), year = v.getUint16(p + 18, true);
    const nation = v.getInt32(p + 26, true);
    if (nation >= 0) staffPerNation.set(nation, (staffPerNation.get(nation) || 0) + 1);
    if (year < 1901 || year > 2099) continue;
    const club = v.getInt32(p + 57, true);
    if (club >= 0 && v.getInt32(p + 145, true) >= 0) {
      // a club's players by birth year (a late birthday counts as the next year: age = start - year - 1)
      const m = clubBirths.get(club) || new Map(); const k = day > 194 ? year + 1 : year; m.set(k, (m.get(k) || 0) + 1); clubBirths.set(club, m);
    }
    if (nation >= 0 && v.getInt32(p + 145, true) >= 0) {
      const m = u21.get(nation) || new Map(); m.set(year, (m.get(year) || 0) + 1); u21.set(nation, m);
    }
    const kind = v.getInt32(p + 145, true) >= 0 ? out.players : v.getInt32(p + 153, true) >= 0 ? out.nonPlayers : null;
    if (!kind) continue;
    const e = kind[year] || (kind[year] = [0, 0]);
    e[0]++; if (day > 194) e[1]++;
  }
  // nations with more than 500 people: the game gives their under-21 side no virtual players
  // (VIRTUAL_STAFF top-up, test at 0x90dd5d), so they need real players born late enough
  for (const m of clubBirths.values()) { let n = 0; for (const c of m.values()) n += c; if (n >= 15) out.clubs.push(Object.fromEntries(m)); }
  for (const [nation, n] of staffPerNation) if (n > 500) out.bigNations.push(Object.fromEntries(u21.get(nation) || []));
  return out;
}

function describeData(exe, exeInfo) {
  const dd = dataDir(exe);
  if (!dd) return { folder: null };
  const files = {};
  for (const f of DATA_FILES) files[f] = findFile(dd, f);
  const out = { folder: dd, missing: DATA_FILES.filter(f => !files[f]), euroCfg: !!findFile(dd, 'euro.cfg') };
  try {
    if (files['staff.dat']) {
      const fd = fs.openSync(files['staff.dat'], 'r'); const head = Buffer.alloc(64); fs.readSync(fd, head, 0, 64, 0); fs.closeSync(fd);
      out.originalDb = ds.isOriginalDatabase(u8(head));
    }
    if (files['staff.dat'] && files['index.dat']) out.births = birthYears(u8(fs.readFileSync(files['staff.dat'])), u8(fs.readFileSync(files['index.dat'])));
    out.lastYears = {};
    for (const h of ds.HISTORY) if (files[h.file]) out.lastYears[h.file] = ds.lastYear(u8(fs.readFileSync(files[h.file])), h);
  } catch (e) { out.error = e.message; }
  // the year the dates of the Data files are for
  const m = readMarker(dd);
  if (m && Number.isInteger(m.dataYear)) { out.dataYear = m.dataYear; out.dataYearFrom = 'marker'; }
  else if (exeInfo && exeInfo.ok) {
    // no marker: as CM0102Patcher assumes, its old method moved them with the exe (unless its date-shift code is there)
    out.dataYear = exeInfo.dateShift || exeInfo.year === sy.BASE_YEAR ? sy.BASE_YEAR : exeInfo.year;
    out.dataYearFrom = 'guess';
  }
  return out;
}

function sha256(b) { return crypto.createHash('sha256').update(b).digest('hex'); }

function describe(exe) {
  let buf;
  try { buf = fs.readFileSync(exe); } catch (e) { return { path: exe, ok: false, error: e.message }; }
  const info = plan.describeExe(u8(buf));
  const sha = crypto.createHash('sha256').update(buf).digest('hex');
  const backup = exe + BACKUP_SUFFIX;
  return {
    ...info, path: exe, name: path.basename(exe), sha256: sha,
    original: sha === sy.PRISTINE_SHA256,
    backup: fs.existsSync(backup) ? backup : null,
    bosman: bosmanFolder(exe),
    data: describeData(exe, info),
    error: info.ok ? null : 'This is not cm0102.exe version 3.9.68 (the last official patch). Only that version can be changed.',
  };
}

function writeFileSafe(file, bytes) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, bytes);
  const back = fs.readFileSync(tmp);
  if (Buffer.compare(back, Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length)) !== 0) {
    try { fs.unlinkSync(tmp); } catch (e) { /* ignore */ }
    throw new Error('The written file did not read back the same: ' + path.basename(file));
  }
  let lastErr = null;
  for (let i = 0; i < 10; i++) {   // Windows: a virus scanner can hold the file for a moment
    try { fs.renameSync(tmp, file); return; } catch (e) { lastErr = e; const until = Date.now() + 200; while (Date.now() < until) { /* wait */ } }
  }
  try { fs.unlinkSync(tmp); } catch (e) { /* ignore */ }
  throw lastErr;
}

function friendly(e) {
  if (e && (e.code === 'EBUSY' || e.code === 'EPERM' || e.code === 'EACCES'))
    return 'Windows did not allow writing ' + (e.path ? path.basename(e.path) : 'a file') + '. Close the game if it is running, and check that the folder is not read-only (a game in Program Files may need this tool to be run as administrator).';
  return e && e.message ? e.message : String(e);
}

// message boxes (CMSY_TEST_ANSWER=0 answers them all with the first button, for automatic UI tests)
// Questions are shown by the app's own window (same look as the rest), not by a Windows box.
let askSeq = 0;
function ask(opts) {
  if (process.env.CMSY_TEST_ANSWER != null) return Promise.resolve({ response: Number(process.env.CMSY_TEST_ANSWER) });
  if (!win || win.isDestroyed()) return Promise.resolve({ response: opts.cancelId != null ? opts.cancelId : 1 });
  const id = ++askSeq;
  return new Promise((resolve) => {
    ipcMain.once('ask:answer:' + id, (_e, r) => resolve({ response: Number.isInteger(r) ? r : opts.cancelId }));
    win.webContents.send('ask', { id, type: opts.type || 'question', message: opts.message || '', detail: opts.detail || '',
      buttons: opts.buttons || ['OK'], defaultId: opts.defaultId != null ? opts.defaultId : 0, cancelId: opts.cancelId != null ? opts.cancelId : 1 });
  });
}

const progress = (text) => { if (win && !win.isDestroyed()) win.webContents.send('progress', text); };

// ---------------------------------------------------------------- the Data part of an Apply
// Returns { writes: [{file, bytes}], done: [text], dataYear } without writing anything.
function planData(info, req) {
  const d = info.data;
  const out = { writes: [], done: [], dataYear: d.dataYear, extra: [] };
  if (!d.folder) return out;
  const year = req.year;                     // the start year of the exe after this change
  const now = d.dataYear != null ? d.dataYear : sy.BASE_YEAR;
  // the year the Data dates should be for after this change
  let target;
  if (req.yearMode === 'data') target = now + (Number(req.dataYears) || 0);
  else if (req.yearMode === 'patcher') target = (year < sy.BASE_YEAR || d.originalDb) ? year : sy.BASE_YEAR;
  else target = now;                         // only the start year: the Data dates stay
  const shift = target - now;
  const cut = !!req.cutHistory;
  const compBy = req.yearMode === 'comp' ? (Number(req.compYears) || 0) : 0;   // "Move only the competition history dates"
  if (!shift && !cut && !compBy) { out.dataYear = target; return out; }
  if (d.missing.length) throw new Error('The Data folder lacks ' + d.missing.join(', ') + ', so its dates cannot be changed.');
  const file = (n) => findFile(d.folder, n);
  const cur = {};
  for (const n of DATA_FILES) cur[n] = u8(fs.readFileSync(file(n)));
  const changed = new Set();
  if (shift) {
    progress('Moving the dates of the Data files by ' + shift + ' years...');
    cur['staff.dat'] = ds.shiftStaff(cur['staff.dat'], cur['index.dat'], shift);
    cur['player_setup.cfg'] = ds.shiftPlayerSetup(cur['player_setup.cfg'], shift);
    // nation rows: whole 4-year cycles counted from 2001, so moving there and back gives the same file
    const ns = ds.nationStep(target - sy.BASE_YEAR) - ds.nationStep(now - sy.BASE_YEAR);
    for (const h of ds.HISTORY) {
      if (req.keepHistory && ds.COMP_HISTORY.includes(h.file)) continue;   // competition histories stay in their real years
      cur[h.file] = ds.shiftHistory(cur[h.file], h, shift, false, ns);
    }
    ['staff.dat', 'player_setup.cfg', ...ds.HISTORY.map(h => h.file).filter(f => !(req.keepHistory && ds.COMP_HISTORY.includes(f)))].forEach(n => changed.add(n));
    const off = file('officials.dat');
    if (off) { cur['officials.dat'] = ds.shiftOfficials(u8(fs.readFileSync(off)), shift); changed.add('officials.dat'); }
    out.done.push('Data: dates of people' + (off ? ', referees' : '') + ', contracts, player_setup.cfg, ' + (req.keepHistory ? 'player career histories' : 'club and staff histories') + ' moved by ' + (shift > 0 ? '+' : '') + shift
      + ' years' + (req.keepHistory ? ', competition histories kept in their real years' : ', nation competition history by ' + (ns > 0 ? '+' : '') + ns + ' (whole 4-year cycles)') + '; the Data dates are now for a ' + target + ' start');
  }
  if (compBy) {
    progress('Moving the competition history by ' + compBy + ' years...');
    const ns = ds.nationStep(compBy);
    for (const n of ds.COMP_HISTORY) {
      const spec = ds.HISTORY.find(h => h.file === n);
      cur[n] = ds.shiftHistory(cur[n], spec, compBy, false, n === 'nation_comp_history.dat' ? ns : null);
      changed.add(n);
    }
    out.done.push('Data: only the competition histories (club, nation, staff) moved by ' + (compBy > 0 ? '+' : '') + compBy + ' years (nation competitions by ' + (ns > 0 ? '+' : '') + ns + ', whole 4-year cycles); people, contracts and player career histories stay');
  }
  if (cut) {
    progress('Deleting history after ' + year + '...');
    const from = year + 1;
    const hookOn = req.yearMode === 'patcher' ? (year > sy.BASE_YEAR && !d.originalDb) : req.yearMode === 'only' ? false : !!info.dateShift;
    const keepComp = req.yearMode === 'patcher' ? !!req.keepHistory : !!info.keepHistory;
    const L = hookOn ? year - sy.BASE_YEAR : 0;
    const hookShift = (name) => name === 'staff_history.dat' ? L
      : name === 'staff_comp_history.dat' || keepComp ? 0
      : name === 'nation_comp_history.dat' ? ds.nationStep(L) : L;
    const index = Uint8Array.from(cur['index.dat']);
    const parts = [];
    let nextId = 0, clubRemoved = 0;
    for (const name of ['club_comp_history.dat', 'nation_comp_history.dat', 'staff_comp_history.dat', 'staff_history.dat']) {
      const spec = ds.HISTORY.find(h => h.file === name);
      // club and nation competition histories are one list in the game: nation ids follow club ids
      const first = name === 'nation_comp_history.dat' ? nextId : 0;
      // years the game adds again while it loads (CM0102Patcher's date-shift code in the exe), so that the rows
      // that END UP after the start year are the ones deleted
      const r = ds.cutHistory(cur[name], spec, from - hookShift(name), first);
      if (name === 'club_comp_history.dat') { nextId = r.kept; clubRemoved = r.removed; }
      // with club rows gone the nation rows get new ids, also when none of them is deleted
      if (r.removed || (name === 'nation_comp_history.dat' && clubRemoved)) { cur[name] = r.bytes; changed.add(name); }
      if (r.removed) {
        ds.setIndexCount(index, name, r.kept);
        parts.push(name.replace('.dat', '') + ' ' + r.removed);
      }
    }
    if (parts.length) {
      cur['index.dat'] = index; changed.add('index.dat');
      out.done.push('Data: history from ' + from + ' on deleted (' + parts.join(', ') + ' rows)');
    } else out.done.push('Data: no history from ' + from + ' on to delete');
  }
  for (const n of changed) out.writes.push({ file: file(n) || path.join(d.folder, n), bytes: cur[n] });
  out.dataYear = target;
  return out;
}

// pictures for a new screen resolution (as CM0102Patcher: bkg1280_800.rgn, m800.mbr, g800.mbr)
function planPictures(exe, width, height, convertPictures) {
  const out = { writes: [], done: [], pictures: [] };
  const dd = dataDir(exe);
  if (!dd || (width === 800 && height === 600)) return out;
  const menuWidth = width > 800 ? 126 : 90;
  const jobs = [['DEFAULT_PIC.RGN', 'bkg1280_800.rgn', width, height], ['match.mbr', 'm800.mbr', menuWidth, height], ['game.mbr', 'g800.mbr', menuWidth, height]];
  for (const [src, dst, w, h] of jobs) {
    const s = findFile(dd, src);
    if (!s) continue;
    out.writes.push({ file: findFile(dd, dst) || path.join(dd, dst), bytes: rgn.convert(u8(fs.readFileSync(s)), w, h) });
  }
  if (out.writes.length) out.done.push('Data: background and menu pictures made for ' + width + ' x ' + height);
  if (convertPictures) {
    const pd = findFile(path.dirname(exe), 'Pictures');
    if (pd) out.pictures = fs.readdirSync(pd).filter(f => /\.rgn$/i.test(f)).map(f => path.join(pd, f));
  }
  return out;
}

// ---------------------------------------------------------------- IPC

ipcMain.handle('settings:get', () => readSettings());
ipcMain.handle('settings:set', (_e, p) => patchSettings(p));
ipcMain.handle('app:info', () => ({
  version: app.getVersion().replace(/\.0$/, ''), min: sy.MIN_YEAR, max: sy.MAX_YEAR, base: sy.BASE_YEAR,
  options: pt.OPTIONS.map(o => ({ id: o.id, label: o.label, tapaniOff: !!o.tapaniOff })),
  speeds: pt.SPEEDS, resolutions: pt.RESOLUTIONS.map(([w, h]) => w + 'x' + h),
  externals: Object.fromEntries(Object.entries(pt.EXTERNAL).map(([k, v]) => [k, v.label])),
  suggested: plan.SUGGESTED,
}));

ipcMain.handle('exe:choose', async () => {
  const s = readSettings();
  const r = await dialog.showOpenDialog(win, {
    title: 'Choose the game\'s cm0102.exe',
    defaultPath: s.exe ? path.dirname(s.exe) : undefined,
    filters: [{ name: 'cm0102.exe', extensions: ['exe'] }, { name: 'All files', extensions: ['*'] }],
    properties: ['openFile'],
  });
  if (r.canceled || !r.filePaths.length) return null;
  patchSettings({ exe: r.filePaths[0] });
  return describe(r.filePaths[0]);
});

ipcMain.handle('exe:describe', (_e, exe) => (exe && fs.existsSync(exe) ? describe(exe) : null));
ipcMain.handle('exe:openFolder', (_e, exe) => { if (exe && fs.existsSync(exe)) shell.showItemInFolder(exe); });

ipcMain.handle('exe:apply', async (_e, req) => {
  const exe = req.exe;
  const info = describe(exe);
  if (!info.ok) return { ok: false, error: info.error };
  if (req.yearMode === 'comp') {
    const n = Number(req.compYears);
    if (!Number.isInteger(n) || n === 0 || Math.abs(n) > 200) return { ok: false, error: 'Choose how many years to move the competition history: a whole number, not 0.' };
    req.year = info.year;
  }
  if (req.yearMode === 'data') {
    const n = Number(req.dataYears);
    if (!Number.isInteger(n) || n === 0 || Math.abs(n) > 60) return { ok: false, error: 'Choose how many years to move the dates: a whole number, not 0, at most 60 either way.' };
    req.year = info.year;
  }
  const year = Number(req.year);
  if (!Number.isInteger(year) || year < sy.MIN_YEAR || year > sy.MAX_YEAR) return { ok: false, error: 'Choose a year from ' + sy.MIN_YEAR + ' to ' + sy.MAX_YEAR + '.' };
  req.year = year;
  if (req.yearMode !== 'data' && req.yearMode !== 'comp' && year !== info.year && info.yearBlocked)
    return { ok: false, error: 'The start year of this exe cannot be changed: its year places hold code that another patch or the maker of a database changed. Keep the year at ' + info.year + ' (or use "Move only the Data dates").' };
  try {
    progress('Working out the changes...');
    const exeBuf = fs.readFileSync(exe);
    const ex = plan.patchExe(u8(exeBuf), { ...req, year: req.yearMode === 'data' || req.yearMode === 'comp' ? null : req.year, originalDb: !!info.data.originalDb });
    const data = planData(info, req);
    let pics = { writes: [], done: [], pictures: [] };
    if (req.resolution) {
      const [w, h] = req.resolution.split('x').map(Number);
      if (w !== info.resolution.width || h !== info.resolution.height || req.convertPictures) pics = planPictures(exe, w, h, req.convertPictures);
    }
    const exeChanged = Buffer.compare(Buffer.from(ex.bytes.buffer, ex.bytes.byteOffset, ex.bytes.length), exeBuf) !== 0;
    const done = [...ex.done, ...data.done, ...pics.done];
    if (!exeChanged && !data.writes.length && !pics.writes.length && !pics.pictures.length) return { ok: true, same: true, info: describe(exe), done, skipped: ex.skipped };

    progress('');
    // patch check: never write an exe that would crash; ask about patches that do not suit the database
    const stops = ex.problems.filter(p => p.level === 'stop'), warns = ex.problems.filter(p => p.level !== 'stop');
    if (exeChanged && stops.length)
      return { ok: false, error: 'Patch check: these changes would leave code that crashes the game, so nothing was written.\n\n' + stops.map(p => p.text).join('\n') };
    if (exeChanged && warns.length) {
      const r = await ask({
        type: 'warning', buttons: ['Write it anyway', 'Cancel'], defaultId: 1, cancelId: 1, title: APP_NAME,
        message: 'Patch check: this may cause a problem in the game.',
        detail: warns.map(p => p.text).join('\n\n') + '\n\nYou can untick it and press Apply again.',
      });
      if (r.response !== 0) return { ok: false, canceled: true };
    }
    if (info.bosman && exeChanged) {
      const r = await ask({
        type: 'warning', buttons: ['Change it anyway', 'Cancel'], defaultId: 1, cancelId: 1, title: APP_NAME,
        message: 'This cm0102.exe belongs to CM 01-02 Bosman Edition.',
        detail: 'Bosman Edition only starts with the untouched cm0102.exe 3.9.68, so after this change it will refuse to start until you restore the backup.\n\nBosman Edition has its own start year: choose it when you start a new game there.\n\nChange this exe anyway (for example to play the original game from this folder)?',
      });
      if (r.response !== 0) return { ok: false, canceled: true };
    }
    if (data.writes.length) {
      const r = await ask({
        type: 'question', buttons: ['Change the Data files', 'Cancel'], defaultId: 0, cancelId: 1, title: APP_NAME,
        message: 'This also changes files in the Data folder:',
        detail: data.writes.map(w => path.basename(w.file)).join(', ') + '\n\n' + data.done.join('\n') + '\n\nThe files as they are now are copied first to Data\\CM Start Year backup\\.',
      });
      if (r.response !== 0) return { ok: false, canceled: true };
    }

    // backups
    let backupMade = null, dataBackup = null;
    if (exeChanged) {
      const backup = exe + BACKUP_SUFFIX;
      if (!fs.existsSync(backup)) { fs.copyFileSync(exe, backup); backupMade = backup; }
    }
    const allData = [...data.writes, ...pics.writes].filter(w => fs.existsSync(w.file));
    if (allData.length) {
      const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
      dataBackup = path.join(info.data.folder, 'CM Start Year backup', stamp);
      fs.mkdirSync(dataBackup, { recursive: true });
      for (const w of allData) fs.copyFileSync(w.file, path.join(dataBackup, path.basename(w.file)));
      const marker = path.join(info.data.folder, MARKER);
      if (fs.existsSync(marker)) fs.copyFileSync(marker, path.join(dataBackup, MARKER));
    }
    // writes: Data first, the exe last
    const before = [];   // the Data files as they were: when one cannot be written, those already written go back
    try {
      for (const w of [...data.writes, ...pics.writes]) {
        progress('Writing ' + path.basename(w.file) + '...');
        const old = fs.existsSync(w.file) ? fs.readFileSync(w.file) : null;
        writeFileSafe(w.file, w.bytes);
        before.push([w.file, old]);
      }
    } catch (e) {
      for (const [f, old] of before.reverse()) { if (old) writeFileSafe(f, old); else fs.rmSync(f, { force: true }); }
      throw e;
    }
    if (info.data.folder) {
      fs.writeFileSync(path.join(info.data.folder, MARKER), JSON.stringify({ dataYear: data.dataYear, exeYear: year, by: APP_NAME + ' ' + app.getVersion(), at: new Date().toISOString() }, null, 2));
    }
    let picCount = 0;
    if (pics.pictures.length) {
      const [w, h] = req.resolution.split('x').map(Number);
      for (const f of pics.pictures) {
        const src = u8(fs.readFileSync(f));
        let sz; try { sz = rgn.size(src); } catch (e) { continue; }
        if (sz.width === w && sz.height === h) continue;
        progress('Pictures: ' + (++picCount) + ' ' + path.basename(f));
        // CM0102Patcher crops 35 px off the top and 100 px off the bottom for 800x600 -> 1280x800
        const crop = sz.width === 800 && sz.height === 600 && w === 1280 && h === 800 ? { top: 35, bottom: 100 } : {};
        writeFileSafe(f, rgn.convert(src, w, h, crop));
      }
      done.push('Pictures folder: ' + picCount + ' pictures made ' + w + ' x ' + h);
    }
    if (exeChanged) { progress('Writing ' + path.basename(exe) + '...'); writeFileSafe(exe, ex.bytes); }
    progress('');
    return { ok: true, backupMade, dataBackup, info: describe(exe), done, skipped: ex.skipped };
  } catch (e) {
    progress('');
    return { ok: false, error: friendly(e) };
  }
});

ipcMain.handle('exe:restoreBackup', async (_e, exe) => {
  const backup = exe + BACKUP_SUFFIX;
  if (!fs.existsSync(backup)) return { ok: false, error: 'There is no backup next to this exe.' };
  const r = await ask({
    type: 'question', buttons: ['Restore', 'Cancel'], defaultId: 1, cancelId: 1, title: APP_NAME,
    message: 'Put back the exe as it was before the first change?',
    detail: path.basename(backup) + ' will replace ' + path.basename(exe) + '. The backup file stays. Data files are not changed: their backups are in Data\\CM Start Year backup\\.',
  });
  if (r.response !== 0) return { ok: false, canceled: true };
  try {
    writeFileSafe(exe, fs.readFileSync(backup));
    return { ok: true, info: describe(exe) };
  } catch (e) {
    return { ok: false, error: friendly(e) };
  }
});

// ---------------------------------------------------------------- database names
// Other game exes of the same database (its maker's exe, e.g. "CM 197071 Fast.exe"): their names are
// the best suggestions. Exes of 5 to 40 MB in the game folder and the Data folder, not this one.
function databaseExes(exe) {
  const out = [];
  const dirs = [path.dirname(exe), dataDir(exe)].filter(Boolean);
  const self = path.resolve(exe).toLowerCase();
  for (const d of dirs) {
    let list = [];
    try { list = fs.readdirSync(d); } catch (e) { continue; }
    for (const f of list) {
      if (!/\.exe$/i.test(f)) continue;
      const full = path.join(d, f);
      if (path.resolve(full).toLowerCase() === self) continue;
      let st; try { st = fs.statSync(full); } catch (e) { continue; }
      if (st.size < 5e6 || st.size > 40e6) continue;
      const bytes = u8(fs.readFileSync(full));
      const xn = dbn.exeNames(bytes);
      if (!xn.readable || xn.ours) continue;   // not one this tool wrote names into
      out.push({ name: f, path: full, bytes });
    }
  }
  return out;
}

function analyseNames(exe) {
  const dd = dataDir(exe);
  if (!dd) return { ok: false, error: 'No Data folder next to this exe.' };
  try {
    const buf = u8(fs.readFileSync(exe));
    const db = dbn.readDatabase(dd);
    const exes = databaseExes(exe);
    const a = dbn.analyse(buf, db, exes);
    // the database's own exes: those that have every name of the database were made for it
    const own = exes.map(r => { const x = dbn.analyse(r.bytes, db, []); return { name: r.name, path: r.path, missing: x.missing, year: sy.currentYear(r.bytes) }; });
    // exes of old databases that the tool can build: the one whose names all fit this database
    const dbcode = [];
    let restorable = false;
    if (a.missing || a.ours) {
      const orig = dbc.restoreOriginal(buf);
      restorable = sha256(orig) === sy.PRISTINE_SHA256;
      if (restorable) for (const p of dbc.list()) if (dbn.analyse(dbc.build(orig, p.id), db, []).missing === 0) dbcode.push(p);
    }
    const written = dbn.exeNames(buf).slots.filter(s => s.changed).length;
    // this exe already holds code the tool does not know (a database's maker, e.g. Saturn's exe): the names
    // it seems to miss may be found another way by that code, and writing names into it can break it
    const makerExe = !a.ours && plan.describeExe(buf).makerCode;
    return {
      ok: true, own, makerExe, dbcode, restorable, readable: a.readable, total: a.total, missing: a.missing, notWritable: a.notWritable, unknown: a.unknown, refs: a.refs, ours: a.ours, written, short: a.short,
      area: dbn.areaState(buf),
      slots: a.slots.filter(s => !s.ok && s.dup == null).map(s => ({ i: s.i, table: s.table, label: s.label, looks: s.now.length ? s.now : s.original,
        original: s.original[0], writable: s.writable, pick: s.pick || null, options: s.options })),
      rows: a.rows, used: a.used, how: dbn.HOW,
    };
  } catch (e) { return { ok: false, error: friendly(e) }; }
}

ipcMain.handle('names:analyse', (_e, exe) => analyseNames(exe));
// picks: { slot index: database row name }
ipcMain.handle('names:apply', async (_e, exe, picks, restore) => {
  try {
    const buf = u8(fs.readFileSync(exe));
    let names = picks || {};
    if (restore) { names = {}; dbn.exeNames(buf).slots.forEach(s => { names[s.i] = s.original[0]; }); }
    else {
      // a database that comes with its maker's exe (Saturn, the old databases) needs the maker's code too:
      // with only the names fixed the game stops (Saturn: date..cpp 114, CM 70-71: date..cpp 121)
      const a = analyseNames(exe);
      const src = a.ok ? ((a.own || []).length ? { exe: a.own.slice().sort((x, y) => x.missing - y.missing)[0].path, label: a.own.slice().sort((x, y) => x.missing - y.missing)[0].name }
        : (a.dbcode || []).length ? { id: a.dbcode[0].id, label: a.dbcode[0].title + ' (kept in the tool)' } : null) : null;
      if (!src && a.ok && a.makerExe) {
        const q = await ask({ type: 'warning', title: APP_NAME,
          message: 'This exe already has its maker\'s code.',
          detail: 'Another tool or the maker of a database changed the game\'s code in this exe (Saturn\'s exe, for example). '
            + 'If it came with this database it already works with it as it is: writing names into it can make the game crash.\n\n'
            + 'To put your patches on it, rename it (for example "cm0102 saturn.exe"), put your own cm0102.exe in its place, open that one and use "Make it from".',
          buttons: ['Fix names anyway', 'Cancel'], defaultId: 1, cancelId: 1 });
        if (q.response !== 0) return { ok: false, canceled: true };
      }
      if (src) {
        const q = await ask({ type: 'warning', title: APP_NAME,
          message: 'This database needs its maker\'s code, not only its names.',
          detail: 'It comes with its own exe (' + src.label + '). Its maker changed the game\'s code as well (dates, competitions). '
            + 'With only the names fixed the game crashes or stops (Saturn: date..cpp 114, CM 70-71: date..cpp 121).\n\n'
            + '"Make it from ' + src.label + '" makes your exe from the maker\'s code with your patches on top.',
          buttons: ['Make it from ' + src.label, 'Fix names anyway', 'Cancel'], defaultId: 0, cancelId: 2 });
        if (q.response === 0) return { ok: false, make: src };
        if (q.response !== 1) return { ok: false, canceled: true };
      }
    }
    const r = dbn.writeNames(buf, names);
    const backup = exe + BACKUP_SUFFIX;
    let backupMade = null;
    if (!fs.existsSync(backup)) { fs.copyFileSync(exe, backup); backupMade = backup; }
    writeFileSafe(exe, r.bytes);
    return { ok: true, backupMade, names: analyseNames(exe), info: describe(exe) };
  } catch (e) { return { ok: false, error: friendly(e) }; }
});

// The exe of an old database, built from the user's exe (set back to the original) with the user's patches.
// The exe of a database made from the user's exe: from the exe that comes with the database (its maker's
// code as it is now), or else from the changes the tool carries; then the user's patches on top.
// src: { exe: path of the database's own exe } or { id: stored changes }
ipcMain.handle('dbcode:make', async (_e, exe, src) => {
  try {
    const buf = u8(fs.readFileSync(exe));
    const user = plan.describeExe(buf);
    let base, title, from;
    if (src.exe) {
      base = dbc.fromMakerExe(u8(fs.readFileSync(src.exe)));
      if (!sy.isV3968(base)) return { ok: false, error: path.basename(src.exe) + ' is not a cm0102.exe 3.9.68 build.' };
      title = path.basename(src.exe); from = path.basename(src.exe);
    } else {
      const p = dbc.load(src.id);
      const orig = dbc.restoreOriginal(buf);
      if (sha256(orig) !== sy.PRISTINE_SHA256) return { ok: false, error: 'This exe has changes the tool does not know, so the original exe cannot be got back from it. Choose the untouched cm0102.exe 3.9.68 (or its backup) and try again.' };
      base = dbc.build(orig, src.id);
      if (sha256(base) !== p.sha256) return { ok: false, error: 'Building the exe of ' + p.title + ' did not give the maker\'s exe.' };
      title = p.title; from = p.from + ' (kept in the tool)';
    }
    const r = dbc.withUserPatches(base, user);
    const stops = r.problems.filter(p => p.level === 'stop');
    if (stops.length) return { ok: false, error: 'Patch check: the exe made this way would crash the game, so nothing was written.\n\n' + stops.map(p => p.text).join('\n') };
    const warns = r.problems.filter(p => p.level !== 'stop').map(p => p.text);
    const q = await ask({ type: 'question', message: 'Make ' + path.basename(exe) + ' the exe of this database?',
      detail: 'The code of ' + from + ' (the database\'s maker), with your patches on top:\n\n'
        + (r.done.length ? r.done.join('\n') : '(no patches)') + (r.skipped.length ? '\n\nNot possible on it (the maker changed the same code):\n' + r.skipped.join('\n') : '')
        + (r.leftOut.length ? '\n\nLeft out (patch check, not for this database):\n' + r.leftOut.join('\n') : '')
        + (warns.length ? '\n\nPatch check:\n' + warns.join('\n') : '')
        + '\n\nStart year ' + sy.currentYear(base) + ' (the maker\'s). A backup of the exe as it is now is kept.',
      buttons: ['Make it', 'Cancel'], defaultId: 0, cancelId: 1 });
    if (q.response !== 0) return { ok: true, canceled: true };
    const backup = exe + BACKUP_SUFFIX;
    let backupMade = null;
    if (!fs.existsSync(backup)) { fs.copyFileSync(exe, backup); backupMade = backup; }
    writeFileSafe(exe, r.bytes);
    return { ok: true, title, done: r.done, skipped: [...r.skipped, ...r.leftOut], backupMade, info: describe(exe) };
  } catch (e) { return { ok: false, error: friendly(e) }; }
});

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
