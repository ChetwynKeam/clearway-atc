#!/usr/bin/env python3
# src/airports/zbaa.js from the charts' data: fixes.json (fixes.py), proc.json (procedures.py), the approaches as read off
# ILS 11-1 to 11-12, the day's boards (zbaa/flights.json, avionio.com) and tools/zbaa/template.js (the rest).
# usage: python3 tools/zbaa/make_airport.py
import json, math, re, sys

F = {k: tuple(v) for k, v in json.load(open('tools/zbaa/fixes.json')).items()}
P = json.load(open('tools/zbaa/proc.json'))
COS = math.cos(math.radians(40.07))
# runway thresholds (the ground's)
THR = {'18R': (40.1021201, 116.569645), '36L': (40.0734499, 116.5741604), '18L': (40.089469, 116.5947729), '36R': (40.0554562, 116.6001269),
       '01': (40.0588706, 116.6175833), '19': (40.0928638, 116.6122697)}
OPP = {'18R': '36L', '36L': '18R', '18L': '36R', '36R': '18L', '01': '19', '19': '01'}
def final(rw, nm):   # a point on the extended centreline, nm before the threshold
    a, b = THR[rw], THR[OPP[rw]]
    L = math.hypot((a[0]-b[0])*60, (a[1]-b[1])*60*COS)
    return (a[0] + (a[0]-b[0])*nm/L, a[1] + (a[1]-b[1])*nm/L)

# ── ILS approaches: loc ident, frequency, the altitude at the intermediate fix, that fix and its distance from the
# threshold (its DME on the chart, less the DME's offset), the missed approach (its fix, altitude, turn) and the initial
# approach fixes the chart's transitions start from
ILS = {
    '01':  ('INJ', '108.50', 3940, 'AA420', 23.0, ('AA142', 2960, 1), ['AA141']),
    '18L': ('IOR', '109.30', 3940, 'AA591', 16.0, ('AA142', 3940, -1), ['AA261']),
    '18R': ('ILG', '110.30', 4930, 'AA580', 17.9, ('SZY', 3940, 1), ['AA241']),
    '19':  ('ISZ', '108.90', 3940, 'AA520', 16.0, ('AA142', 2960, -1), ['AA261']),
    '36L': ('IDK', '111.70', 5910, 'AA440', 23.9, ('SZY', 6890, -1), ['AA123', 'AA122']),
    '36R': ('IQU', '111.55', 5910, 'AA492', 22.9, ('AA142', 2960, 1), ['AA123', 'AA122']),
}
for rw, (_, _, _, ip, d, _, _) in ILS.items(): F[ip] = final(rw, d)
# the SZY VOR (Shaziying), from PEK VOR (AA142 stands on it) by their places on the 11-9 chart
F['SZY'] = (F['AA142'][0] + 0.057, F['AA142'][1] - 0.314)

SID_ROUTES = {fam: {rw: [des, ' '.join(p[0] for p in pts)] for rw, (des, pts) in by.items()} for fam, by in P['sids'].items()}
used = set()
for s in P['stars'].values(): used |= {p[0] for p in s['pts']}
for by in P['sids'].values(): used |= {p[0] for _, pts in by.values() for p in pts}
for loc, fq, alt, ip, d, missed, tr in ILS.values(): used |= {ip, missed[0], *tr}
miss = sorted(n for n in used if n not in F)
if miss: sys.exit('no position for ' + ', '.join(miss))

def js(o):   # single quotes, except round a string that holds one (Xi'an)
    s = json.dumps(o, separators=(', ', ': '), ensure_ascii=False)
    return re.sub(r'"([^"\\]*)"', lambda m: m[0] if "'" in m[1] else "'%s'" % m[1], s)
items = ['%s: [%.4f, %.4f]' % (n, *F[n]) for n in sorted(used)]
out = ['  // ── fixes of the STARs, approaches and SIDs: measured off the charts (tools/zbaa/fixes.py), or worked from them\n  const FIX = {\n%s\n  };'
       % '\n'.join('    ' + ', '.join(items[i:i+6]) + ',' for i in range(0, len(items), 6))]
