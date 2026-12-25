// The place: a flooded valley between limestone peaks, from golden evening (0) to lantern-lit night (1). Also the look of every target.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { paint, merge, solid, glow, noise, rng } from './world.js';
import { FRAMES, HOOK, ROPE } from './range.js';

const { lerp, clamp, smoothstep: ss } = THREE.MathUtils, G = THREE, C = (h) => new THREE.Color(h);
const cyl = (a, b, h, n = 8) => new G.CylinderGeometry(a, b, h, n), box = (x, y, z) => new G.BoxGeometry(x, y, z), orb = (r, d = 2) => new G.IcosahedronGeometry(r, d);
// Like paint(), but keeps the smooth normals of round shapes.
export function tint(geo, color, { s, r, t } = {}) {
  if (s) geo.scale(...s); if (r) { geo.rotateX(r[0]); geo.rotateY(r[1]); geo.rotateZ(r[2]); } if (t) geo.translate(...t);
  const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, c = new G.Color(color), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new G.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g;
}
const ball = (r) => new G.SphereGeometry(r, 26, 18);
const LOOK = [
  { p: 0, zen: '#2f66b0', hor: '#ffcf8f', sun: '#ffb765', hemi: '#9db8ea', gnd: '#8a7550', sunI: 4.2, amb: 1.5, night: 0, el: 0.2 },
  { p: 0.4, zen: '#39448f', hor: '#ff9a5c', sun: '#ff8a45', hemi: '#8f92d8', gnd: '#80604f', sunI: 3.6, amb: 1.35, night: 0, el: 0.11 },
  { p: 0.68, zen: '#1c2260', hor: '#d0647a', sun: '#ff6a5a', hemi: '#6a72c8', gnd: '#4b4260', sunI: 1.7, amb: 1.25, night: 0.45, el: 0.02 },
  { p: 1, zen: '#070d30', hor: '#2c4f8e', sun: '#a9c4ff', hemi: '#5a78c8', gnd: '#26304f', sunI: 1.1, amb: 1.25, night: 1, el: -0.12 },
].map((k) => ({ ...k, ...Object.fromEntries(['zen', 'hor', 'sun', 'hemi', 'gnd'].map((c) => [c, C(k[c])])) }));
const HASH = `
  float h(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
  float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ return n(p)*.5+n(p*2.1+3.)*.27+n(p*4.3+7.)*.15+n(p*8.7+11.)*.08; }`;
