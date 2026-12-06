/* Slaxx3D – interactive beginner tutorial (DE/EN): a table, a chair, a tablecloth, a plate with a candle and flame,
   mood light, camera, an image render and a 360° camera move.
   Every step checks the scene by itself; "Show me" does the step automatically.
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
import * as THREE from 'three';
import { h, ic, iconBtn, toast } from './dom.js';
import { t, getLang } from '../i18n.js';
import { MESH_TYPES, LIGHT_TYPES, isS3D, newId, deserializeObject } from '../core/objects.js';
import { importModelURL } from '../core/io.js';
import { proceduralDataURL } from '../core/materials.js';
import { applyMotion } from '../core/motion.js';
import { setKey, captureObject } from '../core/animation.js';
import { ROCK_PRESETS } from '../core/geometry.js';
import { applyPath } from '../core/campaths.js';
import { imageDialog } from './exportdlg.js';
import { cameraPathDialog } from './campathdlg.js';
import { createRig, isRig, rigOf, rigJoints, fitRig, bindRig, boundCount, loadClip, applyClip, restPose, juggleBalls } from '../core/rigs.js';

const wp = (o) => o.getWorldPosition(new THREE.Vector3());
const objs = (app) => app.editor.objects();
const byType = (app, type) => objs(app).filter(o => o.userData.s3d.type === type);
const P = (o) => o.userData.s3d.params || {};
const sc = (o) => { const v = new THREE.Vector3(); o.getWorldScale(v); return v; };

/* ---------- scene detectors ---------- */
function tabletop(app) {
  return byType(app, 'box').find(o => { const p = P(o), s = sc(o); return p.w * s.x >= 1.2 && p.h * s.y <= 0.2 && p.d * s.z >= 0.6 && wp(o).y > 0.5 && wp(o).y < 1.1; }) || null;
}
function legs(app, maxR = 0.09, minH = 0.5, maxH = 1) {
  return byType(app, 'cylinder').filter(o => { const p = P(o), s = sc(o); const hgt = p.h * s.y; return Math.max(p.rt, p.rb) * s.x <= maxR && hgt >= minH && hgt <= maxH; });
}
function tableGroup(app) {
  const top = tabletop(app);
  if (!top) return null;
  let g = top.parent;
  while (g && isS3D(g)) { if (g.userData.s3d.type === 'group') return g; g = g.parent; }
  return null;
}
function chairGroup(app) {
  const table = tableGroup(app);
  return byType(app, 'group').find(g => g !== table && (/stuhl|chair/i.test(g.name) || countMeshes(g) >= 5)) || null;
}
function countMeshes(o) { let n = 0; o.traverse(c => { if (c !== o && c.userData.s3d && MESH_TYPES.has(c.userData.s3d.type)) n++; }); return n; }
function cloth(app) {
  return objs(app).find(o => { const ty = o.userData.s3d.type; const p = P(o), s = sc(o);
    if (ty === 'box') return p.w * s.x >= 1.8 && p.h * s.y <= 0.04 && wp(o).y > 0.75 && o !== tabletop(app);
    if (ty === 'plane') return p.w * s.x >= 1.8 && wp(o).y > 0.75;
    return false; }) || null;
}
function plate(app) { return byType(app, 'cylinder').find(o => { const p = P(o), s = sc(o); const r = Math.max(p.rt, p.rb) * s.x; return r >= 0.07 && r <= 0.3 && p.h * s.y <= 0.06 && wp(o).y > 0.75; }) || null; }
function candle(app) { return byType(app, 'cylinder').find(o => { const p = P(o), s = sc(o); const r = Math.max(p.rt, p.rb) * s.x; return r <= 0.07 && p.h * s.y >= 0.08 && p.h * s.y <= 0.4 && wp(o).y > 0.8; }) || null; }
function flame(app) { return objs(app).find(o => MESH_TYPES.has(o.userData.s3d.type) && o.userData.s3d.mat.glow >= 0.5 && wp(o).y > 0.85) || null; }
function candleLight(app) { return byType(app, 'point').find(o => wp(o).y > 0.8) || null; }

/* ---------- "show me" builders ---------- */
function mk(app, type, name, params, mat, pos, parent) {
  const ed = app.editor;
  const o = ed.create(type, { name: ed.uniqueName(name), params, mat });
  o.position.set(...pos);
  ed.add(o, parent || null);
  return o;
}
const L = (de, en) => getLang() === 'de' ? de : en;

function buildTable(app) {
  const ed = app.editor;
  let top = tabletop(app);
  if (!top) top = mk(app, 'box', L('Tischplatte', 'Tabletop'), { w: 2, h: 0.08, d: 1.2, round: 0.02 }, { color: '#c8a27a', rough: 0.6 }, [0, 0.76, 0]);
  const ls = legs(app);
  const corners = [[0.88, 0.5], [-0.88, 0.5], [0.88, -0.5], [-0.88, -0.5]];
  for (let i = ls.length; i < 4; i++) mk(app, 'cylinder', L('Tischbein', 'Table leg'), { rt: 0.04, rb: 0.035, h: 0.72, seg: 24 }, { color: '#c8a27a', rough: 0.6 }, [corners[i][0], 0.36, corners[i][1]]);
  return top;
}
function groupTable(app) {
  const ed = app.editor;
  if (tableGroup(app)) return tableGroup(app);
  buildTable(app);
  const parts = [tabletop(app), ...legs(app).filter(o => wp(o).y < 0.7 && Math.abs(wp(o).x) > 0.5)].filter(Boolean);
  const g = ed.group(parts, L('Tisch', 'Table'));
  return g;
}
function woodTable(app) {
  const ed = app.editor;
  const g = groupTable(app);
  const tex = ed.addTexture('proc:wood', app.inspector.procTex('wood'));
  g.traverse(c => { if (c.userData.s3d && MESH_TYPES.has(c.userData.s3d.type)) { Object.assign(c.userData.s3d.mat, { map: tex, repeat: [2, 2], color: '#ffffff', rough: 0.55 }); ed.updateObj(c); } });
}
function buildChair(app) {
  const ed = app.editor;
  if (chairGroup(app)) return chairGroup(app);
  const tex = ed.addTexture('proc:wood', app.inspector.procTex('wood'));
  const mat = { color: '#ffffff', map: tex, repeat: [1, 1], rough: 0.55 };
  const parts = [mk(app, 'box', L('Sitz', 'Seat'), { w: 0.46, h: 0.05, d: 0.46, round: 0.015 }, mat, [0, 0.46, 0])];
  for (const [x, z] of [[0.19, 0.19], [-0.19, 0.19], [0.19, -0.19], [-0.19, -0.19]]) parts.push(mk(app, 'cylinder', L('Stuhlbein', 'Chair leg'), { rt: 0.022, rb: 0.02, h: 0.44, seg: 16 }, mat, [x, 0.22, z]));
  parts.push(mk(app, 'box', L('Lehne', 'Backrest'), { w: 0.46, h: 0.5, d: 0.04, round: 0.015 }, mat, [0, 0.72, -0.21]));
  const g = ed.group(parts, L('Stuhl', 'Chair'));
  g.position.set(0, 0, 0.95);
  g.rotation.y = Math.PI;
  return g;
}
function buildCloth(app) {
  const ed = app.editor;
  if (cloth(app)) return;
  const tex = ed.addTexture('proc:stripes', app.inspector.procTex('stripes'));
  mk(app, 'box', L('Tischdecke', 'Tablecloth'), { w: 2.16, h: 0.012, d: 1.36, round: 0.004 }, { color: '#ffffff', map: tex, repeat: [6, 6], rough: 0.9 }, [0, 0.806, 0]);
}
function buildPlate(app) {
  if (plate(app)) return;
  mk(app, 'cylinder', L('Teller', 'Plate'), { rt: 0.14, rb: 0.1, h: 0.02, seg: 48 }, { color: '#f5f5f2', rough: 0.25, clearcoat: 0.6 }, [0, 0.823, 0]);
}
function buildCandle(app) {
  if (candle(app)) return;
  mk(app, 'cylinder', L('Kerze', 'Candle'), { rt: 0.032, rb: 0.032, h: 0.2, seg: 32 }, { color: '#f3e7c9', rough: 0.7, emissive: '#ffcf8a', glow: 0.18 }, [0, 0.934, 0]);
}
function buildFlame(app) {
  const ed = app.editor;
  if (!flame(app)) {
    const f = mk(app, 'sphere', L('Flamme', 'Flame'), { r: 0.018, seg: 24, rings: 16 }, { color: '#ffd27a', emissive: '#ff9a2e', glow: 6, rough: 1 }, [0, 1.062, 0]);
    f.scale.set(1, 2.1, 1);
    f.userData.s3d.cast = false; ed.updateObj(f);
  }
  if (!candleLight(app)) {
    const l = ed.create('point', { name: ed.uniqueName(L('Kerzenlicht', 'Candle light')), light: { color: '#ffae5c', intensity: 3.5, range: 0, shadow: true, soft: 2 } });
    l.position.set(0, 1.1, 0);
    ed.add(l);
  }
}
function mood(app) {
  const ed = app.editor, w = ed.world;
  w.bg.mode = 'color'; w.bg.color = '#0c111e';
  w.ambient.intensity = 0.04; w.env.intensity = 0.12; w.exposure = 1.25; w.fog.mode = 'none';
  for (const s of ed.sunLights()) { s.userData.s3d.light.intensity = 0.25; s.userData.s3d.light.color = '#8fa8ff'; ed.updateObj(s); }
  ed.applyWorld();
}
function placeCamera(app) {
  const ed = app.editor;
  let cam = ed.activeCamera();
  if (!cam) { cam = ed.create('camera', { name: L('Kamera', 'Camera') }); ed.add(cam); }
  // aim exactly at the candle (flame), wherever it stands
  const c = candle(app), fl = flame(app);
  const aim = fl ? wp(fl) : c ? wp(c).add(new THREE.Vector3(0, 0.08, 0)) : new THREE.Vector3(0, 0.95, 0);
  aim.y -= 0.03;
  cam.userData.s3d.keys = [];
  cam.userData.s3d.look = null;
  cam.position.set(aim.x + 1.55, aim.y + 0.55, aim.z + 1.7);
  cam.updateMatrixWorld(true);
  cam.lookAt(aim);
  Object.assign(cam.userData.s3d.cam, { fov: 34, focus: +cam.position.distanceTo(aim).toFixed(2) });
  ed.updateObj(cam);
  ed.render.camera = cam.userData.s3d.id;
  ed.keyObjects([cam], ed.anim.start);
  app.viewport.orbit.target.copy(aim);
  app.tutEvents.add('camview');
}
function orbit(app) {
  const ed = app.editor;
  const table = tableGroup(app);
  let cam = ed.activeCamera();
  if (!cam) { placeCamera(app); cam = ed.activeCamera(); }
  applyPath(ed, cam, { preset: 'orbit', target: table, start: 0, frames: ed.anim.fps * 8, smooth: false, radius: 3, height: 0.9, targetName: L('Kameraziel', 'Camera target') });
  ed.render.camera = cam.userData.s3d.id;
  app.tutEvents.add('campath');
}

/* ---------- steps ---------- */
function tableSteps() {
  const de = getLang() === 'de';
  const S = (o) => o;
  return [
    S({ id: 'intro', icon: 'graduation',
      title: de ? 'Willkommen zum Slaxx3D-Tutorial!' : 'Welcome to the Slaxx3D tutorial!',
      text: de ? 'Wir bauen zusammen eine gemütliche Szene: einen <b>Tisch</b>, einen passenden <b>Stuhl</b>, eine <b>Tischdecke</b> und einen kleinen <b>Teller mit Kerze und Flamme</b>. Dann setzen wir Licht und Kamera stimmungsvoll, rendern ein Bild und lassen die Kamera <b>einmal um den Tisch fahren</b>.<br><br>Bei jedem Schritt prüft Slaxx3D selbst, ob du fertig bist. Wenn du nicht weiterkommst, klicke auf <b>„Zeig’s mir“</b> – dann macht Slaxx3D den Schritt für dich.'
        : 'Together we build a cosy scene: a <b>table</b>, a matching <b>chair</b>, a <b>tablecloth</b> and a small <b>plate with a candle and flame</b>. Then we set light and camera for a nice mood, render an image and let the camera <b>circle the table once</b>.<br><br>In every step Slaxx3D checks by itself whether you are done. If you get stuck, click <b>“Show me”</b> and Slaxx3D does the step for you.',
      startLabel: de ? 'Los geht’s – neue Szene' : 'Let’s go – new scene',
      start: async (app) => app.tutorialScene() }),
    S({ id: 'top', icon: 'box', target: '[data-add="box"]',
      title: de ? '1. Die Tischplatte' : '1. The tabletop',
      text: de ? 'Klicke links unter <b>Hinzufügen</b> auf <b>Würfel</b>. Rechts unter <b>Form</b> stellst du ein: <b>Breite 2</b>, <b>Höhe 0,08</b>, <b>Tiefe 1,2</b>. Unter <b>Position</b> setzt du <b>Y auf 0,76</b> – so hoch ist ein Tisch.<br><br>Tipp: In jedes Zahlenfeld kannst du direkt tippen. Oder du ziehst mit der Maus am Buchstaben links daneben.'
        : 'Under <b>Add</b> on the left, click <b>Cube</b>. On the right under <b>Shape</b> set <b>Width 2</b>, <b>Height 0.08</b>, <b>Depth 1.2</b>. Under <b>Position</b> set <b>Y to 0.76</b> – that’s table height.<br><br>Tip: you can type into every number field, or drag the letter next to it.',
      check: (app) => !!tabletop(app), show: (app) => { buildTable(app); legs(app).forEach(l => app.editor.remove([l])); } }),
    S({ id: 'leg', icon: 'cylinder', target: '[data-add="cylinder"]',
      title: de ? '2. Ein Tischbein' : '2. A table leg',
      text: de ? 'Füge einen <b>Zylinder</b> hinzu. Unter Form: <b>Radius oben und unten 0,04</b>, <b>Höhe 0,72</b>. Schiebe ihn mit den Pfeilen (Werkzeug <kbd>W</kbd>) unter eine Ecke der Platte – oder tippe die Position ein: <b>X 0,88 · Y 0,36 · Z 0,5</b>.'
        : 'Add a <b>Cylinder</b>. Under Shape: <b>top and bottom radius 0.04</b>, <b>height 0.72</b>. Move it with the arrows (tool <kbd>W</kbd>) under a corner of the top – or type the position: <b>X 0.88 · Y 0.36 · Z 0.5</b>.',
      check: (app) => legs(app).length >= 1, show: (app) => { const ed = app.editor; if (!legs(app).length) mk(app, 'cylinder', L('Tischbein', 'Table leg'), { rt: 0.04, rb: 0.035, h: 0.72, seg: 24 }, { color: '#c8a27a' }, [0.88, 0.36, 0.5]); } }),
    S({ id: 'legs', icon: 'duplicate',
      title: de ? '3. Vier Beine' : '3. Four legs',
      text: de ? 'Das Bein ist ausgewählt? Drücke <kbd>Strg</kbd>+<kbd>D</kbd> zum <b>Duplizieren</b> und verschiebe die Kopie in die nächste Ecke. Wiederhole das, bis alle <b>4 Ecken</b> ein Bein haben (X ±0,88, Z ±0,5).'
        : 'Is the leg selected? Press <kbd>Ctrl</kbd>+<kbd>D</kbd> to <b>duplicate</b> and move the copy to the next corner. Repeat until all <b>4 corners</b> have a leg (X ±0.88, Z ±0.5).',
      check: (app) => legs(app).length >= 4, show: (app) => buildTable(app) }),
    S({ id: 'group', icon: 'group', target: '#outlinerPanel',
      title: de ? '4. Zum Tisch gruppieren' : '4. Group it into a table',
      text: de ? 'Klicke in der <b>Szene</b> (links) auf die Tischplatte und mit gedrückter <kbd>Umschalt</kbd>-Taste auf das letzte Bein – so wählst du alle aus. Dann <kbd>Strg</kbd>+<kbd>G</kbd> (oder oben <b>Kombinieren → Gruppieren</b>). Doppelklicke die neue Gruppe und nenne sie <b>Tisch</b>.'
        : 'In the <b>Scene</b> tree (left), click the tabletop and <kbd>Shift</kbd>-click the last leg to select all. Then press <kbd>Ctrl</kbd>+<kbd>G</kbd> (or <b>Combine → Group</b> at the top). Double-click the new group and name it <b>Table</b>.',
      check: (app) => { const g = tableGroup(app); return !!g && countMeshes(g) >= 5; }, show: (app) => { const g = groupTable(app); app.editor.select([g]); } }),
    S({ id: 'wood', icon: 'palette', target: '#inspectorPanel .tabs',
      title: de ? '5. Holz für den Tisch' : '5. Wood for the table',
      text: de ? 'Wähle die Gruppe <b>Tisch</b> aus und öffne rechts den Reiter <b>Material</b>. Klicke bei <b>Textur</b> auf <b>Holz</b>. Unter <b>Wie oft?</b> kannst du einstellen, wie oft sich das Holzmuster wiederholt – probiere <b>2×</b>.'
        : 'Select the <b>Table</b> group and open the <b>Material</b> tab on the right. Under <b>Texture</b> click <b>Wood</b>. With <b>How often?</b> you choose how often the wood pattern repeats – try <b>2×</b>.',
      check: (app) => { const top = tabletop(app); const ed = app.editor; return !!(top && top.userData.s3d.mat.map && /wood|holz/i.test((ed.assets.textures[top.userData.s3d.mat.map] || {}).name || '')); },
      show: (app) => { woodTable(app); app.editor.select([tableGroup(app)]); app.inspector.showTab('material'); } }),
    S({ id: 'chair', icon: 'group',
      title: de ? '6. Ein passender Stuhl' : '6. A matching chair',
      text: de ? 'Ein Stuhl besteht aus einer <b>Sitzfläche</b> (Würfel 0,46 × 0,05 × 0,46 auf Höhe 0,46), <b>vier Beinen</b> (Zylinder, Radius 0,02, Höhe 0,44) und einer <b>Lehne</b> (Würfel 0,46 × 0,5 × 0,04). Gruppiere alles und nenne es <b>Stuhl</b>. Stelle ihn mit <kbd>W</kbd> vor den Tisch und drehe ihn mit <kbd>E</kbd> zum Tisch hin.<br><br>Das sind viele Teile – mit <b>„Zeig’s mir“</b> geht es schneller.'
        : 'A chair is a <b>seat</b> (cube 0.46 × 0.05 × 0.46 at height 0.46), <b>four legs</b> (cylinders, radius 0.02, height 0.44) and a <b>backrest</b> (cube 0.46 × 0.5 × 0.04). Group everything and name it <b>Chair</b>. Place it in front of the table with <kbd>W</kbd> and turn it towards the table with <kbd>E</kbd>.<br><br>That’s a lot of parts – <b>“Show me”</b> is faster.',
      check: (app) => !!chairGroup(app), show: (app) => { const g = buildChair(app); app.editor.select([g]); } }),
    S({ id: 'cloth', icon: 'plane',
      title: de ? '7. Die Tischdecke' : '7. The tablecloth',
      text: de ? 'Füge einen <b>Würfel</b> hinzu und mache ihn ganz flach und etwas größer als die Platte: <b>Breite 2,16 · Höhe 0,012 · Tiefe 1,36</b>, Position <b>Y 0,806</b>. Im Material wählst du eine Textur wie <b>Streifen</b> oder <b>Schach</b> und stellst bei <b>Wie oft?</b> z. B. <b>6×</b> ein.'
        : 'Add a <b>Cube</b> and make it very flat and slightly larger than the top: <b>Width 2.16 · Height 0.012 · Depth 1.36</b>, position <b>Y 0.806</b>. In the material pick a texture like <b>Stripes</b> or <b>Checker</b> and set <b>How often?</b> to e.g. <b>6×</b>.',
      check: (app) => !!cloth(app), show: (app) => buildCloth(app) }),
    S({ id: 'plate', icon: 'disc', target: '[data-add="cylinder"]',
      title: de ? '8. Ein kleiner Teller' : '8. A small plate',
      text: de ? 'Ein Teller ist ein flacher <b>Zylinder</b>: <b>Radius oben 0,14</b>, <b>unten 0,1</b>, <b>Höhe 0,02</b>. Stelle ihn in die Tischmitte auf <b>Y 0,823</b>. Weiß und etwas glänzend sieht er nach Porzellan aus (Material-Vorlage <b>Lack</b>).'
        : 'A plate is a flat <b>Cylinder</b>: <b>top radius 0.14</b>, <b>bottom 0.1</b>, <b>height 0.02</b>. Put it in the middle of the table at <b>Y 0.823</b>. White and a bit shiny looks like porcelain (material preset <b>Lacquer</b>).',
      check: (app) => !!plate(app), show: (app) => buildPlate(app) }),
    S({ id: 'candle', icon: 'cylinder',
      title: de ? '9. Die Kerze' : '9. The candle',
      text: de ? 'Noch ein <b>Zylinder</b>: <b>Radius 0,032</b>, <b>Höhe 0,2</b>, Position <b>Y 0,934</b> – genau auf den Teller. Gib ihr eine cremeweiße Farbe.'
        : 'One more <b>Cylinder</b>: <b>radius 0.032</b>, <b>height 0.2</b>, position <b>Y 0.934</b> – right on the plate. Give it a creamy white color.',
      check: (app) => !!candle(app), show: (app) => buildCandle(app) }),
    S({ id: 'flame', icon: 'point', target: '[data-add="point"]',
      title: de ? '10. Flamme und Kerzenlicht' : '10. Flame and candle light',
      text: de ? 'Die Flamme ist eine kleine <b>Kugel</b> (Radius 0,018) auf <b>Y 1,06</b>. Strecke sie mit <b>Skalierung Y 2</b> (Profi-Modus) oder dem Skalieren-Werkzeug <kbd>R</kbd>. Im Material wählst du die Vorlage <b>Leuchtend</b> und eine orange Leuchtfarbe.<br><br>Damit sie auch Licht wirft, füge ein <b>Punktlicht</b> hinzu: Position <b>Y 1,1</b>, Farbe warm-orange, Stärke ca. <b>3</b>.'
        : 'The flame is a small <b>Sphere</b> (radius 0.018) at <b>Y 1.06</b>. Stretch it with <b>Scale Y 2</b> (Pro mode) or the scale tool <kbd>R</kbd>. In the material choose the preset <b>Glow</b> and an orange glow color.<br><br>To make it cast light, add a <b>Point light</b>: position <b>Y 1.1</b>, warm orange color, intensity about <b>3</b>.',
      check: (app) => !!flame(app) && !!candleLight(app), show: (app) => buildFlame(app) }),
    S({ id: 'mood', icon: 'moon', target: '#inspectorPanel .tabs',
      title: de ? '11. Stimmungsvolles Licht' : '11. Atmospheric light',
      text: de ? 'Öffne rechts den Reiter <b>Welt</b>. Stelle den Hintergrund auf eine <b>dunkle Farbe</b> (z. B. Nachtblau) oder wähle <b>Himmel → Nacht</b>. Drehe das <b>Grundlicht</b> fast ganz herunter (unter 0,1). Wähle die <b>Sonne</b> in der Szene und mache sie schwach und bläulich – wie Mondlicht. Jetzt leuchtet die Kerze!'
        : 'Open the <b>World</b> tab on the right. Set the background to a <b>dark color</b> (e.g. night blue) or choose <b>Sky → Night</b>. Turn the <b>Base light</b> almost all the way down (below 0.1). Select the <b>Sun</b> in the scene and make it weak and bluish – like moonlight. Now the candle shines!',
      check: (app) => { const w = app.editor.world; const dark = (w.bg.mode === 'color' && new THREE.Color(w.bg.color).getHSL({}).l < 0.25) || (w.bg.mode === 'sky' && w.sky.elev < 2) || (w.bg.mode === 'gradient' && new THREE.Color(w.bg.top).getHSL({}).l < 0.25); return dark && w.ambient.intensity <= 0.12; },
      show: (app) => { mood(app); app.inspector.showTab('world'); } }),
    S({ id: 'camera', icon: 'camera', target: '[data-view="camera"]',
      title: de ? '12. Die Kamera einrichten' : '12. Set up the camera',
      text: de ? 'Drehe die Ansicht (linke Maustaste ziehen, Mausrad zum Zoomen), bis dir der Bildausschnitt gefällt – schön ist ein Blick schräg von oben auf Teller und Kerze. Wähle dann in der Szene die <b>Kamera</b> und klicke rechts auf <b>„Kamera = Ansicht“</b>. Mit <kbd>0</kbd> schaust du durch die Kamera.'
        : 'Orbit the view (drag with the left mouse button, wheel to zoom) until you like the framing – a view slightly from above onto plate and candle looks nice. Then select the <b>Camera</b> in the scene and click <b>“Camera = view”</b> on the right. Press <kbd>0</kbd> to look through the camera.',
      check: (app) => app.tutEvents.has('camview'), show: (app) => { placeCamera(app); app.viewport.setView('camera'); } }),
    S({ id: 'render', icon: 'image', target: '#renderBtn',
      title: de ? '13. Ein Bild rendern' : '13. Render an image',
      text: de ? 'Oben rechts auf <b>Rendern → Bild rendern (PNG)</b>. Wähle <b>Full HD 1080p</b>. Für ein besonders schönes Ergebnis nimm den <b>Pathtracer</b> – der rechnet echtes Kerzenlicht mit weichen Schatten (dauert etwas länger). Dann <b>„Rendern & speichern“</b>.'
        : 'Top right: <b>Render → Render image (PNG)</b>. Choose <b>Full HD 1080p</b>. For an especially nice result use the <b>Path tracer</b> – it computes real candle light with soft shadows (takes a bit longer). Then <b>“Render & save”</b>.',
      check: (app) => app.tutEvents.has('image'), show: (app) => imageDialog(app) }),
    S({ id: 'orbit', icon: 'path', target: '[data-tl="campath"]',
      title: de ? '14. Die Kamera fährt um den Tisch' : '14. The camera circles the table',
      text: de ? 'Klicke unten in der Zeitleiste auf <b>Kamerafahrt…</b>. Wähle <b>Kreisfahrt</b>, als <b>Ziel</b> den <b>Tisch</b> und eine Dauer von etwa <b>8 s</b>. Dann <b>„Kamerafahrt anwenden“</b> – und mit der <kbd>Leertaste</kbd> abspielen!'
        : 'Click <b>Camera move…</b> in the timeline at the bottom. Choose <b>Orbit</b>, <b>Table</b> as <b>target</b> and a duration of about <b>8 s</b>. Then <b>“Apply camera move”</b> – and press <kbd>Space</kbd> to play!',
      check: (app) => { const c = app.editor.activeCamera(); return !!c && c.userData.s3d.keys.length >= 8 && !!c.userData.s3d.look; },
      show: (app) => { orbit(app); app.timeline.fit(); app.viewport.setView('camera'); app.timeline.play(); } }),
    S({ id: 'done', icon: 'heart',
      title: de ? 'Geschafft! 🎉' : 'Done! 🎉',
      text: de ? 'Du hast eine komplette Szene gebaut, Licht und Kamera gesetzt, ein Bild gerendert und eine Kamerafahrt angelegt. Als Nächstes kannst du:<ul><li>mit <b>Rendern → Film (MP4)</b> den Kamerarundflug als Video speichern,</li><li>die Flamme mit Keyframes flackern lassen (Größe ändern bei Auto-Key),</li><li>die Szene mit <kbd>Strg</kbd>+<kbd>S</kbd> als <b>.s3d</b> speichern.</li></ul>Viel Spaß mit Slaxx3D!'
        : 'You built a complete scene, set light and camera, rendered an image and created a camera move. Next you can:<ul><li>save the camera flight as a video with <b>Render → Film (MP4)</b>,</li><li>make the flame flicker with keyframes (change its size with Auto-Key),</li><li>save the scene as <b>.s3d</b> with <kbd>Ctrl</kbd>+<kbd>S</kbd>.</li></ul>Have fun with Slaxx3D!' })
  ];
}

