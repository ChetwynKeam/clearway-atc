# Bergen Flesland (ENBR) aerodrome layout from OpenStreetMap and the AIP parking chart -> src/airports/enbr-ground.js (ENBR_GROUND: the
# taxiways, holding points and stands, in the format every airport uses; plus `heli`: the helicopter ground network)
# usage: python3 tools/enbr_ground.py tools/enbr/aerodrome.json tools/enbr/aip.json src/airports/enbr-ground.js
# aerodrome.json: OpenStreetMap elements in a trimmed form (tools/enbr/osm_fetch.py). aip.json: the runway and the helicopter landing areas.
# chart_lines.json: the stand lines and the de-icing bays of the parking chart (tools/enbr/chart_lines.py).
# One runway, 17/35, with taxiway Y beside it and W beside that, every apron east of them; helicopters use the runway and four landing
# areas (TLOF B to E) on taxiway Y. Same method as tools/egpd_ground.py.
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
RWYS = [(4767255, '17', '35', en(*T['17']), en(*T['35']), EL['17'], EL['35'])]; ENDS = AIP['ends']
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
def onC_of(R): return lambda p: abs(p[1]) < 3 and -60 < p[0] < R['L'] + 60
def onAny(p): return any(onC_of(R)(R['mo'](p)) for R in FR.values())
# ── taxi ways: OSM refs are written "A-12": the AIP says A12
def tname(r): return r.strip().upper() if r else None
CH = json.load(open(os.path.join(os.path.dirname(AIPF), 'chart_lines.json')))
taxi = [w for w in ways if tagged(w, 'taxiway') and 'geometry' in w]
taxi = [w for w in taxi if w.get('tags', {}).get('access') != 'no']
WREF = {482063825: 'APRON', 976152022: None, 976152023: None, 976152024: None, 976152027: None, 1301423351: None, 1010105573: None}   # (None: the general aviation area, a track)
taxi = [w for w in taxi if WREF.get(w['id'], 1)]
for w in taxi:
    if w['id'] in WREF: w['tags'] = {**w['tags'], 'ref': WREF[w['id']]}
# lines the map lacks, from the parking chart: joined to the nearest taxiway line (a node is put into that way where they meet)
def attach(p, only=None):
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
BAYN = {}
for k, v in CH['bays'].items():                                    # the central de-icing pad: in from W, facing east, out to U
    l = addway('bay' + k, [v['line'][0], v['stop'], v['line'][-1]], 'APRON'); BAYN[k] = l['nodes'][1]
    for j, c in enumerate(v['in']): addway('bay%sin%d' % (k, j), c[1:-1], 'APRON', attach(c[0], 'W'), l['nodes'][0])
    for j, c in enumerate(v['out']): addway('bay%sout%d' % (k, j), c[1:-1], 'APRON', l['nodes'][-1], attach(c[-1], 'U'))
# runway holding points by taxiway, A1 to A9 from the north; the intermediate ones have no names on the charts: they are called after their
# taxiway and the one they hold short of, for the program's use. Marked twice or three times in the map (a node a side): one of each is kept
RH = {9243830224: 'A1', 4749409166: 'A2', 9243764908: 'A3', 9243764907: 'A4', 9243764906: 'A5', 9243764905: 'A6', 9243764903: 'A7', 1883145131: 'A8', 1883145117: 'A9'}
HP, HIHP = dict(RH), {}
on = collections.defaultdict(set)
for w in taxi:
    for n in w['nodes']: on[n].add(w['tags'].get('ref') or 'APRON')
REFS = collections.defaultdict(list)
for w in taxi:
    if w['tags'].get('ref') and w['tags']['ref'] != 'APRON':
        for i in range(len(w['nodes'])-1): REFS[w['tags']['ref']].append((NODE[w['nodes'][i]], NODE[w['nodes'][i+1]]))