const HASH3 = `
  float h3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
  float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 e=vec2(0,1); return mix(mix(mix(h3(i),h3(i+e.yxx),f.x),mix(h3(i+e.xyx),h3(i+e.yyx),f.x),f.y),mix(mix(h3(i+e.xxy),h3(i+e.yxy),f.x),mix(h3(i+e.xyy),h3(i+e.yyy),f.x),f.y),f.z); }`;
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const SKY = {
  vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec3 vD; uniform vec3 zen,hor,sunC,sunD,moonD; uniform float night,time; ${HASH}
  void main(){ vec3 d=normalize(vD); float e=max(d.y,0.), s=max(dot(d,sunD),0.);
    vec3 c=mix(hor,zen,pow(clamp(e*1.9,0.,1.),.6)); float day=1.-night;
    c+=sunC*(pow(s,1400.)*9.+pow(s,60.)*.5+pow(s,7.)*.28)*day;
    vec2 q=d.xz/(e+.14); float w=fbm(q*vec2(.55,1.3)+time*.006), w2=fbm(q*vec2(.55,1.3)+time*.006+sunD.xz*.12); // long thin clouds, lit from the sun's side
    float cl=smoothstep(.46,.78,w)*smoothstep(.03,.2,e); c=mix(c,mix(hor*1.15,sunC*1.25,clamp(.45+(w-w2)*5.,0.,1.)),cl*mix(.75,.22,night));
    vec2 g=vec2(atan(d.x,-d.z)*70.,d.y*95.), id=floor(g); float r=h(id); vec2 o=fract(g)-.5-(vec2(h(id+3.),h(id+9.))-.5)*.6;
    c+=vec3(1.,.95,.85)*smoothstep(.11,0.,length(o))*step(.93,r)*night*smoothstep(.04,.25,e)*(1.-cl)*(.65+.35*sin(time*1.6+r*90.))*1.4;
    float m=dot(d,moonD); c+=night*(vec3(1.,.93,.78)*smoothstep(.99935,.9995,m)*(1.5-.5*fbm(d.xy*60.))+vec3(.5,.6,.9)*pow(max(m,0.),90.)*.35);
    gl_FragColor=vec4(c,1.);${OUT}}`,
};
const WATER = {
  name: 'Water',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, time: { value: 0 }, sunD: { value: new G.Vector3() }, sunC: { value: C('#fff') }, hor: { value: C('#fff') }, deep: { value: C('#0e3a3f') }, dens: { value: 0 }, rip: { value: Array.from({ length: 8 }, () => new G.Vector4(0, 0, -99, 0)) } },
  vertexShader: 'uniform mat4 textureMatrix; varying vec4 vU; varying vec3 vP; void main(){ vU=textureMatrix*vec4(position,1.); vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 color,sunD,sunC,hor,deep; uniform float time,dens; uniform vec4 rip[8]; varying vec4 vU; varying vec3 vP; ${HASH}
  float wave(vec2 p){ return n(p*vec2(.55,1.5)+vec2(time*.25,time*.5))*.6+n(p*vec2(1.7,3.9)-vec2(time*.4,time*.2))*.34+n(p*5.+time*.6)*.03; }
  void main(){ vec3 V=cameraPosition-vP; float far=length(V); V/=far; vec2 p=vP.xz; float e=.06+far*.002, k=1./(1.+far*.03);
    float w0=wave(p); vec2 g=vec2(wave(p+vec2(e,0.))-w0,wave(p+vec2(0.,e))-w0)/e*.16*k;
    for(int i=0;i<8;i++){ vec4 r=rip[i]; float a=time-r.z; if(a>0.&&a<2.6){ vec2 q=p-r.xy; float d=length(q)+.001; g+=q/d*cos((d-a*2.6)*7.)*exp(-abs(d-a*2.6)*2.2)*(1.-a/2.6)*r.w; } }
    vec3 N=normalize(vec3(-g.x,1.,-g.y)); vec2 uv=vU.xy/vU.w+N.xz*vec2(.3,.5)*min(1.,9./far+.12);
    vec3 R=texture2D(tDiffuse,clamp(uv,.002,.998)).rgb; float f=.08+.92*pow(1.-max(dot(V,N),0.),3.);
    vec3 c=mix(deep*(.55+.45*hor),R*.94,clamp(f+.12,0.,1.)); vec3 H=normalize(V+sunD); c+=sunC*pow(max(dot(N,H),0.),420.)*2.2*step(0.,sunD.y);
    c=mix(hor,c,exp(-dens*dens*far*far)); gl_FragColor=vec4(c,1.);${OUT}}`,
};