/* ================= tutorial 2: a simple walking man ================= */
const caps = (app) => byType(app, 'capsule');
const capH = (o) => { const p = P(o), s = sc(o); return (p.len + 2 * p.r) * s.y; };
function torso(app) { return byType(app, 'box').find(o => { const p = P(o), s = sc(o); return p.w * s.x >= 0.2 && p.w * s.x <= 0.7 && p.h * s.y >= 0.35 && p.h * s.y <= 0.9 && wp(o).y > 0.95 && wp(o).y < 1.5; }) || null; }
function headObj(app) { return byType(app, 'sphere').find(o => { const r = P(o).r * sc(o).x; return r >= 0.07 && r <= 0.22 && wp(o).y > 1.4 && wp(o).y < 1.95; }) || null; }
function legParts(app) { return caps(app).filter(o => wp(o).y < 0.95 && capH(o) > 0.2); }
function handParts(app) { return byType(app, 'sphere').filter(o => { const r = P(o).r * sc(o).x; return r >= 0.03 && r <= 0.09 && wp(o).y > 0.6 && wp(o).y < 1.0 && Math.abs(wp(o).x) > 0.14; }); }
function footParts(app) { return byType(app, 'box').filter(o => { const p = P(o), s = sc(o); return wp(o).y < 0.15 && p.d * s.z >= 0.12 && p.d * s.z <= 0.4 && p.w * s.x <= 0.2 && Math.abs(wp(o).x) > 0.03 && Math.abs(wp(o).x) < 0.25; }); }
function armParts(app) { return caps(app).filter(o => wp(o).y >= 0.8 && wp(o).y < 1.45 && Math.abs(wp(o).x) > 0.14); }
function manGroup(app) { return byType(app, 'group').find(g => !isRig(g) && countMeshes(g) >= 10) || null; }
function humanRig(app) { return objs(app).find(o => isRig(o) && o.userData.s3d.rig.kind === 'human') || null; }

const SHOES = { color: '#5b3a24', rough: 0.5 }, SHIRT = { color: '#3b82f6', rough: 0.6 }, PANTS = { color: '#334155', rough: 0.7 }, SKIN = { color: '#f1c27d', rough: 0.55 };
function buildTorso(app) { if (!torso(app)) mk(app, 'box', L('Rumpf', 'Torso'), { w: 0.38, h: 0.55, d: 0.22, round: 0.05 }, SHIRT, [0, 1.22, 0]); }
function buildHead(app) { if (!headObj(app)) mk(app, 'sphere', L('Kopf', 'Head'), { r: 0.12, seg: 32, rings: 20 }, SKIN, [0, 1.63, 0]); }
function buildLegs(app) {
  const have = legParts(app);
  const want = [[0.1, 0.71, 0.07, 0.3, L('Oberschenkel', 'Thigh')], [0.1, 0.29, 0.06, 0.3, L('Unterschenkel', 'Lower leg')], [-0.1, 0.71, 0.07, 0.3, L('Oberschenkel', 'Thigh')], [-0.1, 0.29, 0.06, 0.3, L('Unterschenkel', 'Lower leg')]];
  for (const [x, y, r, len, n] of want) if (!have.some(o => Math.abs(wp(o).x - x) < 0.06 && Math.abs(wp(o).y - y) < 0.12)) mk(app, 'capsule', n, { r, len }, PANTS, [x, y, 0]);
}
function buildArms(app) {
  const have = armParts(app);
  const want = [[0.26, 1.29, 0.05, 0.18, L('Oberarm', 'Upper arm'), SHIRT], [0.26, 1.02, 0.045, 0.17, L('Unterarm', 'Forearm'), SKIN], [-0.26, 1.29, 0.05, 0.18, L('Oberarm', 'Upper arm'), SHIRT], [-0.26, 1.02, 0.045, 0.17, L('Unterarm', 'Forearm'), SKIN]];
  for (const [x, y, r, len, n, m] of want) if (!have.some(o => Math.abs(wp(o).x - x) < 0.06 && Math.abs(wp(o).y - y) < 0.1)) mk(app, 'capsule', n, { r, len }, m, [x, y, 0]);
}
function buildHandsFeet(app) {
  const hs = handParts(app), fs = footParts(app);
  for (const x of [0.26, -0.26]) if (!hs.some(o => Math.abs(wp(o).x - x) < 0.06)) mk(app, 'sphere', L('Hand', 'Hand'), { r: 0.055, seg: 24, rings: 16 }, SKIN, [x, 0.82, 0]);
  for (const x of [0.1, -0.1]) if (!fs.some(o => Math.abs(wp(o).x - x) < 0.06)) mk(app, 'box', L('Fuß', 'Foot'), { w: 0.1, h: 0.07, d: 0.24, round: 0.03 }, SHOES, [x, 0.035, 0.05]);
}
function groupMan(app) {
  if (manGroup(app)) return manGroup(app);
  buildTorso(app); buildHead(app); buildLegs(app); buildArms(app); buildHandsFeet(app);
  const parts = [torso(app), headObj(app), ...legParts(app), ...armParts(app), ...handParts(app), ...footParts(app)].filter(Boolean).filter(o => o.parent === app.editor.root);
  return app.editor.group(parts, L('Mann', 'Man'));
}
function addSkeleton(app) {
  let rig = humanRig(app);
  if (!rig) rig = app.addRig('human');
  return rig;
}
function bindMan(app) {
  const ed = app.editor;
  const r0 = humanRig(app);
  if (r0 && boundCount(ed, r0) >= 10) { app.tutEvents.add('bind'); return; }
  const g = groupMan(app), rig = addSkeleton(app);
  if (boundCount(ed, rig) < 10) { restPose(rig); fitRig(ed, rig, [g]); bindRig(ed, rig, [g], 'auto'); }
  ed.select([rig]);
  app.tutEvents.add('bind');
}
async function walkMan(app) {
  const ed = app.editor;
  bindMan(app);
  const rig = humanRig(app);
  const clip = await loadClip('human', 'walk');
  applyClip(ed, rig, clip, { start: 0, repeat: 5 });
  ed.setFrame(0, { force: true });
  ed.commit('tutorial');
  app.timeline.fit();
  app.tutEvents.add('anim');
}
function chestOf(app) { const r = humanRig(app); return r ? rigJoints(r).get('chest') : null; }
function walked(app) { const r = humanRig(app); if (!r) return false; const h = rigJoints(r).get('hips'); const k = h && h.userData.s3d.keys; return !!k && k.length >= 20; }
async function orbitMan(app) {
  const ed = app.editor;
  if (!walked(app)) await walkMan(app);
  let cam = ed.activeCamera();
  if (!cam) { cam = ed.create('camera', { name: L('Kamera', 'Camera') }); ed.add(cam); }
  const hips = rigJoints(humanRig(app)).get('hips');
  const end = hips.userData.s3d.keys[hips.userData.s3d.keys.length - 1].f;
  applyPath(ed, cam, { preset: 'orbit', target: chestOf(app), start: 0, frames: end, smooth: false, height: 0.6 });
  ed.render.camera = cam.userData.s3d.id;
  if (ed.anim.end < end) ed.anim.end = end;
  app.tutEvents.add('campath');
}

