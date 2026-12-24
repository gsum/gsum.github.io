// Regenerates ../art. Usage: npm i three puppeteer-core && node bake.mjs [scale] [passes] [out] [names...]
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import { createRequire } from 'node:module';
const cwd = process.cwd(), p = createRequire(cwd + '/x.js')('puppeteer-core').default ?? createRequire(cwd + '/x.js')('puppeteer-core');
const src = import.meta.dirname, [k = 1, passes = 96, out = src + '/../art', ...only] = process.argv.slice(2);
const srv = http.createServer((q, r) => { const u = q.url.split('?')[0], f = u.startsWith('/node_modules/') ? cwd + u : path.join(src, path.normalize(u)); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': f.endsWith('.html') ? 'text/html' : 'text/javascript' }); r.end(d); }); }).listen(0);
const b = await p.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, protocolTimeout: 9e5, args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });
const pg = await b.newPage(); pg.on('console', m => /error|warn/.test(m.type()) && console.log(m.text().slice(0, 900))); pg.on('pageerror', e => console.log('PAGEERR', e.message));
await pg.goto(`http://localhost:${srv.address().port}/bake.html`); await pg.waitForFunction('window.ready', { timeout: 20000 });
fs.mkdirSync(out, { recursive: true }); const mf = out + '/manifest.json', man = {};
const save = (n, u) => fs.writeFileSync(`${out}/${n}.webp`, Buffer.from(u.split(',')[1], 'base64')), r4 = v => +v.toFixed(4);
for (const n of [...await pg.evaluate('names'), 'jungle1', 'jungle2', 'jungle3', 'jungle4']) { if (only.length && !only.some(o => n === o || (o.endsWith('*') && n.startsWith(o.slice(0, -1))))) continue; const t = Date.now();
  try { if (n.startsWith('jungle')) { const W = Math.round(1920 * k), r = await pg.evaluate((s, W, H, q) => plate(s, W, H, q), +n[6], W, W * 9 / 16, +passes); save(n, r.color); save(n + '_n', r.normal); save(n + '_d', r.depth); }
    else { const r = await pg.evaluate((n, k, q) => sprite(n, k, q), n, +k, +passes); save(n, r.color); save(n + '_n', r.normal); man[n] = { w: r.w, h: r.h, ppm: r.ppm, ax: r4(r.ax), ay: r4(r.ay) }; }
    console.log(n, Date.now() - t + 'ms'); } catch (e) { console.log('FAIL', n, e.message.slice(0, 400)); } }
// Merge late so several bakes can run side by side.
fs.writeFileSync(mf, JSON.stringify({ ...(fs.existsSync(mf) ? JSON.parse(fs.readFileSync(mf)) : {}), ...man })); await b.close(); srv.close();
