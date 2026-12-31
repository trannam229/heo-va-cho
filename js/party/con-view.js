// The festival field of ném còn, seen from its side: the cây nêu in the middle with its paper ring, the two throwers at either end, rice terraces and the village behind.
import { vi } from '../lang.js';
import { THREE, Scene, paint, mesh, group, box, pole, ball, cone, ring, solid, flat, COLORS, PLAY, damp, lerp, clamp, ease, coat, tex, wool } from './kit.js';
import { field, hills, bunting, Folk, drum, khen } from './spring.js';
import { form } from './form.js';
import { RULE, ringY } from './con.js';
const { sin, cos, abs, min, max, sign, hypot, atan2, PI } = Math, V3 = THREE.Vector3, up = [PI / 2, 0, 0];
const STAND = RULE.from[0] + 0.7, S = 1.45, SW = 0.5, CORD = 0.8, TURN = 0.95; // where a thrower stands, how big they are drawn, metres of the scene for a shoulder width of hand, the còn's cord, and how far the ring is turned towards us
const RIBBON = [COLORS.pink, COLORS.sun, COLORS.teal, '#3fbf7f', '#ffffff', '#3f6fd0'];
// The còn itself: a square cloth pouch of four colours, stuffed with cotton seed, with a tassel at every corner
function pouch() {
  const g = group(), p = [], cols = ['#d8243f', '#1d1a26', '#2b56c9', '#f6f3ea'];
  for (let i = 0; i < 4; i++) { const x = i % 2 ? 1 : -1, y = i < 2 ? 1 : -1; p.push(paint(box(0.11, 0.11, 0.13), cols[i], { t: [x * 0.055, y * 0.055, 0] })); p.push(paint(cone(0.035, 0.16, 6), RIBBON[i], { r: [0, 0, atan2(x, -y)], t: [x * 0.17, y * 0.17, 0] })); }
  mesh(p, solid(), g); g.scale.setScalar(1.8); return g;
}
const words = (text, color) => { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'); x.font = '900 74px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 16; x.lineJoin = 'round'; x.strokeStyle = '#1b1430'; x.strokeText(text, 256, 68, 490); x.fillStyle = color; x.fillText(text, 256, 68, 490); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

export class View extends Scene {
  place = 1540; lift = 30; spots = [{ x: -1.4, y: 0, z: 2 }, { x: 1.4, y: 0, z: 2 }];
  // on a tall screen two players have a picture each: their own end of the field
  stacked = (G) => !!G && !G.solo && innerWidth < innerHeight;
  berths() { return [this.kit.name(0), this.kit.name(1)]; }
  build() {
    const g = this.g;
    field(g, { w: 40, l: 46, z: 3, bare: [[-STAND, 0, 1.8, 1.1], [STAND, 0, 1.8, 1.1], [0, 0, 1.6, 1.3]] });
    hills(g, { z: -24 });
    this.folk = new Folk(g, Array.from({ length: 58 }, (_, i) => { if (i < 46) { const n = i % 23, row = (i / 23) | 0; return { x: (n - 11) * 0.95 + row * 0.45, y: row * 0.18, z: -4.6 - row * 1.2, s: 0.95 }; } const k = i - 46, s = k % 2 ? 1 : -1, n = k >> 1; return { x: s * (11 + (n % 3) * 0.8), z: -3 + (n % 2) * 1.6 + n * 0.3, face: -s * 1.2, s: 0.95 }; }));
    for (const s of [-1, 1]) { bunting(g, [s * 12.5, 4.6, -6.5], [s * 4.5, 4.6, -7.5]); bunting(g, [s * 4.5, 4.6, -7.5], [0, 5.4, -8], { sag: 0.4 }); mesh([paint(pole(0.08, 4.8, 9), '#8aa04e', { t: [s * 12.5, 2.4, -6.5] }), paint(pole(0.08, 4.8, 9), '#8aa04e', { t: [s * 4.5, 2.4, -7.5] })], solid(), g); }
    // the drum of the festival, on the grass behind the pole
    mesh([paint(pole(0.62, 0.7, 24), '#b3202f', { r: up, t: [-2.4, 0.95, -2.6] }), paint(pole(0.56, 0.74, 24), '#fff0cf', { r: up, t: [-2.4, 0.95, -2.6] }), ...[-1, 1].map((s) => paint(box(0.1, 1, 0.1), COLORS.dark, { r: [0, 0, s * 0.4], t: [-2.4 + s * 0.45, 0.4, -2.6] }))], solid(), g);

    // the cây nêu: bamboo in joints, a brocade sleeve, a stone foot
    const stem = (this.stem = group(g)), p = []; for (let y = 0; y < 1; y += 0.0833) p.push(paint(pole(0.13 - y * 0.05, 0.082, 12), y % 0.17 < 0.08 ? '#93a94b' : '#a3b957', { t: [0, y + 0.0416, 0] }), paint(ring(0.13 - y * 0.05, 0.016, 14), '#e3e6a6', { r: up, t: [0, y, 0] })); mesh(p, solid(), stem);
    mesh([paint(pole(0.5, 0.3, 14), '#8d8794', { t: [0, 0.15, 0] }), paint(pole(0.19, 0.9, 14), COLORS.indigo, { t: [0, 0.9, 0] }), paint(ring(0.2, 0.045, 18), COLORS.pink, { r: up, t: [0, 1.36, 0] }), paint(ring(0.2, 0.045, 18), COLORS.sun, { r: up, t: [0, 0.46, 0] })], solid(), g);
    // the ring: bamboo hoop wound with red cloth, paper stretched across it, red in the middle
    const top = (this.top = group(g)), hoop = (this.hoop = group(top)); hoop.rotation.y = TURN;
    this.frame = group(hoop); mesh([paint(ring(RULE.R, RULE.tube, 48), '#c9a24a'), ...Array.from({ length: 20 }, (_, i) => paint(ring(RULE.tube + 0.012, 0.022, 10), i % 2 ? COLORS.pink : COLORS.sun, { r: [PI / 2, 0, (i / 20) * PI * 2], t: [cos((i / 20) * PI * 2) * RULE.R, sin((i / 20) * PI * 2) * RULE.R, 0] }))], solid(), this.frame);
    this.sheet = document.createElement('canvas'); this.sheet.width = this.sheet.height = 256; this.paper = new THREE.CanvasTexture(this.sheet); this.paper.colorSpace = THREE.SRGBColorSpace;
    const paper = new THREE.Mesh(new THREE.CircleGeometry(RULE.R - 0.02, 48), new THREE.MeshStandardMaterial({ map: this.paper, transparent: true, side: THREE.DoubleSide, roughness: 0.9, emissive: '#ffffff', emissiveMap: this.paper, emissiveIntensity: 0.18 })); this.frame.add(paper);
    // the finial above the ring, and the streamers that show the wind
    mesh([paint(pole(0.045, 0.9, 8), '#93a94b', { t: [0, RULE.R + 0.45, 0] }), paint(ball(0.13, 2), COLORS.sun, { t: [0, RULE.R + 0.95, 0] }), paint(cone(0.1, 0.34, 8), COLORS.pink, { t: [0, RULE.R + 1.2, 0] })], solid(), top);
    this.streamers = RIBBON.slice(0, 5).map((c, i) => { const geo = new THREE.PlaneGeometry(1, 1, 14, 1), m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, roughness: 0.6, emissive: c, emissiveIntensity: 0.25 })); m.frustumCulled = false; top.add(m); return { m, i }; });
    // two small flags at the ends say the same at eye height
    this.vanes = [-1, 1].map((s) => { const q = group(g, s * (STAND + 2.1), 0, -1.2); mesh([paint(pole(0.05, 3.2, 9), '#8aa04e', { t: [0, 1.6, 0] })], solid(), q); const f = group(q, 0, 3, 0); mesh([paint(cone(0.34, 1.1, 3), PLAY[s < 0 ? 0 : 1], { s: [1, 1, 0.08], r: [0, 0, -PI / 2], t: [0.55, 0, 0] })], solid(), f); return f; });

    // for each thrower: the còn in hand with its cord and tail, two in the air, and the dotted trail of the last throw
    const bits = new THREE.PlaneGeometry(0.32, 0.12);
    this.tail = () => Array.from({ length: 12 }, (_, i) => { const m = new THREE.Mesh(bits, new THREE.MeshBasicMaterial({ color: RIBBON[i % RIBBON.length], side: THREE.DoubleSide, transparent: true, opacity: 1 - i * 0.05 })); m.visible = false; g.add(m); return m; });
    this.hand = [0, 1].map(() => { const q = pouch(), cord = mesh([paint(pole(0.014, 1, 5), '#f6e7b0', { t: [0, 0.5, 0] })], solid(), g); g.add(q); return { q, cord, tail: this.tail(), past: [] }; });
    this.air = [0, 1, 2, 3, 4, 5].map(() => { const q = pouch(); g.add(q); return { q, tail: this.tail() }; });
    const dot = ball(0.055, 1); this.ghost = [0, 1].map((i) => Array.from({ length: 34 }, () => { const m = new THREE.Mesh(dot, flat(PLAY[i], 0.7)); m.visible = false; g.add(m); return m; }));
    this.words = Object.fromEntries(Object.entries({ red: [vi`Hồng tâm! +5`, '#ffd84a'], through: [vi`Lọt vòng +3`, '#8ff0d4'], rim: [vi`Chạm vòng +1`, '#ffffff'], high: [vi`Cao quá`, '#ff9a9a'], low: [vi`Thấp quá`, '#ff9a9a'], short: [vi`Chưa tới`, '#ff9a9a'], weak: [vi`Chưa đủ đà`, '#cfd8ff'] }).map(([k, [t, c]]) => [k, words(t, c)]));
    this.sign = [0, 1].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, toneMapped: false })); s.renderOrder = 8; s.visible = false; g.add(s); return { s, t: 9, y: 0 }; });
    this.enter(null);
  }
  // the paper as it was put up: pink, rings of red, gold edge
  repaper() {
    const x = this.sheet.getContext('2d'), c = 128, disc = (r, col) => { x.fillStyle = col; x.beginPath(); x.arc(c, c, r, 0, 7); x.fill(); };
    x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, 256, 256); disc(128, '#ffd9dd'); disc(108, '#ffeef0'); disc((RULE.red / RULE.R) * 128 + 6, '#f7c544'); disc((RULE.red / RULE.R) * 128, '#d4142f');
    x.strokeStyle = '#f7a8b4'; x.lineWidth = 3; for (let i = 0; i < 16; i++) { const a = (i * PI) / 8; x.beginPath(); x.moveTo(c + cos(a) * 62, c + sin(a) * 62); x.lineTo(c + cos(a) * 108, c + sin(a) * 108); x.stroke(); }
    this.paper.needsUpdate = true;
  }
  tear(dy, dx) {
    const x = this.sheet.getContext('2d'), cx = 128 + (dx / RULE.R) * 128, cy = 128 - (dy / RULE.R) * 128; x.globalCompositeOperation = 'destination-out'; x.beginPath(); for (let i = 0; i <= 14; i++) { const a = (i / 14) * PI * 2, r = i % 2 ? 13 : 27; x[i ? 'lineTo' : 'moveTo'](cx + cos(a) * r, cy + sin(a) * r); } x.fill(); this.paper.needsUpdate = true;
  }
  enter(G) {
    this.G = G; this.me = [0, 1].map(() => ({ L: [-0.35, -0.75], R: [0.35, -0.75], spin: 0, way: 1, from: null, since: 9, hand: 'R', turn: 0 })); this.sign.forEach((s) => (s.t = 9)); this.shook = 9; this.trail = [null, null]; this.born = new Map(); this.repaper(); this.hand.forEach((h) => (h.past.length = 0));
  }

  update(G, dt, clock) {
    this.G = G; this.folk.update(dt); this.clock = clock; this.shook += dt;
    const ry = G ? ringY(G.t) : RULE.ring, w = G ? G.wind() : 1.2; this.top.position.y = ry; this.stem.scale.y = ry - RULE.R; this.hoop.rotation.z = sin(this.shook * 22) * 0.06 * max(0, 1 - this.shook * 1.4);
    // the streamers: they lie out with the wind and ripple, and hang when it is still
    const blow = clamp(w / RULE.wind, -1, 1);
    for (const { m, i } of this.streamers) { const P = m.geometry.attributes.position, L = 2.2 - i * 0.18, a = -PI / 2 + abs(blow) * 1.45; let x = 0, y = RULE.R + 0.8 - i * 0.09; for (let k = 0; k <= 14; k++) { const u = k / 14, wave = sin(clock * (6 + abs(blow) * 6) - u * 7 + i * 1.7) * 0.16 * u * (0.4 + abs(blow)); if (k) { x += (cos(a) * (sign(blow) || 1) * L) / 14; y += (sin(a) * L) / 14; } const wide = 0.09 * (1 - u * 0.6); P.setXYZ(k, x, y + wave + wide, (i - 2) * 0.03); P.setXYZ(k + 15, x, y + wave - wide, (i - 2) * 0.03); } P.needsUpdate = true; m.geometry.computeVertexNormals(); }
    for (const f of this.vanes) { f.rotation.y = blow < 0 ? PI : 0; f.rotation.z = -(1 - abs(blow)) * 1.3 + sin(clock * 7) * 0.05 * abs(blow); }
    for (const [i, s] of this.sign.entries()) { s.t += dt; s.s.visible = !!G && s.t < 1.3; if (!s.s.visible) continue; const k = 0.6 + 0.4 * ease(s.t, 0, 0.16), big = this.stacked(G) ? 0.8 : 1; s.s.scale.set(4.2 * k * big, 1.05 * k * big, 1); s.s.material.opacity = 1 - ease(s.t, 1, 1.3); s.s.position.y = s.y + s.t * 0.5; }
    this.flying(G, dt); if (!G) for (const h of this.hand) { h.q.visible = h.cord.visible = false; h.tail.forEach((t) => (t.visible = false)); }
  }
  // the còn in the air and the dotted line the last one took
  flying(G, dt) {
    let n = 0; const live = G?.flights ?? [];
    for (const f of live) {
      const o = this.air[n++]; if (!o) break; const s = f.who ? -1 : 1, u = G.t - f.t0, from = this.born.get(f), k = from ? ease(u - from.u, 0, 0.14) : 1;
      let [x, y] = f.path.at(u); x *= s; const cross = f.path.cross?.t;
      if (f.how === 'rim' && u > cross) { const d = u - cross, c = f.path.at(cross); x = -s * 1.4 * d; y = max(0.12, c[1] + sign(f.off || 1) * 1.2 * d - 4.9 * d * d); } else if (y < 0.14) y = 0.14;
      o.q.visible = true; o.q.position.set(k < 1 ? lerp(from.x, x, k) : x, k < 1 ? lerp(from.y, y, k) : y, 0); o.q.rotation.z = u * -9 * s;
      this.streak(o.tail, (j) => { const t = u - (j + 1) * 0.035; if (t < 0) return null; const p = f.path.at(t); return [p[0] * s, p[1]]; }, o.q.position);
    }
    for (; n < this.air.length; n++) { this.air[n].q.visible = false; this.air[n].tail.forEach((t) => (t.visible = false)); }
    this.ghost.forEach((dots, i) => { const f = this.trail[i], s = i ? -1 : 1, end = f && (f.how === 'miss' ? f.path.T : f.path.cross.t); dots.forEach((m, j) => { m.visible = !!f && !!G; if (!m.visible) return; const p = f.path.at((end * (j + 1)) / dots.length); m.position.set(p[0] * s, p[1], -0.05); m.material.opacity = 0.2 + 0.45 * (j / dots.length); }); });
  }
  streak(tail, at, head) {
    let last = head; tail.forEach((m, j) => { const p = at(j); m.visible = !!p; if (!p) return; m.position.set(p[0], p[1] + sin(this.clock * 23 + j * 1.9) * 0.02 * j, (j % 3 - 1) * 0.04); m.rotation.z = atan2(last.y - p[1], last.x - p[0]); m.rotation.x = sin(this.clock * 17 + j) * 0.9; last = { x: p[0], y: p[1] }; });
  }

  // a thrower: the hands go where the player's hands are, the còn swings round them on its cord, faster and higher pitched with every turn
  hero(i, G, inp, dt, clock) {
    if (!G) return { ...this.spots[i], arms: 'live' };
    const c = G.p[i], m = this.me[i], s = i ? -1 : 1, x = -s * STAND, shoulder = 1.22 * S, f = c.last, since = f ? G.t - f.t0 : 9; m.since = since; m.hand = c.hand;
    for (const h of ['L', 'R']) { const p = inp?.fine ? inp.fine.at(h, 0) : { x: m[h][0], y: m[h][1] }; m[h][0] = damp(m[h][0], clamp(p.x, -2, 2), 28, dt); m[h][1] = damp(m[h][1], clamp(p.y, -1.6, 1.9), 28, dt); }
    const hand = (h) => [x + m[h][0] * SW, shoulder + m[h][1] * SW, 0.65], at = hand(m.hand), o = this.hand[i], ready = c.cool < 0.25 && G.left > 0, weight = c.weight;
    if (c.hands[m.hand]) { const way = c.hands[m.hand].s; if (abs(way) > 0.6) m.way = sign(way); }
    // the còn goes round its own circle, at the speed its weight gives it; without a whirl it hangs below the hand
    const before = m.spin; m.spin += dt * m.way * (3 + 12 * weight) * (weight > 0.04 ? 1 : 0); if (weight <= 0.04) m.spin = damp(m.spin, Math.round((m.spin + PI / 2) / (2 * PI)) * 2 * PI - PI / 2, 6, dt);
    if (weight > 0.2 && Math.floor(before / (2 * PI)) !== Math.floor(m.spin / (2 * PI))) this.kit.synth((tone, noise) => { noise('bandpass', 260 + weight * 900, 0, 0.22, (0.1 + 0.3 * weight) * (G.solo && i ? 0.3 : 1), 420 + weight * 1500); tone('sine', 180 + weight * 260, 0, 0.14, 0.035 * weight, 240 + weight * 380); });
    const reach = lerp(CORD * 0.75, CORD, weight), bx = at[0] + cos(m.spin) * reach, by = max(0.15, at[1] + sin(m.spin) * reach);
    o.q.visible = o.cord.visible = ready; o.q.position.set(bx, by, at[2]); o.q.rotation.z = m.spin; o.cord.position.set(...at); const dx = bx - at[0], dy = by - at[1]; o.cord.scale.y = hypot(dx, dy); o.cord.rotation.z = atan2(-dx, dy);
    if (ready) { o.past.unshift([bx, by]); o.past.length = min(o.past.length, 14); } else o.past.length = 0; this.streak(o.tail, (j) => (ready && weight > 0.08 ? o.past[j + 1] ?? null : null), o.q.position);
    // the body: whirling, the throw with its follow-through, or waiting
    const thrown = since < 0.7, p = thrown ? form('release', min(1, 0.5 + since * 2.2), { hand: m.hand }) : weight > 0.08 ? form('whirl', ((m.spin / (2 * PI)) % 1 + 1) % 1, { hand: m.hand }) : form('ready', 0); delete p.hands; delete p.tool;
    return { ...p, x, y: 0, z: 0, yaw: s * 0.62, scale: S, hold: { L: hand('L'), R: hand('R') }, look: thrown || (f && !f.done) ? 0.45 : 0.1, joy: f?.done && f.how !== 'miss' && G.t - (f.t0 + f.path.cross.t) < 1 ? 0.8 : 0, ring: false };
  }
  camera(eye, look, G, wide, i) {
    const split = i !== undefined, side = split ? (i ? 1 : -1) : G.solo && wide > 0.25 ? -1 : 0, cx = side * 4.4, d = split ? 16 : 15 + max(0, wide - 0.1) * (G.solo ? 9 : 30);
    eye.set(cx * 1.06, 3.6, d); look.set(cx, split ? 8.4 : 6.4 + wide * 0.4, 0);
  }
  react(e, G) {
    super.react(e, G); const kit = this.kit, own = !G.solo || e.who === 0, vol = own ? 1 : 0.35, ry = ringY(G.t);
    const say = (i, key, x, y) => { if (G.solo && i && innerWidth < innerHeight) return; const s = this.sign[i]; s.t = 0; s.y = y; s.s.material.map = this.words[key]; s.s.material.needsUpdate = true; s.s.position.set(x, y, 0.5); };
    if (e.k === 'throw') {
      const i = e.who, f = e.f, o = this.hand[i]; this.born.set(f, { x: o.q.position.x, y: o.q.position.y, u: G.t - f.t0 }); 
      kit.fx('swish', (0.6 + 0.4 * f.weight) * vol); kit.synth((tone, noise) => noise('bandpass', 700, 0, 0.45, 0.4 * vol, 2600)); kit.puff(o.q.position.x, o.q.position.y, 0, { n: 7, color: '#fff3d0', force: 0.8, up: 0.3, life: 0.35, size: 0.14 });
      if (f.weight < 0.45 && own) say(i, 'weak', f.who ? STAND - 1 : 1 - STAND, 3.6);
    }
    if (e.k === 'result') {
      const i = e.who, f = e.f, s = i ? -1 : 1, x = s * -0.25, col = PLAY[i]; this.trail[i] = f; const y = f.y;
      say(i, e.how !== 'miss' ? e.how : y === null ? 'short' : f.off > 0 ? 'high' : 'low', s * -2.6, e.how === 'miss' ? min(ry - 2, max(3, y ?? 3)) : ry - 2.2 + (i ? -0.5 : 0));
      if (e.how === 'red' || e.how === 'through') {
        this.tear(f.off, -s * 0.15 + (Math.random() - 0.5) * 0.2); this.shook = 0.3; kit.synth((tone, noise) => noise('highpass', 2600, 0, 0.18, 0.5 * vol, 900)); kit.burst(x, y, 0.3, { n: e.how === 'red' ? 40 : 20, color: e.how === 'red' ? '#d4142f' : '#ffd9dd', force: 2.4, up: 1.2, life: 1, size: 0.14 });
        if (e.how === 'red') { kit.burst(0, ry, 0.4, { n: 34, color: COLORS.sun, force: 4, up: 2, life: 1.2, size: 0.16 }); kit.fx('gong', 0.9 * vol); khen(kit.synth, 7, vol); kit.fx('cheer', 1.5 * vol); if (own) { kit.shake(0.4); kit.stop(0.08); kit.slow(0.45, 0.5); kit.toast(vi`Thủng hồng tâm!`, G.solo ? '' : kit.name(i), 'gold'); if (G.solo) kit.photo(vi`Thủng hồng tâm`); } this.folk.cheer(1.6); }
        else { khen(kit.synth, 0, vol); kit.fx('cheer', 0.9 * vol); if (own) kit.shake(0.2); this.folk.cheer(1); }
      } else if (e.how === 'rim') { this.shook = 0; kit.synth((tone, noise) => { tone('triangle', 420, 0, 0.12, 0.4 * vol, 280); noise('bandpass', 1500, 0, 0.05, 0.3 * vol, 700); }); kit.burst(x, y, 0.3, { n: 10, color: col, force: 1.6, up: 0.8, life: 0.5, size: 0.09 }); this.folk.cheer(0.4); }
      else if (own) kit.synth((tone) => tone('sine', 150, 0, 0.2, 0.25 * vol, 70));
    }
    if (e.k === 'wind' && G.t > 1) kit.synth((tone, noise) => noise('lowpass', 500, 0, 1.1, 0.18, 1100));
    if (e.k === 'hurry') { drum(kit.synth, 1); kit.toast(vi`Vòng hạ dần!`, '', 'gold'); }
  }
}
