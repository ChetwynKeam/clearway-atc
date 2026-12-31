#!/usr/bin/env python3
"""Writes src/airports/lsgg.js (the Geneva profile) from the chart-derived fixes (fixes_nm.json) plus hand-entered procedure data.
usage: python3 tools/lsgg/make_profile.py <bris.json: AIRPORTS/PLACES dumped from eggd.js> > src/airports/lsgg.js"""
import json, math, sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
bris = json.load(open(sys.argv[1]))
nm = json.load(open(os.path.join(HERE, 'fixes_nm.json')))
nm.pop('ROCCA_a', None); nm.pop('ROCCA_b', None)

# runway: OSM ends (04 pavement end, 22 end), 04 threshold displaced 343 m
A = (46.2278299, 6.093929); B = (46.2504045, 6.1270817)
lat0 = (A[0] + B[0]) / 2; lon0 = (A[1] + B[1]) / 2
def en(lat, lon): return ((lon - lon0) * 60 * math.cos(math.radians(lat0)), (lat - lat0) * 60)   # NM
def ll(e, n): return (lat0 + n / 60, lon0 + e / (60 * math.cos(math.radians(lat0))))
def rot(p, a=-1.05):
    r = math.radians(a); c, s = math.cos(r), math.sin(r); return (p[0] * c + p[1] * s, -p[0] * s + p[1] * c)
def mv(p, b, d): r = math.radians(b); return (p[0] + d * math.sin(r), p[1] + d * math.cos(r))
a, b = en(*A), en(*B)
trk = (math.degrees(math.atan2(b[0] - a[0], b[1] - a[1])) + 360) % 360       # 04 -> 22 direction, true
thr22 = b; thr04 = mv(a, trk, 343 / 1852)
F = {k: rot(v) for k, v in nm.items()}
# fixes computed from the charts' distances: the ILS fixes on the extended centrelines (DME zero at each threshold), the
# STAR chain from VADAR (chart bearings are magnetic: variation ~3 E)
F['INDIS'] = mv(thr04, trk + 180, 17.6); F['BELKA'] = mv(thr04, trk + 180, 14.4); F['GG852'] = mv(thr22, trk, 7)
F['GG808'] = mv(thr22, trk, 8.1); F['GG803'] = mv(a, trk + 180, 7.1)   # D9.0 ISW past the threshold on the ILS 22 chart
V = 3.0
def chain(p, legs):
    for n, br, d in legs:
        p = mv(p, br + V, d); F[n] = p
