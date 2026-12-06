/* Slaxx3D – application controller: layout, commands, files, shortcuts.
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
import * as THREE from 'three';
import { platform } from './platform.js';
import { t, setLang, getLang, applyI18n } from './i18n.js';
import { h, ic, iconBtn, $, initTooltips, setTipDelay, showMenu, toast, modal } from './ui/dom.js';
import { Editor } from './core/editor.js';
import { loadFonts, PRIM, ROCK_PRESETS } from './core/geometry.js';
import { typeNameKey, MESH_TYPES, LIGHT_TYPES, isS3D, DEG } from './core/objects.js';
import { booleanOp } from './core/csg.js';
import { encodeProject, decodeProject, importModel } from './core/io.js';
import { deserializeObject } from './core/objects.js';
import { captureObject } from './core/animation.js';
import { Viewport } from './ui/viewport.js';
import { Outliner } from './ui/outliner.js';
import { Inspector } from './ui/inspector.js';
import { Timeline } from './ui/timeline.js';
import { Preview } from './ui/preview.js';
import { imageDialog, videoDialog, modelDialog } from './ui/exportdlg.js';
import { cameraPathDialog } from './ui/campathdlg.js';
import { motionDialog } from './ui/motiondlg.js';
import { libraryDialog } from './ui/librarydlg.js';
import { Tutorial, TUTORIALS } from './ui/tutorial.js';
import { RIGS, RIG_ORDER } from './core/rigdefs.js';
import { createRig, isRig, rigOf, unbindRig, rigJoints } from './core/rigs.js';
import { bindDialog, animDialog } from './ui/rigdlg.js';
import { helpDialog, aboutDialog, settingsDialog, shortcutsDialog } from './ui/dialogs.js';
import { FrameRenderer, pixelsToPNG } from './render/engine.js';

const LS = {
  get(k, d) { try { const v = localStorage.getItem('slaxx3d.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('slaxx3d.' + k, JSON.stringify(v)); } catch (e) { /* */ } }
};

class App {
  constructor() {
    this.settings = Object.assign({ theme: 'dark', mode: 'beginner', tipDelay: 900, autosave: true, lang: null, preview: true }, LS.get('settings', {}));
    this.busy = false;
    this.version = 'dev';
  }

  saveSettings() { LS.set('settings', this.settings); }

  async init() {
    await platform.init();
    const info = await platform.appInfo();
    this.version = info.version;
    this.info = info;
    setLang(this.settings.lang || ((navigator.language || 'en').toLowerCase().startsWith('de') ? 'de' : 'en'));
    this.applyTheme(this.settings.theme);
    this.applyMode(this.settings.mode);
    setTipDelay(this.settings.tipDelay);
    initTooltips();
    await loadFonts();

    const ed = this.editor = new Editor();
    this.buildTopbar();
    this.buildAddPanel();
    this.outliner = new Outliner(ed, $('#outlinerPanel'), this);
    this.viewport = new Viewport(ed, $('#viewport'));
    this.inspector = new Inspector(ed, $('#inspectorPanel'), this);
    this.timeline = new Timeline(ed, $('#timelinePanel'), this);
    this.preview = new Preview(ed, $('#viewport'), this);
    this.tutEvents = new Set();
    this.emitTutorial = (e) => this.tutEvents.add(e);
    this.tutorial = new Tutorial(this);
    this.preview.show(this.settings.preview);
    this.buildViewportOverlay();
    this.buildStatus();
    this.setupSplitter();
    this.setupKeys();
    this.setupDrop();
    this.viewport.addEventListener('contextmenu', (e) => this.contextMenu(e.detail.x, e.detail.y));

    ed.on('dirty', () => this.updateTitle());
    ed.on('history', () => this.updateToolbar());
    ed.on('select', () => this.updateToolbar());

    // restore after language switch / crash, else default scene
    const restored = await this.tryRestore();
    if (!restored) this.defaultScene();
    this.updateTitle();
    this.updateToolbar();

    platform.onRequestClose(() => this.requestClose());
    platform.onOpenFile((p) => this.openPath(p));
    platform.onMenu((c) => this.cmd(c));
    const pend = await platform.pendingOpen();
    if (pend) await this.openPath(pend);

    if (this.settings.autosave) setInterval(() => this.autosave(), 90000);
    window.addEventListener('beforeunload', (e) => { if (!platform.electron && this.editor.dirty && !this._reloading) { e.preventDefault(); e.returnValue = ''; } });

    setTimeout(() => { const s = $('#splash'); s.classList.add('out'); setTimeout(() => s.remove(), 400); }, 250);
    this.status(t('status.ready'));
    window.Slaxx3D.ready = true;
    if (!LS.get('tutSeen', false) && !restored) { LS.set('tutSeen', true); setTimeout(() => this.tutorial.start(), 600); }
  }

  /* ---------------- theme / mode ---------------- */
  applyTheme(th) { document.documentElement.dataset.theme = th; this.settings.theme = th; }
  toggleTheme() { this.applyTheme(this.settings.theme === 'dark' ? 'light' : 'dark'); this.saveSettings(); this.updateToolbar(); this.timeline && this.timeline.draw(); }
  applyMode(m) { this.settings.mode = m; document.body.classList.toggle('beginner', m === 'beginner'); }
  setMode(m) { this.applyMode(m); this.saveSettings(); this.updateToolbar(); this.inspector && this.inspector.build(); }

  async setLanguage(l) {
    if (l === getLang()) return;
    this.settings.lang = l; this.saveSettings();
    await this.stashForReload();
    this._reloading = true;
    location.reload();
  }

