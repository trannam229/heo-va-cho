// Somebody new: a pop-up asks for the name that the leaderboard shows, with a funny one already filled in. Both pages use it.
import { vi } from './lang.js';
import { NAME } from './board.js';
import { make } from './guide.js';
export const NAMES = [vi`Heo Hết Pin`, vi`Cún Bay Màu`, vi`Mèo Méo Meo`, vi`Trùm Té Ngã`, vi`Thánh Né Đòn`, vi`Gà Bay Xa`, vi`Trà Sữa Di Động`, vi`Khoai Tây Chiên`, vi`Cá Khô Biết Bơi`, vi`Ốc Sên Tốc Độ`, vi`Bò Lười Vô Địch`, vi`Ninja Bún Đậu`, vi`Siêu Nhân Ngủ`, vi`Bắp Cải Nổi Giận`, vi`Trâu Tập Yoga`, vi`Cua Đi Thẳng`, vi`Ếch Sợ Nước`, vi`Nồi Cơm Điện`, vi`Đại Ca Dép Lê`, vi`Chạy Bằng Cơm`, vi`Gấu Mê Ngủ`, vi`Vịt Quay Xe`, vi`Mực Một Nắng`, vi`Rùa Cao Tốc`]; // at most NAME letters each, in English too
export const funny = (not) => { const l = NAMES.filter((n) => n !== not); return l[Math.floor(Math.random() * l.length)]; };
// done(name) hears the end. Who has a name already is not asked; Esc or the back gesture takes the funny one
export function hello(store, done) {
  const had = store.get('veo-nick'); if (had) return done(had.slice(0, NAME));
  let idea = funny(); const pic = (src) => make('img', { src: `guide/${src}.webp`, width: 96, height: 96, alt: '' }), live = make('p', { className: 'gLive' }); live.setAttribute('role', 'status');
  const input = make('input', { id: 'helloName', type: 'text', maxLength: NAME, autocomplete: 'nickname', enterKeyHint: 'go', spellcheck: false, value: idea }), dice = make('button', { type: 'button', textContent: vi`Tên khác` }); input.setAttribute('aria-describedby', 'helloHint');
  dice.onclick = () => { live.textContent = input.value = idea = funny(idea); };
  const box = make('dialog', { id: 'hello' }, make('form', { method: 'dialog' }, make('div', { className: 'hPals' }, pic('cho-coc'), pic('heo'), pic('gau')), make('h2', { id: 'helloTitle', textContent: vi`Bạn tên gì?` }), make('label', { htmlFor: 'helloName', textContent: vi`Tên trên bảng xếp hạng` }), make('div', { className: 'hName' }, input, dice), live,
    make('p', { id: 'helloHint', className: 'small', textContent: vi`Mọi người đều thấy tên này. Hãy dùng biệt danh, đừng ghi họ tên thật.` }), make('button', { className: 'go', value: 'ok', textContent: vi`Vào chơi`, autofocus: true })));
  box.setAttribute('aria-labelledby', 'helloTitle'); box.onclose = () => { const name = (box.returnValue === 'ok' && input.value.trim()) || idea; store.set('veo-nick', name); box.remove(); done(name); };
  document.body.append(box); box.showModal();
}