function manSteps() {
  const de = getLang() === 'de';
  return [
    { id: 'intro', icon: 'human',
      title: de ? 'Ein Mensch, der läuft' : 'A walking person',
      text: de ? 'In diesem Tutorial baust du einen ganz einfachen <b>Menschen</b> aus Grundkörpern: Rumpf, Kopf, Arme, Beine, Hände und Füße. Dann gibst du ihm ein <b>Skelett</b>, lässt ihn <b>laufen</b> und die <b>Kamera fährt um ihn herum</b> – immer mit Blick auf den Mann.<br><br>Wie immer gilt: Wenn du nicht weiterkommst, hilft <b>„Zeig’s mir“</b>.'
        : 'In this tutorial you build a very simple <b>person</b> from primitives: torso, head, arms, legs, hands and feet. Then you give it a <b>skeleton</b>, make it <b>walk</b>, and the <b>camera circles around it</b> – always looking at the man.<br><br>As always: if you get stuck, <b>“Show me”</b> helps.',
      startLabel: de ? 'Los geht’s – neue Szene' : 'Let’s go – new scene',
      start: async (app) => app.tutorialScene() },
    { id: 'torso', icon: 'box', target: '[data-add="box"]',
      title: de ? '1. Der Rumpf' : '1. The torso',
      text: de ? 'Füge einen <b>Würfel</b> hinzu: <b>Breite 0,38 · Höhe 0,55 · Tiefe 0,22</b>, Position <b>Y 1,22</b>. Gib ihm eine T-Shirt-Farbe, z. B. Blau.'
        : 'Add a <b>Cube</b>: <b>Width 0.38 · Height 0.55 · Depth 0.22</b>, position <b>Y 1.22</b>. Give it a T-shirt color, e.g. blue.',
      check: (app) => !!torso(app), show: (app) => buildTorso(app) },
    { id: 'head', icon: 'sphere', target: '[data-add="sphere"]',
      title: de ? '2. Der Kopf' : '2. The head',
      text: de ? 'Eine <b>Kugel</b> mit <b>Radius 0,12</b> auf <b>Y 1,63</b> – direkt über dem Rumpf. Hautfarbe passt gut.'
        : 'A <b>Sphere</b> with <b>radius 0.12</b> at <b>Y 1.63</b> – right above the torso. A skin color looks good.',
      check: (app) => !!headObj(app), show: (app) => buildHead(app) },
    { id: 'legs', icon: 'capsule', target: '[data-add="capsule"]',
      title: de ? '3. Zwei Beine' : '3. Two legs',
      text: de ? 'Ein Bein besteht aus zwei <b>Kapseln</b>, damit es im Knie knicken kann:<ul><li><b>Oberschenkel</b>: Radius 0,07 · Länge 0,3 · Position X 0,1 · Y 0,71</li><li><b>Unterschenkel</b>: Radius 0,06 · Länge 0,3 · Position X 0,1 · Y 0,29</li></ul>Dann beide auswählen, <kbd>Strg</kbd>+<kbd>D</kbd> und bei der Kopie <b>X auf −0,1</b> setzen.'
        : 'A leg is made of two <b>Capsules</b> so it can bend at the knee:<ul><li><b>Thigh</b>: radius 0.07 · length 0.3 · position X 0.1 · Y 0.71</li><li><b>Lower leg</b>: radius 0.06 · length 0.3 · position X 0.1 · Y 0.29</li></ul>Then select both, <kbd>Ctrl</kbd>+<kbd>D</kbd> and set <b>X to −0.1</b> on the copy.',
      check: (app) => legParts(app).length >= 4, show: (app) => buildLegs(app) },
    { id: 'arms', icon: 'capsule', target: '[data-add="capsule"]',
      title: de ? '4. Zwei Arme' : '4. Two arms',
      text: de ? 'Genauso die Arme – wieder zwei Kapseln pro Arm:<ul><li><b>Oberarm</b>: Radius 0,05 · Länge 0,18 · X 0,26 · Y 1,29</li><li><b>Unterarm</b>: Radius 0,045 · Länge 0,17 · X 0,26 · Y 1,02</li></ul>Kopieren und die Kopie auf <b>X −0,26</b> setzen.'
        : 'The arms work the same – two capsules per arm:<ul><li><b>Upper arm</b>: radius 0.05 · length 0.18 · X 0.26 · Y 1.29</li><li><b>Forearm</b>: radius 0.045 · length 0.17 · X 0.26 · Y 1.02</li></ul>Duplicate and set the copy to <b>X −0.26</b>.',
      check: (app) => armParts(app).length >= 4, show: (app) => buildArms(app) },
    { id: 'handsfeet', icon: 'sphere', target: '[data-add="sphere"]',
      title: de ? '5. Hände und Füße' : '5. Hands and feet',
      text: de ? 'Jetzt fehlen noch Hände und Füße:<ul><li><b>Hand</b>: eine <b>Kugel</b> mit Radius 0,055 auf X 0,26 · Y 0,82 – direkt unter dem Unterarm.</li><li><b>Fuß</b>: ein <b>Würfel</b> mit Breite 0,1 · Höhe 0,07 · Tiefe 0,24 auf X 0,1 · Y 0,035 · <b>Z 0,05</b> – etwas nach vorne, damit die Zehen vorne sind. Eine braune Schuhfarbe passt gut.</li></ul>Beide kopieren und die Kopien auf <b>X −0,26</b> (Hand) und <b>X −0,1</b> (Fuß) setzen.'
        : 'Hands and feet are still missing:<ul><li><b>Hand</b>: a <b>Sphere</b> with radius 0.055 at X 0.26 · Y 0.82 – right below the forearm.</li><li><b>Foot</b>: a <b>Cube</b> with width 0.1 · height 0.07 · depth 0.24 at X 0.1 · Y 0.035 · <b>Z 0.05</b> – a bit forward so the toes point to the front. A brown shoe color looks good.</li></ul>Duplicate both and set the copies to <b>X −0.26</b> (hand) and <b>X −0.1</b> (foot).',
      check: (app) => handParts(app).length >= 2 && footParts(app).length >= 2, show: (app) => buildHandsFeet(app) },
    { id: 'group', icon: 'group', target: '#outlinerPanel',
      title: de ? '6. Zum „Mann“ gruppieren' : '6. Group it into “Man”',
      text: de ? 'Wähle in der <b>Szene</b> alle Körperteile aus (Klick auf das erste, <kbd>Umschalt</kbd>+Klick auf das letzte) und drücke <kbd>Strg</kbd>+<kbd>G</kbd>. Nenne die Gruppe <b>Mann</b>.'
        : 'In the <b>Scene</b> tree select all body parts (click the first, <kbd>Shift</kbd>-click the last) and press <kbd>Ctrl</kbd>+<kbd>G</kbd>. Name the group <b>Man</b>.',
      check: (app) => !!manGroup(app) || (!!humanRig(app) && boundCount(app.editor, humanRig(app)) >= 10), show: (app) => { const g = groupMan(app); app.editor.select([g]); } },
    { id: 'rig', icon: 'bone', target: '[data-add="human"]',
      title: de ? '7. Ein Skelett' : '7. A skeleton',
      text: de ? 'Links unter <b>Skelette</b> klickst du auf <b>Mensch</b>. Du siehst jetzt farbige <b>Knochen</b>: blau ist links, rot ist rechts, orange die Mitte. Jeder Knochen ist ein Gelenk – Kopf, Schulter, Oberarm, Unterarm, Hand, Brust, Hüfte, Oberschenkel, Schienbein und Fuß.'
        : 'Under <b>Skeletons</b> on the left, click <b>Human</b>. You now see colored <b>bones</b>: blue is left, red is right, orange the middle. Every bone is a joint – head, shoulder, upper arm, forearm, hand, chest, hips, thigh, shin and foot.',
      check: (app) => !!humanRig(app), show: (app) => addSkeleton(app) },
    { id: 'bind', icon: 'link', target: '#inspectorPanel',
      title: de ? '8. Den Mann ans Skelett hängen' : '8. Attach the man to the skeleton',
      text: de ? 'Das Skelett ist ausgewählt? Rechts im Abschnitt <b>Skelett</b> klickst du auf <b>„Modell zuordnen…“</b>. Hake <b>Mann</b> an und lass <b>„Skelett an Modell anpassen“</b> eingeschaltet. Dann <b>„Zuordnen“</b>.<br><br>Slaxx3D hängt jedes Körperteil an den passenden Knochen. Ein Modell aus <b>einem</b> Stück würde stattdessen weich mit den Knochen verformt.'
        : 'Is the skeleton selected? In the <b>Skeleton</b> section on the right, click <b>“Bind model…”</b>. Tick <b>Man</b> and keep <b>“Fit skeleton to the model”</b> switched on. Then <b>“Bind”</b>.<br><br>Slaxx3D hangs every body part on the matching bone. A model made of <b>one</b> piece would instead bend softly with the bones.',
      check: (app) => { const r = humanRig(app); return !!r && boundCount(app.editor, r) >= 10; }, show: (app) => bindMan(app) },
    { id: 'pose', icon: 'rotate',
      title: de ? '9. Probier’s aus: eine Pose' : '9. Try it: a pose',
      text: de ? 'Klicke einen Knochen an, z. B. den blauen <b>Oberarm</b>, und drehe ihn mit dem Werkzeug <b>Drehen</b> (<kbd>E</kbd>). Der Arm des Mannes bewegt sich mit! Mit <b>„Grundhaltung“</b> rechts im Skelett-Abschnitt stellst du alles wieder gerade.'
        : 'Click a bone, e.g. the blue <b>upper arm</b>, and turn it with the <b>Rotate</b> tool (<kbd>E</kbd>). The man’s arm follows! <b>“Rest pose”</b> in the skeleton section on the right straightens everything again.',
      check: (app) => { const r = humanRig(app); return !!r && ([...rigJoints(r).values()].some(j => Math.abs(j.rotation.x) + Math.abs(j.rotation.y) + Math.abs(j.rotation.z) > 0.05) || walked(app)); },
      show: (app) => { const r = humanRig(app) || addSkeleton(app); const a = rigJoints(r).get('upperarm_l'); a.rotation.z = 1.2; app.editor.select([a]); } },
    { id: 'walk', icon: 'play', target: '#inspectorPanel',
      title: de ? '10. Laufen lassen' : '10. Let him walk',
      text: de ? 'Wähle das <b>Skelett</b> (oder einen Knochen) und klicke auf <b>„Animation…“</b>. Wähle <b>Gehen</b> – das ist echte Bewegungsaufnahme (Motion Capture). Setze <b>Wiederholungen auf 5</b> und klicke <b>„Animation anwenden“</b>. Mit der <kbd>Leertaste</kbd> spielst du sie ab.'
        : 'Select the <b>skeleton</b> (or a bone) and click <b>“Animation…”</b>. Choose <b>Walk</b> – that’s real motion capture. Set <b>Repeats to 5</b> and click <b>“Apply animation”</b>. Press <kbd>Space</kbd> to play it.',
      check: (app) => walked(app), show: (app) => walkMan(app) },
    { id: 'orbit', icon: 'path', target: '[data-tl="campath"]',
      title: de ? '11. Die Kamera fährt mit' : '11. The camera comes along',
      text: de ? 'Klicke unten auf <b>Kamerafahrt…</b> und wähle <b>Kreisfahrt</b>. Als <b>Ziel</b> nimmst du den Knochen <b>Brust</b> des Skeletts – so bleibt die Kamera immer auf den Mann gerichtet, auch wenn er läuft. Dauer etwa so lang wie das Laufen (<b>6 s</b>). Dann <b>„Kamerafahrt anwenden“</b> und mit <kbd>Leertaste</kbd> abspielen!'
        : 'Click <b>Camera move…</b> at the bottom and choose <b>Orbit</b>. As <b>target</b> pick the skeleton’s <b>Chest</b> bone – so the camera always looks at the man, even while he walks. Duration about as long as the walk (<b>6 s</b>). Then <b>“Apply camera move”</b> and press <kbd>Space</kbd>!',
      check: (app) => { const c = app.editor.activeCamera(); const tg = c && c.userData.s3d.look ? app.editor.find(c.userData.s3d.look) : null; return !!c && c.userData.s3d.keys.length >= 8 && !!tg && !!humanRig(app) && rigOf(tg) === humanRig(app); },
      show: async (app) => { await orbitMan(app); app.timeline.fit(); app.viewport.setView('camera'); app.timeline.play(); } },
    { id: 'done', icon: 'heart',
      title: de ? 'Super gemacht! 🎉' : 'Well done! 🎉',
      text: de ? 'Dein Mann läuft und die Kamera kreist um ihn. Ideen für danach:<ul><li>Probiere andere Animationen: <b>Winken</b>, <b>Hampelmann</b>, <b>Tanzen</b> oder <b>Rad schlagen</b>.</li><li>Gib ihm Haare, eine Nase oder einen Hut – neue Teile hängst du mit <b>„Modell zuordnen…“</b> ans Skelett.</li><li>Unter <b>Skelette</b> gibt es auch eine <b>Katze</b> und einen <b>Hund</b> mit eigenen Animationen.</li><li><b>Rendern → Film (MP4)</b> speichert alles als Video.</li></ul>'
        : 'Your man walks and the camera circles him. Ideas for next:<ul><li>Try other animations: <b>Wave</b>, <b>Jumping jacks</b>, <b>Dance</b> or <b>Cartwheel</b>.</li><li>Give him hair, a nose or a hat – attach new parts with <b>“Bind model…”</b>.</li><li>Under <b>Skeletons</b> there is also a <b>cat</b> and a <b>dog</b> with their own animations.</li><li><b>Render → Film (MP4)</b> saves everything as a video.</li></ul>' }
  ];
}


/* ================= tutorial 3: a juggling robot clown ================= */
const J_YEL = { color: '#ffc928', rough: 0.4, clearcoat: 0.5 }, J_RED = { color: '#e8344e', rough: 0.35, clearcoat: 0.6 }, J_WHITE = { color: '#f4f4f6', rough: 0.45 };
const J_BLUE = { color: '#2f5bd3', rough: 0.55 }, J_METAL = { color: '#c9d3dd', metal: 0.7, rough: 0.28 }, J_BLACK = { color: '#111318', rough: 0.15, clearcoat: 1 };
const BALL_COLORS = ['#ff2d55', '#ffcc00', '#00c8ff'];
function stage(app) { return byType(app, 'cylinder').find(o => { const p = P(o), s = sc(o); return Math.max(p.rt, p.rb) * s.x >= 1.5 && Math.abs(wp(o).y + p.h * s.y / 2) < 0.08; }) || null; }
function curtainParts(app) { return byType(app, 'cylinder').filter(o => P(o).h * sc(o).y >= 2.5 && wp(o).z < -1); }
function robotTorso(app) { return byType(app, 'cylinder').find(o => { const p = P(o), s = sc(o); return Math.max(p.rt, p.rb) * s.x >= 0.12 && Math.max(p.rt, p.rb) * s.x <= 0.32 && p.h * s.y >= 0.35 && p.h * s.y <= 0.85 && wp(o).y > 0.95 && wp(o).y < 1.5; }) || null; }
function robotHead(app) { return byType(app, 'box').find(o => { const p = P(o), s = sc(o); return p.w * s.x >= 0.15 && p.w * s.x <= 0.45 && wp(o).y > 1.5 && wp(o).y < 1.9; }) || null; }
function hatObj(app) { return byType(app, 'cone').find(o => wp(o).y > 1.75) || null; }
function freeBalls(app) { return byType(app, 'sphere').filter(o => !rigOf(o) && P(o).r * sc(o).x >= 0.03 && P(o).r * sc(o).x <= 0.14); }
function robotGroup(app) { return byType(app, 'group').find(g => !isRig(g) && countMeshes(g) >= 12) || null; }
function spotLight(app) { return objs(app).find(o => o.userData.s3d.type === 'spot') || null; }

function buildStage(app) {
  if (!stage(app)) mk(app, 'cylinder', L('Bühne', 'Stage'), { rt: 3, rb: 3.1, h: 0.3, seg: 64 }, { color: '#8a5a2e', rough: 0.5, clearcoat: 0.3 }, [0, -0.15, 0]);
  objs(app).filter(o => o.userData.s3d.type === 'plane' && P(o).w >= 10).forEach(o => app.editor.remove([o]));
}
function buildCurtain(app) {
  if (curtainParts(app).length >= 6) return;
  for (let i = 0; i < 15; i++) mk(app, 'cylinder', L('Vorhang', 'Curtain'), { rt: 0.24, rb: 0.24, h: 4.4, seg: 24 }, { color: '#9b0f24', rough: 0.85, sheen: 0.6 }, [-3.15 + i * 0.45, 2.2, -2.3 - (i % 2) * 0.12]);
}
function buildRobotBody(app) {
  if (!robotTorso(app)) mk(app, 'cylinder', L('Bauch', 'Body'), { rt: 0.19, rb: 0.16, h: 0.55, seg: 40 }, J_YEL, [0, 1.22, 0]);
  if (!robotHead(app)) {
    mk(app, 'box', L('Roboterkopf', 'Robot head'), { w: 0.28, h: 0.26, d: 0.26, round: 0.05 }, J_METAL, [0, 1.66, 0]);
    mk(app, 'sphere', L('Auge', 'Eye'), { r: 0.032, seg: 20, rings: 14 }, J_BLACK, [0.065, 1.7, 0.125]);
    mk(app, 'sphere', L('Auge', 'Eye'), { r: 0.032, seg: 20, rings: 14 }, J_BLACK, [-0.065, 1.7, 0.125]);
    mk(app, 'sphere', L('Clownsnase', 'Clown nose'), { r: 0.045, seg: 24, rings: 16 }, J_RED, [0, 1.64, 0.14]);
  }
}
function buildRobotLimbs(app) {
  const have = (list, x, y, d) => list.some(o => Math.abs(wp(o).x - x) < 0.06 && Math.abs(wp(o).y - y) < d);
  const arms = armParts(app), legs = legParts(app), hands = handParts(app), feet = footParts(app);
  for (const sg of [1, -1]) {
    if (!have(arms, 0.26 * sg, 1.29, 0.1)) mk(app, 'capsule', L('Oberarm', 'Upper arm'), { r: 0.05, len: 0.18 }, J_RED, [0.26 * sg, 1.29, 0]);
    if (!have(arms, 0.26 * sg, 1.02, 0.1)) mk(app, 'capsule', L('Unterarm', 'Forearm'), { r: 0.045, len: 0.17 }, J_WHITE, [0.26 * sg, 1.02, 0]);
    if (!have(hands, 0.26 * sg, 0.82, 0.1)) mk(app, 'sphere', L('Handschuh', 'Glove'), { r: 0.058, seg: 24, rings: 16 }, J_WHITE, [0.26 * sg, 0.82, 0]);
    if (!have(legs, 0.1 * sg, 0.71, 0.12)) mk(app, 'capsule', L('Oberschenkel', 'Thigh'), { r: 0.07, len: 0.3 }, J_BLUE, [0.1 * sg, 0.71, 0]);
    if (!have(legs, 0.1 * sg, 0.29, 0.12)) mk(app, 'capsule', L('Unterschenkel', 'Lower leg'), { r: 0.06, len: 0.3 }, J_BLUE, [0.1 * sg, 0.29, 0]);
    if (!have(feet, 0.1 * sg, 0.04, 0.1)) mk(app, 'box', L('Clownsschuh', 'Clown shoe'), { w: 0.12, h: 0.08, d: 0.3, round: 0.04 }, J_RED, [0.1 * sg, 0.04, 0.07]);
  }
}
function groupRobot(app) {
  const r0 = humanRig(app);
  if (r0 && boundCount(app.editor, r0) >= 12) return null;
  if (robotGroup(app)) return robotGroup(app);
  buildRobotBody(app); buildRobotLimbs(app);
  const head = robotHead(app);
  const face = byType(app, 'sphere').filter(o => head && Math.abs(wp(o).y - wp(head).y) < 0.15 && Math.abs(wp(o).x) < 0.15 && o.parent === app.editor.root);
  const parts = [robotTorso(app), head, ...face, ...armParts(app), ...handParts(app), ...legParts(app), ...footParts(app)].filter(o => o && o.parent === app.editor.root);
  return app.editor.group(parts, L('Roboter-Clown', 'Robot clown'));
}
function bindRobot(app) {
  const ed = app.editor;
  const r0 = humanRig(app);
  if (r0 && boundCount(ed, r0) >= 12) { app.tutEvents.add('bind'); return r0; }
  const g = groupRobot(app), rig = humanRig(app) || app.addRig('human');
  restPose(rig); fitRig(ed, rig, [g]); bindRig(ed, rig, [g], 'auto');
  ed.select([rig]);
  app.tutEvents.add('bind');
  return rig;
}
function buildHat(app) {
  const ed = app.editor, rig = bindRobot(app);
  let hat = hatObj(app);
  if (!hat) {
    hat = mk(app, 'cone', L('Zauberhut', 'Party hat'), { r: 0.12, h: 0.3, seg: 40 }, { color: '#7b3fe4', rough: 0.4, clearcoat: 0.6 }, [0, 1.94, 0]);
    const pom = mk(app, 'sphere', L('Bommel', 'Pompom'), { r: 0.04, seg: 20, rings: 14 }, J_YEL, [0, 2.1, 0]);
    ed.setParent(pom, hat);
  }
  if (rigOf(hat) !== rig) bindRig(ed, rig, [hat], 'rigid');
}
function buildBalls(app) {
  const have = freeBalls(app);
  for (let i = have.length; i < 3; i++) mk(app, 'sphere', 'Ball ' + (i + 1), { r: 0.065, seg: 40, rings: 28 }, { color: BALL_COLORS[i], metal: 0.55, rough: 0.08, clearcoat: 1 }, [-0.5 + i * 0.5, 0.065, 0.6]);
}
function juggled(app) { const r = humanRig(app); if (!r) return false; const h = rigJoints(r).get('hips'); return !!h && h.userData.s3d.keys.length >= 50 && freeBalls(app).filter(b => b.userData.s3d.keys.length >= 100).length >= 3; }
async function juggleNow(app) {
  const ed = app.editor;
  buildHat(app); buildBalls(app);
  const rig = humanRig(app);
  const clip = await loadClip('human', 'juggle');
  const end = applyClip(ed, rig, clip, { start: 0, repeat: 4 });
  juggleBalls(ed, rig, freeBalls(app).slice(0, 3), { start: 0, end });
  ed.anim.start = 0; ed.anim.end = end - 1;     // frame "end" = frame 0 again → seamless loop
  ed.setFrame(0, { force: true });
  app.timeline.fit();
  app.tutEvents.add('anim');
}
function buildSpot(app) {
  const ed = app.editor;
  if (spotLight(app)) return;
  const sp = ed.create('spot', { name: L('Bühnenlicht', 'Stage light'), light: { color: '#fff1d6', intensity: 220, range: 0, angle: 26, penumbra: 0.45, shadow: true, soft: 1.4 } });
  ed.add(sp); sp.position.set(1.6, 4.6, 3.2); sp.updateMatrixWorld(true); sp.lookAt(0, 1.1, 0);
  const sun = objs(app).find(o => o.userData.s3d.type === 'sun');
  if (sun) { sun.userData.s3d.light.intensity = 0.8; ed.updateObj(sun); }
  // lights out in the hall: dark background, little ambient light
  Object.assign(ed.world.bg, { mode: 'gradient', top: '#06070d', bottom: '#2b2019' });
  ed.world.ambient.intensity = 0.1; ed.world.env.intensity = 0.6;
  ed.applyWorld(); ed.emit('world');
}
async function swingCam(app) {
  const ed = app.editor;
  if (!juggled(app)) await juggleNow(app);
  let cam = ed.activeCamera();
  if (!cam) { cam = ed.create('camera', { name: L('Kamera', 'Camera') }); ed.add(cam); }
  cam.position.set(0.6, 1.5, 3.1); cam.updateMatrixWorld(true); cam.lookAt(0, 1.35, 0);
  const last = ed.anim.end;
  applyPath(ed, cam, { preset: 'pendulum', target: chestOf(app), start: ed.anim.start, frames: last + 1 - ed.anim.start, smooth: false, height: 0.25, radius: 3.1 });
  ed.anim.end = last;                           // keep the seamless loop (last frame + 1 = first frame)
  ed.render.camera = cam.userData.s3d.id;
  app.tutEvents.add('campath');
}

