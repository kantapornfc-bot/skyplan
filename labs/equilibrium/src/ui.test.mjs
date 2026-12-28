// ทดสอบหน้าเว็บจริง: node ui.test.mjs <student|teacher> <กว้าง> <สูง> [โฟลเดอร์เก็บภาพ]
import { createRequire } from 'node:module';
const { chromium } = createRequire('/')('playwright');
const [who, w, h, shots] = process.argv.slice(2), teacher = who === 'teacher';
const file = new URL(teacher ? 'dist/teacher.html' : '../index.html', import.meta.url).href;
let n = 0, bad = 0; const ok = (name, c) => { n++; if (!c) { bad++; console.log('ไม่ผ่าน', who, w, name); } };
const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: +w, height: +h }, hasTouch: +w < 900 });
pg.on('pageerror', e => ok('error ' + e.message, false)); pg.on('console', m => m.type() === 'error' && ok('console ' + m.text(), false)); pg.on('request', r => /^(file|data|blob):/.test(r.url()) || ok('โหลดจากเน็ต ' + r.url(), false));
pg.setDefaultTimeout(8000); await pg.goto(file); await pg.waitForTimeout(400);
const tab = i => pg.click(`[data-t="${i}"]`), text = s => pg.textContent(s), wide = async t => ok('ล้นจอ ' + t, await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
const set = o => pg.evaluate(o => { for (const k in o) { const e = document.querySelector(`[data-v=${k}]`); e.value = o[k]; e.dispatchEvent(new Event('input', { bubbles: true })); } }, o);
const run = async (id = '#go') => { await pg.click(id); await pg.waitForFunction(() => /อีกครั้ง/.test(document.querySelector('#go').textContent), null, { timeout: 20000 }); };
ok('โหมดครู', (await pg.$$('#teacher')).length === (teacher ? 1 : 0));
const EX = { s1: ['1', [{ m1: 2, m2: 2, push: 1 }]], s2: ['2', [{ m: 1, tilt: 1 }, { m: 3, tilt: 1 }]], s3: ['0', [{ al: 60, be: 60 }, { al: 30, be: 30 }]], s4: ['2', [{ tap: 13 }]], s5: ['1', [{ h: .1, F: 20 }, { h: .4 }]], s6: ['0', [{ x: 1 }, { x: 3.5 }]], s7: ['1', [{ th: 30 }, { th: 60 }]] };
const MSG = { s1: 'ความเร็วคงตัว', s2: '21.8°', s3: '19.60 N', s4: 'คานไม่หมุน', s5: 'ล้มที่ F = 4.90', s6: 'บันได', s7: 'สมดุล' };
for (const id in EX) {
  await tab(0); await pg.click(`[data-set=${id}]`); await wide(id + ' เลือก');
  if (!teacher) { await tab(2); ok(id + ' ล็อกก่อนทำนาย', await pg.isDisabled('#go')); ok(id + ' ไม่เฉลยแรง', (await pg.$$('#tags b, .hb')).length === 0); }
  await tab(1); ok(id + ' เฉลยเฉพาะครู', /เฉลย \(โหมดครู\)/.test(await text('#panel')) === teacher); await pg.click(`[data-pred="${EX[id][0]}"]`); await wide(id + ' ทำนาย');
  await tab(2); ok(id + ' ปล่อยได้', await pg.isEnabled('#go')); ok(id + ' ยังไม่เฉลย', !/คุณทำนายว่า/.test(await text('#panel')));
  for (const { push, tilt, tap, ...v } of EX[id][1]) {
    await set(v); if (push) await pg.check('#push');
    if (tap) { // แตะที่คานในภาพ ตำแหน่ง 0.60 m
      let hit = false;
      for (let x = .55; x < 1 && !hit; x += .012) { const r = await pg.locator('#cv').boundingBox(); await pg.mouse.click(r.x + r.width * x, r.y + r.height * .5); const s = await text('.pos span'); if (/ขวา 0\.60 m1 kg/.test(s)) hit = true; else await pg.click('#unload'); }
      ok('แตะคานแล้วเพิ่มตุ้ม', hit); await pg.click('#unload'); for (let k = 0; k < 9; k++) await pg.click('[data-mv="-1"]'); await pg.click('[data-kg="1"]'); await pg.click('[data-kg="1"]'); for (let k = 0; k < 9; k++) await pg.click('[data-mv="1"]'); await pg.click('[data-kg="1"]');
    }
    await run(tilt ? '#tilt' : '#go');
  }
  ok(id + ' ข้อความผล ' + await text('#msg'), (await text('#msg')).includes(MSG[id])); ok(id + ' เทียบคำทำนาย', /✓ ถูกต้อง.*คุณทำนายว่า/.test(await text('#panel'))); await wide(id + ' ทดลอง');
  if (shots) await pg.screenshot({ path: `${shots}/${who}-${w}-${id}.png`, fullPage: +w < 900 });
  await tab(3); await pg.fill('#ans', '99999'); await pg.click('#chk'); ok(id + ' ผิด', /ยังไม่ถูก/.test(await text('#panel'))); await pg.click('#chk'); if (!teacher) await pg.click('#sol');
  const last = (await pg.$$eval('#panel h3 ~ p', e => e.map(x => x.textContent))).filter(t => /=/.test(t)).pop(), a = last.match(/(?:= )?(\d+\.\d\d)(?!.*\d\.\d\d)/)[1];
  await pg.fill('#ans', a); await pg.click('#chk'); ok(id + ' คำนวณถูก ' + last, /✓ ถูกต้อง/.test(await text('#panel'))); await wide(id + ' คำนวณ');
  await pg.click('#use'); ok(id + ' ใช้ค่าบนโต๊ะ', /โจทย์/.test(await text('#msg'))); await pg.click('#reset'); await pg.click('#clear'); ok(id + ' ล้างตาราง', /ยังไม่มีผล/.test(await text('#panel')));
}
await tab(4); for (const [i, a] of [1, 2, 0, 1, 2].entries()) await pg.click(`[data-q="${i}"][data-a="${a}"]`); ok('ควิซถูกครบ', (await pg.$$('#panel .ok')).length === 5); await pg.click('#copy'); await pg.waitForTimeout(100); await wide('สรุป');
if (teacher) { await pg.click('#teacher'); await tab(1); ok('ปิดโหมดครู', !/เฉลย \(โหมดครู\)/.test(await text('#panel'))); }
await b.close(); console.log({ who, w: +w, n, bad }); process.exit(bad ? 1 : 0);
