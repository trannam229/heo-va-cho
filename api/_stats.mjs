// What is counted about plays, and how it is added up again. Pure: no network, runs in Node for tests.
// One hash per month, `veo:stats:2026-12`. Its fields start with the day of the month:
//   25|cho|cam|2|n   plays of 'cho' in front of the camera by two people. s instead of n: seconds, d: played to the end
//   25|h|14          plays that began between 14:00 and 15:00
//   25|visit         visits; 'play': visits with at least one play; 'camOk', 'camBad': visits where the camera opened, or did not
// Who played: one HyperLogLog per day, `veo:who:2026-12-25`, and one for all time. It can say how many, never who.
import { isMode, UUID } from './_board.mjs';
export const START = '2026-12-25', INPUTS = ['cam', 'key', 'tap'], MARKS = ['visit', 'play', 'camOk', 'camBad'], PERIODS = ['day', 'week', 'month', 'all'];
const DAY = 864e5, at = (date) => Date.parse(date), iso = (t) => new Date(t).toISOString().slice(0, 10), vn = (now) => new Date(now + 7 * 36e5).toISOString(); // Vietnam time, as on the leaderboard
export const today = (now) => vn(now).slice(0, 10);

export function clean(b) {
  if (!b || typeof b !== 'object') return null; if (b.k !== undefined) return MARKS.includes(b.k) ? { k: b.k } : null;
  if (!(isMode(b.m) || b.m === 'doi') || !INPUTS.includes(b.c) || ![1, 2, 3].includes(b.p) || !Number.isInteger(b.s) || b.s < 0 || b.s > 3600 || typeof b.n !== 'boolean' || typeof b.d !== 'boolean' || (b.n && !UUID.test(b.id))) return null;
  return { m: b.m, c: b.c, p: b.p, s: b.s, n: b.n, d: b.d, id: b.id };
}
export function writes(P, e, now) {
  const date = today(now), day = date.slice(8), add = (field, n = 1) => ['HINCRBY', `${P}:stats:${date.slice(0, 7)}`, `${day}|${field}`, n]; if (e.k) return [add(e.k)];
  const f = `${e.m}|${e.c}|${e.p}`; return [...(e.s ? [add(`${f}|s`, e.s)] : []), ...(e.d ? [add(`${f}|d`)] : []), ...(e.n ? [add(`${f}|n`), add(`h|${vn(now).slice(11, 13)}`), ['PFADD', `${P}:who:${date}`, e.id], ['PFADD', `${P}:who:all`, e.id]] : [])];
}

// The period that `date` lies in, up to today, and as many days of the one before it: half a week is compared with half a week.
export function range(p, date, now) {
  const end = at(today(now)); if (p === 'all') return { from: START, to: iso(end), was: null };
  const t = at(date), d = new Date(t), y = d.getUTCFullYear(), m = d.getUTCMonth(), monday = t - ((d.getUTCDay() + 6) % 7) * DAY;
  const [before, from, next] = { day: [t - DAY, t, t + DAY], week: [monday - 7 * DAY, monday, monday + 7 * DAY], month: [Date.UTC(y, m - 1), Date.UTC(y, m), Date.UTC(y, m + 1)] }[p], to = Math.min(next - DAY, end);
  return { from: iso(from), to: iso(to), was: { from: iso(before), to: iso(Math.min(before + to - from, from - DAY)) } };
}
export const days = (from, to) => Array.from({ length: Math.max(0, (at(to) - at(from)) / DAY + 1) }, (_, i) => iso(at(from) + i * DAY));
export const months = (from, to) => [...new Set(days(from, to).map((d) => d.slice(0, 7)))];

// months: { '2026-12': { field: count } }. ponytail: all time reads every month in full, a few hundred KB after some years; keep yearly sums if that ever gets slow
export function sum(data, from, to) {
  const zero = () => ({ n: 0, s: 0, d: 0 }), out = { ...zero(), games: {}, inputs: Object.fromEntries(INPUTS.map((c) => [c, zero()])), heads: { 1: zero(), 2: zero(), 3: zero() }, hours: Array(24).fill(0), marks: Object.fromEntries(MARKS.map((k) => [k, 0])), days: Object.fromEntries(days(from, to).map((d) => [d, zero()])) };
  for (const [month, fields] of Object.entries(data)) for (const [field, count] of Object.entries(fields)) {
    const [day, a, b, p, k] = field.split('|'), v = +count, date = `${month}-${day}`; if (!out.days[date]) continue;
    if (a === 'h') out.hours[+b] += v; else if (b === undefined) out.marks[a] += v;
    else { const g = (out.games[a] ??= { ...zero(), cam: 0 }); for (const x of [out, g, out.inputs[b], out.heads[p], out.days[date]]) x[k] += v; if (k === 'n' && b === 'cam') g.cam += v; }
  }
  return out;
}

// Who comes back, from the finished runs the leaderboard keeps: { n: name, t: time in ms, pid: browser }. One browser is one person, under the last name it used.
// Listed: whoever finished a run from `from` to `to`, n of them. All else is about the whole time up to today: `back` of the `could` days after the first one had a finished run. The totals could and back count everybody, listed or not: of those who came on an earlier day and play today, all came back.
export function people(runs, from, to, now, most = 500) {
  const by = new Map(), end = at(today(now)); for (const { n, t, pid } of runs.filter((r) => r?.pid && r.t).sort((a, b) => a.t - b.t)) {
    const d = today(t), p = by.get(pid) ?? { names: new Set(), days: new Set(), n: 0 }; by.set(pid, p); p.days.add(d); p.last = d; p.first ??= d; if (n) { p.names.delete(n); p.names.add(n); } if (d >= from && d <= to) p.n++;
  }
  const everybody = [...by.values()].map(({ names, days, n, first, last }) => { const [name = '', ...also] = [...names].reverse(); return { name, also: also.slice(0, 3), n, first, last, back: days.size - 1, could: (end - at(first)) / DAY }; }), list = everybody.filter((p) => p.n).sort((a, b) => b.n - a.n);
  return { all: list.length, could: everybody.filter((p) => p.could).length, back: everybody.filter((p) => p.back).length, list: list.slice(0, most) };
}
