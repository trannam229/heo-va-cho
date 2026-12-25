// The bow in the archer's hands: limbs that really bend, a string that follows the pull, two gloved hands. Lives in front of the camera.
import * as THREE from 'three';
import { merge } from './world.js';
import { arrowGeo, tint } from './valley.js';

const { lerp, damp } = THREE.MathUtils, G = THREE, HALF = 0.6, N = 48, RING = 8, REACH = 0.25; // metres; REACH: how far the string comes back
const ring = (R, r, arc) => new G.TorusGeometry(R, r, 10, 24, arc);
const tube = (a, b, r1, r2, color) => { const A = new G.Vector3(...a), B = new G.Vector3(...b), g = new G.CylinderGeometry(r2, r1, A.distanceTo(B), 22, 1, true); g.applyQuaternion(new G.Quaternion().setFromUnitVectors(new G.Vector3(0, 1, 0), B.clone().sub(A).normalize())); return tint(g, color, { t: A.add(B).multiplyScalar(0.5).toArray() }); };
function fist(glove, R, elbow) { // fingers wrapped around something upright, palm behind it, sleeve running back to the elbow
  const g = [], W = [0.014, -0.02, 0.07], at = (k) => W.map((w, i) => w + (elbow[i] - w) * k);
  for (let i = 0; i < 4; i++) g.push(tint(ring(R + 0.012, 0.0135 - (i === 3) * 0.002, 4.3), glove, { r: [Math.PI / 2, 0.6, 0], t: [0, 0.036 - i * 0.0235, 0] }));
  g.push(tint(ring(R + 0.013, 0.0145, 3.4), glove, { r: [Math.PI / 2 + 0.25, 2.6, 0], t: [0, 0.056, 0.004] }), tint(new G.SphereGeometry(0.05, 26, 20), glove, { s: [0.74, 1.12, 0.85], t: [0.012, 0, 0.035] }), tube(at(-0.05), at(0.16), 0.031, 0.034, glove));
  for (const [a, b, r1, r2, c] of [[0.1, 0.13, 0.043, 0.044, '#ffc93a'], [0.13, 0.18, 0.043, 0.046, '#d8352f'], [0.18, 0.21, 0.046, 0.047, '#ffc93a'], [0.21, 1, 0.045, 0.085, '#27407f']]) g.push(tube(at(a), at(b), r1, r2, c));
  return merge(g);
}

