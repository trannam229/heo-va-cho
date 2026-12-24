import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { World, LENGTH, HALF, trackX, height, slope, place, zones, rng, paint, merge, solid, glow } from './world.js';
import { Hero } from './heroes.js';
import { PoseTracker, clamp } from './pose.js';
import { Camera } from './camera.js';
import { buildCourse } from './course.js';
import * as audio from './audio.js';

const { damp, lerp, smoothstep } = THREE.MathUtils;
const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmt = (n) => Math.round(n).toLocaleString('vi-VN');

/* ---------- renderer ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 0.95;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, 0.1, 5200);
const world = new World(scene);
const composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, cam));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.6, 0.92); composer.addPass(bloom); composer.addPass(new OutputPass());
// quality 2: glow + sharp, 1: no glow, 0: low resolution. Starts modest and only ever steps down.
let quality = matchMedia('(pointer: coarse)').matches ? 1 : 2;
let heroes;
function resize() {
  const w = innerWidth, h = innerHeight, r = Math.min(devicePixelRatio, [0.8, 1.25, 1.5][quality]);
  renderer.setPixelRatio(r); renderer.setSize(w, h, false); composer.setPixelRatio(r); composer.setSize(w, h); bloom.setSize(w * r / 2, h * r / 2);
  cam.aspect = w / h; cam.updateProjectionMatrix(); world.lite.value = quality ? 0 : 1; for (const x of heroes ?? []) x.lite = !quality;
}
addEventListener('resize', resize); resize();

/* ---------- particles ---------- */
class Dust { // soft sprites sized in metres; mist grows as it thins, grains fly and fall
  constructor(n, additive) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3).fill(-9999); this.v = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.s = new Float32Array(n); this.grow = new Float32Array(n); this.life = new Float32Array(n); this.g = new Float32Array(n);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.s, 1));
    this.u = { px: { value: 800 }, tint: { value: new THREE.Color(1, 1, 1) }, shade: { value: additive ? 0 : 1 } };
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: this.u, vertexColors: true,
      vertexShader: 'attribute float size; uniform float px; varying vec4 vC; varying float soft; void main(){ vC=color; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(size*px/max(.3,-m.z),320.); vC.a*=smoothstep(.6,2.2,-m.z); soft=smoothstep(.35,.15,size); }',
      fragmentShader: 'uniform vec3 tint; uniform float shade; varying vec4 vC; varying float soft; void main(){ vec2 q=gl_PointCoord-.5; float d=length(q); float a=smoothstep(.5,mix(0.,.18,soft),d)*vC.a; if(a<.004) discard; vec3 c=vC.rgb*tint*mix(vec3(1.),mix(vec3(.5,.64,.9),vec3(1.22),smoothstep(.3,-.3,q.y+q.x*.6)),shade); gl_FragColor=vec4(c,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
    this.m.frustumCulled = false; scene.add(this.m);
  }
  emit(x, y, z, vx, vy, vz, r, g, b, life, grav = 9, size = 0.1, alpha = 1, grow = 0) { const i = this.i, j = i * 3, k = i * 4; this.i = (i + 1) % this.n; this.p[j] = x; this.p[j + 1] = y; this.p[j + 2] = z; this.v[j] = vx; this.v[j + 1] = vy; this.v[j + 2] = vz; this.c[k] = r; this.c[k + 1] = g; this.c[k + 2] = b; this.c[k + 3] = alpha; this.s[i] = size; this.grow[i] = grow; this.life[i] = life / alpha; this.g[i] = grav; }
  update(dt) {
    const K = Math.exp(-1.3 * dt);
    for (let i = 0; i < this.n; i++) { const a = i * 4 + 3; if (this.c[a] <= 0) continue; const j = i * 3; this.v[j] *= K; this.v[j + 2] *= K; this.v[j + 1] = this.v[j + 1] * K - this.g[i] * dt; this.p[j] += this.v[j] * dt; this.p[j + 1] += this.v[j + 1] * dt; this.p[j + 2] += this.v[j + 2] * dt; this.s[i] += this.grow[i] * dt; this.c[a] = Math.max(0, this.c[a] - dt / this.life[i]); }
    const g = this.m.geometry.attributes; g.position.needsUpdate = g.color.needsUpdate = g.size.needsUpdate = true;
  }
}
const rand = (a) => (Math.random() - 0.5) * 2 * a;
const fill = new THREE.PointLight('#fff1dd', 5, 14, 1.6); scene.add(fill); // travels with the camera so the hero never sinks into shade
const snow = new Dust(2200, false), spark = new Dust(700, true);
const flakes = (() => { // falling snow lives in a box that follows the camera, moved in the shader
  const n = 700, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3).map(() => Math.random()); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, o: { value: 0.8 } },
    vertexShader: 'uniform float t; varying float a; void main(){ vec3 b=vec3(46.,26.,60.); vec3 w=position*b+vec3(sin(t+position.y*40.)*.8+t*1.5,-t*2.4,0.); vec3 q=mod(w-cameraPosition+b*.5,b)-b*.5; vec4 m=viewMatrix*vec4(q+cameraPosition,1.); gl_Position=projectionMatrix*m; a=smoothstep(30.,8.,-m.z)*smoothstep(.5,3.,-m.z); gl_PointSize=min(70./-m.z,14.); }',
    fragmentShader: 'uniform float o; varying float a; void main(){ gl_FragColor=vec4(1.,1.,1.,smoothstep(.5,.15,length(gl_PointCoord-.5))*a*o); }' }));
  m.frustumCulled = false; scene.add(m); return m.material.uniforms;
})();

