import { makeSim, theory, H_LIMIT, isPend, pendH } from './physics.js';
import { createScene } from './scene.js';
import { NAME, VARS, varsOf, modeKey, resultOf, story, equation, predictOf, makeProblem, solution, QUIZ } from './content.js';

const $ = s => document.querySelector(s), f2 = x => (Math.abs(x) < 0.005 ? 0 : x).toFixed(2);
const p = { app: 'track', L: 1, th: 60, u0: 2, start: 'g', end: 'e', fric: true, full: true, m: .5, h: 1, v0: 3, x0: .15, k: 200, mu: .25, d: .4 };
const S = { tab: 0, teacher: __TEACHER__, speed: .25, playing: false, sim: null, pred: {}, runs: [], last: {}, prob: {}, quiz: {}, msg: '' };
let view3d = null;
function init3d() { try { view3d = createScene($('#cv')); } catch (e) { S.msg = 'เครื่องนี้แสดงภาพ 3 มิติไม่ได้ แต่แท่งพลังงานและตารางยังใช้ได้'; } }

const TABS = ['เลือก', 'ทำนาย', 'ทดลอง', 'คำนวณ', 'สรุป'];
$('#tabs').innerHTML = TABS.map((t, i) => `<button role="tab" data-t="${i}">${i + 1} ${t}</button>`).join('');
const key = () => modeKey(p), canRun = () => (__TEACHER__ && S.teacher) || S.pred[key()] != null;
const fmt = (id, v) => v.toFixed(VARS[id].f) + (VARS[id].u ? ' ' + VARS[id].u : '');

