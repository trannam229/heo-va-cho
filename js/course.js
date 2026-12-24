// Lays out one run. Pure data: [{k, d, u, h?}] sorted by distance.
export function buildCourse(length, R) {
  const items = [], bell = (d, u, h = 0) => items.push({ k: 'bell', d, u, h });
  const trail = (d, n, f, h = () => 0, gap = 3.2) => { for (let i = 0; i < n; i++) bell(d + i * gap, f(i / (n - 1)), h(i / (n - 1))); };
  const make = {
    lean(d, dir = R() < 0.5 ? -1 : 1) { trail(d, 9, (x) => dir * 4.8 * Math.sin(Math.PI * Math.min(1, x * 1.3))); return 34; },
    slalom(d) {
      let s = R() < 0.5 ? -1 : 1;
      for (let i = 0; i < 3; i++, s = -s) { items.push({ k: 'rock', d: d + 10 + i * 24, u: s * (1.6 + R() * 2.6) }); trail(d + 4 + i * 24, 4, () => -s * 3.4); }
      return 74;
    },
    log(d) { items.push({ k: 'log', d: d + 14 }); const u = (R() - 0.5) * 6; trail(d + 7, 5, () => u, (x) => 1.7 * Math.sin(Math.PI * x)); return 26; },
    arch(d) { items.push({ k: 'arch', d: d + 14 }); const u = (R() - 0.5) * 6; trail(d + 8, 5, () => u); return 26; },
    combo(d) { items.push({ k: 'log', d: d + 12 }, { k: 'arch', d: d + 50 }); trail(d + 24, 6, (x) => 4 * Math.sin(x * 6.28)); return 60; },
    ramp(d) { items.push({ k: 'ramp', d: d + 6 }); const u = (R() - 0.5) * 6; trail(d + 20, 7, () => u, (x) => 2.6 + 4.2 * Math.sin(Math.PI * Math.min(1, x * 1.1)), 4); return 92; },
    buffalo(d) { const dir = R() < 0.5 ? -1 : 1; items.push({ k: 'buffalo', d: d + 26, u: -dir * 6.5, dir }); trail(d + 6, 6, () => -dir * 4.6); return 40; },
    snowballs(d) { items.push({ k: 'slide', d }); return 250; },
  };
  const put = (k, d, ...a) => d + make[k](d, ...a);
  // gentle opening: one move at a time
  let d = 70;
  for (const [k, ...a] of [['lean', 1], ['lean', -1], ['log'], ['arch'], ['ramp']]) d = put(k, d, ...a) + 30;
  let since = 0, last = '', slide = false;
  while (d < length - 235) {
    const p = d / length; let k;
    if (!slide && p > 0.4 && p < 0.5) { k = 'snowballs'; slide = true; }
    else if (since > 230) k = 'ramp';
    else { const bag = ['slalom', 'log', 'arch', 'lean', ...(p > 0.3 ? ['combo', 'slalom'] : []), ...(p > 0.5 && p < 0.8 ? ['buffalo', 'buffalo'] : [])].filter((x) => x !== last); k = bag[Math.floor(R() * bag.length)]; }
    const end = put(k, d); since = k === 'ramp' ? 0 : since + end - d; last = k;
    d = end + 34 - 14 * p;
  }
  put('ramp', length - 135);
  return items.sort((a, b) => a.d - b.d);
}
