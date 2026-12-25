import { film } from './classic.js';
const gates = (...l) => JSON.stringify(l.map(([d, u], i) => ({ k: i % 2 ? 'flagA' : 'flagB', gate: true, d, u })));

export default {
  'flags-1': { secs: 2.1, speed: 0.75, poster: 1, setup: film(`() => { rig('flags', 3, 1600, ${gates([18, 2.4], [52, -2.4], [88, 2.4])}); roll(); }`), each(t) { me.x = at(19) ? -2.4 : 2.4; } },
  'flags-2': { secs: 2.2, speed: 0.7, poster: 1, setup: film(`() => { rig('flags', 3, 1800, ${gates([20, 1.6], [56, -2])}); veo.cam.zoom = 1.1; me.x = -3; roll(); }`), each(t) { me.x = at(12) && !at(24) ? -1.8 : -3; } },
  'flags-3': { secs: 2.4, speed: 0.9, poster: 1.2, setup: film(`() => { rig('flags', 3, 2862, []); roll(); }`), each(t) { me.c = 1; } },
};
