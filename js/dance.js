// Poses, choreography and scoring. Pure data and maths: no DOM, runs in Node for tests.
import { vi } from './lang.js';
import { clamp } from './pose.js';
const RAD = Math.PI / 180;

// Arm angles in degrees, measured outward from hanging: 0 down, 90 sideways, 180 up. [upper arm, forearm] for the
// arm on the left and on the right of the screen (the player sees a mirror). c = crouch, key = arrow in keyboard play.
const P = (key, l, r, c = 0) => ({ key, c, dir: key === 'l' ? -1 : key === 'r' ? 1 : 0, arms: { L: { a: -l[0] * RAD, b: -l[1] * RAD }, R: { a: r[0] * RAD, b: r[1] * RAD } } });
const HIP = [52, -48];
export const POSES = {
  up: P('u', [168, 176], [168, 176]), vee: P('u', [138, 138], [138, 138]), wide: P('d', [90, 90], [90, 90]), cactus: P('d', [90, 176], [90, 176]), roof: P('u', [132, 218], [132, 218]), hips: P('d', HIP, HIP),
  upL: P('l', [168, 176], HIP), upR: P('r', HIP, [168, 176]), sideL: P('l', [92, 92], [-62, -88]), sideR: P('r', [-62, -88], [92, 92]),
  fanL: P('l', [90, 176], [90, 4]), fanR: P('r', [90, 4], [90, 176]), slopeL: P('l', [135, 135], [48, 48]), slopeR: P('r', [48, 48], [135, 135]),
  squat: P('d', [90, 90], [90, 90], 0.8), frog: P('d', [90, 176], [90, 176], 0.8),
};
for (const k in POSES) POSES[k].id = k;

// seq: poses taken in turn, one every `every` beats
export const MOVES = {
  drum: [vi`Gõ trống hội`, 1, 'upL', 'upR'], bird: [vi`Cánh chim núi`, 1, 'wide', 'vee'], fan: [vi`Quạt thóc`, 1, 'fanL', 'fanR'], lamp: [vi`Thả đèn`, 1, 'cactus', 'up'],
  reap: [vi`Gặt lúa`, 2, 'sideL', 'sideR'], pass: [vi`Đèo dốc`, 2, 'slopeL', 'slopeR'], roof: [vi`Dựng nhà sàn`, 2, 'hips', 'roof'], sun: [vi`Mặt trời mọc`, 2, 'squat', 'up'], frog: [vi`Ếch gọi mưa`, 2, 'frog', 'cactus'], brolly: [vi`Xòe ô`, 2, 'wide', 'roof'],
};

// One letter per bar: capital = gold, '!' = freeze, '.' = catch your breath. First two bars are always free.
const LETTER = { d: 'drum', b: 'bird', f: 'fan', l: 'lamp', r: 'reap', p: 'pass', h: 'roof', s: 'sun', e: 'frog', o: 'brolly' };
export const SONGS = {
  cho: { name: vi`Chợ phiên`, bpm: 100, chart: '..ppbbrrooB!ppllrrooL.ppssrrS' },
  trong: { name: vi`Trống hội`, bpm: 116, chart: '..ddppffooD!bbssddhhF.eellffrrD!ddooL' },
  den: { name: vi`Đêm đèn lồng`, bpm: 132, chart: '..ffddbbssF!lleeddrrL.ffbbhhooD!sseeffddB.llddF' },
};
export const barsOf = (chart, ch) => [...chart].flatMap((c, i) => (c === ch ? [i] : []));

export function note(at, id, len, gold = false, extra = {}) {
  const [name, every, ...seq] = MOVES[id] ?? [POSES[id] && '', len, id];
  const hits = []; for (let b = 0; b < len; b += every) hits.push({ at: at + b, pose: POSES[seq[(b / every) % seq.length]], best: 0 });
  return { at, id, len, every, name, gold, hits, ...extra };
}
export const buildDance = (song) => [...song.chart].flatMap((c, i) => {
  if (c === '.') return []; if (c === '!') return [{ at: i * 4, len: 4, freeze: true, name: vi`Đứng im!`, hits: [], still: 0, seen: 0 }];
  return [note(i * 4, LETTER[c.toLowerCase()], 4, c !== c.toLowerCase())];
});

