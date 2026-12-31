// What the two games with a stick share (bóng chày, đánh khăng): the flight of a struck thing, and reading a swing. No DOM: runs in Node.
const { hypot, min, max, ceil, exp } = Math;
export const GRAVITY = 9.8;
const clamp = (v, a, b) => min(b, max(a, v));
export const gauss = (rand) => Math.sqrt(-2 * Math.log(1 - rand() * 0.999999)) * Math.cos(6.2832 * rand());

// The whole flight of a ball or a khăng con, worked out the moment it is struck: gravity, drag (k, per metre), a bounce that loses speed, then it rolls and stops. p, v: { x, y, z }. y 0 is the ground.
const STEP = 1 / 120;
export function flight(p, v, { k = 0, bounce = 0.42, rub = 0.62, size = 0.04, max: long = 8, fence = Infinity, wall = 0 } = {}) {
  const n = ceil(long / STEP) + 1, P = new Float32Array(n * 3), hits = []; let { x, y, z } = p, { x: vx, y: vy, z: vz } = v, apex = y, land = null, rolling = false, i = 0;
  for (;; i++) {
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; if (i === n - 1 || (rolling && hypot(vx, vz) < 0.35)) break;
    if (rolling) { const f = exp(-3.2 * STEP); vx *= f; vz *= f; } else { const s = k * hypot(vx, vy, vz) * STEP; vx -= vx * s; vz -= vz * s; vy -= vy * s + GRAVITY * STEP; }
    x += vx * STEP; y += vy * STEP; z += vz * STEP; apex = max(apex, y);
    const out = hypot(x, z); if (out >= fence && out < fence + 0.5 && y < wall && vx * x + vz * z > 0) { const into = ((vx * x + vz * z) / (out * out)) * 1.3; vx -= into * x; vz -= into * z; vx *= 0.6; vz *= 0.6; hits.push((i + 1) * STEP); } // off the fence
    if (!rolling && y <= size && vy < 0) { const t = (i + 1) * STEP; y = size; land ??= { t, x, z }; hits.push(t); vy = -vy * bounce; vx *= rub; vz *= rub; if (vy < 0.9) { vy = 0; rolling = true; } }
  }
  const end = i * STEP, rest = { t: end, x, z };
  return {
    end, apex, hits, rest, land: land ?? rest,
    // where it is t seconds after it was struck, into o
    at(t, o = {}) { const u = clamp(t / STEP, 0, i), j = min(i - 1, Math.floor(u)), f = u - j, a = max(0, j) * 3, b = a + 3; o.x = P[a] + (P[b] - P[a]) * f; o.y = P[a + 1] + (P[b + 1] - P[a + 1]) * f; o.z = P[a + 2] + (P[b + 2] - P[a + 2]) * f; return o; },
  };
}

// The height in metres of the bat or stick for a hand at y shoulder widths (0 = the shoulders): people swing around the chest, the ball comes between knee and chest
export const batHeight = (y) => clamp(1.15 + y * 0.55, 0.35, 1.7);
export const handHeight = (h) => (h - 1.15) / 0.55;
// Is this stroke a level swing for somebody who holds the stick on side s (+1 right-handed)? It goes across towards the other side and comes through past the middle: a swing that is stopped half way is none,
// and the way back to get ready goes the other way. The smallest gentle swing still passes.
export const through = (e, s) => e.dx * s < -0.55 && e.arc >= 0.5 && e.speed >= 3.5 && e.from.x * s + e.dx * s * e.arc < 0.35;
// how hard, 0..1: from a gentle swing to all one has
export const power = (speed, soft = 4, hard = 20) => clamp((speed - soft) / (hard - soft), 0, 1);
