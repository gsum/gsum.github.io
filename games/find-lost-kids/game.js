import * as R from './render.js';
import { sfx, unlock, ambience, setMuted, muted } from './audio.js';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], gsap = window.gsap, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = (a = 1, b = 0) => b + Math.random() * (a - b), pick = a => a[Math.floor(Math.random() * a.length)], shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const label = i => 'ABCDE'[i % 5] + (Math.floor(i / 5) + 1), N = 25;

/* ---------- content ---------- */
const KIDS = {
  maya: { name: 'Maya', clue: 'scarf', wear: 'red scarf, white dots', say: 'I was winning hide and seek. Nobody found me for nine hours!' },
  leo: { name: 'Leo', clue: 'raincoat', wear: 'yellow raincoat', say: 'The big hairy man said the wifi password was in here. He lied.' },
  nima: { name: 'Nima', clue: 'beanie', wear: 'blue and white striped hat', say: 'I’m not lost. I live here now. Do you have snacks? Okay, I’m lost.' },
  zoe: { name: 'Zoe', clue: 'bow', wear: 'pink bow', say: 'I taught the ghost to braid hair. You interrupted lesson two.' },
  theo: { name: 'Theo', clue: 'dino', wear: 'green dinosaur suit', say: 'RAWR! Were you scared? You looked really scared.' },
};
const HIDES = { // name, height a hider must clear, what turns up when it is empty
  well: { t: 'the old well', h: .9, empty: ['You shout “hello”. The well shouts back “who’s asking?”', 'Nothing down there but 47 wishes and a wet sock.'] },
  log: { t: 'the hollow log', h: .85, empty: ['A family of beetles asks you to knock next time.', 'Empty. It smells like a gym bag, but empty.'] },
  bush: { t: 'the berry bush', h: 1.05, empty: ['Just berries. One of them blinks.', 'You search the bush. The bush feels judged.'] },
  tent: { t: 'the torn tent', h: 1.25, empty: ['Someone left in a hurry. They took the marshmallows.', 'A sleeping bag. Still warm. Moving on.'] },
  tomb: { t: 'the gravestone', h: 1.1, empty: ['Nobody behind it. Somebody under it, probably.', 'You say sorry to the grave. It feels polite.'] },
  crate: { t: 'the wooden crate', h: 1, empty: ['Inside: a smaller crate. You are not doing this today.', 'Label says “DO NOT OPEN”. Inside: a note saying “rude”.'] },
  boulder: { t: 'the mossy boulder', h: .95, empty: ['It’s a rock. It has been a rock for a very long time.', 'Behind the rock: another, shyer rock.'] },
  stump: { t: 'the hollow stump', h: .9, empty: ['Two squirrels, mid-argument. You back away.', 'An acorn collection, sorted by size. Impressive.'] },
};
const JUNK = { skull: 'A skull. It’s smiling, but they all do that.', teddy: 'The teddy bear is damp. And heavier than it should be.', ball: 'You nudge the ball. Something in the dark nudges it back.', shoe: 'One small shoe. Too old to belong to any of them.', lantern: 'The lantern is lit. So who lit it?', mushrooms: 'You do not lick the mushrooms. Good.', sign: 'Helpful signage.', bones: 'Chicken bones. Please be chicken bones.', doll: 'The doll was not looking at you before.' };
const SIGNS = ['TURN\nBACK', 'FREE HUGS\n(BEHIND YOU)', 'NO SCREAMING\nAFTER 9 PM', 'DO NOT FEED\nTHE ZOMBIE', 'LAST TOILET\n400 MILES', 'YOU ARE HERE\n(SADLY)'];
const MONSTERS = {
  zombie: { name: 'Zombie', say: ['Braaaains… oh. Never mind. I’ll keep looking.', 'Sorry. I’m not a morning person. Or a person.', 'Have you seen my nose? I had it this morning.'] },
  ghost: { name: 'Ghost', say: ['You scream louder than I do. Teach me.', 'Nine hundred years of practice, and THAT got you?', 'Too much? I’ve been told I’m too much.', 'Hi. I’m new here. I died on Tuesday.'] },
  frank: { name: 'Frankenstein’s monster', say: ['Me sorry. Do you have phone charger? Bolts not decorative.', 'Fire bad. Your haircut also bad.'] },
  werewolf: { name: 'Werewolf', say: ['Awoo. Sorry. Reflex. Who’s a scared human? You are!', 'I was going to eat you, but you smell like fear and crisps.', 'Got a tennis ball? No reason. Just asking.'] },
  spider: { name: 'Spider', say: ['Eight eyes, and I still didn’t need to see that face.', 'I knitted you a web. You ran through it. Rude.'] },
  pumpkin: { name: 'Scarecrow', say: ['I only had to scare crows. You were a bonus.', 'My head is a vegetable. What’s your excuse?'] },
};
const ROASTS = ['Ew, what is THAT? Oh. It’s your face. My mistake.', 'Your face! Did you lose a fight with a door?', 'Ugly face alert! Everybody hide! Oh wait, they did.', 'I’ve seen prettier things under logs. I LIVE under a log.', 'Were you born like that, or did the jungle do it?', 'The zombie asked for your skincare routine. So he can avoid it.', 'Turn the flashlight off. We were happier not seeing you.', 'You have the face of a potato that heard bad news.'];
const TIP = 'My cousins are liars, by the way. Watch the ears.';
const GOSSIP = [c => `Fine, I’ll help. Try ${c}. I heard sniffling.`, c => `Go to ${c}. I smell small socks.`, c => `A tiny human went into ${c}. Loud one.`];

