// Tennis on a clay court among the terraces: big swings, topspin that dips and kicks, serves and smashes over the head. One game, 15 30 40; at 40 all the next point wins.
import { vi } from '../lang.js';
import { mix } from './base.js';
import { Match, Bot, keysFor } from './vot.js';
export { Bot };
export const RULE = {
  // the court (half its length, half its width), the net, the service box from the net
  half: 10.5, wide: 4.1, net: 0.92, box: 5.8, kitchen: 0,
  // the ball: a felt ball that keeps its speed, kicks up high
  g: 9.8, drag: 0.012, lift: 0.3, e: 0.74, grip: 0.74, r: 0.06, clear: 0.15,
  to: 4, cap: 105, // points that win the game, and the longest it may last
  serves: 2, toss: 0.8, serve: 'serve', serveDeep: [3.6, 5.3], serveTime: [1.05, 0.66], serveSpin: 0.15, returnAt: 0.9,
  // the runner: m/s, m/s², seconds before the feet answer; long: from the hand to the middle of the strings
  speed: 6.4, accel: 32, react: 0.14, long: 0.56,
  like: 1.0, over: 2.15, depth: 10.6, volleyFrom: 0.6, volleyTo: 4.6, volleyLow: 0.5, mustBounce: 0,
  power: [4.5, 21, 1], softCap: 0.62, hardRisk: 1.6, lowUnder: -0.1, lowNear: 5.5, spinOf: 1.25, lob: [0, 0.45], lobTime: 1.85, block: 0.4, // hand speeds (SW/s) of the softest and the hardest swing; the most a low ball near the net can be hit; block: the least a hand has to travel (SW) to get a ball back without a swing
  show: (n) => ['0', '15', '30', '40', 'Game'][n],
  sub: () => vi`Tennis trên sân đất nện`,
  home: (G, i) => { const p = G.p[i], deep = Math.abs(p.z); return deep < 5 ? [p.x * 0.4, 3.4] : [p.x * 0.35, 10.5 + 0.6]; },
  depthOf: (power, spin, pos, smash) => 10.5 * (smash ? mix(0.45, 0.82, power) : mix(0.52, 0.9, power)) - (spin < -0.25 ? 0.7 : 0),
  timeOf: (power, spin, pos, depth, smash) => (pos + depth) / (smash ? mix(17, 30, power) : mix(11.5, 23, power)) + (smash ? 0 : (1 - power) * 0.25) + (spin < -0.25 ? 0.18 : 0),
  botShot(bot, G, i, { P, low, sharp }) {
    const R = bot.rand, slice = R() < 0.18;
    return { power: P.overhead ? mix(0.55, 0.95, sharp) : Math.min(low ? 0.5 : 1, mix(0.3, 0.68, sharp) + R() * 0.22), dy: slice ? -0.7 : 0.35 + R() * 0.4 };
  },
};
export class Game extends Match { constructor(o) { super(o, RULE); } }
export const keys = keysFor(0, 0.4, 0.62);
