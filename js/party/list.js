// The party games: what the menu needs to know before any of them is loaded. Pure data.
// kind: 'vs' (one winner) or 'coop' (one team). max: 3 where three can play, otherwise two. tap: one button is enough on a touch screen. how: two poses the little figure alternates between, in degrees outward from hanging: [upper arm, forearm] for the left and right arm. edge: see prize()
import { dots } from './base.js';
const RAD = Math.PI / 180, P = (l, r, c = 0) => ({ c, dir: 0, arms: { L: { a: -l[0] * RAD, b: -l[1] * RAD }, R: { a: r[0] * RAD, b: r[1] * RAD } } });
const both = (a, b, c) => P([a, b], [a, b], c);
export const PARTY = {
  gia: { name: 'Giã bánh dày', kind: 'coop', say: 'Giơ hai tay cao rồi giã xuống, thay phiên nhau', tip: 'Hai người thay phiên giã cối: bạn, tôi, bạn, tôi. Giã cùng lúc là chày đụng nhau. Thấy bà tuyết thò tay vào thì dừng lại!', how: [both(150, 205), both(35, -25)], keys: 'Bấm ↓ để giã' },
  im: { name: 'Im re!', kind: 'vs', aid: 'trâu tha lỗi nhỏ, thêm quà', edge: 0.35, say: 'Trâu ngủ thì quẫy, trâu mở mắt thì đứng im', tip: 'Quẫy thật mạnh để nhặt quà khi trâu ngủ. Trâu mở mắt thì đóng băng ngay, nhúc nhích là mất quà.', how: [P([120, 190], [60, 10]), P([60, 10], [120, 190])], keys: 'Bấm lung tung để quẫy, trâu thức thì buông phím' },
  chim: { name: 'Chim bay', kind: 'vs', aid: 'giơ chậm hay thấp vẫn tính', say: 'Con nào bay được thì giơ hai tay thật nhanh', tip: 'Chim bay, cò bay… trâu có bay không? Đúng con biết bay thì giơ cả hai tay thật nhanh. Giơ nhầm là mất lông vào tay đối thủ.', how: [both(20, 15), both(165, 175)], keys: 'Bấm ↑ để giơ tay, ← → giơ một tay để lừa' },
  mo: { name: 'Leo cột mỡ', kind: 'vs', aid: 'tay bám chắc hơn', edge: 0.35, say: 'Hai tay thay nhau kéo xuống để leo', tip: 'Tay trái, tay phải thay nhau kéo để leo. Tới đoạn bôi mỡ thì chậm lại kẻo tuột, tuyết rơi thì ôm hai tay trước ngực.', how: [P([150, 185], [45, 60]), P([45, 60], [150, 185])], keys: 'Bấm ← → luân phiên để leo, giữ ↓ để ôm cột' },
  canh: { name: 'Vỗ cánh đôi', kind: 'coop', say: 'Vẫy khuỷu tay như gà vỗ cánh để bay', tip: 'Mỗi người là một cánh chim. Vẫy khuỷu tay cùng lúc để bay lên, một người vỗ thì chim nghiêng sang bên kia. Bay qua các vòng đèn!', how: [both(95, -40), both(25, -45)], keys: 'Hai người: ↓ để vỗ cánh. Một người: ← → là hai cánh, ↓ vỗ cả hai' },
  trung: { name: 'Khiêng trứng', kind: 'coop', say: 'Nghiêng ván cho trứng lăn tới chỗ gà con', tip: 'Hai người khiêng một tấm ván có quả trứng khổng lồ. Nâng hay hạ tay để trứng lăn tới đón gà con, đừng để trứng rơi!', how: [both(40, 80, 0), both(20, 100, 0)], keys: '↑ ↓ để nâng hạ. Một người: thêm ← → để nghiêng ván' },
  keo: { name: 'Kéo co', kind: 'vs', aid: 'kéo khỏe hơn', edge: 0.8, say: 'Chụm hai tay rồi kéo mạnh sang bên mình', tip: 'Chụm hai tay trước ngực rồi kéo sang ngang, về phía sân nhà mình, theo tiếng trống. Đúng lúc bên kia giật, giơ cao hai tay buông dây là họ ngã ngửa!', how: [both(30, -50), P([75, 80], [10, -80])], keys: 'Giữ → rồi bấm ← để giật, ↑ để buông. Hai người: bên phải giữ ← rồi bấm →' },
  lan: { name: 'Múa lân', kind: 'coop', say: 'Tay cao thì lân cao, tay thấp thì lân thấp', tip: 'Tay bạn cao tới đâu thì nửa con lân của bạn cao tới đó. Uốn lân cho vừa từng cổng, tới cây bắp cải thì vươn thật cao rồi đớp!', how: [both(150, 170), both(20, 60)], keys: '↑ nâng cao, ↓ hạ thấp, thả ra là ở giữa. Một người: ↑ ↓ là đầu, → ← là đuôi' },
  nhuom: { name: 'Nhuộm ruộng', kind: 'vs', aid: 'cọ to hơn', say: 'Quét tay thật rộng để tô ruộng bậc thang', tip: 'Tay bạn là chiếc cọ khổng lồ. Quét ngang theo thửa ruộng cho kín màu là ruộng trổ bông, đối thủ chưa giành lại được.', how: [P([150, 165], [40, 60]), P([40, 60], [150, 165])], keys: 'Giữ ← → ↑ ↓ để đưa cọ đi' },
  ca: { name: 'Câu cá khủng', kind: 'coop', say: 'Một người ghìm cần, một người quay dây', tip: 'Người cầm cần ngả ngược hướng cá kéo. Người quay dây xoay tay thật nhanh, dây đỏ thì dừng ngay kẻo đứt. Mỗi con cá lại đổi vai!', how: [P([60, 100], [60, 20]), P([60, 20], [60, 100])], keys: 'Ghìm cần: giữ ← hoặc →. Quay dây: bấm ↑ ↓ luân phiên, dây đỏ thì thả tay' },
  gop: { name: 'Góp ngón', kind: 'coop', say: 'Giơ ngón tay của hai người cho đủ số', tip: 'Khách gọi mấy cái thì hai người giơ tay góp cho đủ bấy nhiêu ngón. Đủ rồi thì giữ yên một nhịp cho chủ quán đếm!', how: [P([20, 15], [60, 170]), P([20, 15], [60, 150])], keys: '↑ thêm ngón, ↓ bớt ngón, ← nắm tay, → xòe cả năm ngón' },
  oan: { name: 'Oẳn tù tì', kind: 'vs', aid: 'búa và nắp nồi to hơn', edge: 0.35, say: 'Ra búa, kéo hay bao trước ngực', tip: 'Ra búa, kéo, bao bằng bàn tay thật. Thắng thì đập mạnh xuống, thua thì giơ hai tay che đầu và giữ yên. Ai nhanh hơn?', how: [P([20, 15], [40, 160]), both(160, 200)], keys: '← kéo, ↑ búa, → bao. Sau đó ↓ để đập, ↑ để che đầu' },
  xanh: { name: 'Đèn xanh, đèn đỏ', kind: 'vs', max: 3, tap: true, aid: 'chạy khỏe hơn', say: 'Vung tay vung chân để chạy, đèn đỏ thì đứng im', tip: 'Cú tuyết quay lưng thì vung tay, nhấc chân thật nhanh để chạy. Đèn đỏ, cú ngoái lại nhìn thì đứng im, nhúc nhích là bị thổi bay! Chơi được 1 đến 3 người.', how: [P([40, 165], [30, -20]), P([30, -20], [40, 165])], keys: 'Bấm ↑ hoặc ← → liên tục để chạy, đèn đỏ thì thả tay' },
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
  xanh: () => [import('./xanh.js'), import('./xanh-view.js')],
};
export const load = async (id) => { const [logic, view] = await Promise.all(LOAD[id]()); return { id, ...logic, ...view }; };

// A tournament: five different games, none of the one before (was), never three tiring ones in a row, both kinds present, and a versus game at the end: it counts double, and a co-op one would give both the same.
const TIRING = new Set(['gia', 'im', 'mo', 'canh', 'keo', 'nhuom', 'ca', 'xanh']);
export function lineup(rand = Math.random, n = 5, was = []) {
  for (let tries = 0; ; tries++) {
    const l = IDS.filter((id) => !was.includes(id)).map((id) => [rand(), id]).sort((a, b) => a[0] - b[0]).slice(0, n).map((x) => x[1]), coop = l.filter((id) => PARTY[id].kind === 'coop').length;
    if (tries > 200 || (coop >= 1 && coop <= 2 && PARTY[l.at(-1)].kind === 'vs' && !l.some((id, i) => i > 1 && TIRING.has(id) && TIRING.has(l[i - 1]) && TIRING.has(l[i - 2])))) return l;
  }
}
