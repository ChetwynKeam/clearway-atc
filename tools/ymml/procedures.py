# Melbourne (YMML) waypoints, STARs and SIDs. The Jeppesen charts (cycle 11-2024) give every leg as a magnetic track and
# a distance but no coordinates, so each fix is worked out from the runway thresholds (OpenStreetMap) along those legs.
# usage: python3 tools/ymml/procedures.py > tools/ymml/proc.json   (cross-checks go to stderr)
import json, math, sys
VAR = 12.0                                   # degrees east: true = magnetic + 12
THR = {'16': (-37.6531944, 144.834914), '34': (-37.6857424, 144.8409804), '09': (-37.660767, 144.8222442), '27': (-37.6622563, 144.8480659)}
ARP = (-37.67333, 144.84333)                 # S37 40.4 E144 50.6
def go(p, mag, nm):
    t = math.radians(mag + VAR)
    return (p[0] + nm*math.cos(t)/60, p[1] + nm*math.sin(t)/60/math.cos(math.radians(p[0])))
def nm(a, b): return math.hypot((a[0]-b[0])*60, (a[1]-b[1])*60*math.cos(math.radians(a[0])))
FIX = {}
def put(name, p):
    if name not in FIX: FIX[name] = p
    else:
        d = nm(FIX[name], p)
        print(f'check {name}: two routes to it differ by {d:.1f} NM', file=sys.stderr)
def fwd(start, legs):
    """legs from a placed fix: (magnetic track, NM, next fix)"""
    p = FIX[start]
    for trk, d, name in legs:
        p = go(p, trk, d); put(name, p); p = FIX[name]
def back(end, legs):
    """legs that END at a placed fix, given in flying order: (fix, track, NM) means fix -track/NM-> the next"""
    p = FIX[end]
    for name, trk, d in reversed(legs):
        p = go(p, trk + 180, d); put(name, p); p = FIX[name]

