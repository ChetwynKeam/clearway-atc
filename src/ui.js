// ═════════════════════════ rendering ═════════════════════════
let cv = document.getElementById('scope'), cx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1;
function resize(){ const r = cv.getBoundingClientRect(); DPR = window.devicePixelRatio || 1; W = r.width; H = r.height; cv.width = Math.max(1, W*DPR); cv.height = Math.max(1, H*DPR); }
window.addEventListener('resize', () => { resize(); });
const V = S.view;
// Web Mercator display (like FlightRadar24): x stays linear in longitude, y is stretched by latitude so the map keeps
// its shape at any zoom. MY maps sim y (NM north of LAT0) to Mercator NM at Gibraltar's scale; IMY inverts it.
const MK = R2D*60*COSL, MY0 = Math.log(Math.tan(Math.PI/4 + LAT0*D2R/2));
const MY = y => (Math.log(Math.tan(Math.PI/4 + (LAT0 + y/60)*D2R/2)) - MY0)*MK;
const IMY = Y => ((2*Math.atan(Math.exp(Y/MK + MY0)) - Math.PI/2)*R2D - LAT0)*60;
const sx = x => W/2 + (x - V.cx)*V.scale, sy = y => H/2 - (MY(y) - MY(V.cy))*V.scale;
const wx2 = px => (px - W/2)/V.scale + V.cx, wy2 = py => IMY(MY(V.cy) - (py - H/2)/V.scale);
function poly(pts, close=true){ cx.beginPath(); pts.forEach((p,i) => { const X = sx(p[0]), Y = sy(p[1]); i ? cx.lineTo(X,Y) : cx.moveTo(X,Y); }); if (close) cx.closePath(); }
const ll2xy = ([lo,la]) => xy(la,lo);
const LAND = GEO ? GEO.land.map(pg => pg.map(r => r.map(ll2xy))) : [];
const COAST = GEO ? GEO.coast.map(l => l.map(ll2xy)) : [];
const BORDERS = GEO ? GEO.borders.map(l => l.map(ll2xy)) : [];
const TOWNS = GEO ? GEO.towns.map(([n,lo,la]) => [n, ...xy(la,lo)]) : [];
const AIRPORTS = GEO ? (GEO.airports||[]).map(([n,lo,la]) => [n, ...xy(la,lo)]) : [];
const FONT_L = '"Inter Tight", "Inter", system-ui, sans-serif', FONT_D = '"JetBrains Mono", ui-monospace, monospace';
// map palettes: a light chart (default) and the night radar display; every themed canvas colour lives here
const PAL = {
  light: {
    sea: '#cfe2ee', land: '#f3f0e7', landHi: '#ebe6d8', coast: '#86a3b6', border: 'rgba(90,70,110,.55)',
    ring: 'rgba(11,42,74,.13)', ringTxt: 'rgba(11,42,74,.5)', arr: '#b75f00', dep: '#1452d9', sel: '#0c1b2e', conf: '#d62d2d', off: '#8a4fc4', clr: '#12805c', div: '#c2187a',
    ground: '#e4e9d6', grass: '#dde5cc', asphalt: '#9ba4ad', rwy: '#5d656e', concrete: '#c4cad1', apronLine: '#8a949e',
    bld: '#d9dde3', bldEdge: '#8b96a3', road: '#d3c9b8', paint: 'rgba(255,255,255,.95)', yellow: '#f5c400', closed: '#b9c0c7',
    acArr: '#fff1d6', acDep: '#ffffff', pre: 'rgba(80,92,108,.7)', tagBg: 'rgba(255,255,255,.9)', tagEdge: 'rgba(12,27,46,.18)',
    xClosed: '#d62d2d', xOpen: '#12805c', xMid: '#b75f00', pv: '#12a46b', pvTxt: '#0d7a52', pvBg: 'rgba(255,255,255,.95)', ai: '#0f8a7a',
    glow: 'source-over', flood: 0,
    rgb: { lab: '30,45,65', proc: '183,95,0', apt: '20,82,217', relief: '95,115,70', reliefFill: '120,140,90', reliefTxt: '70,85,50',
           town: '60,75,95', car: '60,70,85', r164: '200,50,40', hot: '192,24,122', rwyOut: '45,55,68' }
  },
  dark: {
    sea: '#04121a', land: '#0d2427', landHi: '#13302f', coast: '#3b7a7e', border: 'rgba(170,200,200,.45)',
    ring: 'rgba(125,255,176,.09)', ringTxt: 'rgba(125,255,176,.35)', arr: '#ffc164', dep: '#7cc7ff', sel: '#ffffff', conf: '#ff5a5a', off: '#c39bff', clr: '#5fe39a', div: '#ff6fbf',
    ground: '#162523', grass: '#14231f', asphalt: '#262e31', rwy: '#20272a', concrete: '#353f42', apronLine: '#4b585c',
    bld: '#0b1214', bldEdge: '#3c4a4c', road: '#2e2a26', paint: 'rgba(236,240,232,.86)', yellow: '#e7c23a', closed: '#1f2628',
    acArr: '#e9d7b0', acDep: '#d6e8f5', pre: 'rgba(160,190,190,.55)', tagBg: 'rgba(4,14,18,.72)', tagEdge: 'rgba(0,0,0,0)',
    xClosed: '#ff5a5a', xOpen: '#4fd18b', xMid: '#ffc164', pv: '#7dffb0', pvTxt: '#7dffb0', pvBg: 'rgba(4,18,26,.92)', ai: '#4fd1c5',
    glow: 'lighter', flood: 0.10,
    rgb: { lab: '207,227,226', proc: '255,200,120', apt: '124,199,255', relief: '190,205,170', reliefFill: '150,170,130', reliefTxt: '210,220,195',
           town: '160,190,190', car: '255,230,180', r164: '255,130,100', hot: '255,110,150', rwyOut: '225,238,238' }
  }
};
const C = { ...PAL.light };
const rgba = (k, a) => `rgba(${C.rgb[k]},${a})`;
// a lighter shade of a #rrggbb colour (t of the way to white)
const lighter = (c, t) => '#' + [1, 3, 5].map(i => { const v = parseInt(c.slice(i, i+2), 16); return Math.round(v + (255 - v)*t).toString(16).padStart(2, '0'); }).join('');
function setTheme(t){ Object.assign(C, PAL[t === 'dark' ? 'dark' : 'light']); C.name = t; }

function draw(){
  cx.setTransform(DPR,0,0,DPR,0,0);
  if (typeof fxFrame === 'function') fxFrame();   // the airfield view's colours, and a fresh start for label placement (fieldfx.js)
  const sc = V.scale, ground = sc > 70;
  cx.fillStyle = C.sea; cx.fillRect(0,0,W,H);
  // land (even-odd so traced harbours/bays inside the chart frame stay water)
  cx.fillStyle = ground ? C.ground : C.land;
  for (const pg of LAND) { cx.beginPath(); for (const r of pg) { r.forEach((p,i) => { const X = sx(p[0]), Y = sy(p[1]); i ? cx.lineTo(X,Y) : cx.moveTo(X,Y); }); cx.closePath(); } cx.fill('evenodd'); }
  const img = mapImagery();
  if (img) drawImagery();
  else if (ground) { drawGroundBase(); drawRoads(); }
  cx.strokeStyle = C.coast; cx.lineWidth = ground ? 1.4 : 1; cx.globalAlpha = ground ? 0.8 : 1;
  if (!img) { cx.save(); if (ground && typeof AIRSIDE !== 'undefined' && AIRSIDE) { cx.beginPath(); cx.rect(0, 0, W, H); AIRSIDE.forEach((p, i) => cx[i ? 'lineTo' : 'moveTo'](sx(p[0]), sy(p[1]))); cx.closePath(); cx.clip('evenodd'); }
  for (const l of COAST) { poly(l, false); cx.stroke(); } cx.restore(); }
  cx.globalAlpha = 1;
  if (!ground) drawRadarMap(); else if (!img) drawRockRelief();
  if (typeof drawStorms === 'function') drawStorms();   // thunderstorm cells (storm.js)
  if (S.showProc && sc >= 3) drawProcedures();
  drawAirport();
  if (typeof fxDrawField === 'function') fxDrawField();
  if (typeof drawLvpLights === 'function') drawLvpLights();
  if (typeof drawWorks === 'function') drawWorks();
  if (typeof drawVfr === 'function') drawVfr();
  if (typeof drawGFlow === 'function') drawGFlow();
  if (S.preview) drawPreview(S.preview);
  if (typeof drawFar === 'function' && cv.id === 'scope') drawFar();
  if (typeof drawLive === 'function' && cv.id === 'scope') drawLive();
  if (typeof drawRwyBlock === 'function') drawRwyBlock();
  if (S.sel || S.trk) drawTrack(S.trk || S.sel);
  if (S.sel && S.sel.airborne) drawAirRoute(S.sel);   // under the traffic, so it never hides a label
  tagsReset();
  for (const ac of S.acs) if (!ac.ground) { if (typeof drawFarAc === 'function' && outsideRadar(ac)) drawFarAc(ac); else drawAc(ac); }
  // a route (taxi, or a tow asked for or under way) only while you have that aircraft selected
  if (S.sel && (towPending(S.sel) || towOn(S.sel))) drawTowRoute(S.sel);
  if (S.sel && S.sel.ground && S.sel.path && !towOn(S.sel)) drawTaxiRoute(S.sel);
  else if (S.sel) drawVacRoute(S.sel);
  if (typeof drawVehicles === 'function') drawVehicles();   // under the aircraft: a fuel bowser parks under the wing
  for (const ac of S.acs) if (ac.ground && (!inHangar(ac) || towPending(ac))) drawAc(ac);   // stored in a hangar: out of sight until a tug calls for it
  tagsDraw();
  if (img) drawImageryCredit();
  else if (MAP_LAYER !== 'drawn' && TILE.failed && cv.id === 'scope') { cx.font = `11px ${FONT_L}`; cx.fillStyle = rgba('lab', .7); cx.textAlign = 'right'; cx.fillText('Map imagery could not load here, so the drawn chart is shown', W - 12, H - 8); cx.textAlign = 'left'; }
  // scale bar
  const onPhoto = C.name !== 'dark' && typeof surfaceOn === 'function' && surfaceOn(), ink = onPhoto ? '#fff' : rgba('lab', .75);   // white with a shadow over the aerial photo
  cx.save(); if (onPhoto) { cx.shadowColor = 'rgba(0,0,0,.9)'; cx.shadowBlur = 3*DPR; }
  cx.fillStyle = ink; cx.font = `11px ${FONT_D}`;
  const nm = sc > 900 ? 0.05 : sc > 300 ? 0.2 : sc > 100 ? 0.5 : sc > 30 ? 1 : 5, lp = nm*sc;
  cx.fillRect(W-20-lp, H-30, lp, 2); cx.fillRect(W-20-lp, H-34, 1, 6); cx.fillRect(W-21, H-34, 1, 6);
  cx.textAlign = 'right'; cx.fillText(nm < 1 ? Math.round(nm*1852)+' m' : nm+' NM', W-20, H-38); cx.textAlign = 'left';
  // north arrow
  cx.save(); cx.translate(W-28, 74); cx.fillStyle = ink; cx.lineWidth = 1;
  cx.beginPath(); cx.moveTo(0,-14); cx.lineTo(5,6); cx.lineTo(0,2); cx.lineTo(-5,6); cx.closePath(); cx.fill(); cx.font = `600 11px ${FONT_L}`; cx.textAlign = 'center'; cx.fillText('N', 0, -18); cx.restore(); cx.restore(); cx.textAlign = 'left';
}

function drawRadarMap(){
  const sc = V.scale;
  // restricted area (Gibraltar: R164)
  if (R164.length) { cx.save(); poly(R164); cx.fillStyle = rgba('r164', .05); cx.fill(); cx.clip();
  cx.strokeStyle = rgba('r164', .10); cx.lineWidth = 1; for (let k = -W; k < W+H; k += 9) { cx.beginPath(); cx.moveTo(k, 0); cx.lineTo(k - H, H); cx.stroke(); }
  cx.restore();
  cx.save(); cx.strokeStyle = rgba('r164', .65); cx.setLineDash([6,4]); cx.lineWidth = 1.2; poly(R164); cx.stroke(); cx.restore(); }
  if (sc < 3) return;                                   // zoomed out to the wider map: no radar furniture
  if (sc < 160 && APT.restricted && APT.restricted.label) { cx.fillStyle = rgba('r164', .9); cx.font = `600 12px ${FONT_L}`; const p = APT.restricted.labelAt; cx.fillText(APT.restricted.label, sx(p[0]), sy(p[1])); }
  const IMGON = mapImagery();
  if (!IMGON) { cx.strokeStyle = C.border; cx.setLineDash([2,3]); for (const l of BORDERS) { poly(l,false); cx.stroke(); } cx.setLineDash([]);
  drawRockRelief(); }
  // towns and airports
  cx.font = `500 12px ${FONT_L}`;
  if (!IMGON) for (const [n,x,y] of TOWNS) { const X = sx(x), Y = sy(y); if (X < -40 || Y < -20 || X > W+40 || Y > H+20) continue; cx.fillStyle = rgba('town', .55); cx.fillRect(X-1.5, Y-1.5, 3, 3); cx.fillStyle = rgba('town', .6); cx.fillText(n.toUpperCase(), X+5, Y+4); }
  for (const [n,x,y] of AIRPORTS) { const X = sx(x), Y = sy(y); cx.strokeStyle = rgba('apt', .55); cx.lineWidth = 1; cx.beginPath(); cx.arc(X, Y, 4, 0, 7); cx.stroke(); cx.beginPath(); cx.moveTo(X-6, Y); cx.lineTo(X+6, Y); cx.stroke(); cx.fillStyle = rgba('apt', .6); cx.font = `10px ${FONT_D}`; cx.fillText(n, X+7, Y-5); }
  // range rings and bearing scale around the radar reference
  if (sc < 60) {
    const X0 = sx(RADAR_REF[0]), Y0 = sy(RADAR_REF[1]);
    cx.strokeStyle = C.ring; cx.lineWidth = 1; cx.fillStyle = C.ringTxt; cx.font = `10px ${FONT_D}`;
    for (let r = 5; r <= 50; r += 5) { cx.beginPath(); cx.arc(X0, Y0, r*sc, 0, 7); cx.stroke(); if (r % 10 === 0) cx.fillText(r, X0 + r*sc*0.707 + 2, Y0 - r*sc*0.707); }
    const R = 40*sc;
    for (let b = 0; b < 360; b += 5) { const L = b % 30 === 0 ? 10 : 4, s = Math.sin(b*D2R), c = Math.cos(b*D2R); cx.beginPath(); cx.moveTo(X0 + s*R, Y0 - c*R); cx.lineTo(X0 + s*(R+L), Y0 - c*(R+L)); cx.stroke(); if (b % 30 === 0) { cx.textAlign = 'center'; cx.fillText(String(b).padStart(3,'0'), X0 + s*(R+20), Y0 - c*(R+20) + 4); cx.textAlign = 'left'; } }
  }
}
function drawRockRelief(){
  if (!APT.drawnTown) { if (APT.drawRelief) APT.drawRelief(); return; }
  const sc = V.scale;
  cx.fillStyle = rgba('reliefFill', .22); cx.strokeStyle = rgba('relief', .45); cx.lineWidth = 1; poly(ROCK); cx.fill(); cx.stroke();
  for (let k = 0.75; k > 0.15; k -= 0.2) { const pts = ROCK.map(p => [ROCK_TOP[0]+(p[0]-ROCK_TOP[0])*k, ROCK_TOP[1]+(p[1]-ROCK_TOP[1])*k]); cx.strokeStyle = rgba('relief', 0.18+0.25*(1-k)); poly(pts); cx.stroke(); }
  if (sc > 22 && sc < 900) { cx.fillStyle = rgba('reliefTxt', .95); cx.font = `500 12px ${FONT_L}`; cx.fillText('▲ 1398  ROCK · NO OVERFLIGHT', sx(ROCK_TOP[0])+6, sy(ROCK_TOP[1])+4); }
}

function drawProcedures(){
  const sc = V.scale; if (sc > 400) return;
  cx.lineWidth = 1;
  for (const g of Object.keys(ARR_ROUTE)) for (const rk of (APT.arrRoutes ? APT.arrRoutes() : [S.rwy])) { cx.strokeStyle = rgba('proc', .26); cx.setLineDash([4,5]); poly(ARR_ROUTE[g][rk].map(id => WP[id].p), false); cx.stroke(); }
  cx.setLineDash([]);
  const inUse = APT.appRwys ? APT.appRwys() : [S.rwy];   // every landing runway in use (Belfast has one at each airfield)
  for (const k of RW_ENDS) {
    const F = FINAL[k]; if (!F) continue; const on = inUse.includes(k); cx.strokeStyle = on ? rgba('proc', .75) : rgba('lab', .2); cx.lineWidth = on ? 1.3 : 1;
    poly(F.pts, false); cx.stroke();
    if (F.ticks) { const ob = norm(crsOf(k) + 180), nx = Math.cos(ob*D2R), ny = Math.sin(ob*D2R); for (let n = 1; n <= 10; n++) { const p = add(F.pts[F.pts.length-1], ob, n), L = n % 5 === 0 ? 7 : 4; cx.beginPath(); cx.moveTo(sx(p[0]) - nx*L, sy(p[1]) - ny*L); cx.lineTo(sx(p[0]) + nx*L, sy(p[1]) + ny*L); cx.stroke(); } }
  }
  // RNP AR paths to the runway in use (dashed), and the one the selected flight is cleared for (solid)
  for (const F of Object.values(FINAL)) if (F.rnp && inUse.includes(F.rwy)) {
    const mine = S.sel && finOf(S.sel) === F; cx.strokeStyle = rgba('proc', mine ? .8 : .35); cx.lineWidth = mine ? 1.4 : 1; cx.setLineDash(mine ? [] : [6, 4]);
    poly(F.pts, false); cx.stroke(); if (mine) { cx.setLineDash([2, 4]); poly(F.missPts, false); cx.stroke(); }
    cx.setLineDash([]);
  }
  cx.strokeStyle = rgba('proc', .4); cx.lineWidth = 1;
  for (const w of Object.values(WP)) if (w.hold) {
    const inb = w.hold.inb, out = add(w.p, inb+180, 3.2), side = add(w.p, inb+90, 1.6), side2 = add(out, inb+90, 1.6);
    poly([w.p, out], false); cx.stroke(); poly([side, side2], false); cx.stroke();
    cx.beginPath(); const a1 = sx(w.p[0]), b1 = sy(w.p[1]), a2 = sx(side[0]), b2 = sy(side[1]); cx.arc((a1+a2)/2, (b1+b2)/2, Math.hypot(a2-a1, b2-b1)/2, Math.atan2(b2-b1, a2-a1) + Math.PI, Math.atan2(b2-b1, a2-a1) + 2*Math.PI); cx.stroke();
    if (sc > 6) { cx.fillStyle = rgba('proc', .6); cx.font = `10px ${FONT_D}`; cx.fillText(`HOLD ${w.hold.min}+`, sx(side2[0])+4, sy(side2[1])+4); }
  }
  cx.font = `10.5px ${FONT_D}`;
  for (const w of Object.values(WP)) {
    if (w.hide) continue;
    const X = sx(w.p[0]), Y = sy(w.p[1]); if (X < -50 || Y < -50 || X > W+50 || Y > H+50) continue;
    const pt = !!w.decLabel;
    if ((pt && sc < 12) || (w.minor && sc < 9)) continue;
    cx.strokeStyle = pt ? rgba('proc', .9) : rgba('lab', .65);
    cx.beginPath(); cx.moveTo(X, Y-4.5); cx.lineTo(X+4, Y+3); cx.lineTo(X-4, Y+3); cx.closePath(); cx.stroke();
    if (sc > 5) { cx.fillStyle = pt ? rgba('proc', .9) : rgba('lab', .6); cx.fillText(pt ? w.decLabel : w.id, X+6, Y+3); }
  }
  const X = sx(RADAR_REF[0]), Y = sy(RADAR_REF[1]); cx.strokeStyle = rgba('apt', .75); cx.beginPath(); for (let k=0;k<6;k++){ const a=k*Math.PI/3; cx[k?'lineTo':'moveTo'](X+5*Math.cos(a), Y+5*Math.sin(a)); } cx.closePath(); cx.stroke();
  if (sc < 120) { cx.fillStyle = rgba('apt', .75); cx.fillText(APT.radarName, X+7, Y-6); }
}

// ── aerodrome ─────────────────────────────────────────────
const RHW = APT.rwyHalfWidth || 22.5, RSS = RHW - 0.9;   // runway half-width (45 m at Gibraltar and Madeira) and its side stripes
const AD = {
  rwyPoly: [[0,-RHW],[0,RHW],[RWY_M,RHW],[RWY_M,-RHW]],
  // taxiway centrelines: every taxi-graph edge, the runway fillets and the north apron taxiway's far end
  twys: Object.fromEntries([
    ...GE.map((e, i) => ['e' + i, [[GN[e.a].m, GN[e.a].off], [GN[e.b].m, GN[e.b].off]]]),
    ...Object.entries(FIL).flatMap(([k, f]) => ['W', 'E'].map(d => [k + d, [...f[d], [GN[HOLDS[k].rwy].m, GN[HOLDS[k].rwy].off]]])),
    ...(AD_SITE.twyExtra || [])
  ]),
  ...AD_SITE
};
// Which lines are painted: where the profile has the real OpenStreetMap centrelines (osmLines, London City) those alone,
// so the taxi graph's own straight links don't draw a second, slightly different line beside them; elsewhere every graph
// edge and fillet, except the unpainted links (e.bare: Manchester's crossovers between parallel lines). Painted edge lines are Gibraltar's (AD 2.9, edgeLines) and only run along plain taxiways, never the
// runway links or apron taxilanes where they would cut across the fillets and stands; the blue edge lights follow the same set.
const LINE_KEYS = Object.keys(AD.twys).filter(k => (!AD.osmLines || (AD.twyExtra || []).some(e => e[0] === k)) && !(/^e\d+$/.test(k) && GE[+k.slice(1)].bare));
const EDGE_KEYS = LINE_KEYS.filter(k => AD.twys[k].every(([, o]) => Math.abs(o) > RHW + 25) && !(/^e\d+$/.test(k) && GE[+k.slice(1)].tw === 'APRON'));
// ── taxiway designators and intermediate holding points, shared by every airport ──
// Designators come from the taxi graph: one sign at the middle of each stretch of a named taxiway and more along long
// ones, drawn as yellow-on-black location signs. Where they would overlap, the more important one (the longer
// taxiway) wins, so the map stays readable at any zoom.
let TWY_ANCH = null;
function twyAnchors(){
  if (TWY_ANCH) return TWY_ANCH;
  const out = [], SP = 380*M2NM;
  const byTw = {}; for (const e of GE) if (e.tw && e.tw !== 'APRON' && !/~/.test(e.tw)) (byTw[e.tw] ||= []).push(e);
  for (const [tw, es] of Object.entries(byTw)) {
    // connected stretches of this taxiway
    const seen = new Set();
    for (const e0 of es) {
      if (seen.has(e0)) continue;
      const comp = [], q = [e0]; seen.add(e0);
      while (q.length) { const e = q.shift(); comp.push(e); for (const n of [e.a, e.b]) for (const [, x] of GN[n].adj) if (x.tw === tw && !seen.has(x)) { seen.add(x); q.push(x); } }
      const L = comp.reduce((s, e) => s + e.len, 0); if (L < 25*M2NM) continue;
      let acc = 0, next = Math.min(L/2, SP/2);
      for (const e of comp) {
        while (acc + e.len >= next) { const f = (next - acc)/(e.len || 1), a = GN[e.a].p, b = GN[e.b].p; out.push({ tw, p: [a[0] + (b[0] - a[0])*f, a[1] + (b[1] - a[1])*f], pri: L, k: Math.round((next - Math.min(L/2, SP/2))/SP) }); next += SP; }
        acc += e.len;
      }
    }
  }
  // drawn-only taxiways (no traffic) named by the profile
  const tws = new Set(Object.keys(byTw));
  if (typeof rm === 'function') for (const [k, m, o] of AD.twyLabels || []) if (!tws.has(k)) out.push({ tw: k, p: rm(m, o), pri: 0, k: 0 });
  out.sort((a, b) => b.pri - a.pri);
  return TWY_ANCH = out;
}
// ── lead-on and lead-off lines ──
// The yellow taxiway centreline carries on over the runway along each fillet curve until it meets the runway centreline,
// then runs 60 m beside it, 0.9 m to the side (ICAO Annex 14 5.2.8; the FAA lead-on and lead-off lines are laid out the
// same way). A taxiway that meets the runway square on (a crossing) just runs straight across.
function leadLine(pts){   // [m, off] in a runway frame, from the runway centreline out to the taxiway
  if (leadStubs().has(pts)) return [pts[pts.length - 1], pts[pts.length - 1]];
  const out = pts.map(p => p.slice()), [a, b] = out, dm = b[0] - a[0], s = Math.sign(out[out.length - 1][1]) || 1;
  if (Math.abs(dm) < Math.abs(b[1] - a[1])*0.4) return out;
  // it meets the centreline and runs on along it (60 m, as painted), one line where the leads from both sides of the
  // runway meet; a profile whose lead lines are true fillet curves (APT.leadCurves: Sydney) ends them at the centreline
  out[0] = [a[0], 0];
  if (APT.leadCurves) return out;
  return [[a[0] - Math.sign(dm)*60, 0], ...out];
}
// a short line straight across to the centreline where a curved lead already leaves from the same point (the turn-off's other direction, which
// has no curve of its own: Paris W4, Sydney A2, Brisbane A4S) is a stub that goes nowhere: not painted. A crossing, with a taxiway on the
// other side of the runway too, keeps its line
let LEAD_STUBS = null;
function leadStubs(){
  if (LEAD_STUBS) return LEAD_STUBS; LEAD_STUBS = new Set();
  const L = []; for (const k in FIL) for (const d of ['W', 'E']) { const f = FIL[k][d], H = HOLDS[k]; if (f && f.length > 1 && H) { const z = f[f.length - 1]; L.push({ on: H.on, f, m: z[0], o: z[1], sq: Math.abs(f[1][0] - f[0][0]) < Math.abs(f[1][1] - f[0][1])*0.4 && f.length < 4 }); } }
  for (const a of L) if (a.sq && L.some(b => !b.sq && b.on === a.on && Math.abs(b.m - a.m) < 4 && b.o*a.o > 0) && !L.some(b => b.on === a.on && b.o*a.o < 0 && Math.abs(b.m - a.m) < 25)) LEAD_STUBS.add(a.f);
  return LEAD_STUBS;
}
// graph edges that only repeat a line already painted (New York's J, PD and F): the straight link from a holding point to the runway edge
// where the mapped curve goes there too, and the mapped curve's last part over the runway, which the lead-on line paints
let DUP_EDGES = null;
function dupEdges(){
  if (DUP_EDGES) return DUP_EDGES; DUP_EDGES = new Set(); DUP_EDGES.cut = new Map();
  const isR = id => /^R\d/.test(id), near = (p, a, b) => segDistM(p, a, b) < 2.5;
  for (const e of GE) { const r = isR(e.a) ? e.a : isR(e.b) ? e.b : null, h = r === e.a ? e.b : e.a; if (!r || isR(h) || e.len < 15*M2NM) continue;
    const seen = new Set([h]); let fr = [h], hit = false;
    for (let k = 0; k < 7 && !hit; k++) { const nx = [];
      for (const u of fr) for (const [v, x] of GN[u].adj) { if (x === e || seen.has(v) || isR(v)) continue; if (near(GN[r].p, GN[u].p, GN[v].p)) hit = true; seen.add(v); if (dist(...GN[v].p, ...GN[h].p) < e.len*1.6) nx.push(v); } fr = nx; }
    if (hit) DUP_EDGES.add(e); }
  const leads = {}; for (const k in FIL) { const H = HOLDS[k], f = H && FIL[k].W; if (f && f.length > 2) (leads[H.on] ||= []).push(f); }
  for (const R of RWYS) { const F = leads[R.id]; if (!F) continue;
    for (const e of GE) { if (isR(e.a) || isR(e.b)) continue; const P = [GN[e.a].p, GN[e.b].p], q = P.map(p => [R.mOf(p), R.offOf(p)]); if (q.some(p => Math.abs(p[1]) > 41 || p[0] < -200 || p[0] > R.len + 200)) continue;
      if (F.some(f => q.every(p => f.some((a, i) => i && segDistM(R.rm(...p), R.rm(...f[i-1]), R.rm(...a)) < 2.5)))) DUP_EDGES.add(e); } }
  // the edge that runs in to the lead-on line's outer end is painted to that end, not past it
  for (const R of RWYS) for (const f of leads[R.id] || []) { const z = R.rm(...f[f.length - 1]);
    for (const e of GE) { if (DUP_EDGES.has(e) || isR(e.a) || isR(e.b)) continue; const A = GN[e.a].p, B = GN[e.b].p; if (segDistM(z, A, B) > 3) continue;
      const oa = R.offOf(A), ob = R.offOf(B), inner = Math.abs(oa) < Math.abs(ob) ? 'a' : 'b'; if (oa*ob < 0 || Math.abs(inner === 'a' ? oa : ob) > 41 || Math.max(Math.abs(oa), Math.abs(ob)) < 41) continue;
      if (GN[e[inner]].adj.every(([, x]) => x === e || DUP_EDGES.has(x))) DUP_EDGES.cut.set(e, { [inner]: z }); } }
  return DUP_EDGES;
}
// yellow ground paint: over the pale street map a thin dark casing goes underneath so the line still reads
// (draw strokes the paths and leaves the colour and width alone)
function groundLines(w, draw, col){
  if (mapImagery() && C.name !== 'dark') { cx.save(); cx.strokeStyle = 'rgba(30,34,40,.55)'; cx.lineWidth = w + 1.6; draw(); cx.restore(); }
  cx.strokeStyle = col || C.yellow; cx.lineWidth = w; draw();
}
// the coloured lines of a lane painted with three (Manchester's NA, NB and Z: blue and orange either side of the yellow
// centre line; Gatwick's S: S West blue, S East red); every other line is yellow
const LINE_COL = { b: '#2f7fe0', o: '#f08a1c', r: '#e0362c' };
const lineCol = k => { const e = /^e\d+$/.test(k) && GE[+k.slice(1)]; return (e && LINE_COL[e.line]) || null; };
// ── taxiway pavement at its published width, laid over the street map ──
// AD.pave per airport: w = default width (m), by = widths per taxiway (0: not paved, e.g. grass), edge = 'faa' for the
// FAA continuous double yellow edge marking. lines: [{ pts: screen points, w }],
// blds: building outlines (screen points) the paving must not cover.
function paveWidth(tw){ const P = AD.pave || {}, b = P.by || {}; return tw in b ? b[tw] : (P.w || 18); }
// clip the building outlines (screen points) out of what is drawn next, inside a save/restore
// (an outline wholly off the screen changes nothing on it, so it is left out)
function clipOut(blds){ if (!blds.length) return; cx.beginPath(); cx.rect(0, 0, W, H);
  for (const b of blds) { if (b.every(q => q[0] < 0) || b.every(q => q[0] > W) || b.every(q => q[1] < 0) || b.every(q => q[1] > H)) continue; b.forEach((q, i) => cx[i ? 'lineTo' : 'moveTo'](...q)); cx.closePath(); }
  cx.clip('evenodd'); }
