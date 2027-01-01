// PHẬP! Archery with your own two hands. Rules: range.js. Hands: hands.js. Place: valley.js. Bow: bow.js.
import { vi, lang, stamp, LOCALE } from './lang.js';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Valley, arrowGeo } from './valley.js';
import { Bow } from './bow.js';
import { Dust } from './dust.js';
import { Camera } from './camera.js';
import { Archer } from './hands.js';
import { Range, EYE, launch, along } from './range.js';
import { clamp } from './pose.js';
import { NAME } from './board.js';
import * as audio from './audio.js';
import { Guide } from './guide.js';
import { hello } from './hello.js';
import { mark } from './random.js';
import * as track from './track.js';

stamp(); const { damp, lerp } = THREE.MathUtils, $ = (id) => document.getElementById(id), debug = new URLSearchParams(location.search).has('debug'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const fmt = (n) => Math.round(n).toLocaleString(LOCALE), V = (a) => new THREE.Vector3(...a);
const show = (id, on) => { const e = $(id); if (e.hidden === on) e.hidden = !on; }, text = (id, v) => { const e = $(id); if (e.textContent !== String(v)) e.textContent = v; };
// Recordings re-made with earshot, cut from audio/cung.mp3: [start, length] in seconds.
const SOUNDS = { shot: [[0, 0.29], [0.54, 0.29], [1.08, 0.3], [1.629, 0.29]], thud: [[4.246, 0.71], [5.21, 0.31], [5.775, 0.34]], pot: [[6.366, 0.99], [7.602, 0.85]], glass: [[8.704, 1.12]], wood: [[10.08, 0.28], [10.612, 0.27]], splash: [[11.139, 0.63], [12.027, 0.56], [12.842, 0.61]], plunge: [[13.712, 1.34]], fire: [[15.304, 1.72]], rip: [[17.283, 1.1]], creak: [[18.64, 3]], gong: [[21.912, 7]] };

/* ---------- picture ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(58, 1, 0.05, 5000); cam.rotation.order = 'YXZ'; cam.position.set(...EYE); cam.layers.enable(1); scene.add(cam);
const valley = new Valley(scene, cam), bow = new Bow(cam), spark = new Dust(scene, 900, true), mist = new Dust(scene, 400, false); for (const l of [valley.sun, valley.hemi, valley.front, ...valley.lamps]) l.layers.enable(1);
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 })); composer.addPass(new RenderPass(scene, cam));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.55, 0.95); composer.addPass(bloom); composer.addPass(new OutputPass());
let quality = matchMedia('(pointer: coarse)').matches ? 1 : 2; // 2: glow, 1: no glow, 0: low resolution. Only ever steps down.
function resize() {
  const w = innerWidth, h = innerHeight, r = Math.min(devicePixelRatio, [0.8, 1.25, 1.25][quality]); renderer.setPixelRatio(r); renderer.setSize(w, h, false); composer.setPixelRatio(r); composer.setSize(w, h); bloom.setSize((w * r) / 3, (h * r) / 3);
  cam.aspect = w / h; valley.water.getRenderTarget().setSize(...[[256, 144], [512, 288], [640, 360]][quality]); spark.u.px.value = mist.u.px.value = (h * r) / (2 * Math.tan((58 * Math.PI) / 360));
}
addEventListener('resize', resize); resize();
// the sight: a ring where the arrow will land, and a few beads along its path
const sightTex = (() => { const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), x = c.getContext('2d'); x.lineWidth = 7; for (const [col, w] of [['#14233fb0', 15], ['#fff', 7]]) { x.strokeStyle = x.fillStyle = col; x.lineWidth = w; x.beginPath(); x.arc(64, 64, 48, 0, 7); x.stroke(); x.beginPath(); x.arc(64, 64, w * 0.9, 0, 7); x.fill(); } return new THREE.CanvasTexture(c); })();
const sight = new THREE.Sprite(new THREE.SpriteMaterial({ map: sightTex, depthTest: false, depthWrite: false, sizeAttenuation: false, transparent: true, fog: false, toneMapped: false })); sight.layers.set(1); sight.renderOrder = 5; scene.add(sight);
const beads = Array.from({ length: 9 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#fff3cf', transparent: true, depthWrite: false, fog: false, sizeAttenuation: false })); s.material.map = beads0(); s.layers.set(1); scene.add(s); return s; });
function beads0() { if (beads0.t) return beads0.t; const c = Object.assign(document.createElement('canvas'), { width: 32, height: 32 }), x = c.getContext('2d'); x.fillStyle = '#fff'; x.beginPath(); x.arc(16, 16, 14, 0, 7); x.fill(); return (beads0.t = new THREE.CanvasTexture(c)); }

/* ---------- state ---------- */
let state = 'menu', range = new Range({ practice: true }), paused = false, count = 0, step = 0, hold = 0, clock = 0, last = performance.now(), slow = 0, shake = 0, lostFor = 0, hands = false, tried = 0, full = false, creak = null, endAt = 0;
const view = { yaw: 0, pitch: 0.06, fov: 58, vx: 0, vy: 0 }, aim = { yaw: 0, pitch: 0.06, draw: 0, held: false }, loadedAt = { t: 0 };
const models = new Map(), flying = new Map(), stuck = [], dying = [];
const archer = new Archer(), camera = new Camera((people, aspect, t, world) => { archer.feed(people, world ?? [], aspect, t); drawCam(people); }, 'hand');
function setState(s) {
  if (s === 'run') track.start('cung', hands, 1, player); else if (s === 'results') track.end(true); else if (s !== 'count') track.end(false);
  state = s; document.body.dataset.state = s; show('menu', s === 'menu'); show('lobby', s === 'lobby'); show('hud', s === 'count' || s === 'run'); show('count', s === 'count'); show('results', s === 'results'); show('camBox', hands && s !== 'menu'); show('paused', false); show('tip', false); paused = false;
  audio.play(s === 'run' ? 'trong' : null); audio.mood.night = s === 'results' ? 1 : 0;
}
function fresh(practice) { for (const o of [...models.values(), ...flying.values(), ...stuck, ...dying.map((d) => d.o)]) o.removeFromParent(); models.clear(); flying.clear(); stuck.length = dying.length = 0; range = new Range({ practice }); aim.draw = 0; aim.held = false; }
const guide = new Guide(), explain = (cam, done) => { guide.show('cung', { top: vi`Thể thao`, name: vi`Bắn cung`, cam, auto: cam, done }); guide.box.classList.toggle('flip', !archer.left); }; // flip: the figure holds the bow in the player's own hand
function begin() { mark('cung'); fresh(false); count = 3.99; setState('count'); text('score', 0); combo(); if (!hands) { show('tip', true); text('tip', matchMedia('(pointer: coarse)').matches ? vi`Chạm giữ để kéo dây, rê để ngắm, nhấc tay để bắn.` : vi`Giữ chuột để kéo dây, thả để bắn. Hoặc phím mũi tên và phím cách.`); setTimeout(() => show('tip', false), 7000); } }
function pause(on, why = vi`Tạm dừng`, sub = '') { if (on === paused || (on && state !== 'run')) return; paused = on; show('paused', on); text('pauseWhy', why); text('pauseSub', sub); audio.sleep(on); last = performance.now(); if (on) $('resume').focus(); }
function home() { audio.sleep(false); camera.close(); hands = false; fresh(true); setState('menu'); }

async function openCamera() {
  audio.start(); audio.loadBank('audio/cung.mp3', SOUNDS); wake(); $('camBtn').disabled = true; text('camMsg', vi`Đang xin quyền camera…`);
  try { await camera.open(); track.once('camOk'); text('camMsg', ''); hands = true; step = hold = tried = 0; archer.reset(); archer.home = null; fresh(true); setState('lobby'); explain(true, (go) => go || home()); }
  catch (e) { track.once('camBad'); delete document.body.dataset.how; text('camMsg', { NotAllowedError: vi`Trình duyệt đang chặn camera. Cho phép camera ở thanh địa chỉ rồi bấm lại, hoặc chơi bằng chuột.`, NotFoundError: vi`Không tìm thấy camera. Bạn có thể chơi bằng chuột hoặc chạm.`, NotReadableError: vi`Camera đang được ứng dụng khác dùng. Đóng ứng dụng đó rồi thử lại.`, Insecure: vi`Camera chỉ chạy trên localhost hoặc HTTPS. Mở lại trang bằng địa chỉ https://` }[e.name] || vi`Không mở được camera. Bạn có thể chơi bằng chuột hoặc chạm.`); }
  $('camBtn').disabled = false;
}
let lock; async function wake() { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* optional */ } }

