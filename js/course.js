// Lays out one run. Pure data: [{k, d, u, h?}] sorted by distance.
import { HOLES, apart } from './dance.js';
import { clamp } from './pose.js';
export function buildCourse(length, R) {
  const items = [], bell = (d, u, h = 0) => items.push({ k: 'bell', d, u, h });
  const trail = (d, n, f, h = () => 0, gap = 3.2) => { for (let i = 0; i < n; i++) bell(d + i * gap, f(i / (n - 1)), h(i / (n - 1))); };
  const make = {
    lean(d, dir = R() < 0.5 ? -1 : 1) { trail(d, 9, (x) => dir * 4.8 * Math.sin(Math.PI * Math.min(1, x * 1.3))); return 34; },
    slalom(d) {
      let s = R() < 0.5 ? -1 : 1;
      for (let i = 0; i < 3; i++, s = -s) { items.push({ k: 'rock', d: d + 10 + i * 24, u: s * (1.6 + R() * 2.6) }); trail(d + 4 + i * 24, 4, () => -s * 3.4); }
      return 74;
    },
    log(d) { items.push({ k: 'log', d: d + 14 }); const u = (R() - 0.5) * 6; trail(d + 7, 5, () => u, (x) => 1.7 * Math.sin(Math.PI * x)); return 26; },
    arch(d) { items.push({ k: 'arch', d: d + 14 }); const u = (R() - 0.5) * 6; trail(d + 8, 5, () => u); return 26; },
    combo(d) { items.push({ k: 'log', d: d + 12 }, { k: 'arch', d: d + 50 }); trail(d + 24, 6, (x) => 4 * Math.sin(x * 6.28)); return 60; },
    ramp(d) { items.push({ k: 'ramp', d: d + 6 }); const u = (R() - 0.5) * 6; trail(d + 20, 7, () => u, (x) => 2.6 + 4.2 * Math.sin(Math.PI * Math.min(1, x * 1.1)), 4); return 92; },
    buffalo(d) { const dir = R() < 0.5 ? -1 : 1; items.push({ k: 'buffalo', d: d + 26, u: -dir * 6.5, dir }); trail(d + 6, 6, () => -dir * 4.6); return 40; },
    snowballs(d) { items.push({ k: 'slide', d }); return 250; },
  };
  const put = (k, d, ...a) => d + make[k](d, ...a);
  // gentle opening: one move at a time
  let d = 70;
  for (const [k, ...a] of [['lean', 1], ['lean', -1], ['log'], ['arch'], ['ramp']]) d = put(k, d, ...a) + 30;
  let since = 0, last = '', slide = false;
  while (d < length - 235) {
    const p = d / length; let k;
    if (!slide && p > 0.4 && p < 0.5) { k = 'snowballs'; slide = true; }
    else if (since > 230) k = 'ramp';
    else { const bag = ['slalom', 'log', 'arch', 'lean', ...(p > 0.3 ? ['combo', 'slalom'] : []), ...(p > 0.5 && p < 0.8 ? ['buffalo', 'buffalo'] : [])].filter((x) => x !== last); k = bag[Math.floor(R() * bag.length)]; }
    const end = put(k, d); since = k === 'ramp' ? 0 : since + end - d; last = k;
    d = end + 34 - 14 * p;
  }
  put('ramp', length - 135);
  // power-ups float in the open stretches, far from anything solid
  const hard = items.filter((i) => i.k !== 'bell').map((i) => i.d), kinds = ['magnet', 'shield', 'turbo']; let next = 330, n = Math.floor(R() * 3);
  for (let x = 330; x < length - 200; x += 4) if (x >= next && hard.every((h) => Math.abs(h - x) > 10 && !(x > h && x - h < 28))) { items.push({ k: kinds[n++ % 3], gift: true, d: x, u: (R() - 0.5) * 8 }); next = x + 260; }
  return items.sort((a, b) => a.d - b.d);
}

// "Đua cờ": gates to thread left and right against the clock, with a jump now and then
export function buildFlags(from, to, R) {
  const items = []; let s = R() < 0.5 ? -1 : 1, n = 0;
  for (let d = from + 70; d < to - 90; n++, s = -s) {
    if (n % 14 === 13) { items.push({ k: 'ramp', d }); d += 100; continue; }
    items.push({ k: n % 2 ? 'flagA' : 'flagB', gate: true, d, u: s * (1.4 + R() * 3.2) }); d += 34 + R() * 10;
  }
  return items;
}
// "Tường dáng": snow walls with holes in the shape of poses. Any hole will do, but there are fewer and fewer: 8 at first, one at the end, and the walls come closer together
export const WALL_FIT = 1.5, MOST = 8; // metres the hero may be off the middle of a hole; holes in the first walls
export function buildWalls(from, to, R) {
  const items = [], part = (d) => (d - from) / (to - from); let last = [];
  const row = (d) => { // different poses side by side, the spare room shared out by chance
    const n = clamp(Math.ceil((MOST + 1) * (1 - part(d))), 1, MOST), few = n < 5, side = Math.min(7, 2.8 + n), all = Object.keys(HOLES).filter((p) => !few || !last.includes(p));
    for (;;) {
      const left = all.slice(), ids = Array.from({ length: n }, () => left.splice(Math.floor(R() * left.length), 1)[0]), at = [0]; for (let i = 1; i < n; i++) at.push(at[i - 1] + apart(ids[i - 1], ids[i]));
      const room = 2 * side - at[n - 1], push = ids.map(() => R() * room).sort((a, b) => a - b), holes = ids.map((pose, i) => ({ pose, u: at[i] + push[i] - side }));
      if (room >= 0 && !(few && holes.some((h) => Math.abs(h.u) < WALL_FIT + 0.4))) { last = ids; return holes; } // with few holes none is straight ahead of the middle: standing still does not get you through
    }
  };
  let holes = row(from + 110);
  for (let d = from + 110, next; d < to - 60; d = next) {
    items.push({ k: 'wall', d, u: 0, holes }); next = d + 92 - 30 * part(d); holes = row(next);
    const { u } = holes[Math.floor(R() * holes.length)]; for (let i = 0; i < 4; i++) items.push({ k: 'bell', d: d + 12 + i * 3.2, u, h: 0 }); // the bells point to one of the next holes
  }
  return items.sort((a, b) => a.d - b.d);
}
