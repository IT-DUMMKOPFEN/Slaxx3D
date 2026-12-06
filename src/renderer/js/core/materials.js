/* Slaxx3D – materials, presets and procedural textures.
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
import * as THREE from 'three';

export function defaultMaterial(color = '#8fb6ff') {
  return {
    color, metal: 0, rough: 0.45, opacity: 1, emissive: '#000000', glow: 0,
    glass: 0, ior: 1.5, clearcoat: 0, map: null, repeat: [1, 1], bump: 0,
    flat: false, wire: false, double: false
  };
}

/* material presets (k = i18n key) */
export const PRESETS = [
  { k: 'mat.plastic', m: { metal: 0, rough: 0.4, glass: 0, clearcoat: 0.3 } },
  { k: 'mat.matte', m: { metal: 0, rough: 0.95, glass: 0, clearcoat: 0 } },
  { k: 'mat.metal', m: { metal: 1, rough: 0.35, glass: 0, color: '#b9c2cc' } },
  { k: 'mat.chrome', m: { metal: 1, rough: 0.04, glass: 0, color: '#f2f4f7' } },
  { k: 'mat.gold', m: { metal: 1, rough: 0.22, glass: 0, color: '#ffc85a' } },
  { k: 'mat.copper', m: { metal: 1, rough: 0.3, glass: 0, color: '#e0875a' } },
  { k: 'mat.glass', m: { metal: 0, rough: 0.02, glass: 1, ior: 1.5, color: '#ffffff', opacity: 1 } },
  { k: 'mat.rubber', m: { metal: 0, rough: 0.85, glass: 0, color: '#2a2d33' } },
  { k: 'mat.lacquer', m: { metal: 0.2, rough: 0.25, clearcoat: 1, glass: 0 } },
  { k: 'mat.glow', m: { glow: 3, emissive: '#7fc4ff', rough: 0.5, metal: 0 } }
];