/* ---------- course objects ---------- */
const PM = solid(), GM = glow(1.4), box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const tube = (r, h, n = 10) => new THREE.CylinderGeometry(r, r, h, n), orb = (r) => new THREE.IcosahedronGeometry(r, 2);
const mesh = (g, m = PM) => { const x = new THREE.Mesh(g, m); x.castShadow = x.receiveShadow = true; return x; };
const BUILD = {
  rock: () => mesh(merge([paint(new THREE.DodecahedronGeometry(1.15), '#5d6280', { s: [1.1, 0.95, 1], t: [0, 0.35, 0], snow: 0.45 }), paint(new THREE.DodecahedronGeometry(0.6), '#6d7290', { t: [1, 0.1, 0.4], snow: 0.45 })])),
  log: () => { const g = [paint(tube(0.42, 16), '#6b4430', { r: [0, 0, Math.PI / 2], t: [0, 0.45, 0], snow: 0.6 })]; for (const x of [-6, -2, 2, 6]) g.push(paint(tube(0.44, 0.5), '#e6335a', { r: [0, 0, Math.PI / 2], t: [x, 0.45, 0] })); for (const s of [-1, 1]) g.push(paint(tube(0.36, 0.06), '#e8c08c', { r: [0, 0, Math.PI / 2], t: [s * 8.02, 0.45, 0] })); return mesh(merge(g)); },
  arch: () => { const g = [paint(tube(0.16, 17), '#b8912f', { r: [0, 0, Math.PI / 2], t: [0, 1.95, 0] })]; for (const s of [-1, 1]) for (const o of [0, 0.35]) g.push(paint(tube(0.14, 3.6), '#8fae4a', { t: [s * (8.2 + o), 1.6, 0] }));
    const col = ['#e6335a', '#ffc52e', '#17a398', '#ffffff', '#26306e']; for (let i = 0; i < 20; i++) g.push(paint(new THREE.ConeGeometry(0.4, 0.62, 3), col[i % 5], { s: [1, 1, 0.15], r: [Math.PI, 0, 0], t: [-7.6 + i * 0.8, 1.55, 0] })); return mesh(merge(g)); },
  ramp: () => { const s = new THREE.Shape([[0, 0], [9, 0], [9, 2.2], [6, 1.05], [3, 0.3]].map((p) => new THREE.Vector2(...p)));
    const g = [paint(new THREE.ExtrudeGeometry(s, { depth: 15, bevelEnabled: false }).translate(0, 0, -7.5).rotateY(Math.PI / 2), '#cfe4ff')];
    for (const x of [-5, 0, 5]) for (const k of [-1, 1]) g.push(paint(box(0.35, 0.08, 1.7), '#ff5a36', { r: [0.32, 0, 0], t: [0, 0, 0] }).rotateY(k * 0.6).translate(x + k * 0.45, 1.02, -5.7));
    for (const x of [-7.6, 7.6]) g.push(paint(tube(0.1, 4), '#e6335a', { t: [x, 2.4, -9] }), paint(box(0.05, 0.7, 1.1), '#ffc52e', { t: [x, 4, -8.4] })); return mesh(merge(g)); },
  buffalo: () => { const c = '#4b4458', g = [paint(orb(1), c, { s: [1.35, 0.85, 0.75], t: [0, 1.35, 0], snow: 0.75 }), paint(orb(0.5), c, { s: [1.2, 0.9, 0.85], t: [1.65, 1.7, 0] }), paint(orb(0.3), '#8a7f96', { s: [0.8, 0.8, 1], t: [2.18, 1.55, 0] }), paint(new THREE.TorusGeometry(0.6, 0.1, 8, 14, 2.6), '#e6dcc8', { r: [0, Math.PI / 2, 0], t: [0, 0, 0] }).rotateX(0.27).translate(1.55, 1.95, 0),
      paint(new THREE.TorusGeometry(0.62, 0.13, 8, 20), '#e6335a', { r: [0, Math.PI / 2, 0], t: [1.1, 1.5, 0] }), paint(new THREE.ConeGeometry(0.75, 0.42, 14), '#e8c777', { t: [1.6, 2.36, 0] }), paint(orb(0.17), '#ffc52e', { t: [1.45, 0.9, 0] })];
    for (const x of [-0.8, 0.8]) for (const z of [-0.35, 0.35]) g.push(paint(tube(0.17, 1.1), c, { t: [x, 0.5, z] })); for (const z of [-0.18, 0.18]) g.push(paint(orb(0.07), '#ffffff', { t: [2.02, 1.85, z * 1.3] })); return mesh(merge(g)); },
  ball: () => mesh(paint(new THREE.IcosahedronGeometry(1.5, 2), '#e9f2ff')),
  lane: () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(3, 46).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff2f4e', transparent: true, opacity: 0.35, depthWrite: false })); return m; },
};
const pool = {}; const take = (k) => { const m = (pool[k] ??= []).pop() ?? BUILD[k](); scene.add(m); return m; }; const give = (k, m) => { scene.remove(m); pool[k].push(m); };
const BELLS = 70, bellMesh = new THREE.InstancedMesh(new THREE.LatheGeometry([[0, 0.42], [0.1, 0.42], [0.2, 0.34], [0.25, 0.08], [0.36, -0.12], [0.36, -0.2], [0, -0.2]].map((p) => new THREE.Vector2(...p)), 16), new THREE.MeshStandardMaterial({ color: '#ffd23a', emissive: '#ffa200', emissiveIntensity: 0.45, roughness: 0.25, metalness: 0.35, side: THREE.DoubleSide }), BELLS);
bellMesh.count = 0; bellMesh.frustumCulled = false; scene.add(bellMesh);
// two grooves pressed into the snow: ribbons whose newest row sits under the skis
const ROWS = 110, groove = [-1, 1].map((side) => {
  const g = new THREE.BufferGeometry(), idx = [], n = ROWS * 2, uv = new Float32Array(n * 2); for (let i = 0; i < ROWS; i++) { uv.set([0, i, 1, i], i * 4); if (i < ROWS - 1) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('ink', new THREE.BufferAttribute(new Float32Array(n), 1)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { zen: { value: new THREE.Color() } }, vertexShader: 'attribute float ink; varying vec2 v; varying float k; void main(){ v=uv; k=ink; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 zen; varying vec2 v; varying float k; void main(){ float x=abs(v.x-.5)*2.; float dip=smoothstep(.62,.2,x), lip=smoothstep(.55,.75,x)*smoothstep(1.,.8,x); float age=1.-v.y/${ROWS}.; gl_FragColor=vec4(mix(zen*.75+.05,zen*2.2+.12,lip),(dip*.5+lip*.4)*k*smoothstep(0.,.35,age));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
  m.frustumCulled = false; scene.add(m); return { m, g, side }; });

/* ---------- state ---------- */
const env = (() => { const g = new THREE.PMREMGenerator(renderer), s = new THREE.Scene(); s.add(world.sky.clone()); const t = g.fromScene(s, 0, 0.1, 1000).texture; g.dispose(); return t; })();
bellMesh.material.envMap = env;
heroes = [new Hero('man', env), new Hero('coc', env)]; heroes.forEach((h, i) => { h.root.visible = h.shadow.visible = i === 0; scene.add(h.root, h.shadow); });
const tracker = new PoseTracker();
let state = 'menu', S, clock = 0, slow = 1, flash = 0, hold = 0, holding = false, count = 0, lost = 0, shake = 0, choice = 0, facing = 1, best = 0;
try { best = +localStorage.getItem('veo-best') || 0; } catch { /* storage blocked */ }
const newPlayer = () => ({ u: 0, vu: 0, a: 0, va: 0, air: false, big: false, crouch: 0, hurt: 0, tumble: 0, trick: null, done: [], cand: null, candT: 0, max: 0, key: { l: 0, r: 0, d: 0 }, jump: false, flick: null });
function reset() {
  S?.items.forEach((o) => o.m && give(o.k, o.m)); S?.balls.forEach((b) => { if (b.m) give('ball', b.m); if (b.lane) give('lane', b.lane); });
  groove.forEach((t) => t.g.attributes.ink.array.fill(0));
  S = { d: 0, v: 0, items: buildCourse(LENGTH, rng((Math.random() * 1e9) | 0)), from: 0, bells: 0, score: 0, streak: 0, mult: 1, tricks: 0, hits: 0, time: 0, balls: [], slide: 0, slideNext: 0, prompt: null, spoken: new Set(), photos: [], zone: '', stepD: 0, top: 0, p: newPlayer(), body: false };
}
const camera = new Camera((people, aspect, t) => { tracker.update(people, aspect, t); drawCam(people, aspect); });

/* ---------- interface ---------- */
const show = (id, on) => { const e = $(id); if (e.hidden === on) e.hidden = !on; };
const text = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
function toast(msg, sub = '', kind = '') { const e = document.createElement('div'); e.className = 'toast ' + kind; const b = document.createElement('b'), s = document.createElement('span'); b.textContent = msg; s.textContent = sub; e.append(b, s); $('toasts').append(e); setTimeout(() => e.remove(), 1500); while ($('toasts').children.length > 1) $('toasts').firstChild.remove(); }
const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
function drawCam() {
  const c = $('cam'), x = c.getContext('2d'), v = camera.video; if (!v.videoWidth) return;
  const w = 320, h = Math.round((320 * v.videoHeight) / v.videoWidth); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  x.save(); x.translate(w, 0); x.scale(-1, 1); x.drawImage(v, 0, 0, w, h); x.restore(); x.fillStyle = 'rgba(28,31,74,.28)'; x.fillRect(0, 0, w, h); x.lineCap = 'round';
  { const b = tracker.body; if (!b.present || !b.lm) return; x.strokeStyle = x.fillStyle = '#ffc52e'; x.lineWidth = 7; const q = (n) => [b.lm[n].x * h, b.lm[n].y * h];
    for (const [m, n] of BONES) if (b.lm[m].v > 0.4 && b.lm[n].v > 0.4) { x.beginPath(); x.moveTo(...q(m)); x.lineTo(...q(n)); x.stroke(); }
    x.beginPath(); x.arc(...q(0), 13, 0, 7); x.fill(); }
}
const say = audio.say;

function setState(s) {
  state = s; document.body.dataset.state = s;
  show('menu', s === 'menu'); show('lobby', s === 'lobby'); show('hud', ['count', 'run', 'finish'].includes(s)); show('results', s === 'results'); show('camBox', camera.on && s !== 'menu'); show('countdown', s === 'count'); show('paused', false); show('prompt', false); show('poses', false);
  audio.mood.drums = s === 'run' || s === 'finish' ? 1 : 0; if (s !== 'run') audio.mood.rush = 0;
}
let paused = false;
function pause(on, why = '') { if (on === paused) return; paused = on; show('paused', on); text('pauseWhy', why); audio.sleep(on); if (!on) { last = performance.now(); } }

async function openCamera() {
  audio.start(); wake(); $('camBtn').disabled = true; text('camMsg', 'Đang xin quyền camera…');
  try { await camera.open(); text('camMsg', ''); tracker.calibrating = true; hold = 0; setState('lobby'); }
  catch (e) {
    text('camMsg', { NotAllowedError: 'Trình duyệt đang chặn camera. Cho phép camera ở thanh địa chỉ rồi bấm lại, hoặc chơi bằng phím.', NotFoundError: 'Không tìm thấy camera. Bạn có thể chơi bằng phím hoặc chạm.', NotReadableError: 'Camera đang được ứng dụng khác dùng. Đóng ứng dụng đó rồi thử lại.', Insecure: 'Camera chỉ chạy trên localhost hoặc HTTPS. Mở lại trang bằng địa chỉ https://' }[e.name] || 'Không mở được camera. Bạn có thể chơi bằng phím hoặc chạm.');
  }
  $('camBtn').disabled = false;
}
let lock; async function wake() { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* optional */ } }

function begin() {
  reset(); S.body = camera.on; tracker.calibrating = true; count = 3.99; setState('count'); world.update(0, cam, clock, true);
}

/* ---------- keyboard and touch ---------- */
const KEYS = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', ' ': 'u', a: 'l', d: 'r', w: 'u', s: 'd' };
function press(p, k, on) {
  if (k === 'u') { if (on) p.jump = true; } else p.key[k] = on ? 1 : 0;
  if (on && p.air) p.flick = { u: 'up', d: 'tuck', l: 'wide', r: 'one' }[k];
}
for (const [ev, on] of [['keydown', true], ['keyup', false]]) addEventListener(ev, (e) => {
  if (e.key === 'Escape' && on && state === 'run') return pause(!paused, 'Đang tạm dừng');
  if (!S || S.body || !['run', 'count'].includes(state) || e.repeat) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (KEYS[k]) { if (e.target.tagName !== 'BUTTON' || k !== ' ') e.preventDefault(); press(S.p, KEYS[k], on); }
});
let touch = null;
$('scene').addEventListener('pointerdown', (e) => { if (state === 'run' && !S.body) { touch = { id: e.pointerId, x: e.clientX, y: e.clientY, used: false }; $('scene').setPointerCapture(e.pointerId); } });
$('scene').addEventListener('pointermove', (e) => { if (!touch || e.pointerId !== touch.id) return; const p = S.p, dx = e.clientX - touch.x, dy = e.clientY - touch.y; p.drag = clamp(dx / (innerWidth * 0.22), -1, 1);
  if (!touch.used && Math.max(Math.abs(dy), p.air ? Math.abs(dx) : 0) > 46) { touch.used = true; if (Math.abs(dy) > Math.abs(dx)) { if (dy < 0) press(p, 'u', true); else press(p, 'd', true); } else if (p.air) p.flick = dx < 0 ? 'wide' : 'one'; } });
for (const ev of ['pointerup', 'pointercancel']) $('scene').addEventListener(ev, () => { if (touch) { S.p.key.d = 0; S.p.drag = undefined; touch = null; } });

/* ---------- players ---------- */
const lift = (d) => { for (let i = S.from; i < S.items.length; i++) { const o = S.items[i]; if (o.d > d) break; if (o.k === 'ramp' && d < o.d + 9) { const x = (d - o.d) / 9; return 2.2 * x * x; } } return 0; };
const ahead = (k, max) => { for (let i = S.from; i < S.items.length; i++) { const o = S.items[i], g = o.d - S.d; if (g > max) return null; if (g > -1 && k.includes(o.k)) return o; } return null; };

function control(p, dt) {
  let target = p.u, duck = 0, jump = false, pose = null;
  if (S.body) {
    const b = tracker.body; target = b.steer * 7; duck = b.crouch; if (b.duck) duck = Math.max(duck, 0.75); jump = b.takeJump(); pose = b.pose;
  } else {
    const k = p.drag !== undefined ? p.drag : p.key.r - p.key.l; target = clamp(p.u + k * 5, -HALF, HALF); duck = p.key.d; jump = p.jump; p.jump = false;
    if (p.flick) { pose = p.flick; p.candT = 1; }
  }
  if (p.tumble > 0) { duck = 0; jump = false; }
  target = clamp(target, -HALF, HALF); const grip = p.air ? 0.55 : 1;
  p.vu = damp(p.vu, clamp((target - p.u) * 5.5, -13, 13) * grip, 9, dt); p.u = clamp(p.u + p.vu * dt, -HALF - 0.4, HALF + 0.4); p.crouch = p.air ? duck * 0.6 : duck;

  const g = lift(S.d);
  if (!p.air) {
    if (p.wasRamp && g === 0) { launch(p, jump || p.pre > 0); } else { p.a = g; if (jump) { if (g > 0) p.pre = 0.5; else { p.air = true; p.big = false; p.va = 7.6; audio.fx('jump'); puff(p, 8); } } }
    p.wasRamp = g > 0; p.pre = Math.max(0, (p.pre || 0) - dt);
  } else {
    p.va -= (p.big ? 15 : 21) * dt; p.a += p.va * dt; p.max = Math.max(p.max, p.a);
    if (p.a <= g && p.va < 0) land(p, g);
  }
  if (p.big && p.air) trick(p, pose, dt); p.flick = null;
  p.hurt = Math.max(0, p.hurt - dt); p.tumble = Math.max(0, p.tumble - dt / 0.85);
}
function launch(p, boosted) { p.air = p.big = true; p.a = 2.2; p.va = boosted ? 14.8 : 12.6; p.done = []; p.trick = null; p.cand = null; p.candT = 0; p.max = 0; p.wasRamp = false; p.pre = 0; puff(p, 20); audio.fx('launch'); if (boosted) toast('Bật đúng mép!', '+100', 'gold'), (S.score += 100); }
const TRICK = { up: ['Lộn ngược', 400], wide: ['Đại bàng xoay', 350], one: ['Siêu tốc bay ngang', 300], tuck: ['Cuộn tròn', 350] };
function trick(p, pose, dt) {
  if (p.trick) { p.trick.k += dt / 0.75; if (p.trick.k > 0.45 && !p.trick.shot) { p.trick.shot = true; S.wantShot = p; } if (p.trick.k >= 1) p.trick = null; return; }
  if (pose !== p.cand) { p.cand = pose; if (p.candT < 1) p.candT = 0; } p.candT += dt / slow;
  const left = (p.va + Math.sqrt(Math.max(0, p.va * p.va + 30 * p.a))) / 15;
  if (!pose || p.candT < 0.1 || p.done.includes(pose) || left < 0.5) return;
  p.trick = { pose, k: 0, shot: false }; p.done.push(pose); p.candT = 0;
  const [name, pts] = TRICK[pose], n = p.done.length, got = pts * n * S.mult;
  S.score += got; S.tricks++; toast(name, `+${fmt(got)}${n > 1 ? `  chuỗi ${n}` : ''}`, 'gold'); audio.fx('trick', n - 1); burst(p, 26);
}
function land(p, g) {
  p.air = false; p.a = g; p.va = 0; const big = p.big; p.big = false; p.trick = null; puff(p, big ? 46 : 14);
  audio.fx('land'); if (big) { shake = calm ? 0 : 0.5; if (p.done.length > 1) toast('Tiếp đất đẹp!', `${p.done.length} tuyệt chiêu`); }
}
const tmpC = new THREE.Color(), at = new THREE.Vector3(), tmp = new THREE.Vector3();
function puff(p, n) { place(at, S.d, p.u, p.a); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, q = 1 + Math.random() * 5; snow.emit(at.x + rand(0.4), at.y + 0.1, at.z, Math.cos(a) * q, 1 + Math.random() * 4.5, -S.v * 0.55 + Math.sin(a) * q, 1, 1, 1, 0.5 + Math.random() * 0.6, 9, 0.05 + Math.random() * 0.09); if (i % 3 === 0) snow.emit(at.x + rand(0.6), at.y + 0.3, at.z, Math.cos(a) * q * 0.6, 0.6 + Math.random() * 1.6, -S.v * 0.6 + Math.sin(a) * q * 0.6, 1, 1, 1, 0.9 + Math.random() * 0.6, 0.6, 0.5, 0.4, 2.2); } }
function burst(p, n) { place(at, S.d, p.u, p.a + 1); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = 3 + Math.random() * 5; spark.emit(at.x, at.y, at.z, Math.cos(a) * r, Math.sin(a) * r, -S.v, 1, 0.55 + Math.random() * 0.35, 0.15, 0.7, 5, 0.22); } }
// powder thrown by the skis: a low rooster tail that swells into a wall on hard turns
function plume(p, dt) {
  if (p.air || S.v < 4) return; const turn = clamp(Math.abs(p.vu) / 9, 0, 1), side = -Math.sign(p.vu) || 1, k = S.v / 22, many = (n) => Math.floor(n * dt * 60 + Math.random());
  for (let i = many(4 + 24 * turn); i > 0; i--) { place(at, S.d + rand(0.7) - 0.2, p.u + side * 0.2 + rand(0.15), p.a); const o = (0.5 + Math.random()) * (1 + 5.5 * turn) * k; snow.emit(at.x, at.y + 0.04, at.z, side * o + rand(0.8), (0.9 + Math.random() * (1.4 + 5.4 * turn)) * k, -S.v * (0.62 + Math.random() * 0.36), 0.97, 0.985, 1, 0.4 + Math.random() * 0.6, 9, 0.035 + Math.random() ** 4 * 0.15); }
  for (let i = many(0.5 + 2.2 * turn); i > 0; i--) { place(at, S.d - 0.7 + rand(0.4), p.u + side * 0.25, p.a); snow.emit(at.x, at.y + 0.12, at.z, side * (0.4 + 3.2 * turn * Math.random()) + rand(0.5), 0.5 + 1.8 * turn * Math.random(), -S.v * 0.8, 0.93, 0.96, 1, 0.5 + Math.random() * 0.5, 0.8, 0.3 + 0.35 * turn, 0.2 + 0.4 * turn, 1.3 + 1.5 * turn); }
}
function crash(p) {
  if (p.hurt > 0) return; p.hurt = 1.9; p.tumble = 1; puff(p, 40); audio.fx('crash');
  { S.v *= 0.45; S.hits++; S.streak = 0; S.mult = 1; shake = calm ? 0 : 0.8; const k = Math.min(5, S.bells); S.bells -= k; toast('Ngã rồi!', k ? `rơi ${k} chuông` : 'đứng dậy nào', 'bad'); }
}

