// What tennis and pickleball look like in common: the court on its stone terrace, the net, the ball and its trail, the rackets in the heroes' hands, the heroes' footwork and strokes,
// a camera behind each player, the words and sounds. tennis-view.js and pick-view.js add their own ground, racket, scenery and voice.
// Court frame = arena frame: x across, z along, the net at z = 0; player 0 stands at z > 0 and is seen from behind.
import { vi } from '../lang.js';
import { THREE, Scene, paint, mesh, group, box, pole, ball, solid, tex, flat, Crowd, PLAY, COLORS, clamp, ease, damp, lerp } from './kit.js';
import { side, handSign, sweet, shape } from './vot.js';
import { follow } from './form.js';

const { sin, cos, abs, min, max, hypot, floor, PI } = Math, V3 = THREE.Vector3, UP = new V3(0, 1, 0), A = new V3(), B = new V3(), S = new V3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), O = { x: 0, y: 0, z: 0 };
const TRAIL = 12, MARKS = 10;
// one pose part way to another, every number on its own straight line
function toward(a, b, w) {
  if (!a) return b; const out = {};
  for (const k in b) { const x = a[k], y = b[k]; if (typeof y === 'number') out[k] = (x ?? 0) + (y - (x ?? 0)) * w; else if (Array.isArray(y)) out[k] = x ? y.map((v, i) => x[i] + (v - x[i]) * w) : y; else if (y && k !== 'dance') out[k] = toward(x, y, w); else out[k] = y; }
  return out;
}
const words = () => ({ perfect: [vi`Tuyệt!`, '#4ff0c0'], good: [vi`Tốt!`, '#ffffff'], early: [vi`Sớm!`, '#ffc52e'], late: [vi`Muộn!`, '#ffc52e'], hard: [vi`Mạnh quá!`, '#ff5a8a'], wait: [vi`Đợi nảy!`, '#ff5a8a'] });
const label = (text, color) => { const t = tex(384, 128, (x, w, h) => { x.font = '900 74px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 16; x.strokeStyle = '#1b1430'; x.strokeText(text, w / 2, h / 2, w - 20); x.fillStyle = color; x.fillText(text, w / 2, h / 2, w - 20); }); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, toneMapped: false })); s.scale.set(1.05, 0.35, 1); s.renderOrder = 8; s.visible = false; return s; };

export class Court extends Scene {
  lift = 0.6; open = false;
  // spec: { rule, apron: [half width, half length], ball: {r, color, texture}, seats }
  build() {
    const R = this.rule, [W, L] = this.apron; this.depth = R.half + 4.5; this.clear = [this.place - 16, this.place + 28];
    this.spots = [{ x: -0.95, z: 2.6 }, { x: 0.95, z: 2.6 }];
    const top = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, L * 2).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: this.floorTexture(W, L), roughness: 0.92 })); top.receiveShadow = true; this.g.add(top);
    mesh(this.wall(W, L), solid(), this.g); // what the court stands on, down to the hillside
    const nw = R.wide + 0.45, h = R.net, posts = []; for (const s of [-1, 1]) posts.push(paint(pole(0.06, h + 0.12), '#2f2b3a', { t: [s * nw, (h + 0.12) / 2, 0] }), paint(ball(0.085, 2), COLORS.sun, { t: [s * nw, h + 0.15, 0] }));
    posts.push(paint(box(nw * 2, 0.085, 0.035), '#ffffff', { t: [0, h, 0] }), paint(box(0.05, h, 0.02), '#ffffff', { t: [0, h / 2, 0] })); mesh(posts, solid(), this.g);
    const grid = tex(64, 64, (x) => { x.strokeStyle = '#1d2038'; x.lineWidth = 6; x.strokeRect(0, 0, 64, 64); }); grid.wrapS = grid.wrapT = THREE.RepeatWrapping; grid.repeat.set(nw * 14, h * 7);
    const net = new THREE.Mesh(new THREE.PlaneGeometry(nw * 2, h - 0.08), new THREE.MeshStandardMaterial({ map: grid, transparent: true, side: THREE.DoubleSide, depthWrite: false })); net.position.y = h / 2; this.g.add(net); this.net = net;
    this.crowd = new Crowd(this.g, this.seats(W, L)); this.scenery(W, L);

    // the ball, drawn bigger than life so that it can be followed, with its shadow and a short trail
    this.bird = new THREE.Mesh(new THREE.IcosahedronGeometry(this.ballSize, 3), new THREE.MeshStandardMaterial({ map: this.ballTexture(), roughness: 0.55, emissive: this.ballGlow, emissiveIntensity: 0.35 })); this.bird.castShadow = true; this.g.add(this.bird);
    this.spot = new THREE.Mesh(new THREE.CircleGeometry(this.ballSize * 1.5, 20).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#1a0f14', transparent: true, opacity: 0.45, depthWrite: false })); this.g.add(this.spot);
    this.trail = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 8, 1, true), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.3, depthWrite: false }), TRAIL); this.trail.frustumCulled = false; this.g.add(this.trail);
    this.marks = Array.from({ length: MARKS }, () => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.11, 14).rotateX(-PI / 2), flat(this.markColor, 0)); m.position.y = 0.006; m.scale.set(1, 1, 1.7); this.g.add(m); return m; }); this.mark = 0;
    // for each player: a ring that closes on the ball as the moment to hit comes, a patch where the feet are going, and the word about the last stroke
    const word = words();
    this.aim = PLAY.map((c) => { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.022, 8, 40), new THREE.MeshBasicMaterial({ color: c, transparent: true, depthTest: false, toneMapped: false })), inner = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.012, 8, 32), ring.material), here = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.44, 40).rotateX(-PI / 2), flat(c, 0.6)); ring.renderOrder = inner.renderOrder = 9; here.position.y = 0.012; this.g.add(ring, inner, here); ring.visible = inner.visible = here.visible = false; return { ring, inner, here, color: c }; });
    this.say = [0, 1].map(() => Object.fromEntries(Object.entries(word).map(([k, [t, c]]) => { const s = label(t, c); this.g.add(s); return [k, s]; })));
    this.paddles = [0, 1].map((i) => this.racket(PLAY[i])); this.paddles.forEach((g) => g.scale.setScalar(1.1));
    this.reset();
  }
  reset() { this.h = [0, 1].map(() => ({ pose: null, sw: null, held: null, word: null, age: 9, start: -9, eye: 0, cam: null })); this.off = new V3(); this.last = new V3(0, 1, 0); this.shown = 0; }
  enter(G) { super.enter(G); this.reset(); this.marks?.forEach((m) => (m.material.opacity = 0)); }
  stacked(G) { return G && !G.solo ? 'cols' : false; }
  berths() { return [vi`Sân gần: ${this.kit.name(0)}`, vi`Sân xa: ${this.kit.name(1)}`]; }

  /* ---------- the heroes ---------- */
  hero(i, G, inp, dt) {
    const p = G.p[i], h = this.h[i], s = side(i), R = this.rule, hand = p.hand, P = G.plan?.j === i ? G.plan : null;
    if (h.held !== hand) { if (h.held) this.kit.drop(this.paddles[i]); this.kit.wield(i, hand, this.paddles[i]); h.held = hand; }
    const local = (x, y, z) => [(x - p.x) * s, y, -(z - p.z) * s], ready = () => { const q = shape('ready', 0, { hand }), m = handSign(hand); q.hands = { L: [q.hands.L[0] + m * 0.14, q.hands.L[1], q.hands.L[2]], R: [q.hands.R[0] + m * 0.14, q.hands.R[1], q.hands.R[2]] }; return q; };
    // where the hand and the feet must be for the racket to reach a ball at (x, y, z)
    const fit = (name, x, y, z) => { const at = sweet(name, hand, R.long), t = shape(name, 0.5, { hand }).tool[hand], lx = local(x, y, z)[0]; return { hand, height: y - t[1] * R.long, reach: clamp((lx - at[0]) / 0.45, -0.7, 0.7) }; };
    let target, quick = 14, swinging = 0, at = null;
    const serving = G.server === i && (G.phase === 'serve' || (G.phase === 'fault' && !G.ball));
    if (h.sw) {
      const w = h.sw; w.t += dt; quick = 40; const lead = 0.06;
      const k = w.t < lead ? lerp(w.k0, 0.5, w.t / lead) : 0.5 + (w.t - lead) / 0.55;
      if (k <= 1) { target = shape(w.name, k, w.o); if (w.t < lead + 0.08) { swinging = 1; at = w.at; } }
      else { const back = ease((w.t - lead - 0.28) / 0.4, 0, 1); target = toward(shape(w.name, 1, w.o), ready(), back); quick = 16; if (back >= 1) h.sw = null; }
      h.k = min(k, 1);
    } else if (P) {
      const soon = P.T - G.t, o = fit(P.name, P.x, P.y, P.z), windUp = ease((1.05 - soon) / 0.5, 0, 1);
      h.fit = o; h.name = P.name;
      // the racket starts forward as soon as the player's hand does, and never gets there before the ball
      let k = 0; if (!inp.arms) k = 0.44 * clamp(1 - soon / 0.14, 0, 1) ** 1.5; else if (G.t - h.start < 0.35 && soon < 0.3) k = clamp((G.t - h.start) * 1.6, 0, 0.34) * clamp(1 - soon / 0.3, 0, 1);
      h.k = k; target = toward(ready(), shape(P.name, k, o), windUp); quick = k ? 30 : 12;
    } else if (serving) {
      const name = R.serve, up = G.toss ? ease((G.t - G.toss.from) / 0.45, 0, 1) : 0, c = G.held(i, O), o = { hand }, off = hand === 'L' ? 'R' : 'L';
      target = G.toss || name === 'under' ? shape(name, 0, o) : toward(ready(), shape(name, 0, o), 0.25);
      if (!G.toss) target.hands = { ...target.hands, [off]: local(c.x, c.y, c.z) }; else if (up < 1) target.hands = { ...target.hands, [off]: local(c.x, c.y - 0.05, c.z) };
      h.k = 0; h.name = name; h.fit = o;
    } else { target = ready(); const breathe = sin((G.t + i * 1.7) * 3.2); target.sink = (target.sink ?? 0) + 0.02 + 0.012 * breathe; }
    // the player's own hands: whenever no stroke is under way the hero holds the racket the way they hold theirs
    if (!h.sw && inp.arms && inp.fine && G.phase !== 'point' && !serving) { const w = P ? 0.35 : 0.7, a = inp.fine.at(hand, 0.06), line = inp.fine.line(hand); target = follow(target, hand, a, w, line); const off = hand === 'L' ? 'R' : 'L'; if (!P) target = follow(target, off, inp.fine.at(off, 0.06), 0.4); }
    this.footwork(target, p, h, G, s, swinging);
    const pose = (h.pose = toward(h.pose, target, 1 - Math.exp(-quick * dt)));
    let tool = pose.tool;
    if (at) { const hp = pose.hands[hand], b = local(at.x, at.y, at.z), dx = b[0] - hp[0], dy = b[1] - hp[1] - (pose.up ?? 0), dz = b[2] - hp[2], n = hypot(dx, dy, dz) || 1, w = clamp(1 - abs(h.sw.t - 0.06) / 0.1, 0, 1), was = tool[hand]; tool = { ...tool, [hand]: [lerp(was[0], dx / n, w), lerp(was[1], dy / n, w), lerp(was[2], dz / n, w), 0] }; } // the face of the racket goes to where the ball was struck
    if (p.shaken != null && G.t - p.shaken < 0.4) pose.sink += 0.12 * sin(((G.t - p.shaken) / 0.4) * PI);
    return { ...pose, tool, x: p.x, z: p.z, yaw: i ? 0 : PI, arms: null, ring: false, floor: 0, cheer: G.phase === 'point' && G.lastWinner === i && !inp.arms, joy: G.phase === 'point' && G.lastWinner === i ? 0.7 : 0 };
  }
  // feet: a split step as the other one strikes, then quick side steps or a run that does not slide, and the eyes stay on the ball
  footwork(pose, p, h, G, s, swinging) {
    const sp = hypot(p.vx, p.vz), run = clamp((sp - 0.35) / 1.1, 0, 1) * (swinging ? 0.25 : 1);
    if (run > 0.01) {
      const fx = (p.vx * s) / sp, fz = (-p.vz * s) / sp, L = clamp(sp * 0.16, 0.14, 0.55), feet = {};
      for (const [k, x, ph] of [['L', -0.24, 0], ['R', 0.24, 0.5]]) {
        const u = (p.gait + ph) % 1, on = u < 0.5, q = on ? u * 2 : u * 2 - 1, along = on ? 0.5 - q : -0.5 + ease(q, 0, 1), lift = on ? 0 : sin(PI * q) * clamp(sp * 0.05, 0.05, 0.22), cross = abs(fx) * clamp((L - 0.3) * 0.8, 0, 0.14) * (k === 'L' ? 1 : -1);
        const rest = pose.feet[k]; feet[k] = [lerp(rest[0], x + fx * L * along, run), lerp(rest[1], fz * L * along + cross, run), rest[2] * (1 - run) + lift * run, rest[3] * (1 - run), (on ? 0 : sin(PI * q) * 0.5) * run + rest[4] * (1 - run)];
      }
      pose.feet = feet; pose.up = (pose.up ?? 0) + abs(sin(p.gait * PI * 2)) * 0.04 * run * min(1, sp / 3); pose.bow = (pose.bow ?? 0) + 0.12 * run; pose.shift = [pose.shift[0] * (1 - run), pose.shift[1] * (1 - run)];
    }
    const u = (G.t - p.split) / 0.3; if (u > 0 && u < 1) { const hop = sin(PI * u); pose.up = (pose.up ?? 0) + 0.09 * hop; pose.sink = (pose.sink ?? 0) + 0.1 * hop; pose.feet = { L: [pose.feet.L[0] - 0.09 * hop, ...pose.feet.L.slice(1)], R: [pose.feet.R[0] + 0.09 * hop, ...pose.feet.R.slice(1)] }; }
    if (this.G?.ball && !swinging) { const b = this.last, dx = (b.x - p.x) * s, dz = -(b.z - p.z) * s; pose.head = (pose.head ?? 0) - clamp(Math.atan2(dx, max(0.5, dz)), -0.7, 0.7) * 0.6; pose.tip = (pose.tip ?? 0) - clamp((b.y - 1.5) * 0.12, -0.15, 0.3); }
  }

  /* ---------- the ball and the marks ---------- */
  update(G, dt, clock) {
    this.crowd.update(dt); this.live(G, dt, clock);
    for (const m of this.marks) if (m.material.opacity > 0) m.material.opacity = max(0, m.material.opacity - dt * this.markFade);
    const on = !!G && (G.phase === 'serve' || !!G.ball); this.bird.visible = this.spot.visible = on; let n = 0;
    if (on) {
      let p, age = 0; const b = G.ball;
      if (G.phase === 'serve' || !b) p = G.held(G.server, O); else { // a ball nobody has struck yet hangs a moment at the racket: a swing is told late, and it must not have to be fetched back from behind the player
        const due = G.plan?.T ?? 1e9, at = G.t > due ? due + (G.t - due) * 0.25 : G.t; age = at - b.t0; p = G.ballAt(at, O); }
      this.off.multiplyScalar(Math.exp(-dt * 16)); this.bird.position.set(p.x, p.y, p.z).add(this.off); this.last.copy(this.bird.position); this.spot.position.set(this.last.x, 0.008, this.last.z); this.spot.scale.setScalar(1 + this.last.y * 0.18);
      if (b && G.phase !== 'serve') {
        const spin = b.f.spin; this.bird.rotation.x -= dt * spin * 22 * Math.sign(b.f.v[2] || 1); this.bird.rotation.z += dt * 2;
        const span = 0.017; for (let i = 0; i < TRAIL && age - (i + 1) * span > 0; i++) { const a = G.ballAt(b.t0 + age - i * span, O); A.set(a.x, a.y, a.z); const c = G.ballAt(b.t0 + age - (i + 1) * span, O); B.set(c.x, c.y, c.z); const len = A.distanceTo(B), r = this.ballSize * 0.75 * (1 - i / TRAIL); if (len < 1e-3 || len > 2) continue; Q.setFromUnitVectors(UP, S.copy(A).sub(B).divideScalar(len)); this.trail.setMatrixAt(n++, M.compose(A.lerp(B, 0.5), Q, S.set(r, len, r))); }
        const sp = hypot(b.f.v[0], b.f.v[2]); this.trail.material.opacity = clamp((sp - 7) / 30, 0, 0.55); this.trail.material.color.set(spin > 0.3 ? '#ffd23d' : spin < -0.3 ? '#8fe3ff' : '#ffffff');
      }
    }
    this.trail.count = n; this.trail.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 2; i++) {
      const { ring, inner, here, color } = this.aim[i], P = G?.plan, mine = P && P.j === i && G.cue(i) && !(G.solo && i);
      ring.visible = inner.visible = here.visible = !!mine;
      if (mine) { const soon = max(0, P.T - G.t); ring.position.set(P.x, P.y, P.z); inner.position.copy(ring.position); ring.lookAt(ring.position.x, ring.position.y, ring.position.z + 1); ring.scale.setScalar(0.5 + soon * 1.5); ring.material.color.set(soon < 0.2 ? '#4ff0c0' : color); ring.material.opacity = clamp(1.3 - soon, 0.25, 1); here.position.x = G.p[i].to.x; here.position.z = G.p[i].to.z; here.material.opacity = 0.55 * clamp(1.3 - soon, 0, 1); }
      const h = this.h[i]; if (!G || !h.word) { for (const k in this.say[i]) this.say[i][k].visible = false; continue; }
      h.age += dt; const p = G.p[i]; for (const k in this.say[i]) { const t = this.say[i][k]; t.visible = k === h.word && h.age < 0.8; if (t.visible) { const pop = 1 + 0.35 * max(0, 1 - h.age / 0.15); t.position.set(p.x, 2.35 + h.age * 0.35, p.z); t.scale.set(1.05 * pop, 0.35 * pop, 1); } }
    }
  }
  live() {} // moving scenery

  /* ---------- the cameras: behind and above each player's own end, a little to the free side so that the racket is never hidden ---------- */
  camera(eye, look, G, wide, i = 0) {
    const p = G.p[i], s = side(i), R = this.rule, h = this.h[i];
    // over the shoulder of the side the ball is coming to, so the body never hides the stroke
    const free = s * handSign(p.hand) * this.camSide * (G.plan?.j === i && G.plan.side === 'back' && !G.plan.overhead ? -this.backSide : 1), x = p.x * 0.72;
    h.cam = h.cam == null ? free : h.cam + (free - h.cam) * 0.06;
    const z = max(R.half * this.camNear, abs(p.z)) + this.camBack + wide * 3.2;
    eye.set(x + h.cam, this.camHigh + wide * 2.2, s * z); look.set(x * 0.6 + h.cam * 0.25, 0.55, -s * R.half * (0.12 + wide * 0.12));
  }

  /* ---------- what happens ---------- */
  word(i, k) { if (this.G.solo && i) return; const h = this.h[i]; h.word = k; h.age = 0; }
  dust(x, z, k = 1) { this.kit.puff(x, 0.06, z, { n: 6 + 6 * k, color: this.dustColor, force: 0.5 + k * 0.5, up: 0.4, size: 0.16, life: 0.55, grav: 1.4, alpha: 0.6 }); }
  react(e, G) {
    super.react(e, G); const { kit } = this, i = e.who, name = i === undefined ? '' : kit.name(i);
    if (e.k === 'start') { this.h[i].start = G.t; if (G.plan?.j === i || (G.phase === 'serve' && G.server === i)) kit.fx('swish'); }
    else if (e.k === 'hit') {
      const h = this.h[i], p = G.p[i], s = side(i), R = this.rule, hand = p.hand, sweetAt = sweet(e.name, hand, R.long), t = shape(e.name, 0.5, { hand }).tool[hand];
      const o = { hand, power: clamp(e.power, 0.15, 1), height: e.y - t[1] * R.long, reach: clamp(((e.x - p.x) * s - sweetAt[0]) / 0.45, -0.7, 0.7) };
      h.sw = { name: e.name, o, t: 0, k0: h.name === e.name ? (h.k ?? 0) : 0.2, at: { x: e.x, y: e.y, z: e.z } };
      // a ball struck a moment ago is shown gliding over from where it seemed to be going
      const now = G.ballAt(G.t, O); this.off.set(this.last.x - now.x, this.last.y - now.y, this.last.z - now.z); if (this.off.length() > 2.5) this.off.set(0, 0, 0);
      if (e.word) this.word(i, e.word);
      const hard = e.power > 0.65, smash = e.name === 'smash';
      this.crack(e.power, e.spin, smash);
      kit.burst(e.x, e.y, e.z, { n: e.word === 'perfect' ? 18 : 5, color: e.word === 'perfect' ? PLAY[i] : '#ffffff', force: 1.5 + e.power * 2, up: 0.6, size: 0.07, life: 0.35 });
      if (smash && hard) { kit.stop(0.05); kit.shake(0.3); kit.fx('smash'); this.crowd.cheer(0.8); } else if (hard && e.word === 'perfect') { kit.stop(0.035); kit.shake(0.12); }
      if (e.power > 0.45 && !e.serve) this.dust(p.x, p.z, e.power);
    }
    else if (e.k === 'hard') this.word(i, 'hard');
    else if (e.k === 'wait') this.word(i, 'wait');
    else if (e.k === 'toss') kit.fx('swish');
    else if (e.k === 'bounce') { this.thud(e.hard); this.dust(e.x, e.z, clamp(e.hard / 22, 0.15, 1)); const m = this.marks[this.mark++ % MARKS]; m.position.x = e.x; m.position.z = e.z; m.material.opacity = 0.55; }
    else if (e.k === 'net') { this.shown = G.t; kit.synth((tone, noise) => { noise('bandpass', 700, 0, 0.16, 0.45, 180); tone('sine', 150, 0, 0.18, 0.3, 60); }); kit.shake(0.08); }
    else if (e.k === 'retoss') kit.toast(vi`Tung lại nào`);
    else if (e.k === 'under') kit.toast(vi`Giao từ dưới hông!`, vi`vung từ thấp lên`, 'bad');
    else if (e.k === 'miss') { kit.fx('drop'); const p = G.p[i]; p.shaken = G.t; }
    else if (e.k === 'fault') { kit.fx('tick'); if (e.second) kit.toast(vi`Giao hỏng!`, vi`còn lần giao thứ hai`, 'bad'); }
    else if (e.k === 'point') {
      G.lastWinner = i; const why = { out: vi`bóng ra ngoài`, net: vi`bóng mắc lưới`, miss: vi`đỡ hụt rồi`, ace: vi`giao bóng ăn điểm`, double: vi`giao hỏng hai lần`, serve: vi`giao bóng hỏng` }[e.why];
      kit.toast(vi`${name} ăn điểm!`, `${e.score}  ·  ${why}`, G.solo && i ? 'bad' : 'gold'); const big = e.rally >= 6 || e.why === 'ace'; this.crowd.cheer(big ? 1.4 : 0.7); kit.fx('cheer', big ? 1.3 : 0.6); kit.fx('bell', 3);
    }
  }
}
