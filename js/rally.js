// Badminton: shuttle flight, strike timing, the other player and the score. Pure data and maths: no DOM, runs in Node for tests.
// Court frame in metres: x to the player's right, y up, z = 0 at the net. The player stands at z > 0, the opponent at z < 0.
import { clamp } from './pose.js';
export const COURT = { w: 2.6, l: 6.7, net: 1.55 };
const G = 9.81, VT = 6.7, DT = 1 / 120; // VT: a shuttle's terminal speed. Its drag is why it leaves fast and drops steeply.

/* ---------- flight ---------- */
function fly(p, ux, uz, angle, v) {
  let y = p.y, s = 0, vs = v * Math.cos(angle), vy = v * Math.sin(angle); const pts = [{ s, y }];
  while (y > 0.04 && pts.length < 900) { const k = (G * Math.hypot(vs, vy)) / (VT * VT); vs -= k * vs * DT; vy -= (G + k * vy) * DT; s += vs * DT; y += vy * DT; pts.push({ s, y }); }
  return { v, end: (pts.length - 1) * DT, reach: s, pts, at(t) { const i = clamp(t / DT, 0, pts.length - 1), a = pts[Math.floor(i)], b = pts[Math.ceil(i)], f = i % 1, d = a.s + (b.s - a.s) * f; return { x: p.x + ux * d, y: a.y + (b.y - a.y) * f, z: p.z + uz * d }; } };
}
// The flight from p that lands on (x, z), leaving at about `deg`: steeper whenever the net would catch it.
export function shoot(p, x, z, deg) {
  const D = Math.hypot(x - p.x, z - p.z), ux = (x - p.x) / D, uz = (z - p.z) / D, toNet = (D * p.z) / (p.z - z); let f;
  for (let a = deg; a < 80; a += 2) {
    let lo = 1, hi = 160; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (fly(p, ux, uz, (a * Math.PI) / 180, m).reach < D) lo = m; else hi = m; }
    f = fly(p, ux, uz, (a * Math.PI) / 180, hi); const over = f.pts.find((q) => q.s >= toNet); if (Math.abs(f.reach - D) < 0.4 && over && over.y > COURT.net + 0.12) break;
  }
  return f;
}
// Where the player on `side` (1 or -1) meets it: overhead if it comes down from above, else by the hip.
export function meet(f, side) {
  let top = 0, last; const from = f.pts.findIndex((_, i) => f.at(i * DT).z * side > 0.7);
  for (let i = Math.max(0, from); i < f.pts.length; i++) { const t = i * DT, q = f.at(t), high = top > 2.7; top = Math.max(top, q.y); last = { ...q, t, high }; if (q.y < top && q.y <= (high ? 2.35 : 1.05)) break; if (!high && q.z * side > 5.4) break; }
  return last;
}

/* ---------- rules ---------- */
export const TIMING = { early: 0.34, late: 0.3, perfect: 0.13, wait: 0.14 }; // seconds around the ideal moment; wait: an arm going up may be winding up for a smash
export const REACH = 1.25, SIDE = 2.45; // how far the hero lunges on its own, and how far a full step to the side carries it
// The three opponents of the village cup, for each difficulty: easy, medium, hard, impossible. slow: the least time, in seconds, that a shuttle takes to reach the player
export const LEVELS = [
  [{ speed: 1.9, react: 0.4, err: 0.2, smash: 0, slow: 2.1, wide: 1.1 }, { speed: 2.2, react: 0.35, err: 0.16, smash: 0.04, slow: 1.95, wide: 1.3 }, { speed: 2.5, react: 0.3, err: 0.12, smash: 0.08, slow: 1.8, wide: 1.5 }],
  [{ speed: 2.4, react: 0.3, err: 0.1, smash: 0.08, slow: 1.8, wide: 1.5 }, { speed: 3.1, react: 0.25, err: 0.07, smash: 0.2, slow: 1.5, wide: 1.9 }, { speed: 3.8, react: 0.2, err: 0.045, smash: 0.35, slow: 1.25, wide: 2.2 }],
  [{ speed: 3.8, react: 0.2, err: 0.045, smash: 0.35, slow: 1.3, wide: 2.1 }, { speed: 4.6, react: 0.16, err: 0.03, smash: 0.45, slow: 1.15, wide: 2.2 }, { speed: 5.4, react: 0.12, err: 0.02, smash: 0.55, slow: 1.05, wide: 2.3 }],
  [{ speed: 8, react: 0.06, err: 0.012, smash: 0.7, slow: 0.95, wide: 2.35 }, { speed: 8.5, react: 0.05, err: 0.01, smash: 0.8, slow: 0.88, wide: 2.35 }, { speed: 9, react: 0.04, err: 0.008, smash: 0.9, slow: 0.8, wide: 2.35 }],
];
const CAP = 30000, BONUS = [0.6, 1, 1.5, 2.2]; // CAP: the most the leaderboard accepts for a cup, see api/_board.mjs
// BONUS: what the points of a cup are worth at each difficulty, or an easy win would lead the leaderboard
export const TO = 5, DUO = 7, LIVES = 3, TIME = 60, TARGETS = [-1.9, 0, 1.9];
const SHOT = { smash: [-14, 5], jump: [-18, 4.7], clear: [38, 5.9], lift: [46, 5.8], drive: [6, 5], drop: [22, 2.3] }; // launch angle, how deep it lands

