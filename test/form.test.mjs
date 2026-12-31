// node test/form.test.mjs  -> the strokes of js/party/form.js: no jumps, the hips before the chest before the hand, nothing held goes through the hero, hands within reach
// (how they LOOK is judged by eye: formSheet() in test/show.js)
import assert from 'node:assert/strict';
import { form, mix, follow, FORM_NAMES } from '../js/party/form.js';
import { fineOf } from '../js/moves.js';
const numbers = (p, path = '', out = {}) => { for (const [k, v] of Object.entries(p)) if (typeof v === 'number') out[path + k] = v; else if (v && typeof v === 'object') numbers(v, path + k + '.', out); return out; };
const OPTIONS = [{}, { hand: 'L' }, { power: 0 }, { height: 0.5 }, { height: 2.2 }, { reach: 0.6 }, { reach: -0.6 }, { two: false }, { fore: true }, { dir: 'up' }, { dir: 'left' }, { dir: 'right', hand: 'L' }];
const smooth = (at, what, from = 0, to = 1) => { let was = null; for (let k = from; k <= to + 1e-9; k += 0.002) { const q = numbers(at(Math.min(to, k))); for (const [n, v] of Object.entries(q)) { assert.ok(Number.isFinite(v), `${what}: ${n} at ${k.toFixed(3)}`); if (was) assert.ok(Math.abs(v - was[n]) < 0.06, `${what}: ${n} jumps ${was[n]} -> ${v} at k=${k.toFixed(3)}`); } was = q; } };
for (const name of FORM_NAMES) for (const o of OPTIONS) {
  const what = `${name} ${JSON.stringify(o)}`; smooth((k) => form(name, k, o), what); smooth((w) => mix(form('ready', 0, o), form(name, 0, o), w), 'wind-up ' + what); smooth((w) => mix(form(name, 1, o), form('ready', 0, o), w), 'recovery ' + what);
  const p = form(name, 0.5, o); for (const s of ['L', 'R']) { assert.equal(p.hands[s].length, 3, what); assert.equal(p.feet[s].length, 5, what); }
}
assert.throws(() => form('cartwheel', 0));
{ const a = numbers(form('whirl', 0)), b = numbers(form('whirl', 0.999999)), c = numbers(form('whirl', 1.25)), d = numbers(form('whirl', 0.25)); for (const n in a) { assert.ok(Math.abs(a[n] - b[n]) < 1e-3, 'whirl goes round: ' + n); assert.ok(Math.abs(c[n] - d[n]) < 1e-9); } }
// left is the mirror of right
for (const name of ['forehand', 'bat', 'serve', 'volley']) { const R = form(name, 0.4), L = form(name, 0.4, { hand: 'L' }); assert.ok(Math.abs(R.hands.R[0] + L.hands.L[0]) < 1e-9 && Math.abs(R.twist + L.twist) < 1e-9 && R.hands.R[1] === L.hands.L[1], name); }
// the kinetic chain: going from wound up to followed through, the hips are half way before the chest is, and the chest before the hand
const half = (name, get) => { const a = get(form(name, 0)), b = get(form(name, 1)); for (let k = 0; k <= 1; k += 0.002) if ((get(form(name, k)) - (a + b) / 2) * Math.sign(b - a) >= 0) return k; return 1; };
for (const name of ['forehand', 'backhand', 'bat', 'serve', 'smash', 'toss', 'release']) { const hips = half(name, (p) => p.hips), chest = half(name, (p) => p.twist), hand = half(name, (p) => p.hands.R[name === 'release' ? 2 : 0]); assert.ok(hips < chest && chest < hand + 0.03, `${name}: hips ${hips.toFixed(2)}, chest ${chest.toFixed(2)}, hand ${hand.toFixed(2)}`); }

