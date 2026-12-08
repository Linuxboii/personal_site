import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, ConeGeometry, DoubleSide, Group, InstancedMesh, Mesh,
  Object3D, PerspectiveCamera, PlaneGeometry, Points, Scene, ShaderMaterial,
} from 'three';
import { useGL, readP, seeded } from './useGL.js';
import { NOISE, createPost, disposeScene, dotTex } from './real.js';

/* THE CORRIDOR.
   A long hotel hallway: wallpaper, wainscot, doors with brass, carpet and a
   ceiling lamp every seven metres, all procedural. Light is physical-ish:
   each lamp falls off with distance squared, throws a visible cone through
   the dusty air, and the dust only shows where the light catches it.
   Scroll walks you forward while gravity rolls the whole hallway a full
   turn around you. Colours are linear; emitters are HDR so only they bloom. */

const LEN = 260;
const HALF_W = 2.1;
const HALF_H = 1.6;
const STEP = 7;
const Z0 = 10;

const vert = /* glsl */ `
  varying vec3 vP;
  varying float vDepth;
  void main() {
    vP = position;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const frag = /* glsl */ `
  uniform int uKind;        // 0 floor, 1 ceiling, 2 left wall, 3 right wall
  uniform float uTime;
  uniform vec3 uFog;
  varying vec3 vP;
  varying float vDepth;
  ${NOISE}

  float hash(float n) { return fract(sin(n) * 43758.5453); }
  vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }

  void main() {
    float z = vP.z;
    float lampZ = floor(z / ${STEP.toFixed(1)} + 0.5) * ${STEP.toFixed(1)};
    float lampId = lampZ / ${STEP.toFixed(1)};
    float dead = step(0.93, hash(lampId * 1.7));
    float flick = (0.9 + 0.1 * sin(uTime * 7.0 + lampId * 3.1) * step(0.85, hash(lampId))) * (1.0 - dead * 0.9);
    // two nearest lamps, inverse-square with a soft core
    float light = 0.0;
    for (int k = -1; k <= 1; k++) {
      float lz = lampZ + float(k) * ${STEP.toFixed(1)};
      float id = lz / ${STEP.toFixed(1)};
      float fl = (0.9 + 0.1 * sin(uTime * 7.0 + id * 3.1) * step(0.85, hash(id))) * (1.0 - step(0.93, hash(id * 1.7)) * 0.9);
      vec3 lp = vec3(0.0, ${(HALF_H - 0.08).toFixed(2)}, lz);
      float d2 = dot(vP - lp, vP - lp);
      light += fl * 3.2 / (1.0 + d2 * 1.4);
    }
    light += 0.02;

    vec3 col;
    vec3 emit = vec3(0.0);
    float grit = vnoise(vP.xz * 14.0 + vP.y * 7.0);
    if (uKind == 0) {
      vec2 c = vec2(vP.x, z) * 1.6;
      vec2 g = abs(fract(c + vec2(0.5 * step(0.5, fract(c.y * 0.5)), 0.0)) - 0.5);
      float diamond = step(g.x + g.y, 0.18);
      col = mix(lin(vec3(0.34, 0.07, 0.06)), lin(vec3(0.62, 0.42, 0.16)), diamond * 0.8);
      float runner = step(abs(abs(vP.x) - 1.3), 0.05);
      col = mix(col, lin(vec3(0.7, 0.5, 0.2)), runner);
      col *= 0.8 + 0.4 * grit; // pile
      col *= 1.0 - 0.25 * smoothstep(1.4, 2.1, abs(vP.x)); // worn edges darker
    } else if (uKind == 1) {
      col = lin(vec3(0.82, 0.76, 0.62));
      float disc = 1.0 - smoothstep(0.30, 0.34, length(vec2(vP.x, z - lampZ)));
      emit += vec3(1.0, 0.82, 0.58) * disc * 9.0 * flick;
      float beam = step(abs(fract(z / 3.5) - 0.5), 0.02);
      col = mix(col, lin(vec3(0.55, 0.45, 0.3)), beam);
    } else {
      float side = uKind == 2 ? 0.0 : 3.5;
      float y = vP.y;
      vec2 wp = vec2(z * 2.2, y * 2.2);
      vec2 cell = fract(wp) - 0.5;
      float motif = smoothstep(0.24, 0.2, length(cell * vec2(1.0, 0.6)));
      float stripe = step(0.92, fract(z * 1.1));
      col = mix(lin(vec3(0.62, 0.40, 0.20)), lin(vec3(0.72, 0.50, 0.26)), motif * 0.6);
      col = mix(col, lin(vec3(0.42, 0.24, 0.12)), stripe * 0.5);
      col *= 0.9 + 0.2 * vnoise(vec2(z, y) * 3.0); // age
      if (y < -0.55) {
        col = lin(vec3(0.24, 0.12, 0.07));
        float panel = step(0.08, fract(z * 0.8)) * step(fract(z * 0.8), 0.92) * step(-1.5, y) * step(y, -0.65);
        col = mix(col, lin(vec3(0.32, 0.17, 0.09)), panel);
      }
      float rail = step(abs(y + 0.55), 0.035);
      col = mix(col, lin(vec3(0.75, 0.55, 0.25)), rail);
      float dz = mod(z + side, ${STEP.toFixed(1)}) - 3.5;
      float door = step(abs(dz), 0.62) * step(y, 0.75);
      float frame = step(abs(dz), 0.75) * step(y, 0.88) * (1.0 - door);
      vec3 doorCol = lin(vec3(0.30, 0.15, 0.08) + 0.05 * step(0.5, fract((y + 1.6) * 1.8)));
      col = mix(col, lin(vec3(0.12, 0.06, 0.03)), frame);
      col = mix(col, doorCol, door);
      // a line of light under the doors of occupied rooms
      float occupied = step(0.6, hash(floor((z + side) / ${STEP.toFixed(1)}) + side));
      emit += vec3(1.0, 0.7, 0.4) * 2.5 * occupied * step(abs(dz), 0.58) * step(abs(y + ${HALF_H.toFixed(2)} - 0.01), 0.012);
      float knob = step(length(vec2(dz - 0.45, y + 0.1)), 0.05);
      col = mix(col, lin(vec3(1.0, 0.78, 0.38)), knob);
      float plaque = step(abs(dz), 0.14) * step(abs(y - 0.45), 0.07);
      col = mix(col, lin(vec3(0.95, 0.74, 0.34)), plaque);
      // brass catches the lamp
      emit += vec3(1.0, 0.75, 0.4) * (knob + plaque) * light * 0.35;
      float sconce = exp(-pow(length(vec2(dz, y - 1.05)) * 6.0, 2.0));
      emit += vec3(1.0, 0.66, 0.32) * sconce * 3.0;
      light += sconce * 0.6;
    }
    col = col * light + emit;
    float f = 1.0 - exp(-pow(vDepth * 0.045, 1.6));
    gl_FragColor = vec4(mix(col, uFog, f), 1.0);
  }