def sd(p, a, b):
    ex, ey = b[0]-a[0], b[1]-a[1]; u = max(0, min(1, ((p[0]-a[0])*ex + (p[1]-a[1])*ey)/((ex*ex + ey*ey) or 1))); return math.dist(p, (a[0]+ex*u, a[1]+ey*u))
CHI = []
for i, p in enumerate(CH['ihp']): NODE['i%d' % i] = tuple(p); CHI.append({'id': 'i%d' % i})
for e in sorted((e for e in E if e['type'] == 'node' and e.get('tags', {}).get('holding_position:type') == 'intermediate'), key=lambda e: e['id']) + CHI:
    n = e['id']; p = NODE[n]
    if any(math.dist(p, q) < 6 for q in CH['ihpDrop']): continue
    if n not in on:                                                # not on the taxiway's line in the map: put there
        q = attach(p); w = next(w for w in taxi if q in w['nodes'])
        if math.dist(NODE[q], p) > 6: print('left out', n, p); continue
        on[q].add(w['tags'].get('ref') or 'APRON'); n = q
    if any(math.dist(p, NODE[m]) < 9 for m in HIHP): continue
    me = sorted(on[n], key=lambda x: (x == 'APRON', x))[0]; o = min((x for x in REFS if x not in on[n]), key=lambda x: min(sd(p, a, b) for a, b in REFS[x]))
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
        if r1d != r2d or (h1, h2) in pairs or h1 >= h2: continue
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
# the de-icing stops are places to taxi to: their lines are split there
for n in BAYN.values():
    q = [r1(x) for x in NODE[n]]; e = next(e for e in edges if q in e[3]); i = e[3].index(q)
    edges.remove(e); edges += [[e[0], NID(n), e[2], e[3][:i]] + e[4:], [NID(n), e[1], e[2], e[3][i+1:]] + e[4:]]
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
def term(sid): n = int(re.match(r'\d+', sid)[0]); return 'S' if n <= 11 else 'T' if n <= 32 else 'N'
VAC, SPAN = {}, AIP.get('stand_span', {})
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
# ── the helicopter network: every taxiway and taxilane, with the ways over the runways, and the operators' parking spots
TLN = {}
HRW = {'1735': (4767255, '17', '35')}
R_ = FR['1735']; hrw = [{'id': '1735', 'lo': '17', 'hi': '35', 'a': [r1(x) for x in R_['a']], 'b': [r1(R_['a'][i] + R_['U'][i]*R_['L']) for i in (0, 1)], 'len': r1(R_['L']), 'w': 45, 'thr': R_['thr']}]
# the landing areas on taxiway Y: short strips along it, 23 m wide, their middle on the published point
for k, (la, lo, el) in AIP['tlof'].items():
    c = en(la, lo); n = attach(c, 'Y'); print('TLOF', k, 'from Y', r1(math.dist(c, NODE[n])), 'm'); c = NODE[n]; TLN[k] = n
    hrw.append({'id': 'T' + k, 'lo': k + '17', 'hi': k + '35', 'a': [r1(c[i] - R_['U'][i]*15) for i in (0, 1)], 'b': [r1(c[i] + R_['U'][i]*15) for i in (0, 1)], 'len': 30, 'w': 23, 'tlof': k})
# the ways to the helicopter stands: 50 to 56 from the map, 57 and 85 from the chart
for k, ref in (('57', 'W'), ('85', 'B')):
    L = CH['heli'][k]; w = addway('h' + k, L[1:], 'spot', None if k == '57' else attach(L[0], ref))
def segd(p, a, b):
    ex, ey = b[0]-a[0], b[1]-a[1]; u = max(0, min(1, ((p[0]-a[0])*ex + (p[1]-a[1])*ey)/(ex*ex + ey*ey))); return math.dist(p, (a[0]+ex*u, a[1]+ey*u))
