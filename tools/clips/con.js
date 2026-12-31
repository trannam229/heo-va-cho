// Ném còn. The camera comes much closer than in the game: the picture is also shown very small.
export default {
  'con-1': { secs: 2.4, poster: 1.4, async setup() { // round and round beside the body
    veo.choose(3); veo.renderer.toneMappingExposure *= 1.3; const P = veo.party; await P.load('con'); const { Bot, scene } = P.mods.con; scene.camera = (e, l) => { e.set(-7.3, 2.3, 4.6); l.set(-7.8, 2.05, 0); };
    const input = Bot.prototype.input; Bot.prototype.input = function (G, i, dt) { this.hold = 9; return input.call(this, G, i, dt); };
    await partyShow('con', 30, { solo: true, until: (G) => G.p[0].weight > 0.25 });
  } },
  'con-2': { secs: 3, poster: 2.3, async setup() { // up it goes, and through the paper
    veo.choose(3); veo.renderer.toneMappingExposure *= 1.3; const P = veo.party; await P.load('con'); const { scene } = P.mods.con; scene.camera = (e, l) => { e.set(-3.6, 4.4, 13.8); l.set(-3.6, 6.9, 0); };
    await partyShow('con', 40, { solo: true, skill: 1.2, until: (G) => G.t > 6 && G.p[0].cool === 0 && G.p[0].weight > 0.9 });
  } },
  'con-3': { secs: 2.6, poster: 1.5, async setup() { // the streamers show the wind
    veo.choose(3); veo.renderer.toneMappingExposure *= 1.3; const P = veo.party; await P.load('con'); const { scene } = P.mods.con; scene.camera = (e, l) => { e.set(-1.2, 10.2, 8.4); l.set(-0.9, 11.6, 0); };
    await partyShow('con', 40, { solo: true, skill: 1.2, until: (G) => G.t > 10 && G.flights.some((f) => f.who === 0 && G.t - f.t0 > 0.55 && G.t - f.t0 < 0.7) });
  } },
};
