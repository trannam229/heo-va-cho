// The camera stands closer than in the game: on a phone the runners must be seen. On every red light everybody is put back in front of the last gate, where the owl is big.
export default {
  // the owl looks away: run
  'xanh-1': { secs: 2.6, poster: 0.15, async setup() {
    veo.choose(3); const v = (await veo.party.load('xanh')).scene, was = v.camera; v.camera = function (e, l, G, w) { was.call(this, e, l, G, w); e.y -= 2.5; e.z -= 5.4; l.y -= 2.4; };
    await partyShow('xanh', 60, { three: true, until: (G) => { G.fake = Infinity; if (G.n && G.phase === 'watch' && G.pt < 0.06) { G.npc.forEach((q) => (q.d = 79 + ((q.id * 7) % 11))); G.p.forEach((p, i) => (p.d = [85, 84.2, 84.6][i])); } return G.n === 4 && G.phase === 'green' && G.pt > 0.9; } });
  } },
  // the owl looks: everybody stands still but one, who is blown away
  'xanh-2': { secs: 2.8, speed: 1.05, poster: 1.1, async setup() {
    veo.choose(3); const v = (await veo.party.load('xanh')).scene, was = v.camera; v.camera = function (e, l, G, w) { was.call(this, e, l, G, w); e.y -= 2; e.z -= 4.8; l.y -= 1.7; };
    await partyShow('xanh', 60, { three: true, until: (G) => { G.fake = Infinity; if (G.n && G.phase === 'watch' && G.pt < 0.06) { G.npc.forEach((q) => (q.d = 76 + ((q.id * 7) % 11))); G.p.forEach((p, i) => (p.d = [82, 81.2, 81.6][i])); } return G.n === 3 && G.phase === 'yellow' && G.pt > G.len - 0.3; } });
    const P = veo.party, sense = P.sense; P.G.p[2].caught = 1; P.sense = function (...a) { sense.apply(P, a); const G = P.G; if (!G) return; G.npc.forEach((q) => (q.slip = Infinity)); if (G.phase === 'watch') P.inputs.forEach((q) => (q.drift = 0)); if (G.frozen && G.p[2].caught < 2) Object.assign(P.inputs[2], { run: 2.6, drift: G.phase === 'watch' && G.pt > 0.3 ? 1 : 0 }); };
  } },
  // through the last gate, one before the others
  'xanh-3': { secs: 2.6, poster: 1.6, async setup() {
    veo.choose(3); const v = (await veo.party.load('xanh')).scene, was = v.camera; v.camera = function (e, l, G, w) { const k = this.win; this.win = 1; was.call(this, e, l, G, w); this.win = k; }; // as it looks when somebody has won
    await partyShow('xanh', 60, { three: true, until: (G) => { G.fake = Infinity; if (G.n && G.phase === 'watch' && G.pt < 0.06) { const d = G.n === 3 ? 95 : 77; G.npc.forEach((q) => (q.d = d - 13 + ((q.id * 7) % 11))); G.p.forEach((p, i) => (p.d = d - [0, 2, 3.5][i])); } return G.n === 4 && G.p[0].d > 104; } });
  } },
};
