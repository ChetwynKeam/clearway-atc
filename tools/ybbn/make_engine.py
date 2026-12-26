#!/usr/bin/env python3
# src/airports/ybbn-engine.js: the Paris engine (lfpg-engine.js) reworked for Brisbane's two runways, each used for both
# landing and take-off, and its own names. Run again when the Paris engine changes: python3 tools/ybbn/make_engine.py
s = open('src/airports/lfpg-engine.js').read()
def sub(a, b):
    global s
    assert a in s, a[:90]
    s = s.replace(a, b, 1)
def cut(a, b, new):
    global s
    i = s.index(a); j = s.index(b, i); s = s[:i] + new + s[j:]

cut('// ═════════════════════════ Paris Charles de Gaulle (LFPG) airport profile for the engine', 'Object.assign(TYPES, LFPG.TYPES);', """// ═════════════════════════ Brisbane (YBBN) airport profile for the engine ═════════════════════════
// Builds every global the engine reads from the chart data in ybbn.js (YBBN) and the aerodrome in ybbn-ground.js (metres
// east and north of the origin). Made by tools/ybbn/make_engine.py from the Paris engine: two runways, both landing and
// departing. S.rwy names the direction (01L or 19R, the west runway) and each aircraft gets its own runway: an arrival
// lands on the side its STAR serves, a departure leaves from the side its SID heads for.
""")
sub("['08R26L', '08L26R', '09R27L', '09L27R']", "['01L19R', '01R19L']")
sub("// 08R/26L first: the runway", "// 01L/19R first: the runway")
sub("R0.thr['08R'], THR_HI_M = R0.thr['26L']", "R0.thr['01L'], THR_HI_M = R0.thr['19R']")
sub("RW_LO = '08R', RW_HI = '26L'", "RW_LO = '01L', RW_HI = '19R'")
cut('const parallelOf', '\n// no road crossing', "const parallelOf = rw => ({ '01L': '01R', '01R': '01L', '19R': '19L', '19L': '19R' })[rw];")
sub('(20-1P)', '(AIP)')
sub("const configOf = rw => /^2/.test(rw) ? 'west' : 'east';", "const configOf = rw => /^0/.test(rw) ? 'north' : 'south';")
sub("[CFG[c].land.south, CFG[c].land.north]", "[CFG[c].land.west, CFG[c].land.east]")
sub("[CFG[c].dep.south, CFG[c].dep.north]", "[CFG[c].dep.west, CFG[c].dep.east]")
cut('// stands, by the parking areas of the 20-9 charts', 'const STANDS =', """// stands: the domestic terminal (1 to 6 the turboprops, 7 to 32 Qantas, 33 to 50 Virgin, 51 to 64 Jetstar), the
// international terminal (65 to 87), the apron stands past them, the freight aprons and the remote stands
""")
sub("G.gates.filter(g => g[7] !== 'TT' && g[7] !== 'DI')", "G.gates")
sub("term = TERM_OF_AREA[ar] || 'R';", "term = ar;")
cut('const TERM_NAME =', 'const TERM_LABELS', "const TERM_NAME = { Q: 'domestic terminal, Qantas', V: 'domestic terminal, Virgin', J: 'domestic terminal, Jetstar', REG: 'regional bays', INT: 'international terminal', APR: 'apron stands', C: 'freight aprons', R: 'remote stands' };\n")
sub("if (s.term !== 'R')", "if (s.term !== 'R' && s.term !== 'APR')")
# the STARs: one route for each runway, picked up at the first of its fixes within 60 NM (along the track) of its end
cut("// the STAR for a direction in a flow", "const ENTRY = {}, ENTRY_ALT", """// the STAR for a direction to a runway (by default the one on its side), picked up at the first of its fixes within 60 NM
// (along the track) of its end
const STAR_OF = (g, c = cfgNow(), rw = CFG[c].land[DIR[g].side]) => ({ pts: LFPG.STARS[DIR[g].star[c]][rw] });
const entryIx = (g, c, rw) => { const p = STAR_OF(g, c, rw).pts; let i = p.length - 1, run = 0;
  while (i > 0) { run += dist(...WP[p[i-1][0]].p, ...WP[p[i][0]].p); if (run > 60) break; i--; } return i; };
const entryFix = (g, c = cfgNow()) => STAR_OF(g, c).pts[entryIx(g, c)][0];
const starFrom = (g, c, rw) => STAR_OF(g, c, rw).pts.slice(entryIx(g, c, rw)).map(p => p[0]);
for (const [id, h] of Object.entries(LFPG.HOLDS_AIR)) WP[id].hold = { inb: Math.round(h.inb), min: h.min, left: h.turn === 'L' };
// where the simulator picks each arrival up, and at what level: the STAR's published altitude there (or the next one)
const starAltAt = (g, c) => { const a = STAR_OF(g, c).pts.slice(entryIx(g, c)).find(p => p[1]); return a ? a[1] : 11000; };
""")
sub("get: () => WP[DIR[g].entry[cfgNow()]].p", "get: () => WP[entryFix(g)].p")
cut('// ── ILS approaches: the localiser from', "  F.cum = new Array", """// ── ILS approaches: the localiser from the STAR's last fix, the 3° glidepath from the platform altitude
const FINAL = {};
for (const [rw, I] of Object.entries(LFPG.ILS)) {
  const thr = THR[rw], out = norm(crsOf(rw) + 180), dIF = I.dIF, elev = THR_ELEV[rw], low = Math.round((elev + 1000)/100)*100;
  I.ifx = I.ip;
  const F = { pts: [add(thr, out, dIF + 3), add(thr, out, dIF), thr], alts: [I.ifAlt, I.ifAlt, elev + 50], elev, entry: I.ifx, entryName: `${I.ip}`, name: 'ILS ' + rw, alt: I.ifAlt,
    decName: 'four miles', decNM: 4, decMin: 2.6, minAlt: low, minText: `${low.toLocaleString('en-GB')} ft`,
    mins: { vis: 550, ceil: 200 }, minRate: 300, missed: [I.missed[0]], missAlt: I.missed[1],
    phrase: r => `cleared ILS approach runway ${r}`, read: r => `cleared ILS ${r}`,
    decCall: r => `${APT.tower[0]}, four miles, ILS runway ${r}`, decNeed: 'Four miles, needs landing clearance', decFail: 'not visual at the decision altitude' };
""")
sub("// ── from the STAR end to the intermediate fix: the published RNAV initial approach for the runway on the arrival's side,\n// then the base-leg point. A STAR that ends short of its IAF (none does) would fly straight to the intermediate fix.",
    "// ── the route to each runway: the chart's STAR for it, ending at the start of the ILS")
