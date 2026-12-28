// Giã bánh dày: two pestles, one mortar. Take turns; pound together and the pestles clash.
import { vi } from '../lang.js';
import { Round, clamp, dots, secs, stars } from './base.js';
export const RULE = { clash: 0.17, tight: 0.25, loose: 1.25, first: 1.6, hits: 10, warn: 1.15, reach: 0.95, stun: 0.7, hot: 12, learn: 14, idle: 1.6, swing: 0.4 }; // the turn is called out for the first `learn` seconds, later only after `idle` seconds without a blow; `swing`: how far (in shoulder widths) hands must fall to look like a blow

export class Game extends Round {
  constructor(o) { super({ ...o, time: 45 }); Object.assign(this, { last: null, combo: 0, best: 0, hits: 0, dough: 0, cakes: 0, score: 0, clashes: 0, ouch: 0, turned: 0, stun: [0, 0], by: [0, 0], free: 0, vain: [0, 0], arms: [0, 1].map(() => ({ up: false, y: 0 })) }); this.hand = { state: 'away', t: 8.5 + this.rand() * 1.5, hit: false }; }
  get hot() { return this.combo >= RULE.hot; }
  // whose pestle should fall next; null when either may start
  get turn() { return this.last ? 1 - this.last.who : null; }
  update(dt, inputs) {
    if (!this.tick(dt)) return; this.stun = this.stun.map((s) => Math.max(0, s - dt)); this.helper(dt);
    inputs.forEach((q, i) => this.watch(q, i)); if (this.last && inputs.some((q) => !q.live)) this.last.at = Math.max(this.last.at, this.t - 0.3); // out of the picture: the rhythm waits, as it does for the hand
    const chops = inputs.flatMap((inp, who) => inp.ev.filter((e) => e.k === 'chop').map((e) => ({ who, at: this.t - e.age, power: e.power ?? 0.5 }))).sort((a, b) => a.at - b.at); for (const c of chops) this.chop(c);
  }
  watch({ hy, ev }, i) { // counts blows that did not count, lifted too low or with one hand: on the screen the pestle goes up and down, so somebody has to say why nothing happens
    const a = this.arms[i]; if (ev.some((e) => e.k === 'chop')) this.vain[i] = 0; if (hy === null) return; const turned = a.up ? hy < a.y - RULE.swing : hy > a.y + RULE.swing;
    if (turned) { a.up = !a.up; if (!a.up) this.vain[i]++; } a.y = turned ? hy : a.up ? Math.max(a.y, hy) : Math.min(a.y, hy);
  }
  helper(dt) { // the snowman turns the dough: a warning, a hand in the mortar, then away
    const h = this.hand; h.t -= dt; if (h.t > 0) return; if (h.state === 'away') { if (this.left < 4) return (h.t = 9); Object.assign(h, { state: 'warn', t: RULE.warn, hit: false }); this.emit('warn'); }
    else if (h.state === 'warn') { Object.assign(h, { state: 'in', t: RULE.reach }); this.emit('in'); } else { const ok = !h.hit; Object.assign(h, { state: 'away', t: 7.5 + this.rand() * 3 }); if (ok) { this.turned++; this.score += 150; this.emit('turn', { pts: 150 }); } if (this.last) this.last.at = this.t - 0.3; } // the rhythm waits for the hand: nobody loses a streak by stopping
  }
  chop({ who, at, power }) {
    if (this.stun[who] > 0) return; const L = this.last, gap = L ? at - L.at : Infinity;
    if (this.hand.state === 'in' && at - (this.t - RULE.reach + this.hand.t) > 0.12) { if (this.hand.hit) return; this.hand.hit = true; this.ouch++; this.combo = 0; this.dough = Math.max(0, this.dough - 2); this.stun[who] = RULE.stun; return this.emit('ouch', { who }); } // a chop already on its way when the hand came in is forgiven
    if (L && L.who === who) return this.emit('wait', { who, power }); // your partner's turn: the dough only sighs
    if (L && Math.abs(gap) < RULE.clash) { this.combo = 0; this.clashes++; this.stun = [RULE.stun, RULE.stun]; this.last = null; this.free = this.t; return this.emit('clash', { who }); }
    const loose = this.t < 12 ? RULE.first : RULE.loose, kept = gap < loose; this.combo = kept || !L ? this.combo + 1 : 1; this.best = Math.max(this.best, this.combo); this.last = { who, at }; this.hits++; this.by[who]++; this.dough++;
    const good = kept && gap >= RULE.tight, pts = Math.round((60 + Math.min(this.combo, 20) * 4) * (good ? 1 : 0.6)); this.score += pts; this.emit('hit', { who, power, good, combo: this.combo, pts });
    if (this.combo === RULE.hot) this.emit('hot'); if (this.dough >= RULE.hits) { this.dough = 0; this.cakes++; this.score += 300; this.emit('cake', { n: this.cakes, pts: 300 }); }
  }
  hud() { return { mid: vi`${this.cakes} bánh`, note: this.over ? vi`Hết giờ!` : vi`${secs(this.left)} giây${this.combo > 2 ? vi` · ${this.combo} nhịp` : ''}`, bar: this.dough / RULE.hits }; }
  cue(i) {
    if (this.hand.state !== 'away') return { icon: 'still', word: vi`Dừng tay!`, kind: 'stop' }; const open = !this.last, idle = this.t - (open ? this.free : this.last.at); if (this.stun[i] > 0 || idle < 0.3) return null;
    if (open && i) return idle < 3 ? { icon: 'still', word: vi`Chờ tới lượt!`, kind: '' } : null; // either may start, but two people who both start clash: one is told to go, the other to wait
    if (!open && (this.turn !== i || (this.t > RULE.learn && idle < RULE.idle))) return null;
    return this.vain[i] > 1 ? { icon: 'up', word: vi`Giơ cao hai tay!`, kind: '' } : { icon: 'chop', word: vi`Giã!`, kind: 'now' };
  }
  result() { const s = Math.round(this.score); return { value: s, big: vi`${this.cakes} bánh`, sub: vi`Giã bánh dày, hội làng Sa Pa`, winner: null, stars: stars(s, 4500, this.solo ? 9500 : 7500), rows: [[vi`Điểm`, dots(s)], [vi`Nhát chày đúng lượt`, this.hits], [vi`Nhịp liền dài nhất`, this.best], [vi`Chày đụng nhau`, this.clashes], [vi`Giã trúng tay`, this.ouch]], stats: [[this.cakes, vi`chiếc bánh`], [this.best, vi`nhịp liền`], [dots(s), vi`điểm`]] }; } // three stars alone need more: the computer never misses its turn, two people wait for each other
}

