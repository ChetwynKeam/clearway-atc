// ═════════════════════════ Bergen Flesland (ENBR) airport profile for the engine ═════════════════════════
// Builds every global the engine reads from the chart data in enbr.js (ENBR) and the charted aerodrome in enbr-ground.js (metres east and
// north of the ARP). One runway, 17/35, with everything east of it: taxiway Yankee beside it, then Whiskey, the terminal and the aprons.
// Arrivals fly point merge arcs. The helicopters (heli.js, set up in HELI_CFG) land and take off on four marked spots of Yankee.
Object.assign(TYPES, ENBR.TYPES);
const LL = p => xy(p[0], p[1]);
const G = ENBR_GROUND;
const EN = (e, n) => [e*M2NM, n*M2NM];                     // metres east and north of the ARP (the map origin) → NM

// ═════════════════════════ runway ═════════════════════════
// a frame along the runway: m from the 17 end, off to the left (east)
function rwyFrame(r){
  const a = EN(...r.a), b = EN(...r.b), L = dist(...a, ...b), RU = [(b[0]-a[0])/L, (b[1]-a[1])/L], RN = [-RU[1], RU[0]];
  const rm = (m, off=0) => [a[0] + (RU[0]*m + RN[0]*off)*M2NM, a[1] + (RU[1]*m + RN[1]*off)*M2NM];
  const mOf = p => ((p[0]-a[0])*RU[0] + (p[1]-a[1])*RU[1])/M2NM, offOf = p => ((p[0]-a[0])*RN[0] + (p[1]-a[1])*RN[1])/M2NM;
  const len = r.len, TURN_W = [[30, 0]], TURN_E = [[len - 30, 0]];
  return { id: r.id, lo: r.lo, hi: r.hi, len, thr: r.thr, elev: r.elev, rm, mOf, offOf, RU, TURN_W, TURN_E, TURN_END: { W: 30, E: len - 30 },
    roll: [60, len - 60], ends: true, width: 45 };
}
const RWY_LIST = [rwyFrame(G.runways[0])];
const R0 = RWY_LIST[0];
const rm = R0.rm, mOf = R0.mOf, offOf = R0.offOf, RU = R0.RU;
const RWY_M = R0.len, THR_LO_M = R0.thr['17'], THR_HI_M = R0.thr['35'];
const RW_LO = '17', RW_HI = '35';
const THR = { '17': rm(THR_LO_M, 0), '35': rm(THR_HI_M, 0) };
const CRS = { '17': brg(...rm(0), ...rm(RWY_M)) }; CRS['35'] = norm(CRS['17'] + 180);
const THR_ELEV = { ...R0.elev };
const T_LO = THR[RW_LO], T_HI = THR[RW_HI], CRS_LO = CRS[RW_LO], CRS_HI = CRS[RW_HI];
const crsOf = rw => CRS[rw] ?? CRS_HI;
const ELEV = ENBR.elev;
const ARP = LL(ENBR.arp);
// no road crossing, no border fence, no rock
const XING_M = -1e9, XING_SKEW = 0, XING_HW = 0, xingM = o => XING_M;
const FRONTIER = [], R164 = [], ROCK = [], ROCK_TOP = [0, 0];
const TURN_W = R0.TURN_W, TURN_E = R0.TURN_E, TURN_END = R0.TURN_END, TURN_PAD = {};

// ═════════════════════════ taxiways, holding points, stands (enbr-ground.js) ═════════════════════════
const inF0 = (e, n) => { const p = EN(e, n); return [mOf(p), offOf(p)]; };
for (const [id, e, n] of G.nodes) gn(id, ...inF0(e, n));
for (const [id, e, n] of G.rnodes) gn(id, ...inF0(e, n));
for (const [a, b, tw, mid] of G.edges) chain(a, mid.map(([e, n]) => inF0(e, n)), b, tw);
const HOLDS = {}, FIL = {};
for (const [k, [node, rwy, on, m, off, dirs, end, tw]] of Object.entries(G.holds)) {
  HOLDS[k] = { node, rwy, on, m, off, dirs: dirs.split(',').filter(Boolean), end: end || null, ref: k.replace(/~\d+$/, ''), tw };
  chain(rwy, G.hlink[k] || [], node, HOLDS[k].ref);             // hlink is already runway-frame m/off
  // the centreline-to-taxiway line, for the directions it turns off (W: rolling towards 35's end, so turning off 17 and lining up for 35;
  // E: the other way)
  const dd = HOLDS[k].dirs;
  FIL[k] = { W: dd.includes('17') ? G.fil[k] : [], E: dd.includes('35') ? G.fil[k] : [] };
}
// the runway-holding positions: a path point there stops the aircraft until cleared onto or across the runway
for (const [id, rid] of Object.entries(G.hs)) if (GN[id]) GN[id].p.hs = rid;
// stands (AD 2 ENBR 2-2, at their published coordinates): 1L, 1R and 2 to 11 on the southern apron, 15 to 32 round the terminal's two
// piers, 41 to 48 on the northern apron. 2 and 11 are taxied out of forwards. 1L, 1R and 91 to 94 are also where aircraft are de-iced
const STANDS = G.gates.map(([id, term, [e, n], node, hdg, line]) => { const p = EN(e, n);
  return { id, term, p, m: mOf(p), off: offOf(p), node, area: 'civil', occ: null, noLead: !line, h0: hdg, dash: null, breaks: G.breaks[id] || null,
    line: line ? line.map(([e, n]) => EN(e, n)) : null, maxSpan: ENBR.STAND_SPAN[id] ?? 36, vacant: ENBR.STAND_VACANT[id] || null }; });
for (const [c, hs] of Object.entries(ENBR.STAND_VACANT)) for (const h of hs) { const o = STANDS.find(s => s.id === h); if (o) o.vacant = [...(o.vacant || []), c]; }
STANDS.forEach(s => { s.lp = GN[s.node].p; s.hdg = s.h0 ?? brg(...s.lp, ...s.p); });
// the published coordinate is where the nose stops: the stand's point is the aircraft's middle, set back along its line
standsNoseToMiddle({ same: (a, b) => (a.vacant || []).includes(b.id) });
// shared graph repairs (core), as at Aberdeen
joinGaps();   // (no tFillets: every painted curve is in the ground data)
 kinkLinks(); smoothKinks(); roundBends([...G.ihps.map(h => h[1]), ...Object.values(G.bays)]);
for (const s of STANDS) if (s.line) s.line[0] = s.lp;
// the ways out of 2 and 11: the charted curve from the stop, round onto the taxiway beyond
for (const [id, L] of Object.entries(G.outs)) { const s = STANDS.find(x => x.id === id), pts = L.map(([e, n]) => EN(e, n)), end = pts[pts.length-1], fin = brg(...pts[pts.length-4], ...end); if (!s) continue;
  s.outLine = pts;
  const node = Object.keys(GN).filter(i => i[0] !== 'R' && GN[i].adj.length > 1 && dist(...GN[i].p, ...end) < 45*M2NM && (dist(...GN[i].p, ...end) < 1*M2NM || Math.abs(angDiff(fin, brg(...end, ...GN[i].p))) < 60)).sort((a, b) => dist(...GN[a].p, ...end) - dist(...GN[b].p, ...end))[0];
  if (node) s.out = { node, pts: [s.p, ...pts, ...(dist(...GN[node].p, ...end) > 1*M2NM ? [GN[node].p] : [])] }; }
const APRONS = G.aprons.map(r => r.map(([e, n]) => inF0(e, n)));
R0.side = 1;                                               // everything is east of the runway
const TERM_NAME = { T: 'Terminal', S: 'South apron', N: 'North apron' };
// taxiway names: letters spoken one by one, digits as numbers; holding points without the ~n suffix. An intermediate holding point is
// named by its taxiway and the one it is short of (Y/A4: "Yankee short of Alfa 4")
const NATO = { A: 'Alfa', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo', F: 'Foxtrot', G: 'Golf', H: 'Hotel', J: 'Juliett', K: 'Kilo', L: 'Lima', M: 'Mike',
  N: 'November', P: 'Papa', Q: 'Quebec', R: 'Romeo', S: 'Sierra', T: 'Tango', U: 'Uniform', V: 'Victor', W: 'Whiskey', X: 'X-ray', Y: 'Yankee', Z: 'Zulu' };
