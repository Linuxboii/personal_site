import {
  BoxGeometry, BufferAttribute, CanvasTexture, CatmullRomCurve3, CircleGeometry, Color, CylinderGeometry, DirectionalLight, Fog,
  Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PerspectiveCamera,
  PlaneGeometry, Scene, SphereGeometry, SpotLight, SRGBColorSpace, TubeGeometry, Vector3,
} from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { useGL, readP } from '../gl/useGL.js';
import { createPost, disposeScene, envFrom, noiseTex, normalTex, range, studioEnv } from '../gl/real.js';
import { rng } from './art.jsx';

/* THE COLD OPEN, shot for real.

   One full-bleed set behind the breakfast title sequence, cut on the same
   scroll beats as the captions (Chapters.jsx keeps every timing):

     hero    0–0.15     a glass slide on a black bench, one drop of blood
                        under the cover slip, a raking lab lamp
     07:02   0.16–0.37  a drop falls onto a white counter and splashes:
                        a crown of satellites thrown out and landing
     07:09   0.37–0.56  a blood orange falls open in two halves
     07:14   0.56–0.74  floss pulled out of its case until it runs taut
     07:30   0.74–0.87  the front door swings open on overexposed morning

   Each object is framed onto the caption's picture slot, measured from the
   DOM, at a constant size on screen, so the captions keep their layout.
   Between beats the frame fades to the page colour (dark or bone) exactly
   as the DOM shots fade, so a cut is a cut and never a pop. */

const K1 = '#100e0e';
const BONE = '#ebe5da';

const hexVec = (h) => new Vector3(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);

const FadeShader = {
  uniforms: { tDiffuse: { value: null }, uVis: { value: 1 }, uBg: { value: hexVec(K1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform float uVis; uniform vec3 uBg; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); gl_FragColor = vec4(mix(uBg, c.rgb, uVis), 1.0); }',
};

const ease = (k) => 1 - (1 - k) ** 3;
// a beat's on-screen visibility, matching the caption fades in Chapters.jsx
const beat = (p, a, b, c, d) => (p < a || p > d ? 0 : p < b ? (p - a) / (b - a) : p <= c ? 1 : 1 - (p - c) / (d - c));

const blood = () => new MeshPhysicalMaterial({
  color: '#6a0408', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03, specularIntensity: 0.4, envMapIntensity: 0.35,
});

/* ------------------------------------------------------------- the slide */
function radialTex(stops, size = 256) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([o, col]) => grad.addColorStop(o, col));
  g.fillStyle = grad; g.fillRect(0, 0, size, size);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}
function labelTex() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#e8e4dc'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i += 1) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.05})`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  g.fillStyle = '#2b2a33';
  g.font = 'italic 46px Georgia, serif';
  g.save(); g.translate(128, 128); g.rotate(-Math.PI / 2);
  g.fillText('SK-01', -64, -24);
  g.font = 'italic 30px Georgia, serif';
  g.fillText('07:02', -44, 34);
  g.restore();
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

function slide() {
  const g = new Group();
  const glassMat = new MeshPhysicalMaterial({
    color: '#dfeee9', transmission: 1, thickness: 0.3, ior: 1.52, roughness: 0.03, attenuationColor: '#bfe0d6', attenuationDistance: 1.6, specularIntensity: 1, envMapIntensity: 1.4,
  });
  const glass = new Mesh(new RoundedBoxGeometry(7.5, 0.1, 2.5, 2, 0.02), glassMat);
  glass.position.y = 0.05;
  const label = new Mesh(new BoxGeometry(2.1, 0.012, 2.3), new MeshStandardMaterial({ map: labelTex(), roughness: 0.92 }));
  label.position.set(-2.55, 0.106, 0);
  const slip = new Mesh(new BoxGeometry(2.2, 0.018, 2.2), glassMat);
  slip.position.set(1.6, 0.13, 0);
  // the sample: a squashed, irregular drop between slide and slip
  const geo = new CylinderGeometry(0.78, 0.78, 0.02, 96, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i); const z = pos.getZ(i);
    const a = Math.atan2(z, x);
    const k = 1 + 0.09 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 7 + 2) + 0.03 * Math.sin(a * 13);
    pos.setX(i, x * k); pos.setZ(i, z * k);
  }
  geo.computeVertexNormals();
  const sample = new Mesh(geo, new MeshPhysicalMaterial({ color: '#5a0508', emissive: '#ffffff', emissiveIntensity: 0.75, emissiveMap: radialTex([[0, '#d42a2e'], [0.62, '#9a0d14'], [0.86, '#5c050a'], [0.93, '#3a0206'], [1, '#6a0a10']]), roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 }));
  sample.position.set(1.6, 0.11, 0);
  [glass, label, slip, sample].forEach((m) => { m.castShadow = true; m.receiveShadow = true; });
  // a light box under the slide, as on an evidence bench: the sample glows
  // red through the glass and every edge of the slide catches the light
  const box = new Mesh(new PlaneGeometry(9.6, 4.2), new MeshBasicMaterial({ color: new Color(1.35, 1.36, 1.38), map: radialTex([[0, '#ffffff'], [0.55, '#e9edf0'], [1, '#9aa3a8']]) }));
  box.rotation.x = -Math.PI / 2;
  box.position.set(0.3, -0.002, 0);
  const rim = new Mesh(new BoxGeometry(9.9, 0.08, 4.5), new MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.4, metalness: 0.6 }));
  rim.position.set(0.3, -0.07, 0);
  g.add(glass, label, slip, sample, box, rim);
  return g;
}

