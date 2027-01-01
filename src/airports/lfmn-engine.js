// ═════════════════════════ Nice Côte d'Azur (LFMN) airport profile for the engine ═════════════════════════
// Builds every global the engine reads from the chart data in lfmn.js (LFMN) and the aerodrome in lfmn-ground.js (metres east and
// north of the ARP). Two parallel runways 310 m apart: 04L/22R, beside the terminals, takes the landings and 04R/22L, on the sea side,
// the departures, which cross the landing runway on the way out. S.rwy is the landing runway, S.depRwy the departure runway; a
// departure taxied to a holding point on the landing runway departs from it.
Object.assign(TYPES, LFMN.TYPES);
const LL = p => xy(p[0], p[1]);
const G = LFMN_GROUND;
const EN = (e, n) => [e*M2NM, n*M2NM];                     // metres east and north of the ARP (the map origin) → NM

// ═════════════════════════ runways ═════════════════════════
// a frame along each runway: m from the pavement end a (the low-numbered end), off to the left
function rwyFrame(r){
  const a = EN(...r.a), b = EN(...r.b), L = dist(...a, ...b), RU = [(b[0]-a[0])/L, (b[1]-a[1])/L], RN = [-RU[1], RU[0]];
  const rm = (m, off=0) => [a[0] + (RU[0]*m + RN[0]*off)*M2NM, a[1] + (RU[1]*m + RN[1]*off)*M2NM];
  const mOf = p => ((p[0]-a[0])*RU[0] + (p[1]-a[1])*RU[1])/M2NM, offOf = p => ((p[0]-a[0])*RN[0] + (p[1]-a[1])*RN[1])/M2NM;
  const len = r.len, ms = G.rnodes.filter(([id]) => Object.values(G.holds).some(h => h[1] === id && h[2] === r.id)).map(([, e, n]) => mOf(EN(e, n)));
  const m0 = Math.min(0, ...ms.map(m => m - 40)), m1 = Math.max(len, ...ms.map(m => m + 40));
  const TURN_W = [[30, 0]], TURN_E = [[len - 30, 0]];
  return { id: r.id, lo: r.lo, hi: r.hi, len, m0, m1, thr: r.thr, elev: r.elev, rm, mOf, offOf, RU, TURN_W, TURN_E, TURN_END: { W: 30, E: len - 30 },
    roll: [70, len - 70], ends: true, width: 45 };
}
const RWY_LIST = ['04L22R', '04R22L'].map(id => rwyFrame(G.runways.find(r => r.id === id)));
const R0 = RWY_LIST[0];
const rm = R0.rm, mOf = R0.mOf, offOf = R0.offOf, RU = R0.RU;
const RWY_M = R0.len, THR_LO_M = R0.thr['04L'], THR_HI_M = R0.thr['22R'];
const RW_LO = '04L', RW_HI = '22R';
const THR = {}, CRS = {}, THR_ELEV = {};
for (const R of RWY_LIST) {
  THR[R.lo] = R.rm(R.thr[R.lo], 0); THR[R.hi] = R.rm(R.thr[R.hi], 0);
  CRS[R.lo] = brg(...R.rm(0), ...R.rm(R.len)); CRS[R.hi] = norm(CRS[R.lo] + 180);
  THR_ELEV[R.lo] = R.elev[R.lo]; THR_ELEV[R.hi] = R.elev[R.hi];
}
const T_LO = THR[RW_LO], T_HI = THR[RW_HI], CRS_LO = CRS[RW_LO], CRS_HI = CRS[RW_HI];
const crsOf = rw => CRS[rw] ?? CRS_HI;
const ELEV = LFMN.elev;
const ARP = LL(LFMN.arp);
const parallelOf = rw => ({ '04L': '04R', '04R': '04L', '22L': '22R', '22R': '22L' })[rw];
// no road crossing, no border fence, no rock
const XING_M = -1e9, XING_SKEW = 0, XING_HW = 0, xingM = o => XING_M;
const FRONTIER = [], R164 = [], ROCK = [], ROCK_TOP = [0, 0];
const TURN_W = R0.TURN_W, TURN_E = R0.TURN_E, TURN_END = R0.TURN_END, TURN_PAD = {};
const RWYS_BY_END = rw => RWY_LIST.find(R => R.lo === rw || R.hi === rw) || R0;

// ═════════════════════════ runway directions ═════════════════════════
const CFG = LFMN.CONFIGS;
const configOf = rw => /^22/.test(rw) ? '22' : '04';
const cfgNow = () => configOf(S.rwy);
const landOf = (c = cfgNow()) => CFG[c].land, depOf = (c = cfgNow()) => CFG[c].dep;

// ═════════════════════════ taxiways, holding points, stands (lfmn-ground.js) ═════════════════════════
const inF0 = (e, n) => { const p = EN(e, n); return [mOf(p), offOf(p)]; };
for (const [id, e, n] of G.nodes) gn(id, ...inF0(e, n));
for (const [id, e, n] of G.rnodes) gn(id, ...inF0(e, n));
for (const [a, b, tw, mid, line] of G.edges) { const k = GE.length; chain(a, mid.map(([e, n]) => inF0(e, n)), b, tw); markLine(k, line);
  // AD 2.20: T takes 52 m between C and F; K is one way, from U and away towards T
  for (const e of GE.slice(k)) { if (tw === 'T') e.lim = 52; if (tw === 'K') e.lim = 36; } }
const HOLDS = {}, FIL = {};
for (const [k, [node, rwy, on, m, off, dirs, end, tw]] of Object.entries(G.holds)) {
  HOLDS[k] = { node, rwy, on, m, off, dirs: dirs.split(',').filter(Boolean), end: end || null, ref: k.replace(/~\d+$/, ''), tw };
  const Rh = RWY_LIST.find(R => R.id === on) || R0;            // hlink is m/off in its own runway's frame: carry it into R0's
  chain(rwy, (G.hlink[k] || []).map(([m, o]) => { const p = Rh.rm(m, o); return [mOf(p), offOf(p)]; }), node, HOLDS[k].ref);
  FIL[k] = { W: G.fil[k], E: G.fil[k] };                  // the mapped centreline-to-taxiway curve, used either way
}
// the runway-holding positions: a path point there stops the aircraft until cleared onto or across the runway. The rapid exits of 04R
// between the runways (EB, EF) are one way out and have no holding line on their runway's side
for (const [id, rid] of Object.entries(G.hs)) if (GN[id]) GN[id].p.hs = rid;
const RET_NODES = new Set(G.exitOnly);
// ── stands (AD 2 LFMN APDC and AD 2.8). Terminal 1 and Terminal 2 stand at the terminals; 5 to 17 and 19 to 77 (odd) are the remote
// ones on the middle apron, between T and U: 31 to 39, 49 and 61 to 77 are taxied into from T and out of onto U, 51 and 53 the other way.
// The Kilo apron is business aviation's: jets park nose in (K2A to K55) and are towed to a start-up stand (1B to 1Q) to leave
const START_UP = new Set(G.gates.map(g => g[0]).filter(id => /^1[A-Z]$/.test(id)));
// the charts' and the aerial photo's dashed lead-ins: each stand's B line (over its A and C ones), the small-aircraft D, E and F lines
// of 31 to 39 and 71 to 77, the lines laid over a bigger stand's, and the way out of 1C, 1F and 1J
const isDashed = id => /^[2-7]?\d?[02468]B$|^\d+B$|^(3[13579]|7[1357])[DEF]$|^(26R|24B|56L|2L|41A|43A|45A|47A)$/.test(id) && !START_UP.has(id) || /^1[CFJ]$/.test(id);
const STANDS = G.gates.map(([id, term, [e, n], node, hdg, line, out]) => { const p = EN(e, n), st = START_UP.has(id);
  const s = { id, term: st ? 'S' : term, p, m: mOf(p), off: offOf(p), node, area: st ? 'start' : term === 'K' ? 'ga' : 'civil', occ: null, noLead: !line, h0: hdg, dashed: isDashed(id),
    line: line ? line.map(([e, n]) => EN(e, n)) : null, maxSpan: G.span[id] ?? null, vacant: (G.vac[id] || []).slice() };
  if (out) s.out0 = [out[0], out[1].map(([e, n]) => EN(e, n))];
  return s; });
for (const [c, hs] of Object.entries(G.vac)) for (const h of hs) { const o = STANDS.find(s => s.id === h); if (o && !o.vacant.includes(c)) o.vacant.push(c); }
STANDS.forEach(s => { s.lp = GN[s.node].p; s.hdg = s.h0 ?? brg(...s.lp, ...s.p); s.nose = s.p; });
// a stand's line ends where the nose stops: its point is the aircraft's middle, set back along the line. The start-up stands' points
// are the middle already
{ const keep = STANDS.filter(s => s.out0 && !s.line).map(s => [s, s.p.slice()]);
  standsNoseToMiddle({ same: (a, b) => (a.vacant || []).includes(b.id) });
  for (const [s, p] of keep) { s.p = p; s.m = mOf(p); s.off = offOf(p); } }
