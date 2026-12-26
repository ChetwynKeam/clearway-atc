// ═════════════════════════ Melbourne Tullamarine (YMML) airport profile for the engine ═════════════════════════
// Builds every global the engine reads from the chart data in ymml.js (YMML) and the aerodrome in ymml-ground.js (metres
// east and north of the ARP). Made by tools/ymml/make_engine.py from the Sydney engine. Two runways cross, 16/34 and
// 09/27; S.rwy is the landing runway and S.depRwy the departure runway, often one each.
// Phraseology is ICAO with Australian touches ("line up", QNH in hectopascals, runway then wind).
Object.assign(TYPES, YMML.TYPES);
const LL = p => xy(p[0], p[1]);
const G = YMML_GROUND;
const EN = (e, n) => [e*M2NM, n*M2NM];                     // metres east and north of the ARP (the map origin) → NM

// ═════════════════════════ runways ═════════════════════════
function rwyFrame(r){
  const a = EN(...r.a), b = EN(...r.b), L = dist(...a, ...b), RU = [(b[0]-a[0])/L, (b[1]-a[1])/L], RN = [-RU[1], RU[0]];
  const rm = (m, off=0) => [a[0] + (RU[0]*m + RN[0]*off)*M2NM, a[1] + (RU[1]*m + RN[1]*off)*M2NM];
  const mOf = p => ((p[0]-a[0])*RU[0] + (p[1]-a[1])*RU[1])/M2NM, offOf = p => ((p[0]-a[0])*RN[0] + (p[1]-a[1])*RN[1])/M2NM;
  const len = r.len;
  const TURN_W = [[30, 0]], TURN_E = [[len - 30, 0]];       // no turning pads: entries are at the runway ends
  return { id: r.id, lo: r.lo, hi: r.hi, len, thr: r.thr, elev: r.elev, rm, mOf, offOf, RU, TURN_W, TURN_E, TURN_END: { W: 30, E: len - 30 },
    roll: [70, len - 70], ends: true, width: r.width };
}
const RWY_LIST = ['1634', '0927'].map(id => rwyFrame(G.runways.find(r => r.id === id)));
const R0 = RWY_LIST[0];
const rm = R0.rm, mOf = R0.mOf, offOf = R0.offOf, RU = R0.RU;
const RWY_M = R0.len, THR_LO_M = R0.thr['16'], THR_HI_M = R0.thr['34'];
const RW_LO = '16', RW_HI = '34';
const THR = {}, CRS = {}, THR_ELEV = {};
for (const R of RWY_LIST) {
  THR[R.lo] = R.rm(R.thr[R.lo], 0); THR[R.hi] = R.rm(R.thr[R.hi], 0);
  CRS[R.lo] = brg(...R.rm(0), ...R.rm(R.len)); CRS[R.hi] = norm(CRS[R.lo] + 180);
  THR_ELEV[R.lo] = R.elev[R.lo]; THR_ELEV[R.hi] = R.elev[R.hi];
}
const T_LO = THR[RW_LO], T_HI = THR[RW_HI], CRS_LO = CRS[RW_LO], CRS_HI = CRS[RW_HI];
const crsOf = rw => CRS[rw] ?? CRS_HI;
const ELEV = YMML.elev;
const ARP = LL(YMML.arp);
const parallelOf = rw => undefined;
const XING_M = -1e9, XING_SKEW = 0, XING_HW = 0, xingM = o => XING_M;
const FRONTIER = [], R164 = [], ROCK = [], ROCK_TOP = [0, 0];
const TURN_W = R0.TURN_W, TURN_E = R0.TURN_E, TURN_END = R0.TURN_END, TURN_PAD = {};

// ═════════════════════════ taxiways, holding points, stands (yssy-ground.js) ═════════════════════════
const inF0 = (e, n) => { const p = EN(e, n); return [mOf(p), offOf(p)]; };
for (const [id, e, n] of G.nodes) gn(id, ...inF0(e, n));
for (const [id, e, n] of G.rnodes) gn(id, ...inF0(e, n));
for (const [a, b, tw, mid] of G.edges) { const n0 = GE.length; chain(a, mid.map(([e, n]) => inF0(e, n)), b, tw);
  if (a[0] === 'x' || b[0] === 'x') for (let i = n0; i < GE.length; i++) GE[i].bare = true; }
const HOLDS = {}, FIL = {};
for (const [k, [node, rwy, on, m, off, dirs, end]] of Object.entries(G.holds)) {
  HOLDS[k] = { node, rwy, on, m, off, dirs: dirs.split(',').filter(Boolean), end: end || null, ref: k.replace(/~\d+$/, '') };
  HOLDS[k].base = ((G.hside || {})[HOLDS[k].ref] || [])[0];   // FW, FE: on taxiway F
  { const Rh = RWY_LIST.find(R => R.id === on) || RWY_LIST[0];   // the bend between the runway edge and the holding point (hlink, in its runway's frame)
    chain(rwy, ((G.hlink || {})[k] || []).map(([mm, oo]) => { const p = Rh.rm(mm, oo); return [mOf(p), offOf(p)]; }), node, HOLDS[k].base || HOLDS[k].ref); }
  FIL[k] = { W: G.fil[k], E: G.fil[k] };
}
// the holding points that only join a runway: the square line in to the centreline is not painted where curves are
const LEADS = {};
{ const straight = f => f.length < 3, off = h => Math.sign(h.off);
  const across = h => Object.values(HOLDS).some(o => o.on === h.on && off(o) !== off(h) && Math.abs(o.m - h.m) < 90);
  for (const k in FIL) { const h = HOLDS[k], all = Object.keys(HOLDS).filter(j => HOLDS[j].node === h.node).flatMap(j => (G.leads || {})[j] || [FIL[j].W]);
    let own = (G.leads || {})[k] || [FIL[k].W];
    if (!across(h) && all.some(f => !straight(f))) { own = own.filter(f => !straight(f));
      // the aircraft's own way in from the centreline to the runway edge, under the curves: not painted either
      const R = RWY_LIST.find(x => x.id === h.on), edge = Math.abs(FIL[k].W[FIL[k].W.length - 1][1]);
      for (const e of GE) if (h.rwy === e.a || h.rwy === e.b) { const mid = [0, 1].map(i => (GN[e.a].p[i] + GN[e.b].p[i])/2); if (Math.abs(R.offOf(mid)) < edge) e.bare = true; } }
    LEADS[k] = own; } }
