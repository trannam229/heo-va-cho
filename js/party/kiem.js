// Đấu kiếm: wooden swords with tassels in the yard of the communal house. The blade is the player's own hand in every frame, a cut is a swing, and a parry is the blade really lying across it.
import { vi } from '../lang.js';
import { Round, clamp, mix, dots, secs, stars } from './base.js';
import { fineOf, strokeOf } from '../moves.js';
// Hands are in the player's own frame, as stroke.js tells them: shoulder widths from between the shoulders, x to the player's right, y up. The two face each other, so one's right is the other's left.
export const RULE = {
  time: 60, need: 6, salute: 2.5, pause: 1.2, // seconds, hits to win, the salute before the first cut and after every hit
  travel: 0.14, late: 0.12, quick: 0.08, sure: 7.5, hang: 0.45, swap: 0.65, // from the fastest moment of the hand to the blade arriving; then the hit stays open this long, because a camera tells of a parry or a step late (the computer's blade is never late, so a cut at it lands the moment it arrives); a riposte arrives sooner; a slow swing (under `sure` SW/s) may be a drawing back: it arrives after `hang`, and a faster one the other way within `swap` takes its place
  early: 0.1, after: 0.1, hold: 0.04, slow: 6, rested: 3.5, // a parry counts if the blade lies across within this time around the arrival, for at least `hold` seconds, held rather than swung (SW/s)
  angle: 40, side: 0.72, cross: 0, high: -0.15, low: -0.7, len: 2.2, span: 1.05, // degrees between blade and cut at least; how far out the hand must be on its own side and across the body; how high for a cut from above, how low for one from below; a blade's length in SW; how far above or below the hand an upright blade stops a level cut
  head: 0.35, ribs: -0.6, split: -0.3, // heights at which a level cut arrives, high and in the middle; from which hand height it is a high one
  step: 0.45, duck: 0.35, // a step aside (SW) that a cut from above or a thrust misses; how deep to duck under a high cut
  tire: 0.45, rest: 0.55, weak: 0.55, spent: 0.25, recover: [0.35, 0.35], // every cut adds `tire`, which fades by `rest` a second. Below `weak` a calm guard stops it, below `spent` it does nothing at all. The blade needs this long to come back (more when tired), and nobody parries with it meanwhile
  riposte: 0.6, clash: 0.12, again: 0.28, // the time after a good parry, during which the other one cannot answer; two cuts that arrive this close meet; one swing is one cut
  thrust: [0.35, 0.5, 0.3], // a thrust: the reach to the lens grows by this much to at least this, within so many seconds
  aid: { angle: 8, side: 0.2, time: 0.05, step: 0.1 }, // whoever is given help (all of it at aid 1) parries and dodges more easily
};
const { abs, min, max, hypot, cos, PI, round, sin } = Math;
export const CUTS = ['down', 'left', 'right', 'up', 'thrust'];
const sign = (h) => (h === 'L' ? -1 : 1);

