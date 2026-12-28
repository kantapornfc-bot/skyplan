import { solve, hang1, makeSim, G, RAD, slotX, LAD, BEAM7, LIMIT, BOX1, M5 } from './physics.js';
import { SETS, ORDER, makeProblem, QUIZ } from './content.js';
let n = 0, bad = 0;
const eq = (name, a, b, tol = 0.005) => { n++; if (!(Math.abs(a - b) <= tol)) { bad++; console.log('คลาด', name, a, b); } };
const is = (name, a, b) => { n++; if (a !== b) { bad++; console.log('ไม่ตรง', name, a, b); } };
const w = o => { const a = Array(15).fill(0); for (const k in o) a[Math.round(k * 10) + 7] = o[k]; return a; };
// ค่าตรวจจากแบบที่ตกลงไว้
let r = solve('s2', { m: 2, th: 20, mu: .4 }); eq('2f', r.f, 6.70); eq('2N', r.N, 18.42); eq('2θ', r.thc, 21.8, .05);
r = solve('s3', { m: 2, al: 30, be: 60 }); eq('3T1', r.T1, 9.80); eq('3T2', r.T2, 16.97);
r = solve('s4', { w: w({ '-0.3': 2, '0.6': 1 }), pv: 0, mb: 1 }); eq('4ทวน', r.ccw, 5.88); eq('4ตาม', r.cw, 5.88); is('4', r.state, 'rest');
r = solve('s5', { F: 20, h: .1, b: .2, mu: .4 }); eq('5Fs', r.Fs, 7.84); eq('5hx', r.hx, .25, 1e-9); is('5ต่ำ', r.state, 'slide');
r = solve('s5', { F: 20, h: .3, b: .2, mu: .4 }); eq('5Ft', r.Ft, 6.53); is('5สูง', r.state, 'tip'); is('5จุดเปลี่ยน', solve('s5', { F: 20, h: .25, b: .2, mu: .4 }).state, 'both');
r = solve('s6', { th: 60, x: 2, mu: .3 }); eq('6R', r.R, 169.7, .05); eq('6N', r.N, 588); eq('6µ', r.muMin, .289, .0005);
r = solve('s7', { m: 3, x: 1, th: 30 }); eq('7T', r.T, 78.4); eq('7Rx', r.Rx, 67.9, .05); eq('7Ry', r.Ry, 9.8);
// ผลรวมแรงและโมเมนต์เป็นศูนย์ ตลอดช่วงแถบเลื่อน (โมเมนต์คิดรอบจุดอื่นที่ไม่ใช่จุดที่ใช้แก้สมการ)
const range = (id, v) => { const { min, max, st } = SETS[id].vars[v]; return Array.from({ length: Math.round((max - min) / st) + 1 }, (_, i) => min + i * st); };
const S = d => Math.sin(d * RAD), C = d => Math.cos(d * RAD);
const run = (id, p, o) => { const s = makeSim(id, p, o); let k = 0; while (!s.done && k++ < 4000) s.advance(.01); is('จบ ' + id, s.done, true); return s; };
for (const m of range('s3', 'm')) for (const al of range('s3', 'al')) for (const be of range('s3', 'be')) {
  const r = solve('s3', { m, al, be }); eq('3ΣFx', r.T1 * C(al), r.T2 * C(be), 1e-9); eq('3ΣFy', r.T1 * S(al) + r.T2 * S(be), m * G, 1e-9); eq('3ลามี', r.T1 / S(90 + be), r.W / S(180 - al - be), 1e-9);
}
for (const m of range('s7', 'm')) for (const x of range('s7', 'x')) for (const th of range('s7', 'th')) {
  const r = solve('s7', { m, x, th }), L = BEAM7.L; eq('7ΣMปลาย', r.Ry * L, r.Wb * L / 2 + r.W * (L - x), 1e-9); eq('7ΣFx', r.Rx, r.T * C(th), 1e-9); is('7Ry>0', r.Ry > 0, true);
}
for (const th of range('s6', 'th')) for (const x of range('s6', 'x')) for (const mu of range('s6', 'mu')) {
  const p = { th, x, mu }, r = solve('s6', p), L = LAD.L; // รอบปลายบน
  eq('6ΣMปลายบน', r.N * L * C(th), r.f * L * S(th) + (LAD.m * L / 2 + LAD.man * (L - x)) * G * C(th), 1e-6);
  const s = run('s6', p); is('6ภาพ', s.st.ang < th * RAD - .01, r.state === 'slip');
}
for (const m of range('s2', 'm')) for (const mu of range('s2', 'mu')) {
  eq('2ยกพื้น', run('s2', { m, mu, th: 20 }, { tilt: true }).thc, Math.atan(mu) / RAD, .01);
  for (const th of range('s2', 'th')) { const p = { m, mu, th }, r = solve('s2', p); is('2เกณฑ์', r.state, S(th) / C(th) > mu ? 'slide' : 'rest'); const s = run('s2', p); is('2ภาพ', s.st.q > 0, r.state === 'slide'); if (s.st.q >= LIMIT.s2) eq('2เวลา', s.t, Math.sqrt(2 * LIMIT.s2 / r.a), .002); }
}
for (const m1 of range('s1', 'm1')) for (const m2 of range('s1', 'm2')) for (const push of [false, true]) {
  const p = { m1, m2, push }, r = solve('s1', p), s = run('s1', p); eq('1ΣF', r.T2 - r.T1, BOX1 * r.a, 1e-9);
  const top = 0.1, rope = d => Math.abs(d * 1.02 - s.st.q) + (top - hang1(d, s.st.q)); // เชือกไม่ยืด: ความยาวรวมคงที่
  for (const d of [-1, 1]) eq('1เชือกยาวคงที่', rope(d), 1.02 + top - hang1(d, 0), 1e-9);
  if (m1 !== m2) is('1ข้างหนักลง', hang1(m1 > m2 ? -1 : 1, s.st.q) < hang1(1, 0), true);
  is('1ผล', Math.sign(+s.st.q.toFixed(6)), { rest: 0, const: 1, left: -1, right: 1 }[r.state]); if (r.state === 'const') eq('1v คงตัว', s.st.v, .25, 1e-12);
}
for (const h of range('s5', 'h')) for (const b of range('s5', 'b')) for (const mu of range('s5', 'mu')) for (const F of [0, 3, 9.7, 20]) {
  const p = { F, h, b, mu }, r = solve('s5', p), s = run('s5', p); is('5N ในฐาน', r.off <= b / 2 + 1e-9, true);
  if (r.state !== 'rest') is('5แรงถึง', F > r.Fc, true); is('5ล้ม', s.st.ang > 1, r.state === 'tip'); is('5ไถล', s.st.q > .3, r.state === 'slide' || r.state === 'both'); if (r.state === 'rest') eq('5F', s.st.F, F, .02);
}
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
for (let i = 0; i < 2000; i++) {
  const p = { w: Array.from({ length: 15 }, () => rnd() < .2 ? 1 + Math.floor(rnd() * 4) : 0), pv: Math.round(rnd() * 8 - 4) / 10, mb: Math.floor(rnd() * 5) / 2 };
  const r = solve('s4', p), net = p.w.reduce((a, m, k) => a + m * G * (p.pv - slotX(k)), 0) + p.mb * G * p.pv; eq('4ΣM', r.ccw - r.cw, net, 1e-9);
  const s = run('s4', p); is('4ภาพ', Math.sign(s.st.ang), { rest: 0, left: 1, right: -1 }[r.state]);
}
// โจทย์คำนวณ: คำตอบใช้ได้จริง ทุกแบบโจทย์
const kinds = {};
for (const id of ORDER) for (let i = 0; i < 400; i++) {
  const q = makeProblem(id, rnd); (kinds[id] = kinds[id] || new Set()).add(q.ask); n++;
  if (!(q.ans > .04 && isFinite(q.ans)) || /NaN|undefined/.test(JSON.stringify(q)) || !q.steps.at(-1).includes(q.ans.toFixed(2))) { bad++; console.log('โจทย์', q); }
  for (const v in SETS[id].vars) { const { min, max } = SETS[id].vars[v]; if (q.p[v] != null) is('ช่วง ' + id + v, q.p[v] >= min - 1e-9 && q.p[v] <= max + 1e-9, true); }
  if (id === 's4') { const p = { ...q.p, w: [...q.p.w] }; p.w[Math.round((p.pv + q.ans) * 10) + 7] += q.m2; is('4โจทย์', solve('s4', p).state, 'rest'); }
}
for (const q of [...QUIZ, ...ORDER.map(id => SETS[id].predict)]) is('ตัวเลือก', q.o.length === 3 && q.a < 3 && new Set(q.o).size === 3, true);
console.log({ n, bad, kinds: Object.values(kinds).map(s => s.size) });
process.exit(bad ? 1 : 0);
