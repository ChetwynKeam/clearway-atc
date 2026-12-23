// ═════════════════════════ Tokyo Haneda (RJTT) airport profile for the engine ═════════════════════════
// Builds every global the engine reads from the chart data in rjtt.js (RJTT) and the OpenStreetMap aerodrome in
// rjtt-ground.js (metres east and north of the ARP). Haneda has four runways, A 16R/34L, B 04/22, C 16L/34R and D 05/23,
// and three flows: north wind (land 34L and 34R, depart 05 and 34R), south wind (land 22 LDA and 23, depart 16R and
// 16L) and, in the afternoon south wind, the city approaches (land 16R and 16L, depart 22 and 16L). S.rwy names the
// flow (its western landing runway: 34L, 22 or 16R) and each aircraft gets its own runway: an arrival lands on the side
// of the airport it comes from (APT.landRwyOf), a departure leaves from the runway of its direction (APT.depRwyOf).
Object.assign(TYPES, RJTT.TYPES);
const LL = p => xy(p[0], p[1]);
const G = RJTT_GROUND;
const EN = (e, n) => [e*M2NM, n*M2NM];                     // metres east and north of the ARP (the map origin) → NM

// ═════════════════════════ runways ═════════════════════════
// a frame along each runway: m from the pavement end a (the low-numbered end), off to the left. Some runway entries
// (14L at K1, 36R at Y1, 36L at Z1) join the pavement just beyond the end of the mapped runway: the frame's paved
// extent (m0 to m1) reaches them.
function rwyFrame(r){
  const a = EN(...r.a), b = EN(...r.b), L = dist(...a, ...b), RU = [(b[0]-a[0])/L, (b[1]-a[1])/L], RN = [-RU[1], RU[0]];
  const rm = (m, off=0) => [a[0] + (RU[0]*m + RN[0]*off)*M2NM, a[1] + (RU[1]*m + RN[1]*off)*M2NM];
  const mOf = p => ((p[0]-a[0])*RU[0] + (p[1]-a[1])*RU[1])/M2NM, offOf = p => ((p[0]-a[0])*RN[0] + (p[1]-a[1])*RN[1])/M2NM;
  const len = r.len, ms = G.rnodes.filter(([id]) => Object.values(G.holds).some(h => h[1] === id && h[2] === r.id)).map(([, e, n]) => mOf(EN(e, n)));
  const m0 = Math.min(0, ...ms.map(m => m - 40)), m1 = Math.max(len, ...ms.map(m => m + 40));
  // no turning pads: every departure entry is at a runway end, and arrivals always have an exit ahead
  const TURN_W = [[30, 0]], TURN_E = [[len - 30, 0]];
  return { id: r.id, lo: r.lo, hi: r.hi, len, m0, m1, thr: r.thr, elev: r.elev, rm, mOf, offOf, RU, TURN_W, TURN_E, TURN_END: { W: 30, E: len - 30 },
    roll: [70, len - 70], ends: true, width: 60 };
}
const RWY_LIST = ['16R34L', '0422', '16L34R', '0523'].map(id => rwyFrame(G.runways.find(r => r.id === id)));
const R0 = RWY_LIST[0];
const rm = R0.rm, mOf = R0.mOf, offOf = R0.offOf, RU = R0.RU;
const RWY_M = R0.len, THR_LO_M = R0.thr['16R'], THR_HI_M = R0.thr['34L'];
const RW_LO = '16R', RW_HI = '34L';
const THR = {}, CRS = {}, THR_ELEV = {};
for (const R of RWY_LIST) {
  THR[R.lo] = R.rm(R.thr[R.lo], 0); THR[R.hi] = R.rm(R.thr[R.hi], 0);
  CRS[R.lo] = brg(...R.rm(0), ...R.rm(R.len)); CRS[R.hi] = norm(CRS[R.lo] + 180);
  THR_ELEV[R.lo] = R.elev[R.lo]; THR_ELEV[R.hi] = R.elev[R.hi];
}
const T_LO = THR[RW_LO], T_HI = THR[RW_HI], CRS_LO = CRS[RW_LO], CRS_HI = CRS[RW_HI];
const crsOf = rw => CRS[rw] ?? CRS_HI;
const ELEV = RJTT.elev;
const ARP = LL(RJTT.arp);
// the runway worked in parallel with it: A and C (16R/34L, 16L/34R), and in the south wind B and D (22 LDA with 23)
const parallelOf = rw => ({ '16R': '16L', '16L': '16R', '34L': '34R', '34R': '34L', '22': '23', '23': '22' })[rw];
// no road crossing, no border fence, no rock
const XING_M = -1e9, XING_SKEW = 0, XING_HW = 0, xingM = o => XING_M;
const FRONTIER = [], R164 = [], ROCK = [], ROCK_TOP = [0, 0];
const TURN_W = R0.TURN_W, TURN_E = R0.TURN_E, TURN_END = R0.TURN_END, TURN_PAD = {};
const RWYS_BY_END = rw => RWY_LIST.find(R => R.lo === rw || R.hi === rw) || R0;

// ═════════════════════════ runway configurations ═════════════════════════
const CFG = RJTT.CONFIGS;
const configOf = rw => ['34L', '34R', '05'].includes(rw) ? 'north' : ['22', '23', '04'].includes(rw) ? 'south' : 'city';
const cfgNow = () => configOf(S.rwy);
const landRwys = (c = cfgNow()) => [CFG[c].land.west, CFG[c].land.east];
const depRwysOf = (c = cfgNow()) => [CFG[c].dep.west, CFG[c].dep.east];

// ═════════════════════════ taxiways, holding points, stands (lemd-ground.js) ═════════════════════════
const inF0 = (e, n) => { const p = EN(e, n); return [mOf(p), offOf(p)]; };
for (const [id, e, n] of G.nodes) gn(id, ...inF0(e, n));
for (const [id, e, n] of G.rnodes) gn(id, ...inF0(e, n));
for (const [a, b, tw, mid] of G.edges) chain(a, mid.map(([e, n]) => inF0(e, n)), b, tw);
const HOLDS = {}, FIL = {};
// Haneda's right-angle taxiways are mapped as straight lines across the runway: the turn onto (or off) them is rounded
// (radius up to 45 m), from the side the aircraft comes from; the departure ends keep the mapped line.
const bend = (k, d) => { const f = G.fil[k], [m0, o0] = f[0], o = f[f.length-1][1], r = Math.min(45, Math.abs(o)), len = G.runways.find(R => R.id === G.holds[k][2]).len;
  if (G.holds[k][6] || r < 20 || m0 < 60 || m0 > len - 60 || f.some(p => Math.abs(p[0] - m0) > 12)) return f;
  return Array.from({ length: 7 }, (_, i) => [m0 - d*r*(1 - Math.sin(i*Math.PI/12)), Math.sign(o)*r*(1 - Math.cos(i*Math.PI/12))]); };
