// Two or three on one slope, each in a view of their own: the rules that hold them together. Pure: runs in Node for tests.
import { clamp } from './pose.js';
// free: metres behind the first where help begins, full: where it is all there (push, in m/s). far: the lead at which the first is held back, most: the longest lead there can be, or the snow under the last one would run out (see World.span)
export const BAND = { free: 4, full: 55, push: 8, far: 90, most: 140 }, WIDTH = 1.1; // WIDTH: metres between two who ski side by side. Three of them still fit through one hole of a wall
export const pull = (behind) => BAND.push * clamp((behind - BAND.free) / (BAND.full - BAND.free), 0, 1);
// the most the first may do, from how far the last one is behind and how fast that one is
export const rein = (lead, v) => (lead < BAND.far ? Infinity : v + 12 * clamp((BAND.most - lead) / (BAND.most - BAND.far), 0, 1));
// who is where: those who are through the finish in the order they came, then the others from the front
export const order = (l) => l.slice().sort((a, b) => (a.done || 9) - (b.done || 9) || b.d - a.d);
// Nobody stands inside somebody else: who meets is pushed aside, softly, and stops steering into the other one
export function part(l, dt) {
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
    const a = l[i].p, b = l[j].p, need = WIDTH * clamp(2.6 - Math.abs(l[i].d - l[j].d), 0, 1), gap = b.u - a.u; if (Math.abs(gap) >= need || Math.abs(a.a - b.a) > 1.2) continue;
    const s = gap < 0 ? -1 : 1, k = Math.min((need - Math.abs(gap)) / 2, 6 * dt); a.u -= s * k; b.u += s * k; if (a.vu * s > 0) a.vu = 0; if (b.vu * s < 0) b.vu = 0;
  }
}
