// ═════════════════════════ Atlanta Hartsfield-Jackson (KATL) airport profile for the engine ═════════════════════════
// Builds every global the engine reads from the chart data in katl.js (KATL) and the OpenStreetMap aerodrome in
// katl-ground.js (metres east and north of the ARP). Atlanta has five runways (two close parallel pairs and a runway to the south), so it is the
// engine's multi-runway airport: APT.runways lists each with its own frame (metres from its low end, offset to the
// left), S.rwy is the landing runway and S.depRwy the departure runway (normally land 26R, depart 26L). The single-
// runway globals (rm, mOf, offOf, RW_LO/RW_HI, THR_*) describe 9R/27L, the runway the website figures show.
// Arrivals on 26R reach the terminals only by crossing 26L (and those on 27L by crossing 27R): taxiing traffic holds short of every runway in use
// until cleared to cross (CROSS).
Object.assign(TYPES, KATL.TYPES);
const LL = p => xy(p[0], p[1]);
const G = KATL_GROUND;
const EN = (e, n) => [e*M2NM, n*M2NM];                     // metres east and north of the ARP (the map origin) → NM

// ═════════════════════════ runways ═════════════════════════
// a frame along each runway: m from the pavement end a (the low-numbered end), off to the left
function rwyFrame(r){
  const a = EN(...r.a), b = EN(...r.b), L = dist(...a, ...b), RU = [(b[0]-a[0])/L, (b[1]-a[1])/L], RN = [-RU[1], RU[0]];
  const rm = (m, off=0) => [a[0] + (RU[0]*m + RN[0]*off)*M2NM, a[1] + (RU[1]*m + RN[1]*off)*M2NM];
  const mOf = p => ((p[0]-a[0])*RU[0] + (p[1]-a[1])*RU[1])/M2NM, offOf = p => ((p[0]-a[0])*RN[0] + (p[1]-a[1])*RN[1])/M2NM;
  const len = r.len;
  // no turning pads: every entry used for departure is at a runway end, and arrivals always have an exit ahead
  const TURN_W = [[30, 0]], TURN_E = [[len - 30, 0]];
  return { id: r.id, lo: r.lo, hi: r.hi, len, thr: r.thr, elev: r.elev, rm, mOf, offOf, RU, TURN_W, TURN_E, TURN_END: { W: 30, E: len - 30 },
    roll: [70, len - 70], ends: true, width: 46 };
}
const RWY_LIST = ['9R27L', '9L27R', '8R26L', '8L26R', '1028'].map(id => rwyFrame(G.runways.find(r => r.id === id)));
const R0 = RWY_LIST[0];
const rm = R0.rm, mOf = R0.mOf, offOf = R0.offOf, RU = R0.RU;
const RWY_M = R0.len, THR_LO_M = R0.thr['9R'], THR_HI_M = R0.thr['27L'];
const RW_LO = '9R', RW_HI = '27L';
const THR = {}, CRS = {}, THR_ELEV = {};
for (const R of RWY_LIST) {
  THR[R.lo] = R.rm(R.thr[R.lo], 0); THR[R.hi] = R.rm(R.thr[R.hi], 0);
  CRS[R.lo] = brg(...R.rm(0), ...R.rm(R.len)); CRS[R.hi] = norm(CRS[R.lo] + 180);
  THR_ELEV[R.lo] = R.elev[R.lo]; THR_ELEV[R.hi] = R.elev[R.hi];
}
const T_LO = THR[RW_LO], T_HI = THR[RW_HI], CRS_LO = CRS[RW_LO], CRS_HI = CRS[RW_HI];
const crsOf = rw => CRS[rw] ?? CRS_HI;
const ELEV = KATL.elev;
const ARP = LL(KATL.arp);
const parallelOf = rw => ({ '8L': '8R', '8R': '8L', '26L': '26R', '26R': '26L', '9L': '9R', '9R': '9L', '27L': '27R', '27R': '27L' })[rw];
// no road crossing, no border fence, no rock
const XING_M = -1e9, XING_SKEW = 0, XING_HW = 0, xingM = o => XING_M;
const FRONTIER = [], R164 = [], ROCK = [], ROCK_TOP = [0, 0];
const TURN_W = R0.TURN_W, TURN_E = R0.TURN_E, TURN_END = R0.TURN_END, TURN_PAD = {};

// ═════════════════════════ taxiways, holding points, gates (katl-ground.js) ═════════════════════════
// the taxi graph keeps the engine's frame (4R/22L) for its m/off; positions are exact
const inF0 = (e, n) => { const p = EN(e, n); return [mOf(p), offOf(p)]; };
for (const [id, e, n] of G.nodes) gn(id, ...inF0(e, n));
for (const [id, e, n] of G.rnodes) gn(id, ...inF0(e, n));
for (const [a, b, tw, mid] of G.edges) chain(a, mid.map(([e, n]) => inF0(e, n)), b, tw);
const HOLDS = {}, FIL = {};
for (const [k, [node, rwy, on, m, off, dirs, end]] of Object.entries(G.holds)) {
  HOLDS[k] = { node, rwy, on, m, off, dirs: dirs.split(','), end: end || null, ref: k.replace(/~\d+$/, '') };
  ge(rwy, node, HOLDS[k].ref);
  FIL[k] = { W: G.fil[k], E: G.fil[k] };                  // the mapped centreline-to-taxiway curve, used either way
}
// the holding position on each side of a runway: a path point there stops the aircraft until cleared to cross
for (const [id, rid] of Object.entries(G.hs)) if (GN[id]) GN[id].p.hs = rid;
// gates: Terminal 4 keeps its own A and B numbers; the others are terminal-gate (5-12, 8-33, 1-6)
// Delta uses concourses A-D for domestic flights and E-F for international; Southwest is at C, the others at T and D; Delta Connection at B, C and D
const DOM = ac => /^K|^C/.test(ac.o || ac.d || '') || !ac.o && !ac.d;
const TERMS_OF = ac => { const a = ac.cs.slice(0, 3), intl = ac.perf && ac.perf.wake === 'H' || !/^[KC]/.test((ac.kind === 'ARR' ? ac.o : ac.d) || 'K');
  if (a === 'DAL') return intl ? ['F', 'E'] : ['A', 'B', 'C', 'D']; if (a === 'EDV' || a === 'SKW' || a === 'GJS') return ['B', 'C', 'D']; if (a === 'SWA') return ['C'];
  if (a === 'AAL' || a === 'UAL' || a === 'NKS' || a === 'FFT') return ['T', 'D']; return intl ? ['F', 'E'] : ['T', 'D']; };