// taxi in, taxi out: on past the stop onto the taxiway beyond
for (const s of STANDS) if (s.out0) { const [node, pts] = s.out0; s.fixed = true; s.out = { node, pts: [s.p, ...pts.slice(s.line ? 0 : 1), GN[node].p] }; }
joinGaps(); tFillets({ R: 30 }); kinkLinks(); smoothKinks(); roundBends(G.ihps.map(h => h[1]));
for (const s of STANDS) { if (s.line) s.line[0] = s.lp; if (s.out) { const q = GN[s.out.node].p; s.out.pts[s.out.pts.length - 1] = q; } }
const APRONS = G.aprons.map(r => r.map(([e, n]) => inF0(e, n)));
const TERM_NAME = { '1': 'Terminal 1', '2': 'Terminal 2', R: 'middle apron', K: 'Kilo apron', S: 'start-up stands' };
for (const R of RWY_LIST) R.side = R.id === '04L22R' ? 1 : 1;      // both runways' exits towards the terminals are on their north-west side

// taxiway names: letters spoken one by one (EB "Echo Bravo"), digits as numbers
const NATO = { A: 'Alfa', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo', F: 'Foxtrot', G: 'Golf', H: 'Hotel', I: 'India', J: 'Juliett', K: 'Kilo', L: 'Lima', M: 'Mike',
  N: 'November', O: 'Oscar', P: 'Papa', Q: 'Quebec', R: 'Romeo', S: 'Sierra', T: 'Tango', U: 'Uniform', V: 'Victor', W: 'Whiskey', X: 'X-ray', Y: 'Yankee', Z: 'Zulu' };
const twyWords = t => { const b = t.replace(/~\d+$/, ''); return (b.match(/[A-Z]|\d+/g) || [b]).map(x => NATO[x] || x).join(' '); };
const PHON = {};
for (const e of GE) if (e.tw && e.tw !== 'APRON' && !PHON[e.tw]) PHON[e.tw] = twyWords(e.tw);
for (const k of Object.keys(HOLDS)) PHON[k] = twyWords(k);
for (const [id] of G.ihps) PHON[id] = twyWords(id);
PHON.APRON = 'the apron';

// ── each aircraft's runway. A departure leaves from the departure runway, or from the runway its holding point is on
// when the controller taxied it to the landing runway; an arrival lands on the landing runway unless cleared for the other
const endHolds = rw => Object.keys(HOLDS).filter(k => HOLDS[k].end === rw);
// an intersection departure point for runway rw: a holding point along it (not at its end) whose way on reaches the
// centreline facing the way it departs, without doubling back, with at least 2,000 m of runway ahead (A3 and B3 for 04R; AD 2.13 gives 2,473 and 2,157 m from them)
const LU_OK = new Map();
function luOk(k, rw){
  const ck = k + rw; if (LU_OK.has(ck)) return LU_OK.get(ck);
  const H = HOLDS[k], R = RWYS_BY_END(rw); let ok = false;
  if (H && H.on === R.id && !H.end && !RET_NODES.has(H.node)) {
    const up = rw === R.lo, pts = [GN[H.node].p, ...holdLink(k), GN[H.rwy].p, ...filOut(k, up ? 'E' : 'W')], n = pts.length, m = R.mOf(pts[n-1]);
    ok = (up ? R.len - m : m) > 2000 && !doublesBack(pts) && Math.abs(angDiff(brg(...pts[n-2], ...pts[n-1]), crsOf(rw))) < 100;
  }
  LU_OK.set(ck, ok); return ok;
}
const routeLen = (from, to) => { const r = route(from, to); return r ? pathLen(r.nodes) : Infinity; };
const fromNode = ac => ac.stand && !ac.leftStand ? ac.stand.node : (nearestNode([ac.x, ac.y], n => !/^R/.test(n.id)) || {}).id;
function depRwyOf(ac){
  const dep = depOf(), land = landOf();
  if (ac.cto && ac.depRwy) return ac.depRwy;   // cleared (or rolling): the runway it was cleared from
  // the runway of the holding point it is going to or waiting at decides
  if (ac.hp && HOLDS[ac.hp]) { const on = HOLDS[ac.hp].on; if (on === RWYS_BY_END(dep).id) return dep; if (on === RWYS_BY_END(land).id) return land; }
  if (ac.depRwy && (ac.depRwy === dep || ac.depRwy === land)) return ac.depRwy;
  return dep;
}
const landRwyOf = ac => landOf();

// departure entries: the holding points at the departure end of the aircraft's runway, nearest by taxi route (one
// multi-target search, routesFrom)
function depHold(ac){
  const rw = depRw(ac), from = fromNode(ac), ks = endHolds(rw).length ? endHolds(rw) : Object.keys(HOLDS).filter(k => luOk(k, rw));
  if (ks.length < 2 || !from) return ks[0];
  const rs = routesFrom(from, ks.map(k => HOLDS[k].node)); let best = ks[0], bl = Infinity;
  ks.forEach(k => { const r = rs.get(HOLDS[k].node), L = r ? pathLen(r.nodes) : Infinity; if (L < bl) { bl = L; best = k; } });
  return best;
}

// ═════════════════════════ aerodrome drawing ═════════════════════════
// taxiways 23 m (AD 2.8); K and the stands' lanes narrower
const AD_SITE = { pave: { w: 23, by: { K: 15 } }, turnIns: false, aprons: APRONS, roads: [], buildings: [], twyExtra: [], shoulder: [0, RWY_M], serviceRoad: false, paag: [], floods: [], twyLabels: [], hotspots: [], labels: [] };
// hot spots (AD 2 LFMN GMC): HS1 at A1, HS2 at C1, HS3 at G1 and EG, HS4 at A3
const HOTSPOTS = [['HS1', 'A1'], ['HS2', 'C1'], ['HS3', 'G1'], ['HS4', 'A3']].filter(h => HOLDS[h[1]]).map(([t, k]) => [t, GN[HOLDS[k].node].p]);
const TERM_LABELS = (() => { const by = {}; for (const s of STANDS) if (s.term !== 'S') (by[s.term] ||= []).push(s.p); return Object.entries(by).map(([t, ps]) => [TERM_NAME[t].toUpperCase(), ps.reduce((a, p) => [a[0] + p[0]/ps.length, a[1] + p[1]/ps.length], [0, 0])]); })();
// the lead-on and lead-off lines in map coordinates, worked out once (one per distinct fillet)
let LEADS = null;
const leadPts = () => LEADS || (LEADS = (() => { const seen = new Set(), out = [];
  for (const k in FIL) { const f = FIL[k].W, key = HOLDS[k].on + JSON.stringify(f); if (seen.has(key)) continue; seen.add(key);
    const R = rwyById(HOLDS[k].on); out.push(leadLine(f).map(p => R.rm(...p))); }
  return out; })());
