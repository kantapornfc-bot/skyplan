import { solve, makeSim, slotX, RAD, M5 } from './physics.js';
import { createScene, COL } from './scene.js';
import { SETS, GROUPS, ORDER, QUIZ, makeProblem, f2, fmtV, load4, place4 } from './content.js';

const $ = s => document.querySelector(s), MAXKG = 4, MAXALL = 12;
const P = {}; for (const id of ORDER) P[id] = { ...SETS[id].init, ...(id === 's4' ? { w: [...SETS.s4.init.w] } : {}) };
const S = { id: 's1', tab: 0, teacher: __TEACHER__, speed: 1, playing: false, sim: null, pred: {}, runs: [], prob: {}, quiz: {}, msg: '', cam: 'front', sel: 13, tap: 1, show: { arrows: true, comp: false, tri: true, moment: true } };
let view3d = null;
const TABS = ['เลือก', 'ทำนาย', 'ทดลอง', 'คำนวณ', 'สรุป'], set = () => SETS[S.id], p = () => P[S.id];
$('#tabs').innerHTML = TABS.map((t, i) => `<button role="tab" data-t="${i}">${i + 1} ${t}</button>`).join('');
const canRun = () => (__TEACHER__ && S.teacher) || S.pred[S.id] != null;
const snap = q => ({ ...q, ...(q.w ? { w: [...q.w] } : {}) });

