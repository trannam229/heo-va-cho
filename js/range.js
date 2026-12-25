// The rules of the shooting range: targets, arrows, hits, points, time. No 3D library, no DOM: runs in Node for tests.
// Metres and seconds. The archer looks along -z; the water is y = 0. Points are [x, y, z].
export const TIME = 90, EYE = [0, 2.5, 0], G = 9.8, BONUS = 5;
export const speed = (draw) => 24 + 44 * draw;
const LIFT = 0.02; // arrows leave a little above the line of sight, so a full draw lands where you look at 20 to 30 m
export function launch(yaw, pitch, draw) { const v = speed(draw), p = pitch + LIFT, c = Math.cos(p); return [Math.sin(yaw) * c * v, Math.sin(p) * v, -Math.cos(yaw) * c * v]; }
export const along = (o, v, t) => [o[0] + v[0] * t, o[1] + v[1] * t - (G * t * t) / 2, o[2] + v[2] * t];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (a) => Math.hypot(...a), mixTo = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
const ease = (k) => { k = Math.min(1, Math.max(0, k)); return 1 - (1 - k) ** 3; };

export const STRAW = [[-4, -15], [3.6, -17], [0, -23], [-10, -25], [10.5, -27], [4.5, -34], [-5, -36]];
export const FRAMES = [[-6.5, -19.5], [7.2, -22]], HOOK = 5.4, ROPE = 1.5; // bamboo frames the clay pots hang from, three hooks each
const HOOKS = FRAMES.flatMap(([x, z]) => [-1.7, 0, 1.7].map((dx) => [x + dx, z]));
const R = { straw: 0.85, pot: 0.46, lantern: 0.72, kite: 1.35, carp: 0.75 };
export const POINTS = { pot: 80, lantern: 100, kite: 150, carp: 300 };
export const RINGS = [[0.16, 100], [0.38, 80], [0.6, 60], [0.82, 40], [1, 20]]; // share of the radius, points
// how many of each kind are up at once, as the evening goes on
const PHASES = [{ until: 18, straw: 3 }, { until: 40, straw: 2, pot: 3 }, { until: 64, straw: 2, pot: 2, lantern: 3, kite: 1 }, { until: Infinity, straw: 1, pot: 2, lantern: 4, kite: 2 }];

// Every target is a formula of time, so the sight can tell where it will be when the arrow arrives.
const MAKE = {
  straw(t, rnd, slot, late) { const [x, z] = STRAW[slot], a = late ? 0.8 + 1.3 * rnd() : 0, w = 0.7 + 0.4 * rnd(); return { at: (s) => [x + a * Math.sin((s - t) * w), 1.95 - 3.4 * (1 - ease((s - t) / 0.7)) + 0.05 * Math.sin(s * 1.6 + x), z] }; },
  pot(t, rnd, slot, late) { const [x, z] = HOOKS[slot], a = (late ? 0.55 : 0.28) + 0.2 * rnd(), w = 1.7 + 0.3 * rnd(), f = rnd() * 6, swing = (s) => a * Math.sin((s - t) * w + f); return { swing, at: (s) => [x + ROPE * Math.sin(swing(s)), HOOK - ROPE * Math.cos(swing(s)) * ease((s - t) / 0.5), z] }; },
  lantern(t, rnd) { const x = -11 + 22 * rnd(), z = -17 - 15 * rnd(), v = 1.1 + 0.7 * rnd(), f = rnd() * 6; return { life: 11.5 / v, at: (s) => [x + 0.9 * Math.sin((s - t) * 0.7 + f), -0.6 + v * (s - t), z] }; },
  kite(t, rnd) { const d = rnd() < 0.5 ? -1 : 1, y = 8.5 + 4 * rnd(), z = -26 - 8 * rnd(), v = 4 + 1.5 * rnd(); return { life: 46 / v, dir: d, at: (s) => [d * (-23 + v * (s - t)), y + 1.2 * Math.sin((s - t) * 1.4), z] }; },
  carp(t, rnd) { const x = -7 + 14 * rnd(), z = -14 - 8 * rnd(), d = rnd() < 0.5 ? -1 : 1, up = 7.6; return { life: 1 + (2 * up) / 6.2, at: (s) => { const q = s - t - 1; return q < 0 ? [x, -1.5, z] : [x + d * 1.6 * q, -0.4 + up * q - 3.1 * q * q, z]; } }; }, // one second of bubbles first, then a slow leap
};

