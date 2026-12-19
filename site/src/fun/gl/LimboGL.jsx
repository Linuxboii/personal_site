import {
  BoxGeometry, Color, DirectionalLight, DodecahedronGeometry, Group, HemisphereLight, InstancedMesh, Mesh,
  MeshStandardMaterial, Object3D, PerspectiveCamera, Scene, Vector3,
} from 'three';
import { useGL, seeded, readP } from './useGL.js';
import { createPost, disposeScene, normalTex } from './real.js';
import { createOcean, createSky, skyUniforms } from './water.js';

/* LIMBO.
   The shore at the bottom of everything: a long dusk, a sun that never
   finishes setting, open water, and on either side a city built on cliffs
   that is coming apart — blocks break off the edge, tumble and drop into
   the sea, and the cliffs lean further out the more you scroll. */

function cliff(side, rand, rockMat, cityMat) {
  const g = new Group();
  for (let i = 0; i < 9; i += 1) {
    const rock = new Mesh(new DodecahedronGeometry(6 + rand() * 6, 1), rockMat);
    rock.position.set(side * (2 + rand() * 14), -2 + rand() * 6, -i * 7 - rand() * 4);
    rock.scale.set(1.2, 1.6 + rand(), 1);
    rock.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    rock.castShadow = true;
    rock.receiveShadow = true;
    g.add(rock);
  }
  const city = [];
  for (let i = 0; i < 60; i += 1) {
    const w = 1.5 + rand() * 3;
    const h = 2 + rand() * 12;
    city.push([side * (rand() * 18), 7 + rand() * 2, -rand() * 60, w, h, 1.5 + rand() * 3]);
  }
  const blocks = new InstancedMesh(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), cityMat, city.length);
  const o = new Object3D();
  city.forEach(([x, y, z, w, h, d], i) => {
    o.position.set(x, y, z); o.scale.set(w, h, d); o.updateMatrix();
    blocks.setMatrixAt(i, o.matrix);
  });
  blocks.castShadow = true;
  blocks.receiveShadow = true;
  g.add(blocks);
  return g;
}

export default function LimboGL({ progress, reduced = false, className = '' }) {
  const ref = useGL((renderer) => {
    renderer.shadowMap.enabled = true;
    renderer.toneMappingExposure = 0.9;
    const scene = new Scene();
    const sunDir = new Vector3(0.05, 0.06, -1).normalize();
    const sky = skyUniforms({ zenith: '#0e1a1e', horizon: '#c6a77d', ground: '#1f2c2e', sunDir, sunCol: '#ffc98e', sunSize: 0.0035 });
    scene.add(createSky(sky));
    const ocean = createOcean(sky, { amp: 0.55, deep: '#061114', shallow: '#3c5b58', fogDist: 420 });
    scene.add(ocean.mesh);
    const camera = new PerspectiveCamera(50, 1, 0.3, 1200);

    scene.add(new HemisphereLight('#7f9396', '#2a2a24', 0.8));
    const sun = new DirectionalLight('#ffd2a0', 2.6);
    sun.position.copy(sunDir).multiplyScalar(-1).setY(0.4).multiplyScalar(-100);
    sun.position.set(10, 30, -120);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 60, bottom: -20, near: 10, far: 300 });
    scene.add(sun);

    const rand = seeded(41);
    const nmap = normalTex(256, { cells: 10, seed: 2, strength: 4 });
    const rockMat = new MeshStandardMaterial({ color: '#4a5655', roughness: 0.95, flatShading: true, normalMap: nmap });
    const cityMat = new MeshStandardMaterial({ color: '#8c9c9c', roughness: 0.8 });
    const left = cliff(-1, rand, rockMat, cityMat);
    left.position.set(-30, 0, -20);
    const right = cliff(1, rand, rockMat, cityMat);
    right.position.set(30, 0, -30);
    scene.add(left, right);

    // falling pieces: each has its own fall cycle off one of the cliff edges
    const FALL = 26;
    const debris = new InstancedMesh(new BoxGeometry(1, 1, 1), cityMat, FALL);
    debris.castShadow = true;
    const parts = Array.from({ length: FALL }, (_, i) => ({
      side: i % 2 ? 1 : -1,
      x: (i % 2 ? 22 : -22) + (rand() - 0.5) * 8,
      z: -15 - rand() * 50,
      s: 0.6 + rand() * 2.2,
      off: rand(),
      period: 7 + rand() * 6,
      spin: new Vector3(rand(), rand(), rand()).multiplyScalar(3),
    }));
    scene.add(debris);
    const o = new Object3D();

    const post = createPost(renderer, scene, camera, { bloom: 0.6, radius: 0.8, threshold: 1.2, ca: 0.002, vignette: 0.35, grain: 0.045 });

    return {
      resize(w, h) {
        camera.aspect = w / h;
        camera.fov = w < h ? 70 : 50;
        camera.updateProjectionMatrix();
        post.setSize(w, h);
      },
      frame(t) {
        const p = reduced ? 0.5 : readP(progress, 0.5);
        ocean.uniforms.uTime.value = t;
        left.rotation.z = (-1 - p * 5) * (Math.PI / 180) * -1;
        right.rotation.z = (2 + p * 6) * (Math.PI / 180) * -1;
        left.position.y = -p * 4;
        right.position.y = -p * 5;
        parts.forEach((d, i) => {
          const k = ((t / d.period + d.off) % 1);
          const fallT = k * d.period;
          const y = 9 - 0.5 * 9.8 * fallT * fallT * 0.25;
          const out = d.side * fallT * 0.8;
          if (y < -2) o.scale.setScalar(0);
          else o.scale.setScalar(d.s);
          o.position.set(d.x + out, y, d.z);
          o.rotation.set(d.spin.x * fallT, d.spin.y * fallT, d.spin.z * fallT);
          o.updateMatrix();
          debris.setMatrixAt(i, o.matrix);
        });
        debris.instanceMatrix.needsUpdate = true;
        const y = 3.2 + Math.max(ocean.heightAt(0, 20, t), -1) * 0.3;
        camera.position.set(Math.sin(t * 0.05) * 1.5, y, 20);
        camera.lookAt(0, 4 + p * 2, -100);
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