def rwys_at(p, d): return [r['id'] for r in hrw if segd(p, r['a'], r['b']) < d]
RW_IDS = [x[0] for x in HRW.values()]
hways = taxi + [w for w in ways if tagged(w, 'taxilane') and 987916932 <= w['id'] <= 987916959] + [w for w in ways if w['id'] in RW_IDS]
for w in hways:
    if tagged(w, 'taxilane'): w['tags'] = {**w['tags'], 'ref': 'spot'}
# 57's line runs into the curve of 56's that goes south, and stops short of the stand; not painted (a 1 at the end of the edge): the way on to
# the stand, and the turn into the curve that goes north
w57 = next(w for w in taxi if w['id'] == 'h57'); _tn = {n for w in hways if tagged(w, 'taxilane') for n in w['nodes']}
_near = lambda p: min(_tn, key=lambda n: math.dist(NODE[n], p))
_fork, W57, END57 = _near(CH['heli']['57'][0]), w57['nodes'][0], w57['nodes'][-2]; w57['nodes'].insert(0, _near((262.9, -60.1)))
hu = collections.Counter(n for w in hways for n in w['nodes'])
HNAMED = dict(HP)
HTYPE = {e['id']: e['tags'].get('holding_position:type') for e in E if e['type'] == 'node' and e.get('tags', {}).get('aeroway') == 'holding_position'}
hg = {W57, END57} | {n for n, c in hu.items() if c > 1} | {n for w in hways for n in (w['nodes'][0], w['nodes'][-1])} | (set(HNAMED) & set(hu)) | set(TLN.values())
hedges = []
segname = {}
for s_ in segs: segname[(s_[4], s_[0], s_[1])] = s_[2]
for w in hways:
    rw = next((k for k, v in HRW.items() if v[0] == w['id']), None); cur = [w['nodes'][0]]
    for n in w['nodes'][1:]:
        cur.append(n)
        if n in hg:
            nm = rw and 'RWY' + rw or w['tags'].get('ref') or segname.get((w['id'], cur[0], cur[-1])) or ''
            if cur[0] != cur[-1]: hedges.append([cur[0], cur[-1], nm, [NODE[x] for x in cur[1:-1]]])
            cur = [n]
_e = next(e for e in hedges if END57 in e[:2] and w57['nodes'][-1] in e[:2]); _a, _b, _p = NODE[w57['nodes'][-3]], NODE[END57], NODE[w57['nodes'][-1]]
_l = math.dist(_a, _b); _c = (_b[0] + (_b[0]-_a[0])/_l*14, _b[1] + (_b[1]-_a[1])/_l*14); _e[:] = [END57, w57['nodes'][-1], 'spot', [tuple((1-t)**2*_b[i] + 2*t*(1-t)*_c[i] + t*t*_p[i] for i in (0, 1)) for t in [k/10 for k in range(1, 10)]], 1]
hedges.append([W57, _fork, 'spot', [], 1])
# the helicopter stands: 50 to 57 in front of the operators' hangars, 85 at the hangar up B
cand = [('HB' if k == '85' else 'HA', tuple(CH['stands'][k]), k) for k in ('50', '51', '52', '53', '54', '55', '56', '57', '85')]
spots = []; num = collections.Counter()
for k, p, sid in cand:
    num[k] += 1
    if sid in ('57', '85'):
        n = next(w for w in taxi if w['id'] == 'h' + sid)['nodes'][-1]; spots.append([sid, k, [r1(p[0]), r1(p[1])], n]); continue
    # not on a lane: a straight way on from the nearest point of one
    best = None
    for e_ in hedges:
        if e_[2] != 'spot': continue
        pl = [NODE[e_[0]]] + e_[3] + [NODE[e_[1]]]
        for i in range(len(pl) - 1):
            a, b = pl[i], pl[i+1]; ex, ey = b[0]-a[0], b[1]-a[1]; L2 = ex*ex + ey*ey
            if L2 < 1e-6: continue
            u = max(0, min(1, ((p[0]-a[0])*ex + (p[1]-a[1])*ey)/L2)); q = (a[0]+ex*u, a[1]+ey*u); d = math.dist(p, q)
            if best is None or d < best[0]: best = (d, e_, i, q)
    d, e_, i, q = best; jn = 'j' + sid; sn = 'p' + sid; NODE[jn] = q; NODE[sn] = p
    pl = [NODE[e_[0]]] + e_[3] + [NODE[e_[1]]]
    hedges.remove(e_); hedges.append([e_[0], jn, e_[2], pl[1:i+1]]); hedges.append([jn, e_[1], e_[2], pl[i+1:-1]])
    hedges.append([jn, sn, 'spot', [], 1]); spots.append([sid, k, [r1(p[0]), r1(p[1])], sn])
