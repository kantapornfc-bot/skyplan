import { WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, LineSegments, EdgesGeometry, BoxGeometry, CylinderGeometry, ConeGeometry, SphereGeometry, ExtrudeGeometry, TubeGeometry, TorusGeometry, Shape, Curve, Vector3, Vector2, Plane, Raycaster, MeshLambertMaterial, MeshBasicMaterial, LineBasicMaterial, HemisphereLight, DirectionalLight, PCFShadowMap, CanvasTexture, Sprite, SpriteMaterial, SRGBColorSpace, DoubleSide } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { solve, hang1, RAD, slotX, SLOTS, BEAM4, H5, LAD } from './physics.js';

const WOOD = 0xe9c48f, STEEL = 0xa9b4be, DARK = 0x5d6b77, RED = 0xe06a5e, BLUE = 0x8fb8d6, HOLD = 0xf6cf4b, INK = 0x33404d;
export const COL = { b: '#1f66b0', r: '#c0392b', g: '#27804a', v: '#7a45b0', k: '#22303c' };
const mat = c => new MeshLambertMaterial({ color: c }), edgeMat = new LineBasicMaterial({ color: INK });
const f1 = x => x.toFixed(1), f2 = x => x.toFixed(2), UP = new Vector3(0, 1, 0);
// กรอบภาพ [ซ้าย ขวา ล่าง บน]
const FRAME = { s1: [-1.25, 1.25, -1.15, .35], s2: [-1.1, 1.15, -.3, 1.45], s3: [-1.1, 1.1, -.85, 1], s4: [-.85, .85, -.85, .5], s5: [-1.15, 1.15, -.55, .95], s6: [-1.05, 1.15, -.35, 2.2], s7: [-.85, .75, -.8, 1.75] };
export const LS = .42, B7 = .95; // มาตราส่วนภาพ: บันได 1 m = 0.42, คาน 1 m = 0.95

