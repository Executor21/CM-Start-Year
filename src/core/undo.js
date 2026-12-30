'use strict';
// One step back for everything: before a change writes a file, the file as it is goes into a folder of the app.
// Only a change that finished replaces the one before it. Used by main.js (writeFileSafe calls keep).
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const sha = (f) => { try { return crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'); } catch (e) { return null; } };
const same = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();

class UndoStore {
  constructor(dir) { this.dir = dir; this.now = null; }
  file(which, name) { return path.join(this.dir(), which, name); }
  read() { try { return JSON.parse(fs.readFileSync(this.file('last', 'undo.json'), 'utf8')); } catch (e) { return null; } }
  begin(exe) { this.abort(); fs.mkdirSync(this.file('new', ''), { recursive: true }); this.now = { exe, files: [] }; }
  keep(file) {
    if (!this.now || this.now.files.some(f => same(f.file, file))) return;
    const was = fs.existsSync(file), copy = was ? String(this.now.files.length) : null;
    if (was) fs.copyFileSync(file, this.file('new', copy));
    this.now.files.push({ file, copy });
  }
  commit() {
    if (!this.now) return;
    const now = this.now; this.now = null;
    for (const f of now.files) f.after = sha(f.file);
    now.at = new Date().toISOString();
    fs.writeFileSync(this.file('new', 'undo.json'), JSON.stringify(now, null, 1));
    fs.rmSync(this.file('last', ''), { recursive: true, force: true });
    fs.renameSync(this.file('new', ''), this.file('last', ''));
  }
  abort() { this.now = null; fs.rmSync(this.file('new', ''), { recursive: true, force: true }); }
  has(exe) { const l = this.read(); return !!l && same(l.exe, exe); }
  // the files of the last change, and those that something else changed after it
  look() { const l = this.read(); return { files: l.files.map(f => f.file), changed: l.files.filter(f => sha(f.file) !== f.after).map(f => f.file) }; }
  // the files go back, the exe last; write: (file, bytes)
  back(write) {
    const l = this.read();
    for (const f of l.files) if (f.copy === null) fs.rmSync(f.file, { force: true }); else write(f.file, fs.readFileSync(this.file('last', f.copy)));
    fs.rmSync(this.file('last', ''), { recursive: true, force: true });
  }
}
module.exports = { UndoStore };
