#!/usr/bin/env python3
"""src/airports/katl-engine.js from kjfk-engine.js (the engine's multi-runway airport with FAA phraseology) by string patches: five runways in two close
pairs and a single south runway, four corner posts, Atlanta's concourses. usage: python3 make_engine.py"""
import os, re
HERE = os.path.dirname(os.path.abspath(__file__)); SRC = os.path.join(HERE, '..', '..', 'src', 'airports')
s = open(os.path.join(SRC, 'kjfk-engine.js')).read()
def sub(old, new, n=1):
    global s
    c = s.count(old); assert c >= 1 and (n == 0 or c == n), (c, old[:80]); s = s.replace(old, new)
def subre(pat, new):
    global s
    s, n = re.subn(pat, new, s, flags=re.S); assert n == 1, (n, pat[:70])
sub("// ═════════════════════════ New York JFK (KJFK) airport profile for the engine", "// ═════════════════════════ Atlanta Hartsfield-Jackson (KATL) airport profile for the engine")
sub("// Generated", "// Generated") if False else None
subre(r"// kjfk-ground\.js \(metres east and north of the ARP\)\. Kennedy has four runways in two parallel pairs, so it is the\n// engine's multi-runway airport", "// katl-ground.js (metres east and north of the ARP). Atlanta has five runways (two close parallel pairs and a runway to the south), so it is the\n// engine's multi-runway airport")
sub("normally land 22L, depart 22R", "normally land 26R, depart 26L")
sub("describe 4R/22L, the runway the website figures show", "describe 9R/27L, the runway the website figures show")
sub("// Arrivals on 4R/22L reach the terminals only by crossing 4L/22R", "// Arrivals on 26R reach the terminals only by crossing 26L (and those on 27L by crossing 27R)")
sub("width: { '4L22R': 61, '13R31L': 61 }[r.id] || 46", "width: 46")
sub("['4R22L', '4L22R', '13L31R', '13R31L']", "['9R27L', '9L27R', '8R26L', '8L26R', '1028']")
sub("const RWY_M = R0.len, THR_LO_M = R0.thr['4R'], THR_HI_M = R0.thr['22L'];\nconst RW_LO = '4R', RW_HI = '22L';", "const RWY_M = R0.len, THR_LO_M = R0.thr['9R'], THR_HI_M = R0.thr['27L'];\nconst RW_LO = '9R', RW_HI = '27L';")
sub("({ '4L': '4R', '4R': '4L', '22L': '22R', '22R': '22L', '13L': '13R', '13R': '13L', '31L': '31R', '31R': '31L' })[rw]", "({ '8L': '8R', '8R': '8L', '26L': '26R', '26R': '26L', '9L': '9R', '9R': '9L', '27L': '27R', '27R': '27L' })[rw]")
# stands: concourses
subre(r"const TERMINAL_OF = \{.*?\};\n", """// Delta uses concourses A-D for domestic flights and E-F for international; Southwest is at C, the others at T and D; Delta Connection at B, C and D
const DOM = ac => /^K|^C/.test(ac.o || ac.d || '') || !ac.o && !ac.d;
const TERMS_OF = ac => { const a = ac.cs.slice(0, 3), intl = ac.perf && ac.perf.wake === 'H' || !/^[KC]/.test((ac.kind === 'ARR' ? ac.o : ac.d) || 'K');
  if (a === 'DAL') return intl ? ['F', 'E'] : ['A', 'B', 'C', 'D']; if (a === 'EDV' || a === 'SKW' || a === 'GJS') return ['B', 'C', 'D']; if (a === 'SWA') return ['C'];
  if (a === 'AAL' || a === 'UAL' || a === 'NKS' || a === 'FFT') return ['T', 'D']; return intl ? ['F', 'E'] : ['T', 'D']; };
""")
sub("return { id, term, p, m: mOf(p), off: offOf(p), node, area: 'civil', occ: null }; });", "return { id, term, p, m: mOf(p), off: offOf(p), node, area: term === 'R' ? 'remote' : 'civil', occ: null }; });")
subre(r"const HARDSTANDS = \[.*?\]\];\n", "const HARDSTANDS = [];\n")
subre(r"const CARGO_STANDS = \[.*?\]\];\n", "const CARGO_STANDS = [];\n")
sub("a hot spot", "a hot spot") if False else None
sub("// hot spot HS 1 (FAA NE hot spots): the Kilo and Juliett junction near runway 4L and 31L", "// hot spot HS1 (FAA SE hot spots): taxiways C and D at runway 8R-26L")
sub("n.adj.some(([, e]) => e.tw === 'K') && n.adj.some(([, e]) => e.tw === 'J')", "n.adj.some(([, e]) => e.tw === 'C') && n.adj.some(([, e]) => e.tw === 'D')")
sub("cx.fillStyle = C.paint; cx.strokeStyle = C.paint;\n    for (const R of RWY_LIST) {\n      const hw", "cx.fillStyle = C.paint; cx.strokeStyle = C.paint;\n    for (const R of RWY_LIST) {\n      const hw") if False else None
sub("/^(DEEZZ|SKORR|GAYEL|COATE|MERIT|GREKI|BETTE|WAVEY|RNGRR|CRAIL)$/.test(id)", "false")
sub("const RADAR_REF = WP.JFK.p;", "const RADAR_REF = WP.ATL.p;")
sub("const ENTRY_ALT = { N: 13000, NE: 14000, E: 14000, S: 12000, SW: 12000, W: 13000, NW: 13000 };\nconst PRE_ALT = { N: 27000, NE: 29000, E: 33000, S: 27000, SW: 25000, W: 29000, NW: 29000 };", "const ENTRY_ALT = { NE: 14000, SE: 12000, SW: 14000, NW: 15000 };\nconst PRE_ALT = { NE: 29000, SE: 27000, SW: 27000, NW: 29000 };")
sub("...(/^22/.test(rw) && STAR_OF(g).rw22 ? STAR_OF(g).rw22 : [])", "")
sub("// 13R has no ILS: in the south-east flow it is the departure runway. Its arrivals would fly the VOR/DME or Parkway Visual.\n", "")
sub("// the departure runway may be 13R (no ILS): an arrival's route for it is the 13L one\nfor (const g of GATES) ARR_ROUTE[g]['13R'] = ARR_ROUTE[g]['13L'];\n", "")
sub("|| 'JFK5';", "|| 'ATL6';")
sub("const gateFor = ap => ap === 'KJFK' ? 'W'", "const gateFor = ap => ap === 'KATL' ? 'NW'")
sub("(KJFK.PLACE_DIR[ap] || 'W')", "(KJFK.PLACE_DIR[ap] || 'NW')")
sub("const relUnit = ac => 'New York Center';", "const relUnit = ac => 'Atlanta Center';")
sub("// ILS CAT I: 200 ft and 1/2 SM (RVR 1800)", "// ILS CAT I: 200 ft and 1/2 SM (RVR 1800); the CAT II/III runways are not modelled")
sub("const sraMinsOk = w => minsOk(w, '22L');", "const sraMinsOk = w => minsOk(w, '26R');")
subre(r"// runway configuration by wind:.*?\nconst depFor", """// runway configuration by wind: the pair with the most headwind (calm: the west flow, land 26R and depart 26L). The real airport lands on both the outer
// runways (26R and 27L, 8L and 9R) and departs on both inner ones at once; here one pair works at a time.
const CONFIGS = [['26R', '26L'], ['27L', '27R'], ['8L', '8R'], ['9R', '9L']];
function rwyFor(w){
  if (w.vrb || w.spd < 5) return { land: '26R', dep: '26L' };
  let best = null; for (const [l, d] of CONFIGS) { const h = windComp(w, crsOf(l)).head; if (!best || h > best.h + 0.5) best = { land: l, dep: d, h }; }
  return { land: best.land, dep: best.dep };
}
const depFor""")
subre(r"// Manhattan: below 2,000 ft.*?\n\n", "\n")
sub("icao: 'KJFK', name: 'New York JFK', coordName: 'Kennedy', radarName: 'JFK', utcOff: -4,", "icao: 'KATL', name: 'Atlanta', coordName: 'Atlanta', radarName: 'ATL', utcOff: -4,")
sub("// two tower frequencies: 119.1 for 4R/22L and 13L/31R, 123.9 for 4L/22R and 13R/31L. Arrivals call the one for their runway.", "// a tower and a ground frequency for each runway pair (airport diagram). Arrivals call the one for their runway.")
sub("gnd: [KJFK.UNITS.gnd.name, KJFK.UNITS.gnd.freq],", "get gnd(){ return [KJFK.UNITS.gnd.name, KJFK.UNITS.gnd.freq[RWYS_BY_END(S.rwy).id]]; },")
sub("defRwy: '22L', defWx: 'sw',", "defRwy: '26R', defWx: 'sw',")
sub("liveName: 'JFK Airport',", "liveName: 'Atlanta Airport',")
sub("turbName: 'New York',", "turbName: 'Atlanta',")
sub("1000Z to 0200Z next day: 06:00 to 22:00 in New York", "1000Z to 0200Z next day: 06:00 to 22:00 in Atlanta")
sub("gnd: [mOf(ARP), offOf(ARP), 4600, 3800]", "gnd: [mOf(ARP), offOf(ARP), 5600, 4200]")
sub("// departures need a release only on flow-restricted routes: Boston and the Washington corridor (Approval Request)", "// no departure needs an approval request")
sub("remote hardstands for long turnarounds (towed to the gate), shown as their own group in the stand picker", "remote ramps for long turnarounds (towed to a concourse), shown as their own group in the stand picker")
sub("areaNames: { civil: 'gates', remote: 'remote hardstands' },", "areaNames: { civil: 'gates', remote: 'remote ramps' },")
sub("termName: t => t === 'R' ? 'Remote hardstands' : t === 'C' ? 'Cargo stands' : 'Terminal ' + t,", "termName: t => t === 'R' ? 'Remote ramps' : t === 'T' ? 'Terminal T' : 'Concourse ' + t,")
sub("remoteWord: s => s.term === 'C' ? 'cargo stand' : 'hardstand',", "remoteWord: s => 'remote ramp',")
sub("prefArea: ac => { const t = TERMINAL_OF[ac.cs.slice(0, 3)] || '4'; return { key: t, name: 'Terminal ' + t, has: s => s.term === t }; },", "prefArea: ac => { const ts = TERMS_OF(ac); return { key: ts.join(''), name: ts.length > 1 ? 'Concourses ' + ts.join(', ') : 'Concourse ' + ts[0], has: s => ts.includes(s.term) }; },")
sub("standFor: ac => { const t = TERMINAL_OF[ac.cs.slice(0, 3)] || '4'; // the smallest free stand of its terminal that takes it, at random across the terminal\n    const free = STANDS.filter(s => standFree(s, ac) && s.term === t)", "standFor: ac => { const ts = TERMS_OF(ac); // the smallest free stand of its concourses that takes it, at random across them\n    const free = STANDS.filter(s => standFree(s, ac) && ts.includes(s.term))")
sub("inboundAlt: gate => gate === 'S' || gate === 'SW' ? 8000 : 9000,", "inboundAlt: gate => gate === 'SE' || gate === 'SW' ? 8000 : 9000,")
sub("divertTo: ac => ac.gate === 'S' || ac.gate === 'SW' || ac.gate === 'W' || ac.gate === 'NW' ? ['Newark', 'PUCKY'] : ['Boston', 'MERIT'],", "divertTo: ac => ac.gate === 'SE' || ac.gate === 'NE' ? ['Charlotte', 'SPA'] : ['Birmingham', 'LGC'],")
sub("terrain: { name: 'the Manhattan skyline', poly: MANHATTAN, min: 2000, low: 1500, msg: ac => `${ac.cs} is over Manhattan at ${Math.round(ac.alt)} ft (One World Trade Center is 1,776 ft)${ac.alt < 1500 ? ', OBSTACLE' : ''}.` },\n", "")
sub("F = FINAL[rw] || FINAL['22L']", "F = FINAL[rw] || FINAL['26R']")
sub("// Kennedy Five: the initial heading by runway after 400 ft (31L/R: the Breezy Point climb, left turn direct Canarsie);\n  // RNAV SIDs turn for their first fix at 520 ft", "// the initial heading by runway after 400 ft; RNAV SIDs turn for their first fix at 520 ft")
sub("KJFK.SIDS.JFK5.init[ac.depRwy]", "KJFK.SIDS.ATL6.init[ac.depRwy]")
sub("ac.turnDir = Math.sign(angDiff(ac.hdg, h)) || 0; if (/^31/.test(ac.depRwy)) ac.turnDir = -1;", "ac.turnDir = Math.sign(angDiff(ac.hdg, h)) || 0;")
sub("Kennedy has no turning pads: the crew lines up straight onto the runway.", "Atlanta has no turning pads: the crew lines up straight onto the runway.")
subre(r"  // medical diversions: flights crossing the New York area at cruise\n  diverts: \[.*?\],\n  airports", "  // medical diversions: flights crossing the Atlanta area at cruise\n  diverts: [{ cs: 'UAL917', t: 'B772', o: 'KIAD', gate: 'NE', to: 'London' }, { cs: 'DAL871', t: 'B789', o: 'KJFK', gate: 'NE', to: 'Paris' },\n    { cs: 'AAL1281', t: 'A321', o: 'KMIA', gate: 'SE', to: 'Charlotte' }, { cs: 'SWA1955', t: 'B738', o: 'KMSY', gate: 'SW', to: 'Birmingham' }],\n  airports")
sub("`${KJFK.UNITS.gnd.name}, gate ${ac.stand.id}", "`${KJFK.UNITS.gnd.name}, gate ${ac.stand.id}")
sub("Arrivals on 4R/22L cross 4L/22R to reach the terminals.", "Arrivals cross the inner runway to reach the concourses.")
sub("`Kennedy airport information ${phonetic(L)}", "`Atlanta airport information ${phonetic(L)}")
sub("out.push('Readback all runway hold short instructions. Departures to Boston and the Washington area: expect a call for release.');", "out.push('Readback all runway hold short instructions.');")
subre(r"    hero: \(\) => \[.*?\n    \],\n    demo\(mk, park\)\{.*?\n    \},\n    thumb", """    hero: () => [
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
        mk('DAL1111', 'A321', 'ARR', { state: 'INBOUND', x: inb[0], y: inb[1], hdg: 200, alt: 9000, gs: 250, vs: -1000, tgtAlt: 8000, o: 'KJFK' })
      ];
    },
    thumb""")
