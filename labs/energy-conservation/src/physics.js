// แบบจำลอง: กล่องเป็นจุดมวล ไถลบนรางโค้งลื่น (x<0) → พื้นราบ → สปริง
// ตำแหน่ง x เป็นเมตร, v เป็นอัตราเร็วตามแนวราง (+ ไปทางสปริง)
export const G = 9.8;
export const RAMP_L = 1.4, RAMP_H = 1.5, C = RAMP_H / RAMP_L ** 2; // y = C x²  โค้งหงายตลอด กล่องจึงไม่ลอยจากราง
export const PATCH = 0.35;   // พื้นฝืดเริ่มที่นี่
export const SPRING = 1.6;   // ปลายอิสระของสปริง
export const GATE_R = 1.45, GATE_L = 0.15;
export const H_LIMIT = 1.4;
const DT = 1 / 2000;

export const height = x => (x < 0 ? C * x * x : 0);
export const slope = x => (x < 0 ? 2 * C * x : 0);

const rad = d => d * Math.PI / 180;
export const isPend = p => p.app === 'pend';
export const pendH = (L, a) => L * (1 - Math.cos(a)); // ความสูงจากจุดต่ำสุด

export function initial(p) {
  if (isPend(p)) return p.start === 'g' ? { x: -rad(p.th), v: 0 } : { x: 0, v: p.u0 };
  if (p.start === 'g') return { x: -Math.sqrt(p.h / C), v: 0 };
  if (p.start === 'e') return { x: SPRING + p.x0, v: 0 };
  return p.end === 'e' ? { x: GATE_L, v: p.v0 } : { x: GATE_R, v: -p.v0 };
}
export const startEnergy = p => isPend(p) ? (p.start === 'g' ? p.m * G * pendH(p.L, rad(p.th)) : 0.5 * p.m * p.u0 ** 2) :
  p.start === 'g' ? p.m * G * p.h : p.start === 'e' ? 0.5 * p.k * p.x0 ** 2 : 0.5 * p.m * p.v0 ** 2;
export const loss = p => (p.fric ? p.mu * p.m * G * p.d : 0); // ต่อการผ่าน 1 รอบ

// คำตอบจากสมการพลังงาน ใช้ตรวจคำตอบและทดสอบแบบจำลอง
export function theory(p) {
  if (isPend(p)) {
    if (p.start === 'g') return { value: Math.sqrt(2 * G * pendH(p.L, rad(p.th))) };
    const h = p.u0 ** 2 / (2 * G); return h > p.L ? { tooHigh: true, value: h } : { value: h }; // เกิน 90° เชือกอาจหย่อน
  }
  const E = startEnergy(p), L = loss(p), rem = E - (p.full ? 2 : 1) * L;
  if (rem <= 1e-9) return { stops: true };
  if (p.full) return { value: rem / (p.m * G) };
  if (p.end === 'k') return { value: Math.sqrt(2 * rem / p.m) };
  if (p.end === 'g') { const h = rem / (p.m * G); return h > H_LIMIT ? { tooHigh: true, value: h } : { value: h }; }
  return { value: Math.sqrt(2 * rem / p.k) };
}