/* ---------- run ---------- */
const NAMES = [['ridge', 'Đỉnh Fansipan'], ['forest', 'Rừng trúc'], ['terrace', 'Ruộng bậc thang'], ['village', 'Bản đêm Sa Pa']];
const CUE = { log: ['Nhảy!', 'jump'], arch: ['Cúi xuống!', 'duck'], ramp: ['Sẵn sàng bay!', 'jump'] };
function items(dt) {
  while (S.from < S.items.length && S.items[S.from].d < S.d - 22) { const o = S.items[S.from++]; if (o.m) { give(o.k, o.m); o.m = null; } }
  const M = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(tmp.set(0, 1, 0), clock * 3), one = new THREE.Vector3(1, 1, 1); let nb = 0;
  for (let i = S.from; i < S.items.length; i++) {
    const o = S.items[i], gap = o.d - S.d; if (gap > 230) break;
    if (o.k === 'bell') {
      if (o.got) continue;
      const p = S.p; if (Math.abs(gap) < 1.3 && Math.abs(p.u - o.u) < 1.35 && Math.abs(p.a - o.h) < 2.1) {
        o.got = true; S.bells++; S.streak++; const m = Math.min(5, 1 + Math.floor(S.streak / 15)); if (m > S.mult) { S.mult = m; toast(`Nhân ${m}!`, `${S.streak} chuông liền`, 'gold'); } S.score += 10 * S.mult; audio.fx('bell', S.streak % 10);
        place(at, o.d, o.u, o.h + 1); for (let k = 0; k < 6; k++) spark.emit(at.x, at.y, at.z, (Math.random() - 0.5) * 6, Math.random() * 5, -S.v * 0.9, 1, 0.7, 0.2, 0.45, 6, 0.2); }
      if (!o.got && nb < BELLS && gap > -4 && gap < 130) { place(at, o.d, o.u, o.h + 0.95 + Math.sin(clock * 4 + o.d) * 0.08); bellMesh.setMatrixAt(nb++, M.compose(at, q, one)); }
      continue;
    }
    if (o.k === 'slide') { if (gap < 0 && !o.done) { o.done = true; S.slide = 10; S.slideNext = 1.2; toast('Tuyết lở!', 'Né vệt đỏ trên tuyết', 'bad'); say('Tuyết lở! Né vệt đỏ!'); audio.fx('rumble'); } continue; }
    if (!o.m) { o.m = take(o.k); place(o.m.position, o.d, o.u ?? 0, o.k === 'ramp' ? -0.15 : 0); o.m.rotation.set(o.k === 'ramp' ? Math.atan(slope(o.d + 4)) : 0, o.k === 'rock' ? o.d : 0, 0); }
    if (o.k === 'buffalo') { if (gap < 75) { if (!o.moo) { o.moo = true; audio.fx('moo'); } o.x = (o.x ?? 0) + dt * 2.6 * o.dir; } o.now = clamp(o.u + (o.x ?? 0), -8, 8); place(o.m.position, o.d, o.now, Math.abs(Math.sin(clock * 5)) * 0.08); o.m.rotation.y = o.dir > 0 ? 0 : Math.PI; }
    { const p = S.p;
      if (o.k === 'rock' || o.k === 'buffalo') { const r = o.k === 'rock' ? 1.35 : 2, x = o.now ?? o.u; if (Math.abs(gap) < 1.1 && Math.abs(p.u - x) < r && p.a < 1.5) crash(p); }
      if (o.k === 'log' || o.k === 'arch') { // forgiving window: a body needs time, and a camera adds a little more
        const ok = (o.ok ??= [0]); if (gap < 2.6 && gap > -2.4) { if (o.k === 'log' ? p.a > 0.4 : p.crouch > 0.42 && p.a < 1) ok[0] = 1; }
        else if (gap <= -2.4 && !ok[0]) { ok[0] = 2; if (gap > -9) crash(p); } else if (gap <= -2.4 && ok[0] === 1) { ok[0] = 3; { S.score += 50 * S.mult; if (o.k === 'arch') audio.fx('duck'); toast(['Chuẩn!', 'Tuyệt!', 'Mượt quá!'][i % 3], `+${50 * S.mult}`); } }
      }
    }
  }
  bellMesh.count = nb; bellMesh.instanceMatrix.needsUpdate = true;

  const c = ahead(['log', 'arch', 'ramp'], S.v * 2.1);
  if (c && !S.p.air) { const [t, ic] = CUE[c.k], left = clamp((c.d + (c.k === 'ramp' ? 8 : 0) - S.d) / S.v, 0, 2.1); show('prompt', true); text('promptText', t); $('promptUse').setAttribute('href', '#p-' + ic); $('prompt').style.setProperty('--k', 1 - left / 2.1); $('prompt').classList.toggle('now', left < 0.55); if (!S.spoken.has(c)) { S.spoken.add(c); say(t); } }
  else show('prompt', false);
}
function snowballs(dt) {
  if (S.slide > 0) { S.slide -= dt; S.slideNext -= dt; shake = Math.max(shake, calm ? 0 : 0.12); audio.mood.rush = 1;
    if (S.slideNext <= 0 && S.slide > 1.5) { S.slideNext = 1.25; const b = { u: clamp(S.p.u, -6, 6), d: S.d - 60, wait: 1.15, lane: take('lane') }; S.balls.push(b); audio.fx('rumble'); }
    if (S.slide <= 0) { audio.mood.rush = 0; S.score += 300; toast('Thoát tuyết lở!', '+300', 'gold'); say('Thoát rồi!'); }
    for (let i = 0; i < 2; i++) { place(at, S.d - 7, (Math.random() - 0.5) * 24, Math.random() * 4); snow.emit(at.x, at.y, at.z, 0, 2, -S.v * 1.7, 1, 1, 1, 1.1, 1, 1.4, 0.4, 2.5); }
  }
  S.balls = S.balls.filter((b) => {
    b.wait -= dt; if (b.lane) { place(b.lane.position, S.d + 14, b.u, 0.28); b.lane.rotation.x = Math.atan(slope(S.d + 14)); b.lane.rotation.y = -Math.atan((trackX(S.d + 24) - trackX(S.d + 4)) / 20); b.lane.material.opacity = 0.32 + 0.12 * Math.sin(clock * 9); }
    if (b.wait < 0) { if (!b.m) { b.m = take('ball'); b.d = S.d - 9; } b.d += (S.v + 17) * dt; place(b.m.position, b.d, b.u, 1.35); b.m.rotation.x -= dt * 14; if (b.lane && b.d > S.d + 6) { give('lane', b.lane); b.lane = null; }
      if (Math.abs(b.d - S.d) < 1.8 && Math.abs(S.p.u - b.u) < 1.95 && S.p.a < 2.4) crash(S.p);
      snow.emit(b.m.position.x + (Math.random() - 0.5) * 2, b.m.position.y - 1, b.m.position.z, 0, 2, -S.v * 0.6, 1, 1, 1, 0.8, 2, 0.6, 0.5, 2); if (b.d > S.d + 95) { give('ball', b.m); return false; } }
    return true;
  });
}