  /* ---------------- top bar ---------------- */
  buildTopbar() {
    const bar = $('#topbar');
    bar.innerHTML = '';
    const tb = (icn, key, fn, k) => { const b = iconBtn(icn, t(key), fn); if (k) b.setAttribute('data-key', k); return b; };
    this.tb = {};
    const brand = h('div', { class: 'brand' }, h('img', { class: 'brand-logo', src: 'assets/logo-512.png', alt: '' }), h('div', { class: 'brand-name', html: 'Slaxx<b>3D</b>' }));
    this.tb.undo = tb('undo', 'cmd.undo', () => this.cmd('undo'), 'Strg+Z');
    this.tb.redo = tb('redo', 'cmd.redo', () => this.cmd('redo'), 'Strg+Y');
    this.tb.move = tb('move', 'tool.move', () => this.setTool('translate'), 'W');
    this.tb.rotate = tb('rotate', 'tool.rotate', () => this.setTool('rotate'), 'E');
    this.tb.scale = tb('scale', 'tool.scale', () => this.setTool('scale'), 'R');
    this.tb.snap = tb('magnet', 'tool.snap', () => { this.viewport.setSnap(!this.viewport.snap); this.updateToolbar(); }, 'X');
    this.tb.space = tb('globe', 'tool.space', () => { this.viewport.setSpace(this.viewport.space === 'world' ? 'local' : 'world'); this.updateToolbar(); });
    this.tb.space.classList.add('pro');
    this.tb.pivot = tb('pivot', 'tool.pivot', () => this.setPivotMode(!this.viewport.pivotMode), 'Y');
    this.tb.pivot.classList.add('pro');
    const tools = h('div', { class: 'seg' }, this.tb.move, this.tb.rotate, this.tb.scale);
    this.tb.combine = h('button', { class: 'btn', type: 'button', 'data-tip': t('tip.combineMenu') }, ic('union'), t('ui.combine'), ic('down'));
    this.tb.combine.onclick = () => this.combineMenu(this.tb.combine);
    this.tb.render = h('button', { class: 'btn primary', id: 'renderBtn', type: 'button', 'data-tip': t('tip.render') }, ic('render'), t('ui.render'), ic('down'));
    this.tb.render.onclick = () => showMenu(0, 0, [
      { icon: 'image', label: t('menu.renderImage'), hint: 'F12', action: () => imageDialog(this) },
      { icon: 'film', label: t('menu.renderVideo'), hint: 'Strg+F12', action: () => videoDialog(this) },
      { icon: 'glasses', label: t('menu.render3D'), action: () => videoDialog(this) },
      '-',
      { icon: 'blender', label: t('menu.exportModel'), action: () => modelDialog(this) }
    ], this.tb.render);
    this.tb.preview = tb('preview', 'tool.preview', () => { this.preview.show(!this.preview.visible); this.settings.preview = this.preview.visible; this.saveSettings(); }, 'P');
    this.tb.theme = tb('moon', 'tool.theme', () => this.toggleTheme());
    this.tb.lang = h('button', { class: 'btn sm', type: 'button', 'data-tip': t('tool.lang') }, ic('globe'), getLang().toUpperCase());
    this.tb.lang.onclick = () => showMenu(0, 0, [
      { label: 'Deutsch', icon: getLang() === 'de' ? 'check' : null, action: () => this.setLanguage('de') },
      { label: 'English', icon: getLang() === 'en' ? 'check' : null, action: () => this.setLanguage('en') }], this.tb.lang);
    this.tb.mode = h('div', { class: 'seg mode-switch', 'data-tip': t('tip.mode') },
      h('button', { class: 'opt', type: 'button', onclick: () => this.setMode('beginner') }, t('mode.beginner')),
      h('button', { class: 'opt', type: 'button', onclick: () => this.setMode('pro') }, t('mode.pro')));
    this.projName = h('span', {});
    this.dirtyDot = h('div', { class: 'dirty-dot' });
    const fileBtn = h('button', { class: 'btn', type: 'button' }, ic('folder'), t('ui.file'), ic('down'));
    fileBtn.onclick = () => showMenu(0, 0, [
      { icon: 'new', label: t('cmd.new'), hint: 'Strg+N', action: () => this.cmd('new') },
      { icon: 'open', label: t('cmd.open'), hint: 'Strg+O', action: () => this.cmd('open') },
      { icon: 'save', label: t('cmd.save'), hint: 'Strg+S', action: () => this.cmd('save') },
      { icon: 'saveAs', label: t('cmd.saveAs'), hint: 'Strg+Umschalt+S', action: () => this.cmd('saveAs') },
      '-',
      { icon: 'import', label: t('cmd.import'), hint: 'Strg+I', action: () => this.cmd('import') },
      { icon: 'image', label: t('cmd.importImage'), action: () => this.importImagePlane() },
      '-',
      { icon: 'image', label: t('menu.renderImage'), hint: 'F12', action: () => imageDialog(this) },
      { icon: 'film', label: t('menu.renderVideo'), hint: 'Strg+F12', action: () => videoDialog(this) },
      { icon: 'blender', label: t('menu.exportModel'), action: () => modelDialog(this) },
      '-',
      { icon: 'settings', label: t('cmd.settings'), action: () => settingsDialog(this) }
    ], fileBtn);
    bar.append(brand, fileBtn,
      tb('save', 'cmd.save', () => this.cmd('save'), 'Strg+S'),
      h('div', { class: 'sep' }), this.tb.undo, this.tb.redo,
      h('div', { class: 'sep' }), tools, this.tb.snap, this.tb.space, this.tb.pivot,
      h('div', { class: 'sep' }), this.tb.combine,
      h('div', { class: 'grow' }), h('div', { class: 'project-name' }, this.dirtyDot, this.projName), h('div', { class: 'grow' }),
      this.tb.mode, h('div', { class: 'sep' }), this.tb.render, this.tb.preview,
      h('div', { class: 'sep' }), this.tb.theme, this.tb.lang,
      tb('settings', 'cmd.settings', () => settingsDialog(this)),
      tb('graduation', 'cmd.tutorial', () => this.tutorialChooser()),
      tb('help', 'cmd.help', () => helpDialog(this), 'F1'),
      tb('info', 'cmd.about', () => aboutDialog(this)));
  }

  updateToolbar() {
    if (!this.tb || !this.viewport) return;
    const ed = this.editor, vp = this.viewport;
    this.tb.undo.disabled = !ed.undoStack.length;
    this.tb.redo.disabled = !ed.redoStack.length;
    this.tb.move.classList.toggle('active', vp.mode === 'translate');
    this.tb.rotate.classList.toggle('active', vp.mode === 'rotate');
    this.tb.scale.classList.toggle('active', vp.mode === 'scale');
    this.tb.snap.classList.toggle('active', vp.snap);
    this.tb.space.classList.toggle('active', vp.space === 'local');
    this.tb.space.innerHTML = ic(vp.space === 'local' ? 'local' : 'globe').outerHTML;
    this.tb.pivot.classList.toggle('active', vp.pivotMode);
    this.tb.preview.classList.toggle('active', this.preview && this.preview.visible);
    this.tb.theme.innerHTML = ic(this.settings.theme === 'dark' ? 'sun' : 'moon').outerHTML;
    const [b, p] = this.tb.mode.children;
    b.classList.toggle('active', this.settings.mode === 'beginner');
    p.classList.toggle('active', this.settings.mode === 'pro');
  }

  setTool(m) { this.viewport.setMode(m); this.updateToolbar(); }
  setPivotMode(v) { this.viewport.setPivotMode(v); this.updateToolbar(); this.status(v ? t('status.pivotOn') : t('status.pivotOff')); }

