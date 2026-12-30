// Glossy "toy" objects for the hero, built from three.js primitives and
// rendered once to transparent PNGs. The site shows the PNGs, so visitors
// download no 3D library for them. Run: node scripts/toys/render.mjs
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const SIZE = 900;
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(SIZE, SIZE);
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.95;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
const key = new THREE.DirectionalLight(0xffffff, 2.2);
key.position.set(-4, 6, 7);
const rim = new THREE.DirectionalLight(0xffe9d0, 1.6);
rim.position.set(5, 2, -5);
const fill = new THREE.HemisphereLight(0xffffff, 0x404060, 0.5);
scene.add(key, rim, fill);
const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 200);

/* ---------- materials and shapes ---------- */
const glossy = (color: string, o: Partial<THREE.MeshPhysicalMaterialParameters> = {}) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1, ...o });
const soft = (color: string) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.75, sheen: 0.6, sheenColor: new THREE.Color(color) });
const metal = (color: string) => new THREE.MeshPhysicalMaterial({ color, metalness: 0.85, roughness: 0.25, clearcoat: 0.6 });
const DARK = '#232838';

function puffy(shape: THREE.Shape, depth: number, bevel: number, mat: THREE.Material) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 12, curveSegments: 64 });
  g.translate(0, 0, -depth / 2);
  return new THREE.Mesh(g, mat);
}
function roundRect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return s;
}
function star(points: number, outer: number, inner: number) {
  const s = new THREE.Shape();
  for (let i = 0; i <= points * 2; i++) {
    const r = i % 2 ? inner : outer;
    const a = Math.PI / 2 + (i * Math.PI) / points;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    i ? s.lineTo(x, y) : s.moveTo(x, y);
  }
  return s;
}
function sparkle(size: number, color: string) {
  // four-point star with curved sides, the usual "AI" glyph
  const s = new THREE.Shape();
  const k = size * 0.18;
  s.moveTo(0, size);
  s.quadraticCurveTo(k, k, size, 0);
  s.quadraticCurveTo(k, -k, 0, -size);
  s.quadraticCurveTo(-k, -k, -size, 0);
  s.quadraticCurveTo(-k, k, 0, size);
  return puffy(s, size * 0.12, size * 0.14, glossy(color));
}
function tube(points: [number, number, number][], r: number, mat: THREE.Material) {
  const c = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const m = new THREE.Mesh(new THREE.TubeGeometry(c, 64, r, 16), mat);
  const cap = new THREE.SphereGeometry(r, 16, 12);
  const a = new THREE.Mesh(cap, mat); a.position.copy(c.getPoint(0));
  const b = new THREE.Mesh(cap, mat); b.position.copy(c.getPoint(1));
  const g = new THREE.Group(); g.add(m, a, b);
  return g;
}

