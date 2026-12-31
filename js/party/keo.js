// Kéo co: best of three bouts on one rope. Pull with the drum; throw both hands up just as the other one pulls, and he sits down.
import { vi } from '../lang.js';
import { Round, clamp, approach, dots, mix, secs, stars } from './base.js';
// The rope's red flag stands at x metres, minus is towards player 1, who pulls to the left. A bout is won 2.4 m out, or by whoever is ahead when its 12 s are over.
export const RULE = {
  time: 12, rest: 2, range: 2.4, tie: 0.04, need: 2, // a bout, the pause after it, and how many must be won; closer to the middle than `tie` nobody wins it
  beat: [1.15, 1.1, 1.05], faster: 0.15, first: 1, // seconds between two drum beats at the start of each bout, how much shorter they are at its end, and when the first one falls
  on: 0.2, off: 0.6, lead: 0.15, // this close to a beat is on it, everything else is worth 60%. The camera calls a pull (or a let-go) about `lead` seconds after the hands set off
  force: 0.4, flow: 0.015, lock: 0.55, tired: 0.25, breath: 0.8, // metres for a full pull, 1.5% more for every one on the beat before it, up to ten. One pull per `lock` at most, and that soon it has only a quarter of the strength: all of it is back after 0.8 of a beat, so that pulling faster than the drum brings nothing
  wrong: 0.5, soft: 0.7, // pulling towards the pool; a key pressed without gathering the rope first
  open: 0.45, late: 0.3, same: 0.085, miss: 0.6, gain: 0.35, gift: 0.5, down: 1.4, cool: 4, wary: 2, again: 1.2, // let go: how far from the rival's pull it may be, how late a camera may report one (`lead` and its own delay), two of them this close are a tie, what it costs without a pull, what it wins on top (half of that the first time somebody falls for it), how long he sits, and until the next try (`wary`: at the start of a bout, when people still have their hands up from cheering; `again`: at least this long after a try that came too soon, so that waving all the time never finds the moment by luck)
  help: [1.2, 1.8], aid: 0.25, // this far behind, a snowman comes to help, then another; each adds this much force. Whoever has lost a bout more than the other one has both from the start: without them a small child took no bout from a parent in three rounds of four (not the computer: it already follows the player's level)
  strong: 0.4, // whoever is given strength (all of it at aid 1): a pull on the beat and the right way gets this much more. Nothing for the others, or arms that go everywhere would win, and nothing extra for the first pull after a missed beat: with that, pulling on every second beat won more often than pulling on all of them
  final: 3, heat: 1.5, // the last seconds count more
};
export const SIDE = [-1, 1]; // where each player pulls to

