// Câu cá khủng: one holds the rod against the pull, the other turns the reel and stops dead when the line glows red. After every catch the two jobs swap.
import { vi } from '../lang.js';
import { Round, approach, clamp, dots, mix, secs, stars } from './base.js';
const { abs, min, max, round, sign, cos, sin } = Math;
export const RULE = {
  tilt: 0.13, side: 0.32, keep: 0.65, half: 0.5, weak: 0.4, // shoulders tipped this far, or hands held this far to one side, hold the rod. Once held, `keep` of that is enough; from `half` of it on the fish already comes, at speed `weak`
  crank: 0.9, calm: 0.55, full: 1.9, slow: 0.45, head: 0.2, apart: 0.6, // energy of a turning hand, of a still one, and of one that turns as fast as the reel can use; how fast the slowest turning winds; a hand this far above the shoulders scratches a head and turns no reel; and if the other hand is this much lower, it is the raised arm that tips the shoulders, not a lean
  few: 0.5, give: 0.45, // whoever tries too small for this long hears about it, and from then on the lines slowly come to meet them, by this share at most
  tire: 7, alone: 0.4, vain: 2.5, // after so many seconds of pulling a fish is tired: then it comes in this fast even if only one of the two does the job right, or both do it wrong; how long one may work in vain before a word tells them to call the other
  turn: 0.8, wrong: 0.55, away: 0.12, // after the fish changes sides nobody is blamed for the old lean this long; leaning WITH the fish while winding tightens the line this fast; how fast a wild fish takes line back from a reel that will not stop
  grace: [1.5, 1.2, 0.85], settle: 0.9, tight: 1.8, ease: 0.6, red: 0.8, limit: 1.2, // how long the reel may go on turning once the line glows (a player's first time, the second, every other time); how long it must stand still until the fish calms down; how fast a line tightens and loosens; from which tension on it is about to snap, and how long it holds then
  cast: 0.8, lift: 1.5, toss: 0.4, reveal: 1, swap: 1.2, snap: 1.8, back: 1, // seconds: before the first bite; until a catch comes out by itself (a hand this high throws it out sooner: `toss`); to look at it; to change places; lying on the ice; without judging anybody after somebody was out of the picture
  boss: 8, wake: 1, last: 1.4, haul: 5, heavy: 200, // the biggest one bites this long before the end, shakes the ice, and shows itself this long before the end; seconds of good work it takes; its weight
  point: 20, // points for a kilo
};
// How each fish fights: seconds of good work, where on the way in it goes wild (1 = far out, 0 = at the hole), seconds between two changes of side, and whether it feints. The last line is for all the later ones
export const FISH = [{ work: 3, wild: [], turn: 0 }, { work: 3.2, wild: [], turn: 2 }, { work: 2.9, wild: [0.5], turn: 2.2 }, { work: 2.7, wild: [0.7, 0.32], turn: 2 }, { work: 2.7, wild: [0.74, 0.36], turn: 1.8, feint: true }];
export const CATCH = { tre: [vi`Cá trê`, 50], ung: [vi`Chiếc ủng`, 44], tuyet: [vi`Người tuyết`, 52], rai: [vi`Rái cá`, 48], chep: [vi`Vua cá chép`, 52], trau: [vi`Nghé con`, 58], tat: [vi`Dây tất`, 42], vang: [vi`Mỏ neo`, 55], rong: [vi`Rồng con`, 56], hat: [vi`Cá biết hát`, 46], xe: [vi`Xe đạp`, 47], muc: [vi`Bạch tuộc`, 51] }; // what it is called and about how many kilos it has. The goldfish weighs 3 gam; the anchor in its mouth is what counts
export const BOSS = [[vi`Không có gì`, 0], [vi`Vịt cao su`, 0.04], [vi`Hàm răng giả`, 0.35], [vi`Thủy quái`, 0.75]]; // what the last pull brings up, from how much good work on