const twyWords = t => { const w = x => x === 'APRON' ? 'the apron' : (x.match(/[A-Z]|\d+/g) || [x]).map(c => NATO[c] || c).join(' '); return t.replace(/~\d+$/, '').split('/').map(w).join(' short of '); };
const PHON = {};
for (const e of GE) if (e.tw && e.tw !== 'APRON' && !PHON[e.tw]) PHON[e.tw] = twyWords(e.tw);
for (const k of Object.keys(HOLDS)) PHON[k] = twyWords(k);
for (const [id] of G.ihps) PHON[id] = twyWords(id);
PHON.APRON = 'the apron';

// departure entries: A1 for the full length of 17, A9 for 35. A turboprop is offered the next one along, A2 (2,565 m) or A8 (2,525 m); the
// others with declared distances (AD 2.13: A3 to A6, A7 to A4) can be asked for
const endHolds = rw => Object.keys(HOLDS).filter(k => HOLDS[k].end === rw);
const ISX = { '17': ['A2', 'A3', 'A4', 'A5', 'A6'], '35': ['A8', 'A7', 'A6', 'A5', 'A4'] };
const ISX_M = { '17': { A1: 2826, A2: 2565, A3: 2120, A4: 1749, A5: 1378, A6: 847 }, '35': { A9: 2795, A8: 2525, A7: 2088, A6: 1807, A5: 1276, A4: 906 } };
const isTurboprop = ac => !!ac && !!ac.perf && (ac.perf.shape === 'prop' || ac.perf.wake === 'L');
const routeLen = (from, to) => { const r = route(from, to); return r ? pathLen(r.nodes) : Infinity; };
const holdKey = ref => Object.keys(HOLDS).find(k => HOLDS[k].ref === ref);
// AD 2.20: with the RVR below 400 m only A1 is used to enter runway 17, and only A9 to leave it
const lowVis = () => S.wx.vis < 400;
function depHold(ac){ const rw = depRw(); return isTurboprop(ac) && !lowVis() ? ISX[rw][0] : endHolds(rw)[0]; }
// exits for the landing runway, in the order met. Each Alfa taxiway curves off both ways, so both directions have all of them
const RWYS_BY_END = rw => R0;
function exitsFor(rw){
  const R = R0, up = rw === R.lo, thr = R.thr[rw], seen = new Set();
  return Object.keys(HOLDS).filter(k => { const H = HOLDS[k], f = G.fil[k]; if (!H.dirs.includes(rw) || !(up ? H.m > thr + 700 : H.m < thr - 700)) return false;
    return !f.length || (up ? f[0][0] <= f[f.length-1][0] + 45 : f[0][0] >= f[f.length-1][0] - 45) && !(H.ref === 'A8' && up && f[0][0] > f[f.length-1][0]); })
    .sort((x, y) => (HOLDS[x].m - HOLDS[y].m)*(up ? 1 : -1)).filter(k => !seen.has(HOLDS[k].ref) && seen.add(HOLDS[k].ref));
}
// a name the controller says ("VAC A5") to the exit of that taxiway ahead, the one of its two curves that turns off this way
function exitFor(ac, name){
  const rw = ac.app || S.rwy, n = String(name).replace(/~\d+$/, ''), ks = exitsFor(rw);
  return ks.find(k => HOLDS[k].ref === n) || (HOLDS[name] ? name : null);
}
// ═════════════════════════ aerodrome drawing ═════════════════════════
// taxiways 23 m (AD 2.8)
const AD_SITE = { pave: { w: 23, by: {} }, turnIns: false, aprons: APRONS, roads: [], buildings: [], twyExtra: [], shoulder: [0, RWY_M], serviceRoad: false, paag: [], floods: [], twyLabels: [], hotspots: [], labels: [] };
// hot spots (AD 2 ENBR 2-1), where the helicopters come out to A5 and A6
const HOTSPOTS = [['HS', 'A5'], ['HS', 'A6']].map(([t, k]) => [t, GN[HOLDS[k].node].p]);
const TERM_LABELS = (() => { const by = {}; for (const s of STANDS) (by[s.term] ||= []).push(s.p); return Object.entries(by).map(([t, ps]) => [TERM_NAME[t].toUpperCase(), ps.reduce((a, p) => [a[0] + p[0]/ps.length, a[1] + p[1]/ps.length], [0, 0])]); })();
const DEICE_PADS = Object.entries(G.bays).map(([id, node]) => ({ id, node }));
// the lead-on and lead-off lines in map coordinates, worked out once (one per distinct curve)
let LEADS = null;
const leadPts = () => LEADS || (LEADS = (() => { const seen = new Set(), out = [];
  for (const k in G.fil) { const f = G.fil[k], key = JSON.stringify(f); if (!f.length || seen.has(key)) continue; seen.add(key); out.push(leadLine(f).map(p => R0.rm(...p))); }
  return out; })());
