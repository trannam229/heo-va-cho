// Đấu kiếm, the scene: the brick yard of the communal house (đình) on a festival evening. Curved tile roof at one end, the village gate with two big drums at the other,
// five-colour flags, strings of lanterns, snow folk on both sides. The two fighters stand on a painted ring along z, so each player's camera looks over their own shoulder.
import { vi } from '../lang.js';
import { THREE, Scene, Crowd, paint, mesh, group, box, pole, ball, ring, cone, solid, glow, SHAPES, COLORS, PLAY, damp, lerp, clamp, ease, flat, tex, wool, lantern, drum } from './kit.js';
import { form, mix, follow } from './form.js';
import { RULE, wound } from './kiem.js';
const { sin, cos, abs, min, max, PI } = Math, V3 = THREE.Vector3, va = new V3(), vb = new V3(), Q = new THREE.Quaternion(), up = [PI / 2, 0, 0];
const APART = 1.08, LEN = 0.95, TRAIL = 10, RED = '#a5271f', GOLD = '#ffc52e';
const dirOf = (i) => (i ? 1 : -1); // which way along z the other one stands

// a wooden sword, grip at the origin, hanging along -y; the tassel keeps hanging straight down
function sword(color) {
  const s = group(), wood = '#f0c384', dark = '#8a5a34';
  mesh([paint(box(0.082, LEN - 0.12, 0.034), wood, { t: [0, -0.06 - (LEN - 0.12) / 2, 0] }), paint(box(0.022, LEN - 0.16, 0.042), '#c8915a', { t: [0, -0.06 - (LEN - 0.12) / 2, 0] }), paint(cone(0.058, 0.13, 4), wood, { s: [1, 1, 0.42], r: [PI, PI / 4, 0], t: [0, -LEN, 0] }),
    paint(box(0.17, 0.035, 0.055), dark, { t: [0, -0.04, 0] }), paint(pole(0.027, 0.17, 10), color, { t: [0, 0.05, 0] }), ...[0.0, 0.05, 0.1].map((y) => paint(ring(0.028, 0.006, 12), GOLD, { r: up, t: [0, y, 0] })), paint(ball(0.037, 2), dark, { t: [0, 0.15, 0] })], solid(), s);
  mesh([...[-1, 1].map((e) => paint(box(0.012, LEN - 0.14, 0.036), color, { t: [e * 0.043, -0.07 - (LEN - 0.14) / 2, 0] })), paint(box(0.11, 0.024, 0.036), color, { t: [0, -LEN + 0.07, 0] })], glow(1.5), s).castShadow = false; // bright edges, so that the blade reads against anything
  s.tassel = group(s, 0, 0.16, 0); mesh([paint(pole(0.006, 0.09, 5), GOLD, { t: [0, -0.04, 0] }), paint(ball(0.024, 1), GOLD, { t: [0, -0.09, 0] }), ...[0, 1, 2, 3, 4].map((k) => paint(cone(0.012, 0.15, 5), color, { r: [0, 0, sin(k * 2.4) * 0.14], t: [cos(k * 1.26) * 0.014, -0.17, sin(k * 1.26) * 0.014] }))], solid(), s.tassel).castShadow = false;
  s.tip = group(s, 0, -LEN - 0.04, 0); s.mid = group(s, 0, -LEN * 0.62, 0); s.edge = group(s, 0, -LEN * 0.74, 0); return s;
}

// the glowing arc a fast blade leaves
function trail(color) {
  const pos = new Float32Array(TRAIL * 6), col = new Float32Array(TRAIL * 6), idx = []; for (let k = 0; k < TRAIL - 1; k++) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
  const g = new THREE.BufferGeometry().setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); m.frustumCulled = false; m.renderOrder = 4;
  m.pts = Array.from({ length: TRAIL }, () => [new V3(), new V3(), 0]); m.tint = new THREE.Color(color); return m;
}

