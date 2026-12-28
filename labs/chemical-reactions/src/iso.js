// ชุดวาดภาพ 2.5D แบบไอโซเมตริก: แกน x ลงขวา, แกน y ลงซ้าย, แกน z ขึ้นบน
const K = .866, RX = 1.2247, RY = .7071;
let c, U = 1, T = 0; // ctx, สเกลจอ, เวลาแอนิเมชัน
const P = (x, y, z = 0) => [(x - y) * K, (x + y) * .5 - z];
const rnd = i => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const rgba = (h, a) => `rgba(${hex(h)},${a})`;
const mix = (a, b, t) => { t = clamp(t); const p = hex(a), q = hex(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const shade = (h, f) => f < 0 ? mix(h, '#04090b', -f) : mix(h, '#ffffff', f);
const ramp = (stops, v) => { for (let i = 1; i < stops.length; i++) if (v <= stops[i][0]) { const [a, x] = stops[i - 1], [b, y] = stops[i]; return mix(x, y, (v - a) / (b - a)); } return stops[stops.length - 1][1]; };
function poly(pts, fill, stroke) { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1; c.stroke(); } }
function box(x, y, z, w, d, h, col, edge = .22) {
  const A = P(x, y, z + h), B = P(x + w, y, z + h), C = P(x + w, y + d, z + h), D = P(x, y + d, z + h), C0 = P(x + w, y + d, z), D0 = P(x, y + d, z), B0 = P(x + w, y, z);
  poly([D, C, C0, D0], shade(col, -.28)); poly([C, B, B0, C0], shade(col, -.52)); poly([A, B, C, D], col);
  c.strokeStyle = rgba('#ffffff', edge); c.lineWidth = 1; c.beginPath(); c.moveTo(...D); c.lineTo(...C); c.lineTo(...B); c.moveTo(...C); c.lineTo(...C0); c.stroke();
}
// เขียนข้อความบนหน้ากล่อง: ด้านซ้าย (ขนานแกน x) หรือขวา (ขนานแกน y)
function faceText(x, y, z, txt, size, col, side = 'l', align = 'center') {
  const [a, b] = P(x, y, z); c.save(); c.transform(K, side === 'l' ? .5 : -.5, 0, 1, a, b);
  c.font = `700 ${size}px Sarabun,sans-serif`; c.fillStyle = col; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(txt, 0, 0); c.restore();
}
function disc(x, y, z, r, fill, stroke, lw = 1) { const [a, b] = P(x, y, z); c.beginPath(); c.ellipse(a, b, r * RX, r * RY, 0, 0, 7); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); } }
function softOval(a, b, rx, ry, al) { const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(2,8,10,${al})`); g.addColorStop(.6, `rgba(2,8,10,${al * .8})`); g.addColorStop(1, 'rgba(2,8,10,0)'); c.save(); c.translate(a, b); c.scale(rx, ry); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill(); c.restore(); }
const shadow = (x, y, r, a = .5) => { const [p, q] = P(x + r * .2, y - r * .05, 0); softOval(p, q, r * RX * 1.3, r * RY * 1.3, a); };
function glow(x, y, z, r, col, a) { const [p, q] = P(x, y, z), g = c.createRadialGradient(p, q, 0, p, q, r); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0)); c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(p - r, q - r, 2 * r, 2 * r); c.restore(); }
function ball(sx, sy, r, col) { const g = c.createRadialGradient(sx - r * .35, sy - r * .4, r * .1, sx, sy, r); g.addColorStop(0, shade(col, .55)); g.addColorStop(.5, col); g.addColorStop(1, shade(col, -.5)); c.fillStyle = g; c.beginPath(); c.arc(sx, sy, r, 0, 7); c.fill(); }
// รูปทรงหมุนรอบแกน: pr = [[รัศมี, สูง], ...] จากล่างขึ้นบน
function lathe(x, y, z, pr) {
  const [a, b] = P(x, y, z), n = pr.length - 1; c.beginPath(); c.moveTo(a - pr[n][0] * RX, b - pr[n][1]);
  for (let i = n - 1; i >= 0; i--) c.lineTo(a - pr[i][0] * RX, b - pr[i][1]);
  c.ellipse(a, b - pr[0][1], pr[0][0] * RX, pr[0][0] * RY, 0, Math.PI, 0, true);
  for (let i = 1; i <= n; i++) c.lineTo(a + pr[i][0] * RX, b - pr[i][1]);
  c.ellipse(a, b - pr[n][1], pr[n][0] * RX, pr[n][0] * RY, 0, 0, Math.PI, true); c.closePath();
}
const rAt = (pr, z) => { for (let i = 1; i < pr.length; i++) if (z <= pr[i][1]) { const [a, p] = pr[i - 1], [b, q] = pr[i]; return a + (b - a) * clamp((z - p) / (q - p || 1)); } return pr[pr.length - 1][0]; };
const cut = (pr, z) => [...pr.filter(p => p[1] < z), [rAt(pr, z), z]];
const maxR = pr => Math.max(...pr.map(p => p[0]));
function hgrad(x, y, r, stops) { const [a] = P(x, y), g = c.createLinearGradient(a - r * RX, 0, a + r * RX, 0); stops.forEach(s => g.addColorStop(s[0], s[1])); return g; }
function solid(x, y, z, pr, col, top) {
  lathe(x, y, z, pr); c.fillStyle = hgrad(x, y, maxR(pr), [[0, shade(col, -.35)], [.3, shade(col, .18)], [.55, col], [1, shade(col, -.55)]]); c.fill();
  const [r, h] = pr[pr.length - 1]; disc(x, y, z + h, r, top || shade(col, .15), rgba('#ffffff', .25));
}
const cyl = (x, y, z, r, h, col, top) => solid(x, y, z, [[r, 0], [r, h]], col, top);
const BEAKER = (r, h) => [[r, 0], [r, h]];
const FLASK = [[39, 0], [38, 6], [12, 70], [11, 96], [13, 99]];
const TUBE = (r, h) => [...[0, .25, .5, .75, 1, 1.25].map(a => [r * Math.sin(a), r * (1 - Math.cos(a))]), [r, r], [r, h]];
// ภาชนะแก้ว: lv ระดับของเหลว col สี al ความทึบ inner วาดสิ่งที่อยู่ข้างใน
function glass(x, y, z, pr, { lv = 0, col = '#9fd8e6', al = .42, inner, tint } = {}) {
  const R = maxR(pr), [r, h] = pr[pr.length - 1]; if (z < 2) shadow(x, y, R);
  lathe(x, y, z, pr); c.fillStyle = tint || 'rgba(170,220,228,.07)'; c.fill();
  disc(x, y, z + h, r, null, 'rgba(215,240,244,.45)', 1.2);
  c.save(); lathe(x, y, z, pr); c.clip();
  if (lv > 0) {
    const q = cut(pr, lv); lathe(x, y, z, q);
    c.fillStyle = hgrad(x, y, R, [[0, rgba(shade(col, -.3), al + .12)], [.35, rgba(shade(col, .1), al)], [1, rgba(shade(col, -.35), al + .2)]]); c.fill();
    disc(x, y, z + lv, rAt(pr, lv), rgba(shade(col, .35), Math.min(.85, al + .16)), rgba(shade(col, .6), .6));
  }
  if (inner) inner(); c.restore();
  lathe(x, y, z, pr); c.strokeStyle = 'rgba(215,240,244,.62)'; c.lineWidth = 1.5; c.stroke();
  const [a, b] = P(x, y, z); c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath();
  pr.forEach((p, i) => { if (i && p[1] < h - 4) c.lineTo(a - p[0] * RX * .76, b - p[1] - 3); }); c.lineTo(a - r * RX * .76, b - h + 9); c.stroke();
}
// ฟองลอยขึ้นในของเหลว n ฟอง (ใช้เวลาเป็นตัวกำหนดตำแหน่ง จึงไม่ต้องเก็บสถานะ)
function bubbles(x, y, z, pr, lv, n, { seed = 0, z0 = 6, src = .8, size = 1, col = '#e9fbff' } = {}) {
  const [a, b] = P(x, y, z); c.lineWidth = 1;
  for (let i = 0; i < n; i++) {
    const s = seed + i * 3.7, ph = (T * (.35 + .5 * rnd(s)) + rnd(s + 1)) % 1, zz = z0 + (lv - z0) * ph, R = rAt(pr, zz) * .85 * (src + (1 - src) * ph), an = rnd(s + 2) * 6.28, q = Math.sqrt(rnd(s + 3));
    const X = a + Math.cos(an) * q * R * RX, Y = b - zz + Math.sin(an) * q * R * RY * .5, r = (1.1 + 2 * rnd(s + 4)) * size * (.6 + .5 * ph);
    c.beginPath(); c.arc(X, Y, r, 0, 7); c.fillStyle = rgba(col, .22); c.fill(); c.strokeStyle = rgba(col, .8); c.stroke();
  }
}
// กลุ่มแก๊สหรือควันลอยขึ้น
function plume(x, y, z, h, n, { col = '#cfe6ea', r0 = 3, r1 = 14, a = .3, sp = .3, dx = 0, seed = 50 } = {}) {
  const [p, q] = P(x, y, z);
  for (let i = 0; i < n; i++) { const ph = (T * sp * (.7 + .6 * rnd(seed + i)) + rnd(seed + i * 2.3)) % 1; c.beginPath(); c.arc(p + dx * ph * h + Math.sin(ph * 5 + i) * 5 * ph, q - ph * h, r0 + (r1 - r0) * ph, 0, 7); c.fillStyle = rgba(col, a * (1 - ph) * Math.min(1, ph * 6)); c.fill(); }
}
function flame(x, y, z, h, w, yel) { // yel 0 = น้ำเงินนิ่ง, 1 = เหลืองส่าย
  const [a, b] = P(x, y, z), wob = Math.sin(T * 9) * 3 * yel + Math.sin(T * 5.3) * 2 * yel, H = h * (1 + .07 * Math.sin(T * 11) * yel);
  const f = (k, W, c0, c1) => { const g = c.createLinearGradient(0, b, 0, b - H * k); g.addColorStop(0, c0); g.addColorStop(1, c1); c.fillStyle = g; c.beginPath(); c.moveTo(a - W * .4, b); c.bezierCurveTo(a - W, b - H * k * .35, a - W * .5 + wob, b - H * k * .7, a + wob * 1.6, b - H * k); c.bezierCurveTo(a + W * .5 + wob, b - H * k * .7, a + W, b - H * k * .35, a + W * .4, b); c.closePath(); c.fill(); };
  glow(x, y, z + h * .5, h * 1.5, yel > .5 ? '#ff9c3a' : '#3f8dff', .16 + .2 * yel);
  f(1, w, rgba(mix('#2f6bff', '#ff8a2a', yel), .75), rgba(mix('#6fb2ff', '#ffe27a', yel), .85)); f(.52, w * .55, rgba(mix('#8fe0ff', '#fff0b0', yel), .95), rgba(mix('#d8f6ff', '#fff7d8', yel), .9));
}
function hose(pts, w = 6, col = '#8fa9ad') { const s = pts.map(p => P(...p)); const go = () => { c.beginPath(); c.moveTo(...s[0]); for (let i = 1; i < s.length; i++) c.lineTo(...s[i]); c.stroke(); }; c.lineJoin = c.lineCap = 'round'; c.lineWidth = w; c.strokeStyle = shade(col, -.45); go(); c.lineWidth = w * .45; c.strokeStyle = shade(col, .3); go(); }
function thermo(x, y, z, h, temp, lo, hi) {
  cyl(x, y, z, 4, h, '#dcebee', '#ffffff'); const [a, b] = P(x, y, z), f = clamp((temp - lo) / (hi - lo)); c.lineCap = 'round'; c.strokeStyle = '#ff4d5e'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(a, b - 6); c.lineTo(a, b - 10 - f * (h - 18)); c.stroke(); ball(a, b - 4, 5.5, '#ff4d5e');
}
let labels = [];
const label = (x, y, z, txt, dx = 0, dy = -26) => labels.push([P(x, y, z), txt, dx, dy]);
function drawLabels(W, H) { // ขนาดตัวอักษรคงที่บนจอ ไม่เล็กตามสเกล
  const f = Math.max(13, Math.min(17, 13 * U)) / U; c.font = `600 ${f}px Sarabun,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const [p, t, dx, dy] of labels) {
    const w = c.measureText(t).width + f * .9, h = f * 1.65, X = clamp(p[0] + dx, W[0] + w / 2 + 3, W[1] - w / 2 - 3), Y = clamp(p[1] + dy, H[0] + h, H[1] - h);
    c.strokeStyle = 'rgba(215,240,244,.5)'; c.lineWidth = 1 / U; c.beginPath(); c.moveTo(...p); c.lineTo(X, Y); c.stroke(); c.fillStyle = '#d7f0f4'; c.beginPath(); c.arc(p[0], p[1], 2 / U + .6, 0, 7); c.fill();
    c.fillStyle = 'rgba(9,20,23,.88)'; c.beginPath(); c.roundRect(X - w / 2, Y - h / 2, w, h, h * .3); c.fill(); c.fillStyle = '#e9f5f6'; c.fillText(t, X, Y + f * .04);
  } labels = [];
}
function bench(col = '#24494d') {
  const g = c.createRadialGradient(0, 40, 20, 0, 40, 330); g.addColorStop(0, 'rgba(79,216,192,.13)'); g.addColorStop(1, 'rgba(79,216,192,0)'); c.fillStyle = g; c.fillRect(-400, -330, 800, 700);
  { const [p, q] = P(0, 0, -44); softOval(p, q, 290, 170, .6); }
  box(-160, -110, -20, 320, 220, 20, col, .3); box(-152, -102, 0, 304, 204, .01, shade(col, .05), .06);
  c.strokeStyle = 'rgba(255,255,255,.045)'; c.lineWidth = 1; c.beginPath(); for (let i = -120; i <= 120; i += 40) { c.moveTo(...P(i, -102)); c.lineTo(...P(i, 102)); } for (let i = -80; i <= 80; i += 40) { c.moveTo(...P(-152, i)); c.lineTo(...P(152, i)); } c.stroke();
}
