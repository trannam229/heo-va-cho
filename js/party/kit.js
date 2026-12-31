// Shared workshop for the party games' 3D scenes: shapes, festival props, a crowd, sparks, sounds, and the base class every scene extends.
// Arena frame, in metres: origin on the floor in the middle, x to the screen's right, y up, z TOWARDS the camera. Player 1 is on the left, player 2 on the right.
import { vi } from '../lang.js';
import * as THREE from 'three';
import { paint, merge, solid, glow, SHAPES } from '../world.js';
import { snowman } from '../stage.js';
export { THREE, paint, merge, solid, glow, snowman, SHAPES }; // SHAPES.house() etc. return painted geometry; houseGlow goes with glow(1.9)
export const { damp, lerp, clamp, smoothstep: ease } = THREE.MathUtils;
export const COLORS = { pink: '#e6335a', sun: '#ffc52e', teal: '#17a398', indigo: '#26306e', snow: '#f3f7ff', wood: '#7a4a2e', dark: '#4a2c1c', mint: '#4ff0c0', orange: '#ff7a2e' }, PLAY = ['#ffc52e', '#ff5a8a'], TEAM = [...PLAY, '#57c7ff']; // PLAY: the colour of each player, everywhere. TEAM: with the third one, in the game that three can play
export const box = (x, y, z) => new THREE.BoxGeometry(x, y, z), pole = (r, h, n = 12) => new THREE.CylinderGeometry(r, r, h, n), cone = (r, h, n = 14) => new THREE.ConeGeometry(r, h, n), ball = (r, d = 3) => new THREE.IcosahedronGeometry(r, d), ring = (R, r, n = 36) => new THREE.TorusGeometry(R, r, 10, n);
export function tex(w, h, draw, repeat) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); } return t; }
// a mesh from painted pieces: mesh([paint(geo, '#abc', { s: scale, r: [x,y,z], t: [x,y,z], snow: 0..1 }), ...])
export function mesh(parts, mat = solid(), parent) { const m = new THREE.Mesh(Array.isArray(parts) ? merge(parts) : parts, mat); m.castShadow = m.receiveShadow = true; parent?.add(m); return m; }
// painted pieces that keep the round shading of the shape they come from: coat(geo, colour, { s, r, t }), an egg at (x, y, z) with three radii, a sausage between two points
export const coat = (geo, c, { s, r, t } = {}) => { if (s) geo.scale(...s); if (r) geo.rotateX(r[0]).rotateY(r[1]).rotateZ(r[2]); if (t) geo.translate(...t); const n = geo.attributes.position.count, a = new Float32Array(n * 3), q = new THREE.Color(c); for (let i = 0; i < n; i++) q.toArray(a, i * 3); geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); geo.deleteAttribute('uv'); return geo.index ? geo.toNonIndexed() : geo; };
export const egg = (x, y, z, rx, ry, rz, c, { d = Math.max(rx, ry, rz) > 0.13 ? 3 : 2, r } = {}) => coat(ball(1, d), c, { s: [rx, ry, rz], r, t: [x, y, z] });
export const limb = (a, b, r, c, n = 12, caps = 5) => { const p = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(p), l = d.length(); return coat(new THREE.CapsuleGeometry(r, l, caps, n).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())), c, { t: p.addScaledVector(d, l / 2).toArray() }); };
export const hoop = (R, r, n = 32) => new THREE.TorusGeometry(R, r, 7, n), turned = (pts, n = 32) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), n);
export const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent?.add(g); return g; };
export const flat = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
export const wool = (x, y0, h, w, cols = [COLORS.pink, COLORS.sun, '#ffffff', COLORS.teal]) => { const p = 26, n = Math.round(w / p); for (let i = 0; i < n; i++) { x.fillStyle = cols[i % cols.length]; x.beginPath(); x.moveTo((i * w) / n, y0 + h); x.lineTo(((i + 0.5) * w) / n, y0); x.lineTo(((i + 1) * w) / n, y0 + h); x.fill(); } }; // a brocade row of triangles on a canvas

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), A = new THREE.Vector3(), S = new THREE.Vector3();
// A wooden festival deck on stilts: planks, brocade border, posts with lanterns, bunting. w along x, l along z.
export function deck(parent, w = 9, l = 7, { floor = '#8a5636', edge = COLORS.indigo, posts = true, stilts = 9 } = {}) {
  const k = 90, t = tex(Math.round(w * k), Math.round(l * k), (x, W, H) => {
    x.fillStyle = floor; x.fillRect(0, 0, W, H); for (let i = 0; i * 24 < H; i++) { x.fillStyle = `rgba(${i % 3 ? '30,14,6' : '255,220,170'},${0.05 + ((i * 37) % 9) / 90})`; x.fillRect(0, i * 24, W, 22); x.fillStyle = '#0004'; x.fillRect(0, i * 24 + 22, W, 2); x.fillRect((i * 397) % W, i * 24, 3, 22); }
    x.fillStyle = edge; for (const q of [[0, 0, W, 46], [0, H - 46, W, 46], [0, 0, 46, H], [W - 46, 0, 46, H]]) x.fillRect(...q); wool(x, 8, 30, W); wool(x, H - 38, 30, W); x.save(); x.rotate(Math.PI / 2); wool(x, -38, 30, H); wool(x, -W + 8, 30, H); x.restore();
  });
  const g = group(parent), top = new THREE.Mesh(new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.75 })); top.receiveShadow = true; g.add(top);
  const wood = [paint(box(w + 0.2, 0.3, l + 0.2), COLORS.dark, { t: [0, -0.17, 0] })], lamps = []; for (const x of [-1, 0, 1]) for (const z of [-1, 0, 1]) wood.push(paint(pole(0.16, stilts), COLORS.dark, { t: [x * (w / 2 - 0.2), -stilts / 2 - 0.1, z * (l / 2 - 0.2)] }));
  if (posts) { for (const s of [-1, 1]) { wood.push(paint(pole(0.08, 3.4), COLORS.dark, { t: [s * w / 2, 1.7, -l / 2] })); lamps.push(paint(ball(0.28, 2), s < 0 ? COLORS.orange : '#ffb52e', { s: [1, 1.15, 1], t: [s * w / 2, 3.4, -l / 2] })); }
    const n = Math.round(w * 2.4), flags = []; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; flags.push(paint(cone(0.16, 0.32, 3), [COLORS.pink, COLORS.sun, COLORS.teal, '#ffffff'][i % 4], { s: [1, 1, 0.12], r: [Math.PI, 0, 0], t: [(u - 0.5) * w, 3 - 0.7 * (1 - (u * 2 - 1) ** 2), -l / 2] })); } mesh(flags, solid(), g); mesh(lamps, glow(1.6), g); }
  mesh(wood, solid(), g); return g;
}
// Snowmen that watch, bob, and jump when somebody deserves it. spots: [{ x, y, z, face, s }]
export class Crowd {
  constructor(parent, spots) { this.spots = spots; this.joy = 0; this.t = 0; this.m = new THREE.InstancedMesh(snowman(), solid(), spots.length); this.m.castShadow = true; this.m.frustumCulled = false; parent.add(this.m); this.update(0); }
  cheer(k = 1) { this.joy = Math.max(this.joy, k); }
  update(dt) { this.t += dt; this.joy = Math.max(0, this.joy - dt * 0.6); const j = Math.min(1, this.joy * 1.6), t = this.t; this.spots.forEach((o, n) => { const hop = Math.abs(Math.sin(t * 6 + n * 1.7)) * 0.45 * j + Math.abs(Math.sin(t * 1.7 + n)) * 0.03; this.m.setMatrixAt(n, M.compose(A.set(o.x, (o.y ?? 0) + hop, o.z), Q.setFromEuler(E.set(0, o.face ?? Math.atan2(-o.x, 6 - o.z), Math.sin(t * 5 + n) * 0.14 * j)), S.setScalar(o.s ?? 0.62))); }); this.m.instanceMatrix.needsUpdate = true; }
}
export const benches = (n = 14, r = 5.2, from = -0.5) => Array.from({ length: n }, (_, i) => { const a = Math.PI * (1 + (i + 0.5) / n), R = r + (i % 2) * 1; return { x: Math.cos(a) * R * 1.1, y: (i % 2) * 0.35, z: Math.sin(a) * R * 0.62 + from }; }); // half a circle behind the stage
export const lantern = (color = COLORS.orange, r = 0.2) => { const g = group(); mesh([paint(ball(r, 2), color, { s: [1, 1.2, 1] })], glow(1.7), g).castShadow = false; mesh([paint(pole(r * 0.45, r * 0.25), COLORS.sun, { t: [0, r * 1.2, 0] }), paint(pole(r * 0.45, r * 0.25), COLORS.sun, { t: [0, -r * 1.2, 0] }), paint(cone(r * 0.2, r * 1.2, 6), COLORS.pink, { r: [Math.PI, 0, 0], t: [0, -r * 1.9, 0] })], solid(), g); return g; };
export const drum = (r = 0.6, h = 0.8) => mesh([paint(pole(r, h, 28), '#b8264f', {}), paint(pole(r * 0.93, h * 1.03, 28), '#fff0cf', {}), paint(ring(r, 0.05), COLORS.sun, { r: [Math.PI / 2, 0, 0], t: [0, h * 0.44, 0] }), paint(ring(r, 0.05), COLORS.sun, { r: [Math.PI / 2, 0, 0], t: [0, -h * 0.44, 0] })]);

