import { play } from './giai.js';
export default {
  'doi-1': { ...play(0, 'doi', (G) => G.run >= 3 && G.due(1) !== null && G.shot.meet.high && !G.step(1) && G.due(1) < 0.5, { soft: true }), secs: 2.8, speed: 0.8, poster: 0.65 },
  'doi-2': { ...play(0, 'doi', (G) => G.points[0] === 6 && G.run >= 6 && G.due(1) !== null && G.shot.meet.high && !G.step(1) && G.due(1) < 0.25 && ((sure[-1] = 0), true), { skill: 0.95, second: 0.9, soft: true }), secs: 3, speed: 1.1, poster: 2.6 },
};
