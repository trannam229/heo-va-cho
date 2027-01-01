// node test/stats.test.mjs   (the counting itself, then the endpoints against a small Redis in memory)
import assert from 'node:assert/strict';
process.env.ADMIN_KEY = 'test-key-for-node'; process.env.KV_REST_API_URL = 'http://redis.test';
const { clean, writes, range, months, days, sum, today, people } = await import('../api/_stats.mjs');
const id = '0b0e3a52-5a0c-4b7e-9d0e-0123456789ab', at = (s) => +new Date(s + '+07:00'), begun = { m: 'cho', c: 'cam', p: 2, s: 0, n: true, d: false, id };
assert.equal(today(at('2026-12-31T00:30')), '2026-12-31', 'the day begins at midnight in Vietnam'); assert.ok(clean(begun)); assert.ok(clean({ ...begun, m: 'doi' })); assert.deepEqual(clean({ k: 'visit', x: 1 }), { k: 'visit' });
for (const bad of [null, 3, {}, { k: 'constructor' }, { k: 'h|14' }, { ...begun, m: '__proto__' }, { ...begun, c: 'cam|1' }, { ...begun, p: 4 }, { ...begun, s: -1 }, { ...begun, s: 1.5 }, { ...begun, s: 1e6 }, { ...begun, n: 1 }, { ...begun, id: 'x' }]) assert.equal(clean(bad), null, JSON.stringify(bad));
// periods: Monday to Sunday, never past today, and compared with as many days
const now = at('2027-01-06T09:00'); // a Wednesday
assert.deepEqual(range('day', '2027-01-06', now), { from: '2027-01-06', to: '2027-01-06', was: { from: '2027-01-05', to: '2027-01-05' } });
assert.deepEqual(range('week', '2027-01-06', now), { from: '2027-01-04', to: '2027-01-06', was: { from: '2026-12-28', to: '2026-12-30' } }); assert.deepEqual(range('week', '2027-01-03', now), { from: '2026-12-28', to: '2027-01-03', was: { from: '2026-12-21', to: '2026-12-27' } }, 'Sunday ends the week, across New Year');
assert.deepEqual(range('month', '2027-01-02', now), { from: '2027-01-01', to: '2027-01-06', was: { from: '2026-12-01', to: '2026-12-06' } }); assert.deepEqual(range('month', '2027-03-31', at('2027-04-02T09:00')).was, { from: '2027-02-01', to: '2027-02-28' }, 'a short month is not run over');
assert.deepEqual(months('2026-12-28', '2027-01-03'), ['2026-12', '2027-01']); assert.equal(days('2026-12-28', '2027-01-03').length, 7);

const hash = new Map(), sets = new Map(), count = new Map(), one = ([c, k, ...a]) => {
  if (c === 'INCR') return count.set(k, (count.get(k) ?? 0) + 1).get(k); if (c === 'EXPIRE') return 1;
  if (c === 'HINCRBY') { const h = hash.get(k) ?? hash.set(k, {}).get(k); return (h[a[0]] = (h[a[0]] ?? 0) + a[1]); } if (c === 'HGETALL') return Object.entries(hash.get(k) ?? {}).flat().map(String);
  if (c === 'PFADD') return +!!(sets.get(k) ?? sets.set(k, new Set()).get(k)).add(a[0]); if (c === 'PFCOUNT') return new Set([k, ...a].flatMap((x) => [...(sets.get(x) ?? [])])).size; if (c === 'ZRANGE') return []; if (c === 'HSET') { (hash.get(k) ?? hash.set(k, {}).get(k))[a[0]] = a[1]; return 1; } if (c === 'HVALS') return Object.values(hash.get(k) ?? {}); if (c === 'HMGET') return a.map((f) => hash.get(k)?.[f] ?? null); if (/^(ZADD|ZREMRANGEBYRANK)$/.test(c)) return 1; throw new Error(c);
};
globalThis.fetch = async (url, o) => Response.json(JSON.parse(o.body).map((c) => ({ result: one(c) })));
for (const [t, e] of [['2026-12-28T23:50', begun], ['2026-12-28T23:59', { ...begun, s: 90, n: false }], ['2026-12-29T00:01', { ...begun, s: 30, n: false, d: true }], ['2027-01-01T08:00', { ...begun, m: 'oan', c: 'key', p: 1 }]]) writes('t', clean(e), at(t)).forEach(one);
const all = (from, to) => sum({ '2026-12': hash.get('t:stats:2026-12'), '2027-01': hash.get('t:stats:2027-01') }, from, to), w = all('2026-12-28', '2027-01-03');
assert.deepEqual([w.n, w.s, w.d], [2, 120, 1]); assert.deepEqual(w.games.cho, { n: 1, s: 120, d: 1, cam: 1 }); assert.deepEqual([w.inputs.cam.n, w.inputs.key.n, w.heads[2].s, w.hours[23], w.hours[8]], [1, 1, 120, 1, 1]); assert.equal(all('2026-12-29', '2026-12-31').s, 30, 'only the days asked for');