cut('const routeFor = (g, c) =>', 'const ALL_ENDS', "const routeFor = (g, rw) => starFrom(g, configOf(rw), rw);\n")
sub("const ALL_ENDS = ['26L', '26R', '27L', '27R', '08L', '08R', '09L', '09R'];", "const ALL_ENDS = ['01L', '01R', '19L', '19R'];")
sub("[rw, routeFor(g, configOf(rw))]", "[rw, routeFor(g, rw)]")
# the altitudes cleared arrivals descend with
cut('const ARR_ALT = Object.fromEntries', '// ── departures', """const ARR_ALT = Object.fromEntries(['north', 'south'].map(c => {
  const m = arrAltOf(GATES.flatMap(g => landRwys(c).map(rw => STAR_OF(g, c, rw))));
  for (const rw of landRwys(c)) { const I = LFPG.ILS[rw]; if (m[I.ifx] == null) m[I.ifx] = I.ifAlt; }
  return [c, m];
}));

""")
# departures: the direction's SID where it serves the runway, else the Brisbane Four radar departure to its exit fix
cut('const sidName = (gate, rwy) =>', 'const sidSpoken =', """const sidName = (gate, rwy) => {
  const D = DIR[gate] || DIR.S, rw = depRwysOf(configOf(rwy || S.rwy)).includes(rwy) ? rwy : CFG[configOf(rwy || S.rwy)].dep[D.side];
  if (LFPG.SIDS[D.sid].via[rw]) return D.sid;
  return D.sid === 'BIXAD1' && LFPG.SIDS.ASISO1.via[rw] ? 'ASISO1' : 'BNE4';
};
""")
sub("const sidTopOf = n => Math.max(...((LFPG.SIDS[n] || {}).pts || [[0, 10000]]).map(p => p[1] || 0));", "const sidTopOf = n => (LFPG.SIDS[n] || {}).top || 6000;")
sub("const exitRoute = (g, rwy) => LFPG.SIDS[sidName(g, rwy)].pts.map(p => p[0]);",
    "const exitRoute = (g, rwy) => { const n = sidName(g, rwy), rw = depRwysOf(configOf(rwy || S.rwy)).includes(rwy) ? rwy : CFG[configOf(rwy || S.rwy)].dep[(DIR[g] || DIR.S).side];\n  return n === 'BNE4' ? [(DIR[g] || DIR.S).exit] : LFPG.SIDS[n].via[rw].slice(); };")
