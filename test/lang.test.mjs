// node test/lang.test.mjs  -> every Vietnamese text has an English one with the same values in it, and the English pages are up to date
import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const root = new URL('..', import.meta.url), read = (f) => readFileSync(new URL(f, root), 'utf8'), VI = /[àáâãèéêìíòóôõùúýăđĩũơưÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚÝĂĐĨŨƠƯ\u1ea0-\u1ef9]/;
// the texts of vi`...` in a source, values as {0}, {1}…; a value can hold another vi`...`
export function texts(src) {
  const out = [], quasi = (i, tagged) => { let key = '', n = 0; for (; src[i] !== '`'; i++) { if (src[i] === '\\') key += src[++i]; else if (src.startsWith('${', i)) { key += `{${n++}}`; i = code(i + 2, '}'); } else key += src[i]; } if (tagged) out.push(key); return i; };
  const code = (i, end) => { for (; i < src.length && src[i] !== end; i++) { const c = src[i]; if (c === '/' && src[i + 1] === '/' && src[i - 1] !== ':') i = src.indexOf('\n', i); else if (c === "'" || c === '"') { while (src[++i] !== c) if (src[i] === '\\') i++; } else if (c === '`') i = quasi(i + 1, /\bvi$/.test(src.slice(Math.max(0, i - 3), i))); else if (c === '{') i = code(i + 1, '}'); } return i; };
  for (const m of src.matchAll(/\bvi`/g)) quasi(m.index + 3, true); return out;
}
const files = ['js', 'js/party'].flatMap((d) => readdirSync(new URL(d, root)).filter((f) => f.endsWith('.js')).map((f) => `${d}/${f}`)).filter((f) => !['js/lang.js', 'js/en.js', 'js/voice.js', 'js/voice-en.js'].includes(f)), need = new Map();
for (const f of files) for (const k of texts(read(f))) need.set(k, f);
const { SLIDES } = await import('../js/slides.js'); for (const { note, slides } of Object.values(SLIDES)) { need.set(note, 'js/slides.js'); for (const s of slides) for (const k of [s.cam, s.key, s.tap, s.two?.cam, s.two?.key]) if (k) need.set(k, 'js/slides.js'); }
if (process.argv.includes('list')) { console.log(JSON.stringify([...need])); process.exit(); }
await import('../js/en.js'); const EN = globalThis.EN, slots = (s) => [...new Set([...s.matchAll(/\{(\d)/g)].map((m) => m[1]))].sort().join();
assert(need.size > 1000, 'the search found the texts'); for (const [k, f] of need) { assert(EN[k], `${f}: no English for "${k}"`); assert.equal(slots(EN[k]), slots(k), `the values in "${k}"`); }
for (const [k, v] of Object.entries(EN)) if (k !== 'English') { assert(!VI.test(v), `still Vietnamese: "${v}"`); assert.equal(/^\s*/.exec(k)[0] + /\s*$/.exec(k)[0], /^\s*/.exec(v)[0] + /\s*$/.exec(v)[0], `the spaces around "${k}"`); }
const { PAGES, english } = await import('../tools/pages.mjs'), pages = Object.keys(PAGES).map(read).join(''); for (const k in EN) assert(need.has(k) || pages.includes(k), `used nowhere: "${k}"`);
for (const [from, to] of Object.entries(PAGES)) assert.equal(read(to).replace(/<!-- Made by .*?-->\n/, ''), english(read(from)), `${to} is old: node tools/pages.mjs`);
// a Vietnamese text that is not in vi`...` would stay Vietnamese in English
for (const f of files) if (f !== 'js/slides.js') { let src = read(f).replace(/\/\*[^]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, ''); for (const part of texts(src).flatMap((k) => k.split(/\{\d\}/)).sort((a, b) => b.length - a.length)) src = src.replaceAll(part, ''); const left = VI.exec(src); assert(!left, `${f}: not translated: …${src.slice(left?.index - 40, left?.index + 40)}…`); }
const { vi, fill } = await import(fileURLToPath(new URL('js/lang.js', root))); assert.equal(vi`${1} vòng liền`, '1 rings in a row'); assert.equal(vi`${2} cổng`, '2 gates'); assert.equal(vi`${1} cổng`, '1 gate'); assert.equal(vi('Hòa rồi!'), "It's a draw!"); assert.equal(fill('{1} {0}', ['a', 'b']), 'b a');
// who gets which page: the rules of vercel.json, as serve.mjs reads them too
const { route } = await import('../tools/route.mjs');
for (const [url, page] of [['/', '/vi.html'], ['/?lang=vi', '/vi.html'], ['/?lang=en', '/en.html'], ['/?lang=fr', '/vi.html'], ['/cung.html', '/cung-vi.html'], ['/cung.html?lang=vi', '/cung-vi.html'], ['/cung.html?lang=en', '/cung-en.html'], ['/js/game.js', '/js/game.js']]) assert.equal(route(new URL(url, 'http://x')), page, url);
// the funny names for new players fit on the board in both languages and come through the server unchanged
const { clean } = await import('../api/_board.mjs'), names = texts(/NAMES = \[.*?\]/.exec(read('js/hello.js'))[0]).flatMap((n) => [n, EN[n]]); assert(names.length > 40); assert.equal(new Set(names).size, names.length); for (const n of names) assert.equal(clean({ m: 'cho', v: 5000, n, h: 0, id: '00000000-0000-4000-8000-000000000001', pid: '00000000-0000-4000-8000-000000000002' }).n, n);
console.log('language tests passed');
