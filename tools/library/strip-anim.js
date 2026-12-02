/* Slaxx3D – removes animations from GLB files (the library imports static poses) and drops the unused binary data.
   Usage: node tools/library/strip-anim.js file.glb ...   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
'use strict';
const fs = require('fs');
for (const file of process.argv.slice(2)) {
  const buf = fs.readFileSync(file);
  if (buf.readUInt32LE(0) !== 0x46546C67) continue;
  const jl = buf.readUInt32LE(12);
  const json = JSON.parse(buf.toString('utf8', 20, 20 + jl));
  const binStart = 20 + jl + 8, binLen = buf.readUInt32LE(20 + jl);
  const bin = buf.subarray(binStart, binStart + binLen);
  if (!json.animations || !json.animations.length) continue;
  delete json.animations;
  // used accessors
  const usedAcc = new Set();
  for (const m of json.meshes || []) for (const p of m.primitives) {
    Object.values(p.attributes).forEach(a => usedAcc.add(a));
    if (p.indices != null) usedAcc.add(p.indices);
    (p.targets || []).forEach(t => Object.values(t).forEach(a => usedAcc.add(a)));
  }
  for (const s of json.skins || []) if (s.inverseBindMatrices != null) usedAcc.add(s.inverseBindMatrices);
  const accMap = new Map(), newAcc = [];
  json.accessors.forEach((a, i) => { if (usedAcc.has(i)) { accMap.set(i, newAcc.length); newAcc.push(a); } });
  const usedBV = new Set(newAcc.filter(a => a.bufferView != null).map(a => a.bufferView));
  (json.images || []).forEach(im => { if (im.bufferView != null) usedBV.add(im.bufferView); });
  const bvMap = new Map(), newBV = [], chunks = [];
  let off = 0;
  json.bufferViews.forEach((bv, i) => {
    if (!usedBV.has(i)) return;
    const data = bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength);
    const pad = (4 - (off % 4)) % 4;
    if (pad) { chunks.push(Buffer.alloc(pad)); off += pad; }
    bvMap.set(i, newBV.length);
    newBV.push(Object.assign({}, bv, { byteOffset: off, buffer: 0 }));
    chunks.push(data); off += data.length;
  });
  newAcc.forEach(a => { if (a.bufferView != null) a.bufferView = bvMap.get(a.bufferView); });
  (json.images || []).forEach(im => { if (im.bufferView != null) im.bufferView = bvMap.get(im.bufferView); });
  for (const m of json.meshes || []) for (const p of m.primitives) {
    for (const k in p.attributes) p.attributes[k] = accMap.get(p.attributes[k]);
    if (p.indices != null) p.indices = accMap.get(p.indices);
    (p.targets || []).forEach(t => { for (const k in t) t[k] = accMap.get(t[k]); });
  }
  for (const s of json.skins || []) if (s.inverseBindMatrices != null) s.inverseBindMatrices = accMap.get(s.inverseBindMatrices);
  json.accessors = newAcc; json.bufferViews = newBV;
  let newBin = Buffer.concat(chunks);
  if (newBin.length % 4) newBin = Buffer.concat([newBin, Buffer.alloc(4 - newBin.length % 4)]);
  json.buffers = [{ byteLength: newBin.length }];
  let js = Buffer.from(JSON.stringify(json));
  if (js.length % 4) js = Buffer.concat([js, Buffer.alloc(4 - js.length % 4, 0x20)]);
  const head = Buffer.alloc(12); head.writeUInt32LE(0x46546C67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + newBin.length, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(js.length, 0); jh.writeUInt32LE(0x4E4F534A, 4);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(newBin.length, 0); bh.writeUInt32LE(0x004E4942, 4);
  fs.writeFileSync(file, Buffer.concat([head, jh, js, bh, newBin]));
  console.log(file.split('/').pop(), (buf.length / 1e6).toFixed(2), '->', ((12 + 16 + js.length + newBin.length) / 1e6).toFixed(2), 'MB');
}
