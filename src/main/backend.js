/* Slaxx3D – backend operations shared by the Electron main process and the dev server.
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
'use strict';
const fs = require('fs');
const path = require('path');
const { VideoEncoder, version } = require('./encoder.js');
const { listFonts } = require('./fonts.js');

const encoders = new Map();
let encId = 0;

function toBuffer(data) {
  if (data == null) return Buffer.alloc(0);
  if (typeof data === 'string') return Buffer.from(data, 'utf8');
  if (Buffer.isBuffer(data)) return data;
  if (data instanceof ArrayBuffer) return Buffer.from(data);
  if (ArrayBuffer.isView(data)) return Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  return Buffer.from(JSON.stringify(data));
}

const ops = {
  async writeFile(p, data) {
    fs.mkdirSync(path.dirname(p), { recursive: true });
    const tmp = p + '.tmp-' + process.pid;
    fs.writeFileSync(tmp, toBuffer(data));
    fs.renameSync(tmp, p);
    return { path: p, size: fs.statSync(p).size };
  },
  async readFile(p) {
    return new Uint8Array(fs.readFileSync(p));
  },
  async exists(p) { try { fs.accessSync(p); return true; } catch (e) { return false; } },
  async mkdir(p) { fs.mkdirSync(p, { recursive: true }); return true; },

  async videoStart(opts) {
    const enc = new VideoEncoder(opts);
    const id = ++encId;
    encoders.set(id, enc);
    return id;
  },
  async videoFrame(id, data) {
    const enc = encoders.get(id);
    if (!enc) throw new Error('unknown encoder');
    await enc.write(toBuffer(data));
    return true;
  },
  async videoFinish(id) {
    const enc = encoders.get(id);
    if (!enc) throw new Error('unknown encoder');
    encoders.delete(id);
    return enc.finish();
  },
  async videoCancel(id) {
    const enc = encoders.get(id);
    if (enc) { encoders.delete(id); enc.cancel(); }
    return true;
  },
  async ffmpegVersion() { return version(); },
  async listFonts() { return listFonts(); }
};

function cancelAll() { for (const [id, enc] of encoders) { enc.cancel(); encoders.delete(id); } }

module.exports = { ops, cancelAll, toBuffer };
