import { play } from './giai.js';
const lit = (G) => [-0.85, 0, 0.85][G.lit], near = 1.3;
export default {
  'bia-1': { ...play(3, 'bia', (G) => G.lit === 2 && G.due() !== null && G.shot.meet.high && G.shot.meet.x < 0.3 && !G.step() && G.due() < 0.4, { aim: lit, zoom: near }), secs: 2.6, speed: 0.6, poster: 0.65 },
  'bia-2': { ...play(3, 'bia', (G) => G.lit === 0 && G.combo >= 1 && G.due() !== null && G.shot.meet.high && G.shot.meet.x > 0 && !G.step() && G.due() < 0.4, { aim: lit, zoom: near }), secs: 2.4, speed: 0.9, poster: 1.45 },
};
