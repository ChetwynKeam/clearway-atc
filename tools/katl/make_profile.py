#!/usr/bin/env python3
"""src/airports/katl.js: the Atlanta profile (fixes, STARs, ILS, SIDs, traffic) in the shape kjfk.js has. The airline, type, place and airport tables are
copied from kjfk.js (the FAA-airport tables) and extended. usage: make_profile.py > ../../src/airports/katl.js"""
import math, re, os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__)); K = open(os.path.join(HERE, '..', '..', 'src', 'airports', 'kjfk.js')).read()
ARP = (33 + 38/60 + 12/3600, -(84 + 25/60 + 41/3600))
def dm(s):                                              # N33°37.74' W84°26.10' -> degrees
    m = re.match(r"([NSEW])(\d+)°(\d+\.\d+)", s); v = int(m[2]) + float(m[3])/60
    return -v if m[1] in 'SW' else v
def ll(a, b): return [round(dm(a), 5), round(dm(b), 5)]
# fixes and navaids with coordinates printed on the FAA arrival charts (p128 WHINZ2, p133 ROME5, p138 SINCA6, p139 LAGRANGE4)
FIX = {
  'BEBAD': ll("N35°11.20'", "W82°41.38'"), 'RUBIE': ll("N34°18.47'", "W83°38.84'"), 'WHINZ': ll("N34°04.99'", "W83°50.88'"), 'VICTU': ll("N33°57.51'", "W84°00.61'"),
  'RIPPI': ll("N32°54.54'", "W83°20.33'"), 'SINCA': ll("N33°04.87'", "W83°36.29'"), 'HUSKY': ll("N33°19.83'", "W83°58.81'"), 'BEYLO': ll("N33°18.37'", "W83°05.61'"),
  'DRAKK': ll("N35°44.82'", "W86°22.09'"), 'NEUTO': ll("N35°04.70'", "W85°50.04'"), 'ERLIN': ll("N34°05.23'", "W85°01.32'"), 'DALAS': ll("N33°57.14'", "W84°50.88'"),
  'HONIE': ll("N33°11.03'", "W85°01.72'"), 'TIROE': ll("N33°18.39'", "W84°41.96'"),
}
NAV = {
  'ATL': ('Atlanta VORTAC', '116.90', ll("N33°37.74'", "W84°26.10'")), 'ODF': ('Foothills VORTAC', '113.40', ll("N34°41.75'", "W83°17.86'")),
  'DBN': ('Dublin VORTAC', '113.10', ll("N32°33.81'", "W82°49.80'")), 'RMG': ('Rome VORTAC', '115.40', ll("N34°09.75'", "W85°07.16'")),
  'LGC': ('LaGrange VORTAC', '115.60', ll("N33°02.95'", "W85°12.37'")), 'SPA': ('Spartanburg VORTAC', '115.70', ll("N35°02.02'", "W81°55.62'")),
  'IRQ': ('Colliers VORTAC', '113.90', ll("N33°42.44'", "W82°09.72'")),
}
# runway thresholds (OpenStreetMap threshold nodes), elevations (ft) and lengths (ft) from the airport diagram and the approach plates
THR = {'8L': (33.6495406, -84.4390323), '26R': (33.6495486, -84.4094603), '8R': (33.6467936, -84.4383683), '26L': (33.6468016, -84.4055153),
       '9L': (33.634711, -84.4479795), '27R': (33.6347099, -84.4089297), '9R': (33.6318132, -84.4479678), '27L': (33.6318255, -84.4184051),
       '10': (33.6202798, -84.4478221), '28': (33.6202844, -84.4183223)}
LEN = {'8L26R': 9000, '8R26L': 10000, '9L27R': 12390, '9R27L': 9000, '1028': 9000}
M2NM = 1/1852; KY = 60*1852
def brg(a, b):
    ky, kx = KY, KY*math.cos(math.radians(a[0])); return (math.degrees(math.atan2((b[1]-a[1])*kx, (b[0]-a[0])*ky))) % 360
def dest(p, b, nm):
    la, lo = math.radians(p[0]), math.radians(p[1]); d = nm/3440.065; b = math.radians(b)
    la2 = math.asin(math.sin(la)*math.cos(d) + math.cos(la)*math.sin(d)*math.cos(b))
    return [round(math.degrees(la2), 5), round(math.degrees(lo + math.atan2(math.sin(b)*math.sin(d)*math.cos(la), math.cos(d) - math.sin(la)*math.sin(la2))), 5)]
