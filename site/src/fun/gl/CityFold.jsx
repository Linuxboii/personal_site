import {
  AdditiveBlending, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DirectionalLight,
  FogExp2, Group, HemisphereLight, InstancedMesh, LineSegments, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  Object3D, PerspectiveCamera, PlaneGeometry, Quaternion, Scene, ShaderMaterial, SphereGeometry, Vector3,
} from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { useGL, seeded, readP, isLite } from './useGL.js';
import { NOISE, createPost, disposeScene } from './real.js';

/* THE FOLD.
   A city at night in the rain, on a street grid. Scroll bends the far half
   of the city up into a wall and then over your head into a ceiling — two
   hinges, so the street becomes a cube around you.

   Realism, layer by layer (all procedural, nothing downloaded):
   - facades: concrete lit by a cold moon and warm sodium bounce from the
     street; windows are rooms — tungsten, fluorescent, the blue flicker of a
     TV, some with blinds half down — emitted in HDR so only they bloom;
     unlit glass reflects the sky with Fresnel
   - the street: wet asphalt with puddles, lamp pools, lane paint; the near
     street is a real mirror (Reflector) broken up by rain ripples
   - sodium streetlamps, aviation beacons on the tall roofs, traffic: white
     headlights coming at you, red tail lights going away
   - rain streaks around the camera, a low cloud deck lit orange from below,
     fog that matches the cloud light
   - post: bloom on emitters, ACES, lens fringe, vignette, grain
   Colours in the shaders are linear. */

const FOG_HI = new Color(0.012, 0.016, 0.024);
const FOG_LO = new Color(0.05, 0.032, 0.022);
const LAMP = new Color(1.0, 0.46, 0.13);
const DENSITY = 0.0085;

const STREET = /* glsl */ `
  // Shared street surface: returns albedo-lit colour, sets wet mask and lamp light.
  vec3 street(vec2 p, out float wet, out float pool) {
    float x = p.x; float z = p.y; float ax = abs(x);
    float avenue = step(ax, 5.0);
    float sideStreet = step(abs(mod(ax - 5.0, 16.0) - 14.0), 2.0);
    float crossSt = step(mod(-z, 14.0), 4.0);
    float road = max(avenue, max(sideStreet, crossSt));
    float grit = vnoise(p * 3.1) * 0.6 + vnoise(p * 11.0) * 0.4;
    vec3 asphalt = vec3(0.010, 0.011, 0.013) * (0.7 + 0.6 * grit);
    vec2 slab = abs(fract(p * 0.5) - 0.5);
    vec3 walk = vec3(0.034, 0.033, 0.034) * (0.85 + 0.3 * grit) * (1.0 - 0.35 * step(0.47, max(slab.x, slab.y)));
    vec3 base = mix(walk, asphalt, road);
    float dash = step(ax, 0.08) * step(fract(z * 0.18), 0.5) * avenue;
    float lane = step(abs(ax - 2.9), 0.05) * step(fract(z * 0.25), 0.3) * avenue;
    base = mix(base, vec3(0.42, 0.38, 0.30), max(dash, lane) * 0.85);
    float curb = step(abs(ax - 5.0), 0.1);
    base = mix(base, vec3(0.09, 0.09, 0.1), curb);
    // sodium lamps on both kerbs every 14m
    float lz = floor((z + 2.0) / 14.0 + 0.5) * 14.0 - 2.0;
    float dl = distance(p, vec2(-5.6, lz));
    float dr = distance(p, vec2(5.6, lz));
    pool = exp(-dl * dl * 0.05) + exp(-dr * dr * 0.05);
    wet = smoothstep(0.36, 0.56, fbm(p * 0.11 + 3.0)) * (0.45 + 0.55 * road);
    vec3 lit = base * (vec3(0.05, 0.055, 0.07) + ${LAMP.r.toFixed(3)} * vec3(1.0, 0.46, 0.13) * pool * 2.6);
    return lit;
  }
`;