const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];
function drawCam() { // your hands, with the string drawn between them
  const c = $('cam'), x = c.getContext('2d'), v = camera.video; if (!v.videoWidth) return; const w = 320, h = Math.round((320 * v.videoHeight) / v.videoWidth), t = performance.now() / 1000; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  x.save(); x.translate(w, 0); x.scale(-1, 1); x.drawImage(v, 0, 0, w, h); x.restore(); x.fillStyle = 'rgba(20,35,63,.3)'; x.fillRect(0, 0, w, h); x.lineCap = 'round';
  const { bow: b, string: s } = archer, on = (r) => r.raw && t - r.seen < 0.3; if (on(b) && on(s)) { x.strokeStyle = archer.held ? '#ffc93a' : '#ffffff90'; x.lineWidth = 3 + 5 * archer.draw; x.beginPath(); x.moveTo(b.x * h, b.y * h); x.lineTo(s.x * h, s.y * h); x.stroke(); }
  for (const [r, col] of [[b, '#5fe0c8'], [s, archer.held ? '#ffc93a' : '#ff9a8a']]) if (on(r)) { x.strokeStyle = col; x.lineWidth = 5; x.beginPath(); for (const [i, j] of BONES) { x.moveTo(r.raw.p[i].x * h, r.raw.p[i].y * h); x.lineTo(r.raw.p[j].x * h, r.raw.p[j].y * h); } x.stroke(); }
}

