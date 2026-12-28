// Rock, paper or scissors from the 21 points of one hand. Pure maths: runs in the worker, on the page and in Node tests.
import { vi } from './lang.js';
export const SIGNS = { bua: vi`Búa`, keo: vi`Kéo`, bao: vi`Bao` };
const sub = (a, b) => [a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0)], angle = (u, v) => { const d = u[0] * v[0] + u[1] * v[1] + u[2] * v[2]; return Math.acos(Math.min(1, Math.max(-1, d / (Math.hypot(...u) * Math.hypot(...v) || 1)))); };
// How straight each finger is, 0 curled to 1 straight: index, middle, ring, little. p: points in metres (or any even scale), z included.
export function fingers(p) {
  return [5, 9, 13, 17].map((k) => { const bend = angle(sub(p[k], p[k + 1]), sub(p[k + 2], p[k + 1])) * 0.5 + angle(sub(p[k + 1], p[k + 2]), sub(p[k + 3], p[k + 2])) * 0.5, away = Math.hypot(...sub(p[k + 3], p[0])) / (Math.hypot(...sub(p[k + 1], p[0])) || 1); // straight joints, and a tip further from the wrist than the knuckle
    return Math.min(1, Math.max(0, ((bend * 180) / Math.PI - 115) / 45)) * Math.min(1, Math.max(0, (away - 0.85) / 0.25)); });
}
export function sign(p) {
  const [a, b, c, d] = fingers(p), score = { bao: (a + b + c + d) / 4 - 0.35 * (1 - Math.min(b, c)), keo: Math.min(a, b) - 0.9 * Math.max(c, d), bua: 1 - Math.max(b, c, d, a * 0.8) }, [x, y] = Object.entries(score).sort((q, r) => r[1] - q[1]); // one pointing finger is still nearly a fist
  return x[1] > 0.4 && x[1] - y[1] > 0.12 ? x[0] : null;
}
// How many fingers are up, 0 to 5. A thumb that is out has its tip further from the little finger's knuckle than its own base is; folded over the palm it is nearer. Measured on photos: folded -0.30 to -0.49, out 0.05 and more
export function count(p) { const far = (a, b) => Math.hypot(...sub(p[a], p[b])); return fingers(p).filter((v) => v > 0.5).length + ((far(4, 17) - far(2, 17)) / (far(5, 17) || 1) > -0.12 ? 1 : 0); }
// Two people who thrust their hands at each other end up in each other's cut-out. A player's own hand is the one nearest to the middle; if another one is about as near and shows something else, nobody can tell. spots: the 21 points of every hand found, as parts of the cut-out (0..1); signs: what each of them shows
export function own(spots, signs) {
  const off = (p) => Math.hypot((p[0].x + p[9].x) / 2 - 0.5, (p[0].y + p[9].y) / 2 - 0.5), [a, b] = spots.map((p, i) => ({ d: off(p), s: signs[i] })).sort((p, q) => p.d - q.d); return !a || (b && b.d - a.d < 0.12 && a.s !== b.s) ? null : a.s;
}
// Where to look for a player's hand in the camera picture: a square around the higher wrist, a little further along the forearm. lm as kept by Body (mirrored, x scaled by aspect); w: shoulder width. Null if no hand is in sight.
export function crop(lm, w, aspect, W, H, other = false) {
  const see = [['L', 13, 15], ['R', 14, 16]].filter(([, , h]) => lm[h]?.v > 0.35).sort((a, b) => lm[a[2]].y - lm[b[2]].y), q = see[other && see.length > 1 ? 1 : 0]; if (!q) return null;
  const e = lm[q[1]], h = lm[q[2]], side = w * 1.15, x = h.x + (h.x - e.x) * 0.3, y = h.y + (h.y - e.y) * 0.3, s = Math.round(side * H); return { x: Math.round((1 - x / aspect) * W - s / 2), y: Math.round(y * H - s / 2), s };
}
