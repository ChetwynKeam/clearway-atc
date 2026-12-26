#!/usr/bin/env python3
# src/airports/ymml-engine.js: the Sydney engine (yssy-engine.js) reworked for Melbourne's two crossing runways, its
# charted STAR-to-approach routes and its own terminals. Run again when the Sydney engine changes: python3 tools/ymml/make_engine.py
import re
s = open('src/airports/yssy-engine.js').read()
def sub(a, b, n=1):
    global s
    assert a in s, a[:90]
    s = s.replace(a, b) if n == 0 else s.replace(a, b, n)
def cut(a, b, new):
    """replace from a up to (not including) b"""
    global s
    i = s.index(a); j = s.index(b, i); s = s[:i] + new + s[j:]

cut('// ═════════════════════════ Sydney Kingsford Smith (YSSY) airport profile for the engine', 'Object.assign(TYPES,', """// ═════════════════════════ Melbourne Tullamarine (YMML) airport profile for the engine ═════════════════════════
// Builds every global the engine reads from the chart data in ymml.js (YMML) and the aerodrome in ymml-ground.js (metres
// east and north of the ARP). Made by tools/ymml/make_engine.py from the Sydney engine. Two runways cross, 16/34 and
// 09/27; S.rwy is the landing runway and S.depRwy the departure runway, often one each.
// Phraseology is ICAO with Australian touches ("line up", QNH in hectopascals, runway then wind).
""")
sub('YSSY_GROUND', 'YMML_GROUND'); sub('YSSY', 'YMML', 0); sub('drawYssy', 'drawYmml', 0)
# runways
sub("width: 45 };\n}", "width: r.width };\n}")
sub("['16R34L', '16L34R', '0725']", "['1634', '0927']")
sub("R0.thr['16R'], THR_HI_M = R0.thr['34L']", "R0.thr['16'], THR_HI_M = R0.thr['34']")
sub("const RW_LO = '16R', RW_HI = '34L';", "const RW_LO = '16', RW_HI = '34';")
sub("const parallelOf = rw => ({ '16L': '16R', '16R': '16L', '34L': '34R', '34R': '34L' })[rw];", "const parallelOf = rw => undefined;")
# stands: B and C are Terminal 1, D Terminal 2 (international), E Terminal 3, F Terminal 4, G and H the freight apron
cut('// terminals: T1 international', '// shared graph repairs (core)', """// terminals: piers B and C are Terminal 1 (Qantas), D Terminal 2 (international), E Terminal 3 (Virgin), F Terminal 4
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
""")
# runway paint. The taxi guide lines break at the runway's own white markings; a line-up or turn-off is the curve alone
# (no square stub beside it, and no run on along the centreline), except where the taxiway carries on across the runway
sub("for (const [id, rid] of Object.entries(G.hs)) if (GN[id]) GN[id].p.hs = rid;",
    """// the holding points that only join a runway: the square line in to the centreline is not painted where curves are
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
for (const [id, rid] of Object.entries(G.hs)) if (GN[id]) GN[id].p.hs = rid;""")
sub("for (const f of (G.leads || {})[k] || [FIL[k].W]) {", "for (const f of LEADS[k]) {")
sub("    { const seen = new Set(), leads = [];", """    cx.save();
    clipOut(RWY_LIST.flatMap(R => [[R.thr[R.lo], 1], [R.thr[R.hi], -1]].flatMap(([m0, dir]) => {
      const half = Math.abs(R.thr[R.hi] - R.thr[R.lo])/2, w = R.width/2 - 3;
      return [[5, 37, w], [59, 81, 9], [150, 172, 18], [300, 322, 15], [400, 450, 17], [450, 472, 11], [600, 622, 11], [750, 772, 11]].filter(([a]) => a < 100 || a + 22 < half)
        .map(([a, b, o]) => [R.rm(m0 + dir*a, -o), R.rm(m0 + dir*b, -o), R.rm(m0 + dir*b, o), R.rm(m0 + dir*a, o)].map(P2)); })));
    { const seen = new Set(), leads = [];""")
sub("    paintEdgeLines(lw(0.35));\n", "    paintEdgeLines(lw(0.35));\n    cx.restore();\n")
sub("drawAirport: drawYmml,", "leadCurves: true, drawAirport: drawYmml,")
# a runway crossing (through an x node on the centreline) is the holding points' own links, drawn as those and the runway
sub("for (const [a, b, tw, mid] of G.edges) chain(a, mid.map(([e, n]) => inF0(e, n)), b, tw);",
    """for (const [a, b, tw, mid] of G.edges) { const n0 = GE.length; chain(a, mid.map(([e, n]) => inF0(e, n)), b, tw);
  if (a[0] === 'x' || b[0] === 'x') for (let i = n0; i < GE.length; i++) GE[i].bare = true; }""")