export class Sim {
  constructor(p) {
    this.p = { ...p }; Object.assign(this, initial(p));
    this.t = 0; this.heat = 0; this.E0 = startEnergy(p); this.done = false; this.outcome = null; this.points = [];
    this.hasSpring = p.start === 'e' || p.end === 'e'; this.phase = 0;
    this.mark('เริ่มต้น');
  }
  energies() {
    const { p, x } = this;
    const epg = p.m * G * height(x), c = this.comp(x), eps = 0.5 * p.k * c * c;
    return { ek: 0.5 * p.m * this.v ** 2, epg, eps, heat: this.heat, total: 0.5 * p.m * this.v ** 2 + epg + eps + this.heat };
  }
  comp(x) { return this.hasSpring ? Math.max(0, x - SPRING) : 0; }
  inPatch(x) { return this.p.fric && x > PATCH && x < PATCH + this.p.d; }
  mark(name) { this.points.push({ name, v: Math.abs(this.v), ...this.energies() }); }
  acc(x, dir) {
    const s = slope(x), q = Math.sqrt(1 + s * s);
    return -G * s / q - this.p.k * this.comp(x) / this.p.m - (this.inPatch(x) ? this.p.mu * G * dir : 0);
  }
  step(dt = DT) {
    const { p } = this, x0 = this.x, v0 = this.v;
    const dir = Math.sign(v0) || Math.sign(this.acc(x0, 0));
    const dx = (x, v) => v / Math.sqrt(1 + slope(x) ** 2);
    const k1x = dx(x0, v0), k1v = this.acc(x0, dir);
    const k2x = dx(x0 + k1x * dt / 2, v0 + k1v * dt / 2), k2v = this.acc(x0 + k1x * dt / 2, dir);
    const k3x = dx(x0 + k2x * dt / 2, v0 + k2v * dt / 2), k3v = this.acc(x0 + k2x * dt / 2, dir);
    const k4x = dx(x0 + k3x * dt, v0 + k3v * dt), k4v = this.acc(x0 + k3x * dt, dir);
    let x = x0 + dt * (k1x + 2 * k2x + 2 * k3x + k4x) / 6, v = v0 + dt * (k1v + 2 * k2v + 2 * k3v + k4v) / 6;
    this.t += dt;
    if (p.fric) { // งานของแรงเสียดทาน = μmg × ระยะที่อยู่บนพื้นฝืดจริง
      const cl = u => Math.min(PATCH + p.d, Math.max(PATCH, u));
      this.heat += p.mu * p.m * G * Math.abs(cl(x) - cl(x0));
    }
    const turned = v0 !== 0 && v * v0 <= 0;
    this.x = x; this.v = v;
    if (turned && this.inPatch(x)) { this.v = 0; this.heat = this.E0; this.finish('stop'); return; }
    // แก้ค่าปัดเศษตรงขอบพื้นฝืดให้พลังงานรวมคงที่
    const { epg, eps } = this.energies(), ek = this.E0 - this.heat - epg - eps;
    if (ek > 1e-4 * this.E0) this.v = Math.sign(v) * Math.sqrt(2 * ek / p.m);
    this.events(x0, x, turned);
  }
  events(a, b, turned) {
    const p = this.p, cross = q => (a - q) * (b - q) <= 0 && a !== b;
    if (p.fric && (cross(PATCH) || cross(PATCH + p.d))) {
      const entering = cross(PATCH) === (b > a);
      this.mark((entering ? 'ก่อนเข้าพื้นฝืด' : 'ผ่านพื้นฝืดแล้ว') + (p.full && b < a ? ' (ขากลับ)' : ''));
    }
    if (p.full) {
      if (turned && b > SPRING) { this.v = 0; this.maxComp = this.comp(b); this.mark('สปริงหดสุด'); }
      else if (turned && b < 0) { this.v = 0; this.finish('end', height(b)); }
    } else if (p.end === 'k') {
      if (cross(p.start === 'g' ? GATE_R : GATE_L)) this.finish('end', Math.abs(this.v));
    } else if (turned && p.end === 'g' && b < 0) { this.v = 0; this.finish('end', height(b)); }
    else if (turned && p.end === 'e' && b > SPRING) { this.v = 0; this.finish('end', this.comp(b)); }
    if (!this.done && this.t > 60) this.finish('stop');
  }
  finish(outcome, value) {
    this.done = true; this.outcome = outcome; this.value = value;
    this.mark(outcome === 'stop' ? 'หยุดในพื้นฝืด' : this.p.full ? 'ขึ้นรางสูงสุด' : { k: 'ที่จุดวัดอัตราเร็ว', g: 'ขึ้นรางสูงสุด', e: 'สปริงหดสุด' }[this.p.end]);
  }
  advance(sec) { let n = Math.round(sec / DT); while (n-- > 0 && !this.done) this.step(); }
}

// ลูกตุ้ม: x = มุมจากแนวดิ่ง (เรเดียน), v = อัตราเร็วตามแนวโค้ง  แกว่งต่อไปเรื่อยๆ หลังบันทึกผลแล้ว
export class Pendulum {
  constructor(p) {
    this.p = { ...p }; Object.assign(this, initial(p));
    this.t = 0; this.E0 = startEnergy(p); this.done = false; this.outcome = null; this.points = [];
    this.mark(p.start === 'g' ? 'ปล่อย' : 'ผลักที่จุดต่ำสุด');
  }
  energies() {
    const { p } = this, ek = 0.5 * p.m * this.v ** 2, epg = p.m * G * pendH(p.L, this.x);
    return { ek, epg, eps: 0, heat: 0, total: ek + epg };
  }
  mark(name) { if (this.points.length < 4) this.points.push({ name, v: Math.abs(this.v), ...this.energies() }); }
  step(dt = DT) {
    const { p, x: x0, v: v0 } = this, a = x => -G * Math.sin(x);
    const k1x = v0 / p.L, k1v = a(x0), k2x = (v0 + k1v * dt / 2) / p.L, k2v = a(x0 + k1x * dt / 2);
    const k3x = (v0 + k2v * dt / 2) / p.L, k3v = a(x0 + k2x * dt / 2), k4x = (v0 + k3v * dt) / p.L, k4v = a(x0 + k3x * dt);
    this.x = x0 + dt * (k1x + 2 * k2x + 2 * k3x + k4x) / 6; this.v = v0 + dt * (k1v + 2 * k2v + 2 * k3v + k4v) / 6; this.t += dt;
    const end = (kind, value) => { if (!this.outcome && p.end === kind) { this.outcome = 'end'; this.value = value; } };
    if (x0 !== 0 && x0 * this.x <= 0) { this.mark('จุดต่ำสุด'); end('k', Math.abs(this.v)); }
    if (v0 !== 0 && v0 * this.v <= 0) { this.mark('สูงสุดอีกฝั่ง'); end('g', pendH(p.L, this.x)); }
    if (this.t > 60) this.done = true;
  }
  advance(sec) { let n = Math.round(sec / DT); while (n-- > 0 && !this.done) this.step(); }
}
export const makeSim = p => (isPend(p) ? new Pendulum(p) : new Sim(p));