// What a swing is as a cut, or null when it was only drawing the blade back: a cut sets off on the side it comes from. low: the blade was pointing down just before
export function kindOf(e, hand = 'R', low = false) {
  const s = sign(hand), fx = e.from.x * s, dx = e.dx * s;
  if (abs(e.dy) > abs(e.dx) * 1.2) return e.dy < 0 ? (e.from.y >= -0.25 ? 'down' : null) : e.from.y <= -0.9 || (low && e.from.y <= -0.25) ? 'up' : null;
  if (dx < 0 ? fx < 0.55 : fx > 0.28) return null; return e.dx < 0 ? 'left' : 'right';
}
// a slow swing that could as well be the blade being drawn back for the opposite one: it waits longer, so the real cut can take its place
const unsure = (kind, e, s) => e.speed < RULE.sure && ((kind === 'up' && e.from.y > -0.9) || (kind === 'left' && e.from.x * s < 0.9) || (kind === 'right' && e.from.x * s > -0.3));
// Is a blade at (x, y) pointing (lx, ly) across the cut a = { kind, dx, dy, high } made by the other one?
export function parries(q, a, hand = 'R', aid = 0) {
  const A = RULE.aid, angle = ((RULE.angle - A.angle * aid) * PI) / 180, slack = A.side * aid, { x, y, lx, ly } = q, x1 = x + lx * RULE.len, y1 = y + ly * RULE.len;
  if (a.kind === 'thrust') return abs(lx) >= 0.85 - slack && y >= -1.4 - slack && y <= 0.3 + slack && min(x, x1) <= 0.2 + slack && max(x, x1) >= -0.2 - slack;
  const cx = -a.dx, cy = a.dy; if (abs(lx * cx + ly * cy) > cos(angle)) return false; // mirrored: it travels the other way across the picture
  if (a.kind === 'down') return y >= RULE.high - slack && min(x, x1) <= 0.35 + slack && max(x, x1) >= -0.35 - slack;
  if (a.kind === 'up') return y <= RULE.low + slack && min(x, x1) <= 0.35 + slack && max(x, x1) >= -0.35 - slack;
  const from = cx < 0 ? 1 : -1, h = a.high ? RULE.head : RULE.ribs; if (x * from < (from === sign(hand) ? RULE.side : RULE.cross) - slack) return false;
  return abs(h - y) <= RULE.span + slack; // upright or hanging: the camera cannot always tell which way an upright blade points
}
// What a drawn-back blade is about to do: what anybody can see, the computer included
export function wound(c) {
  const s = sign(c.hand), { x, y } = c; if (y > 0.45) return { kind: 'down', high: true }; const high = y >= RULE.split;
  if (x * s > 0.95) return { kind: c.hand === 'L' ? 'right' : 'left', high }; if (x * s < -0.4) return { kind: c.hand === 'L' ? 'left' : 'right', high }; return y < -1.25 ? { kind: 'up', high: false } : null;
}

