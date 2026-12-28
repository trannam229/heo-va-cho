// The mountain: track shape, terrain chunks, scenery, sky and light, all driven by distance d (metres).
import { vi } from './lang.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const LENGTH = 2900, HALF = 7;
const { lerp, clamp, smoothstep: ss } = THREE.MathUtils;
export const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export const noise = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
};

/* ---------- shape ---------- */
export const trackX = (d) => { const k = ss(d, 40, 220); return k * (17 * Math.sin(d / 140) + 9 * Math.sin(d / 63 + 1)); };
const drop = (d) => (d < 0 ? -0.42 : -0.27) * (Math.sqrt(d * d + 36) - 6) + ss(d, 40, 160) * (1.7 * Math.sin(d / 37) + 0.8 * Math.sin(d / 16));

// how much of each region we are in, from progress 0..1
export function zones(d) {
  const p = d / LENGTH;
  const a = ss(p, 0.18, 0.27), b = ss(p, 0.5, 0.56), c = ss(p, 0.74, 0.8);
  return { ridge: 1 - a, forest: a * (1 - b), terrace: b * (1 - c), village: c };
}
export function height(d, u) {
  const s = Math.max(0, Math.abs(u) - 9);
  let y = drop(d) + 0.45 * Math.exp(-((Math.abs(u) - 9) ** 2) * 0.5) + (noise(d / 6, u / 3.5 + 9) - 0.5) * 0.34 * ss(d, 8, 40);
  if (s > 0) {
    const z = zones(d), n = noise(d / 19, u / 19 + 40) * 2 + noise(d / 7, u / 7) * 0.6;
    const rough = ss(s, 0, 14);
    const q = (s * 0.36 + n * 0.7) / 2.3, f = q - Math.floor(q);
    const crag = Math.max(0, 1 - Math.abs(noise(d / 23 + 70, u / 15) * 2 - 1) * 2.1);
    y += z.ridge * (-s * 0.36 - s * s * 0.013 + n * 1.6 * rough + crag * crag * 8 * ss(s, 8, 26) * ss(d, 10, 60) * (1 - ss(s, 45, 70)))
      + z.forest * (s * 0.34 + n * 2.1 * rough + crag * crag * 7 * ss(s, 16, 34))
      + z.terrace * (Math.floor(q) + ss(f, 0.72, 1)) * 2.3
      + z.village * (s * 0.09 + n * 0.4 * rough);
  }
  return y;
}
export const slope = (d) => (drop(d + 1) - drop(d - 1)) / 2;
export const place = (v, d, u, a = 0) => v.set(trackX(d) + u, height(d, u) + a, -d);

