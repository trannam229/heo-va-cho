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
