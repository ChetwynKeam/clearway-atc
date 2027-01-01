// Website screenshots taken from the real simulator, with the OpenStreetMap background.
// Runs in GitHub Actions (.github/workflows/shots.yml), where map tiles can load:
//   BASE=http://localhost:8080 OUT=shots node tools/shots/shots.cjs
// Each airport opens a timetable session with emergencies off, and a tidy bot (bot.js) works the
// traffic for a while so the pictures show a well-run session.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const BASE = process.env.BASE || 'http://localhost:8080', OUT = process.env.OUT || 'shots', ONLY = process.env.ONLY;
const BOT = fs.readFileSync(path.join(__dirname, 'bot.js'), 'utf8');
const AIRPORTS = [
  { k: 'kjfk', file: 'new-york-jfk-atc.html', mins: 45, hour: '16', full: true, twr: 1.2, gnd: 1.6 },
  { k: 'eglc', twr: 2.2, file: 'london-city-atc.html', mins: 35, hour: '16' },
  { k: 'lxgb', twr: 2.8, file: 'gibraltar-atc.html', mins: 35, hour: '12' },
  { k: 'lpma', twr: 2.2, file: 'madeira-atc.html', mins: 35, hour: '12' },
  { k: 'lowi', twr: 2, file: 'innsbruck-atc.html', mins: 35, hour: '12' },
  { k: 'egkk', twr: 1.3, gnd: 1.5, file: 'london-gatwick-atc.html', mins: 40, hour: '12' },
  { k: 'lemd', twr: 1, gnd: 1.3, file: 'madrid-atc.html', mins: 40, hour: '12' },
  { k: 'egcc', twr: 1.1, gnd: 1.4, file: 'manchester-atc.html', mins: 40, hour: '12' },
  { k: 'egll', twr: 1.9, gnd: 1.3, file: 'london-heathrow-atc.html', mins: 40, hour: '12' },
  { k: 'eggd', twr: 1.6, gnd: 1.8, file: 'bristol-atc.html', mins: 40, hour: '12' },
  { k: 'egnt', twr: 1.5, gnd: 1.8, file: 'newcastle-atc.html', mins: 40, hour: '12' },
  { k: 'lppt', twr: 1.1, gnd: 1.4, file: 'lisbon-atc.html', mins: 45, hour: '10', ai: true },
  { k: 'enbr', twr: 1.4, gnd: 1.5, file: 'bergen-atc.html', mins: 40, hour: '11', ai: true, spot: { name: 'heli', at: [270, -190], w: 520 } },
  { k: 'lfmn', twr: 1.4, gnd: 1.5, file: 'nice-atc.html', mins: 40, hour: '10', ai: true, spot: { name: 'heliport', at: [-215, -1645], w: 520 } },
  { k: 'egpd', twr: 1.4, gnd: 1.5, file: 'aberdeen-atc.html', mins: 40, hour: '12', ai: true },   // helicopters and aeroplanes: the AI works every seat
  { k: 'egaa', twr: 1.4, gnd: 1.6, file: 'belfast-atc.html', mins: 40, hour: '12' },
  { k: 'yssy', twr: 1.2, gnd: 1.5, file: 'sydney-atc.html', mins: 40, hour: '00' },
  { k: 'eidw', twr: 1.2, gnd: 1.5, file: 'dublin-atc.html', mins: 40, hour: '12' },
  { k: 'lsgg', twr: 1.5, gnd: 1.5, file: 'geneva-atc.html', mins: 40, hour: '12' },
  { k: 'omdb', twr: 1.1, gnd: 1.4, file: 'dubai-atc.html', mins: 40, hour: '08' },
  { k: 'egph', twr: 1.3, gnd: 1.6, file: 'edinburgh-atc.html', mins: 40, hour: '12' },
  { k: 'katl', twr: 1.2, gnd: 1.6, file: 'atlanta-atc.html', mins: 40, hour: '16' },
  { k: 'bikf', twr: 1.2, gnd: 1.5, file: 'keflavik-atc.html', mins: 40, hour: '8', ai: true },   // the morning transatlantic bank: the AI works every seat
  { k: 'eham', twr: 1.0, gnd: 1.3, file: 'amsterdam-atc.html', mins: 40, hour: '11', ai: true },   // Schiphol's peak is too busy for the bot: the AI works every seat
  { k: 'lszh', twr: 1.2, gnd: 1.5, file: 'zurich-atc.html', mins: 40, hour: '10', ai: true },    // Zurich's hub waves: the AI works every seat
  { k: 'ekch', twr: 1.3, gnd: 1.5, file: 'copenhagen-atc.html', mins: 40, hour: '16', ai: true },  // SAS's banks: the AI works every seat
  { k: 'rjtt', twr: 1.2, gnd: 1.5, file: 'haneda-atc.html', mins: 40, hour: '10', ai: true },   // four runways and Tokyo's banks: the AI works every seat
];
fs.mkdirSync(OUT, { recursive: true });
const jpg = p => ({ path: path.join(OUT, p), type: 'jpeg', quality: 84 });

