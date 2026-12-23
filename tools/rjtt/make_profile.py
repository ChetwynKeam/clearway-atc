#!/usr/bin/env python3
"""src/airports/rjtt.js from rjtt.template.js, procs.json (parse_procs.py, the AIP Japan charts) and a day of the avionio
HND boards. usage: python3 make_profile.py > ../../src/airports/rjtt.js"""
import json, math, os, re, sys, collections
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from places import P
D = json.load(open(os.path.join(HERE, 'procs.json'))); F = D['fixes']
def dms(s):
    v = s.split('.')[0]; frac = s[len(v):] or '.0'; d, m, sec = int(v[:-4]), int(v[-4:-2]), int(v[-2:]) + float('0' + frac)
    return d + m/60 + sec/3600
# approach-chart fixes printed over two lines (IAC ILS 34L, 34R, 23, 16L, LDA 22 X and Z, RNP 16R)
for name, la, lo in [('APOLO', '351919.32', '1395614.78'), ('ARLON', '351525.3', '1395859.8'), ('CREAM', '351743.4', '1400612.4'), ('CLOAK', '351548.0', '1400208.2'),
        ('CAMEL', '351718.2', '1395857.8'), ('CACAO', '352212.81', '1395530.14'), ('BACON', '353155.0', '1401215.1'), ('BIBLO', '353508.8', '1401108.1'),
        ('BEAST', '353620.3', '1400834.5'), ('BONDO', '353619.28', '1400442.48'), ('DATUM', '354259.6', '1400824.3'), ('DYUKE', '353759.6', '1401038.3'),
        ('BONUS', '353620.0', '1400709.6'), ('STEAM', '355553.3', '1395708.4'), ('SWEET', '355345.2', '1400203.7'), ('SNAKE', '355235.0', '1400636.1'),
        ('SMILE', '354436.4', '1400400.9'), ('SALVO', '354053.21', '1395930.11'), ('NYLON', '354018.5', '1400919.9'), ('LABAN', '354917.1', '1394105.8'),
        ('LINEN', '354916.6', '1393806.0'), ('LORRY', '354642.5', '1393806.7'), ('LYCOS', '354406.63', '1393957.91'), ('SANDY', '354917.5', '1394402.8'),
        ('RACER', '355153.42', '1394034.41'), ('REMUS', '354807.52', '1393755.52'), ('ROWAN', '354506.89', '1393756.35'), ('RIPOD', '354212.76', '1394000.68'),
        ('T6R73', '353915.87', '1394206.79'), ('T6R74', '353614.00', '1394416.28'), ('T6R12', '352413.60', '1395247.10'), ('T6R76', '351810.92', '1394904.76')]:
    F.setdefault(name, [round(dms(la), 6), round(dms(lo), 6)])
F['KASGA'] = [35.907, 139.822]          # the conventional hold 6.3 DME on SYE R196 (holding pattern chart OTHER-2)
B = json.load(open(os.path.join(HERE, 'boards-2026-12-22.json')))
def js(o): return json.dumps(o, separators=(', ', ': '), ensure_ascii=False).replace('"', "'") if not isinstance(o, str) else "'" + o.replace("'", "\\'") + "'"
def wrap(items, n=5, ind='    '): return (',\n' + ind).join(', '.join(items[i:i+n]) for i in range(0, len(items), n))
# ── arrivals: each airway direction has one STAR per landing runway
ORIGIN = {'N': 'GODIN', 'NE': 'POLIX', 'E': 'AROSA', 'SE': 'AROSA', 'S': 'AKSEL', 'SS': 'AKSEL', 'SW': 'OSHIMA', 'W': 'OSHIMA'}
SUF = {'GODIN': ('2A', '1C', '1D', '1S', 'L', 'R'), 'POLIX': ('2A', '1C', '1D', '1S', 'L', 'R'),
       'AROSA': ('1A', '2C', '1B', '1N', 'L', 'R'), 'AKSEL': ('1A', '2C', '1B', '1N', 'L', 'R'), 'OSHIMA': ('1A', '2C', '1B', '1N', 'L', 'R')}