// who comes back: one browser is one person under its last name; the day it first came does not count
{
  const run = (pid, n, s) => ({ pid, n, t: at(s), h: 0 }), runs = [run('b', 'Cua', '2027-01-06T08:00'), run('a', 'Tí', '2027-01-02T23:59'), run('a', 'Tèo', '2027-01-04T00:01'), run('a', '', '2027-01-04T09:00'), run('a', 'Tí', '2027-01-04T10:00'), run('c', '', '2026-12-30T10:00'), null, { n: 'x' }];
  const all = people(runs, '2026-12-25', '2027-01-06', now); assert.deepEqual([all.all, all.could, all.back], [3, 2, 1]);
  assert.deepEqual(all.list[0], { name: 'Tí', also: ['Tèo'], n: 4, first: '2027-01-02', last: '2027-01-04', back: 1, could: 4 }, 'one of the four days after the first'); assert.deepEqual(all.list.find((p) => p.name === 'Cua'), { name: 'Cua', also: [], n: 1, first: '2027-01-06', last: '2027-01-06', back: 0, could: 0 }, 'new today');
  const mon = people(runs, '2027-01-04', '2027-01-04', now); assert.deepEqual(mon.list.map((p) => [p.name, p.n, p.first, p.back]), [['Tí', 3, '2027-01-02', 1]], 'a period chooses who is listed, not how often they came back'); assert.deepEqual([mon.all, mon.could, mon.back], [1, 2, 1], 'the share of all who came back is about everybody'); assert.equal(people(runs, '2026-12-25', '2027-01-06', now, 1).list.length, 1); assert.deepEqual(people([], '2026-12-25', '2027-01-06', now), { all: 0, could: 0, back: 0, list: [] });
}

// the endpoints
const plays = await import('../api/plays.mjs'), admin = await import('../api/admin.mjs'), scores = await import('../api/scores.mjs'), H = { host: 'x.test', origin: 'https://x.test' };
const post = (api, b, headers = H) => api.POST(new Request('https://x.test/api', { method: 'POST', headers, body: JSON.stringify(b) })), get = (q, cookie = '') => admin.GET(new Request(`https://x.test/api/admin${q}`, { headers: { cookie } }));
assert.equal((await post(plays, begun)).status, 204); assert.equal((await post(plays, begun, { ...H, origin: 'https://evil.test' })).status, 403); assert.equal((await post(plays, begun, { host: 'x.test' })).status, 403); assert.equal((await post(plays, { m: 'cho' })).status, 400); assert.equal((await post(plays, { k: 'visit', pad: 'x'.repeat(2000) })).status, 400);
assert.equal((await post(scores, { m: 'cho', v: 100, n: 'A', h: 0, id, pid: id })).status, 200); assert.equal((await post(scores, { m: 'cho' })).status, 400);
assert.equal((await get('')).status, 401); assert.equal((await get('', 'veo-admin=00')).status, 401); assert.equal((await post(admin, { key: 'wrong' })).status, 401); assert.equal((await post(admin, {})).status, 400); assert.equal((await post(admin, { key: process.env.ADMIN_KEY }, { ...H, origin: 'https://evil.test' })).status, 403);
const ok = await post(admin, { key: process.env.ADMIN_KEY }), set = ok.headers.get('set-cookie'), mine = set.split(';')[0]; assert.equal(ok.status, 200); assert.match(set, /HttpOnly; Secure; SameSite=Strict/); assert.ok(!set.includes(process.env.ADMIN_KEY));
for (const p of ['day', 'week', 'month', 'all']) { const r = await get(`?p=${p}`, mine), j = await r.json(); assert.equal(r.status, 200); assert.equal(j.now.n, 1); assert.equal(j.now.people, 1); assert.deepEqual(j.who.list.map((x) => [x.name, x.n, x.could]), [['A', 1, 0]]); assert.ok(!JSON.stringify(j).includes(id), 'the id of a browser stays on the server'); }
for (const q of ['?p=year', '?d=2020-01-01', '?d=2999-01-01', '?d=x']) assert.equal((await get(q, mine)).status, 400, q);
for (let i = 0; i < 8; i++) await post(admin, { key: 'guess' }); assert.equal((await post(admin, { key: process.env.ADMIN_KEY })).status, 429, 'guessing is slowed down');
console.log('stats tests passed');