export class Game extends Round {
  constructor(o) {
    super({ ...o, time: 55 }); this.linger = 4.4; const bag = Object.keys(CATCH).map((k) => [this.rand(), k]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), g = bag.indexOf('vang'); if (g < 3) [bag[g], bag[g + 3]] = [bag[g + 3], bag[g]]; // the smallest fish comes only after a hard fight
    Object.assign(this, { bag, rod: this.solo || this.rand() < 0.5 ? 0 : 1, phase: 'cast', at: 0, n: 0, tries: 0, kg: 0, caught: [], snaps: 0, swapped: true, spare: 6, safe: 0, last: null, len: 1, tension: 0, hot: 0, dir: 0, fresh: 9, next: 0, feint: 0, wild: null, marks: [], thrown: [false, false], sum: [0, 0, 0], long: 0, vain: 0, pull: 0, sides: [0, 0] });
    this.me = [0, 1].map(() => ({ rest: 0.3, low: 0.3, high: -1, e: 0, lean: 0, held: 0, on: false, odd: false, few: 0, give: 0, reds: 0 }));
  }
  get reel() { return 1 - this.rod; }
  get kind() { return this.bag[this.n % this.bag.length]; }
  get fish() { return FISH[min(this.n, FISH.length - 1)]; }
  get boss() { return this.phase === 'boss'; }
  get pulling() { return this.phase === 'fight' || (this.boss && this.at > RULE.wake); } // something is on the hook and both have work to do

  // Turns one player's body into both jobs; only the one in hand counts. The scene calls this in the countdown too, so rod and reel follow the players before the start
  feel(i, q, dt) {
    const m = this.me[i], l = q.hand.L.y, r = q.hand.R.y; m.high = approach(m.high, max(l, r), 5, dt); m.odd = m.high >= RULE.head && abs(l - r) > RULE.apart; const s = q.sway / RULE.tilt, h = q.hx / RULE.side, e = q.live ? min(4, q.energy) : 0; m.lean = q.live && !m.odd ? (abs(s) > abs(h) ? s : h) / (1 - m.give) : 0; // tipping to the right leaves the hands a little to the left: the larger one speaks
    m.held = abs(m.lean) >= 1 ? sign(m.lean) : m.lean * m.held >= RULE.keep ? m.held : 0;
    m.low = min(e, m.low + 0.8 * dt); if (i === this.rod || !this.pulling) m.rest = min(0.7, approach(m.rest, m.low, this.phase === 'cast' ? 3 : 0.8, dt)); // a bad camera trembles, and then nobody ever seems to be still: the lines rise with the trembling of whoever is not winding, but only so far, for some already wind in the countdown
    m.e = approach(m.e, e, 9, dt); const [on, off] = this.lines(m); m.on = m.high < RULE.head && (e > on || (m.on && e > off));
    const rod = i === this.rod, k = rod ? -m.lean * this.dir : m.e, small = this.pulling && !this.wild && (rod ? k > RULE.half * 0.6 && k < 1 && !m.held : !m.on && m.high < RULE.head && k > m.rest + 0.2); m.few = small ? m.few + dt : 0; if (m.few > RULE.few) m.give = min(RULE.give, m.give + 0.12 * dt);
  }
  lines(m) { const top = clamp(m.rest + 0.5, RULE.crank, 1.2), on = max(top - 0.8 * m.give, min(top, m.rest + 0.35)); return [on, min(on - 0.08, clamp(m.rest + 0.3, RULE.calm, 0.9))]; }
  // 0..1: how fast line comes in when the rod is held well
  get power() { const m = this.me[this.reel]; return m.on ? clamp(mix(RULE.slow, 1, (m.e - RULE.crank) / (RULE.full - RULE.crank)), RULE.slow, 1) : 0; }
  // 1: held against the pull. Between 0 and 1: a small lean. 0: nobody holds. -1: leaning with the fish
  get grip() { const m = this.me[this.rod], w = -this.dir; return m.held === w ? 1 : m.lean * w > RULE.half ? RULE.weak : m.held === this.dir && this.fresh > RULE.turn ? -1 : 0; }

  get tired() { return this.long > RULE.tire; }
  // 0..1: does anybody work at all, even the wrong way? Alone only the player is asked
  get effort() { const w = this.me[this.reel], rod = +!!this.me[this.rod].held, reel = +(w.on || w.few > RULE.few); return this.solo ? (this.rod ? reel : rod) : max(rod, reel); }

