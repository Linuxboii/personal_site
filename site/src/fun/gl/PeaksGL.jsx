import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, Color, DirectionalLight, Fog, Group, HemisphereLight,
  InstancedMesh, Mesh, MeshStandardMaterial, Object3D, PerspectiveCamera, PlaneGeometry, Points, Scene, ShaderMaterial,
} from 'three';
import { useGL, seeded } from './useGL.js';
import { createPost, disposeScene, dotTex, heightField, normalTex } from './real.js';

/* LEVEL 3: the mountain.
   Ridged-noise terrain, snow where the ground is flat enough to hold it and
   dark rock on the steep faces, a low winter sun raking across so every
   ridge throws a shadow, haze that swallows the far range, snow falling
   past the lens, and the fortress itself — a concrete block with a few lit
   windows — on the middle ridge. Fog matches the page so the band fades
   into the section below. */

const SKY = new Color('#d9e1e8');

export default function PeaksGL({ still = false, className = '' }) {
  const ref = useGL((renderer) => {
    renderer.shadowMap.enabled = true;
    const scene = new Scene();
    scene.background = SKY.clone();
    scene.fog = new Fog(SKY.clone(), 40, 210);
    const camera = new PerspectiveCamera(34, 1, 0.5, 500);

    // terrain
    const N = 256;
    const hf = heightField(N, { cells: 3, octaves: 6, seed: 31, ridged: true });
    const W = 260;
    const D = 120;
    const geo = new PlaneGeometry(W, D, 220, 100);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const u = Math.floor(((x / W + 0.5) * (N - 1)));
      const v = Math.floor(((z / D + 0.5) * (N - 1)));
      const hgt = hf[v * N + u];
      const depth = 1 - (z / D + 0.5); // 1 at the back
      const lift = Math.pow(hgt, 1.6) * (14 + depth * 46) + depth * 8;
      pos.setY(i, lift - 6);
    }
    geo.computeVertexNormals();
    const nrm = geo.attributes.normal;
    const col = new Float32Array(pos.count * 3);
    const snow = new Color('#f4f7fa');
    const rock = new Color('#3d444b');
    const c = new Color();
    for (let i = 0; i < pos.count; i += 1) {
      const ny = nrm.getY(i);
      const k = Math.min(1, Math.max(0, (ny - 0.72) / 0.14));
      c.copy(rock).lerp(snow, k);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new BufferAttribute(col, 3));
    const nmap = normalTex(256, { cells: 24, seed: 6, strength: 2 });
    nmap.repeat.set(14, 7);
    const land = new Mesh(geo, new MeshStandardMaterial({ vertexColors: true, roughness: 0.85, normalMap: nmap }));
    land.receiveShadow = true;
    land.castShadow = true;
    land.position.z = -60;
    scene.add(land);

    // the fortress: a stepped concrete block with slit windows, some lit
    const fort = new Group();
    const concrete = new MeshStandardMaterial({ color: '#9aa1a6', roughness: 0.9 });
    const glow = new MeshStandardMaterial({ color: '#1a120a', emissive: new Color(1, 0.62, 0.3), emissiveIntensity: 4 });
    [[0, 0, 0, 14, 5, 6], [-4, 5, 0, 6, 3, 5], [5, 5, 1, 4, 6, 4], [0, 8, 0, 3, 3, 3]].forEach(([x, y, z, w, h, d]) => {
      const b = new Mesh(new BoxGeometry(w, h, d).translate(0, h / 2, 0), concrete);
      b.position.set(x, y, z);
      b.castShadow = true;
      b.receiveShadow = true;
      fort.add(b);
    });
    const r = seeded(4);
    const wins = new InstancedMesh(new BoxGeometry(0.6, 0.35, 0.05), glow, 18);
    const o = new Object3D();
    for (let i = 0; i < 18; i += 1) {
      o.position.set(-6 + (i % 9) * 1.5, 1.2 + Math.floor(i / 9) * 2, 3.03);
      o.scale.setScalar(r() < 0.55 ? 1 : 0);
      o.updateMatrix();
      wins.setMatrixAt(i, o.matrix);
    }
    fort.add(wins);
    fort.position.set(18, 24, -90);
    fort.rotation.y = -0.35;
    fort.scale.setScalar(0.8);
    scene.add(fort);

    scene.add(new HemisphereLight('#dfe8f2', '#59626b', 0.9));
    const sun = new DirectionalLight('#fff1dc', 3.2);
    sun.position.set(-80, 50, 20);
    sun.target.position.set(0, 0, -60);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -140, right: 140, top: 80, bottom: -80, near: 10, far: 300 });
    sun.shadow.bias = -0.0005;
    scene.add(sun, sun.target);

    // snow, wrapped in a box in front of the camera
    const count = 1800;
    const sp = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      sp[i * 3] = (r() - 0.5) * 80;
      sp[i * 3 + 1] = r() * 40;
      sp[i * 3 + 2] = -r() * 60;
    }
    const sg = new BufferGeometry();
    sg.setAttribute('position', new BufferAttribute(sp, 3));
    const flakes = new Points(sg, new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uMap: { value: dotTex(32, 0.35) } },
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying float vA;
        void main() {
          vec3 p = position;
          float s = fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5);
          p.y = mod(p.y - uTime * (1.2 + s * 1.4), 40.0) - 6.0;
          p.x += sin(uTime * 0.6 + s * 20.0) * 1.2 + uTime * 0.8;
          p.x = mod(p.x + 40.0, 80.0) - 40.0;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vA = smoothstep(70.0, 5.0, -mv.z);
          gl_PointSize = (1.5 + s * 3.0) * 60.0 / -mv.z;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        varying float vA;
        void main() { gl_FragColor = vec4(vec3(0.9) * texture2D(uMap, gl_PointCoord).r * vA * 0.5, 1.0); }
      `,
    }));
    flakes.frustumCulled = false;
    scene.add(flakes);

    const post = createPost(renderer, scene, camera, { bloom: 0.5, radius: 0.4, threshold: 1.4, ca: 0.0015, vignette: 0.15, grain: 0.035 });

    return {
      resize(w, h) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        post.setSize(w, h);
      },
      frame(t) {
        const drift = still ? 0 : t * 0.02;
        camera.position.set(Math.sin(drift) * 8, 14, 30);
        camera.lookAt(Math.sin(drift) * 4, 16, -80);
        flakes.material.uniforms.uTime.value = t;
        post.render(t);
      },
      dispose() {
        post.dispose();
        disposeScene(scene);
      },
    };
  }, [], { maxDpr: 1.25, still, antialias: false });
  return <div ref={ref} className={`inc-gl ${className}`} aria-hidden="true" />;
}