// every painted taxiway graph edge as a screen segment [x1, y1, x2, y2, colour (null: yellow)], leaving out those wholly
// off the screen and the unpainted links (e.bare)
function edgeSegs(){
  const out = [], dup = dupEdges();
  for (const e of GE) { if (e.bare || e.onDash || dup.has(e)) continue; const cut = dup.cut.get(e) || {}, a = cut.a || GN[e.a].p, b = cut.b || GN[e.b].p, x1 = sx(a[0]), y1 = sy(a[1]), x2 = sx(b[0]), y2 = sy(b[1]);
    if (Math.max(x1, x2) < -20 || Math.min(x1, x2) > W + 20 || Math.max(y1, y2) < -20 || Math.min(y1, y2) > H + 20) continue; out.push([x1, y1, x2, y2, LINE_COL[e.line] || null, !!e.dashed]); }
  return out;
}
// lines the charts draw dashed are painted dashed (CLAUDE.md): 2.5 m on, 2 m off
const chartDash = () => [2.5*V.scale/1852, 2*V.scale/1852];
// the taxi graph's lines painted on the ground: yellow, the blue and orange lines of three-line lanes in their colours;
// the edges the chart draws dashed (e.dashed), and the profile's dashed lines (dashedLines, ground-common.js), dashed
function paintEdgeLines(w){ const segs = edgeSegs();
  for (const col of [null, ...Object.values(LINE_COL)]) groundLines(w, () => { for (const [x1, y1, x2, y2, c, d] of segs) if (c === col && !d) { cx.beginPath(); cx.moveTo(x1, y1); cx.lineTo(x2, y2); cx.stroke(); } }, col);
  if (!CHART_DASHED.length && !segs.some(s => s[5])) return;
  cx.save(); cx.lineCap = 'butt'; cx.setLineDash(chartDash());
  groundLines(w, () => { for (const [x1, y1, x2, y2, , d] of segs) if (d) { cx.beginPath(); cx.moveTo(x1, y1); cx.lineTo(x2, y2); cx.stroke(); }
    for (const l of CHART_DASHED) { cx.beginPath(); l.forEach((p, i) => cx[i ? 'lineTo' : 'moveTo'](sx(p[0]), sy(p[1]))); cx.stroke(); } });
  cx.restore(); }
// the stands' lead-in lines: solid, or dashed where the chart has them dashed (s.dashed)
function paintStandLeads(w){ cx.save(); cx.lineCap = 'butt';
  for (const d of [false, true]) { const L = STANDS.filter(s => !s.noLead && !!s.dashed === d); if (!L.length) continue; cx.setLineDash(d ? chartDash() : []);
    groundLines(w, () => { for (const s of L) for (const l of leadParts(s)) { cx.beginPath(); l.forEach((p, i) => cx[i ? 'lineTo' : 'moveTo'](sx(p[0]), sy(p[1]))); cx.stroke(); } }); }
  cx.restore(); }
// a stand's line in pieces: whole, or without the short gaps a chart leaves in it (s.breaks: [[from, to]…], metres along it; Bergen)
function leadParts(s){
  const line = s.line || [s.lp, s.p]; if (!s.breaks) return [line]; if (s.leadIn) return s.leadIn;
  const out = [[line[0]]]; let L = 0;
  for (let i = 1; i < line.length; i++) { const a = line[i-1], b = line[i], d = dist(...a, ...b)/M2NM, at = m => [a[0] + (b[0] - a[0])*(m - L)/d, a[1] + (b[1] - a[1])*(m - L)/d];
    for (const [x, y] of s.breaks) { if (x > L && x <= L + d) { out[out.length-1].push(at(x)); out.push([]); } if (y > L && y <= L + d) out[out.length-1].push(at(y)); }
    if (!s.breaks.some(([x, y]) => L + d > x && L + d < y)) out[out.length-1].push(b); L += d; }
  return s.leadIn = out.filter(l => l.length > 1);
}
// The short pieces mapped as apron that join one taxiway to another (Geneva: Link 5 round onto Inner) are taxiway pavement too, or the
// taxiway stops and starts again either side of them: up to 110 m between two named taxiways
let APRON_LINKS = null;
function apronLinks(){
  if (APRON_LINKS) return APRON_LINKS;
  const named = n => GN[n].adj.some(([, x]) => x.tw && x.tw !== 'APRON'), use = new Set(), MAX = 110*M2NM;
  for (const id in GN) { if (!named(id) || !GN[id].adj.some(([, x]) => x.tw === 'APRON')) continue;
    const D = { [id]: 0 }, via = {}, q = [id];                    // shortest ways out over apron pieces, stopping at the next named taxiway
    while (q.length) { q.sort((a, b) => D[a] - D[b]); const n = q.shift();
      if (n !== id && named(n)) { for (let k = n; via[k]; k = via[k][0]) use.add(via[k][1]); continue; }
      for (const [m, x] of GN[n].adj) { if (x.tw !== 'APRON') continue; const d = D[n] + x.len; if (d > MAX || d >= (D[m] ?? Infinity)) continue; D[m] = d; via[m] = [n, x]; if (!q.includes(m)) q.push(m); } } }
  APRON_LINKS = [...use].map(e => [GN[e.a].p, GN[e.b].p]); APRON_LINKS.set = use; return APRON_LINKS;
}
const apronLink = e => { apronLinks(); return APRON_LINKS.set.has(e); };
function drawPavement(lines, blds, mpx){
  lines = [...lines, ...apronLinks().map(l => ({ pts: l.map(p => [sx(p[0]), sy(p[1])]), w: (AD.pave && AD.pave.w) || 23 }))];
  const P = AD.pave || {}, byW = new Map();
  // one opaque path per width, so where stretches overlap at a junction the shading never shows a darker patch
  for (const l of lines) if (l.w > 0 && l.pts.length > 1) { if (!byW.has(l.w)) byW.set(l.w, []); byW.get(l.w).push(l); }
  const pass = (col, dw) => {
    cx.strokeStyle = col;
    for (const [w, ls] of byW) { if (w + dw <= 0) continue; cx.lineWidth = Math.max(1, (w + dw)*mpx); cx.beginPath(); for (const l of ls) l.pts.forEach((q, i) => cx[i ? 'lineTo' : 'moveTo'](...q)); cx.stroke(); }
  };
  cx.save(); cx.lineJoin = cx.lineCap = 'round';
  clipOut(blds);
  pass(C.asphalt, 0);
  if (P.edge === 'faa' && mpx > 1.1) {
    // two 15 cm yellow lines 15 cm apart at the pavement edge: drawn as nested strokes so they break where taxiways meet
    const gap = Math.max(0.35, 1/mpx);
    pass(C.yellow, 0); pass(C.asphalt, -gap); pass(C.yellow, -2*gap); pass(C.asphalt, -3*gap);
  }
  cx.restore();
}
// ── stand markings: lead-in, stop bar, number box; on the drawn chart also the red stand safety box and restraint line ──
// The box is as wide as the stand: the gap to the stand beside it, so neighbouring boxes share a line, as painted.
// Multiple-apron-ramp stands (47 with 47L/47R, A7 with A7A/A7B) keep one box for the full-size stand; the others get their own
// lead-in and stop bar inside it.
let STAND_SZ = null;
function standSize(s){
  if (AD.standBox) return AD.standBox(s);
  if (!STAND_SZ) {
    STAND_SZ = new Map();
    const ids = new Set(STANDS.map(t => t.id)), base = t => { const m = /^(.*\d)[LRAB]$/.exec(t.id); return m && ids.has(m[1]) ? m[1] : t.id; };
    for (const t of STANDS) {
      const u = [Math.sin(t.hdg*D2R), Math.cos(t.hdg*D2R)]; let lat = Infinity, near = Infinity;
      for (const o of STANDS) {
        if (o === t || base(o) === base(t)) continue;
        const dx = (o.p[0] - t.p[0])/M2NM, dy = (o.p[1] - t.p[1])/M2NM, al = dx*u[0] + dy*u[1], la = Math.abs(dx*u[1] - dy*u[0]);
        if (Math.abs(al) < 30 && la > 10) lat = Math.min(lat, la);
        if (la > 10 || Math.abs(al) > 10) near = Math.min(near, Math.hypot(dx, dy));
      }
      // stands round a curved pier fan out, so the nearest stand at any angle also caps the width
      const w = clamp(Math.min(isFinite(lat) ? lat : 38, near*1.1) - 1, 30, 82);
      STAND_SZ.set(t, { w, l: clamp(w + 6, 24, 80), f: 0.56, sub: base(t) !== t.id });
    }
  }
  return STAND_SZ.get(s);
}
function strokeSmooth(P){   // screen points, rounded through the mid-points so mapped curves stay smooth
  cx.beginPath(); cx.moveTo(...P[0]);
  for (let i = 1; i < P.length - 1; i++) cx.quadraticCurveTo(P[i][0], P[i][1], (P[i][0] + P[i+1][0])/2, (P[i][1] + P[i+1][1])/2);
  cx.lineTo(...P[P.length - 1]); cx.stroke();
}
// a runway designator, read from the approach: a parallel runway's letter sits under the number, nearer the threshold
function drawRwyDesignator(X, Y, rw, crs, size){
  const num = rw.replace(/[LRC]$/, ''), let_ = rw.slice(num.length);
  cx.save(); cx.translate(X, Y); cx.rotate(crs*D2R); cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.font = `700 ${size}px ${FONT_L}`;
  if (let_) { cx.fillText(let_, 0, size*0.55); cx.fillText(num, 0, -size*0.55); } else cx.fillText(rw, 0, 0);
  cx.restore(); cx.textBaseline = 'alphabetic'; cx.textAlign = 'left';
}
// ── runway-holding positions: one place for the paint, the red stop bar lights (night.js) and the sign, at every airport ──
// Each bar: { p: its middle, d: the way across it towards the runway, hw: half its length (m), rid, ids: its nodes }. It lies square to the
// taxiway's own centreline (measured 15 m either side, so a kink next to it doesn't skew it) from edge to edge of the pavement; where two
// lines run side by side through the holding position it is a single bar over both. Heathrow's lie along the runway (APT.holdSpan).
let HBARS = null;
function holdBars(){
  const key = Object.keys(GN).length + '|' + mapImagery(); if (HBARS && HBARS.key === key) return HBARS.list;
  const list = [], ret = typeof RET_NODES !== 'undefined' ? RET_NODES : null;
  const walk = (id, v) => { let u = id, w = v, L = dist(...GN[u].p, ...GN[w].p)/M2NM, g = 0;   // 15 m or more along the lane, straight on at each node
    while (L < 15 && g++ < 12) { const h = brg(...GN[u].p, ...GN[w].p); let b = null, bd = 60;
      for (const [x] of GN[w].adj) { if (x === u) continue; const q = dist(...GN[w].p, ...GN[x].p); if (q < 1e-7) continue; const a = Math.abs(angDiff(h, brg(...GN[w].p, ...GN[x].p))); if (a < bd) { bd = a; b = x; } }
      if (!b) break; L += dist(...GN[w].p, ...GN[b].p)/M2NM; u = w; w = b; }
    return GN[w].p; };
  // the taxiway's direction through a node, towards the runway
  const across = (id, near) => { const n = GN[id], ends = n.adj.filter(([v]) => dist(...n.p, ...GN[v].p) > 1e-7).map(([v]) => walk(id, v)); if (!ends.length) return null;
    let best = null; for (let i = 0; i < ends.length; i++) for (let j = i + 1; j < ends.length; j++) { const a = Math.abs(angDiff(brg(...n.p, ...ends[i]), brg(...n.p, ...ends[j]))); if (!best || a > best.a) best = { a, i, j }; }
    if (best && best.a > 90) { const [x, y] = near(ends[best.i]) < near(ends[best.j]) ? [ends[best.i], ends[best.j]] : [ends[best.j], ends[best.i]]; return brg(...y, ...x); }
    const x = ends.slice().sort((a, b) => near(a) - near(b))[0], d = brg(...n.p, ...x); return near(x) > near(n.p) ? norm(d + 180) : d; };
  for (const [id, n] of Object.entries(GN)) {
    if (!n.p || !n.p.hs || (ret && ret.has(id))) continue; let R; try { R = rwyById(n.p.hs); } catch (e) { continue; } if (!R || !R.offOf) continue;
    const near = q => Math.abs(R.offOf(q)), tw = (n.adj.find(([, e]) => e.tw && e.tw !== 'APRON') || [0, {}])[1].tw;
    if (APT.holdSpan) { const m = R.mOf(n.p), o = R.offOf(n.p), d = brg(...n.p, ...R.rm(m, 0)); for (const [a, b] of APT.holdSpan(R, m, o)) list.push({ p: R.rm((a + b)/2, o), d, hw: (b - a)/2, rid: n.p.hs, ids: [id] }); continue; }
    const d = across(id, near); if (d == null) continue;
    list.push({ p: n.p.slice(0, 2), d, hw: Math.max(7, paveWidth(tw)/2 - 0.5), rid: n.p.hs, ids: [id] });
  }
  if (!list.length && !APT.drawAirport) for (const [k, H] of Object.entries(HOLDS)) { const p = rm(H.m, H.off);   // the airports drawn in the runway's own frame
    const d0 = H.across ? brg(...p, ...rm(H.m - H.across, H.off)) : brg(...p, ...rm(H.m, 0)), d1 = GN[H.node] ? across(H.node, q => Math.abs(offOf(q))) : null;
    list.push({ p, d: d1 != null && Math.abs(angDiff(d0, d1)) > 25 ? d1 : d0, hw: 9.5, rid: RWYS[0].id, ids: [H.node], k, rgl: H.rgl }); }
  // two through the same holding position, side by side or splitting apart there: one bar over both
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], b = list[j], s = dist(...a.p, ...b.p)/M2NM;
    const D = Math.abs(angDiff(a.d, b.d)), md = norm(a.d + angDiff(a.d, b.d)/2), al = Math.abs(Math.cos(angDiff(md, brg(...a.p, ...b.p))*D2R))*s;
    if (a.rid !== b.rid || !(s < 12 && D < 60 || D < 45 && al < 6 && s < a.hw + b.hw)) continue;
    a.d = md; const w = Math.abs(Math.sin(angDiff(a.d, brg(...a.p, ...b.p))*D2R))*s;
    a.p = [(a.p[0] + b.p[0])/2, (a.p[1] + b.p[1])/2]; a.hw = Math.max(a.hw, b.hw) + w/2; a.ids.push(...b.ids); list.splice(j--, 1); }
  if (APT.moreBars) list.push(...APT.moreBars());   // lines at positions that aren't on the aeroplanes' taxi graph: { p, d, hw, rid, sign, k, ids: [] }
  HBARS = { key, list }; return list;
}
// the paint at this zoom, in pixels: how many lines, how far apart; back: how far short of the bar's middle the lights stand
function holdBarPx(){ const mpx = V.scale/1852, n = mpx < 0.45 ? 1 : mpx < 1.1 ? 2 : 4, gap = Math.max(0.6*mpx, n === 4 ? 2.4 : 2.8); return { n, gap, w: Math.max(0.3*mpx, 1.1), back: (n - 1)*gap/2 + Math.max(2.6, 1.1*mpx) }; }
// a bar on the screen: its middle, the unit vector towards the runway (u) and along the bar (v), and half its length
function holdBarXY(b){ const X = sx(b.p[0]), Y = sy(b.p[1]), q = [b.p[0] + Math.sin(b.d*D2R), b.p[1] + Math.cos(b.d*D2R)], a = sx(q[0]) - X, c = sy(q[1]) - Y, L = Math.hypot(a, c) || 1; return { X, Y, u: [a/L, c/L], v: [-c/L, a/L], h: b.hw*V.scale/1852 }; }
// pattern A: two solid lines on the taxiway side, two dashed on the runway side. Zoomed out, where four would run together, one of each, then
// a single line
function drawHoldBars(){
  const { n, gap, w } = holdBarPx(), mpx = V.scale/1852, dash = [Math.max(0.9*mpx, 3), Math.max(0.9*mpx, 2.6)];
  cx.save(); cx.lineCap = 'butt';
  const paint = (extra, col) => { cx.strokeStyle = col; cx.lineWidth = w + extra;
    for (const b of holdBars()) { const { X, Y, u, v, h } = holdBarXY(b); if (X < -60 || Y < -60 || X > W + 60 || Y > H + 60) continue;
      for (let i = 0; i < n; i++) { const o = (i - (n - 1)/2)*gap, x = X + u[0]*o, y = Y + u[1]*o; cx.setLineDash(!extra && i >= n/2 ? dash : []);
        cx.beginPath(); cx.moveTo(x - v[0]*h, y - v[1]*h); cx.lineTo(x + v[0]*h, y + v[1]*h); cx.stroke(); } } };
  if (mapImagery() && C.name !== 'dark') paint(1.4, 'rgba(30,34,40,.55)');
  paint(0, '#f5c518'); cx.restore();
}
function drawGroundSigns(){
  const sc = V.scale, mpx = sc/1852; if (sc < 140) return;
  const P2 = p => [sx(p[0]), sy(p[1])], boxes = [];
  const free = (x, y, w, h) => { if (x + w < 0 || y + h < 0 || x > W || y > H) return false; for (const b of boxes) if (x < b[0] + b[2] + 4 && b[0] < x + w + 4 && y < b[1] + b[3] + 3 && b[1] < y + h + 3) return false; boxes.push([x, y, w, h]); return true; };
  // clear of the holding lines: a sign never sits on one
  const bars = holdBars().map(b => { const q = holdBarXY(b); return { ...q, b }; }).filter(q => q.X > -80 && q.Y > -80 && q.X < W + 80 && q.Y < H + 80), BK = holdBarPx().back + 2;
  const onBar = (x, y, w, h, BK = 3) => bars.find(q => { for (let i = -6; i <= 6; i++) { const X = q.X + q.v[0]*q.h*i/6, Y = q.Y + q.v[1]*q.h*i/6; if (X > x - BK && X < x + w + BK && Y > y - BK && Y < y + h + BK) return true; } return false; });
  const off = (p, d, m) => [p[0] + Math.sin(d*D2R)*m*M2NM, p[1] + Math.cos(d*D2R)*m*M2NM];
  // intermediate holding positions: a single dashed yellow line across the taxiway, and a sign with its name
  const fsH = clamp(3.4*mpx, 10, 16);
  for (const h of Object.values(IHPS)) { if (h.quiet) continue;
    const p = GN[h.node].p, a = P2(off(p, h.dir + 90, 13)), b = P2(off(p, h.dir - 90, 13));
    cx.save(); cx.lineCap = 'butt';
    cx.strokeStyle = 'rgba(20,23,26,.75)'; cx.lineWidth = Math.max(4, 1.3*mpx); cx.beginPath(); cx.moveTo(...a); cx.lineTo(...b); cx.stroke();
    cx.strokeStyle = '#f5c518'; cx.lineWidth = Math.max(2.4, 0.8*mpx); cx.setLineDash([Math.max(4, 1.6*mpx), Math.max(3, 1.1*mpx)]);
    cx.beginPath(); cx.moveTo(...a); cx.lineTo(...b); cx.stroke(); cx.restore();
    if (h.noSign) continue;
    // the sign stands on the runway side of the taxiway, clear of the stands
    const side = typeof offOf === 'function' && !APT.runways && Math.abs(offOf(off(p, h.dir - 90, 20))) < Math.abs(offOf(off(p, h.dir + 90, 20))) ? -90 : 90;
    cx.font = `700 ${fsH}px ${FONT_L}`; const tw = cx.measureText(h.id).width + 8, at = d => { const q = P2(off(p, h.dir + d, 22)); return [q[0] - tw/2, q[1] - fsH*0.6]; };
    let [x, y] = at(side); if (onBar(x, y, tw, fsH*1.25)) [x, y] = at(-side);   // the other side where a holding line is in the way
    if (free(x, y, tw, fsH*1.25)) { cx.fillStyle = '#f5c518'; cx.fillRect(x, y, tw, fsH*1.25); cx.strokeStyle = '#111'; cx.lineWidth = 1; cx.strokeRect(x + 0.5, y + 0.5, tw - 1, fsH*1.25 - 1); cx.fillStyle = '#111'; cx.fillText(h.id, x + 4, y + fsH*0.98); }
  }
  // several runways (New York): a red mandatory sign with the runway at each holding position
  // with the holding point's name on a location sign beside it (black, yellow letters), so a line-up point can be picked off the map
  const own = !APT.drawAirport;   // an airport drawn in the runway's own frame: the point's letter with it
  if (own ? sc > 220 : APT.runways && sc > (APT.holdSigns ? 150 : 800)) { const fr = clamp(3*mpx, 9.5, 14); cx.font = `700 ${fr}px ${FONT_L}`;
    const nameAt = {}; if (APT.holdSigns) for (const [k, Hd] of Object.entries(HOLDS)) if (!(Hd.node in nameAt)) nameAt[Hd.node] = Hd.ref;
    // beside the taxiway, off the end of the bar (the left side, or the right where something is in the way), never on the paint
    for (const hb of holdBars()) { const R = hb.sign ? null : rwyById(hb.rid), t = hb.sign ? hb.sign : own ? `${RW_LO}-${RW_HI}` : `${R.lo}-${R.hi}`, nm = hb.k || hb.ids.map(i => nameAt[i]).find(Boolean) || '', wn = nm ? cx.measureText(nm).width + 8 : 0, wr = own || sc > 800 || !nm ? cx.measureText(t).width + 8 : 0, w = wn + wr, hh = fr*1.25; if (!w) continue;
      const { X, Y, u, v, h } = holdBarXY(hb), out = h + 7 + Math.abs(v[0])*w/2 + Math.abs(v[1])*hh/2, B = holdBarPx().back; let at = null;
      for (const g of [0, hh*1.5, -hh*1.5]) { for (const s of [-1, 1]) { const x = X + s*v[0]*(out + (hb.rgl ? 6 : 0)) - u[0]*(B + g) - w/2, y = Y + s*v[1]*(out + (hb.rgl ? 6 : 0)) - u[1]*(B + g) - hh/2; if (!onBar(x, y, w, hh) && free(x, y, w, hh)) { at = [x, y]; break; } } if (at) break; }
      if (!at) continue; const [x, y] = at;
      if (wn) { cx.fillStyle = '#14171a'; cx.fillRect(x, y, wn, hh); cx.strokeStyle = '#f5c518'; cx.lineWidth = 1; cx.strokeRect(x + 0.5, y + 0.5, wn - 1, hh - 1); cx.fillStyle = '#f5c518'; cx.fillText(nm, x + 4, y + fr*0.98); }
      if (wr) { cx.fillStyle = '#c8202a'; cx.fillRect(x + wn, y, wr, hh); cx.fillStyle = '#fff'; cx.fillText(t, x + wn + 4, y + fr*0.98); } } }
  // taxiway designators
  const fs = clamp(3.6*mpx, 10.5, 17); cx.font = `700 ${fs}px ${FONT_L}`;
  for (const a of twyAnchors()) {
    if (a.k && sc < 600) continue;   // zoomed out: one sign per stretch
    const [X, Y] = P2(a.p), w = cx.measureText(a.tw).width + 8, h = fs*1.25; let x = X - w/2, y = Y - h/2;
    { const q = onBar(x, y, w, h, BK); if (q) { const s = (X - q.X)*q.u[0] + (Y - q.Y)*q.u[1] < 0 ? -1 : 1, m = (Math.abs(q.u[0])*w + Math.abs(q.u[1])*h)/2 + BK + 6, t = (X - q.X)*q.v[0] + (Y - q.Y)*q.v[1]; x = q.X + q.u[0]*s*m + q.v[0]*t - w/2; y = q.Y + q.u[1]*s*m + q.v[1]*t - h/2; if (onBar(x, y, w, h)) continue; } }   // slid along the taxiway off a holding line
    if (!free(x, y, w, h)) continue;
    cx.fillStyle = '#14171a'; cx.fillRect(x, y, w, h); cx.strokeStyle = '#f5c518'; cx.lineWidth = 1; cx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    cx.fillStyle = '#f5c518'; cx.fillText(a.tw, x + 4, y + fs*0.98);
  }
}
// The big airports' airfield (pavement, paint, signs, stand markings: thousands of strokes) only changes when the view
// does, so it is drawn once into a layer of its own and that picture is reused every frame until the map is moved,
// zoomed, resized or re-themed. The context's settings are carried into and out of the layer, so everything drawn
// after it starts exactly as it would have.
const GLAYER = { cv: null, cx: null, key: '', out: null };
const CTX_KEYS = ['fillStyle', 'strokeStyle', 'lineWidth', 'lineCap', 'lineJoin', 'miterLimit', 'font', 'textAlign', 'textBaseline', 'globalAlpha', 'globalCompositeOperation', 'lineDashOffset'];
const ctxState = c => { const o = { m: c.getTransform(), dash: c.getLineDash() }; for (const k of CTX_KEYS) o[k] = c[k]; return o; };
const setCtxState = (c, o) => { c.setTransform(o.m); c.setLineDash(o.dash); for (const k of CTX_KEYS) c[k] = o[k]; };
if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { GLAYER.key = ''; });
function groundLayer(fn){
  if (cv.id !== 'scope' || V.scale <= 70) return fn();
  const key = [V.cx, V.cy, V.scale, cv.width, cv.height, DPR, C.name, mapImagery(), GE.length, STANDS.length, typeof surfaceKey === 'function' ? surfaceKey() : 0].join();
  if (!GLAYER.cv) { GLAYER.cv = document.createElement('canvas'); GLAYER.cx = GLAYER.cv.getContext('2d'); }
  const L = GLAYER.cv, lx = GLAYER.cx;
  if (key !== GLAYER.key) {
    if (L.width !== cv.width || L.height !== cv.height) { L.width = cv.width; L.height = cv.height; }
    else { lx.setTransform(1, 0, 0, 1, 0, 0); lx.clearRect(0, 0, L.width, L.height); }
    setCtxState(lx, ctxState(cx));
    const main = cx; cx = lx;
    try { fn(); } finally { cx = main; }
    GLAYER.key = key; GLAYER.out = ctxState(lx);
  }
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over';
  cx.drawImage(L, 0, 0);
  setCtxState(cx, GLAYER.out);
}
function drawAirport(){
  // several runways (New York) draw themselves: the airfield into its layer, then the lights and names on top
  if (APT.drawAirport) { groundLayer(APT.drawAirport); if (APT.drawAirportTop) APT.drawAirportTop(); return; }
  const sc = V.scale, mpx = sc/1852;
  const c = (m, off) => { const p = rm(m, off); return [sx(p[0]), sy(p[1])]; };
  const path = (pts, close=true) => { cx.beginPath(); pts.forEach(([m,o],i) => cx[i?'lineTo':'moveTo'](...c(m,o))); if (close) cx.closePath(); };
  const quad = (m1, o1, m2, o2) => path([[m1,o1],[m2,o1],[m2,o2],[m1,o2]]);
  const dot = (m, o, r, col) => { const [X,Y] = c(m,o); cx.fillStyle = col; cx.beginPath(); cx.arc(X, Y, r, 0, 7); cx.fill(); };
  if (sc <= 70) { // radar: runway outline only
    cx.fillStyle = rgba('rwyOut', .9); path(AD.rwyPoly); cx.fill();
    return;
  }
  const lw = m => Math.max(1, m*mpx);
  const IMG = mapImagery(), st = S.xing.st, REAL = typeof drawSurface === 'function' && drawSurface();   // the real ground from aerial photos (surface.js), where the airport has it and it has loaded
  // airfield ground (D1: non-load-bearing surfaces) and roads
  cx.lineJoin = 'round'; cx.lineCap = 'round';
  cx.strokeStyle = C.road; cx.lineWidth = lw(14);
  if (!IMG) for (const r of AD.roads || []) { path(r, false); cx.stroke(); }
  // frontier fence with hatching on the Spanish side
  if (!IMG && FRONTIER.length) { cx.strokeStyle = rgba('r164', .55); cx.lineWidth = 1.2; poly(FRONTIER, false); cx.stroke(); }
  if (sc > 160 && !IMG) { cx.strokeStyle = rgba('r164', .35); for (let i = 0; i < FRONTIER.length-1; i++) { const a = FRONTIER[i], b = FRONTIER[i+1], L = dist(...a, ...b)/M2NM, n = Math.floor(L/25); for (let k = 0; k < n; k++) { const f = k/n, x = a[0]+(b[0]-a[0])*f, y = a[1]+(b[1]-a[1])*f; const X = sx(x), Y = sy(y); cx.beginPath(); cx.moveTo(X, Y); cx.lineTo(X+5, Y-7); cx.stroke(); } } }
  // pavement: over the street map the mapped aprons and taxiways are already there, so only the drawn chart paves them
  if (!IMG) {
    cx.fillStyle = C.concrete; for (const a of AD.aprons) { path(a); cx.fill(); }
    drawApronSlabs(path);
  }
  if (!REAL) drawRunwayShoulders(path);
  if (REAL) {
    // nothing to pave
  } else if (IMG) {
    const lines = [];
    for (const k of LINE_KEYS) {
      const e = /^e\d+$/.test(k) && GE[+k.slice(1)];
      if (e && e.tw === 'APRON') continue;
      lines.push({ pts: AD.twys[k].map(([m, o]) => c(m, o)), w: paveWidth(e ? e.tw : k.replace(/[a-z]+$/, '')) });
    }
    drawPavement(lines, (AD.buildings || []).map(b => b.pts.map(([m, o]) => c(m, o))), mpx);
  } else {
    const twyTex = texPattern('twy', 40, RWY_ANGLE()) || C.asphalt;
    cx.strokeStyle = C.gShoulder; cx.lineWidth = lw(25);
    for (const k in AD.twys) { path(AD.twys[k], false); cx.stroke(); }
    cx.strokeStyle = twyTex; cx.lineWidth = lw(19);
    for (const k in AD.twys) { path(AD.twys[k], false); cx.stroke(); }
    if (AD.closedB && AD.closedB.length) { cx.strokeStyle = C.closed; path(AD.closedB, false); cx.stroke(); }
  }
  if (!REAL) {
    cx.fillStyle = texPattern('asphalt', 40, RWY_ANGLE()) || C.rwy;
    // turning pads at each end: the mapped loop paved 23 m wide plus the pad itself
    cx.strokeStyle = cx.fillStyle; cx.lineWidth = lw(23); path(TURN_E, false); cx.stroke(); path(TURN_W, false); cx.stroke();
    for (const k of ['E', 'W']) { if (!TURN_PAD[k]) continue; const { c: [cm, co], r } = TURN_PAD[k], [X, Y] = c(cm, co); cx.beginPath(); cx.arc(X, Y, (r + 8)*mpx, 0, 7); cx.fill(); }
    drawPavingDetail(c, path, mpx);
  }
  if (!IMG) drawBuildings(c, path, mpx);
  // Winston Churchill Avenue across the runway
  if (!IMG && APT.xing) { cx.save(); cx.globalAlpha = 0.55; cx.strokeStyle = C.road; cx.lineWidth = lw(14); cx.lineCap = 'butt'; path([[985,-22],[1000,22]], false); cx.stroke(); cx.restore(); }
  if (sc > 150) {
    // runway markings: AD 2.9 only says the TDZ marks are non-standard, so the set below follows the ICAO Annex 14 layout
    cx.fillStyle = C.paint; cx.strokeStyle = C.paint;
    cx.lineWidth = lw(0.9); path([[0,RSS],[RWY_M,RSS]], false); cx.stroke(); path([[0,-RSS],[RWY_M,-RSS]], false); cx.stroke();   // side stripes
    quad(0.5, -RSS, 1.4, RSS); cx.fill(); quad(RWY_M - 1.4, -RSS, RWY_M - 0.5, RSS); cx.fill();                                        // runway ends
    cx.lineWidth = lw(0.9); cx.setLineDash([30*mpx, 20*mpx]); path([[THR_LO_M+85,0],[THR_HI_M-85,0]], false); cx.stroke(); cx.setLineDash([]);
    for (const [m0, dir] of [[THR_LO_M, 1], [THR_HI_M, -1]]) {
      quad(m0, RSS, m0 + dir*1.8, -RSS); cx.fill();                                                                // threshold bar
      for (let i = 0; i < (RHW > 20 ? 6 : 4); i++) for (const k of [-1, 1]) { const o = k*(3 + i*3.4); quad(m0 + dir*6, o - 0.9*k, m0 + dir*36, o + 0.9*k); cx.fill(); }   // 12 threshold stripes
      for (const k of [-1, 1]) { quad(m0 + dir*300, k*9, m0 + dir*345, k*15); cx.fill(); }                             // aiming point
      for (const [d, n] of [[150, 3], [450, 2], [600, 1]]) for (const k of [-1, 1]) for (let j = 0; j < n; j++) {       // touchdown zone pairs
        const o = k*(9 + j*3.3); quad(m0 + dir*d, o, m0 + dir*(d + 22.5), o + k*1.8); cx.fill();
      }
      // displaced threshold: centreline arrows and arrowheads in the pre-threshold area
      const pre = dir > 0 ? THR_LO_M : RWY_M - THR_HI_M;
      cx.lineWidth = lw(0.9);
      for (let d = 20; d < pre - 12; d += 40) { const m = m0 - dir*d; path([[m - dir*12, 0], [m, 0]], false); cx.stroke(); path([[m - dir*6, -2.5],[m, 0],[m - dir*6, 2.5]], false); cx.stroke(); }
      for (const k of [-1, 1]) { const m = m0 - dir*6; path([[m - dir*8, k*9],[m, k*12],[m - dir*8, k*15]], false); cx.stroke(); }
    }
    for (const [m0, lab, h] of [[THR_LO_M+58,RW_LO,CRS_LO],[THR_HI_M-58,RW_HI,CRS_HI]]) drawRwyDesignator(...c(m0, 0), lab, h, Math.max(9, 14*mpx));
    // turn-pad guidance lines and edge markings
    cx.strokeStyle = C.yellow; cx.lineWidth = lw(0.35); path(TURN_E, false); cx.stroke(); path(TURN_W, false); cx.stroke();
    cx.strokeStyle = C.paint; cx.lineWidth = lw(0.6);
    for (const k of ['E', 'W']) { if (!TURN_PAD[k]) continue; const { c: [cm, co], r } = TURN_PAD[k], [X, Y] = c(cm, co); cx.beginPath(); cx.arc(X, Y, (r + 7.5)*mpx, 0, 7); cx.stroke(); }
    // PAAG positions (yellow circular markings across the runway)
    cx.strokeStyle = 'rgba(231,194,58,.8)'; cx.lineWidth = lw(0.6);
    for (const m of AD.paag || []) for (const o of [-14, 0, 14]) { const [X,Y] = c(m,o); cx.beginPath(); cx.arc(X, Y, Math.max(1.5, 3*mpx), 0, 7); cx.stroke(); }
    // taxiway centre and edge lines (solid yellow edges, AD 2.9)
    cx.save(); cx.beginPath(); cx.rect(0, 0, W, H); AD.rwyPoly.forEach(([m,o],k) => cx[k?'lineTo':'moveTo'](...c(m, o*1.02))); cx.closePath(); cx.clip('evenodd');   // taxi lines stop at the runway edge
    for (const col of [null, ...Object.values(LINE_COL)]) groundLines(lw(0.3), () => { for (const k of LINE_KEYS) if (lineCol(k) === col) { path(AD.twys[k], false); cx.stroke(); } }, col);
    cx.strokeStyle = C.yellow; cx.globalAlpha = 0.55; cx.lineWidth = lw(0.25);
    if (AD.edgeLines) for (const k of EDGE_KEYS) { const pts = AD.twys[k]; for (const s of [-9, 9]) { const off = pts.map(([m,o],i) => { const v = i ? [m - pts[i-1][0], o - pts[i-1][1]] : [pts[1][0]-m, pts[1][1]-o]; const L = Math.hypot(...v) || 1; return [m - v[1]/L*s, o + v[0]/L*s]; }); path(off, false); cx.stroke(); } }
    cx.globalAlpha = 1;
    cx.restore();
    // lead-on and lead-off lines over the runway, both ways from every entry
    { const seen = new Set(), leads = [];
      for (const f of Object.values(FIL)) for (const pts of [f.W, f.E]) { const key = JSON.stringify(pts); if (seen.has(key)) continue; seen.add(key); leads.push(leadLine(pts).map(([m, o]) => c(m, o))); }
      groundLines(lw(0.3), () => leads.forEach(strokeSmooth)); }
    // apron taxilanes and stand lead-ins (the stand box carries on the centreline and stop bar)
    groundLines(lw(0.3), () => { for (const s of STANDS) if (!s.noLead) { path([[mOf(s.lp), offOf(s.lp)], [s.m, s.off]], false); cx.stroke(); } });
    cx.save(); if (IMG) clipOut((AD.buildings || []).map(b => b.pts.map(([m, o]) => c(m, o)))); drawStandDetail(c, path, mpx); cx.restore();   // stand paint stops at the terminal walls
    // closed portion of B and B1: unserviceable crosses
    cx.strokeStyle = 'rgba(255,255,255,.75)'; cx.lineWidth = lw(0.8);
    // holding position markings (pattern A: solid lines on the taxiway side) and signs
    drawHoldBars();
    drawGroundSigns();
    // hot spots
    for (const [hn, hm, ho] of AD.hotspots || []) { const [X,Y] = c(hm, ho); cx.strokeStyle = rgba('hot', .85); cx.lineWidth = 1.2; cx.beginPath(); cx.arc(X, Y, 26*mpx+6, 0, 7); cx.stroke(); cx.fillStyle = rgba('hot', .95); cx.font = `600 11px ${FONT_L}`; cx.fillText(hn, X - 26*mpx - 30, Y + 4); }
  }
  // lighting (it is night at Gibraltar for the session)
  if (sc > 110) {
    cx.save(); cx.globalCompositeOperation = C.glow;
    const r = Math.max(1.1, 0.9*mpx), glow = (m, o, col, rr=r) => { const [X,Y] = c(m,o); cx.fillStyle = col; cx.beginPath(); cx.arc(X, Y, rr, 0, 7); cx.fill(); };
    for (let m = 0; m <= RWY_M; m += 60) { glow(m, RHW + 0.5, 'rgba(255,244,214,.75)'); glow(m, -RHW - 0.5, 'rgba(255,244,214,.75)'); }
    for (let o = -RHW + 0.5; o <= RHW - 0.5; o += 4) { glow(THR_LO_M, o, 'rgba(90,255,140,.9)'); glow(THR_HI_M, o, 'rgba(90,255,140,.9)'); glow(1, o, 'rgba(255,60,60,.85)'); glow(RWY_M-1, o, 'rgba(255,60,60,.85)'); }
    // SALS 300 m (09) and approach lights 27
    for (let d = 30; d <= 300; d += 30) glow(-d*0.15, 0, 'rgba(255,240,200,.0)');
    for (const k of EDGE_KEYS) { const pts = AD.twys[k]; for (let i = 0; i < pts.length-1; i++) { const [m1,o1] = pts[i], [m2,o2] = pts[i+1], L = Math.hypot(m2-m1, o2-o1), n = Math.floor(L/30); for (let j = 1; j < n; j++) { const f = j/n, m = m1+(m2-m1)*f, o = o1+(o2-o1)*f, vx = (m2-m1)/L, vy = (o2-o1)/L; glow(m - vy*10, o + vx*10, 'rgba(70,130,255,.85)'); glow(m + vy*10, o - vx*10, 'rgba(70,130,255,.85)'); } } }
    const on = Math.floor(S.t*1.4) % 2 === 0;
    for (const hb of holdBars()) if (hb.rgl) for (const sgn of [-1,1]) { const q = holdBarXY(hb), L = q.h + 2.5*mpx, col = (on === (sgn > 0)) ? 'rgba(255,190,40,.95)' : 'rgba(255,190,40,.18)'; cx.fillStyle = col; cx.beginPath(); cx.arc(q.X + q.v[0]*sgn*L, q.Y + q.v[1]*sgn*L, r*1.4, 0, 7); cx.fill(); }
    // apron floodlight pools
    for (const m of AD.floods || []) { const [X,Y] = c(m, 214), rr = 50*mpx; const g = cx.createRadialGradient(X, Y, 0, X, Y, rr); g.addColorStop(0, `rgba(255,220,160,${C.flood})`); g.addColorStop(1, 'rgba(255,220,160,0)'); cx.fillStyle = g; cx.beginPath(); cx.arc(X, Y, rr, 0, 7); cx.fill(); }
    cx.restore();
  }
  if (APT.xing) {
  // barriers, traffic and pedestrians at the crossing (laid along the OpenStreetMap crossing: footways, cycle lanes and service road)
  const col = st === 'CLOSED' ? C.xClosed : st === 'OPEN' ? C.xOpen : C.xMid;
  const down = st === 'CLOSED' || st === 'CLOSING';
  for (const off of [48, -48]) {
    const m0 = xingM(off), L = down ? XING_HW : XING_HW*0.35;            // a raised barrier shows as a short stub
    const a = c(m0 - XING_HW, off), b = c(m0 - XING_HW + 2*L, off), n = 6;
    cx.lineCap = 'butt'; cx.lineWidth = Math.max(2.5, 1.6*mpx);
    for (let k = 0; k < n; k++) { cx.strokeStyle = k % 2 ? (C.name === 'dark' ? '#e8edf2' : '#fff') : col; cx.beginPath(); cx.moveTo(a[0] + (b[0]-a[0])*k/n, a[1] + (b[1]-a[1])*k/n); cx.lineTo(a[0] + (b[0]-a[0])*(k+1)/n, a[1] + (b[1]-a[1])*(k+1)/n); cx.stroke(); }
    for (const e of [-1, 1]) { const q = c(m0 + e*XING_HW, off); cx.fillStyle = '#20262e'; cx.beginPath(); cx.arc(q[0], q[1], Math.max(1.8, 0.8*mpx), 0, 7); cx.fill(); }
  }
  if (sc > 160) {
    // people and bikes waiting beyond each barrier, and crossing when it is open
    const n = Math.min(60, Math.round(S.xing.queue/3)); cx.fillStyle = rgba('car', .85);
    for (let i = 0; i < n; i++) { const side = i % 2 ? 1 : -1, row = Math.floor(i/2), o = side*(56 + Math.floor(row/4)*4), w = ((row % 4) - 1.5)/1.5*XING_HW*0.75; const q = c(xingM(o) + w, o); cx.beginPath(); cx.arc(q[0], q[1], 1.6, 0, 7); cx.fill(); }
    if (st === 'OPEN' || st === 'OPENING') for (let i = 0; i < 10; i++) { const f = ((S.t*0.05 + i*0.1) % 1), o = (i % 2 ? 1 : -1)*(-60 + f*120), w = ((i*7) % 5 - 2)/2*XING_HW*0.7; const q = c(xingM(o) + w, o); cx.fillStyle = i % 3 ? rgba('car', .9) : rgba('apt', .9); cx.beginPath(); cx.arc(q[0], q[1], 1.5, 0, 7); cx.fill(); }
    if (sc > 650) {   // label in a small tag beside the southern barrier, clear of the runway
      const txt = `WINSTON CHURCHILL AVE · ${st}`, p = c(xingM(-66) - XING_HW - 6, -66); cx.font = `600 11px ${FONT_L}`;
      const w = cx.measureText(txt).width; cx.fillStyle = C.tagBg; cx.fillRect(p[0] - w - 10, p[1] - 9, w + 8, 16); cx.strokeStyle = col; cx.lineWidth = 1; cx.strokeRect(p[0] - w - 10.5, p[1] - 9.5, w + 9, 17);
      cx.fillStyle = col; cx.textAlign = 'right'; cx.fillText(txt, p[0] - 6, p[1] + 3); cx.textAlign = 'left';
    }
  }
  }
  if (sc > 180 && sc < 2400) {
    cx.fillStyle = rgba('lab', .72); cx.font = `600 12px ${FONT_L}`;
    if (IMG) { cx.fillStyle = C.name === 'dark' ? 'rgba(235,242,245,.92)' : '#fff'; cx.strokeStyle = 'rgba(0,0,0,.6)'; cx.lineWidth = 3; cx.lineJoin = 'round'; }
    const lab = (txt, m, off) => { const p = c(m, off); if (IMG) cx.strokeText(txt, p[0], p[1]); cx.fillText(txt, p[0], p[1]); };
    for (const [txt, m, off, when] of AD.labels || []) if (when === 'near' ? sc > 650 : !IMG) lab(txt, m, off);
  }
}