/* ------------------------------------------------------- drop and splash */
function dropAndSplash() {
  const r = rng(5);
  const mat = blood();
  const g = new Group();

  const dg = new SphereGeometry(0.2, 48, 32);
  const dp = dg.attributes.position;
  for (let i = 0; i < dp.count; i += 1) {
    const y = dp.getY(i);
    if (y > 0) { const k = 1 - (y / 0.2) * 0.55; dp.setX(i, dp.getX(i) * k); dp.setZ(i, dp.getZ(i) * k); dp.setY(i, y * 1.5); }
  }
  dg.computeVertexNormals();
  const drop = new Mesh(dg, mat);
  drop.castShadow = true;
  g.add(drop);

  const splash = new Group();
  const f = 0.85 / 44; // the drawn splat's units into world units
  const pg = new SphereGeometry(1, 96, 24, 0, Math.PI * 2, 0, Math.PI / 2);
  const pp = pg.attributes.position;
  for (let i = 0; i < pp.count; i += 1) {
    const x = pp.getX(i); const z = pp.getZ(i);
    const a = Math.atan2(z, x);
    const k = 1 + 0.08 * Math.sin(a * 5 + 0.7) + 0.05 * Math.sin(a * 11 + 2.1) + 0.03 * Math.sin(a * 23);
    pp.setX(i, x * k); pp.setZ(i, z * k);
  }
  pg.computeVertexNormals();
  const pool = new Mesh(pg, mat);
  pool.scale.set(44 * f, 0.05, 44 * f);
  pool.receiveShadow = true;
  splash.add(pool);

  const unit = new SphereGeometry(1, 24, 16);
  const spikes = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2 + r() * 0.3;
    const len = 46 + r() * 26;
    const w = 3 + r() * 5;
    const m = new Mesh(unit, mat);
    m.rotation.y = -a;
    m.userData = { a, d: len * 0.62 * f, sx: len * 0.42 * f, sz: w * f };
    splash.add(m);
    return m;
  });
  const sats = Array.from({ length: 9 }, () => {
    const a = r() * Math.PI * 2;
    const d = (82 + r() * 40) * f;
    const rad = (2 + r() * 4) * f * 1.2;
    const m = new Mesh(unit, mat);
    m.castShadow = true;
    m.userData = { a, d, rad, h: 0.35 + r() * 0.5 };
    splash.add(m);
    return m;
  });
  g.add(splash);

  return {
    group: g,
    update(p) {
      const kf = range(p, 0.18, 0.27);
      drop.visible = p > 0.18 && p < 0.27;
      drop.position.y = 0.2 + 5.6 * (1 - kf * kf);
      drop.scale.set(1 - kf * 0.12, 1 + kf * 0.25, 1 - kf * 0.12);
      splash.visible = p >= 0.27;
      const k = range(p, 0.27, 0.3);
      const e = ease(k);
      pool.scale.set(44 * f * (0.1 + 0.9 * e), 0.05 + 0.1 * (1 - e), 44 * f * (0.1 + 0.9 * e));
      spikes.forEach((m) => {
        const { a, d, sx, sz } = m.userData;
        m.position.set(Math.cos(a) * d * e, 0, Math.sin(a) * d * e);
        m.scale.set(sx * Math.max(0.05, e), 0.03, sz);
      });
      sats.forEach((m) => {
        const { a, d, rad, h } = m.userData;
        const air = Math.sin(Math.PI * Math.min(1, k * 1.05));
        m.position.set(Math.cos(a) * d * e, rad * 0.4 + air * h, Math.sin(a) * d * e);
        const flat = k >= 0.95 ? 0.45 : 1;
        m.scale.set(rad, rad * flat, rad);
      });
    },
  };
}