// ---------- โต๊ะทดลอง ----------
function resetSim(msg = '') {
  S.sim = makeSim(p); S.rec = 0; S.playing = false;
  if (theory(p).tooHigh) msg = isPend(p) ? 'พลังงานมากเกินไป ลูกตุ้มจะแกว่งเกิน 90° ลดอัตราเร็วหรือเพิ่มความยาวเชือก' : `พลังงานมากเกินไป กล่องจะขึ้นสูงเกิน ${H_LIMIT} m และหลุดราง ลดระยะกดหรือค่า k หรือเพิ่มมวล`;
  if (view3d) { view3d.configure(p); S.msg = msg; } else S.msg = msg || S.msg;
  drawBars(); hud();
}
const BARS = [['ek', 'จลน์', 'k'], ['epg', 'ศักย์<br>โน้มถ่วง', 'g'], ['eps', 'ศักย์<br>ยืดหยุ่น', 'e'], ['heat', 'ความร้อน', 'q'], ['total', 'รวม', '']];
const needBar = id => ({ ek: true, epg: isPend(p) || p.full || p.start === 'g' || p.end === 'g', eps: !isPend(p) && (p.full || p.start === 'e' || p.end === 'e'), heat: p.fric, total: true })[id];
const dimEk = () => !p.full && p.start !== 'k' && p.end !== 'k';
function drawBars() {
  const list = BARS.filter(b => needBar(b[0])), sig = list.map(b => b[0]).join() + dimEk(), el = $('#bars');
  if (el.dataset.sig !== sig) {
    el.dataset.sig = sig;
    el.innerHTML = list.map(([id, n, c]) => `<div class="bar${id === 'ek' && dimEk() ? ' dim' : ''}" data-b="${id}"><span class="v"></span><div class="col">${id === 'total' ? BARS.slice(0, 4).map(b => `<i data-s="${b[0]}" style="background:var(--${b[2]})"></i>`).join('') : `<i style="background:var(--${c})"></i>`}</div><span class="n">${n}</span></div>`).join('');
  }
  const e = S.sim.energies(), max = S.sim.E0 * 1.03;
  for (const b of el.children) {
    const id = b.dataset.b; b.firstChild.textContent = f2(e[id]);
    if (id === 'total') { let y = 0; for (const i of b.querySelectorAll('i')) { const h = e[i.dataset.s] / max * 100; i.style.bottom = y + '%'; i.style.height = h + '%'; i.style.visibility = h < .3 ? 'hidden' : ''; y += h; } }
    else { const i = b.querySelector('i'); i.style.height = e[id] / max * 100 + '%'; i.style.visibility = e[id] / max < .003 ? 'hidden' : ''; }
  }
}
function hud() {
  $('#msg').textContent = S.msg; const go = $('#go');
  go.disabled = !canRun() || !!theory(p).tooHigh; go.textContent = !canRun() ? 'ทำนายก่อน' : S.playing ? 'หยุด' : S.sim.done ? 'ปล่อยอีกครั้ง' : S.sim.t > 0 ? 'เล่นต่อ' : 'ปล่อย';
  document.querySelectorAll('#speed button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.s === S.speed));
}
function finish() {
  S.playing = !S.sim.done; S.rec = S.sim.points.length; const s = S.sim, r = resultOf(p), k = key();
  const run = { key: k, p: { ...p }, stop: s.outcome === 'stop', value: s.value };
  S.runs.push(run); S.last[k] = { points: s.points };
  S.msg = run.stop ? 'กล่องหยุดในพื้นฝืด พลังงานกลกลายเป็นความร้อนหมด' : `${r.n} = ${f2(s.value)} ${r.u}`;
  hud(); if (S.tab === 2) panel();
}
let prev = 0;
function loop(t) {
  const dt = Math.min(.05, (t - prev) / 1000 || 0); prev = t;
  if (S.playing) {
    S.acc = (S.acc || 0) + dt * S.speed; const n = Math.floor(S.acc * 2000) / 2000; S.acc -= n; S.sim.advance(n);
    if (view3d) view3d.place(S.sim.x); drawBars(); if (S.sim.outcome && !S.rec) finish(); else if (S.rec && S.rec !== S.sim.points.length) { S.rec = S.sim.points.length; if (S.tab === 2) panel(); } else if (S.sim.done) { S.playing = false; hud(); }
  }
  if (view3d && view3d.render()) {
    const el = $('#view'), tag = $('#vtag'), [x, y] = view3d.tagPos(el.clientWidth, el.clientHeight);
    tag.textContent = `v = ${f2(Math.abs(S.sim.v))} m/s`;
    const w = tag.offsetWidth; tag.style.transform = `translate(${Math.max(4, Math.min(el.clientWidth - w - 4, x - w / 2))}px,${Math.max(4, y - 36)}px)`;
  }
  requestAnimationFrame(loop);
}

// ---------- หน้าต่างๆ ----------
const feedback = (ok, t) => `<div class="${ok ? 'ok' : 'no'}"><b>${ok ? '✓ ถูกต้อง' : '✗ ยังไม่ถูก'}</b> ${t}</div>`;
const btn = (attr, label, on, extra = '') => `<button ${attr} aria-pressed="${!!on}" ${extra}>${label}</button>`;
const next = (t, l) => `<div class="row"><button class="primary" data-go="${t}">${l}</button></div>`;

function pageChoose() {
  const g = (a, cur, other) => Object.keys(NAME).map(k => btn(`data-${a}="${k}"`, NAME[k].replace('พลังงาน', ''), !p.full && cur === k, (!p.full && a === 'end' && other === k) || (isPend(p) && k === 'e') ? 'disabled' : '')).join('');
  return `<h2>พลังงานเปลี่ยนรูปได้อย่างไร</h2>
  <p>รถไฟเหาะ หนังสติ๊ก และเบรกรถ ล้วนเปลี่ยนพลังงานจากรูปหนึ่งเป็นอีกรูปหนึ่ง เลือกคู่พลังงานที่อยากทดลอง อุปกรณ์บนโต๊ะจะเปลี่ยนตาม</p>
  <h3>ชุดทดลอง</h3><div class="grp two">${btn('data-app="track"', 'รางโค้งและสปริง', !isPend(p))}${btn('data-app="pend"', 'ลูกตุ้ม', isPend(p))}</div>
  <h3>เริ่มจากพลังงาน</h3><div class="grp">${g('start', p.start, p.end)}</div>
  <h3>เปลี่ยนไปเป็นพลังงาน</h3><div class="grp">${g('end', p.end, p.start)}</div>
  ${isPend(p) ? '<p class="note" style="margin-top:10px">ลูกตุ้มไม่มีสปริง จึงไม่มีพลังงานศักย์ยืดหยุ่น และชุดนี้ไม่คิดแรงต้านอากาศ</p>' : `<label class="check"><input type="checkbox" id="fric" ${p.fric ? 'checked' : ''} ${p.full ? 'disabled' : ''}> มีงานเนื่องจากแรงเสียดทาน</label>
  ${btn('id="full"', 'ครบทุกพลังงานในครั้งเดียว', p.full)}`}
  <div class="eq">${equation(p)}</div><p>${story(p)}</p>
  ${isPend(p) && p.start === 'g' ? '<p>ความสูงจากจุดต่ำสุด h = L(1 − cos θ)</p>' : ''}
  ${dimEk() ? '<p class="note">สมการนี้เทียบเฉพาะจุดเริ่มกับจุดสุดท้าย ระหว่างทางกล่องยังมีพลังงานจลน์เสมอ จึงแสดงแท่งจลน์เป็นสีจาง</p>' : ''}
  ${next(1, 'ไปทำนายผล')}
  <h3>จุดประสงค์</h3><ul><li>อธิบายการเปลี่ยนรูปของพลังงานกล</li><li>อธิบายผลของงานเนื่องจากแรงเสียดทาน</li><li>คำนวณโดยใช้กฎการอนุรักษ์พลังงาน</li></ul>`;
}
function pagePredict() {
  const q = predictOf(p), a = S.pred[key()];
  return `<h2>ทำนายก่อนทดลอง</h2><p>${story(p)}</p><p><b>${q.q}</b></p>
  <div class="opts">${q.o.map((o, i) => btn(`data-pred="${i}"`, o, a === i)).join('')}</div>
  ${a != null ? `<p>บันทึกคำทำนายแล้ว ยังไม่เฉลย ไปทดลองเพื่อหาคำตอบเอง</p>${next(2, 'ไปทดลอง')}` : ''}
  ${__TEACHER__ && S.teacher ? `<div class="ok"><b>เฉลย (โหมดครู): ${q.o[q.a]}</b> ${q.why}</div>` : ''}`;
}
// ควบคุมตัวแปรถูกต้อง: มีผล 2 ครั้งที่ต่างกันเฉพาะตัวแปรที่ถาม
function tested(runs, vary) {
  const ok = runs.filter(r => !r.stop); if (!vary) return ok.length > 0;
  return ok.some((a, i) => ok.slice(i + 1).some(b => varsOf(p).every(v => (v === vary) === (a.p[v] !== b.p[v]))));
}
function pageLab() {
  if (!canRun()) return `<h2>ทดลอง</h2><p>ทำนายผลก่อน ปุ่มปล่อยจึงจะใช้ได้</p>${next(1, 'ไปทำนายผล')}`;
  const ids = varsOf(p), r = resultOf(p), k = key(), runs = S.runs.filter(x => x.key === k), q = predictOf(p), last = S.last[k];
  const bars = BARS.filter(b => needBar(b[0]));
  let cmp = '';
  if (tested(runs, q.vary)) {
    const a = S.pred[k];
    cmp = `<h3>เทียบกับที่ทำนาย</h3><p>${q.q}</p>${a != null ? feedback(a === q.a, `คุณทำนายว่า “${q.o[a]}” ผลคือ “${q.o[q.a]}” ${q.why}`) : `<div class="ok"><b>${q.o[q.a]}</b> ${q.why}</div>`}`;
  } else if (q.vary) cmp = `<p class="note">ทดสอบคำทำนาย: ทดลองอย่างน้อย 2 ครั้ง โดยเปลี่ยนเฉพาะ${VARS[q.vary].n} แล้วดูว่า ${r.s} เปลี่ยนอย่างไร</p>`;
  return `<h2>ทดลอง</h2>${ids.map(id => { const v = VARS[id]; return `<label class="sl"><span>${v.n}</span><b data-o="${id}">${fmt(id, p[id])}</b><input type="range" data-v="${id}" min="${v.min}" max="${v.max}" step="${v.st}" value="${p[id]}"></label>`; }).join('')}
  ${isPend(p) && p.start === 'g' ? `<p>ความสูงที่ปล่อย h = L(1 − cos θ) = <b id="ph">${f2(pendH(p.L, p.th * Math.PI / 180))} m</b></p>` : ''}
  ${cmp}
  <h3>ตารางบันทึกผล (ข้อมูลจำลอง)</h3>
  ${runs.length ? `<div class="tw"><table><tr><th>ครั้งที่</th><th>${r.s} (${r.u})</th>${ids.map(i => `<th>${VARS[i].n.split(' ').pop()}${VARS[i].u ? ` (${VARS[i].u})` : ''}</th>`).join('')}</tr>${runs.map((x, i) => `<tr><td>${i + 1}</td><td><b>${x.stop ? 'หยุดก่อน' : f2(x.value)}</b></td>${ids.map(id => `<td>${x.p[id].toFixed(VARS[id].f)}</td>`).join('')}</tr>`).join('')}</table></div><div class="row"><button id="clear">ล้างตาราง</button></div>` : '<p class="note">ยังไม่มีผล กดปล่อยเพื่อบันทึกครั้งแรก</p>'}
  ${last ? `<h3>พลังงานที่จุดสำคัญ ครั้งล่าสุด (J)</h3><div class="tw"><table class="pts"><tr><th>จุด</th>${bars.map(b => `<th>${b[1]}</th>`).join('')}</tr>${last.points.map(pt => `<tr><td>${pt.name}</td>${bars.map(b => `<td>${f2(pt[b[0]])}</td>`).join('')}</tr>`).join('')}</table></div>` : ''}
  ${p.fric ? '<p class="note">แท่งความร้อนคือขนาดของงานเนื่องจากแรงเสียดทาน ตัวงานเองมีค่าเป็นลบ</p>' : ''}
  ${next(3, 'ไปคำนวณ')}`;
}
function pageCalc() {
  const k = key(), s = S.prob[k] || (S.prob[k] = { ...makeProblem(p), tries: 0 }), r = resultOf(p);
  return `<h2>คำนวณและตรวจคำตอบ</h2><p>${story(p)}</p><p>กำหนดให้ g = 9.8 m/s²</p>
  <ul>${varsOf(s.p).map(id => `<li>${VARS[id].n} = ${fmt(id, s.p[id])}</li>`).join('')}</ul><p><b>จงหา${r.n}</b></p>
  <div class="row"><input id="ans" inputmode="decimal" autocomplete="off" aria-label="คำตอบ" value="${s.input || ''}"> ${r.u} <button class="primary" id="chk">ตรวจคำตอบ</button></div>
  ${s.res ? s.res : ''}
  ${s.show || (__TEACHER__ && S.teacher) ? `<h3>วิธีทำ</h3><div class="eq">${equation(p)}</div>${solution(s).map(x => `<p>${x}</p>`).join('')}` : s.tries > 1 ? '<div class="row"><button id="sol">ดูวิธีทำ</button></div>' : ''}
  <div class="row"><button id="use">ใช้ค่านี้บนโต๊ะทดลอง</button><button id="new">โจทย์ใหม่</button></div>`;
}
function pageSum() {
  return `<h2>สรุป</h2><p>พลังงานไม่สูญหาย แต่เปลี่ยนรูปได้ ถ้าไม่มีแรงเสียดทาน พลังงานกล (จลน์ + ศักย์โน้มถ่วง + ศักย์ยืดหยุ่น) คงตัว ถ้ามีแรงเสียดทาน พลังงานกลลดลงเท่ากับความร้อนที่เกิดขึ้น</p>
  <div class="eq">พลังงานกลเริ่มต้น − µmgd = พลังงานกลสุดท้าย</div>
  <h3>เข้าใจผิดบ่อย</h3><ul><li>“ของหนักไถลลงมาเร็วกว่า” เมื่อปล่อยจากความสูงเท่ากัน อัตราเร็วเท่ากัน</li><li>“แรงเสียดทานทำให้พลังงานหายไป” พลังงานแค่กลายเป็นความร้อน</li></ul>
  <h2 style="margin-top:24px">เช็กความเข้าใจ</h2>
  ${QUIZ.map((q, i) => { const a = S.quiz[i]; return `<h3>${i + 1}. ${q.q}</h3><div class="opts">${q.o.map((o, j) => btn(`data-q="${i}" data-a="${j}"`, o, a === j)).join('')}</div>${a != null ? feedback(a === q.a, q.w[a] + (a === q.a ? '' : ' ลองเลือกใหม่')) : __TEACHER__ && S.teacher ? `<div class="ok"><b>เฉลย: ${q.o[q.a]}</b> ${q.w[q.a]}</div>` : ''}`; }).join('')}
  <div class="row"><button id="copy">คัดลอกสรุปผลส่งครู</button><span id="copied" role="status"></span></div><div id="copybox"></div>
  <p class="note">ผลงานไม่ได้ส่งถึงครูอัตโนมัติ และจะหายเมื่อปิดหน้านี้</p>
  <h3>เงื่อนไขของแบบจำลอง</h3><ul class="note"><li>คิดกล่องเป็นจุดมวล วัดความสูงของกล่องจากพื้นราบ</li><li>ไม่คิดแรงต้านอากาศและมวลของสปริง</li><li>ลูกตุ้มเป็นจุดมวล เชือกเบาและไม่ยืด วัดความสูงจากจุดต่ำสุด</li><li>รางโค้งลื่น มีแรงเสียดทานเฉพาะพื้นฝืด</li><li>สปริงเป็นไปตามกฎของฮุก ไม่สูญเสียพลังงานตอนชน</li></ul>`;
}
function panel() {
  $('#panel').innerHTML = [pageChoose, pagePredict, pageLab, pageCalc, pageSum][S.tab]();
  document.body.classList.toggle('lab', S.tab === 2);
  document.querySelectorAll('#tabs button').forEach((b, i) => b.setAttribute('aria-selected', i === S.tab));
}
function goTab(i) { S.tab = i; panel(); hud(); scrollTo(0, 0); }
function setMode(ch) { Object.assign(p, ch); resetSim(); panel(); }

function summary() {
  const groups = {}; S.runs.forEach(r => (groups[r.key] = groups[r.key] || []).push(r));
  const lines = ['สรุปผลแล็บการอนุรักษ์พลังงาน (ข้อมูลจำลอง)'];
  for (const k in groups) {
    const g = groups[k], q0 = g[0].p, r = resultOf(q0), q = predictOf(q0);
    lines.push('', story(q0), 'สมการ: ' + equation(q0)); if (S.pred[k] != null) lines.push(`ทำนาย: ${q.o[S.pred[k]]}`);
    g.forEach((x, i) => lines.push(`ครั้งที่ ${i + 1}: ${varsOf(q0).map(id => `${VARS[id].n.split(' ').pop()} = ${fmt(id, x.p[id])}`).join(', ')} → ${x.stop ? 'หยุดในพื้นฝืด' : `${r.s} = ${f2(x.value)} ${r.u}`}`));
  }
  const n = QUIZ.filter((q, i) => S.quiz[i] === q.a).length; lines.push('', `เช็กความเข้าใจ: ถูก ${n}/${QUIZ.length} ข้อ (เลือกใหม่ได้)`);
  return lines.join('\n');
}

document.addEventListener('click', async ev => {
  const b = ev.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.t) goTab(+d.t); else if (d.go) goTab(+d.go);
  else if (d.app) { if (d.app !== p.app) setMode({ app: d.app, start: 'g', end: 'k', full: false, fric: false }); }
  else if (d.start) { const end = p.full || p.end === d.start ? { g: 'k', k: 'g', e: 'k' }[d.start] : p.end; setMode({ start: d.start, end, full: false, ...(p.full ? { fric: false } : {}) }); }
  else if (d.end) { const start = p.start === d.end ? (d.end === 'g' ? 'k' : 'g') : p.start; setMode({ end: d.end, start, full: false, ...(p.full ? { fric: false } : {}) }); }
  else if (b.id === 'full') setMode(p.full ? { full: false, start: 'g', end: 'k', fric: false } : { full: true, start: 'g', end: 'e', fric: true });
  else if (d.pred) { S.pred[key()] = +d.pred; panel(); hud(); }
  else if (__TEACHER__ && b.id === 'teacher') { S.teacher = !S.teacher; b.setAttribute('aria-pressed', S.teacher); panel(); hud(); }
  else if (b.id === 'go') { if (S.playing) S.playing = false; else { if (S.sim.done) resetSim(); S.playing = true; S.msg = ''; } hud(); }
  else if (b.id === 'reset') resetSim();
  else if (d.s) { S.speed = +d.s; hud(); }
  else if (d.cam) view3d && view3d.view(d.cam);
  else if (b.id === 'clear') { S.runs = S.runs.filter(r => r.key !== key()); delete S.last[key()]; panel(); }
  else if (b.id === 'chk') check();
  else if (b.id === 'sol') { S.prob[key()].show = true; panel(); }
  else if (b.id === 'new') { delete S.prob[key()]; panel(); }
  else if (b.id === 'use') { const q = S.prob[key()].p; varsOf(p).forEach(id => p[id] = q[id]); resetSim(); goTab(2); }
  else if (d.q) { S.quiz[d.q] = +d.a; panel(); }
  else if (b.id === 'copy') { const t = summary(); try { await navigator.clipboard.writeText(t); $('#copied').textContent = 'คัดลอกแล้ว'; } catch (e) { $('#copybox').innerHTML = '<p>คัดลอกข้อความในช่องนี้</p><textarea readonly></textarea>'; const a = $('#copybox textarea'); a.value = t; a.select(); } }
});
function check() {
  const s = S.prob[key()]; s.input = $('#ans').value.replace(/[^\d.,-]/g, '').replace(',', '.'); const v = parseFloat(s.input);
  if (!isFinite(v)) s.res = '<div class="no">พิมพ์คำตอบเป็นตัวเลขก่อน</div>';
  else if (Math.abs(v - s.ans) <= Math.max(.02 * s.ans, .0051)) { s.res = feedback(true, `คำตอบคือ ${f2(s.ans)} ${resultOf(p).u} ลองใช้ค่านี้บนโต๊ะทดลองเพื่อยืนยัน`); s.show = true; }
  else { s.tries++; s.res = feedback(false, `เริ่มจากสมการ ${equation(p)} แล้วแทนค่าทีละพจน์`); }
  panel();
}
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'ans') check(); });
document.addEventListener('change', e => { if (e.target.id === 'fric') setMode({ fric: e.target.checked }); });
document.addEventListener('input', e => { const id = e.target.dataset.v; if (!id) return; p[id] = +e.target.value; $(`[data-o="${id}"]`).textContent = fmt(id, p[id]); if ($('#ph')) $('#ph').textContent = f2(pendH(p.L, p.th * Math.PI / 180)) + ' m'; resetSim(); });

const fit = () => { const el = $('#view'); if (view3d && el.clientWidth) view3d.resize(el.clientWidth, el.clientHeight); };
resetSim(); panel();
// รอฟอนต์ก่อน เพราะป้ายไม้บรรทัดวาดเป็นภาพ
const font = document.fonts ? document.fonts.load('700 18px Sarabun', '0.5 m').catch(() => {}) : Promise.resolve();
font.then(() => { init3d(); resetSim(S.msg); new ResizeObserver(fit).observe($('#view')); fit(); requestAnimationFrame(loop); });