let lfReal = false;
function drawLfmn(){
  const sc = V.scale, mpx = sc/1852, IMG = mapImagery();
  const P2 = p => [sx(p[0]), sy(p[1])];
  const pathP = (pts, close = true) => { cx.beginPath(); pts.forEach((p, i) => cx[i ? 'lineTo' : 'moveTo'](...P2(p))); if (close) cx.closePath(); };
  const lw = m => Math.max(1, m*mpx);
  const rwyPoly = (R, w) => [R.rm(R.m0, -w/2), R.rm(R.m1, -w/2), R.rm(R.m1, w/2), R.rm(R.m0, w/2)];
  if (sc <= 70) { cx.fillStyle = rgba('rwyOut', .9); for (const R of RWY_LIST) { pathP(rwyPoly(R, Math.max(R.width, 2.2/mpx))); cx.fill(); } return; }
  cx.lineJoin = 'round'; cx.lineCap = 'round';
  const REAL = lfReal = drawSurface();   // the real ground from aerial photos (surface.js); plain pavement until it has loaded
  if (REAL) {
    // nothing to pave
  } else if (!IMG) {
    cx.fillStyle = C.concrete; for (const a of APRONS) { pathP(a.map(([m, o]) => rm(m, o))); cx.fill(); }
    cx.strokeStyle = C.concrete; cx.lineWidth = lw(60);
    for (const e of GE) { if (e.tw !== 'APRON') continue; pathP([GN[e.a].p, GN[e.b].p], false); cx.stroke(); }
    cx.lineWidth = lw(44); for (const s of STANDS) { pathP(s.line || [s.lp, s.p], false); cx.stroke(); }
    cx.strokeStyle = C.asphalt; cx.lineWidth = lw(23);
    for (const e of GE) { if (e.tw === 'APRON' && !apronLink(e)) continue; pathP([GN[e.a].p, GN[e.b].p], false); cx.stroke(); }
    for (const k in FIL) { const R = rwyById(HOLDS[k].on); pathP(FIL[k].W.map(([m, o]) => R.rm(m, o)), false); cx.stroke(); }
  } else {
    const lines = GE.filter(e => e.tw !== 'APRON').map(e => ({ pts: [P2(GN[e.a].p), P2(GN[e.b].p)], w: paveWidth(e.tw) }));
    for (const k in FIL) { const R = rwyById(HOLDS[k].on); lines.push({ pts: FIL[k].W.map(([m, o]) => P2(R.rm(m, o))), w: paveWidth() }); }
    drawPavement(lines, G.buildings.map(b => b.pts.map(([e, n]) => P2(EN(e, n)))), mpx);
  }
  if (typeof __heli !== 'undefined') __heli.paintRunways();
  if (!REAL) { cx.fillStyle = C.rwy; for (const R of RWY_LIST) { pathP(rwyPoly(R, R.width)); cx.fill(); } }
  if (!IMG) { cx.fillStyle = C.bld; cx.strokeStyle = C.bldEdge; cx.lineWidth = 1; for (const b of G.buildings) { pathP(b.pts.map(([e, n]) => EN(e, n))); cx.fill(); cx.stroke(); } }
  if (sc > 150) {
    cx.fillStyle = C.paint; cx.strokeStyle = C.paint;
    for (const R of RWY_LIST) {
      const hw = R.width/2 - 1.5, quad = (m1, o1, m2, o2) => { pathP([R.rm(m1, o1), R.rm(m2, o1), R.rm(m2, o2), R.rm(m1, o2)]); cx.fill(); };
      cx.lineWidth = lw(0.9); pathP([R.rm(0, hw), R.rm(R.len, hw)], false); cx.stroke(); pathP([R.rm(0, -hw), R.rm(R.len, -hw)], false); cx.stroke();
      cx.setLineDash([30*mpx, 20*mpx]); pathP([R.rm(R.thr[R.lo] + 100, 0), R.rm(R.thr[R.hi] - 100, 0)], false); cx.stroke(); cx.setLineDash([]);
      // ICAO Annex 14: threshold stripes (12 on a 45 m runway), aiming point at 400 m, touchdown zone bars in threes, twos
      // and ones to 900 m, arrows down the centreline before each displaced threshold (04L and 22R)
      for (const [m0, dir] of [[R.thr[R.lo], 1], [R.thr[R.hi], -1]]) {
        quad(m0, -hw, m0 + dir*3, hw);
        for (let i = 0; i < 6; i++) for (const k of [-1, 1]) { const o = k*(3 + i*(hw - 3)/6); quad(m0 + dir*6, o, m0 + dir*36, o + k*1.8); }
        for (const k of [-1, 1]) quad(m0 + dir*400, k*7, m0 + dir*460, k*15);
        for (const [d, n] of [[150, 3], [300, 3], [600, 2], [750, 2], [900, 1]]) for (const k of [-1, 1]) for (let j = 0; j < n; j++) {
          const o = k*(7 + j*3); quad(m0 + dir*d, o, m0 + dir*(d + 22.5), o + k*1.8);
        }
        const pre = dir > 0 ? m0 : R.len - m0;
        if (pre > 60) {
          cx.lineWidth = lw(0.9);
          for (let d = 30; d < pre - 15; d += 60) { const m = m0 - dir*d; pathP([R.rm(m - dir*18, 0), R.rm(m, 0)], false); cx.stroke(); pathP([R.rm(m - dir*8, -3), R.rm(m, 0), R.rm(m - dir*8, 3)], false); cx.stroke(); }
          for (const k of [-1, 1]) { const m = m0 - dir*8; pathP([R.rm(m - dir*10, k*6), R.rm(m, k*10), R.rm(m - dir*10, k*14)], false); cx.stroke(); }
        }
      }
      for (const [rw, m0] of [[R.lo, R.thr[R.lo] + 60], [R.hi, R.thr[R.hi] - 60]]) drawRwyDesignator(...P2(R.rm(m0, 0)), rw, crsOf(rw), Math.max(9, 14*mpx));
    }
    // lead-on and lead-off lines: the mapped fillet curves carried over the runway to its centreline
    { const leads = leadPts().map(l => l.map(p => P2(p))); groundLines(lw(0.35), () => leads.forEach(strokeSmooth)); }
    // taxiway centrelines, stopping at the runway edges
    paintEdgeLines(lw(0.35));
    // runway holding positions (pattern A): two solid and two dashed lines across the taxiway, parallel to the runway
    drawHoldBars();
    // stand lead-in lines and numbers
    // intermediate holding points: a single dashed line across the taxiway (only Y and G have one)
    { cx.save(); cx.lineCap = 'butt'; cx.strokeStyle = C.yellow; cx.lineWidth = Math.max(1.6, 0.6*mpx); cx.setLineDash([Math.max(3, 1.2*mpx), Math.max(2, 0.9*mpx)]);
      for (const [, id] of G.ihps) { if (!GN[id]) continue; const p = GN[id].p, ws = waysOn(id); if (!ws.length) continue;
        const d = brg(...p, ...GN[ws[0][0]].p); pathP([add(p, d + 90, -11*M2NM), add(p, d + 90, 11*M2NM)], false); cx.stroke(); }
      cx.restore(); }
    paintStandLeads(lw(0.3));
    // the ways out: 1B to 1Q's curves onto K, and a drive-through stand's line on past its nose with arrows (the curve onto the taxiway
    // beyond isn't painted)
    { cx.save(); cx.lineCap = 'butt';
      for (const s of STANDS) if (s.out) { cx.setLineDash(s.dashed ? chartDash() : []);
        if (!s.line) groundLines(lw(0.3), () => { pathP(s.out.pts, false); cx.stroke(); });
        else { const u = s.hdg, a = s.nose, b = add(a, u, 40*M2NM); groundLines(lw(0.3), () => { pathP([s.p, b], false); cx.stroke(); cx.setLineDash([]);
          if (sc > 500) for (const k of [16, 38]) { const t = add(a, u, k*M2NM); pathP([add(t, u + 155, 4*M2NM), t, add(t, u - 155, 4*M2NM)], false); cx.stroke(); } }); } }
      cx.restore(); }
    cx.save(); if (IMG) clipOut(G.buildings.map(b => b.pts.map(([e, n]) => P2(EN(e, n))))); drawStandDetail(null, null, mpx, false); cx.restore();   // stand paint stops at the terminal walls
    drawGroundSigns();
    cx.font = `600 11px ${FONT_L}`;
    for (const [t, p] of HOTSPOTS) { const [X, Y] = P2(p); cx.strokeStyle = rgba('hot', .85); cx.lineWidth = 1.2; cx.beginPath(); cx.arc(X, Y, 45*mpx + 6, 0, 7); cx.stroke(); cx.fillStyle = rgba('hot', .95); cx.fillText(t, X + 45*mpx + 8, Y + 4); }
  }
}
// lights and terminal names: drawn every frame over the airfield layer (in the dark theme the lights add their glow to
// what is under them, so they can't go in the layer)
function drawLfmnTop(){
  const sc = V.scale, mpx = sc/1852, IMG = mapImagery();
  const P2 = p => [sx(p[0]), sy(p[1])];
  // lights: runway edges and thresholds (dark theme glow)
  if (sc > 110) {
    cx.save(); cx.globalCompositeOperation = C.glow;
    const r = Math.max(1.1, 0.9*mpx), glow = (p, col) => { const [X, Y] = P2(p); cx.fillStyle = col; cx.beginPath(); cx.arc(X, Y, r, 0, 7); cx.fill(); };
    for (const R of RWY_LIST) {
      const hw = R.width/2 + 0.5;
      for (let m = 0; m <= R.len; m += 60) { glow(R.rm(m, hw), 'rgba(255,244,214,.75)'); glow(R.rm(m, -hw), 'rgba(255,244,214,.75)'); }
      for (let o = -hw + 1; o <= hw - 1; o += 4) { glow(R.rm(R.thr[R.lo], o), 'rgba(90,255,140,.9)'); glow(R.rm(R.thr[R.hi], o), 'rgba(90,255,140,.9)'); }
    }
    cx.restore();
  }
  if (sc > 180 && sc < 2400) {
    cx.font = `600 12px ${FONT_L}`;
    if (IMG) { cx.fillStyle = C.name === 'dark' ? 'rgba(235,242,245,.92)' : '#fff'; cx.strokeStyle = 'rgba(0,0,0,.6)'; cx.lineWidth = 3; cx.lineJoin = 'round'; } else cx.fillStyle = rgba('lab', .72);
    for (const [t, p] of TERM_LABELS) { const [X, Y] = P2(p); if (IMG) cx.strokeText(t, X, Y); cx.fillText(t, X, Y); }
  }
}

// ═════════════════════════ fixes, STARs, SIDs ═════════════════════════
const DIR = LFMN.DIR, GATES = Object.keys(DIR);
const STAR_FIXES = new Set(Object.values(LFMN.STARS).flatMap(s => s.pts.map(p => p[0])));
const SID_ENDS = new Set(Object.values(LFMN.SIDS).map(s => s.pts[s.pts.length - 1][0]));
// the numbered waypoints of the approaches and SIDs are hidden, the others off the STARs and SID ends drawn small
for (const [id, p] of Object.entries(LFMN.FIX)) if (!LFMN.NAV[id]) wp(id, p[0], p[1], STAR_FIXES.has(id) || SID_ENDS.has(id) || /^(BISBO|LEMPU|NANAX|SOTOX)$/.test(id) ? {} : { minor: true });
for (const id of Object.keys(LFMN.FIX)) if (/\d/.test(id)) WP[id].hide = true;
for (const [id, n] of Object.entries(LFMN.NAV)) wp(id, ...n.p, { note: `${n.name} ${n.freq}` });
const RADAR_REF = ARP;
const STAR_OF = g => LFMN.STARS[DIR[g].star];
const starFrom = g => { const pts = STAR_OF(g).pts.map(p => p[0]); return pts.slice(Math.max(0, pts.indexOf(DIR[g].entry))); };
// the STAR holds (7-8) and their levels
for (const [id, h] of Object.entries(LFMN.HOLDS_AIR)) WP[id].hold = { inb: Math.round(h.inb), min: h.min, left: h.turn === 'L' };
const ENTRY = Object.fromEntries(GATES.map(g => [g, WP[DIR[g].entry].p]));
const ENTRY_ALT = Object.fromEntries(GATES.map(g => [g, DIR[g].alt]));
const PRE_ALT = Object.fromEntries(GATES.map(g => [g, DIR[g].alt + 12000]));
const HOLD_AT = Object.fromEntries(GATES.map(g => [g, STAR_OF(g).pts[STAR_OF(g).pts.length - 1][0]]));


