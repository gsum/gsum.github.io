'use strict';
// Plain script + canvas: no server, build step or libraries needed.
const $ = id => document.getElementById(id), W = 360, H = 450, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pick = a => a[Math.floor(Math.random() * a.length)], clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- levels: corridors are [x1, y1, x2, y2] in a 360 x 450 board ---------- */
const LEVELS = [
  { start: [105, 372], finish: [262, 40, 334, 84], label: [298, 104], path: [[40, 40, 170, 412], [40, 40, 264, 84]] },
  { start: [284, 65], finish: [276, 396, 338, 424], label: [307, 384], path: [[26, 22, 322, 108], [26, 22, 92, 236], [26, 172, 322, 236], [278, 172, 322, 346], [26, 292, 322, 346], [26, 292, 66, 424], [26, 396, 278, 424]] },
  { start: [290, 402], finish: [216, 18, 278, 60], label: [178, 44], path: [[40, 380, 326, 424], [40, 196, 74, 424], [40, 196, 258, 216], [244, 134, 258, 216], [212, 134, 258, 147], [212, 90, 223, 147], [212, 90, 258, 102], [236, 58, 258, 102]] },
];
const NARROW = [212, 88, 258, 176]; // last stretch of level 3, where focus is measured
const TAUNTS = ['The wall was right there.', 'My grandma got further. She was asleep.', 'Walls: 1. You: 0.', 'Have you tried not touching the walls?', 'So close! Not really.', 'That wall says hi.', 'Bold strategy. Wrong, but bold.', 'The dot had a family.', 'Even the wall felt bad.', 'Is this your first time having thumbs?'];
const TAUNTS3 = ['Level 3 and THAT is how it ends?', 'You were on level 3. Were.', 'Steadier hands next time. Get closer to the screen.'];
const LINES = [[0, 'Zero deaths. Steady hands, terrible nerves.'], [3, 'Great focus. We used it against you.'], [10, 'All that practice, just to scream at a phone.'], [Infinity, 'You died that many times for THIS?']];

/* ---------- state ---------- */
const store = { get best() { try { return JSON.parse(localStorage.getItem('hardest-maze')) || {}; } catch { return {}; } }, set best(v) { try { localStorage.setItem('hardest-maze', JSON.stringify(v)); } catch { } } };
const game = { mode: 'menu', level: 0, x: 0, y: 0, r: 3, deaths: 0, time: 0, hold: 0, focus: 0, trigger: 1.4, zoom: 1, shake: 0, wipe: 0, locked: false };
let bits = [], trail = [];
const DIR = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }, KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' };
const held = new Map(); // pointer id or key -> direction, so several fingers can work at once
function place(i) { game.level = i; [game.x, game.y] = LEVELS[i].start; game.hold = game.focus = 0; game.locked = held.size > 0; trail = []; $('level').textContent = `${i + 1}/3`; }
const inside = (x, y, r) => x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3];
function free(x, y) { const L = LEVELS[game.level]; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, px = x + Math.cos(a) * game.r, py = y + Math.sin(a) * game.r; if (!inside(px, py, L.finish) && !L.path.some(r => inside(px, py, r))) return false; } return true; }

