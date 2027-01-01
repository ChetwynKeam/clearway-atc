// ═════════════════════════ helicopter operations ═════════════════════════
// Helicopters as full flights, worked like the aeroplanes: IFR and VFR, with clearances, a rotors-running taxi out on their
// own taxiways, their own runways (FATOs) or the main one, routes to and from the offshore installations or anywhere else,
// joining, an approach, landing, taxi in and a turnaround. Added to an airport by its profile: `heli=['heli.js']` in
// build.py and an APT.heli block in its engine file (nothing in here is about any one airport; Aberdeen was the first).
//
// APT.heli = {
//   net       the ground network in metres E/N of the ARP: { nodes: [[id, e, n]], edges: [[a, b, name, [[e, n]…]]],
//             holds: [[name, node, guardsARunway]], runways: [{ id, lo, hi, a, b, len, w }], spots: [[id, apron, [e, n], node]] }
//   xy(e, n)  metres to map NM
//   main      the id of the aeroplanes' runway in `net.runways` (helicopters use it too, and always in IMC)
//   mainId    the same runway's id in the engine's RWYS
//   ends      { '05': { holds: { W: ['D2'], E: [] } } }: where each side joins each runway end for take-off (land: false, no landings;
//             day: true, not at night;
//             withMain: true, a take-off only while the main runway is free, as if it crossed it)
//   aprons    { BR: { name, side: 'W', op: 'BHL' } }
//   ops       { BHL: { name, tel, fleet: { S92: 4 }, svc: 'offshore' } }
//   routes    [{ id, name, gate: [x, y], out: ft, in: ft, next: [unit, frequency] }], gate: where it leaves the zone
//   plan(f)   instead of `routes`, where routes depend on the runway and the flight rules (Aberdeen): given { dir, dest, end,
//             rules }, returns { id, name, say, dep, pts: [{ p, id, alt }], gate, out, in, next }. pts run in the order flown,
//             from the runway to the destination (OUT) or from it to the last point before the approach (IN); alt is the level
//             flown on the leg to that point. `draw` is then the lines to show on the map: [{ pts, name, dir }]
//   dests     [{ n, p: [x, y], r: route id, kind }]
//   vrps      { NAME: [x, y] }
//   depends   [['0523', '36']]: helicopter runways that can't be used at the same moment
//   rate      hour (UTC) → movements an hour each way, on a normal day
//   airspace  [{ name, base, pts }]: controlled airspace to outline on the map (map NM; base in feet)
//   alternate { n, p, next:[unit, freq] }: where an inbound goes when the field stays below the ILS minima (DIV)
//   minima    { vfr: [visibility m, cloud base ft], svfr: [...] }: below the second a flight is IFR
//   ils       { FAF: NM, alt: ft }, callNM, joinNM, elev
// }
//
// An airport whose helicopters have take-off and landing pads instead of runways (FATOs; Nice) gives them in `net.runways` as
// { id: 'MS', lo: 'MS', hi: null, a, b, len, w, pad: node, say: 'Mike Sierra' }, and:
//   pads      { dir(): the direction in use ('04'), crs(): its true course, land: { '04': 'MS' }, dep: { '04': 'ME' }, face(): the heading to
//             park on }: one pad lands and the other departs, by the direction in use
//   plan      its IN routes have `wait: true` on the point where a flight orbits until its approach, `out` below; the points after it lead in
//   goAround  (dir) → [{ p, id, alt }]: where a missed approach goes before the waiting point
//   noIfr     visual only: below the special VFR minima (night: minima.night) nothing starts, and an inbound turns back
//   oneFreq   the same controller from the zone boundary to the stand: no transfer to Tower
//   timetable [['IN' | 'OUT', callsign, 'HH:MM' local]], dest `timetableTo`, apron by `apronOf(cs)`: flights by the clock, besides `rate`
//   fuel      an apron key: stands where some arrivals refuel before air taxiing on to their own; adjacent(a, b): stands that block each other
//   paintTop  (P, metres → pixels, V.scale): the airport paints its own helicopter markings
//
// An airport whose helicopters land and take off on marked spots of a taxiway (TLOFs; Bergen) gives each as a short strip in `net.runways`,
// { id: 'TD', lo: 'D17', hi: 'D35', a, b, len, w, tlof: 'D', node }: flown like a runway, in the main runway's direction, and called "TLOF Delta"
// (typed D, not D17). `ends` may have bias: (ac, dep) → a number, to favour one; final: NM. The spots lie on the far side of the main runway from
// the traffic (west: K.from = -1, the sign of its offset), so a landing waits short of the runway until the aeroplanes have passed, a take-off is
// between them (withMain), and aeroplanes taxiing hold short of a spot in use
//
// What each one asks for, and the answer (typed, tapped or spoken):
//   G-PLES CLR            route and level clearance, before start      … TAXI [runway or holding point]   … LU  … CTO
//   JOIN [05] [A20]       an inbound's joining clearance               … APP 05   the approach (visual, or the ILS on 16/34)
//   HO                    to Tower, to the helicopter radar, or to the offshore sector at the edge of your area
//   CTL  GA  CROSS  HP  RES  SPOT x  DCT x  ORB  H/L/R nnn  A nn  S nnn  CXL
// A helicopter's own runway may cross the main one, so its take-off or landing is a slot in the aeroplanes' sequence: from
// just before the crossing to just after it, it counts as traffic on the main runway, and an arrival close in goes around.
Object.assign(TYPES, {
  S92:  { name: 'Sikorsky S-92',        wake: 'L', vapp: 70, vr: 45, climb: 1100, desc: 900,  cruise: 145, span: 17.2, len: 20.9, shape: 'heli', heli: true, pax: 19, crew: 2, wheels: true },
  A139: { name: 'Leonardo AW139',       wake: 'L', vapp: 70, vr: 45, climb: 1300, desc: 1000, cruise: 150, span: 13.8, len: 16.7, shape: 'heli', heli: true, pax: 12, crew: 2, wheels: true },
  A189: { name: 'Leonardo AW189',       wake: 'L', vapp: 70, vr: 45, climb: 1250, desc: 1000, cruise: 148, span: 14.6, len: 17.6, shape: 'heli', heli: true, pax: 16, crew: 2, wheels: true },
  H175: { name: 'Airbus H175',          wake: 'L', vapp: 70, vr: 45, climb: 1200, desc: 1000, cruise: 150, span: 14.8, len: 18.1, shape: 'heli', heli: true, pax: 16, crew: 2, wheels: true },
  EC25: { name: 'Airbus H225',          wake: 'L', vapp: 70, vr: 45, climb: 1200, desc: 1000, cruise: 142, span: 16.2, len: 19.5, shape: 'heli', heli: true, pax: 19, crew: 2, wheels: true },
  EC30: { name: 'Airbus H130',          wake: 'L', vapp: 60, vr: 40, climb: 1300, desc: 1000, cruise: 125, span: 10.7, len: 12.6, shape: 'heli', heli: true, pax: 6,  crew: 1 },
  AS50: { name: 'Airbus H125',          wake: 'L', vapp: 60, vr: 40, climb: 1400, desc: 1000, cruise: 125, span: 10.7, len: 12.9, shape: 'heli', heli: true, pax: 5,  crew: 1 },
  AS55: { name: 'Airbus AS355',         wake: 'L', vapp: 60, vr: 40, climb: 1200, desc: 1000, cruise: 120, span: 10.7, len: 12.9, shape: 'heli', heli: true, pax: 5,  crew: 1 },
  A109: { name: 'Leonardo AW109',       wake: 'L', vapp: 65, vr: 45, climb: 1500, desc: 1000, cruise: 145, span: 11,   len: 13,   shape: 'heli', heli: true, pax: 6,  crew: 1 },
  EC45: { name: 'Airbus H145',          wake: 'L', vapp: 65, vr: 45, climb: 1400, desc: 1000, cruise: 130, span: 11,   len: 13.6, shape: 'heli', heli: true, pax: 8,  crew: 1 },
  EC35: { name: 'Airbus H135',          wake: 'L', vapp: 60, vr: 40, climb: 1400, desc: 1000, cruise: 125, span: 10.4, len: 12.2, shape: 'heli', heli: true, pax: 5,  crew: 1 },
  B429: { name: 'Bell 429',             wake: 'L', vapp: 60, vr: 40, climb: 1400, desc: 1000, cruise: 135, span: 11,   len: 12.7, shape: 'heli', heli: true, pax: 5,  crew: 1 },
  ...Object.fromEntries(Object.entries(TYPES).filter(([, T]) => T.heli))   // an airport's own figures win
});
const isHeli = ac => !!ac && ac.kind === 'HELI';
const HELI = { on: !!APT.heli, cfg: APT.heli || null, level: 'normal', next: { out: 0, in: 0 }, pref: null, pad: { land: null, dep: null }, padHot: null, seq: 0, open: false, log: [], stat: { out: 0, in: 0, hold: 0 } };
const HLVL = { off: 0, quiet: 0.5, normal: 1, busy: 1.7 };
try { const v = localStorage.getItem('cw-heli'); if (v in HLVL) HELI.level = v; } catch (e) {}

