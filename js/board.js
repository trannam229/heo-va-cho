// High scores, kept on this device only. Pure data and dates: no DOM, runs in Node for tests.
// An entry: { m: mode, v: value, n: name, h: hero, t: time in ms }. Bigger v is always better (race times are stored negative).
import { vi } from './lang.js';
export const PERIODS = { day: vi`Hôm nay`, week: vi`Tuần này`, all: vi`Mọi thời đại` };
export const SIZE = 10, NAME = 16;

// When a period began, in the player's own time zone. Weeks start on Monday.
export function since(period, now = Date.now()) {
  if (period === 'all') return -Infinity;
  const d = new Date(now); d.setHours(0, 0, 0, 0); if (period === 'week') d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return +d;
}
const ranked = (list, mode, period, now) => { const from = since(period, now); return list.filter((e) => e.m === mode && e.t >= from).sort((a, b) => b.v - a.v || a.t - b.t); }; // a tie goes to whoever got there first
export const top = (list, mode, period, now) => ranked(list, mode, period, now).slice(0, SIZE);
export const rank = (list, entry, period, now) => ranked(list, entry.m, period, now).indexOf(entry) + 1;

// Only entries that some table still shows are worth keeping. One that falls out of a table can never climb back in.
export const prune = (list, now) => { const keep = new Set(); for (const m of new Set(list.map((e) => e.m))) for (const p in PERIODS) for (const e of top(list, m, p, now)) keep.add(e); return list.filter((e) => keep.has(e)); };

// Storage can hold anything: old versions, hand edits, half a file.
export function parse(text) {
  let raw; try { raw = JSON.parse(text); } catch { return []; }
  return Array.isArray(raw) ? raw.filter((e) => e && typeof e.m === 'string' && Number.isFinite(e.v) && Number.isFinite(e.t) && typeof e.n === 'string').map(({ m, v, n, h, t }) => ({ m, v, n: n.slice(0, NAME), h, t })) : [];
}
