// The badminton court: a stilt-house deck over the rice terraces, with net, rackets, shuttle and a cheering crowd of snowmen.
import * as THREE from 'three';
import { height, trackX, paint, merge, solid, glow } from './world.js';
import { snowman } from './stage.js';
import { COURT, TARGETS } from './rally.js';
export const PLACE = 1540; // metres down the mountain: afternoon light, terraces on both sides
const W = 4.9, L = 8.8, V = THREE.Vector3, M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), a = new V(), b = new V(), s = new V(), UP = new V(0, 1, 0);
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z), pole = (r, h, n = 10) => new THREE.CylinderGeometry(r, r, h, n);

const floor = () => tex(1000, 1796, (x, w, h) => { // 102 px per metre
  const k = w / (W * 2), X = (m) => w / 2 + m * k, Y = (m) => h / 2 + m * k; for (let i = 0; i * 22 < w; i++) { x.fillStyle = `hsl(${24 + (i * 7) % 6} 42% ${27 + ((i * 37) % 9)}%)`; x.fillRect(i * 22, 0, 21, h); x.fillStyle = '#0003'; x.fillRect(i * 22, ((i * 397) % h), 21, 3); }
  const [ow, ol] = [3.75, 7.75]; x.fillStyle = '#26306e'; x.fillRect(X(-ow), Y(-ol), ow * 2 * k, ol * 2 * k); // brocade border
  const tri = (n, x0, y0, dx, dy, nx, ny) => { for (let i = 0; i < n; i++) { x.fillStyle = ['#e6335a', '#ffc52e', '#17a398', '#ffffff'][i % 4]; x.beginPath(); x.moveTo(x0 + dx * i, y0 + dy * i); x.lineTo(x0 + dx * (i + 0.5) + nx, y0 + dy * (i + 0.5) + ny); x.lineTo(x0 + dx * (i + 1), y0 + dy * (i + 1)); x.fill(); } };
  const p = 34; for (const v of [-1, 1]) { tri(Math.round((ow * 2 * k) / p), X(-ow), Y(v * (ol - 0.1)), (ow * 2 * k) / Math.round((ow * 2 * k) / p), 0, 0, -v * 34); tri(Math.round((ol * 2 * k) / p), X(v * (ow - 0.1)), Y(-ol), 0, (ol * 2 * k) / Math.round((ol * 2 * k) / p), -v * 34, 0); }
  x.fillStyle = '#178f83'; x.fillRect(X(-3.3), Y(-7.3), 6.6 * k, 14.6 * k); x.fillStyle = '#22b8a2'; x.fillRect(X(-COURT.w), Y(-COURT.l), COURT.w * 2 * k, COURT.l * 2 * k);
  x.strokeStyle = '#fff'; x.lineWidth = 6; const line = (x0, y0, x1, y1) => { x.beginPath(); x.moveTo(X(x0), Y(y0)); x.lineTo(X(x1), Y(y1)); x.stroke(); };
  x.strokeRect(X(-3.05), Y(-COURT.l), 6.1 * k, COURT.l * 2 * k); for (const v of [-1, 1]) { line(v * COURT.w, -COURT.l, v * COURT.w, COURT.l); line(-3.05, v * 1.98, 3.05, v * 1.98); line(-3.05, v * 5.94, 3.05, v * 5.94); line(0, v * 1.98, 0, v * COURT.l); }
});
const mesh = (col) => { const t = tex(64, 64, (x) => { x.strokeStyle = col; x.lineWidth = 5; for (const i of [0, 32, 64]) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 64); x.moveTo(0, i); x.lineTo(64, i); x.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

// Built to hang from a hand: the grip at the origin, the head along -y.
export function racket(color) {
  const g = new THREE.Group(), t = mesh('#ffffff'); t.repeat.set(7, 9);
  g.add(new THREE.Mesh(merge([paint(pole(0.021, 0.2), '#2b2230', { t: [0, -0.05, 0] }), paint(pole(0.012, 0.32), '#dfe6f2', { t: [0, -0.28, 0] }), paint(new THREE.TorusGeometry(0.15, 0.015, 8, 36), color, { s: [1, 1.25, 1], t: [0, -0.61, 0] })]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3 })));
  const net = new THREE.Mesh(new THREE.CircleGeometry(0.15, 28), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })); net.scale.y = 1.25; net.position.y = -0.61; g.add(net); g.children[0].castShadow = true; g.scale.setScalar(1.25); return g;
}

