// สร้าง 2 ฉบับ: ../index.html (นักเรียน ไม่มีโหมดครู) และ dist/teacher.html (ครู ไม่ขึ้น GitHub)
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url);
const read = p => readFileSync(new URL(p, here));
for (const teacher of [false, true]) {
const out = await build({ define: { __TEACHER__: String(teacher) }, entryPoints: [new URL('main.js', here).pathname], bundle: true, minify: true, format: 'iife', target: 'es2019', write: false, legalComments: 'none' });
const js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const range = { thai: 'U+0E00-0E7F,U+200B-200D,U+25CC', latin: 'U+0000-00FF,U+2000-206F,U+2212,U+2215' };
const fonts = [400, 700].flatMap(w => Object.keys(range).map(s =>
  `@font-face{font-family:Sarabun;font-weight:${w};src:url(data:font/woff2;base64,${read(`../../../fonts/sarabun-${s}-${w}-normal.woff2`).toString('base64')}) format("woff2");unicode-range:${range[s]}}`)).join('');
const html = read('page.html').toString()
  .replace('<!--TEACHER-->', teacher ? '<button id="teacher" aria-pressed="true">โหมดครู</button>' : '')
  .replace(/(พลังงาน ม\.4)<\/title>/, teacher ? '$1 (ฉบับครู)</title>' : '$1</title>')
  .replace('/*FONTS*/', () => fonts).replace('/*CSS*/', () => read('style.css').toString())
  .replace('/*JS*/', () => '/* three.js (c) three.js authors, MIT License */' + js);
mkdirSync(new URL('dist', here), { recursive: true });
writeFileSync(new URL(teacher ? 'dist/teacher.html' : '../index.html', here), html);
console.log(teacher ? 'teacher.html' : 'index.html', Math.round(html.length / 1024), 'KB');
}
