// A swimming race across the lake: front crawl with both arms in turn, under the logs with the hands together overhead, and over the fish traps. Up to three.
import { vi } from '../lang.js';
import { Round, clamp, mix, approach, dots, stars } from './base.js';
const { abs, min, max, ceil, round } = Math;
export const RULE = {
  path: 112, limit: 80, wait: 16, // metres, seconds at most, and seconds for the others once the first is home
  pull: 0.98, full: 0.36, quick: 0.1, same: 0.4, // speed one arm gives; the pause after the last stroke from which it gives all of it, and until which it gives nothing (paddling faster than the water lets you is no use); the same arm twice
  drag: [0.4, 0.13], under: [0.3, 0.06], // resistance of the water, linear and squared; it is less below the surface
  dive: 7, push: 0.75, again: 1.3, air: 2.4, breathe: 1.1, deep: 0.5, // how fast one goes down; the push it gives, not twice within `again` seconds; seconds of breath, how fast it comes back
  first: 12, gap: 8.4, calm: 14, bump: 0.22, stun: 0.55, late: 0.4, // obstacles from the first one on, clear water before the finish; what a knock leaves of the speed
  school: [-0.6, 0.7, 2], fish: 0.32, // where the fish of a school are, and the speed each one gives
  draft: [0.07, 0.2], from: [2.5, 8, 16], aid: 0.16, // whoever is behind swims in the wake of the others: this much faster from 8 metres on, and from 16. One camera has to show them all
  pts: { way: 4800, second: 105, fish: 90, clean: 700 },
};
const wake = (gap) => { const [a, b, c] = RULE.from, [x, y] = RULE.draft; return gap < b ? x * clamp((gap - a) / (b - a), 0, 1) : mix(x, y, clamp((gap - b) / (c - b), 0, 1)); };
// What waits in the water, the same in every lane: a log (go under), a bamboo fish trap (stay up), a school of fish (go under for them)
function course(rand) {
  const rows = [], { first, gap, path, calm } = RULE; let was = 'log'; for (let s = first, i = 0; s < path - calm; s += gap, i++) { let k = i === 0 ? 'log' : i === 1 ? 'fish' : i === 2 ? 'trap' : ['log', 'log', 'trap', 'fish'][(rand() * 4) | 0]; if (k === was && k !== 'log') k = 'log'; rows.push({ i, k, s: s + (i > 2 ? (rand() - 0.5) * 1.6 : 0), got: [] }); was = k; } return rows;
}
export class Game extends Round {
  constructor(o) { super({ ...o, time: Infinity }); this.rows = course(this.rand); this.left = RULE.limit; this.lead = 0; this.hurried = false; this.linger = 3.8; this.p = Array.from({ length: this.seats }, () => ({ s: 0, v: 0, depth: 0, want: false, air: RULE.air, side: 0, at: -9, arm: { L: 9, R: 9 }, strokes: 0, stun: 0, hit: null, dive: -9, choke: false, next: 0, eaten: new Set(), fish: 0, bumps: 0, nets: 0, dives: 0, done: null, wrong: 0 })); }
  get first() { return this.p.filter((p) => p.done !== null).sort((a, b) => a.done - b.done)[0] ?? null; }
  rank(i) { const key = (p) => (p.done !== null ? 1e4 - p.done : p.s); return 1 + this.p.filter((p) => key(p) > key(this.p[i]) + 1e-6).length; }
  // what comes next for player i: the row that is not behind yet, and how many seconds away
  ahead(i) { const p = this.p[i], row = this.rows.find((r) => r.s + (r.k === 'fish' ? 2 : 0.4) > p.s) ?? null; return row && { row, eta: (row.s - p.s) / max(0.8, p.v) }; }
  update(dt, inputs) {
    if (!this.tick(dt)) return; const front = max(...this.p.map((p) => p.s));
    this.p.forEach((p, i) => {
      const inp = inputs[i]; p.arm.L += dt; p.arm.R += dt; p.stun = max(0, p.stun - dt); if (p.done !== null) { p.v = approach(p.v, 0, 1.4, dt); p.s = min(RULE.path + 3.5, p.s + p.v * dt); p.depth = approach(p.depth, 0, 6, dt); return; }
      const want = !!inp.up && inp.live !== false; if (!want) p.choke = false; if (want && !p.want && p.stun <= 0 && !p.choke) { p.dives++; if (this.t - p.dive > RULE.again) p.v += RULE.push; p.dive = this.t; this.emit('dive', { who: i }); } p.want = want;
      const down = want && !p.choke && p.stun <= 0; p.air = clamp(p.air + (down ? -dt : dt * RULE.breathe), 0, RULE.air); if (down && p.air <= 0) { p.choke = true; p.v *= 0.5; this.emit('air', { who: i }); }
      const was = p.depth; p.depth = approach(p.depth, down ? 1 : 0, RULE.dive, dt); if (was > RULE.deep && p.depth <= RULE.deep) this.emit('rise', { who: i });
      for (const e of inp.ev) if (e.k === 'circle') this.stroke(p, i, e.hand, this.t - min(RULE.late, e.age), e.power ?? 0.5);
      const [a, b] = p.depth > RULE.deep ? RULE.under : RULE.drag; p.v = max(0, p.v - (a * p.v + b * p.v * p.v) * dt); const boost = 1 + (this.aid[i] ?? 0) * RULE.aid + wake(front - p.s), from = p.s; p.s += p.v * boost * dt; this.meet(p, i, from);
      if (p.s >= RULE.path) { p.done = this.t; this.emit('home', { who: i, rank: this.rank(i) }); }
    });
    const lead = this.p.map((p) => p.s).reduce((m, s, i, l) => (s > l[m] + 0.6 ? i : m), this.lead); if (lead !== this.lead) { this.lead = lead; if (this.t > 4 && !this.first) this.emit('lead', { who: lead }); }
    const f = this.first; this.left = max(0, min(RULE.limit - this.t, f ? f.done + RULE.wait - this.t : 99)); if (!this.hurried && !f && this.left <= 10) { this.hurried = true; this.emit('hurry'); } if (this.left <= 0 || this.p.every((p) => p.done !== null)) this.finish();
  }
  stroke(p, i, side, at, power) {
    p.arm[side] = this.t - at; if (p.depth > RULE.deep || p.stun > 0 || p.choke) return; const { pull, full, quick, same } = RULE, gap = at - p.at, k = clamp((gap - quick) / (full - quick), 0, 1) * (side === p.side ? same : 1); if (side === p.side) p.wrong++; else p.wrong = 0;
    p.at = at; p.side = side; p.strokes++; p.v += pull * k * (0.92 + 0.16 * power); this.emit('stroke', { who: i, side, pull: k, power });
  }
  meet(p, i, from) {
    for (let r; (r = this.rows[p.next]); p.next++) {
      if (r.k === 'fish') { RULE.school.forEach((o, n) => { const key = r.i * 4 + n; if (!p.eaten.has(key) && p.depth > RULE.deep && abs(r.s + o - p.s) < 0.55) { p.eaten.add(key); p.fish++; p.v += RULE.fish; this.emit('fish', { who: i, row: r.i, n, all: RULE.school.every((_, m) => p.eaten.has(r.i * 4 + m)) }); } }); if (p.s < r.s + 2.7) return; continue; }
      if (p.s < r.s - 0.35) return; const low = p.depth > RULE.deep, bad = r.k === 'log' ? !low : low; if (bad) { p.v *= RULE.bump; p.stun = RULE.stun; p.hit = { k: r.k, t: this.t }; if (r.k === 'log') p.bumps++; else p.nets++; this.emit('bump', { who: i, row: r.i, what: r.k }); } else this.emit('clear', { who: i, row: r.i, what: r.k }); r.got[i] = bad ? -1 : 1;
    }
  }
  hud() { const p = this.p, o = {}; ['a', 'b', 'c'].forEach((k, i) => { if (p[i]) o[k] = `${this.rank(i)}`; }); return { ...o, mid: this.first ? vi`còn ${ceil(this.left)} giây` : vi`${max(0, ceil(RULE.path - max(...p.map((q) => q.s))))} mét`, bar: clamp(max(...p.map((q) => q.s)) / RULE.path, 0, 1) }; }
  cue(i) {
    const p = this.p[i]; if (this.over || p.done !== null) return null; const a = this.ahead(i), row = a?.row, k = row && a.eta < 1.9 ? row.k : '';
    if (p.choke) return { icon: 'low', word: vi`Hạ tay để thở!`, kind: 'stop' }; if (k === 'log' && row.s > p.s - 0.3) return { icon: 'up', word: vi`Giơ hai tay để lặn!`, kind: 'now' }; if (k === 'trap' && row.s > p.s - 0.3 && (p.want || p.dives < 5)) return { icon: 'crawl', word: vi`Có lờ cá, đừng lặn!`, kind: 'stop' }; if (k === 'fish') return { icon: 'up', word: vi`Lặn bắt cá!`, kind: 'now', k: p.air / RULE.air };
    if (p.strokes < 5 || p.wrong > 2) return { icon: 'crawl', word: p.wrong > 2 ? vi`Đổi tay liên tục!` : vi`Quay hai tay sải bơi!`, kind: 'now' }; return null;
  }
  result() {
    const P = RULE.pts, me = this.p[0], order = [...this.p.keys()].sort((a, b) => this.rank(a) - this.rank(b)), [a, b] = order, draw = this.rank(a) === this.rank(b), clean = me.done !== null && !me.bumps && !me.nets, value = round(min(1, me.s / RULE.path) * P.way + (me.done !== null ? (RULE.limit - me.done) * P.second : 0) + me.fish * P.fish + (clean ? P.clean : 0)), time = (p) => (p.done !== null ? vi`${p.done.toFixed(1)} giây` : vi`${Math.floor(p.s)} mét`), all = this.p.map(time).join(' / '), duo = !this.solo;
    return { value: me.strokes ? value : 0, big: time(this.p[a]), sub: vi`Bơi qua hồ, ${RULE.path} mét`, winner: draw ? null : a, stars: duo ? 3 : stars(value, 5200, 9000), rows: [[duo ? vi`Đích đến` : vi`Bạn / máy`, all], [vi`Cá bắt được`, this.p.map((p) => p.fish).join(' / ')], [vi`Va khúc gỗ`, this.p.map((p) => p.bumps).join(' / ')], [vi`Mắc lờ cá`, this.p.map((p) => p.nets).join(' / ')], ...(duo ? [] : [[vi`Điểm`, dots(value)]])], stats: [[time(this.p[a]).split(' ')[0], this.p[a].done !== null ? vi`giây về đích` : vi`mét xa nhất`], [max(...this.p.map((p) => p.fish)), vi`cá bắt được`], ...(duo ? [] : [[dots(value), vi`điểm`]])] };
  }
}
// Swims through the same inputs as a person: an even stroke, and a look ahead for what is coming. skill 0..1
export class Bot {
  constructor({ skill = 0.6, rand = Math.random } = {}) { Object.assign(this, { skill, rand, side: 'L', go: 0.3, row: -1, plan: null, up: false, off: 0 }); }
  input(G, i, dt) {
    const p = G.p[i], slack = 1 - this.skill, r = this.rand, ev = []; if (G.over || p.done !== null) return { ev, energy: 0 };
    const a = G.ahead(i); if (a && a.row.i !== this.row) { this.row = a.row.i; const slip = r() < slack * 0.42; this.plan = a.row.k === 'log' ? !slip : a.row.k === 'fish' ? r() < 0.35 + this.skill * 0.6 : slip && r() < 0.5; this.off = (r() - 0.5) * slack * 1.4; }
    const from = a?.row.k === 'fish' ? 1.1 : 0.9, to = a?.row.k === 'fish' ? 2.3 : 0.55, x = a ? a.row.s - p.s : 99; this.up = !!(this.plan && a && x < from * max(1, p.v * 0.5) + this.off && x > -to && p.air > 0.25 && !p.choke);
    if (!this.up && G.t >= this.go) { this.side = r() < slack * 0.06 ? this.side : this.side === 'L' ? 'R' : 'L'; ev.push({ k: 'circle', hand: this.side, age: 0, power: 0.3 + r() * 0.5 }); this.go = G.t + mix(0.37, 0.72, slack) * (1 + (r() - 0.5) * 0.25); }
    return { ev, up: this.up, energy: 2.5, hy: this.up ? 0.9 : 0 };
  }
}
// ← and → in turn are the arms, ↓ or ↑ held down dives
export function keys(K) { return { ev: ['l', 'r'].filter((k) => K.hits.includes(k)).map((k) => ({ k: 'circle', hand: k.toUpperCase(), age: 0, power: 0.6 })), up: !!(K.d || K.u) }; }