const buildingVert = /* glsl */ `
  varying vec3 vLocal;
  varying vec3 vObj;
  varying vec3 vObjN;
  varying vec3 vN;
  varying vec3 vWorld;
  varying float vDepth;
  varying vec2 vSeed;
  varying float vH;
  void main() {
    vec4 local = vec4(position, 1.0);
    vec3 n = normal;
    #ifdef USE_INSTANCING
      local = instanceMatrix * local;
      n = mat3(instanceMatrix) * normal;
      vSeed = instanceMatrix[3].xz;
      vH = length(instanceMatrix[1].xyz);
    #else
      vSeed = vec2(0.0);
      vH = 10.0;
    #endif
    vObj = position;
    vObjN = normal;
    vLocal = local.xyz;
    vec4 world = modelMatrix * local;
    vWorld = world.xyz;
    vN = normalize(mat3(modelMatrix) * n);
    vec4 mv = viewMatrix * world;
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const buildingFrag = /* glsl */ `
  uniform vec3 uFogHi;
  uniform vec3 uFogLo;
  uniform float uDensity;
  uniform float uTime;
  varying vec3 vLocal;
  varying vec3 vObj;
  varying vec3 vObjN;
  varying vec3 vN;
  varying vec3 vWorld;
  varying float vDepth;
  varying vec2 vSeed;
  varying float vH;
  ${NOISE}

  vec3 skyRefl(vec3 r) {
    float y = clamp(r.y, -1.0, 1.0);
    vec3 hi = vec3(0.004, 0.006, 0.012);
    vec3 lo = vec3(0.06, 0.035, 0.022);
    return mix(lo, hi, smoothstep(-0.1, 0.6, y));
  }

  void main() {
    vec3 n = normalize(vN);
    vec3 V = normalize(cameraPosition - vWorld);
    float tone = hash12(vSeed * 0.37);
    vec3 albedo = mix(vec3(0.045, 0.048, 0.052), vec3(0.11, 0.105, 0.1), tone);
    float v = vLocal.y;
    // weathering: rain streaks down the concrete, darker near the ground
    float streak = vnoise(vec2((vLocal.x + vLocal.z) * 4.0, v * 0.25 + tone * 9.0));
    albedo *= 0.75 + 0.35 * streak;
    albedo *= 0.94 + 0.06 * step(0.5, fract(v / 3.2));

    vec3 moonDir = normalize(vec3(-0.45, 0.75, 0.35));
    vec3 light = vec3(0.08, 0.1, 0.15) * max(dot(n, moonDir), 0.0) + vec3(0.025, 0.028, 0.035);
    // sodium bounce from the street, strongest on the lower floors
    light += vec3(1.0, 0.46, 0.13) * 0.35 * exp(-v * 0.22);
    vec3 col = albedo * light;

    bool side = abs(vObjN.y) < 0.5;
    if (side) {
      float u = abs(vObjN.x) > 0.5 ? vLocal.z : vLocal.x;
      vec2 g = vec2(u * 3.4, v * 2.6);
      vec2 c = floor(g);
      vec2 f = fract(g);
      float win = step(0.14, f.x) * step(f.x, 0.86) * step(0.24, f.y) * step(f.y, 0.86);
      float h = hash12(c + vSeed * 7.13);
      float h2 = hash12(c * 1.7 + vSeed.yx);
      float lit = step(0.72, h);
      // colour temperature of the room
      vec3 tint = vec3(1.0, 0.55, 0.22);
      if (h2 > 0.55) tint = vec3(1.0, 0.76, 0.48);
      if (h2 > 0.82) tint = vec3(0.72, 0.86, 1.0);
      float tv = step(0.95, h2);
      float flick = 1.0;
      if (tv > 0.5) {
        tint = vec3(0.32, 0.46, 1.0);
        flick = 0.55 + 0.45 * vnoise(vec2(uTime * 6.0 + h * 40.0, h));
      }
      // light falls off toward the ceiling; some have blinds half down
      float room = mix(1.0, 0.55, smoothstep(0.24, 0.86, f.y));
      float blinds = h2 > 0.35 && h2 < 0.5 ? mix(0.35, 1.0, step(0.5, fract(f.y * 16.0))) * step(f.y, 0.6) + step(0.6, f.y) * 0.2 : 1.0;
      vec3 emit = tint * (0.9 + 2.2 * pow(fract(h * 7.31), 2.0)) * room * blinds * flick;
      // unlit glass reflects the sky
      vec3 R = reflect(-V, n);
      float F = 0.04 + 0.96 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
      vec3 glass = vec3(0.002) + skyRefl(R) * (0.15 + 0.85 * F);
      vec3 wc = mix(glass, emit, lit);
      float upper = step(2.0, c.y);
      col = mix(col, wc, win * upper);
      // ground floor: shopfronts, half of them still open
      float shop = (1.0 - upper) * step(0.5, c.y) * step(0.1, f.y) * step(0.04, f.x) * step(f.x, 0.96);
      float open = step(0.55, hash12(vec2(floor(u * 0.5), vSeed.x)));
      vec3 shopCol = mix(glass, vec3(1.0, 0.66, 0.36) * 1.6, open);
      col = mix(col, shopCol, shop);
    } else {
      col = albedo * vec3(0.03, 0.035, 0.045);
    }

    // edge occlusion on the unit box
    vec3 a = abs(vObj - vec3(0.0, 0.5, 0.0));
    float e;
    if (abs(vObjN.x) > 0.5) e = max(a.y, a.z);
    else if (abs(vObjN.z) > 0.5) e = max(a.x, a.y);
    else e = max(a.x, a.z);
    col *= 1.0 - 0.3 * smoothstep(0.46, 0.5, e);
    col *= 0.35 + 0.65 * smoothstep(0.0, 5.0, v);

    float fog = 1.0 - exp(-pow(vDepth * uDensity, 2.0));
    vec3 fogCol = mix(uFogLo, uFogHi, smoothstep(0.0, 1.0, vDepth / 220.0));
    gl_FragColor = vec4(mix(col, fogCol, fog), 1.0);
  }