// Sides: 1 is the near half (the player, or the first of two), -1 the far half (the opponent, or the second player).
// Everything a player does or feels is in their own frame, where + is always their right.
export class Rally {
  constructor(mode = 'giai', R = Math.random, hard = 1) { // hard: the difficulty, 0..3. Only the cup has an opponent who tries to win
    this.foes = LEVELS[hard]; this.bonus = mode === 'giai' ? BONUS[hard] : 1;
    Object.assign(this, { mode, R, duo: mode === 'doi', level: 0, points: [0, 0], score: 0, hits: 0, run: 0, best: 0, perfect: 0, smashes: 0, winners: 0, top: 0, won: 0, lives: LIVES, left: TIME, lit: 1, combo: 0, targets: 0, over: false, events: [] });
    this.me = { x: 0, z: 3.6, vx: 0, hop: 9, want: 0, smashes: 0, top: 0 }; this.op = { x: 0, z: -3.6, vx: 0, hop: 9, want: 0, smashes: 0, top: 0 }; this.serve(mode === 'giai' || this.duo ? 1 : -1);
  }
  say(k, o = {}) { this.events.push({ k, ...o }); }
  gain(n) { n = Math.round(n * this.bonus); this.score = this.mode === 'giai' ? Math.min(CAP, this.score + n) : this.score + n; return n; }
  take() { const e = this.events; this.events = []; return e; }
  at(side) { return side === 1 ? this.me : this.op; }
  human(side) { return side === 1 || this.duo; }
  get reach() { return this.duo ? 1.7 : REACH; } // two people share the picture, so each has less room to step
  get ai() { return this.mode === 'giai' ? this.foes[this.level] : { ...LEVELS[1][2], err: 0, smash: 0, speed: 9, slow: this.duo ? Math.max(1.15, 1.7 - this.run * 0.03) : this.mode === 'bia' ? 1.6 : Math.max(0.95, 1.9 - this.hits * 0.02), wide: this.mode === 'bia' ? 1.1 : Math.min(2.2, 1 + this.hits * 0.04) }; }
  serve(side) { this.shot = null; this.phase = 'serve'; this.server = side; this.wait = 0; this.run = 0; this.swung = null; }

  // Seconds until the ideal strike of the shuttle on its way to this side; null when there is none.
  due(side = 1) { const s = this.shot; return s && s.to === side && !s.gone ? (s.meet.t - s.t) / s.rate : null; }
  // How far this player still has to step, + = to their right.
  step(side = 1) { if (this.due(side) === null) return 0; const d = this.shot.meet.x * side - this.at(side).want; return Math.abs(d) < this.reach ? 0 : d; }