/* ---------- state ---------- */
const KEY = 'find-lost-kids-v1'; let S, cell, idx = -1, busy = false, timers = [], sprites = {}, bubbleAt = null, token = 0;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { } };
function newGame(who = '') {
  const kinds = shuffle([...Object.keys(KIDS).map(kid => ({ kind: 'kid', kid })), ...[...Object.keys(MONSTERS), 'ghost', 'ghost', 'werewolf', 'zombie'].map((m, i) => ({ kind: 'scare', monster: m, mimic: i % 2 === 0, ambush: false })), ...['zombie', 'ghost', 'frank'].map(m => ({ kind: 'joke', monster: m })), ...[1, 1, 1, 0, 0].map(honest => ({ kind: 'minion', honest: !!honest })), ...Array.from({ length: 2 }, () => ({ kind: 'quiet' }))]);
  shuffle(kinds.filter(k => k.kind === 'scare')).slice(0, 3).forEach(k => { k.ambush = true; });
  let well = true, decoys = 3; const clueNames = Object.values(KIDS).map(k => k.clue);
  const cells = kinds.map((k, i) => {
    const n = Math.random() < .5 ? 4 : 3, hides = shuffle(Object.keys(HIDES)); if (k.kind === 'kid' && well) { hides.splice(hides.indexOf('well'), 1); hides.unshift('well'); well = false; }
    const xs = n === 4 ? [-.72, -.25, .24, .72] : [-.55, 0, .55], order = shuffle([...xs.keys()]), spots = hides.slice(0, n).map((p, j) => { const Z = rnd(6.2, 4.7); return { p, X: (xs[order[j]] + rnd(.07, -.07)) * Z * .98, Z }; });
    const fake = k.kind === 'scare' ? Math.random() < .75 : k.kind === 'quiet' && decoys-- > 0;
    const junk = shuffle(['skull', 'teddy', 'ball', 'shoe', 'lantern', 'mushrooms', 'sign', 'bones']).slice(0, 3).map((p, j) => { const Z = rnd(3.9, 3.35); return { p, X: ([-.62, .02, .6][j] + rnd(.14, -.14)) * Z, Z, r: rnd(.12, -.12) }; });
    return { ...k, spots, junk, clue: k.kind === 'kid' ? KIDS[k.kid].clue : fake ? pick(clueNames) : null, hue: k.kind === 'kid' ? 0 : pick([.75, -.75, 1.5, -1.6, 2.6]), side: pick([-1, 1]), j: 1 + i % 4, flip: pick([-1, 1]), moon: rnd(.62, .3), sign: pick(SIGNS), visits: 0, done: false };
  });
  S = { who, cells, found: [], scares: 0, time: 0, taps: 0, won: false, began: !!who }; save();
}
try { S = JSON.parse(localStorage.getItem(KEY)); } catch { } if (!S?.cells) newGame();

/* ---------- map ---------- */
function drawHub() {
  $$('[data-found]').forEach(e => { e.textContent = S.found.length; });
  $('#grid').replaceChildren(...S.cells.map((c, i) => { const b = document.createElement('button'), saved = c.kind === 'kid' && c.done; b.style.cssText = `--x:${i % 5 * 25}%;--y:${Math.floor(i / 5) * 25}%`; b.className = saved ? 'saved' : c.visits ? 'open' : ''; b.append(Object.assign(document.createElement('i'), { textContent: label(i) }));
    if (saved) b.append(Object.assign(new Image(), { src: `art/kid_${c.kid}.webp`, alt: '' })); const tip = !c.visits && S.cells.some(m => m.hint === i); if (tip) b.append(Object.assign(document.createElement('em'), { textContent: 'tip' }));
    b.setAttribute('aria-label', `Clearing ${label(i)}${saved ? `, ${KIDS[c.kid].name} found here` : c.visits ? ', already visited' : tip ? ', a minion told you to look here' : ''}`); b.onclick = () => { location.hash = label(i); }; b.onpointermove = e => { const r = b.getBoundingClientRect(); b.style.setProperty('--mx', e.clientX - r.left + 'px'); b.style.setProperty('--my', e.clientY - r.top + 'px'); }; return b; }));
  $('#posters').replaceChildren(...Object.entries(KIDS).map(([k, v]) => { const li = document.createElement('li'), saved = S.found.includes(k); li.className = saved ? 'saved' : ''; li.innerHTML = `<figure><img src="art/kid_${k}.webp" alt=""></figure><div><b>${v.name}</b><span>${v.wear}</span></div>`; return li; }));
}
const muteUi = () => $$('[data-mute]').forEach(b => { b.textContent = muted ? 'Sound off' : 'Sound on'; b.setAttribute('aria-pressed', String(!muted)); });