const STANDS = G.gates.map(([id, term, [e, n], node]) => { const p = EN(e, n); return { id, term, p, m: mOf(p), off: offOf(p), node, area: term === 'R' ? 'remote' : 'civil', occ: null }; });
// remote hardstands (OpenStreetMap parking positions away from the gates): Terminal 1 (HS), the D and H pads between
// Terminals 4 and 5, and Terminal 8 (31, 32), each led in from the taxilane its painted lead-in line starts at. Long
// turnarounds wait here and are towed to and from a gate.
const HARDSTANDS = [];
// cargo stands (OpenStreetMap parking positions by the FedEx, DHL and north cargo buildings), used as remote stands
// for airliners that wait a long time. Named after the cargo area, with the stand number painted there. The taxiway
// graph stops at the edge of the cargo aprons, so the tug crosses the open apron (no lead-in line is drawn).
const CARGO_STANDS = [];
for (const [term, list] of [['R', HARDSTANDS], ['C', CARGO_STANDS]]) for (const [id, e, n, node] of list) if (GN[node]) { const p = EN(e, n); STANDS.push({ id, term, p, m: mOf(p), off: offOf(p), node, area: 'remote', occ: null, noLead: term === 'C' }); }
STANDS.forEach(s => { s.lp = GN[s.node].p; s.hdg = brg(...s.lp, ...s.p); });
// stands whose mapped line curves off the lane (the south ramp, D41, 6): the aircraft follows it in, at its own heading;
// the south ramp's run straight on to the lane ahead (out), so they taxi out forwards with no push back
const CURVED = [];
for (const [id, , , , hd, paint] of G.gates) {
  const s = STANDS.find(x => x.id === id);
  if (!s || !paint || paint.length < 3 || Math.abs(angDiff(s.hdg, hd)) <= 15) continue;
  s.hdg = hd; CURVED.push([s, paint.map(([e, n]) => EN(e, n))]);
  if (G.out[id]) { const [node, [e, n]] = G.out[id]; s.out = { node, pts: [s.p, EN(e, n)] }; }
}
// the OpenStreetMap parking positions mark where the nose stops; a stand's point is the aircraft's middle (core), and none
// may leave an aircraft across a taxilane
standsNoseToMiddle(); standsClearLanes();
// (the curved lines end wherever the stand now is: points of the line past its stop point are dropped)
for (const [s, L] of CURVED) {
  let cut = dist(...s.p, ...L[L.length - 1]), i = L.length - 1;
  while (i > 1 && dist(...L[i], ...L[i - 1]) <= cut) { cut -= dist(...L[i], ...L[i - 1]); i--; }
  s.line = [...L.slice(0, i), s.p]; s.line[0] = s.lp; s.inPts = s.line.slice(1, -1); s.dash = null;
  if (s.out) s.out.pts[0] = s.p;
}
// pushing back off a curved line without a way out ahead: back along the line, then along the lane
function pushPath(ac, face){ const st = ac.stand, back = (st.inPts || []).slice().reverse(); return [...back, st.lp, add(st.lp, laneDir(st, face), 40*M2NM)]; }
// shared graph repairs (core): lanes that stop just short of each other joined, junction fillets the paint has but the
// centreline lacks, corner links past kinks, and slightly-too-sharp corners chamfered
joinGaps(); tFillets({ R: 30 }); kinkLinks(); smoothKinks();
const APRONS = G.aprons.map(r => r.map(([e, n]) => inF0(e, n)));
// which side of each runway the terminals are on (all of them sit inside the four runways' central area)
{ const c = STANDS.reduce((a, s) => [a[0] + s.p[0]/STANDS.length, a[1] + s.p[1]/STANDS.length], [0, 0]); for (const R of RWY_LIST) R.side = Math.sign(R.offOf(c)); }

// taxiway names: letters spoken one by one (KE "Kilo Echo"), digits as numbers; holding points without the ~n suffix
const NATO = { A: 'Alpha', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo', F: 'Foxtrot', G: 'Golf', H: 'Hotel', J: 'Juliett', K: 'Kilo', L: 'Lima', M: 'Mike',
  N: 'November', P: 'Papa', Q: 'Quebec', R: 'Romeo', S: 'Sierra', T: 'Tango', U: 'Uniform', V: 'Victor', W: 'Whiskey', Y: 'Yankee', Z: 'Zulu' };
const twyWords = t => t.replace(/~\d+$/, '').match(/[A-Z]|\d+/g).map(x => NATO[x] || x).join(' ');
const PHON = {};
for (const e of GE) if (e.tw && e.tw !== 'APRON' && !PHON[e.tw]) PHON[e.tw] = twyWords(e.tw);
for (const k of Object.keys(HOLDS)) PHON[k] = twyWords(k);
PHON.APRON = 'the ramp';
// stop points along the taxiways, named as Heathrow's are: [name, taxiway, position] (ours, not charted): "TAXI PEACH"
// stops an aircraft there until it is taxied on
const IHP_ADDED = [
  ['PEACH', 'W', [-1.07968, -0.19027]], ['PECAN', 'W', [-1.04552, -0.01824]], ['MAPLE', 'M', [-0.78121, -0.0513]], ['CEDAR', 'N', [-0.77052, -0.18355]],
  ['BIRCH', 'SG', [-0.76755, -0.90592]], ['ASPEN', 'V', [-0.7196, 0.54497]], ['HOLLY', 'V', [-0.62408, 0.67088]], ['ROBIN', 'N', [-0.60297, -0.18354]],
  ['FINCH', 'B', [-0.47154, 0.7066]], ['RAVEN', 'L', [-0.45, -0.00182]], ['HERON', 'R', [-0.39087, -0.35631]], ['EAGLE', 'SG', [-0.38645, -0.87296]],
  ['BISON', 'M', [-0.35, -0.05126]], ['OTTER', 'E', [-0.3, 0.52532]], ['BEAVER', 'SC', [-0.29593, -0.76215]], ['COUGAR', 'SJ', [-0.25219, -0.43234]],
  ['PANDA', 'SJ', [-0.25213, -0.59217]], ['TIGER', 'A3', [-0.2355, 0.9411]], ['ZEBRA', 'SG', [-0.2148, -0.87289]], ['RHINO', 'B', [-0.2, 0.67376]],
  ['LEMUR', 'N6', [-0.10398, -0.21772]], ['KOALA', 'L', [-0.1, -0.00184]], ['MOOSE', 'E', [-0.05, 0.52538]], ['HIPPO', 'R6', [0.02673, -0.45659]],
  ['SHARK', 'N', [0.05, -0.18326]], ['SQUID', 'SG', [0.12967, -0.89617]], ['CORAL', 'B', [0.14471, 0.67385]], ['PEARL', 'E', [0.17511, 0.52547]],
  ['AMBER', 'A', [0.1757, 0.83877]], ['TOPAZ', '6E', [0.19433, 0.12549]], ['OPAL', 'L', [0.204, -0.0071]], ['RUBY', 'N10', [0.20925, -0.21251]],
  ['ONYX', 'F', [0.24364, 0.48153]], ['JADE', 'R12', [0.27963, -0.43278]], ['COMET', 'D', [0.28254, 0.23272]], ['PLUMB', 'F', [0.30885, 0.50297]],
  ['MANGO', 'A', [0.31822, 0.83882]], ['LEMON', 'L', [0.34525, -0.00702]], ['MELON', 'B7', [0.43698, 0.68167]], ['OLIVE', 'L', [0.67997, -0.00701]],
  ['BASIL', 'E', [0.71571, 0.52568]], ['CLOVE', 'A', [0.79206, 0.87178]], ['THYME', 'L', [1.00081, -0.00691]], ['FLINT', 'B', [1.07835, 0.70702]]].map(([id, tw, at]) => ({ id, tw, at }));
for (const h of IHP_ADDED) PHON[h.id] = h.id[0] + h.id.slice(1).toLowerCase();

// departure entries: the holding points at the departure end of a runway, nearest first from where the aircraft is
const endHolds = rw => Object.keys(HOLDS).filter(k => HOLDS[k].end === rw);
// intersection departures: a taxiway joining the runway from the terminal side, at its OpenStreetMap runway holding
// position, that meets the runway square or angled the way the takeoff goes (not one angled back, which would need a
// turn of more than about 100 degrees), with at least INTX_MIN metres of runway ahead, and not where another runway
// crosses (31L: Y, K, KD, KE, L)
const INTX_MIN = 2100;
const intxRun = (k, rw) => { const H = HOLDS[k], R = rwyById(H.on), m = R.mOf(GN[H.rwy].p); return rw === R.lo ? R.len - m : m; };
const intxWay = (k, rw) => { const R = rwyById(HOLDS[k].on), f = FIL[k].W, a = f[f.length-1], b = f[0], dm = b[0] - a[0], L = Math.hypot(dm, b[1] - a[1]);
  return !L || dm*(rw === R.lo ? 1 : -1)/L >= -0.17; };
