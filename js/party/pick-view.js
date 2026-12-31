// Pickleball, the scene: a court painted bright in the yard of a village, houses round it, washing on a line, hens that mind their own business, neighbours on stools.
import { THREE, paint, mesh, group, box, pole, ball, cone, ring, solid, tex, coat, egg, limb, SHAPES, COLORS } from './kit.js';
import { Court } from './vot-view.js';
import { RULE } from './pick.js';
const { sin, cos, abs, max, PI } = Math, both = [-1, 1];

export class View extends Court {
  // set before the court is built: fields of the class would come too late
  build() { Object.assign(this, { place: 1340, rule: RULE, apron: [6.6, 10.2], ballSize: 0.128, ballGlow: '#b86a00', markColor: '#123c4a', markFade: 0.5, dustColor: '#f4e3bd', camNear: 0.55, camHigh: 3.2, camBack: 3.9, camSide: 1.25, backSide: 1.9 }); super.build(); }
  floorTexture(W, L) {
    const k = 90; return tex(W * 2 * k, L * 2 * k, (x, w, h) => {
      const X = (m) => w / 2 + m * k, Y = (m) => h / 2 + m * k, R = RULE, rect = (c, a, b, cw, ch) => { x.fillStyle = c; x.fillRect(X(a), Y(b), cw * k, ch * k); };
      // the yard: old brick, then the paint somebody was generous with
      x.fillStyle = '#c2694a'; x.fillRect(0, 0, w, h); for (let j = 0; j * 28 < h; j++) for (let i = -1; i * 58 < w; i++) { x.fillStyle = ['#cf7654', '#b86244', '#c86e4c'][(i + j * 3 + 7) % 3]; x.fillRect(i * 58 + (j % 2) * 29 + 2, j * 28 + 2, 54, 24); }
      rect('#ffc53d', -R.wide - 1.2, -R.half - 1.4, (R.wide + 1.2) * 2, (R.half + 1.4) * 2); rect('#1f9fb4', -R.wide, -R.half, R.wide * 2, R.half * 2); rect('#ff6f61', -R.wide, -R.kitchen, R.wide * 2, R.kitchen * 2);
      for (let i = 0; i < 5000; i++) { x.fillStyle = i % 2 ? '#ffffff14' : '#00000014'; x.fillRect((i * 733) % w, (i * 419 + i * i) % h, 3, 3); }
      x.strokeStyle = '#ffffff'; x.lineWidth = 7; const line = (a, b, c, d) => { x.beginPath(); x.moveTo(X(a), Y(b)); x.lineTo(X(c), Y(d)); x.stroke(); };
      x.strokeRect(X(-R.wide), Y(-R.half), R.wide * 2 * k, R.half * 2 * k); for (const s of both) { line(-R.wide, s * R.kitchen, R.wide, s * R.kitchen); line(0, s * R.kitchen, 0, s * R.half); }
      // flowers painted in the four corners
      for (const s of both) for (const t of both) { const cx = X(s * (R.wide + 0.62)), cy = Y(t * (R.half + 0.72)); for (let i = 0; i < 6; i++) { x.fillStyle = '#ff5a8a'; x.beginPath(); x.ellipse(cx + cos(i * 1.047) * 24, cy + sin(i * 1.047) * 24, 22, 13, i * 1.047, 0, 7); x.fill(); } x.fillStyle = '#ffffff'; x.beginPath(); x.arc(cx, cy, 14, 0, 7); x.fill(); }
    });
  }
  wall(W, L) {
    const l = [paint(box(W * 2, 0.3, L * 2), '#8a4a34', { t: [0, -0.16, 0] }), paint(box(W * 2 - 0.5, 10, L * 2 - 0.5), '#8c6248', { t: [0, -5.3, 0] })];
    for (const s of both) for (let j = 0; j < 6; j++) { for (let z = -L + 0.5 + (j % 2) * 0.4; z < L - 0.3; z += 0.9) l.push(paint(box(0.2, 0.34, 0.82), j % 2 ? '#b86244' : '#c86e4c', { t: [s * (W - 0.17), -0.5 - j * 0.4, z] })); for (let x = -W + 0.5 + (j % 2) * 0.4; x < W - 0.3; x += 0.9) l.push(paint(box(0.82, 0.34, 0.2), j % 2 ? '#c86e4c' : '#b86244', { t: [x, -0.5 - j * 0.4, s * (L - 0.17)] })); }
    return l;
  }
  seats() { const out = []; for (const s of both) for (let i = 0; i < 8; i++) out.push({ x: s * (RULE.wide + 1.9 + (i % 2) * 0.55), y: 0.22, z: -5.4 + i * 1.52 + (i % 3) * 0.14, face: -s * PI / 2, s: 0.55 }); return out; }
  scenery(W, L) {
    const l = [];
    for (const s of both) for (let i = 0; i < 8; i++) l.push(paint(pole(0.2, 0.24, 10), [COLORS.pink, COLORS.teal, COLORS.sun][i % 3], { t: [s * (RULE.wide + 1.9 + (i % 2) * 0.55), 0.12, -5.4 + i * 1.52 + (i % 3) * 0.14] }));
    // a bamboo fence down both sides, flower pots, a washing line
    for (const s of both) { for (let z = -L + 0.3; z <= L - 0.2; z += 0.34) l.push(paint(pole(0.045, 0.85 + (Math.round(z * 3) % 2) * 0.08, 6), '#c8ac4e', { t: [s * (W - 0.2), 0.42, z] })); for (const y of [0.28, 0.66]) l.push(paint(box(0.06, 0.05, L * 2 - 0.4), '#8a6a32', { t: [s * (W - 0.14), y, 0] })); for (const z of [-7.9, -3, 3, 7.9]) { l.push(paint(pole(0.22, 0.34, 10), '#b0522f', { t: [s * (W - 0.75), 0.17, z] })); for (let i = 0; i < 7; i++) l.push(paint(ball(0.1, 1), i % 3 ? '#2f8f4a' : '#ff5a8a', { t: [s * (W - 0.75) + sin(i * 2.6) * 0.15, 0.4 + (i % 3) * 0.07, z + cos(i * 2.6) * 0.15] })); } }
    for (const z of [-4.2, 4.2]) l.push(paint(pole(0.05, 2.1, 8), COLORS.dark, { t: [-(W - 0.6), 1.05, z] })); l.push(paint(box(0.015, 0.015, 8.4), '#e8e0c8', { t: [-(W - 0.6), 2.02, 0] }));
    mesh(l, solid(), this.g);
    this.wash = [COLORS.pink, '#ffffff', COLORS.teal, COLORS.sun, '#6c5ce7', '#ffffff', COLORS.orange].map((c, i) => { const m = mesh([paint(box(0.025, 0.55 + (i % 3) * 0.14, 0.62), c, { t: [0, -0.3 - (i % 3) * 0.07, 0] })], solid(), this.g); m.position.set(-(W - 0.6), 2.0, -3.4 + i * 1.12); return m; });
    // houses round the yard, to the sides only
    for (const [s, z, k] of [[-1, -7, 0.72], [-1, 1.5, 0.62], [-1, 9.5, 0.7], [1, -9.5, 0.66], [1, -1, 0.74], [1, 8, 0.64]]) { const m = mesh(SHAPES.house(), solid(), this.g); m.position.set(s * (W + 3.4), -0.9, z); m.rotation.y = -s * PI / 2; m.scale.setScalar(k); }
    for (const [s, z, kind, k] of [[1, 3.6, 'blossom', 0.85], [-1, -3.2, 'blossom', 0.8], [1, -5.4, 'bamboo', 0.85], [-1, 5.6, 'bamboo', 0.85], [1, 11.5, 'blossom', 0.7], [-1, -11.5, 'blossom', 0.7]]) { const t = mesh(SHAPES[kind](), solid(), this.g); t.position.set(s * (W + 1.3), -1, z); t.scale.setScalar(k); }
    this.hens = [[-1, -6.6], [1, 6.2], [1, -2.4], [-1, 2.9]].map(([s, z], i) => { const h = group(this.g, s * (RULE.wide + 2.9), 0, z), head = group(h, 0, 0.3, 0.13), c = i % 2 ? '#f7f1e4' : '#b8672f'; mesh([egg(0, 0.22, 0, 0.13, 0.13, 0.19, c), egg(0, 0.3, -0.19, 0.05, 0.11, 0.06, i % 2 ? '#e8dfc8' : '#7a3f1c'), limb([-0.05, 0, 0], [-0.05, 0.13, 0], 0.012, '#e8a13a', 6, 2), limb([0.05, 0, 0], [0.05, 0.13, 0], 0.012, '#e8a13a', 6, 2)], solid(), h); mesh([egg(0, 0.08, 0.03, 0.07, 0.08, 0.07, c), egg(0, 0.16, 0.03, 0.025, 0.04, 0.045, '#e6335a'), paint(cone(0.028, 0.08, 6), '#e8a13a', { r: [PI / 2, 0, 0], t: [0, 0.08, 0.12] })], solid(), head); h.rotation.y = -s * 1.4 + i; return { h, head, z, t: i * 1.9 }; });
  }
  live(G, dt, clock) {
    this.wash.forEach((m, i) => (m.rotation.z = sin(clock * 1.3 + i * 0.8) * 0.12));
    for (const q of this.hens) { q.t += dt; const peck = max(0, sin(q.t * 7)) * (sin(q.t * 0.9) > 0.3 ? 1 : 0); q.head.rotation.x = peck * 1.3; q.head.position.y = 0.3 - peck * 0.13; q.h.position.z = q.z + sin(q.t * 0.23) * 0.5; }
  }
  ballTexture() { return tex(128, 64, (x, w, h) => { x.fillStyle = '#ffb51f'; x.fillRect(0, 0, w, h); x.fillStyle = '#7a3d00'; for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { x.beginPath(); x.ellipse(i * 22 + (j % 2) * 11 + 8, 12 + j * 20, 5.5 / (j === 1 ? 1 : 0.8), 5.5, 0, 0, 7); x.fill(); } }); }
  // a solid paddle: short grip, broad rounded face with its middle RULE.long below the hand, drawn a little larger than life
  racket(color) {
    const g = new THREE.Group(), y = -RULE.long, w = 0.12, h = 0.15, round = (z, c, grow) => [paint(box(w * 2 * grow, (h - 0.06) * 2, z), c, { t: [0, y, 0] }), paint(box((w - 0.06) * 2, h * 2 * grow, z), c, { t: [0, y, 0] }), ...both.flatMap((a) => both.map((b) => paint(new THREE.CylinderGeometry(0.06 * grow, 0.06 * grow, z, 16), c, { r: [PI / 2, 0, 0], t: [a * (w - 0.06), y + b * (h - 0.06), 0] })))];
    mesh([paint(pole(0.027, 0.17), '#241f2e', { t: [0, -0.035, 0] }), paint(pole(0.032, 0.03), COLORS.sun, { t: [0, 0.06, 0] }), ...round(0.024, '#241f2e', 1.08), ...round(0.032, color, 0.96), paint(new THREE.CylinderGeometry(0.052, 0.052, 0.036, 20), '#ffffff', { r: [PI / 2, 0, 0], t: [0, y, 0] })], solid(), g); return g;
  }
  // the pop of a hard ball off a solid face: high and short; a dink is only a tick of it
  crack(power, spin, smash) { this.kit.synth((tone, noise) => { tone('triangle', 1050 + power * 350, 0, 0.045 + power * 0.02, 0.22 + power * 0.45, 520); tone('square', 2100 + power * 500, 0, 0.018, 0.04 + power * 0.12, 1200); noise('bandpass', 2600, 0, 0.025, 0.15 + power * 0.35, 1500); if (smash) { tone('sine', 170, 0, 0.14, 0.4, 70); noise('highpass', 3000, 0, 0.07, 0.3, 1200); } }); }
  thud(hard) { const k = Math.min(1, hard / 14); this.kit.synth((tone, noise) => { tone('triangle', 560, 0, 0.035, 0.07 + k * 0.12, 260); noise('bandpass', 1300, 0, 0.03, 0.06 + k * 0.1, 700); }); }
}
