// Đại hội: five games in a row, a flower for whoever wins one, two flowers in the last. The pig (left) wins.
// The game shows its flowers as numbers beside the picture, and the picture alone is filmed: so the flowers, and the five pictures side by side, are drawn on top here.
const Async = (async () => {}).constructor;
// Runs in the page before every setup. flower: k 0..1 pops it open. over(draw): what is filmed is no longer the game's canvas but this one, drawn anew after every frame. head(): where the pig's head is in it.
const HELP = `const flower = (x, X, Y, r, k, turn = 0) => { if (k <= 0) return; const u = Math.min(1, k), s = r * (u < 1 ? 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2 : 1); x.save(); x.translate(X, Y); x.rotate(turn - (1 - u) * 1.5); x.scale(s, s);
  const petals = (R, g) => { x.beginPath(); for (let i = 0; i < 5; i++) { const a = i * 1.2566 - 1.5708; x.moveTo(Math.cos(a) * 0.56 + R, Math.sin(a) * 0.56); x.arc(Math.cos(a) * 0.56, Math.sin(a) * 0.56, R, 0, 7); } x.fillStyle = g; x.fill(); };
  petals(0.52, '#fff'); petals(0.42, '#ff4f86'); petals(0.2, '#ff8fb3'); x.beginPath(); x.arc(0, 0, 0.36, 0, 7); x.fillStyle = '#fff'; x.fill(); x.beginPath(); x.arc(0, 0, 0.28, 0, 7); x.fillStyle = '#ffc52e'; x.fill(); x.restore(); };
  const over = (draw) => { const c = Object.assign(document.createElement('canvas'), { width: 1280, height: 800 }), x = c.getContext('2d'), gl = veo.renderer.domElement; x.imageSmoothingQuality = 'high'; veo.renderer = { get domElement() { draw(x, gl); return c; } }; };
  const head = () => { const v = veo.heroes[0].head.getWorldPosition(veo.cam.position.clone()).project(veo.cam); return [(v.x + 1) * 640, (1 - v.y) * 400]; };
  veo.choose(0);`;
const page = (f) => new Async(`${HELP} await (${f})();`);

