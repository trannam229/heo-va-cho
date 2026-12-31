// node test/scores.test.mjs  -> the real API handlers against a tiny Redis in memory
import assert from 'node:assert/strict';
import { clean, keys, table } from '../api/_board.mjs';
import { GET, POST } from '../api/scores.mjs';
const Z = new Map(), H = new Map(), N = new Map(); let down = false;
const asc = (k) => [...(Z.get(k) ?? [])].sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1));
const RUN = { INCR: (k) => (N.set(k, (N.get(k) ?? 0) + 1), N.get(k)), EXPIRE: () => 1, HSET: (k, f, v) => (H.set(k + f, v), 1), HMGET: (k, ...f) => f.map((x) => H.get(k + x) ?? null), ZADD: (k, v, m) => (Z.has(k) || Z.set(k, new Map()), Z.get(k).set(m, v), 1), ZREMRANGEBYRANK: (k, a, b) => { const l = asc(k); l.slice(a, Math.max(0, l.length + b + 1)).forEach(([m]) => Z.get(k).delete(m)); return 0; }, ZRANGE: (k, a, b) => asc(k).reverse().slice(a, b + 1).flatMap(([m, v]) => [m, String(v)]) };
globalThis.fetch = async (_, { body }) => (down ? new Response('', { status: 500 }) : Response.json(JSON.parse(body).map(([c, ...a]) => ({ result: RUN[c](...a) }))));
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`, run = (o) => ({ m: 'cho', v: 5000, n: 'Linh', h: 2, id: id(1), pid: id(900), ...o });
let visitor = 0; const post = (o, head = {}) => POST(new Request('https://game.test/api/scores', { method: 'POST', headers: { origin: 'https://game.test', host: 'game.test', 'x-real-ip': `10.0.0.${++visitor}`, ...head }, body: typeof o === 'string' ? o : JSON.stringify(run(o)) })), get = async (m) => (await GET(new Request('https://game.test/api/scores?m=' + m)));

let r = await (await post({})).json(); assert.deepEqual([r.day.length, r.week.length, r.all.length, r.day[0].v, r.day[0].n, r.day[0].me], [1, 1, 1, 5000, 'Linh', true]);
r = await (await post({ n: 'Bống' })).json(); assert.deepEqual(r.all.map((e) => e.n), ['Bống'], 'the same run sent again only changes its name');
await post({ id: id(2), v: 7000, n: 'Bống' }); r = await (await post({ id: id(3), v: 6000, n: 'Nam', pid: id(901), h: 0 })).json(); assert.deepEqual(r.all.map((e) => [e.n, e.v, !!e.me]), [['Bống', 7000, false], ['Nam', 6000, true]], 'one line per player, best run');
const text = await (await get('cho')).text(); assert(!text.includes('00000000-') && !text.includes('"me"'), 'ids never leave the server'); assert.deepEqual((await (await get('den')).json()).all, []); assert.equal((await get('x')).status, 400); assert.equal((await get('constructor')).status, 400);
for (const bad of [{ v: 10001 }, { v: 0 }, { v: null }, { v: '9' }, { m: 'nope' }, { m: '__proto__' }, { h: 9 }, { id: 'x' }, { pid: 5 }, { n: 5 }, { m: 'flags', v: -20 }, { m: 'nho', v: 13 }]) assert.equal((await post(bad)).status, 400, JSON.stringify(bad));
assert.equal((await post('{')).status, 400); assert.equal((await post('null')).status, 400); assert.equal((await post('"' + 'x'.repeat(2000) + '"')).status, 400, 'too long'); assert.equal((await post({}, { origin: 'https://evil.test' })).status, 403); assert.equal((await post({}, { origin: 'null' })).status, 403);
r = await (await post({ m: 'flags', v: -77.84, id: id(5) })).json(); await post({ m: 'flags', v: -90, id: id(6), pid: id(902) }); r = await (await get('flags')).json(); assert.deepEqual(r.day.map((e) => e.v), [-77.8, -90]);
for (let i = 0; i < 230; i++) await post({ m: 'den', v: 100 + i, id: id(1000 + i), pid: id(5000 + i) }); r = await (await get('den')).json(); assert.equal(r.all.length, 10); assert.equal(r.all[0].v, 329); assert.equal(Z.get('veo-dev:den:all').size, 200, 'old runs are trimmed');
const codes = []; for (let i = 0; i < 22; i++) codes.push((await post({ id: id(7) }, { 'x-real-ip': '9.9.9.9' })).status); assert.equal(codes.filter((c) => c === 429).length, 2, 'twenty a minute');
const log = console.error; console.error = () => {}; down = true; assert.equal((await post({})).status, 503); assert.equal((await get('cho')).status, 503); console.error = log;
assert.equal(clean(run({ n: '  A\u0000\u202E\n b  '.padEnd(60, 'ê') })).n, 'A b ' + 'ê'.repeat(12)); assert.equal(clean(run({ n: '\u200b' })).n, ''); assert.equal(clean(run({ h: 4 })).h, 4, 'the fifth hero may enter'); assert.equal(clean(run({ h: 5 })), null);
const k = (s) => keys('v', 'cho', +new Date(s)); assert.deepEqual(k('2026-12-24T16:59:00Z').day, 'v:cho:d:2026-12-24'); assert.equal(k('2026-12-24T17:00:00Z').day, 'v:cho:d:2026-12-25', 'midnight in Vietnam'); assert.equal(k('2026-12-27T16:59:00Z').week, 'v:cho:w:2026-12-21'); assert.equal(k('2026-12-27T17:00:00Z').week, 'v:cho:w:2026-12-28'); assert.equal(k('2027-01-01T05:00:00Z').week, 'v:cho:w:2026-12-28');
assert.deepEqual(table([{ v: 5, t: 2, n: 'b', pid: 1 }, { v: 5, t: 1, n: 'a', pid: 2 }]).map((e) => e.n), ['a', 'b'], 'first to a score keeps the place');

// The same player must not end up much lower on the board for choosing a harder computer, nor higher for choosing an easy one.
const { play, bot } = await import('./party.mjs'), { PARTY, SKILL, prize, helped } = await import('../js/party/list.js'), V = process.argv.includes('-v');
const card = prize('keo', { value: 5000, rows: [['Điểm', '5.000'], ['Hiệp', 2]], stats: [['5.000', 'điểm']] }, 0.9); assert.deepEqual([card.value, card.rows, card.stats], [8250, [['Điểm', '8.250'], ['Hiệp', 2]], [['8.250', 'điểm']]], 'the card shows what the board gets'); assert.equal(prize('keo', { value: 19000, rows: [], stats: [] }, 0.95).value, 20000); assert.equal(prize('keo', { value: 5000, rows: [], stats: [] }, null).value, 5000, 'two people');
assert.deepEqual([[0, 0], [1, 0], [2, 0], [3, 0], [1, 3], [0, 3], [2, 2, 0], [3, 1, 0]].map(helped), [[0, 0], [0, 0], [0, 0.5], [0, 1], [0.5, 0], [1, 0], [0, 0, 0.5], [0, 0.5, 1]], 'only whoever is two rounds behind gets help'); for (const k in PARTY) assert.equal(!!PARTY[k].aid, PARTY[k].kind === 'vs', k);
for (const id of Object.keys(PARTY).filter((k) => PARTY[k].kind === 'vs')) {
  const mod = await import(`../js/party/${id}.js`), at = (level) => { let v = 0; for (let k = 1; k <= 16; k++) v += prize(id, play(mod, { solo: true, seed: k, who: [bot(mod, 0.8, k * 3 + 1), bot(mod, level, k * 3 + 2)] }).r, level).value / 16; return Math.round(v); }, [easy, first, sharp, best] = SKILL.map(at);
  const lost = [1, 2, 3, 4, 5, 6, 7, 8].filter((k) => play(mod, { solo: true, seed: k, who: [bot(mod, 0.6, k * 3 + 1), bot(mod, SKILL[3], k * 3 + 2)] }).r.winner === 1).length; assert.ok(lost >= 6, `${id}: impossible wins only ${lost} of 8`);
  if (V) console.log(id, 'the same play earns', easy, first, sharp, best, 'against a computer that is easy, medium, hard, impossible'); assert.ok(easy < first * 1.05 && sharp > first * 0.95 && best > first * 0.92, `${id}: ${easy} ${first} ${sharp} ${best}`);
}
{ // a tournament: nothing from the one before, a versus game at the end, never three tiring ones in a row
  const { lineup } = await import('../js/party/list.js'), tiring = new Set(['gia', 'im', 'mo', 'canh', 'keo', 'nhuom', 'ca', 'xanh', 'cheo', 'boi', 'tennis', 'pick', 'kiem', 'gon', 'con']); let was = [], odd = 0;
  for (let k = 0; k < 2000; k++) { const l = lineup(undefined, undefined, was); assert.equal(new Set(l).size, 5); odd += l.some((id) => was.includes(id)) || PARTY[l[4]].kind !== 'vs' || l.some((_, i) => i > 1 && [0, 1, 2].every((j) => tiring.has(l[i - j]))); was = l; } assert.ok(odd < 10, `${odd} odd tournaments of 2000`);
}
console.log('scores tests passed');
