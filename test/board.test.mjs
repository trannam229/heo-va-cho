// node test/board.test.mjs
process.env.TZ = 'Asia/Ho_Chi_Minh';
const { since, top, rank, prune, parse, SIZE } = await import('../js/board.js'); const { default: assert } = await import('node:assert/strict');
const at = (s) => +new Date(s), now = at('2026-12-24T20:00'); // a Thursday
assert.equal(since('day', now), at('2026-12-24T00:00')); assert.equal(since('week', now), at('2026-12-21T00:00')); assert.equal(since('all', now), -Infinity);
assert.equal(since('week', at('2026-12-27T23:59')), at('2026-12-21T00:00'), 'Sunday still belongs to the week that began on Monday'); assert.equal(since('week', at('2026-12-28T00:00')), at('2026-12-28T00:00'), 'Monday starts a new one'); assert.equal(since('week', at('2027-01-01T09:00')), at('2026-12-28T00:00'), 'across New Year');
const e = (v, t, m = 'cho') => ({ m, v, n: 'A', h: 0, t: at(t) }), today = e(500, '2026-12-24T00:00'), monday = e(700, '2026-12-21T08:00'), old = e(900, '2026-12-20T23:59'), race = e(-77.8, '2026-12-24T09:00', 'flags'), slow = e(-90, '2026-12-24T08:00', 'flags'), list = [today, monday, old, slow, race];
const has = (p, m = 'cho') => top(list, m, p, now).map((x) => x.v);
assert.deepEqual(has('day'), [500]); assert.deepEqual(has('week'), [700, 500]); assert.deepEqual(has('all'), [900, 700, 500]); assert.deepEqual(has('day', 'flags'), [-77.8, -90], 'the faster race wins');
assert.deepEqual(['day', 'week', 'all'].map((p) => rank(list, today, p, now)), [1, 2, 3]);
const late = e(500, '2026-12-24T10:00'); assert.equal(rank([late, today], late, 'day', now), 2, 'first to a score keeps the place');
const many = [...Array.from({ length: 40 }, (_, i) => e(1000 + i, '2026-11-01T10:00')), ...Array.from({ length: 15 }, (_, i) => e(100 + i, '2026-12-22T10:00')), ...Array.from({ length: 15 }, (_, i) => e(i + 1, '2026-12-24T10:00'))], kept = prune(many, now);
assert.equal(kept.length, SIZE * 3); for (const p of ['day', 'week', 'all']) assert.deepEqual(top(kept, 'cho', p, now), top(many, 'cho', p, now), 'pruning never changes a table');
for (const bad of [null, '', '{', '{}', '[null,1,{"m":"cho"}]', '[{"m":"cho","v":"9","n":"A","t":1}]']) assert.deepEqual(parse(bad), []); assert.equal(parse(JSON.stringify([{ ...today, n: 'x'.repeat(99) }]))[0].n.length, 16);
console.log('board tests passed');
