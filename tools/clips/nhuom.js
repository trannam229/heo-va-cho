// Nhuộm ruộng. The elephant (left) paints gold, the dog blue. Bot.choose is replaced: which step of the hill (0 at the foot, 7 on top) each of them paints next. The camera stands a little closer than in the game.
export default {
  'nhuom-1': { secs: 2.5, speed: 0.7, poster: 1.2, async setup() { // wide sweeps along a field
    veo.choose(2); const P = veo.party; await P.load('nhuom'); const { Bot, scene } = P.mods.nhuom, cam = scene.camera.bind(scene); scene.camera = (e, l, G, w) => { cam(e, l, G, w); e.lerp(l, 0.23); };
    Bot.prototype.choose = function (G, i) { this.n = (this.n ?? -1) + 1; this.step = (i ? [7, 6, 5, 6] : [4, 3, 2, 1])[this.n % 4]; this.tries = 0; this.on = 'LR'; };
    await partyShow('nhuom', 60, { until: (G) => G.p[0].blooms >= 4 && G.t > G.p[0].last + 0.85 });
  } },
  'nhuom-2': { secs: 2.6, speed: 0.7, poster: 1.6, async setup() { // a field that is full blooms
    veo.choose(2); const P = veo.party; await P.load('nhuom'); const { Bot, scene } = P.mods.nhuom, cam = scene.camera.bind(scene); scene.camera = (e, l, G, w) => { cam(e, l, G, w); l.y -= 0.1; e.lerp(l, 0.3); };
    Bot.prototype.choose = function (G, i) { this.n = (this.n ?? -1) + 1; this.step = (i ? [7, 6, 5, 6] : [3, 2, 1, 4])[this.n % 4]; this.tries = 0; this.on = 'LR'; };
    await partyShow('nhuom', 60, { until: (G) => G.p[0].painted > 520 });
  } },
  'nhuom-3': { secs: 2.4, poster: 1.8, async setup() { // time is up: more of the hill is gold. The camera stays where it is, or the file gets too big
    veo.choose(2); const P = veo.party; await P.load('nhuom'); const { Bot, scene } = P.mods.nhuom; scene.camera = (e, l) => { e.set(0, 2.02, 3.4); l.set(0, 0.87, -0.12); }; const input = Bot.prototype.input; Bot.prototype.input = function (G, i, dt) { if (i) this.skill = 0.05; return input.call(this, G, i, dt); };
    await partyShow('nhuom', 60, { until: (G) => G.left < 0.8 });
  } },
};
