// Ném còn: a cloth ball on a cord is whirled beside the body and let go upwards, through a paper-covered ring at the top of a tall bamboo pole. The two throwers stand on the two sides of it.
// The còn leaves at the moment the hand moves fastest on its way up, at the angle the hand had then and at a speed that follows the hand's. Whirling first gives it its weight.
import { vi } from '../lang.js';
import { fineOf, strokeOf } from '../moves.js';
import { Round, clamp, mix, approach, secs, dots, stars } from './base.js';
const { abs, hypot, max, min, sin, cos, atan2, sqrt, log, exp, sign, PI } = Math;

export const RULE = {
  d: 8, ring: 12, R: 0.8, red: 0.3, tube: 0.07, ball: 0.12, from: [7.5, 1.9], // metres: the thrower from the pole, the height of the ring's middle, its radius, the red middle, the bamboo of the ring, the còn, and where it leaves the hand (from the pole, up)
  time: 60, reload: 1.2, // seconds of a round, and until the next còn is in the hand
  speed: 16.4, pace: 14, give: 0.35, cold: 0.84, // launch speed in m/s for a hand at `pace` SW/s after a good whirl; how strongly the hand's speed tells (1: in proportion); what is left of it without any whirl
  least: 7.5, over: 1.45, arc: 0.7, steep: [25, 89], ready: 0.12, // a throw is a swing faster than this, faster than the whirl by this much and at least this long (SW: a hand that only jerks is not one); degrees it must go up by, and the least whirl behind it (a hand raised to scratch a nose throws nothing)
  turns: 1.2, fade: 2, // turns of the whirl for all the weight, and how soon it is lost when the hand stops
  drag: 0.012, gust: 0.5, wind: 2.6, every: 9, // air drag (1/m), push of the wind on the long tails (m/s² for each m/s of wind), strongest wind, seconds between changes
  last: 20, drop: 1.0, sway: 0.35, // the last seconds: the ring comes down this far and rocks this much
  aid: 0.35, pts: { red: 5, through: 3, rim: 1, miss: 0 }, nudge: 0.14, // what help adds to the ring; points; how much ← → add to a throw made with keys
};
const G0 = 9.81, H = 1 / 120;

// A còn in the air, as seen along its own throw: u metres towards the pole (starting behind it at -from), y up. wind > 0 blows the way it is thrown
export function flight(v, deg, wind = 0) {
  const a = (deg * PI) / 180, path = []; let x = -RULE.from[0], y = RULE.from[1], vx = v * cos(a), vy = v * sin(a), cross = null;
  for (let i = 0; i < 720 && y > 0.1; i++) {
    path.push(x, y); const rx = vx - wind, s = RULE.drag * hypot(rx, vy), px = x, py = y; vx += (-s * rx + RULE.gust * wind) * H; vy += (-G0 - s * vy) * H; x += vx * H; y += vy * H;
    if (cross === null && px < 0 && x >= 0) { const k = -px / (x - px); cross = { t: (i + k) * H, y: mix(py, y, k) }; }
  }
  path.push(x, max(y, 0.1)); const n = path.length / 2;
  const at = (t, o = [0, 0]) => { const i = clamp(t / H, 0, n - 1.001), j = i | 0, k = i - j; o[0] = mix(path[j * 2], path[j * 2 + 2], k); o[1] = mix(path[j * 2 + 1], path[j * 2 + 3], k); return o; };
  return { at, cross, T: (n - 1) * H };
}
// launch speed for a hand that went `speed` SW/s, with `weight` 0..1 of whirl behind it
export const launch = (speed, weight) => RULE.speed * (clamp(speed, 4, 34) / RULE.pace) ** RULE.give * mix(RULE.cold, 1, weight);
// where the ring's middle is, `t` seconds into a round
export function ringY(t) { const k = clamp((t - (RULE.time - RULE.last)) / 6, 0, 1); return RULE.ring - RULE.drop * k + RULE.sway * k * sin((t * 2 * PI) / 3.4); }
export function judge(y, ring, aid = 0) { const R = RULE.R * (1 + RULE.aid * aid), d = abs(y - ring); return d < RULE.red * (1 + RULE.aid * aid) ? 'red' : d < R - RULE.ball ? 'through' : d < R + RULE.tube + RULE.ball ? 'rim' : 'miss'; }
// the hand speed that would put a còn through the middle: what a thrower learns, and what the computer works out
export function needed(deg, wind, ring, weight = 1) { let lo = 5, hi = 34; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2, c = flight(launch(m, weight), deg, wind).cross; if (c && c.y > ring) hi = m; else if (c) lo = m; else lo = m; } return (lo + hi) / 2; }

