// The three songs share these clips. In the game the cards with the moves are HTML over the picture, so stage() paints them into it: straight from the page's own #lane, only bigger.
// stage(hero, song, beat): starts the song with arrow keys pressed in time and stops at that beat. chain: for "Nhớ điệu", the poses to remember, instead of drawing them by lot. zoom, x, y: the part of the picture to show; lane: how much bigger the cards are, 0 = none; line: where the hit line stands; hearts: show the lives; miss: hits (counted from 0) that nobody presses
export const stage = async (hero, song, beat, { zoom = 1.4, x = 0.5, y = 0.5, lane = 1.7, line = 0.24, hearts = false, miss = [], chain } = {}) => {
  veo.choose(hero); veo.pick('dance', song); document.getElementById('keyBtn').click(); await document.fonts.ready;
  window.keys = () => { const D = veo.D; if (veo.state === 'dance') D.notes.filter((n) => !n.show && !n.done).flatMap((n) => n.hits).forEach((h) => { h.no ??= miss.includes((window.asked = (window.asked ?? -1) + 1)); if (!h.no && !h.best && Math.abs(h.at * D.spb - D.t) < 0.03) veo.press(h.pose.key); }); };
  if (chain) { const { recallRound } = await import('/js/dance.js'), D = () => veo.D; while (veo.state !== 'dance') veo.go(1 / 40, 1 / 40); D().cards.forEach((e) => e.remove()); D().cards.clear(); D().chain = chain; D().round = recallRound(8, chain); D().notes = [...D().round.show, ...D().round.ask]; }
  while (!(veo.state === 'dance' && veo.D.beat >= beat)) { keys(); veo.go(1 / 40, 1 / 40); }
  const real = veo.renderer.domElement, c = Object.assign(document.createElement('canvas'), { width: 1280, height: 800 }), g = c.getContext('2d'), $ = (q) => document.querySelector(q), css = getComputedStyle; g.imageSmoothingQuality = 'high';
  const paint = () => {
    document.getAnimations().forEach((a) => { try { a.finish(); } catch { /* endless */ } }); const W = real.width / zoom, H = real.height / zoom; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(real, (real.width - W) * x, (real.height - H) * y, W, H, 0, 0, 1280, 800); g.lineCap = g.lineJoin = 'round';
    if (hearts) { const n = veo.D.lives; g.font = '900 92px system-ui'; g.textAlign = 'left'; for (let i = 0; i < 3; i++) { g.fillStyle = i < n ? '#ffc52e' : '#1c1f4acc'; g.strokeStyle = i < n ? '#1c1f4a' : '#ffffffaa'; g.lineWidth = i < n ? 14 : 7; g.strokeText('♥', 40 + i * 92, 112); g.fillText('♥', 40 + i * 92, 112); } }
    if (!lane) return; const L = $('#lane').getBoundingClientRect(), hit = L.width * 0.24, at = (e) => { const r = e.getBoundingClientRect(); return [1280 * line + (r.left - L.left - hit) * lane, 800 - 14 - (L.bottom - r.top) * lane, r.width * lane, r.height * lane]; };
    const top = 800 - 14 - L.height * lane; g.fillStyle = '#1c1f4ab3'; g.fillRect(0, top, 1280, 800 - top);
    for (const e of document.querySelectorAll('#track .card')) {
      const [X, Y, w, h] = at(e), b = e.querySelector('b'); if (X > 1280 || X + w < 0) continue; g.fillStyle = css(e).backgroundColor; g.beginPath(); g.roundRect(X, Y, w, h, 14 * lane); g.fill();
      if (b.textContent) { const [bx, by, , bh] = at(b); g.font = `800 ${parseFloat(css(b).fontSize) * lane}px "Be Vietnam Pro", sans-serif`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(b.textContent, bx, by + bh / 2); g.textBaseline = 'alphabetic'; }
      for (const s of e.querySelectorAll('svg')) { const [sx, sy, sw] = at(s); g.save(); g.translate(sx, sy); g.scale(sw / 100, sw / 100);
        for (const p of s.querySelectorAll('circle, path')) { const o = css(p); g.strokeStyle = o.stroke; g.lineWidth = parseFloat(o.strokeWidth); const d = p.tagName === 'circle' ? new Path2D() : new Path2D(p.getAttribute('d')); if (p.tagName === 'circle') d.arc(+p.getAttribute('cx'), +p.getAttribute('cy'), +p.getAttribute('r'), 0, 7); g.stroke(d); }
        if (s.querySelector('.q')) { g.fillStyle = '#fff'; g.font = '700 70px system-ui'; g.textAlign = 'center'; g.fillText('?', 50, 75); } g.restore(); } // the arrows under the figures are left out: only keyboard play has them
    }
    g.fillStyle = css($('#lane'), '::after').backgroundColor; g.beginPath(); g.roundRect(1280 * line - 3 * lane, top - 12, 6 * lane, 800 - top + 12, 6); g.fill();
  };
  veo.renderer = { get domElement() { paint(); return c; } };
};
export const clip = (setup, rest) => ({ each() { keys(); }, ...rest, setup: { toString: () => setup.toString().replace('{', `{ const stage = ${stage};`) } }); // the tool sends setup to the page as text, so it has to bring stage() along

export default {
  'nhay-1': clip(async function () { await stage(1, 'trong', 15.85, { zoom: 1.3, y: 0.4 }); }, { secs: 2.8, poster: 1.5 }),
  'nhay-2': clip(async function () { await stage(1, 'cho', 79.2, { zoom: 1.3, y: 0.4 }); }, { secs: 2.8, speed: 1.15, poster: 1 }),
  'nhay-3': clip(async function () { await stage(1, 'den', 42.4, { zoom: 1.3, y: 0.4 }); }, { secs: 2.9, poster: 1.35 }),
  // the pictures of the three songs on the "choose a game" screen
  cho: clip(async function () { await stage(1, 'cho', 20.95, { zoom: 1.8, y: 0.36, lane: 0 }); }, { secs: 0.3, poster: 0.15, still: true }),
  trong: clip(async function () { await stage(2, 'trong', 41.95, { zoom: 1.8, y: 0.36, lane: 0 }); }, { secs: 0.3, poster: 0.15, still: true }),
  den: clip(async function () { await stage(3, 'den', 55.95, { zoom: 1.8, y: 0.4, lane: 0 }); }, { secs: 0.3, poster: 0.15, still: true }),
};
