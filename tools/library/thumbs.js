/* Slaxx3D – renders the library preview images (needs the dev server + Playwright/Chrome).
   Usage: node tools/devserver.js & node tools/library/thumbs.js [chrome path]   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
'use strict';
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const ROOT = path.join(__dirname, '..', '..');
(async () => {
  const b = await chromium.launch({ executablePath: process.argv[2] || undefined, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  p.on('console', m => { if (m.type() === 'error') console.log('page:', m.text()); });
  await p.goto('http://localhost:5173/ui/index.html');
  await p.waitForFunction(() => window.Slaxx3D && window.Slaxx3D.ready, null, { timeout: 60000 });
  const res = await p.evaluate(async (root) => {
    const THREE = await import('three');
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const { platform } = await import('/ui/js/platform.js');
    const cat = await (await fetch('/ui/library/catalog.json')).json();
    const S = 192;
    const canvas = document.createElement('canvas');
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setSize(S, S, false); r.setPixelRatio(1);
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.1;
    r.setClearColor(0, 0);
    const scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(r);
    const envScene = new THREE.Scene();
    const sph = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true }));
    const cols = []; const pos = sph.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / 10; const c = new THREE.Color(0x9fb4d6).lerp(new THREE.Color(0xffffff), (y + 1) / 2); cols.push(c.r, c.g, c.b); }
    sph.geometry.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    envScene.add(sph);
    scene.environment = pm.fromScene(envScene).texture;
    const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(3, 5, 4); scene.add(key);
    scene.add(new THREE.AmbientLight(0xffffff, 0.3));
    const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 1000);
    const loader = new GLTFLoader();
    let n = 0, fail = [];
    for (const it of cat.items) {
      try {
        const g = await loader.loadAsync('/ui/library/' + it.file.split('/').map(encodeURIComponent).join('/'));
        const m = g.scene;
        scene.add(m);
        m.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(m);
        const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
        const rad = Math.max(0.01, size.length() / 2);
        const d = rad / Math.sin(15 * Math.PI / 180);
        cam.position.copy(c).add(new THREE.Vector3(1, 0.75, 1.15).normalize().multiplyScalar(d));
        cam.near = d / 50; cam.far = d * 10; cam.updateProjectionMatrix();
        cam.lookAt(c);
        r.render(scene, cam);
        const url = canvas.toDataURL('image/webp', 0.82);
        const bin = Uint8Array.from(atob(url.split(',')[1]), ch => ch.charCodeAt(0));
        await platform.writeFile(root + '/src/renderer/library/thumbs/' + it.file.replace(/\.[^/]+$/, '') + '.webp', bin);
        scene.remove(m);
        m.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(mm => { for (const k in mm) if (mm[k] && mm[k].isTexture) mm[k].dispose(); mm.dispose(); }); });
        n++;
      } catch (e) { fail.push(it.file + ': ' + e.message); }
    }
    return { n, fail };
  }, ROOT);
  console.log(JSON.stringify(res, null, 1));
  await b.close();
})();
