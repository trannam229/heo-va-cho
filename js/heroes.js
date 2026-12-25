// Four original heroes; the player picks one.
// Mận: a plum-grey Ỉ piglet in a mustard beanie and teal down jacket, trailing a brocade scarf.
// Cộc: a brindle H'Mông bobtail dog, captain of the mountain rescue, orange jacket and pack.
// Đôn: a young elephant from Buôn Đôn, violet jacket, Ê Đê brocade headband, a trunk that dances along.
// Trăng: a moon bear (gấu ngựa), berry jacket carrying the pale crescent this species wears on its chest.
import * as THREE from 'three';
import { clamp } from './pose.js';
const { damp, lerp, smoothstep: ss } = THREE.MathUtils, V3 = THREE.Vector3;

/* ---------- organic shapes: ellipsoids melted together, found by marching outwards from the centre ---------- */
function blob(parts, k = 0.08, paint, W = 56, H = 40) {
  const f = (x, y, z) => { let d = 9; for (const [cx, cy, cz, rx, ry, rz] of parts) {
    const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz, l = Math.hypot(px, py, pz), e = (l - 1) * Math.min(rx, ry, rz), h = clamp(0.5 + (0.5 * (e - d)) / k, 0, 1); d = lerp(e, d, h) - k * h * (1 - h); } return d; };
  const g = new THREE.SphereGeometry(1, W, H), P = g.attributes.position, N = g.attributes.normal, C = new Float32Array(P.count * 3), c = new THREE.Color(), n = new V3();
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i); let t = 1.2; for (let s = 0; s < 70; s++) { if (f(x * t, y * t, z * t) < 0) break; t -= 0.016; } let a = t, b = t + 0.016; for (let s = 0; s < 6; s++) { const m = (a + b) / 2; f(x * m, y * m, z * m) < 0 ? (a = m) : (b = m); }
    const X = x * a, Y = y * a, Z = z * a, e = 0.004; P.setXYZ(i, X, Y, Z); n.set(f(X + e, Y, Z) - f(X - e, Y, Z), f(X, Y + e, Z) - f(X, Y - e, Z), f(X, Y, Z + e) - f(X, Y, Z - e)).normalize(); N.setXYZ(i, n.x, n.y, n.z);
    c.set(paint(X, Y, Z, n)); C.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); return g;
}
const mixC = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), clamp(k, 0, 1));