  update(dt, inputs) {
    const gone = inputs.some((q) => !q.live); if (gone && this.spare > 0 && this.t && abs(this.left - 10) > 0.1) { this.spare -= dt; this.left += dt; } // the clock waits a little for somebody who left the picture
    if (!this.tick(dt)) return; inputs.forEach((q, i) => this.feel(i, q, dt)); this.safe = gone ? RULE.back : max(0, this.safe - dt); if (gone) return; this.at += dt;
    if (this.left <= RULE.boss && !this.boss && this.phase !== 'end') { if (this.phase === 'lift') this.land(); if (this.phase !== 'show' || this.swapped || this.at >= RULE.reveal) return this.monster(); }
    this[{ cast: 'wait', fight: 'fight', lift: 'fling', show: 'show', snap: 'wait', boss: 'last8', end: 'wait' }[this.phase]](dt, inputs);
  }
  go(phase) { this.phase = phase; this.at = 0; }
  wait() { if (this.phase !== 'end' && this.at >= RULE[this.phase]) this.hook(); }

  // a new try. What was done before the line snapped still counts for the weight
  hook() {
    this.go('fight'); const f = this.fish, easy = min(this.tries, f.wild.length); Object.assign(this, { len: 1, tension: 0, hot: 0, wild: null, marks: f.wild.slice(easy), feint: 0, vain: 0 }); if (!this.tries) { this.sum = [0, 0, 0]; this.long = 0; } this.side(this.rand() < 0.5 ? -1 : 1); this.next = f.turn * (0.85 + this.rand() * 0.3); this.emit('bite', { n: this.n, dir: this.dir });
  }
  side(dir) { this.dir = dir; this.fresh = 0; }
  // where the fish pulls: never two surprises at once, so it changes sides only while it is calm
  steer(dt, turn, feint) {
    this.fresh += dt; const was = this.feint; this.feint = max(0, was - dt); if (this.wild || !turn) return; if ((this.next -= dt) > 0) { if (feint && !was && this.fresh > 0.9 && this.next < 0.9 && this.next + dt >= 0.9 && this.rand() < 0.6) { this.feint = 0.4; this.emit('feint', { dir: -this.dir }); } return; }
    if (this.marks.length && !this.boss && this.len - this.marks[0] < 0.08) { this.next = 0.3; return; } this.side(-this.dir); this.next = turn * (0.8 + this.rand() * 0.4); this.emit('turn', { dir: this.dir });
  }
  // the fish goes wild, and stays so until the reel has stood still for a moment
  rage() { const m = this.me[this.reel]; this.wild = { t: 0, calm: 0, grace: RULE.grace[min(m.reds, RULE.grace.length - 1)] + (this.tries ? 0.4 : 0) }; m.reds++; this.next = max(this.next, 0.7); this.emit('wild', { n: m.reds }); }
  // Both jobs for one step. Returns how well each is done, 0..1, and tightens or loosens the line
  strain(dt) {
    const on = this.me[this.reel].on, g = this.grip, w = this.wild, safe = this.safe > 0; let up = -RULE.ease, wind;
    if (w) { w.t += safe ? 0 : dt; w.calm += on ? 0 : dt; const late = on && w.t > w.grace; wind = late ? 0 : 1; if (late && !safe) up = RULE.tight; if (w.calm >= RULE.settle) { this.wild = null; this.emit('tame', { quick: w.t < RULE.settle + 0.75 }); } }
    else { wind = this.power; if (on && g < 0 && !safe) up = RULE.wrong; }
    const was = this.tension; this.tension = clamp(was + up * dt, 0, (this.n && (w || !this.tired)) || this.boss ? 1 : 0.7); // the first fish cannot snap the line, nor can a tired one that is calm
    if (this.tension >= RULE.red && was < RULE.red) this.emit('tight'); this.hot = safe ? 0 : this.tension >= RULE.red ? this.hot + dt : max(0, this.hot - 2 * dt); const hold = max(0, g); if (hold === 1 && this.fresh > RULE.turn) this.sides[+(this.dir > 0)] = 1; return [hold, wind];
  }
  fight(dt) {
    const f = this.fish; this.steer(dt, f.turn, f.feint); const wild = !!this.wild, [hold, wind] = this.strain(dt); if (!this.safe) { this.sum[0] += dt; this.sum[1] += hold * dt; this.sum[2] += wind * dt; }
    if (!wild) { const was = this.tired; this.long += dt; if (this.tired && !was && this.len > 0.3) this.emit('tired', { dir: this.dir }); } this.vain = !wild && hold > 0 !== wind > 0 ? this.vain + dt : 0;
    if (wild) this.len = min(1, this.len + (wind ? 0 : RULE.away * dt)); else { this.len = max(0, this.len - (max(hold * wind, this.tired ? RULE.alone * this.effort : 0) * dt) / f.work); if (this.marks.length && this.len <= this.marks[0] && this.fresh > 0.8 && !this.feint) { this.marks.shift(); this.rage(); } }
    if (this.hot > RULE.limit) { this.snaps++; this.tries++; this.go('snap'); this.wild = null; this.tension = 0; return this.emit('snap', { n: this.snaps }); }
    if (this.len <= 0 && !this.wild) { this.go('lift'); this.thrown = [false, false]; this.emit('lift'); }
  }
  // both throw their hands up, or one hand, and the thing flies out; waiting works too
  fling(dt, inputs) { inputs.forEach((q, i) => { if (this.thrown[i] || !(q.up || this.me[i].high > RULE.toss || q.ev.some((e) => e.k === 'raise'))) return; this.thrown[i] = true; this.emit('throw', { who: i }); }); const n = this.thrown[0] + this.thrown[1]; if (this.at >= [RULE.lift, 0.9, 0.35][n]) this.land(); }
  // 0..1: how well this fish was fought. Alone only the player's own job counts
  get care() { const [t, a, b] = this.sum; return t ? clamp((this.solo ? (this.rod ? b : a) : (a + b) / 2) / t, 0, 1) : 0; }
  land() { const kind = this.kind, [name, about] = CATCH[kind], kg = round(about * (0.1 + 1.35 * this.care ** 1.5)); this.kg += kg; this.caught.push({ kind, name, kg }); this.go('show'); this.swapped = false; this.tension = 0; this.emit('catch', { kind, name, kg, both: this.thrown[0] && this.thrown[1], i: this.caught.length - 1 }); }
  show() { if (!this.swapped && this.at >= RULE.reveal) this.swap(); if (this.at >= RULE.reveal + RULE.swap) { this.n++; this.tries = 0; this.hook(); } }
  swap() { this.swapped = true; this.rod = 1 - this.rod; this.me.forEach((m) => { m.on = false; m.held = 0; }); this.emit('swap', { rod: this.rod }); }

