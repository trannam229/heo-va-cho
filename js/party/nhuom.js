// Nhuộm ruộng: two friendly giants sweep brushes over a toy hill. One paints ripe gold, the other sky blue, new paint covers old paint, and a field that is all one colour blooms.
import { vi } from '../lang.js';
import { Round, clamp, mix, approach, dots, secs, stars } from './base.js';
export const RULE = {
  time: 42,
  on: 0.9, off: 0.55, look: 0.12, // shoulder widths a second at which a hand starts and stops painting, measured as the way it got ahead in the last `look` seconds, so that a trembling hand has no speed
  jump: 14, blind: 0.2, // no hand is this fast: the camera made a mistake, do not join; a hand lost for less than `blind` seconds is joined up again
  thin: 1.3, thick: 2.3, full: 4, // radius of a brush full of paint, in rows, when it just begins to move and at speed `full`
  load: 150, flow: 155, dry: 0.12, // a brush holds paint for so many cells and soaks up so many a second. The emptier, the thinner its line: flailing gives thin lines, and thinking for a moment costs nothing, because the brush fills up meanwhile
  across: 0.4, // straight up or down over the walls more than half of the paint is spilled: along the fields is the good way
  pair: 0.57, spare: 0.4, // how fast each of two brushes fills that work together: together they paint little more than one, it is a longer reach that they give. And how fast one fills that waits while the other works, or taking turns would be worth two hands
  key: 1.7, // keys have one brush only: it fills faster than two hands
  wide: 0.36, tall: 0.5, warm: 1, rest: 0.8, // a hand that has rested must first show that it means to paint: a sweep this wide, or up and down again this tall, within `warm` seconds. All of it is painted then. Lifting a hand to scratch the head is neither. Measured on the player, not on the hill, which makes small moves bigger
  bloom: 0.88, lock: 6, extra: 2, wilt: 0.4, // this much of a field in one colour and it blooms: nobody can paint it for `lock` seconds, and it counts `extra` until the owner has less than `wilt` of it
  ease: 0.25, least: 0.6, // two people who paint over each other on one field: from the second full repaint on `bloom` sinks by `ease` for each, but never below `least`, so every fight comes to an end
  cloud: 18, drift: 3.4, band: [15, 25], snow: 1.7, flakes: 12, // the snow cloud: when, how long it needs to cross the hill, the rows it covers, how much wider a brush wipes it away, and how many cells are left when it counts as gone
  five: 3.6, splash: 7.5, again: 7, // two fast brushes this close (in rows) clap hands: how far the paint flies, and seconds until the next time
  aid: 1, from: 0.1, to: 0.5, early: 8, // whoever is this far behind gets a wider brush that also holds more, up to twice as wide. Not in the first seconds, when one field makes the difference and everybody is still learning
  gift: 1.6, level: 0.06, steady: 3, // a player who gets help (this.aid, 0..1) has a brush up to this much wider, which also holds more, from the first second on, until he is `level` of the hill ahead: a child loses a little everywhere (one hand, small moves, late, tired) and nowhere much, so every sweep has to be worth more. Only for a hand that stays within about `steady` rows, as it does along a field: waving about spills what is extra
  last: 10, away: 0.3, back: 1.3, // whoever was out of the picture loses no ground from `away` seconds on, and for up to a second after coming back
  stuck: 11, high: 0.06, // seconds since the last field in bloom (the first one is due 6 seconds earlier) until a player is helped: the frame closes in on small moves and the cue comes back. high: how far above the frame a hand is held too high
};