export class Game extends Round {
  constructor(o) {
    super({ ...o, time: Infinity }); this.linger = 2.6; this.n = -1;
    this.p = SIDE.map(() => ({ won: 0, pts: 0, pulls: 0, on: 0, run: 0, best: 0, tricks: 0, falls: 0, wrong: 0, out: 0 })); this.next();
  }
  next() { // everybody back to their places
    this.n++; this.phase = 'pull'; this.bt = 0; this.x = this.goal = 0; this.hot = false; this.k = 0; this.beats = []; for (let t = RULE.first; t < RULE.time - 0.2; t += RULE.beat[this.n] - RULE.faster * (t / RULE.time)) this.beats.push(t);
    for (const c of this.p) Object.assign(c, { last: -9, pulled: -9, back: -9, force: 0, open: null, cool: RULE.wary, down: 0, slack: 0, aid: 0, lean: 0, set: false }); this.emit('bout', { n: this.n });
    this.p.forEach((c, i) => { if (c.won < this.p[1 - i].won && !(this.solo && i)) { c.aid = RULE.help.length; this.emit('help', { who: i, n: c.aid, start: true }); } });
  }
  get until() { return (this.beats[this.k] ?? Infinity) - this.bt; } // seconds to the next beat
  near(at) { return this.beats.reduce((a, b) => (Math.abs(b - at) < Math.abs(a - at) ? b : a)); }
  // 0..1: how well a let-go by player i would work now. The rope shows it: it starts to hum just before the beat, once the other one is back in the rhythm with the rope gathered at the chest, so that who reacts to it is in time, and it is dark again soon after his pull, when a reaction would come too late
  ripe(i) {
    const c = this.p[i], o = this.p[1 - i]; if (this.phase !== 'pull' || c.cool > 0 || c.down > 0 || o.down > 0 || o.open !== null) return 0;
    const since = this.bt - o.pulled; if (since < RULE.open) return Math.max(0, 1 - since / (RULE.open / 2)); return o.set && o.lean < 0.5 && since < 2.6 ? clamp((0.5 - this.until) / 0.2, 0, 1) : 0;
  }
  update(dt, inputs) {
    if (!this.tick(dt)) return; if (this.phase === 'rest') { if ((this.wait -= dt) <= 0) { if (this.n === 2 || this.p.some((c) => c.won >= RULE.need)) this.finish(); else this.next(); } return; }
    this.bt += dt; while (this.k < this.beats.length && this.beats[this.k] <= this.bt) this.emit('beat', { n: this.k++ }); if (!this.hot && this.bt >= RULE.time - RULE.final) { this.hot = true; this.emit('heat'); }
    inputs.forEach((q, i) => { const c = this.p[i]; c.out = q.live ? 0 : c.out + dt; c.cool = Math.max(0, c.cool - dt); c.down = Math.max(0, c.down - dt); c.lean = q.live ? clamp((q.hx * SIDE[i] + 0.1) / -0.3, 0, 1) : 0; c.set = q.live && (q.hy ?? -1) < 0.2 && q.hx * SIDE[i] < 0.3; });
    const bell = this.bt >= RULE.time + RULE.late, ev = inputs.flatMap((q, who) => q.ev.filter((e) => e.k === 'haul' || e.k === 'raise').map((e) => ({ ...e, who, at: this.bt - e.age - (e.from ?? RULE.lead) }))).filter((e) => e.at >= 0 && e.at < RULE.time).sort((a, b) => a.at - b.at || (a.k > b.k) - (a.k < b.k)); // a pull before a let-go of the same moment, whoever made it
    for (const e of ev) if (e.k === 'haul') this.pull(e); else this.letGo(e, ev.some((q) => q.who !== e.who && q.k === 'raise' && Math.abs(q.at - e.at) <= RULE.same));
    this.p.forEach((c, i) => { if (this.p[1 - i].down > 0 && c.slack > 0) { const d = Math.min(c.slack, (RULE.gain / RULE.down) * dt); c.slack -= d; this.goal += SIDE[i] * d; } if (c.open !== null && (bell || this.bt - c.open > RULE.open + RULE.late)) { c.open = null; c.run = 0; c.pts = Math.max(0, c.pts - 150); if (this.p[1 - i].out <= 0.3) this.goal -= SIDE[i] * RULE.miss; this.emit('miss', { who: i }); } }); // nobody wins ground while the camera cannot see him
    this.goal = clamp(this.goal, -RULE.range - 0.05, RULE.range + 0.05); this.x = approach(this.x, this.goal, 9, dt);
    this.p.forEach((c, i) => { if (c.aid < RULE.help.length && this.x * SIDE[1 - i] > RULE.help[c.aid]) { c.aid++; this.emit('help', { who: i, n: c.aid }); } }); // friends join the one who is losing, and stay for the bout
    if (Math.abs(this.goal) >= RULE.range && Math.abs(this.x) >= RULE.range - 0.02) this.end(true); else if (bell) this.end(false);
  }
  pull({ who, at, dir, soft }) {
    const c = this.p[who], o = this.p[1 - who], s = SIDE[who], gap = at - c.last; if (c.down > 0 || c.open !== null) return; if (dir === s) c.wrong = 0; else { if (at - c.back < RULE.lock) return; c.back = at; if (++c.wrong < 2) return; } // one swing back across the middle, or two quick taps on the key that gathers the rope, are no pull; only somebody who keeps pulling the wrong way means it
    if (gap < RULE.lock) return; const b = this.near(at), on = Math.abs(at - b) <= RULE.on + 1e-6, i = this.beats.indexOf(b), pace = i ? b - this.beats[i - 1] : RULE.beat[this.n];
    const power = (on ? 1 : RULE.off) * mix(RULE.tired, 1, clamp((gap - RULE.lock) / (RULE.breath * pace - RULE.lock), 0, 1)) * (c.wrong ? RULE.wrong : 1) * (soft ? RULE.soft : 1); c.last = c.pulled = at;
    if (o.open !== null && Math.abs(at - o.open) <= RULE.open + 1e-6) return this.fall(who); // there is nobody at the other end
    const to = this.goal * s + RULE.force * power * (1 + RULE.flow * (on ? Math.min(c.run, 10) : 0)) * (1 + RULE.aid * c.aid) * (1 + (on && !c.wrong ? RULE.strong * this.aid[who] : 0)) * (at >= RULE.time - RULE.final ? RULE.heat : 1), was = this.goal; this.goal = s * (o.out > 0.3 ? Math.max(was * s, Math.min(to, 0)) : to); c.force = this.goal - was; // nobody loses ground they had while the camera cannot see them
    c.pulls++; c.on += on; c.run = on ? c.run + 1 : 0; c.best = Math.max(c.best, c.run); c.pts += Math.round(power * (150 + Math.min(c.run, 10) * 15)); this.emit('pull', { who, on, power, run: c.run });
  }
  letGo({ who, at }, tie) {
    const c = this.p[who], o = this.p[1 - who], back = (q) => { if (at - q.pulled <= RULE.open + 1e-6) this.goal -= q.force; q.force = 0; }; if (c.down > 0 || c.open !== null) return; if (c.cool > 0) { if (c.cool < RULE.cool) { c.cool = Math.max(c.cool, RULE.again); this.emit('early', { who }); } return; } c.cool = RULE.cool; back(c); // who lets go right after his own pull gives it back
    if (o.open === null && tie && o.cool <= 0 && o.down <= 0) { back(o); o.cool = RULE.cool; o.open = at; } if (o.open !== null) { o.open = null; return this.emit('both'); } // two clever ones at once: the rope just drops
    c.open = c.last = at; this.emit('open', { who }); if (o.down <= 0 && at - o.pulled <= RULE.open + 1e-6) { back(o); this.fall(1 - who); }
  }
  fall(who) {
    const v = this.p[who], c = this.p[1 - who], gift = !v.falls; v.falls++; v.down = RULE.down; v.run = 0; v.open = null; v.force = 0; c.open = null; c.tricks++; c.pts += 400; c.slack = RULE.gain * (gift ? RULE.gift : 1); this.emit('fall', { who, n: c.tricks });
  }
  end(dunk) {
    const by = Math.abs(this.goal) < RULE.tie ? null : +(this.goal > 0), c = this.p[by]; this.phase = 'rest'; this.wait = RULE.rest; if (!c) return this.emit('draw', { last: this.n === 2 }); const over = ++c.won === RULE.need;
    if (c.pulls) c.pts += 1200 + Math.round(Math.abs(this.goal) * 250 + Math.max(0, RULE.time - this.bt) * 250) + (over && this.n < 2 ? 3300 : 0); this.emit('splash', { who: 1 - by, dunk, last: over || this.n === 2 }); // the seconds and the bout that were not needed are worth the pulls that would have been in them: dragging things out never pays
  }
  hud() { const [a, b] = this.p.map((c) => c.won); return { a, b, mid: this.phase === 'pull' ? secs(RULE.time - this.bt) : '…', note: vi`Hiệp ${this.n + 1}`, bar: 0.5 - this.x / RULE.range / 2 }; }
  cue(i) { // "Dô!" comes 0.55 s before the beat, together with the drumstick: with 0.3 s whoever pulls when he reads it is always too late
    const c = this.p[i], u = this.until; if (this.phase !== 'pull' || c.down > 0 || c.open !== null) return null; if (c.wrong > 1 || (c.wrong && !c.pulls)) return { icon: 'pull', word: i ? vi`Kéo sang phải!` : vi`Kéo sang trái!`, kind: 'stop' };
    if (c.tricks < 1 && c.pulls && this.t > 6 && this.ripe(i) >= 0.6) return { icon: 'up', word: vi`Giơ tay, buông dây!`, kind: 'now' };
    const lost = this.k > 2 ? c.pulled < this.beats[this.k - 3] - 0.3 : this.n > 0 && !c.pulls; if (c.on >= 3 || (this.n === 2 && !lost)) return null; // three beats and not one pull: the hands go to the belly, or apart, or only one of them moves. Then say exactly what counts
    return u < 0.55 || this.bt - (this.beats[this.k - 1] ?? -9) < 0.25 ? { icon: 'pull', word: lost ? (i ? vi`Kéo sang phải!` : vi`Kéo sang trái!`) : vi`Dô! Kéo!`, kind: 'now' } : { icon: 'hold', word: lost ? vi`Chụm hai tay!` : vi`Nắm dây`, kind: '' };
  }
  result() {
    const [x, y] = this.p, s = x.pts, both = (k) => `${x[k]} : ${y[k]}`, winner = x.won === y.won ? null : +(y.won > x.won), sub = vi`Kéo co, hội xuân Sa Pa`, big = `${x.won} : ${y.won}`;
    if (this.solo) return { value: s, big, sub, winner, stars: stars(s, 4500, 8500), rows: [[vi`Điểm`, dots(s)], [vi`Kéo đúng trống`, vi`${x.on} trên ${x.pulls}`], [vi`Đúng trống liền`, x.best], [vi`Buông tay trúng`, x.tricks], [vi`Ngã ngửa`, x.falls]], stats: [[big.replaceAll(' ', ''), vi`hiệp`], [x.tricks, vi`cú buông tay`], [dots(s), vi`điểm`]] };
    return { value: s, big, sub, winner, stars: stars(Math.max(x.pts, y.pts), 4500, 8500), rows: [[vi`Hiệp thắng`, big], [vi`Kéo đúng trống`, both('on')], [vi`Đúng trống liền`, both('best')], [vi`Buông tay trúng`, both('tricks')]], stats: [[big.replaceAll(' ', ''), vi`hiệp`], [both('on').replaceAll(' ', ''), vi`đúng trống`], [both('tricks').replaceAll(' ', ''), vi`cú buông tay`]] };
  }
}

