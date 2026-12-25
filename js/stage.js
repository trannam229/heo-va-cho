// The dance stage in Sa Pa: a round deck with a brocade light floor, and a crowd of snowmen that hop to the beat.
import * as THREE from 'three';
import { LENGTH, height, trackX, paint, merge, solid } from './world.js';
export const STAGE = LENGTH + 50, DECK = 1.1;
const COL = ['#e6335a', '#ffc52e', '#17a398', '#5b6cff', '#ff7a4a'].map((c) => new THREE.Color(c)), tmp = new THREE.Color(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), e = new THREE.Euler();
const orb = (r) => new THREE.IcosahedronGeometry(r, 3);

export function snowman() {
  const body = [paint(orb(0.62), '#f2f6ff', { t: [0, 0.5, 0] }), paint(orb(0.44), '#f6f9ff', { t: [0, 1.28, 0] }), paint(orb(0.31), '#ffffff', { t: [0, 1.88, 0] }), paint(new THREE.ConeGeometry(0.06, 0.34, 8), '#ff7a2e', { r: [Math.PI / 2, 0, 0], t: [0, 1.88, 0.42] }), paint(new THREE.ConeGeometry(0.46, 0.3, 18), '#d9b36a', { t: [0, 2.24, 0] }), paint(new THREE.TorusGeometry(0.31, 0.09, 8, 22), '#e6335a', { r: [Math.PI / 2, 0, 0], t: [0, 1.62, 0] })];
  for (const s of [-1, 1]) body.push(paint(new THREE.IcosahedronGeometry(0.045, 1), '#1c1f2a', { t: [s * 0.12, 1.96, 0.27] }), paint(new THREE.CylinderGeometry(0.025, 0.035, 0.8, 6), '#5a3b28', { r: [0, 0, -s * 0.9], t: [s * 0.68, 1.55, 0] }));
  return merge(body);
}

export class Stage {
  constructor(scene) {
    const x = trackX(STAGE), y = height(STAGE, 0) + DECK, g = (this.g = new THREE.Group()); g.position.set(x, y, -STAGE); scene.add(g);
    const deck = new THREE.Mesh(merge([paint(new THREE.CylinderGeometry(3.9, 3.7, 2.6, 40), '#6b3f2a', { t: [0, -1.34, 0] }), paint(new THREE.TorusGeometry(3.86, 0.09, 8, 60), '#ffc52e', { r: [Math.PI / 2, 0, 0], t: [0, -0.06, 0] })]), solid()); deck.receiveShadow = true; g.add(deck);
    this.wave = { at: -99, c: new THREE.Color() }; this.tiles = []; for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) if (Math.hypot(i, j) * 0.66 < 3.35) this.tiles.push([i, j]);
    this.floor = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.05, 0.62), new THREE.MeshStandardMaterial({ roughness: 0.35, emissive: '#ffffff', emissiveIntensity: 0.0 }), this.tiles.length); this.floor.receiveShadow = true;
    this.floor.material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * .55;'); }; // tiles glow in their own colour
    this.tiles.forEach(([i, j], n) => { this.floor.setMatrixAt(n, M.makeTranslation(i * 0.66, -0.025, j * 0.66)); this.floor.setColorAt(n, COL[0]); }); g.add(this.floor);
    this.spots = [[-3.1, 5.6], [3.2, 5.8], [-5.2, 4.4], [5.3, 4.2], [-1.4, 7.4], [1.7, 7.2], [-6.6, 6.6], [6.7, 6.4], [-4.1, 8.2], [4.4, 8.4]].map(([u, b]) => ({ u, b, y: height(STAGE - b, u) - y }));
    this.crowd = new THREE.InstancedMesh(snowman(), solid(), this.spots.length); this.crowd.castShadow = true; this.crowd.frustumCulled = false; g.add(this.crowd); this.update(0, 0);
  }
  // A landed move sends one ring of light across the floor and lifts the crowd.
  hit(beat, color) { this.wave.at = beat; this.wave.c.set(color); }
  // Light moves outward in rings, one ring per beat, fading softly: never a full-floor flash.
  update(beat, heat) {
    const age = beat - this.wave.at, on = age >= 0 && age < 1.4, front = age * 3.6, joy = on ? 1 - age / 1.4 : 0;
    this.tiles.forEach(([i, j], n) => { const r = Math.abs(i) + Math.abs(j), w = beat * 0.5 - r * 0.34, c = Math.floor(w), k = 0.5 + 0.5 * Math.cos((w - c) * Math.PI * 2); tmp.copy(COL[((c % 5) + 5) % 5]).lerp(COL[(((c + 1) % 5) + 5) % 5], w - c).multiplyScalar(0.16 + (0.3 + 0.55 * heat) * k); if (on) tmp.lerp(this.wave.c, Math.max(0, 1 - Math.abs(Math.hypot(i, j) - front) / 1.3) * joy); this.floor.setColorAt(n, tmp); }); this.floor.instanceColor.needsUpdate = true;
    this.spots.forEach(({ u, b, y }, n) => { const p = beat + (n % 2), hop = Math.abs(Math.sin(p * Math.PI * 0.5)) * (0.08 + 0.3 * heat) + Math.sin(joy * Math.PI) * 0.3; this.crowd.setMatrixAt(n, M.compose(v.set(u, y + hop, b), q.setFromEuler(e.set(0, Math.atan2(-u, -b) + Math.PI + Math.PI, Math.sin(p * Math.PI * 0.5) * 0.12)), one)); }); this.crowd.instanceMatrix.needsUpdate = true;
  }
}
