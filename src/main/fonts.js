/* Slaxx3D – find installed system fonts (TTF/OTF) on Windows, macOS and Linux and read their names.
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');

function fontDirs() {
  const home = os.homedir();
  if (process.platform === 'win32') {
    const win = process.env.WINDIR || 'C:\\Windows';
    const local = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
    return [path.join(win, 'Fonts'), path.join(local, 'Microsoft', 'Windows', 'Fonts')];
  }
  if (process.platform === 'darwin') {
    return ['/System/Library/Fonts', '/System/Library/Fonts/Supplemental', '/Library/Fonts', path.join(home, 'Library', 'Fonts')];
  }
  return ['/usr/share/fonts', '/usr/local/share/fonts', path.join(home, '.fonts'), path.join(home, '.local', 'share', 'fonts')];
}

function readNames(file) {
  let fd;
  try {
    fd = fs.openSync(file, 'r');
    const head = Buffer.alloc(12);
    fs.readSync(fd, head, 0, 12, 0);
    const ver = head.readUInt32BE(0);
    if (ver !== 0x00010000 && ver !== 0x4F54544F && ver !== 0x74727565) return null; // TrueType, 'OTTO', 'true'
    const n = head.readUInt16BE(4);
    const dir = Buffer.alloc(n * 16);
    fs.readSync(fd, dir, 0, dir.length, 12);
    let off = -1, len = 0;
    for (let i = 0; i < n; i++) {
      if (dir.toString('latin1', i * 16, i * 16 + 4) === 'name') { off = dir.readUInt32BE(i * 16 + 8); len = dir.readUInt32BE(i * 16 + 12); }
    }
    if (off < 0 || len > 2e6) return null;
    const t = Buffer.alloc(len);
    fs.readSync(fd, t, 0, len, off);
    const count = t.readUInt16BE(2), strOff = t.readUInt16BE(4);
    const names = {};
    for (let i = 0; i < count; i++) {
      const r = 6 + i * 12;
      const pid = t.readUInt16BE(r), eid = t.readUInt16BE(r + 2), lid = t.readUInt16BE(r + 4), nid = t.readUInt16BE(r + 6);
      const l = t.readUInt16BE(r + 8), o = t.readUInt16BE(r + 10);
      if (![1, 2, 4, 16, 17].includes(nid)) continue;
      const raw = t.subarray(strOff + o, strOff + o + l);
      let s = null, prio = 0;
      if (pid === 3 && (eid === 1 || eid === 0 || eid === 10)) {
        const sw = Buffer.from(raw); sw.swap16(); s = sw.toString('utf16le');
        prio = lid === 0x409 ? 3 : (lid === 0x407 ? 2 : 1);
      } else if (pid === 1 && eid === 0) { s = raw.toString('latin1'); prio = 0.5; }
      else if (pid === 0) { const sw = Buffer.from(raw); if (sw.length % 2 === 0) { sw.swap16(); s = sw.toString('utf16le'); prio = 1; } }
      if (s && (!names[nid] || names[nid].p < prio)) names[nid] = { s: s.replace(/\0/g, '').trim(), p: prio };
    }
    const family = (names[16] || names[1] || {}).s;
    const style = (names[17] || names[2] || {}).s || 'Regular';
    if (!family) return null;
    return { family, style, full: (names[4] || {}).s || family + ' ' + style };
  } catch (e) {
    return null;
  } finally {
    if (fd != null) try { fs.closeSync(fd); } catch (e) { /* */ }
  }
}

let cache = null;
function listFonts() {
  if (cache) return cache;
  const out = [], seen = new Set();
  const walk = (dir, depth) => {
    if (depth > 5 || out.length > 4000) return;
    let ents;
    try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
    for (const e of ents) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p, depth + 1);
      else if (/\.(ttf|otf)$/i.test(e.name)) {
        const n = readNames(p);
        if (!n) continue;
        const key = (n.family + '|' + n.style).toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ path: p, family: n.family, style: n.style, full: n.full });
      }
    }
  };
  for (const d of fontDirs()) walk(d, 0);
  out.sort((a, b) => a.family.localeCompare(b.family) || styleRank(a.style) - styleRank(b.style) || a.style.localeCompare(b.style));
  cache = out;
  return out;
}
function styleRank(s) { s = s.toLowerCase(); return s === 'regular' || s === 'normal' || s === 'book' || s === 'roman' ? 0 : s === 'bold' ? 1 : s.includes('italic') || s.includes('oblique') ? (s.includes('bold') ? 3 : 2) : 4; }

module.exports = { listFonts, readNames, fontDirs };
