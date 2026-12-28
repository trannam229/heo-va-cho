// Đèn xanh, đèn đỏ: run while the giant snow owl looks away, freeze when it turns its head. One, two or three people race a whole flock of villagers to the gate it sits on.
import { vi, comma } from '../lang.js';
import { Round, approach, clamp, dots, secs, stars } from './base.js';
// `run` (see moves.js) is how fast arms and legs swing, in shoulder widths a second (SW/s). Measured with simulated people in nine rooms: standing still 0.3 to 1.1, a slow trot 0.9 to 1.5, jogging 1.6 to 2.2, fast 2.5 to 3.2, sprinting 3.3 to 4.1.
export const RULE = {
  field: 30, length: 110, time: 62, lanes: [[0], [-1.15, 1.15], [-2.1, 0, 2.1]], gates: [38, 74, 110], post: 5.4, // everybody at the start, the computer included; metres; seconds; where the players run; where the gates of the scene stand, and how far from the middle their posts
  still: 1, quiet: 0.65, worst: 1.45, floor: 0.35, full: 3, top: 5.6, // how much of `run` is camera noise, measured again for each player on every red light, from `quiet` (or a slow swing in front of a good camera counts for nothing) up to `worst`; what is left after that must pass `floor`, and `full` more is top speed, in m/s
  brake: 9, spur: 4.5, // how quickly the hero follows: stopping is quicker than starting
  turn: 0.2, grace: 0.75, sweat: 0.26, limit: 0.4, legs: 0.3, rush: 1.35, // the owl's head takes this long, then this much time to stand still; from `sweat` on the hero shows it is close, above `limit` (SW) it is seen: a small child out of breath sways up to 0.35. Feet stand firmer, so for `legs` it is less. Quick small fists cross their starting place all the time and `drift` is blind to them: whoever still moves `rush` times faster than somebody standing is seen too
  blow: 9, gift: 3, more: 6, out: 1.5, // metres it is blown back, the first time only a few, for whoever is seen red after red this many more each time; and the seconds it lies in the snow, at least until the light is green again
  chase: 0.35, help: 0.5, pull: 0.5, ease: 0.6, // whoever is far behind the first player runs up to this much faster. With full help (`aid`): this much faster always, up to this much more from 8 m behind on, and blown back this much less, so that a small child stays at a parent's heels
  back: 1, last: 10, // seconds with everybody in the picture before anybody is judged; seconds left for the others once one player is through the gate
  green: [4.4, 3, 4.2, 2.2, 4.8, 1.7, 3.4, 2.4, 3.8, 1.6, 3, 2, 3.4], yellow: [1.5, 1.15, 1, 0.9, 0.85, 0.75, 0.7], red: [1.5, 1.6, 2.3, 1.5, 2.6, 1.4, 2, 2.4, 1.3], // seconds, round after round; the last one stays
};
export const pace = (run, still = RULE.still) => clamp((Math.sqrt(Math.max(0, run * run - still ** 2)) - RULE.floor) / RULE.full, 0, 1) ** 0.85;
const at = (l, n) => l[Math.min(n, l.length - 1)], spot = (q) => (q.out > 0 ? q.to : q.d); // whoever is in the air already counts where they will land

