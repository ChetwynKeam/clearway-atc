#!/usr/bin/env python3
# src/airports/zbaa-engine.js: the Istanbul engine (ltfm-engine.js) reworked for Beijing's three runways and its own names.
# Run once when the Istanbul engine changes: python3 tools/zbaa/make_engine.py
import re
s = open('src/airports/ltfm-engine.js').read()
def sub(a, b, n=1):
    global s
    assert a in s, a[:90]
    s = s.replace(a, b) if n == 0 else s.replace(a, b, n)
def cut(a, b, new):
    global s
    i = s.index(a); j = s.index(b, i); s = s[:i] + new + s[j:]

cut('// ═════════════════════════ Istanbul Airport (LTFM) airport profile for the engine', 'Object.assign(TYPES, LTFM.TYPES);', """// ═════════════════════════ Beijing Capital (ZBAA) airport profile for the engine ═════════════════════════
// Builds every global the engine reads from the chart data in zbaa.js (ZBAA) and the aerodrome in zbaa-ground.js (metres
// east and north of the origin). Made by tools/zbaa/make_engine.py from the Istanbul engine. In the north flow arrivals
// land on 36L, 36R and 01 and departures leave from 36L and 36R; in the south flow they land on 18R, 18L and 19 and leave
// from 18R and 18L. S.rwy names the flow (its west runway, 36L or 18R) and each aircraft gets its own runway: an arrival
// lands on the side its STAR serves, a departure on the side its SID heads for.
""")
sub("['16R34L', '16L34R', '17L35R', '17R35L', '1836', '0927']", "['18R36L', '18L36R', '0119']")
sub("// 16R/34L first: the runway", "// 18R/36L first: the runway")
sub("R0.thr['16R'], THR_HI_M = R0.thr['34L']", "R0.thr['18R'], THR_HI_M = R0.thr['36L']")
sub("RW_LO = '16R', RW_HI = '34L'", "RW_LO = '18R', RW_HI = '36L'")
cut('const parallelOf', '\n// no road crossing', "const parallelOf = rw => ({ '18R': '18L', '18L': '18R', '19': '18L', '36L': '36R', '36R': '36L', '01': '36R' })[rw];")
sub('(30-1P)', '(10-1P)')
# (the east side's departures use the middle runway: each runway is named once)
sub("[CFG[c].dep.west, CFG[c].dep.mid, CFG[c].dep.east]", "[...new Set([CFG[c].dep.west, CFG[c].dep.mid, CFG[c].dep.east])]")
cut("const tail09 = () =>", "const cfgNow", "const configOf = rw => /^(36|01)/.test(rw) ? 'north' : 'south';\n")
# stands: the areas the ground file names them by
cut('// stands: the contact piers A to G', 'const STANDS =', "// stands: Terminal 3 (and its satellites and apron stands), Terminal 2 and 1, the west aprons and the north cargo aprons\n")
sub("term = TERM_OF_AREA[ar] || 'R';", "term = ar;")
sub("area: term === 'R' || term === 'C' ? 'remote' : 'civil'", "area: term === 'W' || term === 'N' ? 'remote' : 'civil'")
cut('const TERM_NAME =', 'const TERM_LABELS', "const TERM_NAME = { T3: 'Terminal 3', T2: 'Terminal 2', W: 'west apron', N: 'cargo apron' };\n")
sub("if (s.term !== 'R' && s.term !== 'APR')", "if (s.term === 'T3' || s.term === 'T2' || s.term === 'N')")
sub("[(t === 'C' ? 'CARGO' : TERM_NAME[t].toUpperCase())", "[(t === 'N' ? 'CARGO' : TERM_NAME[t].toUpperCase())")
# the Istanbul runway 09 paving
s = re.sub(r"\n[^\n]*pathP\(\[EN\(1125, -2368\.9\)[^\n]*cx\.stroke\(\);(?=\n)", '', s)
s = re.sub(r"\n[^\n]*// G2 into runway 09", '', s)
sub("const ALL_ENDS = ['16R', '16L', '34L', '34R', '17L', '17R', '35L', '35R', '18', '36'];", "const ALL_ENDS = ['18R', '18L', '19', '36L', '36R', '01'];")
sub("const relUnit = ac => 'Istanbul Control';", "const relUnit = ac => 'Beijing Control';")
sub("Object.entries(LTFM.EXERCISES).map(([k, e]) => ['u' + k", "Object.entries(LTFM.EXERCISES).map(([k, e]) => ['q' + k")
cut('// the flow: north preferred', '// ═════════════════════════ engine hooks', """// the flow: north preferred; south when the tailwind on 36 reaches 6 kt (or the crosswind 25 kt)
function rwyFor(w){
  if (w.vrb || w.spd < 5) return { land: '36L', dep: '36L' };
  const n = windComp(w, crsOf('36L')), so = windComp(w, crsOf('18R'));
  return (n.headG > -6 && Math.abs(n.crossG) < 25) || so.head <= n.head ? { land: '36L', dep: '36L' } : { land: '18R', dep: '18R' };
}
const depFor = rw => CFG[configOf(rw)].dep.west;

""")
sub("const sraMinsOk = w => minsOk(w, '34L');", "const sraMinsOk = w => minsOk(w, '36L');")
cut('// the pier an airline uses', 'const flowText', """// the terminal an airline uses (zbaa.js): Air China and most foreign airlines Terminal 3
const isHeavy = ac => ac.perf && (ac.perf.wake === 'H' || ac.perf.wake === 'J');
const termOf = ac => LTFM.TERMINAL_OF[ac.cs.slice(0, 3)] || 'T3';
""")
sub("icao: 'LTFM', name: 'Istanbul', coordName: 'Istanbul', radarName: 'Yesilkoy', utcOff: 3, tz: 'Europe/Istanbul',",
    "icao: 'ZBAA', name: 'Beijing Capital', coordName: 'Beijing', radarName: 'Beijing', utcOff: 8, tz: 'Asia/Shanghai',")
