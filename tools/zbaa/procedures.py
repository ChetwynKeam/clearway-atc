#!/usr/bin/env python3
# The arrivals and departures as the route tables of the Jeppesen ZBAA/PEK 10-2 and 10-3 charts print them, typed from
# the tables -> tools/zbaa/proc.json. A level is the one the fix is crossed at, in feet (the upper limit of a window).
# The named entry and exit points are not measured off the drawings (their symbol sits apart from its label): each is
# worked from the track (magnetic, 8° West) and distance the chart prints to or from a measured fix.
# usage: python3 tools/zbaa/procedures.py      (reads and writes tools/zbaa/fixes.json)
import json, math
F = json.load(open('tools/zbaa/fixes.json'))
def go(a, mag, nm):
    t = math.radians(mag - 8)
    return [round(F[a][0] + nm*math.cos(t)/60, 5), round(F[a][1] + nm*math.sin(t)/60/math.cos(math.radians(40)), 5)]
def back(a, mag, nm): return go(a, mag + 180, nm)
for n, p in {'AVBOX': back('AA146', 66, 44), 'DUGEB': back('AA126', 48, 29), 'DUMAP': back('AA147', 301, 39),
             'GUVBA': back('AA243', 101, 10), 'OSUBA': back('AA169', 229, 7),
             'DOTRA': go('AA175', 333, 16), 'IDKEX': go('AA175', 313, 25), 'ELKUR': go('AA277', 212, 13), 'IGMOR': go('AA157', 129, 31),
             'MUGLO': go('AA157', 101, 27), 'LULTA': go('AA253', 124, 6), 'BOTPU': go('AA235', 345, 20), 'RUSDO': go('AA235', 306, 10)}.items(): F[n] = p
F['OMDEK'] = go('ELKUR', 280, 27)
F['PEGSO'] = go('OMDEK', 310, 34)
json.dump(F, open('tools/zbaa/fixes.json', 'w'), indent=0)

def R(s):
    out = []
    for part in s.split():
        n, _, a = part.partition('/')
        out.append([n, None if not a else int(a[2:])*100 if a.startswith('FL') else int(a)])
    return out
# ── STARs: name, the initial approach fix it ends at, the routing
STARS = {
  # south flow (runways 18L, 18R, 19)
  'AVBOX6J': 'AVBOX/FL177 AA146/FL157 AA145/FL138 AA144 AA265/8860 AA264 AA263/5910 AA262 AA261/3940',
  'DUGEB6J': 'DUGEB/FL177 AA126 AA248 AA247 AA246 AA245/9850 AA244 AA243/8860 AA242/8860 AA241/4930',
  'DUMAP2G': 'DUMAP/FL177 AA147 AA146/FL157 AA145/FL138 AA144 AA265/8860 AA264 AA263/5910 AA262 AA261/3940',
  'GUVBA4E': 'GUVBA/FL138 AA243/8860 AA242/8860 AA241/4930',
  'OSUBA6J': 'OSUBA/FL128 AA169 AA284/6890 AA283 AA262 AA261/3940',
  # north flow (runways 01, 36L, 36R)
  'AVBOX7X': 'AVBOX/FL177 AA124/FL138 AA122/7880',
  'AVBOX8Y': 'AVBOX/FL177 AA146/FL157 AA145/FL138 AA144 AA143/6890 AA142 AA141/4930',
  'DUGEB5D': 'DUGEB/FL177 AA126/FL157 AA125 AA122/7880',
  'DUMAP9Z': 'DUMAP/FL177 AA147 AA146/FL157 AA145/FL138 AA144 AA143/6890 AA142 AA141/4930',
  'GUVBA7X': 'GUVBA/FL197 AA168 AA167/9850 AA166/8860 AA165/6890 AA142 AA141/4930',
  'GUVBA9Y': 'GUVBA/FL197 AA128 AA127/FL118 AA123/8860',
  'OSUBA7X': 'OSUBA/FL128 AA169/FL118 AA166/8860 AA165 AA142 AA141/4930',
}
# ── SIDs: family -> runway -> (designator, routing)
S = {}
def sid(fam, des, rwys, route):
    for r in rwys.split(): S.setdefault(fam, {})[r] = [des, R(route)]
