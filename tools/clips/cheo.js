// Alone, seen from behind the stern: on a phone the film is small, and two pictures in it would be smaller still. The third one shows the two pictures.
export default {
  // two strokes on the right, two on the left
  'cheo-1': { crf: 33, secs: 3, poster: 0.5, async setup() {
    await veo.party.load('cheo'); { const v = veo.party.mods.cheo.scene, was = v.camera; v.camera = function (e, l, G, w, i) { was.call(this, e, l, G, w, i); e.lerp(l, 0.1); e.y += 0.7; e.x += 1.5; }; }
    await partyShow('cheo', 60, { solo: true, until: (G) => G.s > 7 }); const P = veo.party; P.G.rocks = []; let t = 0, n = 0; P.sense = function (b, now, dt) { P.inputs.forEach((q) => (q.ev = [])); t += dt; if (t > 0.72) { t = 0; const hand = n++ % 4 < 2 ? 'R' : 'L'; P.inputs.forEach((q) => (q.ev = [{ k: 'circle', hand, age: 0, power: 0.5 }])); } };
  } },
  // both on the right: the bow swings to the left
  'cheo-2': { crf: 33, secs: 2.8, poster: 2, async setup() {
    await veo.party.load('cheo'); { const v = veo.party.mods.cheo.scene, was = v.camera; v.camera = function (e, l, G, w, i) { const yaw = this.cam.yaw; this.cam.yaw = 0; was.call(this, e, l, G, w, i); this.cam.yaw = yaw; e.y += 1.2; }; }
    await partyShow('cheo', 60, { solo: true, until: (G) => G.s > 7 }); const P = veo.party, G = P.G; G.rocks = []; G.th = 0.25; let t = 0; P.sense = function (b, now, dt) { P.inputs.forEach((q) => (q.ev = [])); t += dt; if (t > 0.62) { t = 0; P.inputs.forEach((q) => (q.ev = [{ k: 'circle', hand: 'R', age: 0, power: 0.4 }])); } };
  } },
  // two players, two pictures, through a gate
  'cheo-3': { crf: 33, secs: 3, poster: 1.4, async setup() {
    await partyShow('cheo', 60, { until: (G) => G.next === 3 && G.gates[3].s - G.s < 5 });
  } },
};
