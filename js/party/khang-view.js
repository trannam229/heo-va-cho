// Đánh khăng, the scene: a dry rice field after the harvest, with haystacks, the village behind its bamboo, a buffalo, and the snow folk who came to watch. The countryside here is also the ground of the baseball game.
import { vi } from '../lang.js';
import { THREE, Scene, Crowd, paint, mesh, group, box, pole, ball, cone, solid, glow, flat, tex, SHAPES, COLORS, PLAY, limb, egg, coat, clamp, damp, lerp, ease } from './kit.js';
import { many, put } from './water.js';
import { form, mix, follow } from './form.js';
import { RULE, airY } from './khang.js';
import { rng } from '../world.js';
const { sin, cos, abs, min, max, hypot, atan2, PI } = Math, V3 = THREE.Vector3, at = new V3(), e2 = new V3(), l2 = new V3();

/* ---------- shared with the baseball scene ---------- */
// A field of cut rice: the ground with its stubble, haystacks, houses, bamboo, areca palms, a buffalo and hills that close the view. clear(x, z): true where nothing may stand
export function countryside(g, { seed = 7, half = 60, clear = (x, z) => hypot(x, z) < 8, paint: draw, size = 2048 } = {}) {
  const R = rng(seed), k = size / (half * 2), face = tex(size, size, (c, W) => {
    c.fillStyle = '#c39a55'; c.fillRect(0, 0, W, W); for (let i = 0; i < 5200; i++) { c.fillStyle = ['#d9b56c55', '#a97c3d55', '#e6c87f44', '#8c7a3a44'][i % 4]; c.beginPath(); c.ellipse(R() * W, R() * W, 4 + R() * 26, 3 + R() * 12, R() * 3, 0, 7); c.fill(); }
    c.strokeStyle = '#8b6a3d'; c.lineWidth = 0.35 * k; for (let z = -half; z < half; z += 17) { c.beginPath(); c.moveTo(0, (z + half) * k); c.lineTo(W, (z + half + 1) * k); c.stroke(); } for (let x = -half + 6; x < half; x += 23) { c.beginPath(); c.moveTo((x + half) * k, 0); c.lineTo((x + half - 1.5) * k, W); c.stroke(); } // the bunds between the plots
    draw?.(c, (x) => (x + half) * k, (z) => (z + half) * k, k);
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, half * 2).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: face, roughness: 0.95 })); floor.receiveShadow = true; g.add(floor);
  const away = (x, z, d = hypot(x, z)) => (clear(x, z) ? [(x * 55) / d, (z * 55) / d] : [x, z]); // what would stand in the way of the game goes further out
  // stubble: short cut stalks in rows
  const tuft = mesh([0, 1, 2, 3].map((i) => paint(cone(0.018, 0.16, 4), i % 2 ? '#d8b565' : '#b99245', { r: [0.3 * sin(i * 2), 0, 0.3 * cos(i * 2)], t: [0.04 * cos(i * 1.7), 0.07, 0.04 * sin(i * 1.7)] }))).geometry, stubble = many(tuft, solid(), 2600, g, false);
  for (let i = 0, n = 0; n < 2600 && i < 9000; i++) { const x = (R() - 0.5) * 56, z = 10 - R() * 56; if (clear(x, z)) continue; put(stubble, n++, Math.round(x / 0.55) * 0.55 + R() * 0.12, 0, z, { ry: R() * 6, s: 0.6 + R() * 0.7 }); }
  // haystacks: a fat cone of straw around its pole
  const stack = mesh([paint(new THREE.LatheGeometry([[0, 0], [0.95, 0], [1.2, 0.55], [1.05, 1.3], [0.62, 2.0], [0.12, 2.55], [0, 2.6]].map((p) => new THREE.Vector2(...p)), 18), '#e0b652'), ...[0.5, 1.15, 1.75].map((y, i) => paint(new THREE.TorusGeometry([1.21, 1.11, 0.76][i], 0.07, 6, 22), '#b98f37', { r: [PI / 2, 0, 0], t: [0, y, 0] })), paint(pole(0.07, 1.1, 6), '#6b4a2c', { t: [0, 2.9, 0] })]).geometry, hay = many(stack, solid(), 9, g);
  [[-9, -4, 1], [10.5, -7, 1.15], [-13, -19, 1.2], [14, -24, 0.9], [-7.5, 4, 0.7], [17, -3, 1], [-19, -35, 1.1], [8, -48, 1.2], [-4, -52, 1]].forEach(([x, z, s], i) => { const [u, w] = away(x, z); put(hay, i, u, 0, w, { s }); });
  // the village: houses, their lit windows, a hedge of bamboo all round
  const homes = [[-24, -30, 0.7], [-16, -52, -0.2], [13, -54, 0.15], [27, -34, -0.8], [-30, -10, 1.3], [29, -8, -1.3]], H = [], L = []; for (const [x, z, r] of homes) { const [u, w] = away(x, z), m = (q) => q.rotateY(r).translate(u, 0, w); H.push(m(SHAPES.house())); L.push(m(SHAPES.houseGlow())); } mesh(H, solid(), g); mesh(L, glow(1.5), g).castShadow = false;
  const bam = many(SHAPES.bamboo(), solid(), 70, g, false); for (let i = 0; i < 70; i++) { const a = PI * (0.62 + (i / 69) * 1.76), r = 52 + R() * 6; put(bam, i, cos(a) * r * 0.85, 0, sin(a) * r, { ry: R() * 6, s: 0.8 + R() * 0.6 }); }
  const palm = mesh([limb([0, 0, 0], [0.15, 5.2, 0], 0.11, '#9a8a6a', 8, 3), ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * PI * 2; return paint(cone(0.34, 2.2, 4), i % 2 ? '#3f8a45' : '#56a350', { s: [1, 1, 0.14], r: [0, 0, -PI / 2 - 0.45], t: [1.05, -0.3, 0] }).rotateY(a).translate(0.15, 5.4, 0); }), egg(0.15, 5.0, 0.12, 0.22, 0.3, 0.22, '#d98a2a')]).geometry, palms = many(palm, solid(), 9, g); [[-12, -9], [12.5, -14], [-20, -24], [21, -20], [-9, -44], [18, -44], [-27, 2], [24, 6], [3, -56]].forEach(([x, z], i) => { const [u, w] = away(x, z); put(palms, i, u, 0, w, { ry: i * 2, s: 0.85 + (i % 3) * 0.2 }); });
  const hills = []; for (let i = 0; i < 17; i++) { const a = PI * (0.7 + (i / 16) * 1.6); hills.push(paint(ball(1, 2), i % 2 ? '#7f9a63' : '#93a86c', { s: [13 + (i % 3) * 4, 5 + (i % 4) * 2.2, 8], t: [cos(a) * 72, -1.5, sin(a) * 72], snow: 0.75 })); } mesh(hills, solid(), g).receiveShadow = false;
  // a water buffalo, resting
  mesh([egg(0, 0.75, 0, 0.9, 0.55, 0.5, '#57525a'), egg(1.0, 0.95, 0, 0.34, 0.3, 0.28, '#615b63'), egg(1.32, 0.86, 0, 0.2, 0.16, 0.18, '#857c7a'), ...[-1, 1].flatMap((s) => [limb([1.0, 1.2, s * 0.14], [0.82, 1.42, s * 0.56], 0.045, '#d8ccb4', 6, 3), limb([0.55, 0.5, s * 0.28], [0.6, 0.04, s * 0.3], 0.13, '#4c474f', 8, 3), limb([-0.55, 0.5, s * 0.28], [-0.5, 0.04, s * 0.3], 0.13, '#4c474f', 8, 3), egg(1.2, 1.05, s * 0.2, 0.035, 0.035, 0.035, '#141118', { d: 1 })]), limb([-0.85, 0.95, 0], [-1.1, 0.35, 0.1], 0.035, '#3c3840', 5, 2)], solid(), g).position.set(away(-11.5, -14)[0], 0, away(-11.5, -14)[1]);
  return { floor, rand: R };
}
// a soft round shadow on the ground, for a thing in the air
export const blob = (g, r = 0.16) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 20).rotateX(-PI / 2), flat('#3a2408', 0.4)); m.renderOrder = 1; g.add(m); return m; };
// a tail behind a fast thing
export class Trail {
  constructor(g, color = '#fff6c8', n = 18, r = 0.06) { this.n = n; this.m = many(ball(r, 1), flat(color, 0.55), n, g, false); this.p = Array.from({ length: n }, () => new V3()); this.clear(); }
  clear() { this.used = 0; this.head = 0; this.m.visible = false; }
  add(v, k = 1) { this.p[this.head].copy(v); this.head = (this.head + 1) % this.n; this.used = min(this.used + 1, this.n); for (let i = 0; i < this.n; i++) { const q = this.p[(this.head - 1 - i + this.n * 2) % this.n], s = i < this.used ? 1 - i / this.n : 0.0001; put(this.m, i, q.x, q.y, q.z, { s: s * k }); } this.m.instanceMatrix.needsUpdate = true; this.m.visible = true; }
}
// the point of the hero's own frame (x its right, z forward) in the arena, for a hero at (x, z) turned by yaw
export const inArena = (v, x, z, yaw, h) => v.set(x - cos(yaw) * h[0] + sin(yaw) * h[2], h[1], z + sin(yaw) * h[0] + cos(yaw) * h[2]);
// When an event is told late the picture does not jump: it runs a little faster until it has caught up
export const caughtUp = (shown, real, dt, k = 1.9) => min(real, max(shown + dt * k, real - 0.25));