`;

function surface(kind, uniforms) {
  const mat = new ShaderMaterial({
    vertexShader: vert,
    fragmentShader: frag,
    uniforms: { ...uniforms, uKind: { value: kind } },
  });
  let geo;
  if (kind === 0 || kind === 1) {
    geo = new PlaneGeometry(HALF_W * 2, LEN, 1, 1);
    geo.rotateX(kind === 0 ? -Math.PI / 2 : Math.PI / 2);
    geo.translate(0, kind === 0 ? -HALF_H : HALF_H, -LEN / 2 + Z0);
  } else {
    geo = new PlaneGeometry(LEN, HALF_H * 2, 1, 1);
    geo.rotateY(kind === 2 ? Math.PI / 2 : -Math.PI / 2);
    geo.translate(kind === 2 ? -HALF_W : HALF_W, 0, -LEN / 2 + Z0);
  }
  return new Mesh(geo, mat);
}

/* Light you can see: an open cone under every lamp, brightest along its
   axis and fading to nothing at the floor and at its silhouette. */
function cones(uniforms) {
  const zs = [];
  for (let z = Math.floor(Z0 / STEP) * STEP; z > Z0 - LEN; z -= STEP) zs.push(z);
  const h = HALF_H * 2 - 0.1;
  const geo = new ConeGeometry(1.35, h, 32, 1, true);
  geo.translate(0, -h / 2, 0);
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    uniforms,
    vertexShader: /* glsl */ `
      varying float vEdge;
      varying float vY;
      varying float vDepth;
      varying float vId;
      void main() {
        vec4 w = instanceMatrix * vec4(position, 1.0);
        vec4 mv = modelViewMatrix * w;
        vec3 n = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        vEdge = abs(dot(n, normalize(-mv.xyz)));
        vY = -position.y / ${h.toFixed(2)};
        vDepth = -mv.z;
        vId = instanceMatrix[3].z / ${STEP.toFixed(1)};
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying float vEdge;
      varying float vY;
      varying float vDepth;
      varying float vId;
      float hash(float n) { return fract(sin(n) * 43758.5453); }
      void main() {
        float dead = step(0.93, hash(vId * 1.7));
        float a = pow(vEdge, 3.0) * (1.0 - vY) * smoothstep(0.0, 0.12, vY);
        a *= smoothstep(0.3, 2.5, vDepth) * exp(-vDepth * 0.03);
        gl_FragColor = vec4(vec3(1.0, 0.78, 0.5) * a * 0.11 * (1.0 - dead), 1.0);
      }
    `,
  });
  const mesh = new InstancedMesh(geo, mat, zs.length);
  const o = new Object3D();
  zs.forEach((z, i) => {
    o.position.set(0, HALF_H - 0.04, z);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
  });
  mesh.frustumCulled = false;
  return mesh;
}

function dust(uniforms, count = 1400) {
  const r = seeded(11);
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    pos[i * 3] = (r() - 0.5) * HALF_W * 1.9;
    pos[i * 3 + 1] = (r() - 0.5) * HALF_H * 1.9;
    pos[i * 3 + 2] = Z0 - r() * LEN;
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { ...uniforms, uMap: { value: dotTex(32, 0.3) } },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying float vA;
      void main() {
        vec3 p = position;
        float s = fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5);
        p.x += sin(uTime * 0.2 + s * 30.0) * 0.12;
        p.y += sin(uTime * 0.13 + s * 17.0) * 0.1 - mod(uTime * 0.03 + s, 1.0) * 0.1;
        float lz = floor(p.z / ${STEP.toFixed(1)} + 0.5) * ${STEP.toFixed(1)};
        float r = length(p.xz - vec2(0.0, lz));
        float inBeam = 1.0 - smoothstep(0.2, 1.3, r);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vA = inBeam * smoothstep(0.2, 1.5, -mv.z) * exp(-(-mv.z) * 0.08);
        gl_PointSize = (2.0 + s * 2.5) * 30.0 / -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying float vA;
      void main() {
        float m = texture2D(uMap, gl_PointCoord).r;
        gl_FragColor = vec4(vec3(1.0, 0.85, 0.6) * m * vA * 1.6, 1.0);
      }
    `,
  });
  const pts = new Points(geo, mat);
  pts.frustumCulled = false;
  return pts;
}