sub("STANDS.find(s => s.id === 'B31').p", "STANDS.find(s => s.id === 'B19').p")
sub("figHold: 'CAMRN', emergHp: 'FB~2',", "figHold: 'VICTU', emergHp: Object.keys(HOLDS)[0],")
sub("cmdHint: 'Command, e.g. JBU702 A30 APP · DAL1103 TAXI · AAL1 CROSS · / to focus, Tab cycles flights'", "cmdHint: 'Command, e.g. DAL702 A30 APP · DAL1103 TAXI · DAL1 CROSS · / to focus, Tab cycles flights'")
subre(r"// maintenance hangars \(OpenStreetMap hangar buildings.*", "// no maintenance hangars are modelled at Atlanta yet\nAPT.hangars = [];\n")
sub("KJFK.SIDS.JFK5.init[depRw()]", "KJFK.SIDS.ATL6.init[depRw()]")
sub("typeof init === 'string' ? 'Breezy Point climb' : `fly heading", "`fly heading")
sub("['k' + k, { ...e, sched", "['a' + k, { ...e, sched")
# the rest: names
s = s.replace('KJFK_GROUND', 'KATL_GROUND').replace('kjfk-ground.js', 'katl-ground.js').replace('kjfk.js', 'katl.js').replace('drawKjfkTop', 'drawKatlTop').replace('drawKjfk', 'drawKatl')
s = s.replace("'KJFK'", "'KATL'")
s = s.replace('KJFK', 'KATL')
open(os.path.join(SRC, 'katl-engine.js'), 'w').write(s)
left = [(i+1, l.strip()[:150]) for i, l in enumerate(s.split('\n')) if re.search(r"JFK|Kennedy|New York|\b22[LR]\b|\b4[LR]\b|\b13[LR]\b|\b31[LR]\b|Manhattan|Terminal 4|'4'", l)]
print(len(left), 'lines still name JFK things'); [print(*x) for x in left[:40]]
