// Đánh khăng: the village game with a long stick (khăng cái, "cái"), a short one (khăng con, "con") and a small hole in the ground (lò). Three stages, as it is played, each twice for both:
//   cầy  the con lies across the hole; the cái goes under it and flicks it up and away
//   mắm  one hand tosses the con up, the other strikes it level as it falls to the right height
//   gà   the con leans out of the hole; a tap on its end makes it jump, and it is struck in the air: two strokes in one rhythm
// The other one stands out in the field and catches it with both hands: a catch before it touches the ground wipes out the hit. What lies is measured in lengths of the cái (gà: of the con,
// which is half as long, so the hardest stage counts double), and that many points it is.
import { vi } from '../lang.js';
import { Round, clamp, mix, dots, stars } from './base.js';
import { flight, gauss, through, power, batHeight, handHeight, GRAVITY } from './stick.js';
import { fineOf, strokeOf } from '../moves.js';
const { abs, min, max, hypot, sin, cos, atan2, sqrt, sign, round, PI } = Math, DEG = PI / 180;

// Arena frame: the lò at the origin, the field towards -z, x to the striker's screen right.
export const STAGES = ['cay', 'mam', 'ga'];
export const RULE = {
  turns: 2, ready: 1.1, limit: 5, // turns of each player in each stage, the breath before one, and how long the striker may wait
  cai: 0.4, con: 0.2, // lengths in metres
  low: -0.45, settle: 0.2, // cầy: the hands must have been this low (the cái under the con) for so long before a flick up counts
  auto: 3, ideal: 1.0, window: 0.19, gaWindow: 0.17, late: 0.25, // mắm: a hand that does not toss gets help after so long; the height the con is met at, seconds early or late, and how long a late report is waited for
  catching: 0.46, apart: 1.25, high: -0.55, early: 0.09, // the catch: how near both hands must be to the spot (SW), how far from each other, how low at most, and seconds around the moment
  stand: -9, run: 7, reach: 1.2, // where the fielder waits, how fast they run (m/s: a hard or a wide hit flies over them, or whoever has steady hands would wipe out every hit), and how far to the side of them the con may come (SW)
};
const cai = RULE.cai, H = RULE.ideal;
// the height of a tossed or tapped con, t seconds after it left the hand or the lò
export const airY = (a, t) => max(0.04, a.y0 + a.vy * t - (GRAVITY / 2) * t * t);
const ideal = (y0, vy) => (vy + sqrt(max(0, vy * vy - 2 * GRAVITY * (H - y0)))) / GRAVITY; // when it falls past the right height