// ── aircraft ──────────────────────────────────────────────
// the aircraft's real outline (shapes.js) at its true wingspan and length; never smaller than AC_MIN_PX across, so a
// light aircraft stays visible when zoomed out
const AC_MIN_PX = 11;
// the heading it is drawn at: on the ground the nosewheel steers in 0.2 s steps and the heading follows the taxiway's polyline
// corner by corner, so the drawn heading eases towards the real one (about 0.3 s behind), which turns kinks into arcs
// The heading an aircraft is drawn along: on the move, the body heading from the sim's main gear (ac.bh: the nose wheel
// follows the line, the main wheels trail inside the turn), eased a little so it never steps.
function drawnHdg(ac){
  const h = bodyHdg(ac);
  if (!ac.ground || (ac.gs || 0) < 0.3) { ac.dh = h; return h; }
  const now = performance.now();
  if (ac.dh == null || Math.abs(angDiff(ac.dh, h)) > 50 || now - (ac.dhT || 0) > 400) { ac.dh = h; ac.dhT = now; return h; }
  if (now > ac.dhT) { const dt = Math.min(0.1, (now - ac.dhT)/1000)*Math.max(1, S.speed || 1); ac.dh = norm(ac.dh + angDiff(ac.dh, h)*(1 - Math.exp(-dt/0.2))); ac.dhT = now; }
  return ac.dh;
}
function silhouette(ac, X, Y, mpx, col, shadow){
  const P = ac.perf, sh = acShape(ac.t, P.span, P.len), m = Math.max(mpx, AC_MIN_PX/sh.size), H = drawnHdg(ac);
  drawShape(sh, X, Y, H, m, col, { line: shadow ? null : 'rgba(0,0,0,.55)', lw: 0.8, shadow, detail: m > 0.9, spin: P.shape === 'prop' && ac.state !== 'PARKED' && ac.state !== 'ONSTAND' });
  // nav lights + beacon
  if (mpx > 0.12 && !shadow) {
    cx.save(); cx.translate(X, Y); cx.rotate(H*D2R);
    const lr = Math.max(1.2, 0.8*mpx), [tx, ty] = sh.tip.map(v => v*m);
    cx.fillStyle = 'rgba(255,60,60,.95)'; cx.beginPath(); cx.arc(-tx, ty, lr, 0, 7); cx.fill();
    cx.fillStyle = 'rgba(60,255,120,.95)'; cx.beginPath(); cx.arc(tx, ty, lr, 0, 7); cx.fill();
    if (ac.state !== 'PARKED' && ac.state !== 'ONSTAND' && Math.floor(S.t*1.2 + hash(ac.cs)%7) % 2 === 0) { cx.fillStyle = 'rgba(255,40,40,.95)'; cx.beginPath(); cx.arc(0, 0, lr*1.6, 0, 7); cx.fill(); }
    if (ac.onRwy && Math.floor(S.t*2.2) % 3 === 0) { cx.fillStyle = 'rgba(255,255,255,.95)'; cx.beginPath(); cx.arc(-tx, ty, lr*1.7, 0, 7); cx.arc(tx, ty, lr*1.7, 0, 7); cx.fill(); }
    cx.restore();
  }
  return sh.size*m;
}
// a landing or take-off clearance that still stands: cleared to land until it is off the runway (or goes around),
// cleared for take-off until it is airborne
const clrOf = ac => outOfCtl(ac) || ac.state === 'PRE' ? null : ac.ctl && (!ac.ground || ac.onRwy) ? 'CTL' : ac.cto && ac.ground && ac.kind === 'DEP' ? 'CTO' : null;
// ground speed in whole knots; on a tag it reads 12KT on the ground, for anything off its stand (0KT: stopped), and tens of knots in the air
const gsKt = ac => Math.round(ac.gs || 0);
const gndGs = ac => ['PARKED', 'ONSTAND'].includes(ac.state) ? '' : ' ' + String(gsKt(ac)).padStart(2) + 'KT';
// ── data tags ──
// drawAc hands each tag to TAGS.jobs; tagsDraw() places and draws them all once every aircraft is on the map, so a tag
// keeps clear of the other tags, the aircraft, their trails and where they are heading (the track or taxi route). A tag
// stays where it was unless something comes in the way. It can be dragged anywhere (TAGS.pin, from its aircraft) and
// stays there, stepping aside only while an aircraft is under it; double-click puts it back.
const TAGS = { jobs: [], boxes: [], at: new Map(), pin: new Map(), drag: null };
const TAG_SLOTS = [[1, -1], [1, 1], [-1, -1], [-1, 1], [0, -1], [0, 1], [1, 0], [-1, 0]];
// On a phone the tags are small: the callsign (in the air, the level under it), full details only for the flight
// selected, one with an emergency or conflict, or one being dragged. Aircraft on stand with nothing to ask have none,
// and a routine tag with no clear place is left out until there is one.
const TAG_PHONE = matchMedia('(max-width: 900px)');
TAGS.out = new Set();
const TAG_LH = 11.5, tagFont = (w, px = 10) => `${w} ${px}px ${FONT_D}`;
function tagsReset(){ TAGS.jobs.length = 0; TAGS.boxes.length = 0; }
S.listeners.push(ev => { if (ev === 'start') { TAGS.pin.clear(); TAGS.at.clear(); TAGS.out.clear(); } });
const boxOver = (a, b) => Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]))*Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]));
// the card's size: the callsign line (with the clearance and the AI mark beside it) and up to two more
function tagSize(j){
  if (j.mini) {
    cx.font = tagFont(700, 9); j.w1 = cx.measureText(j.l1).width;
    let w = j.w1 + (j.ck ? 9 : 0);
    if (j.air) { cx.font = tagFont(500, 8.5); w = Math.max(w, cx.measureText(j.l2).width); }
    j.w = Math.ceil(w) + 6; j.h = j.air ? 21 : 12; return;
  }
  cx.font = tagFont(700, 10.5); j.w1 = cx.measureText(j.l1).width; j.ckW = 0; j.aiW = 0;
  if (j.ck) { cx.font = tagFont(700); j.ckW = cx.measureText(j.ck).width + 5; }
  if (j.ai) { cx.font = tagFont(700, 8); j.aiW = cx.measureText(j.ai).width + 5; }
  cx.font = tagFont(500);
  const w = Math.max(j.w1 + j.ckW + j.aiW, cx.measureText(j.l2).width, j.l3 ? cx.measureText(j.l3).width : 0);
  j.w = Math.ceil(w) + 12; j.h = (j.l3 ? 3 : 2)*TAG_LH + 5;
}
// the card at (x, y), top left
function tagCard(j, x, y){
  const dark = C.name === 'dark', ink = dark ? '#b4c8ce' : '#42526a';
  if (j.mini) {
    cx.beginPath(); if (cx.roundRect) cx.roundRect(x, y, j.w, j.h, 3); else cx.rect(x, y, j.w, j.h);
    cx.fillStyle = dark ? 'rgba(9,22,28,.7)' : 'rgba(255,255,255,.74)'; cx.fill();
    cx.fillStyle = dark ? j.col : j.own || j.col; cx.font = tagFont(700, 9); cx.fillText(j.l1, x + 3, y + 9);
    if (j.ck) { cx.fillStyle = C.clr; cx.fillText('✓', x + 3 + j.w1 + 2, y + 9); }
    if (j.air) { cx.fillStyle = ink; cx.font = tagFont(500, 8.5); cx.fillText(j.l2, x + 3, y + 18); }
    return;
  }
  cx.beginPath(); if (cx.roundRect) cx.roundRect(x, y, j.w, j.h, 4); else cx.rect(x, y, j.w, j.h);
  cx.fillStyle = dark ? 'rgba(9,22,28,.9)' : C.tagBg; cx.fill();
  cx.save(); cx.clip(); cx.fillStyle = j.col; cx.fillRect(x, y, 2.5, j.h); cx.restore();
  const edge = j.alert ? C.conf : j.sel ? C.sel : j.ck ? C.clr : null;
  cx.strokeStyle = edge || (dark ? 'rgba(160,200,205,.16)' : C.tagEdge); cx.lineWidth = edge ? 1.5 : 1; cx.stroke();
  const tx = x + 7, ty = y + 11;
  cx.fillStyle = dark ? j.col : j.own || j.col; cx.font = tagFont(700, 10.5); cx.fillText(j.l1, tx, ty);
  if (j.ck) { cx.fillStyle = C.clr; cx.font = tagFont(700); cx.fillText(j.ck, tx + j.w1 + 5, ty); }
  if (j.ai) { cx.fillStyle = C.ai; cx.font = tagFont(700, 8); cx.fillText(j.ai, tx + j.w1 + j.ckW + 5, ty); }
  cx.font = tagFont(500); cx.fillStyle = ink; cx.fillText(j.l2, tx, ty + TAG_LH);
  if (j.l3) { if (j.warn) cx.fillStyle = dark ? '#ffc164' : '#9a5b00'; cx.fillText(j.l3, tx, ty + 2*TAG_LH); }
}
// what a tag keeps off, as [x, y, w, h, weight, aircraft]: symbols, trails, and the track or route ahead
function tagObstacles(){
  const out = [], sc = V.scale, pad = (X, Y, r, k, ac) => { if (X > -60 && Y > -60 && X < W + 60 && Y < H + 60) out.push([X - r, Y - r, 2*r, 2*r, k, ac]); };
  // points along a line of screen positions, every 12 px, up to `max` px
  const along = (pts, max, k, ac) => { let left = max; for (let i = 1; i < pts.length && left > 0; i++) { const [ax, ay] = pts[i-1], [bx, by] = pts[i], L = Math.hypot(bx - ax, by - ay); if (!L) continue;
    for (let d = 12; d <= Math.min(L, left); d += 12) pad(ax + (bx - ax)*d/L, ay + (by - ay)*d/L, 3, k, ac); left -= L; } };
  for (const a of S.acs) {
    if (a.ground && inHangar(a) && !towPending(a)) continue;
    const M = acMid(a), X = sx(M[0]), Y = sy(M[1]); if (X < -150 || Y < -150 || X > W + 150 || Y > H + 150) continue;
    pad(X, Y, a.ground ? Math.max(5, Math.min((a.perf.span || 30)*sc/1852/2, 30)) : 9, a.ground && dormant(a) ? 0.15 : 1.5, a);
    if (!a.ground) {
      if (sc < 400) for (const [hx, hy] of a.hist) pad(sx(hx), sy(hy), 2, 0.6, a);
      const d = (a.gs || 0)/60, h = dirv(a.hdg); along([[X, Y], [sx(M[0] + h[0]*d), sy(M[1] + h[1]*d)]], 140, 0.8, a);   // the next minute
    } else if (a.path && a.path.pts && (a.gs > 0.5 || a === S.sel)) along([[X, Y], ...a.path.pts.slice(0, 12).map(p => [sx(p[0]), sy(p[1])])], 120, 0.5, a);
  }
  if (typeof FX !== 'undefined') for (const p of FX.placed) out.push([p[0], p[1], p[2], p[3], p[4] || 0.4, null]);   // stand and runway names
  return out;
}
function tagsDraw(){
  const jobs = TAGS.jobs; if (!jobs.length) return;
  const obs = tagObstacles(), placed = [], phone = TAG_PHONE.matches;
  for (const j of jobs) { j.mini = phone && !j.sel && !j.alert && TAGS.drag !== j.ac.cs; tagSize(j); j.pri = TAGS.drag === j.ac.cs ? 5 : j.sel ? 4 : j.alert ? 3 : TAGS.pin.has(j.ac.cs) ? 2 : j.need ? 1 : 0; }
  jobs.sort((a, b) => b.pri - a.pri);
  for (const j of jobs) {
    const { ac, X, Y, w, h } = j, pin = TAGS.pin.get(ac.cs), r = ac.ground ? Math.min(Math.max(10, (ac.perf.span || 30)*V.scale/1852)/2, 40)*0.75 + 5 : 11;
    if (j.mini && j.quiet && !pin) { j.box = null; continue; }
    let box = pin ? [X + pin[0], Y + pin[1], w, h] : null;
    // an aircraft under a dragged tag: it steps aside to the nearest clear place round where it was put
    const under = b => obs.some(q => q[5] && q[4] >= 1 && boxOver(b, q) > 0.4*q[2]*q[3]);
    if (box && TAGS.drag !== ac.cs && under(box)) { const at = box; box = null;
      for (let g = 14; g <= 70 && !box; g += 14) box = TAG_SLOTS.map(([dx, dy]) => [at[0] + dx*g, at[1] + dy*g, w, h]).find(b => !under(b) && !placed.some(p => boxOver(b, p))) || null;
      box ||= at; }
    if (!box) {
      const prev = TAGS.at.get(ac.cs); let best = null;
      for (let g = 0; g < 4; g++) TAG_SLOTS.forEach(([dx, dy], i) => {
        const R = r + g*24, key = g*8 + i, bx = dx > 0 ? X + R : dx < 0 ? X - R - w : X - w/2, by = dy > 0 ? Y + R : dy < 0 ? Y - R - h : Y - h/2, b = [bx, by, w, h];
        let cost = i*5 + g*90 + (key === prev ? -120 : 0);
        for (const p of placed) cost += boxOver(b, p)*2.5;
        for (const q of obs) cost += boxOver(b, q)*q[4];
        if (bx < 0 || by < 40 || bx + w > W || by + h > H - 30) cost += 4000;
        if (!best || cost < best.cost) best = { cost, key, b };
      });
      TAGS.at.set(ac.cs, best.key); box = best.b;
      // routine and nowhere clear: left out (it needs a fully clear place to come back, so it doesn't flicker)
      if (j.mini && !j.need) { const lap = placed.reduce((t, p) => t + boxOver(box, p), 0);
        if (lap > (TAGS.out.has(ac.cs) ? 0 : 0.2*w*h)) { TAGS.out.add(ac.cs); j.box = null; continue; }
        TAGS.out.delete(ac.cs); }
    }
    placed.push(box); j.box = box;
  }
  for (let i = jobs.length - 1; i >= 0; i--) {   // the most important last, on top
    const j = jobs[i]; if (!j.box) continue;
    const { X, Y } = j, [bx, by, w, h] = j.box;
    const up = typeof plTagUp === 'function' && plTagUp(X, Y);   // a heading-up map (pilot.js): the tag upright beside the turned aircraft
    const tx = clamp(X, bx, bx + w), ty = clamp(Y, by, by + h), d = Math.hypot(tx - X, ty - Y), r = j.ac.ground ? Math.min((j.ac.perf.span || 30)*V.scale/1852/2, 24) + 2 : 9;
    if (d > r + 2) { cx.strokeStyle = j.col; cx.fillStyle = j.col; cx.globalAlpha = 0.6; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(X + (tx - X)/d*r, Y + (ty - Y)/d*r); cx.lineTo(tx, ty); cx.stroke(); cx.beginPath(); cx.arc(tx, ty, 1.6, 0, 7); cx.fill(); cx.globalAlpha = 1; }
    tagCard(j, bx, by);
    const m = cx.getTransform(); TAGS.boxes.push({ ac: j.ac, x: bx + m.e/DPR, y: by + m.f/DPR, w, h, dx: bx - X, dy: by - Y });
    if (up) plTagDone();
  }
}
const tagAt = (px, py) => { const pad = TAG_PHONE.matches ? 5 : 0; for (let i = TAGS.boxes.length - 1; i >= 0; i--) { const b = TAGS.boxes[i]; if (px >= b.x - pad && px <= b.x + b.w + pad && py >= b.y - pad && py <= b.y + b.h + pad && S.acs.includes(b.ac)) return b; } return null; };
function drawAc(ac){
  const sc = V.scale, M = acMid(ac), X = sx(M[0]), Y = sy(M[1]);
  if (X < -200 || Y < -200 || X > W+200 || Y > H+200) return;
  const sel = S.sel === ac, conf = S.conflictSet.has(ac.cs);
  // on an AI controller's frequency, another player's or the next sector's: a lighter shade (never a conflict, an
  // emergency or the one selected)
  const theirs = !sel && !conf && !(ac.emerg && !ac.emerg.done) && ac.state !== 'PRE' && (outOfCtl(ac) || aiOwns(ac) || !!(ac.peer && window.MP && MP.role));
  const own = ac.state === 'PRE' ? (sel ? C.sel : C.pre) : outOfCtl(ac) ? (conf ? C.conf : C.off) : conf || (ac.emerg && !ac.emerg.done) ? C.conf : sel ? C.sel : ac.state === 'DIVERTING' ? C.div : ac.kind === 'ARR' ? C.arr : C.dep;   // an approved diversion stands out in magenta
  const col = theirs ? lighter(own, 0.35) : own;
  cx.fillStyle = col; cx.globalAlpha = 0.45;
  if (!ac.ground && sc < 400) for (const [hx,hy] of ac.hist) cx.fillRect(sx(hx)-1, sy(hy)-1, 2, 2);
  cx.globalAlpha = 1;
  const mpx = sc/1852;
  if ((ac.ground && sc > 150) || (sc > 400 && ac.alt < 2000)) {
    if (ac.ground && C.gShadow) { const d = Math.max(1.5, 2.5*mpx); silhouette(ac, X + d, Y + d*0.7, mpx, C.gShadow, true); }
    ac.faded = theirs; if (theirs && ac.ground) cx.globalAlpha = 0.65;
    const sz = silhouette(ac, X, Y, mpx, ac.ground ? ((typeof fxAcCol === 'function' && fxAcCol(ac)) || (ac.kind === 'ARR' ? C.acArr : C.acDep)) : col);
    cx.globalAlpha = 1;
    if (sel || ac.need) { cx.strokeStyle = sel ? C.sel : rgba('proc', .9); cx.lineWidth = 1.2; cx.setLineDash(sel ? [] : [3,3]); cx.beginPath(); cx.arc(X, Y, sz/2 + 5, 0, 7); cx.stroke(); cx.setLineDash([]); }
  } else {
    cx.strokeStyle = col; cx.lineWidth = sel ? 2 : 1.3;
    if (ac.ground) { cx.beginPath(); cx.arc(X, Y, 3, 0, 7); cx.stroke(); }
    else {
      planeIcon(X, Y, bodyHdg(ac), col, sel, ac.t);   // type-shaped icon pointing along the heading
    }
  }
  if (ac.ground && sc < 70) return;
  if (dormant(ac) && !sel) return;   // parked with nothing due: no data block
  const ai = aiOwns(ac);   // worked by an AI controller (ai.js): an AI mark, no ◆
  const l1 = ac.cs + (ac.emerg && !ac.emerg.done ? ' ' + ac.emerg.k : '') + (ac.need && !ai ? ' ◆' : '');
  let l2, l3 = '';
  if (ac.ground) { l2 = `${ac.t}/${ac.perf.wake} ${stateLabel(ac)}${gndGs(ac)}`; if (ac.held) l3 = 'HOLD POSN';
    else if (towOn(ac)) l3 = 'TOW › ' + (ac.path && ac.towTgt ? ac.towTgt + ' › ' : '') + ac.tow.to.id; else if (ac.waiting) l3 = `GIVING WAY ${ac.waiting}`; }
  else {
    const a = String(Math.max(0, Math.round(ac.alt/100))).padStart(3,'0'), tr = ac.vs > 300 ? '↑' : ac.vs < -300 ? '↓' : ' ';
    const cl = ac.mode === 'FINAL' ? (ac.appId ? finOf(ac).rnp ? 'RNP' : finOf(ac).short : APT.appShort) : ac.tgtAlt != null ? String(Math.round(ac.tgtAlt/100)).padStart(3,'0') : '';
    l2 = `${a}${tr}${cl} ${String(Math.round(ac.gs/10)).padStart(2,'0')}`;
    l3 = ac.state === 'PRE' ? `${ac.t} ${ac.o} PENDING` : `${ac.t} ${ac.kind === 'ARR' ? (ac.state === 'DIVERTING' ? 'DIV ' + ((divDest(ac) || {}).icao || ac.diverting || '') : ac.app ? 'R'+ac.app : ac.o) : ac.d}${outOfCtl(ac) ? ' XFR' : ac.freq === 'TWR' ? ' T' : ''}`;
  }
  const clr = clrOf(ac);
  TAGS.jobs.push({ ac, X, Y, col, own, sel, l1, l2, l3, ck: clr ? `✓ ${clr}` : '', ai: ai ? 'AI ' + seatOf(ac) : '', need: !!ac.need && !ai, air: !ac.ground, quiet: ac.ground && (ac.state === 'PARKED' || ac.state === 'ONSTAND') && !(ac.need && !ai), alert: conf || !!(ac.emerg && !ac.emerg.done), warn: !!(ac.held || ac.waiting) });
}

