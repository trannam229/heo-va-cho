// What the English voice says: { Vietnamese line: English line }, for every line recorded in js/voice.js.  node tools/spoken.mjs  prints it for tools/voice_en.py; test/voice.test.mjs checks it.
import '../js/en.js'; import { CLIPS } from '../js/voice.js'; import { fill } from '../js/lang.js';
const EN = globalThis.EN, shapes = Object.keys(EN).filter((k) => /^[^{]*\{0\}[^{]+$/.test(k)).map((k) => [new RegExp('^' + k.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace('{0}', '(.+)') + '$'), k]).sort((a, b) => b[1].length - a[1].length);
export const spoken = Object.fromEntries(Object.keys(CLIPS).map((s) => { if (EN[s]) return [s, EN[s]]; for (const [re, k] of shapes) { const m = re.exec(s); if (m && (EN[m[1]] || /^\d+$/.test(m[1]))) return [s, fill(EN[k], [EN[m[1]] ?? m[1]])]; }
  const words = s.slice(0, -1).toLowerCase().split(' ').map((w) => EN[w]); if (words.every(Boolean)) return [s, words.join(' ').replace(/^./, (c) => c.toUpperCase()) + '!']; // "Búa đập kéo!" is put together in oan-view.js
  throw new Error('no English for the spoken line: ' + s); }));
if (process.argv[1] === import.meta.filename) console.log(JSON.stringify(spoken));