/* ---------- đánh khăng ---------- */
// where the striker stands for mắm and gà (x to the side of the lò), so that the form's cái meets the con at z = MET; where the con lies to be tapped
const STAND = { x: 0.9, z: -0.82 }, MET = -0.15, TAP = -0.38;
const CON = 0.42, stickCai = () => mesh([limb([0, 0.09, 0], [0, -0.56, 0], 0.032, '#f0c873', 10, 3), coat(new THREE.TorusGeometry(0.025, 0.008, 6, 14), COLORS.pink, { r: [PI / 2, 0, 0], t: [0, 0.03, 0] }), coat(new THREE.TorusGeometry(0.025, 0.008, 6, 14), COLORS.sun, { r: [PI / 2, 0, 0], t: [0, -0.02, 0] }), egg(0, -0.58, 0, 0.036, 0.028, 0.036, '#e6335a', { d: 1 })]);
const stickCon = () => mesh([limb([-CON / 2 + 0.02, 0, 0], [CON / 2 - 0.02, 0, 0], 0.042, '#fff0c4', 10, 2), ...[-1, 1].map((s) => coat(pole(0.045, 0.06, 12), '#e6335a', { r: [0, 0, PI / 2], t: [s * 0.12, 0, 0] })), coat(pole(0.045, 0.05, 12), COLORS.teal, { r: [0, 0, PI / 2] })]);

