// ═════════════════════════ Paris Charles de Gaulle (LFPG) airport profile for the engine ═════════════════════════
// Builds every global the engine reads from the chart data in lfpg.js (LFPG) and the aerodrome in lfpg-ground.js (metres
// east and north of the ARP). Adapted from the Madrid engine (lemd-engine.js: two pairs of parallels used all at once) and
// the Copenhagen engine (ekch-engine.js: the generated ground layout). In the west flow arrivals land on 26L and 27R and
// departures leave from 26R and 27L; in the east flow arrivals land on 08R and 09L and departures leave from 08L and 09R.
// S.rwy names the flow (its south landing runway, 26L or 08R) and each aircraft gets its own runway: an arrival lands on
// the side it comes from (APT.landRwyOf), a departure leaves from the runway nearer its stand by taxi (APT.depRwyOf).
// The landing runways are the outer ones, so arrivals cross a departure runway on their way in.
Object.assign(TYPES, LFPG.TYPES);
const LL = p => xy(p[0], p[1]);
const G = LFPG_GROUND;
const EN = (e, n) => [e*M2NM, n*M2NM];                     // metres east and north of the ARP (the map origin) → NM

// ═════════════════════════ runways ═════════════════════════
// a frame along each runway: m from the pavement end a (the low-numbered end), off to the left
function rwyFrame(r){
  const a = EN(...r.a), b = EN(...r.b), L = dist(...a, ...b), RU = [(b[0]-a[0])/L, (b[1]-a[1])/L], RN = [-RU[1], RU[0]];
  const rm = (m, off=0) => [a[0] + (RU[0]*m + RN[0]*off)*M2NM, a[1] + (RU[1]*m + RN[1]*off)*M2NM];
  const mOf = p => ((p[0]-a[0])*RU[0] + (p[1]-a[1])*RU[1])/M2NM, offOf = p => ((p[0]-a[0])*RN[0] + (p[1]-a[1])*RN[1])/M2NM;
  const len = r.len, TURN_W = [[30, 0]], TURN_E = [[len - 30, 0]];
  return { id: r.id, lo: r.lo, hi: r.hi, len, m0: 0, m1: len, thr: r.thr, elev: r.elev, rm, mOf, offOf, RU, TURN_W, TURN_E, TURN_END: { W: 30, E: len - 30 },
    roll: [70, len - 70], ends: true, width: r.width || 45 };
}
// 08R/26L first: the runway the engine falls back on
const RWY_LIST = ['08R26L', '08L26R', '09R27L', '09L27R'].map(id => rwyFrame(G.runways.find(r => r.id === id)));
const R0 = RWY_LIST[0];
const rm = R0.rm, mOf = R0.mOf, offOf = R0.offOf, RU = R0.RU;
const RWY_M = R0.len, THR_LO_M = R0.thr['08R'], THR_HI_M = R0.thr['26L'];
const RW_LO = '08R', RW_HI = '26L';
const THR = {}, CRS = {}, THR_ELEV = {};
for (const R of RWY_LIST) {
  THR[R.lo] = R.rm(R.thr[R.lo], 0); THR[R.hi] = R.rm(R.thr[R.hi], 0);
  CRS[R.lo] = brg(...R.rm(0), ...R.rm(R.len)); CRS[R.hi] = norm(CRS[R.lo] + 180);
  THR_ELEV[R.lo] = R.elev[R.lo]; THR_ELEV[R.hi] = R.elev[R.hi];
}
const T_LO = THR[RW_LO], T_HI = THR[RW_HI], CRS_LO = CRS[RW_LO], CRS_HI = CRS[RW_HI];
const crsOf = rw => CRS[rw] ?? CRS_HI;
const ELEV = LFPG.elev;
const ARP = LL(LFPG.arp);
const parallelOf = rw => ({ '08L': '08R', '08R': '08L', '26L': '26R', '26R': '26L', '09L': '09R', '09R': '09L', '27L': '27R', '27R': '27L' })[rw];
// no road crossing, no border fence, no rock
const XING_M = -1e9, XING_SKEW = 0, XING_HW = 0, xingM = o => XING_M;
const FRONTIER = [], R164 = [], ROCK = [], ROCK_TOP = [0, 0];
const TURN_W = R0.TURN_W, TURN_E = R0.TURN_E, TURN_END = R0.TURN_END, TURN_PAD = {};
const RWYS_BY_END = rw => RWY_LIST.find(R => R.lo === rw || R.hi === rw) || R0;

// ═════════════════════════ runway configurations (20-1P) ═════════════════════════
const CFG = LFPG.CONFIGS;
const configOf = rw => /^2/.test(rw) ? 'west' : 'east';
const cfgNow = () => configOf(S.rwy);
const landRwys = (c = cfgNow()) => [CFG[c].land.south, CFG[c].land.north];
const depRwysOf = (c = cfgNow()) => [CFG[c].dep.south, CFG[c].dep.north];

// ═════════════════════════ taxiways, holding points, stands (lfpg-ground.js) ═════════════════════════
const inF0 = (e, n) => { const p = EN(e, n); return [mOf(p), offOf(p)]; };
for (const [id, e, n] of G.nodes) gn(id, ...inF0(e, n));
for (const [id, e, n] of G.rnodes) gn(id, ...inF0(e, n));
// a runway crossing (through an x node on the centreline) follows its holding points' own links to the runway edge, so it
// is an unpainted link (bare): drawn as those links and the runway, not as a lane of its own
const P_LANES = {};
for (const [a, b, tw, mid] of G.edges) { const n0 = GE.length; chain(a, mid.map(([e, n]) => inF0(e, n)), b, tw);
  if (a[0] === 'x' || b[0] === 'x') for (let i = n0; i < GE.length; i++) GE[i].bare = true;
  const ow = P_LANES[a + '>' + b]; if (ow) for (let i = n0; i < GE.length; i++) GE[i].ow = ow; }
// W3 and W4 cross between runway 08L/26R and their holding points; the ground data joined each hold to the other's line, back round the
// crossing. W3 is 26R's rapid exit and W4 08L's, each straight on to its own hold
{ const h = G.holds, f = G.fil, l = G.hlink || (G.hlink = {}), r3 = h.W4[1], f3 = f.W4, r4 = h['W3~2'][1], f4 = f['W3~2'];
  h.W3[1] = r3; h.W3[5] = '26R'; f.W3 = f3; l.W3 = [[1828, 130.7], [1812, 137], [1801, 140.5]];
  h.W4[1] = r4; h.W4[5] = '08L'; f.W4 = f4; l.W4 = [[1788, 128], [1819, 138.7], [1828, 142]];
  for (const k of ['W3~2', 'W4~2']) { delete h[k]; delete f[k]; delete l[k]; if (G.leads) delete G.leads[k]; } if (G.leads) { delete G.leads.W3; delete G.leads.W4; } }
const HOLDS = {}, FIL = {};
for (const [k, [node, rwy, on, m, off, dirs, end]] of Object.entries(G.holds)) {
  HOLDS[k] = { node, rwy, on, m, off, dirs: dirs.split(',').filter(Boolean), end: end || null, ref: k.replace(/~\d+$/, '') };
  HOLDS[k].base = ((G.hside || {})[HOLDS[k].ref] || [])[0];
  { const Rh = RWY_LIST.find(R => R.id === on) || RWY_LIST[0], n0 = GE.length;
    chain(rwy, ((G.hlink || {})[k] || []).map(([mm, oo]) => { const p = Rh.rm(mm, oo); return [mOf(p), offOf(p)]; }), node, HOLDS[k].base || HOLDS[k].ref);
    for (let i = n0; i < GE.length; i++) GE[i].hl = true; }
  FIL[k] = { W: G.fil[k], E: G.fil[k] };
}
for (const [id, rid] of Object.entries(G.hs)) if (GN[id]) GN[id].p.hs = rid;

