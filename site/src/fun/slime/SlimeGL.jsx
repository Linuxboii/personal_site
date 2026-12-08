import { useRef } from 'react';
import {
  Scene, PerspectiveCamera, Group, Mesh, LatheGeometry, Vector2, MeshToonMaterial, MeshBasicMaterial,
  DataTexture, RedFormat, NearestFilter, BackSide, DirectionalLight, HemisphereLight, SphereGeometry,
  TorusGeometry, CircleGeometry, PlaneGeometry, CanvasTexture, Color,
} from 'three';
import { useGL } from '../gl/useGL.js';

/* The slime, cel-shaded: three hard tone bands like an anime cel, an inked
   outline (an inverted hull), one hard white gloss, flat black eyes. It
   breathes, squashes, hops and blinks; `mood` swaps the eyes to happy arcs.
   Falls back to the SVG slime (passed as children) if WebGL is missing. */

// Teardrop profile (radius, height) for the lathe: flat-ish base, soft
// belly, a little peak on top.
const PROFILE = [
  [0, 0], [0.5, 0.015], [0.86, 0.1], [1.04, 0.28], [1.09, 0.48], [1.03, 0.7], [0.88, 0.9],
  [0.66, 1.08], [0.42, 1.25], [0.22, 1.4], [0.09, 1.52], [0.02, 1.6], [0, 1.62],
].map(([x, y]) => new Vector2(x, y));

function toonRamp() {
  const t = new DataTexture(new Uint8Array([70, 150, 255]), 3, 1, RedFormat);
  t.minFilter = NearestFilter;
  t.magFilter = NearestFilter;
  t.needsUpdate = true;
  return t;
}

function shadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(0,0,0,.55)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

export default function SlimeGL({ mood = 'calm', className = '', still = false }) {
  const moodRef = useRef(mood);
  moodRef.current = mood;

  const canvasRef = useGL((renderer) => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(28, 1, 0.1, 50);
    camera.position.set(0, 1.0, 4.9);
    camera.lookAt(0, 0.84, 0);

    scene.add(new HemisphereLight(0xdff3ff, 0x0b1730, 0.9));
    const key = new DirectionalLight(0xffffff, 2.2);
    key.position.set(-2.5, 4, 3.5);
    scene.add(key);

    const ramp = toonRamp();
    const geo = new LatheGeometry(PROFILE, 72);
    const body = new Mesh(geo, new MeshToonMaterial({ color: new Color('#5cc2f2'), gradientMap: ramp, emissive: new Color('#0d3a5c'), emissiveIntensity: 0.35 }));
    const ink = new Mesh(geo, new MeshBasicMaterial({ color: '#0e2e4a', side: BackSide }));
    ink.scale.setScalar(1.035);
    ink.position.y = -0.03;

    const jelly = new Group();
    jelly.add(ink, body);

    // Gloss: the hard white anime highlight, upper left, plus a fleck.
    const white = new MeshBasicMaterial({ color: '#ffffff' });
    const gloss = new Mesh(new CircleGeometry(1, 32), white);
    gloss.scale.set(0.2, 0.09, 1);
    gloss.position.set(-0.46, 1.02, 0.78);
    gloss.rotation.set(-0.5, -0.5, 0.65);
    const fleck = new Mesh(new CircleGeometry(0.05, 16), white);
    fleck.position.set(-0.7, 0.78, 0.86);
    fleck.rotation.set(-0.3, -0.7, 0);
    jelly.add(gloss, fleck);

    // Eyes: tall black ovals; happy: upturned arcs.
    const black = new MeshBasicMaterial({ color: '#0b1a2b' });
    const eyes = new Group();
    const arcs = new Group();
    [-1, 1].forEach((s) => {
      const e = new Mesh(new SphereGeometry(1, 20, 16), black);
      e.scale.set(0.075, 0.16, 0.04);
      e.position.set(s * 0.25, 0.62, 1.0);
      e.rotation.y = s * 0.24;
      eyes.add(e);
      const a = new Mesh(new TorusGeometry(0.1, 0.028, 8, 24, Math.PI), black);
      a.position.set(s * 0.25, 0.58, 1.02);
      a.rotation.y = s * 0.24;
      arcs.add(a);
    });
    jelly.add(eyes, arcs);

    const shadow = new Mesh(new PlaneGeometry(2.8, 2.8), new MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.005;

    const rig = new Group();
    rig.add(jelly);
    scene.add(shadow, rig);

    let nextBlink = 1.5;
    let blink = 0;

    return {
      resize(w, h) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      },
      frame(t, dt) {
        const happy = moodRef.current === 'happy';
        eyes.visible = !happy;
        arcs.visible = happy;

        // One hop every 3.2s: settle, crouch, jump, land with a wobble.
        const ph = still ? 0 : (t % 3.2) / 3.2;
        let lift = 0;
        let sq = 0;
        if (ph < 0.25) sq = Math.sin((ph / 0.25) * Math.PI) * 0.06;
        else if (ph < 0.55) { const k = (ph - 0.25) / 0.3; lift = Math.sin(k * Math.PI) * 0.32; sq = -Math.sin(k * Math.PI) * 0.05; }
        else { const k = (ph - 0.55) / 0.45; sq = Math.sin(k * Math.PI * 3) * 0.08 * (1 - k); }
        const breathe = still ? 0 : Math.sin(t * 1.7) * 0.012;
        jelly.scale.set(1 + sq + breathe, (1 - sq - breathe) * 1.12, 1 + sq + breathe);
        jelly.position.y = lift;
        rig.rotation.y = still ? 0 : Math.sin(t * 0.6) * 0.18;
        const s = 1 - lift * 0.9;
        shadow.scale.set(s, s, 1);
        shadow.material.opacity = 0.9 - lift * 1.2;

        if (!still) {
          nextBlink -= dt;
          if (nextBlink <= 0) { blink = 0.14; nextBlink = 2.4 + Math.random() * 3; }
          blink = Math.max(0, blink - dt);
          eyes.scale.y = blink > 0 ? 0.12 : 1;
        }
        renderer.render(scene, camera);
      },
      dispose() {
        scene.traverse((o) => {
          o.geometry?.dispose();
          if (o.material) { o.material.map?.dispose(); o.material.dispose(); }
        });
        ramp.dispose();
      },
    };
  }, [still]);

  return <canvas ref={canvasRef} className={`slm-gl ${className}`} aria-hidden="true" />;
}