// Where the hero's shoulders, head and belly are for a pose (the man, as heroes.js builds him), to see that arms reach and nothing held goes through him
const rot = ([x, y, z], rx, ry, rz) => { let c = Math.cos(rz), s = Math.sin(rz); [x, y] = [x * c - y * s, x * s + y * c]; c = Math.cos(ry); s = Math.sin(ry); [x, z] = [x * c + z * s, -x * s + z * c]; c = Math.cos(rx); s = Math.sin(rx); [y, z] = [y * c - z * s, y * s + z * c]; return [x, y, z]; };
function body(p) {
  let hy = 0.98 + (p.dance.bob * 0.05 - 0.05) - p.sink; const hz = 0.06 - p.shift[1], hx = p.shift[0], C = Math.cos(p.hips), S = Math.sin(p.hips);
  for (const [f, s] of [[p.feet.L, -1], [p.feet.R, 1]]) { const far = Math.min(0.79, Math.hypot(f[0] - hx - s * 0.11 * C, -f[1] + 0.05 - hz + s * 0.11 * S)); hy = Math.min(hy, 0.29 + f[2] + Math.sqrt(0.799 ** 2 - far * far)); }
  const at = (x, y, z) => { const v = rot([x, y, z], -0.02 - p.bow, p.twist, -p.side); return [v[0] + hx, v[1] + hy, -(v[2] + hz)]; };
  return { shoulder: { L: at(-0.27, 0.52, 0), R: at(0.27, 0.52, 0) }, head: at(0, 0.9, -0.03), belly: [at(0, 0.12, 0), at(0, 0.45, 0)] };
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const toLine = (p, a, b) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2))); return dist(p, [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t]); };
const TOOL = { forehand: 0.55, backhand: 0.55, slice: 0.55, volley: 0.55, serve: 0.55, smash: 0.55, dink: 0.55, bat: 0.72, flip: 0.58, toss: 0.58, tap: 0.58, guard: 0.8, cut: 0.8, thrust: 0.8, parry: 0.8, lunge: 0.8, whirl: 0.48, release: 0.48 };
const worst = { reach: 0, head: 9, belly: 9 };
for (const [name, long] of Object.entries(TOOL)) for (const o of name === 'cut' || name === 'parry' ? ['down', 'up', 'left', 'right'].map((dir) => ({ dir })) : [{}]) for (let k = 0; k <= 1; k += 0.02) {
  const p = form(name, k, o), b = body(p), tool = p.tool.R, what = `${name} ${o.dir ?? ''} k=${k.toFixed(2)}`;
  const reach = dist(p.hands.R, b.shoulder.R), hand = reach <= 0.636 ? p.hands.R : b.shoulder.R.map((v, i) => v + ((p.hands.R[i] - v) * 0.636) / reach); // the rig stops at the end of the arm
  worst.reach = Math.max(worst.reach, reach); assert.ok(reach < 0.92, `${what}: hand ${reach.toFixed(2)} from the shoulder`);
  for (let q = 0.25; q <= 1; q += 0.05) { const at = hand.map((v, i) => v + tool[i] * long * q), head = dist(at, b.head), belly = toLine(at, ...b.belly); worst.head = Math.min(worst.head, head); worst.belly = Math.min(worst.belly, belly);
    assert.ok(head > 0.25, `${what}: through the head (${head.toFixed(2)})`); assert.ok(belly > 0.24, `${what}: through the belly (${belly.toFixed(2)})`); }
}
if (process.argv.includes('-v')) console.log(worst);
{ // the player's real hand takes over
  const fine = fineOf({ R: { x: 1.5, y: 0.5 } }), p = form('ready', 0), back = follow(p, 'R', fine.at('R'), 1, fine.line('R')), front = follow(p, 'R', fine.at('R'), 1, null, true);
  assert.ok(Math.abs(back.hands.R[0] - 0.54) < 1e-9 && Math.abs(back.hands.R[1] - 1.63) < 1e-9 && front.hands.R[0] === -back.hands.R[0] && back.hands.L === p.hands.L && back.tool.R[0] > 0 && Math.abs(Math.hypot(...back.tool.R.slice(0, 3)) - 1) < 1e-9);
  assert.deepEqual(follow(p, 'R', fine.at('R'), 0).hands.R, p.hands.R);
}
console.log('form: ok');