// stands, by the parking areas of the 20-9 charts: U to Z and T round Terminal 1; A and C (Terminals 2A and 2C), B and D
// (2B and 2D), E, K and L (2E and its satellites), F (2F), J (2G); H (Terminal 3); M, N and P the cargo aprons; G, Q, R, S,
// CF, I and EN the remote and maintenance stands, used to tow to and from
const TERM_OF_AREA = { T: '1', U: '1', V: '1', W: '1', X: '1', Y: '1', Z: '1', A: '2AC', C: '2AC', B: '2BD', D: '2BD', E: '2E', K: '2E', L: '2E',
  F: '2F', J: '2G', H: '3', M: 'C', N: 'C', P: 'C' };
const STANDS = G.gates.filter(g => g[7] !== 'TT' && g[7] !== 'DI').map(g => { const [id, ar, [e, n], node] = g, p = EN(e, n), sp = +g[6] || null, term = TERM_OF_AREA[ar] || 'R';
  return { id, term, p, m: mOf(p), off: offOf(p), node, area: term === 'R' || term === 'C' ? 'remote' : 'civil', occ: null, noLead: !g[5], line: g[5] ? g[5].map(([x, y]) => EN(x, y)) : null,
    use: g[7], h0: g[4], ...(sp ? { maxSpan: Math.round(sp*10)/10 } : {}), ...((G.vac || {})[id] ? { vacant: G.vac[id] } : {}) }; });
// the charts give the stop position (the nose): the aircraft's middle is set back along the lead-in by half the length of
// the largest type the stand takes (never more than 40% of the lead-in)
STANDS.forEach(s => { s.lp = GN[s.node].p; const L = dist(...s.lp, ...s.p)/M2NM, half = s.maxSpan ? Math.min(34, Math.max(11, s.maxSpan*0.52)) : 20, k = Math.min(half, L*0.4);
  if (L > 12) { const u = [(s.lp[0] - s.p[0])/(L*M2NM), (s.lp[1] - s.p[1])/(L*M2NM)]; s.p = [s.p[0] + u[0]*k*M2NM, s.p[1] + u[1]*k*M2NM]; s.m = mOf(s.p); s.off = offOf(s.p); }
  s.hdg = L > 3 ? brg(...s.lp, ...s.p) : (s.h0 ?? 0); });
// two holding points' links that cross on the way to the runway (N3 and N9, the two rapid exits off 09/27 that make an X):
// a node where they cross, so the two lanes meet there (the turn from one to the other is far too sharp to take)
function crossLinks(){
  const isLink = e => e.hl || (e.a + e.b).includes('sk'), inner = v => v > 0.02 && v < 0.98;
  // where p-q meets a-b: [t along p-q, u along a-b, the point]
  const xpt = (p, q, a, b) => { const d = (q[0]-p[0])*(b[1]-a[1]) - (q[1]-p[1])*(b[0]-a[0]); if (Math.abs(d) < 1e-14) return null;
    const t = ((a[0]-p[0])*(b[1]-a[1]) - (a[1]-p[1])*(b[0]-a[0]))/d, u = ((a[0]-p[0])*(q[1]-p[1]) - (a[1]-p[1])*(q[0]-p[0]))/d;
    return t > -0.02 && t < 1.02 && u > -0.02 && u < 1.02 ? [t, u, [p[0] + t*(q[0]-p[0]), p[1] + t*(q[1]-p[1])]] : null; };
  const all = GE.filter(e => !e.bare && !/^R/.test(e.a) && !/^R/.test(e.b)), C = 0.06, grid = new Map(), key = (x, y) => x + ',' + y;
  for (const e of all) { const a = GN[e.a].p, b = GN[e.b].p;
    for (let x = Math.floor(Math.min(a[0], b[0])/C); x <= Math.floor(Math.max(a[0], b[0])/C); x++) for (let y = Math.floor(Math.min(a[1], b[1])/C); y <= Math.floor(Math.max(a[1], b[1])/C); y++) {
      const k = key(x, y); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(e); } }
  const splits = new Map(), seen = new Set(), add = (e, t, id) => { if (!splits.has(e)) splits.set(e, []); if (!splits.get(e).some(([, v]) => v === id)) splits.get(e).push([t, id]); };
  let nX = 0;
  for (const e1 of all.filter(isLink)) { const a = GN[e1.a].p, b = GN[e1.b].p, cand = new Set();
    for (let x = Math.floor(Math.min(a[0], b[0])/C); x <= Math.floor(Math.max(a[0], b[0])/C); x++) for (let y = Math.floor(Math.min(a[1], b[1])/C); y <= Math.floor(Math.max(a[1], b[1])/C); y++) for (const e of grid.get(key(x, y)) || []) cand.add(e);
    for (const e2 of cand) { if (e1 === e2 || [e1.a, e1.b].some(v => v === e2.a || v === e2.b)) continue;
      if (e1.tw === e2.tw && !(e1.a + e1.b + e2.a + e2.b).includes('sk')) continue;   // a stop bar's own turn-offs, overlapping
      const pk = [GE.indexOf(e1), GE.indexOf(e2)].sort().join(); if (seen.has(pk)) continue; seen.add(pk);
      const r = xpt(a, b, GN[e2.a].p, GN[e2.b].p); if (!r) continue; const [t, u, q] = r;
      if (inner(t) && inner(u)) { const id = 'kx' + (nX++); gn(id, mOf(q), offOf(q)); add(e1, t, id); add(e2, u, id); }
      else if (inner(t)) add(e1, t, u < 0.5 ? e2.a : e2.b);      // e2 ends on e1: a T, joined there
      else if (inner(u)) add(e2, u, t < 0.5 ? e1.a : e1.b); } }
  for (const [e, ss] of splits) { const hl = e.hl, line = e.line; GE.splice(GE.indexOf(e), 1);
    GN[e.a].adj = GN[e.a].adj.filter(([, x]) => x !== e); GN[e.b].adj = GN[e.b].adj.filter(([, x]) => x !== e);
    const seq = [e.a, ...ss.sort((x, y) => x[0] - y[0]).map(([, id]) => id), e.b];
    for (let i = 1; i < seq.length; i++) { ge(seq[i-1], seq[i], e.tw); const ne = GE[GE.length - 1]; if (hl) ne.hl = true; if (line) ne.line = line; } }
}
joinGaps(); tFillets({ R: 30 }); kinkLinks(); smoothKinks(); crossLinks();
const APRONS = G.aprons.map(r => r.map(([e, n]) => inF0(e, n)));
// which side of each runway the terminals are on
{ const civ = STANDS.filter(s => s.area === 'civil'), c = civ.reduce((a, s) => [a[0] + s.p[0]/civ.length, a[1] + s.p[1]/civ.length], [0, 0]); for (const R of RWY_LIST) R.side = Math.sign(R.offOf(c)) || 1; }

// taxiway names as said: letter by letter with the digits as numbers (A19W "Alfa 19 Whiskey"); the intermediate holding
// positions as the AIP names them (VK "Victor Kilo")
const NATO = { A: 'Alfa', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo', F: 'Foxtrot', G: 'Golf', H: 'Hotel', I: 'India', J: 'Juliett', K: 'Kilo', L: 'Lima', M: 'Mike',
  N: 'November', O: 'Oscar', P: 'Papa', Q: 'Quebec', R: 'Romeo', S: 'Sierra', T: 'Tango', U: 'Uniform', V: 'Victor', W: 'Whiskey', X: 'X-ray', Y: 'Yankee', Z: 'Zulu' };
const twyWords = t => { const b = t.replace(/~\d+$/, '');
  return (b.match(/[A-Z]|\d+/g) || [b]).map(x => NATO[x] || x).join(' '); };
const PHON = {};
for (const e of GE) if (e.tw && e.tw !== 'APRON' && !PHON[e.tw]) PHON[e.tw] = twyWords(e.tw);
for (const k of Object.keys(HOLDS)) PHON[k] = twyWords(k);
const IHP_LIST = (G.ihps || []).filter(([id, node]) => GN[node]).map(([id, node]) => ({ id, node, ph: twyWords(id), alias: [] }));
for (const h of IHP_LIST) PHON[h.id] = h.ph;
for (const [k, [ref, w]] of Object.entries(G.hside || {})) { PHON[k] = twyWords(ref) + (w ? ', ' + w : ''); for (const v of Object.keys(HOLDS)) if (HOLDS[v].ref === k) PHON[v] = PHON[k]; }
PHON.APRON = 'the apron';