/* ---------------------------------------------------------- blood orange */
function faceTex() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const g = c.getContext('2d');
  const C = S / 2;
  const r = rng(77);
  g.fillStyle = '#b8501a'; g.beginPath(); g.arc(C, C, C, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#efdfc4'; g.beginPath(); g.arc(C, C, C * 0.95, 0, Math.PI * 2); g.fill();
  const pulp = g.createRadialGradient(C, C, 10, C, C, C * 0.89);
  pulp.addColorStop(0, '#b8282a'); pulp.addColorStop(0.5, '#7e1019'); pulp.addColorStop(1, '#4e0710');
  g.fillStyle = pulp; g.beginPath(); g.arc(C, C, C * 0.89, 0, Math.PI * 2); g.fill();
  // juice vesicles, long along the radius
  for (let i = 0; i < 4200; i += 1) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * C * 0.86;
    g.save();
    g.translate(C + Math.cos(a) * d, C + Math.sin(a) * d);
    g.rotate(a);
    const l = 0.35 + r() * 0.3;
    g.fillStyle = r() < 0.45 ? `rgba(214,62,52,${l})` : `rgba(70,4,12,${l})`;
    g.beginPath(); g.ellipse(0, 0, 6 + r() * 8, 1.6 + r() * 1.6, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  g.strokeStyle = 'rgba(244,230,210,.85)';
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2 + (r() - 0.5) * 0.08;
    g.lineWidth = 3 + r() * 2;
    g.beginPath(); g.moveTo(C, C);
    g.quadraticCurveTo(C + Math.cos(a + 0.06) * C * 0.45, C + Math.sin(a + 0.06) * C * 0.45, C + Math.cos(a) * C * 0.89, C + Math.sin(a) * C * 0.89);
    g.stroke();
  }
  g.fillStyle = '#f1e2c8'; g.beginPath(); g.arc(C, C, 16, 0, Math.PI * 2); g.fill();
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function orange() {
  const R = 1;
  const peelN = normalTex(256, { cells: 48, seed: 9, strength: 1.4 });
  peelN.repeat.set(3, 2);
  const peelGeo = new SphereGeometry(R, 96, 64, 0, Math.PI);
  const cols = new Float32Array(peelGeo.attributes.position.count * 3);
  const a = new Color('#c5591d'); const b = new Color('#7c1c14'); const c = new Color();
  const pp = peelGeo.attributes.position;
  for (let i = 0; i < pp.count; i += 1) {
    const n = 0.5 + 0.5 * Math.sin(pp.getX(i) * 3.1 + pp.getY(i) * 2.3) * Math.sin(pp.getZ(i) * 2.7 + 1.3);
    c.copy(a).lerp(b, Math.max(0, n - 0.35) * 1.2);
    cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
  }
  peelGeo.setAttribute('color', new BufferAttribute(cols, 3));
  const peel = new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, normalMap: peelN, sheen: 0.4, sheenColor: '#ffb070', clearcoat: 0.3, clearcoatRoughness: 0.5, envMapIntensity: 0.6 });
  const face = new MeshPhysicalMaterial({ map: faceTex(), roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.18, specularIntensity: 0.4, envMapIntensity: 0.3 });
  const faceGeo = new CircleGeometry(R * 0.999, 96);

  const half = (side) => {
    const pivot = new Group();
    const h = new Group();
    const shell = new Mesh(peelGeo, peel);
    const cut = new Mesh(faceGeo, face);
    cut.rotation.y = Math.PI; // the half spans z ≥ 0; its cut faces −z
    shell.castShadow = true; cut.castShadow = true;
    h.add(shell, cut);
    h.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2; // cut plane onto x = 0
    pivot.add(h);
    return pivot;
  };
  const right = half(1);
  const left = half(-1);
  const g = new Group();
  g.add(right, left);

  const juice = new MeshPhysicalMaterial({ color: '#6e0a12', roughness: 0.08, clearcoat: 1, specularIntensity: 0.4, envMapIntensity: 0.35 });
  const drops = [[0.15, 0.6, 0.11], [-0.4, 1.1, 0.07], [0.55, 1.25, 0.05]].map(([x, z, s]) => {
    const m = new Mesh(new SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), juice);
    m.position.set(x, 0.001, z);
    m.userData.s = s;
    g.add(m);
    return m;
  });

  return {
    group: g,
    update(p) {
      const k = ease(range(p, 0.41, 0.48));
      right.position.set(0.02 + k * 1.3, R, 0);
      right.rotation.set(0, -k * 0.25, -k * Math.PI * 0.45);
      left.position.set(-0.02 - k * 1.3, R, 0);
      left.rotation.set(0, k * 0.25 - k * 0.14, k * Math.PI * 0.45);
      drops.forEach((m) => { const s = m.userData.s * k; m.scale.set(s, s * 0.3, s); m.visible = k > 0.02; });
    },
  };
}

