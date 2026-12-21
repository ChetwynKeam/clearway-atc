"""Builds tools/bikf_ground.py from tools/ekch_ground.py: same generator, Keflavik's runways, extents, stand areas, take-off
runs, and the holding positions OpenStreetMap lacks (only 4 are mapped) put in at HOLD_OFF m from each runway centreline."""
import re, pathlib
root = pathlib.Path(__file__).resolve().parents[2]
s = (root/'tools/ekch_ground.py').read_text()
def sub(old, new, count=1):
    global s
    assert old in s, old[:60]
    s = s.replace(old, new, count)
def cut(start, end, new=''):
    global s
    i = s.index(start); j = s.index(end, i); s = s[:i] + new + s[j:]
# header and ARP
s = s.replace('Copenhagen (EKCH)', 'Keflavik (BIKF)').replace('EKCH_GROUND', 'BIKF_GROUND').replace('tools/ekch_ground.py', 'tools/bikf_ground.py').replace('src/airports/ekch-ground.js', 'src/airports/bikf-ground.js')
cut('# Copenhagen has three runways', 'import json, math', '''# Keflavik has two crossing runways: 01/19 (3,054 x 60 m) and 10/28 (3,065 x 60 m), meeting at the ARP, with the terminal apron
# and its remote stands north of 10/28, the east apron east of 01/19 and the west apron south-west. Adapted from tools/ekch_ground.py.
# Sources: OpenStreetMap (tools/bikf/osm_fetch.py) for the runway ends, taxiway centrelines, stands and aprons, the AIP Iceland
# AD 2 BIKF 2-1 to 2-7 charts for the thresholds, names, strength and the parking areas. OpenStreetMap maps only four holding
# positions, so each taxiway that meets a runway gets its holding position HOLD_OFF m from the runway centreline.
''')
sub("A = (55 + 37.07/60, 12 + 39.36/60)                                   # ARP N55 37.07 E012 39.36 (Jeppesen airport information)",
    "A = (63 + 59/60 + 6/3600, -(22 + 36/60 + 20/3600))                   # ARP 635906N 0223620W (AIP AD 2 BIKF 2-1)")