/* ---------- the hill: one grid of cells, seen from the front, row 0 at the foot ---------- */
export const COLS = 64, ROWS = 40, STEPS = 8, HIGH = ROWS / STEPS, SW = { x: 32, y: 25.8 }; // SW: how many columns and rows a hand crosses for one shoulder width
const HALF = [31, 30, 28, 26, 23, 19, 15, 10], BROOK = [-3, 2, -2, 3, 0]; // half the width of every step in columns, and where the brook runs through the lower five
export const FIELDS = [], MAP = new Int8Array(COLS * ROWS).fill(-1); // FIELDS: { step, a, b (columns, b not included), r (lowest row), size }; MAP: the field of every cell, -1 outside
HALF.forEach((w, step) => { const m = BROOK[step], cut = m === undefined ? [[-w, w]] : [[-w, m - 1], [m + 1, w]]; for (const [a, b] of cut) { const f = { step, a: a + COLS / 2, b: b + COLS / 2, r: step * HIGH }; f.size = (f.b - f.a) * HIGH; for (let y = f.r; y < f.r + HIGH; y++) for (let x = f.a; x < f.b; x++) MAP[y * COLS + x] = FIELDS.length; FIELDS.push(f); } });
export const SNOW = 3;
const SQUARE = 1.35, /* a cell is this much wider than high */ CELLS = FIELDS.reduce((a, f) => a + f.size, 0), gap = (ax, ay, bx, by) => Math.hypot((ax - bx) * SQUARE, ay - by), sw = (dx, dy) => Math.hypot(dx / SW.x, dy / SW.y);

export class Game extends Round {
  constructor(o) {
    super({ ...o, time: RULE.time }); const hand = () => ({ x: null, y: 0, r: 0, v: 0, load: RULE.load, on: false, ready: false, rest: 9, lost: 9, still: 0, mid: 0, raw: null, trail: [], path: [] });
    Object.assign(this, { own: new Uint8Array(COLS * ROWS), at: new Float32Array(COLS * ROWS).fill(-9), fields: FIELDS.map(() => ({ n: [0, 0], by: null, lock: 0, at: -9, fight: 0 })), part: [0, 0], front: null, white: 0, clap: 5, claps: 0, open: false, ahead: null, from: this.rand() < 0.5 ? -1 : 1 });
    this.p = [0, 1].map((i) => ({ hands: { L: hand(), R: hand() }, span: { out: 1.3, in: 0.62, top: 0.75, low: -0.85 }, painted: 0, got: 0, blooms: 0, won: 0, swept: 0, puff: 0, out: 0, big: 1, gift: RULE.gift * Math.sqrt(this.aid[i]), slow: 0, low: 0, high: 0, vain: 0, single: 0, last: -6, giant: false }));
  }
  // Where a hand is over the hill, in columns and rows. Player 1 reaches further to the left and player 2 further to the right, so that two people side by side do not slap each other. spot: keys know the place itself
  aim(i, h) { if (h.spot) return { x: h.spot[0], y: h.spot[1] }; const s = i ? 1 : -1, q = this.p[i].span; return { x: clamp(COLS / 2 + (s * ((2 * (h.x * s + q.in)) / (q.out + q.in) - 1) * COLS) / 2, -1, COLS + 1), y: clamp(((h.y - q.low) / (q.top - q.low)) * ROWS, -6, ROWS + 0.5) }; }
  // the other way round, for the computer: which place in front of the body belongs to this place on the hill
  body(i, x, y) { const s = i ? 1 : -1, q = this.p[i].span; return { x: s * (((s * (x * 2 / COLS - 1) + 1) / 2) * (q.out + q.in) - q.in), y: q.low + (y / ROWS) * (q.top - q.low), seen: true }; }

