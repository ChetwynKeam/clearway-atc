#!/usr/bin/env python3
"""Writes tools/lsgg/timetable.json (read by make_profile.py) from a day of Geneva's real boards.
Input: boards-2026-12-18.json, the whole day's scheduled arrivals and departures (local times; a Friday in the ski season).
Each arrival is paired with a later departure by the same airline (the same place first) within a turnaround that suits the
aircraft; an arrival left over stays, a departure left over has night-stopped. The boards don't give types: they come from the
airline and the flight number, so a flight is always the same type. The busiest hours are thinned to CAP movements an hour,
dropping whole turnarounds. The boards show little business aviation, so eight representative visits (BIZ) are added.
usage: python3 tools/lsgg/make_timetable.py"""
import json, os, random, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
CAP = 32                    # movements an hour on the one runway (the real peak on this day is about 36)
day = json.load(open(os.path.join(HERE, 'boards-2026-12-18.json')))
off = day['utcOffsetMin']
OP = {'LX': 'SWR', 'U2': 'EZY', 'DS': 'EZS', 'EC': 'EJU', 'AF': 'AFR', 'BA': 'BAW', 'A0': 'EFW', 'CJ': 'CFE', 'LH': 'DLH', 'EN': 'DLA', 'KL': 'KLM', 'IB': 'IBE', 'YW': 'ANE',
      'SK': 'SAS', 'OS': 'AUA', 'SN': 'BEL', 'TK': 'THY', 'PC': 'PGT', 'TP': 'TAP', 'UA': 'UAL', 'ET': 'ETH', 'LG': 'LGL', 'AY': 'FIN', 'SV': 'SVA', 'UX': 'AEA',
      'EI': 'EIN', 'AZ': 'ITY', 'LO': 'LOT', 'AT': 'RAM', 'EK': 'UAE', 'KU': 'KAC', 'TU': 'TAR', 'AC': 'ACA', 'MU': 'CES', 'QR': 'QTR', 'EY': 'ETD', 'CA': 'CCA',
      'XQ': 'SXS', 'JU': 'ASL', 'LY': 'ELY', 'ME': 'MEA', 'MK': 'MAU', 'QY': 'BCS', 'P8': 'SRN', 'IV': 'GPX', 'MS': 'MSR', 'AH': 'DAH', 'VY': 'VLG', 'A3': 'AEE'}
TYPE = {'SWR': ['BCS3', 'A320', 'BCS1', 'A20N', 'A21N', 'BCS3'], 'EZS': ['A320', 'A20N', 'A320'], 'EZY': ['A320', 'A319', 'A20N', 'A21N'], 'EJU': ['A320', 'A319', 'A320'],
        'AFR': ['BCS3', 'A320', 'A319', 'A321'], 'BAW': ['A320', 'A20N', 'A319', 'A21N'], 'EFW': ['A320', 'A321'], 'CFE': ['E190'], 'DLH': ['A320', 'A20N', 'A319'], 'DLA': ['E195'],
        'KLM': ['E190', 'E295', 'B738'], 'IBE': ['A320', 'A20N'], 'ANE': ['CRJ9'], 'SAS': ['A20N'], 'AUA': ['A320', 'E195'], 'BEL': ['A320', 'A319'], 'THY': ['A21N', 'A333', 'B38M'],
        'PGT': ['A20N', 'A21N'], 'TAP': ['A20N', 'A320'], 'UAL': ['B763', 'B788'], 'ETH': ['A359'], 'LGL': ['B738'], 'FIN': ['A320', 'A319'], 'SVA': ['B789'], 'AEA': ['B738'],
        'EIN': ['A320'], 'ITY': ['A20N', 'A320'], 'LOT': ['B38M', 'E195'], 'RAM': ['B738'], 'UAE': ['B77W'], 'KAC': ['A339'], 'TAR': ['A320'], 'ACA': ['A333'], 'CES': ['A359'],
        'QTR': ['A359'], 'ETD': ['B789'], 'CCA': ['A359'], 'SXS': ['B738'], 'ASL': ['A319'], 'ELY': ['B738'], 'MEA': ['A21N'], 'MAU': ['A359'], 'BCS': ['B752'], 'SRN': ['AT76'],
        'GPX': ['A320'], 'MSR': ['B738'], 'DAH': ['B738'], 'VLG': ['A320'], 'AEE': ['A20N']}
FIXED = {'SWR22': 'A333', 'SWR23': 'A333'}
WIDE = {'A333', 'A339', 'A359', 'B763', 'B77W', 'B788', 'B789'}
CARGO = {'BCS', 'SRN'}
# business aircraft and air ambulances flying under their operators' own three-letter codes, on the board that day
JETS = {'VJT': 'GLF6', 'UEE': 'C56X', 'PEA': 'C56X', 'ULC': 'C56X', 'DFC': 'C56X', 'EDC': 'C56X', 'RMB': 'C56X', 'EGT': 'C56X', 'DLV': 'C56X', 'MCK': 'C56X', 'FJO': 'GLF6',
        'GKY': 'GLF6', 'LXJ': 'GLF6'}
