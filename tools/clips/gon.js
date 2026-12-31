// Bắt luân lưu. The camera stands a little closer than in the game, and the light is a little brighter: the picture is also shown very small.
export default {
  'gon-1': { secs: 2.6, poster: 1.75, async setup() { // both hands where the ball is going: held
    veo.choose(3); veo.renderer.toneMappingExposure *= 1.3; const P = veo.party; await P.load('gon'); const { scene } = P.mods.gon, cam = scene.camera.bind(scene); scene.camera = (e, l, G, w, i) => { cam(e, l, G, w, i); e.lerp(l, 0.16); };
    await partyShow('gon', 90, { solo: true, skill: 1.2, until: (G) => G.n >= 1 && G.cur && Math.abs(G.cur.x) < 1 && G.cur.y > 0.8 && G.t > G.cur.tk - 0.5 && G.t < G.cur.tk });
  } },
  'gon-2': { secs: 2.6, poster: 1.9, async setup() { // the one on the left takes it in both hands, the one on the right only reaches with one
    veo.choose(3); veo.renderer.toneMappingExposure *= 1.3; const P = veo.party; await P.load('gon'); const { Bot, scene } = P.mods.gon, input = Bot.prototype.input, cam = scene.camera.bind(scene); scene.camera = (e, l, G, w, i) => { cam(e, l, G, w, i); e.lerp(l, 0.26); };
    Bot.prototype.input = function (G, i, dt) { const r = input.call(this, G, i, dt); if (i === 1) { const at = r.fine.at; r.fine = { ...r.fine, at: (h, a) => (h === 'L' ? { x: -1, y: -0.7 } : at(h, a)) }; } return r; };
    await partyShow('gon', 90, { skill: 1.2, until: (G) => G.n >= 1 && G.cur && Math.abs(G.cur.x) < 1 && G.cur.y > 0.8 && G.t > G.cur.tk - 0.5 && G.t < G.cur.tk });
  } },
  'gon-3': { secs: 2.6, poster: 1.6, async setup() { // a shot for the corner: step over and fly
    veo.choose(3); veo.renderer.toneMappingExposure *= 1.3; const P = veo.party; await P.load('gon'); const { scene } = P.mods.gon, cam = scene.camera.bind(scene); scene.camera = (e, l, G, w, i) => { cam(e, l, G, w, i); e.lerp(l, 0.14); };
    await partyShow('gon', 90, { solo: true, skill: 1.2, until: (G) => G.cur && Math.abs(G.cur.x) > 1.3 && G.t > G.cur.tk - 0.45 && G.t < G.cur.tk });
  } },
};