for (const [id, rid] of Object.entries(G.hs)) if (GN[id]) GN[id].p.hs = rid;
// terminals: piers B and C are Terminal 1 (Qantas), D Terminal 2 (international), E Terminal 3 (Virgin), F Terminal 4
// (Jetstar, Rex), G and H the southern freight apron
const INTL_ONLY = new Set(['ANZ', 'FJI', 'UAE', 'QTR', 'ETD', 'SIA', 'CPA', 'MAS', 'THA', 'CSN', 'CES', 'UAL', 'AIC', 'HVN']);
function termFor(ac){
  const c = ac.cs.slice(0, 3), ap = (ac.kind === 'ARR' ? ac.o : ac.d) || ac.o || ac.d || '';
  if (INTL_ONLY.has(c) || !/^Y/.test(ap)) return 'T2';
  return c === 'QFA' || c === 'QLK' ? 'T1' : c === 'VOZ' ? 'T3' : 'T4';
}
const TERM_OF_PIER = { B: 'T1', C: 'T1', D: 'T2', E: 'T3', F: 'T4', G: 'FR', H: 'FR' };
const STANDS = G.gates.map(g => { const [id, pier, [e, n], node] = g, p = EN(e, n), term = TERM_OF_PIER[pier] || 'FR', sp = +g[6] || null;
  return { id, term, p, m: mOf(p), off: offOf(p), node, area: term === 'FR' ? 'remote' : 'civil', occ: null, noLead: !g[5], line: g[5] ? g[5].map(([x, y]) => EN(x, y)) : null,
    h0: g[4], ...(sp ? { maxSpan: Math.round(sp) } : {}), ...((G.vac || {})[id] ? { vacant: G.vac[id] } : {}) }; });
// the stand lines end where the nose wheel stops, but an aircraft is placed by its centre: the stop is moved back along the lead-in by about
// half the length of the largest type the bay takes, never more than 40% of the lead-in
STANDS.forEach(s => { s.lp = GN[s.node].p; const L = dist(...s.lp, ...s.p)/M2NM, half = s.maxSpan ? Math.min(34, Math.max(11, s.maxSpan*0.5)) : 20, k = Math.min(half, L*0.4);
  if (L > 12) { const u = [(s.lp[0] - s.p[0])/(L*M2NM), (s.lp[1] - s.p[1])/(L*M2NM)]; s.p = [s.p[0] + u[0]*k*M2NM, s.p[1] + u[1]*k*M2NM]; s.m = mOf(s.p); s.off = offOf(s.p); }
  s.hdg = L > 3 ? brg(...s.lp, ...s.p) : (s.h0 ?? 0); });
// shared graph repairs (core): lanes that stop just short of each other joined, junction fillets the paint has but the
// centreline lacks, corner links past kinks, and slightly-too-sharp corners chamfered
joinGaps(); tFillets({ R: 30 }); kinkLinks(); smoothKinks();
const APRONS = G.aprons.map(r => r.map(([e, n]) => inF0(e, n)));
{ const civ = STANDS.filter(s => s.area === 'civil'), c = civ.reduce((a, s) => [a[0] + s.p[0]/civ.length, a[1] + s.p[1]/civ.length], [0, 0]); for (const R of RWY_LIST) R.side = Math.sign(R.offOf(c)); }

// taxiway names: letters spoken one by one, digits as numbers; the apron lanes INTL3 and DOM2 are International and Domestic
const NATO = { A: 'Alpha', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo', F: 'Foxtrot', G: 'Golf', H: 'Hotel', J: 'Juliett', K: 'Kilo', L: 'Lima', M: 'Mike',
  N: 'November', P: 'Papa', Q: 'Quebec', R: 'Romeo', S: 'Sierra', T: 'Tango', U: 'Uniform', V: 'Victor', W: 'Whiskey', Y: 'Yankee', Z: 'Zulu' };
const twyWords = t => t.replace(/~\d+$/, '').split('/').map(part => { const m = part.match(/^(INTL|DOM)(\d+)([A-Z]?)$/);
  if (m) return (m[1] === 'INTL' ? 'International ' : 'Domestic ') + m[2] + (m[3] ? ' ' + NATO[m[3]] : '');
  return (part.match(/[A-Z]|\d+/g) || [part]).map(x => NATO[x] || x).join(' '); }).join(' and ');
const PHON = {};
for (const e of GE) if (e.tw && e.tw !== 'APRON' && !PHON[e.tw]) PHON[e.tw] = twyWords(e.tw);
for (const k of Object.keys(HOLDS)) PHON[k] = twyWords(k);
// a holding point named for its side of the runway (EW: E West) or its runway: said as the taxiway and the side
for (const [id] of G.ihps || []) PHON[id] = twyWords(id);
for (const [k, [ref, w]] of Object.entries(G.hside || {})) { PHON[k] = twyWords(ref) + (w && !w.startsWith('runway') ? ' ' + w : ''); for (const v of Object.keys(HOLDS)) if (HOLDS[v].ref === k) PHON[v] = PHON[k]; }
PHON.APRON = 'the apron';

// departure entries: the holding points at the departure end of a runway, then intersection departures
const endHolds = rw => Object.keys(HOLDS).filter(k => HOLDS[k].end === rw);
const INTX_MIN = 1800;
const intxRun = (k, rw) => { const H = HOLDS[k], R = rwyById(H.on), m = R.mOf(GN[H.rwy].p); return rw === R.lo ? R.len - m : m; };
const intxWay = (k, rw) => { const R = rwyById(HOLDS[k].on), f = FIL[k].W, a = f[f.length-1], b = f[0], dm = b[0] - a[0], L = Math.hypot(dm, b[1] - a[1]);
  return !L || dm*(rw === R.lo ? 1 : -1)/L >= -0.17; };
const intxHolds = rw => { const R = RWYS_BY_END(rw);
  return Object.keys(HOLDS).filter(k => { const H = HOLDS[k], q = GN[H.rwy].p;
    return H.on === R.id && !H.end && Math.sign(H.off) === R.side && intxWay(k, rw) && intxRun(k, rw) >= INTX_MIN
      && RWY_LIST.every(O => O === R || Math.abs(O.offOf(q)) > 100 || O.mOf(q) < -100 || O.mOf(q) > O.len + 100); })
    .sort((a, b) => intxRun(b, rw) - intxRun(a, rw)); };
const depHolds = rw => [...endHolds(rw), ...intxHolds(rw)];
const depHoldAs = (ac, hp) => { const rw = depRw(ac), ok = depHolds(rw); if (!HOLDS[hp] || ok.includes(hp)) return hp;
  return ok.find(k => HOLDS[k].ref === HOLDS[hp].ref) || hp; };