export default {
  // the five games come up one after the other. Every one is filmed first, so that its best moment falls on the still
  'hoi-1': { secs: 2.5, poster: 2.25, setup: page(async () => {
    const P = veo.party, load = async (id, cam) => { const m = await P.load(id); if (cam) m.scene.camera = cam; return m; }, films = [], S = 2;
    const film = async (id, box, from, peak) => { // box: where it stands in the picture. from, peak: when to start, and which moment belongs on the still
      const [, , W, H, zoom = 1] = box, shots = [], gl = veo.renderer.domElement; await partyShow(id, 90, { until: from }); let at = -1;
      for (let i = 0; i < 500 && (at < 0 || i < at + 12); i++) { veo.go(1 / 20, 1 / 40); const c = Object.assign(document.createElement('canvas'), { width: W * S, height: H * S }), k = Math.min(1280 / W, 800 / H) / zoom; c.getContext('2d').drawImage(gl, 640 - (W * k) / 2, 400 - (H * k) / 2, W * k, H * k, 0, 0, W * S, H * S); shots.push(c); if (at < 0 && peak(P.G)) at = i; }
      if (at < 0) throw new Error(id + ': the moment never came'); films.push({ box, shots, at });
    };
    const L = await load('lan'); L.Bot.prototype.hand = function (G, k, dt) { const s = this.side[k], g = G.next, to = g && g.at - G.t < 1.6 ? G.goal(g, k) : 0.5; return (s.y += (to - s.y) * (1 - Math.exp(-7 * dt))); };
    await film('lan', [6, 6, 311, 191, 1.3], (G) => G.t > 7.5, (G) => G.t > 10.6);
    await film('chim', [323, 6, 311, 191], (G) => { G.deck[5] = 'co'; return G.n === 4 && G.card; }, (G) => G.n === 6 && G.card && G.t > G.card.at + 0.7);
    await load('ca', (e, l) => { e.set(0, 2.05, 4.1); l.set(0, 1.1, 0); }); await film('ca', [6, 203, 205, 191], (G) => G.phase === 'fight' && G.len < 0.6, (G) => G.phase === 'show' && G.at > 0.5);
    await load('mo', function (e, l) { const y = (this.y[0] + this.y[1]) / 2 - this.up + 1.5; e.set(-0.45, y - 0.15, 3.1); l.set(0, y, 0); }); await film('mo', [217, 203, 206, 191], (G) => G.t > 3, (G) => G.t > 4.6);
    await load('oan', (e, l) => { e.set(0, 2.3, 4.6); l.set(0, 1.85, 0); }); const oan = P.mods.oan.Bot.prototype, input = oan.input; oan.input = function (G, i, dt) { const q = input.call(this, G, i, dt); if (q.sign) q.sign = ['bua', 'keo'][i]; return i ? { ...q, ev: [], up: false } : q; };
    await film('oan', [429, 203, 205, 191], (G) => G.n === 1 && G.phase === 'chant', (G) => G.slam !== null && G.t > G.slam + 0.35);
    window.now = 0; over((x) => {
      x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#26306e'; x.fillRect(0, 0, 1280, 800); x.scale(2, 2);
      films.forEach(({ box: [X, Y, W, H], shots, at }, i) => { const k = (now + 0.2 - i * 0.4) / 0.2; if (k <= 0) return; const u = Math.min(1, k), s = 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2, c = shots[Math.max(0, Math.min(shots.length - 1, at + Math.round((now - 2.25) * 20)))];
        x.save(); x.translate(X + W / 2, Y + H / 2); x.scale(s, s); x.beginPath(); x.roundRect(-W / 2, -H / 2, W, H, 12); x.save(); x.clip(); x.drawImage(c, -W / 2, -H / 2, W, H); x.restore(); x.lineWidth = 4; x.strokeStyle = '#ffc52e'; x.stroke();
        x.beginPath(); x.arc(-W / 2 + 25, -H / 2 + 25, 18, 0, 7); x.fillStyle = '#ffc52e'; x.fill(); x.fillStyle = '#14233f'; x.font = '800 25px "Be Vietnam Pro", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(i + 1, -W / 2 + 25, -H / 2 + 26); x.restore(); });
    });
  }), each(t) { now = t; } },
  // tug of war: the dog lands in the mud, the pig gets the flower
  'hoi-2': { secs: 2.5, speed: 0.95, poster: 2.2, setup: page(async () => {
    const P = veo.party; await P.load('keo'); const { Bot, scene } = P.mods.keo, cam = scene.camera.bind(scene); scene.camera = (e, l, G, w) => { cam(e, l, G, w); e.lerp(l, 0.1); };
    Bot.prototype.think = (G, i) => { const beat = G.bt + G.until; return { beat, at: beat - 0.12, trick: false, lazy: false, thought: true, skip: i === 1 }; };
    let set; await partyShow('keo', 30, { until: (G) => { G.p[0].won = 1; if (G.k === 3 && G.until < 0.7 && !set) { set = true; G.goal = -2.1; } return G.k === 3 && G.until < 0.2; } });
    let since = null; window.now = 0; over((x, gl) => { x.drawImage(gl, 0, 0, 1280, 800); if (P.G.p[0].won < 2) return; since ??= now; const [X, Y] = head(); flower(x, X + 40, Y - 142, 92, (now - since - 0.75) / 0.3, Math.sin(now * 5) * 0.12); });
  }), each(t) { now = t; } },
  // the fifth game: the hammer comes down, and the winner stands there with two flowers. The results are cut out of the middle of the picture: in the game they leave room for a panel
  'hoi-3': { secs: 3, speed: 0.8, poster: 2.4, setup: page(async () => {
    const P = veo.party, list = ['oan', 'lan', 'chim', 'ca', 'mo']; veo.pick('party', 'hoi'); for (const id of list) await P.load(id); P.mods.oan.scene.camera = (e, l) => { e.set(0, 2.3, 4.6); l.set(0, 1.85, 0); };
    veo.order = list; veo.players = 2; document.getElementById('keyBtn').click(); await new Promise((r) => setTimeout(r, 0)); Object.assign(veo.S.cup, { i: 4, won: [2, 2, 0] });
    const bots = [0, 1].map(() => new P.mods.oan.Bot({ skill: 0.95, rand: Math.random })), real = P.sense; P.sense = function (b, now, dt) { real.call(P, null, now, dt); if (!P.G || veo.state !== 'party') return; for (const i of [0, 1]) { const q = bots[i].input(P.G, i, dt); if (q.sign) q.sign = ['bua', 'keo'][i]; P.inputs[i] = { ...P.inputs[i], ...q, ...(i ? { ev: [], up: false } : {}) }; } };
    for (let i = 0; i < 3000 && !(P.G?.n === 2 && P.G.slam !== null); i++) veo.go(1 / 20, 1 / 40);
    window.now = 0; window.cut = null; over((x, gl) => { if (cut === null) return x.drawImage(gl, 0, 0, 1280, 800); const z = 1.75, [X, Y] = head().map((v, i) => (v - [274, 66][i]) * z); x.drawImage(gl, 274, 66, 1280 / z, 800 / z, 0, 0, 1280, 800); for (const i of [0, 1]) flower(x, X + (i ? 112 : -112), Y - 205, 104, (now - cut - 0.3 - i * 0.35) / 0.3, Math.sin(now * 5 + i * 2) * 0.12); });
  }), each(t) { now = t; if (t < 1.1 || cut !== null) return; cut = t; veo.party.G.over = true; veo.S.end = 99; document.getElementById('results').style.display = 'none'; for (let i = 0; i < 40 && veo.state !== 'results'; i++) veo.go(0.05, 0.05); veo.go(1, 1 / 30); } },
};