chain(F['VADAR'], [('GG514', 245, 18.2), ('SOVAD', 223, 17.4), ('KERAD', 222, 8.7)])
F['GG503'] = mv(F['INDIS'], 133 + V, -6)
# published coordinates, where they are known: they replace the positions read off the charts (which were up to 1 NM out, and 4 NM
# for BELUS). Five-letter and GG fixes from a public navigation data set (AIRAC 2012.08); they agree with the leg lengths printed on the
# charts (BANKO-GG520 14.5, BELUS-RILTI 5.7, RILTI-CBY 8.4, INDIS-CBY 8.7 NM). CBY is the Chambery VOR; RILTI is 5.7 NM from BELUS towards it.
PUBLISHED = {
    'AKITO': (47.213333, 6.648889), 'BOLGI': (46.667778, 5.938333), 'DINIG': (46.495278, 5.890556), 'DJL': (47.2708, 5.0973),
    'GG507': (46.44083, 6.2), 'GG517': (46.93972, 5.43944), 'GG518': (46.90722, 6.24889), 'LIRKO': (46.570833, 5.814167),
    'LUSAR': (46.668888, 5.179444), 'SAUNI': (46.62361, 5.48028), 'ROMOM': (46.68111, 6.97056), 'SAPRE': (46.4687, 6.4481), 'PAS': (46.1637, 5.9999),
    'ARGIS': (45.971111, 5.599167), 'BALSI': (45.4775, 5.960833), 'BANKO': (45.82, 7.055), 'BELKA': (46.0625, 5.84722),
    'BELUS': (45.675278, 5.593889), 'BENOT': (47.057778, 7.172778), 'BIVLO': (46.19722, 6.25389), 'CBY': (45.8828, 5.757),
    'DEPUL': (45.925, 5.49444), 'DIPIR': (46.669167, 5.593056), 'ESAPI': (45.89, 6.29028), 'ESEVA': (46.802222, 7.014722),
    'GG502': (45.95389, 5.89917), 'GG503': (46.09583, 5.69694), 'GG512': (46.39722, 6.54917), 'GG514': (46.54028, 6.34694),
    'GG519': (45.52722, 6.70194), 'GG520': (45.95639, 6.76833), 'GG525': (46.29833, 6.40222), 'GG605': (45.97583, 6.29167),
    'GOLEB': (46.051667, 6.5625), 'INDIS': (46.02583, 5.79694), 'KERAD': (46.23444, 5.89917), 'KINES': (45.331389, 6.755278),
    'KONIL': (46.56844, 6.45836), 'MEDAM': (45.264444, 6.94), 'MOLUS': (46.443889, 6.679444), 'NEMOS': (46.911944, 6.906667),
    'ODIKI': (45.94222, 6.34361), 'PETAL': (46.36944, 6.30111), 'PITOM': (46.09472, 6.10194), 'RILTI': (45.75859, 5.65937),
    'ROCCA': (45.745278, 6.645556), 'SOSAL': (46.55806, 6.88444), 'SOVAD': (46.3375, 6.048333), 'SUVEL': (46.15139, 6.35083),
    'TINAM': (46.36, 6.530556), 'ULMES': (46.955, 7.2925), 'VADAR': (46.657222, 6.753611), 'VALBU': (46.08611, 6.48972),
    'VANAS': (45.457222, 6.746944), 'VEROX': (46.7275, 6.573333)
}
F.update({k: en(*v) for k, v in PUBLISHED.items()})
_o, _r = F['ODIKI'], F['ROCCA']; _k = 13.4 / 17.3; F['WATQO'] = (_o[0] + (_r[0] - _o[0]) * _k, _o[1] + (_r[1] - _o[1]) * _k)   # 13.4 of the 17.3 NM from ODIKI to ROCCA
def P(n): lat, lon = ll(*F[n]); return "[%.5f, %.5f]" % (lat, lon)

