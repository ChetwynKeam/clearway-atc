// ═════════════════════════ Lisbon Humberto Delgado (LPPT) airport profile for the engine ═════════════════════════
// Builds every global the engine reads from the chart data in lppt.js (LPPT) and the charted aerodrome in lppt-ground.js (metres east and
// north of the ARP). One runway, 02/20, with the terminal and nearly every stand east of it; west of it only taxiway Sierra, the way
// the heavies take to the full length of 20. Arrivals fly point merge arcs. The closed runway 17/35 is taxiways.
Object.assign(TYPES, LPPT.TYPES);
const LL = p => xy(p[0], p[1]);
const G = LPPT_GROUND;
const EN = (e, n) => [e*M2NM, n*M2NM];                     // metres east and north of the ARP (the map origin) → NM

// ═════════════════════════ runway ═════════════════════════
// a frame along the runway: m from the 02 end, off to the left (west)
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
const RWY_M = R0.len, THR_LO_M = R0.thr['02'], THR_HI_M = R0.thr['20'];
const RW_LO = '02', RW_HI = '20';
const THR = { '02': rm(THR_LO_M, 0), '20': rm(THR_HI_M, 0) };
const CRS = { '02': brg(...rm(0), ...rm(RWY_M)) }; CRS['20'] = norm(CRS['02'] + 180);
const THR_ELEV = { ...R0.elev };
const T_LO = THR[RW_LO], T_HI = THR[RW_HI], CRS_LO = CRS[RW_LO], CRS_HI = CRS[RW_HI];
const crsOf = rw => CRS[rw] ?? CRS_HI;
const ELEV = LPPT.elev;
const ARP = LL(LPPT.arp);
// no road crossing, no border fence, no rock
const XING_M = -1e9, XING_SKEW = 0, XING_HW = 0, xingM = o => XING_M;
const FRONTIER = [], R164 = [], ROCK = [], ROCK_TOP = [0, 0];
const TURN_W = R0.TURN_W, TURN_E = R0.TURN_E, TURN_END = R0.TURN_END, TURN_PAD = {};

// ═════════════════════════ taxiways, holding points, stands (lppt-ground.js) ═════════════════════════
const inF0 = (e, n) => { const p = EN(e, n); return [mOf(p), offOf(p)]; };
// the taxiways published for a smaller wingspan (AD 2.20, m)
const SPAN_LIM = { A1: 48, A2: 48, A3: 48, R1: 48, Y: 48, B: 51, C: 51, W1: 51, D: 31, E: 36, F: 36 };
for (const [id, e, n] of G.nodes) gn(id, ...inF0(e, n));
for (const [id, e, n] of G.rnodes) gn(id, ...inF0(e, n));
for (const [a, b, tw, mid] of G.edges) { const k = GE.length; chain(a, mid.map(([e, n]) => inF0(e, n)), b, tw); if (SPAN_LIM[tw]) for (const e of GE.slice(k)) e.lim = SPAN_LIM[tw]; }
const HOLDS = {}, FIL = {};
for (const [k, [node, rwy, on, m, off, dirs, end, tw]] of Object.entries(G.holds)) {
  HOLDS[k] = { node, rwy, on, m, off, dirs: dirs.split(',').filter(Boolean), end: end || null, ref: k.replace(/~\d+$/, ''), tw };
  chain(rwy, G.hlink[k] || [], node, HOLDS[k].ref);             // hlink is already runway-frame m/off
  FIL[k] = { W: G.fil[k], E: G.fil[k] };                        // the mapped centreline-to-taxiway curve, used either way
}
// the runway-holding positions: a path point there stops the aircraft until cleared onto or across the runway
for (const [id, rid] of Object.entries(G.hs)) if (GN[id]) GN[id].p.hs = rid;
// the rapid exits H1, H3 and H4 have no holding line: a no-entry bar, with the CAT II/III ladder that marks the edge of the sensitive area
const RET_NODES = new Set(G.ret.map(k => HOLDS[k].node)), CAT23 = new Set(G.cat23);
// stands (AD 2.24.02, at their published coordinates). 701 to 703 are parked nose out and left forwards. Apron 20's, 40's and 60's middle
// stands for wide-bodies lie over the two beside them
const STANDS = G.gates.map(([id, term, [e, n], node, hdg, line]) => { const p = EN(e, n);
  return { id, term, p, m: mOf(p), off: offOf(p), node, area: 'civil', occ: null, noLead: !line, h0: hdg, dash: null,
    line: line ? line.map(([e, n]) => EN(e, n)) : null, maxSpan: G.span[id] ?? 36, vacant: G.vac[id] ? G.vac[id].slice() : null }; });