function run(real) {
  const P = S.p;
  if (S.body) { const gone = !tracker.body.present; lost = gone ? lost + real : 0; $('camBox').classList.toggle('lost', gone);
    if (lost > 1.6) { show('stepIn', true); if (S.v > 0) return; } else show('stepIn', false); }
  const flying = P.big && P.air && P.a > 1.8 && P.va > -11.5; slow = damp(slow, flying ? 0.5 : 1, 7, real); const dt = real * slow;
  S.time += real; const p = S.d / LENGTH, tuck = P.air ? 0 : P.crouch;
  S.v = damp(S.v, 19 + 6 * p + tuck * 5 + (S.slide > 0 ? 2 : 0), 0.9, dt); S.d += S.v * dt; S.score += S.v * dt * 0.5; S.top = Math.max(S.top, S.v);
  control(P, dt);   items(dt); snowballs(dt); trails();
  plume(P, dt);
  const z = zones(S.d), name = NAMES.reduce((a, b) => (z[b[0]] > z[a[0]] ? b : a)); if (S.zone !== name[1]) { S.zone = name[1]; text('zone', name[1]); $('zone').getAnimations().forEach((a) => { a.cancel(); a.play(); }); } audio.mood.night = z.village > 0.5 ? 1 : 0;
  show('poses', P.big && P.air); $('poses').dataset.done = P.done.join(' ');
  audio.ride(S.v, P.vu / 9, P.air);
  text('bells', fmt(S.bells)); text('score', fmt(S.score)); text('mult', '×' + S.mult); text('alt', fmt(lerp(3147, 1500, p)) + ' m'); text('speed', Math.round(S.v * 3.6) + ' km/h'); $('bar').style.setProperty('--p', clamp(p, 0, 1));
  if (S.d >= LENGTH) finish();
}
function trails() {
  const p = S.p, fresh = S.d - S.stepD > 0.55; if (fresh) S.stepD = S.d; const down = p.air || p.a > 0.01 ? 0 : 1, wide = 0.085 + 0.05 * clamp(Math.abs(p.vu) / 9, 0, 1);
  for (const { m, g, side } of groove) { const P = g.attributes.position, K = g.attributes.ink; if (fresh) { P.array.copyWithin(6, 0, P.array.length - 6); K.array.copyWithin(2, 0, K.array.length - 2); }
    for (const e of [0, 1]) { place(at, S.d - 0.6, p.u - p.vu * 0.03 + side * 0.18 + (e ? wide : -wide), 0.045); P.setXYZ(e, at.x, at.y, at.z); K.setX(e, down); } P.needsUpdate = K.needsUpdate = true; m.material.uniforms.zen.value.copy(world.sky.material.uniforms.amb.value).multiplyScalar(0.42); }
}

