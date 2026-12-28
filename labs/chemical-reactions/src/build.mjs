// รวมเป็นไฟล์เดียว 2 ฉบับ: ../index.html (นักเรียน) และ dist/teacher.html (ครู ไม่ขึ้น GitHub เพราะ repo เป็นสาธารณะ)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url), read = p => readFileSync(new URL(p, here));
const range = { thai: 'U+0E00-0E7F,U+200B-200D,U+25CC', latin: 'U+0000-00FF,U+2000-206F,U+2212,U+2215' };
const fonts = [400, 700].flatMap(w => Object.keys(range).map(s => `@font-face{font-family:Sarabun;font-weight:${w};src:url(data:font/woff2;base64,${read(`../../../fonts/sarabun-${s}-${w}-normal.woff2`).toString('base64')}) format("woff2");unicode-range:${range[s]}}`)).join('\n');
const code = ['models.js', 'iso.js', 'stations.js', 'main.js'].map(f => read(f).toString()).join('\n');
mkdirSync(new URL('dist', here), { recursive: true });
for (const t of [false, true]) {
  const html = read('page.html').toString().replace('<!--TEACHER-->', t ? '<button id="teacher" aria-pressed="true">โหมดครู</button>' : '').replace(/<title>(.*?)<\/title>/, t ? '<title>$1 (ฉบับครู)</title>' : '<title>$1</title>')
    .replace('/*FONTS*/', () => fonts).replace('/*CSS*/', () => read('style.css').toString()).replace('/*JS*/', () => `{\nconst TEACHER = ${t};\n${code}\n}`);
  writeFileSync(new URL(t ? 'dist/teacher.html' : '../index.html', here), html); console.log(t ? 'teacher.html' : 'index.html', Math.round(html.length / 1024), 'KB');
}
