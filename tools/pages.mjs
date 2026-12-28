// Makes the English pages from the Vietnamese ones and js/en.js:  node tools/pages.mjs
// Every text between two tags, every label and the head are looked up whole; a Vietnamese text without English stops the tool. test/lang.test.mjs checks that the pages are up to date.
import { readFileSync, writeFileSync } from 'node:fs'; import '../js/en.js';
const VI = /[àáâãèéêìíòóôõùúýăđĩũơưÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚÝĂĐĨŨƠƯ\u1ea0-\u1ef9]/, file = (f) => new URL('../' + f, import.meta.url);
export const PAGES = { 'vi.html': 'en.html', 'cung-vi.html': 'cung-en.html' };
export function english(html) {
  const say = (s) => { const k = s.trim(); if (globalThis.EN[k]) return s.replace(k, () => globalThis.EN[k].replaceAll('"', '&quot;')); if (VI.test(k)) throw new Error('no English for: ' + k); return s; };
  return html.split(/(<style>[^]*?<\/style>|<!--[^]*?-->)/).map((part, i) => (i % 2 ? part : part.replace(/>([^<>]+)</g, (_, s) => `>${say(s)}<`).replace(/\b(content|alt|aria-label|placeholder)="([^"]*)"/g, (_, a, s) => `${a}="${say(s)}"`).replace(/textContent='([^']*)'/g, (_, s) => `textContent='${say(s)}'`))).join('')
    .replace('<html lang="vi">', '<html lang="en">').replace('content="vi_VN"', 'content="@"').replace('content="en_US"', 'content="vi_VN"').replace('content="@"', 'content="en_US"') // og:locale and its alternate change places
    .replace(/(<link rel="canonical" href="[^"]*|<meta property="og:url" content="[^"]*)lang=vi"/g, '$1lang=en"').replace('href="?lang=en" hreflang="en" lang="en"', 'href="?lang=vi" hreflang="vi" lang="vi"')
    .replace('/og-vi.jpg"', '/og-en.jpg"').replace('/og-cung.jpg"', '/og-cung-en.jpg"').replace('<script type="module" src="js/', '<script type="module" src="js/en.js"></script>\n<script type="module" src="js/');
}
if (process.argv[1] === import.meta.filename) for (const [from, to] of Object.entries(PAGES)) { writeFileSync(file(to), english(readFileSync(file(from), 'utf8')).replace('<!DOCTYPE html>', `<!DOCTYPE html>\n<!-- Made by tools/pages.mjs from ${from}. Do not edit. -->`)); console.log(to); }
