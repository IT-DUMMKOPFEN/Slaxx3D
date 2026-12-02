/* Slaxx3D – video encoder (FFmpeg pipe). Pure Node, used by Electron main and the dev server.
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
'use strict';
const { spawn, execFile } = require('child_process');
const fs = require('fs');

let FFMPEG = process.env.SLAXX_FFMPEG || null;
function ffmpegPath() {
  if (FFMPEG) return FFMPEG;
  try {
    let p = require('ffmpeg-static');
    if (p && p.includes('app.asar') && !p.includes('app.asar.unpacked')) p = p.replace('app.asar', 'app.asar.unpacked');
    if (p && fs.existsSync(p)) { FFMPEG = p; return p; }
  } catch (e) { /* not installed */ }
  FFMPEG = 'ffmpeg';
  return FFMPEG;
}

function version() {
  return new Promise((resolve) => {
    execFile(ffmpegPath(), ['-hide_banner', '-version'], { windowsHide: true }, (err, out) => {
      resolve(err ? null : String(out).split('\n')[0]);
    });
  });
}

/* quality: crf + preset; codec: h264 */
function buildArgs(o) {
  const crf = Math.max(0, Math.min(51, Math.round(o.crf != null ? o.crf : 20)));
  const preset = o.preset || 'medium';
  return [
    '-y', '-hide_banner', '-loglevel', 'error', '-nostdin',
    '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${o.width}x${o.height}`, '-r', String(o.fps || 25), '-i', 'pipe:0',
    '-c:v', 'libx264', '-preset', preset, '-crf', String(crf),
    '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-movflags', '+faststart',
    '-metadata', 'comment=Made with Slaxx3D – Done by IT-DUMMKOPFEN',
    o.path
  ];
}

class VideoEncoder {
  constructor(opts) {
    if (opts.width % 2 || opts.height % 2) throw new Error('width/height must be even');
    this.opts = opts;
    this.frameBytes = opts.width * opts.height * 4;
    this.err = '';
    this.closed = false;
    this.proc = spawn(ffmpegPath(), buildArgs(opts), { windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'] });
    this.proc.stderr.on('data', d => { this.err += d.toString(); if (this.err.length > 20000) this.err = this.err.slice(-10000); });
    this.done = new Promise((resolve) => {
      this.proc.on('error', (e) => { this.err += String(e); this.closed = true; resolve(-1); });
      this.proc.on('close', (code) => { this.closed = true; resolve(code); });
    });
    this.proc.stdin.on('error', (e) => { this.err += 'stdin: ' + e.message; });
  }
  write(buf) {
    if (this.closed) return Promise.reject(new Error('FFmpeg beendet: ' + this.err));
    if (buf.length !== this.frameBytes) return Promise.reject(new Error(`frame size ${buf.length} != ${this.frameBytes}`));
    return new Promise((resolve, reject) => {
      const ok = this.proc.stdin.write(Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength), (e) => { if (e) reject(e); });
      if (ok) resolve(); else this.proc.stdin.once('drain', resolve);
    });
  }
  async finish() {
    try { this.proc.stdin.end(); } catch (e) { /* */ }
    const code = await this.done;
    if (code !== 0) throw new Error('FFmpeg Fehler (' + code + '): ' + this.err.trim());
    return { path: this.opts.path, size: fs.statSync(this.opts.path).size };
  }
  cancel() {
    try { this.proc.stdin.destroy(); } catch (e) { /* */ }
    try { this.proc.kill('SIGKILL'); } catch (e) { /* */ }
    setTimeout(() => { try { fs.unlinkSync(this.opts.path); } catch (e) { /* */ } }, 300);
  }
}

module.exports = { ffmpegPath, version, VideoEncoder, buildArgs };