/* ------------------------------------------------------------------ floss */
function floss() {
  const g = new Group();
  const caseMat = new MeshPhysicalMaterial({ color: '#f4f2ee', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 });
  const lidMat = new MeshPhysicalMaterial({ color: '#9fd3c4', roughness: 0.1, transmission: 0.7, thickness: 0.3, clearcoat: 1 });
  const body = new Mesh(new RoundedBoxGeometry(1.2, 0.42, 0.85, 4, 0.14), caseMat);
  body.position.y = 0.21;
  const lid = new Mesh(new RoundedBoxGeometry(1.2, 0.16, 0.85, 4, 0.08), lidMat);
  lid.position.y = 0.48;
  const cutter = new Mesh(new BoxGeometry(0.18, 0.04, 0.3), new MeshStandardMaterial({ color: '#c9ccd0', metalness: 1, roughness: 0.25 }));
  cutter.position.set(0.56, 0.5, 0);
  [body, lid].forEach((m) => { m.castShadow = true; m.receiveShadow = true; });
  g.add(body, lid, cutter);

  const A = new Vector3(0.6, 0.5, 0);
  const B = new Vector3(9.5, 4.6, -0.8);
  const strandMat = new MeshPhysicalMaterial({ color: '#3f9c86', roughness: 0.35, sheen: 0.6, sheenColor: '#bff0e0', clearcoat: 0.4 });
  const pts = Array.from({ length: 48 }, (_, i) => new Vector3().lerpVectors(A, B, i / 47));
  const curve = new CatmullRomCurve3(pts);
  // One buffer, rewritten as the strand tightens: no new geometry (and no
  // new GPU buffers) per scroll frame.
  const strand = new Mesh(new TubeGeometry(curve, 160, 0.024, 8), strandMat);
  strand.geometry.attributes.position.setUsage(35048); // DynamicDrawUsage
  strand.geometry.attributes.normal.setUsage(35048);
  strand.castShadow = true;
  g.add(strand);
  let lastK = -1;

  return {
    group: g,
    update(p, t) {
      const k = Math.round(ease(range(p, 0.6, 0.68)) * 200) / 200;
      if (k === lastK) return;
      lastK = k;
      const slack = 1 - k;
      pts.forEach((v, i) => {
        const u = i / (pts.length - 1);
        v.lerpVectors(A, B, u);
        v.y -= slack * 4 * u * (1 - u) * 3.2;
        v.z += slack * Math.sin(u * 9 + t * 0.2) * 0.25 * u * (1 - u) * 4;
        v.y = Math.max(0.014, v.y);
      });
      curve.points = pts;
      curve.updateArcLengths?.();
      const next = new TubeGeometry(curve, 160, 0.024, 8);
      const geo = strand.geometry;
      geo.attributes.position.array.set(next.attributes.position.array);
      geo.attributes.normal.array.set(next.attributes.normal.array);
      geo.attributes.position.needsUpdate = true;
      geo.attributes.normal.needsUpdate = true;
      geo.computeBoundingSphere();
      next.dispose();
    },
  };
}

