// แบบจำลองตัวเลขของทุกสถานี (ฟังก์ชันล้วน ไม่ยุ่งกับหน้าจอ) ทดสอบด้วย models.test.mjs
const MODEL = {
  T0: 28,
  // มวล (g): CO2 ที่เกิดจากโซเดียมไฮโดรเจนคาร์บอเนต 1 g = 44/84 g
  co2FromSoda: g => g * 44 / 84,
  massBefore: (sys, g) => (sys === 'ppt' ? 168 : 170) + g,
  // ความร้อน: ΔT = พลังงาน / (มวลสารละลาย × 4.18) ไม่คิดความร้อนที่สูญเสียให้ภาชนะ
  heatDT(kind, lv) {
    const w = 4.18;
    if (kind === 'soda') return -(lv / 84) * 31400 / (50 * w);          // ผงฟู lv กรัม
    if (kind === 'cao') return (lv / 56) * 65000 / (50 * w);            // ปูนขาว lv กรัม
    if (kind === 'mg') return (lv * .05 / 24.3) * 467000 / (50 * w);     // Mg 0.05 g ต่อระดับ
    return ({ 1: .5, 2: .75, 3: 1 }[lv] * .05) * 57100 / (100 * w);      // กรด + เบส อย่างละ 50 mL
  },
  heatT(kind, lv, t) { return this.T0 + this.heatDT(kind, lv) * (1 - Math.exp(-t / 9)); },
  // แก๊สไฮโดรเจน (mL) เตรียมโลหะให้เกิดแก๊สได้สูงสุดเท่ากัน
  VMAX: 50,
  metalK(p) {
    const base = p.sol === 'acid' ? { Mg: .02, Al: .007, Zn: .004, Fe: .0011, Cu: 0 } : { Mg: 0, Al: .006, Zn: .0003, Fe: 0, Cu: 0 };
    return base[p.metal] * p.conc * 2 ** ((p.temp - 25) / 10) * (p.form === 'powder' ? 3 : 1);
  },
  metalV(p, t) {
    const lag = p.metal === 'Al' ? 12 : 0; // ฟิล์มออกไซด์บนผิวอะลูมิเนียมทำให้เริ่มช้า
    return this.VMAX * (1 - Math.exp(-this.metalK(p) * Math.max(0, t - lag)));
  },
  carbK(p) {
    return { egg: .012, chalk: .016, lime: .008, shell: .009, sand: 0 }[p.sample] * (p.acid === 'hcl' ? 1 : .25) * (p.form === 'powder' ? 3 : 1);
  },
  carbV(p, t) { return 60 * (1 - Math.exp(-this.carbK(p) * t)); },
  // กรดแก่กับเบสแก่ ในบีกเกอร์ 10.0 cm³ 0.10 M, v10 = ปริมาตรที่หยดเป็นหน่วย 0.1 cm³
  pH(start, conc, v10) {
    const n = 100 - Math.round(conc * 10) * v10, V = 10 + v10 / 10; // n: 0.01 mmol ที่เหลือ
    if (n === 0) return 7;
    const m = Math.abs(n) * .01 / V, p = -Math.log10(m);
    return (n > 0) === (start === 'acid') ? p : 14 - p;
  },
  veq10: conc => 100 / Math.round(conc * 10),
  // สบู่: ร้อยละของไขมันที่ทำปฏิกิริยากับเบสใน t นาที และความสูงฟอง (cm) น้ำมันมะพร้าวให้ฟองมากกว่า
  soap(p, t) { return p.liq !== 'base' ? 0 : 100 * (1 - Math.exp(-(p.oil === 'coco' ? .02 : .016) * 2 ** ((p.temp - 40) / 10) * (p.stir ? 1 : .2) * t)); },
  foam: (p, pct) => .2 * (p.liq === 'base' ? 1 : .5) + pct / 100 * (p.oil === 'coco' ? 4.8 : 2.8),
  soot: air => Math.max(0, 1 - air / 70),            // 0 = ไม่มีเขม่า
  candle: ml => 2 + ml * .036,                        // วินาที
  rust(p, day) {
    let k = .085;
    if (!p.water || !p.air || p.coat !== 'none') k = .003; else if (p.salt) k = .26;
    return 100 * (1 - Math.exp(-k * day));
  },
  rainPH: p => 5.6 - 1.2 * (p.fac / 5 * .65 + p.car / 10 * .35) * (p.fix ? .25 : 1),
  acidTimes: ph => 10 ** (5.6 - ph),
  bubbles(p) {
    if (!p.light) return 0;
    const L = (10 / p.dist) ** 2;
    return 60 * L / (L + .25) * (p.co2 ? 1.4 : 1);
  },
  parse(f) { const o = {}; f.replace(/([A-Z][a-z]?)(\d*)/g, (_, e, n) => { o[e] = (o[e] || 0) + (+n || 1); }); return o; },
  count(list, co) { const o = {}; list.forEach((f, i) => { const a = this.parse(f); for (const e in a) o[e] = (o[e] || 0) + a[e] * co[i]; }); return o; },
  AW: { H: 1, C: 12, N: 14, O: 16, Na: 23, Mg: 24.3, Al: 27, Cl: 35.5, Ca: 40, Fe: 56 },
  mass(cnt) { let m = 0; for (const e in cnt) m += this.AW[e] * cnt[e]; return m; },
  balanced(eq, co) {
    const l = this.count(eq.L, co), r = this.count(eq.R, co.slice(eq.L.length));
    return Object.keys({ ...l, ...r }).every(e => l[e] === r[e]);
  },
  lowest(co) { const g = (a, b) => b ? g(b, a % b) : a; return co.reduce(g) === 1; },
};
const EQS = [
  { L: ['H2', 'O2'], R: ['H2O'], a: [2, 1, 2], w: 'ไฮโดรเจน + ออกซิเจน → น้ำ' },
  { L: ['Mg', 'O2'], R: ['MgO'], a: [2, 1, 2], w: 'แมกนีเซียม + ออกซิเจน → แมกนีเซียมออกไซด์' },
  { L: ['Mg', 'HCl'], R: ['MgCl2', 'H2'], a: [1, 2, 1, 1], w: 'แมกนีเซียม + กรดไฮโดรคลอริก → แมกนีเซียมคลอไรด์ + ไฮโดรเจน' },
  { L: ['HCl', 'NaOH'], R: ['NaCl', 'H2O'], a: [1, 1, 1, 1], w: 'กรดไฮโดรคลอริก + โซเดียมไฮดรอกไซด์ → โซเดียมคลอไรด์ + น้ำ' },
  { L: ['CaCO3', 'HCl'], R: ['CaCl2', 'H2O', 'CO2'], a: [1, 2, 1, 1, 1], w: 'แคลเซียมคาร์บอเนต + กรดไฮโดรคลอริก → แคลเซียมคลอไรด์ + น้ำ + คาร์บอนไดออกไซด์' },
  { L: ['CH4', 'O2'], R: ['CO2', 'H2O'], a: [1, 2, 1, 2], w: 'มีเทน + ออกซิเจน → คาร์บอนไดออกไซด์ + น้ำ' },
  { L: ['N2', 'H2'], R: ['NH3'], a: [1, 3, 2], w: 'ไนโตรเจน + ไฮโดรเจน → แอมโมเนีย' },
  { L: ['Fe', 'O2'], R: ['Fe2O3'], a: [4, 3, 2], w: 'เหล็ก + ออกซิเจน → เหล็ก(III)ออกไซด์' },
  { L: ['Al', 'HCl'], R: ['AlCl3', 'H2'], a: [2, 6, 2, 3], w: 'อะลูมิเนียม + กรดไฮโดรคลอริก → อะลูมิเนียมคลอไรด์ + ไฮโดรเจน' },
  { L: ['C3H8', 'O2'], R: ['CO2', 'H2O'], a: [1, 5, 3, 4], w: 'โพรเพน + ออกซิเจน → คาร์บอนไดออกไซด์ + น้ำ' },
];