// ── approaches. In good weather an arrival flies an RNP approach over the sea to a decision point and then goes on by eye: visual Alfa
// round the Cap d'Antibes to runway 04, visual Delta past the Cap Ferrat to runway 22. In poor weather the ILS to 04, or the RNP Z to
// 22 with its curved final (RNP AR: flown from NANAX, never joined from vectors). FINAL['04L'] and the rest are whichever the weather
// gives now; an aircraft keeps the one it was cleared for (APT.appKey).
const FINAL = {};
(function(){
  const chords = (c, r, t0, sweep, step = 0.15) => { const n = Math.max(3, Math.ceil(Math.abs(sweep)*D2R*r/step)), o = []; for (let i = 0; i <= n; i++) o.push(add(c, t0 + sweep*i/n, r)); return o; };
  // from p on track h, turning onto the centreline inbound to rw (radius r): the arc's points
  const turnOn = (p, h, rw, r) => {
    const T = THR[rw], c = crsOf(rw), u = dirv(h), v = dirv(c), det = u[0]*-v[1] + v[0]*u[1], dx = T[0] - p[0], dy = T[1] - p[1];
    const s = (dx*-v[1] + v[0]*dy)/det, X = [p[0] + u[0]*s, p[1] + u[1]*s], t = angDiff(h, c), k = r*Math.tan(Math.abs(t)/2*D2R), A = add(X, h + 180, k), sd = Math.sign(t);
    return chords(add(A, h + 90*sd, r), r, norm(h - 90*sd), t);
  };
  const cumOf = P => { const c = new Array(P.length).fill(0); for (let i = P.length - 2; i >= 0; i--) c[i] = c[i+1] + dist(...P[i], ...P[i+1]); return c; };
  const add1 = (key, A, F) => {
    const el = THR_ELEV[A.rwy];
    FINAL[key] = { ...F, key, cum: cumOf(F.pts), rwy: A.rwy, elev: el, short: A.short, name: A.name, entry: A.entry, entryName: A.entry, alt: A.entryAlt, mins: A.mins, missed: A.missed.slice(), missAlt: A.missAlt,
      phrase: r => `cleared ${A.say}`, read: r => `cleared ${A.short}${A.kind === 'A' || A.kind === 'D' ? ', visual' : ''} runway ${r}` };
    return FINAL[key];
  };
  for (const [key, A] of Object.entries(LFMN.APPS)) {
    const rw = A.rwy, T = THR[rw], el = THR_ELEV[rw], out = norm(crsOf(rw) + 180);
    if (A.kind === 'ILS') {
      const dIF = dist(...T, ...WP[A.entry].p);
      const F = add1(key, A, { pts: [add(T, out, dIF + 3), add(T, out, dIF), T], alts: [A.entryAlt, A.entryAlt, el + 50], decName: 'four miles', decNM: 4, decMin: 2.6, minAlt: 1000, minText: '1,000 ft', minRate: 300,
        decCall: r => `${APT.tower[0]}, four miles, ILS runway ${r}`, decNeed: 'Four miles, needs landing clearance', decFail: 'not visual at the decision altitude' });
      F.prof = [[0, el + 50], [(A.entryAlt - el - 50)/318, A.entryAlt], [F.cum[0] + 1, A.entryAlt]];
    } else if (A.kind === 'A' || A.kind === 'D') {
      const a = A.kind === 'A', d1 = WP[a ? 'FN04A' : 'FN22D'].p, mp = WP[a ? 'MN04A' : 'MN22D'].p, e = WP[A.entry].p, h = brg(...d1, ...mp);
      const pts = [add(e, brg(...d1, ...e), 3), e, d1, mp, ...turnOn(mp, a ? h : 305, rw, a ? 0.8 : 1.0), T];
      const F = add1(key, A, { pts, alts: pts.map(() => A.entryAlt), decName: 'the decision point', minAlt: a ? 1700 : 1000, minText: a ? '1,900 ft' : '1,260 ft', minRate: 0,
        decCall: r => `${APT.tower[0]}, airfield in sight, visual ${a ? 'Alfa' : 'Delta'} runway ${r}`, decNeed: 'In sight, needs landing clearance', decFail: 'airfield not in sight at the decision point' });
      const m = F.cum[3], f = F.cum[2], g = a ? 318 : 340, low = a ? 2000 : 1000;
      F.prof = [[0, el + 50], [Math.min((low - el - 50)/g, m - (a ? 0.05 : 0.8)), low], ...(a ? [] : [[m - 0.75, 1000]]), [m, a ? 2000 : 1260], [f, A.entryAlt], [F.cum[0] + 1, A.entryAlt]];
      F.alts = F.cum.map(c => profAt(F.prof, c)); F.decNM = m + 0.1; F.decMin = m - 1.2;
      const id = key.slice(0, 4) + rw; WP[id] = { id, p: mp, hide: true };
    } else {   // RNP Z: a level leg over the bay, then the radius-to-fix turn round CMN01 onto a short final at 3.2°
      const L = rw === '22L', c = LL(L ? [43.664528, 7.271417] : [43.666167, 7.268222]), s = LL(L ? [43.68325, 7.289444] : [43.684861, 7.28625]), z = LL(L ? [43.680667, 7.249167] : [43.682306, 7.245972]);
      const f = L ? [WP.F22RZ.p[0] + s[0] - LL([43.684861, 7.28625])[0], WP.F22RZ.p[1] + s[1] - LL([43.684861, 7.28625])[1]] : WP.F22RZ.p;
      const t0 = brg(...c, ...s), sw = -norm(t0 - brg(...c, ...z)), r = (dist(...c, ...s) + dist(...c, ...z))/2;
      const pts = [WP[A.entry].p, WP.IN22Z.p, f, s, ...chords(c, r, t0, sw).slice(1, -1), z, T];
      const F = add1(key, A, { pts, rnp: true, spoken: 'RNP Zulu', alts: [], decName: 'minimums', da: el + A.mins.ceil, minAlt: 250, minText: `${el + A.mins.ceil} ft`, minRate: 0, via: [], gates: [], missPts: [T, ...A.missed.map(k => WP[k].p)] });
      F.prof = [[0, el + 49], [(2000 - el - 49)/340, 2000], [F.cum[1], 2000], [F.cum[0], 3000]]; F.alts = F.cum.map(c => profAt(F.prof, c));
      F.decNM = (A.mins.ceil - 49)/340 + 0.1; F.decMin = 0.4;
    }
  }
})();
const appKey = (rw, w = S.wx) => { const v = (/^04/.test(rw) ? 'VPTA' : 'VPTD') + rw, p = (/^04/.test(rw) ? 'ILS' : 'RNPZ') + rw, m = FINAL[v] && FINAL[v].mins; return m && w && (w.vis < m.vis || w.ceil < m.ceil) && FINAL[p] ? p : v; };
for (const rw of ['04L', '04R', '22L', '22R']) Object.defineProperty(FINAL, rw, { enumerable: false, get: () => FINAL[appKey(rw)] });

// ── arrival routes: the STAR to MUS (from the west) or NERAS (from the north and east), then that approach's own way in from there
const ARR_ROUTE = Object.fromEntries(GATES.map(g => { const star = starFrom(g), iaf = star[star.length - 1], o = {};
  for (const rw of ['04L', '04R', '22R', '22L']) Object.defineProperty(o, rw, { enumerable: true, get: () => { const A = LFMN.APPS[appKey(rw)]; return [...star, ...(A.via[iaf] || []).map(p => p[0]), A.entry]; } });
  return [g, o]; }));

// ── departures: the SID for the direction, runway and kind of aircraft (A and X for jets, B and Y for propellers)
const lfProp = ac => !!ac && !!ac.perf && ac.perf.shape === 'prop';
const sidName = (gate, rwy, ac) => { const f = (DIR[gate] || DIR.NW).sid, w = /^22/.test(rwy || depRw(ac)), n = f + '8' + (lfProp(ac) ? (w ? 'Y' : 'B') : (w ? 'X' : 'A')); return LFMN.SIDS[n] ? n : f + '8' + (w ? 'X' : 'A'); };
const sidSpoken = n => (LFMN.SIDS[n] || {}).spoken || n;
const sidTopOf = n => (LFMN.SIDS[n] || {}).top || 10000;
const sidPts = (n, rwy) => [...(/^22/.test(rwy) ? [rwy === '22R' ? 'MN221' : 'MN222'] : []), ...LFMN.SIDS[n].pts.map(p => p[0])];
const exitRoute = (g, rwy, ac) => sidPts(sidName(g, rwy, ac), rwy || depRw(ac));
const EXIT_ROUTE = {}, EXIT_FIX = {};
for (const g of GATES) {
  Object.defineProperty(EXIT_ROUTE, g, { enumerable: true, get: () => exitRoute(g, depRw()) });
  Object.defineProperty(EXIT_FIX, g, { enumerable: true, get: () => { const r = exitRoute(g, depRw()); return r[r.length - 1]; } });
}
const NEXT_UNIT = Object.fromEntries(GATES.map(g => [g, LFMN.CTR[DIR[g].ctr]]));
const relUnit = ac => 'Marseille';
const TEL = LFMN.TEL;
const isMil = ac => false;
const gateFor = ap => LFMN.PLACE_DIR[ap] || 'NW';