# ── STARs as on the vACC Switzerland charts in force in December 2026 (STAR 01 to 03 of 31 OCT 24, 04 and 05 of 26 NOV 26). The
# runway 22 arrivals published to GG512 or GG514 are carried on by the charts' dashed base turn to SAPRE, the ILS 22 intermediate
# fix; the runway 04 ones to GG502 or GG503 are carried on to INDIS by the engine.
STARS = {
    'AKITO 3R': ('22', 'NNW', ['AKITO', 'GG518', 'BOLGI', 'LIRKO', 'DINIG', 'SOVAD', 'GG507', 'GG514', 'SAPRE']),
    'DJL 2R':   ('22', 'NW', ['DJL', 'GG517', 'LIRKO', 'DINIG', 'SOVAD', 'GG507', 'GG514', 'SAPRE']),
    'LUSAR 2R': ('22', 'W', ['LUSAR', 'SAUNI', 'LIRKO', 'DINIG', 'SOVAD', 'GG507', 'GG514', 'SAPRE']),
    'BANKO 3R': ('22', 'SE', ['BANKO', 'GG520', 'GOLEB', 'VALBU', 'SUVEL', 'BIVLO', 'GG525', 'GG512', 'SAPRE']),
    'BELUS 3R': ('22', 'SW', ['BELUS', 'RILTI', 'CBY', 'GG502', 'PITOM', 'BIVLO', 'GG525', 'GG512', 'SAPRE']),
    'KINES 2R': ('22', 'S', ['KINES', 'GG519', 'ROCCA', 'GOLEB', 'VALBU', 'SUVEL', 'BIVLO', 'GG525', 'GG512', 'SAPRE']),
    'BENOT 2R': ('22', 'NE', ['BENOT', 'NEMOS', 'VADAR', 'SAPRE']),
    'FRIBU 2R': ('22', 'N', ['FRIBU', 'ROMOM', 'SAPRE']),
    'ULMES 2R': ('22', 'E', ['ULMES', 'ESEVA', 'VADAR', 'SAPRE']),
    'AKITO 2N': ('04', 'NNW', ['AKITO', 'GG518', 'BOLGI', 'LIRKO', 'DINIG', 'SOVAD', 'KERAD', 'GG503']),
    'DJL 2N':   ('04', 'NW', ['DJL', 'GG517', 'LIRKO', 'DINIG', 'SOVAD', 'KERAD', 'GG503']),
    'LUSAR 2N': ('04', 'W', ['LUSAR', 'SAUNI', 'LIRKO', 'DINIG', 'SOVAD', 'KERAD', 'GG503']),
    'BANKO 3N': ('04', 'SE', ['BANKO', 'GG520', 'GOLEB', 'VALBU', 'SUVEL', 'BIVLO', 'PITOM', 'GG502']),
    # (published CBY - INDIS - GEVEA - BIVLO - PITOM - GG502, 47 NM once round over the field; flown here as ATC shortens it)
    'BELUS 4N': ('04', 'SW', ['BELUS', 'RILTI', 'CBY', 'GG502']),
    'KINES 2N': ('04', 'S', ['KINES', 'GG519', 'ROCCA', 'GOLEB', 'VALBU', 'SUVEL', 'BIVLO', 'PITOM', 'GG502']),
    'BENOT 1N': ('04', 'NE', ['BENOT', 'NEMOS', 'GG514', 'SOVAD', 'KERAD', 'GG503']),
    'FRIBU 2P': ('04', 'N', ['FRIBU', 'ROMOM', 'GG512', 'BIVLO', 'PITOM', 'GG502']),
    'ULMES 1N': ('04', 'E', ['ULMES', 'ESEVA', 'VADAR', 'GG514', 'SOVAD', 'KERAD', 'GG503']),
}
# the "at or above" levels printed on the charts (and the 7,000 ft of the ILS intermediate fixes); LEVELS_RW: on one runway's charts only
LEVELS = {'LUSAR': 20000, 'SAUNI': 16000, 'LIRKO': 8000, 'SOVAD': 8000, 'GG520': 18000, 'VALBU': 14000, 'SUVEL': 11000, 'PITOM': 7000, 'SAPRE': 7000, 'GG503': 7000}
LEVELS_RW = {'22': {'RILTI': 18000, 'GG502': 10000, 'BIVLO': 7000, 'ROMOM': 7000}, '04': {'BELUS': 16000, 'CBY': 10000, 'GG502': 7000}}
def star_js(name, rw, g, pts):
    L = {**LEVELS, **LEVELS_RW[rw]}
    return "    '%s': { rwy: '%s', from: '%s', pts: [%s] }" % (name, rw, g, ', '.join("['%s'%s]" % (p, ', %d' % L[p] if p in L else '') for p in pts))
STAR_JS = ',\n'.join(star_js(n, *v) for n, v in STARS.items())
GATE_STAR = {}
for n, (rw, g, pts) in STARS.items(): GATE_STAR.setdefault(g, {})[rw] = (n, pts[0])