const SAMPLES = 48;
export class Game extends Round {
  constructor(o) {
    super({ ...o, time: RULE.time }); this.linger = 3; this.phase = 'salute'; this.wait = RULE.salute; this.nb = 0;
    this.p = [0, 1].map(() => ({ hand: 'R', x: 0.35, y: -0.75, lx: 0.2, ly: 0.98, ext: 0, v: 0, bx: 0, crouch: 0, use: { L: 0, R: 0 }, ring: Array.from({ length: SAMPLES }, () => ({ t: -9, x: 0, y: 0, lx: 0, ly: 1, v: 0, bx: 0, crouch: 0, ext: 0 })), head: 0,
      att: null, fat: 0, open: -9, rec: -9, stun: -9, rip: -9, ripAt: -9, hurt: -9, thrust: -9, live: false, score: 0, cuts: 0, strong: 0, parried: 0, ripostes: 0, dodged: 0, tries: 0 }));
  }
  update(dt, inputs) {
    if (!this.tick(dt)) return;
    inputs.forEach((q, i) => this.sample(this.p[i], q, dt));
    if (this.phase !== 'fight') { if ((this.wait -= dt) <= 0) { this.phase = 'fight'; for (const c of this.p) Object.assign(c, { att: null, rec: -9, open: -9, stun: -9, rip: -9 }); this.emit('go', { n: this.nb++ }); } }
    inputs.forEach((q, i) => { for (const e of q.ev) { if (e.k === 'start') { this.emit('start', { who: i, dx: e.dir.x, dy: e.dir.y }); } else if (e.k === 'stroke') this.cut(i, e); } this.lunge(i); });
    if (this.phase === 'fight') this.judge();
    const L = this.late; if (L && this.t >= L.at) { this.late = null; const d = this.p[L.j]; if (d.live && d.v < RULE.slow && parries(d, L.a, d.hand, this.aid[L.j] ?? 0)) this.emit('late', { who: L.j }); } // and a guard that got there just after is told so
    if (this.p.some((c) => c.score >= RULE.need)) this.finish();
  }
  // the sword goes to the hand that swings: two clear swings more than the other one. A stirring of the free hand moves nothing
  use(c, hand) { c.use[hand]++; const o = hand === 'L' ? 'R' : 'L'; if (hand !== c.hand && c.use[hand] > c.use[o] + 1) c.hand = hand; c.use[o] *= 0.7; c.use[hand] = min(4, c.use[hand]); }
  sample(c, q, dt) {
    c.live = q.live !== false; c.fat = max(0, c.fat - RULE.rest * dt); if (!c.live) return;
    const f = q.fine, at = f.at(c.hand, 0.05), l = f.line(c.hand), v = dt > 0 ? hypot(at.x - c.x, at.y - c.y) / dt : 0;
    c.v += (v - c.v) * min(1, dt * 25); c.x = at.x; c.y = at.y; c.lx = l.x; c.ly = l.y; c.ext = f.extend(c.hand); c.bx = f.x ?? 0; c.crouch = q.crouch ?? 0;
    const s = c.ring[(c.head = (c.head + 1) % SAMPLES)]; s.t = this.t; s.x = c.x; s.y = c.y; s.lx = c.lx; s.ly = c.ly; s.v = c.v; s.bx = c.bx; s.crouch = c.crouch; s.ext = c.ext;
  }
  // the reach grew in a moment: the arm went out at the lens. Oldest first, so that drawing the arm home is not a thrust
  grew(c, at) { const [by, to, within] = RULE.thrust; let lo = 9; for (let n = 1; n <= SAMPLES; n++) { const s = c.ring[(c.head + n) % SAMPLES]; if (s.t < at - within || s.t > at + 0.15) continue; if (s.ext >= to && s.ext - lo >= by) return true; lo = min(lo, s.ext); } return false; }
  // the arm going out at the lens: at chest height, and not the end of a cut
  lunge(i) { const c = this.p[i]; if (!c.live || this.t - c.thrust < 0.7 || (c.att && !c.att.unsure && this.t - c.att.t < 1) || c.v > 7 || c.y < -1.1 || c.y > 0.4 || !this.grew(c, this.t)) return; this.cut(i, { age: 0.03, thrust: 1, dx: 0, dy: 0, x: c.x, y: c.y, speed: 8, hand: c.hand }); }
  // the body x of fighter c about time t
  bxAt(c, t) { let best = c.bx, d = 9; for (const s of c.ring) if (s.t > -9 && abs(s.t - t) < d) { d = abs(s.t - t); best = s.bx; } return best; }
  cut(i, e) {
    const c = this.p[i], o = this.p[1 - i], t = this.t - min(0.4, e.age ?? 0); if (t < c.stun) return; if (this.phase !== 'fight') { c.fat = min(1.5, c.fat + RULE.tire / 2); return; } // swinging in the pause tires too
    if (e.hand && !e.thrust) { if (!e.two) this.use(c, e.hand); if (!e.two && e.hand !== c.hand) return; }
    const poke = e.thrust || (this.grew(c, t) && this.t - c.thrust >= 0.7 && abs(e.dx) < 0.8), kind = poke ? 'thrust' : kindOf(e, c.hand, c.ring.some((q) => q.ly < -0.1 && q.t >= t - 0.5 && q.t < t)); if (!kind) return;
    const w = c.att; if (w && !w.done && w.unsure && t - w.t < RULE.swap && (kind === 'thrust' || (e.speed > w.speed * 1.2 && e.dx * w.dx + e.dy * w.dy < -0.3))) { c.att = null; c.fat = max(0, c.fat - RULE.tire); c.cuts--; c.strong -= w.s >= RULE.weak; c.rec = -9; }
    if (c.att && t - c.att.t < RULE.again) { if (kind === 'thrust' && c.att.kind === 'up') { c.att.kind = 'thrust'; c.thrust = t; } return; } if (kind !== 'thrust' && t - c.thrust < 0.35) return;
    if (kind === 'thrust') c.thrust = t;
    const rip = t <= c.rip && t >= c.ripAt - 0.15, back = !rip && t < c.rec - 0.2, s = rip ? 1 : clamp(1 - c.fat, 0, 1) * (back ? 0.5 : 1), maybe = !rip && !poke && unsure(kind, e, sign(c.hand)), T = t + (rip ? RULE.quick : maybe ? RULE.hang : RULE.travel); c.fat = min(1.5, c.fat + (rip ? 0 : RULE.tire)); c.cuts++;
    c.att = { kind, t, T, due: max(this.t, T + (this.solo && i === 0 ? 0 : RULE.late)), s, rip, unsure: maybe, high: kind === 'down' || (kind !== 'thrust' && kind !== 'up' && e.y >= RULE.split), dx: e.dx, dy: e.dy, speed: e.speed, aim: this.bxAt(o, t - 0.25), done: false };
    c.open = t - 0.05; c.rec = T + RULE.recover[0] + RULE.recover[1] * min(1, c.fat); if (rip) { c.rip = -9; c.ripostes++; } c.strong += s >= RULE.weak;
    this.emit('cut', { who: i, kind, s, rip });
  }
  judge() {
    const due = [0, 1].filter((i) => this.p[i].att && !this.p[i].att.done).sort((a, b) => this.p[a].att.T - this.p[b].att.T); if (!due.length) return;
    if (due.length === 2) { const a = this.p[0].att, b = this.p[1].att; if (abs(a.T - b.T) <= RULE.clash && a.s >= RULE.weak && b.s >= RULE.weak && !a.rip && !b.rip) { if (this.t >= min(a.due, b.due)) { a.done = b.done = true; this.emit('clash', { kind: a.kind }); } return; } }
    for (const i of due) { const a = this.p[i].att; if (this.phase === 'fight' && a && !a.done && this.t >= a.due) this.resolve(i); }
  }
  resolve(i) {
    const c = this.p[i], j = 1 - i, d = this.p[j], a = c.att, aid = this.aid[j] ?? 0, A = RULE.aid; a.done = true;
    if (this.unswing(c, a) || (d.att && this.unswing(d, d.att))) if (!c.att) return;
    const out = (res, extra) => { a.res = res; this.emit(res, { who: j, by: i, kind: a.kind, high: a.high, ...extra }); };
    if (!d.live) return this.score(i, j, a); // nobody there to hit back, but nobody gets a free win from it either: see result()
    const lo = a.T - RULE.early - A.time * aid, hi = a.T + RULE.after + A.time * aid; let held = 0, moved = 0, low = 0, last = null, early = false;
    for (let n = SAMPLES - 1; n >= 0; n--) { const s = d.ring[(d.head - n + SAMPLES) % SAMPLES]; if (s.t < lo || s.t > hi) { if (s.t < lo) { last = s; early ||= s.t > lo - 0.4 && s.v < RULE.slow && parries(s, a, d.hand, aid); } continue; } const dt = last ? min(0.05, s.t - last.t) : 1 / 60; last = s;
      moved = max(moved, abs(s.bx - a.aim)); low = max(low, s.crouch); const open = s.t >= d.open && s.t < d.rec; if (s.v < RULE.slow && !open && s.t >= d.stun && parries(s, a, d.hand, aid)) held += dt; }
    const straight = a.kind === 'down' || a.kind === 'thrust';
    if (!a.rip && held >= RULE.hold - 1e-6) { d.parried++; d.fat = 0; d.att = null; d.rec = -9; c.stun = this.t + RULE.riposte; c.rec = c.stun; c.open = a.t; d.ripAt = this.t; d.rip = this.t + RULE.riposte; return out('parry'); }
    if (straight && moved >= RULE.step - A.step * aid) { d.dodged++; return out('dodge', { how: 'step' }); }
    if (!straight && a.high && a.kind !== 'up' && low >= RULE.duck - A.step * aid) { d.dodged++; return out('dodge', { how: 'duck' }); }
    if (a.s < RULE.spent) return out('spent', { who: i });
    if (a.s < RULE.weak && this.calm(d)) return out('glance');
    this.late = { at: this.t + 0.22, a, j }; this.score(i, j, a, early && !held);
  }
  // A blade come to rest lying across (up high), or standing upright beside the body, was a guard being raised and not a cut: take it back
  unswing(c, a) {
    if (a.rip || a.res || c.v >= RULE.rested || !((a.kind === 'thrust' && abs(c.ly) < 0.5 && c.y >= -0.8) || (a.kind === 'up' && abs(c.ly) < 0.45 && c.y >= 0.2) || (a.kind !== 'thrust' && a.kind !== 'down' && c.ly > 0.85 && c.y < 0.3 && c.y > -1.1 && (c.x < 0.1 || c.x > 0.75)))) return false;
    c.att = null; c.fat = max(0, c.fat - RULE.tire); c.cuts--; c.strong -= a.s >= RULE.weak; c.rec = c.open = -9; return true;
  }
  calm(c) { return c.live && this.t - c.open > 0.8 && c.v < 3 && c.y > -1.4; }
  score(i, j, a, early) {
    const c = this.p[i], d = this.p[j]; a.res = 'hit'; c.score++; d.hurt = this.t; if (d.att) d.att.done = true; this.phase = 'pause'; this.wait = RULE.pause; this.emit('hit', { who: j, by: i, kind: a.kind, high: a.high, rip: a.rip, early, power: clamp((a.speed - 4) / 8, 0, 1) });
  }
  hud() { const [a, b] = this.p.map((c) => c.score); return { a, b, mid: secs(this.left), note: vi`Đến ${RULE.need} điểm`, bar: this.left / RULE.time }; }
  cue(i) {
    const c = this.p[i], o = this.p[1 - i]; if (this.over) return null;
    if (this.t < c.rip) return { icon: 'swing', word: vi`Phản đòn!`, kind: 'now', k: (c.rip - this.t) / RULE.riposte };
    if (this.phase !== 'fight') return this.nb === 0 ? { icon: 'swing', word: vi`Chào nhau!`, kind: '' } : null;
    const w = c.parried + c.dodged < 2 && o.live && wound(o); // a teacher for the first ones: what the drawn-back blade is about to do, seen from here
    if (w) return w.kind === 'down' ? { icon: 'parry', word: vi`Đỡ trên đầu!`, kind: 'stop' } : w.kind === 'up' ? { icon: 'parry', word: vi`Đỡ thấp!`, kind: 'stop' } : { icon: 'parry', word: w.kind === 'left' ? vi`Đỡ bên trái!` : vi`Đỡ bên phải!`, kind: 'stop' };
    if (c.fat > 1) return { icon: 'still', word: vi`Đừng vung loạn!`, kind: 'stop' };
    return c.cuts < 3 ? { icon: 'swing', word: vi`Vung tay để chém!`, kind: 'now' } : null;
  }
  result() {
    // most of it is for fighting properly (four cuts with the arm not worn out), so that somebody who takes on a sharper computer does not stand lower for losing to it; see edge in list.js
    const [x, y] = this.p, pts = (c, o) => min(4, c.strong) * 1100 + c.score * 500 + c.parried * 350 + c.ripostes * 500 + c.dodged * 250 + (c.score > o.score ? 1000 : 0), v = [min(20000, pts(x, y)), min(20000, pts(y, x))];
    const winner = x.score === y.score ? null : +(y.score > x.score), big = `${x.score} : ${y.score}`, sub = vi`Đấu kiếm, sân đình ngày hội`, both = (k) => `${x[k]} : ${y[k]}`, tight = big.replaceAll(' ', '');
    if (this.solo) return { value: v[0], big, sub, winner, stars: stars(v[0], 5000, 7500), rows: [[vi`Điểm`, dots(v[0])], [vi`Chém trúng`, x.score], [vi`Đỡ được`, x.parried], [vi`Phản đòn`, x.ripostes], [vi`Né được`, x.dodged]], stats: [[tight, vi`điểm trúng`], [x.parried, vi`lần đỡ`], [dots(v[0]), vi`điểm`]] };
    return { value: max(...v), big, sub, winner, stars: stars(max(...v), 5000, 7500), rows: [[vi`Chém trúng`, big], [vi`Đỡ được`, both('parried')], [vi`Phản đòn`, both('ripostes')], [vi`Né được`, both('dodged')]], stats: [[tight, vi`điểm trúng`], [both('parried').replaceAll(' ', ''), vi`lần đỡ`], [both('ripostes').replaceAll(' ', ''), vi`phản đòn`]] };
  }
}

