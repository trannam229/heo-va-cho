// The party games: what the menu needs to know before any of them is loaded. Pure data.
// kind: 'vs' (one winner) or 'coop' (one team). max: 3 where three can play, otherwise two. tap: one button is enough on a touch screen. edge: see prize()
import { vi } from '../lang.js';
import { dots } from './base.js';
export const PARTY = {
  gia: { name: vi`Giã bánh dày`, kind: 'coop' },
  im: { name: vi`Im re!`, kind: 'vs', aid: vi`trâu tha lỗi nhỏ, thêm quà`, edge: 0.35 },
  chim: { name: vi`Chim bay`, kind: 'vs', aid: vi`giơ chậm hay thấp vẫn tính` },
  mo: { name: vi`Leo cột mỡ`, kind: 'vs', aid: vi`tay bám chắc hơn`, edge: 0.35 },
  canh: { name: vi`Vỗ cánh đôi`, kind: 'coop' },
  trung: { name: vi`Khiêng trứng`, kind: 'coop' },
  keo: { name: vi`Kéo co`, kind: 'vs', aid: vi`kéo khỏe hơn`, edge: 0.8 },
  lan: { name: vi`Múa lân`, kind: 'coop' },
  nhuom: { name: vi`Nhuộm ruộng`, kind: 'vs', aid: vi`cọ to hơn` },
  ca: { name: vi`Câu cá khủng`, kind: 'coop' },
  gop: { name: vi`Góp ngón`, kind: 'coop' },
  oan: { name: vi`Oẳn tù tì`, kind: 'vs', aid: vi`búa và nắp nồi to hơn`, edge: 0.35 },
  xanh: { name: vi`Đèn xanh, đèn đỏ`, kind: 'vs', max: 3, tap: true, aid: vi`chạy khỏe hơn` },
  cheo: { name: vi`Chèo thuyền`, kind: 'coop' },
  boi: { name: vi`Bơi lội`, kind: 'vs', max: 3, aid: vi`bơi nhanh hơn`, edge: 0.35 },
};
export const IDS = Object.keys(PARTY);
// Alone, the computer gets sharper with every win (level() in game.js) and leaves fewer points to take. `edge` pays for that, or the better player would stand lower on the leaderboard. Tuned with test/scores.test.mjs. r: what result() returned; level: the computer's skill, 0.4 at first
export function prize(id, r, level) {
  const value = Math.min(20000, Math.round(r.value * (1 + (PARTY[id].edge ?? 0) * ((level ?? 0.4) - 0.4)))), say = (l) => l.map((x) => x.map((s) => (s === dots(r.value) ? dots(value) : s))); return { ...r, value, rows: say(r.rows), stats: say(r.stats) };
}
// Two people of very different strength on one machine: whoever is two or more rounds behind gets a little help in the next one, half at two, all of it at three, and it goes away again as they catch up. lead: rounds the left player is ahead. What the help is: `aid` in the list above; the games read it as this.aid[i], 0..1
export const helped = (wins) => { const top = Math.max(...wins); return wins.map((n) => Math.min(1, Math.max(0, (top - n - 1) / 2))); };
// Loaded only when somebody picks them.
const LOAD = {
  gia: () => [import('./gia.js'), import('./gia-view.js')], im: () => [import('./im.js'), import('./im-view.js')], chim: () => [import('./chim.js'), import('./chim-view.js')], mo: () => [import('./mo.js'), import('./mo-view.js')],
  canh: () => [import('./canh.js'), import('./canh-view.js')], trung: () => [import('./trung.js'), import('./trung-view.js')], keo: () => [import('./keo.js'), import('./keo-view.js')],
  lan: () => [import('./lan.js'), import('./lan-view.js')], nhuom: () => [import('./nhuom.js'), import('./nhuom-view.js')], ca: () => [import('./ca.js'), import('./ca-view.js')], gop: () => [import('./gop.js'), import('./gop-view.js')], oan: () => [import('./oan.js'), import('./oan-view.js')],
  xanh: () => [import('./xanh.js'), import('./xanh-view.js')], cheo: () => [import('./cheo.js'), import('./cheo-view.js')], boi: () => [import('./boi.js'), import('./boi-view.js')],
};
export const load = async (id) => { const [logic, view] = await Promise.all(LOAD[id]()); return { id, ...logic, ...view }; };

// A tournament: five different games, none of the one before (was), never three tiring ones in a row, both kinds present, and a versus game at the end: it counts double, and a co-op one would give both the same.
const TIRING = new Set(['gia', 'im', 'mo', 'canh', 'keo', 'nhuom', 'ca', 'xanh', 'cheo', 'boi']);
export function lineup(rand = Math.random, n = 5, was = []) {
  for (let tries = 0; ; tries++) {
    const l = IDS.filter((id) => !was.includes(id)).map((id) => [rand(), id]).sort((a, b) => a[0] - b[0]).slice(0, n).map((x) => x[1]), coop = l.filter((id) => PARTY[id].kind === 'coop').length;
    if (tries > 200 || (coop >= 1 && coop <= 2 && PARTY[l.at(-1)].kind === 'vs' && !l.some((id, i) => i > 1 && TIRING.has(id) && TIRING.has(l[i - 1]) && TIRING.has(l[i - 2])))) return l;
  }
}
