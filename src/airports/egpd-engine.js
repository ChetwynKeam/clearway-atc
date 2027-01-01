// ═════════════════════════ Aberdeen (EGPD) airport profile for the engine ═════════════════════════
// Builds every global the engine reads from the chart data in egpd.js (EGPD) and the charted aerodrome in egpd-ground.js
// (metres east and north of the ARP). One main runway, 16/34, with taxiway Mike the length of the west side (M9 and M7 at
// the 16 end, M5, M1 at the 34 end) and the terminal south-west. The helicopters have their own taxiways, aprons and runways
// (05/23, 14/32, 36) and are worked by the helicopter engine (heli.js), set up in APT.heli at the end of this file.
Object.assign(TYPES, EGPD.TYPES);
const LL = p => xy(p[0], p[1]);
const G = EGPD_GROUND;
const EN = (e, n) => [e*M2NM, n*M2NM];                     // metres east and north of the ARP (the map origin) → NM

// ═════════════════════════ runway ═════════════════════════
// a frame along the runway: m from the 16 end, off to the left (north-east)
function rwyFrame(r){
  const a = EN(...r.a), b = EN(...r.b), L = dist(...a, ...b), RU = [(b[0]-a[0])/L, (b[1]-a[1])/L], RN = [-RU[1], RU[0]];
  const rm = (m, off=0) => [a[0] + (RU[0]*m + RN[0]*off)*M2NM, a[1] + (RU[1]*m + RN[1]*off)*M2NM];
  const mOf = p => ((p[0]-a[0])*RU[0] + (p[1]-a[1])*RU[1])/M2NM, offOf = p => ((p[0]-a[0])*RN[0] + (p[1]-a[1])*RN[1])/M2NM;
  const len = r.len;
  // no turning pads: a departure enters at the runway ends (M9 or M7 for 16, M1 for 34) and lines up straight; one that lands and
  // rolls past its exit turns round on the 46 m runway at the end
  const U = [[110, 0], [80, -6], [54, -15], [32, -20], [16, -17], [8, -6], [9, 7], [18, 17], [36, 21], [60, 17], [88, 6], [120, 0]];
  const TURN_W = U, TURN_E = U.map(([m, o]) => [+(len - m).toFixed(1), -o]);
  return { id: r.id, lo: r.lo, hi: r.hi, len, thr: r.thr, elev: r.elev, rm, mOf, offOf, RU, TURN_W, TURN_E, TURN_END: { W: 120, E: len - 120 },
    roll: [60, len - 60], ends: true, width: 46 };
}
const RWY_LIST = [rwyFrame(G.runways[0])];
const R0 = RWY_LIST[0];
const rm = R0.rm, mOf = R0.mOf, offOf = R0.offOf, RU = R0.RU;
const RWY_M = R0.len, THR_LO_M = R0.thr['16'], THR_HI_M = R0.thr['34'];
const RW_LO = '16', RW_HI = '34';
const THR = { '16': rm(THR_LO_M, 0), '34': rm(THR_HI_M, 0) };
const CRS = { '16': brg(...rm(0), ...rm(RWY_M)) }; CRS['34'] = norm(CRS['16'] + 180);
const THR_ELEV = { ...R0.elev };
const T_LO = THR[RW_LO], T_HI = THR[RW_HI], CRS_LO = CRS[RW_LO], CRS_HI = CRS[RW_HI];
const crsOf = rw => CRS[rw] ?? CRS_HI;
const ELEV = EGPD.elev;
const ARP = LL(EGPD.arp);
// no road crossing, no border fence, no rock
const XING_M = -1e9, XING_SKEW = 0, XING_HW = 0, xingM = o => XING_M;
const FRONTIER = [], R164 = [], ROCK = [], ROCK_TOP = [0, 0];
const TURN_W = R0.TURN_W, TURN_E = R0.TURN_E, TURN_END = R0.TURN_END, TURN_PAD = {};

// ═════════════════════════ taxiways, holding points, stands (egpd-ground.js) ═════════════════════════
const inF0 = (e, n) => { const p = EN(e, n); return [mOf(p), offOf(p)]; };
for (const [id, e, n] of G.nodes) gn(id, ...inF0(e, n));
for (const [id, e, n] of G.rnodes) gn(id, ...inF0(e, n));
// the crossing's lanes (x… on the centreline to the holding points either side) run down the same charted links as the
// holding points' own links to the runway: their points are taken from those links exactly, so the two lie on one line
const HLP = Object.values(G.hlink).flat();
const onLink = q => { let best = q, bd = 0.6; for (const h of HLP) { const d = Math.hypot(h[0] - q[0], h[1] - q[1]); if (d < bd) { bd = d; best = h; } } return best; };
for (const [a, b, tw, mid] of G.edges) chain(a, mid.map(([e, n]) => /^x/.test(a) || /^x/.test(b) ? onLink(inF0(e, n)) : inF0(e, n)), b, tw);
const HOLDS = {}, FIL = {};
for (const [k, [node, rwy, on, m, off, dirs, end, tw]] of Object.entries(G.holds)) {
  HOLDS[k] = { node, rwy, on, m, off, dirs: dirs.split(',').filter(Boolean), end: end || null, ref: k.replace(/~\d+$/, ''), tw };
  chain(rwy, G.hlink[k] || [], node, HOLDS[k].ref);             // hlink is already runway-frame m/off
  // the charted centreline-to-taxiway line, for the directions it turns off (W: rolling towards 34's end, so turning off 16 and
  // lining up for 34; E: the other way)
  const dd = HOLDS[k].dirs;
  FIL[k] = { W: dd.includes('16') ? G.fil[k] : [], E: dd.includes('34') ? G.fil[k] : [] };
}
// the runway-holding positions: a path point there stops the aircraft until cleared onto or across the runway
for (const [id, rid] of Object.entries(G.hs)) if (GN[id]) GN[id].p.hs = rid;
// stands (AD 2-EGPD-2-2, at their published coordinates): 1-9 on the terminal's east side, 10-22 along its north and west, 30 and 31 on
// the island opposite, which are taxied out of forwards by the curves the chart draws dashed. Each takes up to the size in
// egpd.js's STAND_SPAN; 1A, 7A, 10A, 10L and 10R are laid over their neighbours.
// 30 and 31 are taxi in, taxi out: in from Charlie along the chart's curved lead-in, out forwards onto Delta along its dashed one
const LEAD_IN = {
  30: [[-532.1, -13.5], [-529.3, -10.7], [-525.7, -9.0], [-522.6, -9.0], [-519.2, -10.0], [-516.0, -12.1], [-512.0, -15.8], [-508.8, -18.4], [-505.6, -19.7], [-501.0, -20.7]],
  31: [[-503.3, 22.5], [-500.3, 23.9], [-497.3, 23.7], [-494.4, 22.3], [-491.8, 19.6], [-488.2, 15.6], [-485.5, 13.1], [-482.2, 11.1], [-478.1, 9.8]] };
// a line read off the chart point by point, drawn as the smooth curve it is there (Catmull-Rom, 4 steps a leg)
const smoothLine = L => { const o = [L[0]], at = i => L[Math.max(0, Math.min(L.length - 1, i))];
  for (let i = 0; i < L.length - 1; i++) for (let j = 1; j <= 4; j++) { const t = j/4, [a, b, c, d] = [at(i-1), at(i), at(i+1), at(i+2)];
    o.push([0, 1].map(k => 0.5*(2*b[k] + (c[k] - a[k])*t + (2*a[k] - 5*b[k] + 4*c[k] - d[k])*t*t + (3*b[k] - a[k] - 3*c[k] + d[k])*t*t*t))); }
  return o; };
for (const k of [0, 1]) G.dashed[k] = smoothLine(G.dashed[k]);
const DRIVE_OUT = { 31: 0, 30: 1 };                        // stand → its exit curve in G.dashed
const STANDS = G.gates.map(([id, term, [e, n], node, hdg, line]) => { const p = EN(e, n);
  return { id, term, p, m: mOf(p), off: offOf(p), node, area: 'civil', occ: null, noLead: !line, h0: hdg, dashed: G.dashStands.includes(id),
    line: line ? line.map(([e, n]) => EN(e, n)) : null, maxSpan: EGPD.STAND_SPAN[id] ?? null, vacant: EGPD.STAND_VACANT[id] || null }; });