# ── SIDs as on the vACC Switzerland charts (31 OCT 24): [rwy, spoken, turn, fixes]. Straight ahead to the first fix, on the extended
# centreline (the charts turn at 5,000 or 7,000 ft but not before it), then the route. Initial climb FL090, FL080 on the CBY ones
SIDS = {
    'ARBOS1N': ('04', 'Arbos One November', 'L', ['GG608', 'LEGVO', 'LIKIQ', 'ARBOS']),
    'SIROD1N': ('04', 'Sirod One November', 'L', ['GG608', 'KOVIM', 'SIROD']),
    'SOSAL1N': ('04', 'Sosal One November', 'R', ['PETAL', 'MOLUS', 'SOSAL']),
    'SAPRE1N': ('04', 'Sapre One November', 'R', ['GG608', 'SAPRE']),
    'MEDAM1N': ('04', 'Medam One November', 'R', ['GG608', 'GG604', 'ESAPI', 'ALPOZ', 'VANAS', 'MEDAM']),
    'ROCCA1N': ('04', 'Rocca One November', 'R', ['GG608', 'GG604', 'GG605', 'ODIKI', 'WATQO', 'ROCCA']),
    'BALSI1N': ('04', 'Balsi One November', 'R', ['GG608', 'GG604', 'GG618', 'RUMIL', 'LINNA', 'BEVEN', 'BALSI']),
    'CBY2N':   ('04', 'Charlie Bravo Yankee Two November', 'R', ['GG608', 'GG604', 'CBY']),
    'DEPUL1T': ('04', 'Depul One Tango', 'L', ['GG608', 'PAS', 'ARGIS', 'DEPUL']),
    'DIPIR1A': ('22', 'Dipir One Alfa', 'R', ['PAS', 'GG617', 'KELUK', 'DIPIR']),
    'KONIL1R': ('22', 'Konil One Romeo', 'R', ['PAS', 'GG603', 'DEREM', 'GLEND', 'KONIL']),
    'SOSAL1R': ('22', 'Sosal One Romeo', 'R', ['PAS', 'GG603', 'DEREM', 'GLEND', 'KONIL', 'SOSAL']),
    'MEDAM1A': ('22', 'Medam One Alfa', 'L', ['PAS', 'GG619', 'GG616', 'ESAPI', 'ALPOZ', 'VANAS', 'MEDAM']),
    'ROCCA1A': ('22', 'Rocca One Alfa', 'L', ['PAS', 'GG609', 'GG613', 'ODIKI', 'WATQO', 'ROCCA']),
    'BALSI1A': ('22', 'Balsi One Alfa', 'L', ['PAS', 'GG611', 'RUMIL', 'GG622', 'BEVEN', 'BALSI']),
    'CBY2A':   ('22', 'Charlie Bravo Yankee Two Alfa', 'L', ['PAS', 'CBY']),
    'DEPUL1A': ('22', 'Depul One Alfa', 'R', ['PAS', 'ARGIS', 'DEPUL']),
}
def sid_js(n, v):
    rw, sp, tn, pts = v
    out = ["['%s']" % p for p in pts[:-1]] + ["['%s', %d]" % (pts[-1], 8000 if n.startswith('CBY') else 9000)]
    return "    '%s': { rwy: '%s', spoken: '%s', turn: '%s', pts: [%s] }" % (n, rw, sp, tn, ', '.join(out))
SID_JS = ',\n'.join(sid_js(n, v) for n, v in SIDS.items())
# the directions: which arrival fix and which departures each uses. (Which cities come by AKITO, Dijon or LUSAR is by bearing: gate_for.)
# CBY departures are only for Chambery and Annecy (chart note), so Spain, Portugal and West Africa leave by DEPUL
DIRSID = {'NNW': ('ARBOS1N', 'DIPIR1A'), 'NW': ('ARBOS1N', 'DIPIR1A'), 'W': ('DEPUL1T', 'DEPUL1A'), 'NE': ('ARBOS1N', 'DIPIR1A'), 'N': ('SIROD1N', 'KONIL1R'), 'E': ('SOSAL1N', 'SOSAL1R'),
          'SE': ('MEDAM1N', 'MEDAM1A'), 'S': ('BALSI1N', 'BALSI1A'), 'SW': ('DEPUL1T', 'DEPUL1A')}
GATES = ['NNW', 'NW', 'W', 'NE', 'N', 'E', 'SE', 'S', 'SW']
DIRNAME = {'NNW': 'the Benelux, eastern England and the north', 'NW': 'Paris, London, Ireland and Scotland', 'W': 'Brittany, the Atlantic coast and North America',
           'NE': 'northern Germany, Scandinavia and the Baltic', 'N': 'Switzerland, southern Germany and Austria',
           'E': 'eastern Europe, the Balkans, Greece and Turkey', 'SE': 'Italy, Malta, Cyprus and the eastern Mediterranean',
           'S': 'southern France, eastern Spain, the Balearics and North Africa', 'SW': 'Iberia, the Atlantic islands and West Africa'}
