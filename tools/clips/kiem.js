// Đấu kiếm. Both fighters are the computer with its choices fixed, so that each film shows one thing: a cut, a parry with its answer, a duck. The camera stands a little closer than in the game.
// The page only gets the text of a setup, so each one is built from text with the stage in front. plan[i]: { kind: the cut fighter i makes (none if absent), guard: what it does against one }
const film = (plan, watched, skill) => new (async () => {}).constructor(`
  const plan = ${JSON.stringify(plan)}; veo.choose(3); veo.renderer.toneMappingExposure *= 1.3; const P = veo.party; await P.load('kiem'); const { Bot, scene } = P.mods.kiem, cam = scene.camera.bind(scene);
  scene.camera = (e, l, G, w, i) => { cam(e, l, G, w, i); e.lerp(l, 0.14); };
  const input = Bot.prototype.input;
  Bot.prototype.input = function (G, i, dt) { const q = plan[i]; this.pick = () => ({ kind: q.kind ?? 'down', high: true }); this.choose = () => q.guard ?? 'none'; if (!q.kind && !(G.p[i].rip > G.t)) this.next = G.t + 9; return input.call(this, G, i, dt); };
  await partyShow('kiem', 40, { solo: true, skill: ${skill}, size: true, until: (G) => { const c = G.p[${watched}]; return G.phase === 'fight' && G.t > 3.5 && (c.y > 0.45 || c.x > 1 || c.x < -0.4) && !(c.att && G.t < c.rec); } });`);
export default {
  'kiem-1': { secs: 2.4, speed: 0.7, poster: 0.75, setup: film([{ kind: 'down' }, {}], 0, 0.5) }, // a cut from above, and a puff of petals
  'kiem-2': { secs: 3, speed: 0.6, poster: 1.3, setup: film([{ guard: 'parry' }, { kind: 'left' }], 1, 1.2) }, // the blade across the cut, sparks, and the answer
  'kiem-3': { secs: 2.4, speed: 0.6, poster: 0.95, setup: film([{ guard: 'duck' }, { kind: 'right' }], 1, 1.2) }, // duck under a high cut
};
