#!/usr/bin/env python3
# src/airports/ltfm.js from the charts' data: fixes.json (fixes.py), proc.json (procedures.py), the approaches as read off
# ILS 31-1 to 31-18, the day's boards (ltfm/flights.json, avionio.com) and tools/ltfm/template.js (the rest).
# usage: python3 tools/ltfm/make_airport.py
import json, math, re, collections, sys

F = {k: (v['lat'], v['lon']) for k, v in json.load(open('tools/ltfm/fixes.json')).items()}
P = json.load(open('tools/ltfm/proc.json'))
# two readings the label matching got wrong: FM436 took its neighbour's symbol on one chart, FM725 has its label set aside
F['FM436'] = (40.9037, 29.1630)
F['FM725'] = (40.9028, 27.7562)
del F['KESKN']   # its chart reading is a neighbouring symbol's: worked from the DME distance below (and 4,000 ft on 3°)

VAR = 5.5   # magnetic to true (the runways: 174° on the charts, 179.3° on the ground)
COS = math.cos(math.radians(41.3))
def go(p, mag, nm):
    b = math.radians(mag + VAR)
    return (p[0] + nm*math.cos(b)/60, p[1] + nm*math.sin(b)/60/COS)
# runway thresholds (the ground's)
THR = {'16R': (41.2985855, 28.7067348), '34L': (41.2648278, 28.7073894), '17L': (41.2988196, 28.727016), '35R': (41.261944, 28.727735),
       '18': (41.289681, 28.7561552), '36': (41.2623381, 28.7566823)}
OPP = {'16R': '34L', '17L': '35R', '18': '36', '34L': '16R', '35R': '17L', '36': '18'}
def final(rw, nm):   # a point on the extended centreline, nm before the threshold
    a, b = THR[rw], THR[OPP[rw]]
    L = math.hypot((a[0]-b[0])*60, (a[1]-b[1])*60*COS)
    return (a[0] + (a[0]-b[0])*nm/L, a[1] + (a[1]-b[1])*nm/L)

# ── the fixes only the approach charts show: the ones on a final approach by their DME distances, the transition and
# missed approach ones by the printed track and distance from a fix already placed
def put(n, p, check=None):
    if n in F:
        d = math.hypot((F[n][0]-p[0])*60, (F[n][1]-p[1])*60*COS)
        if d > 0.8: print('check %s: charted %.4f %.4f, computed %.4f %.4f (%.1f NM)' % (n, *F[n], *p, d))
    else: F[n] = p
for rw, lst in {'16R': [('PEVUD', 14.2), ('NEDBA', 8.5), ('MIVPA', 4.9)], '17L': [('TIGSU', 14.3), ('ELNIN', 11.8), ('LADUX', 8.7), ('ATBES', 5.0)],
                '18': [('KORQU', 14.8), ('AVTEQ', 11.6), ('ISSIZ', 8.5), ('EZGEC', 4.9)], '34L': [('OGIBI', 14.2), ('ELNUG', 8.3), ('UPNEW', 5.0)],
                '35R': [('GAPDI', 14.0), ('FRUGO', 11.5), ('NASVU', 8.3), ('OLGAV', 5.0)], '36': [('GUNCE', 14.0), ('KESKN', 11.4), ('DIKIZ', 8.3), ('EMZIQ', 5.0)]}.items():
    for n, d in lst: put(n, final(rw, d))
