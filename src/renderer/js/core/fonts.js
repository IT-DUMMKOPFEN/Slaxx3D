/* Slaxx3D – fonts for 3D text: built-in Droid Sans plus installed system fonts (TTF/OTF via opentype.js).
   In the project only the glyphs that are used are embedded, so files open on other computers too.
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
import { TTFLoader } from 'three/addons/loaders/TTFLoader.js';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { platform } from '../platform.js';

const fonts = new Map();   // asset id → three Font
const jsons = new Map();   // asset id → typeface JSON (full if loaded from file, else subset)
const full = new Set();    // asset ids loaded from the complete font file
const loading = new Map(); // asset id → promise

export function getFont(id) { return id ? fonts.get(id) || null : null; }
export function isLoaded(id) { return fonts.has(id); }

function register(id, json, isFull) {
  jsons.set(id, json);
  fonts.set(id, new FontLoader().parse(json));
  if (isFull) full.add(id);
}

export function parseFontFile(bytes) {
  const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  return new TTFLoader().parse(buf);
}

/** loads a font asset ({family, style, path, data}); resolves true if anything new was loaded */
export function ensureFont(id, asset) {
  if (!asset) return Promise.resolve(false);
  if (full.has(id)) return Promise.resolve(false);
  if (loading.has(id)) return loading.get(id);
  const p = (async () => {
    let changed = false;
    if (!fonts.has(id) && asset.data) { register(id, asset.data, false); changed = true; }
    if (asset.path && platform.canWriteFiles) {
      try {
        const bytes = await platform.readPath(asset.path);
        register(id, parseFontFile(bytes), true);
        changed = true;
      } catch (e) { /* font not installed here – the embedded subset is used */ }
    }
    if (!fonts.has(id) && asset.bytes) { register(id, parseFontFile(asset.bytes), true); changed = true; }
    loading.delete(id);
    return changed;
  })();
  loading.set(id, p);
  return p;
}

/** registers a font from file bytes (user picked a font file) */
export function registerFromBytes(id, bytes) { register(id, parseFontFile(bytes), true); }

/** subset of the typeface JSON containing only the given characters (+ printable ASCII) */
export function subsetFont(id, chars) {
  const j = jsons.get(id);
  if (!j) return null;
  const want = new Set(chars);
  for (let c = 32; c < 127; c++) want.add(String.fromCharCode(c));
  for (const c of 'äöüÄÖÜß€°') want.add(c);
  const glyphs = {};
  for (const ch of want) if (j.glyphs[ch]) glyphs[ch] = j.glyphs[ch];
  return Object.assign({}, j, { glyphs });
}

let listCache = null;
export async function listSystemFonts() {
  if (listCache) return listCache;
  if (!platform.canWriteFiles) return [];
  try { listCache = await platform.op('listFonts'); } catch (e) { listCache = []; }
  return listCache;
}