function drawEnbr(){
  const sc = V.scale, mpx = sc/1852, IMG = mapImagery();
  const P2 = p => [sx(p[0]), sy(p[1])];
  const pathP = (pts, close = true) => { cx.beginPath(); pts.forEach((p, i) => cx[i ? 'lineTo' : 'moveTo'](...P2(p))); if (close) cx.closePath(); };
  const lw = m => Math.max(1, m*mpx);
  const R = R0, rwyPoly = w => [R.rm(0, -w/2), R.rm(R.len, -w/2), R.rm(R.len, w/2), R.rm(0, w/2)];
  if (sc <= 70) { cx.fillStyle = rgba('rwyOut', .9); pathP(rwyPoly(Math.max(R.width, 2.2/mpx))); cx.fill(); return; }
  cx.lineJoin = 'round'; cx.lineCap = 'round';
  const REAL = drawSurface();   // the real ground from aerial photos (surface.js); plain pavement until it has loaded
  if (REAL) {
    // nothing to pave
  } else if (!IMG) {
    cx.fillStyle = C.concrete; for (const a of APRONS) { pathP(a.map(([m, o]) => rm(m, o))); cx.fill(); }
    cx.strokeStyle = C.asphalt;
    for (const e of GE) { if (e.tw === 'APRON' && !apronLink(e)) continue; cx.lineWidth = lw(paveWidth(e.tw)); pathP([GN[e.a].p, GN[e.b].p], false); cx.stroke(); }
    for (const k in G.fil) { cx.lineWidth = lw(23); pathP(G.fil[k].map(([m, o]) => R.rm(m, o)), false); cx.stroke(); }
  } else {
    const lines = GE.filter(e => e.tw !== 'APRON').map(e => ({ pts: [P2(GN[e.a].p), P2(GN[e.b].p)], w: paveWidth(e.tw) }));
    for (const k in G.fil) lines.push({ pts: G.fil[k].map(([m, o]) => P2(R.rm(m, o))), w: paveWidth() });
    drawPavement(lines, G.buildings.map(b => b.pts.map(([e, n]) => P2(EN(e, n)))), mpx);
  }
  if (typeof __heli !== 'undefined') __heli.paintRunways();
  if (!REAL) { cx.fillStyle = C.rwy; pathP(rwyPoly(R.width)); cx.fill(); }
  if (!IMG) { cx.fillStyle = C.bld; cx.strokeStyle = C.bldEdge; cx.lineWidth = 1; for (const b of G.buildings) { pathP(b.pts.map(([e, n]) => EN(e, n))); cx.fill(); cx.stroke(); } }
  if (sc > 150) {
    cx.fillStyle = C.paint; cx.strokeStyle = C.paint;
    const hw = R.width/2 - 1.5, quad = (m1, o1, m2, o2) => { pathP([R.rm(m1, o1), R.rm(m2, o1), R.rm(m2, o2), R.rm(m1, o2)]); cx.fill(); };
    cx.lineWidth = lw(0.9); pathP([R.rm(0, hw), R.rm(R.len, hw)], false); cx.stroke(); pathP([R.rm(0, -hw), R.rm(R.len, -hw)], false); cx.stroke();
    cx.setLineDash([30*mpx, 20*mpx]); pathP([R.rm(R.thr[R.lo] + 100, 0), R.rm(R.thr[R.hi] - 100, 0)], false); cx.stroke(); cx.setLineDash([]);
    // ICAO Annex 14: threshold stripes (12 on a 45 m runway), aiming point at 400 m, touchdown zone bars to 900 m
    // arrows and a transverse bar before each displaced threshold
    for (const [m0, dir] of [[R.thr[R.lo], 1], [R.thr[R.hi], -1]]) {
      quad(m0, -hw, m0 + dir*3, hw);
      for (let i = 0; i < 6; i++) for (const k of [-1, 1]) { const o = k*(3 + i*(hw - 3)/6); quad(m0 + dir*6, o, m0 + dir*36, o + k*1.8); }
      for (const k of [-1, 1]) quad(m0 + dir*400, k*9, m0 + dir*460, k*19);
      for (const [d, n] of [[150, 3], [300, 3], [600, 2], [750, 2], [900, 1]]) for (const k of [-1, 1]) for (let j = 0; j < n; j++) {
        const o = k*(9 + j*3.3); quad(m0 + dir*d, o, m0 + dir*(d + 22.5), o + k*1.8);
      }
      const pre = dir > 0 ? m0 : R.len - m0;
      if (pre > 60) {
        cx.lineWidth = lw(0.9);
        for (let d = 30; d < pre - 15; d += 60) { const m = m0 - dir*d; pathP([R.rm(m - dir*18, 0), R.rm(m, 0)], false); cx.stroke(); pathP([R.rm(m - dir*8, -3), R.rm(m, 0), R.rm(m - dir*8, 3)], false); cx.stroke(); }
        for (const k of [-1, 1]) { const m = m0 - dir*8; pathP([R.rm(m - dir*10, k*8), R.rm(m, k*12), R.rm(m - dir*10, k*16)], false); cx.stroke(); }
      }
    }
    for (const [rw, m0] of [[R.lo, R.thr[R.lo] + 60], [R.hi, R.thr[R.hi] - 60]]) drawRwyDesignator(...P2(R.rm(m0, 0)), rw, crsOf(rw), Math.max(9, 16*mpx));
    // lead-on and lead-off lines, beside the runway centreline and out to each holding position
    { const leads = leadPts().map(l => l.map(p => P2(p))); groundLines(lw(0.35), () => leads.forEach(strokeSmooth)); }
    paintEdgeLines(lw(0.35));
    drawHoldBars();
    // (the intermediate holding points' dashed lines are painted with their signs, drawGroundSigns)
    { cx.save(); cx.lineCap = 'butt';
      // the two no-entry bars across Yankee
      cx.strokeStyle = 'rgba(205,45,45,.95)'; cx.setLineDash([]); cx.lineWidth = Math.max(1.4, 0.9*mpx); const u = crsOf('17') + 90;
      for (const [e, n] of G.noEntry) { const p = EN(e, n); pathP([add(p, u, -10*M2NM), add(p, u, 10*M2NM)], false); cx.stroke(); }
      cx.restore(); }
    // the stands' lead-in lines, the ways out of 2 and 11, and the de-icing positions' lines
    paintStandLeads(lw(0.3));
    groundLines(lw(0.3), () => { for (const s of STANDS) if (s.outLine) { pathP(s.outLine, false); cx.stroke(); } for (const l of G.paint) { pathP(l.map(([e, n]) => EN(e, n)), false); cx.stroke(); } });
    cx.save(); if (IMG) clipOut(G.buildings.map(b => b.pts.map(([e, n]) => P2(EN(e, n))))); drawStandDetail(null, null, mpx, false); cx.restore();   // stand paint stops at the terminal walls
    if (sc > 700) { cx.save(); cx.font = `700 ${Math.max(9, Math.min(15, 6*mpx))}px ${FONT_L}`; cx.textAlign = 'center'; cx.fillStyle = C.name === 'dark' ? 'rgba(130,185,255,.95)' : '#1d5fae';
      for (const d of DEICE_PADS) { const [X, Y] = P2(add(GN[d.node].p, 80, 14*M2NM)); cx.fillText(d.id, X, Y + 4); } cx.restore(); }
    drawGroundSigns();
    cx.font = `600 11px ${FONT_L}`;
    for (const [t, p] of HOTSPOTS) { const [X, Y] = P2(p); cx.strokeStyle = rgba('hot', .85); cx.lineWidth = 1.2; cx.beginPath(); cx.arc(X, Y, 40*mpx + 6, 0, 7); cx.stroke(); cx.fillStyle = rgba('hot', .95); cx.fillText(t, X - 40*mpx - 26, Y - 12); }
  }
}
// lights and apron names: drawn every frame over the airfield layer (in the dark theme the lights add their glow to
// what is under them, so they can't go in the layer)
function drawEnbrTop(){
  const sc = V.scale, mpx = sc/1852, IMG = mapImagery();
  const P2 = p => [sx(p[0]), sy(p[1])];
  const R = R0;
  if (sc > 110) {
    cx.save(); cx.globalCompositeOperation = C.glow;
    const r = Math.max(1.1, 0.9*mpx), glow = (p, col) => { const [X, Y] = P2(p); cx.fillStyle = col; cx.beginPath(); cx.arc(X, Y, r, 0, 7); cx.fill(); };
    const hw = R.width/2 + 0.5;
    for (let m = 0; m <= R.len; m += 60) { glow(R.rm(m, hw), 'rgba(255,244,214,.75)'); glow(R.rm(m, -hw), 'rgba(255,244,214,.75)'); }
    for (let o = -hw + 1; o <= hw - 1; o += 4) { glow(R.rm(R.thr[R.lo], o), 'rgba(90,255,140,.9)'); glow(R.rm(R.thr[R.hi], o), 'rgba(90,255,140,.9)'); }
    cx.restore();
  }
  if (sc > 180 && sc < 2400) {
    cx.font = `600 12px ${FONT_L}`;
    if (IMG) { cx.fillStyle = C.name === 'dark' ? 'rgba(235,242,245,.92)' : '#fff'; cx.strokeStyle = 'rgba(0,0,0,.6)'; cx.lineWidth = 3; cx.lineJoin = 'round'; } else cx.fillStyle = rgba('lab', .72);
    for (const [t, p] of TERM_LABELS) { const [X, Y] = P2(p); if (IMG) cx.strokeText(t, X, Y); cx.fillText(t, X, Y); }
  }
}

