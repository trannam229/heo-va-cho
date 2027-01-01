// POST { key } -> signs in: a cookie that scripts cannot read. DELETE -> signs out
// GET /api/admin?p=week&d=2026-12-25 -> the numbers of that period and of the one before it
import { createHmac, timingSafeEqual } from 'node:crypto';
import { P, redis, reply, failed, ours, body, tooMany } from './_redis.mjs';
import { PERIODS, START, today, range, days, months, sum, people as comers } from './_stats.mjs';
const KEY = process.env.ADMIN_KEY ?? '', ready = KEY.length >= 12, sign = (t) => createHmac('sha256', KEY).update(t).digest(), PASS = ready ? sign('veo-admin').toString('hex') : ''; // a new ADMIN_KEY signs everybody out
const same = (a, b) => timingSafeEqual(sign(a), sign(b)), cookie = (v, age) => ({ 'set-cookie': `veo-admin=${v}; Path=/api/admin; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict` });

// ponytail: reads every run ever finished, about 150 bytes each, at most once in five minutes; keep a small record per browser once there are some 30.000
let kept = null, keptAt = 0; async function runs(now) { if (!kept || now - keptAt > 3e5) { const [l] = await redis([['HVALS', `${P}:runs`]]); kept = l.map((x) => (typeof x === 'string' ? JSON.parse(x) : x)); keptAt = now; } return kept; }

export async function POST(req) {
  if (!ours(req)) return reply(403, { error: 'origin' }); if (!ready) return reply(503, { error: 'nokey' });
  const b = await body(req); if (typeof b?.key !== 'string') return reply(400, { error: 'key' });
  try { if (await tooMany(req, 'admin', 8)) return reply(429, { error: 'slow down' }); } catch (x) { return failed(x); }
  return same(b.key, KEY) ? reply(200, { ok: true }, 'no-store', cookie(PASS, 30 * 86400)) : reply(401, { error: 'key' });
}
export const DELETE = (req) => (ours(req) ? reply(200, { ok: true }, 'no-store', cookie('', 0)) : reply(403, { error: 'origin' }));

export async function GET(req) {
  if (!ready) return reply(503, { error: 'nokey' }); if (!same(/(?:^|; )veo-admin=([0-9a-f]+)/.exec(req.headers.get('cookie') ?? '')?.[1] ?? '', PASS)) return reply(401, { error: 'signin' });
  const q = new URL(req.url).searchParams, now = Date.now(), end = today(now), p = q.get('p') ?? 'day', d = q.get('d') || end;
  if (!PERIODS.includes(p) || !/^\d{4}-\d\d-\d\d$/.test(d) || Number.isNaN(Date.parse(d)) || d < START || d > end) return reply(400, { error: 'period' });
  try {
    const { from, to, was } = range(p, d, now), list = months(was?.from ?? from, to), who = (r) => ['PFCOUNT', ...days(r.from, r.to).map((x) => `${P}:who:${x}`)];
    const [got, all] = await Promise.all([redis([p === 'all' ? ['PFCOUNT', `${P}:who:all`] : who({ from, to }), ...(was ? [who(was)] : []), ...list.map((m) => ['HGETALL', `${P}:stats:${m}`])]), runs(now).catch((x) => (console.error(x), null))]), people = got.shift(), peopleWas = was ? got.shift() : null;
    const data = Object.fromEntries(got.map((l, i) => [list[i], Object.fromEntries(Array.from({ length: l.length / 2 }, (_, j) => [l[j * 2], l[j * 2 + 1]]))]));
    return reply(200, { p, from, to, today: end, start: START, now: { ...sum(data, from, to), people }, was: was && was.from >= START ? { from: was.from, to: was.to, ...sum(data, was.from, was.to), people: peopleWas } : null, who: all && comers(all, from, to, now) });
  } catch (x) { return failed(x); }
}