function stateLabel(ac){
  return ({ PARKED:(ac.stand && ac.stand.area === 'hangar' ? 'HANGAR ' : 'STAND ')+(ac.stand?ac.stand.id:''), PUSH:'PUSHBACK', PULL:'PULL FORWARD', READY:'STARTED', TAXI:ac.depVac ? 'VACATING' : ac.holdAt && !ac.path ? 'HOLDING '+ac.holdAt.replace(/~\d+$/, '') : 'TAXI '+(ac.hp||'').replace(/~\d+$/, ''), HOLDPT:'HOLDING '+(ac.hp||'').replace(/~\d+$/, ''), LINEUP:'LINING UP', LINEDUP:'LINED UP', TAKEOFF:'TAKE-OFF', AIRBORNE:'AIRBORNE', CLIMB:'CLIMBING', INBOUND:'INBOUND', VECTORS:'VECTORS', FINAL:(ac.appId ? finOf(ac).short : APT.appShort)+' '+(ac.app||''), HOLDING:'HOLDING', MISSED:'MISSED APP', DIVERTING:'DIVERTING', ROLLOUT:'LANDING ROLL', TOW:ac.towHold ? 'TOW HOLDING '+ac.towHold : 'UNDER TOW', PRE:'PENDING', ROLLED:'ON RUNWAY', VACATING:ac.taxiIn ? 'TAXI IN' : ac.holdAt ? 'HOLDING '+ac.holdAt.replace(/~\d+$/, '') : ac.vacated ? 'VACATED' : 'VACATING', ONSTAND:'ON STAND' })[ac.state] || ac.state;
}