out.append('  // ── STARs (10-2 series) by name: the initial approach fix it ends at, and [fix, the chart\'s level there]\n  const STARS = {\n' + '\n'.join(
    "    %s: { iaf: '%s', pts: %s }," % (n, s['iaf'], js([[p[0]] if p[1] is None else p for p in s['pts']])) for n, s in sorted(P['stars'].items())) + '\n  };')
out.append('  // ── RNAV SIDs (10-3 series): for each family and runway, the designator and the routing\n  const SID_ROUTES = {\n' + '\n'.join(
    '    %s: %s,' % (n, js(v)) for n, v in sorted(SID_ROUTES.items())) + '\n  };')
out.append('  // ── ILS approaches (11 series): localiser, the altitude at the intermediate fix and that fix, the missed approach (fix,\n  // altitude, turn) and the initial approach fixes it takes\n  const APPROACH = {\n' + '\n'.join(
    "    '%s': { loc: '%s', freq: '%s', ifAlt: %d, ip: '%s', dIF: %.1f, missed: ['%s', %d], turn: %d, from: %s }," % (rw, loc, fq, alt, ip, d, m[0], m[1], m[2], js({t: [] for t in tr}))
    for rw, (loc, fq, alt, ip, d, m, tr) in ILS.items()) + '\n  };')

# ── traffic: a day at Capital from its own boards
L = open('src/airports/lfpg.js').read()
def block(name):
    i = L.index('const %s = {' % name); j = L.index('};', i); return L[i + len('const %s = {' % name):j].strip().rstrip(',')
