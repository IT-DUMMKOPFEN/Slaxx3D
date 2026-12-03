/* Slaxx3D – 3D viewport: realtime rendering, orbit camera, picking, transform gizmo, views.
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { createRenderer } from '../render/engine.js';
import { isS3D, LAYER_EDITOR, DEG } from '../core/objects.js';
import { captureObject, clampJoint } from '../core/animation.js';

export class Viewport extends EventTarget {
  constructor(editor, container) {
    super();
    this.editor = editor;
    this.container = container;
    this.canvas = container.querySelector('canvas.vp');
    this.renderer = createRenderer(this.canvas);
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.05, 5000);
    this.camera.position.set(7, 5, 9);
    this.camera.layers.enable(LAYER_EDITOR);
    this.overlay = new THREE.Scene();
    this.view = 'persp';
    this.opts = { grid: true, shadows: true, fog: true, helpers: true, wire: false };
    this.needsRender = true;
    this.renderAspect = 16 / 9;

    // grid + axes
    this.grid = new THREE.Group();
    const g1 = new THREE.GridHelper(60, 60, 0x2b4a7c, 0x1a2d50);
    g1.material.transparent = true; g1.material.opacity = 0.55;
    const g2 = new THREE.GridHelper(60, 12, 0x3b5f99, 0x3b5f99);
    g2.material.transparent = true; g2.material.opacity = 0.5;
    const ax = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-30, 0, 0), new THREE.Vector3(30, 0, 0), new THREE.Vector3(0, 0, -30), new THREE.Vector3(0, 0, 30)]);
    ax.setAttribute('color', new THREE.Float32BufferAttribute([1, .35, .4, 1, .35, .4, .35, .55, 1, .35, .55, 1], 3));
    const axl = new THREE.LineSegments(ax, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: .8 }));
    axl.position.y = 0.002;
    this.grid.add(g1, g2, axl);
    this.overlay.add(this.grid);

    // selection boxes
    this.selBoxes = new THREE.Group();
    this.overlay.add(this.selBoxes);

    // controls
    this.orbit = new OrbitControls(this.camera, this.canvas);
    this.orbit.target.set(0, 0.6, 0);
    this.orbit.enableDamping = true;
    this.orbit.dampingFactor = 0.12;
    this.orbit.screenSpacePanning = true;
    this.orbit.zoomToCursor = true;
    this.orbit.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.PAN };
    this.orbit.addEventListener('change', () => { this.needsRender = true; });
    this.orbit.update();

    this.gizmo = new TransformControls(this.camera, this.canvas);
    this.gizmo.setSize(0.9);
    this.gizmoHelper = this.gizmo.getHelper();
    this.overlay.add(this.gizmoHelper);
    this.proxy = new THREE.Object3D();
    this.overlay.add(this.proxy);
    this.mode = 'translate';
    this.space = 'world';
    this.snap = false;
    this.pivotMode = false;
    this._setupGizmo();
    this._setupPicking();

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.resize();

    const mark = () => { this.needsRender = true; };
    for (const ev of ['hierarchy', 'object', 'world', 'frame', 'animated', 'keys']) editor.on(ev, mark);
    editor.on('select', () => { this.attachGizmo(); this.needsRender = true; });

    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }

  resize() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.needsRender = true;
  }

  /* ---------------- gizmo ---------------- */
  _setupGizmo() {
    const g = this.gizmo, ed = this.editor;
    let before = null, startProxy = null, startWorld = null, kidsWorld = null;
    g.addEventListener('dragging-changed', (e) => {
      this.orbit.enabled = !e.value && this.view !== 'camera';
      if (e.value) {
        before = new Map(ed.selection.map(o => [o, captureObject(o)]));
        this.proxy.updateMatrixWorld(true);
        startProxy = this.proxy.matrixWorld.clone();
        startWorld = new Map(ed.selection.map(o => { o.updateMatrixWorld(true); return [o, o.matrixWorld.clone()]; }));
        const p = ed.primary;
        kidsWorld = this.pivotMode && p ? p.children.filter(isS3D).map(k => { k.updateMatrixWorld(true); return [k, k.matrixWorld.clone()]; }) : null;
        this.emit('dragstart');
      } else {
        const objs = ed.selection.slice();
        if (this.pivotMode && kidsWorld) kidsWorld.forEach(([k]) => objs.push(k));
        ed.autoKey(objs, before);
        ed.commit('transform');
        before = null;
        this.emit('dragend');
        ed.emit('transform');
      }
    });
    g.addEventListener('objectChange', () => {
      const sel = ed.selection;
      if (g.object === this.proxy && startProxy) {
        this.proxy.updateMatrixWorld(true);
        const delta = this.proxy.matrixWorld.clone().multiply(startProxy.clone().invert());
        for (const o of sel) {
          const wm = delta.clone().multiply(startWorld.get(o));
          o.parent.updateMatrixWorld(true);
          const lm = o.parent.matrixWorld.clone().invert().multiply(wm);
          lm.decompose(o.position, o.quaternion, o.scale);
        }
      }
      const p = ed.primary;
      if (p && p.userData.s3d.type === 'joint' && !this.pivotMode) clampJoint(p);
      if (this.pivotMode && kidsWorld && p) {
        p.updateMatrixWorld(true);
        const inv = p.matrixWorld.clone().invert();
        for (const [k, m] of kidsWorld) { inv.clone().multiply(m).decompose(k.position, k.quaternion, k.scale); }
      }
      ed.applyLookAt();
      this.needsRender = true;
      ed.emit('transform');
    });
  }

  setMode(m) { this.mode = m; this.gizmo.setMode(m); this.attachGizmo(); this.needsRender = true; }
  setSpace(s) { this.space = s; this.gizmo.setSpace(s); this.needsRender = true; }
  setSnap(on) {
    this.snap = on;
    this.gizmo.setTranslationSnap(on ? 0.25 : null);
    this.gizmo.setRotationSnap(on ? 15 * DEG : null);
    this.gizmo.setScaleSnap(on ? 0.1 : null);
  }
  setPivotMode(on) { this.pivotMode = on; this.attachGizmo(); }

  attachGizmo() {
    const ed = this.editor, sel = ed.selection.filter(o => !o.userData.s3d.locked);
    const g = this.gizmo;
    g.showX = g.showY = g.showZ = true;
    g.enabled = true;
    if (!sel.length) { g.detach(); this._updateSelBoxes(); return; }
    if (sel.length === 1) {
      const o = sel[0], s = o.userData.s3d;
      g.attach(o);
      if (s.type === 'joint' && this.mode === 'rotate' && !this.pivotMode) {
        const j = s.joint;
        if (j.kind === 'fixed') g.enabled = false;
        if (j.kind === 'hinge') { g.showX = j.axis === 'x'; g.showY = j.axis === 'y'; g.showZ = j.axis === 'z'; g.setSpace('local'); }
      } else g.setSpace(this.space);
      if (this.pivotMode && this.mode === 'scale') g.enabled = false;
    } else {
      const box = new THREE.Box3();
      sel.forEach(o => box.expandByObject(o));
      if (box.isEmpty()) sel.forEach(o => box.expandByPoint(o.getWorldPosition(new THREE.Vector3())));
      box.getCenter(this.proxy.position);
      this.proxy.quaternion.identity(); this.proxy.scale.set(1, 1, 1);
      this.proxy.updateMatrixWorld(true);
      g.setSpace('world');
      g.attach(this.proxy);
    }
    this._updateSelBoxes();
  }

  _updateSelBoxes() {
    for (const c of this.selBoxes.children.slice()) { this.selBoxes.remove(c); c.geometry.dispose(); }
    const ed = this.editor;
    for (const o of ed.selection) {
      const s = o.userData.s3d;
      if (['sun', 'point', 'spot', 'area', 'hemi', 'camera', 'joint'].includes(s.type)) continue;
      const b = new THREE.Box3Helper(new THREE.Box3(), o === ed.primary ? 0x7fc4ff : 0x3b8cff);
      b.material.transparent = true; b.material.opacity = 0.9; b.material.depthTest = false;
      b.userData.target = o;
      this.selBoxes.add(b);
    }
  }
  _refreshSelBoxes() {
    for (const b of this.selBoxes.children) {
      const o = b.userData.target;
      b.box.makeEmpty();
      o.updateMatrixWorld(true);
      const js = o.userData.s3d && o.userData.s3d.joint;
      if (js && js.tip) {
        // a bone of a skeleton: only the bone itself
        b.box.expandByPoint(new THREE.Vector3().setFromMatrixPosition(o.matrixWorld));
        b.box.expandByPoint(new THREE.Vector3().fromArray(js.tip).applyMatrix4(o.matrixWorld));
        const sc = new THREE.Vector3(); o.getWorldScale(sc);
        b.box.expandByScalar(0.02 * sc.x);
      } else o.traverse(c => { if (c.isMesh && !c.userData.editorOnly) { if (c.isSkinnedMesh) c.boundingBox = null; b.box.expandByObject(c); } });
      if (b.box.isEmpty()) b.box.setFromCenterAndSize(o.getWorldPosition(new THREE.Vector3()), new THREE.Vector3(0.3, 0.3, 0.3));
      b.visible = o.visible;
    }
  }

  /* ---------------- picking ---------------- */
  _setupPicking() {
    const ray = new THREE.Raycaster();
    ray.layers.enableAll();
    let down = null;
    this.canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, b: e.button }; this.canvas.focus(); });
    this.canvas.addEventListener('pointermove', (e) => {
      // leaving the camera view by dragging the view
      if (down && this.view === 'camera' && !this.gizmo.dragging && !this.gizmo.axis && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) this.setView('persp', false);
    });
    this.canvas.addEventListener('pointerup', (e) => {
      if (!down || down.b !== 0) { down = null; return; }
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4;
      down = null;
      if (moved || this.gizmo.dragging || this.gizmo.axis) return;
      const obj = this.pick(e.clientX, e.clientY, ray);
      const ed = this.editor;
      if (e.shiftKey || e.ctrlKey || e.metaKey) { if (obj) ed.select([obj], 'toggle'); }
      else ed.select(obj ? [obj] : []);
    });
    this.canvas.addEventListener('dblclick', (e) => {
      const obj = this.pick(e.clientX, e.clientY, ray);
      if (obj) { this.frameObjects([obj]); }
    });
    this.canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (this._rightMoved) return;
      const obj = this.pick(e.clientX, e.clientY, ray);
      if (obj && !this.editor.selection.includes(obj)) this.editor.select([obj]);
      this.emit('contextmenu', { x: e.clientX, y: e.clientY, obj });
    });
    let rdown = null;
    this.canvas.addEventListener('pointerdown', (e) => { if (e.button === 2) { rdown = [e.clientX, e.clientY]; this._rightMoved = false; } });
    this.canvas.addEventListener('pointermove', (e) => { if (rdown && Math.hypot(e.clientX - rdown[0], e.clientY - rdown[1]) > 4) this._rightMoved = true; });
    this.canvas.addEventListener('pointerup', (e) => { if (e.button === 2) rdown = null; });
  }

  pick(cx, cy, ray = new THREE.Raycaster()) {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.layers.enableAll();
    ray.setFromCamera(ndc, this.activeViewCamera());
    const hits = ray.intersectObjects(this.editor.root.children, true);
    const okVis = (o) => { let vis = o.visible; o.traverseAncestors(a => { if (!a.visible) vis = false; }); return vis; };
    // skeleton bones are drawn through the model → they win when hit
    if (this.opts.helpers) for (const hit of hits) {
      if (!hit.object.userData.isBone || hit.object.isLine || !okVis(hit.object)) continue;
      let o = hit.object; while (o && !isS3D(o)) o = o.parent;
      if (o && !o.userData.s3d.locked) return o;
    }
    for (const hit of hits) {
      let o = hit.object;
      if (!o.visible) continue;
      let vis = true; o.traverseAncestors(a => { if (!a.visible) vis = false; });
      if (!vis) continue;
      if (o.isLine && !o.userData.editorOnly) continue;
      while (o && !isS3D(o)) o = o.parent;
      if (!o || o.userData.s3d.locked) continue;
      if (!this.opts.helpers && hit.object.userData.editorOnly) continue;
      return o;
    }
    return null;
  }

  /* ---------------- views ---------------- */
  activeViewCamera() {
    if (this.view === 'camera') {
      if (!this._camView) { this._camView = new THREE.PerspectiveCamera(); this._camView.layers.enable(LAYER_EDITOR); }
      const src = this.editor.activeCamera();
      if (src) {
        src.updateMatrixWorld(true);
        const c = this._camView;
        c.fov = src.fov; c.near = src.near; c.far = src.far; c.aspect = this.renderAspect;
        src.matrixWorld.decompose(c.position, c.quaternion, c.scale); c.scale.set(1, 1, 1);
        c.updateProjectionMatrix(); c.updateMatrixWorld(true);
        c.layers.disable(LAYER_EDITOR);
        return c;
      }
      // the scene camera is gone → back to the free view (otherwise the picture would be squeezed into the letterbox)
      this.view = 'persp';
      this.orbit.enabled = true;
      this.camera.fov = 45; this.camera.updateProjectionMatrix();
      this.emit && this.emit('view', 'persp');
    }
    return this.camera;
  }

  setView(v, animate = true) {
    if (v === 'camera' && !this.editor.activeCamera()) return false;
    if (v === 'camera' && this.view !== 'camera') {
      // start orbiting later from the camera's point of view
      const src = this.editor.activeCamera();
      src.updateMatrixWorld(true);
      const p = new THREE.Vector3().setFromMatrixPosition(src.matrixWorld);
      const dir = new THREE.Vector3(0, 0, -1).transformDirection(src.matrixWorld);
      const dist = Math.max(2, p.distanceTo(this.orbit.target));
      this.camera.position.copy(p); this.orbit.target.copy(p.clone().add(dir.multiplyScalar(dist)));
      this.camera.fov = src.fov; this.camera.updateProjectionMatrix();
      this.orbit.update();
    }
    if (v !== 'camera' && this.view === 'camera') { this.camera.fov = 45; this.camera.updateProjectionMatrix(); }
    this.view = v;
    this.orbit.enabled = v !== 'camera';
    this.gizmo.camera = this.activeViewCamera();
    if (v !== 'camera' && v !== 'persp') {
      const t = this.orbit.target.clone();
      const d = Math.max(6, this.camera.position.distanceTo(t));
      const dir = { front: [0, 0, 1], back: [0, 0, -1], right: [1, 0, 0], left: [-1, 0, 0], top: [0, 1, 0.0001] }[v];
      const to = t.clone().add(new THREE.Vector3(...dir).multiplyScalar(d));
      this._animateCamera(to, t, animate);
      this.view = 'persp';
    }
    this.emit('view', this.view);
    this.needsRender = true;
    return true;
  }

  _animateCamera(toPos, toTarget, animate = true) {
    const fromPos = this.camera.position.clone(), fromT = this.orbit.target.clone();
    if (!animate) { this.camera.position.copy(toPos); this.orbit.target.copy(toTarget); this.orbit.update(); return; }
    const t0 = performance.now(), dur = 350;
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      this.camera.position.lerpVectors(fromPos, toPos, e);
      this.orbit.target.lerpVectors(fromT, toTarget, e);
      this.orbit.update();
      this.needsRender = true;
      if (k < 1) requestAnimationFrame(step);
    };
    step();
  }

  frameObjects(objs) {
    const box = new THREE.Box3();
    (objs && objs.length ? objs : this.editor.root.children.filter(isS3D)).forEach(o => box.expandByObject(o));
    if (box.isEmpty()) box.setFromCenterAndSize(new THREE.Vector3(0, 0.5, 0), new THREE.Vector3(2, 2, 2));
    const c = box.getCenter(new THREE.Vector3());
    const r = Math.max(0.5, box.getSize(new THREE.Vector3()).length() / 2);
    const dist = r / Math.sin(this.camera.fov * DEG / 2) * 1.1;
    const dir = this.camera.position.clone().sub(this.orbit.target).normalize();
    if (this.view === 'camera') this.setView('persp', false);
    this._animateCamera(c.clone().add(dir.multiplyScalar(dist)), c);
  }

  /** puts the scene camera at the current view */
  cameraFromView(camObj) {
    this.camera.updateMatrixWorld(true);
    const wp = new THREE.Vector3(), wq = new THREE.Quaternion(), ws = new THREE.Vector3();
    this.camera.matrixWorld.decompose(wp, wq, ws);
    camObj.parent.updateMatrixWorld(true);
    const inv = camObj.parent.matrixWorld.clone().invert();
    const m = new THREE.Matrix4().compose(wp, wq, new THREE.Vector3(1, 1, 1)).premultiply(inv);
    m.decompose(camObj.position, camObj.quaternion, ws);
  }

  setOption(k, v) {
    this.opts[k] = v;
    if (k === 'helpers') { if (v) this.camera.layers.enable(LAYER_EDITOR); else this.camera.layers.disable(LAYER_EDITOR); }
    this.needsRender = true;
  }

  /* ---------------- render loop ---------------- */
  _loop() {
    requestAnimationFrame(this._loop);
    const damp = this.orbit.update();
    if (!this.needsRender && !damp && !this.gizmo.dragging && !this.alwaysRender) return;
    this.needsRender = false;
    this.renderNow();
    this.emit('rendered');
  }

  renderNow() {
    const ed = this.editor, r = this.renderer, scene = ed.scene;
    const cam = this.activeViewCamera();
    this.gizmo.camera = cam;
    this.grid.visible = this.opts.grid && this.view !== 'camera';
    this._refreshSelBoxes();
    r.shadowMap.enabled = this.opts.shadows;
    const fog = scene.fog;
    if (!this.opts.fog) scene.fog = null;
    scene.overrideMaterial = this.opts.wire ? (this._wireMat || (this._wireMat = new THREE.MeshBasicMaterial({ color: 0x8fc0ff, wireframe: true }))) : null;
    ed.atmosphere.prepare(r);
    const W = this.canvas.width, H = this.canvas.height;
    r.setScissorTest(false);
    r.setViewport(0, 0, W / r.getPixelRatio(), H / r.getPixelRatio());
    r.autoClear = true;
    r.setClearColor(0x02060d, 1);
    if (this.view === 'camera') {
      // letterbox to the render aspect
      r.clear();
      const vw = W / r.getPixelRatio(), vh = H / r.getPixelRatio();
      let w = vw, hgt = vw / this.renderAspect;
      if (hgt > vh) { hgt = vh; w = vh * this.renderAspect; }
      const x = (vw - w) / 2, y = (vh - hgt) / 2;
      r.setViewport(x, y, w, hgt); r.setScissor(x, y, w, hgt); r.setScissorTest(true);
      r.autoClear = false;
      r.clear();
      r.render(scene, cam);
      this._letterbox = { x, y, w, h: hgt };
    } else {
      r.setClearColor(0x000000, 0);
      r.render(scene, cam);
      this._letterbox = null;
    }
    scene.overrideMaterial = null;
    scene.fog = fog;
    r.autoClear = false;
    const tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping;
    r.render(this.overlay, cam);
    r.toneMapping = tm;
    r.autoClear = true;
    r.setScissorTest(false);
  }
}