# the ILS plates (p37-99) give the localiser, and for each runway the intermediate fix at about 15 DME and the final approach fix at about 7 DME from the
# localiser antenna; the antenna is at the far end, so the distance from the threshold is the DME minus the runway length
ILSDATA = {  # rwy: (ident, freq, IF name, IF DME, FAF name, FAF DME)
  '8L': ('I-HFW', '109.30', 'JAAJJ', 15.2, 'SCHEL', 7.4), '8R': ('I-ATL', '109.90', 'PEARI', 15.4, 'BBURG', 7.2), '9L': ('I-HZK', '110.50', 'ARRBE', 15.4, 'KIMMS', 6.9),
  '9R': ('I-FUN', '108.90', 'GGUYY', 15.2, 'BURNY', 6.7), '10': ('I-OMO', '111.55', 'DEWHY', 18.8, 'DAELE', 6.8),
  '26R': ('I-GXZ', '110.10', 'HAINZ', 15.6, 'AJAAY', 6.8), '26L': ('I-BRU', '108.70', 'BOYKN', 15.5, 'DEJAA', 6.7), '27R': ('I-AFA', '111.30', None, 15.0, None, 6.8),
  '27L': ('I-FSQ', '108.50', 'SEJAY', 15.6, 'DEPOT', 7.1), '28': ('I-PKU', '111.75', 'WONZR', 11.9, 'JUBBA', 6.8)}
