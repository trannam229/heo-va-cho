// Hands, fast and raw, for the sports games (PARTY[id].fine): where each hand is, where it is going, which way the tool in it points, and every swing.
// Fed by Body.feed with the mirrored landmarks BEFORE any smoothing, so nothing lags behind. No DOM: runs in Node for tests (test/stroke.test.mjs).
// Units as in moves.js: the player's own shoulder width (SW), from the middle of the shoulders, x to the screen's right, y UP. Times are seconds on the camera's clock.
// Events: { k: 'start', hand, t, dir: { x, y } }   a hand has set off (told at once, for picture and sound: it scores nothing)
//         { k: 'stroke', hand, two, t, x, y, dx, dy, speed, arc, side, from: { x, y } }   one swing
//           t: when the hand was fastest, between two pictures. x y: where it was then. dx dy: which way it went (length 1). speed: SW/s then. arc: length of the swing, SW
//           two: both hands together (hand is then the player's usual one). side: 'fore' if it set off on the hand's own side of the body, 'back' if across it. from: where it set off
export const STROKE = {
  window: 0.07, // seconds of pictures the speed is read from: shorter is all noise
  on: 2.2, noise: 2.8, // a hand has set off above this speed, or above this many times what the camera's own shaking looks like
  quick: 7, // nothing done slowly is this fast: from here on a swing is told at its peak, below only when it is over
  travel: 0.45, sure: 3.2, // the least way and top speed of a swing
  longest: 0.45, // seconds a swing may last. Raising a hand to scratch the head takes longer
  rise: 0.18, late: 0.5, before: 0.2, // ... and before it (and after) the hand was not already going that way at this share of its speed: else it is a piece of a slow lift
   // and at most this long from setting off to its fastest, and to being told
  back: 0.7, // a move the opposite way, slower than this share of the swing just made, is the arm coming back
  two: 0.7, // hands this close, from the start of the swing on, that move together hold one thing
  jump: 45, // SW/s: nothing human is faster, the model has jumped
  ahead: 0.09, // seconds at most that a position is guessed ahead
};
const { hypot, max, min, sqrt, abs, log, exp } = Math;
const clamp = (v, a, b) => min(b, max(a, v)), smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const jerk = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * u * (10 - 15 * u + 6 * u * u)); // the way a hand goes from here to there
const LONG = [0.14, 0.18, 0.22, 0.27, 0.33, 0.4, 0.5, 0.65, 0.85], PRIOR = LONG.map((T) => (log(T / 0.24) / 0.5) ** 2);
const N = 48, TS = new Float64Array(N), WAY = new Float64Array(N), M = new Float64Array(N);

// Fits "still, then one swing of length D that lasts T and is fastest at P" to n samples (TS seconds, WAY SW).
function fit(n, noise) {
  let best = null, tn = TS[n - 1], sm = 0; for (let i = 0; i < n; i++) sm += WAY[i] / n;
  for (let k = 0; k < LONG.length; k++) { const T = LONG[k];
    for (let P = TS[0]; P <= tn + 0.06; P += 0.006) {
      let mm = 0; for (let i = 0; i < n; i++) mm += M[i] = jerk((TS[i] - P) / T + 0.5);
      mm /= n; let xx = 0, xy = 0, yy = 0; for (let i = 0; i < n; i++) { const a = M[i] - mm, b = WAY[i] - sm; xx += a * a; xy += a * b; yy += b * b; }
      if (xx < 1e-6 || xy <= 0) continue; const rss = max(0, yy - (xy * xy) / xx), cost = rss + noise * noise * PRIOR[k];
      if (!best || cost < best.cost) best = { P, T, D: xy / xx, rss, cost };
    }
  }
  return best;
}