// ═════════════════════════ console UI ═════════════════════════
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' })[c]);
function select(ac){ if (ac && outOfCtl(ac)) return; selStamp = performance.now(); S.trk = null; S.sel = ac; renderSel(); renderStrips(true); cmdPrefill(); }
// the selected flight's callsign waits in the command box, so you only type the instruction after it. Only text the
// box put there itself (or a bare callsign) is replaced; anything you have started typing is left alone. On a mouse,
// the box takes the focus unless you are typing in another field; on a touch screen it doesn't, so no keyboard pops up.
let cmdFill = '';
function cmdPrefill(){
  const b = $('cmd'); if (!b || b.classList.contains('listening')) return;
  const v = b.value.trim().toUpperCase();
  if (v && b.value !== cmdFill && !(S.acs.some(a => a.cs === v))) return;
  b.value = cmdFill = S.sel ? S.sel.cs + ' ' : '';
  const f = document.activeElement;
  if (S.sel && f !== b && !(f && /INPUT|TEXTAREA|SELECT/.test(f.tagName)) && matchMedia('(pointer: fine)').matches && document.body.dataset.route === 'sim') b.focus();
  if (document.activeElement === b) b.setSelectionRange(b.value.length, b.value.length);
}
// ── phone and tablet: one panel at a time under the scope, chosen from a tab bar ──
const phoneMQ = matchMedia('(max-width: 900px)');
function setMTab(t){
  const app = document.querySelector('.app'); if (!app) return;
  app.dataset.mtab = t;
  document.querySelectorAll('#mtabs [data-mtab]').forEach(b => b.classList.toggle('on', b.dataset.mtab === t));
  if (t === 'log') { const l = $('log'); l.scrollTop = l.scrollHeight; }
  requestAnimationFrame(() => { resize(); applySheet(); });
}
// a phone held upright: the map always fills the screen and the panel is a sheet over its lower part, so switching
// panels never resizes or moves the map. Drag the grip to make the sheet taller or shorter, down to put it away
// (or tap the open panel's tab again); its height is remembered. A phone on its side keeps the panel beside the map.
const sheetMQ = matchMedia('(max-width: 900px) and (min-height: 521px), (max-width: 900px) and (orientation: portrait)');
let sheetF = (() => { try { const v = +localStorage.getItem('cw.sheet'); return v >= 0.2 && v <= 0.9 ? v : 0.5; } catch (_) { return 0.5; } })();
const scopeH = () => { const w = document.querySelector('.scopewrap'); return w ? w.clientHeight : 0; };
const sheetOpen = () => sheetMQ.matches && document.querySelector('.app').dataset.mtab !== 'map';
const sheetPx = () => Math.round(scopeH()*sheetF);
function applySheet(){ const app = document.querySelector('.app'); if (app) app.style.setProperty('--sheet-h', sheetPx() + 'px'); }
// the part of the scope you can actually see: under the toolbar and above the sheet
function mapViewport(){
  const top = phoneMQ.matches ? 56 : 92, card = !phoneMQ.matches && S.sel && !$('sel').classList.contains('empty');
  return [top, sheetOpen() ? H - sheetPx() - 26 : H - 10, 12, card ? W - 420 : W - 60];
}
// pan (never zoom) so a flight sits in the visible part of the map; force: always bring it to the middle of it
function keepInView(ac, force){
  if (!ac || !S.acs.includes(ac)) return;
  const [x, y] = acMid(ac), X = sx(x), Y = sy(y), [t, b, l, r] = mapViewport();
  if (!force && X > l + 12 && X < r - 12 && Y > t + 16 && Y < b - 16) return;
  V.cx = x - ((l + r)/2 - W/2)/V.scale; V.cy = IMY(MY(y) + ((t + b)/2 - H/2)/V.scale);
}
// fromStrip: picked from the strips (not tapped on the map), so on a phone the map goes to it if it is out of sight
function tapSelect(ac, fromStrip){
  select(ac);
  if (phoneMQ.matches && document.querySelector('.app').dataset.mtab !== 'flight') setMTab('flight');
  requestAnimationFrame(() => { if (S.sel !== ac) return; if (fromStrip) focusOn(ac); else keepInView(ac); });
}
// a strip picked: the map goes to its flight, closing in on the airfield for one on the ground (from the radar picture)
// and out to the radar picture for one in the air (from the ground view); otherwise the zoom stays as you set it
function focusOn(ac){
  if (!ac || !S.acs.includes(ac)) return;
  const m = Math.min(W, H) || 600, g = APT.view.gnd, gs = Math.min(W/(g[2]*M2NM), H/(g[3]*M2NM));
  let k = null;
  if (ac.ground && V.scale < gs*0.6) { V.scale = gs; k = 'gnd'; }
  else if (!ac.ground && V.scale >= gs*0.6) { V.scale = m/APT.view.app[2]; k = 'app'; }
  if (k) { V.name = k; document.querySelectorAll('[data-view]').forEach(bt => bt.classList.toggle('on', bt.dataset.view === k)); }
  keepInView(ac, true);
}
// on a phone the flight card steps through the flights with ‹ ›, those waiting on you first (the order of the strips)
function cycleSel(dir){
  const mine = a => !!a.need && !aiOwns(a);
  const L = S.acs.filter(a => !dormant(a) && !outOfCtl(a)).sort((a,b) => (mine(b) - mine(a)) || (aiOwns(a) - aiOwns(b)) || (a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : 0));
  if (!L.length) return; const i = L.indexOf(S.sel), n = L[((i < 0 ? (dir > 0 ? -1 : 0) : i) + dir + L.length) % L.length];
  tapSelect(n, true);
}
document.querySelectorAll('#mtabs [data-mtab]').forEach(b => b.onclick = () => setMTab(sheetMQ.matches && b.dataset.mtab !== 'map' && document.querySelector('.app').dataset.mtab === b.dataset.mtab ? 'map' : b.dataset.mtab));
{ // the grip on top of the sheet: drag to resize, down to close; a tap toggles between half and nearly full height
  const sw = document.querySelector('.scopewrap'), g = document.createElement('div');
  g.className = 'sheet-grip'; g.setAttribute('role', 'separator'); g.setAttribute('aria-label', 'Drag to resize the panel'); g.innerHTML = '<i></i>';
  if (sw) sw.appendChild(g);
  let gd = null;
  const save = () => { try { localStorage.setItem('cw.sheet', String(sheetF)); } catch (_) {} };
  g.addEventListener('pointerdown', e => { e.preventDefault(); try { g.setPointerCapture(e.pointerId); } catch (_) {} gd = { y: e.clientY, f: sheetF, moved: false }; });
  g.addEventListener('pointermove', e => { if (!gd) return; const dy = e.clientY - gd.y; if (Math.abs(dy) > 4) gd.moved = true; if (!gd.moved) return;
    sheetF = clamp(gd.f - dy/Math.max(1, scopeH()), 0.08, 0.9); applySheet(); });
  const end = () => { if (!gd) return; const d = gd; gd = null;
    if (!d.moved) { sheetF = sheetF < 0.7 ? 0.85 : 0.5; applySheet(); save(); }
    else if (sheetF < 0.2) { sheetF = d.f >= 0.2 ? d.f : 0.5; setMTab('map'); }
    else save();
    if (S.sel) keepInView(S.sel); };
  g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
}
setMTab('strips');
phoneMQ.addEventListener && phoneMQ.addEventListener('change', () => requestAnimationFrame(resize));
sheetMQ.addEventListener && sheetMQ.addEventListener('change', () => requestAnimationFrame(() => { resize(); applySheet(); }));
window.addEventListener('resize', () => applySheet());
function renderAtis(){
  const w = S.wx, c = windComp(w, crsOf(S.rwy)), X = S.xing, tex = turbExcess(w), wl = windLimit({ perf: { wake: 'M' } }, S.rwy);
  const cloud = w.clouds.length ? w.clouds.join(' ') : (w.raw.includes('CAVOK') ? 'CAVOK' : 'NSC');
  const pct = X.st === 'CLOSING' ? clamp(1 - (X.t - S.t)/150, 0, 1) : X.st === 'CLOSED' ? 1 : X.st === 'OPENING' ? clamp((X.t - S.t)/15, 0, 1) : 0;
  $('atis').innerHTML = `
    <div class="ph"><span class="lbl">ATIS</span><button id="atisRead" class="atis-letter" title="Read the ATIS broadcast">${S.atis}</button>${APT.splitRwy ? '' : `<span class="lbl dimmer">${phonetic(S.atis)}</span>`}
      <span class="grow"></span>${S.atisAlert ? '<button id="atisWarn" class="atis-warn" title="The ATIS has changed: check the runway in use and your clearances, then click to acknowledge">ATIS</button>' : ''}<span class="lbl">${APT.rwyConfigs ? 'Flow' : APT.splitRwy ? 'Land' : 'Runway'}</span>
      ${APT.rwyPickers ? APT.rwyPickers.map(k => `<span class="seg sm" title="${k.label}: runway in use"><span class="dimmer" style="padding:0 6px;align-self:center">${k.label}</span>${k.opts.map(r => `<button data-pk="${k.key}" data-r="${r}" class="${k.get() === r ? 'on' : ''}">${r}</button>`).join('')}</span>`).join('')
        : APT.rwyConfigs ? `<span class="seg sm">${APT.rwyConfigs.map(c => `<button data-cfg="${c.land}" data-key="${c.key}" class="${!S.rops && APT.configOf(S.rwy) === c.key ? 'on' : ''}${c.ok === false ? ' dim' : ''}" title="${APT.setConfig ? `Preference ${c.key}: ` : ''}Land ${c.lands.join(' and ')}, depart ${c.deps.join(' and ')}${c.ok === false ? ' (not usable now)' : ''}">${c.name}</button>`).join('')}</span>`
        : RW_ENDS.length > 2 ? `<select id="rwSel" class="rwsel" aria-label="Landing runway">${RW_ENDS.map(r => `<option${r === S.rwy ? ' selected' : ''}>${r}</option>`).join('')}</select><span class="lbl">Dep</span><select id="drSel" class="rwsel" aria-label="Departure runway">${RW_ENDS.map(r => `<option${r === depRw() ? ' selected' : ''}>${r}</option>`).join('')}</select>`
        : `<span class="seg sm"><button id="rwHi" class="${S.rwy===RW_HI?'on':''}">${RW_HI}</button><button id="rwLo" class="${S.rwy===RW_LO?'on':''}">${RW_LO}</button></span>${APT.splitRwy ? `<span class="lbl">Dep</span><span class="seg sm"><button id="drHi" class="${depRw()===RW_HI?'on':''}">${RW_HI}</button><button id="drLo" class="${depRw()===RW_LO?'on':''}">${RW_LO}</button></span>` : ''}`}${ROPS_ON ? `<button id="ropsBtn" class="rops-btn${S.rops ? ' on' : ''}" title="Set each runway to arrivals, departures, mixed or closed">Runways${S.rops ? ' ·&nbsp;custom' : ''}</button>` : ''}</div>
    ${ROPS_ON && S.ropsOpen ? ropsPanel() : ''}
    <div class="metar"></div>
    <div class="tiles">
      <div class="tile"><div class="lbl">Wind</div><div class="v">${w.vrb?'VRB':hdg3(w.dir)}°/${w.spd}${w.gust?'<small>G'+w.gust+'</small>':''}</div></div>
      <div class="tile"><div class="lbl">Head / X ${S.rwy}</div><div class="v ${wl ? 'bad':''}" ${wl ? `title="${esc(wl)}"` : ''}>${Math.round(c.head)} / ${Math.round(c.cross)}</div></div>
      <div class="tile"><div class="lbl">Vis · Cloud</div><div class="v ${w.vis < 5000 ? 'bad' : ''}">${w.vis >= 9999 ? '10k+' : w.vis} <small>${esc(cloud.split(' ')[0] || '')}</small></div></div>
      <div class="tile"><div class="lbl">${APT.inHg ? 'Altimeter' : 'QNH'}</div><div class="v">${APT.inHg ? w.inhg.toFixed(2) : w.qnh}</div></div>
      ${APT.rnp ? (() => { const a = APT.minsOk(w, S.rwy), r = APT.rnpMinsOk(w, S.rwy); return `<div class="tile" title="Circling minima / RNP AR minima"><div class="lbl">${APT.appShort} · RNP</div><div class="v ${a ? 'ok' : r ? '' : 'bad'}">${a ? 'OK' : 'BELOW'} · ${r ? 'OK' : 'BELOW'}</div></div>`; })()
        : `<div class="tile"><div class="lbl">${APT.appShort} mins</div><div class="v ${APT.minsOk(w, S.rwy)?'ok':'bad'}">${APT.minsOk(w, S.rwy)?'OK':'BELOW'}</div></div>`}
      <div class="tile"><div class="lbl">Temp / Dew</div><div class="v">${w.temp}° / ${w.dew}°</div></div>
    </div>
    ${S.emg && S.emg.rwyBlock ? `<div class="warnline bad">Runway ${blockRw()} closed: ${esc(S.emg.rwyBlock.why)}. Reopens in about ${Math.max(1, Math.ceil((S.emg.rwyBlock.until - S.t)/60))} min.</div>` : ''}
    ${(() => { const b = wxBest(); return b ? `<div class="warnline bad">Tailwind on ${S.rwy}: wind favours ${b} <button id="wxChg" class="rops-btn">Change to ${b}</button></div>` : ''; })()}
    <div class="togap" id="toGap"></div>
    ${wxLines().map(l => `<div class="warnline">${esc(l)}</div>`).join('')}
    ${typeof lvpPanel === 'function' ? lvpPanel() : ''}
    ${typeof worksPanel === 'function' ? worksPanel() : ''}
    ${typeof eqPanel === 'function' ? eqPanel() : ''}
    ${typeof noisePanel === 'function' ? noisePanel() : ''}
    ${typeof mixPanel === 'function' ? mixPanel() : ''}
    ${typeof flowLine === 'function' ? flowLine() : ''}
    ${S.emg && S.emg.ws ? `<div class="warnline">Windshear reported on final ${S.emg.ws.rw} by ${esc(S.emg.ws.cs)}: ${esc(S.emg.ws.text)}. Pass it with <b>WS</b>.</div>` : ''}
    ${tex > 0 ? `<div class="warnline">Turbulence: ${Math.round(tex)} kt over the ${APT.turbName || 'Special Procedures'} limit. Expect windshear on final.</div>` : ''}
    ${APT.atisPanel ? APT.atisPanel(w) : ''}
    ${typeof rcPanel === 'function' ? rcPanel() : ''}
    ${!APT.xing ? '' : `<div class="xing st-${X.st}">
      <div class="xing-l"><div class="lbl">Winston Churchill Avenue</div>
        <div class="xing-st">${X.st}${X.st==='CLOSING'?' · <span id="xCount">'+Math.max(0,Math.ceil(X.t - S.t))+'</span> s':''}${X.st==='CLOSED'?' · '+Math.round(X.queue)+' waiting':''}</div>
        <div class="bar"><i style="width:${Math.round(pct*100)}%"></i></div></div>
      <button id="xBtn" class="${X.st==='OPEN'||X.st==='OPENING'?'danger':'go'}">${X.st==='OPEN'||X.st==='OPENING'?'Close road':'Open road'}</button></div>`}`;
  $('atis').querySelector('.metar').textContent = w.raw;
  $('atisRead').onclick = () => openAtis();
  if (APT.rwyPickers) $('atis').querySelectorAll('[data-pk]').forEach(bt => bt.onclick = () => APT.rwyPickers.find(k => k.key === bt.dataset.pk).set(bt.dataset.r));
  if (APT.rwyConfigs) $('atis').querySelectorAll('[data-cfg]').forEach(bt => bt.onclick = () => APT.setConfig ? APT.setConfig(bt.dataset.key) : setRwy(bt.dataset.cfg));   // Schiphol: a preference, several share a landing runway
  else if ($('rwSel')) { $('rwSel').onchange = e => setRwy(e.target.value); $('drSel').onchange = e => setDepRwy(e.target.value); }
  else { $('rwHi').onclick = () => setRwy(RW_HI); $('rwLo').onclick = () => setRwy(RW_LO); }
  if ($('drHi')) { $('drHi').onclick = () => setDepRwy(RW_HI); $('drLo').onclick = () => setDepRwy(RW_LO); }
  if ($('wxChg')) $('wxChg').onclick = () => setRwy(wxBest());
  if ($('ropsBtn')) $('ropsBtn').onclick = () => { S.ropsOpen = !S.ropsOpen; ropsMsg = null; renderAtis(); };
  $('atis').querySelectorAll('[data-rop]').forEach(bt => bt.onclick = () => setRops(bt.dataset.rop, bt.dataset.m));
  if ($('ropsReset')) $('ropsReset').onclick = ropsReset;
  if ($('atisWarn')) $('atisWarn').onclick = () => { S.atisAlert = false; sys(`ATIS information ${phonetic(S.atis)} acknowledged.`); renderAtis(); };
  if ($('xBtn')) $('xBtn').onclick = toggleXing;
}
// ── runway operations panel: each runway end is Arrivals / Departures / Mixed / Closed
const ROPS_NAME = { ARR: 'Arr', DEP: 'Dep', MIX: 'Mixed', OFF: 'Closed' };
function ropsPanel(){
  const M = ropsModes(), w = S.wx, calm = w.vrb || w.spd < 4;
  const rows = ropsEnds.map(e => {
    const c = windComp(w, crsOf(e)), tail = !calm && c.headG <= -5, live = M[e] !== 'OFF';
    const btn = m => ropsCan(e, m) ? `<button data-rop="${e}" data-m="${m}" class="${M[e] === m ? 'on' : ''}${m === 'OFF' ? ' off' : ''}">${ROPS_NAME[m]}</button>` : '';
    return `<div class="rops-row${live ? '' : ' closed'}"><b class="rops-end">${e}</b><span class="rops-wx${tail && live ? ' bad' : ''}" title="Headwind (gust) / crosswind on ${e}">${Math.round(c.headG)} / ${Math.round(c.crossG)}</span><span class="seg sm">${['ARR', 'DEP', 'MIX', 'OFF'].map(btn).join('')}</span></div>`;
  }).join('');
  const tails = ropsEnds.filter(e => M[e] !== 'OFF' && !calm && windComp(w, crsOf(e)).headG <= -5);
  return `<div class="rops"><div class="rops-head"><span class="lbl">Runway operations</span><span class="grow"></span><button id="ropsReset" class="rops-btn" title="Back to the airport's usual flow for the wind${APT.rwyConfigs ? ' (or the alternation programme)' : ''}">Reset to flow</button></div>
    <div class="rops-grid">${rows}</div>
    ${ropsMsg && performance.now() - ropsMsg.at < 20000 ? `<div class="rops-msg${ropsMsg.bad ? ' bad' : ''}" role="status">${esc(ropsMsg.t)}</div>` : ''}
    <div class="rops-note">Wind column: head / cross (kt). Opposite directions cannot both be live; choosing a runway closes the other way and carries its roles over.${tails.length ? `<span class="bad"> Tailwind of 5 kt or more on ${tails.join(', ')}.</span>` : ''}</div></div>`;
}
function setRops(e, mode){
  const cur = ropsModes(), was = { ...cur }; if (cur[e] === mode) return;
  const flipped = [];
  cur[e] = mode;
  if (mode !== 'OFF') for (const k of ropsEnds) {
    if (k === e || cur[k] === 'OFF' || ropsCompat(e, k)) continue;
    // an end of the other flow closes; its job passes to the other end of its pavement when that is free and is the right way round
    const role = cur[k]; cur[k] = 'OFF'; flipped.push(k);
    const o = ropsOther(k); if (o !== e && cur[o] === 'OFF' && ropsCompat(e, o) && o !== k) { const r = ropsCan(o, role) ? role : ropsCan(o, 'DEP') ? 'DEP' : 'OFF'; cur[o] = r; }
  }
  // every airfield keeps a runway for arrivals and one for departures: one left without either is given it here
  const moved = [];
  for (const g of new Set(ropsEnds.map(ropsGroup))) for (const [role, other, word] of [['ARR', 'DEP', 'arrivals'], ['DEP', 'ARR', 'departures']]) {
    const ends = ropsEnds.filter(k => ropsGroup(k) === g); if (ends.some(k => cur[k] === role || cur[k] === 'MIX')) continue;
    const k = ropsCover(cur, was, ends, role, other, e, mode);
    if (!k) { ropsSay(`${e} can’t be ${mode === 'OFF' ? 'closed' : `set to ${ROPS_NAME[mode]}`}: no other runway can take the ${word}.`, true); return; }
    moved.push(cur[k] === 'MIX' ? `${k} is mixed: it takes the ${word} too.` : `${k} takes the ${word}.`);
  }
  if (ropsEnds.every(k => cur[k] === was[k])) { ropsSay(`${e} stays ${ROPS_NAME[was[e]].toLowerCase()}: no other runway can take its ${mode === 'DEP' ? 'arrivals' : 'departures'}.`, true); return; }
  const shut = flipped.filter(k => cur[k] === 'OFF');
  applyRops(cur, [shut.length ? `The other direction (${shut.join(', ')}) closes.` : '', ...moved].filter(Boolean).join(' '));
}
// the runway to take over a role nobody has: the one that did the other job (they swap), then a closed one the same way
// round, best into wind, then a runway doing both. cur is updated; returns the runway, or null
function ropsCover(cur, was, ends, role, other, e, mode){
  const live = ropsEnds.filter(k => cur[k] !== 'OFF'), hw = k => windComp(S.wx, crsOf(k)).head, blk = S.emg && S.emg.rwyBlock ? blockRw() : null;
  const can = ends.filter(k => k !== e && ropsCan(k, role) && (!blk || rwyOf(k) !== rwyOf(blk)) && live.every(l => l === k || ropsCompat(k, l))).sort((a, b) => hw(b) - hw(a));
  const spare = k => ends.some(j => j !== k && (cur[j] === other || cur[j] === 'MIX'));   // the other job is still covered without it
  let k = can.find(k => cur[k] === other && was[k] === other && spare(k)); if (k) { cur[k] = role; return k; }
  k = mode !== 'OFF' && can.find(k => cur[k] === 'OFF'); if (k) { cur[k] = role; return k; }
  k = can.find(k => cur[k] === other && ropsCan(k, 'MIX')); if (k) { cur[k] = 'MIX'; return k; }
  k = can.find(k => cur[k] === 'OFF'); if (k) { cur[k] = role; return k; }
  if (mode !== 'OFF' && ends.includes(e) && ropsCan(e, role) && ropsCan(e, 'MIX')) { cur[e] = 'MIX'; return e; }
  return null;
}
// what a choice in the runway panel did, or why it could not be done: in the panel itself and in the log
let ropsMsg = null;
function ropsSay(t, bad){ ropsMsg = { t, bad, at: performance.now() }; sys(t, bad); renderAtis(); }
function applyRops(cur, extra){
  S.rops = cur; S.ropsV++;
  const L = ropsList('ARR'), D = ropsList('DEP');
  S.rwy = L.includes(S.rwy) ? S.rwy : L[0]; S.depRwy = D.includes(S.depRwy) ? S.depRwy : D[0];
  nextAtis(false); rerouteArrivals();
  const tx = ropsEnds.filter(e => cur[e] !== 'OFF').map(e => `${e} ${cur[e] === 'ARR' ? 'arrivals' : cur[e] === 'DEP' ? 'departures' : 'mixed mode'}`).join(', ');
  sys(`Runways: ${tx}. ${extra} Information ${phonetic(S.atis)} is current.`.replace(/\s+/g, ' '));
  const calm = S.wx.vrb || S.wx.spd < 4, tails = ropsEnds.filter(e => cur[e] !== 'OFF' && !calm && windComp(S.wx, crsOf(e)).headG <= -5);
  if (tails.length) sys(`Tailwind of 5 kt or more on ${tails.join(', ')}: crews may refuse.`, true);
  ropsMsg = extra ? { t: extra, at: performance.now() } : null;
  depsCaught(); renderAtis(); emit('rwy', S.rwy);
}
function ropsReset(){
  ropsMsg = null; if (!S.rops) { renderAtis(); return; } S.rops = null; S.ropsV++;
  const RF = APT.rwyFor && APT.rwyFor(S.wx); if (RF) { S.rwy = RF.land; S.depRwy = RF.dep; }
  nextAtis(false); rerouteArrivals(); sys(`Back to the usual runway flow: runway ${S.rwy}. Information ${phonetic(S.atis)} is current.`); renderAtis(); emit('rwy', S.rwy);
}
// arrivals still on their arrival route follow the runway now in use (their own airfield's)
function rerouteArrivals(){
  for (const ac of S.acs) if (ac.kind === 'ARR' && !ac.app && ac.mode === 'NAV' && ac.airborne) { const rt = ARR_ROUTE[ac.gate][arrKey(ac)]; const j = rt.findIndex(id => ac.route.includes(id)); ac.route = j >= 0 ? rt.slice(j) : rt.slice(-1); }
}
function setRwy(r){
  // New York: the landing runway brings its departure runway
  const wasCustom = !!S.rops; S.rops = null; S.ropsV++;
  if (S.rwy === r && !wasCustom) return; S.rwy = r; if (APT.depFor) S.depRwy = APT.depFor(r); nextAtis(false); sys(`Runway ${r} in use. Information ${phonetic(S.atis)} is current.`);
  rerouteArrivals();
  depsCaught();
  renderAtis(); emit('rwy', r);
}
// departures caught by the change: lined up on the old runway, or waiting at (or taxiing to) its holding points.
// The AI works them off (ai.js aiRwyChange); for yours, a reminder of what each needs
function depsCaught(){
  // a runway picked for one flight that is no longer in use for departures is forgotten (not once it is lined up)
  for (const a of S.acs) if (a.kind === 'DEP' && a.ground && a.depPick && !['LINEUP', 'LINEDUP', 'TAKEOFF'].includes(a.state) && !depRwys().includes(a.depPick)) a.depPick = null;
  const old = S.acs.filter(a => a.kind === 'DEP' && a.ground && !a.airborne && a.state !== 'TAKEOFF' && seatOf(a) && !aiOwns(a));
  const lined = old.filter(a => ['LINEUP', 'LINEDUP'].includes(a.state) && a.depRwyLock && a.depRwy && a.depRwy !== depRw(a));
  const far = old.filter(a => !lined.includes(a) && ['HOLDPT', 'TAXI'].includes(a.state) && a.hp && !a.depVac && !holdServes(a.hp, depRw(a)));
  if (lined.length) sys(`${lined.map(a => a.cs).join(', ')} ${lined.length > 1 ? 'are' : 'is'} lined up on runway ${lined[0].depRwy}, no longer in use: vacate (VAC), then taxi to runway ${depRw(lined[0])}.`, true);
  if (far.length) sys(`${far.map(a => `${a.cs} (at ${a.hp.replace(/~\d+$/, '')})`).join(', ')} ${far.length > 1 ? 'are' : 'is'} at the old end: taxi ${far.length > 1 ? 'them' : 'it'} to runway ${depRw(far[0])} (TAXI${far[0].cto || far[0].luq ? ', after CXL' : ''}).`, true);
}
// airports that land one way and depart the other (Innsbruck) choose the departure runway separately
// where flights are spread over several runways (Atlanta's flows, or runways set by hand), the choice goes through the
// runway operations: that runway takes all of its airfield's departures
function setDepRwy(r){
  if (ropsEnds.includes(r) && (S.rops || _rops0.depRwyOf)) {
    const M = ropsModes(), g = ropsGroup(r); if (M[r] === 'OFF' || M[r] === 'ARR') setRops(r, 'DEP');
    const N = ropsModes(); let ch = false;
    if (N[r] === 'DEP' || N[r] === 'MIX') { for (const k of ropsEnds) if (k !== r && ropsGroup(k) === g) { if (N[k] === 'DEP') { N[k] = 'OFF'; ch = true; } else if (N[k] === 'MIX') { N[k] = 'ARR'; ch = true; } } if (ch) applyRops(N, ''); }
    renderAtis(); return;
  }
  if (depRw() === r) return; S.depRwy = r; nextAtis(false); sys(`Departure runway ${r}. Information ${phonetic(S.atis)} is current.`); depsCaught(); renderAtis(); emit('rwy', r);
}
function toggleXing(){
  const X = S.xing;
  if (X.st === 'OPEN' || X.st === 'OPENING') { X.st = 'CLOSING'; X.t = S.t + 150; sys('Closing Winston Churchill Avenue: pedestrians and cyclists being cleared, barriers lowering, FOD check (about 2½ minutes).'); emit('xing', 'CLOSING'); }
  else { if (S.acs.some(a => a.onRwy)) { sys('The runway is occupied, the road must stay closed.', true); return; } X.st = 'OPENING'; X.t = S.t + 15; X.queue = 0; emit('xing', 'OPENING'); }
  renderAtis();
}
// strips show flight levels above this (the US transition altitude is 18,000 ft)
const FL_ABOVE = APT.inHg ? APT.ta : 6000;
const ICON = {
  up: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2l5 6H9v6H7V8H3z" fill="currentColor"/></svg>',
  dn: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 14l5-6H9V2H7v6H3z" fill="currentColor"/></svg>'
};
const relCls = ac => { const R = ac.rel; return !R ? 'none' : R.st === 'REQ' ? 'req' : R.st === 'EXP' || R.st === 'CXL' ? 'exp' : R.nb && S.t < R.nb ? 'req' : 'ok'; };
function relText(ac){
  const R = ac.rel, who = relUnit(ac), sid = ac.sid || sidName(ac.gate, depRw(ac), ac);
  const st = !needRel(ac) ? 'no release needed' : !R ? `no release from ${who} yet` : R.st === 'REQ' ? `release requested, ${who} will call back` : R.st === 'EXP' ? 'release expired: request a new one' : R.st === 'CXL' ? (typeof flowStop === 'function' && flowStop(ac) ? `release cancelled: ${who} has stopped departures until ${flowEnd(flowStop(ac))}Z` : 'release cancelled: request a new one') : R.nb && S.t < R.nb ? `released not before ${zt(R.nb).slice(0,5)}, until ${zt(R.until).slice(0,5)}` : `released until ${zt(R.until).slice(0,5)}`;
  return `<b>${esc(sid)}</b> · ${st}`;
}
function renderSel(){
  if (S.sel && outOfCtl(S.sel)) S.sel = null;   // transferred to the next unit: no longer yours to select
  const ac = S.sel, el = $('sel');
  el.classList.toggle('empty', !ac || !S.acs.includes(ac));
  if (!ac || !S.acs.includes(ac)) { el.innerHTML = `<div class="ph"><span class="lbl">Selected flight</span></div><p class="empty">Click a target on the scope or a strip below. Flights marked <b class="need-dot">◆</b> are waiting on you. <kbd>Tab</kbd> cycles flights.</p>`; return; }
  const air = ac.airborne, ap = APT.apOf ? APT.apOf(ac) : APT.icao, route = ac.kind === 'ARR' ? `${ac.o} → ${ap}` : `${ap} → ${ac.d}`;
  let html = `<div class="sel-head"><span class="cs ${ac.kind}">${ac.cs}</span><span class="chip ${ac.kind}">${ac.kind === 'ARR' ? 'Arrival' : 'Departure'}</span>${APT.apOf ? `<span class="chip">${ap}</span>` : ''}<span class="chip">${stateLabel(ac)}</span>${ac.kind === 'ARR' && ac.stand && ac.state !== 'ONSTAND' && !ac.handed ? `<span class="chip stand">Stand ${ac.stand.id}</span>` : ''}<span class="grow"></span><span class="selnav"><button data-nav="-1" aria-label="Previous flight">‹</button><button data-nav="1" aria-label="Next flight">›</button></span><button class="rm" data-rm title="Remove this flight from the session (if it gets stuck)" aria-label="Remove ${ac.cs}">Remove</button><span class="lbl">${ac.state === 'PRE' ? 'Not on frequency' : ac.freq === 'TWR' ? `${APT.tower[0].split(' ').pop()} ${APT.tower[1]}` : `${APT.radar[0].split(' ').pop()} ${APT.radar[1]}`}</span></div>
    <div class="meta">${ac.perf.name} · ${ac.t}/${ac.perf.wake} · ${route} · sqk ${ac.sqk}${ac.reg ? ' · '+ac.reg : ''}<br>“${spoken(ac.cs)}”</div>`;
  if (ac.emerg && !ac.emerg.done) html += `<div class="emgline"><b>${ac.emerg.k}</b> ${esc(ac.emerg.why)}${ac.emerg.ack ? '' : ` <button data-c="ROG" class="danger">Roger ${ac.emerg.k}</button>`}</div>`;
  if (ac.need && !(ac.emerg && /^(MAYDAY|PAN)/.test(ac.need))) html += `<div class="needline${aiOwns(ac) ? ' ai' : ''}">◆ ${esc(ac.need)}</div>`;
  // its place in the landing order (ai.js), from the moment it shows on the scope until it lands
  { const L = typeof landOrder === 'function' && landOrder(ac); if (L) html += `<div class="ordline"><b>${L.rw}</b>, number ${L.n}${L.after ? `, after ${L.after.cs}` : ' to land'}</div>`; }
  // AI controllers (ai.js): who is working it, and the switch to take it back or hand it over
  if (S.running && !EXERCISES[S.mode] && seatOf(ac)) { const k = seatOf(ac);
    html += aiOwns(ac) ? `<div class="ailine"><span><b>AI ${AI_NAME[k]}</b> is working this flight${ac.aiWhy ? `<i>${esc(ac.aiWhy[0].toUpperCase() + ac.aiWhy.slice(1))}</i>` : ''}</span><button data-ai="take" class="go">Take over</button></div>`
      : `<div class="ailine me"><span>You are working it as ${AI_NAME[k]}</span><button data-ai="give">Hand to AI</button></div>`; }
  if (ac.airborne) html += `<div class="restr"><b>Restrictions</b> ${restrLines(ac).map(esc).join(' · ')}</div>`;
  if (ac.kind === 'ARR' && !['PRE', 'ONSTAND', 'DIVERTING', 'TOW'].includes(ac.state)) html += standLine(ac);
  if (ac.kind === 'DEP' && ac.ground && ac.state !== 'PRE') html += `<div class="relline ${needRel(ac) ? relCls(ac) : 'ok'}">${relText(ac)}</div>`;
  if (typeof fxSelLine === 'function') html += fxSelLine(ac);   // take-off distance against the runway from its entry (fieldfx.js)
  // a parked departure that hasn't called yet: say when it will, so the greyed-out buttons make sense
  if (ac.kind === 'DEP' && !ac.airborne && SLOT[ac.cs] && SLOT[ac.cs].ctot != null) { const c = SLOT[ac.cs].ctot; html += `<div class="meta">Slot (CTOT) <b>${hhmm(c)}Z</b>: take-off between ${hhmm(c - 5)} and ${hhmm(c + 10)}Z.</div>`; }
  if (towOn(ac)) html += `<div class="meta">Under tow to ${towDest(ac.tow.to)}${ac.towHold ? `, the tug holding at ${ac.towHold}: send it on, or pick another route or holding point.` : ac.towTgt ? `, stopping at holding point ${ac.towTgt} to wait for you.` : '. Hold position stops it.'}</div>`;
  if (ac.ground && ac.ta && typeof taLine === 'function') html += taLine(ac);   // what is happening round it on stand (vehicles.js)
  if (inHangar(ac)) html += `<div class="meta">In ${ac.stand.name}${ac.kind === 'DEP' ? (ac.tow && !ac.tow.asked && ac.tow.at < Infinity ? `: the tug calls to tow it out to a stand at about ${zt(ac.tow.at).slice(0,5)}Z, an hour before off-blocks.` : '.') : ', stored for the day.'}</div>`;
  if (ac.kind === 'DEP' && ac.state === 'PARKED' && ac.slotHold) html += `<div class="meta">Held on stand from the Flights board: the crew won’t call for start-up until you release it there.</div>`;
  else if (ac.kind === 'DEP' && ac.state === 'PARKED' && !ac.need && ac.reqAt > S.t) html += `<div class="meta">Parked. The crew calls for start-up at about ${zt(ac.reqAt).slice(0,5)}Z (in ${Math.max(1, Math.round((ac.reqAt - S.t)/60))} min). Start, push and taxi open then; you can ask for the release now, but it is only valid for about ten minutes.</div>`;
  const b = (c, label, en=true, cls='') => `<button class="${cls}" data-c="${c}" ${en ? '' : 'disabled'}>${label}</button>`;
  const wireRm = () => { el.querySelectorAll('[data-ai]').forEach(b => b.onclick = () => { if (b.dataset.ai === 'take') takeOver(ac); else handToAi(ac); renderSel(); renderStrips(true); });
    el.querySelectorAll('[data-nav]').forEach(b => b.onclick = () => cycleSel(+b.dataset.nav));
    const r = el.querySelector('[data-rm]'); if (r) { r.classList.add('rm-end'); el.appendChild(r); }   // away from the flight buttons, the way back to the map and the strips
    if (r) r.onclick = () => { if (performance.now() - selStamp < 900) return; if (confirm(`Remove ${ac.cs} from the session? Use this if it is stuck: its stand and anything it was blocking are freed.`)) command(ac.cs + ' REMOVE'); }; };
  if (ac.state === 'PRE') { el.innerHTML = html + `<div class="readout"><span><b>${Math.round(ac.alt)}</b> ft</span><span>GS <b>${Math.round(ac.gs)}</b></span><span><b>${Math.round(Math.hypot(ac.x-RADAR_REF[0], ac.y-RADAR_REF[1]))}</b> NM</span></div>${ac.kind === 'ARR' ? `<div class="btns"><span class="lbl">Expect</span>${(APT.appRwys ? APT.appRwys() : [RW_HI, RW_LO]).map(r => b('EXP '+r, r, true, landRw(ac)===r?'on':'')).join('')}</div>` : ''}${ac.kind === 'ARR' && starChoices(ac).length ? `<div class="btns"><span class="lbl">Arrival: ${starName(ac.gate, arrKey(ac)) || '–'}. Re-clear via</span>${starChoices(ac).map(c => b('STAR '+starKey(c.name), c.name)).join('')}</div>` : ''}<p class="empty">Not on your frequency yet. It is still with the previous sector and ${ac.slotHold ? 'is holding outside your airspace until you release it on the Flights board' : `calls ${APT.radar[0]} at the boundary, about ${Math.max(1, Math.round((ac.preAt - S.t)/60))} min from now`}.</p>`; wireRm(); el.querySelectorAll('button[data-c]').forEach(bt => bt.onclick = () => command(ac.cs + ' ' + bt.dataset.c)); return; }
  if (air) {
    html += `<div class="readout"><span><b>${Math.round(ac.alt)}</b> ft ${ac.vs > 300 ? ICON.up : ac.vs < -300 ? ICON.dn : ''}→ ${ac.mode === 'FINAL' ? (ac.appId ? finOf(ac).short : APT.appShort) + ' profile' : (ac.tgtAlt ?? '–') + (ac.via && ac.app ? ' via procedure' : '')}</span><span>HDG <b>${hdg3(ac.hdg)}</b></span><span>IAS <b>${Math.round(ac.ias)}</b></span><span>GS <b>${Math.round(ac.gs)}</b></span></div>
    ${ac.route.length || ac.mode === 'HOLD' || ac.onSid ? `<div class="meta">${ac.onSid ? ac.sid + ' departure, initial turn, then ' + exitRouteOf(ac).join(' › ') : ac.route.length ? 'Route '+ac.route.filter(k => !WP[k].hide).join(' › ') : ''}${ac.mode === 'HOLD' ? 'Holding at '+ac.hold.name : ''}</div>` : ''}
    <div class="ctl"><label><span class="lbl">Heading</span><input id="iH" placeholder="270" inputmode="numeric"></label><label><span class="lbl">Altitude ×100</span><input id="iA" placeholder="40" inputmode="numeric"></label><label><span class="lbl">Speed</span><input id="iS" placeholder="180" inputmode="numeric"></label></div><div class="btns">`;
    if (ac.diverting && ac.state !== 'DIVERTING') html += b(`DCT ${ac.diverting} A${(APT.divertAlt || 8000)/100}`, 'Approve diversion', true, 'go');
    if (ac.need === 'Say again' && ac.lastCmd) html += b(ac.lastCmd, 'Say again: ' + esc(ac.lastCmd), true, 'go');
    if (ac.kind === 'ARR' && S.emg && S.emg.ws && !ac.wsTold) html += b('WS', 'Pass windshear', true, 'go');
    // the exit to vacate by after landing, once it is cleared for an approach: only those it can still make
    if (ac.kind === 'ARR' && ac.app && !['MISSED', 'DIVERTING'].includes(ac.state)) { const ch = vacChoices(ac); if (ac.reqExit && !ch.includes(ac.reqExit)) ch.unshift(ac.reqExit);
      html += ch.map(h => b('VAC '+h, vacLabel(ac, h), true, ac.reqExit === h ? 'on' : '')).join(''); }
    if (ac.kind === 'ARR' && !ac.app) html += starChoices(ac).map(c => b('STAR '+starKey(c.name), 'Via '+c.name)).join('');
    if (ac.kind === 'ARR' && !ac.app) html += (APT.appRwys ? APT.appRwys() : [RW_HI, RW_LO]).map(r => b('EXP '+r, 'Expect '+r, true, landRw(ac)===r?'on':'')).join('');
    if (ac.kind === 'ARR') html += (APT.appRwys ? APT.appRwys() : [RW_HI, RW_LO]).map(r => b('APP '+r, APT.appShort+' '+r, true, landRw(ac)===r?'on':'')).join('') + (APT.rnp ? APT.rnpButtons(S.rwy).map(([c, l]) => b(c, l, true, ac.need === 'Request RNP approach' ? 'go' : '')).join('') : '') + b('HO','To Tower', ac.freq !== 'TWR') + b('CTL','Cleared to land', true, 'go') + b('GA','Go around', true, 'danger') + b('HOLD','Hold');
    else html += b('HO', ac.freq === 'TWR' ? `To ${(APT.depRadar || APT.radar)[0].split(' ').pop()} ${(APT.depRadar || APT.radar)[1]}` : `To ${NEXT_UNIT[ac.gate][0].split(' ')[0]} ${NEXT_UNIT[ac.gate][1]}`, true, 'go') + b('DCT '+exitRouteOf(ac)[0], 'Direct '+exitRouteOf(ac)[0]) + b('A'+APT.climbFL, 'Climb FL'+APT.climbFL);
    html += `<select id="iD" aria-label="Direct to fix"><option value="">Direct to…</option>${Object.keys(WP).filter(k => !WP[k].hide).map(k => `<option>${k}</option>`).join('')}</select></div>`;
  } else {
    html += `<div class="readout"><span>GS <b>${gsKt(ac)}</b> kt</span></div><div class="btns">`;
    if (towAsk(ac)) html += b('TOW', `${ac.towHold ? 'Continue tow' : 'Approve tow'} to ${towDest(ac.tow.to)}`, true, 'go') + b('POP:tow', ac.towHold ? 'Tow route or hold…' : 'Tow by route or to hold…');
    if (ac.kind === 'ARR' && (ac.state === 'ONSTAND' || ac.state === 'TOW')) {}   // parked for the day: only a tug moves it
    else if (ac.kind === 'DEP') {
      const south = ac.stand && ac.stand.area === 'south', canTaxi = ac.state === 'READY' || (ac.state === 'PARKED' && !!ac.need && ac.need !== 'Request tow') || ac.state === 'TAXI' || ac.state === 'HOLDPT';
      const startReq = ac.state === 'PARKED' && !!ac.need && ac.need !== 'Request tow';
      const fwd = ac.state === 'PARKED' && !!driveOut(ac);   // a taxi-out stand: no push back, straight to the taxi
      if (!fwd) html += b('POP:push','Start &amp; push…', startReq, startReq ? 'go' : '');
      if (ac.state === 'PUSH' || ac.state === 'READY') html += b('PULL', `Pull back to ${APT.standWord || 'stand'} ${ac.stand ? ac.stand.id : ''}`, !ac.leftStand);
      html += b('POP:taxi', ac.state === 'TAXI' ? 'Re-route taxi…' : fwd ? 'Start &amp; taxi out…' : 'Taxi…', canTaxi && ac.state !== 'HOLDPT', (ac.state === 'READY' && ac.need) || (fwd && startReq) ? 'go' : '');
      const R = ac.rel, relOk = !needRel(ac) || (R && R.st === 'OK' && !(R.nb && S.t < R.nb)), canRel = ac.state !== 'TOW';
      if (needRel(ac)) html += b('REL', R && R.st === 'REQ' ? 'Release requested…' : relOk ? 'Released' : 'Request release', canRel && (!R || R.st === 'EXP'), ac.state === 'HOLDPT' && !R ? 'go' : '');
      // taxiing to the runway, it can be cleared on before it reaches the holding point, and won't stop there
      const onTaxi = luTaxi(ac), cleared = onTaxi && (ac.luq || ac.cto), fs = typeof flowStop === 'function' && flowStop(ac);
      html += (ac.luAfter ? b('LU', `Line up behind ${ac.luAfter.cs}`, false, 'on')   // a conditional line-up, waiting for the traffic
        : b('LU', ac.luq && onTaxi ? 'Lining up' : 'Line up', ac.state === 'HOLDPT' || (onTaxi && !cleared), ac.luq && onTaxi ? 'on' : ''))
        + b('CTO', 'Cleared take-off', (['HOLDPT','LINEUP','LINEDUP'].includes(ac.state) && !(ac.state === 'LINEUP' && ac.cto)) || (onTaxi && !ac.cto), ac.cto && (onTaxi || ac.state === 'LINEUP') ? 'on' : relOk && !fs ? 'go' : '');
      // a departure stop from the next unit: pass the delay, cancel a clearance it hasn't acted on, take it off the runway
      if (fs) html += b('DLY', `Stopped until ${flowEnd(fs)}Z: pass delay`, true, ac.need === 'Asking for the delay' ? 'go' : '');
      if ((ac.cto || ac.luq || ac.luAfter) && ac.state !== 'TAKEOFF') html += b('CXL', ac.cto ? 'Cancel take-off' : 'Cancel line-up', true, fs ? 'danger' : '');
      if (['LINEUP', 'LINEDUP'].includes(ac.state) || ac.depVac) html += b('VAC', ac.depVac || ac.vacq ? 'Vacating runway' : 'Vacate runway', !ac.depVac && !ac.vacq, ac.depVac || ac.vacq ? 'on' : fs ? 'go' : '');
    } else {
      // the runway exits offered come from the airport's profile
      // it vacates by itself; these override the exit until it is off the runway
      const canVac = ['ROLLED','ROLLOUT'].includes(ac.state) || (ac.state === 'VACATING' && ac.onRwy);
      const ch = canVac ? vacChoices(ac) : APT.vacExits ? APT.vacExits(ac) : Object.keys(HOLDS); if (canVac && ac.reqExit && !ch.includes(ac.reqExit)) ch.unshift(ac.reqExit);
      html += ch.map(h => b('VAC '+h, canVac && ac.state !== 'VACATING' ? vacLabel(ac, h) : 'Vacate '+h.replace(/~\d+$/, ''), canVac, (ac.state === 'VACATING' ? ac.exit : ac.reqExit) === h ? 'on' : '')).join('');
      html += b('VAC','Backtrack', ['ROLLED','ROLLOUT'].includes(ac.state), ac.state === 'ROLLED' ? 'go' : '');
      // clear of the runway it stops and waits for this
      const canIn = ac.state === 'VACATING' && !ac.onRwy;
      const sw = APT.standWord || 'stand', sid = ac.stand ? sw + ' ' + ac.stand.id : 'a ' + sw;
      // its stand still taken by the departure leaving it: hold it out of the way until it is free, or change the stand
      const held = standHeld(ac), waitOut = held && canIn && !ac.taxiIn && !ac.holdAt;
      if (held && !ac.taxiIn) html += b('TAXI', `${sw[0].toUpperCase() + sw.slice(1)} ${ac.stand.id} occupied`, false);
      else {
        if (ac.followV) html += b('FOLLOW', ac.following ? 'Following car to ' + sid : 'Follow car to ' + sid, canIn && !ac.taxiIn && !!ac.stand, ac.following ? 'on' : ac.vacated && ac.stand ? 'go' : '');
        html += b('TAXI', (ac.taxiIn && !ac.following ? 'Taxiing to ' : 'Taxi to ') + sid, canIn && !ac.taxiIn && !!ac.stand, ac.taxiIn && !ac.following ? 'on' : ac.vacated && ac.stand && !ac.followV ? 'go' : '');
      }
      html += b('POP:holdin', 'Taxi to holding point…', canIn, waitOut ? 'go' : '');
    }
    if (xingAhead(ac) >= 0) { const r = rwyName(ac.path.pts[xingAhead(ac)].hs); html += ac.xAfter ? b('CROSS ' + r, `Cross behind ${ac.xAfter.o.cs}`, false, 'on') : b('CROSS ' + r, 'Cross runway ' + r, true, ac.hsAt ? 'go' : ''); }
    html += b(ac.held ? 'RES' : 'HP', ac.held ? 'Continue taxi' : 'Hold position', !!ac.path && ac.state !== 'TAKEOFF');
    if (['TAXI', 'TOW', 'VACATING', 'HOLDPT'].includes(ac.state)) html += b('TOWBACK', 'Tow back', !ac.onRwy && !ac.xing && !ac.backing && (ac.trail || []).length > 2, ac.stillT > 30 ? 'go' : '');
    html += `</div>`;
  }
  el.innerHTML = html; wireRm();
  // pointing at an exit button shows that way off the runway on the map
  el.onmouseover = e => { const bt = e.target.closest && e.target.closest('button[data-c^="VAC "]'); vacHover = bt && !bt.disabled ? { ac: S.sel, ex: bt.dataset.c.slice(4) } : null; };
  el.onmouseleave = () => { vacHover = null; };
  { const sp = $('iStand'); if (sp) sp.onchange = () => sp.value && command(`${ac.cs} STAND ${sp.value}`); }
  { const sa = $('iStandAuto'); if (sa) sa.onclick = () => command(`${ac.cs} STAND AUTO`); }
  el.querySelectorAll('button[data-c]').forEach(bt => bt.onclick = () => { const c = bt.dataset.c; if (c === 'POP:push') openPushPop(ac, bt); else if (c === 'POP:taxi') openTaxiPop(ac, bt); else if (c === 'POP:holdin') openHoldInPop(ac, bt); else if (c === 'POP:tow') openTowPop(ac, bt); else command(ac.cs+' '+c); });
  const keyCmd = (id, pre) => { const i = $(id); if (i) i.onkeydown = e => { if (e.key === 'Enter' && i.value.trim()) command(`${ac.cs} ${pre}${i.value.trim()}`); }; };
  keyCmd('iH','H'); keyCmd('iA','A'); keyCmd('iS','S');
  const d = $('iD'); if (d) d.onchange = () => d.value && command(`${ac.cs} DCT ${d.value}`);
}
// an arrival's stand: the one assigned, the airline's usual area, and a picker of the free stands (that area first)
function standLine(ac){
  const sw = APT.standWord || 'stand', Sw = sw[0].toUpperCase() + sw.slice(1), pa = prefArea(ac), ch = standChoices(ac);
  const grp = s => s.term ? (APT.termName ? APT.termName(s.term) : 'Terminal ' + s.term) : (APT.areaNames || AREA_NAMES)[s.area] || s.area;
  const opt = s => `<option value="${s.id}"${ac.stand === s ? ' selected' : ''}>${s.id}${pa.has(s) ? '' : ' · ' + grp(s)}</option>`;
  const mine = ch.filter(s => pa.has(s)), rest = ch.filter(s => !pa.has(s)), locked = ac.taxiIn;
  // the airline's own stands that are taken, and when they should free up (a departure's push-back is its call time)
  const busyWhy = s => { const o = s.occ; if (!o || !o.cs) return 'blocked'; if (o.kind === 'DEP') { const w = o.state === 'PARKED' ? Math.max(0, Math.round(((o.reqAt || S.t) - S.t)/60)) : 0; return `${o.cs} ${o.state === 'PARKED' ? 'pushes in ~' + w + ' min' : 'pushing now'}`; } return `${o.cs} on stand`; };
  // (a stand whose departure is about to leave can be chosen: it waits for it)
  const busy = STANDS.filter(s => s.occ && s.occ !== ac && (pa.has(s) || s === ac.stand)).slice(0, 8), canWait = s => standLeaver(s.occ) && !(s.waitBy && s.waitBy !== ac);
  const held = standHeld(ac) ? `<span class="held">Still occupied: ${esc(busyWhy(ac.stand))}</span>` : '';
  return `<div class="standline${ac.stand ? '' : ' none'}"><span class="lbl">${Sw}</span><b>${ac.stand ? ac.stand.id : 'not assigned'}</b><span class="pref">prefers ${esc(pa.name)}</span>${held}
    <span class="pick"><select id="iStand" aria-label="Assign ${sw}"${locked ? ' disabled title="Taxiing in: re-route it with TAXI and a ' + sw + '"' : ''}><option value="">${ac.stand ? 'Change' : 'Assign'} ${sw}…</option>${mine.length ? `<optgroup label="${esc(pa.name)}">${mine.map(opt).join('')}</optgroup>` : ''}${rest.length ? `<optgroup label="Elsewhere">${rest.map(opt).join('')}</optgroup>` : ''}${busy.length ? `<optgroup label="Occupied: its airline's ${sw}s">${busy.map(s => `<option${canWait(s) ? ` value="${s.id}"` : ' disabled'}${ac.stand === s ? ' selected' : ''}>${s.id} · ${esc(busyWhy(s))}</option>`).join('')}</optgroup>` : ''}</select><button id="iStandAuto" class="auto" title="Let the sim pick a free ${sw} that fits, in its airline's usual area first"${locked ? ' disabled' : ''}>Auto</button></span></div>`;
}
// ── clearance pop-outs (push direction, taxi routing) ──
function drawPreview(pv){
  cx.save(); cx.lineJoin = cx.lineCap = 'round';
  const lw = pv.thin ? 2.2 : 3;   // thin: an airborne route on the radar picture, a fainter dashed line ahead of it
  if (!pv.thin) { cx.strokeStyle = 'rgba(0,0,0,.55)'; cx.lineWidth = lw + 4; poly(pv.pts, false); cx.stroke(); }
  cx.globalAlpha = pv.thin ? .55 : 1;
  cx.strokeStyle = C.pv; cx.lineWidth = lw; cx.setLineDash(pv.thin ? [8, 6] : [9, 6]); cx.lineDashOffset = -performance.now()/40; poly(pv.pts, false); cx.stroke(); cx.setLineDash([]);
  cx.globalAlpha = 1;
  const e = pv.pts[pv.pts.length-1]; cx.fillStyle = C.pv; cx.beginPath(); cx.arc(sx(e[0]), sy(e[1]), 5, 0, 7); cx.fill();
  if (pv.label) { cx.font = `600 12px ${FONT_L}`; const t = pv.label, w = cx.measureText(t).width + 12; cx.fillStyle = C.pvBg; cx.fillRect(sx(e[0]) + 9, sy(e[1]) - 22, w, 18); cx.fillStyle = C.pvTxt; cx.fillText(t, sx(e[0]) + 15, sy(e[1]) - 9); }
  cx.restore();
}
// a tug asking for a tow: the aircraft shows on the map (even inside its hangar) with the route it would be towed along,
// so you can see where it is and where it is going before you approve
const towPending = ac => ac.need === 'Request tow' && !!(ac.tow && ac.tow.to && ac.stand);
const towOn = ac => ac.state === 'TOW' && !!(ac.tow && ac.tow.to);   // under tow, or held by the tug at a holding point
const towAsk = ac => towPending(ac) || (towOn(ac) && !!ac.towHold);   // waiting for your word
// under tow, the route still to go and where it ends
function drawTowRoute(ac){
  const T = ac.tow; let pts;
  if (ac.state === 'TOW' && ac.path) pts = ac.towNext ? [...ac.path.pts, ...ac.towNext] : ac.path.pts;   // pushing back: and the tow after it
  else { const k = T.to.id + '|' + (ac.towNode || ac.stand.id); if (T.pvKey !== k) { T.pvKey = k; try { T.pv = towPath(ac, T.to); } catch(e) { T.pv = null; } } pts = T.pv; }
  if (!pts || !pts.length || V.scale < 100) return;
  cx.save(); cx.globalAlpha = S.sel === ac || ac.state === 'TOW' ? 1 : 0.7;
  drawPreview({ pts: [[ac.x, ac.y], ...pts], label: 'Tow ' + ac.cs + (ac.path && ac.towTgt ? ' to hold ' + ac.towTgt + ', then ' : ' to ') + towDest(T.to) }); cx.restore();
}
// the selected aircraft's taxi route still to go, and where it ends
function drawTaxiRoute(ac){
  if (V.scale < 100 || !ac.path.pts.length) return;
  const hp = (ac.holdAt || ac.hp || '').replace(/~\d+$/, '');
  const end = ac.state === 'PUSH' ? 'Push back' : ac.state === 'PULL' ? 'Pull forward to ' + (APT.standWord || 'stand') + ' ' + ac.stand.id
    : ac.kind === 'ARR' ? (ac.taxiIn && ac.stand ? 'Taxi to ' + (APT.standWord || 'stand') + ' ' + ac.stand.id : ac.holdAt ? 'Hold ' + hp : 'Vacate ' + (ac.exit || '').replace(/~\d+$/, ''))
    : hp ? 'Taxi to hold ' + hp : 'Taxi';
  drawPreview({ pts: [[ac.x, ac.y], ...ac.path.pts], label: ac.cs + ' · ' + end });
}
// an arrival on final or rolling out: the exit you gave it (or the one you are pointing at on its card), from touchdown
let vacHover = null;
// two exits by the same name (Gatwick's Golf 1s): each says how far down the runway it is
const vacLabel = (ac, h) => { const c = exitCheck(ac, h), n = h.replace(/~\d+$/, ''), twin = Object.keys(HOLDS).some(k => k !== h && k.replace(/~\d+$/, '') === n && (HOLDS[k].on || 0) === (HOLDS[h].on || 0));
  return (c && c.back ? 'Backtrack to ' : 'Vacate ') + n + (twin && c && !c.back ? ` · ${(Math.max(0, c.ahead)/1000).toFixed(1)} km` : ''); };
