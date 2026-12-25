// Badminton. play() is shared by the four badminton games: it starts one with keys, plays it with a computer hand on them, and stops when until(G) is true (a lost game starts over).
// o: skill, second: how sure the first and the second player are, 0..1 (until may still change it: sure[1], sure[-1]); aim(G, side) -1..1; late: seconds before a player starts to run; zoom: a closer look; soft: the second player never smashes
function start(hero, mode, until, aim, { skill = 1, second = 1, late = 0.3, zoom = 1, soft = false }) {
  veo.go(1 / 60); // one real picture with the pig first, as on the menu: the heroes share one fur shader, whoever is drawn first decides how all of them look
  veo.choose(hero); veo.pick('smash', mode); document.getElementById('keyBtn').click();
  window.sure = { 1: skill, [-1]: second }; window.player = () => {
    const G = veo.G; if (veo.state !== 'rally') return;
    for (const side of G.duo ? [1, -1] : [1]) {
      const V = veo.sides[side === 1 ? 0 : 1], due = G.due(side), hit = (kind) => G.swing({ kind, aim: aim(G, side), power: 0.6, hand: 'R' }, 0, side); V.key.l = V.key.r = 0;
      if (G.phase === 'serve' && G.server === side && G.wait > 0.9) hit('up'); if (due === null) continue;
      if (V.shot !== G.shot) Object.assign(V, { shot: G.shot, go: Math.random() < sure[side], t0: due });
      const d = G.step(side); if (d && V.t0 - due > late) V.key[d > 0 ? 'r' : 'l'] = 1; if (V.go && due <= 0.03) { V.go = false; hit(G.shot.meet.high && !(soft && side === -1) ? 'down' : 'up'); }
    }
  };
  const r = veo.renderer, draw = r.render; r.render = () => {}; const DT = 1 / 30;
  for (let t = 0; t < 1500 && !(veo.state === 'rally' && until(veo.G)); t += DT) { player(); veo.go(DT, DT / 2); if (veo.G.over) veo.begin(); } r.render = draw; if (!(veo.state === 'rally' && until(veo.G))) throw new Error('that moment never came'); veo.cam.zoom = zoom; veo.cam.updateProjectionMatrix();
}
const away = (G, side) => (G.at(-side).x > 0 ? -0.8 : 0.8) * side;
export const play = (hero, mode, until, o = {}) => ({ setup: { toString: () => `async setup() { (${start})(${hero}, '${mode}', ${until}, ${o.aim ?? away}, ${JSON.stringify(o)}); }` }, each() { player(); } });

export default {
  'giai-1': { ...play(1, 'giai', (G) => G.due() !== null && G.shot.t < 0.05 && !G.shot.meet.high && G.shot.kind !== 'lift' && Math.abs(G.step()) > 1.9), secs: 2.4, speed: 0.7, poster: 1.1 },
  'giai-2': { ...play(1, 'giai', (G) => G.due() !== null && !G.shot.meet.high && !G.step() && G.due() < 0.9), secs: 2.2, speed: 0.7, poster: 1.05 },
  'giai-3': { ...play(1, 'giai', (G) => G.level === 2 && G.points[0] === 4 && G.due() !== null && G.shot.meet.high && G.shot.meet.x < -0.7 && !G.step() && G.due() < 0.45 && (G.R = () => 0.01), { aim: (G) => (G.me.x < 0 ? 0.95 : -0.95) }), secs: 2.9, speed: 0.6, poster: 0.9 },
};
