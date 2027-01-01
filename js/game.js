import { vi, lang, stamp, comma, LOCALE } from './lang.js';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { World, LENGTH, HALF, trackX, height, slope, place, zones, rng, paint, merge, solid, glow } from './world.js';
import { Hero } from './heroes.js';
import { PoseTracker, clamp } from './pose.js';
import { Camera } from './camera.js';
import { buildCourse, buildFlags, buildWalls, WALL_FIT } from './course.js';
import { pull, rein, order as places, part } from './race.js';
import { POSES, SONGS, HOLES, RECALL, RATES, buildDance, barsOf, match, rate, noteScore, dancePoints, recallRound, figure, armMatch, inWindow, HIT, cutout } from './dance.js';
import { Stage, STAGE, DECK } from './stage.js';
import { Dust } from './dust.js';
import { Court, racket, PLACE } from './court.js';
import { Rally, TO, DUO, SIDE } from './rally.js';
import { Party, PARTY, IDS, SKILL, TEAM, lineup, prize, helped } from './party.js';
import * as audio from './audio.js';
import { Guide } from './guide.js';
import { SLIDES } from './slides.js';
import { mark, next } from './random.js';
import { MODES, SLUG } from './modes.js';
import * as track from './track.js';
import { hello } from './hello.js';
import { PERIODS, SIZE, NAME, top, rank, prune, parse } from './board.js';

const { damp, lerp, smoothstep } = THREE.MathUtils;
const TITLE = { ski: vi`VÈO!`, dance: vi`QUẨY!`, smash: vi`BỐP!`, party: vi`HỘI!` };
const TITLE_PAGE = document.title; let game = 'ski', mode = 'classic', players = 1, partner = 1, third = 2; // partner: the hero of the second player, or of the computer that plays along; third: of the third player
let want = 1; // how many people there are. `players` is how many of them the chosen game takes
const heads = () => (mode === 'doi' ? 2 : game === 'party' || crowd() ? players : 1), crowd = () => game === 'ski' || game === 'dance', two = () => heads() > 1; // how many people stand in front of the camera
const $ = (id) => document.getElementById(id);
stamp(); const debug = new URLSearchParams(location.search).has('debug');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmt = (n) => Math.round(n).toLocaleString(LOCALE);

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
  cam.aspect = w / h; cam.updateProjectionMatrix(); world.lite.value = quality ? 0 : 1; heroes?.forEach((x) => (x.lite = !quality));
}
addEventListener('resize', resize); resize();