for (const [c, hs] of Object.entries(G.vac)) for (const h of hs) { const o = STANDS.find(s => s.id === h); if (o) o.vacant = [...(o.vacant || []), c]; }
STANDS.forEach(s => { s.lp = GN[s.node].p; s.hdg = s.h0 ?? brg(...s.lp, ...s.p); });
// the published coordinate is where the nose stops: the stand's point is the aircraft's middle, set back along its line
standsNoseToMiddle({ same: (a, b) => (a.vacant || []).includes(b.id) });
joinGaps();   // (no tFillets: every painted curve is in the ground data)
kinkLinks(); smoothKinks(); roundBends(G.ihps.map(h => h[1]));
for (const s of STANDS) if (s.line) s.line[0] = s.lp;
// the ways out of 701 to 703: the charted line from the stop forwards to taxiway Delta
for (const [id, L] of Object.entries(G.outs)) { const s = STANDS.find(x => x.id === id), pts = L.map(([e, n]) => EN(e, n)), end = pts[pts.length-1], fin = brg(...pts[pts.length-4], ...end); if (!s) continue;
  s.outLine = pts;
  const node = Object.keys(GN).filter(i => i[0] !== 'R' && GN[i].adj.length > 1 && dist(...GN[i].p, ...end) < 45*M2NM && (dist(...GN[i].p, ...end) < 1*M2NM || Math.abs(angDiff(fin, brg(...end, ...GN[i].p))) < 60)).sort((a, b) => dist(...GN[a].p, ...end) - dist(...GN[b].p, ...end))[0];
  if (node) s.out = { node, pts: [s.p, ...pts, ...(dist(...GN[node].p, ...end) > 1*M2NM ? [GN[node].p] : [])] }; }
const APRONS = G.aprons.map(r => r.map(([e, n]) => inF0(e, n)));
R0.side = -1;                                              // the terminal is east of the runway
const TERM_NAME = Object.fromEntries([...new Set(STANDS.map(s => s.term))].map(t => [t, 'Apron ' + t]));
// taxiway names: letters spoken one by one, digits as numbers; holding points without the ~n suffix. An intermediate holding point is
// named by its taxiway and the one it is short of (A1/A2: "Alfa 1 short of Alfa 2"); the CAT II/III ones by the runway's (M5CAT3)
const NATO = { A: 'Alfa', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo', F: 'Foxtrot', G: 'Golf', H: 'Hotel', J: 'Juliett', K: 'Kilo', L: 'Lima', M: 'Mike',
  N: 'November', P: 'Papa', Q: 'Quebec', R: 'Romeo', S: 'Sierra', T: 'Tango', U: 'Uniform', V: 'Victor', W: 'Whiskey', X: 'X-ray', Y: 'Yankee', Z: 'Zulu' };
const twyWords = t => { const w = x => x === 'APRON' ? 'the apron' : (x.match(/[A-Z]|\d+/g) || [x]).map(c => NATO[c] || c).join(' '); return t.replace(/~\d+$/, '').split('/').map(w).join(' short of '); };
const PHON = {};
for (const e of GE) if (e.tw && e.tw !== 'APRON' && !PHON[e.tw]) PHON[e.tw] = twyWords(e.tw);
for (const k of Object.keys(HOLDS)) PHON[k] = twyWords(k);
for (const [id] of G.ihps) PHON[id] = /CAT3$/.test(id) ? twyWords(id.slice(0, -4)) + ', CAT three' : twyWords(id);
PHON.APRON = 'the apron';