/* ---------- mouse, touch, keys ---------- */
const ptr = { x: 0, y: 0, down: false, at: 0, keys: new Set() };
const place = (e) => { ptr.x = (e.clientX / innerWidth) * 2 - 1; ptr.y = 1 - (e.clientY / innerHeight) * 2; };
$('scene').addEventListener('pointermove', place); $('scene').addEventListener('pointerdown', (e) => { place(e); $('scene').setPointerCapture(e.pointerId); if (!hands && state === 'run' && !paused) { ptr.down = true; ptr.at = clock; } }); const up = () => { if (ptr.down) { ptr.down = false; ptr.fire = true; } }; $('scene').addEventListener('pointerup', up); $('scene').addEventListener('pointercancel', () => { ptr.down = false; });
addEventListener('keydown', (e) => { if (e.target.closest?.('input,button,a')) return; if (e.key === 'Escape' || e.key === 'p') { pause(!paused); return; } if (/^(Arrow|\s$)/.test(e.key) && state === 'run') { e.preventDefault(); if (e.key === ' ' && !e.repeat && !hands) { ptr.down = true; ptr.at = clock; } ptr.keys.add(e.key); } });
addEventListener('keyup', (e) => { ptr.keys.delete(e.key); if (e.key === ' ') up(); }); addEventListener('blur', () => { ptr.keys.clear(); ptr.down = false; });

const HOME = 0.005; // where the bow points when the hand is at rest: level with the nearest straw targets
function control(dt) { // fills `aim`; returns a shot { yaw, pitch, draw } at the moment of release
  if (hands) { const t = performance.now() / 1000; if (!debug) archer.expire(t); aim.draw = archer.draw; aim.held = archer.held; if (archer.home) { const a = archer.aim; aim.yaw = clamp(a.yaw, -0.8, 0.8); aim.pitch = clamp(a.pitch + HOME, -0.14, 0.62); } const s = archer.take(); return s && { yaw: clamp(s.yaw, -0.8, 0.8), pitch: clamp(s.pitch + HOME, -0.14, 0.62), draw: s.draw }; }
  if (state !== 'run') { aim.yaw = 0.06 * Math.sin(clock * 0.2) + (state === 'menu' ? -0.2 : 0); aim.pitch = 0.07; aim.draw = 0; aim.held = false; return null; }
  const k = ptr.keys, kx = k.has('ArrowRight') - k.has('ArrowLeft'), ky = k.has('ArrowUp') - k.has('ArrowDown'); ptr.x = clamp(ptr.x + kx * dt * 0.9, -1, 1); ptr.y = clamp(ptr.y + ky * dt * 0.9, -1, 1);
  aim.yaw = ptr.x * 0.62; aim.pitch = ptr.y > 0 ? 0.06 + ptr.y * 0.46 : 0.06 + ptr.y * 0.2; aim.held = ptr.down; aim.draw = ptr.down ? clamp((clock - ptr.at) / 0.65, 0, 1) : 0;
  if (!ptr.fire) return null; ptr.fire = false; const draw = clamp((clock - ptr.at) / 0.65, 0, 1); return draw > 0.25 ? { yaw: aim.yaw, pitch: aim.pitch, draw } : null;
}

