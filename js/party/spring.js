// A spring festival field in the mountains, for bắt luân lưu and ném còn: the trodden grass, rice terraces full of sky, peach blossom,
// stilt houses, flags, and snow folk in Thái and Tày dress who watch and jump.
import { THREE, paint, mesh, group, box, pole, cone, ball, ring, solid, glow, tex, wool, SHAPES, COLORS } from './kit.js';
import { rng } from '../world.js';
const { sin, cos, abs, max, min, PI } = Math, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), up = [PI / 2, 0, 0];
const lathe = (pts, n = 40) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), n);

// The field: a round table of grass w by l metres with earth worn bare where people stand (bare: [[x, z, rx, rz]]), and a stone wall under its edge. draw(ctx, k): more paint, in metres (k pixels each, middle at 0, 0)
export function field(parent, { w = 34, l = 34, z = -3, bare = [], draw, seed = 4 } = {}) {
  const k = 48, R = rng(seed), map = tex(w * k, l * k, (x, W, H) => {
    x.fillStyle = '#6f9c40'; x.fillRect(0, 0, W, H); for (let i = 0; i < 5200; i++) { x.fillStyle = ['#86b24b66', '#57833466', '#a9c65a55', '#4d772c55', '#d9d37a44'][i % 5]; const u = R() * W, v = R() * H; x.beginPath(); x.ellipse(u, v, 3 + R() * 16, 2 + R() * 6, R() * 3, 0, 7); x.fill(); }
    x.translate(W / 2, H / 2 - z * k);
    for (const [bx, bz, rx, rz] of bare) for (let i = 0; i < 5; i++) { const q = 1 - i * 0.13; x.fillStyle = `rgba(${168 - i * 4},${128 - i * 3},${82},${0.3 + i * 0.1})`; x.beginPath(); x.ellipse(bx * k, bz * k, rx * k * q, rz * k * q, 0, 0, 7); x.fill(); }
    for (let i = 0; i < 700; i++) { const u = (R() - 0.5) * w * k, v = (R() - 0.5) * l * k + z * k; x.fillStyle = ['#fff6fa', '#ffd23d', '#ff9ac6', '#f3f7ff'][i % 4]; x.beginPath(); x.arc(u, v, 2 + (i % 3), 0, 7); x.fill(); } // spring flowers in the grass
    draw?.(x, k);
  });
  const top = new THREE.Mesh(new THREE.PlaneGeometry(w, l).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map, roughness: 0.95 })); top.position.z = z; top.receiveShadow = true; parent.add(top);
  const stones = [paint(box(w, 6, l), '#7a5a3e', { t: [0, -3.02, z] })], n = Math.round(w * 2.2); for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { const u = (i + (r % 2) * 0.5) / n - 0.5; stones.push(paint(ball(0.3, 1), ['#857f88', '#9b95a0', '#716c78'][(i * 5 + r) % 3], { s: [0.95, 0.62, 0.6], t: [u * w, -0.3 - r * 0.36, z + l / 2] })); }
  mesh(stones, solid(), parent); return top;
}