// ═════════════════════════ fixes, STARs, SIDs ═════════════════════════
const DIR = ENBR.DIR, GATES = Object.keys(DIR), LAND_RWYS = ['17', '35'];
const starOf = (g, rw) => ENBR.STARS[rw][DIR[g].entry];
const MERGE_FIXES = LAND_RWYS.flatMap(r => Object.values(ENBR.MERGE[r]));
const mergeOf = (g, rw) => ENBR.MERGE[rw][ENBR.EAST.includes(DIR[g].entry) ? 'E' : 'W'];
// the STARs' first fixes, the holds, the merge points and the SIDs' ends by name; the rest small, the numbered ones hidden
const BIG_FIX = new Set([...Object.keys(ENBR.STARS['17']), ...Object.keys(ENBR.SIDS), ...MERGE_FIXES, ...LAND_RWYS.flatMap(r => Object.values(ENBR.HOLDS_AIR[r]).map(h => h[0]))]);
for (const [id, p] of Object.entries(ENBR.FIX)) if (!ENBR.NAV[id]) { wp(id, p[0], p[1], BIG_FIX.has(id) ? {} : { minor: true }); if (/\d/.test(id)) WP[id].hide = true; }
for (const [id, n] of Object.entries(ENBR.NAV)) wp(id, ...n.p, { note: `${n.name} ${n.freq}` });
const RADAR_REF = ARP;
// the way back after a go-around (hidden): abeam the landing threshold, 5.5 NM to the west
for (const rw of LAND_RWYS) WP['DW' + rw] = { id: 'DW' + rw, p: add(THR[rw], CRS['35'] - 90, 5.5), hide: true, note: 'downwind' };
// the route to the intermediate fix: the STAR round its arc to the end, the merge point, then the ILS. Left alone an arrival flies the whole
// arc; "DCT NEPAM" (or GILVA, RIVIP, GODID) cuts it short
const ARR_ROUTE = Object.fromEntries(GATES.map(g => [g, Object.fromEntries(LAND_RWYS.map(rw => [rw, [...starOf(g, rw).pts.map(p => p[0]), mergeOf(g, rw), ENBR.ILS[rw].ifx]]))]));
// each hold on its STAR, flown inbound along it
for (const rw of LAND_RWYS) for (const [e, [f, min]] of Object.entries(ENBR.HOLDS_AIR[rw])) { if (WP[f].hold) continue;
  const p = ENBR.STARS[rw][e].pts.map(q => q[0]), i = p.indexOf(f), a = i ? WP[p[i-1]].p : WP[f].p, b = i ? WP[f].p : WP[p[1]].p; WP[f].hold = { inb: Math.round(brg(...a, ...b)), min, left: false }; }
const ENTRY = Object.fromEntries(GATES.map(g => [g, WP[DIR[g].entry].p]));
const ENTRY_ALT = Object.fromEntries(GATES.map(g => [g, DIR[g].alt]));
const PRE_ALT = Object.fromEntries(GATES.map(g => [g, DIR[g].alt + 9000]));
const HOLD_AT = {};
for (const g of GATES) Object.defineProperty(HOLD_AT, g, { enumerable: true, get: () => ENBR.HOLDS_AIR[S.rwy === '35' ? '35' : '17'][DIR[g].entry][0] });
// the levels on the way in: the STARs', the arcs', 4,000 ft at the merge points and 3,000 ft at the intermediate fix
const ARR_ALT = (() => { const m = {}; for (const rw of LAND_RWYS) { for (const s of Object.values(ENBR.STARS[rw])) for (const [id, a] of s.pts) if (a && m[id] == null) m[id] = a; m[ENBR.ILS[rw].ifx] = ENBR.ILS[rw].ifAlt; }
  for (const f of MERGE_FIXES) m[f] = 4000; return m; })();
// point merge: an arrival with an arc fix still ahead keeps the arc's level (the AI's floor), 5,000 ft on the western arcs and 7,000 ft on
// the eastern ones, until it is sent direct to the merge point
const ARC_AT = {};
for (const rw of LAND_RWYS) for (const s of Object.values(ENBR.STARS[rw])) for (const [id, a] of s.pts.slice(-5)) if (a === (ENBR.EAST.some(e => ENBR.STARS[rw][e] === s) ? 7000 : 5000)) ARC_AT[id] = a;
const arcFloor = ac => { if (ac.kind !== 'ARR' || ac.app || ac.emerg || ac.state === 'MISSED') return 0; let f = 0; for (const id of ac.route || []) if (ARC_AT[id]) f = Math.max(f, ARC_AT[id]); return f; };

// ── ILS approaches: level at 3,000 ft to the 3° glidepath. An arrival that sees nothing at the decision height, or is not cleared to land in
// time, goes around
const FINAL = {};
for (const [rw, I] of Object.entries(ENBR.ILS)) {
  const thr = THR[rw], out = norm(crsOf(rw) + 180), dIF = dist(...thr, ...WP[I.ifx].p), dFAF = dist(...thr, ...WP[I.faf].p), elev = THR_ELEV[rw];
  const F = { pts: [add(thr, out, dIF + 3), add(thr, out, dIF), thr], alts: [I.ifAlt, I.ifAlt, elev + 50], elev, entry: I.ifx, entryName: I.ifx, name: 'ILS ' + rw, alt: I.ifAlt,
    decName: I.faf, decNM: dFAF + 0.2, decMin: 3, minAlt: 1200, minText: '1,200 ft', mins: I.mins, minRate: 300, missed: I.missed.slice(), missAlt: I.missAlt,
    phrase: r => `cleared ILS approach runway ${r}`, read: r => `cleared ILS ${r}`,
    decCall: r => `${APT.tower[0]}, ${I.faf}, ILS runway ${r}`, decNeed: `Inbound past ${I.faf}, needs landing clearance`, decFail: 'not visual at the decision height' };
  F.cum = new Array(F.pts.length).fill(0); for (let i = F.pts.length - 2; i >= 0; i--) F.cum[i] = F.cum[i+1] + dist(...F.pts[i], ...F.pts[i+1]);
  F.prof = [[0, elev + 50], [(I.ifAlt - elev - 50)/318, I.ifAlt], [F.cum[0] + 1, I.ifAlt]];      // 3° = 318 ft per NM
  FINAL[rw] = F;
}

// ── departures: the RNAV SIDs, straight ahead to UNPUT or ADIDO and climb to 6,000 ft
const SID_SAY = { BEGOD: 'Begod', EPOTU: 'Epotu', GOKAB: 'Gokab', INTUM: 'Intum', OLDAS: 'Oldas', REKLI: 'Rekli', TINIG: 'Tinig', TUXIL: 'Tuxil' }, DIGIT = { 1: 'One', 2: 'Two', 3: 'Three', 4: 'Four' };
const DEPS = {};
for (const [f, by] of Object.entries(ENBR.SIDS)) for (const [rw, [v, pts]] of Object.entries(by)) DEPS[f + v] = { rwy: rw, fix: f, pts, top: ENBR.SID_TOP, spoken: `${SID_SAY[f]} ${DIGIT[v[0]]} ${NATO[v[1]]}` };
const sidName = (gate, rwy) => { const f = DIR[gate].sid; return f + ENBR.SIDS[f][rwy || depRw()][0]; };
const sidSpoken = n => (DEPS[n] || {}).spoken || n;
const sidTopOf = n => (DEPS[n] || { top: ENBR.SID_TOP }).top;
const exitRoute = (g, rwy) => DEPS[sidName(g, rwy)].pts.slice();
const EXIT_ROUTE = {}, EXIT_FIX = {};
for (const g of GATES) {
  Object.defineProperty(EXIT_ROUTE, g, { enumerable: true, get: () => exitRoute(g, depRw()) });
  Object.defineProperty(EXIT_FIX, g, { enumerable: true, get: () => DIR[g].sid });
}
const NEXT_UNIT = Object.fromEntries(GATES.map(g => [g, ENBR.CTR[DIR[g].ctr]]));
const relUnit = ac => 'Flesland Approach';
const TEL = ENBR.TEL;
const isMil = ac => false;
const gateFor = ap => ENBR.PLACE_DIR[ap] || 'E';

// ═════════════════════════ schedule ═════════════════════════
const withGate = x => ({ ...x, gate: x.gate || gateFor(x.k === 'ARR' ? x.o : x.d) });
const TIMETABLE = ENBR.TIMETABLE;
const REGS = {};
const LONG_STAY = ENBR.LONG_STAY;
const EXTRA = ENBR.EXTRA.map(withGate);
const EXERCISES = Object.fromEntries(Object.entries(ENBR.EXERCISES).map(([k, e]) => ['be' + k, { ...e, sched: e.sched.map(withGate) }]));
const WX_PRESETS = ENBR.WX_PRESETS;