class Hand {
  constructor(name) { this.name = name; this.sign = name === 'L' ? -1 : 1; this.q = Array.from({ length: N }, () => ({ t: 0, x: 0, y: 0 })); this.odd = { t: 0, x: 0, y: 0 }; this.reset(); }
  reset() {
    this.n = 0; this.head = 0; this.phase = 0; this.move = null; this.last = null; this.suspect = false; this.rough = 0.07; this.seen = false;
    this.lx = this.sign * 0.35; this.ly = 0.94; this.ext = 0; this.upper = 0.75; this.fore = 0.7; this.sx = this.sign * 0.5; this.sy = -0.8; this.gx = 0; this.gy = 0; this.ex = 0; this.ey = 0; this.vx = this.vy = this.ax = this.ay = 0; this.speed = 0;
  }
  // i-th sample back from the newest
  get(i) { return this.q[(this.head - i + N) % N]; }
  push(t, x, y) { this.head = (this.head + 1) % N; const s = this.q[this.head]; s.t = t; s.x = x; s.y = y; if (this.n < N) this.n++; }
  // how shaky this camera and this person are: a running median of the second difference, which movement hardly feeds
  get sigma() { return clamp(this.rough / 1.65, 0.012, 0.15); }
  // Least squares over the newest `span` seconds (two pictures at least): position, speed and with `bend` acceleration at the newest one
  slope(span, bend) {
    const t0 = this.get(0).t; let c = 1; while (c < this.n && t0 - this.get(c).t <= span + 0.004) c++; c = max(c, min(this.n, bend ? 3 : 2));
    let s1 = 0, s2 = 0, s3 = 0, s4 = 0, x = 0, x1 = 0, x2 = 0, y = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < c; i++) { const q = this.get(i), u = q.t - t0, uu = u * u; s1 += u; s2 += uu; s3 += uu * u; s4 += uu * uu; x += q.x; x1 += q.x * u; x2 += q.x * uu; y += q.y; y1 += q.y * u; y2 += q.y * uu; }
    const spread = s2 - (s1 * s1) / c; if (c < 2 || spread < 1e-8) return { x: this.get(0).x, y: this.get(0).y, vx: 0, vy: 0, ax: 0, ay: 0, sd: 99, sa: 1e9 };
    const sd = this.sigma / sqrt(spread);
    if (bend && c > 2) {
      // solve [c s1 s2; s1 s2 s3; s2 s3 s4] k = [x x1 x2] by Cramer's rule
      const A = s2 * s4 - s3 * s3, B = s1 * s4 - s2 * s3, C = s1 * s3 - s2 * s2, det = c * A - s1 * B + s2 * C;
      if (abs(det) > 1e-14) {
        const E = c * s4 - s2 * s2, F = c * s3 - s1 * s2, G = c * s2 - s1 * s1, solve = (v, v1, v2) => [(A * v - B * v1 + C * v2) / det, (-B * v + E * v1 - F * v2) / det, (C * v - F * v1 + G * v2) / det];
        const [px, vx, hx] = solve(x, x1, x2), [py, vy, hy] = solve(y, y1, y2);
        return { x: px, y: py, vx, vy, ax: 2 * hx, ay: 2 * hy, sd: sd * 2.2, sa: 2 * this.sigma * sqrt(G / det) };
      }
    }
    const vx = (x1 - (s1 * x) / c) / spread, vy = (y1 - (s1 * y) / c) / spread;
    return { x: (x - vx * s1) / c, y: (y - vy * s1) / c, vx, vy, ax: 0, ay: 0, sd, sa: 1e9 };
  }
  // Where the hand was at time t of the past, into o
  past(t, o) {
    let i = 0; while (i < this.n - 1 && this.get(i).t > t) i++;
    const a = this.get(i), b = this.get(max(0, i - 1)); if (a === b || t <= a.t) { o.x = a.x; o.y = a.y; return o; }
    const h = b.t - a.t, u = clamp((t - a.t) / h, 0, 1), p = this.get(min(this.n - 1, i + 1)), n = this.get(max(0, i - 2)), u2 = u * u, u3 = u2 * u; // Hermite, slopes from the neighbours
    for (const k of ['x', 'y']) { const ma = ((b[k] - p[k]) / max(1e-4, b.t - p.t)) * h, mb = ((n[k] - a[k]) / max(1e-4, n.t - a.t)) * h; o[k] = (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * ma + (-2 * u3 + 3 * u2) * b[k] + (u3 - u2) * mb; }
    return o;
  }
  // the steady speed along (ux, uy) from time a to time b, from the pictures there are (0 if there are too few to tell)
  rate(a, b, ux, uy) {
    let c = 0, s = 0, ss = 0, v = 0, sv = 0;
    for (let i = 0; i < this.n; i++) { const q = this.get(i); if (q.t < a) break; if (q.t > b) continue; const u = q.t - a, w = q.x * ux + q.y * uy; c++; s += u; ss += u * u; v += w; sv += u * w; }
    const spread = ss - (s * s) / c; return c < 3 || spread < 0.004 ? 0 : (sv - (s * v) / c) / spread;
  }
  // Where it is, or will be, at time t. Ahead of the newest picture the speed and the bend carry on, fading, and no further than STROKE.ahead; a hand at rest is not shaken about
  at(t) {
    if (!this.n) return { x: this.sign * 0.5, y: -0.8 }; const now = this.get(0).t, o = { x: 0, y: 0 }; if (t <= now - 0.001) return this.past(t, o);
    const u = min(STROKE.ahead, max(0, t - now)), k = 0.11, v = k * (1 - exp(-u / k)), live = smooth((this.speed - STROKE.on * 0.5) / STROKE.on);
    o.x = this.sx + (this.gx - this.sx) * live + live * (this.vx * v + this.ax * 0.5 * u * u * 0.7); o.y = this.sy + (this.gy - this.sy) * live + live * (this.vy * v + this.ay * 0.5 * u * u * 0.7);
    return o;
  }
}