  send(from, to, kind, x, extra = {}) {
    const [deg, deep] = SHOT[kind], p = { ...from, z: Math.abs(from.z) < 0.5 ? -to * 0.5 : from.z }, path = shoot(p, clamp(x, -2.35, 2.35), to * (extra.deep ?? deep), deg), m = meet(path, to), min = this.human(to) ? this.ai.slow * (this.duo && extra.hard ? 0.75 : 1) : 0;
    this.shot = { path, to, kind, t: 0, meet: m, rate: Math.min(1, m.t / Math.max(0.01, min)), ...extra }; this.phase = 'fly'; this.swung = null; this.age = 0;
  }
  // s: { kind, aim, power, hand }. age: how long ago the camera saw it.
  swing(s, age = 0, side = 1) {
    if (this.over || this.phase === 'dead') return;
    if (this.phase === 'serve') { const p = this.at(side); if (this.server === side && this.wait > 0.5) { this.say('hit', { who: side, kind: 'lift', q: 0.6, hand: s.hand, serve: true }); this.send({ x: p.x, y: 1.1, z: p.z - 0.5 * side }, -side, 'lift', s.aim * side * 1.2); } return; }
    const due = this.due(side); if (due === null) return; const err = -(due + age); // + = late
    if (err < -TIMING.early) return this.say('air', { who: side }); if (err > TIMING.late) return;
    if (this.swung && !(this.swung.kind === 'up' && s.kind !== 'up')) return;
    this.swung = { ...s, err };
  }
  strike(side) {
    const { meet: m } = this.shot, s = this.swung, p = this.at(side); this.swung = null;
    if (Math.abs(p.x - m.x) > this.reach + 0.35) { this.shot.gone = true; return this.say('far', { who: side, dir: Math.sign(m.x - p.x) * side }); }
    const at = this.shot.path.at(this.shot.t), perfect = Math.abs(s.err) < TIMING.perfect, q = clamp(1 - (Math.abs(s.err) - TIMING.perfect) / 0.35, 0.35, 1), jump = m.high && s.kind === 'down' && p.hop < 0.8;
    const kind = m.high ? { down: jump ? 'jump' : 'smash', side: 'drive', up: 'clear' }[s.kind] : { down: 'drop', side: 'drive', up: 'lift' }[s.kind], hard = kind === 'smash' || kind === 'jump';
    this.hits++; this.run++; this.best = Math.max(this.best, this.run); if (perfect) this.perfect++; if (hard) { this.smashes++; p.smashes++; } this.gain((perfect ? 20 : 10) + (hard ? 10 : 0));
    const x = this.mode === 'bia' ? TARGETS[s.aim < -0.35 ? 0 : s.aim > 0.35 ? 2 : 1] + (this.R() - 0.5) * (1 - q) : s.aim * side * 2.3 * (0.55 + 0.45 * q); // drums: left, middle or right is all the aiming a camera can read fairly
    this.send(at, -side, kind, x, { hard, perfect, jump, power: s.power }); const kmh = this.shot.path.v * 3.6; if (hard) { this.top = Math.max(this.top, kmh); p.top = Math.max(p.top, kmh); }
    this.say('hit', { who: side, kind, q, perfect, hard, jump, hand: s.hand, kmh, at });
  }
  answer() { // the opponent's turn: gets there or not, then picks a stroke
    const { meet: m, hard, perfect } = this.shot, A = this.ai, far = Math.abs(this.op.x - m.x); if (this.mode === 'bia') { this.shot.gone = true; return; }
    if (far > 0.95 || this.R() < A.err * (hard ? 2.5 : 1) * (perfect ? 1.6 : 1)) { this.shot.gone = true; return this.say('miss', { who: -1 }); }
    const r = this.R(), kind = m.high ? (r < A.smash ? 'smash' : r < A.smash + 0.2 ? 'drop' : 'clear') : r < 0.25 && this.level ? 'drive' : 'lift';
    const at = this.shot.path.at(this.shot.t); this.send(at, 1, this.mode === 'ben' && kind === 'drop' ? 'clear' : kind, (this.R() * 2 - 1) * A.wide, { deep: kind === 'clear' || kind === 'lift' ? 4.2 + this.R() * 1.6 : undefined }); this.say('hit', { who: -1, kind, at, hard: kind === 'smash' });
  }
  land() {
    const s = this.shot, side = s.to, at = s.path.at(s.path.end); this.phase = 'dead'; this.wait = 0; this.say('land', { at, to: side, hard: s.hard }); this.last = side;
    if (this.mode === 'bia') {
      if (side === 1) { this.combo = 0; return this.say('lost'); }
      const i = TARGETS.findIndex((x) => Math.abs(x - at.x) < 0.8), hit = i === this.lit && at.z < -2.6; this.combo = hit ? this.combo + 1 : 0; if (hit) { this.targets++; const pts = (s.hard ? 300 : 150) * Math.min(5, this.combo); this.score += pts; this.say('target', { i, pts, at }); this.lit = (this.lit + 1 + Math.floor(this.R() * 2)) % 3; } return;
    }
    if (side === -1) { this.points[0]++; this.won++; const pts = this.gain(100 + this.run * 10 + (s.hard ? 50 : 0)); if (s.hard) this.winners++; this.say('point', { who: 1, pts, hard: s.hard }); }
    else { this.points[1]++; if (this.mode === 'ben') this.lives--; this.say('point', { who: -1, hard: s.hard }); }
    if (this.mode === 'ben') { if (this.lives <= 0) this.end(); return; }
    if (this.duo) { if (Math.max(...this.points) >= DUO) this.end(true); return; }
    if (this.points[0] >= TO) { const pts = this.gain(500 * (this.level + 1)); if (this.level === this.foes.length - 1) return this.end(true); this.next = true; this.say('beat', { level: this.level, pts }); } else if (this.points[1] >= TO) this.end();
  }
  end(champion = false) { this.over = true; this.champion = champion; this.say('over', { champion }); }