// Rice terraces that step up behind the field, flooded for the spring planting, with young rice, houses, bamboo, peach and plum blossom
export function hills(parent, { z = -30, seed = 9 } = {}) {
  const R = rng(seed), earth = [], water = [], rice = [], things = [], lit = [];
  for (const [cx, cz, rad, n, y0, sx] of [[-19, z + 1, 12, 9, -2.5, -1], [20, z - 2, 13, 10, -2.6, 1], [1, z - 17, 17, 7, -4.5, 0], [-36, z + 14, 11, 7, -3, -1], [37, z + 13, 11, 8, -3, 1]]) for (let k = 0; k < n; k++) {
    const r = rad * (1 - k / (n + 1.8)), y = y0 + k * 0.62, x = cx + sx * k * 0.35, zz = cz - k * 0.4, wob = (geo) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), q = 1 + 0.08 * sin(a * 3 + k * 0.6 + cx) + 0.05 * sin(a * 6 + k); p.setX(i, p.getX(i) * q); p.setZ(i, p.getZ(i) * q); } return geo.translate(x, y, zz); };
    earth.push(paint(wob(lathe([[r + 0.16, 0], [r + 0.04, 0.64]])), k % 2 ? '#86603f' : '#96704a'), paint(wob(lathe([[r + 0.07, 0.6], [r + 0.06, 0.72], [r - 0.16, 0.71], [r - 0.2, 0.62]])), k % 3 ? '#8cb648' : '#a7c755'));
    water.push(paint(wob(new THREE.CircleGeometry(r - 0.17, 40).rotateX(-PI / 2).translate(0, 0.65, 0)), ['#bfe3ef', '#a6d8d2', '#d2e9f6'][k % 3]));
    for (let i = 0; i < 34; i++) { const a = i * 0.19 + k, q = r * (0.93 - (i % 3) * 0.06); rice.push(paint(cone(0.06, 0.3, 3), i % 3 ? '#7fbf3f' : '#a8d65a', { t: [x + cos(a) * q, y + 0.78, zz + sin(a) * q] })); }
  }
  for (const [x, y, zz, k, r] of [[-17, 4.1, z - 2, 0.85, 0.5], [18.5, 4.6, z - 5, 0.9, -0.6], [-6, 0.4, z - 9, 0.95, 0.2], [8, 0.2, z - 11, 1, -0.3]]) { const at = (g) => g.scale(k, k, k).rotateY(r).translate(x, y, zz); things.push(at(SHAPES.house())); lit.push(at(SHAPES.houseGlow())); }
  const bloom = (x, y, zz, k) => things.push(SHAPES.blossom().scale(k, k, k).rotateY(R() * 6).translate(x, y, zz));
  for (const [x, y, zz, k] of [[-11, -0.1, -9, 1.15], [11.5, -0.1, -10, 1.25], [-13.5, 0, -3, 0.95], [14, 0, -2, 1], [-7, -0.1, -18, 1.1], [7.5, -0.1, -19, 1], [-21, 1.5, z + 6, 1.3], [22, 2, z + 4, 1.3]]) bloom(x, y, zz, k);
  for (const [x, y, zz, k] of [[-15, 0, -13, 0.85], [16, 0, -14, 0.9], [-24, 0.5, z + 2, 1], [25, 0.5, z + 1, 1.05], [-3, -0.4, z + 3, 0.7]]) things.push(SHAPES.bamboo().scale(k, k, k).translate(x, y, zz));
  for (let i = 0; i < 46; i++) { const s = i % 2 ? 1 : -1; things.push(SHAPES.pine().scale(0.8 + R(), 0.8 + R(), 0.8 + R()).translate(s * (16 + R() * 40), -1.5 - R(), -6 - R() * 50)); }
  mesh([...earth, ...rice, ...things], solid(), parent); mesh(water, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.25, emissive: '#8fc4e0', emissiveIntensity: 0.14 }), parent).castShadow = false; mesh(lit, glow(1.6), parent).castShadow = false;
}

// A string of little flags from a to b that sags
export function bunting(parent, a, b, { sag = 0.6, cols = [COLORS.pink, COLORS.sun, COLORS.teal, '#ffffff', '#3f6fd0'] } = {}) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), n = Math.max(3, Math.round(A.distanceTo(B) * 2.6)), parts = [], at = (u) => A.clone().lerp(B, u).setY(A.y + (B.y - A.y) * u - sag * sin(PI * u)), yaw = -Math.atan2(B.z - A.z, B.x - A.x);
  parts.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => at(i / 8))), 24, 0.012, 4), '#4a3426'));
  for (let i = 0; i < n; i++) { const p = at((i + 0.5) / n); parts.push(paint(cone(0.15, 0.34, 3), cols[i % cols.length], { s: [1, 1, 0.1], r: [PI, yaw, 0], t: [p.x, p.y - 0.18, p.z] })); }
  const m = mesh(parts, solid(), parent); m.castShadow = false; return m;
}

