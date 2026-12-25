// POST { m, c, p, s, n, d, id } or { k } -> counts it (see _stats.mjs). Sent by js/track.js
import { P, redis, reply, failed, ours, body, tooMany } from './_redis.mjs';
import { clean, writes } from './_stats.mjs';
export async function POST(req) {
  if (!ours(req)) return reply(403, { error: 'origin' });
  const e = clean(await body(req)); if (!e) return reply(400, { error: 'play' });
  try { if (await tooMany(req, 'play', 120)) return reply(429, { error: 'slow down' }); const w = writes(P, e, Date.now()); if (w.length) await redis(w); return new Response(null, { status: 204 }); } catch (x) { return failed(x); }
}