sub("LTFM.UNITS.twr.freq['34L']", "LTFM.UNITS.twr.freq['36L']")
sub("initClimb: 5000, gaAlt: 4000, appAlt: 4000, handoffNM: 15, climbFL: 200, divertAlt: 11000,", "initClimb: 9850, gaAlt: 4000, appAlt: 4000, handoffNM: 15, climbFL: 200, divertAlt: 11000,")
sub("defRwy: '34L', defWx: 'north',", "defRwy: '36L', defWx: 'north',")
sub("liveName: 'Istanbul',", "liveName: 'Beijing Capital',")
sub("turbName: 'Istanbul',", "turbName: 'Beijing',")
sub("gnd: (() => { const c = EN(-1200, -700); return [mOf(c), offOf(c), 5600, 4600]; })()", "gnd: (() => { const c = EN(-100, -100); return [mOf(c), offOf(c), 5600, 5800]; })()")
# the chart's taxiway rules: S4 westbound only (HS14), the narrower lanes' wingspan limits (10-9) and the hot spots
sub("joinGaps(); tFillets({ R: 30 }); kinkLinks(); smoothKinks(); crossLinks();", """joinGaps(); tFillets({ R: 30 }); kinkLinks(); smoothKinks(); crossLinks();
const TWY_LIM = { Z1: 48, Z8: 36, Z15: 36, Z16: 24, Z20: 31, Z21: 31, Z22: 31, Z23: 32, Z24: 29, Z18: 1 };   // (Z18 is for push-backs only, HS12)
for (const e of GE) {
  if (TWY_LIM[e.tw]) e.lim = TWY_LIM[e.tw];
  if (e.tw === 'S4') { const dx = GN[e.b].p[0] - GN[e.a].p[0], dy = GN[e.b].p[1] - GN[e.a].p[1]; if (Math.abs(dx) > Math.abs(dy)) e.ow = dx < 0 ? 1 : -1; }
}""")
sub("twyLabels: [], hotspots: [], labels: [] };", "twyLabels: [], hotspots: (G.hotspots || []).map(([n, e, y]) => [n, ...inF0(e, y)]), labels: [] };")
sub("twr: [0, 0, 4.2]", "twr: [1.15, -0.4, 4.8]")
cut('    const order = t ===', '    for (const k of order)', "    const order = t === 'N' ? ['N', 'W'] : t === 'T2' ? ['T2', 'T3', 'W'] : ['T3', 'T2', 'W'];\n")
sub("divertTo: ac => gateSide(ac.gate) === 'west' ? ['Sabiha Gokcen', 'SADIK'] : ['Ankara', 'ERSEN'],", "divertTo: ac => gateSide(ac.gate) === 'east' ? ['Tianjin', 'DUMAP'] : ['Daxing', 'AVBOX'],")
sub("remoteWord: s => s.term === 'C' ? 'cargo stand' : 'remote stand',", "remoteWord: s => s.term === 'N' ? 'cargo stand' : 'remote stand',")
sub("const rw = ac.gaRwy, F = FINAL[rw] || FINAL['34L'];", "const rw = ac.gaRwy, F = FINAL[rw] || FINAL['36L'];")
cut('  diverts: [', '  airports: LTFM.AIRPORTS, via: {},', """  diverts: [{ cs: 'CCA938', t: 'B77W', o: 'EGLL', gate: 'W', to: 'Tianjin' }, { cs: 'CCA1502', t: 'A333', o: 'ZSSS', gate: 'SE', to: 'Tianjin' },
    { cs: 'CCA4102', t: 'A321', o: 'ZUUU', gate: 'SW', to: 'Daxing' }, { cs: 'CHH7802', t: 'B738', o: 'ZGGG', gate: 'S', to: 'Daxing' }],
""")
cut('    const c = cfgNow(), cw = Math.max', "  },\n  atisLines", """    const c = cfgNow(), cw = Math.max(...landRwys(c).map(r => Math.abs(windComp(w, crsOf(r)).crossG))), bad = !minsOk(w, S.rwy), r = rwyFor(w);
    return `<div class="warnline${bad ? ' bad' : ''}">${CFG[c].name} flow: ${flowText(c)}${configOf(r.land) !== c ? ` (wind favours the ${CFG[configOf(r.land)].name.toLowerCase()} flow)` : ''} · ${bad ? 'below the ILS minima' : 'three independent approaches'} · crosswind ${Math.round(cw)} kt. Each arrival lands on the side its STAR serves; departures leave from 36R or 36L (18L or 18R), on the side their route heads for.</div>`;
""")
sub("`This is Istanbul information ${L}", "`This is Beijing information ${L}")
# the landing page's scene
cut('    hero: () => [', '    thumb(k, zoom, W){', """    hero: () => [
      ['CCA1858', 39.80, 116.68, 353, 180, PAL.light.arr], ['CCA934', 39.62, 116.50, 340, 210, PAL.light.arr], ['CHH7605', 40.30, 116.45, 100, 200, PAL.light.arr],
      ['CCA1301', 40.18, 116.59, 350, 210, PAL.light.dep], ['CCA1501', 40.20, 116.66, 20, 250, PAL.light.dep],
      ['CCA985', 40.80, 115.80, 300, 430, 'rgba(60,75,95,.7)'], ['CES5101', 39.30, 117.40, 330, 400, 'rgba(60,75,95,.7)'], ['UAL888', 39.50, 118.20, 280, 420, 'rgba(60,75,95,.7)']
    ],
    demo(mk, park){
      const fin = add(THR['36L'], norm(CRS['36L'] + 180), 2.6), fin2 = add(THR['01'], norm(CRS['01'] + 180), 4.2), out = add(THR['36R'], CRS['36R'], 4.5);
      const hk = endHolds('36R')[0], hp = GN[HOLDS[hk].node].p, ids = t => exStand(t).id;
      return [
        mk('CCA1301', 'A333', 'DEP', park(ids('T3'), { need: null, reqAt: 99999 })), mk('CHH7801', 'B738', 'DEP', park(ids('T2'), { need: null, reqAt: 99999 })),
        mk('CCA1501', 'A333', 'DEP', { ground: true, state: 'HOLDPT', hp: hk, x: hp[0], y: hp[1], hdg: CRS['36R'], gs: 0 }),
        mk('CCA1858', 'A321', 'ARR', { state: 'FINAL', mode: 'FINAL', app: '36L', freq: 'TWR', x: fin[0], y: fin[1], hdg: CRS['36L'], alt: ELEV + 830, gs: 145, vs: -750, o: 'ZSSS' }),
        mk('CCA934', 'B789', 'ARR', { state: 'FINAL', mode: 'FINAL', app: '01', freq: 'TWR', x: fin2[0], y: fin2[1], hdg: CRS['01'], alt: ELEV + 1330, gs: 150, vs: -750, o: 'ZSPD' }),
        mk('CCA985', 'B77W', 'DEP', { state: 'CLIMB', x: out[0], y: out[1], hdg: 353, alt: ELEV + 3000, gs: 210, vs: 2000, tgtAlt: 9850, d: 'KSFO' })
      ];
    },
""")
sub("if (k === 'app') return v => { v.scale *= 1.3; };", "if (k === 'app') return v => { v.scale *= 1.3; };")
sub("const c = zoom === 'apron' ? exStand('INT').p : EN(-1200, -700);", "const c = zoom === 'apron' ? exStand('T3').p : EN(-100, -100);")
sub("figHold: 'DIVDI', emergHp: 'A1A',", "figHold: 'AA261', emergHp: 'P0',")
sub("cmdHint: 'Command, e.g. THY1980 APP 34L · THY1951 TAXI · THY717 CROSS · / to focus, Tab cycles flights'", "cmdHint: 'Command, e.g. CCA1858 APP 36L · CCA1301 TAXI · CCA934 CROSS · / to focus, Tab cycles flights'")
s = s.replace('LTFM_GROUND', 'ZBAA_GROUND').replace('ltfm-ground.js', 'zbaa-ground.js').replace('drawLtfm', 'drawZbaa')
s = s.replace('LTFM.', 'ZBAA.')
s = s.replace('(none at Copenhagen; kept', "(none at Istanbul's field; kept")
open('src/airports/zbaa-engine.js', 'w').write(s)
