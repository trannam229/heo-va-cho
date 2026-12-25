// Every way to play, by family. Pure data: the game and the admin page both read it. `from` is where a ski run starts. Archery ('cung') has a page of its own.
import { SONGS } from './dance.js';
import { PARTY, IDS } from './party/list.js';
export const MODES = {
  ski: { classic: { name: 'Đổ đèo', from: 0 }, flags: { name: 'Đua cờ', from: 900 }, walls: { name: 'Tường dáng', from: 900 } },
  dance: { ...Object.fromEntries(Object.entries(SONGS).map(([k, v]) => [k, { name: v.name }])), nho: { name: 'Nhớ điệu' } },
  smash: { giai: { name: 'Giải làng' }, doi: { name: '2 người' }, ben: { name: 'Bền cầu' }, bia: { name: 'Đập trống' } },
  party: { hoi: { name: 'Đại hội' }, ...Object.fromEntries(IDS.map((k) => [k, { name: PARTY[k].name }])) },
};