  // the biggest one of all bites, whatever is going on: a fish still on the hook is swallowed with it
  monster() {
    const eaten = this.phase === 'fight' && this.len < 0.9 ? this.kind : null; this.pull = eaten ? (1 - this.len) * 0.15 : 0; if (!this.swapped) this.swap(); this.go('boss'); this.work = max(2, this.left - RULE.wake - RULE.last) * (RULE.haul / (RULE.boss - RULE.wake - RULE.last));
    Object.assign(this, { tension: 0, hot: 0, wild: null, marks: [0], feint: 0, next: 1.9 }); this.side(this.rand() < 0.5 ? -1 : 1); this.emit('boss', { eaten });
  }
  last8(dt) {
    if (this.left <= RULE.last) return this.unmask(); if (!this.pulling) return (this.fresh = 0); this.steer(dt, 1.9); const reeling = this.me[this.reel].on, [hold, wind] = this.strain(dt); if (this.marks.length && this.at > RULE.wake + 2.1 && this.fresh > 0.8) { this.marks = []; this.rage(); this.wild.earned = reeling; } // standing still is only an art for somebody who was winding
    const reel = this.wild && !this.wild.earned ? 0 : wind; this.pull = clamp(this.pull + ((this.solo ? (this.rod ? reel : hold) : (hold + reel) / 2) * dt) / this.work - (this.wild && !wind ? RULE.away * dt : 0), 0, 1); // who does not stop loses line here too
  }
  unmask() { const tier = BOSS.findLastIndex(([, from]) => this.pull >= from), kg = tier ? round(RULE.heavy * this.pull ** 1.4) : 0; this.kg += kg; this.last = { tier, name: BOSS[tier][0], kg }; this.wild = null; this.tension = 0; this.go('end'); this.emit('reveal', this.last); }
  finish() { if (!this.last && !this.over) this.unmask(); super.finish(); }