  updateTitle() {
    const ed = this.editor;
    const n = ed.fileName || t('ui.untitled');
    this.projName.textContent = n;
    this.projName.title = ed.filePath || '';
    this.dirtyDot.classList.toggle('on', ed.dirty);
    platform.setTitle((ed.dirty ? '• ' : '') + n + ' – Slaxx3D');
  }

  combineMenu(anchor, x = 0, y = 0) {
    const ed = this.editor, n = ed.selection.length;
    const meshes = ed.selection.filter(o => MESH_TYPES.has(o.userData.s3d.type)).length;
    showMenu(x, y, [
      { icon: 'group', label: t('cmd.group'), hint: 'Strg+G', disabled: !n, action: () => this.cmd('group') },
      { icon: 'ungroup', label: t('cmd.ungroup'), hint: 'Strg+Umschalt+G', disabled: !(ed.primary && ed.primary.userData.s3d.type === 'group'), action: () => this.cmd('ungroup') },
      { icon: 'joint', label: t('cmd.joint'), hint: 'J', action: () => this.cmd('joint') },
      { icon: 'joint', label: t('cmd.jointTop'), disabled: !n, action: () => this.cmd('jointTop') },
      { icon: 'joint', label: t('cmd.jointBottom'), disabled: !n, action: () => this.cmd('jointBottom') },
      '-',
      { title: t('ui.boolean') },
      { icon: 'union', label: t('cmd.union'), disabled: meshes < 2, action: () => this.cmd('union') },
      { icon: 'subtract', label: t('cmd.subtract'), disabled: meshes < 2, action: () => this.cmd('subtract') },
      { icon: 'intersect', label: t('cmd.intersect'), disabled: meshes < 2, action: () => this.cmd('intersect') }
    ], anchor);
  }

  /* ---------------- add palette ---------------- */
  buildAddPanel() {
    const p = $('#addPanel');
    p.innerHTML = '';
    p.append(h('div', { class: 'panel-title' }, ic('plus'), t('ui.add')));
    const sc = h('div', { class: 'add-scroll' });
    const cat = (title, items) => {
      sc.append(h('div', { class: 'add-cat' }, title));
      const g = h('div', { class: 'add-grid' });
      for (const [type, icon, label, cls] of items) {
        const b = h('div', { class: 'add-item ' + (cls || ''), 'data-tip': t('add.tip', { n: label }), 'data-add': typeof type === 'string' ? type : icon }, ic(icon), h('span', {}, label));
        b.onclick = () => typeof type === 'function' ? type() : this.addObject(type);
        g.append(b);
      }
      sc.append(g);
    };
    const P = (k) => [k, PRIM[k].icon, t(typeNameKey(k))];
    cat(t('lib.title'), [[() => this.cmd('library'), 'layers', t('lib.open'), 'lib-btn']]);
    cat(t('add.shapes'), ['box', 'sphere', 'cylinder', 'cone', 'pyramid', 'torus', 'capsule', 'plane', 'disc', 'tube', 'ico', 'knot'].map(P));
    cat(t('add.special'), [P('text'), P('rock'), [() => this.addObject('rock', { name: this.editor.uniqueName(t('n.asteroid')), params: Object.assign({ seed: 1 + Math.floor(Math.random() * 9999) }, ROCK_PRESETS.asteroid), mat: { color: '#8a8580', rough: 0.95 } }), 'asteroid', t('n.asteroid')], P('stairs'), ['group', 'group', t('n.group')], ['joint', 'joint', t('n.joint')]]);
    cat(t('rig.addTitle'), RIG_ORDER.map(k => [() => this.addRig(k), RIGS[k].icon, getLang() === 'de' ? RIGS[k].de : RIGS[k].en]));
    cat(t('add.lights'), [['sun', 'sun', t('n.sun')], ['point', 'point', t('n.point')], ['spot', 'spot', t('n.spot')], ['area', 'area', t('n.area')], ['hemi', 'hemi', t('n.hemi'), 'pro'], ['camera', 'camera', t('n.camera')], [() => this.cmd('campath'), 'path', t('path.button'), 'wide']]);
    cat(t('add.import'), [[() => this.cmd('import'), 'import', t('add.model'), 'wide'], [() => this.importImagePlane(), 'image', t('add.imagePlane'), 'wide']]);
    p.append(sc);
  }

  /** adds a new object in front of the user */
  addObject(type, opts = {}) {
    const ed = this.editor, vp = this.viewport;
    const name = ed.uniqueName(t(typeNameKey(type)));
    const obj = ed.create(type, { name, ...opts });
    const target = vp.orbit.target.clone();
    if (MESH_TYPES.has(type)) {
      obj.geometry.computeBoundingBox();
      const bb = obj.geometry.boundingBox;
      obj.position.set(Math.round(target.x * 2) / 2, -bb.min.y + (type === 'plane' || type === 'disc' ? 0.001 : 0), Math.round(target.z * 2) / 2);
      if (type !== 'plane' && type !== 'disc' && !(opts.mat && opts.mat.color)) {
        const palette = ['#5b9dff', '#ff7a6b', '#ffc04d', '#4fd1a5', '#b48cff', '#ff8fc8', '#69d7ff', '#e8edf5'];
        obj.userData.s3d.mat.color = palette[ed.objects().filter(o => MESH_TYPES.has(o.userData.s3d.type)).length % palette.length];
        ed.updateObj(obj);
      }
    } else if (type === 'sun') { obj.position.set(4, 8, 5); }
    else if (type === 'point') { obj.position.set(target.x, 2.5, target.z); }
    else if (type === 'spot') { obj.position.set(target.x + 3, 5, target.z + 3); }
    else if (type === 'area') { obj.position.set(target.x, 4, target.z); obj.rotation.x = -90 * DEG; }
    else if (type === 'hemi') { obj.position.set(0, 6, 0); }
    else if (type === 'joint' || type === 'group') { obj.position.set(target.x, 0, target.z); }
    ed.add(obj);
    if (type === 'sun' || type === 'spot') { obj.updateMatrixWorld(true); obj.lookAt(target.x, 0, target.z); }
    if (type === 'camera') {
      if (vp.view === 'camera') vp.setView('persp', false);
      vp.cameraFromView(obj);
      if (!ed.activeCamera() || ed.cameras().length === 1) ed.render.camera = obj.userData.s3d.id;
    }
    if (type === 'joint' && ed.selection.length && !opts.empty) {
      // joint with selection → handled by cmd('joint')
    }
    ed.select([obj]);
    ed.commit('add');
    this.status(t('status.added', { n: name }));
    return obj;
  }