/* ---------- particles ---------- */
const rand = (a) => (Math.random() - 0.5) * 2 * a;
const fill = new THREE.PointLight('#fff1dd', 5, 14, 1.6); scene.add(fill); // travels with the camera so the hero never sinks into shade
const snow = new Dust(scene, 2200, false), spark = new Dust(scene, 700, true);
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
for (const [k, c] of [['flagA', '#e6335a'], ['flagB', '#2f6bff']]) BUILD[k] = () => { const g = []; for (const s of [-1, 1]) g.push(paint(tube(0.07, 2.7, 8), '#f2f2f2', { t: [s * 2.1, 1.25, 0] }), paint(box(0.95, 0.75, 0.05), c, { t: [s * 2.1 + s * 0.5, 2.15, 0] }), paint(box(0.95, 0.12, 0.06), '#ffc52e', { t: [s * 2.1 + s * 0.5, 1.75, 0] })); return mesh(merge(g)); };
Object.assign(BUILD, {
  magnet: () => mesh(merge([paint(new THREE.TorusGeometry(0.42, 0.15, 10, 24, Math.PI), '#e6335a', { r: [0, 0, Math.PI] }), ...[-1, 1].flatMap((s) => [paint(tube(0.15, 0.3), '#e6335a', { t: [s * 0.42, 0.15, 0] }), paint(tube(0.155, 0.2), '#ffffff', { t: [s * 0.42, 0.4, 0] })])]), GM),
  shield: () => mesh(merge([paint(new THREE.CylinderGeometry(0.58, 0.58, 0.14, 6), '#2f8bff', { r: [Math.PI / 2, 0, 0] }), paint(new THREE.CylinderGeometry(0.36, 0.36, 0.2, 6), '#bfe2ff', { r: [Math.PI / 2, 0, 0] })]), GM),
  turbo: () => mesh(merge([paint(new THREE.SphereGeometry(0.24, 14, 10), '#ff3b1f', { s: [1, 1.1, 1], t: [0, 0.3, 0] }), paint(new THREE.ConeGeometry(0.235, 0.95, 14), '#ff3b1f', { r: [Math.PI, 0, 0.12], t: [0.05, -0.2, 0] }), paint(tube(0.05, 0.32, 6), '#3fae3a', { r: [0, 0, 0.35], t: [-0.05, 0.66, 0] })]), GM),
  wall: () => { const g = new THREE.Group(), map = picture(sheet(...WALL)), m = new THREE.MeshStandardMaterial({ map, emissiveMap: map, alphaTest: 0.5, roughness: 0.9, side: THREE.DoubleSide, emissive: '#ffffff', emissiveIntensity: 0.3 }); for (const z of [0, -0.45]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(18, 5), m); w.position.set(0, 2.4, z); w.castShadow = z === 0; g.add(w); } g.userData.m = m; return g; },
});
// snow-brick walls with holes in the shape of poses, at 56 px per metre
const PX = 56, WALL = [18 * PX, 5 * PX], sheet = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d'), picture = (x) => Object.assign(new THREE.CanvasTexture(x.canvas), { colorSpace: THREE.SRGBColorSpace, anisotropy: 4 });
const cut = (x, pose, u, grow, ink) => { x.lineCap = x.lineJoin = 'round'; x.strokeStyle = ink; for (const [r, ...q] of cutout(POSES[pose])) { x.lineWidth = (2 * r + grow) * PX; x.beginPath(); for (const [a, b] of q) x.lineTo((u + a) * PX + x.canvas.width / 2, x.canvas.height - (b + 0.1) * PX); x.stroke(); } };
let bricks; function carve(t, holes) { // every wall has its own holes, so each one on the track is drawn anew on its own picture
  if (!bricks) { const [W, H] = WALL, x = (bricks = sheet(W, H)), sky = x.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#eef5ff'); sky.addColorStop(1, '#a9c6ee'); x.fillStyle = sky; x.fillRect(0, 0, W, H);
    x.strokeStyle = '#7fa3d6'; x.lineWidth = 3; for (let j = 0; j < 8; j++) for (let i = -1; i < 14; i++) x.strokeRect((i + (j % 2) / 2) * 84, 24 + j * 33, 84, 33); for (const [y, col] of [[0, '#e6335a'], [12, '#ffc52e']]) { x.fillStyle = col; x.fillRect(0, y, W, 12); } x.fillStyle = '#e6335a'; for (let i = 0; i < W; i += 24) { x.beginPath(); x.moveTo(i, 24); x.lineTo(i + 12, 12); x.lineTo(i + 24, 24); x.fill(); } }
  const x = t.image.getContext('2d'); x.globalCompositeOperation = 'source-over'; x.drawImage(bricks.canvas, 0, 0);
  for (const [grow, ink] of [[0.42, '#e6335a'], [0.24, '#ffc52e'], [0, '#000']]) { if (!grow) x.globalCompositeOperation = 'destination-out'; for (const h of holes) cut(x, h.pose, h.u, grow, ink); } t.needsUpdate = true;
}
// lights up the hole straight ahead: gold, and green once the pose is right
const three = (make) => [0, 1, 2].map(() => { const m = make(); scene.add(m); return m; }); // one for each racer
const aims = three(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })); m.visible = false; return m; }), lit = {};
const light = (id) => { if (lit[id]) return lit[id]; const x = sheet(3.4 * PX, 3.2 * PX); cut(x, id, 0, 0.42, '#fff'); x.globalCompositeOperation = 'destination-out'; cut(x, id, 0, 0, '#000a'); return (lit[id] = picture(x)); };
const bubbles = three(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(1.35, 24, 16), new THREE.MeshBasicMaterial({ color: '#7cc4ff', transparent: true, opacity: 0.2, depthWrite: false })); m.visible = false; return m; });
// In a race everybody meets the same course for themselves: a bell one has taken is still there for the next. So the things on the track exist once for each racer, on a layer only that racer's view shows
const own = (m, who) => m.traverse((o) => o.layers.set(racers.length > 1 ? who + 1 : 0));
const pool = {}; const take = (k) => { const m = (pool[k] ??= []).pop() ?? BUILD[k](); own(m, S.who); scene.add(m); return m; }; const give = (k, m) => { scene.remove(m); pool[k].push(m); };
const BELLS = 70, bellShape = new THREE.LatheGeometry([[0, 0.42], [0.1, 0.42], [0.2, 0.34], [0.25, 0.08], [0.36, -0.12], [0.36, -0.2], [0, -0.2]].map((p) => new THREE.Vector2(...p)), 16), gold = new THREE.MeshStandardMaterial({ color: '#ffd23a', emissive: '#ffa200', emissiveIntensity: 0.45, roughness: 0.25, metalness: 0.35, side: THREE.DoubleSide });
const bellMeshes = three(() => { const m = new THREE.InstancedMesh(bellShape, gold, BELLS); m.count = 0; m.frustumCulled = false; return m; });
// two grooves pressed into the snow: ribbons whose newest row sits under the skis
const ROWS = 110, grooves = [0, 1, 2].map(() => [-1, 1].map((side) => {
  const g = new THREE.BufferGeometry(), idx = [], n = ROWS * 2, uv = new Float32Array(n * 2); for (let i = 0; i < ROWS; i++) { uv.set([0, i, 1, i], i * 4); if (i < ROWS - 1) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('ink', new THREE.BufferAttribute(new Float32Array(n), 1)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { zen: { value: new THREE.Color() } }, vertexShader: 'attribute float ink; varying vec2 v; varying float k; void main(){ v=uv; k=ink; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 zen; varying vec2 v; varying float k; void main(){ float x=abs(v.x-.5)*2.; float dip=smoothstep(.62,.2,x), lip=smoothstep(.55,.75,x)*smoothstep(1.,.8,x); float age=1.-v.y/${ROWS}.; gl_FragColor=vec4(mix(zen*.75+.05,zen*2.2+.12,lip),(dip*.5+lip*.4)*k*smoothstep(0.,.35,age));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
  m.frustumCulled = false; scene.add(m); return { m, g, side }; }));

/* ---------- state ---------- */
const env = (() => { const g = new THREE.PMREMGenerator(renderer), s = new THREE.Scene(); s.add(world.sky.clone()); const t = g.fromScene(s, 0, 0.1, 1000).texture; g.dispose(); return t; })();
gold.envMap = env;
heroes = []; // built when first picked: the other three cost nothing
function choose(i) { if (i === partner) partner = choice; if (i === third) third = choice; choice = i; ready(i); } // no two look the same: they swap
function ready(i) { if (heroes[i]) return; const h = (heroes[i] = new Hero(['man', 'coc', 'voi', 'gau', 'hong'][i], env)); h.lite = !quality; scene.add(h.root, h.shadow); }
const stage = new Stage(scene), court = new Court(scene), tracker = new PoseTracker();
const cast = () => [choice, partner, third];
// say() keeps quiet when there is no recording of a text, so a party toast is spoken exactly when it has one
const party = new Party({ scene, calm, spark, snow, fx: audio.fx, synth: audio.synth, hush: audio.hush, say: (t) => say(t), toast: (...a) => { toast(...a); say(a[0]); }, shake: (k) => (shake = Math.max(shake, k)), name: (i) => HERO[cast()[i]], hero: (i, make = true) => { const k = cast()[i]; if (make) ready(k); return heroes[k]; }, photo: (name) => { S.shotName = name; S.wantShot = S.p; } }); // the newest three stay, see shot()
let racers = []; // everybody's own S, from the left of the picture to the right; just one unless there is a race or several dance. S is the one whose turn it is, and racers[0] in between; D goes with it
const as = (i, f) => { const was = S, had = D; S = racers[i]; D = S.dance ?? D; try { return f(); } finally { S = was; D = had; } }, me = () => tracker.bodies[S.who] ?? tracker.body;
let state = 'menu', D = null, G = null, S, clock = 0, slow = 1, flash = 0, hold = 0, holding = false, count = 0, lost = 0, shake = 0, choice = 0, facing = 1; choose(0);
const playing = () => state === 'run' || state === 'dance' || state === 'rally' || state === 'party';
const lens0 = () => ({ eye: new THREE.Vector3(0, 3, -6), look: new THREE.Vector3(0, 1, 0), high: 0, swing: 0, roll: 0, fov: 60, snap: true }); // a camera behind a skier
const newPlayer = () => ({ u: 0, vu: 0, a: 0, va: 0, air: false, big: false, crouch: 0, hurt: 0, tumble: 0, trick: null, done: [], cand: null, candT: 0, max: 0, key: { l: 0, r: 0, d: 0 }, jump: false, flick: null });
const split = () => racers.length > 1 && game === 'ski' && (state === 'count' || state === 'run'), busy = () => racers.length > 1 && ['count', 'run', 'dance'].includes(state); // split: everybody has a view of their own. busy: everybody has news of their own
function reset() {
  for (const s of racers) { s.items.forEach((o) => o.m && give(o.k, o.m)); s.balls.forEach((b) => { if (b.m) give('ball', b.m); if (b.lane) give('lane', b.lane); }); }
  grooves.flat().forEach((t) => t.g.attributes.ink.array.fill(0));
  const seed = (Math.random() * 1e9) | 0, n = crowd() ? players : 1, start = game === 'dance' ? STAGE : game === 'smash' ? PLACE : game === 'party' ? party.place : MODES.ski[mode].from;
  D = G = null; racers = Array.from({ length: n }, (_, who) => fresher(who, start, rng(seed))); S = racers[0]; if (game === 'dance') for (const s of racers) s.p.a = DECK; if (n > 1) (game === 'ski' ? seats : labels)(); world.span(n > 1 && game === 'ski' ? 12 : 9);
  for (const [i, m] of bellMeshes.entries()) { m.count = 0; own(m, i); own(aims[i], i); bubbles[i].visible = aims[i].visible = false; }
}
function fresher(who, start, R) { // R: the same chance for everybody makes the same course
  const s = { who, d: start, start, v: 0, items: game !== 'ski' ? [] : mode === 'flags' ? buildFlags(start, LENGTH, R) : mode === 'walls' ? buildWalls(start, LENGTH, R) : buildCourse(LENGTH, R), pow: { magnet: 0, shield: 0, turbo: 0 }, gates: 0, pen: 0, boost: 0, passed: 0, wall: null, show: null, from: 0, bells: 0, score: 0, streak: 0, mult: 1, tricks: 0, hits: 0, time: 0, balls: [], slide: 0, slideNext: 0, prompt: null, spoken: new Set(), photos: [], mode, zone: '', stepD: start, top: 0, p: newPlayer(), body: false, done: 0, shake: 0, boom: 0, view: lens0() };
  s.p.u = game === 'dance' ? berth(who, -1.8) : berth(who); return s; // dancers face the camera, so left and right change places
}
const berth = (who, wide = 2.6) => (who - (players - 1) / 2) * (crowd() ? wide : 0); // side by side
const camera = new Camera((people, aspect, t) => { tracker.update(people, aspect, t); drawCam(people, aspect); });
camera.onHand = ({ who, s, n, seen, t }) => { const b = who ? tracker.mate : tracker.body; b.blind = seen ? 0 : (b.blind ?? 0) + 1; if (s) b.moves.sign = { s, t: t / 1000 }; if (n !== null) b.moves.tally(n, t / 1000); };
const HANDS = ['oan', 'gop'], fingers = () => game === 'party' && [...HANDS, 'hoi'].includes(mode); // games that read the hands themselves

/* ---------- interface ---------- */
const el = (id) => (busy() && S.seat?.[id]) || $(id); // with two or three players the news of one of them goes to that player's view, or over that player's head
const show = (id, on) => { const e = el(id); if (e.hidden === on) e.hidden = !on; };
const text = (id, v) => { const e = el(id); if (e.textContent !== String(v)) e.textContent = v; };
function toast(msg, sub = '', kind = '', box = el('toasts')) { const e = document.createElement('div'); e.className = 'toast ' + kind; const b = document.createElement('b'), s = document.createElement('span'); b.textContent = msg; s.textContent = sub; e.append(b, s); box.append(e); setTimeout(() => e.remove(), 1500); while (box.children.length > 1) box.firstChild.remove(); }
const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
function drawCam() {
  const c = $('cam'), x = c.getContext('2d'), v = camera.video; if (!v.videoWidth) return;
  const w = 320, h = Math.round((320 * v.videoHeight) / v.videoWidth); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  x.save(); x.translate(w, 0); x.scale(-1, 1); x.drawImage(v, 0, 0, w, h); x.restore(); x.fillStyle = 'rgba(28,31,74,.28)'; x.fillRect(0, 0, w, h); x.lineCap = 'round';
  for (const [i, b] of tracker.bodies.entries()) { const want = state === 'dance' ? (racers[i]?.dance ?? D)?.pose : null, V = state === 'rally' ? sides[i] : null, good = (k) => (want ? armMatch(b, want, k) >= HIT : !!V && V.hand === k && V.k < 1), tint = game === 'party' || racers.length > 1 ? TEAM[i] : i ? '#7cc4ff' : '#ffc52e'; if (!b.present || !b.lm) continue; const L = good('L'), R = good('R'); x.strokeStyle = x.fillStyle = tint; const q = (n) => [b.lm[n].x * h, b.lm[n].y * h];
    for (const [m, n] of BONES) if (b.lm[m].v > 0.4 && b.lm[n].v > 0.4) { const on = (L && (n === 13 || n === 15)) || (R && (n === 14 || n === 16)); x.strokeStyle = on ? '#4ff0c0' : tint; x.lineWidth = on ? 13 : 7; x.beginPath(); x.moveTo(...q(m)); x.lineTo(...q(n)); x.stroke(); } // an arm in the right place turns thick and green
    x.fillStyle = tint; x.beginPath(); x.arc(...q(0), 13, 0, 7); x.fill(); }
}
const say = audio.say;

// The address bar always holds the link to the chosen game, so it can be copied, sent and reloaded; null: the main address
function address(k) { const u = new URL(k ? SLUG[k] : '.', location.href), old = new URLSearchParams(location.search); old.delete('nguoi'); if (k && chairs(k)[0] < chairs(k)[1]) old.set('nguoi', want); u.search = old; if (u.href !== location.href) history.replaceState(null, '', u); document.title = k ? `${nameOf(k)} · ${TITLE_PAGE}` : TITLE_PAGE; }
function setState(s) {
  if (s === 'menu' || s === 'pick') address(null); const from = state; state = s; document.body.dataset.state = s; document.body.dataset.game = game; document.body.dataset.mode = mode; document.body.classList.toggle('meeting', game === 'party' && two() && !['menu', 'pick', 'lobby'].includes(s));
  show('menu', s === 'menu'); show('pick', s === 'pick'); show('lobby', s === 'lobby'); show('hud', ['count', 'run', 'finish', 'dance', 'rally', 'party'].includes(s)); show('lane', s === 'dance'); for (const id of ['cue1', 'cue2', 'cue3']) show(id, false); divide(); show('race', busy()); document.body.classList.toggle('racing', racers.length > 1 && game === 'ski' && ['count', 'run', 'finish'].includes(s)); document.body.classList.toggle('duet', racers.length > 1 && game === 'dance' && ['count', 'dance'].includes(s)); show('meet', s === 'party' || (s === 'dance' && racers.length > 1)); const tap = ['dance', 'rally', 'party'].includes(s) && !S.body && matchMedia('(pointer: coarse)').matches, pair = tap && two(), many = heads() === 3; show('pads', tap); show('pads2', pair); show('pads3', tap && many); document.body.classList.toggle('twopads', pair); document.body.classList.toggle('trio', many); document.body.classList.toggle('onekey', game === 'party' && ['count', 'party'].includes(s) && !!PARTY[party.id]?.tap); show('stepIn', false); show('results', s === 'results'); show('camBox', camera.on && s !== 'menu' && s !== 'pick'); show('countdown', s === 'count'); show('paused', false); show('prompt', false); show('poses', false);
  if (playing()) track.start(mode, S.body, heads(), player); else if (s === 'finish' || s === 'results') track.end(true); else if (s !== 'count') track.end(false); // between the rounds of a tournament there is a countdown: still the same play
  if (s !== 'dance') audio.play(null); if (s === 'count') hud0();
  audio.mood.drums = s === 'run' || s === 'finish' || s === 'rally' || s === 'party' ? 1 : 0; if (s !== 'run') audio.mood.rush = 0;
  if (s === 'pick' && s !== from) (tile ?? $('pick')).focus(); // back to the game that was chosen last
  if (s !== from && ['menu', 'lobby', 'results'].includes(s)) $(s).focus({ preventScroll: true }); // the button that led here is gone. The panel itself, not its first button: the player may still be pressing keys
}
let paused = false, back = 0; // back: seconds left of the 3-2-1 after a pause
function freeze(on) { paused = on; back = 0; show('paused', on); show('countdown', false); audio.sleep(on); if (!on) last = performance.now(); }
function pause(why) { if (paused && !back) return; text('pauseWhy', why); freeze(true); $('paused').focus({ preventScroll: true }); }
// Whoever ends a pause at a camera stands at the laptop and has to walk back first. The song of a dance waits until they are there: its clock must not run ahead.
function resume() { if (!paused || back) return; if (!S.body) return freeze(false); back = 3.4; tracker.calibrating = true; show('paused', false); text('countdown', ''); show('countdown', true); if (game !== 'dance') audio.sleep(false); }
function walkBack(now, dt) { camera.tick(now); tracker.expire(now / 1000, 1.2); const n = Math.ceil(back), m = Math.ceil((back = Math.max(0, back - dt))); if (m && m !== n) { text('countdown', String(m)); tick(m); } if (!back) { freeze(false); fresh(); lost = 1.6; } } // lost: nobody back yet? Then the game waits at once
const tick = (m) => { audio.fx('tick'); say(['', vi`Một`, vi`Hai`, vi`Ba`][m]); };
const fresh = () => { tracker.calibrating = false; for (const b of tracker.bodies) { b.takeJump(); b.takeSwing(); b.moves.take(); b.moves.mark(); } }; // nothing anybody did before the start counts, and who has to stand still does so in the pose they came back in

// wish: what was asked for last. The camera or a game may answer late; the answer only counts if nobody has asked for something else since.
let wish = null, notice = '';
const tell = (t) => { notice = t; for (const id of ['camMsg', 'pickMsg', 'doorMsg']) text(id, t); if (t && state === 'results') text('rHint', t); }; // on the main screen, among the games, in the results, and in the lobby, which shows `notice` itself
const lens = () => (fingers() ? [1280, 960] : heads() === 3 ? [1280, 720] : [640, 480]); // reading fingers from across a room takes a big picture, three people side by side a wide one
async function openCamera() { // from the main screen: the browser asks once, then the games are shown
  $('camBtn').disabled = true; tell(vi`Đang xin quyền camera…`); const ok = await eyes(); $('camBtn').disabled = false; track.once(ok ? 'camOk' : 'camBad'); if (ok) setState('pick'); return ok;
}
let seen = ''; // the picture size the camera is open with
async function eyes() { // the camera as the chosen game needs it. True if it is on and nobody has asked for something else meanwhile
  const w = (wish = { camera: true }), size = String([...lens(), camera.fast]); audio.start(); wake(); if (fingers()) camera.loadHands();
  try {
    if (!camera.on || seen !== size) { camera.close(); await camera.open(...lens()); seen = size; const [eye] = camera.stream.getTracks(); if (eye) eye.onended = () => { if (state === 'results') camera.close(); else $('home').onclick(); tell(vi`Camera vừa bị ngắt. Kiểm tra dây rồi bật lại.`); }; } // a camera that is unplugged leaves its last picture behind, and a player who never moves again
    if (wish !== w) { camera.close(); return false; } // they play with keys by now
    wish = null; tell(''); return true;
  } catch (e) {
    camera.close(); if (wish === w) { $('home').onclick(); tell({ NotAllowedError: vi`Trình duyệt đang chặn camera. Cho phép camera ở thanh địa chỉ rồi bấm lại, hoặc chơi bằng phím.`, NotFoundError: vi`Không tìm thấy camera. Bạn có thể chơi bằng phím hoặc chạm.`, NotReadableError: vi`Camera đang được ứng dụng khác dùng. Đóng ứng dụng đó rồi thử lại.`, Insecure: vi`Camera chỉ chạy trên localhost hoặc HTTPS. Mở lại trang bằng địa chỉ https://` }[e.name] || vi`Không mở được camera. Bạn có thể chơi bằng phím hoặc chạm.`); }
    return false;
  }
}
let lock; async function wake() { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* optional */ } }

function begin() {
  wish = null; tell(''); guide.close(); if (game === 'party') return beginParty(); reset(); mark(mode); if (racers.length > 1) for (const h of cast().slice(0, players)) ready(h); if (game === 'smash') { G = new Rally(mode, undefined, tough); for (let i = 0; i < (mode === 'giai' ? G.foes.length : 1); i++) ready(rival(i)); sides = [stance(), stance()]; views.forEach((v) => (v.snap = true)); } for (const s of racers) s.body = camera.on; tracker.calibrating = true; count = 4; setState('count'); world.update(S.d, cam, clock, true);
}

/* ---------- keyboard and touch ---------- */
const KEYS = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', ' ': 'u', a: 'l', d: 'r', w: 'u', s: 'd' };
const MIDDLE = { j: 'l', l: 'r', i: 'u', k: 'd' }; // three on one keyboard: the one in the middle
function press(p, k, on, who = 0) { // in a countdown and in a pause a key can already be held, but it is no move yet
  if (racers[who] && racers[who] !== S) return as(who, () => press(S.p, k, on, who));
  const live = playing() && !paused; if (game === 'party') return party.press(who, k, on, live); if (game === 'smash') return rallyKey(who ? -1 : 1, k, on, live); if (game === 'dance') return live && on && danceKey(k);
  if (S.wall && on && k === 'u') { if (live) S.show = POSES[(S.wall.keyed = infront(S.wall)).pose]; return; } // on keys: left and right steer, up strikes the pose
  if (k === 'u') { if (on && live) p.jump = true; } else p.key[k] = on ? 1 : 0;
  if (on && live && p.air) p.flick = { u: 'up', d: 'tuck', l: 'wide', r: 'one' }[k];
}
for (const [ev, on] of [['keydown', true], ['keyup', false]]) addEventListener(ev, (e) => {
  if (guide.open) return; if (e.key === 'Escape' && on && playing()) return e.repeat ? undefined : paused && !back ? resume() : pause(vi`Đang tạm dừng`);
  if (!S || S.body || !['run', 'count', 'dance', 'rally', 'party'].includes(state) || e.repeat || (on && (e.metaKey || e.ctrlKey || e.altKey))) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; // a Mac never tells when a key pressed together with Cmd is let go
  const mid = heads() === 3 && MIDDLE[k], move = mid || KEYS[k]; if (move) { if (!paused || e.target.tagName !== 'BUTTON' || k !== ' ') e.preventDefault(); press(S.p, move, on, mid ? 1 : k.startsWith('Arrow') ? heads() - 1 : 0); } // in play Space is a move, even while the sound button still has the focus
});
addEventListener('blur', () => { for (const k of 'lrud') for (const who of [0, 1, 2]) press(S.p, k, false, who); }); // the other window gets the key when it is let go
const touches = new Map(); // finger: who it steers for. In a race everybody swipes in their own view
const seatAt = (x, y) => (racers.length > 1 ? clamp(Math.floor((innerHeight > innerWidth ? y / innerHeight : x / innerWidth) * racers.length), 0, racers.length - 1) : 0);
$('scene').addEventListener('pointerdown', (e) => { if (state !== 'run' || S.body) return; const who = seatAt(e.clientX, e.clientY); if ([...touches.values()].some((t) => t.who === who)) return; touches.set(e.pointerId, { who, x: e.clientX, y: e.clientY, used: false }); $('scene').setPointerCapture(e.pointerId); });
$('scene').addEventListener('pointermove', (e) => { const t = touches.get(e.pointerId), p = racers[t?.who]?.p; if (!p) return; const dx = e.clientX - t.x, dy = e.clientY - t.y, w = innerWidth / (racers.length > 1 && innerWidth >= innerHeight ? racers.length : 1); p.drag = clamp(dx / (w * 0.22), -1, 1);
  if (!t.used && Math.max(Math.abs(dy), p.air ? Math.abs(dx) : 0) > 46) { t.used = true; if (Math.abs(dy) > Math.abs(dx)) press(p, dy < 0 ? 'u' : 'd', true, t.who); else if (p.air) p.flick = dx < 0 ? 'wide' : 'one'; } });
for (const ev of ['pointerup', 'pointercancel']) $('scene').addEventListener(ev, (e) => { const p = racers[touches.get(e.pointerId)?.who]?.p; touches.delete(e.pointerId); if (p) { p.key.d = 0; p.drag = undefined; } });

/* ---------- players ---------- */
const lift = (d) => { for (let i = S.from; i < S.items.length; i++) { const o = S.items[i]; if (o.d > d) break; if (o.k === 'ramp' && d < o.d + 9) { const x = (d - o.d) / 9; return 2.2 * x * x; } } return 0; };
const ahead = (k, max) => { for (let i = S.from; i < S.items.length; i++) { const o = S.items[i], g = o.d - S.d; if (g > max) return null; if (g > -1 && k.includes(o.k)) return o; } return null; };

function control(p, dt) {
  let target = p.u, duck = 0, jump = false, pose = null;
  if (S.body) {
    const b = me(); target = b.steer * 7; duck = b.crouch; if (b.duck) duck = Math.max(duck, 0.75); jump = b.takeJump(); pose = b.pose;
  } else {
    const k = p.drag !== undefined ? p.drag : p.key.r - p.key.l; target = clamp(p.u + k * 5, -HALF, HALF); duck = p.key.d; jump = p.jump; p.jump = false;
    if (p.flick) { pose = p.flick; p.candT = 1; }
  }
  if (S.mode === 'walls') { jump = false; if (S.wall && !S.body) duck = S.show?.c ?? 0; } // no help here: the player steers to the hole and brings the pose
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
function launch(p, boosted) { p.air = p.big = true; p.a = 2.2; p.va = boosted ? 14.8 : 12.6; p.done = []; p.trick = null; p.cand = null; p.candT = 0; p.max = 0; p.wasRamp = false; p.pre = 0; puff(p, 20); audio.fx('launch'); if (boosted) toast(vi`Bật đúng mép!`, '+100', 'gold'), (S.score += 100); }
const TRICK = { up: [vi`Lộn ngược`, 400], wide: [vi`Đại bàng xoay`, 350], one: [vi`Siêu tốc bay ngang`, 300], tuck: [vi`Cuộn tròn`, 350] };
function trick(p, pose, dt) {
  if (p.trick) { p.trick.k += dt / 0.75; if (p.trick.k > 0.45 && !p.trick.shot) { p.trick.shot = true; S.wantShot = p; } if (p.trick.k >= 1) p.trick = null; return; }
  if (pose !== p.cand) { p.cand = pose; if (p.candT < 1) p.candT = 0; } p.candT += dt / slow;
  const left = (p.va + Math.sqrt(Math.max(0, p.va * p.va + 30 * p.a))) / 15;
  if (!pose || p.candT < 0.1 || p.done.includes(pose) || left < 0.5) return;
  p.trick = { pose, k: 0, shot: false }; p.done.push(pose); p.candT = 0;
  const [name, pts] = TRICK[pose], n = p.done.length, got = pts * n * S.mult;
  S.score += got; S.tricks++; toast(name, `+${fmt(got)}${n > 1 ? vi`  chuỗi ${n}` : ''}`, 'gold'); audio.fx('trick', n - 1); burst(p, 26);
}
function land(p, g) {
  p.air = false; p.a = g; p.va = 0; const big = p.big; p.big = false; p.trick = null; puff(p, big ? 46 : 14);
  audio.fx('land'); if (big) { shake = calm ? 0 : 0.5; if (p.done.length > 1) toast(vi`Tiếp đất đẹp!`, vi`${p.done.length} tuyệt chiêu`); }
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
function crash(p, why = '') {
  if (p.hurt > 0) return; if (S.pow.shield) { S.pow.shield = 0; p.hurt = 1.2; puff(p, 30); burst(p, 20); audio.fx('land'); toast(vi`Khiên đỡ!`, vi`không mất gì`, 'gold'); return; } p.hurt = 1.9; S.boost = 0; S.pow.turbo = 0; p.tumble = 1; puff(p, 40); audio.fx('crash');
  { S.v *= 0.45; S.hits++; S.streak = 0; S.mult = 1; shake = calm ? 0 : 0.8; const k = Math.min(5, S.bells); S.bells -= k; toast(vi`Ngã rồi!`, why || (k ? vi`rơi ${k} chuông` : vi`đứng dậy nào`), 'bad'); }
}

/* ---------- run ---------- */
const NAMES = [['ridge', vi`Đỉnh Fansipan`], ['forest', vi`Rừng trúc`], ['terrace', vi`Ruộng bậc thang`], ['village', vi`Bản đêm Sa Pa`]];
const CUE = { log: [vi`Nhảy!`, 'jump'], arch: [vi`Cúi xuống!`, 'duck'], ramp: [vi`Sẵn sàng bay!`, 'jump'] };
function items(dt) {
  while (S.from < S.items.length && S.items[S.from].d < S.d - 22) { const o = S.items[S.from++]; if (o.m) { give(o.k, o.m); o.m = null; } }
  const M = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(tmp.set(0, 1, 0), clock * 3), one = new THREE.Vector3(1, 1, 1); let nb = 0;
  for (let i = S.from; i < S.items.length; i++) {
    const o = S.items[i], gap = o.d - S.d; if (gap > 230) break;
    if (o.got) continue;
    if (o.k === 'bell') {
      if (S.pow.magnet > 0 && gap < 16 && gap > -1.2) { o.u = damp(o.u, S.p.u, 9, dt); o.h = damp(o.h, S.p.a, 9, dt); }
      const p = S.p; if (Math.abs(gap) < 1.3 && Math.abs(p.u - o.u) < 1.35 && Math.abs(p.a - o.h) < 2.1) {
        o.got = true; S.bells++; S.streak++; const m = Math.min(5, 1 + Math.floor(S.streak / 15)); if (m > S.mult) { S.mult = m; toast(vi`Nhân ${m}!`, vi`${S.streak} chuông liền`, 'gold'); } S.score += 10 * S.mult; audio.fx('bell', S.streak % 10);
        place(at, o.d, o.u, o.h + 1); for (let k = 0; k < 6; k++) spark.emit(at.x, at.y, at.z, (Math.random() - 0.5) * 6, Math.random() * 5, -S.v * 0.9, 1, 0.7, 0.2, 0.45, 6, 0.2); }
      if (!o.got && nb < BELLS && gap > -4 && gap < 130) { place(at, o.d, o.u, o.h + 0.95 + Math.sin(clock * 4 + o.d) * 0.08); bellMeshes[S.who].setMatrixAt(nb++, M.compose(at, q, one)); }
      continue;
    }
    if (o.k === 'slide') { if (gap < 0 && !o.done) { o.done = true; S.slide = 10; S.slideNext = 1.2; toast(vi`Tuyết lở!`, vi`Né vệt đỏ trên tuyết`, 'bad'); say(vi`Tuyết lở! Né vệt đỏ!`); audio.fx('rumble'); } continue; }
    if (o.gift) { if (!o.m) o.m = take(o.k); place(o.m.position, o.d, o.u, 1.15 + Math.sin(clock * 3 + o.d) * 0.12); o.m.rotation.y = clock * 2.4; if (Math.abs(gap) < 1.5 && Math.abs(S.p.u - o.u) < 1.6 && S.p.a < 2.6) { o.got = true; give(o.k, o.m); o.m = null; power(o.k); } continue; }
    if (!o.m) { o.m = take(o.k); o.m.visible = true; if (o.k === 'wall') carve(o.m.userData.m.map, o.holes); place(o.m.position, o.d, o.u ?? 0, o.k === 'ramp' ? -0.15 : 0); o.m.rotation.set(o.k === 'ramp' ? Math.atan(slope(o.d + 4)) : 0, o.k === 'rock' ? o.d : 0, 0); }
    if (o.k === 'wall') { wall(o, gap); continue; } if (o.gate) { if (gap <= 0 && !o.done) gate(o); continue; }
    if (o.k === 'buffalo') { if (gap < 75) { if (!o.moo) { o.moo = true; audio.fx('moo'); } o.x = (o.x ?? 0) + dt * 2.6 * o.dir; } o.now = clamp(o.u + (o.x ?? 0), -8, 8); place(o.m.position, o.d, o.now, Math.abs(Math.sin(clock * 5)) * 0.08); o.m.rotation.y = o.dir > 0 ? 0 : Math.PI; }
    { const p = S.p;
      if (o.k === 'rock' || o.k === 'buffalo') { const r = o.k === 'rock' ? 1.35 : 2, x = o.now ?? o.u; if (Math.abs(gap) < 1.1 && Math.abs(p.u - x) < r && p.a < 1.5) crash(p); }
      if (o.k === 'log' || o.k === 'arch') { // forgiving window: a body needs time, and a camera adds a little more
        const ok = (o.ok ??= [0]); if (gap < 2.6 && gap > -2.4) { if (o.k === 'log' ? p.a > 0.4 : p.crouch > 0.42 && p.a < 1) ok[0] = 1; }
        else if (gap <= -2.4 && !ok[0]) { ok[0] = 2; if (gap > -9) crash(p); } else if (gap <= -2.4 && ok[0] === 1) { ok[0] = 3; { S.score += 50 * S.mult; if (o.k === 'arch') audio.fx('duck'); toast([vi`Chuẩn!`, vi`Tuyệt!`, vi`Mượt quá!`][i % 3], `+${50 * S.mult}`); } }
      }
    }
  }
  { const m = bellMeshes[S.who]; m.count = nb; m.instanceMatrix.needsUpdate = true; }

  const c = ahead(['log', 'arch', 'ramp', 'wall'], S.v * 2.1);
  if (c && !c.done && !S.p.air) { const face = c.k === 'wall' ? infront(c) : null, key = face ?? c, [t, ic] = CUE[c.k] ?? [HOLES[face.pose]], left = clamp((c.d + (c.k === 'ramp' ? 8 : 0) - S.d) / S.v, 0, 2.1), off = face ? face.u - S.p.u : 0, label = Math.abs(off) > WALL_FIT * 0.8 ? (off < 0 ? `← ${t}` : `${t} →`) : face && !S.body ? `↑ ${t}` : t; const box = el('prompt'), pic = el('promptIcon'), race = racers.length > 1, word = race ? c.d : key, said = race ? racers[0].spoken : S.spoken; show('prompt', true); if (S.label !== label) text('promptText', (S.label = label)); if (S.cue !== key) { S.cue = key; S.cueAt = clock; pic.innerHTML = face ? figure(POSES[face.pose]) : `<use href="#p-${ic}"/>`; } box.style.setProperty('--k', 1 - left / 2.1); box.classList.toggle('now', left < 0.55); if (!said.has(word) && !(race && face) && (!face || clock - S.cueAt > 0.3)) { said.add(word); say(t); } } // in a race each call is spoken once, for whoever gets there first; the poses not at all, because everybody has another one // on the way past other holes it keeps quiet
  else show('prompt', false);
}
const POWER = { magnet: [vi`Nam châm!`, vi`hút chuông 8 giây`, 8], shield: [vi`Khiên!`, vi`đỡ một cú va`, 1], turbo: [vi`Ớt Mường Khương!`, vi`tăng tốc 5 giây`, 5] };
function power(k) { const [a, b, n] = POWER[k]; S.pow[k] = n; S.score += 50; toast(a, b, 'gold'); audio.fx('trick', 1); burst(S.p, 18); if (k === 'turbo') audio.fx('launch'); }
function gate(o) {
  o.done = true; if (Math.abs(S.p.u - o.u) < 2.05) { S.gates++; S.streak++; S.boost = Math.min(7, S.boost + 0.35); audio.fx('bell', S.streak % 10); burst(S.p, 8); if (S.streak % 10 === 0) toast(vi`${S.streak} cổng liền!`, vi`nhanh hơn nữa`, 'gold'); }
  else { const race = racers.length > 1; if (race) S.v *= 0.75; else S.pen += 2; S.streak = 0; S.boost = Math.max(0, S.boost - 2.5); audio.fx('duck'); toast(vi`Lỡ mất cổng!`, race ? vi`bị chậm lại` : vi`bị cộng 2 giây`, 'bad'); } // in a race the first through the finish wins, so the clock cannot be the penalty
}
const infront = (o) => { const far = (h) => Math.abs(h.u - S.p.u) - (h === o.face ? 0.3 : 0); return (o.face = o.holes.reduce((a, h) => (far(h) < far(a) ? h : a))); }; // the hole straight ahead; half way between two it does not flicker
function wall(o, gap) {
  const s = S, aim = aims[S.who], b = me();
  if (o.done) return; if (gap < S.v * 2.1 && S.wall !== o) { S.wall = o; S.show = null; }
  const fits = (h) => (S.body ? (b.present ? match(b, POSES[h.pose]) : 0) : +(h === o.keyed)); if (gap < S.v * 0.6) for (const h of o.holes) h.best = S.body ? Math.max(h.best ?? 0, fits(h)) : fits(h);
  if (S.wall === o) { const h = infront(o), m = aim.material; aim.visible = true; aim.position.copy(o.m.position); aim.position.x += h.u; aim.position.y += 1.5; aim.position.z += 0.06; if (m.map !== light(h.pose)) { m.map = light(h.pose); m.needsUpdate = true; } m.color.set(fits(h) < 0.55 ? '#ffd23a' : '#3dff9a').multiplyScalar(1.5); m.opacity = 0.8 + 0.2 * Math.sin(clock * 9); }
  if (gap > 0.7) return; o.done = true; S.wall = null; aim.visible = false; setTimeout(() => (s.show = null), 350); const hole = o.holes.filter((h) => Math.abs(S.p.u - h.u) <= WALL_FIT).sort((a, b) => b.best - a.best)[0], off = !hole, k = hole?.best ?? 0, n = calm ? 12 : 60;
  place(at, o.d, 0); for (let i = 0; i < n; i++) snow.emit(at.x + rand(6), at.y + Math.random() * 4.4, at.z, rand(4), Math.random() * 4, -S.v * (0.4 + Math.random() * 0.7), 1, 1, 1, 0.7 + Math.random() * 0.5, 9, 0.08 + Math.random() * 0.3); o.m.visible = false;
  if (off || k < 0.55) { S.wrong = (S.wrong || 0) + 1; crash(S.p, off ? vi`lái vào lỗ nhé` : vi`chưa đúng dáng`); return; }
  S.passed++; S.streak += 3; const m = Math.min(5, 1 + Math.floor(S.streak / 15)); S.mult = m; const pts = Math.round(k * 20) * 10 * m; S.score += pts; audio.fx('trick', Math.min(4, m - 1)); toast(k > 0.85 ? vi`Khít từng ly!` : vi`Lọt rồi!`, `+${fmt(pts)}`, 'gold'); if (k > 0.85 && S.photos.length < 3) { S.shotName = HOLES[hole.pose]; S.wantShot = S.p; }
}
function snowballs(dt) {
  if (S.slide > 0) { S.slide -= dt; S.slideNext -= dt; shake = Math.max(shake, calm ? 0 : 0.12); audio.mood.rush = 1;
    if (S.slideNext <= 0 && S.slide > 1.5) { S.slideNext = 1.25; const b = { u: clamp(S.p.u, -6, 6), d: S.d - 60, wait: 1.15, lane: take('lane') }; S.balls.push(b); audio.fx('rumble'); }
    if (S.slide <= 0) { audio.mood.rush = 0; S.score += 300; toast(vi`Thoát tuyết lở!`, '+300', 'gold'); say(vi`Thoát rồi!`); }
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
  if (racers.length > 1) return race(real);
  const P = S.p;
  if (S.body) { const gone = !tracker.body.present; lost = gone ? lost + real : 0; $('camBox').classList.toggle('lost', gone);
    if (lost > 1.6) { show('stepIn', true); if (S.v > 0) return; } else show('stepIn', false); }
  const flying = P.big && P.air && P.a > 1.8 && P.va > -11.5; slow = damp(slow, flying ? 0.5 : 1, 7, real); ride(real * slow, real); audio.ride(S.v, P.vu / 9, P.air);
  if (S.d >= LENGTH) finish();
}
// One moment of one skier. more: extra speed in a race, most: no faster than that
function ride(dt, real, more = 0, most = Infinity) {
  const P = S.p;
  S.time += real; for (const k of ['magnet', 'turbo']) S.pow[k] = Math.max(0, S.pow[k] - dt); const chips = [S.pow.shield && vi`Khiên`, S.pow.magnet && vi`Nam châm ${Math.ceil(S.pow.magnet)}`, S.pow.turbo && vi`Tăng tốc ${Math.ceil(S.pow.turbo)}`].filter(Boolean).join('|'); if (S.chips !== chips) { S.chips = chips; el('pow').innerHTML = chips && chips.split('|').map((c) => `<span>${c}</span>`).join(''); }
  const p = S.d / LENGTH, tuck = P.air ? 0 : P.crouch;
  S.v = damp(S.v, 19 + 6 * p + tuck * (S.wall ? 0 : 5) + (S.slide > 0 ? 2 : 0) + S.boost + (S.pow.turbo > 0 ? 9 : 0) + more, S.pow.turbo > 0 ? 2 : 0.9, dt); S.v = Math.min(S.v, most); S.d += S.v * dt; S.score += S.v * dt * 0.5; S.top = Math.max(S.top, S.v);
  control(P, dt);   items(dt); snowballs(dt); trails();
  plume(P, dt); if (S.pow.turbo > 0) { place(at, S.d - 0.8, P.u, P.a + 0.2); for (let i = 0; i < 2; i++) spark.emit(at.x + rand(0.25), at.y, at.z, rand(1), 1 + Math.random() * 2, -S.v * 0.5, 1, 0.35 + Math.random() * 0.3, 0.08, 0.5, 2, 0.4); }
  const z = zones(S.d), name = NAMES.reduce((a, b) => (z[b[0]] > z[a[0]] ? b : a)); if (S.zone !== name[1]) { S.zone = name[1]; text('zone', name[1]); $('zone').getAnimations().forEach((a) => { a.cancel(); a.play(); }); } audio.mood.night = z.village > 0.5 ? 1 : 0;
  show('poses', P.big && P.air); el('poses').dataset.done = P.done.join(' ');
  const race = S.mode === 'flags'; text('bells', race ? vi`${S.gates} cổng` : fmt(S.bells)); text('score', race ? mmss(S.time + S.pen) : fmt(S.score)); text('mult', race ? (S.pen ? vi`+${S.pen} giây` : '') : '×' + S.mult); text('alt', fmt(lerp(3147, 1500, p)) + ' m'); text('speed', Math.round(S.v * 3.6) + ' km/h'); $('bar').style.setProperty('--p', clamp((S.d - S.start) / (LENGTH - S.start), 0, 1));
}

/* ---------- race: two or three on one slope, each in a view of their own ---------- */
const FACE = ['heo', 'cho-coc', 'voi', 'gau', 'unicorn'], nameOfRacer = (s) => HERO[cast()[s.who]], tags = three(() => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ sizeAttenuation: false, depthTest: false, depthWrite: false, fog: false, toneMapped: false, transparent: true })); m.visible = false; m.renderOrder = 9; return m; });
function seats() { // what is written over each view, and the way down with everybody's face on it
  const box = $('race'), make = (tag, name, ...kids) => { const e = document.createElement(tag); e.className = name; e.append(...kids); return e; }, dots = make('div', 'dots'), row = make('div', 'seats'); box.replaceChildren(row, dots); box.style.setProperty('--n', racers.length);
  for (const s of racers) {
    const name = nameOfRacer(s), tint = TEAM[s.who], rank = make('b', 'rank num'), near = make('p', 'near'), pic = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), word = make('div', 'word num'), bells = make('span', ''), mult = make('span', 'mult'), speed = make('span', ''), dot = Object.assign(new Image(96, 96), { src: `guide/${FACE[cast()[s.who]]}.webp`, alt: '' });
    s.seat = { prompt: make('div', 'prompt', make('div', 'disc', pic), word), promptText: word, promptIcon: pic, toasts: make('div', 'toasts'), pow: make('div', 'pow'), poses: $('poses').cloneNode(true), end: make('div', 'end num'), bells, mult, speed, rank, near, dot }; s.seat.poses.removeAttribute('id'); s.seat.prompt.hidden = s.seat.poses.hidden = s.seat.end.hidden = true;
    const e = make('div', 'seat', make('div', 'top', rank, make('div', '', make('b', 'name', name), make('p', 'stat', bells, mult, speed), near, s.seat.pow)), s.seat.prompt, s.seat.toasts, s.seat.poses, s.seat.end); for (const x of [e, dot]) x.style.setProperty('--who', tint); row.append(e); dots.append(dot);
    { const t = tags[s.who], x = sheet(256, 72); x.font = '700 40px "Be Vietnam Pro", sans-serif'; const w = Math.min(252, x.measureText(name).width + 40); x.fillStyle = tint; x.beginPath(); x.roundRect(128 - w / 2, 2, w, 54, 27); x.moveTo(114, 55); x.lineTo(142, 55); x.lineTo(128, 71); x.fill(); x.fillStyle = '#1c1f4a'; x.textAlign = 'center'; x.fillText(name, 128, 43, 232); t.material.map?.dispose(); t.material.map = picture(x); t.material.needsUpdate = true; t.layers.disableAll(); for (const o of racers) if (o !== s) t.layers.enable(o.who + 1); } // over a head, for the others to see
  }
}
function labels() { // dancers share one stage: a name over each head, and there the news of that dancer. The points are at the top
  const box = $('race'); box.classList.remove('tall'); box.replaceChildren(...racers.map((s) => { const e = document.createElement('div'), news = document.createElement('div'), name = document.createElement('b'), i = 'ABC'[s.who]; e.className = 'over'; news.className = 'toasts'; name.className = 'name'; name.textContent = nameOfRacer(s); e.style.setProperty('--who', TEAM[s.who]); e.append(news, name); s.seat = { toasts: news, over: e, score: $(`meet${i}n`), mult: $(`meet${i}m`) }; text(`meet${i}s`, nameOfRacer(s)); return e; }));
}
const aloft = new THREE.Vector3(); function putLabels() { for (const s of racers) { aloft.copy(heroes[cast()[s.who]].root.position); aloft.y += 2.2; aloft.project(cam); s.seat.over.style.translate = `calc(${((aloft.x + 1) * innerWidth / 2).toFixed(1)}px - 50%) calc(${((1 - aloft.y) * innerHeight / 2).toFixed(1)}px - 100%)`; } }
let over = 0; // seconds since the last one came in
function race(real) {
  if (S.body) { const gone = racers.some((s, i) => !s.done && !tracker.bodies[i].present); lost = gone ? lost + real : 0; $('camBox').classList.toggle('lost', gone); show('stepIn', lost > 1.6); if (lost > 1.6) return; } // who is through the finish may go: the others still race
  const list = places(racers), lead = Math.max(...racers.map((s) => s.d)), last = racers.reduce((a, s) => (s.d < a.d ? s : a)); slow = 1;
  for (const s of list) as(s.who, () => {
    shake = 0; if (s.done) coast(real, berth(s.who, 1.9)); else ride(real, real, pull(lead - s.d) + (s.mult - 1) * 0.8, s === last ? Infinity : rein(s.d - last.d, last.v)); // bells in a row make faster
    s.shake = Math.max(0, s.shake - real * 1.6, shake); shake = 0; s.wantShot = null; if (!s.done && s.d >= LENGTH) home(s);
  });
  part(racers, real); const now = places(racers), quick = racers.reduce((a, s) => (s.v > a.v ? s : a)); audio.ride(quick.v, quick.p.vu / 9, quick.p.air);
  now.forEach((s, i) => { const { rank, near, dot } = s.seat, n = String(i + 1); if (rank.textContent !== n) { rank.textContent = n; pop(rank, [{ scale: 1.6 }, { scale: 1 }], 350); } dot.style.setProperty('--p', clamp((s.d - s.start) / (LENGTH - s.start), 0, 1));
    const line = racers.filter((o) => o !== s).map((o) => { const m = Math.round(o.d - s.d); return `${nameOfRacer(o)} ${m < 0 ? '↓' : '↑'} ${Math.abs(m)} m`; }).join('\n'); if (clock - (s.told ?? -1) > 0.25) { s.told = clock; near.textContent = line; } });
  if (racers.every((s) => s.done) && (over += real) > 2.4) podium();
}
const FINISH = [vi`Về nhất!`, vi`Về nhì!`, vi`Về ba!`];
function home(s) { // through the finish. The others race on
  s.done = 1 + racers.filter((o) => o.done).length; over = 0; s.pow.turbo = s.slide = 0; audio.mood.rush = 0; for (const id of ['prompt', 'poses']) show(id, false); aims[s.who].visible = false; text('end', FINISH[s.done - 1]); show('end', true); say(vi`${nameOfRacer(s)} về đích!`); audio.fx(s.done === 1 ? 'win' : 'cheer', 1); if (s.done === 1) firework();
}
function podium() { // all of them in one picture, the winner in the middle
  const [first] = places(racers); for (const s of racers) { s.d = LENGTH + 16; s.v = 0; s.p = newPlayer(); s.p.u = racers.length === 2 ? berth(s.who, -1.7) : [0, 1.75, -1.75][s.done - 1]; s.photos = []; s.pow.shield = 0; }
  setState('finish'); S.end = 1.01; S.boom = 0; S.shotName = vi`${nameOfRacer(first)} thắng!`; snap = true; facing = 1; tracker.calibrating = true; say(S.shotName); toast(S.shotName, mmss(first.time), 'gold');
}
function coast(dt, u = 0) { // past the finish: slower and slower, to the side where there is room
  S.v = damp(S.v, 0, 1.5, dt); if (S.v < 0.4) S.v = 0; S.d += S.v * dt; const p = S.p; p.vu = damp(p.vu, (u - p.u) * 2, 6, dt); p.u += p.vu * dt; p.crouch = 0; p.tumble = 0; if (p.air) { p.va -= 18 * dt; p.a += p.va * dt; if (p.a <= 0) land(p, 0); } plume(p, dt);
}
function trails() {
  const p = S.p, fresh = S.d - S.stepD > 0.55; if (fresh) S.stepD = S.d; const down = p.air || p.a > 0.01 ? 0 : 1, wide = 0.085 + 0.05 * clamp(Math.abs(p.vu) / 9, 0, 1);
  for (const { m, g, side } of grooves[S.who]) { const P = g.attributes.position, K = g.attributes.ink; if (fresh) { P.array.copyWithin(6, 0, P.array.length - 6); K.array.copyWithin(2, 0, K.array.length - 2); }
    for (const e of [0, 1]) { place(at, S.d - 0.6, p.u - p.vu * 0.03 + side * 0.18 + (e ? wide : -wide), 0.045); P.setXYZ(e, at.x, at.y, at.z); K.setX(e, down); } P.needsUpdate = K.needsUpdate = true; m.material.uniforms.zen.value.copy(world.sky.material.uniforms.amb.value).multiplyScalar(0.42); }
}