ELEV = {'8L': 1015, '8R': 1024, '9L': 1019, '9R': 1026, '10': 1000, '26R': 990, '26L': 995, '27R': 977, '27L': 985, '28': 998}
OPP = {'8L': '26R', '26R': '8L', '8R': '26L', '26L': '8R', '9L': '27R', '27R': '9L', '9R': '27L', '27L': '9R', '10': '28', '28': '10'}
RID = {'8L': '8L26R', '26R': '8L26R', '8R': '8R26L', '26L': '8R26L', '9L': '9L27R', '27R': '9L27R', '9R': '9R27L', '27L': '9R27L', '10': '1028', '28': '1028'}
ILS = {}
for rw, (loc, freq, ifn, ifd, fn, fd) in ILSDATA.items():
    out = (brg(THR[rw], THR[OPP[rw]]) + 180) % 360; L = LEN[RID[rw]]*0.3048/1852
    ifn = ifn or 'I' + rw; fn = fn or 'F' + rw
    FIX[ifn] = dest(THR[rw], out, ifd - L); FIX[fn] = dest(THR[rw], out, fd - L)
    fafAlt = int((ELEV[rw] + (fd - L)*319)//100*100)
    ILS[rw] = {'loc': loc, 'freq': freq, 'ifx': ifn, 'faf': fn, 'ifAlt': 4000, 'fafAlt': fafAlt, 'missed': ['ATL', 4000]}
fixes = ',\n    '.join(f"{k}: [{v[0]:.5f}, {v[1]:.5f}]" for k, v in sorted(FIX.items()))
navs = ',\n    '.join(f"{k}: {{ name: '{n}', freq: '{f}', p: [{p[0]:.5f}, {p[1]:.5f}] }}" for k, (n, f, p) in NAV.items())
ils = ',\n    '.join(f"'{rw}': {{ loc: '{i['loc']}', freq: '{i['freq']}', ifx: '{i['ifx']}', faf: '{i['faf']}', ifAlt: {i['ifAlt']}, fafAlt: {i['fafAlt']}, missed: ['ATL', 4000] }}" for rw, i in ILS.items())
thr = ', '.join(f"'{k}': [{v[0]}, {v[1]}]" for k, v in THR.items())
# the common tables from kjfk.js: radio names, airline codes and types, aircraft types, places and airport positions
i = K.index('  // airline radio telephony'); j = K.index('  // where cruising flights over')
common = K[i:j]
common = common.replace("seen at Kennedy", "seen at Atlanta")
# extra airlines and airports for Atlanta
common = common.replace("ACA: 'Air Canada' };", "ACA: 'Air Canada', SWA: 'Southwest', NKS: 'Spirit Wings', SKW: 'Skywest', FFT: 'Frontier Flight', GJS: 'Lindbergh', ENY: 'Envoy', DAL: 'Delta' };")
common = common.replace("OO: 'SKW', MQ: 'ENY' };", "OO: 'SKW', MQ: 'ENY', WN: 'SWA', NK: 'NKS', G7: 'GJS' };")
common = common.replace("ACA: 'E175' };", "ACA: 'E175', SWA: 'B738', NKS: 'A320', GJS: 'CRJ9' };")
common = common.replace("  const PLACES = {", "  const PLACES = {\n    'new york jfk': 'KJFK', 'new york laguardia': 'KLGA', 'newark': 'KEWR', 'new york': 'KJFK', 'memphis': 'KMEM', 'birmingham': 'KBHM', 'indianapolis': 'KIND', 'columbus': 'KCMH', 'charleston': 'KCHS', 'savannah': 'KSAV', 'houston hobby': 'KHOU', 'san antonio': 'KSAT', 'kansas city': 'KMCI', 'chicago midway': 'KMDW', 'montgomery': 'KMGM',")
common = common.replace("  const AIRPORTS = {", "  const AIRPORTS = {\n    KLGA: [40.7769, -73.8740, 'New York LaGuardia'], KEWR: [40.6925, -74.1687, 'Newark'], KMEM: [35.0424, -89.9767, 'Memphis'], KBHM: [33.5629, -86.7535, 'Birmingham'], KIND: [39.7173, -86.2944, 'Indianapolis'], KCMH: [39.9980, -82.8919, 'Columbus'], KCHS: [32.8986, -80.0405, 'Charleston'], KSAV: [32.1276, -81.2021, 'Savannah'], KMSY: [29.9934, -90.2580, 'New Orleans'], KIAH: [29.9844, -95.3414, 'Houston'], KHOU: [29.6454, -95.2789, 'Houston Hobby'], KSAT: [29.5337, -98.4698, 'San Antonio'], KMCI: [39.2976, -94.7139, 'Kansas City'], KMDW: [41.7868, -87.7522, 'Chicago Midway'], KSTL: [38.7487, -90.3700, 'St Louis'], KPDX: [45.5898, -122.5951, 'Portland'], KMGM: [32.3006, -86.3940, 'Montgomery'], KCLE: [41.4117, -81.8498, 'Cleveland'], KBOS: [42.3656, -71.0096, 'Boston'], KATL: [33.6407, -84.4277, 'Atlanta'],")
common = re.sub(r"  const ALTERNATES.*", "", common)
body = f"""// ═════════════════════════ Atlanta Hartsfield-Jackson (KATL) airport profile ═════════════════════════
// Everything the Clearway engine needs to know that is true only of Atlanta. Sources: the FAA d-TPP charts (SE-4, 06 FEB 2014 cycle): airport diagram,
// the ILS plates for the ten runway ends, the WHINZ TWO, ROME FIVE, SINCA SIX and LAGRANGE FOUR arrivals (whose charts print the fix coordinates) and
// the DAWGS SIX, MUNSN SIX, JCKTS SEVEN, COKEM SEVEN, RMBLN SEVEN and THRSR SEVEN departures (names and initial headings); OpenStreetMap for the
// taxiways, stands, aprons and terminals (katl-ground.js). Positions are lat/lon (WGS84); courses are TRUE (variation 4.4° W: true = magnetic - 4.4).
// Generated by tools/katl/make_profile.py. Plain data plus a few small functions, like kjfk.js; katl-engine.js turns it into the engine's globals.
// Approximations (README): SID exit fixes are the VORs in each direction that the charts print coordinates for; STAR altitudes are rounded.

const KATL = (() => {{
  const FIX = {{
    {fixes}
  }};
  const NAV = {{
    {navs}
  }};
  // runways: thresholds (OpenStreetMap), lengths from the airport diagram. Two close pairs, 8L/26R with 8R/26L and 9L/27R with 9R/27L, and 10/28 to the south.
  const RWY = {{
    thr: {{ {thr} }},
    lengthFt: {json.dumps(LEN).replace('"', "'")}, widthFt: {{ '8L26R': 150, '8R26L': 150, '9L27R': 150, '9R27L': 150, '1028': 150 }},
    var: -4.4
  }};
  // STARs (charts; the arrivals end "expect radar vectors to final approach course after <last fix>"). Expect-altitudes are rounded from the charts.
  const STARS = {{
    'WHINZ2': {{ from: 'NE', pts: [['BEBAD', 11000], ['ODF'], ['RUBIE', 11000], ['WHINZ', 7000], ['VICTU', 6000]], expect: 'expect radar vectors to final approach course after VICTU' }},
    'SINCA6': {{ from: 'SE', pts: [['DBN', 10000], ['RIPPI', 8000], ['SINCA', 4000], ['HUSKY', 4000]], expect: 'expect radar vectors to final approach course after HUSKY' }},
    'ROME5':  {{ from: 'NW', pts: [['DRAKK', 14500], ['NEUTO', 14500], ['RMG', 11000], ['DALAS', 7000]], expect: 'expect radar vectors to final approach course after DALAS' }},
    'LGC4':   {{ from: 'SW', pts: [['LGC', 12000], ['HONIE', 12000], ['TIROE', 5000]], expect: 'expect radar vectors to final approach course after TIROE' }}
  }};
  // ILS approaches (plates): the intermediate fix near 15 DME and the final approach fix near 7 DME, as the plates name them (I27R and F27R are placeholders:
  // its plate was not parsed); CAT I 200 ft and 1/2 mile (CAT II/III on 8L, 8R, 9R, 10, 26R, 27L and 28 by special authorisation: not modelled).
  const ILS = {{
    {ils}
  }};
  // SIDs. All the RNAV SIDs start with the runway heading (095 magnetic east, 275 west: 090.6 and 270.6 true); the departure then flies direct to its exit.
  const SIDS = {{
    ATL6:   {{ spoken: 'Atlanta Six', init: {{ '8L': 91, '8R': 91, '9L': 91, '9R': 91, '10': 91, '26L': 271, '26R': 271, '27L': 271, '27R': 271, '28': 271 }}, top: 5000 }},
    DAWGS6: {{ spoken: 'Dawgs Six', rnav: true, rwys: ['8L', '8R', '9L', '9R', '10', '26L', '26R', '27L', '27R', '28'], pts: ['SPA'] }},
    MUNSN6: {{ spoken: 'Munson Six', rnav: true, rwys: ['8L', '8R', '9L', '9R', '10', '26L', '26R', '27L', '27R', '28'], pts: ['IRQ'] }},
    JCKTS7: {{ spoken: 'Jackets Seven', rnav: true, rwys: ['8L', '8R', '9L', '9R', '10', '26L', '26R', '27L', '27R', '28'], pts: ['DBN'] }},
    COKEM7: {{ spoken: 'Coke Em Seven', rnav: true, rwys: ['8L', '8R', '9L', '9R', '10', '26L', '26R', '27L', '27R', '28'], pts: ['LGC'] }},
    RMBLN7: {{ spoken: 'Ramblin Seven', rnav: true, rwys: ['8L', '8R', '9L', '9R', '10', '26L', '26R', '27L', '27R', '28'], pts: ['RMG'] }}
  }};
  // the four corner posts: the STAR an arrival flies, where the simulator picks it up, the departure exit (the SID's direction) and the Atlanta Center sector
  const DIR = {{
    NE: {{ star: 'WHINZ2', entry: 'RUBIE', exit: 'SPA', route: ['SPA'], rnav: 'DAWGS6', ctr: 'ne', name: 'the North-East, New York, Boston and Europe' }},
    SE: {{ star: 'SINCA6', entry: 'RIPPI', exit: 'DBN', route: ['DBN'], rnav: 'JCKTS7', ctr: 'se', name: 'Florida, the Caribbean and South America' }},
    SW: {{ star: 'LGC4', entry: 'LGC', exit: 'LGC', route: ['LGC'], rnav: 'COKEM7', ctr: 'sw', name: 'New Orleans, Texas and Mexico' }},
    NW: {{ star: 'ROME5', entry: 'RMG', exit: 'RMG', route: ['RMG'], rnav: 'RMBLN7', ctr: 'nw', name: 'Chicago, the Midwest and the West Coast' }}
  }};
  const PLACE_DIR = {{
    KJFK: 'NE', KLGA: 'NE', KEWR: 'NE', KBOS: 'NE', KPHL: 'NE', KBWI: 'NE', KDCA: 'NE', KIAD: 'NE', KPIT: 'NE', KBUF: 'NE', KPVD: 'NE', KPWM: 'NE', KRDU: 'NE', KCLT: 'NE', KCLE: 'NE', KCMH: 'NE', CYYZ: 'NE', CYUL: 'NE', KORF: 'NE', KRIC: 'NE',
    EGLL: 'NE', EGKK: 'NE', EGCC: 'NE', EIDW: 'NE', LFPG: 'NE', EDDF: 'NE', EHAM: 'NE', LSZH: 'NE', LEMD: 'NE', EDDM: 'NE', LIRF: 'NE', LIMC: 'NE', LTFM: 'NE', EKCH: 'NE', LEBL: 'NE', LPPT: 'NE', OMDB: 'NE', OTHH: 'NE',
    KMIA: 'SE', KFLL: 'SE', KMCO: 'SE', KTPA: 'SE', KPBI: 'SE', KRSW: 'SE', KJAX: 'SE', KSAV: 'SE', KCHS: 'SE', TJSJ: 'SE', MYNN: 'SE', MKJS: 'SE', MDPC: 'SE', MDSD: 'SE', SKBO: 'SE', SCEL: 'SE', SBGR: 'SE', SAEZ: 'SE', TNCA: 'SE', MPTO: 'SE', MMUN: 'SE', MWCR: 'SE',
    KMSY: 'SW', KIAH: 'SW', KHOU: 'SW', KAUS: 'SW', KSAT: 'SW', KMGM: 'SW', KBHM: 'SW', MMMX: 'SW', KDFW: 'NW',
    KORD: 'NW', KMDW: 'NW', KMSP: 'NW', KDEN: 'NW', KLAS: 'NW', KPHX: 'NW', KLAX: 'NW', KSFO: 'NW', KSAN: 'NW', KSEA: 'NW', KPDX: 'NW', KSLC: 'NW', KMKE: 'NW', KSTL: 'NW', KMCI: 'NW', KMEM: 'NW', KBNA: 'NW', KIND: 'NW', KDTW: 'NW', KCVG: 'NW',
    RKSI: 'NW', RJTT: 'NW', RJAA: 'NW', VHHH: 'NW'
  }};
  const dirFor = icao => DIR[PLACE_DIR[icao] || 'NW'];
  // units and frequencies (airport diagram). Atlanta Center sectors are representative.
  const UNITS = {{
    atis: {{ name: 'Atlanta information', freq: '119.650' }}, del: {{ name: 'Atlanta Clearance', freq: '118.100' }},
    gnd: {{ name: 'Atlanta Ground', freq: {{ '8L26R': '121.900', '8R26L': '121.900', '9L27R': '121.750', '9R27L': '121.750', '1028': '121.650' }} }},
    twr: {{ name: 'Atlanta Tower', freq: {{ '8L26R': '119.100', '8R26L': '125.325', '9L27R': '123.850', '9R27L': '119.300', '1028': '119.500' }} }},
    app: {{ name: 'Atlanta Approach', freq: '127.900' }}, dep: {{ name: 'Atlanta Departure', freq: '125.550' }}
  }};
  const CTR = {{ ne: ['Atlanta Center', '132.575'], se: ['Atlanta Center', '134.300'], sw: ['Atlanta Center', '133.250'], nw: ['Atlanta Center', '127.050'] }};
  const APREQ = [];
  const TA = 18000, TZ = 'America/New_York';

  // traffic: a representative week built from Delta's banks (Delta is about three quarters of the real traffic) with Delta Connection, Southwest, Spirit,
  // Frontier and the international flights; about 110 movements an hour through the day, as the real airport runs on its five runways (three landing, two
  // departing). Each domestic bank is repeated four or five times, each route a few minutes off the others. Operators and routes are
  // real; flight numbers and times are representative, not a published timetable.
  const L = (o, n, ap, t, times, turn, days = '1234567') => ({{ o, n, ap, t, times, turn, days }});
  const BANKS = ['06:50', '08:40', '10:30', '12:20', '14:10', '16:00', '17:50', '19:40', '21:20'];
  const bank = (...ix) => ix.map(i => BANKS[i]);
  const ROUTES = [
    L('DAL', 400, 'KLAX', 'B739', bank(1, 4, 7), 70), L('DAL', 440, 'KSFO', 'A321', bank(2, 5), 75), L('DAL', 480, 'KSEA', 'B739', bank(1, 5), 75), L('DAL', 520, 'KLAS', 'B739', bank(2, 6), 70),
    L('DAL', 560, 'KPHX', 'A321', bank(3), 70), L('DAL', 600, 'KDEN', 'A320', bank(1, 4, 7), 65), L('DAL', 640, 'KSLC', 'B739', bank(2, 5), 65), L('DAL', 680, 'KDFW', 'A321', bank(0, 3, 6), 55),
    L('DAL', 720, 'KIAH', 'B739', bank(1, 4, 7), 55), L('DAL', 760, 'KAUS', 'A320', bank(2, 6), 55), L('DAL', 800, 'KMSY', 'B739', bank(0, 3, 6), 50), L('DAL', 840, 'KMCO', 'A321', bank(0, 2, 4, 6, 8), 50),
    L('DAL', 900, 'KMIA', 'A321', bank(1, 3, 5, 7), 55), L('DAL', 940, 'KFLL', 'B739', bank(0, 2, 5, 7), 50), L('DAL', 980, 'KTPA', 'B739', bank(1, 4, 7), 50), L('DAL', 1020, 'KRSW', 'A320', bank(2, 6), 50),
    L('DAL', 1060, 'KPBI', 'A320', bank(3), 50), L('DAL', 1100, 'KJAX', 'B739', bank(0, 4), 45), L('DAL', 1140, 'KCLT', 'A320', bank(1, 3, 5, 7), 45), L('DAL', 1180, 'KRDU', 'A320', bank(2, 6), 45),
    L('DAL', 1220, 'KBNA', 'A320', bank(0, 3, 5, 8), 45), L('DAL', 1260, 'KMEM', 'A319', bank(1, 6), 45), L('DAL', 1300, 'KSTL', 'A320', bank(2, 7), 45), L('DAL', 1340, 'KORD', 'A321', bank(0, 2, 4, 6), 55),
    L('DAL', 1380, 'KMSP', 'A321', bank(1, 5), 55), L('DAL', 1420, 'KDTW', 'A320', bank(0, 3, 6), 50), L('DAL', 1460, 'KCVG', 'A320', bank(2, 5), 45), L('DAL', 1500, 'KIND', 'A319', bank(1, 6), 45),
    L('DAL', 1540, 'KCMH', 'A319', bank(3, 7), 45), L('DAL', 1580, 'KPIT', 'A319', bank(2, 6), 45), L('DAL', 1620, 'KCLE', 'A319', bank(4), 45), L('DAL', 1660, 'KBOS', 'A321', bank(0, 3, 5, 7), 60),
    L('DAL', 1700, 'KJFK', 'A321', bank(0, 2, 4, 6, 8), 60), L('DAL', 1740, 'KLGA', 'B739', bank(1, 3, 5, 7), 55), L('DAL', 1780, 'KEWR', 'A321', bank(2, 4, 6), 55), L('DAL', 1820, 'KDCA', 'A320', bank(0, 2, 4, 6, 8), 50),
    L('DAL', 1860, 'KIAD', 'A319', bank(3), 45), L('DAL', 1900, 'KBWI', 'A319', bank(5), 45), L('DAL', 1940, 'KPHL', 'A320', bank(1, 4, 7), 50), L('DAL', 1980, 'KBUF', 'A319', bank(6), 45),
    L('DAL', 2020, 'KCHS', 'A319', bank(2, 5, 8), 45), L('DAL', 2060, 'KSAV', 'A319', bank(1, 6), 45), L('DAL', 2100, 'KBHM', 'A319', bank(0, 4, 7), 45), L('DAL', 2140, 'KSAN', 'B739', bank(3), 70),
    L('DAL', 2180, 'KPDX', 'B739', bank(4), 75), L('DAL', 2220, 'KMCI', 'A320', bank(2), 50), L('DAL', 2260, 'KHOU', 'B739', bank(5), 50),
    L('EDV', 3000, 'KDCA', 'CRJ9', bank(1, 4, 7), 45), L('EDV', 3040, 'KCLT', 'CRJ9', bank(0, 3, 6), 40), L('EDV', 3080, 'KMGM', 'CRJ9', bank(2, 5, 8), 40), L('EDV', 3120, 'KBNA', 'CRJ9', bank(1, 6), 40),
    L('SKW', 3500, 'KMEM', 'E175', bank(1, 5), 40), L('SKW', 3540, 'KJAX', 'E175', bank(2, 6), 40), L('SKW', 3580, 'KRDU', 'E175', bank(0, 4), 40), L('SKW', 3620, 'KCHS', 'E175', bank(3, 7), 40),
    L('GJS', 4000, 'KSAV', 'CRJ9', bank(2, 6), 40), L('GJS', 4040, 'KPIT', 'CRJ9', bank(1, 5), 40),
    L('SWA', 1000, 'KMCO', 'B738', bank(1, 5), 50), L('SWA', 1040, 'KBWI', 'B738', bank(2), 50), L('SWA', 1080, 'KMDW', 'B738', bank(4), 55), L('SWA', 1120, 'KDEN', 'B738', bank(3), 60),
    L('NKS', 700, 'KFLL', 'A320', bank(2, 7), 55), L('NKS', 740, 'KLAS', 'A320', bank(5), 70), L('FFT', 600, 'KDEN', 'A20N', bank(4), 60), L('FFT', 640, 'KPHL', 'A20N', bank(6), 55),
    L('AAL', 100, 'KDFW', 'A321', bank(2, 6), 60), L('AAL', 140, 'KCLT', 'A320', bank(4), 50), L('UAL', 200, 'KORD', 'A320', bank(1, 5), 55), L('UAL', 240, 'KIAH', 'B739', bank(3), 55),
    L('DAL', 60, 'EGLL', 'A333', ['16:30'], 225), L('DAL', 70, 'LFPG', 'A333', ['16:55'], 215), L('DAL', 80, 'EHAM', 'A333', ['17:10'], 215), L('DAL', 90, 'EDDF', 'B763', ['17:25'], 210),
    L('DAL', 100, 'LEMD', 'A332', ['17:40'], 200), L('DAL', 110, 'LSZH', 'B763', ['16:10'], 210), L('DAL', 120, 'LIRF', 'B763', ['16:40'], 200), L('DAL', 130, 'EIDW', 'B763', ['17:05'], 190),
    L('BAW', 227, 'EGLL', 'B772', ['08:30'], 150), L('VIR', 103, 'EGLL', 'A359', ['09:25'], 150), L('AFR', 682, 'LFPG', 'B77W', ['09:40'], 150), L('KLM', 621, 'EHAM', 'B789', ['10:10'], 140),
    L('DLH', 441, 'EDDF', 'B748', ['09:55'], 150), L('UAE', 21, 'OMDB', 'A388', ['14:25'], 170), L('QTR', 755, 'OTHH', 'B77W', ['12:45'], 170, '1357'), L('THY', 12, 'LTFM', 'B77W', ['14:50'], 160, '1246')
  ];
  const FIRST = [['DAL', 1099, 'KMCO', 'A321', '06:00'], ['DAL', 1199, 'KDFW', 'A321', '06:05'], ['DAL', 1299, 'KLAX', 'B739', '06:10'], ['DAL', 1399, 'KJFK', 'A321', '06:15'], ['DAL', 1499, 'KORD', 'A320', '06:20'],
    ['DAL', 1599, 'KBOS', 'A321', '06:25'], ['DAL', 1699, 'KMIA', 'A321', '06:30'], ['DAL', 1799, 'KDCA', 'A320', '06:35'], ['EDV', 2999, 'KCLT', 'CRJ9', '06:40'], ['SWA', 999, 'KMCO', 'B738', '06:45'],
    ['NKS', 699, 'KFLL', 'A320', '06:50'], ['DAL', 1899, 'KPHL', 'A320', '06:55']];
  const LAST = [['DAL', 1999, 'KMCO', 'A321', '22:30'], ['DAL', 2099, 'KJFK', 'A321', '22:45'], ['DAL', 2199, 'KDFW', 'A321', '22:55'], ['DAL', 2299, 'KLAX', 'B739', '23:05']];
  // local times to the engine's UTC "HH:MM" (EDT, UTC-4)
  const utc = t => {{ const m = +t.slice(0, 2)*60 + +t.slice(3) + 4*60; return String(Math.floor(m/60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }};
  const plus = (t, min) => {{ const m = +t.slice(0, 2)*60 + +t.slice(3) + min; return String(Math.floor(m/60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }};
  const TIMETABLE = [];
  for (const [i, r] of ROUTES.entries()) {{
    // the long-haul flights fly once; a domestic route's banks are repeated through the hour, nothing leaving after 23:00
    const times = r.turn > 100 ? r.times : r.times.flatMap(t => (i % 2 ? [0, 14, 28, 41, 55] : [0, 22, 46, 69]).map(o => plus(t, o + i*7 % 23))).filter(t => t >= '06:00' && t <= '22:00');
    times.forEach((t, k) => {{
    const n = r.n + 2*k + (k < 20 && !(r.o === 'DAL' && r.n + 2*k >= 1090 && r.n + 2*k < 2300 && (r.n + 2*k) % 100 >= 90) ? 0 : 3000), a = r.o + n, d = r.o + (n + 1);
    TIMETABLE.push([a, r.ap, utc(t), r.turn ? d : null, r.turn ? r.ap : null, r.turn ? utc(plus(t, r.turn)) : null, r.t, r.days, null]);
    }});
  }}
  for (const [o, n, ap, t, at] of FIRST) TIMETABLE.push([null, null, null, o + n, ap, utc(at), t, '1234567', null]);
  for (const [o, n, ap, t, at] of LAST) TIMETABLE.push([o + n, ap, utc(at), null, null, null, t, '1234567', null]);
  const LONG_STAY = [];
  const EXTRA = [
    {{ cs: 'DAL1477', t: 'A321', k: 'ARR', o: 'KLAX' }}, {{ cs: 'DAL613', t: 'B739', k: 'DEP', d: 'KMCO' }}, {{ cs: 'SWA2117', t: 'B738', k: 'ARR', o: 'KMDW' }},
    {{ cs: 'EDV5383', t: 'CRJ9', k: 'DEP', d: 'KPIT' }}, {{ cs: 'BAW225', t: 'B772', k: 'ARR', o: 'EGLL' }}, {{ cs: 'DAL1227', t: 'A321', k: 'DEP', d: 'KDFW' }},
    {{ cs: 'DAL917', t: 'A321', k: 'ARR', o: 'KSLC' }}, {{ cs: 'SKW4521', t: 'E175', k: 'DEP', d: 'KBNA' }}, {{ cs: 'DAL2213', t: 'A320', k: 'DEP', d: 'KJFK' }},
    {{ cs: 'NKS721', t: 'A320', k: 'ARR', o: 'KFLL' }}, {{ cs: 'DAL1361', t: 'B739', k: 'DEP', d: 'KTPA' }}, {{ cs: 'DAL1185', t: 'A321', k: 'ARR', o: 'KMIA' }},
    {{ cs: 'DAL2307', t: 'A320', k: 'DEP', d: 'KMSP' }}, {{ cs: 'KLM623', t: 'B789', k: 'ARR', o: 'EHAM' }}, {{ cs: 'DAL455', t: 'A321', k: 'ARR', o: 'KLAX' }},
    {{ cs: 'FFT1029', t: 'A20N', k: 'DEP', d: 'KDEN' }}, {{ cs: 'DAL2633', t: 'A321', k: 'ARR', o: 'KORD' }}, {{ cs: 'AAL1185', t: 'A321', k: 'DEP', d: 'KDFW' }}
  ];
  const EXERCISES = {{
    dep: {{ name: 'Atlanta 1 · Dawgs Six off 26L', wx: 'sw', rwy: '26R', depRwy: '26L', sched: [{{ cs: 'DAL1103', t: 'A321', k: 'DEP', d: 'KJFK', m: 0, stand: 'B19' }}] }},
    arr: {{ name: 'Atlanta 2 · ILS 26R and a runway crossing', wx: 'sw', rwy: '26R', depRwy: '26L', sched: [{{ cs: 'DAL702', t: 'B739', k: 'ARR', o: 'KLAX', m: 0 }}] }},
    cross: {{ name: 'Atlanta 3 · Crossings and releases', wx: 'sw', rwy: '26R', depRwy: '26L', sched: [{{ cs: 'DAL1', t: 'A321', k: 'ARR', o: 'KDEN', m: 0 }}, {{ cs: 'DAL101', t: 'A320', k: 'DEP', d: 'KBOS', m: 0, stand: 'C20' }}, {{ cs: 'DAL401', t: 'A321', k: 'DEP', d: 'KLAX', m: 6, stand: 'D12' }}] }}
  }};
  const WX_PRESETS = {{
    sw:    {{ name: 'West flow: land 26R, depart 26L',                  short: 'West',       metar: 'KATL 051751Z 26010KT 10SM FEW045 SCT250 24/13 A3002' }},
    ne:    {{ name: 'East flow: land 8L, depart 8R',                    short: 'East',       metar: 'KATL 051751Z 09008KT 10SM SCT050 BKN250 21/10 A3015' }},
    nw:    {{ name: 'Gusty north-westerly: land 27L, depart 27R',       short: 'North-west', metar: 'KATL 051751Z 30016G26KT 10SM FEW050 12/00 A3010' }},
    se:    {{ name: 'Low cloud on an easterly: land 9R, depart 9L',     short: 'South-east', metar: 'KATL 051751Z 10009KT 6SM BR OVC012 16/14 A3004' }},
    ifr:   {{ name: 'Rain and a low ceiling, ILS near the minima',      short: 'IFR',        metar: 'KATL 051751Z 26010KT 1 1/2SM -RA BR OVC004 15/14 A3001' }},
    storm: {{ name: 'Summer thunderstorms over the field',              short: 'Storms',     metar: 'KATL 051951Z 25016G30KT 3SM TSRA BKN030CB OVC060 28/22 A2987' }},
    fog:   {{ name: 'Dense fog: CAT III',                               short: 'Fog',        metar: 'KATL 051051Z 00000KT 1/4SM FG VV001 14/14 A3012' }},
    snow:  {{ name: 'Winter snow on a north-westerly',                  short: 'Snow',       metar: 'KATL 051451Z 31014G22KT 1SM -SN BR BKN008 OVC015 M01/M03 A3002' }}
  }};

{common}  const ALTERNATES = [['Birmingham', 'KBHM', 'LGC'], ['Charlotte', 'KCLT', 'SPA'], ['Macon', 'KMCN', 'DBN']];

  return {{
    icao: 'KATL', iata: 'ATL', name: 'Atlanta Hartsfield-Jackson', city: 'Atlanta', country: 'United States', arp: [{ARP[0]:.6f}, {ARP[1]:.6f}], elev: 1026,
    FIX, NAV, RWY, STARS, ILS, SIDS, DIR, PLACE_DIR, dirFor, UNITS, CTR, APREQ, TA, TZ, ALTERNATES,
    TIMETABLE, LONG_STAY, EXTRA, EXERCISES, WX_PRESETS, TEL, AIRLINE_ICAO, AIRLINE_TYPE, TYPES, PLACES, AIRPORTS,
    data: {{ metar: 'katl/metar.txt', flights: 'katl/flights.json' }},
    features: {{ roadCrossing: false, sra: false, parallelRunways: true, crossings: true, faa: true }}
  }};
}})();
if (typeof module !== 'undefined') module.exports = KATL;
"""
sys.stdout.write(body)
