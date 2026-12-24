// Bake engine: turns procedural 3D models into 2D colour + normal sprites.
import * as THREE from 'three';
export { THREE };

/* ---------- random + noise ---------- */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const h3 = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y = 0, z = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const s = t => t * t * (3 - 2 * t), l = (a, b, t) => a + (b - a) * t;
  const u = s(x - xi), v = s(y - yi), w = s(z - zi);
  return l(l(l(h3(xi, yi, zi), h3(xi + 1, yi, zi), u), l(h3(xi, yi + 1, zi), h3(xi + 1, yi + 1, zi), u), v),
    l(l(h3(xi, yi, zi + 1), h3(xi + 1, yi, zi + 1), u), l(h3(xi, yi + 1, zi + 1), h3(xi + 1, yi + 1, zi + 1), u), v), w) * 2 - 1;
}
export const fbm = (x, y = 0, z = 0, o = 4) => { let a = .5, r = 0; for (let i = 0; i < o; i++) { r += a * noise(x, y, z); x *= 2.03; y *= 2.03; z *= 2.03; a *= .5; } return r; };

/* ---------- material ---------- */
export const K = { SKIN: 0, BARK: 1, LEAF: 2, SOIL: 3, STONE: 4, WOOD: 5, CLOTH: 6, STRAND: 7, KNIT: 8, EYE: 9, FLAT: 10 };
const VERT = `
in vec3 vcol;
uniform mat4 uLightVP; uniform bool uDepthPass;
out vec3 vObj, vN, vW, vC; out vec2 vUv; out float vSeed, vZ;
void main(){
  mat4 im = mat4(1.0);
  #ifdef USE_INSTANCING
  im = instanceMatrix;
  #endif
  vSeed = fract(sin(dot(im[3].xyz, vec3(12.98,78.23,37.71)))*43758.5453);
  vObj = position; vUv = uv; vC = vcol;
  mat4 m = modelMatrix*im;
  mat3 m3 = mat3(m); 
  vec3 sc = vec3(dot(m3[0],m3[0]),dot(m3[1],m3[1]),dot(m3[2],m3[2]));
  vN = m3*(normal/sc);
  vec4 w = m*vec4(position,1.0); vW = w.xyz;
  if(uDepthPass){ gl_Position = uLightVP*w; }
  else { vec4 v = viewMatrix*w; vZ = -v.z; gl_Position = projectionMatrix*v; }
}`;
const FRAG = `
precision highp float; precision highp sampler2D;
in vec3 vObj, vN, vW, vC; in vec2 vUv; in float vSeed, vZ;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
uniform bool uDepthPass; uniform int uKind; uniform vec3 uA, uB, uIris; uniform float uBump, uScale, uMoss, uPupil, uSlit;
uniform mat4 uSkyVP, uMoonVP; uniform sampler2D uSkyMap, uMoonMap; uniform vec3 uSkyDir, uMoonDir; uniform float uBias;
float h1(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){float a=.5,r=0.;for(int i=0;i<6;i++){r+=a*vn(p);p=p*2.03+7.1;a*=.5;}return r;}
float vor(vec3 p){vec3 i=floor(p),f=fract(p);float d1=9.,d2=9.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 g=vec3(x,y,z);vec3 o=vec3(h1(i+g),h1(i+g+19.),h1(i+g+47.));float d=length(g+o-f);if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;}return d2-d1;}
float H(vec3 p){
  p = p*uScale + vSeed*17.0;
  if(uKind==0) return fb(p*9.)*.6 + fb(p*34.)*.25 + .3*fb(p*3.);
  if(uKind==1){ vec3 q=vec3(p.x*7.,p.y*1.3,p.z*7.); q.xz+=2.*vn(p*2.); float r=abs(fb(q*1.7)*2.-1.); return smoothstep(-.12,.5,r)*.5+fb(p*vec3(26.,9.,26.))*.42; }
  if(uKind==3) return fb(p*3.)*.7+fb(p*17.)*.4;
  if(uKind==4) return fb(p*4.)*.6+fb(p*24.)*.3+smoothstep(0.,.12,vor(p*1.6+.4*fb(p*3.)))*.25;
  if(uKind==5){ vec3 q=vec3(p.x*16.,p.y*1.1,p.z*16.); return fb(q+vn(p*3.))*.9+.3*fb(p*vec3(60.,3.,60.)); }
  if(uKind==6) return fb(p*4.)*1.1+.05*sin(p.x*260.)*sin(p.y*260.);
  if(uKind==8) return .5+.35*abs(sin(p.x*70.+.8*sin(p.y*85.)))+.15*fb(p*20.);
  return 0.;
}
void main(){
  if(uDepthPass){ o0=vec4(gl_FragCoord.z,0,0,1); o1=o0; o2=o0; return; }
  vec3 n = normalize(vN);
  if((uKind==2||uKind==7) && !gl_FrontFacing) n=-n;
  float h = H(vObj);
  if(uBump>0. && uKind!=2 && uKind!=7 && uKind<9){
    float e=.004/uScale; vec3 g=vec3(H(vObj+vec3(e,0,0))-h,H(vObj+vec3(0,e,0))-h,H(vObj+vec3(0,0,e))-h)/e;
    n = normalize(n - uBump*.05/uScale*(g-dot(g,n)*n));
  }
  vec3 c = mix(uB,uA,smoothstep(.25,.75,h));
  if(uKind==2){ float cx=abs(vUv.x-.5)*2.; float vein=smoothstep(.10,.0,cx); float side=smoothstep(.75,1.,sin((vUv.y*9.-cx*2.2)*6.283)); 
    c=mix(uA,uB,vSeed); c*=.75+.5*fract(vSeed*7.7); c=mix(c,c*1.5+.02,vein*.7); c*=1.-.25*side*(1.-vein); c*=.75+.35*vUv.y;
    c=mix(c,vec3(.23,.15,.05),smoothstep(.72,1.,fb(vObj*5.+vSeed*40.)+.35*step(.93,vSeed))); }
  if(uKind==7){ c=mix(uB,uA,vSeed)*(.55+.6*vUv.y); }
  if(uKind==9){ vec3 q=normalize(vObj); float a=acos(clamp(q.z,-1.,1.)); float ang=atan(q.y,q.x);
    float veins=smoothstep(.62,.8,fb(vec3(ang*3.,a*4.,1.)*2.))*smoothstep(.4,1.1,a);
    c=mix(uA,vec3(.55,.06,.04),veins*uB.x);
    float ir=uPupil*2.1; vec3 ic=uIris*(.55+.9*vn(vec3(ang*9.,a*3.,2.)))*(1.-.5*smoothstep(ir*.75,ir,a));
    c=mix(ic,c,smoothstep(ir-.04,ir+.02,a));
    float pa = uSlit>.5 ? length(vec2(q.x*3.2,q.y*.75)) : a; c=mix(vec3(.006),c,smoothstep(uPupil-.03,uPupil+.03,pa));
    float hl=smoothstep(.20,.12,length(q.xy-vec2(-.24,.28)))*step(0.,q.z); c=mix(c,vec3(1.),hl); }
  if(uKind==10) c=uA;
  c*=vC;
  if(uMoss>0.){ float m=smoothstep(1.-uMoss,1.25-uMoss,.5*n.y+.55*fb(vW*5.)+.25*fb(vW*21.)); c=mix(c,mix(vec3(.022,.042,.010),vec3(.085,.115,.030),fb(vW*50.)),m*.92); }
  vec3 g=normalize(cross(dFdx(vW),dFdy(vW))); if(dot(g,vN)<0.) g=-g; if((uKind==2||uKind==7)&&!gl_FrontFacing) g=-g;
  vec3 wp=vW+n*uBias*1.5;
  vec4 s=uSkyVP*vec4(wp,1.); s.xyz=s.xyz*.5+.5; float vis=texture(uSkyMap,s.xy).r+uBias*.15<s.z?0.:1.; if(s.x<0.||s.x>1.||s.y<0.||s.y>1.) vis=1.;
  float sky=max(dot(n,uSkyDir),0.)*vis; if(uKind==10) sky=.5;
  s=uMoonVP*vec4(wp,1.); s.xyz=s.xyz*.5+.5; vis=texture(uMoonMap,s.xy).r+uBias*.15<s.z?0.:1.; if(s.x<0.||s.x>1.||s.y<0.||s.y>1.) vis=1.;
  float md=dot(n,uMoonDir); if(uKind==2) md=max(md,-md*.6); float moon=max(md,0.)*vis;
  vec3 vn_=normalize(mat3(viewMatrix)*n);
  o0=vec4(c,1.); o1=vec4(vn_,1.); o2=vec4(sky,moon,vZ,1.);
}`;
const shared = {
  uDepthPass: { value: false }, uLightVP: { value: new THREE.Matrix4() }, uSkyVP: { value: new THREE.Matrix4() }, uMoonVP: { value: new THREE.Matrix4() },
  uSkyMap: { value: null }, uMoonMap: { value: null }, uSkyDir: { value: new THREE.Vector3() }, uMoonDir: { value: new THREE.Vector3() }, uBias: { value: .01 },
};
export const col = c => c instanceof THREE.Color ? c : new THREE.Color(c);
export function mat(kind, a, b, o = {}) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide,
    uniforms: { ...shared, uKind: { value: kind }, uA: { value: col(a) }, uB: { value: col(b ?? a) }, uIris: { value: col(o.iris ?? '#3a2410') },
      uBump: { value: o.bump ?? 1 }, uScale: { value: o.scale ?? 1 }, uMoss: { value: o.moss ?? 0 }, uPupil: { value: o.pupil ?? .3 }, uSlit: { value: o.slit ? 1 : 0 } },
  });
}
export function prep(g) {
  if (!g.attributes.vcol) g.setAttribute('vcol', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}
export const mesh = (g, m) => { const x = new THREE.Mesh(prep(g), m); x.frustumCulled = false; return x; };
export function displace(g, fn) {
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v, i); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
export function instances(g, m, mats) {
  const x = new THREE.InstancedMesh(prep(g), m, mats.length); mats.forEach((q, i) => x.setMatrixAt(i, q)); x.frustumCulled = false; return x;
}
const _o = new THREE.Object3D();
export function M4(p, r = [0, 0, 0], s = [1, 1, 1], order = 'YXZ') {
  _o.position.set(...p); _o.rotation.set(r[0], r[1], r[2], order); typeof s === 'number' ? _o.scale.setScalar(s) : _o.scale.set(...s); _o.updateMatrix(); return _o.matrix.clone();
}

/* ---------- signed-distance sculpting ---------- */
const L = Math.hypot;
export const S = {
  ell: (cx, cy, cz, rx, ry, rz, c, o = {}) => { const a = o.rz || 0, ca = Math.cos(a), sa = Math.sin(a);
    return { c, ...o, f(x, y, z) { x -= cx; y -= cy; z -= cz; if (a) { const t = x * ca + y * sa; y = -x * sa + y * ca; x = t; }
      const k0 = L(x / rx, y / ry, z / rz), k1 = L(x / (rx * rx), y / (ry * ry), z / (rz * rz)); return k1 < 1e-9 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1; } }; },
  cap: (ax, ay, az, bx, by, bz, ra, rb, c, o = {}) => { const dx = bx - ax, dy = by - ay, dz = bz - az, dd = dx * dx + dy * dy + dz * dz;
    return { c, ...o, f(x, y, z) { x -= ax; y -= ay; z -= az; const t = Math.max(0, Math.min(1, (x * dx + y * dy + z * dz) / dd)); return L(x - dx * t, y - dy * t, z - dz * t) - (ra + (rb - ra) * t); } }; },
  box: (cx, cy, cz, bx, by, bz, r, c, o = {}) => ({ c, ...o, f(x, y, z) { const X = Math.abs(x - cx) - bx + r, Y = Math.abs(y - cy) - by + r, Z = Math.abs(z - cz) - bz + r;
    return L(Math.max(X, 0), Math.max(Y, 0), Math.max(Z, 0)) + Math.min(Math.max(X, Y, Z), 0) - r; } }),
  tor: (cx, cy, cz, R, r, c, o = {}) => ({ c, ...o, f(x, y, z) { return L(L(x - cx, z - cz) - R, y - cy) - r; } }),
  fn: (f, c, o = {}) => ({ f, c, ...o }),
};
// Mirrors a part list across x = 0.
export const both = fn => [fn(1), fn(-1)].flat();
function field(parts, disp) {
  parts = parts.flat(9); for (const p of parts) p.col = col(p.c ?? '#888');
  return (x, y, z, out) => {
    let d = 1e9, r = 0, g = 0, b = 0;
    for (const p of parts) {
      const di = p.f(x, y, z), k = p.k ?? .05;
      if (p.sub) { const h = Math.max(k - Math.abs(-di - d), 0) / k; const nd = Math.max(d, -di) + h * h * k * .25;
        if (out) { const e = .035 * (p.rim ?? 1), q = Math.max(0, Math.min(1, (e * 1.5 - di) / (e + 1e-6))), m = q * q * (3 - 2 * q); r += (p.col.r - r) * m; g += (p.col.g - g) * m; b += (p.col.b - b) * m; } d = nd; }
      else if (p.paint) { if (out && di < 0) { const m = Math.min(1, -di / (p.soft ?? .03)) * (p.a ?? 1); r += (p.col.r - r) * m; g += (p.col.g - g) * m; b += (p.col.b - b) * m; } }
      else { const h = Math.max(0, Math.min(1, .5 + .5 * (d - di) / k)); if (out) { const m = p.mix ? h : Math.max(0, Math.min(1, .5 + 4 * (h - .5))); r += (p.col.r - r) * m; g += (p.col.g - g) * m; b += (p.col.b - b) * m; }
        d = d + (di - d) * h - k * h * (1 - h); }
    }
    if (disp) d += disp(x, y, z);
    if (out) { out[0] = r; out[1] = g; out[2] = b; }
    return d;
  };
}
// Surface nets: SDF -> smooth mesh with vertex colours.
export function sculpt(parts, min, max, res = 150, disp = null, paint = null) {
  const f = field(parts, disp), size = max.map((m, i) => m - min[i]), s = Math.max(...size) / res, n = size.map(v => Math.ceil(v / s) + 1);
  const [nx, ny, nz] = n, D = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k), B = 6;
  D.fill(1);
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = f(min[0] + (i + B / 2) * s, min[1] + (j + B / 2) * s, min[2] + (k + B / 2) * s), skip = Math.abs(c) > B * s * 1.6;
    for (let c3 = k; c3 < Math.min(k + B, nz); c3++) for (let b = j; b < Math.min(j + B, ny); b++) for (let a = i; a < Math.min(i + B, nx); a++)
      D[id(a, b, c3)] = skip ? c : f(min[0] + a * s, min[1] + b * s, min[2] + c3 * s);
  }
  const V = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let c = 0, X = 0, Y = 0, Z = 0; const d = [];
    for (let q = 0; q < 8; q++) d[q] = D[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))];
    for (let a = 0; a < 8; a++) for (const m of [1, 2, 4]) { const b = a | m; if (b === a || (d[a] < 0) === (d[b] < 0)) continue; const t = d[a] / (d[a] - d[b]);
      X += (a & 1) + (m === 1 ? t : 0); Y += (a >> 1 & 1) + (m === 2 ? t : 0); Z += (a >> 2) + (m === 4 ? t : 0); c++; }
    if (c) { V[id(i, j, k)] = pos.length / 3; pos.push(min[0] + (i + X / c) * s, min[1] + (j + Y / c) * s, min[2] + (k + Z / c) * s); }
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = D[id(i, j, k)] < 0;
    if (o !== D[id(i + 1, j, k)] < 0) quad(V[id(i, j - 1, k - 1)], V[id(i, j, k - 1)], V[id(i, j, k)], V[id(i, j - 1, k)], !o);
    if (o !== D[id(i, j + 1, k)] < 0) quad(V[id(i - 1, j, k - 1)], V[id(i - 1, j, k)], V[id(i, j, k)], V[id(i, j, k - 1)], !o);
    if (o !== D[id(i, j, k + 1)] < 0) quad(V[id(i - 1, j - 1, k)], V[id(i, j - 1, k)], V[id(i, j, k)], V[id(i - 1, j, k)], !o);
  }
  const c = new Float32Array(pos.length), nn = new Float32Array(pos.length), out = [0, 0, 0], e = s * .6;
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2]; f(x, y, z, out); if (paint) paint(x, y, z, out);
    c[i] = out[0]; c[i + 1] = out[1]; c[i + 2] = out[2];
    const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), g = f(x, y, z + e) - f(x, y, z - e), l = L(a, b, g) || 1; nn[i] = a / l; nn[i + 1] = b / l; nn[i + 2] = g / l;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
  g.setAttribute('vcol', new THREE.BufferAttribute(c, 3)); g.setIndex(idx); return g;
}
// Grows tapered strands from a mesh surface (hair, fur, moss, grass).
export function strands(g, count, o = {}) {
  const R = rng(o.seed ?? 5), p = g.attributes.position, nr = g.attributes.normal, ix = g.index?.array, tri = (ix ? ix.length : p.count) / 3;
  const cum = new Float32Array(tri), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(); let t = 0; const I = i => ix ? ix[i] : i;
  for (let i = 0; i < tri; i++) { a.fromBufferAttribute(p, I(i * 3)); b.fromBufferAttribute(p, I(i * 3 + 1)); c.fromBufferAttribute(p, I(i * 3 + 2)); t += b.sub(a).cross(c.sub(a)).length(); cum[i] = t; }
  const len = o.len ?? .1, w = o.w ?? .006, seg = 5, P = [], N = [], U = [], X = [], C = []; let made = 0;
  for (let q = 0; q < count * 6 && made < count; q++) {
    const r = R() * t; let lo = 0, hi = tri - 1; while (lo < hi) { const m = (lo + hi) >> 1; cum[m] < r ? lo = m + 1 : hi = m; }
    let u = R(), v = R(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    a.fromBufferAttribute(p, I(lo * 3)); b.fromBufferAttribute(p, I(lo * 3 + 1)); c.fromBufferAttribute(p, I(lo * 3 + 2)); const pt = a.clone().multiplyScalar(1 - u - v).addScaledVector(b, u).addScaledVector(c, v);
    n.fromBufferAttribute(nr, I(lo * 3)); const keep = o.where ? o.where(pt, n, R) : 1; if (!keep) continue;
    const l = len * keep * (.6 + .8 * R()), comb = o.comb ? o.comb(pt, n) : [0, -.5, 0], jit = o.jit ?? .3;
    const cb = new THREE.Vector3(...comb); cb.addScaledVector(n, -Math.min(0, cb.dot(n)));
    const dir = n.clone().multiplyScalar(o.lift ?? .6).add(cb).add(new THREE.Vector3((R() - .5) * jit, (R() - .5) * jit, (R() - .5) * jit)).normalize();
    const side = new THREE.Vector3(R() - .5, R() - .5, R() - .5).cross(dir).normalize(), curl = o.curl ?? 0, ph = R() * 6.28, sh = .6 + .7 * R(), base = P.length / 3; const g0 = o.drop ?? .5, cur = pt.clone(), d = dir.clone();
    for (let s = 0; s <= seg; s++) { const f = s / seg, ww = w * (1 - f * (o.taper ?? .85)); if (s) { d.y -= g0 / seg; d.normalize(); cur.addScaledVector(d, l / seg); if (curl) cur.addScaledVector(side, Math.sin(ph + f * 9) * curl * l / seg); if (o.collide) o.collide(cur); }
      for (const e of [-1, 1]) { P.push(cur.x + side.x * ww * e, cur.y + side.y * ww * e, cur.z + side.z * ww * e); const nn = n.clone().addScaledVector(side, e * .5).normalize(); N.push(nn.x, nn.y, nn.z); U.push(e > 0 ? 1 : 0, f); C.push(sh, sh, sh); } }
    for (let s = 0; s < seg; s++) { const k = base + s * 2; X.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } made++;
  }
  const o2 = new THREE.BufferGeometry(); o2.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o2.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o2.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); o2.setAttribute('vcol', new THREE.Float32BufferAttribute(C, 3)); o2.setIndex(X); return o2;
}
// Tube along points with per-ring radius function.
export function tube(pts, rad, seg = 14, steps = 60) {
  const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), fr = cv.computeFrenetFrames(steps), P = [], U = [], X = [];
  for (let i = 0; i <= steps; i++) { const t = i / steps, c = cv.getPointAt(t); for (let j = 0; j <= seg; j++) { const a = (j % seg) / seg * Math.PI * 2, r = typeof rad === 'function' ? rad(t, a) : rad;
    const v = fr.normals[i].clone().multiplyScalar(Math.cos(a) * r).addScaledVector(fr.binormals[i], Math.sin(a) * r).add(c); P.push(v.x, v.y, v.z); U.push(j / seg, t); } }
  for (let i = 0; i < steps; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; X.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(X); g.computeVertexNormals(); return g;
}
export function leafGeo(shape = t => Math.pow(Math.sin(Math.PI * Math.pow(t, .7)), .9), bend = .5, fold = .25, segs = 7) {
  const P = [], U = [], X = [];
  for (let i = 0; i <= segs; i++) { const t = i / segs, w = shape(t) * .5; const a = t * bend; for (let j = 0; j < 3; j++) { const x = (j - 1) * w; P.push(x, Math.sin(a * 1.2) * -.35 * t * bend * 2 + Math.abs(x) * fold, t * Math.cos(a * .8)); U.push(j / 2, t); } }
  for (let i = 0; i < segs; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j; X.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(X); g.computeVertexNormals(); return g;
}

/* ---------- renderer ---------- */
let R3;
const FS = new THREE.BufferGeometry(); FS.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
export function bake(scene, camera, W, H, o = {}) {
  R3 ??= new THREE.WebGLRenderer({ antialias: false }); R3.autoClear = false; R3.setClearColor(0, 0);
  const passes = o.passes ?? 96, sm = o.shadow ?? 2048, c0 = o.center ?? [0, 1, 0], rad = o.radius ?? 2;
  const opt = { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false };
  const g = new THREE.WebGLRenderTarget(W, H, { ...opt, count: 3 }), acc = new THREE.WebGLRenderTarget(W, H, { ...opt, count: 3, depthBuffer: false });
  const skyT = new THREE.WebGLRenderTarget(sm, sm, opt), moonT = new THREE.WebGLRenderTarget(sm, sm, opt);
  const lc = new THREE.OrthographicCamera(-rad, rad, rad, -rad, 0, rad * 6), ctr = new THREE.Vector3(...c0), rand = rng(99), moon = new THREE.Vector3(...(o.moon ?? [-.55, .75, -.3])).normalize();
  const addM = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { a: { value: g.textures[0] }, b: { value: g.textures[1] }, c: { value: g.textures[2] } }, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: 'precision highp float;uniform sampler2D a,b,c;layout(location=0) out vec4 x;layout(location=1) out vec4 y;layout(location=2) out vec4 z;void main(){ivec2 p=ivec2(gl_FragCoord.xy);x=texelFetch(a,p,0);y=texelFetch(b,p,0);z=texelFetch(c,p,0);}' });
  const fsS = new THREE.Scene(), fm = new THREE.Mesh(FS, addM); fm.frustumCulled = false; fsS.add(fm);
  const light = (dir, rt, vp) => { lc.position.copy(ctr).addScaledVector(dir, rad * 3); lc.up.set(Math.abs(dir.y) > .95 ? 1 : 0, Math.abs(dir.y) > .95 ? 0 : 1, 0); lc.lookAt(ctr); lc.updateMatrixWorld(); lc.updateProjectionMatrix(); vp.multiplyMatrices(lc.projectionMatrix, lc.matrixWorldInverse);
    shared.uLightVP.value.copy(vp); shared.uDepthPass.value = true; shared.uSkyMap.value = shared.uMoonMap.value = null; R3.setRenderTarget(rt); R3.setClearColor(0xffffff, 1); R3.clear(); R3.render(scene, camera); R3.setClearColor(0, 0); shared.uDepthPass.value = false; };
  shared.uBias.value = o.bias ?? rad * 4 / sm;
  camera.updateMatrixWorld(); camera.updateProjectionMatrix(); const P0 = camera.projectionMatrix.clone();
  R3.setRenderTarget(acc); R3.clear();
  const hal = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  for (let i = 0; i < passes; i++) {
    const z = 1 - hal(i + 1, 2) * .98, ph = hal(i + 1, 3) * Math.PI * 2, r = Math.sqrt(1 - z * z); shared.uSkyDir.value.set(Math.cos(ph) * r, z, Math.sin(ph) * r);
    const sp = o.moonSoft ?? .07; shared.uMoonDir.value.copy(moon).add(new THREE.Vector3((rand() - .5) * sp, (rand() - .5) * sp, (rand() - .5) * sp)).normalize();
    light(shared.uSkyDir.value, skyT, shared.uSkyVP.value); light(shared.uMoonDir.value, moonT, shared.uMoonVP.value);
    shared.uSkyMap.value = skyT.texture; shared.uMoonMap.value = moonT.texture;
    const J = new THREE.Matrix4().makeTranslation((hal(i + 1, 5) - .5) * 2.4 / W, (hal(i + 1, 7) - .5) * 2.4 / H, 0); camera.projectionMatrix.copy(J.multiply(P0));
    R3.setRenderTarget(g); R3.clear(); R3.render(scene, camera); R3.setRenderTarget(acc); R3.render(fsS, camera);
  }
  camera.projectionMatrix.copy(P0);
  const buf = [0, 1, 2].map(t => { const b = new Float32Array(W * H * 4); R3.readRenderTargetPixels(acc, 0, 0, W, H, b, undefined, t); return b; });
  [g, acc, skyT, moonT].forEach(t => t.dispose());
  scene.traverse(x => { if (x.isInstancedMesh) x.dispose(); x.geometry?.dispose(); x.material?.dispose?.(); });
  return { W, H, buf, passes };
}
const enc = v => 255 * Math.pow(Math.max(0, Math.min(1, v)), 1 / 2.2);
const cv = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const url = (c, q, type = 'image/webp') => c.toDataURL(type, q);
// Packs: colour = albedo x ambient occlusion, normal = (nx, ny, moonlight), depth = 8-bit exp falloff.
export function pack({ W, H, buf, passes }, o = {}) {
  const [A, N, Q] = buf; let x0 = 0, y0 = 0, x1 = W, y1 = H;
  if (o.crop !== false) { x0 = W; y0 = H; x1 = y1 = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (A[((H - 1 - y) * W + x) * 4 + 3] > passes * .02) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(W, x1 + 3); y1 = Math.min(H, y1 + 3); }
  const w = x1 - x0, h = y1 - y0, c = cv(w, h), n = cv(w, h), d = cv(w, h), ci = new ImageData(w, h), ni = new ImageData(w, h), di = new ImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const s = ((H - 1 - (y + y0)) * W + x + x0) * 4, t = (y * w + x) * 4, a = A[s + 3];
    if (a < .5) { ni.data[t] = ni.data[t + 1] = 128; ni.data[t + 2] = 0; ni.data[t + 3] = 255; di.data[t + 3] = 255; continue; }
    const ao = Math.pow(Math.min(1, Q[s] / a * 2.0), o.ao ?? .8) * (1 - (o.aoMin ?? .12)) + (o.aoMin ?? .12);
    for (let k = 0; k < 3; k++) ci.data[t + k] = enc(A[s + k] / a * ao); ci.data[t + 3] = 255 * a / passes;
    const l = Math.hypot(N[s], N[s + 1], N[s + 2]) || 1; ni.data[t] = 127.5 + 127.5 * N[s] / l; ni.data[t + 1] = 127.5 + 127.5 * N[s + 1] / l; ni.data[t + 2] = 255 * Math.min(1, Q[s + 1] / a); ni.data[t + 3] = 255;
    const e = 255 * Math.exp(-Q[s + 2] / a / 14); di.data[t] = di.data[t + 1] = di.data[t + 2] = e; di.data[t + 3] = 255;
  }
  c.getContext('2d').putImageData(ci, 0, 0); n.getContext('2d').putImageData(ni, 0, 0); d.getContext('2d').putImageData(di, 0, 0);
  const r = { w, h, x0, y0, color: url(c, o.q ?? .86), normal: url(n, o.nq ?? .86) };
  if (o.depth) { const s = cv(w / 2, h / 2); s.getContext('2d').drawImage(d, 0, 0, w / 2, h / 2); r.depth = url(s, .85); }
  return r;
}