// ═════════════════════════ weather rules ═════════════════════════
// AD 2.20: windshear is likely on short final when the wind is from between 200° and 340° at more than 12 kt
const TURB_TABLE = {};
const roughWind = w => !w.vrb && w.dir >= 200 && w.dir <= 340 && w.spd > 12;
const minsOk = (w, rw) => { const m = (ENBR.ILS[rw] || ENBR.ILS['17']).mins; return w.vis >= m.vis && w.ceil >= m.ceil; };
const sraMinsOk = w => minsOk(w, '17');

// ═════════════════════════ engine hooks ═════════════════════════
const prefStands = ac => ENBR.STAND_OF[ac.cs.slice(0, 3)] || [];
const termOf = ac => prefStands(ac).length ? STANDS.find(s => s.id === prefStands(ac)[0]).term : 'T';
function standFor(ac){
  for (const id of prefStands(ac)) { const s = STANDS.find(x => x.id === id); if (s && standFree(s, ac)) return s; }
  const pick = ts => STANDS.filter(s => ts.includes(s.term) && standFree(s, ac)).sort((a, b) => (a.maxSpan || 80) - (b.maxSpan || 80) || Math.random() - 0.5)[0] || null;
  return pick(['T']) || pick(['S']) || pick(['N']);
}

// ═════════════════════════ helicopters (heli.js) ═════════════════════════
// The offshore helicopters as data for the helicopter engine: the ground network and spots (enbr-ground.js), the four landing spots on Yankee,
// the operators, the charted routes by VENIN and NARØY and, in cloud, the ILS and the helicopters' own SIDs and STARs.
const HELI_CFG = (() => {
  const F = Object.fromEntries(Object.entries(WP).map(([k, w]) => [k, w.p])), V0 = Object.fromEntries(Object.entries(ENBR.VRP).map(([k, p]) => [k, LL(p)])), U = ENBR.UNITS, unit = u => [u.name, u.freq];
  const VIS = 1000, up = ids => ids.map(id => ({ p: V0[id], id, alt: VIS })), at = (ids, alt) => ids.map(id => ({ p: F[id], id, alt }));
  // the two visual ways (chart 6-1): the northern one by VENIN and the southern one by NARØY. Inbounds come in ahead of the aeroplanes'
  // direction and outbounds leave the other way, so the two are apart (which is used for which is worked out here, not published)
  const NORTH = ['VENIN', 'NAPP', 'BILDOY', 'BEVER'], SOUTH = ['NARØY', 'GURI'], rev = L => L.slice().reverse();
  // IFR: the ADADI departures, and the KOXAT and OXEBU arrivals or, from other bearings, straight to VENIN or UPEPI (SECTOR arrivals)
  function plan({ dir, dest: D, main, rules }){
    const ifr = rules === 'IFR', r17 = main === '17', next = unit(U.off), b = brg(...ARP, ...D.p);
    if ((D.svc || 'offshore') !== 'offshore') { const p = add(ARP, b, 4); return { id: 'DCT', name: 'direct', say: 'direct track', gate: p, pts: dir === 'OUT' ? [{ p, id: 'direct' }, { p: D.p, id: D.n }] : [{ p, id: 'direct' }], out: 1000, in: 1000, next: unit(U.app), lines: [] }; }
    if (dir === 'OUT') {
      if (ifr) { const P = at(r17 ? ['BR815', 'AKOVO', 'IPLUT', 'ADADI'] : ['BR510', 'USDAC', 'ADADI'], 2000), n = r17 ? 'ADADI 2C' : 'ADADI 2D'; P.push({ p: D.p, id: D.n, alt: 3000 });
        return { id: n, name: n, say: `the ADADI Two ${r17 ? 'Charlie' : 'Delta'} departure`, dep: 'ADADI', pts: P, gate: F.ADADI, out: 2000, in: 2000, next, lines: [n] }; }
      const L = r17 ? SOUTH : NORTH, P = up(r17 ? rev(L) : rev(L)), e = r17 ? 'NARØY' : 'VENIN'; P.push({ p: D.p, id: D.n, alt: 2000 });
      return { id: e, name: e, say: `${r17 ? 'via GURI and NARØY' : 'via BEVER, BILDOY and VENIN'}`, dep: e, pts: P, gate: V0[e], out: VIS, in: VIS, next, lines: [r17 ? 'S' : 'N'] };
    }
    if (ifr) { const far = r17 ? b < 300 && b > 200 : b > 285 || b < 20, n = r17 ? (far ? 'KOXAT 1N' : 'SECTOR VENIN') : far ? 'OXEBU 1P' : 'SECTOR UPEPI';
      const P = at(r17 ? (far ? ['KOXAT', 'ORTIV', 'BR451', 'BR450', 'VENIN'] : ['VENIN']) : far ? ['OXEBU', 'BR553', 'BR552', 'NISOV', 'BR551', 'ELMEG', 'UPEPI'] : ['UPEPI'], 2000);
      return { id: n, name: n, say: `the ${n.replace(' 1N', ' One November').replace(' 1P', ' One Papa')} arrival`, dep: null, pts: P, gate: P[P.length-1].p, out: 2000, in: 2000, next, lines: [n] }; }
    const L = r17 ? NORTH : SOUTH;
    return { id: L[0], name: L[0], say: r17 ? 'via VENIN, BILDOY and BEVER' : 'via NARØY and GURI', dep: null, pts: up(L), gate: V0[L[0]], out: VIS, in: VIS, next, lines: [r17 ? 'N' : 'S'] };
  }
  let drawn = null, drawnFor = null;
  const draw = () => { const r = S.rwy; if (drawnFor === r) return drawn; drawnFor = r; const r17 = r === '17', v = L => L.map(k => V0[k]);
    return drawn = [{ name: 'VENIN', pts: r17 ? v(NORTH) : v(rev(NORTH)), dir: r17 ? 'IN' : 'OUT', at: 0.4, min: 6 }, { name: 'NARØY', pts: r17 ? v(rev(SOUTH)) : v(SOUTH), dir: r17 ? 'OUT' : 'IN', at: 0.5, min: 6 }]; };
  const N = G.heli, spots = N.spots.map(([id, ap, p, n]) => [id, ap === 'HB' ? 'HL' : +id < 54 ? 'HC' : 'HN', p, n]);
  // the spot nearest its apron first (D and E for the heli apron, B and C for stand 85), one in use last
  const LIKE = { HC: { D: 7, E: 4, C: 1, B: -5 }, HN: { D: 7, E: 4, C: 1, B: -5 }, HL: { B: 7, C: 4, D: 0, E: -4 } };
  const bias = k => (ac, dep) => ((LIKE[ac.h && ac.h.apron] || LIKE.HC)[k] || 0) - (S.acs.some(o => o !== ac && isHeli(o) && ['TAXI', 'HOLDPT', 'LINEUP', 'LINEDUP', 'TAKEOFF', 'FINAL', 'INBOUND', 'ROLLOUT', 'ROLLED'].includes(o.state) && [o.h.end, o.h.app].some(e => e && e[0] === k && /\d/.test(e[1] || ''))) ? 5 : 0);
  const HP = { B: 'B/Y', C: 'C/W', D: 'D/W', E: 'E/A6' }, ends = { '17': { holds: { E: ['A5'] } }, '35': { holds: { E: ['A6'] } } };
  for (const k of 'BCDE') for (const r of LAND_RWYS) ends[k + r] = { holds: { E: [HP[k]] }, land: true, withMain: true, bias: bias(k), final: 0.7 };
  const nd = Object.fromEntries(N.nodes.map(([id, e, n]) => [id, [e, n]])), lanes = N.edges.filter(e => e[2] === 'spot' && !e[4]).map(([a, b, , mid]) => [nd[a], ...mid, nd[b]]);
  // straight on and off each spot from its holding point (the painted lines curve away onto Yankee either side of it)
  const direct = N.runways.filter(r => r.tlof).map(r => [r.node, N.holds.find(h => h[0] === HP[r.tlof])[1], r.tlof, []]);
  // the paint: at each stand a red circle and a yellow cross with two bars, with the lines in from the taxiway; on Yankee the landing spots'
  // yellow circles, 23 m across, with their letters and green edge lights
  function paintTop(P, m, sc){
    if (sc < 200) return; const line = L => { cx.beginPath(); L.forEach((q, i) => cx[i ? 'lineTo' : 'moveTo'](...P(q))); }; cx.save(); cx.lineCap = 'butt'; cx.lineJoin = 'round'; cx.setLineDash([]);
    groundLines(Math.max(1, 0.3*m), () => { for (const L of lanes) { line(L); cx.stroke(); } });
    for (const [id, , p, n] of N.spots) { const [X, Y] = P(p), q = nd[n], nb = N.edges.find(e => (e[0] === n || e[1] === n) && e[2] === 'spot'), o = nb ? (nb[0] === n ? nb[3][0] || nd[nb[1]] : nb[3][nb[3].length-1] || nd[nb[0]]) : [q[0] - 1, q[1]], h = Math.atan2(p[0] - o[0], p[1] - o[1]);
      cx.strokeStyle = 'rgba(205,60,60,.85)'; cx.lineWidth = Math.max(0.8, 0.35*m); cx.beginPath(); cx.arc(X, Y, 15.5*m, 0, 7); cx.stroke();
      // as charted: 50 to 56 parallel to the runway, across the line in; 85 along its line; nothing but the circle at 57
      if (id !== '57') { const on = id === '85', e0 = on ? 14 : 11, hw = on ? 4.5 : 7; cx.save(); cx.translate(X, Y); cx.rotate(on ? h : h - Math.PI/2); cx.strokeStyle = C.yellow; cx.lineWidth = Math.max(1, 0.5*m); cx.beginPath(); cx.moveTo(0, 11*m); cx.lineTo(0, -e0*m); for (const k of [-5.5, 5.5]) { cx.moveTo(-hw*m, k*m); cx.lineTo(hw*m, k*m); } cx.stroke(); cx.restore(); }
      if (sc > 900) { cx.font = `700 ${Math.max(9, Math.min(14, 5*m))}px ${FONT_L}`; cx.textAlign = 'center'; const [x, y] = P([p[0] + 12, p[1] + 12]); cx.lineWidth = 3; cx.strokeStyle = 'rgba(0,0,0,.55)'; cx.strokeText(id, x, y + 4); cx.fillStyle = '#fff'; cx.fillText(id, x, y + 4); } }
    for (const r of N.runways) if (r.tlof) { const c = [(r.a[0] + r.b[0])/2, (r.a[1] + r.b[1])/2], [X, Y] = P(c); cx.strokeStyle = C.yellow; cx.lineWidth = Math.max(1.2, 0.8*m); cx.beginPath(); cx.arc(X, Y, 11.1*m, 0, 7); cx.stroke();
      if (sc > 500) { cx.fillStyle = 'rgba(80,230,120,.95)'; for (let i = 0; i < 12; i++) { const a = i*Math.PI/6; cx.beginPath(); cx.arc(X + Math.cos(a)*12.4*m, Y + Math.sin(a)*12.4*m, Math.max(0.9, 0.35*m), 0, 7); cx.fill(); } }
      if (sc > 420) { cx.font = `700 ${Math.max(10, Math.min(18, 7*m))}px ${FONT_L}`; cx.textAlign = 'center'; const [x, y] = P([c[0] - 17.5, c[1] - 3]); cx.lineWidth = 3; cx.strokeStyle = 'rgba(0,0,0,.6)'; cx.strokeText(r.tlof, x, y + 5); cx.fillStyle = C.yellow; cx.fillText(r.tlof, x, y + 5); } }
    cx.restore();
  }
  const op = (id, name, tel, fleet, look) => ({ id, name, tel, fleet, svc: 'offshore', look });
  return {
    unit: unit(U.app), net: { nodes: N.nodes, edges: [...N.edges, ...direct], holds: N.holds, runways: N.runways, spots }, xy: EN, main: '1735', mainId: '1735', squawks: [4501, 4527], tlof: 'taxiway Yankee', from: -1,
    face: Object.fromEntries(['50', '51', '52', '53', '54', '55', '56'].map(k => [k, Math.round(crsOf('35'))])),
    ends, depends: [['TD', 'TE']], onMap: () => false, paintTop, landShort: true,
    // who has which stand of the heli apron is assumed
    aprons: { HC: { name: 'CHC', side: 'E', op: 'HKS', home: 3, w: 9 }, HN: { name: 'Bristow', side: 'E', op: 'NOR', home: 3, w: 6 }, HL: { name: 'Lufttransport', side: 'E', op: 'LTR', home: 1, w: 2 } },
    ops: { HKS: op('HKS', 'CHC Helikopter Service', 'Helibus', { S92: 4 }, ['#ffffff', '#c8102e', '#1f2a44']), NOR: op('NOR', 'Bristow Norway', 'Norske', { S92: 4 }, ['#f3f5f7', '#1b3f8b', '#c8102e']), LTR: op('LTR', 'Lufttransport', 'Lufttransport', { A139: 1 }, ['#ffffff', '#1c3f94', '#d22630']) },
    plan, draw, alternate: { n: 'Florø', p: LL([61.5836, 5.0247]), next: unit(U.off) },
    dests: [...ENBR.INSTALLATIONS.map(([n, la, lo, w]) => ({ n, p: LL([la, lo]), w }))],
    vrps: V0,
    airspace: ENBR.AIRSPACE.map(z => ({ name: z.name, base: z.base, pts: z.pts.map(LL) })),
    // movements an hour each way on a weekday: about 5,000 flights a year (Equinor), spread over the day by estimate
    rate: [0, 0, 0, 0, 0, 0.5, 2, 3, 3, 2.5, 2.5, 2.5, 2.5, 2.5, 2.5, 2, 2, 1.5, 1, 0.8, 0.4, 0, 0, 0],
    minima: { vfr: [5000, 1500], svfr: [1500, 600] }, toVis: 400, ils: { faf: 5.6, alt: 2000, miss: 3000 }, callNM: 36, joinNM: 14, zoneAlt: 2000,
    setupNote: 'The offshore flights to Troll, Oseberg, Gullfaks and Statfjord, worked like the aeroplanes',
    deskNote: () => { const r17 = S.rwy === '17'; return `<p class="empty">Runway ${S.rwy}: they land and take off on spots B, C, D and E of taxiway Yankee, in the runway's direction. D and E are too close together to be used at once.</p><table><thead><tr><th></th><th>VFR</th><th>IFR</th></tr></thead><tbody><tr><td>In</td><td>${r17 ? 'VENIN, Bildøy, BEVER' : 'NARØY, GURI'}, 1,000 ft</td><td>${r17 ? 'VENIN' : 'UPEPI'}, 2,000 ft, then the ILS ${S.rwy}</td></tr><tr><td>Out</td><td>${r17 ? 'GURI, NARØY' : 'BEVER, Bildøy, VENIN'}, 1,000 ft</td><td>ADADI ${r17 ? '2C' : '2D'}, 2,000 ft, from ${r17 ? 'A5' : 'A6'}</td></tr></tbody></table><p class="empty">Inbounds come from the west, so each crosses the runway behind the landing or departing aeroplane.</p>`; }
  };
})();