export class Game extends Round {
  constructor(o) {
    super({ ...o, time: Infinity }); this.n = 0; this.p = [0, 1].map(() => ({ total: 0, best: 0, catches: 0, hits: 0, swings: 0, stages: { cay: 0, mam: 0, ga: 0 }, hand: 1 })); this.begin();
  }
  get stage() { return STAGES[min(2, (this.n / (RULE.turns * 2)) | 0)]; }
  get bat() { return this.n % 2; }
  get field() { return 1 - this.bat; }
  get total() { return STAGES.length * RULE.turns * 2; }
  begin() { this.phase = 'ready'; this.pt = 0; this.air = this.hit = this.spot = null; this.down = 0; this.lift = null; this.dist = this.pts = 0; this.note = null; this.emit('turn', { who: this.bat, stage: this.stage, n: this.n }); }
  update(dt, inputs) {
    if (!this.tick(dt)) return; this.pt += dt; const R = RULE, B = this.bat, i = inputs[B];
    if (this.phase === 'ready') { if (this.pt >= R.ready) { this.phase = 'act'; this.pt = 0; this.emit('go', { who: B, stage: this.stage }); } }
    else if (this.phase === 'act') {
      if (this.stage === 'cay' && max(i.fine.at('L').y, i.fine.at('R').y) < R.low) this.down += dt;
      for (const e of i.ev) if (e.k === 'stroke' && this.phase === 'act') this[this.stage](e, i);
      if (this.phase === 'act' && this.stage === 'cay' && this.down >= R.settle) this.lifted(i.fine);
      if (this.phase === 'act' && this.stage === 'ga' && this.pt > 0.3) this.dropped(i.fine);
      if (this.phase === 'act') { if (this.stage === 'mam' && this.pt > R.auto) this.toss(this.t, 6, this.p[B].hand, false); else if (this.pt > R.limit) this.foul('slow'); }
    } else if (this.phase === 'air') {
      for (const e of i.ev) if (e.k === 'stroke' && this.phase === 'air') this.strike(e);
      const a = this.air; if (this.phase === 'air' && this.t - a.t0 > a.ideal + this.window(B) + R.late) this.foul(a.swung ? 'late' : 'none');
    } else if (this.phase === 'fly') this.flying(inputs[this.field]);
    else if (this.phase === 'measure') { if (this.pt >= this.dur) { if (++this.n >= this.total) { this.n--; this.finish(); } else this.begin(); } }
  }
  window(i) { return (this.stage === 'ga' ? RULE.gaWindow : RULE.window) * (1 + 0.6 * (this.aid[i] ?? 0)); }
  // cầy: from under the con, up and away
  cay(e, inp) {
    const B = this.bat, at = this.t - e.age; if (at < this.t - this.pt - 0.05) return;
    if (e.release === undefined) { if (e.press || e.dy < 0.55 || e.speed < 4 || this.down < RULE.settle || e.from.y > RULE.low + 0.25) return; }
    const k = e.release === undefined ? power(e.speed, 4, 17) : e.release, az = e.release === undefined ? atan2(e.dx, e.dy) * 40 : (e.az ?? 0), v = mix(8, 17, k) * (1 + 0.08 * (this.aid[B] ?? 0));
    this.p[B].swings++; this.launch(at, { x: 0, y: 0.25, z: -0.1 }, v, 44, clamp(az, -40, 40), k > 0.85);
  }
  // hands that were low and out of the picture come back too suddenly to be told as a stroke: a quick rise from below counts, if no stroke of it comes
  lifted(f) { // two looks back: at 15 pictures a second the nearer one is already on the way up
    for (const h of ['R', 'L']) { const was = min(f.at(h, -0.25).y, f.at(h, -0.4).y), rise = f.at(h, 0).y - was; if (!this.lift && was < RULE.low && rise > 0.65 && was + rise > -0.3) this.lift = { at: this.t - 0.1, speed: rise * 9 }; }
    const l = this.lift; if (l && this.t - l.at > 0.4) this.cay({ age: this.t - l.at, dx: 0, dy: 1, speed: l.speed, from: { y: RULE.low - 0.2 } });
  }
  // mắm: first the toss, by the hand that does not hold the cái
  mam(e) {
    const at = this.t - e.age; if (at < this.t - this.pt - 0.05 || e.release !== undefined) return;
    if (!e.press && (e.dy < 0.88 || e.speed < 4.5)) return; // straight up and brisk: the stick hand getting ready goes up and aside
    this.toss(at, e.press ? 8 : e.speed, e.press || e.two ? this.p[this.bat].hand : e.hand === 'L' ? 1 : -1, true);
  }
  toss(at, speed, s, own) {
    const y0 = 1.2, vy = mix(3.3, 4.6, power(speed, 3, 14)); this.p[this.bat].hand = s; this.air = { t0: at, y0, vy, x: 0, z: 0, ideal: ideal(y0, vy), s, own, kind: 'toss' }; this.phase = 'air'; this.pt = this.t - at; this.emit('toss', { who: this.bat, own });
  }
  // gà: the tap on the end
  ga(e) {
    const at = this.t - e.age; if (at < this.t - this.pt - 0.05 || e.release !== undefined) return;
    if (!e.press && (e.dy > -0.7 || e.speed < 2.8 || abs(e.dx) > -e.dy)) return;
    this.pop(at, e.press || e.two ? this.p[this.bat].hand : e.hand === 'L' ? -1 : 1, e.press ? 4.9 : mix(4.5, 5.5, power(e.speed, 3, 12)));
  }
  pop(at, s, vy) {
    const y0 = 0.08; this.p[this.bat].hand = s; this.air = { t0: at, y0, vy, x: 0, z: 0, ideal: ideal(y0, vy), s, own: true, kind: 'pop' }; this.phase = 'air'; this.pt = this.t - at; this.emit('tap', { who: this.bat });
  }
  // a tap is small and often right after the hand came up, too short to be told as a stroke: a hand that just dropped to the ground counts as well
  dropped(f) {
    // held up for a moment first, then down: a single jumpy frame of the camera is not a tap
    for (const h of ['R', 'L']) { const before = f.at(h, -0.3).y, a = f.at(h, -0.17), ax = a.x, ay = min(a.y, before), b = f.at(h, 0), down = ay - b.y; if (ay > -0.75 && down > 0.3 && b.y < -0.7 && abs(b.x - ax) < down) return this.pop(this.t - 0.05, h === 'L' ? -1 : 1, 4.8); }
  }
  // the second stroke: level, through the con
  strike(e) {
    const B = this.bat, a = this.air, p = this.p[B], at = this.t - e.age, t = at - a.t0; if (t < 0.12 || e.release !== undefined) return;
    // which side the stick is held on shows in where the swing starts, whatever hand tossed or tapped
    const side = e.dx > 0 ? -1 : 1, held = !e.press && e.from.x * side > 0.45 ? side : a.s; if (!e.press && !through(e, held)) return;
    const err = t - a.ideal, W = this.window(B); if (err < -W && e.speed < 6) return; // a gentle stir long before it comes down is not a swing at it
    p.swings++; p.hand = a.s = held; a.swung = true; if (abs(err) > W) return this.foul(err < 0 ? 'early' : 'late');
    const at_y = airY(a, t), bat = e.press ? at_y - 0.05 : batHeight(e.y), d = at_y - bat; if (abs(d) > 0.75) return this.foul(d > 0 ? 'under' : 'over');
    const k = err / W, q = 1 - 0.34 * k * k - 0.18 * min(1, (d / 0.6) ** 2), sweet = abs(err) <= 0.035 && abs(d) < 0.3, v = mix(9, 24, power(e.speed)) * q * (sweet ? 1.08 : 1);
    this.launch(at, { x: 0, y: max(0.4, at_y), z: -0.15 }, v, clamp(32 + d * 55 + (e.dy ?? 0) * 15, 6, 62), a.s * k * 38, sweet);
  }
  launch(at, from, v, el, az, sweet) {
    const vel = { x: v * cos(el * DEG) * sin(az * DEG), y: v * sin(el * DEG), z: -v * cos(el * DEG) * cos(az * DEG) }, path = flight(from, vel, { k: 0.011, bounce: 0.4, size: 0.04 });
    this.hit = { t0: at, path, v, el, az, sweet, caught: false, decided: false }; this.spot = this.catchSpot(path); this.phase = 'fly'; this.pt = this.t - at; this.emit('hit', { who: this.bat, v, sweet, stage: this.stage });
  }
  // where the fielder can take it: on its way down, at a height the hands get to, before it touches the ground. null: nobody can (too low and quick)
  catchSpot(path) {
    let top = 0, apex = 0; for (let t = 0; t < path.land.t; t += 1 / 60) { const y = path.at(t).y; if (y > apex) { apex = y; top = t; } }
    let v = mix(-0.15, 0.95, this.rand()), h = 1.45 + v * 0.36; if (apex < h) { h = apex - 0.05; v = (h - 1.45) / 0.36; } if (v < -0.2) return null;
    for (let t = top; t < path.land.t; t += 1 / 120) { const q = path.at(t); if (q.y <= h) { if (t < 0.7 || hypot(q.x, q.z - RULE.stand) > RULE.run * (t - 0.2)) return null; const u = (this.rand() - 0.5) * 2 * RULE.reach; return { t, u, v, x: q.x, y: q.y, z: q.z }; } }
    return null;
  }
  flying(inp) {
    const h = this.hit, s = this.spot, t = this.t - h.t0, F = this.field;
    if (s && !h.decided && t >= s.t - RULE.early) {
      const f = inp.fine, ago = clamp(s.t - t, -RULE.early, RULE.early), a = f.at('L', ago), b = f.at('R', ago), near = RULE.catching * (1 + 0.5 * (this.aid[F] ?? 0));
      if (inp.live !== false && min(a.y, b.y) >= RULE.high && hypot(a.x - b.x, a.y - b.y) <= RULE.apart && hypot((a.x + b.x) / 2 + f.x - s.u, (a.y + b.y) / 2 - s.v) <= near) { h.decided = h.caught = true; this.p[F].catches++; this.emit('catch', { who: F }); return this.score(0, 'caught', s.t); }
      if (t >= s.t + RULE.early) { h.decided = true; this.emit('drop', { who: F }); }
    }
    if (t >= min(h.path.end, 3.6)) { const r = h.path.rest, far = hypot(r.x, r.z); this.score(far, null, t); }
  }
  score(far, why, t) {
    const B = this.bat, p = this.p[B], unit = this.stage === 'ga' ? RULE.con : RULE.cai, pts = why ? 0 : max(1, round(far / unit));
    p.total += pts; p.stages[this.stage] += pts; p.best = max(p.best, far); if (pts) p.hits++; this.dist = far; this.pts = pts; this.note = why; this.phase = 'measure'; this.pt = 0; this.dur = why ? 1.3 : 1.2 + min(1.2, pts * 0.025);
    this.emit('measure', { who: B, far, pts, why, stage: this.stage, at: t });
  }
  foul(why) { this.dist = this.pts = 0; this.note = why; this.phase = 'measure'; this.pt = 0; this.dur = why === 'slow' || why === 'none' ? 0.8 : 1.1; this.emit('foul', { who: this.bat, why, stage: this.stage }); }
  stageName(s = this.stage) { return { cay: vi`Cầy`, mam: vi`Mắm`, ga: vi`Gà` }[s]; }
  hud() { const [a, b] = this.p; return { a: `${a.total}`, b: `${b.total}`, mid: vi`màn ${this.stageName()}`, bar: clamp(this.n / this.total, 0, 1) }; }
  cue(i) {
    if (this.over) return null; const s = this.stage, a = this.air;
    if (i === this.field) { if (this.phase === 'fly' && this.spot && !this.hit.decided) return { icon: 'up', word: vi`Chụm hai tay mà bắt!`, kind: 'now' }; return this.phase === 'measure' ? null : { icon: 'up', word: vi`Bạn bắt`, kind: 'stop' }; }
    if (this.phase === 'ready') return { icon: 'bat', word: s === 'cay' ? vi`Cầy: hất khăng` : s === 'mam' ? vi`Mắm: tung rồi vụt` : vi`Gà: gõ rồi vụt`, kind: 'stop' };
    if (this.phase === 'act') { if (s === 'cay') return this.down < RULE.settle ? { icon: 'low', word: vi`Hạ tay, luồn gậy xuống lò`, kind: 'stop' } : { icon: 'up', word: vi`Hất mạnh lên!`, kind: 'now', k: clamp(1 - this.pt / RULE.limit, 0, 1) }; return s === 'mam' ? { icon: 'toss', word: vi`Tung khăng con lên!`, kind: 'now', k: clamp(1 - this.pt / RULE.auto, 0, 1) } : { icon: 'chop', word: vi`Gõ nhẹ xuống đầu khăng!`, kind: 'now', k: clamp(1 - this.pt / RULE.limit, 0, 1) }; }
    if (this.phase === 'air') return { icon: 'bat', word: vi`Vụt ngang!`, kind: this.t - a.t0 > a.ideal - 0.3 ? 'now' : 'stop' };
    return null;
  }
  result() {
    const [a, b] = this.p, win = a.total === b.total ? null : a.total > b.total ? 0 : 1, acted = a.swings + b.swings > 0 || a.catches > 0;
    const value = a.swings + a.catches ? min(20000, round(a.total * 21 + a.catches * 400)) : 0, st = (k) => `${a.stages[k]} / ${b.stages[k]}`;
    return { value: acted ? value : 0, big: `${a.total} : ${b.total}`, sub: vi`Đánh khăng: cầy, mắm, gà`, winner: win, stars: this.solo ? stars(value, 3500, 7000) : 3,
      rows: [[vi`Cầy`, st('cay')], [vi`Mắm`, st('mam')], [vi`Gà`, st('ga')], [vi`Bắt được khăng`, `${a.catches} / ${b.catches}`], [vi`Cú xa nhất`, vi`${round(a.best)} / ${round(b.best)} mét`]],
      stats: [[`${(win === 1 ? b : a).total}`, vi`điểm`], [`${round(max(a.best, b.best))}`, vi`mét xa nhất`], ...(this.solo ? [[dots(value), vi`tổng`]] : [])] };
  }
}