// Every party scene extends this. The host creates it once, calls enter(G) when a round starts and leave() when it is over.
export class Scene {
  place = 1540; // metres down the mountain: 200 = bright summit snow, 1100 = pine forest, 1540 = rice terraces in warm light, 2700 = the village at night with glowing lanterns
  lift = 0.4; // how high the arena floor floats above the snow under its middle
  open = true; // keep trees and lantern posts 15 m away. false for a scene that travels; clear = [from, to] if it needs a whole stretch of the mountain free
  spots = [{ x: -0.95, z: 1.7 }, { x: 0.95, z: 1.7 }]; // where the heroes pose on the menu and in the results: in front of everything, facing the camera
  constructor(kit) { this.kit = kit; this.g = group(kit.root); this.g.visible = false; this.build(); }
  build() {} // make the meshes, once
  enter(G) { this.G = G; } // a new round: put everything back
  leave() {}
  update(G, dt, clock) {} // move the meshes. G is null on the menu. Runs every frame, also during the countdown and the results
  // How hero i looks this frame, or null to hide it. Everything is optional; see `pose` in ../party.js for the full list.
  hero(i, G, inp, dt, clock) { return { ...this.spots[i], arms: 'live' }; }
  // A round can be drawn once per player: stacked(G) true, one above the other, camera(eye, look, G, wide, i) for each; 'cols', side by side on a wide screen. berths(G): what the two halves are called
  berths() { return [vi`Mũi thuyền: ${this.kit.name(0)}`, vi`Đuôi thuyền: ${this.kit.name(1)}`]; }
  camera(eye, look, G, wide) { eye.set(0, 2.1, 6.4 + wide * 4); look.set(0, 1.1, 0); } // during a round only. wide: 0 on a landscape screen, up to 0.8 on a tall phone
  react(e, G) { if (e.k === 'hurry') { this.kit.toast(vi`Còn 10 giây!`, '', 'gold'); this.kit.fx('tick'); } if (e.k === 'over') { this.kit.fx('win'); this.kit.fx('cheer', 1.6); this.crowd?.cheer(2); } } // one event from the game: sounds, sparks, toasts. Call super.react(e, G) first
}