/* ---------- sound ---------- */
let ac, out, music, muted = false; try { muted = localStorage.getItem('hardest-maze-muted') === '1'; } catch { }
function unlock() {
  if (ac) { if (ac.state !== 'running') ac.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C();
  const lim = ac.createDynamicsCompressor(); lim.threshold.value = -8; lim.ratio.value = 14; lim.attack.value = .002; out = ac.createGain(); out.gain.value = muted ? 0 : .85; lim.connect(out).connect(ac.destination); out.in = lim; music = ac.createGain(); music.gain.value = 0; music.connect(lim); let next = ac.currentTime + .1, n = 0; const tune = [523, 659, 784, 659, 587, 698, 880, 698];
  setInterval(() => { if (ac.state !== 'running') return; if (next < ac.currentTime) next = ac.currentTime + .05; while (next < ac.currentTime + .4) { tone('triangle', tune[n % 8], tune[n % 8], next, .005, .16, .5, music); if (n % 4 === 0) tone('sine', [131, 175][n >> 2 & 1], [131, 175][n >> 2 & 1], next, .01, .3, .8, music); next += .23; n++; } }, 120);
}
function env(g, t, a, v, d) { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
function tone(type, f0, f1, t, a, d, v, to = out.in) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + a + d); env(g, t, a, v, d); o.connect(g).connect(to); o.start(t); o.stop(t + a + d + .05); }
const ring = f => { if (ac && ac.state === 'running') f(ac.currentTime + .01); };
const sfx = {
  go: () => ring(t => [523, 784].forEach((f, i) => tone('triangle', f, f, t + i * .09, .005, .2, .35))), up: () => ring(t => [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, t + i * .08, .005, .25, .35))), die: () => ring(t => { tone('square', 330, 70, t, .005, .3, .16); tone('sine', 160, 45, t, .004, .25, .5); }),
  scream: () => ring(t => {
    const len = ac.sampleRate * 2, b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; const n = ac.createBufferSource(), nf = ac.createBiquadFilter(), ng = ac.createGain(); n.buffer = b; nf.type = 'bandpass'; nf.frequency.value = 2400; env(ng, t, .004, .9, 1.4); n.connect(nf).connect(ng).connect(out.in); n.start(t);
    tone('sine', 130, 28, t, .004, .9, 1.3); for (const f of [233, 247, 370, 392, 554, 587, 831]) tone('sawtooth', f, f * .93, t, .004, 1.1, .11);
    const sh = ac.createWaveShaper(), c = new Float32Array(256); for (let i = 0; i < 256; i++) c[i] = Math.tanh((i / 128 - 1) * 5); sh.curve = c; const sg = ac.createGain(); sg.gain.value = .55; sh.connect(sg).connect(out.in);
    for (const k of [1, 1.012, 1.5]) { const o = ac.createOscillator(), l = ac.createOscillator(), lg = ac.createGain(), e = ac.createGain(), f = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(420 * k, t); o.frequency.exponentialRampToValueAtTime(1180 * k, t + .14); o.frequency.linearRampToValueAtTime(1040 * k, t + .9); o.frequency.exponentialRampToValueAtTime(330 * k, t + 1.6); l.frequency.value = 38; lg.gain.value = 95; l.connect(lg).connect(o.frequency); f.type = 'bandpass'; f.frequency.value = 1600; f.Q.value = 1.4; env(e, t, .02, .6, 1.6); o.connect(f).connect(e).connect(sh); o.start(t); l.start(t); o.stop(t + 1.8); l.stop(t + 1.8); }
  }),
};
const muteUi = () => { $('mute').textContent = muted ? 'Sound off' : 'Sound on'; };
$('mute').onclick = () => { muted = !muted; try { localStorage.setItem('hardest-maze-muted', muted ? '1' : '0'); } catch { } unlock(); if (out) out.gain.setTargetAtTime(muted ? 0 : .85, ac.currentTime, .02); muteUi(); }; muteUi();

/* ---------- input ---------- */
const pad = $('pad'), lights = () => { const on = new Set(held.values()); pad.querySelectorAll('button').forEach(b => b.classList.toggle('on', on.has(b.dataset.dir))); if (!held.size) game.locked = false; };
const under = e => { const r = pad.getBoundingClientRect(); return document.elementFromPoint(clamp(e.clientX, r.left + 13, r.right - 13), clamp(e.clientY, r.top + 11, r.bottom - 15))?.closest('[data-dir]')?.dataset.dir; };
pad.addEventListener('pointerdown', e => { const d = under(e); if (!d) return; e.preventDefault(); pad.setPointerCapture(e.pointerId); unlock(); held.set(e.pointerId, d); lights(); });
pad.addEventListener('pointermove', e => { if (!held.has(e.pointerId)) return; const d = under(e); if (d && d !== held.get(e.pointerId)) { held.set(e.pointerId, d); lights(); } }); // slide between buttons without lifting
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, e => { held.delete(e.pointerId); lights(); });
addEventListener('keydown', e => { const d = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (!d || e.metaKey || e.ctrlKey) return; e.preventDefault(); held.set(d, d); lights(); }); addEventListener('keyup', e => { held.delete(KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]); lights(); });
const letGo = () => { held.clear(); lights(); }; addEventListener('blur', letGo); document.addEventListener('visibilitychange', () => { letGo(); if (ac) document.hidden ? ac.suspend() : ac.resume(); }); addEventListener('contextmenu', e => e.preventDefault());