sub("dirs: dirs.split(','),", "dirs: dirs.split(',').filter(Boolean),")
# the lanes and stubs OpenStreetMap has that nothing is routed on (the maintenance area): painted and paved all the same
sub("for (const k in FIL) { const R = rwyById(HOLDS[k].on); pathP(FIL[k].W.map(([m, o]) => R.rm(m, o)), false); cx.stroke(); }\n",
    """for (const k in FIL) { const R = rwyById(HOLDS[k].on); pathP(FIL[k].W.map(([m, o]) => R.rm(m, o)), false); cx.stroke(); }
    for (const l of G.paint || []) { pathP(l.map(([e, n]) => EN(e, n)), false); cx.stroke(); }\n""")
sub("    drawPavement(lines,", "    for (const l of G.paint || []) lines.push({ pts: l.map(([e, n]) => P2(EN(e, n))), w: paveWidth() });\n    drawPavement(lines,")
sub("const TERM_NAME = { T1: 'TERMINAL 1', T2: 'TERMINAL 2', T3: 'TERMINAL 3', F: 'REGIONAL' };", "const TERM_NAME = { T1: 'TERMINAL 1', T2: 'INTERNATIONAL', T3: 'TERMINAL 3', T4: 'TERMINAL 4', FR: 'SOUTHERN FREIGHT' };")
# SIDs give their fixes by runway
sub("...Object.values(YMML.SIDS).flatMap(s => s.pts || []),", "...Object.values(YMML.SIDS).flatMap(s => Object.values(s.pts || {}).flat()),")
sub("return [...YMML.SIDS[s[0]].pts, ...(YMML.TRANS[s[0] + ':' + s[1]] || [])];", "return [...(YMML.SIDS[s[0]].pts[rwy] || YMML.DIR[g].route)];")
sub("'SY4'", "'ML6'", 0)
# STARs: the chart's own route by runway, holding at its first fix
cut("for (const s of Object.values(YMML.STARS)) { const n = s.pts.length", "const ENTRY = ", """for (const s of Object.values(YMML.STARS)) { const k = s.pts.findIndex(p => p[0] === s.hold), a = WP[s.pts[k][0]].p, b = WP[s.pts[k+1][0]].p; WP[s.hold].hold = { inb: Math.round(brg(...a, ...b)), min: 6000, left: false }; }
""")
sub("const ENTRY_ALT = { N: 12000, NW: 12000, W: 11000, SW: 12000, E: 12000 };", "const ENTRY_ALT = { N: 11000, NE: 12000, R: 11000, E: 11000, S: 12000, W: 12000, NW: 12000 };")
sub("const PRE_ALT = { N: 28000, NW: 30000, W: 30000, SW: 27000, E: 33000 };", "const PRE_ALT = { N: 30000, NE: 30000, R: 20000, E: 33000, S: 28000, W: 30000, NW: 32000 };")
# approaches: ILS on 16 and 27, RNP on 09 and 34
sub("name: 'ILS ' + rw, alt: I.ifAlt,", "name: (I.rnp ? 'RNP ' : 'ILS ') + rw, alt: I.ifAlt,")
sub("phrase: r => `maintain ${altWords(I.ifAlt)} until established on the localiser, cleared ILS runway ${r} approach`, read: r => `cleared ILS ${r}`,",
    "phrase: r => I.rnp ? `cleared RNP runway ${r} approach, maintain ${altWords(I.ifAlt)} until established` : `maintain ${altWords(I.ifAlt)} until established on the localiser, cleared ILS runway ${r} approach`, read: r => `cleared ${I.rnp ? 'RNP' : 'ILS'} ${r}`,")
