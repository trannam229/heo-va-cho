// Đánh khăng: the guide films. 1: cầy, 2: mắm, 3: the catch.
export default {
  'khang-1': { secs: 2.4, speed: 0.7, poster: 0.4, async setup() { veo.choose(3); veo.renderer.toneMappingExposure *= 1.15; const P = veo.party; await P.load('khang'); const s = P.mods.khang.scene, cam = s.camera.bind(s); s.camera = (e, l, G, w, i) => { cam(e, l, G, w, i); e.lerp(l, 0.22); }; // a little nearer than in the game: the film is small
    await partyShow('khang', 30, { solo: true, skill: 0.95, until: (G) => G.stage === 'cay' && G.phase === 'act' && G.pt > 0.05 }); } },
  'khang-2': { secs: 2.4, speed: 0.7, poster: 1.2, async setup() { veo.choose(3); veo.renderer.toneMappingExposure *= 1.15; const P = veo.party; await P.load('khang'); const s = P.mods.khang.scene, cam = s.camera.bind(s); s.camera = (e, l, G, w, i) => { cam(e, l, G, w, i); e.lerp(l, 0.22); }; // a little nearer than in the game: the film is small
    await partyShow('khang', 60, { solo: true, skill: 0.95, until: (G) => G.stage === 'mam' && G.phase === 'act' && G.pt > 0.3 }); } },
  'khang-3': { secs: 3.4, speed: 0.8, poster: 1.8, async setup() { veo.choose(3); veo.renderer.toneMappingExposure *= 1.15; const P = veo.party; await P.load('khang'); const s = P.mods.khang.scene, cam = s.camera.bind(s); s.camera = (e, l, G, w, i) => { cam(e, l, G, w, i); e.lerp(l, 0.1); l.y -= 0.5; }; // a little nearer and lower than in the game: the film is small
    await partyShow('khang', 90, { solo: true, skill: 1.2, until: (G) => G.n === 1 && G.phase === 'fly' }); s.flip = 1; veo.snap(); } }, // no swing of the camera at the start of the film
};
