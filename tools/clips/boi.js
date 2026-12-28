// The camera stands closer than in the game: on a phone the swimmers must be seen.
export default {
  // arms in turn
  'boi-1': { crf: 33, secs: 2.8, poster: 0.9, async setup() {
    const v = (await veo.party.load('boi')).scene, was = v.camera; v.camera = function (e, l, G, w) { was.call(this, e, l, G, w); e.lerp(l, 0.22); };
    await partyShow('boi', 60, { until: (G) => G.t > 2.2 });
  } },
  // under a log
  'boi-2': { crf: 33, secs: 2.8, poster: 1.1, async setup() {
    const v = (await veo.party.load('boi')).scene, was = v.camera; v.camera = function (e, l, G, w) { was.call(this, e, l, G, w); e.lerp(l, 0.2); e.y += 0.3; };
    await partyShow('boi', 60, { skill: 1, until: (G) => G.rows[0].s - G.p[0].s < 2.6 });
  } },
  // down for the fish, up again before the trap
  'boi-3': { crf: 33, secs: 3.4, poster: 0.9, async setup() {
    const v = (await veo.party.load('boi')).scene, was = v.camera; v.camera = function (e, l, G, w) { was.call(this, e, l, G, w); e.lerp(l, 0.2); e.y += 0.3; };
    await partyShow('boi', 60, { skill: 1, until: (G) => G.rows[1].s - G.p[0].s < 2.2 });
  } },
};