function drawVacRoute(ac){
  if (V.scale < 100 || ac.kind !== 'ARR' || ac.vacated || (ac.ground && ac.path)) return;
  const ex = (vacHover && vacHover.ac === ac && vacHover.ex) || ac.reqExit, pts = ex && vacPreview(ac, ex); if (!pts) return;
  drawPreview({ pts, label: ac.cs + ' · Vacate ' + ex.replace(/~\d+$/, '') + (exitCheck(ac, ex).back ? ' (backtrack)' : '') });
}
// an airborne flight you control: the way it is flying from here (heading, direct, STAR, hold) to the runway threshold,
// or for a departure to the fix where it leaves you
const finFrom = (F, p, keep) => { const q = onFinal({ x: p[0], y: p[1], finI: keep }, F); return q ? [pathAhead(F, q, 0), ...F.pts.slice(q.i + 1)] : F.pts; };
function hdgCut(ac, h, F){   // where a heading meets the final, and the final from there
  const a = [ac.x, ac.y], b = add(a, h, 40); let best = null;
  for (let i = 0; i < F.pts.length - 1; i++) {
    const c = F.pts[i], d = F.pts[i+1], r = [b[0]-a[0], b[1]-a[1]], e = [d[0]-c[0], d[1]-c[1]], den = r[0]*e[1] - r[1]*e[0]; if (Math.abs(den) < 1e-9) continue;
    const t = ((c[0]-a[0])*e[1] - (c[1]-a[1])*e[0])/den, u = ((c[0]-a[0])*r[1] - (c[1]-a[1])*r[0])/den;
    if (t > 0 && t <= 1 && u >= 0 && u <= 1 && (!best || t < best.t)) best = { t, i, p: [a[0] + r[0]*t, a[1] + r[1]*t] };
  }
  return best && [best.p, ...F.pts.slice(best.i + 1)];
}
function holdPts(ac, h){   // the racetrack: one-minute legs at its present speed, turns at 25° bank
  const s = h.left ? -1 : 1, tas = Math.max(ac.ias*(1 + ac.alt/1000*0.018), 120), r = tas*tas/(11.26*Math.tan(25*D2R))/6076, L = tas/60;
  const arc = (o, from) => Array.from({ length: 13 }, (_, k) => add(o, from + s*k*15, r));
  const o1 = add(h.c, h.inb + 90*s, r), e1 = add(o1, h.inb + 90*s, r), e2 = add(e1, h.inb + 180, L), o2 = add(e2, h.inb + 180 + 90*s, r);
  return [h.c, ...arc(o1, h.inb - 90*s), e2, ...arc(o2, h.inb + 90*s), h.c];
}
// the corners of a route drawn as they are flown: each is a fly-by arc (tangent length R x tan(half the turn), the radius
// from the speed at 25° of bank), not the sharp corner of a line between fixes; the same turn the aircraft is given in stepAir
function flyArcs(pts, R){
  if (pts.length < 3) return pts;
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i-1], b = pts[i], c = pts[i+1], l1 = dist(...a, ...b), l2 = dist(...b, ...c); if (l1 < 0.01 || l2 < 0.01) { out.push(b); continue; }
    const h1 = brg(...a, ...b), h2 = brg(...b, ...c), dc = angDiff(h1, h2), th = Math.abs(dc)*D2R;
    let t = Math.abs(dc) < 3 ? 0 : R*Math.tan(th/2); t = Math.min(t, l1*(i > 1 ? 0.5 : 0.92), l2*(i < pts.length - 2 ? 0.5 : 0.92), 6);
    if (t < 0.05) { out.push(b); continue; }
    const r = t/Math.tan(th/2), u1 = [(b[0]-a[0])/l1, (b[1]-a[1])/l1], u2 = [(c[0]-b[0])/l2, (c[1]-b[1])/l2];
    const p0 = [b[0] - u1[0]*t, b[1] - u1[1]*t], n = Math.max(3, Math.ceil(Math.abs(dc)/6)), da = dc/n; let q = p0, hh = h1 + da/2; out.push(p0);
    for (let k = 0; k < n; k++) { const ds = r*th/n; q = [q[0] + Math.sin(hh*D2R)*ds, q[1] + Math.cos(hh*D2R)*ds]; out.push(q); hh += da; }
  }
  out.push(pts[pts.length - 1]); return out;
}
function airRoute(ac){
  if (outOfCtl(ac) || ac.state === 'PRE' || (typeof outsideRadar === 'function' && outsideRadar(ac))) return null;
  const me = [ac.x, ac.y], rw = ac.kind === 'ARR' ? landRw(ac) : null, F = ac.kind === 'ARR' && !ac.diverting && ac.state !== 'DIVERTING' ? (ac.app ? finOf(ac) : FINAL[rw]) : null;
  const to = ac.kind !== 'ARR' ? null : ac.state === 'DIVERTING' ? 'diverting' : ac.app ? (F && F.rnp && F.short ? F.short + ' runway ' + ac.app : 'runway ' + ac.app) : 'expect runway ' + rw;
  const fixes = (ac.route || []).filter(id => WP[id]);
  let pts = null, what = null;
  if (ac.mode === 'FINAL' && F) pts = [me, ...finFrom(F, me, ac.finI)];
  else if (ac.mode === 'NAV' && fixes.length) {
    pts = [me, ...fixes.map(id => WP[id].p)];
    if (F && ac.kind === 'ARR') pts.push(...finFrom(F, pts[pts.length - 1]));
    else what = fixes[fixes.length - 1];
    pts = flyArcs(pts, Math.max(60, ac.ias*(1 + ac.alt/1000*0.018))**2/(11.26*Math.tan(25*D2R))/6076);
  }
  else if (ac.mode === 'HOLD' && ac.hold) {
    pts = [...(ac.hold.ph === 'in' ? [me] : []), ...holdPts(ac, ac.hold)];
    if (F && ac.app) pts.push(...finFrom(F, ac.hold.c));
    else what = 'hold ' + ac.hold.name;
  }
  else if (ac.mode === 'HDG') {
    const h = ac.tgtHdg ?? ac.hdg, cut = F && ac.app && !F.rnp && hdgCut(ac, h, F);
    if (cut) pts = [me, ...cut];
    else {
      pts = [me, add(me, h, 6)]; what = 'heading ' + hdg3(h);
      if (ac.kind === 'DEP' && ac.onSid) { const ex = (exitRouteOf(ac) || []).filter(id => WP[id]); if (ex.length) { pts.push(...ex.map(id => WP[id].p)); what = ex[ex.length - 1]; } }
    }
  }
  if (!pts || pts.length < 2) return null;
  const label = ac.cs + ' · ' + (ac.kind === 'ARR' && F && !what ? to : ac.kind === 'ARR' && what ? what + (to ? ', ' + to : '') : what || '');
  return { pts, label, thin: true };
}
// the track a selected flight has flown, a solid line shaded by altitude (and, dashed and fainter, the way still to go): violet on the ground, then amber low down through
// green to deep blue high up
function drawTrack(ac){
  if (typeof trkRoute !== 'function') { if (ac.track) drawTrackLine(ac.track, false); return; }
  const r = trkRoute(ac); drawTrackLine(r.rec, false); for (const l of r.ext) drawTrackLine(l, true);
}
function drawTrackLine(T, dashed){
  if (!T || T.length < 2) return;
  const NB = 14, band = p => p[3] ? 0 : 1 + Math.min(NB - 2, Math.floor(Math.sqrt(Math.max(0, p[2])/40000)*(NB - 1)));
  const col = b => b === 0 ? 'rgba(120,50,180,.95)' : `hsl(${Math.round(35 + (b - 1)/(NB - 2)*195)},${85 - (b - 1)*2}%,${58 - (b - 1)*2}%)`;
  cx.save(); cx.lineWidth = dashed ? 2 : 2.6; cx.lineJoin = cx.lineCap = 'round'; cx.globalAlpha = dashed ? .45 : .9; if (dashed) cx.setLineDash([8, 6]);
  for (let b = 0; b < NB; b++) {
    cx.beginPath(); let on = false;
    for (let i = 1; i < T.length; i++) { const p = T[i], q = T[i - 1];
      if (p[4]) { on = false; continue; }
      if (band(p) !== b) { on = false; continue; }
      if (!on) { cx.moveTo(sx(q[0]), sy(q[1])); on = true; }
      cx.lineTo(sx(p[0]), sy(p[1])); }
    cx.strokeStyle = col(b); cx.stroke();
  }
  cx.restore();
}
function drawAirRoute(ac){ const r = airRoute(ac); if (r) drawPreview(r); }
const pop = document.createElement('div'); pop.className = 'pop'; pop.hidden = true; pop.setAttribute('role', 'dialog'); document.body.appendChild(pop);
let popAc = null;
function closePop(){ pop.hidden = true; popAc = null; S.preview = null; }
function placePop(anchor){
  const r = anchor.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight, vw = innerWidth, vh = innerHeight;
  if (vw < 700) { pop.classList.add('sheet'); pop.style.left = pop.style.top = ''; return; }
  pop.classList.remove('sheet');
  let x = r.left - w - 12; if (x < 8) x = Math.min(vw - w - 8, r.left);
  pop.style.left = x + 'px'; pop.style.top = clamp(r.top - 40, 64, vh - h - 12) + 'px';
}
function showPop(ac, anchor, html, bind){
  popAc = ac; pop.innerHTML = html + `<button class="pop-x" aria-label="Close">×</button>`; pop.hidden = false;
  pop.querySelector('.pop-x').onclick = closePop;
  bind(); placePop(anchor);
  const first = pop.querySelector('.opt'); if (first) first.focus({ preventScroll: true });
}
const COMPASS = d => `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="none" stroke="currentColor" stroke-opacity=".3"/><path d="M20 4v4M20 32v4M4 20h4M32 20h4" stroke="currentColor" stroke-opacity=".4"/><g transform="rotate(${d} 20 20)"><path d="M20 9l6 14h-12z" fill="currentColor"/><rect x="18.5" y="22" width="3" height="9" rx="1" fill="currentColor" opacity=".5"/></g></svg>`;
function openPushPop(ac, anchor){
  const st = ac.stand, opts = pushOpts(ac).map((o, j) => ({ ...o, pts: [st.p, ...pushPath(ac, o.f)], hp: APT.faceHold(st, o.f), rec: !j })), rec = opts[0].f, one = opts.length === 1;
  const hold = PHON[depHold(ac)], twn = t => PHON[t] || t[0] + t.slice(1).toLowerCase();
  const note = o => !APT.faceHdg ? `towards ${PHON[o.hp]}` : [o.way && o.tw ? `${o.way > 0 ? 'with' : 'against'} the direction of ${twn(o.tw)}` : o.tw ? 'on ' + twn(o.tw) : '', o.len ? `${(Math.round(o.len/10)*10).toLocaleString('en-GB')} m to ${hold}` : ''].filter(Boolean).join(' · ');
  showPop(ac, anchor, `<div class="lbl">Start-up and push back</div><h4>${ac.cs} <span>stand ${st.id} · ${ac.t}</span></h4>
    <p class="hint">${one ? 'There is only one way to push from this stand.' : 'Choose which way the nose faces after the push. Face the way it will taxi:'} ${one ? 'Runway' : 'runway'} ${depRw(ac)} departures leave from ${hold}.</p>
    <div class="opts${one ? '' : ' two'}">${opts.map((o, j) => `<button class="opt${o.rec ? ' rec' : ''}" data-j="${j}">${COMPASS(APT.faceHdg ? o.h : o.f === 'east' ? CRS_LO : CRS_HI)}<b>Face ${faceSay(ac, o.f)}</b><span>Tail ${APT.faceHdg ? compassWord(o.h + 180) : APT.faceWord(o.f === 'east' ? 'west' : 'east')}${note(o) ? ' · ' + note(o) : ''}</span>${o.rec && !one ? '<i>Recommended</i>' : ''}</button>`).join('')}</div>
    <div class="phr">“${spoken(ac.cs)}, start-up and push back approved, facing <em>${faceSay(ac, rec)}</em>, ${PH.altim()}”</div>`, () => {
    pop.querySelectorAll('.opt').forEach(bt => {
      const o = opts[+bt.dataset.j];
      const pv = () => { S.preview = { pts: o.pts, label: 'Push · face ' + faceSay(ac, o.f) }; pop.querySelector('.phr em').textContent = faceSay(ac, o.f); };
      bt.onmouseenter = pv; bt.onfocus = pv;
      bt.onclick = () => { command(`${ac.cs} PUSH ${APT.faceHdg ? ({ north: 'N', 'north-east': 'NE', east: 'E', 'south-east': 'SE', south: 'S', 'south-west': 'SW', west: 'W', 'north-west': 'NW' })[faceSay(ac, o.f)] : o.f === 'east' ? 'E' : 'W'}`); closePop(); };
    });
    S.preview = { pts: opts.find(o => o.rec).pts, label: 'Push · face ' + faceSay(ac, rec) };
  });
}
// the runways a departure could be sent to from here: the ends facing the way the airport is working (within 30 degrees)
function depChoices(ac){
  if (!(RWYS.length > 1) || ac.kind !== 'DEP') return [];
  const base = S.depRwy || S.rwy, h = e => (parseInt(e, 10) || 0) * 10;
  const L = RW_ENDS.filter(e => Math.abs(angDiff(h(e), h(base))) <= 30);
  return L.length > 1 ? L : [];
}
function openTaxiPop(ac, anchor){
  const south = ac.stand && ac.stand.area === 'south' && !ac.leftStand || (ac.leftStand && offOf([ac.x, ac.y]) < 0);
  const hps = APT.taxiHolds(south, ac), rec = depHold(ac);
  hps.sort((a, b) => (b === rec) - (a === rec));
  const groups = hps.map(hp => ({ hp, opts: taxiOptions(ac, hp) })).filter(g => g.opts.length);
  const pre = ac.state === 'PARKED' ? [ac.stand.lp] : [[ac.x, ac.y]];
  const all = []; groups.forEach(g => g.opts.forEach((o, k) => all.push({ hp: g.hp, o, rec: g.hp === rec && k === 0 })));
  // intermediate holding points along the taxiways (London City T1-T9, Innsbruck L1/B1): taxi there and wait
  // (only those it can carry on from towards its runway: not one it would reach facing into a dead end)
  const ihp = ihpOptions(...taxiStart(ac)).filter(a => goesOn(a.o.nodes, HOLDS[rec].node)); ihp.forEach(a => all.push(a));
  const H = (hp, o) => { const pts = [...pre, ...o.nodes.map(id => GN[id].p)]; if (ac.pushed && !ac.leftStand && pts.length > 2 && Math.abs(angDiff(ac.hdg, brg(ac.x, ac.y, ...pts[2]))) < 90) pts.splice(1, 1); return straightCross(pts); };
  const len = o => Math.round(o.len / M2NM / 10) * 10;
  const rwc = ac.state === 'PARKED' || ac.state === 'READY' ? depChoices(ac) : [];
  showPop(ac, anchor, `<div class="lbl">Taxi clearance · runway ${depRw(ac)}</div>${rwc.length ? `<div class="rwsel"><span>Departure runway</span>${rwc.map(e => `<button type="button" data-rw="${e}" class="${e === depRw(ac) ? 'on' : ''}">${e}</button>`).join('')}</div>` : ''}<h4>${ac.cs} <span>${ac.stand && !ac.leftStand ? 'stand ' + ac.stand.id : 'on the move'} · ${ac.t}</span></h4>
    <p class="hint">Pick a holding point and the routing. Hover to preview it on the scope. ${APT.taxiHint(depRw(ac))}</p>
    ${groups.map(g => `<div class="grp"><div class="gh"><b>Holding point ${PHON[g.hp]}</b><span>${HOLDS[g.hp].rgl ? 'Guard lights' : ''}${g.hp === rec ? ' · runway ' + depRw(ac) + ' departure point' : HOLDS[g.hp].end && HOLDS[g.hp].end !== depRw(ac) ? ' · runway ' + HOLDS[g.hp].end : ''}${APT.holdNote ? APT.holdNote(g.hp, depRw(ac)) : ''}</span></div>
      ${g.opts.map(o => { const j = all.findIndex(a => a.o === o); const a = all[j]; return `<button class="opt row${a.rec ? ' rec' : ''}" data-j="${j}"><span class="hp">${g.hp.replace(/~\d+$/, '')}</span><b>via ${(o.via.length ? o.via : [g.hp]).map(t => PHON[t]).join(', ')}</b><span class="ln">${len(o)} m</span>${a.rec ? '<i>Recommended</i>' : ''}</button>`; }).join('')}</div>`).join('')}
    ${ihpGroup(all, ihp)}
    <div class="phr">“${spoken(ac.cs)}, ${APT.phr && APT.phr.taxiPop ? APT.phr.taxiPop() : `taxi to holding point <em></em>, runway ${depRw(ac)}, ${PH.altim()}`}”</div>`, () => {
    const say = a => pop.querySelector('.phr em').textContent = a.ihp ? hpWords(a.hp) + (a.o.via.length ? ' via ' + a.o.via.map(t => PHON[t] || t).join(', ') : '') : APT.phr && APT.phr.taxiPop ? [...a.o.via, HOLDS[a.hp].ref].map(t => PHON[t] || t).join(', ')
      : PHON[a.hp] + (a.o.via.length ? ' via ' + a.o.via.map(t => PHON[t]).join(', ') : '');
    pop.querySelectorAll('[data-rw]').forEach(bt => bt.onclick = () => { ac.depPick = bt.dataset.rw === (S.depRwy || S.rwy) ? null : bt.dataset.rw; closePop(); openTaxiPop(ac, anchor); });
    pop.querySelectorAll('.opt').forEach(bt => {
      const a = all[+bt.dataset.j];
      const pv = () => { S.preview = { pts: H(a.hp, a.o), label: 'Hold ' + a.hp + (a.o.via.length ? ' via ' + a.o.via.join(' ') : '') }; say(a); };
      bt.onmouseenter = pv; bt.onfocus = pv;
      bt.onclick = () => { command(`${ac.cs} TAXI ${a.hp}${!a.ihp && a.o.via.length ? ' VIA ' + a.o.via.join(' ') : ''}`); closePop(); };
    });
    const r0 = all.find(a => a.rec) || all[0]; if (r0) { S.preview = { pts: H(r0.hp, r0.o), label: 'Hold ' + r0.hp }; say(r0); }
  });
  if (V.name !== 'gnd' && V.scale < 70) setView('gnd');
}
// shortest route from a node to each intermediate holding point (and, for arrivals, the runway holding points too)
function ihpOptions(from, face, rwyHolds){
  const ids = [...Object.keys(IHPS), ...(rwyHolds ? Object.keys(HOLDS).filter(id => !/~\d+$/.test(id) || !HOLDS[id.replace(/~\d+$/, '')]) : [])];
  const hs = ids.map(id => [id, holdPt(id)]), R = routesFrom(from, hs.filter(([, h]) => h).map(([, h]) => h.node), face);
  const all = hs.map(([id, h]) => { const r = h && h.node !== from && R.get(h.node); return r && { hp: id, ihp: true, rwy: h.rwy, o: { nodes: r.nodes, via: viaOf(r.tws, id).filter(t => t !== 'APRON'), len: pathLen(r.nodes) } }; })
    .filter(Boolean).sort((a, b) => a.o.len - b.o.len);
  return [...all.filter(a => !a.rwy), ...all.filter(a => a.rwy).slice(0, 8)];
}
// a route that ends where the aircraft can still taxi on to `goal` the way it arrives (not facing into a dead end)
const goesOn = (nodes, goal) => { const n = nodes.length; if (n < 2 || nodes[n-1] === goal) return true;
  const b = brg(...GN[nodes[n-2]].p, ...GN[nodes[n-1]].p); return headsOut(nodes[n-1], b) || !!route(nodes[n-1], goal, undefined, b); };
