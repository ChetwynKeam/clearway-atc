"""Build the traffic of src/airports/lppt.js from Lisbon's real boards (avionio.com, tools/lppt/boards.json): one day joined from two halves,
1 January 2027 before 11:30 and 31 December 2026 after it (the boards keep about a day, and show little of the evening ahead). Lisbon keeps
UTC in winter. TAP's aircraft are based here and go out again anywhere their type goes; the other airlines turn back to where they came from.
An arrival with no departure left night-stops; a departure with no arrival before it night-stopped. The boards give no aircraft types: these
are each airline's usual ones on the route.
Row: [arrival, from, arrival UTC, departure, to, departure UTC, type, days, stand]. Usage: make_timetable.py > rows.js"""
import json, os, re, sys
ICAO = dict(TP='TAP', FR='RYR', EC='EJU', U2='EZY', VY='VLG', S4='RZO', IB='IBE', BA='BAW', AF='AFR', LX='SWR', TO='TVF', UX='AEA', LA='TAM', EK='UAE', KL='KLM', TK='THY', EW='EWG', VJ='VJC', HV='TRA', LH='DLH', W6='WZZ', W4='WMT', UA='UAL', WT='SWT', SN='BEL', QR='QTR',
            AT='RAM', A3='AEE', DL='DAL', DS='EZS', AD='AZU', BT='BTI', VR='TCV', AY='FIN', PC='PGT', AH='DAH', LY='ELY', YW='ANE', JU='ASL', TS='TSC', EY='ETD', AA='AAL', AC='ACA', EI='EIN', LG='LGL', LO='LOT', QS='TVS', D8='NSZ', DY='NOZ', JJ='TAM', SK='SAS', KE='KAL', G3='GLO', JD='CBJ')
ICAO.pop('VJ')
TYPE = dict(RYR=['B738', 'B38M'], EJU=['A320', 'A20N', 'A21N'], EZY=['A320', 'A20N', 'A319'], EZS=['A320', 'A20N'], VLG=['A320', 'A20N'], RZO=['A20N', 'A21N'], IBE=['A320', 'A20N'], BAW=['A320', 'A20N', 'A21N'], AFR=['A320', 'BCS3', 'A321'], SWR=['A320', 'BCS3', 'A20N'], TVF=['B738', 'A20N'],
            AEA=['B738', 'E195'], TAM=['B77W', 'B789'], UAE=['B77W'], KLM=['B738', 'A21N', 'E295'], THY=['A321', 'B38M', 'A333'], EWG=['A320', 'A319'], TRA=['A21N', 'B738'], DLH=['A321', 'A20N'], WZZ=['A21N'], WMT=['A21N'], UAL=['B763', 'B772', 'B789'], SWT=['AT76'], BEL=['A320', 'A20N'], QTR=['B788', 'A359'],
            RAM=['B738', 'E190'], AEE=['A20N'], DAL=['B763', 'A339'], AZU=['A339'], BTI=['BCS3'], TCV=['B738'], FIN=['A321', 'A320'], PGT=['A21N'], DAH=['B738'], ELY=['B739'], ANE=['CRJX'], ASL=['A320'], TSC=['A21N', 'A332'], ETD=['B789'], AAL=['B789', 'B772'], ACA=['B789', 'A333'], EIN=['A320', 'A20N'],
            LGL=['B738', 'DH8D'], LOT=['B38M'], TVS=['B738'], NSZ=['B738'], NOZ=['B738'], SAS=['A20N'], KAL=['B789'], GLO=['B38M'], CBJ=['A332'])