// the stands laid over others take nothing alongside them, either way
for (const [c, hs] of Object.entries(EGPD.STAND_VACANT)) for (const h of hs) { const o = STANDS.find(s => s.id === h); if (o) o.vacant = [...(o.vacant || []), c]; }
STANDS.forEach(s => { s.lp = GN[s.node].p; s.hdg = s.h0 ?? brg(...s.lp, ...s.p); });
// the published coordinate is where the nose stops: the stand's point is the aircraft's middle, set back along its line
standsNoseToMiddle({ same: (a, b) => (a.vacant || []).includes(b.id) });
for (const [id, L] of Object.entries(LEAD_IN)) { const s = STANDS.find(x => x.id === id); if (!s || !s.line) continue;
  const c = smoothLine(L).map(([e, n]) => EN(e, n)); s.line = [s.lp, ...c, s.line[s.line.length - 1]]; s.inPts = c; s.straight = dist(...c[c.length - 1], ...s.p)/M2NM; }
// shared graph repairs (core), as at Newcastle
joinGaps(); tFillets({ R: 30 }); kinkLinks(); smoothKinks(); roundBends(G.ihps.map(h => h[1]));
for (const s of STANDS) if (s.line) s.line[0] = s.lp;
// what the parking chart draws dashed is painted dashed: the lead-ins of 1A, 7A and 10A, and the way out of 30 and 31
// from the holding positions to the runway the lines are painted by heli.js (paintLeads), not from the aeroplanes' graph
{ const q = Object.keys(GN).filter(id => id[0] === 'R'), inn = new Set(q); while (q.length) for (const [v] of GN[q.pop()].adj) if (!inn.has(v) && !GN[v].p.hs) { inn.add(v); q.push(v); }
  for (const e of GE) if (inn.has(e.a) || inn.has(e.b)) e.onDash = true; }
dashedLines(G.dashed.map(l => l.map(([e, n]) => EN(e, n))));
for (const [id, k] of Object.entries(DRIVE_OUT)) { const s = STANDS.find(x => x.id === id), c = G.dashed[k] && G.dashed[k].map(([e, n]) => EN(e, n)); if (!s || !c) continue;
  const pts = dist(...c[0], ...s.p) < dist(...c[c.length-1], ...s.p) ? c.slice() : c.slice().reverse(), end = pts[pts.length-1], fin = brg(...pts[pts.length-3], ...end);
  const node = Object.keys(GN).filter(i => i[0] !== 'R' && GN[i].adj.filter(([, e]) => !e.bare && e.tw === 'D').length > 1 && Math.abs(angDiff(fin, brg(...end, ...GN[i].p))) < 60).sort((a, b) => dist(...GN[a].p, ...end) - dist(...GN[b].p, ...end))[0];
  if (node && dist(...GN[node].p, ...end) < 25*M2NM) s.out = { node, pts: [s.p, ...pts.slice(1), ...(dist(...GN[node].p, ...end) > 1*M2NM ? [GN[node].p] : [])] }; }
const APRONS = G.aprons.map(r => r.map(([e, n]) => inF0(e, n)));
R0.side = -1;                                              // the terminal, Mike and every exit are west of the runway
const TERM_NAME = { T: 'Terminal', W: 'Terminal, west side', C: 'Stands 30 and 31' };
// taxiway names: letters spoken one by one (CW "Charlie Whiskey"), digits as numbers; holding points without the ~n suffix
const NATO = { A: 'Alfa', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo', F: 'Foxtrot', G: 'Golf', H: 'Hotel', J: 'Juliett', K: 'Kilo', L: 'Lima', M: 'Mike',
  N: 'November', P: 'Papa', Q: 'Quebec', R: 'Romeo', S: 'Sierra', T: 'Tango', U: 'Uniform', V: 'Victor', W: 'Whiskey', X: 'X-ray', Y: 'Yankee', Z: 'Zulu' };
const twyWords = t => t.replace(/~\d+$/, '').match(/[A-Z]|\d+/g).map(x => NATO[x] || x).join(' ');
const PHON = {};
for (const e of GE) if (e.tw && e.tw !== 'APRON' && !PHON[e.tw]) PHON[e.tw] = twyWords(e.tw);
for (const k of Object.keys(HOLDS)) PHON[k] = twyWords(k);
for (const [id] of G.ihps) PHON[id] = twyWords(id);
PHON.APRON = 'the apron';

// departure entries: M9 at the 16 end for the full length (2,152 m TODA), M7 for a turboprop (1,830 m from it); M1 at the 34 end
const endHolds = rw => Object.keys(HOLDS).filter(k => HOLDS[k].end === rw);
const routeLen = (from, to) => { const r = route(from, to); return r ? pathLen(r.nodes) : Infinity; };
const holdKey = ref => Object.keys(HOLDS).find(k => HOLDS[k].ref === ref);
const isTurboprop = ac => !!ac && !!ac.perf && (ac.perf.shape === 'prop' || ac.perf.wake === 'L');
function depHold(ac){ const rw = depRw(), ks = endHolds(rw); return rw === '16' && ks.length > 1 ? (isTurboprop(ac) ? 'M7' : 'M9') : ks[0]; };
// exits for the landing runway, in the order met: 34 has M5 (1,370 m from the threshold), M7 and M9; 16 has M5 (only for something light,
// 577 m from the threshold) and M1 near the end
const RWYS_BY_END = rw => R0;
function exitsFor(rw){
  const R = R0, up = rw === R.lo, thr = R.thr[rw];
  return Object.keys(HOLDS).filter(k => { const H = HOLDS[k]; return H.dirs.includes(rw) && (up ? H.m > thr + 500 : H.m < thr - 500); }).sort((x, y) => (HOLDS[x].m - HOLDS[y].m)*(up ? 1 : -1));
}
// a name the controller says ("VAC M5") to the exit of that taxiway, ahead of the aircraft
function exitFor(ac, name){
  if (HOLDS[name]) return name;
  const rw = ac.app || S.rwy, R = R0, m = R.mOf([ac.x, ac.y]), dir = rw === R.lo ? 1 : -1;
  const ks = Object.keys(HOLDS).filter(k => (HOLDS[k].ref === name || HOLDS[k].tw === name) && (HOLDS[k].m - m)*dir > 20);
  return ks.sort((a, b) => (Math.sign(HOLDS[b].off) === R.side) - (Math.sign(HOLDS[a].off) === R.side) || (HOLDS[a].m - HOLDS[b].m)*dir)[0] || null;
}
// ═════════════════════════ aerodrome drawing ═════════════════════════
// taxiway widths from AD 2.8: Mike 23 m, Delta 22.5 m, Alfa, Charlie and Echo 15 m (Charlie 7.5 m from Mike to Bravo: helicopters)
const TW_W = { A: 15, B: 15, C: 15, D: 22.5, E: 15, M: 23 };
const TWYPAVE = (G.twypave || []).map(t => ({ out: t.out.map(([e, n]) => inF0(e, n)), holes: (t.holes || []).map(h => h.map(([e, n]) => inF0(e, n))) }));
const AD_SITE = { pave: { w: 23, by: TW_W }, turnIns: false, aprons: APRONS, roads: [], buildings: [], twyExtra: [], shoulder: [0, RWY_M], serviceRoad: false, paag: [], floods: [], twyLabels: [], hotspots: [], labels: [],
  extraPolys: TWYPAVE.map(t => t.out) };
// hot spots (AD 2-EGPD-2-1): HS1 at M1, HS2 at E8, HS3 at E7, HS4 at E5 and E6
const HELI_HOLD = Object.fromEntries(G.heli.holds.map(([k, id]) => { const n = G.heli.nodes.find(q => q[0] === id); return [k, EN(n[1], n[2])]; }));
// the runway holding positions the aeroplanes' taxi graph doesn't have, with full holding lines on the aerodrome chart: those of the
// helicopter runways and the ones on the east side. [the runway on the sign, half the line's length in metres, the way it faces where
// that isn't simply along its taxiway (a course read off the chart, or its runway's), the helicopter take-off runways it leads onto]
const HELI_BARS = { D2: ['05-23', 20, '05', ['05']], A4: ['14-32', 17, '14', ['14']], C3: ['36', 9, 67, ['36']], E5: ['05-23', 10], E7: ['05-23', 9], E8: ['05-23', 9],
  E6: ['16-34', 24, 248], E2: ['16-34', 9, null, ['34']], E3: ['16-34', 9], E4: ['16-34', 13, 248, ['16']], E9: ['16-34', 9, null, ['16']] };
