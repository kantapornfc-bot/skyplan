// ตัวควบคุมหน้า: ลำดับการเรียนรู้ ทำนาย → ทดลอง → สรุป → ทดสอบ ใช้ร่วมกันทุกสถานี
const $ = s => document.querySelector(s), KEY = 'chem-lab-m3-v1', STEPS = ['ทำนาย', 'ทดลอง', 'สรุปผล', 'ทดสอบ'], PPE = ['แว่นตานิรภัย', 'ถุงมือ', 'เสื้อกาวน์'];
const chem = s => String(s).replace(/([A-Za-z)])(\d+)/g, '$1<sub>$2</sub>');
const fmt = s => String(s).replace(/\{([^}]*)\}/g, (_, x) => `<span class="ch">${chem(x)}</span>`), plain = s => String(s).replace(/[{}]/g, '').replace(/<[^>]*>/g, ' ');
let store = { pred: {}, runs: {}, quiz: {}, ppe: [], p: {}, no: '' }, st, p, S, step = 0, teacher = TEACHER, last = 0, actSig = '';
try { store = { ...store, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { } };
const runs = () => store.runs[st.id] || (store.runs[st.id] = []);
const same = (a, b) => st.ctl.every(k => (k.on && !k.on(a) && !k.on(b)) || a[k.k] === b[k.k]);
const uniq = r => r.filter((x, i) => r.findIndex(y => same(x.p, y.p)) === i);
const enough = s => { const r = store.runs[s.id] || []; return s.needF ? s.needF(r) : uniq(r).length >= s.need; };
const quizDone = s => (store.quiz[s.id] || []).filter(x => x != null).length === s.quiz.length;
const open = i => teacher || i === 0 || (store.pred[st.id] != null && (i === 1 || (enough(st) && (i === 2 || i === 3))));
const ready = () => st.noPPE || PPE.every((_, i) => store.ppe[i]);
let sayT; function say(t, k = '') { const m = $('#msg'); m.innerHTML = fmt(t); m.className = k; clearTimeout(sayT); sayT = setTimeout(() => m.innerHTML = '', 6500); }
function pop() { try { const A = new (window.AudioContext || window.webkitAudioContext)(), b = A.createBuffer(1, 6000, 44100), d = b.getChannelData(0); for (let i = 0; i < 6000; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 700); const s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(); f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = .7; s.buffer = b; s.connect(f).connect(g).connect(A.destination); s.start(); s.onended = () => A.close(); } catch (e) { } }
function fresh() { S = { t: 0, on: false, done: false, n: Math.random(), judged: null }; if (st.fresh) st.fresh(p, S); actSig = ''; }
function record(ok = true) {
  const r = runs(), prev = r[r.length - 1], x = { p: { ...p }, r: st.row(p, S).map(String), ok, n: S.n, ...(st.extra ? st.extra(p, S) : {}) }; if (S.v != null) x.v = S.v;
  const df = prev && st.fair ? st.ctl.filter(k => (!k.on || k.on(p)) && !k.keep && prev.p[k.k] !== p[k.k]).length : 0; x.df = df; r.push(x); if (r.length > 30) r.shift(); S.rec = 1; save(); renderNav(); renderPanel();
  if (enough(st) && !S.told) { S.told = 1; say('บันทึกผลแล้ว ทดลองครบตามที่กำหนด ไปขั้นสรุปผลได้เลย', 'y'); }
}
function finish() {
  S.on = false; S.done = true; actSig = '';
  if (st.verdict) { const [ok, t] = st.verdict(p, S); say(t, ok ? 'y' : 'x'); record(ok); } else if (!st.judge) { record(); if (st.note) say(st.note(p)); } else renderPanel();
}
function go() { if (S.on) return; if (S.done) { const co = S.co; fresh(); if (co) S.co = co; } S.on = true; S.t = 0; renderPanel(); }
function acts() {
  const okay = open(1) && (ready()); if (!open(1)) return [{ n: 'ทำนายก่อนจึงเริ่มทดลองได้', off: 1, main: 1 }]; if (!okay) return [{ n: 'สวมอุปกรณ์ป้องกันก่อน', main: 1, f() { setStep(1); $('#ppe')?.scrollIntoView({ block: 'center' }); } }];
  if (st.acts) return [...st.acts(p, S), { n: 'เริ่มใหม่', f: reset }];
  const wait = S.done && st.judge && S.judged == null && !teacher;
  return [{ n: S.on ? 'กำลังทดลอง' : S.done && !st.verdict ? 'ทดลองซ้ำ' : st.go, main: 1, off: S.on || wait, f: () => { step === 1 || setStep(1); go(); } }, ...(S.done && st.after ? st.after(p, S) : []), ...(st.verdict ? [] : [{ n: 'เริ่มใหม่', f: reset, off: !S.on && !S.done }])];
}
function reset() { fresh(); $('#msg').innerHTML = ''; renderPanel(); }
function renderActs() { const a = acts(), sig = a.map(x => x.n + !!x.off).join(); if (sig === actSig) return; actSig = sig; const f = document.activeElement?.dataset?.act; $('#acts').innerHTML = a.map((x, i) => `<button data-act="${i}" ${x.main ? 'class="main"' : ''} ${x.off ? 'disabled' : ''}>${x.n}</button>`).join(''); if (f != null) document.querySelector(`[data-act="${f}"]`)?.focus(); }
let readSig = ''; function renderReads() { const h = st.reads(p, S).map(([n, v, u]) => `<div><span>${n}</span><b>${v}</b> ${u}</div>`).join(''); if (h !== readSig) { readSig = h; $('#reads').innerHTML = h; } }
function renderNav() {
  $('#nav').innerHTML = GROUPS.map((g, i) => `<div class="grp"><h2>${g}</h2>` + STATIONS.filter(s => s.g === i).map(s => `<a href="#${s.id}" ${s === st ? 'aria-current="page"' : ''}>${s.name}<i>${quizDone(s) ? '✓ เสร็จ' : (store.runs[s.id] || []).length ? 'ทำค้างไว้' : ''}</i></a>`).join('') + '</div>').join('');
  $('#prog').textContent = `เสร็จแล้ว ${STATIONS.filter(quizDone).length} จาก ${STATIONS.length} สถานี`;
}
const ctlHTML = k => {
  if (k.on && !k.on(p)) return ''; const lock = S.on ? 'disabled' : '', cur = p[k.k];
  if (k.sel) return `<label class="ctl"><span>${k.n}</span><select id="c-${k.k}" data-sel="${k.k}" ${lock}>${k.o.map(([v, t]) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${sub(t)}</option>`).join('')}</select></label>`;
  if (k.o) return `<div class="ctl" role="group" aria-label="${k.n}"><span>${k.n}</span><div class="seg ${k.col ? 'col' : ''}">${k.o.map(([v, t], i) => `<button data-seg="${k.k}" data-i="${i}" aria-pressed="${v === cur}" ${lock}>${t}</button>`).join('')}</div></div>`;
  return `<label class="ctl"><span>${k.n} <output id="o-${k.k}">${cur.toFixed(k.d)} ${k.u}</output></span><input type="range" id="c-${k.k}" data-rng="${k.k}" min="${k.min}" max="${k.max}" step="${k.st}" value="${cur}" ${lock}></label>`;
};
const sub = t => t.replace(/([A-Za-z)])(\d+)/g, (_, a, n) => a + [...n].map(d => '₀₁₂₃₄₅₆₇₈₉'[d]).join(''));
function table() {
  const r = runs(); if (!r.length) return '<p class="mut">ยังไม่มีผล เริ่มทดลองแล้วระบบจะบันทึกให้</p>';
  return `<div class="scroll"><table><thead><tr><th>ครั้งที่</th>${st.cols.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${r.map((x, i) => `<tr><td>${i + 1}</td>${x.r.map(v => `<td>${fmt(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function renderPanel() {
  const a = document.activeElement?.dataset || {}, key = a.seg ? `[data-seg="${a.seg}"][data-i="${a.i}"]` : a.co ? `[data-co="${a.co}"][data-d="${a.d}"]` : a.ppe ? `[data-ppe="${a.ppe}"]` : null;
  $('#steps').innerHTML = STEPS.map((n, i) => `<button role="tab" data-step="${i}" aria-selected="${i === step}" ${open(i) ? '' : 'disabled'}>${n}</button>`).join('');
  const P = $('#panel'), pr = store.pred[st.id]; let h = '';
  if (step === 0) {
    h = `<p class="lead">${st.lead}</p><p><b>จุดประสงค์</b> ${st.goal}</p><p class="word">${st.word}</p>${st.word2 ? `<p class="word">${st.word2}</p>` : ''}${st.chem ? `<p class="word eq">${chem(st.chem)}</p>` : ''}
    <h3>ทำนายก่อนทดลอง</h3><p>${fmt(st.pre.q)}</p><div class="opts">${st.pre.o.map((o, i) => `<button data-pred="${i}" aria-pressed="${pr === i}">${fmt(o)}</button>`).join('')}</div>${pr != null ? '<p class="mut">บันทึกคำทำนายแล้ว ยังไม่เฉลย ไปดูจากผลการทดลองกัน</p><button class="main wide" data-step="1">ไปทดลอง</button>' : ''}`;
  } else if (step === 1) {
    const r = runs(), l = r[r.length - 1];
    h = (ready() ? '' : `<div id="ppe" class="note"><b>แต่งกายให้ปลอดภัยก่อน</b><p>แตะเพื่อสวมให้ครบ 3 อย่าง</p><div class="seg">${PPE.map((x, i) => `<button data-ppe="${i}" aria-pressed="${!!store.ppe[i]}">${store.ppe[i] ? '✓ ' : ''}${x}</button>`).join('')}</div></div>`)
      + st.ctl.map(ctlHTML).join('') + (st.panel ? `<div id="custom">${st.panel(p, S)}</div>` : '');
    if (st.judge && S.done) { const J = st.judge, o = J.o(p), c = J.a(p); h += `<div class="note"><b>${J.q}</b><div class="seg">${o.map((x, i) => `<button data-judge="${i}" ${S.judged === i && i !== c ? 'class="bad"' : ''} aria-pressed="${S.judged === i}" ${S.judged != null ? 'disabled' : ''}>${S.judged != null && i === c ? '✓ ' : S.judged === i ? '✗ ' : ''}${x}</button>`).join('')}</div>${S.judged != null ? `<p class="${S.judged === c ? 'y' : 'x'}">${S.judged === c ? '✓ ถูกต้อง' : '✗ ยังไม่ถูก'} · ${J.w(p)}</p>` : ''}</div>`; }
    if (st.chemF) h += `<p class="word eq">${chem(st.chemF(p))}</p>`;
    h += (st.graph ? `<h3>กราฟ</h3><canvas id="gr" role="img" aria-label="กราฟ ${st.graph.yl} กับ ${st.graph.xl}"></canvas>` : '') + `<h3>ตารางบันทึกผล</h3>${l && l.df > 1 ? `<p class="x">ครั้งล่าสุดเปลี่ยน ${l.df} ตัวแปรพร้อมกัน จึงบอกไม่ได้ว่าผลที่ต่างมาจากตัวแปรใด ลองเปลี่ยนทีละตัว</p>` : ''}${table()}<p class="mut">ค่าจากแบบจำลอง ไม่ใช่ผลวัดจริง</p>`
      + `<div class="row">${enough(st) ? '<button class="main" data-step="2">ไปสรุปผล</button>' : `<p class="todo">เป้าหมาย: ${st.needT}</p>`}${r.length ? '<button data-clear="1">ล้างตาราง</button>' : ''}</div>`
      + `<h3>ตัวแปรในการทดลอง</h3><dl><dt>ตัวแปรต้น</dt><dd>${st.vars[0]}</dd><dt>ตัวแปรตาม</dt><dd>${st.vars[1]}</dd><dt>ตัวแปรควบคุม</dt><dd>${st.vars[2]}</dd></dl>`;
  } else if (step === 2) {
    const c = st.pre.a; h = `<h3>เทียบกับที่ทำนาย</h3><p>${fmt(st.pre.q)}</p><dl><dt>ที่ทำนายไว้</dt><dd>${pr != null ? fmt(st.pre.o[pr]) : 'ยังไม่ได้ทำนาย'}</dd><dt>ผลที่ได้</dt><dd>${fmt(st.pre.o[c])}</dd></dl>${pr != null ? `<p class="${pr === c ? 'y' : 'x'}">${pr === c ? '✓ ตรงกับที่ทำนาย ลองอธิบายว่าเพราะอะไร' : '✗ ไม่ตรงกับที่ทำนาย ดูว่าผลใดในตารางทำให้เปลี่ยนความคิด'}</p>` : ''}
    <h3>สรุปหลักการ</h3><p>${fmt(st.ex)}</p><div class="note"><b>เข้าใจผิดบ่อย</b><p>${fmt(st.mis)}</p></div><h3>ใกล้ตัวเรา</h3><p>${fmt(st.life)}</p>${st.cond ? `<h3>เงื่อนไขของแบบจำลอง</h3><p>${fmt(st.cond)}</p>` : ''}${runs().length ? `<h3>ผลที่บันทึกไว้</h3>${table()}` : ''}<button class="main wide" data-step="3">ไปทดสอบความเข้าใจ</button>`;
  } else {
    const q = store.quiz[st.id] || [], i = STATIONS.indexOf(st), nx = STATIONS[i + 1];
    h = st.quiz.map((x, k) => { const m = q[k], sh = m != null || teacher; return `<div class="qz"><p><b>${k + 1}. ${fmt(x.q)}</b></p><div class="opts">${x.o.map(([t, w], j) => `<button data-q="${k}" data-j="${j}" ${sh && m === j && j !== x.a ? 'class="bad"' : ''} aria-pressed="${m === j}" ${sh ? 'disabled' : ''}>${sh ? (j === x.a ? '✓ ' : m === j ? '✗ ' : '') : ''}${fmt(t)}${sh ? `<small>${fmt(w)}</small>` : ''}</button>`).join('')}</div></div>`; }).join('');
    if (quizDone(st)) h += `<p class="score">ได้ ${st.quiz.filter((x, k) => q[k] === x.a).length} จาก ${st.quiz.length} คะแนน</p><div class="row">${nx ? `<a class="btn main" href="#${nx.id}">สถานีต่อไป: ${nx.name}</a>` : ''}<button data-again="1">ทำข้อสอบใหม่</button></div>`;
    h += `<h3>ส่งผลให้ครู</h3><p class="mut">ผลไม่ส่งถึงครูเอง ให้คัดลอกไปส่งตามช่องทางที่ครูบอก ใส่เฉพาะเลขที่ ไม่ต้องใส่ชื่อ</p><div class="row"><label>ชั้นและเลขที่ <input id="no" maxlength="20" autocomplete="off" value="${store.no.replace(/[&<>"]/g, '')}"></label><button data-copy="1">คัดลอกสรุปผลทุกสถานี</button></div><textarea id="out" hidden readonly aria-label="สรุปผลสำหรับคัดลอก"></textarea>`;
  }
  P.innerHTML = h; if (key) document.querySelector(key)?.focus(); actSig = ''; drawGraph();
}
function summary() {
  const L = ['สรุปผลแล็บปฏิกิริยาเคมี ม.3', 'ชั้นและเลขที่: ' + (store.no || '-')];
  for (const s of STATIONS) { const r = store.runs[s.id] || [], q = store.quiz[s.id] || [], pr = store.pred[s.id]; if (!r.length && pr == null) continue; L.push('', `[${s.name}]`); if (pr != null) L.push(`ทำนาย: ${plain(s.pre.o[pr])} (${pr === s.pre.a ? 'ตรง' : 'ไม่ตรง'}กับผล)`); r.forEach((x, i) => L.push(`ครั้งที่ ${i + 1}: ` + x.r.map((v, k) => `${s.cols[k]} ${plain(v)}`).join(' | '))); if (quizDone(s)) L.push(`คะแนนทดสอบ ${s.quiz.filter((x, k) => q[k] === x.a).length}/${s.quiz.length}`); }
  return L.join('\n');
}
const GC = ['#4fd8c0', '#ff8a9a', '#9ab8ff', '#e6d27a', '#c79bf0', '#8fdc7a'];
function drawGraph() {
  const cv = $('#gr'); if (!cv || !st.graph) return; const G = st.graph, W = cv.clientWidth, H = 210, D = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(W * D)) { cv.width = Math.round(W * D); cv.height = H * D; } const g = cv.getContext('2d'); g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H);
  const L = 40, B = 40, X = v => L + v / G.x * (W - L - 12), Y = v => 26 + (H - B - 26) * (1 - (v - G.y0) / (G.y1 - G.y0)); g.font = '13px Sarabun,sans-serif'; g.lineWidth = 1; g.fillStyle = '#a9bfc3'; g.textAlign = 'right'; g.textBaseline = 'middle';
  for (let v = Math.ceil(G.y0 / G.yt) * G.yt; v <= G.y1; v += G.yt) { g.strokeStyle = '#24363b'; g.beginPath(); g.moveTo(L, Y(v)); g.lineTo(W - 12, Y(v)); g.stroke(); g.fillText(v, L - 7, Y(v)); } g.textAlign = 'center'; for (let i = 0; i <= 4; i++) g.fillText(G.x * i / 4, X(G.x * i / 4), H - B + 13); g.fillText(G.xl, (L + W) / 2, H - 9); g.textAlign = 'left'; g.fillText(G.yl, 6, 10);
  const line = (q, to, col, w, dash) => { g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); const d = G.step || G.x / 120; for (let x = 0, i = 0; x <= to + 1e-6; x += d, i++) { const y = clamp(G.f(q, x), G.y0, G.y1); i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)); } g.stroke(); g.setLineDash([]); };
  const r = runs(); if (G.live) { line(p, S.v / 10, GC[0], 2.6); r.forEach(x => { if (G.same.every(k => x.p[k] === p[k])) { g.fillStyle = GC[1]; g.beginPath(); g.arc(X(x.v / 10), Y(x.ph), 4.5, 0, 7); g.fill(); } }); return; }
  const base = Math.max(0, r.length - 6); r.slice(-6).forEach((x, i) => { const col = GC[(base + i) % 6], e = clamp(G.f(x.p, G.x), G.y0, G.y1); line(x.p, G.x, col, 2, i % 2 ? [6, 4] : null); g.fillStyle = col; g.textAlign = 'center'; g.font = '700 13px Sarabun,sans-serif'; const lx = G.x * (.55 + .07 * i); g.fillText(base + i + 1, X(lx), Y(clamp(G.f(x.p, lx), G.y0, G.y1)) - 9); });
  if (S.on) line(p, G.x * (G.t ? G.t(S) : prog(S, st.dur)), '#ffffff', 2.6);
}
function setStep(i) { if (!open(i)) return; step = i; renderPanel(); $('#panel').scrollTop = 0; }
function show() {
  const id = location.hash.slice(1); st = STATIONS.find(s => s.id === id) || st || STATIONS[0]; if (id && st.id !== id) st = STATIONS[0]; p = { ...st.p, ...(store.p[st.id] || {}) }; step = store.pred[st.id] == null ? 0 : quizDone(st) ? 3 : 1; if (!open(step)) step = 0;
  $('#title').textContent = st.name; $('#msg').innerHTML = ''; fresh(); renderNav(); renderPanel(); const a = document.querySelector('#nav [aria-current]'), n = $('#nav'); if (a && n.scrollWidth > n.clientWidth) n.scrollLeft = a.offsetLeft - 20; if (matchMedia('(max-width:1099px)').matches) scrollTo(0, 0);
}
const setP = (k, v) => { p[k] = v; store.p[st.id] = { ...p }; save(); if (!st.ctl.find(x => x.k === k).keep) fresh(); };
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.act != null) { const a = acts()[d.act]; if (a && !a.off) { a.f(); actSig = ''; if (st.acts) drawGraph(); } }
  else if (d.step != null) setStep(+d.step);
  else if (d.pred != null) { store.pred[st.id] = +d.pred; save(); renderPanel(); }
  else if (d.seg) { setP(d.seg, st.ctl.find(k => k.k === d.seg).o[d.i][0]); renderPanel(); }
  else if (d.ppe != null) { store.ppe[d.ppe] = !store.ppe[d.ppe]; save(); renderPanel(); }
  else if (d.co != null) { const i = +d.co; S.co[i] = clamp(S.co[i] + +d.d, 1, 8); S.done = false; renderPanel(); }
  else if (d.judge != null) { S.judged = +d.judge; record(S.judged === st.judge.a(p)); }
  else if (d.q != null) { const q = store.quiz[st.id] || (store.quiz[st.id] = []); q[d.q] = +d.j; save(); renderNav(); renderPanel(); }
  else if (d.again) { store.quiz[st.id] = []; save(); renderNav(); renderPanel(); }
  else if (d.clear) { store.runs[st.id] = []; save(); fresh(); renderNav(); renderPanel(); }
  else if (d.copy) { const t = summary(), o = $('#out'), show = () => { o.hidden = false; o.value = t; o.focus(); o.select(); say('คัดลอกอัตโนมัติไม่ได้ ให้คัดลอกจากกล่องข้อความแทน'); }; navigator.clipboard ? navigator.clipboard.writeText(t).then(() => say('คัดลอกสรุปผลแล้ว', 'y'), show) : show(); }
  else if (b.id === 'teacher') { teacher = !teacher; b.setAttribute('aria-pressed', teacher); if (!open(step)) step = 0; renderPanel(); }
  else if (b.id === 'full') { const f = $('#stage'); document.fullscreenElement ? document.exitFullscreen() : f.requestFullscreen?.().catch(() => { }); }
});
document.addEventListener('input', e => { const t = e.target; if (t.dataset.rng) { const k = st.ctl.find(x => x.k === t.dataset.rng); const was = S.done; setP(k.k, +t.value); $('#o-' + k.k).textContent = (+t.value).toFixed(k.d) + ' ' + k.u; if (was && st.judge) renderPanel(); } else if (t.dataset.sel) { setP(t.dataset.sel, +t.value); renderPanel(); } else if (t.id === 'no') { store.no = t.value; save(); } });
document.addEventListener('keydown', e => { if (e.target.matches('[role=tab]') && /Arrow(Left|Right)/.test(e.key)) { const n = [...document.querySelectorAll('[role=tab]:not(:disabled)')], i = n.indexOf(e.target) + (e.key === 'ArrowRight' ? 1 : -1); if (n[i]) { const k = n[i].dataset.step; setStep(+k); document.querySelector(`[role=tab][data-step="${k}"]`).focus(); } } });
addEventListener('hashchange', show);
const still = matchMedia('(prefers-reduced-motion:reduce)');
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; if (document.hidden) return requestAnimationFrame(frame); T += dt * (still.matches ? .15 : 1);
  if (S.on) { S.t += dt; if (S.t >= (st.dur || .1)) finish(); else if (st.graph) drawGraph(); }
  const cv = $('#cv'), W = cv.clientWidth, H = cv.clientHeight, D = Math.min(2, devicePixelRatio || 1); if (W && H) {
    if (cv.width !== Math.round(W * D) || cv.height !== Math.round(H * D)) { cv.width = Math.round(W * D); cv.height = Math.round(H * D); }
    c = cv.getContext('2d'); U = Math.min(W / 490, H / (st.tall ? 430 : 372)); const oy = H / 2 + (st.tall ? 38 : 18) * U; c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, W, H); c.setTransform(D * U, 0, 0, D * U, D * W / 2, D * oy); c.lineCap = 'butt'; c.lineJoin = 'round'; bench(); st.draw(p, S); drawLabels([-W / 2 / U, W / 2 / U], [-oy / U, (H - oy) / U]);
  }
  renderReads(); renderActs(); requestAnimationFrame(frame);
}
new ResizeObserver(() => drawGraph()).observe($('#panel'));
const hot = window.claude?.hot; hot?.snapshot?.(() => store);
const boot = d => { if (d && d.pred) store = { ...store, ...d }; show(); requestAnimationFrame(frame); }; hot?.ready ? hot.ready(boot) : boot(hot?.data);
document.fonts?.ready.then(() => drawGraph());