CTRKEY = {'NNW': 'w', 'NW': 'w', 'W': 'w', 'NE': 'n', 'N': 'n', 'E': 'e', 'SE': 'e', 'S': 's', 'SW': 's'}
DIR_JS = ',\n'.join("    %s: { star: { '04': '%s', '22': '%s' }, entry: { '04': '%s', '22': '%s' }, sid: { '04': '%s', '22': '%s' }, ctr: '%s', name: '%s' }" % (
    g, GATE_STAR[g]['04'][0], GATE_STAR[g]['22'][0], GATE_STAR[g]['04'][1], GATE_STAR[g]['22'][1], DIRSID[g][0], DIRSID[g][1], CTRKEY[g], DIRNAME[g]) for g in GATES)

# ── airports and the directions they lie in (bearing/distance from Geneva)
AP = dict(bris['AIRPORTS']); PL = dict(bris['PLACES'])
AP.update({'LSZH': [47.4647, 8.5492, 'Zurich'], 'LFLL': [45.7256, 5.0811, 'Lyon'], 'LFPO': [48.7233, 2.3794, 'Paris Orly'], 'EGKK': [51.1481, -0.1903, 'London Gatwick'],
           'LSGG': [46.2381, 6.1090, 'Geneva'], 'LFSB': [47.5896, 7.5299, 'Basel'], 'LIML': [45.4451, 9.2767, 'Milan Linate'], 'LEMD': [40.4983, -3.5676, 'Madrid'],
           'EBBR': [50.9014, 4.4844, 'Brussels'], 'EDDF': [50.0333, 8.5706, 'Frankfurt'], 'LTFM': [41.2753, 28.7519, 'Istanbul'], 'LFMN': [43.6584, 7.2159, 'Nice'],
           'LFML': [43.4393, 5.2214, 'Marseille'], 'LEBL': [41.2971, 2.0785, 'Barcelona'], 'LEMG': [36.6749, -4.4991, 'Málaga'], 'LPPT': [38.7742, -9.1342, 'Lisbon'],
           'EGLL': [51.4700, -0.4543, 'London Heathrow'], 'EGLC': [51.5053, 0.0553, 'London City'], 'EGSS': [51.8850, 0.2350, 'London Stansted'], 'EGGW': [51.8747, -0.3683, 'London Luton'],
           'EIDW': [53.4213, -6.2701, 'Dublin'], 'LOWW': [48.1103, 16.5697, 'Vienna'], 'EDDM': [48.3538, 11.7861, 'Munich'], 'LIMC': [45.6306, 8.7281, 'Milan Malpensa'],
           'LIRF': [41.8003, 12.2389, 'Rome'], 'LGAV': [37.9364, 23.9445, 'Athens'], 'LEPA': [39.5517, 2.7388, 'Palma'], 'LFBO': [43.6291, 1.3638, 'Toulouse'],
           'LFRS': [47.1532, -1.6107, 'Nantes'], 'LFBD': [44.8283, -0.7156, 'Bordeaux'], 'LPPR': [41.2481, -8.6814, 'Porto'], 'GMMN': [33.3675, -7.5898, 'Casablanca'],
           'DTTA': [36.851, 10.2272, 'Tunis'], 'EHAM': [52.3086, 4.7639, 'Amsterdam'], 'EKCH': [55.6181, 12.6561, 'Copenhagen'], 'LKPR': [50.1008, 14.2600, 'Prague'],
           'EGCC': [53.3537, -2.2750, 'Manchester'], 'EGPH': [55.9500, -3.3725, 'Edinburgh'], 'LEIB': [38.8729, 1.3731, 'Ibiza'], 'LFSB': [47.5896, 7.5299, 'Basel'], 'LBSF': [42.6967, 23.4114, 'Sofia'],
           'LCLK': [34.8751, 33.6249, 'Larnaca'], 'LLBG': [32.0114, 34.8867, 'Tel Aviv'], 'OMDB': [25.2528, 55.3644, 'Dubai'], 'OTHH': [25.2731, 51.6081, 'Doha'], 'LSZA': [46.0043, 8.9106, 'Lugano']})
