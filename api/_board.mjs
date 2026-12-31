// What the shared leaderboard accepts and how it ranks. Pure: no network, runs in Node for tests.
export const SIZE = 10, KEEP = 200, NAME = 16;
const LIMIT = { classic: [1, 100000], walls: [1, 60000], flags: [-900, -55], cho: [1, 10000], trong: [1, 10000], den: [1, 10000], nho: [1, 12], cung: [1, 100000], giai: [1, 30000], ben: [1, 2000], bia: [1, 45000],
  gia: [1, 20000], im: [1, 20000], chim: [1, 20000], mo: [1, 20000], canh: [1, 20000], trung: [1, 20000], keo: [1, 20000], oan: [1, 20000], lan: [1, 20000], nhuom: [1, 20000], ca: [1, 20000], gop: [1, 20000], xanh: [1, 20000], cheo: [1, 20000], boi: [1, 20000], tennis: [1, 20000], pick: [1, 20000], chay: [1, 20000], khang: [1, 20000], kiem: [1, 20000], gon: [1, 20000], con: [1, 20000], hoi: [1, 100000] }; // scores come from the player's browser: this only stops the impossible ones
export const isMode = (m) => typeof m === 'string' && Object.hasOwn(LIMIT, m);
export const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

// id: one run, sent again when the player corrects the name. pid: one browser. Neither is ever sent back out.
export function clean(b) {
  if (!b || typeof b !== 'object' || !isMode(b.m) || !UUID.test(b.id) || !UUID.test(b.pid) || !Number.isFinite(b.v) || typeof b.n !== 'string' || ![0, 1, 2, 3, 4].includes(b.h)) return null;
  const v = b.m === 'flags' ? Math.round(b.v * 10) / 10 : Math.round(b.v), [lo, hi] = LIMIT[b.m]; if (v < lo || v > hi) return null;
  return { m: b.m, v, h: b.h, id: b.id, pid: b.pid, n: [...b.n.normalize('NFC').replace(/[\p{C}\p{Z}]+/gu, ' ').trim()].slice(0, NAME).join('').trim() };
}

// Everyone shares one calendar: Vietnam time (UTC+7, no daylight saving), weeks from Monday.
export function keys(prefix, m, now) {
  const day = new Date(now + 7 * 36e5), week = new Date(day); week.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7)); const iso = (d) => d.toISOString().slice(0, 10);
  return { day: `${prefix}:${m}:d:${iso(day)}`, week: `${prefix}:${m}:w:${iso(week)}`, all: `${prefix}:${m}:all` };
}

// One line per player and name, best run first; a tie goes to whoever got there first.
export function table(rows, pid) {
  const seen = new Set();
  return rows.sort((a, b) => b.v - a.v || a.t - b.t).filter((r) => { const who = `${r.pid}|${r.n.toLowerCase()}`; return !seen.has(who) && seen.add(who); }).slice(0, SIZE).map((r) => ({ v: r.v, n: r.n, h: r.h, t: r.t, ...(pid && r.pid === pid ? { me: true } : {}) }));
}