# ── final approach fixes, from the approach charts
put('ANBEM', go(THR['16'], 340, 7.9)); put('BELTA', go(FIX['ANBEM'], 339, 3.7))
put('MMLEF', go(THR['27'], 83, 3.8)); put('VISAS', go(FIX['MMLEF'], 82, 4.7))
put('BOSGI', go(THR['34'], 160, 4.0)); put('AKDEL', go(FIX['BOSGI'], 160, 5.0))
put('MMLWF', go(THR['09'], 263, 4.3)); put('GUPUG', go(FIX['MMLWF'], 263, 6.7))
put('OKMEL', go(THR['16'], 340, 5.5)); put('MATKU', go(THR['27'], 83, 3.8))
# ── arrival fixes, chained back from those
back('BELTA', [('ARBEY', 156, 10), ('TUNKA', 160, 8)])
back('BELTA', [('VALES', 245, 11), ('ANBEL', 245, 6), ('BUVIV', 245, 3), ('NEFER', 248, 7)])
back('VALES', [('BOYSE', 245, 16)])
back('NEFER', [('LIZZI', 259, 11), ('MAXAL0', 259, 12), ('HORUS', 259, 8), ('ENSEG', 260, 3)])
fwd('BELTA', [(224, 9, 'OPAVA'), (215, 3, 'UPKAN'), (173, 4, 'GUPUG')])
fwd('BELTA', [(159, 6, 'LAKEP'), (82, 5, 'BOBEL'), (82, 6, 'PAULA'), (172, 6, 'VISAS')])
fwd('BELTA', [(189, 8, 'OVNER'), (172, 7, 'RENER'), (169, 3, 'GOSKO'), (169, 4, 'LAVER'), (107, 3, 'OBGAL'), (70, 4, 'AKDEL')])
back('AKDEL', [('TEENA', 88, 10), ('MEMEG', 87, 4), ('LAVER', 107, 3), ('OBGAL', 70, 4)])
back('TEENA', [('WENDY', 70, 23)])
back('TEENA', [('NIXEN', 70, 10)])
fwd('TEENA', [(69, 16, 'KEELA'), (70, 8, 'PASCO'), (345, 9, 'JADEL'), (345, 4, 'KIKEX'), (345, 3, 'NEFER')])
fwd('KEELA', [(83, 4, 'NOMID'), (83, 7, 'ROCEL'), (352, 5, 'VISAS')])
fwd('TEENA', [(12, 5, 'RIPMO'), (12, 4, 'AVPIX'), (83, 3, 'GUPUG')])
back('AKDEL', [('OLTUR', 210, 6), ('VENVO', 210, 5), ('GOOLA', 246, 3), ('BOLTY', 250, 4)])
back('OLTUR', [('MAXAL', 210, 18)])
fwd('MAXAL', [(223, 11, 'HAYES'), (223, 6, 'DOREN'), (223, 6, 'VISAS')])
back('GOOLA', [('IBARU', 222, 15), ('VEPUD', 223, 7), ('AKSID', 223, 5)])
back('IBARU', [('LIZZI', 222, 11)])
fwd('LIZZI', [(225, 11, 'ATPER'), (225, 11, 'MAITE'), (251, 5, 'ENDUM'), (251, 6, 'VISAS')])
back('AKDEL', [('PORTS', 340, 3), ('ATOKU', 340, 6), ('ESLOK', 340, 3)])
fwd('PORTS', [(313, 14, 'KEVEK'), (313, 5, 'MISCH'), (281, 9, 'RIPMO'), (12, 4, 'AVPIX')])
back('PORTS', [('EKKAS', 273, 14)]); back('EKKAS', [('MILLA', 281, 34)])
back('PORTS', [('LATTA', 297, 10)]); back('LATTA', [('ONAGI', 297, 33)])
back('GOOLA', [('UPKID', 271, 5)]); back('UPKID', [('MICHM', 271, 4)])
back('MICHM', [('WAREN', 319, 12)])
fwd('MICHM', [(321, 8, 'MONTY'), (323, 11, 'SANDR'), (286, 3, 'AGTEV'), (286, 9, 'BELTA')])
fwd('SANDR', [(323, 4, 'LAGUG'), (323, 3, 'NEFER')])
fwd('TUNKA', [(188, 8, 'DABUX'), (202, 7, 'OPAVA')]); fwd('TUNKA', [(160, 5, 'LASOL'), (160, 3, 'BELTA')])
fwd('MONTY', [(297, 5, 'VISAS')])
# ── departure fixes, from the field
FIX['ARP'] = ARP
fwd('ARP', [(160, 3, 'HORSH')]); fwd('ARP', [(263, 8, 'ATNOL')]); fwd('ARP', [(340, 4, 'ROKDL')]); fwd('ARP', [(340, 6, 'OKMEL')])
fwd('ARP', [(160, 10, 'YARRA')]); fwd('ARP', [(263, 6, 'HOPLA')])
put('ALBAK', (ARP[0] - 4.15/60, ARP[1] - 5.55/60/math.cos(math.radians(ARP[0]))))          # "direct" after the right turn at HORSH
put('ISPEG', (FIX['HORSH'][0] + 0.4/60, FIX['HORSH'][1] - 11.1/60/math.cos(math.radians(ARP[0]))))
fwd('ALBAK', [(10, 11, 'CHIMU'), (25, 10, 'SALLY')]); fwd('ROKDL', [(14, 10, 'SALLY')])
fwd('ATNOL', [(332, 7, 'PARSI'), (42, 4, 'PEBTO'), (42, 3, 'PEART')])
fwd('SALLY', [(43, 28, 'DOSEL')]); fwd('SALLY', [(25, 27, 'NONIX')]); fwd('SALLY', [(11, 36, 'MNG')])
fwd('HOPLA', [(201, 6, 'DARLY'), (105, 7, 'STEVO'), (90, 41, 'CORRS')])
fwd('ROKDL', [(14, 7, 'POREM')]); put('GEDEN', (FIX['POREM'][0] - 9.4/60, FIX['POREM'][1] + 11.6/60/math.cos(math.radians(ARP[0]))))
fwd('GEDEN', [(175, 15, 'PEBAL'), (149, 34, 'SUNTI')])
fwd('ALBAK', [(317, 5, 'ABVOG'), (318, 61, 'KEPPA')])
fwd('ALBAK', [(284, 5, 'LILMI'), (284, 71, 'NEVIS')])
fwd('ALBAK', [(265, 5, 'VIDAR'), (265, 17, 'MARSH'), (253, 23, 'ESDIG')]); fwd('MARSH', [(265, 200, 'CRENA')])
del FIX['MAXAL0']