// departure entries (AD 2.13 and 2.20). Runway 02: M5 (3,707 m) from M4 and N2 (3,631 m) from U1, N1 and G2, and P (3,007 m), which a turboprop
// takes. Runway 20: U5 (2,412 m), but not for heavy jets, which cross the runway to S4 for the full length (3,707 m)
const endHolds = rw => Object.keys(HOLDS).filter(k => HOLDS[k].end === rw);
const ISX = { '02': ['P'], '20': ['U5'] };
const isTurboprop = ac => !!ac && !!ac.perf && (ac.perf.shape === 'prop' || ac.perf.wake === 'L');
const isHeavy = ac => !!ac && !!ac.perf && /[HJ]/.test(ac.perf.wake || '');
const lowVis = () => S.wx.vis < 800 || S.wx.ceil < 200;
const FROM_M4 = new Set(['10', '11', '12', '20', '22', '50']);   // the aprons whose way out is along M3 and M4: to M5. The rest come down U1 or N1, to N2
// (usualHold: gflow.js puts its own choice round depHold, and asks APT.entryCost while it does)
function usualHold(ac){ const rw = depRw(ac);
  if (rw === '20') return isHeavy(ac) ? 'S4' : 'U5';
  if (isTurboprop(ac) && !lowVis()) return 'P';
  return ac && ac.stand && FROM_M4.has(ac.stand.term) ? 'M5' : 'N2';
}
function depHold(ac){ return usualHold(ac); }
// exits for the landing runway, in the order met, all to the terminal side: 02's are H4 (1,790 m), U5 and S4; 20's H1 (1,600 m), H3 (1,910 m),
// P and the two at the end. A6 from 02 would be a hairpin. A6 and T5 are for a pilot who asks the Tower for one (AD 2.20), so they are offered but not planned
const ASK_EXIT = new Set(['A6', 'T5']), OVER = new Set(['T6', 'A7', 'U6']);   // OVER: off to the west, away from the terminal
function exitsFor(rw){
  const R = R0, up = rw === R.lo, thr = R.thr[rw], seen = new Set();
  return Object.keys(HOLDS).filter(k => { const H = HOLDS[k], f = G.fil[k]; if (OVER.has(H.ref) || H.ref === 'A6' && up || !f.length || !H.dirs.includes(rw) || !(up ? f[0][0] > thr + 700 : f[0][0] < thr - 700)) return false;
    return (up ? f[f.length-1][0] - f[0][0] : f[0][0] - f[f.length-1][0]) > 20 && !exitKink(k, up ? 1 : -1); })
    .sort((x, y) => (G.fil[x][0][0] - G.fil[y][0][0])*(up ? 1 : -1)).filter(k => !seen.has(HOLDS[k].ref) && seen.add(HOLDS[k].ref));
}
// a name the controller says ("VAC U5") to the exit of that taxiway ahead, the one of its curves that turns off this way
function exitFor(ac, name){
  const rw = ac.app || S.rwy, n = String(name).replace(/~\d+$/, ''), ks = exitsFor(rw);
  return ks.find(k => HOLDS[k].ref === n) || (HOLDS[name] ? name : null);
}
// ═════════════════════════ aerodrome drawing ═════════════════════════
// taxiways 23 m but for those in G.width (AD 2.24.01-1)
const AD_SITE = { pave: { w: 23, by: G.width }, turnIns: false, aprons: APRONS, roads: [], buildings: [], twyExtra: [], shoulder: [0, RWY_M], serviceRoad: false, paag: [], floods: [], twyLabels: [], hotspots: [], labels: [] };
// hot spots (chart 2.24.01-1): [name, where]
const twyMeet = (a, b) => { const n = Object.keys(GN).find(i => { const t = GN[i].adj.map(([, e]) => e.tw); return t.includes(a) && t.includes(b); }); return n && GN[n].p; };
const HOTSPOTS = [['HS 1', twyMeet('R2', 'J') || twyMeet('R2', 'Q1')], ['HS 2', twyMeet('L2', 'M3')], ['HS 4', twyMeet('A4', 'G1')], ['HS 5', twyMeet('G2', 'Q2')], ['HS 6', GN[HOLDS.P.node].p], ['HS 7', twyMeet('Q3', 'W3')], ['HS 8', twyMeet('A5', 'W1')], ['HS 9', rm(1950, 0)], ['HS 10', GN[HOLDS.S4.node].p]].filter(h => h[1]);
const TERM_LABELS = (() => { const by = {}; for (const s of STANDS) (by[s.term] ||= []).push(s.p); return Object.entries(by).map(([t, ps]) => [TERM_NAME[t].toUpperCase(), ps.reduce((a, p) => [a[0] + p[0]/ps.length, a[1] + p[1]/ps.length], [0, 0])]); })();
// the lead-on and lead-off lines in map coordinates, worked out once (one per distinct curve)
let LEADS = null;
const leadPts = () => LEADS || (LEADS = (() => { const seen = new Set(), out = [];
  for (const k in G.fil) { const f = G.fil[k], key = JSON.stringify(f); if (!f.length || seen.has(key)) continue; seen.add(key); out.push(leadLine(f).map(p => R0.rm(...p))); }
  return out; })());