const intxHolds = rw => { const R = RWYS_BY_END(rw);
  return Object.keys(HOLDS).filter(k => { const H = HOLDS[k], q = GN[H.rwy].p;
    return H.on === R.id && !H.end && Math.sign(H.off) === R.side && intxWay(k, rw) && intxRun(k, rw) >= INTX_MIN
      && RWY_LIST.every(O => O === R || Math.abs(O.offOf(q)) > 100 || O.mOf(q) < -100 || O.mOf(q) > O.len + 100); })
    .sort((a, b) => intxRun(b, rw) - intxRun(a, rw)); };
const depHolds = rw => [...endHolds(rw), ...intxHolds(rw)];
// a holding point named for a departure (TAXI KE): the one of that name its runway is entered from (KE has one each
// side of 31L, and departures use the terminal side)
const depHoldAs = (ac, hp) => { const rw = depRw(ac), ok = depHolds(rw); if (!HOLDS[hp] || ok.includes(hp)) return hp;
  return ok.find(k => HOLDS[k].ref === HOLDS[hp].ref) || hp; };
const routeLen = (from, to) => { const r = route(from, to); return r ? pathLen(r.nodes) : Infinity; };
// nose-in gates: the tug pushes the tail back onto the taxilane, then 40 m along it the way the tail points
function laneDir(st, face){
  const tail = face === 'east' ? 270 : 90, lp = st.lp;
  // a lead-in at the dead end of its lane: the tail goes back past the end, so the nose faces the only way on
  const ways = waysOn(st.node); if (ways.length === 1) return norm(brg(...lp, ...GN[ways[0][0]].p) + 180);
  let best = null, bd = 999;
  for (const [v] of waysOn(st.node)) { const d = Math.abs(angDiff(brg(...lp, ...GN[v].p), tail)); if (d < bd) { bd = d; best = v; } }
  if (best && bd <= 60) return brg(...lp, ...GN[best].p);
  // no way on behind it (a lead-in at the end of its lane, or one way along): the tail goes back past the end, so the
  // nose faces along the way on nearest the side it is to face
  let fwd = null, fd = 999;
  for (const [v] of waysOn(st.node)) { const d = Math.abs(angDiff(brg(...lp, ...GN[v].p), tail + 180)); if (d < fd) { fd = d; fwd = v; } }
  return fwd && fd <= 60 ? norm(brg(...lp, ...GN[fwd].p) + 180) : best ? brg(...lp, ...GN[best].p) : tail;
}
const RWYS_BY_END = rw => RWY_LIST.find(R => R.lo === rw || R.hi === rw) || R0;
// a name the controller says ("VAC H") to the exit of that taxiway on the aircraft's runway, ahead of it
function exitFor(ac, name){
  if (HOLDS[name] && HOLDS[name].on === (ac.rwyId || RWYS_BY_END(ac.app || landRw(ac)).id)) return name;
  const rw = ac.app || landRw(ac), R = RWYS_BY_END(rw), m = R.mOf([ac.x, ac.y]), dir = rw === R.lo ? 1 : -1;
  const ks = Object.keys(HOLDS).filter(k => HOLDS[k].ref === name && HOLDS[k].on === R.id && (HOLDS[k].m - m)*dir > 20);
  return ks.sort((a, b) => (Math.sign(HOLDS[b].off) === R.side) - (Math.sign(HOLDS[a].off) === R.side) || (HOLDS[a].m - HOLDS[b].m)*dir)[0] || null;
}