/* ---------- scene helpers ---------- */
const later = (s, f) => { timers.push(setTimeout(f, s * 1000)); }, wait = s => new Promise(r => later(s, r)); // waits never resolve once the clearing is left
const pan = o => { const v = R.viewSize(); return Math.max(-.9, Math.min(.9, (R.project(o.X, o.Z).x / v.w - .5) * 1.8)); };
let capT; function caption(t, s = 3.6) { const c = $('#caption'); clearTimeout(capT); c.textContent = t; c.classList.add('on'); capT = setTimeout(() => c.classList.remove('on'), s * 1000); }
function say(o, who, text, up) { const b = $('#bubble'); b.replaceChildren(Object.assign(document.createElement('b'), { textContent: who }), text); b.hidden = false; bubbleAt = { o, up }; placeBubble(); if (!calm) gsap.fromTo(b, { opacity: 0 }, { opacity: 1, duration: .18 }); }
const hush = () => { $('#bubble').hidden = true; bubbleAt = null; };
function placeBubble() { if (!bubbleAt) return; const { o, up } = bubbleAt, b = $('#bubble'), v = R.viewSize(), g = R.project(o.X + o.dx, o.Z, o.lift + up), w = b.offsetWidth, h = b.offsetHeight, x = Math.max(12, Math.min(v.w - w - 12, g.x - w / 2)), y = Math.max(72, Math.min(v.h - h - 20, g.y - h - 16)); b.style.transform = `translate(${x}px,${y}px)`; b.style.setProperty('--tail', Math.max(18, Math.min(w - 18, g.x - x)) + 'px'); }
const point = (o, up = .5) => { const g = R.project(o.X, o.Z, up), v = R.viewSize(); const p = Math.max(-R.cam.max, Math.min(R.cam.max, R.cam.pan + v.w / 2 - g.x)); R.cam.panT = p; R.lamp.tx = g.x + p - R.cam.pan; R.lamp.ty = g.y; };

function addProp(p, X, Z, o = {}) { R.shadow({ X, Z: Z + .02, width: o.width ?? 1.6 }); return R.sprite(p, { X, Z, ...o }); }
const ART_COMMON = ['fern', 'plant', 'tuft', 'doll', 'tomb'];
async function enter(i) {
  const my = ++token; leaveScene(); idx = i; cell = S.cells[i]; busy = true; unlock(); sfx.step(); await fade(1); if (my !== token) return;
  // Keep the first clearing gentle: swap a scare for a quiet one.
  if (!S.cells.some(c => c.visits) && cell.kind === 'scare') { const j = S.cells.findIndex(c => c.kind === 'quiet'); [S.cells[i], S.cells[j]] = [S.cells[j], S.cells[i]]; cell = S.cells[i]; }
  $('#hub').hidden = true; $('#cell').hidden = false; $('#photo').hidden = true; $('.bar').hidden = false; $('#where').textContent = label(i); $$('[data-found]').forEach(e => { e.textContent = S.found.length; });
  try {
    await R.init($('#stage')); const bust = cell.monster ? [cell.monster] : [], folk = cell.kind === 'kid' ? ['kid_' + cell.kid] : cell.kind === 'minion' ? ['minion', 'ear'] : [];
    await Promise.all([document.fonts?.load('20px "Special Elite"').catch(() => { }), R.loadArt([...ART_COMMON, ...cell.spots.map(s => s.p), ...cell.junk.map(s => s.p), ...(cell.clue ? ['clue_' + cell.clue] : []), ...bust, ...folk])]); if (my !== token) return;
    cell.visits++; S.began = true; save(); await R.scene({ jungle: cell.j, flip: cell.flip, moon: [cell.moon, .12], fogD: .04 + (i % 3) * .012, fog: [[.012, .024, .032], [.014, .026, .024], [.018, .022, .034]][i % 3] }); if (my !== token) return;
  } catch (e) { console.error(e); if (my !== token) return; await fade(0); caption('The jungle failed to load. Check your connection, go back to the map and try again.', 20); return; }
  build(); R.start(); ambience(1); await fade(0); if (my !== token) return; busy = false; begin();
}
const fade = v => new Promise(r => { gsap.killTweensOf('#veil'); gsap.to('#veil', { opacity: v, duration: calm ? .01 : v ? .45 : .8, onComplete: r }); setTimeout(r, 1100); });