/* ---------- finish and postcard ---------- */
function finish() {
  setState('finish'); S.end = 0; S.boom = 0; slow = 1; show('stepIn', false); audio.fx('win'); say(vi`Về đích rồi! Giỏi quá!`); toast(vi`Về đích!`, vi`Chào mừng đến Sa Pa`, 'gold'); tracker.calibrating = true;
}
function firework() {
  place(at, S.d + ((state === 'finish' && S.end < 1) || game === 'party' ? 1 : -1) * (45 + Math.random() * 30), (Math.random() - 0.5) * 60, 20 + Math.random() * 14); const c = [[1, 0.25, 0.35], [1, 0.75, 0.2], [0.25, 0.9, 0.8], [1, 0.55, 0.85]][(Math.random() * 4) | 0];
  for (let i = 0; i < 80; i++) { const y = Math.random() * 2 - 1, a = Math.random() * 6.28, r = Math.sqrt(1 - y * y), s = 13 + Math.random() * 3; spark.emit(at.x, at.y, at.z, Math.cos(a) * r * s, y * s, Math.sin(a) * r * s, ...c, 1.7, 4, 0.75); } audio.fx('boom');
}
function shot(p) { // same instant, both sides: the hero in the air and you in front of the camera
  const g = document.createElement('canvas'), src = renderer.domElement, w = 880, h = 660, k = Math.max(w / src.width, h / src.height); g.width = w; g.height = h; g.getContext('2d').drawImage(src, (w - src.width * k) / 2, (h - src.height * k) / 2, src.width * k, src.height * k);
  let me = null; const v = camera.video; if (S.body && v.videoWidth) { me = document.createElement('canvas'); me.width = 360; me.height = 360; const s = Math.min(v.videoWidth, v.videoHeight), x = me.getContext('2d'); x.translate(360, 0); x.scale(-1, 1); x.drawImage(v, (v.videoWidth - s) / 2, (v.videoHeight - s) / 2, s, s, 0, 0, 360, 360); }
  S.photos.push({ g, me, name: p.done.length ? TRICK[p.done.at(-1)][0] : S.shotName ?? vi`Về đích Sa Pa`, n: game === 'party' ? S.time : p.done.length }); S.photos.sort((a, b) => b.n - a.n); S.photos.length = Math.min(3, S.photos.length);
}
async function postcard(sum) {
  await document.fonts.load('80px Bungee', vi`VÈO`).catch(() => {}); const c = $('card'), x = c.getContext('2d'), W = (c.width = 1080), H = (c.height = 1350); x.fillStyle = '#1c1f4a'; x.fillRect(0, 0, W, H);
  const zig = (y, col, s) => { x.fillStyle = col; for (let i = 0; i < W / 45; i++) { x.beginPath(); x.moveTo(i * 45, y); x.lineTo(i * 45 + 22.5, y + 24 * s); x.lineTo(i * 45 + 45, y); x.fill(); } }; zig(0, '#e6335a', 1); zig(28, '#ffc52e', 1); zig(H, '#e6335a', -1); zig(H - 28, '#ffc52e', -1);
  const ph = S.photos[0], framed = (im, cx, cy, w, h, r) => { x.save(); x.translate(cx, cy); x.rotate(r); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 30; x.shadowOffsetY = 12; x.fillStyle = '#fff'; x.fillRect(-w / 2 - 18, -h / 2 - 18, w + 36, h + 36); x.shadowColor = 'transparent'; x.drawImage(im, -w / 2, -h / 2, w, h); x.restore(); };
  x.textAlign = 'center'; x.fillStyle = '#ffc52e'; x.font = '150px Bungee, sans-serif'; x.fillText(sum.title, W / 2, 218);
  if (ph) { framed(ph.g, W / 2, 610, 880, 660, -0.02); if (ph.me) framed(ph.me, 850, 900, 290, 290, 0.09); }
  x.fillStyle = '#fff'; x.textAlign = 'left'; x.font = '700 44px "Be Vietnam Pro", sans-serif'; x.fillText(sum.head ?? (ph ? ph.name : sum.sub), 90, 1030, 900); x.font = '500 32px "Be Vietnam Pro", sans-serif'; x.fillStyle = '#b9c4ff'; x.fillText(sum.sub, 90, 1080, 900);
  const room = 900 / Math.max(3, sum.stats.length), wide = sum.stats.length === 2 ? 450 : room; sum.stats.forEach(([a, b], i) => { const at = 90 + i * wide; x.fillStyle = '#ffc52e'; x.font = '68px Bungee, sans-serif'; x.fillText(a, at, 1195, wide - 30); x.fillStyle = '#fff'; x.font = '500 30px "Be Vietnam Pro", sans-serif'; x.fillText(b, at, 1240, wide - 30); });
}
const mmss = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0').replace('.', comma)}`;
// what each mode counts, for the result panel and the postcard
function summary() {
  if (game === 'party') return partySummary();
  const top = [vi`Tốc độ cao nhất`, Math.round(S.top * 3.6) + ' km/h'], name = MODES[game][mode].name, s = Math.round(S.score), of = (v, a, b) => 1 + (v >= a) + (v >= b);
  if (racers.length > 1 && game === 'dance') { // most points, or the longest chain, wins
    const nho = mode === 'nho', key = (s) => (nho ? s.dance.level * 1000 + s.dance.right : Math.round(s.score)), tell = (s) => (nho ? vi`${s.dance.level} dáng` : fmt(s.score)), l = racers.slice().sort((a, b) => key(b) - key(a)), n = l.map((s) => `${1 + l.findIndex((o) => key(o) === key(s))}. ${nameOfRacer(s)}`);
    return { title: vi`QUẨY!`, head: key(l[0]) === key(l[1]) ? vi`Hòa nhau!` : vi`${nameOfRacer(l[0])} thắng!`, sub: vi`${name}, đêm hội Sa Pa`, value: 0, big: tell(l[0]), stars: 3, rows: l.map((s, i) => [n[i], tell(s)]), stats: l.map((s, i) => [tell(s), n[i]]) };
  }
  if (mode === 'nho') { const n = D.level; return { title: vi`QUẨY!`, sub: vi`Nhớ điệu, đêm hội Sa Pa`, value: n, big: vi`${n} dáng`, stars: of(n, 5, 7), rows: [[vi`Chuỗi dài nhất`, vi`${n} dáng`], [vi`Dáng nhảy đúng`, fmt(D.right)]], stats: [[n, vi`dáng liền`], [fmt(D.right), vi`dáng đúng`]] }; }
  if (game === 'smash') { const fast = [vi`Cú đập nhanh nhất`, `${Math.round(G.top)} km/h`], sub = vi`${name}, sân ruộng bậc thang`, title = vi`BỐP!`;
    if (mode === 'doi') { const [a, b] = G.points, i = a > b ? 0 : 1, w = heroes[[choice, rival()][i]].name; return { title, sub: vi`${w} thắng ${Math.max(a, b)} : ${Math.min(a, b)}`, value: 0, big: `${a} : ${b}`, stars: 3, rows: [[vi`Người thắng`, w], [vi`Loạt cầu dài nhất`, G.best], [vi`${heroes[choice].name} đập`, vi`${G.me.smashes} quả`], [vi`${heroes[rival()].name} đập`, vi`${G.op.smashes} quả`], fast], stats: [[`${a}:${b}`, vi`tỉ số`], [G.best, vi`chạm liền`], [Math.round(G.top), 'km/h']] }; }
    if (mode === 'ben') return { title, sub, value: G.hits, big: vi`${G.hits} chạm`, stars: of(G.hits, 25, 60), rows: [[vi`Loạt dài nhất`, G.best], [vi`Đúng khoảnh khắc`, G.perfect], fast], stats: [[G.hits, vi`lần chạm`], [G.best, vi`liền nhau`], [Math.round(G.top), 'km/h']] };
    if (mode === 'bia') return { title, sub, value: G.score, big: fmt(G.score), stars: of(G.targets, 5, 10), rows: [[vi`Trúng trống`, G.targets], [vi`Cú đập`, G.smashes], [vi`Đúng khoảnh khắc`, G.perfect], fast], stats: [[fmt(G.score), vi`điểm`], [G.targets, vi`trúng trống`], [Math.round(G.top), 'km/h']] };
    const beaten = G.level + (G.champion ? 1 : 0); return { title, sub: G.champion ? vi`Vô địch giải làng!` : sub, value: G.score, big: fmt(G.score), stars: of(beaten, 1, 3), rows: [[vi`Đối thủ đã hạ`, `${beaten}/${G.foes.length}`], [vi`Điểm ghi được`, G.won], [vi`Đập ăn điểm`, G.winners], [vi`Loạt cầu dài nhất`, G.best], fast], stats: [[fmt(G.score), vi`điểm`], [`${beaten}/${G.foes.length}`, vi`đối thủ`], [Math.round(G.top), 'km/h']] }; }
  if (game === 'dance') { const c = D.counts; return { title: vi`QUẨY!`, sub: vi`${name}, đêm hội Sa Pa`, value: s, big: fmt(s), stars: of(s, 4500, 7500), rows: [[vi`Đỉnh`, c[0]], [vi`Đẹp`, c[1]], [vi`Được`, c[2]], [vi`Hụt nhịp`, c[3]], [vi`Chuỗi dài nhất`, D.max]], stats: [[fmt(s), vi`điểm`], [c[0], vi`lần đỉnh`], [D.max, vi`liền nhịp`]] }; }
  if (racers.length > 1) { const l = places(racers), n = l.map(nameOfRacer); return { title: vi`VÈO!`, head: vi`${n[0]} thắng!`, sub: vi`${name}, Fansipan → Sa Pa`, value: 0, big: mmss(l[0].time), stars: 3, rows: l.map((s, i) => [`${i + 1}. ${n[i]}`, mmss(s.time)]), stats: l.map((s, i) => [mmss(s.time), `${i + 1}. ${n[i]}`]) }; } // no line on the leaderboard: help for those behind makes the time no record
  if (mode === 'flags') { const t = Math.round((S.time + S.pen) * 10) / 10, all = S.items.filter((o) => o.gate).length; return { title: vi`VÈO!`, sub: vi`Đua cờ xuống Sa Pa`, value: -t, big: mmss(t), stars: 1 + (S.gates >= all * 0.7) + (S.gates >= all * 0.92), rows: [[vi`Cổng qua được`, `${S.gates}/${all}`], [vi`Bị cộng`, vi`${S.pen} giây`], top], stats: [[mmss(t), vi`thời gian`], [`${S.gates}/${all}`, vi`cổng cờ`]] }; }
  if (mode === 'walls') { const all = S.items.filter((o) => o.k === 'wall').length; return { title: vi`VÈO!`, sub: vi`Tường dáng, Fansipan`, value: s, big: fmt(s), stars: 1 + (S.passed >= all * 0.5) + (S.passed >= all * 0.85), rows: [[vi`Tường lọt qua`, `${S.passed}/${all}`], [vi`Chuông`, fmt(S.bells)], top], stats: [[fmt(s), vi`điểm`], [`${S.passed}/${all}`, vi`bức tường`]] }; }
  return { title: vi`VÈO!`, sub: vi`Fansipan 3.147 m → Sa Pa 1.500 m`, value: s, big: fmt(s), stars: of(s, 5001, 9001), rows: [[vi`Chuông`, fmt(S.bells)], [vi`Tuyệt chiêu`, fmt(S.tricks)], [vi`Lần ngã`, fmt(S.hits)], top], stats: [[fmt(s), vi`điểm`], [fmt(S.bells), vi`chuông`], [fmt(S.tricks), vi`tuyệt chiêu`]] };
}
/* ---------- high scores ---------- */
const HERO = [vi`Bé Mận`, vi`Cộc`, vi`Voi Đôn`, vi`Gấu Trăng`, vi`Công chúa`], store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { if (!debug) try { localStorage.setItem(k, v); } catch { /* storage blocked: the board lasts until the page closes */ } } };
let tough = [0, 1, 2, 3].find((n) => String(n) === store.get('veo-hard')) ?? 1; // the difficulty of whoever plays alone against the computer: easy, medium, hard, impossible
let scores = null, mine = null, sent = null; // mine: this run in the local list. sent: the same run as sent to the shared board
const shared = {}, uuid = () => crypto.randomUUID?.() ?? '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (+c / 4)))).toString(16));
let player = store.get('veo-player'); if (!/^[0-9a-f-]{36}$/.test(player ?? '')) store.set('veo-player', (player = uuid())); // random, says nothing about who you are; lets the board keep one line per player
async function sync(m, body) { // the shared board, or null when it cannot be reached
  if (body && debug) return null; // test runs never reach the real board
  try { const r = await fetch(body ? 'api/scores' : `api/scores?m=${m}`, { ...(body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), keepalive: true }), signal: AbortSignal.timeout(7000) }); if (!r.ok) throw new Error(r.status); shared[m] = await r.json(); } catch { shared[m] = null; }
  return shared[m];
}
const placed = (b) => Object.entries(PERIODS).flatMap(([p, name]) => { const k = b[p].findIndex((e) => e.me && e.v === sent.v) + 1; return k ? [vi`hạng ${k} ${name.toLowerCase()}`] : []; }).join(', ');
const cap = (t) => t && t[0].toUpperCase() + t.slice(1);
async function send() { // called when a run ends, and again if the player changes the name
  if (!sent) return; const now = sent, b = await sync(sent.m, { ...sent, pid: player, n: $('nick').value.trim().slice(0, NAME) }); if (sent !== now) return;
  text('rRank', b ? cap(placed(b)) || vi`Chưa vào top 10. Thử lại nhé!` : ranks() ? vi`${cap(ranks())} trên máy này` : ''); if ($('board').open) drawBoard();
}
function loadScores() { // read again each time, so two open tabs do not wipe each other's scores
  const saved = store.get('veo-board'); if (debug && scores) return; if (saved || !scores) scores = parse(saved); if (mine) mine = scores.find((e) => e.t === mine.t && e.m === mine.m) ?? null; if (saved) return;
  for (const m of Object.values(MODES).flatMap(Object.keys)) { const v = store.get('veo-best' + (m === 'classic' ? '' : '-' + m)); if (v !== null && +v && !scores.some((e) => e.m === m)) scores.push({ m, v: +v, n: vi`Kỷ lục cũ`, h: -1, t: 0 }); } // records from before there was a board
}
const saveScores = () => store.set('veo-board', JSON.stringify((scores = prune(scores))));
const points = (m, v) => (m === 'flags' ? mmss(-v) : m === 'nho' ? vi`${v} dáng` : m === 'ben' ? vi`${v} chạm` : fmt(v));
const ranks = () => Object.entries(PERIODS).flatMap(([p, name]) => { const k = mine ? rank(scores, mine, p) : 0; return k > 0 && k <= 10 ? [vi`hạng ${k} ${name.toLowerCase()}`] : []; }).join(', ');
function drawBoard() {
  const m = $('boardMode').value, p = document.querySelector('input[name=period]:checked').value, all = shared[m], list = all ? all[p] : all === null ? top(scores, m, p) : [], when = new Intl.DateTimeFormat(LOCALE, { ...(p === 'day' ? { hour: '2-digit', minute: '2-digit' } : p === 'week' ? { weekday: 'short', day: 'numeric', month: 'numeric' } : { day: '2-digit', month: '2-digit', year: '2-digit' }), ...(all && { timeZone: 'Asia/Ho_Chi_Minh' }) });
  const own = (e) => e.me || (!all && mine && e.t === mine.t && e.m === mine.m), at = list.findIndex(own) + 1, best = all && !at && list.length === SIZE && top(scores, m, p)[0], rows = all === undefined ? [] : [...list, ...Array(Math.max(0, 3 - list.length))]; // the podium always has three steps: a free one waits for somebody
  $('boardRows').replaceChildren(...rows.map((e, i) => {
    const li = document.createElement('li'), add = (to, tag, cls, t = '') => { const c = document.createElement(tag); c.className = cls; c.textContent = t; to.append(c); return c; }; li.className = (i < 3 ? `pod p${i + 1}` : 'line') + (e ? (own(e) ? ' me' : '') : ' free'); if (e && own(e)) li.setAttribute('aria-current', 'true');
    li.style.setProperty('--i', i); add(li, 'b', 'k', i + 1); const face = add(li, 'span', 'face', HERO[e?.h] ? '' : '?'); if (!e) { add(li, 'span', 'n', vi`Chờ bạn`); return li; }
    li.style.setProperty('--w', e.v > 0 ? e.v / list[0].v : list[0].v / e.v); if (HERO[e.h]) face.append(Object.assign(new Image(96, 96), { src: `guide/${FACE[e.h]}.webp`, alt: e.n && e.n !== HERO[e.h] ? HERO[e.h] : '' })); // times are kept negative, so the shortest one is the longest bar
    add(li, 'span', 'n', e.n || HERO[e.h]); add(li, 'strong', 'v', points(m, e.v)); add(li, 'small', 't', e.t ? when.format(e.t) : vi`trước đây`); return li;
  }));
  text('boardMine', all && at ? vi`Bạn đang đứng hạng ${at}!` : best ? vi`Điểm của bạn: ${points(m, best.v)}. Vượt ${points(m, list.at(-1).v)} để vào top 10!` : '');
  text('boardNote', all ? vi`Bảng chung của mọi người chơi, tính theo giờ Việt Nam.` : all === null ? vi`Không kết nối được bảng chung. Đây là điểm trên máy này.` : ''); text('boardEmpty', list.length ? '' : all === undefined ? vi`Đang tải bảng…` : vi`${PERIODS[p]} chưa có điểm nào. Chơi một ván để đứng đầu!`);
}
for (const [g, name] of [['ski', vi`VÈO! Trượt tuyết`], ['dance', vi`QUẨY!`], ['smash', vi`BỐP! Cầu lông`], ['party', vi`HỘI! Trò hội làng`]]) { const o = document.createElement('optgroup'); o.label = name; for (const [k, m] of Object.entries(MODES[g])) if (k !== 'doi') o.append(new Option(m.name, k)); $('boardMode').append(o); }
Object.entries(PERIODS).forEach(([k, name], i) => { const l = document.createElement('label'); l.append(Object.assign(document.createElement('input'), { type: 'radio', name: 'period', value: k, checked: !i, onchange: drawBoard }), name); $('periods').append(l); });
const openMode = () => { const m = $('boardMode').value; if (!shared[m] || sent?.m !== m) { delete shared[m]; sync(m).then(() => $('boardMode').value === m && drawBoard()); } drawBoard(); }; // the answer to the last run already marks the player's own line
$('boardMode').onchange = openMode;
document.querySelectorAll('.boardBtn').forEach((b) => (b.onclick = () => { loadScores(); $('boardMode').value = mode === 'doi' ? 'giai' : mode; openMode(); $('board').showModal(); }));
$('nick').oninput = () => { const n = $('nick').value.trim().slice(0, NAME); store.set('veo-nick', n); loadScores(); if (mine) { mine.n = n || HERO[mine.h]; saveScores(); } };
$('nick').onchange = send;
$('nick').onkeydown = (e) => { if (e.key === 'Enter') $('nick').blur(); };