/* ---------- small modelling helpers ---------- */
export function paint(geo, color, opt = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  if (opt.s) g.scale(...[].concat(opt.s, opt.s, opt.s).slice(0, 3));
  if (opt.r) { g.rotateX(opt.r[0]); g.rotateY(opt.r[1]); g.rotateZ(opt.r[2]); }
  if (opt.t) g.translate(...opt.t);
  g.computeVertexNormals();
  const n = g.attributes.position.count, c = new THREE.Color(color), top = opt.snow && new THREE.Color('#f7fbff');
  const col = new Float32Array(n * 3), nor = g.attributes.normal, tmp = new THREE.Color();
  for (let i = 0; i < n; i++) {
    tmp.copy(c); if (top) tmp.lerp(top, ss(nor.getY(i), opt.snow, opt.snow + 0.25));
    col.set([tmp.r, tmp.g, tmp.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv');
  return g;
}
export const merge = (list) => mergeGeometries(list);
export const SHAPES = { pine: () => pine(), rock: () => rock(), bamboo: () => bamboo(), blossom: () => blossom(), house: () => house(), houseGlow: () => houseGlow() }; // for scenes that place their own
const G = THREE;
const cyl = (a, b, h, n = 7) => new G.CylinderGeometry(a, b, h, n);
const ball = (r, d = 1) => new G.IcosahedronGeometry(r, d);

export const solid = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
export const glow = (k = 2.2) => new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(k, k, k) });

const rough = (g, amt, freq) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (noise(x * freq + 5, y * freq + z * freq * 1.7) - 0.5) * amt; p.setXYZ(i, x * k, y * k, z * k); } return g; };
// spruce: drooping star-shaped tiers, each loaded with its own sheet of snow
function pine() {
  const g = [paint(cyl(0.1, 0.24, 6.4, 6), '#4a372c', { t: [0, 3, 0] })], N = 9;
  for (let t = 0; t < N; t++) {
    const f = t / (N - 1), R0 = 1.75 * (1 - f) ** 0.85 + 0.18, y = 1.1 + f * 5, h = 1.15 - f * 0.45, n = 11;
    for (const top of [0, 1]) {
      const v = [], sc = top ? 0.8 : 1, up = top ? 0.09 : 0;
      for (let i = 0; i < n; i++) for (const [p, q] of [[i, i + 0.5], [i + 0.5, i + 1]]) {
        const pt = (k) => { const tip = k % 1 === 0, r = R0 * sc * (tip ? 1 : 0.6) * (0.86 + 0.28 * hash(t, Math.floor(k) % n)), a = ((k + t * 0.37) / n) * 6.283; return [Math.cos(a) * r, y - r * (tip ? 0.42 : 0.2) + up, Math.sin(a) * r]; };
        v.push(0, y + h * 0.62 + up, 0, ...pt(q), ...pt(p));
      }
      const b = new G.BufferGeometry(); b.setAttribute('position', new G.Float32BufferAttribute(v, 3)); g.push(paint(b, top ? '#f3f7ff' : ['#16382f', '#1b4338', '#204d40'][t % 3]));
    }
  }
  return merge(g);
}
const rock = () => merge([[1, 0, 0, 0], [0.62, 1, -0.2, 0.35], [0.5, -0.8, -0.25, -0.3]].map(([r, x, y, z], i) => paint(rough(new G.IcosahedronGeometry(1, 3), 0.75, 1.7 + i), '#5b5f6b', { s: [r * 1.15, r * 0.95, r], t: [x, y, z], snow: 0.5 })));
function bamboo() {
  const g = [];
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05, h = 5 + (i % 3);
    g.push(paint(cyl(0.06, 0.09, h, 5), i % 2 ? '#8fae4a' : '#6f9a45', { t: [0, h / 2, 0], r: [0, 0, 0.12 + 0.03 * i] }).rotateY(a));
    for (let k = 0; k < 3; k++) g.push(paint(ball(0.55, 0), k ? '#5f9a4c' : '#f3f8ff', { s: [1.3, 0.35, 0.7], t: [-(0.12 + 0.03 * i) * h - 0.3 + k * 0.4, h - k * 0.8, 0] }).rotateY(a));
  }
  return merge(g);
}
function blossom() {
  const g = [paint(cyl(0.12, 0.26, 2.2, 6), '#4a3038', { t: [0, 1.1, 0], r: [0, 0, 0.12] }), paint(cyl(0.07, 0.12, 1.6, 5), '#4a3038', { r: [0, 0, -0.8], t: [0.6, 2.4, 0] })];
  [[0, 3, 0, 1.1], [1.1, 3, 0.3, 0.85], [-0.9, 2.7, -0.3, 0.8], [0.2, 3.7, -0.5, 0.75], [0.1, 2.7, 0.9, 0.7]].forEach(([x, y, z, r], i) =>
    g.push(paint(ball(r), ['#ff8fb3', '#ff6f9f', '#ffb3c9'][i % 3], { s: [1, 0.75, 1], t: [x, y, z], snow: 0.8 })));
  return merge(g);
}
function house() {
  const roof = (w, h, y, c) => paint(new G.ConeGeometry(1, 1, 4, 1), c, { r: [0, Math.PI / 4, 0], s: 1 }).scale(w, h, w * 0.72).translate(0, y, 0);
  const g = [paint(new G.BoxGeometry(5, 2.2, 3.6), '#7a4a2e', { t: [0, 2.7, 0] }), paint(new G.BoxGeometry(5.8, 0.2, 4.6), '#5a3522', { t: [0, 1.55, 0.2] }),
    roof(5.1, 2.6, 5, '#4c3a44'), roof(4.7, 2.3, 5.3, '#eef4ff')];
  for (const x of [-2.4, 0, 2.4]) for (const z of [-1.6, 1.8]) g.push(paint(cyl(0.13, 0.13, 2.6, 5), '#4a2c1c', { t: [x, 0.3, z] }));
  return merge(g);
}
const houseGlow = () => merge([-1.5, 0, 1.5].flatMap((x) => [1.83, -1.83].map((z) => paint(new G.BoxGeometry(0.85, 0.95, 0.06), x ? '#ffb347' : '#ffd27a', { t: [x, 2.8, z] }))));
const post = () => paint(cyl(0.06, 0.08, 3, 5), '#4a2c1c', { t: [0, 1.5, 0] });
const lamp = (c) => paint(ball(0.36), c, { s: [1, 1.15, 1] });
function garland(glowing) {
  const g = [], W = 9;
  for (let i = 0; i <= 12; i++) {
    const x = -W + (i * W) / 6, y = 5.2 - 1.2 * (1 - (x / W) ** 2);
    if (glowing) { if (i % 12) g.push(paint(ball(0.27, 1), ['#ff4a4a', '#ffc12e', '#ff7a2e'][i % 3], { t: [x, y - 0.35, 0] })); }
    else if (i < 12) { const x2 = x + W / 6, y2 = 5.2 - 1.2 * (1 - (x2 / W) ** 2); g.push(paint(cyl(0.025, 0.025, Math.hypot(x2 - x, y2 - y), 4), '#2a1c2c', { r: [0, 0, Math.atan2(y2 - y, x2 - x) - Math.PI / 2], t: [(x + x2) / 2, (y + y2) / 2, 0] })); }
  }
  if (!glowing) for (const s of [-1, 1]) g.push(paint(cyl(0.09, 0.12, 5.4, 6), '#4a2c1c', { t: [s * W, 2.6, 0] }));
  return merge(g);
}
const marker = () => merge([paint(cyl(0.05, 0.05, 1.7, 5), '#ff5a36', { t: [0, 0.8, 0] }), paint(new G.BoxGeometry(0.05, 0.3, 0.42), '#ffc52e', { t: [0, 1.5, 0.2] })]);
const skyLantern = () => paint(cyl(0.55, 0.38, 1.1, 8), '#ff9a3c');

