// Pickleball, filmed the way tennis.js films tennis: the soft shot at the kitchen line, the underhand serve, and the ball that has to bounce first.
export default {
  'pick-1': { secs: 2.6, speed: 0.75, poster: 1.1, async setup() {
    veo.renderer.toneMappingExposure *= 1.25; const P = veo.party; await P.load('pick'); const { Bot, scene } = P.mods.pick, cam = scene.camera.bind(scene); scene.camera = (e, l, G, w, i) => { cam(e, l, G, w, i); l.y -= 0.25; }; Bot.prototype.gauss = () => 0;
    await partyShow('pick', 60, { solo: true, skill: 0.95, until: (G) => G.plan?.j === 0 && G.rally >= 4 && Math.abs(G.p[0].z) < 3.4 && G.plan.y < 0.8 && G.plan.T - G.t < 0.8 });
  } }, // a low ball at the kitchen: a soft hand drops it just over
  'pick-2': { secs: 2.4, speed: 0.8, poster: 0.95, async setup() {
    veo.renderer.toneMappingExposure *= 1.25; const P = veo.party; await P.load('pick'); const { Bot, scene } = P.mods.pick, cam = scene.camera.bind(scene); scene.camera = (e, l, G, w, i) => { cam(e, l, G, w, i); l.y -= 0.25; }; Bot.prototype.gauss = () => 0;
    await partyShow('pick', 60, { solo: true, skill: 0.95, until: (G) => G.phase === 'serve' && G.server === 0 && G.wait > 0.75 });
  } }, // the serve, from below the hip
  'pick-3': { secs: 2.6, speed: 0.75, poster: 1.3, async setup() {
    veo.renderer.toneMappingExposure *= 1.25; const P = veo.party; await P.load('pick'); const { Bot, scene } = P.mods.pick, cam = scene.camera.bind(scene); scene.camera = (e, l, G, w, i) => { cam(e, l, G, w, i); l.y -= 0.25; }; Bot.prototype.gauss = () => 0;
    await partyShow('pick', 60, { solo: true, skill: 0.95, until: (G) => G.plan?.j === 0 && G.rally === 2 && G.plan.T - G.t < 1.1 });
  } }, // the third shot waits for the bounce
};
