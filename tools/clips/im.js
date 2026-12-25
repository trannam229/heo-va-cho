// Im re!: shake while the buffalo sleeps, freeze when it looks, the fuller sack wins.
export default {
  // the last nap: full sacks, and the presents are bigger because they count twice
  'im-1': { secs: 2.4, speed: 0.8, poster: 2.25, async setup() {
    veo.choose(2); await veo.party.load('im'); const B = veo.party.mods.im.Bot.prototype, input = B.input; B.input = function (...a) { this.slip = Infinity; return input.apply(this, a); };
    await partyShow('im', 90, { until: (G) => G.n === 8 && G.pt > 0.9 });
  } },
  // the second player cannot keep still: its presents roll over to the first
  'im-2': { secs: 3, speed: 0.95, poster: 2, async setup() {
    veo.choose(2); await veo.party.load('im'); const B = veo.party.mods.im.Bot.prototype, input = B.input;
    B.input = function (G, i, dt) { if (G.phase === 'watch') { if (!i || G.n !== 2) this.slip = Infinity; else if (G.pt > 0.1 && this.slip > 0) this.slip = 0; } return input.call(this, G, i, dt); };
    await partyShow('im', 90, { until: (G) => G.n === 2 && G.phase === 'open' });
  } },
  // the second player shakes only half as hard
  'im-3': { secs: 2.6, speed: 0.9, poster: 1.6, async setup() {
    veo.choose(2); await veo.party.load('im'); const B = veo.party.mods.im.Bot.prototype, input = B.input;
    B.input = function (G, i, dt) { this.slip = Infinity; const q = input.call(this, G, i, dt); return i ? { ...q, energy: q.energy * 0.38 } : q; };
    await partyShow('im', 90, { until: (G) => G.left < 0.7 });
  } },
};
