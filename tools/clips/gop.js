// The camera stands closer than in the game: on a phone the numbers must be seen.
export default {
  // seven are ordered: five fingers and two
  'gop-1': { secs: 2.6, speed: 0.9, poster: 1.9, async setup() {
    veo.choose(1); (await veo.party.load('gop')).scene.camera = (e, l) => { e.set(0, 2.2, 4.3); l.set(0, 1.9, -0.2); }; const n = [0, 0]; window.fingers = n;
    await partyShow('gop', 60, { until: (G) => { G.pick = (kind) => (G.n === 2 ? { kind, want: 7, way: [5, 2] } : Object.getPrototypeOf(G).pick.call(G, kind)); return G.n === 3 && G.at > 0.25; } });
    const P = veo.party, was = P.sense; P.sense = function (...a) { was.apply(P, a); P.inputs.forEach((q, i) => (q.count = n[i])); };
  }, each(t) { fingers[0] = t > 0.35 ? 5 : 0; fingers[1] = t > 1.2 ? 2 : 0; } },
  // the grandmother counts what lies on the tray: the hands stay until the guest eats
  'gop-2': { secs: 2.6, speed: 0.6, poster: 0.7, async setup() {
    veo.choose(1); (await veo.party.load('gop')).scene.camera = (e, l) => { e.set(0, 2.2, 4.3); l.set(0, 1.9, -0.2); };
    await partyShow('gop', 60, { until: (G) => G.n === 3 && G.right });
  } },
  // eight are ordered, three and one are shown, the candle burns down and the guest leaves: seen from close by, for his face
  'gop-3': { secs: 2.6, poster: 0.8, async setup() {
    veo.choose(1); (await veo.party.load('gop')).scene.camera = (e, l) => { e.set(0.1, 2.15, 2); l.set(0.1, 1.78, -1); };
    await partyShow('gop', 60, { until: (G) => { G.gate = 2; G.pick = (kind) => (G.n === 2 ? { kind, want: 8, way: [5, 3] } : Object.getPrototypeOf(G).pick.call(G, kind)); return G.n === 3; } });
    const P = veo.party, was = P.sense; P.sense = function (...a) { was.apply(P, a); P.inputs.forEach((q, i) => (q.count = [3, 1][i])); }; partyTill((G) => G.wait < 1.1);
  } },
};
