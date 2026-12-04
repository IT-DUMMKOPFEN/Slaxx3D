/* Slaxx3D – generates the example scene examples/Stadt-im-All.s3d (city with outskirts, driving cars, flying cars, star sphere, spinning asteroids, 2-minute camera flight).
   Run it in the developer console of Slaxx3D started with tools/devserver.js (window.OUT = target path).
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
(async () => {
  const app = Slaxx3D.app, ed = app.editor, vp = app.viewport;
  app.tutorial.stop();
  const THREE = await import('three');
  const { importModelURL } = await import('/ui/js/core/io.js');
  const { deserializeObject, serializeObject, newId } = await import('/ui/js/core/objects.js');
  const { setKey, captureObject } = await import('/ui/js/core/animation.js');
  const { encodeProject } = await import('/ui/js/core/io.js');
  const { platform } = await import('/ui/js/platform.js');
  const DE = (window.LANG || 'de') === 'de';
  const L = (d, e) => DE ? d : e;

  // ---------- new empty scene ----------
  ed.remove(ed.root.children.filter(o => o.userData.s3d).slice());
  ed.keysClear && ed.keysClear();
  const FPS = 25, SEC = 120, END = FPS * SEC;
  Object.assign(ed.anim, { fps: FPS, start: 0, end: END, frame: 0 });

  let seed = 12345;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const R = (a, b) => a + (b - a) * rnd();

  // ---------- model cache (import once, then duplicate) ----------
  const proto = {};
  async function model(name, dir = 'city', ext = '.gltf') {
    const k = dir + '/' + name;
    if (!proto[k]) proto[k] = await importModelURL('library/' + k + ext, name, ed);
    const d = JSON.parse(JSON.stringify(proto[k]));
    const remap = (x) => { x.id = newId(); if (x.children) x.children.forEach(remap); };
    remap(d);
    const o = deserializeObject(d, ed.assets);
    ed.root.add(o);
    return o;
  }
  const put = (o, parent, x, y, z, ry = 0, s = 1) => {
    if (o.parent !== parent) { o.parent.remove(o); parent.add(o); }
    o.position.set(x, y, z); o.rotation.set(0, ry * Math.PI / 180, 0); o.scale.setScalar(s);
    return o;
  };
  const group = (name, parent = ed.root) => { const g = ed.create('group', { name }); parent.add(g); return g; };

  // ---------- city (local units, 1 tile = 2, scaled ×4 → 1 tile = 8 m) ----------
  const city = group(L('Stadt', 'City'));
  city.scale.setScalar(4);
  const gRoads = group(L('Straßen', 'Roads'), city), gHouses = group(L('Häuser', 'Houses'), city), gParks = group(L('Parks', 'Parks'), city);
  const gLamps = group(L('Laternen', 'Street lights'), city), gCars = group(L('Autos', 'Cars'), city);
  const N = 21, isRoad = (i) => i % 5 === 0;
  const X = (i) => 2 * (i - 10);
  const ground = ed.create('plane', { name: L('Boden', 'Ground'), params: { w: 76, d: 76 }, mat: { color: '#27331f', rough: 0.95 } });
  city.add(ground); ground.position.set(0, -0.02, 0);

  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const ri = isRoad(i), rj = isRoad(j);
    const x = X(i), z = X(j);
    if (ri && rj) {
      const bi = i === 0 || i === N - 1, bj = j === 0 || j === N - 1;
      if (bi && bj) { const ry = i === 0 ? (j === 0 ? 0 : 90) : (j === 0 ? -90 : 180); put(await model('road_corner'), gRoads, x, 0, z, ry); }
      else if (bi) put(await model('road_tsplit'), gRoads, x, 0, z, i === 0 ? 0 : 180);
      else if (bj) put(await model('road_tsplit'), gRoads, x, 0, z, j === 0 ? -90 : 90);
      else put(await model('road_junction'), gRoads, x, 0, z, 0);
    } else if (ri) {
      const near = isRoad(j - 1) || isRoad(j + 1);
      put(await model(near && j > 0 && j < N - 1 && i > 0 && i < N - 1 ? 'road_straight_crossing' : 'road_straight'), gRoads, x, 0, z, 0);
    } else if (rj) {
      const near = isRoad(i - 1) || isRoad(i + 1);
      put(await model(near && i > 0 && i < N - 1 && j > 0 && j < N - 1 ? 'road_straight_crossing' : 'road_straight'), gRoads, x, 0, z, 90);
    }
  }
  // blocks: 4×4 tiles; ring of houses facing the streets, inner 2×2 park or plaza
  const houses = ['building_A', 'building_B', 'building_C', 'building_D', 'building_E', 'building_F', 'building_G', 'building_H'];
  const lampSpots = [];
  for (let bi = 0; bi < 4; bi++) for (let bj = 0; bj < 4; bj++) {
    const i0 = bi * 5 + 1, j0 = bj * 5 + 1;
    const parkBlock = (bi === 1 && bj === 2) || (bi === 2 && bj === 1);
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
      const i = i0 + a, j = j0 + b, x = X(i), z = X(j);
      const edge = a === 0 || a === 3 || b === 0 || b === 3;
      if (edge && !parkBlock) {
        // face the nearest street
        let ry = 0;
        if (b === 3) ry = 0; else if (b === 0) ry = 180; else if (a === 3) ry = 90; else ry = -90;
        if ((a === 0 || a === 3) && (b === 0 || b === 3)) ry = b === 3 ? 0 : 180;
        put(await model(houses[Math.floor(rnd() * houses.length)]), gHouses, x, 0, z, ry);
      } else {
        const tall = rnd() < 0.5;
        put(await model(tall ? 'grass-trees-tall' : 'grass-trees', 'kcity', '.glb'), gParks, x, 0, z, Math.floor(rnd() * 4) * 90, 2);
      }
    }
    if (bi === 1 && bj === 1) put(await model('watertower'), gParks, X(i0 + 1) + 1, 0.1, X(j0 + 1) + 1, 0, 2.2);
    lampSpots.push([X(i0) - 0.8, X(j0) - 0.8]);
  }
  // outskirts: houses on the outer side of the border roads, behind them a green belt with trees
  const gOut = group(L('Stadtrand', 'Outskirts'), city);
  for (let i = -1; i <= N; i++) for (let j = -1; j <= N; j++) {
    const ring = Math.max(i < 0 ? -i : i > N - 1 ? i - N + 1 : 0, j < 0 ? -j : j > N - 1 ? j - N + 1 : 0);
    if (ring !== 1) continue;
    const corner = (i === -1 || i === N) && (j === -1 || j === N);
    if (corner) { put(await model('grass-trees-tall', 'kcity', '.glb'), gOut, X(i), 0, X(j), 0, 2); continue; }
    const ry = i === -1 ? 90 : i === N ? -90 : j === -1 ? 0 : 180;
    put(await model(houses[Math.floor(rnd() * houses.length)]), gOut, X(i), 0, X(j), ry);
  }
  for (let i = -2; i <= N + 1; i++) for (let j = -2; j <= N + 1; j++) {
    const ring = Math.max(i < 0 ? -i : i > N - 1 ? i - N + 1 : 0, j < 0 ? -j : j > N - 1 ? j - N + 1 : 0);
    if (ring < 2) continue;
    const r = rnd();
    put(await model(r < 0.5 ? "grass-trees-tall" : "grass-trees", 'kcity', '.glb'), gOut, X(i), 0, X(j), Math.floor(rnd() * 4) * 90, 2);
  }

  // street lamps (models) at the block corners + some real lights
  for (const [x, z] of lampSpots) put(await model('streetlight'), gLamps, x, 0.1, z, 45);
  const lights = [];
  for (const [x, z] of [[-10, -10], [0, -10], [10, -10], [-10, 0], [0, 0], [10, 0], [-10, 10], [0, 10], [10, 10], [-20, 0], [20, 0], [0, 20]]) {
    const pl = ed.create('point', { name: L('Straßenlicht', 'Street light'), light: { color: '#ffb35c', intensity: 1400, range: 0, shadow: false, soft: 1 } });
    ed.root.add(pl); pl.position.set(x * 4, 9, z * 4); lights.push(pl);
  }

  // ---------- cars driving loops ----------
  const SPEED = 3.2;           // local units per second (≈ 46 km/h)
  const LANE = 0.42, RAD = 0.75;
  function loopPath(a, b, c, d, dir) {
    let pts = [[X(a), X(c)], [X(b), X(c)], [X(b), X(d)], [X(a), X(d)]];
    if (dir < 0) pts = pts.reverse();
    const n = pts.length, P = pts.map(p => new THREE.Vector2(p[0], p[1]));
    const corners = [];
    for (let k = 0; k < n; k++) {
      const p0 = P[(k + n - 1) % n], p1 = P[k], p2 = P[(k + 1) % n];
      const d1 = p1.clone().sub(p0).normalize(), d2 = p2.clone().sub(p1).normalize();
      const r1 = new THREE.Vector2(-d1.y, d1.x), r2 = new THREE.Vector2(-d2.y, d2.x);   // right of (x,z) direction
      corners.push({ c: p1.clone().add(r1.clone().multiplyScalar(LANE)).add(r2.clone().multiplyScalar(LANE)), d1, d2 });
    }
    // dense polyline with rounded corners
    const poly = [];
    for (let k = 0; k < n; k++) {
      const { c, d1, d2 } = corners[k];
      const s = c.clone().sub(d1.clone().multiplyScalar(RAD)), e = c.clone().add(d2.clone().multiplyScalar(RAD));
      const cen = s.clone().add(d2.clone().multiplyScalar(RAD));
      const a0 = Math.atan2(s.y - cen.y, s.x - cen.x);
      let a1 = Math.atan2(e.y - cen.y, e.x - cen.x);
      let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
      for (let q = 0; q <= 8; q++) poly.push(new THREE.Vector2(cen.x + Math.cos(a0 + da * q / 8) * RAD, cen.y + Math.sin(a0 + da * q / 8) * RAD));
    }
    poly.push(poly[0].clone());
    const acc = [0]; for (let k = 1; k < poly.length; k++) acc.push(acc[k - 1] + poly[k].distanceTo(poly[k - 1]));
    const len = acc[acc.length - 1];
    return (s) => {
      s = ((s % len) + len) % len;
      let k = 1; while (acc[k] < s) k++;
      const u = (s - acc[k - 1]) / (acc[k] - acc[k - 1] || 1);
      const p = poly[k - 1].clone().lerp(poly[k], u), dir = poly[k].clone().sub(poly[k - 1]).normalize();
      return { x: p.x, z: p.y, yaw: Math.atan2(dir.x, dir.y) };
    };
  }
  const carDefs = [
    ['car_taxi', [0, 20, 0, 20, 1], 0], ['car_sedan', [0, 20, 0, 20, 1], 80],
    ['car_police', [0, 10, 0, 10, -1], 0], ['car_hatchback', [10, 20, 0, 10, -1], 12],
    ['car_stationwagon', [0, 10, 10, 20, -1], 25], ['car_taxi', [10, 20, 10, 20, -1], 5],
    ['car_sedan', [5, 15, 5, 15, 1], 0], ['car_hatchback', [5, 15, 5, 15, 1], 20]
  ];
  const cars = [];
  for (const [m, lp, off] of carDefs) {
    const car = await model(m);
    put(car, gCars, 0, 0.1, 0);
    const path = loopPath(...lp);
    const at = (f) => path(off + SPEED * f / FPS);
    const keys = car.userData.s3d.keys = [];
    let prevYaw = null;
    for (let f = 0; f <= END; f += 4) {
      const p = at(f);
      let yaw = p.yaw * 180 / Math.PI;
      if (prevYaw !== null) { while (yaw - prevYaw > 180) yaw -= 360; while (yaw - prevYaw < -180) yaw += 360; }
      prevYaw = yaw;
      car.position.set(p.x, 0.1, p.z); car.rotation.set(0, yaw * Math.PI / 180, 0);
      setKey(keys, f, captureObject(car), 'linear');
    }
    cars.push({ car, at });
  }
  // world position of a car (city scale 4)
  const carWorld = (k, f) => { const p = cars[k].at(f); return { p: new THREE.Vector3(p.x * 4, 0.4 * 4, p.z * 4), yaw: p.yaw }; };

  // ---------- star sphere ----------
  const cv = document.createElement('canvas'); cv.width = 4096; cv.height = 2048;
  const cx = cv.getContext('2d');
  cx.fillStyle = '#000003'; cx.fillRect(0, 0, 4096, 2048);
  // faint milky way band
  for (let k = 0; k < 9000; k++) {
    const u = rnd(), y = 1024 + Math.sin(u * Math.PI * 2) * 380 + (rnd() + rnd() + rnd() - 1.5) * 260;
    const g = cx.createRadialGradient(u * 4096, y, 0, u * 4096, y, R(20, 70));
    const a = R(0.006, 0.02);
    g.addColorStop(0, `rgba(${150 + rnd() * 60 | 0},${150 + rnd() * 50 | 0},255,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    cx.fillStyle = g; cx.fillRect(u * 4096 - 70, y - 70, 140, 140);
  }
  for (let k = 0; k < 14000; k++) {
    const x = rnd() * 4096, y = Math.acos(1 - 2 * rnd()) / Math.PI * 2048;   // even on the sphere
    const b = Math.pow(rnd(), 3.5), r = 0.5 + b * 1.8;
    const t = rnd(), col = t < 0.15 ? [255, 210, 170] : t < 0.3 ? [180, 200, 255] : [255, 255, 255];
    cx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${0.35 + b * 0.65})`;
    cx.beginPath(); cx.arc(x, y, r, 0, Math.PI * 2); cx.fill();
    if (b > 0.55) { const g = cx.createRadialGradient(x, y, 0, x, y, r * 5); g.addColorStop(0, `rgba(${col[0]},${col[1]},${col[2]},0.35)`); g.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = g; cx.fillRect(x - r * 5, y - r * 5, r * 10, r * 10); }
  }
  const tex = ed.addTexture(L('Sternenhimmel', 'Starry sky'), cv.toDataURL('image/jpeg', 0.9));
  const sky = ed.create('sphere', { name: L('Sternenkugel', 'Star sphere'), params: { r: 600, seg: 96, rings: 48 }, mat: { color: '#000000', rough: 1, map: tex, emitMap: true, emissive: '#000000', glow: 1.15, double: true }, cast: false, recv: false });
  ed.root.add(sky);

  // ---------- moon light, ambient ----------
  const moon = ed.create('sun', { name: L('Mondlicht', 'Moonlight'), light: { color: '#a9bcff', intensity: 1.3, shadow: true, shadowSize: 95, soft: 1.5 } });
  ed.root.add(moon); moon.position.set(110, 240, 70);
  const hemi = ed.create('hemi', { name: L('Nachthimmel-Licht', 'Night ambient'), light: { color: '#3e5590', ground: '#1d1a14', intensity: 0.9 } });
  ed.root.add(hemi); hemi.position.set(0, 50, 0);
  Object.assign(ed.world.bg, { mode: 'color', color: '#000000' });
  ed.world.fog.mode = 'none';
  ed.world.ambient = { color: '#5a6f9c', intensity: 0.25 };
  ed.world.env = { on: false, intensity: 0.3 };
  ed.world.exposure = 1.1;
  ed.world.ground.on = false;
  ed.applyWorld();

  // ---------- camera path (world units) ----------
  const T = (s) => s * FPS;
  const S = new THREE.Vector3(-62, 26, 126), SL = new THREE.Vector3(0, 6, 0);
  const way = [];            // [frame, pos, look]
  const W = (s, p, l) => way.push([T(s), new THREE.Vector3(...p), new THREE.Vector3(...l)]);
  way.push([0, S.clone(), SL.clone()]);
  W(5, [-32, 24, 100], [0, 5, 20]);
  // chase car 2 (police, small loop) and car 1 (taxi, big loop)
  // the chase camera rides on the road behind the car (where the car was a moment ago) → never inside a house
  const chase = (k, s0, s1, lag = 0.9, up = 4.2, step = 0.5) => {
    const at = (s) => carWorld(k, T(s)).p;
    way.push([T(s0 - 3.5), at(s0 - 3.5 - lag).add(new THREE.Vector3(0, 30, 0)), at(s0 - 2)]);
    for (let s = s0; s <= s1 + 1e-6; s += step) {
      way.push([T(s), at(s - lag).add(new THREE.Vector3(0, up, 0)), at(s + 0.7).add(new THREE.Vector3(0, 1.2, 0))]);
    }
    way.push([T(s1 + 3.5), at(s1 + 3.5 - lag).add(new THREE.Vector3(0, 32, 0)), at(s1 + 5)]);
  };
  chase(0, 13, 33);
  W(40, [10, 45, -30], [30, 4, -10]);
  chase(3, 47, 64);
  W(68, [70, 45, 10], [20, 20, 0]);
  W(74, [60, 90, -30], [30, 160, -60]);
  W(80, [40, 135, -60], [0, 160, -20]);
  W(86, [10, 152, -40], [-40, 158, 30]);          // through the asteroids
  W(91, [-40, 160, 10], [-60, 165, 60]);
  W(96, [-55, 190, 60], [0, 120, 0]);
  W(101, [-20, 240, 50], [0, 0, 0]);              // above: look down on the city
  W(106, [-45, 175, 95], [-20, 40, 40]);          // dive back through the belt
  W(111, [-60, 90, 125], [-10, 15, 20]);
  W(116, [-62, 38, 127], [0, 7, 0]);
  way.push([END, S.clone(), SL.clone()]);
  way.sort((a, b) => a[0] - b[0]);
  const curve = (idx) => {
    const P = way.map(w => w[idx]), F = way.map(w => w[0]);
    return (f) => {
      let k = 0; while (k < F.length - 2 && F[k + 1] <= f) k++;
      const u = (f - F[k]) / (F[k + 1] - F[k] || 1);
      const p0 = P[Math.max(0, k - 1)], p1 = P[k], p2 = P[k + 1], p3 = P[Math.min(P.length - 1, k + 2)];
      // time-aware Catmull-Rom (uniform within the segment)
      const u2 = u * u, u3 = u2 * u;
      return new THREE.Vector3(
        0.5 * (2 * p1.x + (-p0.x + p2.x) * u + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * u2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * u3),
        0.5 * (2 * p1.y + (-p0.y + p2.y) * u + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * u2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * u3),
        0.5 * (2 * p1.z + (-p0.z + p2.z) * u + (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * u2 + (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * u3));
    };
  };
  const camPos = curve(1), camLook = curve(2);
  const cam = ed.create('camera', { name: L('Flugkamera', 'Flight camera'), cam: { fov: 55, near: 0.1, far: 3000, dof: 0, focus: 20 } });
  ed.root.add(cam);
  {
    const keys = cam.userData.s3d.keys = [];
    let prev = null;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let f = 0; f <= END; f += 2) {
      const p = f === END ? S.clone() : camPos(f), l = f === END ? SL.clone() : camLook(f);
      m.lookAt(p, l, new THREE.Vector3(0, 1, 0)); q.setFromRotationMatrix(m); e.setFromQuaternion(q, 'XYZ');
      let r = [e.x, e.y, e.z].map(v => v * 180 / Math.PI);
      if (prev) r = r.map((v, i) => { while (v - prev[i] > 180) v -= 360; while (v - prev[i] < -180) v += 360; return v; });
      prev = r;
      cam.position.copy(p); cam.rotation.set(...r.map(v => v * Math.PI / 180));
      setKey(keys, f, captureObject(cam), 'linear');
    }
    // the very last key must be identical to the first
    const k0 = keys[0].p, kN = keys[keys.length - 1].p;
    kN.pos = k0.pos.slice(); kN.rot = kN.rot.map((v, i) => k0.rot[i] + Math.round((v - k0.rot[i]) / 360) * 360);   // same pose as the start
  }
  ed.render.camera = cam.userData.s3d.id;

  // ---------- asteroid belt (rotates slowly, every rock spins) ----------
  const belt = group(L('Asteroidengürtel', 'Asteroid belt'));
  belt.userData.s3d.keys = [];
  belt.rotation.set(0, 0, 0); setKey(belt.userData.s3d.keys, 0, captureObject(belt), 'linear');
  belt.rotation.set(0, 35 * Math.PI / 180, 0); setKey(belt.userData.s3d.keys, END, captureObject(belt), 'linear');
  belt.rotation.set(0, 0, 0);
  const beltAngle = (f) => 35 * Math.PI / 180 * f / END;
  const camSamples = []; for (let f = 0; f <= END; f += 10) camSamples.push([f, camPos(Math.min(f, END - 1))]);
  const minDist = (lp) => {
    let md = Infinity;
    for (const [f, cp] of camSamples) { const w = lp.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), beltAngle(f)); md = Math.min(md, w.distanceTo(cp)); }
    return md;
  };
  // ---------- flying cars in space (much faster than the asteroids, never hit rocks, camera or each other) ----------
  const gFly = group(L('Fliegende Autos', 'Flying cars'));
  const CS = 4;                                       // sample every 4 frames
  const camDense = []; for (let f = 0; f <= END; f += CS) camDense.push(camPos(Math.min(f, END - 1)));
  const flyers = [];
  const flyModels = ['car_taxi', 'car_police', 'car_sedan', 'car_hatchback', 'car_stationwagon', 'car_taxi', 'car_sedan', 'car_police', 'car_hatchback'];
  const showTimes = [78, 85, 92, 98, 104];             // these cars cross right in front of the camera
  for (let tries = 0; flyers.length < 9 && tries < 1500; tries++) {
    const show = flyers.length < showTimes.length;
    let c, a, b, tiltX = R(-12, 12) * Math.PI / 180, tiltZ = R(-12, 12) * Math.PI / 180, speed = R(26, 40), dir = rnd() < 0.5 ? 1 : -1, ph = rnd() * Math.PI * 2;
    if (show) {
      // circle through a point 30–45 m in front of the camera, crossing the view
      const tc = T(showTimes[flyers.length] + R(-1.5, 1.5));
      const cp = camPos(tc), fwd = camLook(tc).sub(cp).normalize();
      const P = cp.clone().addScaledVector(fwd, R(24, 32)).add(new THREE.Vector3(0, R(-4, 4), 0));
      const n = new THREE.Vector3(fwd.x, 0, fwd.z).normalize();
      a = b = R(50, 90); tiltX = tiltZ = 0;
      c = P.clone().addScaledVector(n, a);
      const per0 = 2 * Math.PI * a / speed;
      const w0 = Math.atan2(P.z - c.z, P.x - c.x);
      ph = w0 - dir * 2 * Math.PI * (tc / FPS) / per0;
    } else {
      c = new THREE.Vector3(R(-80, 80), R(110, 230), R(-80, 80));
      a = R(80, 200); b = a * R(0.6, 1);
    }
    const per = 2 * Math.PI * Math.sqrt((a * a + b * b) / 2) / speed;
    const tilt = new THREE.Euler(tiltX, 0, tiltZ);
    const posAt = (f) => { const w = ph + dir * 2 * Math.PI * (f / FPS) / per; return new THREE.Vector3(Math.cos(w) * a, 0, Math.sin(w) * b).applyEuler(tilt).add(c); };
    const track = []; for (let f = 0; f <= END; f += CS) track.push(posAt(f));
    let ok = true;
    for (let k = 0; k < track.length && ok; k++) {
      if (track[k].distanceTo(camDense[k]) < 18) ok = false;
      for (const o of flyers) if (o.track[k].distanceTo(track[k]) < 15) { ok = false; break; }
    }
    if (ok) flyers.push({ posAt, track });
  }
  for (let n = 0; n < flyers.length; n++) {
    const fc = flyers[n];
    const car = await model(flyModels[n]);
    put(car, gFly, 0, 0, 0, 0, 6);
    car.name = L('Fliegendes Auto', 'Flying car') + ' ' + (n + 1);
    // glowing jet engines at the back
    for (const x of [-0.12, 0.12]) {
      const jet = ed.create('sphere', { name: L('Düse', 'Jet'), params: { r: 0.075, seg: 16, rings: 10 }, mat: { color: '#000000', emissive: n % 2 ? '#ff7a2e' : '#3fe0ff', glow: 7 }, cast: false });
      car.add(jet); jet.position.set(x, 0.16, -0.5);
    }
    const keys = car.userData.s3d.keys = [];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    let prev = null;
    for (let f = 0; f <= END; f += CS) {
      const p = fc.posAt(f), nx = fc.posAt(f + 2);
      m.lookAt(nx, p, new THREE.Vector3(0, 1, 0));    // +Z of the car points along the flight
      q.setFromRotationMatrix(m); e.setFromQuaternion(q, 'XYZ');
      let r = [e.x, e.y, e.z].map(v => v * 180 / Math.PI);
      if (prev) r = r.map((v, i) => { while (v - prev[i] > 180) v -= 360; while (v - prev[i] < -180) v += 360; return v; });
      prev = r;
      car.position.copy(p); car.rotation.set(...r.map(v => v * Math.PI / 180));
      setKey(keys, f, captureObject(car), 'linear');
    }
  }
  const carClear = (lp, need) => {
    for (let k = 0; k < camDense.length; k++) {
      const w = lp.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), beltAngle(k * CS));
      for (const fc of flyers) if (fc.track[k].distanceTo(w) < need) return false;
    }
    return true;
  };

  const rockMats = ['#6b5e52', '#7a7068', '#5a524b', '#8a7a66', '#4e4842'];
  let made = 0, close = 0;
  for (let tries = 0; made < 70 && tries < 3000; tries++) {
    const big = made < 6;
    const size = big ? R(10, 18) : R(1.5, 7);
    const ang = rnd() * Math.PI * 2, rad = big ? R(120, 220) : R(15, 170);
    const lp = new THREE.Vector3(Math.cos(ang) * rad, R(115, 200), Math.sin(ang) * rad);
    const md = minDist(lp);
    if (md < size * 1.7 + 7) continue;          // not into the camera
    if (!carClear(lp, size * 1.7 + 9)) continue;  // not into a flying car
    if (md < size * 1.7 + 30) close++;
    const rock = ed.create('rock', {
      name: L('Asteroid', 'Asteroid') + ' ' + (made + 1),
      params: { r: size, n: 60, irr: 0.3, sx: R(1.1, 1.6), sy: R(0.7, 0.95), sz: 1, craters: Math.round(R(5, 12)), cdepth: 0.14, bumps: 0.35, smooth: false, seed: Math.floor(rnd() * 99999) + 1 },
      mat: { color: rockMats[made % rockMats.length], rough: 0.95, flat: false }
    });
    belt.add(rock);
    rock.position.copy(lp);
    const r0 = [R(0, 360), R(0, 360), R(0, 360)], spin = [R(-1, 1), R(-1, 1), R(-1, 1)].map(v => v * R(40, 140) * SEC / 60 * (big ? 0.4 : 1));
    rock.rotation.set(...r0.map(v => v * Math.PI / 180));
    const keys = rock.userData.s3d.keys = [];
    setKey(keys, 0, captureObject(rock), 'linear');
    rock.rotation.set(...r0.map((v, i) => (v + spin[i]) * Math.PI / 180));
    setKey(keys, END, captureObject(rock), 'linear');
    made++;
  }

  ed.setFrame(0, { force: true });
  ed.commit('scene');
  ed.fileName = L('Stadt im All', 'City in space');
  const proj = ed.toProject(app.version);
  const bytes = await encodeProject(proj);
  await platform.writeFile(window.OUT || '/tmp/Stadt-im-All.s3d', bytes);
  let objs = 0; ed.forEachObject(() => objs++);
  return { objs, made, close, bytes: bytes.length, cars: cars.length, flyers: flyers.length };
})()
