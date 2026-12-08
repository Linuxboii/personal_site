import {
  CapsuleGeometry, Color, DirectionalLight, InstancedMesh, Mesh, MeshPhysicalMaterial, Object3D, PerspectiveCamera,
  PlaneGeometry, Scene, ShadowMaterial, TorusGeometry,
} from 'three';
import { useBaked } from '../gl/bake.js';
import { normalTex, studioEnv } from '../gl/real.js';
import { Donut, rng } from './art.jsx';

/* Studio photographs of the squad-room donuts, made once in three.js and
   shown as images (six live canvases would be six WebGL contexts). Fried
   dough with a soft sheen, a glaze that pools on top and runs down the
   sides in uneven drips, sprinkles lying on the glaze, one soft key light
   and its shadow. Until the photo develops, and without WebGL, the drawn
   donut stays. */

const SPRINKLES = ['#efe6d6', '#a8322f', '#5a1f1a', '#e9c49a'];

function shoot(glaze, sprinkles, seed) {
  return (renderer) => {
    const scene = new Scene();
    scene.environment = studioEnv(renderer, 0.04);
    const camera = new PerspectiveCamera(32, 1, 0.1, 50);
    camera.position.set(0, 4.6, 3.1);
    camera.lookAt(0, 0.05, 0);
    const r = rng(seed * 13 + 1);

    const R = 1;
    const tube = 0.46;
    const doughN = normalTex(128, { cells: 10, seed, strength: 3 });
    doughN.repeat.set(3, 1);
    const dough = new Mesh(new TorusGeometry(R, tube, 64, 128), new MeshPhysicalMaterial({
      color: '#c3843f', roughness: 0.72, sheen: 0.7, sheenColor: '#f0c38a', sheenRoughness: 0.6, normalMap: doughN,
    }));
    dough.rotation.x = -Math.PI / 2;
    dough.scale.set(1, 1, 0.82);
    dough.castShadow = true;

    // glaze: the upper part of a slightly fatter torus; below the drip line
    // it collapses back onto the dough, so the edge reads as runs of icing
    const gGeo = new TorusGeometry(R, tube * 1.05, 64, 160);
    const pos = gGeo.attributes.position;
    const ph = r() * 6;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i); const y = pos.getY(i); const z = pos.getZ(i);
      const th = Math.atan2(y, x);
      const ring = Math.hypot(x, y) - R;
      const phi = Math.atan2(z, ring);
      const line = -0.15 + 0.28 * Math.sin(th * 7 + ph) * Math.sin(th * 3 + ph * 2) - (Math.sin(th * 13 + ph) > 0.7 ? 0.35 : 0);
      if (Math.sin(phi) < line) {
        const k = 0.96;
        pos.setXYZ(i, (R + ring * k) * Math.cos(th), (R + ring * k) * Math.sin(th), z * k);
      }
    }
    gGeo.computeVertexNormals();
    const icing = new Mesh(gGeo, new MeshPhysicalMaterial({ color: glaze, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 0.2 }));
    icing.rotation.x = -Math.PI / 2;
    icing.scale.set(1, 1, 0.82);
    icing.castShadow = true;
    scene.add(dough, icing);

    if (sprinkles) {
      const n = 70;
      const mats = SPRINKLES.map((c) => new MeshPhysicalMaterial({ color: c, roughness: 0.35, clearcoat: 0.6 }));
      const geo = new CapsuleGeometry(0.022, 0.1, 4, 8);
      const per = Math.ceil(n / mats.length);
      const o = new Object3D();
      mats.forEach((m) => {
        const inst = new InstancedMesh(geo, m, per);
        for (let i = 0; i < per; i += 1) {
          const th = r() * Math.PI * 2;
          const phi = 0.25 + r() * 1.1; // upper tube only
          const rr = tube * 1.07;
          const px = (R + rr * Math.cos(phi)) * Math.cos(th);
          const pz = (R + rr * Math.cos(phi)) * Math.sin(th);
          const py = rr * Math.sin(phi) * 0.82;
          o.position.set(px, py, -pz);
          o.rotation.set(Math.PI / 2 + (r() - 0.5) * 0.6, r() * 6, r() * 6);
          o.updateMatrix();
          inst.setMatrixAt(i, o.matrix);
        }
        scene.add(inst);
      });
    }

    const key = new DirectionalLight('#fff3e3', 2.6);
    key.position.set(-2.5, 5, 2);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5, near: 1, far: 12 });
    key.shadow.radius = 6;
    scene.add(key);
    const floor = new Mesh(new PlaneGeometry(10, 10), new ShadowMaterial({ opacity: 0.3 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -tube * 0.82;
    floor.receiveShadow = true;
    scene.add(floor);
    return { scene, camera, dispose: () => scene.environment.dispose() };
  };
}

export function DonutPhoto({ glaze, sprinkles = true, seed = 1 }) {
  const key = `donut:${glaze}:${sprinkles ? 1 : 0}:${seed}`;
  const url = useBaked(key, 320, 320, shoot(new Color(glaze).getStyle(), sprinkles, seed));
  if (!url) return <Donut glaze={glaze} sprinkles={sprinkles} seed={seed} />;
  return <img className="dex-donut dex-donut--photo" src={url} alt="" width="160" height="160" decoding="async" />;
}
