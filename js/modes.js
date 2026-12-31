// Every way to play, by family. Pure data: the game and the admin page both read it. `from` is where a ski run starts. Archery ('cung') has a page of its own.
import { vi } from './lang.js';
import { SONGS } from './dance.js';
import { PARTY, IDS } from './party/list.js';
export const MODES = {
  ski: { classic: { name: vi`Đổ đèo`, from: 0 }, flags: { name: vi`Đua cờ`, from: 900 }, walls: { name: vi`Tường dáng`, from: 900 } },
  dance: { ...Object.fromEntries(Object.entries(SONGS).map(([k, v]) => [k, { name: v.name }])), nho: { name: vi`Nhớ điệu` } },
  smash: { giai: { name: vi`Giải làng` }, doi: { name: vi`2 người` }, ben: { name: vi`Bền cầu` }, bia: { name: vi`Đập trống` } },
  party: { hoi: { name: vi`Đại hội` }, ...Object.fromEntries(IDS.map((k) => [k, { name: PARTY[k].name }])) },
};
// The address of every game: https://…/keo-co opens the tug-of-war, /keo-co?nguoi=2 with two players at once. vercel.json lists the same words; test/links.test.mjs checks that.
export const SLUG = {
  classic: 'do-deo', flags: 'dua-co', walls: 'tuong-dang', cho: 'cho-phien', trong: 'trong-hoi', den: 'dem-den-long', nho: 'nho-dieu', giai: 'cau-long', doi: 'cau-long-2-nguoi', ben: 'ben-cau', bia: 'dap-trong', cung: 'ban-cung', hoi: 'dai-hoi',
  gia: 'gia-banh-day', im: 'im-re', chim: 'chim-bay', mo: 'leo-cot-mo', canh: 'vo-canh-doi', trung: 'khieng-trung', keo: 'keo-co', lan: 'mua-lan', nhuom: 'nhuom-ruong', ca: 'cau-ca-khung', gop: 'gop-ngon', oan: 'oan-tu-ti', xanh: 'den-xanh-den-do', cheo: 'cheo-thuyen', boi: 'boi-loi',
  tennis: 'tennis', pick: 'pickleball', chay: 'bong-chay', khang: 'danh-khang', kiem: 'dau-kiem', gon: 'bat-luan-luu', con: 'nem-con',
};