async function tiles(pg){
  // wait until every map tile the current view asked for has loaded (or failed)
  for (let i = 0, calm = 0; i < 60 && calm < 3; i++) {
    await pg.waitForTimeout(500);
    const n = await pg.evaluate(() => { let p = 0; TILE.cache.forEach(t => { if (!t.ok && !t.bad) p++; }); return p; });
    calm = n ? 0 : calm + 1;
  }
  return pg.evaluate(() => ({ ok: TILE.ok, err: TILE.err, failed: TILE.failed }));
}
async function view(pg, k, zoom = 1, theme = 'light', pick){
  await pg.evaluate(([k, zoom, theme, pick]) => {
    applyTheme(theme); setView(k); V.scale *= zoom; if (k === 'twr' && zoom > 1.5) { V.cx = RWY_MID[0]; V.cy = RWY_MID[1]; }
    const fin = a => a.kind === 'ARR' && a.airborne && !outOfCtl(a);
    const sel = pick === 'gnd' ? S.acs.find(a => !a.airborne && !outOfCtl(a) && a.path) : S.acs.filter(fin).sort((a, b) => (b.mode === 'FINAL') - (a.mode === 'FINAL'))[0];
    if (sel) select(sel);
  }, [k, zoom, theme, pick]);
  return tiles(pg);
}

