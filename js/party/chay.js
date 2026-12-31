// Bóng chày: one pitches, one bats, five pitches, then the other way round, two times over. The batter swings a bat with real hands: the moment sends the ball left or right,
// the height of the bat against the ball lifts it or drives it into the ground, the speed of the hands sends it far. The pitcher throws over the shoulder: faster hands, faster ball;
// the way the arm goes is where it goes; an arm that sweeps across makes it curve. The snowmen in the field run and catch by themselves.
import { vi } from '../lang.js';
import { Round, clamp, mix, dots, stars } from './base.js';
import { flight, gauss, through, power, batHeight, handHeight } from './stick.js';
import { fineOf, strokeOf } from '../moves.js';
const { abs, min, max, hypot, sin, cos, atan2, sign, PI } = Math, DEG = PI / 180;

// Arena frame: the plate at the origin, x to the batter's screen right, z towards the batter's camera. The pitcher stands at z = -mound.
export const RULE = {
  halves: 4, pitches: 5, ready: 0.4, auto: 2.6, held: 1.5, swap: 1.1, // half innings and pitches in each; the breath before a pitch, how long the pitcher may take (longer while a hand is up), the change of sides
  mound: 12, release: { x: -0.46, y: 1.9 }, zone: { x: 0.26, lo: 0.62, hi: 1.28 }, contact: -0.25, // where the ball leaves a right hand, the strike zone on the plate, and where bat meets ball
  speed: [10, 17], auto_speed: 12, // m/s of a gentle and of a hard throw
  window: 0.17, sweet: 0.028, late: 0.25, miss: 0.62, // seconds early or late a swing still meets the ball, the middle of the bat, how long after the window a late report is waited for, and how far above or below the ball the bat may pass
  fair: 45, fence: 41, wall: 1.5, // degrees either side of the middle; the fence in metres and its height
  fielders: [[-6.5, -13], [6.5, -13], [-15, -26], [0, -32], [15, -26]], run: 3.7, react: 0.65, reach: 0.7, high: 2.2, // where the snowmen stand, how fast they are, and how high they get a hand to
  single: 20, double: 29, stop: 16, // metres: fielded short of these it is one base, two bases, else three; an infielder who gets it before `stop` metres throws the batter out
};
const Z = RULE.zone;
// The pitch as a function of seconds after the release: it drops as a thrown ball does, and a curve breaks late
export function pitchAt(q, t, o = {}) { const u = max(0, t) / q.T; o.x = q.fx + (q.tx - q.c - q.fx) * min(u, 1.25) + q.c * min(u, 1.25) ** 3; o.z = -RULE.mound + 0.45 + q.v * t; o.y = max(0.04, q.fy + q.vy * t - 4.9 * t * t); return o; }
function pitchOf(t0, { x = 0, y = 0.95, v = 12, curve = 0, hand = 1 }) {
  const z0 = -RULE.mound + 0.45, T = -z0 / v, fx = RULE.release.x * hand, fy = RULE.release.y, q = { t0, T, v, fx, fy, tx: x, c: curve * 0.42, vy: (y - fy + 4.9 * T * T) / T, curve, hand }, p = pitchAt(q, (RULE.contact - z0) / v); q.tc = (RULE.contact - z0) / v; q.h = p.y; q.px = p.x;
  const at = pitchAt(q, T); q.good = abs(at.x) <= Z.x && at.y >= Z.lo && at.y <= Z.hi; return q;
}
// What the snowmen make of a struck ball: who gets it where and when, and how many bases it is worth
export function field(path, az) {
  const R = RULE; let homer = null, got = null;
  for (let t = 0; t <= path.end && !homer; t += 1 / 60) { const b = path.at(t); if (hypot(b.x, b.z) >= R.fence) { if (b.y > R.wall) homer = t; break; } }
  if (abs(az) > R.fair) return { out: 'foul', bases: 0, t: min(1.4, path.land.t), who: -1, at: path.land };
  for (let i = 0; i < R.fielders.length; i++) { const [fx, fz] = R.fielders[i];
    for (let t = R.react; t <= path.end + 4 && t < (got?.t ?? 99) && t < (homer ?? 99); t += 1 / 60) { const b = path.at(t); if (b.y < R.high && hypot(b.x - fx, b.z - fz) <= (t - R.react) * R.run + R.reach) { got = { t, who: i, at: { x: b.x, y: b.y, z: b.z } }; break; } }
  }
  if (homer !== null) return { out: 'homer', bases: 4, t: homer, who: -1, at: path.at(homer) };
  got ??= { t: path.end, who: 3, at: { ...path.rest, y: 0.04 } };
  const far = hypot(got.at.x, got.at.z);
  if (got.t < path.land.t - 1e-6) return { out: 'caught', bases: 0, ...got };
  if (got.who < 2 && far < R.stop) return { out: 'stopped', bases: 0, ...got };
  return { out: 'safe', bases: far < R.single ? 1 : far < R.double ? 2 : 3, ...got };
}

