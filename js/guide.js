// The pop-up before a game: a few little films, one short line each. Swipe, press "Tiếp", or skip it. Both pages use it.
import { vi, lang } from './lang.js';
import { figure } from './dance.js';
import { SLIDES, WORDS } from './slides.js';
const RAD = Math.PI / 180, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
const LOOK = 4; // seconds a slide stays when the pop-up turns its own pages
export const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const man = ({ l, r, c = 0, x = 0, y = 0, run = false }) => figure({ c, run, arms: { L: { a: -l[0] * RAD, b: -l[1] * RAD }, R: { a: r[0] * RAD, b: r[1] * RAD } } }).replace('<svg', `<svg style="translate:${x * 14}% ${y * -14}%"`);
const WORD = { '←': vi`trái`, '→': vi`phải`, '↑': vi`lên`, '↓': vi`xuống`, '␣': vi`phím cách` }, TURN = { '←': '→', '→': '←' };

export class Guide {
  constructor() {
    const b = (cls, text, value, label) => { const e = make('button', { className: cls, textContent: text, value }); if (label) e.setAttribute('aria-label', label); return e; };
    this.track = make('div', { className: 'gTrack', tabIndex: 0 }); this.track.setAttribute('role', 'region'); this.track.setAttribute('aria-roledescription', 'carousel'); this.track.setAttribute('aria-label', vi`Hướng dẫn`);
    this.top = make('p', { className: 'gTop' }); this.name = make('h2', { id: 'gName' }); this.back = b('gBack', '←', 'back', vi`Quay lại`); this.dots = make('div', { className: 'gDots' }); this.prev = Object.assign(b('gPrev', '‹', '', vi`Hình trước`), { type: 'button' });
    this.skip = b('gSkip', vi`Bỏ qua`, 'play'); this.next = Object.assign(b('go gNext', vi`Tiếp`, 'play'), { autofocus: true }); this.hint = make('p', { className: 'gHint' }); this.ring = make('div', { className: 'gRing' }); this.live = make('p', { className: 'gLive' }); this.live.setAttribute('role', 'status');
    this.box = make('dialog', { id: 'guide' }, make('form', { method: 'dialog' }, make('header', {}, this.back, make('div', {}, this.top, this.name)), this.track, make('div', { className: 'gNav' }, this.prev, this.dots), this.live, this.hint, this.ring, make('div', { className: 'gAct' }, this.skip, this.next))); this.box.setAttribute('aria-labelledby', 'gName'); document.body.append(this.box);
    this.next.onclick = (e) => { this.auto = false; if (this.at < this.count - 1) { e.preventDefault(); this.go(this.at + 1); } }; // on the last slide the button closes the pop-up by itself: "Chơi"
    this.prev.onclick = () => { this.auto = false; this.go(this.at - 1); };
    this.track.addEventListener('scroll', () => { clearTimeout(this.rest); this.rest = setTimeout(() => this.settle(), 140); }); this.track.addEventListener('scrollend', () => this.settle());
    for (const ev of ['pointerdown', 'wheel']) this.track.addEventListener(ev, () => { this.auto = false; this.to = null; }, { passive: true }); // whoever turns the pages by hand goes on doing so
    this.box.addEventListener('keydown', (e) => { const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!by) return; e.preventDefault(); this.auto = false; this.go(this.at + by); });
    this.box.addEventListener('close', () => { if (this.box.open) return; const play = this.box.returnValue === 'play', done = this.done; this.box.returnValue = ''; this.track.replaceChildren(); this.done = null; done?.(play); }); // Esc and the back gesture leave returnValue empty: that is "back"
  }
  get open() { return this.box.open; }
  // id: which game. top, name: the lines above. cam: played in front of the camera. auto: turns its own pages. keys: for each player { name, color, map } the letters that stand for the arrows. back: may one go back to the games? done(play) hears the end
  show(id, { top = '', name, cam = false, auto = false, keys = [{}], back = true, hint = '', done } = {}) {
    const list = SLIDES[id].slides; if (this.box.open) this.close(); this.top.textContent = top; this.name.textContent = name; this.back.hidden = !back; this.hint.textContent = hint; this.ring.hidden = !hint; this.box.returnValue = ''; this.count = list.length; this.auto = auto; this.time = 0; this.done = done;
    this.track.replaceChildren(...list.map((q, i) => {
      const s = keys.length > 1 ? { ...q, ...q.two } : q, dir = lang === 'en' && WORDS.includes(s.clip) ? 'guide/en/' : 'guide/', words = vi(cam ? s.cam : touch && s.tap ? s.tap : s.key), film = make('video', { muted: true, loop: true, playsInline: true, preload: 'none', poster: `${dir}${s.clip}.webp`, src: `${dir}${s.clip}.mp4`, width: 640, height: 400 }), sign = make('div', { className: 'gSign' }); film.setAttribute('aria-hidden', 'true');
      if (cam && s.hands) sign.append(make('b', { className: 'gHands', textContent: s.hands })); else if (cam && s.figs) sign.append(...(s.mirror && keys.length > 1 ? ['1 1', '-1 1'] : ['']).map((scale) => { const m = make('div', { className: 'gMan', innerHTML: s.figs.map(man).join('') }); m.style.scale = scale; return m; }));
      else if (!cam && s.caps.length && !(touch && s.tap)) sign.append(...(!touch ? keys : s.mirror ? keys.map((p) => ({ ...p, map: null })) : [{}]).map(({ name: who, color, map }, n) => { const p = make('p', { className: 'gKeys' }, ...(who ? [make('span', { textContent: who })] : []), ...[...s.caps].map((key) => { const k = s.mirror && n ? TURN[key] : key, c = make('kbd', { textContent: map?.[k] ?? (k === '␣' ? vi`phím cách` : k) }); c.setAttribute('aria-label', map?.[k] ?? WORD[k] ?? k); return c; })); if (color) p.style.setProperty('--who', color); return p; }));
      const e = make('figure', {}, make('div', { className: 'gFilm' }, film), make('div', { className: 'gSay' }, ...(sign.childNodes.length ? [sign] : []), make('figcaption', { textContent: words }))); e.setAttribute('role', 'group'); e.setAttribute('aria-roledescription', 'slide'); e.setAttribute('aria-label', `${i + 1} / ${list.length}`); return e;
    }));
    this.dots.replaceChildren(...list.map((_, i) => { const d = make('button', { type: 'button', onclick: () => { this.auto = false; this.go(i); } }); d.setAttribute('aria-label', vi`Hình ${i + 1}`); return d; }));
    this.box.showModal(); this.at = -1; this.to = null; this.track.scrollTo({ left: 0, behavior: 'instant' }); this.mark(0);
  }
  close() { this.done = null; if (this.box.open) this.box.close(); } // without telling anybody
  go(i) { if (i < 0 || i >= this.count) return; this.to = i; clearTimeout(this.late); this.late = setTimeout(() => { this.to = null; this.settle(); }, 1500); this.track.scrollTo({ left: i * this.track.clientWidth, behavior: calm ? 'instant' : 'smooth' }); this.mark(i); }
  settle() { clearTimeout(this.rest); if (!this.open || !this.track.clientWidth) return; const i = Math.round(this.track.scrollLeft / this.track.clientWidth); if (this.to !== null && this.to !== i) return; this.to = null; this.mark(i); } // to: the slide it is still gliding to
  mark(i) {
    if (i === this.at || i >= this.count) return; const first = this.at < 0; this.at = i; this.time = 0;
    [...this.track.children].forEach((s, k) => { const v = s.querySelector('video'); s.inert = k !== i; if (Math.abs(k - i) < 2 && !calm) v.preload = 'auto'; if (k !== i || calm) v.pause(); else { v.currentTime = 0; v.play().catch(() => {}); } }); // a phone that saves power refuses to play: the picture stays
    [...this.dots.children].forEach((d, k) => { if (k === i) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
    if (i === 0 && document.activeElement === this.prev) this.next.focus(); this.prev.disabled = i === 0; this.next.textContent = i === this.count - 1 ? vi`Chơi!` : vi`Tiếp`; if (!first) this.live.textContent = `${i + 1} / ${this.count}: ${this.track.children[i].querySelector('figcaption').textContent}`;
  }
  // Called every frame by a page that wants the slides to turn by themselves. True once the last one has been seen.
  step(dt) { if (!this.open || !this.auto || (this.time += dt) < LOOK) return false; if (this.at < this.count - 1) { this.go(this.at + 1); return false; } return true; }
}