export class Bow {
  constructor(cam) {
    const g = (this.g = new G.Group()); cam.add(g); this.draw = 0; this.buzz = 0; this.kick = 0; this.sway = new G.Vector2(); this.nock = new G.Vector3();
    const n = N * 2 + 1, v = new Float32Array(n * RING * 3), c = [], ix = [], t = new G.Color(), lac = new G.Color('#7a1f1a'), horn = new G.Color('#f0dcae'), gold = new G.Color('#ffc447'), dark = new G.Color('#2a1512');
    for (let i = 0; i < n; i++) { const s = Math.abs(i / N - 1); t.copy(s < 0.13 ? dark : s > 0.93 ? horn : [0.15, 0.17, 0.5, 0.52, 0.54, 0.9].some((b) => Math.abs(s - b) < 0.013) ? gold : lac); for (let j = 0; j < RING; j++) c.push(t.r, t.g, t.b); }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < RING; j++) { const a = i * RING + j, b = i * RING + ((j + 1) % RING); ix.push(a, b, a + RING, b, b + RING, a + RING); }
    const geo = (this.limbs = new G.BufferGeometry()); geo.setAttribute('position', new G.BufferAttribute(v, 3)); geo.setAttribute('normal', new G.BufferAttribute(new Float32Array(v.length), 3)); geo.setAttribute('color', new G.Float32BufferAttribute(c, 3)); geo.setIndex(ix);
    const m = new G.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.08 }), cloth = new G.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: G.DoubleSide }), cord = new G.MeshStandardMaterial({ color: '#f7ead0', roughness: 0.6 }), rod = new G.CylinderGeometry(0.0014, 0.0014, 1, 6).rotateX(Math.PI / 2);
    this.cords = [0, 1].map(() => new G.Mesh(rod, cord)); this.arrow = new G.Mesh(arrowGeo(), cloth); this.front = new G.Mesh(fist('#6b3f26', 0.018, [-0.05, -0.3, 0.44]), cloth); this.back = new G.Mesh(fist('#6b3f26', 0.006, [-0.16, -0.24, 0.2]), cloth);
    g.add(new G.Mesh(geo, m), ...this.cords, this.arrow, this.front, this.back); cam.traverse((o) => { if (o !== cam) { o.layers.set(1); o.frustumCulled = false; } }); // layer 1: the water does not mirror the archer's own hands
    this.shape(0);
  }

  shape(d) { // bend the limbs: walk outwards from the grip, turning a little at every step
    const p = this.limbs.attributes.position, q = this.limbs.attributes.normal, h = HALF / N; this.tips = [];
    for (const s of [-1, 1]) { let y = 0, z = 0; for (let k = 0; k <= N; k++) { const u = k / N, a = (0.2 + 0.42 * d) * Math.pow(u, 0.8) * 1.15 - 0.95 * Math.max(0, u - 0.72) / 0.28 * 0.7; if (k) { y += Math.cos(a) * h; z += Math.sin(a) * h; } const w = lerp(0.017, 0.008, u) * (u < 0.13 ? 0.9 : 1), th = u < 0.13 ? 0.017 : lerp(0.0095, 0.006, u), i = N + s * k;
      for (let j = 0; j < RING; j++) { const f = (j / RING) * Math.PI * 2, cx = Math.cos(f), cn = Math.sin(f), o = i * RING + j, ny = -Math.sin(a), nz = Math.cos(a); p.setXYZ(o, cx * w, s * (y + ny * th * cn), z + nz * th * cn); const l = Math.hypot(cx / w, cn / th); q.setXYZ(o, cx / w / l, (s * ny * cn) / th / l, (nz * cn) / th / l); } }
      this.tips.push(new G.Vector3(0, s * y, z)); }
    p.needsUpdate = q.needsUpdate = true;
  }

  // held: a hand is on the string. loaded: an arrow is on it. yaw/pitch speeds make the bow lag behind the view a little.
  update(dt, { draw, held, loaded, left, vx = 0, vy = 0, time }) {
    this.draw = damp(this.draw, draw, draw < this.draw - 0.3 ? 60 : 22, dt); this.buzz *= Math.exp(-9 * dt); this.kick *= Math.exp(-7 * dt); const d = this.draw, s = left ? -1 : 1; this.shape(d);
    this.sway.x = damp(this.sway.x, vx, 8, dt); this.sway.y = damp(this.sway.y, vy, 8, dt);
    this.g.position.set(s * lerp(0.13, 0.115, d) - this.sway.x * 0.03, lerp(-0.2, -0.18, d) - this.sway.y * 0.03 + 0.003 * Math.sin(time * 1.7), -0.74 - this.kick * 0.05); this.g.rotation.set(this.sway.y * 0.05, -s * lerp(0.1, 0.09, d) + this.sway.x * 0.05, s * lerp(0.42, 0.36, d) - this.sway.x * 0.08);
    const rest = this.tips[0].z, n = this.nock.set(s * 0.004, 0.03, rest + REACH * d + 0.03 * this.buzz * Math.sin(time * 190)); this.cords.forEach((c, i) => { const a = this.tips[i]; c.position.copy(a).add(n).multiplyScalar(0.5); c.scale.z = a.distanceTo(n); c.quaternion.setFromUnitVectors(Z, P.copy(n).sub(a).normalize()); });
    this.arrow.visible = loaded; this.arrow.position.set(-s * 0.02, 0.045, n.z - 0.79); this.front.scale.x = -s; this.front.position.set(0, -0.01, 0.004); this.back.scale.x = s;
    const away = held ? 0 : 1; this.off = damp(this.off ?? 1, away, 14, dt); this.back.position.set(n.x - s * 0.1 * this.off, n.y - 0.004 - 0.16 * this.off - 0.07 * d, n.z + 0.012 + 0.16 * this.off); this.back.rotation.set(0, -s * 0.25, s * 0.2);
  }
  loose() { this.buzz = 1; this.kick = 1; this.draw *= 0.2; }
  tip(out) { return this.arrow.getWorldPosition(out); }
}
const P = new G.Vector3(), Z = new G.Vector3(0, 0, 1);