export class Game extends Round {
  constructor(o) {
    super({ ...o, time: Infinity }); this.half = 0; this.k = 0;
    this.p = [0, 1].map(() => ({ runs: 0, hits: 0, far: 0, homers: 0, sweet: 0, strikes: 0, thrown: 0, swings: 0, hand: 1, high: -9, fast: 0 })); this.next_();
  }
  get bat() { return this.half % 2; }
  get pit() { return 1 - this.bat; }
  get mult() { return this.k === RULE.pitches - 1 ? 2 : 1; } // the last pitch of each turn counts double
  next_() { this.phase = 'ready'; this.pt = 0; this.pitch = this.swing = this.hit = this.throwing = null; this.call = null; }
  update(dt, inputs) {
    if (!this.tick(dt)) return; this.pt += dt; const R = RULE, B = this.bat, P = this.pit, f = inputs[P].fine;
    if (max(f.at('L').y, f.at('R').y) > 0.15) this.p[P].high = this.t; // a hand is up: the pitcher is getting ready to throw
    if (this.phase === 'ready') { if (this.pt >= R.ready) { this.phase = 'wind'; this.pt = 0; this.emit('wind', { who: P }); } }
    else if (this.phase === 'wind') {
      for (const e of inputs[P].ev) if (e.k === 'stroke' && !e.press) this.throwOf(e, f);
      if (this.throwing && this.t >= this.throwing.at + 0.1) this.release(this.throwing.q, true);
      else if (!this.throwing && this.pt > R.auto && (this.t - this.p[P].high > 0.4 || this.pt > R.auto + R.held)) this.release({ v: R.auto_speed }, false);
    } else if (this.phase === 'fly') {
      for (const e of inputs[B].ev) if (e.k === 'stroke' && !e.release && !this.swing) this.swingAt(e, inputs[B]);
      if (!this.swing && this.t - this.pitch.t0 > this.pitch.tc + this.window(B) + R.late) this.take_();
    } else if (this.phase === 'story') { if (this.pt >= this.dur) this.after(); }
    else if (this.phase === 'swap') { if (this.pt >= R.swap) this.next_(); }
  }
  window(i) { return RULE.window * (1 + 0.6 * (this.aid[i] ?? 0)); }
  // a stroke of the pitcher: a throw is a hand coming down from above the shoulder. Wait a tenth of a second for the rest of the arm and take the fastest report
  throwOf(e, f) {
    const at = this.t - e.age, p = this.p[this.pit]; if (at < this.t - this.pt - 0.05) return;
    if (e.aim) { this.throwing = { at, q: { x: -e.aim.x, y: e.aim.y, v: mix(...RULE.speed, e.aim.v), curve: -e.aim.curve, hand: 1 } }; return; }
    if (e.dy > 0.35 || e.speed < 4.5 || at - p.high > 0.55) return; const t = this.throwing; if (t && e.speed <= t.speed) return;
    const ago = -e.age, top = (h) => max(f.at(h, ago - 0.2).y, f.at(h, ago - 0.1).y), h = top('L') > top('R') ? 'L' : 'R', a = f.at(h, ago - 0.07), b = f.at(h, ago + 0.07), moved = hypot(b.x - a.x, b.y - a.y) / 0.14 > 3;
    let vx = moved ? b.x - a.x : e.dx, vy = moved ? b.y - a.y : e.dy; if (vy > 0.02) { vx = e.dx; vy = e.dy; } const n = hypot(vx, vy) || 1; vx /= n; vy /= n;
    // the pitcher's camera looks towards the batter, so the screen's right there is the arena's left. A natural throw of a right hand goes down and a little across
    const hand = h === 'L' ? -1 : 1, bend = clamp((abs(vx) - 0.76) / 0.18, 0, 1) * sign(vx), aim = clamp((atan2(vx, -vy) + 0.62 * hand) * 0.75, -0.6, 0.6) * (1 - abs(bend)), rel = f.at(h, ago).y, v = mix(...RULE.speed, power(e.speed, 6, 24));
    this.throwing = { at: t?.at ?? at, speed: e.speed, q: { x: -aim - bend * 0.12, y: clamp(0.95 + (rel - 0.1) * 0.4, 0.4, 1.55), v, curve: -bend, hand } };
  }
  release(o, own) {
    const at = own ? this.throwing.at : this.t, P = this.pit; this.pitch = pitchOf(at, o); this.pitch.own = own; this.phase = 'fly'; this.pt = this.t - at; this.throwing = null;
    if (own) { this.p[P].thrown++; this.p[P].fast = max(this.p[P].fast, this.pitch.v); }
    this.emit('pitch', { who: P, own, curve: this.pitch.curve, v: this.pitch.v, hand: this.pitch.hand });
  }
  swingAt(e, inp) {
    const B = this.bat, p = this.p[B], q = this.pitch, at = this.t - e.age; if (at < q.t0 + 0.08) return;
    const f = inp.fine, mid = (f.at('L', q.t0 - this.t).x + f.at('R', q.t0 - this.t).x) / 2; // which side the hands held the bat when the ball left
    let s = abs(mid) > 0.25 ? sign(mid) : p.hand; if (e.press) s = 1; else if (!through(e, s)) { if (abs(mid) > 0.25 || !through(e, -s)) return; s = -s; }
    const err = at - q.t0 - q.tc, W = this.window(B); if (err < -0.45) return; // long before the ball: not a swing at it
    p.hand = s; p.swings++; this.swing = { t: at, err, s, speed: e.speed };
    const y = e.press ? clamp(q.h - (e.press === 'u' ? 0.17 : e.press === 'd' ? -0.17 : 0), 0.3, 1.8) : batHeight(e.y), d = q.h - y; this.swing.y = y; // d > 0: the bat passes under the ball
    const miss = abs(err) > W ? (err < 0 ? 'early' : 'late') : abs(d) > RULE.miss ? (d > 0 ? 'under' : 'over') : null; if (miss) return this.strike(miss);
    const hard = power(e.speed), k = err / W, q2 = (1 - 0.38 * k * k) * (1 - 0.2 * min(1, (d / 0.5) ** 2)) * (q.good ? 1 : 0.8), sweet = abs(err) <= RULE.sweet && abs(d) < 0.25;
    const v = mix(13.5, 29, power(e.speed, 4, 19)) * q2 * (sweet ? 1.1 : 1), el = clamp(12 + d * 85 + (e.dy ?? 0) * 18, -22, 64), az = s * k * 56; // early pulls the ball, late sends it to the other field
    const from = pitchAt(q, q.tc + err * 0.35), dir = { x: v * cos(el * DEG) * sin(az * DEG), y: v * sin(el * DEG), z: -v * cos(el * DEG) * cos(az * DEG) }, path = flight({ x: from.x, y: y * 0.3 + q.h * 0.7, z: RULE.contact }, dir, { k: 0.012, bounce: 0.38, fence: abs(az) <= RULE.fair ? RULE.fence : Infinity, wall: RULE.wall }), out = field(path, az);
    const worth = out.bases * this.mult, far = out.out === 'foul' ? 0 : hypot(out.at.x, out.at.z);
    this.hit = { t0: at, path, az, el, v, sweet, worth, far, ...out };
    p.runs += worth; if (out.bases) p.hits++; if (sweet) p.sweet++; if (out.out === 'homer') p.homers++; p.far = max(p.far, out.out === 'caught' ? p.far : far);
    this.phase = 'story'; this.pt = this.t - at; this.dur = out.out === 'homer' ? min(out.t, 2.4) + 1 : out.out === 'foul' ? 0.9 : min(out.t, 1.8) + 0.4;
    this.emit('hit', { who: B, sweet, out: out.out, bases: out.bases, worth, err, d, v });
  }
  // missed it: a strike, whatever it was
  strike(why) { this.p[this.pit].strikes += this.pitch.own ? 1 : 0; this.call = why; this.phase = 'story'; this.pt = 0; this.dur = max(0.5, this.pitch.tc - (this.t - this.pitch.t0) + 0.6); this.emit('miss', { who: this.bat, why }); }
  // let it go: a strike if it crossed the zone, else a point for the batter
  take_() {
    const good = this.pitch.good, B = this.bat; this.call = good ? 'strike' : 'ball'; this.phase = 'story'; this.pt = 0; this.dur = 0.6;
    if (good) { this.p[this.pit].strikes += this.pitch.own ? 1 : 0; this.emit('strike', { who: this.pit }); } else { this.p[B].runs += this.mult; this.emit('ball', { who: B, worth: this.mult }); }
  }
  after() {
    if (++this.k < RULE.pitches) return this.next_(); this.k = 0; if (++this.half >= RULE.halves) { this.half--; this.k = RULE.pitches - 1; return this.finish(); }
    this.next_(); this.phase = 'swap'; this.emit('swap', { bat: this.bat });
  }
  hud() { const [a, b] = this.p; return { a: `${a.runs}`, b: `${b.runs}`, mid: this.mult > 1 ? vi`quả cuối nhân đôi` : vi`quả ${this.k + 1}/${RULE.pitches}`, bar: clamp((this.half * RULE.pitches + this.k) / (RULE.halves * RULE.pitches), 0, 1) }; }
  cue(i) {
    if (this.over) return null; const batting = i === this.bat;
    if (this.phase === 'wind') return batting ? { icon: 'bat', word: vi`Thủ thế, nhìn tay ném!`, kind: 'stop' } : { icon: 'throw', word: vi`Giơ tay lên rồi ném!`, kind: 'now', k: clamp(1 - this.pt / RULE.auto, 0, 1) };
    if (this.phase === 'fly') return batting ? { icon: 'bat', word: vi`Vụt!`, kind: 'now' } : null;
    if (this.phase === 'ready' || this.phase === 'swap') return batting ? { icon: 'bat', word: vi`Bạn vụt`, kind: 'stop' } : { icon: 'throw', word: vi`Bạn ném`, kind: 'stop' };
    return null;
  }
  result() {
    const [a, b] = this.p, me = a, draw = a.runs === b.runs, win = draw ? null : a.runs > b.runs ? 0 : 1, top = win === 1 ? b : a, acted = me.swings + me.thrown > 0;
    const value = acted ? Math.min(20000, Math.round(me.runs * 600 + me.sweet * 200 + me.strikes * 150 + me.far * 25)) : 0;
    return { value, big: `${a.runs} : ${b.runs}`, sub: vi`Bóng chày, ${RULE.halves / 2} hiệp`, winner: win, stars: this.solo ? stars(value, 4500, 8500) : 3,
      rows: [[vi`Điểm`, `${a.runs} / ${b.runs}`], [vi`Home run`, `${a.homers} / ${b.homers}`], [vi`Cú xa nhất`, vi`${Math.round(a.far)} / ${Math.round(b.far)} mét`], [vi`Trúng tâm gậy`, `${a.sweet} / ${b.sweet}`], [vi`Ném trúng vùng`, `${a.strikes} / ${b.strikes}`]],
      stats: [[`${top.runs}`, vi`điểm`], [`${Math.round(top.far)}`, vi`mét xa nhất`], ...(this.solo ? [[dots(value), vi`tổng`]] : [])] };
  }
}

