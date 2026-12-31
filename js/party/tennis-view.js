// Tennis, the scene: a red clay court cut into the rice terraces on a stone wall, a warm afternoon, an umpire in a high chair, neighbours on benches along both sides.
import { THREE, paint, mesh, group, box, pole, ball, cone, solid, tex, coat, limb, hoop, snowman, SHAPES, COLORS } from './kit.js';
import { Court } from './vot-view.js';
import { RULE } from './tennis.js';
const { sin, PI } = Math, both = [-1, 1];

export class View extends Court {
  // set before the court is built: fields of the class would come too late
  build() { Object.assign(this, { place: 1640, rule: RULE, apron: [7.4, 14.2], ballSize: 0.13, ballGlow: '#8aa800', markColor: '#6b2414', markFade: 0.09, dustColor: '#e08a55', camNear: 0.86, camHigh: 4.5, camBack: 7.4, camSide: 0.95, backSide: 1.2, tele: 0.72 }); super.build(); }
  floorTexture(W, L) {
    const k = 70; return tex(W * 2 * k, L * 2 * k, (x, w, h) => {
      const X = (m) => w / 2 + m * k, Y = (m) => h / 2 + m * k, R = RULE;
      x.fillStyle = '#9c4a2b'; x.fillRect(0, 0, w, h); x.fillStyle = '#c4602f'; x.fillRect(X(-R.wide - 1.3), Y(-R.half - 2), (R.wide + 1.3) * 2 * k, (R.half + 2) * 2 * k);
      // raked clay: grain, long brush strokes, and the worn patches behind the baselines
      for (let i = 0; i < 9000; i++) { x.fillStyle = i % 2 ? '#ffd2a824' : '#5a1f1024'; x.fillRect((i * 977) % w, (i * 613 + i * i) % h, 2 + (i % 4), 2 + (i % 3)); }
      for (let i = 0; i < w; i += 46) { x.fillStyle = i % 92 ? '#ffffff0a' : '#0000000d'; x.fillRect(i, 0, 40, h); }
      for (const s of both) for (const [px, rx, ry, a] of [[0, 2.6, 0.7, 0.2], [2, 1.1, 0.5, 0.14], [-2, 1.1, 0.5, 0.14]]) { x.fillStyle = `rgba(245,185,130,${a})`; x.beginPath(); x.ellipse(X(px), Y(s * (R.half + 0.35)), rx * k, ry * k, 0, 0, 7); x.fill(); }
      x.strokeStyle = '#fff6ea'; x.lineWidth = 6; x.lineCap = 'square'; const line = (a, b, c, d) => { x.beginPath(); x.moveTo(X(a), Y(b)); x.lineTo(X(c), Y(d)); x.stroke(); };
      x.strokeRect(X(-R.wide), Y(-R.half), R.wide * 2 * k, R.half * 2 * k); for (const s of both) { line(-R.wide, s * R.box, R.wide, s * R.box); line(0, s * (R.half - 0.25), 0, s * R.half); line(s * (R.wide + 1.1), -R.half, s * (R.wide + 1.1), R.half); }
      line(0, -R.box, 0, R.box); for (const s of both) line(s * R.wide, -R.half, s * (R.wide + 1.1), -R.half), line(s * R.wide, R.half, s * (R.wide + 1.1), R.half);
    });
  }
  wall(W, L) {
    const l = [paint(box(W * 2, 0.3, L * 2), '#7c3a22', { t: [0, -0.16, 0] }), paint(box(W * 2 - 0.6, 10, L * 2 - 0.6), '#77706b', { t: [0, -5.3, 0] })];
    // fitted stones on the faces one can see
    for (const s of both) for (let j = 0; j < 5; j++) { for (let z = -L + 0.8 + (j % 2) * 0.6; z < L - 0.6; z += 1.45) l.push(paint(box(0.3, 0.62, 1.34), j % 2 ? '#8d857c' : '#9d958a', { t: [s * (W - 0.24), -0.75 - j * 0.72, z] })); for (let x = -W + 0.8 + (j % 2) * 0.6; x < W - 0.6; x += 1.45) l.push(paint(box(1.34, 0.62, 0.3), j % 2 ? '#9d958a' : '#8d857c', { t: [x, -0.75 - j * 0.72, s * (L - 0.24)] })); }
    for (const s of both) l.push(paint(box(0.22, 0.14, L * 2), '#cdbfa6', { t: [s * (W - 0.1), 0.05, 0] }));
    return l;
  }
  seats(W) { const out = []; for (const s of both) for (let i = 0; i < 14; i++) { const row = i % 2; out.push({ x: s * (RULE.wide + 2.05 + row * 0.8), y: row * 0.34, z: -8.6 + i * 1.32 + sin(i * 5) * 0.2, face: -s * PI / 2, s: 0.5 }); } return out; }
  scenery(W, L) {
    const l = [];
    for (const s of both) {
      for (const [k, h] of [[0, 0.1], [1, 0.42]]) l.push(paint(box(0.7, h, 18.6), k ? '#8a5636' : '#a06a42', { t: [s * (RULE.wide + 2.05 + k * 0.8), h / 2, 0] }));
      // a bamboo rail and pennants down each side, nothing behind the baselines where the cameras are
      for (let z = -L + 0.5; z <= L - 0.4; z += 2.3) l.push(paint(pole(0.06, 1.2, 8), '#b9a447', { t: [s * (W - 0.25), 0.6, z] }));
      for (const y of [0.55, 1.05]) l.push(paint(pole(0.035, L * 2 - 1, 6), '#cbb455', { r: [PI / 2, 0, 0], t: [s * (W - 0.25), y, 0] }));
      for (let i = 0; i < 30; i++) l.push(paint(cone(0.14, 0.3, 3), [COLORS.pink, COLORS.sun, COLORS.teal, '#ffffff'][i % 4], { s: [0.12, 1, 1], r: [PI, 0, 0], t: [s * (W - 0.25), 0.88 - 0.1 * sin((i % 5) / 5 * PI), -L + 1 + i * 0.9] }));
      for (const z of [-9.5, -3.2, 3.2, 9.5]) l.push(paint(pole(0.07, 3), COLORS.dark, { t: [s * (W - 0.6), 1.5, z] }), paint(ball(0.24, 2), z % 2 > 0 ? COLORS.orange : '#ffb52e', { s: [1, 1.15, 1], t: [s * (W - 0.6), 3.05, z] }));
    }
    // the umpire's chair at the net
    const X = -(RULE.wide + 1.35); for (const [a, b] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) l.push(limb([X + a * 1.3, 0, b * 1.3], [X + a, 1.5, b], 0.035, '#f1e6cf', 6, 2)); l.push(paint(box(0.75, 0.08, 0.75), COLORS.indigo, { t: [X, 1.52, 0] }), paint(box(0.08, 0.5, 0.75), COLORS.indigo, { t: [X - 0.36, 1.8, 0] })); for (let y = 0.35; y < 1.4; y += 0.35) l.push(paint(box(0.05, 0.04, 0.6), '#f1e6cf', { t: [X + 0.38 + (1.5 - y) * 0.06, y, 0] }));
    for (const [bx, bz] of [[-(RULE.wide + 2.6), 11.4], [RULE.wide + 2.6, -11.4]]) { l.push(paint(pole(0.3, 0.4, 12), '#a85a32', { t: [bx, 0.2, bz] })); for (let i = 0; i < 16; i++) l.push(paint(ball(0.09, 1), '#d9ef3a', { t: [bx + sin(i * 2.4) * 0.2, 0.42 + (i % 3) * 0.05, bz + sin(i * 1.7) * 0.2] })); }
    mesh(l, solid(), this.g);
    const ref = new THREE.Mesh(snowman(), solid()); ref.scale.setScalar(0.6); ref.position.set(X, 1.56, 0); ref.rotation.y = PI / 2; ref.castShadow = true; this.g.add(ref); this.ref = ref;
    for (const [s, z, kind, k] of [[-1, -12, 'blossom', 0.8], [1, 12, 'blossom', 0.75], [-1, 7, 'bamboo', 0.9], [1, -7, 'bamboo', 0.9], [-1, 0.5, 'blossom', 0.7], [1, 2, 'blossom', 0.8]]) { const t = mesh(SHAPES[kind](), solid(), this.g); t.position.set(s * (W + 1.6), -1.2, z); t.scale.setScalar(k); }
  }
  live(G, dt, clock) { const b = this.bird?.position; if (b) this.ref.rotation.y = PI / 2 + Math.max(-0.8, Math.min(0.8, -b.z / 8)); } // the umpire's eyes follow the ball
  ballTexture() { return tex(128, 64, (x, w, h) => { x.fillStyle = '#d6f02c'; x.fillRect(0, 0, w, h); x.strokeStyle = '#fbfff0'; x.lineWidth = 6; x.beginPath(); for (let i = 0; i <= w; i += 4) x.lineTo(i, h / 2 + sin((i / w) * PI * 4) * h * 0.26); x.stroke(); }); }
  // grip at the origin, the strings' middle RULE.long below the hand, the face across z
  racket(color) {
    const g = new THREE.Group(), y = -RULE.long, t = tex(64, 64, (x) => { x.strokeStyle = '#f4f7ff'; x.lineWidth = 3; for (let i = 4; i < 64; i += 10) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 64); x.moveTo(0, i); x.lineTo(64, i); x.stroke(); } });
    mesh([paint(pole(0.027, 0.24), '#241f2e', { t: [0, -0.06, 0] }), paint(pole(0.031, 0.04), COLORS.sun, { t: [0, 0.07, 0] }), limb([0, -0.17, 0], [-0.09, y + 0.19, 0], 0.017, color, 8, 3), limb([0, -0.17, 0], [0.09, y + 0.19, 0], 0.017, color, 8, 3), coat(hoop(0.165, 0.022, 36), color, { s: [1, 1.28, 1], t: [0, y, 0] })], solid(), g);
    const strings = new THREE.Mesh(new THREE.CircleGeometry(0.16, 28), new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false })); strings.scale.y = 1.28; strings.position.y = y; g.add(strings); return g;
  }
  // a felt ball off strings: a full "thwock", sharper with more power; a slice whispers, a smash cracks
  crack(power, spin, smash) { this.kit.synth((tone, noise) => { noise('bandpass', 1100 + power * 1400, 0, 0.05 + power * 0.03, 0.35 + power * 0.4, 500); tone('sine', 210 + power * 80, 0, 0.11, 0.3 + power * 0.35, 90); tone('triangle', 620, 0, 0.035, 0.12 + power * 0.2, 300); if (spin < -0.25) noise('highpass', 3200, 0.01, 0.16, 0.12, 1800); if (smash) { noise('highpass', 2400, 0, 0.09, 0.35, 900); tone('sine', 120, 0, 0.22, 0.45, 40); } }); }
  thud(hard) { const k = Math.min(1, hard / 22); this.kit.synth((tone, noise) => { noise('lowpass', 700, 0, 0.07, 0.12 + k * 0.2, 250); tone('sine', 140, 0, 0.07, 0.1 + k * 0.18, 70); }); }
}
