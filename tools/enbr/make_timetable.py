"""Build the traffic of src/airports/enbr.js from Bergen's real boards (avionio.com, tools/enbr/boards.json): Wednesday 30 December
2026, local times (CET), written out in UTC. Wideroe, SAS and Norwegian have aircraft based at Bergen, which go out again anywhere;
every other airline turns back to where it came from. An arrival with no departure left night-stops; a departure with no arrival
before it night-stopped. The boards give no aircraft types: these are each airline's usual ones on the route.
Row: [arrival, from, arrival UTC, departure, to, departure UTC, type, days, stand]. Usage: make_timetable.py > rows.js"""
import json, os, re, sys
ICAO = {'SK': 'SAS', 'WF': 'WIF', 'DY': 'NOZ', 'KL': 'KLM', 'AY': 'FIN', 'W6': 'WZZ', 'LH': 'DLH', 'QY': 'BCS'}
TYPE = {'SAS': ['A20N', 'CRJ9', 'E195'], 'NOZ': ['B738', 'B738', 'B38M'], 'KLM': ['E295', 'B738', 'E190'], 'FIN': ['E190'], 'WZZ': ['A21N'], 'DLH': ['A319', 'A20N'], 'BCS': ['B738']}
PLACE = {'Copenhagen': 'EKCH', 'Floro': 'ENFL', 'Stavanger': 'ENZV', 'Sogndal': 'ENSG', 'Gdansk': 'EPGD', 'Oslo': 'ENGM', 'Alesund': 'ENAL', 'Haugesund': 'ENHD', 'Stockholm': 'ESSA', 'Kristiansand': 'ENCN',
         'Kristiansund': 'ENKB', 'Amsterdam': 'EHAM', 'Tromso': 'ENTC', 'Trondheim': 'ENVA', 'Aberdeen': 'EGPD', 'Frankfurt': 'EDDF', 'Molde': 'ENML', 'Orsta/Volda': 'ENOV', 'Budapest': 'LHBP', 'London': 'EGKK',
         'Bodo': 'ENBO', 'Alicante': 'LEAL', 'Gran Canaria': 'GCLP'}
# Wideroe: Dash 8-100s to the short runways, the E2 on the long routes, the Q400 on the rest
WF = {'ENFL': 'DH8A', 'ENSG': 'DH8A', 'ENOV': 'DH8A', 'ENTC': 'E290', 'ENBO': 'E290', 'ENHD': 'DH8C', 'ENKB': 'DH8C'}
BASED = {'WIF', 'SAS', 'NOZ'}
D = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'boards.json')))['days']['2026-12-30']
hm = lambda s: int(s[:2])*60 + int(s[3:])
utc = lambda m: '%02d:%02d' % ((m - 60) % 1440//60, (m - 60) % 60)
skipped = set()
def conv(r):
    m = re.match(r'([A-Z0-9]{2})(\d+)$', r['flight']); al = m and ICAO.get(m[1])
    if not al or r['place'] not in PLACE: skipped.add(r['flight'] + ' ' + r['place']); return None
    p, n = PLACE[r['place']], int(m[2])
    return dict(cs=al + str(n), al=al, p=p, tm=hm(r['sched']), t=WF.get(p, 'DH8D') if al == 'WIF' else 'B738' if p in ('LEAL', 'GCLP', 'EGKK') else TYPE[al][n//2 % len(TYPE[al])])
def uniq(L):
    out = {}
    for x in filter(None, map(conv, L)): out.setdefault(x['cs'], x)
    return sorted(out.values(), key=lambda x: x['tm'])
arr, dep = uniq(D['arr']), uniq(D['dep']); used, rows = set(), []
# a based aircraft goes out again on a flight its type flies
fits = lambda a, x: a['t'] == x['t'] if a['al'] == 'WIF' else a['al'] in BASED or x['p'] == a['p']
for a in arr:
    if a['tm'] < 180: a['tm'] += 1440
arr.sort(key=lambda x: x['tm'])
for a in arr:
    c = [x for x in dep if x['cs'] not in used and x['al'] == a['al'] and fits(a, x) and 25 <= x['tm'] - a['tm'] <= (150 if a['al'] in BASED else 600)]
    x = min(c, key=lambda x: x['tm'] - (25 if x['p'] == a['p'] else 0)) if c else None
    if x: used.add(x['cs'])
    rows.append([a['cs'], a['p'], utc(a['tm'])] + ([x['cs'], x['p'], utc(x['tm'])] if x else [None]*3) + [a['t'], '1234567', None])
rows += [[None]*3 + [x['cs'], x['p'], utc(x['tm']), x['t'], '1234567', None] for x in dep if x['cs'] not in used]
rows.sort(key=lambda r: hm(r[2] or r[5]))
q = lambda r: '    ' + json.dumps(r).replace('"', "'").replace('None', 'null')
print('  const TIMETABLE = [\n' + ',\n'.join(q(r) for r in rows) + '\n  ];')
print(len(rows), 'rows,', sum(1 for r in rows if r[0]), 'arrivals,', sum(1 for r in rows if r[3]), 'departures,', sum(1 for r in rows if r[0] and r[3]), 'turned round; not used:', sorted(skipped), file=sys.stderr)
