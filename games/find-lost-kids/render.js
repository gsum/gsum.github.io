// Lit 2D renderer: every sprite carries a normal map, so the flashlight shades it like a solid object.
const P = window.PIXI, ART = new URL('./art/', import.meta.url).href;
export const F = .86, HORIZON = .42, EYE = 1.6; // must match the camera the jungle plates were baked with
const GLSL = `#version 300 es
precision highp float;
in vec2 vUV, vS; out vec4 o;
uniform vec2 uRes, uHand; uniform vec4 uLamp, uPt; uniform vec3 uPtCol, uFogCol; uniform float uTime, uFogD, uMoonK;
float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 x){ vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float a=.5,r=0.; for(int i=0;i<4;i++){ r+=a*vn(p); p=p*2.03+17.; a*=.5; } return r; }
float beam(vec2 s){ vec2 d=(s-uLamp.xy)/uLamp.z; d+=.03*vec2(vn(d*4.),vn(d*4.+9.)); float r=length(d); return uLamp.w*(smoothstep(1.,.35,r)*.62+exp(-r*r*7.)*.75+.035*smoothstep(2.6,.6,r)+.10*smoothstep(.05,.0,abs(r-.86))); }
vec3 tone(vec3 v){ v=v*(2.51*v+.03)/(v*(2.43*v+.59)+.14); return pow(clamp(v,0.,1.),vec3(1./2.2)); }
vec3 lit(vec3 c, vec3 N, float moon, float dist, vec2 s){
  vec3 a=vec3(.034,.052,.074)*(.65+.35*N.y)+vec3(.30,.48,.72)*moon*uMoonK;
  vec3 L=normalize(vec3((uHand-s)*vec2(1.,-1.)/uRes.y*1.25,.62)); float b=beam(s);
  a+=vec3(5.4,4.6,3.5)*b*max(dot(N,L),0.)/(1.+pow(dist/8.5,2.));
  vec3 q=vec3((uPt.xy-s)*vec2(1.,-1.),uPt.z*.35)/uPt.z; float d2=dot(q,q); a+=uPtCol*uPt.w*max(dot(N,normalize(q))*.8+.2,0.)*exp(-d2*2.2);
  float f=1.-exp(-max(dist-3.,0.)*uFogD); return mix(c*a, uFogCol*(.75+.25*N.y)+b*vec3(.05,.055,.05), f);
}
`;
const VERT = `#version 300 es
in vec2 aPosition, aUV; out vec2 vUV, vS; uniform mat3 uProjectionMatrix, uWorldTransformMatrix, uTransformMatrix;
void main(){ vec3 s=uWorldTransformMatrix*uTransformMatrix*vec3(aPosition,1.); vS=s.xy; vUV=aUV; gl_Position=vec4((uProjectionMatrix*vec3(s.xy,1.)).xy,0.,1.); }`;
const SPRITE = GLSL + `
uniform sampler2D uTex, uNrm; uniform float uAlpha, uFlip, uDist, uClip, uHue, uEmis, uFace, uDim;
vec3 hue(vec3 c,float a){ const vec3 k=vec3(.57735); float t=cos(a); return max(c*t+cross(k,c)*sin(a)+k*dot(k,c)*(1.-t),0.); }
void main(){
  vec4 t=texture(uTex,vUV); if(t.a<.01||vS.y>uClip) discard;
  vec3 c=pow(t.rgb/t.a,vec3(2.2)); if(uHue!=0.) c=hue(c,uHue); vec4 n=texture(uNrm,vUV); vec3 N=vec3(n.xy*2.-1.,0.); N.x*=uFlip; N.z=sqrt(max(0.,1.-dot(N.xy,N.xy)));
  vec3 r;
  if(uFace>0.){ float fl=.85+.15*sin(uTime*47.)*sin(uTime*31.);
    r=c*(vec3(.03,.035,.05)+vec3(2.7,2.9,2.3)*fl*max(dot(N,normalize(vec3(-.12,-.62,.75))),0.)+vec3(1.5,.22,.12)*pow(max(dot(N,normalize(vec3(.95,.25,.1))),0.),1.3)+vec3(.2,.5,1.2)*pow(max(dot(N,normalize(vec3(-.95,.4,.1))),0.),1.3))*uDim; }
  else r=lit(c,N,n.z,uDist,vS)*uDim;
  if(uEmis>0.) r+=c*vec3(1.,.8,.5)*uEmis*smoothstep(.12,.3,c.g)*step(c.b,c.g*.55)*(.85+.15*vn(vec2(uTime*7.,1.)));
  o=vec4(tone(r),1.)*t.a*uAlpha;
}`;
const PLATE = GLSL + `
uniform sampler2D uTex, uNrm, uDep; uniform float uFlip; uniform vec2 uPar, uSize, uMoonPos;
void main(){
  vec2 uv=vUV; float e=texture(uDep,vec2(uFlip<0.?1.-uv.x:uv.x,uv.y)).r; vec2 q=uv-uPar*e; e=texture(uDep,vec2(uFlip<0.?1.-q.x:q.x,q.y)).r; q=uv-uPar*e; vec2 t=vec2(uFlip<0.?1.-q.x:q.x,q.y);
  vec3 c=pow(texture(uTex,t).rgb,vec3(2.2)); vec4 n=texture(uNrm,t); vec3 N=vec3(n.xy*2.-1.,0.); N.x*=uFlip; N.z=sqrt(max(0.,1.-dot(N.xy,N.xy)));
  float dist=min(-14.*log(max(e,.012)),62.), sky=smoothstep(.05,.02,e);
  vec2 m=(uv-uMoonPos)*vec2(uSize.x/uSize.y,1.); float md=length(m), glow=exp(-md*4.2)*.30+exp(-md*15.)*.55;
  vec3 r=lit(c,N,n.z,dist,vS);
  float mist=fb(vec2(uv.x*4.+uTime*.018+dist*.05,uv.y*9.-uTime*.006)); float band=smoothstep(.20,.46,uv.y)*smoothstep(.72,.45,uv.y)*smoothstep(5.,16.,dist);
  r=mix(r,uFogCol*1.7+glow*vec3(.14,.2,.26),band*smoothstep(.3,.75,mist)*.75);
  float disc=smoothstep(.046,.042,md); vec3 s=uFogCol*(1.05+.5*fb(uv*6.+uTime*.01))+disc*vec3(.75,.8,.78)*(.6+.55*fb(m*42.));
  r=mix(r,s,sky)+glow*vec3(.16,.23,.30)*smoothstep(6.,40.,dist);
  o=vec4(tone(r),1.);
}`;
const POST = GLSL + `
uniform float uVig;
void main(){ vec2 u=vS/uRes, p=(u-.5)*vec2(uRes.x/uRes.y,1.);
  float m=fb(vec2(p.x*2.2-uTime*.035,p.y*4.+uTime*.012))*fb(vec2(p.x*3.4+uTime*.05,p.y*3.)); float low=smoothstep(.35,1.05,u.y);
  float a=clamp(m*(.10+.55*low),0.,.5); vec3 c=(uFogCol*2.2+beam(vS)*vec3(.20,.20,.17))*a; c=pow(c,vec3(.55))*a*1.2;
  float v=uVig*smoothstep(.35,1.05,length((u-.5)*vec2(1.1,1.25))); float g=(h1(vS+fract(uTime)*91.)-.5)*.035;
  c=c*(1.-v)+max(g,0.); a=1.-(1.-a*.55)*(1.-v); o=vec4(c,clamp(a+max(-g,0.),0.,1.)); }`;

