/* Slaxx3D – interactive beginner tutorial (DE/EN): a table, a chair, a tablecloth, a plate with a candle and flame,
   mood light, camera, an image render and a 360° camera move.
   Every step checks the scene by itself; "Show me" does the step automatically.
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
import * as THREE from 'three';
import { h, ic, iconBtn, toast } from './dom.js';
import { t, getLang } from '../i18n.js';
import { MESH_TYPES, isS3D } from '../core/objects.js';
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

export const TUTORIALS = [
  { id: 'table', icon: 'graduation', de: 'Tisch mit Kerze', en: 'Table with candle', dde: 'Modellieren, Material, Licht, Kamera, Bild und Kamerafahrt', den: 'Modeling, material, light, camera, image and camera move' },
  { id: 'man', icon: 'human', de: 'Laufender Mensch', en: 'Walking person', dde: 'Einfacher Mensch, Skelett, Lauf-Animation und Kamerafahrt', den: 'Simple person, skeleton, walk animation and camera move' },
  { id: 'juggler', icon: 'sphere', de: 'Jonglierender Roboter-Clown', en: 'Juggling robot clown', dde: 'Bühne, Figur, Skelett, Jonglieren mit echten Wurfbahnen, Endlosschleife', den: 'Stage, figure, skeleton, juggling on real throw curves, endless loop' }
];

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
    this.steps = kind === 'man' ? manSteps() : kind === 'juggler' ? jugglerSteps() : tableSteps();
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
    const show = st.show ? h('button', { class: 'btn sm', type: 'button', onclick: () => this.showMe() }, ic('sparkle'), t('tut.showMe')) : null;
    let next;
    if (st.start) next = h('button', { class: 'btn sm primary', type: 'button', onclick: async () => { await st.start(this.app); this.go(1); } }, st.startLabel);
    else if (this.i === n - 1) next = h('button', { class: 'btn sm primary', type: 'button', onclick: () => this.stop() }, ic('check'), t('tut.finish'));
    else next = h('button', { class: 'btn sm ' + (done ? 'primary' : ''), type: 'button', onclick: () => this.go(1) }, done ? t('tut.next') : t('tut.skip'), ic('next'));
    this.nextBtn = next;
    this.el.append(
      h('div', { class: 'tut-head' }, ic('graduation'), h('span', {}, t('tut.title') + ' · ' + t('tut.step', { i: this.i + 1, n })), h('span', { class: 'grow' }), iconBtn('x', t('ui.close'), () => this.stop(), 'sm')),
      prog,
      h('div', { class: 'tut-body' }, h('div', { class: 'tut-title' }, ic(st.icon || 'info'), h('span', {}, st.title)), h('div', { class: 'tut-text', html: st.text }), status),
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