function results() {
  const sum = summary(); mine = null; loadScores(); const old = top(scores, mode, 'all')[0]?.v, rec = old === undefined || sum.value > old, nick = $('nick').value.trim() || store.get('veo-nick')?.slice(0, NAME) || ''; $('nick').value = nick; $('nick').placeholder = HERO[choice];
  mine = sum.value ? { m: mode, v: sum.value, n: nick || HERO[choice], h: choice, t: Date.now() } : null; if (mine) { scores.push(mine); saveScores(); } show('who', !!mine); sent = mine && { m: mode, v: sum.value, h: choice, id: uuid() }; text('rRank', sent ? vi`Đang gửi điểm lên bảng chung…` : ''); send();
  show('rHead', !!sum.head); text('rHead', sum.head ?? ''); text('rScore', sum.big); $('rows').replaceChildren(...sum.rows.flatMap(([a, b]) => [['dt', a], ['dd', b]].map(([t, v]) => Object.assign(document.createElement(t), { textContent: v })))); text('rBest', !mine ? '' : rec ? vi`Kỷ lục mới của bạn!` : vi`Kỷ lục của bạn: ` + points(mode, old));
  $('stars').dataset.n = sum.stars; $('stars').setAttribute('aria-label', vi`${sum.stars} trên 3 sao`); text('rHint', S.body ? vi`${[vi`Giơ`, vi`Cả hai giơ`, vi`Cả ba giơ`][heads() - 1]} hai tay lên để chơi lại` : ''); setState('results'); show('ring2', S.body); hold = 0; rested = false; postcard(sum);
}