let app, man, lights, layers, plate, post, objs = [], view = {}, size = { w: 1, h: 1 };
export const cam = { pan: 0, panT: 0, par: 0, parT: 0, shake: 0, max: 0 }, lamp = { x: 0, y: 0, tx: 0, ty: 0, on: 1, flick: 0, r: .36 };
const tex = {}, U = (v, type = 'f32') => ({ value: v, type });
const load = async n => tex[n] ?? (tex[n] = await P.Assets.load(ART + n + '.webp'));
export const loadArt = names => Promise.all([...new Set(names)].flatMap(n => [load(n), load(n + '_n')]));

const quad = (x0, y0, x1, y1) => new P.MeshGeometry({ positions: new Float32Array([x0, y0, x1, y0, x1, y1, x0, y1]), uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), indices: new Uint32Array([0, 1, 2, 0, 2, 3]) });
const shader = (fragment, resources) => P.Shader.from({ gl: { vertex: VERT, fragment }, resources: { lights, ...resources } });

let ready; export const init = host => ready ??= boot(host).catch(e => { ready = null; throw e; });
async function boot(host) {
  man = await (await fetch(ART + 'manifest.json')).json();
  const a = new P.Application(); P.TextureSource.defaultOptions.autoGenerateMipmaps = true;
  await a.init({ preference: 'webgl', background: '#04080a', resizeTo: host, resolution: Math.min(devicePixelRatio || 1, 1.5), autoDensity: true, antialias: false });
  host.append(a.canvas); a.canvas.setAttribute('aria-hidden', 'true');
  lights = new P.UniformGroup({ uRes: U(new Float32Array([1, 1]), 'vec2<f32>'), uHand: U(new Float32Array(2), 'vec2<f32>'), uLamp: U(new Float32Array(4), 'vec4<f32>'), uPt: U(new Float32Array([0, 0, 1, 0]), 'vec4<f32>'), uPtCol: U(new Float32Array([1, .5, .15]), 'vec3<f32>'), uFogCol: U(new Float32Array([.012, .024, .032]), 'vec3<f32>'), uTime: U(0), uFogD: U(.045), uMoonK: U(1) });
  layers = Object.fromEntries(['bg', 'world', 'glow', 'post', 'face'].map(k => [k, a.stage.addChild(new P.Container())])); layers.world.sortableChildren = true;
  post = layers.post.addChild(new P.Mesh({ geometry: quad(0, 0, 1, 1), shader: shader(POST, { v: new P.UniformGroup({ uVig: U(.8) }) }) }));
  app = a; app.ticker.add(frame); app.ticker.stop();
}
export const start = () => { app.resize(); layout(); app.ticker.start(); }, stop = () => app?.ticker.stop();
export const lightU = () => lights.uniforms;