for n, frm, mag, nm in [
        ('HAWLU', 'INSTA', 68, 4.1), ('YAHNI', 'HAWLU', 90, 4.8), ('ATIFE', 'DIVDI', 267, 7.0),                                   # 31-1
        ('GAZOS', 'INSTA', 58, 4.8), ('BAUNE', 'GAZOS', 90, 4.9), ('EKTEP', 'DIVDI', 274, 6.0), ('MORTT', 'EKTEP', 192, 2.7),     # 31-4
        ('YAKBE', 'GAZOS', 90, 6.3), ('ZEHRE', 'DIVDI', 274, 5.0), ('GOZCU', 'ZEHRE', 188, 2.5),                                  # 31-8
        ('FUNDE', 'IMREN', 85, 4.8), ('ORHUN', 'FUNDE', 85, 4.8), ('GEZEQ', 'SADIK', 271, 5.4), ('MINZO', 'GEZEQ', 271, 5.3), ('ELLIF', 'MINZO', 328, 2.8),   # 31-11
        ('YESDE', 'IMREN', 92, 7.2), ('EVGIZ', 'YESDE', 85, 6.3), ('AFDUT', 'SADIK', 254, 8.4), ('OZBEQ', 'AFDUT', 328, 5.6),     # 31-14
        ('MOLQA', 'SADIK', 249, 9.5), ('HAZRA', 'MOLQA', 342, 5.8)]:                                                             # 31-18
    put(n, go(F[frm], mag, nm))
put('FM165', go(F['FM166'], 144, 15.2))
put('ERWAZ', go(F['NASVU'] if False else final('17L', -12.0), 226, 11.8))       # 31-4: from the missed approach's turn
put('FM187', go(F['ENLEC'], 252, 5.4))
put('FM342', go(F['FM736'], 22, 16.8))
put('FM367', go(F['BOZDE'], 334, 22.4))

# ── the ILS approaches: loc ident, frequency, the altitude to the intercept, the intercept point, the missed approach
# (last fix, altitude, turn) and the transitions from each initial approach fix: [fix, altitude]
def seg(*pts): return [[n, a] for n, a in pts]
ILS = {
    '16R': ('IUCB', '110.35', 3000, 'PEVUD', ('FM166', 3000, 1), {'INSTA': seg(('HAWLU', 3000), ('YAHNI', 3000)), 'DIVDI': seg(('ATIFE', 3000))}),
    '17L': ('IUCF', '111.95', 4000, 'TIGSU', ('ERWAZ', 4000, 1), {'INSTA': seg(('GAZOS', 4000), ('BAUNE', 4000)), 'DIVDI': seg(('EKTEP', 4400), ('MORTT', 4000))}),
    '18':  ('IUCD', '110.95', 4000, 'KORQU', ('ENLEC', 4000, -1), {'INSTA': seg(('GAZOS', 4000), ('YAKBE', 4000)), 'DIVDI': seg(('ZEHRE', 4400), ('GOZCU', 4000))}),
    '34L': ('IUCA', '108.55', 3000, 'OGIBI', ('FM736', 3000, -1), {'IMREN': seg(('FUNDE', 3000), ('ORHUN', 3000), ('TUFKA', 3000)), 'SADIK': seg(('GEZEQ', 3000), ('MINZO', 3000), ('ELLIF', 3000))}),
    '35R': ('IUCE', '109.55', 4000, 'GAPDI', ('FM090', 3000, -1), {'IMREN': seg(('YESDE', 4000), ('EVGIZ', 4000)), 'SADIK': seg(('AFDUT', 5000), ('OZBEQ', 4000))}),
    '36':  ('IUCC', '111.35', 4000, 'GUNCE', ('BOZDE', 4000, 1), {'IMREN': seg(('YESDE', 4000), ('OTTUZ', 4000)), 'SADIK': seg(('MOLQA', 5000), ('HAZRA', 4000))}),
}
DIF = {'16R': 14.2, '17L': 14.3, '18': 14.8, '34L': 14.2, '35R': 14.0, '36': 14.0}

used = set()
for s in P['stars'].values(): used |= {p[0] for p in s['pts']}
for s in P['sids'].values(): used |= {p[0] for p in s['pts']}
for loc, fq, alt, ip, missed, tr in ILS.values():
    used |= {ip, missed[0]}
    for t in tr.values(): used |= {p[0] for p in t}
miss = sorted(n for n in used if n not in F)
if miss: sys.exit('no position for ' + ', '.join(miss))