function ihpGroup(all, opts){
  const row = a => `<button class="opt row" data-j="${all.indexOf(a)}"><span class="hp">${a.hp.replace(/~\d+$/, '')}</span><b>${hpWords(a.hp)}</b><span class="ln">${a.o.via.length ? 'via ' + a.o.via.join(' ') + ' · ' : ''}${Math.round(a.o.len / M2NM / 10) * 10} m</span></button>`;
  const grp = (list, h, sub) => list.length ? `<div class="grp"><div class="gh"><b>${h}</b><span>${sub}</span></div>${list.map(row).join('')}</div>` : '';
  return grp(opts.filter(a => !a.rwy), 'Intermediate holding points', 'stop there and wait for the next instruction') + grp(opts.filter(a => a.rwy), 'Runway holding points', 'hold short of the runway');
}
// an arrival clear of the runway: taxi to a holding point instead of straight to the stand
function openHoldInPop(ac, anchor){
  const [from, face] = ac.path ? [ac.vacNode || taxiFrom(ac), null] : taxiStart(ac), all = ihpOptions(from, face, true);
  if (!all.length) { sys(`There are no holding points to taxi ${ac.cs} to.`); return; }
  const H = o => straightCross([[ac.x, ac.y], ...o.nodes.map(id => GN[id].p)]);
  showPop(ac, anchor, `<div class="lbl">Taxi to a holding point</div><h4>${ac.cs} <span>${ac.taxiIn ? 'taxiing in' : 'clear of the runway'} · ${ac.t}</span></h4>
    <p class="hint">It taxis to the holding point by the shortest route and waits there. Give it its stand afterwards. Hover to preview the route.</p>
    ${ihpGroup(all, all)}
    <div class="phr">“${spoken(ac.cs)}, taxi to holding point <em></em>”</div>`, () => {
    const say = a => pop.querySelector('.phr em').textContent = hpWords(a.hp) + (a.o.via.length ? ' via ' + a.o.via.map(t => PHON[t] || t).join(', ') : '');
    pop.querySelectorAll('.opt').forEach(bt => {
      const a = all[+bt.dataset.j];
      const pv = () => { S.preview = { pts: H(a.o), label: 'Hold ' + a.hp.replace(/~\d+$/, '') }; say(a); };
      bt.onmouseenter = pv; bt.onfocus = pv;
      bt.onclick = () => { command(`${ac.cs} TAXI ${a.hp}`); closePop(); };
    });
    S.preview = { pts: H(all[0].o), label: 'Hold ' + all[0].hp.replace(/~\d+$/, '') }; say(all[0]);
  });
  if (V.name !== 'gnd' && V.scale < 70) setView('gnd');
}
// a tug's tow: the routings to its destination, or a holding point to stop at and wait (TOW [hp] [VIA ..])
function openTowPop(ac, anchor){
  const to = ac.tow.to, routes = towOptions(ac).map((o, k) => ({ o, k, rec: !k })), hps = ihpOptions(ac.towNode || ac.stand.node, null, true);
  const all = [...routes, ...hps], len = o => Math.round(o.len / M2NM / 10) * 10;
  const P = a => a.ihp ? towPath(ac, to, { hold: holdPt(a.hp) }) : towPath(ac, to, a.k ? { via: a.o.via } : {});
  const lab = a => a.ihp ? 'Tow to hold ' + a.hp.replace(/~\d+$/, '') : 'Tow to ' + towDest(to) + (a.o.via.length ? ' via ' + a.o.via.join(' ') : '');
  const row = (a, j) => `<button class="opt row${a.rec ? ' rec' : ''}" data-j="${j}"><span class="hp">${to.id}</span><b>${a.o.via.length ? 'via ' + a.o.via.map(t => PHON[t] || t).join(', ') : 'direct across the apron'}</b><span class="ln">${len(a.o)} m</span>${a.rec ? '<i>Shortest</i>' : ''}</button>`;
  showPop(ac, anchor, `<div class="lbl">Tow · ${towDest(to)}</div><h4>${ac.cs} <span>${ac.towHold ? 'tug holding at ' + ac.towHold : ac.stand.area === 'hangar' ? 'in ' + ac.stand.name : (APT.standWord || 'stand') + ' ' + ac.stand.id} · ${ac.t}</span></h4>
    <p class="hint">Send the tug to ${towDest(to)} by one of these routes, or to a holding point to stop and wait for you. Hover to preview it on the map.</p>
    ${routes.length ? `<div class="grp"><div class="gh"><b>To ${towDest(to)}</b><span>the tug's routing</span></div>${routes.map(a => row(a, all.indexOf(a))).join('')}</div>` : ''}
    ${ihpGroup(all, hps)}
    <div class="phr">“Tug with ${spoken(ac.cs)}, <em></em>”</div>`, () => {
    const say = a => pop.querySelector('.phr em').textContent = a.ihp ? `tow to holding point ${hpWords(a.hp)}, hold there` : `${ac.towHold ? 'continue tow' : 'tow approved'} to ${towDest(to)}${a.o.via.length ? ', via ' + a.o.via.map(t => PHON[t] || t).join(', ') : ''}`;
    const pv = a => { const p = P(a); S.preview = p ? { pts: [acMid(ac), ...p], label: lab(a) } : null; say(a); };
    pop.querySelectorAll('.opt').forEach(bt => {
      const a = all[+bt.dataset.j];
      bt.onmouseenter = () => pv(a); bt.onfocus = () => pv(a);
      bt.onclick = () => { command(`${ac.cs} TOW${a.ihp ? ' ' + a.hp : a.o.via.length && a.k ? ' VIA ' + a.o.via.join(' ') : ''}`); closePop(); };
    });
    if (all.length) pv(all[0]);
  });
  if (V.name !== 'gnd' && V.scale < 70) setView('gnd');
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.hidden) closePop(); });
document.addEventListener('pointerdown', e => { if (!pop.hidden && !pop.contains(e.target) && !(e.target.closest && e.target.closest('#sel'))) closePop(); });

let stripSig = '';
// one flight progress strip; doc is the document it goes in (the console, or the pop-out strip board)
function makeStrip(ac, doc = document){
  const ai = aiOwns(ac);
  const d = doc.createElement('button'); d.type = 'button'; d.className = `strip ${ac.kind}${outOfCtl(ac) ? ' off' : ''}${S.sel === ac ? ' sel' : ''}${ac.need && !ai ? ' need' : ''}${ai ? ' ai' : ''}${ac.emerg && !ac.emerg.done ? ' emg' : ''}${clrOf(ac) ? ' clr' : ''}${ac.state === 'DIVERTING' && !outOfCtl(ac) ? ' div' : ''}`;
  d.innerHTML = `<span class="bar"></span><span class="c-a"><span class="cs"></span><span class="ty"></span></span><span class="c-b"><span class="rte"></span><span class="lv"></span></span><span class="c-c"><span class="stt"></span><span class="fq"></span></span>`;
  d.querySelector('.cs').textContent = ac.cs;
  if (ac.simCs) { const c = d.querySelector('.cs'); c.classList.add('simcs'); c.title = `Similar callsign on the frequency: ${ac.simCs}`; }
  d.querySelector('.ty').textContent = `${ac.t}/${ac.perf.wake} · ${ac.sqk}${ac.kind === 'DEP' && !ac.airborne && SLOT[ac.cs] && SLOT[ac.cs].ctot != null ? ' · CTOT ' + hhmm(SLOT[ac.cs].ctot).replace(':', '') : ''}`;
  d.querySelector('.rte').textContent = (a => ac.kind === 'ARR' ? `${ac.o} › ${a}` : `${a} › ${ac.d}`)(APT.apOf ? APT.apOf(ac) : APT.icao);
  d.querySelector('.lv').textContent = ac.airborne ? (ac.alt > FL_ABOVE ? 'FL'+String(Math.round(ac.alt/100)).padStart(3,'0') : Math.round(ac.alt/100)*100+' ft') + (ac.tgtAlt ? ' › '+(ac.tgtAlt > FL_ABOVE ? 'FL'+Math.round(ac.tgtAlt/100) : ac.tgtAlt) : '') : (ac.stand && ac.state === 'PARKED' ? (ac.stand.area === 'hangar' ? 'Hangar ' : 'Stand ')+ac.stand.id : towOn(ac) ? 'Tow › '+(ac.path && ac.towTgt ? ac.towTgt : ac.tow.to.id) : ac.hp ? 'Hold '+ac.hp.replace(/~\d+$/, '') : 'Ground');
  // arrivals show the stand they are going to, once it is planned
  if (ac.kind === 'ARR' && ac.stand && !outOfCtl(ac)) { const r = d.querySelector('.rte'); r.title = `${r.textContent}, to stand ${ac.stand.id}`; r.textContent = `Stand ${ac.stand.id}`; }
  else if (ac.kind === 'ARR' && !outOfCtl(ac) && (ac.ground || ac.app) && ac.state !== 'DIVERTING') { const r = d.querySelector('.rte'); r.title = `${r.textContent}, no stand assigned (prefers ${prefArea(ac).name})`; r.textContent = 'Stand ?'; r.classList.add('nostand'); }
  const st = d.querySelector('.stt'); st.textContent = ac.need ? '◆ '+ac.need : stateLabel(ac);
  d.querySelector('.fq').textContent = ac.ground ? 'TWR' : ac.freq === 'TWR' ? 'TWR' : 'RAD';
  if (ac.kind === 'DEP' && ac.ground && ac.rel) { const r = doc.createElement('span'); r.className = 'rel ' + relCls(ac); r.textContent = { ok: 'REL', req: 'REL…', exp: 'REL ✕' }[relCls(ac)]; d.querySelector('.fq').append(' ', r); }
  if (ai) { const k = doc.createElement('span'); k.className = 'aik'; k.textContent = 'AI ' + seatOf(ac); k.title = `Worked by the AI ${AI_NAME[seatOf(ac)]}: select it and Take over to work it yourself`; d.querySelector('.fq').append(' ', k); }
  if (clrOf(ac)) { const k = doc.createElement('span'); k.className = 'clrk'; k.textContent = '✓ ' + clrOf(ac); k.title = clrOf(ac) === 'CTL' ? 'Cleared to land' : 'Cleared for take-off'; d.querySelector('.fq').append(' ', k); }
  if (outOfCtl(ac)) { st.textContent = 'Transferred'; d.disabled = true; d.title = `Handed to ${NEXT_UNIT[ac.gate][0]}: no longer under your control`; }
  else d.onclick = () => { tapSelect(ac, true); if (towAsk(ac) && !phoneMQ.matches) centreOn(ac); };   // a tow request: show me where it is
  // the obvious next instruction for a flight waiting on you: one tap on its strip (no need to open it), or drag the strip
  // to the bay it moves on to, as on an electronic strip board
  { const nx = !outOfCtl(ac) && stripNext(ac); if (nx) {
    const k = doc.createElement('span'); k.className = 'nx'; k.setAttribute('role', 'button'); k.tabIndex = 0; k.textContent = nx.label; k.title = `${nx.label}: ${ac.cs} ${nx.cmd}`;
    const go = e => { e.stopPropagation(); e.preventDefault(); command(`${ac.cs} ${nx.cmd}`); renderStrips(true); if (S.sel === ac) renderSel(); };
    k.onclick = go; k.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') go(e); };
    d.querySelector('.c-c').appendChild(k);
    if (nx.to && doc === document) { d.draggable = true; d.ondragstart = e => { e.dataTransfer.setData('text/plain', ac.cs); e.dataTransfer.effectAllowed = 'move'; stripDrag = { ac, nx }; showDropBay(nx); }; d.ondragend = () => { stripDrag = null; hideDropBay(); }; }
  } }
  // the selected flight's strip gets a recentre button: the map jumps to it (close in on the ground, the radar picture in the air)
  if (S.sel === ac && !outOfCtl(ac)) {
    const c = doc.createElement('span'); c.className = 'ctr'; c.setAttribute('role', 'button'); c.tabIndex = 0; c.title = 'Centre the map on ' + ac.cs; c.setAttribute('aria-label', c.title);
    c.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="4.5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="8" cy="8" r="1.6" fill="currentColor"/><path d="M8 0.5v3M8 12.5v3M0.5 8h3M12.5 8h3" stroke="currentColor" stroke-width="1.6"/></svg>';
    c.onclick = e => { e.stopPropagation(); centreOn(ac); };
    c.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); centreOn(ac); } };
    d.querySelector('.c-a').prepend(c);
  }
  if (typeof fxStrip === 'function') fxStrip(ac, d);
  return d;
}
// ── the next instruction from the strip bay ──
function stripNext(ac){
  if (!ac || aiOwns(ac) || (ac.emerg && !ac.emerg.ack)) return null;
  const n = ac.need || '';
  if (n === 'Request clearance' && ac.state === 'PARKED') return { cmd: 'CLR', label: 'Clearance', to: 'push' };
  if (n === 'Request start-up' && ac.state === 'PARKED' && driveOut(ac)) return { cmd: 'TAXI', label: 'Taxi', to: 'taxi' };   // taxis out forwards
  if (n === 'Request start-up' && ac.state === 'PARKED') return { cmd: 'PUSH', label: 'Push', to: 'push' };
  if (n === 'Request EAT' || (n === 'Minimum fuel' && ac.mode === 'HOLD' && !ac.eat)) return { cmd: 'EAT', label: 'EAT' };
  if (n === 'Weather ahead' && ac.stormHdg) return { cmd: 'H' + String(ac.stormHdg).padStart(3, '0'), label: 'Heading ' + String(ac.stormHdg).padStart(3, '0') };
  if (n === 'Clear of weather' && ac.stormFix) return { cmd: 'DCT ' + ac.stormFix, label: 'Direct ' + ac.stormFix };
  if (n === 'Request de-icing') return { cmd: 'DEICE', label: 'De-ice' };
  if (n === 'Ready to taxi') return { cmd: 'TAXI', label: 'Taxi', to: 'taxi' };
  if (n === 'Request taxi' && ac.kind === 'ARR' && ac.stand && !standHeld(ac)) return { cmd: 'TAXI', label: 'Taxi in', to: 'taxi' };
  if (n === 'Ready for departure' && ac.state === 'HOLDPT') return { cmd: 'LU', label: 'Line up', to: 'rwy' };
  if (n === 'Lined up' || (ac.state === 'LINEDUP' && !ac.cto && !n)) return { cmd: 'CTO', label: 'Take off', to: 'rwy' };
  if (/landing clearance|Short final/.test(n)) return { cmd: 'CTL', label: 'Land', to: 'final' };
  if (n === 'Request approach') return { cmd: 'APP', label: 'Approach', to: 'final' };
  if (/transfer/i.test(n)) return { cmd: 'HO', label: 'Transfer', to: 'off' };
  if (n === 'Radio check') return { cmd: 'RC', label: 'Five by five', to: null };
  if (n === 'Initial call' || n === 'Back on frequency') return { cmd: 'IDENT', label: 'Identified', to: null };
  const m = n.match(/^Request direct (\S+)/); if (m) return { cmd: 'DCT ' + m[1], label: 'Direct ' + m[1], to: null };
  if (n === 'Request climb' && typeof climbTop === 'function') return { cmd: 'C' + Math.round(climbTop()/100), label: 'Climb', to: null };
  return null;
}
// dragging a strip: a drop zone for the bay it moves on to, at the top of the bay, and the instruction when it is dropped there
let stripDrag = null;
function showDropBay(nx){
  const el = $('strips'); hideDropBay();
  const z = document.createElement('div'); z.className = 'dropbay'; z.id = 'dropBay';
  z.textContent = `Drop here: ${nx.label} → ${(PHASES.find(([k]) => k === nx.to) || [, nx.to])[1]}`;
  z.ondragover = e => { e.preventDefault(); z.classList.add('over'); }; z.ondragleave = () => z.classList.remove('over');
  z.ondrop = e => { e.preventDefault(); const D = stripDrag; stripDrag = null; hideDropBay(); if (D && S.acs.includes(D.ac)) { command(`${D.ac.cs} ${D.nx.cmd}`); renderStrips(true); if (S.sel === D.ac) renderSel(); } };
  el.prepend(z);
}
function hideDropBay(){ const z = $('dropBay'); if (z) z.remove(); }
function centreOn(ac){
  const m = Math.min(W, H) || 600, [x, y] = acMid(ac);
  if (ac.ground) { V.scale = Math.max(V.scale, m/(700*M2NM)); V.name = 'gnd'; }   // about 700 m across the scope
  else { V.scale = m/APT.view.app[2]; V.name = 'app'; }
  V.cx = x; V.cy = y;
  document.querySelectorAll('[data-view]').forEach(bt => bt.classList.toggle('on', bt.dataset.view === V.name));
  keepInView(ac, true);   // in the middle of the map you can see: above the panel on a phone, beside the flight card on a computer
}
// ── strip bays: which phase of the flight each strip sits in ──
const PHASES = [['pend', 'Pending'], ['push', 'Push & start'], ['taxi', 'Taxi'], ['hold', 'Holding'], ['rwy', 'Runway'], ['final', 'Final'], ['inb', 'Inbound'], ['air', 'Airborne'], ['stand', 'On stand'], ['off', 'Handed off']];
function phaseOf(ac){
  if (outOfCtl(ac)) return 'off';
  const st = ac.state;
  if (ac.kind === 'ARR') {
    if (st === 'ONSTAND') return 'stand';
    if (st === 'FINAL') return 'final';
    if (st === 'ROLLOUT' || st === 'ROLLED' || (st === 'VACATING' && ac.onRwy)) return 'rwy';
    if (ac.ground || st === 'VACATING' || st === 'TOW') return ac.holdAt && !ac.path ? 'hold' : 'taxi';
    return 'inb';
  }
  if (st === 'PARKED' || st === 'PRE') return 'pend';
  if (st === 'PUSH' || st === 'PULL' || st === 'READY' || st === 'TOW') return 'push';
  if (st === 'HOLDPT' || (st === 'TAXI' && ac.holdAt && !ac.path)) return 'hold';
  if (st === 'TAXI') return 'taxi';
  if (st === 'LINEUP' || st === 'LINEDUP' || st === 'TAKEOFF') return 'rwy';
  return ac.airborne ? 'air' : 'taxi';
}
const phaseRwy = k => k === 'hold' || k === 'rwy' ? (typeof depRw === 'function' ? depRw() : '') : k === 'final' ? S.rwy : '';
function renderStrips(force){
  const mine = a => !!a.need && !aiOwns(a);   // waiting on you (not on an AI controller)
  const list = S.acs.filter(a => !dormant(a) || S.sel === a).sort((a,b) => (mine(b) - mine(a)) || (aiOwns(a) - aiOwns(b)) || (a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : 0));
  const sig = list.map(a => a.cs + a.state + (a.need||'') + (S.sel === a) + outOfCtl(a) + Math.round(a.alt/100) + a.freq + (a.rel ? relCls(a) : '') + (clrOf(a) || '') + (a.stand ? a.stand.id : '') + (aiOwns(a) ? seatOf(a) : '') + (a.simCs || '')).join(',') + (typeof VFR !== 'undefined' ? '|' + VFR.list.map(v => v.cs + v.st).join(',') : '') + (typeof vehSig === 'function' ? vehSig() : '');
  if (stripWin && stripWin.closed) closeStripBoard();
  if (stripDrag && !force) return;   // not while a strip is being dragged: the drop zone would go
  if (sig === stripSig && !force) return; stripSig = sig;
  const el = $('strips'); el.innerHTML = '';
  // the strip bay, grouped by phase of flight like an electronic strip board: each bay heads its strips, with an amber
  // dot when one of them is waiting on you and a red one for an emergency
  const groups = new Map(PHASES.map(([k]) => [k, []]));
  for (const ac of list) groups.get(phaseOf(ac)).push(ac);
  for (const [k, label] of PHASES) {
    const L = groups.get(k); if (!L.length) continue;
    const hd = document.createElement('div'); hd.className = 'bayhd bay-' + k;
    const emg = L.some(a => a.emerg && !a.emerg.done), need = L.some(mine);
    hd.innerHTML = `<span class="bl"></span><span class="bn"></span>${emg ? '<i class="dot emg" title="Emergency"></i>' : need ? '<i class="dot need" title="Waiting on you"></i>' : ''}<b></b>`;
    hd.querySelector('.bl').textContent = label + (phaseRwy(k) ? ' · ' + phaseRwy(k) : ''); hd.querySelector('b').textContent = L.length;
    el.appendChild(hd);
    for (const ac of L) el.appendChild(makeStrip(ac));
  }
  if (typeof vehStrips === 'function') { const VS = vehStrips(); if (VS.length) { const hd = document.createElement('div'); hd.className = 'bayhd bay-veh'; hd.innerHTML = '<span class="bl">Vehicles</span><span class="bn"></span><b></b>'; hd.querySelector('b').textContent = VS.length; el.appendChild(hd); for (const d of VS) el.appendChild(d); } }
  if (typeof vfrStrips === 'function') { const VS = vfrStrips(); if (VS.length) { const hd = document.createElement('div'); hd.className = 'bayhd bay-veh'; hd.innerHTML = '<span class="bl">VFR traffic</span><span class="bn"></span><b></b>'; hd.querySelector('b').textContent = VS.length; el.appendChild(hd); for (const d of VS) el.appendChild(d); } }
  if (!list.length && !el.children.length) el.innerHTML = '<p class="empty">No traffic yet.</p>';
  const parked = S.acs.filter(dormant).length;
  { const n = S.acs.filter(mine).length, m = $('mtNeed'); if (m) { m.hidden = !n; m.textContent = n; } }
  $('stripCount').textContent = `${S.acs.length - parked} active · ${parked} parked · ${S.sched.filter(f => !f.spawned).length} to come`;
  renderStripBoard(list);
}

// ── pop-out windows: the strip board and the flights board in their own browser windows (a second screen) ──
// The window is drawn from here, so clicks in it act on the simulator directly.
function popWin(name, title, w, h){
  const win = window.open('', name, `popup,width=${w},height=${h}`);
  if (!win) { sys('Your browser blocked the new window. Allow pop-ups for this site and try again.', true); return null; }
  const doc = win.document;
  doc.open(); doc.write(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title></head><body class="popwin"></body></html>`); doc.close();
  for (const n of document.querySelectorAll('style, link[rel="stylesheet"]')) doc.head.appendChild(doc.importNode(n, true));
  doc.body.className = 'popwin ' + document.body.className;
  addEventListener('pagehide', () => { try { win.close(); } catch(_) {} });
  return win;
}
// where a strip sits on the board, left to right as a flight moves through the unit (UK-style bays)
const BAYS = [
  ['pend', 'Pending', 'Inbounds not yet with you'],
  ['air', 'Approach and radar', 'Airborne: arrivals, holds, departures climbing out'],
  ['rwy', 'Runway', 'Final, lined up, rolling and landing'],
  ['hold', 'Holding points', 'Waiting to enter the runway'],
  ['gnd', 'Ground movement', 'Pushing, taxiing out and in'],
  ['del', 'Stands and delivery', 'On stand: clearances, start-up and tows'],
  ['done', 'Transferred', 'Handed to the next unit'],
];
function bayOf(ac){
  if (outOfCtl(ac)) return 'done';
  const st = ac.state;
  if (st === 'PRE') return 'pend';
  if (['PARKED', 'TOW', 'ONSTAND'].includes(st)) return 'del';
  if (st === 'HOLDPT' || (st === 'TAXI' && ac.holdAt && !ac.path && ac.kind === 'DEP')) return 'hold';
  if (['FINAL', 'LINEUP', 'LINEDUP', 'TAKEOFF', 'ROLLOUT', 'ROLLED'].includes(st) || (st === 'VACATING' && !ac.taxiIn && !ac.vacated) || (ac.depVac && ac.onRwy)) return 'rwy';
  if (['PUSH', 'PULL', 'READY', 'TAXI', 'VACATING'].includes(st)) return 'gnd';
  return 'air';
}
let stripWin = null;
function openStripBoard(){
  if (stripWin && !stripWin.closed) { stripWin.focus(); return; }
  stripWin = popWin('cwStrips', `${APT.icao} strip board`, 1840, 760); if (!stripWin) return;
  const d = stripWin.document;
  d.body.innerHTML = `<div class="app sboard"><div class="sb-hd"><b>${esc(APT.name)} · flight progress strips</b><span class="lbl" id="sbCount"></span><span class="grow"></span><span class="lbl">Click a strip to select the flight in the simulator</span></div>
    <div class="sb-bays">${BAYS.map(([k, n, t]) => `<section class="sb-bay" data-bay="${k}"><div class="sb-bh"><span class="lbl">${n}</span><span class="sb-n"></span></div><p class="sb-t">${t}</p><div class="sb-list"></div></section>`).join('')}</div></div>`;
  document.querySelector('.app').classList.add('strips-out');
  stripWin.addEventListener('pagehide', () => setTimeout(() => { if (stripWin && stripWin.closed) closeStripBoard(); }, 50));
  renderStrips(true);
}
function closeStripBoard(){ stripWin = null; const a = document.querySelector('.app'); if (a) a.classList.remove('strips-out'); }
function renderStripBoard(list){
  if (!stripWin || stripWin.closed) return;
  const d = stripWin.document; d.body.className = 'popwin ' + document.body.className;
  const by = {}; for (const ac of list) (by[bayOf(ac)] ||= []).push(ac);
  for (const [k] of BAYS) {
    const sec = d.querySelector(`[data-bay="${k}"]`); if (!sec) continue;
    const box = sec.querySelector('.sb-list'), L = by[k] || []; box.innerHTML = '';
    for (const ac of L) box.appendChild(makeStrip(ac, d));
    sec.querySelector('.sb-n').textContent = L.length || '';
  }
  const c = d.getElementById('sbCount'); if (c) c.textContent = $('stripCount').textContent;
}
$('popStrips').onclick = openStripBoard;
$('backStrips').onclick = () => { if (stripWin && !stripWin.closed) stripWin.close(); closeStripBoard(); };
// your frequencies beside the command line: lit while someone is transmitting, with how busy each has been
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-rb]'); if (!b) return; const k = b.dataset.rb; (S.noRb ||= {})[k] = !S.noRb[k];
  sys(S.noRb[k] ? `${k}: no readback required. Crews acknowledge with "wilco" only; a wrong level or heading will not be heard.` : `${k}: readbacks required again.`); renderChannels(); });
function renderChannels(){
  const el = $('chs'); if (!el) return;
  const mine = S.running ? AI_SEATS.filter(k => S.seats[k] !== 'AI' && CH[k]) : [];
  const html = mine.map(k => { const o = Math.round(chOcc(k)*100), on = chBusy(k), who = on ? CH[k].who : '';
    const nr = !!(S.noRb && S.noRb[k]);
    return `<span class="ch${on ? ' on' : ''}${o >= 60 ? ' hot' : ''}" title="${AI_NAME[k]} frequency: in use ${o}% of the last ten minutes${who ? ', ' + esc(who) + ' transmitting' : ''}"><i></i>${k} ${o}%</span><button type="button" class="rbtog${nr ? ' on' : ''}" data-rb="${k}" title="${nr ? 'No readback required on ' + k + ': crews only say wilco. Click to ask for readbacks again' : 'Readbacks on ' + k + '. Click when it gets busy: crews then only say wilco (NORB)'}">${nr ? 'No RB' : 'RB'}</button>`; }).join('');
  if (el.innerHTML !== html) el.innerHTML = html;
}
function renderScore(){
  renderChannels();
  const s = S.score;
  $('score').innerHTML = `<span><b>${s.pts}</b> pts</span><span>Landed <b>${s.landed}</b></span><span>Departed <b>${s.departed}</b></span><span>GA <b>${s.ga}</b></span><span>Div <b>${s.div}</b></span><span class="${s.los?'bad':''}">LoS <b>${s.los}</b></span>${APT.restricted ? `<span class="${s.infr?'bad':''}">${APT.restricted.short || 'Infr'} <b>${s.infr}</b></span>` : ''}<span class="${s.incidents?'bad':''}">Incidents <b>${s.incidents}</b></span>${S.running && !EXERCISES[S.mode] && AI_SEATS.some(k => S.seats[k] === 'AI') ? `<span class="ai" title="Seats worked by AI controllers (their flights don't count in your score)">AI <b>${AI_SEATS.filter(k => S.seats[k] === 'AI').join(' ')}</b></span>` : ''}`;
  const d = new Date(S.start + S.t*1000);
  $('clock').textContent = d.toISOString().substr(11,8)+'Z';
  renderSysbar(d);
  $('clockz').textContent = 'local ' + new Date(d.getTime() + tzOffH(d.getTime())*3600e3).toISOString().substr(11,5) + ' · ' + (S.paused ? 'paused' : S.speed+'×');
  { const g = $('toGap'); if (g) { const c = S.running ? toCountdowns() : []; g.innerHTML = c.map(k => `<span class="tg ${k.left > 0 ? 'wait' : 'go'}" title="Seconds before the next departure may start its roll">${k.rw} next take-off: <b>${k.left > 0 ? Math.ceil(k.left) + ' s' : 'now'}</b>${k.why ? ' · ' + k.why : ''}</span>`).join(''); } }
  if (S.xing.st === 'CLOSING' || S.xing.st === 'OPENING') { const el = $('xCount'); if (el) el.textContent = Math.max(0, Math.ceil(S.xing.t - S.t)); const bar = document.querySelector('.xing .bar i'); if (bar) bar.style.width = Math.round((S.xing.st === 'CLOSING' ? clamp(1 - (S.xing.t - S.t)/150, 0, 1) : clamp((S.xing.t - S.t)/15, 0, 1))*100)+'%'; }
}