function heliBars(){
  const N = G.heli, at = Object.fromEntries(N.nodes.map(([id, e, n]) => [id, EN(e, n)])), rw = Object.fromEntries(N.runways.map(r => [r.id, [EN(...r.a), EN(...r.b)]])), out = [];
  for (const [k, [sign, hw, way, ends]] of Object.entries(HELI_BARS)) {
    const h = N.holds.find(q => q[0] === k); if (!h) continue; const p = at[h[1]], rid = sign.replace('-', ''), [A, B] = rw[rid] || [rm(0, 0), rm(RWY_M, 0)]; let d;
    if (typeof way === 'number') d = way; else if (way) d = brg(A[0], A[1], B[0], B[1]);
    else { // along the taxiway through it, some 12 m each way, towards the runway
      const go = (u, q, L, seen) => { let b = null; for (const [a, c, , mid] of N.edges) { if (a !== u && c !== u) continue; const v = a === u ? c : a; if (seen.has(v)) continue; const pts = (a === u ? mid : mid.slice().reverse()).map(m => EN(...m)).concat([at[v]]); b = { v, pts }; break; }
        if (!b) return q; for (const x of b.pts) { L += dist(...q, ...x)/M2NM; q = x; if (L > 12) return q; } seen.add(b.v); return go(b.v, q, L, seen); };
      const nb = N.edges.filter(e => e[0] === h[1] || e[1] === h[1]), q0 = nb.length ? go(h[1], p, 0, new Set([h[1]])) : p, d0 = brg(...p, ...q0), nr = x => segDistM(x, A, B); d = nr(add(p, d0, 0.01)) < nr(add(p, d0 + 180, 0.01)) ? d0 : norm(d0 + 180); }
    out.push({ p, d, hw, rid: sign === '16-34' ? RWYS[0].id : rid, hrid: rid, sign, k, ids: [], ends: ends || [] });
  }
  return out;
}
const HOTSPOTS = [['HS1', HELI_HOLD.M1], ['HS2', HELI_HOLD.E8], ['HS3', HELI_HOLD.E7], ['HS4', HELI_HOLD.E5]].filter(h => h[1]);
const TERM_LABELS = (() => { const by = {}; for (const s of STANDS) if (s.term !== 'C') (by[s.term] ||= []).push(s.p); return Object.entries(by).map(([t, ps]) => [TERM_NAME[t].toUpperCase(), ps.reduce((a, p) => [a[0] + p[0]/ps.length, a[1] + p[1]/ps.length], [0, 0])]); })();
function drawEgpd(){
  const sc = V.scale, mpx = sc/1852, IMG = mapImagery();
  const P2 = p => [sx(p[0]), sy(p[1])];
  const pathP = (pts, close = true) => { cx.beginPath(); pts.forEach((p, i) => cx[i ? 'lineTo' : 'moveTo'](...P2(p))); if (close) cx.closePath(); };
  const lw = m => Math.max(1, m*mpx);
  const R = R0, rwyPoly = w => [R.rm(0, -w/2), R.rm(R.len, -w/2), R.rm(R.len, w/2), R.rm(0, w/2)];
  if (sc <= 70) { cx.fillStyle = rgba('rwyOut', .9); pathP(rwyPoly(Math.max(R.width, 2.2/mpx))); cx.fill(); return; }
  cx.lineJoin = 'round'; cx.lineCap = 'round';
  // the chart's aprons and taxiway pavement (its grass islands cut out), then the runway on top; over the street map the
  // mapped pavement is already there, so only the taxiways are laid at their real width
  const REAL = drawSurface();   // the real ground from aerial photos (surface.js); plain pavement until it has loaded
  if (REAL) {
    // nothing to pave
  } else if (!IMG) {
    cx.fillStyle = C.concrete; for (const a of APRONS) { pathP(a.map(([m, o]) => rm(m, o))); cx.fill(); }
    cx.fillStyle = C.asphalt;
    for (const t of TWYPAVE) { cx.beginPath(); for (const ring of [t.out, ...t.holes]) ring.forEach(([m, o], i) => cx[i ? 'lineTo' : 'moveTo'](...P2(rm(m, o)))); cx.fill('evenodd'); }
    cx.strokeStyle = C.asphalt;
    for (const e of GE) { if (e.tw === 'APRON' && !apronLink(e)) continue; cx.lineWidth = lw(paveWidth(e.tw)); pathP([GN[e.a].p, GN[e.b].p], false); cx.stroke(); }
    for (const k in FIL) { pathP((FIL[k].W.length ? FIL[k].W : FIL[k].E).map(([m, o]) => R.rm(m, o)), false); cx.stroke(); }
  } else {
    const lines = GE.filter(e => e.tw !== 'APRON').map(e => ({ pts: [P2(GN[e.a].p), P2(GN[e.b].p)], w: paveWidth(e.tw) }));
    for (const k in FIL) lines.push({ pts: (FIL[k].W.length ? FIL[k].W : FIL[k].E).map(([m, o]) => P2(R.rm(m, o))), w: paveWidth() });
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
    // ICAO Annex 14 / CAP 168: threshold stripes (12 on a 46 m runway), aiming point at 400 m, touchdown zone bars to 900 m
    // (AD 2.14), arrows and a transverse bar before each displaced threshold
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
    // the lines from the holding positions onto the runways (surveyed; the aerodrome chart leaves them out)
    if (typeof __heli !== 'undefined') __heli.paintLeads(lw(0.35));
    // taxiway centrelines, ending at the holding positions; the charted dashed ones dashed
    paintEdgeLines(lw(0.35));
    drawHoldBars();
    // intermediate holding points: a single dashed line across the taxiway (Aberdeen is CAT I: no CAT II/III positions)
    { cx.save(); cx.lineCap = 'butt'; cx.lineWidth = Math.max(1.6, 0.6*mpx); cx.setLineDash([Math.max(3, 1.2*mpx), Math.max(2, 0.9*mpx)]);
      for (const [k, id] of G.ihps) { if (!GN[id] || HELI_BARS[k]) continue; const p = GN[id].p, ws = waysOn(id); if (!ws.length) continue;
        const d = brg(...p, ...GN[ws[0][0]].p); pathP([add(p, d + 90, -8*M2NM), add(p, d + 90, 8*M2NM)], false); cx.stroke(); }
      cx.restore(); }
    // stand lead-in lines and numbers: 1A, 7A and 10A dashed, as charted
    paintStandLeads(lw(0.3));
    cx.save(); if (IMG) clipOut(G.buildings.map(b => b.pts.map(([e, n]) => P2(EN(e, n))))); drawStandDetail(null, null, mpx, false); cx.restore();   // stand paint stops at the terminal walls
    drawGroundSigns();
    cx.font = `600 11px ${FONT_L}`;
    for (const [t, p] of HOTSPOTS) { const [X, Y] = P2(p); cx.strokeStyle = rgba('hot', .85); cx.lineWidth = 1.2; cx.beginPath(); cx.arc(X, Y, 45*mpx + 6, 0, 7); cx.stroke(); cx.fillStyle = rgba('hot', .95); cx.fillText(t, X + 45*mpx + 8, Y + 4); }
  }
}
// lights and apron names: drawn every frame over the airfield layer (in the dark theme the lights add their glow to
// what is under them, so they can't go in the layer)
function drawEgpdTop(){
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

// ═════════════════════════ fixes, routes in and out ═════════════════════════
const STAR_FIXES = new Set(['GLESK', 'BALID', 'MADAD', 'RIVOT', 'ODMIX', 'LESNI', 'PETOX', 'SMOKI', 'RIKKY', 'AZDAT', 'DOWNI']);
for (const [id, p] of Object.entries(EGPD.FIX)) wp(id, p[0], p[1], STAR_FIXES.has(id) ? {} : { minor: true });
for (const [id, n] of Object.entries(EGPD.NAV)) wp(id, ...n.p, { note: `${n.name} ${n.freq}` });
const RADAR_REF = ARP;
const far = (id, p, note) => { WP[id] = { id, p, hide: true, note }; };
// where the arrivals from beyond a boundary fix are picked up (hidden): about 30 NM further out along their airway
far('PDSW', add(WP.GLESK.p, brg(...ARP, ...WP.GLESK.p), 30), 'P600'); far('PDNE', add(WP.LESNI.p, 52, 35), 'P600'); far('PDNW', add(WP.SMOKI.p, 330, 30), 'Y904');
// the departures' first points (hidden): 16 straight ahead to ADN D8.5; 34 straight ahead through 1,000 ft above the aerodrome
far('M16', add(rm(RWY_M, 0), CRS['16'], 6), 'missed approach'); far('M34', add(rm(0, 0), CRS['34'], 6), 'missed approach');
far('T16', add(WP.ADN.p, CRS['16'], 8.5), 'ADN D8.5'); far('T34', add(rm(0, 0), CRS['34'], 2.0), '1,000 ft above the aerodrome');
// vectors: a base leg 4.5 NM either side of each intermediate fix, a mile and a half outside it
for (const [rw, ix] of [['16', 'RIKKY'], ['34', 'AZDAT']]) for (const [n, s] of [['W', 270], ['E', 90]]) far(`B${rw}${n}`, add(add(WP[ix].p, norm(CRS[rw] + 180), 1.5), s - 22, 4.5), 'base leg');
far('DWW', add(ARP, 248, 8), 'downwind'); far('DWE', add(ARP, 68, 8), 'downwind');
const GATES = Object.keys(EGPD.DIR);
const STAR_OF = g => EGPD.STARS[EGPD.DIR[g].star];
const starFrom = g => STAR_OF(g).pts.map(p => p[0]);
for (const [id, h] of Object.entries(EGPD.HOLDS_AIR)) WP[id].hold = { inb: Math.round(h.inb), min: h.min, left: h.turn === 'L' };
const ENTRY = Object.fromEntries(GATES.map(g => [g, WP[EGPD.DIR[g].entry].p]));
const ENTRY_ALT = { SW: 15000, S: 16000, SE: 14000, E: 15000, NE: 14000, N: 15000, NW: 11000 };
const PRE_ALT = { SW: 23000, S: 24000, SE: 23000, E: 24000, NE: 20000, N: 17000, NW: 15000 };

// ── ILS approaches: the localiser from 3 NM outside the intermediate fix, the 3° glidepath from 2,500 ft at 7.1 NM. CAT I only: an arrival
// that sees nothing at the decision height, or is not cleared by two miles, goes around
const FINAL = {};
for (const [rw, I] of Object.entries(EGPD.ILS)) {
  const thr = THR[rw], out = norm(crsOf(rw) + 180), dIF = dist(...thr, ...WP[I.ifx].p), elev = THR_ELEV[rw];
  const F = { pts: [add(thr, out, dIF + 3), add(thr, out, dIF), thr], alts: [I.ifAlt, I.ifAlt, elev + 50], elev, entry: I.ifx, entryName: I.ifx, name: 'ILS ' + rw, alt: I.ifAlt,
    decName: 'four miles', decNM: 4, decMin: 2.4, minAlt: 1500, minText: '1,500 ft',
    mins: { vis: 550, ceil: 200 }, minRate: 300, missed: I.missed.slice(), missAlt: I.missAlt,
    phrase: r => `cleared ILS approach runway ${r}`, read: r => `cleared ILS ${r}`,
    decCall: r => `${APT.tower[0]}, four miles, ILS runway ${r}`, decNeed: 'Four miles, needs landing clearance', decFail: 'not visual at the decision height' };
  F.cum = new Array(F.pts.length).fill(0); for (let i = F.pts.length - 2; i >= 0; i--) F.cum[i] = F.cum[i+1] + dist(...F.pts[i], ...F.pts[i+1]);
  F.prof = [[0, elev + 50], [(I.ifAlt - elev - 50)/318, I.ifAlt], [F.cum[0] + 1, I.ifAlt]];      // 3° = 318 ft per NM
  FINAL[rw] = F;
}
// ── arrival routes: from the agreed fix, vectors to a base leg on their own side, then the intermediate fix. From the south for 16 (and
// from the north for 34) they pass abeam the field on the way
const WEST = new Set(['SW', 'NW']), SOUTHS = new Set(['SW', 'S', 'SE']);
const ARR_ROUTE = Object.fromEntries(GATES.map(g => [g, Object.fromEntries(['16', '34'].map(rw => {
  const s = WEST.has(g) ? 'W' : 'E', past = (rw === '16') === SOUTHS.has(g);
  return [rw, [...starFrom(g), ...(past ? ['DW' + s] : []), `B${rw}${s}`, EGPD.ILS[rw].ifx]];
}))]));
const FEED_ALT = { DWW: 6000, DWE: 5000, B16W: 3500, B16E: 3500, B34W: 3500, B34E: 3000, RIKKY: 2500, AZDAT: 2500 };
const HOLD_AT = Object.fromEntries(GATES.map(g => [g, 'ADN']));

// ── departures: no SIDs. "cleared to London Heathrow via P600, climb FL110"; after departure, straight ahead and then direct to the first fix
const DEPS = {};
for (const rw of ['16', '34']) for (const [key, R] of Object.entries(EGPD.DEP_ROUTES)) {
  const pts = rw === '16' ? [['T16', 2000], ...(R.r16 || []).map(f => [f, 6000])] : [['T34', 1500]];
  const first = WP[(rw === '16' && R.r16 || R.via)[0]].p, turn = angDiff(CRS[rw], brg(...WP[rw === '16' ? 'T16' : 'T34'].p, ...first));
  DEPS[`${rw} ${key}`] = { rwy: rw, airway: R.route, track: !!R.track, first: R.via[0], turn: Math.abs(turn) < 12 ? 'straight ahead' : turn > 0 ? 'right turn' : 'left turn', top: R.top, pts: [...pts, ...R.via.map(f => [f, R.top])],
    spoken: R.track ? `on track ${R.route}` : R.route };
}
const depOf = n => DEPS[n];
const sidName = (gate, rwy) => `${rwy || depRw()} ${EGPD.DIR[gate].dep}`;
const sidSpoken = n => (depOf(n) || {}).spoken || n;
const sidTopOf = n => (depOf(n) || { top: EGPD.DEP_ALT }).top;
const exitRoute = (g, rwy) => (depOf(sidName(g, rwy)) || { pts: [] }).pts.map(p => p[0]);
const EXIT_ROUTE = {}, EXIT_FIX = {};
for (const g of GATES) {
  Object.defineProperty(EXIT_ROUTE, g, { enumerable: true, get: () => exitRoute(g, depRw()) });
  Object.defineProperty(EXIT_FIX, g, { enumerable: true, get: () => { const r = exitRoute(g, depRw()); return r[r.length - 1]; } });
}
const NEXT_UNIT = Object.fromEntries(GATES.map(g => [g, EGPD.CTR[EGPD.DIR[g].ctr]]));
const relUnit = ac => 'Aberdeen Radar';
const TEL = EGPD.TEL;
const isMil = ac => false;
const gateFor = ap => EGPD.PLACE_DIR[ap] || 'SW';

// ═════════════════════════ schedule ═════════════════════════
const withGate = x => ({ ...x, gate: x.gate || gateFor(x.k === 'ARR' ? x.o : x.d) });
const TIMETABLE = EGPD.TIMETABLE;
const REGS = {};
const LONG_STAY = EGPD.LONG_STAY;
const EXTRA = EGPD.EXTRA.map(withGate);
const EXERCISES = Object.fromEntries(Object.entries(EGPD.EXERCISES).map(([k, e]) => ['ab' + k, { ...e, sched: e.sched.map(withGate) }]));
const WX_PRESETS = EGPD.WX_PRESETS;

// ═════════════════════════ weather rules ═════════════════════════
// AD 2.20: turbulence and windshear when the wind at 1,000 ft is over 15 kt from between 200° and 320°
const TURB_TABLE = {};
const roughWind = w => !w.vrb && w.dir >= 200 && w.dir <= 320 && (w.gust || w.spd*1.4) > 25;
// CAT I ILS on both ends: a 200 ft decision height and RVR 550 m
const minsOk = (w, rw) => w.vis >= 550 && w.ceil >= 200;
const sraMinsOk = w => minsOk(w, '34');

// ═════════════════════════ engine hooks ═════════════════════════
const prefStands = ac => EGPD.STAND_OF[ac.cs.slice(0, 3)] || [];
const termOf = ac => isTurboprop(ac) ? 'W' : 'T';
function standFor(ac){
  for (const id of prefStands(ac)) { const s = STANDS.find(x => x.id === id); if (s && standFree(s, ac)) return s; }
  // then the smallest free one that takes it; those laid over others only when nothing else does
  const pick = ts => STANDS.filter(s => ts.includes(s.term) && standFree(s, ac)).sort((a, b) => (/[ALR]$/.test(a.id) - /[ALR]$/.test(b.id)) || (a.maxSpan || 80) - (b.maxSpan || 80))[0] || null;
  return isTurboprop(ac) ? pick(['W', 'C']) || pick(['T']) : pick(['T']) || pick(['W', 'C']);
}

// ═════════════════════════ helicopters (heli.js) ═════════════════════════
// Aberdeen's helicopter operation as data for the helicopter engine: the ground network and spots (egpd-ground.js), which holding
// points serve which runway end from which side, the operators, the HMRI structure and the standard departures and arrivals.
const HELI_CFG = (() => {
  const F = Object.fromEntries(Object.entries(WP).map(([k, w]) => [k, w.p])), A = F.ADN, L2 = (a, b) => dist(...a, ...b);
  const HM = Object.fromEntries(EGPD.HMRI.map(([id, la, lo, gate], i) => { const q = s => { const m = s.match(/^(\d{2,3})(\d{2})(\d{2})([NSEW])$/), v = +m[1] + m[2]/60 + m[3]/3600; return /[SW]/.test(m[4]) ? -v : v; };
    const e = LL([q(la), q(lo)]); return [id, { id, n: +id, out: i % 2 === 0, gate, end: e, crs: brg(...A, ...e), len: L2(A, e) }]; }));
  const ECHO = ['GORSE', 'ATSIB', 'SPIKE', 'TYSTI', 'TIRIK'].map(k => F[k]), WHIS = ['HACKLEY', 'PETOX', 'MOCHA'].map(k => F[k]);
  const at = (h, nm) => add(A, h.crs, nm);
  // where an HMRI meets Whiskey or Echo: [the point, which leg of it]
  const meet = (h, L) => { for (let i = 1; i < L.length; i++) { const [a, b] = [L[i-1], L[i]], r = [h.end[0] - A[0], h.end[1] - A[1]], s = [b[0] - a[0], b[1] - a[1]], q = r[0]*s[1] - r[1]*s[0]; if (Math.abs(q) < 1e-9) continue;
    const t = ((a[0] - A[0])*s[1] - (a[1] - A[1])*s[0])/q, u = ((a[0] - A[0])*r[1] - (a[1] - A[1])*r[0])/q; if (t > 0 && t < 1 && u >= 0 && u <= 1) return [[A[0] + r[0]*t, A[1] + r[1]*t], i]; } return null; };
  // the HMRI nearest an installation's bearing from ADN, outbound or inbound; and where on it to leave for (join from) the installation
  const nearest = (D, out) => Object.values(HM).filter(h => h.out === out).sort((a, b) => Math.abs(angDiff(a.crs, brg(...A, ...D.p))) - Math.abs(angDiff(b.crs, brg(...A, ...D.p))))[0];
  const abeam = (h, D) => Math.min(h.len, L2(A, D.p)*Math.cos(angDiff(h.crs, brg(...A, ...D.p))*D2R) - 8);
  const pt = (id, alt) => ({ p: F[id], id, alt });
  const N3 = EGPD.UNITS.north, S3 = EGPD.UNITS.south, unit = u => [u.name, u.freq], SUMB = ['Sumburgh Radar', 'as published'];
  function plan({ dir, dest: D, main, rules }){
    if ((D.svc || 'offshore') !== 'offshore') { const p = add(ARP, brg(...ARP, ...D.p), 4); return { id: 'DCT', name: 'direct', say: 'direct track', gate: p, pts: dir === 'OUT' ? [{ p, id: 'direct' }, { p: D.p, id: D.n }] : [{ p, id: 'direct' }], out: 1000, in: 1000, next: unit(EGPD.UNITS.app), lines: [] }; }
    const ifr = rules === 'IFR', r16 = main === '16', sum = D.n === 'Sumburgh', out = dir === 'OUT', h = sum ? { id: r16 === out ? 'Echo' : 'Whiskey', n: 23, sum: true } : nearest(D, out), vis = 1000;
    const next = sum ? unit(N3) : unit(h.n <= 65 ? N3 : S3), nm = sum ? h.id : 'HMRI ' + h.id, on = (p, id, alt) => ({ p, id, alt });
    let P = [], dep = null, on40 = null; const lines = [h.id];
    if (out) {
      const join = L => { if (sum) { P.push(...(h.id === 'Echo' ? ['TYSTI', 'TIRIK'] : ['PETOX', 'MOCHA']).map(k => pt(k, 3000))); return; } const m = h.n <= 86 && L && meet(h, L); if (m) { lines.push(L === ECHO ? 'Echo' : 'Whiskey'); P.push(on(m[0], h.id, 3000)); } else P.push(on(at(h, Math.min(40, abeam(h, D))), h.id + ' at 40 DME', 3000)); };
      if (r16 && ifr) { if (h.n <= 53) { dep = 'SPIKE'; P = [pt('VANOR', 3000), pt('SPIKE', 3000)]; join(ECHO); } else if (h.n <= 101) { dep = 'SHRUB'; P = [pt('SHRUB', 3000)]; join(); } else { dep = 'GORSE'; P = [pt('BOD', 3000), pt('GORSE', 3000)]; join(); } }
      else if (r16) { if (h.n <= 101) { dep = 'ATSIB'; P = [pt('CORBY', vis), pt('VANOR', vis), pt('ATSIB', vis)]; join(h.n <= 53 ? ECHO : null); } else { dep = 'GORSE'; P = [pt('BOD', 1500), pt('GORSE', 1500)]; join(); } }
      else if (ifr) { if (h.n <= 71) { dep = 'PETOX'; P = [pt('PETOX', 3000)]; join(h.n <= 41 || sum ? WHIS : null); } else { dep = 'Forties'; P = [pt('NOBAL', 3000)]; join(); } }
      else if (h.n <= 71) { dep = 'SPIKE'; P = [pt('HACKLEY', vis), pt('SPIKE', vis)]; join(h.n <= 53 ? ECHO : null); } else { dep = 'HACKLEY'; P = [pt('HACKLEY', vis)]; join(); }
      if (!sum) { const k = abeam(h, D); if (h.gate && L2(A, D.p) > h.len - 4) P.push(on(h.end, h.gate, 3000)); else if (k > L2(A, P[P.length-1].p) + 8) P.push(on(at(h, k), h.id, 3000)); }
      P.push(on(D.p, D.n, 3000));
      const low = P[0].alt < 3000;
      return { id: sum ? h.id : h.id, name: nm, say: sum ? `route ${h.id}` : `route ${h.id}${h.gate && P.some(q => q.id === h.gate) ? ` to ${h.gate}` : ''}`, dep, pts: P, gate: P[0].p, out: low ? P[0].alt : 3000, in: 2000, next, lines };
    }
    // inbound: down the HMRI to Whiskey (16) or Echo (34), or from 30 DME direct
    if (sum) P = (r16 ? ['MOCHA', 'PETOX'] : ['TIRIK', 'TYSTI', 'SPIKE']).map(k => pt(k, 2000));
    else { const k = abeam(h, D), L = r16 ? WHIS : ECHO, m = h.n <= 86 && (ifr || r16 || h.n <= 62) && meet(h, L); if (h.gate && L2(A, D.p) > h.len - 4) P.push(on(h.end, h.gate)); else if (k > 45) P.push(on(at(h, k), h.id));
      if (m) { lines.push(r16 ? 'Whiskey' : 'Echo'); P.push(on(m[0], h.id)); for (let i = m[1] - 1; i > 0; i--) P.push(r16 ? pt('PETOX') : pt(['GORSE', 'ATSIB', 'SPIKE', 'TYSTI'][i])); } else P.push(on(at(h, 30), h.id + ' at 30 DME')); }
    if (r16) P.push(...(ifr || h.n <= 92 ? [pt('HACKLEY', ifr ? 2000 : vis)] : [pt('GORSE', 1500), pt('BOD', 1500)]));
    else P.push(...(ifr ? [pt('GORSE', 2000)] : h.n <= 86 ? [pt('ATSIB', vis), pt('VANOR', vis), pt('CORBY', vis)] : [pt('GORSE', 1500), pt('BOD', 1500)]));
    P = P.filter((q, i) => !i || q.id !== P[i-1].id); const g = ['HACKLEY', 'GORSE', 'VANOR'].find(k => P.some(q => q.id === k));
    return { id: h.id, name: nm, say: `${sum ? 'route' : 'route'} ${h.id}, ${g === 'HACKLEY' ? 'Hackley Head' : g}`, dep: null, pts: P, gate: F[g], out: 3000, in: 2000, next, lines };
  }
  // the lines on the map: the HMRIs from Whiskey or Echo (or 40 and 30 DME) out, and Whiskey and Echo in the direction in use
  let drawn = null, drawnFor = null;
  const draw = () => { const r = S.rwy; if (drawnFor === r) return drawn; drawnFor = r; const r16 = r === '16';
    return drawn = [{ name: 'Echo', pts: ECHO, dir: r16 ? 'OUT' : 'IN', at: 0.5, min: 4 }, { name: 'Whiskey', pts: WHIS, dir: r16 ? 'IN' : 'OUT', at: 0.5, min: 4 },
      ...Object.values(HM).map(h => { const m = h.n <= 86 && meet(h, h.out === r16 ? ECHO : WHIS); return { name: h.id, pts: [m ? m[0] : at(h, h.n > 86 ? h.out ? 40 : 30 : 16), h.end], dir: h.out ? 'OUT' : 'IN', faint: true, at: 0.22, min: 3 }; })]; };
  // ── the network: the spot by the air ambulance's hangar for the air ambulance; the Gama apron is for its aeroplanes
  const N = G.heli, spots = N.spots.filter(s => s[1] !== 'GA').map(s => s[0] === 'OH9' ? ['HM1', 'HM', s[2], s[3]] : s);
  const looks = { BHL: ['#f3f5f7', '#1b3f8b', '#c8102e'], HKS: ['#ffffff', '#c8102e', '#1f2a44'], ULR: ['#f4d21f', '#1d2b3a', '#ffffff'], NHZ: ['#f5f6f7', '#e4002b', '#8f99a3'], HLE: ['#ffd400', '#0a7d3c', '#0a7d3c'] };
  return {
    unit: unit(EGPD.UNITS.heli), net: { ...N, spots }, xy: EN, main: '1634', mainId: '1634', squawks: [4250, 4267],
    aim: ['23', 'E6', 0.356], leadOn: [['C3', '36', 38]], noLead: [['h16', 'h18']], onMap: nm => /^E\d*$/.test(nm), lineRuns: [[[-20, 365.2], [-41.7, 344.5]]], rwyPave: [[[-239.4, 227.2], [-203.4, 227.2], [-150, 274], [-196, 229.5], [-232, 195], [-249, 199]],   // the pavement between C3 and the starts of 36 and 05
      [[-242.2, 340.7], [-242.2, 486.5], [-247.9, 546.1], [-220.1, 543.6], [-157.1, 366.0], [-172.9, 362.9], [-191.8, 358.4], [-203.1, 349.6]]],   // and, from the aerodrome chart, 36's surface on to where it runs into 16/34
    twyPave: [[[-302.0, 808.6], [-289.4, 798.4], [-256.1, 811.7], [-194.9, 813.7], [-157.1, 811.1], [-157.1, 795.3], [-194.9, 797.2], [-209.4, 779.4], [-208.8, 559.4], [-264.2, 670.4], [-314.6, 784.5]]],   // the old runway beyond 16/34, up to E9 (aerodrome chart)
    lineEnds: ['M1', 'M5', 'M7', 'M9', 'E2', 'E3', 'E4', 'E6', 'E9', 'D2', 'A4', 'C3'],
    ends: {
      // 05, 14 and 36 are for departures, 23 and 32 for landing (AD 2.13: no landing or take-off distance published the other way),
      // 14/32 and 36 by day only
      '05': { holds: { W: ['D2'], E: [] }, land: false }, '14': { holds: { W: ['A4'], E: [] }, land: false, day: true },
      '36': { holds: { W: ['C3'], E: [] }, land: false, day: true, withMain: true },            // beside 34's climb-out: only between the aeroplanes
      '23': { holds: {}, land: true }, '32': { holds: {}, land: true, day: true },
      '16': { holds: { W: ['M5', 'M7', 'M9'], E: ['E4', 'E5', 'E9'] } }, '34': { holds: { W: ['M1'], E: ['E2'] } }
    },
    depends: [['0523', '36'], ['1432', '36']], landShort: true,
    aprons: { BR: { name: 'Bristow', side: 'W', op: 'BHL', home: 7, w: 9 }, CH: { name: 'CHC-Scotia', side: 'W', op: 'HKS', home: 6, w: 7 }, OH: { name: 'OHS', side: 'E', op: 'ULR', home: 5, w: 6 }, NH: { name: 'NHV', side: 'E', op: 'NHZ', home: 2, w: 3 },
      HM: { name: 'HEMS', side: 'E', op: 'HLE', home: 1 } },
    ops: {
      BHL: { id: 'BHL', name: 'Bristow Helicopters', tel: 'Bristow', fleet: { S92: 5, A139: 1, A189: 2 }, svc: 'offshore', look: looks.BHL },
      HKS: { id: 'HKS', name: 'CHC Scotia', tel: 'Helibus', fleet: { S92: 4, H175: 1, A139: 1 }, svc: 'offshore', look: looks.HKS },
      ULR: { id: 'ULR', name: 'Offshore Helicopter Services', tel: 'Viper', fleet: { S92: 3, H175: 1, A139: 2 }, svc: 'offshore', look: looks.ULR },
      NHZ: { id: 'NHZ', name: 'NHV Helicopters', tel: 'NHV', fleet: { H175: 1 }, svc: 'offshore', look: looks.NHZ },
      HLE: { id: 'HLE', name: 'Scotland\'s Charity Air Ambulance', tel: 'Helimed', fleet: { EC45: 1 }, svc: 'hems', cs: () => ['HLE79', 'HLE76', 'HLE2'].find(c => !S.acs.some(a => a.cs === c)) || 'HLE79', look: looks.HLE }
    },
    plan, draw, alternate: { n: 'Inverness', p: LL([57.5425, -4.0475]), next: ['Scottish Control', '125.680'] },
    dests: [...EGPD.INSTALLATIONS.map(([n, la, lo, w]) => ({ n, p: LL([la, lo]), w })), { n: 'Sumburgh', p: LL([59.8789, -1.2956]), w: 1.5 },
      { n: 'Aberdeen Royal Infirmary', p: LL([57.1540, -2.1350]), svc: 'hems', w: 3 }, { n: 'Elgin', p: LL([57.6447, -3.3297]), svc: 'hems' }, { n: 'Peterhead', p: LL([57.505, -1.795]), svc: 'hems' }, { n: 'Braemar', p: LL([57.006, -3.398]), svc: 'hems' }],
    vrps: Object.fromEntries([...Object.entries(EGPD.VRP).map(([k, p]) => [k, LL(p)]), ...[]]),
    airspace: EGPD.AIRSPACE.map(z => { const out = []; for (const q of z.pts) { if (q[0] !== 'arc') { out.push(LL(q)); continue; } const c = LL(q[1]), e = LL(q[2]), s = out[out.length-1], a = brg(...c, ...s), b = brg(...c, ...e), d = q[3] > 0 ? norm(b - a) : -norm(a - b), r = dist(...c, ...s);
      for (let k = 1; k <= 36; k++) out.push(k === 36 ? e : add(c, a + d*k/36, r + (dist(...c, ...e) - r)*k/36)); } return { name: z.name, base: z.base, pts: out }; }),
    // movements an hour each way on a weekday (about 37,000 rotary movements a year: ESTIMATED hour by hour, the first wave at seven)
    rate: [0.2, 0.1, 0.1, 0.1, 0.1, 0.5, 4, 8, 8, 6, 5, 5, 5, 5, 5, 5, 4, 3, 2, 1.5, 1, 0.6, 0.3, 0.2],
    // the ILS is joined from below at 2,000 ft, a thousand feet under the outbounds
    // Class D zone: VFR needs 5 km and a 1,500 ft ceiling, special VFR (helicopters) 1,500 m and 600 ft
    minima: { vfr: [5000, 1500], svfr: [1500, 600] }, ils: { faf: 5.6, alt: 2000, miss: 3000 }, callNM: 38, joinNM: 12, zoneAlt: 2000, hems: 55,
    deskNote: () => { const r16 = S.rwy === '16', R = r16 ? [['023 to 053, Sumburgh', 'SPIKE: VANOR, SPIKE, Echo', 'ATSIB: VANOR, ATSIB'], ['059 to 101', 'SHRUB, then 40 DME', 'ATSIB: VANOR, ATSIB'], ['107 and up', 'GORSE: Bridge of Don, GORSE', 'GORSE: Bridge of Don, GORSE']] : [['023 to 071, Sumburgh', 'PETOX, Whiskey', 'SPIKE: Hackley Head, SPIKE, Echo'], ['077 and up', 'Forties: NOBAL, then 40 DME', 'HACKLEY: Hackley Head, then 40 DME']];
      const I = r16 ? [['026 to 086, Sumburgh', 'Whiskey, Hackley Head', 'Whiskey, Hackley Head'], ['092 and up', '30 DME, Hackley Head', '092 as above; others GORSE, Bridge of Don']] : [['026 to 086, Sumburgh', 'Echo, GORSE', 'ATSIB, VANOR, south of Corby Loch'], ['092 and up', '30 DME, GORSE', '30 DME, GORSE, Bridge of Don']];
      const t = (h, L) => `<table><thead><tr><th>${h}</th><th>IFR</th><th>VFR</th></tr></thead><tbody>${L.map(x => `<tr>${x.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
      return `<p class="empty">Runway ${S.rwy}: ${r16 ? 'Echo is outbound, Whiskey inbound' : 'Whiskey is outbound, Echo inbound'}. IFR departures leave at 3,000 ft, VFR not above 1,000 ft (1,500 ft by GORSE).</p>${t('Out on HMRI', R)}${t('In on HMRI', I)}`; }
  };
})();

const APT = {
  heli: HELI_CFG,
  toVis: 400,
  arrAlt: { ...arrAltOf(GATES.map(STAR_OF)), ...FEED_ALT },
  icao: 'EGPD', name: 'Aberdeen', coordName: 'Aberdeen', radarName: 'ABZ', utcOff: 0, tz: 'Europe/London',
  radar: [EGPD.UNITS.app.name, EGPD.UNITS.app.freq], depRadar: [EGPD.UNITS.app.name, EGPD.UNITS.app.freq],
  tower: [EGPD.UNITS.twr.name, EGPD.UNITS.twr.freq], gnd: [EGPD.UNITS.gnd.name, EGPD.UNITS.gnd.freq],
  runways: RWY_LIST, bigGround: true, rwyHalfWidth: 23,
  moreBars: heliBars,
  ihps: G.ihps.map(([id, node]) => ({ id: id.replace(/~\d+$/, ''), node, quiet: !!HELI_BARS[id.replace(/~\d+$/, '')] })).filter((h, i, a) => a.findIndex(x => x.id === h.id) === i),
  hangars: [],
  xing: false, drawnTown: false, ta: EGPD.TA, initClimb: EGPD.DEP_ALT, gaAlt: 3000, appAlt: 2500, handoffNM: 22, climbFL: 110, divertAlt: 7000,
  area: { dep: 45, arr: 85, div: 45 }, roll: [60, RWY_M - 60], defRwy: '34', defWx: 'north',
  appName: 'ILS approach', appShort: 'ILS', minsText: 'weather below the ILS minima', reqApp: rw => 'ILS approach',
  minsLong: 'Weather is below the ILS CAT I minima (200 ft and RVR 550 m).',
  liveName: 'Aberdeen International Airport', atisFreq: EGPD.UNITS.atis.freq, turbName: 'Aberdeen',
  sessionHours: Array.from({ length: 17 }, (_, i) => i + 5),
  view: { app: [0, 0, 60], twr: [0, 0, 2.2], gnd: [mOf(EN(-330, -60)), offOf(EN(-330, -60)), 1250, 900] },
  minsOk,
  lvpNote: 'CAT I only: no approaches below RVR 550 m',
  needRel: ac => true,
  // the runway check starts away from where the departures queue
  rcAvoid: ['M9', 'M7', 'M1'],
  luMax: 1, occPad: 15,
  sidAlt: ac => sidTopOf(ac.sid),
  remoteAreas: [],
  areaNames: { civil: 'stands' },
  termName: t => TERM_NAME[t] || 'Apron ' + t,
  prefArea: ac => { const L = prefStands(ac), t = termOf(ac); return L.length ? { key: ac.cs.slice(0, 3), name: `stands ${L[0]}-${L[L.length - 1]}`, has: s => L.includes(s.id) } : { key: t, name: TERM_NAME[t], has: s => s.term === t }; },
  standFor,
  inboundAlt: gate => 7000,
  divertTo: ac => ['N', 'NW'].includes(ac.gate) ? ['Inverness', 'SMOKI'] : ['Edinburgh', 'GLESK'],
  firstAlt: g => ENTRY_ALT[g] - 2000,
  rolledCall: 'request taxi',
  vacExits: ac => { const R = R0, rw = ac.app || S.rwy, m = R.mOf([ac.x, ac.y]), dir = rw === R.lo ? 1 : -1; return exitsFor(rw).filter(k => (HOLDS[k].m - m)*dir > 30).slice(0, 4); },
  vacPrefs: (st, ac) => exitsFor(ac && ac.app || S.rwy),
  exitFor,
  lineUpWords: hp => 'line up and wait',
  terrain: null,
  restricted: null,
  drawAirport: drawEgpd, drawAirportTop: drawEgpdTop,
  gaEarly(ac, rw){},
  // missed approach (8-1, 8-4): straight ahead to 3,000 ft, then as directed
  gaTurn(ac){ const rw = ac.gaRwy, F = FINAL[rw] || FINAL['34']; if (ac.alt > 1500 || dist(ac.x, ac.y, ...THR[rw]) > 4) { ac.gaTurn = true; ac.mode = 'NAV'; ac.route = F.missed.slice(); ac.turnDir = 0; } },
  liftoff(ac){ ac.tgtHdg = Math.round(crsOf(ac.depRwy)); ac.turnDir = 0; },
  depTurn(ac){ if (!ac.turned && ac.alt >= ELEV + 800) ac.turned = true; },
  depClear: ac => !!ac.turned,
  shear(ac, rw, w){ return roughWind(w) && Math.random() < 0.2 ? 'windshear on short final' : null; },
  shearWhy: rw => 'windshear on short final',
  faceHold: (st, f) => depHold({ perf: { shape: 'jet' }, stand: st }),
  faceWord: f => f,
  faceHdg: (st, f) => norm(laneDir(st, f) + 180),
  taxiHolds: (south, ac) => [...new Set([depHold(ac), ...endHolds(depRw())].filter(Boolean))],
  taxiHint: rw => rw === '16' ? 'Runway 16 departures taxi north along Mike to M9 (full length) or M7, 1,830 m, which a turboprop takes. Delta and Mike cross the helicopters\' routes to 05, 14 and 36 at D2, A4 and C3.'
    : 'Runway 34 departures taxi south along Mike to M1 (hot spot HS1). Mike crosses the helicopters\' ways to their runways; stands 30 and 31 are left forwards by the dashed line.',
  diverts: [{ cs: 'SAS4715', t: 'A20N', o: 'ENGM', gate: 'NE', to: 'Reykjavík Keflavík' }, { cs: 'KLM1441', t: 'E190', o: 'EHAM', gate: 'SE', to: 'Inverness' },
    { cs: 'ICE450', t: 'B38M', o: 'BIKF', gate: 'NW', to: 'London Heathrow' }, { cs: 'BAW1498', t: 'A320', o: 'EGLL', gate: 'SW', to: 'Kirkwall' }],
  airports: EGPD.AIRPORTS, via: {}, preToOrigin: true,
  airlineIcao: EGPD.AIRLINE_ICAO, airlineType: EGPD.AIRLINE_TYPE, defType: 'A320',
  placeIcao: EGPD.PLACES,
  // Aberdeen's clearance (VATSIM ADC): "cleared to London Heathrow via P600, climb FL110, squawk 5376", or "cleared to leave controlled
  // airspace on track BALID"; the release brings the instruction after departure ("after departure, right turn direct to GLESK")
  phr: {
    push: (ac, dn, face) => { const s = depOf(ac.sid) || {}, top = sidTopOf(ac.sid), go = s.track ? `to ${dn}, leave controlled airspace on track ${s.airway}` : `to ${dn} via ${s.airway || 'the route'}`;
      return [`cleared ${go}, climb ${altWords(top)}, after departure ${s.turn || 'straight ahead'} direct ${s.first || ''}, squawk ${ac.sqk}, start-up${ac.stand && ac.stand.out ? '' : ' and push back'} approved, facing ${faceSay(ac, face)}, QNH ${S.wx.qnh}`,
        `cleared ${s.track ? `on track ${s.airway}` : `via ${s.airway}`}, ${altShort(top)}, ${s.turn || 'straight ahead'} direct ${s.first || ''}, squawk ${ac.sqk}, start approved facing ${faceSay(ac, face)}, QNH ${S.wx.qnh}`]; },
    startReq: ac => `${EGPD.UNITS.gnd.name}, stand ${ac.stand.id}, ${ac.perf.name} to ${AP[ac.d] ? AP[ac.d][2] : ac.d}, information ${phonetic(S.atis)}, request start-up${ac.stand.out ? '' : ' and push back'}`
  },
  atisPanel(w){
    const c = windComp(w, crsOf(S.rwy)), bad = !minsOk(w, S.rwy), v = HELI_CFG.minima, vf = w.vis >= v.vfr[0] && w.ceil >= v.vfr[1], sv = w.vis >= v.svfr[0] && w.ceil >= v.svfr[1];
    return `<div class="warnline${bad ? ' bad' : ''}">Runway ${S.rwy} · ${bad ? 'below the ILS CAT I minima' : 'ILS approaches'} · crosswind ${Math.round(Math.abs(c.crossG))} kt${roughWind(w) ? ' · turbulence and windshear likely (wind between 200° and 320°)' : ''}. Helicopters ${vf ? 'VFR on their own runways' : sv ? 'special VFR on their own runways' : 'IFR: on the ILS with the aeroplanes'}: 05/23 and 14/32 cross runway 16/34.</div>`;
  },
  atisLines({ w, L, E, wind, vis, cloud }){
    const tl = w.qnh >= 1013 ? 70 : w.qnh >= 978 ? 80 : 90;
    const out = [
      `This is Aberdeen information ${L}, time ${zt(S.t).slice(0,5).replace(':', '')}.`,
      `Runway in use ${S.rwy}. ILS approach runway ${S.rwy}.`,
      `Surface wind ${wind}. Visibility ${vis}. ${cloud}.`,
      `Temperature ${w.temp}, dew point ${w.dew}. QNH ${w.qnh} hectopascals. Transition level ${tl}.`
    ];
    if (roughWind(w) || turbExcess(w) > 0) out.push('Moderate turbulence and windshear may be expected on final.');
    if (E && E.ws) out.push(`Windshear reported on final runway ${E.ws.rw} at ${zt(E.ws.t).slice(0,5).replace(':', '')}, ${E.ws.text}.`);
    if (E && E.rwyBlock) out.push(`Runway ${blockRw()} closed: ${E.rwyBlock.why}. Expect delays.`);
    if (!minsOk(w, S.rwy)) out.push('Visibility below the ILS minima. Expect holding at ADN.');
    out.push(`Helicopters: H M R I Whiskey ${S.rwy === '16' ? 'inbound, Echo outbound' : 'outbound, Echo inbound'}. Intensive helicopter activity on and around the aerodrome.`);
    out.push(`Acknowledge receipt of information ${L} and advise aircraft type and stand on first contact.`);
    return out;
  },
  site: {
    hero: () => [
      ['BAW1302', 56.98, -2.62, 45, 230, PAL.light.arr], ['KLM913', 56.92, -1.60, 330, 200, PAL.light.arr], ['LOG902', 57.55, -1.85, 200, 210, PAL.light.arr],
      ['WIF393', 57.40, -1.72, 55, 240, PAL.light.dep], ['BHL68A', 57.36, -1.86, 48, 145, '#0b7a75'], ['HKS23R', 57.52, -1.68, 215, 140, '#0b7a75'], ['ULR41', 57.22, -1.55, 95, 145, '#0b7a75'], ['NHZ12', 57.62, -1.40, 230, 145, '#0b7a75']
    ],
    demo(mk, park){
      const fin = add(THR['34'], CRS['16'], 2.8), out = add(THR['16'], CRS['34'], 4), inb = add(WP.GLESK.p, 45, 8), hp = GN[HOLDS.M1.node].p;
      return [
        mk('BAW1303', 'A320', 'DEP', park('7', { need: null, reqAt: 99999 })), mk('KLM914', 'E190', 'DEP', park('2', { need: null, reqAt: 99999 })),
        mk('EZY616', 'A20N', 'DEP', park('5', { need: null, reqAt: 99999 })), mk('LOG51', 'AT76', 'DEP', park('13', { need: null, reqAt: 99999 })),
        mk('WIF393', 'DH8D', 'DEP', { ground: true, state: 'HOLDPT', hp: 'M1', x: hp[0], y: hp[1], hdg: CRS['34'], gs: 0 }),
        mk('KLM913', 'E190', 'ARR', { state: 'FINAL', mode: 'FINAL', app: '34', freq: 'TWR', x: fin[0], y: fin[1], hdg: CRS['34'], alt: 1150, gs: 135, vs: -700, o: 'EHAM' }),
        mk('EZY856', 'A319', 'DEP', { state: 'CLIMB', x: out[0], y: out[1], hdg: 300, alt: 3900, gs: 210, vs: 2000, tgtAlt: 11000, d: 'EGKK' }),
        mk('BAW1302', 'A20N', 'ARR', { state: 'INBOUND', x: inb[0], y: inb[1], hdg: 45, alt: 9000, gs: 250, vs: -1000, tgtAlt: 7000, o: 'EGLL' })
      ];
    },
    thumb(k, zoom, W){
      if (k === 'app') return v => { v.scale *= 1.2; };
      if (k === 'twr') { const c = rm(RWY_M*0.45, -60); return v => { v.cx = c[0]; v.cy = c[1]; v.scale = W/2.0; }; }
      const c = zoom === 'apron' ? STANDS.find(s => s.id === '10').p : rm(RWY_M*0.42, -150);
      return v => { v.cx = c[0]; v.cy = c[1]; v.scale = W/((zoom === 'apron' ? 620 : 1500)*M2NM); };
    },
    figHold: 'ADN', emergHp: 'M1',
    figConsole: v => { v.scale *= 1.2; },
    cmdHint: 'Command, e.g. KLM913 H300 A25 · BHL68A TAXI 36 · HELI for the helicopter desk · / to focus'
  }
};
