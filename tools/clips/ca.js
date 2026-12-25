// The camera stands closer than in the game: on a phone the rod and the reel must be seen.
export default {
  // the fish changes sides, and whoever holds the rod leans the other way
  'ca-1': { secs: 2.6, speed: 0.9, poster: 2, async setup() {
    veo.choose(0); (await veo.party.load('ca')).scene.camera = (e, l) => { e.set(0, 2, 3.75); l.set(0, 0.9, 0); };
    await partyShow('ca', 60, { until: (G) => G.phase === 'fight' && G.n === 1 && !G.wild && G.fresh > 0.7 && G.next < 1 });
  } },
  // the line glows red, the reel goes on turning, and it snaps
  'ca-2': { secs: 2.9, speed: 1.45, poster: 1.2, async setup() {
    veo.choose(0); (await veo.party.load('ca')).scene.camera = (e, l) => { e.set(0, 2, 3.75); l.set(0, 0.9, 0); };
    await partyShow('ca', 60, { until: (G) => G.n === 2 && G.phase === 'fight' && G.marks.length && G.len - G.marks[0] < 0.08 }); const P = veo.party, was = P.sense; P.G.me[P.G.reel].reds = 2;
    P.sense = function (...a) { was.apply(P, a); if (P.G) P.inputs[P.G.reel].energy = 2.5; };
  } },
  // the catch flies out, and the two change places
  'ca-3': { secs: 2.6, poster: 0.9, async setup() {
    veo.choose(0); (await veo.party.load('ca')).scene.camera = (e, l) => { e.set(0, 2.05, 4.1); l.set(0, 1.1, 0); };
    await partyShow('ca', 60, { until: (G) => G.phase === 'lift' && G.at > 0.2 });
  } },
};
