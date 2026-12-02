/* Slaxx3D – builds the model library from free (CC0 / MIT) packs cloned from GitHub.
   Usage: node tools/library/build.js <folder with cloned packs>
   Copies glTF/GLB files (+ their .bin and textures) to src/renderer/library and writes catalog.json.
   Thumbnails are rendered afterwards with tools/library/thumbs.js.  Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
'use strict';
const fs = require('fs');
const path = require('path');

const SRC = process.argv[2];
const OUT = path.join(__dirname, '..', '..', 'src', 'renderer', 'library');

const KK = 'Kay Lousberg (KayKit)', KK_URL = 'https://github.com/KayKit-Game-Assets/';
const PACKS = [
  { id: 'furniture', dir: 'kk-Furniture-Bits-1.0', name: 'Furniture Bits', author: KK, license: 'CC0', repo: KK_URL + 'KayKit-Furniture-Bits-1.0' },
  { id: 'restaurant', dir: 'kk-Restaurant-Bits-1.0', name: 'Restaurant Bits', author: KK, license: 'CC0', repo: KK_URL + 'KayKit-Restaurant-Bits-1.0' },
  { id: 'city', dir: 'kk-City-Builder-Bits-1.0', name: 'City Builder Bits', author: KK, license: 'CC0', repo: KK_URL + 'KayKit-City-Builder-Bits-1.0' },
  { id: 'space', dir: 'kk-Space-Base-Bits-1.0', name: 'Space Base Bits', author: KK, license: 'CC0', repo: KK_URL + 'KayKit-Space-Base-Bits-1.0' },
  { id: 'halloween', dir: 'kk-Halloween-Bits-1.0', name: 'Halloween Bits', author: KK, license: 'CC0', repo: KK_URL + 'KayKit-Halloween-Bits-1.0' },
  { id: 'prototype', dir: 'kk-Prototype-Bits-1.0', name: 'Prototype Bits', author: KK, license: 'CC0', repo: KK_URL + 'KayKit-Prototype-Bits-1.0' },
  { id: 'dungeon', dir: 'kk-Dungeon-Remastered-1.0', name: 'Dungeon Remastered', author: KK, license: 'CC0', repo: KK_URL + 'KayKit-Dungeon-Remastered-1.0' },
  { id: 'medieval', dir: 'kk-Medieval-Hexagon-Pack-1.0', name: 'Medieval Hexagon', author: KK, license: 'CC0', repo: KK_URL + 'KayKit-Medieval-Hexagon-Pack-1.0' },
  { id: 'adventurers', dir: 'kk-Character-Pack-Adventures-1.0', name: 'Adventurers', author: KK, license: 'CC0', repo: KK_URL + 'KayKit-Character-Pack-Adventures-1.0' },
  { id: 'skeletons', dir: 'kk-Character-Pack-Skeletons-1.0', name: 'Skeletons', author: KK, license: 'CC0', repo: KK_URL + 'KayKit-Character-Pack-Skeletons-1.0' },
  { id: 'kplatformer', dir: 'ken-Starter-Kit-3D-Platformer', name: 'Platformer Kit', author: 'Kenney (kenney.nl)', license: 'MIT', repo: 'https://github.com/KenneyNL/Starter-Kit-3D-Platformer' },
  { id: 'kfps', dir: 'ken-Starter-Kit-FPS', name: 'FPS Kit', author: 'Kenney (kenney.nl)', license: 'MIT', repo: 'https://github.com/KenneyNL/Starter-Kit-FPS' },
  { id: 'kcity', dir: 'ken-Starter-Kit-City-Builder', name: 'City Kit', author: 'Kenney (kenney.nl)', license: 'MIT', repo: 'https://github.com/KenneyNL/Starter-Kit-City-Builder' },
  { id: 'kracing', dir: 'ken-Starter-Kit-Racing', name: 'Racing Kit', author: 'Kenney (kenney.nl)', license: 'MIT', repo: 'https://github.com/KenneyNL/Starter-Kit-Racing' },
  { id: 'karena', dir: 'ken-Starter-Kit-Basic-Scene', name: 'Mini Arena', author: 'Kenney (kenney.nl)', license: 'CC0', repo: 'https://github.com/KenneyNL/Starter-Kit-Basic-Scene' }
];

function walk(d, out = []) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (e.name === '.git') continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}
function glbJson(buf) {
  const len = buf.readUInt32LE(12);
  return JSON.parse(buf.toString('utf8', 20, 20 + len));
}
function pretty(n) {
  return n.replace(/\.gltf\.glb$|\.glb$|\.gltf$/i, '').replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\s+/g, ' ').trim()
    .replace(/^./, c => c.toUpperCase());
}


const DE = {
  building: 'Gebäude', small: 'klein', wall: 'Wand', hex: 'Hex', large: 'groß', floor: 'Boden', banner: 'Banner', decorated: 'verziert', food: 'Essen', yellow: 'gelb', corner: 'Ecke',
  green: 'grün', ingredient: 'Zutat', river: 'Fluss', medium: 'mittel', red: 'rot', table: 'Tisch', road: 'Straße', blue: 'blau', shield: 'Schild', primitive: 'Grundform', straight: 'gerade',
  crate: 'Kiste', waterless: 'ohne Wasser', grass: 'Gras', pattern: 'Muster', half: 'halb', single: 'einzeln', skeleton: 'Skelett', base: 'Basis', tile: 'Feld', trees: 'Bäume', tower: 'Turm',
  target: 'Zielscheibe', tree: 'Baum', long: 'lang', dirt: 'Erde', stairs: 'Treppe', open: 'offen', jar: 'Glas', kitchencounter: 'Küchentheke', brown: 'braun', candle: 'Kerze', chair: 'Stuhl',
  broken: 'kaputt', wood: 'Holz', pillar: 'Säule', shelf: 'Regal', fence: 'Zaun', coast: 'Küste', slope: 'Hang', round: 'rund', box: 'Kasten', thin: 'dünn', coin: 'Münze', trunk: 'Stamm',
  window: 'Fenster', mountain: 'Berg', cargo: 'Fracht', without: 'ohne', triple: 'dreifach', barrel: 'Fass', bottle: 'Flasche', plate: 'Teller', pictureframe: 'Bilderrahmen', low: 'niedrig',
  home: 'Haus', pieces: 'Stücke', kitchentable: 'Küchentisch', terrain: 'Gelände', sword: 'Schwert', white: 'weiß', bed: 'Bett', big: 'groß', scaffold: 'Gerüst', doorway: 'Durchgang',
  sloped: 'schräg', gate: 'Tor', platform: 'Plattform', rock: 'Fels', arrow: 'Pfeil', crossing: 'Kreuzung', foundation: 'Fundament', rug: 'Teppich', pumpkin: 'Kürbis', orange: 'orange',
  pine: 'Kiefer', hills: 'Hügel', pot: 'Topf', basemodule: 'Basismodul', tunnel: 'Tunnel', color: 'Farbe', closed: 'geschlossen', car: 'Auto', stack: 'Stapel', barrier: 'Absperrung',
  diagonal: 'diagonal', tall: 'hoch', flag: 'Fahne', track: 'Strecke', vehicle: 'Fahrzeug', catapult: 'Katapult', pallet: 'Palette', cube: 'Würfel', door: 'Tür', chopped: 'gehackt',
  stew: 'Eintopf', backsplash: 'Spritzschutz', sink: 'Spüle', stove: 'Herd', roofmodule: 'Dachmodul', empty: 'leer', trash: 'Müll', column: 'Säule', stacked: 'gestapelt', grate: 'Gitter',
  stool: 'Hocker', tablecloth: 'Tischdecke', cabinet: 'Schrank', cactus: 'Kaktus', standing: 'stehend', rectangle: 'Rechteck', grave: 'Grab', path: 'Weg', dead: 'tot', inner: 'innen',
  cloud: 'Wolke', truck: 'Lastwagen', archeryrange: 'Schießstand', barracks: 'Kaserne', blacksmith: 'Schmiede', castle: 'Burg', church: 'Kirche', lumbermill: 'Sägewerk', market: 'Markt',
  mine: 'Mine', tavern: 'Taverne', watermill: 'Wassermühle', well: 'Brunnen', windmill: 'Windmühle', cut: 'geschnitten', prototype: 'Prototyp', bowl: 'Schüssel', cheese: 'Käse', ham: 'Schinken',
  lettuce: 'Salat', lid: 'Deckel', burger: 'Burger', kitchencabinet: 'Küchenschrank', containers: 'Behälter', axe: 'Axt', crossbow: 'Armbrust', rogue: 'Schurke', spikes: 'Stacheln', bench: 'Bank',
  curved: 'gebogen', trafficlight: 'Ampel', lit: 'brennend', weeds: 'Unkraut', front: 'vorne', rocks: 'Felsen', candles: 'Kerzen', torch: 'Fackel', archedwindow: 'Bogenfenster', bone: 'Knochen',
  lantern: 'Laterne', post: 'Pfosten', skull: 'Schädel', weapon: 'Waffe', high: 'hoch', decoration: 'Deko', stage: 'Bühne', stone: 'Stein', hill: 'Hügel', waterplant: 'Wasserpflanze',
  bucket: 'Eimer', outer: 'außen', short: 'kurz', stand: 'Ständer', steak: 'Steak', bun: 'Brötchen', cooked: 'gekocht', carrot: 'Möhre', slice: 'Scheibe', onion: 'Zwiebel', potato: 'Kartoffel',
  tomato: 'Tomate', vegetableburger: 'Gemüseburger', fridge: 'Kühlschrank', pan: 'Pfanne', papertowel: 'Küchenrolle', cargodepot: 'Frachtdepot', structure: 'Bauwerk', lander: 'Lander',
  spacetruck: 'Raumtransporter', barbarian: 'Barbar', mage: 'Magier', mug: 'Krug', quiver: 'Köcher', badge: 'Abzeichen', square: 'quadratisch', spellbook: 'Zauberbuch', staff: 'Stab',
  labeled: 'beschriftet', melted: 'geschmolzen', chest: 'Truhe', gold: 'Gold', and: 'und', sides: 'Seiten', extralarge: 'extragroß', grates: 'Gitter', dark: 'dunkel', keg: 'Fässchen',
  keyring: 'Schlüsselbund', hanging: 'hängend', rubble: 'Schutt', shelves: 'Regale', armchair: 'Sessel', pillows: 'Kissen', double: 'doppelt', book: 'Buch', couch: 'Sofa', lamp: 'Lampe',
  pillow: 'Kissen', oval: 'oval', stripes: 'Streifen', arch: 'Bogen', coffin: 'Sarg', destroyed: 'zerstört', gravemarker: 'Grabzeichen', plaque: 'Tafel', jackolantern: 'Kürbislaterne',
  shrine: 'Schrein', block: 'Block', border: 'Rand', character: 'Figur', garage: 'Garage', pavement: 'Pflaster', blaster: 'Blaster', brick: 'Ziegel', tents: 'Zelte', bridge: 'Brücke',
  inside: 'innen', outside: 'außen', waterlily: 'Seerose', water: 'Wasser', resource: 'Rohstoff', bottom: 'unten', curvy: 'kurvig', can: 'Dose', dirty: 'schmutzig', dishrack: 'Abtropfgestell',
  kitchen: 'Küche', uncooked: 'roh', innercorner: 'Innenecke', outercorner: 'Außenecke', countertop: 'Arbeitsplatte', orderwindow: 'Bestellfenster', packed: 'gepackt', landingpad: 'Landeplatz',
  windturbine: 'Windrad', bundle: 'Bündel', dagger: 'Dolch', knight: 'Ritter', full: 'voll', hooded: 'mit Kapuze', smokebomb: 'Rauchbombe', wand: 'Zauberstab', bush: 'Busch',
  hatchback: 'Kompaktwagen', police: 'Polizei', sedan: 'Limousine', stationwagon: 'Kombi', taxi: 'Taxi', dumpster: 'Container', firehydrant: 'Hydrant', junction: 'Abzweigung',
  streetlight: 'Straßenlaterne', watertower: 'Wasserturm', frame: 'Rahmen', crates: 'Kisten', rocky: 'felsig', back: 'hinten', key: 'Schlüssel', narrow: 'schmal', left: 'links', right: 'rechts',
  walled: 'ummauert', wide: 'breit', mounted: 'befestigt', arched: 'gewölbt', cracked: 'rissig', set: 'Set', crypt: 'Gruft', gravestone: 'Grabstein', ribcage: 'Brustkorb', bricks: 'Ziegel',
  soldier: 'Soldat', damaged: 'beschädigt', statue: 'Statue', trophy: 'Trophäe', rack: 'Gestell', spear: 'Speer', fountain: 'Brunnen', intersection: 'Kreuzung', split: 'geteilt',
  lightposts: 'Lampenpfosten', enemy: 'Gegner', flying: 'fliegend', dust: 'Staub', falling: 'fallend', forest: 'Wald', finish: 'Ziel', motorcycle: 'Motorrad', purple: 'lila', grain: 'Getreide',
  scaffolding: 'Gerüst', projectile: 'Geschoss', arrows: 'Pfeile', ladder: 'Leiter', lumber: 'Bauholz', sack: 'Sack', tent: 'Zelt', weaponrack: 'Waffenständer', wheelbarrow: 'Schubkarre',
  dummy: 'Puppe', beam: 'Balken', hole: 'Loch', buns: 'Brötchen', carrots: 'Möhren', onions: 'Zwiebeln', potatoes: 'Kartoffeln', tomatoes: 'Tomaten', cuttingboard: 'Schneidebrett',
  plates: 'Teller', extractorhood: 'Dunstabzug', dinner: 'Abendessen', top: 'oben', rings: 'Ringe', mashed: 'Püree', slices: 'Scheiben', ketchup: 'Ketchup', knife: 'Messer', menu: 'Speisekarte',
  mustard: 'Senf', oven: 'Ofen', towelrail: 'Handtuchhalter', blade: 'Klinge', minion: 'Diener', warrior: 'Krieger', drill: 'Bohrer', lights: 'Lichter', solarpanels: 'Solarmodule',
  solarpanel: 'Solarmodul', trailer: 'Anhänger', mining: 'Bergbau', 'ground': 'Boden', 'coins': 'Münzen', 'heart': 'Herz', 'star': 'Stern', 'cliff': 'Klippe', 'house': 'Haus'
};
const deName = (n) => n.split(' ').map(w => DE[w.toLowerCase()] || w).join(' ').replace(/^./, c => c.toUpperCase());

if (fs.existsSync(OUT)) fs.rmSync(OUT, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });
const catalog = { version: 1, packs: [], items: [] };
let bytes = 0;
const copied = new Set();
const copy = (from, to) => {
  if (copied.has(to)) return;
  copied.add(to);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  bytes += fs.statSync(to).size;
};

for (const pk of PACKS) {
  const root = path.join(SRC, pk.dir);
  const files = walk(root).filter(f => /\.(gltf|glb)$/i.test(f) && !/collision/i.test(f));
  let n = 0;
  for (const f of files) {
    const rel = path.relative(root, f);
    // short output path: <pack>/<subfolder after gltf/ or models/>/<file>
    let sub = rel.replace(/\\/g, '/').replace(/^(.*\/)?(gltf|models|GLB format)\//i, '');
    const outRel = pk.id + '/' + sub;
    const outFile = path.join(OUT, outRel);
    copy(f, outFile);
    // dependencies
    let json;
    try { json = /\.glb$/i.test(f) ? glbJson(fs.readFileSync(f)) : JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { console.warn('skip', rel, e.message); continue; }
    const uris = [...(json.buffers || []), ...(json.images || [])].map(x => x.uri).filter(u => u && !u.startsWith('data:'));
    let ok = true;
    for (const u of uris) {
      const dep = path.join(path.dirname(f), decodeURIComponent(u));
      if (!fs.existsSync(dep)) { console.warn('missing dep', rel, u); ok = false; continue; }
      copy(dep, path.join(path.dirname(outFile), decodeURIComponent(u)));
    }
    if (!ok) continue;
    const parts = sub.split('/');
    const cat = parts.length > 1 ? parts.slice(0, -1).join(' / ') : '';
    catalog.items.push({ id: pk.id + ':' + sub.replace(/\.[^.]+(\.glb)?$/i, ''), pack: pk.id, cat, name: pretty(parts[parts.length - 1]), de: deName(pretty(parts[parts.length - 1])), file: outRel, rigged: (json.skins || []).length > 0 });
    n++;
  }
  // license file
  const lic = ['LICENSE.txt', 'LICENSE.md', 'LICENSE', 'sample/Mini Arena/License.txt'].map(x => path.join(root, x)).find(x => fs.existsSync(x));
  if (lic) copy(lic, path.join(OUT, pk.id, 'LICENSE.txt'));
  catalog.packs.push({ id: pk.id, name: pk.name, author: pk.author, license: pk.license, repo: pk.repo, count: n });
  console.log(pk.id, n);
}
catalog.items.sort((a, b) => a.pack.localeCompare(b.pack) || a.cat.localeCompare(b.cat) || a.name.localeCompare(b.name));
fs.writeFileSync(path.join(OUT, 'catalog.json'), JSON.stringify(catalog));
console.log('items', catalog.items.length, (bytes / 1e6).toFixed(1) + ' MB');