  update(dt, inputs) {
    if (!this.tick(dt)) return; if (!this.open && this.left <= RULE.last) { this.open = true; for (const f of this.fields) f.lock = 0; } this.clap = Math.max(0, this.clap - dt); this.weather(dt);
    const order = (this.turn = !this.turn) ? [0, 1] : [1, 0]; // nobody is always the first
    for (const i of order) { const q = inputs[i], c = this.p[i]; c.out = clamp(c.out + (q.live ? -dt : dt), 0, RULE.back); c.got = 0; for (const k of ['L', 'R']) this.follow(c.hands[k], i, q.hand[k], q.live, dt); }
    for (const i of order) this.sweep(i, inputs[i], dt); this.meet(); this.ripen(dt); this.count(dt);
  }
  // Keeps the brush on the hand: smooth in between two pictures of the camera, and never across a tracking error
  follow(h, i, raw, live, dt) {
    h.still += dt; h.path = h.path.filter((s) => this.t - s.t < RULE.warm); if (!live || raw.seen === false) { if ((h.lost += dt) > RULE.blind) Object.assign(h, { v: 0, on: false, trail: [], rest: h.rest + dt }); return; }
    const to = this.aim(i, raw), fresh = !h.raw || h.raw.x !== raw.x || h.raw.y !== raw.y, leap = h.raw && fresh && Math.hypot(raw.x - h.raw.x, raw.y - h.raw.y) / Math.min(h.still, 0.08) > RULE.jump; if (h.x === null || h.lost > RULE.blind || leap) Object.assign(h, { x: to.x, y: to.y, mid: to.y, trail: [], path: [] }); h.lost = 0; if (fresh) { h.raw = { x: raw.x, y: raw.y }; h.still = 0; }
    h.trail.push({ t: this.t - dt, x: h.x, y: h.y }); while (h.trail.length > 3 && this.t - h.trail[0].t > RULE.look) h.trail.shift(); h.x = approach(h.x, to.x, 26, dt); h.y = approach(h.y, to.y, 26, dt); h.mid = approach(h.mid, h.y, 4, dt);
    const [a] = h.trail; h.v = sw(h.x - a.x, h.y - a.y) / Math.max(RULE.look * 0.6, this.t - a.t); h.on = h.v > (h.on ? RULE.off : RULE.on) && h.y > -2; h.rest = h.on ? 0 : h.rest + dt; if (h.rest > RULE.rest) h.ready = false; if (h.on && !raw.spot) this.learn(this.p[i].span, raw.x * (i ? 1 : -1), raw.y, dt, this.t - this.p[i].last > RULE.stuck);
  }
  // Long arms widen the frame at once, short ones slowly pull it in: everybody reaches the whole hill. Small moves pull it in much further, but only while nothing blooms: a hill that shifts under the hand helps nobody who is doing well
  learn(q, o, y, dt, stuck) { for (const [k, v, lo, tiny, hi] of [['out', o, 1.1, 0.8, 1.5], ['in', -o, 0.5, 0.25, 0.85], ['top', y, 0.6, 0.35, 1], ['low', -y, 0.7, 0.5, 1]]) { const s = k === 'low' ? -1 : 1, was = q[k] * s; q[k] = s * (v > was ? approach(was, Math.min(v, hi), 5, dt) : Math.min(was, Math.max(stuck ? tiny : lo, was - (stuck ? 0.06 : 0.015) * dt))); } }
  sweep(i, inp, dt) {
    const c = this.p[i], hands = Object.values(c.hands), at = hands.map((h) => h.on && h.ready), two = at[0] && at[1], key = !!inp.hand.R.spot; let busy = false, slow = false;
    for (const [n, k] of ['L', 'R'].entries()) {
      const h = hands[n], big = Math.max(c.big, 1 + c.gift * clamp(2 - (2 * Math.abs(h.y - h.mid)) / RULE.steady, 0, 1)); h.load = Math.min(RULE.load, h.load + RULE.flow * big * (key ? RULE.key : two ? RULE.pair : at[1 - n] ? RULE.spare : 1) * dt); if (h.lost || !h.trail.length) continue; const a = h.trail.at(-1); slow ||= !h.on && h.v > 0.45 && h.y > 0; if (!h.on) continue;
      const s = { t: this.t, x: a.x, y: a.y, X: h.x, Y: h.y, r: (h.r = mix(RULE.thin, RULE.thick, clamp((h.v - RULE.on) / (RULE.full - RULE.on), 0, 1)) * big * mix(RULE.dry, 1, Math.min(1, h.load / RULE.load))) }; const way = gap(s.x, s.y, s.X, s.Y); h.load = Math.max(0, h.load - (2 * h.r * way) / SQUARE); s.r *= mix(RULE.across, 1, way ? (Math.abs(s.X - s.x) * SQUARE) / way : 1);
      if (h.ready) this.stroke(i, s); else { h.path.push(s); const g = c.span, mx = key ? SW.x : COLS / (g.out + g.in), my = key ? SW.y : ROWS / (g.top - g.low), X = h.path.flatMap((q) => [q.x, q.X]), Y = h.path.flatMap((q) => [q.y, q.Y]), w = (Math.max(...X) - Math.min(...X)) / mx, t = (Math.max(...Y) - Math.min(...Y)) / my, way = h.path.reduce((q, e) => q + Math.abs(e.Y - e.y), 0) / my; if ((w > RULE.wide && w > t * 0.6) || (t > RULE.tall && way > t * 1.7)) { h.ready = true; for (const e of h.path) this.stroke(i, e); h.path = []; } }
      busy = true;
    }
    c.painted += c.got; const seen = inp.live && hands.some((h) => h.lost < 1 && h.y > 0); c.low = seen || c.got ? 0 : inp.live ? c.low + dt : c.low; c.slow = c.got ? 0 : busy ? Math.max(0, c.slow - dt) : slow ? c.slow + dt : c.slow; c.vain = c.got > 0 ? 0 : busy && hands.some((h) => h.ready) ? c.vain + dt : Math.max(0, c.vain - dt); if (two || key) c.single = 0; else if (c.got) c.single += dt; // for the cues: why does nothing happen, and who has forgotten the other hand
    const up = Object.values(inp.hand).filter((h) => h.y > -0.6); c.high = inp.live && up.length && up.every((h) => h.y > c.span.top + RULE.high) ? Math.min(1.5, c.high + dt) : Math.max(0, c.high - dt); // also when the hands are above the picture and nobody can see them
  }
  // a thick line with round ends
  stroke(i, { x, y, X, Y, r }) {
    const R = r * RULE.snow, dx = (X - x) * SQUARE, dy = Y - y, l = dx * dx + dy * dy, wx = R / SQUARE;
    for (let q = Math.max(0, Math.floor(Math.min(y, Y) - R)); q < Math.min(ROWS, Math.max(y, Y) + R); q++) for (let p = Math.max(0, Math.floor(Math.min(x, X) - wx)); p < Math.min(COLS, Math.max(x, X) + wx); p++) { const px = (p + 0.5 - x) * SQUARE, py = q + 0.5 - y, k = l ? clamp((px * dx + py * dy) / l, 0, 1) : 0, d = (px - dx * k) ** 2 + (py - dy * k) ** 2, n = q * COLS + p; if (d < r * r || (d < R * R && this.own[n] === SNOW)) this.dye(n, i, p, q); }
  }
  dye(n, i, x, y) {
    const f = this.fields[MAP[n]], was = this.own[n]; if (!f || f.lock > 0) return; if (was === i + 1) { this.at[n] = this.t; return; } if (was === 2 - i) { if (this.p[1 - i].out > RULE.away) return; f.n[1 - i]--; f.fight += 1 / FIELDS[MAP[n]].size; } // nobody loses ground while the camera has lost him
    const c = this.p[i]; if (was === SNOW) { this.white--; c.swept++; if (++c.puff >= 14) { c.puff = 0; this.emit('wipe', { who: i, x, y }); } }
    this.own[n] = i + 1; this.at[n] = this.t; f.n[i]++; c.got++;
    if (was === SNOW) this.clear(i);
  }
  clear(i) { // the last flakes go with the brush: nobody has to hunt for them
    if (this.front !== null || this.white > RULE.flakes) return; this.own.forEach((o, m) => { if (o === SNOW) { this.own[m] = i + 1; this.at[m] = this.t; this.fields[MAP[m]].n[i]++; } }); this.white = 0; const [a, b] = this.p; this.emit('clear', { who: a.swept === b.swept ? null : +(b.swept > a.swept) });
  }
  weather(dt) { // a belt of snow cloud drifts over the middle. Fields in bloom keep it off
    if (this.front === null) { if (this.white || this.snowed || this.t < RULE.cloud) return; this.snowed = true; this.front = 0; this.emit('cloud', { from: this.from }); }
    const was = this.front, now = (this.front = was + dt / RULE.drift), [lo, hi] = RULE.band, at = (k) => Math.floor(clamp(k, 0, 1) * COLS); for (let k = at(was); k < at(now); k++) { const x = this.from < 0 ? k : COLS - 1 - k, e = Math.sin(x * 0.42) * 1.3; for (let y = Math.round(lo + e); y < Math.round(hi + e * 0.7); y++) { const n = y * COLS + x, f = this.fields[MAP[n]], o = this.own[n]; if (!f || f.lock > 0) continue; if (o === 1 || o === 2) f.n[o - 1]--; this.own[n] = SNOW; this.at[n] = this.t; this.white++; } } if (now >= 1) { this.front = null; const [a, b] = this.p; if (a.swept + b.swept) this.clear(+(b.swept > a.swept)); } // both were so quick that nothing is left when it has passed
  }
  meet() { // a brush of each player at the same place, both fast: high five
    if (this.clap > 0) return; for (const a of Object.values(this.p[0].hands)) for (const b of Object.values(this.p[1].hands)) {
      if (!a.on || !b.on || !a.ready || !b.ready || gap(a.x, a.y, b.x, b.y) > RULE.five) continue; const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, R = RULE.splash; this.clap = RULE.again; this.claps++; this.emit('five', { x, y, n: this.claps });
      for (let q = Math.max(0, Math.floor(y - R)); q < Math.min(ROWS, y + R); q++) for (let p = Math.max(0, Math.floor(x - R)); p < Math.min(COLS, x + R); p++) if (gap(p + 0.5, q + 0.5, x, y) < R) this.dye(q * COLS + p, +(p + 0.5 > x), p, q); return; // the left half of it is gold, the right half blue
    }
  }
  ripen(dt) {
    this.fields.forEach((f, k) => {
      const { size, a, r } = FIELDS[k]; if (f.lock > 0 && (f.lock -= dt) <= 0) { f.lock = 0; this.emit('unlock', { f: k, who: f.by }); } if (f.by !== null && f.n[f.by] < size * RULE.wilt) { this.emit('wilt', { f: k, who: f.by }); f.by = null; }
      const need = size * Math.max(RULE.least, RULE.bloom - Math.max(0, f.fight - 1) * RULE.ease), i = f.n[0] >= need ? 0 : f.n[1] >= need ? 1 : null; if (i === null || f.by === i) return; const c = this.p[i], steal = f.had === 1 - i; for (let y = r; y < r + HIGH; y++) for (let x = a; x < FIELDS[k].b; x++) this.dye(y * COLS + x, i, x, y);
      if (f.n[i] < size) return; Object.assign(f, { by: i, had: i, at: this.t, lock: this.open ? 0 : RULE.lock }); c.blooms++; c.won += steal; c.last = this.t; f.fight = 0; this.emit('bloom', { who: i, f: k, steal, n: c.blooms });
    });
  }
  count(dt) { // each player's share of the hill; a field in bloom counts double
    const w = [0, 0]; let all = CELLS; for (const f of this.fields) { w[0] += f.n[0]; w[1] += f.n[1]; if (f.by !== null) { const e = f.n[f.by] * (RULE.extra - 1); w[f.by] += e; all += e; } } this.part = w.map((x) => x / all);
    const d = this.part[0] - this.part[1], lead = Math.abs(d) < 0.03 ? this.ahead : +(d < 0); if (lead !== this.ahead) { if (this.ahead !== null) this.emit('lead', { who: lead }); this.ahead = lead; }
    this.p.forEach((c, i) => { const k = (this.solo && i) || this.t < RULE.early ? 0 : clamp(((i ? d : -d) - RULE.from) / (RULE.to - RULE.from), 0, 1); c.big = approach(c.big, 1 + RULE.aid * k, 2, dt); c.gift = approach(c.gift, RULE.gift * Math.sqrt(this.aid[i]) * clamp(1 - (i ? -d : d) / RULE.level, 0, 1), 2, dt); if (!c.giant && c.big > Math.max(1.3, 1 + c.gift)) { c.giant = true; this.emit('aid', { who: i }); } else if (c.big < 1.05) c.giant = false; }); // the computer gets no help
  }
  get cent() { return this.part.map((x) => Math.round(x * 100)); }
  hud() { const [a, b] = this.part, [x, y] = this.cent; return { a: `${x}%`, b: `${y}%`, mid: secs(this.left), note: this.over ? vi`Hết giờ!` : this.open ? vi`mở khóa hết!` : this.white ? vi`gạt tuyết đi!` : vi`tô kín ruộng`, bar: a + b ? a / (a + b) : 0.5 }; }
  cue(i) {
    const c = this.p[i]; if (c.low > 1.5) return { icon: 'up', word: vi`Giơ tay lên núi!`, kind: '' }; if (c.high > 1) return { icon: 'low', word: vi`Hạ tay thấp hơn!`, kind: '' }; if (c.slow > 0.9) return { icon: 'wide', word: vi`Quét nhanh hơn!`, kind: '' }; if (c.vain > 1) return { icon: 'wide', word: vi`Sang ruộng khác!`, kind: 'stop' };
    if (c.painted < 60) return { icon: 'wide', word: vi`Quét tay thật rộng!`, kind: 'now' }; if (this.t - c.last > RULE.stuck) return { icon: 'wide', word: vi`Quét ngang một thửa!`, kind: '' }; return c.single > 4 && c.single < 10 && this.part[i] < this.part[1 - i] ? { icon: 'wide', word: vi`Dùng cả hai tay!`, kind: '' } : null; // a hint, not an order: one arm is enough to play with
  }
  result() {
    const [a, b] = this.cent, [x, y] = this.p, big = `${a}% : ${b}%`, s = Math.min(20000, Math.round(x.blooms * 330 + x.won * 220 + this.part[0] ** 2 * 4000 + x.swept + (x.painted ? this.claps * 80 : 0))), pair = (k) => `${x[k]} : ${y[k]}`, winner = a === b ? null : +(b > a), sub = vi`Nhuộm ruộng bậc thang Sa Pa`;
    if (this.solo) return { value: s, big, sub, winner, stars: stars(s, 4000, 8000), rows: [[vi`Phần núi của bạn`, `${a}%`], [vi`Ruộng trổ bông`, x.blooms], [vi`Giành từ đối thủ`, x.won], [vi`Đập tay nhau`, this.claps], [vi`Điểm`, dots(s)]], stats: [[`${a}%`, vi`ngọn núi`], [x.blooms, vi`ruộng trổ bông`], [dots(s), vi`điểm`]] };
    return { value: s, big, sub, winner, stars: stars(Math.max(x.blooms, y.blooms), 6, 11), rows: [[vi`Phần núi`, big], [vi`Ruộng trổ bông`, pair('blooms')], [vi`Giành từ đối thủ`, pair('won')], [vi`Đập tay nhau`, this.claps]], stats: [[pair('blooms').replaceAll(' ', ''), vi`ruộng trổ bông`], [this.claps, vi`lần đập tay`], [Math.max(a, b) + '%', vi`ngọn núi`]] };
  }
}