for fam, top in [('BOTPU', 'FL157'), ('RUSDO', 'FL187')]:
    sid(fam, '4E', '19', f'AA251/1970 AA252/4930 AA253/6890 AA254/FL128 AA256/FL167 AA257/FL177 {fam}/{top}')
    sid(fam, '2G', '18R', f'AA212/2960 AA213/6890 AA214 AA215/FL138 {fam}/{top}')
    sid(fam, '6J', '18L', f'AA231/4930 AA232/8860 AA233 AA234 AA235 {fam}/{top}')
sid('BOTPU', '7X', '01', 'AA171 AA172/5910 AA177 AA178/6890 AA134/FL157 AA135 BOTPU/FL157')
sid('BOTPU', '9Z', '36L', 'AA111 AA112/3940 AA129/6890 AA113/8860 AA114/FL128 AA115 BOTPU/FL157')
sid('BOTPU', '7X', '36R', 'AA131/3940 AA132/5910 AA133/9850 AA134/FL157 AA135 BOTPU/FL157')
sid('RUSDO', '9Z', '01', 'AA171 AA172/5910 AA177 AA178/6890 AA134/FL157 AA136 AA137 RUSDO/FL187')
sid('RUSDO', '9Z', '36L', 'AA111 AA112/3940 AA129/6890 AA113/8860 AA116/FL148 AA117 AA137 RUSDO/FL187')
sid('RUSDO', '9Z', '36R', 'AA131/3940 AA132/5910 AA133/9850 AA134/FL157 AA136 AA137 RUSDO/FL187')
for fam, exit_, top in [('DOTRA', 'DOTRA', 'FL138'), ('IDKEX', 'IDKEX', 'FL138')]:
    tail = f'AA253/6890 AA254/FL128 AA175/FL148 {exit_}/{top}'
    sid(fam, '2G', '18L', f'AA231/4930 AA272/7880 AA273/FL128 {tail}')
    sid(fam, '2G', '18R', f'AA212/2960 AA231/4930 AA272/7880 AA273/FL128 {tail}')
    sid(fam, '2G', '19', f'AA251/1970 AA252/4930 {tail}')
    sid(fam, '7X', '01', f'AA171 AA172/3940 AA175/FL148 {exit_}/{top}')
    sid(fam, '5Y', '36L', f'AA111 AA112/3940 AA153/8860 AA154 {exit_}/{top}')
    sid(fam, '5Y', '36R', f'AA131/3940 AA153/8860 AA154 {exit_}/{top}')
for fam in ('IGMOR', 'MUGLO'):
    sid(fam, '2G', '18L', f'AA231/4930 AA232/8860 AA236 AA275/FL157 AA276/FL187 AA157 {fam}/FL187')
    sid(fam, '2G', '18R', f'AA212/2960 AA231/4930 AA232/8860 AA236 AA275/FL157 AA276/FL187 AA157 {fam}/FL187')
    sid(fam, '6J', '19', f'AA251/1970 AA252/4930 AA253/6890 AA273/FL128 AA176/FL187 AA157 {fam}/FL187')
    sid(fam, '7X', '01', f'AA171 AA172/5910 AA173/7880 AA176/FL187 AA157 {fam}/FL187')
    sid(fam, '9Z', '36L', f'AA111 AA112/3940 AA129/6890 AA113/8860 AA116/FL148 AA119 AA139 AA157 {fam}/FL187')
    sid(fam, '7X', '36R', f'AA131/3940 AA152/6890 AA158 AA173/7880 AA176/FL187 AA157 {fam}/FL187')
