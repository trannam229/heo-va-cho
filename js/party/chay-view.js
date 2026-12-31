// Bóng chày, the scene: a diamond chalked on the harvested field, a mound, a padded fence with the village behind it, snowmen who field, one who runs the bases, and fireworks over a home run.
import { vi } from '../lang.js';
import { THREE, Scene, Crowd, snowman, paint, mesh, group, box, pole, ball, cone, solid, flat, tex, wool, COLORS, PLAY, limb, egg, coat, turned, clamp, damp, lerp, ease } from './kit.js';
import { countryside, blob, Trail, caughtUp } from './khang-view.js';
import { form, follow } from './form.js';
import { RULE, pitchAt } from './chay.js';
import { batHeight } from './stick.js';
const { sin, cos, abs, min, max, hypot, atan2, sign, PI } = Math, V3 = THREE.Vector3, at = new V3(), tmp = new V3(), Z = RULE.zone, BASE = 9.2, BASES = [[0, 0], [BASE, -BASE], [0, -2 * BASE], [-BASE, -BASE], [0, 0]], HIGH = 0.15;

const bat = () => mesh([paint(turned([[0, -0.78], [0.04, -0.775], [0.052, -0.72], [0.048, -0.5], [0.026, -0.22], [0.019, 0], [0.019, 0.08], [0.034, 0.1], [0.028, 0.125], [0, 0.13]], 16), '#c98f52'), ...[0, 1, 2, 3].map((i) => paint(new THREE.TorusGeometry(0.02, 0.006, 6, 14), i % 2 ? COLORS.pink : '#f4ead8', { r: [PI / 2, 0, 0], t: [0, 0.07 - i * 0.045, 0] }))]);
const seams = () => [-1, 1].map((s) => coat(new THREE.TorusGeometry(0.06, 0.007, 6, 26), '#d8203c', { r: [0, PI / 2, 0], t: [s * 0.035, 0, 0] })), leather = () => mesh([coat(ball(1, 3), '#fbf8ee', { s: [0.068, 0.068, 0.068] }), ...seams()], solid());
const mitt = () => mesh([egg(0, -0.06, 0, 0.11, 0.13, 0.055, '#8a4b25'), egg(0.09, -0.02, 0, 0.04, 0.08, 0.04, '#7a3f1e'), egg(0, -0.07, 0.035, 0.07, 0.08, 0.02, '#c27a43')]);

