import { WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, LineSegments, Line, EdgesGeometry, BoxGeometry, CylinderGeometry, SphereGeometry, ExtrudeGeometry, TubeGeometry, BufferGeometry, Shape, Curve, Vector3, MeshLambertMaterial, LineBasicMaterial, LineDashedMaterial, HemisphereLight, DirectionalLight, PCFShadowMap, CanvasTexture, Sprite, SpriteMaterial, SRGBColorSpace } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { C, RAMP_L, height, slope, PATCH, SPRING, GATE_L, GATE_R, initial, isPend, pendH } from './physics.js';

const HALF = 0.1, D = 0.4, BASE = 0.06, WALL = SPRING + HALF + 0.7;
const mat = c => new MeshLambertMaterial({ color: c });
const edgeMat = new LineBasicMaterial({ color: 0x33404d });

export function createScene(canvas) {
  const r = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap;
  const scene = new Scene(), cam = new PerspectiveCamera(32, 1, 0.1, 50), ctl = new OrbitControls(cam, canvas);
  ctl.enablePan = false; ctl.maxPolarAngle = 1.62; ctl.minDistance = 2; ctl.maxDistance = 14;
  let dirty = true; ctl.addEventListener('change', () => dirty = true);
  scene.add(new HemisphereLight(0xffffff, 0xb9c4cc, 2.1));
  const sun = new DirectionalLight(0xffffff, 2); sun.position.set(-1, 5, 3.5); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 }); sun.shadow.mapSize.set(1024, 1024); sun.shadow.normalBias = 0.02; scene.add(sun);

  const solid = (geo, color, parent = scene, edges = true) => {
    const m = new Mesh(geo, mat(color)); m.castShadow = m.receiveShadow = true;
    if (edges) m.add(new LineSegments(new EdgesGeometry(geo, 30), edgeMat));
    parent.add(m); return m;
  };
  const box = (w, h, d, c, x, y, z, parent) => { const m = solid(new BoxGeometry(w, h, d), c, parent); m.position.set(x, y, z); return m; };

  // โต๊ะ
  box(4.5, 0.1, 1.2, 0xe9c48f, 0.45, -BASE - 0.05, 0);
  for (const x of [-1.6, 2.5]) for (const z of [-0.48, 0.48]) box(0.1, 0.5, 0.1, 0xc99d62, x, -BASE - 0.35, z);
  // รางโค้งและพื้นราบ
  const ramp = new Group(); scene.add(ramp);
  const sh = new Shape(); sh.moveTo(0, -BASE); sh.lineTo(-RAMP_L, -BASE);
  for (let i = 40; i >= 0; i--) { const x = -RAMP_L * i / 40; sh.lineTo(x, C * x * x); }
  const rg = new ExtrudeGeometry(sh, { depth: D, bevelEnabled: false }); rg.translate(0, 0, -D / 2);
  solid(rg, 0x8fb8d6, ramp);
  const track = box(WALL, BASE, D, 0x8fb8d6, WALL / 2, -BASE / 2, 0);
  // ไม้บรรทัด
  const label = (txt, x, y, z, parent, s = 0.16) => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d');
    g.font = '700 64px Sarabun, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#22303c'; g.fillText(txt, 128, 50);
    const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
    const sp = new Sprite(new SpriteMaterial({ map: t, depthTest: false })); sp.scale.set(s * 256 / 96, s, 1); sp.position.set(x, y, z); parent.add(sp);
  };
  const ruler = box(0.09, 1.5 + BASE, 0.02, 0xf6d765, -RAMP_L - 0.12, (1.5 - BASE) / 2, 0.15, ramp);
  for (let i = 0; i <= 15; i++) box(i % 5 ? 0.035 : 0.07, 0.004, 0.004, 0x33404d, ruler.position.x + (i % 5 ? 0.027 : 0.01), i / 10, 0.163, ramp);
  for (const h of [0, 0.5, 1, 1.5]) label(h.toFixed(1) + ' m', ruler.position.x - 0.24, h, 0.16, ramp);
  // เส้นระดับความสูงที่ปล่อย
  const ref = new Line(new BufferGeometry().setFromPoints([new Vector3(-1.5, 0, 0.21), new Vector3(0.6, 0, 0.21)]), new LineDashedMaterial({ color: 0xc0392b, dashSize: 0.06, gapSize: 0.04 }));
  ref.computeLineDistances(); ramp.add(ref);
  // พื้นฝืด
  const patch = new Group(); scene.add(patch); let patchD = -1;
  const setPatch = d => {
    if (d === patchD) return; patchD = d;
    patch.traverse(o => o.geometry && o.geometry.dispose()); patch.clear();
    if (!d) return;
    box(d, 0.006, D, 0xd98d84, PATCH + d / 2, 0.002, 0, patch);
    for (let x = 0.025; x < d; x += 0.05) box(0.006, 0.004, D, 0xa8433b, PATCH + x, 0.007, 0, patch);
  };
  // สปริงและกำแพง
  const spr = new Group(); scene.add(spr);
  box(0.1, 0.42, 0.5, 0xa9b4be, WALL + 0.05, 0.21 - BASE, 0, spr);
  class Helix extends Curve { getPoint(t) { const a = t * 2 * Math.PI * 9; return new Vector3(-t, 0.1 + 0.065 * Math.cos(a), 0.065 * Math.sin(a)); } }
  const coil = solid(new TubeGeometry(new Helix(), 260, 0.011, 8), 0x3f9a60, spr, false); coil.position.x = WALL;
  const plate = box(0.02, 0.18, 0.18, 0x5d6b77, 0, 0.095, 0, spr);
  // จุดวัดอัตราเร็ว
  const gate = new Group(); scene.add(gate);
  for (const z of [-0.26, 0.26]) box(0.05, 0.4, 0.05, 0x5d6b77, 0, 0.2 - BASE, z, gate);
  box(0.06, 0.05, 0.57, 0x5d6b77, 0, 0.36, 0, gate);
  const lamp = solid(new CylinderGeometry(0.018, 0.018, 0.02, 16), 0xe0483e, gate, false); lamp.position.set(0, 0.395, 0.15);

  const block = box(0.2, 0.18, 0.2, 0xe06a5e, 0, 0, 0);
  // ลูกตุ้ม: เสาอยู่ด้านหลัง จุดหมุนสูง PIV
  const PIV = 1.45, PX = 0.45, pend = new Group(); scene.add(pend); pend.position.x = PX;
  box(0.7, 0.05, 0.4, 0x5d6b77, 0, -BASE + 0.025, -0.3, pend);
  box(0.06, PIV + BASE + 0.05, 0.06, 0xa9b4be, 0, (PIV - BASE + 0.05) / 2, -0.3, pend);
  box(0.05, 0.05, 0.36, 0xa9b4be, 0, PIV, -0.13, pend);
  const lineMat = new LineBasicMaterial({ color: 0x33404d }), P = (a, r, z = -0.06) => new Vector3(r * Math.sin(a), PIV - r * Math.cos(a), z);
  const seg = (pts, m = lineMat) => { const l = new Line(new BufferGeometry().setFromPoints(pts), m); pend.add(l); return l; };
  seg([...Array(61)].map((_, i) => P((i - 30) * Math.PI / 60, 0.34)));
  for (let d = -90; d <= 90; d += 10) seg([P(d * Math.PI / 180, d % 30 ? 0.31 : 0.28), P(d * Math.PI / 180, 0.34)]);
  for (const d of [-90, -60, -30, 30, 60, 90]) { const q = P(d * Math.PI / 180, 0.45); label(Math.abs(d) + '°', q.x, q.y, q.z, pend, 0.13); }
  const dash = c => new LineDashedMaterial({ color: c, dashSize: 0.06, gapSize: 0.04 });
  const lowLine = seg([new Vector3(-1.25, 0, 0), new Vector3(1.25, 0, 0)], dash(0x56636f)), hiLine = seg([new Vector3(-1.25, 0, 0), new Vector3(1.25, 0, 0)], dash(0xc0392b));
  lowLine.computeLineDistances(); hiLine.computeLineDistances();
  const cord = solid(new CylinderGeometry(0.006, 0.006, 1, 8), 0x33404d, pend, false), ball = solid(new SphereGeometry(0.075, 32, 20), 0xe06a5e, pend, false);
  let cordL = 1;

  let cfg = {}, camKey = 'iso', aspect = 1;

  const frame = () => { // จัดกล้องให้เห็นอุปกรณ์ครบ
    const x0 = cfg.pend ? -0.95 : cfg.ramp ? -1.95 : -0.35, x1 = cfg.pend ? 1.85 : cfg.spring ? 2.55 : 2.0, y1 = cfg.pend ? 1.75 : cfg.ramp ? 1.8 : 0.8, cy = cfg.pend ? 0.7 : cfg.ramp ? 0.6 : 0.15;
    const t = Math.tan(cam.fov * Math.PI / 360), w = (x1 - x0) / 2 + 0.1, h = (y1 + 0.35) / 2 + 0.12;
    const dist = Math.max(h / t, w / (t * aspect)) + (camKey === "iso" ? 0.95 : 0.6);
    const dir = { front: [0, 0.06, 1], iso: [0.2, 0.36, 1], top: [0, 1, 0.35] }[camKey];
    ctl.target.set((x0 + x1) / 2, cy, 0);
    cam.position.set(...dir).normalize().multiplyScalar(dist).add(ctl.target); ctl.update(); dirty = true;
  };
  const place = x => {
    if (cfg.pend) {
      ball.position.copy(P(x, cordL, 0)); cord.position.copy(P(x, cordL / 2, 0)); cord.scale.y = cordL; cord.rotation.z = x; dirty = true; return;
    }
    const s = slope(x), a = Math.atan(s), n = 0.092;
    block.position.set(x - Math.sin(a) * n, height(x) + Math.cos(a) * n, 0); block.rotation.z = a;
    const front = Math.max(SPRING, x) + HALF; coil.scale.x = WALL - front - 0.02; plate.position.x = front + 0.01; dirty = true;
  };
  return {
    configure(p) {
      const pd = isPend(p), n = { pend: pd, ramp: !pd && (p.full || p.start === 'g' || p.end === 'g'), spring: !pd && (p.start === 'e' || p.end === 'e') };
      const changed = n.pend !== cfg.pend || n.ramp !== cfg.ramp || n.spring !== cfg.spring; cfg = n;
      pend.visible = pd; track.visible = block.visible = patch.visible = !pd;
      if (pd) {
        cordL = p.L; ball.scale.setScalar(0.8 + 0.4 * p.m); lowLine.position.y = PIV - p.L; hiLine.visible = p.start === 'g';
        hiLine.position.y = PIV - p.L + pendH(p.L, p.th * Math.PI / 180);
      }
      ramp.visible = n.ramp; spr.visible = n.spring; setPatch(p.fric ? p.d : 0);
      gate.visible = !pd && !p.full && p.end === 'k'; gate.position.x = p.start === 'g' ? GATE_R : GATE_L;
      ref.visible = p.start === 'g'; ref.position.y = p.h;
      const s = 0.8 + 0.25 * p.m; block.scale.set(1, s, 1); place(initial(p).x);
      if (changed) frame();
    },
    place, view(k) { camKey = k; frame(); },
    resize(w, h) { r.setSize(w, h, false); aspect = cam.aspect = w / h; cam.updateProjectionMatrix(); frame(); },
    render() { if (!dirty) return false; dirty = false; r.render(scene, cam); return true; },
    tagPos(w, h) { const v = cfg.pend ? ball.getWorldPosition(new Vector3()) : block.position.clone(); v.y += cfg.pend ? -0.1 : 0.2; v.project(cam); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h + (cfg.pend ? 40 : 0)]; },
    refresh() { dirty = true; },
  };
}