function jugglerSteps() {
  const de = getLang() === 'de';
  return [
    { id: 'intro', icon: 'human',
      title: de ? 'Der jonglierende Roboter-Clown' : 'The juggling robot clown',
      text: de ? 'Diesmal baust du einen kleinen <b>Roboter-Clown</b> auf einer <b>Holzbühne</b> mit rotem Vorhang. Er bekommt ein Skelett und <b>jongliert drei glänzende Bälle</b> – auf echten Wurfbahnen, im Takt von Hand zu Hand. Die Kamera schwingt sanft hin und her, und am Ende ist alles eine <b>Endlosschleife</b>, die du als Film speichern kannst.'
        : 'This time you build a little <b>robot clown</b> on a <b>wooden stage</b> with a red curtain. It gets a skeleton and <b>juggles three shiny balls</b> – on real throw curves, in rhythm from hand to hand. The camera swings gently back and forth, and in the end it’s an <b>endless loop</b> you can save as a film.',
      startLabel: de ? 'Los geht’s – neue Szene' : 'Let’s go – new scene',
      start: async (app) => app.tutorialScene() },
    { id: 'stage', icon: 'cylinder', target: '[data-add="cylinder"]',
      title: de ? '1. Die Bühne' : '1. The stage',
      text: de ? 'Lösche den grauen <b>Boden</b> und füge einen <b>Zylinder</b> hinzu: Radius oben <b>3</b>, unten <b>3,1</b>, Höhe <b>0,3</b>, Position <b>Y −0,15</b> – dann ist die Oberkante genau auf Höhe 0. Gib ihm ein Holzbraun.'
        : 'Delete the grey <b>floor</b> and add a <b>Cylinder</b>: top radius <b>3</b>, bottom <b>3.1</b>, height <b>0.3</b>, position <b>Y −0.15</b> – so its top is exactly at height 0. Give it a wood brown.',
      check: (app) => !!stage(app), show: (app) => buildStage(app) },
    { id: 'curtain', icon: 'cylinder', target: '[data-add="cylinder"]',
      title: de ? '2. Der rote Vorhang' : '2. The red curtain',
      text: de ? 'Ein Vorhang aus Falten: ein <b>Zylinder</b> mit Radius 0,24 und Höhe 4,4 auf <b>X −3,15 · Y 2,2 · Z −2,3</b>, dunkelrot und matt. Dann mit <kbd>Strg</kbd>+<kbd>D</kbd> mehrmals kopieren und jede Kopie um <b>0,45</b> nach rechts schieben – mindestens sechs Falten.'
        : 'A curtain made of folds: a <b>Cylinder</b> with radius 0.24 and height 4.4 at <b>X −3.15 · Y 2.2 · Z −2.3</b>, dark red and matt. Then duplicate it several times with <kbd>Ctrl</kbd>+<kbd>D</kbd> and move each copy <b>0.45</b> to the right – at least six folds.',
      check: (app) => curtainParts(app).length >= 6, show: (app) => buildCurtain(app) },
    { id: 'body', icon: 'box', target: '[data-add="box"]',
      title: de ? '3. Bauch und Roboterkopf' : '3. Body and robot head',
      text: de ? '<ul><li><b>Bauch</b>: Zylinder, Radius oben 0,19 · unten 0,16 · Höhe 0,55 · Y 1,22, knallgelb.</li><li><b>Kopf</b>: Würfel 0,28 × 0,26 × 0,26 mit Rundung 0,05 auf Y 1,66 – mit etwas <b>Metall</b> im Material.</li><li><b>Gesicht</b>: zwei schwarze Kugeln (Radius 0,032) als Augen auf X ±0,065 · Y 1,7 · Z 0,125 und eine rote <b>Clownsnase</b> (Radius 0,045) auf Y 1,64 · Z 0,14.</li></ul>'
        : '<ul><li><b>Body</b>: Cylinder, top radius 0.19 · bottom 0.16 · height 0.55 · Y 1.22, bright yellow.</li><li><b>Head</b>: Cube 0.28 × 0.26 × 0.26 with rounding 0.05 at Y 1.66 – with some <b>metal</b> in the material.</li><li><b>Face</b>: two black spheres (radius 0.032) as eyes at X ±0.065 · Y 1.7 · Z 0.125 and a red <b>clown nose</b> (radius 0.045) at Y 1.64 · Z 0.14.</li></ul>',
      check: (app) => !!robotTorso(app) && !!robotHead(app), show: (app) => buildRobotBody(app) },
    { id: 'limbs', icon: 'capsule', target: '[data-add="capsule"]',
      title: de ? '4. Arme, Beine, Handschuhe, Schuhe' : '4. Arms, legs, gloves, shoes',
      text: de ? 'Wie beim laufenden Menschen, nur bunter:<ul><li><b>Oberarm</b> Kapsel r 0,05 · Länge 0,18 · X 0,26 · Y 1,29 (rot), <b>Unterarm</b> r 0,045 · 0,17 · Y 1,02 (weiß)</li><li><b>Handschuh</b>: weiße Kugel r 0,058 auf Y 0,82</li><li><b>Oberschenkel</b> r 0,07 · 0,3 · X 0,1 · Y 0,71, <b>Unterschenkel</b> r 0,06 · 0,3 · Y 0,29 (blau)</li><li><b>Clownsschuh</b>: roter Würfel 0,12 × 0,08 × 0,3 auf Y 0,04 · Z 0,07</li></ul>Danach alles kopieren und auf die andere Seite setzen (X negativ).'
        : 'Like the walking person, just more colorful:<ul><li><b>Upper arm</b> capsule r 0.05 · length 0.18 · X 0.26 · Y 1.29 (red), <b>forearm</b> r 0.045 · 0.17 · Y 1.02 (white)</li><li><b>Glove</b>: white sphere r 0.058 at Y 0.82</li><li><b>Thigh</b> r 0.07 · 0.3 · X 0.1 · Y 0.71, <b>lower leg</b> r 0.06 · 0.3 · Y 0.29 (blue)</li><li><b>Clown shoe</b>: red cube 0.12 × 0.08 × 0.3 at Y 0.04 · Z 0.07</li></ul>Then duplicate everything and put it on the other side (negative X).',
      check: (app) => armParts(app).length >= 4 && handParts(app).length >= 2 && legParts(app).length >= 4 && footParts(app).length >= 2, show: (app) => buildRobotLimbs(app) },
    { id: 'group', icon: 'group', target: '#outlinerPanel',
      title: de ? '5. Zum Roboter-Clown gruppieren' : '5. Group the robot clown',
      text: de ? 'Wähle in der <b>Szene</b> alle Teile des Roboters aus – <b>nicht</b> die Bühne und den Vorhang – und drücke <kbd>Strg</kbd>+<kbd>G</kbd>.' : 'In the <b>Scene</b> tree select all parts of the robot – <b>not</b> the stage and the curtain – and press <kbd>Ctrl</kbd>+<kbd>G</kbd>.',
      check: (app) => !!robotGroup(app) || (!!humanRig(app) && boundCount(app.editor, humanRig(app)) >= 12), show: (app) => { const g = groupRobot(app); if (g) app.editor.select([g]); } },
    { id: 'rig', icon: 'bone', target: '[data-add="human"]',
      title: de ? '6. Skelett rein' : '6. In goes the skeleton',
      text: de ? 'Unter <b>Skelette</b> → <b>Mensch</b>. Dann rechts <b>„Modell zuordnen…“</b>, den <b>Roboter-Clown</b> anhaken, „An Modell anpassen“ an lassen und <b>„Zuordnen“</b>.' : 'Under <b>Skeletons</b> → <b>Human</b>. Then on the right <b>“Bind model…”</b>, tick the <b>robot clown</b>, keep “Fit to model” on and click <b>“Bind”</b>.',
      check: (app) => { const r = humanRig(app); return !!r && boundCount(app.editor, r) >= 12; }, show: (app) => bindRobot(app) },
    { id: 'hat', icon: 'cone', target: '[data-add="cone"]',
      title: de ? '7. Ein Hut für den Clown' : '7. A hat for the clown',
      text: de ? 'Ein <b>Kegel</b> (Radius 0,12 · Höhe 0,3) auf <b>Y 1,94</b> ist der Hut, gern lila mit einer gelben Bommel-Kugel obendrauf. Damit der Hut beim Jonglieren mitwackelt: Hut auswählen, dann das Skelett, <b>„Modell zuordnen…“</b> – „An Modell anpassen“ ist diesmal <b>aus</b>, denn das Skelett passt ja schon.'
        : 'A <b>Cone</b> (radius 0.12 · height 0.3) at <b>Y 1.94</b> is the hat, maybe purple with a yellow pompom sphere on top. So the hat wobbles along while juggling: select the hat, then the skeleton, <b>“Bind model…”</b> – “Fit to model” is <b>off</b> this time, because the skeleton already fits.',
      check: (app) => { const hh = hatObj(app); return !!hh && !!humanRig(app) && rigOf(hh) === humanRig(app); }, show: (app) => buildHat(app) },
    { id: 'balls', icon: 'sphere', target: '[data-add="sphere"]',
      title: de ? '8. Drei glänzende Bälle' : '8. Three shiny balls',
      text: de ? 'Drei <b>Kugeln</b> mit Radius <b>0,065</b>, irgendwo auf der Bühne. Nenne sie <b>Ball 1</b>, <b>Ball 2</b>, <b>Ball 3</b>. Im Material: je eine Farbe (Rot, Gelb, Türkis), <b>Metall etwa 0,5</b>, <b>Rauheit fast 0</b> und <b>Klarlack</b> ganz hoch – dann glänzen sie und spiegeln die Bühne.'
        : 'Three <b>Spheres</b> with radius <b>0.065</b>, anywhere on the stage. Name them <b>Ball 1</b>, <b>Ball 2</b>, <b>Ball 3</b>. In the material: one color each (red, yellow, turquoise), <b>metal about 0.5</b>, <b>roughness almost 0</b> and <b>clearcoat</b> all the way up – then they shine and mirror the stage.',
      check: (app) => freeBalls(app).length >= 3, show: (app) => buildBalls(app) },
    { id: 'juggle', icon: 'play', target: '#inspectorPanel',
      title: de ? '9. Jonglieren!' : '9. Juggle!',
      text: de ? 'Skelett auswählen → <b>„Animation…“</b> → <b>Jonglieren (3 Bälle)</b>. Slaxx3D findet die Bälle von selbst und lässt sie auf echten Wurfbahnen von Hand zu Hand fliegen. <b>Wiederholungen 4</b>, dann <b>„Animation anwenden“</b> und mit <kbd>Leertaste</kbd> anschauen.'
        : 'Select the skeleton → <b>“Animation…”</b> → <b>Juggling (3 balls)</b>. Slaxx3D finds the balls by itself and lets them fly on real throw curves from hand to hand. <b>Repeats 4</b>, then <b>“Apply animation”</b> and watch it with <kbd>Space</kbd>.',
      check: (app) => juggled(app), show: (app) => juggleNow(app) },
    { id: 'light', icon: 'spot', target: '[data-add="spot"]',
      title: de ? '10. Bühnenlicht' : '10. Stage light',
      text: de ? 'Ein <b>Spot</b> von schräg oben macht echte Bühnenstimmung: Position etwa <b>X 1,6 · Y 4,6 · Z 3,2</b>, warmweiß, Öffnung 26°, auf den Clown gerichtet. Dann machst du im Saal das Licht aus: unter <b>Welt</b> den Hintergrund dunkel stellen und die Sonne etwas schwächer.'
        : 'A <b>Spot</b> from above at an angle makes real stage mood: position about <b>X 1.6 · Y 4.6 · Z 3.2</b>, warm white, cone 26°, aimed at the clown. Then turn the lights off in the hall: under <b>World</b> make the background dark and the sun a bit weaker.',
      check: (app) => !!spotLight(app), show: (app) => buildSpot(app) },
    { id: 'camera', icon: 'path', target: '[data-tl="campath"]',
      title: de ? '11. Die Kamera schwingt mit' : '11. The camera swings along',
      text: de ? '<b>Kamerafahrt…</b> → <b>Pendel</b>, Ziel: der Knochen <b>Brust</b>, Länge = die ganze Animation. Weil die Kamera am Ende wieder genau dort ist, wo sie angefangen hat, wird daraus eine perfekte <b>Endlosschleife</b>.'
        : '<b>Camera move…</b> → <b>Pendulum</b>, target: the <b>Chest</b> bone, length = the whole animation. Because the camera ends exactly where it started, this becomes a perfect <b>endless loop</b>.',
      check: (app) => { const c = app.editor.activeCamera(); const tg = c && c.userData.s3d.look ? app.editor.find(c.userData.s3d.look) : null; return !!c && c.userData.s3d.keys.length >= 8 && !!tg && rigOf(tg) === humanRig(app); },
      show: async (app) => { await swingCam(app); app.viewport.setView('camera'); app.timeline.play(); } },
    { id: 'done', icon: 'heart',
      title: de ? 'Manege frei! 🎉' : 'Showtime! 🎉',
      text: de ? 'Dein Roboter-Clown jongliert in einer Endlosschleife. Ideen:<ul><li><b>Rendern → Film (MP4)</b> mit dem <b>Pathtracer</b> – dann spiegeln sich Bühne, Vorhang und Clown in den Bällen.</li><li>Unter <b>Animation…</b> das <b>Tempo</b> ändern: schneller jonglieren!</li><li>Probier andere Farben, einen zweiten Clown oder bunte Spots.</li></ul>'
        : 'Your robot clown juggles in an endless loop. Ideas:<ul><li><b>Render → Film (MP4)</b> with the <b>path tracer</b> – then stage, curtain and clown mirror in the balls.</li><li>Change the <b>speed</b> under <b>Animation…</b>: juggle faster!</li><li>Try other colors, a second clown or colorful spots.</li></ul>' }
  ];
}

/* ================= shared helpers for the scene tutorials ================= */
const DEGR = Math.PI / 180;
const libCache = { tex: null, geo: null, data: {} };
/** library model (cached per scene), scaled and placed – like "Library" → click, but in code */
async function libObj(app, file, name, pos, scale = 1, rotY = 0, parent = null) {
  const ed = app.editor;
  if (libCache.tex !== ed.assets.textures || libCache.geo !== ed.assets.geometries) Object.assign(libCache, { tex: ed.assets.textures, geo: ed.assets.geometries, data: {} });
  if (!libCache.data[file]) libCache.data[file] = await importModelURL('library/' + file, name, ed);
  const d = JSON.parse(JSON.stringify(libCache.data[file]));
  const remap = (x) => { x.id = newId(); (x.children || []).forEach(remap); };
  remap(d);
  d.name = ed.uniqueName(name);
  const o = deserializeObject(d, ed.assets);
  o.position.set(...pos); o.rotation.set(0, rotY * DEGR, 0); o.scale.setScalar(scale);
  ed.add(o, parent);
  return o;
}
const procCache = {};
function procTex(app, n) { if (!procCache[n]) procCache[n] = proceduralDataURL(n); return app.editor.addTexture('proc:' + n, procCache[n]); }
const texName = (app, o) => { const m = o.userData.s3d.mat; const a = m && m.map && app.editor.assets.textures[m.map]; return a ? a.name : ''; };
const named = (app, re) => objs(app).filter(o => re.test(o.name || '') && (o.parent === app.editor.root || !re.test(o.parent.name || '')));
function floorPlane(app, minW) { return byType(app, 'plane').filter(o => P(o).w * sc(o).x >= minW).sort((a, b) => P(b).w * sc(b).x - P(a).w * sc(a).x)[0] || null; }
function bigFloor(app, w, d, mat, pos = [0, 0, 0]) {
  const ed = app.editor;
  let f = floorPlane(app, 1);
  if (!f) f = mk(app, 'plane', L('Boden', 'Floor'), { w, d }, mat, pos);
  Object.assign(f.userData.s3d.params, { w, d });
  Object.assign(f.userData.s3d.mat, mat);
  f.position.set(...pos); f.scale.set(1, 1, 1);
  ed.updateObj(f, { geometry: true });
  return f;
}
function keyAt(o, f, e = 'linear') { setKey(o.userData.s3d.keys, f, captureObject(o), e); }
function boxOf(o) { o.updateMatrixWorld(true); return new THREE.Box3().setFromObject(o); }

/* ================= tutorial 4: police chase on an oval track ================= */
const ROAD = { ox: 44, oz: 28, ix: 36, iz: 20 }, LANE = { rx: 42, rz: 26 };
const inEll = (p, rx, rz) => (p.x / rx) ** 2 + (p.z / rz) ** 2 < 1;
function chaseGround(app) { const f = floorPlane(app, 100); return f && /proc:grass/.test(texName(app, f)) ? f : f && f.userData.s3d.mat.color && new THREE.Color(f.userData.s3d.mat.color).getHSL({}).h > 0.17 && new THREE.Color(f.userData.s3d.mat.color).getHSL({}).h < 0.45 ? f : null; }
function road(app) { return byType(app, 'mesh').find(o => { const b = boxOf(o), s = b.getSize(new THREE.Vector3()); return s.x >= 70 && s.z >= 40 && s.y < 1.5; }) || null; }
function houses(app) { return named(app, /geb[äa]ude|building/i).filter(o => sc(o).x >= 2.5 && inEll(wp(o), ROAD.ix, ROAD.iz)); }
function trees(app) { return named(app, /b[äa]ume|trees/i).filter(o => sc(o).x >= 2.5 && !inEll(wp(o), ROAD.ox, ROAD.oz)); }
function carObj(app) { return named(app, /limousine|sedan|fluchtauto|getaway/i).find(o => o.userData.s3d.motion && !o.userData.s3d.motion.follow && o.userData.s3d.keys.length >= 10) || null; }
function carAny(app) { return named(app, /limousine|sedan|fluchtauto|getaway/i)[0] || null; }
function policeObj(app) { return named(app, /polizei|police/i).find(o => !/licht|light|blaulicht|siren/i.test(o.name)) || null; }
function chasing(app) { const p = policeObj(app), c = carObj(app); return !!p && !!c && !!p.userData.s3d.motion && p.userData.s3d.motion.follow === c.userData.s3d.id && p.userData.s3d.keys.length >= 10; }
function sirenOn(app) {
  const p = policeObj(app); if (!p) return false;
  let ok = false;
  p.traverse(c => { if (c !== p && c.userData.s3d && c.userData.s3d.keys.length >= 4 && ((c.userData.s3d.mat && c.userData.s3d.mat.glow >= 0.5) || LIGHT_TYPES.has(c.userData.s3d.type))) ok = true; });
  return ok;
}

function chaseGroundNow(app) {
  const ed = app.editor;
  bigFloor(app, 170, 120, { color: '#ffffff', rough: 0.95, map: procTex(app, 'grass'), repeat: [24, 17] });
  Object.assign(ed.world.bg, { mode: 'sky' }); Object.assign(ed.world.sky, { elev: 38, azim: 210, clouds: 0.35, linkSun: true });
  ed.applyWorld(); ed.emit('world');
}
function buildRoad(app) {
  const ed = app.editor;
  if (!chaseGround(app)) chaseGroundNow(app);
  if (road(app)) return road(app);
  const asphalt = { color: '#ffffff', rough: 0.85, map: procTex(app, 'asphalt'), repeat: [40, 25] };
  const outer = mk(app, 'cylinder', L('Straße', 'Road'), { rt: 1, rb: 1, h: 0.1, seg: 128 }, asphalt, [0, 0.05, 0]);
  outer.scale.set(ROAD.ox, 1, ROAD.oz);
  const inner = mk(app, 'cylinder', L('Innenfläche', 'Inner area'), { rt: 1, rb: 1, h: 0.4, seg: 128 }, { color: '#888888' }, [0, 0.05, 0]);
  inner.scale.set(ROAD.ix, 1, ROAD.iz);
  ed.updateObj(outer); ed.updateObj(inner);
  ed.select([inner, outer]);           // the last one selected stays: road minus inner area
  app.boolean('subtract');
  // bonus: a white center line (a thin ring, no boolean needed)
  const line = mk(app, 'disc', L('Mittellinie', 'Center line'), { ri: 0.9925, ro: 1.0075, seg: 160 }, { color: '#f4f4f0', rough: 0.6, emissive: '#ffffff', glow: 0.15 }, [0, 0.105, 0]);
  line.scale.set(40, 1, 24); line.userData.s3d.cast = false; ed.updateObj(line);
  return road(app);
}
async function buildHouses(app) {
  if (houses(app).length >= 4) return;
  const kinds = 'ABCDEFGHADEB', spots = [];
  for (const z of [9, -9]) for (const x of [-18, -9, 0, 9, 18]) spots.push([x, z, z > 0 ? 0 : 180]);
  spots.push([29, 0, 90], [-29, 0, -90]);           // one at each end, facing the curve
  for (let i = 0; i < spots.length; i++) {
    const [x, z, r] = spots[i], k = kinds[i];
    await libObj(app, 'city/building_' + k + '.gltf', L('Gebäude ', 'Building ') + k, [x, 0, z], 4.5, r);
  }
}
async function buildTrees(app) {
  if (trees(app).length >= 6) return;
  const ring = (rx, rz, step, kind, s0) => {
    const pts = [], N = 720; let acc = 0, prev = null;
    for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, p = { x: Math.sin(a) * rx, z: Math.cos(a) * rz }; if (prev) acc += Math.hypot(p.x - prev.x, p.z - prev.z); if (!pts.length || acc >= step) { pts.push(p); acc = 0; } prev = p; }
    return pts.map((p, j) => [p, kind, s0, (j * 73) % 360]);
  };
  const list = ring(52, 36, 11, 'grass-trees', 6).concat(ring(66, 48, 17, 'grass-trees-tall', 7));
  for (const [p, kind, s, r] of list) if (Math.abs(p.x) < 82 && Math.abs(p.z) < 57) await libObj(app, 'kcity/' + kind + '.glb', L('Gras Bäume', 'Grass trees'), [p.x, 0, p.z], s, r);
}
async function buildCar(app) {
  const ed = app.editor;
  if (carObj(app)) return carObj(app);
  if (!road(app)) buildRoad(app);
  const car = carAny(app) || await libObj(app, 'city/car_sedan.gltf', L('Auto Limousine', 'Car sedan'), [0, 0.1, LANE.rz], 4.5);
  car.scale.setScalar(4.5); car.position.y = 0.1;
  applyMotion(ed, car, { shape: 'oval', cx: 0, cz: 0, rx: LANE.rx, rz: LANE.rz, speed: 75, dir: 1, phase: 0, start: 0, end: ed.anim.end, cy: 0.1 });
  return car;
}
async function buildPolice(app) {
  const ed = app.editor;
  const car = await buildCar(app);
  const pol = policeObj(app) || await libObj(app, 'city/car_police.gltf', L('Auto Polizei', 'Car police'), [0, 0.1, LANE.rz], 4.5);
  pol.scale.setScalar(4.5);
  if (!chasing(app)) applyMotion(ed, pol, { follow: { id: car.userData.s3d.id, gapStart: 2.5, gapEnd: 0.7 }, start: 0, end: car.userData.s3d.motion.end, cy: 0.1 });
  return pol;
}
async function buildSiren(app) {
  const ed = app.editor;
  const pol = await buildPolice(app);
  if (sirenOn(app)) return;
  // the light bar sits on the roof – positions in the car's own (unscaled) units
  const blue = mk(app, 'sphere', L('Blaulicht', 'Blue light'), { r: 0.032, seg: 20, rings: 14 }, { color: '#2f6bff', emissive: '#2f6bff', glow: 4 }, [0, 0, 0]);
  const red = mk(app, 'sphere', L('Rotlicht', 'Red light'), { r: 0.032, seg: 20, rings: 14 }, { color: '#ff2b3a', emissive: '#ff2b3a', glow: 4 }, [0, 0, 0]);
  const lamp = ed.create('point', { name: L('Blaulicht-Schein', 'Siren glow'), light: { color: '#3d6dff', intensity: 0, range: 30, shadow: false, soft: 1 } });
  ed.add(lamp);
  for (const [o, x] of [[blue, 0.07], [red, -0.07], [lamp, 0]]) { ed.setParent(o, pol); o.position.set(x, 0.43, -0.02); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.userData.s3d.cast = false; ed.updateObj(o); }
  const end = ed.anim.end;
  for (let f = 0; f <= end; f += 5) {
    const on = (f / 5) % 2 === 0;
    blue.visible = on; red.visible = !on; lamp.userData.s3d.light.intensity = on ? 900 : 0; ed.updateObj(lamp);
    for (const o of [blue, red, lamp]) keyAt(o, f, 'step');
  }
  ed.setFrame(ed.anim.frame, { force: true });
}
async function chaseCam(app) {
  const ed = app.editor;
  const car = await buildCar(app);
  const pol = await buildPolice(app);
  let cam = ed.activeCamera();
  if (!cam) { cam = ed.create('camera', { name: L('Kamera', 'Camera') }); ed.add(cam); }
  cam.userData.s3d.keys = [];
  cam.position.y = 4;
  Object.assign(cam.userData.s3d.cam, { fov: 40, far: 3000 }); ed.updateObj(cam);
  cam.userData.s3d.look = pol.userData.s3d.id;
  applyMotion(ed, cam, { follow: { id: car.userData.s3d.id, gapStart: 3.25, gapEnd: 1.45 }, start: 0, end: car.userData.s3d.motion.end, cy: 4, face: false });
  ed.render.camera = cam.userData.s3d.id;
  ed.setFrame(0, { force: true });
}
function chaseCamOk(app) { const c = app.editor.activeCamera(), car = carObj(app), pol = policeObj(app); return !!c && !!car && !!pol && [car, pol].some(o => c.userData.s3d.look === o.userData.s3d.id) && !!c.userData.s3d.motion && c.userData.s3d.keys.length >= 10; }

