// GET /api/scores?m=cho   -> { day, week, all }, ten lines each
// POST { m, v, n, h, id, pid } -> saves one run and answers with the same three tables
import { createHash } from 'node:crypto';
import { KEEP, isMode, clean, keys, table } from './_board.mjs';
const env = process.env.VERCEL_ENV ?? 'dev', P = env === 'production' ? 'veo' : `veo-${env}`; // previews never write to the real board
const PER_MINUTE = 20, DAY = 86400;

async function redis(commands) {
  const r = await fetch(`${process.env.KV_REST_API_URL}/pipeline`, { method: 'POST', headers: { authorization: `Bearer ${process.env.KV_REST_API_TOKEN}` }, body: JSON.stringify(commands), signal: AbortSignal.timeout(4000) });
  if (!r.ok) throw new Error(`redis ${r.status}`);
  return (await r.json()).map((x) => { if (x.error) throw new Error(x.error); return x.result; });
}
async function boards(m, now, pid, writes = []) {
  const k = Object.values(keys(P, m, now)), lists = (await redis([...writes, ...k.map((key) => ['ZRANGE', key, 0, 99, 'REV', 'WITHSCORES'])])).slice(-3);
  const runs = lists.map((l) => Array.from({ length: l.length / 2 }, (_, i) => [l[i * 2], +l[i * 2 + 1]])), ids = [...new Set(runs.flat().map(([id]) => id))];
  const info = new Map(ids.length ? (await redis([['HMGET', `${P}:runs`, ...ids]]))[0].map((x, i) => [ids[i], typeof x === 'string' ? JSON.parse(x) : x]) : []);
  const [day, week, all] = runs.map((l) => table(l.filter(([id]) => info.get(id)).map(([id, v]) => ({ ...info.get(id), v })), pid)); return { day, week, all };
}
const reply = (status, body, cache = 'no-store') => Response.json(body, { status, headers: { 'cache-control': cache } });
const failed = (e) => { console.error(e); return reply(503, { error: 'unavailable' }); };

export async function GET(req) {
  const m = new URL(req.url).searchParams.get('m'); if (!isMode(m)) return reply(400, { error: 'mode' });
  try { return reply(200, await boards(m, Date.now()), 'public, max-age=0, s-maxage=5, stale-while-revalidate=30'); } catch (e) { return failed(e); }
}

export async function POST(req) {
  let host; try { host = new URL(req.headers.get('origin')).host; } catch { /* no origin: not our page */ }
  if (!host || host !== (req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? new URL(req.url).host)) return reply(403, { error: 'origin' });
  if (+(req.headers.get('content-length') ?? 0) > 1000) return reply(413, { error: 'size' });
  let e; try { const t = await req.text(); e = t.length <= 1000 ? clean(JSON.parse(t)) : null; } catch { e = null; } if (!e) return reply(400, { error: 'score' });
  const now = Date.now(), ip = (req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for') ?? '').split(',')[0], gate = `${P}:rate:${createHash('sha256').update(`${ip}|${Math.floor(now / 60000)}`).digest('hex').slice(0, 24)}`; // forgotten after a minute
  try {
    const [n] = await redis([['INCR', gate], ['EXPIRE', gate, 60]]); if (n > PER_MINUTE) return reply(429, { error: 'slow down' });
    const k = keys(P, e.m, now), writes = [['HSET', `${P}:runs`, e.id, JSON.stringify({ n: e.n, h: e.h, t: now, pid: e.pid })]]; // ponytail: details of runs that left every table stay here, about 150 bytes each; sweep them if the free 256 MB ever fills
    for (const key of Object.values(k)) writes.push(['ZADD', key, e.v, e.id], ['ZREMRANGEBYRANK', key, 0, -KEEP - 1]); writes.push(['EXPIRE', k.day, 2 * DAY], ['EXPIRE', k.week, 9 * DAY]);
    return reply(200, await boards(e.m, now, e.pid, writes));
  } catch (x) { return failed(x); }
}