EXTRA_PLACES = """beihai:ZGBH:21.54,109.29 nanjing:ZSNJ:31.74,118.86 shanghai:ZSSS:31.20,121.34 shenzhen:ZGSZ:22.64,113.81 guangzhou:ZGGG:23.39,113.30
chengdu:ZUUU:30.58,103.95 chongqing:ZUCK:29.72,106.64 xi'an:ZLXY:34.45,108.75 kunming:ZPPP:25.10,102.93 hangzhou:ZSHC:30.23,120.43 wuhan:ZHHH:30.78,114.21
changsha:ZGHA:28.19,113.22 xiamen:ZSAM:24.54,118.13 fuzhou:ZSFZ:25.94,119.66 qingdao:ZSQD:36.36,120.09 dalian:ZYTL:38.97,121.54 shenyang:ZYTX:41.64,123.48
harbin:ZYHB:45.62,126.25 changchun:ZYCC:43.99,125.69 urumqi:ZWWW:43.91,87.47 lanzhou:ZLLL:36.52,103.62 xining:ZLXN:36.53,102.04 yinchuan:ZLIC:38.32,106.39
hohhot:ZBHH:40.85,111.82 taiyuan:ZBYN:37.75,112.63 zhengzhou:ZHCC:34.52,113.84 guiyang:ZUGY:26.54,106.80 nanning:ZGNN:22.61,108.17 guilin:ZGKL:25.22,110.04
haikou:ZJHK:19.93,110.46 sanya:ZJSY:18.30,109.41 zhuhai:ZGSD:22.01,113.38 shantou:ZGOW:23.55,116.50 zhanjiang:ZGZJ:21.21,110.36 wenzhou:ZSWZ:27.91,120.85
ningbo:ZSNB:29.82,121.46 hefei:ZSOF:31.99,116.98 nanchang:ZSCN:28.86,115.90 yantai:ZSYT:37.66,120.99 weihai:ZSWH:37.19,122.23 wuxi:ZSWX:31.49,120.43
changzhou:ZSCG:31.92,119.78 nantong:ZSNT:32.07,120.98 yangzhou:ZSYA:32.56,119.72 taizhou:ZSLQ:28.56,121.43 shangrao:ZSSR:28.38,117.96 anqing:ZSAQ:30.58,117.05
huizhou:ZGHZ:23.05,114.60 shiyan:ZHSY:32.59,110.91 xiangyang:ZHXF:32.15,112.29 wanzhou:ZUWX:30.80,108.43 mianyang:ZUMY:31.43,104.74 luzhou:ZULZ:29.03,105.47
panzhihua:ZUZH:26.54,101.80 lijiang:ZPLJ:26.68,100.25 dali:ZPDL:25.65,100.32 jinghong:ZPJH:21.97,100.76 lhasa/lasa:ZULS:29.30,90.91
nyingchi/linzhi:ZUNZ:29.30,94.34 kashi:ZWSH:39.54,76.02 korla:ZWKL:41.70,86.13 aksu:ZWAK:41.26,80.29 yining:ZWYN:43.96,81.33 altay:ZWAT:47.75,88.09
daqing:ZYDQ:46.75,125.14 qiqihar:ZYQQ:47.24,123.92 jiamusi:ZYJM:46.84,130.47 yanji:ZYYJ:42.88,129.45 hailar:ZBLA:49.21,119.82 ulanhot:ZBUL:46.20,122.01
huolinguole:ZBHZ:45.49,119.41 ordos:ZBDS:39.49,109.86 bayannur:ZBYZ:40.93,107.74 zhongwei:ZLZW:37.57,105.15 yulin_-_shanxi:ZLYL:38.36,109.59
zhangjiajie:ZGDY:29.10,110.44 dongying:ZSDY:37.51,118.79 yichun_(jiangxi):ZSYC:27.80,114.31
hong_kong:VHHH:22.31,113.91 taipei:RCTP:25.08,121.23 tokyo:RJTT:35.55,139.78 osaka:RJBB:34.43,135.23 seoul:RKSI:37.46,126.44 busan:RKPK:35.18,128.94
pyongyang:ZKPY:39.22,125.67 ulaanbaatar:ZMCK:47.65,106.82 bangkok:VTBS:13.69,100.75 chiang_mai:VTCC:18.77,98.96 phuket:VTSP:8.11,98.31 singapore:WSSS:1.36,103.99
kuala_lumpur:WMKK:2.75,101.71 jakarta:WIII:-6.13,106.66 manila:RPLL:14.51,121.02 angeles/mabalacat:RPLC:15.19,120.56 ho_chi_minh_city:VVTS:10.82,106.65
hanoi:VVNB:21.22,105.81 phnom_penh:VDPP:11.55,104.84 dhaka:VGHS:23.84,90.40 islamabad:OPIS:33.55,72.83 tehran:OIIE:35.42,51.15 dubai:OMDB:25.25,55.36
baku:UBBB:40.47,50.05 almaty:UAAA:43.35,77.04 bishkek:UCFM:43.06,74.48 istanbul:LTFM:41.27,28.73 cairo:HECA:30.12,31.41 addis_ababa:HAAB:8.98,38.80
algiers:DAAG:36.69,3.22 moscow:UUEE:55.97,37.41 saint_petersburg:ULLI:59.80,30.26 london:EGLL:51.47,-0.45 paris:LFPG:49.01,2.55 frankfurt:EDDF:50.03,8.57
munich:EDDM:48.35,11.79 berlin:EDDB:52.36,13.51 brussels:EBBR:50.90,4.48 geneva:LSGG:46.24,6.11 vienna:LOWW:48.11,16.57 prague:LKPR:50.10,14.26
budapest:LHBP:47.44,19.26 warsaw:EPWA:52.17,20.97 bucharest:LROP:44.57,26.09 athens:LGAV:37.94,23.95 rome:LIRF:41.80,12.25 milan:LIMC:45.63,8.72
madrid:LEMD:40.47,-3.56 barcelona:LEBL:41.30,2.08 copenhagen:EKCH:55.62,12.66 stockholm:ESSA:59.65,17.92 edinburgh:EGPH:55.95,-3.37 glasgow:EGPF:55.87,-4.43
new_york:KJFK:40.64,-73.78 los_angeles:KLAX:33.94,-118.41 san_francisco:KSFO:37.62,-122.38 toronto:CYYZ:43.68,-79.63 vancouver:CYVR:49.19,-123.18
tijuana:MMTJ:32.54,-116.97 sydney:YSSY:-33.95,151.18 melbourne:YMML:-37.67,144.84 auckland:NZAA:-37.01,174.79"""
extra = [e.split(':') for e in EXTRA_PLACES.split()]
PLACES = {n.replace('_', ' '): i for n, i, ll in extra}
AP = {i: tuple(map(float, ll.split(','))) for n, i, ll in extra}
def direction(icao):
    a = AP[icao]
    # the great-circle bearing from Beijing
    la1, lo1, la2, lo2 = map(math.radians, (40.07, 116.60, a[0], a[1]))
    b = math.degrees(math.atan2(math.sin(lo2-lo1)*math.cos(la2), math.cos(la1)*math.sin(la2) - math.sin(la1)*math.cos(la2)*math.cos(lo2-lo1))) % 360
    if icao in ('KJFK', 'CYYZ'): return 'E'                                  # they leave east over the Pacific side
    return ('N' if b >= 330 or b < 10 else 'NE' if b < 65 else 'E' if b < 110 else 'SE' if b < 170 else 'S' if b < 205 else 'SW' if b < 255 else 'W')