function chaseSteps() {
  const de = getLang() === 'de';
  return [
    { id: 'intro', icon: 'car',
      title: de ? 'Verfolgungsjagd im Oval' : 'Police chase on the oval',
      text: de ? 'Du baust eine <b>ovale Rennstrecke</b> mitten in der Stadt: innen <b>Häuser</b>, außen <b>Wiese mit Bäumen</b>. Ein Auto rast über die Straße – und ein <b>Polizeiauto mit Blaulicht</b> holt Runde um Runde auf. Die Kamera fährt hinterher.<br>Neu dabei: die <b>Bewegungsbahn</b> – damit fahren Objekte ganz ohne Keyframe-Gefummel. Die Szene ist <b>20 Sekunden</b> lang.'
        : 'You build an <b>oval race track</b> in the middle of town: <b>houses</b> inside, <b>meadow with trees</b> outside. A car races along the road – and a <b>police car with flashing lights</b> catches up lap after lap. The camera drives behind.<br>New: the <b>motion path</b> – objects drive without fiddling with keyframes. The scene is <b>20 seconds</b> long.',
      startLabel: de ? 'Los geht’s – neue Szene' : 'Let’s go – new scene',
      start: async (app) => { if (!(await app.tutorialScene())) return; app.editor.anim.end = app.editor.anim.fps * 20; app.timeline.fit(); } },
    { id: 'ground', icon: 'plane', target: '#inspectorPanel',
      title: de ? '1. Eine große Wiese' : '1. A big meadow',
      text: de ? 'Wähle den <b>Boden</b> und mach ihn riesig: <b>Breite 170</b>, <b>Tiefe 120</b> (Meter). Im <b>Material</b> die Textur <b>Gras</b> nehmen und <b>Wiederholen</b> auf etwa <b>24 × 17</b> stellen. Unter <b>Welt</b> kannst du noch <b>Himmel</b> wählen.'
        : 'Select the <b>Floor</b> and make it huge: <b>width 170</b>, <b>depth 120</b> (metres). In the <b>Material</b> choose the <b>Grass</b> texture and set <b>Repeat</b> to about <b>24 × 17</b>. Under <b>World</b> you can also pick <b>Sky</b>.',
      check: (app) => !!chaseGround(app), show: (app) => chaseGroundNow(app) },
    { id: 'road', icon: 'subtract', target: '[data-add="cylinder"]',
      title: de ? '2. Die ovale Straße' : '2. The oval road',
      text: de ? 'Die Straße entsteht aus zwei Zylindern:<ul><li><b>Zylinder 1</b>: Radius 1, Höhe 0,1, Y 0,05, <b>Skalierung X 44 · Z 28</b> – das ist der Außenrand.</li><li><b>Zylinder 2</b>: Radius 1, Höhe 0,4, <b>Skalierung X 36 · Z 20</b> – die Innenfläche.</li></ul>Klicke zuerst Zylinder 2 an, dann mit <kbd>Strg</kbd> Zylinder 1 und wähle <b>Kombinieren → Abziehen</b>. Übrig bleibt ein 8 m breiter Ring. Gib ihm die Textur <b>Asphalt</b>.'
        : 'The road is made from two cylinders:<ul><li><b>Cylinder 1</b>: radius 1, height 0.1, Y 0.05, <b>scale X 44 · Z 28</b> – the outer edge.</li><li><b>Cylinder 2</b>: radius 1, height 0.4, <b>scale X 36 · Z 20</b> – the inner area.</li></ul>Click cylinder 2 first, then cylinder 1 with <kbd>Ctrl</kbd>, and choose <b>Combine → Subtract</b>. What’s left is an 8 m wide ring. Give it the <b>Asphalt</b> texture.',
      check: (app) => !!road(app), show: (app) => { buildRoad(app); app.viewport.frameObjects && app.viewport.frameObjects([road(app)]); } },
    { id: 'houses', icon: 'layers', target: '[data-add="layers"]',
      title: de ? '3. Häuser in die Mitte' : '3. Houses in the middle',
      text: de ? 'Öffne die <b>Bibliothek</b> → <b>City Builder Bits</b> und hol dir <b>Gebäude A</b>, <b>B</b>, <b>C</b> … Die Modelle sind klein wie Spielzeug: Stelle die <b>Skalierung auf 4,5</b>. Verteile mindestens <b>4 Häuser</b> in der Innenfläche, z. B. zwei Reihen auf <b>X −18, −9, 0, 9, 18</b> und <b>Z ±9</b> – dazwischen bleibt eine Gasse. Die hintere Reihe drehst du um 180°, damit alle Häuser zur Straße schauen. Zwei weitere passen an die Enden (X ±29, um 90° gedreht).'
        : 'Open the <b>Library</b> → <b>City Builder Bits</b> and get <b>Building A</b>, <b>B</b>, <b>C</b> … The models are small like toys: set the <b>scale to 4.5</b>. Place at least <b>4 houses</b> in the inner area, e.g. two rows at <b>X −18, −9, 0, 9, 18</b> and <b>Z ±9</b> – leaving a lane in between. Turn the back row by 180° so all houses face the road. Two more fit at the ends (X ±29, turned by 90°).',
      check: (app) => houses(app).length >= 4, show: (app) => buildHouses(app) },
    { id: 'trees', icon: 'layers', target: '[data-add="layers"]',
      title: de ? '4. Bäume rund herum' : '4. Trees all around',
      text: de ? 'In der Bibliothek unter <b>City Kit</b> gibt es <b>Gras Bäume</b>. Skalierung <b>6</b> – und dann mindestens <b>6 Stück</b> außen um die Straße herum verteilen (mit <kbd>Strg</kbd>+<kbd>D</kbd> geht das schnell). Ein bisschen drehen, dann sieht es natürlicher aus.'
        : 'In the library under <b>City Kit</b> you find <b>Grass trees</b>. Scale <b>6</b> – then put at least <b>6 of them</b> outside around the road (quick with <kbd>Ctrl</kbd>+<kbd>D</kbd>). Turn them a little so it looks more natural.',
      check: (app) => trees(app).length >= 6, show: (app) => buildTrees(app) },
    { id: 'car', icon: 'car', target: '[data-tl="motion"]',
      title: de ? '5. Das Fluchtauto fährt' : '5. The getaway car drives',
      text: de ? 'Hol dir aus der Bibliothek <b>Auto Limousine</b> (Skalierung 4,5, Y 0,1). Lass es ausgewählt und klicke unten auf <b>Bewegungsbahn…</b>:<ul><li>Bahn <b>Oval</b>, Mitte <b>0 / 0</b></li><li>Halbachsen <b>X 42 · Z 26</b> – das ist die äußere Fahrspur</li><li>Tempo <b>75 km/h</b>, Dauer <b>20 s</b></li></ul>Dann <b>„Losfahren“</b> und mit <kbd>Leertaste</kbd> abspielen. Das Auto dreht sich in den Kurven von selbst!'
        : 'Get <b>Car sedan</b> from the library (scale 4.5, Y 0.1). Keep it selected and click <b>Motion path…</b> at the bottom:<ul><li>Path <b>Oval</b>, center <b>0 / 0</b></li><li>Half axes <b>X 42 · Z 26</b> – that’s the outer lane</li><li>Speed <b>75 km/h</b>, duration <b>20 s</b></li></ul>Then <b>“Drive”</b> and press <kbd>Space</kbd>. The car turns into the curves by itself!',
      check: (app) => !!carObj(app), show: async (app) => { await buildCar(app); app.timeline.fit(); } },
    { id: 'police', icon: 'car', target: '[data-tl="motion"]',
      title: de ? '6. Die Polizei nimmt die Verfolgung auf' : '6. The police give chase',
      text: de ? 'Jetzt <b>Auto Polizei</b> aus der Bibliothek (Skalierung 4,5, Y 0,1). Wieder <b>Bewegungsbahn…</b>, diesmal die Karte <b>Verfolgen</b>: verfolgt wird die <b>Limousine</b>, <b>Abstand am Anfang 2,5 s</b>, <b>am Ende 0,7 s</b>. Weil der Abstand schrumpft, kommt die Polizei Runde für Runde näher.'
        : 'Now <b>Car police</b> from the library (scale 4.5, Y 0.1). Again <b>Motion path…</b>, this time the <b>Chase</b> card: it chases the <b>sedan</b>, <b>gap at the start 2.5 s</b>, <b>at the end 0.7 s</b>. Because the gap shrinks, the police come closer lap after lap.',
      check: (app) => chasing(app), show: (app) => buildPolice(app) },
    { id: 'siren', icon: 'bulb', target: '#timelinePanel',
      title: de ? '7. Blaulicht!' : '7. Flashing lights!',
      text: de ? 'Zwei kleine <b>Kugeln</b> (Radius 0,032) auf dem Dach – eine <b>blau</b>, eine <b>rot</b>, mit <b>Leuchten</b> ganz hoch. Ziehe sie in der <b>Szene</b> auf das Polizeiauto, dann fahren sie mit. Das Blinken sind <b>Keyframes</b>: Bild 0 blau sichtbar + Key, Bild 5 blau unsichtbar + Key, Bild 10 wieder sichtbar … Weil das bei 20 Sekunden viele Keys sind, darfst du hier ruhig <b>„Zeig’s mir“</b> nehmen – dann blinkt es die ganze Zeit, mit einem blauen Lichtschein dazu.'
        : 'Two small <b>spheres</b> (radius 0.032) on the roof – one <b>blue</b>, one <b>red</b>, with <b>Glow</b> all the way up. Drag them onto the police car in the <b>Scene</b> tree, then they ride along. The flashing is <b>keyframes</b>: frame 0 blue visible + key, frame 5 blue hidden + key, frame 10 visible again … Since that’s a lot of keys for 20 seconds, feel free to use <b>“Show me”</b> here – then it flashes the whole time, with a blue light glow.',
      check: (app) => sirenOn(app), show: (app) => buildSiren(app) },
    { id: 'camera', icon: 'camera', target: '[data-tl="motion"]',
      title: de ? '8. Die Kamera fährt hinterher' : '8. The camera follows',
      text: de ? 'Wähle die <b>Kamera</b>, stelle <b>Y auf 4</b> und im Inspektor unter <b>Ausrichten auf</b> als <b>Ziel</b> das <b>Polizeiauto</b> – so schaut sie immer auf die Verfolger. Dann <b>Bewegungsbahn…</b> → <b>Verfolgen</b>: Limousine, Abstand <b>3,25 s</b> am Anfang und <b>1,45 s</b> am Ende – das ist immer ¾ Sekunde hinter der Polizei. „In Fahrtrichtung“ kannst du ausschalten. Mit <kbd>0</kbd> schaust du durch die Kamera.'
        : 'Select the <b>Camera</b>, set <b>Y to 4</b> and in the inspector under <b>Look at</b> pick the <b>police car</b> as <b>Target</b> – so it always looks at the chasers. Then <b>Motion path…</b> → <b>Chase</b>: sedan, gap <b>3.25 s</b> at the start and <b>1.45 s</b> at the end – that’s always ¾ of a second behind the police. You can turn off “Face forward”. Press <kbd>0</kbd> to look through the camera.',
      check: (app) => chaseCamOk(app), show: async (app) => { await chaseCam(app); app.viewport.setView('camera'); app.timeline.play(); } },
    { id: 'done', icon: 'heart',
      title: de ? 'Tatütata! 🚓' : 'Nee-naw! 🚓',
      text: de ? 'Deine Verfolgungsjagd ist fertig. Ideen:<ul><li><b>Rendern → Film (MP4)</b> – am besten in <b>21:9</b>, das sieht nach Kino aus.</li><li>Mit der <b>Bewegungsbahn</b> weitere Autos in die Gegenrichtung schicken (Richtung „im Uhrzeigersinn“, Halbachsen 38 / 22).</li><li>Unter <b>Welt</b> die Sonne tief stellen – Verfolgungsjagd im Abendrot!</li></ul>'
        : 'Your police chase is done. Ideas:<ul><li><b>Render → Film (MP4)</b> – best in <b>21:9</b>, that looks like cinema.</li><li>Send more cars the other way with the <b>motion path</b> (direction “clockwise”, half axes 38 / 22).</li><li>Put the sun low under <b>World</b> – a chase at sunset!</li></ul>' }
  ];
}

/* ================= tutorial 5: a moon base (a still picture, no animation) ================= */
const MOON_GREY = { color: '#ffffff', rough: 0.97 };
function moonGround(app) { const f = floorPlane(app, 100); return f && /proc:moon/.test(texName(app, f)) ? f : null; }
function craters(app) { return byType(app, 'torus').filter(o => { const s = sc(o); return P(o).r * s.x >= 2 && s.y < s.x * 0.6; }); }
function boulders(app) { return byType(app, 'rock').filter(o => P(o).r * sc(o).x >= 0.3); }
function baseParts(app) { return named(app, /basismodul|basemodule|landeplatz|landingpad|lander|solar|bohr|drill/i).filter(o => sc(o).x >= 2); }
function rovers(app) { return named(app, /raumtransporter|spacetruck|mondauto|moon ?car|rover/i).filter(o => sc(o).x >= 2); }
function starSphere(app) { return byType(app, 'sphere').find(o => P(o).r * sc(o).x >= 100 && /proc:stars/.test(texName(app, o))) || null; }
function earthObj(app) { return byType(app, 'sphere').find(o => /proc:earth/.test(texName(app, o))) || null; }
function darkSky(app) { const w = app.editor.world; return (w.bg.mode === 'color' && new THREE.Color(w.bg.color).getHSL({}).l < 0.08) || (w.bg.mode === 'gradient' && new THREE.Color(w.bg.top).getHSL({}).l < 0.08); }
function lowSun(app) {
  const sun = app.editor.sunLights()[0]; if (!sun) return false;
  sun.updateMatrixWorld(true);
  const d = new THREE.Vector3(0, 0, -1).transformDirection(sun.matrixWorld);   // light direction
  const elev = Math.asin(Math.max(-1, Math.min(1, -d.y))) / DEGR;
  return sun.userData.s3d.light.intensity >= 3 && elev > 3 && elev < 30;
}
function earthInView(app) {
  const cam = app.editor.activeCamera(), e = earthObj(app);
  if (!cam || !e) return false;
  cam.updateMatrixWorld(true);
  const c = cam.clone(); c.aspect = 16 / 9; c.updateProjectionMatrix(); c.updateMatrixWorld(true);
  const p = wp(e).project(c);
  return Math.abs(p.x) < 0.92 && Math.abs(p.y) < 0.9 && p.z < 1 && wp(cam).y < 15;
}

function moonGroundNow(app) {
  const ed = app.editor;
  bigFloor(app, 400, 400, Object.assign({ map: procTex(app, 'moon'), repeat: [40, 40] }, MOON_GREY));
  ed.select([floorPlane(app, 100)]);
}
function buildCraters(app) {
  if (!moonGround(app)) moonGroundNow(app);
  if (craters(app).length >= 2) return;
  const mat = Object.assign({ map: procTex(app, 'moon'), repeat: [6, 1] }, MOON_GREY);
  for (const [x, z, r] of [[-38, -30, 9], [46, -62, 15], [62, 18, 6], [-66, 34, 11], [14, -105, 20], [-20, 52, 5], [95, -20, 8]]) {
    const c = mk(app, 'torus', L('Krater', 'Crater'), { r, t: r * 0.22, arc: 360, seg: 64 }, mat, [x, 0, z]);
    c.scale.set(1, 0.22, 1); app.editor.updateObj(c);
  }
}
function buildBoulders(app) {
  if (boulders(app).length >= 5) return;
  const mat = { color: '#8f8b85', rough: 0.95 };
  const list = [[-14, 10, 1.4], [18, 14, 0.8], [-30, -4, 2.2], [30, -36, 1.1], [-8, 26, 0.6], [40, 6, 1.7], [-48, -18, 1.0], [8, 34, 1.3], [-24, 40, 2.6], [58, -8, 0.7], [-4, -40, 1.6], [26, 46, 0.9]];
  list.forEach(([x, z, r], i) => {
    const o = mk(app, 'rock', L('Felsbrocken', 'Boulder'), Object.assign({}, ROCK_PRESETS.boulder, { r, seed: 11 + i * 7 }), mat, [x, r * 0.35, z]);
    o.rotation.y = i * 1.3; app.editor.updateObj(o);
  });
}
async function buildMoonBase(app) {
  if (baseParts(app).length >= 3) return;
  const S = 4;
  await libObj(app, 'space/basemodule_A.gltf', L('Basismodul A', 'Basemodule A'), [-9, 0, -14], S);
  await libObj(app, 'space/basemodule_C.gltf', L('Basismodul C', 'Basemodule C'), [0, 0, -14], S);
  await libObj(app, 'space/basemodule_garage.gltf', L('Basismodul Garage', 'Basemodule garage'), [9.2, 0, -14], S);
  await libObj(app, 'space/basemodule_D.gltf', L('Basismodul D', 'Basemodule D'), [-9, 0, -23], S);
  await libObj(app, 'space/basemodule_E.gltf', L('Basismodul E', 'Basemodule E'), [0, 0, -23], S);
  for (let i = 0; i < 4; i++) await libObj(app, 'space/solarpanel.gltf', L('Solarmodul', 'Solar panel'), [-24 + (i % 2) * 4.5, 0, -24 + Math.floor(i / 2) * 3], S);
  await libObj(app, 'space/drill_structure.gltf', L('Bohrturm', 'Drill structure'), [21, 0, -26], S);
  await libObj(app, 'space/cargo_A_stacked.gltf', L('Fracht', 'Cargo'), [17, 0, -9], S, 20);
  const pad = await libObj(app, 'space/landingpad_large.gltf', L('Landeplatz groß', 'Landingpad large'), [-27, 0, 6], 5);
  await libObj(app, 'space/lander_A.gltf', L('Lander A', 'Lander A'), [-27, boxOf(pad).max.y, 6], S, 30);
}
async function buildRovers(app) {
  if (rovers(app).length >= 2) return;
  await libObj(app, 'space/spacetruck.gltf', L('Raumtransporter', 'Spacetruck'), [26, 0, 12], 5, -35);
  await libObj(app, 'space/spacetruck.gltf', L('Raumtransporter', 'Spacetruck'), [31, 0, 1], 5, 205);
  await libObj(app, 'space/spacetruck_large.gltf', L('Raumtransporter groß', 'Spacetruck large'), [31, 0, -13], 4, 250);
}
function buildMoonSky(app) {
  const ed = app.editor;
  Object.assign(ed.world.bg, { mode: 'color', color: '#000000' });
  ed.world.ambient.intensity = 0.02; ed.world.env.intensity = 0.06; ed.world.fog.mode = 'none';
  ed.applyWorld(); ed.emit('world');
  if (!starSphere(app)) {
    const s = mk(app, 'sphere', L('Sternenkugel', 'Star sphere'), { r: 600, seg: 96, rings: 48 }, { color: '#000000', rough: 1, map: procTex(app, 'stars'), emitMap: true, emissive: '#000000', glow: 1.1, double: true }, [0, 0, 0]);
    s.userData.s3d.cast = false; s.userData.s3d.recv = false; ed.updateObj(s);
  }
  if (!earthObj(app)) {
    const e = mk(app, 'sphere', L('Erde', 'Earth'), { r: 18, seg: 64, rings: 40 }, { color: '#ffffff', rough: 0.75, map: procTex(app, 'earth'), emissive: '#0a1a33', glow: 0.04 }, [-130, 62, -340]);
    e.rotation.set(0.2, 2.4, 0.4); e.userData.s3d.cast = false; ed.updateObj(e);
  }
}
function buildMoonSun(app) {
  const ed = app.editor;
  let sun = ed.sunLights()[0];
  if (!sun) { sun = ed.create('sun', { name: L('Sonne', 'Sun') }); ed.add(sun); }
  Object.assign(sun.userData.s3d.light, { intensity: 4.2, color: '#fffaf0', shadow: true, shadowSize: 70, soft: 0.2 });
  sun.position.set(150, 34, 60); sun.updateMatrixWorld(true); sun.lookAt(0, 0, -6);
  ed.updateObj(sun);
}
function moonCamera(app) {
  const ed = app.editor;
  buildMoonSky(app);
  let cam = ed.activeCamera();
  if (!cam) { cam = ed.create('camera', { name: L('Kamera', 'Camera') }); ed.add(cam); }
  cam.userData.s3d.keys = []; cam.userData.s3d.look = null; cam.userData.s3d.motion = null;
  Object.assign(cam.userData.s3d.cam, { fov: 40, far: 3000 });
  cam.position.set(40, 2.6, 46);
  cam.updateMatrixWorld(true);
  const yaw = 40 * DEGR, pitch = 4 * DEGR;
  cam.lookAt(cam.position.x - Math.sin(yaw) * Math.cos(pitch) * 100, cam.position.y + Math.sin(pitch) * 100, cam.position.z - Math.cos(yaw) * Math.cos(pitch) * 100);
  ed.updateObj(cam);
  ed.render.camera = cam.userData.s3d.id;
  app.tutEvents.add('camview');
}

