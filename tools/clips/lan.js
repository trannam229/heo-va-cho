// Múa lân. Bot.hand is replaced: k 0 is the head, 1 the rear, and what it returns is how high that end's hands are, 0..1. The camera stands a little closer than in the game.
export default {
  'lan-1': { secs: 2.4, poster: 1.25, async setup() { // hands up, lion up; hands down, lion down
    veo.choose(1); const P = veo.party; await P.load('lan'); const { Bot, scene } = P.mods.lan, cam = scene.camera.bind(scene); scene.camera = (e, l, G, w) => { cam(e, l, G, w); e.lerp(l, 0.16); };
    Bot.prototype.hand = (G) => Math.min(1, Math.max(0, 0.5 - 0.75 * Math.cos(((G.t - 0.2) / 2.4) * 2 * Math.PI)));
    await partyShow('lan', 60, { until: (G) => G.t > 0.25 });
  } },
  'lan-2': { secs: 2.6, poster: 1.6, async setup() { // take the shape that is cut into the gate
    veo.choose(1); const P = veo.party; await P.load('lan'); const { Bot, scene } = P.mods.lan, cam = scene.camera.bind(scene); scene.camera = (e, l, G, w) => { cam(e, l, G, w); e.lerp(l, 0.16); };
    Bot.prototype.hand = function (G, k, dt) { const s = this.side[k], g = G.next, to = g && g.at - G.t < 1.6 ? G.goal(g, k) : 0.5; return (s.y += (to - s.y) * (1 - Math.exp(-7 * dt))); };
    await partyShow('lan', 60, { until: (G) => G.t > 8.75 });
  } },
  'lan-3': { secs: 2.5, poster: 1.2, async setup() { // stretch for the lettuce, then bite
    veo.choose(1); const P = veo.party; await P.load('lan'); const { Bot, scene } = P.mods.lan, cam = scene.camera.bind(scene); scene.camera = (e, l, G, w) => { cam(e, l, G, w); e.lerp(l, 0.12); };
    Bot.prototype.hand = function (G, k, dt) { const s = this.side[k], g = G.next, to = g?.feast ? (g.touched !== null ? 0 : g.at - G.t < 1 ? 1 : 0.4) : g && G.t < 15 ? G.goal(g, k) : 0.1; return (s.y += (to - s.y) * (1 - Math.exp(-(g?.touched ? 12 : 8) * dt))); };
    await partyShow('lan', 60, { until: (G) => G.t > 16.9 });
  } },
};