/* ---------- finish and postcard ---------- */
function finish() {
  setState('finish'); S.end = 0; S.boom = 0; slow = 1; show('stepIn', false); audio.fx('win'); say('Về đích rồi! Giỏi quá!'); toast('Về đích!', 'Chào mừng đến Sa Pa', 'gold'); tracker.calibrating = true;
}
function firework() {
  place(at, S.d + 45 + Math.random() * 30, (Math.random() - 0.5) * 60, 20 + Math.random() * 14); const c = [[1, 0.25, 0.35], [1, 0.75, 0.2], [0.25, 0.9, 0.8], [1, 0.55, 0.85]][(Math.random() * 4) | 0];
  for (let i = 0; i < 80; i++) { const y = Math.random() * 2 - 1, a = Math.random() * 6.28, r = Math.sqrt(1 - y * y), s = 13 + Math.random() * 3; spark.emit(at.x, at.y, at.z, Math.cos(a) * r * s, y * s, Math.sin(a) * r * s, ...c, 1.7, 4, 0.75); } audio.fx('boom');
}
function shot(p) { // same instant, both sides: the hero in the air and you in front of the camera
  const g = document.createElement('canvas'), src = renderer.domElement, w = 880, h = 660, k = Math.max(w / src.width, h / src.height); g.width = w; g.height = h; g.getContext('2d').drawImage(src, (w - src.width * k) / 2, (h - src.height * k) / 2, src.width * k, src.height * k);
  let me = null; const v = camera.video; if (S.body && v.videoWidth) { me = document.createElement('canvas'); me.width = 360; me.height = 360; const s = Math.min(v.videoWidth, v.videoHeight), x = me.getContext('2d'); x.translate(360, 0); x.scale(-1, 1); x.drawImage(v, (v.videoWidth - s) / 2, (v.videoHeight - s) / 2, s, s, 0, 0, 360, 360); }
  S.photos.push({ g, me, name: p.done.length ? TRICK[p.done.at(-1)][0] : 'Về đích Sa Pa', n: p.done.length }); S.photos.sort((a, b) => b.n - a.n); S.photos.length = Math.min(3, S.photos.length);
}
async function postcard() {
  await document.fonts.load('80px Bungee', 'VÈO').catch(() => {}); const c = $('card'), x = c.getContext('2d'), W = (c.width = 1080), H = (c.height = 1350); x.fillStyle = '#1c1f4a'; x.fillRect(0, 0, W, H);
  const zig = (y, col, s) => { x.fillStyle = col; for (let i = 0; i < W / 45; i++) { x.beginPath(); x.moveTo(i * 45, y); x.lineTo(i * 45 + 22.5, y + 24 * s); x.lineTo(i * 45 + 45, y); x.fill(); } }; zig(0, '#e6335a', 1); zig(28, '#ffc52e', 1); zig(H, '#e6335a', -1); zig(H - 28, '#ffc52e', -1);
  const ph = S.photos[0], framed = (im, cx, cy, w, h, r) => { x.save(); x.translate(cx, cy); x.rotate(r); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 30; x.shadowOffsetY = 12; x.fillStyle = '#fff'; x.fillRect(-w / 2 - 18, -h / 2 - 18, w + 36, h + 36); x.shadowColor = 'transparent'; x.drawImage(im, -w / 2, -h / 2, w, h); x.restore(); };
  x.textAlign = 'center'; x.fillStyle = '#ffc52e'; x.font = '150px Bungee, sans-serif'; x.fillText('VÈO!', W / 2, 218);
  if (ph) { framed(ph.g, W / 2, 610, 880, 660, -0.02); if (ph.me) framed(ph.me, 850, 900, 290, 290, 0.09); }
  x.fillStyle = '#fff'; x.textAlign = 'left'; x.font = '700 44px "Be Vietnam Pro", sans-serif'; x.fillText(ph ? ph.name : 'Fansipan → Sa Pa', 90, 1030); x.font = '500 32px "Be Vietnam Pro", sans-serif'; x.fillStyle = '#b9c4ff'; x.fillText('Fansipan 3.147 m → Sa Pa 1.500 m', 90, 1080);
  [[fmt(S.score), 'điểm'], [fmt(S.bells), 'chuông'], [fmt(S.tricks), 'tuyệt chiêu']].forEach(([a, b], i) => { x.fillStyle = '#ffc52e'; x.font = '68px Bungee, sans-serif'; x.fillText(a, 90 + i * 330, 1195); x.fillStyle = '#fff'; x.font = '500 30px "Be Vietnam Pro", sans-serif'; x.fillText(b, 90 + i * 330, 1240); });
}
function results() {
  setState('results'); show('ring2', S.body); hold = 0; const s = Math.round(S.score), stars = 1 + (s > 5000) + (s > 9000), rec = s > best; if (rec) { best = s; try { localStorage.setItem('veo-best', s); } catch { /* storage blocked */ } }
  text('rScore', fmt(s)); text('rBells', fmt(S.bells)); text('rTricks', fmt(S.tricks)); text('rHits', fmt(S.hits)); text('rTop', Math.round(S.top * 3.6) + ' km/h'); text('rBest', rec ? 'Kỷ lục mới!' : 'Kỷ lục: ' + fmt(best)); $('stars').dataset.n = stars; $('stars').setAttribute('aria-label', `${stars} trên 3 sao`); text('rHint', S.body ? 'Giơ hai tay lên để trượt lại' : ''); postcard();
}
$('save').onclick = () => $('card').toBlob(async (b) => {
  const f = new File([b], 'veo-fansipan.png', { type: 'image/png' }); if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
});