PLACE = {'Abu Dhabi': 'OMAA', 'Accra': 'DGAA', 'Algiers': 'DAAG', 'Amsterdam': 'EHAM', 'Ancona': 'LIPY', 'Ankara': 'LTAC', 'Antalya': 'LTAI', 'Athens': 'LGAV', 'Banjul': 'GBYD', 'Barcelona': 'LEBL', 'Basel/Mulhouse': 'LFSB', 'Belem': 'SBBE', 'Belgrade': 'LYBE',
         'Belo Horizonte': 'SBCF', 'Berlin': 'EDDB', 'Bilbao': 'LEBB', 'Bissau': 'GGOV', 'Bologna': 'LIPE', 'Boston': 'KBOS', 'Brasilia': 'SBBR', 'Bristol': 'EGGD', 'Brussels': 'EBBR', 'Bucharest': 'LROP', 'Budapest': 'LHBP', 'Casablanca': 'GMMN', 'Chicago': 'KORD', 'Cologne/Bonn': 'EDDK',
         'Copenhagen': 'EKCH', 'Curitiba': 'SBCT', 'Dakar': 'GOBD', 'Doha': 'OTHH', 'Dubai': 'OMDB', 'Dublin': 'EIDW', 'Duesseldorf': 'EDDL', 'Edinburgh': 'EGPH', 'Eindhoven': 'EHEH', 'Faro': 'LPFR', 'Florence': 'LIRQ', 'Florianopolis': 'SBFL', 'Fortaleza': 'SBFZ', 'Frankfurt': 'EDDF', 'Funchal': 'LPMA',
         'Geneva': 'LSGG', 'Gran Canaria': 'GCLP', 'Hamburg': 'EDDH', 'Hangzhou': 'ZSHC', 'Helsinki': 'EFHK', 'Horta': 'LPHR', 'Istanbul': 'LTFM', 'Krakow/Balice': 'EPKK', 'London': 'EGLL', 'Los Angeles': 'KLAX', 'Luxembourg': 'ELLX', 'Lyon': 'LFLL', 'Madrid': 'LEMD', 'Malaga': 'LEMG', 'Malta': 'LMML',
         'Manchester': 'EGCC', 'Marrakech': 'GMMX', 'Marseille': 'LFML', 'Miami': 'KMIA', 'Milan': 'LIMC', 'Montreal': 'CYUL', 'Munich': 'EDDM', 'Nantes': 'LFRS', 'Naples': 'LIRN', 'Natal': 'SBSG', 'New York': 'KEWR', 'Nice': 'LFMN', 'Orlando': 'KMCO', 'Oslo': 'ENGM', 'Paris': 'LFPO', 'Philadelphia': 'KPHL',
         'Ponta Delgada': 'LPPD', 'Porto': 'LPPR', 'Porto Alegre': 'SBPA', 'Porto Santo': 'LPPS', 'Prague': 'LKPR', 'Praia': 'GVNP', 'Recife': 'SBRF', 'Riga': 'EVRA', 'Rio de Janeiro': 'SBGL', 'Rome': 'LIRF', 'Rotterdam': 'EHRD', 'Sal Island': 'GVAC', 'Salvador': 'SBSV', 'San Francisco': 'KSFO',
         'Santa Maria Island': 'LPAZ', 'Sao Luis': 'SBSL', 'Sao Paulo': 'SBGR', 'Sao Vicente Island': 'GVSV', 'Seoul': 'RKSI', 'Sevilla': 'LEZL', 'Stockholm': 'ESSA', 'Stuttgart': 'EDDS', 'Tel Aviv-Yafo': 'LLBG', 'Tenerife': 'GCXO', 'Terceira Island': 'LPLA', 'Toronto': 'CYYZ', 'Toulouse': 'LFBO',
         'Valencia': 'LEVC', 'Venice': 'LIPZ', 'Vienna': 'LOWW', 'Warsaw': 'EPWA', 'Washington': 'KIAD', 'Zurich': 'LSZH'}