  hud() { const s = secs(this.left), sec = vi`${s} giây`; return { mid: `${dots(this.kg)} kg`, note: this.over ? vi`Hết giờ!` : this.boss ? vi`Con khủng, ${sec}` : this.wild ? `${this.solo && !this.rod ? vi`Dây đỏ, ghìm chắc cần!` : vi`Dây đỏ, dừng quay!`} ${sec}` : sec, bar: this.boss || this.phase === 'end' ? this.pull : this.phase === 'fight' ? 1 - this.len : this.phase === 'lift' || this.phase === 'show' ? 1 : 0 }; }
  cue(i) {
    if (this.over || (this.solo && i)) return null; const rod = i === this.rod, m = this.me[i], job = rod ? { icon: 'hold', word: vi`Cầm cần!`, kind: '' } : { icon: 'shake', word: vi`Quay dây!`, kind: '' };
    if (this.phase === 'cast' || (this.boss && !this.pulling)) return job; if (this.phase === 'show') return this.swapped ? { ...job, k: clamp((this.at - RULE.reveal) / RULE.swap, 0, 1) } : null;
    if (this.phase === 'lift') return this.thrown[i] ? null : { icon: 'up', word: vi`Giơ hai tay!`, kind: 'now' }; if (!this.pulling) return null;
    const mate = (word) => (this.vain > RULE.vain && !this.solo ? { icon: 'still', word, kind: '' } : null); // it is the other one who does nothing: say so, or this one works on and wonders why
    if (rod) { // which way to lean, until it is done; whoever has held both sides already is told only when nothing happens
      const to = -this.dir, known = this.sides[0] && this.sides[1]; if (m.held === to) return mate(vi`Nhắc bạn quay dây!`); if (known && this.fresh < 1.1) return null; if (m.odd) return { icon: 'low', word: vi`Hạ tay xuống!`, kind: '' }; return { icon: 'hold', word: m.few > RULE.few ? vi`Ngả thêm nữa!` : to < 0 ? vi`← Ngả trái!` : vi`Ngả phải! →`, kind: 'now' };
    }
    if (this.wild) return m.on || m.reds < 4 ? { icon: 'still', word: vi`Dừng tay!`, kind: 'stop' } : null;
    return m.on ? mate(vi`Nhắc bạn ngả cần!`) : m.high >= RULE.head && m.e > RULE.calm ? { icon: 'low', word: vi`Hạ tay xuống quay!`, kind: '' } : { icon: 'shake', word: m.few > RULE.few ? vi`Quay nhanh hơn!` : vi`Quay tay!`, kind: 'now' };
  }
  result() {
    const n = this.caught.length + (this.last?.tier ? 1 : 0), s = min(20000, this.kg * RULE.point), best = [...this.caught, ...(this.last ? [this.last] : [])].reduce((a, b) => (b.kg > a.kg ? b : a), { name: vi`Chưa có`, kg: 0 });
    return { value: s, big: `${dots(this.kg)} kg`, sub: vi`Câu cá hồ băng, Sa Pa`, winner: null, stars: stars(s, 4000, 8500), rows: [[vi`Điểm (${RULE.point} điểm một kg)`, dots(s)], [vi`Kéo lên được`, vi`${n} món`], [vi`Nặng nhất`, best.kg ? `${best.name} ${best.kg} kg` : best.name], [vi`Con khủng cuối cùng`, this.last?.tier ? `${this.last.name} ${this.last.kg} kg` : vi`nó chạy mất`], [vi`Đứt dây`, this.snaps]], stats: [[n, vi`món kéo lên`], [dots(this.kg), vi`kg cả mẻ`], [dots(s), vi`điểm`]] };
  }
}