/* ---------- drawing each frame ---------- */
const eye = new THREE.Vector3(0, 3, -6), look = new THREE.Vector3(0, 1, 0); let swing = 0, snap = true, roll = 0; const shift = { x: 0, y: 0 };
function drawHero(dt) {
  const front = ['menu', 'lobby'].includes(state) || (state === 'finish' && S.end > 1.2) || state === 'results'; facing = damp(facing, front ? 1 : 0, 4, dt);
  heroes.forEach((h, i) => { h.root.visible = h.shadow.visible = i === choice; });
  const h = heroes[choice], p = S.p, b = tracker.body, idle = ['menu', 'lobby', 'results'].includes(state), live = camera.on && b.present && (S.body || state === 'lobby');
  place(h.root.position, S.d, p.u, p.a); h.shadow.position.set(h.root.position.x, height(S.d, p.u) + lift(S.d) + 0.06, h.root.position.z);
  const yaw = -Math.atan(p.vu / Math.max(9, S.v)) * 0.95 - Math.atan((trackX(S.d + 2) - trackX(S.d - 2)) / 4);
  h.animate(dt, clock, { arms: live && !p.tumble ? b.arms : null, facing: facing > 0.5, crouch: idle && live ? b.crouch : p.crouch, lean: idle ? (live ? -b.steer * 0.6 : 0) : p.vu / 8, yaw: yaw * (1 - facing) + facing * 0.02, pitch: Math.atan(slope(S.d)) * (p.air ? 0.4 : 1), speed: S.v, air: p.air, trick: p.trick, tumble: p.tumble, height: p.a - lift(S.d), wedge: state === 'finish' && S.v > 1 ? 0.22 : 0, cheer: (state === 'finish' && S.end > 1.4 && !live) || (state === 'results' && !live), look: idle ? -0.05 : 0 });
  if (p.hurt > 0 && p.tumble === 0 && Math.sin(clock * 28) > 0.3) h.root.visible = false;
}
function drawCamera(dt) {
  const wide = clamp(1.25 - cam.aspect, 0, 0.8), p = S.p, focus = p.u, a = p.a, front = ['menu', 'lobby', 'results'].includes(state) || (state === 'finish' && S.end > 1);
  const d = S.d, e = new THREE.Vector3(), l = new THREE.Vector3();
  if (front) { const r = 3.9 + wide * 2.7; e.set(trackX(d) + 0.5 + Math.sin(clock * 0.25) * 0.35, height(d + r, 0) + 0.95, -d - r); l.set(trackX(d), height(d, 0) + 0.98, -d);
    if (state === 'finish') { e.y += 0.6; l.y += 0.9; } }
  else { const big = p.big && p.air && !calm; swing = damp(swing, big ? 0.75 : 0, 2.6, dt); const r = 4.7 + wide * 2.6 + (big ? 1.6 : 0) + clamp(S.v - 19, 0, 10) * 0.07, up = 1.5 + wide * 1.2; const fx = trackX(d) + focus * 0.96, fy = height(d, 0) + a * 0.72;
    e.set(lerp(trackX(d - r) + focus * (0.9 + 0.12 * wide), fx + r, Math.sin(swing) * 0.62), Math.max(fy + up - swing * 1.2, height(d - r, focus * 0.9) + 1.5), -d + r * Math.cos(swing)); l.set(lerp(fx, trackX(d + 12) + focus * (0.7 + 0.37 * wide), 0.4 * (1 - swing)), fy + a * 0.22 + 0.95 - 0.55 * (1 - swing), -d - 5 * (1 - swing)); }
  if (snap) { eye.copy(e); look.copy(l); snap = false; } else { const fast = state === 'run' ? 16 : 2.6, z = eye.z, zl = look.z; eye.x = damp(eye.x, e.x, state === 'run' ? 7 + wide * 45 : fast, dt); eye.y = damp(eye.y, e.y, state === 'run' ? 9 : fast, dt); eye.z = damp(z, e.z, state === 'run' ? 30 : fast, dt); look.x = damp(look.x, l.x, state === 'run' ? 8 + wide * 45 : fast, dt); look.y = damp(look.y, l.y, state === 'run' ? 9 : fast, dt); look.z = damp(zl, l.z, state === 'run' ? 30 : fast, dt); }
  shake = Math.max(0, shake - dt * 1.6); cam.position.copy(eye); if (shake) { cam.position.x += (Math.random() - 0.5) * shake * 0.35; cam.position.y += (Math.random() - 0.5) * shake * 0.35; }
  // keep the heroes in the part of the screen the open panel leaves free
  const box = { menu: 'menu', lobby: 'lobby', results: 'results' }[state], W = innerWidth, HH = innerHeight; let ox = 0, oy = 0;
  if (box) { const b = $(box).getBoundingClientRect(); if (b.width < W * 0.8 && box !== 'lobby') ox = -b.right / 2; else if (b.top > HH * 0.2) oy = (HH - b.top) / 2; }
  shift.x = damp(shift.x, ox, 4, dt); shift.y = damp(shift.y, oy, 4, dt); if (Math.abs(shift.x) + Math.abs(shift.y) > 0.5) cam.setViewOffset(W, HH, shift.x, shift.y, W, HH); else if (cam.view?.enabled) cam.clearViewOffset();
  fill.position.set(cam.position.x + 0.8, cam.position.y + 1.2, cam.position.z); fill.intensity = front ? 9 : 5;
  cam.lookAt(look); roll = damp(roll, state === 'run' && !calm ? -clamp(p.vu / 9, -1, 1) * 0.055 : 0, 4, dt); cam.rotateZ(roll); const f = (cam.aspect < 1 ? 68 : 56) + (state === 'run' ? clamp(S.v - 17, 0, 12) * 1.1 : 0); if (Math.abs(cam.fov - f) > 0.05) { cam.fov = damp(cam.fov, f, 3, dt); cam.updateProjectionMatrix(); }
}
function lobby(dt) {
  const b = tracker.body, up = b.present && b.handsUp;
  if (state === 'lobby') text('lobbyMsg', camera.error ? 'Không tải được bộ nhận diện. Kiểm tra mạng rồi tải lại trang.' : !camera.ready ? `Đang tải bộ nhận diện… ${Math.round(camera.progress * 100)}%` : !b.present ? 'Lùi lại để camera thấy đầu, vai và hai tay' : `Bạn là ${heroes[choice].name}. Giơ hai tay để xuất phát`);
  hold = clamp(hold + (up ? dt / 1.1 : -dt * 2), 0, 1); for (const id of ['ring', 'ring2']) $(id).style.setProperty('--k', hold); if (hold >= 1) { hold = 0; audio.fx('go'); begin(); }
}

