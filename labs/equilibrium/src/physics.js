// สมดุลกล 7 ชุด: solve() หาแรงและโมเมนต์จากเงื่อนไขสมดุล, makeSim() แสดงสิ่งที่เกิดเมื่อเอาตัวยึดออก
export const G = 9.8, RAD = Math.PI / 180;
export const BOX1 = 1, V_PUSH = 0.25;           // ชุด 1: มวลกล่อง (kg), อัตราเร็วจากการผลัก (m/s)
export const SLOTS = 15, BEAM4 = 1.5;           // ชุด 4: ตำแหน่งแขวน -0.7 ถึง 0.7 m, คานยาว 1.5 m
export const M5 = 2, H5 = 0.4;                  // ชุด 5: มวลกล่อง, ความสูงกล่อง
export const LAD = { L: 4, m: 10, man: 50 };    // ชุด 6
export const BEAM7 = { L: 1, m: 2 };            // ชุด 7
export const slotX = i => (i - 7) / 10;
const EPS = 1e-9, sin = d => Math.sin(d * RAD), cos = d => Math.cos(d * RAD);

const SOLVE = {
  s1(p) {
    const F1 = p.m1 * G, F2 = p.m2 * G, a = (F2 - F1) / (p.m1 + p.m2 + BOX1);
    return { F1, F2, a, T1: p.m1 * (G + a), T2: p.m2 * (G - a), state: Math.abs(a) < EPS ? (p.push ? 'const' : 'rest') : a > 0 ? 'right' : 'left' };
  },
  s2(p) {
    const W = p.m * G, N = W * cos(p.th), down = W * sin(p.th), fmax = p.mu * N, rest = down <= fmax + EPS;
    return { W, N, down, fmax, f: rest ? down : fmax, thc: Math.atan(p.mu) / RAD, a: rest ? 0 : (down - fmax) / p.m, state: rest ? 'rest' : 'slide' };
  },
  s3(p) { const W = p.m * G, s = sin(p.al + p.be); return { W, T1: W * cos(p.be) / s, T2: W * cos(p.al) / s, state: 'rest' }; },
  s4(p) {
    let ccw = 0, cw = 0, M = p.mb, I = p.mb * (BEAM4 ** 2 / 12 + p.pv ** 2);
    const add = (m, d) => { if (d < -EPS) ccw += m * G * -d; else if (d > EPS) cw += m * G * d; };
    p.w.forEach((m, i) => { const d = slotX(i) - p.pv; add(m, d); M += m; I += m * d * d; });
    add(p.mb, -p.pv);
    const net = ccw - cw;
    return { ccw, cw, I, N: M * G, state: Math.abs(net) < 1e-6 ? 'rest' : net > 0 ? 'left' : 'right' };
  },
  s5(p) {
    const m = p.m || M5, W = m * G, Fs = p.mu * W, Ft = W * p.b / 2 / p.h, Fc = Math.min(Fs, Ft), both = Math.abs(Fs - Ft) < 1e-6;
    return { W, N: W, Fs, Ft, Fc, hx: p.b / 2 / p.mu, f: Math.min(p.F, Fc), off: Math.min(p.F, Fc) * p.h / W, state: p.F <= Fc + 1e-6 ? 'rest' : both ? 'both' : Fs < Ft ? 'slide' : 'tip' };
  },
  s6(p) {
    const { L, m, man } = LAD, N = (m + man) * G, cw = (m * L / 2 + man * p.x) * G * cos(p.th), R = cw / (L * sin(p.th));
    return { N, R, f: R, fmax: p.mu * N, cw, ccw: R * L * sin(p.th), muMin: R / N, state: R <= p.mu * N + 1e-6 ? 'rest' : 'slip' };
  },
  s7(p) {
    const { L, m } = BEAM7, W = p.m * G, Wb = m * G, cw = Wb * L / 2 + W * p.x, T = cw / (L * sin(p.th)), Rx = T * cos(p.th), Ry = W + Wb - T * sin(p.th);
    return { W, Wb, T, Rx, Ry, Rh: Math.hypot(Rx, Ry), cw, ccw: T * L * sin(p.th), state: 'rest' };
  },
};
// ชุด 1: ระดับหูแขวนของตุ้ม (side -1 ซ้าย, 1 ขวา) กล่องเลื่อนไปทางใด ตุ้มข้างนั้นต้องลง
export const hang1 = (side, q) => -0.42 - side * q;
export const solve = (id, p) => SOLVE[id](p);