// 0..1: how close one arm, or the whole body, is to a pose. Full marks within 18 degrees, nothing past 63.
export function armMatch(body, pose, k) {
  let sum = 0; for (const j of ['a', 'b']) { let d = Math.abs(body.arms[k][j] - pose.arms[k][j]) % (2 * Math.PI); if (d > Math.PI) d = 2 * Math.PI - d; sum += clamp(1 - (d / RAD - 18) / 45, 0, 1); }
  return sum / 2;
}
export function match(body, pose) { // the weaker arm counts most: one arm right and one wrong is not the move
  const l = armMatch(body, pose, 'L'), r = armMatch(body, pose, 'R'), c = body.crouch ?? 0;
  return (0.2 * (l + r) + 0.6 * Math.min(l, r)) * (pose.c ? 0.4 + 0.6 * clamp(c / 0.45, 0, 1) : 1 - 0.5 * clamp((c - 0.3) / 0.4, 0, 1));
}
// When a pose may land, in seconds around its beat. Late is normal (camera plus reaction), but it must not reach the next pose.
export const inWindow = (t, at, gap) => t > at - 0.12 && t < at + Math.min(0.45, 0.85 * gap);
export const HIT = 0.7; // from here on a pose counts as done right
export const RATES = [[0.8, vi`Đỉnh!`, 'gold'], [0.6, vi`Đẹp!`, ''], [0.4, vi`Được!`, ''], [0, vi`Hụt nhịp`, 'bad']];
export const rate = (s) => RATES.findIndex(([min]) => s >= min);
export const noteScore = (n) => (n.freeze ? (n.seen ? n.still / n.seen : 0) : n.hits.reduce((a, h) => a + h.best, 0) / n.hits.length);
export const worth = (n) => (n.gold ? 3 : n.freeze ? 2 : 1); // a perfect dance is always 10.000 points
export const dancePoints = (notes) => 10000 * notes.reduce((a, n) => a + (n.done ? noteScore(n) * worth(n) : 0), 0) / notes.reduce((a, n) => a + worth(n), 0);

// "Nhớ điệu": watch a growing string of poses, then repeat it from memory
export const RECALL = ['up', 'wide', 'fanL', 'fanR', 'slopeL', 'slopeR', 'sideL', 'sideR', 'squat'];
export function recallRound(beat, chain) {
  const show = chain.map((id, i) => note(beat + i * 2, id, 2, false, { show: true })), from = beat + chain.length * 2 + 2;
  return { show, ask: chain.map((id, i) => note(from + i * 2, id, 2, false, { hidden: true })), turn: from - 2, end: from + chain.length * 2 + 2 };
}

// A stick figure drawn from the same angles the scoring uses, so cards can never disagree with it.
export function figure(pose, arrow = false) {
  const y = pose.c * 15, q = (n) => n.toFixed(1), arm = ({ a, b }, s) => { const x0 = 50 + s * 9, y0 = 42 + y, x1 = x0 + Math.sin(a) * 17, y1 = y0 + Math.cos(a) * 17; return `M${q(x0)} ${q(y0)}L${q(x1)} ${q(y1)}L${q(x1 + Math.sin(b) * 17)} ${q(y1 + Math.cos(b) * 17)}`; };
  const legs = pose.c ? `M50 ${q(62 + y)}L32 ${q(66 + y)}L36 94M50 ${q(62 + y)}L68 ${q(66 + y)}L64 94` : pose.run ? 'M50 64L35 72L39 88M50 64L59 94' : 'M50 64L41 94M50 64L59 94';
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><g class="stick"><circle cx="50" cy="${q(27 + y)}" r="7.5"/><path d="M41 ${q(42 + y)}H59M50 ${q(42 + y)}V${q(63 + y)}${legs}"/><path class="al" d="${arm(pose.arms.L, -1)}"/><path class="ar" d="${arm(pose.arms.R, 1)}"/></g>${arrow ? `<text x="50" y="99" text-anchor="middle">${ARROW[pose.key]}</text>` : ''}</svg>`;
}
export const ARROW = { l: '←', r: '→', u: '↑', d: '↓' };
// poses cut into the snow walls of the ski game
export const HOLES = { up: vi`Hai tay lên`, wide: vi`Dang tay`, fanL: vi`Cối xay trái`, fanR: vi`Cối xay phải`, slopeL: vi`Chéo trái`, slopeR: vi`Chéo phải`, upL: vi`Tay trái lên`, upR: vi`Tay phải lên`, squat: vi`Ngồi dang tay` };
// what is cut out for a pose: thick lines as [radius, [x, y], ...] in metres, x from the middle of the hole, y above the snow
export function cutout({ arms, c }) {
  const low = c * 0.42, top = 1.5 - low, arm = (q, s) => { const x = s * 0.24 + Math.sin(q.a) * 0.34, y = top - Math.cos(q.a) * 0.34; return [0.26, [s * 0.24, top], [x, y], [x + Math.sin(q.b) * 0.5, y - Math.cos(q.b) * 0.5]]; };
  return [arm(arms.L, -1), arm(arms.R, 1), [0.525, [0, top - 0.1], [0, 0.95 - low]], [0.475, [0, 0.95 - low], [0, 0.1]], [0.52, [0, top + 0.5], [0, top + 0.51]]];
}
const DOTS = Object.fromEntries(Object.keys(HOLES).map((id) => [id, cutout(POSES[id]).flatMap(([r, ...q]) => q.slice(1).flatMap(([x, y], i) => [0, 0.25, 0.5, 0.75, 1].map((k) => [q[i][0] + (x - q[i][0]) * k, q[i][1] + (y - q[i][1]) * k, r])))]));
// how far the middle of b has to be to the right of a, so that 0.3 m of snow stays between the two holes; a raised arm may reach over a lowered one
export const apart = (a, b) => { let far = 0; for (const [x, y, r] of DOTS[a]) for (const [X, Y, q] of DOTS[b]) { const s = r + q + 0.3, h = y - Y; if (Math.abs(h) < s) far = Math.max(far, x - X + Math.sqrt(s * s - h * h)); } return far; };
