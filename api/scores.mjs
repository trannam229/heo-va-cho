// GET /api/scores?m=cho   -> { day, week, all }, ten lines each
// POST { m, v, n, h, id, pid } -> saves one run and answers with the same three tables
import { KEEP, isMode, clean, keys, table } from './_board.mjs';
import { P, redis, reply, failed, ours, body, tooMany } from './_redis.mjs';
const PER_MINUTE = 20, DAY = 86400;

async function boards(m, now, pid, writes = []) {
  const k = Object.values(keys(P, m, now)), lists = (await redis([...writes, ...k.map((key) => ['ZRANGE', key, 0, 99, 'REV', 'WITHSCORES'])])).slice(-3);
  const runs = lists.map((l) => Array.from({ length: l.length / 2 }, (_, i) => [l[i * 2], +l[i * 2 + 1]])), ids = [...new Set(runs.flat().map(([id]) => id))];
  const info = new Map(ids.length ? (await redis([['HMGET', `${P}:runs`, ...ids]]))[0].map((x, i) => [ids[i], typeof x === 'string' ? JSON.parse(x) : x]) : []);
  const [day, week, all] = runs.map((l) => table(l.filter(([id]) => info.get(id)).map(([id, v]) => ({ ...info.get(id), v })), pid)); return { day, week, all };
}

export async function GET(req) {
  const m = new URL(req.url).searchParams.get('m'); if (!isMode(m)) return reply(400, { error: 'mode' });
  try { return reply(200, await boards(m, Date.now()), 'public, max-age=0, s-maxage=5, stale-while-revalidate=30'); } catch (e) { return failed(e); }
}

export async function POST(req) {
  if (!ours(req)) return reply(403, { error: 'origin' });
  const e = clean(await body(req)), now = Date.now(); if (!e) return reply(400, { error: 'score' });
  try {
    if (await tooMany(req, 'score', PER_MINUTE)) return reply(429, { error: 'slow down' });
    const k = keys(P, e.m, now), writes = [['HSET', `${P}:runs`, e.id, JSON.stringify({ n: e.n, h: e.h, t: now, pid: e.pid })]]; // ponytail: details of runs that left every table stay here, about 150 bytes each; sweep them if the free 256 MB ever fills
    for (const key of Object.values(k)) writes.push(['ZADD', key, e.v, e.id], ['ZREMRANGEBYRANK', key, 0, -KEEP - 1]); writes.push(['EXPIRE', k.day, 2 * DAY], ['EXPIRE', k.week, 9 * DAY]);
    return reply(200, await boards(e.m, now, e.pid, writes));
  } catch (x) { return failed(x); }
}