  /** adds a skeleton template (human, cat, dog) */
  addRig(kind) {
    const ed = this.editor, vp = this.viewport;
    const rig = createRig(ed, kind, getLang());
    const tg = vp.orbit.target;
    rig.position.set(Math.round(tg.x * 2) / 2, 0, Math.round(tg.z * 2) / 2);
    ed.add(rig);
    ed.select([rig]);
    ed.commit('rig');
    this.status(t('rig.added', { n: rig.name }), 'ok');
    this.tutEvents && this.tutEvents.add('rig');
    return rig;
  }

  /** lets the user pick one of the tutorials */
  tutorialChooser() {
    const de = getLang() === 'de';
    const m = modal({
      title: t('tut.choose'), iconName: 'graduation', cls: 'wide',
      body: h('div', { class: 'tut-choose' }, ...TUTORIALS.map(tu => {
        const el = h('div', { class: 'tut-card' }, ic(tu.icon), h('b', {}, de ? tu.de : tu.en), h('small', {}, de ? tu.dde : tu.den));
        el.onclick = () => { m.close(); this.tutorial.start(tu.id); };
        return el;
      }))
    });
  }

  /** asks for a new simple camera when the last camera is gone */
  async askNewCamera() {
    const ed = this.editor;
    if (ed.cameras().length) return;
    if (this.viewport.view === 'camera') this.viewport.setView('persp', false);
    const r = await new Promise(res => modal({
      title: t('cam.goneTitle'), iconName: 'camera', body: h('div', {}, h('p', {}, t('cam.gone')), h('div', { class: 'note' }, t('cam.goneHint'))),
      buttons: ['grow', { label: t('cam.goneNo'), value: false }, { label: t('cam.goneYes'), icon: 'camera', cls: 'primary', value: true }],
      onClose: (v) => res(!!v)
    }));
    if (!r) return;
    const cam = ed.create('camera', { name: ed.uniqueName(t('n.camera')) });
    ed.add(cam);
    this.viewport.cameraFromView(cam);
    ed.render.camera = cam.userData.s3d.id;
    ed.select([cam]);
    ed.commit('add');
    this.status(t('cam.created'), 'ok');
  }

  defaultScene(withCube = true) {
    const ed = this.editor;
    ed._muted++;
    const floor = ed.create('plane', { name: t('def.floor'), params: { w: 16, d: 16 }, mat: { color: '#b4bfcd', rough: 0.85 } });
    floor.position.y = 0.001;
    const cube = ed.create('box', { name: t('n.box'), params: { w: 1, h: 1, d: 1, round: 0.06 }, mat: { color: '#5b9dff', rough: 0.35, clearcoat: 0.4 } });
    cube.position.set(0, 0.5, 0);
    const sun = ed.create('sun', { name: t('n.sun') });
    sun.position.set(-5, 8, 3);
    const cam = ed.create('camera', { name: t('n.camera') });
    cam.position.set(5.2, 3.2, 6.4);
    (withCube ? [floor, cube, sun, cam] : [floor, sun, cam]).forEach(o => ed.root.add(o));
    sun.updateMatrixWorld(true); sun.lookAt(0, 0, 0);
    cam.updateMatrixWorld(true); cam.lookAt(0, 0.5, 0);
    ed.render.camera = cam.userData.s3d.id;
    ed._muted--;
    ed.filePath = null; ed.fileName = null;
    ed.applyWorld();
    ed.setFrame(0, { force: true });
    ed.select(withCube ? [cube] : []);
    ed.emit('hierarchy');
    ed.resetHistory();
    ed.setDirty(false);
    this.viewport.camera.position.set(7, 5, 9);
    this.viewport.orbit.target.set(0, 0.6, 0);
    this.viewport.orbit.update();
    this.timeline.fit();
  }

  /** fresh scene for the tutorial (asks to save first) */
  async tutorialScene() {
    if (!(await this.confirmDiscard())) return false;
    this.editor.loadProject({ format: 'slaxx3d', objects: [] });
    this.defaultScene(false);
    this.editor.anim.end = this.editor.anim.fps * 8;
    this.editor.emit('frame', 0);
    this.timeline.fit();
    this.updateTitle();
    return true;
  }

  /* ---------------- commands ---------------- */
  async cmd(c) {
    const ed = this.editor, sel = ed.selection, vp = this.viewport;
    switch (c) {
      case 'new': if (await this.confirmDiscard()) { ed.loadProject(JSON.parse(JSON.stringify({ format: 'slaxx3d', objects: [] }))); this.defaultScene(); this.updateTitle(); platform.autosave('clear'); } break;
      case 'open': return this.openDialog();
      case 'save': return this.save(false);
      case 'saveAs': return this.save(true);
      case 'import': return this.importDialog();
      case 'undo': { if (ed.undo() !== false) this.status(t('status.undo')); vp.attachGizmo(); break; }
      case 'redo': { if (ed.redo() !== false) this.status(t('status.redo')); vp.attachGizmo(); break; }
      case 'delete': if (sel.length) {
        const hadCam = sel.some(o => { let c = false; o.traverse(x => { if (x.userData.s3d && x.userData.s3d.type === 'camera') c = true; }); return c; });
        // deleting a skeleton keeps the model that hangs on it
        for (const o of sel.slice()) if (isRig(o)) unbindRig(ed, o);
        ed.remove(ed.selection.slice());
        ed.commit('delete'); this.status(t('status.deleted'));
        if (hadCam && !ed.cameras().length) this.askNewCamera();
      } break;
      case 'bindRig': { const r = sel[0] && rigOf(sel[0]); if (r) bindDialog(this, r); break; }
      case 'rigAnim': { const r = sel[0] && (rigOf(sel[0]) || (sel[0].userData.s3d.skin && ed.find(sel[0].userData.s3d.skin.rig))); if (r) animDialog(this, r); break; }
      case 'duplicate': if (sel.length) { const d = ed.duplicate(sel.slice()); ed.select(d); ed.commit('duplicate'); this.status(t('status.duplicated')); } break;
      case 'group': if (sel.length) { const g = ed.group(sel.slice(), ed.uniqueName(t('n.group'))); ed.select([g]); ed.commit('group'); this.status(t('status.grouped')); } break;
      case 'ungroup': {
        const g = ed.primary;
        if (g && g.userData.s3d.type === 'group') { const kids = ed.ungroup(g); ed.select(kids); ed.commit('ungroup'); }
        break;
      }
      case 'joint': case 'jointTop': case 'jointBottom': {
        const where = c === 'jointTop' ? 'top' : c === 'jointBottom' ? 'bottom' : 'center';
        if (!sel.length) { this.addObject('joint'); break; }
        const j = ed.addJoint(sel.slice(), where, ed.uniqueName(t('n.joint')));
        ed.select([j]); ed.commit('joint');
        this.setTool('rotate');
        this.status(t('status.joint'));
        break;
      }
      case 'union': case 'subtract': case 'intersect': return this.boolean(c);
      case 'key': if (sel.length) { ed.keyObjects(sel); ed.commit('key'); toast(t('msg.keySet', { f: ed.anim.frame })); } else { ed.keyWorld(); ed.commit('worldkey'); toast(t('msg.worldKeySet', { f: ed.anim.frame })); } break;
      case 'unkey': if (sel.length && ed.unkeyObjects(sel)) { ed.commit('unkey'); ed.evaluate(); } break;
      case 'focus': vp.frameObjects(sel); break;
      case 'selectAll': ed.select(ed.root.children.filter(isS3D)); break;
      case 'deselect': ed.select([]); break;
      case 'hide': if (sel.length) { const b = new Map(sel.map(o => [o, captureObject(o)])); sel.forEach(o => { o.visible = !o.visible; }); ed.autoKey(sel, b); ed.commit('hide'); ed.emit('hierarchy'); } break;
      case 'rename': this.outliner.renameSelected(); break;
      case 'ground': this.dropToGround(sel); break;
      case 'play': this.timeline.toggle(); break;
      case 'renderImage': imageDialog(this); break;
      case 'renderVideo': videoDialog(this); break;
      case 'help': helpDialog(this); break;
      case 'campath': cameraPathDialog(this); break;
      case 'motion': motionDialog(this); break;
      case 'library': libraryDialog(this); break;
      case 'tutorial': this.tutorialChooser(); break;
    }
    this.updateToolbar();
  }