let ema = 16, slowFor = 0, last = performance.now(), acc = 0;
function frame(now, forced) {
  const raw = (now - last) / 1000; if (!forced && raw < 1 / 63) return; last = now; const dt = Math.min(raw, 0.05); if (paused) return;
  clock += dt; camera.tick(now);
  if (state === 'lobby' || (state === 'results' && S.body)) lobby(dt);
  if (state === 'count') { const n = Math.floor(count); count -= dt; const m = Math.floor(count); if (m !== n) { if (m > 0) { audio.fx('tick'); say(['', 'Một', 'Hai', 'Ba'][m]); } } text('countdown', m > 0 ? String(m) : 'VÈO!'); if (count < 0.99 && !S.gone) { S.gone = true; audio.fx('go'); say('Vèo!'); } if (count <= 0.5) { tracker.calibrating = false; tracker.body.takeJump(); setState('run'); S.v = 9; } }
  if (state === 'run') run(dt);
  if (state === 'finish') { S.end += dt; S.v = damp(S.v, 0, 1.5, dt); if (S.v < 0.4) S.v = 0; S.d += S.v * dt; { const p = S.p; p.vu = damp(p.vu, -p.u * 2, 6, dt); p.u += p.vu * dt; p.crouch = 0; p.tumble = 0; if (p.air) { p.va -= 18 * dt; p.a += p.va * dt; if (p.a <= 0) land(p, 0); } plume(p, dt); } S.boom -= dt; audio.ride(S.v, 0, false); if (S.boom < 0) { S.boom = 0.65; firework(); } if (S.end > 3.5 && !S.photos.length && !S.wantShot) { S.p.done = []; S.wantShot = S.p; } if (S.end > 6) results(); }
  if (state === 'results') { S.boom -= dt; if (S.boom < 0) { S.boom = 1.6; firework(); } }
  drawHero(dt); drawCamera(dt); world.update(S.d, cam, clock); snow.update(dt); spark.update(dt); flakes.t.value = clock; const z = zones(S.d); flakes.o.value = z.ridge * 0.35 + z.forest * 0.9 + z.terrace * 0.45 + z.village * 0.8;
  const lit = world.sky.material.uniforms; snow.u.tint.value.copy(lit.sunC.value).multiplyScalar(lit.sunI.value * 0.13).add(tmpC.copy(lit.amb.value).multiplyScalar(0.3)); snow.u.px.value = spark.u.px.value = renderer.domElement.height / (2 * Math.tan((cam.fov * Math.PI) / 360));
  if (quality === 2) { bloom.enabled = z.village > 0.02 || state === 'finish'; bloom.strength = 0.6 * z.village; composer.render(); } else renderer.render(scene, cam);
  if (S.wantShot) { shot(S.wantShot); S.wantShot = null; }
  if (!forced && document.visibilityState === 'visible') { ema = ema * 0.96 + raw * 1000 * 0.04; slowFor = ema > 25 ? slowFor + raw : 0; if (slowFor > 2.5 && quality > 0) { quality--; slowFor = 0; ema = 16; resize(); } }
}

