import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = ['models.js', 'iso.js', 'stations.js'].map(f => readFileSync(new URL(f, import.meta.url), 'utf8')).join('\n');
const { M, EQS, STATIONS } = new Function(src + '\nreturn {M:MODEL,EQS,STATIONS};')();
const near = (a, b, e = .05) => assert.ok(Math.abs(a - b) <= e, `${a} ≠ ${b}`);
// มวล: CO2 จาก NaHCO3 1, 2, 3 g (M = 84, 44)
near(M.co2FromSoda(1), .524, .001); near(M.co2FromSoda(2), 1.048, .001); near(M.co2FromSoda(3), 1.571, .001);
// ความร้อน: q = nΔH, ΔT = q/mc
near(M.heatDT('hcl', 1), .025 * 57100 / 418); near(M.heatDT('hcl', 3), 6.83); near(M.heatDT('mg', 1), 4.6); near(M.heatDT('soda', 2), -3.58); near(M.heatDT('cao', 3), 16.66);
// pH: ต่ำสุด จุดพอดี เกินพอ และสลับด้าน
near(M.pH('acid', .1, 0), 1, .001); assert.equal(M.pH('acid', .1, 100), 7); assert.equal(M.pH('acid', .2, 50), 7); near(M.pH('acid', .1, 99), 3.3); near(M.pH('acid', .1, 200), 14 + Math.log10(1 / 30)); near(M.pH('base', .1, 0), 13, .001); assert.equal(M.pH('base', .2, 50), 7);
for (const s of ['acid', 'base']) for (const k of [.1, .2]) for (let v = 1; v <= 200; v++) { const a = M.pH(s, k, v - 1), b = M.pH(s, k, v); assert.ok(s === 'acid' ? b > a : b < a); }
// โลหะ: ลำดับความว่องไว และปัจจัยอัตรา
const P = { sol: 'acid', metal: 'Mg', form: 'strip', conc: 1, temp: 25 }, V = o => M.metalV({ ...P, ...o }, 120);
const o = ['Mg', 'Al', 'Zn', 'Fe', 'Cu'].map(metal => V({ metal })); for (let i = 1; i < 5; i++) assert.ok(o[i - 1] > o[i]); assert.equal(o[4], 0);
for (const metal of ['Mg', 'Fe', 'Cu']) assert.equal(V({ sol: 'base', metal }), 0); assert.ok(V({ sol: 'base', metal: 'Al' }) > 10 && V({ sol: 'base', metal: 'Zn' }) > 0);
assert.ok(V({ conc: 2 }) > V({}) && V({ temp: 45 }) > V({}) && V({ form: 'powder' }) > V({}) && V({ conc: 2, temp: 50, form: 'powder' }) <= 50);
// คาร์บอเนต สนิม ฝนกรด แสง เทียน
const C = { sample: 'egg', acid: 'hcl', form: 'piece' }; assert.equal(M.carbV({ ...C, sample: 'sand' }, 120), 0); assert.ok(M.carbV(C, 120) > M.carbV({ ...C, acid: 'vin' }, 120));
const R = (w, a, s, c = 'none') => M.rust({ water: w, air: a, salt: s, coat: c }, 7); assert.ok(R(1, 1, 1) > R(1, 1, 0) && R(1, 1, 0) > 30); for (const x of [R(0, 1, 0), R(1, 0, 0), R(1, 1, 1, 'paint'), R(1, 1, 1, 'zinc')]) assert.ok(x < 5);
near(M.rainPH({ fac: 0, car: 0 }), 5.6, 1e-9); near(M.rainPH({ fac: 5, car: 10 }), 4.4, 1e-9); near(M.acidTimes(4.6), 10, 1e-9);
assert.ok(M.bubbles({ light: 1, dist: 10 }) > M.bubbles({ light: 1, dist: 50 })); assert.equal(M.bubbles({ light: 0, dist: 10 }), 0); assert.ok(M.candle(1000) > M.candle(250));
// สบู่: เกิดเฉพาะเมื่อมีเบส ร้อนขึ้นและคนแล้วเร็วขึ้น ไม่เกิน 100
const Q = o => M.soap({ liq: 'base', oil: 'coco', temp: 50, stir: true, ...o }, 60); assert.equal(Q({ liq: 'water' }), 0); assert.equal(Q({ liq: 'vin' }), 0); assert.ok(Q({ temp: 70 }) > Q({}) && Q({}) > Q({ temp: 30 }) && Q({}) > Q({ stir: false }) && Q({ temp: 70 }) <= 100); near(Q({ temp: 40 }), 100 * (1 - Math.exp(-1.2)));
// สมการทุกข้อดุลจริง เป็นเลขน้อยที่สุด และเลข 1 ล้วนไม่ดุล (ยกเว้น HCl + NaOH)
EQS.forEach((e, i) => { assert.ok(M.balanced(e, e.a), 'eq ' + i); assert.ok(M.lowest(e.a)); near(M.mass(M.count(e.L, e.a)), M.mass(M.count(e.R, e.a.slice(e.L.length))), 1e-6); assert.equal(M.balanced(e, e.a.map(() => 1)), i === 3); });
// ผลิตภัณฑ์ในสมการที่แสดงบนหน้าจอต้องดุล
const chk = s => { const [l, r] = s.split('→').map(x => x.split('+').map(t => t.trim())); const cnt = L => { const o = {}; L.forEach(t => { const m = t.match(/^(\d*)(.*)$/), n = +m[1] || 1; const f = m[2].replace(/\(([A-Za-z]+)\)(\d+)/g, (_, g, k) => g.repeat(k)); const a = M.parse(f); for (const e in a) o[e] = (o[e] || 0) + a[e] * n; }); return JSON.stringify(Object.entries(o).sort()); }; assert.equal(cnt(l), cnt(r), s); };
const all = src.match(/\b\d*[A-Z][A-Za-z0-9()]*(?: \+ \d*[A-Z][A-Za-z0-9()]*)* → \d*[A-Z][A-Za-z0-9()]*(?: \+ \d*[A-Z][A-Za-z0-9()]*)*/g); const ask = ['H2 + O2 → H2O', 'Al + O2 → Al2O3']; let n = 0; all.forEach(s => { if (!ask.includes(s)) { chk(s); n++; } });
// เนื้อหา: ตัวเลือกไม่ซ้ำ มีเฉลยเดียว ทุกตัวเลือกมีคำอธิบาย
assert.equal(STATIONS.length, 13); for (const s of STATIONS) { assert.ok(s.pre.a < s.pre.o.length); assert.equal(s.quiz.length, 3); assert.equal(new Set(s.quiz.map(q => q.a)).size, 3, s.id); for (const q of s.quiz) { assert.ok(q.a < 3 && q.o.length === 3 && q.o.every(x => x.length === 2 && x[1])); assert.equal(new Set(q.o.map(x => x[0])).size, 3); } }
console.log(`ผ่านทั้งหมด (ตรวจสมการบนหน้าจอ ${n} สมการ)`);
