// Bóng chày: the guide films. 1: at bat, 2: pitching, 3: a home run.
export default {
  'chay-1': { secs: 2.4, speed: 0.7, poster: 1.0, async setup() { veo.choose(3); veo.renderer.toneMappingExposure *= 1.15; const P = veo.party; await P.load('chay'); const s = P.mods.chay.scene, cam = s.camera.bind(s); s.camera = (e, l, G, w, i) => { cam(e, l, G, w, i); e.lerp(l, 0.07); }; // a little nearer than in the game: the film is small
    await partyShow('chay', 40, { solo: true, skill: 0.95, until: (G) => G.half === 0 && G.phase === 'wind' && G.pt > 0.3 }); } },
  'chay-2': { secs: 2.2, speed: 0.7, poster: 0.55, async setup() { veo.choose(3); veo.renderer.toneMappingExposure *= 1.15; const P = veo.party; await P.load('chay'); const s = P.mods.chay.scene, cam = s.camera.bind(s); s.camera = (e, l, G, w, i) => { cam(e, l, G, w, i); e.lerp(l, 0.06); }; // a little nearer than in the game: the film is small
    await partyShow('chay', 80, { solo: true, skill: 0.95, until: (G) => G.half === 1 && G.phase === 'wind' && G.pt > 0.25 }); } },
  'chay-3': { secs: 3.6, speed: 0.9, poster: 2.0, async setup() { veo.choose(3); veo.renderer.toneMappingExposure *= 1.15; const P = veo.party; await P.load('chay'); await partyShow('chay', 110, { solo: true, skill: 1.2, until: (G) => G.phase === 'story' && G.hit?.out === 'homer' }); } },
};
