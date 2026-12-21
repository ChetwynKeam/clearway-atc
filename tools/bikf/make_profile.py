#!/usr/bin/env python3
"""src/airports/bikf.js from the AIP Iceland BIKF charts (charts.json: parse_charts.py) and the real KEF boards (boards.json:
tools/avionio_flights.py). usage: make_profile.py > ../../src/airports/bikf.js"""
import json, math, re, sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from places import AP, place_icao
C = json.load(open(os.path.join(HERE, 'charts.json'))); F = {k: tuple(v) for k, v in C['fixes'].items()}
ARP = (63 + 59/60 + 6/3600, -(22 + 36/60 + 20/3600)); VAR = -12
def dest(p, brg_true, nm):
    la, lo = map(math.radians, p); b = math.radians(brg_true); d = nm/3440.065
    la2 = math.asin(math.sin(la)*math.cos(d) + math.cos(la)*math.sin(d)*math.cos(b))
    lo2 = lo + math.atan2(math.sin(b)*math.sin(d)*math.cos(la), math.cos(d) - math.sin(la)*math.sin(la2))
    return (round(math.degrees(la2), 5), round(math.degrees(lo2), 5))
def brg(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    y = math.sin(lo2 - lo1)*math.cos(la2); x = math.cos(la1)*math.sin(la2) - math.sin(la1)*math.cos(la2)*math.cos(lo2 - lo1)
    return (math.degrees(math.atan2(y, x)) + 360) % 360
def ang(a, b): return abs((a - b + 180) % 360 - 180)
# thresholds (AD 2 BIKF 2-1) and the true courses
THR = {'01': (63 + 57/60 + 52.12/3600, -(22 + 36/60 + 19.63/3600)), '19': (63 + 59/60 + 30.76/3600, -(22 + 36/60 + 19.56/3600)),
       '10': (63 + 59/60 + 6.14/3600, -(22 + 39/60 + 18.02/3600)), '28': (63 + 59/60 + 6.15/3600, -(22 + 35/60 + 32.61/3600))}
CRS = {'01': 0.02, '19': 180.02, '10': 89.97, '28': 270.02}
KFV = (63 + 58/60 + 58/3600, -(22 + 36/60 + 55/3600)); RK = (64 + 9/60 + 5/3600, -(22 + 1/60 + 44/3600))
F['KFV'] = KFV; F['RK'] = RK
# ILS intermediate (D10) and final approach fixes (the charts' D5.1 to D5.3) on the extended centrelines
FAF_D = {'01': 5.2, '10': 5.3, '19': 5.1, '28': 5.1}
for rw in THR:
    F['CI' + rw] = dest(THR[rw], (CRS[rw] + 180) % 360, 10.0); F['CF' + rw] = dest(THR[rw], (CRS[rw] + 180) % 360, FAF_D[rw])
NUMW = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine']; NATO = dict(A='Alfa', B='Bravo', C='Charlie', D='Delta', H='Hotel', K='Kilo', M='Mike', N='November')
def spoken(name):
    m = re.match(r'^([A-Z]+)(\d)([A-Z])$', name); return f'{m[1].title()} {NUMW[int(m[2])]} {NATO[m[3]]}'
def alt_of(res):
    """the altitude flown from a restriction string: at or below, at or above, between (the middle), or exact"""
    ups, downs, plain = [], [], []
    for k, v, s in re.findall(r'([FA])(\d+)([+-]?)', res or ''):
        v = int(v)*(100 if k == 'F' else 1); (ups if s == '+' else downs if s == '-' else plain).append(v)
    if ups and downs: return (max(ups) + min(downs))//2//100*100
    return min(downs) if downs else max(ups) if ups else plain[0] if plain else None
# ── STARs: every entry point's STAR for each runway, from the coding tables
LAND = {'01': '01', '10': '10', '19': '19', '28': '28'}
STARS, STAR_OF, ENTRIES = {}, {}, []
for rw, tabs in C['star'].items():
    for name, legs in tabs.items():
        entry = legs[0]['wp']; STAR_OF.setdefault(entry, {})[rw] = name
        if entry not in ENTRIES: ENTRIES.append(entry)
        pts = []
        for i, l in enumerate(legs):
            a = alt_of(l.get('res')); pts.append([l['wp'], a] if a else [l['wp']])
        if len(pts[0]) == 1: pts[0] = [pts[0][0], 16000]
        STARS[name] = (pts, legs[-1]['wp'], rw)
# ── SIDs: the RNAV SIDs of 01, 10 and 28 from the coding tables, 19's (three west exits) from its chart
LET = {'01': 'A', '10': 'B', '19': 'C', '28': 'D'}
SIDS = {}
for rw, tabs in C['sid'].items():
    for name, legs in tabs.items(): SIDS[name] = (rw, [l['wp'] for l in legs])
SIDS['DELES2C'] = ('19', ['KF285', 'DELES']); SIDS['RALOV3C'] = ('19', ['KF285', 'KF289', 'RALOV']); SIDS['SORIR2C'] = ('19', ['KF285', 'KF289', 'SORIR'])
for n, (rw, pts) in SIDS.items():
    for f in pts: assert f in F, (n, f)
for n, (pts, iaf, rw) in STARS.items():
    for p in pts: assert p[0] in F, (n, p)
EXITS = sorted({re.match(r'[A-Z]+', n)[0] for n in SIDS})
# ── traffic: the real boards, paired
DAY = '2026-12-20'
ICAO = {'FI': 'ICE', 'U2': 'EZY', 'W6': 'WZZ', 'SK': 'SAS', 'HV': 'TRA', 'BY': 'TOM', '7L': 'AZG', 'BA': 'BAW', 'NO': 'NOS', '4Y': 'OCN', 'AY': 'FIN',
        'EC': 'EJU', 'VY': 'VLG', 'LO': 'LOT', 'D0': 'DHK', 'ZT': 'AWC', 'CN': 'CNK', 'SIO': 'SIO', 'IFA': 'IFA', 'CNK': 'CNK'}
SHORT = {'ICE': ['B38M', 'A21N', 'B39M', 'B38M'], 'EZY': ['A320', 'A20N'], 'WZZ': ['A21N'], 'SAS': ['A20N', 'CRJ9'], 'TRA': ['B738'], 'TOM': ['B738'],
         'BAW': ['A320'], 'NOS': ['B38M'], 'OCN': ['A320'], 'FIN': ['A320'], 'EJU': ['A320'], 'VLG': ['A320'], 'LOT': ['E195'], 'SIO': ['A320'], 'IFA': ['A320']}
LONG = {'ICE': ['A21N', 'B752', 'B38M', 'A21N'], 'AZG': ['B744'], 'DHK': ['B752'], 'AWC': ['B752'], 'CNK': ['B738'], 'NOS': ['B38M'], 'IFA': ['A21N']}
def is_long(i): return i[0] in 'KCM'
def hm(s): h, m = s.split(':'); return int(h)*60 + int(m)
def hh(m): return '%02d:%02d' % (m // 60 % 24, m % 60)
def rows():
    d0 = json.load(open(os.path.join(HERE, 'boards.json')))['days'][DAY]; off = d0['utcOffsetMin']
    def conv(r):
        m = re.match(r'^([A-Z0-9]{2})(\d+[A-Z]?)$', r['flight']) or re.match(r'^([A-Z]{3})(\d+)$', r['flight'])
        if not m: return None
        a, n = m[1], m[2]; al = ICAO.get(a); place = place_icao(r['place'], a)
        if not al or not place or place not in AP: return None
        k = int(re.sub(r'\D', '', n) or 0)
        T = (LONG.get(al) if is_long(place) and al in LONG else None) or SHORT.get(al) or LONG.get(al) or ['A320']
        return dict(cs=al + n, al=al, t=T[k % len(T)], place=place, tm=(hm(r['sched']) - off) % 1440)
    A = [x for x in map(conv, d0['arr']) if x]; D = [x for x in map(conv, d0['dep']) if x]
    seen = set(); A = [x for x in A if not (x['cs'] in seen or seen.add(x['cs']))]; seen = set(); D = [x for x in D if not (x['cs'] in seen or seen.add(x['cs']))]
    used, pair, out = set(), {}, []
    AS = sorted(A, key=lambda x: x['tm'])
    for a in AS:   # out and back to the same place first, then the airline's next departure (the hub's rotation)
        c = [x for x in D if x['cs'] not in used and x['al'] == a['al'] and x['place'] == a['place'] and 45 <= (x['tm'] - a['tm']) % 1440 <= 240]
        if c: x = min(c, key=lambda x: (x['tm'] - a['tm']) % 1440); used.add(x['cs']); pair[a['cs']] = x
    for a in AS:
        if a['cs'] in pair: continue
        c = [x for x in D if x['cs'] not in used and x['al'] == a['al'] and 60 <= x['tm'] - a['tm'] <= 300]
        if c: x = min(c, key=lambda x: x['tm']); used.add(x['cs']); pair[a['cs']] = x
    for a in AS:
        x = pair.get(a['cs'])
        out.append([a['cs'], a['place'], hh(a['tm']), x['cs'] if x else None, x['place'] if x else None, hh(x['tm']) if x else None, a['t'], '1234567', None])
    for x in D:
        if x['cs'] not in used: out.append([None, None, None, x['cs'], x['place'], hh(x['tm']), x['t'], '1234567', None])
    out.sort(key=lambda r: hm(r[2] or r[5])); return out
TT = rows()
print('timetable rows', len(TT), 'movements', sum((r[0] is not None) + (r[3] is not None) for r in TT), file=sys.stderr)
bins = {}
for r in TT:
    if r[2]: bins.setdefault(hm(r[2])//60, [0, 0])[0] += 1
    if r[5]: bins.setdefault(hm(r[5])//60, [0, 0])[1] += 1
peaks = []
for b in range(6, 23):
    a, d = bins.get(b, [0, 0]); m = 'L' if a >= 8 and a >= 1.5*d else 'S' if d >= 8 and d >= 1.5*a else 'O'
    if peaks and peaks[-1][2] == m and peaks[-1][1] == b*60: peaks[-1][1] = (b + 1)*60
    else: peaks.append([b*60, (b + 1)*60, m])
peaks_js = ', '.join(f"[hm({a//60}, {a%60}), hm({b//60}, {b%60}), '{m}']" for a, b, m in peaks)
print('peaks', peaks, file=sys.stderr)
used_ap = sorted({r[1] for r in TT if r[1]} | {r[4] for r in TT if r[4]} | {'BIKF', 'BIAR', 'BIEG', 'BIRK', 'EGPF', 'EGLL', 'EKCH', 'ENGM', 'KJFK', 'KBOS'} & set(AP))
GATE = {e: round(brg(ARP, F[e])) for e in ENTRIES}
def gate_of(b): return min(GATE, key=lambda g: ang(GATE[g], b))
USED = {p[0] for pts, iaf, rw in STARS.values() for p in pts} | {f for rw, pts in SIDS.values() for f in pts} | {k for k in F if re.match(r'C[IF]\d\d$', k)} | {'KFV', 'RK'}
NAVS = {'KFV': ('Keflavik VORTAC', '112.80'), 'RK': ('Reykjavik NDB', '355')}
fixes = sorted(k for k in USED if k not in NAVS)
fix_js = ',\n    '.join(', '.join(f"{k}: [{F[k][0]:.5f}, {F[k][1]:.5f}]" for k in fixes[i:i+5]) for i in range(0, len(fixes), 5))
nav_js = ',\n    '.join(f"{k}: {{ p: [{F[k][0]:.5f}, {F[k][1]:.5f}], name: '{v[0]}', freq: '{v[1]}' }}" for k, v in NAVS.items())
def js(o): return json.dumps(o, separators=(', ', ': ')).replace('"', "'")
star_js = ',\n    '.join(f"'{k}': {{ name: '{k}', spoken: '{spoken(k)}', rwy: '{rw}', iaf: '{iaf}', pts: {js(pts)} }}" for k, (pts, iaf, rw) in STARS.items())
star_of_js = ',\n    '.join(f"{e}: {js(v)}" for e, v in STAR_OF.items())
sid_js = ',\n    '.join(f"'{k}': {{ rwy: '{rw}', spoken: '{spoken(k)}', pts: {js(pts)} }}" for k, (rw, pts) in SIDS.items())
dir_js = ',\n    '.join(f"{e}: {{ brg: {GATE[e]}, entry: '{e}', star: '{e}' }}" for e in ENTRIES)
first = {e: next(l for l in C['star']['10'][STAR_OF[e]['10']])['wp'] for e in ENTRIES}
holds = {}
for e in ENTRIES:
    legs = C['star']['10'][STAR_OF[e]['10']]; holds[e] = round(legs[1]['tru'])
hold_js = ',\n    '.join(f"{e}: {{ inb: {holds[e]}, turn: 'R', min: 16000, max: 30000, maxKt: 230 }}" for e in ENTRIES)
tt_js = ',\n    '.join(js(r) for r in TT)
ap_js = ', '.join(f"{k}: [{AP[k][0]}, {AP[k][1]}, {json.dumps(AP[k][2], ensure_ascii=False)}]" for k in used_ap)
pd_js = ', '.join(f"{k}: '{gate_of(brg(ARP, AP[k][:2]))}'" for k in used_ap if k != 'BIKF')
sx_js = ', '.join(f"{k}: {round(brg(ARP, F[k]))}" for k in EXITS)
pl = {}
for r in TT:
    for k in (r[1], r[4]):
        if k: pl[AP[k][2].lower()] = k
pl_js = ', '.join(f"{json.dumps(k, ensure_ascii=False)}: '{v}'" for k, v in sorted(pl.items()))
T = open(os.path.join(HERE, 'bikf.template.js')).read()
for k, v in {'@@FIX@@': fix_js, '@@NAV@@': nav_js, '@@STARS@@': star_js, '@@STAR_OF@@': star_of_js, '@@SIDS@@': sid_js, '@@DIRS@@': dir_js, '@@HOLDS@@': hold_js,
             '@@TIMETABLE@@': tt_js, '@@AIRPORTS@@': ap_js, '@@PLACES@@': pl_js, '@@PLACE_DIR@@': pd_js, '@@SID_BRG@@': sx_js, '@@NROWS@@': str(len(TT)), '@@PEAKS@@': peaks_js}.items():
    assert k in T, k; T = T.replace(k, v)
sys.stdout.write(T)