sub("decCall: r => `${APT.tower[0]}, ${I.faf}, ILS runway ${r}`", "decCall: r => `${APT.tower[0]}, ${I.rnp ? 'on final' : I.faf}, ${I.rnp ? 'RNP' : 'ILS'} runway ${r}`")
# where the chart's route already reaches the initial fix it is flown to it; vectors only where it does not
sub("  if (star.includes(I.ifx)) star = star.slice(0, star.indexOf(I.ifx));\n  return [rw,", "  if (star.includes(I.ifx)) return [rw, star.slice(0, star.indexOf(I.ifx) + 1)];\n  return [rw,")
sub("const HOLD_AT = Object.fromEntries(GATES.map(g => [g, STAR_OF(g).pts[STAR_OF(g).pts.length - 1][0]]));", "const HOLD_AT = Object.fromEntries(GATES.map(g => [g, STAR_OF(g).hold]));")
sub("const gateFor = ap => ap === 'YMML' ? 'N' : (YMML.PLACE_DIR[ap] || 'N');", "const gateFor = ap => ap === 'YMML' ? 'NE' : (YMML.PLACE_DIR[ap] || 'NE');")
sub("['y' + k,", "['w' + k,")
sub("const sraMinsOk = w => minsOk(w, '34R');", "const sraMinsOk = w => minsOk(w, '34');")
# runway modes, in the order the chart prefers them: the first with no more than 5 kt of tailwind
cut("// runway configuration by wind", "// ═════════════════════════ engine hooks", """// runway configuration by wind (magnetic, as reported), [landing, departing], in the order of the preferred modes (chart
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
const depFor = rw => (CONFIGS.find(([l]) => l === rw) || [])[1] || rw;

""")
# APT
sub("icao: 'YMML', name: 'Sydney', coordName: 'Sydney', radarName: 'Sydney', utcOff: 11, tz: 'Australia/Sydney',", "icao: 'YMML', name: 'Melbourne', coordName: 'Melbourne', radarName: 'Melbourne', utcOff: 11, tz: 'Australia/Melbourne',")
cut("  // independent parallel runways (1,037 m apart", "  xing: false, drawnTown: false", "")
sub("sepOk:", "sepOk:") if 'sepOk:' in s else None
sub("defRwy: '34R', defWx: 'n',", "defRwy: '16', defWx: 'calm',")
sub("minsLong: 'Weather is below the ILS minima (200 ft decision altitude and 800 m visibility).',", "minsLong: 'Weather is below the approach minima (200 ft decision altitude and 800 m visibility).',")
sub("liveName: 'Sydney Airport'", "liveName: 'Melbourne Airport'"); sub("turbName: 'Sydney',", "turbName: 'Melbourne',")
sub("sessionHours: Array.from({ length: 17 }, (_, i) => i + 19),   // 1900Z to 1100Z next day: 06:00 to 22:00 in Sydney, outside the curfew",
    "sessionHours: Array.from({ length: 19 }, (_, i) => i + 18),   // 1800Z to 1200Z next day: 05:00 to 23:00 in Melbourne")