sid('ELKUR', '2G', '18L', 'AA231/4930 AA232/8860 AA236 AA275/FL157 AA276/FL187 AA277 ELKUR/FL187')
sid('ELKUR', '2G', '18R', 'AA212/2960 AA231/4930 AA232/8860 AA236 AA275/FL157 AA276/FL187 AA277 ELKUR/FL187')
sid('ELKUR', '6J', '19', 'AA251/1970 AA252/4930 AA253/6890 AA273/FL128 AA176/FL187 AA157 ELKUR/FL187')
sid('ELKUR', '7X', '01', 'AA171 AA172/5910 AA173/7880 AA176/FL187 ELKUR/FL187')
sid('ELKUR', '9Z', '36L', 'AA111 AA112/3940 AA129/6890 AA113/8860 AA116/FL148 AA119 ELKUR/FL187')
sid('ELKUR', '7X', '36R', 'AA131/3940 AA152/6890 AA158 AA173/7880 AA176/FL187 ELKUR/FL187')
sid('LULTA', '2G', '18L', 'AA231/4930 AA272/7880 AA273/FL128 LULTA/FL148')
sid('LULTA', '2G', '18R', 'AA212/2960 AA231/4930 AA272/7880 AA273/FL128 LULTA/FL148')   # 18R: not published, as 2G
sid('LULTA', '6J', '19', 'AA251/1970 AA252/4930 AA253/6890 LULTA/7880')
sid('LULTA', '5Y', '36R', 'AA131/3940 AA152/6890 AA158 AA155 LULTA/7880')
sid('LULTA', '5Y', '36L', 'AA111 AA152/6890 AA158 AA155 LULTA/7880')                 # 36L: the game's own, none charted
sid('LULTA', '9Z', '01', 'AA171 AA172/5910 AA173/7880 LULTA/7880')
for fam in ('OMDEK', 'PEGSO'):
    via = 'AA231/4930 AA232/8860 AA236 AA275/8860 AA276/8860 AA277 ELKUR/FL138 OMDEK/FL148' + (' PEGSO/FL148' if fam == 'PEGSO' else '')
    sid(fam, '2G', '18L', via)
    sid(fam, '2G', '18R', 'AA212/2960 ' + via)
    sid(fam, '2G', '19', 'AA251/1970 ' + via)
    sid(fam, '9Z', '01', f'AA171 AA172/5910 AA177 AA178/6890 AA134/FL157 AA136 AA137 AA197 {fam}/FL148')
    sid(fam, '9Z', '36L', f'AA111 AA112/3940 AA129/6890 AA113/8860 AA116/FL148 AA197 {fam}/FL148')
    sid(fam, '9Z', '36R', f'AA131/3940 AA132/5910 AA133/9850 AA134/FL157 AA136 AA137 AA197 {fam}/FL148')
stars = {n: {'iaf': r.split()[-1].split('/')[0], 'pts': R(r)} for n, r in STARS.items()}
miss = sorted({p[0] for s in stars.values() for p in s['pts']} | {p[0] for f in S.values() for _, r in f.values() for p in r} - set(F))
miss = [m for m in miss if m not in F]
if miss: raise SystemExit('no position for ' + ', '.join(miss))
json.dump({'stars': stars, 'sids': S}, open('tools/zbaa/proc.json', 'w'))
print(len(stars), 'STARs;', len(S), 'SID families, runways each', {k: len(v) for k, v in S.items()})
# check: a track that doubles back on itself marks a misplaced fix
def brg(a, b): return math.degrees(math.atan2((F[b][1]-F[a][1])*math.cos(math.radians(40)), F[b][0]-F[a][0])) % 360
def nm(a, b): return math.hypot((F[b][0]-F[a][0])*60, (F[b][1]-F[a][1])*60*math.cos(math.radians(40)))
odd = set()
for r in [s['pts'] for s in stars.values()] + [r for f in S.values() for _, r in f.values()]:
    for a, b, c in zip(r, r[1:], r[2:]):
        t = abs((brg(b[0], c[0]) - brg(a[0], b[0]) + 180) % 360 - 180)
        if t > 100: odd.add((a[0], b[0], c[0], round(t)))
    for a, b in zip(r, r[1:]):
        if nm(a[0], b[0]) > 75: odd.add((a[0], b[0], 'long', round(nm(a[0], b[0]))))
print('sharp or long:', sorted(odd))
