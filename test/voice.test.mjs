// node test/voice.test.mjs  -> every line the game speaks has a recording, and the recordings do not overlap
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { CLIPS } from '../js/voice.js'; import { HOLES, SONGS, buildDance } from '../js/dance.js';
const src = readFileSync(new URL('../js/game.js', import.meta.url), 'utf8'), need = new Set(Object.values(HOLES));
for (const [, args] of src.matchAll(/\bsay\(([^`]*?)\);/g)) for (const [, s] of args.matchAll(/'([^']*)'/g)) if (s && s !== 'dance') need.add(s);
for (const [, s] of src.match(/const CUE = .*/)[0].matchAll(/\['([^']+)'/g)) need.add(s);
const most = Math.max(...Object.values(SONGS).map((s) => buildDance(s).reduce((a, n) => a + n.hits.length, 0))); for (let k = 10; k <= most; k += 10) need.add(`${k} động tác liền!`);
assert(need.size > 30, 'the search found the lines'); for (const s of need) assert(CLIPS[s], `no recording of "${s}"`); for (const s in CLIPS) assert(need.has(s), `never spoken: "${s}"`);
let end = 0; for (const [s, [at, len]] of Object.entries(CLIPS)) { assert(at >= end && len > 0.15 && len < 2, s); end = at + len; }
console.log('voice tests passed');