/* ---------- dance ---------- */
function hud0() { // clears what the last game left behind
  const d = game === 'dance'; show('bellBox', game === 'ski'); $('pow').innerHTML = ''; $('toasts').replaceChildren(); $('track').replaceChildren(); for (const k of ['alt', 'speed', 'mult']) text(k, ''); text('score', d && mode === 'nho' ? vi`Vòng 1` : S.mode === 'flags' ? mmss(0) : '0'); text('zone', game === 'ski' ? '' : MODES[game][mode].name); $('bar').style.setProperty('--p', 0);
}
function startDance() {
  const song = SONGS[mode] ?? SONGS.cho, recall = mode === 'nho', chain = recall ? [RECALL[(Math.random() * RECALL.length) | 0]] : [], cards = new Map(); // the cards and the chain are the same for everybody, what has been hit is not
  for (const s of racers) s.dance = { song, recall, t: -0.12, beat: 0, spb: 60 / song.bpm, notes: recall ? [] : buildDance(song), end: recall ? Infinity : song.chart.length * 4, cards, combo: 0, max: 0, counts: [0, 0, 0, 0], lastKey: -9, pose: null, heat: 0, pop: 0, level: 0, right: 0, lives: 3, chain };
  D = S.dance; if (racers.length > 1) { ['A', 'B', 'C'].forEach((k, i) => show(`meet${k}`, i < racers.length)); text('meetMid', ''); text('meetNote', MODES.dance[mode].name); show('meetBar', true); $('meetBar').style.setProperty('--p', 0); }
  setState('dance'); audio.ride(0, 0, false);
  if (recall) { audio.play('cho'); grow(); round(8); }
  else audio.play(mode, { bars: song.chart.length, quiet: barsOf(song.chart, '!'), loud: [...song.chart].flatMap((c, i) => (/[A-Z]/.test(c) ? [i - 1, i] : [])) });
}
const each = (f) => racers.forEach((_, i) => as(i, f));
function grow() { const left = RECALL.filter((k) => k !== D.chain.at(-1)); D.chain.push(left[(Math.random() * left.length) | 0]); }
function round(at) { each(() => { D.called = false; D.round = recallRound(at, D.chain); D.notes = D.lives ? [...D.round.show, ...D.round.ask] : []; }); toast(vi`Xem kỹ nhé`, vi`${D.chain.length} dáng`, '', $('toasts')); }
function danceKey(k) {
  D.lastKey = D.t; let near = null, gap = 0.28; for (const n of D.notes) if (!n.done && !n.show) for (const h of n.hits) { const g = Math.abs(h.at * D.spb - D.t); if (!h.best && h.pose.key === k && g < gap) { gap = g; near = h; } }
  if (near) { near.best = gap < 0.13 ? 1 : 0.72; } // nail() answers on the next frame
}
// The moment a move lands, everything answers at once: card, hit line, floor, hands, crowd, hero, camera frame and sound.
// It fires when the pose matches, not when the card ends, so the player knows which move did it.
const pop = (e, frames, ms) => calm || e?.animate(frames, { duration: ms, easing: 'cubic-bezier(.2,.9,.3,1)' });
const hand = new THREE.Vector3(), SPARK = { '#ffc52e': [1, 0.72, 0.18], '#4ff0c0': [0.25, 1, 0.72] };
function nail(n, h) {
  h.hit = true; D.combo++; D.max = Math.max(D.max, D.combo); D.pop = 1; const k = D.combo, hot = k >= 8, col = n.gold || hot ? '#ffc52e' : '#4ff0c0', rgb = SPARK[col]; audio.fx('hit', k);
  const card = D.cards.get(n.at), many = racers.length > 1, i = n.hits.indexOf(h); if (many && card) { const dot = document.createElement('i'); dot.style.cssText = `--who:${TEAM[S.who]};--j:${h.at - n.at};--i:${S.who - (racers.length - 1) / 2}`; card.append(dot); } // who has got it
  let g = many ? null : card?.querySelectorAll('svg')[i]; if (g) { if (n.hidden) { g.insertAdjacentHTML('afterend', figure(h.pose)); const v = g.nextElementSibling; v.style.cssText = g.style.cssText; g.remove(); g = v; } g.classList.add('ok'); g.insertAdjacentHTML('beforeend', '<path class="tick" d="M70 80l9 9 17-20"/>'); pop(g, [{ scale: 1 }, { scale: 1.5, offset: 0.3 }, { scale: 1 }], 420); }
  pop($('hitRing'), [{ scale: 0.3, opacity: 1 }, { scale: 1.9, opacity: 0 }], 480); pop(el('score'), [{ scale: 1.22 }, { scale: 1 }], 300); pop(el('mult'), [{ scale: 1.5 }, { scale: 1 }], 350); if (S.body) pop($('camBox'), [{ borderColor: col, scale: 1.05 }, { borderColor: '#fff', scale: 1 }], 500);
  stage.hit(D.beat, col); const m = calm ? 3 : n.gold || hot ? 16 : 10;
  for (const a of heroes[cast()[S.who]].arms) { hand.set(0, -0.36, 0).applyMatrix4(a.e.matrixWorld); for (let j = 0; j < m; j++) { const q = Math.random() * 6.28, f = 1.2 + Math.random() * 2.6; spark.emit(hand.x, hand.y, hand.z, Math.cos(q) * f, Math.sin(q) * f + 1, rand(1.2), ...rgb, 0.65, 4, 0.13 + Math.random() * 0.12); } }
  if (hot && !calm) for (const x of [-3, 3]) { place(at, S.d, x, DECK); for (let j = 0; j < 14; j++) spark.emit(at.x, at.y, at.z, -Math.sign(x) * Math.random() * 0.9, 5 + Math.random() * 4, rand(0.7), 1, 0.45 + Math.random() * 0.4, 0.12, 0.9, 7, 0.2); } // fountains while the streak is hot
  if (k % 10 === 0) { firework(); firework(); toast(vi`${k} động tác liền!`, vi`cả hội đang nhìn bạn`, 'gold'); say(vi`${k} động tác liền!`); }
}
function judge(n) {
  n.done = true; if (n.show) return; const s = noteScore(n), r = rate(s), card = D.cards.get(n.at); if (card && racers.length === 1) card.dataset.r = r;
  if (D.recall) { if (s >= 0.55) { D.right++; if (!n.hits[0].hit) audio.fx('bell', D.right % 10); } else D.round.miss = true; return; }
  if (n.freeze) { if (s > 0.75) { toast(vi`Như tượng!`, vi`điểm nhân đôi`, 'gold'); audio.fx('trick', 2); stage.hit(D.beat, '#9fe0ff'); for (let i = 0; i < (calm ? 10 : 40); i++) { const a = i * 2.4; place(at, S.d, S.p.u + Math.cos(a) * 0.9, S.p.a + (i % 10) * 0.2); spark.emit(at.x, at.y, at.z + Math.sin(a) * 0.9, 0, 0.5, 0, 0.4, 0.8, 1, 1, -0.5, 0.16); } } else toast(vi`Nhúc nhích rồi!`, '', 'bad'); S.score = dancePoints(D.notes); return; }
  D.counts[r]++; S.score = dancePoints(D.notes); const [, word, kind] = RATES[r]; toast(n.gold && r < 2 ? vi`Vàng rực!` : word, D.combo > 2 ? vi`${D.combo} động tác liền` : '', n.gold && r < 2 ? 'gold' : kind);
  if (n.gold && r < 2) { firework(); firework(); S.shotName = n.name; S.wantShot = S.p; audio.fx('trick', 3); }
}
function dance(dt, forced) {
  each(() => step(dt, forced)); const many = racers.length > 1; if (S.body) { const gone = tracker.bodies.some((b, i) => !b.present && racers[i].dance.lives); lost = gone ? lost + dt : 0; $('camBox').classList.toggle('lost', gone); show('stepIn', lost > 1.6 && !many); } // the others dance on
  if (D.recall) turns(); each(() => { if (D.recall || D.over) text('mult', '♥'.repeat(D.lives)); else text('mult', D.combo > 2 ? (many ? `×${D.combo}` : vi`${D.combo} động tác liền`) : ''); if (many) text('score', mode === 'nho' ? D.level : fmt(S.score)); else if (D.recall) text('score', vi`Vòng ${Math.max(1, D.chain.length - 1)}`); else if (!D.over) text('score', fmt(S.score)); });
  const best = Math.max(...racers.map((s) => s.dance.level)), p = mode === 'nho' ? best / 12 : clamp(D.beat / D.end, 0, 1); if (!D.over) $(many ? 'meetBar' : 'bar').style.setProperty('--p', p); if (many && D.recall) text('meetMid', vi`Vòng ${Math.max(1, D.chain.length - 1)}`);
  $('lane').dataset.hot = racers.some((s) => s.dance.combo >= 8); as(Math.max(0, racers.findIndex((s) => s.dance.lives)), () => lane(D.beat));
  if (many) { const q = racers.find((s) => s.wantShot); if (q && q !== S) { S.wantShot = q.wantShot; S.shotName = q.shotName; q.wantShot = null; } } // the picture shows all of them
  if (D.beat > D.end + 1) results();
}
function step(dt, forced) { // one dancer
  D.t = (forced ? null : audio.songTime()) ?? D.t + dt; const t = D.t, beat = (D.beat = t / D.spb), b = me(), live = S.body && b.present; S.time += dt;
  D.pose = null; D.still = false;
  for (const n of D.notes) {
    if (n.freeze) { const a = n.at * D.spb, z = a + n.len * D.spb; if (t > a - 0.1 && t < z) { D.still = true; if (!n.said) { n.said = true; if (!S.who) { toast(vi`Đứng im!`, vi`đừng nhúc nhích`, 'gold', $('toasts')); say(vi`Đứng im!`); } } } if (t > a + 0.7 && t < z - 0.15) { n.seen++; n.still += S.body ? +(live && b.motion < 0.9) : +(D.lastKey < a + 0.2); } if (t >= z && !n.done) judge(n); continue; }
    for (const h of n.hits) { const at = h.at * D.spb; if (live && !n.done && inWindow(t, at, n.every * D.spb)) h.best = Math.max(h.best, match(b, h.pose)); if (!n.show && !h.hit) { if (h.best >= HIT) nail(n, h); else if (!h.gone && t > at + 0.45) { h.gone = true; D.combo = 0; } } if (!n.hidden && beat > h.at - 0.4 && beat < h.at + n.every) D.pose = h.pose; }
    if (!n.done && t > n.hits.at(-1).at * D.spb + 0.46) judge(n);
  }
  D.heat = damp(D.heat, D.still ? 0 : clamp(0.25 + D.combo * 0.04, 0, 1), 3, dt); D.pop = Math.max(0, D.pop - dt / 0.38);
}
function turns() { // "Nhớ điệu": everybody repeats the same chain, and it grows as long as one of them knows it. Who has no life left watches the others
  const { beat } = D; if (!D.called && beat > D.round.turn) { D.called = true; toast(vi`Đến lượt bạn!`, S.body ? vi`nhảy lại từ đầu` : vi`bấm lại từ đầu`, 'gold', $('toasts')); say(vi`Đến lượt bạn!`); }
  if (beat <= D.round.end) return; let known = false;
  each(() => { if (!D.lives) return; if (D.round.miss) { D.lives--; toast(vi`Nhầm mất rồi`, D.lives ? vi`còn ${D.lives} mạng` : '', 'bad'); } else { known = true; D.level = D.chain.length; S.score += D.level * 100; toast(vi`Nhớ siêu!`, vi`${D.level} dáng`, 'gold'); firework(); S.shotName = vi`Nhớ ${D.level} dáng`; S.wantShot = S.p; } });
  if (racers.every((s) => !s.dance.lives) || D.chain.length >= 12 && known) return each(() => { D.end = beat + 2; D.recall = false; D.over = true; D.notes = []; });
  if (known) grow(); round(Math.ceil(beat / 4) * 4 + 2);
}
const hitX = 0.24; let ppb = 80;
function lane(beat) { // the whole track slides as one layer; cards join and leave at its ends
  const want = clamp(innerWidth * 0.06, 54, 88); if (want !== ppb) { ppb = want; $('lane').style.setProperty('--b', ppb + 'px'); } $('track').style.transform = `translate3d(${(-beat * ppb).toFixed(1)}px,0,0)`; const far = (innerWidth * (1 - hitX)) / ppb + 1;
  for (const n of D.notes) if (!D.cards.has(n.at) && n.at - beat < far && n.at + n.len - beat > -1) {
    const e = document.createElement('div'); e.className = `card${n.gold ? ' gold' : ''}${n.freeze ? ' freeze' : ''}${n.every > 1 ? ' slow' : ''}`; e.style.setProperty('--at', n.at); e.style.setProperty('--len', n.len);
    e.innerHTML = `<b>${n.show || n.hidden ? '' : n.name}</b>` + n.hits.map((h) => (n.hidden ? '<svg viewBox="0 0 100 100"><text class="q" x="50" y="75" text-anchor="middle">?</text></svg>' : figure(h.pose, !S.body))).join(''); [...e.querySelectorAll('svg')].forEach((g, i) => g.style.setProperty('--j', n.hits[i].at - n.at)); $('track').append(e); D.cards.set(n.at, e); e.until = n.at + n.len;
  }
  for (const [n, e] of D.cards) if (e.until - beat < -innerWidth * hitX / ppb - 1) { e.remove(); D.cards.delete(n); }
}
$('save').onclick = () => $('card').toBlob(async (b) => {
  const f = new File([b], 'veo-fansipan.png', { type: 'image/png' }); if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
});