// Where does the flight cross this target, between two moments? Straw is a disc facing the archer, the rest are balls.
function cross(T, o, v, t0, t1, clock) {
  const c = T.at(clock + t1), a = along(o, v, t0), b = along(o, v, t1);
  if (T.k === 'straw') { if (a[2] < c[2] || b[2] > c[2]) return null; const p = mixTo(a, b, (a[2] - c[2]) / (a[2] - b[2] || 1)), d = Math.hypot(p[0] - c[0], p[1] - c[1]); return d <= T.r ? { p, d } : null; }
  const u = sub(b, a), w = sub(c, a), k = Math.min(1, Math.max(0, (u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / (u[0] ** 2 + u[1] ** 2 + u[2] ** 2 || 1))), p = mixTo(a, b, k), d = len(sub(p, c)); return d <= T.r ? { p, d } : null;
}

export class Range {
  constructor({ rnd = Math.random, practice = false } = {}) {
    Object.assign(this, { rnd, practice, t: 0, left: TIME, score: 0, streak: 0, best: 0, shots: 0, hits: 0, bulls: 0, far: 0, targets: [], arrows: [], events: [], id: 0, wait: {}, nextCarp: 11, over: false });
  }
  get mult() { return Math.min(5, 1 + Math.floor(this.streak / 3)); }
  get night() { return this.practice ? 0 : Math.min(1, this.t / TIME); }

  spawn(k, slot = 0) {
    const T = { k, slot, r: R[k], id: ++this.id, born: this.t, life: Infinity, ...MAKE[k](this.t, this.rnd, slot, this.t > 30) }; this.targets.push(T); this.events.push({ e: 'spawn', T }); return T;
  }
  fill() {
    if (this.practice) { if (!this.targets.length && this.t > (this.wait.straw ?? 0)) this.spawn('straw', 2); return; }
    const P = PHASES.find((p) => this.t < p.until);
    for (const k of ['straw', 'pot', 'lantern', 'kite']) {
      const up = this.targets.filter((T) => T.k === k); if (up.length >= (P[k] ?? 0) || this.t < (this.wait[k] ?? 0)) continue;
      const slots = k === 'straw' ? STRAW.slice(0, this.t < 18 ? 4 : 7) : HOOKS, free = [...slots.keys()].filter((i) => i !== this.lastSlot && !up.some((T) => T.slot === i));
      this.spawn(k, free[Math.floor(this.rnd() * free.length)]); this.wait[k] = this.t + (k === 'lantern' ? 0.9 : 0.35);
    }
    if (this.t > this.nextCarp) { this.spawn('carp'); this.nextCarp = this.t + 9 + 4 * this.rnd(); }
  }

  loose(o, v) { this.shots++; const A = { o, v, t: 0, id: ++this.id }; this.arrows.push(A); return A; }

  step(dt) {
    this.t += dt; if (!this.practice && !this.over) { this.left = Math.max(0, this.left - dt); if (!this.left && !this.arrows.length) this.over = true; }
    if (this.left) this.fill();
    this.targets = this.targets.filter((T) => { const gone = this.t - T.born > T.life; if (gone) this.events.push({ e: 'gone', T }); return !gone; });
    this.arrows = this.arrows.filter((A) => {
      const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
      for (let i = 0; i < n; i++) {
        const t0 = A.t; A.t += h; let best = null;
        for (const T of this.targets) { const x = cross(T, A.o, A.v, t0, A.t, this.t - A.t - dt + (i + 1) * h); if (x && (!best || x.p[2] > best.p[2])) best = { T, ...x }; }
        if (best) { this.hit(A, best); return false; }
        const p = along(A.o, A.v, A.t); if (p[1] < 0 || p[2] < -120 || A.t > 5) { this.streak = 0; this.events.push({ e: 'miss', A, p, wet: p[1] < 0 }); return false; }
      }
      return true;
    });
  }

  hit(A, { T, p, d }) {
    const base = T.k === 'straw' ? RINGS.find(([k]) => d <= T.r * k + 1e-9)?.[1] ?? 20 : POINTS[T.k], m = Math.round(len(sub(p, EYE)));
    this.hits++; this.streak++; this.best = Math.max(this.best, this.streak); this.far = Math.max(this.far, m);
    const bull = T.k === 'straw' && base === 100, points = base * this.mult; if (bull) this.bulls++; this.score += points;
    if (T.k === 'carp') this.left += BONUS;
    this.targets.splice(this.targets.indexOf(T), 1); this.lastSlot = T.k === 'straw' || T.k === 'pot' ? T.slot : -1; this.wait[T.k] = this.t + (this.practice ? 1.2 : 0.6);
    this.events.push({ e: 'hit', A, T, p, base, points, bull, mult: this.mult, m });
  }

  // Where an arrow shot right now would end up, and which target it would meet on the way.
  predict(o, v) {
    for (let t = 0; t < 4; t += 1 / 60) {
      for (const T of this.targets) { const x = cross(T, o, v, t, t + 1 / 60, this.t); if (x) return { ...x, t: t + 1 / 60, T }; }
      const p = along(o, v, t + 1 / 60); if (p[1] < 0 || p[2] < -70) return { p, t: t + 1 / 60, T: null };
    }
  }
  // Hands shake more than a mouse: pull a near miss part of the way onto the target it was meant for.
  assist(o, v, k) {
    let best = null;
    for (const T of this.targets) {
      let t = (o[2] - T.at(this.t)[2]) / -v[2]; if (!(t > 0) || t > 3) continue;
      const c = T.at(this.t + t); if (c[1] < 0) continue; const off = sub(c, along(o, v, t)), miss = len(off), slack = T.r + 0.3 + 0.02 * -c[2]; if (miss < slack && (!best || miss / slack < best.q)) best = { q: miss / slack, off, t };
    }
    return best ? v.map((x, i) => x + (best.off[i] / best.t) * k) : v;
  }
}