/* ---------- look of each part of the day ---------- */
const C = (h) => new THREE.Color(h);
const LOOK = [
  { p: 0, zen: '#1450a8', hor: '#b4d6f4', fog: '#cfe1f3', sun: '#fff0d6', sky: '#7db0f7', gnd: '#c9d9f0', sunI: 4.7, hemi: 1.35, dens: 0.0042, dir: [-0.8, 0.44, -0.42], stars: 0, sea: 1 },
  { p: 0.17, zen: '#1b5cb4', hor: '#c6e0f6', fog: '#d6e5f4', sun: '#fff2dc', sky: '#8ab9f7', gnd: '#cfdcf0', sunI: 4.6, hemi: 1.35, dens: 0.0048, dir: [-0.75, 0.5, -0.42], stars: 0, sea: 1 },
  { p: 0.225, zen: '#b9cbe0', hor: '#e6edf5', fog: '#e2eaf3', sun: '#ffffff', sky: '#dfe9f6', gnd: '#d3deec', sunI: 1.6, hemi: 2.5, dens: 0.022, dir: [-0.3, 0.8, -0.4], stars: 0, sea: 0.4 },
  { p: 0.3, zen: '#1c62bd', hor: '#b9daf5', fog: '#c5dcf0', sun: '#fff1d8', sky: '#86b6f5', gnd: '#c4d3e8', sunI: 4.6, hemi: 1.25, dens: 0.0052, dir: [0.75, 0.55, -0.35], stars: 0, sea: 0 },
  { p: 0.5, zen: '#275fb4', hor: '#f6ddb4', fog: '#dfd8cf', sun: '#ffdca4', sky: '#84aaec', gnd: '#cfc4bf', sunI: 4.7, hemi: 1.2, dens: 0.0052, dir: [0.8, 0.36, -0.45], stars: 0, sea: 0 },
  { p: 0.64, zen: '#2c4f9c', hor: '#ffb469', fog: '#e9b48c', sun: '#ff9f4c', sky: '#7488dc', gnd: '#c08a78', sunI: 5.4, hemi: 1.1, dens: 0.0048, dir: [0.72, 0.2, -0.66], stars: 0, sea: 0 },
  { p: 0.76, zen: '#101c4c', hor: '#e5846a', fog: '#6f6a92', sun: '#ff9572', sky: '#5268b8', gnd: '#4f4c78', sunI: 1.9, hemi: 1.25, dens: 0.0056, dir: [0.6, 0.22, -0.75], stars: 0.35, sea: 0 },
  { p: 0.86, zen: '#040819', hor: '#1f4178', fog: '#17294f', sun: '#bcd3ff', sky: '#3f63b4', gnd: '#1e2c52', sunI: 2, hemi: 1.05, dens: 0.0056, dir: [-0.6, 0.55, -0.5], stars: 1, sea: 0 },
].map((k) => { for (const c of ['zen', 'hor', 'fog', 'sun', 'sky', 'gnd']) k[c] = C(k[c]); k.dir = new THREE.Vector3(...k.dir).normalize(); return k; });