/* ---------- flow ---------- */
let toastT; const toast = (t, ms = 1300) => { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), ms); };
function begin() { unlock(); sfx.go(); game.time = 0; game.trigger = .9 + Math.random() * 1.1; place(0); game.mode = 'play'; $('start').hidden = $('tip').hidden = true; }
function die() {
  game.mode = 'dead'; game.deaths++; $('deaths').textContent = game.deaths; sfx.die(); navigator.vibrate?.(40); if (!calm) game.shake = 1; for (let i = 0; i < 22; i++) { const a = Math.random() * 6.28, v = 20 + Math.random() * 90; bits.push({ x: game.x, y: game.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 1 }); }
  toast(game.level === 2 && Math.random() < .6 ? pick(TAUNTS3) : pick(TAUNTS)); setTimeout(() => { if (game.mode !== 'dead') return; game.time = 0; place(0); game.mode = 'play'; }, 1000);
}
function advance() { game.mode = 'wipe'; sfx.up(); toast(game.level ? 'Level 3. Nobody gets past this one.' : 'Level 2. That was the easy one.', 900); setTimeout(() => { place(game.level + 1); game.mode = 'play'; }, 1000); }
function boo() {
  game.mode = 'boo'; letGo(); $('boo').hidden = false; sfx.scream(); navigator.vibrate?.([80, 30, 300]);
  if (!calm) $('booImg').animate([{ transform: 'scale(.35)' }, { transform: 'scale(1.12) rotate(2deg)', offset: .07 }, ...Array.from({ length: 22 }, (_, i) => ({ transform: `scale(${1.1 + i * .012}) translate(${(i % 2 ? 1 : -1) * 1.2}%, ${(i % 3 - 1) * 1.1}%) rotate(${(i % 2 ? -1 : 1) * 1.6}deg)` }))], { duration: 1500, fill: 'forwards' });
  setTimeout(() => { $('booImg').hidden = true; }, 1500); setTimeout(finish, 2300);
}
const secs = t => t.toFixed(1) + 's';
function finish() {
  const b = store.best, n = { time: Math.min(b.time ?? Infinity, game.time), deaths: Math.min(b.deaths ?? Infinity, game.deaths) }; store.best = n;
  $('eTime').textContent = secs(game.time); $('eDeaths').textContent = game.deaths; $('bTime').textContent = secs(n.time); $('bDeaths').textContent = n.deaths; $('line').textContent = LINES.find(l => game.deaths <= l[0])[1] + ' Nobody reaches the finish line.'; $('shared').textContent = ''; $('end').hidden = false; $('boo').hidden = true; $('booImg').hidden = false; $('booImg').getAnimations().forEach(a => a.cancel()); game.mode = 'end'; $('share').focus({ preventScroll: true });
}
function menu() { game.mode = 'menu'; game.deaths = 0; game.time = 0; $('deaths').textContent = 0; place(0); $('end').hidden = true; $('start').hidden = $('tip').hidden = false; }
$('start').onclick = begin; $('again').onclick = menu;
$('share').onclick = async () => {
  const url = location.href.split(/[?#]/)[0], text = 'Bet you can’t beat level 3. Sound on, it helps.';
  if (navigator.share) { try { await navigator.share({ title: 'Hardest Maze Ever', text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(`${text} ${url}`); $('shared').textContent = 'Message copied. Send it to someone brave.'; } catch { $('shared').textContent = url; }
};

/* ---------- update ---------- */
function step(dt) {
  if (game.mode !== 'play') return; game.time += dt; let dx = 0, dy = 0; if (!game.locked) for (const d of new Set(held.values())) { dx += DIR[d][0]; dy += DIR[d][1]; }
  const near = game.level === 2 && inside(game.x, game.y, NARROW);
  if (dx || dy) {
    game.hold += dt; const v = (30 + 75 * clamp((game.hold - .12) / .7, 0, 1)) * (near ? .62 : 1), l = Math.hypot(dx, dy); let left = v * dt; // a tap nudges, a long press speeds up
    while (left > 0) { const s = Math.min(left, .5); left -= s; game.x += dx / l * s; game.y += dy / l * s; if (inside(game.x, game.y, LEVELS[game.level].finish)) return game.level < 2 ? advance() : boo(); if (!free(game.x, game.y)) return die(); }
    trail.push([game.x, game.y]); if (trail.length > 26) trail.shift();
    // Focus builds only while they are carefully moving through the narrowest part.
    if (near) { game.focus += dt; const deep = game.y < 134 && game.x < 226, last = game.y < 104 && game.x > 236; if (deep && game.focus > game.trigger || last) boo(); }
  } else { game.hold = 0; trail.shift(); }
}

/* ---------- drawing ---------- */
const cv = $('view'), c = cv.getContext('2d'); let S = 1, ox = 0, oy = 0, bw = 0, bh = 0;
function resize() { const b = $('board'); bw = b.clientWidth; bh = b.clientHeight; const q = Math.min(devicePixelRatio || 1, 3); cv.width = bw * q; cv.height = bh * q; S = Math.min(bw / W, bh / H); ox = (bw - W * S) / 2; oy = (bh - H * S) / 2; $('start').style.left = ox + 105 * S + 'px'; $('start').style.top = oy + 372 * S + 'px'; }
new ResizeObserver(resize).observe($('board')); resize();
function draw(dt) {
  const q = cv.width / bw, L = LEVELS[game.level], tense = game.level === 2 && (game.mode === 'play' || game.mode === 'boo') && game.x > 205 && game.x < 262 && game.y < 200;
  game.zoom += ((tense ? 2.5 : 1) - game.zoom) * (1 - Math.exp(-dt * (tense ? 1.1 : 5))); game.shake *= Math.exp(-dt * 9);
  if (music) music.gain.setTargetAtTime(game.mode === 'play' && !tense || game.mode === 'wipe' || game.mode === 'dead' ? .11 : 0, ac.currentTime, tense ? .7 : .06);
  c.setTransform(q, 0, 0, q, 0, 0); c.fillStyle = '#000'; c.fillRect(0, 0, bw, bh); const z = game.zoom, k = clamp((z - 1) / 1.5, 0, 1), sx = Math.sin(performance.now() * .09) * game.shake * 6;
  c.translate(bw / 2 + sx, bh / 2); c.scale(S * z, S * z); c.translate(-(W / 2 + (game.x - W / 2) * k), -(H / 2 + (game.y - H / 2) * k));
  c.fillStyle = '#2bf3f7'; for (const [a, b, d, e] of L.path) c.fillRect(a, b, d - a, e - b);
  const [fx, fy, gx, gy] = L.finish, n = 7; c.save(); c.beginPath(); c.rect(fx, fy, gx - fx, gy - fy); c.clip(); c.fillStyle = '#fff'; c.fillRect(fx, fy, gx - fx, gy - fy); c.fillStyle = '#000'; for (let i = 0; fx + i * n < gx; i++) for (let j = 0; fy + j * n < gy; j++) if ((i + j) % 2) c.fillRect(fx + i * n, fy + j * n, n, n); c.restore();
  c.fillStyle = '#fff'; c.font = '800 15px Rubik, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(`Level ${game.level + 1}`, ...L.label);
  trail.forEach(([x, y], i) => { c.fillStyle = `rgb(0 70 80 / ${i / trail.length * .28})`; c.beginPath(); c.arc(x, y, 3.4 * i / trail.length, 0, 7); c.fill(); });
  if (game.mode !== 'dead' && game.mode !== 'menu') { c.fillStyle = '#000'; c.beginPath(); c.arc(game.x, game.y, 4.2, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(game.x, game.y, 1.5, 0, 7); c.fill(); }
  bits = bits.filter(b => (b.t -= dt * 1.5) > 0); for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= .96; b.vy *= .96; c.globalAlpha = b.t; c.fillStyle = '#ee9a5c'; c.beginPath(); c.arc(b.x, b.y, 2.6 * b.t, 0, 7); c.fill(); } c.globalAlpha = 1;
}
let prev = performance.now(), shown = ''; function loop(t) { const dt = Math.min((t - prev) / 1000, .05); prev = t; step(dt); draw(dt); const s = game.time.toFixed(1); if (s !== shown) $('time').textContent = shown = s; requestAnimationFrame(loop); }
place(0); requestAnimationFrame(loop);