/* ---------- shooting ---------- */
const FROM = [EYE[0], EYE[1] - 0.1, EYE[2]], UP = new THREE.Vector3(0, 0, 1), arrowMesh = arrowGeo(), arrowMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
function shoot(s) {
  const v = range.assist(FROM, launch(s.yaw, s.pitch, s.draw), hands ? 0.65 : 0.3), A = range.loose(FROM, v), o = new THREE.Mesh(arrowMesh, arrowMat); o.scale.setScalar(1.35); o.start = bow.tip(new THREE.Vector3()); scene.add(o); flying.set(A.id, o); bow.loose(); loadedAt.t = clock + 0.28;
  audio.sample('shot', { vol: 0.75 + 0.5 * s.draw, rate: 0.92 + 0.12 * s.draw }); creak?.(); creak = null; full = false; if (!calm.matches) shake = 0.35 * s.draw; tried++;
}
function pop(p, big, small = '', kind = '') { const q = V(p).project(cam); if (q.z > 1) return; const e = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span'); e.className = 'pop ' + kind; b.textContent = big; s.textContent = small; e.append(b, s); e.style.left = clamp((q.x + 1) * 50, 10, 90) + '%'; e.style.top = clamp((1 - q.y) * 50 - 5, 12, 84) + '%'; $('pops').append(e); setTimeout(() => e.remove(), 1200); }
function combo() { text('mult', '×' + range.mult); $('combo').dataset.n = range.mult === 5 ? 3 : range.streak % 3; }
const sparks = (p, n, [r, g, b], push, size = 0.12, life = 0.7, grav = 4) => { const q = () => (Math.random() - 0.5) * 2 * push; for (let i = 0; i < n; i++) spark.emit(...p, q(), q() + push * 0.3, q(), r, g, b, life * (0.5 + Math.random()), grav, size * (0.5 + Math.random())); };
const splash = (p, n = 16) => { valley.ripple(p[0], p[2], 0.35); for (let i = 0; i < n; i++) mist.emit(p[0], 0.1, p[2], (Math.random() - 0.5) * 2.4, 2 + Math.random() * 3.5, (Math.random() - 0.5) * 2.4, 0.95, 0.97, 1, 0.8, 9, 0.12 + Math.random() * 0.14, 0.75); };
const BITS = { pot: ['#b4552d', '#8d2f22', '#f0d9a4', '#ff5d8f', '#ffc93a', '#1fb5a6'], kite: ['#e23b3b', '#ffc93a'], carp: ['#ff9a1f', '#ffd66b'], lantern: ['#e2421a', '#ffb04a'], straw: ['#d9b661', '#b98d3c'] };

function handle(e) {
  const pan = e.p ? clamp(V(e.p).project(cam).x, -1, 1) * 0.7 : 0;
  if (e.e === 'spawn') { const o = valley.make[e.T.k](); models.set(e.T.id, o); valley.pose(e.T, o, range.t); scene.add(o); if (e.T.k === 'straw' && state !== 'menu') setTimeout(() => valley.ripple(e.T.at(range.t)[0], e.T.at(range.t)[2], 0.3), 250); if (e.T.k === 'carp') e.T.bubbles = true; return; }
  if (e.e === 'gone') { models.get(e.T.id)?.removeFromParent(); models.delete(e.T.id); return; }
  const o = flying.get(e.A.id); flying.delete(e.A.id);
  if (e.e === 'miss') { o?.removeFromParent(); if (e.wet) { splash(e.p); audio.sample('splash', { vol: clamp(16 / -e.p[2], 0.15, 0.7), pan }); } combo(); return; }
  const { T, p } = e, m = models.get(T.id), col = new THREE.Color(BITS[T.k].at(-1)); models.delete(T.id); if (!m) return;
  if (T.k === 'straw') { m.attach(o); o.position.z -= 0.1; dying.push({ o: m, t: 0, k: 'straw', v: [0, 0, 0] }); valley.burst(p, BITS.straw, 7, 1.6); audio.sample('thud', { vol: 1.1, pan }); if (e.bull) sparks(p, 40, [2.6, 1.7, 0.4], 5); }
  else { o?.removeFromParent();
    if (T.k === 'pot') { m.removeFromParent(); valley.burst(p, BITS.pot, 34, 4.2); sparks(p, 14, [1.4, 1, 0.6], 3); audio.sample('pot', { vol: 1.3, pan, rate: 1.15 }); audio.sample('glass', { vol: 0.3, pan, rate: 0.8 }); }
    if (T.k === 'lantern') { m.removeFromParent(); valley.burst(p, BITS.lantern, 12, 2.2); sparks(p, 60, [3, 1.2, 0.25], 4.5, 0.16, 1.1, -0.6); audio.sample('fire', { vol: 0.75, pan, rate: 1.3 }); }
    if (T.k === 'kite') { dying.push({ o: m, t: 0, k: 'kite', v: [T.dir * 2, 1, 0] }); valley.burst(p, BITS.kite, 12, 2.5); sparks(p, 20, [2, 0.7, 0.4], 3); audio.sample('rip', { vol: 0.9, pan, rate: 1.5 }); audio.sample('wood', { vol: 0.6, pan }); }
    if (T.k === 'carp') { m.removeFromParent(); splash(p, 26); valley.burst(p, BITS.carp, 20, 4); sparks(p, 90, [3, 1.8, 0.4], 6.5, 0.17, 1.2); audio.sample('plunge', { vol: 0.8, pan }); audio.fx('win'); } }
  if (!range.practice) { const near = { straw: { 100: vi`HỒNG TÂM!`, 80: vi`Đẹp!` }[e.base] ?? '', pot: vi`Vỡ!`, lantern: '', kite: vi`Đứt dây!`, carp: vi`CÁ VÀNG! +5 giây` }[T.k]; pop(p, '+' + fmt(e.points), [near, e.m >= 28 && `${e.m} m`].filter(Boolean).join('  '), e.bull || T.k === 'carp' ? 'gold' : ''); text('score', fmt(range.score)); $('score').classList.remove('hit'); void $('score').offsetWidth; $('score').classList.add('hit'); if (e.bull || T.k === 'carp') text('live', near); }
  else pop(p, vi`PHẬP!`, '', 'gold');
  audio.fx('hit', range.streak); if (e.bull || T.k === 'carp') { audio.fx('trick', 1); if (!calm.matches) slow = 0.3; } combo(); if (!calm.matches) shake = Math.max(shake, 0.25);
}

/* ---------- every frame ---------- */
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
function flow(dt) { // what happens next, outside the shooting itself
  const t = performance.now() / 1000;
  guide.step(dt); if (state === 'lobby' && !guide.open) {
    const other = archer.left ? vi`phải` : vi`trái`, ready = camera.ready && archer.ready(debug ? archer.string.seen : t); let msg, k = 0;
    if (camera.error && !camera.ready) msg = vi`Không tải được phần nhận dạng tay. Kiểm tra mạng rồi tải lại trang.`;
    else if (!camera.ready) { msg = vi`Đang tải phần nhận dạng tay…`; k = camera.progress; }
    else if (step === 0) { hold = clamp(hold + (ready && archer.held ? dt / 0.8 : -dt * 2), 0, 1); k = hold; msg = ready ? vi`Nắm hai tay lại như đang cầm cung, rồi giữ yên` : vi`Giơ cả hai tay vào khung hình`; if (hold >= 1) { archer.center(); archer.take(); step = 1; tried = 0; audio.fx('go'); } }
    else { k = tried / 2; msg = !ready ? vi`Giơ cả hai tay vào khung hình` : tried ? vi`Hay lắm! Bắn thêm một mũi nữa` : archer.draw > 0.7 ? vi`Mở tay ${other} ra để bắn!` : archer.held ? vi`Kéo tay ${other} ra xa tay cầm cung` : vi`Nắm tay ${other} lại để cầm dây`; if (tried >= 2 && !range.arrows.length && (endAt += dt) > 0.9) begin(); }
    text('lobbyMsg', msg); $('ring').style.setProperty('--k', k); if (tried < 2) endAt = 0;
  }
  if (state === 'count') { const n = Math.ceil(count); count -= dt; const m = Math.ceil(count); if (m !== n || !$('count').textContent) { if (m > 0 && m < 4) { text('count', m); audio.fx('tick'); audio.say([vi`Một`, vi`Hai`, vi`Ba`][m - 1]); } } if (count <= 0) { text('count', ''); archer.take(); setState('run'); audio.fx('go'); audio.sample('gong', { vol: 0.5 }); } }
  if (state === 'run') {
    const s = Math.ceil(range.left); if (s !== flow.s) { flow.s = s; text('clock', `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`); $('clock').classList.toggle('hurry', s <= 10); if (s <= 5 && s > 0) audio.fx('tick'); }
    const seen = !hands || t - Math.max(archer.bow.seen, archer.string.seen) < 0.6; $('camBox').classList.toggle('lost', !seen); lostFor = seen || debug ? 0 : lostFor + dt; if (lostFor > 2) { lostFor = 0; pause(true, vi`Tay bạn đâu rồi?`, vi`Giơ hai tay vào khung hình để chơi tiếp.`); }
    if (range.over && (endAt += dt) > 1.4) results(); else if (!range.over) endAt = 0;
  }
  if (state === 'results' && hands) { endAt += dt; }
}
function frame(now, forced) {
  if (state === 'run' && !paused) track.time(Math.min(1, (now - last) / 1000)); // real time, also where the picture is slow
  const raw = forced ?? Math.min(0.1, (now - last) / 1000); last = now; if (!forced) camera.tick(now);
  if (paused) { if (hands && $('pauseWhy').textContent.startsWith(vi`Tay bạn`) && archer.ready(now / 1000)) { archer.take(); pause(false); } renderer.info.reset(); return; }
  clock += raw; slow = Math.max(0, slow - raw); const dt = raw * (slow > 0 ? 0.35 : 1); flow(raw); if (paused) return;
  const shot = control(raw), can = state === 'run' ? range.left > 0 : state === 'lobby' && step === 1;
  if (shot && can && clock > loadedAt.t) shoot(shot); else if (shot && state === 'results' && endAt > 2 && shot.draw > 0.6 && document.activeElement !== $('nick')) begin();
  if (aim.held && aim.draw > 0.15 && !creak && can) { const stop = audio.sample('creak', { vol: 0.35, rate: 1.5 }); if (stop) creak = stop; } if (!aim.held && creak) { creak(); creak = null; }
  if (aim.draw > 0.97 && !full && can) { full = true; audio.fx('tick'); } if (aim.draw < 0.8) full = false;

  range.step(state === 'count' || state === 'results' ? 0 : dt); for (const e of range.events.splice(0)) handle(e); const night = state === 'menu' ? 0.12 : range.night; valley.update(dt, night);
  for (const T of range.targets) { const o = models.get(T.id); if (!o) continue; valley.pose(T, o, range.t); if (T.k === 'carp') { const a = range.t - T.born, p = T.at(range.t); if (a < 1 && Math.random() < dt * 9) { valley.ripple(p[0] + (Math.random() - 0.5), p[2] + (Math.random() - 0.5), 0.2); sparks([p[0], 0.1, p[2]], 3, [2.4, 1.6, 0.5], 1.4); } if (a > 1 && T.bubbles) { T.bubbles = false; splash([p[0], 0, p[2]], 22); audio.sample('splash', { vol: 0.6 }); } else if (a > 1 && p[1] > 0) sparks(p, 2, [2.2, 1.3, 0.3], 0.8); } if (T.k === 'lantern' && Math.random() < dt * 3) { const p = T.at(range.t); if (p[1] > 0) sparks([p[0], p[1] - 0.6, p[2]], 1, [2, 0.9, 0.2], 0.3, 0.08, 1, -0.3); } }
  for (const A of range.arrows) { const o = flying.get(A.id); if (!o) continue; const p = along(A.o, A.v, A.t), b = Math.min(1, A.t / 0.14); tmp.set(...p); o.position.copy(o.start).lerp(tmp, b); if (b < 1) o.position.lerpVectors(o.start, tmp, b); tmp2.set(-A.v[0], -(A.v[1] - 9.8 * A.t), -A.v[2]).normalize(); o.quaternion.setFromUnitVectors(UP, tmp2); if (A.t > 0.04) spark.emit(o.position.x, o.position.y, o.position.z, 0, 0, 0, 1.3, 1, 0.6, 0.28, 0, 0.07); }
  for (let i = dying.length; i--;) { const d = dying[i]; d.t += dt; if (d.k === 'straw') { d.o.rotation.x = 0.05 * Math.sin(d.t * 34) * Math.exp(-d.t * 7); if (d.t > 0.7) d.o.position.y -= dt * 5 * (d.t - 0.6); } else { d.v[1] -= 5 * dt; d.o.position.x += d.v[0] * dt; d.o.position.y += d.v[1] * dt; d.o.rotation.z += 2.4 * dt; d.o.rotation.y += 3 * dt; } if (d.o.position.y < -3) { if (d.k === 'kite') splash([d.o.position.x, 0, d.o.position.z]); d.o.removeFromParent(); dying.splice(i, 1); } }

  // view: follows the aim, narrows a little at full draw
  const py = view.yaw, pp = view.pitch, still = calm.matches; view.yaw = damp(view.yaw, aim.yaw, hands ? 16 : 14, raw); view.pitch = damp(view.pitch, aim.pitch, hands ? 16 : 14, raw); view.vx = (view.yaw - py) / raw; view.vy = (view.pitch - pp) / raw; shake = Math.max(0, shake - raw * 1.8); view.fov = damp(view.fov, still ? 58 : lerp(58, 47, aim.draw), 7, raw);
  cam.rotation.set(view.pitch + shake * shake * 0.05 * Math.sin(clock * 71), -view.yaw + shake * shake * 0.05 * Math.sin(clock * 83), 0); cam.fov = cam.aspect < 1 ? view.fov * 1.25 : view.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  bow.g.visible = state !== 'menu' && state !== 'results'; bow.update(raw, { draw: aim.draw, held: aim.held, loaded: clock > loadedAt.t, left: archer.left, vx: view.vx, vy: view.vy, time: clock });
  const aiming = can && clock > loadedAt.t; sight.visible = aiming; if (aiming) { const v = launch(aim.yaw, aim.pitch, Math.max(0.35, aim.draw)), see = range.predict(FROM, aim.held ? range.assist(FROM, v, hands ? 0.65 : 0.3) : v); sight.position.set(...see.p); sight.material.color.set(see.T && aim.held ? '#ffc93a' : '#ffffff'); sight.material.opacity = aim.held ? 1 : 0.55; const k = lerp(0.1, 0.052, aim.draw) * (full && !still ? 1 + 0.06 * Math.sin(clock * 14) : 1); sight.scale.set(k, k, 1);
    beads.forEach((b, i) => { const u = 0.16 + 0.72 * (i / beads.length); b.visible = aim.draw > 0.12; b.position.set(...along(FROM, v, see.t * u)); b.material.opacity = 0.75 * aim.draw * (1 - i / 11); b.scale.setScalar(0.011 - i * 0.0006); }); } else for (const b of beads) b.visible = false;
  spark.update(dt); mist.update(dt); mist.u.tint.value.copy(scene.fog.color).lerp(tmpWhite, 0.5); audio.ride(state === 'run' ? 7 : 5, 0, false);
  if (quality === 2) composer.render(); else renderer.render(scene, cam);
  if (!forced && document.visibilityState === 'visible') { ema = ema * 0.96 + raw * 1000 * 0.04; slowFor = ema > 25 ? slowFor + raw : 0; if (slowFor > 2.5 && quality > 0) { quality--; slowFor = 0; ema = 16; resize(); } }
}
const tmpWhite = new THREE.Color(1, 1, 1); let ema = 16, slowFor = 0;

/* ---------- results and the shared board ---------- */
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { if (!debug) try { localStorage.setItem(k, v); } catch { /* storage blocked */ } } };
const uuid = () => crypto.randomUUID?.() ?? '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (+c / 4)))).toString(16));
let player = store.get('veo-player'), sent = null; if (!/^[0-9a-f-]{36}$/.test(player ?? '')) store.set('veo-player', (player = uuid())); // the same random id as the other games here
async function send() { // when a run ends, and again if the name changes
  if (!sent) return; const now = sent; let b = null; text('rRank', vi`Đang tải bảng…`);
  try { if (debug) throw 0; const r = await fetch('api/scores', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...now, pid: player, n: $('nick').value.trim().slice(0, NAME) }), keepalive: true, signal: AbortSignal.timeout(7000) }); if (!r.ok) throw r.status; b = await r.json(); } catch { /* shown below */ }
  if (sent !== now) return; show('topTitle', !!b); text('rRank', b ? (b.all.some((e) => e.me) ? '' : vi`Chưa vào top 10. Thử lại nhé!`) : vi`Không kết nối được bảng chung. Kỷ lục vẫn lưu trên máy này.`);
  $('top').replaceChildren(...(b?.all ?? []).slice(0, 10).map((e, i) => { const li = document.createElement('li'), cell = (tag, v) => { const c = document.createElement(tag); c.textContent = v; li.append(c); }; if (e.me) li.className = 'me'; cell('span', i + 1); cell('b', e.n || vi`Cung thủ`); cell('em', fmt(e.v)); return li; }));
}
function results() {
  const R = range, best = +store.get('phap-best') || 0, n = R.score ? 1 + (R.score >= 4000) + (R.score >= 10000) : 0; endAt = 0; setState('results'); audio.fx('win'); audio.sample('gong', { vol: 0.5 });
  $('stars').dataset.n = n; $('stars').setAttribute('aria-label', vi`${n} trên 3 sao`); text('rScore', fmt(R.score)); text('rBest', R.score > best ? vi`Kỷ lục mới của bạn!` : vi`Kỷ lục của bạn: ${fmt(best)}`); if (R.score > best) store.set('phap-best', R.score);
  $('rows').replaceChildren(...[[vi`Trúng`, vi`${R.hits}/${R.shots} mũi tên`], [vi`Hồng tâm`, R.bulls], [vi`Liên tiếp dài nhất`, R.best], [vi`Phát xa nhất`, `${R.far} m`]].flatMap(([a, b]) => [Object.assign(document.createElement('dt'), { textContent: a }), Object.assign(document.createElement('dd'), { textContent: b })]));
  text('rHint', hands ? vi`Hoặc kéo cung và thả để chơi lại ngay.` : ''); $('nick').value ||= store.get('veo-nick')?.slice(0, NAME) ?? ''; $('nick').placeholder = vi`Cung thủ`; $('top').replaceChildren(); text('rRank', '');
  sent = R.score ? { m: 'cung', v: R.score, h: 0, id: uuid() } : null; send(); $('again').focus({ preventScroll: true });
}
$('nick').oninput = () => store.set('veo-nick', $('nick').value.trim().slice(0, NAME)); $('nick').onchange = send; $('nick').onkeydown = (e) => { if (e.key === 'Enter') $('nick').blur(); };

