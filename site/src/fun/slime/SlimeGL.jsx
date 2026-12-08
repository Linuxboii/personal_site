import { useRef } from 'react';
import {
  BoxGeometry, CanvasTexture, CircleGeometry, Color, DirectionalLight, Group, HemisphereLight, LatheGeometry, Mesh,
  MeshBasicMaterial, MeshPhysicalMaterial, PerspectiveCamera, PlaneGeometry, PointLight, Scene, ShadowMaterial,
  SphereGeometry, TorusGeometry, Vector2,
} from 'three';
import { useGL } from '../gl/useGL.js';
import { disposeScene, envFrom } from '../gl/real.js';

/* The slime, as a real gel.
   Clear-coated, faintly iridescent jelly with light scattering through its
   thin edges (a wrap + rim term injected into the physical shader), a slow
   jiggle in the vertices, a dim magicule core you can see through the body,
   and glossy obsidian eyes that catch the cave's crystals in their
   reflections. The reflections come from a small light room built like the
   cave: dark, with cyan crystal panels and one warm torch. It casts a real
   shadow. Same API as before: hops, breathes, blinks; mood 'happy' swaps
   the eyes for arcs. Transparent canvas, so no post and no transmission. */

const PROFILE = [
  [0, 0], [0.5, 0.015], [0.86, 0.1], [1.04, 0.28], [1.09, 0.48], [1.03, 0.7], [0.88, 0.9],
  [0.66, 1.08], [0.42, 1.25], [0.22, 1.4], [0.09, 1.52], [0.02, 1.6], [0, 1.62],
].map(([x, y]) => new Vector2(x, y));

function caveRoom() {
  const s = new Scene();
  s.background = new Color(0.004, 0.008, 0.02);
  const panel = (c, i, x, y, z, w, h) => {
    const m = new Mesh(new BoxGeometry(w, h, 0.1), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(i) }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  panel('#7fd8ff', 6, -4, 3, 3, 1.4, 3.2);
  panel('#5aa8ff', 4, 4, 2, 2, 1.0, 2.4);
  panel('#b48cff', 3, 0, 4, -4, 2, 1);
  panel('#ffb070', 5, 3, 1, -3, 0.8, 0.8);
  panel('#ffffff', 9, -2, 5, 2, 1.6, 0.6);
  return s;
}

function contactTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(0,10,30,.7)');
  grd.addColorStop(1, 'rgba(0,10,30,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

export default function SlimeGL({ mood = 'calm', className = '', still = false }) {
  const moodRef = useRef(mood);
  moodRef.current = mood;

  const ref = useGL((renderer) => {
    renderer.shadowMap.enabled = true;
    const scene = new Scene();
    const env = envFrom(renderer, caveRoom(), 0.03);
    scene.environment = env;
    const camera = new PerspectiveCamera(28, 1, 0.1, 50);
    camera.position.set(0, 1.0, 4.9);
    camera.lookAt(0, 0.84, 0);

    scene.add(new HemisphereLight('#bfe8ff', '#06101f', 0.5));
    const key = new DirectionalLight('#ffffff', 2.2);
    key.position.set(-2.5, 4, 3.5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 1, far: 12 });
    key.shadow.radius = 8;
    scene.add(key);
    const back = new PointLight('#6fd0ff', 14, 8, 2);
    back.position.set(1.5, 1.6, -1.8);
    scene.add(back);

    const uTime = { value: 0 };
    const gel = new MeshPhysicalMaterial({
      color: '#2aa8f0', roughness: 0.07, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03,
      sheen: 0.6, sheenColor: '#bdeaff', sheenRoughness: 0.4, iridescence: 0.3, iridescenceIOR: 1.3,
      ior: 1.38, specularIntensity: 1, transparent: true, opacity: 0.86, envMapIntensity: 1.3,
    });
    gel.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uTime;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float jig = sin(position.y * 5.0 + uTime * 3.1) * 0.012 + sin(atan(position.z, position.x) * 3.0 + uTime * 2.3) * 0.01;
          transformed += normal * jig * smoothstep(0.0, 0.4, position.y);`);
      // thin edges glow with scattered light; the thick middle stays deep
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float facing = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0);
          totalEmissiveRadiance += vec3(0.35, 0.85, 1.0) * pow(1.0 - facing, 2.5) * 0.55;
          totalEmissiveRadiance += vec3(0.02, 0.12, 0.3) * facing * 0.6;`);
    };
    const geo = new LatheGeometry(PROFILE, 96);
    const body = new Mesh(geo, gel);
    body.castShadow = true;
    body.renderOrder = 2;

    const core = new Mesh(new SphereGeometry(0.32, 32, 16), new MeshBasicMaterial({ color: new Color(0.5, 1.4, 2.2) }));
    core.position.y = 0.6;
    core.renderOrder = 1;

    const obsidian = new MeshPhysicalMaterial({ color: '#05080d', roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2 });
    const eyes = new Group();
    const arcs = new Group();
    [-1, 1].forEach((sd) => {
      const e = new Mesh(new SphereGeometry(1, 24, 18), obsidian);
      e.scale.set(0.075, 0.16, 0.05);
      e.position.set(sd * 0.25, 0.62, 0.99);
      e.rotation.y = sd * 0.24;
      e.renderOrder = 3;
      eyes.add(e);
      const a = new Mesh(new TorusGeometry(0.1, 0.028, 12, 32, Math.PI), obsidian);
      a.position.set(sd * 0.25, 0.58, 1.02);
      a.rotation.y = sd * 0.24;
      a.renderOrder = 3;
      arcs.add(a);
    });

    const jelly = new Group();
    jelly.add(core, body, eyes, arcs);
    const rig = new Group();
    rig.add(jelly);

    const floor = new Mesh(new PlaneGeometry(6, 6), new ShadowMaterial({ opacity: 0.35 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    const contact = new Mesh(new CircleGeometry(1.25, 32), new MeshBasicMaterial({ map: contactTex(), transparent: true, depthWrite: false }));
    contact.rotation.x = -Math.PI / 2;
    contact.position.y = 0.004;
    scene.add(floor, contact, rig);

    let nextBlink = 1.5;
    let blink = 0;
    return {
      resize(w, h) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      },
      frame(t, dt) {
        uTime.value = t;
        const happy = moodRef.current === 'happy';
        eyes.visible = !happy;
        arcs.visible = happy;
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
        contact.scale.set(s, s, 1);
        contact.material.opacity = 1 - lift * 1.6;
        core.material.color.setRGB(0.5, 1.4, 2.2).multiplyScalar(0.8 + 0.2 * Math.sin(t * 1.3));
        if (!still) {
          nextBlink -= dt;
          if (nextBlink <= 0) { blink = 0.14; nextBlink = 2.4 + Math.random() * 3; }
          blink = Math.max(0, blink - dt);
          eyes.scale.y = blink > 0 ? 0.12 : 1;
        }
        renderer.render(scene, camera);
      },
      dispose() {
        disposeScene(scene);
        env.dispose();
      },
    };
  }, [], { still, maxDpr: 2 });

  return <div ref={ref} className={`slm-gl ${className}`} aria-hidden="true" />;
}