export class View extends Scene {
  place = 1540; lift = 30; high = true; spots = [{ x: -0.9, z: 1.9 }, { x: 0.9, z: 1.9 }];
  build() {
    const g = this.g; countryside(g, { seed: 9, clear: (x, z) => abs(x) < 2.2 + max(0, -z) * 0.55 && z < 6 && z > -34, paint: (c, X, Z, k) => { // the swept earth around the lò
      const r = c.createRadialGradient(X(0), Z(0), 0, X(0), Z(0), 5.5 * k); r.addColorStop(0, '#a5764a'); r.addColorStop(0.6, '#b3875299'); r.addColorStop(1, '#b3875200'); c.fillStyle = r; c.fillRect(X(-6), Z(-6), 12 * k, 12 * k); c.fillStyle = '#00000018'; for (let i = 0; i < 900; i++) c.fillRect(X((sin(i * 12.9) * 43758) % 4), Z((sin(i * 78.2) * 23421) % 4), 2, 2); } });
    // the lò: a slot scraped in the earth, with what came out of it beside it
    mesh([paint(new THREE.CircleGeometry(1, 24), '#2e1a0e', { s: [0.1, 0.055, 1], r: [-PI / 2, 0, 0], t: [0, 0.006, 0] }), paint(new THREE.TorusGeometry(1, 0.16, 8, 24), '#7d5230', { s: [0.115, 0.07, 0.11], r: [-PI / 2, 0, 0], t: [0, 0.004, 0] }), ...[0, 1, 2, 3, 4].map((i) => paint(ball(0.02 + (i % 2) * 0.012, 0), '#8a5c36', { t: [0.16 + i * 0.025, 0.012, 0.03 - (i % 3) * 0.05] }))], solid(), g);
    // mats of rice drying in the yard
    for (const [x, z, r] of [[-4.6, -1.5, 0.3], [5.2, 1.2, -0.5]]) { const mat = mesh([paint(box(2.2, 0.03, 1.5), '#caa25c'), paint(box(2.0, 0.04, 1.3), '#f1cd63'), ...Array.from({ length: 40 }, (_, i) => paint(ball(0.035, 0), i % 2 ? '#ffd873' : '#e8bd4e', { t: [((i * 0.618) % 1 - 0.5) * 1.9, 0.02, ((i * 0.375) % 1 - 0.5) * 1.2] }))], solid(), g); mat.position.set(x, 0.02, z); mat.rotation.y = r; }
    const seats = []; for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1, n = i >> 1; seats.push({ x: s * (3.6 + (n % 2) * 0.9 + n * 0.45), z: 2 - n * 2.7, face: -s * 1.25, s: 0.58 }); } this.crowd = new Crowd(g, seats);
    this.cai = stickCai(); this.con = stickCon(); g.add(this.con); this.walker = stickCai(); g.add(this.walker); this.marks = many(new THREE.CircleGeometry(0.07, 12).rotateX(-PI / 2), flat('#fff3c0', 0.95), 80, g, false); this.marks.count = 0; // a mark for every length
    this.shadow = blob(g, 0.14); this.trail = new Trail(g, '#fff2c0', 20, 0.06);
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.028, 8, 40), new THREE.MeshBasicMaterial({ color: '#4ff0c0', transparent: true, depthTest: false, toneMapped: false })); this.ring.renderOrder = 5; g.add(this.ring);
    this.dots = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthTest: false, toneMapped: false })); m.renderOrder = 6; g.add(m); return m; });
    this.pos = new V3(); this.enter(null);
  }
  enter(G) {
    this.G = G; this.trail?.clear(); this.shown = 0; this.spin = 0; this.m = [0, 1].map(() => ({ k: 0, anim: null, x: 0.8, z: RULE.stand, ph: 0, held: null })); this.turn = -1; this.flip = G && G.bat !== 0 ? 1 : 0; if (this.cai) { this.kit.drop(this.cai); } this.holder = null;
  }
  leave() { this.kit.drop(this.cai); this.holder = null; }
  update(G, dt, clock) {
    this.crowd.update(dt); const con = this.con, P = this.pos; if (G) this.flip = damp(this.flip, G.bat === 0 ? 0 : 1, 3.2, dt);
    this.ring.visible = false; this.dots.forEach((d) => (d.visible = false)); this.walker.visible = false; this.shadow.visible = false; if (!G || G.phase !== 'measure') this.marks.count = 0;
    if (!G) { P.set(0, 0.04, 0); con.position.copy(P); con.rotation.set(0, 0.3, 0); this.trail.clear(); return; }
    if (G.n !== this.turn) { this.turn = G.n; this.trail.clear(); this.shown = 0; this.spin = 0; this.m.forEach((m) => { m.anim = null; }); }
    const B = G.bat, s = G.stage, V = this.m[B], side = G.p[B].hand, a = G.air, h = G.hit;
    let flying = false;
    if (G.phase === 'ready' || G.phase === 'act') {
      this.trail.clear();
      if (s === 'mam') { inArena(P, -side * STAND.x, STAND.z, (side * PI) / 2, [-side * 0.22, 1.12, 0.45]); con.rotation.set(0, 0.4, 0.2); }
      else if (s === 'ga') { P.set(0, 0.09, TAP); con.rotation.set(0, PI / 2, -0.42); }
      else { P.set(0, 0.045, 0); con.rotation.set(0, 0, 0); }
    } else if (G.phase === 'air' && a) {
      this.shown = caughtUp(this.shown, G.t - a.t0, dt); const t = this.shown, u = ease(t, 0, 0.3); flying = true;
      if (a.kind === 'toss') P.set(lerp(a.s * (0.45 - STAND.x), 0, u), airY(a, t), lerp(STAND.z - a.s * 0.22, MET, u)); else P.set(0, airY(a, t), lerp(TAP, MET, u));
      this.spin += dt * 9; con.rotation.set(0, 0.5, this.spin);
    } else if (h) { // flying, caught, or lying where it came to rest
      this.shown = G.phase === 'fly' ? caughtUp(this.shown, G.t - h.t0, dt) : h.caught ? G.spot.t : min(h.path.end, this.shown + dt * 2.2); const t = this.shown;
      if (h.caught && G.phase === 'measure') { const f = this.m[G.field]; P.copy(f.held ?? h.path.at(t, at)); con.rotation.set(0, 0, 0.3); }
      else { h.path.at(t, P); const down = t > h.path.land.t; this.spin += dt * (down ? max(0, 16 * (1 - (t - h.path.land.t) / 0.8)) : 34); con.rotation.set(down ? 0 : sin(t * 7) * 0.4, 0.5 + h.az * 0.02, down && t > h.path.end - 0.3 ? 0 : this.spin); flying = t < h.path.end; }
    } else { P.set(0, 0.045, 0.12); con.rotation.set(0, 0.6, 0); } // a miss: it drops beside the hole
    if (G.phase === 'measure' && !h && a) P.set(-a.s * 0.12, 0.045, -0.2);
    con.position.copy(P); con.scale.setScalar(G.phase === 'fly' || G.phase === 'measure' ? clamp(hypot(P.x, P.z) / 5, 1, 2.8) : 1); // far off it is drawn bigger, or nobody sees it
    if (flying) this.trail.add(P); else this.trail.clear();
    this.shadow.visible = P.y > 0.12; this.shadow.position.set(P.x, 0.012, P.z); this.shadow.scale.setScalar(max(0.4, 1.3 - P.y * 0.12));
    // where to put the hands, for the one in the field
    if (G.phase === 'fly' && G.spot && !h.decided) { const sp = G.spot, left = sp.t - (G.t - h.t0); this.ring.visible = left > -0.1; this.ring.position.set(sp.x, sp.y, sp.z); this.ring.scale.setScalar(1 + clamp(left, 0, 1.2) * 0.75); this.ring.material.opacity = clamp(1.2 - left * 0.4, 0.35, 1); this.ring.material.color.set(left < 0.22 ? '#ffffff' : '#4ff0c0'); this.ring.rotation.set(0, 0, 0); }
    // the stick that walks out to where it lies, end over end, and counts
    if (G.phase === 'measure' && h && !h.caught && G.pts > 0) { const r = h.path.rest, long = G.stage === 'ga' ? RULE.con : RULE.cai, k = clamp((G.pt - 0.15) / max(0.3, G.dur - 0.7), 0, 1), far = G.dist * k, yaw = atan2(r.x, r.z), step = long * 1.3, u = (far / step) % 1;
      this.walker.visible = true; this.walker.position.set(sin(yaw) * far, 0.08 + sin(u * PI) * 0.45, cos(yaw) * far); this.walker.rotation.set(u * PI, yaw, 0, 'YXZ'); this.walker.scale.setScalar(1.9);
      const n = min(80, (far / step) | 0); for (let i = 0; i < n; i++) put(this.marks, i, sin(yaw) * (i + 1) * step, 0.012, cos(yaw) * (i + 1) * step); this.marks.count = n; this.marks.instanceMatrix.needsUpdate = true; if (((far / step) | 0) !== this.ticked && k < 1) { this.ticked = (far / step) | 0; if (this.ticked % 3 === 0) this.kit.fx('tick', 0.4); } }
  }
  hero(i, G, inp, dt, clock) {
    const B = G.bat, stage = G.stage, f = inp.fine, m = this.m[i], side = G.p[i].hand, hand = side > 0 ? 'R' : 'L';
    if (i === B) {
      if (this.holder !== `${i}${hand}`) { this.kit.drop(this.cai); this.kit.wield(i, hand, this.cai); this.holder = `${i}${hand}`; }
      const L = f.at('L'), R = f.at('R'), mine = f.at(hand), start = inp.ev.find((e) => e.k === 'start');
      let name = stage === 'cay' ? 'flip' : stage === 'mam' ? 'toss' : 'tap', k;
      const swinging = m.anim && G.t - m.anim.t < 0.9;
      if (name === 'flip') {
        if (G.phase === 'fly' && G.hit && m.anim?.hit !== G.hit) m.anim = { t: G.hit.t0, hit: G.hit, from: m.k };
        k = m.anim ? lerp(m.anim.from, 1, ease(G.t - m.anim.t, 0, 0.26)) : clamp((max(L.y, R.y) - RULE.low) / 1.8, 0, 0.55); // the stick rises with the hands
      } else if (name === 'toss' || name === 'tap') {
        if (G.phase === 'air' && G.air && !m.anim && (start && start.dir.x * G.air.s < -0.4 || G.air.swung)) m.anim = { t: G.t - (start?.age ?? 0) - 0.02, from: m.k };
        if (G.phase === 'fly' && G.hit && !m.anim) m.anim = { t: G.hit.t0 - 0.05, from: 0.3 };
        if (m.anim) { const u = G.t - m.anim.t; k = u < 0.12 ? lerp(m.anim.from, 0.55, ease(u, 0, 0.12)) : lerp(0.55, 1, ease(u, 0.12, 0.3)); if (u > 0.8 && G.phase === 'air') m.anim = null; }
        else if (name === 'tap') { const a = G.air; k = G.phase === 'air' ? lerp(0.15, 0.32, ease(G.t - a.t0, 0.14, 0.4)) : clamp(-mine.y * 0.14, 0, 0.14); }
        else k = G.phase === 'air' ? 0.25 : clamp((1 - mine.x * side) * 0.12, 0, 0.3);
      }
      m.k = m.anim ? k : damp(m.k, k, 30, dt);
      const low = stage === 'cay', x = low ? -side * 0.62 : -side * STAND.x, z = low ? 0.4 : STAND.z, yaw = low ? PI - side * 0.75 : (side * PI) / 2; // cầy: half sideways, so that the stick under the con is seen
      const height = m.anim && stage !== 'cay' && G.air ? clamp(airY(G.air, G.air.ideal), 0.75, 1.4) : undefined;
      let p = form(name, m.k, { hand, ...(height === undefined ? {} : { height }) });
      if (name === 'tap' && !m.anim) { const d = 1 - clamp(abs(m.k - 0.15) / 0.2, 0, 1); p.sink += 0.14 * d; p.bow += 0.2 * d; p.hands[hand] = [p.hands[hand][0], p.hands[hand][1] - 0.24 * d, p.hands[hand][2]]; } // down to the ground for the tap
      if (stage === 'mam' && !swinging) { const other = side > 0 ? 'L' : 'R', tossed = G.phase === 'air' ? ease(G.t - G.air.t0, 0, 0.25) : 0, o = f.at(other); p = follow(p, other, { x: o.x, y: lerp(o.y, 0.55, tossed) }, G.phase === 'air' ? 1 - ease(G.t - G.air.t0, 0.3, 0.6) : 0.55, null, false); }
      this.pose = { x, z, yaw }; return { x, z, yaw, arms: null, ...p, joy: G.phase === 'measure' && G.pts > 0 ? 0.6 : 0 };
    }
    // the one in the field: waits out there, runs to where it will come down, and puts both hands where the player puts them
    const sp = G.phase === 'fly' || G.phase === 'measure' ? G.spot : null, tx = sp ? sp.x + sp.u * 0.36 : 0.8, tz = sp ? sp.z - 0.45 : RULE.stand;
    if (G.phase === 'ready' || G.phase === 'act') { if (m.turn !== G.n) { m.turn = G.n; m.x = 0.8; m.z = RULE.stand; } }
    const wx = m.x, wz = m.z; m.x = damp(m.x, tx, 5, dt); m.z = damp(m.z, tz, 5, dt); const speed = dt ? hypot(m.x - wx, m.z - wz) / dt : 0; m.ph += speed * dt * 3.2;
    const x = m.x + f.x * 0.36 * -1, z = m.z;
    let p = form('ready', 0, {}); const up = max(f.at('L').y, f.at('R').y);
    for (const hnd of ['L', 'R']) p = follow(p, hnd, f.at(hnd), 1, null, false);
    for (const hnd of ['L', 'R']) p.hands[hnd] = [p.hands[hnd][0], p.hands[hnd][1], 0.45];
    const low = up < -0.2;
    m.held = inArena(m.held ?? new V3(), x, z, 0, [(p.hands.L[0] + p.hands.R[0]) / 2, (p.hands.L[1] + p.hands.R[1]) / 2, 0.45]);
    if (G.phase === 'fly' && G.spot && !G.hit.decided) this.dots.forEach((d, q) => { d.visible = true; inArena(d.position, x, z, 0, p.hands[q ? 'R' : 'L']); });
    return { x, z, yaw: 0, arms: null, ...p, sink: low ? 0.16 : 0.07, bow: low ? 0.2 : 0.04, run: speed > 0.6 ? { ph: m.ph, k: min(1, speed / 4) } : undefined, joy: G.note === 'caught' && G.phase === 'measure' ? 1 : 0, cheer: G.note === 'caught' && G.phase === 'measure' && G.pt > 0.5 };
  }
  stacked(G) { return G.solo ? false : 'cols'; }
  berths() { return [this.kit.name(0), this.kit.name(1)]; }
  camera(eye, look, G, wide, i) {
    if (!G.solo) return this.role(eye, look, G, wide, i ?? 0);
    // alone, the camera changes side with every turn: it swings round over the field, not through it
    this.role(eye, look, G, wide, G.bat); if (this.flip > 0.001) { this.role(e2, l2, G, wide, 1 - G.bat); const f = this.flip, arc = sin(f * PI); eye.lerp(e2, f); look.lerp(l2, f); eye.x += arc * 7; eye.y += arc * 4; }
  }
  role(eye, look, G, wide, me) {
    const batting = me === G.bat, h = G.hit, side = G.p[G.bat].hand;
    if (batting) {
      if (G.phase === 'measure' && h && !h.caught && G.pts > 0) { const w = this.walker.position; eye.set(w.x + side * 2.2, 2.3 + wide * 1.6, w.z + 3.4 + wide * 3); look.set(w.x, 0.2, w.z - 1.2); } // beside the stick that walks out and counts
      else if ((G.phase === 'fly' || G.phase === 'measure') && h) { const t = G.phase === 'fly' ? G.t - h.t0 : h.path.end, p = h.path.at(G.phase === 'measure' && h.caught ? G.spot.t : t, at), back = G.phase === 'measure' ? 1 : ease(t, 0, 0.8); eye.set(p.x * 0.6 + side * 0.9, 2.2 + p.y * 0.4 + back * 1.4 + wide * 2, 4 + p.z * 0.55 + wide * 3.5); look.set(p.x * 0.9, max(0.3, p.y * 0.8), p.z * 0.95 - 0.5); }
      else if (G.stage === 'cay') { eye.set(side * (2.3 - wide * 0.5), 1.8 + wide * 1.2, 1.9 + wide * 2.4); look.set(-side * 0.35, 0.5 + wide * 0.3, -1); }
      else { eye.set(side * (1.1 - wide * 0.3), 2.0 + wide * 0.9, 3.7 + wide * 3.4); look.set(side * -0.1, 1.25 + wide * 0.2, -2); }
    } else { const m = this.m[G.field], fx = m.x || 0.8, fz = m.z || RULE.stand; eye.set(fx * 0.8 - 1.7, 3.4 + wide * 1.4, fz - 3.6 - wide * 2.8); look.set(fx * 0.5, 1.2, fz + 4); }
  }
  react(e, G) {
    super.react(e, G); const kit = this.kit, own = !G.solo || e.who === 0, vol = own ? 1 : 0.5, name = e.who === undefined ? '' : kit.name(e.who);
    if (e.k === 'go') { const score = G.p[e.who].total; kit.toast(vi`${G.stageName(e.stage)} ${score}, bắt chưa!`, vi`${kit.name(1 - e.who)}: bắt!`); kit.fx('tick'); }
    if (e.k === 'toss') { kit.fx('swish', 0.4 * vol); if (!e.own && own) kit.toast(vi`Tung hộ rồi, vụt đi!`, ''); }
    if (e.k === 'tap') { kit.fx('pock', 0.6 * vol); kit.puff(0, 0.05, 0, { n: 7, color: '#d9b47c', force: 0.6, up: 0.5, life: 0.5, size: 0.14 }); }
    if (e.k === 'hit') {
      const p = e.sweet ? 1 : clamp((e.v - 8) / 14, 0.2, 0.9), from = G.hit.path.at(0, at); this.shown = 0; // the flight is shown from here
     
      kit.fx('pock', (0.6 + p) * vol); kit.fx('smash', p * 0.55 * vol); kit.burst(from.x, from.y, from.z, { n: 8 + (p * 18) | 0, color: e.sweet ? '#ffe36b' : '#f3d9a4', force: 2 + p * 2, up: 1, life: 0.4, size: 0.1 }); if (G.stage === 'cay') kit.puff(0, 0.08, 0, { n: 14, color: '#d9b47c', force: 1.1, up: 1.2, life: 0.8, size: 0.24 });
      kit.stop(0.03 + p * 0.05); kit.shake((0.1 + p * 0.4) * vol); if (e.sweet) { kit.toast(vi`Trúng tâm!`, name, 'gold'); this.crowd.cheer(1); kit.fx('cheer', 0.8 * vol); }
    }
    if (e.k === 'catch') { const h = G.spot; kit.fx('land', 1); kit.fx('cheer', 1.2); this.crowd.cheer(1.4); kit.burst(h.x, h.y, h.z, { n: 26, color: PLAY[e.who], force: 2.6, up: 1, life: 0.7, size: 0.13 }); kit.toast(vi`Bắt được!`, vi`${kit.name(e.who)} bắt khăng: mất điểm cú này`, 'gold'); kit.slow(0.4, 0.6); }
    if (e.k === 'foul' && own) { const words = { early: vi`Sớm quá!`, late: vi`Trễ quá!`, under: vi`Vụt thấp quá!`, over: vi`Vụt cao quá!`, none: vi`Lỡ khăng!`, slow: vi`Hết giờ!` }; kit.toast(words[e.why], name, 'bad'); kit.fx(e.why === 'slow' ? 'drop' : 'swish', 0.6); }
    if (e.k === 'measure') { if (e.why) return; const r = G.hit.path.rest; kit.puff(r.x, 0.1, r.z, { n: 9, color: '#d9b47c', force: 0.8, up: 0.8, life: 0.7, size: 0.2 }); kit.toast(vi`${e.pts} điểm`, G.stage === 'ga' ? vi`${name}: đo bằng khăng con` : vi`${name}: đo bằng khăng cái`, 'gold'); if (e.pts >= 40) { this.crowd.cheer(1); kit.fx('cheer'); } }
  }
}