function build() {
  const v = cell.visits, z = R.viewSize(); R.lamp.x = R.lamp.tx = z.w / 2; R.lamp.y = R.lamp.ty = z.h * .55; R.lamp.flick = 0; R.lamp.r = .36; sprites = { spots: [] };
  cell.spots.forEach((s, j) => { const o = addProp(s.p, s.X, s.Z, { width: s.p === 'tomb' ? 1.1 : 1.9 }); if (s.p === 'well') o.hitTop = 1.2; o.onTap = () => search(j); sprites.spots.push(o); if (Math.random() < .5) R.sprite('tuft', { X: s.X + rnd(.5, -.5), Z: s.Z - .35, sc: rnd(.9, .6) }); });
  cell.junk.forEach((q, j) => { if (v > 1 && j === (idx + v) % 3 && q.p !== 'sign') return; // something goes missing on every return
    const o = addProp(q.p, q.X, q.Z, { width: .42, rot: q.p === 'sign' ? 0 : q.r, emis: q.p === 'lantern' ? 2.2 : 0 }); o.onTap = () => { sfx.click(); caption(JUNK[q.p]); if (!calm) gsap.fromTo(o, { rot: o.rot - .06 }, { rot: q.p === 'sign' ? 0 : q.r, duration: .7, ease: 'elastic.out(1.4,.3)' }); };
    if (q.p === 'sign') R.text(v > 1 ? `WELCOME BACK\n${S.who || 'DINNER'}`.toUpperCase() : cell.sign, { X: q.X, Z: q.Z - .001, lift: .85, width: .7, height: .23, rot: .07, order: 5, alpha: .85 });
    if (q.p === 'lantern') { R.glow({ X: q.X, Z: q.Z, lift: .16, size: .55, color: 0xffa040, flicker: true, tick(g) { const c = R.project(g.X, g.Z, .2), l = R.lightU(); l.uPt.set([c.x, c.y, c.p * 1.5, 1.5]); } }); } });
  if (cell.clue && !(cell.kind === 'kid' && cell.done)) { const s = cell.spots[0], X = s.X + cell.side * (s.p === 'tomb' ? .52 : .82), Z = s.Z - .12; const c = R.sprite('clue_' + cell.clue, { X, Z, sc: .85, rot: rnd(.15, -.15), hue: cell.hue, dim: .8 }); c.onTap = () => search(0); R.sprite('tuft', { X: X + .1, Z: Z - .06, sc: .42 }); }
  for (const s of [-1, 1]) { R.sprite('fern', { X: s * 2.05, Z: 2, sc: 1.15, lift: -.25, dim: .55 }); R.sprite('plant', { X: s * 2.5, Z: 2.05, sc: 1.1, lift: -.2, dim: .5, mirror: s > 0 }); }
  // the watchers creep closer each time you return
  const watch = Math.min(2 + v, 6); for (let k = 0; k < watch; k++) { const Z = Math.max(7, 17 - v * 2.4 + rnd(3, -3)); R.eyes({ X: rnd(.85, -.85) * Z, Z, lift: rnd(1.9, .5), phase: rnd(9), sc: 1.1 + Z * .035, brave: v > 3, color: pick([0xffe08a, 0xffb36a, 0xd8f0a0, 0xff7a5a]) }); }
  for (let k = 0; k < 16; k++) { const a = rnd(9), b = rnd(9), X = rnd(5, -5), Z = rnd(10, 3), L = rnd(1.8, .3); R.glow({ X, Z, lift: L, size: .055, color: 0xc8f060, tick(g, t) { g.dx = Math.sin(t * .4 + a) * .7; g.lift = L + Math.sin(t * .6 + b) * .3; g.alpha = Math.max(0, Math.sin(t * 1.3 + a * 5)); } }); }
  if (v > 1) { const Z = v === 2 ? 5.4 : v === 3 ? 4 : 2.75, d = addProp('doll', cell.flip * -(v === 2 ? .36 : .3) * Z, Z, { width: .4 }); d.onTap = () => { sfx.whisper(pan(d)); caption(v > 3 ? 'She is much closer now.' : JUNK.doll); }; }
  if (v > 2 && !cell.spots.some(s => s.p === 'tomb')) { const X = cell.flip * 1.35, Z = 3.75; const g = addProp('tomb', X, Z, { width: 1, sc: .8 }); g.onTap = () => { sfx.whisper(pan(g)); caption('That grave was not here before.'); }; R.text(`HERE LIES\n${(S.who || 'YOU').toUpperCase()}\nLOOKED TWICE`, { X, Z: Z - .001, lift: .52, width: .5, height: .4, order: 5, alpha: .85 }); }
  $('#spots').replaceChildren(...cell.spots.map((s, j) => { const b = document.createElement('button'); b.textContent = `Search ${HIDES[s.p].t}`; b.onclick = () => search(j); b.onfocus = () => point(sprites.spots[j]); return b; }));
}
function begin() {
  const v = cell.visits, tgt = sprites.spots[0];
  if (v === 1 && idx >= 0 && S.cells.filter(c => c.visits).length === 1) caption(R.cam.max ? 'Drag to look around. Tap anything suspicious.' : 'Move your flashlight. Click anything suspicious.', 6);
  else if (v > 1) caption(pick(['Something moved while you were gone.', 'You are sure it did not look like this.', 'It remembers you.']));
  if (cell.kind === 'minion') later(1.8, () => minion());
  const live = () => !cell.done || cell.kind === 'scare' && v > 2;
  const noise = () => { if (!busy && live()) { const p = pan(tgt), side = p < -.25 ? 'to the left' : p > .25 ? 'to the right' : 'straight ahead';
    if (cell.kind === 'kid' || cell.kind === 'scare' && cell.mimic) { const fake = cell.kind !== 'kid', g = Math.random() < .65; (g ? sfx.giggle : sfx.sob)(p, fake); if (muted) caption(`${g ? 'Faint giggling' : 'Quiet sobbing'} ${side}${fake ? '. A little too slow.' : '.'}`); }
    else if (cell.kind === 'scare') sfx.growl(p); else if (Math.random() < .5) sfx.whisper(p); } later(rnd(12, 7), noise); }; later(rnd(4, 2.2), noise);
  if (cell.kind === 'scare' && cell.ambush && !cell.done) later(rnd(15, 10), function go() { if (busy) return later(3, go); busy = true; scare(tgt); });
}
function leaveScene() { timers.forEach(clearTimeout); timers = []; hush(); clearTimeout(capT); $('#caption').classList.remove('on'); $$('.confetti').forEach(e => e.remove()); gsap.killTweensOf(R.lamp); busy = false; }