cut("RWYS = [", "runways, FR = [], {}", '''RWYS = [
    # 01/19: OpenStreetMap's runway way, end to end (3,054 m, thresholds at the pavement ends, no displacement); elevations from 2-1
    ('0119', '01', '19', P(63.9645234, -22.605546), P(63.9919334, -22.6054733), {'01': 0, '19': 0}, 116, 169),
    # 10/28: 3,065 m; the pavement 70-80 m beyond each threshold (OpenStreetMap's displaced_threshold ways) is blast pad
    ('1028', '10', '28', P(63.9850491, -22.6550442), P(63.985048, -22.5924701), {'10': 0, '28': 0}, 109, 169),
]
''')
s = s.replace("'width': 45", "'width': 60").replace("'w': 45", "'w': 60")
s = s.replace("-3700 < NODE[n][0] < 1900 and -3200 < NODE[n][1] < 1500", "-3100 < NODE[n][0] < 1700 and -2700 < NODE[n][1] < 1900")
s = s.replace("-3700 < p[0] < 1900 and -3200 < p[1] < 1500", "-3100 < p[0] < 1700 and -2700 < p[1] < 1900")
s = s.replace("-3700 < q[0][0] < 1900 and -3200 < q[0][1] < 1500", "-3100 < q[0][0] < 1700 and -2700 < q[0][1] < 1900")
# holding positions
sub("CHART_HOLDS = []\n_waysof", '''HOLD_OFF = 90
def synth_holds():
    """a stop bar on each taxiway that reaches a runway strip: where its centreline first comes within HOLD_OFF m of the runway"""
    made = 0
    for w in list(taxi):
        nm = tname(w['tags'].get('ref'))
        if not nm: continue
        for rid, R in FR.items():
            pts = [R['mo'](NODE[n]) for n in w['nodes']]
            if min(abs(o) for m, o in pts) > 32 or not any(-40 < m < R['L'] + 40 for m, o in pts if abs(o) < 40): continue
            i = 0
            while i < len(w['nodes']) - 1:
                (ma, oa), (mb, ob) = pts[i], pts[i+1]
                if (abs(oa) - HOLD_OFF)*(abs(ob) - HOLD_OFF) < 0 and -60 < (ma + mb)/2 < R['L'] + 60 and min(abs(o) for m, o in pts) < 32:
                    f = (HOLD_OFF - abs(oa))/(abs(ob) - abs(oa)); pa, pb = NODE[w['nodes'][i]], NODE[w['nodes'][i+1]]
                    q = (pa[0] + (pb[0]-pa[0])*f, pa[1] + (pb[1]-pa[1])*f)
                    side = 'N' if (oa if abs(oa) > abs(ob) else ob) > 0 else 'S'
                    side = {'1028': {'N': 'N', 'S': 'S'}, '0119': {'N': 'W', 'S': 'E'}}[rid][side]
                    side_pts = [o for m, o in pts]
                    both = min(side_pts) < -HOLD_OFF and max(side_pts) > HOLD_OFF
                    ref = nm + (side if both else '')
                    n = insert_at(w, i, q, {'aeroway': 'holding_position', 'ref': ref, 'holding_position:type': 'runway'}); made += 1; print('  synth', ref, rid, [round(c) for c in q])
                    pts.insert(i + 1, R['mo'](NODE[n])); i += 1
                i += 1
    print('synthetic holding positions', made)
synth_holds()
CHART_HOLDS = []
_waysof''')
# Copenhagen-only: the stands' G prefix for numbers, its take-off table, the B4/C stop-bar stretches, the de-icing lanes
sub("('G' if r.strip().isdigit() else '') + ", "")
cut("INTX = {'22R'", "# 04L from A10", "") if False else None
i = s.index("INTX = {'22R'"); j = s.index("\n", s.index("('30', 'G1'): 2365}", i)); s = s[:i] + "INTX = {'01': ['S1E', 'S1W']}\nTORA = {('01', 'S1E'): 1980, ('01', 'S1W'): 1980}" + s[j:]
cut("# the rapid exit B4 meets C at the 04R/22L edge", "print('crossings'", "")
cut("# ── between the stop bars of B4 and C", "# ── waiting places off", "_gone = []\n")
cut("# ── waiting places off the through taxiways", "out = {'runways'", "")
cut("def term(sid):", "def use_of(sid)", """def term(sid):
    n = int(re.sub(r'\\D', '', sid) or 0)
    # AIP AD 2 BIKF 2-5 / 2-7: terminal apron 1-14, remote west 40-61 (67, 69), maintenance apron 62-63, remote east 70-81, east apron 101-140
    if n >= 100: return 'E'
    if n >= 70: return 'R'
    if n in (62, 63): return 'M'
    if n >= 40: return 'W'
    return 'T'
""")
s = re.sub(r"MARS = \{.*?\}\n", "MARS = {}\n", s, flags=re.S)
sub("and 120 < c1[0] < R['L'] - 120:", "and 0 < c1[0] < R['L']:")
sub("for sid in []: AIP.pop(sid, None)", """for sid in []: AIP.pop(sid, None)
# the parking charts' stand coordinates (AD 2 BIKF 2-5, 2-7: the stop position of each stand) replace OpenStreetMap's where both
# have the stand, and add the many stands OpenStreetMap maps only as a point or not at all
_CH = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'bikf', 'charts.json')))['stands']
# The charts' coordinates do not register with the mapped stands (a median 50 m apart, by up to 110 m, in a different direction
# on each apron). A mapped stand keeps OpenStreetMap's stop point, painted line and heading, so it sits on its lane facing the
# right way; only one that shares its stop point with another mapped stand (OpenStreetMap duplicates some) is dropped back to
# the charts. A stand only the charts have keeps the charts' spacing and is moved by the median chart-to-map shift of its nearest
# mapped stands (up to 7 within 250 m), which lays its row on the apron OpenStreetMap draws.
_OSM = dict(AIP); _CHP = {k.upper(): en(la, lo) for k, (la, lo) in _CH.items()}
_DUP = {k for k, p in _OSM.items() if any(o != k and math.dist(p, q) < 12 for o, q in _OSM.items())}
_PAIR = [(k, _CHP[k], _OSM[k]) for k in _CHP if k in _OSM and k not in _DUP]
for _sid, _p in _CHP.items():
    if _sid in _OSM and _sid not in _DUP: continue
    _nb = sorted((t for t in _PAIR if t[0] != _sid and math.dist(t[1], _p) < 250), key=lambda t: math.dist(t[1], _p))[:7]
    if _nb:
        _dx = sorted(t[2][0] - t[1][0] for t in _nb)[len(_nb)//2]; _dy = sorted(t[2][1] - t[1][1] for t in _nb)[len(_nb)//2]
        _p = (_p[0] + _dx, _p[1] + _dy)
    AIP[_sid] = _p""")
open(root/'tools/bikf_ground.py', 'w').write(s)
print('written', len(s.splitlines()), 'lines')
