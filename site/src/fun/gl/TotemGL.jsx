import {
  CanvasTexture, CircleGeometry, DirectionalLight, Group, LatheGeometry, Mesh, MeshBasicMaterial,
  MeshPhysicalMaterial, PerspectiveCamera, PlaneGeometry, PointLight, Scene, ShadowMaterial, Vector2,
} from 'three';
import { useGL } from './useGL.js';
import { disposeScene, noiseTex, studioEnv } from './real.js';

/* The totem: a machined steel top, turned on a lathe.
   Metalness 1 with anisotropic, lathe-direction brushing, so the highlight
   stretches around the body the way it does on real turned steel; a noisy
   roughness map breaks it up so you can see it spin. A studio environment
   gives it something to reflect, a warm practical behind it gives a rim,
   and it casts a real shadow on an invisible floor.
   mode 'spin'   — spins forever, precessing gently.
   mode 'ending' — spins, then the wobble grows on a 10s loop (the CSS
                   cut-to-black is timed to the same loop). */

function contactTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  grd.addColorStop(0, 'rgba(0,0,0,.85)');
  grd.addColorStop(0.35, 'rgba(0,0,0,.25)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

const PROFILE = [
  [0.0, 0.0], [0.03, 0.012], [0.08, 0.05], [0.3, 0.32], [0.55, 0.62], [0.78, 0.92], [0.9, 1.1], [0.96, 1.2],
  [0.975, 1.26], [0.95, 1.33], [0.8, 1.385], [0.45, 1.42], [0.2, 1.45], [0.155, 1.5], [0.15, 1.6], [0.15, 2.18],
  [0.175, 2.21], [0.18, 2.26], [0.16, 2.31], [0.08, 2.335], [0.0, 2.34],
];

export default function TotemGL({ mode = 'spin', className = '', still = false }) {
  const ref = useGL((renderer) => {
    renderer.shadowMap.enabled = true;
    renderer.toneMappingExposure = 1.05;
    const scene = new Scene();
    const env = studioEnv(renderer, 0.02);
    scene.environment = env;

    const camera = new PerspectiveCamera(30, 1, 0.1, 50);
    camera.position.set(0, 2.6, 7.2);
    camera.lookAt(0, 0.95, 0);

    const rough = noiseTex(256, { cells: 4, octaves: 5, seed: 9, lo: 0.12, hi: 0.42 });
    rough.repeat.set(6, 2);
    const steel = new MeshPhysicalMaterial({
      color: '#c4c9cf', metalness: 1, roughness: 1, roughnessMap: rough,
      anisotropy: 0.75, anisotropyRotation: Math.PI / 2, clearcoat: 0.25, clearcoatRoughness: 0.2, envMapIntensity: 1.15,
    });
    const body = new Mesh(new LatheGeometry(PROFILE.map(([r, y]) => new Vector2(r, y)), 96), steel);
    body.castShadow = true;

    // two engraved grooves, darker and rougher
    const grooveMat = new MeshPhysicalMaterial({ color: '#6c737b', metalness: 1, roughness: 0.55 });
    const groove = (y, r) => {
      const g = new Mesh(new LatheGeometry([new Vector2(r + 0.004, y - 0.02), new Vector2(r - 0.012, y), new Vector2(r + 0.004, y + 0.02)], 96), grooveMat);
      return g;
    };
    const spin = new Group();
    spin.add(body, groove(1.0, 0.862), groove(1.18, 0.952));
    const tilt = new Group();
    tilt.add(spin);
    scene.add(tilt);

    const key = new DirectionalLight('#fff4e6', 2.2);
    key.position.set(-2.4, 6, 3);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -2;
    key.shadow.camera.right = 2;
    key.shadow.camera.top = 2;
    key.shadow.camera.bottom = -2;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 14;
    key.shadow.radius = 6;
    key.shadow.bias = -0.0004;
    scene.add(key);
    const rim = new PointLight('#ffb26b', 18, 9, 2);
    rim.position.set(2.2, 2.4, -2.6);
    scene.add(rim);

    const floor = new Mesh(new PlaneGeometry(8, 8), new ShadowMaterial({ opacity: 0.38 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    const contact = new Mesh(new CircleGeometry(0.5, 32), new MeshBasicMaterial({ map: contactTex(), transparent: true, depthWrite: false }));
    contact.rotation.x = -Math.PI / 2;
    contact.position.y = 0.003;
    scene.add(contact);

    let start = 0;
    return {
      resize(w, h) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      },
      frame(t, dt) {
        if (!start) start = t;
        const loopT = mode === 'ending' ? ((t - start) % 10) / 10 : 0;
        const wob = mode === 'ending' ? 0.05 + Math.pow(loopT, 3) * 0.32 : 0.06;
        const speed = mode === 'ending' ? 26 - loopT * 14 : 24;
        spin.rotation.y += dt * speed;
        tilt.rotation.z = Math.sin(t * 3.1) * wob;
        tilt.rotation.x = Math.cos(t * 3.1) * wob;
        tilt.position.x = Math.sin(t * 0.9) * 0.08;
        contact.position.x = tilt.position.x;
        contact.scale.setScalar(1 + wob * 0.8);
        renderer.render(scene, camera);
      },
      dispose() {
        disposeScene(scene);
        env.dispose();
      },
    };
  }, [mode], { maxDpr: 2, still });
  return <div ref={ref} className={`inc-gl inc-totemgl ${className}`} aria-hidden="true" />;
}