/* ---------- badminton ---------- */
// sides[0] is the player, sides[1] the opponent or the second player
const stance = () => ({ key: { l: 0, r: 0 }, hand: 'R', kind: 'down', k: 9, w: 0, up: 0, vu: 0, step: 0 }), RACKET = [racket('#ffc52e'), racket('#ff5a8a')], views = [1, -1].map((side) => ({ side, eye: new THREE.Vector3(), look: new THREE.Vector3(), snap: true }));
let sides = [stance(), stance()], stop = 0;
const LAG = 0; // seconds. A webcam shows a move about 0.05 s late, but a swing is recognised about as long before the racket would touch, so the two cancel. Good hits judged late: raise it; judged early: lower it
const twin = () => mode === 'doi' && (state === 'count' || state === 'rally'), rival = (i = G?.level ?? 0) => (mode === 'giai' ? [0, 1, 2, 3].filter((k) => k !== choice)[i] : partner), who = (side) => heroes[side === 1 ? choice : rival()].name;
function startRally() { stop = 0; setState('rally'); if (mode === 'giai') toast(who(-1), vi`trận 1 trong 3`, 'gold'); }
function rallyKey(side, k, on, live) { // left and right step, up lifts, down smashes; the way you step is the way you aim
  const V = sides[side === 1 ? 0 : 1]; if (k === 'l' || k === 'r') { V.key[k] = on ? 1 : 0; return; } if (on && live) G.swing({ kind: k === 'u' ? 'up' : 'down', aim: (V.key.r - V.key.l) * 0.85, power: 0.6, hand: 'R' }, 0, side);
}
function human(side, dt, now) {
  const p = G.at(side), V = sides[side === 1 ? 0 : 1], b = side === 1 ? tracker.body : tracker.mate; if (!S.body) return { x: clamp((p.x * side) / SIDE + (V.key.r - V.key.l) * 0.6, -1, 1) };
  const s = b.takeSwing(), jump = b.takeJump(); if (s) G.swing(s, clamp(now - s.t, 0, 0.3) + LAG, side); if (!b.present || !b.base) return {}; if (jump) { V.up = 0.01; V.vu = 3.4; }
  return { x: clamp(((b.x - b.base.x) / b.base.w) * (G.duo ? 1.5 : 1.15), -1, 1), jump }; // only where the feet are: a swing tilts the shoulders, and that must not move the hero
}
const KIND = { smash: vi`Đập!`, jump: vi`Nhảy đập!`, clear: vi`Phông cầu`, lift: vi`Cứu cầu`, drive: vi`Tạt ngang`, drop: vi`Bỏ nhỏ` };
function react(e) {
  const V = e.who && sides[e.who === 1 ? 0 : 1], mine = e.who && G.human(e.who), dust = (n, x, y, z, c, f, life = 0.5, size = 0.14) => { court.world(at, x, y, z); for (let i = 0; i < (calm ? n / 4 : n); i++) spark.emit(at.x, at.y, at.z, rand(f), rand(f) + f * 0.3, rand(f), ...c, life, 5, size); };
  if (e.k === 'hit') { V.k = 0.35; V.w = 1; V.hand = e.hand ?? 'R'; V.kind = e.kind === 'drive' ? 'side' : e.kind === 'lift' || e.kind === 'drop' ? 'up' : 'down'; audio.fx(e.hard ? 'smash' : 'pock', e.q); if (e.at) dust(e.hard ? 26 : e.perfect ? 16 : 6, e.at.x, e.at.y, e.at.z, e.perfect ? [0.25, 1, 0.72] : [1, 0.75, 0.25], e.hard ? 5 : 3);
    if (e.hard) { stop = calm ? 0 : 0.07; shake = calm ? 0 : e.jump ? 0.6 : 0.4; } if (mine && !e.serve && (e.hard || e.perfect)) toast(e.hard ? KIND[e.kind] : vi`Chuẩn!`, e.hard ? `${Math.round(e.kmh)} km/h${e.perfect ? vi`, chuẩn khoảnh khắc` : ''}` : KIND[e.kind], e.perfect ? 'gold' : ''); }
  if (e.k === 'air') { Object.assign(V, { k: 0.2, w: 1, kind: 'down' }); audio.fx('swish'); }
  if (e.k === 'far') { audio.fx('swish'); toast(vi`Với không tới!`, e.dir > 0 ? vi`bước sang phải →` : vi`← bước sang trái`, 'bad'); }
  if (e.k === 'miss') { Object.assign(V, { k: 0.35, w: 1, kind: 'up' }); audio.fx('swish'); }
  if (e.k === 'land') { audio.fx('drop'); dust(e.hard ? 24 : 10, e.at.x, 0.1, e.at.z, [1, 0.9, 0.7], 2.4); }
  if (e.k === 'point') { const good = e.who === 1 || G.duo; if (mode !== 'ben' && good) { court.joy = 1; audio.fx('cheer', e.hard ? 1.5 : 1); } if (G.duo) toast(vi`${who(e.who)} ghi điểm!`, `${G.points[0]} : ${G.points[1]}`, 'gold'); else if (mode === 'ben') toast(vi`Rơi cầu`, G.lives ? vi`còn ${G.lives} quả` : '', 'bad'); else toast(good ? vi`Ghi điểm!` : vi`Mất điểm`, good ? `+${fmt(e.pts)}` : '', good ? 'gold' : 'bad'); if (good && e.hard && S.photos.length < 3) { S.shotName = vi`Đập ăn điểm`; S.wantShot = S.p; } }
  if (e.k === 'target') { court.bang(e.i); audio.fx('gong', G.combo); toast(vi`Trúng trống!`, `+${fmt(e.pts)}${G.combo > 1 ? vi`, liền ${G.combo}` : ''}`, 'gold'); dust(40, e.at.x, 1, -5, [1, 0.72, 0.18], 6, 0.8, 0.2); if (S.photos.length < 3) { S.shotName = vi`Trúng trống`; S.wantShot = S.p; } }
  if (e.k === 'beat') { toast(vi`Hạ ${who(-1)}!`, `+${fmt(e.pts)}`, 'gold'); audio.fx('win'); } if (e.k === 'meet') toast(who(-1), vi`trận ${e.level + 1} trong ${G.foes.length}`, 'gold');
  if (e.k === 'over') { S.end = 0; if (e.champion) { audio.fx('win'); court.joy = 2; toast(G.duo ? vi`${who(G.points[0] > G.points[1] ? 1 : -1)} thắng!` : vi`Vô địch!`, '', 'gold'); if (!S.photos.length) { S.shotName = vi`Vô địch`; S.wantShot = S.p; } } else if (!S.photos.length) { S.shotName = MODES.smash[mode].name; S.wantShot = S.p; } }
}
function rally(dt, now) {
  if (S.body) { const gone = !G.over && (!tracker.body.present || (G.duo && !tracker.mate.present)); lost = gone ? lost + dt : 0; $('camBox').classList.toggle('lost', gone); show('stepIn', lost > 1.6); if (lost > 1.6) return; }
  if (stop > 0) { stop -= dt; dt *= 0.08; } S.time += dt; G.update(dt, human(1, dt, now), G.duo ? human(-1, dt, now) : undefined); G.take().forEach(react);
  text('score', mode === 'ben' ? vi`${G.hits} chạm` : mode === 'bia' ? fmt(G.score) : `${G.points[0]} : ${G.points[1]}`); text('mult', mode === 'ben' ? '♥'.repeat(G.lives) : G.run > 2 ? vi`${G.run} chạm liền` : ''); text('zone', mode === 'bia' ? vi`${Math.ceil(G.left)} giây` : mode === 'ben' ? vi`Bền cầu` : vi`${who(1)} đấu ${who(-1)}`); $('bar').style.setProperty('--p', mode === 'bia' ? G.left / 60 : mode === 'ben' ? Math.min(1, G.hits / 100) : Math.max(...G.points) / (G.duo ? DUO : TO));
  cue(1); if (G.duo) cue(-1); if (G.over && (S.end += dt) > 2.4) results();
}
const LOOKS = { high: ['p-one', vi`Đập xuống!`], low: ['p-low', vi`Hất lên!`], serve: ['p-low', vi`Vung tay giao cầu`] };
function cue(side) { // what to do next, in the corner: the rings on the court show when
  const id = side === 1 ? 'cue1' : 'cue2', el = $(id), due = G.due(side), serve = G.phase === 'serve' && G.server === side, far = due === null ? 0 : G.step(side); show(id, serve || due !== null); if (!serve && due === null) return;
  const [icon, word] = LOOKS[serve ? 'serve' : G.shot.meet.high ? 'high' : 'low'], label = far ? (far > 0 ? vi`Bước phải →` : vi`← Bước trái`) : S.body ? word : `${word} ${G.duo && side === 1 ? (icon === 'p-one' ? 'S' : 'W') : icon === 'p-one' ? '↓' : '↑'}`;
  if (el.dataset.t !== label) { el.dataset.t = label; el.lastElementChild.textContent = label; el.querySelector('use').setAttribute('href', '#' + icon); } el.classList.toggle('far', !!far); el.classList.toggle('now', due !== null && Math.abs(due) < 0.2); el.style.setProperty('--k', due === null ? 1 : clamp(1 - due / 1.6, 0, 1));
}
function dress(pair) { // rackets go to whichever hand is swinging, and away when the game is over
  RACKET.forEach((r, i) => { const arm = pair && pair[i] && heroes[pair[i].hero].arms[pair[i].hand === 'L' ? 0 : 1].e; if (!arm) { r.removeFromParent(); return; } if (r.parent !== arm) { arm.add(r); r.position.set(0, -0.36, 0); } const w = Math.min(1, pair[i].w); r.rotation.set(lerp(0.55, 0.12, w), 0, (pair[i].hand === 'L' ? -1 : 1) * lerp(0.75, 0, w)); });
}
function drawRally(dt) {
  const live = state === 'count' || state === 'rally', foe = rival(), other = live && !!heroes[foe], away = !live, lost = !G || state === 'menu'; heroes.forEach((h, i) => (h.root.visible = h.shadow.visible = i === choice || (other && i === foe)));
  dress([{ hero: choice, ...sides[0] }, other && { hero: foe, ...sides[1] }]);
  for (const [i, side] of [1, -1].entries()) {
    if (side === -1 && !other) continue; const h = heroes[side === 1 ? choice : foe], V = sides[i], p = live && G ? G.at(side) : { x: 0, z: 6.6, vx: 0 }, b = i ? tracker.mate : tracker.body, me = !live || (G?.human(side) ?? true), seen = camera.on && b.present && me && (S.body || state === 'lobby');
    if (h.skis !== false) { h.skis = false; h.deck = true; } h.root.scale.setScalar(1); // a party game may have left it squashed
    const due = live && G ? G.due(side) : null, wind = due !== null && due < 0.42 && (G.swung || !seen); // draw back in time, so the racket arrives with the shuttle
    if (V.k >= 0.35 && V.k < 1) { V.k += dt * 2.6; V.w = clamp((1 - V.k) * 4, 0, 1); } else if (wind && due > -0.05) { V.kind = G.swung ? { down: 'down', up: G.shot.meet.high ? 'down' : 'up', side: 'side' }[G.swung.kind] : G.shot.meet.high ? 'down' : 'up'; if (G.swung) V.hand = G.swung.hand; V.k = clamp(0.35 * (1 - due / 0.3), 0, 0.34); V.w = damp(V.w, 1, 16, dt); } else { if (V.k < 0.35) V.k += dt * 2.6; V.w = V.k < 0.35 ? V.w : damp(V.w, 0, 9, dt); }
    if (V.up > 0) { V.vu -= 11 * dt; V.up += V.vu * dt; if (V.up <= 0) { V.up = 0; audio.fx('drop'); } }
    const reach = live ? (V.hand === 'L' ? 0.3 : -0.3) * side : 0, pace = Math.abs(p.vx); V.off = damp(V.off ?? 0, reach, 8, dt); V.step += dt * (2 + Math.min(6, pace * 2.2)); const move = clamp(pace / 1.5, 0, 1), f = V.step % 1;
    court.world(h.root.position, p.x + V.off, V.up, p.z); court.world(h.shadow.position, p.x + V.off, 0.03, p.z); const won = away || (G?.over && G.points[side === 1 ? 0 : 1] >= G.points[side === 1 ? 1 : 0] && G.champion);
    h.animate(dt, clock, { dance: { bob: Math.sin(clock * 5 + i) * 0.25 - 0.3, sway: 0, foot: Math.floor(V.step) & 1, lift: move * Math.sin(f * Math.PI) ** 2 }, arms: seen ? b.arms : null, facing: away, exact: false, crouch: live ? Math.max(0.12, seen ? b.crouch * 0.7 : 0, due !== null && !G.shot.meet.high ? 0.3 : 0) : seen ? b.crouch : 0, lean: clamp((p.vx * side) / 6, -1, 1) * 0.5, yaw: side === 1 ? 0 : Math.PI, pitch: 0, speed: 0, air: V.up > 0, trick: null, tumble: 0, height: V.up, wedge: 0, cheer: state === 'results' && !seen ? true : !!(live && won && G.over), look: due !== null && G.shot.meet.high ? 0.22 : 0, stroke: live ? V : null });
  }
  court.show(live ? G : null, clock); court.cheer(dt, clock);
}
function courtEye(side, e, l, wide) { // behind and above, tilting up a little to keep a high shuttle in sight
  const p = G.at(side), y = G.shot && G.phase === 'fly' ? G.shot.path.at(G.shot.t).y : 1; court.world(e, p.x * 0.62, 3.35 + wide * 0.9, p.z + (3.9 + wide * 3) * side); court.world(l, p.x * 0.4, 1.15 + clamp(y - 2.8, 0, 4) * 0.45, -2.4 * side);
}
function drawTwin(dt) { // the same court twice, once from behind each player; side by side, or stacked on a tall screen
  const w = innerWidth, h = innerHeight, tall = h > w, vw = tall ? w : w / 2, vh = tall ? h / 2 : h, wide = clamp(1.25 - vw / vh, 0, 0.8), e = new THREE.Vector3(), l = new THREE.Vector3(); cam.clearViewOffset(); renderer.setScissorTest(true);
  for (const [i, v] of views.entries()) {
    courtEye(v.side, e, l, wide); if (v.snap) { v.eye.copy(e); v.look.copy(l); v.snap = false; } for (const [a, b] of [[v.eye, e], [v.look, l]]) a.set(damp(a.x, b.x, 5, dt), damp(a.y, b.y, 5, dt), damp(a.z, b.z, 5, dt));
    cam.aspect = vw / vh; cam.fov = 60; cam.position.copy(v.eye); if (shake) cam.position.y += rand(shake * 0.12); cam.lookAt(v.look); cam.updateProjectionMatrix(); world.sky.position.copy(cam.position); world.range.position.x = cam.position.x; world.range.position.z = cam.position.z; fill.position.set(cam.position.x, cam.position.y + 1, cam.position.z);
    court.flags.visible = !i; // they hang in front of the second player's camera
    court.marks.forEach((m) => { if (m.side !== v.side) m.m.visible = false; else m.m.visible = G.due(v.side) !== null; }); const x = i && !tall ? vw : 0, y = !i && tall ? vh : 0; renderer.setViewport(x, y, vw, vh); renderer.setScissor(x, y, vw, vh); renderer.shadowMap.autoUpdate = !i; renderer.render(scene, cam);
  }
  renderer.shadowMap.autoUpdate = court.flags.visible = true; renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h); cam.aspect = w / h; cam.updateProjectionMatrix();
}

// Two people in one boat: the same river twice, one picture above the other. The upper one belongs to the first player, in front in the boat, the lower one to the second, at the back
const halved = (cols = stacked() === 'cols' && innerWidth > innerHeight) => { document.body.classList.toggle('cols', cols); document.body.classList.toggle('stacked', !!stacked() && !cols); }; // how the page lies over two pictures
const divide = () => { show('split', twin() || !!stacked()); halved(); if (stacked()) party.view.berths(party.G).forEach((t, i) => text(`berth${i + 1}`, t)); }; addEventListener('resize', divide); // a phone that is turned may turn one picture into two
const stacked = () => game === 'party' && ['count', 'party'].includes(state) && (party.view?.stacked?.(party.G) || false), halves = [0, 1].map(() => ({ eye: new THREE.Vector3(), look: new THREE.Vector3() }));
const tele = () => (game === 'party' && ['count', 'party'].includes(state) && party.view?.tele) || 1; // a scene on a long field may ask for a longer lens (below 1), which brings the far side nearer
function drawPair(dt) {
  const w = innerWidth, h = innerHeight, cols = stacked() === 'cols' && w > h, vw = cols ? w / 2 : w, vh = cols ? h : h / 2, aspect = vw / vh, wide = clamp(1.25 - aspect, 0, 0.8), at = party.root.position, // 'cols': side by side on a wide screen, one above the other on a tall one
     e = new THREE.Vector3(), l = new THREE.Vector3(), jolt = shake; halved(cols); cam.clearViewOffset(); renderer.setScissorTest(true);
  halves.forEach((v, i) => {
    party.view.camera(e, l, party.G, wide, i); e.add(at); l.add(at); if (halves.snap) { v.eye.copy(e); v.look.copy(l); } else for (const [a, b] of [[v.eye, e], [v.look, l]]) a.set(damp(a.x, b.x, 9, dt), damp(a.y, b.y, 9, dt), damp(a.z, b.z, 9, dt));
    cam.position.copy(v.eye); if (jolt) { cam.position.x += rand(jolt * 0.12); cam.position.y += rand(jolt * 0.12); } cam.aspect = aspect; cam.fov = lerp(62, 44, clamp((aspect - 0.9) / 1.6, 0, 1)) * tele(); cam.lookAt(v.look); cam.updateProjectionMatrix(); world.sky.position.copy(cam.position); world.range.position.x = cam.position.x; world.range.position.z = cam.position.z; tone(vh * renderer.getPixelRatio());
    const x = cols ? i * vw : 0, y = cols || i ? 0 : vh; renderer.setViewport(x, y, vw, vh); renderer.setScissor(x, y, vw, vh); renderer.shadowMap.autoUpdate = !i; renderer.render(scene, cam); // the shadows are the same in both
  });
  halves.snap = false; renderer.shadowMap.autoUpdate = true; renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h); cam.aspect = w / h; cam.fov = zoom(cam.aspect); cam.updateProjectionMatrix();
}

/* ---------- party games ---------- */
let order = lineup(); // the running order of the next tournament, drawn early so that its first game can load in time
const ground = () => { world.clear(...(game !== 'party' ? [null] : party.view?.clear ?? [party.view?.open || state === 'results' ? party.place : null])); world.update(S.d, cam, clock, true); };
const level = (id) => (PARTY[id].kind === 'vs' ? SKILL[tough] : 0.6); // how well the computer plays with somebody alone: as chosen against them, always the same as their partner
// One round after another: `S.cup` holds the running order and what each side has won. A single game is a cup of one.
const blind = (id) => HANDS.includes(id) && camera.on && !camera.handsReady; // the model that reads hands is missing: a tournament goes without the games that need it
function beginParty() {
  const list = mode === 'hoi' ? order.filter((id, i) => i || !blind(id)) : [mode], go = party.ready(list[0]), w = (wish = go ? null : {}); tell(go ? '' : vi`Đang tải trò chơi…`);
  if (!go) return void party.load(list[0]).then(() => wish === w && beginParty(), () => wish === w && ((wish = null), tell(FAILED)));
  party.show(list[0]); reset(); if (mode === 'hoi') order = lineup(undefined, undefined, order); S.cup = { list, i: 0, won: [0, 0, 0], score: 0, rows: [] }; S.body = camera.on; nextParty();
}
const FAILED = vi`Không tải được trò chơi. Kiểm tra mạng rồi thử lại, hoặc tải lại trang.`;
// Rounds each has won more than the one who won least, for as long as the same heroes play.
let wins = [], crew = ''; const aid = (id) => { const now = cast().slice(0, players).join(' '); if (crew !== (crew = now)) wins = cast().slice(0, players).map(() => 0); return players > 1 && PARTY[id].aid ? helped(wins) : [0, 0, 0]; };
// The sports games (PARTY[id].fine) want every picture the camera has and hands tracked raw; all the others behave as they always have
const tune = (id) => camera.quick((tracker.fine = game === 'party' && !!PARTY[id]?.fine));
function nextParty() {
  const c = S.cup, id = c.list[c.i], P = PARTY[id], help = (tune(id), aid(id)), weak = help.flatMap((a, i) => (a > 0 ? party.kit.name(i) : [])).join(', '); c.weak = weak; party.start(id, players, level(id), undefined, help); mark(id); S.d = party.place; S.gone = false; S.end = 0; snap = halves.snap = true; ground(); if (c.list[c.i + 1]) party.load(c.list[c.i + 1]).catch(() => {});
  tracker.calibrating = true; count = 4; setState('count'); text('countdown', ''); say(P.name); if (mode !== 'hoi') return;
  rested = false; explain(id, { back: false, top: vi`Trò ${c.i + 1} trong ${c.list.length}${c.i ? (players === 2 ? ` · ${party.kit.name(0)} ${c.won[0]} : ${c.won[1]} ${party.kit.name(1)}` : vi` · ${fmt(c.score)} điểm`) : ''}` }); // the countdown waits until it is closed
}
function playParty(dt, now) {
  if (S.body) { const gone = !party.G.over && tracker.bodies.some((b, i) => !b.present && !party.G.p?.[i]?.done); lost = gone ? lost + dt : 0; $('camBox').classList.toggle('lost', gone); show('stepIn', lost > 1.6); if (lost > 1.6) return; } // who is through the finish may go: the others still race
  party.sense(S.body ? tracker.bodies : null, now, dt); party.step(dt); S.time += dt; const g = party.G, h = g.hud(); for (const [i, [id, k]] of [['meetA', 'a'], ['meetB', 'b'], ['meetC', 'c']].entries()) { show(id, h[k] !== undefined); if (h[k] !== undefined) { text(id + 'n', String(h[k])); text(id + 's', party.kit.name(i)); } } text('meetMid', h.mid ?? ''); text('meetNote', h.note ?? ''); $('meetBar').style.setProperty('--p', clamp(h.bar ?? 0, 0, 1)); show('meetBar', h.bar !== undefined);
  for (const i of [0, 1, 2]) { const id = 'cue' + (i + 1), q = i < players && !g.over ? g.cue?.(i) : null, el = $(id); show(id, !!q); if (!q) continue; const key = q.icon + q.word; if (el.dataset.t !== key) { el.dataset.t = key; el.lastElementChild.textContent = q.word; el.querySelector('use').setAttribute('href', '#p-' + q.icon); } el.classList.toggle('now', q.kind === 'now'); el.classList.toggle('far', q.kind === 'stop'); el.style.setProperty('--k', q.k ?? 1); }
  if (g.over && (S.end += dt) > 1 && !S.photos.length && !S.wantShot) { S.shotName ??= PARTY[party.id].name; S.wantShot = S.p; } // no great moment: then the last scene goes on the postcard
  if (S.end > (g.linger ?? 2.8) && upNext()) roundOver();
}
// The finished round stays on screen until the next game is there. One that cannot be loaded drops out of the tournament.
function upNext() {
  const c = S.cup, id = c.list[c.i + 1]; if (id && blind(id)) { c.list.splice(c.i + 1, 1); return upNext(); } if (!id || party.ready(id)) return true;
  if (c.wait !== id) { c.wait = id; toast(vi`Đang tải trò chơi…`); Promise.race([party.load(id), new Promise((_, no) => setTimeout(no, 10000))]).catch(() => { c.list = c.list.filter((x) => x !== id); }); } return false;
}
function roundOver() {
  const c = S.cup, r = prize(party.id, party.G.result(), players === 1 ? level(party.id) : null), P = PARTY[party.id], last = c.i === c.list.length - 1, worth = last && c.list.length > 1 ? 2 : 1; c.last = r; c.score += r.value; let word = '';
  if (P.kind === 'vs') { if (r.winner === null) word = vi`hòa`; else { if (players > 1) { wins[r.winner]++; const low = Math.min(...wins); wins = wins.map((n) => Math.min(3, n - low)); } c.won[r.winner] += worth; word = vi`${party.kit.name(r.winner)} thắng`; } } else { if (r.stars > 1) { c.won[0] += worth; c.won[1] += worth; } word = '★'.repeat(r.stars); }
  c.rows.push([P.name, word]); if (last) { if (mode === 'hoi') party.load(order[0]).catch(() => {}); party.end(); results(); S.d = party.place; ground(); } else { c.i++; party.end(); nextParty(); }
}
function partySummary() {
  const c = S.cup, r = c.last, name = MODES.party[mode].name, duo = players > 1, n = (i) => party.kit.name(i); if (mode !== 'hoi') { const vs = PARTY[mode].kind === 'vs'; return { title: vi`HỘI!`, head: r.head ?? (vs ? (r.winner === null ? vi`Hòa nhau!` : vi`${n(r.winner)} thắng!`) : [vi`Thử lại nhé!`, vi`Khá lắm!`, vi`Ăn ý quá!`][r.stars - 1]), sub: vi`${name}, hội làng Sa Pa`, value: duo ? 0 : Math.round(r.value), big: r.big, stars: r.stars, rows: c.weak ? [...r.rows, [vi`Được chấp`, c.weak]] : r.rows, stats: r.stats }; }
  const [a, b] = c.won, win = a === b ? vi`Cả hai cùng vô địch!` : vi`${n(a > b ? 0 : 1)} vô địch hội làng!`; return { title: vi`HỘI!`, head: win, sub: vi`Đại hội làng, ${c.rows.length} trò liền`, value: duo ? 0 : Math.round(c.score), big: duo ? `${a} : ${b}` : fmt(c.score), stars: duo ? 3 : 1 + (c.score >= 20000) + (c.score >= 35000), rows: c.rows, stats: duo ? [[`${a}:${b}`, vi`bông hoa`], [c.list.length, vi`trò chơi`]] : [[fmt(c.score), vi`điểm`], [a, vi`bông hoa`]] };
}
function drawParty(dt) {
  if (['menu', 'lobby'].includes(state)) party.show(mode === 'hoi' ? order[0] : mode); if (S.d !== party.place && ['menu', 'lobby'].includes(state)) { S.d = party.place; ground(); snap = true; } S.d = party.place;
  heroes.forEach((h, i) => { if (!cast().slice(0, Math.max(2, players)).includes(i)) h.root.visible = h.shadow.visible = false; }); const see = (b) => (camera.on && b.present && (S.body || state === 'lobby') ? b : null);
  party.draw(dt, clock, party.G && ['count', 'party'].includes(state) ? 'play' : 'pose', tracker.bodies.map(see), players, state === 'results' ? champion() : null);
}
const champion = () => { const w = S.cup?.won ?? [0], top = Math.max(...w); return players === 1 || w.filter((n) => n === top).length > 1 ? 3 : w.indexOf(top); }; // 3: everybody cheers
function partyEye(e, l, wide) { // a round has its own camera; otherwise the heroes pose in front
  if (['count', 'party'].includes(state) && party.G) party.view.camera(e, l, party.G, wide); else { const z = party.view.spots[0].z; e.set(0.4 + Math.sin(clock * 0.25) * 0.35, 1.35, z + 3.9 + (players - 1) * (state === 'results' ? 1.8 + clamp(1.8 - cam.aspect, 0, 0.6) * 5 : 0.7) + wide * 2.6); l.set(0, 0.98, z); } e.add(party.root.position); l.add(party.root.position);
  e.y = Math.max(e.y, height(-e.z, e.x - trackX(-e.z)) + 0.7); // the slope rises towards the camera: stay above the snow
}