hid = {}
HID = lambda n: hid.setdefault(n, 'h%d' % len(hid))
hout = [[HID(a), HID(b), nm, [[r1(x), r1(y)] for x, y in mid]] + fl for a, b, nm, mid, *fl in hedges]
hholds = [[HNAMED[n], HID(n), 0] for n in HNAMED if n in hu]
for r_ in hrw:
    if 'tlof' in r_: r_['node'] = HID(TLN[r_['tlof']])
heli = {'nodes': [[HID(n), r1(NODE[n][0]), r1(NODE[n][1])] for n in list(hid)], 'edges': hout, 'holds': hholds, 'runways': hrw,
        'spots': [[a, b, c, HID(n)] for a, b, c, n in spots]}
print('heli net', len(heli['nodes']), 'nodes', len(hout), 'edges', len(hholds), 'holds', {k: v for k, v in num.items()})
out = {'runways': runways, 'nodes': nodes, 'edges': edges, 'rnodes': rnodes,
       'holds': {k: h[:7] + [h[8]] for k, h in holds.items()}, 'hlink': {k: h[7] for k, h in holds.items() if h[7]}, 'fil': fil, 'hs': hs,
       'gates': gates, 'ihps': ihps, 'aprons': aprons_out, 'buildings': blds, 'vac': VAC, 'span': SPAN, 'breaks': CH['gaps'], 'outs': CH['out'], 'paint': CH['paint'], 'noEntry': CH['noEntry'], 'bays': {k: NID(n) for k, n in BAYN.items()}, 'stops': [CH['bays'][k]['stop'] for k in CH['bays']], 'heli': heli}
with open(OUT, 'w') as fo:
    fo.write('''// ═════════════════════════ Bergen Flesland (ENBR): aerodrome layout ═════════════════════════
// Generated by tools/enbr_ground.py from OpenStreetMap (taxiways, holding positions, aprons, terminals, hangars) and Avinor's
// AIP (runway, stand coordinates, the parking chart's lines). Positions are metres east and north of the ARP. The aeroplanes'
// part is in the same format as the other airports' (see egph-ground.js); breaks: where a stand's line is broken on the chart,
// metres along it; outs: the ways out of the taxi-in, taxi-out stands; paint: other painted lines; bays: the de-icing pad's
// stops; heli: the helicopter ground network that src/heli.js drives (see egpd-ground.js), with the landing areas on taxiway Y
// (tlof) among its runways.
const ENBR_GROUND = ''')
    fo.write(json.dumps(out, separators=(',', ':')))
    fo.write(';\nif (typeof module !== \'undefined\') module.exports = ENBR_GROUND;\n')
print('nodes', len(nodes), 'edges', len(edges), 'holds', len(holds), 'gates', len(gates), 'ihps', len(ihps), 'blds', len(blds))
for rid in FR:
    print(rid, sorted([(k, h[3], h[4], h[5], h[6]) for k, h in holds.items() if h[2] == rid], key=lambda x: x[1]))
print('names', len(collections.Counter(e[2] for e in edges)))