// Does either job through the same inputs as a person: sees the fish late, leans the other way, winds, forgets to stop now and then. As the friend of somebody who plays alone it makes no mistake that costs the line. skill 0..1
export class Bot {
  constructor({ skill = 0.6, rand = Math.random } = {}) { Object.assign(this, { skill, rand, seen: [], clock: 0, lean: 0, e: 0.2, turn: 0, up: 0, slip: 0, lazy: 0, last: null, red: null, pause: 0 }); }
  input(G, i, dt) {
    const k = this.skill, R = this.rand, friend = G.solo && i === 1, slack = friend ? min(0.4, 1 - k) : 1 - k; this.clock += dt; this.seen.push({ t: this.clock, dir: G.pulling ? (G.feint ? -G.dir : G.dir) : 0, wild: G.wild, lift: G.phase === 'lift' }); while (this.seen[1]?.t <= this.clock - (0.22 + slack * 0.28)) this.seen.shift(); const s = this.seen[0], rod = G.rod === i, ev = [];
    if (s.dir !== this.last) { this.last = s.dir; this.slip = R() < slack * 0.45 ? 0.3 + R() * 1.1 * slack : 0; } if (s.wild !== this.red) { this.red = s.wild; this.pause = s.wild && !friend && R() < slack * 0.7 ? 0.3 + R() * 2.6 * slack : 0; }
    this.slip = max(0, this.slip - dt); this.pause = max(0, this.pause - dt); if ((this.lazy -= dt) < -2.5) this.lazy = R() < slack * 0.6 ? 0.5 + R() * 0.8 : -R() * 2;
    const to = rod && s.dir ? -s.dir * (this.slip ? -0.12 : mix(0.17, 0.27, k)) : 0, wind = !rod && G.pulling && !(s.wild && !this.pause) && this.lazy <= 0; this.lean = approach(this.lean, to, 11, dt); this.e = approach(this.e, wind ? mix(1.15, 2.05, k) : rod ? 0.35 : 0.15, wind ? 9 : 14, dt); this.turn += this.e * dt * 5;
    const up = s.lift && G.phase === 'lift', was = this.up; this.up = approach(this.up, up ? 1 : 0, up ? 14 : 8, dt); if (up && was < 0.8 && this.up >= 0.8) ev.push({ k: 'raise', t: G.t, age: 0 });
    return { ...body(rod, this.lean, this.turn, this.up), energy: this.e, ev };
  }
}
// hands of somebody with a rod, or with one hand on a crank, and thrown up when the catch comes out
function body(rod, lean, turn, up) { const c = rod ? 0 : cos(turn) * 0.28, s = rod ? 0 : sin(turn) * 0.28, y = (v) => mix(v, 0.9, up), L = { x: (rod ? -0.2 : -0.42) + lean, y: y(-0.5) }, R = { x: 0.3 + c + lean, y: y(-0.45 + s) }; return { sway: lean, hx: rod ? lean : 0, hy: (L.y + R.y) / 2, hand: { L, R }, up: up > 0.8 }; }

// ← → hold the rod to that side; ↑ ↓ in turn wind the reel, and it stops as soon as they rest. ↑ also throws the hands up
export function keys(K, dt, mem, G) {
  mem.since = (mem.since ?? 9) + dt; for (const k of K.hits) if (k === 'u' || k === 'd') { mem.e = min(3.2, (mem.e ?? 0) + (mem.k === k ? 0.5 : 0.95)); mem.k = k; mem.since = 0; }
  mem.e = approach(mem.e ?? 0, 0, mem.since > 0.3 ? 14 : 2.6, dt); mem.lean = approach(mem.lean ?? 0, (K.r - K.l) * 0.26, 12, dt); mem.turn = (mem.turn ?? 0) + mem.e * dt * 5; const lift = G?.phase === 'lift'; mem.up = approach(mem.up ?? 0, lift && K.u ? 1 : 0, 14, dt); // in the countdown there may be no round yet
  return { ...body(!mem.e || mem.e < 0.3, mem.lean, mem.turn, mem.up), energy: mem.e, ev: lift && K.hits.includes('u') ? [{ k: 'raise', age: 0 }] : [] };
}
