"""Build the traffic of src/airports/lfmn.js from Nice's real boards (avionio.com, tools/lfmn/boards.json): Thursday 31 December 2026,
local times (CET), written out in UTC. easyJet Europe, Transavia and Air Corsica have aircraft based at Nice, which go out again
anywhere; every other airline turns back to where it came from. An arrival with no departure left night-stops; a departure with no
arrival before it night-stopped. The boards give no aircraft types: these are each airline's usual ones on the route.
The Monaco helicopters (Blade W2, Heli Securite HS, Monacair YO) are on the same boards and go to a table of their own.
Row: [arrival, from, arrival UTC, departure, to, departure UTC, type, days, stand]. Usage: make_timetable.py > rows.js"""
import json, os, re, sys
ICAO = {'U2': 'EZY', 'EC': 'EJU', 'DS': 'EZS', 'FR': 'RYR', 'BA': 'BAW', 'KL': 'KLM', 'AF': 'AFR', 'XK': 'CCM', 'TO': 'TVF', 'W6': 'WZZ', 'W4': 'WMT', 'LX': 'SWR', 'AZ': 'ITY',
        'BJ': 'LBT', 'TP': 'TAP', 'TK': 'THY', 'YW': 'ANE', 'SN': 'BEL', 'TU': 'TAR', 'LH': 'DLH', 'VY': 'VLG', 'AH': 'DAH', 'AY': 'FIN', 'SK': 'SAS', 'A5': 'HOP', 'LG': 'LGL',
        'EK': 'UAE', 'QR': 'QTR', 'D8': 'NSZ', 'JU': 'ASL', 'VJ': 'VJT'}
TYPE = {'EZY': ['A320', 'A20N', 'A319'], 'EJU': ['A320', 'A20N', 'A319', 'A320'], 'EZS': ['A320'], 'RYR': ['B738'], 'BAW': ['A320', 'A20N', 'A319'], 'KLM': ['B738', 'E190'], 'AFR': ['A320', 'BCS3', 'A321', 'BCS3'],
        'CCM': ['AT76', 'A320'], 'TVF': ['B738', 'A20N'], 'WZZ': ['A21N'], 'WMT': ['A21N'], 'SWR': ['BCS3', 'A320'], 'ITY': ['A320', 'BCS1'], 'LBT': ['A320'], 'TAP': ['A20N', 'A21N'], 'THY': ['A21N', 'B38M'],
        'ANE': ['CRJX'], 'BEL': ['A320', 'A319'], 'TAR': ['A320'], 'DLH': ['A20N', 'A320'], 'VLG': ['A320'], 'DAH': ['B738'], 'FIN': ['A321'], 'SAS': ['A20N'], 'HOP': ['E190'], 'LGL': ['DH8D'],
        'UAE': ['B77W'], 'QTR': ['B788'], 'NSZ': ['B738'], 'ASL': ['A319'], 'VJT': ['GLF6']}
PLACE = {'Paris': 'LFPG', 'London': 'EGLL', 'Rome': 'LIRF', 'Geneva': 'LSGG', 'Zurich': 'LSZH', 'Bastia': 'LFKB', 'Lisbon': 'LPPT', 'Brussels': 'EBBR', 'Amsterdam': 'EHAM', 'Ajaccio': 'LFKJ', 'Tunis': 'DTTA',
         'Bordeaux': 'LFBD', 'Nantes': 'LFRS', 'Lille': 'LFQQ', 'Istanbul': 'LTFM', 'Madrid': 'LEMD', 'Monastir': 'DTMB', 'Barcelona': 'LEBL', 'Belgrade': 'LYBE', 'Helsinki': 'EFHK', 'Venice': 'LIPZ',
         'Dublin': 'EIDW', 'Warsaw': 'EPWA', 'Prague': 'LKPR', 'Naples': 'LIRN', 'Basel/Mulhouse': 'LFSB', 'Rennes': 'LFRN', 'Vilnius': 'EYVI', 'Berlin': 'EDDB', 'Strasbourg': 'LFST', 'Budapest': 'LHBP',
         'Constantine': 'DABC', 'Copenhagen': 'EKCH', 'Toulouse': 'LFBO', 'Lyon': 'LFLL', 'Luxembourg': 'ELLX', 'Porto': 'LPPR', 'Malaga': 'LEMG', 'Dubai': 'OMDB', 'Munich': 'EDDM', 'Marrakech': 'GMMX',
         'Doha': 'OTHH', 'Manchester': 'EGCC', 'Algiers': 'DAAG', 'Calvi': 'LFKC', 'Figari': 'LFKF', 'Frankfurt': 'EDDF', 'Stockholm': 'ESSA', 'Bucharest': 'LROP', 'Tel Aviv-Yafo': 'LLBG', 'Dakar': 'GOBD'}