  boolean(op) {
    const ed = this.editor;
    const meshes = ed.selection.filter(o => MESH_TYPES.has(o.userData.s3d.type));
    if (meshes.length < 2) { toast(t('insp.needMeshes'), 'err'); return; }
    if (meshes.some(o => o.isSkinnedMesh)) { toast(t('rig.noBool'), 'err', 4000); return; }
    // base = primary if it is a mesh (for subtract: base minus the others)
    const base = MESH_TYPES.has(ed.primary.userData.s3d.type) ? ed.primary : meshes[0];
    const order = [base, ...meshes.filter(m => m !== base)];
    this.status(t('status.computing'));
    try {
      const { geometry, center } = booleanOp(order, op);
      if (!geometry.attributes.position || !geometry.attributes.position.count) { toast(t('msg.boolEmpty'), 'err'); return; }
      const gid = ed.addGeometry(geometry);
      const name = ed.uniqueName(base.name || t('n.mesh'));
      const obj = ed.create('mesh', { name, geo: gid, mat: JSON.parse(JSON.stringify(base.userData.s3d.mat)), cast: base.userData.s3d.cast, recv: base.userData.s3d.recv });
      const parent = base.parent;
      parent.updateMatrixWorld(true);
      obj.position.copy(parent.worldToLocal(center.clone()));
      const pq = new THREE.Quaternion(); parent.getWorldQuaternion(pq);
      obj.quaternion.copy(pq.invert());
      const ps = new THREE.Vector3(); parent.getWorldScale(ps);
      obj.scale.set(1 / ps.x, 1 / ps.y, 1 / ps.z);
      parent.add(obj);
      ed.remove(order);
      ed.add(obj, parent === ed.root ? null : parent);
      ed.select([obj]);
      ed.commit(op);
      this.status(t('status.bool.' + op));
    } catch (e) {
      console.error(e);
      toast(t('msg.boolFail') + ' ' + (e.message || ''), 'err', 4000);
    }
  }

  dropToGround(objs) {
    const ed = this.editor;
    if (!objs.length) return;
    const before = new Map(objs.map(o => [o, captureObject(o)]));
    for (const o of objs) {
      const box = new THREE.Box3().setFromObject(o);
      if (box.isEmpty()) continue;
      const wp = o.getWorldPosition(new THREE.Vector3());
      wp.y -= box.min.y;
      o.parent.updateMatrixWorld(true);
      o.position.copy(o.parent.worldToLocal(wp));
    }
    ed.autoKey(objs, before);
    ed.commit('ground');
    ed.emit('transform');
    this.viewport.needsRender = true;
  }

  contextMenu(x, y) {
    const ed = this.editor, n = ed.selection.length, p = ed.primary;
    const items = [];
    if (n) {
      items.push({ icon: 'focus', label: t('cmd.focus'), hint: 'F', action: () => this.cmd('focus') });
      items.push({ icon: 'key', label: t('insp.setKey'), hint: 'K', action: () => this.cmd('key') });
      items.push('-');
      items.push({ icon: 'duplicate', label: t('cmd.duplicate'), hint: 'Strg+D', action: () => this.cmd('duplicate') });
      items.push({ icon: 'group', label: t('cmd.group'), hint: 'Strg+G', action: () => this.cmd('group') });
      if (p && p.userData.s3d.type === 'group') items.push({ icon: 'ungroup', label: t('cmd.ungroup'), action: () => this.cmd('ungroup') });
      items.push({ icon: 'joint', label: t('cmd.joint'), hint: 'J', action: () => this.cmd('joint') });
      if (p && (rigOf(p) || p.userData.s3d.skin)) {
        if (rigOf(p)) items.push({ icon: 'link', label: t('rig.bind'), action: () => this.cmd('bindRig') });
        items.push({ icon: 'play', label: t('rig.anim'), action: () => this.cmd('rigAnim') });
      }
      if (ed.selection.filter(o => MESH_TYPES.has(o.userData.s3d.type)).length >= 2) {
        items.push({ icon: 'union', label: t('cmd.union'), action: () => this.cmd('union') });
        items.push({ icon: 'subtract', label: t('cmd.subtract'), action: () => this.cmd('subtract') });
        items.push({ icon: 'intersect', label: t('cmd.intersect'), action: () => this.cmd('intersect') });
      }
      items.push('-');
      if (p && p.userData.s3d.type === 'camera') items.push({ icon: 'camera', label: t('insp.makeActive'), action: () => { ed.render.camera = p.userData.s3d.id; ed.commit('activecam'); ed.emit('hierarchy'); } });
      items.push({ icon: 'plane', label: t('insp.toGround'), action: () => this.cmd('ground') });
      items.push({ icon: 'eyeOff', label: t('cmd.hide'), hint: 'H', action: () => this.cmd('hide') });
      items.push({ icon: 'text', label: t('cmd.rename'), hint: 'F2', action: () => this.cmd('rename') });
      items.push({ icon: 'trash', label: t('cmd.delete'), hint: 'Entf', action: () => this.cmd('delete') });
    } else {
      items.push({ title: t('ui.add') });
      for (const k of ['box', 'sphere', 'cylinder', 'plane', 'text']) items.push({ icon: PRIM[k].icon, label: t(typeNameKey(k)), action: () => this.addObject(k) });
      items.push({ icon: 'point', label: t('n.point'), action: () => this.addObject('point') });
      items.push('-', { icon: 'layers', label: t('lib.open'), action: () => this.cmd('library') }, { icon: 'import', label: t('cmd.import'), action: () => this.cmd('import') });
    }
    showMenu(x, y, items);
  }