/* ---------- searching ---------- */
async function search(j) {
  if (busy) return; busy = true; hush(); S.taps++; const o = sprites.spots[j], s = cell.spots[j]; point(o);
  const live = j === 0 && (!cell.done || cell.kind === 'scare' && cell.visits > 2) && ['kid', 'scare', 'joke'].includes(cell.kind), T = live ? 2.7 : 1.1; $('#caption').classList.remove('on');
  sfx.rustle(pan(o)); if (live) sfx.heart(4); if (!calm) gsap.to(o, { keyframes: Array.from({ length: Math.round(T * 9) }, (_, i) => ({ rot: (i % 2 ? 1 : -1) * (live ? .006 + i * .0009 : .01), duration: .11 })), onComplete: () => { o.rot = 0; } });
  if (live) { R.lamp.flick = 1; later(1.1, () => caption('Something is moving…', 1.8)); } await wait(T); R.lamp.flick = 0; o.rot = 0;
  if (!live) { caption(j === 0 && cell.clue && cell.kind === 'quiet' ? 'Just an old rag. Whose, you’d rather not know.' : pick(HIDES[s.p].empty)); if (Math.random() < .3) sfx.frog(); busy = false; return; }
  if (cell.kind === 'kid') return rescue(o, s); if (cell.kind === 'scare') return scare(o); return joke(o, s);
}
const behind = (name, o, s, opt) => R.sprite(name, { X: s.X, Z: s.Z + .03, clipZ: s.Z, ...opt });
async function rescue(o, s) {
  const k = KIDS[cell.kid], kid = behind('kid_' + cell.kid, o, s, { lift: -1.4 }), top = HIDES[s.p].h - .62; sfx.yay(pan(o)); gsap.to(kid, { lift: top, duration: calm ? .01 : .9, ease: 'back.out(1.5)' }); await wait(.75);
  cell.done = true; S.found.push(cell.kid); save(); sfx.found(); $$('[data-found]').forEach(e => { e.textContent = S.found.length; }); if (!calm) gsap.fromTo('.bar b', { scale: 2.2, display: 'inline-block' }, { scale: 1, duration: .7, ease: 'back.out(3)' });
  for (let i = 0; i < 18; i++) { const a = rnd(6.28), g = R.glow({ X: s.X, Z: s.Z - .1, lift: top + .9, size: .1, color: pick([0xffd070, 0xfff0c0, 0xff9a60]) }); gsap.to(g, { dx: Math.cos(a) * rnd(1.3, .4), lift: g.lift + Math.sin(a) * rnd(1.1, .3), alpha: 0, duration: rnd(1.6, .8), ease: 'power2.out' }); }
  say(kid, `You found ${k.name}!`, k.say, 1.3); await wait(3.4);
  const X = s.X + (s.X > 0 ? -1 : 1) * 1.15; kid.clipZ = 0; kid.Z = s.Z - .3; R.shadow({ X, Z: s.Z - .29, width: .6 }); gsap.to(kid, { X, duration: calm ? .01 : .65, ease: 'none' }); gsap.to(kid, { keyframes: [{ lift: top + .5, duration: .28, ease: 'power2.out' }, { lift: 0, duration: .37, ease: 'bounce.out' }] }); await wait(1.4);
  if (S.found.length === 5) { S.won = true; save(); caption('That’s everyone. Time for a photo.', 3); await wait(2.6); location.hash = 'photo'; return; }
  caption(`${5 - S.found.length} still out there.`); busy = false;
}
async function joke(o, s) {
  const m = MONSTERS[cell.monster], b = behind(cell.monster, o, s, { sc: .27, lift: -.6, emis: cell.monster === 'pumpkin' ? 2.5 : 0 }); sfx.boo(); gsap.to(b, { lift: HIDES[s.p].h + .45, duration: calm ? .01 : .35, ease: 'back.out(2)' }); if (!calm) R.cam.shake = .012; await wait(.5);
  cell.done = true; save(); say(b, m.name, pick(m.say), .4); await wait(3.8); hush(); gsap.to(b, { lift: -.8, duration: 1.2, ease: 'power1.in' }); await wait(1.2); b.remove(); sfx.trombone(); busy = false;
}
async function scare(o) {
  const s = cell.spots[0], m = MONSTERS[cell.monster], L = R.faceLayer(), v = R.viewSize(), P = R.pixi(); hush(); gsap.to(R.lamp, { on: 0, duration: .12 }); caption('', 0); await wait(.95);
  L.removeChildren(); const back = L.addChild(new P.Graphics().rect(-50, -50, v.w + 100, v.h + 100).fill(0x020304)), f = R.sprite(cell.monster, { face: true, dim: { spider: 3.2, werewolf: 1.7 }[cell.monster], emis: cell.monster === 'pumpkin' ? 2.5 : 0 }), k = Math.min(v.h * .43, v.w * .6) * (cell.monster === 'spider' ? 1.15 : 1), p = { z: calm ? 1 : .28, a: calm ? 0 : 1, t: 0 }; back.alpha = .93;
  f.position.set(v.w / 2, v.h * .5); const draw = () => { if (f.destroyed) return; p.t++; const j = calm ? 0 : 1 - p.a * .4; f.scale.set(k * p.z * f.flip, k * p.z); f.rotation = calm ? 0 : Math.sin(p.t * 1.9) * .035 * j; f.position.set(v.w / 2 + (calm ? 0 : Math.sin(p.t * 2.7) * 9 * j), v.h * .5 + (calm ? 0 : Math.cos(p.t * 2.3) * 9 * j)); f.u.uAlpha = p.a; back.alpha = .93 * p.a; }; draw();
  sfx.scream(cell.monster === 'frank' || cell.monster === 'zombie' || cell.monster === 'spider' ? 1 : 0); if (!calm) R.cam.shake = .05; S.scares++; cell.done = true; save(); navigator.vibrate?.([60, 30, 220]);
  if (calm) gsap.to(p, { a: 1, duration: .35, onUpdate: draw }); else gsap.to(p, { keyframes: [{ z: 1, duration: .13, ease: 'power3.out' }, { z: 1.2, duration: 1.15, ease: 'none' }], onUpdate: draw });
  await wait(1.45); gsap.to(p, { a: 0, z: calm ? 1 : 1.7, duration: .3, onUpdate: draw, onComplete: () => L.removeChildren().forEach(c => c.destroy()) }); await wait(.8); gsap.to(R.lamp, { on: 1, duration: .7 }); point(o);
  const b = behind(cell.monster, o, s, { sc: .27, lift: -.6, emis: cell.monster === 'pumpkin' ? 2.5 : 0 }); gsap.to(b, { lift: HIDES[s.p].h + .45, duration: 1, delay: .4 }); await wait(1.5); say(b, m.name, pick(m.say), .4); await wait(4); hush(); gsap.to(b, { lift: -.8, duration: 1 }); await wait(1); b.remove(); busy = false;
}
/* Minions roast you, then give directions. Liars can't keep their ears still. */
async function minion() {
  if (busy) return later(1, () => minion()); busy = true; const s = cell.spots[0], X = s.X + cell.side * 1.05, Z = s.Z - .35, me = R.sprite('minion', { X: s.X, Z: s.Z + .03, clipZ: s.Z, lift: -.9 }); let wig = 0;
  const ears = [-1, 1].map(d => R.sprite('ear', { X: s.X, Z: s.Z + .031, order: -1, tick(e, t) { e.X = me.X + d * .165 * me.sc; e.Z = me.Z + .002; e.lift = me.lift + .53; e.dx = me.dx; e.clipZ = me.clipZ; e.rot = d * (.75 + Math.sin(t * 2 + d) * .03 + (wig ? Math.sin(t * 34) * .3 : 0)); } }));
  me.tick = (e, t) => { if (!calm) e.sy = 1 + Math.sin(t * 5) * .012; }; sfx.boo(); gsap.to(me, { lift: HIDES[s.p].h - .35, duration: .4, ease: 'back.out(2)' }); await wait(.8); me.clipZ = 0; me.Z = Z; gsap.to(me, { X, duration: .5, ease: 'none' }); gsap.to(me, { keyframes: [{ lift: HIDES[s.p].h + .2, duration: .22 }, { lift: 0, duration: .3, ease: 'bounce.out' }] }); await wait(.7); R.shadow({ X, Z: Z + .01, width: .7 });
  const talk = async () => { busy = true; point(me, .4); sfx.babble(pan(me)); say(me, 'Minion', pick(ROASTS), .95); await wait(3.6);
    const h = S.cells[cell.hint], stale = !h || (cell.honest ? h.done : h.visits); if (stale) { const pool = S.cells.map((c, i) => [c, i]).filter(([c, i]) => i !== idx && !(cell.honest ? c.kind !== 'kid' || c.done : c.kind === 'kid' || c.visits)); cell.hint = pool.length ? pick(pool)[1] : -1; save(); }
    if (cell.hint >= 0) { wig = cell.honest ? 0 : 1; sfx.babble(pan(me)); if (wig) sfx.hic(); say(me, 'Minion', pick(GOSSIP)(label(cell.hint)), .95); await wait(4.2); wig = 0; }
    if (cell.honest) { sfx.babble(pan(me)); say(me, 'Minion', TIP, .95); await wait(3.4); } hush(); busy = false; };
  me.onTap = () => { if (!busy) talk(); }; cell.done = true; await talk(); caption('Tap the minion if you want more abuse.');
}