// ---------- โต๊ะทดลอง ----------
const HELD = { s5: 'ยังไม่ผลัก กด “ผลัก” เพื่อเพิ่มแรงช้าๆ' };
function resetSim(msg = '', tilt = false) { S.sim = makeSim(S.id, p(), { tilt }); S.playing = false; S.msg = msg; draw(); hud(); }
// ก่อนทำนาย ซ่อนลูกศรและตัวเลขแรง เพื่อไม่ให้เฉลยก่อน
const live = () => S.tab >= 2 && canRun();
function draw() {
  if (view3d) view3d.draw(S.id, p(), S.sim, { arrows: live() && S.show.arrows, comp: live() && S.show.comp, moment: live() && S.show.moment, sel: S.id === 's4' && S.tab === 2 ? S.sel : null });
  drawBars();
}
const row = (n, v, c, u = 'N') => ({ n, v, c, u });
const ROWS = {
  s1: r => { const m = !S.sim.held && r.a; return [[row('แรงดึงซ้าย F₁', m ? r.T1 : r.F1, 'b'), row('แรงดึงขวา F₂', m ? r.T2 : r.F2, 'r')]]; },
  s2: () => { const r = solve('s2', { ...p(), th: S.sim.st.th }); return [[row('ดึงลงตามพื้น mg sin θ', r.down, 'r'), row('แรงเสียดทาน f', r.f, 'g'), row('แรงเสียดทานมากสุด µN', r.fmax, 'k'), row('แรงแนวฉาก N', r.N, 'b')]]; },
  s3: r => [[row('T₁', r.T1, 'b'), row('T₂', r.T2, 'g'), row('W', r.W, 'r')]],
  s4: r => [[row('โมเมนต์ทวนเข็ม', r.ccw, 'b', 'N·m'), row('โมเมนต์ตามเข็ม', r.cw, 'r', 'N·m')]],
  s5: r => { const F = S.sim.held ? p().F : S.sim.st.moving ? r.Fc : S.sim.st.F; return [[row('แรงผลัก F', F, 'b'), row('เริ่มไถลที่ µmg', r.Fs, 'k'), row('เริ่มล้มที่ mg(b/2)/h', r.Ft, 'k')], [row('N เลื่อนจากกลางกล่อง', Math.min(Math.min(F, r.Fc) * p().h / r.W, p().b / 2), 'g', 'm'), row('ระยะถึงขอบ b/2', p().b / 2, 'k', 'm')]]; },
  s6: r => [[row('แรงเสียดทานที่ต้องใช้', r.f, 'v'), row('แรงเสียดทานมากสุด µN', r.fmax, 'k')], [row('โมเมนต์ทวนเข็มที่ต้องมี', r.ccw, 'b', 'N·m'), row('โมเมนต์ตามเข็ม (น้ำหนัก)', r.cw, 'r', 'N·m')]],
  s7: r => [[row('T', r.T, 'b'), row('Rx', r.Rx, 'g'), row('Ry', r.Ry, 'g')], [row('โมเมนต์ทวนเข็ม (เชือก)', r.ccw, 'b', 'N·m'), row('โมเมนต์ตามเข็ม (น้ำหนัก)', r.cw, 'r', 'N·m')]],
};
function triangle(r) { // สามเหลี่ยมแรง หัวต่อหาง W → T₂ → T₁
  const a = p().al * RAD, b = p().be * RAD, pts = [[0, 0], [0, r.W], [r.T2 * Math.cos(b), r.W - r.T2 * Math.sin(b)]], w = Math.max(...pts.map(q => q[0])), k = Math.min(150 / r.W, 210 / w), at = q => [40 + q[0] * k, 14 + q[1] * k];
  const Q = pts.map(at), seg = (i, j, c, n, side) => { const [x1, y1] = Q[i], [x2, y2] = Q[j], L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L, h = Math.min(13, L * .5), bx = x2 - ux * h, by = y2 - uy * h; return `<g stroke="${COL[c]}" fill="${COL[c]}"><line x1="${x1}" y1="${y1}" x2="${bx}" y2="${by}" stroke-width="3.5"/><path stroke="none" d="M${x2} ${y2}L${bx - uy * 5.5} ${by + ux * 5.5}L${bx + uy * 5.5} ${by - ux * 5.5}Z"/><text stroke="none" x="${(x1 + x2) / 2 + side[0]}" y="${(y1 + y2) / 2 + side[1]}" text-anchor="${side[2]}">${n}</text></g>`; };
  return `<figure id="tri"><svg viewBox="0 0 300 ${Math.round(r.W * k + 34)}" role="img" aria-label="สามเหลี่ยมแรง หัวต่อหางปิดพอดี">${seg(0, 1, 'r', 'W', [-8, 5, 'end'])}${seg(1, 2, 'g', 'T₂', [10, 18, 'start'])}${seg(2, 0, 'b', 'T₁', [10, -6, 'start'])}</svg><figcaption>สามเหลี่ยมแรง: หัวต่อหางปิดพอดี แรงลัพธ์จึงเป็นศูนย์</figcaption></figure>`;
}
let barKey = '';
function drawBars() {
  const el = $('#bars'); if (!live()) { el.innerHTML = '<p class="note">ทำนายผลก่อน แล้วค่าแรงจะแสดงที่นี่</p>'; barKey = ''; return; }
  const html = ROWS[S.id](S.sim.r).map(g => { const m = Math.max(...g.map(x => x.v), 1e-9); return g.map(x => `<div class="hb"><span>${x.n}</span><b>${f2(x.v)} ${x.u}</b><i><u style="width:${x.v / m * 100}%;background:${COL[x.c]}"></u></i></div>`).join(''); }).join('<hr>') + (S.id === 's3' && S.show.tri ? triangle(S.sim.r) : '');
  if (html !== barKey) { el.innerHTML = html; barKey = html; }
}
function hud() {
  const go = $('#go'), s = S.sim; go.disabled = !canRun(); go.textContent = !canRun() ? 'ทำนายก่อน' : S.playing ? 'หยุด' : s.done ? set().go + 'อีกครั้ง' : !s.held ? 'เล่นต่อ' : set().go;
  $('#tilt').hidden = S.id !== 's2'; $('#tilt').disabled = !canRun() || S.playing;
  $('#msg').textContent = S.msg || (S.playing ? { s2: s.tilt && s.thc == null ? 'กำลังยกพื้นช้าๆ' : 'เอาตัวยึดออกแล้ว ดูว่าเกิดอะไรขึ้น', s5: 'กำลังเพิ่มแรงผลักช้าๆ' }[S.id] || 'เอาตัวยึดออกแล้ว ดูว่าเกิดอะไรขึ้น' : HELD[S.id] || 'มีตัวยึดสีเหลืองจับไว้ กด “ปล่อย” เพื่อดูผล');
  document.querySelectorAll('#cams button').forEach(b => b.setAttribute('aria-pressed', b.dataset.cam === S.cam));
  document.querySelectorAll('#speed button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.s === S.speed));
}
function start(tilt = false) { if (S.sim.done || tilt || !S.sim.held) resetSim('', tilt); S.sim.held = false; S.playing = true; S.msg = ''; S.acc = 0; draw(); hud(); }
function finish() {
  S.playing = false; const run = { id: S.id, p: snap(p()), sol: S.sim.r, thc: S.sim.thc }; S.runs.push(run); S.msg = set().result(run); draw(); hud(); if (S.tab === 2) panel();
}
let prev = 0, tagKey = '';
function loop(t) {
  const dt = Math.min(.05, (t - prev) / 1000 || 0); prev = t;
  if (S.playing) { S.acc = (S.acc || 0) + dt * S.speed; const n = Math.floor(S.acc * 2000) / 2000; S.acc -= n; S.sim.advance(n); draw(); if (S.sim.done) finish(); }
  if (view3d && view3d.render()) placeTags();
  requestAnimationFrame(loop);
}
// วางป้ายตัวเลขข้างปลายลูกศร แล้วดันออกจากกันถ้าซ้อน
function placeTags() {
  const box = $('#cvbox'), W = box.clientWidth, H = box.clientHeight, el = $('#tags'), T = view3d.tags(W, H), key = T.map(t => t.t + t.c + t.small).join('|');
  if (key !== tagKey) { tagKey = key; el.innerHTML = T.map(t => `<span class="${t.small ? 'small' : ''}" style="color:${t.c}">${t.t.trim()}</span>`).join(''); }
  const B = T.map((t, i) => { const e = el.children[i], w = e.offsetWidth, h = e.offsetHeight; return { e, w, h, x: t.x + t.dx * (w / 2 + 5) - w / 2, y: t.y - t.dy * (h / 2 + 4) - h / 2 }; });
  const clamp = b => { b.x = Math.max(2, Math.min(W - b.w - 2, b.x)); b.y = Math.max(2, Math.min(H - b.h - 2, b.y)); };
  B.forEach(clamp);
  for (let n = 0; n < 40; n++) { let hit = false; for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], b = B[j], ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) + 2, oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) + 1; if (ox > 0 && oy > 0) { hit = true; if (oy <= ox) { const s = a.y + a.h / 2 <= b.y + b.h / 2 ? 1 : -1; a.y -= s * oy / 2; b.y += s * oy / 2; } else { const s = a.x + a.w / 2 <= b.x + b.w / 2 ? 1 : -1; a.x -= s * ox / 2; b.x += s * ox / 2; } clamp(a); clamp(b); } } if (!hit) break; }
  B.forEach(b => b.e.style.transform = `translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px)`);
}