// ── departure entries: the holding points at the runway end (the full length) and the AIP's intersection take-off points
// (where the ground file lists them), each only where the aircraft can turn onto the runway the way it departs
const endHolds = rw => Object.keys(HOLDS).filter(k => HOLDS[k].end === rw);
const intxRun = (k, rw) => { const tr = (G.tora || {})[rw + '|' + HOLDS[k].ref]; if (tr) return tr;
  const H = HOLDS[k], R = rwyById(H.on), m = R.mOf(GN[H.rwy].p); return rw === R.lo ? R.len - m : m; };
const intxWay = (k, rw) => HOLDS[k].dirs.includes(rw) || turnOnto(k, rw);   // dirs are the ways off; a listed intersection needs only the turn
const intxHolds = rw => Object.keys(HOLDS).filter(k => { const H = HOLDS[k], R = RWYS_BY_END(rw);
    return H.on === R.id && !H.end && ((G.intx || {})[rw] || []).includes(H.ref) && intxWay(k, rw); })
  .sort((a, b) => intxRun(b, rw) - intxRun(a, rw));
const depHolds = rw => [...endHolds(rw), ...intxHolds(rw)];
const depHoldAs = (ac, hp) => { const rw = depRw(ac), ok = depHolds(rw); if (!HOLDS[hp] || ok.includes(hp)) return hp;
  return ok.find(k => HOLDS[k].ref === HOLDS[hp].ref) || hp; };
// ── each aircraft's runway. A departure leaves from the runway its holding point is on, otherwise from the departure
// runway of the flow nearer its stand by taxi distance (the north one for Terminal 1 and the north aprons, the south one
// for Terminal 2); an arrival lands on the side it comes from
const routeLen = (from, to) => { const r = route(from, to); return r ? pathLen(r.nodes) : Infinity; };
const fromNode = ac => ac.stand && !ac.leftStand ? ac.stand.node : (nearestNode([ac.x, ac.y], n => !/^R/.test(n.id)) || {}).id;
const DEP_PICK = new Map();
function depRwyOf(ac){
  const now = depRwysOf();
  if (ac.cto && ac.depRwy) return ac.depRwy;
  if (ac.hp && HOLDS[ac.hp]) { const r = now.find(r => RWYS_BY_END(r).id === HOLDS[ac.hp].on); if (r) return r; }
  if (ac.depRwy && now.includes(ac.depRwy)) return ac.depRwy;
  const from = fromNode(ac); if (!from) return now[0];
  const key = cfgNow() + '|' + from;
  if (!DEP_PICK.has(key)) { let best = now[0], bl = Infinity;
    for (const r of now) for (const k of endHolds(r)) { const L = routeLen(from, HOLDS[k].node); if (L < bl) { bl = L; best = r; } }
    DEP_PICK.set(key, best); }
  return DEP_PICK.get(key);
}
const gateSide = gate => (LFPG.DIR[gate] || LFPG.DIR.NE).side;
const landRwyOf = ac => CFG[cfgNow()].land[gateSide(ac.gate)];

// a departure's holding point: the runway end nearest by the taxi route; a medium (not a heavy) may be sent to an
// intersection with 2,500 m or more of runway ahead when the queue at the end is long (34 from E8, 16 from E3): about a
// minute and a half for each aircraft already waiting there
function depHold(ac){
  const rw = depRw(ac), from = ac.stand && !ac.leftStand ? ac.stand.node : (nearestNode([ac.x, ac.y], n => !/^R/.test(n.id)) || {}).id;
  const ends = endHolds(rw).length ? endHolds(rw) : depHolds(rw), med = ac.perf && ac.perf.wake !== 'H' && ac.perf.wake !== 'J';
  const ks = med ? [...ends, ...intxHolds(rw).filter(k => intxRun(k, rw) >= 2500)] : ends;
  let best = ends[0], bl = Infinity;
  if (!from) return best;
  const q = k => S.acs.filter(o => o !== ac && o.kind === 'DEP' && !o.airborne && o.hp === k && /TAXI|HOLDPT|HELD|LINEUP/.test(o.state)).length;
  const rs = routesFrom(from, ks.map(k => HOLDS[k].node));
  // an intersection that needs a runway crossing to reach costs four minutes more (one the far side of a runway is no help)
  for (const k of ks) { const r = rs.get(HOLDS[k].node), L = r ? pathLen(r.nodes) : Infinity, x = r ? r.nodes.filter(id => /^x/.test(id)).length : 0, c = L/12*3600 + 90*q(k) + (ends.includes(k) ? 0 : 60 + 240*x);
    if (c < bl) { bl = c; best = k; } }
  return best;
}
function pushRec(ac){
  const st = ac.stand, h = depHold(ac), to = h && HOLDS[h].node; if (!to) return 'east';
  const len = f => { const r = route(st.node, to, undefined, norm(laneDir(st, f) + 180)); return r ? pathLen(r.nodes) : Infinity; };
  const opts = ['east', 'west', 'north', 'south'].map(f => [f, len(f)]).sort((a, b) => a[1] - b[1]);
  if (opts[0][1] < Infinity) return opts[0][0];
  const r = route(st.node, to);
  if (!r || r.nodes.length < 2) return 'east';
  const b = brg(...st.lp, ...GN[r.nodes[1]].p), off = f => Math.abs(angDiff(norm(laneDir(st, f) + 180), b));
  return ['east', 'west', 'north', 'south'].sort((x, y) => off(x) - off(y))[0];
}
// the side of the runway an arrival vacates to: the terminal's, or its stand's
function sideFor(ac, R){
  if (!ac || !ac.stand) return R.side;
  const o = R.offOf(ac.stand.p); return Math.abs(o) > 60 ? Math.sign(o) : R.side;
}
function exitsFor(rw, ac){
  const R = RWYS_BY_END(rw), up = rw === R.lo, thr = R.thr[rw], side = sideFor(ac, R);
  const ks = Object.keys(HOLDS).filter(k => { const H = HOLDS[k]; return H.on === R.id && H.dirs.includes(rw) && (up ? H.m > thr + 600 : H.m < thr - 600); });
  const near = ks.filter(k => Math.sign(HOLDS[k].off) === side), far = ks.filter(k => Math.sign(HOLDS[k].off) !== side);
  const order = a => a.sort((x, y) => (HOLDS[x].m - HOLDS[y].m)*(up ? 1 : -1));
  return [...order(near), ...order(far)];
}
function exitFor(ac, name){
  const rw = ac.app || landRw(ac), R = RWYS_BY_END(rw);
  if (HOLDS[name] && HOLDS[name].on === (ac.rwyId || R.id)) return name;
  const m = R.mOf([ac.x, ac.y]), dir = rw === R.lo ? 1 : -1, side = sideFor(ac, R);
  const ks = Object.keys(HOLDS).filter(k => (HOLDS[k].ref === name || HOLDS[k].base === name) && HOLDS[k].on === R.id && (HOLDS[k].m - m)*dir > 20);
  return ks.sort((a, b) => (Math.sign(HOLDS[b].off) === side) - (Math.sign(HOLDS[a].off) === side) || (HOLDS[a].m - HOLDS[b].m)*dir)[0] || null;
}