const grab = (hx, hy) => ({ L: { x: hx - 0.2, y: hy }, R: { x: hx + 0.2, y: hy } }), glide = (m, k, to, rate, dt) => (m[k] = approach(m[k] ?? 0, to, rate, dt));
// Plays through the same inputs as a person: hears the drum, gets it a little wrong, and now and then lets go, leaning forward first. skill 0..1
export class Bot {
  constructor({ skill = 0.6, rand = Math.random } = {}) { Object.assign(this, { skill, rand, plan: null, hx: 0, hy: -0.45, act: 0, up: 0, fooled: 0 }); }
  // what to do on the next beat
  think(G, i) {
    const k = this.skill, R = this.rand, beat = G.bt + G.until, n = Math.sqrt(-2 * Math.log(R() + 1e-9)) * Math.cos(6.283 * R()), c = G.p[i], o = G.p[1 - i], lead = G.goal * SIDE[i];
    const trick = c.cool <= Math.max(0, G.until - 0.3) && G.bt > 3 && G.bt - o.last < 1.7 && R() < mix(0.09, 0.34, k), shy = !trick && o.cool < G.until && R() < mix(0.02, 0.1, k) + Math.min(o.tricks, 2) * mix(0.03, 0.17, k); // once bitten: holds back when the other one could let go
    const slow = G.solo && i && k <= 1 ? 0.12 * (lead > 0.5) + 0.12 * Math.max(0, c.won - o.won) + Math.max(0, 0.55 - k) * 0.5 : 0; // alone with a person it eases off a little when it is ahead (never at the impossible level, above 1), and more at the low levels: that is where people play for the first time
    const lazy = !trick && !shy && R() < mix(0.3, 0.02, k) + slow; // it catches its breath: hands away from the chest, for everybody to see
    return { beat, trick, at: beat + n * mix(0.2, 0.06, k) * (trick ? 1.5 : 1), skip: shy || lazy, lazy };
  }
  input(G, i, dt) {
    const ev = [], s = SIDE[i], c = G.p[i], o = G.p[1 - i], ok = G.phase === 'pull' && c.down <= 0, k = this.skill; this.act = Math.max(0, this.act - dt); this.up = Math.max(0, this.up - dt); if (!ok) this.plan = null; if (c.down > 0) this.fooled = 0;
    if (ok && G.t > 0) {
      const P = (this.plan ??= G.until < 0.95 && Number.isFinite(G.until) ? this.think(G, i) : null); if (P && o.open !== null && G.bt - o.open > mix(0.5, 0.3, k) && !P.go) P.skip = true; if (P) { P.seen = o.lean > 0.5 ? (P.seen ?? 0) + dt : P.seen; if (P.seen > 0.25 && !P.thought && !P.go) { P.thought = true; if (o.cool <= G.until && this.rand() < k * k * 0.8 * 0.4 ** this.fooled) P.skip = P.heed = true; } } // saw the hands go up in time, or the other one lean forward; who only pretends is soon not believed any more
      if (P && !P.go && G.bt >= P.at) { P.go = true; if (!P.skip) { if (P.trick) this.up = 0.55; else this.act = 0.34; } } // the arms set off now, and the pull is felt a moment later, as with a person
      if (P?.go && !P.done && G.bt >= P.at + RULE.lead) { P.done = true; if (!P.skip) ev.push({ k: P.trick ? 'raise' : 'haul', dir: s, age: 0, from: RULE.lead, power: 0.4 }); } if (P && G.bt > P.beat + (P.done ? 0.22 : 0.45)) { if (P.heed) this.fooled = o.cool > RULE.cool - 1 ? 0 : this.fooled + 1; this.plan = null; }
    }
    const tell = this.plan?.trick && !this.plan.go; glide(this, 'hx', s * (this.act > 0.06 ? 1 : tell ? -0.42 : this.plan?.lazy ? 0.45 : 0), this.act > 0.06 ? 24 : 9, dt); glide(this, 'hy', this.up > 0 ? 0.95 : this.act ? -0.65 : -0.42, this.up > 0 ? 20 : 11, dt); // the tell: arms and body go out along the rope before the hands open
    return { hx: this.hx, hy: this.hy, up: this.hy > 0.3, hand: grab(this.hx, this.hy), energy: this.act ? 3 : 0.4, ev };
  }
}
// ← pulls to the left, → to the right, ↑ lets go. The other arrow, held first, gathers the rope and gives the pull its full force
export function keys(K, dt, mem) {
  const ev = []; mem.act = Math.max(0, (mem.act ?? 0) - dt); mem.up = Math.max(0, (mem.up ?? 0) - dt); for (const [k, dir, other] of [['l', -1, 'r'], ['r', 1, 'l']]) { mem[k] = K[k] ? 0 : (mem[k] ?? 9) + dt; if (K.hits.includes(k)) { const soft = !K[other] && (mem[other] ?? 9) > 0.35; ev.push({ k: 'haul', dir, age: 0, from: 0, power: 0.4, soft }); mem.act = 0.3; mem.dir = soft ? dir * 0.25 : dir; } }
  if (K.hits.includes('u')) { ev.push({ k: 'raise', age: 0, from: 0 }); mem.up = 0.5; } const hx = glide(mem, 'hx', mem.act > 0.05 ? mem.dir : 0, mem.act > 0.05 ? 24 : 10, dt), hy = glide(mem, 'hy', mem.up > 0 ? 0.95 : mem.act ? -0.65 : -0.42, 18, dt); return { hx, hy, up: hy > 0.3, hand: grab(hx, hy), energy: mem.act ? 3 : 0.4, ev };
}
