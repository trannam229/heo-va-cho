// The party games: what the menu needs to know before any of them is loaded. Pure data.
// kind: 'vs' (one winner) or 'coop' (one team). max: 3 where three can play, otherwise two. tap: one button is enough on a touch screen. edge: see prize()
// fine: a sports game, read by the fast camera and js/stroke.js. cup: false keeps a game out of the tournament (take it off once the game and its films exist)
import { vi } from '../lang.js';
import { dots } from './base.js';
export const PARTY = {
  gia: { name: vi`Giã bánh dày`, kind: 'coop' },
  im: { name: vi`Im re!`, kind: 'vs', aid: vi`trâu tha lỗi nhỏ, thêm quà`, edge: 0.35 },
  chim: { name: vi`Chim bay`, kind: 'vs', aid: vi`giơ chậm hay thấp vẫn tính` },
  mo: { name: vi`Leo cột mỡ`, kind: 'vs', aid: vi`tay bám chắc hơn`, edge: 0.35 },
  canh: { name: vi`Vỗ cánh đôi`, kind: 'coop' },
  trung: { name: vi`Khiêng trứng`, kind: 'coop' },
  keo: { name: vi`Kéo co`, kind: 'vs', aid: vi`kéo khỏe hơn`, edge: 1.3 },
  lan: { name: vi`Múa lân`, kind: 'coop' },
  nhuom: { name: vi`Nhuộm ruộng`, kind: 'vs', aid: vi`cọ to hơn` },
  ca: { name: vi`Câu cá khủng`, kind: 'coop' },
  gop: { name: vi`Góp ngón`, kind: 'coop' },
  oan: { name: vi`Oẳn tù tì`, kind: 'vs', aid: vi`búa và nắp nồi to hơn`, edge: 0.35 },
  xanh: { name: vi`Đèn xanh, đèn đỏ`, kind: 'vs', max: 3, tap: true, aid: vi`chạy khỏe hơn` },
  cheo: { name: vi`Chèo thuyền`, kind: 'coop' },
  boi: { name: vi`Bơi lội`, kind: 'vs', max: 3, aid: vi`bơi nhanh hơn`, edge: 0.35 },
  tennis: { name: vi`Tennis`, kind: 'vs', fine: true, aid: vi`đánh lệch giờ vẫn trúng`, edge: 0.35 },
  pick: { name: vi`Pickleball`, kind: 'vs', fine: true, aid: vi`đánh lệch giờ vẫn vào sân`, edge: 0.45 },
  chay: { name: vi`Bóng chày`, kind: 'vs', fine: true, aid: vi`gậy dễ trúng bóng hơn`, edge: 0.35 },
  khang: { name: vi`Đánh khăng`, kind: 'vs', fine: true, aid: vi`gậy dễ trúng khăng hơn`, edge: 0.35 },
  kiem: { name: vi`Đấu kiếm`, kind: 'vs', fine: true, aid: vi`đỡ dễ hơn`, edge: 1 },
  gon: { name: vi`Bắt luân lưu`, kind: 'vs', fine: true, aid: vi`bàn tay to hơn`, edge: 0.35 },
  con: { name: vi`Ném còn`, kind: 'vs', fine: true, aid: vi`vòng còn rộng hơn`, edge: 0.35 },
};
export const IDS = Object.keys(PARTY);
// How sharp the computer plays against somebody alone, for each difficulty: easy, medium, hard, impossible. Above 1 it is quicker than any person and shows no mercy when it is ahead.
export const SKILL = [0.15, 0.4, 0.7, 1.2];
// A sharper computer leaves fewer points to take. `edge` pays for that, or the better player would stand lower on the leaderboard. Tuned with test/scores.test.mjs. r: what result() returned; level: the computer's skill, one of SKILL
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
  tennis: () => [import('./tennis.js'), import('./tennis-view.js')], pick: () => [import('./pick.js'), import('./pick-view.js')], chay: () => [import('./chay.js'), import('./chay-view.js')], khang: () => [import('./khang.js'), import('./khang-view.js')],
  kiem: () => [import('./kiem.js'), import('./kiem-view.js')], gon: () => [import('./gon.js'), import('./gon-view.js')], con: () => [import('./con.js'), import('./con-view.js')],
};
export const load = async (id) => { const [logic, view] = await Promise.all(LOAD[id]()); return { id, ...logic, ...view }; };

// A tournament: five different games, none of the one before (was), never three tiring ones in a row, both kinds present, and a versus game at the end: it counts double, and a co-op one would give both the same.
const TIRING = new Set(['gia', 'im', 'mo', 'canh', 'keo', 'nhuom', 'ca', 'xanh', 'cheo', 'boi', 'tennis', 'pick', 'kiem', 'gon', 'con']);
export function lineup(rand = Math.random, n = 5, was = []) {
  for (let tries = 0; ; tries++) {
    const l = IDS.filter((id) => PARTY[id].cup !== false && !was.includes(id)).map((id) => [rand(), id]).sort((a, b) => a[0] - b[0]).slice(0, n).map((x) => x[1]), coop = l.filter((id) => PARTY[id].kind === 'coop').length;
    if (tries > 200 || (coop >= 1 && coop <= 2 && PARTY[l.at(-1)].kind === 'vs' && !l.some((id, i) => i > 1 && TIRING.has(id) && TIRING.has(l[i - 1]) && TIRING.has(l[i - 2])))) return l;
  }
}