# which of a city's airports each airline uses (the boards name the city only)
CITY = {('EGLL', 'RYR'): 'EGSS', ('EGLL', 'EJU'): 'EGKK', ('EGLL', 'EZY'): 'EGKK', ('EGLL', 'WZZ'): 'EGGW', ('LFPO', 'AFR'): 'LFPG', ('LFPO', 'EJU'): 'LFPG', ('LFPO', 'RYR'): 'LFOB', ('LIMC', 'RYR'): 'LIME', ('LIRF', 'RYR'): 'LIRA', ('EBBR', 'RYR'): 'EBCI', ('KEWR', 'DAL'): 'KJFK', ('KEWR', 'RZO'): 'KJFK'}
# TAP: A330neos and A321LRs over the Atlantic and to Africa, Embraers on the short thin routes, the A320 family on the rest
LONG = re.compile('^(S|K|C|D[GN]|F|G[BGOV])'); THIN = {'LEMG', 'LEZL', 'LEVC', 'LEBB', 'LFLL', 'LFML', 'LFBO', 'LFRS', 'LIRQ', 'LIPE', 'LFMN', 'GMMX', 'GMMN', 'LPFR', 'LPPR', 'ELLX'}
def tap(p, n):
    if LONG.match(p): return ['A339', 'A339', 'A21N'][n//2 % 3] if p[0] in 'SKC' else ['A21N', 'A20N', 'A339'][n//2 % 3]
    return ['E195', 'E190'][n//2 % 2] if p in THIN else ['A20N', 'A21N', 'A320', 'A319', 'A321', 'A20N'][n//2 % 6]
D = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'boards.json')))['days']; CUT = 11*60 + 30
hm = lambda s: int(s[:2])*60 + int(s[3:]); fmt = lambda m: '%02d:%02d' % (m % 1440//60, m % 60)
skipped = set()
def conv(r):
    m = re.match(r'([A-Z0-9]{2})(\d+)$', r['flight']); al = m and ICAO.get(m[1])
    if not al or r['place'] not in PLACE: skipped.add(r['flight'] + ' ' + r['place']); return None
    p, n = PLACE[r['place']], int(m[2]); p = CITY.get((p, al), p)
    return dict(cs=al + str(n), al=al, p=p, tm=hm(r['sched']), t=tap(p, n) if al == 'TAP' else TYPE[al][n//2 % len(TYPE[al])])
def board(k):
    out = {}
    for day, keep in (('2027-01-01', lambda t: t < CUT), ('2026-12-31', lambda t: t >= CUT)):
        for r in D[day][k]:
            x = conv(r)
            if x and keep(x['tm']): out.setdefault(x['cs'], x)
    return sorted(out.values(), key=lambda x: x['tm'])
arr, dep = board('arr'), board('dep'); used, rows = set(), []
WIDE = {'A339', 'A332', 'A333', 'A359', 'B77W', 'B772', 'B763', 'B788', 'B789'}; grp = lambda t: 'w' if t in WIDE else 'e' if t in ('E190', 'E195') else 'n'
for a in arr:
    based = a['al'] == 'TAP'; w = grp(a['t']) == 'w'
    c = [x for x in dep if x['cs'] not in used and x['al'] == a['al'] and (grp(x['t']) == grp(a['t']) if based else x['p'] == a['p']) and (75 if w else 35) <= x['tm'] - a['tm'] <= ((300 if w else 180) if based else 600)]
    x = min(c, key=lambda x: x['tm']) if c else None
    if x: used.add(x['cs'])
    rows.append([a['cs'], a['p'], fmt(a['tm'])] + ([x['cs'], x['p'], fmt(x['tm'])] if x else [None]*3) + [a['t'], '1234567', None])
rows += [[None]*3 + [x['cs'], x['p'], fmt(x['tm']), x['t'], '1234567', None] for x in dep if x['cs'] not in used]
rows.sort(key=lambda r: hm(r[2] or r[5]))
q = lambda r: '    ' + json.dumps(r).replace('"', "'").replace('None', 'null')
print('  const TIMETABLE = [\n' + ',\n'.join(q(r) for r in rows) + '\n  ];')
print(len(rows), 'rows,', sum(1 for r in rows if r[0]), 'arrivals,', sum(1 for r in rows if r[3]), 'departures,', sum(1 for r in rows if r[0] and r[3]), 'turned round; not used:', sorted(skipped), file=sys.stderr)