export class Game extends Round {
  constructor(o) {
    super({ ...o, time: RULE.time }); const r = this.rand, runner = (x, d) => ({ d, x, v: 0, out: 0, lie: 0, from: 0, to: 0, done: null, rest: null, judged: false, caught: 0, ph: r() * 6 });
    this.p = RULE.lanes[this.seats - 1].map((x) => ({ ...runner(x, 0), e: 0, w: 0, one: false, hid: 0, hot: 0, still: RULE.still, ran: 0, idle: 0, drift: 0, fresh: false, row: 0 }));
    // The villagers: small, quick or slow, careful or cheeky. They start beside the players and a step ahead, never between them and the camera.
    this.npc = Array.from({ length: RULE.field - this.seats }, (_, n) => { const col = (n >> 1) % 4, row = n >> 3, x = (n % 2 ? 1 : -1) * (3.3 + col * 1.05 + r() * 0.4); return { ...runner(x, 2.8 - row * 1.4 + r()), lane: x, pep: 0.3 + 0.5 * ((n * 0.618) % 1) + r() * 0.06, risk: 0.05 + r() * 0.16, wait: 0.4 * r(), go: false, move: false, fooled: 0, slip: Infinity, kind: n % 3, id: n }; });
    this.all = [...this.p, ...this.npc]; this.n = 0; this.fakes = 0; this.here = 0; this.first = true; this.light('green', at(RULE.green, 0) * (0.94 + r() * 0.12));
  }
  get frozen() { return this.phase === 'turn' || this.phase === 'watch'; }
  // the light: green, yellow (a warning), turn (red, the head comes round and there is a moment to stop) and watch (red, whoever moves is seen)
  light(phase, len) {
    const r = this.rand; this.phase = phase; this.pt = 0; this.len = len; this.fake = phase === 'green' && this.n > 1 && len > 2 && r() < 0.6 ? 0.8 + r() * (len - 1.7) : Infinity; this.emit(phase, { n: this.n });
    for (const q of this.npc) { if (phase === 'green') { q.go = true; q.wait = 0.1 + r() * 0.5; } if (phase === 'yellow') { q.go = false; q.wait = 0.15 + r() * (this.len + 0.35); } if (phase === 'watch') q.slip = this.n && r() < q.risk ? 0.1 + r() * 0.9 : Infinity; }
  }
  update(dt, inputs) {
    if (!this.tick(dt)) return this.settle(dt); this.pt += dt; const who = inputs.map((q, i) => +(q.live || this.p[i].done !== null)).join(''); this.here = who === this.who ? this.here + dt : 0; this.who = who; // how long the same people have been in the picture; who is home may come and go
    const front = Math.max(...this.p.map((p) => p.d));
    this.p.forEach((p, i) => this.runs(p, i, inputs[i], front, dt)); if (this.phase === 'watch') this.judge(inputs, dt); for (const q of this.npc) this.trots(q, front, dt);
    if (this.phase === 'green' && this.pt > this.fake) { this.fake = Infinity; this.fakes++; this.emit('fake'); for (const q of this.npc) if (this.rand() < 0.4) { q.go = false; q.wait = 0.2; q.fooled = 0.7 + this.rand() * 0.4; } }
    if (this.pt >= this.len) this.next(inputs); if (this.p.every((p, i) => p.done !== null || (this.solo && i))) this.finish();
  }
  settle(dt) { for (const q of this.all) if (q.out > 0 || q.done !== null) this.move(q, 0, dt); else q.v = approach(q.v, 0, RULE.brake, dt); } // after the last whistle whoever is in the air still lands. It changes no place
  next(inputs) {
    if (this.phase === 'green') this.light('yellow', at(RULE.yellow, this.n)); else if (this.phase === 'yellow') this.light('turn', RULE.turn + RULE.grace);
    else if (this.phase === 'turn') { this.p.forEach((p, i) => { p.judged = this.here >= RULE.back && inputs[i].live && p.done === null && !p.out; p.fresh = false; p.drift = p.hot = 0; inputs[i].mark?.(); }); this.light('watch', at(RULE.red, this.n) * (0.9 + this.rand() * 0.2)); }
    else { this.p.forEach((p, who) => { if (p.judged) { p.row = 0; if (p.ran > 2) this.emit('safe', { who }); } p.judged = false; p.drift = 0; }); this.n++; this.light('green', at(RULE.green, this.n) * (0.9 + this.rand() * 0.2)); }
  }
  // Everybody is one of three things: lying in the snow, through the gate, or running at the speed they swing their arms and legs.
  move(q, want, dt) {
    if (q.out > 0) { q.out = Math.max(0, q.out - dt); const k = (q.lie - q.out) / RULE.out; q.d = q.from + (q.to - q.from) * (1 - (1 - Math.min(1, k * 1.6)) ** 2); q.v = 0; return; }
    if (q.done !== null) { q.v = approach(q.v, Math.min(3, (RULE.length + 2 + (q.rest ??= 2.5 * this.rand()) - q.d) * 1.5), 5, dt); q.d += q.v * dt; return; }
    q.v = approach(q.v, want, want > q.v ? RULE.spur : RULE.brake, dt); if (q.v < 0.05 && !want) q.v = 0; q.d += q.v * dt; q.ph += (1.5 + q.v * 2.6) * dt * Math.min(1, q.v * 3);
    if (q.d >= RULE.length) { q.done = this.t; q.judged = false; const who = this.p.indexOf(q), place = this.place(q); this.emit(who < 0 ? 'home' : 'finish', { who: who < 0 ? q.id : who, place }); if (who >= 0 && !this.solo) this.left = Math.min(this.left, RULE.last + 0.01); }
  }
  // On red nobody gets further, seen or not: trembling, or coming back into the picture in the middle of it, is no way to win
  runs(p, who, q, front, dt) { // e: what counts as running, w: all that the arms do. Much more of that than of the other: only `one` hand is waving, or the body is rocking. hid: near 1 when both hands stay out of the picture, as with somebody close to a laptop who swings them at the belt
    p.e = approach(p.e, q.live ? q.run : 0, 7, dt); p.w = approach(p.w, q.live ? 1.6 * q.energy : 0, 7, dt); p.one = p.w > 1.5 && p.w > p.e * 1.3; p.hid = approach(p.hid, +(q.hand?.L.seen === false && q.hand.R.seen === false), 1.5, dt); const k = this.phase === 'watch' ? 0 : pace(p.e, p.still), was = p.d; this.move(p, RULE.top * k * (1 + RULE.chase * clamp((front - p.d - 5) / 20, 0, 1) + /* half help gives 0.7 of it, or a child feels nothing */ Math.sqrt(this.aid[who]) * (RULE.help + Math.min(RULE.pull, (front - p.d) / 15))), dt);
    p.ran += Math.max(0, p.d - was); p.idle = this.phase === 'green' && !p.out && p.done === null && (p.v < 0.6 || p.one || (p.hid > 0.5 && p.v < 2)) ? p.idle + dt : 0;
  }
  trots(q, front, dt) {
    const near = clamp((front - q.d) / (q.pep > 0.7 ? 10 : 30), -1, 1); if ((q.wait -= dt) <= 0) q.move = q.go; if (q.fooled > 0 && (q.fooled -= dt) <= 0 && this.phase === 'green') q.go = true;
    let push = 0, room = 1; if (q.move || q.v) for (const o of this.npc) { const d = o.d - q.d, x = q.x - o.x; if (d < 1.1 && d > -1.1 && x < 0.8 && x > -0.8 && o !== q && !o.out) { push += Math.sign(x || q.id - o.id) * (0.8 - Math.abs(x)) * (1.1 - Math.abs(d)); if (d > 0 && o.done === null) room = 0.8; } } // nobody runs through anybody. The push fades with the distance: only on or off, it would make them tremble
    this.move(q, q.move ? RULE.top * q.pep * room * (1 + (near > 0 ? 0.42 : 0.2) * near + 0.1 * Math.sin(this.t * 0.7 + q.ph)) : 0, dt); // the flock stays around the players: a little faster behind them, a little slower ahead, and the quickest are always at the heels of whoever leads
    if (this.phase === 'watch' && (q.slip -= dt) <= 0) { q.slip = Infinity; if (!q.out && q.done === null) this.blow(q, 6 + this.rand() * 4), this.emit('oops', { id: q.id }); }
    const clear = this.p.every((p) => Math.abs(p.d - q.d) > 4), side = Math.sign(q.lane), gate = RULE.gates.some((d) => q.d > d - 9 && q.d < d + 1), aim = side * q.lane * (clear && q.d > front ? 0.6 : 1) + 0.35 * Math.sin(this.t * 0.9 + q.ph * 0.1 + q.id) + side * push * 4; if (q.v > 0.3 || q.out > 0) q.x = approach(q.x, side * clamp(aim, clear ? this.p.at(-1).x + 1 : 3.1, gate ? RULE.post - 0.8 : 7), gate ? 2 : 1.2, dt); // between the posts of a gate, not through them
  }
  blow(q, metres) { q.out = q.lie = Math.max(RULE.out, this.len - this.pt); q.from = q.d; q.to = Math.max(0, q.d - metres); q.caught++; q.v = 0; }
  judge(inputs, dt) {
    if (!this.here) for (const p of this.p) { p.judged = false; p.drift = 0; } // somebody walked in or out: the camera may take one for another, so nobody is watched this time
    this.p.forEach((p, who) => {
      if (!p.judged) return; p.hot = p.e > Math.max(RULE.still, p.still) * RULE.rush ? p.hot + dt : 0; const d = this.pt > 0.35 && p.hot > 0.3 ? 1 : Math.max(inputs[who].drift, (inputs[who].stray * RULE.limit) / RULE.legs); if (!p.fresh && d > RULE.limit) return; p.fresh = true; p.drift = d; if (d < RULE.sweat) p.still = clamp(approach(p.still, p.e * 1.25, 1.2, dt), RULE.quiet, RULE.worst); if (d <= RULE.limit) return; // hot: for how long somebody has been too quick, because one bad picture of a hand is over sooner. fresh: a reading taken before mark() still talks about the previous pose
      p.judged = false; p.drift = 0; const was = p.d; this.blow(p, p.caught ? (RULE.blow + RULE.more * Math.min(3, p.row++)) * (1 - RULE.ease * this.aid[who]) : RULE.gift); this.emit('caught', { who, back: was - p.to, first: p.caught === 1 });
    });
  }
  ahead(a, b) { return a.done !== null || b.done !== null ? (a.done ?? Infinity) < (b.done ?? Infinity) : spot(a) > spot(b); }
  place(q) { let n = 1; for (const o of this.all) if (o !== q && this.ahead(o, q)) n++; return n; }
  hud() {
    const [a, b, c] = this.p.map((p) => `${this.place(p)}/${RULE.field}`); // no words here: the lights, the owl and its voice say what to do
    return { a, b, ...(c && { c }), mid: secs(this.left), bar: clamp(Math.max(...this.p.map((p) => p.d)) / RULE.length, 0, 1) };
  }
  cue(i) { // twice is enough; after that only those who miss it
    const p = this.p[i]; if (p.done !== null || p.out) return null; if (this.phase !== 'green') return this.n < 2 || (this.frozen && p.v > 1) ? { icon: 'still', word: vi`Đứng im!`, kind: 'stop' } : null;
    return p.ran < 9 && !this.n ? { icon: 'run', word: vi`Chạy đi!`, kind: 'now' } : p.idle > 1.6 ? { icon: 'run', word: p.hid > 0.5 ? vi`Vung tay cao hơn!` : p.one ? vi`Vung cả hai tay!` : p.e > p.still * 1.15 ? vi`Vung mạnh lên!` : vi`Chạy đi!`, kind: 'now' } : null;
  }
  result() {
    const P = this.p, s = this.solo, a = P[0], far = (p) => Math.min(RULE.length, Math.floor(spot(p))), time = (p) => (p.done === null ? vi`chưa tới` : p.done.toFixed(1).replace('.', comma) + ' s'), join = (f) => P.map(f).join(' : ');
    const best = [...P].sort((x, y) => (this.ahead(x, y) ? -1 : 1)), [x, y] = best, tie = x.done !== null && y.done !== null ? Math.abs(x.done - y.done) < 0.085 : x.done === y.done && Math.abs(spot(x) - spot(y)) < 0.15, rank = P.map((p) => this.place(tie && p === y ? x : p)); // two cameras' readings apart is no win, and shares the place
    const pay = (p, i) => Math.round(clamp(spot(p) / RULE.length, 0, 1) * (4500 + (2530 * (RULE.field - rank[i])) / (RULE.field - 1)) + (p.done === null ? 0 : 1500 + (RULE.time - p.done) * 170)), v = pay(a, 0);
    return { value: v, head: s ? (rank[0] === 1 ? vi`Nhất cả làng!` : rank[0] < 4 ? vi`Lọt tốp ba!` : a.done !== null ? vi`Về tới đích!` : vi`Suýt nữa thôi!`) : undefined, big: s ? vi`Hạng ${rank[0]}` : rank.join(' : '), sub: vi`Thứ hạng giữa ${RULE.field} bạn chạy đua`, winner: tie ? null : P.indexOf(x), stars: stars(s ? v : Math.max(...P.map(pay)), 3000, 9000),
      rows: s ? [[vi`Điểm`, dots(v)], [vi`Hạng`, vi`${rank[0]} trên ${RULE.field}`], [vi`Về đích`, time(a)], [vi`Chạy được`, `${far(a)} m`], [vi`Bị cú thổi bay`, a.caught], [vi`Hạng của máy`, rank[1]]] : [[vi`Hạng`, rank.join(' : ')], [vi`Về đích`, join(time)], [vi`Chạy được, mét`, join(far)], [vi`Bị cú thổi bay`, join((p) => p.caught)]],
      stats: s ? [[`${rank[0]}/${RULE.field}`, vi`thứ hạng`], [a.done === null ? `${far(a)} m` : time(a), a.done === null ? vi`chạy được` : vi`về đích`], [dots(v), vi`điểm`]] : [[Math.min(...rank), vi`hạng cao nhất`], [P.reduce((n, p) => n + p.caught, 0), vi`lần bị thổi bay`]] };
  }
}