# "Paris" and "London" are one place on the boards: which airport each airline uses
CITY = {('Paris', 'EJU'): 'LFPG', ('Paris', 'EZY'): 'LFPG', ('Paris', 'TVF'): 'LFPO', ('Paris', 'AFR'): 'LFPG', ('London', 'EZY'): 'EGKK', ('London', 'EJU'): 'EGKK', ('London', 'BAW'): 'EGLL'}
AIRC = {'LFKB': 'AT76', 'LFKJ': 'AT76', 'LFKC': 'AT76', 'LFKF': 'AT76'}
BASED = {'EJU', 'TVF', 'EZY', 'CCM', 'EZS'}
D = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'boards.json')))['days']['2026-12-31']
hm = lambda s: int(s[:2])*60 + int(s[3:])
utc = lambda m: '%02d:%02d' % ((m - 60) % 1440//60, (m - 60) % 60)
skipped = set()
def conv(r):
    m = re.match(r'(VJT|[A-Z0-9]{2})(\d+)$', r['flight']); al = m and ICAO.get(m[1][:2] if m[1] != 'VJT' else 'VJ')
    if r['place'] == 'Monaco': return None
    if not al or r['place'] not in PLACE: skipped.add(r['flight'] + ' ' + r['place']); return None
    p = CITY.get((r['place'], al), PLACE[r['place']]); n = int(m[2])
    return dict(cs=al + str(n), al=al, p=p, tm=hm(r['sched']), t=AIRC.get(p) if al == 'CCM' else TYPE[al][n//2 % len(TYPE[al])])
def uniq(L):
    out = {}
    for x in filter(None, map(conv, L)): out.setdefault(x['cs'], x)
    return sorted(out.values(), key=lambda x: x['tm'])
arr, dep = uniq(D['arr']), uniq(D['dep']); used, rows = set(), []
for a in arr:
    c = [x for x in dep if x['cs'] not in used and x['al'] == a['al'] and (x['p'] == a['p'] or a['al'] in BASED) and 25 <= x['tm'] - a['tm'] <= (120 if a['al'] in BASED else 400)]
    x = min(c, key=lambda x: x['tm'] - (25 if x['p'] == a['p'] else 0)) if c else None
    if x: used.add(x['cs'])
    cs = a['cs'] if a['cs'] != (x or {}).get('cs') else a['cs'] + 'A'
    rows.append([cs, a['p'], utc(a['tm'])] + ([x['cs'], x['p'], utc(x['tm'])] if x else [None]*3) + [a['t'], '1234567', None])
rows += [[None]*3 + [x['cs'], x['p'], utc(x['tm']), x['t'], '1234567', None] for x in dep if x['cs'] not in used]
rows.sort(key=lambda r: hm(r[2] or r[5]))
q = lambda r: '    ' + json.dumps(r).replace('"', "'").replace('None', 'null')
print('  const TIMETABLE = [\n' + ',\n'.join(q(r) for r in rows) + '\n  ];')
H = {'W2': 'BLE', 'HS': 'HSU', 'YO': 'MCM'}
h = sorted(([k, H[r['flight'][:2]] + r['flight'][2:], r['sched']] for k, L in (('IN', D['arr']), ('OUT', D['dep'])) for r in L if r['place'] == 'Monaco'), key=lambda x: x[2])
print('  const SHUTTLE = [\n    ' + ',\n    '.join(', '.join(json.dumps(x).replace('"', "'") for x in h[i:i+6]) for i in range(0, len(h), 6)) + '\n  ];')
print(len(rows), 'rows,', sum(1 for r in rows if r[0]), 'arrivals,', sum(1 for r in rows if r[3]), 'departures,', len(h), 'helicopters; not used:', sorted(skipped), file=sys.stderr)