/* ---------- the villagers ---------- */
const SILVER = '#e8eef8', INDIGO = '#22336e', BLACK = '#1d1a26';
const egg = (r, s, t, c, d = 2) => paint(ball(r, d), c, { s, t });
// Painted pieces of one snow person in festival clothes, standing at the origin, about 1.6 m, facing +z. who: 'thai' a Thái woman (áo cóm with silver clasps, long black skirt, khăn piêu), 'tay' a Tày woman (long indigo dress, silver neck ring), 'man' a man in indigo with a brocade sash
export function villager(who, c = 0) {
  const top = who === 'thai' ? ['#f7f4ff', '#ff7fa8', '#7fd8c8', '#ffd86a'][c % 4] : who === 'tay' ? [INDIGO, '#2b2a5e', '#1f4a78'][c % 3] : ['#232a55', BLACK, '#2d3f6e'][c % 3], skirt = who === 'thai' ? BLACK : who === 'tay' ? top : '#191724', p = [];
  p.push(paint(lathe([[0.36, 0], [0.34, 0.1], [0.27, 0.5], [0.2, 0.74], [0, 0.76]], 20), skirt), egg(0.22, [1, 1.18, 0.92], [0, 0.86, 0], top), egg(0.2, [1, 1.02, 1], [0, 1.24, 0], '#ffffff', 3));
  for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2; p.push(paint(box(0.05, 0.075, 0.02), [COLORS.pink, COLORS.sun, COLORS.teal][i % 3], { r: [0, a, 0], t: [sin(a) * 0.335, 0.09, cos(a) * 0.335] })); } // brocade hem
  p.push(paint(ring(0.205, 0.035, 18), [COLORS.pink, '#3fbf7f', COLORS.sun][c % 3], { r: up, t: [0, 0.72, 0] })); // sash
  if (who === 'thai') for (let i = 0; i < 4; i++) for (const s of [-1, 1]) p.push(egg(0.022, [1.2, 0.8, 0.6], [s * 0.028, 0.74 + i * 0.075, 0.2 - abs(i - 2) * 0.008], SILVER, 1)); // the butterfly clasps down the front
  if (who === 'tay') p.push(paint(ring(0.14, 0.016, 20), SILVER, { r: [PI / 2 - 0.5, 0, 0], t: [0, 1.02, 0.05] }), paint(ring(0.17, 0.012, 20), SILVER, { r: [PI / 2 - 0.55, 0, 0], t: [0, 0.99, 0.07] }));
  for (const s of [-1, 1]) p.push(egg(0.028, 1, [s * 0.07, 1.28, 0.182], '#17131a', 1), egg(0.04, [1, 0.6, 0.4], [s * 0.115, 1.2, 0.165], '#ffb3c0', 1), paint(pole(0.035, 0.42, 7), top, { r: [0, 0, s * 0.62], t: [s * 0.31, 0.85, 0] }), egg(0.055, 1, [s * 0.44, 0.68, 0], '#ffffff', 1));
  p.push(paint(cone(0.035, 0.17, 7), '#ff7a2e', { r: up, t: [0, 1.22, 0.27] }));
  if (who === 'man') p.push(egg(0.21, [1, 0.5, 1], [0, 1.39, -0.01], BLACK), paint(ring(0.19, 0.045, 18), BLACK, { r: up, t: [0, 1.36, 0] }));
  else { // a black headcloth; the piêu's ends are embroidered red, gold and green
    p.push(egg(0.215, [1, 0.62, 1], [0, 1.37, -0.02], BLACK), paint(ring(0.195, 0.04, 18), BLACK, { r: [PI / 2 - 0.25, 0, 0], t: [0, 1.36, 0.01] }));
    if (who === 'thai') for (const s of [-1, 1]) { p.push(paint(box(0.09, 0.26, 0.03), BLACK, { r: [0, 0, s * 0.35], t: [s * 0.22, 1.24, -0.04] })); [COLORS.pink, COLORS.sun, '#3fbf7f', '#ffffff'].forEach((col, i) => p.push(paint(box(0.1, 0.028, 0.036), col, { r: [0, 0, s * 0.35], t: [s * (0.245 + i * 0.01), 1.17 - i * 0.032, -0.04] }))); }
  }
  return p;
}

// Villagers who sway, and jump when something is worth it. spots: [{ x, y, z, face, s }]
export class Folk {
  constructor(parent, spots) {
    this.spots = spots; this.joy = 0; this.t = 0;
    this.sets = ['thai', 'tay', 'man'].flatMap((who, w) => [0, 1].map((c) => { const at = spots.filter((_, n) => n % 6 === w * 2 + c); if (!at.length) return null; const m = new THREE.InstancedMesh(mesh(villager(who, c + w)).geometry, solid(), at.length); m.castShadow = true; m.frustumCulled = false; parent.add(m); return { m, at }; })).filter(Boolean);
    this.update(0);
  }
  cheer(k = 1) { this.joy = max(this.joy, k); }
  update(dt) {
    this.t += dt; this.joy = max(0, this.joy - dt * 0.6); const j = min(1, this.joy * 1.5), t = this.t;
    for (const { m, at } of this.sets) { at.forEach((o, n) => { const k = n * 1.7 + o.x, hop = abs(sin(t * 6 + k)) * 0.36 * j + abs(sin(t * 1.7 + k)) * 0.025; M.compose(P.set(o.x, (o.y ?? 0) + hop, o.z), Q.setFromEuler(E.set(0, o.face ?? Math.atan2(-o.x, 4 - o.z), sin(t * (2 + 3 * j) + k) * (0.03 + 0.12 * j))), S.setScalar(o.s ?? 1)); m.setMatrixAt(n, M); }); m.instanceMatrix.needsUpdate = true; }
  }
}

/* ---------- sounds of the festival ---------- */
// the big drum, a khèn-like chord, a gong for a great moment
export const drum = (synth, v = 1) => synth((tone, noise) => { tone('sine', 122, 0, 0.38, 0.6 * v, 46); tone('triangle', 300, 0, 0.1, 0.22 * v, 120); noise('bandpass', 900, 0, 0.06, 0.4 * v, 420); });
export const khen = (synth, up = 0, v = 1) => synth((tone, _, hz) => [62, 69, 74].forEach((n, i) => { tone('square', hz(n + up), i * 0.05, 0.36, 0.026 * v); tone('sawtooth', hz(n + up) * 1.006, i * 0.05, 0.4, 0.03 * v); }));