// Somebody running on the spot, for keys and for the computer, whose body no camera sees. ph: radians of the stride, k: how big the swing is, 0..1
const limbs = (ph, k) => {
  const { sin, cos } = Math, arm = (s, o) => { const u = 0.5 + 0.5 * sin(ph + o), a = s * (0.25 + 0.45 * k * u), b = s * (0.2 + 2.3 * k * u); return { a, b }; }, hand = (s, q) => ({ x: s * 0.5 + 0.77 * sin(q.a) + 0.71 * sin(q.b), y: -0.77 * cos(q.a) - 0.71 * cos(q.b) });
  const L = arm(-1, 0), R = arm(1, Math.PI), h = { L: hand(-1, L), R: hand(1, R) }; return { arms: { L, R }, hand: h, hx: (h.L.x + h.R.x) / 2, hy: (h.L.y + h.R.y) / 2, elbow: { L: -0.77 * cos(L.a), R: -0.77 * cos(R.a) } };
};

// Runs like a person: tires, stops a moment after the yellow light or a moment too late, is fooled by a fake, and now and then cannot keep still. skill 0..1
export class Bot {
  constructor({ skill = 0.6, rand = Math.random } = {}) { Object.assign(this, { skill, rand, ph: rand() * 6, e: 0, on: false, next: true, wait: 0.25 + rand() * 0.4, seen: 'green', fakes: 0, fooled: 0, drift: 0, base: 0, slip: Infinity, beat: rand() * 9 }); }
  input(G, i, dt) {
    const r = this.rand, bad = 1 - this.skill; this.beat += dt;
    if (G.phase !== this.seen) { this.seen = G.phase; if (G.phase === 'yellow') { this.next = false; this.wait = 0.3 + r() * 0.35 + r() * this.skill * 0.35 + (r() < bad * 0.4 ? r() * 1.2 : 0); } else if (G.phase === 'green') { this.next = true; this.wait = 0.24 + r() * 0.25 + bad * 0.15; } else if (G.phase === 'turn' && this.on && !this.next) this.wait = Math.min(this.wait, 0.25 + r() * 0.25 + (r() < bad * 0.35 ? 0.6 : 0)); }
    if ((this.wait -= dt) <= 0) this.on = this.next; if (G.fakes !== this.fakes) { this.fakes = G.fakes; if (r() < 0.25 + bad * 0.6) this.fooled = 0.9 + r() * 0.4; } this.fooled -= dt; this.slip -= dt;
    const slipping = this.slip < 0 && this.slip > -0.3, go = this.on && !(this.fooled > 0 && this.fooled < 0.75), power = slipping ? 2 : go ? (1.55 + 2 * this.skill) * (1 + 0.12 * Math.sin(this.beat * 0.9) + 0.06 * Math.sin(this.beat * 2.3)) : 0;
    this.e = approach(this.e, power, power ? 8 : 10, dt); this.ph += this.e * 4.4 * dt; this.drift += Math.max(0, this.e - 0.4) * dt; const run = Math.hypot(this.e, 0.5);
    return { ...limbs(this.ph, Math.min(1, this.e / 2.6)), run, energy: run / 1.6, drift: this.drift + this.base * (0.7 + 0.3 * Math.sin(this.beat * 2)), mark: () => { this.drift = 0; this.base = 0.04 + r() * (0.07 + bad * 0.16); this.slip = r() < 0.03 + bad * 0.3 ? 0.2 + r() * 1.4 : Infinity; } };
  }
}
// Every press is a step: six a second are full speed, holding a key is an easy jog. On red one press makes the hero sweat, the second one is seen.
export function keys(K, dt, mem) {
  const hit = K.hits.length, held = K.l || K.r || K.u || K.d; mem.e = Math.min(4, (mem.e ?? 0) * Math.exp(-2.6 * dt) + hit * 1.45); if (held) mem.e = Math.max(mem.e, Math.min(1.9, mem.e + 8 * dt)); mem.ph = (mem.ph ?? 0) + mem.e * 4.4 * dt; mem.drift = (mem.drift ?? 0) + hit * 0.22 + (held ? 0.6 * dt : 0);
  return { ...limbs(mem.ph, Math.min(1, mem.e / 2.6)), run: mem.e, energy: mem.e / 1.6, drift: mem.drift, mark: () => { mem.drift = 0; } };
}
