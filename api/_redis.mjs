// What every endpoint shares: the store, the checks at the door, the answers.
import { createHash } from 'node:crypto';
const env = process.env.VERCEL_ENV ?? 'dev';
export const P = env === 'production' ? 'veo' : `veo-${env}`; // previews never write to the real board

export async function redis(commands) {
  const r = await fetch(`${process.env.KV_REST_API_URL}/pipeline`, { method: 'POST', headers: { authorization: `Bearer ${process.env.KV_REST_API_TOKEN}` }, body: JSON.stringify(commands), signal: AbortSignal.timeout(4000) });
  if (!r.ok) throw new Error(`redis ${r.status}`);
  return (await r.json()).map((x) => { if (x.error) throw new Error(x.error); return x.result; });
}
export const reply = (status, body, cache = 'no-store', headers = {}) => Response.json(body, { status, headers: { 'cache-control': cache, ...headers } });
export const failed = (e) => { console.error(e); return reply(503, { error: 'unavailable' }); };
export function ours(req) { // sent by a page of this site?
  let host; try { host = new URL(req.headers.get('origin')).host; } catch { return false; /* no origin: not our page */ }
  return host === (req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? new URL(req.url).host);
}
export async function body(req) { // small JSON, or null
  if (+(req.headers.get('content-length') ?? 0) > 1000) return null; try { const t = await req.text(); return t.length <= 1000 ? JSON.parse(t) : null; } catch { return null; }
}
export async function tooMany(req, what, perMinute) { // the address is stored only as a hash, and forgotten after a minute
  const ip = (req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for') ?? '').split(',')[0], gate = `${P}:rate:${createHash('sha256').update(`${what}|${ip}|${Math.floor(Date.now() / 60000)}`).digest('hex').slice(0, 24)}`;
  const [n] = await redis([['INCR', gate], ['EXPIRE', gate, 60]]); return n > perMinute;
}
