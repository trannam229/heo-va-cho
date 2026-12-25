// Particles shared by every game here.
import * as THREE from 'three';
export class Dust { // soft sprites sized in metres; mist grows as it thins, grains fly and fall
  constructor(scene, n, additive) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3).fill(-9999); this.v = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.s = new Float32Array(n); this.grow = new Float32Array(n); this.life = new Float32Array(n); this.g = new Float32Array(n);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.s, 1));
    this.u = { px: { value: 800 }, tint: { value: new THREE.Color(1, 1, 1) }, shade: { value: additive ? 0 : 1 } };
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: this.u, vertexColors: true,
      vertexShader: 'attribute float size; uniform float px; varying vec4 vC; varying float soft; void main(){ vC=color; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(size*px/max(.3,-m.z),320.); vC.a*=smoothstep(.6,2.2,-m.z); soft=smoothstep(.35,.15,size); }',
      fragmentShader: 'uniform vec3 tint; uniform float shade; varying vec4 vC; varying float soft; void main(){ vec2 q=gl_PointCoord-.5; float d=length(q); float a=smoothstep(.5,mix(0.,.18,soft),d)*vC.a; if(a<.004) discard; vec3 c=vC.rgb*tint*mix(vec3(1.),mix(vec3(.5,.64,.9),vec3(1.22),smoothstep(.3,-.3,q.y+q.x*.6)),shade); gl_FragColor=vec4(c,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
    this.m.frustumCulled = false; scene.add(this.m);
  }
  emit(x, y, z, vx, vy, vz, r, g, b, life, grav = 9, size = 0.1, alpha = 1, grow = 0) { const i = this.i, j = i * 3, k = i * 4; this.i = (i + 1) % this.n; this.p[j] = x; this.p[j + 1] = y; this.p[j + 2] = z; this.v[j] = vx; this.v[j + 1] = vy; this.v[j + 2] = vz; this.c[k] = r; this.c[k + 1] = g; this.c[k + 2] = b; this.c[k + 3] = alpha; this.s[i] = size; this.grow[i] = grow; this.life[i] = life / alpha; this.g[i] = grav; }
  update(dt) {
    const K = Math.exp(-1.3 * dt);
    for (let i = 0; i < this.n; i++) { const a = i * 4 + 3; if (this.c[a] <= 0) continue; const j = i * 3; this.v[j] *= K; this.v[j + 2] *= K; this.v[j + 1] = this.v[j + 1] * K - this.g[i] * dt; this.p[j] += this.v[j] * dt; this.p[j + 1] += this.v[j + 1] * dt; this.p[j + 2] += this.v[j + 2] * dt; this.s[i] += this.grow[i] * dt; this.c[a] = Math.max(0, this.c[a] - dt / this.life[i]); }
    const g = this.m.geometry.attributes; g.position.needsUpdate = g.color.needsUpdate = g.size.needsUpdate = true;
  }
}
