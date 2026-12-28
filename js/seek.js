// Finding the people the pose model overlooks. It shrinks the whole picture to 224 pixels before it looks for anybody, so with two or three players side by side the small one, or the one in dark clothes, is easily missed.
// While somebody is missing, square cut-outs of the picture are searched as well, in which people look two to three times as big. No DOM: runs in the worker and in Node for tests. Everything is in shares of the picture, as the model gives it.
const SPOTS = [0.5, 0.17, 0.83, 0.34, 0.66], mid = (p) => ({ x: (p[11].x + p[12].x) / 2, y: (p[11].y + p[12].y) / 2 });
const wide = (p, a) => Math.max(Math.hypot((p[11].x - p[12].x) * a, p[11].y - p[12].y), 1.8 * (mid(p).y - p[0].y)); // how big somebody is, in picture heights, also when they stand sideways
export const same = (p, q, a, k = 0.6) => Math.hypot((mid(p).x - mid(q).x) * a, mid(p).y - mid(q).y) < k * Math.max(wide(p, a), wide(q, a));
export const once = (l, a) => l.filter((p, i) => !l.slice(0, i).some((q) => same(p, q, a, 0.35))); // the model sometimes lists one person twice, and then nobody would look for the one who is missing
export const square = (x, y, side, a) => { const h = Math.min(1, side), w = Math.min(1, h / a), at = (v, s) => Math.min(1 - s, Math.max(0, v - s / 2)); return { x: at(x, w), y: at(y, h), w, h }; }; // a: aspect ratio of the picture
export const around = (p, a) => { const m = mid(p), s = wide(p, a); return square(m.x, m.y + 0.6 * s, Math.max(0.45, 5 * s), a); }; // room for raised arms and for a step to the side
export const back = (p, b) => p.map((q) => ({ ...q, x: b.x + q.x * b.w, y: b.y + q.y * b.h })); // from a cut-out to the whole picture

export class Seeker {
  constructor() { this.kept = []; this.turn = 0; } // kept: people only the cut-outs show, as they were in the last picture
  // Which cut-outs to look at in this picture: around everybody kept, and every third picture one more place where nobody is known yet
  plan(found, want, a) {
    this.kept = this.kept.filter((p) => !found.some((q) => same(p, q, a))).slice(0, Math.max(0, want - found.length)); const list = this.kept.map((p) => around(p, a)); if (found.length + this.kept.length >= want) return list; if (this.turn++ % 3) return list;
    const known = [...found, ...this.kept], free = SPOTS.filter((x) => !known.some((p) => Math.abs(mid(p).x - x) < 0.09)), y = known.length ? known.reduce((s, p) => s + mid(p).y, 0) / known.length + 0.1 : 0.5; if (free.length) list.push(square(free[Math.floor(this.turn / 3) % free.length], y, 0.65, a)); return list;
  }
  // seen: everybody the cut-outs showed, already in shares of the whole picture. Returns those nobody knew about
  take(seen, found, want, a) { const fresh = []; for (const p of seen) if (fresh.length < want - found.length && ![...found, ...fresh].some((q) => same(p, q, a))) fresh.push(p); return (this.kept = fresh); }
}
