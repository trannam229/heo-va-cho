// node test/voice.test.mjs  -> every line the game speaks has a recording, and the recordings do not overlap
import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
import { CLIPS } from '../js/voice.js'; import { HOLES, SONGS, buildDance } from '../js/dance.js'; import { PARTY } from '../js/party/list.js'; import { CALL } from '../js/party/chim.js';
const HEROES = ['Bé Mận', 'Cộc', 'Voi Đôn', 'Gấu Trăng', 'Công chúa'];
const src = readFileSync(new URL('../js/game.js', import.meta.url), 'utf8'), need = new Set(Object.values(HOLES));
for (const [, args] of src.matchAll(/\bsay\(([^$]*?)\);/g)) for (const [, s] of args.matchAll(/vi`([^`]*)`/g)) need.add(s);
for (const [, s] of src.match(/const CUE = .*/)[0].matchAll(/\[vi`([^`]+)`/g)) need.add(s);
const most = Math.max(...Object.values(SONGS).map((s) => buildDance(s).reduce((a, n) => a + n.hits.length, 0))); for (let k = 10; k <= most; k += 10) need.add(`${k} động tác liền!`);
// the village games: names and calls must be recorded; the news on screen is spoken whenever a recording of exactly that text exists
const party = readdirSync(new URL('../js/party/', import.meta.url)).map((f) => readFileSync(new URL('../js/party/' + f, import.meta.url), 'utf8')).join('\n'); for (const g of Object.values(PARTY)) if (!g.fine) need.add(g.name); /* the sports games have no recordings yet (tools/voice.py): their names are only on screen */ for (const s of Object.values(CALL)) need.add(s);
for (const [, s] of party.matchAll(/kit\.say\(vi`([^`]+)`\)/g)) need.add(s); for (const s in CLIPS) if (party.includes(`vi\`${s}\``) || HEROES.some((n) => s === `${n} thắng!` || s === `${n} về đích!`) || ['Búa đập kéo!', 'Kéo cắt bao!', 'Bao bọc búa!'].includes(s)) need.add(s);
assert(need.size > 30, 'the search found the lines'); for (const s of need) assert(CLIPS[s], `no recording of "${s}"`); for (const s in CLIPS) assert(need.has(s), `never spoken: "${s}"`);
const { CLIPS: ENGLISH } = await import('../js/voice-en.js'), { spoken } = await import('../tools/spoken.mjs'), say = Object.values(spoken); for (const s of say) assert(ENGLISH[s], `no English recording of "${s}": tools/voice_en.py`); for (const s in ENGLISH) assert(say.includes(s), `never spoken in English: "${s}"`);
for (const clips of [CLIPS, ENGLISH]) { let end = 0; for (const [s, [at, len]] of Object.entries(clips)) { assert(at >= end && len > 0.15 && len < 2, s); end = at + len; } }
console.log('voice tests passed');