const SKY = {
  vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `
  varying vec3 vD; uniform vec3 zen,hor,fog,sunC,sunD; uniform float stars,sea,time;
  float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ return n(p)*.5+n(p*2.1+3.)*.28+n(p*4.3+7.)*.15; }
  void main(){
    vec3 d=normalize(vD); float e=d.y, az=atan(d.x,-d.z);
    vec3 c=mix(hor,zen,pow(clamp(e*1.7,0.,1.),.62));
    float s=max(dot(d,sunD),0.); c+=sunC*(pow(s,900.)*4.+pow(s,24.)*.35+pow(s,5.)*.14)*(1.-stars*.6);
    if(e>0.){ float w=fbm(d.xz/(e+.12)*1.1+time*.008); c=mix(c,mix(hor,vec3(1.),.45),smoothstep(.5,.85,w)*.5*(1.-stars)*smoothstep(.02,.2,e)); }
    if(stars>0.&&e>0.){ vec2 g=vec2(az*60.,e*90.), id=floor(g); float r=h(id); vec2 q=fract(g)-.5-(vec2(h(id+3.),h(id+9.))-.5)*.6;
      c+=vec3(1.,.95,.85)*smoothstep(.12,0.,length(q))*step(.93,r)*stars*(.6+.4*sin(time*2.+r*90.)); }
    if(e<0.03){ vec3 b=fog;
      if(sea>0.&&e<-.004){ vec2 p=d.xz/-e; p=p*.8+vec2(time*.012,0.); float w=fbm(p)+.35*n(p*9.)*.3, w2=fbm(p+sunD.xz*.16)+.35*n((p+sunD.xz*.05)*9.)*.3;
        vec3 cl=mix(mix(zen,fog,.62),mix(vec3(1.02),sunC,.3),clamp(w*1.05+(w-w2)*3.4,0.,1.)); b=mix(fog,cl,sea*smoothstep(-.01,-.16,e)); }
      c=mix(c,b,smoothstep(.03,-.004,e)); }
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
};

const NOISE = `
  float sh(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
  float sn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(sh(i),sh(i+vec2(1,0)),f.x),mix(sh(i+vec2(0,1)),sh(i+vec2(1,1)),f.x),f.y); }
  float ridge(vec2 p){ float a=0.,w=.5; for(int i=0;i<4;i++){ a+=w*(1.-abs(sn(p)*2.-1.)); p=p*2.17+7.3; w*=.5; } return a; }`;

// wind-packed snow with real relief, blue in the shade, glittering up close; bare rock where it is too steep to settle
function snowMaterial(lite) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 });
  m.onBeforeCompile = (s) => {
    s.uniforms.lite = lite;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aU; varying float vU; varying vec3 vP; varying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvU = aU; vP = position; vW = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying float vU; varying vec3 vP; varying vec3 vW; uniform float lite; ${NOISE}
        float drift(vec2 p){ float w=sn(p*.32)*2.; return sn(p*vec2(.42,.85)+w)*.62+(1.-abs(sn(p*vec2(1.1,3.4)+w*1.5)*2.-1.))*.2+sn(p*7.)*.06; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float far = distance(vP, cameraPosition), edge = smoothstep(9., 13., abs(vU));
        float rk = edge * smoothstep(.74, .6, normalize(vW).y + (sn(vP.xz*.7)+sn(vP.zy*1.9)-1.)*.13);
        if(rk>.01){ float g=ridge(vec2(vP.x+vP.z,vP.y*1.6)*.45); diffuseColor.rgb=mix(diffuseColor.rgb, mix(vec3(.05,.055,.07),vec3(.3,.28,.27),g*g), rk); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if(lite<.5 && far<150.){ vec2 q=vP.xz; float k=smoothstep(150.,25.,far)*mix(.55,1.,edge), h0=drift(q), e=.09; vec3 g=vec3(drift(q+vec2(e,0.))-h0,0.,drift(q+vec2(0.,e))-h0)/e;
          if(rk>.01){ float r0=ridge(vP.xy*.9); g=mix(g, vec3(ridge(vP.xy*.9+vec2(.1,0.))-r0, ridge(vP.xy*.9+vec2(0.,.1))-r0, ridge(vP.zy*.9)-r0)*7., rk); }
          normal=normalize(normal-(viewMatrix*vec4(g,0.)).xyz*k*.34); }`)
      .replace('#include <opaque_fragment>', `
        vec2 cell = floor(vP.xz * 42.); float r = sh(cell);
        float tw = pow(.5 + .5*sin(r*628. + (vP.x - cameraPosition.x)*2.3 + (vP.z - cameraPosition.z)*1.7), 14.);
        outgoingLight += step(.982, r) * tw * smoothstep(26., 4., far) * 1.8 * outgoingLight * (1.-rk);
        #include <opaque_fragment>`);
  };
  return m;
}