`;

const groundVert = /* glsl */ `
  varying vec2 vP;
  varying vec3 vWorld;
  varying float vDepth;
  void main() {
    vP = position.xz;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    vec4 mv = viewMatrix * w;
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const groundFrag = /* glsl */ `
  uniform vec3 uFogHi;
  uniform vec3 uFogLo;
  uniform float uDensity;
  varying vec2 vP;
  varying vec3 vWorld;
  varying float vDepth;
  ${NOISE}
  ${STREET}
  void main() {
    float wet; float pool;
    vec3 col = street(vP, wet, pool);
    // folded segments get a fake sheen in place of a mirror
    col += vec3(1.0, 0.46, 0.13) * pool * wet * 0.5;
    float fog = 1.0 - exp(-pow(vDepth * uDensity, 2.0));
    gl_FragColor = vec4(mix(col, mix(uFogLo, uFogHi, smoothstep(0.0, 1.0, vDepth / 220.0)), fog), 1.0);
  }
`;

/* The near street as a real mirror. Reflector requires color, tDiffuse and
   textureMatrix; everything else (puddles, ripples, lamps, fog) lives here. */
const MirrorShader = {
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    uTime: { value: 0 },
    uFogHi: { value: FOG_HI },
    uFogLo: { value: FOG_LO },
    uDensity: { value: DENSITY },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vWorld;
    varying float vDepth;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vec4 w = modelMatrix * vec4(position, 1.0);
      vWorld = w.xyz;
      vec4 mv = viewMatrix * w;
      vDepth = -mv.z;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec3 uFogHi;
    uniform vec3 uFogLo;
    uniform float uDensity;
    varying vec4 vUv;
    varying vec3 vWorld;
    varying float vDepth;
    ${NOISE}
    ${STREET}
    void main() {
      vec2 p = vWorld.xz;
      float wet; float pool;
      vec3 col = street(p, wet, pool);
      // rain ripples: expanding rings in cells, plus the asphalt's roughness
      vec2 cell = floor(p * 1.3);
      vec2 fc = fract(p * 1.3) - 0.5;
      float ph = fract(uTime * 0.9 + hash12(cell) * 7.0);
      float ring = sin((length(fc) - ph * 0.5) * 60.0) * exp(-ph * 4.0) * step(length(fc), ph * 0.5 + 0.02);
      vec2 rough = (vec2(vnoise(p * 9.0), vnoise(p * 9.0 + 17.0)) - 0.5) * mix(0.06, 0.004, wet);
      vec2 off = rough + vec2(ring) * 0.012 * wet;
      vec3 refl = texture2DProj(tDiffuse, vUv + vec4(off * vUv.w, 0.0, 0.0)).rgb;
      vec3 V = normalize(cameraPosition - vWorld);
      float F = 0.04 + 0.96 * pow(1.0 - max(V.y, 0.0), 5.0);
      col = col * (1.0 - wet * 0.6) + refl * mix(0.3, 1.0, wet) * (0.3 + 0.7 * F);
      float fog = 1.0 - exp(-pow(vDepth * uDensity, 2.0));
      gl_FragColor = vec4(mix(col, mix(uFogLo, uFogHi, smoothstep(0.0, 1.0, vDepth / 220.0)), fog), 1.0);
    }
  `,
};

const skyFrag = /* glsl */ `
  uniform float uTime;
  varying vec3 vDir;
  ${NOISE}
  void main() {
    vec3 d = normalize(vDir);
    vec3 col = mix(vec3(0.05, 0.032, 0.022), vec3(0.003, 0.004, 0.008), smoothstep(-0.05, 0.5, d.y));
    // a low cloud deck, lit orange from the city underneath
    vec2 uv = d.xz / max(d.y + 0.18, 0.05);
    float c = fbm(uv * 0.9 + vec2(uTime * 0.01, 0.0));
    float cover = smoothstep(0.35, 0.8, c);
    col = mix(col, vec3(0.09, 0.05, 0.03) * (0.5 + 0.8 * c), cover * smoothstep(-0.05, 0.25, d.y));
    gl_FragColor = vec4(col, 1.0);
  }
`;

function buildSegment(rand, zFrom, zTo, mat, roofs) {
  const m = new Matrix4();
  const q = new Quaternion();
  const s = new Vector3();
  const p = new Vector3();
  const items = [];
  for (let bz = zFrom; bz > zTo; bz -= 14) {
    for (const side of [-1, 1]) {
      for (let k = 0; k < 7; k++) {
        const x0 = 7 + k * 16;
        let cx = x0;
        while (cx < x0 + 12) {
          const w = 2.4 + rand() * 3.2;
          const d = 3 + rand() * 6;
          const tall = rand() < 0.08 ? 26 + rand() * 18 : 4 + rand() * (k === 0 ? 14 : 20);
          const zc = bz - 4 - d / 2 - rand() * (10 - d);
          items.push([side * (cx + w / 2), zc, w, tall, d]);
          if (tall > 24) roofs.push([side * (cx + w / 2), tall + 0.3, zc]);
          cx += w + 0.6;
        }
      }
    }
  }
  const mesh = new InstancedMesh(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), mat, items.length);
  items.forEach(([x, z, w, h, d], i) => {
    p.set(x, 0, z);
    s.set(w, h, d);
    m.compose(p, q, s);
    mesh.setMatrixAt(i, m);
  });
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

function ground(len, mat, zCenter) {
  const geo = new PlaneGeometry(260, len);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, zCenter);
  return new Mesh(geo, mat);
}

/* Sodium streetlamps on both kerbs, every 14m, matching the shader pools. */
function lamps(zFrom, zTo, poleMat, headMat) {
  const zs = [];
  for (let z = Math.ceil((zTo + 2) / 14) * 14 - 2; z <= zFrom; z += 14) zs.push(z);
  const n = zs.length * 2;
  const poles = new InstancedMesh(new CylinderGeometry(0.07, 0.1, 6, 8).translate(0, 3, 0), poleMat, n);
  const arms = new InstancedMesh(new BoxGeometry(1.2, 0.08, 0.1), poleMat, n);
  const heads = new InstancedMesh(new BoxGeometry(0.5, 0.1, 0.24), headMat, n);
  const o = new Object3D();
  let i = 0;
  zs.forEach((z) => {
    [-1, 1].forEach((sd) => {
      o.position.set(sd * 6.2, 0, z); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.updateMatrix();
      poles.setMatrixAt(i, o.matrix);
      o.position.set(sd * 5.7, 5.95, z); o.updateMatrix();
      arms.setMatrixAt(i, o.matrix);
      o.position.set(sd * 5.3, 5.88, z); o.updateMatrix();
      heads.setMatrixAt(i, o.matrix);
      i += 1;
    });
  });
  const g = new Group();
  g.add(poles, arms, heads);
  return g;
}

function rain(count = 2600) {
  const pos = new Float32Array(count * 6);
  const seed = new Float32Array(count * 6);
  const r = seeded(77);
  for (let i = 0; i < count; i += 1) {
    const x = (r() - 0.5) * 50;
    const y = r() * 30;
    const z = (r() - 0.5) * 50;
    for (let e = 0; e < 2; e += 1) {
      const k = (i * 2 + e) * 3;
      pos[k] = x; pos[k + 1] = y; pos[k + 2] = z;
      seed[k] = e; seed[k + 1] = r(); seed[k + 2] = 0.7 + r() * 0.6;
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new BufferAttribute(seed, 3));
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uCam: { value: new Vector3() } },
    vertexShader: /* glsl */ `
      attribute vec3 aSeed;
      uniform float uTime;
      uniform vec3 uCam;
      varying float vA;
      void main() {
        float speed = 22.0 * aSeed.z;
        vec3 p = position;
        p.y = mod(position.y - uTime * speed, 30.0);
        p.x += p.y * 0.08;
        p.y -= aSeed.x * 0.55 * aSeed.z;
        // wrap the box around the camera so rain is always near
        p.xz = uCam.xz + mod(p.xz - uCam.xz + 25.0, 50.0) - 25.0;
        p.y += uCam.y - 12.0;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vA = (1.0 - aSeed.x * 0.85) * smoothstep(40.0, 10.0, -mv.z) * smoothstep(2.5, 6.0, -mv.z);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main() { gl_FragColor = vec4(vec3(0.5, 0.52, 0.58) * vA * 0.12, 1.0); }
    `,
  });
  const lines = new LineSegments(geo, mat);
  lines.frustumCulled = false;
  return lines;
}

/* Traffic on the near avenue: dark bodies, white headlights coming at the
   camera on the left lanes, red tail lights going away on the right. */
function traffic(count = 16) {
  const body = new InstancedMesh(new BoxGeometry(1.8, 1.1, 4.2).translate(0, 0.75, 0), new MeshStandardMaterial({ color: '#0a0b0d', metalness: 0.7, roughness: 0.28 }), count);
  const lightsGeo = new BoxGeometry(0.34, 0.16, 0.06);
  const head = new InstancedMesh(lightsGeo, new MeshBasicMaterial({ color: new Color(9, 8.4, 7.4) }), count * 2);
  const tail = new InstancedMesh(lightsGeo, new MeshBasicMaterial({ color: new Color(6, 0.25, 0.15) }), count * 2);
  const r = seeded(5);
  const cars = Array.from({ length: count }, (_, i) => ({
    dir: i % 2 ? 1 : -1,
    lane: (i % 4 < 2 ? 1.6 : 3.4),
    off: r() * 70,
    speed: 7 + r() * 6,
  }));
  const o = new Object3D();
  const hide = new Matrix4().makeScale(0, 0, 0);
  const update = (t) => {
    cars.forEach((c, i) => {
      // dir 1 drives at the camera (+z) on the left lanes, -1 away on the right;
      // either way the lamps we see are on the +z face
      const s = (c.off + t * c.speed) % 70;
      const x = c.dir === 1 ? -c.lane : c.lane;
      const z = c.dir === 1 ? -30 + s : 40 - s;
      o.position.set(x, 0, z);
      o.updateMatrix();
      body.setMatrixAt(i, o.matrix);
      const on = c.dir === 1 ? head : tail;
      const off = c.dir === 1 ? tail : head;
      [-0.65, 0.65].forEach((dx, k) => {
        o.position.set(x + dx, 0.85, z + 2.12);
        o.updateMatrix();
        on.setMatrixAt(i * 2 + k, o.matrix);
        off.setMatrixAt(i * 2 + k, hide);
      });
    });
    body.instanceMatrix.needsUpdate = true;
    head.instanceMatrix.needsUpdate = true;
    tail.instanceMatrix.needsUpdate = true;
  };
  const g = new Group();
  g.add(body, head, tail);
  return { group: g, update };
}

export default function CityFold({ progress, reduced = false, className = '' }) {
  const ref = useGL((renderer, { still }) => {
    const lite = isLite();
    const scene = new Scene();
    scene.background = FOG_HI.clone();
    scene.fog = new FogExp2(FOG_LO.clone(), DENSITY);
    const camera = new PerspectiveCamera(58, 1, 0.1, 900);

    scene.add(new HemisphereLight('#1c2433', '#2a160b', 0.6));
    const moon = new DirectionalLight('#9fb3d9', 0.5);
    moon.position.set(-0.45, 0.75, 0.35);
    scene.add(moon);

    const sky = new Mesh(
      new SphereGeometry(600, 32, 16),
      new ShaderMaterial({
        side: BackSide, depthWrite: false, fog: false,
        uniforms: { uTime: { value: 0 } },
        vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }',
        fragmentShader: skyFrag,
      }),
    );
    sky.frustumCulled = false;
    sky.renderOrder = -1;
    scene.add(sky);

    const uniforms = { uFogHi: { value: FOG_HI }, uFogLo: { value: FOG_LO }, uDensity: { value: DENSITY }, uTime: { value: 0 } };
    const bMat = new ShaderMaterial({ vertexShader: buildingVert, fragmentShader: buildingFrag, uniforms });
    const gMat = new ShaderMaterial({ vertexShader: groundVert, fragmentShader: groundFrag, uniforms });
    const poleMat = new MeshStandardMaterial({ color: '#1a1c1f', metalness: 0.8, roughness: 0.45 });
    const headMat = new MeshBasicMaterial({ color: LAMP.clone().multiplyScalar(7) });
    const beaconMat = new MeshBasicMaterial({ color: new Color(7, 0.15, 0.08) });
    const rand = seeded(23);
    const roofs = [];

    // near segment: z 40 .. -30 — a real mirror for a street (unless lite)
    const near = new Group();
    let mirror = null;
    if (!lite) {
      mirror = new Reflector(new PlaneGeometry(260, 70), { shader: MirrorShader, textureWidth: 512, textureHeight: 512, clipBias: 0.003 });
      mirror.rotation.x = -Math.PI / 2;
      mirror.position.set(0, 0, 5);
      near.add(mirror);
    } else {
      near.add(ground(70, gMat, 5));
    }
    near.add(buildSegment(rand, 42, -30, bMat, roofs));
    near.add(lamps(40, -30, poleMat, headMat));
    const cars = traffic();
    near.add(cars.group);
    scene.add(near);

    // hinge A at z = -30: the wall
    const hingeA = new Group();
    hingeA.position.z = -30;
    hingeA.add(ground(42, gMat, -21));
    const roofsA = [];
    hingeA.add(buildSegment(rand, 0, -42, bMat, roofsA));
    hingeA.add(lamps(0, -42, poleMat, headMat));
    scene.add(hingeA);

    // hinge B at the top of the wall: the ceiling
    const hingeB = new Group();
    hingeB.position.z = -42;
    hingeB.add(ground(140, gMat, -70));
    const roofsB = [];
    hingeB.add(buildSegment(rand, 0, -140, bMat, roofsB));
    hingeB.add(lamps(0, -140, poleMat, headMat));
    hingeA.add(hingeB);

    const beaconGeo = new SphereGeometry(0.28, 10, 8);
    const addBeacons = (list, parent) => {
      if (!list.length) return;
      const b = new InstancedMesh(beaconGeo, beaconMat, list.length);
      const o = new Object3D();
      list.forEach(([x, y, z], i) => { o.position.set(x, y, z); o.updateMatrix(); b.setMatrixAt(i, o.matrix); });
      parent.add(b);
    };
    addBeacons(roofs, near);
    addBeacons(roofsA, hingeA);
    addBeacons(roofsB, hingeB);

    const drops = rain(lite ? 1200 : 2600);
    scene.add(drops);

    const post = createPost(renderer, scene, camera, { bloom: 0.85, radius: 0.6, threshold: 1.1, ca: 0.003, vignette: 0.5, grain: 0.055 });

    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    const onMove = (e) => {
      mouse.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      mouse.ty = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('pointermove', onMove);

    const look = new Vector3();
    const ease = (t) => t * t * (3 - 2 * t);
    const clamp = (v) => Math.min(1, Math.max(0, v));

    return {
      resize(w, h) {
        camera.aspect = w / h;
        camera.fov = w < h ? 75 : 58;
        camera.updateProjectionMatrix();
        post.setSize(w, h);
        if (mirror) {
          const pr = renderer.getPixelRatio();
          mirror.getRenderTarget().setSize(Math.round(w * pr * 0.6), Math.round(h * pr * 0.6));
        }
      },
      frame(t) {
        const pr = reduced ? 0 : readP(progress, 0);
        uniforms.uTime.value = t;
        sky.material.uniforms.uTime.value = t;
        if (mirror) mirror.material.uniforms.uTime.value = t;
        const a = ease(clamp(pr / 0.55));
        const b = ease(clamp((pr - 0.3) / 0.6));
        hingeA.rotation.x = a * Math.PI * 0.5;
        hingeB.rotation.x = b * Math.PI * 0.5;
        cars.update(t);
        beaconMat.color.setRGB(7, 0.15, 0.08).multiplyScalar(0.08 + 0.92 * (Math.sin(t * 2.4) > 0.55 ? 1 : 0));

        mouse.x += (mouse.tx - mouse.x) * 0.04;
        mouse.y += (mouse.ty - mouse.y) * 0.04;
        const idle = still ? 0 : Math.sin(t * 0.25) * 0.6;
        camera.position.set(mouse.x * 2.2 + idle, 2.2 + pr * 2 - mouse.y * 0.8, 30 - pr * 16);
        look.set(mouse.x * 4, 3 + ease(pr) * 34, -30 + pr * 6);
        camera.lookAt(look);
        camera.rotateZ(Math.sin(t * 0.2) * 0.01 + pr * 0.05);
        drops.material.uniforms.uTime.value = t;
        drops.material.uniforms.uCam.value.copy(camera.position);
        post.render(t);
      },
      dispose() {
        window.removeEventListener('pointermove', onMove);
        mirror?.dispose();
        post.dispose();
        disposeScene(scene);
      },
    };
  }, [], { maxDpr: 1.25, antialias: false, still: reduced });

  return <div ref={ref} className={`inc-gl ${className}`} aria-hidden="true" />;
}