/* ---------- team photo ---------- */
const RANKS = [[0, 'Suspiciously fearless. Are YOU a ghost?'], [1, 'Brave explorer, slightly sweaty'], [3, 'Certified screamer'], [5, 'The monsters have your photo on their fridge'], [99, 'Legally part of the haunted jungle']];
async function photo() {
  const my = ++token; leaveScene(); unlock(); await fade(1); if (my !== token) return; idx = -1; $('#hub').hidden = true; $('#cell').hidden = false; $('.bar').hidden = true; $('#spots').replaceChildren();
  await R.init($('#stage')); await R.loadArt([...Object.keys(KIDS).map(k => 'kid_' + k), 'minion', 'ear', 'ghost', 'lantern', 'fern', 'plant']); await R.scene({ jungle: 2, flip: 1, moon: [.5, .12], fogD: .035, moonK: 1.5 }); if (my !== token) return;
  const v = R.viewSize(), narrow = R.cam.max > 0, Z = narrow ? 6 : 4.6, gap = Math.min(1.02, v.w * Z / (R.F * v.H) / 5.3); R.lamp.x = R.lamp.tx = v.w / 2; R.lamp.y = R.lamp.ty = v.h * .52; R.lamp.r = .62;
  Object.keys(KIDS).forEach((k, i) => { const X = (i - 2) * gap; R.shadow({ X, Z: Z + .01, width: .7 }); const o = R.sprite('kid_' + k, { X, Z: Z + (i % 2) * .2 }); if (!calm) gsap.to(o, { lift: .12, duration: .34, delay: i * .13 + .6, repeat: -1, yoyo: true, repeatDelay: .02, ease: 'power2.out' }); });
  R.sprite('ghost', { X: gap * 1.5, Z: Z + 1.6, lift: 1.55, sc: .3, alpha: .8, tick(g, t) { g.lift = 1.55 + Math.sin(t) * .06; } }); const m = { X: -gap * .5, Z: Z - .7 }; R.shadow({ ...m, Z: m.Z + .02, width: .6 }); for (const d of [-1, 1]) R.sprite('ear', { X: m.X + d * .165, Z: m.Z + .01, lift: .53, rot: d * .75 }); R.sprite('minion', m);
  R.sprite('lantern', { X: gap * .5, Z: Z - .6, emis: 2.2 }); R.glow({ X: gap * .5, Z: Z - .6, lift: .16, size: .7, flicker: true, color: 0xffa040, tick(g) { const c = R.project(g.X, g.Z, .6); R.lightU().uPt.set([c.x, c.y, c.p * 2.6, 1.8]); } });
  $('#rank').textContent = RANKS.find(r => S.scares <= r[0])[1]; const t = S.time; $('#stats').innerHTML = [['Time', `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`], ['Jump scares survived', S.scares], ['Clearings searched', `${S.cells.filter(c => c.visits).length}/25`]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  $('#photo').hidden = false; R.start(); ambience(.3); await fade(0); if (my !== token) return; sfx.win(); if (!calm) for (let i = 0; i < 60; i++) { const e = document.createElement('div'); e.className = 'confetti'; e.style.cssText = `left:${rnd(100)}%;background:${pick(['#f2c46b', '#d8443a', '#4a8ad8', '#e0458a', '#5aa850'])}`; $('#cell').append(e); gsap.to(e, { y: v.h + 60, x: rnd(120, -120), rotation: rnd(1200, 200), rotationX: rnd(1400), duration: rnd(6, 2.5), delay: rnd(2), ease: 'none', onComplete: () => e.remove() }); } $('#again').focus({ preventScroll: true });
}

/* ---------- routing + input ---------- */
async function home() { const my = ++token, was = idx; leaveScene(); if (!$('#cell').hidden) { sfx.step(); await fade(1); if (my !== token) return; R.stop(); R.clear(); } idx = -1; $('#cell').hidden = true; $('#hub').hidden = false; drawHub(); await fade(0); if (was >= 0) $('#grid').children[was]?.focus({ preventScroll: true }); }
function route() { const h = location.hash.slice(1), i = 'ABCDE'.indexOf(h[0]) + (h[1] - 1) * 5; if (h === 'photo' && S.won) return photo(); if (/^[A-E][1-5]$/.test(h)) return enter(i); home(); }
addEventListener('hashchange', route); const toMap = () => { location.hash = ''; };
$('#back').onclick = toMap; addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#cell').hidden) toMap(); });
const DEFAULT_NAME = 'Bod', intro = () => { $('#who').value = S.who || DEFAULT_NAME; $('#intro').showModal(); };
$('#restart').onclick = () => { if (S.cells.some(c => c.visits) && !confirm('Start over? The kids will be hidden somewhere new.')) return; newGame(S.who); drawHub(); intro(); };
$('#again').onclick = () => { newGame(S.who); toMap(); };
$('#intro').addEventListener('close', () => { S.who = $('#who').value.trim() || DEFAULT_NAME; S.began = true; save(); unlock(); ambience(.5); });
$$('[data-mute]').forEach(b => { b.onclick = () => { unlock(); setMuted(!muted); muteUi(); }; });
let down = null; const stage = $('#stage');
stage.addEventListener('pointerdown', e => { unlock(); down = { x: e.clientX, y: e.clientY, pan: R.cam.panT, moved: false }; stage.setPointerCapture(e.pointerId); aim(e); });
function aim(e) { if (busy && !down) return; R.lamp.tx = e.clientX; R.lamp.ty = e.clientY; const v = R.viewSize(); R.cam.parT = -(e.clientX / v.w - .5) * .035; if (e.pointerType === 'mouse' && !down && R.cam.max) R.cam.panT = -(e.clientX / v.w - .5) * 2 * R.cam.max; }
stage.addEventListener('pointermove', e => { if (idx < 0) return; if (down) { const dx = e.clientX - down.x; if (Math.hypot(dx, e.clientY - down.y) > 10) down.moved = true; if (down.moved && R.cam.max) R.cam.panT = down.pan + dx * 1.3; } aim(e); stage.style.cursor = !busy && R.hit(e.clientX, e.clientY) ? 'pointer' : 'default'; });
stage.addEventListener('pointerup', e => { const d = down; down = null; if (d && !d.moved && !busy && idx >= 0) R.hit(e.clientX, e.clientY)?.onTap(); }); stage.addEventListener('pointercancel', () => { down = null; });
R.onFrame.fn = placeBubble; setInterval(() => { if (!document.hidden && S.began && !S.won && !$('#intro').open) { S.time++; if (S.time % 5 === 0) save(); } }, 1000);
muteUi(); drawHub(); if (location.hash) route(); else if (!S.began) intro();
addEventListener('load', () => setTimeout(() => R.init($('#stage')).then(() => R.loadArt(ART_COMMON)).catch(() => { }), 600));
