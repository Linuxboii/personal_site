import {
  Scene, OrthographicCamera, Group, Mesh, SphereGeometry, CylinderGeometry, MeshPhysicalMaterial,
  MeshStandardMaterial, DirectionalLight, AmbientLight, PMREMGenerator, Vector3, Quaternion,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { useGL } from '../gl/useGL.js';
import { rng } from './art.jsx';

/* The spatter wall in three.js: each stain is a domed, wet drop of blood
   with an irregular rim and satellite droplets, lit by a studio environment
   so the clearcoat catches a hard highlight. Red wool strings run from each
   stain back to the point of origin as you scroll.

   An orthographic camera maps the plot's 1000×600 space 1:1, so the HTML
   labels laid over it in Chapters.jsx stay exactly on their stains. */

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => 1 - (1 - x) ** 3;
const UP = new Vector3(0, 1, 0);

export default function Spatter3D({ stains, origin, progress, reduced }) {
  const canvasRef = useGL((renderer) => {
    const scene = new Scene();
    const pmrem = new PMREMGenerator(renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;

    const camera = new OrthographicCamera(0, 1000, 0, -600, -2000, 2000);
    camera.position.set(0, 0, 1000);

    scene.add(new AmbientLight(0xffffff, 0.35));
    const key = new DirectionalLight(0xffffff, 2.4);
    key.position.set(-300, 500, 800);
    scene.add(key);

    const blood = new MeshPhysicalMaterial({
      color: '#5e070b', roughness: 0.32, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06,
      sheen: 0.4, sheenColor: '#a3141a', specularIntensity: 0.9,
    });
    const wool = new MeshStandardMaterial({ color: '#b3201f', roughness: 0.75 });
    const pin = new MeshPhysicalMaterial({ color: '#d7d0c4', metalness: 0.9, roughness: 0.25, clearcoat: 1 });

    const items = stains.map((s, i) => {
      const r = rng(100 + i * 31);
      const g = new Group();
      g.position.set(s.x, -s.y, 0);

      // Body: a sphere squashed into a dome, its rim pushed in and out.
      const geo = new SphereGeometry(1, 48, 24);
      const pos = geo.attributes.position;
      const a1 = 0.08 + r() * 0.08;
      const a2 = 0.04 + r() * 0.05;
      const p1 = r() * 6.28;
      const p2 = r() * 6.28;
      for (let k = 0; k < pos.count; k += 1) {
        const x = pos.getX(k);
        const y = pos.getY(k);
        const th = Math.atan2(y, x);
        const f = 1 + a1 * Math.sin(3 * th + p1) + a2 * Math.sin(7 * th + p2);
        pos.setXY(k, x * f, y * f);
      }
      geo.computeVertexNormals();
      const body = new Mesh(geo, blood);
      const S = 1.6;
      body.scale.set(s.rx * S, s.ry * S, Math.min(s.rx, s.ry) * S * 0.5);
      body.rotation.z = -s.rad;

      // Satellites trail away from the origin, getting smaller.
      const sats = new Group();
      const dx = Math.cos(s.rad);
      const dy = -Math.sin(s.rad);
      for (let k = 0; k < 4; k += 1) {
        const d = s.rx * S + 10 + k * (9 + r() * 7);
        const rad = (s.ry * (0.42 - k * 0.08) + r()) * 1.3;
        const m = new Mesh(new SphereGeometry(1, 16, 12), blood);
        m.scale.set(rad, rad, rad * 0.6);
        m.position.set(dx * d + (r() - 0.5) * 4, dy * d + (r() - 0.5) * 4, 0);
        sats.add(m);
      }
      g.add(body, sats);
      scene.add(g);

      // String: unit cylinder along +Y, stretched toward the origin.
      const to = new Vector3(origin.x - s.x, -(origin.y - s.y), 0);
      const len = to.length();
      const str = new Mesh(new CylinderGeometry(1.1, 1.1, 1, 8), wool);
      str.quaternion.copy(new Quaternion().setFromUnitVectors(UP, to.clone().normalize()));
      str.position.set(s.x, -s.y, 6);
      scene.add(str);
      return { g, str, to, len, i };
    });

    const head = new Mesh(new SphereGeometry(7, 24, 16), pin);
    head.position.set(origin.x, -origin.y, 10);
    scene.add(head);

    const n = items.length;
    return {
      frame(t) {
        const p = reduced ? 1 : progress.get();
        items.forEach(({ g, str, to, len, i }) => {
          const on = ease(clamp01((p - (0.04 + (i / n) * 0.08)) / 0.06));
          g.scale.setScalar(Math.max(0.001, on));
          const k = clamp01((p - (0.12 + (i / n) * 0.5)) / 0.1);
          str.visible = k > 0.001;
          str.scale.set(1, Math.max(0.001, len * k), 1);
          str.position.set(g.position.x + (to.x * k) / 2, g.position.y + (to.y * k) / 2, 6);
        });
        const o = ease(clamp01((p - 0.62) / 0.08));
        head.scale.setScalar(Math.max(0.001, o));
        key.position.x = -300 + Math.sin(t * 0.3) * 60;
        renderer.render(scene, camera);
      },
      dispose() {
        scene.traverse((o) => o.geometry?.dispose());
        [blood, wool, pin].forEach((m) => m.dispose());
        env.dispose();
        pmrem.dispose();
      },
    };
  }, [stains, origin, reduced], { maxDpr: 2 });

  return <canvas ref={canvasRef} className="dex-wall__gl" aria-hidden="true" />;
}