export class Game extends Round {
  constructor(o) {
    super({ ...o, time: Infinity }); this.left = RULE.time; this.linger = 2.5; this.flights = [];
    this.p = Array.from({ length: this.seats }, () => ({ pts: 0, red: 0, through: 0, rim: 0, thrown: 0, weight: 0, hands: {}, cool: 1, pace: [], meter: null, hand: 'R', last: null, live: true }));
    // the wind of the whole round: it changes sides each time, so neither thrower has all the headwind
    const first = this.rand() < 0.5 ? 1 : -1; this.gusts = Array.from({ length: 9 }, (_, i) => first * (i % 2 ? -1 : 1) * (i ? mix(0.5, 1, this.rand()) : 0.25) * RULE.wind);
  }
  // metres a second, to the right of the screen
  wind(t = this.t) { const i = clamp((t / RULE.every) | 0, 0, this.gusts.length - 1), k = clamp((t - i * RULE.every) / 1.2, 0, 1); return mix(this.gusts[max(0, i - 1)], this.gusts[i], k * k * (3 - 2 * k)); }
  ringNow(t = this.t) { return ringY(t); }
  update(dt, inputs) {
    if (!this.tick(dt)) return;
    const was = this.left; this.left = max(0, this.left - dt); if (was > 10 && this.left <= 10) this.emit('hurry');
    const i = (this.t / RULE.every) | 0; if (i !== this.gust && i < this.gusts.length) { this.gust = i; this.emit('wind', { w: this.gusts[i] }); }
    this.p.forEach((c, k) => this.thrower(c, k, inputs[k], dt));
    for (const f of this.flights) if (!f.done && this.t >= f.t0 + (f.path.cross?.t ?? f.path.T)) this.land(f);
    this.flights = this.flights.filter((f) => this.t < f.t0 + f.path.T + 1.5);
    if (this.left <= 0 && this.flights.every((f) => f.done)) this.finish();
  }
  thrower(c, i, q, dt) {
    c.live = q.live !== false; c.cool = max(0, c.cool - dt); c.meter = c.live ? q.meter ?? null : null;
    // the whirl: how far round each hand has gone about the middle of its own recent path. Either hand may do it
    let best = 0, speed = 0; // of the hand that has gone furthest round: its speed is how fast it turns times how far out it is, which a jitter in the picture does not inflate
    for (const h of ['L', 'R']) {
      const p = q.fine.at(h, 0), m = (c.hands[h] ??= { cx: p.x, cy: p.y, a: 0, s: 0 }); m.s *= exp(-dt / RULE.fade);
      m.cx = approach(m.cx, p.x, 2.2, dt); m.cy = approach(m.cy, p.y, 2.2, dt);
      const r = hypot(p.x - m.cx, p.y - m.cy), a = atan2(p.y - m.cy, p.x - m.cx); let d = a - m.a; d = atan2(sin(d), cos(d)); const goes = r > 0.14 && c.live && abs(d) < 2; if (goes) m.s += d; m.a = a; m.w = approach(m.w ?? 0, goes ? d / dt : 0, 3, dt); m.r = approach(m.r ?? 0, r, 3, dt);
      if (abs(m.s) > best) { best = abs(m.s); speed = abs(m.w) * m.r; c.hand = h; }
    }
    const was = c.weight; c.weight = c.cool > 0.6 ? 0 : clamp(best / (2 * PI * RULE.turns), 0, 1); if (c.weight > 0.3 && ((best / (2 * PI)) | 0) > (c.loops ?? 0)) this.emit('whirl', { who: i, weight: c.weight }); c.loops = (best / (2 * PI)) | 0; if (!was && c.weight) c.loops = 0;
    // how fast this whirl goes, kept a moment so that the swing that ends it is not counted into it
    c.pace.push({ t: this.t, v: min(speed, 9) * clamp(c.weight * 2, 0, 1) }); while (c.pace[0].t < this.t - 1) c.pace.shift();
    for (const e of q.ev ?? []) if (e.k === 'stroke') this.swing(c, i, q, e);
  }
  // a swing: is it a throw, and if so how hard and at what angle
  swing(c, i, q, e) {
    if (c.cool > 0 || this.left <= 0 || e.arc < RULE.arc || c.weight < RULE.ready) return;
    const deg = (atan2(e.dy, abs(e.dx)) * 180) / PI; if (e.dy <= 0 || deg < RULE.steep[0]) return;
    const whirl = c.pace.find((s) => s.t >= this.t - e.age - 0.4)?.v ?? 0; if (e.speed < max(RULE.least, RULE.over * whirl)) return;
    // the speed of the hand at its fastest, from two sides: what the swing was measured at, and the path around that moment
    let w = 0; for (let d = -0.06; d <= 0.061; d += 0.02) { const a = q.fine.at(e.hand, d - e.age - 0.05), b = q.fine.at(e.hand, d - e.age + 0.05); w = max(w, hypot(b.x - a.x, b.y - a.y) / 0.1); }
    const s = i ? -1 : 1, hand = w > e.speed * 0.5 ? sqrt(w * e.speed) : e.speed, speed = hand * (1 + RULE.nudge * (q.nudge ?? 0) * s);
    this.toss(c, i, { speed, deg: min(deg, RULE.steep[1]), age: e.age, hand: e.hand, weight: c.weight, used: hand });
  }
  toss(c, i, { speed, deg, age = 0, hand = 'R', weight = 0, used = speed }) {
    const s = i ? -1 : 1, t0 = this.t - age, v = launch(speed, weight), f = { who: i, n: c.thrown++, t0, v, deg, speed: used, weight, wind: this.wind(t0), path: flight(v, deg, this.wind(t0) * s), done: false, hand };
    this.flights.push(f); c.last = f; c.cool = RULE.reload; c.weight = 0; c.loops = 0; for (const h in c.hands) c.hands[h].s = 0; this.emit('throw', { who: i, f });
  }
  land(f) {
    f.done = true; const c = this.p[f.who], when = f.t0 + (f.path.cross?.t ?? f.path.T), ring = ringY(when), how = f.path.cross ? judge(f.path.cross.y, ring, this.aid[f.who]) : 'miss', pts = RULE.pts[how];
    f.how = how; f.y = f.path.cross?.y ?? null; f.off = f.y === null ? null : f.y - ring; c.pts += pts; if (how !== 'miss') c[how]++; this.emit('result', { who: f.who, how, pts, f, ring });
  }
  hud() { const [a, b] = this.p.map((c) => c.pts), w = this.wind(); return { a, b, mid: secs(this.left), note: abs(w) < 0.4 ? vi`Lặng gió` : w > 0 ? vi`Gió →` : vi`Gió ←` }; }
  cue(i) {
    const c = this.p[i]; if (c.meter !== null) return { icon: 'throw', word: vi`Thả đúng lực!`, kind: 'now', k: c.meter }; if (c.thrown > 2 || c.cool > 0 || this.left <= 0) return null;
    return c.weight > 0.75 ? { icon: 'throw', word: vi`Vung lên mà thả!`, kind: 'now', k: c.weight } : { icon: 'one', word: vi`Quay còn lấy đà!`, kind: '', k: c.weight };
  }
  result() {
    const P = this.p, [a, b] = P, value = min(20000, a.pts * 190), both = (f) => `${f(a)} : ${f(b)}`, winner = a.pts === b.pts ? null : +(b.pts > a.pts), sub = vi`Ném còn, hội Lồng Tồng`, big = `${a.pts} : ${b.pts}`;
    if (this.solo) return { value, big, sub, winner, stars: stars(a.pts, 24, 45), rows: [[vi`Thủng hồng tâm`, a.red], [vi`Lọt vòng`, a.through], [vi`Chạm vòng`, a.rim], [vi`Lần tung`, a.thrown], [vi`Điểm`, dots(value)]], stats: [[a.red, vi`thủng hồng tâm`], [a.through, vi`lần lọt vòng`], [dots(value), vi`điểm`]] };
    return { value, big, sub, winner, stars: stars(max(a.pts, b.pts), 24, 45), rows: [[vi`Thủng hồng tâm`, both((c) => c.red)], [vi`Lọt vòng`, both((c) => c.through)], [vi`Chạm vòng`, both((c) => c.rim)], [vi`Lần tung`, both((c) => c.thrown)]], stats: [[big.replaceAll(' ', ''), vi`điểm`], [both((c) => c.red).replaceAll(' ', ''), vi`hồng tâm`]] };
  }
}

