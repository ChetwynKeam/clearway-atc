#!/usr/bin/env python3
# src/airports/ltfm-engine.js: the Paris engine (lfpg-engine.js) reworked for Istanbul's three sides (west, middle, east)
# and its own names. Run once when the Paris engine changes: python3 tools/ltfm/make_engine.py
s = open('src/airports/lfpg-engine.js').read()
def sub(a, b, n=1):
    global s
    assert s.count(a) >= 1, a[:90]
    s = s.replace(a, b) if n == 0 else s.replace(a, b, n)
def cut(a, b, new):
    global s
    i = s.index(a); j = s.index(b, i); s = s[:i] + new + s[j:]

cut('// ═════════════════════════ Paris Charles de Gaulle (LFPG) airport profile for the engine', 'Object.assign(TYPES, LFPG.TYPES);', """// ═════════════════════════ Istanbul Airport (LTFM) airport profile for the engine ═════════════════════════
// Builds every global the engine reads from the chart data in ltfm.js (LTFM) and the aerodrome in ltfm-ground.js (metres
// east and north of the origin). Made by tools/ltfm/make_engine.py from the Paris engine: three sides instead of two. In
// the north flow arrivals land on 34L, 35R and 36 and departures leave from 34R, 35L and 36; in the south flow they land
// on 16R, 17L and 18 and leave from 16L, 17R and 18. S.rwy names the flow (its west landing runway, 34L or 16R) and each
// aircraft gets its own runway: an arrival lands on the side its STAR serves, a departure on the side its SID heads for.
""")
sub("['08R26L', '08L26R', '09R27L', '09L27R']", "['16R34L', '16L34R', '17L35R', '17R35L', '1836', '0927']")
sub("// 08R/26L first: the runway", "// 16R/34L first: the runway")
sub("R0.thr['08R'], THR_HI_M = R0.thr['26L']", "R0.thr['16R'], THR_HI_M = R0.thr['34L']")
sub("RW_LO = '08R', RW_HI = '26L'", "RW_LO = '16R', RW_HI = '34L'")
cut('const parallelOf', '\n// no road crossing', "const parallelOf = rw => ({ '16R': '16L', '16L': '16R', '34L': '34R', '34R': '34L', '17L': '17R', '17R': '17L', '35R': '35L', '35L': '35R' })[rw];")
sub('(20-1P)', '(30-1P)')
sub("const configOf = rw => /^2/.test(rw) ? 'west' : 'east';", "const configOf = rw => /^3/.test(rw) ? 'north' : 'south';")
sub("[CFG[c].land.south, CFG[c].land.north]", "[CFG[c].land.west, CFG[c].land.mid, CFG[c].land.east]")
sub("[CFG[c].dep.south, CFG[c].dep.north]", "[CFG[c].dep.west, CFG[c].dep.mid, CFG[c].dep.east]")
cut('// stands, by the parking areas of the 20-9 charts', 'const STANDS =', """// stands: the contact piers A to G (A the domestic one here), the numbered apron stands beside them (100s to 300s), the
// remote stands in the north-west (H and the 133s, 400s and 500s) and the K stands on the cargo apron
const TERM_OF_AREA = { A: 'DOM', B: 'INT', C: 'INT', D: 'INT', E: 'INT', F: 'INT', G: 'INT', T1: 'APR', T2: 'APR', T3: 'APR', K: 'C' };
""")
sub("G.gates.filter(g => g[7] !== 'TT' && g[7] !== 'DI')", "G.gates")
sub("const gateSide = gate => (LFPG.DIR[gate] || LFPG.DIR.NE).side;", "const gateSide = gate => (LFPG.DIR[gate] || LFPG.DIR.NE).side;")
cut('const TERM_NAME =', 'const TERM_LABELS', "const TERM_NAME = { DOM: 'domestic pier', INT: 'international piers', APR: 'apron stands', C: 'cargo stands', R: 'remote stands' };\n")
sub("if (s.term !== 'R')", "if (s.term !== 'R' && s.term !== 'APR')")
# the STAR: picked up at the first of its fixes within 60 NM of the initial approach fix
cut("// the STAR for a direction in a flow", "const ENTRY = {}, ENTRY_ALT", """// the STAR for a direction in a flow, picked up at the first of its fixes within 60 NM (along the track) of its end
const STAR_OF = (g, c = cfgNow()) => LFPG.STARS[DIR[g].star[c]];
const entryIx = (g, c) => { const p = STAR_OF(g, c).pts; let i = p.length - 1, run = 0;
  while (i > 0) { run += dist(...WP[p[i-1][0]].p, ...WP[p[i][0]].p); if (run > 60) break; i--; } return i; };
const entryFix = (g, c = cfgNow()) => STAR_OF(g, c).pts[entryIx(g, c)][0];
const starFrom = (g, c) => STAR_OF(g, c).pts.slice(entryIx(g, c)).map(p => p[0]);
for (const [id, h] of Object.entries(LFPG.HOLDS_AIR)) WP[id].hold = { inb: Math.round(h.inb), min: h.min, left: h.turn === 'L' };
// where the simulator picks each arrival up, and at what level: the STAR's published altitude there (or the next one)
const starAltAt = (g, c) => { const a = STAR_OF(g, c).pts.slice(entryIx(g, c)).find(p => p[1]); return a ? a[1] : 11000; };
""")
sub("get: () => WP[DIR[g].entry[cfgNow()]].p", "get: () => WP[entryFix(g)].p")
sub("for (const id of Object.keys(LFPG.FIX)) if (/^BASE/.test(id)) WP[id].hide = true;\n", "")
cut('// ── ILS approaches: the localiser from', "  F.cum = new Array", """// ── ILS approaches: the localiser from the intercept point the chart names, the 3° glidepath from the platform altitude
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
    "// ── from the STAR end to the localiser: the approach chart's transition for the runway on the arrival's side")
sub("const ALL_ENDS = ['26L', '26R', '27L', '27R', '08L', '08R', '09L', '09R'];", "const ALL_ENDS = ['16R', '16L', '34L', '34R', '17L', '17R', '35L', '35R', '18', '36'];")
sub("LFPG.ILS[rw], seg = I.from[star[star.length - 1]] || [];", "LFPG.ILS[rw] || LFPG.ILS[CFG[c].land.west], seg = I.from[star[star.length - 1]] || [];")
sub("['west', 'east'].map(c => {", "['north', 'south'].map(c => {")
sub("const relUnit = ac => 'Paris Control';", "const relUnit = ac => 'Istanbul Control';")
sub("const exStand = t => STANDS.filter(s => s.term === t && s.line && (s.maxSpan || 40) >= 36)[0]", "const exStand = t => STANDS.filter(s => s.term === t && s.line && (s.maxSpan || 40) >= 36)[4]")
# weather: north preferred
cut('// the flow: west preferred', '// ═════════════════════════ engine hooks', """// the flow: north preferred (the prevailing wind); south when the tailwind on 34 reaches 6 kt (or the crosswind 25 kt)
function rwyFor(w){
  if (w.vrb || w.spd < 5) return { land: '34L', dep: '34R' };
  const n = windComp(w, crsOf('34L')), so = windComp(w, crsOf('16R'));
  return (n.headG > -6 && Math.abs(n.crossG) < 25) || so.head <= n.head ? { land: '34L', dep: '34R' } : { land: '16R', dep: '16L' };
}
const depFor = rw => CFG[configOf(rw)].dep.west;

""")
sub("const minsOk = (w, rw) =>", "const minsOk = (w, rw) =>")
sub("const sraMinsOk = w => minsOk(w, '26L');", "const sraMinsOk = w => minsOk(w, '34L');")
cut('// the terminal an airline uses; Air France', 'const flowText', """// the pier an airline uses: Turkish's domestic flights from the domestic one
const isHeavy = ac => ac.perf && (ac.perf.wake === 'H' || ac.perf.wake === 'J');
const termOf = ac => { const al = ac.cs.slice(0, 3), place = ac.kind === 'ARR' ? ac.o : ac.d; return al === 'THY' && /^LT/.test(place || '') && !isHeavy(ac) ? 'DOM' : LFPG.TERMINAL_OF[al] || 'INT'; };
""")
sub("icao: 'LFPG', name: 'Paris Charles de Gaulle', coordName: 'De Gaulle', radarName: 'CDG', utcOff: 2, tz: 'Europe/Paris',",
    "icao: 'LTFM', name: 'Istanbul', coordName: 'Istanbul', radarName: 'Yesilkoy', utcOff: 3, tz: 'Europe/Istanbul',")
sub("depRadar: [LFPG.UNITS.dep.name, LFPG.UNITS.dep.freq.north],", "depRadar: [LFPG.UNITS.dep.name, LFPG.UNITS.dep.freq.west],")
sub("LFPG.UNITS.twr.freq['26L']", "LFPG.UNITS.twr.freq['34L']")
sub("initClimb: 10000, gaAlt: 4000, appAlt: 4000, handoffNM: 15, climbFL: 200, divertAlt: 10000,", "initClimb: 5000, gaAlt: 4000, appAlt: 4000, handoffNM: 15, climbFL: 200, divertAlt: 11000,")
sub("defRwy: '26L', defWx: 'west',", "defRwy: '34L', defWx: 'north',")
sub("turbName: 'De Gaulle',", "turbName: 'Istanbul',")
sub("liveName: 'Paris Charles de Gaulle',", "liveName: 'Istanbul',")
sub("gnd: (() => { const c = EN(1200, -700); return [mOf(c), offOf(c), 5200, 4200]; })()", "gnd: (() => { const c = EN(-1200, -700); return [mOf(c), offOf(c), 5600, 4600]; })()")
sub("rwyConfigs: ['west', 'east'].map(c => ({ key: c, name: CFG[c].name, land: CFG[c].land.south,", "rwyConfigs: ['north', 'south'].map(c => ({ key: c, name: CFG[c].name, land: CFG[c].land.west,")
cut('  // independent parallel approaches to the two landing runways (the pairs', '    || (a.kind !== b.kind', """  // independent parallel approaches to the three landing runways (west, middle and east), and departures off the three
  // departure runways close in, on diverging SIDs
  sepOk: (a, b, d) => (a.kind === 'ARR' && b.kind === 'ARR' && a.app && b.app && RWYS_BY_END(a.app) !== RWYS_BY_END(b.app) && Math.max(dist(a.x, a.y, ...ARP), dist(b.x, b.y, ...ARP)) < 25)
""")
sub("prefArea: ac =>", "prefArea: ac =>")
cut('    const order = t ===', '    for (const k of order)', "    const order = t === 'C' ? ['C', 'R'] : t === 'DOM' ? ['DOM', 'INT', 'APR'] : ['INT', 'APR', 'DOM', 'R'];\n")
sub("inboundAlt: g => 11000,", "inboundAlt: g => ENTRY_ALT[g],")
sub("divertTo: ac => gateSide(ac.gate) === 'north' ? ['Brussels', 'VEDUS'] : ['Lyon', 'TRO'],", "divertTo: ac => gateSide(ac.gate) === 'west' ? ['Sabiha Gokcen', 'SADIK'] : ['Ankara', 'ERSEN2A' && 'ERSEN'],")
sub("['Ankara', 'ERSEN2A' && 'ERSEN']", "['Ankara', 'ERSEN']")
sub("const rw = ac.gaRwy, F = FINAL[rw] || FINAL['26L'];", "const rw = ac.gaRwy, F = FINAL[rw] || FINAL['34L'];")
sub("// missed approach: climb straight ahead, then direct to MOPAR (west flow) or LORNI (east flow)", "// missed approach: climb straight ahead, then direct to the chart's holding fix")
cut('  taxiHint: rw =>', '  airports: LFPG.AIRPORTS, via: {},', """  taxiHint: rw => `Runway ${rw} departures enter at ${[...new Set(endHolds(rw).map(k => HOLDS[k].ref))].join(' or ')}.`,
  diverts: [{ cs: 'BAW676', t: 'A320', o: 'EGLL', gate: 'NW', to: 'Ankara' }, { cs: 'UAE121', t: 'B77W', o: 'OMDB', gate: 'SE', to: 'Ankara' },
    { cs: 'DLH1300', t: 'A321', o: 'EDDF', gate: 'W', to: 'Izmir' }, { cs: 'AFL2138', t: 'A320', o: 'UUEE', gate: 'NE', to: 'Antalya' }],
""")
# the clearance: the SID's initial climb is an altitude here
sub("const top = sidTopOf(ac.sid), say = `flight level ${Math.round(top/100)}`;", "const top = sidTopOf(ac.sid), say = `${top} feet`;")
sub("altShort(Math.round(ac.alt/100)*100)", "altShort(Math.round(ac.alt/100)*100)")
cut('  atisPanel(w){', '  atisLines({', """  atisPanel(w){
    const c = cfgNow(), cw = Math.max(...landRwys(c).map(r => Math.abs(windComp(w, crsOf(r)).crossG))), bad = !minsOk(w, S.rwy), r = rwyFor(w);
    return `<div class="warnline${bad ? ' bad' : ''}">${CFG[c].name} flow: ${flowText(c)}${configOf(r.land) !== c ? ` (wind favours the ${CFG[configOf(r.land)].name.toLowerCase()} flow)` : ''} · ${bad ? 'below the ILS minima' : 'three independent approaches'} · crosswind ${Math.round(cw)} kt. Each arrival lands on the side its STAR serves; departures leave from the side their route heads for.</div>`;
  },
""")
sub("`This is De Gaulle information ${L}", "`This is Istanbul information ${L}")
sub("Independent parallel approaches in progress.", "Independent parallel approaches and departures in progress.")
sub("out.push('Arriving aircraft vacate the outer runway and hold short of the inner runway until cleared to cross.');", "out.push('Hold short of every runway until cleared to cross.');")
# the landing page's scene
cut('    hero: () => [', '    thumb(k, zoom, W){', """    hero: () => [
      ['THY1980', 41.02, 28.72, 0, 180, PAL.light.arr], ['THY717', 40.98, 29.02, 300, 210, PAL.light.arr], ['THY2171', 40.93, 28.76, 0, 200, PAL.light.arr],
      ['THY1951', 41.33, 28.71, 340, 210, PAL.light.dep], ['UAE124', 41.36, 28.80, 40, 250, PAL.light.dep],
      ['THY1', 41.70, 28.10, 300, 430, 'rgba(60,75,95,.7)'], ['PGT1102', 40.70, 29.70, 120, 400, 'rgba(60,75,95,.7)'], ['DLH1300', 41.20, 27.60, 90, 420, 'rgba(60,75,95,.7)']
    ],
    demo(mk, park){
      const fin = add(THR['34L'], norm(CRS['34L'] + 180), 2.6), fin2 = add(THR['36'], norm(CRS['36'] + 180), 4.2), out = add(THR['35L'], CRS['35L'], 4.5);
      const hk = endHolds('34R')[0], hp = GN[HOLDS[hk].node].p, ids = t => exStand(t).id;
      return [
        mk('THY1951', 'A321', 'DEP', park(ids('INT'), { need: null, reqAt: 99999 })), mk('THY2132', 'B738', 'DEP', park(ids('DOM'), { need: null, reqAt: 99999 })),
        mk('THY1823', 'A333', 'DEP', { ground: true, state: 'HOLDPT', hp: hk, x: hp[0], y: hp[1], hdg: CRS['34R'], gs: 0 }),
        mk('THY1980', 'A333', 'ARR', { state: 'FINAL', mode: 'FINAL', app: '34L', freq: 'TWR', x: fin[0], y: fin[1], hdg: CRS['34L'], alt: ELEV + 830, gs: 145, vs: -750, o: 'EGLL' }),
        mk('THY717', 'A359', 'ARR', { state: 'FINAL', mode: 'FINAL', app: '36', freq: 'TWR', x: fin2[0], y: fin2[1], hdg: CRS['36'], alt: ELEV + 1330, gs: 150, vs: -750, o: 'VIDP' }),
        mk('UAE124', 'B77W', 'DEP', { state: 'CLIMB', x: out[0], y: out[1], hdg: 0, alt: ELEV + 3000, gs: 210, vs: 2000, tgtAlt: 5000, d: 'OMDB' })
      ];
    },
""")
sub("const c = zoom === 'apron' ? exStand('2F').p : EN(1200, -700);", "const c = zoom === 'apron' ? exStand('INT').p : EN(-1200, -700);")
sub("figHold: 'OKIPA', emergHp: 'Q6',", "figHold: 'DIVDI', emergHp: 'A1A',")
sub("cmdHint: 'Command, e.g. AFR1249 APP 26L · AFR1180 TAXI · BAW314 CROSS · / to focus, Tab cycles flights'", "cmdHint: 'Command, e.g. THY1980 APP 34L · THY1951 TAXI · THY717 CROSS · / to focus, Tab cycles flights'")
s = s.replace('LFPG_GROUND', 'LTFM_GROUND').replace('lfpg-ground.js', 'ltfm-ground.js').replace('drawLfpg', 'drawLtfm')
s = s.replace('LFPG.', 'LTFM.')
sub("['p' + k, {", "['u' + k, {")
# a departure's runway is the one on the side its SID heads for (west, middle or east), not the nearest by taxi: with the
# piers beside 18/36, the nearest would put every departure there
cut('  const from = fromNode(ac); if (!from) return now[0];', 'const gateSide = gate', """  return CFG[cfgNow()].dep[gateSide(ac.gate)];
}
""")
sub('a departure leaves from the nearest by taxi.', 'a departure on the side its SID heads for.') if 'a departure leaves from the nearest by taxi.' in s else None
# runway 09 (departures only) takes the eastbound departures in both flows, off 18/36, unless it would mean a tailwind of
# more than 5 kt: then they go from 18 or 36 as before
sub("const CFG = LTFM.CONFIGS;\nconst configOf = rw => /^3/.test(rw) ? 'north' : 'south';", """const CFG = LTFM.CONFIGS;
const tail09 = () => { let w; try { w = S.wx; } catch (e) { return false; }    // (S is not made yet while the file loads)\n   return !!w && !w.vrb && w.spd > 5 && -windComp(w, CRS['09']).headG > 5; };
for (const c of ['north', 'south']) { const own = CFG[c].dep.east; Object.defineProperty(CFG[c].dep, 'east', { enumerable: true, get: () => tail09() ? own : '09' }); }
const configOf = rw => /^3/.test(rw === '09' ? S.rwy : rw) ? 'north' : 'south';""")
# the paving from the end of G2 to runway 09's threshold, continuous on the AIP chart and not in OpenStreetMap
sub("    drawPavement(lines, G.buildings", "    lines.push({ pts: [P2(EN(1125, -2368.9)), P2(EN(1197, -2368))], w: paveWidth() });   // G2 into runway 09\n    drawPavement(lines, G.buildings")
sub("pathP(FIL[k].W.map(([m, o]) => R.rm(m, o)), false); cx.stroke(); }", "pathP(FIL[k].W.map(([m, o]) => R.rm(m, o)), false); cx.stroke(); }\n    pathP([EN(1125, -2368.9), EN(1197, -2368)], false); cx.stroke();")
sub("    drawPavement(lines, G.buildings", "    for (const l of G.paint || []) lines.push({ pts: l.map(([e, n]) => P2(EN(e, n))), w: paveWidth() });\n    drawPavement(lines, G.buildings")
sub("pathP([EN(1125, -2368.9), EN(1197, -2368)], false); cx.stroke();", "pathP([EN(1125, -2368.9), EN(1197, -2368)], false); cx.stroke();\n    for (const l of G.paint || []) { pathP(l.map(([e, n]) => EN(e, n)), false); cx.stroke(); }")
# (the crossing of an angled exit keeps its yellow line: it is the only one there)
sub("if (a[0] === 'x' || b[0] === 'x') for", "if ((a[0] === 'x' || b[0] === 'x') && !(G.angled || []).includes(a) && !(G.angled || []).includes(b)) for")
open('src/airports/ltfm-engine.js', 'w').write(s)