# the rest of the timetable's destinations
AP.update({'BKPR': [42.573, 21.036, 'Pristina'], 'CYUL': [45.471, -73.741, 'Montreal'], 'DAAG': [36.691, 3.2154, 'Algiers'], 'EDDH': [53.63, 9.988, 'Hamburg'],
           'EDDK': [50.866, 7.143, 'Cologne'], 'EFHK': [60.317, 24.963, 'Helsinki'], 'EGGD': [51.383, -2.719, 'Bristol'], 'EGGP': [53.334, -2.85, 'Liverpool'],
           'EGLF': [51.2758, -0.7763, 'Farnborough'], 'ELLX': [49.627, 6.211, 'Luxembourg'], 'EPWA': [52.166, 20.967, 'Warsaw'], 'ESSA': [59.652, 17.919, 'Stockholm Arlanda'],
           'EVRA': [56.924, 23.971, 'Riga'], 'FIMP': [-20.4302, 57.6836, 'Mauritius'], 'HAAB': [8.978, 38.799, 'Addis Ababa'], 'HECA': [30.112, 31.4, 'Cairo'],
           'HESX': [30.1097, 30.8944, 'Cairo Sphinx'], 'KEWR': [40.69, -74.175, 'Newark'], 'KIAD': [38.945, -77.456, 'Washington Dulles'], 'KJFK': [40.64, -73.779, 'New York JFK'],
           'KTEB': [40.8501, -74.0608, 'Teterboro'], 'LEST': [42.8963, -8.4151, 'Santiago'], 'LEVC': [39.489, -0.482, 'Valencia'], 'LFBZ': [43.4684, -1.5233, 'Biarritz'],
           'LFLP': [45.9308, 6.1064, 'Annecy'], 'LFOZ': [47.8978, 2.1633, 'Orleans'], 'LFPB': [48.9694, 2.4414, 'Paris Le Bourget'], 'LFQQ': [50.5633, 3.0869, 'Lille'],
           'LFRN': [48.072, -1.733, 'Rennes'], 'LHBP': [47.437, 19.256, 'Budapest'], 'LIBR': [40.6576, 17.947, 'Brindisi'], 'LIEE': [39.2515, 9.0543, 'Cagliari'],
           'LIRN': [40.886, 14.2908, 'Naples'], 'LSGS': [46.2196, 7.3268, 'Sion'], 'LTFJ': [40.8986, 29.3092, 'Istanbul Sabiha Gökçen'], 'LWSK': [41.96, 21.62, 'Skopje'],
           'LYBE': [44.818, 20.309, 'Belgrade'], 'OEJN': [21.68, 39.157, 'Jeddah'], 'OERK': [24.9576, 46.6988, 'Riyadh'], 'OKKK': [29.2266, 47.9689, 'Kuwait'],
           'OLBA': [33.8209, 35.4884, 'Beirut'], 'OMAA': [24.433, 54.651, 'Abu Dhabi'], 'UGTB': [41.6692, 44.9547, 'Tbilisi'], 'ZBAA': [40.0801, 116.5846, 'Beijing'],
           'ZSPD': [31.144, 121.808, 'Shanghai']})
def bd(lat, lon):
    la0, lo0 = math.radians(46.2381), math.radians(6.1090); la, lo = math.radians(lat), math.radians(lon); dl = lo - lo0
    y = math.sin(dl) * math.cos(la); x = math.cos(la0) * math.sin(la) - math.sin(la0) * math.cos(la) * math.cos(dl)
    br = (math.degrees(math.atan2(y, x)) + 360) % 360
    d = 6371 * 2 * math.asin(math.sqrt(math.sin((la - la0) / 2) ** 2 + math.cos(la0) * math.cos(la) * math.sin(dl / 2) ** 2)); return br, d
def gate_for(lat, lon):
    br, d = bd(lat, lon)
    if 268 <= br < 305: return 'W'
    if 305 <= br < 340: return 'NW'
    if br >= 340 or br < 5: return 'NNW'
    if br < 30: return 'NE'
    if br < 80: return 'N' if d < 900 or br < 45 else 'E'
    if lat < 46.1 and lon < 13.6 and lat > 44: return 'SE'     # northern Italy and Ticino: over the Alps by MEDAM and BANKO
    if br < 115: return 'E' if d > 450 else 'N'
    if br < 170: return 'SE'
    if br < 215: return 'S'
    return 'SW'