/* ---------- wiring ---------- */
$('camBtn').onclick = openCamera;
$('keyBtn').onclick = () => { audio.start(); wake(); begin(); };
$('again').onclick = () => (S.body && camera.on ? (tracker.calibrating = true, hold = 0, reset(), snap = true, world.update(0, cam, clock, true), setState('lobby')) : begin());
$('home').onclick = $('quit').onclick = () => { pause(false); camera.close(); tracker.body.reset(); reset(); snap = true; world.update(0, cam, clock, true); audio.ride(0, 0, false); setState('menu'); };
$('back').onclick = $('home').onclick; $('resume').onclick = () => pause(false); $('pauseBtn').onclick = () => state === 'run' && pause(true, 'Đang tạm dừng');
$('mute').onclick = () => { const on = audio.toggle(); $('mute').setAttribute('aria-label', on ? 'Tắt âm thanh' : 'Bật âm thanh'); $('mute').dataset.on = on; };
document.querySelectorAll('input[name=hero]').forEach((r) => (r.onchange = () => { choice = +r.value; audio.fx('bell', choice * 3); }));
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (state === 'run') pause(true, 'Bạn vừa rời trang'); else audio.sleep(true); } else if (!paused) audio.sleep(false); last = performance.now(); });
reset(); world.update(0, cam, 0, true); setState('menu'); camera.load();
const debug = new URLSearchParams(location.search).has('debug');
if (debug) window.veo = { get S() { return S; }, get state() { return state; }, get quality() { return quality; }, get ema() { return ema; }, set quality(q) { quality = q; resize(); }, tracker, camera, world, cam, scene, renderer, heroes, begin, results, finish, setState, snap() { snap = true; }, jump(d) { S.d = d; S.p.wasRamp = false; world.update(d, cam, clock, true); snap = true; }, go(sec, dt = 1 / 60) { let t = last; for (let i = 0; i < sec / dt; i++) { t += dt * 1000; frame(t, true); } last = performance.now(); } };
if (!debug) renderer.setAnimationLoop((t) => frame(performance.now())); // the browser stops this loop when the tab is hidden