// Plays through the same inputs as a person: lays the cái under the con, tosses, taps, swings, and reaches for the catch, each a little off
export class Bot {
  constructor({ skill = 0.6, rand = Math.random } = {}) { Object.assign(this, { skill, rand, id: '', plan: null }); }
  input(G, i, dt) {
    const k = clamp(this.skill / 1.2, 0, 1), r = this.rand, ev = []; let L = { x: -0.35, y: -0.8 }, R = { x: 0.35, y: -0.8 };
    if (i === G.bat) {
      const id = `${G.n}`; if (this.id !== id) { this.id = id; this.plan = { at: 0.45 + r() * 0.5, err: gauss(r) * mix(0.14, 0.014, k ** 0.8), v: clamp(k + gauss(r) * 0.1, 0, 1), high: gauss(r) * mix(0.3, 0.07, k), side: gauss(r) * mix(0.35, 0.1, k), done: false, hit: false }; }
      const p = this.plan;
      if (G.phase === 'act' || G.phase === 'ready') {
        if (G.stage === 'cay') { L = { x: -0.2, y: -1.2 }; R = { x: 0.2, y: -1.2 }; if (G.phase === 'act' && !p.done && G.pt > p.at && G.down >= RULE.settle) { p.done = true; ev.push(strokeOf({ two: true, dx: p.side * 0.6, dy: 1, speed: mix(4, 17, p.v), y: -0.6, from: { x: 0, y: -1.2 } })); } }
        else if (G.stage === 'mam') { R = { x: 0.9, y: 0.05 }; L = { x: -0.25, y: -0.5 }; if (G.phase === 'act' && !p.done && G.pt > p.at) { p.done = true; ev.push(strokeOf({ hand: 'L', dx: 0, dy: 1, speed: 9, from: { x: -0.25, y: -0.7 } })); } }
        else { R = { x: 0.6, y: -0.5 }; if (G.phase === 'act' && !p.done && G.pt > p.at) { p.done = true; ev.push(strokeOf({ dx: 0, dy: -1, speed: 6 + r() * 2, y: -0.9, from: { x: 0.6, y: -0.4 } })); } }
      } else if (G.phase === 'air') {
        const a = G.air, t = G.t - a.t0, at = a.ideal + p.err, u = clamp((t - at) / 0.22 + 0.5, 0, 1), x = mix(0.85, -0.7, u * u * (3 - 2 * u)) * a.s, y = handHeight(clamp(airY(a, at) + p.high * 0.6 - 0.06, 0.4, 1.7));
        R = { x, y }; L = { x: -0.3 * a.s, y: a.kind === 'toss' ? 0.3 - t : -0.6 }; if (a.s < 0) [L, R] = [R, L];
        if (!p.hit && t >= at - 0.1) { p.hit = true; ev.push({ k: 'start', hand: a.s > 0 ? 'R' : 'L', dir: { x: -a.s, y: 0 }, age: 0 }); }
        if (p.hit && !p.told && t >= at) { p.told = true; ev.push(strokeOf({ hand: a.s > 0 ? 'R' : 'L', age: t - at, dx: -a.s, dy: 0, y, speed: mix(4, 20, p.v), from: { x: 0.9 * a.s, y } })); }
      }
    } else {
      // the fielder watches the con, and after a moment puts both hands where it will come down; a weaker one judges it badly
      if (G.phase === 'fly' && G.spot) { const s = G.spot, id = `c${G.n}`; if (this.id !== id) { this.id = id; const got = r() < mix(0.1, 0.3, k) * clamp((s.t - 0.4) / 0.9, 0.3, 1), miss = got ? 0.1 : 0.75; this.plan = { du: gauss(r) * miss * 0.5 + (got ? 0 : sign(r() - 0.5) * miss), dv: gauss(r) * miss * 0.4, react: mix(0.5, 0.2, k) }; }
        const p = this.plan, u = clamp((G.t - G.hit.t0 - p.react) / 0.3, 0, 1), x = (s.u + p.du) * u, y = mix(-0.8, s.v + p.dv, u); L = { x: x - 0.22, y }; R = { x: x + 0.22, y }; } else { L = { x: -0.45, y: -0.4 }; R = { x: 0.45, y: -0.4 }; }
    }
    return { fine: fineOf({ L, R }), ev, hy: (L.y + R.y) / 2, energy: 0 };
  }
}
// Arrows. cầy: hold any arrow to wind up and let go to flick; the longer, the further, ← → to that side. mắm: press to toss, press again to swing. gà: press to tap, press again to swing.
// Catching: ← → ↑ put both hands up on that side, just before the con gets there
export function keys(K, dt, mem) {
  const ev = [], held = 'lrud'.split('').filter((k) => K[k]);
  if (K.hits.length) { const press = K.hits[0]; ev.push(strokeOf({ press, dx: -1, dy: 0, speed: 15, y: -0.3 }), { k: 'start', hand: 'R', dir: { x: -1, y: 0 }, age: 0 }); mem.up = 0.7; mem.swing = 0.3; }
  if (held.length) { mem.t = (mem.t ?? 0) + dt; mem.side = (K.r ? 1 : 0) - (K.l ? 1 : 0); mem.high = !!K.u; }
  else if (mem.t) { ev.push(strokeOf({ release: clamp((mem.t - 0.1) / 0.75, 0, 1), az: (mem.side ?? 0) * 22, dx: 0, dy: 1, y: 0 })); mem.t = 0; }
  mem.up = max(0, (mem.up ?? 0) - dt); mem.swing = max(0, (mem.swing ?? 0) - dt);
  // hands: up where the arrows say for a little while after a press (that is the catch), low otherwise (that is the cái under the con)
  let L = { x: -0.3, y: -1.1 }, R = { x: 0.3, y: -1.1 };
  if (mem.up > 0) { const x = (mem.side ?? 0) * 0.85, y = mem.high ? 0.75 : 0.2; L = { x: x - 0.22, y }; R = { x: x + 0.22, y }; }
  return { fine: fineOf({ L, R }), ev, hy: (L.y + R.y) / 2 };
}