/* ---------- drawing each frame ---------- */
const eye = new THREE.Vector3(0, 3, -6), look = new THREE.Vector3(0, 1, 0), rootWas = new THREE.Vector3(); let snap = true; const V0 = Object.assign(lens0(), { eye, look }); const shift = { x: 0, y: 0 };
function drawHero(dt) {
  court.g.visible = game === 'smash'; if (game !== 'party') party.hide(); if (game === 'smash') return drawRally(dt); court.show(null); dress(null); if (game === 'party') return drawParty(dt);
  const deck = game === 'dance', front = deck || ['menu', 'lobby'].includes(state) || (state === 'finish' && racers[0].end > 1.2) || state === 'results'; facing = damp(facing, front ? 1 : 0, 4, dt);
  const both = state === 'menu', on = cast().slice(0, both ? 2 : racers.length); for (const i of on) ready(i); heroes.forEach((h, i) => { h.root.visible = h.shadow.visible = on.includes(i); }); // the main screen shows two of them
  if (both || racers.length === 1) drawSkier(dt, deck, both); else racers.forEach((_, i) => as(i, () => drawSkier(dt, deck, false)));
}
function drawSkier(dt, deck, both) {
  const h = heroes[cast()[S.who]], p = S.p, b = me(), end = racers[0].end, off = both ? 0.85 - p.u : state === 'lobby' && game === 'ski' ? berth(S.who, -1.6) - p.u : 0, bubble = bubbles[S.who], // in the lobby they face the camera, so left and right change places
     idle = ['menu', 'lobby', 'results'].includes(state), live = camera.on && b.present && (S.body || state === 'lobby');
  place(h.root.position, S.d, p.u + off, p.a); h.shadow.position.set(h.root.position.x, height(S.d, p.u + off) + lift(S.d) + 0.06 + (deck ? DECK : 0), h.root.position.z); if (S.pow.shield) bubble.position.copy(h.root.position).y += 1; bubble.visible = !!S.pow.shield;
  if (deck !== h.deck) { h.deck = deck; h.skis = !deck; } const beat = D ? (D.still ? (D.stop ??= D.beat) : ((D.stop = undefined), D.beat)) : clock * 1.6, ph = beat - Math.floor(beat), act = state === 'dance' ? D.pose : state === 'run' && !S.body ? S.show : null;
  const yaw = -Math.atan(p.vu / Math.max(9, S.v)) * 0.95 - Math.atan((trackX(S.d + 2) - trackX(S.d - 2)) / 4);
  const pose = { joy: state === 'dance' ? Math.min(1, D.pop * 1.6) : 0, dance: deck ? { bob: Math.abs(Math.sin(beat * Math.PI)) - 0.5, sway: Math.cos(beat * Math.PI) * (D?.still ? 0.3 : 1), foot: Math.floor(beat) & 1, lift: D?.still ? 0 : Math.sin(ph * Math.PI) ** 2 } : null, exact: !!act || (live && deck), arms: act ? act.arms : live && state !== 'dance' && !p.tumble ? b.arms : null, facing: facing > 0.5, crouch: act ? act.c : idle && live ? b.crouch : p.crouch, lean: act && deck ? -act.dir * 0.35 : idle ? (live ? -b.steer * 0.6 : 0) : p.vu / 8, yaw: yaw * (1 - facing) + facing * 0.02, pitch: deck ? 0 : Math.atan(slope(S.d)) * (p.air ? 0.4 : 1), speed: S.v, air: p.air, trick: p.trick, tumble: p.tumble, height: deck ? 0 : p.a - lift(S.d), wedge: (state === 'finish' || S.done) && S.v > 1 ? 0.22 : 0, cheer: (((state === 'finish' && end > 1.4) || S.done > 0) && !live) || (state === 'results' && !live), look: idle ? -0.05 : 0 }; h.animate(dt, clock, pose);
  if (both) { const m = heroes[partner]; m.deck = deck; m.skis = !deck; place(m.root.position, S.d, -0.85, 0); m.shadow.position.set(m.root.position.x, height(S.d, -0.85) + 0.06, m.root.position.z); m.root.scale.setScalar(1); m.animate(dt, clock + 1.7, pose); }
  const sq = state === 'dance' && !calm ? 0.17 * Math.sin(D.pop * Math.PI * 2) * D.pop : 0; h.root.scale.set(1 + sq * 0.6, 1 - sq, 1 + sq * 0.6); // a landed move stretches the hero, then settles
  if (p.hurt > 0 && p.tumble === 0 && Math.sin(clock * 28) > 0.3) h.root.visible = false;
}
// behind a skier: where the camera wants to be, and how it gets there
function chase(V, e, l, wide, dt) {
  const p = S.p, focus = p.u, a = p.a, d = S.d, big = p.big && p.air && !calm, swing = (V.swing = damp(V.swing, big ? 0.75 : 0, 2.6, dt)), r = 4.7 + wide * 2.6 + (big ? 1.6 : 0) + clamp(S.v - 19, 0, 10) * 0.07, up = 1.5 + wide * 1.2 + (V.high = damp(V.high, S.mode === 'walls' ? 2.6 : 0, 5, dt)) + (racers.length > 1 ? 0.5 : 0), fx = trackX(d) + focus * 0.96, fy = height(d, 0) + a * 0.72;
  e.set(lerp(trackX(d - r) + focus * (0.9 + 0.12 * wide), fx + r, Math.sin(swing) * 0.62), Math.max(fy + up - swing * 1.2, height(d - r, focus * 0.9) + 1.5), -d + r * Math.cos(swing)); l.set(lerp(fx, trackX(d + 12) + focus * (0.7 + 0.37 * wide), 0.4 * (1 - swing)), fy + a * 0.22 + 0.95 - 0.55 * (1 - swing), -d - 5 * (1 - swing));
}
function follow(V, e, l, wide, dt) {
  V.eye.set(damp(V.eye.x, e.x, 7 + wide * 45, dt), damp(V.eye.y, e.y, 9, dt), damp(V.eye.z, e.z, 30, dt)); V.look.set(damp(V.look.x, l.x, 8 + wide * 45, dt), damp(V.look.y, l.y, 9, dt), damp(V.look.z, l.z, 30, dt));
}
const tilt = (V, dt) => (V.roll = damp(V.roll, state === 'run' && !calm ? -clamp(S.p.vu / 9, -1, 1) * 0.055 : 0, 4, dt)), zoom = (aspect) => (aspect < 1 ? 68 : 56) * tele() + (state === 'run' ? clamp(S.v - 17, 0, 12) * 1.1 : 0);
function drawCamera(dt) {
  const wide = clamp(1.25 - cam.aspect, 0, 0.8), front = game === 'dance' || ['menu', 'lobby', 'results'].includes(state) || (state === 'finish' && S.end > 1);
  const d = S.d, e = new THREE.Vector3(), l = new THREE.Vector3();
  if (game === 'dance') { const r = (state === 'dance' ? 4.7 : 4.3) + wide * 1.7 + (racers.length - 1) * (0.55 + wide * 1.7), y = height(d, 0) + DECK, o = calm ? 0 : Math.sin(clock * 0.3); e.set(trackX(d) + 0.3 + o * 1.1, y + 1.45, -d - r); l.set(trackX(d), y + (state === 'dance' ? 0.72 : 0.98), -d); }
  else if (game === 'smash') { if (['count', 'rally'].includes(state)) courtEye(1, e, l, wide); else { const r = 3.9 + wide * 2.4; court.world(e, 0.75 + Math.sin(clock * 0.25) * 0.35, 1.35, 6.6 - r); court.world(l, 0, 0.98, 6.6); } }
  else if (game === 'party') { if (party.view) partyEye(e, l, wide); else { e.copy(eye); l.copy(look); } }
  else if (front) { const r = 3.9 + wide * 2.7 + (state === 'menu' ? 0 : (racers.length - 1) * (0.9 + wide * 1.6)); e.set(trackX(d) + 0.5 + Math.sin(clock * 0.25) * 0.35, height(d + r, 0) + 0.95, -d - r); l.set(trackX(d), height(d, 0) + 0.98, -d);
    if (state === 'finish') { e.y += 0.6; l.y += 0.9; } }
  else chase(V0, e, l, wide, dt);
  if (game === 'party') { const at = party.root.position; if (party.view?.open === false && state === 'party') { eye.add(at).sub(rootWas); look.add(at).sub(rootWas); } rootWas.copy(at); } // an arena that flies takes its camera along
  if (snap) { eye.copy(e); look.copy(l); snap = false; } else if (state === 'run') follow(V0, e, l, wide, dt); else { const fast = state === 'rally' ? 5 : game === 'party' ? 6 : 2.6; for (const [a, b] of [[eye, e], [look, l]]) a.set(damp(a.x, b.x, fast, dt), damp(a.y, b.y, fast, dt), damp(a.z, b.z, fast, dt)); }
  shake = Math.max(0, shake - dt * 1.6); cam.position.copy(eye); if (shake) { cam.position.x += (Math.random() - 0.5) * shake * 0.35; cam.position.y += (Math.random() - 0.5) * shake * 0.35; }
  // keep the heroes in the part of the screen the open panel leaves free
  const box = { menu: 'menu', lobby: 'lobby', results: 'results' }[state], W = innerWidth, HH = innerHeight; let ox = 0, oy = 0;
  if (box) { const b = $(box).getBoundingClientRect(); if (b.left < W * 0.12 && b.width < W * 0.8 && box !== 'lobby') ox = -b.right / 2; else if (b.top > HH * 0.2) oy = (HH - b.top) / 2; }
  shift.x = damp(shift.x, ox, 4, dt); shift.y = damp(shift.y, oy, 4, dt); if (Math.abs(shift.x) + Math.abs(shift.y) > 0.5) cam.setViewOffset(W, HH, shift.x, shift.y, W, HH); else if (cam.view?.enabled) cam.clearViewOffset();
  fill.position.set(cam.position.x + 0.8, cam.position.y + 1.2, cam.position.z); fill.intensity = game === 'party' ? 14 : front ? 9 : game === 'smash' ? 12 : 5;
  if (game === 'party') { fill.position.set(party.root.position.x, party.root.position.y + 3.2, party.root.position.z + 3.4); }
  cam.lookAt(look); cam.rotateZ(tilt(V0, dt)); const f = zoom(cam.aspect); if (Math.abs(cam.fov - f) > 0.05) { cam.fov = damp(cam.fov, f, 3, dt); cam.updateProjectionMatrix(); }
}
function drawRace(dt) { // the same slope once for each racer: side by side, or stacked on a tall screen
  const w = innerWidth, h = innerHeight, n = racers.length, tall = h > w, vw = tall ? w : w / n, vh = tall ? h / n : h, wide = clamp(1.25 - vw / vh, 0, 0.8), from = Math.min(...racers.map((s) => s.d)), e = new THREE.Vector3(), l = new THREE.Vector3(), skiers = racers.map((s) => heroes[cast()[s.who]]), seen = skiers.map((x) => x.root.visible);
  $('race').classList.toggle('tall', tall); cam.clearViewOffset(); renderer.setScissorTest(true); racers.forEach((s, i) => { tags[i].position.copy(skiers[i].root.position).y += 2.25; tags[i].scale.set(0.2, 0.056, 1).multiplyScalar(tall ? 1.6 : 1); });
  racers.forEach((s, i) => as(i, () => {
    const V = s.view; chase(V, e, l, wide, dt); if (V.snap) { V.eye.copy(e); V.look.copy(l); V.snap = false; V.fov = zoom(vw / vh); } else follow(V, e, l, wide, dt);
    cam.position.copy(V.eye); if (s.shake) { cam.position.x += rand(s.shake * 0.17); cam.position.y += rand(s.shake * 0.17); } cam.lookAt(V.look); cam.rotateZ(tilt(V, dt)); cam.aspect = vw / vh; cam.fov = V.fov = damp(V.fov, zoom(cam.aspect), 3, dt); cam.updateProjectionMatrix(); cam.layers.set(0); cam.layers.enable(i + 1);
    world.update(s.d, cam, clock, false, from); tone(vh * renderer.getPixelRatio()); fill.position.set(cam.position.x + 0.8, cam.position.y + 1.2, cam.position.z); fill.intensity = 5;
    skiers.forEach((x, j) => { const q = x.root.position, ahead = cam.position.z - q.z, near = j !== i && ahead < 2.8 && Math.abs(q.x - cam.position.x) < 2.2; x.root.visible = seen[j] && !near; tags[j].visible = !near && ahead > 0; }); // whoever is right in front of this camera would hide everything
    const x = tall ? 0 : i * vw, y = tall ? (n - 1 - i) * vh : 0; renderer.setViewport(x, y, vw, vh); renderer.setScissor(x, y, vw, vh); renderer.render(scene, cam);
  }));
  skiers.forEach((x, i) => { x.root.visible = seen[i]; tags[i].visible = false; }); cam.layers.set(0); renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h); cam.aspect = w / h; cam.updateProjectionMatrix();
}
function tone(tall) { // the snow in the air takes the light of the place. tall: height of the picture in pixels
  const z = zones(S.d), lit = world.sky.material.uniforms; flakes.o.value = z.ridge * 0.35 + z.forest * 0.9 + z.terrace * 0.45 + z.village * 0.8; snow.u.tint.value.copy(lit.sunC.value).multiplyScalar(lit.sunI.value * 0.13).add(tmpC.copy(lit.amb.value).multiplyScalar(0.3)); snow.u.px.value = spark.u.px.value = tall / (2 * Math.tan((cam.fov * Math.PI) / 360));
}
let rested = true; // hands still up from cheering must come down once before they mean "play again", or nobody would see the results
function lobby(dt) {
  const hands = !HANDS.includes(mode === 'hoi' ? order[0] : mode) || camera.handsReady ? 1 : camera.handsError ? 0 : null; // null: still loading
  const b = tracker.body, all = tracker.bodies, n = all.length, here = all.filter((q) => q.present).length, near = game === 'party' && ['keo', 'canh'].some((id) => (mode === 'hoi' ? order.includes(id) : id === mode)) && all.some((q) => q.present && q.low); // near: the elbows are under the picture
  rested ||= state === 'lobby' || !all.some((q) => q.present && q.handsUp); const late = all.flatMap((q, i) => { if (rested && q.present && q.handsUp) q.raised = clock; return q.present && clock - (q.raised ?? -9) < (n > 1 ? 1 : 0.01) ? [] : HERO[cast()[i]]; }), up = !late.length && hands !== null && !(near && mode !== 'hoi'); // two or three people never lift their hands in the same instant: each one counts for a second
  if (state === 'lobby') text('lobbyMsg', notice || (camera.error ? vi`Không tải được bộ nhận diện. Kiểm tra mạng rồi tải lại trang.` : !camera.ready ? vi`Đang tải bộ nhận diện… ${Math.round(camera.progress * 10) * 10}%` : hands === null ? vi`Đang tải bộ nhận diện bàn tay…` : n > 1 && here < n ? (!here ? vi`${n === 3 ? vi`Ba` : vi`Hai`} người đứng cạnh nhau, lùi lại để camera thấy đầu, vai và tay` : n === 2 ? vi`Thấy một người rồi. Người thứ hai đứng vào bên cạnh nhé` : vi`Mới thấy ${here} người. Cả ba lùi ra xa, đứng cạnh nhau, đừng che nhau`) : near ? vi`Ngồi lùi lại một chút để camera thấy cả khuỷu tay${mode === 'hoi' ? vi`, rồi giơ hai tay để bắt đầu` : ''}` : HANDS.includes(mode) && !hands && b.present ? vi`Chưa xem được ngón tay nên ${mode === 'gop' ? vi`tay càng cao là càng nhiều ngón` : vi`máy ra kéo búa bao giúp`}. Giơ hai tay để chơi luôn, hoặc tải lại trang` : n > 1 && late.length && late.length < n ? vi`Chờ ${late.join(vi` và `)} giơ hai tay` : n === 3 ? vi`Từ trái sang: ${cast().map((i) => HERO[i]).join(', ')}. Cả ba giơ hai tay để bắt đầu` : n === 2 ? vi`Bên trái: ${HERO[choice]}. Bên phải: ${HERO[partner]}. Cả hai giơ hai tay để bắt đầu` : !b.present ? vi`Lùi lại để camera thấy đầu, vai và hai tay` : b.tight && (game === 'dance' || mode === 'walls') ? vi`Lùi thêm một bước để đủ chỗ dang hai tay` : vi`Bạn là ${heroes[choice].name}. Giơ hai tay để bắt đầu`));
  const go = state === 'count'; if (!go && guide.open && guide.hint.textContent !== $('lobbyMsg').textContent) guide.hint.textContent = $('lobbyMsg').textContent; hold = $('board').open || document.activeElement === $('nick') ? 0 : clamp(hold + (up && !wish ? dt / 1.1 : -dt * 2), 0, 1); for (const e of [$('ring'), $('ring2'), guide.ring]) e.style.setProperty('--k', hold); if (hold >= 1) { hold = 0; audio.fx('go'); if (go) guide.close(); else begin(); } // between the games of a tournament the round is set up already
}

