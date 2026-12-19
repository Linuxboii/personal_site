import {
  BoxGeometry, CapsuleGeometry, Color, CylinderGeometry, DirectionalLight, Group, HemisphereLight, MathUtils, Mesh,
  MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PerspectiveCamera, Scene, Vector3,
} from 'three';
import { useGL, readP } from '../gl/useGL.js';
import { createPost, disposeScene } from '../gl/real.js';
import { createOcean, createSky, skyUniforms } from '../gl/water.js';

/* SLICE OF LIFE.
   Biscayne Bay before sunrise: open water under a sky going from night to
   copper, the sun lifting off the horizon and laying a glitter path across
   the swell, and a small white cabin cruiser crossing it, riding the waves
   (its pitch and roll come from the same wave sum the water uses).
   Scroll drives the same beats as before: dawn 0 → 0.7, sun 0 → 0.8, and the
   boat crossing from -14vw to 84vw, so the "Slice of Life" label laid over
   it in the DOM stays on the boat. The horizon sits at 70% of the frame. */

const FOV = 40;
const NIGHT = { zenith: new Color('#07080b'), horizon: new Color('#1a1312') };
const DAWN = { zenith: new Color('#2c2a3a'), horizon: new Color('#d9733d') };

function boat() {
  const g = new Group();
  const white = new MeshPhysicalMaterial({ color: '#f1ede6', roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1 });
  const navy = new MeshStandardMaterial({ color: '#1c2430', roughness: 0.5 });
  const glass = new MeshPhysicalMaterial({ color: '#0a0d10', roughness: 0.05, metalness: 0.2, clearcoat: 1 });
  const hull = new Mesh(new CapsuleGeometry(1, 6, 8, 16), white);
  hull.rotation.z = Math.PI / 2;
  hull.scale.set(0.75, 1, 1.15);
  const stripe = new Mesh(new CapsuleGeometry(1.01, 6, 8, 16), navy);
  stripe.rotation.z = Math.PI / 2;
  stripe.scale.set(0.2, 1.002, 1.16);
  stripe.position.y = 0.25;
  const cabin = new Mesh(new BoxGeometry(3.2, 1.2, 1.7), white);
  cabin.position.set(-0.6, 1.2, 0);
  const win = new Mesh(new BoxGeometry(3.24, 0.4, 1.74), glass);
  win.position.set(-0.6, 1.35, 0);
  const mast = new Mesh(new CylinderGeometry(0.04, 0.05, 2.4, 8), navy);
  mast.position.set(-1.2, 2.8, 0);
  const lamp = new Mesh(new BoxGeometry(0.12, 0.12, 0.12), new MeshBasicMaterial({ color: new Color(8, 7, 5.5) }));
  lamp.position.set(-1.2, 4, 0);
  g.add(hull, stripe, cabin, win, mast, lamp);
  g.traverse((o) => { o.castShadow = true; });
  return g;
}

export default function SeaGL({ progress, reduced = false, className = '' }) {
  const ref = useGL((renderer) => {
    renderer.toneMappingExposure = 0.85;
    const scene = new Scene();
    const sunDir = new Vector3(0.35, 0, -1).normalize();
    const sky = skyUniforms({ zenith: '#07080b', horizon: '#1a1312', ground: '#0b0a0a', sunDir, sunCol: '#ff9a55', sunSize: 0.0016 });
    scene.add(createSky(sky));
    const ocean = createOcean(sky, { amp: 0.7, deep: '#05080a', shallow: '#2a3a3c', fogDist: 520 });
    scene.add(ocean.mesh);
    const camera = new PerspectiveCamera(FOV, 1, 0.3, 1500);
    const hemi = new HemisphereLight('#6d6f7a', '#141010', 0.4);
    const sun = new DirectionalLight('#ffb27a', 0);
    scene.add(hemi, sun);
    const cruiser = boat();
    cruiser.scale.setScalar(1.7);
    scene.add(cruiser);
    const post = createPost(renderer, scene, camera, { bloom: 0.45, radius: 0.4, threshold: 1.3, ca: 0.002, vignette: 0.4, grain: 0.05 });
    const D = 46;
    let aspect = 1;

    return {
      resize(w, h) {
        aspect = w / h;
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
        post.setSize(w, h);
      },
      frame(t) {
        const p = reduced ? 0.7 : readP(progress, 0);
        const dawn = Math.min(1, p / 0.7);
        const rise = Math.min(1, p / 0.8);
        sky.uZenith.value.copy(NIGHT.zenith).lerp(DAWN.zenith, dawn);
        sky.uHorizon.value.copy(NIGHT.horizon).lerp(DAWN.horizon, dawn);
        sky.uSunCol.value.setRGB(1, 0.5, 0.24).multiplyScalar(0.2 + dawn * 0.6);
        sunDir.set(0.35, -0.025 + rise * 0.13, -1).normalize();
        sky.uSunDir.value.copy(sunDir);
        sun.position.copy(sunDir).multiplyScalar(100);
        sun.intensity = 2.5 * dawn;
        hemi.intensity = 0.15 + dawn * 0.35;
        ocean.uniforms.uTime.value = t;

        // camera low on the water, pitched up so the horizon sits at 70%
        const tanHalf = Math.tan(MathUtils.degToRad(FOV / 2));
        const pitch = Math.atan(0.4 * tanHalf);
        camera.position.set(0, 2.4, 0);
        camera.rotation.set(pitch, 0, 0);

        // boat centre on screen: left edge -14vw → 84vw, plus half its 200px span
        const fx = -0.14 + 0.98 * p + 100 / Math.max(window.innerWidth, 1);
        const halfW = D * tanHalf * aspect;
        const x = (fx * 2 - 1) * halfW;
        const z = -D;
        const y = ocean.heightAt(x, z, t);
        const dx = ocean.heightAt(x + 3, z, t) - ocean.heightAt(x - 3, z, t);
        const dz = ocean.heightAt(x, z - 1.2, t) - ocean.heightAt(x, z + 1.2, t);
        cruiser.position.set(x, y + 0.1, z);
        cruiser.rotation.set(dz * 0.3, 0, dx * 0.15);
        post.render(t);
      },
      dispose() {
        post.dispose();
        disposeScene(scene);
      },
    };
  }, [], { maxDpr: 1.25, still: reduced, antialias: false });
  return <div ref={ref} className={`dex-seagl ${className}`} aria-hidden="true" />;
}
