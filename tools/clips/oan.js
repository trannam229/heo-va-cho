// The camera stands closer than in the game: on a phone the hands must be seen.
export default {
  // two fists, then scissors and paper
  'oan-1': { secs: 2.4, speed: 0.7, poster: 1.2, async setup() {
    veo.choose(2); (await veo.party.load('oan')).scene.camera = (e, l) => { e.set(0, 2.3, 4.6); l.set(0, 1.95, 0); };
    await partyShow('oan', 60, { until: (G) => G.n === 1 && G.phase === 'chant' }); const P = veo.party, was = P.sense; P.sense = function (...a) { was.apply(P, a); P.inputs.forEach((q, i) => { if (q.sign) q.sign = ['keo', 'bao'][i]; }); };
    partyTill((G) => G.t > G.ra - 0.1);
  } },
  // rock beats scissors: the hammer comes down, and the loser has not covered the head
  'oan-2': { secs: 2.4, speed: 0.7, poster: 1.1, async setup() {
    veo.choose(2); (await veo.party.load('oan')).scene.camera = (e, l) => { e.set(0, 2.3, 4.6); l.set(0, 1.85, 0); };
    await partyShow('oan', 60, { until: (G) => G.n === 1 && G.phase === 'chant' }); const P = veo.party, was = P.sense, at = (y) => ({ hy: y, hand: { L: { x: -0.3, y }, R: { x: 0.3, y } }, up: false, ev: [] }); let slam = false;
    P.sense = function (...a) { was.apply(P, a); const G = P.G, t = G.t - G.shown; P.inputs.forEach((q, i) => { if (q.sign) q.sign = ['bua', 'keo'][i]; }); if (G.phase !== 'duel' && G.phase !== 'end') return; Object.assign(P.inputs[1], at(-0.42)); Object.assign(P.inputs[0], at(t < 0.25 ? -0.42 : t < 0.6 ? 0.85 : -0.85)); if (t > 0.6 && !slam) { slam = true; P.inputs[0].ev = [{ k: 'chop', age: 0, from: 0, power: 0.6 }]; } };
    partyTill((G) => G.phase === 'duel');
  } },
  // scissors beat paper: the loser pulls the lid over the head, and the hammer bounces off
  'oan-3': { secs: 2.4, speed: 0.7, poster: 1.2, async setup() {
    veo.choose(2); (await veo.party.load('oan')).scene.camera = (e, l) => { e.set(0, 2.3, 4.6); l.set(0, 1.85, 0); };
    await partyShow('oan', 60, { until: (G) => G.n === 1 && G.phase === 'chant' }); const P = veo.party, was = P.sense, at = (y) => ({ hy: y, hand: { L: { x: -0.3, y }, R: { x: 0.3, y } }, up: false, ev: [] }); let slam = false, lid = false;
    P.sense = function (...a) { was.apply(P, a); const G = P.G, t = G.t - G.shown; P.inputs.forEach((q, i) => { if (q.sign) q.sign = ['bao', 'keo'][i]; }); if (G.phase !== 'duel' && G.phase !== 'end') return; Object.assign(P.inputs[0], at(t < 0.35 ? -0.42 : 0.85)); Object.assign(P.inputs[1], at(t < 0.3 ? -0.42 : t < 0.75 ? 0.85 : -0.85)); if (t > 0.45) P.inputs[0].up = true; if (t > 0.45 && !lid) { lid = true; P.inputs[0].ev = [{ k: 'raise', age: 0, from: 0 }]; } if (t > 0.75 && !slam) { slam = true; P.inputs[1].ev = [{ k: 'chop', age: 0, from: 0, power: 0.6 }]; } };
    partyTill((G) => G.phase === 'duel');
  } },
};