// ═════════════════════════ schedule ═════════════════════════
const withGate = x => ({ ...x, gate: x.gate || gateFor(x.k === 'ARR' ? x.o : x.d) });
const TIMETABLE = LFMN.TIMETABLE;
const REGS = { PC12: 'F-HCPM', C56X: 'F-HNCE', GLEX: 'M-KYAT' };
const LONG_STAY = LFMN.LONG_STAY;
const EXTRA = LFMN.EXTRA.map(withGate);
const EXERCISES = Object.fromEntries(Object.entries(LFMN.EXERCISES).map(([k, e]) => ['nc' + k, { ...e, sched: e.sched.map(withGate) }]));
const WX_PRESETS = LFMN.WX_PRESETS;

// ═════════════════════════ weather rules ═════════════════════════
// AD 2.23: turbulence and windshear on short final for 22 in a strong westerly off the Var valley and the Estérel, and a tailwind high on
// the approach when the sea breeze or an easterly sets in
const TURB_TABLE = {};
const minsOk = (w, rw) => { const m = FINAL[appKey(rw, w)].mins; return w.vis >= m.vis && w.ceil >= m.ceil; };
const sraMinsOk = w => minsOk(w, '04L');
// 04 is preferred (AD 2.21), with up to 5 kt of tailwind
function rwyFor(w){ return w.vrb || w.spd < 4 || windComp(w, crsOf('04L')).headG > -5 ? { land: '04L', dep: '04R' } : { land: '22R', dep: '22L' }; }
const depFor = rw => CFG[configOf(rw)].dep;
// the hills behind the city and the Alps beyond: the sector north of the field has a minimum of 7,500 ft within 12 NM and 12,500 ft
// beyond; the departures to the north cross the coast at 7,000 ft or above
const ALPS = [[43.745, 6.95], [43.745, 7.20], [43.735, 7.30], [43.755, 7.42], [43.80, 7.55], [43.90, 7.75], [44.40, 7.85], [44.40, 6.60], [43.95, 6.60]].map(LL);

