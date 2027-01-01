# Lisbon Humberto Delgado (LPPT) aerodrome layout from OpenStreetMap and the AIP charts -> src/airports/lppt-ground.js (LPPT_GROUND: the
# taxiways, holding points and stands, in the format every airport uses)
# usage: python3 tools/lppt_ground.py tools/lppt/aerodrome.json tools/lppt/aip.json src/airports/lppt-ground.js
# aerodrome.json: OpenStreetMap elements in a trimmed form (tools/lppt/osm_fetch.py). aip.json: the runway, stand sizes and taxiway widths.
# chart_lines.json: the stands, their lines and the stop bars of the parking charts (tools/lppt/lines.py).
# One runway, 02/20, since 17/35 was closed for good: the old runway is taxiways now. The taxiway names are those of the charts of 26 NOV 2026
# (M1 and M2 are R1 to R3); the map's lines lie on the charts'. Same method as tools/enbr_ground.py.
import json, math, re, sys, collections, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ground_lanes import add_crossovers
OSM, AIPF, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
AIP = json.load(open(AIPF))
A = tuple(AIP['arp'])                                             # the ARP
KX = 60*1852*math.cos(math.radians(A[0])); KY = 60*1852
def en(lat, lon): return ((lon - A[1])*KX, (lat - A[0])*KY)
def dms(s):
    m = re.match(r'^(\d{2,3})(\d{2})(\d{2}(?:\.\d+)?)([NSEW])$', s); v = int(m[1]) + int(m[2])/60 + float(m[3])/3600
    return -v if m[4] in 'SW' else v
P = lambda la, lo: en(dms(la), dms(lo))
r1 = lambda v: round(v, 1)
E = json.load(open(OSM))['elements']
NODE = {}
for e in E:
    if e['type'] == 'node': NODE[e['id']] = en(e['lat'], e['lon'])
for e in E:
    if e['type'] == 'way': e['nodes'] = [n for n in e['nodes'] if n in NODE]; e['geometry'] = True
ways = [e for e in E if e['type'] == 'way']
def tagged(w, *k): return w.get('tags', {}).get('aeroway') in k
T = AIP['thr']; EL = AIP['elev']
RWYS = [(735019510, '02', '20', en(*T['02']), en(*T['20']), EL['02'], EL['20'])]; ENDS = AIP['ends']
runways, FR = [], {}
for wid, lo, hi, tlo, thi, elo, ehi in RWYS:
    W = next(w for w in ways if w['id'] == wid)
    p0, p1 = NODE[W['nodes'][0]], NODE[W['nodes'][-1]]
    U0 = ((thi[0]-tlo[0])/math.dist(tlo, thi), (thi[1]-tlo[1])/math.dist(tlo, thi))
    # the displaced-threshold parts of the pavement are separate OSM ways: join the collinear ones
    a, b = en(*ENDS[lo]), en(*ENDS[hi])                          # the pavement's ends: both thresholds are displaced
    L = math.dist(a, b); U = ((b[0]-a[0])/L, (b[1]-a[1])/L); N = (-U[1], U[0])
    mo = (lambda a, U, N: lambda p: ((p[0]-a[0])*U[0] + (p[1]-a[1])*U[1], (p[0]-a[0])*N[0] + (p[1]-a[1])*N[1]))(a, U, N)
    thr = {lo: r1(max(0, mo(tlo)[0])), hi: r1(min(L, mo(thi)[0]))}
    rid = lo + hi
    print(rid, 'len', r1(L), 'thr', thr, 'thr offsets', r1(mo(tlo)[1]), r1(mo(thi)[1]))
    runways.append({'id': rid, 'lo': lo, 'hi': hi, 'a': [r1(a[0]), r1(a[1])], 'b': [r1(b[0]), r1(b[1])], 'len': r1(L), 'thr': thr, 'elev': {lo: elo, hi: ehi}})
    FR[rid] = {'a': a, 'U': U, 'N': N, 'L': L, 'mo': mo, 'thr': thr, 'lo': lo, 'hi': hi, 'way': wid}
RW_WAYS = {R['way'] for R in FR.values()}
def onC_of(R): return lambda p: abs(p[1]) < 3 and -60 < p[0] < R['L'] + 110
def onAny(p): return any(onC_of(R)(R['mo'](p)) for R in FR.values())
# ── taxi ways: OSM refs are written "A-12": the AIP says A12
def tname(r): return r.strip().upper() if r else None
CH = json.load(open(os.path.join(os.path.dirname(AIPF), 'chart_lines.json')))
R_ = FR['0220']; mo_ = R_['mo']
def rw(m, o): return tuple(R_['a'][i] + R_['U'][i]*m + R_['N'][i]*o for i in (0, 1))
# not on the charts any more: K and the line east to A1, the work by M3 and the old hangar and military lanes; the loop by S4
DROP = {1251838288, 1466336659, 1466336661, 403137839, 403138110, 112027710, 398077610, 398077611, 398077614, 1054779739}
taxi = [w for w in ways if tagged(w, 'taxiway') and 'geometry' in w and w['id'] not in DROP]
WREF = {1251838280: 'R1', 1251838281: 'R2', 161046529: 'U6', 469774714: 'S3', 161046544: 'E'}   # the charts' names
for w in taxi:
    if w['id'] in WREF: w['tags'] = {**w['tags'], 'ref': WREF[w['id']]}