  /* ---------------- viewport overlay ---------------- */
  buildViewportOverlay() {
    const vpEl = $('#viewport'), vp = this.viewport;
    const views = h('div', { class: 'glass' });
    const vbtn = (v, icn, key, k) => { const b = h('button', { class: 'ibtn', type: 'button', 'data-tip': t(key), 'data-key': k }); b.innerHTML = ic(icn).outerHTML; b.onclick = () => { if (!vp.setView(v)) toast(t('msg.noCamera'), 'err'); }; b.dataset.view = v; return b; };
    views.append(vbtn('front', 'front', 'view.front', '1'), vbtn('right', 'side', 'view.right', '3'), vbtn('top', 'top', 'view.top', '7'), vbtn('camera', 'camera', 'view.camera', '0'));
    const frame = h('button', { class: 'ibtn', type: 'button', 'data-tip': t('cmd.focusAll'), 'data-key': 'Home' }); frame.innerHTML = ic('focus').outerHTML;
    frame.onclick = () => vp.frameObjects(this.editor.selection.length ? this.editor.selection : null);
    views.append(frame);
    const opts = h('div', { class: 'glass' });
    const obtn = (k, icn, key) => { const b = h('button', { class: 'ibtn' + (vp.opts[k] ? ' active' : ''), type: 'button', 'data-tip': t(key) }); b.innerHTML = ic(icn).outerHTML; b.onclick = () => { vp.setOption(k, !vp.opts[k]); b.classList.toggle('active', vp.opts[k]); }; return b; };
    opts.append(obtn('grid', 'grid', 'vopt.grid'), obtn('shadows', 'shadow', 'vopt.shadows'), obtn('fog', 'fog', 'vopt.fog'), obtn('helpers', 'bulb', 'vopt.helpers'), obtn('wire', 'wire', 'vopt.wire'));
    const info = h('div', { class: 'glass vp-info' });
    this.vpInfo = info;
    const camBadge = h('div', { class: 'glass vp-cam-badge hidden' }, ic('camera'), h('span', {}));
    vpEl.append(h('div', { class: 'vp-overlay vp-tl' }, views), h('div', { class: 'vp-overlay vp-tr' }, opts), h('div', { class: 'vp-overlay vp-bl' }, info), camBadge,
      h('div', { class: 'vp-drop' }, t('ui.dropHere')));
    const updInfo = () => {
      const ed = this.editor;
      let tris = 0, n = 0;
      ed.forEachObject(o => { n++; if (o.isMesh) { const g = o.geometry; tris += g.index ? g.index.count / 3 : g.attributes.position.count / 3; } });
      info.innerHTML = '';
      info.append(h('span', {}, t('vp.objects') + ' ', h('b', {}, String(n))), h('span', {}, t('vp.tris') + ' ', h('b', {}, Math.round(tris).toLocaleString())),
        h('span', {}, t('vp.frame') + ' ', h('b', {}, String(ed.anim.frame))));
    };
    this.editor.on('hierarchy', updInfo); this.editor.on('frame', updInfo); updInfo();
    vp.addEventListener('view', () => {
      views.querySelectorAll('.ibtn').forEach(b => b.classList.toggle('active', b.dataset.view === vp.view));
      camBadge.classList.toggle('hidden', vp.view !== 'camera');
      const c = this.editor.activeCamera();
      camBadge.lastChild.textContent = t('vp.cameraView', { n: c ? c.name : '' });
    });
  }

  /* ---------------- status bar ---------------- */
  buildStatus() {
    const s = $('#status');
    this.statusMsg = h('div', { class: 'msg' });
    s.append(this.statusMsg, h('div', { html: t('status.hints') }), h('div', {}, 'Done by IT-DUMMKOPFEN'));
  }
  status(msg, kind = '') {
    this.statusMsg.textContent = msg;
    this.statusMsg.className = 'msg ' + kind;
    clearTimeout(this._stT);
    if (kind !== 'ok') this._stT = setTimeout(() => { this.statusMsg.textContent = ''; }, 6000);
  }

  setupSplitter() {
    const sp = $('#tlSplit');
    const saved = LS.get('tlh', 200);
    document.documentElement.style.setProperty('--tl-h', saved + 'px');
    sp.addEventListener('pointerdown', (e) => {
      sp.setPointerCapture(e.pointerId);
      const y0 = e.clientY, h0 = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--tl-h')) || 200;
      const mv = (ev) => { const v = Math.max(110, Math.min(innerHeight * 0.6, h0 - (ev.clientY - y0))); document.documentElement.style.setProperty('--tl-h', v + 'px'); };
      const up = () => { sp.removeEventListener('pointermove', mv); sp.removeEventListener('pointerup', up); LS.set('tlh', parseInt(getComputedStyle(document.documentElement).getPropertyValue('--tl-h'))); };
      sp.addEventListener('pointermove', mv); sp.addEventListener('pointerup', up);
    });
  }