// ---- hands made of numbers, for the computer and for keys. Right hand holds the sword
const REST = { x: 0.35, y: -0.75, lx: 0.2, ly: 0.98, ext: 0, bx: 0, crouch: 0 };
// where a cut is drawn back to and where it ends; high/mid for the level ones
const SHAPE = (kind, high) => { const h = high ? 0.1 : -0.65; return {
  down: [{ x: 0.3, y: 0.85, lx: 0.1, ly: 1 }, { x: 0.1, y: -0.95, lx: -0.35, ly: -0.45 }],
  left: [{ x: 1.35, y: h, lx: 0.95, ly: 0.35 }, { x: -0.65, y: h - 0.2, lx: -1, ly: 0.05 }],
  right: [{ x: -0.6, y: h, lx: -0.95, ly: 0.35 }, { x: 1.35, y: h - 0.2, lx: 1, ly: 0.05 }],
  up: [{ x: 0.3, y: -1.3, lx: -0.2, ly: -1 }, { x: 0.45, y: 0.75, lx: 0.2, ly: 1 }],
  thrust: [{ x: 0.65, y: -0.55, lx: 0.1, ly: 1 }, { x: 0.4, y: -0.3, lx: 0, ly: 1, ext: 1 }],
}[kind]; };
// where the blade goes to stop a cut the other one makes (their frame)
const GUARD = (a) => ({ down: { x: 0.25, y: 0.35, lx: -1, ly: 0.12 }, up: { x: 0.25, y: -1.05, lx: -1, ly: 0 }, thrust: { x: 0.55, y: -0.5, lx: -0.95, ly: 0.3 }, left: { x: -0.35, y: a.high ? -0.3 : -0.8, lx: 0, ly: 1 }, right: { x: 0.9, y: a.high ? -0.3 : -0.8, lx: 0.05, ly: 1 } })[a.kind];
const glide = (m, to, rate, dt) => { const k = 1 - Math.exp(-rate * dt); for (const n in REST) m[n] += ((to[n] ?? REST[n]) - m[n]) * k; };
const stroke = (kind, high) => { const [a, b] = SHAPE(kind, high), dx = b.x - a.x, dy = b.y - a.y, l = hypot(dx, dy) || 1; return strokeOf({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, dx: kind === 'thrust' ? 0 : dx / l, dy: kind === 'thrust' ? 0 : dy / l, from: { x: a.x, y: a.y }, thrust: kind === 'thrust' ? 1 : 0 }); };
const hands = (m) => fineOf({ R: { x: m.x, y: m.y, line: { x: m.lx / (hypot(m.lx, m.ly) || 1), y: m.ly / (hypot(m.lx, m.ly) || 1) }, extend: m.ext }, L: { x: -0.45, y: -0.85 }, x: m.bx });
const WIND = 0.16, STRIKE = 0.12;
// swings the hands m through the cut being made (m.cut = { kind, high, k }); true once, at its fastest moment
function swing(m, dt) {
  const q = m.cut; if (!q) return false; const was = q.k, [a, b] = SHAPE(q.kind, q.high); q.k += dt; if (q.k < 0) { glide(m, a, 24, dt); return false; } // k < 0: still being drawn back
  const u = clamp(q.k / STRIKE, 0, 1), e = u * u * (3 - 2 * u); for (const n of ['x', 'y', 'lx', 'ly', 'ext']) m[n] = mix(a[n] ?? 0, b[n] ?? 0, e); if (q.k > STRIKE + 0.12) m.cut = null; return was < STRIKE / 2 && q.k >= STRIKE / 2;
}