BIZ = [('NJE512', 'EGGW', '08:40', 'NJE513', 'LFMN', '10:20', 'C56X'), ('NJE437', 'LFPB', '09:25', 'NJE438', 'LFPB', '15:10', 'C56X'), ('NJE628', 'LSZH', '10:35', 'NJE629', 'EGLF', '12:05', 'C56X'),
       ('NJE741', 'EDDM', '12:15', 'NJE742', 'LEPA', '13:50', 'C56X'), ('NJE556', 'EGLF', '14:05', 'NJE557', 'EGGW', '16:25', 'C56X'), ('NJE483', 'LFMN', '15:45', 'NJE484', 'LIML', '17:05', 'C56X'),
       ('NJE695', 'LOWW', '17:20', 'NJE696', 'LFPB', '18:45', 'C56X'), (None, None, None, 'NJE415', 'LIRF', '07:50', 'C56X')]
PLACE = {'Brindisi': 'LIBR', 'Lille': 'LFQQ', 'Annecy': 'LFLP', 'Farnborough': 'EGLF', 'Giza': 'HESX', 'Orleans': 'LFOZ', **json.load(open(os.path.join(HERE, 'places.json')))}
mins = lambda t: int(t[:2])*60 + int(t[3:])

def icao(op, num, place):
    if place == 'London': return {'BAW': 'EGLL', 'SWR': 'EGLL', 'CFE': 'EGLC', 'EFW': 'EGKK'}.get(op) or ['EGKK', 'EGKK', 'EGGW', 'EGKK', 'EGSS'][num//2 % 5]
    if op == 'EZS' or op == 'EZY' or op == 'EJU':
        if place == 'Milan': return 'LIMC'
    if op == 'UAL' and place == 'New York': return 'KEWR'
    if op == 'PGT': return 'LTFJ'
    return PLACE[place]

rows = {'arr': [], 'dep': []}; skipped = []
for k in rows:
    seen = set()
    for r in sorted(day[k], key=lambda r: r['sched'], reverse=k == 'dep'):       # (a departure listed twice: the later is this day's own)
        m = re.match(r'^([A-Z]{3}|[A-Z0-9]{2})(\d+)[A-Z]?$', r['flight'])
        op = m and (OP.get(m[1]) or (m[1] if m[1] in JETS else None))
        if not op or r['flight'] in seen or m[2] == '9999' or int(m[2]) == 0: skipped.append(r['flight']); continue
        seen.add(r['flight']); num = int(m[2]); cs = op + str(num)
        t = JETS.get(op) or FIXED.get(cs) or TYPE[op][num//2 % len(TYPE[op])]
        rows[k].append({'op': op, 'num': num, 'place': r['place'], 't': mins(r['sched']), 'cs': cs, 'type': t})
    rows[k].sort(key=lambda r: r['t'])
def win(r):
    if r['op'] in CARGO: return 60, 960, 870
    if r['op'] in JETS: return 45, 400, 90
    return (60, 330, 110) if r['type'] in WIDE else (30, 170, 50)
used = set(); units = []
for a in rows['arr']:
    lo, hi, ideal = win(a)
    c = [d for d in rows['dep'] if id(d) not in used and d['op'] == a['op'] and lo <= d['t'] - a['t'] <= hi and (d['type'] in WIDE) == (a['type'] in WIDE)]
    d = min(c, key=lambda d: (d['place'] != a['place'], abs(d['t'] - a['t'] - ideal))) if c else None
    if d: used.add(id(d))
    units.append((a, d))
units += [(None, d) for d in rows['dep'] if id(d) not in used]
# no callsign twice in the day (some operators use one for both legs)
taken = set()
def uniq(r):
    n = r['num']
    while r['op'] + str(n) in taken: n += 1
    taken.add(r['op'] + str(n)); return r['op'] + str(n)
random.seed(1218); random.shuffle(units); units.sort(key=lambda u: not ((u[0] or u[1])['type'] in WIDE))   # the long-haul flights are always kept
count, keep = {}, []
for a, d in units:
    hrs = [r['t']//60 for r in (a, d) if r]
    if any(count.get(h, 0) >= CAP for h in hrs): continue
    for h in hrs: count[h] = count.get(h, 0) + 1
    t = (a or d)['type']; num = (a or d)['num']
    keep.append([uniq(a) if a else None, icao(a['op'], num, a['place']) if a else None, a['t'] if a else None,
                 uniq(d) if d else None, icao(d['op'], num, d['place']) if d else None, d['t'] if d else None, t])
for r in BIZ: keep.append([r[0], r[1], mins(r[2]) if r[2] else None, r[3], r[4], mins(r[5]), r[6]])
keep.sort(key=lambda r: r[2] if r[2] is not None else r[5])
z = lambda t: None if t is None else '%02d:%02d' % (((t - off) % 1440)//60, (t - off) % 60)
out = [[a, o, z(ta), d, dd, z(td), t, '1234567', None] for a, o, ta, d, dd, td, t in keep]
json.dump(out, open(os.path.join(HERE, 'timetable.json'), 'w'), separators=(',', ':'))
print(len(units), 'turnarounds,', len(keep), 'kept (with', len(BIZ), 'business);', sum((r[0] is not None) + (r[3] is not None) for r in keep), 'movements; by local hour', sorted(count.items()), '; not used:', skipped, file=sys.stderr)