export class View extends Scene {
  place = 1900; lift = 0.45; spots = [{ x: -0.95, z: 1.9 }, { x: 0.95, z: 1.9 }];
  build() {
    const g = this.g; this.ground(g); this.house(g); this.gate(g); this.flags(g); this.people(g);
    this.swords = PLAY.map(sword); this.trails = PLAY.map((c) => g.add(trail(c)).children.at(-1));
    this.spark = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 24), flat('#fff3c4', 0)); m.renderOrder = 5; m.visible = false; g.add(m); return m; }); // the flash where two blades meet
    this.enter(null);
  }

  // red bricks, swept, with the fighting ring painted in the middle
  ground(g) {
    const W = 18, L = 24, k = 64, face = tex(W * k, L * k, (x, w, h) => {
      x.fillStyle = '#a3593e'; x.fillRect(0, 0, w, h); const bw = 0.5 * k, bh = 0.25 * k; for (let r = 0; r * bh < h; r++) for (let c = -1; c * bw < w; c++) { x.fillStyle = ['#bd7048', '#c87b4f', '#b06443', '#d08758', '#b76d49'][((r * 7 + c * 13) % 5 + 5) % 5]; x.fillRect(c * bw + (r % 2) * bw / 2 + 2, r * bh + 2, bw - 3, bh - 3); }
      const cx = w / 2, cy = h / 2, disc = (rx, ry, fill, line, lw) => { x.beginPath(); x.ellipse(cx, cy, rx * k, ry * k, 0, 0, 7); if (fill) { x.fillStyle = fill; x.fill(); } if (line) { x.strokeStyle = line; x.lineWidth = lw * k; x.stroke(); } };
      disc(1.75, 2.5, 'rgba(214,150,86,0.55)', '#26306e', 0.2); disc(1.6, 2.35, null, GOLD, 0.05); disc(1.9, 2.65, null, '#f6e3bc', 0.04);
      for (let i = 0; i < 40; i++) { const a = (i / 40) * 2 * PI; x.fillStyle = [COLORS.pink, GOLD, '#ffffff', COLORS.teal][i % 4]; x.beginPath(); x.arc(cx + cos(a) * 1.75 * k, cy + sin(a) * 2.5 * k, 0.06 * k, 0, 7); x.fill(); }
      x.strokeStyle = 'rgba(255,240,200,0.55)'; x.lineWidth = 0.07 * k; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(cx - 0.55 * k, cy + s * APART * k); x.lineTo(cx + 0.55 * k, cy + s * APART * k); x.stroke(); } // where each one starts
    });
    const top = new THREE.Mesh(new THREE.PlaneGeometry(W, L).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: face, roughness: 0.9 })); top.receiveShadow = true; g.add(top);
    mesh([paint(box(W, 5, L), '#6b4a34', { t: [0, -2.52, 0] })], solid(), g);
    const s = [], leaf = []; for (const e of [-1, 1]) for (let i = 0; i < 22; i++) { const z = -10.5 + i; s.push(paint(box(0.32, 0.22, 0.9), i % 2 ? '#9a949f' : '#86808c', { t: [e * 8.6, 0.1, z] })); } // a low stone kerb
    for (let i = 0; i < 160; i++) { const a = i * 2.39996, r = 2.8 + ((i * 37) % 50) / 10; leaf.push(paint(new THREE.CircleGeometry(0.045, 5), [COLORS.pink, '#ff9ec0', GOLD, '#f6e3bc'][i % 4], { r: [-PI / 2, 0, a], t: [cos(a) * r, 0.006 + (i % 3) * 0.001, sin(a) * r * 1.3] })); } // petals from earlier in the day
    mesh([...s, ...leaf], solid(), g).castShadow = false;
  }

  // the đình: a stone plinth, red columns, carved doors and the great roof that turns up at its corners
  house(g) {
    const z = -8.4, H = group(g, 0, 0, z), p = [paint(box(11, 0.35, 3.4), '#8d8794', { t: [0, 0.17, -0.6] }), paint(box(10.4, 0.2, 3), '#a49ea8', { t: [0, 0.42, -0.7] }), paint(box(3.2, 0.16, 0.6), '#a49ea8', { t: [0, 0.08, 1.35] }), paint(box(9.6, 2.5, 0.2), '#6a2f20', { t: [0, 1.75, -1.6] })];
    for (let i = 0; i < 6; i++) { const x = -4.5 + i * 1.8; p.push(paint(pole(0.17, 2.6, 14), RED, { t: [x, 1.8, 0.35] }), paint(pole(0.24, 0.18, 14), '#8d8794', { t: [x, 0.55, 0.35] }), paint(box(0.5, 0.16, 0.5), GOLD, { t: [x, 3.08, 0.35] })); }
    p.push(paint(box(9.8, 0.26, 0.4), RED, { t: [0, 3.2, 0.35] }), paint(box(9.8, 0.08, 0.44), GOLD, { t: [0, 3.02, 0.35] })); mesh(p, solid(), H);
    const door = tex(256, 512, (x, w, h) => { x.fillStyle = '#7c2b1c'; x.fillRect(0, 0, w, h); x.strokeStyle = '#e2a93b'; x.lineWidth = 8; x.strokeRect(14, 14, w - 28, h - 28); x.lineWidth = 4; for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(30, 40 + i * 30); x.lineTo(w - 30, 40 + i * 30); x.stroke(); } for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(40 + i * 35, 40); x.lineTo(40 + i * 35, 280); x.stroke(); } x.fillStyle = '#e2a93b'; x.beginPath(); x.arc(w / 2, 390, 62, 0, 7); x.fill(); x.fillStyle = '#7c2b1c'; for (let i = 0; i < 8; i++) { x.beginPath(); x.ellipse(w / 2 + cos(i * 0.785) * 30, 390 + sin(i * 0.785) * 30, 20, 9, i * 0.785, 0, 7); x.fill(); } });
    const lit = new THREE.MeshStandardMaterial({ map: door, roughness: 0.7, emissive: '#ff9a3a', emissiveIntensity: 0.16 }); for (let i = 0; i < 5; i++) { const d = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 2.2), lit); d.position.set(-3.6 + i * 1.8, 1.65, -1.48); H.add(d); }
    // the roof is one sheet bent so that the eaves lift at the corners
    const tiles = tex(512, 256, (x, w, h) => { x.fillStyle = '#7e3222'; x.fillRect(0, 0, w, h); for (let r = 0; r < 12; r++) for (let c = 0; c <= 32; c++) { x.fillStyle = ['#a8452c', '#9a3d28', '#b25234'][(r * 5 + c * 3) % 3]; x.beginPath(); x.arc(c * 16 + (r % 2) * 8, r * 22 + 10, 9, 0, PI); x.fill(); } });
    const lift = (u) => 0.9 * abs(u) ** 5, eave = (u, v) => [u * (6.4 - v * 1.5), lerp(3.25, 4.9, v ** 1.5) + lift(u) * (1 - v), lerp(1.5, -1, v)], sheet = new THREE.PlaneGeometry(2, 1, 40, 8), P = sheet.attributes.position, uv = sheet.attributes.uv;
    for (let i = 0; i < P.count; i++) P.setXYZ(i, ...eave(uv.getX(i) * 2 - 1, uv.getY(i))); sheet.computeVertexNormals(); const roof = new THREE.Mesh(sheet, new THREE.MeshStandardMaterial({ map: tiles, roughness: 0.8, side: THREE.DoubleSide })); roof.castShadow = roof.receiveShadow = true; H.add(roof);
    const tube = (pts, r, n = 40) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new V3(...q))), n, r, 8), edge = (v) => Array.from({ length: 17 }, (_, i) => eave(i / 8 - 1, v)), q = [paint(tube(edge(0), 0.09), '#4a1c12'), paint(tube(edge(1), 0.17), '#4a1c12'), paint(tube(edge(0).map(([x, y, w]) => [x, y - 0.12, w]), 0.04), GOLD)];
    for (const s of [-1, 1]) { const c = eave(s, 0), t = eave(s, 1); q.push(paint(tube([c, eave(s, 0.5), t], 0.11, 12), '#4a1c12'), paint(tube([c, [c[0] + s * 0.35, c[1] + 0.25, c[2] + 0.1], [c[0] + s * 0.3, c[1] + 0.65, c[2]]], 0.075, 12), GOLD), paint(tube([t, [t[0] - s * 0.1, t[1] + 0.45, t[2]], [t[0] - s * 0.55, t[1] + 0.55, t[2]]], 0.1, 12), '#2f6e5a')); }
    q.push(paint(ball(0.26, 2), GOLD, { t: [0, 5.32, -1] }), paint(ring(0.4, 0.05, 24), RED, { t: [0, 5.32, -1] })); mesh(q, solid(), H);
    const board = tex(512, 160, (x, w, h) => { x.fillStyle = '#5a1a12'; x.fillRect(0, 0, w, h); x.strokeStyle = GOLD; x.lineWidth = 12; x.strokeRect(10, 10, w - 20, h - 20); wool(x, 22, 18, w - 40); x.fillStyle = GOLD; for (let i = 0; i < 3; i++) { const cx = 130 + i * 126; for (let k = 0; k < 8; k++) { x.beginPath(); x.ellipse(cx + cos(k * 0.785) * 24, 95 + sin(k * 0.785) * 24, 18, 8, k * 0.785, 0, 7); x.fill(); } } });
    const b = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.8), new THREE.MeshStandardMaterial({ map: board, roughness: 0.6 })); b.position.set(0, 3.3, 0.62); H.add(b);
  }

  // the village gate at the other end, with the two drums that answer every hit
  gate(g) {
    const z = 8.6, G = group(g, 0, 0, z), p = []; for (const s of [-1, 1]) p.push(paint(box(0.6, 3.2, 0.6), '#d9c6a0', { t: [s * 2.3, 1.6, 0] }), paint(box(0.76, 0.2, 0.76), '#8a5a34', { t: [s * 2.3, 3.25, 0] }), paint(cone(0.34, 0.5, 8), COLORS.pink, { t: [s * 2.3, 3.6, 0] }), paint(box(0.3, 2.2, 0.02), RED, { t: [s * 2.3, 1.7, -0.32] }), paint(box(0.2, 2.1, 0.02), GOLD, { t: [s * 2.3, 1.7, -0.33] }));
    p.push(paint(box(5.2, 0.34, 0.4), '#7f3024', { t: [0, 2.95, 0] }), paint(new THREE.ConeGeometry(1, 1, 4), '#9a3d28', { r: [0, PI / 4, 0] }).scale(3.6, 0.7, 0.75).translate(0, 3.55, 0));
    for (const s of [-1, 1]) p.push(...[-1, 1].map((e) => paint(box(0.08, 0.9, 0.08), COLORS.wood, { r: [0, 0, e * 0.4], t: [s * 3.7 + e * 0.35, 0.42, -0.4] }))); mesh(p, solid(), G);
    this.drums = [-1, 1].map((s) => { const d = group(G, s * 3.7, 1.15, -0.4); d.add(drum(0.55, 0.6)); d.rotation.x = PI / 2 - 0.35; return d; });
  }

  // cờ ngũ hành: square flags in five colours with a ragged fringe, waving
  flags(g) {
    const cloth = (tones) => tex(128, 128, (x, w) => { tones.forEach((c, i) => { x.fillStyle = c; x.fillRect(i * 11, i * 11, w - i * 22, w - i * 22); }); }), sets = [['#d92f2f', GOLD, '#2f9e6a', '#ffffff', '#d92f2f'], ['#2a4db0', '#ffffff', '#d92f2f', GOLD, '#2a4db0'], ['#2f9e6a', '#d92f2f', GOLD, '#2a4db0', '#ffffff']].map(cloth), poles = [];
    this.flag = [[-5.2, -5.4], [5.2, -5.4], [-6.3, -1.6], [6.3, -1.6], [-6.3, 2.2], [6.3, 2.2], [-5.2, 6], [5.2, 6]].map(([x, z], i) => {
      poles.push(paint(pole(0.05, 3.7, 8), '#86a04c', { t: [x, 1.85, z] }), paint(ball(0.08, 1), GOLD, { t: [x, 3.75, z] }));
      const geo = new THREE.PlaneGeometry(1, 1, 10, 4).translate(0.52, 0, 0), m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: sets[i % 3], roughness: 0.8, side: THREE.DoubleSide })); m.position.set(x, 3.15, z); m.rotation.y = x < 0 ? 0.25 : PI - 0.25; m.castShadow = true; g.add(m);
      const fr = []; for (let k = 0; k < 7; k++) { fr.push(paint(cone(0.07, 0.17, 3), k % 2 ? RED : GOLD, { s: [1, 1, 0.1], r: [PI, 0, 0], t: [0.1 + k * 0.14, -0.57, 0] }), paint(cone(0.07, 0.17, 3), k % 2 ? GOLD : RED, { s: [1, 1, 0.1], r: [0, 0, 0], t: [0.1 + k * 0.14, 0.57, 0] })); } mesh(fr, solid(), m).castShadow = false; return { m, home: Float32Array.from(geo.attributes.position.array) };
    });
    const green = [], at = (s, x, z, k, r = 0) => s.scale(k, k, k).rotateY(r).translate(x, 0, z); for (const s of [-1, 1]) green.push(at(SHAPES.bamboo(), s * 8, -7.6, 1.1, s), at(SHAPES.bamboo(), s * 7.8, 6.5, 0.9, -s), at(SHAPES.blossom(), s * 7.4, -4, 1, s * 2), at(SHAPES.blossom(), s * 7.2, 4.4, 0.85, s)); mesh([...poles, ...green], solid(), g);
    // lanterns on two sagging strings down the sides
    this.lamps = []; const string = []; for (const s of [-1, 1]) { const at2 = (u) => [s * lerp(5.2, 5.6, u), 3.7 - sin(u * PI * 3) ** 2 * 0.3, lerp(-6.6, 7.6, u)]; string.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 19 }, (_, i) => new V3(...at2(i / 18)))), 60, 0.012, 4), '#3a2418'));
      for (let i = 0; i < 9; i++) { const l = lantern([COLORS.orange, '#e6335a', GOLD][i % 3], 0.17); const [x, y, z] = at2((i + 0.5) / 9); l.position.set(x, y - 0.27, z); g.add(l); this.lamps.push(l); } } mesh(string, solid(), g).castShadow = false;
  }

  people(g) {
    const seats = []; for (const s of [-1, 1]) for (let i = 0; i < 20; i++) { const back = i % 2, z = -4.8 + (i >> 1) * 1.05 + back * 0.4; seats.push({ x: s * (5.3 + back * 0.8), y: back * 0.3, z, face: -s * PI / 2 + (z > 0 ? 1 : -1) * s * 0.3, s: 0.46 + (i % 3) * 0.035 }); }
    this.crowd = new Crowd(g, seats); const bench = []; for (const s of [-1, 1]) bench.push(paint(box(0.6, 0.3, 10.6), COLORS.wood, { t: [s * 6.1, 0.15, 0] })); mesh(bench, solid(), g);
  }

  enter(G) {
    super.enter(G); this.said = -9; this.beat = 9; this.flash = [9, 9]; this.swords?.forEach((s) => s.removeFromParent());
    this.me = [0, 1].map(() => ({ hand: null, wind: 0, guard: 0, strike: 0, act: null, hold: null, kb: 0, hurt: 9, x: 0, vx: 0, ph: 0, tip: new V3(), v: 0, lunge: 0, dir: 'down', side: 'down', att: null }));
    this.trails?.forEach((t) => { t.visible = false; t.n = 0; }); this.spark?.forEach((m) => (m.visible = false));
  }
  leave() { this.enter(null); }
  stacked(G) { return G && !G.solo ? 'cols' : false; }
  berths() { return [this.kit.name(0), this.kit.name(1)]; }

  update(G, dt, t) {
    this.beat += dt; this.crowd.update(dt);
    const down = max(0, 1 - this.beat / 0.2); this.drums.forEach((d) => d.scale.setScalar(1 + down * 0.09));
    this.flag.forEach(({ m, home }, i) => { const P = m.geometry.attributes.position; for (let k = 0; k < P.count; k++) { const x = home[k * 3]; P.setZ(k, sin(x * 4.2 - t * 4 + i) * 0.11 * x); } P.needsUpdate = true; });
    this.lamps.forEach((l, i) => (l.rotation.z = sin(t * 1.4 + i * 1.7) * 0.1));
    this.spark.forEach((m, i) => { const a = (this.flash[i] += dt); m.visible = a < 0.22; if (m.visible) { m.scale.setScalar(0.08 + a * (i ? 3.4 : 2.1)); m.material.opacity = 0.9 * (1 - a / 0.22); } });
    this.swords.forEach((s, i) => this.blade(s, this.trails[i], this.me[i], !!G && s.parent, dt, t));
  }

  // after the hero was posed: hang the tassel, and drag the arc behind a blade that moves fast
  blade(s, T, m, on, dt, t) {
    if (!s.parent) { T.visible = false; return; }
    s.parent.getWorldQuaternion(Q).multiply(s.quaternion); s.tassel.quaternion.copy(Q.invert()); s.tassel.rotateZ(sin(t * 7) * 0.06 - clamp(m.v * 0.03, 0, 0.5)).rotateX(sin(t * 5) * 0.05);
    const root = this.kit.root.position; s.tip.getWorldPosition(va).sub(root); s.edge.getWorldPosition(vb).sub(root);
    const v = dt > 0.004 ? va.distanceTo(m.tip) / dt : m.v; m.v = damp(m.v, min(v, 30), 30, dt); m.tip.copy(va);
    const P = T.pts, old = P.pop(); old[0].copy(va); old[1].copy(vb); old[2] = on && T.n > 1 ? clamp((m.v - 3.2) / 5, 0, 1) : 0; P.unshift(old); T.n++;
    const pos = T.geometry.attributes.position, col = T.geometry.attributes.color; let any = 0; P.forEach(([a, b, k], j) => { const q = k * (1 - j / (TRAIL - 1)) ** 1.8 * 0.32; any += q; pos.setXYZ(j * 2, a.x, a.y, a.z); pos.setXYZ(j * 2 + 1, b.x, b.y, b.z); col.setXYZ(j * 2, T.tint.r * q + q * 0.45, T.tint.g * q + q * 0.45, T.tint.b * q + q * 0.45); col.setXYZ(j * 2 + 1, T.tint.r * q * 0.25, T.tint.g * q * 0.25, T.tint.b * q * 0.25); });
    pos.needsUpdate = col.needsUpdate = true; T.visible = any > 0.05;
  }

  hold(i, hand) { const s = this.swords[i], m = this.me[i]; if (m.hand !== hand || !s.parent) { if (s.parent) this.kit.drop(s); this.kit.wield(i, hand, s); m.hand = hand; } return s; }

  hero(i, G, inp, dt, clock) {
    const p = G.p[i], m = this.me[i], d = dirOf(i), hand = p.hand, o = { hand }, a = p.att && G.t < p.rec ? p.att : null, over = G.over, since = G.t - p.hurt;
    this.hold(i, hand);
    // drawn back: weight, hips and shoulders say what is coming
    const w = !a && !over && G.phase === 'fight' && wound(p); if (w) m.dir = w.kind; m.wind = damp(m.wind, w ? 1 : 0, w ? 9 : 16, dt);
    // held across: which way the cut it stops is coming
    const flatBlade = abs(p.ly) < 0.55, upright = abs(p.lx) < 0.5, guard = !a && !w && p.v < 5 && (flatBlade && p.y > -1.3 ? (p.y > -0.3 ? 'down' : 'up') : upright && (p.x < 0.05 || p.x > 0.8) ? (p.x < 0.3 ? 'right' : 'left') : null); if (guard) m.side = guard; m.guard = damp(m.guard, guard ? 1 : 0, 12, dt);
    let pose = form('ready', 0, o); if (m.guard > 0.02) pose = mix(pose, form('parry', 0.5, { ...o, dir: m.side }), m.guard); if (m.wind > 0.02) pose = mix(pose, form('cut', 0, { ...o, dir: m.dir }), m.wind * 0.75);
    let lunge = 0;
    if (a) {
      const u = G.t - a.t, T = max(0.06, a.T - a.t), k = u < T ? lerp(0.18, 0.5, u / T) : lerp(0.5, 1, clamp((u - T) / 0.22, 0, 1)), out = clamp((u - T - 0.22) / max(0.1, p.rec - a.T - 0.22), 0, 1), name = a.kind === 'thrust' ? 'thrust' : 'cut';
      pose = mix(pose, form(name, k, { ...o, dir: a.kind === 'thrust' ? 'down' : a.kind, power: a.s }), clamp(u / 0.06, 0, 1) * (1 - ease(out, 0, 1))); lunge = (a.kind === 'thrust' ? 0.42 : 0.3) * ease(u / T, 0, 1) * (1 - ease(out, 0, 1)) * (0.4 + 0.6 * a.s);
    }
    pose = follow(pose, hand, p, 1, { x: p.lx, y: p.ly });
    // blade meets blade: both stop where they met, then spring back
    const H = m.hold; if (H && (H.t += dt) < 0.3) pose = mix(form(H.name, H.k, { ...o, dir: H.dir }), pose, ease((H.t - 0.16) / 0.14, 0, 1));
    m.lunge = damp(m.lunge, lunge, lunge > m.lunge ? 30 : 10, dt); m.kb = damp(m.kb, 0, 4.5, dt); const x = -d * p.bx * 0.45; m.vx = damp(m.vx, dt > 0 ? (x - m.x) / dt : 0, 12, dt); m.x = x;
    const walk = clamp(abs(m.vx) * 0.9 + (m.kb > 0.06 ? 0.7 : 0), 0, 1); if (walk > 0.08 && pose.feet) { m.ph += dt * 13; pose.feet = { L: [...pose.feet.L], R: [...pose.feet.R] }; pose.feet.L[2] += max(0, sin(m.ph)) * 0.09 * walk; pose.feet.R[2] += max(0, -sin(m.ph)) * 0.09 * walk; } // steps, so that no foot slides
    pose.x = x; pose.z = -d * APART + d * m.lunge - d * m.kb; pose.yaw = (i ? 0 : PI) + (hand === 'R' ? 0.16 : -0.16) * (i ? 1 : 1); pose.crouch = p.crouch; pose.sink = (pose.sink ?? 0) + p.crouch * 0.55; pose.bow = (pose.bow ?? 0) + p.crouch * 0.3; pose.floor = 0; // a duck that anybody can see
    if (G.phase === 'salute' && G.nb === 0) { const q = sin(clamp((RULE.salute - G.wait - 0.4) / 1.4, 0, 1) * PI); pose.bow = (pose.bow ?? 0) + q * 0.45; pose.head = 0; }
    if (since < 1.1 && !over) { const q = sin(clamp(since / 1.1, 0, 1) * PI); pose.bow = (pose.bow ?? 0) - q * 0.4 * max(0, 1 - since * 1.8); pose.roll = sin(since * 16) * 0.14 * (1 - since / 1.1); pose.joy = since > 0.3 ? q : 0; }
    if (over) { const win = p.score > G.p[1 - i].score, even = p.score === G.p[1 - i].score; return { x: pose.x, z: -d * APART, yaw: pose.yaw, floor: 0, arms: null, cheer: win || even, joy: 1, bow: win || even ? 0 : 0.3, tool: { [hand]: [0, 1, 0.25, 0] }, hands: { [hand]: [hand === 'R' ? 0.45 : -0.45, win || even ? 1.9 : 0.85, 0.25] } }; }
    return pose;
  }

  camera(eye, look, G, wide, i = 0) {
    const d = dirOf(i), p = G?.p[i], x = p ? -d * p.bx * 0.45 : 0, two = !!G && !G.solo, tall = two ? wide * 0.5 : wide, s = p?.hand === 'L' ? -1 : 1; // well out to the sword side of one's own hero and above, so that both blades are in the clear
    eye.set(-d * s * (two ? 2.25 : 3) + x * 0.6, 2.5 + tall * 1.2, -d * (APART + 1.05 + tall * 3)); look.set(x * 0.45 - d * s * 0.2, 1.05 + (two ? wide * 0.5 : 0), d * 0.1);
  }

  // the point between the two blades, in the yard's own frame
  meet() { const root = this.kit.root.position; this.swords[0].mid.getWorldPosition(va); this.swords[1].mid.getWorldPosition(vb); return va.add(vb).multiplyScalar(0.5).sub(root); }
  say(text, kind = '') { this.kit.toast(text, '', kind); }
  drumBeat(k = 1) { this.beat = 0; this.kit.synth((tone, noise) => { tone('sine', 105, 0, 0.4, 0.4 * k, 52); noise('lowpass', 420, 0, 0.09, 0.3 * k); }); }
  knock(k = 1) { this.kit.synth((tone, noise) => { tone('triangle', 410, 0, 0.09, 0.34 * k, 210); tone('square', 880, 0, 0.025, 0.08 * k, 520); noise('bandpass', 2100, 0, 0.045, 0.3 * k); tone('triangle', 290, 0.035, 0.07, 0.14 * k, 170); }); }
  whoosh(k = 1) { this.kit.synth((tone, noise) => noise('bandpass', 420, 0, 0.17, 0.22 * k, 1900)); }

  // two blades stop against each other: sparks, a knock, a blink of stillness and a shove
  clash(by, to, kind, attacker) {
    const k = this.kit, at = this.meet(); at.z = lerp(at.z, 0, 0.5);
    for (const m of this.spark) m.position.copy(at); this.flash = [0, 0]; k.burst(at.x, at.y, at.z, { n: 30, color: '#ffe9a8', force: 3.4, up: 1, life: 0.35, size: 0.075 }); k.burst(at.x, at.y, at.z, { n: 10, color: '#d79a5c', force: 2, up: 1.6, life: 0.55, size: 0.06 });
    this.me[by].hold = { t: 0, name: 'cut', k: 0.4, dir: kind === 'thrust' ? 'down' : kind }; this.me[to].hold = { t: 0, name: 'parry', k: 0.5, dir: kind === 'thrust' ? 'down' : kind };
    this.me[by].kb = attacker ? 0.34 : 0.22; this.me[to].kb = 0.14; k.stop(0.065); k.shake(0.32); this.knock(1);
  }

  react(e, G) {
    super.react(e, G); const k = this.kit, solo = G.solo, mine = (w) => !solo || w === 0;
    if (e.k === 'start') this.whoosh(mine(e.who) ? 0.45 : 0.3);
    if (e.k === 'cut') { this.whoosh(0.4 + 0.7 * e.s); if (e.rip) k.synth((tone, _, hz) => tone('triangle', hz(86), 0, 0.2, 0.14, hz(93))); }
    if (e.k === 'go') { this.drumBeat(1); if (e.n === 0) { this.say(vi`Đấu!`, 'gold'); k.fx('gong', 0.7); } }
    if (e.k === 'parry') { this.clash(e.by, e.who, e.kind, true); this.say(mine(e.who) ? vi`Đỡ được!` : vi`Bị đỡ rồi!`, mine(e.who) ? 'gold' : 'bad'); k.synth((tone, _, hz) => [0, 7, 12].forEach((q, j) => tone('triangle', hz(79 + q), 0.05 + j * 0.05, 0.22, 0.1))); this.crowd.cheer(0.5); }
    if (e.k === 'clash') { this.clash(0, 1, e.kind, false); this.say(vi`Chạm kiếm!`); }
    if (e.k === 'hit') {
      const d = dirOf(e.who), x = this.me[e.who].x, z = -d * APART + d * 0.15, y = e.high ? 1.75 : 1.25, me = e.who === 0 && solo;
      k.stop(0.07); k.shake(e.rip ? 0.55 : 0.4); this.me[e.who].kb = 0.3 + 0.2 * e.power; this.drumBeat(1); this.crowd.cheer(e.rip ? 1.5 : 1); if (e.rip) k.fx('cheer', 1);
      for (const [c, n] of [['#ffffff', 16], [PLAY[e.by], 12], ['#ff9ec0', 10]]) k.puff(x, y, z, { n, color: c, force: 2.1, up: 1.3, grav: 2.4, life: 1.1, size: 0.09, grow: 0.15, alpha: 0.95, spread: 0.18 }); k.burst(x, y, z, { n: 12, color: GOLD, force: 2.6, life: 0.4, size: 0.09 });
      k.synth((tone, noise, hz) => { tone('sine', 170, 0, 0.16, 0.34, 65); noise('lowpass', 900, 0, 0.1, 0.28); [81, 77, 81, 76].forEach((q, j) => tone('triangle', hz(q), 0.28 + j * 0.09, 0.08, 0.09, hz(q - 3))); }); // a thump, and then the giggle
      this.say(me ? vi`Bị trúng!` : e.rip ? vi`Phản đòn trúng!` : vi`Trúng!`, me ? 'bad' : 'gold'); if (e.early && mine(e.who)) this.say(vi`Đỡ sớm quá!`, 'bad'); if (e.rip && mine(e.by)) k.photo(vi`Phản đòn`);
    }
    if (e.k === 'late' && mine(e.who)) this.say(vi`Đỡ muộn quá!`, 'bad');
    if (e.k === 'dodge') { this.whoosh(0.8); if (mine(e.who)) this.say(e.how === 'duck' ? vi`Cúi né đẹp!` : vi`Né đẹp!`, 'gold'); this.crowd.cheer(0.4); }
    if (e.k === 'glance') { this.knock(0.35); if (mine(e.by)) this.say(vi`Nhát yếu quá!`); }
    if (e.k === 'spent' && mine(e.by)) this.say(vi`Mỏi tay rồi!`, 'bad');
    if (e.k === 'over') { this.drumBeat(1); k.photo(vi`Đấu kiếm`); }
  }
}