// Plays through the same inputs as a person. skill 0..1
export class Bot {
  constructor({ skill = 0.6, rand = Math.random } = {}) { Object.assign(this, { skill, rand, hy: 0.6, wait: null, down: 0, seen: null }); }
  input(G, i, dt) {
    const ev = [], my = G.turn === i || G.turn === null; this.down = Math.max(0, this.down - dt); if (G.last !== this.seen) { this.seen = G.last; this.wait = null; }
    if (G.hand.state !== 'away') { this.wait = null; } else if (my && G.stun[i] <= 0) { this.wait ??= G.last ? 0.42 + this.rand() * 0.16 + (this.rand() > this.skill ? this.rand() * 0.45 : 0) : 1.2 + i * 0.7; this.wait -= dt; if (this.wait <= 0) { this.wait = null; this.down = 0.3; ev.push({ k: 'chop', age: 0, power: 0.4 + this.rand() * 0.4 }); } }
    this.hy += ((this.down > 0.12 ? -0.9 : my ? 0.75 : 0.35) - this.hy) * (1 - Math.exp(-(this.down > 0.12 ? 30 : 9) * dt)); return { hy: this.hy, ev };
  }
}
export function keys(K, dt, mem) { const ev = []; mem.down = Math.max(0, (mem.down ?? 0) - dt); if (K.hits.includes('d')) { ev.push({ k: 'chop', age: 0, power: 0.6 }); mem.down = 0.26; } mem.hy = (mem.hy ?? 0.6) + ((mem.down > 0.1 ? -0.9 : 0.6) - (mem.hy ?? 0.6)) * (1 - Math.exp(-26 * dt)); return { hy: mem.hy, ev }; }