/* ---------------- procedural textures ---------------- */
function canvas(size = 512) { const c = document.createElement('canvas'); c.width = c.height = size; return c; }
function rnd(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function noise2(rand, n) {
  const g = []; for (let i = 0; i < n * n; i++) g.push(rand());
  return (x, y) => {
    const xi = Math.floor(x) % n, yi = Math.floor(y) % n, xf = x - Math.floor(x), yf = y - Math.floor(y);
    const a = g[yi * n + xi], b = g[yi * n + (xi + 1) % n], c = g[((yi + 1) % n) * n + xi], d = g[((yi + 1) % n) * n + (xi + 1) % n];
    const sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}
function fbm(n, x, y, oct = 5) { let v = 0, amp = 0.5, f = 1; for (let i = 0; i < oct; i++) { v += amp * n(x * f, y * f); amp *= 0.5; f *= 2; } return v; }

export const PROCEDURAL = {
  checker(ctx, s) {
    const n = 8, c = s / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { ctx.fillStyle = (x + y) % 2 ? '#2b2f38' : '#e9edf3'; ctx.fillRect(x * c, y * c, c, c); }
  },
  grid(ctx, s) {
    ctx.fillStyle = '#e8eef6'; ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#3b8cff'; ctx.lineWidth = 4;
    for (let i = 0; i <= 8; i++) { const p = i * s / 8; ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, s); ctx.moveTo(0, p); ctx.lineTo(s, p); ctx.stroke(); }
  },
  bricks(ctx, s) {
    const r = rnd(7); ctx.fillStyle = '#d9d2c5'; ctx.fillRect(0, 0, s, s);
    const rows = 8, bh = s / rows, bw = s / 4, m = 5;
    for (let y = 0; y < rows; y++) {
      const off = (y % 2) * bw / 2;
      for (let x = -1; x < 5; x++) {
        const l = 30 + r() * 12;
        ctx.fillStyle = `hsl(${10 + r() * 10},${45 + r() * 15}%,${l}%)`;
        ctx.fillRect(x * bw + off + m / 2, y * bh + m / 2, bw - m, bh - m);
      }
    }
  },
  wood(ctx, s) {
    const n = noise2(rnd(3), 16), img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const u = x / s, v = y / s;
      const w = Math.sin((u * 18 + fbm(n, u * 4, v * 16) * 6) * Math.PI) * 0.5 + 0.5;
      const k = 0.55 + 0.45 * Math.pow(w, 0.6);
      const i = (y * s + x) * 4;
      img.data[i] = 150 * k + 40; img.data[i + 1] = 95 * k + 25; img.data[i + 2] = 50 * k + 15; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  },
  marble(ctx, s) {
    const n = noise2(rnd(11), 16), img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const u = x / s, v = y / s;
      const t = Math.abs(Math.sin((u * 3 + v * 2 + fbm(n, u * 8, v * 8, 6) * 5) * Math.PI));
      const k = 0.78 + 0.22 * Math.pow(t, 0.35);
      const i = (y * s + x) * 4;
      img.data[i] = 235 * k; img.data[i + 1] = 236 * k; img.data[i + 2] = 240 * k; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  },
  stone(ctx, s) {
    const n = noise2(rnd(5), 32), img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const k = 0.45 + 0.55 * fbm(n, x / s * 16, y / s * 16, 6);
      const i = (y * s + x) * 4;
      img.data[i] = 128 * k + 30; img.data[i + 1] = 124 * k + 30; img.data[i + 2] = 118 * k + 30; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  },
  grass(ctx, s) {
    const n = noise2(rnd(9), 32), img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const k = fbm(n, x / s * 32, y / s * 32, 5);
      const i = (y * s + x) * 4;
      img.data[i] = 40 + 50 * k; img.data[i + 1] = 90 + 90 * k; img.data[i + 2] = 30 + 30 * k; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  },
  stripes(ctx, s) {
    for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#ffffff' : '#ff5d6c'; ctx.fillRect(i * s / 8, 0, s / 8, s); }
  },
  dots(ctx, s) {
    ctx.fillStyle = '#12254a'; ctx.fillRect(0, 0, s, s); ctx.fillStyle = '#7fc4ff';
    for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) { ctx.beginPath(); ctx.arc((x + 0.5 + (y % 2) * 0.5) * s / 6, (y + 0.5) * s / 6, s / 22, 0, 7); ctx.fill(); }
  },
  tiles(ctx, s) {
    ctx.fillStyle = '#9aa3ad'; ctx.fillRect(0, 0, s, s);
    const r = rnd(2), n = 4, c = s / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const l = 86 + r() * 8; ctx.fillStyle = `hsl(210,12%,${l}%)`; ctx.fillRect(x * c + 4, y * c + 4, c - 8, c - 8); }
  },
  metal(ctx, s) {
    const r = rnd(4); ctx.fillStyle = '#9aa1aa'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 1400; i++) { const y = r() * s; ctx.fillStyle = `rgba(255,255,255,${r() * 0.12})`; ctx.fillRect(0, y, s, 1); ctx.fillStyle = `rgba(0,0,0,${r() * 0.1})`; ctx.fillRect(0, r() * s, s, 1); }
  },
  asphalt(ctx, s) {
    const n = noise2(rnd(21), 64), r = rnd(22), img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const k = 0.75 + 0.25 * fbm(n, x / s * 64, y / s * 64, 3) + (r() - 0.5) * 0.18;
      const i = (y * s + x) * 4;
      img.data[i] = 58 * k; img.data[i + 1] = 60 * k; img.data[i + 2] = 64 * k; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  },
  moon(ctx, s) {
    // grey moon dust (regolith) with small craters
    const n = noise2(rnd(31), 32), r = rnd(32), img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const k = 0.55 + 0.45 * fbm(n, x / s * 16, y / s * 16, 6) + (r() - 0.5) * 0.12;
      const i = (y * s + x) * 4;
      img.data[i] = 150 * k + 20; img.data[i + 1] = 147 * k + 20; img.data[i + 2] = 142 * k + 20; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    for (let c = 0; c < 70; c++) {
      const x = r() * s, y = r() * s, rad = s * (0.006 + Math.pow(r(), 3) * 0.05);
      for (const [dx, dy] of [[0, 0], [s, 0], [-s, 0], [0, s], [0, -s]]) {
        const g = ctx.createRadialGradient(x + dx - rad * 0.2, y + dy - rad * 0.2, rad * 0.1, x + dx, y + dy, rad);
        g.addColorStop(0, 'rgba(40,40,40,0.35)'); g.addColorStop(0.8, 'rgba(60,60,60,0.12)'); g.addColorStop(0.92, 'rgba(235,235,230,0.35)'); g.addColorStop(1, 'rgba(235,235,230,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x + dx, y + dy, rad, 0, 7); ctx.fill();
      }
    }
  },
  stars(ctx, s) {
    // night sky for a big sphere around the scene (material: "texture glows" + double-sided)
    const r = rnd(41);
    ctx.fillStyle = '#000003'; ctx.fillRect(0, 0, s, s);
    for (let k = 0; k < s * 4; k++) {
      const x = r() * s, y = Math.acos(1 - 2 * r()) / Math.PI * s;
      const b = Math.pow(r(), 3.5), rad = (0.5 + b * 1.6) * s / 2048;
      const t = r(), col = t < 0.15 ? '255,214,175' : t < 0.3 ? '185,205,255' : '255,255,255';
      ctx.fillStyle = `rgba(${col},${0.35 + b * 0.65})`;
      ctx.beginPath(); ctx.arc(x, y, Math.max(0.6, rad), 0, 7); ctx.fill();
    }
  },
  earth(ctx, s) {
    // a little blue planet: oceans, continents, ice caps and clouds (equirectangular, for a sphere)
    const n = noise2(rnd(51), 8), c = noise2(rnd(52), 12), img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const u = x / s, v = y / s, lat = Math.abs(v - 0.5) * 2;
      const land = fbm(n, u * 8, v * 8, 6) - 0.08 * Math.cos(u * Math.PI * 2);
      const cl = fbm(c, u * 12 + fbm(n, u * 8, v * 8, 3) * 3, v * 12, 5);
      let R, G, B;
      if (lat > 0.86 + fbm(n, u * 16, 2, 3) * 0.08) { R = 235; G = 240; B = 245; }
      else if (land > 0.52) { const d = Math.min(1, (land - 0.52) * 4), dry = lat < 0.35 ? 0.6 : 0.15; R = 70 + 110 * dry * d + 20; G = 105 + 40 * (1 - dry) - 20 * d; B = 50 + 20 * dry; }
      else { const d = Math.min(1, (0.52 - land) * 5); R = 18 + 20 * (1 - d); G = 60 + 50 * (1 - d); B = 130 + 40 * (1 - d); }
      const w = Math.max(0, Math.min(1, (cl - 0.5) * 3.2));
      const i = (y * s + x) * 4;
      img.data[i] = R + (250 - R) * w; img.data[i + 1] = G + (252 - G) * w; img.data[i + 2] = B + (255 - B) * w; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
};
const PROC_SIZE = { stars: 2048, earth: 1024 };

export function proceduralDataURL(name) {
  const sz = PROC_SIZE[name] || 512, c = canvas(sz);
  PROCEDURAL[name](c.getContext('2d'), sz);
  return c.toDataURL('image/jpeg', 0.9);
}

/* ---------------- texture cache (asset id → image) ---------------- */
const images = new Map();
export function loadImage(id, url) {
  if (images.has(id)) return images.get(id);
  const p = new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
  images.set(id, p);
  return p;
}
export function forgetImage(id) { images.delete(id); }

/* ---------------- apply ---------------- */
export function createMaterial() {
  return new THREE.MeshPhysicalMaterial({ color: 0x8fb6ff, roughness: 0.45, metalness: 0 });
}

const sharedSources = new WeakMap();

export function applyMaterial(mesh, m, assets) {
  let mat = mesh.material;
  if (!mat || !mat.isMeshPhysicalMaterial) { mat = createMaterial(); mesh.material = mat; }
  mat.color.set(m.color);
  mat.metalness = m.metal;
  mat.roughness = m.rough;
  mat.emissive.set(m.emissive || '#000000');
  mat.emissiveIntensity = m.glow || 0;
  mat.transmission = m.glass || 0;
  mat.ior = m.ior || 1.5;
  mat.thickness = m.glass ? 0.5 : 0;
  mat.clearcoat = m.clearcoat || 0;
  mat.clearcoatRoughness = 0.1;
  const transparent = m.opacity < 1;
  mat.opacity = m.opacity;
  if (mat.transparent !== transparent) { mat.transparent = transparent; mat.needsUpdate = true; }
  mat.depthWrite = !transparent || m.opacity > 0.98;
  if (mat.flatShading !== !!m.flat) { mat.flatShading = !!m.flat; mat.needsUpdate = true; }
  mat.wireframe = !!m.wire;
  mat.side = m.double ? THREE.DoubleSide : THREE.FrontSide;

  const texId = m.map || null;
  const texKey = texId ? texId + (m.flipY === false ? ':nf' : '') : null;
  if (texKey !== (mat.userData.texId || null)) {
    mat.userData.texId = texKey;
    if (mat.map) { mat.map.dispose(); mat.map = null; }
    if (mat.bumpMap) { mat.bumpMap = null; }
    mat.needsUpdate = true;
    if (texId && assets.textures[texId]) {
      const tex = new THREE.Texture();
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.flipY = m.flipY !== false;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 8;
      mat.map = tex;
      loadImage(texId, assets.textures[texId].url).then(img => {
        if (!img || mat.map !== tex) return;
        // one shared image source per texture asset: uploaded once to the GPU,
        // and the path tracer sees one texture instead of hundreds of copies
        let src = sharedSources.get(img);
        if (!src) { src = new (THREE.TextureSource || THREE.Source)(img); sharedSources.set(img, src); }
        tex.source = src; tex.needsUpdate = true;
        mat.needsUpdate = true;
        if (mesh.userData.onTexture) mesh.userData.onTexture();
      });
    }
  }
  if (mat.map) {
    mat.map.repeat.set(m.repeat ? m.repeat[0] : 1, m.repeat ? m.repeat[1] : 1);
    mat.map.offset.set(m.offset ? m.offset[0] : 0, m.offset ? m.offset[1] : 0);
    const wantBump = (m.bump || 0) > 0;
    if (wantBump && mat.bumpMap !== mat.map) { mat.bumpMap = mat.map; mat.needsUpdate = true; }
    if (!wantBump && mat.bumpMap) { mat.bumpMap = null; mat.needsUpdate = true; }
    mat.bumpScale = (m.bump || 0) * 3;
  }
  // "texture glows": the picture itself lights up (stars, screens, neon signs)
  const wantEm = !!(m.emitMap && mat.map);
  if (wantEm && mat.emissiveMap !== mat.map) { mat.emissiveMap = mat.map; mat.needsUpdate = true; }
  // the picture gives the colors: a black glow color means "white" here (older versions then simply show nothing instead of a white ball)
  if (wantEm && (!m.emissive || m.emissive === '#000000')) mat.emissive.set('#ffffff');
  if (!wantEm && mat.emissiveMap) { mat.emissiveMap = null; mat.needsUpdate = true; }
  return mat;
}

/* read a three.js material (imported models) into Slaxx3D params */
export function readMaterial(mat) {
  const m = defaultMaterial('#cccccc');
  if (!mat) return m;
  if (mat.color) m.color = '#' + mat.color.getHexString();
  if (mat.metalness != null) m.metal = mat.metalness;
  if (mat.roughness != null) m.rough = mat.roughness;
  else if (mat.shininess != null) m.rough = Math.max(0.05, 1 - Math.min(1, mat.shininess / 100));
  if (mat.opacity != null && mat.transparent) m.opacity = mat.opacity;
  if (mat.emissive) { m.emissive = '#' + mat.emissive.getHexString(); m.glow = mat.emissive.getHex() ? (mat.emissiveIntensity || 1) : 0; }
  if (mat.transmission) m.glass = mat.transmission;
  if (mat.side === THREE.DoubleSide) m.double = true;
  return m;
}