/* ---------- landscape ---------- */
function karst(seed) { // a limestone tower: sheer ribbed walls, a green cap, bushes on the ledges
  const N = 44, M = 34, v = [], c = [], ix = [], rock = [C('#8d8a80'), C('#5e5f63'), C('#b8a98c')], leaf = [C('#2f5a34'), C('#4d7a3a'), C('#6d8f42')], t = new G.Color(), o = seed * 37.7;
  const lean = (noise(o, 2) - 0.5) * 0.5, waist = 0.5 + 0.25 * noise(o, 5), at = (i, j) => {
    const a = ((i % N) / N) * Math.PI * 2, h = j / M, cx = Math.cos(a), cz = Math.sin(a), dome = h < 0.72 ? 1 : Math.sqrt(Math.max(0, 1 - ((h - 0.72) / 0.28) ** 2)), rib = Math.abs(noise(cx * 3 + o, cz * 3 + h * 1.6 + o) * 2 - 1), big = noise(cx * 1.3 + o + 9, cz * 1.3 + h * 2.2);
    const r = lerp(1.12, waist, Math.pow(h, 0.75)) * dome * (0.7 + 0.5 * big + 0.16 * rib) + 0.05 * noise(a * 9 + o, h * 40) * dome; return [cx * r + lean * h * h, h * (0.94 + 0.1 * noise(cx * 2 + o, cz * 2)) - 0.02, cz * r]; };
  for (let j = 0; j <= M; j++) for (let i = 0; i < N; i++) v.push(...at(i, j));
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + ((i + 1) % N); ix.push(a, a + N, b, b, a + N, b + N); }
  const g = new G.BufferGeometry(); g.setAttribute('position', new G.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); const nr = g.attributes.normal;
  for (let k = 0; k < v.length / 3; k++) { const h = v[k * 3 + 1], q = noise(v[k * 3] * 14 + o, h * 22 + v[k * 3 + 2] * 14), green = ss(nr.getY(k) + (q - 0.5) * 0.9 + ss(h, 0.7, 1) * 0.5 - ss(h, 0.12, 0) * -0.35, 0.18, 0.42); t.copy(rock[0]).lerp(rock[q > 0.5 ? 1 : 2], Math.abs(q - 0.5) * 1.6).lerp(leaf[Math.floor(q * 2.99)], green); c.push(t.r, t.g, t.b); }
  g.setAttribute('color', new G.Float32BufferAttribute(c, 3)); return g;
}
function karstMaterial() { // streaks and clumps finer than the mesh
  const m = new G.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vQ; ${HASH3}`).replace('#include <color_fragment>', `#include <color_fragment>
 float far=distance(vQ,cameraPosition), fine=smoothstep(420.,120.,far), leafy=step(diffuseColor.r,diffuseColor.g);
      float tree=n3(vQ*.42)*.5+n3(vQ*1.1+7.)*.32*fine+n3(vQ*2.7)*.18*fine, crack=n3(vec3(vQ.x*.6,vQ.y*.11,vQ.z*.6))*.6+n3(vec3(vQ.x*2.1,vQ.y*.5,vQ.z*2.1))*.4*fine;
      diffuseColor.rgb*=mix(.4+1.05*crack,.3+1.35*tree*tree*1.9,leafy);`); };
  return m;
}
function hut() { // a stilt house at the water's edge
  const g = [paint(box(5, 2.1, 3.4), '#7d5232', { t: [0, 2.6, 0] }), paint(box(6, 0.18, 4.6), '#5a3a22', { t: [0, 1.5, 0.3] })];
  for (const s of [-1, 1]) g.push(paint(box(6.6, 0.24, 2.9), '#8a6a3c', { r: [s * 0.72, 0, 0], t: [0, 4.35, s * 1.02] })); for (const x of [-2.5, 0, 2.5]) for (const z of [-1.5, 1.9]) g.push(paint(cyl(0.1, 0.12, 2.8, 6), '#4a2f1d', { t: [x, 0.3, z] })); return merge(g);
}
const windows = () => merge([-1.5, 0, 1.5].map((x) => paint(box(0.8, 0.9, 0.06), x ? '#ffa63d' : '#ffcf73', { t: [x, 2.65, 1.73] })));
function lily() { const g = new G.CircleGeometry(1, 22, 0.25, Math.PI * 2 - 0.5), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.1 * Math.hypot(p.getX(i), p.getY(i)) ** 4); return paint(g, '#4f8a45', { r: [-Math.PI / 2, 0, 0] }); }
function lotus() { const g = [paint(orb(0.09, 1), '#ffd34d', { t: [0, 0.12, 0] })]; for (const [n, tilt, r, c] of [[8, 1.0, 0.34, '#ff9fc0'], [6, 0.55, 0.26, '#ffd0de']]) for (let i = 0; i < n; i++) g.push(tint(new G.SphereGeometry(0.17, 12, 9), c, { s: [0.55, 1.35, 0.2], r: [tilt, 0, 0] }).translate(0, 0.16, r * 0.62).rotateY((i / n) * Math.PI * 2 + tilt)); return merge(g); }
const reed = () => merge(Array.from({ length: 9 }, (_, i) => { const a = i * 2.4, h = 1.1 + (i % 4) * 0.33; return paint(new G.ConeGeometry(0.035, h, 4), i % 3 ? '#6f8a3e' : '#98a552', { t: [0, h / 2, 0], r: [0.16 + 0.05 * (i % 3), 0, 0] }).rotateY(a).translate(Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22); }));
const lampShell = (glowing) => (glowing ? tint(new G.SphereGeometry(0.2, 26, 18), '#ff7a2a', { s: [1, 1.15, 1] }) : merge([paint(cyl(0.09, 0.09, 0.05, 12), '#7a4a1c', { t: [0, 0.24, 0] }), paint(cyl(0.09, 0.09, 0.05, 12), '#7a4a1c', { t: [0, -0.24, 0] }), paint(cyl(0.012, 0.03, 0.3, 6), '#e2542f', { t: [0, -0.42, 0] }), paint(cyl(0.008, 0.008, 0.3, 4), '#3a2a1c', { t: [0, 0.4, 0] })]));

/* ---------- targets ---------- */
function strawFace() {
  const s = 512, c = Object.assign(document.createElement('canvas'), { width: s, height: s }), x = c.getContext('2d'), rnd = rng(5); x.translate(s / 2, s / 2);
  for (const [k, col] of [[1, '#f1e2b8'], [0.82, '#2a3f8f'], [0.6, '#f1e2b8'], [0.38, '#d8352f'], [0.16, '#ffc93a']]) { x.fillStyle = col; x.beginPath(); x.arc(0, 0, (k * s) / 2, 0, 7); x.fill(); }
  x.globalAlpha = 0.16; for (let i = 0; i < 2600; i++) { const a = rnd() * 7, r = Math.sqrt(rnd()) * 250; x.strokeStyle = i % 2 ? '#3a2408' : '#fff3c8'; x.lineWidth = 1 + rnd(); x.beginPath(); x.arc(0, 0, r, a, a + 0.12 + rnd() * 0.2); x.stroke(); } // coiled straw
  const t = new G.CanvasTexture(c); t.colorSpace = G.SRGBColorSpace; t.anisotropy = 4; return t;
}
const potShape = () => new G.LatheGeometry([[0.001, -0.4], [0.17, -0.39], [0.33, -0.26], [0.42, -0.05], [0.38, 0.16], [0.24, 0.29], [0.2, 0.35], [0.27, 0.43], [0.23, 0.42], [0.17, 0.34]].map(([x, y]) => new G.Vector2(x, y)), 26);
function potGeo() { // fired clay with a painted band
  const g = tint(potShape(), '#b4552d'), p = g.attributes.position, c = g.attributes.color, t = new G.Color(); for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)); t.set('#b4552d').multiplyScalar(0.8 + 0.4 * noise(a * 3, y * 9 + 4)); if (Math.abs(y - 0.03) < 0.13) t.set(Math.sin(a * 13) > 0 ? '#f0d9a4' : '#8d2f22'); c.setXYZ(i, t.r, t.g, t.b); } return g;
}
function lanternGeo() { const g = tint(new G.LatheGeometry([[0.34, -0.62], [0.5, -0.2], [0.56, 0.2], [0.45, 0.55], [0.2, 0.7], [0.001, 0.74]].map(([x, y]) => new G.Vector2(x, y)), 24), '#fff'), p = g.attributes.position, c = g.attributes.color, a = C('#ffd27a'), b = C('#e2421a'), t = new G.Color(); for (let i = 0; i < p.count; i++) { t.copy(a).lerp(b, ss(p.getY(i), -0.6, 0.6)); c.setXYZ(i, t.r, t.g, t.b); } return g; }
function kiteGeo() { // a crescent flute kite
  const s = new G.Shape(); s.moveTo(-1.35, -0.25); s.quadraticCurveTo(0, 1.35, 1.35, -0.25); s.quadraticCurveTo(0, 0.35, -1.35, -0.25); const t = new G.Shape(); t.moveTo(-0.5, 0.05); t.quadraticCurveTo(0, -1.15, 0.5, 0.05); t.quadraticCurveTo(0, 0.25, -0.5, 0.05);
  return merge([paint(new G.ShapeGeometry(s, 14), '#e23b3b'), paint(new G.ShapeGeometry(t, 10), '#ffc93a', { t: [0, 0, 0.01] }), paint(new G.CircleGeometry(0.17, 16), '#1f8f86', { t: [0, 0.32, 0.02] }), paint(cyl(0.05, 0.05, 1.1, 8), '#c99a4c', { r: [0, 0, Math.PI / 2], t: [0, 0.62, 0.04] })]);
}
function carpGeo() { // swims towards +x
  const fin = (pts) => { const s = new G.Shape(); s.moveTo(...pts[0]); for (const p of pts.slice(1)) s.lineTo(...p); return new G.ShapeGeometry(s); }, g = [tint(ball(0.42), '#ff9a1f', { s: [1.65, 0.85, 0.55] }), tint(ball(0.36), '#ffd66b', { s: [1.5, 0.62, 0.5], t: [0.05, -0.1, 0] }), paint(fin([[-0.55, 0], [-1.25, 0.5], [-1.05, 0], [-1.25, -0.5]]), '#ff5a2a'), paint(fin([[0.25, 0.3], [-0.1, 0.72], [-0.45, 0.25]]), '#ff5a2a')];
  for (const s of [-1, 1]) g.push(paint(orb(0.06, 1), '#1b1420', { t: [0.5, 0.08, s * 0.16] }), paint(fin([[0.2, -0.1], [-0.2, -0.5], [-0.1, -0.05]]), '#ff7a2a', { r: [s * 0.5, 0, 0], t: [0, 0, s * 0.18] })); return merge(g);
}
export const arrowGeo = () => { // tip at the origin, shaft towards +z
  const g = [tint(cyl(0.0045, 0.0045, 0.74, 9), '#d9b679', { r: [Math.PI / 2, 0, 0], t: [0, 0, 0.42] }), paint(new G.ConeGeometry(0.013, 0.06, 7), '#cfd6df', { r: [-Math.PI / 2, 0, 0], t: [0, 0, 0.03] }), paint(cyl(0.009, 0.009, 0.02, 7), '#d8352f', { r: [Math.PI / 2, 0, 0], t: [0, 0, 0.62] })];
  for (let i = 0; i < 3; i++) g.push(paint(box(0.0015, 0.032, 0.12), i ? '#fff4dc' : '#ff5a36', { t: [0, 0.02, 0.71] }).rotateZ((i * Math.PI * 2) / 3)); return merge(g);
};

const M4 = new G.Matrix4(), P = new G.Vector3(), Q = new G.Quaternion(), S3 = new G.Vector3(), E = new G.Euler(), tmp = new G.Color();
export class Valley {
  constructor(scene, cam) {
    this.scene = scene; this.t = 0; const rnd = rng(11), add = (o) => (scene.add(o), o), inst = (g, m, list) => { const o = new G.InstancedMesh(g, m, list.length); list.forEach(([x, y, z, sx, sy, sz, ry = 0], i) => o.setMatrixAt(i, M4.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, ry, 0)), S3.set(sx, sy, sz)))); return add(o); };
    scene.fog = new G.FogExp2('#ffcf8f', 0.0021);
    this.sky = add(new G.Mesh(new G.SphereGeometry(2200, 32, 20), new G.ShaderMaterial({ ...SKY, side: G.BackSide, depthWrite: false, uniforms: { zen: { value: C('#000') }, hor: { value: C('#000') }, sunC: { value: C('#000') }, sunD: { value: new G.Vector3() }, moonD: { value: new G.Vector3(0.42, 0.36, -0.8).normalize() }, night: { value: 0 }, time: { value: 0 } } }))); this.sky.frustumCulled = false; this.sky.renderOrder = -2;
    this.sun = add(new G.DirectionalLight('#fff', 4)); this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024); Object.assign(this.sun.shadow.camera, { left: -22, right: 22, top: 18, bottom: -18, near: 1, far: 120 }); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.04; add(this.sun.target).position.set(0, 0, -16);
    this.hemi = add(new G.HemisphereLight('#fff', '#555', 1)); this.front = add(new G.DirectionalLight('#ffe2bd', 1.3)); this.front.position.set(3, 7, 10); // the sun is behind the targets: light bounced off the shore keeps their faces readable
    this.lamps = [-1, 1].map((s) => { const l = add(new G.PointLight('#ff9a4a', 0, 16, 1.7)); l.position.set(s * 2.05, 3.3, -2.5); return l; });

    this.water = add(new Reflector(new G.PlaneGeometry(4200, 4200), { shader: WATER, textureWidth: 768, textureHeight: 432, multisample: 0, clipBias: 0.003 })); this.water.rotation.x = -Math.PI / 2; this.water.getReflectionCamera(cam).layers.set(0); this.wu = this.water.material.uniforms; this.ripI = 0;
    // peaks: a loose ring around the valley, with a gap where the sun goes down
    const lists = [[], [], [], []]; for (let i = 0; i < 62; i++) { const a = -Math.PI / 2 + (i / 62 - 0.5) * 4.4 + 0.05 * rnd(), d = 95 + 560 * ((i * 0.618) % 1) ** 1.3, x = Math.cos(a) * d, z = Math.sin(a) * d, gap = Math.abs(x / -z + 0.36) < 0.16 && z < 0; if (gap && d < 480) continue; const h = (22 + 46 * rnd()) * (0.75 + d / 420), w = h * (0.34 + 0.3 * rnd()); lists[i % 4].push([x, -1, z, w, h, w * (0.8 + 0.5 * rnd()), rnd() * 6.3]); }
    const km = karstMaterial(); lists.forEach((l, i) => inst(karst(i + 1), km, l));
    const homes = [[-34, -52, 0.5], [-41, -47, 0.8], [36, -58, -0.5], [44, -52, -0.7], [29, -66, -0.2]].map(([x, z, r]) => [x, 0, z, 1.15, 1.15, 1.15, r]); inst(hut(), solid(), homes); inst(windows(), (this.windowMat = glow(1)), homes);
    const pads = [], blooms = [], reeds = []; for (let i = 0; i < 150; i++) { const s = rnd() < 0.5 ? -1 : 1, z = -3 - 34 * rnd(), x = s * (2.6 + 0.34 * -z * rnd() + 9 * rnd() * rnd()), r = 0.35 + 0.5 * rnd(); pads.push([x, 0.02 + rnd() * 0.01, z, r, 1, r, rnd() * 6]); if (i % 6 === 0) blooms.push([x + 0.3, 0.05, z, 1.1, 1.1, 1.1, rnd() * 6]); }
    for (let i = 0; i < 46; i++) { const s = i % 2 ? -1 : 1; reeds.push([s * (6 + 13 * rnd()), -0.1, -5 - 40 * rnd(), 1.1, 1 + 0.6 * rnd(), 1.1, rnd() * 6]); } const pm = solid(); pm.side = G.DoubleSide; inst(lily(), pm, pads).receiveShadow = true; inst(lotus(), pm, blooms); inst(reed(), pm, reeds);

    const wood = []; for (let i = 0; i < 13; i++) wood.push(paint(box(5, 0.09, 0.3), ['#8a6140', '#7a5436', '#966c48'][i % 3], { t: [(noise(i, 3) - 0.5) * 0.16, 0.86, 1.9 - i * 0.33] })); // the deck
    for (const s of [-1, 1]) { wood.push(tint(cyl(0.055, 0.065, 4.2, 14), '#a88a4a', { t: [s * 2.05, 1.7, -2.05] })); for (const y of [1.2, 2.1, 3.0]) wood.push(tint(cyl(0.062, 0.062, 0.03, 9), '#6d5526', { t: [s * 2.05, y, -2.05] })); wood.push(paint(cyl(0.03, 0.035, 0.9, 7), '#a88a4a', { r: [Math.PI / 2, 0, 0], t: [s * 2.05, 3.74, -2.35] }), paint(cyl(0.07, 0.08, 1.6, 8), '#5a3f28', { t: [s * 1.5, 0.1, -1.6] })); }
    const deck = add(new G.Mesh(merge(wood), solid())); deck.castShadow = deck.receiveShadow = true;
    const hang = [-1, 1].map((s) => [s * 2.05, 3.2, -2.75, 1, 1, 1, 0]); inst(lampShell(false), solid(), hang); inst(lampShell(true), (this.lampMat = glow(1)), hang);
    const poles = []; for (const [x, z] of FRAMES) { for (const s of [-1, 1]) for (const b of [-1, 1]) poles.push(paint(cyl(0.06, 0.08, HOOK + 1.6, 8), '#b09450', { t: [0, HOOK / 2 - 0.5, 0], r: [b * 0.14, 0, 0] }).translate(x + s * 2.6, 0, z)); poles.push(paint(cyl(0.065, 0.065, 5.9, 8), '#bd9f58', { r: [0, 0, Math.PI / 2], t: [x, HOOK + 0.04, z] })); for (const dx of [-1.7, 0, 1.7]) poles.push(paint(cyl(0.09, 0.09, 0.1, 8), '#d8352f', { r: [0, 0, Math.PI / 2], t: [x + dx, HOOK + 0.04, z] })); }
    add(new G.Mesh(merge(poles), solid())).castShadow = true;

    this.far = Array.from({ length: 46 }, () => ({ x: -150 + 300 * rnd(), z: -90 - 160 * rnd(), v: 0.6 + rnd(), o: rnd() * 90, s: 1.2 + rnd() })); this.farMesh = add(new G.InstancedMesh(lanternGeo(), (this.farMat = glow(1.6)), this.far.length)); this.farMesh.frustumCulled = false; this.farMat.fog = false; // other people's lanterns, rising at dusk
    // shared by every target of a kind
    const flat = solid(); flat.side = G.DoubleSide; const flame = new G.MeshBasicMaterial({ vertexColors: true, side: G.DoubleSide, color: C('#fff').multiplyScalar(1.7) }), gold = new G.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.25, emissive: '#ff7a10', emissiveIntensity: 0.5, side: G.DoubleSide });
    const legs = merge([paint(cyl(0.85, 0.85, 0.24, 36), '#c99f55', { r: [Math.PI / 2, 0, 0], t: [0, 0, -0.13] }), paint(new G.TorusGeometry(0.85, 0.045, 8, 40), '#8a5f2a', {}), ...[-1, 1].map((s) => paint(cyl(0.045, 0.055, 2.9, 7), '#8f7238', { r: [0, 0, s * 0.2], t: [s * 0.52, -0.75, -0.3] })), ...[-2, -1, 0, 1, 2].map((i) => paint(cyl(0.12, 0.12, 2.6, 8), i % 2 ? '#a58a48' : '#8f7538', { r: [Math.PI / 2, 0, 0], t: [i * 0.25, -1.95, -0.1] }))]);
    const face = new G.MeshStandardMaterial({ map: strawFace(), roughness: 0.95 }), pot = potGeo(), rope = paint(cyl(0.014, 0.014, ROPE - 0.35, 5), '#6b5230', { t: [0, (ROPE - 0.35) / 2 + 0.36, 0] }), net = paint(new G.TorusGeometry(0.4, 0.015, 6, 24), '#e8d5a0', { r: [Math.PI / 2, 0, 0] }), potAll = merge([pot, rope, net]), kite = kiteGeo(), carp = carpGeo(), lan = lanternGeo(), tail = paint(box(0.24, 0.1, 0.01), '#ffc93a'), base = solid();
    const mesh = (g, m, shadow = true) => { const o = new G.Mesh(g, m); o.castShadow = shadow; return o; };
    this.make = {
      straw: () => { const g = new G.Group(), f = mesh(new G.CircleGeometry(0.83, 40), face, false); f.receiveShadow = true; g.add(mesh(legs, base), f); return g; }, pot: () => mesh(potAll, flat), lantern: () => mesh(lan, flame, false), carp: () => mesh(carp, gold),
      kite: () => { const g = new G.Group(); g.add(mesh(kite, flat)); g.tail = Array.from({ length: 7 }, () => { const b = mesh(tail, flat, false); g.add(b); return b; }); return g; } };
    this.nS = 220; this.shards = add(new G.InstancedMesh(new G.TetrahedronGeometry(0.13, 0).scale(1, 1, 0.3), new G.MeshStandardMaterial({ roughness: 0.8, side: G.DoubleSide }), this.nS)); this.shards.frustumCulled = false; this.sI = 0; this.sh = Array.from({ length: this.nS }, () => ({ p: new G.Vector3(0, -50, 0), v: new G.Vector3(), r: new G.Vector3(), w: new G.Vector3(), s: 0 })); this.sh.forEach((_, i) => this.shards.setColorAt(i, tmp.set('#fff')));
    this.look(0);
  }

  look(p) { // 0 = golden evening, 1 = night
    let i = 0; while (i < LOOK.length - 2 && p > LOOK[i + 1].p) i++; const a = LOOK[i], b = LOOK[i + 1], k = clamp((p - a.p) / (b.p - a.p), 0, 1), m = (c, out) => out.copy(a[c]).lerp(b[c], k), f = (c) => lerp(a[c], b[c], k), u = this.sky.material.uniforms, night = (this.night = f('night'));
    m('zen', u.zen.value); m('hor', u.hor.value); m('sun', u.sunC.value); u.night.value = night; u.sunD.value.set(-0.34, f('el'), -0.92).normalize();
    this.scene.fog.color.copy(u.hor.value); this.wu.hor.value.copy(u.hor.value); this.wu.sunC.value.copy(night > 0.5 ? tmp.set('#7f9be0') : u.sunC.value); this.wu.sunD.value.copy(night > 0.5 ? u.moonD.value : u.sunD.value); this.wu.dens.value = this.scene.fog.density; this.wu.deep.value.set('#0f4a4c').lerp(tmp.set('#061a33'), night);
    m('sun', this.sun.color); this.sun.intensity = f('sunI'); if (night > 0.5) this.sun.position.set(18, 26, -40); else this.sun.position.set(-20, Math.max(9, 60 * f('el') + 6), -58); // shadows stay readable when the sun is on the water line
    m('hemi', this.hemi.color); m('gnd', this.hemi.groundColor); this.hemi.intensity = f('amb'); this.front.intensity = lerp(1.7, 0.75, night); this.front.color.set('#ffe0b5').lerp(tmp.set('#a9bfff'), night);
    for (const l of this.lamps) l.intensity = 2 + 16 * night; this.lampMat.color.setScalar(0.9 + 2.2 * night); this.windowMat.color.setScalar(0.35 + 2 * night); this.farMesh.visible = night > 0.05;
  }

  update(dt, p) {
    this.t += dt; const t = this.t; this.look(p); this.sky.material.uniforms.time.value = this.wu.time.value = t;
    if (this.farMesh.visible) { this.far.forEach((l, i) => { const y = ((l.v * t + l.o) % 90) - 1; this.farMesh.setMatrixAt(i, M4.compose(P.set(l.x + 3 * Math.sin(t * 0.15 + l.o), y, l.z), Q.identity(), S3.setScalar(l.s * clamp(this.night * 2, 0, 1) * ss(y, 90, 60)))); }); this.farMesh.instanceMatrix.needsUpdate = true; }
    for (const [i, s] of this.sh.entries()) { if (s.p.y < -40) continue; s.v.y -= 9.8 * dt; s.p.addScaledVector(s.v, dt); s.r.addScaledVector(s.w, dt); if (s.p.y < -0.1) { if (!s.wet) { s.wet = true; if (i % 5 === 0) this.ripple(s.p.x, s.p.z, 0.12); } s.p.y = -50; } this.shards.setMatrixAt(i, M4.compose(s.p, Q.setFromEuler(E.setFromVector3(s.r)), S3.setScalar(s.s))); } this.shards.instanceMatrix.needsUpdate = true;
  }
  ripple(x, z, a = 0.3) { this.wu.rip.value[this.ripI].set(x, z, this.t, a); this.ripI = (this.ripI + 1) % 8; }
  burst(p, colors, n = 26, push = 4) {
    const r = () => (Math.random() - 0.5) * 2; for (let k = 0; k < n; k++) { const i = this.sI; this.sI = (i + 1) % this.nS; const s = this.sh[i]; s.p.set(p[0] + r() * 0.3, p[1] + r() * 0.3, p[2] + r() * 0.3); s.v.set(r() * push, 1.5 + r() * push * 0.7, r() * push * 0.6 - 2); s.r.set(r() * 3, r() * 3, 0); s.w.set(r() * 14, r() * 14, r() * 14); s.s = 0.5 + Math.random() * 1.3; s.wet = false; this.shards.setColorAt(i, tmp.set(colors[k % colors.length])); } this.shards.instanceColor.needsUpdate = true;
  }

  // Puts a target's model where its formula says it is.
  pose(T, o, now) {
    const p = T.at(now); o.position.set(...p);
    if (T.k === 'pot') o.rotation.z = T.swing(now), o.rotation.y = 0; // the rope's hook sits ROPE above the pot
    if (T.k === 'lantern') { o.rotation.set(0.06 * Math.sin(now * 1.3 + T.id), now * 0.25 + T.id, 0.08 * Math.sin(now + T.id)); }
    if (T.k === 'kite') { o.rotation.set(-0.25, 0, 0.16 * Math.sin(now * 1.7 + T.id) - T.dir * 0.12); o.tail.forEach((b, i) => { b.position.set(0.16 * i * Math.sin(now * 3 - i * 0.7) - T.dir * 0.12 * i, -0.75 - i * 0.27, 0); b.rotation.z = 0.7 * Math.sin(now * 3 - i * 0.7); }); o.scale.setScalar(1.35); }
    if (T.k === 'carp') { const q = T.at(now + 0.03), dx = q[0] - p[0], dy = q[1] - p[1]; o.rotation.set(0, dx < 0 ? Math.PI : 0, Math.atan2(dy, Math.abs(dx))); o.visible = now - T.born > 0.95; }
  }
}