// ---------- หน้าต่างๆ ----------
const feedback = (ok, t) => `<div class="${ok ? 'ok' : 'no'}"><b>${ok ? '✓ ถูกต้อง' : '✗ ยังไม่ถูก'}</b> ${t}</div>`;
const btn = (attr, label, on, extra = '') => `<button ${attr} aria-pressed="${!!on}" ${extra}>${label}</button>`;
const next = (t, l) => `<div class="row"><button class="primary" data-go="${t}">${l}</button></div>`;
const head = () => `<p class="cur">ชุด ${ORDER.indexOf(S.id) + 1} ${set().name}</p>`;

function pageChoose() {
  return `<h2>ทำไมบางอย่างนิ่ง บางอย่างไถล บางอย่างล้ม</h2>
  <p>ตู้ที่ถูกผลัก บันไดที่พาดกำแพง และป้ายร้านที่ยื่นออกมา ใช้หลักสมดุลเดียวกัน เลือกชุดทดลองที่อยากเริ่ม</p>
  ${GROUPS.map(([n, ids]) => `<h3>${n}</h3><div class="grp">${ids.map(id => btn(`data-set="${id}"`, `${ORDER.indexOf(id) + 1} ${SETS[id].name}`, S.id === id)).join('')}</div>`).join('')}
  <div class="eq">${set().eq.replace(/ {3}/g, '<br>')}</div><p>${set().story}</p>${set().fixed ? `<p class="note">${set().fixed}</p>` : ''}
  ${next(1, 'ไปทำนายผล')}
  <h3>จุดประสงค์</h3><ul><li>อธิบายสมดุลต่อการเลื่อนที่และสมดุลต่อการหมุน</li><li>วิเคราะห์แรงและโมเมนต์ที่กระทำต่อวัตถุ</li><li>คำนวณโดยใช้ ΣF = 0 และ ΣM = 0</li></ul>`;
}
function pagePredict() {
  const q = set().predict, a = S.pred[S.id];
  return `${head()}<h2>ทำนายก่อนทดลอง</h2><p>${set().story}</p><p><b>${q.q}</b></p>
  <div class="opts">${q.o.map((o, i) => btn(`data-pred="${i}"`, o, a === i)).join('')}</div>
  ${a != null ? `<p>บันทึกคำทำนายแล้ว ยังไม่เฉลย ไปทดลองเพื่อหาคำตอบเอง</p>` : ''}${a != null || (__TEACHER__ && S.teacher) ? next(2, 'ไปทดลอง') : ''}
  ${__TEACHER__ && S.teacher ? `<div class="ok"><b>เฉลย (โหมดครู): ${q.o[q.a]}</b> ${q.why}</div>` : ''}`;
}
const TOG = { arrows: 'ลูกศรแรง', comp: 'แตกแรงแกน x, y', tri: 'สามเหลี่ยมแรง', moment: 'โมเมนต์และแขนโมเมนต์' };
const togsOf = id => ['arrows', ...(['s2', 's3', 's7'].includes(id) ? ['comp'] : []), ...(id === 's3' ? ['tri'] : []), ...(['s4', 's5', 's6', 's7'].includes(id) ? ['moment'] : [])];
const angleOut = () => S.id === 's5' ? `<p>จุดเปลี่ยนจากไถลเป็นล้มคือ h = b/2µ = <b>${f2(solve('s5', p()).hx)} m</b>${solve('s5', p()).hx > .4 ? ' (สูงกว่ากล่อง จึงไถลก่อนเสมอ)' : ''}</p>` : '';
function loadBox() {
  const q = p(), d = slotX(S.sel) - q.pv, m = q.w[S.sel];
  return `<h3>แขวนตุ้ม</h3><p>แตะที่คานในภาพเพื่อ <span class="seg">${btn('data-tap="1"', 'เพิ่ม 1 kg', S.tap === 1)}${btn('data-tap="-1"', 'ลด 1 kg', S.tap === -1)}</span></p>
  <p>หรือเลือกตำแหน่งแล้วกดปุ่ม</p><div class="pos"><button data-mv="-1" aria-label="เลื่อนไปทางซ้าย" ${S.sel === 0 ? 'disabled' : ''}>◀</button><span>${place4(d)}<br><b>${m} kg</b></span><button data-mv="1" aria-label="เลื่อนไปทางขวา" ${S.sel === 14 ? 'disabled' : ''}>▶</button><button data-kg="-1" ${m ? '' : 'disabled'}>−1 kg</button><button data-kg="1" ${m >= MAXKG ? 'disabled' : ''}>+1 kg</button></div>
  <p class="note">${load4(q)}</p><div class="row"><button id="unload">เอาตุ้มออกทั้งหมด</button></div>`;
}
function pageLab() {
  if (!canRun()) return `${head()}<h2>ทดลอง</h2><p>ทำนายผลก่อน แล้วปุ่ม${set().go}จึงจะใช้ได้</p>${next(1, 'ไปทำนายผล')}`;
  const s = set(), ids = Object.keys(s.vars), runs = S.runs.filter(x => x.id === S.id), q = s.predict, a = S.pred[S.id];
  const cmp = q.ok(runs) ? `<h3>เทียบกับที่ทำนาย</h3><p>${q.q}</p>${a != null ? feedback(a === q.a, `คุณทำนายว่า “${q.o[a]}” ผลคือ “${q.o[q.a]}” ${q.why}`) : `<div class="ok"><b>${q.o[q.a]}</b> ${q.why}</div>`}` : `<p class="note">ทดสอบคำทำนาย: ${q.hint}</p>`;
  return `${head()}<h2>ทดลอง</h2>${s.fixed ? `<p class="note">${s.fixed}</p>` : ''}
  ${ids.map(k => { const v = s.vars[k]; return `<label class="sl"><span>${v.n}</span><b data-o="${k}">${fmtV(S.id, k, p()[k])}</b><input type="range" data-v="${k}" min="${v.min}" max="${v.max}" step="${v.st}" value="${p()[k]}"></label>`; }).join('')}
  ${S.id === 's1' ? `<label class="check"><input type="checkbox" id="push" ${p().push ? 'checked' : ''}> ผลักกล่องเบาๆ ก่อนปล่อย</label>` : ''}
  ${S.id === 's4' ? loadBox() : ''}<div id="extra">${angleOut()}</div>
  <h3>แสดงในภาพ</h3><div class="togs">${togsOf(S.id).map(k => `<label class="check"><input type="checkbox" data-show="${k}" ${S.show[k] ? 'checked' : ''}> ${TOG[k]}</label>`).join('')}</div>
  ${cmp}
  <h3>ตารางบันทึกผล (ข้อมูลจำลอง)</h3>
  ${runs.length ? `<div class="tw"><table><tr><th>ครั้งที่</th>${s.cols.map(c => `<th>${c[0]}</th>`).join('')}${ids.map(k => `<th>${s.vars[k].s}${s.vars[k].u && s.vars[k].u !== '°' ? ` (${s.vars[k].u})` : ''}</th>`).join('')}</tr>${runs.map((x, i) => `<tr><td>${i + 1}</td>${s.cols.map(c => `<td><b>${c[1](x)}</b></td>`).join('')}${ids.map(k => `<td>${k === 'th' && x.thc != null ? '–' : fmtV(S.id, k, x.p[k]).split(' ')[0]}</td>`).join('')}</tr>`).join('')}</table></div><div class="row"><button id="clear">ล้างตาราง</button></div>` : `<p class="note">ยังไม่มีผล กด${s.go}เพื่อบันทึกครั้งแรก</p>`}
  ${S.id === 's1' ? '<p class="note">F₁ และ F₂ ในตารางคือแรงดึงขณะยึดกล่องไว้ เมื่อกล่องเร่ง แรงดึงเชือกจะเปลี่ยนไปตามที่เห็นในภาพ</p>' : ''}
  ${next(3, 'ไปคำนวณ')}`;
}
function pageCalc() {
  const s = S.prob[S.id] || (S.prob[S.id] = { ...makeProblem(S.id), tries: 0 });
  return `${head()}<h2>คำนวณและตรวจคำตอบ</h2><p>${set().story}</p><p>กำหนดให้ g = 9.8 m/s²</p>
  <ul>${s.given.map(x => `<li>${x}</li>`).join('')}</ul><p><b>จงหา${s.ask}</b></p>
  <div class="row"><input id="ans" inputmode="decimal" autocomplete="off" aria-label="คำตอบ" value="${s.input || ''}"> ${s.u} <button class="primary" id="chk">ตรวจคำตอบ</button></div>
  ${s.res || ''}
  ${s.show || (__TEACHER__ && S.teacher) ? `<h3>วิธีทำ</h3>${s.steps.map(x => `<p>${x}</p>`).join('')}` : s.tries > 1 ? '<div class="row"><button id="sol">ดูวิธีทำ</button></div>' : ''}
  <div class="row"><button id="use">ใช้ค่านี้บนโต๊ะทดลอง</button><button id="new">โจทย์ใหม่</button></div>`;
}
const couple = `<svg class="fig" viewBox="0 0 320 150" role="img" aria-label="แรงคู่ควบบนพวงมาลัย"><circle cx="160" cy="75" r="46" fill="none" stroke="#5d6b77" stroke-width="9"/><path d="M114 75H206" stroke="#5d6b77" stroke-width="7"/><g stroke-width="4" fill="none"><path stroke="${COL.b}" d="M114 75V26"/><path stroke="${COL.r}" d="M206 75V124"/></g><path fill="${COL.b}" d="M114 12l-8 16h16z"/><path fill="${COL.r}" d="M206 138l-8 -16h16z"/><text x="98" y="30" text-anchor="end" fill="${COL.b}">F</text><text x="222" y="130" fill="${COL.r}">F</text></svg>`;
function pageSum() {
  return `<h2>สรุป</h2><p>วัตถุสมดุลเมื่อแรงลัพธ์เป็นศูนย์และโมเมนต์ลัพธ์เป็นศูนย์พร้อมกัน</p>
  <div class="eq">ΣF = 0 และ ΣM = 0</div>
  <ul><li>ΣF = 0: ไม่เปลี่ยนความเร็ว (สมดุลต่อการเลื่อนที่)</li><li>ΣM = 0: ไม่เปลี่ยนการหมุน (สมดุลต่อการหมุน)</li><li>โมเมนต์ = แรง × ระยะตั้งฉากจากจุดหมุนถึงแนวแรง</li></ul>
  <h3>เข้าใจผิดบ่อย</h3><ul><li>“สมดุลแปลว่าต้องอยู่นิ่ง” วัตถุที่เคลื่อนที่ด้วยความเร็วคงตัวก็สมดุล ลองในชุด 1</li><li>“คานสมดุลต้องมีมวลเท่ากันสองข้าง” ต้องโมเมนต์เท่ากัน มวลไม่จำเป็นต้องเท่ากัน ลองในชุด 4</li><li>“แรงลัพธ์เป็นศูนย์แล้วจะไม่หมุน” แรงคู่ควบ (couple) มีแรงลัพธ์เป็นศูนย์แต่ทำให้หมุนได้</li></ul>${couple}
  <h2 style="margin-top:24px">เช็กความเข้าใจ</h2>
  ${QUIZ.map((q, i) => { const a = S.quiz[i]; return `<h3>${i + 1}. ${q.q}</h3><div class="opts">${q.o.map((o, j) => btn(`data-q="${i}" data-a="${j}"`, o, a === j)).join('')}</div>${a != null ? feedback(a === q.a, q.w[a] + (a === q.a ? '' : ' ลองเลือกใหม่')) : __TEACHER__ && S.teacher ? `<div class="ok"><b>เฉลย: ${q.o[q.a]}</b> ${q.w[q.a]}</div>` : ''}`; }).join('')}
  <div class="row"><button id="copy">คัดลอกสรุปผลส่งครู</button><span id="copied" role="status"></span></div><div id="copybox"></div>
  <p class="note">ผลงานไม่ได้ส่งถึงครูอัตโนมัติ และจะหายเมื่อปิดหน้านี้</p>
  <h3>เงื่อนไขของแบบจำลอง</h3><ul class="note"><li>เชือกเบา ไม่ยืด รอกเบาและลื่น ไม่คิดแรงต้านอากาศ</li><li>ให้สัมประสิทธิ์แรงเสียดทานสถิตเท่ากับจลน์ ใช้ µ ค่าเดียว</li><li>ชุด 1 โต๊ะลื่น น้ำหนักกล่องกับแรงจากโต๊ะหักล้างกัน จึงไม่แสดง</li><li>ชุด 4 และ 7 คานสม่ำเสมอ น้ำหนักอยู่กลางคาน</li><li>ชุด 5 เพิ่มแรงช้าๆ เมื่อกล่องเริ่มเคลื่อนที่แล้วจะไม่เพิ่มแรงอีก</li><li>ชุด 6 กำแพงลื่น คนเป็นจุดมวลบนบันได ภาพตอนบันไดลื่นเป็นค่าประมาณ</li><li>ความยาวลูกศรเทียบกันได้เฉพาะในชุดเดียวกัน (ชุด 4 ลูกศร N ย่อลง) และขนาดอุปกรณ์ต่างชุดไม่ตรงมาตราส่วนกัน</li></ul>`;
}
function panel() {
  $('#panel').innerHTML = [pageChoose, pagePredict, pageLab, pageCalc, pageSum][S.tab]();
  document.body.classList.toggle('lab', S.tab === 2);
  document.querySelectorAll('#tabs button').forEach((b, i) => b.setAttribute('aria-selected', i === S.tab));
}
function goTab(i) { S.tab = i; panel(); draw(); hud(); scrollTo(0, 0); }
function hangKg(i, d) {
  const w = p().w; S.sel = i; let m = '';
  if (d > 0 && w[i] >= MAXKG) m = `ตำแหน่งนี้แขวนได้มากสุด ${MAXKG} kg`; else if (d > 0 && w.reduce((a, b) => a + b) >= MAXALL) m = `คานนี้แขวนรวมได้มากสุด ${MAXALL} kg`; else w[i] = Math.max(0, w[i] + d);
  resetSim(m); if (S.tab === 2) panel();
}
function summary() {
  const lines = ['สรุปผลแล็บสมดุลกล (ข้อมูลจำลอง)'];
  ORDER.forEach((id, n) => {
    const g = S.runs.filter(r => r.id === id), s = SETS[id]; if (!g.length && S.pred[id] == null) return;
    lines.push('', `ชุด ${n + 1} ${s.name}`); if (S.pred[id] != null) lines.push(`ทำนาย: ${s.predict.o[S.pred[id]]}`);
    g.forEach((x, i) => lines.push(`ครั้งที่ ${i + 1}: ${Object.keys(s.vars).filter(k => k !== 'th' || x.thc == null).map(k => `${s.vars[k].s} = ${fmtV(id, k, x.p[k])}`).join(', ')}${id === 's4' ? `, ${load4(x.p)}` : ''}${x.p.push ? ', ผลักก่อนปล่อย' : ''} → ${s.result(x)}`));
  });
  lines.push('', `เช็กความเข้าใจ: ถูก ${QUIZ.filter((q, i) => S.quiz[i] === q.a).length}/${QUIZ.length} ข้อ (เลือกใหม่ได้)`);
  return lines.join('\n');
}