// ═════════════════════════ aerodrome drawing ═════════════════════════
// FAA design group V taxiways: 75 ft wide, continuous double yellow edge lines
const AD_SITE = { pave: { w: 23, edge: 'faa' }, aprons: APRONS, roads: [], buildings: [], twyExtra: [], shoulder: [0, RWY_M], serviceRoad: false, paag: [], floods: [], twyLabels: [], hotspots: [], labels: [] };
// hot spot HS1 (FAA SE hot spots): taxiways C and D at runway 8R-26L
const HS1 = (() => { const n = Object.values(GN).find(n => n.adj.some(([, e]) => e.tw === 'C') && n.adj.some(([, e]) => e.tw === 'D')); return n ? n.p : null; })();
const TERM_LABELS = (() => { const by = {}; for (const s of STANDS) if (s.area !== 'remote') (by[s.term] ||= []).push(s.p); return Object.entries(by).map(([t, ps]) => [`TERMINAL ${t}`, ps.reduce((a, p) => [a[0] + p[0]/ps.length, a[1] + p[1]/ps.length], [0, 0])]); })();
function drawKatl(){
  const sc = V.scale, mpx = sc/1852, IMG = mapImagery();
  const P2 = p => [sx(p[0]), sy(p[1])];
  const pathP = (pts, close = true) => { cx.beginPath(); pts.forEach((p, i) => cx[i ? 'lineTo' : 'moveTo'](...P2(p))); if (close) cx.closePath(); };
  const lw = m => Math.max(1, m*mpx);
  const rwyPoly = (R, w) => [R.rm(0, -w/2), R.rm(R.len, -w/2), R.rm(R.len, w/2), R.rm(0, w/2)];
  if (sc <= 70) { cx.fillStyle = rgba('rwyOut', .9); for (const R of RWY_LIST) { pathP(rwyPoly(R, Math.max(R.width, 2.2/mpx))); cx.fill(); } return; }
  cx.lineJoin = 'round'; cx.lineCap = 'round';
  // aprons, then taxiways (every graph edge), then the runways on top; over the street map the mapped aprons and
  // taxiways are already there, so only the drawn chart paves them
  if (!IMG) {
    cx.fillStyle = C.concrete; for (const a of APRONS) { pathP(a.map(([m, o]) => rm(m, o))); cx.fill(); }
    // the ramp is also paved along its taxilanes and gate lead-ins, where they run past the mapped apron outlines
    // (tools/osm_aprons.py), so the yellow ramp lines never sit on grass
    cx.strokeStyle = C.concrete; cx.lineWidth = lw(70);
    for (const e of GE) { if (e.tw !== 'APRON') continue; pathP([GN[e.a].p, GN[e.b].p], false); cx.stroke(); }
    cx.lineWidth = lw(48); for (const s of STANDS) { pathP([s.lp, s.p], false); cx.stroke(); }
    cx.strokeStyle = C.asphalt; cx.lineWidth = lw(23);
    for (const [, pl] of G.paint) { pathP(pl.map(([e, n]) => EN(e, n)), false); cx.stroke(); }
  } else {
    // over the street map: taxiways at their real width, clear of the buildings; the ramps are the map's own aprons
    const lines = G.paint.map(([tw, pl]) => ({ pts: pl.map(([e, n]) => P2(EN(e, n))), w: paveWidth(tw) }));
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
      cx.setLineDash([36*mpx, 24*mpx]); pathP([R.rm(R.thr[R.lo] + 120, 0), R.rm(R.thr[R.hi] - 120, 0)], false); cx.stroke(); cx.setLineDash([]);
      // FAA AC 150/5340-1: threshold bar, 12 stripes (16 on the 200 ft runways), aiming point at 1,000 ft, touchdown zone
      // bars in threes, twos and ones every 500 ft to 3,000 ft, and arrows down the centreline before a displaced threshold
      const nStripe = R.width > 55 ? 8 : 6;
      for (const [m0, dir] of [[R.thr[R.lo], 1], [R.thr[R.hi], -1]]) {
        quad(m0, -hw, m0 + dir*3, hw);
        for (let i = 0; i < nStripe; i++) for (const k of [-1, 1]) { const o = k*(4 + i*(hw - 4)/nStripe); quad(m0 + dir*6, o - 0.9*k, m0 + dir*46, o + 0.9*k); }
        for (const k of [-1, 1]) quad(m0 + dir*305, k*6, m0 + dir*350, k*16);
        const half = Math.abs(R.thr[R.hi] - R.thr[R.lo])/2;
        for (const [d, n] of [[152, 3], [457, 2], [610, 2], [762, 1], [914, 1]]) if (d + 23 < half) for (const k of [-1, 1]) for (let j = 0; j < n; j++) {
          const o = k*(6 + j*3.4); quad(m0 + dir*d, o, m0 + dir*(d + 23), o + k*1.8);
        }
        const pre = dir > 0 ? m0 : R.len - m0;
        if (pre > 60) {
          cx.lineWidth = lw(0.9);
          for (let d = 30; d < pre - 15; d += 60) { const m = m0 - dir*d; pathP([R.rm(m - dir*18, 0), R.rm(m, 0)], false); cx.stroke(); pathP([R.rm(m - dir*8, -3), R.rm(m, 0), R.rm(m - dir*8, 3)], false); cx.stroke(); }
          for (const k of [-1, 1]) { const m = m0 - dir*8; pathP([R.rm(m - dir*10, k*8), R.rm(m, k*12), R.rm(m - dir*10, k*16)], false); cx.stroke(); }
        }
      }
      for (const [rw, m0] of [[R.lo, R.thr[R.lo] + 70], [R.hi, R.thr[R.hi] - 70]]) drawRwyDesignator(...P2(R.rm(m0, 0)), rw, crsOf(rw), Math.max(9, 16*mpx));
    }
    // taxiway centrelines and the lead-on and lead-off curves onto the runways, as mapped
    groundLines(lw(0.35), () => { for (const [, pl] of G.paint) { pathP(pl.map(([e, n]) => EN(e, n)), false); cx.stroke(); } });
    // runway holding positions: two solid and two dashed lines across the taxiway, parallel to the runway
    for (const [id, rid] of Object.entries(G.hs)) {
      const n = GN[id]; if (!n) continue; const R = rwyById(rid), m = R.mOf(n.p), o = R.offOf(n.p), s = Math.sign(o);
      for (const [d, dash] of [[0.9, false], [0.3, false], [-0.3, true], [-0.9, true]]) { cx.setLineDash(dash ? [mpx + 1, mpx + 1] : []); pathP([R.rm(m - 11, o + s*d), R.rm(m + 11, o + s*d)], false); cx.stroke(); }
      cx.setLineDash([]);
    }
    // gate lead-in lines and numbers
    groundLines(lw(0.3), () => { for (const s of STANDS) if (!s.noLead) { pathP(s.line || [s.lp, s.p], false); cx.stroke(); } });
    cx.save(); if (IMG) clipOut(G.buildings.map(b => b.pts.map(([e, n]) => P2(EN(e, n))))); drawStandDetail(null, null, mpx, false); cx.restore();   // stand paint stops at the terminal walls
    drawGroundSigns();
    if (HS1) { const [X, Y] = P2(HS1); cx.strokeStyle = rgba('hot', .85); cx.lineWidth = 1.2; cx.beginPath(); cx.arc(X, Y, 60*mpx + 6, 0, 7); cx.stroke(); cx.fillStyle = rgba('hot', .95); cx.font = `600 11px ${FONT_L}`; cx.fillText('HS 1', X + 60*mpx + 8, Y + 4); }
  }
}
// lights and terminal names: drawn every frame over the airfield layer (in the dark theme the lights add their glow to
// what is under them, so they can't go in the layer)
function drawKatlTop(){
  const sc = V.scale, mpx = sc/1852, IMG = mapImagery();
  const P2 = p => [sx(p[0]), sy(p[1])];
  // lights: runway edges and thresholds, taxiway edge blue (dark theme glow)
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
const STAR_FIXES = new Set(Object.values(KATL.STARS).flatMap(s => s.pts.map(p => p[0])));
for (const [id, p] of Object.entries(KATL.FIX)) wp(id, p[0], p[1], STAR_FIXES.has(id) || false ? {} : { minor: true });
for (const [id, n] of Object.entries(KATL.NAV)) wp(id, ...n.p, { note: `${n.name} ${n.freq}` });
const RADAR_REF = WP.ATL.p;
const GATES = Object.keys(KATL.DIR);
const STAR_OF = g => KATL.STARS[KATL.DIR[g].star];
const starFrom = g => { const pts = STAR_OF(g).pts.map(p => p[0]); return pts.slice(pts.indexOf(KATL.DIR[g].entry)); };
// holds at the end of each STAR, inbound along its last leg
for (const s of Object.values(KATL.STARS)) { const n = s.pts.length, a = WP[s.pts[n-2][0]].p, b = WP[s.pts[n-1][0]].p; WP[s.pts[n-1][0]].hold = { inb: Math.round(brg(...a, ...b)), min: 6000, left: false }; }
const ENTRY = Object.fromEntries(GATES.map(g => [g, WP[KATL.DIR[g].entry].p]));
const ENTRY_ALT = { NE: 11000, SE: 9000, SW: 12000, NW: 11000 };
const PRE_ALT = { NE: 29000, SE: 27000, SW: 27000, NW: 29000 };

// ── ILS approaches: the localiser from 3 NM outside the intermediate fix, the 3° glideslope from the platform altitude
const FINAL = {};
for (const [rw, I] of Object.entries(KATL.ILS)) {
  const thr = THR[rw], out = norm(crsOf(rw) + 180), dIF = dist(...thr, ...WP[I.ifx].p), dFAF = dist(...thr, ...WP[I.faf].p), elev = THR_ELEV[rw];
  const F = { pts: [add(thr, out, dIF + 3), add(thr, out, dIF), thr], alts: [I.ifAlt, I.ifAlt, elev + 50], elev, entry: I.ifx, entryName: I.ifx, name: 'ILS ' + rw, alt: I.ifAlt,
    decName: I.faf, decNM: dFAF + 0.2, decMin: Math.max(1.6, dFAF - 1.6), minAlt: I.fafAlt - 300, minText: `${I.fafAlt.toLocaleString('en-US')} ft`,
    mins: { vis: 800, ceil: 200 }, minRate: 300, missed: [I.missed[0]], missAlt: I.missed[1],
    phrase: r => `maintain ${altWords(I.ifAlt)} until established on the localizer, cleared ILS runway ${r} approach`, read: r => `cleared ILS ${r}`,
    decCall: r => `${APT.tower[0]}, ${I.faf}, ILS runway ${r}`, decNeed: `Inbound past ${I.faf}, needs landing clearance`, decFail: 'not visual at minimums' };
  F.cum = new Array(F.pts.length).fill(0); for (let i = F.pts.length - 2; i >= 0; i--) F.cum[i] = F.cum[i+1] + dist(...F.pts[i], ...F.pts[i+1]);
  const meet = (I.ifAlt - elev - 50)/318;                    // 3° = 318 ft per NM
  F.prof = [[0, elev + 50], [meet, I.ifAlt], [F.cum[0] + 1, I.ifAlt]];
  FINAL[rw] = F;
}

// ── from the end of each STAR to the intermediate fix: a downwind and base laid out beside the final (hidden points,
// the radar vectors a New York Approach controller would give), so an arrival with no instructions still gets there
const FEED_ALT = {};
function feeder(rw, from){
  const I = KATL.ILS[rw], thr = THR[rw], out = norm(crsOf(rw) + 180), dIF = dist(...thr, ...WP[I.ifx].p);
  const f = WP[from].p, dx = f[0] - thr[0], dy = f[1] - thr[1], ux = Math.sin(out*D2R), uy = Math.cos(out*D2R);
  const along = dx*ux + dy*uy, right = dx*uy - dy*ux, s = right >= 0 ? 1 : -1;
  const pt = (a, l) => add(add(thr, out, a), out + 90, l);
  // the altitudes New York Approach gives on them: the downwind 1,000 ft above the intermediate fix, the base at its altitude
  const tag = `${rw}${s > 0 ? 'R' : 'L'}`, mk = (k, p, note) => { WP[tag + k] = { id: tag + k, p, hide: true, note }; FEED_ALT[tag + k] = I.ifAlt + (k === 'B' ? 0 : 1000); return tag + k; };
  if (along > dIF + 3 && Math.abs(right) < 2.5) return [I.ifx];                    // already on the extended centreline
  const base = mk('B', pt(dIF + 4, s*2.5), `base for ${rw}`);
  if (along > dIF + 3) return [base, I.ifx];
  const dw2 = mk('D', pt(dIF + 3, s*6), `downwind for ${rw}`);
  if (along > 1) return [dw2, base, I.ifx];
  return [mk('A', pt(1, s*6), `downwind for ${rw}`), dw2, base, I.ifx];
}
const LAND_RWYS = Object.keys(KATL.ILS);
const ARR_ROUTE = Object.fromEntries(GATES.map(g => [g, Object.fromEntries(LAND_RWYS.map(rw => {
  const star = [...starFrom(g), ];
  return [rw, [...star, ...feeder(rw, star[star.length - 1])]];
}))]));
const HOLD_AT = Object.fromEntries(GATES.map(g => [g, STAR_OF(g).pts[STAR_OF(g).pts.length - 1][0]]));

// ── departures: the Kennedy Five (radar vectors) or an RNAV SID where one serves the runway and the direction
const rnavSid = (gate, rwy) => { const n = KATL.DIR[gate].rnav; return n && KATL.SIDS[n].rwys.includes(rwy) ? n : null; };
const sidName = (gate, rwy) => rnavSid(gate, rwy) || 'ATL6';
const sidSpoken = n => (KATL.SIDS[n] || {}).spoken || n;
const exitRoute = (g, rwy) => { const n = rnavSid(g, rwy); return n ? KATL.SIDS[n].pts.slice() : KATL.DIR[g].route.slice(); };
const EXIT_ROUTE = {}, EXIT_FIX = {};
for (const g of GATES) {
  Object.defineProperty(EXIT_ROUTE, g, { enumerable: true, get: () => exitRoute(g, depRw()) });
  Object.defineProperty(EXIT_FIX, g, { enumerable: true, get: () => { const r = exitRoute(g, depRw()); return r[r.length - 1]; } });
}
const NEXT_UNIT = Object.fromEntries(GATES.map(g => [g, KATL.CTR[KATL.DIR[g].ctr]]));
const relUnit = ac => 'Atlanta Center';
const TEL = KATL.TEL;
const isMil = ac => false;
const gateFor = ap => ap === 'KATL' ? 'NW' : (KATL.PLACE_DIR[ap] || 'NW');

// ═════════════════════════ schedule ═════════════════════════
const withGate = x => ({ ...x, gate: x.gate || gateFor(x.k === 'ARR' ? x.o : x.d) });
const TIMETABLE = KATL.TIMETABLE;
const REGS = { C56X: 'N622QS', PC12: 'N280BC' };
const LONG_STAY = KATL.LONG_STAY;
const EXTRA = KATL.EXTRA.map(withGate);
const EXERCISES = Object.fromEntries(Object.entries(KATL.EXERCISES).map(([k, e]) => ['a' + k, { ...e, sched: e.sched.map(withGate) }]));
const WX_PRESETS = KATL.WX_PRESETS;

// ═════════════════════════ weather rules ═════════════════════════
// gusty north-westerlies behind a cold front and summer thunderstorms bring windshear on short final
const TURB_TABLE = {};
function turbExcess(w){
  if (w.vrb || w.spd < 14) return 0;
  return Math.max(0, Math.max(w.spd, (w.gust || 0)*0.85) - 26);
}
// ILS CAT I: 200 ft and 1/2 SM (RVR 1800); the CAT II/III runways are not modelled
const minsOk = (w, rw) => w.vis >= 800 && w.ceil >= 200;
const sraMinsOk = w => minsOk(w, '26R');
// runway configuration by wind: the pair with the most headwind (calm: the west flow, land 26R and depart 26L). The real airport lands on both the outer
// runways (26R and 27L, 8L and 9R) and departs on both inner ones at once; here one pair works at a time.
const CONFIGS = [['26R', '26L'], ['27L', '27R'], ['8L', '8R'], ['9R', '9L']];
function rwyFor(w){
  if (w.vrb || w.spd < 5) return { land: '26R', dep: '26L' };
  let best = null; for (const [l, d] of CONFIGS) { const h = windComp(w, crsOf(l)).head; if (!best || h > best.h + 0.5) best = { land: l, dep: d, h }; }
  return { land: best.land, dep: best.dep };
}
const depFor = rw => (CONFIGS.find(([l]) => l === rw) || [])[1] || parallelOf(rw) || rw;
// Atlanta's normal flows use all five runways: it lands on the two outer runways and the southern one, and departs on
// the two inner ones. The landing runway chosen (S.rwy) sets the direction. Arrivals land on the side they come from,
// departures leave on the side they are going to.
const FLOWS = { west: { land: { N: '26R', SW: '27L', SE: '28' }, dep: { N: '26L', S: '27R' } }, east: { land: { N: '8L', SW: '9R', SE: '10' }, dep: { N: '8R', S: '9L' } } };
const flowNow = () => FLOWS[/^(8|9|10)/.test(S.rwy) ? 'east' : 'west'];
const landRwys = () => Object.values(flowNow().land);
const depRwysOf = () => Object.values(flowNow().dep);
const landRwyOf = ac => flowNow().land[ac.gate === 'SW' || ac.gate === 'SE' ? ac.gate : 'N'];
function depRwyOf(ac){
  const now = depRwysOf();
  if (ac.cto && ac.depRwy) return ac.depRwy;
  if (ac.hp && HOLDS[ac.hp]) { const r = now.find(r => RWYS_BY_END(r).id === HOLDS[ac.hp].on); if (r) return r; }
  if (ac.depRwy && now.includes(ac.depRwy)) return ac.depRwy;
  return flowNow().dep[ac.gate === 'SW' || ac.gate === 'SE' ? 'S' : 'N'];
}
const rwyOfFlight = x => x.kind === 'ARR' ? (x.app || x.gaRwy || landRw(x)) : (x.depRwy || depRwyOf(x));
// Traffic for two different runways is not a loss of separation when: both are arrivals, each still on its own side of
// the line midway between the two localizers (the no-transgression zone); or one or both are departures within 15 NM
// of the airport, whose routes are laid out clear of the other runways' traffic
function parallelOps(a, b){
  const ra = rwyOfFlight(a), rb = rwyOfFlight(b); if (!ra || !rb || rwyOf(ra).id === rwyOf(rb).id) return false;
  if (a.kind === 'DEP' || b.kind === 'DEP') return dist(a.x, a.y, ...ARP) < 15 && dist(b.x, b.y, ...ARP) < 15;
  if (dist(a.x, a.y, ...ARP) > 30 || dist(b.x, b.y, ...ARP) > 30) return false;
  // north of the other's centreline is positive (the runways run east and west)
  const north = THR[ra][1] > THR[rb][1] ? 1 : -1, mid = (THR[ra][1] + THR[rb][1])/2;
  return (a.y - mid)*north > 0 && (b.y - mid)*north < 0;
}


// ═════════════════════════ engine hooks ═════════════════════════
// "runway 31L", or "runway 31L at Kilo Echo" for an intersection departure (JO 7110.65 3-9-4)
const rwyAt = (ac, hp) => `runway ${depRw(ac)}${hp && HOLDS[hp] && intxHolds(depRw(ac)).includes(hp) ? ' at ' + PHON[HOLDS[hp].ref] : ''}`;
const windFAA = () => { const w = S.wx; return `wind ${w.vrb ? 'variable' : hdg3(w.dir)} at ${w.spd}${w.gust ? ' gust ' + w.gust : ''}`; };
const altim = () => `altimeter ${S.wx.inhg.toFixed(2)}`;
const visSM = v => v >= 9999 ? '10' : v >= 4800 ? String(Math.round(v/1609)) : String(Math.round(v/1609*4)/4).replace(/\.25$/, ' 1/4').replace(/\.5$/, ' 1/2').replace(/\.75$/, ' 3/4').replace(/^0 /, '');
const APT = {
  arrAlt: { ...arrAltOf(GATES.map(STAR_OF)), ...FEED_ALT },   // STAR expect-altitudes, then the downwind and base
  icao: 'KATL', name: 'Atlanta', coordName: 'Atlanta', radarName: 'ATL', utcOff: -4, tz: 'America/New_York',
  radar: [KATL.UNITS.app.name, KATL.UNITS.app.freq], depRadar: [KATL.UNITS.dep.name, KATL.UNITS.dep.freq],
  // a tower and a ground frequency for each runway pair (airport diagram). Arrivals call the one for their runway.
  get tower(){ return [KATL.UNITS.twr.name, KATL.UNITS.twr.freq[RWYS_BY_END(S.rwy).id]]; },
  get gnd(){ return [KATL.UNITS.gnd.name, KATL.UNITS.gnd.freq[RWYS_BY_END(S.rwy).id]]; },
  del: KATL.UNITS.del ? [KATL.UNITS.del.name, KATL.UNITS.del.freq] : null,
  runways: RWY_LIST, inHg: true, rwyHalfWidth: 23,
  // Atlanta flies simultaneous approaches and departures off its five parallel runways, separated by procedure
  sepOk: (a, b, d) => parallelOps(a, b),
  ihps: IHP_ADDED,
  depRwyOf, landRwyOf, arrRoute: o => landRwyOf(o), activeRwys: () => [...landRwys(), ...depRwysOf()], depRwys: () => depRwysOf(),
  exitRouteOf: ac => exitRoute(ac.gate, ac.depRwy || depRw(ac)),
  xing: false, drawnTown: false, ta: KATL.TA, initClimb: 5000, gaAlt: 3000, appAlt: 3000, handoffNM: 18, climbFL: 190, divertAlt: 9000,
  area: { dep: 45, arr: 100, div: 45 }, roll: [70, RWY_M - 70], defRwy: '26R', defWx: 'sw',
  appName: 'ILS approach', appShort: 'ILS', minsText: 'weather below the ILS minimums', reqApp: rw => 'ILS approach',
  minsLong: 'Weather is below the ILS CAT I minimums (200 ft and 1/2 statute mile).',
  liveName: 'Atlanta Airport', atisFreq: KATL.UNITS.atis.freq, turbName: 'Atlanta',
  sessionHours: Array.from({ length: 17 }, (_, i) => i + 10),   // 1000Z to 0200Z next day: 06:00 to 22:00 in Atlanta
  view: { app: [0, 0, 75], twr: [ARP[0] - (R0.rm(RWY_M/2)[0]), ARP[1] - (R0.rm(RWY_M/2)[1]), 3.4], gnd: [mOf(ARP), offOf(ARP), 5600, 4200] },
  minsOk,
  toVis: 150,   // departures continue in low visibility procedures (RVR 150 m)
  splitRwy: true, rwyFor, depFor,
  appRwys: () => landRwys(),
  // no departure needs an approval request
  needRel: ac => KATL.APREQ.includes(ac.d),
  // remote ramps for long turnarounds (towed to a concourse), shown as their own group in the stand picker
  remoteAreas: ['remote'],
  areaNames: { civil: 'gates', remote: 'remote ramps' },
  termName: t => t === 'R' ? 'Remote ramps' : t === 'T' ? 'Terminal T' : 'Concourse ' + t,
  remoteWord: s => 'remote ramp',
  prefArea: ac => { const ts = TERMS_OF(ac); return { key: ts.join(''), name: ts.length > 1 ? 'Concourses ' + ts.join(', ') : 'Concourse ' + ts[0], has: s => ts.includes(s.term) }; },
  standFor: ac => { const ts = TERMS_OF(ac); // the smallest free stand of its concourses that takes it, at random across them
    const free = STANDS.filter(s => standFree(s, ac) && ts.includes(s.term)).sort((a, b) => (a.maxSpan || 80) - (b.maxSpan || 80)), best = free.filter(s => (s.maxSpan || 80) <= (free[0] && free[0].maxSpan || 80) + 12);
    return best[Math.floor(Math.random()*best.length)] || null; },
  inboundAlt: gate => gate === 'SE' || gate === 'SW' ? 8000 : 9000,
  divertTo: ac => ac.gate === 'SE' || ac.gate === 'NE' ? ['Charlotte', 'SPA'] : ['Birmingham', 'LGC'],
  firstAlt: g => ENTRY_ALT[g] - 2000,
  rolledCall: 'request taxi',
  vacExits: ac => { const rw = ac.app || landRw(ac), R = RWYS_BY_END(rw), m = R.mOf([ac.x, ac.y]), dir = rw === R.lo ? 1 : -1;
    return exitsFor(rw).filter(k => (HOLDS[k].m - m)*dir > 30 && Math.sign(HOLDS[k].off) === R.side).slice(0, 4); },
  vacPrefs: (st, ac) => exitsFor(ac ? ac.app || landRw(ac) : S.rwy),
  exitFor,
  lineUpWords: hp => 'line up and wait',
    restricted: null,
  drawAirport: drawKatl, drawAirportTop: drawKatlTop,
  gaEarly(ac, rw){},
  // missed approach: climb on the runway heading to the published altitude, then direct the missed approach fix and hold
  gaTurn(ac){ const rw = ac.gaRwy, F = FINAL[rw] || FINAL['26R']; if (dist(ac.x, ac.y, ...THR[rw]) > 1.2 || ac.alt > ELEV + 1200) { ac.gaTurn = true; ac.mode = 'NAV'; ac.route = F.missed.slice(); } },
  // the initial heading by runway after 400 ft; RNAV SIDs turn for their first fix at 520 ft
  liftoff(ac){ ac.tgtHdg = Math.round(crsOf(ac.depRwy)); ac.turnDir = 0; },
  depTurn(ac){
    if (ac.turned || ac.alt < ELEV + 400) return;
    ac.turned = true;
    if (rnavSid(ac.gate, ac.depRwy)) return;
    const init = KATL.SIDS.ATL6.init[ac.depRwy], h = typeof init === 'string' ? Math.round(brg(ac.x, ac.y, ...WP[init].p)) : init;
    if (h == null) return;
    ac.turnDir = Math.sign(angDiff(ac.hdg, h)) || 0;
    ac.tgtHdg = h;
  },
  depClear: ac => !!ac.turned && (rnavSid(ac.gate, ac.depRwy) ? ac.alt > ELEV + 520 : ac.alt > ELEV + 1800),
  shear(ac, rw, w){ return w.cb && Math.random() < 0.15 ? 'windshear from the thunderstorm on final' : null; },
  shearWhy: rw => S.wx.cb ? 'microburst alert on final' : 'windshear on short final',
  faceHold: (st, f) => depHold({ stand: st, leftStand: false, x: st.p[0], y: st.p[1] }),
  faceWord: f => f,
  faceHdg: (st, f) => norm(laneDir(st, f) + 180),          // taxilanes run every way here: name the face by the compass
  // the three departure-end entries nearest the aircraft, then the intersection departures, longest runway ahead first
  taxiHolds: (south, ac) => { const rw = depRw(ac), ks = endHolds(rw), p = ac ? (ac.stand && !ac.leftStand ? ac.stand.lp : [ac.x, ac.y]) : ARP;
    const rec = ac && depHold(ac), ends = [...new Set([rec, ...ks.sort((a, b) => dist(...p, ...GN[HOLDS[a].node].p) - dist(...p, ...GN[HOLDS[b].node].p))].filter(Boolean))].slice(0, 3);
    return [...ends, ...intxHolds(rw).filter(k => !ac || ac.perf.wake !== 'H' || intxRun(k, rw) >= 3000)]; },
  holdNote: (hp, rw) => intxHolds(rw).includes(hp) ? ` · intersection, ${(Math.round(intxRun(hp, rw)/0.3048/100)*100).toLocaleString("en-US")} ft of runway ahead` : '',
  depHoldAs,
  // a departure goes from one of its runway's entries
  taxiCheck: (ac, hp) => { if (ac.kind !== 'DEP' || !HOLDS[hp]) return null; const rw = depRw(ac), ok = depHolds(rw);
    // a heavy jet wants at least 3,000 m (about 9,800 ft) ahead of it
    if (intxHolds(rw).includes(hp) && ac.perf.wake === 'H' && intxRun(hp, rw) < 3000) return `${ac.cs} (${ac.t}, heavy) needs more runway than ${HOLDS[hp].ref} leaves (${(Math.round(intxRun(hp, rw)/0.3048/100)*100).toLocaleString('en-US')} ft): it can't take an intersection departure there.`;
    if (ok.includes(hp)) return null;
    const ref = k => HOLDS[k].ref, ends = [...new Set(endHolds(rw).map(ref))], ix = [...new Set(intxHolds(rw).map(ref))];
    return `${ref(hp)} is not a runway ${rw} departure point. Runway ${rw} departures enter at ${ends.join(', ')}${ix.length ? `, or at the intersection${ix.length > 1 ? 's' : ''} ${ix.join(', ')}` : ''}.`; },
  taxiHint: rw => `Full-length departures from runway ${rw} enter at the runway end${intxHolds(rw).length ? `, intersection departures at ${[...new Set(intxHolds(rw).map(k => HOLDS[k].ref))].join(', ')}` : ''}. Atlanta has no turning pads: the crew lines up straight onto the runway.`,
  // medical diversions: flights crossing the Atlanta area at cruise
  diverts: [{ cs: 'UAL917', t: 'B772', o: 'KIAD', gate: 'NE', to: 'London' }, { cs: 'DAL871', t: 'B789', o: 'KATL', gate: 'NE', to: 'Paris' },
    { cs: 'AAL1281', t: 'A321', o: 'KMIA', gate: 'SE', to: 'Charlotte' }, { cs: 'SWA1955', t: 'B738', o: 'KMSY', gate: 'SW', to: 'Birmingham' }],
  airports: KATL.AIRPORTS, via: {},
  airlineIcao: KATL.AIRLINE_ICAO, airlineType: KATL.AIRLINE_TYPE, defType: 'A320',
  placeIcao: KATL.PLACES,
  standWord: 'gate',
  // FAA phraseology (JO 7110.65): "climb and maintain", "altimeter 29.92", "line up and wait", wind before the clearance
  phr: {
    altim,
    alt: (a, up) => [`${up ? 'climb' : 'descend'} and maintain ${altWords(a)}`, `${up ? 'climb' : 'descend'} and maintain ${altShort(a)}`],
    speed: s => [`maintain ${s} knots`, `${s} knots`],
    taxi: (ac, hp, vw) => { const via = [...vw, HOLDS[hp].ref].map(t => PHON[t] || t).join(', ');
      return [`${rwyAt(ac, hp)}, taxi via ${via}, ${altim()}`, `${rwyAt(ac, hp)}, taxi via ${via}`]; },
    taxiPop: () => `runway ${depRw()}, taxi via <em></em>, ${altim()}`,
    atHold: (ac, hp) => `holding short runway ${depRw()} at ${PHON[hp]}, ready for departure`,
    lineUp: (ac, hp) => [`${rwyAt(ac, hp)}, line up and wait`, `line up and wait ${rwyAt(ac, hp)}`],
    cto: (ac, sid, chg) => { const init = KATL.SIDS.ATL6.init[depRw()], rnav = KATL.SIDS[sid] && KATL.SIDS[sid].rnav;
      const how = rnav ? `RNAV to ${KATL.SIDS[sid].pts[0]}` : `fly heading ${hdg3(norm(init - KATL.RWY.var))}`;
      return [`${chg ? 'amended departure, ' : ''}${windFAA()}, ${rwyAt(ac, ac.hp)}, ${how}, cleared for takeoff`, `${how}, cleared for takeoff ${rwyAt(ac, ac.hp)}`]; },
    ctl: (ac, rw) => [`${windFAA()}, runway ${rw}, cleared to land`, `cleared to land runway ${rw}`],
    push: (ac, dn, face) => {
      const fix = EXIT_FIX[ac.gate], f = KATL.UNITS.dep.freq.replace(/0+$/, '');
      return [`cleared to ${dn} airport via the ${sidSpoken(ac.sid)} departure, ${fix} transition, then as filed, maintain ${altWords(APT.initClimb)}, expect flight level three five zero one zero minutes after departure, departure frequency ${f}, squawk ${ac.sqk}. Push back approved, tail ${face === 'east' ? 'west' : 'east'}, ${altim()}`,
        `cleared ${dn} via the ${sidSpoken(ac.sid)}, ${fix} transition, maintain ${altShort(APT.initClimb)}, ${f}, squawk ${ac.sqk}, push approved`]; },
    startReq: ac => `${KATL.UNITS.gnd.name}, gate ${ac.stand.id}, ${ac.perf.name} to ${AP[ac.d] ? AP[ac.d][2] : ac.d}, with information ${phonetic(S.atis)}, ready to push`,
    checkIn: ac => `${APT.radar[0]}, ${altShort(Math.round(ac.alt/100)*100)} descending ${altShort(ac.tgtAlt)}, ${KATL.DIR[ac.gate].star.replace(/(\d)$/, ' $1')} arrival, information ${phonetic(S.atis)}`,
    depCall: ac => `${APT.depRadar[0]}, ${altShort(Math.round(ac.alt/100)*100)} climbing ${altShort(ac.tgtAlt)}, ${ac.onSid && ac.sid ? sidSpoken(ac.sid) + ' departure' : 'heading ' + hdg3(ac.hdg)}`,
    cross: (ac, rw) => [`cross runway ${rw}`, `crossing runway ${rw}`],
    holdShort: (ac, rw) => `holding short of runway ${rw}`,
    vacated: ac => `${KATL.UNITS.gnd.name}, clear of ${rwyName(ac.rwyId)} at ${PHON[ac.exit] || ac.exit.replace(/~\d+$/, "")}${ac.stand ? ', for gate ' + ac.stand.id : ''}`,
    taxiHold: (ac, h, vw) => { const via = vw.length ? 'via ' + vw.map(t => PHON[t] || t).join(', ') + ', ' : '', r = h.rwy ? rwyName(HOLDS[h.id].on) : null, at = PHON[HOLDS[h.id] ? HOLDS[h.id].ref : h.id] || h.id;
      return r ? [`taxi ${via}hold short of runway ${r} at ${at}`, `${via}hold short runway ${r} at ${at}`] : [`taxi ${via}hold at ${at}`, `${via}hold at ${at}`]; },
    atHoldPt: (ac, h) => h.rwy ? `holding short of runway ${rwyName(HOLDS[h.id].on)} at ${PHON[HOLDS[h.id].ref] || HOLDS[h.id].ref}` : `holding at ${PHON[h.id] || h.id}`,
    taxiIn: (ac, st, vw) => { const k = xingAhead(ac), hs = k >= 0 ? `, hold short runway ${rwyName(ac.path.pts[k].hs)}` : '', via = vw.length ? ' via ' + vw.map(t => PHON[t] || t).join(', ') : '';
      return [`taxi to gate ${st.id}${via}${hs}`, `gate ${st.id}${via}${hs}`]; }
  },
  atisPanel(w){
    const c = windComp(w, crsOf(S.rwy)), bad = !minsOk(w, S.rwy), r = rwyFor(w);
    return `<div class="warnline${bad ? ' bad' : ''}">Landing ${landRwys().join(', ')} · departing ${depRwysOf().join(', ')}${r.land !== S.rwy || r.dep !== depRw() ? ` (wind favours ${r.land} / ${r.dep})` : ''} · ${bad ? 'below the ILS minimums' : 'ILS approaches'} · crosswind ${Math.round(Math.abs(c.crossG))} kt. Arrivals cross the inner runway to reach the concourses.</div>`;
  },
  atisLines({ w, L, E }){
    const cl = w.clouds.length ? w.clouds.map(c => { const m = c.match(/^(FEW|SCT|BKN|OVC|VV)(\d{3})/); return m ? `${{ FEW: 'few clouds', SCT: 'scattered', BKN: 'ceiling broken', OVC: 'ceiling overcast', VV: 'indefinite ceiling, vertical visibility' }[m[1]]} at ${(+m[2]*100).toLocaleString('en-US')}` : c; }).join(', ') : 'sky clear';
    const out = [
      `Atlanta airport information ${phonetic(L)}, ${zt(S.t).slice(0,5).replace(':', '')} Zulu.`,
      `Wind ${w.vrb ? 'variable' : hdg3(w.dir)} at ${w.spd}${w.gust ? ', gust ' + w.gust : ''}. Visibility ${visSM(w.vis)}${w.wx.length ? ', ' + w.wx.join(' ') : ''}. ${cl[0].toUpperCase() + cl.slice(1)}.`,
      `Temperature ${w.temp}, dew point ${w.dew}. Altimeter ${w.inhg.toFixed(2)}.`,
      `ILS approaches runways ${landRwys().join(', ')} in use. Departing runways ${depRwysOf().join(' and ')}.`
    ];
    if (turbExcess(w) > 0) out.push('Low level windshear advisories in effect.');
    if (E && E.ws) out.push(`Windshear reported on final runway ${E.ws.rw} at ${zt(E.ws.t).slice(0,5).replace(':', '')}, ${E.ws.text}.`);
    if (E && E.rwyBlock) out.push(`Runway ${blockRw()} closed: ${E.rwyBlock.why}. ${parallelEnd(blockRw()) ? `Arrivals expect runway ${parallelEnd(blockRw())}, departures continue on the other runway.` : "Expect delays."}`);
    if (!minsOk(w, S.rwy)) out.push('Visibility below ILS minimums. Expect holding.');
    out.push('Readback all runway hold short instructions.');
    out.push(`Advise on initial contact you have information ${phonetic(L)}.`);
    return out;
  },
  // the website: home hero, previews, scenario cards and Academy figures
  site: {
    hero: () => [
      ['DAL702', 33.78, -84.05, 260, 210, PAL.light.arr], ['DAL401', 33.68, -84.75, 90, 230, PAL.light.arr], ['SWA1771', 33.90, -84.45, 180, 250, PAL.light.arr],
      ['DAL1', 33.65, -84.55, 270, 200, PAL.light.dep], ['BAW227', 33.60, -84.75, 280, 250, PAL.light.dep],
      ['UAL23', 34.30, -84.00, 120, 430, 'rgba(60,75,95,.7)'], ['AAL41', 33.10, -84.90, 40, 420, 'rgba(60,75,95,.7)'], ['DAL91', 34.00, -85.50, 130, 430, 'rgba(60,75,95,.7)']
    ],
    demo(mk, park){
      const F = FINAL['26R'], fin = add(THR['26R'], norm(CRS['26R'] + 180), 2.6), out = add(THR['26L'], CRS['26L'], 4), inb = add(WP.VICTU.p, 20, 6);
      const hp = GN[HOLDS[endHolds('26L')[0]].node].p, ids = ['B19', 'C20', 'D12', 'A15'];
      return [
        mk('DAL1103', 'A321', 'DEP', park(ids[0], { need: null, reqAt: 99999 })), mk('DAL264', 'A333', 'DEP', park(ids[1], { need: null, reqAt: 99999 })),
        mk('SWA603', 'B738', 'DEP', park(ids[2], { need: null, reqAt: 99999 })), mk('AAL101', 'B77W', 'DEP', park(ids[3], { need: null, reqAt: 99999 })),
        mk('DAL101', 'A320', 'DEP', { ground: true, state: 'HOLDPT', hp: endHolds('26L')[0], x: hp[0], y: hp[1], hdg: CRS['26L'], gs: 0 }),
        mk('DAL702', 'B739', 'ARR', { state: 'FINAL', mode: 'FINAL', app: '26R', freq: 'TWR', x: fin[0], y: fin[1], hdg: CRS['26R'], alt: 1850, gs: 140, vs: -750, o: 'KLAX' }),
        mk('DAL1', 'A321', 'DEP', { state: 'CLIMB', x: out[0], y: out[1], hdg: 271, alt: 3200, gs: 210, vs: 2000, tgtAlt: 5000, d: 'KDEN' }),
        mk('DAL1111', 'A321', 'ARR', { state: 'INBOUND', x: inb[0], y: inb[1], hdg: 200, alt: 9000, gs: 250, vs: -1000, tgtAlt: 8000, o: 'KATL' })
      ];
    },
    thumb(k, zoom, W){
      if (k === 'app') return v => { v.scale *= 1.3; };
      if (k === 'twr') { const c = ARP; return v => { v.cx = c[0] + 0.3; v.cy = c[1] - 0.2; v.scale = W/3.2; }; }
      const c = zoom === 'apron' ? STANDS.find(s => s.id === 'B19').p : ARP;
      return v => { v.cx = c[0]; v.cy = c[1]; v.scale = W/((zoom === 'apron' ? 700 : 3200)*M2NM); };
    },
    figHold: 'VICTU', emergHp: Object.keys(HOLDS)[0],
    figConsole: v => { v.scale *= 1.2; },
    cmdHint: 'Command, e.g. DAL702 A30 APP · DAL1103 TAXI · DAL1 CROSS · / to focus, Tab cycles flights'
  }
};
// no maintenance hangars are modelled at Atlanta yet
APT.hangars = [];
