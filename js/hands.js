// Turns two tracked hands into a bow: one hand aims, the other pulls the string and lets go.
// No DOM, no camera: runs in Node for tests. x is mirrored (selfie view) and scaled by the aspect ratio, so 1 unit = image height.
import { OneEuro, clamp } from './pose.js';

// Calibration knobs. Real hands and webcams differ: tune here.
export const TUNE = {
  focal: 1.15,              // webcam focal length in image heights (about 47 degrees tall)
  near: 0.08, slack: 0.2,   // metres between the hands where the pull starts counting
  pull: 0.32,               // metres of pull for a full draw
  fire: 0.28,               // weaker pulls are let down, not shot
  shut: 0.42, open: 0.6,    // thumb to index gap, in palm lengths
  curled: 1.25, straight: 1.5, // fingertip reach, in knuckle reaches
  rewind: 0.12,             // seconds: letting go shakes the bow, so the shot uses the aim from just before
  yaw: 1.95, pitch: 1.6,    // radians per image height of bow-hand movement
};
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));

// One hand: where its palm is, how big it looks (image heights per metre), and whether it is closed.
export function readHand(lm, world, aspect) {
  const p = lm.map((q) => ({ x: (1 - q.x) * aspect, y: q.y })), mean = (l, k) => l.reduce((a, q) => a + q[k], 0) / l.length;
  const spread = (l) => { const x = mean(l, 'x'), y = mean(l, 'y'); return Math.sqrt(l.reduce((a, q) => a + (q.x - x) ** 2 + (q.y - y) ** 2, 0)); };
  const palm = [0, 5, 9, 13, 17].map((i) => p[i]), size = dist(world[0], world[9]), reach = (tip, knuckle) => dist(world[tip], world[0]) / dist(world[knuckle], world[0]);
  return { x: mean(palm, 'x'), y: mean(palm, 'y'), s: spread(p) / Math.max(0.01, spread(world)), gap: dist(world[4], world[8]) / size, curl: (reach(8, 5) + reach(12, 9)) / 2, p };
}

class Role { // one of the two hands, smoothed
  constructor() { this.seen = -1e9; this.reset(); }
  reset() { this.fx = new OneEuro(1.1, 7); this.fy = new OneEuro(1.1, 7); this.fs = new OneEuro(0.8, 0.6); }
  feed(h, t) {
    const gone = t - this.seen; if (gone > 0.6) this.reset(); const dt = gone > 0.6 ? 1 / 30 : clamp(gone, 1 / 120, 0.2);
    this.seen = t; this.raw = h; this.x = this.fx.next(h.x, dt); this.y = this.fy.next(h.y, dt); this.s = this.fs.next(h.s, dt);
  }
  // metres from the camera's axis, using how big the hand looks as its distance
  at(aspect) { return { x: (this.x - aspect / 2) / this.s, y: (this.y - 0.5) / this.s, z: TUNE.focal / this.s }; }
}

export class Archer {
  constructor() { this.left = true; this.home = null; this.reset(); } // left: the bow is in the left hand
  reset() { this.bow = new Role(); this.string = new Role(); this.held = false; this.draw = 0; this.shot = null; this.past = []; this.opening = 0; this.last = -1e9; }

  get aim() { const h = this.home; return h && this.bow.x !== undefined ? { yaw: (this.bow.x - h.x) * TUNE.yaw, pitch: (h.y - this.bow.y) * TUNE.pitch } : { yaw: 0, pitch: 0 }; }
  center() { this.home = { x: this.bow.x, y: this.bow.y }; }
  take() { const s = this.shot; this.shot = null; return s; }
  ready(t) { return t - this.bow.seen < 0.5 && t - this.string.seen < 0.7; }

  // Which hand is which: by side at rest, by continuity while the string is drawn, when hands may cross.
  assign(h, t) {
    const { bow: b, string: s } = this, near = (a, r) => Math.hypot(a.x - r.x, a.y - r.y), fresh = t - b.seen < 1 && t - s.seen < 1;
    if (h.length === 2) {
      const [l, r] = h[0].x < h[1].x ? h : [h[1], h[0]], side = this.left ? [l, r] : [r, l];
      if (this.draw < 0.15 || !fresh) return side;
      return near(l, b) + near(r, s) < near(r, b) + near(l, s) ? [l, r] : [r, l];
    }
    const a = h[0], isBow = fresh ? near(a, b) < near(a, s) : a.x < this.aspect / 2 === this.left;
    return isBow ? [a, null] : [null, a];
  }

  feed(hands, world, aspect, t) {
    this.aspect = aspect;
    let h = hands.map((lm, i) => readHand(lm, world[i], aspect)).slice(0, 2);
    if (h.length === 2 && Math.hypot(h[0].x - h[1].x, h[0].y - h[1].y) < 0.03 * (h[0].s + h[1].s) / 2) h = [h[0]]; // the same hand found twice
    if (h.length) { const [b, s] = this.assign(h, t); if (b) this.bow.feed(b, t); if (s) { this.string.feed(s, t); this.pull(s, t); } }
    this.expire(t);
  }

  pull(s, t) {
    if (t - this.bow.seen > 0.5) return;
    const open = s.gap > TUNE.open && s.curl > TUNE.straight, shut = s.gap < TUNE.shut || s.curl < TUNE.curled;
    const a = this.bow.at(this.aspect), b = this.string.at(this.aspect), d = dist(a, b);
    if (!this.held) { if (shut) { this.held = true; this.opening = 0; this.past = []; this.from = clamp(d, TUNE.near, TUNE.slack); } return; }
    if (open) { // two frames in a row, or one that leaves no doubt: a flicker must not shoot
      if (!this.opening) this.opened = t;
      if (++this.opening < 2 && !(s.gap > 0.95 && s.curl > 1.65)) return;
      const before = this.past.filter((q) => q.t <= this.opened - TUNE.rewind).at(-1) ?? this.past[0], draw = Math.max(0, ...this.past.filter((q) => q.t > this.opened - 0.3).map((q) => q.draw));
      if (before && draw >= TUNE.fire) this.shot = { ...before.aim, draw };
      this.held = false; this.draw = 0; return;
    }
    this.opening = 0; this.from = Math.min(this.from, Math.max(d, TUNE.near));
    this.draw = clamp((d - this.from) / TUNE.pull, 0, 1);
    this.past.push({ t, aim: this.aim, draw: this.draw }); if (this.past.length > 24) this.past.shift();
  }

  // Also called every frame: a hand that stays out of view lets the string down without a shot.
  expire(t) { if (this.held && (t - this.string.seen > 0.8 || t - this.bow.seen > 0.8)) { this.held = false; this.draw = 0; } }
}