// ═════════════════════════ the heliport south of the runways (VAC HEL AD 3 LFMN) ═════════════════════════
// Two pads and 14 stands. On QFU 042 helicopters land on Mike Sierra and take off from Mike Echo; on 222 the other way about. All air
// taxi, one way along the main taxilane from the landing pad to the take-off pad
const HELI_CFG = (() => {
  const Q = Object.fromEntries(Object.entries(LFMN.HP).map(([k, p]) => [k, LL(p)])), N = G.heli, dirOf = rw => /^22/.test(rw) ? '22' : '04';
  const PADS = Object.fromEntries(N.pads.map(p => [p.id, p])), c45 = Math.SQRT1_2*14.6;
  const spots = N.spots.map(([k, , m, node]) => [k, +k <= 2 ? 'FU' : +k <= 7 ? 'MC' : +k <= 10 ? 'HS' : +k <= 13 ? 'HL' : 'SM', m, node]);
  const rwys = [{ id: '04R22L', lo: '04R', hi: '22L', a: G.runways[1].a, b: G.runways[1].b, w: 45 }, ...[['MS', 'Mike Sierra'], ['ME', 'Mike Echo']].map(([id, say]) => { const p = PADS[id].p; return { id, lo: id, hi: null, a: [p[0] - c45, p[1] - c45], b: [p[0] + c45, p[1] + c45], len: 29.2, w: 29.2, pad: PADS[id].node, say }; })];
  const L2 = p => dist(...ARP, ...p), WORD = { E: 'Echo', S: 'Sierra', N: 'November', W: 'Whiskey' }, WAIT = { E: 'TE', S: 'TS', N: 'WN', W: 'WN' }, low = ['HE', 'HS', 'PS', 'PX', 'PE'];
  const nextOf = D => D.n === 'Monaco' ? ['Monaco Tower', '124.000'] : ['Nice Info', '120.850'];
  function plan({ dir, dest: D, main }){
    const k = D.r, out = dir === 'OUT', high = k === 'N' || k === 'W', n = main === '22' ? 2 : 1;
    // the points of the route, but none beyond where it is going; not above 500 ft along the coast, 300 ft inside PS, PX and PE, and 1,500 ft over the tower
    const P = LFMN.HROUTES[main][dir][k].split(' ').map(id => ({ p: Q[id], id, alt: low.includes(id) ? 300 : high ? 1500 : 500, ...(!out && id === WAIT[k] ? { wait: true } : {}) })).filter(q => q.wait || L2(q.p) < Math.max(L2(D.p) - 0.4, 2.6));
    if (out) P.push({ p: D.p, id: D.n, alt: high ? 3000 : 500 });
    return { id: k + n, name: `Kopter ${k}${n}`, say: `Kopter ${WORD[k]} ${n === 1 ? 'One' : 'Two'}`, dep: null, pts: P, gate: Q[WAIT[k]], out: high ? 1500 : 500, in: high ? 1500 : 500, next: nextOf(D), lines: [`${k}${n}`] };
  }
  let drawn = null, drawnFor = null;
  const draw = () => { const m = dirOf(S.rwy); if (drawnFor === m) return drawn; drawnFor = m; const n = m === '22' ? 2 : 1, pad = d => EN(...PADS[(m === '04') === (d === 'IN') ? 'MS' : 'ME'].p);
    return drawn = ['E', 'S', 'N', 'W'].flatMap(k => ['IN', 'OUT'].map(d => { const L = LFMN.HROUTES[m][d][k].split(' ').map(i => Q[i]); return { name: k + n, dir: d, pts: d === 'IN' ? [pad(d), ...L.reverse()] : [pad(d), ...L], at: d === 'IN' ? 0.35 : 0.65, min: 9 }; })); };
  // the paint, from the aerial photo and the chart: a white circle round each stand with a yellow one inside, a taxilane line to the main
  // taxilane with a curve each way, and on each pad a dashed square (the FATO), a solid one (the TLOF), an H and its letters
  const nd = Object.fromEntries(N.nodes.map(([id, e, n]) => [id, [e, n]])), link = N.edges.filter(e => e[2] === 'ME').map(([a, b, , mid]) => [nd[a], ...mid, nd[b]]), curves = [], stubs = [];
  for (const [a, b, nm, mid] of N.edges) if (nm === 'spot') { const st = N.spots.find(s => s[3] === a); if (st) { const p = [nd[a], ...mid, nd[b]], q = p[1], L = Math.hypot(q[0] - p[0][0], q[1] - p[0][1]), f = 10.4/L; p[0] = [p[0][0] + (q[0] - p[0][0])*f, p[0][1] + (q[1] - p[0][1])*f]; stubs.push(p); } else if (mid.length) curves.push([nd[a], ...mid, nd[b]]); }
  const mainL = [...N.edges.filter(e => e[2] === 'MAIN')].reduce((L, [a, b]) => (L.length || L.push(nd[a]), L.push(nd[b]), L), []); { const [a, b] = mainL, d = Math.hypot(b[0] - a[0], b[1] - a[1]), f = 19.5/d; mainL[0] = [a[0] + (b[0] - a[0])*f, a[1] + (b[1] - a[1])*f]; }
  const WHITE = [[[-350.3, -1728], [-297.5, -1780.3], [-29.3, -1510], [-90, -1450]], [[-356, -1732], [-81, -1460.5]]];
  function paintTop(P, m, sc){
    if (sc < 200) return; const line = L => { cx.beginPath(); L.forEach((q, i) => cx[i ? 'lineTo' : 'moveTo'](...P(q))); }; cx.lineCap = 'butt'; cx.lineJoin = 'round'; cx.setLineDash([]);
    if (!lfReal && !mapImagery()) for (const p of Object.values(PADS)) { const [X, Y] = P(p.p), z = 19*m; cx.save(); cx.translate(X, Y); cx.rotate(Math.PI/4); cx.fillStyle = C.asphalt; cx.fillRect(-z, -z, 2*z, 2*z); cx.restore(); }
    cx.strokeStyle = C.paint; cx.lineWidth = Math.max(0.6, 0.3*m); for (const L of WHITE) { line(L); cx.stroke(); }
    const Y = [...stubs, ...curves, ...link, mainL]; cx.strokeStyle = C.yellow; cx.lineWidth = Math.max(0.8, 0.75*m); for (const L of Y) { line(L); cx.stroke(); }
    if (m > 3) { cx.strokeStyle = '#6d6c64'; cx.lineWidth = 0.35*m; for (const L of Y) { line(L); cx.stroke(); } }   // two thin lines close together
    for (const [k, , p] of N.spots) { const [X, Yy] = P(p); cx.strokeStyle = C.paint; cx.lineWidth = Math.max(0.7, 0.45*m); cx.beginPath(); cx.arc(X, Yy, 10.4*m, 0, 7); cx.stroke(); cx.strokeStyle = C.yellow; cx.beginPath(); cx.arc(X, Yy, 4.6*m, 0, 7); cx.stroke();
      if (sc > 1500) { cx.font = `700 ${Math.max(9, Math.min(14, 5*m))}px ${FONT_L}`; cx.textAlign = 'center'; cx.lineWidth = 3; cx.strokeStyle = 'rgba(0,0,0,.6)'; const [x, y] = P([p[0] - 10.5, p[1] + 10.5]); cx.strokeText(k, x, y + 4); cx.fillStyle = '#fff'; cx.fillText(k, x, y + 4); } }
    for (const p of Object.values(PADS)) { const [X, Yy] = P(p.p), z = 14.6*m, t = 8.09*m; cx.save(); cx.translate(X, Yy); cx.rotate(N.crs*D2R); cx.strokeStyle = cx.fillStyle = C.paint; cx.lineWidth = Math.max(0.8, 0.5*m); cx.strokeRect(-t, -t, 2*t, 2*t); cx.setLineDash([2.2*m, 1.5*m]); cx.strokeRect(-z, -z, 2*z, 2*z); cx.setLineDash([]);
      if (m > 1) { cx.textAlign = 'center'; cx.font = `700 ${3.6*m}px ${FONT_L}`; cx.fillText('H', 0, 1.3*m); cx.font = `700 ${3*m}px ${FONT_L}`; for (const r of [0, Math.PI]) { cx.save(); cx.rotate(r); cx.fillText(p.id, -11.2*m, 13.3*m); cx.restore(); } } cx.restore(); }
    cx.textAlign = 'left';
  }
  const M = ['M'], op = (id, name, tel, fleet, look, x = {}) => ({ id, name, tel, fleet, svc: 'heli', look, ...x });
  return {
    unit: [LFMN.UNITS.heli.name, LFMN.UNITS.heli.freq], oneFreq: true, noIfr: true, net: { nodes: N.nodes, edges: N.edges, holds: [['MS', 'h1', false], ['ME', 'h64', false]], runways: rwys, spots }, xy: EN, main: '04R22L', mainId: '04R22L', squawks: [5470, 5477],
    pads: { dir: () => dirOf(S.rwy), crs: d => d === '22' ? norm(N.crs + 180) : N.crs, land: { '04': 'MS', '22': 'ME' }, dep: { '04': 'ME', '22': 'MS' }, face: d => d === '22' ? 270 : 0, sea: 135, where: { MS: 'South-west end, by stand 1', ME: 'North-east end, by stand 14' }, lab: { MS: [-1, 0], ME: [1, 0] } },
    ends: { MS: { holds: { M: ['MS'] }, land: true }, ME: { holds: { M: ['ME'] }, land: true } }, paintTop, onMap: () => false,
    goAround: d => [{ p: add(EN(...PADS[d === '22' ? 'ME' : 'MS'].p), 135, 0.5), id: 'sea', alt: 500 }],
    // stand 1 mostly and stand 2 only for refuelling; 3 to 13 the companies' (who has which is assumed); 14 the SAMU
    aprons: { FU: { name: 'Fuel', side: 'M', nolabel: true }, MC: { name: 'Monacair and Blade', side: 'M', op: 'MCM', home: 3, w: 5, nolabel: true }, HS: { name: 'Héli Sécurité', side: 'M', op: 'HSU', home: 2, w: 3, nolabel: true }, HL: { name: 'Héli Air', side: 'M', op: 'HLI', home: 2, w: 3, nolabel: true }, SM: { name: 'SAMU', side: 'M', op: 'SAM', home: 1, nolabel: true } },
    ops: { MCM: op('MCM', 'Monacair and Blade', 'Monacair', { EC30: 5, AS55: 1 }, ['#f4f4f2', '#9c1c28', '#c9a24a']), HSU: op('HSU', 'Héli Sécurité', 'Heli Securite', { EC30: 3, AS55: 2, AS50: 1 }, ['#ffffff', '#1d4f91', '#f2b705']), HLI: op('HLI', 'Héli Air', 'Heli Air', { EC30: 2, A109: 2, AS50: 2 }, ['#e9edf0', '#1c2b3a', '#c8102e']),
      SAM: op('SAM', 'SAMU 06', 'Samu', { EC45: 1 }, ['#f6d021', '#c8102e', '#ffffff'], { svc: 'hems', cs: () => 'SAM06' }) },
    fuel: 'FU', turn: [7, 16], adjacent: (a, b) => Math.abs(a - b) === 1 && +a < 13 && +b < 13,
    plan, draw, dests: LFMN.HELIPORTS.map(([n, la, lo, r, kind, w]) => ({ n, p: LL([la, lo]), r, kind, w, svc: kind === 'hems' ? 'hems' : 'heli' })),
    vrps: Object.fromEntries(Object.entries(Q).filter(([k]) => k !== 'TWR')),
    timetable: LFMN.SHUTTLE, timetableTo: 'Monaco', apronOf: cs => /^HSU/.test(cs) ? 'HS' : 'MC',
    // charters and sightseeing besides the shuttle, movements an hour each way by UTC hour (an estimate; the heliport is a summer one)
    rate: [0, 0, 0, 0, 0, 0.4, 1, 2, 3, 3.5, 3.5, 3, 3, 3.5, 3.5, 3.5, 3, 2, 1, 0.4, 0, 0, 0, 0], hems: 75,
    minima: { vfr: [5000, 1500], svfr: [5000, 1000], night: [8000, 1500] }, svfrTo: (D, d) => !!D && D.r === 'E' && d === '04',
    callNM: 11, joinNM: 6, zoneAlt: 1500, setupNote: 'The Monaco shuttle, charters and sightseeing flights, worked like the aeroplanes', busyName: 'Busy: Grand Prix week',
    deskNote: () => { const n = dirOf(S.rwy) === '22' ? 2 : 1; return `<table><thead><tr><th>Route</th><th>By</th><th>Level</th></tr></thead><tbody>${[['E', 'Monaco, Cap Ferrat, Menton', '500 ft'], ['S', 'Cannes, Antibes, Saint-Tropez', '500 ft'], ['N', 'the mountains', '1,500 ft over the tower'], ['W', 'Verdon', '1,500 ft over the tower']].map(([k, w, l]) => `<tr><td>Kopter ${k}${n}</td><td>${w}</td><td>${l}</td></tr>`).join('')}</tbody></table><p class="empty">300 ft inside PS, PX and PE. Arrivals wait at TE, TS or WN until you give them the approach.</p>`; }
  };
})();
// ═════════════════════════ engine hooks ═════════════════════════
// where a flight parks: its airline's terminal, the middle apron (a bus) when that is full, and the Kilo apron for business aviation
const bizAc = ac => (ac.perf && ac.perf.shape === 'biz') || LFMN.BIZ_OPS.includes(ac.cs.slice(0, 3)) || (ac.perf && ac.perf.wake === 'L') || ['PC12', 'BE20', 'GLF6', 'C56X'].includes(ac.t);
const termOf = ac => bizAc(ac) ? 'K' : LFMN.TERMINAL_OF[ac.cs.slice(0, 3)] || '1';
const flowText = c => `land ${CFG[c].land}, depart ${CFG[c].dep}`;
const APT = {
  heli: HELI_CFG,
  // STAR levels, then the ways in from MUS and NERAS (an altitude on both keeps the lower: SOTOX is 4,000 or 5,000 by the way you come)
  arrAlt: { ...arrAltOf(GATES.map(STAR_OF)), MN141: 7000, MN140: 4000, BISBO: 3000, MN151: 4000, MN150: 4000, MN440: 5000, LEMPU: 4000, RAPOT: 4000, MN452: 4000, MN451: 4000, MN450: 4000, MN261: 8000, MN260: 7000, SOTOX: 4500, NANAX: 3000, MN271: 4000, MN270: 4000 },
  appKey, get appRwyShort(){ return FINAL[S.rwy].short; },
  icao: 'LFMN', name: 'Nice', coordName: 'Nice', radarName: 'NCE', utcOff: 1, tz: 'Europe/Paris',
  radar: [LFMN.UNITS.app.name, LFMN.UNITS.app.freq], depRadar: [LFMN.UNITS.dep.name, LFMN.UNITS.dep.freq],
  tower: [LFMN.UNITS.twr.name, LFMN.UNITS.twr.freq],
  gnd: [LFMN.UNITS.gnd.name, LFMN.UNITS.gnd.freq], del: LFMN.UNITS.del ? [LFMN.UNITS.del.name, LFMN.UNITS.del.freq] : null,
  runways: RWY_LIST, rwyHalfWidth: 22.5,
  ihps: G.ihps.map(([id, node]) => ({ id, node })),
  xing: false, drawnTown: false, ta: LFMN.TA, initClimb: 10000, gaAlt: 3000, appAlt: 3000, handoffNM: 12, climbFL: 130, divertAlt: 9000,
  area: { dep: 45, arr: 80, div: 45 }, roll: [70, RWY_M - 70], defRwy: '04L', defWx: 'fair',
  get appName(){ return FINAL[S.rwy].short + ' approach'; }, get appShort(){ return FINAL[S.rwy].short; }, minsText: 'weather below the approach minima', reqApp: rw => (FINAL[rw] || FINAL[S.rwy]).short + ' approach',
  minsLong: 'Weather is below every approach minimum here: ceiling about 380 ft and 1,500 m for the ILS to 04, 370 ft and 1,700 m for the RNP Z to 22.',
  liveName: 'Nice Côte d\'Azur', atisFreq: LFMN.UNITS.atis.freq, turbName: 'Nice',
  sessionHours: Array.from({ length: 17 }, (_, i) => i + 5),
  view: { app: [0, -8, 80], twr: [0, -0.35, 3.4], gnd: [mOf(EN(-150, -450)), offOf(EN(-150, -450)), 3400, 2800] },
  minsOk,
  // the landing runway and the departure runway: S.rwy lands, S.depRwy departs
  toVis: 125,   // departures continue in low visibility procedures (RVR 125 m)
  splitRwy: true, rwyFor, depFor, configOf,
  rwyConfigs: ['04', '22'].map(c => ({ key: c, name: CFG[c].name, land: CFG[c].land, lands: [CFG[c].land], deps: [CFG[c].dep] })),
  depRwyOf, landRwyOf,
  activeRwys: () => [landOf(), depOf()],
  depRwys: () => [depOf(), landOf()],
  appRwys: () => [landOf(), parallelOf(landOf())],
  // segregated parallel runways: a departure off one runway and an arrival on (or going around from) the other, both
  // close in, are separated by the missed-approach and SID turns (8-7 note 2: expedite the climb through 750 ft)
  sepOk: (a, b, d) => { const [x, y] = a.kind === 'DEP' ? [a, b] : [b, a];
    return x.kind === 'DEP' && y.kind === 'ARR' && x.depRwy && (y.app || y.gaRwy) && RWYS_BY_END(x.depRwy) !== RWYS_BY_END(y.app || y.gaRwy)
      && dist(x.x, x.y, ...ARP) < 6 && dist(y.x, y.y, ...ARP) < 6; },
  // the SID of the aircraft's own runway
  exitRouteOf: ac => exitRoute(ac.gate, ac.depRwy || depRw(ac), ac),
  needRel: ac => false,
  sidAlt: ac => sidTopOf(ac.sid),
  areaNames: { civil: 'terminal stands', ga: 'Kilo apron', start: 'start-up stands' },
  termName: t => (TERM_NAME[t] || 'Terminal ' + t).replace(/^./, c => c.toUpperCase()),
  remoteWord: s => s.area === 'ga' ? 'Kilo apron' : 'middle apron',
  prefArea: ac => { const t = termOf(ac); return { key: t, name: TERM_NAME[t], has: s => s.term === t }; },
  // a business jet about to leave has been towed to a start-up stand; the others park nose in on Kilo
  standFor: ac => { const t = termOf(ac); if (t === 'K') return (ac.kind === 'DEP' && standAt(ac, 'S')) || standAt(ac, 'K') || standAt(ac, 'R');
    return standAt(ac, t) || standAt(ac, 'R') || standAt(ac, t === '2' ? '1' : '2'); },
  // first descent: FL80 at MUS and, for the arrivals over the Alps, until they are past the coast at OTOKE
  inboundAlt: g => HOLD_AT[g] === 'MUS' || ['N', 'NE'].includes(g) ? 8000 : 6000,
  aiFloor: ac => ac.kind === 'ARR' && (ac.route || []).includes('OTOKE') ? 8000 : 0,
  divertTo: ac => ['NW', 'W', 'SW'].includes(ac.gate) ? ['Marseille', 'TURIL'] : ['Genoa', 'USANO'],
  firstAlt: g => ENTRY_ALT[g] - 2000,
  rolledCall: 'request taxi',
  vacExits: ac => { const rw = ac.app || landRw(ac), R = RWYS_BY_END(rw), m = R.mOf([ac.x, ac.y]), dir = rw === R.lo ? 1 : -1;
    return exitsFor(rw).filter(k => (HOLDS[k].m - m)*dir > 30).slice(0, 4); },
  vacPrefs: (st, ac) => exitsFor(ac && (ac.app || landRw(ac)) || S.rwy),
  exitFor,
  lineUpWords: hp => 'line up and wait',
  terrain: { name: 'the Alps', poly: ALPS, min: 6500, low: 4500, msg: ac => `${ac.cs} is over the mountains behind Nice at ${Math.round(ac.alt)} ft (minimum 7,500 ft within 12 NM)${ac.alt < 4500 ? ', TERRAIN' : ''}.` },
  restricted: null,
  drawAirport: drawLfmn, drawAirportTop: drawLfmnTop,
  gaEarly(ac, rw){},
  // missed approach: straight ahead, then out over the sea (right off 04, left off 22) and back to NERAS at 3,000 ft
  gaTurn(ac){ const rw = ac.gaRwy, F = FINAL[rw] || FINAL['04L'], I = { turn: /^22/.test(rw) ? -1 : 1 };
    if (ac.alt > ELEV + 600 || dist(ac.x, ac.y, ...(THR[rw] || ARP)) > 3) { ac.gaTurn = true; ac.mode = 'NAV'; ac.route = F.missed.slice(); ac.turnDir = I.turn; ac.tgtAlt = ac.cleared = Math.max(ac.cleared || 0, F.missAlt); } },
  // RNAV SIDs: straight ahead to 412 ft, then the route
  liftoff(ac){ ac.tgtHdg = Math.round(crsOf(ac.depRwy)); ac.turnDir = 0; },
  depTurn(ac){ if (!ac.turned && ac.alt >= 412) ac.turned = true; },
  depClear: ac => !!ac.turned,
  shear(ac, rw, w){ return (/^22/.test(rw) ? turbExcess(w) > 0 && Math.random() < 0.25 : turbExcess(w) > 4 && Math.random() < 0.15) ? 'windshear on short final' : null; },
  shearWhy: rw => 'windshear on short final',
  faceHold: (st, f) => depHold({ stand: st, leftStand: false, x: st.p[0], y: st.p[1] }),
  faceWord: f => f,
  faceHdg: (st, f) => norm(laneDir(st, f) + 180),          // taxilanes run every way here: name the face by the compass
  // the departure-end holding points of the aircraft's runway nearest it, the intersection departure points, then the
  // landing runway's end (single-runway operation)
  taxiHolds: (south, ac) => { const rw = ac ? depRw(ac) : depRw(), p = ac ? (ac.stand && !ac.leftStand ? ac.stand.lp : [ac.x, ac.y]) : ARP;
    const near = ks => ks.sort((a, b) => dist(...p, ...GN[HOLDS[a].node].p) - dist(...p, ...GN[HOLDS[b].node].p));
    const other = [depOf(), landOf()].find(r => r !== rw), rec = ac && depHold(ac);
    const isx = near(Object.keys(HOLDS).filter(k => luOk(k, rw))).filter((k, i, a) => a.findIndex(j => HOLDS[j].node === HOLDS[k].node) === i);
    return [...new Set([rec, ...near(endHolds(rw)).slice(0, 2), ...isx.slice(0, 2), ...near(endHolds(other)).slice(0, 1)].filter(Boolean))].slice(0, 6); },
  luOk: (k, rw) => luOk(k, rw),
  taxiHint: rw => ({ '04R': 'Runway 04R departures cross the landing runway 04L at Alfa 1 (or Bravo 1 or Charlie 1), then enter at Whiskey 3.',
    '22L': 'Runway 22L departures cross the landing runway 22R at Hotel 1 or Golf 1, then enter at Hotel 3.',
    '04L': 'Runway 04L departures enter at Alfa 1: the runway is also the landing runway.',
    '22R': 'Runway 22R departures enter at Hotel 1 or Juliett 1: the runway is also the landing runway.' })[rw] + ' Hold short of the first runway unless cleared to cross.',
  // medical diversions: flights along the coast and over Corsica
  diverts: [{ cs: 'AFR1105', t: 'A320', o: 'LFPG', gate: 'NW', to: 'Tunis' }, { cs: 'ITY318', t: 'A320', o: 'LIRF', gate: 'E', to: 'Madrid' },
    { cs: 'IBE3255', t: 'A320', o: 'LEMD', gate: 'SW', to: 'Milan' }, { cs: 'DLH1810', t: 'A20N', o: 'EDDM', gate: 'NE', to: 'Barcelona' }],
  airports: LFMN.AIRPORTS, via: {},
  airlineIcao: LFMN.AIRLINE_ICAO, airlineType: LFMN.AIRLINE_TYPE, defType: 'A320',
  placeIcao: LFMN.PLACES,
  // the clearance and start-up are the Delivery controller's, the push Ground's: one position works them here
  phr: {
    push: (ac, dn, face) => { const top = sidTopOf(ac.sid);
      return [`cleared to ${dn} via ${sidSpoken(ac.sid)} departure, runway ${depRw(ac)}, climb ${altWords(top)}, squawk ${ac.sqk}, start-up and push back approved, facing ${faceSay(ac, face)}, QNH ${S.wx.qnh}`,
        `cleared ${dn}, ${sidSpoken(ac.sid)}, runway ${depRw(ac)}, altitude ${altShort(top)}, squawk ${ac.sqk}, start and push approved facing ${faceSay(ac, face)}, QNH ${S.wx.qnh}`]; },
    startReq: ac => `${LFMN.UNITS.gnd.name}, stand ${ac.stand.id}, ${ac.perf.name} to ${AP[ac.d] ? AP[ac.d][2] : ac.d}, information ${phonetic(S.atis)}, request start-up and push back`,
    checkIn: ac => `${APT.radar[0]}, ${greet()}, ${altShort(Math.round(ac.alt/100)*100)} descending ${altShort(ac.tgtAlt)}, ${DIR[ac.gate] ? DIR[ac.gate].star.replace(/ (\d)([A-Z])$/, ' $1 $2') + ' arrival' : 'inbound ' + ac.route[0]}, information ${phonetic(S.atis)}`,
    vacated: ac => `${LFMN.UNITS.gnd.name}, runway ${rwyName(ac.rwyId)} vacated via ${PHON[ac.exit] || ac.exit.replace(/~\d+$/, '')}, request taxi${ac.stand ? ' to stand ' + ac.stand.id : ''}`,
    taxiIn: (ac, st, vw) => { const k = xingAhead(ac), hs = k >= 0 ? `, hold short runway ${rwyName(ac.path.pts[k].hs)}` : '', via = vw.length ? ' via ' + vw.map(t => PHON[t] || t).join(', ') : '';
      return [`taxi to stand ${st.id}${via}${hs}`, `stand ${st.id}${via}${hs}`]; },
    taxiHold: (ac, h, vw) => { const via = vw.length ? ' via ' + vw.map(t => PHON[t] || t).join(', ') : '', r = h.rwy ? rwyName(HOLDS[h.id].on) : null, at = hpWords(h.id);
      return r ? [`taxi to holding point ${at}${via}, hold short runway ${r}`, `holding point ${at}${via}, holding short ${r}`] : [`taxi to holding point ${at}${via}`, `holding point ${at}${via}`]; },
    atHoldPt: (ac, h) => h.rwy ? `holding short runway ${rwyName(HOLDS[h.id].on)} at ${hpWords(h.id)}` : `holding at ${hpWords(h.id)}`
  },
  atisPanel(w){
    const c = cfgNow(), cw = Math.abs(windComp(w, crsOf(S.rwy)).crossG), bad = !minsOk(w, S.rwy), r = rwyFor(w), F = FINAL[S.rwy];
    return `<div class="warnline${bad ? ' bad' : ''}">${CFG[c].name}: ${flowText(c)}${configOf(r.land) !== c ? ` (wind favours runways ${configOf(r.land)})` : ''} · ${bad ? 'below the approach minima' : F.name} · crosswind ${Math.round(cw)} kt. Departures cross the landing runway to reach ${CFG[c].dep}.</div>`;
  },
  atisLines({ w, L, E, wind, vis, cloud }){
    const c = cfgNow(), k = LFMN.APPS[appKey(S.rwy)];
    const out = [
      `This is Nice information ${L}, time ${zt(S.t).slice(0,5).replace(':', '')}.`,
      `${k.say[0].toUpperCase() + k.say.slice(1)}. Landing runway ${CFG[c].land}, take-off runway ${CFG[c].dep}. Transition level ${w.qnh < 977 ? 80 : w.qnh < 1013 ? 70 : 60}.`,
      `Surface wind ${wind}. Visibility ${vis}. ${cloud}.`,
      `Temperature ${w.temp}, dew point ${w.dew}. QNH ${w.qnh} hectopascals.`
    ];
    if (turbExcess(w) > 0) out.push(c === '22' ? 'Moderate to severe turbulence and windshear reported on short final runway 22.' : 'Moderate turbulence reported on final.');
    if (E && E.ws) out.push(`Windshear reported on final runway ${E.ws.rw} at ${zt(E.ws.t).slice(0,5).replace(':', '')}, ${E.ws.text}.`);
    if (E && E.rwyBlock) out.push(`Runway ${blockRw()} closed: ${E.rwyBlock.why}. ${parallelEnd(blockRw()) ? `Arrivals expect runway ${parallelEnd(blockRw())}, departures continue on the other runway.` : 'Expect delays.'}`);
    if (!minsOk(w, S.rwy)) out.push('Weather below the approach minima. Expect holding at Mus or Neras.');
    out.push(`Runway ${CFG[c].land} is crossed by departures: hold short unless cleared to cross.`);
    out.push('Helicopter traffic south of the runways on Mike Echo and Mike Sierra, and along the coast at five hundred feet and below.');
    out.push(`Acknowledge receipt of information ${L} and advise aircraft type and stand on first contact.`);
    return out;
  },
  // the website: home hero, previews, scenario cards and Academy figures
  site: {
    hero: () => [
      ['EJU4861', 43.47, 7.16, 355, 200, PAL.light.arr], ['AFR7302', 43.42, 7.55, 250, 220, PAL.light.arr], ['ITY344', 43.45, 7.95, 285, 240, PAL.light.arr],
      ['BAW2621', 43.55, 7.32, 190, 230, PAL.light.dep], ['DLH1063', 43.62, 7.05, 330, 270, PAL.light.dep],
      ['VLG8137', 43.25, 6.80, 255, 380, 'rgba(60,75,95,.7)'], ['SWR567', 44.05, 7.05, 10, 420, 'rgba(60,75,95,.7)'], ['THY1817', 43.05, 7.9, 120, 430, 'rgba(60,75,95,.7)']
    ],
    demo(mk, park){
      const F = FINAL.VPTA04L, fin = F.pts[F.pts.length - 6], out = add(THR['22L'], 95, 2.6), inb = add(WP.NERAS.p, 80, 6), hp = GN[HOLDS.W3.node].p;
      const st = id => (STANDS.find(s => s.id === id) || STANDS.find(s => s.term === '1')).id;
      return [
        mk('BAW2621', 'A320', 'DEP', park(st('12A'), { need: null, reqAt: 99999 })), mk('DLH1063', 'A20N', 'DEP', park(st('16A'), { need: null, reqAt: 99999 })),
        mk('AFR7303', 'BCS3', 'DEP', park(st('50A'), { need: null, reqAt: 99999 })), mk('TVF7131', 'B738', 'DEP', park(st('54C'), { need: null, reqAt: 99999 })),
        mk('EJU4702', 'A320', 'DEP', { ground: true, state: 'HOLDPT', hp: 'W3', x: hp[0], y: hp[1], hdg: CRS['04R'], gs: 0 }),
        mk('EJU4861', 'A320', 'ARR', { state: 'FINAL', mode: 'FINAL', app: '04L', appId: 'VPTA04L', freq: 'TWR', x: fin[0], y: fin[1], hdg: 20, alt: 1300, gs: 145, vs: -750, o: 'LFPG' }),
        mk('KLM1473', 'B738', 'DEP', { state: 'CLIMB', x: out[0], y: out[1], hdg: 180, alt: 2500, gs: 210, vs: 2200, tgtAlt: 13000, d: 'EHAM' }),
        mk('ITY344', 'A320', 'ARR', { state: 'INBOUND', x: inb[0], y: inb[1], hdg: 260, alt: 8000, gs: 250, vs: -1000, tgtAlt: 6000, o: 'LIRF' })
      ];
    },
    thumb(k, zoom, W){
      if (k === 'app') return v => { v.scale *= 1.3; };
      if (k === 'twr') { const c = EN(0, -600); return v => { v.cx = c[0]; v.cy = c[1]; v.scale = W/3.0; }; }
      const s = STANDS.find(s => s.id === '14A') || STANDS[0], c = zoom === 'apron' ? s.p : EN(-100, -500);
      return v => { v.cx = c[0]; v.cy = c[1]; v.scale = W/((zoom === 'apron' ? 700 : 3000)*M2NM); };
    },
    figHold: 'NERAS', emergHp: 'A1',
    figConsole: v => { v.scale *= 1.2; },
    cmdHint: 'Command, e.g. EJU4861 APP 04L · AFR7303 TAXI W3 · AFR7303 CROSS · HELI for the helicopter desk · / to focus'
  }
};
// VFR traffic round Nice: French registrations, light aircraft from Cannes, and the Gendarmerie's and the rescue helicopters
APT.vfrReg = () => 'F-' + 'GHIJ'[Math.floor(Math.random()*4)] + 'ABCDEFGHJKLMNPRSTUVWXYZ'.split('').sort(() => Math.random() - 0.5).slice(0, 3).join('');
APT.vfrTypes = [
  { t: 'DR40', who: 'light aircraft', spd: 105, alt: 1500, reg: true },
  { t: 'C172', who: 'light aircraft', spd: 95, alt: 2000, reg: true },
  { t: 'EC35', who: 'Gendarmerie helicopter', spd: 115, alt: 1000, cs: 'FGN', heli: true },
  { t: 'EC45', who: 'rescue helicopter', spd: 120, alt: 1000, cs: 'DRAGON', heli: true, hems: true }
];