def attach(p, only=None):
    """a node on the nearest taxiway line to p (put into that way where there is none within 2 m)"""
    best = None
    for w in taxi:
        if only and w['tags'].get('ref') != only: continue
        for i in range(len(w['nodes']) - 1):
            a, b = NODE[w['nodes'][i]], NODE[w['nodes'][i+1]]; ex, ey = b[0]-a[0], b[1]-a[1]; L2 = ex*ex + ey*ey
            if L2 < 1e-6: continue
            u = max(0, min(1, ((p[0]-a[0])*ex + (p[1]-a[1])*ey)/L2)); q = (a[0]+ex*u, a[1]+ey*u); d = math.dist(p, q)
            if best is None or d < best[0]: best = (d, w, i, q)
    d, w, i, q = best
    for k in (i, i+1):
        if math.dist(NODE[w['nodes'][k]], q) < 2: return w['nodes'][k]
    n = 'c%d' % (9000 + len(NODE)); NODE[n] = q; w['nodes'].insert(i+1, n); return n
def addway(wid, pts, ref, first=None, last=None):
    ns = [first] if first else []
    for p in pts: n = 'c%d' % (9000 + len(NODE)); NODE[n] = tuple(p); ns.append(n)
    if last: ns.append(last)
    w = {'type': 'way', 'id': wid, 'nodes': ns, 'tags': {'aeroway': 'taxiway', 'ref': ref}, 'geometry': True}; taxi.append(w); return w
# A6 and A7 are one straight line across the runway (aerodrome chart): the map's A7 starts at the wrong place and A6 only has its curve
_a6, _a7 = next(w for w in taxi if w['id'] == 1251838277), next(w for w in taxi if w['id'] == 4705324)
NODE[_a7['nodes'][0]] = rw(2104, 0); addway('a6x', [], 'A6', _a6['nodes'][2], _a7['nodes'][0])
# R2 ends where J and Q1 come in: from there to M3 it is R3 (ground movement chart)
_r2 = next(w for w in taxi if w['id'] == 1251838281); _i = min(range(len(_r2['nodes'])), key=lambda i: math.dist(NODE[_r2['nodes'][i]], (16, -767)))
addway('r3', [], 'R3', None, None)['nodes'] = _r2['nodes'][_i:]; _r2['nodes'] = _r2['nodes'][:_i+1]
# U6 runs into S2 (ground movement chart): the map's curve stops a metre or two beside that line, pointing along it
_u6 = next(w for w in taxi if w['id'] == 161046529); _p, _q = (NODE[n] for n in _u6['nodes'][-2:]); _d = math.dist(_p, _q)
_j = attach(tuple(_q[i] + (_q[i] - _p[i])/_d*25 for i in (0, 1)), None); print('U6 joins', [round(x, 1) for x in NODE[_j]], 'from', [round(x, 1) for x in _q]); _u6['nodes'].append(_j)
# runway holding points (CAT I, pattern A), and the CAT II/III ones behind them (pattern B, the ladder) with the stop bars. The rapid exits
# H1, H3 and H4 have only a CAT II/III one, 148 m from the centreline, which the map lacks; H3's goes over its turn to G2 as well
RH = {11636152944: 'M5', 11636152999: 'N2', 11636153050: 'P', 11636153094: 'T5', 11636152872: 'T6', 11636152883: 'A6', 11636150644: 'A7', 2265748000: 'U5', 1730487405: 'U6', 11636153082: 'S4'}
CAT23 = {2264695095: 'M5', 1730487222: 'N2', 12481605827: 'P', 11636153095: 'T5', 11635073753: 'T6', 11636152881: 'A6', 11636150646: 'A7', 11636153127: 'U5', 12481605830: 'U6', 29940963: 'S4'}
EXITS = {attach(rw(1172, -148), 'H1'): 'H1', attach(rw(862.6, -148), 'H3'): 'H3', attach(rw(888, -148.5)): 'H3', attach(rw(2230.3, -148), 'H4'): 'H4'}
print('exit holds', [(k, [round(x, 1) for x in mo_(NODE[n])]) for n, k in EXITS.items()])
RH.update(EXITS)
HP, HIHP = dict(RH), {n: k + 'CAT3' for n, k in CAT23.items()}
on = collections.defaultdict(set)
for w in taxi:
    for n in w['nodes']: on[n].add(w['tags'].get('ref') or 'APRON')
