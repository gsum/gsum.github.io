// All sound is synthesised with Web Audio, so there are no audio files to load.
let ac, out, master, nb, amb; const R = Math.random;
export let muted = false; try { muted = localStorage.getItem('flk-muted') === '1'; } catch { }
export function setMuted(v) { muted = v; try { localStorage.setItem('flk-muted', v ? '1' : '0'); } catch { } if (master) master.gain.setTargetAtTime(v ? 0 : .8, ac.currentTime, .04); }
export function unlock() {
  if (ac) { if (ac.state !== 'running') ac.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C();
  const lim = ac.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 14; lim.attack.value = .002; lim.release.value = .18; master = ac.createGain(); master.gain.value = muted ? 0 : .8; out = ac.createGain(); out.connect(lim).connect(master).connect(ac.destination);
  const verb = ac.createConvolver(), ir = ac.createBuffer(2, ac.sampleRate * 2.4, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (R() * 2 - 1) * Math.pow(1 - i / d.length, 3.2); } verb.buffer = ir; const wet = ac.createGain(); wet.gain.value = .22; out.connect(verb).connect(wet).connect(lim);
  nb = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
}
const env = (g, t, a, peak, d) => { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
const dest = pan => { if (!pan || !ac.createStereoPanner) return out; const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(out); return p; };
const filt = (type, f, q = 1) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
function osc(type, f0, f1, t, a, d, vol, to = out, fx) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + a + d); env(g, t, a, vol, d); (fx ? o.connect(fx) : o).connect(g).connect(to); o.start(t); o.stop(t + a + d + .05); return o; }
function hiss(type, f0, f1, q, t, a, d, vol, to = out) { const s = ac.createBufferSource(), b = filt(type, f0, q), g = ac.createGain(); s.buffer = nb; s.loop = true; b.frequency.exponentialRampToValueAtTime(f1, t + a + d); env(g, t, a, vol, d); s.connect(b).connect(g).connect(to); s.start(t, R() * 2); s.stop(t + a + d + .05); }
// A voiced syllable: buzzy source through two vowel formants.
function voice(f0, f1, t, a, d, vol, F1, F2, to = out, breath = .3) { const o = ac.createOscillator(), g = ac.createGain(), x = filt('bandpass', F1, 5), y = filt('bandpass', F2, 7); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + a + d); env(g, t, a, vol, d); o.connect(x).connect(g); o.connect(y).connect(g); g.connect(to); o.start(t); o.stop(t + a + d + .05); if (breath) hiss('bandpass', F2, F2, 1.5, t, a, d, vol * breath * .4, to); }
const on = f => (...a) => { if (ac && ac.state === 'running' && !muted) f(ac.currentTime + .02, ...a); };
export const sfx = {
  click: on(t => { hiss('bandpass', 1800, 900, 2, t, .003, .06, .3); }),
  step: on(t => { for (let i = 0; i < 3; i++) { hiss('lowpass', 900, 200, 1, t + i * .27, .01, .16, .5); hiss('highpass', 2500, 4000, 1, t + i * .27 + .02, .01, .09, .1); } }),
  rustle: on((t, pan = 0) => { const p = dest(pan); for (let i = 0; i < 9; i++) hiss('bandpass', 1600 + R() * 2600, 1200 + R() * 1500, 1.2, t + i * .26 + R() * .1, .03, .1 + R() * .12, .16 + i * .022, p); }),
  heart: on((t, n = 4) => { for (let i = 0; i < n; i++) { const k = t + i * (.72 - i * .045); osc('sine', 70, 38, k, .01, .16, .9); osc('sine', 60, 34, k + .2, .01, .2, .65); } }),
  giggle: on((t, pan = 0, fake = false) => { const p = dest(pan), k = fake ? .66 : 1, n = 5 + Math.floor(R() * 3), b = 480 + R() * 90; for (let i = 0; i < n; i++) voice((b + 110 * Math.sin(i * 1.4)) * k, (b - 90) * k, t + i * (fake ? .24 : .145), .015, fake ? .17 : .085, .3 * (1 - i * .07), 850 * k, 2500 * k, p, .5); if (fake) osc('sawtooth', 62, 48, t + n * .24, .3, .8, .05, p); }),
  sob: on((t, pan = 0, fake = false) => { const p = dest(pan), k = fake ? .62 : 1; for (let i = 0; i < 3; i++) voice((520 - i * 30) * k, (360 - i * 25) * k, t + i * .52, .08, .32, .2, 600 * k, 1500 * k, p, .7); hiss('bandpass', 1500, 2600, 2, t + 1.65, .15, .12, .12, p); }),
  growl: on((t, pan = 0) => { const p = dest(pan), f = filt('lowpass', 320, 4); f.connect(p); for (const d of [41, 43.5, 58]) { const o = osc('sawtooth', d, d * .8, t, .5, 1.5, .16, f); const l = ac.createOscillator(), g = ac.createGain(); l.frequency.value = 19 + R() * 6; g.gain.value = 9; l.connect(g).connect(o.frequency); l.start(t); l.stop(t + 2.2); } hiss('lowpass', 500, 200, 2, t, .6, 1.3, .12, p); }),
  whisper: on((t, pan = 0) => { const p = dest(pan); for (let i = 0; i < 7; i++) hiss('bandpass', 1500 + R() * 2500, 1500 + R() * 2500, 5, t + i * .17, .04, .1, .2, p); }),
  scream: on((t, kind = 0) => { // layered: sub thud, metallic stab, then a throat
    osc('sine', 130, 28, t, .004, .9, 1.3); hiss('lowpass', 5000, 200, .7, t, .002, .5, 1.1); for (const f of [233, 247, 370, 392, 554, 587, 831]) osc('sawtooth', f * 1.02, f * .94, t, .004, 1.1, .11);
    const d = ac.createWaveShaper(), c = new Float32Array(256); for (let i = 0; i < 256; i++) c[i] = Math.tanh((i / 128 - 1) * 5); d.curve = c; const g = ac.createGain(); g.gain.value = .5; d.connect(g).connect(out); const low = kind ? .5 : 1;
    for (const k of [1, 1.012, 1.5]) { const o = ac.createOscillator(), e = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); o.type = 'sawtooth'; const f = o.frequency; f.setValueAtTime(420 * k * low, t); f.exponentialRampToValueAtTime(1180 * k * low, t + .16); f.linearRampToValueAtTime(1040 * k * low, t + .9); f.exponentialRampToValueAtTime(330 * k * low, t + 1.6); l.frequency.value = 33 + R() * 14; lg.gain.value = 95 * low; l.connect(lg).connect(f); env(e, t, .03, .5, 1.6); const b1 = filt('bandpass', 1250 * (kind ? .7 : 1), 2.2), b2 = filt('bandpass', 2900, 2.5); o.connect(b1).connect(e); o.connect(b2).connect(e); e.connect(d); o.start(t); l.start(t); o.stop(t + 1.8); l.stop(t + 1.8); }
    hiss('bandpass', 2600, 1400, 1.2, t, .03, 1.3, .5); }),
  boo: on(t => { osc('sine', 120, 40, t, .004, .4, .9); osc('square', 220, 90, t, .01, .25, .16); }),
  found: on(t => { [523, 659, 784, 1047, 1319].forEach((f, i) => { osc('triangle', f, f, t + i * .1, .008, .55, .28); osc('sine', f * 2, f * 2, t + i * .1, .008, .35, .08); }); }),
  yay: on((t, pan = 0) => { const p = dest(pan); voice(430, 700, t, .04, .16, .35, 500, 2300, p, .2); voice(720, 480, t + .2, .03, .42, .4, 900, 2300, p, .2); }),
  babble: on((t, pan = 0) => { const p = dest(pan), V = [[320, 2500], [750, 1700], [500, 1100], [420, 2100], [650, 1300]]; for (let i = 0; i < 9; i++) { const v = V[Math.floor(R() * 5)], f = 330 + R() * 210; voice(f, f * (.8 + R() * .5), t + i * .125, .015, .075, .26, v[0], v[1], p, .12); } }),
  hic: on(t => { osc('square', 300, 900, t, .005, .06, .12); }),
  frog: on(t => { for (let i = 0; i < 2; i++) voice(130, 95, t + i * .3, .01, .2, .5, 500, 1100, out, 0); }),
  trombone: on(t => { [311, 293, 277, 233].forEach((f, i) => osc('sawtooth', f, f * (i === 3 ? .88 : .98), t + i * .3, .03, i === 3 ? .8 : .22, .16, out, (() => { const b = filt('lowpass', 900, 3); return b; })())); }),
  win: on(t => { [[523, 0], [523, .14], [523, .28], [698, .42], [880, .7], [784, .98], [880, 1.12], [1047, 1.26]].forEach(([f, d]) => { osc('triangle', f, f, t + d, .01, .5, .3); osc('sawtooth', f / 2, f / 2, t + d, .01, .35, .06); }); }),
};
// Endless night bed: wind, insects, a low drone and the occasional owl.
export function ambience(level = 1) {
  if (!ac) return; if (amb) { amb.gain.gain.setTargetAtTime(level, ac.currentTime, .6); return; }
  const g = ac.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(level, ac.currentTime, 1.5); g.connect(out);
  const s = ac.createBufferSource(), f = filt('lowpass', 340, .8), w = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); s.buffer = nb; s.loop = true; w.gain.value = .16; l.frequency.value = .07; lg.gain.value = 190; l.connect(lg).connect(f.frequency); s.connect(f).connect(w).connect(g); s.start(); l.start();
  for (const h of [4150, 4730]) { const o = ac.createOscillator(), a = ac.createGain(), m = ac.createOscillator(), mg = ac.createGain(), q = ac.createOscillator(), qg = ac.createGain(), z = ac.createGain(); o.frequency.value = h; a.gain.value = .005; m.type = 'square'; m.frequency.value = 21 + h % 7; mg.gain.value = .005; q.frequency.value = .23 + h % 3 * .06; qg.gain.value = .5; z.gain.value = .5; m.connect(mg).connect(a.gain); q.connect(qg).connect(z.gain); o.connect(a).connect(z).connect(g);[o, m, q].forEach(n => n.start()); }
  for (const h of [48, 48.6, 71.8]) { const o = ac.createOscillator(), a = ac.createGain(); o.type = 'triangle'; o.frequency.value = h; a.gain.value = .045; o.connect(a).connect(g); o.start(); }
  amb = { gain: g }; const owl = () => { if (!muted && ac.state === 'running' && !document.hidden && R() < .6) { const p = dest(R() * 1.6 - .8), t = ac.currentTime; for (const [d, n] of [[0, .16], [.32, .12], [.5, .5]]) osc('sine', 390, 345, t + d, .05, n, .07, p); } setTimeout(owl, 9000 + R() * 14000); }; setTimeout(owl, 6000);
}
