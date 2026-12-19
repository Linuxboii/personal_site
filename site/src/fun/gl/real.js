import {
  CanvasTexture, DataTexture, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, NoColorSpace,
  PMREMGenerator, RGBAFormat, RepeatWrapping, SRGBColorSpace, UnsignedByteType, Vector2, WebGLRenderTarget,
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { isLite } from './useGL.js';

/* The realism kit every fun-mode set piece shares.

   A frame goes: scene (linear HDR, MSAA) → bloom on anything brighter than
   white → ACES tone map + sRGB → a lens (chromatic fringe toward the edges,
   vignette, moving film grain). Only real emitters cross the bloom threshold,
   so windows, lamps and crystals glow and nothing else does. Emitters are
   authored at 4–8× so lit snow or bone-white walls (≈1.0) never bloom.
   Post is for opaque canvases only: bloom and the output pass flatten alpha.
   The lens runs after the output pass, on display (sRGB) values, on purpose:
   grain and vignette are judged by eye.

   Textures are procedural: tiling fbm noise baked into DataTextures for
   roughness and bump, so nothing is downloaded. */

/* --------------------------------------------------------------- GLSL */
export const NOISE = /* glsl */ `
  float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float hash13(vec3 p3) { p3 = fract(p3 * .1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
  float vnoise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3. - 2. * f);
    return mix(mix(hash12(i), hash12(i + vec2(1., 0.)), u.x), mix(hash12(i + vec2(0., 1.)), hash12(i + vec2(1., 1.)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float a = .5; float s = 0.;
    for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= .5; }
    return s;
  }
`;

/* --------------------------------------------------------------- LENS */
const LensShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uCA: { value: 0.0025 },
    uVig: { value: 0.4 },
    uGrain: { value: 0.05 },
    uRes: { value: new Vector2(1, 1) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime, uCA, uVig, uGrain;
    uniform vec2 uRes;
    varying vec2 vUv;
    float h(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
    void main() {
      vec2 d = vUv - .5;
      float r2 = dot(d, d);
      vec2 off = d * uCA * (0.4 + r2 * 3.0);
      vec4 c = texture2D(tDiffuse, vUv);
      c.r = texture2D(tDiffuse, vUv + off).r;
      c.b = texture2D(tDiffuse, vUv - off).b;
      float vig = smoothstep(0.95, 0.15, length(d * vec2(uRes.x / uRes.y * 0.85, 1.0)));
      c.rgb *= mix(1.0, vig, uVig);
      float lum = dot(c.rgb, vec3(.299, .587, .114));
      float g = h(vUv * uRes + fract(uTime * 7.13) * 431.0) - .5;
      c.rgb += g * uGrain * (1.0 - lum * 0.6);
      gl_FragColor = c;
    }
  `,
};

/* Can this device draw into half-float targets? Phones with older GPUs
   often can't: the framebuffer is then incomplete and draws nothing. */
export function floatRenderable(renderer) {
  const ext = renderer.extensions;
  return renderer.capabilities.isWebGL2
    ? ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float')
    : ext.has('EXT_color_buffer_half_float') && ext.has('OES_texture_half_float');
}

/* A PMREMGenerator that also works there. three.js always bakes reflections
   into half-float targets; on such a device every reflection (and the soft
   light it gives) comes out black and the set renders far too dark. Its
   targets get their GPU storage on first use, so retyping them to 8-bit as
   they are made is enough. Bright parts of the room clip at 1, which only
   softens the hottest highlights. */
export function makePMREM(renderer) {
  const pm = new PMREMGenerator(renderer);
  if (!floatRenderable(renderer)) {
    const alloc = pm._allocateTargets.bind(pm);
    pm._allocateTargets = () => {
      const t = alloc();
      t.texture.type = UnsignedByteType;
      if (pm._pingPongRenderTarget) pm._pingPongRenderTarget.texture.type = UnsignedByteType;
      return t;
    };
  }
  return pm;
}

/* Post chain for an opaque scene. Call setSize from the scene's resize and
   render(t) instead of renderer.render. */
export function createPost(renderer, scene, camera, opts = {}) {
  const {
    bloom = 0.7, radius = 0.55, threshold = 1.1, ca = 0.0025, vignette = 0.4, grain = 0.05,
  } = opts;
  const lite = isLite();
  // Without float colour buffers the HDR target would be incomplete and the
  // whole set would come out black: fall back to 8-bit (no MSAA off WebGL2).
  const gl2 = renderer.capabilities.isWebGL2;
  const floatOK = floatRenderable(renderer);
  const rt = new WebGLRenderTarget(2, 2, {
    type: floatOK ? HalfFloatType : UnsignedByteType,
    samples: lite || !gl2 ? 0 : 4,
  });
  // An 8-bit linear buffer crushes the shadows; store sRGB-encoded instead
  // (decoded back to linear for free on read).
  if (!floatOK && gl2) rt.texture.colorSpace = SRGBColorSpace;
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  let bloomPass = null;
  if (!lite && floatOK && bloom > 0) {
    bloomPass = new UnrealBloomPass(new Vector2(256, 256), bloom, radius, threshold);
    composer.addPass(bloomPass);
  }
  composer.addPass(new OutputPass());
  const lens = new ShaderPass(LensShader);
  lens.uniforms.uCA.value = ca;
  lens.uniforms.uVig.value = vignette;
  lens.uniforms.uGrain.value = grain;
  composer.addPass(lens);
  let liteNow = lite;
  let bloomWanted = true;
  const onLite = () => { liteNow = true; if (bloomPass) bloomPass.enabled = false; };
  window.addEventListener('inc-lite', onLite);
  return {
    composer,
    bloom: bloomPass,
    lens: lens.uniforms,
    /* Per-shot bloom for sets that cut between dark and day-lit scenes:
       never turns it back on once the device has gone lite. */
    setBloom(on) {
      if (!bloomPass || on === bloomWanted) return;
      bloomWanted = on;
      bloomPass.enabled = on && !liteNow;
    },
    setSize(w, h) {
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(w, h);
      lens.uniforms.uRes.value.set(w, h);
    },
    render(t) {
      lens.uniforms.uTime.value = t;
      composer.render();
    },
    dispose() {
      window.removeEventListener('inc-lite', onLite);
      composer.passes.forEach((p) => p.dispose?.());
      rt.dispose();
      composer.renderTarget1?.dispose();
      composer.renderTarget2?.dispose();
    },
  };
}

/* ---------------------------------------------------------------- ENV */
export function studioEnv(renderer, sigma = 0.04) {
  const pm = makePMREM(renderer);
  const room = new RoomEnvironment(renderer);
  const tex = pm.fromScene(room, sigma).texture;
  room.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); });
  pm.dispose();
  return tex;
}

/* Reflections from a hand-built light room (a few emissive panels in the
   dark): the cheapest way to get believable highlights in a given world. */
export function envFrom(renderer, scene, sigma = 0.04) {
  const pm = makePMREM(renderer);
  const tex = pm.fromScene(scene, sigma).texture;
  scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); });
  pm.dispose();
  return tex;
}

/* ----------------------------------------------------------- TEXTURES */
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Tiling fbm height field in [0,1]. `cells` is the base lattice period.
   Deterministic, so each one is computed once per page and shared: set
   pieces are torn down and rebuilt as you scroll, and this is the slowest
   part of building one. Callers only read the result. */
const fields = new Map();
export function heightField(size = 256, { cells = 8, octaves = 5, seed = 1, ridged = false } = {}) {
  const key = `${size}:${cells}:${octaves}:${seed}:${ridged ? 1 : 0}`;
  let f = fields.get(key);
  if (!f) { f = buildField(size, cells, octaves, seed, ridged); fields.set(key, f); }
  return f;
}
const texBytes = new Map();
function cachedBytes(key, make) {
  let b = texBytes.get(key);
  if (!b) { b = make(); texBytes.set(key, b); }
  return b;
}

function buildField(size, cells, octaves, seed, ridged) {
  const out = new Float32Array(size * size);
  const r = mulberry(seed);
  const lattices = [];
  for (let o = 0; o < octaves; o += 1) {
    const n = cells << o;
    const g = new Float32Array(n * n);
    for (let i = 0; i < g.length; i += 1) g[i] = r();
    lattices.push({ n, g });
  }
  const sm = (t) => t * t * (3 - 2 * t);
  let min = Infinity;
  let max = -Infinity;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let s = 0;
      let a = 0.5;
      for (let o = 0; o < octaves; o += 1) {
        const { n, g } = lattices[o];
        const fx = (x / size) * n;
        const fy = (y / size) * n;
        const x0 = Math.floor(fx);
        const y0 = Math.floor(fy);
        const tx = sm(fx - x0);
        const ty = sm(fy - y0);
        const x1 = (x0 + 1) % n;
        const y1 = (y0 + 1) % n;
        const v00 = g[y0 * n + x0];
        const v10 = g[y0 * n + x1];
        const v01 = g[y1 * n + x0];
        const v11 = g[y1 * n + x1];
        let v = (v00 + (v10 - v00) * tx) * (1 - ty) + (v01 + (v11 - v01) * tx) * ty;
        if (ridged) v = 1 - Math.abs(v * 2 - 1);
        s += v * a;
        a *= 0.5;
      }
      out[y * size + x] = s;
      if (s < min) min = s;
      if (s > max) max = s;
    }
  }
  const k = 1 / (max - min || 1);
  for (let i = 0; i < out.length; i += 1) out[i] = (out[i] - min) * k;
  return out;
}

function dataTex(bytes, size, srgb) {
  const t = new DataTexture(bytes, size, size, RGBAFormat, UnsignedByteType);
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
  t.needsUpdate = true;
  return t;
}

/* Grey value map from a height field, remapped into [lo, hi]. */
export function noiseTex(size = 256, opts = {}) {
  const { lo = 0, hi = 1 } = opts;
  const h = heightField(size, opts);
  const b = cachedBytes(`n:${lo}:${hi}`, () => new WeakMap()); // per field
  let bytes = b.get(h);
  if (!bytes) {
    bytes = new Uint8Array(size * size * 4);
    for (let i = 0; i < h.length; i += 1) {
      const v = Math.round((lo + (hi - lo) * h[i]) * 255);
      bytes[i * 4] = v; bytes[i * 4 + 1] = v; bytes[i * 4 + 2] = v; bytes[i * 4 + 3] = 255;
    }
    b.set(h, bytes);
  }
  return dataTex(bytes, size, false);
}

/* Tangent-space normal map from the same kind of field. */
export function normalTex(size = 256, opts = {}) {
  const { strength = 2 } = opts;
  const h = heightField(size, opts);
  const memo = cachedBytes(`nm:${strength}`, () => new WeakMap());
  const hit = memo.get(h);
  if (hit) return dataTex(hit, size, false);
  const b = new Uint8Array(size * size * 4);
  memo.set(h, b);
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const l = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      b[i] = Math.round(((-dx / l) * 0.5 + 0.5) * 255);
      b[i + 1] = Math.round(((-dy / l) * 0.5 + 0.5) * 255);
      b[i + 2] = Math.round(((1 / l) * 0.5 + 0.5) * 255);
      b[i + 3] = 255;
    }
  }
  return dataTex(b, size, false);
}

/* Soft round sprite for particles (motes, snow, dust). */
export function dotTex(size = 64, hardness = 0.2) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(hardness, 'rgba(255,255,255,.8)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return new CanvasTexture(c);
}

/* Dispose everything a scene owns: geometries, materials and their maps. */
export function disposeScene(root) {
  root.traverse((o) => {
    o.geometry?.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    mats.forEach((m) => {
      Object.values(m).forEach((v) => { if (v && v.isTexture) v.dispose(); });
      m.dispose();
    });
  });
}

export const clamp01 = (x) => Math.max(0, Math.min(1, x));
export const smooth = (t) => t * t * (3 - 2 * t);
export const range = (v, a, b) => clamp01((v - a) / (b - a));