const routeLen = (from, to) => { const r = route(from, to); return r ? pathLen(r.nodes) : Infinity; };
// the side of the runway an arrival vacates to: the side its terminal is on, from its bay once it has one
const TERM_C = {}; for (const s of STANDS) (TERM_C[s.term] ||= []).push(s.p);
function sideFor(ac, R){
  if (!ac) return R.side;
  const pts = ac.stand ? [ac.stand.p] : TERM_C[termFor(ac)]; if (!pts || !pts.length) return R.side;
  const off = pts.reduce((a, p) => a + R.offOf(p), 0)/pts.length; return Math.abs(off) > 60 ? Math.sign(off) : R.side;
}
function exitsFor(rw, ac){
  const R = RWYS_BY_END(rw), up = rw === R.lo, thr = R.thr[rw], side = sideFor(ac, R);
  const ks = Object.keys(HOLDS).filter(k => { const H = HOLDS[k]; return H.on === R.id && H.dirs.includes(rw) && (up ? H.m > thr + 600 : H.m < thr - 600); });
  const near = ks.filter(k => Math.sign(HOLDS[k].off) === side), far = ks.filter(k => Math.sign(HOLDS[k].off) !== side);
  const order = a => a.sort((x, y) => (HOLDS[x].m - HOLDS[y].m)*(up ? 1 : -1));
  return [...order(near), ...order(far)];
}
const RWYS_BY_END = rw => RWY_LIST.find(R => R.lo === rw || R.hi === rw) || R0;
function exitFor(ac, name){
  if (HOLDS[name] && HOLDS[name].on === (ac.rwyId || RWYS_BY_END(ac.app || S.rwy).id)) return name;
  const rw = ac.app || S.rwy, R = RWYS_BY_END(rw), m = R.mOf([ac.x, ac.y]), dir = rw === R.lo ? 1 : -1;
  const ks = Object.keys(HOLDS).filter(k => HOLDS[k].ref === name && HOLDS[k].on === R.id && (HOLDS[k].m - m)*dir > 20);
  const side = sideFor(ac, R);
  return ks.sort((a, b) => (Math.sign(HOLDS[b].off) === side) - (Math.sign(HOLDS[a].off) === side) || (HOLDS[a].m - HOLDS[b].m)*dir)[0] || null;
}

