// ── Thunderstorms (storm.js): cells on the radar that traffic has to be directed round.
// When the weather has thunderstorms or cumulonimbus (TS, CB or TCU in the METAR: the storm and summer-shower presets, or a
// METAR you paste) convective cells form 30-55 NM upwind and drift across the field with the wind, 10-20 kt, each for 40-90
// minutes. They show on the radar as green, yellow and red weather returns with their tops. An aircraft whose track runs
// into one calls "weather ahead, request heading X" (answer with a heading, or press the heading button on its strip); if
// it is not turned by about 5 NM from the edge the crew deviates on its own, and asks for direct once clear. One that enters
// a cell is shaken (infringement, points off). A cell over the field stops take-offs and sends arrivals round.
// Coordinates are NM east/north of the map origin (the ARP).
const STORM = { cells: [], next: 0, last: -1, id: 0, told: false, pen: new Set(), forced: null };
const stormSelV = () => { const e = typeof document !== 'undefined' && document.getElementById('stormSel'); return e ? e.value : 'auto'; };
const stormOn = () => STORM.forced != null ? STORM.forced : stormSelV() === 'on' ? true : stormSelV() === 'off' ? false : !!(S.wx && (S.wx.cb || (S.wx.wx || []).some(x => x.includes('TS'))));
const stormTS = () => stormSelV() === 'on' || !!(S.wx && (S.wx.wx || []).some(x => x.includes('TS')));
const stormFade = c => Math.max(0.15, Math.min(1, (S.t - c.born)/300, (c.end - S.t)/300));
const stormR = c => c.r*stormFade(c);
function stormSpawn(near){
  const w = S.wx, from = (w.dir || 270) + rnd(-50, 50), d = near ? rnd(14, 40) : rnd(32, 56), rad = from*D2R;
  const x = Math.sin(rad)*d, y = Math.cos(rad)*d, aim = [rnd(-7, 7), rnd(-7, 7)], b = brg(x, y, aim[0], aim[1]) * D2R;
  const I = Math.random() < 0.25 ? 3 : Math.random() < 0.55 ? 2 : 1, kt = rnd(10, 20);
  STORM.cells.push({ id: ++STORM.id, x, y, vx: Math.sin(b)*kt/3600, vy: Math.cos(b)*kt/3600, r: rnd(3.5, 5) + I*1.4, I, top: 28 + I*40/3 | 0, born: S.t - (near ? 400 : 0), end: S.t + rnd(40, 90)*60, seed: Math.random()*6 });
}
const stormOverField = () => STORM.cells.some(c => c.I >= 2 && Math.hypot(c.x, c.y) < stormR(c) + 0.5);
function stormStep(dt){
  if (STORM.last > S.t || STORM.last < 0) { STORM.cells = []; STORM.pen = new Set(); STORM.told = false; STORM.next = S.t + 5; }
  STORM.last = S.t;
  const on = stormOn();
  if (on) {
    const want = stormTS() ? 3 : 2;
    if (STORM.cells.length < want && S.t >= STORM.next) { stormSpawn(!STORM.told); STORM.next = S.t + rnd(120, 420);
      if (!STORM.told) { STORM.told = true; sys('Thunderstorm cells on the radar: direct traffic round them. An aircraft that sees weather ahead asks for a heading; one that is not turned deviates on its own.', true); } }
  } else for (const c of STORM.cells) c.end = Math.min(c.end, S.t + 300);
  for (const c of STORM.cells) { c.x += c.vx*dt; c.y += c.vy*dt; }
  STORM.cells = STORM.cells.filter(c => S.t < c.end && Math.hypot(c.x, c.y) < 110);
  if (!STORM.cells.length) { for (const ac of S.acs) if (ac.storm || ac.stormDev) stormClear(ac, true); return; }
  if (Math.floor(S.t) % 2) return;
  const over = stormOverField();
  for (const ac of S.acs) {
    if (!ac.airborne || ac.ground || (typeof outOfCtl === 'function' && outOfCtl(ac))) continue;
    if (over && ac.kind === 'ARR' && ac.mode === 'FINAL' && Math.hypot(ac.x, ac.y) < 4 && ac.state !== 'MISSED') { goAround(ac, 'a thunderstorm over the field'); continue; }
    if (ac.mode === 'FINAL' || ac.state === 'MISSED' || ac.alt < 1200) continue;
    const h = ac.hdg*D2R, sh = Math.sin(h), ch = Math.cos(h); let hit = null, near = Infinity;
    for (const c of STORM.cells) {
      const dx = c.x - ac.x, dy = c.y - ac.y, d = Math.hypot(dx, dy), R = stormR(c) + 2, along = dx*sh + dy*ch, cross = dx*ch - dy*sh, edge = d - stormR(c);
      near = Math.min(near, edge);
      if (edge < -0.3 && c.I >= 2 || edge < -stormR(c)*0.4) { const k = ac.cs + c.id; if (!STORM.pen.has(k)) { STORM.pen.add(k);
        const sc = typeof SC === 'function' ? SC(ac) : S.score; sc.infr = (sc.infr || 0) + 1; sc.pts -= 20; sys(`${ac.cs} flew into a thunderstorm cell: severe turbulence, the crew is shaken.`, true); pilot(ac, 'we are in a thunderstorm, severe turbulence, turning out of it'); } }
      if (along > 0 && along < 22 + R && Math.abs(cross) < R && (!hit || along < hit.along)) hit = { c, d, along, cross, edge, th: brg(ac.x, ac.y, c.x, c.y), R };
    }
    if (hit) {
      const half = Math.asin(Math.min(0.95, (hit.R + 1)/Math.max(hit.d, hit.R + 2)))*R2D, way = k => Math.round((hit.th + k*(half + 6) + 360) % 360 / 5)*5 || 360, k0 = hit.cross > 0 ? -1 : 1;
      // round the other side where the nearer one leads over high ground it is not above
      const hdg = stormHigh(ac, way(k0)) && !stormHigh(ac, way(-k0)) ? way(-k0) : way(k0);
      ac.stormHdg = hdg;
      if (!ac.storm) { ac.storm = { t0: S.t }; const w = hit.c.I >= 3 ? 'heavy returns, tops ' : hit.c.I === 2 ? 'moderate returns, tops ' : 'light returns, tops ';
        if (!ac.need && !(typeof aiOwns === 'function' && aiOwns(ac))) { ac.need = 'Weather ahead'; pilot(ac, `weather ahead, ${w}FL${hit.c.top*10 > 99 ? hit.c.top*10 : '0' + hit.c.top*10}, request heading ${String(hdg).padStart(3, '0')} to avoid`); } }
      if (hit.edge < 5 && !ac.stormDev) {   // not turned: the crew deviates on its own
        ac.stormDev = true; ac.stormRoute = ac.route && ac.route.length ? ac.route.slice() : ac.stormRoute || null; ac.stormFix = ac.stormRoute && ac.stormRoute[0];
        ac.mode = 'HDG'; ac.tgtHdg = hdg; ac.turnDir = 0; ac.route = []; ac.onSid = false; ac.divDct = false; if (['HOLDING', 'INBOUND'].includes(ac.state)) ac.state = 'VECTORS';
        if (ac.need === 'Weather ahead') ac.need = null;
        pilot(ac, `unable to continue, weather ahead: deviating, heading ${String(hdg).padStart(3, '0')}`); }
    } else {
      if (ac.storm) { ac.storm = null; if (ac.need === 'Weather ahead') ac.need = null; }
      if (ac.stormDev && near > 4) stormClear(ac);
    }
  }
}
// high ground within 14 NM on that heading, at the level it has or is descending to
function stormHigh(ac, hdg){
  const T = APT.terrain; if (!T) return false;
  const alt = Math.min(ac.alt, ac.tgtAlt ?? ac.alt), s = Math.sin(hdg*D2R), c = Math.cos(hdg*D2R);
  for (let d = 1; d <= 14; d++) { const x = ac.x + s*d, y = ac.y + c*d;
    if (T.check ? T.check({ ...ac, x, y, alt, mode: 'HDG', onSid: false }) : T.poly && T.poly.length && alt < T.min && inPoly([x, y], T.poly)) return true; }
  return false;
}
// clear of the weather after a deviation: the AI's aircraft go back to their route, the player's ask for direct
function stormClear(ac, quiet){
  ac.storm = null; if (ac.need === 'Weather ahead') ac.need = null;
  if (!ac.stormDev) return;
  ac.stormDev = false;
  if (ac.mode === 'NAV' || !ac.stormRoute || !ac.stormRoute.length) { ac.stormRoute = null; return; }   // already sent on by the controller
  if ((typeof aiOwns === 'function' && aiOwns(ac)) || quiet) { ac.mode = 'NAV'; ac.route = ac.stormRoute; ac.legW = null; ac.stormRoute = null; return; }
  if (!ac.need) { ac.need = 'Clear of weather'; pilot(ac, `clear of the weather, request direct ${ac.stormFix}`); }
}
// the cells on the radar: three lobes each, green, yellow and red by the strength of the return, with the tops
function drawStorms(){
  if (!STORM.cells.length || V.scale > 160) return;
  const sc = V.scale;
  cx.save();
  for (const c of STORM.cells) {
    const f = stormFade(c), R = c.r*f*sc, X = sx(c.x), Y = sy(c.y);
    if (X < -R*2 || X > W + R*2 || Y < -R*2 || Y > H + R*2) continue;
    for (let i = 0; i < 3; i++) {
      const a = c.seed + i*2.1, ox = Math.sin(a)*R*0.35, oy = Math.cos(a)*R*0.35, rr = R*(0.62 + i*0.12);
      const g = cx.createRadialGradient(X + ox, Y + oy, 0, X + ox, Y + oy, rr);
      g.addColorStop(0, c.I >= 3 ? 'rgba(210,40,150,.62)' : 'rgba(230,50,40,.55)'); g.addColorStop(0.35, 'rgba(240,150,30,.45)'); g.addColorStop(0.65, 'rgba(235,215,50,.32)'); g.addColorStop(1, 'rgba(50,190,90,0)');
      cx.fillStyle = g; cx.beginPath(); cx.arc(X + ox, Y + oy, rr, 0, 7); cx.fill();
    }
    if (sc > 3) { cx.font = `600 11px ${typeof FONT_L !== 'undefined' ? FONT_L : 'sans-serif'}`; cx.fillStyle = 'rgba(255,255,255,.92)'; cx.strokeStyle = 'rgba(40,0,0,.7)'; cx.lineWidth = 3; const t = `CB TOPS FL${c.top*10}`;
      cx.strokeText(t, X - 36, Y + R*0.9 + 12); cx.fillText(t, X - 36, Y + R*0.9 + 12); }
  }
  cx.restore();
}
// a cell over the field: no take-offs
if (typeof APT !== 'undefined') { const _tl = APT.toLimit; APT.toLimit = rw => (typeof stormOverField === 'function' && stormOverField()) ? 'a thunderstorm over the field' : (_tl ? _tl(rw) : null); }
// a thunderstorm weather scenario at every airport (the METAR's CB and TSRA raise the cells)
if (typeof WX_PRESETS !== 'undefined' && !WX_PRESETS.ts && typeof wxSel !== 'undefined') {
  WX_PRESETS.ts = { name: 'Thunderstorms: cells to direct traffic round', short: 'TS', metar: `${APT.icao} 121400Z 20014G28KT 5000 +TSRA SCT010 BKN025CB 17/14 Q1004` };
  const o = document.createElement('option'); o.value = 'ts'; o.textContent = WX_PRESETS.ts.name; wxSel.appendChild(o);
}
