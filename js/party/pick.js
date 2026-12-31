// Pickleball in a village yard: a small court, a plastic ball full of holes that soon slows down and hardly bounces, a solid paddle. Underhand serve, the ball must bounce on the return and on the third shot,
// and nobody volleys from the kitchen. Each rally is a point, seven win. At the net the soft dink beats the hard drive.
import { vi } from '../lang.js';
import { mix, clamp } from './base.js';
import { Match, Bot, keysFor } from './vot.js';
export { Bot };
export const RULE = {
  half: 6.7, wide: 3.05, net: 0.88, box: 6.7, kitchen: 2.13,
  g: 9.8, drag: 0.055, lift: 0.14, e: 0.62, grip: 0.7, r: 0.06, clear: 0.09,
  to: 7, cap: 105,
  serves: 1, toss: 0, serve: 'under', serveDeep: [3.7, 6], serveTime: [1.3, 0.8], serveSpin: 0.1, returnAt: 0.7,
  speed: 4.8, accel: 26, react: 0.12, long: 0.27,
  like: 0.7, over: 1.75, depth: 3, volleyFrom: 2.2, volleyTo: 3.9, volleyLow: 0.55, mustBounce: 2,
  power: [4.8, 19, 1.25], softCap: 0.45, hardRisk: 1.4, lowUnder: 0.15, lowNear: 3.2, spinOf: 0.8, lob: [0.3, 0.55], lobTime: 1.55, block: 0.22, dink: true, // the low end of the power scale is stretched: a soft hand can be told from a softer one. block: the least a hand has to travel (SW) to dink without a swing
  show: (n) => `${n}`,
  sub: () => vi`Pickleball ở sân làng`,
  // back for the serve and the return, then up to the kitchen line
  home: (G, i) => { const p = G.p[i]; return G.rally >= 2 ? [p.x * 0.45, 2.13 + 0.55] : [p.x * 0.6, 6.7 + 0.35]; },
  depthOf: (power, spin, pos, smash) => (smash ? mix(3.2, 5.6, power) : power < 0.3 ? mix(0.85, 1.9, power / 0.3) : mix(2.8, 6.2, (power - 0.3) / 0.7)),
  timeOf: (power, spin, pos, depth, smash) => (smash ? (pos + depth) / 15 : power < 0.3 ? clamp((pos + depth) * 0.19 + 0.3, 0.75, 1.35) : (pos + depth) / mix(8.5, 17, (power - 0.3) / 0.7) + 0.16),
  botShot(bot, G, i, { P, low, pos, sharp }) {
    const R = bot.rand, soft = () => 0.04 + R() * 0.14; let power;
    if (P.overhead || P.y > 1.15) power = mix(0.6, 0.95, sharp); // a ball that sits up is put away
    else if (low || pos < 3.3) power = R() < mix(0.6, 0.98, sharp) ? soft() : 0.7;
    else power = R() < mix(0.25, 0.7, sharp) ? soft() : 0.55 + R() * 0.2;
    return { power, dy: 0.4 };
  },
};
export class Game extends Match { constructor(o) { super(o, RULE); } }
export const keys = keysFor(0.5, 0.08, 0.9);
