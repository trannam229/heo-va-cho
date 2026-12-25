// The camera stands closer than in the game: on a phone the hands must be seen.
export default {
  'mo-1': { secs: 2.6, speed: 0.75, poster: 1.3, async setup() {
    veo.choose(1); (await veo.party.load('mo')).scene.camera = function (e, l) { const y = (this.y[0] + this.y[1]) / 2 - this.up + 1.5; e.set(-0.45, y - 0.15, 3.1); l.set(0, y, 0); };
    await partyShow('mo', 90, { until: (G) => G.t > 3.2 });
  } },
  // the dog hugs the pole in time, the other one goes on climbing and slides down under the snow
  'mo-2': { secs: 2.8, speed: 0.75, poster: 1.6, async setup() {
    veo.choose(1); (await veo.party.load('mo')).scene.camera = function (e, l) { const y = this.y[0] - this.up + 1.75; e.set(0.2, y + 0.1, 3.9); l.set(0, y, 0); };
    await partyShow('mo', 90, { until: (G) => G.snow.n > 1 && G.snow.state === 'warn' && G.snow.t < 0.6 && !G.at(0) && !G.at(1) });
    const P = veo.party, was = P.sense, deaf = new P.mods.mo.Bot({ skill: 0.95, rand: Math.random }); P.sense = function (b, now, dt) { was.call(P, b, now, dt); if (P.G) P.inputs[1] = { ...P.inputs[1], hug: false, ...deaf.input(Object.create(P.G, { snow: { value: { state: 'away' } } }), 1, dt) }; };
  } },
  'mo-3': { secs: 2.6, poster: 1.6, async setup() {
    veo.choose(1); (await veo.party.load('mo')).scene.camera = function (e, l) { const y = 50 * 0.24 - this.up + 2.2; e.set(0.3, y, 4.6); l.set(0, y, 0); };
    await partyShow('mo', 90, { until: (G) => { G.c[1].h = Math.min(G.c[1].h, Math.max(0, G.c[0].h - 1.2)); return G.c[0].h > 49.2; } });
  } },
};