export function createScene(canvas) {
  const r = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap;
  const scene = new Scene(), cam = new PerspectiveCamera(28, 1, 0.1, 50), ctl = new OrbitControls(cam, canvas);
  ctl.enablePan = false; ctl.maxPolarAngle = 1.62; ctl.minDistance = 2; ctl.maxDistance = 16;
  let dirty = true; ctl.addEventListener('change', () => dirty = true);
  scene.add(new HemisphereLight(0xffffff, 0xb9c4cc, 2.1));
  const sun = new DirectionalLight(0xffffff, 2); sun.position.set(-1.5, 5, 3.5); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5 }); sun.shadow.mapSize.set(1024, 1024); sun.shadow.normalBias = 0.02; scene.add(sun);

  const G = {}; for (const id in FRAME) { G[id] = new Group(); scene.add(G[id]); }
  const solid = (geo, color, parent, edges = true) => {
    const m = new Mesh(geo, mat(color)); m.castShadow = m.receiveShadow = true;
    if (edges) m.add(new LineSegments(new EdgesGeometry(geo, 30), edgeMat)); parent.add(m); return m;
  };
  const box = (w, h, d, c, x, y, z, parent) => { const m = solid(new BoxGeometry(w, h, d), c, parent); m.position.set(x, y, z); return m; };
  const rod = (parent, rad = .007, c = INK) => { const m = solid(new CylinderGeometry(rad, rad, 1, 8), c, parent, false); m.link = (a, b) => { const v = b.clone().sub(a), L = v.length(); m.visible = L > 1e-4; m.position.copy(a).addScaledVector(v, .5); m.scale.y = L; m.quaternion.setFromUnitVectors(UP, v.normalize()); }; return m; };
  const v3 = (x, y, z = 0) => new Vector3(x, y, z);
  const texs = {}, tex = (t, c) => texs[t + c] || (texs[t + c] = (() => {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 96; const g = cv.getContext('2d');
    g.font = '700 64px Sarabun, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(t, 128, 50);
    const x = new CanvasTexture(cv); x.colorSpace = SRGBColorSpace; return x;
  })());
  const label = (parent, s, c = '#22303c') => { const sp = new Sprite(new SpriteMaterial({ depthTest: false })); sp.scale.set(s * 256 / 96, s, 1); sp.renderOrder = 5; parent.add(sp); sp.text = t => { sp.material.map = tex(t, c); sp.material.needsUpdate = true; }; return sp; };
  // ตุ้มทรงถังคว่ำ มีป้ายมวล
  const weight = (parent, k = 1) => { const g = new Group(); parent.add(g); const m = solid(new CylinderGeometry(.13 * k, .105 * k, .2 * k, 4, 1), DARK, g); m.rotation.y = Math.PI / 4; const l = label(g, .105 * k, '#ffffff'); l.position.z = .1 * k; g.h = .1 * k; g.kg = m => { const t = `${m} kg`, z = .105 * k * (t.length > 4 ? .78 : 1); l.scale.set(z * 256 / 96, z, 1); l.text(t); }; return g; };
  const table = (id, x0, x1, y = 0) => { box(x1 - x0, .08, .8, WOOD, (x0 + x1) / 2, y - .04, 0, G[id]); };

  // ชุด 1
  table('s1', -.95, .95); for (const x of [-.8, .8]) for (const z of [-.32, .32]) box(.07, .95, .07, 0xc99d62, x, -.555, z, G.s1);
  const b1 = box(.36, .2, .26, RED, 0, .1, 0, G.s1), pul = [], w1 = [], c1 = [];
  for (const s of [-1, 1]) {
    const pl = solid(new CylinderGeometry(.06, .06, .04, 32), 0xc9d3db, G.s1); pl.rotation.x = Math.PI / 2; pl.position.set(s * 1.02, .04, 0); pul.push(pl);
    box(.1, .02, .02, DARK, s * .98, .04, .035, G.s1); w1.push(weight(G.s1, .9)); c1.push([rod(G.s1, .005), rod(G.s1, .005)]);
  }
  const h1 = [box(.04, .14, .3, HOLD, 0, .07, 0, G.s1), box(.04, .14, .3, HOLD, 0, .07, 0, G.s1)];
  // ชุด 2: ลิ่มสามเหลี่ยมหน่วย ยืดตามมุม
  table('s2', -1.05, 1.05); const L2 = 1.75, X2 = -.95, tri = new Shape(); tri.moveTo(0, 0); tri.lineTo(1, 0); tri.lineTo(1, 1); tri.closePath();
  const wg = new ExtrudeGeometry(tri, { depth: .5, bevelEnabled: false }); wg.translate(0, 0, -.25); const wedge = solid(wg, BLUE, G.s2); wedge.position.x = X2;
  const b2 = box(.3, .2, .26, RED, 0, 0, 0, G.s2), h2 = box(.04, .12, .3, HOLD, 0, 0, 0, G.s2);
  // ชุด 3
  box(2.2, .1, .24, STEEL, 0, .9, 0, G.s3); for (const x of [-1.05, 1.05]) box(.1, 1.65, .24, STEEL, x, .025, 0, G.s3);
  const r3 = [rod(G.s3), rod(G.s3), rod(G.s3, .005)], ring = solid(new TorusGeometry(.03, .009, 10, 28), DARK, G.s3, false), w3 = weight(G.s3, 1.1), h3 = box(.4, .04, .3, HOLD, 0, -.77, 0, G.s3);
  // ชุด 4
  const beam = new Group(); G.s4.add(beam); const plank = box(BEAM4, .07, .14, WOOD, 0, 0, 0, beam);
  for (let i = 0; i < SLOTS; i++) box(.006, .07, .004, INK, slotX(i), 0, .072, beam);
  const nums = Array.from({ length: SLOTS }, () => label(beam, .1)), pick = solid(new ConeGeometry(.03, .07, 4), HOLD, beam); pick.rotation.x = Math.PI;
  const st4 = new Shape(); st4.moveTo(0, 0); st4.lineTo(-.13, -.7); st4.lineTo(.13, -.7); st4.closePath();
  const sg = new ExtrudeGeometry(st4, { depth: .12, bevelEnabled: false }); sg.translate(0, 0, -.06); const stand = solid(sg, STEEL, G.s4);
  box(1.75, .06, .6, WOOD, 0, -.765, 0, G.s4);
  const hang = Array.from({ length: SLOTS }, () => { const g = new Group(); G.s4.add(g); const c = rod(g, .004); c.link(v3(0, 0), v3(0, -.1)); g.w = [0, 1, 2, 3].map(k => { const w = weight(g, .46); w.kg(1); w.position.y = -.14 - k * .096; return w; }); return g; });
  const h4 = [-.6, .6].map(x => box(.05, .7, .1, HOLD, x, -.385, -.1, G.s4));
  // ชุด 5: 1 m = 2 หน่วยภาพ
  table('s5', -1.1, 1.1); const b5 = box(1, H5 * 2, .3, RED, 0, 0, 0, G.s5), piv5 = new Group(); G.s5.add(piv5); piv5.add(b5);
  // ชุด 6
  const WX = .75, LL = LAD.L * LS; table('s6', -1, 1.05); box(.16, 2, .7, STEEL, WX + .08, .96, 0, G.s6);
  const lad = new Group(); G.s6.add(lad); for (const z of [-.2, .2]) box(LL, .045, .03, 0x8a5a24, LL / 2, 0, z, lad); for (let i = 1; i < 12; i++) box(.03, .03, .4, 0xc08a45, LL * i / 12, 0, 0, lad);
  const man = new Group(); G.s6.add(man); box(.13, .26, .16, RED, 0, .27, 0, man); for (const z of [-.04, .04]) box(.06, .14, .05, 0x3b4a5a, 0, .07, z, man); const head = solid(new SphereGeometry(.065, 28, 18), 0xf2c9a0, man, false); head.position.y = .47;
  const h6 = box(.05, .12, .4, HOLD, 0, .06, 0, G.s6);
  // ชุด 7
  const X7 = -.55; box(.18, 2.5, .6, STEEL, X7 - .11, .5, 0, G.s7); box(B7, .07, .14, WOOD, X7 + B7 / 2, 0, 0, G.s7);
  const hinge = solid(new CylinderGeometry(.04, .04, .2, 28), 0xffffff, G.s7); hinge.rotation.x = Math.PI / 2; hinge.position.set(X7, 0, 0);
  const r7 = rod(G.s7), c7 = rod(G.s7, .005), w7 = weight(G.s7, 1), h7 = box(.05, .72, .1, HOLD, X7 + B7 - .12, -.4, -.12, G.s7);

  // ---------- ลูกศร เส้นแขนโมเมนต์ และเส้นโค้งโมเมนต์ วาดทับอุปกรณ์เสมอ ----------
  const over = new Group(); scene.add(over); const basic = {}, bm = c => basic[c] || (basic[c] = new MeshBasicMaterial({ color: c, depthTest: false, transparent: true, side: DoubleSide }));
  const cyl = new CylinderGeometry(1, 1, 1, 14), cone = new ConeGeometry(1, 1, 18), pool = []; let used = 0;
  const part = (geo, c, order = 10) => { let m = pool[used++]; if (!m) { m = new Mesh(geo, bm(c)); pool.push(m); over.add(m); } m.geometry = geo; m.material = bm(c); m.renderOrder = order; m.visible = true; m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1); return m; };
  const line = (a, b, rad, c, order) => { const v = b.clone().sub(a), L = v.length(); if (L < 1e-4) return; const m = part(cyl, c, order); m.position.copy(a).addScaledVector(v, .5); m.scale.set(rad, L, rad); m.quaternion.setFromUnitVectors(UP, v.normalize()); };
  const arrow = (a, b, c, thin) => {
    const v = b.clone().sub(a), L = v.length(); if (L < .012) return; const h = Math.min(thin ? .07 : .1, L * .6), u = v.normalize(), n = b.clone().addScaledVector(u, -h);
    line(a, n, thin ? .007 : .014, c, thin ? 11 : 12); const m = part(cone, c, 13); m.position.copy(n).addScaledVector(u, h / 2); m.scale.set(h * .36, h, h * .36); m.quaternion.setFromUnitVectors(UP, u);
  };
  class Arc extends Curve { getPoint(t) { const a = (110 + 100 * t) * RAD; return new Vector3(Math.cos(a), Math.sin(a), 0); } }
  const arcGeo = new TubeGeometry(new Arc(), 40, .07, 8);
  const curl = (x, y, rad, ccw, c, z) => { const s = ccw ? 1 : -1, m = part(arcGeo, c, 12); m.position.set(x, y, z); m.scale.set(s * rad, rad, rad); const a = 210 * RAD, k = part(cone, c, 13); k.position.set(x + s * rad * Math.cos(a), y + rad * Math.sin(a), z); k.scale.set(.035, .09, .035); k.rotation.z = s * 120 * RAD; };

  // ---------- จัดอุปกรณ์และแรงของแต่ละชุด ----------
  let tags = [], opt = {}, z = 0;
  const tag = (x, y, t, c, dx = 0, dy = 0, small) => tags.push({ p: v3(x, y, z), t, c, dx, dy, small });
  // แรง: จุดเริ่ม (x,y) ทิศ (ux,uy) ขนาด F นิวตัน  k = มาตราส่วนความยาว
  const force = (x, y, ux, uy, F, k, c, name, o = {}) => {
    if (!opt.arrows || F < .005) return; const L = F * k, a = v3(x, y, z), b = v3(x + ux * L, y + uy * L, z); if (o.push) { a.x -= ux * L; a.y -= uy * L; b.set(x, y, z); }
    arrow(a, b, COL[c], o.thin); const e = o.push ? a : b; const s = o.push ? -1 : 1; tag(e.x, e.y, `${name} ${f1(F)} N`, COL[c], o.dx ?? ux * s, o.dy ?? uy * s, o.thin);
  };
  const arm = (x1, y1, x2, y2, t, dx = 0, dy = 1) => { if (!opt.moment) return; const a = v3(x1, y1, z), b = v3(x2, y2, z), u = b.clone().sub(a); if (u.length() < .02) return; u.normalize(); const n = v3(-u.y * .03, u.x * .03); line(a, b, .005, COL.k, 9); for (const e of [a, b]) line(e.clone().add(n), e.clone().sub(n), .005, COL.k, 9); tag((x1 + x2) / 2, (y1 + y2) / 2, t, COL.k, dx, dy, true); };
  const DRAW = {
    s1(p, s, S) {
      const x = S.st.q; b1.position.x = x; z = .14;
      [-1, 1].forEach((d, i) => { const top = hang1(d, x), hx = d * 1.08; w1[i].kg(i ? p.m2 : p.m1); w1[i].position.set(hx, top - w1[i].h, 0); w1[i].scale.setScalar(.8 + .12 * (i ? p.m2 : p.m1)); c1[i][0].link(v3(x + d * .18, .1), v3(d * 1.02, .1)); c1[i][1].link(v3(hx, .04), v3(hx, top)); pul[i].rotation.y = -x / .06; h1[i].visible = S.held; h1[i].position.x = d * .2; });
      const mv = !S.held && s.a, k = .55 / 29.4;
      force(x - .18, .1, -1, 0, mv ? s.T1 : s.F1, k, 'b', 'F₁', { dx: -.4, dy: 1 }); force(x + .18, .1, 1, 0, mv ? s.T2 : s.F2, k, 'r', 'F₂', { dx: .4, dy: 1 });
    },
    s2(p, s, S) {
      const a = Math.max(.02, S.st.th) * RAD, u = v3(Math.cos(a), Math.sin(a)), n = v3(-u.y, u.x), d = 1.3 - S.st.q; z = .14;
      wedge.scale.set(L2 * u.x, L2 * u.y, 1); const c = v3(X2, 0).addScaledVector(u, d).addScaledVector(n, .1); b2.position.copy(c); b2.rotation.z = a;
      h2.visible = S.held; h2.position.copy(c).addScaledVector(u, -.17).addScaledVector(n, -.04); h2.rotation.z = a;
      if (S.st.th > 3) tag(X2 + .16, -.09, `θ ${S.tilt ? f1(S.st.th) : S.st.th}°`, COL.k, 0, 0);
      const q = solve('s2', { ...p, th: S.st.th }), k = .02, e = c.clone().addScaledVector(u, .15).addScaledVector(n, -.08);
      force(c.x, c.y, n.x, n.y, q.N, k, 'b', 'N', { dx: -1, dy: .3 }); force(e.x, e.y, u.x, u.y, q.f, k, 'g', 'f', { dx: .6, dy: .8 }); force(c.x, c.y, 0, -1, q.W, k, 'r', 'mg', { dx: 1, dy: -.2 });
      if (opt.comp) { force(c.x, c.y, -u.x, -u.y, q.down, k, 'v', 'mg sin θ', { thin: 1, dx: -1, dy: .4 }); force(c.x, c.y, -n.x, -n.y, q.N, k, 'v', 'mg cos θ', { thin: 1, dx: 1, dy: .3 }); }
    },
    s3(p, s, S) {
      z = .05; const k = .018, end = (deg, d) => { const t = Math.tan(deg * RAD), y = Math.min(.85, t); return v3(d * y / t, y); };
      r3[0].link(v3(0, 0), end(p.al, -1)); r3[1].link(v3(0, 0), end(p.be, 1)); r3[2].link(v3(0, 0), v3(0, -.5)); w3.position.y = -.5 - w3.h; w3.kg(p.m); w3.scale.setScalar(.8 + .1 * p.m); h3.visible = S.held; h3.position.y = -.5 - w3.h - w3.h * w3.scale.x - .02;
      const A = [Math.cos(p.al * RAD), Math.sin(p.al * RAD)], B = [Math.cos(p.be * RAD), Math.sin(p.be * RAD)];
      if (opt.comp) { force(0, 0, -1, 0, s.T1 * A[0], k, 'b', 'T₁x', { thin: 1, dx: -.3, dy: -1 }); force(-.02, 0, 0, 1, s.T1 * A[1], k, 'b', 'T₁y', { thin: 1, dx: -.9, dy: .5 }); force(0, 0, 1, 0, s.T2 * B[0], k, 'g', 'T₂x', { thin: 1, dx: .3, dy: -1 }); force(.02, 0, 0, 1, s.T2 * B[1], k, 'g', 'T₂y', { thin: 1, dx: .2, dy: 1 }); }
      force(0, 0, -A[0], A[1], s.T1, k, 'b', 'T₁', { dx: -1, dy: -.1 }); force(0, 0, B[0], B[1], s.T2, k, 'g', 'T₂', { dx: 1, dy: -.1 }); force(0, 0, 0, -1, s.W, k, 'r', 'W', { dx: 1, dy: .3 });
      tag(-.13 * A[0] * 3, .02, `α ${p.al}°`, COL.k, -.3, -1, true); tag(.13 * B[0] * 3, .02, `β ${p.be}°`, COL.k, .3, -1, true);
    },
    s4(p, s, S) {
      z = .17; const a = S.st.ang, c = Math.cos(a), sn = Math.sin(a), px = p.pv, at = (d, up = 0) => v3(px + d * c - up * sn, d * sn + up * c);
      beam.position.set(px - px * c, -px * sn, 0); beam.rotation.z = a; stand.position.set(px, -.035, 0);
      nums.forEach((l, i) => { const d = Math.round((slotX(i) - px) * 10); l.visible = d % 2 === 0; if (l.visible) { l.text(d ? (Math.abs(d) / 10).toFixed(1) : '0'); l.position.set(slotX(i), .1, .07); } });
      pick.visible = opt.sel != null; if (pick.visible) pick.position.set(slotX(opt.sel), .19, .07);
      hang.forEach((g, i) => { const m = p.w[i], q = at(slotX(i) - px); g.visible = m > 0; g.position.set(q.x, q.y, .15); g.w.forEach((w, k) => w.visible = k < m); });
      h4.forEach(h => h.visible = S.held); const k = .009; let row = 0;
      p.w.forEach((m, i) => { if (!m) return; const d = slotX(i) - px, q = at(d); force(q.x, q.y - .19 - m * .096 + .05, 0, -1, m * 9.8, k, d < -1e-9 ? 'b' : 'r', '', { dx: 0, dy: -1 }); if (Math.abs(d) > 1e-9 && row < 5) { const y = .26 + row++ * .075; arm(px, y, q.x, y, `${f2(Math.abs(d))} m`, 0, .6); } });
      if (p.mb) { const q = at(-px); force(q.x, q.y, 0, -1, p.mb * 9.8, k, 'v', 'คาน', { dx: -.7, dy: -.6 }); }
      if (s.state === 'rest') force(px, -.035, 0, 1, s.N, k * .7, 'g', 'N', { push: 1, dx: .8, dy: -.3 });
      if (opt.moment) { if (s.ccw) { curl(px, -.5, .2, true, COL.b, z); tag(px - .2, -.5, 'ทวน', COL.b, -1, 0, true); } if (s.cw) { curl(px, -.5, .2, false, COL.r, z); tag(px + .2, -.5, 'ตาม', COL.r, 1, 0, true); } }
    },
    s5(p, s, S) {
      z = .16; const k = .018, b = p.b * 2, h = p.h * 2, x0 = -.1 + S.st.q * 1.5, edge = x0 + b / 2, a = S.st.ang; // หมุนรอบขอบหน้า
      b5.scale.x = b; piv5.position.set(edge, 0, 0); piv5.rotation.z = -a; b5.position.set(-b / 2, H5, 0);
      const F = S.held ? p.F : S.st.F, Fe = Math.min(F, s.Fc), off = Math.min(Fe * h / s.W, b / 2), c = Math.cos(a), sn = Math.sin(a), R = (x, y) => [edge + x * c + y * sn, -x * sn + y * c];
      const [fx, fy] = R(-b, h), [gx, gy] = R(-b / 2, H5); if (F > 0) { force(fx, fy, 1, 0, F, k, 'b', 'F', { push: 1, dx: 0, dy: 1 }); }
      force(gx, gy, 0, -1, s.W, k, 'r', 'mg', { dx: a > .3 ? 1 : -1.1, dy: .4 });
      if (a < .02) { const nx = x0 + off; force(nx, 0, 0, 1, s.N, k, 'g', 'N', { push: 1, dx: .9, dy: .2 }); force(x0, .02, -1, 0, Fe, k, 'v', 'f', { dx: -.9, dy: -.6 });
        if (opt.moment) { arm(edge, 0, edge, h, `h ${f2(p.h)} m`, 1, 0); arm(gx, .5, edge, .5, `b/2 ${f2(p.b / 2)} m`, 1, .8); if (off > .02) arm(x0, -.16, nx, -.16, `N เลื่อน ${f2(off / 2)} m`, -1, -.5); } }
      if (opt.moment) { const m = part(cone, COL.k, 14); m.position.set(edge, -.03, z); m.scale.set(.03, .05, .03); }
    },
    s6(p, s, S) {
      z = .2; const a = S.st.ang, c = Math.cos(a), sn = Math.sin(a), bx = WX - LL * c, k = .62 / 588, at = d => [bx + d * LS * c, .02 + d * LS * sn], moving = !S.held && s.state !== 'rest';
      lad.position.set(bx, .02, 0); lad.rotation.z = a; const [mx, my] = at(p.x), [tx, ty] = at(LAD.L), [cx, cy] = at(LAD.L / 2);
      man.position.set(mx - .05, my + .02, 0); h6.visible = S.held; h6.position.x = bx - .05;
      if (Math.abs(p.x - LAD.L / 2) < .01) force(mx, my, 0, -1, 588, k, 'r', 'W₁+W₂', { dx: 1, dy: .5 }); else { force(mx, my, 0, -1, 490, k, 'r', 'W₂', { dx: 1, dy: .5 }); force(cx, cy, 0, -1, 98, k, 'r', 'W₁', { dx: 1, dy: -.3 }); }
      tag(bx + .2, .05, `θ ${Math.round(a / RAD)}°`, COL.k, 1, .1, true);
      if (moving) return; force(tx, ty, -1, 0, s.R, k, 'b', 'R', { dx: -.6, dy: .8 }); force(bx, .02, 0, 1, s.N, k, 'g', 'N', { dx: -.9, dy: .4 }); force(bx, .02, 1, 0, s.f, k, 'v', s.state === 'rest' ? 'f' : 'f ที่ต้องใช้', { dx: .4, dy: -1 });
      if (opt.moment) { arm(bx, -.2, mx, -.2, `${f2(p.x * c)} m`, 0, -1); arm(bx - .3, .02, bx - .3, ty, `${f2(LAD.L * sn)} m`, -1, 0); if (Math.abs(p.x - 2) > .01) arm(bx, -.12, cx, -.12, `${f2(2 * c)} m`, 1, 0); }
    },
    s7(p, s, S) {
      z = .1; const a = p.th * RAD, ex = X7 + B7, k = .006, hx = X7 + p.x * B7; r7.link(v3(ex, .035), v3(X7 - .02, .035 + (B7 + .02) * Math.tan(a)));
      c7.link(v3(hx, -.035), v3(hx, -.22)); w7.position.set(hx, -.22 - w7.h * w7.scale.x, 0); w7.scale.setScalar(.75 + .08 * p.m); w7.kg(p.m); h7.visible = S.held;
      if (opt.comp) { force(ex, .035, -1, 0, s.Rx, k, 'b', 'Tx', { thin: 1, dx: -.2, dy: -1 }); force(ex, .035, 0, 1, s.T * Math.sin(a), k, 'b', 'Ty', { thin: 1, dx: .7, dy: .7 }); force(X7, 0, 1, 0, s.Rx, k, 'g', 'Rx', { thin: 1, dx: .2, dy: -1 }); force(X7, 0, 0, 1, s.Ry, k, 'g', 'Ry', { thin: 1, dx: .5, dy: 1 }); }
      force(ex, .035, -Math.cos(a), Math.sin(a), s.T, k, 'b', 'T', { dx: .8, dy: .8 }); force(X7, 0, s.Rx / s.Rh, s.Ry / s.Rh, s.Rh, k, 'g', 'แรงที่บานพับ', { dx: .3, dy: 1 });
      force(X7 + B7 / 2, 0, 0, -1, s.Wb, k, 'v', 'W₁', { dx: -.8, dy: -.4 }); force(hx, -.24 - 2 * w7.h * w7.scale.x, 0, -1, s.W, k, 'r', 'W₂', { dx: .8, dy: -.3 });
      tag(ex - .3 * Math.cos(a / 2), .035 + .3 * Math.sin(a / 2), `θ ${p.th}°`, COL.k, 0, 0, true);
      if (opt.moment) { const d = B7 * Math.sin(a); arm(X7, .035, X7 + d * Math.sin(a), .035 + d * Math.cos(a), `L sin θ ${f2(Math.sin(a))} m`, 0, 1); arm(X7, -.66, hx, -.66, `x ${f1(p.x)} m`, 0, -1); }
    },
  };

  let cur = null, camKey = 'front', aspect = 1; let y7 = 1.75;
  const frame = () => {
    if (!cur) return; const [x0, x1, y0, yt] = FRAME[cur], y1 = cur === 's7' ? y7 : yt, t = Math.tan(cam.fov * Math.PI / 360), dist = Math.max((y1 - y0) / 2 * 1.08 / t, (x1 - x0) / 2 * 1.08 / (t * aspect)) + (camKey === 'iso' ? .5 : .35);
    const dir = { front: [0, .16, 1], iso: [.22, .24, 1], top: [0, 1, .45] }[camKey];
    ctl.target.set((x0 + x1) / 2, (y0 + y1) / 2, 0); cam.position.set(...dir).normalize().multiplyScalar(dist).add(ctl.target); ctl.update(); dirty = true;
  };
  return {
    draw(id, p, S, o) {
      const top = p.th > 40 ? 1.75 : 1; if (id === 's7' && top !== y7) { y7 = top; if (cur === id) frame(); }
      if (id !== cur) { cur = id; for (const k in G) G[k].visible = k === id; frame(); }
      opt = o; used = 0; tags = []; DRAW[id](p, S.r, S); for (let i = used; i < pool.length; i++) pool[i].visible = false; dirty = true;
    },
    view(k) { camKey = k; frame(); },
    resize(w, h) { r.setSize(w, h, false); aspect = cam.aspect = w / h; cam.updateProjectionMatrix(); frame(); },
    render() { if (!dirty) return false; dirty = false; r.render(scene, cam); return true; },
    tags(w, h) { return tags.map(t => { const v = t.p.clone().project(cam); return { ...t, x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h }; }); },
    slotAt(x, y, w, h) { // แตะคาน: หาตำแหน่งแขวนที่ใกล้ที่สุด
      const ray = new Raycaster(); ray.setFromCamera(new Vector2(x / w * 2 - 1, 1 - y / h * 2), cam); const q = ray.ray.intersectPlane(new Plane(new Vector3(0, 0, 1), -.1), new Vector3());
      return q && Math.abs(q.x) < .78 && q.y > -.62 && q.y < .3 ? Math.max(0, Math.min(SLOTS - 1, Math.round(q.x * 10) + 7)) : -1;
    },
    slotPx(i, w, h) { const v = new Vector3(slotX(i), 0, .1).project(cam); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h]; },
  };
}