const DT = 0.0005, REST = 1.2;
export const LIMIT = { s1: 0.35, s2: 0.95, s4: 12 * RAD, s5: 0.35, s6: 12 * RAD };
export function makeSim(id, p, { tilt = false } = {}) {
  const r = solve(id, p), st = { q: 0, v: 0, ang: id === 's6' ? p.th * RAD : 0, F: 0, th: tilt ? 0 : p.th, moving: false };
  const s = { id, t: 0, st, r, tilt, done: false, held: true, thc: null };
  const end = () => { s.done = true; };
  if (id === 's1' && p.push) st.v = V_PUSH;
  const STEP = {
    s1() { st.v += r.a * DT; st.q += st.v * DT; if (Math.abs(st.q) >= LIMIT.s1) end(); else if (r.state === 'rest' && s.t > REST) end(); },
    s2() {
      if (tilt && (s.thc == null || st.th < s.thc + 4)) st.th += 10 * DT;
      const a = solve('s2', { ...p, th: st.th }).a;
      if (a > 0) { if (tilt && s.thc == null) s.thc = st.th; st.v += a * DT; }
      st.q += st.v * DT; if (st.q >= LIMIT.s2 || (r.state === 'rest' && !tilt && s.t > REST) || (!tilt && s.t > 5)) end();
    },
    s4() {
      if (r.state === 'rest') { if (s.t > REST) end(); return; }
      st.v += (r.ccw - r.cw) * Math.cos(st.ang) / r.I * DT; st.ang += st.v * DT;
      if (Math.abs(st.ang) >= LIMIT.s4) { st.ang = Math.sign(st.ang) * LIMIT.s4; end(); }
    },
    s5() { // เพิ่มแรงผลักช้าๆ จาก 0 ถึง F ถ้าถึงขีดจำกัดก่อน กล่องเสียสมดุลที่แรงนั้น
      if (!st.moving) {
        st.F = Math.min(p.F, st.F + p.F / 1.5 * DT); if (s.t > 1.5 + REST / 2) end();
        if (r.state !== 'rest' && st.F >= r.Fc) { st.F = r.Fc; st.moving = true; if (r.state === 'tip') st.ang = 0.01; } return;
      }
      if (r.state !== 'tip') { st.v = V_PUSH; st.q += st.v * DT; if (st.q >= LIMIT.s5) end(); return; }
      const c = Math.cos(st.ang), sn = Math.sin(st.ang), x = -p.b / 2 * c + H5 / 2 * sn, y = p.b * sn + p.h * c;
      if (x > 0) st.F = 0;
      st.v += (st.F * y + r.W * x) / (r.W / G * (p.b ** 2 + H5 ** 2) / 3) * DT; st.ang += st.v * DT;
      if (st.ang >= Math.PI / 2) { st.ang = Math.PI / 2; end(); }
    },
    s6() { // ตอนลื่น ใช้แรงแนวฉากคงที่เป็นค่าประมาณ
      if (r.state === 'rest') { if (s.t > REST) end(); return; }
      const { L, m, man } = LAD, c = Math.cos(st.ang), sn = Math.sin(st.ang);
      const Q = -(m * L / 2 + man * p.x) * G * c + r.fmax * L * sn, I = m * L * L / 3 + man * ((L - p.x) ** 2 * sn * sn + p.x ** 2 * c * c);
      st.v += Q / I * DT; st.ang += st.v * DT; if (st.ang <= LIMIT.s6) { st.ang = LIMIT.s6; end(); }
    },
    s3() { if (s.t > REST) end(); }, s7() { if (s.t > REST) end(); },
  };
  s.advance = dt => { s.held = false; for (let n = Math.round(dt / DT); n > 0 && !s.done; n--) { s.t += DT; STEP[id](); } };
  return s;
}