function moonSteps() {
  const de = getLang() === 'de';
  return [
    { id: 'intro', icon: 'moon',
      title: de ? 'Die Mondbasis' : 'The moon base',
      text: de ? 'Diesmal wird es ganz still: eine <b>Mondbasis</b> mit Wohnmodulen, Landeplatz und <b>Mondautos</b>, ringsum Krater und Felsbrocken. Über dem Horizont hängt die <b>Erde</b> im schwarzen Sternenhimmel. Nichts bewegt sich – am Ende renderst du ein <b>Bild</b> wie ein Foto von einer Mondmission.'
        : 'This time it gets very quiet: a <b>moon base</b> with habitat modules, landing pad and <b>moon cars</b>, craters and boulders all around. Above the horizon hangs the <b>Earth</b> in the black starry sky. Nothing moves – in the end you render an <b>image</b> like a photo from a moon mission.',
      startLabel: de ? 'Los geht’s – neue Szene' : 'Let’s go – new scene',
      start: async (app) => app.tutorialScene() },
    { id: 'ground', icon: 'plane', target: '#inspectorPanel',
      title: de ? '1. Mondstaub' : '1. Moon dust',
      text: de ? 'Wähle den <b>Boden</b>: <b>Breite und Tiefe 400</b>. Im <b>Material</b> die Textur <b>Mondstaub</b>, <b>Wiederholen 40</b>, Farbe weiß, <b>Rauheit</b> ganz hoch – der Mond glänzt nicht.'
        : 'Select the <b>Floor</b>: <b>width and depth 400</b>. In the <b>Material</b> choose the <b>Moon dust</b> texture, <b>Repeat 40</b>, color white, <b>Roughness</b> all the way up – the moon doesn’t shine.',
      check: (app) => !!moonGround(app), show: (app) => moonGroundNow(app) },
    { id: 'craters', icon: 'torus', target: '[data-add="torus"]',
      title: de ? '2. Krater' : '2. Craters',
      text: de ? 'Ein Krater ist ein flach gedrückter <b>Ring</b>: Ring mit Radius <b>9</b>, Dicke <b>2</b>, dann <b>Skalierung Y 0,22</b> – so wird daraus ein flacher Wall. Gleiche Mondstaub-Textur. Mach mindestens <b>2 Krater</b> in verschiedenen Größen und verteile sie, gern auch weit weg.'
        : 'A crater is a squashed <b>Torus</b>: torus with radius <b>9</b>, thickness <b>2</b>, then <b>scale Y 0.22</b> – that turns it into a flat rim. Same moon dust texture. Make at least <b>2 craters</b> of different sizes and spread them out, far away is fine too.',
      check: (app) => craters(app).length >= 2, show: (app) => buildCraters(app) },
    { id: 'rocks', icon: 'rock', target: '[data-add="rock"]',
      title: de ? '3. Felsbrocken' : '3. Boulders',
      text: de ? 'Füge einen <b>Stein</b> hinzu und wähle die Vorlage <b>Felsbrocken</b>, Radius 0,6 bis 2,5. Mit <b>Würfeln</b> bekommt jeder eine neue Form. Mindestens <b>5 Stück</b>, grau und matt, halb im Staub versunken (Y etwas kleiner als der Radius).'
        : 'Add a <b>Rock</b> and choose the <b>Boulder</b> preset, radius 0.6 to 2.5. <b>Re-roll</b> gives each one a new shape. At least <b>5 of them</b>, grey and matt, half sunk into the dust (Y a bit less than the radius).',
      check: (app) => boulders(app).length >= 5, show: (app) => buildBoulders(app) },
    { id: 'base', icon: 'layers', target: '[data-add="layers"]',
      title: de ? '4. Die Basis' : '4. The base',
      text: de ? 'Öffne die <b>Bibliothek</b> → <b>Space Base Bits</b>. Hol dir <b>Basismodul A</b>, <b>C</b>, <b>Garage</b>, ein paar <b>Solarmodule</b>, einen <b>Landeplatz</b> mit <b>Lander</b>. Skalierung <b>4</b> – dann ist ein Modul etwa 9 m groß. Setze die Module dicht nebeneinander (9 m Abstand), dann sieht es aus wie ein zusammenhängender Bau. Mindestens <b>3 Teile</b>.'
        : 'Open the <b>Library</b> → <b>Space Base Bits</b>. Get <b>Basemodule A</b>, <b>C</b>, <b>Garage</b>, a few <b>Solar panels</b>, a <b>Landing pad</b> with a <b>Lander</b>. Scale <b>4</b> – then a module is about 9 m big. Place the modules close together (9 m apart) so it looks like one building. At least <b>3 parts</b>.',
      check: (app) => baseParts(app).length >= 3, show: (app) => buildMoonBase(app) },
    { id: 'rovers', icon: 'car', target: '[data-add="layers"]',
      title: de ? '5. Mondautos' : '5. Moon cars',
      text: de ? 'In derselben Bibliothek gibt es den <b>Raumtransporter</b> – unser Mondauto. Skalierung <b>5</b>, zwei Stück rechts neben der Garage parken, schräg gedreht. Sie fahren nicht – es ist ja Feierabend auf dem Mond.'
        : 'In the same library there’s the <b>Spacetruck</b> – our moon car. Scale <b>5</b>, park two of them to the right of the garage, turned at an angle. They don’t drive – it’s closing time on the moon.',
      check: (app) => rovers(app).length >= 2, show: (app) => buildRovers(app) },
    { id: 'sky', icon: 'globe', target: '#inspectorPanel',
      title: de ? '6. Schwarzer Himmel, Sterne und die Erde' : '6. Black sky, stars and the Earth',
      text: de ? 'Unter <b>Welt</b>: Hintergrund <b>Farbe Schwarz</b>, Grundlicht fast 0 – auf dem Mond gibt es keine Luft, die Licht streut.<ul><li><b>Sternenkugel</b>: Kugel mit Radius <b>600</b>, Textur <b>Sternenhimmel</b>, <b>„Textur leuchtet“</b> an, <b>Beidseitig</b> an, Farbe schwarz.</li><li><b>Erde</b>: Kugel mit Radius <b>18</b> auf <b>X −130 · Y 62 · Z −340</b>, Textur <b>Erde</b>.</li></ul>'
        : 'Under <b>World</b>: background <b>color black</b>, base light almost 0 – there’s no air on the moon that scatters light.<ul><li><b>Star sphere</b>: sphere with radius <b>600</b>, texture <b>Starry sky</b>, <b>“Texture glows”</b> on, <b>Double-sided</b> on, color black.</li><li><b>Earth</b>: sphere with radius <b>18</b> at <b>X −130 · Y 62 · Z −340</b>, texture <b>Earth</b>.</li></ul>',
      check: (app) => darkSky(app) && !!starSphere(app) && !!earthObj(app), show: (app) => buildMoonSky(app) },
    { id: 'sun', icon: 'sun', target: '[data-add="sun"]',
      title: de ? '7. Harte, tiefe Sonne' : '7. Hard, low sun',
      text: de ? 'Die Sonne steht <b>tief</b> und ist <b>grell</b>: wähle die <b>Sonne</b>, <b>Stärke 4</b>, fast weiß, <b>Weichheit</b> ganz klein – auf dem Mond sind Schatten pechschwarz und scharf. Setze sie auf etwa <b>X 150 · Y 34 · Z 60</b> und richte sie auf die Basis (flacher als 30°). Dann werfen die Module lange Schatten.'
        : 'The sun is <b>low</b> and <b>glaring</b>: select the <b>Sun</b>, <b>strength 4</b>, almost white, <b>Softness</b> very small – on the moon shadows are pitch black and sharp. Put it at about <b>X 150 · Y 34 · Z 60</b> and aim it at the base (flatter than 30°). Then the modules cast long shadows.',
      check: (app) => lowSun(app), show: (app) => buildMoonSun(app) },
    { id: 'camera', icon: 'camera', target: '[data-view="camera"]',
      title: de ? '8. Der Blick wie ein Astronaut' : '8. The view of an astronaut',
      text: de ? 'Stell dich mit der Ansicht wie ein Astronaut auf den Boden: etwa auf <b>X 40 · Y 2,6 · Z 46</b>, Blick zur Basis, ein wenig nach oben – die <b>Erde muss mit ins Bild</b>. Dann die <b>Kamera</b> wählen und <b>„Kamera = Ansicht“</b>. Bildwinkel etwa <b>40°</b>. Die Kamera bekommt <b>keine</b> Kamerafahrt – das wird ein Foto.'
        : 'Stand on the ground with the view like an astronaut: about <b>X 40 · Y 2.6 · Z 46</b>, looking at the base, a little upwards – the <b>Earth must be in the picture</b>. Then select the <b>Camera</b> and <b>“Camera = view”</b>. Field of view about <b>40°</b>. The camera gets <b>no</b> camera move – this is a photo.',
      check: (app) => earthInView(app), show: (app) => { moonCamera(app); app.viewport.setView('camera'); } },
    { id: 'render', icon: 'image', target: '#renderBtn',
      title: de ? '9. Das Foto' : '9. The photo',
      text: de ? '<b>Rendern → Bild rendern (PNG)</b>, gern in <b>4K</b> oder <b>21:9</b>. Mit dem <b>Pathtracer</b> werden die Schatten noch echter. Dann <b>„Rendern & speichern“</b>.'
        : '<b>Render → Render image (PNG)</b>, maybe in <b>4K</b> or <b>21:9</b>. With the <b>Path tracer</b> the shadows look even more real. Then <b>“Render & save”</b>.',
      check: (app) => app.tutEvents.has('image'), show: (app) => imageDialog(app) },
    { id: 'done', icon: 'heart',
      title: de ? 'Grüße vom Mond! 🌗' : 'Greetings from the moon! 🌗',
      text: de ? 'Deine Mondbasis ist fertig. Ideen:<ul><li>Stelle die Sonne noch tiefer: dann liegt die halbe Basis im Schatten.</li><li>Ein Astronaut? Der Mensch aus dem Tutorial „Laufender Mensch“ in Weiß, mit Glaskugel als Helm.</li><li>Und wenn du doch Bewegung willst: Gib einem Mondauto eine <b>Bewegungsbahn</b> „Hin und her“.</li></ul>'
        : 'Your moon base is done. Ideas:<ul><li>Put the sun even lower: then half of the base lies in shadow.</li><li>An astronaut? The person from the “Walking person” tutorial in white, with a glass sphere as a helmet.</li><li>And if you want movement after all: give a moon car a <b>motion path</b> “Back and forth”.</li></ul>' }
  ];
}

/* ================= tutorial 6: the launch of a Saturn V (modelled after Apollo 11, 16 July 1969) ================= */
// real sizes in metres: S-IC 42 m, S-II 25 m, S-IVB 18 m, spacecraft + escape tower ~ 25 m, diameter 10.1 m
const SV = { deck: 13.6, base: 20, ign: 125, lift: 300, end: 1499 };
const SV_WHITE = { color: '#f2f2ee', rough: 0.55 }, SV_BLACK = { color: '#141416', rough: 0.5 }, SV_SILVER = { color: '#c8ccd2', metal: 0.75, rough: 0.3 };
const SV_ENGINE = { color: '#3a3836', metal: 0.6, rough: 0.45 }, SV_RED = { color: '#b8321f', rough: 0.6 };
const cylR = (o) => Math.max(P(o).rt, P(o).rb) * sc(o).x, cylH = (o) => P(o).h * sc(o).y;
function platform(app) { return byType(app, 'box').find(o => { const p = P(o), s = sc(o); return p.w * s.x >= 30 && p.d * s.z >= 25 && p.h * s.y >= 3 && p.h * s.y <= 12 && wp(o).y > 3 && wp(o).y < 16; }) || null; }
function padOk(app) { return !!platform(app) && !!floorPlane(app, 500); }
function sic(app) { return byType(app, 'cylinder').find(o => cylR(o) >= 4.5 && cylR(o) <= 5.6 && cylH(o) >= 35 && cylH(o) <= 48) || null; }
function bells(app) { return objs(app).filter(o => (o.userData.s3d.type === 'cylinder' || o.userData.s3d.type === 'cone') && (o.userData.s3d.type === 'cone' ? P(o).r : P(o).rb) * sc(o).x >= 1.5 && (o.userData.s3d.type === 'cone' ? P(o).r : P(o).rb) * sc(o).x <= 2.4 && cylH(o) >= 3 && cylH(o) <= 9 && !(o.userData.s3d.mat.glow > 0.3)); }
function upperStages(app) { return byType(app, 'cylinder').filter(o => { const r = cylR(o), y = wp(o).y; return r >= 3 && r <= 5.6 && cylH(o) >= 8 && y > SV.base + 40 - 0.5 && y < SV.base + 95; }); }
function capsule(app) { return byType(app, 'cone').find(o => P(o).r * sc(o).x >= 1.2 && P(o).r * sc(o).x <= 2.5 && wp(o).y > 95) || null; }
function lesTower(app) { return byType(app, 'cylinder').find(o => cylR(o) <= 0.7 && wp(o).y > 100) || null; }
function rocketGroup(app) {
  const s = sic(app);
  let g = s && s.parent;
  while (g && isS3D(g)) { if (g.userData.s3d.type === 'group' && countMeshes(g) >= 8) { let top = g; while (top.parent && isS3D(top.parent) && top.parent.userData.s3d.type === 'group') top = top.parent; return top; } g = g.parent; }
  return null;
}
const inRocket = (app, o) => { const g = rocketGroup(app); return !!g && (o === g || app.editor.isAncestor(g, o)); };
function towerObj(app) {
  return objs(app).find(o => !inRocket(app, o) && ((o.userData.s3d.type === 'group' && countMeshes(o) >= 4) || o.userData.s3d.type === 'box') && (/turm|tower/i.test(o.name || '') || o.userData.s3d.type === 'box') && (() => { const b = boxOf(o); return b.max.y - b.min.y >= 80; })()) || null;
}
function skyOk(app) { const w = app.editor.world; return w.bg.mode === 'sky' && w.sky.elev >= 8 && w.sky.elev <= 55; }
function fireOk(app) { const g = rocketGroup(app); if (!g) return false; let ok = false; g.traverse(o => { if (o.userData.s3d && o.userData.s3d.mat && o.userData.s3d.mat.glow >= 1 && o.userData.s3d.keys.length >= 2) ok = true; }); return ok; }
function liftOk(app) { const g = rocketGroup(app); if (!g) return false; const k = g.userData.s3d.keys; return k.length >= 2 && Math.max(...k.map(x => x.p.pos[1])) - Math.min(...k.map(x => x.p.pos[1])) >= 500; }
function camsOk(app) { const ed = app.editor; const cuts = (ed.render.cuts || []).filter(k => ed.find(k.id)); return new Set(cuts.map(k => k.id)).size >= 3 && cuts.some(k => ed.find(k.id).userData.s3d.look); }

