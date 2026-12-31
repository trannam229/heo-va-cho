// Runs the party games: loads one, feeds it both players' moves, puts its scene on the mountain and poses the heroes in it.
import * as THREE from 'three';
import { height, trackX } from './world.js';
import { PARTY, IDS, SKILL, load, lineup, prize, helped } from './party/list.js';
import { idle, read } from './moves.js';
import { TEAM, flat } from './party/kit.js';
export { PARTY, IDS, SKILL, TEAM, lineup, prize, helped };
const V3 = THREE.Vector3, hand = [new V3(), new V3()], own = [new V3(), new V3()], rand = (a) => (Math.random() - 0.5) * 2 * a, tint = new THREE.Color();

export class Party {
  // env: { scene, hero(i), name(i), spark, snow, fx, synth, say, toast, shake(k), photo(name), calm }
  constructor(env) {
    this.env = env; this.root = new THREE.Group(); env.scene.add(this.root); this.mods = {}; this.busy = {}; this.view = null; this.G = null; this.stop = 0; this.slowT = 0; this.slowK = 1; this.worn = [];
    this.inputs = []; this.keys = [0, 1, 2].map(() => ({ l: 0, r: 0, u: 0, d: 0, hits: [] })); this.mem = [{}, {}, {}];
    this.rings = TEAM.map((c) => { const m = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.49, 48).rotateX(-Math.PI / 2), flat(c, 0.85)); m.visible = false; m.renderOrder = 1; env.scene.add(m); return m; }); // the player's colour under each hero's feet
    const { spark, snow, calm } = env, at = new V3();
    // what a scene may ask the host for
    this.kit = { root: this.root, calm, fx: env.fx, synth: env.synth, say: env.say, toast: env.toast, name: env.name, hero: env.hero, photo: env.photo,
      shake: (k) => !calm && env.shake(k), stop: (sec) => { if (!calm) this.stop = Math.max(this.stop, sec); }, slow: (k, sec) => { this.slowK = k; this.slowT = sec; }, // stop: freeze the picture for a blink on a heavy hit; slow: slow motion. Both only bend the time the scene sees (dt): the rules always run on real time, or a race between two players would be judged wrongly
      hush: (on) => env.hush?.(on), // take the music away for a moment of suspense
      world: (v, x, y, z) => v.set(x, y, z).add(this.root.position),
      // glowing sparks from a point in the arena. force: speed in m/s, up: extra lift, grav: how hard they fall, dz: speed towards the camera, where the scenery moves past an arena that stays
      burst: (x, y, z, { n = 24, color = '#ffc52e', force = 3, up = 1, life = 0.6, size = 0.13, grav = 6, spread = 0, dz = 0 } = {}) => { tint.set(color); for (let i = 0; i < (calm ? n / 4 : n); i++) spark.emit(at.set(x, y, z).add(this.root.position).x + rand(spread), at.y + rand(spread), at.z + rand(spread), rand(force), rand(force) + up, rand(force) + dz, tint.r, tint.g, tint.b, life * (0.6 + Math.random() * 0.7), grav, size); },
      // soft powder: snow, dust, steam, flour
      puff: (x, y, z, { n = 12, color = '#ffffff', force = 1.4, up = 0.8, life = 0.9, size = 0.3, grav = 1, grow = 1.2, alpha = 0.7, spread = 0.1, dz = 0 } = {}) => { tint.set(color); for (let i = 0; i < (calm ? n / 3 : n); i++) snow.emit(x + this.root.position.x + rand(spread), y + this.root.position.y + rand(spread), z + this.root.position.z + rand(spread), rand(force), rand(force) * 0.6 + up, rand(force) + dz, tint.r, tint.g, tint.b, life, grav, size, alpha, grow); },
      // wield: something in the hero's OWN hand 'L' or 'R', grip at the origin, hanging along -y, turned by the pose's `tool`. attach: give hero i something to hold in the hand on that side of the SCREEN (it hangs along -y from the palm), or to wear (origin at the middle of the head, y up, face towards -z)
      attach: (i, side, o) => { const h = env.hero(i); h.arms[side === 'L' ? 1 : 0].e.add(o); o.position.set(0, -0.36, 0); this.worn.push(o); return o; }, wield: (i, side, o) => { env.hero(i).wrists[side === 'L' ? 0 : 1].add(o); this.worn.push(o); return o; }, wear: (i, o) => { env.hero(i).head.add(o); this.worn.push(o); return o; }, drop: (o) => { o.removeFromParent(); this.worn = this.worn.filter((x) => x !== o); } };
  }
  ready(id) { return !!this.mods[id]; }
  load(id) { return this.mods[id] ? Promise.resolve(this.mods[id]) : (this.busy[id] ??= load(id).then((m) => { m.scene = new m.View(this.kit); return (this.mods[id] = m); }).finally(() => { delete this.busy[id]; })); }
  // Put one game's scene on show. Returns false while it is still loading.
  show(id) { const m = this.mods[id]; if (!m) return false; if (this.view !== m.scene) { this.hide(); this.view = m.scene; this.view.g.visible = true; } this.mod = m; this.id = id; return true; }
  hide() { this.env.hush?.(false); this.rings.forEach((r) => (r.visible = false)); if (!this.view) return; this.view.leave(); this.view.g.visible = false; this.view = null; this.G = null; this.undress(); }
  undress() { this.worn.forEach((o) => o.removeFromParent()); this.worn = []; }
  start(id, players, level = 0.6, seedRand = Math.random, aid = [0, 0, 0]) { this.show(id); this.undress(); this.players = players; this.bot = new this.mod.Bot({ skill: players === 1 ? level : 1, rand: seedRand }); this.stop = this.slowT = 0; this.mem = [{}, {}, {}]; this.keys.forEach((k) => Object.assign(k, { l: 0, r: 0, u: 0, d: 0, hits: [] })); this.G = new this.mod.Game({ solo: players === 1, seats: Math.max(2, players), rand: seedRand, aid }); this.inputs = Array.from({ length: this.G.seats }, idle); this.view.enter(this.G); }
  end() { this.env.hush?.(false); if (this.view) this.view.leave(); this.G = null; this.undress(); }
  press(i, k, on, live = true) { const K = this.keys[i]; if (on && live && !K[k]) K.hits.push(k); K[k] = on ? 1 : 0; }

  // guess: the model that reads fingers is missing, so the height of the hands stands in for their number
  look(body, now) { const q = read(body, now); if (this.guess && q.hy !== null) q.count = Math.round(Math.min(5, Math.max(0, ((q.hy + 0.9) / 1.7) * 5))); return q; }
  // bodies: the tracked players, or null for keys
  sense(bodies, now, dt) { for (let i = 0; i < this.players; i++) this.inputs[i] = bodies ? this.look(bodies[i], now) : { ...idle(), ...this.mod.keys(this.keys[i], dt, this.mem[i], this.G) }; if (this.players === 1) this.inputs[1] = { ...idle(), ...this.bot.input(this.G, 1, dt) }; this.keys.forEach((k) => (k.hits = [])); }
  step(dt) { this.G.update(dt, this.inputs); for (const e of this.G.take()) this.view.react(e, this.G); }
  get place() { return this.view?.place ?? 1540; }
  // mode: 'play' (a round, from the countdown to the last whistle) or 'pose' (menu, lobby, results). live[i]: that player's body, or null. count: how many play. joy: null, or in the results who won: 0, 1, 2, or 3 for everybody
  draw(real, clock, mode, live, count, joy = null) {
    const v = this.view; if (!v) return; let dt = real; if (this.stop > 0) { this.stop -= real; dt *= 0.05; } else if (this.slowT > 0) { this.slowT -= real; dt *= this.slowK; } const d = v.place; this.root.position.set(trackX(d), height(d - (v.depth ?? 4), 0) + v.lift, -d);
    const G = mode === 'play' ? this.G : null; v.update(G, dt, clock); this.root.updateMatrixWorld(true);
    for (let i = 0; i < 3; i++) {
      const on = i < (G?.seats ?? count), h = this.env.hero(i, on); if (!h) continue; const inp = G ? this.inputs[i] : live[i] ? { ...idle(), arms: live[i].arms, crouch: live[i].crouch } : idle();
      const p = !on ? null : G ? v.hero(i, G, inp, dt, clock) : { ...(v.spots[i] ?? v.spots[0]), ...(count === 2 ? {} : { x: (i - (count - 1) / 2) * 1.6 }), yaw: 0, arms: 'live', ...(joy === null ? {} : joy === i || joy === 3 ? { cheer: !live[i], joy: 0.6 } : { bow: 0.25, look: 0.3 }) }; h.root.visible = h.shadow.visible = !!p; if (p) this.pose(h, p, inp, i, dt, clock); const r = this.rings[i]; if ((r.visible = !!p && !p.noShadow && p.ring !== false)) this.kit.world(r.position, p.x ?? 0, (p.floor ?? 0) + 0.05, p.z ?? 0);
    }
  }
  /* pose, everything optional:
     x y z yaw        where it stands and which way it turns; yaw 0 faces the camera, positive turns to the screen's right, more than 1.6 shows its back
     scale squash     size, and squash 0..1 flattens it (for a landing or a blow)
     arms             'live' mirrors the player's real arms; or { L: {a,b}, R: {a,b} } angles as in list.js, L = the arm on the screen's left; or null to let them hang
     hold             { L: [x,y,z], R: [x,y,z] } puts those hands exactly there in the arena, whatever `arms` says
     crouch lean      0..1 knees; -1..1 tips the body to the screen's right
     bow twist roll pitch   bend forward, turn the chest, roll and pitch the whole body, in radians
     run              { ph, k }: running on foot, ph the stride in radians, k 0..1 how big the steps are
     cheer air tumble joy look speed stroke dance   as in heroes.js animate(); tumble runs 1 -> 0 and turns a somersault
     noShadow         no shadow and no coloured ring on the floor; ring: false leaves out only the ring; floor: how high the floor under the hero is
   Whole-body movement (js/party/form.js makes these; spread a form into the pose). The HERO'S OWN frame: metres at scale 1 from the floor under it, x its right, y up, z forward; L R its own hands and feet
     feet { L, R: [x, z, lift, yaw, heel] }  shift [x, z]  sink  hips  side  head  tip   as in heroes.js animate(); hips, head, tip and twist turn to the hero's left when positive
     up               added to y (a jump)
     hands { L, R: [x, y, z] }   puts those hands there; `hold` (arena, screen sides) wins over it. elbow { L, R: [x, y, z] }: where that elbow points
     tool { L, R: [dx, dy, dz, open] }   the way the thing in that hand points (hold it with kit.wield) */
  pose(h, p, inp, i, dt, clock) {
    if (h.skis !== false) { h.skis = false; h.deck = true; } const away = Math.abs(p.yaw ?? 0) > 1.6, y = (p.y ?? 0) + (p.up ?? 0), live = p.arms === 'live' ? inp?.arms : p.arms, w = this.kit.world, s = p.scale ?? 1, q = p.squash ?? 0;
    w(h.root.position, p.x ?? 0, y, p.z ?? 0); w(h.shadow.position, p.x ?? 0, (p.floor ?? 0) + 0.03, p.z ?? 0); h.shadow.visible = !p.noShadow; h.root.scale.set(s * (1 + q * 0.5), s * (1 - q * 0.75), s * (1 + q * 0.5));
    let hold = null; if (p.hold) { hold = [null, null]; for (const k of ['L', 'R']) { const t = p.hold[k], n = (k === 'L') !== away ? 1 : 0; if (t) hold[n] = Array.isArray(t) ? w(hand[n], ...t) : hand[n].copy(t).add(this.root.position); } }
    h.root.rotation.set(p.pitch ?? 0, Math.PI + (p.yaw ?? 0), 0, 'YXZ'); h.root.updateMatrixWorld(true);
    if (p.hands) for (const k of ['L', 'R']) { const t = p.hands[k], n = k === 'R' ? 1 : 0; if (t && !hold?.[n]) (hold ??= [null, null])[n] = h.root.localToWorld(own[n].set(t[0], t[1], -t[2])); } // the hero faces -z before it is turned
    h.animate(dt, clock, { dance: p.dance ?? { bob: Math.sin(clock * 3 + i * 2) * 0.22 - 0.2, sway: 0, foot: 0, lift: 0 }, arms: live ?? null, facing: !away, exact: !!live, crouch: p.crouch ?? 0, lean: (p.lean ?? 0) * (away ? 1 : -1), yaw: Math.PI + (p.yaw ?? 0), pitch: p.pitch ?? 0, roll: (p.roll ?? 0) * (away ? 1 : -1), speed: p.speed ?? 0, run: p.run ?? null, air: !!p.air, trick: null, tumble: p.tumble ?? 0, height: y - (p.floor ?? 0), wedge: 0, cheer: !!p.cheer, look: p.look ?? 0, joy: p.joy ?? 0, bow: p.bow ?? 0, twist: p.twist ?? 0, stroke: p.stroke ?? null, hold, feet: p.feet ? [p.feet.L, p.feet.R] : null, shift: p.shift, sink: p.sink, hips: p.hips, side: p.side, head: p.head, tip: p.tip, elbow: p.elbow, tool: p.tool });
  }
}
