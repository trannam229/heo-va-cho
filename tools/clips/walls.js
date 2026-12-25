import { film } from './classic.js'; import { apart } from '../../js/dance.js';
// a wall whose holes stand as close together as the game allows, plus `room` metres; `at` is where the hole number `mine` is
const wall = (d, ids, mine, at, room = 0.15) => { const u = [0]; ids.forEach((p, i) => i && u.push(u[i - 1] + apart(ids[i - 1], p) + room)); return { k: 'wall', d, u: 0, holes: ids.map((pose, i) => ({ pose, u: u[i] - u[mine] + at })) }; };
const S = JSON.stringify;

export default {
  'walls-1': { secs: 2, speed: 0.5, poster: 1.35, setup: film(`() => { rig('walls', 2, 985, ${S([wall(25, ['upL', 'squat', 'fanL', 'up', 'upR', 'wide', 'fanR', 'slopeR'], 5, 2.6, 0.02)])}); veo.cam.zoom = 1.45; me.x = -4; roll(); }`), each(t) { me.x = at(-1) ? 2.6 : -4; } },
  'walls-2': { secs: 2.3, speed: 0.68, poster: 1.4, setup: film(`() => { rig('walls', 2, 1880, ${S([wall(26, ['slopeL', 'up', 'wide', 'upR', 'fanR'], 2, 0)])}); roll(); }`), each(t) { me.l = me.r = at(6) && !at(33) ? [90, 90] : [6, 0]; } },
  'walls-3': { secs: 2.3, speed: 0.68, poster: 1.2, setup: film(`() => { rig('walls', 2, 1880, ${S([wall(20, ['slopeL', 'fanL', 'up', 'squat', 'upR'], 2, 0)])}); roll(); }`), each(t) { me.l = me.r = at(3) && !at(21) ? [90, 90] : [6, 0]; } },
};
