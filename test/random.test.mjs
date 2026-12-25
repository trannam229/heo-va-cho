import assert from 'node:assert/strict';
import { mark, next } from '../js/random.js';
const pool = [...'abcdefgh']; let last = 'a'; mark(last);
for (let round = 0; round < 50; round++) { const seen = new Set(round ? [] : ['a']); while (seen.size < pool.length - (round ? 1 : 0)) { const id = next(pool); assert.ok(pool.includes(id)); assert.notEqual(id, last, 'never the same game twice in a row'); assert.ok(!seen.has(id), 'nothing comes back before everything has been played'); seen.add(id); mark((last = id)); } }
mark('z'); assert.ok(['a', 'b'].includes(next(['a', 'b'])), 'a game outside the pool does not matter');
console.log('random ok');