// The great range on the horizon: a real relief mesh that rises out of the clouds, lit by the same sun.
function range(U) {
  const A = 420, R = 64, pos = new Float32Array((A + 1) * (R + 1) * 3), idx = [];
  const rid = (x, y) => { let a = 0, w = 0.5, p = 1; for (let i = 0; i < 6; i++) { const n = 1 - Math.abs(noise(x, y) * 2 - 1); a += w * n * n * p; p = clamp(n * 1.4, 0, 1); x = x * 2.05 + 11.3; y = y * 2.05 + 5.7; w *= 0.52; } return a; };
  for (let r = 0, v = 0; r <= R; r++) for (let a = 0; a <= A; a++, v += 3) {
    const f = r / R, D = 620 + f * f * 3400, th = ((a % A) / A) * 6.28318, x = Math.sin(th) * D, z = -Math.cos(th) * D;
    const env = ss(f, 0, 0.4) * (0.45 + 0.75 * noise(x / 900 + 20, z / 900 + 20)), y = -330 + env * (rid(x / 1150 + 40, z / 1150 + 40) * 980 - 60) * (0.5 + f * 0.75);
    pos.set([x, y, z], v); if (r < R && a < A) { const i = r * (A + 1) + a; idx.push(i, i + 1, i + A + 1, i + 1, i + A + 2, i + A + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal; for (let r = 0; r <= R; r++) { const i = r * (A + 1), j = i + A; for (const k of ['X', 'Y', 'Z']) { const m = N['get' + k](i) + N['get' + k](j); N['set' + k](i, m / 2); N['set' + k](j, m / 2); } }
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, side: THREE.DoubleSide, fog: false,
    vertexShader: 'varying vec3 vP,vN; void main(){ vP=position; vN=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 vP,vN; uniform vec3 zen,hor,fog,sunC,sunD,amb,gnd; uniform float sunI,sea,haze; ${NOISE}
      void main(){ vec3 N=normalize(vN); if(N.y<0.) N=-N; vec2 q=vP.xz*.012; float e=.35, h0=ridge(q), hx=ridge(q+vec2(e,0.)*.05), hz=ridge(q+vec2(0.,e)*.05), h2=ridge(vec2(vP.x+vP.z,vP.y*2.)*.022);
        vec3 M=normalize(N-vec3(hx-h0,0.,hz-h0)*7.); float snow=smoothstep(.5,.68,M.y+(h2-.5)*.38+vP.y*.00012);
        vec3 al=mix(mix(vec3(.045,.05,.07),vec3(.2,.19,.2),h2),vec3(.92,.95,1.),snow); float nl=max(dot(M,sunD),0.)*smoothstep(-.1,.25,dot(N,sunD));
        vec3 c=al/3.1416*(sunC*sunI*nl+mix(gnd,amb,.5+.5*M.y)); float D=length(vP.xz);
        float a=1.-exp(-D*haze-max(0.,-vP.y)*.003); c=mix(c,mix(fog,hor,.5),clamp(a,0.,.97));
        gl_FragColor=vec4(c,smoothstep(-190.,-60.,vP.y+(sn(vP.xz*.008)-.5)*90.));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  m.frustumCulled = false; m.renderOrder = -5; return m;
}

/* ---------- world ---------- */
const CHUNK = 48, SLOTS = 12, ROWS = 24, COLS = 72, WIDE = 95;
const colU = Array.from({ length: COLS + 1 }, (_, j) => { const t = (j / COLS) * 2 - 1; return Math.sign(t) * WIDE * Math.abs(t) ** 1.55; });

export class World {
  constructor(scene) {
    this.scene = scene; this.look = {}; this.seed = 7; this.slots = 9;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.ShaderMaterial({
      ...SKY, side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { zen: { value: C('#fff') }, hor: { value: C('#fff') }, fog: { value: C('#fff') }, sunC: { value: C('#fff') }, sunD: { value: new THREE.Vector3() }, stars: { value: 0 }, sea: { value: 1 }, time: { value: 0 }, amb: { value: C('#fff') }, gnd: { value: C('#fff') }, sunI: { value: 1 }, haze: { value: 0.0002 } },
    }));
    this.sky.renderOrder = -10; this.sky.frustumCulled = false; scene.add(this.sky);
    this.range = range(this.sky.material.uniforms); scene.add(this.range); this.lite = { value: 0 };
    scene.fog = new THREE.FogExp2('#fff', 0.005);
    this.sun = new THREE.DirectionalLight('#fff', 2.5); this.sun.castShadow = true;
    const sc = this.sun.shadow; sc.mapSize.set(2048, 2048); sc.bias = -0.0006; sc.normalBias = 0.05;
    Object.assign(sc.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 140 });
    this.hemi = new THREE.HemisphereLight('#fff', '#fff', 1.4);
    scene.add(this.sun, this.sun.target, this.hemi);

    const mat = snowMaterial(this.lite), idx = [];
    for (let i = 0; i < ROWS; i++) for (let j = 0; j < COLS; j++) { const a = i * (COLS + 1) + j, b = a + COLS + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    this.chunks = Array.from({ length: SLOTS }, () => {
      const g = new THREE.BufferGeometry(), n = (ROWS + 1) * (COLS + 1);
      for (const [k, s] of [['position', 3], ['normal', 3], ['color', 3], ['aU', 1]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * s), s));
      g.setIndex(idx); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.frustumCulled = false; m.index = null; scene.add(m); return m;
    });

    const S = solid(), L = glow(1.9), L2 = glow(1.5);
    const kinds = { pine: [40, [pine(), S]], rock: [12, [rock(), S]], bamboo: [9, [bamboo(), S]], blossom: [10, [blossom(), S]],
      house: [6, [house(), S], [houseGlow(), L]], post: [8, [post(), S], [lamp('#ff8a3c').translate(0, 3.2, 0), L]],
      garland: [2, [garland(false), S], [garland(true), L]], marker: [4, [marker(), S]], lantern: [9, [skyLantern(), L2]] };
    this.props = {};
    for (const [k, [per, ...parts]] of Object.entries(kinds)) this.props[k] = { per, meshes: parts.map(([g, m]) => {
      const im = new THREE.InstancedMesh(g, m, per * SLOTS); im.frustumCulled = false; im.castShadow = m === S && k !== 'garland';
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(im); return im;
    }) };

    this.summit(); this.finish(); this.show();
  }

  // How many chunks are out at once: 9 for one player, 12 where the first may be far ahead of the last
  span(n) { if (n === this.slots) return; this.slots = n; this.chunks.forEach((m) => (m.index = null)); this.show(); }
  show() { this.chunks.forEach((m, k) => (m.visible = k < this.slots)); for (const { per, meshes } of Object.values(this.props)) for (const m of meshes) m.count = per * this.slots; }

  summit() {
    const g = new THREE.Group();
    const steel = new THREE.MeshStandardMaterial({ color: '#c9d3e2', metalness: 0.55, roughness: 0.3 });
    const p = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.5, 3), steel); p.position.y = 0.95;
    const b = new THREE.Mesh(paint(new G.CylinderGeometry(1.2, 1.4, 0.5, 6), '#6d7286', { snow: 0.6 }), solid());
    const pole = new THREE.Mesh(cyl(0.05, 0.05, 6), steel); pole.position.set(2.4, 3, 0);
    const c = document.createElement('canvas'); c.width = 192; c.height = 128; const x = c.getContext('2d');
    x.fillStyle = '#da251d'; x.fillRect(0, 0, 192, 128); x.fillStyle = '#ffef3a'; x.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 15 : 39, a = -Math.PI / 2 + (i * Math.PI) / 5; x.lineTo(96 + r * Math.cos(a), 64 + r * Math.sin(a)); } x.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    this.flag = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.6, 12, 1).translate(1.2, 0, 0), new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.9 }));
    this.flag.position.set(2.45, 5.1, 0);
    g.add(p, b, pole, this.flag); g.traverse((o) => (o.castShadow = true));
    g.position.set(-6.2, height(-3.5, -6.2) + 0.1, 3.5); this.scene.add(g);
  }

  finish() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 160; const x = c.getContext('2d');
    x.fillStyle = '#e6335a'; x.fillRect(0, 0, 1024, 160); x.fillStyle = '#ffc52e';
    for (let i = 0; i < 32; i++) for (const y of [0, 136]) { x.beginPath(); x.moveTo(i * 32, y); x.lineTo(i * 32 + 16, y + 24); x.lineTo(i * 32 + 32, y); x.fill(); }
    x.fillStyle = '#fff'; x.font = '700 92px Bungee, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(vi`SA PA  ·  ĐÍCH`, 512, 84);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const g = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: '#7a4a2e' });
    for (const s of [-1, 1]) { const p = new THREE.Mesh(cyl(0.3, 0.36, 7.5, 8), wood); p.position.set(s * 8.4, 3.6, 0); g.add(p); }
    const b = new THREE.Mesh(new THREE.BoxGeometry(17.4, 2.6, 0.3), [wood, wood, wood, wood, ...[0, 1].map(() => new THREE.MeshBasicMaterial({ map: t }))]); b.position.y = 6.4; g.add(b);
    place(g.position, LENGTH, 0); this.scene.add(g);
  }

  fill(slot, i) {
    const m = this.chunks[slot]; m.index = i;
    const { position: P, normal: N, color: K, aU } = m.geometry.attributes, d0 = i * CHUNK, cSnow = C('#f3f6fc'), cIce = C('#b9d3f2'), cGold = C('#ffd9a8'), c = new THREE.Color();
    for (let r = 0, v = 0; r <= ROWS; r++) {
      const d = d0 + (r / ROWS) * CHUNK, x0 = trackX(d), x1 = trackX(d + 0.6), z = zones(d);
      for (let j = 0; j <= COLS; j++, v++) {
        const u = colU[j], y = height(d, u), e = 0.6 + Math.abs(u) * 0.02;
        const yu = height(d, u + e), yd = height(d + 0.6, u + x0 - x1);
        P.setXYZ(v, x0 + u, y, -d);
        const nx = -(yu - y) / e, nz = (yd - y) / 0.6, l = 1 / Math.hypot(nx, 1, nz);
        N.setXYZ(v, nx * l, l, nz * l);
        const steep = clamp(1 - l, 0, 1), out = ss(Math.abs(u), 7.5, 10);
        c.copy(cSnow).lerp(cIce, clamp(steep * 0.8, 0, 0.5));
        if (z.terrace > 0) c.lerp(l > 0.93 ? cGold : C('#8a6a5c'), z.terrace * out * (l > 0.93 ? 0.35 : clamp(steep * 3, 0, 0.75)));
        K.setXYZ(v, c.r, c.g, c.b); aU.setX(v, u);
      }
    }
    for (const a of [P, N, K, aU]) a.needsUpdate = true;
    this.decorate(slot, i);
  }

  // keeps trees, posts and lanterns away from a stage that stands on the track at d; null puts them back
  clear(d, to = d) { if (d === this.free && to === this.freeTo) return; this.free = d; this.freeTo = to; this.chunks.forEach((m) => (m.index = null)); }

  decorate(slot, i) {
    const R = rng(i * 7919 + 13), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
    const z = zones((i + 0.5) * CHUNK), used = {};
    const put = (k, d, u, scale = 1, rot = R() * 6.28, up = 0) => {
      const p = this.props[k], n = used[k] ?? 0; if (n >= p.per || (this.free != null && d > this.free - 24 && d < this.freeTo + 24 && Math.abs(u) < 15)) return; used[k] = n + 1;
      place(v, d, u, up); q.setFromEuler(e.set(0, rot, 0)); M.compose(v, q, s.setScalar(scale));
      p.meshes.forEach((m) => m.setMatrixAt(slot * p.per + n, M));
    };
    const at = () => (i + R()) * CHUNK, side = (a, b) => (R() < 0.5 ? -1 : 1) * (a + R() ** 1.6 * (b - a));
    const many = (k, n, f) => { for (let j = 0; j < Math.round(n); j++) f(k); };
    const start = i < 1;
    many('pine', 40 * z.forest + 9 * z.terrace + 14 * z.village + (start ? 0 : 5 * z.ridge), (k) => put(k, at(), side(12, 62), 0.75 + R() * 0.8, undefined, -0.15));
    many('rock', 7 * z.ridge + 4, (k) => put(k, at(), side(12.5, 45), 0.6 + R() * 1.6, undefined, 0.1));
    many('bamboo', 5 * z.forest + 6 * z.terrace + 3 * z.village, (k) => put(k, at(), side(12, 34), 0.8 + R() * 0.4));
    many('blossom', 8 * z.terrace + 7 * z.village, (k) => put(k, at(), side(11.5, 38), 0.8 + R() * 0.6));
    many('house', 6 * z.village + 1.2 * z.terrace, (k) => { const u = side(18, 44); put(k, at(), u, 0.9 + R() * 0.35, Math.sign(u) * -1.57 + (R() - 0.5) * 0.7); });
    if (z.village > 0.5) {
      for (let j = 0; j < 4; j++) for (const g of [-1, 1]) put('post', (i + j / 4) * CHUNK, g * 9.6, 1, 0);
      for (const j of [0.25, 0.75]) { const d = (i + j) * CHUNK; if (Math.abs(d - LENGTH) > 14) put('garland', d, 0, 1, 0); }
      many('lantern', 9, (k) => put(k, at(), side(6, 60), 0.8 + R() * 0.8, 0, 13 + R() * 26));
    } else for (const j of [0, 0.5]) for (const g of [-1, 1]) if (i + j >= 0.5) put('marker', (i + j) * CHUNK, g * 9, 1, 0);
    M.makeScale(0, 0, 0);
    for (const [k, p] of Object.entries(this.props)) for (const m of p.meshes) { for (let n = used[k] ?? 0; n < p.per; n++) m.setMatrixAt(slot * p.per + n, M); m.instanceMatrix.needsUpdate = true; }
  }

  // budget: at most one chunk per frame while running, so building never causes a stall
  // from: where the last player is, if there are several; the light and the sky are those at d
  update(d, cam, t, all = false, from = d) {
    const first = Math.floor((from - 40) / CHUNK), n = this.slots;
    for (let i = first; i < first + n; i++) {
      const slot = ((i % n) + n) % n;
      if (this.chunks[slot].index !== i) { this.fill(slot, i); if (!all) break; }
    }
    const p = clamp(d / LENGTH, 0, 1); let k = 0; while (k < LOOK.length - 2 && LOOK[k + 1].p < p) k++;
    const A = LOOK[k], B = LOOK[k + 1], f = clamp((p - A.p) / (B.p - A.p), 0, 1), U = this.sky.material.uniforms, fog = this.scene.fog;
    U.zen.value.lerpColors(A.zen, B.zen, f); U.hor.value.lerpColors(A.hor, B.hor, f); U.fog.value.lerpColors(A.fog, B.fog, f);
    U.sunC.value.lerpColors(A.sun, B.sun, f); U.sunD.value.copy(A.dir).lerp(B.dir, f).normalize();
    U.stars.value = lerp(A.stars, B.stars, f); U.sea.value = lerp(A.sea, B.sea, f); U.time.value = t;
    fog.color.copy(U.fog.value); fog.density = lerp(A.dens, B.dens, f);
    this.sun.color.copy(U.sunC.value); this.sun.intensity = lerp(A.sunI, B.sunI, f);
    this.hemi.color.lerpColors(A.sky, B.sky, f); this.hemi.groundColor.lerpColors(A.gnd, B.gnd, f); this.hemi.intensity = lerp(A.hemi, B.hemi, f);
    U.amb.value.copy(this.hemi.color).multiplyScalar(this.hemi.intensity); U.gnd.value.copy(this.hemi.groundColor).multiplyScalar(this.hemi.intensity); U.sunI.value = this.sun.intensity; U.haze.value = 0.00006 + fog.density * 0.055;
    this.sky.position.copy(cam.position); this.range.position.set(cam.position.x, cam.position.y - 20 + 130 * p, cam.position.z); this.range.rotation.y = d * 0.00006;
    place(this.sun.target.position, d + 14, 0); this.sun.position.copy(this.sun.target.position).addScaledVector(U.sunD.value, 60);
    const fl = this.flag; if (d < 120) { const a = fl.geometry.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i); a.setZ(i, Math.sin(x * 3 - t * 6) * 0.13 * x); } a.needsUpdate = true; }
  }
}
