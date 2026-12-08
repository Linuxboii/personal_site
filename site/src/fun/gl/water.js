import {
  BackSide, Color, Mesh, PlaneGeometry, ShaderMaterial, SphereGeometry, Vector4,
} from 'three';
import { NOISE } from './real.js';

/* Open water and the sky it reflects.

   Waves are summed Gerstner waves (the crests sharpen, the troughs widen,
   like the real thing). The fragment shader adds two octaves of moving
   ripple for sun glitter, reflects the same analytic sky the dome draws,
   and mixes by Fresnel, so looking down you see dark water and looking at
   the horizon you see the sky in it. `heightAt` runs the same sum in JS so
   a boat can sit on the surface instead of on a flat plane. */

const G = 9.8;

export const SKY = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform vec3 uGround;
  uniform vec3 uSunDir;
  uniform vec3 uSunCol;
  uniform float uSunSize;
  vec3 skyCol(vec3 d, bool withSun) {
    float y = d.y;
    vec3 c = mix(uHorizon, uZenith, pow(clamp(y, 0.0, 1.0), 0.45));
    c = mix(c, uGround, smoothstep(0.0, -0.08, y));
    float s = max(dot(d, uSunDir), 0.0);
    c += uSunCol * (pow(s, 8.0) * 0.18 + pow(s, 64.0) * 0.35);
    if (withSun) c += uSunCol * smoothstep(1.0 - uSunSize, 1.0 - uSunSize * 0.6, s) * 14.0;
    return c;
  }
`;

function packWaves(waves) {
  // vec4 per wave: dir.x, dir.y, steepness, wavelength
  return waves.map(([a, q, l]) => [Math.cos(a), Math.sin(a), q, l]);
}

export function skyUniforms({ zenith, horizon, ground, sunDir, sunCol, sunSize = 0.0025 }) {
  return {
    uZenith: { value: new Color(zenith) },
    uHorizon: { value: new Color(horizon) },
    uGround: { value: new Color(ground) },
    uSunDir: { value: sunDir.clone().normalize() },
    uSunCol: { value: new Color(sunCol) },
    uSunSize: { value: sunSize },
  };
}

export function createSky(uniforms, radius = 900) {
  const mat = new ShaderMaterial({
    uniforms,
    side: BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }
    `,
    fragmentShader: /* glsl */ `
      ${SKY}
      varying vec3 vDir;
      void main() { gl_FragColor = vec4(skyCol(normalize(vDir), true), 1.0); }
    `,
  });
  const m = new Mesh(new SphereGeometry(radius, 48, 24), mat);
  m.frustumCulled = false;
  m.renderOrder = -1;
  return m;
}

