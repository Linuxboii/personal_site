import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, ConeGeometry, FogExp2, HemisphereLight,
  IcosahedronGeometry, InstancedMesh, LatheGeometry, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Object3D,
  PerspectiveCamera, PlaneGeometry, PointLight, Points, Scene, ShaderMaterial, Vector2,
} from 'three';
import { useGL, seeded, readP } from '../gl/useGL.js';
import { createPost, disposeScene, dotTex, heightField, noiseTex, normalTex } from '../gl/real.js';

/* THE SEALED CAVE.
   Where the slime wakes: a rock cavern lit only by its crystals. Each
   cluster is a set of hexagonal, pointed crystals whose cores glow in HDR,
   and next to each cluster a point light of the same colour lights the wet
   rock around it — the crystals are the only lamps in the room. Magicules
   drift through the air, and a cold shaft of light falls from a crack in
   the ceiling. Scroll raises the camera slowly toward that crack (the old
   parallax: far layer -80px, near layer -260px). */

const TONES = [new Color('#56c8ff'), new Color('#7d8dff'), new Color('#3fe0d0')];

function crystalGeo() {
  return new LatheGeometry([new Vector2(0, 0), new Vector2(1, 0), new Vector2(1, 3.2), new Vector2(0, 4.6)], 6);
}