const RWY_MID = rm(RWY_M/2, 0);
function viewFor(k){
  const m = Math.min(W, H) || 600;
  if (k === 'app') { V.cx = RADAR_REF[0] + APT.view.app[0]; V.cy = RADAR_REF[1] + APT.view.app[1]; V.scale = m/APT.view.app[2]; }
  else if (k === 'twr') { V.cx = RWY_MID[0] + APT.view.twr[0]; V.cy = RWY_MID[1] + APT.view.twr[1]; V.scale = m/APT.view.twr[2]; }
  else { const g = APT.view.gnd, c = rm(g[0], g[1]); V.cx = c[0]; V.cy = c[1]; V.scale = Math.min(W/(g[2]*M2NM), H/(g[3]*M2NM)); }
  V.name = k;
}
// Render a view into another canvas (overview thumbnails, training figures) without disturbing the live scope.
function drawTo(canvas, k, opts = {}){
  const th = C.name; setTheme('light'); // website thumbnails always use the light chart
  const sv = { cv, cx, W, H, DPR, vx: V.cx, vy: V.cy, vs: V.scale, vn: V.name, acs: S.acs, proc: S.showProc };
  cv = canvas; cx = canvas.getContext('2d'); resize();
  let out = null;
  if (W && H) {
    viewFor(k); if (opts.tweak) opts.tweak(V);
    if (opts.acs) S.acs = opts.acs; if (opts.proc !== undefined) S.showProc = opts.proc;
    draw(); if (opts.post) opts.post(); out = { cx: V.cx, cy: V.cy, scale: V.scale, W, H, pins: opts.pins ? opts.pins.map(p => [sx(p[0]), sy(p[1])]) : null };
  }
  cv = sv.cv; cx = sv.cx; W = sv.W; H = sv.H; DPR = sv.DPR; V.cx = sv.vx; V.cy = sv.vy; V.scale = sv.vs; V.name = sv.vn; S.acs = sv.acs; S.showProc = sv.proc;
  setTheme(th);
  return out;
}
function setView(k){
  viewFor(k);
  document.querySelectorAll('[data-view]').forEach(bt => bt.classList.toggle('on', bt.dataset.view === k));
}
document.querySelectorAll('[data-view]').forEach(bt => bt.onclick = () => setView(bt.dataset.view));
// moving or zooming the map yourself: no preset view is lit any more (the view keeps its name for the label rules)
function viewOff(){ document.querySelectorAll('[data-view].on').forEach(bt => bt.classList.remove('on')); }
// display theme: light chart or night radar, remembered per browser
function applyTheme(t){
  setTheme(t); document.body.classList.toggle('theme-dark', t === 'dark' || !!document.querySelector('.app.tabbed'));   // the console is always the night operations display; the choice is the map's
  document.querySelectorAll('[data-theme-set]').forEach(bt => bt.classList.toggle('on', bt.dataset.themeSet === t));
  try { localStorage.setItem('cw-map', t); } catch(_) {}
}
document.querySelectorAll('[data-theme-set]').forEach(bt => bt.onclick = () => applyTheme(bt.dataset.themeSet));
// the map starts on its night colours, like the console round it; Day map in the menu switches it
try { applyTheme(localStorage.getItem('cw-map') === 'light' ? 'light' : 'dark'); } catch(_) { applyTheme('dark'); }
$('tgProc').onclick = e => { S.showProc = !S.showProc; e.currentTarget.classList.toggle('on', S.showProc); };
$('tgPause').onclick = e => { if (!S.running) return; S.paused = !S.paused; e.currentTarget.textContent = S.paused ? 'Resume' : 'Pause'; };
$('tgSpeed').onclick = e => {
  if (S.running && /^live/.test(S.mode)) { S.speed = 1; e.currentTarget.textContent = '1×'; sys('Live now runs in real time, so the real flights stay in step with yours.'); return; }
  S.speed = S.speed === 1 ? 2 : S.speed === 2 ? 4 : 1; e.currentTarget.textContent = S.speed+'×'; speedLbl(); sys(`Simulation speed ${S.speed}×.`);
};
function speedLbl(){ const m = document.querySelector('#menuPop [data-click="tgSpeed"]'); if (m) m.textContent = `Change speed · ${S.speed}×`; }
speedLbl();
$('tgVoice').onclick = e => { S.voice = !S.voice; e.currentTarget.classList.toggle('on', S.voice); e.currentTarget.setAttribute('aria-pressed', S.voice); loadVoices(); if (!S.voice) try { speechSynthesis.cancel(); } catch(_) {} e.currentTarget.textContent = S.voice ? 'Voice · on' : 'Voice'; sys(S.voice ? 'Voice on: pilots and controllers are spoken aloud.' : 'Voice off.'); };
$('tgSetup').onclick = () => openSetup();
function openSetup(){ S.paused = true; $('tgPause').textContent = 'Resume'; $('startBtn').textContent = S.running ? 'Apply weather and resume' : 'Open the position'; $('setup').hidden = false; try { renderSlots(); } catch(_) {} }

// touch and mouse on the scope: one finger (or the mouse) drags the map, two fingers pinch to zoom round the point between
// them and move it as they go. A finger the browser cancels (a notification, an edge swipe, switching apps) is forgotten
// straight away: left behind, it made every later drag a pinch and every pinch zoom the wrong way.
let drag = null; const pointers = new Map();
const pinchMid = () => { const [a, b] = [...pointers.values()]; return [(a[0] + b[0])/2, (a[1] + b[1])/2, Math.hypot(a[0] - b[0], a[1] - b[1])]; };
function dragFrom(x, y, moved){ drag = { x, y, cx: V.cx, cy: V.cy, moved, pinch: null }; }
function pinchStart(){ const [mx, my, d] = pinchMid(); drag = { pinch: { d0: Math.max(10, d), s0: V.scale, wx: wx2(mx), wy: wy2(my) }, moved: true }; }
cv.addEventListener('pointerdown', e => {
  if (e.isPrimary) pointers.clear();   // the first finger down: no other can really be down
  try { cv.setPointerCapture(e.pointerId); } catch (_) {}
  pointers.set(e.pointerId, [e.offsetX, e.offsetY]);
  if (pointers.size === 2) pinchStart();
  else if (pointers.size === 1) { dragFrom(e.offsetX, e.offsetY, false); drag.tag = tagAt(e.offsetX, e.offsetY); }
});
// A double click or double tap on a dragged tag puts it back. Its first click waits to see whether a second follows:
// selecting at once opens the flight card and can move the map or the tag from under the pointer.
let tagTap = null;
function tagTapped(t, x, y){
  const last = tagTap; tagTap = null;
  if (last && performance.now() - last.t < 400 && Math.hypot(x - last.x, y - last.y) < 24) {   // the second one, wherever the tag has got to
    clearTimeout(last.timer); TAGS.pin.delete(last.cs); TAGS.at.delete(last.cs); return true; }
  if (!t || !TAGS.pin.has(t.ac.cs)) return false;   // nothing to put back: an ordinary click
  tagTap = { cs: t.ac.cs, x, y, t: performance.now(), timer: setTimeout(() => { tagTap = null; if (S.acs.includes(t.ac) && !outOfCtl(t.ac)) tapSelect(t.ac); }, 400) };
  return true;
}
cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !drag) cv.style.cursor = tagAt(e.offsetX, e.offsetY) ? 'move' : ''; });
cv.addEventListener('pointermove', e => {
  if (!drag || !pointers.has(e.pointerId)) return; pointers.set(e.pointerId, [e.offsetX, e.offsetY]);
  if (pointers.size >= 2) {
    if (!drag.pinch) pinchStart();
    const P = drag.pinch, [mx, my, d] = pinchMid();
    V.scale = clamp(P.s0*d/P.d0, 0.2, 12000); viewOff();
    // the point of the map that was between the fingers stays between them
    V.cx = P.wx - (mx - W/2)/V.scale; V.cy = IMY(MY(P.wy) + (my - H/2)/V.scale);
    return;
  }
  if (drag.pinch) { dragFrom(e.offsetX, e.offsetY, true); return; }
  const dx = e.offsetX - drag.x, dy = e.offsetY - drag.y; if (Math.hypot(dx,dy) > 4) drag.moved = true;
  if (drag.moved && drag.tag) { const t = drag.tag; TAGS.drag = t.ac.cs; TAGS.pin.set(t.ac.cs, [t.dx + dx, t.dy + dy]); return; }
  if (drag.moved) { V.cx = drag.cx - dx/V.scale; V.cy = IMY(MY(drag.cy) + dy/V.scale); viewOff(); }
});
function pointerGone(e){
  TAGS.drag = null;
  pointers.delete(e.pointerId);
  if (!pointers.size) { drag = null; return; }
  // a finger lifted out of a pinch: the other carries on dragging from where it is, with no jump
  const [x, y] = [...pointers.values()][0]; dragFrom(x, y, true);
}
cv.addEventListener('pointercancel', pointerGone);
cv.addEventListener('lostpointercapture', e => { if (pointers.has(e.pointerId)) pointerGone(e); });
cv.addEventListener('pointerup', e => {
  if (!pointers.has(e.pointerId)) return;
  if (pointers.size > 1 || (drag && drag.pinch)) { pointerGone(e); return; }
  pointers.delete(e.pointerId); TAGS.drag = null;
  if (drag && !drag.moved && tagTapped(drag.tag, e.offsetX, e.offsetY)) { drag = null; return; }
  if (drag && !drag.moved) { let best = drag.tag && !outOfCtl(drag.tag.ac) ? drag.tag.ac : null, bd = best ? 0 : 26; for (const ac of S.acs) { if (outOfCtl(ac) || (inHangar(ac) && !towPending(ac))) continue; const M = acMid(ac), d = Math.hypot(sx(M[0])-e.offsetX, sy(M[1])-e.offsetY); if (d < bd) { bd = d; best = ac; } } S.trk = null;
    if (!best) { let hb = null, hd = 26; for (const ac of S.acs) if (outOfCtl(ac) && !ac.ground) { const M = acMid(ac), d = Math.hypot(sx(M[0])-e.offsetX, sy(M[1])-e.offsetY); if (d < hd) { hd = d; hb = ac; } }
      const fa = hb || (typeof farAt === 'function' ? farAt(e.offsetX, e.offsetY) : null);   // handed on, or beyond radar cover: view its route only
      if (fa) { S.trk = fa; S.sel = null; renderSel(); renderStrips(true); } }
    if (best) tapSelect(best); else if (!S.trk) { const v = typeof vehAt === 'function' && vehAt(e.offsetX, e.offsetY); if (v) showVehPop(v, e);
      else if (S.sel) { select(null); if (sheetOpen() && document.querySelector('.app').dataset.mtab === 'flight') setMTab('map'); } } }   // empty map: put the flight card away
  if (!pointers.size) drag = null;
});
cv.addEventListener('wheel', e => { e.preventDefault(); viewOff(); const f = Math.exp(-e.deltaY*0.0015), wxp = wx2(e.offsetX), wyp = wy2(e.offsetY); V.scale = clamp(V.scale*f, 0.2, 12000); V.cx = wxp - (e.offsetX - W/2)/V.scale; V.cy = IMY(MY(wyp) + (e.offsetY - H/2)/V.scale); }, { passive: false });

$('cmdForm').onsubmit = e => { e.preventDefault(); const v = $('cmd').value; $('cmd').value = cmdFill = ''; if (v.trim()) command(v); cmdPrefill(); };
$('cmd').addEventListener('keydown', e => { if (e.key === 'Escape') { $('cmd').blur(); return; } if (e.key === 'Tab') { e.preventDefault(); const L = S.acs.filter(a => !outOfCtl(a)); if (!L.length) return; select(L[(L.indexOf(S.sel)+1) % L.length]); } });
document.addEventListener('keydown', e => { if (document.body.dataset.route !== 'sim') return; if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if (e.key === ' ') { e.preventDefault(); $('tgPause').click(); } if (e.key === '/') { e.preventDefault(); $('cmd').focus(); } if (!e.ctrlKey && !e.metaKey && !e.altKey && ['1','2','3'].includes(e.key)) setView(['app','twr','gnd'][+e.key - 1]); });

const wxSel = $('wxPreset'); { const o = document.createElement('option'); o.value = 'live'; o.textContent = `Live weather · current ${APT.icao} METAR`; wxSel.appendChild(o); }
for (const [k,v] of Object.entries(WX_PRESETS)) { const o = document.createElement('option'); o.value = k; o.textContent = v.name; wxSel.appendChild(o); }
wxSel.value = APT.defWx;
// day and hour pickers: each slot carries its own timetable flights
const daySel = $('daySel'), hourSel = $('hourSel');
DAYS.forEach((n, i) => { const o = document.createElement('option'); o.value = i; o.textContent = n; daySel.appendChild(o); });
daySel.value = (new Date().getUTCDay() + 6) % 7;
const lt = h => String(((h + tzOffH(Date.UTC(2026, 9, 5 + (+daySel.value || 0), ((h % 24) + 24) % 24))) % 24 + 24) % 24).padStart(2,'0');   // New York is behind UTC
function renderSlots(){
  const d = +daySel.value, keep = hourSel.value, ex = !!EXERCISES[$('trafficSel').value];
  if (/^live/.test($('trafficSel').value)) { daySel.disabled = hourSel.disabled = true; if (typeof renderLiveSlots === 'function') renderLiveSlots(); return; }
  hourSel.innerHTML = '';
  for (const h of SESSION_HOURS) {
    const n = timetableFlights(d, h).length, o = document.createElement('option');
    o.value = h; o.textContent = `${String(h % 24).padStart(2,'0')}00Z · ${lt(h)}:00 local · ${n ? n + ' scheduled' : 'quiet'}`; hourSel.appendChild(o);
  }
  hourSel.value = keep || 18;
  if (hourSel.selectedIndex < 0) hourSel.selectedIndex = 0;   // the wanted hour is outside this airport's hours (Sydney runs 06:00 to 22:00 local): take the first one, not a blank box
  daySel.disabled = hourSel.disabled = ex || S.running;
  if ($('trafficSel').value === 'custom' && typeof renderCustomSlots === 'function') return renderCustomSlots();
  const fl = timetableFlights(d, +hourSel.value);
  $('slotList').innerHTML = ex ? '<span class="dimmer">Guided exercises use their own traffic.</span>'
    : fl.length ? fl.map(f => `<span class="slot ${f.k}"><b>${f.cs}</b> ${f.k === 'ARR' ? f.o + ' › ' + APT.icao : APT.icao + ' › ' + f.d} <i>${f.at}Z</i></span>`).join('')
    : '<span class="dimmer">No scheduled flights in this slot. Pick “Timetable plus charters” for traffic, or another hour.</span>';
}
daySel.onchange = hourSel.onchange = renderSlots; $('trafficSel').addEventListener('change', renderSlots);
renderSlots();
function resetSession(){
  S.rops = null; S.ropsV++; S.ropsOpen = false; S.wshift = null;
  S.t = 0; S.acs = []; S.sel = null; S.sched = []; S.atisAlert = false; S.running = false; S.paused = true; S.conflicts = new Set(); S.conflictSet = new Set();
  S.emg = null; S.flow = null; S.rtow = null; S.recalls = []; S.xing = { st: APT.xing ? 'OPEN' : 'CLOSED', t: 0, queue: 0, totalClosed: 0 }; S.score = { landed: 0, departed: 0, ga: 0, div: 0, los: 0, infr: 0, incidents: 0, pts: 0 };
  STANDS.forEach(s => { s.occ = null; s.waitBy = null; }); HANGARS.forEach(h => h.occ = null); logEl.innerHTML = ''; stripSig = '';
}
function start(){
  const pasted = $('wxPaste').value.trim();
  const mode = $('trafficSel').value;
  const ex = EXERCISES[mode];
  if (ex && !S.running) { wxSel.value = ex.wx; if (liveBox.checked) { liveBox.checked = false; liveBox.onchange(); } }   // exercises use their own weather
  S.wx = parseMetar(pasted && /\d{3,5}(G\d+)?KT|VRB|Q\d{4}/.test(pasted.toUpperCase()) ? pasted : (WX_PRESETS[wxSel.value] || WX_PRESETS[APT.defWx]).metar);
  const cHi = windComp(S.wx, CRS_HI), cLo = windComp(S.wx, CRS_LO);
  const RF = APT.rwyFor && APT.rwyFor(S.wx), newRwy = RF ? RF.land : cLo.head > cHi.head + 2 ? RW_LO : RW_HI;
  if (!S.running) {
    resetSession();
    S.running = true; S.rwy = newRwy; if (APT.onStart) APT.onStart(newRwy, /^live/.test(mode)); S.depRwy = RF ? (ex && ex.depRwy) || RF.dep : null; S.mode = mode; S.atis = ATIS_LETTERS[8 + Math.floor(Math.random()*6)];
    const live = /^live/.test(mode), now = new Date(Math.floor(Date.now()/60e3)*60e3);
    const day = live ? (now.getUTCDay() + 6) % 7 : +daySel.value, hour = live ? now.getUTCHours() + now.getUTCMinutes()/60 : +hourSel.value; S.day = day; S.hour = hour;
    if (live) { S.start = +now; S.speed = 1; $('tgSpeed').textContent = '1×'; } else if (!ex) S.start = Date.UTC(2026, 9, 5 + day, hour, 0, 0); else S.start = Date.UTC(2026, 9, 4, ...(ex.at || '18:55').split(':').map(Number), 0);   // (an exercise can set its own time, at: 'HH:MM' UTC)
    if (!live) S.wx = parseMetar(S.wx.raw.replace(new RegExp(`^(${APT.icao} )\\d{6}Z`), (m, p) => { const z = new Date(S.start - 600e3); return p + String(z.getUTCDate()).padStart(2,'0') + String(z.getUTCHours()).padStart(2,'0') + '50Z'; }));
    S.sched = buildSchedule(mode, day, hour);
    S.liveWait = live && typeof liveJoin === 'function' ? 20 : 0;   // Real world: arrivals wait (up to 20 s) for the live traffic, which may already be flying them
    sys(`Position open: ${APT.radar[0]} ${APT.radar[1]} and ${APT.tower[0].split(' ').pop()} ${APT.tower[1]} combined. ${S.wx.raw}. ${APT.rwyConfigs ? (c => `${c.name} flow: runways ${c.lands.join(' and ')} for landing, ${c.deps.join(' and ')} for departure`)(APT.rwyConfigs.find(c => c.key === APT.configOf(S.rwy))) : `Runway ${S.rwy}${S.depRwy && S.depRwy !== S.rwy ? ` for landing, ${S.depRwy} for departure` : ''}`}, information ${phonetic(S.atis)}.`);
    if (live && LIVE.session) sys(`Real world, ${DAYS[day]} ${zHM(S.start)}Z: ${S.sched.length} real flight${S.sched.length === 1 ? '' : 's'} still to come today, from ${APT.liveName}’s live flight information${LIVE.data.updated ? ` (updated ${LIVE.data.updated.substr(11, 5)}Z)` : ''}.`);
    else if (live) sys('Real world: today’s flight information could not be loaded here, so the session uses the timetable for this hour.', true);
    else if (mode === 'custom') sys(`${DAYS[day]} ${String(hour).padStart(2,'0')}00Z, custom traffic: ${S.sched.filter(f => f.k === 'ARR').length} arrivals and ${S.sched.filter(f => f.k !== 'ARR').length} departures over the next hour, from ${CUSTOM.src}.`);
    else if (!ex) sys(`${DAYS[day]} ${String(hour).padStart(2,'0')}00Z: ${S.sched.length} flight${S.sched.length === 1 ? '' : 's'} expected for the rest of the day.`);
    if (turbExcess(S.wx) > 0) sys(`Wind exceeds the ${APT.turbName || 'Special Procedures'} turbulence limit: expect windshear on final and go-arounds.`);
    if (!APT.minsOk(S.wx, S.rwy)) sys(APT.minsLong.replace(/\.$/, '') + (APT.rnp && APT.rnpMinsOk(S.wx, S.rwy) ? ': arrivals will ask for an RNP approach.' : ': arrivals will not be able to land.'));
    if (APT.windLimit && windLimit({ perf: { wake: 'M' } }, S.rwy)) sys(`Wind is outside the ${APT.name} limits for runway ${S.rwy}: landings and take-offs are not allowed until it eases.`, true);
    for (const l of wxLines()) sys(l, true);
    emgInit(ex ? 'off' : ($('emgSel') ? $('emgSel').value : 'some'));
    S.rtow = ex ? null : { next: rnd(4, 10)*60 };   // random tows around the apron (sim.js stepRandomTows)
    windInit(ex || live || wxSel.value === 'live' ? 'off' : ($('windSel') ? $('windSel').value : 'some'));
    flowInit(ex ? 'off' : ($('flowSel') ? $('flowSel').value : 'some'));
    if (S.flow.rate) sys(`Area control may stop departures now and then this session (${S.flow.level === 'often' ? 'often' : 'occasionally'}): take-offs are refused until the stop ends, so hold them, or vacate the runway (VAC) and taxi back later.`);
    if (S.emg.rate) sys(`Emergencies are ${S.emg.level === 'often' ? 'frequent' : 'occasional'} this session: expect MAYDAYs, medical diversions, bird strikes and runway closures.`);
    step(0.01); setView(ex && (ex.sched[0] || ex.heli[0]).k === 'DEP' ? 'gnd' : 'app');
    emit('start', mode);
  } else { nextAtis(); sys(`Weather updated: ${S.wx.raw}. Information ${phonetic(S.atis)}.`); if (newRwy !== S.rwy) sys(`Wind now favours runway ${newRwy}${RF ? ' for landing' : ''}.`); if (RF && RF.dep !== depRw()) sys(`Wind now favours departures from runway ${RF.dep}.`); }
  $('setup').hidden = true; S.paused = false; $('tgPause').textContent = 'Pause';
  renderAtis(); renderSel(); renderStrips(true);
}
// Real world sessions load today's flights (and the live METAR) before the position opens
$('startBtn').onclick = async () => {
  const mode = $('trafficSel').value;
  const liveTraffic = /^live/.test(mode) && !S.running, liveWeather = wxSel.value === 'live' && !S.running;
  if (liveTraffic || liveWeather) {
    const bt = $('startBtn'), txt = bt.textContent; bt.disabled = true; bt.textContent = liveTraffic ? 'Loading today’s flights…' : 'Fetching the live METAR…';
    try {
      if (liveTraffic) { await liveLoad(true); LIVE.session = liveSession(Date.now(), mode); }
      if (!liveBox.checked) { liveBox.checked = true; setLive(true); }
      const m = await fetchMetar();
      if (m) { $('wxPaste').value = m; liveLast = m; }
      else if (liveWeather && !$('wxPaste').value.trim()) sys('Live weather is unavailable on this page, so the session uses fair weather.', true);
    } finally { bt.disabled = false; bt.textContent = txt; }
  }
  start();
};
$('newBtn').onclick = () => { S.running = false; resetSession(); openSetup(); renderAtis(); renderSel(); renderStrips(true); };

// the flight panel and strips redraw twice a second; a redraw between finger-down and finger-up replaces the button being
// pressed, so the tap never lands (or lands on whatever now sits there). Leave them alone while a finger is on them.
let uiHold = 0;
for (const id of ['sel', 'strips']) { const n = $(id); if (n) n.addEventListener('pointerdown', () => { uiHold = performance.now() + 2500; }, true); }
for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, () => { if (uiHold > performance.now()) uiHold = performance.now() + 250; }, true);
let selStamp = 0;   // when a flight was last picked: a Remove tap right after is almost certainly the same touch
let last = performance.now(), uiT = 0;
function frame(now){
  const dtr = Math.min(0.25, (now - last)/1000); last = now;
  if (window.mpFrame) mpFrame(dtr);
  if (S.running && !S.paused && !(window.cwLoading && cwLoading.active()) && !(window.MP && MP.role === 'guest')) { let t = dtr*S.speed; while (t > 0) { const h = Math.min(0.2, t); step(h); t -= h; } }
  uiT += dtr; if (typeof careerTick === 'function') careerTick(dtr);
  if (document.body.dataset.route === 'sim') {
    if (uiT > 0.5) { uiT = 0; const held = performance.now() < uiHold; if (!held) renderStrips(); renderScore(); if (S.sel && !held) { const a = document.activeElement; if (!(a && a.closest && a.closest('#sel'))) renderSel(); } emit('tick'); }
    if (cv.clientWidth && (Math.abs(cv.clientWidth - W) > 1 || Math.abs(cv.clientHeight - H) > 1)) resize();
    draw();
  }
  requestAnimationFrame(frame);
}
window.__S = S; window.__cmd = command; window.__step = step; window.__start = start;

// ═════════════════ the operations console: system bar, menu, runway status, map tools ═════════════════
// the system bar: ATIS letter, wind, QNH, visibility and the runways in use, the UTC clock; click it for the full ATIS
function renderSysbar(d){
  const c = $('sbClock'); if (!c) return;
  // the airport's local time beside Zulu
  const t = d.toISOString().substr(11, 8), lt = new Date(d.getTime() + tzOffH(d.getTime())*3600e3).toISOString().substr(11, 5);
  c.innerHTML = `<span class="ck"><i>LOCAL</i><b>${lt}</b></span><span class="ck z"><i>ZULU</i><b>${t.slice(0, 5)}<span class="sb-s">${t.slice(5)}</span></b></span>`;
  const w = S.wx, dep = typeof depRw === 'function' ? depRw() : S.rwy, warn = !!(S.emg && (S.emg.rwyBlock || S.emg.ws));
  const rvr = S.rvr ? S.rvr.tdz : null, land = APT.appRwys ? APT.appRwys() : [S.rwy], deps = APT.depRwys ? APT.depRwys() : [dep];
  const sig = [S.atis, w.raw, S.rwy, dep, land, deps, S.atisAlert, warn, rvr, S.lvpOn].join('|');
  const a = $('sbAtis');
  if (a.dataset.sig !== sig) { a.dataset.sig = sig;
    const cell = (l, v) => `<span class="sb-c"><i>${l}</i>${v}</span>`;
    a.innerHTML = `<span class="sb-l">${S.atis}</span>${cell('WIND', `${w.vrb ? 'VRB' : hdg3(w.dir)}/${w.spd}${w.gust ? 'G' + w.gust : ''}`)}${cell(APT.inHg ? 'ALT' : 'QNH', APT.inHg ? w.inhg.toFixed(2) : w.qnh)}${rvr ? cell('RVR', rvr) : cell('VIS', w.vis >= 9999 ? '10K+' : w.vis)}${S.lvpOn ? cell('LVP', 'ON') : ''}${land.length > 2 ? cell('ARR', land.join(' ')) + cell('DEP', deps.join(' ')) : cell(dep === S.rwy ? 'RWY' : 'ARR · DEP', dep === S.rwy ? S.rwy : S.rwy + ' · ' + dep)}${S.atisAlert || warn ? `<span class="sb-dot ${S.atisAlert ? 'flash' : ''}" title="${S.atisAlert ? 'The ATIS has changed' : 'Runway closure or windshear: see the ATIS panel'}"></span>` : ''}`;
    a.classList.toggle('alert', !!S.atisAlert); }
  if (APT.xing) { // Gibraltar: the road across the runway, open or shut from the bar
    let rb = $('sbRoad'); if (!rb) { rb = document.createElement('button'); rb.type = 'button'; rb.id = 'sbRoad'; rb.className = 'sb-road'; rb.title = 'Winston Churchill Avenue: open or close the road'; rb.onclick = () => { const x = $('xBtn'); if (x) x.click(); }; a.after(rb); $('sysbar').classList.add('has-road'); }
    const X = S.xing, txt = `ROAD ${X.st}${X.st === 'CLOSING' ? ' ' + Math.max(0, Math.ceil(X.t - S.t)) + 's' : ''}`;
    if (rb.textContent !== txt) rb.textContent = txt; rb.className = 'sb-road st-' + X.st; }
  renderPills();
}
// runway status over the map: each runway in use, clear or who is on it
function renderPills(){
  const el = $('rwyPills'); if (!el) return;
  const dep = typeof depRw === 'function' ? depRw() : S.rwy, multi = APT.activeRwys && [...new Set(APT.activeRwys())],
    ends = multi && multi.length > 1 ? multi : dep === S.rwy ? [S.rwy] : [S.rwy, dep];
  const html = ends.map(r => {
    const occ = S.acs.find(o => onRunway(o, r)), shut = S.emg && S.emg.rwyBlock && typeof blockRw === 'function' && blockRw() === r;
    const lbl = ends.length === 1 || multi ? r : r === S.rwy ? r + ' ARR' : r + ' DEP';
    // departure spacing: seconds before the next take-off may start its roll on this runway's pavement
    const tc = !shut && S.running && typeof toCountdowns === 'function' ? toCountdowns().find(k => k.id === rwyOf(r).id && (k.rw === r || multi)) : null,
      cd = tc && tc.left > 0 ? ` · <b class="rpcd" title="Seconds before the next departure may start its roll${tc.why ? ' (' + esc(tc.why) + ')' : ''}">DEP ${Math.ceil(tc.left)}s</b>` : '';
    return `<span class="rp ${shut ? 'shut' : occ ? 'occ' : 'clr'}"><i></i>${lbl} · ${shut ? 'CLOSED' : occ ? 'OCCUPIED ' + esc(occ.cs) : 'CLEAR'}${cd}</span>`;
  }).join('');
  if (el.innerHTML !== html) el.innerHTML = html;
}
{ // the menu: session, voice, the map's day or night colours, full screen and feedback
  const btn = $('tgMenu'), pop = $('menuPop');
  if (btn && pop) {
    const set = open => { pop.hidden = !open; btn.setAttribute('aria-expanded', String(open)); btn.classList.toggle('on', open); };
    btn.onclick = e => { e.stopPropagation(); set(pop.hidden); };
    pop.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.click) $(b.dataset.click).click(); if (!b.closest('.seg')) set(false); });
    document.addEventListener('pointerdown', e => { if (!pop.hidden && !pop.contains(e.target) && e.target !== btn && !btn.contains(e.target)) set(false); });
  }
  // the ATIS block opens the full ATIS: a panel under the bar on a computer, the ATIS tab on a phone
  const at = $('sbAtis'), app = document.querySelector('.app');
  if (at && app) {
    at.onclick = e => { e.stopPropagation();
      if (phoneMQ.matches) { setMTab(app.dataset.mtab === 'atis' && sheetMQ.matches ? 'map' : 'atis'); return; }
      const open = !app.classList.contains('atis-open'); app.classList.toggle('atis-open', open); at.setAttribute('aria-expanded', String(open)); };
    document.addEventListener('pointerdown', e => { if (!app.classList.contains('atis-open')) return; const p = $('atis');
      if (p.contains(e.target) || at.contains(e.target) || (e.target.closest && e.target.closest('.atis-pop'))) return;
      app.classList.remove('atis-open'); at.setAttribute('aria-expanded', 'false'); });
  }
  // map tools: zoom about the middle of the map, and back to the selected flight
  const zoom = f => { V.scale = clamp(V.scale*f, 0.2, 12000); viewOff(); };
  if ($('mrIn')) $('mrIn').onclick = () => zoom(1.5);
  if ($('mrOut')) $('mrOut').onclick = () => zoom(1/1.5);
  if ($('mrCtr')) $('mrCtr').onclick = () => { if (S.sel && S.acs.includes(S.sel)) centreOn(S.sel); };
  // the command bar's height, so the flight card never runs under it
  const bot = () => { const b = document.querySelector('.tabbed > .bottom'); if (b && app) app.style.setProperty('--bot', b.offsetHeight + 'px'); };
  window.addEventListener('resize', bot); requestAnimationFrame(bot);
}