  /* ---------------- keyboard ---------------- */
  setupKeys() {
    document.addEventListener('keydown', (e) => {
      if (document.querySelector('.modal-bg')) return;
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
      const ed = this.editor;
      const run = (c) => { e.preventDefault(); this.cmd(c); };
      if (mod) {
        if (k === 'z' && !e.shiftKey) return run('undo');
        if (k === 'y' || (k === 'z' && e.shiftKey)) return run('redo');
        if (k === 's') return run(e.shiftKey ? 'saveAs' : 'save');
        if (k === 'o') return run('open');
        if (k === 'n') return run('new');
        if (k === 'd') return run('duplicate');
        if (k === 'g') return run(e.shiftKey ? 'ungroup' : 'group');
        if (k === 'a') return run('selectAll');
        if (k === 'i') return run('import');
        if (e.key === 'F12') return run('renderVideo');
        return;
      }
      switch (e.key) {
        case 'Delete': case 'Backspace': return run('delete');
        case 'Escape': return run('deselect');
        case ' ': return run('play');
        case 'F1': return run('help');
        case 'F2': return run('rename');
        case 'F12': return run('renderImage');
        case 'Home': e.preventDefault(); return this.viewport.frameObjects(null);
        case 'ArrowLeft': e.preventDefault(); return e.shiftKey ? this.timeline.jumpKey(-1) : ed.setFrame(Math.max(0, ed.anim.frame - 1));
        case 'ArrowRight': e.preventDefault(); return e.shiftKey ? this.timeline.jumpKey(1) : ed.setFrame(ed.anim.frame + 1);
      }
      switch (k) {
        case 'w': return this.setTool('translate');
        case 'e': return this.setTool('rotate');
        case 'r': return this.setTool('scale');
        case 'x': this.viewport.setSnap(!this.viewport.snap); return this.updateToolbar();
        case 'y': return this.setPivotMode(!this.viewport.pivotMode);
        case 'f': return run('focus');
        case 'k': return run(e.altKey ? 'unkey' : 'key');
        case 'j': return run('joint');
        case 'h': return run('hide');
        case 'p': this.preview.show(!this.preview.visible); this.settings.preview = this.preview.visible; this.saveSettings(); return;
        case '1': return this.viewport.setView('front');
        case '3': return this.viewport.setView('right');
        case '7': return this.viewport.setView('top');
        case '0': if (!this.viewport.setView('camera')) toast(t('msg.noCamera'), 'err'); return;
        case '5': return this.viewport.setView('persp');
      }
    });
  }