def js(o): return json.dumps(o, separators=(', ', ': '), ensure_ascii=False)
def fmt_fix():
    items = ['%s: [%.4f, %.4f]' % (n, *F[n]) for n in sorted(used)]
    return '\n'.join('    ' + ', '.join(items[i:i+6]) + ',' for i in range(0, len(items), 6))
out = []
out.append('  // ── fixes of the STARs, approaches and SIDs: measured off the charts (tools/ltfm/fixes.py), or worked from them\n  const FIX = {\n%s\n  };' % fmt_fix())
out.append('  // ── STARs (30-2 series) by name: the initial approach fix it ends at, and [fix, the chart\'s level there]\n  const STARS = {\n' + '\n'.join(
    "    %s: { iaf: '%s', pts: %s }," % (n, s['iaf'], js([[p[0]] if p[1] is None else p for p in s['pts']]).replace('"', "'")) for n, s in sorted(P['stars'].items())) + '\n  };')
out.append('  // ── RNAV SIDs (30-3 series): the initial climb clearance and the routing; the letter is the runway group\n  const SID_ROUTES = {\n' + '\n'.join(
    "    %s: [%d, '%s']," % (n, s['climb'], ' '.join(p[0] for p in s['pts'])) for n, s in sorted(P['sids'].items())) + '\n  };')
out.append('  // ── ILS approaches (31 series): localiser, the altitude to the localiser intercept point and that point, the missed\n  // approach (its holding fix, altitude, turn) and the transitions from each initial approach fix\n  const APPROACH = {\n' + '\n'.join(
    "    '%s': { loc: '%s', freq: '%s', ifAlt: %d, ip: '%s', dIF: %.1f, missed: ['%s', %d], turn: %d, from: %s }," % (rw, loc, fq, alt, ip, DIF[rw], m[0], m[1], m[2], js(tr).replace('"', "'"))
    for rw, (loc, fq, alt, ip, m, tr) in ILS.items()) + '\n  };')
# ── traffic: the types and place list shared with the other big fields (lfpg.js) and what Istanbul adds
L = open('src/airports/lfpg.js').read()
def block(name):
    i = L.index('const %s = {' % name); j = L.index('};', i); return L[i + len('const %s = {' % name):j].strip().rstrip(',')