// ═════════════════════════ aerodrome drawing ═════════════════════════
const AD_SITE = { pave: { w: 23 }, aprons: APRONS, roads: [], buildings: [], twyExtra: [], shoulder: [0, RWY_M], serviceRoad: false, paag: [], floods: [], twyLabels: [], hotspots: [], labels: [] };
const TERM_NAME = { T1: 'TERMINAL 1', T2: 'INTERNATIONAL', T3: 'TERMINAL 3', T4: 'TERMINAL 4', FR: 'SOUTHERN FREIGHT' };
const TERM_LABELS = (() => { const by = {}; for (const s of STANDS) (by[s.term] ||= []).push(s.p); return Object.entries(by).map(([t, ps]) => [TERM_NAME[t] || t, ps.reduce((a, p) => [a[0] + p[0]/ps.length, a[1] + p[1]/ps.length], [0, 0])]); })();
function drawYmml(){
  const sc = V.scale, mpx = sc/1852, IMG = mapImagery();
  const P2 = p => [sx(p[0]), sy(p[1])];
  const pathP = (pts, close = true) => { cx.beginPath(); pts.forEach((p, i) => cx[i ? 'lineTo' : 'moveTo'](...P2(p))); if (close) cx.closePath(); };
  const lw = m => Math.max(1, m*mpx);
  const rwyPoly = (R, w) => [R.rm(0, -w/2), R.rm(R.len, -w/2), R.rm(R.len, w/2), R.rm(0, w/2)];
  if (sc <= 70) { cx.fillStyle = rgba('rwyOut', .9); for (const R of RWY_LIST) { pathP(rwyPoly(R, Math.max(R.width, 2.2/mpx))); cx.fill(); } return; }
  cx.lineJoin = 'round'; cx.lineCap = 'round';
  if (!IMG) {
    cx.fillStyle = C.concrete; for (const a of APRONS) { pathP(a.map(([m, o]) => rm(m, o))); cx.fill(); }
    cx.strokeStyle = C.concrete; cx.lineWidth = lw(60);
    for (const e of GE) { if (e.tw !== 'APRON') continue; pathP([GN[e.a].p, GN[e.b].p], false); cx.stroke(); }
    cx.lineWidth = lw(48); for (const s of STANDS) { pathP([s.lp, s.p], false); cx.stroke(); }
    cx.strokeStyle = C.asphalt; cx.lineWidth = lw(23);
    for (const e of GE) { if (e.tw === 'APRON') continue; pathP([GN[e.a].p, GN[e.b].p], false); cx.stroke(); }
    for (const k in FIL) { const R = rwyById(HOLDS[k].on); pathP(FIL[k].W.map(([m, o]) => R.rm(m, o)), false); cx.stroke(); }
    for (const l of G.paint || []) { pathP(l.map(([e, n]) => EN(e, n)), false); cx.stroke(); }
  } else {
    const lines = GE.filter(e => e.tw !== 'APRON').map(e => ({ pts: [P2(GN[e.a].p), P2(GN[e.b].p)], w: paveWidth(e.tw) }));
    for (const k in FIL) { const R = rwyById(HOLDS[k].on); lines.push({ pts: FIL[k].W.map(([m, o]) => P2(R.rm(m, o))), w: paveWidth() }); }
    for (const l of G.paint || []) lines.push({ pts: l.map(([e, n]) => P2(EN(e, n))), w: paveWidth() });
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
      cx.setLineDash([30*mpx, 20*mpx]); pathP([R.rm(R.thr[R.lo] + 120, 0), R.rm(R.thr[R.hi] - 120, 0)], false); cx.stroke(); cx.setLineDash([]);
      // ICAO Annex 14 precision markings: threshold stripes (12 on a 45 m runway), aiming point at 400 m, touchdown zone pairs
      for (const [m0, dir] of [[R.thr[R.lo], 1], [R.thr[R.hi], -1]]) {
        for (let i = 0; i < 6; i++) for (const k of [-1, 1]) { const o = k*(2 + i*3.6); quad(m0 + dir*6, o - 0.8*k, m0 + dir*36, o + 0.8*k); }
        for (const k of [-1, 1]) quad(m0 + dir*400, k*10, m0 + dir*450, k*16);
        const half = Math.abs(R.thr[R.hi] - R.thr[R.lo])/2;
        for (const [d, n] of [[150, 3], [300, 2], [450, 1], [600, 1], [750, 1]]) if (d + 22 < half) for (const k of [-1, 1]) for (let j = 0; j < n; j++) {
          const o = k*(7 + j*3.6); quad(m0 + dir*d, o, m0 + dir*(d + 22), o + k*1.8);
        }
      }
      for (const [rw, m0] of [[R.lo, R.thr[R.lo] + 70], [R.hi, R.thr[R.hi] - 70]]) drawRwyDesignator(...P2(R.rm(m0, 0)), rw, crsOf(rw), Math.max(9, 16*mpx));
    }
    cx.save();
    clipOut(RWY_LIST.flatMap(R => [[R.thr[R.lo], 1], [R.thr[R.hi], -1]].flatMap(([m0, dir]) => {
      const half = Math.abs(R.thr[R.hi] - R.thr[R.lo])/2, w = R.width/2 - 3;
      return [[5, 37, w], [59, 81, 9], [150, 172, 18], [300, 322, 15], [400, 450, 17], [450, 472, 11], [600, 622, 11], [750, 772, 11]].filter(([a]) => a < 100 || a + 22 < half)
        .map(([a, b, o]) => [R.rm(m0 + dir*a, -o), R.rm(m0 + dir*b, -o), R.rm(m0 + dir*b, o), R.rm(m0 + dir*a, o)].map(P2)); })));
    { const seen = new Set(), leads = []; for (const k in FIL) { for (const f of LEADS[k]) { const key = HOLDS[k].on + JSON.stringify(f); if (seen.has(key)) continue; seen.add(key);
      const R = rwyById(HOLDS[k].on); leads.push(leadLine(f).map(p => P2(R.rm(...p)))); } }
      groundLines(lw(0.35), () => leads.forEach(strokeSmooth)); }
    paintEdgeLines(lw(0.35));
    cx.restore();
    // runway holding positions: pattern A, two solid and two dashed lines across the taxiway
    for (const [id, rid] of Object.entries(G.hs)) {
      const n = GN[id]; if (!n) continue; const R = rwyById(rid), m = R.mOf(n.p), o = R.offOf(n.p), s = Math.sign(o);
      for (const [d, dash] of [[0.9, false], [0.3, false], [-0.3, true], [-0.9, true]]) { cx.setLineDash(dash ? [mpx + 1, mpx + 1] : []); pathP([R.rm(m - 11, o + s*d), R.rm(m + 11, o + s*d)], false); cx.stroke(); }
      cx.setLineDash([]);
    }
    groundLines(lw(0.3), () => { for (const s of STANDS) if (!s.noLead) { if (s.line && s.line.length > 1 && s.lineOk !== false) { if (s.lineOk == null) { const L = s.line.reduce((a, q, i) => i ? a + dist(...s.line[i-1], ...q) : 0, 0); s.lineOk = L < 1.2*dist(...s.line[0], ...s.line[s.line.length-1]) + 10*M2NM; } if (s.lineOk) { pathP(s.line, false); cx.stroke(); continue; } } const L = dist(...s.lp, ...s.p)/M2NM, f = L > 70 ? 1 - 70/L : 0; pathP([[s.lp[0] + (s.p[0] - s.lp[0])*f, s.lp[1] + (s.p[1] - s.lp[1])*f], s.p], false); cx.stroke(); } });
    cx.save(); if (IMG) clipOut(G.buildings.map(b => b.pts.map(([e, n]) => P2(EN(e, n))))); drawStandDetail(null, null, mpx, false); cx.restore();   // stand paint stops at the terminal walls
    drawGroundSigns();
  }
}
function drawYmmlTop(){
  const sc = V.scale, mpx = sc/1852, IMG = mapImagery();
  const P2 = p => [sx(p[0]), sy(p[1])];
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
const STAR_LISTS = Object.values(YMML.STARS).flatMap(s => [s.pts, ...Object.values(s.via || {}), ...Object.values(s.rwx || {})]);
const STAR_FIXES = new Set(STAR_LISTS.flat().map(p => p[0]));
const SID_FIXES = new Set([...Object.values(YMML.SIDS).flatMap(s => Object.values(s.pts || {}).flat()), ...Object.values(YMML.TRANS).flat()]);
const ILS_FIXES = new Set(Object.values(YMML.ILS).flatMap(i => [i.ifx, i.faf]));
for (const [id, p] of Object.entries(YMML.FIX)) wp(id, p[0], p[1], STAR_FIXES.has(id) || SID_FIXES.has(id) || ILS_FIXES.has(id) ? {} : { minor: true });
const RADAR_REF = ARP;
const GATES = Object.keys(YMML.DIR);
const STAR_OF = g => YMML.STARS[YMML.DIR[g].star];
const starFrom = g => { const pts = STAR_OF(g).pts.map(p => p[0]); return pts.slice(pts.indexOf(YMML.DIR[g].entry)); };
for (const s of Object.values(YMML.STARS)) { const k = s.pts.findIndex(p => p[0] === s.hold), a = WP[s.pts[k][0]].p, b = WP[s.pts[k+1][0]].p; WP[s.hold].hold = { inb: Math.round(brg(...a, ...b)), min: 6000, left: false }; }
const ENTRY = Object.fromEntries(GATES.map(g => [g, WP[YMML.DIR[g].entry].p]));
const ENTRY_ALT = { N: 11000, NE: 12000, R: 11000, E: 11000, S: 12000, W: 12000, NW: 12000 };
const PRE_ALT = { N: 30000, NE: 30000, R: 20000, E: 33000, S: 28000, W: 30000, NW: 32000 };

// ── ILS approaches: the localiser from 3 NM outside the intermediate fix, the 3° glideslope from the platform altitude
const FINAL = {};
for (const [rw, I] of Object.entries(YMML.ILS)) {
  const thr = THR[rw], out = norm(crsOf(rw) + 180), dIF = dist(...thr, ...WP[I.ifx].p), dFAF = dist(...thr, ...WP[I.faf].p), elev = THR_ELEV[rw];
  // the published missed approach heading (magnetic) flown to a point 7 NM out, then the hold
  WP['M' + rw] = { id: 'M' + rw, p: add(thr, norm(I.missedHdg + YMML.RWY.var), 7), hide: true, note: `missed approach ${rw}` };
  const F = { pts: [add(thr, out, dIF + 3), add(thr, out, dIF), thr], alts: [I.ifAlt, I.ifAlt, elev + 50], elev, entry: I.ifx, entryName: I.ifx, name: (I.rnp ? 'RNP ' : 'ILS ') + rw, alt: I.ifAlt,
    decName: I.faf, decNM: dFAF + 0.2, decMin: Math.max(1.6, dFAF - 1.6), minAlt: I.fafAlt - 300, minText: `${I.fafAlt.toLocaleString('en-US')} ft`,
    mins: { vis: 800, ceil: 200 }, minRate: 300, missed: ['M' + rw], missAlt: I.missed,
    phrase: r => I.rnp ? `cleared RNP runway ${r} approach, maintain ${altWords(I.ifAlt)} until established` : `maintain ${altWords(I.ifAlt)} until established on the localiser, cleared ILS runway ${r} approach`, read: r => `cleared ${I.rnp ? 'RNP' : 'ILS'} ${r}`,
    decCall: r => `${APT.tower[0]}, ${I.rnp ? 'on final' : I.faf}, ${I.rnp ? 'RNP' : 'ILS'} runway ${r}`, decNeed: `Inbound past ${I.faf}, needs landing clearance`, decFail: 'not visual at minima' };
  F.cum = new Array(F.pts.length).fill(0); for (let i = F.pts.length - 2; i >= 0; i--) F.cum[i] = F.cum[i+1] + dist(...F.pts[i], ...F.pts[i+1]);
  const meet = (I.ifAlt - elev - 50)/318;
  F.prof = [[0, elev + 50], [meet, I.ifAlt], [F.cum[0] + 1, I.ifAlt]];
  FINAL[rw] = F;
}
// ── from the end of each STAR to the intermediate fix: hidden downwind and base points (the radar vectors a Melbourne
// Approach controller would give), so an arrival with no instructions still gets there
const FEED_ALT = {};
function feeder(rw, from){
  const I = YMML.ILS[rw], thr = THR[rw], out = norm(crsOf(rw) + 180), dIF = dist(...thr, ...WP[I.ifx].p);
  if (from === I.ifx) return [I.ifx];
  const f = WP[from].p, dx = f[0] - thr[0], dy = f[1] - thr[1], ux = Math.sin(out*D2R), uy = Math.cos(out*D2R);
  const along = dx*ux + dy*uy, right = dx*uy - dy*ux, s = right >= 0 ? 1 : -1;
  const pt = (a, l) => add(add(thr, out, a), out + 90, l);
  const tag = `${rw}${s > 0 ? 'R' : 'L'}`, mk = (k, p, note) => { WP[tag + k] = { id: tag + k, p, hide: true, note }; FEED_ALT[tag + k] = I.ifAlt + (k === 'B' ? 0 : 1000); return tag + k; };
  if (along > dIF + 3 && Math.abs(right) < 2.5) return [I.ifx];
  const base = mk('B', pt(dIF + 4, s*2.5), `base for ${rw}`);
  if (along > dIF + 3) return [base, I.ifx];
  const dw2 = mk('D', pt(dIF + 3, s*6), `downwind for ${rw}`);
  if (along > 1) return [dw2, base, I.ifx];
  return [mk('A', pt(1, s*6), `downwind for ${rw}`), dw2, base, I.ifx];
}
const LAND_RWYS = Object.keys(YMML.ILS);
// the route to the intermediate fix: the STAR from its entry (the chart's own leg for a runway where it has one, or the
// extra fixes some runways add), then the vectors
const ARR_ROUTE = Object.fromEntries(GATES.map(g => [g, Object.fromEntries(LAND_RWYS.map(rw => {
  const S_ = STAR_OF(g); let star;
  if (S_.via && S_.via[rw]) { const v = S_.via[rw].map(p => p[0]); star = v.slice(Math.max(0, v.indexOf(YMML.DIR[g].entry))); }
  else star = [...starFrom(g), ...((S_.rwx && S_.rwx[rw]) || []).map(p => p[0])];
  const last = star[star.length - 1], I = YMML.ILS[rw];
  if (star.includes(I.ifx)) return [rw, star.slice(0, star.indexOf(I.ifx) + 1)];
  return [rw, [...star, ...feeder(rw, star.length ? star[star.length - 1] : last)]];
}))]));
const HOLD_AT = Object.fromEntries(GATES.map(g => [g, STAR_OF(g).hold]));

// ── departures: an RNAV SID (with its transition) where one serves the runway and the direction, else Melbourne Six (radar)
const sidOf = (gate, rwy) => (YMML.DIR[gate].sids || {})[rwy] || null;
const rnavSid = (gate, rwy) => { const s = sidOf(gate, rwy); return s ? s[0] : null; };
const sidName = (gate, rwy) => rnavSid(gate, rwy) || 'ML6';
const sidSpoken = n => (YMML.SIDS[n] || {}).spoken || n;
const exitRoute = (g, rwy) => { const s = sidOf(g, rwy); if (!s) return YMML.DIR[g].route.slice(); return [...(YMML.SIDS[s[0]].pts[rwy] || YMML.DIR[g].route)]; };
const EXIT_ROUTE = {}, EXIT_FIX = {};
for (const g of GATES) {
  Object.defineProperty(EXIT_ROUTE, g, { enumerable: true, get: () => exitRoute(g, depRw()) });
  Object.defineProperty(EXIT_FIX, g, { enumerable: true, get: () => { const r = exitRoute(g, depRw()); return r[r.length - 1]; } });
}
const NEXT_UNIT = Object.fromEntries(GATES.map(g => [g, YMML.CTR[YMML.DIR[g].ctr]]));
const relUnit = ac => (NEXT_UNIT[ac.gate] || YMML.CTR.n)[0];
const TEL = YMML.TEL;
const isMil = ac => false;
const gateFor = ap => ap === 'YMML' ? 'NE' : (YMML.PLACE_DIR[ap] || 'NE');

// ═════════════════════════ schedule ═════════════════════════
const withGate = x => ({ ...x, gate: x.gate || gateFor(x.k === 'ARR' ? x.o : x.d) });
const TIMETABLE = YMML.TIMETABLE;
const REGS = {};
const LONG_STAY = YMML.LONG_STAY;
const EXTRA = YMML.EXTRA.map(withGate);
const EXERCISES = Object.fromEntries(Object.entries(YMML.EXERCISES).map(([k, e]) => ['w' + k, { ...e, sched: e.sched.map(withGate) }]));
const WX_PRESETS = YMML.WX_PRESETS;

// ═════════════════════════ weather rules ═════════════════════════
const TURB_TABLE = {};
function turbExcess(w){
  if (w.vrb || w.spd < 14) return 0;
  return Math.max(0, Math.max(w.spd, (w.gust || 0)*0.85) - 24);
}
const minsOk = (w, rw) => w.vis >= 800 && w.ceil >= 200;
const sraMinsOk = w => minsOk(w, '34');
// runway configuration by wind (magnetic, as reported), [landing, departing], in the order of the preferred modes (chart
// 20-3): the first with no more than 5 kt of tailwind and 15 of crosswind on either runway, else the best into wind
const CONFIGS = [['16', '27'], ['27', '34'], ['27', '27'], ['09', '16'], ['34', '34'], ['16', '16'], ['09', '09']];
const magOf = rw => YMML.RWY.magHdg[rw];
function rwyFor(w){
  if (w.vrb || w.spd < 5) return { land: '16', dep: '27' };
  const rate = ([l, d]) => { const a = windComp(w, magOf(l)), b = windComp(w, magOf(d)); return { head: Math.min(a.head, b.head), cross: Math.max(Math.abs(a.cross), Math.abs(b.cross)) }; };
  let c = CONFIGS.find(c => { const r = rate(c); return r.head >= -5 && r.cross <= 15; });
  if (!c) c = CONFIGS.slice().sort((x, y) => { const f = c => { const r = rate(c); return r.head - 0.5*Math.max(0, r.cross - 15); }; return f(y) - f(x); })[0];
  return { land: c[0], dep: c[1] };
}
const depFor = rw => { const r = rwyFor(S.wx); return r.land === rw ? r.dep : (CONFIGS.find(([l]) => l === rw) || [])[1] || rw; };

// ═════════════════════════ engine hooks ═════════════════════════
const visTxt = v => v >= 9999 ? '10 kilometres or more' : v >= 5000 ? Math.round(v/1000) + ' kilometres' : v + ' metres';
const firstOf = (t, i = 0) => STANDS.filter(s => s.term === t && s.area === 'civil')[i];
const APT = {
  toVis: 125,   // departures continue in low visibility procedures (RVR 125 m)
  arrAlt: { ...arrAltOf(STAR_LISTS.map(pts => ({ pts }))), ...FEED_ALT },
  icao: 'YMML', name: 'Melbourne', coordName: 'Melbourne', radarName: 'Melbourne', utcOff: 11, tz: 'Australia/Melbourne',
  radar: [YMML.UNITS.app.name, YMML.UNITS.app.freq], depRadar: [YMML.UNITS.dep.name, YMML.UNITS.dep.freq],
  get tower(){ return [YMML.UNITS.twr.name, YMML.UNITS.twr.freq[RWYS_BY_END(S.rwy).id]]; },
  gnd: [YMML.UNITS.gnd.name, YMML.UNITS.gnd.freq], del: YMML.UNITS.del ? [YMML.UNITS.del.name, YMML.UNITS.del.freq] : null,
  runways: RWY_LIST, rwyHalfWidth: 23, holdSigns: true,
  ihps: G.ihps.map(([id, node]) => ({ id, node })),   // intermediate holding points, numbered along each taxiway after its existing names (A7, B11 ...)
  xing: false, drawnTown: false, ta: YMML.TA, initClimb: 5000, indepArr: (arr, dep) => arr !== dep,
  gaAlt: 4000, appAlt: 4000, handoffNM: 18, climbFL: 190, divertAlt: 9000,
  area: { dep: 45, arr: 100, div: 45 }, roll: [70, RWY_M - 70], defRwy: '16', defWx: 'calm',
  appName: 'ILS approach', appShort: 'ILS', minsText: 'weather below the ILS minima', reqApp: rw => 'ILS approach',
  minsLong: 'Weather is below the approach minima (200 ft decision altitude and 800 m visibility).',
  liveName: 'Melbourne Airport', atisFreq: YMML.UNITS.atis.freq, turbName: 'Melbourne',
  sessionHours: Array.from({ length: 19 }, (_, i) => i + 18),   // 1800Z to 1200Z next day: 05:00 to 23:00 in Melbourne
  view: { app: [0, 0, 75], twr: [ARP[0] - (R0.rm(RWY_M/2)[0]), ARP[1] - (R0.rm(RWY_M/2)[1]), 3.4],
    gnd: (() => { const c = firstOf('T2') ? firstOf('T2').p : ARP; return [mOf(c), offOf(c), 5200, 4200]; })() },
  minsOk,
  splitRwy: true, depWatch: true, rwyFor, depFor,
  appRwys: () => [S.rwy],
  needRel: ac => false,
  remoteAreas: ['remote'],
  areaNames: { civil: 'bays', remote: 'freight bays' },
  termName: t => t === 'FR' ? 'Southern freight apron' : 'Terminal ' + t.slice(1),
  remoteWord: s => 'freight bay',
  prefArea: ac => { const t = termFor(ac); return { key: t, name: 'Terminal ' + t.slice(1), has: s => s.term === t }; },
  standFor: ac => { const t = termFor(ac);
    const pick = list => { const free = list.filter(s => standFree(s, ac)).sort((a, b) => (a.maxSpan || 80) - (b.maxSpan || 80)), best = free.filter(s => (s.maxSpan || 80) <= (free[0] && free[0].maxSpan || 80) + 12);
      return best[Math.floor(Math.random()*best.length)] || null; };
    return pick(STANDS.filter(s => s.term === t && s.area === 'civil')) || pick(STANDS.filter(s => s.area === 'civil')); },
  inboundAlt: gate => 9000,
  divertTo: ac => ac.gate === 'W' || ac.gate === 'NW' ? ['Adelaide', 'WENDY'] : ac.gate === 'S' ? ['Launceston', 'PORTS'] : ['Canberra', 'LIZZI'],
  firstAlt: g => ENTRY_ALT[g] - 2000,
  rolledCall: 'request taxi',
  vacExits: ac => { const R = RWYS_BY_END(ac.app || S.rwy), m = R.mOf([ac.x, ac.y]), dir = (ac.app || S.rwy) === R.lo ? 1 : -1;
    const side = sideFor(ac, R); return exitsFor(ac.app || S.rwy, ac).filter(k => (HOLDS[k].m - m)*dir > 30 && Math.sign(HOLDS[k].off) === side).slice(0, 4); },
  vacPrefs: (st, ac) => exitsFor(ac && ac.app || S.rwy, ac),
  exitFor,
  lineUpWords: hp => 'line up',
  terrain: { name: 'the Melbourne city towers', poly: [[-37.808, 144.950], [-37.808, 144.975], [-37.825, 144.975], [-37.825, 144.950]].map(LL), min: 2000, low: 1200, msg: ac => `${ac.cs} is over the city at ${Math.round(ac.alt)} ft` },
  restricted: null,
  leadCurves: true, drawAirport: drawYmml, drawAirportTop: drawYmmlTop,
  gaEarly(ac, rw){},
  gaTurn(ac){ const rw = ac.gaRwy, F = FINAL[rw] || FINAL['16']; if (dist(ac.x, ac.y, ...THR[rw]) > 1.2 || ac.alt > ELEV + 1200) { ac.gaTurn = true; ac.mode = 'NAV'; ac.route = F.missed.slice(); ac.tgtAlt = ac.cleared = Math.max(ac.cleared || 0, F.missAlt); } },
  // departures climb straight ahead on the runway heading; an RNAV SID turns for its first fix at 400 ft
  liftoff(ac){ ac.tgtHdg = Math.round(crsOf(ac.depRwy)); ac.turnDir = 0; },
  depTurn(ac){ if (ac.turned || ac.alt < ELEV + 400) return; ac.turned = true; },
  depClear: ac => !!ac.turned && (rnavSid(ac.gate, ac.depRwy) ? ac.alt > ELEV + 520 : ac.alt > ELEV + 1800),
  shear(ac, rw, w){ return w.cb && Math.random() < 0.15 ? 'windshear from the thunderstorm on final' : null; },
  shearWhy: rw => S.wx.cb ? 'microburst alert on final' : 'windshear on short final',
  faceHold: (st, f) => depHold({ stand: st, leftStand: false, x: st.p[0], y: st.p[1] }),
  faceWord: f => f,
  faceHdg: (st, f) => norm(laneDir(st, f) + 180),
  taxiHolds: (south, ac) => { const rw = depRw(ac), ks = endHolds(rw), p = ac ? (ac.stand && !ac.leftStand ? ac.stand.lp : [ac.x, ac.y]) : ARP;
    const rec = ac && depHold(ac), ends = [...new Set([rec, ...ks.sort((a, b) => dist(...p, ...GN[HOLDS[a].node].p) - dist(...p, ...GN[HOLDS[b].node].p))].filter(Boolean))].slice(0, 3);
    return [...ends, ...intxHolds(rw).filter(k => !ac || ac.perf.wake !== 'H' || intxRun(k, rw) >= 3000)]; },
  holdNote: (hp, rw) => intxHolds(rw).includes(hp) ? ` · intersection, ${(Math.round(intxRun(hp, rw)/100)*100).toLocaleString('en-US')} m of runway ahead` : '',
  depHoldAs,
  taxiCheck: (ac, hp) => { if (ac.kind !== 'DEP' || !HOLDS[hp]) return null; const rw = depRw(ac), ok = depHolds(rw);
    if (intxHolds(rw).includes(hp) && ac.perf.wake === 'H' && intxRun(hp, rw) < 3000) return `${ac.cs} (${ac.t}, heavy) needs more runway than ${HOLDS[hp].ref} leaves (${(Math.round(intxRun(hp, rw)/100)*100).toLocaleString('en-US')} m): it can't take an intersection departure there.`;
    if (ok.includes(hp)) return null;
    const ref = k => HOLDS[k].ref, ends = [...new Set(endHolds(rw).map(ref))], ix = [...new Set(intxHolds(rw).map(ref))];
    return `${ref(hp)} is not a runway ${rw} departure point. Runway ${rw} departures enter at ${ends.join(', ')}${ix.length ? `, or at the intersection${ix.length > 1 ? 's' : ''} ${ix.join(', ')}` : ''}.`; },
  taxiHint: rw => `Full-length departures from runway ${rw} enter at the runway end${intxHolds(rw).length ? `, intersection departures at ${[...new Set(intxHolds(rw).map(k => HOLDS[k].ref))].join(', ')}` : ''}. Melbourne has no turning pads.`,
  diverts: [{ cs: 'QFA64', t: 'B789', o: 'YPPH', gate: 'W', to: 'Adelaide' }, { cs: 'VOZ822', t: 'B738', o: 'YBBN', gate: 'NE', to: 'Canberra' },
    { cs: 'JST718', t: 'A320', o: 'YMHB', gate: 'S', to: 'Launceston' }, { cs: 'ANZ104', t: 'A321', o: 'NZAA', gate: 'E', to: 'Canberra' }],
  airports: YMML.AIRPORTS, via: {},
  airlineIcao: YMML.AIRLINE_ICAO, airlineType: YMML.AIRLINE_TYPE, defType: 'B738',
  placeIcao: YMML.PLACES,
  standWord: 'bay',
  phr: {
    push: (ac, dn, face) => {
      const fix = EXIT_FIX[ac.gate], f = YMML.UNITS.dep.freq.replace(/0+$/, '');
      return [`cleared to ${dn} via the ${sidSpoken(ac.sid)} departure${rnavSid(ac.gate, depRw()) ? '' : ', then on track to ' + fix}, runway ${depRw(ac)}, climb ${altWords(APT.initClimb)}, squawk ${ac.sqk}, departures ${f}, push back approved, facing ${faceSay(ac, face)}, QNH ${S.wx.qnh}`,
        `cleared ${dn}, ${sidSpoken(ac.sid)}, runway ${depRw(ac)}, ${altShort(APT.initClimb)}, squawk ${ac.sqk}, ${f}, push approved facing ${faceSay(ac, face)}, QNH ${S.wx.qnh}`]; },
    startReq: ac => `${YMML.UNITS.gnd.name}, bay ${ac.stand.id}, ${ac.perf.name} to ${AP[ac.d] ? AP[ac.d][2] : ac.d}, information ${phonetic(S.atis)}, request push back`,
    checkIn: ac => `${APT.radar[0]}, ${altShort(Math.round(ac.alt/100)*100)} descending ${altShort(ac.tgtAlt)}, ${STAR_OF(ac.gate).spoken} arrival, information ${phonetic(S.atis)}`,
    vacated: ac => `${YMML.UNITS.gnd.name}, clear of ${rwyName(ac.rwyId)} at ${PHON[ac.exit] || ac.exit.replace(/~\d+$/, "")}${ac.stand ? ', for bay ' + ac.stand.id : ''}`,
    taxiIn: (ac, st, vw) => { const k = xingAhead(ac), hs = k >= 0 ? `, hold short runway ${rwyName(ac.path.pts[k].hs)}` : '', via = vw.length ? ' via ' + vw.map(t => PHON[t] || t).join(', ') : '';
      return [`taxi to bay ${st.id}${via}${hs}`, `bay ${st.id}${via}${hs}`]; },
    taxiHold: (ac, h, vw) => { const via = vw.length ? 'via ' + vw.map(t => PHON[t] || t).join(', ') + ', ' : '', r = h.rwy ? rwyName(HOLDS[h.id].on) : null, at = PHON[HOLDS[h.id] ? HOLDS[h.id].ref : h.id] || h.id;
      return r ? [`taxi ${via}hold short of runway ${r} at ${at}`, `${via}hold short runway ${r} at ${at}`] : [`taxi ${via}hold at ${at}`, `${via}hold at ${at}`]; },
    atHoldPt: (ac, h) => h.rwy ? `holding short of runway ${rwyName(HOLDS[h.id].on)} at ${PHON[HOLDS[h.id].ref] || HOLDS[h.id].ref}` : `holding at ${h.id}`
  },
  atisPanel(w){
    const c = windComp(w, crsOf(S.rwy)), bad = !minsOk(w, S.rwy), r = rwyFor(w);
    return `<div class="warnline${bad ? ' bad' : ''}">Landing ${S.rwy} · departing ${depRw()}${r.land !== S.rwy || r.dep !== depRw() ? ` (wind favours ${r.land} / ${r.dep})` : ''} · ${bad ? 'below the ILS minima' : 'ILS approaches'} · crosswind ${Math.round(Math.abs(c.crossG))} kt. Curfew from 23:00 local: the session ends at 22:00.</div>`;
  },
  atisLines({ w, L, E }){
    const cl = w.clouds.length ? w.clouds.map(c => { const m = c.match(/^(FEW|SCT|BKN|OVC|VV)(\d{3})/); return m ? `${{ FEW: 'few', SCT: 'scattered', BKN: 'broken', OVC: 'overcast', VV: 'vertical visibility' }[m[1]]} ${(+m[2]*100).toLocaleString('en-US')}` : c; }).join(', ') : 'nil significant cloud';
    const out = [
      `Melbourne information ${phonetic(L)}, ${zt(S.t).slice(0,5).replace(':', '')} hours UTC.`,
      `Runway ${S.rwy} landing, ${YMML.ILS[S.rwy].rnp ? 'RNP' : 'ILS'} approach, runway ${depRw()} departing.`,
      `Wind ${w.vrb ? 'variable' : hdg3(w.dir)} degrees ${w.spd} knots${w.gust ? ', maximum ' + w.gust : ''}. Visibility ${visTxt(w.vis)}${w.wx.length ? ', ' + w.wx.join(' ') : ''}. Cloud ${cl}.`,
      `Temperature ${w.temp}, dew point ${w.dew}. QNH ${w.qnh}.`
    ];
    if (turbExcess(w) > 0) out.push('Low level windshear advisories in effect.');
    if (E && E.ws) out.push(`Windshear reported on final runway ${E.ws.rw} at ${zt(E.ws.t).slice(0,5).replace(':', '')}, ${E.ws.text}.`);
    if (E && E.rwyBlock) out.push(`Runway ${blockRw()} closed: ${E.rwyBlock.why}. ${parallelEnd(blockRw()) ? `Arrivals expect runway ${parallelEnd(blockRw())}, departures continue on the other runway.` : "Expect delays."}`);
    if (!minsOk(w, S.rwy)) out.push('Visibility below ILS minima. Expect holding.');
    out.push('Readback all runway hold short instructions.');
    out.push(`Advise on initial contact you have information ${phonetic(L)}.`);
    return out;
  },
  site: {
    hero: () => [
      ['QFA441', -37.30, 144.95, 180, 210, PAL.light.arr], ['VOZ249', -37.45, 145.30, 245, 230, PAL.light.arr], ['JST713', -37.95, 144.80, 340, 250, PAL.light.arr],
      ['QFA647', -37.66, 144.55, 270, 200, PAL.light.dep], ['UAE413', -37.55, 145.10, 40, 250, PAL.light.dep],
      ['SIA221', -37.20, 144.50, 140, 430, 'rgba(60,75,95,.7)'], ['CPA111', -37.90, 144.30, 320, 420, 'rgba(60,75,95,.7)'], ['ANZ113', -37.90, 145.50, 115, 430, 'rgba(60,75,95,.7)']
    ],
    demo(mk, park){
      const fin = add(THR['16'], norm(CRS['16'] + 180), 2.6), out = add(THR['34'], CRS['27'], 4), inb = add(WP.LIZZI.p, 70, 4);
      const hold = endHolds('27')[0], hp = hold ? GN[HOLDS[hold].node].p : ARP;
      const ids = [firstOf('T1', 0), firstOf('T3', 0), firstOf('T4', 3), firstOf('T2', 0)].map(s => s ? s.id : STANDS[0].id);
      return [
        mk('QFA441', 'B738', 'DEP', park(ids[0], { need: null, reqAt: 99999 })), mk('VOZ253', 'B738', 'DEP', park(ids[1], { need: null, reqAt: 99999 })),
        mk('JST517', 'A320', 'DEP', park(ids[2], { need: null, reqAt: 99999 })), mk('UAE413', 'A388', 'DEP', park(ids[3], { need: null, reqAt: 99999 })),
        mk('QFA647', 'B738', 'DEP', { ground: true, state: 'HOLDPT', hp: hold, x: hp[0], y: hp[1], hdg: CRS['27'], gs: 0 }),
        mk('JST713', 'A320', 'ARR', { state: 'FINAL', mode: 'FINAL', app: '16', freq: 'TWR', x: fin[0], y: fin[1], hdg: CRS['16'], alt: 1250, gs: 140, vs: -750, o: 'YMHB' }),
        mk('VOZ351', 'B738', 'DEP', { state: 'CLIMB', x: out[0], y: out[1], hdg: 275, alt: 3200, gs: 210, vs: 2000, tgtAlt: 5000, d: 'YPAD' }),
        mk('QFA443', 'B738', 'ARR', { state: 'INBOUND', x: inb[0], y: inb[1], hdg: 250, alt: 9000, gs: 250, vs: -1000, tgtAlt: 8000, o: 'YSSY' })
      ];
    },
    thumb(k, zoom, W){
      if (k === 'app') return v => { v.scale *= 1.3; };
      if (k === 'twr') { const c = ARP; return v => { v.cx = c[0] + 0.3; v.cy = c[1] - 0.2; v.scale = W/3.2; }; }
      const c = zoom === 'apron' ? (firstOf('T2') || STANDS[0]).p : ARP;
      return v => { v.cx = c[0]; v.cy = c[1]; v.scale = W/((zoom === 'apron' ? 700 : 4200)*M2NM); };
    },
    figHold: 'LIZZI', emergHp: endHolds('27')[0],
    figConsole: v => { v.scale *= 1.2; },
    cmdHint: 'Command, e.g. QFA441 A50 APP · VOZ253 TAXI · JST713 CROSS · / to focus, Tab cycles flights'
  }
};
APT.queuePen = true;   // taxi-in routes go round lanes where departures are queued