const visNow = w => { const v = HELI_CFG.minima; return w.vis >= v.vfr[0] && w.ceil >= v.vfr[1] ? 'VFR' : w.vis >= v.svfr[0] && w.ceil >= v.svfr[1] ? 'SVFR' : 'IFR'; };
const APT = {
  heli: HELI_CFG,
  aiFloor: arcFloor,
  toVis: 150, lvp: w => w.vis < 550 || w.ceil < 200, lvpNote: 'CAT II on runway 17 only; below 400 m enter at A1 and leave at A9',
  arrAlt: { ...ARR_ALT },
  icao: 'ENBR', deice: { mode: 'pad', pads: DEICE_PADS }, name: 'Bergen', coordName: 'Bergen', radarName: 'Flesland', utcOff: 1, tz: ENBR.TZ,
  radar: [ENBR.UNITS.app.name, ENBR.UNITS.app.freq], depRadar: [ENBR.UNITS.app.name, ENBR.UNITS.app.freq],
  tower: [ENBR.UNITS.twr.name, ENBR.UNITS.twr.freq], gnd: [ENBR.UNITS.gnd.name, ENBR.UNITS.gnd.freq], del: [ENBR.UNITS.del.name, ENBR.UNITS.del.freq],
  runways: RWY_LIST, bigGround: true, rwyHalfWidth: 22.5,
  ihps: G.ihps.map(([id, node]) => ({ id, node, noSign: /~|^APRON/.test(id) })),
  hangars: [],
  xing: false, drawnTown: false, ta: ENBR.TA, initClimb: ENBR.SID_TOP, gaAlt: 3000, appAlt: 3000, handoffNM: 22, climbFL: 150, divertAlt: 7000,
  area: { dep: 45, arr: 85, div: 45 }, roll: [60, RWY_M - 60], defRwy: '17', defWx: 'fair',
  appName: 'ILS approach', appShort: 'ILS', minsText: 'weather below the ILS minima', reqApp: rw => 'ILS approach',
  minsLong: 'Weather is below the ILS minima (runway 17 CAT II: RVR 300 m; runway 35 CAT I: 200 ft and RVR 550 m).',
  liveName: 'Bergen Airport Flesland', atisFreq: ENBR.UNITS.atis.freq, turbName: 'Bergen',
  sessionHours: Array.from({ length: 17 }, (_, i) => i + 5),
  view: { app: [0, 0, 75], twr: [0.1, 0, 2.3], gnd: [mOf(EN(390, -520)), offOf(EN(390, -520)), 2100, 1500] },
  minsOk,
  // into the wind; in a calm, 17, the longer one with the better ILS, and in weather below CAT I it is 17 (CAT II) up to 10 knots of tailwind
  rwyFor: w => { const h = windComp(w, crsOf('17')).head, r = w.vrb || w.spd < 4 || h > -1 || (!minsOk(w, '35') && h >= -10) ? '17' : '35'; return { land: r, dep: r }; },
  needRel: ac => false,
  // the runway check starts away from where the departures queue
  rcAvoid: ['A1', 'A9'],
  occPad: 32,
  sidAlt: ac => sidTopOf(ac.sid),
  exitRouteOf: ac => exitRoute(ac.gate, ac.depRwy || depRw(ac)),
  remoteAreas: [],
  areaNames: { civil: 'stands' },
  termName: t => TERM_NAME[t] || 'Apron ' + t,
  prefArea: ac => { const L = prefStands(ac), t = termOf(ac); return L.length ? { key: ac.cs.slice(0, 3), name: ac.cs.startsWith('WIF') ? 'stands 2-11 and 41-48' : 'stands 41-48', has: s => L.includes(s.id) } : { key: t, name: TERM_NAME[t], has: s => s.term === t }; },
  standFor,
  inboundAlt: g => ENBR.EAST.includes(DIR[g].entry) ? 7000 : 5000,
  divertTo: ac => ['S', 'SL', 'SW'].includes(ac.gate) ? ['Stavanger', 'BEGOD'] : ['N', 'NE', 'W'].includes(ac.gate) ? ['Trondheim', 'INTUM'] : ['Oslo', 'GOKAB'],
  firstAlt: g => ENTRY_ALT[g] - 2000,
  rolledCall: 'request taxi',
  vacExits: ac => { const R = R0, rw = ac.app || S.rwy, m = R.mOf([ac.x, ac.y]), dir = rw === R.lo ? 1 : -1, L = exitsFor(rw).filter(k => (HOLDS[k].m - m)*dir > 30); return lowVis() ? L.filter(k => HOLDS[k].ref === (rw === '17' ? 'A9' : 'A1')) : L.slice(0, 4); },
  vacPrefs: (st, ac) => exitsFor(ac && ac.app || S.rwy),
  exitFor,
  lineUpWords: hp => 'line up and wait',
  terrain: null,
  restricted: null,
  drawAirport: drawEnbr, drawAirportTop: drawEnbrTop,
  gaEarly(ac, rw){},
  // cleared again from abeam or beyond the runway (a go-around): downwind over the sea, 5.5 NM west, and back in at the western merge point
  appRoute(ac, rw, F){ const T = THR[rw], c = CRS[rw]*D2R, d = (ac.x - T[0])*Math.sin(c) + (ac.y - T[1])*Math.cos(c); return d > -5 ? ['DW' + rw, ENBR.MERGE[rw].W, F.entry] : null; },
  // missed approach: straight ahead to UNZIL (17) or IRDAV (35) at 3,000 ft
  gaTurn(ac){ const rw = ac.gaRwy, F = FINAL[rw] || FINAL['17']; if (ac.alt > 1000 || dist(ac.x, ac.y, ...THR[rw]) > 3) { ac.gaTurn = true; ac.mode = 'NAV'; ac.route = F.missed.slice(); ac.turnDir = 0; } },
  liftoff(ac){ ac.tgtHdg = Math.round(crsOf(ac.depRwy)); ac.turnDir = 0; },
  depTurn(ac){ if (!ac.turned && ac.alt >= ELEV + 500) ac.turned = true; },
  depClear: ac => !!ac.turned,
  shear(ac, rw, w){ return roughWind(w) && Math.random() < (Math.max(w.spd, (w.gust || 0)*0.85) > 25 ? 0.2 : 0.05) ? 'windshear on short final' : null; },
  shearWhy: rw => 'windshear on short final',
  faceHold: (st, f) => depHold({ perf: { shape: 'jet' }, stand: st }),
  faceWord: f => f,
  faceHdg: (st, f) => norm(laneDir(st, f) + 180),
  taxiHolds: (south, ac) => { const rw = depRw(); return lowVis() ? endHolds(rw) : [...new Set([depHold(ac), ...endHolds(rw), ...ISX[rw].slice(0, 3)])]; },
  luOk: (k, rw) => HOLDS[k] && (HOLDS[k].end === rw || ISX[rw] && ISX[rw].includes(HOLDS[k].ref)),
  taxiHint: rw => rw === '17' ? 'Runway 17 departures taxi north along Yankee or Whiskey to A1 (2,826 m), or A2 (2,565 m), which a turboprop takes. The helicopters use the spots on Yankee at B, C, D and E: aeroplanes stop short of one in use.'
    : 'Runway 35 departures taxi south along Yankee or Whiskey to A9 (2,795 m), or A8 (2,525 m), which a turboprop takes. Stands 2 and 11 are left forwards.',
  diverts: [{ cs: 'SAS4171', t: 'A20N', o: 'ENGM', gate: 'NE', to: 'Trondheim' }, { cs: 'NOZ548', t: 'B738', o: 'ENGM', gate: 'E', to: 'Stavanger' },
    { cs: 'ICE318', t: 'B38M', o: 'BIKF', gate: 'W', to: 'Oslo' }, { cs: 'BAW762', t: 'A320', o: 'EGLL', gate: 'SW', to: 'Oslo' }],
  airports: ENBR.AIRPORTS, via: {}, preToOrigin: true,
  airlineIcao: ENBR.AIRLINE_ICAO, airlineType: ENBR.AIRLINE_TYPE, defType: 'B738',
  placeIcao: ENBR.PLACES,
  // the clearance is Delivery's; start-up and push back Ground's, facing north or south along the taxiway
  phr: {
    push: (ac, dn, face) => { const top = sidTopOf(ac.sid), pb = ac.stand && ac.stand.out ? '' : ' and push back';
      return [`cleared to ${dn} via ${sidSpoken(ac.sid)} departure, runway ${depRw(ac)}, climb ${altWords(top)}, squawk ${ac.sqk}, start-up${pb} approved, facing ${faceSay(ac, face)}, QNH ${S.wx.qnh}`,
        `cleared ${dn}, ${sidSpoken(ac.sid)}, runway ${depRw(ac)}, ${altShort(top)}, squawk ${ac.sqk}, start${pb ? ' and push' : ''} approved facing ${faceSay(ac, face)}, QNH ${S.wx.qnh}`]; },
    startReq: ac => `${ENBR.UNITS.gnd.name}, stand ${ac.stand.id}, ${ac.perf.name} to ${AP[ac.d] ? AP[ac.d][2] : ac.d}, information ${phonetic(S.atis)}, request start-up${ac.stand.out ? '' : ' and push back'}`,
    checkIn: ac => { const st = DIR[ac.gate] && starOf(ac.gate, S.rwy); return `${APT.radar[0]}, ${greet()}, ${altShort(Math.round(ac.alt/100)*100)} descending ${altShort(ac.tgtAlt)}, ${st ? st.name.replace(/ (\d)([A-Z])$/, (m, d, l) => ` ${DIGIT[d]} ${NATO[l]}`) + ' arrival' : 'inbound ' + ac.route[0]}, information ${phonetic(S.atis)}`; },
    vacated: ac => `${ENBR.UNITS.gnd.name}, runway ${rwyName(ac.rwyId)} vacated via ${PHON[ac.exit] || ac.exit.replace(/~\d+$/, '')}${ac.stand ? ', for stand ' + ac.stand.id : ''}`
  },
  atisPanel(w){
    const c = windComp(w, crsOf(S.rwy)), bad = !minsOk(w, S.rwy), h = visNow(w);
    return `<div class="warnline${bad ? ' bad' : ''}">Runway ${S.rwy} · ${bad ? 'below the ILS minima' : 'ILS approaches'} · crosswind ${Math.round(Math.abs(c.crossG))} kt${roughWind(w) ? ' · windshear likely on short final (wind between 200° and 340°)' : ''}. Helicopters ${h === 'VFR' ? 'VFR on the spots of Yankee' : h === 'SVFR' ? 'special VFR on the spots of Yankee' : 'IFR: on the ILS and the runway with the aeroplanes'}.</div>`;
  },
  atisLines({ w, L, E, wind, vis, cloud }){
    const out = [
      `This is Flesland information ${L}, time ${zt(S.t).slice(0,5).replace(':', '')}.`,
      `Runway in use ${S.rwy}. Expect ILS approach runway ${S.rwy}. Transition level ${w.qnh >= 1050 ? 70 : w.qnh >= 1013 ? 80 : w.qnh >= 978 ? 85 : 90}.`,
      `Wind ${wind}. Visibility ${vis}. ${cloud}.`,
      `Temperature ${w.temp}, dew point ${w.dew}. QNH ${w.qnh}.`
    ];
    if (roughWind(w) || turbExcess(w) > 0) out.push('Windshear may be expected on short final.');
    if (E && E.ws) out.push(`Windshear reported on final runway ${E.ws.rw} at ${zt(E.ws.t).slice(0,5).replace(':', '')}, ${E.ws.text}.`);
    if (E && E.rwyBlock) out.push(`Runway ${blockRw()} closed: ${E.rwyBlock.why}. Expect delays.`);
    if (!minsOk(w, S.rwy)) out.push('Weather below the ILS minima. Expect holding.');
    if (APT.lvp(w)) out.push('Low visibility procedures in operation.');
    out.push('Heavy helicopter traffic on runway and taxiway Yankee.');
    out.push(`On initial contact with Director state callsign only. Advise you have information ${L}.`);
    return out;
  },
  // the website: home hero, previews, scenario cards and Academy figures
  site: {
    hero: () => [
      ['KLM1163', 60.08, 4.98, 20, 220, PAL.light.arr], ['SAS262', 60.52, 5.62, 200, 220, PAL.light.arr], ['WIF532', 60.10, 5.35, 340, 180, PAL.light.arr], ['NOZ610', 60.45, 5.35, 60, 240, PAL.light.dep],
      ['HKS23C', 60.44, 4.95, 140, 140, '#0b7a75'], ['NOR27', 60.30, 4.85, 300, 145, '#0b7a75'], ['HKS55', 60.62, 4.45, 125, 145, '#0b7a75'], ['LTR12', 60.36, 4.40, 280, 150, '#0b7a75']
    ],
    demo(mk, park){
      const fin = add(THR['17'], CRS['35'], 3.2), out = add(THR['35'], CRS['17'], 4), inb = WP.BR631.p, hp = GN[HOLDS.A1.node].p;
      return [
        mk('SAS262', 'A20N', 'DEP', park('17', { need: null, reqAt: 99999 })), mk('KLM1164', 'E295', 'DEP', park('24', { need: null, reqAt: 99999 })),
        mk('NOZ612', 'B738', 'DEP', park('28', { need: null, reqAt: 99999 })), mk('WIF589', 'DH8D', 'DEP', park('5', { need: null, reqAt: 99999 })), mk('WIF520', 'DH8D', 'DEP', park('8', { need: null, reqAt: 99999 })), mk('DLH875', 'A319', 'DEP', park('19', { need: null, reqAt: 99999 })),
        mk('NOZ623', 'B738', 'DEP', { ground: true, state: 'HOLDPT', hp: 'A1', x: hp[0], y: hp[1], hdg: CRS['35'], gs: 0 }),
        mk('WIF532', 'DH8D', 'ARR', { state: 'FINAL', mode: 'FINAL', app: '17', freq: 'TWR', x: fin[0], y: fin[1], hdg: CRS['17'], alt: 1250, gs: 125, vs: -650, o: 'ENZV' }),
        mk('SAS4171', 'A20N', 'DEP', { state: 'CLIMB', x: out[0], y: out[1], hdg: 170, alt: 3600, gs: 210, vs: 2200, tgtAlt: 6000, d: 'ENVA' }),
        mk('KLM1163', 'E295', 'ARR', { state: 'INBOUND', x: inb[0], y: inb[1], hdg: 30, alt: 5000, gs: 220, vs: 0, tgtAlt: 5000, o: 'EHAM' })
      ];
    },
    thumb(k, zoom, W){
      if (k === 'app') return v => { v.scale *= 1.2; };
      if (k === 'twr') { const c = rm(RWY_M*0.5, 200); return v => { v.cx = c[0]; v.cy = c[1]; v.scale = W/2.2; }; }
      const c = zoom === 'apron' ? STANDS.find(s => s.id === '24').p : EN(390, -420);
      return v => { v.cx = c[0]; v.cy = c[1]; v.scale = W/((zoom === 'apron' ? 620 : 1700)*M2NM); };
    },
    figHold: 'BENTI', emergHp: 'A1',
    figConsole: v => { v.scale *= 1.2; },
    cmdHint: 'Command, e.g. KLM1163 DCT NEPAM A40 · HKS23C APP D · HELI for the helicopter desk · / to focus'
  }
};
// VFR traffic round Bergen: Norwegian registrations, and the air ambulance helicopter
APT.vfrReg = () => 'LN-' + 'ABCDEFGHIKLMNOPRSTUVWXYZ'.split('').sort(() => Math.random() - 0.5).slice(0, 3).join('');
APT.vfrTypes = [
  { t: 'C172', who: 'light aircraft', spd: 95, alt: 1000, reg: true },
  { t: 'DR40', who: 'light aircraft', spd: 105, alt: 1000, reg: true },
  { t: 'EC45', who: 'air ambulance helicopter', spd: 125, alt: 1000, cs: 'HELIDOC', heli: true, hems: true }
];