export class View extends Scene {
  place = 1540; lift = 30; high = true; spots = [{ x: -0.9, z: 1.9 }, { x: 0.9, z: 1.9 }];
  build() {
    const g = this.g, inside = (x, z) => hypot(x, z) < 6 || (hypot(x, z) < RULE.fence + 7 && abs(atan2(x, -z)) < 0.98);
    countryside(g, { seed: 4, clear: inside, paint: (c, X, Y, k) => {
      const wedge = (r, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(X(0), Y(0)); c.arc(X(0), Y(0), r * k, -PI * 0.75, -PI * 0.25); c.closePath(); c.fill(); };
      wedge(RULE.fence + 3, '#b98d58'); wedge(RULE.fence - 2.5, '#8fae4e'); c.save(); c.beginPath(); c.moveTo(X(0), Y(0)); c.arc(X(0), Y(0), (RULE.fence - 2.5) * k, -PI * 0.75, -PI * 0.25); c.closePath(); c.clip(); for (let i = 0; i < 10; i += 2) { c.strokeStyle = '#ffffff14'; c.lineWidth = 3.4 * k; c.beginPath(); c.arc(X(0), Y(0), (20 + i * 3.4) * k, 0, 7); c.stroke(); } c.restore(); // mown in bands
      wedge(20.5, '#bd8c56'); c.fillStyle = '#93b052'; c.beginPath(); BASES.slice(0, 4).forEach(([x, z], i) => c[i ? 'lineTo' : 'moveTo'](X(x * 0.82), Y(z * 0.82 - 1.6))); c.closePath(); c.fill();
      for (const [x, z, r] of [[0, 0, 2.6], [0, -RULE.mound, 1.9], ...BASES.slice(1, 4).map((b) => [...b, 1.3])]) { c.fillStyle = '#bd8c56'; c.beginPath(); c.arc(X(x), Y(z), r * k, 0, 7); c.fill(); }
      c.strokeStyle = '#fffdf2'; c.lineWidth = 0.11 * k; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(X(0), Y(0)); c.lineTo(X(s * RULE.fence * 0.707), Y(-RULE.fence * 0.707)); c.stroke(); c.strokeRect(X(s * 0.75 - 0.42), Y(-1.1), 0.84 * k, 1.9 * k); }
    } });
    const mound = mesh([paint(new THREE.CylinderGeometry(0.9, 1.8, HIGH, 28), '#c4915a', { t: [0, HIGH / 2, -RULE.mound] }), paint(box(0.6, 0.05, 0.16), '#f8f6ee', { t: [0, HIGH + 0.02, -RULE.mound - 0.25] })], solid(), g); mound.castShadow = false;
    const plate = new THREE.Shape(); [[-0.23, -0.45], [0.23, -0.45], [0.23, -0.2], [0, 0], [-0.23, -0.2]].forEach(([x, y], i) => plate[i ? 'lineTo' : 'moveTo'](x, y)); mesh([paint(new THREE.ShapeGeometry(plate).rotateX(PI / 2).scale(1, -1, 1), '#fbf9f2', { t: [0, 0.012, 0] }), ...BASES.slice(1, 4).map(([x, z]) => paint(box(0.42, 0.09, 0.42), '#fbf9f2', { r: [0, PI / 4, 0], t: [x, 0.045, z] }))], solid(), g);
    // the fence, padded and painted, and a post where each foul line meets it
    const pad = tex(2048, 64, (c, w, h) => { for (let i = 0; i < 16; i++) { c.fillStyle = [COLORS.indigo, '#1f6f5a'][i % 2]; c.fillRect((i * w) / 16, 0, w / 16, h); c.fillStyle = '#ffffff'; c.font = 'bold 34px sans-serif'; c.textAlign = 'center'; if (i % 4 === 2) c.fillText(`${RULE.fence} m`, ((i + 0.5) * w) / 16, 46); } c.fillStyle = COLORS.sun; c.fillRect(0, 0, w, 9); wool(c, 50, 14, w); });
    pad.wrapS = THREE.RepeatWrapping; pad.repeat.x = -1; // seen from inside the ring, the writing would be back to front
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(RULE.fence, RULE.fence, RULE.wall, 72, 1, true, PI * 0.75, PI / 2), new THREE.MeshStandardMaterial({ map: pad, side: THREE.DoubleSide, roughness: 0.8 })); wall.position.y = RULE.wall / 2; wall.receiveShadow = true; g.add(wall);
    mesh([-1, 1].flatMap((s) => [paint(pole(0.12, 6, 10), '#ffc52e', { t: [s * RULE.fence * 0.707, 3, -RULE.fence * 0.707] }), paint(cone(0.45, 0.8, 4), COLORS.pink, { r: [0, 0, -s * PI / 2], t: [s * RULE.fence * 0.707 - s * 0.45, 5.6, -RULE.fence * 0.707] })]), solid(), g);
    // straw bales behind the plate, where a ball that was let go ends up, and benches of snow folk either side
    mesh(Array.from({ length: 7 }, (_, i) => [paint(box(0.7, 0.32, 0.45), i % 2 ? '#d9ab4e' : '#e6bd66', { t: [(i - 3) * 0.74, 0.16, 2.0 + abs(i - 3) * -0.02] }), paint(box(0.06, 0.34, 0.47), COLORS.pink, { t: [(i - 3) * 0.74 + 0.18, 0.16, 2.0 - abs(i - 3) * 0.02] })]).flat(), solid(), g);
    const seats = []; for (let i = 0; i < 24; i++) { const s = i % 2 ? 1 : -1, n = i >> 1; seats.push({ x: s * (4.4 + n * 1.25 + (n % 2) * 0.5), z: 0.6 - n * 1.25 + (n % 2) * 0.9, y: (n % 2) * 0.2, face: -s * 1.1, s: 0.55 }); } this.crowd = new Crowd(g, seats);
    this.men = RULE.fielders.map(() => { const q = group(g), body = group(q); mesh(snowman(), solid(), body).scale.setScalar(0.62); const glove = mitt(); glove.scale.setScalar(1.1); glove.position.set(0.42, 1.0, 0.1); body.add(glove); q.cap = mesh([paint(new THREE.SphereGeometry(0.21, 14, 8, 0, PI * 2, 0, PI / 2), '#ffffff', { t: [0, 1.3, 0] }), paint(box(0.24, 0.03, 0.18), '#ffffff', { t: [0, 1.31, 0.24] })], solid().clone(), body); q.body = body; return q; });
    this.runner = group(g); this.runBody = group(this.runner); mesh(snowman(), solid(), this.runBody).scale.setScalar(0.55); this.sash = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.05, 8, 20).rotateX(PI / 2), new THREE.MeshStandardMaterial({ roughness: 0.7 })); this.sash.position.y = 0.55; this.runBody.add(this.sash);
    // the ball in flight, the one in the pitcher's hand, the bat and the pitcher's glove
    this.ball = group(g); this.ball.add(leather()); this.ball.scale.setScalar(1.25); this.held = leather(); this.stick = bat(); this.glove = mitt();
    this.shadow = blob(g, 0.11); this.trail = new Trail(g, '#ffffff', 16, 0.045);
    this.zone = group(g, 0, 0, RULE.contact); this.lines = flat('#ffffff', 0.2); for (const [w, h, x, y] of [[Z.x * 2, 0.012, 0, Z.lo], [Z.x * 2, 0.012, 0, Z.hi], [0.012, Z.hi - Z.lo, -Z.x, (Z.lo + Z.hi) / 2], [0.012, Z.hi - Z.lo, Z.x, (Z.lo + Z.hi) / 2]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.lines); m.position.set(x, y, 0); this.zone.add(m); }
    this.mark = new THREE.Mesh(new THREE.RingGeometry(0.055, 0.085, 24), flat('#ffe36b', 0.9)); g.add(this.mark);
    this.land = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.95, 32).rotateX(-PI / 2), flat('#ffe36b', 0)); g.add(this.land);
    this.enter(null);
  }
  enter(G) {
    this.G = G; this.undress?.(); this.trail?.clear(); this.shown = 0; this.key = ''; this.works = 0; this.cap = -1; this.m = [0, 1].map(() => ({ k: 0, swing: null, throw: null, hand: 'R', turn: 0 })); this.who = null;
  }
  leave() { this.undress(); this.works = 0; }
  undress() { if (this.stick) for (const o of [this.stick, this.held, this.glove]) this.kit.drop(o); this.who = null; }
  // who holds what: the bat for the batter, ball and glove for the pitcher
  dress(B, bh, ph) {
    const key = `${B}${bh}${ph}`; if (key === this.who) return; this.undress(); this.who = key; const P = 1 - B; this.kit.wield(B, bh, this.stick); this.kit.wield(P, ph, this.held); this.kit.wield(P, ph === 'R' ? 'L' : 'R', this.glove); this.held.position.set(0, -0.06, 0.02);
  }
  update(G, dt, clock) {
    this.crowd.update(dt); this.land.material.opacity = max(0, this.land.material.opacity - dt * 0.6);
    if (this.works > 0) { this.works -= dt; if ((this.next -= dt) < 0) { this.next = 0.16; const x = (Math.random() - 0.5) * 40, y = 7 + Math.random() * 9, z = -30 - Math.random() * 18, col = [COLORS.pink, COLORS.sun, COLORS.mint, '#8fd0ff', '#ffffff'][(Math.random() * 5) | 0]; this.kit.burst(x, y, z, { n: 46, color: col, force: 6.5, up: 0.5, life: 1.3, size: 0.4, grav: 4 }); if (Math.random() < 0.5) this.kit.fx('boom', 0.35); } }
    const men = this.men; this.ball.visible = this.shadow.visible = this.mark.visible = false;
    if (!G) { this.runner.visible = false; this.zone.visible = false; men.forEach((q, i) => q.position.set(RULE.fielders[i][0], 0, RULE.fielders[i][1])); this.trail.clear(); return; }
    const B = G.bat, P = G.pit, q = G.pitch, h = G.hit, key = `${G.half}.${G.k}.${!!q}`; if (key !== this.key) { this.key = key; this.shown = 0; this.trail.clear(); this.out = 0; }
    if (this.cap !== P) { this.cap = P; men.forEach((m) => m.cap.material.color.set(PLAY[P])); this.sash.material.color.set(PLAY[B]); }
    this.zone.visible = G.phase !== 'swap'; let glow = 0.14, P3 = tmp, shows = false;
    if (q && G.phase === 'fly') { this.shown = caughtUp(this.shown, G.t - q.t0, dt); pitchAt(q, this.shown, P3); shows = true; glow = 0.2 + 0.5 * clamp(this.shown / q.tc, 0, 1); if (P3.z > 1.75) P3.z = 1.75; }
    // after the pitch: where it crossed the plate, or where the bat sent it
    if (G.phase === 'story' && q) {
      if (!h) { this.shown += dt; pitchAt(q, this.shown, P3); if (P3.z > 1.75) { P3.z = 1.75; P3.y = max(0.36, P3.y - (this.shown - q.tc - 0.2) * 2); } shows = true; this.mark.visible = true; this.mark.position.set(q.px, q.h, RULE.contact); this.mark.material.color.set(q.good ? '#ffe36b' : '#8fd0ff'); }
      else { this.shown = caughtUp(this.shown, G.t - h.t0, dt, 1.7); const end = h.out === 'homer' ? h.path.end : min(h.path.end, h.t), t = min(this.shown, end); h.path.at(t, P3); shows = true;
        if (!this.out && this.shown >= h.path.land.t && h.path.land.t <= end + 0.05) { this.out = 1; const l = h.path.land; if (abs(l.x) < 40) { this.land.position.set(l.x, 0.03, l.z); this.land.material.opacity = 0.9; this.kit.puff(l.x, 0.1, l.z, { n: 10, color: '#e3c48a', force: 1.2, up: 1.1, life: 0.8, size: 0.3 }); this.kit.fx('land', 0.35); } }
        if (h.who >= 0 && this.shown > h.t) { const m = men[h.who].position, back = clamp((this.shown - h.t - 0.45) / 0.8, 0, 1); if (h.out !== 'caught' && back > 0) P3.set(lerp(m.x, 0, back), 1.0 + sin(back * PI) * 3.5, lerp(m.z, -RULE.mound, back)); else P3.set(m.x + 0.35, h.out === 'caught' ? 1.35 : 0.7, m.z + 0.1); } }
    }
    this.lines.opacity = damp(this.lines.opacity, glow, 14, dt);
    if (shows) { this.ball.visible = true; this.ball.position.copy(P3); this.ball.rotation.x += dt * (h ? 24 : 30) * (h ? -1 : 1); this.ball.rotation.y += q?.curve ? dt * 18 * q.curve : 0; const far = clamp(hypot(P3.x, P3.z - 3) / 11, 1, 4.5); // far off it is drawn bigger, or nobody sees it
      this.ball.scale.setScalar(1.25 * far); this.shadow.visible = true; this.shadow.position.set(P3.x, abs(P3.z + RULE.mound) < 1.4 ? HIGH + 0.02 : 0.02, P3.z); this.shadow.scale.setScalar(max(0.5, 1.5 - P3.y * 0.2) * far); this.trail.add(P3, h ? far : 1); } else this.trail.clear();
    // the snowmen in the field: the one who can reach it runs there, the rest follow with their eyes
    men.forEach((m, i) => {
      const [hx, hz] = RULE.fielders[i]; let tx = hx, tz = hz, k = 0;
      if (h && G.phase === 'story' && h.out !== 'foul') { const mine = h.who === i || (h.out === 'homer' && i === 3), run = mine ? clamp((this.shown - RULE.react) / max(0.2, (h.out === 'homer' ? h.t * 1.1 : h.t) - RULE.react), 0, 1) : clamp((this.shown - 0.6) / 2, 0, 0.3); let gx = h.at.x, gz = h.at.z; if (h.out === 'homer') { const d = hypot(gx, gz) || 1; gx *= (RULE.fence - 0.8) / d; gz *= (RULE.fence - 0.8) / d; } tx = lerp(hx, gx - 0.35, run); tz = lerp(hz, gz - 0.1, run); k = mine && run > 0 && run < 1 ? 1 : 0; }
      const d = hypot(tx - m.position.x, tz - m.position.z); m.position.x = damp(m.position.x, tx, 14, dt); m.position.z = damp(m.position.z, tz, 14, dt);
      const bx = this.ball.visible ? this.ball.position.x : 0, bz = this.ball.visible ? this.ball.position.z : 0; m.rotation.y = d > 0.4 ? atan2(tx - m.position.x, tz - m.position.z) : atan2(bx - m.position.x, bz - m.position.z + 0.01);
      m.body.position.y = k ? abs(sin(clock * 13 + i)) * 0.22 : h?.who === i && h.out === 'caught' && this.shown > h.t ? abs(sin(clock * 8)) * 0.3 : abs(sin(clock * 1.8 + i * 2)) * 0.03; m.body.rotation.x = k ? 0.22 : 0; m.body.rotation.z = k ? sin(clock * 13 + i) * 0.1 : 0;
    });
    // one of the batter's own runs the bases for him
    const run = h && G.phase === 'story' && h.bases > 0 && this.shown > 0.45; this.runner.visible = !!run; // not before it is clear of the batter
    if (run) { const d = clamp(0.2 + (this.shown - 0.45) * 1.35 * max(1, h.bases / 2), 0, h.bases), j = min(3, d | 0), u = min(1, d - j), [ax, az] = BASES[j], [bx, bz] = BASES[j + 1], moving = d < h.bases; this.runner.position.set(lerp(ax, bx, u), 0, lerp(az, bz, u)); this.runner.rotation.y = moving ? atan2(bx - ax, bz - az) : 0; this.runBody.position.y = moving ? abs(sin(clock * 12)) * 0.2 : abs(sin(clock * 7)) * 0.16; this.runBody.rotation.x = moving ? 0.25 : 0; }
  }
  hero(i, G, inp, dt, clock) {
    const B = G.bat, f = inp.fine, m = this.m[i], q = G.pitch, h = G.hit, L = f.at('L'), R = f.at('R');
    if (i === 0) { const bs = G.p[B].hand > 0 ? 'R' : 'L'; this.dress(B, bs, this.m[1 - B].hand); }
    if (i === B) {
      const s = G.p[B].hand, hand = s > 0 ? 'R' : 'L', x = (L.x + R.x) / 2, y = (L.y + R.y) / 2, start = inp.ev.find((e) => e.k === 'start');
      if (G.phase === 'ready' || G.phase === 'wind' || G.phase === 'swap') m.swing = null;
      if (G.phase === 'fly' && !m.swing && q && (G.swing || (start && start.dir.x * s < -0.4 && G.t - q.t0 > q.tc - 0.45))) m.swing = { t: G.swing ? G.swing.t - 0.06 : G.t - (start.age ?? 0), from: m.k };
      const held = y > -0.5 ? clamp((1 - x * s) * 0.42, 0, 0.36) : 0.05; let k = held;
      if (m.swing) { const u = G.t - m.swing.t; k = u < 0.1 ? lerp(m.swing.from, 0.5, ease(u, 0, 0.1)) : lerp(0.5, 1, ease(u, 0.1, 0.34)); if (G.phase === 'fly' && !G.swing && u > 0.6) m.swing = null; } // a swing that was none: back to the shoulder
      m.k = m.swing ? k : damp(m.k, k, 24, dt);
      const height = clamp(G.swing?.y ?? batHeight(y > -0.5 ? y : 0.05), 0.7, 1.45), p = form('bat', m.k, { hand, height }), big = G.phase === 'story' && h?.out === 'homer';
      return { x: -0.72 * s, z: RULE.contact - 0.02, yaw: (s * PI) / 2, arms: null, ...p, joy: big ? 1 : 0, up: (p.up ?? 0) + (big && G.pt > 1.1 ? abs(sin(clock * 7)) * 0.2 : 0) };
    }
    // the pitcher
    const top = max(L.y, R.y), live = top > -0.1 ? (L.y > R.y ? 'L' : 'R') : m.hand;
    if (G.phase === 'ready' || G.phase === 'swap') { m.throw = null; m.turn = 0; }
    if (G.phase === 'wind') { m.throw = null; if (!G.throwing) m.hand = live; }
    if (q && G.phase === 'fly' && !m.throw) { m.hand = q.hand > 0 ? 'R' : 'L'; m.throw = { t: G.t, from: q.own ? 0.46 : 0.2 }; }
    const hand = m.hand, mine = f.at(hand); let k = G.phase === 'wind' ? clamp((mine.y + 0.3) * 0.22, 0, 0.26) : 0;
    if (m.throw) { const u = G.t - m.throw.t; k = lerp(m.throw.from, 1, ease(u, 0, m.throw.from < 0.4 ? 0.42 : 0.3)); }
    m.k = m.throw ? k : damp(m.k, k, 14, dt); this.held.visible = !m.throw;
    let p = form('pitch', m.k, { hand });
    if (G.phase === 'wind') p = follow(p, hand, mine, clamp((mine.y + 0.55) * 1.6, 0, 1), null, false); // the arm goes where the player's arm goes
    if (G.phase === 'ready') p = form('ready', 0, { hand });
    if (G.phase === 'story' && h) m.turn = damp(m.turn, clamp(atan2(h.at.x, h.at.z + RULE.mound), -PI, PI), 5, dt);
    const turned_ = G.phase === 'story' && h ? m.turn : 0;
    return { x: 0, y: HIGH, floor: HIGH, z: -RULE.mound, yaw: turned_, arms: null, ...p, joy: G.phase === 'story' && (!h || h.out === 'caught' || h.out === 'stopped') && G.pt > 0.4 ? 0.7 : 0 };
  }
  stacked(G) { return G.solo ? false : 'cols'; }
  berths() { return [this.kit.name(0), this.kit.name(1)]; }
  camera(eye, look, G, wide, i) {
    const B = G.bat, me = i ?? 0, s = G.p[B].hand, h = G.hit;
    if (G.phase === 'story' && h && this.shown > 0.1) { const p = this.ball.position, far = clamp(this.shown / 0.9, 0, 1); eye.set(p.x * 0.6 + (me === B ? s : -s) * 1.1, 2.6 + far * 2 + p.y * 0.35 + wide * 2.5, 5 + p.z * 0.55 * far + wide * 4); look.set(p.x * 0.85, max(0.4, p.y * 0.75), lerp(-6, p.z - 3, far)); return; }
    if (me === B) { eye.set(s * (1.15 - wide * 0.45), 2.15 + wide * 1.1, 3.5 + wide * 3.4); look.set(-s * 0.22, 1.2 + wide * 0.1, -4.5); }
    else { const ps = this.m[1 - B].hand === 'R' ? 1 : -1; eye.set(ps * (2.2 - wide * 1.1), 3.1 + wide * 1.1, -RULE.mound - 3.5 - wide * 3); look.set(-ps * 0.1, 0.95, -5); }
  }
  react(e, G) {
    super.react(e, G); const kit = this.kit, own = !G.solo || e.who === 0, vol = own ? 1 : 0.5, name = e.who === undefined ? '' : kit.name(e.who);
    if (e.k === 'pitch') { kit.fx('swish', 0.5); if (e.curve) kit.toast(vi`Bóng xoáy!`, ''); }
    if (e.k === 'hit') {
      const p = clamp((e.v - 13) / 16, 0.15, 1), from = G.hit.path.at(0, at); this.shown = 0; kit.fx('pock', 0.7 + p); if (p > 0.45) kit.fx('smash', p * 0.6 * vol); kit.synth((tone) => tone('triangle', 900 + p * 700, 0, 0.06, 0.1 + p * 0.1));
      kit.burst(from.x, from.y, from.z, { n: 8 + ((p * 20) | 0), color: e.sweet ? '#ffe36b' : '#fff6da', force: 1.6 + p * 2.4, up: 0.8, life: 0.4, size: 0.1 }); kit.stop(0.04 + p * 0.06); kit.shake(0.12 + p * 0.45);
      if (e.out === 'homer') { kit.slow(0.45, 1.1); this.works = 2.2; this.next = 0.6; this.crowd.cheer(2); kit.fx('cheer', 1.6); kit.fx('gong', 0.8); kit.toast(vi`Home run!`, vi`+${e.worth} điểm cho ${name}`, 'gold'); kit.photo(vi`Bóng chày`); }
      else if (e.out === 'foul') kit.toast(vi`Ra ngoài vạch!`, '', 'bad');
      else if (e.out === 'caught') { kit.toast(e.sweet ? vi`Trúng tâm!` : vi`Bóng bổng!`, vi`có người chờ bắt`); }
      else if (e.out === 'stopped') kit.toast(vi`Bị chặn!`, vi`chạy không kịp`, 'bad');
      else { kit.toast(e.sweet ? vi`Trúng tâm!` : vi`Trúng bóng!`, vi`+${e.worth} điểm cho ${name}`, 'gold'); this.crowd.cheer(0.5 + e.bases * 0.25); kit.fx('cheer', 0.5 + e.bases * 0.2); }
    }
    if (e.k === 'miss') { kit.fx('swish', 0.9 * vol); if (own) kit.toast({ early: vi`Sớm quá!`, late: vi`Trễ quá!`, under: vi`Vụt dưới bóng!`, over: vi`Vụt trên bóng!` }[e.why], 'Strike!', 'bad'); kit.fx('land', 0.5); }
    if (e.k === 'strike') { kit.toast('Strike!', vi`bóng vào đúng vùng`); kit.fx('land', 0.7); }
    if (e.k === 'ball') { kit.toast(vi`Bóng ngoài vùng!`, vi`+${e.worth} điểm cho ${name}`, 'gold'); kit.fx('bell', 0.4); }
    if (e.k === 'swap') { kit.toast(vi`Đổi bên!`, vi`${kit.name(e.bat)} cầm gậy`); kit.fx('gong', 0.6); }
  }
}