for (const [k, [node, rwy, on, m, off, dirs, end, tw]] of Object.entries(G.holds)) {
  HOLDS[k] = { node, rwy, on, m, off, dirs: dirs.split(','), end: end || null, ref: k.replace(/~\d+$/, ''), tw };
  const Rh = RWY_LIST.find(R => R.id === on) || R0;            // hlink is m/off in its own runway's frame: carry it into R0's
  chain(rwy, (G.hlink[k] || []).map(([m, o]) => { const p = Rh.rm(m, o); return [mOf(p), offOf(p)]; }), node, HOLDS[k].ref);
  FIL[k] = { W: bend(k, 1), E: bend(k, -1) };               // the mapped centreline-to-taxiway curve, used either way
}
// the runway-holding positions: a path point there stops the aircraft until cleared onto or across the runway
for (const [id, rid] of Object.entries(G.hs)) if (GN[id]) GN[id].p.hs = rid;
// stands (parking chart): 1-23 Terminal 1 (JAL group, Skymark), 25-34 its north satellite, 46-73, 81-84 and 501-509
// Terminal 2 (ANA group), 101-155 Terminal 3 (international); 2xx maintenance, 3xx, 4xx, 6xx-8xx remote and cargo, 9xx
// the N area. The remote ones are used for long turnarounds (towed to and from a terminal).
const kindOf = id => { const n = parseInt(id, 10); return n >= 900 ? 'C' : null; };
// each stand's painted lead-in follows its mapped line from the lane (drive-through stands on the remote ramps stop halfway
// along a line from one lane to the next); none is painted where it would cross another lane
const STANDS = G.gates.map(([id, term, [e, n], node, hdg, line]) => { const p = EN(e, n), k = kindOf(id);
  return { id, term: k || term, p, m: mOf(p), off: offOf(p), node, area: k || term === 'R' ? 'remote' : 'civil', occ: null, noLead: !line, h0: hdg,
    line: line ? line.map(([e, n]) => EN(e, n)) : null }; });
STANDS.forEach(s => { s.lp = GN[s.node].p; s.hdg = s.h0 ?? brg(...s.lp, ...s.p); });
// the mapped stand line ends where the nose stops (often the apron's far edge): the stand's point is the aircraft's
// middle, so it sits back from that end by the stop-bar distance of the largest aircraft the stand takes (the stand box
// the scope draws, sized from the spacing to the stands either side as in standSize)
{ const at = new Map();
  for (const t of STANDS) {
    const u = dirv(t.hdg); let lat = Infinity, near = Infinity;
    for (const o of STANDS) { if (o === t) continue;
      const dx = (o.p[0] - t.p[0])/M2NM, dy = (o.p[1] - t.p[1])/M2NM, al = dx*u[0] + dy*u[1], la = Math.abs(dx*u[1] - dy*u[0]);
      if (Math.abs(al) < 30 && la > 10) lat = Math.min(lat, la);
      if (la > 10 || Math.abs(al) > 10) near = Math.min(near, Math.hypot(dx, dy)); }
    const w = clamp(Math.min(isFinite(lat) ? lat : 38, near*1.1) - 1, 30, 82), sb = clamp(w + 6, 24, 80)*0.56 - 4;
    at.set(t, add(t.p, t.hdg + 180, Math.min(sb, Math.max(0, dist(...t.lp, ...t.p)/M2NM - 15))*M2NM));
  }
  for (const [t, p] of at) { t.p = p; t.m = mOf(p); t.off = offOf(p); } }
// shared graph repairs (core): lanes that stop just short of each other joined, junction fillets the paint has but the
// centreline lacks, corner links past kinks, and slightly-too-sharp corners chamfered
joinGaps(); tFillets({ R: 30 }); kinkLinks(); smoothKinks();
const APRONS = G.aprons.map(r => r.map(([e, n]) => inF0(e, n)));
const TERM_NAME = { '1': 'Terminal 1', '1N': 'Terminal 1 satellite', '2': 'Terminal 2', '2R': 'Terminal 2 apron', '3': 'Terminal 3', '3R': 'Terminal 3 apron', R: 'remote stands', C: 'N area' };
// which side of each runway its exits are on (the side the taxiway system is)
for (const R of RWY_LIST) { const o = Object.values(HOLDS).filter(H => H.on === R.id && !H.end).reduce((a, H) => a + Math.sign(H.off), 0); R.side = o >= 0 ? 1 : -1; }

// taxiway names: letters spoken one by one (ZW3 "Zulu Whiskey 3"), digits as numbers; holding points without the ~n suffix
const NATO = { A: 'Alfa', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo', F: 'Foxtrot', G: 'Golf', H: 'Hotel', I: 'India', J: 'Juliett', K: 'Kilo', L: 'Lima', M: 'Mike',
  N: 'November', O: 'Oscar', P: 'Papa', Q: 'Quebec', R: 'Romeo', S: 'Sierra', T: 'Tango', U: 'Uniform', V: 'Victor', W: 'Whiskey', X: 'X-ray', Y: 'Yankee', Z: 'Zulu' };
const twyWords = t => (t.replace(/~\d+$/, '').match(/[A-Z]|\d+/g) || [t]).map(x => NATO[x] || x).join(' ');
const PHON = {};
for (const e of GE) if (e.tw && e.tw !== 'APRON' && !PHON[e.tw]) PHON[e.tw] = twyWords(e.tw);
for (const k of Object.keys(HOLDS)) PHON[k] = twyWords(k);
for (const [id] of G.ihps) PHON[id] = /^N\dHL$/.test(id) ? 'number ' + id[1] + ' hold line' : twyWords(id);
PHON.APRON = 'the apron';