// a hand going round beside the body: SW. side -1 is the left hand
const round = (t, side = 1, rate = 1.6) => { const a = t * rate * 2 * PI, x = side * (1 + 0.14 * sin(a)), y = -0.45 + 0.45 * cos(a); return { x, y, vx: side * 0.14 * cos(a) * rate * 2 * PI, vy: -0.45 * sin(a) * rate * 2 * PI }; };
const made = (R, ev = [], more = {}) => ({ live: true, hand: { L: { x: -0.5, y: -0.8 }, R: { x: R.x, y: R.y } }, fine: fineOf({ R }), ev, ...more });
const upward = (deg, speed) => strokeOf({ hand: 'R', dx: -cos((deg * PI) / 180), dy: sin((deg * PI) / 180), speed, age: 0 });
const gauss = (r) => sqrt(-2 * log(r() + 1e-9)) * cos(2 * PI * r());

// The other thrower. It whirls as long as a person does, reads the wind and the ring, and then its hand is as true as its skill (0..1.2)
export class Bot {
  constructor({ skill = 0.6, rand = Math.random } = {}) { Object.assign(this, { skill, rand, t: 0, wait: 0.6, hold: null, n: -1 }); }
  input(G, i, dt) {
    const c = G.p[i], k = clamp(this.skill / 1.2, 0, 1), R = this.rand, ev = [];
    if (c.cool > 0 || G.left <= 0) { this.t = 0; this.hold = null; return made({ x: 0.5, y: -0.8 }); }
    if (this.wait > 0) { this.wait -= dt; return made({ x: 0.5, y: -0.8 }); }
    this.hold ??= mix(2.1, 1.3, k) + R() * mix(0.9, 0.2, k); this.t += dt;
    const p = round(this.t);
    if (this.t >= this.hold) {
      // the ring a moment from now, and the wind as far as it can judge it
      const deg = 68 + gauss(R) * mix(9, 1, k), s = i ? -1 : 1, best = needed(deg, G.wind() * s * mix(0.3, 1, k), ringY(G.t + 1.4), c.weight);
      ev.push(upward(deg, best * exp(gauss(R) * mix(0.42, 0.03, k)))); this.t = 0; this.hold = null; this.wait = mix(0.5, 0.05, k);
      return made({ x: p.x, y: p.y }, ev);
    }
    return made(p, ev);
  }
}

// Hold ↑ to whirl, let go to throw: how hard is where the meter stands. ← → push the throw that way, against the wind
export function keys(K, dt, mem) {
  const nudge = !!K.r - !!K.l; if (nudge) mem.nudge = nudge; else if (!K.u) mem.nudge = 0;
  if (K.u) { mem.t = (mem.t ?? 0) + dt; const k = 0.5 - 0.5 * cos(mem.t * 2 * PI / 1.8); mem.meter = k; return made(round(mem.t), [], { meter: k }); }
  if (mem.t > 0.25) { const e = upward(68, RULE.pace * mix(0.6, 1.4, mem.meter)); mem.t = 0; return made({ x: 0.5, y: -0.8 }, [e], { nudge: mem.nudge ?? 0 }); }
  mem.t = 0; return made({ x: 0.5, y: -0.8 });
}
