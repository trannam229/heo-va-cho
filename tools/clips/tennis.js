// Tennis, filmed from behind one player with computer hands. The camera stands closer than in the game and the afternoon is a little brighter: the picture is also shown very small.
// The page gets each setup as text, so each carries all it needs. Bot.gauss says how early or late the computer strikes: 0 on time, -2.4 early.
export default {
  'tennis-1': { secs: 2.4, speed: 0.75, poster: 1.05, async setup() {
    veo.renderer.toneMappingExposure *= 1.25; const P = veo.party; await P.load('tennis'); const { Bot, scene } = P.mods.tennis, cam = scene.camera.bind(scene); scene.camera = (e, l, G, w, i) => { cam(e, l, G, w, i); l.y -= 0.25; }; Bot.prototype.gauss = () => 0;
    await partyShow('tennis', 60, { solo: true, skill: 0.95, until: (G) => G.plan?.j === 0 && G.rally >= 2 && G.plan.name === 'forehand' && G.plan.T - G.t < 0.8 });
  } }, // the ball comes, the arm goes back and through
  'tennis-2': { secs: 2.4, speed: 0.75, poster: 1.45, async setup() {
    veo.renderer.toneMappingExposure *= 1.25; const P = veo.party; await P.load('tennis'); const { Bot, scene } = P.mods.tennis, cam = scene.camera.bind(scene); scene.camera = (e, l, G, w, i) => { cam(e, l, G, w, i); l.y -= 0.25; }; Bot.prototype.gauss = () => -2.4;
    await partyShow('tennis', 60, { solo: true, skill: 0.95, until: (G) => G.plan?.j === 0 && G.rally >= 2 && G.plan.name === 'forehand' && G.plan.T - G.t < 0.8 });
  } }, // struck early: across the court
  'tennis-3': { secs: 2.6, speed: 0.95, poster: 1.55, async setup() {
    veo.renderer.toneMappingExposure *= 1.25; const P = veo.party; await P.load('tennis'); const { Bot, scene } = P.mods.tennis, cam = scene.camera.bind(scene); scene.camera = (e, l, G, w, i) => { cam(e, l, G, w, i); l.y -= 0.25; }; Bot.prototype.gauss = () => 0;
    await partyShow('tennis', 60, { solo: true, skill: 0.95, until: (G) => G.phase === 'serve' && G.server === 0 && G.wait > 0.55 });
  } }, // toss, and hit it from above
};