export default function CaveGL({ progress, reduced = false, className = '' }) {
  const ref = useGL((renderer) => {
    const scene = new Scene();
    scene.background = new Color(0.002, 0.004, 0.01);
    scene.fog = new FogExp2(new Color(0.004, 0.01, 0.022), 0.035);
    const camera = new PerspectiveCamera(48, 1, 0.1, 200);
    const rand = seeded(7);

    // cavern shell: a displaced sphere seen from inside
    const shellGeo = new IcosahedronGeometry(30, 24);
    const hf = heightField(128, { cells: 6, seed: 12 });
    const pos = shellGeo.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i); const y = pos.getY(i); const z = pos.getZ(i);
      const u = Math.floor(((Math.atan2(z, x) / Math.PI) * 0.5 + 0.5) * 127);
      const v = Math.floor((y / 30 * 0.5 + 0.5) * 127);
      const k = 0.82 + hf[v * 128 + u] * 0.35;
      pos.setXYZ(i, x * k * 1.3, Math.max(y * k * 0.7, -1), z * k);
    }
    shellGeo.computeVertexNormals();
    const rockN = normalTex(256, { cells: 12, seed: 3, strength: 5 });
    rockN.repeat.set(10, 10);
    const rockR = noiseTex(256, { cells: 8, seed: 4, lo: 0.25, hi: 0.9 });
    rockR.repeat.set(10, 10);
    const rock = new MeshStandardMaterial({ color: '#2d3440', roughness: 1, roughnessMap: rockR, normalMap: rockN, side: BackSide });
    scene.add(new Mesh(shellGeo, rock));
    const floorMat = new MeshStandardMaterial({ color: '#1b2029', roughness: 1, roughnessMap: noiseTex(256, { cells: 6, seed: 9, lo: 0.08, hi: 0.8 }), normalMap: rockN });
    const floor = new Mesh(new PlaneGeometry(90, 90), floorMat);
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    // crystal clusters, each with its own light
    const clusters = [[-12, -14, 0], [11, -9, 1], [-4, -20, 2], [7, -2, 0], [-18, -8, 2], [16, -20, 1], [2, -28, 0], [13, 2, 2], [-22, -22, 1]];
    const geo = crystalGeo();
    const per = 7;
    const crystals = TONES.map((tone) => new InstancedMesh(geo, new MeshPhysicalMaterial({
      color: tone.clone().multiplyScalar(0.12), emissive: tone, emissiveIntensity: 1.15, roughness: 0.12,
      clearcoat: 1, clearcoatRoughness: 0.05, flatShading: true, envMapIntensity: 0.5,
    }), clusters.length * per));
    const counts = [0, 0, 0];
    const o = new Object3D();
    clusters.forEach(([x, z, t], ci) => {
      for (let k = 0; k < per; k += 1) {
        const s = (k === 0 ? 0.55 : 0.18 + rand() * 0.3) * (ci < 6 ? 1 : 0.7);
        o.position.set(x + (rand() - 0.5) * 2.2, -0.3, z + (rand() - 0.5) * 2.2);
        o.rotation.set((rand() - 0.5) * 0.9, rand() * 6, (rand() - 0.5) * 0.9);
        o.scale.set(s, s * (0.9 + rand() * 0.8), s);
        o.updateMatrix();
        crystals[t].setMatrixAt(counts[t]++, o.matrix);
      }
      const l = new PointLight(TONES[t], 22, 14, 2);
      l.position.set(x, 1.8, z);
      scene.add(l);
    });
    crystals.forEach((m, i) => { m.count = counts[i]; scene.add(m); });
    scene.add(new HemisphereLight('#1a3050', '#000000', 0.15));

    // light shaft from a crack above
    const shaft = new Mesh(new ConeGeometry(4.5, 26, 32, 1, true), new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, side: BackSide,
      uniforms: { uTime: { value: 0 } },
      vertexShader: 'varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY = position.y; vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
      fragmentShader: 'uniform float uTime; varying float vY; varying vec3 vN; varying vec3 vV; void main(){ float e = pow(abs(dot(vN, vV)), 2.0); float a = e * smoothstep(-13.0, 4.0, vY) * smoothstep(13.0, 6.0, vY); gl_FragColor = vec4(vec3(0.55, 0.8, 1.0) * a * 0.18 * (0.85 + 0.15 * sin(uTime * 0.7)), 1.0); }',
    }));
    shaft.position.set(2, 12, -12);
    shaft.rotation.z = 0.18;
    scene.add(shaft);

    // magicules
    const N = 700;
    const mp = new Float32Array(N * 3);
    for (let i = 0; i < N; i += 1) { mp[i * 3] = (rand() - 0.5) * 40; mp[i * 3 + 1] = rand() * 12; mp[i * 3 + 2] = -rand() * 34 + 6; }
    const mg = new BufferGeometry();
    mg.setAttribute('position', new BufferAttribute(mp, 3));
    const motes = new Points(mg, new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uMap: { value: dotTex(32, 0.15) } },
      vertexShader: `uniform float uTime; varying float vA; void main(){ vec3 p = position; float s = fract(sin(dot(p, vec3(12.9,78.2,37.7)))*43758.5); p.y = mod(p.y + uTime*(0.15+s*0.25), 12.0); p.x += sin(uTime*0.3 + s*30.0)*0.6; vec4 mv = modelViewMatrix*vec4(p,1.0); vA = (0.5 + 0.5*sin(uTime*(1.0+s*2.0) + s*40.0)) * smoothstep(40.0, 9.0, -mv.z) * smoothstep(4.0, 8.0, -mv.z); gl_PointSize = min((1.0 + s*2.0) * 40.0 / -mv.z, 9.0); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: 'uniform sampler2D uMap; varying float vA; void main(){ gl_FragColor = vec4(vec3(0.5, 1.2, 2.0) * texture2D(uMap, gl_PointCoord).r * vA, 1.0); }',
    }));
    motes.frustumCulled = false;
    scene.add(motes);

    const post = createPost(renderer, scene, camera, { bloom: 1.0, radius: 0.75, threshold: 1.0, ca: 0.0025, vignette: 0.55, grain: 0.04 });
    const mouse = { x: 0, tx: 0 };
    const onMove = (e) => { mouse.tx = (e.clientX / window.innerWidth - 0.5) * 2; };
    window.addEventListener('pointermove', onMove);

    return {
      resize(w, h) {
        camera.aspect = w / h;
        camera.fov = w < h ? 64 : 48;
        camera.updateProjectionMatrix();
        post.setSize(w, h);
      },
      frame(t) {
        const p = reduced ? 0 : readP(progress, 0);
        mouse.x += (mouse.tx - mouse.x) * 0.03;
        motes.material.uniforms.uTime.value = t;
        shaft.material.uniforms.uTime.value = t;
        camera.position.set(mouse.x * 1.2, 2.2 + p * 3.5, 12 - p * 4);
        camera.lookAt(mouse.x * 0.5, 2.6 + p * 4.5, -10);
        post.render(t);
      },
      dispose() {
        window.removeEventListener('pointermove', onMove);
        post.dispose();
        disposeScene(scene);
      },
    };
  }, [], { maxDpr: 1.25, still: reduced, antialias: false });
  return <div ref={ref} className={`slm-cavegl ${className}`} aria-hidden="true" />;
}