  // One entry per human, near side first. x: where they stand, -1..1. jump: they just hopped.
  update(dt, ...input) {
    const { me, op } = this; this.wait += dt;
    for (const [i, p] of [me, op].entries()) { const { x = 0, jump = false } = input[i] ?? {}; p.hop = jump ? 0 : p.hop + dt; p.want = clamp(x, -1, 1) * SIDE; }
    if (this.over) return;
    if (this.mode === 'bia') { this.left = Math.max(0, this.left - dt); if (!this.left && this.phase !== 'fly') return this.end(); }
    if (this.phase === 'serve' && this.wait > (this.human(this.server) ? 7 : 0.9)) { // nobody has to know how to serve
      if (this.human(this.server)) this.swing({ kind: 'up', aim: 0, power: 0.3, hand: 'R' }, 0, this.server);
      else { this.send({ x: op.x, y: 1.1, z: op.z + 0.5 }, 1, 'lift', (this.R() * 2 - 1) * Math.min(1.2, this.ai.wide), { deep: 4.6 }); this.say('hit', { who: -1, kind: 'lift', serve: true }); }
    }
    if (this.phase === 'dead' && this.wait > (this.next ? 3.2 : 1.4)) { if (this.next) { this.next = false; this.level++; this.points = [0, 0]; this.say('meet', { level: this.level }); } this.serve(this.mode === 'giai' || this.duo ? -this.last : -1); }
    const s = this.phase === 'fly' ? this.shot : null; this.age = (this.age ?? 0) + dt;
    for (const [side, p] of [[1, me], [-1, op]]) {
      const mine = s?.to === side && !s.gone, hand = this.human(side), v = hand ? 6.5 : this.ai.speed; let tx, tz = mine ? s.meet.z + 0.45 * side : 3.6 * side;
      if (hand) tx = mine && !this.step(side) ? s.meet.x : p.want * side; else tx = mine ? (this.age > this.ai.react + (s.jump ? 0.12 : 0) ? s.meet.x : p.x) : 0;
      const nx = p.x + clamp((tx - p.x) * 9, -v, v) * dt; p.vx = (nx - p.x) / dt; p.x = nx; p.z += clamp((tz - p.z) * 6, -v, v) * dt;
    }
    if (!s) return; s.t += dt * s.rate; const late = this.due(s.to) === null ? null : -this.due(s.to);
    if (late !== null && !this.human(s.to)) { if (late >= 0) this.answer(); }
    else if (late !== null) { if (this.swung && late >= (this.swung.kind === 'up' && s.meet.high ? TIMING.wait : 0)) this.strike(s.to); else if (late > TIMING.late) { s.gone = true; this.say('miss', { who: s.to }); } }
    if (this.shot === s && s.t >= s.path.end) this.land();
  }
}
