import { play } from './giai.js';
export default {
  'ben-1': { ...play(2, 'ben', (G) => G.hits >= 14 && G.due() !== null && !G.step() && G.due() < 0.4), secs: 2.9, poster: 0.5 },
  'ben-2': { ...play(2, 'ben', (G) => G.hits >= 14 && G.due() !== null && Math.abs(G.step()) > 1.3 && Math.abs(G.step()) < 1.7 && G.due() < 0.75 && Object.assign(veo.sides[0], { go: false, t0: 0.55 }), { late: 0.8 }), secs: 2.3, speed: 0.6, poster: 1.4 },
};
