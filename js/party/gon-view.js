// Two goals side by side on a festival field. The camera stands behind each keeper, high enough to look over their head; the gloves are exactly where the rules say the hands are,
// and the keeper's body is drawn half transparent, so the ball is never hidden behind it.
import { vi } from '../lang.js';
import { THREE, Scene, paint, mesh, group, box, pole, ball, cone, solid, flat, COLORS, PLAY, damp, lerp, clamp, ease, coat, egg, limb } from './kit.js';
import { field, hills, bunting, Folk, drum, khen } from './spring.js';
import { form } from './form.js';
import { RULE, stretch } from './gon.js';
const { sin, cos, abs, min, max, sign, sqrt, hypot, PI } = Math, V3 = THREE.Vector3;
const APART = 6.4, HZ = 0.34, S = 1.04, W = RULE.wide / 2 + 0.06, H = RULE.high + 0.06;

const football = () => { const g = ball(RULE.ball, 2).toNonIndexed(), p = g.attributes.position, c = new Float32Array(p.count * 3), v = new V3(), phi = (1 + sqrt(5)) / 2, tips = [[0, 1, phi], [0, -1, phi], [1, phi, 0], [-1, phi, 0], [phi, 0, 1], [phi, 0, -1]].flatMap((q) => [new V3(...q).normalize(), new V3(...q).normalize().negate()]), dark = new THREE.Color('#1d2030'), white = new THREE.Color('#fbfdff'); for (let i = 0; i < p.count; i += 3) { v.fromBufferAttribute(p, i).add(new V3().fromBufferAttribute(p, i + 1)).add(new V3().fromBufferAttribute(p, i + 2)).normalize(); const col = tips.some((t) => t.dot(v) > 0.92) ? dark : white; for (let k = 0; k < 3; k++) col.toArray(c, (i + k) * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); return g; };
// A keeper's glove, fingers up, the palm facing the shooter. s: -1 left, 1 right. It is drawn over the keeper's body, so the parts are listed back to front
const gloveParts = (color, s) => [egg(0, -0.02, -0.035, 0.1, 0.11, 0.055, '#fdfdff'), egg(0, -0.02, 0, 0.125, 0.14, 0.075, color), ...[-1.5, -0.5, 0.5, 1.5].map((k) => limb([k * 0.058, 0.06, 0], [k * 0.074, 0.175 - abs(k) * 0.02, 0], 0.031, color, 8, 4)), limb([-s * 0.09, -0.04, -0.01], [-s * 0.18, 0.06, -0.02], 0.036, color, 8, 4), limb([0, -0.19, 0], [0, -0.13, 0], 0.085, '#fdfdff', 14, 3), coat(new THREE.TorusGeometry(0.087, 0.018, 8, 20), '#26306e', { r: [PI / 2, 0, 0], t: [0, -0.175, 0] })];
// The snow striker: legs that can plant and swing, hips that point somewhere, a jersey and a woollen hat
function striker(color) {
  const root = group(), hips = group(root, 0, 0.62, 0), chest = group(hips);
  mesh([egg(0, 0.02, 0, 0.27, 0.2, 0.22, '#f3f7ff'), egg(0, 0.3, 0, 0.29, 0.29, 0.24, color), coat(new THREE.TorusGeometry(0.24, 0.035, 8, 24), '#fdfdff', { r: [PI / 2, 0, 0], t: [0, 0.16, 0] })], solid(), chest);
  const head = group(chest, 0, 0.72, 0); mesh([egg(0, 0, 0, 0.23, 0.22, 0.22, '#f6f9ff'), ...[-1, 1].map((s) => egg(s * 0.08, 0.04, 0.2, 0.028, 0.032, 0.02, '#17131a')), coat(cone(0.04, 0.2, 8), '#ff7a2e', { r: [PI / 2, 0, 0], t: [0, -0.02, 0.31] }), egg(0, 0.17, -0.02, 0.21, 0.1, 0.21, color), egg(0, 0.27, -0.03, 0.06, 0.06, 0.06, '#ffc52e')], solid(), head);
  const arms = [-1, 1].map((s) => { const a = group(chest, s * 0.3, 0.42, 0); mesh([limb([0, 0, 0], [s * 0.1, -0.34, 0], 0.05, color), egg(s * 0.11, -0.4, 0, 0.065, 0.065, 0.065, '#f6f9ff')], solid(), a); return a; });
  const legs = [-1, 1].map((s) => { const l = group(hips, s * 0.13, 0, 0); mesh([limb([0, 0, 0], [0, -0.5, 0], 0.075, '#f3f7ff'), egg(0, -0.56, 0.07, 0.09, 0.065, 0.16, '#26306e')], solid(), l); return l; });
  root.scale.setScalar(1.3); return { root, hips, chest, head, arms, legs };
}
const words = (text, color) => { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'); x.font = '900 76px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 16; x.lineJoin = 'round'; x.strokeStyle = '#1b1430'; x.strokeText(text, 256, 68, 490); x.fillStyle = color; x.fillText(text, 256, 68, 490); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

export class View extends Scene {
  place = 1540; lift = 30; spots = [{ x: -0.95, y: 0, z: 1.6 }, { x: 0.95, y: 0, z: 1.6 }];
  stacked = (G) => !!G && !G.solo && 'cols';
  berths() { return [this.kit.name(0), this.kit.name(1)]; }
  build() {
    const g = this.g; this.ghosts = new Map();
    field(g, { w: 36, l: 34, z: -5, bare: [-1, 0, 1].flatMap((i) => [[i * APART / 2, 0.2, 2, 1.1], [i * APART / 2, -9, 0.8, 0.8]]), draw: (x, k) => { x.strokeStyle = '#fbfff2cc'; x.lineWidth = 0.07 * k; for (const cx of [-APART / 2, 0, APART / 2]) { if (!cx) continue; x.strokeRect((cx - 2.9) * k, -3.2 * k, 5.8 * k, 3.2 * k); x.beginPath(); x.arc(cx * k, -9 * k, 0.1 * k, 0, 7); x.stroke(); } x.beginPath(); x.moveTo(-9 * k, 0); x.lineTo(9 * k, 0); x.stroke(); } });
    hills(g, { z: -28 });
    this.folk = new Folk(g, Array.from({ length: 54 }, (_, i) => { if (i < 30) { const s = i % 2 ? 1 : -1, n = i >> 1; return { x: s * (8.3 + (n % 3) * 0.85), y: (n % 3) * 0.16, z: -1 - ((n / 3) | 0) * 2.3 - (n % 3) * 0.5, face: -s * 1.15, s: 0.92 }; } const n = i - 30; return { x: (n - 11.5) * 0.66, y: (n % 2) * 0.1, z: -13.4 - (n % 2) * 0.8, s: 0.92 }; }));
    const posts = []; for (const s of [-1, 1]) for (const z of [1.5, -5, -12.6]) posts.push(paint(pole(0.07, 4, 9), '#8aa04e', { t: [s * 7.4, 2, z] }), paint(cone(0.34, 0.6, 3), z < -6 ? COLORS.pink : COLORS.sun, { s: [1, 1, 0.1], r: [0, 0, -PI / 2], t: [s * 7.4 + 0.3, 3.7, z] })); mesh(posts, solid(), g);
    for (const s of [-1, 1]) { bunting(g, [s * 7.4, 3.6, -5], [s * 7.4, 3.6, -12.6]); bunting(g, [s * 7.4, 3.6, 1.5], [s * 7.4, 3.6, -5]); } bunting(g, [-7.4, 3.9, -12.6], [7.4, 3.9, -12.6], { sag: 0.8 });
    // the goals: bamboo posts wrapped in cloth, a net the eye can see through
    const wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), thin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, transparent: true, opacity: 0.55 }), line = new THREE.LineBasicMaterial({ color: '#f6fbff', transparent: true, opacity: 0.26, depthWrite: false });
    const net = []; const seg = (a, b) => net.push(...a, ...b), D = 0.85;
    for (let i = 0; i <= 22; i++) { const x = -W + (i / 22) * 2 * W; seg([x, 0, D], [x, H, D]); seg([x, H, D], [x, H, 0]); } for (let j = 0; j <= 11; j++) { const y = (j / 11) * H; seg([-W, y, D], [W, y, D]); for (const s of [-1, 1]) seg([s * W, y, D], [s * W, y, 0]); } for (let k = 1; k < 4; k++) { const z = (k / 4) * D; seg([-W, H, z], [W, H, z]); for (const s of [-1, 1]) seg([s * W, 0, z], [s * W, H, z]); }
    const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(net, 3));
    this.goals = [0, 1].map(() => { const q = group(g), p = [], top = []; for (const s of [-1, 1]) { p.push(paint(pole(0.065, H, 14), '#fdfdff', { t: [s * W, H / 2, 0] }), paint(ball(0.1, 2), COLORS.sun, { t: [s * W, H + 0.04, 0] })); for (let y = 0.35; y < H - 0.2; y += 0.55) p.push(paint(new THREE.TorusGeometry(0.068, 0.022, 7, 16), COLORS.pink, { r: [PI / 2, 0, 0], t: [s * W, y, 0] })); } top.push(paint(pole(0.05, W * 2, 12), '#fdfdff', { r: [0, 0, PI / 2], t: [0, H, 0] })); mesh(p, wood, q); mesh(top, thin, q).castShadow = false; const nl = new THREE.LineSegments(ng, line); q.add(nl); return { q, net: nl, bulge: 0 }; });
    this.strikers = [0, 1].map((i) => { const s = striker(PLAY[i]); g.add(s.root); return s; });
    const geo = football(), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, emissive: '#ffffff', emissiveIntensity: 0.08 }), disc = new THREE.CircleGeometry(1, 20).rotateX(-PI / 2);
    // two balls in the air at most at each goal (a pair), and the one lying on the spot
    this.balls = [0, 1].map(() => Array.from({ length: 3 }, () => { const m = mesh(geo, mat, g), sh = new THREE.Mesh(disc, flat('#14260c', 0.4)), tail = Array.from({ length: 5 }, (_, k) => { const t = new THREE.Mesh(geo, flat('#ffffff', 0.2 - k * 0.035)); g.add(t); return t; }); g.add(sh); return { m, sh, tail }; }));
    const cover = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, transparent: true, depthTest: false, depthWrite: false });
    this.gloves = [0, 1].map((i) => Object.fromEntries([['L', -1], ['R', 1]].map(([h, s]) => { const q = group(g), m = mesh(gloveParts(PLAY[i], s), cover, q), o = new THREE.Mesh(new THREE.RingGeometry(RULE.glove - 0.014, RULE.glove + 0.008, 40), flat(PLAY[i], 0.55)); m.renderOrder = 5; m.castShadow = false; o.material.depthTest = false; o.renderOrder = 6; q.add(o); return [h, { q, m, o, pop: 0 }]; })));
    this.signs = [[vi`Thủng lưới!`, '#ff8a8a'], [vi`Sượt cột!`, '#ffffff'], [vi`Đẩy ra!`, '#8ff0d4'], [vi`Bắt dính!`, '#ffd84a']].map(([t, c]) => words(t, c));
    this.sign = [0, 1].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, toneMapped: false })); s.scale.set(2.2, 0.55, 1); s.renderOrder = 8; s.visible = false; g.add(s); return { s, t: 9 }; });
    this.ring = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.27, 40), flat('#ffffff', 0)); m.material.depthTest = false; m.renderOrder = 7; g.add(m); return { m, t: 9 }; });
    this.enter(null);
  }
  gx(i) { return (i - 0.5) * APART; }
  enter(G) {
    this.G = G; this.fly = new Map(); this.me = [0, 1].map((i) => ({ x: this.gx(i), air: 0, hop: 0, vx: 0 })); this.sign.forEach((s) => (s.t = 9)); this.ring.forEach((s) => (s.t = 9)); this.beat = 0;
    this.goals.forEach((q, i) => q.q.position.set(this.gx(i), 0, 0)); if (G) G.p.forEach((_, i) => this.ghost(i)); else this.solid();
  }
  leave() { this.solid(); }
  // the keeper's own body, seen through: the ball and the far glove show behind it. Heroes belong to the whole game, so they are put back afterwards
  ghost(i) {
    const h = this.kit.hero(i); if (!h?.root) return;
    h.root.traverse((o) => { if (!o.isMesh || this.ghosts.has(o)) return; const m = o.material; this.ghosts.set(o, [m, o.visible]); if (o.isInstancedMesh) { o.visible = false; return; } o.material = [m].flat().map((q) => new THREE.MeshStandardMaterial({ color: q.color, map: q.map, vertexColors: q.vertexColors, roughness: 0.75, transparent: true, opacity: 0.42 })); if (!Array.isArray(m)) o.material = o.material[0]; });
  }
  solid() { this.ghosts.forEach(([m, seen], o) => { [o.material].flat().forEach((q) => q.dispose()); o.material = m; o.visible = seen; }); this.ghosts.clear(); }

  update(G, dt, clock) {
    this.G = G; this.folk.update(dt); this.clock = clock;
    for (const q of this.goals) { q.bulge = max(0, q.bulge - dt * 2.2); q.net.scale.z = 1 + sin(q.bulge * 9) * q.bulge * 0.45; }
    for (const s of this.sign) { s.t += dt; s.s.visible = !!G && s.t < 1.1; if (s.s.visible) { const k = ease(s.t, 0, 0.18); s.s.scale.set(2.8 * (0.6 + 0.4 * k), 0.7 * (0.6 + 0.4 * k), 1); s.s.material.opacity = 1 - ease(s.t, 0.8, 1.1); s.s.position.y = 2.75 + s.t * 0.18; } }
    for (const r of this.ring) { r.t += dt; r.m.material.opacity = G && r.t < 0.45 ? 0.9 * (1 - r.t / 0.45) : 0; r.m.scale.setScalar(1 + r.t * 3.5); }
    for (const pool of this.balls) for (const b of pool) { b.m.visible = b.sh.visible = false; b.tail.forEach((t) => (t.visible = false)); }
    for (let i = 0; i < 2; i++) {
      const c = G?.p[i], gx = this.gx(i); for (const h of ['L', 'R']) { const q = this.gloves[i][h]; q.q.visible = !!c; if (!c) continue; const [x, y] = c.glove[h]; q.pop = max(0, q.pop - dt * 5); q.q.position.set(gx + x, y, 0.04); const d = c.dive.dir * stretch(G.t - c.dive.t0); q.m.rotation.set(0, 0, -clamp(x * 0.28 + d * 0.9 + (h === 'L' ? -0.12 : 0.12), -1.5, 1.5)); q.m.scale.setScalar(1.22 + q.pop * 0.3); }
      this.run(G, i, dt, clock);
    }
    if (G) this.shots(G, dt);
  }
  // the striker's run-up tells where the ball will go: from the other side, hips and standing foot turned that way, leaning back for a high one
  run(G, i, dt, clock) {
    const s = this.strikers[i], gx = this.gx(i), b = G?.cur, spot = -RULE.dist;
    let x = gx - 0.55, z = spot - 1.7, yaw = 0, swing = 0, lean = 0, walk = 0, plant = 0;
    if (b) {
      const balls = G.balls.filter((q) => q.n >= b.n), q = balls.find((o) => G.t < o.tk + 0.35) ?? balls[balls.length - 1], side = q.side, from = q.second ? 0.65 : RULE.run + (q.kind === 'f' ? RULE.feint : 0), u = G.t - (q.tk - from), p = clamp(u / from, 0, 1);
      const stutter = q.kind === 'f' ? 0.45 * ease(p, 0.4, 0.52) * (1 - ease(p, 0.66, 0.9)) : 0, r = max(0, ease(p, 0, 1) * 0.55 + p * 0.45 - stutter * 0.3);
      x = gx - side * lerp(q.second ? 0.5 : 1.0, 0.24, r); z = lerp(spot - (q.second ? 0.9 : 2.1), spot - 0.32, r); yaw = side * lerp(0.1, 0.55, ease(p, 0.35, 0.95)); walk = p < 1 ? (1 - stutter * 1.8) : 0; plant = ease(p, 0.75, 0.97);
      const k = G.t - q.tk; swing = k < -0.22 ? 0 : k < 0 ? -1.25 * ease(k, -0.22, -0.03) : lerp(-1.25, 1.5, ease(k, 0, 0.14)) * (1 - ease(k, 0.45, 0.9)); lean = (clamp((q.y - 0.9) / 1.2, -0.6, 1) * -0.28 + 0.06) * plant;
    }
    const ph = clock * 13 * (walk > 0.3 ? 1 : 0); s.root.position.set(x, abs(sin(ph)) * 0.05 * max(0, walk), z); s.root.rotation.y = yaw * 0.4; s.hips.rotation.y = yaw * 0.6;
    s.chest.rotation.set(lean, 0, -yaw * 0.12); s.head.rotation.y = yaw * 0.25 - s.root.rotation.y;
    const run = sin(ph) * 0.75 * max(0, walk) * (1 - plant), foot = yaw > 0 ? 1 : 0; // right foot kicks across to the left and the other way round
    s.legs.forEach((l, n) => { const kicking = n === foot; l.rotation.set(kicking ? (abs(swing) > 0.01 ? -swing : run) : n ? -run : run, kicking ? 0 : yaw * 0.9 * plant, kicking ? 0 : (n ? 1 : -1) * 0.12 * plant); });
    s.arms.forEach((a, n) => { a.rotation.set(n ? run : -run, 0, (n ? 1 : -1) * (0.2 + 0.5 * plant + abs(swing) * 0.4)); });
  }
  // every ball at both goals: flying, caught, pushed away or in the net
  shots(G, dt) {
    for (let i = 0; i < 2; i++) {
      const gx = this.gx(i), c = G.p[i], pool = this.balls[i]; let n = 0;
      const show = (p, s = 1) => { const o = pool[n++]; if (!o) return null; o.m.visible = o.sh.visible = true; o.m.position.set(gx + p[0], p[1], p[2]); o.m.scale.setScalar(s); o.sh.position.set(gx + p[0], 0.02, p[2]); o.sh.scale.setScalar(RULE.ball * (1.5 - min(p[1], 2) * 0.3)); return o; };
      for (const b of G.balls) {
        const u = G.t - b.tk, res = b.res[i];
        if (u < 0) { if (b === G.cur || !b.second) show([0, RULE.ball, -RULE.dist]); continue; }
        let f = this.fly.get(b)?.[i];
        if (res && f) {
          if (res.how === 3) { const p = [(c.glove.L[0] + c.glove.R[0]) / 2, (c.glove.L[1] + c.glove.R[1]) / 2, -0.06]; f.k = min(1, f.k + dt * 9); if (G.t > b.at + 1.3) continue; show(f.p.map((v, j) => lerp(v, p[j], f.k))); continue; }
          f.v[1] -= 9.81 * dt; for (let j = 0; j < 3; j++) f.p[j] += f.v[j] * dt; if (f.p[1] < RULE.ball && f.v[1] < 0) { f.p[1] = RULE.ball; f.v[1] *= -0.45; f.v[0] *= 0.7; f.v[2] *= 0.7; } if (!res.how && f.p[2] > 0.8 && f.v[2] > 0) { f.p[2] = 0.8; f.v = [f.v[0] * 0.2, f.v[1] * 0.3, -0.3]; this.goals[i].bulge = 1; this.net(i); }
          const o = show(f.p); if (o) { o.m.rotation.x += f.v[2] * dt * 4; o.m.rotation.z -= f.v[0] * dt * 4; } continue;
        }
        // while it waits to be judged, a ball that meets a glove lingers there instead of flying on: the eye gets the save at once
        const near = u > b.T && ['L', 'R'].some((h) => hypot(c.glove[h][0] - b.x, c.glove[h][1] - b.y) < RULE.glove + RULE.ball + RULE.tip + 0.1), e = u <= b.T ? u : near ? b.T + min(u - b.T, 0.02) : u, p = b.path.at(e);
        const o = show(p); if (!o) continue; o.m.rotation.x = -u * 14; o.m.rotation.z = -u * b.curl * 3;
        if (u < b.T) o.tail.forEach((t, k) => { const q = b.path.at(max(0, u - (k + 1) * 0.018)); t.visible = true; t.position.set(gx + q[0], q[1], q[2]); t.scale.setScalar(1 - k * 0.12); });
      }
      if (!G.balls.some((b) => G.t < b.tk) && G.balls.every((b) => G.t > b.tk + b.T)) show([0, RULE.ball, -RULE.dist]);
    }
  }
  net(i) { this.kit.synth((tone, noise) => { noise('lowpass', 900, 0, 0.3, 0.3 * (i && this.G.solo ? 0.3 : 1), 200); }); }

  // the keeper: body and legs from form(), hands on the gloves. The feet stay planted until the body has gone too far over them
  hero(i, G, inp, dt, clock) {
    if (!G) return { ...this.spots[i], arms: 'live' };
    const c = G.p[i], m = this.me[i], gx = this.gx(i), u = G.t - c.dive.t0, d = c.dive.dir * stretch(u), diving = u < RULE.dive.end && c.dive.dir !== 0, want = gx + RULE.k * clamp(c.x, -0.6, 0.6), z = HZ;
    let hop = 0; if (!diving) { if (abs(want - m.x) > 0.24 || m.air > 0) { m.air = min(1, m.air + dt / 0.2); m.x = damp(m.x, want, 14, dt); hop = sin(m.air * PI) * 0.09; if (m.air >= 1) m.air = 0; } } else m.air = 0;
    const lx = (c.glove.L[0] + c.glove.R[0]) / 2 + gx - m.x, ly = (c.glove.L[1] + c.glove.R[1]) / 2; let p;
    if (diving) { const k = u < RULE.dive.rise ? 0.5 * (u / RULE.dive.rise) : u < RULE.dive.hold ? 0.5 + 0.5 * ease(u, RULE.dive.rise, RULE.dive.hold) : 1 - ease(u, RULE.dive.hold + 0.05, RULE.dive.end); p = form('dive', k, { reach: c.dive.dir * 0.8, height: ly }); }
    else { p = form('keeper', 0.5, { reach: clamp(lx, -1, 1), height: clamp(ly, 0.2, 2) }); p.shift = [clamp((want - m.x) / S, -0.22, 0.22), 0]; p.sink = max(p.sink ?? 0, 0.12 + c.crouch * 0.3); }
    const x = m.x + d * 0.62; if (diving && u > RULE.dive.end - 0.15) m.x = damp(m.x, want, 8, dt);
    const hand = (h) => [gx + c.glove[h][0], c.glove[h][1] - 0.1, 0.1]; delete p.hands;
    return { ...p, x, y: hop, z, yaw: PI, scale: S, hold: { L: hand('L'), R: hand('R') }, look: -0.05, ring: false };
  }
  camera(eye, look, G, wide, i = 0) { const gx = this.gx(G.solo ? 0 : i), c = G.p[G.solo ? 0 : i], lean = clamp((c.glove.L[0] + c.glove.R[0]) / 2, -1.5, 1.5) * 0.09 * (1 - wide); eye.set(gx + lean, 2.95 + wide * 1.5, 4.35 + wide * 5.2); look.set(gx + lean, 0.78 + wide * 0.8, -3); }
  react(e, G) {
    super.react(e, G); const kit = this.kit, own = !G.solo || e.who === 0, vol = own ? 1 : 0.3;
    if (e.k === 'runup') { drum(kit.synth, 0.8); kit.synth((tone, noise) => [0.34, 0.6, 0.8, 0.92].forEach((d) => tone('sine', 108, d, 0.14, 0.28, 50))); if (e.kind === 'x') { kit.toast(vi`Quả cuối!`, vi`nhân đôi`, 'gold'); khen(kit.synth, 5); this.folk.cheer(0.6); } else if (e.kind === 'd' && G.n < 7) kit.toast(vi`Hai quả liền!`, '', 'gold'); }
    if (e.k === 'kick') { kit.fx('pock', 0.6 + 0.4 * e.power); kit.synth((tone, noise) => { tone('sine', 150 + 60 * e.power, 0, 0.14, 0.55, 45); noise('bandpass', 700 + 1400 * e.power, 0.02, 0.35, 0.16, 300); }); for (let i = 0; i < 2; i++) kit.puff(this.gx(i), 0.1, -RULE.dist, { n: 8, color: '#d8c08a', force: 0.9, up: 0.7, life: 0.5, size: 0.14 }); }
    if (e.k === 'dive' && own) { kit.fx('swish', 0.8 * vol); this.folk.cheer(0.2); }
    const thud = (i, x, y) => { kit.synth((tone, noise) => { tone('sine', 98, 0, 0.2, 0.6 * vol, 44); noise('lowpass', 1500, 0, 0.09, 0.5 * vol, 400); }); kit.burst(this.gx(i) + x, y, 0.1, { n: 16, color: '#ffffff', force: 2.3, up: 1.1, life: 0.45, size: 0.09 }); };
    if (e.k === 'touch') { thud(e.who, e.x, e.y); if (own) kit.shake(0.18); }
    if (e.k === 'save' || e.k === 'goal') {
      if (e.how > 1 && !e.ball.met?.[e.who]) thud(e.who, e.x, e.y); // a save that only the late pictures showed
      const i = e.who, gx = this.gx(i), c = G.p[i], b = e.ball, x = gx + e.x, how = e.how, s = this.sign[i], f = this.fly.get(b) ?? this.fly.set(b, []).get(b);
      s.t = 0; s.s.material.map = this.signs[how]; s.s.material.needsUpdate = true; s.s.position.set(gx + clamp(e.x, -1, 1), 2.75, 0);
      const p = b.path.at(b.T), v = b.path.at(b.T - 0.03), vel = p.map((q, j) => (q - v[j]) / 0.03);
      const g = how && c.glove, hit = how && (hypot(g.L[0] - e.x, g.L[1] - e.y) < hypot(g.R[0] - e.x, g.R[1] - e.y) ? b.res[i].L : b.res[i].R);
      if (!how) f[i] = { p: b.path.at(min(b.T + 0.12, (b.T + RULE.late))), v: vel.map((q) => q * 0.55), k: 0 };
      else if (how === 3) f[i] = { p: [...p], v: [0, 0, 0], k: 0 };
      else if (how === 2) { const dx = e.x - hit[0]; f[i] = { p: [p[0], p[1], -0.1], v: [dx * 9 + sign(e.x || 1) * 1.6, 2.2 + (e.y - hit[1]) * 7, -3 - abs(vel[2]) * 0.08], k: 0 }; }
      else f[i] = { p: [p[0], p[1], -0.02], v: [sign(e.x - hit[0] || e.x || 1) * 4.5, 1.8, vel[2] * 0.2], k: 0 };
      const r = this.ring[i]; if (how) { r.t = 0; r.m.position.set(x, e.y, 0.06); r.m.material.color.set(how === 3 ? '#ffd84a' : '#ffffff'); }
      if (how === 3) { for (const h of ['L', 'R']) this.gloves[i][h].pop = 1; kit.burst(x, e.y, 0.1, { n: 26, color: COLORS.sun, force: 2.2, up: 1.2, life: 0.6, size: 0.1 }); if (own) { khen(kit.synth, 7, vol); kit.fx('cheer', 1.1); kit.shake(0.3); kit.stop(0.07); if (G.solo) kit.photo(vi`Bắt dính`); } this.folk.cheer(1.3); }
      else if (how === 2) { this.gloves[i][hit === b.res[i].L ? 'L' : 'R'].pop = 1; if (own) { kit.fx('cheer', 0.7); kit.shake(0.2); kit.stop(0.04); } this.folk.cheer(0.8); }
      else if (how === 1) { kit.synth((tone) => { tone('sine', 880, 0, 0.5, 0.2 * vol); tone('sine', 1318, 0, 0.3, 0.12 * vol); }); kit.burst(x, e.y, 0.05, { n: 8, color: '#fff3c4', force: 1.6, up: 1, life: 0.4, size: 0.07 }); this.folk.cheer(0.5); }
      else if (own) { kit.synth((tone) => { tone('sawtooth', 196, 0, 0.5, 0.07 * vol, 98); tone('sawtooth', 147, 0.1, 0.6, 0.06 * vol, 74); }); }
    }
  }
}
