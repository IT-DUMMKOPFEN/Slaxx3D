/* Slaxx3D – world / atmosphere: background, sky, fog, ambient light, environment lighting.
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

export function defaultWorld() {
  return {
    bg: { mode: 'gradient', color: '#1b2638', top: '#4f7fc9', bottom: '#dce6f2' },
    sky: { elev: 28, azim: 290, turbidity: 4, rayleigh: 1.6, clouds: 0.25, linkSun: true },
    fog: { mode: 'none', color: '#c8d4e3', near: 12, far: 70, density: 0.025 },
    ambient: { color: '#ffffff', intensity: 0.15 },
    env: { on: true, intensity: 0.7 },
    exposure: 1,
    ground: { on: false, color: '#5d6b7d' }
  };
}

/* animatable world properties (for keyframes): path → getter/setter */
export const WORLD_PROPS = {
  bgColor: ['bg', 'color', 'color'], bgTop: ['bg', 'top', 'color'], bgBottom: ['bg', 'bottom', 'color'],
  skyElev: ['sky', 'elev', 'num'], skyAzim: ['sky', 'azim', 'num'], skyTurb: ['sky', 'turbidity', 'num'], skyClouds: ['sky', 'clouds', 'num'],
  fogColor: ['fog', 'color', 'color'], fogNear: ['fog', 'near', 'num'], fogFar: ['fog', 'far', 'num'], fogDensity: ['fog', 'density', 'num'],
  ambColor: ['ambient', 'color', 'color'], ambInt: ['ambient', 'intensity', 'num'], envInt: ['env', 'intensity', 'num'], exposure: [null, 'exposure', 'num']
};
export function getWorldProp(w, k) { const p = WORLD_PROPS[k]; return p[0] ? w[p[0]][p[1]] : w[p[1]]; }
export function setWorldProp(w, k, v) { const p = WORLD_PROPS[k]; if (p[0]) w[p[0]][p[1]] = v; else w[p[1]] = v; }

/** three.js Sky with an extra brightness uniform (the raw sky is very bright) */
function makeSky() {
  const sky = new Sky();
  const m = sky.material;
  m.uniforms.skyIntensity = { value: 0.5 };
  m.fragmentShader = m.fragmentShader
    .replace('void main() {', 'uniform float skyIntensity;\nvoid main() {')
    .replace('gl_FragColor = vec4( texColor, 1.0 );', 'gl_FragColor = vec4( texColor * skyIntensity, 1.0 );');
  m.needsUpdate = true;
  return sky;
}
function setSkyUniforms(sky, w, sunDir, time = 0) {
  const u = sky.material.uniforms;
  u.turbidity.value = w.sky.turbidity; u.rayleigh.value = w.sky.rayleigh;
  u.mieCoefficient.value = 0.005; u.mieDirectionalG.value = 0.8;
  u.sunPosition.value.copy(sunDir);
  const c = w.sky.clouds || 0;
  u.cloudCoverage.value = c; u.cloudDensity.value = c > 0 ? 0.3 + c * 0.5 : 0;
  u.time.value = time;
  // night: dim the sky when the sun is below the horizon
  u.skyIntensity.value = 0.5 * Math.max(0.04, Math.min(1, (w.sky.elev + 6) / 10));
}

const EQUI_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const EQUI_FS = `
  uniform samplerCube cube; varying vec2 vUv;
  void main(){
    float phi = (vUv.x - 0.5) * 6.28318530718; float th = (vUv.y - 0.5) * 3.14159265359;
    vec3 dir = vec3(cos(th) * cos(phi), sin(th), cos(th) * sin(phi));
    gl_FragColor = textureCube(cube, vec3(FLIPX * dir.x, dir.y, dir.z));
  }`;

export class Atmosphere {
  constructor(scene) {
    this.scene = scene;
    this.sky = makeSky();
    this.sky.scale.setScalar(9000);
    this.sky.userData.noPick = true;
    this.sky.userData.isSky = true;
    this.sky.name = '__sky';
    this.sky.frustumCulled = false;
    this.sky.visible = false;
    scene.add(this.sky);
    this.ambient = new THREE.AmbientLight(0xffffff, 0.25);
    this.ambient.userData.noPick = true;
    scene.add(this.ambient);
    this.ground = new THREE.Mesh(new THREE.CircleGeometry(400, 64), new THREE.MeshStandardMaterial({ color: 0x5d6b7d, roughness: 0.95 }));
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.y = -0.001;
    this.ground.receiveShadow = true;
    this.ground.userData.noPick = true;
    this.ground.userData.isGround = true;
    this.ground.visible = false;
    scene.add(this.ground);
    this.sunDir = new THREE.Vector3(0, 1, 0);
    this._envKey = '';
    this._envs = new Map();
    this._equiTex = null;   // equirect texture of the current background (gradient / sky), for pathtracer
      }