RW = ('34L', '34R', '22', '23', '16L', '16R')
STAR_OF = {g: {rw: o + s for rw, s in zip(RW, SUF[o])} for g, o in ORIGIN.items()}
STARS = {}
for o, suf in SUF.items():
    for rw, s in zip(RW, suf):
        n = o + s; STARS[n] = D['stars'][n]
        spoken = o.title() + ' ' + (s[0] + ' ' + s[1] if len(s) == 2 else s)
        STARS[n] = dict(pts=D['stars'][n], rwy=rw, spoken=spoken)
# ── departures: the SID version of each runway in each flow (34R: the B versions, the runway's own right turn)
FAM = {'N': 'TIARA', 'NE': 'BEKLA', 'E': 'ROVER', 'SE': 'ROVER', 'S': 'VAMOS', 'SS': 'RUTAS', 'SW': 'NINOX', 'W': 'LAXAS'}
VER = {'05': 'A', '34R': 'BA', '34L': 'A', '16R': 'A', '16L': 'CA', '22': 'A', '23': 'A', '04': 'A'}
NUM = {'TWO': '2', 'THREE': '3', 'FOUR': '4', 'FIVE': '5', 'SIX': '6'}
SIDS, SID_OF = {}, {}
for g, fam in FAM.items():
    SID_OF[g] = {}
    for rw, vers in VER.items():
        for v in vers + 'ABC':
            s = D['sids'].get('%s|%s|%s' % (fam, v, rw))
            if s: break
        if not s: continue
        key = fam + NUM[s['num']] + (v if v != 'A' else '') + '/' + rw
        SIDS[key] = dict(rwy=rw, spoken=fam.title() + ' ' + s['num'].title() + ('' if v == 'A' else ' ' + {'B': 'Bravo', 'C': 'Charlie'}[v]),
                         hdg=s['hdg'], alt=s['alt'], turn={'left': -1, 'right': 1}.get(s['turn'], 0), pts=s['pts'])
        SID_OF[g][rw] = key
used = {p[0] for s in list(STARS.values()) + list(SIDS.values()) for p in s['pts']}
used |= {'CREAM', 'ARLON', 'APOLO', 'CLOAK', 'CAMEL', 'CACAO', 'BACON', 'BIBLO', 'BEAST', 'BONDO', 'DATUM', 'DYUKE', 'BONUS', 'NYLON', 'SMILE', 'SALVO',
         'STEAM', 'SWEET', 'SNAKE', 'SANDY', 'LABAN', 'LINEN', 'LORRY', 'LYCOS', 'NATTY', 'RACER', 'REMUS', 'ROWAN', 'RIPOD', 'T6R73', 'T6R74', 'UTIBO', 'KASGA', 'SNOKE', 'T6R12', 'T6R76'}
missing = sorted(used - set(F)); assert not missing, missing
FIX = ["%s: [%.5f, %.5f]" % (k, *F[k]) for k in sorted(used)]
# ── holds: the published ones, plus KASGA (missed approach)
HOLDS = {k: dict(inb=round(v['inb']), turn=v['turn'], min=v['min']) for k, v in D['holds'].items() if k in used}
HOLDS['KASGA'] = dict(inb=188, turn='R', min=4000); HOLDS['SNOKE'] = dict(inb=84, turn='R', min=4000); HOLDS['UTIBO'] = dict(inb=350, turn='L', min=5000)
# ── traffic: the real day, paired
AL = {'NH': 'ANA', 'JL': 'JAL', 'BC': 'SKY', '6J': 'SNJ', '7G': 'SFJ', 'HD': 'ADO', 'KE': 'KAL', 'OZ': 'AAR', 'DL': 'DAL', 'UA': 'UAL', 'AA': 'AAL',
      'CA': 'CCA', 'MU': 'CES', 'FM': 'CSH', 'CZ': 'CSN', 'HO': 'DKH', '9C': 'CQH', 'BR': 'EVA', 'CI': 'CAL', 'CX': 'CPA', 'UO': 'HKE', 'HB': 'HGB',
      'SQ': 'SIA', 'TG': 'THA', 'MH': 'MAS', 'D7': 'XAX', 'GA': 'GIA', 'PR': 'PAL', 'VN': 'HVN', 'AI': 'AIC', 'QF': 'QFA', 'HA': 'HAL', 'AC': 'ACA',
      'AS': 'ASA', 'BA': 'BAW', 'LH': 'DLH', 'AF': 'AFR', 'AY': 'FIN', 'SK': 'SAS', 'AZ': 'ITY', 'TK': 'THY', 'EK': 'UAE', 'QR': 'QTR', 'NU': 'JTA',
      'MM': 'APJ', 'GK': 'JJP', 'LX': 'SWR', 'IJ': 'SJO', 'TR': 'TGW', 'MF': 'CXA', 'HU': 'CHH', 'JA': 'JST', 'JQ': 'JST', 'VJ': 'VJC', 'TW': 'TWB', 'NQ': 'AJX'}