document.addEventListener('click', async ev => {
  const b = ev.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.t) goTab(+d.t); else if (d.go) goTab(+d.go);
  else if (d.set) { S.id = d.set; resetSim(); panel(); }
  else if (d.pred) { S.pred[S.id] = +d.pred; panel(); draw(); hud(); }
  else if (__TEACHER__ && b.id === 'teacher') { S.teacher = !S.teacher; b.setAttribute('aria-pressed', S.teacher); if (!canRun()) resetSim(); panel(); draw(); hud(); }
  else if (b.id === 'go') { if (S.playing) { S.playing = false; hud(); } else if (!S.sim.held && !S.sim.done) { S.playing = true; hud(); } else start(); }
  else if (b.id === 'tilt') start(true);
  else if (b.id === 'reset') { P[S.id] = snap(set().init); S.sel = 13; resetSim('ตั้งค่าเริ่มต้นแล้ว'); panel(); }
  else if (d.s) { S.speed = +d.s; hud(); }
  else if (d.cam) { S.cam = d.cam; if (view3d) view3d.view(d.cam); hud(); }
  else if (d.tap) { S.tap = +d.tap; panel(); }
  else if (d.mv) { S.sel += +d.mv; draw(); panel(); refocus(`[data-mv="${d.mv}"]`); }
  else if (d.kg) { hangKg(S.sel, +d.kg); refocus(`[data-kg="${d.kg}"]`); }
  else if (b.id === 'unload') { p().w.fill(0); resetSim(); panel(); }
  else if (b.id === 'clear') { S.runs = S.runs.filter(r => r.id !== S.id); panel(); }
  else if (b.id === 'chk') check();
  else if (b.id === 'sol') { S.prob[S.id].show = true; panel(); }
  else if (b.id === 'new') { delete S.prob[S.id]; panel(); }
  else if (b.id === 'use') { const s = S.prob[S.id], hide = s.hide || [], old = p(); P[S.id] = snap(s.p); hide.forEach(k => P[S.id][k] = old[k]); if (S.id === 's4') S.sel = 13; resetSim(hide.length || S.id === 's4' ? 'ตั้งค่าที่โจทย์ให้แล้ว ค่าที่ถามให้ปรับเอง' : 'ตั้งค่าตามโจทย์แล้ว'); goTab(2); }
  else if (d.q) { S.quiz[d.q] = +d.a; panel(); }
  else if (b.id === 'copy') { const t = summary(); try { await navigator.clipboard.writeText(t); $('#copied').textContent = 'คัดลอกแล้ว'; } catch (e) { $('#copybox').innerHTML = '<p>คัดลอกข้อความในช่องนี้</p><textarea readonly></textarea>'; const a = $('#copybox textarea'); a.value = t; a.select(); } }
});
const refocus = s => { const e = $(s); if (e && !e.disabled) e.focus({ preventScroll: true }); };
function check() {
  const s = S.prob[S.id]; s.input = $('#ans').value.replace(/[^\d.,-]/g, '').replace(',', '.'); const v = parseFloat(s.input);
  if (!isFinite(v)) s.res = '<div class="no">พิมพ์คำตอบเป็นตัวเลขก่อน</div>';
  else if (Math.abs(v - s.ans) <= Math.max(.01 * s.ans, .0051)) { s.res = feedback(true, `คำตอบคือ ${f2(s.ans)} ${s.u} ลองใช้ค่านี้บนโต๊ะทดลองเพื่อยืนยัน`); s.show = true; }
  else { s.tries++; s.res = feedback(false, `เริ่มจาก ${set().eq.replace(/ {3}/g, ' และ ')} แล้วแทนค่าทีละพจน์`); }
  panel();
}
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'ans') check(); });
document.addEventListener('change', e => { const t = e.target; if (t.dataset.show) { S.show[t.dataset.show] = t.checked; draw(); } else if (t.id === 'push') { p().push = t.checked; resetSim(); } else if (t.dataset.v === 'pv') panel(); });
document.addEventListener('input', e => { const k = e.target.dataset.v; if (!k) return; p()[k] = +(+e.target.value).toFixed(3); $(`[data-o="${k}"]`).textContent = fmtV(S.id, k, p()[k]); $('#extra').innerHTML = angleOut(); resetSim(); });
// แตะคาน (ไม่ใช่ลากหมุนภาพ)
let down = null; const cv = $('#cv');
cv.addEventListener('pointerdown', e => { down = e.isPrimary ? [e.clientX, e.clientY] : null; });
cv.addEventListener('pointerup', e => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8 || S.id !== 's4' || S.tab !== 2 || !canRun() || !view3d) return; const r = cv.getBoundingClientRect(), i = view3d.slotAt(e.clientX - r.left, e.clientY - r.top, r.width, r.height); if (i >= 0) hangKg(i, S.tap); });

const fit = () => { const el = $('#cvbox'); if (view3d && el.clientWidth) view3d.resize(el.clientWidth, el.clientHeight); };
resetSim(); panel();
// รอฟอนต์ก่อน เพราะป้ายบนตุ้มวาดเป็นภาพ
const font = document.fonts ? document.fonts.load('700 18px Sarabun', '0.5 kg').catch(() => {}) : Promise.resolve();
font.then(() => { let m = ''; try { view3d = createScene(cv); } catch (e) { m = 'เครื่องนี้แสดงภาพ 3 มิติไม่ได้ แต่แถบค่าแรงและตารางยังใช้ได้'; } resetSim(m); new ResizeObserver(fit).observe($('#cvbox')); fit(); requestAnimationFrame(loop); });
