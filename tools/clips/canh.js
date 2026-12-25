// The camera flies closer to the bird than in the game: on a phone the wings must be seen.
export default {
  // both beat fast, as on the way up to a high ring
  'canh-1': { secs: 1.8, speed: 0.75, poster: 0.65, async setup() {
    veo.choose(0); const v = (await veo.party.load('canh')).scene, was = v.camera; v.camera = function (e, l, G, w) { was.call(this, e, l, G, w); e.y -= 1.1; e.z -= 1.9; l.y -= 0.6; };
    await partyShow('canh', 90, { until: (G) => G.next === 1 && G.boost > 0 && G.need.eta < 1.9 });
    const P = veo.party, sense = P.sense, bots = [0, 1].map(() => new P.mods.canh.Bot({ skill: 1, rand: Math.random })), up = { value: { ring: null, x: 0, h: 1.7, eta: 1, side: 0 } }; P.sense = function (b, now, dt) { sense.call(P, b, now, dt); const G = P.G; if (!G) return; G.h = Math.min(G.h, G.rings[1].h + 0.3); bots.forEach((q, i) => { P.inputs[i] = { ...P.inputs[i], ...q.input(Object.create(G, { need: up }), i, dt) }; }); };
  } },
  // the next ring is on the left: only the right wing beats, the bird tips over and swings across the picture
  'canh-2': { secs: 1.9, speed: 0.75, seed: 4, poster: 1, async setup() {
    veo.choose(0); const v = (await veo.party.load('canh')).scene, was = v.camera; v.camera = function (e, l, G, w) { was.call(this, e, l, G, w); e.y -= 0.9; e.z -= 1.2; l.y -= 0.6; e.x += -1.9 - this.bx * 0.7; l.x += -1.9 - this.bx * 0.8; };
    await partyShow('canh', 90, { until: (G) => G.next === 3 && G.need.eta < 2.5 });
    const P = veo.party, sense = P.sense, bots = [0, 1].map(() => new P.mods.canh.Bot({ skill: 1, rand: Math.random })), left = { value: { ring: null, x: -6, h: 0.6, eta: 1, side: -1 } }; P.sense = function (b, now, dt) { sense.call(P, b, now, dt); const G = P.G; if (G) bots.forEach((q, i) => { P.inputs[i] = { ...P.inputs[i], ...q.input(Object.create(G, { need: left }), i, dt) }; }); };
  } },
  'canh-3': { secs: 1.65, speed: 0.9, poster: 0.4, async setup() {
    veo.choose(0); const v = (await veo.party.load('canh')).scene, was = v.camera; v.camera = function (e, l, G, w) { was.call(this, e, l, G, w); e.y -= 0.9; e.z -= 1.5; l.y -= 0.6; };
    await partyShow('canh', 90, { until: (G) => G.next === 5 && G.need.eta < 0.6 });
  } },
};