TRUNK = {'RJCC', 'RJFF', 'RJOO', 'ROAH'}
def type_of(al, place, n):
    intl = not re.match(r'R[JO]', place)
    pick = lambda *t: t[n % len(t)]
    if al == 'ANA':
        if intl: return pick('B77W', 'B789', 'B789') if P_DIR[place] in ('E', 'N', 'SE') else pick('B789', 'B788', 'B763')
        if place in TRUNK: return pick('B772', 'B78X', 'B789', 'B772', 'B763')
        return pick('B738', 'A321', 'B763', 'B738', 'A20N', 'B788')
    if al == 'JAL':
        if intl: return pick('A35K', 'B789', 'B77W') if P_DIR[place] in ('E', 'N', 'SE') else pick('B788', 'B738', 'B763')
        if place in TRUNK: return pick('A359', 'A35K', 'A359', 'B763', 'B772')
        return pick('B738', 'B763', 'B738', 'B738')
    one = {'SKY': 'B738', 'SNJ': 'B738', 'SFJ': 'A320', 'ADO': 'B763' if place == 'RJCC' else 'B737'}
    if al in one: return one[al]
    LONGH = {'DAL': ('A359', 'A333'), 'UAL': ('B772', 'B789'), 'AAL': ('B789', 'B772'), 'ACA': ('B789',), 'HAL': ('A332',), 'BAW': ('B77W', 'A35K'),
             'DLH': ('A359',), 'AFR': ('B77W', 'A359'), 'ITY': ('A339',), 'SAS': ('A359',), 'FIN': ('A359',), 'THY': ('A359', 'B789'), 'QFA': ('A333',),
             'UAE': ('B77W',), 'QTR': ('B77W', 'A359'), 'AIC': ('B788', 'A359')}
    if al in LONGH: return pick(*LONGH[al])
    ASIA = {'KAL': ('A333', 'B738', 'B773'), 'AAR': ('A333', 'A359'), 'CCA': ('A333', 'B789', 'A320'), 'CES': ('A333', 'A320'), 'CSH': ('B789', 'B738'),
            'CSN': ('A333', 'B789'), 'EVA': ('A321', 'B789'), 'CAL': ('A333', 'A359'), 'CPA': ('A359', 'A35K'), 'SIA': ('B78X', 'A359'), 'THA': ('A359', 'B788'),
            'MAS': ('A333', 'A359'), 'XAX': ('A333',), 'GIA': ('A333', 'B77W'), 'PAL': ('A321', 'A333'), 'HVN': ('B789', 'A321'), 'JJP': ('A320',), 'APJ': ('A320',)}
    return pick(*ASIA.get(al, ('A320', 'B738')))