function at0(app) { if (app.editor.anim.frame !== 0) app.editor.setFrame(0, { force: true }); }
function buildPad(app) {
  const ed = app.editor;
  at0(app);
  bigFloor(app, 2600, 7000, { color: '#9c9a82', rough: 0.98, map: procTex(app, 'stone'), repeat: [120, 320] }, [-700, 0, 0]);
  if (!byType(app, 'plane').some(o => o.userData.s3d.mat.color === '#1c4a6e')) {
    const sea = mk(app, 'plane', L('Atlantik', 'Atlantic'), { w: 9000, d: 9000 }, { color: '#1c4a6e', rough: 0.12, metal: 0.2, clearcoat: 1 }, [5100, 0.05, 0]);
    sea.userData.s3d.cast = false; ed.updateObj(sea);
  }
  if (!platform(app)) {
    const grey = { color: '#7d7f84', rough: 0.8 };
    mk(app, 'box', L('Startplattform', 'Launch platform'), { w: 48, h: 7.6, d: 41, round: 0.2 }, grey, [0, SV.deck - 3.8, 0]);
    for (const [x, z] of [[-20, -16], [20, -16], [-20, 16], [20, 16], [0, -16], [0, 16]]) mk(app, 'box', L('Sockel', 'Pedestal'), { w: 3, h: 6, d: 3, round: 0.1 }, { color: '#a7a39a', rough: 0.9 }, [x, 3, z]);
  }
}
function buildSIC(app) {
  at0(app);
  if (!platform(app)) buildPad(app);
  if (sic(app)) return;
  const b = SV.base;
  mk(app, 'cylinder', 'S-IC', { rt: 5.05, rb: 5.05, h: 42, seg: 64 }, SV_WHITE, [0, b + 21, 0]);
  mk(app, 'cylinder', L('S-IC Ring oben', 'S-IC top ring'), { rt: 5.09, rb: 5.09, h: 2.4, seg: 64 }, SV_BLACK, [0, b + 40.6, 0]);
  mk(app, 'cylinder', L('S-IC Zwischentank', 'S-IC intertank'), { rt: 5.09, rb: 5.09, h: 3.2, seg: 64 }, SV_BLACK, [0, b + 27, 0]);
  // the black "roll pattern" at the bottom: four dark panels
  for (let i = 0; i < 4; i++) {
    const a = (i * 90 + 45) * DEGR;
    const pnl = mk(app, 'box', L('S-IC Streifen', 'S-IC stripe'), { w: 3.8, h: 12, d: 0.2, round: 0 }, SV_BLACK, [Math.sin(a) * 4.98, b + 7, Math.cos(a) * 4.98]);
    pnl.rotation.y = a; app.editor.updateObj(pnl);
  }
}
function buildEngines(app) {
  at0(app);
  if (!sic(app)) buildSIC(app);
  if (bells(app).length >= 5) return;
  const b = SV.base;
  const pos = [[0, 0]].concat([45, 135, 225, 315].map(d => [Math.sin(d * DEGR) * 3.3, Math.cos(d * DEGR) * 3.3]));
  for (const [x, z] of pos) mk(app, 'cylinder', L('F-1 Triebwerk', 'F-1 engine'), { rt: 0.62, rb: 1.85, h: 5.8, seg: 40 }, SV_ENGINE, [x, b - 2.9, z]);
  for (const d of [45, 135, 225, 315]) {
    const a = d * DEGR;
    mk(app, 'cylinder', L('Triebwerksverkleidung', 'Engine fairing'), { rt: 0.75, rb: 1.3, h: 9, seg: 32 }, SV_WHITE, [Math.sin(a) * 4.7, b + 4, Math.cos(a) * 4.7]);
    const fin = mk(app, 'box', L('Flosse', 'Fin'), { w: 0.3, h: 4.6, d: 2.4, round: 0.05 }, SV_WHITE, [Math.sin(a) * 6.1, b + 1.2, Math.cos(a) * 6.1]);
    fin.rotation.y = a; app.editor.updateObj(fin);
  }
}
function buildUpper(app) {
  at0(app);
  if (!sic(app)) buildSIC(app);
  if (upperStages(app).length >= 2) return;
  const b = SV.base + 42;
  mk(app, 'cylinder', 'S-II', { rt: 5.05, rb: 5.05, h: 24.9, seg: 64 }, SV_WHITE, [0, b + 12.45, 0]);
  mk(app, 'cylinder', L('S-II Ring', 'S-II ring'), { rt: 5.09, rb: 5.09, h: 1.2, seg: 64 }, SV_BLACK, [0, b + 0.6, 0]);
  mk(app, 'cylinder', L('Adapter', 'Adapter'), { rt: 3.3, rb: 5.05, h: 5.9, seg: 64 }, SV_WHITE, [0, b + 27.85, 0]);
  mk(app, 'cylinder', 'S-IVB', { rt: 3.3, rb: 3.3, h: 13, seg: 48 }, SV_WHITE, [0, b + 37.3, 0]);
  mk(app, 'cylinder', L('S-IVB Heck', 'S-IVB aft'), { rt: 3.32, rb: 3.32, h: 2.2, seg: 48 }, SV_BLACK, [0, b + 32, 0]);
}
function buildCSM(app) {
  at0(app);
  if (upperStages(app).length < 2) buildUpper(app);
  if (capsule(app) && lesTower(app)) return;
  const b = SV.base + 42 + 43.8;
  mk(app, 'cylinder', L('Instrumentenring', 'Instrument unit'), { rt: 3.3, rb: 3.3, h: 0.9, seg: 48 }, SV_SILVER, [0, b + 0.45, 0]);
  mk(app, 'cylinder', L('Mondfähren-Adapter', 'LM adapter'), { rt: 1.95, rb: 3.3, h: 8.5, seg: 48 }, SV_SILVER, [0, b + 5.15, 0]);
  mk(app, 'cylinder', L('Servicemodul', 'Service module'), { rt: 1.95, rb: 1.95, h: 4, seg: 48 }, SV_SILVER, [0, b + 11.4, 0]);
  mk(app, 'cone', L('Kommandokapsel', 'Command module'), { r: 1.95, h: 3.5, seg: 48 }, SV_WHITE, [0, b + 15.15, 0]);
  mk(app, 'cylinder', L('Rettungsturm', 'Escape tower'), { rt: 0.3, rb: 0.55, h: 6, seg: 12 }, SV_RED, [0, b + 19.9, 0]);
  mk(app, 'cylinder', L('Rettungsrakete', 'Escape motor'), { rt: 0.5, rb: 0.5, h: 4.5, seg: 24 }, SV_WHITE, [0, b + 25.15, 0]);
  mk(app, 'cone', L('Spitze', 'Nose'), { r: 0.5, h: 1.4, seg: 24 }, SV_WHITE, [0, b + 28.1, 0]);
}
function groupRocket(app) {
  at0(app);
  if (rocketGroup(app)) return rocketGroup(app);
  buildEngines(app); buildCSM(app);
  const ed = app.editor;
  const parts = objs(app).filter(o => o.parent === ed.root && MESH_TYPES.has(o.userData.s3d.type) && Math.hypot(wp(o).x, wp(o).z) < 8 && wp(o).y > SV.deck && o !== platform(app));
  const g = ed.group(parts, 'Saturn V');
  ed.select([g]);
  return g;
}
function buildTower(app) {
  const ed = app.editor;
  at0(app);
  if (towerObj(app)) return towerObj(app);
  if (!platform(app)) buildPad(app);
  const x0 = -15, top = SV.deck + 116, red = SV_RED, parts = [];
  const B = (name, p, pos, ry = 0, rz = 0) => { const o = mk(app, 'box', name, p, red, pos); o.rotation.set(0, ry, rz); ed.updateObj(o); parts.push(o); return o; };
  for (const [dx, dz] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) B(L('Stütze', 'Column'), { w: 0.9, h: 116, d: 0.9 }, [x0 + dx, SV.deck + 58, dz]);
  for (let y = SV.deck + 4; y <= top; y += 7.25) {
    B(L('Träger', 'Beam'), { w: 12.9, h: 0.5, d: 0.5 }, [x0, y, -6]); B(L('Träger', 'Beam'), { w: 12.9, h: 0.5, d: 0.5 }, [x0, y, 6]);
    B(L('Träger', 'Beam'), { w: 0.5, h: 0.5, d: 12.9 }, [x0 - 6, y, 0]); B(L('Träger', 'Beam'), { w: 0.5, h: 0.5, d: 12.9 }, [x0 + 6, y, 0]);
    if (y + 7.25 <= top) for (const z of [-6, 6]) B(L('Strebe', 'Brace'), { w: 13.9, h: 0.35, d: 0.35 }, [x0, y + 3.6, z], 0, (z > 0 ? 1 : -1) * Math.atan2(7.25, 12));
  }
  B(L('Kran', 'Crane'), { w: 22, h: 1.4, d: 1.4 }, [x0 + 4, top + 2, 0]);
  B(L('Kranmast', 'Crane mast'), { w: 1.6, h: 5, d: 1.6 }, [x0, top + 2.5, 0]);
  const tower = ed.group(parts, L('Startturm', 'Launch tower'));
  // swing arms to the rocket – each arm hangs on a pivot at the tower, so it can swing away at liftoff
  for (const [y, len] of [[SV.base + 27, 4.6], [SV.base + 54, 4.6], [SV.base + 79, 6.4], [SV.base + 89, 6.4], [SV.base + 96.5, 7.6]]) {
    const piv = ed.create('group', { name: L('Schwenkarm', 'Swing arm') });
    ed.add(piv); piv.position.set(x0 + 6, y, 0);
    const arm = mk(app, 'box', L('Schwenkarm', 'Swing arm'), { w: len, h: 1.6, d: 1.8, round: 0.1 }, red, [0, 0, 0]);
    ed.setParent(arm, piv); arm.position.set(len / 2, 0, 0); ed.updateObj(arm);
    ed.setParent(piv, tower);
  }
  if (liftOk(app)) { swingArms(app); ed.setFrame(0, { force: true }); }
  return tower;
}
function buildSky(app) {
  const ed = app.editor, w = ed.world;
  Object.assign(w.bg, { mode: 'sky' }); Object.assign(w.sky, { elev: 32, azim: 72, turbidity: 3.2, clouds: 0.3, linkSun: true });
  w.fog.mode = 'exp'; w.fog.color = '#bcd0e6'; w.fog.density = 0.00011; w.exposure = 1;
  ed.applyWorld(); ed.emit('world');
  const sun = ed.sunLights()[0];
  if (sun) { Object.assign(sun.userData.s3d.light, { intensity: 3.2, shadowSize: 95, soft: 0.6 }); sun.position.set(140, 110, 50); ed.updateObj(sun); }
}
/** height and tilt of the rocket t seconds after liftoff (simple physics: rising thrust, pitch program from second 12 to the east) */
function flight(t) {
  let y = 0, x = 0, v = 0;
  const dt = 0.02;
  for (let s = 0; s < t; s += dt) {
    const a = 1.35 + 0.11 * s + 0.0016 * s * s, th = tilt(s) * DEGR;
    v += a * dt; x += Math.sin(th) * v * dt; y += Math.cos(th) * v * dt;
  }
  return { x, y, th: tilt(t) };
}
function tilt(s) { return s < 12 ? 0 : Math.min(32, 0.75 * (s - 12) + 0.008 * (s - 12) ** 2); }
function buildFire(app) {
  const ed = app.editor;
  at0(app);
  const g = groupRocket(app);
  if (fireOk(app)) return;
  const fps = ed.anim.fps, b = SV.base, flames = [];
  const FL = { color: '#ffc061', emissive: '#ff7a10', glow: 2.6, opacity: 0.9, rough: 1 };
  const pos = [[0, 0]].concat([45, 135, 225, 315].map(d => [Math.sin(d * DEGR) * 3.3, Math.cos(d * DEGR) * 3.3]));
  for (const [x, z] of pos) { const f = mk(app, 'cone', L('Flamme', 'Flame'), { r: 1.55, h: 11, seg: 24 }, FL, [x, b - 5.8 - 5.5, z]); f.rotation.x = Math.PI; f.userData.s3d.cast = false; ed.updateObj(f); flames.push(f); }
  const plume = mk(app, 'cone', L('Feuerstrahl', 'Exhaust plume'), { r: 5.2, h: 42, seg: 32 }, { color: '#ffb347', emissive: '#ff6a00', glow: 2.2, opacity: 0.9, rough: 1 }, [0, b - 5.8 - 21, 0]);
  plume.rotation.x = Math.PI; plume.userData.s3d.cast = false; ed.updateObj(plume);
  const glowL = ed.create('point', { name: L('Feuerschein', 'Fire glow'), light: { color: '#ffa040', intensity: 0, range: 0, shadow: false, soft: 1 } });
  ed.add(glowL); glowL.position.set(0, b - 9, 0);
  for (const o of [...flames, plume, glowL]) ed.setParent(o, g);
  // keys: hidden until ignition, then flickering; the big plume grows after liftoff
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const o of [...flames, plume]) { const hh = o === plume ? 21 : 5.5; o.visible = false; o.scale.set(1, 0.2, 1); o.position.y = b - 5.8 - hh * 0.2; keyAt(o, 0, 'step'); keyAt(o, SV.ign - 1, 'step'); }
  glowL.userData.s3d.light.intensity = 0; ed.updateObj(glowL); keyAt(glowL, 0, 'step'); keyAt(glowL, SV.ign - 1, 'linear');
  for (let f = SV.ign; f <= SV.end; f += 3) {
    const ramp = Math.min(1, (f - SV.ign) / 50);
    for (const o of flames) { o.visible = true; const k = (0.35 + 0.65 * ramp) * (0.88 + rnd() * 0.24); o.scale.set(0.9 + rnd() * 0.15, k, 0.9 + rnd() * 0.15); o.position.y = b - 5.8 - 5.5 * k; keyAt(o, f); }
    const fl = f >= SV.lift ? Math.min(1, (f - SV.lift) / 75) : 0, t = Math.max(0, (f - SV.lift) / fps);
    plume.visible = f >= SV.lift - 30;
    const len = (0.35 + 0.65 * fl) * (1 + Math.min(2.2, t / 16)) * (0.9 + rnd() * 0.2), wid = 1 + Math.min(1.6, t / 20);
    plume.scale.set(wid, len, wid); plume.position.y = b - 5.8 - 21 * len; keyAt(plume, f);
    glowL.userData.s3d.light.intensity = Math.round(9000 * ramp * (0.8 + rnd() * 0.4)); ed.updateObj(glowL); keyAt(glowL, f);
  }
  // fire splashing back around the engines at ignition (the flame hole is below the deck)
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2, fb = mk(app, 'sphere', L('Feuerball', 'Fireball'), { r: 1, seg: 24, rings: 16 }, { color: '#ff9a3c', emissive: '#ff5a00', glow: 1.5, opacity: 0.88, rough: 1 }, [Math.sin(a) * 6.5, SV.deck + 0.8, Math.cos(a) * 6.5]);
    fb.userData.s3d.cast = false;
    fb.visible = false; fb.scale.setScalar(0.3); keyAt(fb, 0, 'step'); keyAt(fb, SV.ign + 4 + i * 2, 'step');
    for (let f = SV.ign + 5 + i * 2; f <= SV.lift + 80; f += 4) { fb.visible = true; const g0 = Math.min(1, (f - SV.ign) / 40); fb.scale.set((2.5 + 3 * g0) * (0.85 + rnd() * 0.3), (1.6 + 2 * g0) * (0.85 + rnd() * 0.3), (2.5 + 3 * g0) * (0.85 + rnd() * 0.3)); keyAt(fb, f); }
    fb.scale.setScalar(0.2); keyAt(fb, SV.lift + 115); fb.visible = false; keyAt(fb, SV.lift + 116, 'step');
  }
  // exhaust clouds rolling out of the flame trench to the north and south
  const SM = { color: '#e4e1da', rough: 1, opacity: 0.92 };
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 1 : -1, k = Math.floor(i / 2), d0 = SV.ign + 8 + k * 6;
    const s = mk(app, 'sphere', L('Rauch', 'Smoke'), { r: 1, seg: 20, rings: 14 }, SM, [(rnd() - 0.5) * 8, 4, side * 18]);
    s.userData.s3d.cast = false;
    s.visible = false; s.scale.setScalar(0.5); keyAt(s, 0, 'step'); keyAt(s, d0 - 1, 'step');
    s.visible = true; s.scale.setScalar(2); keyAt(s, d0, 'out');
    s.position.set((rnd() - 0.5) * 40, 6 + rnd() * 14, side * (34 + k * 9 + rnd() * 12)); s.scale.setScalar(11 + rnd() * 9); keyAt(s, d0 + 175, 'linear');
    s.position.y += 22 + rnd() * 18; s.position.z += side * 30; s.scale.multiplyScalar(1.7); s.userData.s3d.mat.opacity = 0; ed.updateObj(s); keyAt(s, d0 + 900, 'linear');
  }
  // smoke trail behind the climbing rocket
  for (let f = SV.lift + 20; f <= SV.lift + 520; f += 10) {
    const p = flight((f - SV.lift) / fps), th = p.th * DEGR;
    const x = p.x - Math.sin(th) * 14, y = SV.base + p.y - Math.cos(th) * 14;
    const s = mk(app, 'sphere', L('Rauchspur', 'Smoke trail'), { r: 1, seg: 16, rings: 12 }, { color: '#f1efe9', rough: 1, opacity: 0.85 }, [x, y, 0]);
    s.userData.s3d.cast = false;
    s.visible = false; s.scale.setScalar(3); keyAt(s, 0, 'step'); keyAt(s, f - 1, 'step');
    s.visible = true; keyAt(s, f, 'out');
    s.position.set(x + (rnd() - 0.5) * 20, y - 6, (rnd() - 0.5) * 20); s.scale.setScalar(16 + rnd() * 8); s.userData.s3d.mat.opacity = 0.55; ed.updateObj(s); keyAt(s, f + 125, 'linear');
    s.position.x += 25; s.scale.multiplyScalar(1.4); s.userData.s3d.mat.opacity = 0; ed.updateObj(s); keyAt(s, Math.min(SV.end, f + 700), 'linear');
  }
  ed.setFrame(0, { force: true });
}
function buildLiftoff(app) {
  const ed = app.editor;
  at0(app);
  const g = groupRocket(app);
  if (!fireOk(app)) buildFire(app);
  const fps = ed.anim.fps, x0 = g.position.x, y0 = g.position.y, z0 = g.position.z;
  g.userData.s3d.keys = [];
  g.position.set(x0, y0, z0); g.rotation.set(0, 0, 0); keyAt(g, 0, 'step'); keyAt(g, SV.lift, 'linear');
  for (let f = SV.lift + 2; f <= SV.end; f += 2) {
    const p = flight((f - SV.lift) / fps);
    g.position.set(x0 + p.x, y0 + p.y, z0); g.rotation.set(0, 0, -p.th * DEGR); keyAt(g, f);
  }
  swingArms(app);
  ed.anim.end = SV.end;
  ed.setFrame(0, { force: true });
}
/** the swing arms swing away right at liftoff */
function swingArms(app) {
  const tw = towerObj(app);
  if (tw) tw.traverse(o => { if (o.userData.s3d && o.userData.s3d.type === 'group' && o !== tw) { o.userData.s3d.keys = []; o.rotation.set(0, 0, 0); keyAt(o, SV.lift - 20, 'smooth'); o.rotation.y = 80 * DEGR; keyAt(o, SV.lift + 60, 'smooth'); } });
}
function buildApolloCams(app) {
  const ed = app.editor;
  at0(app);
  if (!liftOk(app)) buildLiftoff(app);
  const g = rocketGroup(app);
  ed.cameras().forEach(c => ed.remove([c]));
  let aim = g.children.find(c => c.userData.s3d && c.userData.s3d.type === 'group' && /kameraziel|camera target/i.test(c.name));
  if (!aim) { aim = ed.create('group', { name: L('Kameraziel', 'Camera target') }); ed.add(aim); ed.setParent(aim, g); aim.position.set(0, 52, 0); aim.rotation.set(0, 0, 0); }
  const cam = (name, fov, pos, look, keys) => {
    const c = ed.create('camera', { name, cam: { fov, far: 30000, near: 0.3 } });
    ed.add(c); c.position.set(...pos); c.updateMatrixWorld(true);
    if (look && look.isVector3) c.lookAt(look); else if (look) c.userData.s3d.look = look.userData.s3d.id;
    keyAt(c, 0);
    if (keys) for (const [f, p, l] of keys) { c.position.set(...p); c.updateMatrixWorld(true); c.lookAt(l); keyAt(c, f); }
    ed.updateObj(c);
    return c;
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const c1 = cam(L('Kamera 1 – Totale', 'Camera 1 – wide'), 22, [190, 8, 440], V(0, 66, 0), [[99, [150, 8, 410], V(0, 64, 0)]]);
  const c2 = cam(L('Kamera 2 – Triebwerke', 'Camera 2 – engines'), 40, [21, SV.deck + 1.6, 27], V(0, SV.base - 1, 0));
  const c3 = cam(L('Kamera 3 – vom Turm', 'Camera 3 – from the tower'), 56, [-11, SV.deck + 112, 10], V(2, 42, -2));
  const c4 = cam(L('Kamera 4 – Froschperspektive', 'Camera 4 – worm’s eye'), 62, [72, 1.7, 14], aim);
  const c5 = cam(L('Kamera 5 – Verfolgung', 'Camera 5 – tracking'), 15, [520, 5, 1450], aim);
  c5.userData.s3d.keys = []; c5.userData.s3d.cam.fov = 15; keyAt(c5, 480); c5.userData.s3d.cam.fov = 11; ed.updateObj(c5); keyAt(c5, SV.end);
  ed.render.cuts = [];
  for (const [f, c] of [[0, c1], [100, c2], [200, c3], [320, c4], [480, c5]]) ed.setCut(f, c);
  ed.render.camera = c1.userData.s3d.id;
  ed.anim.end = SV.end;
  ed.setFrame(0, { force: true });
}

function apolloSteps() {
  const de = getLang() === 'de';
  return [
    { id: 'intro', icon: 'rocket',
      title: de ? 'Apollo 11 – der Start' : 'Apollo 11 – the launch',
      text: de ? 'Am <b>16. Juli 1969</b> um 9:32 Uhr Ortszeit hob in Florida die <b>Saturn V</b> mit Apollo 11 ab – die größte Rakete, die je geflogen ist: <b>111 m hoch</b>, gut 10 m dick. Du baust sie in echter Größe nach, mit Startturm, Feuer, Rauch – und filmst den Start mit <b>fünf Kameras</b> und echten <b>Kameraschnitten</b>. Zum Schluss verfolgt eine Kamera die immer kleiner werdende Rakete. Der Film ist <b>60 Sekunden</b> lang.'
        : 'On <b>16 July 1969</b> at 9:32 local time the <b>Saturn V</b> with Apollo 11 lifted off in Florida – the biggest rocket that ever flew: <b>111 m tall</b>, a good 10 m wide. You build it at real size, with launch tower, fire and smoke – and film the launch with <b>five cameras</b> and real <b>camera cuts</b>. At the end a camera follows the rocket getting smaller and smaller. The film is <b>60 seconds</b> long.',
      startLabel: de ? 'Countdown starten – neue Szene' : 'Start the countdown – new scene',
      start: async (app) => { if (!(await app.tutorialScene())) return; app.editor.anim.end = SV.end; app.timeline.fit(); } },
    { id: 'pad', icon: 'box', target: '[data-add="box"]',
      title: de ? '1. Startplatz 39A' : '1. Launch pad 39A',
      text: de ? 'Mach den <b>Boden</b> riesig (<b>2600 × 7000</b>, sandgrau). Die Rakete steht auf der <b>Startplattform</b>: ein <b>Würfel 48 × 7,6 × 41</b> auf <b>Y 9,8</b>, betongrau – oben ist sie genau 13,6 m hoch. Bei „Zeig’s mir“ kommen noch Sockel und der <b>Atlantik</b> im Osten dazu.'
        : 'Make the <b>Floor</b> huge (<b>2600 × 7000</b>, sandy grey). The rocket stands on the <b>launch platform</b>: a <b>cube 48 × 7.6 × 41</b> at <b>Y 9.8</b>, concrete grey – its top is exactly 13.6 m high. “Show me” also adds pedestals and the <b>Atlantic</b> to the east.',
      check: (app) => padOk(app), show: (app) => buildPad(app) },
    { id: 'sic', icon: 'cylinder', target: '[data-add="cylinder"]',
      title: de ? '2. Die erste Stufe S-IC' : '2. The first stage S-IC',
      text: de ? 'Ein <b>Zylinder</b> mit Radius <b>5,05</b> und Höhe <b>42</b> auf <b>Y 41</b> – das ist die S-IC mit ihren fünf riesigen Triebwerken, weiß. Typisch sind die <b>schwarzen Ringe</b>: noch zwei etwas dickere Zylinder (Radius 5,09), Höhe 2,4 auf Y 60,6 und Höhe 3,2 auf Y 47.'
        : 'A <b>Cylinder</b> with radius <b>5.05</b> and height <b>42</b> at <b>Y 41</b> – that’s the S-IC with its five giant engines, white. Typical are the <b>black rings</b>: two slightly thicker cylinders (radius 5.09), height 2.4 at Y 60.6 and height 3.2 at Y 47.',
      check: (app) => !!sic(app), show: (app) => buildSIC(app) },
    { id: 'engines', icon: 'cone', target: '[data-add="cylinder"]',
      title: de ? '3. Fünf F-1-Triebwerke' : '3. Five F-1 engines',
      text: de ? 'Die Düsen sind <b>Zylinder</b> mit Radius oben <b>0,62</b>, unten <b>1,85</b>, Höhe <b>5,8</b>, dunkles Metall, auf <b>Y 17,1</b>. Eine in die Mitte, vier im Quadrat darum (X und Z je <b>±2,33</b>). Dazu vier weiße Verkleidungen und vier <b>Flossen</b> (flache Würfel 0,3 × 4,6 × 2,4) – „Zeig’s mir“ macht das schräge Ausrichten für dich.'
        : 'The nozzles are <b>Cylinders</b> with top radius <b>0.62</b>, bottom <b>1.85</b>, height <b>5.8</b>, dark metal, at <b>Y 17.1</b>. One in the middle, four in a square around it (X and Z <b>±2.33</b> each). Plus four white fairings and four <b>fins</b> (flat cubes 0.3 × 4.6 × 2.4) – “Show me” does the diagonal alignment for you.',
      check: (app) => bells(app).length >= 5, show: (app) => buildEngines(app) },
    { id: 'upper', icon: 'cylinder', target: '[data-add="cylinder"]',
      title: de ? '4. Zweite und dritte Stufe' : '4. Second and third stage',
      text: de ? '<ul><li><b>S-II</b>: Zylinder Radius 5,05, Höhe 24,9 auf <b>Y 74,45</b>, weiß</li><li><b>Adapter</b>: Zylinder oben 3,3, unten 5,05, Höhe 5,9 auf <b>Y 89,85</b></li><li><b>S-IVB</b>: Zylinder Radius 3,3, Höhe 13 auf <b>Y 99,3</b> – die Stufe, die später zum Mond schiebt</li></ul>'
        : '<ul><li><b>S-II</b>: cylinder radius 5.05, height 24.9 at <b>Y 74.45</b>, white</li><li><b>Adapter</b>: cylinder top 3.3, bottom 5.05, height 5.9 at <b>Y 89.85</b></li><li><b>S-IVB</b>: cylinder radius 3.3, height 13 at <b>Y 99.3</b> – the stage that later pushes towards the moon</li></ul>',
      check: (app) => upperStages(app).length >= 2, show: (app) => buildUpper(app) },
    { id: 'csm', icon: 'cone', target: '[data-add="cone"]',
      title: de ? '5. Raumschiff und Rettungsturm' : '5. Spacecraft and escape tower',
      text: de ? 'Ganz oben sitzt Apollo:<ul><li>silberner <b>Adapter</b> (in ihm wartet die Mondfähre): Zylinder oben 1,95, unten 3,3, Höhe 8,5 auf Y 111</li><li><b>Servicemodul</b>: Zylinder 1,95, Höhe 4 auf Y 117,2</li><li><b>Kommandokapsel</b>: <b>Kegel</b> Radius 1,95, Höhe 3,5 auf Y 121</li><li><b>Rettungsturm</b>: dünner roter Zylinder (Radius 0,3–0,55, Höhe 6) auf Y 125,7 und darüber die Rettungsrakete</li></ul>'
        : 'Apollo sits at the very top:<ul><li>silver <b>adapter</b> (the lunar module waits inside): cylinder top 1.95, bottom 3.3, height 8.5 at Y 111</li><li><b>Service module</b>: cylinder 1.95, height 4 at Y 117.2</li><li><b>Command module</b>: <b>Cone</b> radius 1.95, height 3.5 at Y 121</li><li><b>Escape tower</b>: thin red cylinder (radius 0.3–0.55, height 6) at Y 125.7 and the escape motor above it</li></ul>',
      check: (app) => !!capsule(app) && !!lesTower(app), show: (app) => buildCSM(app) },
    { id: 'group', icon: 'group', target: '#outlinerPanel',
      title: de ? '6. Alles zur Saturn V gruppieren' : '6. Group everything into the Saturn V',
      text: de ? 'Wähle in der <b>Szene</b> alle Raketenteile aus – <b>nicht</b> die Plattform – und drücke <kbd>Strg</kbd>+<kbd>G</kbd>. Nenne die Gruppe <b>Saturn V</b>. Der Drehpunkt der Gruppe liegt unten an den Düsen – praktisch fürs Kippen beim Flug.'
        : 'In the <b>Scene</b> tree select all rocket parts – <b>not</b> the platform – and press <kbd>Ctrl</kbd>+<kbd>G</kbd>. Name the group <b>Saturn V</b>. The pivot of the group is at the bottom by the nozzles – handy for tilting in flight.',
      check: (app) => !!rocketGroup(app), show: (app) => groupRocket(app) },
    { id: 'tower', icon: 'layers', target: '[data-add="box"]',
      title: de ? '7. Der rote Startturm' : '7. The red launch tower',
      text: de ? 'Neben der Rakete steht der <b>Umbilical Tower</b>, 116 m hoch, rot, aus Stahlträgern. Einfach geht er als langer <b>Würfel</b> (12 × 116 × 12) auf X −15. Schöner ist ein Gitter aus Stützen und Querträgern – das ist viel Kopierarbeit, also gern <b>„Zeig’s mir“</b>: Dann gibt es auch die <b>Schwenkarme</b>, die beim Start zur Seite schwingen.'
        : 'Next to the rocket stands the <b>umbilical tower</b>, 116 m tall, red, made of steel girders. Simple version: a long <b>Cube</b> (12 × 116 × 12) at X −15. Nicer is a lattice of columns and beams – that’s a lot of copying, so feel free to use <b>“Show me”</b>: then you also get the <b>swing arms</b> that swing aside at liftoff.',
      check: (app) => !!towerObj(app), show: (app) => buildTower(app) },
    { id: 'sky', icon: 'sun', target: '#inspectorPanel',
      title: de ? '8. Ein Sommermorgen in Florida' : '8. A summer morning in Florida',
      text: de ? 'Unter <b>Welt</b>: Hintergrund <b>Himmel</b>, Sonnenhöhe etwa <b>32°</b>, Richtung <b>72°</b> (Osten, über dem Meer), ein paar Wolken. Ein Hauch <b>Nebel</b> (Dichte 0,0001, hellblau) lässt die Ferne dunstig aussehen – dann wirkt die Rakete später in der Höhe richtig weit weg.'
        : 'Under <b>World</b>: background <b>Sky</b>, sun elevation about <b>32°</b>, direction <b>72°</b> (east, over the sea), a few clouds. A touch of <b>fog</b> (density 0.0001, light blue) makes the distance hazy – so the rocket high up later looks really far away.',
      check: (app) => skyOk(app), show: (app) => buildSky(app) },
    { id: 'fire', icon: 'sparkle', target: '#timelinePanel',
      title: de ? '9. Zündung!' : '9. Ignition!',
      text: de ? 'Die Flammen sind <b>Kegel</b>, umgedreht unter den Düsen (Drehung X 180°), gelb-orange mit <b>Leuchten</b> über 3 und etwas durchsichtig. Ziehe sie in die Gruppe <b>Saturn V</b>, dann fliegen sie mit. Bis <b>Bild 124</b> sind sie unsichtbar (Key), ab <b>Bild 125</b> sichtbar – das ist die Zündung, 7 Sekunden vor dem Abheben. Das Flackern, den großen Feuerstrahl und die Rauchwolken aus dem Flammenschacht macht <b>„Zeig’s mir“</b> – das sind ein paar tausend Keys.'
        : 'The flames are <b>Cones</b>, upside down under the nozzles (rotation X 180°), yellow-orange with <b>Glow</b> above 3 and a bit transparent. Drag them into the <b>Saturn V</b> group so they fly along. Up to <b>frame 124</b> they are hidden (key), from <b>frame 125</b> visible – that’s ignition, 7 seconds before liftoff. The flicker, the big exhaust plume and the smoke clouds from the flame trench come with <b>“Show me”</b> – that’s a few thousand keys.',
      check: (app) => fireOk(app), show: (app) => buildFire(app) },
    { id: 'liftoff', icon: 'rocket', target: '#timelinePanel',
      title: de ? '10. Liftoff!' : '10. Liftoff!',
      text: de ? 'Wähle die Gruppe <b>Saturn V</b>. <b>Bild 300</b>: Key, Übergang <b>„Beschleunigen“</b>. <b>Bild 1499</b>: Rakete auf <b>Y 3900</b>, nach Osten auf <b>X 1550</b> und um <b>Z −32°</b> gekippt – Key. Schon fliegt sie, erst langsam, dann immer schneller.<br>„Zeig’s mir“ rechnet die Flugbahn echt aus: Schub steigt, ab Sekunde 12 beginnt das <b>Nickprogramm</b> Richtung Atlantik, und die Schwenkarme schwingen weg.'
        : 'Select the <b>Saturn V</b> group. <b>Frame 300</b>: key, transition <b>“Ease in”</b>. <b>Frame 1499</b>: rocket at <b>Y 3900</b>, to the east at <b>X 1550</b> and tilted <b>Z −32°</b> – key. Off it goes, slowly first, then faster and faster.<br>“Show me” computes a real flight path: thrust rises, from second 12 the <b>pitch program</b> starts towards the Atlantic, and the swing arms swing away.',
      check: (app) => liftOk(app), show: (app) => { buildLiftoff(app); app.timeline.fit(); } },
    { id: 'cams', icon: 'film', target: '#inspectorPanel',
      title: de ? '11. Fünf Kameras, echte Schnitte' : '11. Five cameras, real cuts',
      text: de ? 'Jetzt wird gedreht! Für jede Einstellung eine eigene <b>Kamera</b>. Im Inspektor der Kamera gibt es <b>„Schnitt hier“</b>: ab dem aktuellen Bild filmt dann diese Kamera.<ul><li>Bild <b>0</b>: <b>Totale</b> aus 450 m Entfernung, Bildwinkel 22°</li><li>Bild <b>100</b>: <b>Triebwerke</b> ganz nah – gleich kommt die Zündung</li><li>Bild <b>200</b>: <b>vom Turm</b> nach unten</li><li>Bild <b>320</b>: <b>Froschperspektive</b> vom Boden, Ziel = Rakete</li><li>Bild <b>480</b>: <b>Verfolgung</b> aus 1,5 km mit Teleobjektiv (15°). Unter <b>Ausrichten auf</b> als Ziel den <b>Kameraziel</b>-Punkt in der Rakete – die Kamera dreht sich mit, während die Rakete immer kleiner wird.</li></ul>'
        : 'Now we shoot! One <b>Camera</b> per shot. In the camera’s inspector there’s <b>“Cut here”</b>: from the current frame on this camera films.<ul><li>Frame <b>0</b>: <b>wide shot</b> from 450 m away, field of view 22°</li><li>Frame <b>100</b>: <b>engines</b> close up – ignition comes in a moment</li><li>Frame <b>200</b>: <b>from the tower</b> looking down</li><li>Frame <b>320</b>: <b>worm’s eye view</b> from the ground, target = rocket</li><li>Frame <b>480</b>: <b>tracking</b> from 1.5 km with a telephoto lens (15°). Under <b>Look at</b> pick the <b>camera target</b> point in the rocket as target – the camera turns along while the rocket gets smaller and smaller.</li></ul>',
      check: (app) => camsOk(app), show: (app) => { buildApolloCams(app); app.viewport.setView('camera'); app.timeline.play(); } },
    { id: 'done', icon: 'heart',
      title: de ? '„Liftoff! We have a liftoff!“ 🚀' : '“Liftoff! We have a liftoff!” 🚀',
      text: de ? 'Dein Apollo-Start ist fertig. Ideen:<ul><li><b>Rendern → Film (MP4)</b> in <b>21:9</b> – wie im Kino. Der <b>Echtzeit</b>-Renderer reicht hier völlig, der Pathtracer braucht für 1500 Bilder sehr lange.</li><li>Unter der Kamera im Inspektor siehst du alle <b>Schnitte</b> – klick drauf, dann springst du hin. Verschiebe sie, bis dir der Rhythmus gefällt.</li><li>Ein Countdown? Ein <b>3D-Text</b> „10 … 9 … 8“, den du mit Keys ein- und ausblendest.</li></ul>'
        : 'Your Apollo launch is done. Ideas:<ul><li><b>Render → Film (MP4)</b> in <b>21:9</b> – like in the cinema. The <b>real-time</b> renderer is perfectly fine here, the path tracer takes very long for 1500 frames.</li><li>Below the camera in the inspector you see all <b>cuts</b> – click one to jump there. Move them until you like the rhythm.</li><li>A countdown? A <b>3D text</b> “10 … 9 … 8” you fade in and out with keys.</li></ul>' }
  ];
}

export const TUTORIALS = [
  { id: 'table', icon: 'graduation', de: 'Tisch mit Kerze', en: 'Table with candle', dde: 'Modellieren, Material, Licht, Kamera, Bild und Kamerafahrt', den: 'Modeling, material, light, camera, image and camera move' },
  { id: 'man', icon: 'human', de: 'Laufender Mensch', en: 'Walking person', dde: 'Einfacher Mensch, Skelett, Lauf-Animation und Kamerafahrt', den: 'Simple person, skeleton, walk animation and camera move' },
  { id: 'juggler', icon: 'sphere', de: 'Jonglierender Roboter-Clown', en: 'Juggling robot clown', dde: 'Bühne, Figur, Skelett, Jonglieren mit echten Wurfbahnen, Endlosschleife', den: 'Stage, figure, skeleton, juggling on real throw curves, endless loop' },
  { id: 'chase', icon: 'car', de: 'Verfolgungsjagd im Oval', en: 'Police chase on the oval', dde: 'Straße per Boolesch, Bibliothek, Bewegungsbahn, Verfolgen, Blaulicht', den: 'Road with booleans, library, motion path, chase, flashing lights' },
  { id: 'moon', icon: 'moon', de: 'Mondbasis', en: 'Moon base', dde: 'Krater, Felsen, Basis aus der Bibliothek, Sterne, Erde – ein Standbild', den: 'Craters, rocks, base from the library, stars, Earth – a still image' },
  { id: 'apollo', icon: 'rocket', de: 'Apollo 11 – der Start', en: 'Apollo 11 – the launch', dde: 'Saturn V in echter Größe, Feuer, Rauch, Flugbahn, fünf Kameras mit Schnitten', den: 'Life-size Saturn V, fire, smoke, flight path, five cameras with cuts' }
];

/** "Build it complete": runs "Show me" of every step that isn't done yet – for anyone who skipped ahead */
function finishStep(steps) {
  const de = getLang() === 'de';
  const todo = (app) => steps.filter(st => st.check && st.show && st.id !== 'render' && st.id !== 'finish' && !safe(() => st.check(app)));
  const safe = (f) => { try { return !!f(); } catch (e) { return false; } };
  return {
    id: 'finish', icon: 'check', showLabel: de ? 'Bau es fertig' : 'Build it complete',
    title: de ? 'Fehlt noch etwas?' : 'Anything missing?',
    text: (app) => {
      const miss = todo(app);
      if (!miss.length) return de ? 'Alles ist gebaut – jeder Schritt ist erledigt. 🎉 Weiter geht’s zum Schluss.' : 'Everything is built – every step is done. 🎉 On to the end.';
      return (de ? 'Du hast ein paar Schritte übersprungen. Diese Teile fehlen noch:' : 'You skipped a few steps. These parts are still missing:')
        + '<ul>' + miss.map(st => '<li>' + st.title + '</li>').join('') + '</ul>'
        + (de ? 'Klicke auf <b>„Bau es fertig“</b> – dann baut Slaxx3D alles Fehlende der Reihe nach, und die Szene ist komplett.' : 'Click <b>“Build it complete”</b> – Slaxx3D then builds everything missing in order, and the scene is complete.');
    },
    check: (app) => !todo(app).length,
    show: async (app) => {
      for (const st of steps) {
        if (!st.check || !st.show || st.id === 'render' || st.id === 'finish' || safe(() => st.check(app))) continue;
        await st.show(app);
        app.editor.emit('hierarchy');
      }
    }
  };
}

export class Tutorial {
  constructor(app) {
    this.app = app;
    this.el = null;
    this.i = 0;
    this.timer = null;
  }
  get running() { return !!this.el; }

  start(kind = 'table') {
    this.stop();
    this.kind = kind;
    this.steps = ({ man: manSteps, juggler: jugglerSteps, chase: chaseSteps, moon: moonSteps, apollo: apolloSteps }[kind] || tableSteps)();
    this.steps.splice(this.steps.length - 1, 0, finishStep(this.steps));
    this.i = 0;
    this.app.tutEvents.clear();
    this.el = h('div', { class: 'tut' });
    document.body.append(this.el);
    this._drag();
    this.render();
    this.timer = setInterval(() => this.poll(), 400);
  }
  stop() {
    clearInterval(this.timer);
    this.unhighlight();
    if (this.el) this.el.remove();
    this.el = null;
  }

  _drag() {
    this.el.addEventListener('pointerdown', (e) => {
      if (!e.target.closest('.tut-head') || e.target.closest('button')) return;
      const r = this.el.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top;
      const mv = (ev) => { this.el.style.left = Math.max(0, Math.min(innerWidth - r.width, ev.clientX - ox)) + 'px'; this.el.style.top = Math.max(0, Math.min(innerHeight - 60, ev.clientY - oy)) + 'px'; this.el.style.bottom = 'auto'; };
      const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); };
      addEventListener('pointermove', mv); addEventListener('pointerup', up);
    });
  }

  unhighlight() { document.querySelectorAll('.tut-hl').forEach(e => e.classList.remove('tut-hl')); }

  render() {
    const st = this.steps[this.i], n = this.steps.length;
    this.unhighlight();
    if (st.target) { const t2 = document.querySelector(st.target); if (t2) t2.classList.add('tut-hl'); }
    this.el.innerHTML = '';
    const done = st.check ? !!st.check(this.app) : true;
    this.done = done;
    const prog = h('div', { class: 'tut-prog' }, h('div', { style: { width: ((this.i) / (n - 1) * 100) + '%' } }));
    const status = h('div', { class: 'tut-status' + (done && st.check ? ' ok' : '') }, st.check ? (done ? '✔ ' + t('tut.done') : '… ' + t('tut.waiting')) : '');
    this.statusEl = status;
    const back = h('button', { class: 'btn sm', type: 'button', disabled: this.i === 0 || null, onclick: () => this.go(-1) }, ic('prev'), t('tut.back'));
    const show = st.show && !(st.id === 'finish' && done) ? h('button', { class: 'btn sm' + (st.showLabel && !done ? ' primary' : ''), type: 'button', onclick: () => this.showMe() }, ic('sparkle'), st.showLabel || t('tut.showMe')) : null;
    let next;
    if (st.start) next = h('button', { class: 'btn sm primary', type: 'button', onclick: async () => { await st.start(this.app); this.go(1); } }, st.startLabel);
    else if (this.i === n - 1) next = h('button', { class: 'btn sm primary', type: 'button', onclick: () => this.stop() }, ic('check'), t('tut.finish'));
    else next = h('button', { class: 'btn sm ' + (done ? 'primary' : ''), type: 'button', onclick: () => this.go(1) }, done ? t('tut.next') : t('tut.skip'), ic('next'));
    this.nextBtn = next;
    this.el.append(
      h('div', { class: 'tut-head' }, ic('graduation'), h('span', {}, t('tut.title') + ' · ' + t('tut.step', { i: this.i + 1, n })), h('span', { class: 'grow' }), iconBtn('x', t('ui.close'), () => this.stop(), 'sm')),
      prog,
      h('div', { class: 'tut-body' }, h('div', { class: 'tut-title' }, ic(st.icon || 'info'), h('span', {}, st.title)), h('div', { class: 'tut-text', html: typeof st.text === 'function' ? st.text(this.app) : st.text }), status),
      h('div', { class: 'tut-foot' }, back, h('span', { class: 'grow' }), show, next));
  }

  poll() {
    if (!this.el) return;
    const st = this.steps[this.i];
    if (!st.check) return;
    let ok = false;
    try { ok = !!st.check(this.app); } catch (e) { ok = false; }
    if (ok !== this.done) {
      this.render();
      if (ok) { this.el.classList.remove('tut-pop'); void this.el.offsetWidth; this.el.classList.add('tut-pop'); }
    }
  }

  go(d) {
    this.i = Math.max(0, Math.min(this.steps.length - 1, this.i + d));
    this.render();
  }

  async showMe() {
    const st = this.steps[this.i], app = this.app, ed = app.editor;
    try {
      await st.show(app);
      ed.emit('hierarchy');
      ed.commit('tutorial');
      app.viewport.needsRender = true;
    } catch (e) { console.error(e); toast(String(e.message || e), 'err'); }
    this.render();
  }
}
