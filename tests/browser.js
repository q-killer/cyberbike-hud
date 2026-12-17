// Real-browser test: opens cyberbike.html in headless Chromium (Playwright)
// on localhost, feeds it a simulated ride, cycles the five craft modes,
// presses every control, and saves a screenshot of each mode to
// test-results/ so you can see the sprites and themes.
// Network calls to weather, hazards, radar and radio are answered with
// canned data, so the test never depends on outside services.
// Run: npm install && npx playwright install chromium && npm run test:browser
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'test-results');
fs.mkdirSync(OUT, { recursive: true });

const server = http.createServer((req, res) => {
  const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]) === '/' ? 'cyberbike.html' : decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

const MOCKS = [
  [/open-meteo/, { current: { temperature_2m: 60, relative_humidity_2m: 50, apparent_temperature: 58, weather_code: 2, wind_speed_10m: 10, wind_direction_10m: 270, is_day: 1, precipitation: 0 }, hourly: { time: [], precipitation_probability: [] } }],
  [/overpass/, { elements: [{ type: 'node', id: 1, lat: 41.605, lon: -87.5, tags: { name: 'Test Field', aeroway: 'aerodrome' } }] }],
  [/rainviewer/, { radar: { past: [] }, host: 'https://tilecache.rainviewer.com' }],
];

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = `http://localhost:${server.address().port}/cyberbike.html`;
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const context = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, permissions: ['geolocation', 'camera', 'microphone'] });

  // Fake GPS with full coordinates (speed, heading, altitude), driven by the test.
  await context.addInitScript(() => {
    const cbs = [];
    const geo = {
      watchPosition(cb) { cbs.push(cb); return cbs.length; },
      getCurrentPosition(cb) { cb(window.__pos(41.6, -87.5, 180, 6.7, 0)); },
      clearWatch() {},
    };
    window.__pos = (lat, lon, alt, spd, hdg) => ({ coords: { latitude: lat, longitude: lon, altitude: alt, speed: spd, heading: hdg, accuracy: 5, altitudeAccuracy: 5 }, timestamp: Date.now() });
    window.__gps = (lat, lon, alt, spd, hdg) => cbs.forEach(cb => cb(window.__pos(lat, lon, alt, spd, hdg)));
    Object.defineProperty(navigator, 'geolocation', { value: geo, configurable: true });
  });

  await context.route('**/*', route => {
    const u = route.request().url();
    if (u.startsWith(url.split('/cyberbike')[0])) return route.continue();
    for (const [re, body] of MOCKS) if (re.test(u)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    return route.abort(); // radio streams, fonts, tiles: not needed for the test
  });

  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', e => pageErrors.push(String(e && e.stack || e).split('\n').slice(0, 2).join(' | ')));
  page.on('console', m => { if (m.type() === 'error') console.log('console.error:', m.text().slice(0, 200)); });

  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(1500);

  // ~15 mph ride north for 25 s of fixes
  for (let i = 0; i < 25; i++) { await page.evaluate(i => window.__gps(41.6 + i * 0.00007, -87.5, 180, 6.7, 0), i); await page.waitForTimeout(60); }
  const ride = await page.evaluate(() => ({ active: STATE.active, dist: STATE.dist, crumbs: (STATE.crumbs || []).length }));

  // Measure redraw rate (one loop at the display rate, not several)
  await page.evaluate(() => { const o = Graphics.renderHUD; window.__n = 0; Graphics.renderHUD = function () { window.__n++; return o.apply(this, arguments); }; for (let i = 0; i < 3; i++) dispatchEvent(new Event('resize')); });
  await page.waitForTimeout(500);
  const n0 = await page.evaluate(() => window.__n); await page.waitForTimeout(1000);
  const fps = (await page.evaluate(() => window.__n)) - n0;

  // Five craft modes, one screenshot each, and check the canvas actually draws
  const names = ['plane', 'ufo', 'bike', 'skydive', 'dive'];
  const modes = [];
  for (let k = 0; k < 5; k++) {
    await page.evaluate(() => Avionics.toggleCraft());
    await page.waitForTimeout(600);
    const m = await page.evaluate(() => {
      const c = document.getElementById('vector-canvas');
      let distinct = 0;
      try { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; const seen = new Set(); for (let i = 0; i < d.length; i += 4 * 97) { seen.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]); if (seen.size > 20) break; } distinct = seen.size; } catch (e) { distinct = -1; }
      return { mode: STATE.craftMode, cls: document.body.className, distinct };
    });
    modes.push(m);
    await page.screenshot({ path: path.join(OUT, `mode-${m.mode}-${names[m.mode]}.png`) });
  }

  // Press every control once (modals closed again after each)
  const clicked = await page.evaluate(async () => {
    const els = [...document.querySelectorAll('[onclick],[ondblclick]')];
    for (const el of els) {
      try { if (el.getAttribute('onclick')) el.click(); if (el.getAttribute('ondblclick')) el.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); } catch (e) {}
      await new Promise(r => setTimeout(r, 80));
      document.querySelectorAll('.modal').forEach(m => m.style.display = 'none');
    }
    return els.length;
  });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(OUT, 'after-controls.png') });

  const checks = [
    ['no uncaught page errors', pageErrors.length === 0],
    ['trip auto-started', ride.active === true],
    ['distance counted', ride.dist > 0.05],
    ['breadcrumbs recorded', ride.crumbs >= 1],
    ['one redraw loop (<= 130 fps)', fps > 10 && fps <= 130],
    ['all five modes switch', new Set(modes.map(m => m.mode)).size === 5],
    ['HUD canvas draws in every mode', modes.every(m => m.distinct > 3)],
    ['controls found', clicked >= 50],
  ];
  console.log(JSON.stringify({ ride, fps, modes, clicked, pageErrors }, null, 1));
  let failed = 0;
  for (const [name, ok] of checks) { console.log((ok ? 'PASS ' : 'FAIL ') + name); if (!ok) failed++; }
  console.log(failed ? `\n${failed} check(s) failed` : `\nAll ${checks.length} checks passed`);
  await browser.close(); server.close();
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error('TEST HARNESS CRASH:', e); process.exit(1); });