  /* ---------------- drag & drop ---------------- */
  setupDrop() {
    const vp = $('#viewport'), ind = () => vp.querySelector('.vp-drop');
    let depth = 0;
    window.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); });
    window.addEventListener('drop', (e) => e.preventDefault());
    vp.addEventListener('dragenter', (e) => { if (e.dataTransfer.types.includes('Files')) { depth++; ind().classList.add('on'); } });
    vp.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) ind().classList.remove('on'); });
    vp.addEventListener('drop', async (e) => {
      depth = 0; ind().classList.remove('on');
      const files = [...e.dataTransfer.files];
      for (const f of files) {
        const name = f.name, ext = name.split('.').pop().toLowerCase();
        const data = new Uint8Array(await f.arrayBuffer());
        if (ext === 's3d') { const p = platform.pathForFile(f); await this.openBytes(data, name, p || null); }
        else if (['glb', 'gltf', 'obj', 'stl'].includes(ext)) await this.importBytes(name, data);
        else if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'].includes(ext)) await this.imagePlaneFromBytes(name, data);
      }
    });
  }

  /* ---------------- files ---------------- */
  async confirmDiscard() {
    const ed = this.editor;
    if (!ed.dirty) return true;
    const r = await platform.confirm({ type: 'warning', message: t('dlg.unsaved'), detail: t('dlg.unsavedDetail'), buttons: [t('dlg.save'), t('dlg.discard'), t('ui.cancel')] });
    if (r === 0) return await this.save(false);
    return r === 1;
  }

  async openDialog() {
    if (!(await this.confirmDiscard())) return;
    const f = await platform.openFile({ title: t('cmd.open'), filters: [{ name: 'Slaxx3D', extensions: ['s3d'] }], accept: '.s3d' });
    if (f) await this.openBytes(f.data, f.name, f.path);
  }
  async openPath(p) {
    if (!(await this.confirmDiscard())) return;
    try { const data = await platform.readPath(p); await this.openBytes(data, p.split(/[\\/]/).pop(), p); }
    catch (e) { toast(t('msg.openFail') + ' ' + e.message, 'err', 5000); }
  }
  async openBytes(data, name, path) {
    try {
      const proj = await decodeProject(data);
      this.editor.loadProject(proj);
      this.editor.filePath = path; this.editor.fileName = name;
      this.updateTitle();
      this.timeline.fit();
      this.viewport.frameObjects(null);
      this.status(t('status.opened', { n: name }), 'ok');
      platform.autosave('clear');
    } catch (e) {
      console.error(e);
      toast(t('msg.openFail') + ' ' + (e.message || ''), 'err', 5000);
    }
  }

  async save(as) {
    const ed = this.editor;
    let p = ed.filePath;
    if (as || !p || !platform.canWriteFiles) {
      p = await platform.saveDialog({ title: t('cmd.saveAs'), name: (ed.fileName || t('ui.untitled')).replace(/\.s3d$/i, '') + '.s3d', filters: [{ name: 'Slaxx3D', extensions: ['s3d'] }] });
      if (!p) return false;
      if (!/\.s3d$/i.test(p)) p += '.s3d';
    }
    try {
      const bytes = await encodeProject(ed.toProject(this.version));
      await platform.writeFile(p, bytes);
      if (!p.startsWith('browser:')) ed.filePath = p;
      ed.fileName = p.replace(/^browser:/, '').split(/[\\/]/).pop();
      ed.setDirty(false);
      this.updateTitle();
      this.status(t('status.saved', { n: ed.fileName }), 'ok');
      toast(t('status.saved', { n: ed.fileName }));
      platform.autosave('clear');
      return true;
    } catch (e) {
      console.error(e);
      toast(t('msg.saveFail') + ' ' + (e.message || ''), 'err', 5000);
      return false;
    }
  }

  async importDialog() {
    const f = await platform.openFile({ title: t('cmd.import'), filters: [{ name: '3D', extensions: ['glb', 'gltf', 'obj', 'stl'] }], accept: '.glb,.gltf,.obj,.stl' });
    if (f) await this.importBytes(f.name, f.data);
  }
  async importBytes(name, data) {
    const ed = this.editor;
    try {
      this.status(t('status.importing', { n: name }));
      const d = await importModel(name, data, ed);
      const obj = deserializeObject(d, ed.assets);
      ed.add(obj);
      ed.select([obj]);
      ed.commit('import');
      this.viewport.frameObjects([obj]);
      this.status(t('status.imported', { n: name }), 'ok');
    } catch (e) {
      console.error(e);
      toast(t('msg.importFail') + ' ' + (e.message || ''), 'err', 5000);
    }
  }

  async readImageAsDataURL(data, name) {
    const blob = new Blob([data]);
    const url = URL.createObjectURL(blob);
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const max = 2048, sc = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    const png = /\.(png|gif|webp)$/i.test(name);
    return { url: c.toDataURL(png ? 'image/png' : 'image/jpeg', 0.92), w: img.width, h: img.height };
  }
  async loadTextureImage(cb) {
    const f = await platform.openFile({ title: t('mat.loadImage'), filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'] }], accept: 'image/*' });
    if (!f) return;
    const im = await this.readImageAsDataURL(f.data, f.name);
    cb(this.editor.addTexture(f.name, im.url));
  }
  async importImagePlane() {
    const f = await platform.openFile({ title: t('add.imagePlane'), filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'] }], accept: 'image/*' });
    if (f) await this.imagePlaneFromBytes(f.name, f.data);
  }
  async imagePlaneFromBytes(name, data) {
    const ed = this.editor;
    const im = await this.readImageAsDataURL(data, name);
    const id = ed.addTexture(name, im.url);
    const w = 2, hgt = 2 * im.h / im.w;
    const obj = this.addObject('plane', { params: { w, d: hgt }, mat: { color: '#ffffff', map: id, rough: 0.6, double: true } });
    obj.name = ed.uniqueName(name.replace(/\.[^.]+$/, ''));
    obj.rotation.x = 90 * DEG;
    obj.position.y = hgt / 2;
    ed.updateObj(obj);
    ed.emit('hierarchy');
    ed.commit('imageplane');
  }

  /* ---------------- autosave / restore ---------------- */
  async autosave() {
    const ed = this.editor;
    if (!ed.dirty || !platform.electron || this.busy) return;
    try { const proj = ed.toProject(this.version); proj._filePath = ed.filePath; proj._fileName = ed.fileName; await platform.autosave('write', await encodeProject(proj)); } catch (e) { /* ignore */ }
  }
  async stashForReload() {
    const ed = this.editor;
    const proj = ed.toProject(this.version);
    Object.assign(proj, { _filePath: ed.filePath, _fileName: ed.fileName, _dirty: ed.dirty, _reload: true, _frame: ed.anim.frame });
    const bytes = await encodeProject(proj);
    if (platform.electron) await platform.autosave('write', bytes);
    else { try { sessionStorage.setItem('slaxx3d.reload', btoa(String.fromCharCode(...bytes))); } catch (e) { /* too big */ } }
  }
  async tryRestore() {
    let bytes = null;
    try {
      const s = sessionStorage.getItem('slaxx3d.reload');
      if (s) { sessionStorage.removeItem('slaxx3d.reload'); bytes = Uint8Array.from(atob(s), c => c.charCodeAt(0)); }
    } catch (e) { /* */ }
    if (!bytes && platform.electron) bytes = await platform.autosave('read');
    if (!bytes) return false;
    try {
      const proj = await decodeProject(bytes);
      if (!proj._reload) {
        const r = await platform.confirm({ type: 'question', message: t('dlg.restore'), detail: t('dlg.restoreDetail'), buttons: [t('dlg.restoreYes'), t('dlg.restoreNo')] });
        if (r !== 0) { platform.autosave('clear'); return false; }
      }
      this.editor.loadProject(proj);
      this.editor.filePath = proj._filePath || null; this.editor.fileName = proj._fileName || null;
      this.editor.setDirty(proj._reload ? !!proj._dirty : true);
      if (proj._frame) this.editor.setFrame(proj._frame);
      platform.autosave('clear');
      this.timeline.fit();
      this.viewport.frameObjects(null);
      return true;
    } catch (e) { platform.autosave('clear'); return false; }
  }

  async requestClose() {
    if (await this.confirmDiscard()) { platform.autosave('clear'); platform.closeNow(); }
  }

  /* ---------------- smoke test (CI) ---------------- */
  async smoke(dir) {
    const steps = [];
    const ed = this.editor;
    const sep = dir.includes('\\') ? '\\' : '/';
    try {
      const s = this.addObject('sphere'); steps.push('add');
      s.position.x = 2;
      ed.select([s]);
      this.cmd('joint'); steps.push('joint');
      ed.setFrame(10); ed.primary.rotation.x = 0.8; ed.keyObjects([ed.primary]); ed.setFrame(0); ed.keyObjects([ed.primary]); steps.push('keys');
      const a = this.addObject('box'); const b = this.addObject('cylinder'); b.position.x += 0.4;
      ed.select([a, b]); this.boolean('subtract'); steps.push('csg');
      ed.world.bg.mode = 'sky'; ed.world.fog.mode = 'linear'; ed.applyWorld(); steps.push('world');
      {
        // skeleton: one-piece model (soft) + mocap clip loaded through the app protocol
        const rigs = await import('./core/rigs.js');
        const body = this.addObject('capsule', { params: { r: 0.2, len: 1.2 } }); body.position.set(-2, 0.8, 0);
        const rig = this.addRig('human'); rigs.fitRig(ed, rig, [body]);
        const r = rigs.bindRig(ed, rig, [body], 'skin');
        const clip = await rigs.loadClip('human', 'walk');
        const end = rigs.applyClip(ed, rig, clip, { start: 0, repeat: 1 });
        ed.setFrame(5); steps.push('rig:' + r.skin + ':' + end);
      }
      const fr = new FrameRenderer(ed);
      const img = await fr.render({ width: 320, height: 180, engine: 'realtime', stereo: { mode: 'anaglyph-rc', eyeSep: 0.06 } });
      await platform.writeFile(dir + sep + 'smoke.png', await pixelsToPNG(img)); steps.push('png');
      const id = await platform.op('videoStart', { path: dir + sep + 'smoke.mp4', width: 320, height: 180, fps: 25, crf: 28, preset: 'veryfast' });
      for (let f = 0; f <= 10; f++) {
        ed.setFrame(f);
        const im = await fr.render({ width: 320, height: 180, engine: 'realtime' });
        await platform.op('videoFrame', id, im.data);
      }
      await platform.op('videoFinish', id); steps.push('mp4');
      try {
        const pt = await fr.render({ width: 160, height: 90, engine: 'pathtracer', samples: 4 });
        steps.push('pathtracer:' + (pt && pt.data.length));
      } catch (e) { steps.push('pathtracer-skipped:' + e.message); }
      fr.dispose();
      const bytes = await encodeProject(ed.toProject(this.version));
      await platform.writeFile(dir + sep + 'smoke.s3d', bytes);
      const back = await decodeProject(bytes);
      ed.loadProject(back); steps.push('reload:' + ed.objects().length);
      return { ok: true, steps };
    } catch (e) {
      return { ok: false, steps, error: String(e && e.stack || e) };
    }
  }
}

const app = new App();
window.Slaxx3D = { app, ready: false, smoke: (dir) => app.smoke(dir) };
app.init().catch(e => { console.error(e); document.body.append(h('pre', { style: { color: '#ff5d6c', padding: '20px', position: 'fixed', top: '60px', left: '20px', zIndex: 5000, background: '#000c', whiteSpace: 'pre-wrap' } }, 'Slaxx3D start error:\n' + (e.stack || e))); });