/* ------------------------------------------------------------------- door */
function door() {
  const g = new Group();
  const plaster = new MeshStandardMaterial({ color: '#e4ddd1', roughness: 0.9, normalMap: normalTex(256, { cells: 24, seed: 4, strength: 0.6 }) });
  const trim = new MeshStandardMaterial({ color: '#efe9df', roughness: 0.5 });
  const W = 1.0; const H = 2.2;
  const add = (geo, mat, x, y, z) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  add(new BoxGeometry(14, 9, 0.2), plaster, -7 - W / 2, 4.5, 0);
  add(new BoxGeometry(14, 9, 0.2), plaster, 7 + W / 2, 4.5, 0);
  add(new BoxGeometry(W, 9 - H, 0.2), plaster, 0, H + (9 - H) / 2, 0);
  add(new BoxGeometry(0.1, H + 0.1, 0.26), trim, -W / 2 - 0.05, H / 2, 0);
  add(new BoxGeometry(0.1, H + 0.1, 0.26), trim, W / 2 + 0.05, H / 2, 0);
  add(new BoxGeometry(W + 0.2, 0.1, 0.26), trim, 0, H + 0.05, 0);
  const floor = add(new PlaneGeometry(20, 20), new MeshPhysicalMaterial({ color: '#b59a7c', roughness: 0.38, roughnessMap: noiseTex(256, { cells: 6, seed: 2 }), clearcoat: 0.5, clearcoatRoughness: 0.3 }), 0, 0, 5);
  floor.rotation.x = -Math.PI / 2;
  floor.castShadow = false;

  // the leaf, hinged on its left edge, with two raised panels and a brass knob
  const hinge = new Group();
  hinge.position.set(-W / 2, 0, 0.02);
  const paint = new MeshPhysicalMaterial({ color: '#2f3a3a', roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  const leaf = new Mesh(new BoxGeometry(W, H, 0.06), paint);
  leaf.position.set(W / 2, H / 2, 0);
  leaf.castShadow = true;
  hinge.add(leaf);
  [[1.35, 0.8], [0.45, 0.62]].forEach(([y, h]) => {
    const pnl = new Mesh(new RoundedBoxGeometry(W * 0.7, h, 0.03, 2, 0.01), paint);
    pnl.position.set(W / 2, y, 0.04);
    hinge.add(pnl);
  });
  const brass = new MeshStandardMaterial({ color: '#c9a25a', metalness: 1, roughness: 0.22 });
  const knob = new Mesh(new SphereGeometry(0.045, 24, 16), brass);
  knob.position.set(W - 0.1, 1.0, 0.1);
  hinge.add(knob);
  g.add(hinge);

  // outside: overexposed morning, and the sun that throws the door's shape in
  const out = new Mesh(new PlaneGeometry(14, 8), new MeshBasicMaterial({ color: new Color(5.5, 5.1, 4.4) }));
  out.position.set(0, 2, -3.5);
  g.add(out);
  const sun = new SpotLight('#fff1dc', 0, 30, 0.55, 0.35, 1);
  sun.position.set(0.8, 3.2, -4.5);
  sun.target.position.set(-0.2, 0, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0005;
  g.add(sun, sun.target);

  return {
    group: g,
    sun,
    update(p) {
      const k = ease(range(p, 0.76, 0.84));
      hinge.rotation.y = -k * 1.45;
      sun.intensity = 40 + k * 420;
    },
  };
}

/* ---------------------------------------------------------------- the set */
export default function ColdOpenGL({ progress, reduced = false, className = '' }) {
  const ref = useGL((renderer) => {
    renderer.shadowMap.enabled = true;
    const scene = new Scene();
    const dayEnv = studioEnv(renderer, 0.04);
    // the lab: one softbox overhead and a thin strip behind, nothing else
    const lab = new Scene();
    const panel = (w, h, x, y, z, e) => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(e, e, e * 0.97) })); m.position.set(x, y, z); m.lookAt(0, 0, 0); lab.add(m); };
    panel(6, 3, -3, 8, 2, 4);
    panel(10, 0.6, 0, 2, -8, 6);
    panel(2, 4, 8, 3, 0, 1.2);
    const nightEnv = envFrom(renderer, lab, 0.03);

    const camera = new PerspectiveCamera(30, 1, 0.5, 300);
    const hemi = new HemisphereLight('#fff8ee', '#b9ad9c', 0.6);
    const key = new DirectionalLight('#fff1e0', 2.4);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.5, far: 30 });
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    const lamp = new SpotLight('#ffe6c8', 0, 40, 0.42, 0.6, 1.6);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(1024, 1024);
    scene.add(hemi, key, key.target, lamp, lamp.target);

    // the counter for the morning shots; a black lab bench for the hero
    const counter = new Mesh(new PlaneGeometry(80, 80), new MeshPhysicalMaterial({
      color: '#f1ece3', roughness: 0.3, roughnessMap: noiseTex(256, { cells: 5, seed: 7 }), clearcoat: 0.4, clearcoatRoughness: 0.2,
    }));
    counter.rotation.x = -Math.PI / 2;
    counter.receiveShadow = true;
    const bench = new Mesh(new PlaneGeometry(80, 80), new MeshPhysicalMaterial({ color: '#060606', roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12 }));
    bench.rotation.x = -Math.PI / 2;
    bench.position.y = -0.11;
    bench.receiveShadow = true;
    scene.add(counter, bench);

    const hero = slide();
    const splash = dropAndSplash();
    const fruit = orange();
    const thread = floss();
    const exit = door();
    scene.add(hero, splash.group, fruit.group, thread.group, exit.group);

    const post = createPost(renderer, scene, camera, { bloom: 0.55, radius: 0.5, threshold: 1.15, ca: 0.0015, vignette: 0.32, grain: 0.04 });
    const fade = new ShaderPass(FadeShader);
    post.composer.addPass(fade);

    const bgDark = new Color(K1);
    const bgDay = new Color(BONE);
    const k1v = hexVec(K1);
    const bonev = hexVec(BONE);
    const fogDay = new Fog(BONE, 14, 40);
    const fogLab = new Fog('#050505', 10, 30);

    let W = 1; let H = 1;
    let anchors = [];
    const host = () => renderer.domElement.parentElement;
    const measure = () => {
      const h = host();
      const stage = h?.parentElement;
      if (!stage) return;
      const s = h.getBoundingClientRect();
      anchors = [...stage.querySelectorAll('.dex-shot__pic')].map((el) => {
        const r = el.getBoundingClientRect();
        return [r.left + r.width / 2 - s.left, r.top + r.height / 2 - s.top];
      });
    };

    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    const onMove = (e) => { mouse.tx = e.clientX / window.innerWidth - 0.5; mouse.ty = e.clientY / window.innerHeight - 0.5; };
    window.addEventListener('pointermove', onMove);

    const target = new Vector3();
    const dir = new Vector3();
    // frame a world point at a screen point, with an object of size S at P px
    const frameShot = (tx, ty, tz, dx, dy, dz, S, P, ax, ay, push) => {
      target.set(tx, ty, tz);
      dir.set(dx + mouse.x * 0.12, dy - mouse.y * 0.06, dz).normalize();
      const D = (S * H) / (P * 2 * Math.tan((camera.fov * Math.PI) / 360)) * (1 - push * 0.07);
      camera.position.copy(target).addScaledVector(dir, D);
      if (scene.fog) { scene.fog.near = D * 1.25; scene.fog.far = D * 3.2; }
      camera.lookAt(target);
      camera.setViewOffset(W, H, W / 2 - ax, H / 2 - ay, W, H);
      camera.updateProjectionMatrix();
    };

    // Link every shot's shaders now, while the set is still off screen or
    // behind the opening, instead of on the frame each shot first cuts in.
    // (frame() resets all of this state every time it runs.)
    try {
      [hero, splash.group, fruit.group, thread.group, exit.group, counter, bench].forEach((o) => { o.visible = true; });
      scene.environment = dayEnv;
      scene.fog = fogDay;
      renderer.compile(scene, camera);
    } catch { /* first render compiles instead */ }

    const keyAt = (x, y, z) => {
      key.target.position.set(x, y, z);
      key.position.set(x - 3, y + 7, z + 3.5);
    };

    return {
      resize(w, h) {
        W = w; H = h;
        camera.aspect = w / h;
        post.setSize(w, h);
        measure();
      },
      frame(t) {
        const p = reduced ? 0 : readP(progress, 0);
        mouse.x += (mouse.tx - mouse.x) * 0.04;
        mouse.y += (mouse.ty - mouse.y) * 0.04;
        if (!anchors.length) measure();
        const wide = W >= 900;

        const vis = [
          p < 0.09 ? 1 : Math.max(0, 1 - (p - 0.09) / 0.06),
          beat(p, 0.16, 0.2, 0.34, 0.37),
          beat(p, 0.37, 0.41, 0.53, 0.56),
          beat(p, 0.56, 0.6, 0.71, 0.74),
          beat(p, 0.74, 0.77, 0.84, 0.87),
        ];
        const shot = p < 0.155 ? 0 : p < 0.37 ? 1 : p < 0.56 ? 2 : p < 0.74 ? 3 : p < 0.875 ? 4 : -1;
        const day = range(p, 0.13, 0.17) * (1 - range(p, 0.84, 0.88));
        fade.uniforms.uBg.value.copy(k1v).lerp(bonev, day);
        fade.uniforms.uVis.value = shot < 0 ? 0 : vis[shot];

        hero.visible = shot === 0;
        bench.visible = shot === 0;
        counter.visible = shot > 0 && shot < 4;
        splash.group.visible = shot === 1;
        fruit.group.visible = shot === 2;
        thread.group.visible = shot === 3;
        exit.group.visible = shot === 4;
        // Bloom is for the hero's light box only. The day shots have no
        // emitters, and their bone counter is lit well past the threshold,
        // so bloom there just washes the blood and the orange out to white.
        post.setBloom(shot === 0);
        // A shadow map is drawn for every shadow-casting light, lit or not:
        // only refresh the one that is on (the others contribute nothing).
        lamp.shadow.autoUpdate = shot === 0;
        key.shadow.autoUpdate = shot > 0 && shot < 4;
        exit.sun.shadow.autoUpdate = shot === 4;
        lamp.intensity = shot === 0 ? 260 : 0;
        key.intensity = shot > 0 && shot < 4 ? 2.4 : 0;
        hemi.intensity = shot === 0 ? 0.02 : shot === 4 ? 0.35 : 0.6;
        scene.environment = shot === 0 ? nightEnv : dayEnv;
        scene.background = shot === 0 ? bgDark : bgDay;
        scene.fog = shot === 0 ? fogLab : fogDay;
        renderer.toneMappingExposure = shot === 0 ? 1 : shot === 4 ? 0.9 : 1.08;
        if (shot < 0) { post.render(t); return; }

        const anchor = (i) => anchors[i - 1] || [W / 2, H * 0.4];
        if (shot === 0) {
          hero.rotation.y = -0.22 + Math.sin(t * 0.12) * 0.08 + mouse.x * 0.15;
          lamp.position.set(-5, 6, 2.5);
          lamp.target.position.set(1, 0, 0);
          const [ax, ay] = wide ? [W * 0.74, H * 0.52] : [W * 0.5, H * 0.84];
          frameShot(0.3, 0, 0, 0, 0.62, 1, 9.6, wide ? Math.min(W * 0.34, 540) : W * 0.85, ax, ay, range(p, 0, 0.15));
        } else if (shot === 1) {
          splash.update(p);
          keyAt(0, 0, 0);
          const [ax, ay] = anchor(1);
          frameShot(0, 0.15, 0, 0, 1.15, 1, 3.6, 330, ax, ay, range(p, 0.16, 0.37));
        } else if (shot === 2) {
          fruit.update(p);
          keyAt(0, 0, 0);
          const [ax, ay] = anchor(2);
          frameShot(0, 0.7, 0, 0, 0.85, 1, 5, 400, ax, ay, range(p, 0.37, 0.56));
        } else if (shot === 3) {
          thread.update(p, t);
          keyAt(1.5, 0, 0);
          const [ax, ay] = anchor(3);
          frameShot(1.6, 0.6, 0, 0.12, 0.55, 1, 5, 440, ax, ay, range(p, 0.56, 0.74));
        } else {
          exit.update(p);
          const [ax, ay] = anchor(4);
          frameShot(0, 1.15, 0, 0.32, 0.1, 1, 3.2, 330, ax, ay, range(p, 0.74, 0.87));
        }
        post.render(t);
      },
      dispose() {
        window.removeEventListener('pointermove', onMove);
        post.dispose();
        dayEnv.dispose();
        nightEnv.dispose();
        disposeScene(scene);
      },
    };
  }, [], { maxDpr: 1.5, still: reduced, antialias: false });
  return <div ref={ref} className={`dex-opengl ${className}`} aria-hidden="true" />;
}
