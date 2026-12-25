// Giã bánh dày: take turns, stop for the hand, ten blows make a cake. The camera stands closer than in the game: at this size the pestles and the mitten would be lost.
export default {
  'gia-1': { secs: 2.4, speed: 0.75, poster: 0.5, async setup() {
    veo.choose(0); await veo.party.load('gia'); veo.party.mods.gia.scene.camera = (e, l) => { e.set(0.35, 1.75, 2.75); l.set(0, 1.1, 0); };
    await partyShow('gia', 60, { until: (G) => G.t > 4.5 && G.combo > 3 });
  } },
  'gia-2': { secs: 2.9, speed: 0.95, poster: 1.9, async setup() {
    veo.choose(0); await veo.party.load('gia'); veo.party.mods.gia.scene.camera = (e, l) => { e.set(0, 3.4, 2.15); l.set(0, 1.12, -0.15); };
    await partyShow('gia', 60, { until: (G) => G.cakes && G.hand.state === 'away' && G.hand.t < 0.5 });
  } },
  'gia-3': { secs: 2.4, speed: 0.7, poster: 1.35, async setup() {
    veo.choose(0); await veo.party.load('gia'); veo.party.mods.gia.scene.camera = (e, l) => { e.set(-0.7, 3.4, 2.6); l.set(-0.7, 0.98, 0); };
    await partyShow('gia', 60, { until: (G) => G.cakes > 1 && G.dough === 9 && G.hand.state === 'away' && G.hand.t > 2.5 });
  } },
};