sub("const c = firstOf('T2') ? firstOf('T2').p : ARP;", "const c = firstOf('T2') ? firstOf('T2').p : ARP;")
sub("appRwys: () => FINAL[parallelOf(S.rwy)] ? [S.rwy, parallelOf(S.rwy)] : [S.rwy],", "appRwys: () => [S.rwy],")
sub("areaNames: { civil: 'bays', remote: 'regional and maintenance bays' },", "areaNames: { civil: 'bays', remote: 'freight bays' },")
sub("termName: t => t === 'F' ? 'Regional and maintenance apron' : 'Terminal ' + t.slice(1),", "termName: t => t === 'FR' ? 'Southern freight apron' : 'Terminal ' + t.slice(1),")
sub("remoteWord: s => s.id[0] === 'Q' ? 'maintenance bay' : 'regional bay',", "remoteWord: s => 'freight bay',")
sub("divertTo: ac => ac.gate === 'N' || ac.gate === 'E' ? ['Newcastle', 'MEPIL'] : ['Canberra', 'AKMIR'],", "divertTo: ac => ac.gate === 'W' || ac.gate === 'NW' ? ['Adelaide', 'WENDY'] : ac.gate === 'S' ? ['Launceston', 'PORTS'] : ['Canberra', 'LIZZI'],")
cut("  terrain: { name: 'the Sydney city towers'", "  restricted: null,", "  terrain: { name: 'the Melbourne city towers', poly: [[-37.808, 144.950], [-37.808, 144.975], [-37.825, 144.975], [-37.825, 144.950]].map(LL), min: 2000, low: 1200, msg: ac => `${ac.cs} is over the city at ${Math.round(ac.alt)} ft` },\n")
s = s.replace("FINAL['34R']", "FINAL['16']")
cut("  diverts: [{ cs: 'QFA64'", "  airports: YMML.AIRPORTS", """  diverts: [{ cs: 'QFA64', t: 'B789', o: 'YPPH', gate: 'W', to: 'Adelaide' }, { cs: 'VOZ822', t: 'B738', o: 'YBBN', gate: 'NE', to: 'Canberra' },
    { cs: 'JST718', t: 'A320', o: 'YMHB', gate: 'S', to: 'Launceston' }, { cs: 'ANZ104', t: 'A321', o: 'NZAA', gate: 'E', to: 'Canberra' }],
""")
cut("    if (turbExcess(w) > 0) out.push('Low level windshear advisories in effect.');", "    if (E && E.ws)", "    if (turbExcess(w) > 0) out.push('Low level windshear advisories in effect.');\n")
sub("`Sydney information ${phonetic(L)}", "`Melbourne information ${phonetic(L)}")
sub("`Runway ${S.rwy} landing, ILS approach, runway ${depRw()} departing.`", "`Runway ${S.rwy} landing, ${YMML.ILS[S.rwy].rnp ? 'RNP' : 'ILS'} approach, runway ${depRw()} departing.`")
sub("    out.push('Curfew 2300 to 0600 local. Readback all runway hold short instructions.');", "    out.push('Readback all runway hold short instructions.');")
# the loading screen's scenes and the site pictures
cut("    hero: () => [", "    demo(mk, park){", """    hero: () => [
      ['QFA441', -37.30, 144.95, 180, 210, PAL.light.arr], ['VOZ249', -37.45, 145.30, 245, 230, PAL.light.arr], ['JST713', -37.95, 144.80, 340, 250, PAL.light.arr],
      ['QFA647', -37.66, 144.55, 270, 200, PAL.light.dep], ['UAE413', -37.55, 145.10, 40, 250, PAL.light.dep],
      ['SIA221', -37.20, 144.50, 140, 430, 'rgba(60,75,95,.7)'], ['CPA111', -37.90, 144.30, 320, 420, 'rgba(60,75,95,.7)'], ['ANZ113', -37.90, 145.50, 115, 430, 'rgba(60,75,95,.7)']
    ],
""")
cut("    demo(mk, park){", "    thumb(k, zoom, W){", """    demo(mk, park){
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
""")
sub("figHold: 'LANOL', emergHp: endHolds('34L')[0],", "figHold: 'LIZZI', emergHp: endHolds('27')[0],")
sub("cmdHint: 'Command, e.g. QFA441 A50 APP · VOZ453 TAXI · JST413 CROSS · / to focus, Tab cycles flights'", "cmdHint: 'Command, e.g. QFA441 A50 APP · VOZ253 TAXI · JST713 CROSS · / to focus, Tab cycles flights'")
# no parked aircraft in the hangars: the maintenance area's lanes are paint only
s = s[:s.index('// maintenance hangars (OpenStreetMap)')] + 'APT.queuePen = true;   // taxi-in routes go round lanes where departures are queued\n'
# comments and hints that still speak of Sydney
sub("// a holding point named for its side of the runway (FW: F West) or its runway (L16L): said as the taxiway and the side", "// a holding point named for its side of the runway (EW: E West) or its runway: said as the taxiway and the side")
s = re.sub(r'// the side of the runway an arrival vacates to:.*?\n// west of.*?\n', "// the side of the runway an arrival vacates to: the side its terminal is on, from its bay once it has one\n", s)
s = s.replace('a Sydney\n// Approach controller', 'a Melbourne\n// Approach controller').replace('a Sydney\n', 'a Melbourne\n').replace('else Sydney Four (radar)', 'else Melbourne Six (radar)')
s = re.sub(r'Sydney has no turning pads[^`]*`', 'Melbourne has no turning pads.`', s)
# arrivals to the crossing runway are spaced by the ordinary arrival gap (arrNear counts them), not held as passing overhead
assert 'gaAlt:' in s
s = s.replace('gaAlt:', 'indepArr: (arr, dep) => arr !== dep,\n  gaAlt:', 1)

# the departure runway follows the wind too (sim.js depBest), and picking a landing runway picks the departure for this wind
assert 'const depFor = ' in s
s = re.sub(r'const depFor = rw => .*;', "const depFor = rw => { const r = rwyFor(S.wx); return r.land === rw ? r.dep : (CONFIGS.find(([l]) => l === rw) || [])[1] || rw; };", s, count=1)
assert 'splitRwy: true,' in s
s = s.replace('splitRwy: true,', 'splitRwy: true, depWatch: true,', 1)

open('src/airports/ymml-engine.js', 'w').write(s)