/* ---------- materials ---------- */
const HASH = 'float h3(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); } float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }';
const RIM = 'outgoingLight += pow(1.-saturate(dot(normalize(vViewPosition),normal)),3.)*.55*(diffuseColor.rgb+.06)*reflectedLight.indirectDiffuse*3.;';
function cloth(color, o = {}) { // fine weave so jackets do not look like plastic
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.62, ...o });
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vB; ${HASH}`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec3 q=vB*vec3(26.,16.,26.); float a=n3(q); normal=normalize(normal+(vec3(n3(q+vec3(.4,0.,0.)),n3(q+vec3(0.,.4,0.)),n3(q+vec3(0.,0.,.4)))-a)*.55); }').replace('#include <opaque_fragment>', RIM + '\n#include <opaque_fragment>'); };
  return m;
}
const SHELLS = 16;
function furMat(len, stripes, shell, skin = len < 0.015) { // strands are cells of 3D noise, thinned out from shell to shell
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vB; varying float vS;')
      .replace('#include <begin_vertex>', shell ? `#include <begin_vertex>\nvB=position; vS=float(gl_InstanceID+1)/${SHELLS}.; transformed+=normal*${len.toFixed(3)}*vS+vec3(0.,-.35,.5)*${len.toFixed(3)}*vS*vS;` : '#include <begin_vertex>\nvB=position; vS=0.;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vB; varying float vS; ${HASH}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${shell ? 'vec3 q=vB*92.; vec3 id=floor(q); float r=h3(id); if(r<vS*.93 || length(fract(q)-.5)>.78-.5*vS) discard;' : ''}
        ${stripes ? 'float st=smoothstep(.5,.62,n3(vec3(vB.x*5.,vB.y*15.+n3(vB*7.)*4.,vB.z*7.))); diffuseColor.rgb*=mix(1.,.3,st*smoothstep(.75,.35,diffuseColor.b));' : ''}
        diffuseColor.rgb*=mix(${skin ? '.92,1.12' : '.6,1.25'},vS)*(.88+.24*n3(vB*${skin ? '9' : '30'}.));`).replace('#include <opaque_fragment>', RIM + '\n#include <opaque_fragment>');
  };
  return m;
}
function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
const brocade = (base) => canvas(128, 512, (x, w, h) => { x.fillStyle = base; x.fillRect(0, 0, w, h); const P = ['#e6335a', '#ffc52e', '#ffffff', '#26306e'];
  for (let y = 0, r = 0; y < h; y += 32, r++) { x.fillStyle = P[r % 4]; if (r % 3 === 2) x.fillRect(0, y + 10, w, 7); else for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(i * 32, y + 28); x.lineTo(i * 32 + 16, y + 4); x.lineTo(i * 32 + 32, y + 28); x.fill(); } } });
const ribs = () => { const t = canvas(256, 32, (x) => { for (let i = 0; i < 32; i++) { const g = x.createLinearGradient(i * 8, 0, i * 8 + 8, 0); g.addColorStop(0, '#222'); g.addColorStop(0.5, '#fff'); g.addColorStop(1, '#222'); x.fillStyle = g; x.fillRect(i * 8, 0, 8, 32); } }); t.colorSpace = THREE.NoColorSpace; return t; };
const badge = () => canvas(128, 128, (x) => { x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill(); x.translate(64, 64); x.strokeStyle = '#ff6a1a'; x.lineWidth = 9; x.lineCap = 'round'; for (let i = 0; i < 6; i++) { x.rotate(Math.PI / 3); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -44); x.moveTo(-13, -40); x.lineTo(0, -26); x.lineTo(13, -40); x.stroke(); } });

/* ---------- building blocks ---------- */
const SPH = new THREE.SphereGeometry(1, 28, 20);
function add(parent, geo, mat, p = [0, 0, 0], s = 1, r) { const m = new THREE.Mesh(geo, mat); m.position.set(...p); Array.isArray(s) ? m.scale.set(...s) : m.scale.setScalar(s); if (r) m.rotation.set(...r); m.castShadow = m.receiveShadow = true; parent.add(m); return m; }
const group = (parent, p = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(...p); parent.add(g); return g; };
function furry(parent, geo, len, stripes, p) { const g = group(parent, p); add(g, geo, furMat(len, stripes, false)); const m = new THREE.InstancedMesh(geo, furMat(len, stripes, true), SHELLS), I = new THREE.Matrix4(); for (let i = 0; i < SHELLS; i++) m.setMatrixAt(i, I); m.receiveShadow = true; m.frustumCulled = false; m.name = 'shell'; g.add(m); return g; }
// a down-filled tube: profile radii along its length with stitched bulges
function puffy(profile, len, tubes, puff = 0.02) { const pts = [], n = tubes * 9; for (let i = 0; i <= n; i++) { const t = i / n, x = t * (profile.length - 1), j = Math.min(profile.length - 2, Math.floor(x)); pts.push(new THREE.Vector2(Math.max(0.001, lerp(profile[j], profile[j + 1], ss(x - j, 0, 1)) + puff * (Math.sqrt(Math.abs(Math.sin(t * tubes * Math.PI))) - 0.6)), -t * len)); }
  const g = new THREE.LatheGeometry(pts.reverse(), 30); return g; }
const UP = new V3(0, -1, 0), dir = new V3(), GRIP = new THREE.Quaternion();
const span = (m, a, b) => { m.position.copy(a); m.quaternion.setFromUnitVectors(UP, dir.copy(b).sub(a).normalize()); };

const STOUT = { prof: [0.1, 0.2, 0.3, 0.37, 0.41, 0.4, 0.36], h: 0.62, fat: 1.18, stout: true };
const KIND = {
  man: { ...STOUT, name: 'Bé Mận', jacket: '#0f8f8c', jacket2: '#0b6b70', pants: '#2b2f5e', glove: '#e0a21d', boot: '#dfe4ee', sheet: '#c42a4e', scarf: '#17a398', lens: '#ff7a4a', iris: '#5a3a22', nose: '#d98f94', go: [0.255, -0.205, 0.42], eye: [0.105, 0.045, -0.258, 0.052] },
  coc: { prof: [0.09, 0.2, 0.275, 0.3, 0.29, 0.275, 0.27], h: 0.68, fat: 1, stout: false, name: 'Đội trưởng Cộc', jacket: '#f25a12', jacket2: '#26306e', pants: '#23262f', glove: '#1d2230', boot: '#f3b51f', sheet: '#e9a51c', scarf: '#26306e', lens: '#3fa9ff', iris: '#7a4a16', nose: '#17131a', go: [0.155, -0.155, 0.75], eye: [0.085, 0.045, -0.2, 0.046] },
  voi: { ...STOUT, fat: 1.3, name: 'Voi Đôn', jacket: '#6a4fc0', jacket2: '#43308c', pants: '#2c3a55', glove: '#ffc52e', boot: '#e9e2f5', sheet: '#5b3fb5', scarf: '#c42a4e', lens: '#35d0a5', iris: '#6b4426', nose: '#8d97a8', go: [0.245, -0.2, 0.5], eye: [0.135, 0.035, -0.232, 0.046] },
  gau: { ...STOUT, name: 'Gấu Trăng', jacket: '#b8264f', jacket2: '#7c1838', pants: '#2a2f3d', glove: '#f3e6c4', boot: '#e8c27a', sheet: '#2f7fc4', scarf: '#e0a21d', lens: '#ffc52e', iris: '#8a5320', nose: '#17131a', go: [0.2, -0.175, 0.6], eye: [0.098, 0.035, -0.222, 0.044] },
};
export class Hero {
  constructor(kind, env) {
    const Q = KIND[kind], pig = kind === 'man', stout = Q.stout; this.kind = kind; this.name = Q.name;
    this.root = new THREE.Group(); this.spin = group(this.root, [0, 0.95, 0]); const rig = (this.rig = group(this.spin, [0, -0.95, 0]));
    const jacket = cloth(Q.jacket), jacket2 = cloth(Q.jacket2), pants = cloth(Q.pants, { roughness: 0.75 }), glove = cloth(Q.glove), dark = new THREE.MeshStandardMaterial({ color: '#17141c', roughness: 0.35 });
    const shell = new THREE.MeshStandardMaterial({ color: Q.boot, roughness: 0.25, envMap: env, envMapIntensity: 0.5 }), metal = new THREE.MeshStandardMaterial({ color: '#c9d0da', roughness: 0.25, metalness: 0.9, envMap: env }), refl = new THREE.MeshStandardMaterial({ color: '#e9edf2', roughness: 0.35, emissive: '#8d95a0', emissiveIntensity: 0.25 });
    const topSheet = new THREE.MeshStandardMaterial({ map: brocade(Q.sheet), roughness: 0.28, envMap: env, envMapIntensity: 0.6 });

    // skis with a real shovel, waist and turned-up tip
    const sk = new THREE.PlaneGeometry(1, 1, 2, 40).rotateX(-Math.PI / 2), sp = sk.attributes.position; const bottom = [];
    for (let i = 0; i < sp.count; i++) { const t = 0.5 - sp.getZ(i), w = 0.052 + 0.02 * (2 * t - 1) ** 2, tip = t > 0.94 ? Math.sqrt(Math.max(0, 1 - ((t - 0.94) / 0.06) ** 2)) : 1; sp.setXYZ(i, sp.getX(i) * 2 * w * tip, 0.022 + 0.24 * ss(t, 0.82, 1.06) ** 1.6 + 0.05 * ss(0.06 - t, 0, 0.06), 0.82 - t * 1.95); } sk.computeVertexNormals(); topSheet.side = THREE.DoubleSide;
    this.feet = [-1, 1].map((s) => { const g = group(rig, [s * 0.15, 0, 0]); add(g, sk, topSheet); add(g, new THREE.BoxGeometry(0.075, 0.035, 0.34), dark, [0, 0.045, 0.02]);
      const b = add(g, blob([[0, 0, 0.02, 0.085, 0.09, 0.13], [0, -0.02, -0.1, 0.075, 0.065, 0.1], [0, 0.12, 0.05, 0.08, 0.13, 0.085]], 0.05, () => '#ffffff', 24, 18), shell, [0, 0.14, 0]); for (const y of [-0.01, 0.07, 0.14]) add(g, new THREE.TorusGeometry(0.083, 0.011, 6, 20), dark, [0, 0.15 + y, 0.02], [1, 1.25, 1], [Math.PI / 2 - 0.25, 0, 0]); return g; });
    this.L = 0.4; const fat = Q.fat;
    this.legs = [-1, 1].map(() => ({ up: add(rig, puffy([0.135 * fat, 0.14 * fat, 0.12 * fat, 0.105 * fat], this.L + 0.05, 1, 0.012), pants), lo: add(rig, puffy([0.105 * fat, 0.115 * fat, 0.105 * fat, 0.12 * fat], this.L, 1, 0.012), pants), knee: add(rig, SPH, pants, [0, 0, 0], 0.112 * fat) }));

    const T = (this.torso = group(rig)); // origin at the hips, spine up
    this.h = Q.h; add(T, puffy(Q.prof, this.h + 0.06, stout ? 6 : 7, 0.03), jacket, [0, this.h, 0], [1, 1, stout ? 0.95 : 0.8]); add(T, SPH, pants, [0, 0, 0.01], stout ? [0.34, 0.2, 0.32] : [0.25, 0.18, 0.21]);
    add(T, new THREE.TorusGeometry(stout ? 0.17 : 0.14, 0.065, 12, 28), jacket2, [0, this.h - 0.01, 0], [1, 1, 1.5], [Math.PI / 2, 0, 0]);
    add(T, puffy(stout ? [0.38, 0.41, 0.4] : [0.285, 0.29, 0.28], 0.11, 1, 0.02), jacket2, [0, 0.13, 0], [1.02, 1, stout ? 0.97 : 0.82]);
    if (pig) { const c = new THREE.CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => new V3(Math.cos(i * 0.62) * (0.075 - i * 0.0015), Math.sin(i * 0.62) * (0.075 - i * 0.0015), i * 0.0105))); this.tail = group(T, [0, 0.2, 0.36]); add(this.tail, new THREE.TubeGeometry(c, 70, 0.02, 8), new THREE.MeshStandardMaterial({ color: '#8d6472', roughness: 0.7 })); }
    else if (kind === 'voi') { this.tail = group(T, [0, 0.14, 0.36]); add(this.tail, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0, -0.06, 0.09], [0, -0.2, 0.12], [0, -0.32, 0.1]].map((q) => new V3(...q))), 20, 0.018, 8), new THREE.MeshStandardMaterial({ color: '#7f8a9c', roughness: 0.8 })); furry(this.tail, blob([[0, 0, 0, 0.032, 0.055, 0.032]], 0.02, () => '#4a4652', 16, 12), 0.03, false, [0, -0.34, 0.1]); }
    else if (kind === 'gau') { this.tail = furry(T, blob([[0, 0, 0, 0.075, 0.07, 0.07]], 0.02, () => '#3b3139', 20, 14), 0.045, false, [0, 0.1, 0.37]);
      add(T, new THREE.TorusGeometry(0.2, 0.05, 10, 40, 2.5), new THREE.MeshStandardMaterial({ color: '#fff0cf', roughness: 0.8 }), [0, 0.5, -0.355], [1, 1, 0.9], [0.1, 0, Math.PI + 0.32]); }
    else {
      for (const y of [0.24, 0.44]) add(T, new THREE.TorusGeometry(0.307 - y * 0.03, 0.014, 6, 40), refl, [0, y, 0], [1, 0.8, 1.7], [Math.PI / 2, 0, 0]);
      const pk = group(T, [0, 0.38, 0.29]); add(pk, blob([[0, 0, 0, 0.2, 0.25, 0.11], [0, -0.1, 0.06, 0.16, 0.11, 0.08]], 0.05, () => '#ffffff', 32, 24), jacket2); add(pk, puffy([0.04, 0.075, 0.075, 0.04], 0.4, 1), cloth('#c9302c'), [-0.2, 0.25, 0], 1, [0, 0, Math.PI / 2]);
      add(pk, new THREE.CircleGeometry(0.085, 32), new THREE.MeshStandardMaterial({ map: badge(), transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }), [0, 0.05, 0.114]); for (const s of [-1, 1]) add(T, new THREE.TorusGeometry(0.17, 0.022, 8, 24, 3.4), jacket2, [s * 0.15, 0.42, 0], [1, 1.25, 1], [0, Math.PI / 2, 0]);
      this.tail = furry(T, blob([[0, 0, 0, 0.06, 0.06, 0.09]], 0.02, () => '#8a5a30', 20, 14), 0.045, true, [0, 0.08, 0.25]);
    }

    this.arms = [-1, 1].map((s) => { const a = group(T, [s * (stout ? 0.27 : 0.235), this.h - 0.1, 0]), U = 0.29; add(a, SPH, jacket, [0, 0, 0], 0.115 * fat); add(a, puffy([0.11, 0.115, 0.1, 0.09].map((r) => r * fat), U + 0.03, 3, 0.02), jacket);
      const e = group(a, [0, -U, 0]); add(e, SPH, jacket, [0, 0, 0], 0.09 * fat); add(e, puffy([0.09, 0.095, 0.085, 0.07].map((r) => r * fat), U, 3, 0.018), jacket); add(e, puffy([0.075, 0.085, 0.08], 0.09, 1, 0.012), glove, [0, -U + 0.05, 0]); add(e, blob([[0, 0, 0, 0.075, 0.09, 0.065], [s * -0.05, 0.01, -0.04, 0.03, 0.055, 0.03]], 0.03, () => '#ffffff', 22, 16), glove, [0, -U - 0.07, 0]);
      const p = (this.poles ??= [])[(s + 1) / 2] = group(e, [0, -U - 0.08, 0]); add(p, new THREE.CylinderGeometry(0.009, 0.007, 1.1, 8), metal, [0, -0.45, 0]); add(p, new THREE.CylinderGeometry(0.018, 0.018, 0.15, 8), dark); add(p, new THREE.CylinderGeometry(0.05, 0.05, 0.012, 14), glove, [0, -0.93, 0]); return { a, e }; });

    const H = (this.head = group(T, [0, this.h + 0.28, -0.03])), nose = new THREE.MeshStandardMaterial({ color: Q.nose, roughness: pig ? 0.6 : 0.18, envMap: env, envMapIntensity: pig ? 0.1 : 0.35 });
    H.scale.setScalar(1.16);
    if (pig) {
      furry(H, blob([[0, 0.02, 0.02, 0.275, 0.26, 0.27], [0, -0.1, -0.2, 0.115, 0.095, 0.18], [0, -0.115, -0.31, 0.092, 0.076, 0.05], [0.15, -0.1, -0.05, 0.14, 0.14, 0.15], [-0.15, -0.1, -0.05, 0.14, 0.14, 0.15], [0, -0.19, -0.13, 0.12, 0.07, 0.14]], 0.07,
        (x, y, z) => mixC('#8b6b80', '#d9a3a4', ss(-z, 0.2, 0.3) + ss(-y, 0.1, 0.22) * 0.75 + ss(0.075 - Math.hypot(Math.abs(x) - 0.2, y + 0.09), 0, 0.05) * 0.6)), 0.011, false);
      add(H, blob([[0, 0, 0, 0.09, 0.072, 0.02], [0, 0.025, 0, 0.076, 0.058, 0.018]], 0.02, () => '#ffffff', 40, 20), nose, [0, -0.115, -0.365]); for (const s of [-1, 1]) add(H, SPH, dark, [s * 0.033, -0.113, -0.384], [0.015, 0.026, 0.007], [0, 0, s * 0.2]);
      add(H, new THREE.TorusGeometry(0.1, 0.007, 6, 24, 2), dark, [0, -0.135, -0.235], 1, [0.6, 0, Math.PI + 0.57]);
      this.ears = [-1, 1].map((s) => { const e = group(H, [s * 0.215, 0.13, -0.05]); furry(e, blob([[s * 0.07, 0.03, -0.01, 0.115, 0.07, 0.03], [s * 0.14, -0.04, -0.07, 0.085, 0.09, 0.028], [s * 0.17, -0.13, -0.12, 0.035, 0.07, 0.022]], 0.06, (x, y, z, n) => mixC('#8b6b80', '#d38f95', ss(-n.z, 0.35, 0.8)), 30, 24), 0.009, false); return e; });
      const wool = new THREE.MeshStandardMaterial({ color: '#dc9c1a', roughness: 1, bumpMap: ribs(), bumpScale: 5 }), hat = blob([[0, 0.1, 0.04, 0.275, 0.25, 0.265], [0, 0.26, 0.06, 0.15, 0.12, 0.15]], 0.1, () => '#ffffff'); wool.bumpMap.repeat.set(3, 1); add(H, hat, wool, [0, 0.055, 0.01]);
      add(H, new THREE.TorusGeometry(0.262, 0.048, 12, 60), wool, [0, 0.16, 0.045], [1, 1, 1.15], [Math.PI / 2 - 0.22, 0, 0]); furry(H, blob([[0, 0, 0, 0.075, 0.075, 0.075]], 0.02, () => '#fff4dc', 24, 18), 0.06, false, [0, 0.46, 0.09]);
    } else if (kind === 'voi') {
      const grey = '#8f9bb0', pink = '#d9a0a8', hide = new THREE.MeshStandardMaterial({ color: grey, roughness: 0.75 });
      furry(H, blob([[0, 0.02, 0.02, 0.265, 0.25, 0.255], [0.085, 0.15, -0.03, 0.15, 0.14, 0.16], [-0.085, 0.15, -0.03, 0.15, 0.14, 0.16], [0.13, -0.1, -0.07, 0.125, 0.125, 0.14], [-0.13, -0.1, -0.07, 0.125, 0.125, 0.14], [0, -0.05, -0.2, 0.115, 0.115, 0.11], [0, -0.2, -0.1, 0.1, 0.06, 0.1]], 0.08,
        (x, y, z) => mixC(grey, pink, ss(0.07 - Math.hypot(Math.abs(x) - 0.2, y + 0.1), 0, 0.05) * 0.7 + ss(-y, 0.17, 0.24) * 0.5)), 0.008, false);
      // the trunk: a chain of rounded links, each turning a little more than the last
      this.trunk = []; let link = group(H, [0, -0.05, -0.255]); for (let i = 0; i < 8; i++) { const R = 0.092 - i * 0.0065; add(link, SPH, hide, [0, 0, 0], [R, R * 0.98, R]); add(link, new THREE.CylinderGeometry(R, R - 0.0065, 0.062, 22, 1, true), hide, [0, -0.031, 0]); add(link, new THREE.TorusGeometry(R - 0.004, 0.006, 6, 24), hide, [0, -0.03, 0], 1, [Math.PI / 2, 0, 0]); this.trunk.push(link); link = group(link, [0, -0.062, 0]); }
      add(this.trunk[7], SPH, new THREE.MeshStandardMaterial({ color: pink, roughness: 0.7 }), [0, -0.034, 0], [0.037, 0.02, 0.037]);
      for (const s of [-1, 1]) add(H, new THREE.CapsuleGeometry(0.02, 0.075, 6, 14), new THREE.MeshStandardMaterial({ color: '#fff6e0', roughness: 0.3 }), [s * 0.115, -0.165, -0.235], 1, [0.95, 0, s * 0.12]);
      this.ears = [-1, 1].map((s) => { const e = group(H, [s * 0.225, 0.06, 0.03]); furry(e, blob([[s * 0.15, 0.03, 0, 0.19, 0.2, 0.034], [s * 0.13, -0.12, 0, 0.13, 0.15, 0.03]], 0.06, (x, y, z, n) => mixC(grey, pink, ss(-n.z, 0.3, 0.8) * ss(0.2 - Math.hypot(x - s * 0.15, y + 0.02), 0, 0.07)), 40, 28), 0.008, false); return e; });
      add(H, new THREE.TorusGeometry(0.252, 0.034, 12, 60), new THREE.MeshStandardMaterial({ map: brocade('#c42a4e'), roughness: 0.9 }), [0, 0.185, 0.015], [1, 0.98, 1.35], [Math.PI / 2 - 0.2, 0, 0]);
      furry(H, blob([[0, 0, 0, 0.05, 0.04, 0.05]], 0.02, () => '#5a5563', 18, 12), 0.085, false, [0, 0.285, 0.0]);
    } else if (kind === 'gau') {
      const coat = '#40353d', tan = '#d8b184';
      furry(H, blob([[0, 0.02, 0.02, 0.26, 0.235, 0.235], [0, -0.075, -0.19, 0.105, 0.085, 0.125], [0.13, -0.06, -0.02, 0.135, 0.135, 0.14], [-0.13, -0.06, -0.02, 0.135, 0.135, 0.14], [0, 0.07, -0.12, 0.13, 0.07, 0.1]], 0.07,
        (x, y, z) => mixC(coat, tan, ss(0.14 - Math.hypot(x, (y + 0.085) * 1.1), 0, 0.045) * ss(-z, 0.17, 0.22) + ss(0.034 - Math.hypot(Math.abs(x) - 0.09, y - 0.115), 0, 0.02) * ss(-z, 0.1, 0.15) * 0.8)), 0.038, false);
      add(H, blob([[0, 0, 0, 0.048, 0.033, 0.03], [0, -0.02, 0, 0.02, 0.025, 0.02]], 0.02, () => '#ffffff', 22, 16), nose, [0, -0.035, -0.345]); add(H, new THREE.TorusGeometry(0.05, 0.006, 6, 18, 2.4), dark, [0, -0.1, -0.33], 1, [0.5, 0, Math.PI + 0.37]);
      this.ears = [-1, 1].map((s) => { const e = group(H, [s * 0.195, 0.175, 0.03]); furry(e, blob([[0, 0.045, 0, 0.09, 0.09, 0.038]], 0.04, (x, y, z, n) => mixC(coat, '#a98272', ss(-n.z, 0.45, 0.85) * ss(0.065 - Math.hypot(x, y - 0.045), 0, 0.02)), 24, 20), 0.03, false); return e; });
    } else {
      furry(H, blob([[0, 0.02, 0.02, 0.235, 0.205, 0.22], [0, -0.06, -0.21, 0.1, 0.082, 0.155], [0.1, -0.06, -0.05, 0.11, 0.11, 0.13], [-0.1, -0.06, -0.05, 0.11, 0.11, 0.13], [0, 0.07, -0.13, 0.12, 0.06, 0.09]], 0.07,
        (x, y, z) => mixC('#9b6431', '#ecd6b0', ss(-y - z * 0.35, 0.1, 0.17) + ss(0.05 - Math.hypot(Math.abs(x) - 0.085, y - 0.115), 0, 0.03) * ss(-z, 0.1, 0.15))), 0.042, true);
      add(H, blob([[0, 0, 0, 0.042, 0.03, 0.03], [0, -0.02, 0, 0.018, 0.025, 0.02]], 0.02, () => '#ffffff', 22, 16), nose, [0, -0.025, -0.405]); add(H, new THREE.TorusGeometry(0.05, 0.006, 6, 18, 2.4), dark, [0, -0.09, -0.355], 1, [0.5, 0, Math.PI + 0.37]);
      this.ears = [-1, 1].map((s) => { const e = group(H, [s * 0.135, 0.17, 0.02]); furry(e, blob([[0, 0.03, 0, 0.075, 0.09, 0.035], [s * 0.012, 0.13, 0, 0.035, 0.1, 0.02]], 0.05, (x, y, z, n) => mixC('#7a4a24', '#e0b59a', ss(-n.z, 0.4, 0.85)), 24, 20), 0.026, true); return e; });
    }
    // goggles: pushed up on the forehead, mirrored lens
    const go = group(H, [0, Q.go[0], Q.go[1]]); go.rotation.x = Q.go[2]; const lens = new THREE.MeshStandardMaterial({ color: Q.lens, roughness: 0.12, metalness: 0.5, envMap: env, envMapIntensity: 0.7 });
    add(go, blob([[0.07, 0, 0, 0.1, 0.075, 0.05], [-0.07, 0, 0, 0.1, 0.075, 0.05]], 0.05, () => '#ffffff', 32, 20), dark, [0, 0, 0]); add(go, blob([[0.065, 0, 0, 0.088, 0.062, 0.05], [-0.065, 0, 0, 0.088, 0.062, 0.05]], 0.05, () => '#ffffff', 32, 20), lens, [0, 0, -0.014]); if (kind === 'coc' || kind === 'gau') add(H, new THREE.TorusGeometry(kind === 'gau' ? 0.25 : 0.228, 0.02, 8, 48), jacket2, [0, 0.105, 0.02], [1, 1.05, 1.7], [Math.PI / 2 + 0.28, 0, 0]);
    const wet = new THREE.MeshStandardMaterial({ color: '#0d0a10', roughness: 0.05, envMap: env, envMapIntensity: 0.9 }), iris = new THREE.MeshStandardMaterial({ color: Q.iris, roughness: 0.15, envMap: env, envMapIntensity: 0.5 }), sclera = new THREE.MeshStandardMaterial({ color: '#f4efe9', roughness: 0.15 });
    this.eyes = [-1, 1].map((s) => { const e = group(H, [s * Q.eye[0], Q.eye[1], Q.eye[2]]), r = Q.eye[3]; e.rotation.y = -s * 0.3; add(e, SPH, sclera, [0, 0, 0], [r, r * 1.05, r * 0.8]); add(e, SPH, iris, [0, 0, -r * 0.36], [r * 0.76, r * 0.82, r * 0.52]); add(e, SPH, wet, [0, 0, -r * 0.52], [r * 0.5, r * 0.56, r * 0.42]); add(e, SPH, new THREE.MeshBasicMaterial({ color: '#fff' }), [r * 0.28, r * 0.34, -r * 0.88], r * 0.13); return e; });

    // brocade scarf: a ribbon that streams behind
    const n = 18; this.rib = new THREE.BufferGeometry(); this.rib.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); this.rib.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 4), 2)); const idx = []; for (let i = 0; i < n; i++) { this.rib.attributes.uv.setXY(i * 2, 0, i / 7); this.rib.attributes.uv.setXY(i * 2 + 1, 1, i / 7); if (i < n - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } this.rib.setIndex(idx);
    const sm = new THREE.MeshStandardMaterial({ map: brocade(Q.scarf), side: THREE.DoubleSide, roughness: 0.9 }); this.ribbon = new THREE.Mesh(this.rib, sm); this.ribbon.castShadow = true; this.ribbon.frustumCulled = false; rig.add(this.ribbon); add(T, new THREE.TorusGeometry(stout ? 0.175 : 0.15, 0.06, 12, 30), sm, [0, this.h + 0.045, -0.005], [1.05, 1, 1.25], [Math.PI / 2 - 0.1, 0, 0]);

    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(0.6, 28).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { o: { value: 0.4 } }, vertexShader: 'varying vec2 v; void main(){ v=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform float o; void main(){ gl_FragColor=vec4(.05,.1,.25,o*smoothstep(.5,.05,length(v))); }' }));
    this.held = [0, 0]; this.arm = [{ a: -0.5, b: 0, f: 0.5, g: 0.8 }, { a: 0.5, b: 0, f: 0.5, g: 0.8 }]; this.c = 0; this.lean = 0; this.blink = 2; this.k = { A: new V3(), K: new V3(), H: new V3(), n: new V3() };
  }
  get skis() { return this.onSkis ?? true; }
  set skis(on) { this.onSkis = on; this.feet.forEach((f) => { f.children[0].visible = f.children[1].visible = on; }); this.poles.forEach((p) => (p.visible = on)); }
  set lite(on) { this.root.traverse((o) => { if (o.name === 'shell') o.visible = !on; }); }

  // Puts the hands on things: hold[i] is a point in the world for arm i, or null to let that arm go. Upper arm and forearm meet at an elbow that points down and out.
  grip(hold, dt) {
    this.torso.updateWorldMatrix(true, false); const U = 0.29, F = 0.35, { A: T, K: D, H: P, n: X } = this.k;
    for (const i of [0, 1]) {
      this.held[i] = damp(this.held[i], hold[i] ? 1 : 0, 14, dt); if (hold[i]) (this.gripAt ??= [new V3(), new V3()])[i].copy(hold[i]); if (this.held[i] < 0.01 || !this.gripAt) continue;
      const { a, e } = this.arms[i], s = i ? 1 : -1; this.torso.worldToLocal(T.copy(this.gripAt[i])).sub(a.position); const d = clamp(T.length(), 0.12, U + F - 0.004); D.copy(T).normalize();
      const c = clamp((U * U + d * d - F * F) / (2 * U * d), -1, 1); P.set(s * 0.8, -0.7, 0.45); P.addScaledVector(D, -P.dot(D)).normalize(); X.copy(D).multiplyScalar(U * c).addScaledVector(P, U * Math.sqrt(1 - c * c)); // X: the elbow
      GRIP.setFromUnitVectors(UP, dir.copy(X).normalize()); a.quaternion.slerp(GRIP, this.held[i]); T.copy(D).multiplyScalar(d).sub(X).normalize().applyQuaternion(GRIP.copy(a.quaternion).invert()); GRIP.setFromUnitVectors(UP, T); e.quaternion.slerp(GRIP, this.held[i]);
    }
  }

  animate(dt, t, o) {
    this.c = damp(this.c, o.crouch, 12, dt); this.lean = damp(this.lean, o.lean, 8, dt);
    const c = this.c, joy = o.joy ?? 0, w = Math.min(1, o.speed / 20), l = this.lean, stance = 0.32 * w, bend = clamp(stance + c * 0.8 + (o.air ? 0.25 : 0), 0, 1), chatter = Math.sin(t * 31) * 0.006 * w * (o.air ? 0 : 1);
    this.root.rotation.set(o.pitch, o.yaw, 0, 'YXZ'); this.rig.rotation.z = -l * 0.48; // whole body tips into the turn, chest stays upright
    let hy = lerp(0.98, 0.52, bend) + chatter + Math.sin(t * 2) * 0.006 * (1 - w), hz = 0.06 + bend * 0.2; let hx = l * 0.05;
    const D = o.dance, hop = [0, 0]; if (D) { hx += D.sway * 0.09; hy += D.bob * 0.05 - 0.05; hop[D.foot] = D.lift * 0.13; } // hips, bounce and stepping feet follow the beat
    this.torso.position.set(hx, hy, hz); this.torso.rotation.set((D ? -0.02 : -0.08) - stance * 0.75 - c * (D ? 0.35 : 0.62), D ? D.sway * 0.16 : 0, l * 0.34 - (D ? D.sway * 0.07 : 0));
    const { A, K, H, n } = this.k;
    const run = o.run?.k ?? 0, tilt = o.run?.tilt ?? 0; // running on foot: ph is the stride in radians, k how big the steps are, 0..1, tilt how much the ground falls per metre ahead
    this.feet.forEach((f, i) => { const s = i ? 1 : -1, wide = 0.13 + 0.05 * w + (D ? 0.05 + c * 0.08 : 0), q = run ? o.run.ph + i * Math.PI : 0, up = Math.max(0, Math.sin(q)) * 0.36 * run, fore = Math.cos(q) * 0.36 * run; hop[i] += up + fore * tilt; f.position.y = hop[i]; f.position.x = damp(f.position.x, s * wide, 8, dt); f.position.z = -s * l * 0.1 + fore; f.rotation.x = o.air ? 0.16 : -up * 1.3; f.rotation.y = damp(f.rotation.y, (o.wedge ?? 0) * -s, 6, dt); f.rotation.z = -l * 0.15;
      A.set(f.position.x, 0.27 + hop[i], f.position.z + 0.05); H.set(hx + s * 0.11, hy - 0.02, hz); n.copy(H).sub(A); const reach = Math.min(n.length(), this.L * 2 - 0.001), h = Math.sqrt(this.L ** 2 - (reach / 2) ** 2); n.normalize(); K.copy(A).addScaledVector(n, reach / 2); K.z -= h * Math.abs(n.y); K.y += h * n.z; K.x += s * h * 0.25;
      const g = this.legs[i]; span(g.up, H, K); span(g.lo, K, A); g.knee.position.copy(K); });
    this.head.rotation.set(0.06 + stance * 0.65 + c * 0.55 + (o.look ?? 0), -l * 0.45, -l * 0.25 + Math.sin(t * 1.3) * 0.03 * (1 - w));

    for (const i of [0, 1]) {
      const s = i ? 1 : -1, R = this.arm[i]; let a = s * (0.5 + 0.12 * w) + l * 0.35, b = a * 0.45, f = 0.75 + Math.sin(t * 2.2 + i * 3) * 0.05, g = 1.0; // hands forward, poles trailing
      if (o.arms) { const src = o.facing ? o.arms[i ? 'L' : 'R'] : o.arms[i ? 'R' : 'L'], k = o.facing ? -1 : 1, up = o.exact ? 1 : ss(Math.abs(src.a), 0.45, 0.95); a = lerp(a, src.a * k, Math.max(up, o.facing ? 0.8 : 0)); b = lerp(b, src.b * k, Math.max(up, o.facing ? 0.8 : 0)); f *= 1 - up; g *= 1 - up; if (Math.abs(a) < 0.25) a = s * 0.25; }
      const p = o.trick?.pose; if (p === 'up') { a = b = s * 2.75; f = g = 0; } else if (p === 'wide') { a = b = s * 1.6; f = g = 0; } else if (p === 'one') { a = b = i ? 3 : -0.3; f = g = 0; } else if (p === 'tuck') { a = s * 0.25; b = -s * 0.3; f = 1; g = 1.5; }
      if (o.cheer) { a = b = s * (2.5 + 0.35 * Math.sin(t * 9)); f = g = 0.1; } if (o.tumble) { a = b = s * (1.6 + Math.sin(t * 22 + i)); f = g = 0; }
      const near = (v, x) => v + Math.PI * 2 * Math.round((x - v) / (Math.PI * 2)); R.a = damp(R.a, near(a, R.a), 14, dt); R.b = damp(R.b, near(b, R.b), 14, dt); R.f = damp(R.f, f, 9, dt); R.g = damp(R.g, g, 9, dt);
      this.arms[i].a.rotation.set(R.f, 0, R.a); this.arms[i].e.rotation.set(R.g, 0, R.b - R.a); this.poles[i].rotation.x = -(R.f + R.g) - 0.9 * (R.g > 0.3 ? 1 : 0) * w;
    }
    if (o.stroke?.w > 0) { // a racket stroke: k 0 = drawn back, 0.35 = contact, 1 = followed through; w = how much it overrides the arm
      const { kind, hand, k, w: on } = o.stroke, i = hand === 'L' ? 0 : 1, s = i ? 1 : -1, { a, e } = this.arms[i], to = (p, q, r) => (k < 0.35 ? lerp(p, q, ss(k, 0, 0.35)) : lerp(q, r, ss(k, 0.35, 1)));
      const [x, y, z, g] = kind === 'down' ? [to(2.7, 3.05, 0.7), 0, s * to(0.35, 0.12, -0.35), to(1.7, 0.1, 0.4)] : kind === 'up' ? [to(-0.7, 1.15, 2.7), 0, s * to(0.35, 0.15, -0.2), to(0.1, 0.15, 0.7)] : [0.1, s * to(-0.7, 0.9, 2.2), s * 1.45, to(0.9, 0.1, 0.5)];
      a.rotation.set(lerp(a.rotation.x, x, on), lerp(0, y, on), lerp(a.rotation.z, z, on)); e.rotation.set(lerp(e.rotation.x, g, on), 0, lerp(e.rotation.z, 0, on)); this.torso.rotation.y += s * to(-0.35, 0.05, 0.45) * on; this.torso.rotation.x += to(0.12, 0, -0.18) * on;
    }
    if (o.bow) this.torso.rotation.x -= o.bow; if (o.twist) this.torso.rotation.y += o.twist;
    const e = (x) => x * x * (3 - 2 * x), S = this.spin.rotation; S.set(0, 0, 0);
    if (o.trick) { const k = e(o.trick.k), p = o.trick.pose; if (p === 'up') S.x = k * 6.283; if (p === 'tuck') S.x = -k * 6.283; if (p === 'wide') S.y = k * 6.283; if (p === 'one') S.x = -1.2 * Math.sin(Math.PI * o.trick.k); }
    if (o.tumble) { S.x = -e(1 - o.tumble) * 6.283; S.z = Math.sin(o.tumble * 9) * 0.3; }

    if (o.hold) this.grip(o.hold, dt); else this.held[0] = this.held[1] = 0;

    const P = this.rib.attributes.position, back = clamp(w * 1.25, 0, 1), anchor = K.set(0.1, this.h + 0.05, 0.16).applyEuler(this.torso.rotation).add(this.torso.position); let x = anchor.x, y = anchor.y, z = anchor.z;
    for (let i = 0; i < P.count / 2; i++) { const q = i / 17, amp = q * (0.35 + 0.35 * back), ph = t * (3 + 8 * back) - i * 0.62, wy = Math.sin(ph) * amp, wx = Math.cos(ph * 0.7 + 1) * amp * 0.7 - l * 0.5 * q, half = 0.075, tw = Math.sin(ph * 0.8) * 0.5 * q;
      P.setXYZ(i * 2, x - half * Math.cos(tw), y - half * Math.sin(tw), z); P.setXYZ(i * 2 + 1, x + half * Math.cos(tw), y + half * Math.sin(tw), z); const st = 0.072; x += wx * st; y += (lerp(-1, 0.22, back) + wy) * st; z += lerp(0.12 + 0.25 * Math.exp(-i), 1, back) * st; }
    P.needsUpdate = true; this.rib.computeVertexNormals();
    this.ears.forEach((g, i) => { const s = i ? 1 : -1; if (this.kind === 'voi') { g.rotation.y = s * (-0.35 - 0.35 * w + 0.16 * Math.sin(t * (D ? 6 : 2.2 + 9 * w)) + 0.3 * joy); return; } if (this.kind === 'gau') { g.rotation.z = -s * (0.12 * w + 0.1 * joy); return; }
      const floppy = this.kind === 'man'; g.rotation.z = floppy ? s * (0.3 * w + 0.13 * Math.sin(t * 14 + i) * w) : -s * 0.12 * w; g.rotation.x = floppy ? -0.15 * w : 0.55 * w + 0.05 * Math.sin(t * 17 + i) * w; });
    this.trunk?.forEach((g, i) => { const lift = Math.max(joy, o.cheer ? 1 : 0, o.air ? 0.6 : 0); this.lift = i ? this.lift : damp(this.lift ?? 0, lift, 9, dt); const u = this.lift; g.rotation.x = lerp(i ? (i < 4 ? -0.17 : 0.3) : 0.95, i ? 0.27 : 1.45, u) + Math.sin(t * 2.4 - i * 0.5) * 0.04; g.rotation.z = (D ? D.sway * 0.11 : Math.sin(t * 1.7 - i * 0.4) * 0.05) - l * 0.06; }); // it trumpets when a move lands
    this.tail.rotation.z = Math.sin(t * (o.cheer ? 22 : 9)) * 0.3; this.blink -= dt; if (this.blink < -0.12) this.blink = 1.5 + Math.random() * 3; const open = this.blink < 0 ? 0.1 : 1; this.eyes.forEach((g) => (g.scale.y = open));
    this.shadow.scale.setScalar(clamp(1 + o.height * 0.05, 1, 1.5)); this.shadow.material.uniforms.o.value = 0.38 * clamp(1 - o.height * 0.12, 0.3, 1);
  }
}