REFS = collections.defaultdict(list)
for w in taxi:
    if w['tags'].get('ref') and w['tags']['ref'] != 'APRON':
        for i in range(len(w['nodes'])-1): REFS[w['tags']['ref']].append((NODE[w['nodes'][i]], NODE[w['nodes'][i+1]]))
def sd(p, a, b):
    ex, ey = b[0]-a[0], b[1]-a[1]; u = max(0, min(1, ((p[0]-a[0])*ex + (p[1]-a[1])*ey)/((ex*ex + ey*ey) or 1))); return math.dist(p, (a[0]+ex*u, a[1]+ey*u))
# the intermediate ones: where the charts' stop bars cross the taxiway lines, and the mapped ones away from those. They have no names on the
# charts: called after their taxiway and the one they hold short of, for the program's use
def cross_(a, b, c, d):
    ex, ey, fx, fy = b[0]-a[0], b[1]-a[1], d[0]-c[0], d[1]-c[1]; den = ex*fy - ey*fx
    if abs(den) < 1e-9: return None
    t, u = ((c[0]-a[0])*fy - (c[1]-a[1])*fx)/den, ((c[0]-a[0])*ey - (c[1]-a[1])*ex)/den
    return (a[0] + ex*t, a[1] + ey*t) if 0 <= t <= 1 and 0 <= u <= 1 else None
TWO = set(); BARN = []
SB = [[rw(m, 185), rw(m, 211)] for m in CH['sbars']]
for a, b in CH['bars'] + SB:
    hits = []; L = math.dist(a, b); ux, uy = (b[0]-a[0])/L*2, (b[1]-a[1])/L*2
    for w in list(taxi):
        for i in range(len(w['nodes']) - 1):
            p = cross_((a[0]-ux, a[1]-uy), (b[0]+ux, b[1]+uy), NODE[w['nodes'][i]], NODE[w['nodes'][i+1]])
            if p and abs(mo_(p)[1]) > 120 and all(math.dist(p, h) > 5 for h in hits): hits.append(p)
    BARN.append((a, b, hits))
    for p in hits:
        near = [n for n in list(CAT23) + list(EXITS) + list(HIHP) if math.dist(NODE[n], p) < 12]
        if near: continue
        n = attach(p); k = None
        if any(math.dist(NODE[m], p) < 24 for m in HIHP if m not in CAT23): TWO.add(n)
        HIHP[n] = None
print('bars with no line across', [[round(x) for x in a] for a, b, h in BARN if not h])
for w in taxi:
    for n in w['nodes']: on[n].add(w['tags'].get('ref') or 'APRON')
CHN = [n for n in HIHP if n not in CAT23]
OSMI = []
for e in sorted((e for e in E if e['type'] == 'node' and e.get('tags', {}).get('holding_position:type') in ('intermediate', 'ILS')), key=lambda e: e['id']):
    n = e['id']; p = NODE[n]
    if n == 11636153214: continue   # at the closed end of A1, left from K: not on the charts
    if n in HP or n in HIHP or n not in on or any(math.dist(p, NODE[m]) < 36 for m in CHN) or any(math.dist(p, NODE[m]) < 12 for m in [*OSMI, *CAT23, *EXITS]): continue
    OSMI.append(n); HIHP[n] = None
print('from the map only', [[round(x) for x in NODE[n]] for n in OSMI])
for n in HIHP:
    if HIHP[n]: continue
    p = NODE[n]; me = sorted(on[n], key=lambda x: (x == 'APRON', x))[0]
    if me == 'APRON':                                              # a curve between two taxiways: named after them, the nearer one second
        w = next(w for w in taxi if n in w['nodes']); nb = {x['tags'].get('ref'): min(sd(p, a, b) for a, b in REFS[x['tags']['ref']]) for m in (w['nodes'][0], w['nodes'][-1]) for x in taxi if m in x['nodes'] and x['tags'].get('ref')}
        two = sorted(nb, key=nb.get)[:2]
        if len(two) == 2: HIHP[n] = two[1] + '/' + two[0]; continue
    o = min((x for x in REFS if x not in on[n]), key=lambda x: min(sd(p, a, b) for a, b in REFS[x]))
    HIHP[n] = me + '/' + o
cn = collections.Counter()
for n, k in HIHP.items():
    cn[k] += 1; HP[n] = k if cn[k] == 1 else '%s~%d' % (k, cn[k])
use = collections.Counter(n for w in taxi for n in w['nodes'])
ends = set(n for w in taxi for n in (w['nodes'][0], w['nodes'][-1]))
gnodes = set(n for n, c in use.items() if c > 1) | ends | (set(HP) & set(use))
def inpoly(p, poly):
    x, y = p; c = False
    for i in range(len(poly)):
        x1, y1 = poly[i]; x2, y2 = poly[i-1]
        if (y1 > y) != (y2 > y) and x < (x2-x1)*(y-y1)/(y2-y1) + x1: c = not c
    return c