PD = {ic: gate_for(v[0], v[1]) for ic, v in AP.items() if ic != 'LSGG'}
PD['LFMN'] = 'S'; PD['LFLB'] = PD['LFLP'] = 'S'
PD_JS = ',\n'.join('    ' + ', '.join("%s: '%s'" % (k, PD[k]) for k in sorted(PD)[i:i + 8]) for i in range(0, len(PD), 8))
AP_JS = ',\n'.join("    %s: [%s, %s, '%s']" % (k, v[0], v[1], v[2]) for k, v in sorted(AP.items()))
PL.update({'geneva': 'LSGG', 'zurich': 'LSZH', 'lyon': 'LFLL', 'basel': 'LFSB', 'orly': 'LFPO', 'paris orly': 'LFPO', 'frankfurt': 'EDDF', 'brussels': 'EBBR', 'vienna': 'LOWW',
           'istanbul': 'LTFM', 'marseille': 'LFML', 'toulouse': 'LFBO', 'nantes': 'LFRS', 'casablanca': 'GMMN', 'tunis': 'DTTA', 'london heathrow': 'EGLL', 'london gatwick': 'EGKK',
           'london luton': 'EGGW', 'london city': 'EGLC', 'milan linate': 'LIML', 'milan malpensa': 'LIMC', 'tel aviv': 'LLBG', 'dubai': 'OMDB', 'doha': 'OTHH', 'lugano': 'LSZA'})
PL['geneva'] = 'LSGG'
PL.update({k.lower(): v for k, v in json.load(open(os.path.join(HERE, 'places.json'))).items() if k.lower() not in PL})
PL_JS = ', '.join("'%s': '%s'" % (k, v) for k, v in sorted(PL.items()))

# ── timetable: a real day's boards (make_timetable.py writes timetable.json from boards-2026-12-18.json)
TT = json.load(open(os.path.join(HERE, 'timetable.json')))
def row(r): return '    [' + ', '.join('null' if x is None else "'%s'" % x for x in r) + ']'
TT_JS = ',\n'.join(row(r) for r in TT)

FIX_JS = ',\n'.join('    %s: %s' % (k, P(k)) for k in sorted(F) if not k.startswith('ROCCA_'))
HOLD_JS = """    SAPRE: { inb: 226, turn: 'R', min: 7000, max: 23000, maxKt: 230 },
    GEVEA: { inb: 208, turn: 'R', min: 7000, max: 15000, maxKt: 230 },
    DINIG: { inb: 145, turn: 'L', min: 8000, max: 24000, maxKt: 230 },
    VADAR: { inb: 231, turn: 'R', min: 10000, max: 23000, maxKt: 230 },
    NEMOS: { inb: 231, turn: 'R', min: 11000, max: 23000, maxKt: 230 },
    ROMOM: { inb: 241, turn: 'R', min: 9000, max: 12000, maxKt: 230 },
    GOLEB: { inb: 349, turn: 'R', min: 18000, max: 24000, maxKt: 250 },
    CBY:   { inb: 29, turn: 'R', min: 10000, max: 14000, maxKt: 220 }"""

js = open(os.path.join(HERE, 'lsgg.template.js')).read()
for k, v in {'@@FIX@@': FIX_JS, '@@STARS@@': STAR_JS, '@@HOLDS@@': HOLD_JS, '@@SIDS@@': SID_JS, '@@DIR@@': DIR_JS, '@@PLACEDIR@@': PD_JS,
             '@@TIMETABLE@@': TT_JS, '@@AIRPORTS@@': AP_JS, '@@PLACES@@': PL_JS,
             '@@THR04@@': "[%.5f, %.5f]" % ll(*thr04), '@@THR22@@': "[%.5f, %.5f]" % ll(*thr22), '@@TRK@@': '%.2f' % trk}.items():
    js = js.replace(k, v)
sys.stdout.write(js)