(async () => {
  const br = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  for (const A of AIRPORTS) {
    if (ONLY && !ONLY.split(',').includes(A.k)) continue;
    const ctx = await br.newContext({ viewport: { width: 1600, height: 960 } });
    // live feeds stay off so every run shows the same timetable day; only the map tiles load
    await ctx.route(/adsb|aviationweather|vatsim|vercel|workers\.dev|supabase|stripe/, r => r.abort());
    const pg = await ctx.newPage(), errs = [];
    pg.on('pageerror', e => errs.push(e.message));
    await pg.goto(`${BASE}/${A.file}#sim`); await pg.waitForTimeout(1500);
    await pg.addScriptTag({ content: BOT });
    const sc = await pg.evaluate(([mins, hour, ai]) => {
      const tr = document.getElementById('trafficSel'); tr.value = 'summer'; tr.dispatchEvent(new Event('change'));
      document.getElementById('hourSel').value = hour; document.getElementById('emgSel').value = 'off';
      __start(); if (ai) { for (const k of AI_SEATS) S.seats[k] = 'AI'; window.__bot = () => {}; }
      for (let i = 0; i < mins*60; i++) { __step(1); if (i % 5 === 0) __bot(); }
      S.paused = true; return S.score;
    }, [A.mins, A.hour, !!A.ai]);
    console.log(A.k, JSON.stringify(sc));
    const scope = pg.locator('#scope');
    if (A.full) {
      console.log(' console', JSON.stringify(await view(pg, 'app', 1.5)));
      await pg.screenshot(jpg(`${A.k}-console.jpg`));
      console.log(' console dark', JSON.stringify(await view(pg, 'app', 1.5, 'dark')));
      await pg.screenshot(jpg(`${A.k}-console-dark.jpg`));
      await pg.addStyleTag({ content: '.scopewrap .toolbar{visibility:hidden}' });
      await pg.addStyleTag({ content: '.scopewrap .toolbar{visibility:visible}' });
      await pg.evaluate(() => { S.paused = false; });
      const [sw] = await Promise.all([ctx.waitForEvent('page'), pg.click('#popStrips')]);
      await sw.setViewportSize({ width: 1960, height: 540 }); await sw.waitForTimeout(2000);
      await sw.screenshot(jpg(`${A.k}-strips.jpg`)); await sw.close(); await pg.waitForTimeout(800);
      await pg.click('#tgFids'); await pg.waitForTimeout(300);
      const [fw] = await Promise.all([ctx.waitForEvent('page'), pg.click('#fidsPop')]);
      await fw.setViewportSize({ width: 1560, height: 720 }); await fw.waitForTimeout(2000);
      await fw.screenshot(jpg(`${A.k}-flights.jpg`));
      // the slot editor (landed and departed rows hidden so the picture shows the live part of the day): a few edits like a flow manager would make, then one departure left open in the editor
      const hm = m => String(Math.floor(m/60) % 24).padStart(2, '0') + ':' + String(Math.round(m) % 60).padStart(2, '0');
      const dep = fw.locator('#fbDEP tr.can'), arr = fw.locator('#fbARR tr.can'), bar = fw.locator('#fbSlot');
      const edit = async (row, fn) => { if (await row.count()) { await row.click(); await fw.waitForTimeout(300); await fn(); await fw.waitForTimeout(300); } };
      await edit(dep.nth(2), async () => { await bar.locator('select[data-i="why"]').selectOption('technical'); await bar.locator('button[data-a="d20"]').click(); });
      await edit(dep.nth(4), async () => { const tm = +(await dep.nth(4).getAttribute('data-tm')); await bar.locator('input[data-i="ctot"]').fill(hm(tm + 25)); await bar.locator('input[data-i="ctot"]').press('Enter'); });
      await edit(arr.nth(3), async () => { await bar.locator('button[data-a="hold"]').click(); });
      await edit(dep.nth(1), async () => {});
      await fw.setViewportSize({ width: 1560, height: 900 }); await fw.addStyleTag({ content: 'tr.past{display:none}' }); await fw.evaluate(() => { scrollTo(0, 0); document.querySelectorAll('*').forEach(e => { if (e.scrollTop) e.scrollTop = 0; }); }); await fw.waitForTimeout(1200);
      await fw.screenshot(jpg(`${A.k}-slots.jpg`));
      await fw.screenshot({ ...jpg(`${A.k}-slots-close.jpg`), clip: { x: 0, y: 56, width: 780, height: 488 } }); await fw.close();
      await pg.evaluate(() => { S.paused = true; const f = document.getElementById('tgFids'); if (document.querySelector('.fids:not([hidden])')) f.click(); });
    }
    // tower picture: wait (up to 10 sim minutes) for something on or near the runway
    await pg.evaluate(() => { for (let i = 0; i < 600; i++) { if (S.acs.some(a => !outOfCtl(a) && (a.onRwy || (a.kind === 'ARR' && a.mode === 'FINAL' && finOf(a) && finOf(a).togo < 2.5)))) break; __step(1); if (i % 5 === 0) __bot(); } });
    await pg.addStyleTag({ content: '.scopewrap .toolbar,#score{display:none!important}' });
    console.log(' tower', JSON.stringify(await view(pg, 'twr', A.twr, 'light')));
    await scope.screenshot(jpg(`${A.k}-tower.jpg`));
    if (A.spot) {   // a close-up of its own (metres from the reference point, picture width in metres)
      await pg.evaluate(A => { select(null); V.cx = A.at[0]/1852; V.cy = A.at[1]/1852; V.scale = cv.clientWidth/(A.w/1852); }, A.spot);
      console.log(` ${A.spot.name}`, JSON.stringify(await tiles(pg))); await scope.screenshot(jpg(`${A.k}-${A.spot.name}.jpg`));
    }
    console.log(' runway', JSON.stringify(await view(pg, 'twr', A.twr*2.2, 'light')));
    await scope.screenshot(jpg(`${A.k}-runway.jpg`));
    console.log(' ground', JSON.stringify(await view(pg, 'gnd', A.gnd || 1, 'light', 'gnd')));
    await scope.screenshot(jpg(`${A.k}-ground.jpg`));
    console.log(' radar', JSON.stringify(await view(pg, 'app', 1.3, 'light')));
    await scope.screenshot(jpg(`${A.k}-radar.jpg`));
    // loading-screen pictures: the map alone in the night theme (no cards, pop-ups or panels), three views, taken with whatever is moving
    await pg.addStyleTag({ content: '.scopewrap > *:not(#scope),.side,.bottom,.sysbar,.pop,.vehpop,.atis-pop,.cb-toasts,[class*=toast],[class*=modal],[class*=popup]{display:none!important}' });
    await pg.evaluate(() => { try { S.sel = null; } catch (_) {} S.paused = false; });
    for (const [n, k, z, pick] of [[1, 'twr', A.twr, null], [2, 'gnd', (A.gnd || 1)*1.3, 'gnd'], [3, 'app', 1.2, null]]) {
      await view(pg, k, z, 'dark', pick); await pg.evaluate(() => { try { S.sel = null; } catch (_) {} });
      await pg.waitForTimeout(400); await scope.screenshot(jpg(`${A.k}-vibe-${n}.jpg`));
    }
    if (errs.length) console.log(' page errors:', errs);
    await ctx.close();
  }
  await br.close();
})().catch(e => { console.error(e); process.exit(1); });