let ema = 16, slowFor = 0, last = performance.now(), acc = 0;
function frame(now, forced) {
  const raw = (now - last) / 1000; if (!forced && raw < 1 / 82) return; last = now; const dt = Math.min(raw, 0.05); if (paused) return back ? walkBack(now, dt) : undefined; if (state === 'pick') return; // about 80 a second at most. With 63, a 75 Hz screen would only get every second picture, look too slow and lose its quality
  if (playing() && !(S.body && lost > 1.6)) track.time(Math.min(raw, 1)); // nobody in the picture: not playing
  clock += dt; camera.tick(now); if (camera.on && HANDS.includes(party.id) && ['count', 'party'].includes(state)) camera.hands(now, tracker.bodies); party.guess = blind('gop'); if (camera.on) tracker.expire(now / 1000, 1.2);
  if (guide.step(dt)) guide.close(); if (state === 'lobby' || (state === 'results' && S.body) || (state === 'count' && guide.open && S.body)) lobby(dt);
  if (state === 'count' && !guide.open) { const n = Math.floor(count); count -= dt; const m = Math.floor(count); if (m !== n) { if (m > 0 && m < 4) tick(m); } text('countdown', m > 3 ? '' : m > 0 ? String(m) : TITLE[game]); if (game === 'party' && m === 3 && n > m && S.cup.weak) toast(vi`${S.cup.weak} được chấp`, PARTY[party.id].aid); if (count < 0.99 && !S.gone) { S.gone = true; audio.fx('go'); say({ ski: vi`Vèo!`, dance: vi`Quẩy!` }[game]); } if (count <= 0.5) { fresh(); if (game === 'dance') startDance(); else if (game === 'smash') startRally(); else if (game === 'party') setState('party'); else { setState('run'); racers.forEach((s, i) => { s.v = 9; if (racers.length > 1) as(i, () => toast(vi`Ai về đích trước là thắng`)); }); } } }
  if (state === 'run') run(dt); if (state === 'dance') dance(dt, forced); if (state === 'rally') rally(dt, now / 1000); if (state === 'party') playParty(dt, now / 1000); else if (state === 'count' && party.G) party.sense(S.body ? tracker.bodies : null, now / 1000, dt); if (game === 'dance') stage.update(D ? D.beat : clock * 1.6, D ? Math.max(...racers.map((s) => s.dance.heat)) : 0.3);
  if (state === 'finish') { S.end += dt; if (racers.length === 1) coast(dt); S.boom -= dt; audio.ride(S.v, 0, false); if (S.boom < 0) { S.boom = 0.65; firework(); } if (S.end > 3.5 && !S.photos.length && !S.wantShot) { S.p.done = []; S.wantShot = S.p; } if (S.end > 6) results(); }
  if (state === 'results') { S.boom -= dt; if (S.boom < 0) { S.boom = 1.6; firework(); } }
  drawHero(dt); snow.update(dt); spark.update(dt); flakes.t.value = clock; const z = zones(S.d); if (!split()) { drawCamera(dt); world.update(S.d, cam, clock); if (game === 'party' && party.view?.high) for (const o of [world.sun, world.sun.target]) o.position.y += party.view.lift; tone(renderer.domElement.height); }
  if (busy() && game === 'dance') putLabels();
  if (split()) drawRace(dt); else if (twin()) drawTwin(dt); else if (stacked()) drawPair(dt); else if (quality === 2) { bloom.enabled = z.village > 0.02 || state === 'finish'; bloom.strength = 0.6 * z.village; composer.render(); } else renderer.render(scene, cam);
  if (S.wantShot) { shot(S.wantShot); S.wantShot = null; }
  if (!forced && document.visibilityState === 'visible') { ema = ema * 0.96 + raw * 1000 * 0.04; slowFor = ema > 25 ? slowFor + raw : 0; if (slowFor > 2.5 && quality > 0) { quality--; slowFor = 0; ema = 16; resize(); } }
}

/* ---------- wiring ---------- */
let tapped = 0, was = ''; addEventListener('click', (e) => { if (e.isTrusted && was !== state + guide.open && e.timeStamp - tapped < 400) { e.stopPropagation(); e.preventDefault(); return; } tapped = e.timeStamp; was = state + guide.open; }, true); // the second half of a double tap must not press what the new screen has put under the finger
$('camBtn').onclick = openCamera;
$('keyBtn').onclick = () => { audio.start(); wake(); wish = null; tell(''); camera.close(); setState('pick'); };
$('again').onclick = () => (S.body && camera.on ? (wish = null, tell(''), tracker.calibrating = true, hold = 0, reset(), snap = true, world.update(S.d, cam, clock, true), setState('lobby')) : begin());
function leave() { wish = null; tell(''); guide.close(); freeze(false); party.end(); for (const b of [tracker.body, tracker.mate, tracker.third]) b.reset(); audio.ride(0, 0, false); }
$('home').onclick = () => { leave(); camera.close(); pickGame('ski'); setState('menu'); };
$('back').onclick = $('quit').onclick = $('other').onclick = () => { leave(); reset(); setState('pick'); };
$('random').onclick = $('any').onclick = () => { const k = next(Object.keys(GAMES).filter((k) => k !== 'hoi' && fits(k, want))); mark(k); play(k); };
$('resume').onclick = resume; $('pauseBtn').onclick = () => playing() && pause(vi`Đang tạm dừng`);
$('mute').onclick = () => { const on = audio.toggle(); $('mute').setAttribute('aria-label', on ? vi`Tắt âm thanh` : vi`Bật âm thanh`); $('mute').dataset.on = on; };
/* ---------- the games to choose from ---------- */
const GAMES = { ...Object.fromEntries(Object.entries(MODES).flatMap(([g, l]) => Object.keys(l).map((k) => [k, g]))), cung: 'cung' }, guide = new Guide(); let tile = null; // GAMES: which family each game belongs to. tile: the picture that was pressed last
const SHELVES = [[vi`Thể thao`, ['classic', 'flags', 'walls', 'cung', 'giai', 'doi', 'ben', 'bia', ...IDS.filter((k) => PARTY[k].fine)]], [vi`Nhảy theo nhạc`, [...Object.keys(SONGS), 'nho']], [vi`Trò hội làng`, ['hoi', ...IDS.filter((k) => !PARTY[k].fine)]]], LONG = { giai: vi`Cầu lông giải làng`, doi: vi`Cầu lông 2 người`, cung: vi`Bắn cung` };
const chairs = (k) => (k === 'doi' ? [2, 2] : [1, ['ski', 'dance'].includes(GAMES[k]) ? 3 : GAMES[k] === 'party' ? PARTY[k]?.max ?? 2 : 1]), fits = (k, n) => n >= chairs(k)[0] && n <= chairs(k)[1], foe = (k) => want === 1 && (k === 'giai' || k === 'hoi' || PARTY[k]?.kind === 'vs'), nameOf = (k) => LONG[k] ?? MODES[GAMES[k]][k].name;
const TOUGH = [vi`Dễ`, vi`Trung bình`, vi`Khó`, vi`Không thể`];
const LETTERS = { '←': 'A', '→': 'D', '↑': 'W', '↓': 'S' }, INNER = { '←': 'J', '→': 'L', '↑': 'I', '↓': 'K' };
const explain = (k, more) => guide.show(k, { name: nameOf(k), cam: camera.on, auto: camera.on, hint: camera.on ? vi`${[vi`Giơ`, vi`Cả hai giơ`, vi`Cả ba giơ`][heads() - 1]} hai tay để chơi luôn` : '', keys: heads() === 1 ? [{}] : cast().slice(0, heads()).map((h, i) => ({ name: HERO[h], color: TEAM[i], map: i === heads() - 1 ? null : i ? INNER : LETTERS })), ...more });
async function play(k) { // a game was chosen: set it up, show how it goes, start it
  tile = document.querySelector(`.tile[data-k=${k}]`); if (k === 'cung') { try { sessionStorage.setItem('veo-cast', JSON.stringify([want, choice, partner, third])); } catch { /* storage blocked */ } return void (location.href = `${SLUG.cung}?lang=${lang}` + (camera.on ? '#cam' : '#phim')); } audio.start(); wake(); leave(); pickGame(GAMES[k], k);
  setState('pick'); address(k); if (camera.on) { $('pick').inert = true; const ok = await eyes(); $('pick').inert = false; if (!ok) return; tracker.calibrating = true; hold = 0; setState('lobby'); }
  const P = PARTY[k]; explain(k, { top: k !== 'hoi' && foe(k) ? vi`Đấu với máy, mức ${TOUGH[tough]}` : P ? (P.kind === 'coop' ? vi`Cùng một đội` : vi`Đấu với nhau`) : crowd() && two() ? vi`Đấu với nhau` : { ski: vi`Trượt tuyết`, dance: vi`Nhảy theo nhạc`, smash: vi`Cầu lông`, party: vi`Hội làng` }[game], done: (go) => { if (!go) $('back').onclick(); else if (!camera.on) { audio.start(); begin(); } } }); // in front of a camera the raised hands start it
}
for (const [name, list] of SHELVES) {
  const ul = document.createElement('ul'), h = Object.assign(document.createElement('h3'), { textContent: name }), s = document.createElement('section'); ul.className = 'tiles'; s.append(h, ul); $('shelves').append(s);
  for (const k of list) { const b = document.createElement('button'), [lo, hi] = chairs(k), part = (tag, t) => Object.assign(document.createElement(tag), { textContent: t }); b.className = 'tile'; b.dataset.k = k; b.onclick = () => play(k); b.append(Object.assign(new Image(640, 400), { loading: 'lazy', alt: '', src: `guide/${SLIDES[k].still ?? SLIDES[k].slides[0].clip}.webp` }), part('b', nameOf(k)), part('span', vi(SLIDES[k].note)), part('i', lo === hi ? vi`${lo} người` : vi`${lo}–${hi} người`)); const li = document.createElement('li'); li.append(b); ul.append(li); }
}
function pickMode(k) {
  if (k !== mode && !wish?.camera) wish = null; if (!wish) tell(''); mode = k; party.end(); tune(k); players = Math.min(want, crowd() ? 3 : PARTY[k]?.max ?? 2); if (tracker.count !== heads()) { tracker.count = heads(); tracker.mate.reset(); tracker.third.reset(); camera.people(heads()); } showMate();
  if (game === 'party') { const id = k === 'hoi' ? order[0] : k; if (!party.show(id)) party.load(id).then(() => { if (game === 'party' && mode === k && state === 'menu') pickMode(k); }, () => mode === k && !party.G && tell(FAILED)); } reset(); ground(); snap = true; }
function pickGame(g, k = Object.keys(MODES[g])[0]) { game = g; pickMode(k); }
for (const id of ['pads3', 'pads2']) $('pads').after(Object.assign($('pads').cloneNode(true), { id })); // on one touch screen: left half for the first player, right half for the second
document.querySelectorAll('[id^=pads] button').forEach((e) => { const go = (on) => press(S.p, e.dataset.k, on, ['pads', 'pads2', 'pads3'].indexOf(e.parentNode.id)); e.onpointerdown = (ev) => { e.setPointerCapture(ev.pointerId); go(true); }; e.onpointerup = e.onpointercancel = () => go(false); });
document.querySelectorAll('input[name=hero]').forEach((r) => (r.onchange = () => { choose(+r.value); showMate(); audio.fx('bell', choice * 3); }));
function showMate() { document.querySelectorAll('input[name=players]').forEach((r) => (r.checked = +r.value === want)); show('hard', want === 1); show('mates', want > 1); show('thirds', want > 2); text('heroTitle', want > 1 ? vi`Bên trái` : vi`Nhân vật`); text('matesTitle', want > 2 ? vi`Ở giữa` : vi`Bên phải`); document.querySelectorAll('.tile').forEach((b) => b.classList.toggle('off', !fits(b.dataset.k, want))); document.querySelectorAll('input[name=mate]').forEach((r) => { r.checked = +r.value === partner; r.disabled = +r.value === choice; }); document.querySelectorAll('input[name=third]').forEach((r) => { r.checked = +r.value === third; r.disabled = +r.value === choice || +r.value === partner; }); if (two() || want > 1) ready(partner); if (want > 2) ready(third); }
document.querySelectorAll('input[name=mate]').forEach((r) => (r.onchange = () => { if (+r.value === third) third = partner; partner = +r.value; showMate(); audio.fx('bell', partner * 3); }));
document.querySelectorAll('input[name=third]').forEach((r) => (r.onchange = () => { third = +r.value; showMate(); audio.fx('bell', third * 3); }));
document.querySelectorAll('input[name=players]').forEach((r) => (r.onchange = () => { want = +r.value; showMate(); audio.fx('bell', want); }));
const HARD = document.querySelectorAll('.hard input'), setHard = () => HARD.forEach((r) => (r.checked = +r.value === tough)); setHard(); // the same choice among the games and in the pop-up
HARD.forEach((r) => (r.onchange = () => { tough = +r.value; store.set('veo-hard', tough); setHard(); audio.fx('bell', tough * 3); }));
if (!debug) document.addEventListener('visibilitychange', () => { if (document.hidden) { if (playing()) pause(vi`Bạn vừa rời trang`); else audio.sleep(true); } else { if (!paused) audio.sleep(false); if (state !== 'menu') wake(); } // the browser lets the screen sleep again once the page has been hidden
  last = performance.now(); });
try { const c = JSON.parse(sessionStorage.getItem('veo-cast')); if (c) { [want, choice, partner, third] = c; ready(choice); document.querySelector(`input[name=hero][value="${choice}"]`).checked = true; } } catch { /* storage blocked */ } // back from the archery page: the same people
// Somebody comes in by the address of one game. Without the number of players in it (?nguoi=2) a pop-up asks for that; with it, or in a game that leaves no choice, the camera is asked for at once. The village cup is for one, but how hard it is remains to be chosen
function enter(k, said) {
  const door = $('door'), [lo, hi] = chairs(k), sure = (lo === hi && k !== 'giai') || (Number.isInteger(said) && fits(k, said)), at = () => { leave(); pickGame(GAMES[k], k); address(k); }; want = lo === hi ? lo : sure ? said : clamp(want, lo, hi);
  $('doorPic').src = `guide/${SLIDES[k].still ?? SLIDES[k].slides[0].clip}.webp`; text('doorName', nameOf(k)); show('doorCount', lo < hi); show('doorHard', foe(k)); for (const r of document.querySelectorAll('input[name=door]')) { r.parentNode.hidden = +r.value < lo || +r.value > hi; r.checked = +r.value === want; r.onchange = () => { want = +r.value; showMate(); show('doorHard', foe(k)); at(); }; }
  let done = false; const go = () => { done = true; door.close(); play(k); }; // done: this game goes on, whatever closed the pop-up
  $('doorCam').onclick = async () => { at(); $('doorCam').disabled = true; tell(vi`Đang xin quyền camera…`); const ok = await eyes(); $('doorCam').disabled = false; if (done || !door.open) return; track.once(ok ? 'camOk' : 'camBad'); if (ok) go(); else address(k); }; // refused: the pop-up says why and stays, with the keys as the other way
  $('doorKeys').onclick = () => { wish = null; camera.close(); go(); }; door.onclose = () => { if (!done) { wish = null; camera.close(); tell(''); setState('pick'); } };
  at(); door.showModal(); if (sure) $('doorCam').onclick(); addEventListener('pointerdown', () => audio.start(), { once: true }); // a browser keeps quiet until the page has been touched once
}
pickGame('ski'); { const k = Object.keys(SLUG).find((k) => SLUG[k] === location.pathname.split('/').pop() && k !== 'cung'), said = Number(new URLSearchParams(location.search).get('nguoi') ?? NaN); setState('menu'); const start = () => {
  if (k) enter(k, said);
  const [, what, eye] = /^#(tro|ngau)(-cam)?$/.exec(location.hash) ?? [], on = () => what === 'ngau' && $('random').onclick(); if (what) { history.replaceState(null, '', location.pathname + location.search); if (eye) openCamera().then((ok) => ok && on()); else { setState('pick'); on(); } } // the archery page sends its players back to the games, or on to a random one
}; if (debug) start(); else hello(store, (name) => { $('nick').value = name; start(); }); } camera.load(); // somebody new says a name first
if (debug) window.veo = { get S() { return S; }, get racers() { return racers; }, get D() { return D; }, get G() { return G; }, get sides() { return sides; }, court, party, set order(l) { order = l; }, get order() { return order; }, set players(n) { want = n; pickMode(mode); }, guide, play, POSES, pick(g, m) { pickGame(g, m); setState('menu'); }, press(k, who = 0) { press(S.p, k, true, who); }, stage, get state() { return state; }, get quality() { return quality; }, get ema() { return ema; }, set quality(q) { quality = q; resize(); }, tracker, camera, world, cam, scene, renderer, heroes, choose, begin, results, finish, setState, snap() { snap = true; }, jump(d) { S.d = d; S.p.wasRamp = false; world.update(d, cam, clock, true); snap = true; }, go(sec, dt = 1 / 60) { let t = last; for (let i = 0; i < sec / dt; i++) { t += dt * 1000; frame(t, true); } last = performance.now(); } };
if (!debug) renderer.setAnimationLoop((t) => frame(performance.now())); // the browser stops this loop when the tab is hidden
