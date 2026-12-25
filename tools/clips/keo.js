// Kéo co. The bear (left) knows what to do, the dog does not: Bot.think is replaced, so that nothing is left to chance. The camera stands a little closer than in the game, and the evening is a little brighter: the picture is also shown very small.
export default {
  'keo-1': { secs: 2.6, speed: 0.9, poster: 0.8, async setup() { // pull towards your own side with the drum
    veo.choose(3); veo.renderer.toneMappingExposure *= 1.35; const P = veo.party; await P.load('keo'); const { Bot, scene } = P.mods.keo, cam = scene.camera.bind(scene); scene.camera = (e, l, G, w) => { cam(e, l, G, w); e.lerp(l, 0.18); };
    Bot.prototype.think = (G, i) => { const beat = G.bt + G.until; return { beat, at: beat - 0.12 + i * 0.4, trick: false, lazy: false, thought: true, skip: i === 1 && G.k % 2 === 0 }; };
    let set; await partyShow('keo', 30, { until: (G) => { if (G.k === 7 && !set) { set = true; G.goal = 0.7; } return G.k === 8 && G.until < 0.45; } });
  } },
  'keo-2': { secs: 2.8, speed: 0.65, poster: 1.2, async setup() { // the rope glows, the dog pulls: both hands up, and he falls over backwards
    veo.choose(3); veo.renderer.toneMappingExposure *= 1.35; const P = veo.party; await P.load('keo'); const { Bot, scene } = P.mods.keo, cam = scene.camera.bind(scene); scene.camera = (e, l, G, w) => { cam(e, l, G, w); e.lerp(l, 0.18); };
    Bot.prototype.think = function (G, i) { const beat = G.bt + G.until; if (i) this.skill = 0; return { beat, at: beat + (G.k !== 4 ? 0 : i ? 0.27 : -0.14), trick: !i && G.k === 4, lazy: false, thought: true, skip: false }; };
    await partyShow('keo', 30, { until: (G) => { G.p[1].cool = 9; return G.k === 4 && G.until < 0.5; } });
  } },
  'keo-3': { secs: 2.4, speed: 0.88, poster: 1.75, async setup() { // the last pull, and into the mud. The camera stands still, or the file gets too big
    veo.choose(3); veo.renderer.toneMappingExposure *= 1.35; const P = veo.party; await P.load('keo'); const { Bot, scene } = P.mods.keo, cam = scene.camera.bind(scene); scene.camera = (e, l, G, w) => { cam(e, l, G, w); e.x = l.x = -1.1; e.lerp(l, 0.1); };
    Bot.prototype.think = (G, i) => { const beat = G.bt + G.until; return { beat, at: beat - 0.12, trick: false, lazy: false, thought: true, skip: i === 1 }; };
    let set; await partyShow('keo', 30, { until: (G) => { if (G.k === 3 && G.until < 0.7 && !set) { set = true; G.goal = -2.1; } return G.k === 3 && G.until < 0.25; } });
  } },
};
