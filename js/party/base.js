// What every party game shares: a clock, a queue of events for the scene, and the small helpers. No DOM, no three.js: runs in Node.
import { LOCALE } from '../lang.js';
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, approach = (v, to, rate, dt) => mix(v, to, 1 - Math.exp(-rate * dt));
export const secs = (t) => `${Math.max(0, Math.ceil(t))}`, dots = (n) => Math.round(n).toLocaleString(LOCALE);
export class Round {
  // seats: how many heroes play, the computer included. aid: how much help each player gets, 0..1 (see helped in list.js). solo: the second player is the computer. rand: 0..1 like Math.random, seeded in tests
  constructor({ solo = false, rand = Math.random, time = 45, aid = [0, 0, 0], seats = 2 } = {}) { this.aid = aid; this.seats = seats; this.solo = solo; this.rand = rand; this.time = time; this.left = time; this.t = 0; this.over = false; this.ev = []; }
  emit(k, o = {}) { this.ev.push({ k, ...o }); }
  take() { const e = this.ev; this.ev = []; return e; }
  // Call first in update(). Returns false once the round is over.
  tick(dt) { if (this.over) return false; this.t += dt; if (this.time === Infinity) return true; const was = this.left; this.left = Math.max(0, this.left - dt); if (was > 10 && this.left <= 10) this.emit('hurry'); if (this.left <= 0) this.finish(); return !this.over; }
  finish() { if (this.over) return; this.over = true; this.emit('over'); }
}
export const stars = (v, two, three) => 1 + (v >= two) + (v >= three);