// ── each aircraft's runway. A departure leaves from the runway its holding point is on, otherwise from the departure
// runway of the flow: in the north flow Terminal 4 to 36L and Terminal 4S to 36R (the AIP's standard routes),
// otherwise the one nearer its stand by taxi distance.
const endHolds = rw => Object.keys(HOLDS).filter(k => HOLDS[k].end === rw);
// an intersection departure point for runway rw: a holding point along it (not at its end) whose way on reaches the
// centreline facing the way it departs, without doubling back, with at least 2,000 m of runway ahead (ZW2 for 36L)
const LU_OK = new Map();
function luOk(k, rw){
  const ck = k + rw; if (LU_OK.has(ck)) return LU_OK.get(ck);
  const H = HOLDS[k], R = RWYS_BY_END(rw); let ok = false;
  if (H && H.on === R.id && !H.end) {
    const up = rw === R.lo, pts = [GN[H.node].p, ...holdLink(k), GN[H.rwy].p, ...filOut(k, up ? 'E' : 'W')], n = pts.length, m = R.mOf(pts[n-1]);
    ok = (up ? R.len - m : m) > 2000 && !doublesBack(pts) && Math.abs(angDiff(brg(...pts[n-2], ...pts[n-1]), crsOf(rw))) < 100;
  }
  LU_OK.set(ck, ok); return ok;
}
const routeLen = (from, to) => { const r = route(from, to); return r ? pathLen(r.nodes) : Infinity; };
const fromNode = ac => ac.stand && !ac.leftStand ? ac.stand.node : (nearestNode([ac.x, ac.y], n => !/^R/.test(n.id)) || {}).id;
// a departure leaves from the runway of its holding point, else from the flow's runway for its direction: the western
// departure runway for the west and south, the eastern one for the north and east
function depRwyOf(ac){
  const now = depRwysOf();
  if (ac.cto && ac.depRwy) return ac.depRwy;
  if (ac.hp && HOLDS[ac.hp]) { const r = now.find(r => RWYS_BY_END(r).id === HOLDS[ac.hp].on); if (r) return r; }
  if (ac.depRwy && now.includes(ac.depRwy)) return ac.depRwy;
  return CFG[cfgNow()].dep[gateSide(ac.gate)];
}
// an arrival lands on the side it comes from: west 32L / 18R, east 32R / 18L
const gateSide = gate => (RJTT.DIR[gate] || RJTT.DIR.NE).side;
const landRwyOf = ac => CFG[cfgNow()].land[gateSide(ac.gate)];

// departure entries: the holding points at the departure end of the aircraft's runway, nearest by taxi route
function depHold(ac){
  const rw = depRw(ac), from = fromNode(ac);
  const ks = endHolds(rw); let best = ks[0], bl = Infinity;
  for (const k of ks) { const L = routeLen(from, HOLDS[k].node); if (L < bl) { bl = L; best = k; } }
  return best;
}

// ═════════════════════════ aerodrome drawing ═════════════════════════
// taxiways 30 m; runways 60 m
const AD_SITE = { pave: { w: 30 }, aprons: APRONS, roads: [], buildings: [], twyExtra: [], shoulder: [0, RWY_M], serviceRoad: false, paag: [], floods: [], twyLabels: [], hotspots: [], labels: [] };
const TERM_LABELS = (() => { const by = {}; for (const s of STANDS) if (s.area === 'civil') (by[s.term] ||= []).push(s.p); return Object.entries(by).map(([t, ps]) => [TERM_NAME[t].toUpperCase(), ps.reduce((a, p) => [a[0] + p[0]/ps.length, a[1] + p[1]/ps.length], [0, 0])]); })();
// the lead-on and lead-off lines in map coordinates, worked out once (one per distinct fillet)
let LEADS = null;
const leadPts = () => LEADS || (LEADS = (() => { const seen = new Set(), out = [];
  for (const k in FIL) { const f = FIL[k].W, key = HOLDS[k].on + JSON.stringify(f); if (seen.has(key)) continue; seen.add(key);
    const R = rwyById(HOLDS[k].on); out.push(leadLine(f).map(p => R.rm(...p))); }
  return out; })());
