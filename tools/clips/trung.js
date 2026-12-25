// The camera stands closer than in the game: on a phone the egg and the chick must be seen.
export default {
  'trung-1': { secs: 2.8, poster: 1.9, async setup() {
    veo.choose(2); (await veo.party.load('trung')).scene.camera = (e, l) => { e.set(0.1, 1.75, 4.2); l.set(0, 1.45, 0); };
    await partyShow('trung', 90, { until: (G) => G.chick?.n === 1 });
  } },
  // both hold their end askew, so the egg rolls off
  'trung-2': { secs: 3, poster: 1.65, async setup() {
    veo.choose(2); (await veo.party.load('trung')).scene.camera = function (e, l) { const x = this.at.x * 0.2; e.set(x, 1.75, 4.4); l.set(x, 1.4, 0); };
    await partyShow('trung', 90, { until: (G) => G.t > 6 && Math.abs(G.egg.p) > 0.6 && G.egg.v * G.egg.p > 0 });
    const P = veo.party, was = P.sense, side = Math.sign(P.G.egg.p); P.sense = function (b, now, dt) { was.call(P, b, now, dt); if (P.G) [side, -side].forEach((up, i) => { const y = -0.5 + up * 0.5; P.inputs[i] = { ...P.inputs[i], hy: y, hand: { L: { x: -0.3, y }, R: { x: 0.3, y } } }; }); };
  } },
  // no arrows for the branch that comes next: this one is about the chick
  'trung-3': { secs: 2.6, speed: 0.9, poster: 0.7, async setup() {
    veo.choose(2); const v = (await veo.party.load('trung')).scene; v.steer = () => v.arrows.forEach((m) => (m.visible = false)); v.camera = (e, l) => { e.set(0.1, 1.75, 4.2); l.set(0, 1.35, 0); };
    await partyShow('trung', 90, { until: (G) => G.chicks > 1 && !G.ahead && G.chick?.down && Math.abs(G.egg.p - G.chick.p) < 0.6 });
  } },
};