export default function Hallway({ progress, reduced = false, className = '' }) {
  const ref = useGL((renderer) => {
    const scene = new Scene();
    const fog = new Color(0.006, 0.0035, 0.0025);
    scene.background = fog;
    const camera = new PerspectiveCamera(70, 1, 0.05, 200);
    const uniforms = { uTime: { value: 0 }, uFog: { value: fog } };
    const hall = new Group();
    [0, 1, 2, 3].forEach((k) => hall.add(surface(k, uniforms)));
    hall.add(cones(uniforms));
    hall.add(dust(uniforms));
    scene.add(hall);
    const post = createPost(renderer, scene, camera, { bloom: 0.75, radius: 0.5, threshold: 1.2, ca: 0.0028, vignette: 0.55, grain: 0.06 });

    return {
      resize(w, h) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        post.setSize(w, h);
      },
      frame(t) {
        const p = reduced ? 0 : readP(progress, 0);
        uniforms.uTime.value = t;
        camera.position.set(0, -0.15 + Math.sin(t * 1.6) * 0.03, 6 - p * 200);
        camera.lookAt(0, -0.05, camera.position.z - 10);
        hall.rotation.z = p * Math.PI * 2;
        post.render(t);
      },
      dispose() {
        post.dispose();
        disposeScene(scene);
      },
    };
  }, [], { maxDpr: 1.25, antialias: false, still: reduced });
  return <div ref={ref} className={`inc-gl ${className}`} aria-hidden="true" />;
}