  sunDirection(w) {
    const phi = THREE.MathUtils.degToRad(90 - w.sky.elev), theta = THREE.MathUtils.degToRad(w.sky.azim);
    return new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
  }

  _gradientTexture(top, bottom, horizon) {
    const c = document.createElement('canvas'); c.width = 16; c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, top); g.addColorStop(0.5, horizon || bottom); g.addColorStop(1, bottom);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 16, 256);
    const t = new THREE.CanvasTexture(c);
    t.mapping = THREE.EquirectangularReflectionMapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  /** applies world settings to the scene (renderer independent). sunLights = linked sun objects (sky mode) */
  apply(w, sunLights = []) {
    const scene = this.scene;
    this.world = w;
    this.ambient.color.set(w.ambient.color);
    this.ambient.intensity = w.ambient.intensity;
    this.ground.visible = !!(w.ground && w.ground.on);
    if (w.ground) this.ground.material.color.set(w.ground.color);

    // fog
    if (w.fog.mode === 'linear') {
      if (!(scene.fog && scene.fog.isFog)) scene.fog = new THREE.Fog();
      scene.fog.color.set(w.fog.color); scene.fog.near = w.fog.near; scene.fog.far = Math.max(w.fog.near + 0.01, w.fog.far);
    } else if (w.fog.mode === 'exp') {
      if (!(scene.fog && scene.fog.isFogExp2)) scene.fog = new THREE.FogExp2();
      scene.fog.color.set(w.fog.color); scene.fog.density = w.fog.density;
    } else scene.fog = null;

    // background
    const mode = w.bg.mode;
    this.sky.visible = mode === 'sky';
    this.sunDir.copy(this.sunDirection(w));
    if (mode === 'sky') {
      setSkyUniforms(this.sky, w, this.sunDir, this.time || 0);
      if (w.sky.linkSun) {
        for (const L of sunLights) {
          L.updateMatrixWorld();
          const wp = new THREE.Vector3().setFromMatrixPosition(L.matrixWorld);
          L.lookAt(wp.clone().sub(this.sunDir));
          const e = THREE.MathUtils.clamp(w.sky.elev / 25, 0, 1);
          L.color.setRGB(1, 0.62 + 0.36 * e, 0.38 + 0.56 * e);
          L.intensity = L.userData.s3d.light.intensity * THREE.MathUtils.clamp((w.sky.elev + 4) / 10, 0, 1);
        }
      }
    }

    const envKey = mode === 'sky'
      ? `sky|${w.sky.elev.toFixed(2)}|${w.sky.azim.toFixed(2)}|${w.sky.turbidity}|${w.sky.rayleigh}|${w.sky.clouds || 0}`
      : mode === 'gradient' ? `g|${w.bg.top}|${w.bg.bottom}` : `c|${w.bg.color}`;
    if (envKey !== this._envKey) {
      this._envKey = envKey;
      if (this._equiTex) this._equiTex.dispose();
      this._equiTex = null;
      this._skyScene = null;
      if (mode === 'gradient') {
        this._grad = [w.bg.top, this._mix(w.bg.top, w.bg.bottom), w.bg.bottom];
        this._equiTex = this._gradientTexture(...[this._grad[0], this._grad[2], this._grad[1]]);
      } else if (mode === 'color' || mode === 'transparent') {
        const c = new THREE.Color(w.bg.color);
        const top = c.clone().lerp(new THREE.Color(1, 1, 1), 0.35), bot = c.clone().multiplyScalar(0.45);
        this._grad = ['#' + top.getHexString(), '#' + c.getHexString(), '#' + bot.getHexString()];
        this._equiTex = this._gradientTexture(this._grad[0], this._grad[2], this._grad[1]);
      } else if (mode === 'sky') {
        const s = new THREE.Scene();
        const sky = makeSky();
        sky.scale.setScalar(1000);
        setSkyUniforms(sky, w, this.sunDir, 0);
        sky.material.uniforms.showSunDisc.value = 0; // the sun light does that job – the disc would blow out the environment light
        s.add(sky);
        this._skyScene = s;
      }
    }
    if (mode === 'gradient') scene.background = this._equiTex;
    else if (mode === 'color') { if (!(scene.background && scene.background.isColor)) scene.background = new THREE.Color(); scene.background.set(w.bg.color); }
    else scene.background = null;
    scene.environmentIntensity = w.env.intensity;
  }

  _mix(a, b) { return '#' + new THREE.Color(a).lerp(new THREE.Color(b), 0.65).getHexString(); }

  /** per-renderer preparation: exposure + environment map (PMREM textures belong to one WebGL context) */
  prepare(renderer) {
    const w = this.world;
    if (!w) return;
    renderer.toneMappingExposure = w.exposure;
    if (!w.env.on) { this.scene.environment = null; return; }
    let e = this._envs.get(renderer);
    if (!e) { e = { key: '', rt: null, pmrem: new THREE.PMREMGenerator(renderer) }; this._envs.set(renderer, e); }
    if (e.key !== this._envKey) {
      if (e.rt) e.rt.dispose();
      e.rt = this._skyScene ? e.pmrem.fromScene(this._skyScene, 0, 0.1, 2000) : (this._equiTex ? e.pmrem.fromEquirectangular(this._equiTex) : null);
      e.key = this._envKey;
    }
    this.scene.environment = e.rt ? e.rt.texture : null;
  }

  forget(renderer) {
    const e = this._envs.get(renderer);
    if (e) { if (e.rt) e.rt.dispose(); e.pmrem.dispose(); this._envs.delete(renderer); }
  }

  /** Equirect texture of the background (for the pathtracer). Sky is rendered via cube camera. */
  equirect(renderer) {
    const w = this.world;
    const key = this._envKey;
    if (this._skyEquiTex && this._skyEquiKey === key) return this._skyEquiTex;
    if (w.bg.mode !== 'sky') {
      // float DataTexture (linear) of the vertical gradient
      const W = 32, H = 128, data = new Float32Array(W * H * 4);
      const cs = this._grad.map(c => new THREE.Color(c));
      const tmp = new THREE.Color();
      for (let y = 0; y < H; y++) {
        const v = y / (H - 1); // 0 = bottom
        if (v < 0.5) tmp.copy(cs[2]).lerp(cs[1], v / 0.5); else tmp.copy(cs[1]).lerp(cs[0], (v - 0.5) / 0.5);
        for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; data[i] = tmp.r; data[i + 1] = tmp.g; data[i + 2] = tmp.b; data[i + 3] = 1; }
      }
      const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.FloatType);
      tex.mapping = THREE.EquirectangularReflectionMapping;
      tex.magFilter = tex.minFilter = THREE.LinearFilter;
      tex.needsUpdate = true;
      if (this._skyEquiTex) this._skyEquiTex.dispose();
      this._skyEquiTex = tex; this._skyEquiKey = key;
      return tex;
    }
    const cubeRT = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType });
    const cc = new THREE.CubeCamera(0.1, 5000, cubeRT);
    const prevTM = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
    cc.update(renderer, this._skyScene);
    const rt = new THREE.WebGLRenderTarget(1024, 512, { type: THREE.FloatType, generateMipmaps: false });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { cube: { value: cubeRT.texture } }, vertexShader: EQUI_VS, fragmentShader: '#define FLIPX -1.0\n' + EQUI_FS, depthTest: false }));
    const s = new THREE.Scene(); s.add(q);
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(rt);
    renderer.render(s, new THREE.Camera());
    renderer.setRenderTarget(prev);
    renderer.toneMapping = prevTM;
    // read back into a DataTexture (the pathtracer needs CPU-side image data for importance sampling)
    const data = new Float32Array(1024 * 512 * 4);
    renderer.readRenderTargetPixels(rt, 0, 0, 1024, 512, data);
    // the sky shader can produce NaN/Inf in a few directions – that would poison the pathtracer's importance sampling
    let bad = 0;
    for (let i = 0; i < data.length; i++) {
      const v = data[i];
      if (!(v >= 0) || v === Infinity) { data[i] = 0; bad++; } else if (v > 50) data[i] = 50;
      if ((i & 3) === 3) data[i] = 1;
    }
    this._equiBad = bad;
    const tex = new THREE.DataTexture(data, 1024, 512, THREE.RGBAFormat, THREE.FloatType);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.needsUpdate = true;
    q.geometry.dispose(); q.material.dispose(); cubeRT.dispose(); rt.dispose();
    this._skyEquiKey = key;
    if (this._skyEquiTex) this._skyEquiTex.dispose();
    this._skyEquiTex = tex;
    return tex;
  }
}