EXTRA_PLACES = """moscow:UUEE:55.97,37.41 ankara:LTAC:40.13,32.99 izmir:LTBJ:38.29,27.16 jeddah:OEJN:21.68,39.16 tehran:OIIE:35.42,51.15 antalya:LTAI:36.90,30.80
baku:UBBB:40.47,50.05 tashkent:UTTT:41.26,69.28 ercan:LCEN:35.15,33.50 mersin:LTDB:36.89,35.06 saint_petersburg:ULLI:59.80,30.26 amman:OJAI:31.72,35.99
tripoli:HLLM:32.89,13.28 chisinau:LUKK:46.93,28.93 madinah:OEMA:24.55,39.71 erbil:ORER:36.24,43.96 almaty:UAAA:43.35,77.04 riyadh:OERK:24.96,46.70
gaziantep:LTAJ:36.95,37.47 baghdad:ORBI:33.26,44.23 kayseri:LTAU:38.77,35.49 trabzon:LTCG:40.99,39.79 tbilisi:UGTB:41.67,44.95 ashgabat:UTAA:37.99,58.36
mineralnye_vody:URMM:44.22,43.08 kuwait:OKBK:29.23,47.97 nevsehir:LTAZ:38.77,34.53 krasnodar:URKK:45.03,39.17 guangzhou:ZGGG:23.39,113.30 benghazi:HLLB:32.10,20.27
sofia:LBSF:42.70,23.41 bahrain:OBBI:26.27,50.63 minsk:UMMS:53.88,28.03 astana:UACC:51.02,71.47 chicago:KORD:41.98,-87.90 konya:LTAN:37.98,32.56
bodrum:LTFE:37.25,27.66 samsun:LTFH:41.25,36.57 tabriz:OITT:38.13,46.23 ordu/giresun:LTCB:40.97,38.08 diyarbakir:LTCC:37.89,40.20 van:LTCI:38.47,43.33
podgorica:LYPG:42.36,19.25 hanoi:VVNB:21.22,105.81 colombo:VCBI:7.18,79.88 addis_ababa:HAAB:8.98,38.80 miami:KMIA:25.79,-80.29 kuala_lumpur:WMKK:2.75,101.71
houston:KIAH:29.98,-95.34 bishkek:UCFM:43.06,74.48 abu_dhabi:OMAA:24.43,54.65 shymkent:UAII:42.36,69.48 accra:DGAA:5.61,-0.17 tirana:LATI:41.41,19.72
zagreb:LDZA:45.74,16.07 sarajevo:LQSA:43.82,18.33 yerevan:UDYZ:40.15,44.40 aleppo:OSAP:36.18,37.22 damascus:OSDI:33.41,36.51 lahore:OPLA:31.52,74.40
islamabad:OPIS:33.55,72.83 dalaman:LTBS:36.71,28.79 sanliurfa:LTCS:37.45,38.90 mardin:LTCR:37.22,40.63 kahramanmaras:LTCN:37.54,36.95 hatay:LTDA:36.36,36.28
malatya:LTAT:38.44,38.09 elazig:LTCA:38.61,39.29 erzurum:LTCE:39.96,41.17 sharm_el-sheikh:HESH:27.98,34.39 nuremberg:EDDN:49.50,11.08 thessaloniki:LGTS:40.52,22.97
pristina:BKPR:42.57,21.04 ho_chi_minh_city:VVTS:10.82,106.65 male:VRMM:4.19,73.53 phuket:VTSP:8.11,98.31 denpasar-bali:WADD:-8.75,115.17 manila:RPLL:14.51,121.02
taipei:RCTP:25.08,121.23 zanzibar:HTZA:-6.22,39.22 entebbe:HUEN:0.04,32.44 bengaluru:VOBL:13.20,77.71 skopje:LWSK:41.96,21.62 tallinn:EETN:59.41,24.83
karachi:OPKC:24.91,67.16 kazan:UWKD:55.61,49.28 ufa:UWUU:54.56,55.87 samarkand:UTSS:39.70,66.98 dushanbe:UTDD:38.54,68.82 nairobi:HKJK:-1.32,36.93
timisoara:LRTR:45.81,21.34 varna:LBWN:43.23,27.83 adler/sochi:URSS:43.45,39.96 batumi:UGSB:41.61,41.60"""
extra = [e.split(':') for e in EXTRA_PLACES.split()]
PLACES = {k: v for k, v in re.findall(r"'([^']+)': '([A-Z]{4})'", L[L.index('const PLACES'):L.index('const AIRPORTS')])}
for n, icao, ll in extra: PLACES[n.replace('_', ' ')] = icao
PLACES['paris'] = 'LFPG'; PLACES['istanbul'] = 'LTFJ'
AP = {m[0]: (float(m[1]), float(m[2])) for m in re.findall(r"([A-Z]{4}): \[(-?[\d.]+), (-?[\d.]+)", block('AIRPORTS'))}
for n, icao, ll in extra: AP[icao] = tuple(map(float, ll.split(',')))
AP['LTFJ'] = (40.90, 29.31)
def direction(icao):
    a = AP.get(icao)
    if not a: return None
    b = math.degrees(math.atan2((a[1] - 28.75)*COS, a[0] - 41.28)) % 360
    return 'N' if b >= 340 or b < 15 else 'NE' if b < 75 else 'E' if b < 108 else 'SE' if b < 200 else 'SW' if b < 252 else 'W' if b < 297 else 'NW'
DIRS = {i: direction(i) for i in sorted(set(PLACES.values()))}

