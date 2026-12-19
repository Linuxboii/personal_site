import {
  BoxGeometry, Color, CylinderGeometry, DirectionalLight, FogExp2, Group, HemisphereLight, InstancedBufferAttribute,
  InstancedMesh, Mesh, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, Object3D, PerspectiveCamera, PlaneGeometry, PointLight, Scene,
} from 'three';
import { useGL, readP } from './useGL.js';
import { createPost, disposeScene, noiseTex, normalTex, range, smooth } from './real.js';
import { rng } from '../art.jsx';

/* GOING UNDER.
   The architect's napkin maze, built: concentric concrete walls on a
   polished floor, lit by a cold key from high up so every wall throws a
   long shadow, and a red marker light at the centre where you are headed.
   Same scroll beats as the drawing it replaces:
     0.02–0.45  the walls rise out of the floor, ring by ring (the "draw")
     0–1        the maze turns 120°
     0.45–1     you fall toward the centre (was a CSS zoom 0.8 → 14)
     0.45–1     the centre light dims to 40% */

const RINGS = 14;
const GAP = 2.2;
const H = 1.7;
const T = 0.32;

function layout(seed = 5) {
  const r = rng(seed);
  const walls = []; // [x, z, rotY, length, order]
  for (let i = 1; i <= RINGS; i++) {
    const rad = i * GAP;
    const gaps = 1 + Math.floor(r() * 2);
    const start = r() * Math.PI * 2;
    const seg = (Math.PI * 2) / gaps;
    for (let g = 0; g < gaps; g++) {
      const a1 = start + g * seg + 0.32;
      const a2 = start + (g + 1) * seg - 0.04;
      const pieces = Math.max(3, Math.ceil(((a2 - a1) * rad) / 0.9));
      for (let k = 0; k < pieces; k++) {
        const a = a1 + ((k + 0.5) / pieces) * (a2 - a1);
        const len = ((a2 - a1) * rad) / pieces + 0.04;
        walls.push([Math.cos(a) * rad, Math.sin(a) * rad, -a + Math.PI / 2, len, (i - 1 + k / pieces) / RINGS]);
      }
    }
    if (i < RINGS) {
      const spokes = 1 + Math.floor(r() * 3);
      for (let s = 0; s < spokes; s++) {
        const a = r() * Math.PI * 2;
        const m = rad + GAP / 2;
        walls.push([Math.cos(a) * m, Math.sin(a) * m, -a, GAP, (i - 0.5) / RINGS]);
      }
    }
  }
  return walls;
}

export default function MazeGL({ progress, reduced = false, className = '' }) {
  const ref = useGL((renderer) => {
    renderer.shadowMap.enabled = true;
    const scene = new Scene();
    scene.background = new Color(0, 0, 0);
    scene.fog = new FogExp2(new Color(0.0, 0.0, 0.0), 0.012);
    const camera = new PerspectiveCamera(45, 1, 0.1, 400);

    const walls = layout();
    const concrete = new MeshStandardMaterial({
      color: '#a7afb5', roughness: 0.92, metalness: 0,
      roughnessMap: noiseTex(256, { cells: 6, seed: 3, lo: 0.7, hi: 1 }),
      normalMap: normalTex(256, { cells: 16, seed: 4, strength: 3 }),
    });
    const uDraw = { value: 1 };
    const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
    const rise = (sh) => {
      sh.uniforms.uDraw = uDraw;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aOrder;\nuniform float uDraw;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float rise = clamp((uDraw - aOrder) * 6.0, 0.0, 1.0);
          rise = rise * rise * (3.0 - 2.0 * rise);
          transformed.y *= max(rise, 0.001);`);
    };
    concrete.onBeforeCompile = rise;
    depth.onBeforeCompile = rise;
    const geo = new BoxGeometry(1, H, T).translate(0, H / 2, 0);
    const mesh = new InstancedMesh(geo, concrete, walls.length);
    const order = new Float32Array(walls.length);
    const o = new Object3D();
    walls.forEach(([x, z, ry, len, ord], i) => {
      o.position.set(x, 0, z);
      o.rotation.set(0, ry, 0);
      o.scale.set(len, 1, 1);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      order[i] = ord;
    });
    geo.setAttribute('aOrder', new InstancedBufferAttribute(order, 1));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    // the shadow pass rises with the walls too, or shadows would lead them
    mesh.customDepthMaterial = depth;

    const floorRough = noiseTex(512, { cells: 5, seed: 8, lo: 0.18, hi: 0.55 });
    floorRough.repeat.set(4, 4);
    const floor = new Mesh(
      new PlaneGeometry(200, 200),
      new MeshStandardMaterial({ color: '#2b3034', roughness: 1, roughnessMap: floorRough, metalness: 0.1 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;

    const marker = new Mesh(new CylinderGeometry(0.42, 0.42, 0.06, 40), new MeshStandardMaterial({ color: '#2a0c0a', emissive: new Color(1, 0.12, 0.08), emissiveIntensity: 5 }));
    marker.position.y = 0.03;

    const maze = new Group();
    maze.add(mesh, marker);
    scene.add(floor, maze);

    scene.add(new HemisphereLight('#8ea2b4', '#050607', 0.25));
    const key = new DirectionalLight('#c9d6e2', 2.4);
    key.position.set(-26, 40, 18);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    const sc = key.shadow.camera;
    sc.left = -36; sc.right = 36; sc.top = 36; sc.bottom = -36; sc.near = 1; sc.far = 120;
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.04;
    scene.add(key);
    const core = new PointLight('#ff3a26', 40, 30, 2);
    core.position.set(0, 1.2, 0);
    scene.add(core);

    const post = createPost(renderer, scene, camera, { bloom: 0.9, radius: 0.7, threshold: 1.05, ca: 0.003, vignette: 0.7, grain: 0.06 });

    return {
      resize(w, h) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        post.setSize(w, h);
      },
      frame(t) {
        const p = reduced ? 0.3 : readP(progress, 0);
        uDraw.value = reduced ? 2 : range(p, 0.02, 0.45) * 1.2;
        maze.rotation.y = (reduced ? 0 : p) * ((120 * Math.PI) / 180);
        const dive = smooth(range(p, 0.45, 1));
        const ls = 1 - dive * 0.6;
        core.intensity = 40 * ls;
        marker.material.emissiveIntensity = 5 * ls;
        // high and almost top-down → down into the centre, tipping forward
        const height = 52 * Math.pow(0.045, dive) + 1.4;
        const back = 10 * (1 - dive) + 0.6;
        camera.position.set(Math.sin(t * 0.1) * 0.4 * (1 - dive), height, back);
        camera.lookAt(0, 0, 0);
        post.render(t);
      },
      dispose() {
        post.dispose();
        disposeScene(scene);
      },
    };
  }, [], { maxDpr: 1.25, still: reduced, antialias: false });
  return <div ref={ref} className={`inc-gl ${className}`} aria-hidden="true" />;
}