DIRS = {i: direction(i) for i in sorted(set(PLACES.values()))}

day = json.load(open('zbaa/flights.json'))['days']
day = max(day.values(), key=lambda d: len(d['arr']) + len(d['dep']))
ICAO = {'CA': 'CCA', 'HU': 'CHH', 'O3': 'CSS', 'ZH': 'CSZ', '3U': 'CSC', 'SC': 'CDG', 'CF': 'CYZ', 'MU': 'CES', 'CX': 'CPA', 'NH': 'ANA', 'TK': 'THY', 'UA': 'UAL',
        'SQ': 'SIA', 'KE': 'KAL', 'CC': 'ABD', 'J2': 'AHY', 'HT': 'CTJ', 'KC': 'KZR', 'TG': 'THA', 'AH': 'DAH', 'EK': 'UAE', 'ET': 'ETH', 'AC': 'ACA', 'CN': 'GDC',
        'HX': 'CRK', 'W5': 'IRM', 'GJ': 'CDC', 'OM': 'MGL', 'CI': 'CAL', 'KY': 'KNA', 'MS': 'MSR', 'AF': 'AFR'}
FREIGHT = {'CSS', 'CYZ', 'ABD', 'CTJ'}
WIDE_AP = {'KJFK', 'KLAX', 'KSFO', 'CYYZ', 'CYVR', 'EGLL', 'LFPG', 'EDDF', 'EDDM', 'LIRF', 'LIMC', 'LEMD', 'LEBL', 'YSSY', 'YMML', 'NZAA', 'OMDB', 'ZSSS', 'ZGGG', 'ZGSZ', 'ZUUU', 'VHHH'}
def mins(t): return int(t[:2])*60 + int(t[3:])
def utc(m): m = (m - 480) % 1440; return '%02d:%02d' % (m//60, m % 60)
def actype(al, place, n):
    if al in FREIGHT: return ['B738', 'B752', 'B763'][n % 3]
    if al in ('UAE',): return 'A388'
    if al in ('CCA', 'CHH') and place in WIDE_AP: return ['B77W', 'A333', 'B789', 'A359'][n % 4]
    if al in ('THY', 'UAL', 'SIA', 'KAL', 'ETH', 'ACA', 'ANA', 'CPA', 'AFR'): return {'UAL': 'B789', 'SIA': 'A359', 'KAL': 'A333', 'ACA': 'B789', 'ANA': 'B788', 'CPA': 'A333', 'AFR': 'B772'}.get(al, 'A333')
    return ['A320', 'B738', 'A20N', 'A321', 'B738'][n % 5]
def flights(side):
    out = []
    for r in day[side]:
        al, num = r['flight'][:2], r['flight'][2:]
        ap = PLACES.get(r['place'].lower())
        if al in ICAO and num.isdigit() and ap and ap != 'ZBAA': out.append((mins(r['sched']), ICAO[al], int(num), ap))
    return sorted(out)
arr, dep = flights('arr'), flights('dep')
# an aircraft arrives and leaves again with the same airline, for the same place where the board has one
used, TT, seen, pairs = set(), [], set(), []
fits = lambda a, d, i: i not in used and d[1] == a[1] and 55 <= d[0] - a[0] <= 330
for a in arr:
    i = next((i for i, d in enumerate(dep) if fits(a, d, i) and d[3] == a[3]), None)
    if i is None: i = next((i for i, d in enumerate(dep) if fits(a, d, i)), None)
    if i is not None: used.add(i); pairs.append((a, dep[i]))
for a, d in pairs:
    ac, dc = a[1] + str(a[2]), d[1] + str(d[2])
    if ac in seen or dc in seen: continue
    seen |= {ac, dc}
    TT.append([ac, a[3], utc(a[0]), dc, d[3], utc(d[0]), actype(a[1], a[3], a[2]), '1234567', None])
extra_tt = []
for kind, lst, mx, step in (('ARR', arr, 9, 7), ('DEP', dep, 9, 7)):
    n = 0
    for i, f in enumerate(lst):
        cs = f[1] + str(f[2])
        if cs not in seen and n < mx and i % step == 0:
            extra_tt.append({'cs': cs, 't': actype(f[1], f[3], f[2]), 'k': kind, 'o' if kind == 'ARR' else 'd': f[3]}); seen.add(cs); n += 1

PTEXT = ', '.join('%s: %s' % (js(k), js(v)) for k, v in PLACES.items())
ATEXT = ', '.join('%s: [%s, %s]' % (i, ll, js(n.replace('_', ' ').title().replace("'", ''))) for n, i, ll in extra) + ", ZBAD: [39.51, 116.41, 'Daxing'], ZBTJ: [39.12, 117.35, 'Tianjin'], ZBSJ: [38.28, 114.70, 'Shijiazhuang']"
TEL = {'CCA': 'Air China', 'CHH': 'Hainan', 'CSS': 'Shunfeng', 'CSZ': 'Shenzhen Air', 'CSC': 'Sichuan', 'CDG': 'Shandong', 'CYZ': 'China Post', 'CES': 'China Eastern',
       'CPA': 'Cathay', 'ANA': 'All Nippon', 'THY': 'Turkish', 'UAL': 'United', 'SIA': 'Singapore', 'KAL': 'Koreanair', 'ABD': 'Atlanta', 'AHY': 'Azal', 'CTJ': 'Tianjin Cargo',
       'KZR': 'Astanaline', 'THA': 'Thai', 'DAH': 'Air Algerie', 'UAE': 'Emirates', 'ETH': 'Ethiopian', 'ACA': 'Air Canada', 'GDC': 'Grand China', 'CRK': 'Bauhinia',
       'IRM': 'Mahan Air', 'CDC': 'Loong Air', 'MGL': 'Mongol Air', 'CAL': 'Dynasty', 'KNA': 'Kunming', 'MSR': 'Egyptair', 'AFR': 'Airfrans'}
# Terminal 3: Air China and its alliance and most foreign airlines; Terminal 2: Hainan, China Eastern and theirs; cargo north
TERMS = {**{a: 'T2' for a in ('CHH', 'CES', 'CTJ', 'GDC', 'CDC', 'KNA', 'CRK')}, **{a: 'N' for a in ('CSS', 'CYZ', 'ABD')}}
TYPES_EXTRA = """,
    A20N: { name: 'A320neo', wake: 'M', vapp: 136, vr: 145, climb: 2400, desc: 2000, cruise: 290, span: 35.8, len: 37.6, shape: 'jet' },
    A320: { name: 'A320', wake: 'M', vapp: 135, vr: 143, climb: 2300, desc: 2000, cruise: 290, span: 35.8, len: 37.6, shape: 'jet' },
    B738: { name: '737-800', wake: 'M', vapp: 145, vr: 150, climb: 2300, desc: 2100, cruise: 290, span: 35.8, len: 39.5, shape: 'jet' }"""
types = block('TYPES')
for t in ('A20N', 'A320', 'B738'):
    if re.search(r'\b%s: \{' % t, types): TYPES_EXTRA = re.sub(r",\n    %s: \{[^\n]*\}" % t, '', TYPES_EXTRA)
traffic = """  // ── traffic: a day at Capital from its own boards (avionio.com), arrivals paired with a later departure of the same airline
  // (to the same place where there is one). Flight numbers, places and times are the boards'; the types are typical of the
  // operator and route
  const TIMETABLE = [
%s
  ];
  const LONG_STAY = [];
  const EXTRA = %s;
  const PLACES = { %s };
  const AIRPORTS = { %s };
  const DIRS = %s;
  const PLACE_DIR = DIRS, dirFor = icao => DIR[DIRS[icao] || 'SE'];
  const TYPES = { %s };
""" % ('\n'.join('    ' + ', '.join(js(r) for r in TT[i:i+3]) + ',' for i in range(0, len(TT), 3)), js(extra_tt), PTEXT, ATEXT, js(DIRS), types + TYPES_EXTRA)
rest = """
  const EXERCISES = {
    dep: { name: 'Beijing 1 · Off 36R from Terminal 3', wx: 'north', rwy: '36L', sched: [{ cs: 'CCA1501', t: 'A333', k: 'DEP', d: 'ZSSS', m: 0, stand: '@T3' }] },
    arr: { name: 'Beijing 2 · Two approaches at once', wx: 'north', rwy: '36L', sched: [{ cs: 'CCA934', t: 'B789', k: 'ARR', o: 'ZSPD', m: 0 }, { cs: 'CHH7605', t: 'B738', k: 'ARR', o: 'ZUUU', m: 1 }] },
    mix: { name: 'Beijing 3 · Four streams', wx: 'north', rwy: '36L', sched: [{ cs: 'CCA1858', t: 'A321', k: 'ARR', o: 'ZSSS', m: 0 }, { cs: 'CCA4114', t: 'A320', k: 'ARR', o: 'ZUUU', m: 1 },
      { cs: 'CCA1301', t: 'A333', k: 'DEP', d: 'ZGSZ', m: 0, stand: '@T3' }, { cs: 'CHH7801', t: 'B738', k: 'DEP', d: 'ZGGG', m: 0, stand: '@T2' }] }
  };
  const WX_PRESETS = {
    north: { name: 'Northerly: north flow, land 36L/36R/01, depart 36L/36R', short: 'North flow', metar: 'ZBAA 071200Z 34008MPS CAVOK 08/M08 Q1025' },
    south: { name: 'Southerly: south flow, land 18R/18L/19, depart 18R/18L', short: 'South flow', metar: 'ZBAA 071200Z 19006MPS 6000 NSC 24/12 Q1008' },
    calm: { name: 'Calm autumn morning: north flow', short: 'Calm', metar: 'ZBAA 070000Z 00000MPS CAVOK 12/06 Q1020' },
    low:  { name: 'Haze: ILS near the minima', short: 'Haze', metar: 'ZBAA 070000Z 02001MPS 1500 BR OVC003 04/03 Q1026' },
    fog:  { name: 'Fog: below the ILS CAT I minima', short: 'Fog', metar: 'ZBAA 062200Z 00000MPS 0200 R36R/0250N FG VV001 02/02 Q1027' },
    storm:{ name: 'Summer thunderstorm on a southerly', short: 'Storm', metar: 'ZBAA 070900Z 17010G20MPS 4000 TSRA BKN030CB 27/22 Q1002' }
  };
  const TEL = %s;
  const AIRLINE_ICAO = %s;
  const AIRLINE_TYPE = Object.fromEntries(Object.values(AIRLINE_ICAO).map(a => [a, { CSS: 'B752', CYZ: 'B738', ABD: 'B763', UAE: 'A388', THY: 'A333' }[a] || 'B738']));
  const TERMINAL_OF = %s;
""" % (js(TEL), js(ICAO), js(TERMS))
tpl = open('tools/zbaa/template.js').read().replace('  // @@TRAFFIC@@', traffic + rest)
print('timetable', len(TT), 'pairs; extra', len(extra_tt), 'arr', len(arr), 'dep', len(dep), 'of', len(day['arr']), len(day['dep']))
open('src/airports/zbaa.js', 'w').write(tpl.replace('  // @@PROCEDURES@@', '\n\n'.join(out)))
print('src/airports/zbaa.js:', len(used), 'fixes')