function drawLppt(){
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
  if (!REAL) { cx.fillStyle = C.rwy; pathP(rwyPoly(R.width)); cx.fill(); pathP([R.rm(R.len, -22.5), R.rm(R.len + 100, -22.5), R.rm(R.len + 100, 22.5), R.rm(R.len, 22.5)]); cx.fill(); }   // (and the pavement beyond the 20 end where S4 comes on)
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
    // CAT II/III holding positions, pattern B: two solid lines with the rungs of a ladder between them, across the taxiway
    { cx.save(); cx.lineCap = 'butt'; cx.strokeStyle = '#f5c518'; cx.lineWidth = lw(0.3);
      for (const id of [...CAT23, ...RET_NODES]) { if (!GN[id]) continue; const p = GN[id].p, ws = waysOn(id); if (!ws.length) continue;
        const d = brg(...p, ...GN[ws[0][0]].p), hw = paveWidth(ws[0][1].tw)/2 - 0.5, at = (k, w) => add(add(p, d, k*M2NM), d + 90, w*M2NM);
        for (const k of [-0.75, 0.75]) { pathP([at(k, -hw), at(k, hw)], false); cx.stroke(); }
        cx.beginPath(); for (let w = -hw + 0.5; w <= hw - 0.5; w += 1.5) { cx.moveTo(...P2(at(-0.75, w))); cx.lineTo(...P2(at(0.75, w))); } cx.stroke(); }
      // the no-entry bar of a rapid exit, on the taxiway side of it: a row of red lights across
      if (sc > 400) { cx.fillStyle = '#e0362c';
        for (const id of RET_NODES) { const n = GN[id], ws = waysOn(id); if (!ws.length) continue; const far = ws.map(w => GN[w[0]].p).sort((a, b) => Math.abs(offOf(b)) - Math.abs(offOf(a)))[0], d = brg(...n.p, ...far), q = add(n.p, d, 4*M2NM);
          for (let w = -10; w <= 10; w += 3) { const [X, Y] = P2(add(q, d + 90, w*M2NM)); cx.beginPath(); cx.arc(X, Y, Math.max(1.2, 0.45*mpx), 0, 7); cx.fill(); } } }
      cx.restore(); }
    // the stands' lead-in lines, and the ways out of 701 to 703
    paintStandLeads(lw(0.3));
    groundLines(lw(0.3), () => { for (const s of STANDS) if (s.outLine) { pathP(s.outLine, false); cx.stroke(); } });
    cx.save(); if (IMG) clipOut(G.buildings.map(b => b.pts.map(([e, n]) => P2(EN(e, n))))); drawStandDetail(null, null, mpx, false); cx.restore();   // stand paint stops at the terminal walls
    drawGroundSigns();
    cx.font = `600 11px ${FONT_L}`;
    for (const [t, p] of HOTSPOTS) { const [X, Y] = P2(p); cx.strokeStyle = rgba('hot', .85); cx.lineWidth = 1.2; cx.beginPath(); cx.arc(X, Y, 40*mpx + 6, 0, 7); cx.stroke(); cx.fillStyle = rgba('hot', .95); cx.fillText(t, X - 40*mpx - 26, Y - 12); }
  }
}
// lights and apron names: drawn every frame over the airfield layer (in the dark theme the lights add their glow to
// what is under them, so they can't go in the layer)
function drawLpptTop(){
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
const DIR = LPPT.DIR, GATES = Object.keys(DIR), LAND_RWYS = ['02', '20'];
const starOf = (g, rw) => LPPT.STARS[rw][DIR[g].entry];
const sideOf = g => LPPT.EAST.includes(DIR[g].entry) ? 'E' : 'W';
const MERGE_FIXES = Object.values(LPPT.MERGE);
// the STARs' first fixes, the holds, the merge points and the SIDs' ends by name; the rest small, the numbered ones hidden
const BIG_FIX = new Set([...Object.keys(LPPT.STARS['02']), ...Object.keys(LPPT.SIDS), ...MERGE_FIXES, ...LAND_RWYS.flatMap(r => Object.values(LPPT.HOLDS_AIR[r]).map(h => h[0]))]);
for (const [id, p] of Object.entries(LPPT.FIX)) if (!LPPT.NAV[id]) { wp(id, p[0], p[1], BIG_FIX.has(id) ? {} : { minor: true }); if (/\d/.test(id)) WP[id].hide = true; }
for (const [id, n] of Object.entries(LPPT.NAV)) wp(id, ...n.p, { note: `${n.name} ${n.freq}` });
const RADAR_REF = ARP;
// the way back after a go-around (hidden): abeam the landing threshold, 6 NM to the west
for (const rw of LAND_RWYS) WP['DW' + rw] = { id: 'DW' + rw, p: add(THR[rw], CRS['02'] - 90, 6), hide: true, note: 'downwind' };
// the route to the intermediate fix: the STAR round its arc to the end, then in to the merge point, which is the ILS's intermediate fix. Left
// alone an arrival flies the whole arc; "DCT PESEX" (UPKAT for runway 20) cuts it short
const ARR_ROUTE = Object.fromEntries(GATES.map(g => [g, Object.fromEntries(LAND_RWYS.map(rw => [rw, [...starOf(g, rw).pts.map(p => p[0]), LPPT.ARC_END[rw][sideOf(g)], LPPT.MERGE[rw]]]))]));
// the holds as published, flown inbound along their own course (magnetic in the AIP)
for (const rw of LAND_RWYS) for (const [f, inb, left, min] of Object.values(LPPT.HOLDS_AIR[rw])) WP[f].hold = { inb: norm(inb + LPPT.RWY.var), min, left };
const ENTRY = Object.fromEntries(GATES.map(g => [g, WP[DIR[g].entry].p]));
const ENTRY_ALT = Object.fromEntries(GATES.map(g => [g, DIR[g].alt]));
const PRE_ALT = Object.fromEntries(GATES.map(g => [g, DIR[g].alt + 9000]));
const HOLD_AT = {};
for (const g of GATES) Object.defineProperty(HOLD_AT, g, { enumerable: true, get: () => LPPT.HOLDS_AIR[S.rwy === '20' ? '20' : '02'][sideOf(g)][0] });
// the levels on the way in: the STARs', the arcs' and 4,000 ft at the merge point
const ARR_ALT = (() => { const m = {}; for (const rw of LAND_RWYS) { for (const s of Object.values(LPPT.STARS[rw])) for (const [id, a] of s.pts) if (a && m[id] == null) m[id] = a; m[LPPT.ILS[rw].ifx] = LPPT.ILS[rw].ifAlt; }
  return m; })();
// point merge: an arrival with an arc fix still ahead keeps the arc's level (the AI's floor), FL080 on the western arcs and FL070 on
// the eastern ones, until it is sent direct to the merge point
const ARC_AT = {};
for (const rw of LAND_RWYS) for (const s of Object.values(LPPT.STARS[rw])) for (const [id, a] of s.pts.slice(-6)) if (a) ARC_AT[id] = a;
const arcFloor = ac => { if (ac.kind !== 'ARR' || ac.app || ac.emerg || ac.state === 'MISSED') return 0; let f = 0; for (const id of ac.route || []) if (ARC_AT[id]) f = Math.max(f, ARC_AT[id]); return f; };

// ── ILS approaches: 4,000 ft at the intermediate fix, 3,000 ft at the final approach point, then the 3° glidepath. An arrival that sees nothing at the decision height, or is not cleared to land in
// time, goes around
const FINAL = {};
for (const [rw, I] of Object.entries(LPPT.ILS)) {
  const thr = THR[rw], out = norm(crsOf(rw) + 180), dIF = dist(...thr, ...WP[I.ifx].p), dFAF = dist(...thr, ...WP[I.faf].p), elev = THR_ELEV[rw];
  const F = { pts: [add(thr, out, dIF + 3), add(thr, out, dIF), thr], alts: [I.ifAlt, I.ifAlt, elev + 50], elev, entry: I.ifx, entryName: I.ifx, name: 'ILS ' + rw, alt: I.ifAlt,
    decName: I.faf, decNM: dFAF + 0.2, decMin: 3, minAlt: 1200, minText: '1,200 ft', mins: I.mins, minRate: 300, missed: I.missed.slice(), missAlt: I.missAlt,
    phrase: r => `cleared ILS approach runway ${r}`, read: r => `cleared ILS ${r}`,
    decCall: r => `${APT.tower[0]}, ${I.faf}, ILS runway ${r}`, decNeed: `Inbound past ${I.faf}, needs landing clearance`, decFail: 'not visual at the decision height' };
  F.cum = new Array(F.pts.length).fill(0); for (let i = F.pts.length - 2; i >= 0; i--) F.cum[i] = F.cum[i+1] + dist(...F.pts[i], ...F.pts[i+1]);
  F.prof = [[0, elev + 50], [(I.ifAlt - elev - 50)/318, I.ifAlt], [F.cum[0] + 1, I.ifAlt]];      // 3° = 318 ft per NM
  FINAL[rw] = F;
}

// ── departures: the RNAV SIDs, straight ahead to CAKSA or NETVO and climb to FL100
const SID_SAY = Object.fromEntries(Object.keys(LPPT.SIDS).map(f => [f, f[0] + f.slice(1).toLowerCase()])), DIGIT = { 1: 'One', 2: 'Two', 3: 'Three', 4: 'Four' };
const DEPS = {};
for (const [f, by] of Object.entries(LPPT.SIDS)) for (const [rw, [v, pts]] of Object.entries(by)) DEPS[f + v] = { rwy: rw, fix: f, pts, top: LPPT.SID_TOP, spoken: `${SID_SAY[f]} ${DIGIT[v[0]]} ${NATO[v[1]]}` };
const sidName = (gate, rwy) => { const f = DIR[gate].sid; return f + LPPT.SIDS[f][rwy || depRw()][0]; };
const sidSpoken = n => (DEPS[n] || {}).spoken || n;
const sidTopOf = n => (DEPS[n] || { top: LPPT.SID_TOP }).top;
const exitRoute = (g, rwy) => DEPS[sidName(g, rwy)].pts.slice();
const EXIT_ROUTE = {}, EXIT_FIX = {};
for (const g of GATES) {
  Object.defineProperty(EXIT_ROUTE, g, { enumerable: true, get: () => exitRoute(g, depRw()) });
  Object.defineProperty(EXIT_FIX, g, { enumerable: true, get: () => DIR[g].sid });
}
const NEXT_UNIT = Object.fromEntries(GATES.map(g => [g, LPPT.CTR[DIR[g].ctr]]));
const relUnit = ac => 'Lisboa Approach';
const TEL = LPPT.TEL;
const isMil = ac => false;
const gateFor = ap => LPPT.PLACE_DIR[ap] || 'E';

// ═════════════════════════ schedule ═════════════════════════
const withGate = x => ({ ...x, gate: x.gate || gateFor(x.k === 'ARR' ? x.o : x.d) });
const TIMETABLE = LPPT.TIMETABLE;
const REGS = {};
const LONG_STAY = LPPT.LONG_STAY;
const EXTRA = LPPT.EXTRA.map(withGate);
const EXERCISES = Object.fromEntries(Object.entries(LPPT.EXERCISES).map(([k, e]) => ['li' + k, { ...e, sched: e.sched.map(withGate) }]));
const WX_PRESETS = LPPT.WX_PRESETS;

// ═════════════════════════ weather rules ═════════════════════════
// AD 2.20: turbulence on final 02 when the wind is from between 310° and 360° at 14 kt or more
const TURB_TABLE = {};
const roughWind = w => !w.vrb && (w.dir >= 310 || w.dir === 0) && w.spd >= 14;
const minsOk = (w, rw) => { const m = (LPPT.ILS[rw] || LPPT.ILS['02']).mins; return w.vis >= m.vis && w.ceil >= m.ceil; };
const sraMinsOk = w => minsOk(w, '02');

// ═════════════════════════ engine hooks ═════════════════════════
const termOf = ac => LPPT.aprons(ac.cs, ac.perf || {})[0];
// the first apron of the airline's list with a free stand that fits, the smallest stand first so the wide ones stay open
function standFor(ac){
  for (const t of [...LPPT.aprons(ac.cs, ac.perf || {}), ...Object.keys(TERM_NAME)]) {
    const s = STANDS.filter(s => s.term === t && standFree(s, ac)).sort((a, b) => (a.maxSpan || 80) - (b.maxSpan || 80) || Math.random() - 0.5)[0]; if (s) return s; }
  return null;
}

const TLEV = q => q >= 1050 ? 40 : q >= 1013 ? 50 : q >= 978 ? 55 : 60;
const APT = {
  aiFloor: arcFloor,
  toVis: 150, lvp: w => w.vis <= (S.rwy === '20' ? 550 : 800) || w.ceil <= 200, lvpNote: 'departures hold at the CAT II/III holding points',
  arrAlt: { ...ARR_ALT },
  icao: 'LPPT', name: 'Lisbon', coordName: 'Lisbon', radarName: 'Lisboa', utcOff: 0, tz: LPPT.TZ,
  radar: [LPPT.UNITS.app.name, LPPT.UNITS.app.freq], depRadar: [LPPT.UNITS.app.name, LPPT.UNITS.app.freq],
  tower: [LPPT.UNITS.twr.name, LPPT.UNITS.twr.freq], gnd: [LPPT.UNITS.gnd.name, LPPT.UNITS.gnd.freq], del: [LPPT.UNITS.del.name, LPPT.UNITS.del.freq],
  runways: RWY_LIST, bigGround: true, rwyHalfWidth: 22.5,
  // the CAT II/III ones have their ladder and no sign; the second lane of a position both lanes share has no line of its own
  ihps: G.ihps.map(([id, node]) => CAT23.has(node) ? { id, node, quiet: true, alias: [id.replace('CAT3', '-CAT3')] } : { id, node, quiet: G.quiet.includes(node), noSign: true }),
  hangars: [],
  xing: false, drawnTown: false, ta: LPPT.TA, initClimb: LPPT.SID_TOP, gaAlt: 6000, appAlt: 4000, handoffNM: 30, climbFL: 150, divertAlt: 8000,
  area: { dep: 50, arr: 95, div: 50 }, roll: [60, RWY_M - 60], defRwy: '02', defWx: 'north',
  appName: 'ILS approach', appShort: 'ILS', minsText: 'weather below the ILS minima', reqApp: rw => 'ILS approach',
  minsLong: 'Weather is below the ILS minima (CAT III at both ends: RVR 75 m).',
  liveName: 'Lisbon Humberto Delgado', atisFreq: LPPT.UNITS.atis.freq, turbName: 'Lisbon',
  // AD 2.21: no movements from midnight to 06:00 but for a small quota
  sessionHours: Array.from({ length: 18 }, (_, i) => i + 6),
  view: { app: [0, 0, 80], twr: [0.1, 0, 3], gnd: [mOf(EN(-60, -380)), offOf(EN(-60, -380)), 2100, 1500] },
  minsOk,
  // into the wind; in a calm, 02, and it is kept with a little wind behind
  rwyFor: w => { const h = windComp(w, crsOf('02')).head, r = w.vrb || w.spd < 4 || h > -3 ? '02' : '20'; return { land: r, dep: r }; },
  needRel: ac => false,
  // the runway check starts away from where the departures queue
  rcAvoid: ['M5', 'N2', 'U5', 'S4'],
  mix: { [R0.id]: 'alt' },   // one runway for everything: a departure between every two arrivals
  sidAlt: ac => sidTopOf(ac.sid),
  exitRouteOf: ac => exitRoute(ac.gate, ac.depRwy || depRw(ac)),
  remoteAreas: [],
  areaNames: { civil: 'stands' },
  termName: t => TERM_NAME[t] || 'Apron ' + t,
  prefArea: ac => { const t = termOf(ac); return { key: t, name: TERM_NAME[t], has: s => s.term === t }; },
  standFor,
  inboundAlt: g => sideOf(g) === 'E' ? 7000 : 8000,
  divertTo: ac => ['S', 'SA'].includes(ac.gate) ? ['Faro', 'DUZOP'] : ac.gate === 'E' ? ['Madrid', 'ORVED'] : ['Porto', 'IXIDA'],
  firstAlt: g => ENTRY_ALT[g] - 4000,
  rolledCall: 'request taxi',
  vacExits: ac => { const R = R0, rw = ac.app || S.rwy, m = R.mOf([ac.x, ac.y]), dir = rw === R.lo ? 1 : -1; return exitsFor(rw).filter(k => (G.fil[k][0][0] - m)*dir > 30).slice(0, 4); },
  vacPrefs: (st, ac) => exitsFor(ac && ac.app || S.rwy).filter(k => !ASK_EXIT.has(HOLDS[k].ref)),
  exitFor,
  // S4 is across the runway: only the heavies are sent there unless there is a reason to
  // M5 is fed from M4, and N2 from U1, N1 and G2 (AD 2.20), so that the two queues don't cross
  entryCost: (ac, k, from) => k === 'S4' ? isHeavy(ac) ? 0 : 3 : (k === 'M5' || k === 'N2') && k !== usualHold(ac) ? 2 : 0,
  lineUpWords: hp => 'line up and wait',
  terrain: null,
  restricted: null,
  drawAirport: drawLppt, drawAirportTop: drawLpptTop,
  gaEarly(ac, rw){},
  // cleared again from abeam or beyond the runway (a go-around): downwind 6 NM to the west, then in to the intermediate fix
  appRoute(ac, rw, F){ const T = THR[rw], c = CRS[rw]*D2R, d = (ac.x - T[0])*Math.sin(c) + (ac.y - T[1])*Math.cos(c); return d > -5 ? ['DW' + rw, LPPT.ARC_END[rw].W, F.entry] : null; },
  // missed approach: straight ahead, climbing to FL060
  gaTurn(ac){ const rw = ac.gaRwy, F = FINAL[rw] || FINAL['02']; if (ac.alt > 1000 || dist(ac.x, ac.y, ...THR[rw]) > 3) { ac.gaTurn = true; ac.mode = 'NAV'; ac.route = F.missed.slice(); ac.turnDir = 0; } },
  liftoff(ac){ ac.tgtHdg = Math.round(crsOf(ac.depRwy)); ac.turnDir = 0; },
  depTurn(ac){ if (!ac.turned && ac.alt >= ELEV + 500) ac.turned = true; },
  depClear: ac => !!ac.turned,
  shear(ac, rw, w){ return rw === '02' && roughWind(w) && Math.random() < (Math.max(w.spd, (w.gust || 0)*0.85) > 25 ? 0.2 : 0.05) ? 'turbulence on final' : null; },
  shearWhy: rw => 'turbulence on final',
  faceHold: (st, f) => depHold({ perf: { shape: 'jet', wake: 'M' }, stand: st }),
  faceWord: f => f,
  faceHdg: (st, f) => norm(laneDir(st, f) + 180),
  taxiHolds: (south, ac) => { const rw = depRw(ac); return [...new Set([depHold(ac), ...(rw === '02' ? ['N2', 'M5', ...(lowVis() ? [] : ISX['02'])] : isHeavy(ac) ? ['S4'] : ['U5', 'S4'])])]; },
  luOk: (k, rw) => HOLDS[k] && (HOLDS[k].end === rw || ISX[rw] && ISX[rw].includes(HOLDS[k].ref)),
  taxiHint: rw => rw === '02' ? 'Runway 02 departures enter at M5 (3,707 m) or N2 (3,631 m), or at P (3,007 m) when it suits. Stands 701 to 703 are left forwards, by Delta and Whiskey 1.'
    : 'Runway 20 departures enter at U5 (2,412 m). Heavies need the full length from S4: taxi them to U5, get them across the runway to U6, then Sierra to S4.',
  diverts: [{ cs: 'RYR4SL', t: 'B738', o: 'EGSS', gate: 'N', to: 'Porto' }, { cs: 'EZY8717', t: 'A320', o: 'EGKK', gate: 'N', to: 'Faro' },
    { cs: 'IBE06KP', t: 'A320', o: 'LEMD', gate: 'E', to: 'Madrid' }, { cs: 'TAP1697', t: 'A320', o: 'LPMA', gate: 'SW', to: 'Porto' }],
  airports: LPPT.AIRPORTS, via: {}, preToOrigin: true,
  airlineIcao: LPPT.AIRLINE_ICAO, airlineType: LPPT.AIRLINE_TYPE, defType: 'A320',
  placeIcao: LPPT.PLACES,
  // the clearance is Delivery's; start-up and push back Ground's, facing north or south along the taxiway
  phr: {
    push: (ac, dn, face) => { const top = sidTopOf(ac.sid), pb = ac.stand && ac.stand.out ? '' : ' and push back';
      return [`cleared to ${dn} via ${sidSpoken(ac.sid)} departure, runway ${depRw(ac)}, climb ${altWords(top)}, squawk ${ac.sqk}, start-up${pb} approved, facing ${faceSay(ac, face)}, QNH ${S.wx.qnh}`,
        `cleared ${dn}, ${sidSpoken(ac.sid)}, runway ${depRw(ac)}, ${altShort(top)}, squawk ${ac.sqk}, start${pb ? ' and push' : ''} approved facing ${faceSay(ac, face)}, QNH ${S.wx.qnh}`]; },
    startReq: ac => `${LPPT.UNITS.gnd.name}, stand ${ac.stand.id}, ${ac.perf.name} to ${AP[ac.d] ? AP[ac.d][2] : ac.d}, information ${phonetic(S.atis)}, request start-up${ac.stand.out ? '' : ' and push back'}`,
    checkIn: ac => { const st = DIR[ac.gate] && starOf(ac.gate, S.rwy); return `${APT.radar[0]}, ${greet()}, ${altShort(Math.round(ac.alt/100)*100)} descending ${altShort(ac.tgtAlt)}, ${st ? st.name.replace(/^(.)(\w+) (\d)([A-Z])$/, (m, a, b, d, l) => a + b.toLowerCase() + ` ${DIGIT[d]} ${NATO[l]}`) + ' arrival' : 'inbound ' + ac.route[0]}, information ${phonetic(S.atis)}`; },
    vacated: ac => `${LPPT.UNITS.gnd.name}, runway ${rwyName(ac.rwyId)} vacated via ${PHON[ac.exit] || ac.exit.replace(/~\d+$/, '')}${ac.stand ? ', for stand ' + ac.stand.id : ''}`
  },
  atisPanel(w){
    const c = windComp(w, crsOf(S.rwy)), bad = !minsOk(w, S.rwy);
    return `<div class="warnline${bad ? ' bad' : ''}">Runway ${S.rwy} · ${bad ? 'below the ILS minima' : 'ILS approaches'} · crosswind ${Math.round(Math.abs(c.crossG))} kt${roughWind(w) && S.rwy === '02' ? ' · turbulence on final 02 (wind from between 310° and 360°, 14 kt or more)' : ''}. ${S.rwy === '02' ? 'Arrivals leave by H4.' : 'Arrivals leave by H1 or H3; heavies depart from S4, across the runway.'}</div>`;
  },
  atisLines({ w, L, E, wind, vis, cloud }){
    const out = [
      `This is Lisboa airport information ${L}, time ${zt(S.t).slice(0,5).replace(':', '')}.`,
      `Runway in use ${S.rwy}. Expect ILS approach runway ${S.rwy}. Transition level ${TLEV(w.qnh)}.`,
      `Wind ${wind}. Visibility ${vis}. ${cloud}.`,
      `Temperature ${w.temp}, dew point ${w.dew}. QNH ${w.qnh}.`,
      S.rwy === '02' ? 'After landing expect to vacate via Hotel 4.' : 'After landing expect to vacate via Hotel 1 or Hotel 3.',
      'High intensity runway operations in progress. Bird activity in the vicinity of the airport.'
    ];
    if (S.rwy === '02' && (roughWind(w) || turbExcess(w) > 0)) out.push('Moderate turbulence may be expected on final.');
    if (E && E.ws) out.push(`Turbulence reported on final runway ${E.ws.rw} at ${zt(E.ws.t).slice(0,5).replace(':', '')}, ${E.ws.text}.`);
    if (E && E.rwyBlock) out.push(`Runway ${blockRw()} closed: ${E.rwyBlock.why}. Expect delays.`);
    if (!minsOk(w, S.rwy)) out.push('Weather below the ILS minima. Expect holding.');
    if (APT.lvp(w)) out.push('ATC low visibility procedures in force.');
    out.push(`On initial contact advise you have information ${L}.`);
    return out;
  },
  // the website: home hero, previews, scenario cards and Academy figures
  site: {
    hero: () => [
      ['TAP82', 38.45, -9.45, 110, 230, PAL.light.arr], ['IBE516', 38.60, -8.85, 260, 220, PAL.light.arr], ['RYR2094', 38.52, -9.30, 60, 200, PAL.light.arr], ['TAP1023', 38.62, -9.22, 24, 170, PAL.light.arr],
      ['TAP762', 38.90, -9.07, 30, 230, PAL.light.dep], ['VLG8467', 38.98, -8.90, 75, 260, PAL.light.dep], ['TAP103', 38.78, -9.60, 250, 290, PAL.light.dep]
    ],
    demo(mk, park){
      const fin = add(THR['02'], CRS['20'], 3.2), out = add(THR['20'], CRS['02'], 4), inb = WP.RELKU.p, hp = GN[HOLDS.N2.node].p;
      return [
        mk('TAP438', 'A20N', 'DEP', park('115', { need: null, reqAt: 99999 })), mk('TAP103', 'A339', 'DEP', park('144', { need: null, reqAt: 99999 })), mk('UAE192', 'B77W', 'DEP', park('146', { need: null, reqAt: 99999 })),
        mk('RYR2094', 'B738', 'DEP', park('203', { need: null, reqAt: 99999 })), mk('BAW503', 'A320', 'DEP', park('123', { need: null, reqAt: 99999 })), mk('TAP1906', 'E195', 'DEP', park('702', { need: null, reqAt: 99999 })), mk('EZY7602', 'A320', 'DEP', park('416', { need: null, reqAt: 99999 })), mk('DLH1167', 'A20N', 'DEP', park('503', { need: null, reqAt: 99999 })),
        mk('VLG8467', 'A320', 'DEP', { ground: true, state: 'HOLDPT', hp: 'N2', x: hp[0], y: hp[1], hdg: CRS['20'] + 90, gs: 0 }),
        mk('TAP1023', 'A20N', 'ARR', { state: 'FINAL', mode: 'FINAL', app: '02', freq: 'TWR', x: fin[0], y: fin[1], hdg: CRS['02'], alt: 1400, gs: 135, vs: -700, o: 'LEMD' }),
        mk('TAP762', 'A21N', 'DEP', { state: 'CLIMB', x: out[0], y: out[1], hdg: 24, alt: 4200, gs: 220, vs: 2200, tgtAlt: 10000, d: 'ENGM' }),
        mk('TAP82', 'A339', 'ARR', { state: 'INBOUND', x: inb[0], y: inb[1], hdg: 140, alt: 8000, gs: 220, vs: 0, tgtAlt: 8000, o: 'SBGR' })
      ];
    },
    thumb(k, zoom, W){
      if (k === 'app') return v => { v.scale *= 1.2; };
      if (k === 'twr') { const c = rm(RWY_M*0.5, -200); return v => { v.cx = c[0]; v.cy = c[1]; v.scale = W/2.6; }; }
      const c = zoom === 'apron' ? STANDS.find(s => s.id === '144').p : EN(60, -420);
      return v => { v.cx = c[0]; v.cy = c[1]; v.scale = W/((zoom === 'apron' ? 700 : 1900)*M2NM); };
    },
    figHold: 'MAZUK', emergHp: 'N2',
    figConsole: v => { v.scale *= 1.2; },
    cmdHint: 'Command, e.g. TAP1023 DCT PESEX A40 · TAP103 TAXI S4 · / to focus'
  }
};
// VFR traffic round Lisbon: Portuguese registrations
APT.vfrReg = () => 'CS-' + 'ABCDEFGHIKLMNOPRSTUVWXYZ'.split('').sort(() => Math.random() - 0.5).slice(0, 3).join('');
APT.vfrTypes = [
  { t: 'C172', who: 'light aircraft', spd: 95, alt: 1000, reg: true },
  { t: 'PA28', who: 'light aircraft', spd: 105, alt: 1000, reg: true },
  { t: 'EC45', who: 'air ambulance helicopter', spd: 125, alt: 1000, cs: 'HELI112', heli: true, hems: true }
];