/* ---------- buttons ---------- */
$('camBtn').onclick = openCamera; $('mouseBtn').onclick = () => { audio.start(); audio.loadBank('audio/cung.mp3', SOUNDS); wake(); hands = false; explain(false, (go) => go && begin()); }; $('back').onclick = home; $('quit').onclick = $('other').onclick = $('others').onclick = () => leave('tro'); $('random').onclick = () => leave('ngau'); $('again').onclick = begin; $('resume').onclick = () => { archer.take(); pause(false); }; $('pauseBtn').onclick = () => pause(true);
$('skip').onclick = () => { if (!archer.home) { if (archer.bow.x === undefined) archer.home = { x: camera.aspect * (archer.left ? 0.42 : 0.58), y: 0.5 }; else archer.center(); } begin(); };
$('mute').onclick = () => { const on = audio.toggle(); $('mute').dataset.on = on; $('mute').setAttribute('aria-label', on ? vi`Tắt âm thanh` : vi`Bật âm thanh`); };
const side = (left) => { archer.left = left; store.set('phap-side', left ? 'left' : 'right'); }; for (const r of document.querySelectorAll('input[name=side]')) { r.checked = r.value === (store.get('phap-side') ?? 'left'); r.onchange = () => side(r.value === 'left'); } archer.left = store.get('phap-side') !== 'right';
document.addEventListener('visibilitychange', () => { if (debug) return; if (document.hidden) { if (state === 'run') pause(true, vi`Bạn vừa rời trang`); else audio.sleep(true); } else { if (!paused) audio.sleep(false); if (lock?.released) wake(); } last = performance.now(); });

const from = location.hash.slice(1); if (['cam', 'phim'].includes(from)) { document.body.dataset.how = from; if (from === 'phim') text('mouseBtn', vi`Chơi`); } // how they already chose to play on the other page
const leave = (to) => { location.href = `./?lang=${lang}#${to}${hands || document.body.dataset.how === 'cam' ? '-cam' : ''}`; };
setState('menu'); if (!debug) hello(store, (name) => ($('nick').value = name));
if (debug) window.phap = { get range() { return range; }, get state() { return state; }, get quality() { return quality; }, set quality(q) { quality = q; resize(); }, get ema() { return ema; }, archer, camera, valley, bow, cam, scene, renderer, aim, ptr, view, begin, setState, shoot, results, fresh, set hands(h) { hands = h; }, go(dt = 1 / 60, n = 1) { for (let i = 0; i < n; i++) frame(performance.now(), dt); return state; } };
else renderer.setAnimationLoop(() => frame(performance.now())); // the browser stops this loop when the tab is hidden