let glowTex; function radial() { if (glowTex) return glowTex; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(.18, 'rgba(255,255,255,.55)'); r.addColorStop(.5, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return glowTex = P.Texture.from(c); }

let plateName;
export async function scene({ jungle, flip, moon = [.36, .13], fog = [.012, .024, .032], fogD = .045, moonK = 1 }) {
  clear(); app.resize(); const n = 'jungle' + jungle;
  if (plateName && plateName !== n) for (const s of ['', '_n', '_d']) { delete tex[plateName + s]; await P.Assets.unload(ART + plateName + s + '.webp'); }
  plateName = n; const [c, m, d] = await Promise.all([load(n), load(n + '_n'), load(n + '_d')]);
  const u = new P.UniformGroup({ uFlip: U(flip), uPar: U(new Float32Array(2), 'vec2<f32>'), uSize: U(new Float32Array([1, 1]), 'vec2<f32>'), uMoonPos: U(new Float32Array(moon), 'vec2<f32>') });
  plate = layers.bg.addChild(new P.Mesh({ geometry: quad(0, 0, 1, 1), shader: shader(PLATE, { uTex: c.source, uNrm: m.source, uDep: d.source, p: u }) })); plate.u = u.uniforms;
  const l = lights.uniforms; l.uFogCol.set(fog); l.uFogD = fogD; l.uMoonK = moonK; l.uPt[3] = 0; view.flip = flip; cam.pan = cam.panT = cam.par = cam.parT = 0; lamp.on = 1; layout();
}
export function clear() { objs.forEach(o => { gsap.killTweensOf(o); o.node.destroy({ children: true }); }); objs = []; if (plate) { plate.destroy(); plate = null; } layers?.face.removeChildren(); }

// World object standing on the ground at X metres across, Z metres away.
export class Obj {
  constructor(o) { Object.assign(this, { X: 0, Z: 5, lift: 0, dx: 0, rot: 0, sc: 1, sy: 1, alpha: 1, order: 0, hidden: false }, o); objs.push(this); }
  remove() { gsap.killTweensOf(this); objs = objs.filter(o => o !== this); this.node.destroy({ children: true }); }
  px() { return F * size.H / this.Z; }
}
export function sprite(name, o = {}) {
  const m = man[name], w = m.w / m.ppm, h = m.h / m.ppm, flip = (view.flip ?? 1) * (o.mirror ? -1 : 1), u = new P.UniformGroup({ uAlpha: U(1), uFlip: U(flip), uDist: U(5), uClip: U(1e6), uHue: U(o.hue ?? 0), uEmis: U(o.emis ?? 0), uFace: U(o.face ? 1 : 0), uDim: U(o.dim ?? 1) });
  const node = new P.Mesh({ geometry: quad(-m.ax * w, -m.ay * h, (1 - m.ax) * w, (1 - m.ay) * h), shader: shader(SPRITE, { uTex: tex[name].source, uNrm: tex[name + '_n'].source, s: u }) }); node.u = u.uniforms;
  if (o.face) { node.flip = flip; return layers.face.addChild(node); }
  layers.world.addChild(node); return new Obj({ ...o, name, node, flip, top: m.ay * h, left: m.ax * w, w, h, lit: true });
}
export function glow(o) { const s = new P.Sprite(radial()); s.anchor.set(.5); s.blendMode = 'add'; s.tint = o.color ?? 0xffb050; layers.glow.addChild(s); return new Obj({ size: .5, ...o, node: s, glow: true }); }
export function shadow(o) { const s = new P.Sprite(radial()); s.anchor.set(.5); s.tint = 0; layers.world.addChild(s); return new Obj({ alpha: .8, ...o, node: s, blob: true, order: -1 }); }
export function text(str, o) { const t = new P.Text({ text: str, style: { fontFamily: '"Special Elite", "Courier New", monospace', fontSize: 64, fill: o.fill ?? 0x140c06, align: 'center', lineHeight: 66 } }); t.anchor.set(.5); layers.world.addChild(t); return new Obj({ ...o, node: t, text: true, fit: o.width / Math.max(t.width, 1), fitH: (o.height ?? 9) / Math.max(t.height, 1) }); }
export function eyes(o) { const g = new P.Container(); for (const s of [-1, 1]) { const e = g.addChild(new P.Graphics().ellipse(s * .042, 0, .017, .013).fill(o.color ?? 0xffe08a)); const h = g.addChild(new P.Sprite(radial())); h.anchor.set(.5); h.position.set(s * .042, 0); h.width = h.height = .13; h.tint = o.color ?? 0xffe08a; e.blendMode = h.blendMode = 'add'; } layers.glow.addChild(g); return new Obj({ ...o, node: g, eyes: true, seen: 1 }); }
export const faceLayer = () => layers.face, viewSize = () => size, particles = () => layers.glow, pixi = () => P;

function layout() { const w = app.screen.width, h = app.screen.height, s = Math.max(w / 1920, h / 1080) * 1.045; size = { w, h, W: 1920 * s, H: 1080 * s }; size.ox = (w - size.W) / 2; size.oy = (h - size.H) * .62; cam.max = Math.max(0, (size.W - w) / 2 - 8); }
export function project(X, Z, up = 0) { const p = F * size.H / Z, e = Math.exp(-Z / 14); return { x: size.ox + cam.pan + sh.x + size.W / 2 + X * p + cam.par * e * size.W, y: size.oy + sh.y + HORIZON * size.H + (EYE - up) * p, p }; }
const sh = { x: 0, y: 0 }; let time = 0; export const onFrame = { fn: null };
function frame(t) {
  const dt = Math.min(t.deltaMS / 1000, .05); time += dt; if (app.screen.width !== size.w || app.screen.height !== size.h) layout();
  const k = r => 1 - Math.exp(-dt * r); cam.panT = Math.max(-cam.max, Math.min(cam.max, cam.panT)); cam.pan += (cam.panT - cam.pan) * k(7); cam.par += (cam.parT - cam.par) * k(3); lamp.x += (lamp.tx - lamp.x) * k(10); lamp.y += (lamp.ty - lamp.y) * k(10);
  cam.shake *= Math.exp(-dt * 3.2); sh.x = Math.sin(time * 61) * cam.shake * size.h; sh.y = Math.cos(time * 53) * cam.shake * size.h;
  const u = lights.uniforms, bob = Math.sin(time * 1.3) * 5; u.uTime = time % 500; u.uRes[0] = size.w; u.uRes[1] = size.h; const fl = lamp.flick > 0 ? (Math.sin(time * 38) + Math.sin(time * 23.7) > lamp.flick * -.3 + .3 ? 1 : .35) : 1;
  u.uLamp.set([lamp.x + Math.sin(time * .9) * 4, lamp.y + bob, lamp.r * Math.max(size.h, size.w * .7), lamp.on * fl]); u.uHand.set([size.w * .62 + (lamp.x - size.w / 2) * .35, size.h * 1.02]);
  if (plate) { plate.position.set(size.ox + cam.pan + sh.x, size.oy + sh.y); plate.scale.set(size.W, size.H); plate.u.uPar[0] = cam.par; plate.u.uSize[0] = size.W; plate.u.uSize[1] = size.H; }
  post.scale.set(size.w, size.h);
  for (const o of objs) {
    const g = project(o.X + o.dx, o.Z), n = o.node; n.visible = !o.hidden; n.zIndex = -o.Z * 100 + o.order; n.rotation = o.rot;
    n.position.set(g.x, g.y - o.lift * g.p);
    if (o.lit) { n.scale.set(g.p * o.sc * o.flip, g.p * o.sc * o.sy); n.u.uAlpha = o.alpha; n.u.uDist = o.Z; n.u.uClip = o.clipZ ? project(0, o.clipZ).y : 1e6; }
    else if (o.text) { n.scale.set(Math.min(o.fit, o.fitH) * g.p); n.alpha = o.alpha; }
    else if (o.glow) { n.width = n.height = o.size * g.p * 2; n.alpha = o.alpha * (o.flicker ? .82 + .18 * Math.sin(time * 9 + o.X) * Math.sin(time * 5.3) : 1); }
    else if (o.blob) { n.width = o.width * g.p * 1.5; n.height = o.width * g.p * .36; n.alpha = o.alpha; }
    else if (o.eyes) { const d = Math.hypot(g.x - lamp.x, g.y - o.lift * g.p - lamp.y) / u.uLamp[2]; o.seen += ((d < .8 && !o.brave ? 0 : 1) - o.seen) * k(d < .8 ? 14 : 1.2); const b = Math.sin(time * .7 + o.phase) > .985 || Math.sin(time * .31 + o.phase * 2) > .99 ? .08 : 1; n.scale.set(g.p * o.sc, g.p * o.sc * b); n.alpha = o.seen * o.alpha; }
    if (o.tick) o.tick(o, time, dt);
  }
  onFrame.fn?.(time, dt);
}
export function hit(x, y) { // front-most object with an onTap handler under the point
  return objs.filter(o => o.onTap && !o.hidden).map(o => { const g = project(o.X + o.dx, o.Z), s = g.p * o.sc, pad = Math.max(0, 22 - o.w * s / 2), cx = g.x + (o.flip > 0 ? o.w / 2 - o.left : o.left - o.w / 2) * s; const top = g.y - (o.lift + Math.min(o.hitTop ?? 9, o.top) * o.sc) * g.p, bot = g.y - o.lift * g.p + .06 * s; return Math.abs(x - cx) < o.w * s * .46 + pad && y > top - pad && y < bot + pad ? o : null; }).filter(Boolean).sort((a, b) => a.Z - b.Z || b.order - a.order)[0];
}