function drawRjtt(){
  const sc = V.scale, mpx = sc/1852, IMG = mapImagery();
  const P2 = p => [sx(p[0]), sy(p[1])];
  const pathP = (pts, close = true) => { cx.beginPath(); pts.forEach((p, i) => cx[i ? 'lineTo' : 'moveTo'](...P2(p))); if (close) cx.closePath(); };
  const lw = m => Math.max(1, m*mpx);
  const rwyPoly = (R, w) => [R.rm(R.m0, -w/2), R.rm(R.m1, -w/2), R.rm(R.m1, w/2), R.rm(R.m0, w/2)];
  if (sc <= 70) { cx.fillStyle = rgba('rwyOut', .9); for (const R of RWY_LIST) { pathP(rwyPoly(R, Math.max(R.width, 2.2/mpx))); cx.fill(); } return; }
  cx.lineJoin = 'round'; cx.lineCap = 'round';
  // aprons, then taxiways (every graph edge), then the runways on top; over the street map the mapped aprons are there
  if (!IMG) {
    cx.fillStyle = C.concrete; for (const a of APRONS) { pathP(a.map(([m, o]) => rm(m, o))); cx.fill(); }
    cx.strokeStyle = C.concrete; cx.lineWidth = lw(60);
    for (const e of GE) { if (e.tw !== 'APRON') continue; pathP([GN[e.a].p, GN[e.b].p], false); cx.stroke(); }
    cx.lineWidth = lw(44); for (const s of STANDS) { pathP(s.line || [s.lp, s.p], false); cx.stroke(); }
    cx.strokeStyle = C.asphalt; cx.lineWidth = lw(30);
    for (const e of GE) { if (e.tw === 'APRON') continue; pathP([GN[e.a].p, GN[e.b].p], false); cx.stroke(); }
    for (const k in FIL) { const R = rwyById(HOLDS[k].on); pathP(FIL[k].W.map(([m, o]) => R.rm(m, o)), false); cx.stroke(); }
  } else {
    const lines = GE.filter(e => e.tw !== 'APRON').map(e => ({ pts: [P2(GN[e.a].p), P2(GN[e.b].p)], w: paveWidth(e.tw) }));
    for (const k in FIL) { const R = rwyById(HOLDS[k].on); lines.push({ pts: FIL[k].W.map(([m, o]) => P2(R.rm(m, o))), w: paveWidth() }); }
    drawPavement(lines, G.buildings.map(b => b.pts.map(([e, n]) => P2(EN(e, n)))), mpx);
  }
  cx.fillStyle = C.rwy;
  for (const R of RWY_LIST) { pathP(rwyPoly(R, R.width)); cx.fill(); }
  if (!IMG) { cx.fillStyle = C.bld; cx.strokeStyle = C.bldEdge; cx.lineWidth = 1; for (const b of G.buildings) { pathP(b.pts.map(([e, n]) => EN(e, n))); cx.fill(); cx.stroke(); } }
  if (sc > 150) {
    cx.fillStyle = C.paint; cx.strokeStyle = C.paint;
    for (const R of RWY_LIST) {
      const hw = R.width/2 - 1.5, quad = (m1, o1, m2, o2) => { pathP([R.rm(m1, o1), R.rm(m2, o1), R.rm(m2, o2), R.rm(m1, o2)]); cx.fill(); };
      cx.lineWidth = lw(0.9); pathP([R.rm(0, hw), R.rm(R.len, hw)], false); cx.stroke(); pathP([R.rm(0, -hw), R.rm(R.len, -hw)], false); cx.stroke();
      cx.setLineDash([30*mpx, 20*mpx]); pathP([R.rm(R.thr[R.lo] + 100, 0), R.rm(R.thr[R.hi] - 100, 0)], false); cx.stroke(); cx.setLineDash([]);
      // ICAO Annex 14: threshold stripes (16 on a 60 m runway), aiming point at 400 m, touchdown zone bars in threes, twos
      // and ones to 900 m, arrows down the centreline before each displaced threshold (all four landing thresholds)
      for (const [m0, dir] of [[R.thr[R.lo], 1], [R.thr[R.hi], -1]]) {
        quad(m0, -hw, m0 + dir*3, hw);
        for (let i = 0; i < 8; i++) for (const k of [-1, 1]) { const o = k*(3 + i*(hw - 3)/8); quad(m0 + dir*6, o, m0 + dir*36, o + k*1.8); }
        for (const k of [-1, 1]) quad(m0 + dir*400, k*10, m0 + dir*460, k*20);
        for (const [d, n] of [[150, 3], [300, 3], [600, 2], [750, 2], [900, 1]]) for (const k of [-1, 1]) for (let j = 0; j < n; j++) {
          const o = k*(10 + j*3.3); quad(m0 + dir*d, o, m0 + dir*(d + 22.5), o + k*1.8);
        }
        const pre = dir > 0 ? m0 : R.len - m0;
        if (pre > 60) {
          cx.lineWidth = lw(0.9);
          for (let d = 30; d < pre - 15; d += 60) { const m = m0 - dir*d; pathP([R.rm(m - dir*18, 0), R.rm(m, 0)], false); cx.stroke(); pathP([R.rm(m - dir*8, -3), R.rm(m, 0), R.rm(m - dir*8, 3)], false); cx.stroke(); }
          for (const k of [-1, 1]) { const m = m0 - dir*8; pathP([R.rm(m - dir*10, k*8), R.rm(m, k*12), R.rm(m - dir*10, k*16)], false); cx.stroke(); }
        }
      }
      for (const [rw, m0] of [[R.lo, R.thr[R.lo] + 60], [R.hi, R.thr[R.hi] - 60]]) drawRwyDesignator(...P2(R.rm(m0, 0)), rw, crsOf(rw), Math.max(9, 16*mpx));
    }
    // lead-on and lead-off lines: the mapped fillet curves carried over the runway to its centreline
    { const leads = leadPts().map(l => l.map(p => P2(p))); groundLines(lw(0.35), () => leads.forEach(strokeSmooth)); }
    // taxiway centrelines, stopping at the runway edges
    paintEdgeLines(lw(0.35));
    // runway holding positions (pattern A): two solid and two dashed lines across the taxiway, parallel to the runway
    for (const [id, rid] of Object.entries(G.hs)) {
      const n = GN[id]; if (!n) continue; const R = rwyById(rid), m = R.mOf(n.p), o = R.offOf(n.p), s = Math.sign(o);
      for (const [d, dash] of [[0.9, false], [0.3, false], [-0.3, true], [-0.9, true]]) { cx.setLineDash(dash ? [mpx + 1, mpx + 1] : []); pathP([R.rm(m - 11, o + s*d), R.rm(m + 11, o + s*d)], false); cx.stroke(); }
      cx.setLineDash([]);
    }
    // stand lead-in lines and numbers
    groundLines(lw(0.3), () => { for (const s of STANDS) if (!s.noLead) { pathP(s.line || [s.lp, s.p], false); cx.stroke(); } });
    cx.save(); if (IMG) clipOut(G.buildings.map(b => b.pts.map(([e, n]) => P2(EN(e, n))))); drawStandDetail(null, null, mpx, false); cx.restore();   // stand paint stops at the terminal walls
    drawGroundSigns();
  }
}
// lights and terminal names: drawn every frame over the airfield layer (in the dark theme the lights add their glow to
// what is under them, so they can't go in the layer)
function drawRjttTop(){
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
const DIR = RJTT.DIR, GATES = Object.keys(DIR);
// each direction's arrival for a landing runway (the other ends take their flow's runway on the same side)
const landOn = (g, rw) => RJTT.STAR_OF[g][rw] ? rw : CFG[configOf(rw)].land[gateSide(g)];
const rjStar = (g, rw) => RJTT.STAR_OF[g][landOn(g, rw)];
const STAR_OF = (g, rw = CFG[cfgNow()].land[gateSide(g)]) => RJTT.STARS[rjStar(g, rw)];
const STAR_FIXES = new Set(Object.values(RJTT.STARS).flatMap(s => s.pts.map(p => p[0])));
const SID_ENDS = new Set(Object.values(RJTT.SIDS).map(s => s.pts[s.pts.length - 1][0]));
for (const [id, p] of Object.entries(RJTT.FIX)) wp(id, p[0], p[1], STAR_FIXES.has(id) || SID_ENDS.has(id) ? {} : { minor: true });
for (const [id, n] of Object.entries(RJTT.NAV)) wp(id, ...n.p, { note: `${n.name} ${n.freq}` });
const RADAR_REF = ARP;
for (const [id, h] of Object.entries(RJTT.HOLDS_AIR)) if (WP[id]) WP[id].hold = { inb: h.inb, min: h.min, left: h.turn === 'L' };
const starFrom = (g, rw) => STAR_OF(g, rw).pts.map(p => p[0]);
const starAltAt = (g, rw) => { const a = STAR_OF(g, rw).pts.find(p => p[1]); return a ? a[1] : 13000; };
const holdFix = (g, rw) => { const p = starFrom(g, rw); return [...p].reverse().find(id => WP[id].hold) || p[0]; };
const ENTRY = {}, ENTRY_ALT = {}, PRE_ALT = {}, HOLD_AT = {};
for (const g of GATES) {
  ENTRY[g] = WP[DIR[g].entry].p;
  Object.defineProperty(ENTRY_ALT, g, { enumerable: true, get: () => Math.max(11000, starAltAt(g)) });
  Object.defineProperty(PRE_ALT, g, { enumerable: true, get: () => ENTRY_ALT[g] + 12000 });
  Object.defineProperty(HOLD_AT, g, { enumerable: true, get: () => holdFix(g) });
}

// ── approaches: from 3 NM outside the intermediate fix to the threshold on a 3° path, through the final approach fixes
// (the offset RNP 16R). The LDA 22 runs in on 269°T and turns visually onto the runway at its missed approach point.
const FINAL = {};
for (const [rw, I] of Object.entries(RJTT.ILS)) {
  const thr = THR[rw], elev = THR_ELEV[rw], ifp = WP[I.ifx].p;
  let mid = I.faf.map(id => WP[id].p);
  if (I.mapt) {             // the point on the offset course that leaves `mapt` NM to run: BONDO is maptDist NM out
    const u = brg(...WP[I.from.BACON[1][0]].p, ...ifp); mid = [add(ifp, u, I.maptDist - I.mapt)];
  }
  const out = brg(...(mid[0] || thr), ...ifp);
  const F = { pts: [add(ifp, out, 3), ifp, ...mid, thr], elev, entry: I.ifx, entryName: I.ifx, name: I.name, alt: I.ifAlt,
    decName: 'four miles', decNM: 4, decMin: 2.6, minAlt: Math.round((elev + 1000)/100)*100, minRate: 300, missed: [I.missed[0]], missAlt: I.missed[1],
    mins: rw === '22' ? { vis: 6000, ceil: 1000 } : rw === '23' ? { vis: 800, ceil: 400 } : rw === '16R' ? { vis: 1600, ceil: 650 } : { vis: 550, ceil: 200 },
    phrase: r => `cleared ${I.name.replace(/ Z | /, ' ').replace(/ \d\d[LR]?$/, '')} approach runway ${r}`, read: r => `cleared approach ${r}`,
    decCall: r => `${APT.tower[0]}, four miles, runway ${r}`, decNeed: 'Four miles, needs landing clearance', decFail: 'not visual at the decision altitude' };
  F.minText = `${F.minAlt.toLocaleString('en-GB')} ft`;
  F.alts = F.pts.map((p, i) => i === F.pts.length - 1 ? elev + 50 : I.ifAlt);
  F.cum = new Array(F.pts.length).fill(0); for (let i = F.pts.length - 2; i >= 0; i--) F.cum[i] = F.cum[i+1] + dist(...F.pts[i], ...F.pts[i+1]);
  const meet = (I.ifAlt - elev - 50)/318;                    // 3° = 318 ft per NM
  F.prof = [[0, elev + 50], [meet, I.ifAlt], [F.cum[0] + 1, I.ifAlt]];
  FINAL[rw] = F;
}
// ── from the STAR end to the intermediate fix: the approach chart's initial segment
const APP_ENDS = ['34L', '34R', '05', '22', '23', '04', '16L', '16R'];
const routeFor = (g, rw) => { const r = landOn(g, rw), star = starFrom(g, r), I = RJTT.ILS[r], last = star[star.length - 1], seg = I.from[last] || [];
  return [...star, ...seg.map(p => p[0]), I.ifx].filter((id, i, a) => i === 0 || id !== a[i-1]); };
const ARR_ROUTE = Object.fromEntries(GATES.map(g => [g, Object.fromEntries(APP_ENDS.map(rw => [rw, routeFor(g, rw)]))]));
// the altitudes cleared arrivals descend with: the flow's STARs, then the initial segments and intermediate fixes
const ARR_ALT = Object.fromEntries(['north', 'south', 'city'].map(c => {
  const m = arrAltOf(GATES.map(g => STAR_OF(g, CFG[c].land[gateSide(g)])));
  for (const rw of landRwys(c)) { const I = RJTT.ILS[rw]; for (const seg of Object.values(I.from)) for (const [id, a] of seg) if (m[id] == null) m[id] = a; if (m[I.ifx] == null) m[I.ifx] = I.ifAlt; }
  return [c, m];
}));

// ── departures: the RNAV SID of each direction off each runway
const sidName = (gate, rwy) => { const by = RJTT.SID_OF[gate] || RJTT.SID_OF.NE, rw = rwy || depRw(); return by[rw] || by[CFG[configOf(rw)].dep[gateSide(gate)]] || Object.values(by)[0]; };
const sidSpoken = n => (RJTT.SIDS[n] || {}).spoken || n;
const sidTopOf = n => Math.min(13000, Math.max(...((RJTT.SIDS[n] || {}).pts || [[0, 13000]]).map(p => p[1] || 0)));
const exitRoute = (g, rwy) => RJTT.SIDS[sidName(g, rwy)].pts.map(p => p[0]);
const EXIT_ROUTE = {}, EXIT_FIX = {};
for (const g of GATES) {
  Object.defineProperty(EXIT_ROUTE, g, { enumerable: true, get: () => exitRoute(g, depRw()) });
  Object.defineProperty(EXIT_FIX, g, { enumerable: true, get: () => { const r = exitRoute(g, depRw()); return r[r.length - 1]; } });
}
const NEXT_UNIT = Object.fromEntries(GATES.map(g => [g, RJTT.CTR[DIR[g].ctr]]));
const relUnit = ac => 'Tokyo Control';
const TEL = RJTT.TEL;
const isMil = ac => false;
const gateFor = ap => RJTT.PLACE_DIR[ap] || 'NE';

// ═════════════════════════ schedule ═════════════════════════
const withGate = x => ({ ...x, gate: x.gate || gateFor(x.k === 'ARR' ? x.o : x.d) });
const TIMETABLE = RJTT.TIMETABLE;
const REGS = {};
const LONG_STAY = RJTT.LONG_STAY;
const EXTRA = RJTT.EXTRA.map(withGate);
const EXERCISES = Object.fromEntries(Object.entries(RJTT.EXERCISES).map(([k, e]) => ['j' + k, { ...e, sched: e.sched.map(withGate) }]));
const WX_PRESETS = RJTT.WX_PRESETS;

// ═════════════════════════ weather rules ═════════════════════════
const TURB_TABLE = {};
const minsOk = (w, rw) => { const m = (FINAL[rw] || FINAL['34L']).mins; return w.vis >= m.vis && w.ceil >= m.ceil; };
const sraMinsOk = w => minsOk(w, '34L');
// north wind unless the tailwind on 34 reaches 5 kt and the south is better. In a south wind between 15:00 and 19:00 in
// Tokyo (06:00 to 10:00Z), in good weather, the city approaches to 16L and 16R are used.
function rwyFor(w){
  const north = { land: '34L', dep: '05' };
  if (w.vrb || w.spd < 5) return north;
  const n = windComp(w, crsOf('34L')), s = windComp(w, crsOf('16R'));
  if (n.headG > -5 || s.head <= n.head) return north;
  const h = typeof S !== 'undefined' && S.start ? new Date(simMs()).getUTCHours() : -1;
  if (h >= 6 && h < 10 && w.vis >= 5000 && w.ceil >= 1000 && Math.abs(windComp(w, crsOf('16R')).crossG) < 20) return { land: '16R', dep: '22' };
  return { land: '22', dep: '16R' };
}
const depFor = rw => CFG[configOf(rw)].dep.west;

// ═════════════════════════ engine hooks ═════════════════════════
// the terminal: international flights Terminal 3, domestic JAL group and Skymark Terminal 1, ANA group Terminal 2
const intl = ac => !/^R[JO]/.test((ac.kind === 'ARR' ? ac.o : ac.d) || ac.o || ac.d || 'RJ');
const termOf = ac => { const a = ac.cs.slice(0, 3); return intl(ac) ? '3' : ['ANA', 'ADO', 'SNJ', 'SFJ'].includes(a) ? '2' : ['JAL', 'SKY', 'JTA'].includes(a) ? '1' : '3'; };
const TERM_ALT = { '1': ['1N'], '2': ['2R'], '3': ['3R'] };
const flowText = c => `land ${landRwys(c).join(' and ')}, depart ${depRwysOf(c).join(' and ')}`;
const APT = {
  get arrAlt(){ return ARR_ALT[cfgNow()]; },   // the flow's STAR and initial approach altitudes
  icao: 'RJTT', name: 'Tokyo Haneda', coordName: 'Haneda', radarName: 'HND', utcOff: 9, tz: 'Asia/Tokyo',
  radar: [RJTT.UNITS.app.name, RJTT.UNITS.app.freq], depRadar: [RJTT.UNITS.dep.name, RJTT.UNITS.dep.freq.west],
  // Tokyo Tower has a frequency for each runway: the one for the flow's western landing runway
  get tower(){ return [RJTT.UNITS.twr.name, RJTT.UNITS.twr.freq[S.rwy] || RJTT.UNITS.twr.freq['34L']]; },
  gnd: [RJTT.UNITS.gnd.name, RJTT.UNITS.gnd.freq], del: RJTT.UNITS.del ? [RJTT.UNITS.del.name, RJTT.UNITS.del.freq] : null,
  runways: RWY_LIST, rwyHalfWidth: 30,
  ihps: G.ihps.map(([id, node]) => ({ id, node })),
  xing: false, drawnTown: false, ta: RJTT.TA, initClimb: 13000, gaAlt: 4000, appAlt: 5000, handoffNM: 15, climbFL: 200, divertAlt: 10000,
  area: { dep: 50, arr: 100, div: 50 }, roll: [70, RWY_M - 70], defRwy: '34L', defWx: 'north',
  appName: 'instrument approach', appShort: 'APP', minsText: 'weather below the approach minima', reqApp: rw => (FINAL[rw] || FINAL['34L']).name.replace(/ \d\d[LR]?$/, '') + ' approach',
  minsLong: 'Weather is below the approach minima (ILS 200 ft and RVR 550 m; LDA 22: 1,000 ft and 6 km).',
  liveName: 'Haneda', atisFreq: RJTT.UNITS.atis.freq, turbName: 'Haneda',
  sessionHours: Array.from({ length: 18 }, (_, i) => (i + 21) % 24),   // 2100Z to 1400Z: 06:00 to 23:00 in Tokyo
  view: { app: [0, 0, 90], twr: [0, 0, 4.4], gnd: [mOf(EN(100, -250)), offOf(EN(100, -250)), 5200, 5200] },
  minsOk,
  // the two flows: S.rwy is the flow's west landing runway; every aircraft gets its own runway
  toVis: 125,   // departures continue in low visibility procedures (RVR 125 m)
  splitRwy: true, rwyFor, depFor, configOf,
  rwyConfigs: ['north', 'south', 'city'].map(c => ({ key: c, name: CFG[c].name, land: CFG[c].land.west, lands: landRwys(c), deps: depRwysOf(c) })),
  depRwyOf, landRwyOf,
  activeRwys: () => [...landRwys(), ...depRwysOf()],
  depRwys: () => depRwysOf(),
  appRwys: () => landRwys(),
  // independent parallel approaches (two arrivals cleared to the two runways of a pair, on the published initial segments,
  // 1,000 ft apart at their intermediate fixes, or on the localisers), and departures off the two departure runways close
  // in, on diverging SIDs
  sepOk: (a, b, d) => (a.kind === 'ARR' && b.kind === 'ARR' && a.app && b.app && parallelOf(a.app) === b.app && Math.max(dist(a.x, a.y, ...ARP), dist(b.x, b.y, ...ARP)) < 22)
    || (a.kind === 'DEP' && b.kind === 'DEP' && a.depRwy && b.depRwy && a.depRwy !== b.depRwy && dist(a.x, a.y, ...ARP) < 8 && dist(b.x, b.y, ...ARP) < 8),
  // the SID of the aircraft's own runway
  exitRouteOf: ac => exitRoute(ac.gate, ac.depRwy || depRw(ac)),
  // departures need no individual release from Tokyo Control
  needRel: ac => false,
  sidAlt: ac => sidTopOf(ac.sid),
  // stands: the airline's terminal. Remote and cargo stands only for long turnarounds (towed in)
  remoteAreas: ['remote'],
  areaNames: { civil: 'terminal stands', remote: 'remote and cargo stands' },
  termName: t => (TERM_NAME[t] || 'Terminal ' + t).replace(/^./, c => c.toUpperCase()),
  remoteWord: s => s.term === 'C' ? 'N area stand' : 'remote stand',
  prefArea: ac => { const t = termOf(ac); return { key: t, name: TERM_NAME[t], has: s => s.term === t }; },
  standFor: ac => { const t = termOf(ac); return standAt(ac, t) || (TERM_ALT[t] || []).reduce((a, x) => a || standAt(ac, x), null); },
  // first descent: the STAR hold's level, higher from the north
  inboundAlt: g => g === 'N' || g === 'NE' ? 9000 : 8000,
  divertTo: ac => gateSide(ac.gate) === 'east' ? ['Narita', 'POLIX'] : ['Nagoya', 'XAC'],
  firstAlt: g => ENTRY_ALT[g] - 2000,
  rolledCall: 'request taxi',
  vacExits: ac => { const rw = ac.app || landRw(ac), R = RWYS_BY_END(rw), m = R.mOf([ac.x, ac.y]), dir = rw === R.lo ? 1 : -1;
    const ks = exitsFor(rw).filter(k => (HOLDS[k].m - m)*dir > 30), mine = ks.filter(k => Math.sign(HOLDS[k].off) === R.side);
    return (mine.length ? mine : ks).slice(0, 4); },
  vacPrefs: (st, ac) => exitsFor(ac && (ac.app || landRw(ac)) || S.rwy),
  exitFor,
  lineUpWords: hp => 'line up and wait',
  terrain: null,
  restricted: null,
  drawAirport: drawRjtt, drawAirportTop: drawRjttTop,
  gaEarly(ac, rw){},
  // missed approach: the chart's route and altitude, turning the way the chart turns
  gaTurn(ac){ const rw = ac.gaRwy, F = FINAL[rw] || FINAL['34L']; if (ac.alt > ELEV + 1500 || dist(ac.x, ac.y, ...(THR[rw] || ARP)) > 3) { ac.gaTurn = true; ac.mode = 'NAV'; ac.route = F.missed.slice(); ac.turnDir = (RJTT.ILS[rw] || {}).turn || 0; ac.tgtAlt = ac.cleared = Math.max(ac.cleared || 0, F.missAlt); } },
  // RNAV SIDs: straight ahead on the runway track, then the route from 500 ft
  liftoff(ac){ ac.tgtHdg = Math.round(crsOf(ac.depRwy)); ac.turnDir = 0; },
  depTurn(ac){ if (!ac.turned && ac.alt >= ELEV + 500) ac.turned = true; },
  depClear: ac => !!ac.turned,
  shear(ac, rw, w){ return (w.cb && Math.random() < 0.15) || (turbExcess(w) > 4 && Math.random() < 0.2) ? 'windshear on short final' : null; },
  shearWhy: rw => S.wx.cb ? 'microburst alert on final' : 'windshear on short final',
  faceHold: (st, f) => depHold({ stand: st, leftStand: false, x: st.p[0], y: st.p[1] }),
  faceWord: f => f,
  faceHdg: (st, f) => norm(laneDir(st, f) + 180),          // taxilanes run every way here: name the face by the compass
  // the departure-end holding points of the aircraft's runway nearest it, then the other departure runway's
  taxiHolds: (south, ac) => { const rw = ac ? depRw(ac) : depRw(), p = ac ? (ac.stand && !ac.leftStand ? ac.stand.lp : [ac.x, ac.y]) : ARP;
    const near = ks => ks.sort((a, b) => dist(...p, ...GN[HOLDS[a].node].p) - dist(...p, ...GN[HOLDS[b].node].p));
    const other = depRwysOf().find(r => r !== rw), rec = ac && depHold(ac);
    // and the nearest intersection departure points (one per holding position)
    const isx = near(Object.keys(HOLDS).filter(k => luOk(k, rw))).filter((k, i, a) => a.findIndex(j => HOLDS[j].node === HOLDS[k].node) === i);
    return [...new Set([rec, ...near(endHolds(rw)).slice(0, 2), ...isx.slice(0, 2), ...near(endHolds(other)).slice(0, 1)].filter(Boolean))].slice(0, 6); },
  luOk: (k, rw) => luOk(k, rw),
  taxiHint: rw => ({ '34R': 'Runway 34R departures enter at Charlie 1 and Charlie 2 at the south end.', '05': 'Runway 05 departures enter at Delta 1 and Delta 2 at the south-west end.',
    '16R': 'Runway 16R departures enter at Alfa 16 and Lima 16 at the north-west end.', '16L': 'Runway 16L departures enter at Charlie 13 and Charlie 14 at the north end.',
    '22': 'Runway 22 departures enter at Bravo 13, Bravo 14 and Tango 14 at the north-east end.' })[rw] + ' The crew lines up straight onto the runway; the other departure runway is listed too.',
  // medical diversions: flights crossing Japan at cruise
  diverts: [{ cs: 'CPA580', t: 'A35K', o: 'VHHH', gate: 'SS', to: 'Sapporo' }, { cs: 'KAL714', t: 'A333', o: 'RKSI', gate: 'SW', to: 'Honolulu' },
    { cs: 'ANA471', t: 'B738', o: 'ROAH', gate: 'S', to: 'Sendai' }, { cs: 'UAL838', t: 'B789', o: 'KSFO', gate: 'E', to: 'Manila' }],
  airports: RJTT.AIRPORTS, via: {},
  airlineIcao: RJTT.AIRLINE_ICAO, airlineType: RJTT.AIRLINE_TYPE, defType: 'B738',
  placeIcao: RJTT.PLACES,
  // ICAO phraseology from the engine, with Haneda's own: the SID's stop altitude in the clearance, start-up and push
  // and spots rather than stands
  phr: {
    push: (ac, dn, face) => { const top = sidTopOf(ac.sid);
      return [`cleared to ${dn} via ${sidSpoken(ac.sid)} departure, runway ${depRw(ac)}, climb ${altWords(top)}, squawk ${ac.sqk}, start-up and push back approved, facing ${faceSay(ac, face)}, QNH ${S.wx.qnh}`,
        `cleared ${dn}, ${sidSpoken(ac.sid)}, runway ${depRw(ac)}, altitude ${altShort(top)}, squawk ${ac.sqk}, start and push approved facing ${faceSay(ac, face)}, QNH ${S.wx.qnh}`]; },
    startReq: ac => `${RJTT.UNITS.gnd.name}, spot ${ac.stand.id}, ${ac.perf.name} to ${AP[ac.d] ? AP[ac.d][2] : ac.d}, information ${phonetic(S.atis)}, request start-up and push back`,
    checkIn: ac => { const star = (RJTT.STARS[rjStar(ac.gate, ac.app || landRw(ac))] || {}).spoken;
      return `${APT.radar[0]}, ${greet()}, ${altShort(Math.round(ac.alt/100)*100)} descending ${altShort(ac.tgtAlt)}, ${star ? star + ' arrival' : 'inbound ' + ac.route[0]}, information ${phonetic(S.atis)}`; },
    vacated: ac => `${RJTT.UNITS.gnd.name}, runway ${rwyName(ac.rwyId)} vacated via ${PHON[ac.exit] || ac.exit.replace(/~\d+$/, '')}, request taxi${ac.stand ? ' to spot ' + ac.stand.id : ''}`,
    taxiIn: (ac, st, vw) => { const k = xingAhead(ac), hs = k >= 0 ? `, hold short runway ${rwyName(ac.path.pts[k].hs)}` : '', via = vw.length ? ' via ' + vw.map(t => PHON[t] || t).join(', ') : '';
      return [`taxi to spot ${st.id}${via}${hs}`, `spot ${st.id}${via}${hs}`]; },
    taxiHold: (ac, h, vw) => { const via = vw.length ? ' via ' + vw.map(t => PHON[t] || t).join(', ') : '', r = h.rwy ? rwyName(HOLDS[h.id].on) : null, at = hpWords(h.id);
      return r ? [`taxi to holding point ${at}${via}, hold short runway ${r}`, `holding point ${at}${via}, holding short ${r}`] : [`taxi to holding point ${at}${via}`, `holding point ${at}${via}`]; },
    atHoldPt: (ac, h) => h.rwy ? `holding short runway ${rwyName(HOLDS[h.id].on)} at ${hpWords(h.id)}` : `holding at ${hpWords(h.id)}`
  },
  atisPanel(w){
    const c = cfgNow(), cw = Math.max(...landRwys(c).map(r => Math.abs(windComp(w, crsOf(r)).crossG))), bad = !landRwys(c).every(r => minsOk(w, r)), r = rwyFor(w);
    return `<div class="warnline${bad ? ' bad' : ''}">${CFG[c].name}: ${flowText(c)}${configOf(r.land) !== c ? ` (the wind and time of day favour ${CFG[configOf(r.land)].name.toLowerCase()})` : ''} · ${bad ? 'below an approach minimum' : 'simultaneous approaches'} · crosswind ${Math.round(cw)} kt. Arrivals from the west and south land on ${CFG[c].land.west}, from the north and east on ${CFG[c].land.east}.</div>`;
  },
  atisLines({ w, L, E, wind, vis, cloud }){
    const c = cfgNow();
    const out = [
      `This is Tokyo International information ${L}, time ${zt(S.t).slice(0,5).replace(':', '')}.`,
      `${landRwys(c).map(r => FINAL[r].name.replace(/ \d\d[LR]?$/, '') + ' runway ' + r + ' approach').join(' and ')}. Departure runways ${depRwysOf(c).join(' and ')}.`,
      `Surface wind ${wind}. Visibility ${vis}. ${cloud}.`,
      `Temperature ${w.temp}, dew point ${w.dew}. QNH ${w.qnh} hectopascals.`
    ];
    out.push('Simultaneous approaches in progress.');
    if (c === 'north') out.push('Noise abatement: do not fly over the Kawasaki industrial area below 3,000 feet.');
    if (turbExcess(w) > 0 || w.cb) out.push('Windshear and moderate turbulence reported on final.');
    if (E && E.ws) out.push(`Windshear reported on final runway ${E.ws.rw} at ${zt(E.ws.t).slice(0,5).replace(':', '')}, ${E.ws.text}.`);
    if (E && E.rwyBlock) out.push(`Runway ${blockRw()} closed: ${E.rwyBlock.why}. Expect delays.`);
    out.push(`Acknowledge receipt of information ${L} and advise aircraft type and spot on first contact.`);
    return out;
  },
  // the website: home hero, previews, scenario cards and Academy figures
  site: {
    hero: () => [
      ['JAL628', 35.30, 140.02, 340, 180, PAL.light.arr], ['ANA54', 35.33, 140.07, 340, 180, PAL.light.arr], ['SKY512', 35.20, 139.90, 30, 230, PAL.light.arr],
      ['JAL313', 35.45, 139.85, 200, 210, PAL.light.dep], ['ANA249', 35.68, 139.95, 70, 220, PAL.light.dep],
      ['UAL875', 35.90, 140.60, 250, 440, 'rgba(60,75,95,.7)'], ['KAL707', 34.95, 139.20, 60, 430, 'rgba(60,75,95,.7)'], ['CPA548', 34.70, 139.60, 20, 420, 'rgba(60,75,95,.7)']
    ],
    demo(mk, park){
      const fin = add(THR['34L'], norm(CRS['34L'] + 180), 2.6), fin2 = add(THR['34R'], norm(CRS['34R'] + 180), 4.2), out = add(THR['05'], CRS['05'], 4.5), inb = add(WP.ARLON.p, 160, 6);
      const hk = endHolds('34R')[0], hp = GN[HOLDS[hk].node].p;
      const sp = (t, i) => STANDS.filter(s => s.term === t)[i].id;
      return [
        mk('JAL509', 'A35K', 'DEP', park(sp('1', 3), { need: null, reqAt: 99999 })), mk('ANA249', 'B772', 'DEP', park(sp('2', 4), { need: null, reqAt: 99999 })),
        mk('SKY705', 'B738', 'DEP', park(sp('1', 8), { need: null, reqAt: 99999 })), mk('KAL2104', 'A333', 'DEP', park(sp('3', 2), { need: null, reqAt: 99999 })),
        mk('ANA471', 'B789', 'DEP', { ground: true, state: 'HOLDPT', hp: hk, x: hp[0], y: hp[1], hdg: CRS['34R'], gs: 0 }),
        mk('JAL628', 'B738', 'ARR', { state: 'FINAL', mode: 'FINAL', app: '34L', freq: 'TWR', x: fin[0], y: fin[1], hdg: CRS['34L'], alt: ELEV + 830, gs: 145, vs: -750, o: 'RJFT' }),
        mk('ANA54', 'B772', 'ARR', { state: 'FINAL', mode: 'FINAL', app: '34R', freq: 'TWR', x: fin2[0], y: fin2[1], hdg: CRS['34R'], alt: ELEV + 1330, gs: 150, vs: -750, o: 'RJCC' }),
        mk('JAL313', 'A359', 'DEP', { state: 'CLIMB', x: out[0], y: out[1], hdg: 42, alt: ELEV + 3000, gs: 210, vs: 2000, tgtAlt: 13000, d: 'RJFF' }),
        mk('ANA992', 'B789', 'ARR', { state: 'INBOUND', x: inb[0], y: inb[1], hdg: 340, alt: 9000, gs: 250, vs: -1000, tgtAlt: 5000, o: 'RJCB' })
      ];
    },
    thumb(k, zoom, W){
      if (k === 'app') return v => { v.scale *= 1.3; };
      if (k === 'twr') { const c = EN(0, -300); return v => { v.cx = c[0]; v.cy = c[1]; v.scale = W/5; }; }
      const c = zoom === 'apron' ? STANDS.find(s => s.id === '14').p : EN(0, -300);
      return v => { v.cx = c[0]; v.cy = c[1]; v.scale = W/((zoom === 'apron' ? 800 : 5200)*M2NM); };
    },
    figHold: 'ARLON', emergHp: 'C1',
    figConsole: v => { v.scale *= 1.2; },
    cmdHint: 'Command, e.g. JAL628 APP 34L · JAL313 TAXI D1 · ANA54 CROSS · / to focus, Tab cycles flights'
  }
};
// no maintenance hangars are modelled at Haneda yet
APT.hangars = [];