// Plays through the same inputs as a person: stands with the bat by the shoulder, reads the ball, swings when it thinks the ball is there, a little off; throws over the shoulder.
export class Bot {
  constructor({ skill = 0.6, rand = Math.random } = {}) { Object.assign(this, { skill, rand, t: 0, id: null, plan: null }); }
  input(G, i, dt) {
    const k = clamp(this.skill / 1.2, 0, 1), r = this.rand, ev = []; this.t += dt; const batting = i === G.bat;
    let L = { x: -0.35, y: -0.8 }, R = { x: 0.35, y: -0.8 };
    if (batting) {
      L = { x: 0.6, y: 0 }; R = { x: 0.82, y: 0.08 };
      if (G.phase === 'fly' && G.pitch) { const q = G.pitch, t = G.t - q.t0;
        if (this.id !== q) { this.id = q; const go = q.good ? r() < mix(0.9, 1, k) : r() < mix(0.55, 0.04, k); this.plan = go ? { at: q.tc + gauss(r) * mix(0.13, 0.011, k ** 0.8), y: q.h - mix(0.0, 0.14, k) + gauss(r) * mix(0.28, 0.05, k), v: mix(10, 17, k) + gauss(r) * 2, told: false, began: false } : null; }
        const p = this.plan; if (p) { const u = clamp((t - p.at) / 0.22 + 0.5, 0, 1), x = mix(0.75, -0.75, u * u * (3 - 2 * u)), y = handHeight(p.y); L = { x: x - 0.1, y: mix(0, y, min(1, u * 2)) }; R = { x: x + 0.1, y: L.y };
          if (!p.began && t >= p.at - 0.1) { p.began = true; ev.push({ k: 'start', hand: 'R', dir: { x: -1, y: 0 }, age: 0 }); }
          if (!p.told && t >= p.at) { p.told = true; ev.push(strokeOf({ two: true, age: max(0, t - p.at), dx: -1, dy: 0, y, speed: max(4, p.v), arc: 1.5, from: { x: 0.8, y } })); } }
      }
    } else if (G.phase === 'wind') {
      if (this.id !== G.half * 10 + G.k) { this.id = G.half * 10 + G.k; const good = r() < mix(0.62, 0.88, k), edge = mix(0.05, 0.22, k), side = r() < 0.5 ? -1 : 1; this.plan = { at: 0.35 + r() * 0.45, x: good ? side * edge * (0.4 + r() * 0.6) : side * (0.36 + r() * 0.15), y: mix(0.75, 1.15, r()), v: clamp(mix(0.25, 0.85, k) + gauss(r) * 0.12, 0, 1), curve: r() < mix(0, 0.45, k) ? (r() < 0.5 ? -1 : 1) : 0, told: false }; }
      const p = this.plan, u = G.pt - p.at; if (u > -0.45) R = { x: 0.9, y: 0.95 };
      if (u > -0.45) L = { x: -0.3, y: 0.1 };
      if (u >= 0 && !p.told) { p.told = true; ev.push(strokeOf({ dx: -0.6, dy: -0.8, speed: mix(6, 24, p.v), y: 0, aim: { x: p.x, y: p.y, v: p.v, curve: p.curve } })); }
    } else if (G.phase === 'fly') { const u = clamp((G.t - G.pitch.t0) / 0.2, 0, 1); R = { x: mix(0.2, -0.4, u), y: mix(0.2, -0.8, u) }; L = { x: -0.3, y: -0.4 }; }
    return { fine: fineOf({ L, R }), ev, hy: (L.y + R.y) / 2, energy: 0 };
  }
}
// Arrows. Batting: any arrow swings at that moment; ↑ lifts the ball, ↓ chops it into the ground. Pitching: hold arrows to wind up and let go to throw: longer is harder, ← → place it, ↑ ↓ high or low, both ← and → make it curve
export function keys(K, dt, mem) {
  const ev = [], held = 'lrud'.split('').filter((k) => K[k]);
  if (K.hits.length) { const press = K.hits.includes('u') ? 'u' : K.hits.includes('d') ? 'd' : K.hits[0]; ev.push(strokeOf({ press, two: true, dx: -1, dy: 0, speed: 15, y: 0, arc: 1.5, from: { x: 0.8, y: 0 } })); ev.push({ k: 'start', hand: 'R', dir: { x: -1, y: 0 }, age: 0 }); }
  if (held.length) { mem.t = (mem.t ?? 0) + dt; mem.l ||= !!K.l; mem.r ||= !!K.r; mem.u ||= !!K.u; mem.d ||= !!K.d; mem.both ||= !!(K.l && K.r); }
  else if (mem.t) { const curve = mem.both ? 1 : 0, aim = { x: curve ? 0 : ((mem.r ? 1 : 0) - (mem.l ? 1 : 0)) * 0.17, y: mem.u ? 1.18 : mem.d ? 0.74 : 0.95, v: clamp((mem.t - 0.12) / 0.8, 0, 1), curve }; ev.push({ ...strokeOf({ dx: -0.6, dy: -0.8, speed: mix(6, 24, aim.v), aim }), release: true }); mem.t = 0; mem.l = mem.r = mem.u = mem.d = mem.both = false; }
  const swing = (mem.swing = ev.some((e) => e.press) ? 0.3 : max(0, (mem.swing ?? 0) - dt));
  const up = held.length && !swing, x = swing ? mix(-0.8, 0.8, swing / 0.3) : 0.8, L = swing ? { x: x - 0.1, y: -0.2 } : { x: -0.35, y: -0.6 }, R = up ? { x: 0.9, y: 0.95 } : { x: swing ? x + 0.1 : 0.35, y: swing ? -0.2 : -0.6 };
  return { fine: fineOf({ L, R }), ev, hy: (L.y + R.y) / 2 };
}