# ── STARs: per runway, [fix, altitude or None]; a chart's "at or below / between" is given as one workable level
def r(s): return [[p.split(':')[0], int(p.split(':')[1]) if ':' in p else None] for p in s.split()]
TO = {'09': 'BELTA:6000 OPAVA:5000 UPKAN:4000 GUPUG:3500', '34a': 'BOLTY:3000 AKDEL:2500', '16': 'NEFER:5000 BELTA:3000'}
STARS = {
    'ARBE7A': {'spoken': 'Arbey Seven Alpha', 'hold': 'ARBEY', 'rwy': {
        '09': r('ARBEY:8000 TUNKA:7000 DABUX:6000 OPAVA:5000 UPKAN:4000 GUPUG:3500'), '16': r('ARBEY:8000 TUNKA:6000 LASOL:4000 BELTA:3000'),
        '27': r('ARBEY:8000 TUNKA:8000 BELTA:7000 LAKEP:6000 BOBEL:5000 PAULA:4000 VISAS:2500'),
        '34': r('ARBEY:8000 TUNKA:8000 BELTA:7000 OVNER:6000 RENER:5000 GOSKO:4000 LAVER:3500 OBGAL:3000 AKDEL:2500')}},
    'BOYS8A': {'spoken': 'Boyse Eight Alpha', 'hold': 'BOYSE', 'props': True, 'rwy': {
        '09': r('BOYSE:10000 VALES:9000 ANBEL:8000 BUVIV:8000 NEFER:7000 BELTA:5000 OPAVA:5000 UPKAN:4000 GUPUG:3500'),
        '34': r('BOYSE:10000 MAXAL:9000 OLTUR:7000 VENVO:5000 GOOLA:4000 BOLTY:3000 AKDEL:2500'),
        '16': r('BOYSE:10000 VALES:9000 ANBEL:7000 BUVIV:6000 NEFER:5000 BELTA:3000'),
        '27': r('BOYSE:10000 MAXAL:9000 HAYES:7000 DOREN:4000 VISAS:2500')}},
    'LIZZ9A': {'spoken': 'Lizzi Nine Alpha', 'hold': 'LIZZI', 'rwy': {
        '09': r('LIZZI:10000 HORUS:9000 ENSEG:7000 NEFER:6000 BELTA:5000 OPAVA:5000 UPKAN:4000 GUPUG:3500'),
        '34': r('LIZZI:10000 IBARU:9000 VEPUD:7000 AKSID:5000 GOOLA:4000 BOLTY:3000 AKDEL:2500'),
        '16': r('LIZZI:10000 HORUS:9000 ENSEG:6000 NEFER:5000 BELTA:3000'),
        '27': r('LIZZI:10000 ATPER:9000 MAITE:6000 ENDUM:3000 VISAS:2500')}},
    'PORT7A': {'spoken': 'Ports Seven Alpha', 'hold': 'PORTS', 'rwy': {
        '09': r('EKKAS:9000 PORTS:9000 KEVEK:6000 MISCH:5000 RIPMO:4000 AVPIX:4000 GUPUG:3500'),
        '34': r('EKKAS:9000 PORTS:7000 ATOKU:5000 ESLOK:3000 AKDEL:2500')}},
    'WARE8A': {'spoken': 'Waren Eight Alpha', 'hold': 'WAREN', 'rwy': {
        '09': r('WAREN:10000 MICHM:9000 MONTY:8000 SANDR:7000 AGTEV:7000 BELTA:5000 OPAVA:5000 UPKAN:4000 GUPUG:3500'),
        '34': r('WAREN:10000 MICHM:7000 UPKID:5000 GOOLA:4000 BOLTY:3000 AKDEL:2500'),
        '16': r('WAREN:10000 MICHM:9000 MONTY:8000 SANDR:7000 LAGUG:6000 NEFER:5000 BELTA:3000'),
        '27': r('WAREN:10000 MICHM:5000 MONTY:3000 VISAS:2500')}},
    'WEND1A': {'spoken': 'Wendy One Alpha', 'hold': 'WENDY', 'rwy': {
        '09': r('WENDY:10000 NIXEN:9000 TEENA:6000 RIPMO:4000 AVPIX:4000 GUPUG:3500'),
        '34': r('WENDY:10000 TEENA:6000 MEMEG:5000 LAVER:4000 OBGAL:3000 AKDEL:2500'),
        '16': r('WENDY:10000 TEENA:9000 KEELA:7000 PASCO:6500 JADEL:6500 KIKEX:6000 NEFER:5000 BELTA:3000'),
        '27': r('WENDY:10000 TEENA:9000 KEELA:6000 NOMID:5000 ROCEL:4000 VISAS:2500')}},
}
# ── SIDs: fix lists by runway
SIDS = {
    'DOSEL1': {'spoken': 'Dosel One', 'exit': 'DOSEL', 'rwy': {'16': 'HORSH ALBAK CHIMU SALLY DOSEL', '27': 'ATNOL PARSI PEBTO PEART DOSEL', '34': 'ROKDL SALLY DOSEL'}},
    'NONIX3': {'spoken': 'Nonix Three', 'exit': 'NONIX', 'rwy': {'16': 'HORSH ALBAK CHIMU SALLY NONIX', '27': 'ATNOL PARSI PEBTO PEART NONIX', '34': 'ROKDL SALLY NONIX'}},
    'MNG3':   {'spoken': 'Mangalore Three', 'exit': 'MNG', 'rwy': {'16': 'HORSH ALBAK CHIMU SALLY MNG', '27': 'ATNOL PARSI PEBTO PEART MNG', '34': 'ROKDL SALLY MNG'}},
    'CORRS9': {'spoken': 'Corrs Nine', 'exit': 'CORRS', 'rwy': {'16': 'YARRA CORRS', '27': 'HOPLA DARLY STEVO CORRS', '34': 'ROKDL POREM GEDEN CORRS'}},
    'SUNTI3': {'spoken': 'Sunti Three', 'exit': 'SUNTI', 'rwy': {'16': 'YARRA SUNTI', '27': 'HOPLA DARLY SUNTI', '34': 'ROKDL POREM GEDEN PEBAL SUNTI'}},
    'KEPPA2': {'spoken': 'Keppa Two', 'exit': 'KEPPA', 'rwy': {'16': 'HORSH ALBAK ABVOG KEPPA', '27': 'ATNOL KEPPA', '34': 'OKMEL KEPPA'}},
    'NEVIS7': {'spoken': 'Nevis Seven', 'exit': 'NEVIS', 'rwy': {'16': 'HORSH ALBAK LILMI NEVIS', '27': 'ATNOL NEVIS', '34': 'OKMEL NEVIS'}},
    'ESDIG4': {'spoken': 'Esdig Four', 'exit': 'ESDIG', 'rwy': {'16': 'HORSH ALBAK VIDAR MARSH ESDIG', '27': 'HOPLA ESDIG', '34': 'HOPLA ESDIG'}},
}
for s in SIDS.values(): s['rwy'] = {k: v.split() for k, v in s['rwy'].items()}
for S in (STARS, SIDS):
    for name, s in S.items():
        for legs in s['rwy'].values():
            for p in legs: assert (p[0] if isinstance(p, list) else p) in FIX, (name, p)
json.dump({'fix': {k: [round(v[0], 5), round(v[1], 5)] for k, v in FIX.items()}, 'stars': STARS, 'sids': SIDS}, sys.stdout, separators=(',', ':'))