const BOT = { pace: [1.2, 2.2], look: [0.7, 0.25], both: [0.25, 1.05], rest: [0.6, 0.15], miss: [1.7, 0.9], shy: 1.4 }; // from skill 0 to 1: shoulder widths a second, seconds to choose, how often with both hands, how often it pauses after a sweep, rows beside the place it wanted
const REACH = Array.from({ length: STEPS }, (_, k) => { const [l, r] = FIELDS.map((q, f) => ({ ...q, f })).filter((q) => q.step === k), m = (l.a + l.b) / 2; return r ? { L: l, R: r } : { L: { ...l, b: m }, R: { ...l, a: m } }; }); // what each hand paints on every step
// Plays through the same inputs as a person: chooses one step of the hill, sweeps to and fro along its fields until they bloom, looks up and chooses again. skill 0..1
export class Bot {
  constructor({ skill = 0.6, rand = Math.random } = {}) { Object.assign(this, { skill, rand, step: -1, wait: 0.2, leg: null, dir: 1, tries: 0, on: 'LR', at: { L: [18, 14], R: [46, 14] }, c: 0 }); }
  by(k) { return mix(BOT[k][0], BOT[k][1], this.skill); }
  noise() { return this.rand() + this.rand() + this.rand() + this.rand() - 2; }
  miss(G, i, q, r) { const f = G.fields[q.f]; let n = 0; if (f.lock > 0 || f.by === i) return 0; for (let x = Math.ceil(q.a); x < q.b; x++) n += G.own[r * COLS + x] !== i + 1; return n; }
  // a step pays when little is missing, when it is close, when the other one is about to have it, and when nobody else is at work there
  choose(G, i) {
    const rival = Object.values(G.p[1 - i].hands).filter((h) => h.on), pay = (k) => ['L', 'R'].reduce((s, h) => { const q = REACH[k][h], f = G.fields[q.f], size = (q.b - q.a) * HIGH; let n = 0; for (let r = 0; r < HIGH; r++) n += this.miss(G, i, q, k * HIGH + r); return s + (n > size * 0.1 ? 1.3 - (0.6 * n) / size + (f.by === null && f.n[1 - i] > FIELDS[q.f].size * 0.6 ? 0.15 : 0) - (rival.some((o) => o.x > q.a - 2 && o.x < q.b + 2 && Math.abs(o.y - k * HIGH - 2.5) < 4) ? BOT.shy * this.skill : 0) : 0); }, 0);
    this.step = REACH.map((_, k) => ({ k, w: pay(k) - (Math.abs(k * HIGH + 2.5 - this.at.L[1]) / SW.y) * 0.5 - (k === this.step ? 0.6 : 0) + this.noise() * mix(0.9, 0.15, this.skill) })).sort((a, b) => b.w - a.w)[0].k; this.tries = 0; this.on = this.rand() < this.by('both') ? 'LR' : this.rand() < 0.5 ? 'L' : 'R';
  }
  sweep(G, i) { // to the other end, along the rows where most is missing
    const q = REACH[this.step], miss = (r) => [...this.on].reduce((n, h) => n + this.miss(G, i, q[h], this.step * HIGH + r), 0), [best] = [1, 2, 3].map((r) => ({ r, n: miss(r - 1) + miss(r) + miss(r + 1) + this.rand() })).sort((a, b) => b.n - a.n); if (best.n < 3 || this.tries++ > 4) return null;
    const y = this.step * HIGH + best.r * 1.4 - 0.3 + this.noise() * this.by('miss'), to = {}; this.dir = -this.dir; for (const h of 'LR') to[h] = [this.dir > 0 ? q[h].b : q[h].a, this.on.includes(h) ? y : -5]; const h = this.on[0]; return { from: this.at, to, t: 0, d: 0.1 + sw(to[h][0] - this.at[h][0], to[h][1] - this.at[h][1]) / this.by('pace') };
  }
  input(G, i, dt) {
    this.c += dt; if (G.t === 0) for (const [h, x] of [['L', 14], ['R', 38]]) this.at[h] = [x + i * 12 + Math.sin(this.c * 3) * 9, 18 + Math.sin(this.c * 1.3 + x) * 7]; // warming up while everybody waits
    else if (!this.leg && (this.wait -= dt) <= 0) { if (this.step >= 0) this.leg = this.sweep(G, i); if (!this.leg) { this.choose(G, i); this.wait = this.by('look') * (0.6 + this.rand() * 0.8); } }
    const l = this.leg; if (l) { const k = clamp((l.t += dt) / l.d, 0, 1), e = (1 - Math.cos(k * Math.PI)) / 2; this.at = Object.fromEntries(['L', 'R'].map((h) => [h, [0, 1].map((c) => mix(l.from[h][c], l.to[h][c], e))])); if (k === 1) { this.leg = null; if (this.rand() < this.by('rest')) this.wait = 0.15 + this.rand() * 0.35; } }
    const hand = { L: G.body(i, ...this.at.L), R: G.body(i, ...this.at.R) }; return { hand, hy: (hand.L.y + hand.R.y) / 2, hx: (hand.L.x + hand.R.x) / 2, elbow: { L: hand.L.y / 2 - 0.4, R: hand.R.y / 2 - 0.4 }, energy: l ? 3 : 0.4 };
  }
}
// Held arrows push one brush over the hill. It gets going quickly and stops quickly, and paints while it moves
export function keys(K, dt, mem) {
  mem.x ??= COLS / 2; mem.y ??= 18; const dx = K.r - K.l, dy = K.u - K.d, n = 3 / (Math.hypot(dx, dy) || 1); mem.vx = approach(mem.vx ?? 0, dx * n, 13, dt); mem.vy = approach(mem.vy ?? 0, dy * n, 13, dt); mem.x = clamp(mem.x + mem.vx * SW.x * dt, 0, COLS); mem.y = clamp(mem.y + mem.vy * SW.y * dt, 0, ROWS);
  const x = (mem.x / COLS) * 2 - 1, y = (mem.y / ROWS) * 1.6 - 0.85; return { hand: { L: { x: -0.6, y: -1.3, seen: false }, R: { x, y, seen: true, spot: [mem.x, mem.y] } }, hx: x, hy: y, elbow: { L: -0.75, R: y / 2 - 0.4 }, energy: Math.hypot(mem.vx, mem.vy) };
}