export function createOcean(sky, {
  size = 600, segments = 220, amp = 1,
  waves = [[0.25, 0.2, 34], [1.05, 0.16, 17], [-0.55, 0.14, 10], [2.4, 0.1, 6.2], [0.7, 0.08, 3.6]],
  deep = '#04121a', shallow = '#1d4a52', fogDist = 360, ripple = 1,
} = {}) {
  const packed = packWaves(waves);
  const uniforms = {
    ...sky,
    uTime: { value: 0 },
    uAmp: { value: amp },
    uWaves: { value: packed.map((w) => new Vector4(...w)) },
    uDeep: { value: new Color(deep) },
    uShallow: { value: new Color(shallow) },
    uFogDist: { value: fogDist },
    uRipple: { value: ripple },
  };
  const N = waves.length;
  const mat = new ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uAmp;
      uniform vec4 uWaves[${N}];
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying float vCrest;
      void main() {
        vec3 p = (modelMatrix * vec4(position, 1.0)).xyz;
        vec3 base = p;
        vec3 t = vec3(1.0, 0.0, 0.0);
        vec3 b = vec3(0.0, 0.0, 1.0);
        float crest = 0.0;
        for (int i = 0; i < ${N}; i++) {
          vec4 w = uWaves[i];
          vec2 d = w.xy;
          float k = 6.2831853 / w.w;
          float c = sqrt(${G.toFixed(1)} / k);
          float q = w.z;
          float a = q / k * uAmp;
          float f = k * (dot(d, base.xz) - c * uTime);
          float cf = cos(f); float sf = sin(f);
          p.x += d.x * a * cf;
          p.z += d.y * a * cf;
          p.y += a * sf;
          t += vec3(-d.x * d.x * q * sf, d.x * q * cf, -d.x * d.y * q * sf) * uAmp;
          b += vec3(-d.x * d.y * q * sf, d.y * q * cf, -d.y * d.y * q * sf) * uAmp;
          crest += sf * q;
        }
        vNormal = normalize(cross(b, t));
        vCrest = crest;
        vWorld = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${SKY}
      ${NOISE}
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform float uFogDist;
      uniform float uRipple;
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying float vCrest;
      void main() {
        vec3 V = normalize(cameraPosition - vWorld);
        float dist = length(cameraPosition - vWorld);
        // ripples: finite differences of moving fbm, fading with distance
        vec2 q = vWorld.xz * 0.35;
        float e = 0.08;
        float h0 = fbm(q + vec2(uTime * 0.12, uTime * 0.07));
        float hx = fbm(q + vec2(e, 0.0) + vec2(uTime * 0.12, uTime * 0.07));
        float hz = fbm(q + vec2(0.0, e) + vec2(uTime * 0.12, uTime * 0.07));
        float rip = uRipple * (1.0 - smoothstep(30.0, 220.0, dist));
        vec3 N = normalize(vNormal + vec3(h0 - hx, 0.0, h0 - hz) * 2.2 * rip);
        float F = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
        vec3 R = reflect(-V, N);
        R.y = abs(R.y);
        vec3 refl = skyCol(R, false);
        // sun glitter: a tight, very hot lobe on the rippled normal
        float s = max(dot(R, uSunDir), 0.0);
        refl += uSunCol * (pow(s, 900.0) * 60.0 + pow(s, 120.0) * 2.5);
        // body: deep colour, light scattering through crests facing the sun
        float sss = pow(max(dot(V, -vec3(uSunDir.x, 0.0, uSunDir.z)), 0.0), 3.0) * max(vCrest, 0.0);
        vec3 body = uDeep + uShallow * (0.25 + sss * 1.4) * (0.4 + 0.6 * max(uSunDir.y + 0.2, 0.0));
        vec3 col = mix(body, refl, F);
        // haze toward the horizon, matched to the sky
        float fog = smoothstep(uFogDist * 0.25, uFogDist, dist);
        col = mix(col, skyCol(normalize(vec3(-V.x, 0.015, -V.z)), false), fog);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const geo = new PlaneGeometry(size, size, segments, segments);
  geo.rotateX(-Math.PI / 2);
  const mesh = new Mesh(geo, mat);
  mesh.frustumCulled = false;

  // Gerstner moves points sideways, so the surface above (x, z) belongs to
  // some other rest point. Three fixed-point steps find it closely enough.
  const sum = (x0, z0, t) => {
    let px = x0;
    let pz = z0;
    let y = 0;
    for (let i = 0; i < packed.length; i += 1) {
      const [dx, dz, q, l] = packed[i];
      const k = (Math.PI * 2) / l;
      const c = Math.sqrt(G / k);
      const a = (q / k) * uniforms.uAmp.value;
      const f = k * (dx * x0 + dz * z0 - c * t);
      px += dx * a * Math.cos(f);
      pz += dz * a * Math.cos(f);
      y += a * Math.sin(f);
    }
    return [px, pz, y];
  };
  const heightAt = (x, z, t) => {
    let x0 = x;
    let z0 = z;
    for (let i = 0; i < 3; i += 1) {
      const [px, pz] = sum(x0, z0, t);
      x0 -= px - x;
      z0 -= pz - z;
    }
    return sum(x0, z0, t)[2];
  };
  return { mesh, uniforms, heightAt };
}