// ═════════════════════════ aerodrome drawing ═════════════════════════
const AD_SITE = { pave: { w: 23 }, aprons: APRONS, roads: [], buildings: [], twyExtra: [], shoulder: [0, RWY_M], serviceRoad: false, paag: [], floods: [], twyLabels: [], hotspots: [], labels: [] };
const TERM_NAME = { '1': 'Terminal 1', '2AC': 'Terminals 2A and 2C', '2BD': 'Terminals 2B and 2D', '2E': 'Terminal 2E', '2F': 'Terminal 2F', '2G': 'Terminal 2G', '3': 'Terminal 3', C: 'cargo stands', R: 'remote stands' };
const TERM_LABELS = (() => { const by = {}; for (const s of STANDS) if (s.term !== 'R') (by[s.term] ||= []).push(s.p); return Object.entries(by).map(([t, ps]) => [(t === 'C' ? 'CARGO' : TERM_NAME[t].toUpperCase()), ps.reduce((a, p) => [a[0] + p[0]/ps.length, a[1] + p[1]/ps.length], [0, 0])]); })();
const paveW = tw => 23, RET_NODES = new Set();
function drawLfpg(){
  const sc = V.scale, mpx = sc/1852, IMG = mapImagery();
  const P2 = p => [sx(p[0]), sy(p[1])];
  const pathP = (pts, close = true) => { cx.beginPath(); pts.forEach((p, i) => cx[i ? 'lineTo' : 'moveTo'](...P2(p))); if (close) cx.closePath(); };
  const lw = m => Math.max(1, m*mpx);
  const rwyPoly = (R, w, m0 = 0, m1 = R.len) => [R.rm(m0, -w/2), R.rm(m1, -w/2), R.rm(m1, w/2), R.rm(m0, w/2)];
  const ORDER = RWY_LIST;
  if (sc <= 70) { cx.fillStyle = rgba('rwyOut', .9); for (const R of ORDER) { pathP(rwyPoly(R, Math.max(R.width, 2.2/mpx), R.m0, R.m1)); cx.fill(); } return; }
  cx.lineJoin = 'round'; cx.lineCap = 'round';
  const REAL = drawSurface();   // the real ground from aerial photos (surface.js); plain pavement until it has loaded
  if (REAL) {
    // nothing to pave
  } else if (!IMG) {
    cx.fillStyle = C.concrete; for (const a of APRONS) { pathP(a.map(([m, o]) => rm(m, o))); cx.fill(); }
    cx.strokeStyle = C.concrete; cx.lineWidth = lw(60);
    for (const e of GE) { if (e.tw !== 'APRON') continue; pathP([GN[e.a].p, GN[e.b].p], false); cx.stroke(); }
    cx.lineWidth = lw(48); for (const s of STANDS) { pathP([s.lp, s.p], false); cx.stroke(); }
    cx.strokeStyle = C.asphalt;
    for (const e of GE) { if (e.tw === 'APRON' && !apronLink(e)) continue; cx.lineWidth = lw(paveW(e.tw)); pathP([GN[e.a].p, GN[e.b].p], false); cx.stroke(); }
    cx.lineWidth = lw(23); for (const k in FIL) { const R = rwyById(HOLDS[k].on); pathP(FIL[k].W.map(([m, o]) => R.rm(m, o)), false); cx.stroke(); }
  } else {
    const lines = GE.filter(e => e.tw !== 'APRON').map(e => ({ pts: [P2(GN[e.a].p), P2(GN[e.b].p)], w: paveWidth(e.tw) }));
    for (const k in FIL) { const R = rwyById(HOLDS[k].on); lines.push({ pts: FIL[k].W.map(([m, o]) => P2(R.rm(m, o))), w: paveWidth() }); }
    drawPavement(lines, G.buildings.map(b => b.pts.map(([e, n]) => P2(EN(e, n)))), mpx);
  }
  if (!IMG) { cx.fillStyle = C.bld; cx.strokeStyle = C.bldEdge; cx.lineWidth = 1; for (const b of G.buildings) { pathP(b.pts.map(([e, n]) => EN(e, n))); cx.fill(); cx.stroke(); } }
  // taxiway bridges (none at Copenhagen; kept for the generator's output): the deck a little wider than the taxiway, with a
  // parapet each side and the abutments marked at each end
  if (sc > 110 && !REAL) for (const [, line] of G.bridges || []) {
    const P = line.map(([e, n]) => EN(e, n)), hw = 23/2 + 6, side = k => P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], h = brg(...a, ...b) + 90*k; return add(p, h, hw*M2NM); });
    const L = side(1), Rr = side(-1);
    cx.fillStyle = IMG ? 'rgba(120,124,128,.55)' : C.asphalt; pathP([...L, ...Rr.slice().reverse()]); cx.fill();
    cx.strokeStyle = C.name === 'dark' ? 'rgba(220,226,230,.8)' : 'rgba(60,64,70,.85)'; cx.lineWidth = Math.max(1.2, lw(1.2));
    for (const s of [L, Rr]) { pathP(s, false); cx.stroke(); }
    for (const i of [0, P.length - 1]) { pathP([L[i], Rr[i]], false); cx.stroke(); }
  }
  for (const R of ORDER) {
    if (!REAL) {
      cx.fillStyle = rgba('rwyOut', .55); pathP(rwyPoly(R, R.width + 15, R.m0, R.m1)); cx.fill();
      cx.fillStyle = C.rwy; pathP(rwyPoly(R, R.width, R.m0, R.m1)); cx.fill();
    }
    if (sc > 150) drawRwyPaint(R, P2, pathP, lw, mpx);
  }
  if (sc > 150) {
    { const seen = new Set(), leads = []; for (const k in FIL) { for (const f of (G.leads || {})[k] || [FIL[k].W]) { const key = HOLDS[k].on + JSON.stringify(f); if (seen.has(key)) continue; seen.add(key);
      const R = rwyById(HOLDS[k].on), L = leadLine(f), sd = Math.sign(L[L.length - 1][1]) || 1;
      leads.push(L.map(([m, o]) => P2(R.rm(m, Math.abs(o) < 0.9 ? sd*0.9 : o)))); } }
      groundLines(lw(0.35), () => leads.forEach(strokeSmooth)); }
    paintEdgeLines(lw(0.35));
    // runway holding positions, pattern A, each with its stop bar
    cx.fillStyle = '#f5c518'; cx.strokeStyle = '#f5c518';
    drawHoldBars();
    groundLines(lw(0.3), () => { for (const s of STANDS) if (!s.noLead) { if (s.line && s.line.length > 1 && s.lineOk !== false) { if (s.lineOk == null) { const L = s.line.reduce((a, q, i) => i ? a + dist(...s.line[i-1], ...q) : 0, 0); s.lineOk = L < 1.25*dist(...s.line[0], ...s.line[s.line.length-1]) + 10*M2NM; } if (s.lineOk) { pathP(s.line, false); cx.stroke(); continue; } } const L = dist(...s.lp, ...s.p)/M2NM, f = L > 90 ? 1 - 90/L : 0; pathP([[s.lp[0] + (s.p[0] - s.lp[0])*f, s.lp[1] + (s.p[1] - s.lp[1])*f], s.p], false); cx.stroke(); } });
    cx.save(); if (IMG) clipOut(G.buildings.map(b => b.pts.map(([e, n]) => P2(EN(e, n))))); drawStandDetail(null, null, mpx, false); cx.restore();
    drawGroundSigns();
  }
}
// ICAO Annex 14 runway markings: edge lines, the centreline between the thresholds, threshold stripes (16 on the 60 m
// 60 m runways), the aiming point (400 m in) and touchdown zone bars, the designators and the arrows before a displaced
// threshold (14, 34)
function drawRwyPaint(R, P2, pathP, lw, mpx){
  const hw = R.width/2 - 1.5, quad = (m1, o1, m2, o2) => { pathP([R.rm(m1, o1), R.rm(m2, o1), R.rm(m2, o2), R.rm(m1, o2)]); cx.fill(); };
  cx.fillStyle = C.paint; cx.strokeStyle = C.paint;
  cx.lineWidth = lw(0.9); pathP([R.rm(0, hw), R.rm(R.len, hw)], false); cx.stroke(); pathP([R.rm(0, -hw), R.rm(R.len, -hw)], false); cx.stroke();
  cx.beginPath(); for (let m = R.thr[R.lo] + 110; m < R.thr[R.hi] - 120; m += 50) { const [a, b] = [P2(R.rm(m, 0)), P2(R.rm(Math.min(m + 30, R.thr[R.hi] - 110), 0))]; cx.moveTo(...a); cx.lineTo(...b); } cx.stroke();
  const n = R.width >= 60 ? 8 : 6, aim = R.len >= 2400 ? 400 : 300, tdz = [[150, 3], [300, 3], [450, 2], [600, 2], [750, 1], [900, 1]];
  for (const [m0, dir] of [[R.thr[R.lo], 1], [R.thr[R.hi], -1]]) {
    quad(m0, -hw, m0 + dir*1.8, hw);
    for (let i = 0; i < n; i++) for (const k of [-1, 1]) { const o = k*(3 + i*(hw - 3)/n); quad(m0 + dir*6, o, m0 + dir*36, o + k*1.8); }
    for (const k of [-1, 1]) quad(m0 + dir*aim, k*6, m0 + dir*(aim + 50), k*16);
    for (const [d, c] of tdz) if (d !== aim) for (const k of [-1, 1]) for (let j = 0; j < c; j++) { const o = k*(6 + j*3.6); quad(m0 + dir*d, o, m0 + dir*(d + 22.5), o + k*1.8); }
    const pre = dir > 0 ? m0 : R.len - m0;
    if (pre > 60) {
      cx.lineWidth = lw(0.9);
      for (let d = 30; d < pre - 15; d += 60) { const m = m0 - dir*d; pathP([R.rm(m - dir*18, 0), R.rm(m, 0)], false); cx.stroke(); pathP([R.rm(m - dir*8, -3), R.rm(m, 0), R.rm(m - dir*8, 3)], false); cx.stroke(); }
      for (const k of [-1, 1]) { const m = m0 - dir*8; pathP([R.rm(m - dir*10, k*6), R.rm(m, k*10), R.rm(m - dir*10, k*14)], false); cx.stroke(); }
    }
  }
  for (const [rw, m0] of [[R.lo, R.thr[R.lo] + 70], [R.hi, R.thr[R.hi] - 70]]) drawRwyDesignator(...P2(R.rm(m0, 0)), rw, crsOf(rw), Math.max(9, 16*mpx));
}
function drawLfpgTop(){
  const sc = V.scale, mpx = sc/1852, IMG = mapImagery();
  const P2 = p => [sx(p[0]), sy(p[1])];
  if (sc > 110) {
    cx.save(); cx.globalCompositeOperation = C.glow;
    const r = Math.max(1.1, 0.9*mpx), glow = (p, col) => { const [X, Y] = P2(p); cx.fillStyle = col; cx.beginPath(); cx.arc(X, Y, r, 0, 7); cx.fill(); };
    for (const R of RWY_LIST) {
      if (!rwysInUse().some(rw => RWYS_BY_END(rw) === R)) continue;
      const hw = R.width/2 + 0.5;
      for (let m = 0; m <= R.len; m += 60) { glow(R.rm(m, hw), 'rgba(255,244,214,.75)'); glow(R.rm(m, -hw), 'rgba(255,244,214,.75)'); }
      for (let o = -hw + 1; o <= hw - 1; o += 4) { glow(R.rm(R.thr[R.lo], o), 'rgba(90,255,140,.9)'); glow(R.rm(R.thr[R.hi], o), 'rgba(90,255,140,.9)'); }
      for (let m = R.thr[R.lo]; m <= R.thr[R.hi]; m += 30) glow(R.rm(m, 0), m > R.thr[R.hi] - 900 ? 'rgba(255,90,90,.7)' : 'rgba(255,250,235,.55)');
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
const DIR = LFPG.DIR, GATES = Object.keys(DIR);
const STAR_FIXES = new Set(Object.values(LFPG.STARS).flatMap(s => s.pts.map(p => p[0])));
const SID_ENDS = new Set(Object.values(LFPG.SIDS).map(s => s.pts[s.pts.length - 1][0]));
for (const [id, p] of Object.entries(LFPG.FIX)) if (!LFPG.NAV[id]) wp(id, p[0], p[1], STAR_FIXES.has(id) || SID_ENDS.has(id) ? {} : { minor: true });
for (const [id, n] of Object.entries(LFPG.NAV)) wp(id, ...n.p, { note: `${n.name} ${n.freq}` });
for (const id of Object.keys(LFPG.FIX)) if (/^BASE/.test(id)) WP[id].hide = true;
const RADAR_REF = ARP;
// the STAR for a direction in a flow
const STAR_OF = (g, c = cfgNow()) => LFPG.STARS[DIR[g].star[c]];
const starFrom = (g, c) => { const pts = STAR_OF(g, c).pts.map(p => p[0]); return pts.slice(Math.max(0, pts.indexOf(DIR[g].entry[c]))); };
for (const [id, h] of Object.entries(LFPG.HOLDS_AIR)) WP[id].hold = { inb: Math.round(h.inb), min: h.min, left: h.turn === 'L' };
// where the simulator picks each arrival up, and at what level: the STAR's published altitude there (or the next one)
const starAltAt = (g, c) => { const pts = STAR_OF(g, c).pts, i = Math.max(0, pts.findIndex(p => p[0] === DIR[g].entry[c])); const a = pts.slice(i).find(p => p[1]); return a ? a[1] : 13000; };
const ENTRY = {}, ENTRY_ALT = {}, PRE_ALT = {}, HOLD_AT = {};
for (const g of GATES) {
  Object.defineProperty(ENTRY, g, { enumerable: true, get: () => WP[DIR[g].entry[cfgNow()]].p });
  Object.defineProperty(ENTRY_ALT, g, { enumerable: true, get: () => Math.max(11000, starAltAt(g, cfgNow())) });
  Object.defineProperty(PRE_ALT, g, { enumerable: true, get: () => ENTRY_ALT[g] + 12000 });
  Object.defineProperty(HOLD_AT, g, { enumerable: true, get: () => { const p = STAR_OF(g).pts; return p[p.length - 1][0]; } });
}

// ── ILS approaches: the localiser from the intermediate fix (3 NM outside the final approach point), the 3° glidepath
// from the platform altitude. The "four miles" check: an arrival not visual (below the CAT I minima) goes around there.
const FINAL = {};
for (const [rw, I] of Object.entries(LFPG.ILS)) {
  const thr = THR[rw], out = norm(crsOf(rw) + 180), dIF = I.fap + 3, elev = THR_ELEV[rw], low = Math.round((elev + 1000)/100)*100;
  wp(I.ifx, 0, 0, { minor: true }); WP[I.ifx].p = add(thr, out, dIF); WP[I.ifx].hide = true;
  const F = { pts: [add(thr, out, dIF + 3), add(thr, out, dIF), thr], alts: [I.ifAlt, I.ifAlt, elev + 50], elev, entry: I.ifx, entryName: `the ${rw} intermediate fix`, name: 'ILS ' + rw, alt: I.ifAlt,
    decName: 'four miles', decNM: 4, decMin: 2.6, minAlt: low, minText: `${low.toLocaleString('en-GB')} ft`,
    mins: { vis: 550, ceil: 200 }, minRate: 300, missed: [I.missed[0]], missAlt: I.missed[1],
    phrase: r => `cleared ILS approach runway ${r}`, read: r => `cleared ILS ${r}`,
    decCall: r => `${APT.tower[0]}, four miles, ILS runway ${r}`, decNeed: 'Four miles, needs landing clearance', decFail: 'not visual at the decision altitude' };
  F.cum = new Array(F.pts.length).fill(0); for (let i = F.pts.length - 2; i >= 0; i--) F.cum[i] = F.cum[i+1] + dist(...F.pts[i], ...F.pts[i+1]);
  const meet = (I.ifAlt - elev - 50)/318;                    // 3° = 318 ft per NM
  F.prof = [[0, elev + 50], [meet, I.ifAlt], [F.cum[0] + 1, I.ifAlt]];
  FINAL[rw] = F;
}
// ── from the STAR end to the intermediate fix: the published RNAV initial approach for the runway on the arrival's side,
// then the base-leg point. A STAR that ends short of its IAF (none does) would fly straight to the intermediate fix.
const routeFor = (g, c) => { const star = starFrom(g, c), rw = CFG[c].land[gateSide(g)], I = LFPG.ILS[rw], seg = I.from[star[star.length - 1]] || [];
  return [...star, ...seg.map(p => p[0]), I.ifx]; };
const ALL_ENDS = ['26L', '26R', '27L', '27R', '08L', '08R', '09L', '09R'];
const ARR_ROUTE = Object.fromEntries(GATES.map(g => [g, Object.fromEntries(ALL_ENDS.map(rw => [rw, routeFor(g, configOf(rw))]))]));
// the altitudes cleared arrivals descend with: the flow's STARs, then the initial approaches and intermediate fixes
const ARR_ALT = Object.fromEntries(['west', 'east'].map(c => {
  const m = arrAltOf(GATES.map(g => STAR_OF(g, c)));
  for (const rw of landRwys(c)) { const I = LFPG.ILS[rw]; for (const seg of Object.values(I.from)) for (const [id, a] of seg) if (m[id] == null) m[id] = a; if (m[I.ifx] == null) m[I.ifx] = I.ifAlt; }
  return [c, m];
}));

// ── departures: the RNAV SID of the family for the direction, from the aircraft's runway pair
const sidName = (gate, rwy) => {
  const fam = (DIR[gate] || DIR.NE).sid, c = configOf(rwy || S.rwy), rw = depRwysOf(c).includes(rwy) ? rwy : CFG[c].dep[gateSide(gate)];
  return Object.keys(LFPG.SIDS).find(n => LFPG.SIDS[n].fam === fam && LFPG.SIDS[n].rwys.includes(rw));
};
const sidSpoken = n => (LFPG.SIDS[n] || {}).spoken || n;
const sidTopOf = n => Math.max(...((LFPG.SIDS[n] || {}).pts || [[0, 10000]]).map(p => p[1] || 0));
const exitRoute = (g, rwy) => LFPG.SIDS[sidName(g, rwy)].pts.map(p => p[0]);
const EXIT_ROUTE = {}, EXIT_FIX = {};
for (const g of GATES) {
  Object.defineProperty(EXIT_ROUTE, g, { enumerable: true, get: () => exitRoute(g, depRw()) });
  Object.defineProperty(EXIT_FIX, g, { enumerable: true, get: () => { const r = exitRoute(g, depRw()); return r[r.length - 1]; } });
}
const NEXT_UNIT = Object.fromEntries(GATES.map(g => [g, LFPG.CTR[DIR[g].ctr]]));
const relUnit = ac => 'Paris Control';
const TEL = LFPG.TEL;
const isMil = ac => false;
const gateFor = ap => LFPG.PLACE_DIR[ap] || 'NE';

// ═════════════════════════ schedule ═════════════════════════
const withGate = x => ({ ...x, gate: x.gate || gateFor(x.k === 'ARR' ? x.o : x.d) });
const TIMETABLE = LFPG.TIMETABLE;
const REGS = {};
const LONG_STAY = LFPG.LONG_STAY;
const EXTRA = LFPG.EXTRA.map(withGate);
// an exercise stand '@2F' is the first free stand of that terminal
const exStand = t => STANDS.filter(s => s.term === t && s.line && (s.maxSpan || 40) >= 36)[0] || STANDS.find(s => s.term === t);
const EXERCISES = Object.fromEntries(Object.entries(LFPG.EXERCISES).map(([k, e]) => ['p' + k, { ...e, sched: e.sched.map(x => withGate(x.stand && x.stand[0] === '@' ? { ...x, stand: exStand(x.stand.slice(1)).id } : x)) }]));
const WX_PRESETS = LFPG.WX_PRESETS;

// ═════════════════════════ weather rules ═════════════════════════
const TURB_TABLE = {};
// ILS CAT I: 200 ft and RVR 550 m
const minsOk = (w, rw) => w.vis >= 550 && w.ceil >= 200;
const sraMinsOk = w => minsOk(w, '26L');
// the flow: west preferred; east when the tailwind on 26 reaches 6 kt (or the crosswind 20 kt) and east is better
function rwyFor(w){
  if (w.vrb || w.spd < 5) return { land: '26L', dep: '26R' };
  const n = windComp(w, crsOf('26L')), e = windComp(w, crsOf('08R'));
  return (n.headG > -6 && Math.abs(n.crossG) < 20) || e.head <= n.head ? { land: '26L', dep: '26R' } : { land: '08R', dep: '08L' };
}
const depFor = rw => CFG[configOf(rw)].dep.south;

// ═════════════════════════ engine hooks ═════════════════════════
// the terminal an airline uses; Air France's wide bodies at Terminal 2E
const isHeavy = ac => ac.perf && (ac.perf.wake === 'H' || ac.perf.wake === 'J');
const termOf = ac => { const al = ac.cs.slice(0, 3); return al === 'AFR' && isHeavy(ac) ? '2E' : LFPG.TERMINAL_OF[al] || '1'; };
const flowText = c => `land ${landRwys(c).join(' and ')}, depart ${depRwysOf(c).join(' and ')}`;
const APT = {
  get arrAlt(){ return ARR_ALT[cfgNow()]; },
  icao: 'LFPG', name: 'Paris Charles de Gaulle', coordName: 'De Gaulle', radarName: 'CDG', utcOff: 2, tz: 'Europe/Paris',
  radar: [LFPG.UNITS.app.name, LFPG.UNITS.app.freq], depRadar: [LFPG.UNITS.dep.name, LFPG.UNITS.dep.freq.north],
  get tower(){ return [LFPG.UNITS.twr.name, LFPG.UNITS.twr.freq[S.rwy] || LFPG.UNITS.twr.freq['26L']]; },
  gnd: [LFPG.UNITS.gnd.name, LFPG.UNITS.gnd.freq], del: [LFPG.UNITS.del.name, LFPG.UNITS.del.freq],
  runways: RWY_LIST, rwyHalfWidth: 22.5, holdSigns: true,
  ihps: IHP_LIST.map(({ id, node, alias }) => ({ id, node, alias })),
  xing: false, drawnTown: false, ta: LFPG.TA, initClimb: 10000, gaAlt: 4000, appAlt: 4000, handoffNM: 15, climbFL: 200, divertAlt: 10000,
  area: { dep: 50, arr: 100, div: 50 }, roll: [70, RWY_M - 70], defRwy: '26L', defWx: 'west',
  appName: 'ILS approach', appShort: 'ILS', minsText: 'weather below the ILS minima', reqApp: rw => 'ILS approach',
  minsLong: 'Weather is below the ILS CAT I minima (200 ft and RVR 550 m).',
  liveName: 'Paris Charles de Gaulle', atisFreq: LFPG.UNITS.atis.freq, turbName: 'De Gaulle',
  sessionHours: Array.from({ length: 19 }, (_, i) => i + 4),
  view: { app: [0, 0, 90], twr: [0, 0, 4.2], gnd: (() => { const c = EN(1200, -700); return [mOf(c), offOf(c), 5200, 4200]; })() },
  minsOk,
  toVis: 125,
  splitRwy: true, rwyFor, depFor, configOf,
  rwyConfigs: ['west', 'east'].map(c => ({ key: c, name: CFG[c].name, land: CFG[c].land.south, lands: landRwys(c), deps: depRwysOf(c) })),
  depRwyOf, landRwyOf,
  activeRwys: () => [...landRwys(), ...depRwysOf()],
  depRwys: () => depRwysOf(),
  appRwys: () => landRwys(),
  // a landing on one runway of the flow is no bar to a take-off from another
  indepArr: (arr, dep) => arr !== dep && configOf(arr) === configOf(dep),
  // independent parallel approaches to the two landing runways (the pairs are 3 km apart, joined 1,000 ft apart), and
  // departures off the two departure runways close in, on diverging SIDs
  sepOk: (a, b, d) => (a.kind === 'ARR' && b.kind === 'ARR' && a.app && b.app && a.app !== b.app && RWYS_BY_END(a.app) !== RWYS_BY_END(b.app)
      && (/^(27|09)/.test(a.app) !== /^(27|09)/.test(b.app)) && Math.max(dist(a.x, a.y, ...ARP), dist(b.x, b.y, ...ARP)) < 22)
    || (a.kind !== b.kind && (() => { const [arr, dep] = a.kind === 'ARR' ? [a, b] : [b, a];   // a landing and a take-off on different runways
      return arr.app && dep.depRwy && RWYS_BY_END(arr.app) !== RWYS_BY_END(dep.depRwy) && dist(arr.x, arr.y, ...ARP) < 6 && dist(dep.x, dep.y, ...ARP) < 8; })())
    || (a.kind === 'DEP' && b.kind === 'DEP' && a.depRwy && b.depRwy && a.depRwy !== b.depRwy && dist(a.x, a.y, ...ARP) < 8 && dist(b.x, b.y, ...ARP) < 8),
  exitRouteOf: ac => exitRoute(ac.gate, ac.depRwy || depRw(ac)),
  needRel: ac => false,
  sidAlt: ac => sidTopOf(ac.sid),
  // stands: the airline's terminal. Remote stands only for long turnarounds (towed in)
  remoteAreas: ['remote'],
  areaNames: { civil: 'terminal stands', remote: 'remote and cargo stands' },
  termName: t => (TERM_NAME[t] || 'Terminal ' + t).replace(/^./, c => c.toUpperCase()),
  remoteWord: s => s.term === 'C' ? 'cargo stand' : 'remote stand',
  prefArea: ac => { const t = termOf(ac); return { key: t, name: TERM_NAME[t], has: s => s.term === t }; },
  standFor: ac => {
    const t = termOf(ac);
    const order = t === 'C' ? ['C', 'R'] : t === '2E' ? ['2E', '2F', '2AC', '1'] : t === '2F' ? ['2F', '2E', '2BD', '2AC'] : t === '1' ? ['1', '2AC', '2E'] : t === '3' ? ['3', '2BD', '2G'] : [t, '2AC', '2BD', '2F', '1'];
    for (const k of order) { const s = standAt(ac, k); if (s) return s; }
    return null; },
  inboundAlt: g => 11000,
  divertTo: ac => gateSide(ac.gate) === 'north' ? ['Brussels', 'VEDUS'] : ['Lyon', 'TRO'],
  firstAlt: g => ENTRY_ALT[g] - 2000,
  rolledCall: 'request taxi',
  vacExits: ac => { const rw = ac.app || landRw(ac), R = RWYS_BY_END(rw), m = R.mOf([ac.x, ac.y]), dir = rw === R.lo ? 1 : -1;
    const side = sideFor(ac, R); return exitsFor(rw, ac).filter(k => (HOLDS[k].m - m)*dir > 30 && Math.sign(HOLDS[k].off) === side).slice(0, 4); },
  vacPrefs: (st, ac) => exitsFor(ac && (ac.app || landRw(ac)) || S.rwy, ac),
  exitFor,
  lineUpWords: hp => 'line up and wait',
  terrain: null,
  restricted: null,
  drawAirport: drawLfpg, drawAirportTop: drawLfpgTop,
  gaEarly(ac, rw){},
  // missed approach: climb straight ahead, then direct to MOPAR (west flow) or LORNI (east flow)
  gaTurn(ac){ const rw = ac.gaRwy, F = FINAL[rw] || FINAL['26L']; if (ac.alt > ELEV + 1500 && dist(ac.x, ac.y, ...(THR[rw] || ARP)) > 3) { ac.gaTurn = true; ac.mode = 'NAV'; ac.route = F.missed.slice(); ac.turnDir = (LFPG.ILS[rw] || {}).turn || 0; ac.tgtAlt = ac.cleared = Math.max(ac.cleared || 0, F.missAlt); } },
  liftoff(ac){ ac.tgtHdg = Math.round(crsOf(ac.depRwy)); ac.turnDir = 0; },
  depTurn(ac){ if (!ac.turned && ac.alt >= ELEV + 500) ac.turned = true; },
  depClear: ac => !!ac.turned,
  shear(ac, rw, w){ return (w.cb && Math.random() < 0.15) || (turbExcess(w) > 4 && Math.random() < 0.2) ? 'windshear on short final' : null; },
  shearWhy: rw => S.wx.cb ? 'microburst alert on final' : 'windshear on short final',
  faceHold: (st, f) => depHold({ stand: st, leftStand: false, x: st.p[0], y: st.p[1], kind: 'DEP' }),
  faceWord: f => f,
  faceHdg: (st, f) => norm(laneDir(st, f) + 180),
  taxiHolds: (south, ac) => { const rw = ac ? depRw(ac) : depRw(), p = ac ? (ac.stand && !ac.leftStand ? ac.stand.lp : [ac.x, ac.y]) : ARP;
    const near = ks => ks.sort((a, b) => dist(...p, ...GN[HOLDS[a].node].p) - dist(...p, ...GN[HOLDS[b].node].p));
    const other = depRwysOf().find(r => r !== rw), rec = ac && depHold(ac);
    return [...new Set([rec, ...near(endHolds(rw)).slice(0, 3), ...intxHolds(rw).slice(0, 2), ...near(endHolds(other)).slice(0, 1)].filter(Boolean))].slice(0, 6); },
  holdNote: (hp, rw) => intxHolds(rw).includes(hp) ? ` · intersection, ${(Math.round(intxRun(hp, rw)/10)*10).toLocaleString('en-GB')} m of runway ahead` : '',
  depHoldAs,
  taxiCheck: (ac, hp) => { if (ac.kind !== 'DEP' || !HOLDS[hp]) return null; const rw = depRw(ac), ok = depHolds(rw);
    if (intxHolds(rw).includes(hp) && isHeavy(ac) && intxRun(hp, rw) < 2800) return `${ac.cs} (${ac.t}, heavy) needs more runway than ${HOLDS[hp].ref} leaves (${intxRun(hp, rw).toLocaleString('en-GB')} m).`;
    if (ok.includes(hp)) return null;
    const ref = k => HOLDS[k].ref, ends = [...new Set(endHolds(rw).map(ref))], ix = [...new Set(intxHolds(rw).map(ref))];
    return `${ref(hp)} is not a runway ${rw} departure point. Runway ${rw} departures enter at ${ends.join(' or ') || 'its end'}${ix.length ? `, or at the intersection${ix.length > 1 ? 's' : ''} ${ix.join(', ')}` : ''}.`; },
  taxiHint: rw => ({ '26R': 'Runway 26R departures enter at its east end (R1), or from the Tango intersections T12 to T9.',
    '27L': 'Runway 27L departures enter at Quebec 6 at its east end, or at Quebec 5 to Quebec 2.',
    '08L': 'Runway 08L departures enter at Tango 1 at its west end, or at Tango 2 to Tango 6.',
    '09R': 'Runway 09R departures enter at Delta 1 at its west end, or at the Delta intersections.' })[rw] || '',
  diverts: [{ cs: 'BAW552', t: 'A320', o: 'EGLL', gate: 'NW', to: 'Rome' }, { cs: 'DLH1802', t: 'A320', o: 'EDDM', gate: 'NE', to: 'Madrid' },
    { cs: 'IBE3170', t: 'A320', o: 'LEMD', gate: 'SW', to: 'Brussels' }, { cs: 'EZY8412', t: 'A320', o: 'LSGG', gate: 'E', to: 'London' }],
  airports: LFPG.AIRPORTS, via: {},
  airlineIcao: LFPG.AIRLINE_ICAO, airlineType: LFPG.AIRLINE_TYPE, defType: 'A320',
  placeIcao: LFPG.PLACES,
  // ICAO phraseology from the engine, with CDG's own: the SID's stop level in the clearance
  phr: {
    push: (ac, dn, face) => { const top = sidTopOf(ac.sid), say = `flight level ${Math.round(top/100)}`;
      return [`cleared to ${dn} via ${sidSpoken(ac.sid)} departure, runway ${depRw(ac)}, climb ${say}, squawk ${ac.sqk}, start-up and push back approved, facing ${faceSay(ac, face)}, QNH ${S.wx.qnh}`,
        `cleared ${dn}, ${sidSpoken(ac.sid)}, runway ${depRw(ac)}, ${say}, squawk ${ac.sqk}, start and push approved facing ${faceSay(ac, face)}, QNH ${S.wx.qnh}`]; },
    startReq: ac => `${LFPG.UNITS.del.name}, stand ${ac.stand.id}, ${ac.perf.name} to ${AP[ac.d] ? AP[ac.d][2] : ac.d}, information ${phonetic(S.atis)}, request start-up and push back`,
    checkIn: ac => { const star = DIR[ac.gate] && DIR[ac.gate].star[cfgNow()];
      return `${APT.radar[0]}, ${greet()}, ${altShort(Math.round(ac.alt/100)*100)} descending ${altShort(ac.tgtAlt)}, ${star ? star.replace(/(\d)([A-Z])$/, ' $1 $2') + ' arrival' : 'inbound ' + ac.route[0]}, information ${phonetic(S.atis)}`; },
    vacated: ac => `${LFPG.UNITS.gnd.name}, runway ${rwyName(ac.rwyId)} vacated via ${PHON[ac.exit] || ac.exit.replace(/~\d+$/, '')}, request taxi${ac.stand ? ' to stand ' + ac.stand.id : ''}`,
    taxiIn: (ac, st, vw) => { const k = xingAhead(ac), hs = k >= 0 ? `, hold short runway ${rwyName(ac.path.pts[k].hs)}` : '', via = vw.length ? ' via ' + vw.map(t => PHON[t] || t).join(', ') : '';
      return [`taxi to stand ${st.id}${via}${hs}`, `stand ${st.id}${via}${hs}`]; },
    taxiHold: (ac, h, vw) => { const via = vw.length ? ' via ' + vw.map(t => PHON[t] || t).join(', ') : '', r = h.rwy ? rwyName(HOLDS[h.id].on) : null, at = PHON[h.id] || h.id;
      return r ? [`taxi to holding point ${at}${via}, hold short runway ${r}`, `holding point ${at}${via}, holding short ${r}`] : [`taxi to holding point ${at}${via}`, `holding point ${at}${via}`]; },
    atHoldPt: (ac, h) => h.rwy ? `holding short runway ${rwyName(HOLDS[h.id].on)} at ${PHON[h.id] || h.id}` : `holding at ${PHON[h.id] || h.id}`
  },
  atisPanel(w){
    const c = cfgNow(), cw = Math.max(...landRwys(c).map(r => Math.abs(windComp(w, crsOf(r)).crossG))), bad = !minsOk(w, S.rwy), r = rwyFor(w);
    return `<div class="warnline${bad ? ' bad' : ''}">${CFG[c].name} flow: ${flowText(c)}${configOf(r.land) !== c ? ` (wind favours the ${CFG[configOf(r.land)].name.toLowerCase()} flow)` : ''} · ${bad ? 'below the ILS minima' : 'independent parallel approaches'} · crosswind ${Math.round(cw)} kt. Arrivals from the south land on ${CFG[c].land.south}, from the north on ${CFG[c].land.north}; departures leave from the runway nearer their stand.</div>`;
  },
  atisLines({ w, L, E, wind, vis, cloud }){
    const c = cfgNow();
    const out = [
      `This is De Gaulle information ${L}, time ${zt(S.t).slice(0,5).replace(':', '')}.`,
      `${CFG[c].name} configuration. Expect ILS approach runways ${landRwys(c).join(' and ')}. Departure runways ${depRwysOf(c).join(' and ')}.`,
      `Surface wind ${wind}. Visibility ${vis}. ${cloud}.`,
      `Temperature ${w.temp}, dew point ${w.dew}. QNH ${w.qnh} hectopascals. Transition altitude ${LFPG.TA} feet.`
    ];
    out.push('Independent parallel approaches in progress.');
    if (turbExcess(w) > 0 || w.cb) out.push('Windshear and moderate turbulence reported on final.');
    if (E && E.ws) out.push(`Windshear reported on final runway ${E.ws.rw} at ${zt(E.ws.t).slice(0,5).replace(':', '')}, ${E.ws.text}.`);
    if (E && E.rwyBlock) out.push(`Runway ${blockRw()} closed: ${E.rwyBlock.why}. ${parallelEnd(blockRw()) ? `Arrivals expect runway ${parallelEnd(blockRw())}.` : "Expect delays."}`);
    if (!minsOk(w, S.rwy)) out.push('Visibility below the ILS minima. Expect holding.');
    out.push('Arriving aircraft vacate the outer runway and hold short of the inner runway until cleared to cross.');
    out.push(`Acknowledge receipt of information ${L} and advise aircraft type and stand on first contact.`);
    return out;
  },
  site: {
    hero: () => [
      ['AFR1249', 48.93, 2.95, 266, 170, PAL.light.arr], ['BAW314', 49.06, 3.00, 266, 180, PAL.light.arr], ['AFR7309', 48.86, 3.25, 300, 230, PAL.light.arr],
      ['AFR1180', 49.03, 2.30, 340, 210, PAL.light.dep], ['UAL58', 48.99, 2.38, 270, 220, PAL.light.dep],
      ['AFR11', 49.40, 1.60, 290, 440, 'rgba(60,75,95,.7)'], ['DLH1026', 49.45, 3.40, 240, 430, 'rgba(60,75,95,.7)'], ['EJU4301', 48.45, 2.20, 160, 420, 'rgba(60,75,95,.7)']
    ],
    demo(mk, park){
      const fin = add(THR['26L'], norm(CRS['26L'] + 180), 2.6), fin2 = add(THR['27R'], norm(CRS['27R'] + 180), 4.2), out = add(THR['26R'], CRS['26R'], 4.5);
      const hk = endHolds('27L')[0], hp = GN[HOLDS[hk].node].p, ids = t => exStand(t).id;
      return [
        mk('AFR1180', 'A320', 'DEP', park(ids('2F'), { need: null, reqAt: 99999 })), mk('AFR11', 'B77W', 'DEP', park(ids('2E'), { need: null, reqAt: 99999 })),
        mk('UAL58', 'B763', 'DEP', park(ids('1'), { need: null, reqAt: 99999 })), mk('EZY2112', 'A319', 'DEP', park(ids('2BD'), { need: null, reqAt: 99999 })),
        mk('DLH1027', 'A321', 'DEP', { ground: true, state: 'HOLDPT', hp: hk, x: hp[0], y: hp[1], hdg: CRS['27L'], gs: 0 }),
        mk('AFR1249', 'A320', 'ARR', { state: 'FINAL', mode: 'FINAL', app: '26L', freq: 'TWR', x: fin[0], y: fin[1], hdg: CRS['26L'], alt: ELEV + 830, gs: 145, vs: -750, o: 'LEBL' }),
        mk('BAW314', 'A320', 'ARR', { state: 'FINAL', mode: 'FINAL', app: '27R', freq: 'TWR', x: fin2[0], y: fin2[1], hdg: CRS['27R'], alt: ELEV + 1330, gs: 150, vs: -750, o: 'EGLL' }),
        mk('AFR1181', 'A320', 'DEP', { state: 'CLIMB', x: out[0], y: out[1], hdg: 266, alt: ELEV + 3000, gs: 210, vs: 2000, tgtAlt: 10000, d: 'EGLL' })
      ];
    },
    thumb(k, zoom, W){
      if (k === 'app') return v => { v.scale *= 1.3; };
      if (k === 'twr') { const c = EN(400, -200); return v => { v.cx = c[0]; v.cy = c[1]; v.scale = W/4.6; }; }
      const c = zoom === 'apron' ? exStand('2F').p : EN(1200, -700);
      return v => { v.cx = c[0]; v.cy = c[1]; v.scale = W/((zoom === 'apron' ? 800 : 5000)*M2NM); };
    },
    figHold: 'OKIPA', emergHp: 'Q6',
    figConsole: v => { v.scale *= 1.2; },
    cmdHint: 'Command, e.g. AFR1249 APP 26L · AFR1180 TAXI · BAW314 CROSS · / to focus, Tab cycles flights'
  }
};
