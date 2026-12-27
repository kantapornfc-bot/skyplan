import { makeSim, theory } from './physics.js';
const pairs = [['g','k'],['g','e'],['k','g'],['k','e'],['e','k'],['e','g']];
let n = 0, bad = 0, worst = 0, worstE = 0; const kinds = {};
const run = p => {
  const s = makeSim(p), t = theory(p); if (t.tooHigh) { kinds.tooHigh = (kinds.tooHigh || 0) + 1; return; }
  while (!s.done && !(p.app && s.t > 5)) { s.step(); const e = Math.abs(s.energies().total - s.E0) / s.E0; worstE = Math.max(worstE, e); }
  n++; kinds[s.outcome] = (kinds[s.outcome] || 0) + 1;
  if (t.stops ? s.outcome !== 'stop' : s.outcome !== 'end') { bad++; console.log('ผลไม่ตรง', p, t, s.outcome); return; }
  if (!t.stops) { const err = Math.abs(s.value - t.value); worst = Math.max(worst, err); if (err > 0.002 + 0.002 * t.value) { bad++; console.log('คลาด', p, t.value, s.value); } }
};
for (const fric of [false, true]) for (const [start, end] of pairs) for (const m of [.2, .5, 1]) for (const k of [100, 200, 400]) for (const q of [0, .5, 1]) for (const mu of fric ? [.05, .4] : [0]) for (const d of fric ? [.2, .8] : [0])
  run({ start, end, fric, m, k, mu, d, h: .2 + q, v0: 1 + 4 * q, x0: .05 + .15 * q });
for (const m of [.2, .5, 1]) for (const h of [.2, .7, 1.2]) for (const mu of [.05, .25, .4]) for (const d of [.2, .4, .8]) run({ start: 'g', end: 'e', full: true, fric: true, m, h, mu, d, k: 200 });
for (const m of [.2, .5, 1]) for (const L of [.4, .8, 1.2]) { for (const th of [10, 45, 80]) run({ app: 'pend', start: 'g', end: 'k', m, L, th }); for (const u0 of [.5, 2, 3]) run({ app: 'pend', start: 'k', end: 'g', m, L, u0 }); }
console.log({ n, bad, kinds, worst, worstE });
process.exit(bad ? 1 : 0);
