"""Build the TIMETABLE rows of src/airports/egpd.js from Aberdeen's real boards (avionio.com, tools/egpd/boards.json): Tuesday
29 December 2026, times UTC (= local in winter). Loganair is based at Aberdeen: its aircraft go out again anywhere; every
other airline turns back to where it came from. An arrival with no departure left night-stops; a departure with no arrival
before it night-stopped. Aircraft types are the airline's usual ones on the route (the boards don't give them).
Row: [arrival, from, arrival UTC, departure, to, departure UTC, type, days, stand]. Usage: make_timetable.py > rows.js"""
import json, os, re, sys
ICAO = {'U2': 'EZY', 'FR': 'RYR', 'BY': 'TOM', 'BA': 'BAW', 'KL': 'KLM', 'EA': 'EIN', 'LM': 'LOG', 'WF': 'WIF', 'W6': 'WZZ', 'D0': 'DHK', 'IS': 'PNX'}
TYPE = {'EZY': ['A320', 'A20N', 'A319'], 'RYR': ['B738'], 'TOM': ['B38M'], 'BAW': ['A320', 'A319', 'A20N'], 'KLM': ['E190', 'E195', 'E295'], 'EIN': ['AT76'],
        'LOG': ['AT76', 'AT46'], 'WIF': ['DH8D'], 'WZZ': ['A21N'], 'DHK': ['B738'], 'PNX': ['JS32'], 'GMA': ['BE20']}
PLACE = {'Dublin': 'EIDW', 'Stavanger': 'ENZV', 'Tenerife': 'GCTS', 'Shetland Islands': 'EGPB', 'Amsterdam': 'EHAM', 'Manchester': 'EGCC', 'Kirkwall': 'EGPA',
         'Bergen': 'ENBR', 'Gdansk': 'EPGD', 'Krakow/Balice': 'EPKK', 'Wick': 'EGPC', 'Norwich': 'EGSH', 'Birmingham': 'EGBB', 'Nottingham': 'EGNX'}
LON = {'BAW': 'EGLL', 'EZY': 'EGKK', 'U2615': 'EGGW', 'U2616': 'EGGW', 'U2617': 'EGGW', 'U2618': 'EGGW'}
D = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'boards.json')))['days']['2026-12-29']
hm = lambda s: int(s[:2])*60 + int(s[3:])
def conv(r):
    if r['flight'].startswith('GMA'): al, n = 'GMA', r['flight'][3:]
    else:
        m = re.match(r'([A-Z0-9]{2})(\d+)$', r['flight']); al, n = ICAO.get(m[1]), m[2]
        if not al: return None                                   # a codeshare of one already listed
    p = LON.get(r['flight']) or LON.get(al) if r['place'] == 'London' else PLACE[r['place']]
    if al == 'EZY' and r['flight'] in LON: p = LON[r['flight']]
    return dict(cs=al + n, al=al, p=p, tm=hm(r['sched']), t=TYPE[al][int(n)//2 % len(TYPE[al])])
def uniq(L):
    out = {}
    for x in filter(None, map(conv, L)): out.setdefault(x['cs'], x)
    return sorted(out.values(), key=lambda x: x['tm'])
arr, dep = uniq(D['arr']), uniq(D['dep']); used, rows = set(), []
for a in arr:
    c = [x for x in dep if x['cs'] not in used and x['al'] == a['al'] and (x['p'] == a['p'] or a['al'] == 'LOG') and 20 <= x['tm'] - a['tm'] <= (150 if a['al'] == 'LOG' else 760)]
    x = min(c, key=lambda x: x['tm'] - (0 if x['p'] == a['p'] else -15)) if c else None
    hh = lambda m: '%02d:%02d' % (m//60, m % 60)
    if x: used.add(x['cs'])
    cs = a['cs'] if a['cs'] != (x or {}).get('cs') else a['cs'] + 'A'
    rows.append([cs, a['p'], hh(a['tm'])] + ([x['cs'], x['p'], hh(x['tm'])] if x else [None]*3) + [a['t'], '1234567', None])
for x in dep:
    if x['cs'] not in used: rows.append([None]*3 + [x['cs'], x['p'], '%02d:%02d' % (x['tm']//60, x['tm'] % 60), x['t'], '1234567', None])
rows.sort(key=lambda r: hm(r[2] or r[5]))
print(',\n'.join('    ' + json.dumps(r).replace('"', "'").replace('None', 'null') for r in rows))
print(len(rows), 'rows,', sum(1 for r in rows if r[0]), 'arrivals,', sum(1 for r in rows if r[3]), 'departures', file=sys.stderr)