P_DIR = {v[0]: v[3] for v in P.values()}
def hm(s): h, m = s.split(':'); return int(h)*60 + int(m)
def hh(m): return '%02d:%02d' % (m // 60 % 24, m % 60)
skip = collections.Counter()
def conv(r):
    m = re.match(r'^([A-Z0-9]{2})(\d+[A-Z]?)$', r['flight'])
    al = m and AL.get(m[1])
    if not al: skip['airline ' + r['flight'][:2]] += 1; return None
    if r['place'] not in P: skip['place ' + r['place']] += 1; return None
    if r['status'].startswith('Cancel'): skip['cancelled'] += 1; return None
    n = int(re.sub(r'\D', '', m[2])); place = P[r['place']][0]
    return dict(cs=al + m[2], al=al, n=n, t=type_of(al, place, n//2), place=place, tm=hm(r['sched']))     # local minutes
def conv_all(rows):
    seen = set(); out = []
    for x in map(conv, rows):
        if x and x['cs'] not in seen: seen.add(x['cs']); out.append(x)
    return sorted(out, key=lambda x: x['tm'])
A, Dp = conv_all(B['arr']), conv_all(B['dep'])
used_d, pair = set(), {}
for a in A:      # out and back to the same place first, then the airline's next departure of the same type
    c = [x for x in Dp if x['cs'] not in used_d and x['al'] == a['al'] and x['place'] == a['place'] and 40 <= x['tm'] - a['tm'] <= 240]
    if c: x = c[0]; used_d.add(x['cs']); pair[a['cs']] = x
for a in A:
    if a['cs'] in pair: continue
    c = [x for x in Dp if x['cs'] not in used_d and x['al'] == a['al'] and 50 <= x['tm'] - a['tm'] <= 300 and (re.match(r'R[JO]', x['place']) is None) == (re.match(r'R[JO]', a['place']) is None)]
    if c: x = c[0]; used_d.add(x['cs']); pair[a['cs']] = x
utc = lambda m: hh((m - 540) % 1440)
TT = []
for a in A:
    x = pair.get(a['cs'])
    TT.append([a['cs'], a['place'], utc(a['tm']), x['cs'] if x else None, x['place'] if x else None, utc(x['tm']) if x else None, a['t'], '1234567', None])
for x in Dp:
    if x['cs'] not in used_d: TT.append([None, None, None, x['cs'], x['place'], utc(x['tm']), x['t'], '1234567', None])
TT.sort(key=lambda r: (hm(r[2] or r[5]) + 540) % 1440)
print('rows', len(TT), 'arr', len(A), 'dep', len(Dp), 'paired', len(pair), 'skipped', dict(skip), file=sys.stderr)
T = open(os.path.join(HERE, 'rjtt.template.js')).read()
AP = ["%s: [%s, %s, %s]" % (v[0], v[1], v[2], js(k if k not in ('Seoul', 'Shanghai', 'Taipei', 'London', 'Paris', 'New York', 'Osaka', 'Sapporo', 'Okinawa', 'Tokyo') else
      {'Seoul': 'Seoul Gimpo', 'Shanghai': 'Shanghai Hongqiao', 'Taipei': 'Taipei Songshan', 'London': 'London Heathrow', 'Paris': 'Paris', 'New York': 'New York', 'Osaka': 'Osaka Itami', 'Sapporo': 'Sapporo', 'Okinawa': 'Okinawa Naha'}[k])) for k, v in P.items()]
for k, v in {'@@FIX@@': wrap(FIX, 4), '@@STARS@@': wrap(["%s: %s" % (k, js(v)) for k, v in STARS.items()], 1), '@@STAR_OF@@': wrap(["%s: %s" % (k, js(v)) for k, v in STAR_OF.items()], 1),
             '@@SIDS@@': wrap(["%s: %s" % (js(k), js(v)) for k, v in SIDS.items()], 1), '@@SID_OF@@': wrap(["%s: %s" % (k, js(v)) for k, v in SID_OF.items()], 1),
             '@@HOLDS@@': wrap(["%s: %s" % (k, js(v)) for k, v in HOLDS.items()], 3), '@@TIMETABLE@@': wrap([js(r) for r in TT], 2),
             '@@AIRPORTS@@': wrap(AP, 4), '@@PLACES@@': wrap(["%s: %s" % (js(k.lower()), js(v[0])) for k, v in P.items()], 6),
             '@@PLACE_DIR@@': wrap(["%s: %s" % (v[0], js(v[3])) for v in P.values()], 10)}.items():
    assert k in T, k; T = T.replace(k, v)
sys.stdout.write(T)
