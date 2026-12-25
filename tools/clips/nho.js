import { clip } from './nhay.js';
export default {
  'nho-1': clip(async function () { await stage(0, 'nho', 7.8, { zoom: 1.3, y: 0.4, chain: ['slopeL', 'fanR', 'squat'] }); }, { secs: 2.8, speed: 1.2, poster: 0.75 }),
  'nho-2': clip(async function () { await stage(0, 'nho', 15.5, { zoom: 1.3, y: 0.4, chain: ['slopeL', 'fanR', 'squat'] }); }, { secs: 2.8, speed: 1.2, poster: 1.35 }),
  'nho-3': clip(async function () { await stage(0, 'nho', 15.2, { zoom: 1.3, y: 0.4, line: 0.55, hearts: true, miss: [1], chain: ['slopeL', 'fanR'] }); }, { secs: 2.8, speed: 1.6, poster: 2 }),
};