sub("const relUnit = ac => 'Paris Control';", "const relUnit = ac => 'Brisbane Centre';")
sub("LFPG.PLACE_DIR[ap] || 'NE'", "LFPG.PLACE_DIR[ap] || 'S'")
sub("const exStand = t => STANDS.filter(s => s.term === t && s.line && (s.maxSpan || 40) >= 36)[0]", "const exStand = t => STANDS.filter(s => s.term === t && s.line && (s.maxSpan || 40) >= 36)[2]")
cut('// the flow: west preferred', '// ═════════════════════════ engine hooks', """// the direction: 19 preferred in light winds; 01 when the tailwind on 19 passes 5 kt and 01 is better
function rwyFor(w){
  const s = { land: '19R', dep: '19R' }, n = { land: '01L', dep: '01L' };
  if (w.vrb || w.spd <= 5) return s;
  const a = windComp(w, crsOf('19R')), b = windComp(w, crsOf('01L'));
  return a.headG >= -5 || a.head >= b.head ? s : n;
}
const depFor = rw => rw;

""")
sub("const sraMinsOk = w => minsOk(w, '26L');", "const sraMinsOk = w => minsOk(w, '19R');")
cut('// the terminal an airline uses; Air France', 'const flowText', """// the terminal an airline uses: its own international flights from the international one
const isHeavy = ac => ac.perf && (ac.perf.wake === 'H' || ac.perf.wake === 'J');
const termOf = ac => { const al = ac.cs.slice(0, 3), place = ac.kind === 'ARR' ? ac.o : ac.d; return /^(QFA|VOZ|JST)$/.test(al) && place && !/^Y/.test(place) ? 'INT' : LFPG.TERMINAL_OF[al] || 'INT'; };
""")
sub("icao: 'LFPG', name: 'Paris Charles de Gaulle', coordName: 'De Gaulle', radarName: 'CDG', utcOff: 2, tz: 'Europe/Paris',",
    "icao: 'YBBN', name: 'Brisbane', coordName: 'Brisbane', radarName: 'Brisbane', utcOff: 10, tz: 'Australia/Brisbane',")