if (HELI.on) (() => {
  const K = APT.heli, N = K.net, KT = 1/3600, SG = v => v < 0 ? -1 : 1;
  const XY = p => K.xy(p[0], p[1]);
  const plus = (p, h, nm) => [p[0] + Math.sin(h*D2R)*nm, p[1] + Math.cos(h*D2R)*nm];
  // ═════════════ the ground network ═════════════
  const node = {}, adj = {};
  for (const [id, e, n] of N.nodes) { node[id] = { id, m: [e, n], p: XY([e, n]) }; adj[id] = []; }
  const seg = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), BEND = 15;   // metres either side of a corner that its curve takes
  for (const [a, b, nm, mid] of N.edges) {
    const m = [node[a].m, ...mid, node[b].m]; let L = 0; for (let i = 1; i < m.length; i++) L += seg(m[i-1], m[i]);
    const h = (p, q) => brg(p[0], p[1], q[0], q[1]), n = m.length;
    if (L < 0.05) { adj[a].push({ to: b, nm, L: 0.05, m, h0: null, h1: null }); adj[b].push({ to: a, nm, L: 0.05, m: m.slice().reverse(), h0: null, h1: null }); continue; }
    adj[a].push({ to: b, nm, L, m, h0: h(m[0], m[1]), h1: h(m[n-2], m[n-1]) });
    const r = m.slice().reverse(); adj[b].push({ to: a, nm, L, m: r, h0: h(r[0], r[1]), h1: h(r[n-2], r[n-1]) });
  }
  const HOLD = {}; for (const [nm, id, g] of N.holds) HOLD[nm] = { nm, id, guard: !!g, p: node[id].p, m: node[id].m };
  const holdAt = Object.fromEntries(Object.values(HOLD).map(h => [h.id, h]));
  const SPOT = {}; for (const [id, ap, m, n] of N.spots) SPOT[id] = { id, ap, m, p: XY(m), node: n, h: (K.face || {})[id] };   // face: the heading it is parked on, where the stand's marks aren't in line with its lead-in
  const spotNode = new Set(Object.values(SPOT).map(s => s.node));
  // pads: the direction in use, kept here so that a change is dealt with in one place (padTurn)
  const PAD = K.pads ? { dir: K.pads.dir(), crs: K.pads.crs(K.pads.dir()) } : null, padStd = dep => K.pads[dep ? 'dep' : 'land'][PAD.dir];
  // either pad can be chosen for a landing or a take-off. The one meant for it is used along the flow; the other one is flown from and to the
  // sea (K.pads.sea, the bearing out to it), clear of the stands and of the traffic on the first: that is its own end, ME~L to land, ME~D to go
  const padNm = e => String(e || '').split('~')[0], padEnd = (e, dep) => { const n = padNm(e); return n === padStd(dep) || K.pads.sea == null ? n : n + (dep ? '~D' : '~L'); };
  const padFor = dep => padEnd(HELI.pad[dep ? 'dep' : 'land'] || padStd(dep), dep), padsAll = K.pads ? N.runways.filter(r => r.pad).map(r => r.id) : [];
  const RN = e => END[e] && END[e].pad ? 'FATO ' + END[e].say : END[e] && END[e].tlof ? 'TLOF ' + END[e].say : 'runway ' + e, SH = e => END[e] && END[e].tlof || (K.pads && e ? padNm(e) : e), PSAY = e => END[e] && END[e].pad ? END[e].say : SH(e), Cap = t => t[0].toUpperCase() + t.slice(1), HN = h => END[h] && END[h].pad ? 'short of FATO ' + END[h].say : h;
  // the runways, each end with its course and where it crosses the main one (metres from that end; null: it doesn't)
  const RW = Object.fromEntries(N.runways.map(r => [r.id, r])), END = {};
  const cross = (a, b, c, d) => { const r = [b[0]-a[0], b[1]-a[1]], s = [d[0]-c[0], d[1]-c[1]], q = r[0]*s[1] - r[1]*s[0]; if (Math.abs(q) < 1e-9) return null; return [((c[0]-a[0])*s[1] - (c[1]-a[1])*s[0])/q, ((c[0]-a[0])*r[1] - (c[1]-a[1])*r[0])/q]; };
  for (const r of N.runways) for (const [nm, a, b] of [[r.lo, r.a, r.b], [r.hi, r.b, r.a]]) {
    if (!nm) continue;
    if (r.pad) {   // a pad: its course is the direction in use, or straight in from the sea or out to it
      const c = [(a[0]+b[0])/2, (a[1]+b[1])/2], mkPad = (nm, course, sea) => {
        const U = () => { const k = course()*D2R; return [Math.sin(k), Math.cos(k)]; }, A = () => { const u = U(); return [c[0] - u[0]*r.w/2, c[1] - u[1]*r.w/2]; };
        END[nm] = { nm, id: r.id, pad: r.pad, say: r.say, sea, c, len: r.w, thr: 0, main: false, xm: null, get u(){ return U(); }, get a(){ return A(); }, get crs(){ return course(); },
          at: (m, off = 0) => { const u = U(), q = A(); return XY([q[0] + u[0]*m - u[1]*off, q[1] + u[1]*m + u[0]*off]); }, m: p => { const u = U(), q = A(); return (p[0]-q[0])*u[0] + (p[1]-q[1])*u[1]; }, off: p => { const u = U(), q = A(); return -(p[0]-q[0])*u[1] + (p[1]-q[1])*u[0]; } }; };
      mkPad(nm, () => PAD.crs, false); if (K.pads.sea != null) { mkPad(nm + '~L', () => norm(K.pads.sea + 180), true); mkPad(nm + '~D', () => K.pads.sea, true); K.ends[nm + '~L'] = K.ends[nm + '~D'] = K.ends[nm]; }
      continue; }
    const L = seg(a, b), u = [(b[0]-a[0])/L, (b[1]-a[1])/L], thr = r.thr ? (nm === r.lo ? r.thr[nm] : L - r.thr[nm]) : 0;
    const E = END[nm] = { nm, id: r.id, a, u, len: L, thr, crs: norm(Math.atan2(u[0], u[1])/D2R), main: r.id === K.main, tlof: r.tlof, say: r.tlof && ((typeof NATO !== 'undefined' && NATO[r.tlof]) || r.tlof), dir: r.tlof && nm.slice(r.tlof.length), node: r.node,
      at: (m, off = 0) => XY([a[0] + u[0]*m - u[1]*off, a[1] + u[1]*m + u[0]*off]),
      m: p => (p[0]-a[0])*u[0] + (p[1]-a[1])*u[1], off: p => -(p[0]-a[0])*u[1] + (p[1]-a[1])*u[0] };
    E.xm = null;
    if (!E.main) { const M = RW[K.main], x = cross(a, b, M.a, M.b); if (x && x[0] > 0 && x[0]*L < L + 120 && x[1] > -0.02 && x[1] < 1.02) E.xm = x[0]*L; }
  }
  const toM = p => { const o = XY([0, 0]), e = XY([1000, 0]), n = XY([0, 1000]); return [(p[0]-o[0])/(e[0]-o[0])*1000, (p[1]-o[1])/(n[1]-o[1])*1000]; };
  const onStrip = (r, m, pad = 0) => { const E = END[r.lo], a = E.m(m); return a > -pad && a < E.len + pad && Math.abs(E.off(m)) < (r.w || 23)/2 + pad; };
  // shortest way over the network: the runways only where allowed (rwy: ids), never through another spot, sharp turns dear;
  // via: taxiway names to prefer
  function hroute(from, to, o){ return hsearch(from, to, o, true) || hsearch(from, to, o, false); }
  // own: the lines in to the spots only at either end of the way, never another spot's to turn round on
  function hsearch(from, to, { rwy = [], via = [], face = null } = {}, own){
    const Q = [[0, from, null, null, 0]], best = {}, toSpot = spotNode.has(to), key = (n, e, f) => n + '|' + (e ? e.to + Math.round(e.h1 || 0) : '') + '|' + f;
    while (Q.length) {
      let bi = 0; for (let i = 1; i < Q.length; i++) if (Q[i][0] < Q[bi][0]) bi = i;
      const [c, n, e, prev, f] = Q.splice(bi, 1)[0], k = key(n, e, f); if (best[k]) continue; const me = best[k] = { c, n, e, prev };
      if (n === to) { const L = []; for (let x = me; x && x.e; x = x.prev) L.unshift(x.e); return { cost: c, edges: L }; }
      if (n !== from && spotNode.has(n)) continue;
      for (const x of adj[n]) {
        if (x.nm.startsWith('RWY') && !rwy.includes(x.nm.slice(3))) continue;
        const g = x.nm === 'spot' ? (f === 1 ? 2 : f) : f || 1; if (own && (f === 2 && x.nm !== 'spot' || g === 2 && !toSpot)) continue;   // 0: out from its spot, 1: on the taxiways, 2: in to its spot
        const h0 = e ? e.h1 : face, t = h0 != null && x.h0 != null ? Math.abs(angDiff(h0, x.h0)) : 0;
        if (t > 150 && e) continue;
        Q.push([c + x.L*(via.length ? (via.includes(x.nm) || x.nm === 'spot' ? 0.4 : 1.6) : 1)*(x.nm === 'APRON' ? 1.25 : 1) + (t > 100 ? 140 : t > 60 ? 25 : 0), x.to, x, me, g]);
      }
    }
    return null;
  }
  // a route as points in metres, with the runways it has to cross: { m: [[e, n]…], names, stops: [{ i, rid }] }
  function hpath(R, start, skipRw = []){
    const m = [start.slice()], hold = []; const names = [];
    for (const e of R.edges) { if (e.nm && !['spot', 'APRON'].includes(e.nm) && !e.nm.startsWith('RWY') && names[names.length-1] !== e.nm) names.push(e.nm);
      for (const q of e.m.slice(1)) if (seg(q, m[m.length-1]) > 0.3) m.push(q.slice()); const h = holdAt[e.to]; if (h && h.guard) hold.push(m.length - 1); }
    // where it goes over a runway: a stop at the last guarding holding point before it, or 45 m short of the centreline
    const stops = [];
    for (const r of N.runways) {
      if (r.pad || r.tlof) continue; let i0 = 1; if (skipRw.includes(r.id)) { while (i0 < m.length && onStrip(r, m[i0], 12)) i0++; }
      for (let i = i0; i < m.length; i++) { const x = cross(m[i-1], m[i], r.a, r.b); if (!x || x[0] < 0 || x[0] > 1 || x[1] < 0 || x[1] > 1) continue;
        const h = hold.filter(k => k < i).pop(); if (h != null) { stops.push({ i: h, rid: r.id }); break; }
        let L = seg(m[i-1], [m[i-1][0] + (m[i][0]-m[i-1][0])*x[0], m[i-1][1] + (m[i][1]-m[i-1][1])*x[0]]), j = i - 1; while (j > 0 && L < 45) { L += seg(m[j-1], m[j]); j--; }
        stops.push({ i: j, rid: r.id }); break; }
    }
    return { m, names, stops: stops.sort((a, b) => a.i - b.i) };
  }
  // spoken callsigns: the letters by the alphabet ("Bristow six eight Alfa")
  { const f = spoken, ids = new Set(Object.values(K.ops).map(o => o.id)); spoken = function(cs){ const t = f(cs); return ids.has(String(cs).slice(0, 3)) && typeof NATO !== 'undefined' ? t.replace(/ ([A-Z])(?= |$)/g, (m, c) => ' ' + (NATO[c] || c)) : t; }; }
  const rwLabel = id => { const r = RW[id]; return r && r.pad ? r.say : r && r.tlof ? 'TLOF ' + r.tlof : r ? (r.hi ? `${r.lo}/${r.hi}` : r.lo) : id; };
  const sideOf = ac => (K.aprons[ac.h.apron] || {}).side || 'W';
  // the holding points a side can take off a runway end from, nearest first from where it is
  function depHoldsFor(ac, end){
    const L = (K.ends[end] && K.ends[end].holds[sideOf(ac)]) || []; const n = nearNode(ac);
    return L.filter(h => HOLD[h]).map(h => ({ h, r: hroute(n, HOLD[h].id) })).filter(x => x.r).sort((a, b) => a.r.cost - b.r.cost);
  }
  function nearNode(ac){ if (ac.h.spot && ac.state === 'PARKED') return SPOT[ac.h.spot].node; const m = toM([ac.x, ac.y]); let b = null, d = 1e9; for (const id in node) { const q = seg(node[id].m, m); if (q < d) { d = q; b = id; } } return b; }
  // ═════════════ weather and which runway ═════════════
  const dark = () => typeof isNight === 'function' && isNight(), shut = e => END[e] && END[e].tlof ? END[e].dir !== S.rwy : !!(K.ends[e] && K.ends[e].day && dark()), notNow = e => END[e] && END[e].tlof ? `runway ${S.rwy} is in use: ${END[e].tlof} is flown in that direction.` : `runway ${e} is not available at night.`;
  const vmc = () => K.noIfr && dark() ? S.wx.vis >= K.minima.night[0] && S.wx.ceil >= K.minima.night[1] : S.wx.vis >= K.minima.vfr[0] && S.wx.ceil >= K.minima.vfr[1];
  // whether an instrument approach, or a take-off, can be flown in this weather
  const ilsOk = () => !APT.minsOk || APT.minsOk(S.wx, S.rwy), toOk = () => S.wx.vis >= (K.toVis ?? APT.toVis ?? 150);
  const rulesNow = () => vmc() ? 'VFR' : S.wx.vis >= K.minima.svfr[0] && S.wx.ceil >= K.minima.svfr[1] ? 'SVFR' : K.noIfr ? 'SVFR' : 'IFR';
  // visual only: whether this flight can go in this weather (special VFR by day, on the routes that allow it)
  const visOk = dest => !K.noIfr || vmc() || (!dark() && S.wx.vis >= K.minima.svfr[0] && S.wx.ceil >= K.minima.svfr[1] && (!dest || !K.svfrTo || K.svfrTo(DEST[dest], PAD && PAD.dir)));
  // a runway without lights is for daylight only (ends: { day: true })
  const headOf = end => S.wx.vrb || !S.wx.dir ? 0 : S.wx.spd*Math.cos(angDiff(END[end].crs, S.wx.dir)*D2R);
  // the runway end for this movement: into wind, its own side of the main runway if it can; IFR: the main one
  function pickEnd(ac, dep){
    if (K.pads) return !dep && ac.h.expP ? padEnd(ac.h.exp, false) : padFor(dep);
    const main = S.rwy, side = sideOf(ac), rules = ac.h.rules || rulesNow();
    if (rules === 'IFR') return main;
    if (HELI.pref && END[HELI.pref] && END[HELI.pref].tlof) HELI.pref = END[HELI.pref].tlof + S.rwy;
    if (HELI.pref && END[HELI.pref] && !shut(HELI.pref) && (!dep || depHoldsFor(ac, HELI.pref).length)) return HELI.pref;
    let best = null;
    for (const e in END) { const E = END[e], C = K.ends[e]; if (!C || E.main || shut(e)) continue;
      if (dep ? !(C.holds[side] || []).length : C.land === false) continue;
      const w = headOf(e), mine = (C.land && C.land !== true ? C.land : Object.keys(C.holds).filter(s => C.holds[s].length)).includes(side);
      const v = w - (w < -8 ? 40 : 0) - (mine ? 0 : 9) + (typeof C.bias === 'function' ? C.bias(ac, dep) : C.bias || 0); if (!best || v > best.v) best = { e, v }; }
    return best && best.v > -30 ? best.e : main;
  }
  const mainUse = (E, exitM) => E.main || (exitM == null && !!(K.ends[E.nm] || {}).withMain) || (E.xm != null && (exitM == null || exitM > E.xm - 40));
  // ═════════════ threats: what makes a take-off or landing on this runway unsafe right now ═════════════
  const fwOnMain = o => !isHeli(o) && o.onRwy;
  const linkedRw = (a, b) => a === b || (K.depends || []).some(d => d.includes(a) && d.includes(b));
  function depConflict(id, skip){
    const linked = x => linkedRw(x, id);
    return S.acs.find(o => o !== skip && isHeli(o) && o.h.on && linked(o.h.on)) || null;
  }
  // when each aeroplane reaches a point of the main runway: { now: on it, eta: the next arrival, s }
  function mainPicture(end){
    const E = END[end], M = END[RW[K.main].lo], R = rwyOf(S.rwy); let busy = null, eta = 1e9, who = null;
    const xm = E.xm != null ? M.m([E.a[0] + E.u[0]*E.xm, E.a[1] + E.u[1]*E.xm]) : null;
    for (const o of S.acs) {
      if (isHeli(o)) { if (o.ground && o.onRwy && !(o.h.on && !END[o.h.end || ''])) busy ||= E.main || o.h.on !== E.id ? o : null; continue; }
      if (o.onRwy) {   // rolling and past the crossing: no longer in the way
        const m = M.m(toM([o.x, o.y])), dir = Math.abs(angDiff(o.hdg, M.crs)) < 90 ? 1 : -1;
        if (xm != null && ['TAKEOFF', 'ROLLOUT', 'ROLLED', 'VACATING'].includes(o.state) && (m - xm)*dir > 60) continue;
        if (xm != null && ['LINEUP', 'LINEDUP'].includes(o.state) && !o.cto) continue;
        busy ||= o;
      }
      if (o.kind === 'ARR' && o.airborne && !o.handed && o.mode === 'FINAL') { const d = finalDist(o), t = typeof etaTwr === 'function' ? etaTwr(d, o) : d/140*3600; if (t < eta) { eta = t; who = o; } }
    }
    if (typeof VEH !== 'undefined') { const v = VEH.list.find(v => v.onRwy && !v.gone); if (v) busy ||= v; }
    return { busy, eta, who };
  }
  function threat(ac, end, dep){
    const E = END[end], o = depConflict(E.id, ac); if (o) return { why: `${o.cs} on ${E.id === o.h.on ? E.pad || E.tlof ? 'the pad' : 'the runway' : (RW[o.h.on].tlof ? '' : 'runway ') + rwLabel(o.h.on)}`, o };
    if (E.pad && !dep) { const g = padHeld(E, ac); if (g) return { why: `${g.cs} is ${g.state === 'HOLDPT' ? 'waiting to leave from' : 'on its way to'} ${E.say}`, o: g }; }
    if (E.tlof) { const g = onTlof(E, ac); if (g) return { why: `${g.cs} on the taxiway at ${E.tlof}`, o: g }; }
    if (dep) { const l = S.acs.find(x => x !== ac && isHeli(x) && x.airborne && x.h.fin && x.h.fin.end && linkedRw(END[x.h.fin.end].id, E.id) && x.h.fin.d < (END[x.h.fin.end].id === E.id ? 0.8 : 1.2)); if (l) return { why: `${l.cs} on short final`, o: l }; }
    if (mainUse(E, dep ? null : landRun(ac, end))) {
      const P = mainPicture(end); if (P.busy) return { why: `${P.busy.cs || 'a vehicle'} on runway ${rwLabel(K.main)}`, o: P.busy };
      if (P.eta < (dep ? 60 : 50)) return { why: `${P.who.cs} ${finalDist(P.who).toFixed(1)} NM final`, o: P.who };
    }
    return null;
  }
  // ── pads: what is waiting at one to leave, or air taxiing out to it (it would meet a helicopter landing there nose to nose); and what is coming
  // the other way along the lane from here to there
  const padHeld = (E, skip) => S.acs.find(o => o !== skip && isHeli(o) && o.ground && o.h.dir === 'OUT' && o.h.end && END[o.h.end].id === E.id && ['TAXI', 'HOLDPT'].includes(o.state)) || null;
  const padIn = (E, skip) => S.acs.find(o => o !== skip && isHeli(o) && o.airborne && (o.h.fin || o.h.app) && END[o.h.fin ? o.h.fin.end : o.h.app].id === E.id && padNM(o) < 2.5) || null;
  const laneU = padsAll.length > 1 ? (() => { const [p, q] = padsAll.map(i => END[i].c), L = seg(p, q); return m => ((m[0] - p[0])*(q[0] - p[0]) + (m[1] - p[1])*(q[1] - p[1]))/L; })() : null;
  function laneClash(ac, to){
    if (!laneU) return null; const a0 = laneU(toM([ac.x, ac.y])), a1 = laneU(to);
    return S.acs.find(o => { if (o === ac || !isHeli(o) || !o.ground || o.h.idle) return false; let b1 = null;
      if (o.state === 'TAXI' && o.h.path && o.h.path.pts.length) b1 = laneU(toM(o.h.path.pts[o.h.path.pts.length-1])); else if (o.h.dir === 'IN' && ['ROLLOUT', 'VACATING', 'VACATED'].includes(o.state) && SPOT[o.h.spot]) b1 = laneU(SPOT[o.h.spot].m); if (b1 == null) return false;
      const b0 = laneU(toM([o.x, o.y])); return (a1 - a0)*(b1 - b0) < 0 && Math.min(Math.max(a0, a1), Math.max(b0, b1)) - Math.max(Math.min(a0, a1), Math.min(b0, b1)) > 12; }) || null;
  }
  // what stands in the way of an air taxi clearance: the lane, or a helicopter about to land on the pad it is going to
  const taxiWait = (ac, end) => { if (!K.pads) return null; const o = laneClash(ac, end ? END[end].c : (SPOT[ac.h.spot] || {}).m || END[padsAll[0]].c); if (o) return { o, why: `${o.cs} is coming the other way along the lane` }; const q = end && padIn(END[end], ac); return q ? { o: q, why: `${q.cs} is about to land on ${END[end].say}` } : null; };
  // ── TLOFs on a taxiway: what is on the ground at one; whether one is about to be used; and the aeroplanes a flight has to let past
  // before it crosses the main runway to one
  const tlofs = N.runways.filter(r => r.tlof), midOf = E => E.at(E.len/2);
  const onTlof = (E, skip) => S.acs.find(o => o !== skip && o.ground && !['PARKED', 'ONSPOT', 'ONSTAND'].includes(o.state) && dist(o.x, o.y, ...midOf(E))*1852 < 45) || null;
  const hotTlof = r => S.acs.find(o => isHeli(o) && ((o.h.on === r.id) || (o.h.fin && END[o.h.fin.end].id === r.id && o.h.fin.d < 0.55))) || null;
  const mainOff = ac => END[RW[K.main].lo].off(toM([ac.x, ac.y]))/1852*(K.from || -1);   // NM out from the main runway on the side they come from
  function crossing(ac){   // the aeroplane that would be over the crossing with it
    const t = mainOff(ac)/85*3600, P = S.acs.find(o => !isHeli(o) && ((o.onRwy && (['TAKEOFF'].includes(o.state) || (o.cto && ['LINEUP', 'LINEDUP'].includes(o.state)))) || (o.airborne && o.kind === 'DEP' && dist(o.x, o.y, ...RADAR_REF) < 1.6 && o.alt < gElev(ac) + 1500) || o.state === 'MISSED' && dist(o.x, o.y, ...RADAR_REF) < 3));
    if (P) return P; return S.acs.find(o => { if (isHeli(o) || o.kind !== 'ARR' || !o.airborne || o.handed || o.mode !== 'FINAL') return false; const e = etaTwr(finalDist(o), o); return e > t - 45 && e < t + 30; }) || null;
  }
  function crossStep(ac){
    const h = ac.h; if (!h.app || !END[h.app].tlof || h.fin) { h.xw = null; return; }
    const q = mainOff(ac); if (h.xw) { if (!crossing(ac)) { h.xw = null; h.orb = false; } return; }
    if (q < 0.75 || q > 1.15 || h.orb) return; const o = crossing(ac); if (!o) return;
    h.xw = o.cs; h.orb = true; pilot(ac, `orbiting west of the runway, crossing behind ${o.kind === 'DEP' ? 'the departure' : 'the landing traffic'}`);
  }
  // an aeroplane taxiing towards a spot in use stops short of it
  function shortOf(ac){
    if (!ac.path || !ac.path.pts || ac.airborne || ac.onRwy || ['PUSH', 'PUSHING', 'PARKED'].includes(ac.state)) return null;
    for (const r of tlofs) { const c = midOf(END[r.lo]), d = dist(ac.x, ac.y, ...c)*1852; if (d > 130 || d < 50) continue;
      if (Math.abs(angDiff(ac.hdg, brg(ac.x, ac.y, ...c))) > 80) continue; const w = hotTlof(r); if (!w) continue;
      let L = 0, at = [ac.x, ac.y]; for (const q of ac.path.pts.slice(ac.path.i || 0, (ac.path.i || 0) + 14)) { const p = q.p || q, n = Math.max(1, Math.ceil(dist(...at, ...p)*1852/10)); for (let k = 1; k <= n; k++) if (dist(at[0] + (p[0] - at[0])*k/n, at[1] + (p[1] - at[1])*k/n, ...c)*1852 < 18) return w; L += dist(...at, ...p)*1852; at = p; if (L > 170) break; } }
    return null;
  }
  // ═════════════ making flights ═════════════
  const DEST = Object.fromEntries(K.dests.map(d => [d.n, d]));
  // the route of a flight: from the profile's planner, or its fixed route. Worked out again when the runway or the rules change
  // (the planned routes are kept outside the flight, and its line on the map given flat, so that a flight stays small on a
  // multiplayer link, where nested lists are dropped: a guest works the route out for itself)
  const PLAN = new WeakMap();
  function route(ac){
    const h = ac.h; if (!K.plan) { const r = K.routes.find(r => r.id === h.route) || K.routes[0]; if (!r.pts) r.pts = [{ p: r.gate, id: r.name }]; return r; }
    const main = K.pads ? PAD.dir : h.dir === 'OUT' ? (h.end && END[h.end].main ? h.end : depRw()) : S.rwy, rules = h.rules || rulesNow(), end = h.dir === 'OUT' ? h.end || main : h.app || main, k = [h.dir, h.dest, main, end, rules].join('|');
    if (h.divd && !PLAN.get(h)) PLAN.set(h, divR(h));
    if (h.Rk !== k || !PLAN.get(h)) { if (PLAN.get(h) && h.rFix) return PLAN.get(h); PLAN.set(h, K.plan({ dir: h.dir || 'OUT', dest: DEST[h.dest] || K.dests[0], main, end, rules, svc: h.svc })); h.Rk = k; }
    return PLAN.get(h);
  }
  const occSpot = id => S.acs.find(o => isHeli(o) && o.h.spot === id && (o.ground || o.h.dir === 'IN'));
  const freeSpot = ap => { const L = Object.values(SPOT).filter(s => s.ap === ap && !occSpot(s.id)); return L[Math.floor(Math.random()*L.length)] || null; };
  const opOf = ap => K.ops[(K.aprons[ap] || {}).op];
  const pick = o => { const T = Object.entries(o); let s = 0; for (const [, w] of T) s += w; let r = Math.random()*s; for (const [k, w] of T) if ((r -= w) < 0) return k; return T[0][0]; };
  const sqkOf = () => { const [a, b] = K.squawks || [3701, 3777]; let q; do { q = a + (HELI.seq++ % (b - a + 1)); } while (/[89]/.test(q) && HELI.seq < 1e6); return String(q).padStart(4, '0'); };
  function newCs(op){ for (let i = 0; i < 60; i++) { const n = 10 + Math.floor(Math.random()*88), c = op.cs ? op.cs() : `${op.id}${n}${Math.random() < 0.55 ? 'ABCDEFGHJKLMNP'[Math.floor(Math.random()*14)] : ''}`; if (!S.acs.some(a => a.cs === c) && !FAR.list.some(g => g.cs === c)) return c; } return op.id + Date.now() % 1000; }
  function mk(f){
    const ac = new Aircraft({ cs: f.cs, t: f.t, kind: 'HELI', o: f.o, d: f.d, gate: null });
    ac.mode = 'HELI'; ac.reqAt = Infinity; ac.nose = 0; ac.bh = null; ac.stand = null; ac.h = { dir: f.dir, apron: f.apron, spot: f.spot || null, route: f.route || null, dest: f.dest || null, pob: f.pob || 0, svc: f.svc || 'offshore', xok: [], T0: S.t,
      get ln(){ const L = this.path ? this.path.pts : this.cv && !this.fin ? this.cv.pts.slice(this.cv.i).map(p => [p[0], p[1]]) : this.wps && !this.fin ? this.wps.map(w => w.p) : [], n = Math.ceil(L.length/36); return L.filter((p, i) => i % n === 0 || i === L.length - 1).flat(); } };
    S.acs.push(ac); return ac;
  }
  // the helicopters standing on the operators' aprons
  function populate(){
    for (const ap in K.aprons) {
      const op = opOf(ap), sp = Object.values(SPOT).filter(s => s.ap === ap); if (!op) continue;
      const n = Math.min(sp.length - 1, K.aprons[ap].home ?? Math.ceil(sp.length*0.55));
      sp.sort(() => Math.random() - 0.5).slice(0, Math.max(1, n)).forEach((s, i) => { const ac = mk({ cs: `${op.id}${900 + HELI.seq++}`, t: pick(op.fleet), dir: null, apron: ap, spot: s.id, svc: op.svc });
        park(ac, s, true); ac.h.idle = true; ac.h.readyAt = 0; });
    }
  }
  const spotHdg = s => { if (K.pads) return norm(K.pads.face(PAD.dir) + (hash(s.id + '') % 11 - 5)); const e = adj[s.node][0]; return s.h ?? (e && e.h0 != null ? norm(e.h0 + 180) : K.spotHdg || 0); };
  function park(ac, s, cold){ ac.ground = true; ac.state = 'PARKED'; ac.x = s.p[0]; ac.y = s.p[1]; if (cold) ac.hdg = spotHdg(s); ac.alt = gElev(ac); ac.ias = ac.gs = ac.vs = 0; ac.h.spot = s.id; ac.h.path = null; ac.freq = 'TWR'; ac.h.rotor = !cold; }
  const opsList = f => Object.keys(K.aprons).filter(a => opOf(a) && f(opOf(a), a));
  function genOut(want = {}){
    const cand = S.acs.filter(o => isHeli(o) && o.h.idle && o.state === 'PARKED' && S.t >= (o.h.readyAt || 0) && (!want.apron || o.h.apron === want.apron) && (want.svc ? o.h.svc === want.svc : o.h.svc !== 'hems'));
    if (!cand.length) return null;
    const ac = cand[Math.floor(Math.random()*cand.length)], op = opOf(ac.h.apron), D = want.dest ? K.dests.find(d => d.n === want.dest) : destFor(ac); if (!want.cs && !visOk(D.n)) return null;
    ac.cs = want.cs || newCs(op); ac.h.idle = false; ac.h.dir = 'OUT'; ac.h.svc = op.svc || 'offshore'; ac.h.dest = D.n; ac.h.route = D.r; PLAN.delete(ac.h); ac.h.rFix = false; ac.h.ifr = false; ac.h.clrAlt = null; ac.h.end = null; ac.h.app = null; ac.h.join = false; ac.h.askOut = false; ac.h.startT = null; ac.h.taxiAsk = false; ac.d = D.n; ac.o = APT.icao; ac.h.rules = null;
    ac.h.pob = want.pob ?? ac.perf.crew + Math.round(rnd(0.45, 1)*ac.perf.pax); ac.reqAt = S.t + (want.in ?? rnd(20, 90)); ac.h.med = want.svc === 'hems'; ac.track = []; ac.sqk = sqkOf(); ac.meSeat = ac.aiSeat = null; ac.aiT = null; ac.h.xok = []; ac.handed = false;
    return ac;
  }
  const destFor = ac => { const L = K.dests.filter(d => (d.svc || 'offshore') === ac.h.svc); const w = L.map(d => d.w || 1); let r = Math.random()*w.reduce((a, b) => a + b, 0); for (let i = 0; i < L.length; i++) if ((r -= w[i]) < 0) return L[i]; return L[0]; };
  // where an inbound is first on your map: `nm` out on its route R from D (or at D, when that is nearer), before the point L[i]
  function inFrom(D, R, far){
    const F = RADAR_REF, L = [{ p: D.p, id: D.n }, ...R.pts.filter(q => dist(...q.p, ...D.p) > 0.1)], nm = Math.min(far, dist(...D.p, ...F) - (K.pads ? 0.1 : 0)); let i = L.length - 1; while (i > 0 && dist(...L[i-1].p, ...F) < nm) i--;
    const B = L[i], A = i ? L[i-1] : L[i]; let k = 0, W = dist(...A.p, ...B.p), hd = brg(...B.p, ...A.p); while (k < W && dist(...plus(B.p, hd, k), ...F) < nm) k += 0.5;
    return { L, i, W, hd, p: W ? plus(B.p, hd, Math.min(k, W)) : B.p };
  }
  function genIn(want = {}){
    if (!want.cs && (!visOk() || rulesNow() === 'IFR' && !ilsOk())) return null;            // they don't leave the rig for a field below minima
    const aps = opsList(o => want.svc ? o.svc === want.svc : (o.svc || 'offshore') !== 'hems').filter(a => (!want.apron || a === want.apron) && freeSpot(a)); if (!aps.length) return null;
    const w = Object.fromEntries(aps.map(a => [a, K.aprons[a].w || Object.values(SPOT).filter(s => s.ap === a).length])), ap = pick(w), op = opOf(ap), s = freeSpot(ap);
    const D = want.dest ? K.dests.find(d => d.n === want.dest) : destFor({ h: { svc: op.svc || 'offshore' } }), t = want.t || pick(op.fleet);
    const ac = mk({ cs: want.cs || newCs(op), t, o: D.n, d: APT.icao, dir: 'IN', apron: ap, spot: s.id, route: D.r, dest: D.n, svc: op.svc || 'offshore' });
    ac.h.pob = want.pob ?? ac.perf.crew + Math.round(rnd(0.35, 1)*ac.perf.pax); ac.h.med = want.svc === 'hems';
    if (K.fuel && (!want.cs || want.far) && !ac.h.med && Math.random() < 0.55) { const q = Object.values(SPOT).filter(x => x.ap === K.fuel && !occSpot(x.id)).sort((a, b) => a.id - b.id)[0]; if (q) { ac.h.spot = q.id; ac.h.fuel = true; } }
    // back along its route from the point nearest the field, far enough out to be seen coming
    const R = route(ac), F = RADAR_REF, { L, i, W, hd, p } = inFrom(D, R, want.nm ?? K.callNM + rnd(3, 9)); ac.x = p[0]; ac.y = p[1]; ac.hdg = norm((W ? hd : brg(...F, ...p)) + 180); ac.alt = R.in; ac.tgtAlt = R.in; ac.ias = ac.perf.cruise; ac.gs = ac.ias; ac.state = 'PRE'; ac.ground = false; ac.freq = 'RAD'; ac.h.wps = L.slice(Math.max(1, i)).map(q => ({ p: q.p, id: q.id })); if (K.pads) ac.h.wps = upTo(ac.h.wps, R); ac.h.rotor = true;
    ac.sqk = sqkOf();
    return ac;
  }
  // pads: an inbound's route in two parts, up to the point where it waits, and in from there
  const waitI = R => R.pts.findIndex(q => q.wait), upTo = (L, R) => { const w = R.pts[waitI(R)], i = w ? L.findIndex(q => q.id === w.id) : -1; return i < 0 ? L : L.slice(0, i + 1); };
  const leftOf = (ac, R) => { const i = R.pts.findIndex(q => q.id === ac.h.ps); if (i >= 0) return R.pts.slice(i + 1); const j = ac.h.wps && ac.h.wps[0] ? R.pts.findIndex(q => q.id === ac.h.wps[0].id) : -1; return R.pts.slice(j >= 0 ? j : ac.h.ps ? waitI(R) + 1 : 0); };
  const ptOf = (q, ac) => ({ ...q, alt: ac.h.lvl ? null : q.alt });
  const padNM = ac => { const E = END[(ac.h.fin && ac.h.fin.end) || ac.h.app || padFor(false)]; return dist(ac.x, ac.y, ...XY(E.c)); };
  // how far out an outbound asks to leave the frequency: short of a destination just outside the zone
  const outNM = ac => { const D = DEST[ac.h.dest]; return K.pads && D ? Math.min(K.joinNM + 2, Math.max(2.4, dist(...D.p, ...RADAR_REF) - 2.2)) : K.joinNM + 2; };
  // ═════════════ flying ═════════════
  function fly(ac, dt){
    const h = ac.h, P = ac.perf, W = windAt(ac.alt); let tgtS = h.spd || P.cruise, trk = null;
    const el = gElev(ac);
    if (h.fin) { h.cv = null; return finalStep(ac, dt); } if (!h.orb) h.oc = null; if (h.orb || h.hdg != null) h.cv = null;
    if (h.hdg != null) { const e = angDiff(ac.hdg, h.hdg), s = h.turn && Math.abs(e) > 3 && SG(e) !== h.turn ? h.turn : SG(e); ac.hdg = norm(ac.hdg + s*Math.min(Math.abs(e) + (SG(e) !== s ? 360 : 0), 4*dt)); if (Math.abs(angDiff(ac.hdg, h.hdg)) < 3) h.turn = 0; }
    else if (h.orb) { h.oc = h.oc || [ac.x, ac.y]; tgtS = Math.min(tgtS, 80); if (dist(ac.x, ac.y, ...h.oc) > 1) h.oback = true; else if (dist(ac.x, ac.y, ...h.oc) < 0.3) h.oback = false; if (h.oback) trk = brg(ac.x, ac.y, ...h.oc); else ac.hdg = norm(ac.hdg + 3*dt); }   // back to where it began when the wind has carried it off
    else if (h.wps && h.wps.length) {
      // the last point is the start of a visual final: once it heads for it, or is near, it flies the curve that rolls out there
      if (h.app && h.rules !== 'IFR' && h.wps.length === 1 && /^final/.test(h.wps[0].id || '')) { const E = END[h.app], r = E.pad ? 0.15 : 0.2; if (!h.cv || h.cv.end !== h.app) { if (Math.abs(angDiff(ac.trk ?? ac.hdg, ac.hdg)) < 60) h.cv = { end: h.app, i: 1, pts: curveTo([ac.x, ac.y], ac.trk ?? ac.hdg, h.wps[0].p, E.crs, r) }; } if (h.cv) { flyCurve(ac, dt, W, el); return; } } else h.cv = null;
      const w = h.wps[0], d = dist(ac.x, ac.y, ...w.p); if (w.spd) tgtS = Math.min(tgtS, w.spd); if (w.alt && !h.lvl) ac.tgtAlt = w.alt;
      if (d < (h.wps.length > 1 ? 0.35 : 0.2)) { h.wps.shift(); h.ps = w.id || h.ps; if (w.then) w.then = null; if (!h.wps.length) wpsDone(ac, w); }
      trk = brg(ac.x, ac.y, ...w.p);
    }
    if (trk != null) { const c = trk*D2R, x = W[0]*Math.cos(c) - W[1]*Math.sin(c), wca = Math.asin(clamp(-x/Math.max(60, ac.ias), -0.7, 0.7))/D2R, e = angDiff(ac.hdg, norm(trk + wca)), r = ac.ias < 60 ? 9 : 4.5; ac.hdg = norm(ac.hdg + clamp(e, -r*dt, r*dt)); }
    move(ac, dt, tgtS, W);
    // level
    const tgt = Math.max(ac.tgtAlt ?? ac.alt, el), dz = tgt - ac.alt, rate = dz > 0 ? P.climb*(ac.ias < 60 ? 0.6 : 1) : P.desc, v = Math.abs(dz) < 5 ? 0 : SG(dz)*Math.min(rate, Math.abs(dz)*6 + 60);
    ac.vs += clamp(v - ac.vs, -400*dt, 400*dt); ac.alt += ac.vs*dt/60; if (Math.abs(tgt - ac.alt) < 8 && Math.abs(ac.vs) < 120) { ac.alt = tgt; ac.vs = 0; }
  }
  function move(ac, dt, tgtS, W){
    ac.ias += clamp(tgtS - ac.ias, -3*dt, 3*dt); const c = ac.hdg*D2R, f = clamp(ac.ias/30, 0, 1), vx = Math.sin(c)*ac.ias + W[0]*f, vy = Math.cos(c)*ac.ias + W[1]*f;
    ac.x += vx*KT*dt; ac.y += vy*KT*dt; ac.gs = Math.hypot(vx, vy); ac.trk = norm(Math.atan2(vx, vy)/D2R);
  }
  // the turn on to a visual final, flown as one curve: turn, straight, turn, ending on the centreline and on its course (the shortest of the four
  // ways with turns of radius r), as points about 15 m apart
  function curveTo(p, c0, q, c1, r){
    const TAU = 2*Math.PI, mod = a => ((a % TAU) + TAU) % TAU, a0 = c0*D2R, a1 = c1*D2R, side = (z, a, s) => [z[0] + s*r*Math.cos(a), z[1] - s*r*Math.sin(a)]; let best = null;   // s: 1 right, -1 left
    for (const s of [1, -1]) for (const t of [1, -1]) {
      const A = side(p, a0, s), B = side(q, a1, t), dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy); let trk = Math.atan2(dx, dy), run = L;
      if (s !== t) { if (L < 2*r) continue; run = Math.sqrt(L*L - 4*r*r); trk += s*Math.asin(2*r/L); }
      let w0 = mod(s*(trk - a0)), w1 = mod(t*(a1 - trk)); if (w0 > TAU - 1e-4) w0 = 0; if (w1 > TAU - 1e-4) w1 = 0; const len = r*(w0 + w1) + run; if (!best || len < best.len) best = { len, s, t, w0, w1, run, A, B, trk }; }
    const step = 15/1852, out = [[...p, a0]], arc = (C, s, a, w) => { const n = Math.ceil(w*r/step); for (let i = 1; i <= n; i++) { const h = a + s*w*i/n; out.push([C[0] - s*r*Math.cos(h), C[1] + s*r*Math.sin(h), h]); } };
    arc(best.A, best.s, a0, best.w0); { const z = out[out.length-1], n = Math.ceil(best.run/step); for (let i = 1; i <= n; i++) out.push([z[0] + Math.sin(best.trk)*best.run*i/n, z[1] + Math.cos(best.trk)*best.run*i/n, best.trk]); } arc(best.B, best.t, best.trk, best.w1);
    return out;
  }
  function flyCurve(ac, dt, W, el){
    const h = ac.h, C = h.cv, w = h.wps[0], P = ac.perf; let togo = 0, at = [ac.x, ac.y]; for (let i = C.i; i < C.pts.length; i += 4) { const q = C.pts[i]; togo += dist(...at, q[0], q[1]); at = [q[0], q[1]]; }
    const want = Math.min(h.spd || 999, w.spd + Math.max(0, togo - 0.05)*80, 90); ac.ias += clamp(want - ac.ias, -3*dt, 3*dt);
    const q0 = C.pts[Math.min(C.i, C.pts.length-1)], c = q0[2], x = W[0]*Math.cos(c) - W[1]*Math.sin(c), al = W[0]*Math.sin(c) + W[1]*Math.cos(c); ac.gs = Math.max(20, Math.sqrt(Math.max(0, ac.ias*ac.ias - x*x)) + al);
    let s = ac.gs*KT*dt; while (s > 0 && C.i < C.pts.length) { const q = C.pts[C.i], L = dist(ac.x, ac.y, q[0], q[1]); if (L <= s) { ac.x = q[0]; ac.y = q[1]; s -= L; C.i++; } else { ac.x += (q[0] - ac.x)/L*s; ac.y += (q[1] - ac.y)/L*s; s = 0; } }
    ac.trk = norm(c/D2R); const e = angDiff(ac.hdg, norm(ac.trk + Math.asin(clamp(-x/Math.max(45, ac.ias), -0.7, 0.7))/D2R)); ac.hdg = norm(ac.hdg + clamp(e, -14*dt, 14*dt));
    const gs = w.alt + togo*1852*Math.tan(5*D2R)*3.281, tgt = h.lvl ? ac.tgtAlt ?? ac.alt : Math.min(ac.alt, Math.max(gs, el)); if (!h.lvl) ac.tgtAlt = Math.round(w.alt); const v = clamp((tgt - ac.alt)/Math.max(dt, 0.01)*60, -1200, 600); ac.vs += clamp(v - ac.vs, -500*dt, 500*dt); ac.alt = Math.max(el + 50, ac.alt + ac.vs*dt/60);
    if (C.i >= C.pts.length) { h.cv = null; h.wps.shift(); h.ps = w.id || h.ps; wpsDone(ac, w); }
  }
  // the end of a list of points: an inbound waits there, circling; an outbound has left
  function wpsDone(ac){ const h = ac.h; if (K.pads && h.dir === 'OUT' && ac.state !== 'MISSED') { h.arr = true; return; } if (h.dir === 'IN' || ac.state === 'MISSED') { h.orb = true; if (h.app) startFinal(ac); } }
  // the approach: visual, a mile or so of final at 6°; the ILS on the main runway, 3° from the final approach fix
  function appWps(ac, end){
    if (END[end].pad) { const E = END[end], el = gElev(ac), Z = route(ac), last = Z.pts[Z.pts.length-1]; return [...leftOf(ac, Z).filter(q => !E.sea || q !== last).map(q => ptOf(q, ac)), ...(E.sea ? [{ p: plus(XY(E.c), K.pads.sea, 0.8), alt: el + 450, spd: 75, id: 'sea ' + padNm(end) }] : []), { p: plus(XY(E.c), norm(E.crs + 180), 0.36), alt: Math.round(el + 230), spd: 58, id: 'final ' + end }]; }
    if (END[end].tlof) { const E = END[end], el = gElev(ac), c = midOf(E), back = norm(E.crs + 180), far = (K.ends[end] || {}).final || 0.7, off = angDiff(back, brg(...c, ac.x, ac.y)), s = SG(off), out = [];
      if (Math.abs(off) > 55) out.push({ p: plus(plus(c, back, far + 0.45), norm(E.crs - 90*s), 0.75), alt: el + 750, id: 'base ' + E.tlof });
      out.push({ p: plus(c, back, far), alt: Math.round(el + far*6076*Math.tan(6*D2R)), spd: 80, id: 'final ' + E.tlof }); return out; }
    const E = END[end], ifr = ac.h.rules === 'IFR', el = gElev(ac), back = norm(E.crs + 180), td = E.at(E.thr + (E.main ? 250 : 25)), far = ifr ? K.ils.faf : 1.5;
    const F0 = plus(td, back, far), alt = ifr ? K.ils.alt : Math.round((el + 750)/100)*100, me = brg(...td, ac.x, ac.y), off = angDiff(back, me), out = [];
    // from the wrong side: round by an abeam and a base point, not through the runway
    if (ifr ? Math.abs(off) > 35 : Math.abs(off) > 60) { const s = SG(off), w = ifr ? 3 : 1.2; if (Math.abs(off) > 120) out.push({ p: plus(td, norm(E.crs + 90*(-s)), w*1.1), alt: ifr ? null : el + 1000 }); out.push({ p: plus(plus(td, back, far + (ifr ? 1.5 : 0.2)), norm(E.crs - 90*s), w), alt: ifr ? alt : el + 1000 }); }
    out.push({ p: F0, alt, spd: ifr ? 120 : 90, id: ifr ? `${APT.appShort} ${end}` : `final ${end}` });
    return out;
  }
  function startFinal(ac){ const h = ac.h; h.fin = { end: h.app, d: 99 }; h.orb = false; h.hdg = null; h.wps = []; ac.state = 'FINAL'; }
  const tdOf = E => E.pad || E.tlof ? E.len/2 : E.thr + (E.main ? 250 : 25);
  // where it stops after landing, metres from the end: short of the main runway when its way out is before it
  function landRun(ac, end){ const L = landingExit(ac, end); return L ? L.m : 0; }
  function landingExit(ac, end){
    const h = ac.h, E = END[end]; if (h.lx && h.lx.end === end && h.lx.spot === h.spot) return h.lx;
    const td = tdOf(E), sp = SPOT[h.spot], r = RW[E.id]; if (!sp) return null; let best = null;
    if (E.pad) { const R = hroute(E.pad, sp.node); return R && (h.lx = { c: 0, m: td, id: E.pad, end, spot: h.spot, R }); }
    if (E.tlof) { const R = hroute(E.node, sp.node); return R && (h.lx = { c: 0, m: td, id: E.node, end, spot: h.spot, R }); }
    for (const id in node) { const q = node[id].m; if (Math.abs(E.off(q)) > 4) continue; const m = E.m(q); if (m < -5 || m > E.len + 5) continue; if (!adj[id].some(e => !e.nm.startsWith('RWY'))) continue;
      const R = hroute(id, sp.node, { rwy: [] }); if (!R || !R.edges.length) continue;
      const x = E.xm != null && (m > E.xm - 25) !== (td > E.xm - 25), P = hpath(R, q, [E.id]), c = R.cost*0.5 + Math.abs(m - td - 40) + (m < td ? E.main ? 4000 : 25 : 0) + (x ? 220 : 0) + P.stops.length*500 + (E.main && m < td + 120 ? 300 : 0);
      if (!best || c < best.c) best = { c, m, id, end, spot: h.spot, R }; }
    if (!best && E.id !== K.main) { const id = Object.keys(node).filter(i => Math.abs(E.off(node[i].m)) < 60 && E.m(node[i].m) > -60 && E.m(node[i].m) < E.len + 60 && hroute(i, sp.node)).sort((a, b) => seg(node[a].m, r.a) - seg(node[b].m, r.a))[0]; if (id) best = { c: 0, m: clamp(E.m(node[id].m), 20, E.len - 10), id, end, spot: h.spot, R: hroute(id, sp.node) }; }
    return h.lx = best;
  }
  function finalStep(ac, dt){
    const h = ac.h, E = END[h.fin.end], el = gElev(ac), ifr = h.rules === 'IFR', td = tdOf(E), m = toM([ac.x, ac.y]), a = td - E.m(m), d = Math.max(0, a)/1852, off = E.off(m); h.fin.d = d;
    const gp = ifr ? 3 : 6, prof = d > 3 ? 120 : d > 1.2 ? (ifr ? 110 : 90) : d > 0.5 ? 75 : d > (E.pad ? 0.14 : 0.2) ? 50 : d > 0.06 ? 28 : 12, W = windAt(ac.alt);
    // steers down the centreline
    const want = norm(E.crs + clamp(off*(d > 1 ? 0.12 : 0.35), -40, 40)), c = want*D2R, x = W[0]*Math.cos(c) - W[1]*Math.sin(c), wca = Math.asin(clamp(-x/Math.max(45, ac.ias), -0.7, 0.7))/D2R;
    ac.hdg = norm(ac.hdg + clamp(angDiff(ac.hdg, norm(want + (ac.ias > 40 ? wca : 0))), -10*dt, 10*dt));
    ac.ias += clamp(Math.min(h.spd && d > 2 ? h.spd : 999, prof) - ac.ias, -4*dt, 3*dt);
    if (d < 0.15) { const k = Math.min(1, dt*1.2), p = E.at(E.m(m), 0), q = 1 - k*0.5; ac.x = p[0] + (ac.x - p[0])*q; ac.y = p[1] + (ac.y - p[1])*q; }   // hover-steered the last bit
    const v = ac.ias*KT*dt, cc = ac.hdg*D2R, w = clamp(ac.ias/60, 0, 1); ac.x += Math.sin(cc)*v + W[0]*w*KT*dt; ac.y += Math.cos(cc)*v + W[1]*w*KT*dt; ac.gs = Math.max(6, ac.ias - (W[0]*-Math.sin(cc) + W[1]*-Math.cos(cc))*w); ac.trk = E.crs;
    const gs = el + d*1852*Math.tan(gp*D2R)*3.281, z = Math.min(ac.alt, Math.max(gs, el)); ac.vs = (z - ac.alt)/Math.max(dt, 0.01)*60; if (ac.vs < -1500) ac.vs = -1500; ac.alt = Math.max(el, ac.alt + ac.vs*dt/60);
    // calls
    if (ac.freq === 'TWR' && !ac.ctl && !h.askLand && d < (ifr ? 4.5 : 1.3)) { h.askLand = true; ac.need = 'Request landing clearance'; pilot(ac, `${ifr ? `established ${APT.appShort} runway ${E.nm}, ${Math.max(1, Math.round(d))} miles` : `final ${RN(E.nm)}`}`); }
    if (!ac.ctl && d < 0.3 && ac.freq !== 'TWR' && !h.late) { h.late = true; ac.need = 'Request landing clearance'; }
    // no clearance, or the runway not clear: round again
    const use = depConflict(E.id, ac) || (E.tlof && onTlof(E, ac)) || (E.pad && padHeld(E, ac)), lx = landingExit(ac, h.fin.end), mu = mainUse(E, lx && lx.m), fw = mu && S.acs.find(o => fwOnMain(o) && !(E.xm != null && passed(o, E)));
    if (d < 0.12 && ac.alt > el + 15 && (!ac.ctl || use || fw)) { goAround(ac, !ac.ctl ? 'no landing clearance' : `${(use || fw).cs} ${E.pad && !(use || fw).h.on ? 'at' : 'on'} the ${E.pad || E.tlof ? 'pad' : 'runway'}`); return; }
    if (ifr && d < 0.7 && !ilsOk() && !h.dh) { h.dh = true; goAround(ac, 'nothing seen at the decision height'); return; }
    if (d < 0.35) markMain(ac, E, true, lx ? lx.m : null);
    if (a <= 8 || (d < 0.02 && ac.alt <= el + 3)) {   // down
      ac.ground = true; ac.alt = el; ac.vs = 0; ac.state = 'ROLLOUT'; ac.h.on = E.id; h.end = h.fin.end; h.fin = null; h.app = null; ac.h.tdT = S.t; HELI.stat.in++; ac.ias = 0;
      const ex = lx || { m: td + 40, id: null }; h.lxUse = ex; const pts = [E.at(clamp(ex.m, 5, E.len - 5))]; setPath(ac, pts, 'ROLL');
      SC(ac).landed++; SC(ac).pts += 20; heliEvent('landed', ac); if (E.main) { ac.onRwy = true; ac.rwyId = K.mainId; }
    }
  }
  const passed = (o, E) => { if (E.xm == null) return false; const M = END[RW[K.main].lo], xm = M.m([E.a[0] + E.u[0]*E.xm, E.a[1] + E.u[1]*E.xm]), m = M.m(toM([o.x, o.y])), dir = Math.abs(angDiff(o.hdg, M.crs)) < 90 ? 1 : -1; return (m - xm)*dir > 60 || (['LINEUP', 'LINEDUP'].includes(o.state) && !o.cto); };
  // it counts as on the main runway from just before the crossing to just past it (or all along, on the main one itself)
  function markMain(ac, E, landing, exitM){
    const m = E.m(toM([ac.x, ac.y])), el = gElev(ac); let on = false;
    if (E.main) on = Math.abs(E.off(toM([ac.x, ac.y]))) < 60 && m > -150 && ac.alt < el + 250;
    else if (E.xm != null && ac.alt < el + 350 && mainUse(E, landing ? exitM ?? null : null)) on = m > E.xm - 130 && m < E.xm + 60;
    ac.onRwy = on; if (on) ac.rwyId = K.mainId;
  }
  function goAround(ac, why){
    if (END[ac.h.fin.end].pad) {   // turns towards the sea before the pad, and back round to where it waits
      const h = ac.h, R = route(ac), w = R.pts[waitI(R)]; SC(ac).ga++; SC(ac).pts -= 10; Object.assign(h, { fin: null, app: null, askLand: false, late: false, on: null, lvl: false, spd: null, orb: false, hdg: null, askTwr: false, ps: w.id }); ac.ctl = false; ac.state = 'MISSED'; ac.tgtAlt = R.in; ac.freq = 'RAD';
      h.wps = [...K.goAround(PAD.dir), { ...w, alt: null }]; pilot(ac, `going around, ${why}`); heliEvent('ga', ac); ac.need = 'Request approach'; return; }
    const h = ac.h, E = END[h.fin.end]; SC(ac).ga++; SC(ac).pts -= 10; h.fin = null; h.app = null; h.dh = false; h.askLand = false; h.late = false; ac.ctl = false; ac.onRwy = false; h.on = null; ac.state = 'MISSED'; ac.tgtAlt = Math.round((gElev(ac) + 1000)/100)*100; h.lvl = false; h.spd = null; ac.need = null;
    const g = h.rules === 'IFR' ? plus(plus(E.at(0), E.crs, 5), norm(E.crs + 90*SG(angDiff(E.crs, brg(...E.at(0), ...route(ac).gate)))), 4) : holdPoint(ac);
    if (h.rules === 'IFR') ac.tgtAlt = K.ils.miss || K.ils.alt; h.wps = [{ p: plus(E.at(0), E.crs, h.rules === 'IFR' ? 4 : 0.9) }, { p: g }]; pilot(ac, `going around, ${why}`); heliEvent('ga', ac); ac.need = 'Request approach'; ac.freq = 'RAD';
  }
  const holdPoint = ac => { const g = route(ac).gate, R = RADAR_REF; return plus(R, brg(...R, ...g), Math.min(3.5, dist(...R, ...g))); };
  // ═════════════ on the ground ═════════════
  // a junction mapped with legs too short for a curve still leaves a tight corner: the route is re-spaced every 1.5 m and each point eased to the
  // middle of the 6 m of route either side (less towards its ends and its stops, which don't move)
  function easeTurns(R, stops){
    const P = R.pts, M = 1/1852;
    const Q = [P[0]], fix = [0], at = [0]; for (let i = 1; i < P.length; i++) { const a = P[i-1], b = P[i], n = Math.max(1, Math.ceil(dist(...a, ...b)/(1.5*M))); for (let k = 1; k <= n; k++) Q.push([a[0] + (b[0] - a[0])*k/n, a[1] + (b[1] - a[1])*k/n]); at.push(Q.length - 1); if (stops.has(i) || i === P.length - 1) fix.push(Q.length - 1); }
    let f = 0; R.pts = Q; for (let pass = 0; pass < 2; pass++) { f = 0; R.pts = R.pts.map((q, i, L) => { while (fix[f + 1] < i) f++; const w = Math.min(4, i - fix[f], (fix[f + 1] ?? i) - i); if (w < 1) return q; let x = 0, y = 0; for (let k = i - w; k <= i + w; k++) { x += L[k][0]; y += L[k][1]; } return [x/(2*w + 1), y/(2*w + 1)]; }); }
    R.at = R.at.map(k => at[k]); }
  // the route, its corners rounded as the painted lines are (roundPts); the places it stops at stay exactly where they are
  function setPath(ac, pts, kind, stops, done){ const st = stops || [], R = roundPts([[ac.x, ac.y], ...pts], BEND, 1852, i => st.some(s => s.i === i - 1));
    if (kind === 'TAXI' || kind === 'VAC') easeTurns(R, new Set(st.map(s => R.at[s.i + 1])));
    ac.h.path = { pts: R.pts.slice(1), kind, stops: st.map(s => ({ ...s, i: R.at[s.i + 1] - 1 })), i: 0, done: done || null }; }
  // ground taxi (TAXI, a helicopter on wheels) or air taxi, a few feet up (ATX; the ones on skids always)
  const airTx = ac => !ac.perf.wheels || !!ac.h.atx, taxiKt = ac => (airTx(ac) ? 20 : 14);
  function roll(ac, dt){
    const h = ac.h, P = h.path; if (!P) { ac.gs = 0; return; }
    let v = P.kind === 'ROLL' ? 25 : P.kind === 'LINE' ? 10 : taxiKt(ac);
    // how far to the next stop (a runway to cross) or the end
    let D = 0, at = [ac.x, ac.y], stop = null; const st = P.stops.find(s => !h.xok.includes(s.rid));
    for (let i = 0; i < P.pts.length; i++) { D += dist(...at, ...P.pts[i])*1852; at = P.pts[i]; if (st && P.i + i >= st.i) { stop = st; break; } }
    v = Math.min(v, D < 0.8 ? 0 : 2.5 + D*0.33);
    if (stop && D < 1.5) { v = 0; if (h.hs !== stop.rid) { h.hs = stop.rid; ac.hsAt = stop.rid === K.main ? K.mainId : stop.rid; ac.need = `Holding short ${rwLabel(stop.rid)}`; pilot(ac, `holding short of runway ${rwLabel(stop.rid)}`); } }
    if (ac.held) v = 0;
    const b = v > 0 && P.kind === 'TAXI' ? blocked(ac) : null; if (b) { v = 0; h.wait = b.cs; h.waitS = (h.waitS || 0) + dt; if (h.waitS > 45 && (b.gs || 0) < 1) { h.ghost = { cs: b.cs, until: S.t + 40 }; h.waitS = 0; log('plt', `${ac.cs}, ${airTx(ac) ? 'air taxiing' : 'manoeuvring'} around ${b.cs}`, ac.cs, ac); } } else { h.wait = null; h.waitS = 0; }
    ac.gs += clamp(v - ac.gs, -4*dt, 2*dt); if (v === 0 && ac.gs < 0.6) ac.gs = 0;
    // on the main runway while it crosses
    if (P.kind === 'TAXI') { const m = toM([ac.x, ac.y]), on = onStrip(RW[K.main], m, 12); if (on && !ac.onRwy) { ac.onRwy = true; ac.rwyId = K.mainId; } else if (!on && ac.onRwy) { ac.onRwy = false; h.xok = h.xok.filter(x => x !== K.main); } }
    let s = ac.gs*KT*dt; while (s > 0 && P.pts.length) { const q = P.pts[0], L = dist(ac.x, ac.y, ...q); if (L > 1e-7) { const t = brg(ac.x, ac.y, ...q), e = angDiff(ac.hdg, t); ac.hdg = norm(ac.hdg + clamp(e, -45*dt, 45*dt)); }
      if (L <= s) { ac.x = q[0]; ac.y = q[1]; s -= L; P.pts.shift(); P.i++; } else { ac.x += (q[0] - ac.x)/L*s; ac.y += (q[1] - ac.y)/L*s; s = 0; } }
    if (P.pts.length === 1 && dist(ac.x, ac.y, ...P.pts[0])*1852 < 0.9) { P.pts.shift(); }
    if (!P.pts.length) { h.path = null; ac.gs = 0; h.hs = null; ac.hsAt = null; const f = P.done; if (P.kind === 'ROLL') landedStop(ac); else if (f === 'HOLD') atHold(ac); else if (f === 'SPOT') atSpot(ac); else if (f === 'LINE') { ac.state = 'LINEDUP'; if (!ac.cto) { ac.need = 'Lined up'; } } }
  }
  // traffic in the next 45 m of its route
  function blocked(ac){
    const P = ac.h.path, half = spanOf(ac)/2; let at = [ac.x, ac.y], L = 0; const pr = [];
    for (const p of P.pts) { const d = dist(...at, ...p)*1852, n = Math.max(1, Math.ceil(d/8)); for (let k = 1; k <= n && L < 48; k++) { pr.push([at[0] + (p[0]-at[0])*k/n, at[1] + (p[1]-at[1])*k/n]); L += d/n; } at = p; if (L >= 48) break; }
    for (const o of S.acs) {
      if (o === ac || !o.ground || o.state === 'PRE') continue; const dd = dist(ac.x, ac.y, o.x, o.y)*1852; if (dd > 95) continue;
      if (ac.h.ghost && ac.h.ghost.cs === o.cs && S.t < ac.h.ghost.until) continue;
      const parked = o.state === 'PARKED' || o.state === 'ONSTAND', lim = parked ? 9 : half + spanOf(o)/2 + (isHeli(o) ? 2 : 6);
      if (!pr.some(q => dist(...q, o.x, o.y)*1852 < lim)) continue;
      if (parked) { if (dist(ac.x, ac.y, o.x, o.y)*1852 < lim) continue; return o; }
      const now = dist(ac.x, ac.y, ...(pr[0] || [ac.x, ac.y])); if (dd < 1 || (dd < lim && Math.abs(angDiff(ac.hdg, brg(ac.x, ac.y, o.x, o.y))) > 75)) continue;
      if (isHeli(o) && o.h.wait === ac.cs && ac.cs < o.cs) continue;   // each waiting for the other: the first by name goes
      return o;
    }
    return null;
  }
  function landedStop(ac){   // stopped on the runway: asks for its way in, and clears it at once by the exit it chose
    const h = ac.h, E = END[h.end], ex = h.lxUse, R = ex && ex.R || (SPOT[h.spot] && hroute(nearNode(ac), SPOT[h.spot].node, { rwy: [E.id] })); ac.ctl = false;
    if (!R) {   // its spot has gone, or there is no way to it: another on its apron, or it is towed off
      const s = Object.values(SPOT).find(s => s.ap === h.apron && !occSpot(s.id) && hroute(nearNode(ac), s.node)); if (s && !h.respot) { h.respot = true; h.spot = s.id; h.lx = null; h.lxUse = null; landedStop(ac); return; }
      h.on = null; ac.onRwy = false; h.gone = true; sys(`${ac.cs} was towed clear of the runway: it has no parking.`, true); return; }
    const P = hpath(R, toM([ac.x, ac.y]), [E.id]); let k = P.m.findIndex((q, i) => i > 0 && !onStrip(RW[E.id], q, E.main ? 45 : 20));
    if (k < 0) k = P.m.length - 1; const hi = R.edges.findIndex(e => holdAt[e.to] && holdAt[e.to].guard); if (hi >= 0) { const q = holdAt[R.edges[hi].to].m, j = P.m.findIndex(z => seg(z, q) < 0.5); if (j > 0 && !P.stops.some(s => s.i < j) && !onStrip(RW[E.id], q, 5)) k = Math.max(j, 1); }
    // off the main runway, the helicopter runways beside it are part of its way clear (nothing uses them while it is on the main one)
    if (E.main) for (const s of P.stops) if (s.i <= k && (K.ends[RW[s.rid].lo] || {}).withMain) h.xok.push(s.rid);
    ac.state = 'VACATING'; h.rest = P; h.restI = k; h.hdist = 0; setPath(ac, P.m.slice(1, k + 1).map(XY), 'VAC', P.stops.filter(s => s.i < k).map(s => ({ ...s, i: Math.max(0, s.i - 1) })), 'CLEAR');
  }
  function clearOf(ac){ const h = ac.h; h.on = null; if (END[h.end].pad) { ac.state = 'VACATED'; ac.need = 'Request taxi'; pilot(ac, `clear of ${RN(h.end)}, request air taxi to ${apronWord(ac)}`); return; } ac.onRwy = false; ac.state = 'VACATED'; ac.need = 'Request taxi'; const hp = Object.values(HOLD).find(x => seg(x.m, toM([ac.x, ac.y])) < 14); pilot(ac, `${RN(h.end)} vacated${hp && !END[h.end].tlof ? ' at ' + hp.nm : ''}, request taxi to ${apronWord(ac)}`); }
  const apronWord = ac => { const a = K.aprons[ac.h.apron]; return K.pads ? `stand ${ac.h.spot}` : a ? `the ${a.name} apron, ${ac.h.spot}` : ac.h.spot; };
  function atHold(ac){ ac.state = 'HOLDPT'; ac.need = 'Ready for departure'; pilot(ac, K.pads ? `holding ${HN(ac.hp)}, ready for departure` : `holding point ${ac.hp}, ${RN(ac.h.end)}, ready for departure`); ac.h.readyT = S.t; if (ac.cto || ac.luq) lineUp(ac); }
  function atSpot(ac){
    const h = ac.h; ac.state = 'ONSPOT'; ac.need = null; ac.taxiIn = false; h.shut = S.t + rnd(60, 150); SC(ac).pts += 5; if (h.fuel) { h.fuelT = S.t + rnd(5, 9)*60; heliEvent('spot', ac); return; } h.dir = null; h.idle = true; h.readyAt = S.t + rnd(...(K.turn || [18, 45]))*60; ac.freq = 'TWR'; heliEvent('spot', ac);
  }
  // from the holding point on to the runway, facing the take-off direction
  function lineUp(ac){
    if (END[ac.h.end].pad) { const h = ac.h, E = END[h.end], R = hroute(HOLD[ac.hp].id, E.pad); ac.state = 'LINEUP'; ac.need = null; h.on = E.id; ac.luq = false; setPath(ac, hpath(R, toM([ac.x, ac.y])).m.slice(1).map(XY), 'LINE', [], 'LINE'); return; }
    const h = ac.h, E = END[h.end], hp = HOLD[ac.hp], ids = Object.keys(node).filter(i => Math.abs(E.off(node[i].m)) < 4 && E.m(node[i].m) > -8 && E.m(node[i].m) < E.len*0.8); let best = null;
    for (const i of ids) { const R = hroute(hp.id, i); if (R && R.edges.length && R.edges.every(e => !holdAt[e.to] || !holdAt[e.to].guard || e === R.edges[0] || R.cost < 260) && (!best || R.cost + E.m(node[i].m)*0.4 < best.c)) best = { c: R.cost + E.m(node[i].m)*0.4, R, m: E.m(node[i].m) }; }
    // by the lines from the holding point, however far along the runway that is; with none, straight on abeam, never across the grass to the start
    const near = best && best.R.cost < 420, m0 = near ? best.m : clamp(E.m(toM([ac.x, ac.y])), 12, E.len*0.8), pts = near ? hpath(best.R, toM([ac.x, ac.y])).m.slice(1).map(XY) : [E.at(m0)];
    if (E.tlof) { if (!pts.length || dist(...pts[pts.length-1], ...midOf(E))*1852 > 1) pts.push(midOf(E)); } else pts.push(E.at(clamp(m0 + 14, 14, E.len - 20))); ac.state = 'LINEUP'; ac.need = null; h.on = E.id; setPath(ac, pts, 'LINE', [], 'LINE'); ac.luq = false; if (E.main) { ac.onRwy = true; ac.rwyId = K.mainId; }
  }
  function takeoff(ac, dt){   // lifts to the hover, then noses over and climbs out along the runway
    const h = ac.h, E = END[h.end], el = gElev(ac); ac.state = 'TAKEOFF'; h.toT = (h.toT || 0) + dt; ac.hdg = norm(ac.hdg + clamp(angDiff(ac.hdg, E.crs), -12*dt, 12*dt));
    if (h.toT < 5) { ac.alt = el + Math.min(8, h.toT*2); return; }
    ac.ground = false; ac.ias = Math.max(ac.ias, 4);
    const W = windAt(ac.alt); ac.ias += 4.2*dt; const v = ac.ias, c = E.crs*D2R, hw = clamp(ac.ias/60, 0, 1)*0.6; ac.x += (Math.sin(c)*v + W[0]*hw*Math.abs(Math.sin(c)))*KT*dt; ac.y += (Math.cos(c)*v + W[1]*hw*Math.abs(Math.cos(c)))*KT*dt; ac.gs = v; ac.trk = E.crs;
    ac.vs = v < 35 ? 60 : v < 55 ? 500 : ac.perf.climb; ac.alt += ac.vs*dt/60; markMain(ac, E, false);
    if (ac.alt > el + (E.pad ? 180 : 250) && E.m(toM([ac.x, ac.y])) > Math.max(E.pad ? 250 : 150, (E.xm ?? -999) + 70)) airborne(ac);
  }
  function airborne(ac){
    const h = ac.h, E = END[h.end], R = route(ac); ac.state = 'CLIMB'; h.on = null; ac.onRwy = false; h.toT = 0; ac.cto = false; ac.tgtAlt = h.clrAlt || R.out; ac.freq = 'TWR'; HELI.stat.out++;
    const p1 = plus([ac.x, ac.y], E.crs, h.rules === 'IFR' ? 1.8 : E.pad ? 0.1 : E.tlof ? 0.25 : 0.5), D = DEST[h.dest]; h.rFix = true; h.wps = [{ p: p1 }, ...R.pts.slice(E.sea ? 1 : 0).map(q => ({ ...q }))]; if (D && !R.pts.some(q => q.id === D.n)) h.wps.push({ p: D.p, id: D.n });
    SC(ac).pts += 10; heliEvent('airborne', ac);
  }
  const heliEvent = (k, ac) => { HELI.log.push([S.t, k, ac.cs]); if (HELI.log.length > 400) HELI.log.shift(); emit('heli-' + k, ac); };
  // ═════════════ each step ═════════════
  function heliGround(ac, dt){
    const h = ac.h;
    if (ac.state === 'PARKED') {
      if (h.dir !== 'OUT') { h.rotor = false; return; }
      if (!ac.need && !ac.clrd && S.t >= ac.reqAt && toOk() && visOk(h.dest)) { h.rules = h.rules || rulesNow(); ac.need = 'Request clearance'; h.end = null;
        pilot(ac, `${K.oneFreq ? K.unit[0] : APT.gnd ? APT.gnd[0] : APT.tower[0]}, ${ac.cs}, ${ac.perf.name}, ${apronWord(ac)}, information ${phonetic(S.atis)}, ${h.pob} on board, ${h.med ? 'air ambulance, priority, ' : ''}${h.rules === 'IFR' ? 'IFR' : h.rules === 'SVFR' ? 'special VFR' : 'VFR'} to ${h.svc === 'offshore' ? 'the ' + h.dest : h.dest}, request clearance`); }
      if (ac.clrd && !h.startT) { h.startT = S.t + rnd(h.med ? 20 : 60, h.med ? 40 : 140); }
      if (h.startT && S.t > h.startT - 45) h.rotor = true;
      if (h.startT && S.t >= h.startT && !ac.need && !h.taxiAsk) { h.taxiAsk = true; ac.need = 'Ready to taxi'; pilot(ac, `rotors running, ${ac.perf.wheels ? 'ready to taxi' : 'ready to air taxi'}`); }
      return;
    }
    if ((K.pads || (SPOT[h.spot] || {}).h != null) && ['ONSPOT', 'PARKED'].includes(ac.state) && h.rotor) { const e = angDiff(ac.hdg, spotHdg(SPOT[h.spot])); if (h.dir !== 'OUT' && Math.abs(e) > 1) ac.hdg = norm(ac.hdg + clamp(e, -20*dt, 20*dt)); }
    // refuelled: on to its own stand, along the main taxilane
    if (ac.state === 'ONSPOT' && h.fuel) { if (S.t < h.fuelT) return; const s = freeSpot(h.apron); if (!s) { h.fuelT = S.t + 60; return; } h.spot = s.id; h.fuel = false; h.repo = true; h.dir = 'IN'; h.rotor = true; ac.state = 'VACATED'; ac.need = 'Request taxi'; pilot(ac, `refuelling complete, request air taxi to stand ${s.id}`); return; }
    if (ac.state === 'ONSPOT') { h.repo = false; if (S.t > h.shut) { ac.state = 'PARKED'; h.rotor = false; ac.reqAt = Infinity; ac.clrd = false; h.startT = null; h.taxiAsk = false; ac.cto = ac.ctl = false; } return; }
    if (ac.state === 'LINEDUP' || (ac.state === 'TAKEOFF')) { if (ac.state === 'LINEDUP' && ac.cto) { ac.need = null; h.toT = 0; } if (ac.cto) return takeoff(ac, dt); }
    if (h.path) { roll(ac, dt); if (!h.path && ac.state === 'VACATING') clearOf(ac); }
    else ac.gs = 0;
  }
  function heliAir(ac, dt){
    const h = ac.h, F = RADAR_REF; if (ac.state === 'TAKEOFF') return takeoff(ac, dt);
    if (K.tlof) crossStep(ac); fly(ac, dt); if (ac.ground) return; const d = dist(ac.x, ac.y, ...F), R = route(ac);
    // the weather has closed in on a flight that is still VFR: it needs the instrument approach
    if (h.dir === 'IN' && h.rules && h.rules !== 'IFR' && rulesNow() === 'IFR' && !h.fin && d > 3) { h.rules = 'IFR'; h.app = null; h.orb = !h.wps || !h.wps.length; ac.tgtAlt = K.ils.alt; if (ac.state !== 'PRE' && ac.freq !== 'TWR') { ac.need = 'Request approach'; pilot(ac, `unable to continue visually, request ${APT.appShort} approach runway ${S.rwy}`); } }
    if (K.noIfr && h.dir === 'IN' && ac.state !== 'PRE' && !h.fin) { h.lowS = visOk(h.dest) ? 0 : (h.lowS || 0) + dt; if (h.lowS > 300) divert(ac); }
    if (h.dir === 'IN' && h.rules === 'IFR' && ac.state !== 'PRE' && !h.fin) { h.lowS = ilsOk() ? 0 : (h.lowS || 0) + dt; if (h.lowS > 900) divert(ac); }
    if (h.dir === 'OUT') {
      if (h.arr) { if (!ac.handed) { SC(ac).pts -= 15; if (!aiOwns(ac)) sys(`${ac.cs} reached ${h.dest} without being transferred to ${R.next[0]} (−15).`, true); } gone(ac); return; }
      if (K.oneFreq && ac.freq === 'TWR' && !ac.need && d > 1.6) ac.freq = 'RAD';
      if (!K.oneFreq && ac.freq === 'TWR' && !ac.need && (d > 2 || ac.alt > gElev(ac) + 800)) { ac.need = 'Request transfer'; pilot(ac, `passing ${Math.round(ac.alt/100)*100} feet, ${R.name}`); }
      if (ac.freq === 'RAD' && !ac.need && !ac.handed && d > outNM(ac) && !h.askOut) { h.askOut = true; ac.need = 'Request transfer'; pilot(ac, `${R.name}, ${Math.round(d)} miles, ${levelNow(ac)}, request frequency change`); }
      if (!ac.handed && d > K.joinNM + 14) { SC(ac).pts -= 15; if (!aiOwns(ac)) sys(`${ac.cs} left your area without being transferred to ${R.next[0]} (−15).`, true); gone(ac); }
      if (ac.handed && (S.t - h.hoT > 240 || d > K.callNM + 6)) gone(ac);
      return;
    }
    if (ac.state === 'PRE') { if (d <= K.callNM && (!h.lift || S.t - h.T0 > 40) || S.t - h.T0 > 1500) { ac.state = 'INBOUND'; h.rules = rulesNow(); ac.need = 'Request joining'; h.callT = S.t; pilot(ac, `${K.unit[0]}, ${ac.cs}, ${ac.perf.name}, ${h.med ? 'air ambulance, priority, ' : ''}inbound from ${h.svc === 'offshore' ? 'the ' : ''}${h.dest}, ${Math.round(d)} miles ${compass(brg(...F, ac.x, ac.y))}, ${levelNow(ac)}, ${h.pob} on board, information ${phonetic(S.atis)}, request ${h.rules === 'IFR' ? APT.appShort + ' approach' : 'joining clearance'}`); } return; }
    // outside controlled airspace until it has its clearance: it circles at the boundary
    if (!h.join && d < K.joinNM && !h.orb) { h.orb = true; HELI.stat.hold++; if (!aiOwns(ac)) { SC(ac).pts -= 5; sys(`${ac.cs} has reached the zone boundary without a joining clearance and is holding outside (−5).`, true); } }
    if (h.join && !h.app && !h.askApp && ac.state !== 'MISSED' && d < (h.rules === 'IFR' ? 16 : 7.5) && !ac.need) { h.askApp = true; ac.need = 'Request approach'; pilot(ac, h.rules === 'IFR' ? `${Math.round(d)} miles, request ${APT.appShort} approach runway ${S.rwy}` : `field in sight, request approach`); }
    if (h.app && END[h.app].pad && !ac.ctl && !h.askLand && padNM(ac) < 1.3) { h.askLand = true; ac.need = 'Request landing clearance'; pilot(ac, `${padNM(ac).toFixed(1)} miles, ${RN(h.app)} in sight`); }
    if (h.app && !h.fin && !ac.need && ac.freq === 'RAD' && ((h.wps || []).length <= 1 || END[h.app].tlof) && !h.askTwr) { h.askTwr = true; ac.need = 'Transfer to Tower'; pilot(ac, h.rules === 'IFR' ? `localiser established runway ${h.app}` : `${RN(h.app)} in sight`); }
    if (h.fin && !h.askTwr && ac.freq === 'RAD' && !ac.need) { h.askTwr = true; ac.need = 'Transfer to Tower'; }
    if (h.med && ac.state === 'INBOUND' && !h.join && S.t - h.callT > 120 && !h.medLate) { h.medLate = true; if (!aiOwns(ac)) { SC(ac).pts -= 10; sys(`${ac.cs} is an air ambulance on a priority flight: it has waited more than two minutes (−10).`, true); } }
  }
  // below the ILS minima for a quarter of an hour: it has the fuel to go somewhere else, and does
  const altOf = h => K.alternate || DEST[h.dest], divR = h => { const D = altOf(h), alt = K.ils ? K.ils.alt : 1000; return { id: 'DIV', name: 'diverting to ' + D.n, say: 'direct', pts: [{ p: D.p, id: D.n }], gate: D.p, out: alt, in: alt, next: D.next || K.unit, lines: [] }; };
  function divert(ac, by){ const h = ac.h, D = altOf(h); if (!D || h.dir !== 'IN' || h.fin) return false; h.dir = 'OUT'; h.divd = true; h.dest = D.n; ac.d = D.n; PLAN.set(h, divR(h)); h.rFix = true;
    h.app = null; h.orb = false; h.hdg = null; h.wps = [{ p: D.p, id: D.n }]; ac.tgtAlt = K.ils ? K.ils.miss || K.ils.alt : 1000; ac.state = 'CLIMB'; ac.freq = 'RAD'; h.askOut = true; ac.ctl = false; if (by) roger(ac, `cleared direct ${D.n}, climb to altitude ${ac.tgtAlt.toLocaleString('en-GB')} feet`); else pilot(ac, `weather is below our minima, diverting to ${D.n}`); ac.need = 'Request transfer'; return true; }
  const compass = b => ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(norm(b)/45) % 8];
  const levelNow = ac => `${(Math.round(ac.alt/100)*100).toLocaleString('en-GB')} feet`;
  function gone(ac){ ac.h.gone = true; const g = onward(ac); if (g && (S.trk === ac || S.sel === ac)) S.trk = g;
    if (S.sel === ac) S.sel = null; if (ac.handed) { (ac.h.hoBy || S.score).departed++; (ac.h.hoBy || S.score).pts += 20; } }
  // ═════════════ beyond your area: on to where it is going, down on the deck, and back ═════════════
  // A helicopter that leaves the frequency isn't taken off the map: it flies on along its route as an en-route flight (yellow, like the
  // aeroplanes beyond radar cover: far.js), lands on the installation or heliport, turns round there and flies back, and becomes an inbound
  // again where it is due to call. Each is an entry in FAR.list with `heli: true` and a phase:
  //   OUT flying out · DECK down at its destination until `until` · SIGHT circling over a sight · BACK flying in · HOLD circling, no stand free yet
  // The way flown (leg) is the route the planner gives, its corners turned as a helicopter turns. Positions are worked out from the clock.
  const farH = () => FAR.list.filter(g => g.heli), RAMP = 0.6;   // NM to slow down in before landing, or to gather speed in after lifting
  const ORB_R = 0.5, ORB_V = 80, ORB_T = 2*Math.PI*ORB_R/ORB_V*3600;
  let farId = 0;
  // the way of a flight, from a few points on the map: rounded, the first turn off the heading it has
  function farWay(pts, hdg){
    const L = [pts[0]]; for (const p of pts.slice(1)) if (dist(...p, ...L[L.length-1]) > 0.05) L.push(p); if (L.length < 2) L.push([L[0][0], L[0][1] + 0.01]);
    const ll = L.map(toLL); const way = hdg == null ? flyArcs(L, 0.5).map(toLL) : flyPts(ll[0], hdg, ll.slice(1), 0.12); if (gcDist(way[way.length-1], ll[ll.length-1]) > 0.001) way.push(ll[ll.length-1]); return makeLeg(way);
  }
  const farKt = (t, a, b, alt) => { const W = windAt(alt), d = Math.max(0.01, dist(...a, ...b)); return Math.round(Math.max(70, TYPES[t].cruise + (W[0]*(b[0] - a[0]) + W[1]*(b[1] - a[1]))/d)); };
  function farSet(g, ph, o){ Object.assign(g, { ph, hold: null, dirty: true }, o); if (o && o.raw) { g.leg = farWay(o.raw, o.rawH); g.a0 = ph === 'BACK' ? Math.min(RAMP, g.leg.D/2) : 0; g.a1 = ph === 'OUT' ? Math.min(RAMP, g.leg.D/2) : 0; g.tEnd = g.tStart + (g.leg.D + g.a0 + g.a1)/g.spd*3600; } return g; }
  // how far along its way, and how fast: gathering speed after lifting, slowing to land
  function farGo(g, t = S.t){
    const D = g.leg.D, v = g.spd, el = clamp(t - g.tStart, 0, g.tEnd - g.tStart)/3600, left = (g.tEnd - g.tStart)/3600 - el;
    if (g.a0 && el < 2*g.a0/v) return { d: v*v*el*el/(4*g.a0), v: v*v*el/(2*g.a0) };
    if (g.a1 && left < 2*g.a1/v) return { d: D - v*v*left*left/(4*g.a1), v: v*v*left/(2*g.a1) };
    return { d: clamp(v*el - g.a0, 0, D), v };
  }
  const farAlt = (g, d) => Math.max(0, Math.min(g.cruise, (g.startAlt || 0) + d*450, (g.endAlt || 0) + (g.leg.D - d)*(g.ph === 'OUT' ? Math.max(450, ((g.startAlt || 0) - (g.endAlt || 0))/g.leg.D) : 450)));   // (steeper when it leaves you close to where it lands)
  const orbit = (c, h, el) => { const a = h + el/ORB_T*360, R = norm(h + 90), o = plus(c, R, ORB_R); return { p: plus(o, norm(a - 90), ORB_R), hdg: norm(a) }; };   // right-hand, through c on heading h
  function heliFarState(g){
    if (g.ph === 'DECK') return { p: g.at, hdg: g.hdg || 0, alt: 0, gs: 0, deck: true };
    if (g.ph === 'SIGHT' || g.ph === 'HOLD') return { ...orbit(g.at, g.hdg, S.t - g.t0), alt: g.orbAlt, gs: ORB_V, holding: true };
    const m = farGo(g), q = legAt(g.leg, m.d); return { p: llxy(...q.ll), hdg: q.hdg, alt: farAlt(g, m.d), gs: Math.round(m.v) };
  }
  { const f = farState; farState = g => g.heli ? heliFarState(g) : f(g); }
  const fakeH = (g, dir) => ({ h: { dir, dest: g.dest, svc: g.svc } });
  const destP = g => g.destP || DEST[g.dest].p;
  // the way in: from its destination to where it is due to call, and the points left after that
  function wayBack(g){
    const R = route(fakeH(g, 'IN')), I = inFrom(DEST[g.dest], R, g.nm), P = [destP(g), ...I.L.slice(1, I.i).map(q => q.p), I.p]; return { R, I, P, D: P.reduce((t, p, i) => i ? t + dist(...p, ...P[i-1]) : 0, 0) };
  }
  const backSecs = (g, B = wayBack(g)) => B.D < 0.3 ? 0 : (B.D + RAMP)/farKt(g.t, B.P[0], B.P[B.P.length-1], B.R.in)*3600;
  const turnOf = D => 60*(D.kind === 'scenic' ? rnd(3, 12) : D.svc === 'hems' ? rnd(6, 14) : (D.svc || 'offshore') === 'offshore' ? rnd(10, 22) : rnd(8, 20));
  const farNew = o => { const D = DEST[o.dest], g = { heli: true, id: ++farId, kind: 'DEP', from: APT.icao, to: o.dest, nm: o.svc === 'hems' ? K.joinNM + 6 : K.callNM + rnd(3, 9), ...o }; if (D) g.Tin = backSecs(g); FAR.list.push(g); return g; };
  const landed = g => { const D = DEST[g.dest], e = legAt(g.leg, g.leg.D); g.hdg = e.hdg; g.at = destP(g); const at = Math.max(S.t, g.tEnd), w = g.next;
    if (D && D.kind === 'scenic' && !g.noret) farSet(g, 'SIGHT', { t0: g.tEnd, orbAlt: g.endAlt, until: at + g.turn });
    else farSet(g, 'DECK', { until: w ? Math.max(S.t + 120, w.until) : at + (g.noret ? Infinity : g.turn) }); if (w) { g.cs = w.cs; g.next = null; } };
  // off the frequency: on from just where it is, along what is left of its route
  function onward(ac){
    const h = ac.h, D = DEST[h.dest] || altOf(h); if (!D) return null; const scenic = D.kind === 'scenic' && !h.divd, tt = K.timetable && K.timetable.some(q => q[1] === ac.cs);
    const way = h.hdg == null && !h.orb && !h.arr ? (h.wps || []).map(w => w.p) : [], here = [ac.x, ac.y], pts = [here, ...way]; if (dist(...pts[pts.length-1], ...D.p) > 0.1 || pts.length < 2) pts.push(D.p);
    const g = farNew({ cs: ac.cs, t: ac.t, dest: D.n, destP: D.p, apron: h.apron, svc: h.svc, track: ac.track, turn: tt ? 2400 : turnOf(D), noret: !DEST[D.n] || (!!EXERCISES[S.mode] && !scenic) });
    return farSet(g, 'OUT', { tStart: S.t, spd: farKt(ac.t, here, D.p, ac.alt), startAlt: ac.alt, cruise: Math.max(ac.alt, ac.tgtAlt || 0), endAlt: scenic ? Math.min(ac.alt, route(ac).out || 500) : 0, raw: pts, rawH: ac.trk ?? ac.hdg });
  }
  // it lifts again for the field
  function setOff(g, at){
    const B = wayBack(g), s = heliFarState(g), sight = g.ph === 'SIGHT', t = at ?? S.t; g.Tin = 0; const P = [s.p, ...B.P.slice(1)];
    g.kind = 'ARR'; g.from = g.dest; g.to = APT.icao; g.track = []; g.on = [...B.I.L.slice(Math.max(1, B.I.i)).map(q => q.p), RADAR_REF]; g.lift = B.D < 0.3;
    farSet(g, 'BACK', { tStart: t, spd: farKt(g.t, P[0], P[P.length-1], B.R.in), startAlt: sight ? g.orbAlt : 0, cruise: Math.max(B.R.in, sight ? g.orbAlt : 0), endAlt: B.R.in, raw: P, rawH: sight ? s.hdg : null });
    if (sight) { g.a0 = 0; g.tEnd = g.tStart + g.leg.D/g.spd*3600; g.lift = false; }
    if (g.lift) g.tEnd = g.tStart;
  }
  // where it is due to call: one of your inbounds from here on, exactly where it was
  function callIn(g){
    const s = heliFarState(g), rec = g.leg && !g.lift ? legPts(g.leg, 0, farGo(g).d, d => farAlt(g, d)) : [];
    const ac = genIn({ cs: g.cs, t: g.t, apron: g.apron, dest: g.dest, nm: g.nm, pob: g.pob, svc: g.svc === 'hems' ? 'hems' : undefined, far: true }); if (!ac) return null;
    ac.x = s.p[0]; ac.y = s.p[1]; ac.hdg = ac.trk = s.hdg; ac.track = rec;
    if (g.lift) { ac.h.lift = true; ac.ias = ac.gs = 0; ac.alt = gElev(ac); if (ac.h.wps[0]) ac.hdg = ac.trk = brg(ac.x, ac.y, ...ac.h.wps[0].p); } else { ac.alt = s.alt; ac.gs = s.gs; }
    if (S.trk === g) S.trk = ac; return ac;
  }
  const canFly = D => visOk(D) && !(rulesNow() === 'IFR' && !ilsOk());
  function farStep(){
    for (const g of farH()) {
      if (g.ph === 'OUT' && S.t >= g.tEnd) landed(g);
      if ((g.ph === 'DECK' || g.ph === 'SIGHT') && !g.noret && S.t >= g.until) {
        // not for a field below minima, and not with the helicopters switched off: it waits where it is
        if (!HLVL[HELI.level] && !EXERCISES[S.mode] && g.ph === 'DECK') continue; if (!canFly(g.dest)) { farSet(g, g.ph, { until: S.t + 120 }); continue; }
        // over a sight it leaves the circle when it is pointing the way home
        if (g.ph === 'SIGHT') { const B = wayBack(g), q = heliFarState(g); if (Math.abs(angDiff(q.hdg, brg(...q.p, ...(B.P[1] || RADAR_REF)))) > 12) continue; }
        setOff(g); }
      if (g.ph === 'BACK' && S.t >= g.tEnd || g.ph === 'HOLD' && S.t >= g.until) {
        if (callIn(g)) { FAR.list.splice(FAR.list.indexOf(g), 1); continue; }
        if (g.ph === 'BACK' && g.lift) farSet(g, 'DECK', { until: S.t + 60 }); else if (g.ph === 'BACK') { const s = heliFarState(g); farSet(g, 'HOLD', { at: s.p, hdg: s.hdg, orbAlt: s.alt, t0: S.t, until: S.t + 20 }); } else g.until = S.t + 20; }
    }
    if (S.trk && S.trk.heli && !FAR.list.includes(S.trk)) S.trk = null;
  }
  // when one is due to call
  const dueAt = g => g.noret ? Infinity : g.ph === 'BACK' ? g.tEnd : g.ph === 'HOLD' ? S.t : g.ph === 'OUT' ? g.tEnd + g.turn + g.Tin : Math.max(S.t, g.until) + g.Tin;
  // one that went out before the session, or has been standing on a deck: `want.until` when it lifts
  // Every one that is away has a stand to come back to: an apron never has more helicopters, here and away, than stands
  const fleetOf = ap => S.acs.filter(a => isHeli(a) && a.h.apron === ap && !a.h.gone).length + farH().filter(g => g.apron === ap && !g.noret).length, standsOf = ap => Object.values(SPOT).filter(s => s.ap === ap).length;
  // at the start of a session, one of those on the apron is the one that is away (at least a third of the stands stay taken)
  function sentOut(ap){ const L = S.acs.filter(a => isHeli(a) && a.h.idle && a.h.apron === ap); if (L.length <= Math.max(1, standsOf(ap)/3)) return false; S.acs.splice(S.acs.indexOf(L[0]), 1); return true; }
  function farDeck(want = {}){
    const aps = opsList(o => want.svc ? o.svc === want.svc : (o.svc || 'offshore') !== 'hems').filter(a => !want.apron || a === want.apron); if (!aps.length) return null;
    const ap = pick(Object.fromEntries(aps.map(a => [a, K.aprons[a].w || Object.values(SPOT).filter(s => s.ap === a).length]))), op = opOf(ap), svc = op.svc || 'offshore', D = want.dest ? DEST[want.dest] : destFor({ h: { svc } });
    if (!D || fleetOf(ap) >= standsOf(ap) && !(want.seed && sentOut(ap))) return null;
    const g = farNew({ cs: want.cs || newCs(op), t: pick(op.fleet), dest: D.n, destP: D.p, apron: ap, svc, track: [], turn: turnOf(D), at: D.p, hdg: Math.random()*360 });
    return farSet(g, 'DECK', { until: want.until ?? S.t + rnd(4, 9)*60 });
  }
  // at the start: the flights already out, each worked back from when it is due to call
  function farSeed(n){
    for (let t = S.t + 3600/n*rnd(0.5, 1.2), i = 0; t < S.t + 4*3600 && i < 40; t += 3600/n*rnd(0.55, 1.45), i++) {
      const g = farDeck({ seed: true }); if (!g) continue; const lift = t - g.Tin, down = lift - g.turn, R = route(fakeH(g, 'OUT')), P = [RADAR_REF, ...R.pts.map(q => q.p)]; let D = 0; P.forEach((p, k) => { if (k) D += dist(...p, ...P[k-1]); });
      const spd = farKt(g.t, P[0], P[P.length-1], R.out), off = down - (D + RAMP)/spd*3600;
      if (lift <= S.t) setOff(g, lift);
      else if (down <= S.t) farSet(g, 'DECK', { until: lift });
      else if ((S.t - off)/3600*spd > K.callNM + 6) { farSet(g, 'OUT', { tStart: off, spd, startAlt: 0, cruise: R.out, endAlt: 0, raw: P, rawH: null }); g.turn = Math.max(120, lift - g.tEnd); if (S.t >= g.tEnd) landed(g); }
      else FAR.list.splice(FAR.list.indexOf(g), 1);   // it would still be with you: one of the departures to come
    }
  }
  // inbounds to keep up the rate, besides those on their way back already
  function farTop(n){ const g = farDeck(); if (!g) return false; const due = dueAt(g); if (farH().filter(q => q !== g && dueAt(q) <= due).length > n*(due - S.t)/3600 - 0.5) FAR.list.splice(FAR.list.indexOf(g), 1); return true; }
  // a timetabled inbound: a helicopter already at that heliport takes it, or one on its way there that will be down in time
  function farBook(cs, apron, dest, until){
    const g = farH().filter(q => q.dest === dest && q.apron === apron && !q.noret && !q.booked && (q.ph === 'DECK' || q.ph === 'OUT' && q.tEnd < until - 180)).sort((a, b) => (a.ph === 'OUT') - (b.ph === 'OUT'))[0];
    if (g) { g.booked = true; if (g.ph === 'OUT') g.next = { cs, until }; else { g.cs = cs; farSet(g, 'DECK', { until }); } g.dirty = true; return g; }
    const n = farDeck({ cs, apron, dest, until }); if (n) n.booked = true; return n;
  }
  // its line on the map: the way it has flown, the way ahead, and for an inbound on to the field
  { const f = trkRoute; trkRoute = function(o){
    if (o.heli) { if (o.ph === 'DECK' || o.ph === 'SIGHT' || o.ph === 'HOLD' || !o.leg) return { rec: o.track || [], ext: [] };
      const d = farGo(o).d, alt = x => farAlt(o, x), ext = [legPts(o.leg, d, o.leg.D, alt)]; if (o.ph === 'BACK' && o.on) ext.push(flyArcs([llxy(...legAt(o.leg, o.leg.D).ll), ...o.on], 0.5).map(p => [p[0], p[1], o.endAlt, 0]));
      return { rec: (o.track || []).concat(legPts(o.leg, 0, d, alt)), ext }; }
    if (!isHeli(o)) return f(o); const A = o.airborne && (o.handed || o.state === 'PRE') ? pathAhead(o) : null;
    return { rec: o.track || [], ext: A && A.pts.length > 1 ? [flyArcs(A.pts, 0.5).map(p => [p[0], p[1], o.alt, 0])] : [] };
  }; }
  // drawn as the helicopter it is, in the yellow of every flight beyond your area
  function farHeli(x, y, hdg, sel, air){
    const X = sx(x), Y = sy(y); if (X < -60 || Y < -60 || X > W + 60 || Y > H + 60) return null; const k = air ? 1 : 0.7, t = air ? performance.now()/1000*5 : 0.4;
    cx.save(); cx.translate(X, Y); cx.rotate(hdg*D2R); cx.scale(k, k); cx.fillStyle = sel ? '#ffe066' : '#f7c600'; cx.strokeStyle = sel ? '#0c1b2e' : 'rgba(40,30,0,.85)'; cx.lineWidth = sel ? 1.8 : 1; cx.lineJoin = 'round';
    cx.beginPath(); cx.moveTo(0, -8); cx.bezierCurveTo(4.6, -8, 4.6, 2, 1.3, 4); cx.lineTo(0.9, 10); cx.lineTo(3.4, 10.4); cx.lineTo(3.4, 12); cx.lineTo(-3.4, 12); cx.lineTo(-3.4, 10.4); cx.lineTo(-0.9, 10); cx.lineTo(-1.3, 4); cx.bezierCurveTo(-4.6, 2, -4.6, -8, 0, -8); cx.closePath(); cx.stroke(); cx.fill();
    for (const [c, w] of [['rgba(40,30,0,.8)', 3], [cx.fillStyle, 1.5]]) { cx.strokeStyle = c; cx.lineWidth = w; cx.beginPath(); for (let i = 0; i < 2; i++) { const q = t + i*Math.PI/2, u = Math.cos(q)*11, v = Math.sin(q)*11; cx.moveTo(-u, -v - 1.5); cx.lineTo(u, v - 1.5); } cx.stroke(); }
    cx.restore(); return [X, Y];
  }
  const tagCol = () => C.name === 'dark' ? '#f7d34a' : '#5b4a00', kts = v => String(Math.round(v/10)).padStart(2, '0');
  { const f = drawFar; drawFar = function(){
    const L = FAR.list; FAR.list = L.filter(g => !g.heli); try { f(); } finally { FAR.list = L; } const seen = {};
    for (const g of L) { if (!g.heli) continue; const s = farState(g), sel = S.trk === g, k = s.deck ? seen[g.dest] = (seen[g.dest] || 0) + 1 : 1; if (s.deck && !sel && (V.scale < 2.2 || k > 1)) continue;   // several on one deck: one is drawn
      const q = farHeli(s.p[0], s.p[1], s.hdg, sel, !s.deck); if (!q || !(sel || V.scale > (s.deck ? 9 : 0.6))) continue;
      farTag(q[0], q[1], g.cs, s.deck ? 'ON DECK' : `${FL(s.alt)} ${kts(s.gs)}`, `${g.t} ${s.deck ? g.dest : g.from + '-' + g.to}`, tagCol()); }
  }; }
  { const f = drawFarAc; drawFarAc = function(ac){ if (!isHeli(ac)) return f(ac); const sel = S.sel === ac || S.trk === ac, q = farHeli(ac.x, ac.y, ac.hdg, sel, true);
    if (q && (sel || V.scale > 0.6)) farTag(q[0], q[1], ac.cs + (ac.need ? ' ◆' : ''), `${FL(ac.alt)} ${kts(ac.gs)}`, ac.state === 'PRE' ? `${ac.t} ${ac.h.dest} PENDING` : `${ac.t} ${ac.h.dest}`, tagCol()); }; }
  // for the desk, and for other controllers on a multiplayer link (mp.js): each flight as plain values, only those changed since the last time
  const farWord = g => g.ph === 'OUT' ? `flying to ${g.dest}` : g.ph === 'DECK' ? `down at ${g.dest}` : g.ph === 'SIGHT' ? `over ${g.dest}` : g.ph === 'HOLD' ? 'holding, no stand free' : 'on its way in';
  const WIRE = ['heli', 'id', 'kind', 'from', 'to', 'cs', 't', 'dest', 'apron', 'svc', 'ph', 'tStart', 'tEnd', 'spd', 'startAlt', 'cruise', 'endAlt', 'raw', 'rawH', 'a0', 'a1', 'on', 'at', 'hdg', 't0', 'orbAlt', 'until', 'turn', 'Tin', 'noret', 'lift'], r4 = v => typeof v === 'number' ? Math.round(v*1e4)/1e4 : Array.isArray(v) ? v.map(r4) : v;
  let sent = new Set();
  HELI.wire = full => { const L = farH(), ids = new Set(L.map(g => g.id)), up = L.filter(g => full || g.dirty || !sent.has(g.id)).map(g => Object.fromEntries(WIRE.filter(k => g[k] !== undefined).map(k => [k, r4(g[k])]))), gone = [...sent].filter(i => !ids.has(i));
    if (!full) { for (const g of L) g.dirty = false; sent = ids; } return full || up.length || gone.length ? { full: !!full, up, gone } : undefined; };
  HELI.unwire = m => { if (m.full) FAR.list = FAR.list.filter(g => !g.heli);
    for (const u of m.up) { let g = FAR.list.find(q => q.heli && q.id === u.id); if (!g) FAR.list.push(g = {}); Object.assign(g, u); g.until ??= Infinity; if (g.raw) g.leg = farWay(g.raw, g.rawH); }
    FAR.list = FAR.list.filter(g => !g.heli || !m.gone.includes(g.id)); if (S.trk && S.trk.heli && !FAR.list.includes(S.trk)) S.trk = null; };
  { const f = stepAir; stepAir = function(ac, dt){ return isHeli(ac) ? heliAir(ac, dt) : f(ac, dt); }; }
  { const f = stepGround; stepGround = function(ac, dt){ if (isHeli(ac)) return heliGround(ac, dt); if (K.tlof) { const w = shortOf(ac); if (w && (ac.tlS = (ac.tlS || 0) + dt) < 120) { ac.gs = Math.max(0, (ac.gs || 0) - 5*dt); if (ac.gs < 0.5) { ac.gs = 0; if (ac.tlW !== w.cs) { ac.tlW = w.cs; if (!aiOwns(ac)) pilot(ac, `holding short of the helicopter ${w.cs}`); } return; } } else if (!w) { ac.tlS = 0; ac.tlW = null; } } return f(ac, dt); }; }
  { const f = stepPending; stepPending = function(ac, dt){ return isHeli(ac) ? heliAir(ac, dt) : f(ac, dt); }; }
  // traffic: how many movements an hour, by the hour of the day and the level chosen
  let genT = 0;
  function heliStep(dt){
    if (!S.running) return; if (S.acs.some(a => isHeli(a) && a.h.gone)) S.acs = S.acs.filter(a => !(isHeli(a) && a.h.gone));
    if ((genT += dt) < 1) return; genT = 0; crossCheck(); if (K.pads) padTurn();
    farStep();
    if (EXERCISES[S.mode]) return; const lv = HLVL[HELI.level] || 0; if (!lv) return;
    const hr = new Date(S.start + S.t*1000).getUTCHours(), n = Math.max(0.01, (typeof K.rate === 'function' ? K.rate(hr) : K.rate[hr] || 0)*lv), gap = 3600/n;
    if (K.timetable) {   // flights by the clock: an outbound calls about six minutes before its time, an inbound lifts about seven before
      const ms = S.start + S.t*1000, now = (ms/60000 + tzOffH(ms)*60) % 1440;
      K.timetable.forEach(([dir, cs, hm], i) => { const t = +hm.slice(0, 2)*60 + +hm.slice(3), l = dir === 'OUT' ? 6 : 12; if (HELI.done.has(i) || now < t - l || now > t + 8) return; if (S.acs.some(a => a.cs === cs) || FAR.list.some(g => g.cs === cs)) { HELI.done.add(i); return; }
        if (!visOk(K.timetableTo)) return; if (dir === 'OUT' ? genOut({ cs, apron: K.apronOf(cs), dest: K.timetableTo, in: 5 }) : farBook(cs, K.apronOf(cs), K.timetableTo, S.t + Math.max(0, t - 7 - now)*60)) HELI.done.add(i); }); }
    if (n < 0.1) return;
    if (S.t >= HELI.next.out) { HELI.next.out = S.t + (genOut() ? gap*rnd(0.55, 1.45) : 120); }
    if (S.t >= HELI.next.in) { HELI.next.in = S.t + (canFly() && farTop(n) ? gap*rnd(0.55, 1.45) : 90); }
    if (K.hems && S.t >= (HELI.next.hems || 0)) { if (HELI.next.hems && !farH().some(g => g.svc === 'hems') && !S.acs.some(a => isHeli(a) && a.h.svc === 'hems' && !a.h.idle)) { const go = [() => genOut({ svc: 'hems', in: 5 }), () => farDeck({ svc: 'hems', until: S.t + 60 })]; if (Math.random() < 0.4) go.reverse(); go[0]() || go[1](); } HELI.next.hems = S.t + (K.hems*60/lv)*rnd(0.6, 1.4); }
  }
  // the direction in use has changed: what is on its approach is told to expect the other pad, what is waiting to go air taxies across
  function padTurn(){
    const d = K.pads.dir(); if (d === PAD.dir) return;
    if (S.acs.some(a => isHeli(a) && (a.h.on || a.h.fin))) return;       // once the pads are free
    PAD.dir = d; PAD.crs = K.pads.crs(d); sys(`Helicopters: land on ${END[padFor(false)].say}, take off from ${END[padFor(true)].say}.`);
    for (const a of S.acs) { if (!isHeli(a) || a.h.idle || a.handed) continue; const h = a.h; h.lx = null;
      if (h.dir === 'IN' && a.airborne) { h.app = null; h.askTwr = h.askLand = false; a.ctl = false; if (a.freq === 'TWR') a.freq = 'RAD'; if (h.join) { h.expP = false; h.exp = padFor(false); h.askApp = true; const R = route(a), w = R.pts[waitI(R)]; if (h.ps !== w.id || !h.orb) h.wps = [{ ...w, alt: null }]; h.orb = false; a.state = 'JOINING'; a.need = 'Request approach'; } }
      if (h.dir === 'OUT' && a.ground && h.end && ['TAXI', 'HOLDPT'].includes(a.state)) taxiOut(a, null, []); }
  }
  // a helicopter over the crossing while an aeroplane is rolling towards it: a serious incident
  function crossCheck(){
    for (const a of S.acs) { if (!isHeli(a) || !a.onRwy || (a.h.on && END[a.h.end || ''] && END[a.h.end].main)) continue;
      const o = S.acs.find(x => fwOnMain(x) && ['TAKEOFF', 'ROLLOUT'].includes(x.state) && (x.gs || 0) > 40 && dist(x.x, x.y, a.x, a.y)*1852 < 700 && Math.abs(angDiff(x.hdg, brg(x.x, x.y, a.x, a.y))) < 60);
      if (o && a.h.inc !== o.cs) { a.h.inc = o.cs; const sc = !aiOwns(a) || !aiOwns(o) ? S.score : S.aiScore; sc.incidents++; sc.pts -= 40; if (sc === S.score) sys(`${a.cs} and ${o.cs} on the crossing runways together (−40). Hold the helicopter until the aeroplane is past the intersection, or has landed and stopped short of it.`, true); emit('heli-incident', { a, o }); }
    }
  }
  { const f = vfrStep; vfrStep = function(dt){ f(dt); heliStep(dt); }; }
  S.listeners.push((ev, mode) => {
    if (ev !== 'start') return; HELI.next = { out: S.t + 25, in: S.t + 60, hems: 0 }; HELI.done = new Set(); FAR.list = FAR.list.filter(g => !g.heli); if (K.pads) { PAD.dir = K.pads.dir(); PAD.crs = K.pads.crs(PAD.dir); } HELI.log = []; HELI.stat = { out: 0, in: 0, hold: 0 }; HELI.pref = null; HELI.pad = { land: null, dep: null }; HELI.seq = 0; const sel = document.getElementById('heliSel'); if (sel) { HELI.level = sel.value; }
    const ex = EXERCISES[mode]; if (ex && !ex.heli) return; if (!ex && !HLVL[HELI.level]) return; populate();
    if (ex) { for (const w of ex.heli) (w.k === 'OUT' ? genOut : genIn)(w); return; }
    const n = Math.round(2*HLVL[HELI.level]); for (let i = 0; i < n; i++) genIn({ nm: K.callNM - 4 + i*7 });
    { const hr = new Date(S.start + S.t*1000).getUTCHours(), q = (typeof K.rate === 'function' ? K.rate(hr) : K.rate[hr] || 0)*HLVL[HELI.level]; if (q >= 0.1 && canFly()) farSeed(q); }
    if (K.pads) { sys(`Helicopters: land on ${END[padFor(false)].say}, take off from ${END[padFor(true)].say}${visOk() ? '' : '. Below visual minima: nothing is flying'}. ${K.unit[0]} ${K.unit[1]} is their frequency.`); return; }
    sys(`Helicopters: ${rulesNow() === 'IFR' ? `below visual minima, so they use the ${APT.appShort} and runway ${S.rwy} with the aeroplanes` : (L => K.tlof ? `they land and take off on the spots on ${K.tlof}, ${L.map(RN).join(' and ')} first, in the direction of runway ${S.rwy}` : `runway${L.length > 1 ? 's' : ''} ${L.join(' and ')} favoured by the wind`)([...new Set(['W', 'E'].map(s => pickEnd({ h: { apron: Object.keys(K.aprons).find(a => K.aprons[a].side === s) || Object.keys(K.aprons)[0], rules: rulesNow() }, state: 'X', x: 0, y: 0 }, false)))])}. ${K.unit[0]} ${K.unit[1]} is their radar frequency.`);
  });
  // ═════════════ instructions ═════════════
  const roger = (ac, say_, read) => { atc(ac, say_); pilot(ac, read || say_); };
  const digits = s => String(s).split('').map(c => /\d/.test(c) ? c : c).join('');
  const qnh = () => `QNH ${S.wx.qnh}`;
  const no = (ac, t) => { sys(`${ac.cs}: ${t}`); return true; };
  // the instruction that answers what a flight is asking for: { cmd, label }
  function heliNext(ac){
    const n = ac.need || '', h = ac.h;
    if (n === 'Request clearance') return { cmd: 'CLR', label: 'Clearance', to: 'push' };
    if (n === 'Ready to taxi') { const e = pickEnd(ac, true); return { cmd: 'TAXI ' + SH(e), label: (K.pads ? 'Air taxi ' : 'Taxi ') + PSAY(e), to: 'taxi' }; }
    if (/^Holding short/.test(n)) return { cmd: 'CROSS', label: 'Cross', to: 'taxi' };
    if (n === 'Ready for departure' || n === 'Lined up') return { cmd: 'CTO', label: 'Take off', to: 'rwy' };
    if (n === 'Request joining') return { cmd: 'JOIN', label: h.rules === 'IFR' ? 'Join ' + APT.appShort : 'Join', to: null };
    if (n === 'Request approach') { const e = pickEnd(ac, false); return { cmd: 'APP ' + SH(e), label: (h.rules === 'IFR' ? APT.appShort + ' ' : K.pads ? 'Land ' : 'Approach ') + PSAY(e), to: 'final' }; }
    if (n === 'Request taxi' && h.repo) return { cmd: 'TAXI', label: 'Air taxi ' + h.spot, to: 'taxi' };
    if (/landing clearance/.test(n)) return { cmd: 'CTL', label: 'Land', to: 'final' };
    if (/transfer/i.test(n)) return { cmd: 'HO', label: 'Transfer', to: 'off' };
    if (n === 'Request taxi') return { cmd: 'TAXI', label: 'Taxi in', to: 'taxi' };
    return null;
  }
  // a spot typed by its letter: D, in the runway's direction
  const tlofToks = L => { if (K.tlof) for (let i = 0; i < L.length; i++) if ((!i || /^(TAXI|ATX|APP|VIS|JOIN)$/.test(L[i-1])) && tlofs.some(r => r.tlof === L[i])) L[i] += S.rwy; return L; };
  // what is left of its route when it leaves an orbit or a heading: an outbound's points, or its destination; an inbound's as far as it may go
  // without an approach. And whether it can: true, or why not
  function ahead(ac){
    const h = ac.h, L = (h.wps || []).filter(q => h.dir === 'OUT' || !/^(final|base|sea)/.test(q.id || '')); if (h.dir === 'IN' && K.pads) return upTo(leftOf(ac, route(ac)), route(ac)).filter(q => L.some(z => z.id === q.id)).map(q => ptOf(q, ac));
    if (h.dir === 'OUT' && !L.length && DEST[h.dest]) L.push({ p: DEST[h.dest].p, id: h.dest }); return L;
  }
  function canResume(ac){
    const h = ac.h; if (!ac.airborne || (!h.orb && h.hdg == null)) return 'is already on its route.'; if (h.dir === 'OUT') return true; if (h.xw) return `is waiting to cross behind ${h.xw}: it goes on by itself.`;
    if (!h.join) return 'is holding outside controlled airspace: clear it to join first (JOIN).'; return ahead(ac).length ? true : 'is where it waits: clear it for the approach (APP).';
  }
  function heliCmd(ac, toks){
    const h = ac.h, air = ac.airborne; let did = false; tlofToks(toks);
    if (ac.handed) { sys(`${ac.cs} has been transferred to ${route(ac).next[0]}: it is no longer under your control.`); return; }
    if (ac.state === 'PRE') { sys(`${ac.cs} is not on your frequency yet: it calls about ${K.callNM} NM out.`); return; }
    if (h.idle) { sys(`${ac.cs} is parked with no crew: nothing to instruct.`); return; }
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i], nx = toks[i+1]; let r;
      if (t === 'ROG' || t === 'IDENT') { atc(ac, t === 'IDENT' ? 'identified' : 'roger'); did = true; continue; }
      if (t === 'CLR') { if (ac.state !== 'PARKED' || ac.clrd) { no(ac, ac.clrd ? 'already has its clearance.' : 'is not waiting for a clearance.'); return; }
        h.rules = rulesNow(); let j = i; while (toks[j+1] === 'IFR' || toks[j+1] === 'VFR' || /^A?\d{2,3}$/.test(toks[j+1] || '')) { const q = toks[++j]; if (q === 'IFR') { h.rules = 'IFR'; h.ifr = true; } else if (q === 'VFR') { if (h.rules === 'IFR') { no(ac, 'can\'t go VFR: below visual minima.'); return; } } else h.clrAlt = lev(q); } i = j;
        const R = route(ac); if (!h.clrAlt) h.clrAlt = h.rules === 'IFR' ? Math.max(R.out, K.plan ? 0 : K.ils.alt) : R.out; ac.clrd = true; ac.need = null;
        const c = `cleared to ${h.svc === 'offshore' ? h.dest : h.dest}, via ${R.say || R.name}${R.dep ? `, ${R.dep} departure ${h.rules}` : ''}, ${h.rules === 'IFR' ? 'climb to altitude' : `${R.dep ? '' : h.rules + ', '}not above`} ${h.clrAlt.toLocaleString('en-GB')} feet, squawk ${ac.sqk}, ${qnh()}, start approved`; roger(ac, c); did = true; continue; }
      if (t === 'TAXI' || t === 'ATX') {
        let to = nx && !/^(VIA|HP|A\d|H\d)/.test(nx) ? toks[++i] : nx === 'VIA' ? null : HOLD[nx] || END[nx] ? toks[++i] : null, via = []; if (toks[i+1] === 'VIA') { i += 2; while (i < toks.length && /^[A-Z]{1,2}\d{0,2}$/.test(toks[i])) via.push(toks[i++]); i--; }
        if (ac.state === 'VACATED' || (h.dir === 'IN' && ac.ground && ac.state === 'TAXI')) { h.atx = t === 'ATX'; if (to && SPOT[to]) { if (occSpot(to) && occSpot(to) !== ac) { no(ac, `${to} is occupied by ${occSpot(to).cs}.`); return; } h.spot = to; } taxiIn(ac, via); did = true; continue; }
        if (h.dir !== 'OUT' || !['PARKED', 'TAXI', 'HOLDPT'].includes(ac.state) || !ac.clrd) { no(ac, h.dir === 'OUT' && !ac.clrd ? 'has no clearance yet: CLR first.' : 'can\'t taxi now.'); return; }
        if (ac.state === 'PARKED' && ac.need !== 'Ready to taxi') { no(ac, 'is still starting: it calls when its rotors are running.'); return; }
        h.atx = t === 'ATX'; if (!taxiOut(ac, to, via)) return; did = true; continue; }
      if (t === 'SPOT') { if (!SPOT[nx]) { no(ac, `no parking spot ${nx || ''}. Spots are ${[...new Set(Object.values(SPOT).map(s => s.ap))].map(a => a + '1…').join(', ')}`); return; } i++; if (occSpot(nx) && occSpot(nx) !== ac) { no(ac, `${nx} is occupied by ${occSpot(nx).cs}.`); return; } h.spot = nx; if (!K.pads) h.apron = SPOT[nx].ap; h.lx = null; roger(ac, `your parking is now ${nx}`, `parking ${nx}`); if (ac.state === 'TAXI' && h.dir === 'IN') taxiIn(ac, [], true); did = true; continue; }
      if (t === 'CROSS') { const st = h.path && h.path.stops.find(s => !h.xok.includes(s.rid)); if (nx && /^\d\d(\/\d\d)?$/.test(nx)) i++; if (!st) { no(ac, 'has no runway to cross.'); return; }
        const P = st.rid === K.main ? mainPicture(RW[K.main].lo) : null; if (P && (P.busy && P.busy !== ac || P.eta < 45)) sys(`Careful: ${P.busy ? (P.busy.cs || 'a vehicle') + ' is on the runway' : P.who.cs + ' is on short final'}.`, true);
        h.xok.push(st.rid); h.hs = null; ac.hsAt = null; ac.need = null; roger(ac, `cross runway ${rwLabel(st.rid)}`); did = true; continue; }
      if (t === 'HP') { ac.held = true; roger(ac, 'hold position', 'holding position'); did = true; continue; }
      if (t === 'RES' && air) {   // out of an orbit, or off a heading: back on its route from here
        const c = canResume(ac); if (c !== true) { no(ac, c); return; }
        h.wps = ahead(ac); h.orb = false; h.hdg = null; h.turn = 0; if (h.dir === 'OUT' && ac.need !== 'Request transfer') h.askOut = false; if (h.dir === 'IN') { h.askApp = false; if (ac.need === 'Request approach') ac.need = null; }
        roger(ac, `resume own navigation, ${route(ac).say || route(ac).name}`); did = true; continue; }
      if (t === 'RES') { ac.held = false; roger(ac, 'continue taxi'); did = true; continue; }
      if (t === 'LU' || t === 'CTO') {
        if (h.dir !== 'OUT' || !['HOLDPT', 'LINEUP', 'LINEDUP', 'TAXI'].includes(ac.state) || !h.end) { no(ac, t === 'LU' ? 'is not at a holding point.' : 'is not ready for take-off.'); return; }
        const w = threat(ac, h.end, true), used = t === 'CTO' || END[h.end].main; if (w && used && !(aiCtx)) sys(`Careful: ${w.why}.`, true);
        if (t === 'LU') { roger(ac, `${K.pads ? '' : `via ${ac.hp}, `}line up and wait ${RN(h.end)}`, `line up and wait ${RN(h.end)}`); if (ac.state === 'HOLDPT') lineUp(ac); else ac.luq = true; }
        else { ac.cto = true; h.toT = 0; roger(ac, `${RN(h.end)}, surface wind ${windSay()}, cleared for take-off${h.rules !== 'IFR' ? `, ${turnOut(ac)}` : ''}`, `cleared for take-off ${RN(h.end)}`); ac.need = null; if (ac.state === 'HOLDPT') lineUp(ac); } did = true; continue; }
      if (t === 'CXL' || t === 'STOP') { if (ac.state === 'TAKEOFF') { no(ac, 'is already lifting.'); return; } ac.cto = false; ac.luq = false; h.xok = []; roger(ac, ac.state === 'LINEUP' || ac.state === 'LINEDUP' ? 'hold position, cancel take-off' : 'cancel, hold short'); if (ac.state === 'LINEDUP') ac.need = 'Lined up'; did = true; continue; }
      if (t === 'JOIN') { if (h.dir !== 'IN' || !air) { no(ac, 'is not an inbound.'); return; } let lv = null, e = null; while (toks[i+1] && (END[toks[i+1]] || /^A\d{2,3}$/.test(toks[i+1]))) { const q = toks[++i]; if (END[q]) e = q; else lv = lev(q); }
        h.rules = h.ifr || toks[i+1] === 'IFR' ? 'IFR' : rulesNow(); if (toks[i+1] === 'IFR') { h.ifr = true; i++; } h.join = true; if (K.pads) { h.expP = !!e; if (e) e = padEnd(e, false); } h.exp = e || pickEnd(ac, false); h.app = null; const R = route(ac); h.orb = false; h.hdg = null; const a = lv || (h.rules === 'IFR' ? R.in : Math.min(R.in, K.zoneAlt || 1500)); ac.tgtAlt = lv || Math.min(ac.alt > a ? Math.max(a, R.in) : a, 10000); h.lvl = !!lv; ac.need = null; ac.state = 'JOINING';
        const me = dist(ac.x, ac.y, ...RADAR_REF); if (K.pads) { h.wps = upTo(leftOf(ac, R), R).map(q => ptOf(q, ac)); if (!h.wps.length) h.orb = true; } else h.wps = R.pts.filter(q => dist(...q.p, ...RADAR_REF) < me - 0.5 && q.id !== h.dest).map(q => ({ ...q, alt: lv ? null : q.alt })); if (!K.pads) if (!h.wps.length || dist(...h.wps[h.wps.length-1].p, ...RADAR_REF) > 5.5) h.wps.push({ p: h.rules === 'IFR' ? plus(END[S.rwy].at(0), norm(END[S.rwy].crs + 180), K.ils.faf + 3) : holdPoint(ac) });
        roger(ac, `cleared to enter controlled airspace ${h.rules === 'IFR' ? `IFR via ${R.say || R.name}, altitude` : `via ${R.say || R.name}, ${h.rules}, not above`} ${a.toLocaleString('en-GB')} feet, ${qnh()}, expect ${h.rules === 'IFR' ? APT.appShort + ' approach ' : ''}${RN(h.exp)}`); did = true; continue; }
      if (t === 'APP' || t === 'VIS') { if (!air || h.dir !== 'IN') { no(ac, 'is not inbound.'); return; } if (!h.join) { no(ac, 'needs its joining clearance first (JOIN).'); return; }
        const e = K.pads ? (nx && END[nx] ? padEnd(toks[++i], false) : pickEnd(ac, false)) : nx && END[nx] ? toks[++i] : h.exp || pickEnd(ac, false), E = END[e]; if (rulesNow() === 'IFR') h.rules = 'IFR'; if (h.rules === 'IFR' && !E.main) { no(ac, `needs the ${APT.appShort} on runway ${S.rwy}: below visual minima.`); return; } if (h.rules === 'IFR' && e !== S.rwy) { no(ac, `runway ${e} is not in use.`); return; }
        if (K.pads) { h.exp = e; h.expP = padNm(e) !== padNm(padFor(false)); }
        if (!E.main && K.ends[e] && K.ends[e].land === false) { no(ac, `${RN(e)} is not used for landing.`); return; }
        if (shut(e)) { no(ac, notNow(e)); return; }
        h.app = e; h.lx = null; h.hdg = null; h.orb = false; h.askLand = false; h.askTwr = false; h.lvl = false; h.late = false; if (ac.state === 'MISSED') ac.state = 'JOINING'; ac.need = null; ac.state = 'JOINING'; h.wps = appWps(ac, e); h.fin = null; if (K.oneFreq) { ac.freq = 'TWR'; h.askTwr = true; }
        const short = E.xm != null && landRun(ac, e) < E.xm - 40; roger(ac, h.rules === 'IFR' ? `cleared ${APT.appShort} approach runway ${e}` : K.pads ? `cleared visual approach ${RN(e)}${E.sea ? ', from the sea' : ''}` : `cleared visual approach ${RN(e)}${E.tlof ? ', cross behind the runway traffic' : ''}${short && K.landShort ? `, land and hold short of runway ${rwLabel(K.main)}` : ''}`); did = true; continue; }
      if (t === 'CTL') { if (!air || !(h.app || h.fin)) { no(ac, 'is not on an approach.'); return; } const e = h.app || h.fin.end, w = threat(ac, e, false); if (w && w.o !== ac && !aiCtx) sys(`Careful: ${w.why}.`, true); if (ac.freq !== 'TWR') ac.freq = 'TWR'; ac.ctl = true; ac.need = null; roger(ac, `${RN(e)}, surface wind ${windSay()}, cleared to land`, `cleared to land ${RN(e)}`); did = true; continue; }
      if (t === 'DIV') { if (!divert(ac, true)) no(ac, 'can only divert inbound, before its final approach.'); did = true; continue; }
      if (t === 'GA') { if (!h.fin && !h.app) { no(ac, 'is not on an approach.'); return; } atc(ac, 'go around'); if (!h.fin) h.fin = { end: h.app, d: 9 }; goAround(ac, 'as instructed'); did = true; continue; }
      if (t === 'HO') { if (!air) { no(ac, 'is on the ground.'); return; }
        if (h.dir === 'OUT') { if (ac.freq === 'TWR') { roger(ac, `contact ${K.unit[0]} ${K.unit[1]}`, `${K.unit[1]}`); ac.freq = 'RAD'; ac.need = null; ac.h.radT = S.t; }
          else { const R = route(ac); if (dist(ac.x, ac.y, ...RADAR_REF) < (K.pads ? outNM(ac) - 0.4 : K.joinNM - 1)) { no(ac, `is still inside controlled airspace: transfer it once clear, about ${Math.round(K.pads ? outNM(ac) : K.joinNM)} NM out.`); return; } roger(ac, `radar service terminated, contact ${R.next[0]} ${R.next[1]}`, `${R.next[1]}, good day`); if (canResume(ac) === true) { h.wps = ahead(ac); h.orb = false; h.hdg = null; } h.hoBy = SC(ac); ac.handed = true; h.hoT = S.t; ac.need = null; if (S.sel === ac) S.sel = null; heliEvent('handed', ac); } }
        else { if (ac.freq === 'TWR') { no(ac, 'is already with Tower.'); return; } if (!h.app) { no(ac, 'has no approach yet: APP and a runway first.'); return; } roger(ac, `contact ${APT.tower[0]} ${APT.tower[1]}`, `${APT.tower[1]}`); ac.freq = 'TWR'; ac.need = null; } did = true; continue; }
      if (t === 'ORB' || t === 'HOLD') { if (!air || h.fin && h.fin.d < 0.5) { no(ac, 'can\'t orbit now.'); return; } h.fin = null; h.hdg = null; h.orb = true; h.app = null; h.askTwr = false; h.askApp = true; ac.state = h.dir === 'IN' && h.join ? 'JOINING' : ac.state; roger(ac, 'orbit present position', 'orbiting'); if (ac.need === 'Request approach' || h.join) h.reask = S.t; ac.need = null; did = true; continue; }
      if ((r = /^([HLR])(\d{1,3})$/.exec(t)) && air) { const n = +r[2] % 360 || 360; h.hdg = n; h.turn = r[1] === 'L' ? -1 : r[1] === 'R' ? 1 : 0; h.orb = false; h.fin = null; if (h.app) { h.app = null; h.askTwr = false; h.askApp = false; } roger(ac, `${r[1] === 'L' ? 'turn left ' : r[1] === 'R' ? 'turn right ' : 'fly '}heading ${hdg3(n)}`, `heading ${hdg3(n)}`); did = true; continue; }
      if ((r = /^[ACD](\d{1,5})$/.exec(t)) && air) { const a = lev(t); if (a < gElev(ac) + 400 || a > 10000) { no(ac, `${a} feet is not a level for it.`); return; } roger(ac, `${a > ac.alt ? 'climb' : 'descend'} ${a.toLocaleString('en-GB')} feet`, `${a.toLocaleString('en-GB')} feet`); ac.tgtAlt = a; h.lvl = true; did = true; continue; }
      if ((r = /^S(\d{2,3})$/.exec(t)) && air) { h.spd = clamp(+r[1], 50, ac.perf.cruise + 5); roger(ac, `speed ${h.spd} knots`); did = true; continue; }
      if (t === 'DCT' && air) { const p = (K.vrps || {})[nx] || (WP[nx] && WP[nx].p) || ((K.routes || []).find(q => q.id === nx) || {}).gate || (K.dests.find(d => d.n.toUpperCase().replace(/\s/g, '') === nx) || {}).p; if (!p) { no(ac, `no point ${nx || ''}.`); return; } i++; h.hdg = null; h.orb = false; h.wps = [{ p, id: nx }, ...((k => k >= 0 ? h.wps.slice(k + 1) : h.dir === 'OUT' ? (h.wps || []).slice(-1) : [])((h.wps || []).findIndex(q => q.id === nx)))]; h.fin = null; h.app = null; if (h.dir === 'IN') h.askApp = false; roger(ac, `route direct ${nx}`); did = true; continue; }
      if (t === 'LIFT') { toks.splice(i + 1, 0); no(ac, 'use TAXI and CTO: it departs from a runway.'); return; }
      sys(`${ac.cs} is a helicopter: “${t}” is not an instruction for it here. Try ${helpFor(ac)}.`); return;
    }
    if (did && !aiCtx) { renderSel(); renderStrips(true); }
  }
  const lev = q => { const n = +String(q).replace(/\D/g, ''); return n < 1000 ? n*100 : n; };
  const windSay = () => S.wx.spd < 1 ? 'calm' : `${S.wx.vrb ? 'variable' : String(S.wx.dir).padStart(3, '0') + ' degrees'} ${S.wx.spd} knots`;
  const turnOut = ac => { const e = END[ac.h.end], R = route(ac), d = angDiff(e.crs, brg(...e.at(0), ...R.gate)); return Math.abs(d) < 20 ? `straight out ${R.name}` : `${d > 0 ? 'right' : 'left'} turn out ${R.name}`; };
  const helpFor = ac => { const n = heliNext(ac); return n ? n.cmd : ac.airborne ? 'H, A, S, DCT, ORB or HO' : 'HP, RES or TAXI'; };
  function taxiOut(ac, to, via){
    const h = ac.h; let end = null, hold = null;
    if (to && END[to]) end = K.pads ? padEnd(to, true) : to; else if (to && HOLD[to]) { hold = to; end = Object.keys(K.ends).filter(e => Object.values(K.ends[e].holds).some(l => l.includes(to))).sort((a, b) => headOf(b) - headOf(a) || 0)[0]; if (END[pickEnd(ac, true)] && (K.ends[pickEnd(ac, true)].holds[sideOf(ac)] || []).includes(to)) end = pickEnd(ac, true); if (!end) return !no(ac, `${to} is not a holding point for a helicopter take-off.`); }
    else if (to) return !no(ac, `no runway or holding point ${to}.`); else end = pickEnd(ac, true);
    if (h.rules === 'IFR' && !END[end].main) return !no(ac, `is IFR (below visual minima): it departs from runway ${S.rwy}.`);
    if (END[end].main && end !== S.rwy) return !no(ac, `runway ${end} is not in use.`); if (shut(end)) return !no(ac, notNow(end));
    const n = nearNode(ac), face = null, L = hold ? [{ h: hold, r: hroute(n, HOLD[hold].id, { via }) }].filter(x => x.r) : depHoldsFor(ac, end); if (!L.length) return !no(ac, `can't get to ${RN(end)} from its apron.`);
    const x = L[0], R = via.length ? hroute(n, HOLD[x.h].id, { via }) || x.r : x.r, P = hpath(R, toM([ac.x, ac.y])); h.end = end; ac.hp = x.h; h.xok = []; ac.need = null; ac.cto = false; ac.state = 'TAXI';
    h.via = P.names; setPath(ac, P.m.slice(1).map(XY), 'TAXI', P.stops.map(s => ({ ...s, i: s.i - 1 })), 'HOLD');
    if (K.pads) { const w = nextTo(ac, ac.h.spot); if (w && !aiCtx) sys(`Careful: ${w.cs} is moving on the stand beside it.`, true); const tw = taxiWait(ac, end); if (tw && !aiCtx) sys(`Careful: ${tw.why}.`, true); roger(ac, `air taxi, hold ${HN(x.h)}`); return true; }
    roger(ac, `${airTx(ac) ? 'air taxi' : 'taxi'} holding point ${x.h}, ${RN(end)}${P.names.length ? ', via ' + P.names.join(', ') : ''}`, `holding point ${x.h}, ${RN(end)}${P.names.length ? ', via ' + P.names.join(', ') : ''}`); return true;
  }
  // a helicopter moving on a stand beside this one (no two may at once)
  const nextTo = (ac, spot) => K.adjacent && SPOT[spot] ? S.acs.find(o => { if (o === ac || !isHeli(o) || o.state !== 'TAXI') return false; return Object.values(SPOT).some(q => q.id !== spot && K.adjacent(q.id, spot) && dist(o.x, o.y, ...q.p)*1852 < 26); }) || null : null;
  function taxiIn(ac, via, quiet){
    const h = ac.h; if (!SPOT[h.spot] || (occSpot(h.spot) && occSpot(h.spot) !== ac)) { const s = freeSpot(h.apron); if (!s) { no(ac, 'no free parking on its apron: move something first, or give it another spot (SPOT).'); return; } h.spot = s.id; }
    const R = hroute(nearNode(ac), SPOT[h.spot].node, { via }); if (!R) { no(ac, `no way to ${h.spot} from here.`); return; } const P = hpath(R, toM([ac.x, ac.y])); h.xok = []; ac.need = null; ac.state = 'TAXI'; ac.taxiIn = true; h.via = P.names;
    setPath(ac, P.m.slice(1).map(XY), 'TAXI', P.stops.map(s => ({ ...s, i: s.i - 1 })), 'SPOT'); if (K.pads && !quiet && !aiCtx) { const w = taxiWait(ac, null); if (w) sys(`Careful: ${w.why}.`, true); } if (!quiet) roger(ac, `${airTx(ac) ? 'air taxi' : 'taxi'} to ${apronWord(ac)}${P.names.length ? ', via ' + P.names.join(', ') : ''}${P.stops.length ? `, hold short runway ${rwLabel(P.stops[0].rid)}` : ''}`);
  }
  { const f = commandRun; commandRun = function(str){
    const toks = String(str).trim().toUpperCase().replace(/\bTAXI\s+TO\b/g, 'TAXI').split(/\s+/).filter(Boolean);
    if (toks[0] === 'HELI') return deskCmd(toks.slice(1));
    let ac = findAc(toks[0]), own = !!ac; if (!ac) ac = S.sel; if (!isHeli(ac) || !S.acs.includes(ac)) return f(str);
    if (own) toks.shift(); if (toks[0] === ac.cs.toUpperCase()) toks.shift();
    if (!own && /^(OPS|FIRE|LVP|STBY|CHECK)/.test(toks[0] || '')) return f(str);
    if (toks.length === 1 && /^(REMOVE|DELETE|DEL)$/.test(toks[0])) return removeAc(ac);
    if (!toks.length) { if (!aiCtx) select(ac); return; }
    if (!aiCtx && aiOwns(ac)) takeOver(ac); if (!aiCtx) select(ac); return heliCmd(ac, toks); }; }
  // the desk's own commands: HELI 05 (a preferred runway), HELI AUTO, HELI BUSY / NORMAL / QUIET / OFF, HELI (opens it)
  function deskCmd(t){ const c = t[0]; if (!c) { heliDesk(true); return; }
    if (K.pads && (c === 'AUTO' || ((c === 'LAND' || c === 'DEP') && padsAll.includes(t[1])))) { if (c === 'AUTO') HELI.pad = { land: null, dep: null }; else { const k = c === 'LAND' ? 'land' : 'dep'; HELI.pad[k] = t[1] === padStd(k === 'dep') ? null : t[1]; } sys(`Helicopters: land on ${END[padFor(false)].say}, take off from ${END[padFor(true)].say}. Flights already cleared keep the pad they have.`); renderDesk(true); renderSel(); return; }
    if (c === 'AUTO') { HELI.pref = null; sys('Helicopter runway: by the wind.'); } else if (END[tlofToks([c])[0]] && !K.pads) { HELI.pref = tlofToks([c])[0]; sys(`Helicopters: ${RN(HELI.pref)}, where it can be used.`); } else if (c.toLowerCase() in HLVL) { HELI.level = c.toLowerCase(); try { localStorage.setItem('cw-heli', HELI.level); } catch (e) {} sys(`Helicopter traffic: ${HELI.level}.`); } else sys(K.pads ? `HELI, then LAND or DEP and a pad (${padsAll.join(', ')}), AUTO, or OFF, QUIET, NORMAL, BUSY.` : `HELI, then a runway (${[...new Set(Object.keys(END).filter(e => !END[e].main).map(SH))].join(', ')}), AUTO, or OFF, QUIET, NORMAL, BUSY.`); renderDesk(true); }
  // ═════════════ who works it, and the AI controllers ═════════════
  { const f = seatOf; seatOf = function(ac){ if (!isHeli(ac)) return f(ac); if (ac.state === 'PRE' || ac.handed || ac.h.idle) return null;
    if (ac.ground) return ac.hsAt || ac.onRwy || ac.h.on || ['HOLDPT', 'LINEUP', 'LINEDUP', 'TAKEOFF', 'ROLLOUT', 'VACATING'].includes(ac.state) ? 'TWR' : 'GND';
    return ac.freq === 'TWR' ? 'TWR' : ac.h.dir === 'OUT' ? 'DEP' : 'APP'; }; }
  const HAI = {
    GND(ac){ const n = ac.need || ''; if (!n || !aiDue(ac, n + ac.state)) return; const x = heliNext(ac); if (K.pads) { const o = nextTo(ac, ac.h.spot) || (ac.h.repo && S.acs.find(a => a !== ac && isHeli(a) && ['TAXI', 'VACATING', 'VACATED'].includes(a.state) && !a.h.repo)); const w = !o && /taxi/i.test(n) ? taxiWait(ac, ac.h.dir === 'OUT' ? pickEnd(ac, true) : null) : null; ac.aiWhy = o ? `${o.cs} moving` : w && w.why; if (o || w) return; } if (x) aiDo('GND', ac, x.cmd); },
    TWR(ac){ const n = ac.need || '', h = ac.h;
      if (/^Holding short/.test(n)) { const P = h.hs === K.main ? mainPicture(RW[K.main].lo) : { busy: depConflict(h.hs, ac), eta: 1e9 }; if (!P.busy && P.eta > 60 && aiDue(ac, n, 2, 5)) aiDo('TWR', ac, 'CROSS'); return; }
      if ((ac.state === 'HOLDPT' || ac.state === 'LINEDUP') && !ac.cto) { if (!aiDue(ac, 'rdy', 2, 5)) return; const w = threat(ac, h.end, true); ac.aiWhy = w && w.why; if (!w && !behind(ac)) aiDo('TWR', ac, 'CTO'); return; }
      if (/transfer/i.test(n)) { if (aiDue(ac, n, 2, 6)) aiDo('TWR', ac, 'HO'); return; }
      if (ac.airborne && (h.fin || h.app) && !ac.ctl && (K.pads ? padNM(ac) : h.fin ? h.fin.d : 9) < (h.rules === 'IFR' ? 3.5 : 1.2)) { const w = threat(ac, h.app || h.fin.end, false); ac.aiWhy = w && w.why; if (!w && aiDue(ac, 'ctl', 1, 3)) { aiDo('TWR', ac, 'CTL'); return; } if (w && h.fin && h.fin.d < (K.pads ? 0.1 : 0.3)) aiDo('TWR', ac, 'GA'); }
    },
    APP(ac){ const n = ac.need || '', h = ac.h;
      if (n === 'Request joining') { if (aiDue(ac, n, 3, 9)) aiDo('APP', ac, 'JOIN'); return; }
      if (n === 'Request approach' || (h.orb && h.join && !h.app && S.t - (h.reask || -999) > 45)) { if (!aiDue(ac, 'app' + (ac.h.apN || 0), 3, 7)) return; const e = pickEnd(ac, false), g = h.rules === 'IFR' && !ilsOk() ? 'weather below the ILS minima' : appGap(ac, e); ac.aiWhy = g; if (g) { if (!K.pads && !h.orb && dist(ac.x, ac.y, ...RADAR_REF) < 6 + (h.rules === 'IFR' ? 5 : 0)) aiDo('APP', ac, 'ORB'); return; } h.apN = (h.apN || 0) + 1; aiDo('APP', ac, 'APP ' + e); return; }
      if (/transfer/i.test(n)) { if (aiDue(ac, n, 2, 5)) aiDo('APP', ac, 'HO'); } },
    DEP(ac){ const n = ac.need || ''; if (ac.h.orb && ac.airborne) { if (aiDue(ac, 'res', 4, 9)) aiDo('DEP', ac, 'RES'); return; } if (/transfer/i.test(n) && aiDue(ac, n + 'x', 3, 9)) aiDo('DEP', ac, 'HO'); }
  };
  // a helicopter close behind another off the same runway waits for a mile and a half
  const behind = ac => S.acs.some(o => o !== ac && isHeli(o) && o.airborne && o.h.dir === 'OUT' && o.h.end === ac.h.end && dist(o.x, o.y, ac.x, ac.y) < (ac.h.rules === 'IFR' ? 3 : 0.8));
  // on to the approach: in IMC a gap in the aeroplanes' sequence on the main runway; visually, room behind the last one
  function appGap(ac, end){
    const h = ac.h, E = END[end], me = h.rules === 'IFR' ? (dist(ac.x, ac.y, ...plus(E.at(0), norm(E.crs + 180), K.ils.faf)) + K.ils.faf)/118*3600 : 0;
    for (const o of S.acs) { if (o === ac || !o.airborne || o.state === 'PRE') continue;
      if (isHeli(o)) { if (E.pad ? !o.h.app || END[o.h.app].id !== E.id : o.h.app !== end) continue; if (!(o.h.wps || o.h.fin)) continue; const d = o.h.fin ? o.h.fin.d : 3 + dist(o.x, o.y, ...E.at(0)); if (E.pad ? !o.h.fin && padNM(o) > 1.2 : h.rules === 'IFR' ? dist(o.x, o.y, ac.x, ac.y) < 5 || d > K.ils.faf : !o.h.fin) return `number two to ${o.cs}`; continue; }
      if (h.rules === 'IFR' && o.kind === 'ARR' && !o.handed && o.state !== 'MISSED' && o.app) { const t = etaTwr(o.mode === 'FINAL' ? finalDist(o) : estToGo(o, finOf(o)), o); if (Math.abs(t - me) < 150) return `a gap behind ${o.cs}`; } }
    return null;
  }
  const wrapAi = (nm, seat) => { const f = eval(nm); return ac => isHeli(ac) ? (HAI[seat](ac), true) : f(ac); };
  aiGround = wrapAi('aiGround', 'GND'); aiTower = wrapAi('aiTower', 'TWR'); aiApproach = wrapAi('aiApproach', 'APP'); aiDeparture = wrapAi('aiDeparture', 'DEP');
  // the aeroplanes' Tower: a helicopter about to use or cross the main runway is traffic to it
  { const f = arrNear; arrNear = function(R, skip){ const a = f(R, skip); if (R.id !== K.mainId) return a;
    for (const o of S.acs) { if (!isHeli(o) || o === skip) continue; const h = o.h; let t = null;
      if (o.airborne && h.fin && mainUse(END[h.fin.end], landRun(o, h.fin.end)) && (o.ctl || END[h.fin.end].main)) t = h.fin.d/70*3600 + 8;
      else if (o.cto && ['LINEUP', 'LINEDUP'].includes(o.state) && mainUse(END[h.end])) t = 15;
      if (K.tlof && t == null && o.airborne) { const q = mainOff(o); if (h.dir === 'OUT' && h.end && END[h.end].tlof && q < 0.35 && dist(o.x, o.y, ...RADAR_REF) < 1.8) t = 12; else if (h.app && END[h.app].tlof && !h.fin && !h.xw && q < 0.8 && q > -0.25) t = 20; }
      if (t != null && t < a.eta) { a.eta = t; a.nm = Math.min(a.nm, t/3600*110); a.opp = false; a.head = false; } }
    return a; }; }
  { const f = backOff; backOff = function(a, b){ return isHeli(a) || isHeli(b) ? false : f.apply(this, arguments); }; }
  // separation: helicopters flying visually see and avoid, so only a real closeness counts; IFR, the radar minimum
  { const f = APT.sepOk; APT.sepOk = function(a, b, d){ if (!isHeli(a) && !isHeli(b)) return f ? f.call(APT, a, b, d) : false; const out = x => isHeli(x) && x.h.dir === 'IN' && !x.h.join; if (out(a) || out(b)) return true;   // still outside controlled airspace, waiting for a clearance: its own lookout
   
    if (K.tlof && isHeli(a) !== isHeli(b)) { const x = isHeli(a) ? a : b, e = x.h.fin ? x.h.fin.end : ['TAKEOFF', 'CLIMB'].includes(x.state) && dist(x.x, x.y, ...RADAR_REF) < 1.2 ? x.h.end : null; if (e && END[e].tlof) return true; }   // beside the runway, seen from the tower
    const dz = Math.abs(a.alt - b.alt), v = x => isHeli(x) && x.h.rules !== 'IFR'; if (a.state === 'PRE' || b.state === 'PRE') return true;
    if (v(a) || v(b)) return !(d < 0.35 && dz < 300 && !(isHeli(a) && isHeli(b) && (a.h.fin || b.h.fin || a.state === 'CLIMB' || b.state === 'CLIMB')));
    const fan = x => x.kind === 'DEP' || (isHeli(x) && x.h.dir === 'OUT'); if (fan(a) && fan(b) && d > 1 && Math.abs(angDiff(a.trk ?? a.hdg, b.trk ?? b.hdg)) > 20) return true;   // departures on diverging tracks
    return d >= 2.5; }; }
  // ═════════════ strips, the flight panel and the map ═════════════
  { const f = stateLabel; stateLabel = function(ac){ if (!isHeli(ac)) return f(ac); const h = ac.h;
    return { PARKED: h.idle ? 'PARKED ' + h.spot : ac.clrd ? (h.taxiAsk ? 'ROTORS RUNNING' : 'STARTING') : h.spot, ONSPOT: 'ON ' + h.spot, TAXI: h.hs ? 'HOLDING SHORT ' + rwLabel(h.hs) : ac.held ? 'HOLDING' : h.dir === 'IN' ? 'TAXI ' + h.spot : 'TAXI ' + PSAY(ac.hp || '').toUpperCase(), HOLDPT: 'HOLDING ' + PSAY(ac.hp || '').toUpperCase(), LINEUP: 'LINING UP', LINEDUP: 'LINED UP', TAKEOFF: 'LIFTING', CLIMB: h.orb ? 'ORBITING' : ac.freq === 'TWR' ? 'AIRBORNE' : 'OUTBOUND', PRE: 'INBOUND', INBOUND: h.orb ? 'HOLDING OUTSIDE' : 'INBOUND', JOINING: h.xw ? 'WAITING TO CROSS' : h.orb ? 'ORBITING' : h.app ? 'APPROACH ' + PSAY(h.app).toUpperCase() : 'JOINING', FINAL: 'FINAL ' + (h.fin ? PSAY(h.fin.end).toUpperCase() : ''), MISSED: 'GO-AROUND', ROLLOUT: 'LANDED', VACATING: 'VACATING', VACATED: h.repo ? 'REFUELLED' : K.pads ? 'CLEAR OF PAD' : 'CLEAR OF RWY' }[ac.state] || ac.state; }; }
  { const f = phaseOf; phaseOf = function(ac){ if (!isHeli(ac)) return f(ac); if (ac.handed) return 'off'; const s = ac.state;
    return s === 'PRE' ? 'pend' : s === 'PARKED' ? 'push' : s === 'ONSPOT' ? 'stand' : s === 'HOLDPT' || ac.h.hs ? 'hold' : ['LINEUP', 'LINEDUP', 'TAKEOFF', 'ROLLOUT', 'VACATING'].includes(s) ? 'rwy' : ac.ground ? 'taxi' : s === 'FINAL' ? 'final' : ac.h.dir === 'IN' ? 'inb' : 'air'; }; }
  { const f = bayOf; bayOf = function(ac){ if (!isHeli(ac)) return f(ac); if (ac.handed) return 'done'; const s = ac.state;
    return s === 'PRE' ? 'pend' : s === 'PARKED' || s === 'ONSPOT' ? 'del' : s === 'HOLDPT' || ac.h.hs ? 'hold' : ['LINEUP', 'LINEDUP', 'TAKEOFF', 'ROLLOUT', 'VACATING', 'FINAL'].includes(s) ? 'rwy' : ac.ground ? 'gnd' : 'air'; }; }
  { const f = stripNext; stripNext = function(ac){ return isHeli(ac) ? (aiOwns(ac) || (ac.emerg && !ac.emerg.ack) ? null : heliNext(ac)) : f(ac); }; }
  const _clr = ac => ac.ctl && (ac.airborne || ac.h.on) ? 'CTL' : ac.cto && ac.ground ? 'CTO' : null;
  { const f = makeStrip; makeStrip = function(ac, doc = document){
    if (!isHeli(ac)) return f(ac, doc);
    const ai = aiOwns(ac), h = ac.h, d = doc.createElement('button'), c = _clr(ac); d.type = 'button';
    d.className = `strip HELI${h.med ? ' med' : ''}${ac.handed ? ' off' : ''}${S.sel === ac ? ' sel' : ''}${ac.need && !ai ? ' need' : ''}${ai ? ' ai' : ''}${ac.emerg && !ac.emerg.done ? ' emg' : ''}${c ? ' clr' : ''}`;
    d.innerHTML = '<span class="bar"></span><span class="c-a"><span class="cs"></span><span class="ty"></span></span><span class="c-b"><span class="rte"></span><span class="lv"></span></span><span class="c-c"><span class="stt"></span><span class="fq"></span></span>';
    const q = s => d.querySelector(s); q('.cs').textContent = ac.cs; q('.ty').textContent = `${ac.t} · ${h.pob} POB${h.rules ? ' · ' + h.rules : ''}`;
    q('.rte').textContent = h.dir === 'OUT' ? `› ${h.dest}` : `${h.dest} › ${h.spot}`; q('.rte').title = `${route(ac).name}`;
    q('.lv').textContent = ac.airborne ? `${Math.round(ac.alt/100)*100}${ac.tgtAlt && Math.abs(ac.tgtAlt - ac.alt) > 80 ? ' › ' + ac.tgtAlt : ''} ft · ${Math.round(dist(ac.x, ac.y, ...RADAR_REF))} NM` : h.dir === 'OUT' ? `${h.spot}${h.end ? ' › ' + SH(h.end) : ''}` : SH(h.end) || '';
    q('.stt').textContent = ac.need ? '◆ ' + ac.need : stateLabel(ac); q('.fq').textContent = ac.handed ? route(ac).next[0] : ac.ground || ac.freq === 'TWR' ? 'TWR' : 'HELI';
    const tag = (cl, tx) => { const k = doc.createElement('span'); k.className = cl; k.textContent = tx; q('.fq').append(' ', k); }; if (ai) tag('aik', 'AI ' + seatOf(ac)); if (c) tag('clrk', '✓ ' + c);
    if (ac.handed) { d.disabled = true; return d; } d.onclick = () => tapSelect(ac, true);
    const nx = stripNext(ac); if (nx) { const k = doc.createElement('span'); k.className = 'nx'; k.setAttribute('role', 'button'); k.tabIndex = 0; k.textContent = nx.label; k.title = `${nx.label}: ${ac.cs} ${nx.cmd}`; const go = e => { e.stopPropagation(); e.preventDefault(); command(`${ac.cs} ${nx.cmd}`); renderStrips(true); }; k.onclick = go; k.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') go(e); }; q('.c-c').appendChild(k); }
    return d; }; }
  // the pads to choose from, each by name, with where it is and what it is being used for; and, for an arrival, its stand
  const padUse = n => { const l = padNm(padFor(false)) === n, d = padNm(padFor(true)) === n; return l && d ? 'landing and take-off' : l ? 'landing' : d ? 'take-off' : 'not in use'; };
  function padPick(ac, dep){
    const h = ac.h, on = dep ? h.end : h.fin ? h.fin.end : h.app, best = padNm(pickEnd(ac, dep)), ready = dep ? ac.state !== 'PARKED' || ac.need === 'Ready to taxi' : !h.fin && h.join, ask = dep ? ac.need === 'Ready to taxi' : ac.need === 'Request approach';
    return `<div class="padpick"><span class="lbl">${dep ? 'Air taxi to which helipad for take-off?' : 'Approach to which helipad?'}</span><div>${padsAll.map(n => { const e = padEnd(n, dep), w = threat(ac, e, dep), sel = on && padNm(on) === n;
      return `<button type="button" data-pad="${n}" data-c="${dep ? 'TAXI' : 'APP'} ${n}" ${ready ? '' : 'disabled'} class="${sel ? 'on' : n === best && ask ? 'go' : ''}"><b>${n}</b><span>${END[n].say}</span><i>${(K.pads.where || {})[n] || ''}</i><i>${END[e].sea ? (dep ? 'Out over the sea' : 'In from the sea') : dep ? 'Take-off pad in use' : 'Landing pad in use'}</i><i class="${w ? 'req' : 'ok'}">${w ? esc(w.why) : 'Clear'}</i></button>`; }).join('')}</div></div>`;
  }
  // Orbit, and out of it again
  const orbBtn = (ac, b) => { const h = ac.h, r = canResume(ac) === true; return (r ? b('RES', h.orb ? 'Stop orbit, continue' : 'Resume route', true, 'go') : '') + (h.orb && r ? '' : b('ORB', h.orb ? 'Orbiting' : 'Orbit', !h.orb, h.orb ? 'on' : '')); };
  const spotPick = ac => { const h = ac.h, L = Object.values(SPOT).filter(s => s.id === h.spot || !occSpot(s.id)); return `<div class="standline"><span class="lbl">Stand</span><b>${h.spot}</b><span class="pref"></span><span class="pick"><select id="iSpot" aria-label="Assign stand"><option value="">Change stand…</option>${L.filter(s => s.id !== h.spot).map(s => `<option value="${s.id}">${s.id} · ${esc((K.aprons[s.ap] || {}).name || '')}</option>`).join('')}</select></span></div>`; };
  { const f = renderSel; renderSel = function(){
    HELI.padHot = null; const ac = S.sel; if (!isHeli(ac) || !S.acs.includes(ac)) { return f(); } if (ac.handed) { S.sel = null; return f(); }
    const el = $('sel'), h = ac.h, air = ac.airborne, R = route(ac), b = (c, l, on = true, k = '') => `<button class="${k}" data-c="${c}" ${on ? '' : 'disabled'}>${l}</button>`; el.classList.remove('empty');
    const nx = heliNext(ac), D = K.dests.find(d => d.n === h.dest);
    let x = `<div class="sel-head"><span class="cs HELI">${ac.cs}</span><span class="chip HELI">${h.idle ? 'Parked' : h.dir === 'OUT' ? 'Outbound' : 'Inbound'}</span><span class="chip">${stateLabel(ac)}</span>${h.med ? '<span class="chip med">Priority</span>' : ''}</div><div class="meta">${ac.perf.name} · ${esc((opOf(h.apron) || {}).name || '')}${h.dest ? ` · ${h.dir === 'OUT' ? 'to' : 'from'} ${esc(h.dest)}${D ? `, ${Math.round(dist(...D.p, ...RADAR_REF))} NM` : ''}` : ''}${h.pob ? ` · ${h.pob} on board` : ''} · sqk ${ac.sqk}<br>“${spoken(ac.cs)}”</div>`;
    if (ac.need) x += `<div class="needline${aiOwns(ac) ? ' ai' : ''}">◆ ${esc(ac.need)}</div>`;
    if (S.running && !EXERCISES[S.mode] && seatOf(ac)) { const k = seatOf(ac); x += aiOwns(ac) ? `<div class="ailine"><span><b>AI ${AI_NAME[k]}</b> is working this flight${ac.aiWhy ? `<i>Waiting: ${esc(ac.aiWhy)}</i>` : ''}</span><button data-ai="take" class="go">Take over</button></div>` : `<div class="ailine me"><span>You are working it as ${AI_NAME[k]}</span><button data-ai="give">Hand to AI</button></div>`; }
    if (!h.idle) x += `<div class="relline">${esc(R.name)} · ${h.rules || rulesNow()} · ${h.dir === 'OUT' ? `${(h.clrAlt || R.out).toLocaleString('en-GB')} ft, then ${esc(R.next[0])}` : `parking ${h.spot}`}</div>`;
    const e = h.fin ? h.fin.end : h.app || (h.dir === 'OUT' && h.end); if (e && !h.idle && ['HOLDPT', 'LINEDUP', 'LINEUP', 'FINAL', 'JOINING', 'TAXI'].includes(ac.state)) { const w = threat(ac, e, h.dir === 'OUT'); x += `<div class="relline ${w ? 'req' : 'ok'}">${K.pads ? END[e].say + ' (' + SH(e) + ')' : Cap(RN(e))}: ${w ? esc(w.why) : 'clear'}${END[e].xm != null && mainUse(END[e], h.dir === 'OUT' ? null : landRun(ac, e)) ? `, crosses ${rwLabel(K.main)}` : ''}</div>`; }
    if (K.pads && !h.idle) { if (air && h.dir === 'IN') x += padPick(ac, false); else if (!air && h.dir === 'OUT' && ac.clrd && ['PARKED', 'TAXI', 'HOLDPT'].includes(ac.state)) x += padPick(ac, true); if (h.dir === 'IN' && ac.state !== 'ONSPOT' && !h.repo) x += spotPick(ac); }
    if (h.idle) x += `<div class="meta">On ${h.spot}. No flight planned yet.</div>`;
    else if (air) {
      x += `<div class="readout"><span><b>${Math.round(ac.alt)}</b> ft → ${ac.tgtAlt ?? '–'}</span><span>HDG <b>${hdg3(ac.hdg)}</b></span><span>GS <b>${Math.round(ac.gs)}</b></span><span><b>${dist(ac.x, ac.y, ...RADAR_REF).toFixed(1)}</b> NM</span></div><div class="ctl"><label><span class="lbl">Heading</span><input id="iH" placeholder="270" inputmode="numeric"></label><label><span class="lbl">Altitude ×100</span><input id="iA" placeholder="20" inputmode="numeric"></label><label><span class="lbl">Speed</span><input id="iS" placeholder="100" inputmode="numeric"></label></div><div class="btns">`;
      if (h.dir === 'IN') { if (!h.join) x += b('JOIN', 'Joining clearance', true, 'go'); const es = K.pads ? [] : Object.keys(END).filter(q => END[q].main ? q === S.rwy : h.rules !== 'IFR' && K.ends[q] && K.ends[q].land !== false && !shut(q) && !K.pads), best = pickEnd(ac, false); if (h.join) x += es.map(q => b('APP ' + SH(q), (END[q].main && h.rules === 'IFR' ? APT.appShort + ' ' : '') + SH(q), true, h.app === q ? 'on' : q === best && !h.app ? 'go' : '')).join('');
        if (!K.oneFreq) x += b('HO', 'To Tower', ac.freq !== 'TWR' && !!h.app, ac.need === 'Transfer to Tower' ? 'go' : ''); x += b('CTL', 'Cleared to land', !!(h.app || h.fin), ac.ctl ? 'on' : /landing/.test(ac.need || '') ? 'go' : '') + orbBtn(ac, b) + b('GA', 'Go around', !!h.fin, 'danger'); }
      else x += b('HO', ac.freq === 'TWR' && !K.oneFreq ? `To ${K.unit[0]} ${K.unit[1]}` : `To ${R.next[0]} ${R.next[1]}`, true, /transfer/i.test(ac.need || '') ? 'go' : '') + orbBtn(ac, b);
      x += '</div>';
    } else {
      x += `<div class="readout"><span>GS <b>${gsKt(ac)}</b> kt</span>${h.path && h.via && h.via.length ? `<span>via <b>${h.via.join(' ')}</b></span>` : ''}</div><div class="btns">`;
      if (h.dir === 'OUT') { if (!ac.clrd) x += b('CLR', 'Clearance and start', ac.state === 'PARKED' && !!ac.need, 'go'); else { const best = pickEnd(ac, true); if (!K.pads && ['PARKED', 'TAXI', 'HOLDPT'].includes(ac.state)) x += Object.keys(END).filter(q => (END[q].main ? q === S.rwy : h.rules !== 'IFR' && !shut(q) && !K.pads) && depHoldsFor(ac, q).length).map(q => b('TAXI ' + SH(q), (K.pads ? 'Air taxi ' : 'Taxi ') + SH(q), ac.state !== 'PARKED' || ac.need === 'Ready to taxi', h.end === q ? 'on' : q === best && !h.end ? 'go' : '')).join('');
        x += b('LU', 'Line up', ['HOLDPT', 'TAXI'].includes(ac.state), ac.luq ? 'on' : '') + b('CTO', 'Cleared take-off', ['HOLDPT', 'LINEUP', 'LINEDUP', 'TAXI'].includes(ac.state) && !ac.cto, ac.cto ? 'on' : ac.state === 'HOLDPT' || ac.state === 'LINEDUP' ? 'go' : ''); if (ac.cto && ac.state !== 'TAKEOFF') x += b('CXL', 'Cancel take-off', true, 'danger'); } }
      else x += b('TAXI', (K.pads ? 'Air taxi to stand ' : 'Taxi to ') + h.spot, ac.state === 'VACATED', 'go');
      if (h.hs || h.path && h.path.stops.length) x += b('CROSS', 'Cross runway', !!h.hs || h.path.stops.some(s => s && !h.xok.includes(s.rid)), h.hs ? 'go' : ''); if (h.path && h.path.kind === 'TAXI') x += b(ac.held ? 'RES' : 'HP', ac.held ? 'Continue taxi' : 'Hold position'); x += '</div>';
    }
    el.innerHTML = x + '<div class="btns"><button data-rm="1" class="rm">Remove</button></div>'; el.onmouseover = K.pads ? ev => { const q = ev.target.closest && ev.target.closest('[data-pad]'); HELI.padHot = q ? q.dataset.pad : null; } : null; if (K.pads) el.onmouseleave = () => { HELI.padHot = null; }; const at = selStamp;
    { const q = $('iSpot'); if (q) q.onchange = () => q.value && command(`${ac.cs} SPOT ${q.value}`); }
    el.querySelectorAll('[data-ai]').forEach(q => q.onclick = () => { if (q.dataset.ai === 'take') takeOver(ac); else handToAi(ac); renderSel(); renderStrips(true); });
    el.querySelectorAll('button[data-c]').forEach(q => q.onclick = () => command(`${ac.cs} ${q.dataset.c}`)); el.querySelector('[data-rm]').onclick = () => { if (performance.now() - at < 900) return; if (confirm(`Remove ${ac.cs} from the session?`)) command(ac.cs + ' REMOVE'); };
    for (const [id, p] of [['iH', 'H'], ['iA', 'A'], ['iS', 'S']]) { const n = $(id); if (n) n.onkeydown = ev => { if (ev.key === 'Enter' && n.value.trim()) command(`${ac.cs} ${p}${n.value.trim()}`); }; }
  }; }
  // ── drawing ──
  const HC = { light: '#0b7a75', dark: '#5fe0cf' }, hcol = () => HC[C.name === 'dark' ? 'dark' : 'light'];
  const LOOK = ac => (opOf(ac.h.apron) || {}).look || ['#e9eef2', '#8aa0ad'];
  function shape(ac, X, Y, k, ring){
    const P = ac.perf, L = P.len || 16, r = (P.span || 14)/2, [a, b, stripe] = LOOK(ac); cx.save(); cx.translate(X, Y); cx.rotate(ac.hdg*D2R); cx.scale(k, k);
    const w = L*0.075, nose = L*0.27, tail = L*0.52; if (ac.airborne) { cx.fillStyle = 'rgba(0,0,0,.14)'; cx.beginPath(); cx.arc(2.5, 3, r, 0, 7); cx.fill(); }
    cx.fillStyle = b; cx.beginPath(); cx.moveTo(-w*0.55, L*0.12); cx.lineTo(w*0.55, L*0.12); cx.lineTo(w*0.22, tail); cx.lineTo(-w*0.22, tail); cx.closePath(); cx.fill(); cx.fillRect(-L*0.07, tail*0.9, L*0.14, L*0.03);   // boom and stabiliser
    cx.fillStyle = a; cx.strokeStyle = 'rgba(0,0,0,.5)'; cx.lineWidth = Math.max(0.12, 0.7/k); cx.beginPath(); cx.moveTo(0, -nose); cx.bezierCurveTo(w*1.25, -nose, w*1.3, -nose*0.3, w*1.2, L*0.08); cx.quadraticCurveTo(w, L*0.2, 0, L*0.21); cx.quadraticCurveTo(-w, L*0.2, -w*1.2, L*0.08); cx.bezierCurveTo(-w*1.3, -nose*0.3, -w*1.25, -nose, 0, -nose); cx.fill(); cx.stroke();
    if (stripe) { cx.fillStyle = stripe; cx.fillRect(-w*1.18, L*0.02, w*2.36, L*0.04); }
    cx.fillStyle = 'rgba(40,70,95,.85)'; cx.beginPath(); cx.moveTo(-w*0.8, -nose*0.62); cx.quadraticCurveTo(0, -nose*1.05, w*0.8, -nose*0.62); cx.quadraticCurveTo(0, -nose*0.5, -w*0.8, -nose*0.62); cx.fill();
    cx.fillStyle = b; cx.fillRect(-w*0.5, -L*0.04, w, L*0.14);
    const n = ac.t === 'EC45' || ac.t === 'EC35' || ac.t === 'S92' || ac.t === 'B429' ? 4 : 5, t = ac.h.rotor ? performance.now()/1000*14 : 0.4; if (ac.h.rotor) { cx.fillStyle = 'rgba(200,212,222,.24)'; cx.beginPath(); cx.arc(0, 0, r, 0, 7); cx.fill(); }
    cx.strokeStyle = ac.h.rotor ? 'rgba(120,130,140,.7)' : 'rgba(70,80,90,.95)'; cx.lineWidth = Math.max(0.35, 0.6/k); for (let i = 0; i < n; i++) { const q = t + i*2*Math.PI/n; cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(Math.cos(q)*r, Math.sin(q)*r); cx.stroke(); }
    if (ac.h.rotor && !ac.h.idle && Math.floor(S.t*1.2 + hash(ac.cs) % 7) % 2 === 0) { cx.fillStyle = 'rgba(255,40,40,.95)'; cx.beginPath(); cx.arc(0, L*0.06, Math.max(0.6, 1.4/k), 0, 7); cx.fill(); }
    cx.restore(); if (ring) { cx.strokeStyle = ring; cx.lineWidth = 1.4; cx.beginPath(); cx.arc(X, Y, L*k*0.62 + 3, 0, 7); cx.stroke(); }
  }
  { const f = drawAc; drawAc = function(ac){
    if (!isHeli(ac)) return f(ac); const sc = V.scale, X = sx(ac.x), Y = sy(ac.y); if (X < -200 || Y < -200 || X > W + 200 || Y > H + 200) return; const h = ac.h, m = sc/1852, sel = S.sel === ac;
    if (ac.ground && sc < 70) return; const conf = S.conflictSet.has(ac.cs), ai = aiOwns(ac), base = conf ? C.conf : sel ? C.sel : ac.handed ? C.off : ac.state === 'PRE' ? '#8b99a5' : h.med ? '#d42a2a' : hcol(), col = !sel && !conf && (ai || ac.handed) && base[0] === '#' ? lighter(base, 0.3) : base;
    if (!ac.ground && sc < 400) { cx.fillStyle = col; cx.globalAlpha = 0.4; for (const [a, b] of ac.hist) cx.fillRect(sx(a) - 1, sy(b) - 1, 2, 2); cx.globalAlpha = 1; }
    const k = Math.max(m, (ac.ground ? 7 : 17)/(ac.perf.len || 16)); shape(ac, X, Y, k, sel ? C.sel : conf ? C.conf : ac.need && !ai ? rgba('proc', .9) : ac.airborne ? col : null);
    if (h.idle && !sel) { if (sc > 900) { cx.fillStyle = rgba('lab', .6); cx.font = `9px ${FONT_D}`; cx.textAlign = 'center'; cx.fillText(ac.t, X, Y + (ac.perf.len || 16)*k*0.62 + 9); cx.textAlign = 'left'; } return; }
    let l2, l3 = ''; if (ac.ground) { l2 = `${ac.t} ${stateLabel(ac)}${ac.state === 'PARKED' ? '' : gndGs(ac)}`; if (ac.held) l3 = 'HOLD POSN'; else if (h.wait) l3 = 'GIVING WAY ' + h.wait; }
    else { const a = String(Math.max(0, Math.round(ac.alt/100))).padStart(3, '0'), tr = ac.vs > 200 ? '↑' : ac.vs < -200 ? '↓' : ' '; l2 = `${a}${tr}${h.fin ? SH(h.fin.end) : ac.tgtAlt != null ? String(Math.round(ac.tgtAlt/100)).padStart(3, '0') : ''} ${String(Math.round(ac.gs/10)).padStart(2, '0')}`; l3 = `${ac.t} ${h.dir === 'OUT' ? h.dest : h.app ? (END[h.app].tlof || 'R' + h.app) : ac.state === 'PRE' ? 'INBOUND' : h.dest}${ac.freq === 'TWR' ? ' T' : ''}`; }
    const c = _clr(ac); TAGS.jobs.push({ ac, X, Y, col, own: col, sel, l1: ac.cs + (ac.need && !ai ? ' ◆' : ''), l2, l3, ck: c ? '✓ ' + c : '', ai: ai ? 'AI ' + seatOf(ac) : '', need: !!ac.need && !ai, air: !ac.ground, quiet: ac.ground && ac.state === 'PARKED' && !ac.need, alert: conf, warn: !!(ac.held || h.wait) });
  }; }
  // the yellow lines painted: every lane but those on the runway side of the holding positions where the chart ends them (K.lineEnds)
  let YL = null, INN = new Set();
  function yellowLines(){
    if (YL) return YL; const ends = new Set((K.lineEnds || []).map(k => HOLD[k] && HOLD[k].id)), inn = INN;
    if (ends.size) { const q = Object.keys(node).filter(id => !ends.has(id) && onStrip(RW[K.main], node[id].m)); q.forEach(x => inn.add(x)); while (q.length) for (const { to } of adj[q.pop()]) if (!inn.has(to) && !ends.has(to)) { inn.add(to); q.push(to); } }
    const E = N.edges.filter(([a, b, nm]) => !nm.startsWith('RWY') && !inn.has(a) && !inn.has(b)).map(([a, b, , mid]) => ({ a, b, L: [node[a].m, ...mid, node[b].m].filter((q, i, l) => !i || seg(q, l[i-1]) > 0.3) })).filter(e => e.L.length > 1);
    // rounded as they are taxied: every way through a junction that isn't a sharp turn gets its curve, from the middle of one leg to the next's
    const mid = (p, q) => [(p[0] + q[0])/2, (p[1] + q[1])/2], at = {}, joins = [];
    for (const e of E) for (const [id, L] of [[e.a, e.L], [e.b, e.L.slice().reverse()]]) (at[id] ||= []).push({ e, k: id === e.a && L === e.L ? 'ca' : 'cb', q: L[1] });
    for (const id in at) for (let i = 0; i < at[id].length; i++) for (let j = i + 1; j < at[id].length; j++) { const x = at[id][i], y = at[id][j], o = node[id].m;
      if (HOLD[id] || Math.abs(angDiff(brg(...x.q, ...o), brg(...o, ...y.q))) > 60) continue; x.e[x.k] = y.e[y.k] = true; joins.push([mid(x.q, o), ...roundPts([x.q, o, y.q], BEND).pts.slice(1, -1), mid(o, y.q)]); }
    return YL = E.map(({ L, ca, cb }) => { const P = roundPts(L, BEND).pts.slice(), n = L.length; if (ca) P[0] = mid(L[0], L[1]); if (cb) P[P.length-1] = mid(L[n-1], L[n-2]); return P; }).concat(joins)
      .concat(K.lineRuns || []);   // and the lines the chart carries along a runway, in metres
  }
  // the lines from the holding positions onto the runways: along the surveyed lines, then beside the runway's centreline for a set distance
  // past where they meet it (0.9 m to the side they came from; 60 m on the main runway, 30 m on the short ones), as aerodromes paint them
  let RL = null;
  function leadLines(){
    if (RL) return RL; yellowLines(); RL = [];
    for (const [a, b, nm, mid] of N.edges) { if (nm.startsWith('RWY') || !(INN.has(a) || INN.has(b)) || (K.noLead || []).some(q => q.includes(a) && q.includes(b))) continue;
      const L = [node[a].m, ...mid, node[b].m];
      for (const end of [1, 0]) { const id = end ? b : a, rx = adj[id].filter(x => x.nm.startsWith('RWY')); if (!rx.length || !INN.has(id) || adj[id].filter(x => !x.nm.startsWith('RWY')).length > 1) continue; if (!end) L.reverse();   // (two lanes meeting there: it goes straight over)
        const q = L[L.length - 1], p = L[L.length - 2], h = brg(p[0], p[1], q[0], q[1]); let best = null;
        for (const x of rx) { const r = RW[N.runways.find(r => x.nm === 'RWY' + r.id)?.id]; if (!r) continue; const E = END[r.lo]; for (const e of [E, r.hi && END[r.hi]]) { if (!e) continue; const d = Math.abs(angDiff(h, e.crs)); if (d < 50 && (!best || d < best.d)) best = { d, e, r }; } }
        if (best) { const e = best.e, m = e.m(q), run = e.main ? 60 : 30; if (m > 25 && m + run < e.len) { const o = e.off(L[Math.max(0, L.length - 4)]), s = Math.sign(o)*0.9, at = (m, o) => toM(e.at(m, o)); L[L.length - 1] = at(m, s); L.push(at(m + run/2, s), at(m + run, s)); } }
        if (!end) L.reverse(); }
      RL.push(L); }
    for (const [from, end, m] of K.leadOn || []) {   // a line that isn't surveyed: from a holding position onto a runway, m metres from its start
      const E = END[end], H = HOLD[from].m, m0 = E.m(H), o0 = E.off(H), s = Math.sign(o0)*0.9, L = []; for (let i = 0; i <= 10; i++) { const t = i/10, w = 1 - t; L.push(toM(E.at(w*w*m0 + 2*w*t*m0 + t*t*m + 2*w*t*(m - m0)*0.35, w*w*o0 + 2*w*t*s + t*t*s))); } L.push(toM(E.at(m + 30, s))); RL.push(L); }
    return RL;
  }
  // (broken where they would cross a runway's number)
  HELI.paintLeads = w => { const P = q => { const p = XY(q); return [sx(p[0]), sy(p[1])]; }, box = [];
    for (const e in END) { const E = END[e], [m0, m1, z] = E.main ? [(E.thr || 0) + 48, (E.thr || 0) + 74, 11] : [2, 32, 9]; box.push([[m0, -z], [m1, -z], [m1, z], [m0, z]].map(([m, o]) => { const p = E.at(m, o); return [sx(p[0]), sy(p[1])]; })); }
    cx.save(); clipOut(box); groundLines(w, () => leadLines().forEach(L => strokeSmooth(L.map(P)))); cx.restore(); };
  // the helicopter runways, taxiways and aprons that the aeroplanes' chart doesn't have, under everything else
  function drawField(){
    const sc = V.scale; if (sc <= 70) return; const IMG = typeof mapImagery === 'function' && mapImagery(), m = sc/1852, P = q => { const p = XY(q); return [sx(p[0]), sy(p[1])]; };
    const line = pts => { cx.beginPath(); pts.forEach((q, i) => cx[i ? 'lineTo' : 'moveTo'](...P(q))); }; cx.save(); cx.lineCap = cx.lineJoin = 'round';
    // (over the street map, which has the aprons already, only the taxiways: at their width, like the aeroplanes')
    if (!IMG) for (const a of K.paved || []) { line(a); cx.closePath(); cx.fillStyle = C.concrete; cx.fill(); }
    if (!K.paintTop) for (const pass of [[C.gShoulder || C.grass, 21], [C.asphalt, 16]]) { cx.strokeStyle = pass[0]; cx.lineWidth = Math.max(1, pass[1]*m); for (const [a, b, nm, mid] of N.edges) { if (nm.startsWith('RWY') || nm === 'spot' || (K.noLead || []).some(q => q.includes(a) && q.includes(b)) || IMG && (pass[1] > 16 || !(K.onMap || (() => false))(nm))) continue; line([node[a].m, ...mid, node[b].m]); cx.stroke(); } }
    cx.restore();
  }
  // the helicopter runways' surface and markings. An airport's own drawing calls HELI.paintRunways() under its main runway, so that one's
  // paint and the signs lie over it; otherwise they go on top
  function paintRunways(){
    const sc = V.scale, m = sc/1852, P = q => { const p = XY(q); return [sx(p[0]), sy(p[1])]; }; if (sc <= 70) return; cx.save(); cx.setLineDash([]);
    for (const a of [...(K.twyPave || []), ...(K.rwyPave || [])]) { cx.fillStyle = (K.twyPave || []).includes(a) ? C.asphalt : C.rwy; cx.beginPath(); a.forEach((q, i) => cx[i ? 'lineTo' : 'moveTo'](...P(q))); cx.closePath(); cx.fill(); }
    for (const r of N.runways) { if (r.id === K.main || r.pad || r.tlof) continue; const E = END[r.lo], L = E.len, w = r.w || 23, q = (a, o) => { const p = E.at(a, o); return [sx(p[0]), sy(p[1])]; }, quad = (a, b, o, z) => { cx.beginPath(); cx.moveTo(...q(a, o)); cx.lineTo(...q(b, o)); cx.lineTo(...q(b, z)); cx.lineTo(...q(a, z)); cx.closePath(); };
      cx.fillStyle = C.rwy; quad(0, L, -w/2, w/2); cx.fill();
      if (sc > 200) for (const [e, F] of [[r.lo, END[r.lo]], [r.hi, END[r.hi]]]) { if (!e) continue; const p = F.at(F.thr || 0), X = sx(p[0]), Y = sy(p[1]); cx.save(); cx.translate(X, Y); cx.rotate(F.crs*D2R);   // as charted: a bar at the threshold, the number, an H beyond it, and no centreline
        cx.fillStyle = C.paint; cx.fillRect(-w*0.42*m, -3*m, w*0.84*m, Math.max(1, 1.8*m)); cx.font = `700 ${Math.max(8, 12*m)}px ${FONT_L}`; cx.textAlign = 'center'; cx.fillText(e, 0, -7*m); cx.fillText('H', 0, -19*m); cx.restore(); }
    }
    // a touchdown spot painted on a runway (K.aim: the landing end, a holding position on the runway, how far on from it to the end)
    if (K.aim && sc > 200) { const E = END[K.aim[0]], d0 = E.len - E.m(HOLD[K.aim[1]].m), p = E.at(E.len - d0 - (E.len - d0)*K.aim[2]), X = sx(p[0]), Y = sy(p[1]), z = 11*m;
      cx.save(); cx.translate(X, Y); cx.rotate(E.crs*D2R); cx.strokeStyle = cx.fillStyle = C.paint; cx.lineWidth = Math.max(0.7, 0.4*m); cx.setLineDash([3*m, 2*m]); cx.strokeRect(-z, -z, 2*z, 2*z); cx.setLineDash([]); cx.beginPath(); for (let i = 0; i < 4; i++) cx[i ? 'lineTo' : 'moveTo'](Math.sin(i*120*D2R)*z*0.85, -Math.cos(i*120*D2R)*z*0.85); cx.stroke();
      cx.font = `700 ${Math.max(6, 9*m)}px ${FONT_L}`; cx.textAlign = 'center'; cx.fillText('H', 0, 3.2*m); cx.restore(); }
    cx.restore();
  }
  HELI.paintRunways = () => { HELI.under = true; paintRunways(); };
  // each pad's sign beside it: its letters and, closer in, its name and what it is used for. The one the selected flight is going to has a ring
  function padSigns(P, m, sc){
    const a = S.sel, mine = isHeli(a) && !a.h.idle && !a.handed ? padNm(a.airborne && a.h.dir === 'OUT' ? '' : a.h.fin ? a.h.fin.end : a.h.app || (a.h.dir === 'OUT' ? a.h.end : a.airborne ? a.h.exp : '')) : '', hot = HELI.padHot, full = sc > 420;
    for (const n of padsAll) { const E = END[n], [X, Y] = P(E.c), u = padUse(n), z = (K.pads.lab || {})[n] || [1, 0], col = u === 'not in use' ? '#5c6670' : /^landing/.test(u) ? '#0a7d4b' : '#1f5fbf', r = Math.max(9, 21*m), on = mine === n || hot === n;
      cx.save(); cx.setLineDash([]); if (on) { cx.strokeStyle = C.pv; cx.lineWidth = hot === n ? 4 : 3; cx.beginPath(); cx.arc(X, Y, r, 0, 7); cx.stroke(); }
      cx.textAlign = 'left'; cx.font = `700 13px ${FONT_L}`; const t = Cap(u), wn = cx.measureText(n).width + 12; let w = wn; if (full) { const q = cx.measureText(E.say).width; cx.font = `600 11px ${FONT_L}`; w += Math.max(q, cx.measureText(t).width) + 14; }
      const hh = full ? 34 : 19, x = z[0] < 0 ? X - r - 8 - w : X + r + 8, y = Y - hh/2 + z[1]*(r*0.6 + hh/2);
      cx.fillStyle = full ? 'rgba(14,18,23,.88)' : col; cx.fillRect(x, y, w, hh); cx.fillStyle = col; cx.fillRect(x, y, wn, hh); cx.strokeStyle = on ? C.pv : 'rgba(255,255,255,.75)'; cx.lineWidth = on ? 2 : 1; cx.strokeRect(x, y, w, hh);
      cx.fillStyle = '#fff'; cx.font = `700 13px ${FONT_L}`; cx.fillText(n, x + 6, y + hh/2 + 4.5); if (full) { cx.fillText(E.say, x + wn + 7, y + 15); cx.font = `600 11px ${FONT_L}`; cx.fillStyle = 'rgba(255,255,255,.82)'; cx.fillText(t, x + wn + 7, y + 28); }
      cx.restore(); }
  }
  function drawFieldTop(){
    const sc = V.scale, m = sc/1852, P = q => { const p = XY(q); return [sx(p[0]), sy(p[1])]; }; cx.save();
    if (sc <= 70) { if (sc > 14) { cx.strokeStyle = rgba('rwyOut', .6); cx.lineWidth = 1.4; for (const r of N.runways) if (r.id !== K.main) { cx.beginPath(); cx.moveTo(...P(r.a)); cx.lineTo(...P(r.b)); cx.stroke(); } } cx.restore(); return; }
    if (!HELI.under) paintRunways();
    if (K.paintTop) K.paintTop(P, m, sc); if (K.pads) padSigns(P, m, sc);
    else if (sc > 260) { cx.strokeStyle = C.yellow; cx.globalAlpha = 0.8; cx.lineWidth = Math.max(0.7, 0.25*m); for (const L of yellowLines()) { cx.beginPath(); L.forEach((z, i) => cx[i ? 'lineTo' : 'moveTo'](...P(z))); cx.stroke(); } cx.globalAlpha = 1;
      for (const s of Object.values(SPOT)) { const [X, Y] = P(s.m), r = 9.5*m; cx.strokeStyle = C.yellow; cx.lineWidth = Math.max(0.8, 0.5*m); cx.beginPath(); cx.arc(X, Y, r, 0, 7); cx.stroke(); cx.fillStyle = C.paint; cx.textAlign = 'center'; cx.font = `700 ${Math.max(8, 7*m)}px ${FONT_L}`; cx.fillText('H', X, Y + 2.6*m); if (sc > 700) { cx.fillStyle = rgba('lab', .85); cx.font = `600 9px ${FONT_D}`; cx.fillText(s.id, X, Y - r - 3); } cx.textAlign = 'left'; } }
    if (sc > 420) { cx.font = `600 10px ${FONT_D}`; cx.textAlign = 'center'; for (const x of Object.values(HOLD)) { if (HOLDS[x.nm] || !x.guard) continue; const [X, Y] = P(x.m); cx.fillStyle = '#b3261e'; const w = cx.measureText(x.nm).width + 6; cx.fillRect(X - w/2, Y - 17, w, 12); cx.fillStyle = '#fff'; cx.fillText(x.nm, X, Y - 7.5); } cx.textAlign = 'left'; }
    if (sc > 160) { cx.font = `600 11px ${FONT_L}`; cx.fillStyle = rgba('lab', .55); cx.textAlign = 'center'; for (const a in K.aprons) { const L = Object.values(SPOT).filter(s => s.ap === a); if (!L.length || K.aprons[a].nolabel) continue; const c = [L.reduce((t, s) => t + s.m[0], 0)/L.length, L.reduce((t, s) => t + s.m[1], 0)/L.length], o = K.aprons[a].lab || [0, 0], [X, Y] = P([c[0] + o[0], c[1] + o[1]]); cx.fillText(K.aprons[a].name, X, Y); } cx.textAlign = 'left'; }
    cx.restore();
  }
  // offshore: the routes, the visual reporting points and the installations
  function drawOffshore(){
    if (!S.showProc) return; const sc = V.scale; if (sc > 260) return; const col = hcol(), R = RADAR_REF; cx.save(); cx.font = `10px ${FONT_D}`;
    for (const z of K.airspace || []) { cx.strokeStyle = rgba('proc', .55); cx.globalAlpha = z.base ? 0.5 : 0.85; cx.lineWidth = z.base ? 1 : 1.4; cx.setLineDash([9, 4]); cx.beginPath(); z.pts.forEach((p, i) => cx[i ? 'lineTo' : 'moveTo'](sx(p[0]), sy(p[1]))); cx.closePath(); cx.stroke(); cx.setLineDash([]);
      if (sc > 9 && sc < 120) { const t = z.pts.reduce((a, b) => b[1] > a[1] ? b : a); cx.fillStyle = rgba('lab', .55); cx.globalAlpha = 1; cx.fillText(`${z.name} ${z.base ? z.base.toLocaleString('en-GB') + ' ft' : 'SFC'}`, sx(t[0]) + 4, sy(t[1]) + 12); } }
    cx.globalAlpha = 1;
    if (K.draw) for (const l of K.draw()) { const mine = S.sel && isHeli(S.sel) && !S.sel.h.idle && (route(S.sel).lines || []).includes(l.name), P = l.pts.map(p => [sx(p[0]), sy(p[1])]); cx.strokeStyle = col; cx.globalAlpha = mine ? 0.95 : l.faint ? 0.16 : 0.32; cx.lineWidth = mine ? 1.8 : 1; cx.setLineDash(l.dir === 'IN' ? [3, 4] : l.dir === 'OUT' ? [] : [10, 5]); cx.beginPath(); P.forEach((q, i) => cx[i ? 'lineTo' : 'moveTo'](...q)); cx.stroke(); cx.setLineDash([]);
      // its name on the line, part of the way out, turned to read along it
      if (sc > (l.min || 3.2)) { const f = l.at ?? 0.4, A = l.pts[l.pts.length-2], B = l.pts[l.pts.length-1], X = sx(A[0] + (B[0]-A[0])*f), Y = sy(A[1] + (B[1]-A[1])*f); if (X > 0 && Y > 0 && X < W && Y < H) { let g = Math.atan2(sy(B[1]) - sy(A[1]), sx(B[0]) - sx(A[0])); if (Math.abs(g) > Math.PI/2) g += Math.PI; cx.save(); cx.translate(X, Y); cx.rotate(g); cx.globalAlpha = mine ? 1 : 0.7; cx.fillStyle = col; cx.textAlign = 'center'; cx.fillText(l.name + (l.dir === 'IN' ? ' in' : l.dir === 'OUT' ? ' out' : ''), 0, -3); cx.restore(); } } }
    else for (const r of K.routes) { const F = K.dests.filter(d => d.r === r.id && (d.svc || 'offshore') === 'offshore'); if (!F.length && !r.show) continue; const far = r.far || (F.length ? [F.reduce((a, d) => a + d.p[0], 0)/F.length, F.reduce((a, d) => a + d.p[1], 0)/F.length] : r.gate), mine = S.sel && isHeli(S.sel) && S.sel.h.route === r.id;
      cx.strokeStyle = col; cx.globalAlpha = mine ? 0.9 : 0.32; cx.lineWidth = mine ? 1.8 : 1.1; cx.setLineDash([10, 5]); cx.beginPath(); cx.moveTo(sx(R[0]), sy(R[1])); cx.lineTo(sx(r.gate[0]), sy(r.gate[1])); cx.lineTo(sx(far[0]), sy(far[1])); cx.stroke(); cx.setLineDash([]); cx.globalAlpha = mine ? 1 : 0.75; cx.fillStyle = col; const g = r.lab || plus(r.gate, brg(...r.gate, ...far), 40/sc); if (sc > 4) cx.fillText(r.name, sx(g[0]) + 4, sy(g[1]) - 4); }
    cx.globalAlpha = 1; if (sc > 9) for (const v in K.vrps || {}) { const [X, Y] = [sx(K.vrps[v][0]), sy(K.vrps[v][1])]; cx.strokeStyle = col; cx.lineWidth = 1.2; cx.beginPath(); cx.moveTo(X, Y - 5); cx.lineTo(X + 5, Y + 4); cx.lineTo(X - 5, Y + 4); cx.closePath(); cx.stroke(); cx.fillStyle = col; cx.globalAlpha = 0.8; if (sc > 16) cx.fillText(v, X + 7, Y + 4); cx.globalAlpha = 1; }
    const seen = []; for (const d of K.dests) { const X = sx(d.p[0]), Y = sy(d.p[1]); if (X < -20 || Y < -20 || X > W + 20 || Y > H + 20) continue; if (d.svc === 'hems') { if (sc < 6) continue; cx.fillStyle = '#d42a2a'; cx.fillRect(X - 1, Y - 4, 2, 8); cx.fillRect(X - 4, Y - 1, 8, 2); if (sc > 12) cx.fillText(d.n, X + 7, Y + 3); continue; }
      cx.fillStyle = C.name === 'dark' ? '#ffb454' : '#a8510a'; cx.fillRect(X - 3, Y - 3, 6, 6); cx.fillStyle = 'rgba(255,255,255,.9)'; cx.fillRect(X - 1, Y - 1, 2, 2); if (sc > 2.2 && !seen.some(q => Math.abs(q[0] - X) < 62 && Math.abs(q[1] - Y) < 11)) { seen.push([X, Y]); cx.fillStyle = rgba('lab', .8); cx.fillText(d.n, X + 6, Y + 3); } }
    cx.restore();
  }
  // the way still to go of the selected helicopter, dashed as an aeroplane's is, at any zoom and until it is down: through the points left to its
  // pad, spot or runway (the one to expect, until it has its approach), or out to where it is going; on the ground, its way to the pad or the stand
  function pathAhead(ac){
    // the turn in to a visual final as it will be flown, from the last point before it
    const turnIn = (out, x) => { const E = END[x], n = out.length, q = plus(E.pad ? XY(E.c) : E.at(tdOf(E)), norm(E.crs + 180), E.pad ? 0.36 : 0.7); if (n > 1 && ac.h.rules !== 'IFR' && (E.pad || E.tlof) && dist(...out[n-1], ...q) > 0.25) out.push(...curveTo(out[n-1], brg(...out[n-2], ...out[n-1]), q, E.crs, 0.15).filter((z, i) => i && i % 3 === 0).map(z => [z[0], z[1]]), q); };
    const h = ac.h, L = h.ln || [], out = [[ac.x, ac.y]], near = (p, q) => dist(...p, ...q) < 0.02; for (let i = 0; i < L.length; i += 2) out.push([L[i], L[i+1]]);
    if (ac.ground) { const to = ac.state === 'VACATING' ? 'clear of the pad' : h.dir === 'OUT' ? PSAY(ac.hp || SH(h.end) || '') : (K.pads ? 'stand ' : '') + h.spot; return ac.state === 'TAKEOFF' || out.length < 2 ? (ac.state === 'TAKEOFF' && route(ac) ? { pts: [out[0], ...route(ac).pts.slice((END[h.end] || {}).sea ? 1 : 0).map(q => q.p)], what: h.dest, air: true } : null) : { pts: out, what: ac.state === 'LINEUP' ? 'line up' : (airTx(ac) ? 'air taxi to ' : 'taxi to ') + to }; }
    if (h.dir === 'OUT' && ac.state !== 'MISSED') { if (h.hdg != null) return { pts: [out[0], plus(out[0], h.hdg, 3)], what: 'heading ' + hdg3(h.hdg) }; if (out.length < 2 && DEST[h.dest]) out.push(DEST[h.dest].p); return { pts: out, what: h.dest }; }
    const e = h.fin ? h.fin.end : h.app; if (h.hdg != null && !h.fin) return { pts: [out[0], plus(out[0], h.hdg, 3)], what: 'heading ' + hdg3(h.hdg) };
    if (!e) {   // not cleared for the approach yet: on along its route
      const R = route(ac), x = h.join ? h.exp : pickEnd(ac, false); if (!R || !END[x]) return { pts: out, what: '' };
      if (K.pads) { const at = out.length > 1 ? R.pts.findIndex(q => near(q.p, out[out.length-1])) : h.ps ? R.pts.findIndex(q => q.id === h.ps) : -1; for (const q of R.pts.slice(at + 1, END[x].sea ? -1 : undefined)) out.push(q.p); if (END[x].sea) out.push(plus(XY(END[x].c), K.pads.sea, 0.8)); turnIn(out, x); out.push(XY(END[x].c)); }
      else out.push(END[x].at(tdOf(END[x]))); return { pts: out, what: 'expect ' + (END[x].pad ? END[x].say : RN(x)) }; }
    if (!h.cv && !h.fin && END[e].pad && out.length > 2) { out.pop(); turnIn(out, e); } out.push(END[e].pad ? XY(END[e].c) : END[e].at(tdOf(END[e]))); return { pts: out, what: END[e].pad ? 'land on ' + END[e].say : RN(e), on: !!h.cv || !!h.fin };
  }
  function drawAhead(ac){ if (!isHeli(ac) || ac.h.idle || ac.handed || ac.state === 'PRE') return; const A = pathAhead(ac); if (!A || A.pts.length < 2 || (ac.ground && !A.air && V.scale < 100)) return; if (!ac.ground && !A.on && typeof flyArcs === 'function') A.pts = flyArcs(A.pts, 0.15); drawPreview({ pts: A.pts, label: K.pads && !ac.ground && ac.h.dir === 'IN' && V.scale > 70 ? null : `${ac.cs} · ${A.what}`, thin: !ac.ground || !!A.air }); }
  { const f = drawAirRoute; drawAirRoute = function(ac){ return isHeli(ac) ? drawAhead(ac) : f.apply(this, arguments); }; }
  const drawTaxi = () => { if (isHeli(S.sel) && S.sel.ground) drawAhead(S.sel); };
  { const f = APT.drawAirport; if (f) APT.drawAirport = function(){ drawField(); f.apply(this, arguments); drawFieldTop(); }; else { const g = drawAirport; drawAirport = function(){ drawField(); g(); drawFieldTop(); }; } }
  { const f = drawVfr; drawVfr = function(){ drawOffshore(); drawTaxi(); f(); }; }
  // ═════════════ the helicopter desk: what is coming, what is going, routes and levels ═════════════
  { const st = document.createElement('style'); st.textContent = `
.chip.HELI, .sel-head .cs.HELI { color: #0b7a75; } .chip.HELI { border-color: rgba(11,122,117,.4); } .chip.med { color: #fff; background: #c62828; border-color: #c62828; }
body.theme-dark .chip.HELI, body.theme-dark .sel-head .cs.HELI, .tabbed #sel .sel-head .cs.HELI { color: #5fe0cf; }
.app button.strip.HELI { background: #d9efec; border-color: #a5cfca; } .strip.HELI .bar { background: #0b7a75; } .strip.HELI.med .bar { background: #c62828; }
.app.tabbed button.strip.HELI { background: #bfe3de; color: #111821; } .tabbed .strip.HELI .ty, .tabbed .strip.HELI .lv, .tabbed .strip.HELI .fq { color: #34504d; }
.heli-desk { position: absolute; top: 56px; right: 12px; width: min(520px, calc(100% - 24px)); max-height: calc(100% - 80px); overflow: auto; z-index: 30; background: var(--panel); color: var(--ink); border: 1px solid var(--line-2); border-radius: 8px; padding: 12px 14px; box-shadow: 0 10px 30px rgba(8,20,36,.22); font-size: 12.5px; }
.heli-desk[hidden] { display: none; } .heli-desk header { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; } .heli-desk header b { font-size: 14px; } .heli-desk header button { margin-left: auto; border: 0; background: none; color: inherit; font-size: 20px; line-height: 1; min-width: 32px; min-height: 32px; cursor: pointer; }

.padpick { margin: 8px 0 2px; } .padpick > .lbl { display: block; margin-bottom: 5px; } .padpick > div { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.padpick button { display: flex; flex-direction: column; align-items: flex-start; gap: 1px; text-align: left; white-space: normal; padding: 8px 10px; border-radius: 7px; border: 1px solid var(--line-2); background: var(--panel-2); color: var(--ink); font: inherit; cursor: pointer; min-width: 0; }
.tabbed #sel > .padpick { order: 4; } .tabbed .padpick button { min-height: 84px; }
.padpick button b { font: 700 20px/1.1 var(--font-data); } .padpick button span { font-weight: 700; font-size: 13.5px; } .padpick button i { font-style: normal; font-size: 11.5px; line-height: 1.35; opacity: .85; overflow-wrap: anywhere; }
.padpick button i.ok { color: var(--ok); } .padpick button i.req { color: var(--warn); } .padpick button.go { background: var(--ok); border-color: var(--ok); color: #06170f; } .padpick button.go i.ok, .padpick button.go i.req { color: inherit; font-weight: 700; }
.padpick button.on { border-color: var(--accent); box-shadow: inset 0 0 0 1.5px var(--accent); } .padpick button:disabled { opacity: .55; cursor: default; } .padpick button:hover:not(:disabled) { border-color: var(--accent); }
.heli-desk .pdr { display: flex; align-items: center; flex-wrap: wrap; gap: 5px; flex-basis: 100%; } .heli-desk .pd { min-width: 86px; color: var(--dim); font-size: 12px; }
.heli-desk .hr { font-weight: 600; color: var(--ok); } .heli-desk .hr.SVFR { color: var(--warn); } .heli-desk .hr.IFR { color: var(--alert); }
.heli-desk .hd-row { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; margin: 5px 0; } .heli-desk .hd-row .lbl { min-width: 58px; } .heli-desk .hd-row button { padding: 4px 9px; border: 1px solid var(--line-2); border-radius: 5px; background: var(--panel-2); color: inherit; font: 600 12px/1.3 var(--font-data); cursor: pointer; } .heli-desk .hd-row button.on { background: #0b7a75; border-color: #0b7a75; color: #fff; }
.heli-desk h5 { margin: 12px 0 4px; font-size: 12.5px; } .heli-desk h5 i { font-style: normal; color: var(--dim); margin-left: 6px; } .heli-desk table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; } .heli-desk th { text-align: left; font-weight: 500; color: var(--dim); font-size: 11px; padding: 2px 6px 2px 0; } .heli-desk td { padding: 4px 6px 4px 0; border-top: 1px solid var(--line); }
.heli-desk tr[data-cs], .heli-desk tr[data-far] { cursor: pointer; } .heli-desk tr.need td:last-child { color: var(--warn); font-weight: 600; } .heli-desk tr.sel td { background: var(--panel-2); } .heli-desk summary { margin-top: 12px; cursor: pointer; font-weight: 600; } .heli-desk .empty { color: var(--dim); margin: 2px 0; }
`; document.head.appendChild(st); }
  const box = document.createElement('div'); box.className = 'heli-desk'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Helicopter desk');
  { const w = document.querySelector('.scopewrap') || document.body; w.appendChild(box); }
  const btn = document.createElement('button'); btn.id = 'tgHeli'; btn.type = 'button'; btn.textContent = 'Helicopters'; btn.title = 'The helicopter desk: inbounds, departures, routes and the runway for them'; { const s = document.getElementById('tgSeats'); if (s) s.after(btn); }
  btn.onclick = () => heliDesk(box.hidden);
  function heliDesk(on){ box.hidden = !on; HELI.open = on; btn.classList.toggle('on', on); renderDesk(true); }
  let deskSig = '';
  function renderDesk(force){
    if (box.hidden) return; const L = S.acs.filter(a => isHeli(a) && !a.h.idle && !a.h.gone), inb = L.filter(a => a.h.dir === 'IN' && a.airborne).sort((a, b) => dist(a.x, a.y, ...RADAR_REF) - dist(b.x, b.y, ...RADAR_REF)), out = L.filter(a => a.h.dir === 'OUT').sort((a, b) => (a.reqAt || 0) - (b.reqAt || 0));
    const row = a => { const d = dist(a.x, a.y, ...RADAR_REF), eta = a.h.dir === 'IN' ? zt(S.t + d/Math.max(60, a.gs || 120)*3600).slice(0, 5) : a.airborne ? Math.round(d) + ' NM' : a.reqAt > S.t ? zt(a.reqAt).slice(0, 5) : 'now'; return `<tr data-cs="${a.cs}" class="${a.need && !aiOwns(a) ? 'need' : ''}${S.sel === a ? ' sel' : ''}"><td><b>${a.cs}</b></td><td>${a.t}</td><td>${esc(a.h.dest || '')}</td><td>${esc((route(a) || {}).id || '')}</td><td>${eta}</td><td>${a.h.pob}</td><td>${esc(a.need || stateLabel(a).toLowerCase())}</td></tr>`; };
    const rules = rulesNow(), ends = Object.keys(END).filter(e => K.ends[e] && !END[e].main && (!END[e].tlof || !shut(e))), tab = (t, A, e) => `<h5>${t}<i>${A.length}</i></h5>${A.length ? `<table><thead><tr><th>Flight</th><th>Type</th><th>${t === 'Inbound' ? 'From' : 'To'}</th><th>Route</th><th>${t === 'Inbound' ? 'ETA' : 'When'}</th><th>POB</th><th>Status</th></tr></thead><tbody>${A.map(row).join('')}</tbody></table>` : `<p class="empty">${e}</p>`}`;
    const A = farH().filter(g => g.ph !== 'DECK' || !g.noret).sort((a, b) => dueAt(a) - dueAt(b)), away = A.length ? `<details data-away${box.querySelector('[data-away]') && box.querySelector('[data-away]').open ? ' open' : ''}><summary>Beyond your area · ${A.length}</summary><table><thead><tr><th>Flight</th><th>Type</th><th>Where</th><th>Calls you</th></tr></thead><tbody>${A.map(g => `<tr data-far="${g.id}" class="${S.trk === g ? 'sel' : ''}"><td><b>${g.cs}</b></td><td>${g.t}</td><td>${esc(farWord(g))}</td><td>${g.noret ? '' : 'about ' + zt(dueAt(g)).slice(0, 5)}</td></tr>`).join('')}</tbody></table></details>` : '';
    const html = `<header><b>Helicopter desk</b><span class="hr ${rules}">${rules === 'IFR' ? `IFR: ${APT.appShort} and runway ${S.rwy}` : !visOk() ? 'Below visual minima' : rules === 'SVFR' ? 'Special VFR' : 'VFR'}</span><button type="button" data-x aria-label="Close">×</button></header><div class="hd-row"><span class="lbl">${K.pads ? 'Pads' : K.tlof ? 'Spot' : 'Runway'}</span>${K.pads ? padDesk() : b2('AUTO', K.tlof ? 'Nearest free' : 'By the wind', !HELI.pref)}${K.pads ? '' : ends.map(e => b2(SH(e), END[e].tlof ? SH(e) : `${e} <small>${Math.round(headOf(e)) >= 0 ? '+' : ''}${Math.round(headOf(e))}</small>`, HELI.pref === e)).join('')}</div><div class="hd-row"><span class="lbl">Traffic</span>${Object.keys(HLVL).map(l => b2(l.toUpperCase(), l[0].toUpperCase() + l.slice(1), HELI.level === l)).join('')}</div>${tab('Inbound', inb, 'Nothing inbound.')}${tab('Outbound', out, 'Nothing going out.')}${away}
      ${K.routes ? `<details data-rts${box.querySelector('[data-rts]') && box.querySelector('[data-rts]').open ? ' open' : ''}><summary>Routes and levels</summary><table><thead><tr><th>Route</th><th>Out</th><th>In</th><th>Then</th></tr></thead><tbody>${K.routes.map(r => `<tr><td>${esc(r.name)}</td><td>${r.out} ft</td><td>${r.in} ft</td><td>${esc(r.next[0])} ${r.next[1]}</td></tr>`).join('')}</tbody></table></details>` : K.deskNote ? `<details data-rts${box.querySelector('[data-rts]') && box.querySelector('[data-rts]').open ? ' open' : ''}><summary>Routes and levels</summary>${K.deskNote()}</details>` : ''}`;
    if (html === deskSig && !force) return; deskSig = html; const top = box.scrollTop; box.innerHTML = html; box.scrollTop = top;
    box.querySelector('[data-x]').onclick = () => heliDesk(false); box.querySelectorAll('[data-h]').forEach(q => q.onclick = () => deskCmd(q.dataset.h.split(' '))); box.querySelectorAll('tr[data-far]').forEach(q => q.onclick = () => { const g = farH().find(z => z.id === +q.dataset.far); if (!g) return; const p = farState(g).p; S.sel = null; S.trk = g; renderSel(); renderStrips(true); V.cx = p[0]; V.cy = p[1]; if (V.scale > 60) V.scale = 12; renderDesk(true); }); box.querySelectorAll('tr[data-cs]').forEach(q => q.onclick = () => { const a = S.acs.find(z => z.cs === q.dataset.cs); if (a) { select(a); if (typeof centreOn === 'function') centreOn(a); } });
  }
  const padDesk = () => ['land', 'dep'].map(k => `<span class="pdr"><span class="pd">${k === 'land' ? 'Land on' : 'Take off from'}</span>${padsAll.map(n => b2(`${k === 'land' ? 'LAND' : 'DEP'} ${n}`, `${n} <small>${END[n].say}</small>`, padNm(padFor(k === 'dep')) === n)).join('')}</span>`).join('') + (HELI.pad.land || HELI.pad.dep ? b2('AUTO', 'As the runway in use', false) : '');
  const b2 = (c, l, on) => `<button type="button" data-h="${c}" class="${on ? 'on' : ''}">${l}</button>`;
  setInterval(() => { if (S.running) renderDesk(); }, 1000);
  // how busy the helicopters are, in the session setup
  { const o = document.getElementById('otherSel'), l = o && o.closest('label'); if (l) { const n = document.createElement('label'); n.innerHTML = `<span class="lbl">Helicopters</span><select id="heliSel" title="${K.setupNote || 'Offshore and other helicopter flights, worked like the aeroplanes'}"><option value="off">Off</option><option value="quiet">Quiet</option><option value="normal">Normal day</option><option value="busy">${K.busyName || 'Busy: a fog backlog'}</option></select>`; l.before(n); const s = n.querySelector('select'); s.value = HELI.level; s.onchange = () => { HELI.level = s.value; try { localStorage.setItem('cw-heli', s.value); } catch (e) {} }; } }
  // ═════════════ spoken instructions ═════════════
  const say2 = (t, ac) => {   // the words after the callsign → a command
    const s = ' ' + t.join(' ') + ' ', out = [], g = re => re.exec(s), num = x => (x || '').replace(/\D/g, ''); let m;
    const rw = () => { if (K.pads) { const p = /mike (sierra|echo)/.exec(s); return p ? p[1] === 'echo' ? ' ME' : ' MS' : ''; } if (K.tlof) { const p = /(?:t ?l ?o ?f|spot|approach|join|expect|taxi) (?:to )?(?:t ?l ?o ?f )?(bravo|charlie|delta|echo)/.exec(s); if (p) return ' ' + p[1][0].toUpperCase(); } const r = /runway ((?:\d ?){1,2})/.exec(s) || /(?:approach|join|expect) ((?:\d ?){2})/.exec(s); const e = r && num(r[1]).padStart(2, '0'); return e && END[e] ? ' ' + e : ''; };
    const lv = () => { const r = /(\d) ?thousand(?: (?:and )?(\d) ?hundred)?/.exec(s); if (r) return +r[1]*1000 + (r[2] ? +r[2]*100 : 0); const q = /(?:climb|descend|above|altitude|maintain)[a-z ]* ((?:\d ?){3,4})(?: feet| )/.exec(s); return q ? +num(q[1]) : null; };
    if (ac.airborne && (g(/ (resume|own navigation|continue on (course|route)) /) || g(/ (stop|cancel|end|leave) (the |your )?(orbit|orbiting) /))) return 'RES'; if (g(/ go ?around /)) return 'GA'; if (g(/ cancel /)) return 'CXL'; if (g(/ (hold position|stop) /)) return 'HP';
    if (g(/ cleared (for |to )?(take ?off|takeoff) | cleared for take off | cleared takeoff /) || g(/ takeoff /)) return 'CTO'; if (g(/ cleared (to |the )?land/)) return 'CTL'; if (g(/ (lineup|line up) /)) return 'LU';
    if (g(/ cross /)) return 'CROSS'; if (ac.airborne && ac.h.dir === 'IN' && g(/ (approach|i l s|ils) /) && !g(/ contact /) && ac.h.join) return 'APP' + rw();
    if (ac.airborne && g(/ (join|joining|enter|entry) /)) { const a = lv(); return 'JOIN' + rw() + (a ? ' A' + Math.round(a/100) : ''); }
    if (!ac.airborne && !ac.clrd && ac.h.dir === 'OUT' && g(/ (cleared|clearance|start) /)) { const a = lv(); return 'CLR' + (a ? ' ' + Math.round(a/100) : ''); }
    if (g(/ (contact|frequency change|transfer) /)) return 'HO'; if (g(/ (orbit|hold) /) && ac.airborne) return 'ORB'; if (g(/ (continue taxi|resume) /)) return 'RES';
    if (g(/ taxi /)) { const L = { alfa: 'A', alpha: 'A', charlie: 'C', delta: 'D', echo: 'E', mike: 'M' }; const h = /(?:point|holding) (alfa|alpha|charlie|delta|echo|mike) ?(\d)/.exec(s), r = rw(); return 'TAXI' + (r || (h && HOLD[L[h[1]] + h[2]] ? ' ' + L[h[1]] + h[2] : '')); }
    if ((m = g(/ (left|right)?(?: turn)?(?: heading| fly heading)[a-z ]* ((?:\d ?){3})/))) out.push((m[1] === 'left' ? 'L' : m[1] === 'right' ? 'R' : 'H') + num(m[2])); const a = g(/ (climb|descend|altitude|maintain) /) && lv(); if (a) out.push('A' + Math.round(a/100)); if ((m = g(/ speed (?:to )?((?:\d ?){2,3})/))) out.push('S' + num(m[1])); return out.join(' ');
  };
  if (typeof vcRead === 'function') { const f = vcRead; vcRead = function(raw){ const r = f(raw); const ac = isHeli(r.ac) ? r.ac : !r.ac && !r.why && isHeli(S.sel) ? S.sel : null; if (!ac) return r; let t = vcTokens(raw); if (r.cs && r.cs.end) t = t.slice(r.cs.end); const c = say2(t, ac); return c ? { ...r, cmd: c, miss: [], skipped: [], why: null, clash: null, score: Math.max(r.score, 2) + 1 } : r; }; }
  // the logbook: helicopters landed and sent on by the player
  S.listeners.push((ev, a) => { if (typeof carCur === 'undefined' || !carCur || !a || !isHeli(a) || aiOwns(a)) return; if (ev === 'heli-landed') carCur.hl = (carCur.hl || 0) + 1; else if (ev === 'heli-handed') carCur.hd = (carCur.hd || 0) + 1; });
  // helpers for the tests, the Academy and the console
  Object.assign(HELI, { pathAhead, padEnd: K.pads && padEnd, padFor: K.pads && padFor, taxiWait, genIn, genOut, pickEnd, threat, rulesNow, END, HOLD, SPOT, hroute, hpath, desk: heliDesk, next_: heliNext, mainPicture, landingExit, toM, mainOff });
  HELI.gen = (k, w) => (k === 'OUT' ? genOut : genIn)(w); HELI.t = { landingExit, hroute, hpath, SPOT, HOLD, END, node, depHoldsFor, pickEnd, plan: K.plan, route };   // for tests
  window.__heli = HELI;
})();