apron_ways = [w for w in ways if tagged(w, 'apron') and w['nodes'][0] == w['nodes'][-1]]
aprons = [[NODE[n] for n in w['nodes']] for w in apron_ways]
for e in E:
    if e['type'] == 'relation' and e.get('tags', {}).get('aeroway') == 'apron':
        pass
segs = []                                                          # [u, v, name, [mid points], wayid]
for w in taxi:
    ref = tname(w['tags'].get('ref')); ns = w['nodes']; cur = [ns[0]]
    for n in ns[1:]:
        cur.append(n)
        if n in gnodes: segs.append([cur[0], cur[-1], ref, cur[1:-1], w['id']]); cur = [n]
adj = collections.defaultdict(list)
for s in segs: adj[s[0]].append(s); adj[s[1]].append(s)
LINE = {}
for it in range(8):
    for s in segs:
        if s[2]: continue
        mid = NODE[s[3][len(s[3])//2]] if s[3] else tuple((NODE[s[0]][i] + NODE[s[1]][i])/2 for i in range(2))
        if it == 0:
            if any(inpoly(mid, p) for p in aprons): s[2] = 'APRON'
            continue
        na = [t[2] for t in adj[s[0]] if t is not s and t[2] and t[2] != 'APRON']; nb = [t[2] for t in adj[s[1]] if t is not s and t[2] and t[2] != 'APRON']
        common = [x for x in na if x in nb]
        if common: s[2] = common[0]
        elif it >= 2 and (na or nb): s[2] = (nb or na)[0]
for s in segs:
    if not s[2]: s[2] = 'APRON'
# ── each runway's entries and exits: from each holding position near it, every way down to its centreline
nid = {}
def NID(n): return nid.setdefault(n, 'n%d' % len(nid))
holds, fil, rnodes, hs = {}, {}, [], {}
paths = []
cnt = collections.Counter()
drop = set()
def nearest_rwy(p):
    best = None
    for rid, R in FR.items():
        m, o = R['mo'](p)
        if -350 < m < R['L'] + 350 and abs(o) < 235 and (best is None or abs(o) < best[1]): best = (rid, abs(o))
    return best and best[0]
def inward(hp, R):
    onC = onC_of(R); mo = R['mo']; res = []
    def dfs(n, pts, used, depth):
        if depth > 6 or len(res) > 6: return
        for t in adj[n]:
            if t in used: continue
            seq = (t[3] if t[0] == n else t[3][::-1]) + [t[1] if t[0] == n else t[0]]
            Pp = pts[:]; hit = False; bad = False
            for q in seq:
                pq = mo(NODE[q])
                if abs(pq[1]) > abs(Pp[-1][1]) + 2 and abs(Pp[-1][1]) > 6: bad = True; break
                Pp.append(pq)
                if onC(pq): hit = True; break
            if bad: continue
            o = seq[-1]
            if hit: res.append((Pp, used + [t])); continue
            if o in HP: continue
            dfs(o, Pp, used + [t], depth + 1)
    dfs(hp, [mo(NODE[hp])], [], 0)
    return res
def hairpin(pl, win=80, most=150):
    """the line doubles back on itself: within win metres its heading swings round by more than most degrees"""
    L, B = [], []
    for i in range(1, len(pl)):
        d = math.dist(pl[i-1], pl[i])
        if d < 0.5: continue
        L.append(d); B.append(math.degrees(math.atan2(pl[i][0]-pl[i-1][0], pl[i][1]-pl[i-1][1])))
    for i in range(len(B)):
        acc = 0
        for j in range(i + 1, len(B)):
            acc += L[j-1]
            if acc > win: break
            if abs((B[j] - B[i] + 180) % 360 - 180) > most: return True
    return False
hold_used = []
byrwy = collections.defaultdict(list)
RWY_HOLDS = set(RH.values())
for n in HP:
    if n not in use or HP[n] not in RWY_HOLDS: continue
    rid = nearest_rwy(NODE[n])
    if rid: byrwy[rid].append(n)
for rid, R in FR.items():
    mo = R['mo']; thr = R['thr']; lo, hi = R['lo'], R['hi']; a, U, N = R['a'], R['U'], R['N']
    for h in sorted(byrwy[rid], key=lambda n: mo(NODE[n])[0]):
        ps = inward(h, R)
        if not ps or not HP[h]: continue
        ref = HP[h]
        hs[NID(h)] = rid
        for Pp, used in ps:
            for t in used: drop.add(id(t))
            hold_used.append((h, used))
            Pp = Pp[::-1]
            lim = min(40, abs(Pp[-1][1])*0.5)
            f = [Pp[0]]; rest = []
            for i in range(1, len(Pp)):
                if abs(Pp[i][1]) >= lim:
                    p0, p1 = Pp[i-1], Pp[i]; k = (lim - abs(p0[1]))/(abs(p1[1]) - abs(p0[1]) or 1)
                    f.append((p0[0] + (p1[0]-p0[0])*k, p0[1] + (p1[1]-p0[1])*k)); rest = Pp[i:-1]; break
                f.append(Pp[i])
            hp_m = mo(NODE[h])[0]
            d = f[-1][0] - f[0][0]; ang = math.degrees(math.atan2(abs(f[-1][1] - f[0][1]), abs(d)))
            dirs = [lo, hi] if ang > 55 else ([lo] if d > 0 else [hi])
            m0 = f[0][0]; endr = lo if m0 < 250 and hp_m < 170 else hi if m0 > R['L'] - 250 and hp_m > R['L'] - 170 else ''
            if endr: dirs = [lo, hi]
            elif hairpin(Pp): dirs = []                  # it doubles back between the runway and the hold: no way off (or on) there
            cnt[ref] += 1; key = ref if cnt[ref] == 1 else '%s~%d' % (ref, cnt[ref])
            rn = 'R%d' % len(rnodes); fe, fn = (a[0] + U[0]*f[-1][0] + N[0]*f[-1][1], a[1] + U[1]*f[-1][0] + N[1]*f[-1][1])
            rnodes.append([rn, r1(fe), r1(fn)])
            hp = mo(NODE[h])
            tws = [t[2] or 'APRON' for t in used]; tw = next((t for t in tws if t != 'APRON'), ref)
            holds[key] = [NID(h), rn, rid, r1(hp[0]), r1(hp[1]), ','.join(dirs), endr, [[r1(m), r1(o)] for m, o in rest], tw]
            fil[key] = [[r1(m), r1(o)] for m, o in f]
            paths.append((h, f[0], key, rid))
# a holding point short of a junction (ZW2/ZW3: the parallel taxiway and W1 meet between the holds and runway 18R/36L):
# the way on to the last junction that leads anywhere else stays a taxiway, so the taxiways there stay joined up; only
# the rest is the runway link
def on_rwy(t): return any(onAny(NODE[q]) for q in [t[0], t[1]] + t[3])
keep = set()
for h, used in hold_used:
    n, seq = h, []
    for t in used: n = t[1] if t[0] == n else t[0]; seq.append(n)
    last = -1
    for i, n in enumerate(seq[:-1]):
        if any(t not in used and id(t) not in drop and not on_rwy(t) for t in adj[n]): last = i
    for t in used[:last + 1]: keep.add(id(t))
drop -= keep
print('kept as taxiway', len(keep))
# crossings: holding positions either side of one runway that reach the same centreline point
xedges, XN, pairs = [], {}, set()
for h1, c1, k1, r1d in paths:
    for h2, c2, k2, r2d in paths:
        if r1d != r2d or (h1, h2) in pairs or str(h1) >= str(h2): continue
        R = FR[r1d]; mo = R['mo']
        if abs(c1[0] - c2[0]) < 15 and mo(NODE[h1])[1]*mo(NODE[h2])[1] < 0:
            pairs.add((h1, h2)); x = 'x%d' % len(XN); a, U, N = R['a'], R['U'], R['N']
            XN[x] = (a[0] + U[0]*c1[0], a[1] + U[1]*c1[0])
            for h, k in ((h1, k1), (h2, k2)):
                Rr = fil[k] + holds[k][7]
                xedges.append([x, NID(h), holds[k][8], [[r1(a[0] + U[0]*m + N[0]*o), r1(a[1] + U[1]*m + N[1]*o)] for m, o in Rr[1:]]])
print('holds', len(holds), 'crossings', len(XN))
def runway_seg(s): return id(s) in drop or any(onAny(NODE[n]) for n in [s[0], s[1]] + s[3])
edges = []
for s in segs:
    if runway_seg(s): continue
    edges.append([NID(s[0]), NID(s[1]), s[2], [[r1(x) for x in NODE[n]] for n in s[3]]] + ([LINE[s[4]]] if s[4] in LINE else []))
edges += xedges
g = collections.defaultdict(set)
for e in edges: g[e[0]].add(e[1]); g[e[1]].add(e[0])
for h in holds.values(): g[h[0]].add(h[1]); g[h[1]].add(h[0])
seen = set(); comps = []
for n0 in list(g):
    if n0 in seen: continue
    st = [n0]; comp = set()
    while st:
        x = st.pop()
        if x in comp: continue
        comp.add(x); st += list(g[x])
    seen |= comp; comps.append(comp)
big = max(comps, key=len); print('components', sorted(len(c) for c in comps)[-6:])
edges = [e for e in edges if e[0] in big]
inv = {v: k for k, v in nid.items()}
for x, p in XN.items(): inv[x] = x; NODE[x] = p
holds = {k: h for k, h in holds.items() if h[0] in big}
nodes = [[k, r1(NODE[inv[k]][0]), r1(NODE[inv[k]][1])] for k in sorted({x for e in edges for x in e[:2]} | {h[0] for h in holds.values()}, key=lambda s: (s[0], int(s[1:])))]
hs = {k: v for k, v in hs.items() if k in big}
fil = {k: fil[k] for k in holds}
# ── IHPs: every other named holding position on the graph (one per name)
ihps = []
hnodes = {h[0] for h in holds.values()}
for n, ref in HP.items():
    if n in nid and nid[n] in big and nid[n] not in hnodes and ref:
        if ref not in [i[0] for i in ihps] and ref not in holds: ihps.append([ref, nid[n]])
# ── stands: OSM parking positions. The stop point is the end away from the taxilane; the lead-in runs back along the
# painted line to the lane it starts from.
segpts = []
for e in edges:
    pl = [NODE[inv[e[0]]]] + [tuple(p) for p in e[3]] + [NODE[inv[e[1]]]]
    for i in range(len(pl) - 1): segpts.append((e, i, pl[i], pl[i+1]))
def ray_hit(p, dvec, maxd=160):
    best = None
    for e, i, q0, q1 in segpts:
        ex, ey = q1[0]-q0[0], q1[1]-q0[1]; den = dvec[0]*ey - dvec[1]*ex
        if abs(den) < 1e-9: continue
        t = ((q0[0]-p[0])*ey - (q0[1]-p[1])*ex)/den; u = ((q0[0]-p[0])*dvec[1] - (q0[1]-p[1])*dvec[0])/den
        if 5 < t < maxd and -0.001 <= u <= 1.001 and (best is None or t < best[0]): best = (t, e, i, u)
    return best
def nearest_seg(p):
    best = None
    for e, i, q0, q1 in segpts:
        ex, ey = q1[0]-q0[0], q1[1]-q0[1]; LL = ex*ex + ey*ey or 1; u = max(0, min(1, ((p[0]-q0[0])*ex + (p[1]-q0[1])*ey)/LL))
        q = (q0[0] + ex*u, q0[1] + ey*u); d = math.dist(p, q)
        if best is None or d < best[0]: best = (d, e, i, u, q)
    return best
def segpts_of(e, i):
    pl = [NODE[inv[e[0]]]] + [tuple(p) for p in e[3]] + [NODE[inv[e[1]]]]
    return pl[i], pl[i+1]
def crosses(a, b, skip):
    """the segment a-b crosses a taxiway segment other than on the edge it ends on"""
    def cr(o, p, q): return (p[0]-o[0])*(q[1]-o[1]) - (p[1]-o[1])*(q[0]-o[0])
    for e, i, q0, q1 in segpts:
        if e is skip: continue
        d1, d2, d3, d4 = cr(a, b, q0), cr(a, b, q1), cr(q0, q1, a), cr(q0, q1, b)
        if d1*d2 < 0 and d3*d4 < 0:
            # where it crosses: a lane met within 6 m of either end of the line is the one it starts from or runs onto
            den = (b[0]-a[0])*(q1[1]-q0[1]) - (b[1]-a[1])*(q1[0]-q0[0]); tt = ((q0[0]-a[0])*(q1[1]-q0[1]) - (q0[1]-a[1])*(q1[0]-q0[0]))/den
            Lab = math.dist(a, b)
            if 6 < tt*Lab < Lab - 6: return True
    return False
# the stands: the published coordinates, each reached along its line on the parking chart
pp = {k: ([tuple(p) for p in L], sum(math.dist(L[i], L[i+1]) for i in range(len(L) - 1))) for k, L in CH['lead'].items()}
AIPHD = {}
DRIVE = set()
def term(sid): return sid[:2]                                     # the aprons: 10, 11, 12, 14, 20, 22, 30, 40, 41, 42, 50, 60, 70, 80
VAC, SPAN = AIP['vacant'], AIP['stand_span']
gates, splits = [], []
outs = {}
def along(pl, d):
    """the point d metres along a polyline, and the index of the segment it is on"""
    for i in range(len(pl) - 1):
        s_ = math.dist(pl[i], pl[i+1])
        if d <= s_ or i == len(pl) - 2:
            f = min(1, d/(s_ or 1)); return (pl[i][0] + (pl[i+1][0]-pl[i][0])*f, pl[i][1] + (pl[i+1][1]-pl[i][1])*f), i
        d -= s_
TPTS = [NODE[n] for w in ways if w.get('tags', {}).get('aeroway') == 'terminal' for n in w['nodes'] if n in NODE]
def tdist(p): return min((math.dist(p, t) for t in TPTS), default=1e9)
def bear(a, b): return math.degrees(math.atan2(b[0]-a[0], b[1]-a[1])) % 360
for sid, (q, L) in sorted(pp.items(), key=lambda kv: (int(re.search(r'\d+', kv[0])[0]) + (900 if kv[0].startswith('GA') else 0), kv[0])):
    line = None
    if len(q) > 1:
        n0, n1 = nearest_seg(q[0]), nearest_seg(q[-1])
        # (within 55 m of a lane at both ends: the west remote ramp's 70-74, 80 and 231 groups, whose left and right
        # lines end short of the far lane, stop where their centre lines do)
        if sid in DRIVE and n0[0] < 55 and n1[0] < 55 and L > 60:
            # the mapped line runs from one lane to another (the lane behind the Terminal 1-2-3 stands, the remote ramps'
            # drive-through stands): the aircraft comes in from the lane further from a terminal building and stops at the
            # line's middle vertex (halfway along it when it has none)
            if tdist(q[0]) < tdist(q[-1]): q = q[::-1]; n0, n1 = n1, n0
            if len(q) == 3: p, k = q[1], 0
            else: p, k = along(q, L/2)
            line = q[:k+1] + [p]; hit = (n0[0], n0[1], n0[2], n0[3])
            hd = bear(q[k], p) if math.dist(q[k], p) > 1 else bear(q[k], q[k+1])
            # a drive-through stand: taxi in from one lane, out (or in) from the other, no push back
            outs[sid] = ([p] + q[k+1:], (n1[0], n1[1], n1[2], n1[3])); print('drive-through stand', sid)
        else:
            if n0[0] > n1[0]: q = q[::-1]; n0, n1 = n1, n0          # q runs from the lane end to the stop point
            p = q[-1]; line = q
            hd = bear(q[-2], q[-1]) if math.dist(q[-2], q[-1]) > 2 else bear(q[0], q[-1])
            if n0[0] <= 30: hit = (n0[0], n0[1], n0[2], n0[3])      # the painted line meets its lane here
            else:
                dv = (q[0][0]-p[0], q[0][1]-p[1]); Ld = math.hypot(*dv)
                hit = ray_hit(p, (dv[0]/Ld, dv[1]/Ld)) if Ld > 5 else None
    elif sid in AIPHD:
        # the chart's stand: back from the T-bar along its heading to the first lane
        p = q[0]; hd = AIPHD[sid]; b_ = math.radians(hd + 180)
        hit = ray_hit(p, (math.sin(b_), math.cos(b_)), 200)
        if hit:
            t_, e_, i_, u_ = hit; q0, q1 = segpts_of(e_, i_); line = [(q0[0] + (q1[0]-q0[0])*u_, q0[1] + (q1[1]-q0[1])*u_), p]
    else:
        p = q[0]; hit = None; hd = None
    if not hit:
        ns = nearest_seg(p)
        if ns[0] > 220: continue
        hit = (ns[0], ns[1], ns[2], ns[3])
    t, e, i, u = hit; q0, q1 = segpts_of(e, i); lq = (q0[0] + (q1[0]-q0[0])*u, q0[1] + (q1[1]-q0[1])*u)
    if hd is None: hd = bear(lq, p)
    # the painted lead-in: the mapped line from where it meets the lane; a straight one from the lane only when short.
    # None where it would cross another lane
    paint = [lq] + (line[1:] if line else [p]) if line or math.dist(p, lq) <= 45 else None
    splits.append((sid, hit))
    if sid in outs: splits.append((sid + '>', outs[sid][1]))
    gates.append([sid, term(sid), [r1(p[0]), r1(p[1])], hit, round(hd, 1), [[r1(x) for x in pt] for pt in paint] if paint else 0])
byedge = collections.defaultdict(list)
for sid, (t, e, i, u) in splits: byedge[id(e)].append((i + u, sid, e))
newedges, gnode, POS = [], {}, {}
for e in edges:
    lst = sorted(byedge.get(id(e), []))
    if not lst: newedges.append(e); continue
    pl = [NODE[inv[e[0]]]] + [tuple(p) for p in e[3]] + [NODE[inv[e[1]]]]
    prev, mids, k = e[0], [], 0
    for idx in range(len(pl) - 1):
        while k < len(lst) and lst[k][0] <= idx + 1:
            f = lst[k][0] - idx; q0, q1 = pl[idx], pl[idx+1]; q = (q0[0] + (q1[0]-q0[0])*f, q0[1] + (q1[1]-q0[1])*f)
            sid = lst[k][1]
            if mids == [] and prev in POS and math.dist(POS[prev], q) < 4: gnode[sid] = prev; k += 1; continue
            if mids == [] and prev not in POS and math.dist(NODE[inv[prev]], q) < 3: gnode[sid] = prev; k += 1; continue
            nn = 's' + sid
            nodes.append([nn, r1(q[0]), r1(q[1])]); POS[nn] = q
            newedges.append([prev, nn, e[2], [[r1(x) for x in m] for m in mids]] + e[4:]); prev, mids = nn, []; gnode[sid] = nn; k += 1
        if idx + 1 < len(pl) - 1: mids.append(pl[idx+1])
    newedges.append([prev, e[1], e[2], [[r1(x) for x in m] for m in mids]] + e[4:])
    for j in range(k, len(lst)): gnode[lst[j][1]] = e[1]
edges = newedges
for gt in gates:
    gt[3] = gnode[gt[0]]
    gt.append([gnode[gt[0] + '>'], [[r1(x) for x in pt] for pt in outs[gt[0]][0]]] if gt[0] in outs and (gt[0] + '>') in gnode else 0)
edges = add_crossovers(edges, nodes, gates, r1)
# lane stubs past the last stand (the East Apron's ends, taxiway P beyond 208, E beyond 1B, H west of 308): pruned back to
# the stand, holding point or junction before them
_keep = set(gnode.values()) | {h[0] for h in holds.values()} | {i[1] for i in ihps} | {h[1] for h in holds.values()}
while True:
    deg = collections.Counter(x for e in edges for x in e[:2])
    dead = {n for n, c in deg.items() if c == 1 and n not in _keep}
    if not dead: break
    edges = [e for e in edges if e[0] not in dead and e[1] not in dead]
_PN = {n[0]: (n[1], n[2]) for n in nodes}
for e in edges: e[3] = [q for q in e[3] if math.dist(q, _PN[e[0]]) > 0.5 and math.dist(q, _PN[e[1]]) > 0.5]   # no mid point on an end
_used = {x for e in edges for x in e[:2]} | {h[0] for h in holds.values()}
nodes = [n for n in nodes if n[0] in _used]
# ── aprons, buildings, hangars
def ring(pts): return [[r1(x) for x in p] for p in pts]
aprons_out = [ring(p) for p in aprons]
blds = []
for w in ways:
    t = w.get('tags', {})
    if w['nodes'][0] != w['nodes'][-1]: continue
    if t.get('aeroway') in ('terminal', 'hangar') or (t.get('building') and len(w['nodes']) > 4):
        pts = ring([NODE[n] for n in w['nodes']]); xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
        area = abs(sum(pts[i][0]*pts[i-1][1] - pts[i-1][0]*pts[i][1] for i in range(len(pts))))/2
        if area < 450 or not (-4000 < xs[0] < 4000 and -4000 < ys[0] < 4000): continue
        hang = t.get('aeroway') == 'hangar' or t.get('building') == 'hangar'
        blds.append({'pts': pts, 'h': 18 if hang else 16 if t.get('aeroway') == 'terminal' else 9, **({'roof': 'hangar'} if hang else {}), **({'name': t['name']} if t.get('name') else {})})
out = {'runways': runways, 'nodes': nodes, 'edges': edges, 'rnodes': rnodes,
       'holds': {k: h[:7] + [h[8]] for k, h in holds.items()}, 'hlink': {k: h[7] for k, h in holds.items() if h[7]}, 'fil': fil, 'hs': hs,
       'gates': gates, 'ihps': [[x.replace('APRON/W2', 'W2/T3'), n] for x, n in ihps], 'aprons': aprons_out, 'buildings': blds, 'vac': VAC, 'span': SPAN, 'outs': CH['out'], 'cat23': [NID(n) for n in CAT23], 'ret': sorted(k for k in holds if k.split('~')[0] in ('H1', 'H3', 'H4')), 'quiet': [NID(n) for n in TWO], 'width': AIP['width']}
with open(OUT, 'w') as fo:
    fo.write('''// ═════════════════════════ Lisbon Humberto Delgado (LPPT): aerodrome layout ═════════════════════════
// Generated by tools/lppt_ground.py from OpenStreetMap (taxiways, holding positions, aprons, terminals, hangars) and NAV Portugal's AIP
// (runway, stand coordinates and lines, stop bars, taxiway names and widths). Positions are metres east and north of the ARP, in the same
// format as the other airports' (see egph-ground.js). cat23: the CAT II/III holding positions (pattern B); ret: the rapid exits, which have only
// that one; quiet: the second lane of a holding position both lanes share; outs: the ways out of the nose-out stands; width: taxiways, m.
const LPPT_GROUND = ''')
    fo.write(json.dumps(out, separators=(',', ':')))
    fo.write(';\nif (typeof module !== \'undefined\') module.exports = LPPT_GROUND;\n')
print('nodes', len(nodes), 'edges', len(edges), 'holds', len(holds), 'gates', len(gates), 'ihps', len(ihps), 'blds', len(blds))
for rid in FR:
    print(rid, sorted([(k, h[3], h[4], h[5], h[6]) for k, h in holds.items() if h[2] == rid], key=lambda x: x[1]))
print('names', len(collections.Counter(e[2] for e in edges)))