sub("depRadar: [LFPG.UNITS.dep.name, LFPG.UNITS.dep.freq.north],", "depRadar: [LFPG.UNITS.dep.name, LFPG.UNITS.dep.freq.east],")
sub("LFPG.UNITS.twr.freq['26L']", "LFPG.UNITS.twr.freq['19R']")
sub("initClimb: 10000, gaAlt: 4000, appAlt: 4000, handoffNM: 15, climbFL: 200, divertAlt: 10000,", "initClimb: 6000, gaAlt: 4000, appAlt: 4000, handoffNM: 15, climbFL: 200, divertAlt: 10000,")
sub("defRwy: '26L', defWx: 'west',", "defRwy: '01L', defWx: 'n',")
sub("turbName: 'De Gaulle',", "turbName: 'Brisbane',")
sub("liveName: 'Paris Charles de Gaulle',", "liveName: 'Brisbane',")
sub("sessionHours: Array.from({ length: 19 }, (_, i) => i + 4),", "sessionHours: Array.from({ length: 18 }, (_, i) => i + 19),")
sub("gnd: (() => { const c = EN(1200, -700); return [mOf(c), offOf(c), 5200, 4200]; })()", "gnd: (() => { const c = EN(300, 300); return [mOf(c), offOf(c), 5600, 4600]; })()")
sub("rwyConfigs: ['west', 'east'].map(c => ({ key: c, name: CFG[c].name, land: CFG[c].land.south,", "rwyConfigs: ['north', 'south'].map(c => ({ key: c, name: CFG[c].name, land: CFG[c].land.west,")
# independent parallel approaches, and departures on diverging SIDs
sub("\n      && (/^(27|09)/.test(a.app) !== /^(27|09)/.test(b.app))", "")
sub("inboundAlt: g => 11000,", "inboundAlt: g => ENTRY_ALT[g],")
sub("divertTo: ac => gateSide(ac.gate) === 'north' ? ['Brussels', 'VEDUS'] : ['Lyon', 'TRO'],", "divertTo: ac => gateSide(ac.gate) === 'west' ? ['Townsville', 'SMOKA'] : ['Sydney', 'BLAKA'],")
cut('    const order = t ===', '    for (const k of order)', "    const order = t === 'C' ? ['C', 'R'] : t === 'INT' ? ['INT', 'APR', 'R'] : t === 'REG' ? ['REG', 'Q', 'APR', 'R'] : [t, 'V', 'Q', 'J', 'APR', 'R'];\n")
sub("const rw = ac.gaRwy, F = FINAL[rw] || FINAL['26L'];", "const rw = ac.gaRwy, F = FINAL[rw] || FINAL['19R'];")
sub("// missed approach: climb straight ahead, then direct to MOPAR (west flow) or LORNI (east flow)", "// missed approach: climb straight ahead, then direct to the fix its approach names")
cut('  taxiHint: rw =>', '  airports: LFPG.AIRPORTS, via: {},', """  taxiHint: rw => `Runway ${rw} departures enter at ${[...new Set(endHolds(rw).map(k => HOLDS[k].ref))].join(' or ')}.`,
  diverts: [{ cs: 'QFA551', t: 'B738', o: 'YSSY', gate: 'S', to: 'Sydney' }, { cs: 'VOZ382', t: 'B738', o: 'YBCS', gate: 'N', to: 'Townsville' },
    { cs: 'ANZ137', t: 'A21N', o: 'NZAA', gate: 'E', to: 'Gold Coast' }, { cs: 'JST442', t: 'A21N', o: 'YPPH', gate: 'W', to: 'Sydney' }],
""")
sub("const top = sidTopOf(ac.sid), say = `flight level ${Math.round(top/100)}`;", "const top = sidTopOf(ac.sid), say = `${top} feet`;")
cut('  atisPanel(w){', '  atisLines({', """  atisPanel(w){
    const c = cfgNow(), cw = Math.max(...landRwys(c).map(r => Math.abs(windComp(w, crsOf(r)).crossG))), bad = !minsOk(w, S.rwy), r = rwyFor(w);
    return `<div class="warnline${bad ? ' bad' : ''}">Runway ${CFG[c].name} direction: ${flowText(c)}${configOf(r.land) !== c ? ` (wind favours ${CFG[configOf(r.land)].name})` : ''} · ${bad ? 'below the ILS minima' : 'independent parallel operations'} · crosswind ${Math.round(cw)} kt. Each arrival lands on the side its STAR serves; departures leave from the side their route heads for.</div>`;
  },
""")
sub("`This is De Gaulle information ${L}", "`This is Brisbane information ${L}")
sub("`${CFG[c].name} configuration. Expect ILS approach runways", "`Expect ILS approach runways")
sub("Independent parallel approaches in progress.", "Independent parallel approaches and departures in progress.")
sub("    out.push('Arriving aircraft vacate the outer runway and hold short of the inner runway until cleared to cross.');\n", "")
cut('    hero: () => [', '    thumb(k, zoom, W){', """    hero: () => [
      ['QFA541', -27.60, 153.02, 20, 180, PAL.light.arr], ['VOZ349', -27.16, 153.23, 200, 200, PAL.light.arr], ['SIA251', -27.66, 152.98, 20, 210, PAL.light.arr],
      ['QFA647', -27.24, 153.16, 20, 210, PAL.light.dep], ['UAE434', -27.20, 153.00, 340, 240, PAL.light.dep],
      ['ANZ134', -26.90, 153.70, 80, 430, 'rgba(60,75,95,.7)'], ['JST442', -27.50, 152.30, 90, 400, 'rgba(60,75,95,.7)'], ['QFA972', -26.60, 152.90, 180, 420, 'rgba(60,75,95,.7)']
    ],
    demo(mk, park){
      const fin = add(THR['01L'], norm(CRS['01L'] + 180), 2.6), fin2 = add(THR['01R'], norm(CRS['01R'] + 180), 4.2), out = add(THR['01R'], CRS['01R'], 4.5);
      const hk = endHolds('01L')[0], hp = GN[HOLDS[hk].node].p, ids = t => exStand(t).id;
      return [
        mk('QFA647', 'B738', 'DEP', park(ids('Q'), { need: null, reqAt: 99999 })), mk('VOZ351', 'B738', 'DEP', park(ids('V'), { need: null, reqAt: 99999 })),
        mk('JST817', 'A320', 'DEP', { ground: true, state: 'HOLDPT', hp: hk, x: hp[0], y: hp[1], hdg: CRS['01L'], gs: 0 }),
        mk('QFA541', 'B738', 'ARR', { state: 'FINAL', mode: 'FINAL', app: '01L', freq: 'TWR', x: fin[0], y: fin[1], hdg: CRS['01L'], alt: ELEV + 830, gs: 145, vs: -750, o: 'YSSY' }),
        mk('SIA251', 'A359', 'ARR', { state: 'FINAL', mode: 'FINAL', app: '01R', freq: 'TWR', x: fin2[0], y: fin2[1], hdg: CRS['01R'], alt: ELEV + 1330, gs: 150, vs: -750, o: 'WSSS' }),
        mk('UAE434', 'A388', 'DEP', { state: 'CLIMB', x: out[0], y: out[1], hdg: 30, alt: ELEV + 3000, gs: 210, vs: 2000, tgtAlt: 6000, d: 'OMDB' })
      ];
    },
""")
sub("const c = zoom === 'apron' ? exStand('2F').p : EN(1200, -700);", "const c = zoom === 'apron' ? exStand('INT').p : EN(300, 300);")
sub("figHold: 'OKIPA', emergHp: 'Q6',", "figHold: 'BLAKA', emergHp: 'A1',")
sub("cmdHint: 'Command, e.g. AFR1249 APP 26L · AFR1180 TAXI · BAW314 CROSS · / to focus, Tab cycles flights'", "cmdHint: 'Command, e.g. QFA541 APP 01L · QFA647 TAXI · VOZ349 CROSS · / to focus, Tab cycles flights'")
sub("s.pts.map(p => p[0])));\nconst SID_ENDS", "Object.values(s).flatMap(r => r.map(p => p[0]))));\nconst SID_ENDS")
sub("new Set(Object.values(LFPG.SIDS).map(s => s.pts[s.pts.length - 1][0]));", "new Set(Object.values(LFPG.SIDS).flatMap(s => Object.values(s.via || {}).map(v => v[v.length - 1])));")
sub("if (!LFPG.NAV[id]) wp(", "wp(")
sub("for (const [id, n] of Object.entries(LFPG.NAV)) wp(id, ...n.p, { note: `${n.name} ${n.freq}` });\n", "")
sub("  depRwyOf, landRwyOf,\n", "  depRwyOf, landRwyOf,\n  arrRoute: ac => landRwyOf(ac),     // the arrival is routed to the runway on its side, not the flow's first\n")
s = s.replace('LFPG_GROUND', 'YBBN_GROUND').replace('lfpg-ground.js', 'ybbn-ground.js').replace('drawLfpg', 'drawYbbn')
s = s.replace('LFPG.', 'YBBN.')
sub("['p' + k, {", "['x' + k, {")
open('src/airports/ybbn-engine.js', 'w').write(s)
