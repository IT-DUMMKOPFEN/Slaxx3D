/* Slaxx3D – development server: runs the UI in a normal browser (Chrome) with the same backend as Electron.
   Usage: node tools/devserver.js [port]   → http://localhost:5173/ui/index.html
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { ops } = require('../src/main/backend.js');

const ROOT = path.join(__dirname, '..');
const PORT = +process.argv[2] || 5173;
const OUT = process.env.SLAXX3D_OUT || path.join(os.tmpdir(), 'slaxx3d-dev');
fs.mkdirSync(OUT, { recursive: true });
const MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', json: 'application/json', otf: 'font/otf', ttf: 'font/ttf', txt: 'text/plain' };

function readBody(req) {
  return new Promise((resolve) => { const c = []; req.on('data', d => c.push(d)); req.on('end', () => resolve(Buffer.concat(c))); });
}
function send(res, code, body, type) {
  res.writeHead(code, { 'Content-Type': type || 'application/json', 'Cache-Control': 'no-cache' });
  res.end(body);
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = decodeURIComponent(url.pathname);
  try {
    if (p === '/api/ping') return send(res, 200, JSON.stringify({ ok: true, out: OUT }));
    if (p.startsWith('/api/op/')) {
      const name = p.slice(8);
      if (!Object.prototype.hasOwnProperty.call(ops, name)) return send(res, 404, '{}');
      const body = await readBody(req);
      let args;
      if (req.headers['content-type'] === 'application/octet-stream') args = JSON.parse(url.searchParams.get('a') || '[]').concat([body]);
      else args = JSON.parse(body.toString() || '[]');
      const r = await ops[name](...args);
      if (r instanceof Uint8Array) return send(res, 200, Buffer.from(r), 'application/octet-stream');
      return send(res, 200, JSON.stringify({ r }));
    }
    if (p === '/api/dialog/save') return send(res, 200, JSON.stringify({ r: path.join(OUT, url.searchParams.get('name') || 'out') }));
    let file;
    if (p.startsWith('/ui/')) file = path.join(ROOT, 'src', 'renderer', p.slice(4));
    else if (p.startsWith('/licenses/')) file = path.join(ROOT, 'licenses', p.slice(10));
    else if (p === '/LICENSE') file = path.join(ROOT, 'LICENSE');
    else { res.writeHead(302, { Location: '/ui/index.html' }); return res.end(); }
    file = path.normalize(file);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return send(res, 404, 'not found', 'text/plain');
    send(res, 200, fs.readFileSync(file), MIME[path.extname(file).slice(1)] || 'application/octet-stream');
  } catch (e) {
    send(res, 500, JSON.stringify({ error: String(e && e.message || e) }));
  }
}).listen(PORT, () => console.log(`Slaxx3D dev server: http://localhost:${PORT}/ui/index.html  (output: ${OUT})`));
