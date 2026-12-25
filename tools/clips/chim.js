// Chim bay: hands up for what can fly, hands down for what cannot, the hat with more feathers wins.
export default {
  'chim-1': { secs: 2.4, speed: 0.75, poster: 1.05, async setup() {
    veo.choose(3); await partyShow('chim', 90, { until: (G) => { G.deck[5] = 'co'; return G.n === 5 && !G.card && G.wait < 0.1; } });
  } },
  // the second player believes in flying buffaloes
  'chim-2': { secs: 3, speed: 0.75, poster: 1.7, async setup() {
    veo.choose(3); await veo.party.load('chim'); const B = veo.party.mods.chim.Bot.prototype, think = B.think;
    B.think = function (G, i) { return G.n === 6 ? (i ? G.t + 0.45 : null) : think.call(this, G, i); };
    await partyShow('chim', 90, { until: (G) => { G.deck[5] = 'trau'; return G.n === 5 && !G.card && G.wait < 0.1; } });
  } },
  // the second player sleeps through most of the round
  'chim-3': { secs: 2.4, speed: 0.9, poster: 1.3, async setup() {
    veo.choose(3); await veo.party.load('chim'); const B = veo.party.mods.chim.Bot.prototype, think = B.think;
    B.think = function (G, i) { const go = think.call(this, G, i); return i && go !== null ? (G.n % 4 ? null : go + 0.35) : go; };
    await partyShow('chim', 120, { until: (G) => G.n === 17 && !G.card && G.wait < 0.55 });
  } },
};