/* ---------- the toys ---------- */
const toys: Record<string, () => Promise<THREE.Object3D> | THREE.Object3D> = {
  chat() {
    const g = new THREE.Group();
    const pink = glossy('#FF7A93');
    g.add(puffy(roundRect(3.2, 2.2, 0.95), 0.5, 0.32, pink));
    const tail = new THREE.Shape();
    tail.moveTo(-1.0, -0.7);
    tail.quadraticCurveTo(-1.15, -1.45, -1.75, -1.85);
    tail.quadraticCurveTo(-0.65, -1.75, -0.1, -0.85);
    tail.lineTo(-1.0, -0.7);
    g.add(puffy(tail, 0.5, 0.3, pink));
    const dot = glossy('#FFF3F5');
    [-0.85, 0, 0.85].forEach((x, i) => {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.25, 32, 24), dot);
      d.position.set(x, 0.02 + (i === 1 ? 0.08 : 0), 0.62);
      d.scale.z = 0.7;
      g.add(d);
    });
    g.rotation.set(0.12, -0.42, 0.07);
    return g;
  },

  headset() {
    const g = new THREE.Group();
    const amber = glossy('#FFB84D');
    const pad = soft(DARK);
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.17, 32, 96, Math.PI), amber);
    const bandPad = new THREE.Mesh(new THREE.TorusGeometry(1.36, 0.1, 24, 96, Math.PI * 0.7), pad);
    bandPad.rotation.z = Math.PI * 0.15;
    g.add(band, bandPad);
    for (const side of [-1, 1]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.5, 64), amber);
      cup.rotation.z = Math.PI / 2; cup.position.set(side * 1.55, -0.15, 0);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.14, 48), glossy(DARK));
      cap.rotation.z = Math.PI / 2; cap.position.set(side * 1.84, -0.15, 0);
      const cushion = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.2, 24, 64), pad);
      cushion.rotation.y = Math.PI / 2; cushion.position.set(side * 1.22, -0.15, 0);
      g.add(cup, cap, cushion);
    }
    g.add(tube([[-1.62, -0.5, 0.3], [-1.45, -1.15, 0.85], [-0.8, -1.5, 1.2], [-0.2, -1.45, 1.3]], 0.07, glossy(DARK)));
    const mic = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.25, 8, 24), glossy('#FF7A93'));
    mic.rotation.z = Math.PI / 2; mic.position.set(-0.05, -1.45, 1.3);
    g.add(mic);
    g.rotation.set(0.18, 0.55, -0.05);
    return g;
  },

  bug() {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.2, 32, 128), glossy('#45E0A0'));
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(1.05, 1.05, 0.06, 96),
      new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.16, roughness: 0.05, clearcoat: 1, depthWrite: false }),
    );
    glass.rotation.x = Math.PI / 2;
    const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.3, 8, 32), glossy(DARK));
    handle.rotation.z = Math.PI / 4; handle.position.set(1.62, -1.62, 0);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.32, 48), glossy('#FFB84D'));
    collar.rotation.z = Math.PI / 4; collar.position.set(1.02, -1.02, 0);
    g.add(ring, glass, handle, collar);
    // the bug, sitting behind the glass
    const bug = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.55, 48, 32), glossy('#FF7A93'));
    shell.scale.set(0.9, 1.1, 0.6);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 32, 24), glossy(DARK));
    head.position.set(0, 0.65, 0.05);
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.15, 0.05), glossy(DARK));
    seam.position.z = 0.33;
    bug.add(shell, head, seam);
    for (const [x, y] of [[-0.25, 0.25], [0.25, 0.2], [-0.22, -0.28], [0.24, -0.3]]) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), glossy(DARK));
      s.position.set(x, y, 0.3); s.scale.z = 0.4; bug.add(s);
    }
    const legMat = glossy(DARK);
    for (const side of [-1, 1]) for (const y of [0.3, 0, -0.3]) {
      bug.add(tube([[side * 0.4, y, 0], [side * 0.72, y + 0.1, 0.05], [side * 0.85, y - 0.12, 0.05]], 0.035, legMat));
    }
    for (const side of [-1, 1]) {
      bug.add(tube([[side * 0.1, 0.88, 0.1], [side * 0.25, 1.1, 0.12], [side * 0.38, 1.18, 0.1]], 0.025, legMat));
    }
    bug.position.set(-0.05, -0.05, -0.55);
    bug.rotation.z = 0.35;
    bug.scale.setScalar(0.95);
    g.add(bug);
    g.rotation.set(0.1, -0.35, 0.05);
    return g;
  },

  ticket() {
    const g = new THREE.Group();
    const w = 3.4, h = 1.8, r = 0.28, nr = 0.32;
    const s = new THREE.Shape();
    s.moveTo(-w / 2 + r, -h / 2);
    s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    s.lineTo(w / 2, -nr); s.absarc(w / 2, 0, nr, -Math.PI / 2, Math.PI / 2, true);
    s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
    s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
    s.lineTo(-w / 2, nr); s.absarc(-w / 2, 0, nr, Math.PI / 2, -Math.PI / 2, true);
    s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    g.add(puffy(s, 0.22, 0.12, glossy('#5AA9FF')));
    const pale = glossy('#E3F0FF');
    for (let i = 0; i < 6; i++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), pale);
      d.position.set(0.75, -0.62 + i * 0.25, 0.24); d.scale.z = 0.5; g.add(d);
    }
    for (const [y, len] of [[0.35, 1.5], [0, 1.1], [-0.35, 1.3]]) {
      const bar = new THREE.Mesh(new RoundedBoxGeometry(len, 0.14, 0.06, 4, 0.06), pale);
      bar.position.set(-1.35 + len / 2, y, 0.24); g.add(bar);
    }
    const badge = new THREE.Group();
    const disc = new THREE.Shape(); disc.absarc(0, 0, 0.52, 0, Math.PI * 2, false);
    badge.add(puffy(disc, 0.14, 0.1, glossy('#45E0A0')));
    badge.add(tube([[-0.22, 0.0, 0.2], [-0.06, -0.17, 0.2], [0.24, 0.2, 0.2]], 0.06, glossy('#FFFFFF')));
    badge.position.set(1.45, 0.78, 0.3);
    badge.rotation.z = 0.15;
    g.add(badge);
    g.rotation.set(0.2, 0.4, -0.18);
    return g;
  },

  ai() {
    // Ping, the site's helper robot, as a toy: dark visor with amber eyes and
    // smile, amber headset and mic, antenna, one arm waving.
    const g = new THREE.Group();
    const shell = glossy('#EEEAF7');
    const amber = glossy('#FFB84D');
    const glow = new THREE.MeshStandardMaterial({ color: '#FFB84D', emissive: '#FFB84D', emissiveIntensity: 1.2 });
    const head = new THREE.Mesh(new RoundedBoxGeometry(2.2, 1.85, 1.7, 10, 0.78), shell);
    head.position.y = 0.75;
    const visor = new THREE.Mesh(new RoundedBoxGeometry(1.62, 1.0, 0.3, 8, 0.14), glossy('#141824', { roughness: 0.18 }));
    visor.position.set(0, 0.72, 0.78);
    g.add(head, visor);
    for (const x of [-0.36, 0.36]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.17, 32, 24), glow);
      eye.scale.set(0.85, 1.1, 0.45); eye.position.set(x, 0.8, 0.95); g.add(eye);
    }
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 12, 32, Math.PI), glow);
    smile.rotation.z = Math.PI; smile.position.set(0, 0.5, 0.95); g.add(smile);
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.09, 24, 96, Math.PI), amber);
    band.position.set(0, 0.78, 0); g.add(band);
    for (const side of [-1, 1]) {
      const pad = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.6, 0.6, 6, 0.1), amber);
      pad.position.set(side * 1.15, 0.72, 0); g.add(pad);
    }
    g.add(tube([[1.2, 0.5, 0.25], [1.15, 0.12, 0.7], [0.75, 0.0, 0.95], [0.45, 0.05, 1.0]], 0.045, amber));
    const mic = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), amber); mic.position.set(0.42, 0.05, 1.0); g.add(mic);
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.42, 12), glossy('#C9C3DA'));
    stalk.position.set(0, 1.85, 0); g.add(stalk);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 16), glow); bulb.position.set(0, 2.1, 0); g.add(bulb);
    const body = new THREE.Mesh(new RoundedBoxGeometry(1.45, 1.15, 1.15, 8, 0.45), shell);
    body.position.y = -0.85; g.add(body);
    const chest = new THREE.Mesh(new RoundedBoxGeometry(0.45, 0.12, 0.06, 4, 0.05), glossy('#FF7A93'));
    chest.position.set(0, -0.7, 0.58); g.add(chest);
    const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.55, 8, 16), shell);
    armL.position.set(-0.95, -0.85, 0); armL.rotation.z = -0.25; g.add(armL);
    const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.55, 8, 16), shell);
    armR.position.set(1.0, -0.25, 0.05); armR.rotation.z = 0.9 + Math.PI; g.add(armR);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), amber); hand.position.set(1.28, 0.02, 0.05); g.add(hand);
    g.rotation.set(0.08, -0.38, 0.04);
    const all = new THREE.Group();
    all.add(g);
    const a = sparkle(0.5, '#FFB84D'); a.position.set(1.55, 1.75, 0.3); a.rotation.set(0.1, -0.3, 0.1);
    const b = sparkle(0.32, '#FF7A93'); b.position.set(-1.55, 1.6, 0.1); b.rotation.set(0, 0.3, -0.2);
    const c = sparkle(0.24, '#9B7BFF'); c.position.set(1.95, 0.85, 0.1);
    all.add(a, b, c);
    return all;
  },

  bag() {
    const g = new THREE.Group();
    const violet = glossy('#9B7BFF');
    const body = new THREE.Mesh(new RoundedBoxGeometry(2.4, 2.4, 1.2, 8, 0.38), violet);
    const rim = new THREE.Mesh(new RoundedBoxGeometry(2.3, 0.22, 1.12, 6, 0.1), glossy('#B8A3FF'));
    rim.position.y = 1.05;
    g.add(body, rim);
    for (const z of [0.36, -0.36]) {
      const hnd = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.1, 24, 64, Math.PI), glossy(DARK));
      hnd.position.set(0, 1.12, z); g.add(hnd);
    }
    const tag = new THREE.Group();
    tag.add(puffy(roundRect(0.6, 0.85, 0.16), 0.06, 0.05, glossy('#FFB84D')));
    const hole = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.03, 12, 24), glossy(DARK));
    hole.position.set(0, 0.28, 0.08); tag.add(hole);
    tag.add(tube([[0, 0.36, 0.06], [-0.15, 0.7, 0.1], [-0.35, 0.95, 0.05]], 0.02, glossy(DARK)));
    tag.position.set(0.95, -0.15, 0.68); tag.rotation.z = -0.25;
    g.add(tag);
    g.rotation.set(0.18, 0.5, 0.04);
    return g;
  },

  clipboard() {
    const g = new THREE.Group();
    const board = new THREE.Mesh(new RoundedBoxGeometry(2.4, 3.1, 0.22, 6, 0.1), glossy('#FF9A5A'));
    const paper = new THREE.Mesh(new RoundedBoxGeometry(2.0, 2.55, 0.05, 4, 0.02), glossy('#FBF7F2', { clearcoat: 0.3, roughness: 0.6 }));
    paper.position.set(0, -0.12, 0.13);
    const clip = new THREE.Mesh(new RoundedBoxGeometry(1.05, 0.46, 0.28, 6, 0.12), metal('#D3D8E2'));
    clip.position.set(0, 1.45, 0.16);
    g.add(board, paper, clip);
    const green = glossy('#45E0A0');
    const grey = glossy('#C9CED8', { clearcoat: 0.2 });
    [0.75, 0.15, -0.45, -1.05].forEach((y, i) => {
      const box = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.34, 0.06, 4, 0.06), glossy(i < 3 ? '#E8FFF5' : '#F1F1F1'));
      box.position.set(-0.62, y, 0.17); g.add(box);
      if (i < 3) g.add(tube([[-0.74, y + 0.01, 0.24], [-0.64, y - 0.1, 0.24], [-0.44, y + 0.16, 0.24]], 0.045, green));
      const bar = new THREE.Mesh(new RoundedBoxGeometry(0.95 - (i % 2) * 0.25, 0.12, 0.04, 4, 0.05), grey);
      bar.position.set(-0.28 + (0.95 - (i % 2) * 0.25) / 2, y, 0.17); g.add(bar);
    });
    g.rotation.set(0.12, -0.45, 0.1);
    return g;
  },

  star() {
    const g = new THREE.Group();
    g.add(puffy(star(5, 1.6, 0.78), 0.3, 0.34, glossy('#FFC94D')));
    g.rotation.set(0.15, 0.45, 0.12);
    return g;
  },
};

async function render(name: string) {
  const obj = await toys[name]();
  const holder = new THREE.Group();
  holder.add(obj);
  scene.add(holder);
  const box = new THREE.Box3().setFromObject(holder);
  holder.position.sub(box.getCenter(new THREE.Vector3()));
  const sphere = new THREE.Box3().setFromObject(holder).getBoundingSphere(new THREE.Sphere());
  const dist = (sphere.radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2))) * 0.92;
  camera.position.set(0, 0, dist);
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  scene.remove(holder);
  return url;
}
(window as unknown as { render: typeof render; toyNames: string[] }).render = render;
(window as unknown as { toyNames: string[] }).toyNames = Object.keys(toys);