day = json.load(open('ltfm/flights.json'))['days']
day = max(day.values(), key=lambda d: len(d['arr']) + len(d['dep']))
ICAO = {'TK': 'THY', 'PC': 'PGT', 'MB': 'MBA', 'SU': 'AFL', 'SV': 'SVA', 'A4': 'AZO', 'B9': 'IRB', 'AH': 'DAH', 'DP': 'PBD', 'A3': 'AEE', 'FX': 'FDX', 'FZ': 'FDB',
        'MS': 'MSR', 'HY': 'UZB', 'J2': 'AHY', 'LO': 'LOT', 'ME': 'MEA', 'EK': 'UAE', 'RJ': 'RJA', 'BA': 'BAW', 'TU': 'TAR', 'JU': 'ASL', 'GF': 'GFA', 'IA': 'IAW',
        'RO': 'ROT', 'KC': 'KZR', 'QR': 'QTR', 'KU': 'KAC', '6E': 'IGO', 'LH': 'DLH', 'XY': 'KNE', 'ET': 'ETH', 'IR': 'IRA', 'TG': 'THA', 'CZ': 'CSN', 'EY': 'ETD',
        'G9': 'ABY', 'KE': 'KAL', 'AT': 'RAM', 'KL': 'KLM', 'WY': 'OMA', 'AF': 'AFR', 'VY': 'VLG', 'CA': 'CCA', 'W6': 'WZZ', '5X': 'UPS', '5Y': 'GTI', 'UX': 'AEA', 'BJ': 'LBT'}
WIDE = {'KJFK', 'KORD', 'KIAD', 'KLAX', 'KSFO', 'KBOS', 'KMIA', 'KATL', 'KIAH', 'CYYZ', 'CYUL', 'RJTT', 'RJAA', 'RKSI', 'ZBAA', 'ZSPD', 'ZGGG', 'VHHH', 'WSSS', 'VTBS',
        'WMKK', 'VVNB', 'VVTS', 'RPLL', 'WADD', 'VCBI', 'VRMM', 'VTSP', 'SBGR', 'FAOR', 'FACT', 'HTZA', 'HUEN', 'FIMP'}