const TRAIL = 14;
export class Court {
  constructor(scene) {
    const x = trackX(PLACE), y = height(PLACE - L, 0) + 0.3, g = (this.g = new THREE.Group()); g.position.set(x, y, -PLACE); scene.add(g);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, L * 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: floor(), roughness: 0.7 })); top.receiveShadow = true; g.add(top);
    const wood = [], tape = [], lamps = [], flags = []; wood.push(paint(box(W * 2 + 0.3, 0.3, L * 2 + 0.3), '#6b3f2a', { t: [0, -0.17, 0] })); // the deck on its stilts
    for (const v of [-1, 1]) {
      for (let i = 0; i <= 6; i++) { const z = -L + (i * L) / 3; wood.push(paint(pole(0.16, 9), '#4a2c1c', { t: [v * (W - 0.2), -4.6, z] })); }
      for (const [k, d] of [[0, 0.42], [1, 0.84]]) wood.push(paint(box(1.05, d, L * 1.7), k ? '#7a4a2e' : '#8a5636', { t: [v * (W + 0.55 + k * 1.05), d / 2 - 0.15, 0] }), paint(box(1.05, 0.05, L * 1.7), k ? '#e6335a' : '#ffc52e', { t: [v * (W + 0.55 + k * 1.05), d - 0.13, 0] })); // two rows of seats
      for (let i = 0; i < 3; i++) wood.push(paint(pole(0.15, 9), '#4a2c1c', { t: [v * (W + 1.9), -4.4, (i - 1) * L * 0.78] }));
      for (const z of [-L, L]) { wood.push(paint(pole(0.08, 3.6), '#4a2c1c', { t: [v * W, 1.8, z] })); lamps.push(paint(new THREE.IcosahedronGeometry(0.3, 2), z < 0 ? '#ff7a2e' : '#ffb52e', { s: [1, 1.15, 1], t: [v * W, 3.6, z] })); }
      wood.push(paint(pole(0.05, COURT.net), '#e6335a', { t: [v * 3.12, COURT.net / 2, 0] })); tape.push(paint(new THREE.SphereGeometry(0.08, 12, 8), '#ffc52e', { t: [v * 3.12, COURT.net + 0.04, 0] }));
    }
    for (let i = 0; i < 22; i++) { const u = (i + 0.5) / 22, X = -W + u * W * 2, dip = 3.1 - 0.75 * (1 - (u * 2 - 1) ** 2); flags.push(paint(new THREE.ConeGeometry(0.17, 0.34, 3), ['#e6335a', '#ffc52e', '#17a398', '#ffffff'][i % 4], { s: [1, 1, 0.12], r: [Math.PI, 0, 0], t: [X, dip, -L] })); } // bunting behind the far side
    this.flags = new THREE.Mesh(merge(flags), solid()); g.add(this.flags);
    tape.push(paint(box(6.24, 0.075, 0.03), '#ffffff', { t: [0, COURT.net - 0.03, 0] })); const body = new THREE.Mesh(merge([...wood, ...tape]), solid()); body.castShadow = body.receiveShadow = true; g.add(body, new THREE.Mesh(merge(lamps), glow(1.6)));
    const t = mesh('#1a1c30'); t.repeat.set(70, 9); const net = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 0.76), new THREE.MeshStandardMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false })); net.position.y = COURT.net - 0.43; g.add(net);

    this.seats = [-1, 1].flatMap((v) => Array.from({ length: 13 }, (_, i) => ({ x: v * (W + 0.55 + (i % 2) * 1.05), y: 0.3 + (i % 2) * 0.42, z: -6.6 + i * 1.1, v })));
    this.crowd = new THREE.InstancedMesh(snowman(), solid(), this.seats.length); this.crowd.castShadow = true; this.crowd.frustumCulled = false; g.add(this.crowd); this.joy = 0;

    // the shuttle is drawn three times life size, or nobody would see it across the court
    this.bird = new THREE.Group(); const feathers = new THREE.CylinderGeometry(0.115, 0.04, 0.2, 16, 1, true), white = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.55, side: THREE.DoubleSide, roughness: 0.8 });
    const tip = new THREE.Mesh(merge([paint(new THREE.SphereGeometry(0.05, 14, 10), '#ff5a36', { t: [0, -0.1, 0] }), paint(new THREE.TorusGeometry(0.082, 0.01, 6, 20), '#e6335a', { r: [Math.PI / 2, 0, 0], t: [0, 0.02, 0] })]), glow(1.1)); this.bird.add(new THREE.Mesh(feathers, white), tip); this.bird.traverse((o) => (o.castShadow = true)); g.add(this.bird);
    this.trail = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 8, 1, true), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.32, depthWrite: false }), TRAIL); this.trail.frustumCulled = false; g.add(this.trail);
    this.spot = new THREE.Mesh(new THREE.CircleGeometry(0.2, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#06201d', transparent: true, opacity: 0.55, depthWrite: false })); g.add(this.spot);

    const flat = (r, R) => new THREE.RingGeometry(r, R, 48).rotateX(-Math.PI / 2), ink = () => new THREE.MeshBasicMaterial({ color: '#ffc52e', transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    this.marks = [1, -1].map((side) => { const m = new THREE.Group(), mat = ink(); m.add(new THREE.Mesh(flat(0.5, 0.6), mat), new THREE.Mesh(flat(0.94, 1), mat), new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.018, 8, 40), mat), new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.014, 8, 48), mat)); m.visible = false; g.add(m); m.children[2].material = m.children[3].material = Object.assign(ink(), { depthTest: false }); m.children[2].renderOrder = m.children[3].renderOrder = 9; return { m, mat, halo: m.children[2].material, side }; }); // where to stand, and when to hit
    this.goals = TARGETS.map((x, i) => { const o = new THREE.Group(), mat = ink(), drum = new THREE.Mesh(merge([paint(new THREE.CylinderGeometry(0.42, 0.42, 0.5, 24), '#b8264f', { r: [Math.PI / 2, 0, 0] }), paint(new THREE.CylinderGeometry(0.37, 0.37, 0.54, 24), '#fff0cf', { r: [Math.PI / 2, 0, 0] }), paint(new THREE.CylinderGeometry(0.12, 0.12, 0.56, 18), '#e6335a', { r: [Math.PI / 2, 0, 0] }), paint(box(0.08, 0.8, 0.08), '#4a2c1c', { t: [-0.3, -0.6, 0] }), paint(box(0.08, 0.8, 0.08), '#4a2c1c', { t: [0.3, -0.6, 0] })]), solid()); drum.position.y = 1; drum.castShadow = true; o.add(new THREE.Mesh(flat(0, 0.8), mat), drum); o.position.set(x, 0.02, -5); o.visible = false; g.add(o); return { o, mat, drum, hit: 9 }; });
    this.show(null, 0); this.cheer(0, 0);
  }
  world(v, x, y, z) { return v.set(x, y, z).add(this.g.position); }

  // rally: the game being played, or null for an empty court
  show(rally, clock) {
    const shot = rally?.shot; this.bird.visible = this.spot.visible = this.trail.visible = !!rally; this.marks.forEach((k) => (k.m.visible = false)); this.goals.forEach((o) => (o.o.visible = rally?.mode === 'bia')); if (!rally) return;
    let p, n = 0;
    if (shot) {
      const t = Math.min(shot.t, shot.path.end), span = shot.hard ? 0.011 : 0.016; p = shot.path.at(t); const back = shot.path.at(Math.max(0, t - 0.012)), fwd = t < 0.013 ? shot.path.at(0.012) : p; a.set(back.x - fwd.x, back.y - fwd.y, back.z - fwd.z); if (a.lengthSq() > 1e-9 && rally.phase === 'fly') this.bird.quaternion.setFromUnitVectors(UP, a.normalize()); // cork first
      if (rally.phase === 'fly') for (let i = 0; i < TRAIL && t - (i + 1) * span > 0; i++) { const A = shot.path.at(t - i * span), B = shot.path.at(t - (i + 1) * span); a.set(A.x, A.y, A.z); b.set(B.x, B.y, B.z); const len = a.distanceTo(b), r = (shot.hard ? 0.085 : 0.05) * (1 - i / TRAIL); if (len < 1e-4) continue; q.setFromUnitVectors(UP, s.copy(a).sub(b).normalize()); this.trail.setMatrixAt(n++, M.compose(a.lerp(b, 0.5), q, s.set(r, len, r))); }
      this.trail.material.color.set(shot.hard ? '#ff7a2e' : '#ffffff'); this.trail.material.opacity = shot.hard ? 0.6 : 0.35;
    } else { const w = rally.at(rally.server); p = { x: w.x + 0.45 * rally.server, y: 1.25 + Math.sin(clock * 4) * 0.05, z: w.z - 0.55 * rally.server }; this.bird.quaternion.identity(); }
    this.trail.count = n; this.trail.instanceMatrix.needsUpdate = true; this.bird.position.set(p.x, p.y, p.z); this.spot.position.set(p.x, 0.03, p.z); this.spot.scale.setScalar(1 + p.y * 0.12);
    for (const { m, mat, halo: hot, side } of this.marks) {
      const due = rally.human(side) ? rally.due(side) : null; if (due === null) continue; const [ring, outer, halo, close] = m.children, k = shot.meet, near = Math.max(0, due), far = rally.step(side); m.visible = true;
      mat.color.set(far ? '#ff5470' : Math.abs(due) < 0.13 ? '#4ff0c0' : '#ffc52e'); mat.opacity = Math.min(1, 1.4 - near * 0.5); hot.color.copy(mat.color); hot.opacity = mat.opacity; ring.position.set(k.x, 0.035, k.z + 0.45 * side); outer.position.copy(ring.position); outer.scale.setScalar(0.6 + near * 1.1); halo.position.set(k.x, k.y, k.z); close.position.copy(halo.position); close.scale.setScalar(0.48 + near * 1.3);
    }
    this.goals.forEach((o, i) => { const on = i === rally.lit; o.mat.color.set(on ? '#ffc52e' : '#0b4f49'); o.mat.opacity = on ? 0.75 + 0.2 * Math.sin(clock * 5) : 0.6; });
  }
  bang(i) { this.goals[i].hit = 0; this.joy = 1; }
  cheer(dt, clock) {
    this.joy = Math.max(0, this.joy - dt * 0.55); const j = Math.min(1, this.joy * 1.6);
    this.seats.forEach((o, n) => { const hop = Math.abs(Math.sin(clock * 6 + n * 1.7)) * 0.4 * j + Math.abs(Math.sin(clock * 1.7 + n)) * 0.03; this.crowd.setMatrixAt(n, M.compose(a.set(o.x, o.y + hop, o.z), q.setFromEuler(e.set(0, -o.v * Math.PI / 2, Math.sin(clock * 5 + n) * 0.14 * j)), s.setScalar(0.62))); }); this.crowd.instanceMatrix.needsUpdate = true;
    for (const o of this.goals) { o.hit += dt; o.drum.rotation.x = o.hit < 1.5 ? Math.sin(o.hit * 26) * 0.5 * Math.exp(-o.hit * 3) : 0; o.drum.scale.setScalar(o.hit < 0.4 ? 1 + 0.35 * Math.sin((o.hit / 0.4) * Math.PI) : 1); }
  }
}