export class Reach {
  constructor() {
    this.hand = { L: new Hand('L'), R: new Hand('R') }; this.ev = []; this.now = 0; this.tmp = { x: 0, y: 0 }; this.reset();
    const me = this; // what a game reads (see read() in moves.js): one object for as long as this player lasts
    this.view = { at: (h, ahead = 0) => me.hand[h].at(me.now + ahead), line: (h) => ({ x: me.hand[h].lx, y: me.hand[h].ly }), extend: (h) => me.hand[h].ext, get coil() { return me.coil; }, get x() { return me.x; } };
  }
  reset() { this.hand.L.reset(); this.hand.R.reset(); this.ev.length = 0; this.t = null; this.coil = 0; this.x = 0; this.wide = 1; this.lead = 'R'; this.used = { L: 0, R: 0 }; this.turn = 1; }
  take() { const e = this.ev.splice(0); return e; }
  // raw: 33 mirrored, aspect-scaled landmarks, not smoothed. w: the usual shoulder width. home: the x the player usually stands at. All in image heights.
  feed(raw, t, w, home) {
    const dt = this.t === null ? 0 : t - this.t; if (dt <= 0 && this.t !== null) return; if (dt > 0.3) this.reset(); this.t = this.now = t;
    const L = raw[11], R = raw[12], mx = (L.x + R.x) / 2, my = (L.y + R.y) / 2, k = dt ? 1 - exp(-dt / 0.06) : 1;
    this.x += ((mx - home) / w - this.x) * k;
    // how far the shoulders are turned: seen from the front they are widest. Which way: to the side the hands have gone
    this.wide += (hypot(R.x - L.x, R.y - L.y) / w - this.wide) * k; const hands = this.hand.L.sx + this.hand.R.sx; if (abs(hands) > 0.5) this.turn = Math.sign(hands); this.coil = this.turn * smooth((0.96 - this.wide) / 0.4);
    for (const [name, s, e, h, i] of [['L', 11, 13, 15, 19], ['R', 12, 14, 16, 20]]) {
      const H = this.hand[name], S = raw[s], E = raw[e], P = raw[h], elbow = E.visibility > 0.4, ex = (E.x - mx) / w, ey = (my - E.y) / w;
      let x, y;
      if (P.visibility > 0.5) { x = (P.x - mx) / w; y = (my - P.y) / w; H.seen = true; }
      else if (elbow && H.n) { const q = H.get(0); x = q.x + 1.8 * (ex - H.ex); y = q.y + 1.8 * (ey - H.ey); H.seen = false; } // a blurred wrist: the forearm carries it on from where it was
      else continue;
      H.ex = ex; H.ey = ey;
      this.tool(H, S, E, P, raw[i], w, dt);
      if (H.n) { const q = H.get(0), far = hypot(x - q.x, y - q.y), since = t - q.t;
        if (H.suspect) { const o = H.odd; H.suspect = false; if (hypot(x - o.x, y - o.y) < far) H.push(o.t, o.x, o.y); } // it was there after all
        else if (far > STROKE.jump * since && far > 1) { H.suspect = true; H.odd.t = t; H.odd.x = x; H.odd.y = y; continue; }
      }
      if (H.n > 1) { const a = H.get(0), b = H.get(1), bend = (abs(x - 2 * a.x + b.x) + abs(y - 2 * a.y + b.y)) / 2; H.rough = clamp(H.rough * (bend > H.rough ? 1.05 : 1 / 1.05), 0.02, 0.25); }
      H.push(t, x, y); this.motion(H, t);
    }
  }
  // which way the tool in the hand points (elbow to wrist, wrist to forefinger), and how far the arm reaches towards the lens (both of its halves look short)
  tool(H, S, E, P, F, w, dt) {
    if (E.visibility < 0.4 || P.visibility < 0.5) return; const fx = (P.x - E.x) / w, fy = (E.y - P.y) / w, fl = hypot(fx, fy), ul = hypot(E.x - S.x, E.y - S.y) / w;
    let x = fl > 0.05 ? fx / fl : 0, y = fl > 0.05 ? fy / fl : 1;
    if (F && F.visibility > 0.5) { const hx = (F.x - P.x) / w, hy = (P.y - F.y) / w, l = hypot(hx, hy); if (l > 0.05 && l < 0.7) { const q = clamp(l / 0.25, 0, 1) * 0.6; x = x * (1 - q) + (hx / l) * q; y = y * (1 - q) + (hy / l) * q; } }
    const n = hypot(x, y); if (n > 0.1) { const k = dt ? 1 - exp(-dt / 0.035) : 1, a = H.lx + (x / n - H.lx) * k, b = H.ly + (y / n - H.ly) * k, m = hypot(a, b) || 1; H.lx = a / m; H.ly = b / m; }
    if (ul > H.upper) H.upper += (ul - H.upper) * 0.2; if (fl > H.fore) H.fore += (fl - H.fore) * 0.2; // the longest this arm has looked
    const su = clamp((1 - ul / H.upper - 0.08) / 0.5, 0, 1), sf = clamp((1 - fl / H.fore - 0.08) / 0.5, 0, 1); H.ext += (clamp(min(su, sf) * 0.7 + (su + sf) * 0.2, 0, 1) - H.ext) * (dt ? 1 - exp(-dt / 0.05) : 1);
  }
  motion(H, t) {
    const b = H.slope(0.085, true), still = 1 - smooth((H.speed - STROKE.on * 0.5) / STROKE.on), soft = 1 - still * 0.75;
    H.sx += (H.get(0).x - H.sx) * (H.n > 1 ? soft : 1); H.sy += (H.get(0).y - H.sy) * (H.n > 1 ? soft : 1);
    const sh = (vx, vy, sd) => { const v2 = vx * vx + vy * vy; return v2 / (v2 + 4 * sd * sd + 1e-9); }, kv = sh(b.vx, b.vy, b.sd), ka = sh(b.ax, b.ay, b.sa); // a guess that is mostly noise is shrunk away
    H.gx = b.x; H.gy = b.y; H.vx = b.vx * kv; H.vy = b.vy * kv; H.ax = b.ax * ka; H.ay = b.ay * ka;
    const v = H.slope(STROKE.window), speed = hypot(v.vx, v.vy), was = H.speed, on = max(STROKE.on, STROKE.noise * v.sd); H.speed = speed; if (H.n < 3) return;
    if (H.phase === 2) { if (speed < on || v.vx * H.move.ux + v.vy * H.move.uy < 0) H.phase = 0; else return; } // told: wait for the hand to stop or turn
    if (H.phase === 0) {
      if (speed < on) return; const q = H.past(t - 0.07, this.tmp), far = hypot(H.get(0).x - q.x, H.get(0).y - q.y); if (far < max(0.12, 3 * H.sigma)) return;
      H.phase = 1; H.move = { t, vmax: speed, tmax: t, ux: v.vx / speed, uy: v.vy / speed, slow: 0 };
      this.begin(H, t);
    }
    const m = H.move; if (speed > m.vmax) { m.vmax = speed; m.tmax = t; m.ux = v.vx / speed; m.uy = v.vy / speed; }
    const quick = m.vmax >= STROKE.quick, going = !quick && H.rate(t - 0.14, t, m.ux, m.uy) > m.vmax * 0.4; // two pictures can dip by chance: a slow move is over only when the last several say so too
    const ended = !going && (speed < max(on * 0.7, m.vmax * 0.15) || v.vx * m.ux + v.vy * m.uy < 0); m.slow = !going && speed < m.vmax * 0.5 ? m.slow + 1 : 0;
    if (quick ? ended || speed <= was * 1.04 : ended || m.slow > 1) this.judge(H, t, speed, ended);
    if (ended && H.phase === 1) H.phase = 0;
  }
  // the moment a hand sets off
  begin(H, t) {
    const m = H.move, l = H.last, o = this.hand[H.name === 'L' ? 'R' : 'L'];
    if (l && t - l.t < 0.6 && m.ux * l.ux + m.uy * l.uy < -0.25) return; // on its way back
    if (o.phase === 1 && t - o.move.t < 0.06 && this.together(H, o, m.ux, m.uy)) return; // one start for two hands
    this.ev.push({ k: 'start', hand: H.name, t: t - 0.05, dir: { x: m.ux, y: m.uy } });
  }
  together(H, o, ux, uy) {
    if (!H.n || !o.n) return false; const a = H.get(0), b = o.get(0), p = o.past(a.t - 0.1, this.tmp), mine = o.name === H.name ? 0 : (b.x - p.x) * ux + (b.y - p.y) * uy;
    const q = H.past(a.t - 0.1, this.tmp), own = (a.x - q.x) * ux + (a.y - q.y) * uy; return abs(b.t - a.t) < 0.05 && hypot(a.x - b.x, a.y - b.y) < STROKE.two && mine > own * 0.5 && own > mine * 0.5; // both about as far: a resting hand beside a throwing one does not hold the same thing
  }
  // Was that a swing? Fits one to the samples since the hand set off.
  judge(H, t, speed, ended) {
    if (H.move.tmax - H.move.t > STROKE.rise || t - H.move.t > STROKE.late) return; // somebody takes their time: a hand lifted, not swung
    const m = H.move, sigma = H.sigma; let ux = m.ux, uy = m.uy, i0 = 0, low = Infinity; const now = H.get(0);
    for (let pass = 0; pass < 2; pass++) { // where it set off: the furthest back along the way it went, then the way from there to here
      low = Infinity; for (let i = 0; i < H.n && now.t - H.get(i).t <= 0.8; i++) { const q = H.get(i), s = q.x * ux + q.y * uy; if (s < low - 2 * sigma) { low = s; i0 = i; } else if (H.get(i0).t - q.t > 0.14 || (s > low + 0.5 && i > i0 + 3)) break; }
      if (now.t - H.get(i0).t > 0.62) return; // it has been on its way for longer than a swing lasts
      const a = H.get(i0), l = hypot(now.x - a.x, now.y - a.y); if (l < 0.15) return; ux = (now.x - a.x) / l; uy = (now.y - a.y) / l;
    }
    const travel = now.x * ux + now.y * uy - (H.get(i0).x * ux + H.get(i0).y * uy); if (travel < max(STROKE.travel * 0.75, 6 * sigma)) return;
    let first = i0; while (first + 1 < H.n && first < i0 + 3 && H.get(i0).t - H.get(first + 1).t <= 0.14) first++; // and a little of the stillness before
    const n = min(N, first + 1), t0 = H.get(first).t; for (let i = 0; i < n; i++) { const q = H.get(first - i); TS[i] = q.t - t0; WAY[i] = q.x * ux + q.y * uy - low; }
    const f = fit(n, 2 * sigma); if (!f) return; const P = f.P + t0, peak = (1.875 * f.D) / f.T;
    if (m.vmax >= STROKE.quick && !ended && P > t + 0.008 && speed > m.vmax * 0.85) return; // not at its fastest yet
    if (f.T > STROKE.longest || peak < STROKE.sure || f.D < max(STROKE.travel, 7 * sigma) || f.D > travel * 3 + 0.3 || f.rss / n > 9 * sigma * sigma + 0.01 * f.D * f.D) return;
    const at = min(P, t), l = H.last, told = max(peak, m.vmax), onset = P - f.T / 2;
    if (max(H.rate(onset - 0.22, onset, ux, uy), H.rate(onset + f.T, onset + f.T + 0.22, ux, uy)) > peak * STROKE.before) return;
    H.phase = 2; m.ux = ux; m.uy = uy;
    if (l && at - l.t < 1 && ux * l.ux + uy * l.uy < -0.25 && told < l.speed * STROKE.back) return; // the arm coming back
    if (l && at - l.t < 0.12 && ux * l.ux + uy * l.uy > 0) return; // the same swing
    const o = this.hand[H.name === 'L' ? 'R' : 'L']; let two = this.together(H, o, ux, uy);
    if (two) { const a = H.past(onset, { x: 0, y: 0 }), b = o.past(onset, this.tmp); two = hypot(a.x - b.x, a.y - b.y) < STROKE.two; } // a tossing or pointing arm coming down beside the other is not holding the same thing
    const half = min(0.06, f.T / 3), a = H.past(at - half, { x: 0, y: 0 }), b = H.past(at + half, { x: 0, y: 0 }), p = H.past(at, { x: 0, y: 0 }), from = H.past(max(t0, P - f.T / 2), { x: 0, y: 0 });
    let dx = b.x - a.x, dy = b.y - a.y; const d = hypot(dx, dy) || 1; dx /= d; dy /= d; H.last = { t: at, ux, uy, speed: told };
    if (two) { const q = o.past(at, this.tmp); p.x = (p.x + q.x) / 2; p.y = (p.y + q.y) / 2; const r = o.past(max(t0, P - f.T / 2), this.tmp); from.x = (from.x + r.x) / 2; from.y = (from.y + r.y) / 2; o.phase = 2; o.move = { t: at, vmax: told, tmax: at, ux, uy, slow: 0 }; o.last = { t: at, ux, uy, speed: told }; }
    else if (told > 5) { this.used[H.name]++; this.lead = this.used.L > this.used.R + 1 ? 'L' : 'R'; }
    const hand = two ? this.lead : H.name, sign = hand === 'L' ? -1 : 1;
    this.ev.push({ k: 'stroke', hand, two, t: at, x: p.x, y: p.y, dx, dy, speed: min(peak, m.vmax * 1.5), arc: f.D, side: sign * from.x - 0.35 * sign * dx >= 0 ? 'fore' : 'back', from });
  }
}