def mins(t): return int(t[:2])*60 + int(t[3:])
def utc(m): m = (m - 180) % 1440; return '%02d:%02d' % (m//60, m % 60)
def actype(al, place, n):
    if al in ('FDX', 'UPS', 'GTI'): return 'B77L'
    if place in WIDE: return ['B77W', 'A333', 'B789', 'A359'][n % 4] if al == 'THY' else 'B77W'
    if al in ('UAE', 'QTR'): return 'B77W'
    if al == 'THY': return ['A321', 'B738', 'A21N', 'B38M', 'A320', 'A321', 'A333'][n % 7]
    return ['A320', 'B738', 'A20N', 'A21N'][n % 4]
def flights(side):
    out = []
    for r in day[side]:
        al, num = r['flight'][:2], r['flight'][2:]
        ap = PLACES.get(r['place'].lower())
        if al in ICAO and num.isdigit() and ap and ap != 'LTFM' and DIRS.get(ap): out.append((mins(r['sched']), ICAO[al], int(num), ap))
    return sorted(out)
arr, dep = flights('arr'), flights('dep')
# an aircraft arrives and leaves again with the same airline, for the same place where the board has one
used, TT, seen = set(), [], set()
pairs = []
fits = lambda a, d, i: i not in used and d[1] == a[1] and 55 <= d[0] - a[0] <= 300
for a in arr:
    i = next((i for i, d in enumerate(dep) if fits(a, d, i) and d[3] == a[3]), None)
    if i is None: i = next((i for i, d in enumerate(dep) if fits(a, d, i)), None)      # an airline's aircraft goes on elsewhere
    if i is not None: used.add(i); pairs.append((a, dep[i]))
step = max(1.0, len(pairs)/390)   # at most 390 pairs
k = 0.0
while k < len(pairs):
    a, d = pairs[int(k)]; k += step
    ac, dc = a[1] + str(a[2]), d[1] + str(d[2])
    if ac in seen or dc in seen: continue
    seen |= {ac, dc}
    TT.append([ac, a[3], utc(a[0]), dc, d[3], utc(d[0]), actype(a[1], a[3], a[2]), '1234567', None])
extra_tt = []
for i, a in enumerate(arr):
    cs = a[1] + str(a[2])
    if cs not in seen and len(extra_tt) < 9 and i % 41 == 0: extra_tt.append({'cs': cs, 't': actype(a[1], a[3], a[2]), 'k': 'ARR', 'o': a[3]}); seen.add(cs)
for i, d in enumerate(dep):
    cs = d[1] + str(d[2])
    if cs not in seen and len(extra_tt) < 18 and i % 47 == 0: extra_tt.append({'cs': cs, 't': actype(d[1], d[3], d[2]), 'k': 'DEP', 'd': d[3]}); seen.add(cs)

PTEXT = ', '.join("'%s': '%s'" % kv for kv in PLACES.items())
ATEXT = block('AIRPORTS') + ', ' + ', '.join("%s: [%s, '%s']" % (i, ll, n.replace('_', ' ').title().replace("'", '')) for n, i, ll in extra if i + ':' not in block('AIRPORTS')) + ", LTFJ: [40.8986, 29.3092, 'Sabiha Gokcen']"
traffic = """  // ── traffic: a day at Istanbul from its own boards (avionio.com), arrivals paired with a later departure of the same airline
  // (to the same place where there is one) and thinned to about 30 movements an hour (the real airport runs far more). Flight numbers, places and times are the boards';
  // the types are typical of the operator and route
  const TIMETABLE = [
%s
  ];
  const LONG_STAY = [];
  const EXTRA = %s;
  const PLACES = { %s };
  const AIRPORTS = { %s };
  const DIRS = %s;
  const PLACE_DIR = DIRS, dirFor = icao => DIR[DIRS[icao] || 'NE'];
  const TYPES = { %s };
""" % ('\n'.join('    ' + ', '.join(js(r).replace('"', "'") for r in TT[i:i+3]) + ',' for i in range(0, len(TT), 3)),
       js(extra_tt).replace('"', "'"), PTEXT, ATEXT, js(DIRS).replace('"', "'"), block('TYPES') + """,
    A20N: { name: 'A320neo', wake: 'M', vapp: 136, vr: 145, climb: 2400, desc: 2000, cruise: 290, span: 35.8, len: 37.6, shape: 'jet' },
    A21N: { name: 'A321neo', wake: 'M', vapp: 140, vr: 150, climb: 2200, desc: 2000, cruise: 290, span: 35.8, len: 44.5, shape: 'jet' },
    A320: { name: 'A320', wake: 'M', vapp: 135, vr: 143, climb: 2300, desc: 2000, cruise: 290, span: 35.8, len: 37.6, shape: 'jet' },
    B738: { name: '737-800', wake: 'M', vapp: 145, vr: 150, climb: 2300, desc: 2100, cruise: 290, span: 35.8, len: 39.5, shape: 'jet' }""")
rest = """
  const EXERCISES = {
    dep: { name: 'Istanbul 1 · Off 35L from the terminal', wx: 'north', rwy: '34L', sched: [{ cs: 'THY1951', t: 'A321', k: 'DEP', d: 'EHAM', m: 0, stand: '@INT' }] },
    arr: { name: 'Istanbul 2 · Three approaches at once', wx: 'north', rwy: '34L', sched: [{ cs: 'THY1980', t: 'A333', k: 'ARR', o: 'EGLL', m: 0 }, { cs: 'THY717', t: 'A359', k: 'ARR', o: 'VIDP', m: 1 }] },
    mix: { name: 'Istanbul 3 · Six streams', wx: 'north', rwy: '34L', sched: [{ cs: 'THY1524', t: 'A321', k: 'ARR', o: 'EDDF', m: 0 }, { cs: 'THY2171', t: 'B738', k: 'ARR', o: 'LTAC', m: 1 },
      { cs: 'THY1821', t: 'A321', k: 'DEP', d: 'LFPG', m: 0, stand: '@INT' }, { cs: 'UAE124', t: 'B77W', k: 'DEP', d: 'OMDB', m: 0, stand: '@INT' }] }
  };
  const WX_PRESETS = {
    north: { name: 'Prevailing north-easterly: north flow, land 34L/35R/36, depart 34R/35L/36', short: 'North flow', metar: 'LTFM 071220Z 03012KT 9999 SCT030 14/08 Q1021' },
    south: { name: 'Lodos, the south-westerly: south flow, land 16R/17L/18, depart 16L/17R/18', short: 'South flow', metar: 'LTFM 071220Z 21014KT 9999 SCT025 17/12 Q1009' },
    calm: { name: 'Calm summer morning: north flow', short: 'Calm', metar: 'LTFM 070420Z VRB02KT CAVOK 22/17 Q1014' },
    low:  { name: 'Black Sea low cloud: ILS near the minima', short: 'Low cloud', metar: 'LTFM 070420Z 02008KT 1500 BR OVC003 07/06 Q1022' },
    fog:  { name: 'Fog: below the ILS CAT I minima', short: 'Fog', metar: 'LTFM 070220Z 00000KT 0200 R34L/0250N FG VV001 05/05 Q1026' },
    storm:{ name: 'Northerly gale with showers', short: 'Storm', metar: 'LTFM 071220Z 02028G41KT 6000 SHRA BKN018CB 09/06 Q0998' }
  };
  const TEL = { THY: 'Turkish', PGT: 'Sunturk', AFL: 'Aeroflot', SVA: 'Saudia', MBA: 'Mga', AZO: 'Azimuth', IRB: 'Bahar', DAH: 'Air Algerie', PBD: 'Pobeda', AEE: 'Aegean', FDX: 'Fedex', FDB: 'Skydubai',
    MSR: 'Egyptair', UZB: 'Uzbek', AHY: 'Azal', LOT: 'Lot', MEA: 'Cedar Jet', UAE: 'Emirates', RJA: 'Jordanian', BAW: 'Speedbird', TAR: 'Tunair', ASL: 'Air Serbia', GFA: 'Gulf Air', IAW: 'Iraqi',
    ROT: 'Tarom', KZR: 'Astanaline', QTR: 'Qatari', KAC: 'Kuwaiti', IGO: 'Ifly', DLH: 'Lufthansa', KNE: 'Nas Express', ETH: 'Ethiopian', IRA: 'Iranair', THA: 'Thai', CSN: 'China Southern', ETD: 'Etihad',
    ABY: 'Arabia', KAL: 'Koreanair', RAM: 'Royalair Maroc', KLM: 'KLM', OMA: 'Oman Air', AFR: 'Airfrans', VLG: 'Vueling', CCA: 'Air China', WZZ: 'Wizzair', UPS: 'Ups', GTI: 'Giant', AEA: 'Europa', LBT: 'Nouvelair' };
  const AIRLINE_ICAO = %s;
  const AIRLINE_TYPE = Object.fromEntries(Object.values(AIRLINE_ICAO).map(a => [a, { THY: 'A321', FDX: 'B77L', UPS: 'B77L', GTI: 'B77L', UAE: 'B77W', QTR: 'B77W' }[a] || 'A320']));
  // where each airline parks: Turkish flies its domestic flights from the domestic pier and the rest from the
  // international piers; freight on the cargo apron
  const TERMINAL_OF = { THY: 'INT', FDX: 'C', UPS: 'C', GTI: 'C' };
""" % js(ICAO).replace('"', "'")
tpl = open('tools/ltfm/template.js').read().replace('  // @@TRAFFIC@@', traffic + rest)
print('timetable', len(TT), 'pairs from', len(pairs), '; extra', len(extra_tt))
open('src/airports/ltfm.js', 'w').write(tpl.replace('  // @@PROCEDURES@@', '\n\n'.join(out)))
print('src/airports/ltfm.js:', len(used), 'fixes')
