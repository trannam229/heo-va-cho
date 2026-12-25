// node test/signs.test.mjs  -> rock, paper, scissors from drawn hands in any direction and size, and where the camera looks for a hand
import assert from 'node:assert/strict';
import { sign, count, crop, own } from '../js/signs.js';
import { rand } from './human.mjs';
const R = rand(3), finger = (x, straight, len = 0.035) => { let a = Math.PI / 2, px = x, py = 0.09, pz = 0; const out = [{ x: px, y: py, z: 0 }]; for (let k = 0; k < 3; k++) { a -= (1 - straight) * [1.2, 1.5, 0.9][k]; py += Math.sin(a) * len * (1 - k * 0.18); pz += Math.cos(a) * len * (1 - k * 0.18); out.push({ x: px, y: py, z: pz }); } return out; };
const hand = (f, thumb = 0.5) => [{ x: 0, y: 0, z: 0 }, ...[1, 2, 3, 4].map((k) => ({ x: -0.02 - k * 0.012 * thumb, y: 0.02 * k, z: 0 })), ...f.flatMap((s, i) => finger(-0.03 + i * 0.02, s))];
const turn = (p, a, b, k) => p.map(({ x, y, z }) => { const X = x * Math.cos(a) - y * Math.sin(a), Y = x * Math.sin(a) + y * Math.cos(a), Z = z * Math.cos(b) - X * Math.sin(b); return { x: (X * Math.cos(b) + z * Math.sin(b)) * k + R.n() * 0.0015 * k, y: Y * k + R.n() * 0.0015 * k, z: Z * k + R.n() * 0.003 * k }; });
const say = { bua: [[0, 0, 0, 0], [0.1, 0, 0.05, 0.1], [0.25, 0.1, 0.1, 0.2]], keo: [[1, 1, 0, 0], [0.9, 0.95, 0.1, 0.15], [0.85, 0.85, 0.25, 0.2]], bao: [[1, 1, 1, 1], [0.8, 0.9, 0.9, 0.75], [1, 1, 0.8, 0.7]] };
let right = 0, wrong = 0, n = 0; for (const [want, fs] of Object.entries(say)) for (const f of fs) for (let i = 0; i < 60; i++) { const s = sign(turn(hand(f, R.u()), R.u() * 6.28, (R.u() - 0.5) * 1.6, 0.5 + R.u())); n++; if (s === want) right++; else if (s) wrong++; }
assert.ok(right / n > 0.93, `read ${right} of ${n}`); assert.ok(wrong / n < 0.02, `${wrong} misread`); assert.equal(sign(hand([1, 0, 0, 0])), null, 'a pointing finger is no sign');
// 0 to 5 fingers, in any direction and size. The thumb stands out, or lies across the palm
const palm = (f, out) => { const p = hand(f); (out ? [[-0.035, 0.02], [-0.055, 0.045], [-0.07, 0.065], [-0.08, 0.085]] : [[-0.03, 0.025], [-0.035, 0.05], [-0.018, 0.065], [0, 0.07]]).forEach(([x, y], i) => (p[i + 1] = { x, y, z: out ? 0 : 0.02 })); return p; };
for (const [n, f, out] of [[0, [0, 0, 0, 0], 0], [1, [1, 0, 0, 0], 0], [1, [0, 0, 0, 0], 1], [2, [1, 1, 0, 0], 0], [2, [1, 0, 0, 0], 1], [3, [1, 1, 1, 0], 0], [3, [1, 1, 0, 0], 1], [3, [0.1, 1, 1, 1], 0], [4, [1, 1, 1, 1], 0], [4, [0.9, 0.9, 0.85, 0.9], 0], [5, [1, 1, 1, 1], 1], [5, [0.9, 0.85, 0.9, 0.8], 1]]) { let ok = 0; for (let i = 0; i < 80; i++) ok += count(turn(palm(f, out), R.u() * 6.28, (R.u() - 0.5) * 1.6, 0.5 + R.u())) === n; assert.ok(ok > 74, `${n} fingers: ${ok} of 80`); }
// the higher hand is the one shown; the crop is mirrored back to camera pixels and stays centred on the hand
const lm = { 13: { x: 0.5, y: 0.6, v: 1 }, 15: { x: 0.45, y: 0.5, v: 1 }, 14: { x: 0.8, y: 0.6, v: 1 }, 16: { x: 0.85, y: 0.8, v: 1 } }, q = crop(lm, 0.2, 4 / 3, 1280, 960);
assert.ok(Math.abs(q.x + q.s / 2 - (1 - 0.435 / (4 / 3)) * 1280) < 2 && Math.abs(q.y + q.s / 2 - 0.47 * 960) < 2, JSON.stringify(q)); assert.ok(crop(lm, 0.2, 4 / 3, 1280, 960, true).y > q.y, 'the other hand on request'); lm[15].v = lm[16].v = 0; assert.equal(crop(lm, 0.2, 4 / 3, 1280, 960), null);
// two hands in one cut-out: the one in the middle counts, unless nobody can tell which that is
const spot = (x, y) => Array.from({ length: 21 }, () => ({ x, y })); assert.equal(own([], []), null); assert.equal(own([spot(0.55, 0.5)], ['keo']), 'keo');
assert.equal(own([spot(0.9, 0.5), spot(0.52, 0.48)], ['bao', 'bua']), 'bua'); assert.equal(own([spot(0.42, 0.5), spot(0.6, 0.5)], ['bao', 'bua']), null); assert.equal(own([spot(0.42, 0.5), spot(0.6, 0.5)], ['keo', 'keo']), 'keo');
console.log('hands tests passed');