// Plays with the same hands as a person. It sees only the blade on the screen, and late: skill 0.15 slow and open, 1.2 quicker than any person
export class Bot {
  constructor({ skill = 0.6, rand = Math.random } = {}) { const k = clamp((skill - 0.15) / 1.05, 0, 1); Object.assign(this, { skill, k, rand, m: { ...REST }, plan: null, next: 1.6 + rand(), def: null, seen: 0, riposte: -1, react: mix(0.36, 0.17, k), tell: mix(0.6, 0.25, k) }); }
  pick() { const r = this.rand(), kind = r < 0.3 ? 'down' : r < 0.55 ? 'left' : r < 0.73 ? 'right' : r < 0.9 ? 'thrust' : 'up'; return { kind, high: this.rand() < 0.55 }; }
  input(G, i, dt) {
    const { m, k, rand: R } = this, c = G.p[i], o = G.p[1 - i], ev = [], fight = G.phase === 'fight' && !G.over, lag = () => this.react * (0.9 + 0.35 * R());
    if (!fight) { this.plan = this.def = null; m.cut = null; this.seen = 0; glide(m, REST, 8, dt); this.next = max(this.next, G.t + mix(1.6, 1.5, k) + R() * mix(1.6, 1.2, k)); return { fine: hands(m), ev, crouch: 0, energy: 0.5 }; }
    // defence: the cut that is coming (told when the other hand is already moving), or else a blade drawn back long enough
    const a = o.att && !o.att.done && o.att, w = wound(o); this.seen = w ? this.seen + dt : 0;
    if (a && this.def?.att !== a) { const read = this.def && !this.def.att && this.def.kind === a.kind; this.def = read ? { ...this.def, att: a, until: a.T + 0.2 } : { att: a, kind: a.kind, high: a.high, at: a.t - 0.1 + lag(), until: a.T + 0.2, how: this.choose(a.kind, a.high) }; }
    else if (!a && !this.def && w && this.seen > this.react && !(this.plan && this.plan.at + this.plan.tell - G.t < 0.15)) { this.def = { kind: w.kind, high: w.high, at: G.t, until: G.t + 0.7, how: R() < mix(0.45, 0.97, k) ? this.choose(w.kind, w.high) : 'none' }; }
    if (this.def && G.t > this.def.until) this.def = null;
    // attack: now and then; at once into an opening; straight back after a parry
    if (c.rip > G.t && this.riposte !== c.ripAt) { this.riposte = c.ripAt; if (R() < mix(0.35, 0.95, k)) { this.plan = { ...this.pick(), at: G.t + lag() * 0.6, tell: mix(0.16, 0.06, k) }; this.def = null; } }
    else if (!this.plan && !m.cut && G.t >= this.next && !(this.def && this.def.how !== 'none' && G.t >= this.def.at)) this.plan = { ...this.pick(), at: G.t, tell: this.tell, feint: this.skill >= 0.7 && R() < 0.3 };
    else if (!this.plan && !m.cut && (o.stun > G.t || (o.att?.done && o.rec > G.t + 0.2)) && this.next - G.t > 0.2 && R() < dt * mix(0.5, 4, k)) this.next = G.t + lag() * 0.5;
    const d = this.def, guarding = d && d.how !== 'none' && G.t >= d.at; let to = REST, rate = 9;
    if (guarding && (!this.plan || d.att)) { this.plan = null; this.next = max(this.next, G.t + mix(0.9, 0.25, k)); rate = mix(16, 40, k); if (d.how === 'parry') to = GUARD(d); else if (d.how === 'step') to = { ...REST, bx: (d.side ??= R() < 0.5 ? -0.85 : 0.85) }; else to = { ...REST, y: -1, crouch: 0.75 }; }
    else if (this.plan && G.t >= this.plan.at) { const P = this.plan, [from] = SHAPE(P.kind, P.high); to = from; rate = 3.2 / max(0.06, P.tell); if (G.t >= P.at + P.tell) { if (P.feint) { Object.assign(P, this.pick(), { feint: false, at: G.t, tell: mix(0.3, 0.18, k) }); } else { m.cut = { kind: P.kind, high: P.high, k: 0 }; this.plan = null; this.next = G.t + mix(4.6, 3.8, k) * (0.65 + R() * 0.7); } } }
    if (m.cut) { if (swing(m, dt)) ev.push(stroke(m.cut.kind, m.cut.high)); } else glide(m, to, rate, dt);
    return { fine: hands(m), ev, crouch: m.crouch, energy: 1 };
  }
  choose(kind, high) { const R = this.rand, k = this.k; if (R() > mix(0.35, 0.95, k)) return 'none'; if (R() < 0.3) { if (kind === 'down' || kind === 'thrust') return 'step'; if (high && kind !== 'up') return 'duck'; } return 'parry'; }
}
// A tap of an arrow is a cut that way (↑ from above, ↓ a thrust). Held, the blade stops a cut from that side; ← → also step aside, ↓ ducks
const TAP = { u: 'down', d: 'thrust', l: 'left', r: 'right' };
const HELD = { u: GUARD({ kind: 'down' }), d: { x: 0.25, y: -1.05, lx: -1, ly: 0, crouch: 0.75 }, l: { x: -0.4, y: -0.5, lx: 0, ly: 1, bx: -0.8 }, r: { x: 0.95, y: -0.5, lx: 0.05, ly: 1, bx: 0.8 } };
export function keys(K, dt, mem) {
  const m = (mem.m ??= { ...REST }), ev = []; mem.down ??= {}; let held = null;
  for (const k of 'udlr') {
    if (K[k] || K.hits.includes(k)) mem.down[k] = (mem.down[k] ?? 0) + (K[k] ? dt : 0.01);
    if (!K[k] && mem.down[k] !== undefined) { if (mem.down[k] < 0.22) m.cut = { kind: TAP[k], high: true, k: -WIND }; delete mem.down[k]; }
    else if (K[k]) held = k;
  }
  if (m.cut && !(held && mem.down[held] >= 0.22)) { if (swing(m, dt)) ev.push(stroke(m.cut.kind, m.cut.high)); }
  else { m.cut = null; glide(m, held ? HELD[held] : REST, held ? 26 : 10, dt); }
  return { fine: hands(m), ev, crouch: m.crouch, energy: 1 };
}
