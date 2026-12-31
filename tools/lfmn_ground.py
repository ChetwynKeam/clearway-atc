# Nice Cote d'Azur (LFMN) aerodrome layout from OpenStreetMap + the French AIP -> src/airports/lfmn-ground.js
# usage: python3 tools/lfmn_ground.py tools/lfmn/aerodrome.json tools/lfmn/aip.json src/airports/lfmn-ground.js
# aerodrome.json: OpenStreetMap elements in a trimmed form (tools/lfmn/osm_fetch.py). aip.json: runway ends, thresholds, stand
# coordinates, helicopter pads and stands. Two parallel runways 310 m apart: 04L/22R (inner, landings) and 04R/22L (outer,
# take-offs), each with its own frame, holding points and crossings; Helistation Mike south of both. Same method as
# tools/egcc_ground.py, plus the stands taxied through forwards (31-39, 49-53, 61-77, and the business jets' 1B-1Q).
import json, math, re, sys, collections
OSM, AIPF, OUT = sys.argv[1:4]
AIP = json.load(open(AIPF)); A = tuple(AIP['arp'])
KX = 60*1852*math.cos(math.radians(A[0])); KY = 60*1852
def en(lat, lon): return ((lon - A[1])*KX, (lat - A[0])*KY)
r1 = lambda v: round(v, 1)
E = json.load(open(OSM))['elements']
NODE = {}
for e in E:
    if e['type'] == 'node': NODE[e['id']] = en(e['lat'], e['lon'])
for e in E:
    if e['type'] == 'way': e['nodes'] = [n for n in e['nodes'] if n in NODE]; e['geometry'] = True
ways = [e for e in E if e['type'] == 'way']
def tagged(w, *k): return w.get('tags', {}).get('aeroway') in k
T, X, EL = AIP['thr'], AIP['ends'], AIP['elev']
runways, FR = [], {}
for wid, lo, hi in ((4696424, '04L', '22R'), (4696419, '04R', '22L')):
    a, b = en(*X[lo]), en(*X[hi]); L = math.dist(a, b); U = ((b[0]-a[0])/L, (b[1]-a[1])/L); N = (-U[1], U[0])
    mo = (lambda a, U, N: lambda p: ((p[0]-a[0])*U[0] + (p[1]-a[1])*U[1], (p[0]-a[0])*N[0] + (p[1]-a[1])*N[1]))(a, U, N)
    thr = {k: r1(min(L, max(0, mo(en(*T[k]))[0]))) for k in (lo, hi)}; rid = lo + hi
    print(rid, 'len', r1(L), 'thr', thr)
    runways.append({'id': rid, 'lo': lo, 'hi': hi, 'a': [r1(a[0]), r1(a[1])], 'b': [r1(b[0]), r1(b[1])], 'len': r1(L), 'thr': thr, 'elev': {lo: EL[lo], hi: EL[hi]}})
    FR[rid] = {'a': a, 'U': U, 'N': N, 'L': L, 'mo': mo, 'thr': thr, 'lo': lo, 'hi': hi, 'way': wid}
RW_WAYS = {R['way'] for R in FR.values()}
def onC_of(R): return lambda p: abs(p[1]) < 3 and -60 < p[0] < R['L'] + 60
def onAny(p): return any(onC_of(R)(R['mo'](p)) for R in FR.values())
# ── taxi ways: OSM refs are written "A-12": the AIP says A12
def tname(r):
    if not r: return None
    r = r.strip().upper()
    m = re.match(r'^LINK (\d+)$', r)
    if m: return 'LINK' + m[1]                                      # Link 1 to Link 5 (spoken "Link 4")
    r = re.sub(r' (BLUE|ORANGE)$', '', r)                           # the dual-function lanes NA, NB and Z: blue and orange lines
    r = re.sub(r'^EXIT ', '', r)                                    # "Exit AE", "Exit BD"
    if 'APRON' in r or 'TURNING' in r: return 'APRON'                # Fairey's Apron, the Juliet and mid turning circles
    r = re.sub(r'^([A-Z]+)-?(\d+)(-\d+)?$', r'\1\2', r).replace('-', '').replace(' ', '')
    return r
taxi = [w for w in ways if tagged(w, 'taxiway', 'taxilane') and 'geometry' in w]
HELIW = range(1167529549, 1167529564)                             # Helistation Mike's lanes: their own network, below
for w in taxi:
    if w['id'] == 132693716: w['tags'] = {**w['tags'], 'ref': 'K'}   # Kilo, the business apron's lane: round from the end of Uniform
taxi = [w for w in taxi if w['id'] not in HELIW and w['id'] not in (1225036085, 1225037320)]   # (tight extra curves back onto the runway at F1 and G1)
_new = [0]
def insert(w, i, p):
    _new[0] -= 1; NODE[_new[0]] = p; w['nodes'].insert(i + 1, _new[0]); return _new[0]
# a taxiway that runs straight over a runway: a point on the centreline
for w in taxi:
    for R in FR.values():
        i = 0
        while i < len(w['nodes']) - 1:
            p, q = R['mo'](NODE[w['nodes'][i]]), R['mo'](NODE[w['nodes'][i+1]])
            if p[1]*q[1] < 0 and min(abs(p[1]), abs(q[1])) > 0.5 and 0 < p[0] < R['L']:
                k = p[1]/(p[1] - q[1]); P0, P1 = NODE[w['nodes'][i]], NODE[w['nodes'][i+1]]
                insert(w, i, (P0[0] + (P1[0]-P0[0])*k, P0[1] + (P1[1]-P0[1])*k)); i += 1
            i += 1
# holding positions: unnamed on the map, or named after the taxiway beyond, by the AIP's names (AD 2 LFMN, aerodrome and
# ground movement charts)
NAMES = {29862011: 'V', 1459329507: 'A2', 1459329516: 'A2', 29862005: 'B1', 30579875: 'EY', 1459329574: 'B3', 1459329712: 'EF', 3977009863: 'EB',
         7417912288: 'EY', 30012925: 'Y', 3976123389: 'EG', 12948895659: 'G'}
INTER = {30012925, 12948895659}                                    # intermediate holding points, not at a runway
HP = {e['id']: NAMES.get(e['id']) or tname(e['tags'].get('ref')) for e in E if e['type'] == 'node' and e.get('tags', {}).get('aeroway') == 'holding_position'}
# Echo Bravo and Echo Foxtrot lead only off 04R/22L: no holding point is painted there. A point 91 m out stands in for one, so
# that an aircraft is clear of the runway once past it
EXIT_ONLY = {}
for w in taxi:
    if w['tags'].get('ref') not in ('EB', 'EF'): continue
    R = FR['04R22L']
    for i in range(len(w['nodes']) - 1):
        p, q = R['mo'](NODE[w['nodes'][i]]), R['mo'](NODE[w['nodes'][i+1]])
        if (p[1] - 91)*(q[1] - 91) < 0:
            k = (91 - p[1])/(q[1] - p[1]); P0, P1 = NODE[w['nodes'][i]], NODE[w['nodes'][i+1]]
            n = insert(w, i, (P0[0] + (P1[0]-P0[0])*k, P0[1] + (P1[1]-P0[1])*k)); HP[n] = w['tags']['ref']; EXIT_ONLY[n] = 1; break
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
        for m in e.get('members', []):
            if m.get('role') == 'outer' and 'geometry' in m: aprons.append([en(g['lat'], g['lon']) for g in m['geometry']])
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
        na = [t[2] for t in adj[s[0]] if t is not s and t[2] and t[2] != 'APRON']; nb = [t[2] for t in adj[s[1]] if t is not s and t[2] and t[2] != 'APRON']
        common = [x for x in na if x in nb]
        if common: s[2] = common[0]
        elif it >= 1 and (na or nb): s[2] = (nb or na)[0]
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
for n in HP:
    if n not in use or n in INTER: continue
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
            m0 = f[0][0]; endr = lo if m0 < 250 and hp_m < 60 else hi if m0 > R['L'] - 260 and hp_m > R['L'] - 260 else ''
            if endr: dirs = [lo, hi]
            elif hairpin(Pp): dirs = []                  # it doubles back between the runway and the hold: no way off (or on) there
            if h in EXIT_ONLY: dirs = [lo] if d > 0 else [hi]; endr = ''
            if ref == 'EY' and rid == '04R22L': dirs = [lo] if d > 0 else [hi]
            if rid == '04L22R' and ref in ('A2', 'B2', 'C2', 'G2', 'V', 'EB', 'EF', 'EY') : dirs = []   # over this runway only: no turning off it (AD 2.20)
            cnt[ref] += 1; key = ref if cnt[ref] == 1 else '%s~%d' % (ref, cnt[ref])
            rn = 'R%d' % len(rnodes); fe, fn = (a[0] + U[0]*f[-1][0] + N[0]*f[-1][1], a[1] + U[1]*f[-1][0] + N[1]*f[-1][1])
            rnodes.append([rn, r1(fe), r1(fn)])
            hp = mo(NODE[h])
            tws = [t[2] or 'APRON' for t in used]; tw = next((t for t in tws if t != 'APRON'), ref)
            holds[key] = [NID(h), rn, rid, r1(hp[0]), r1(hp[1]), ','.join(dirs), endr, [[r1(m), r1(o)] for m, o in rest], tw]
            fil[key] = [[r1(m), r1(o)] for m, o in f]
            paths.append((h, f[0], key, rid))
# a holding point short of a junction between the hold and the runway:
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
# of the ways over between two holding points, the shortest (straight over at Hotel, not out along the runway and back)
xedges, XN, best = [], {}, {}
def flen(k): q = fil[k] + holds[k][7]; return sum(math.dist(q[i], q[i+1]) for i in range(len(q) - 1))
for h1, c1, k1, r1d in paths:
    for h2, c2, k2, r2d in paths:
        mo = FR[r1d]['mo']
        if r1d == r2d and h1 < h2 and abs(c1[0] - c2[0]) < 15 and mo(NODE[h1])[1]*mo(NODE[h2])[1] < 0:
            L = flen(k1) + flen(k2)
            if (h1, h2) not in best or L < best[h1, h2][0]: best[h1, h2] = (L, c1, k1, k2, r1d)
for (h1, h2), (L, c1, k1, k2, r1d) in best.items():
    x = 'x%d' % len(XN); a, U, N = FR[r1d]['a'], FR[r1d]['U'], FR[r1d]['N']; XN[x] = (a[0] + U[0]*c1[0], a[1] + U[1]*c1[0])
    print('crossing', k1, k2, round(L), round(c1[0]))
    for h, k in ((h1, k1), (h2, k2)):
        xedges.append([x, NID(h), holds[k][8], [[r1(a[0] + U[0]*m + N[0]*o), r1(a[1] + U[1]*m + N[1]*o)] for m, o in (fil[k] + holds[k][7])[1:]]])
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
# ── stands: every painted stand line (the map's follow the AIP's published stop points to a metre or two). `fwd` stands are left
# forwards, without a push: 31-39, 49, 61-77 in from Tango, out onto Uniform; 51, 53 the other way; the business jets' start-up
# stands 1B-1Q by the painted curve onto Kilo. The rest are nose-in with a push back.
SKIP = {'1A', '35A'}                                              # mapped, not on the AIP's parking chart
INS = {k: en(*v) for k, v in AIP['ins'].items()}
LN = collections.defaultdict(list)
for w in ways:
    r = (w.get('tags', {}).get('ref') or '').replace(' ', '').rstrip(';')
    if not tagged(w, 'parking_position') or not r or len(w['nodes']) < 2: continue
    LN[r].append([NODE[n] for n in w['nodes']])
plen = lambda q: sum(math.dist(q[i], q[i+1]) for i in range(len(q)-1))
th = math.atan2(*FR['04L22R']['U'])                                # the runways' direction; XY: metres along it and to its left, from the ARP
def XY(p): return (p[0]*math.sin(th) + p[1]*math.cos(th), -p[0]*math.cos(th) + p[1]*math.sin(th))
def UN(x, y): return (x*math.sin(th) - y*math.cos(th), x*math.cos(th) + y*math.sin(th))
def num(s): m = re.search(r'\d+', s); return int(m[0]) if m else 1
def kind(s):
    if s[0] == 'K': return 'K'
    n = num(s)
    if n == 1 or s in 'XYZ': return 'J'
    if n in (51, 53): return 'N'
    if n in (31, 33, 35, 37, 39, 49) or 61 <= n <= 77 and n % 2: return 'S'
    return 'P'
def term(s):
    k, n = kind(s), num(s)
    return 'K' if k in 'KJ' else 'R' if k in 'NS' or n % 2 else '2' if n >= 40 else '1'
A380 = {'2B', '17', '52B', '54B', '56B'}
def span(s):
    if s in A380: return 80
    if kind(s) in 'KJ': return 30
    if s in ('26', '28'): return 29
    c = s[-1]
    return 65 if c in 'BL' else 29 if c in 'DEF' else 52 if s == '13' else 36
def bear(a, b): return math.degrees(math.atan2(b[0]-a[0], b[1]-a[1])) % 360
def lane(p, names):
    """the nearest point of the taxiways named"""
    best = None
    for e, i, q0, q1 in segpts:
        if e[2] not in names: continue
        ex, ey = q1[0]-q0[0], q1[1]-q0[1]; LL = ex*ex + ey*ey or 1; u = max(0, min(1, ((p[0]-q0[0])*ex + (p[1]-q0[1])*ey)/LL))
        q = (q0[0] + ex*u, q0[1] + ey*u); d = math.dist(p, q)
        if best is None or d < best[0]: best = (d, e, i, u, q)
    return best
def off(hit, d):
    """a point d metres along the lane from a hit, on whatever edge it falls"""
    e, i = hit[1], hit[2]; q0, q1 = segpts_of(e, i); L = math.dist(q0, q1) or 1; v = ((q1[0]-q0[0])/L, (q1[1]-q0[1])/L)
    return lane((hit[4][0] + v[0]*d, hit[4][1] + v[1]*d), {e[2]}), v
ALL = {e[2] for e in edges}
stands = {}
for sid, ls in LN.items():
    q = max(ls, key=plen); k = kind(sid)
    if sid in 'XYZ' or sid in SKIP: continue
    if sid == '17':                                                 # two mapped pieces: in from the corner of Delta and Tango
        a, b = sorted(ls, key=plen)[-2:]; pts = min(([*x, *y] for x in (a, a[::-1]) for y in (b, b[::-1])), key=plen); q = pts
    ins = INS.get(sid) or INS.get(re.sub('^1', '01', sid))
    stands[sid] = [k, q, ins]
stands['2L'] = ['P', [UN(258, -110), UN(198, -45), UN(198, -43)], INS.get('2L')]
gates, splits, outs, spurs = [], [], {}, []
def arc(p0, p1, p2, n=6): return [tuple((1-t)**2*p0[j] + 2*t*(1-t)*p1[j] + t*t*p2[j] for j in (0, 1)) for t in [i/n for i in range(1, n)]]
def spur(sid, p, hd, names):
    """the way on from a stand left forwards: straight on along its line, then a curve each way onto the lane"""
    b = math.radians(hd); d = (math.sin(b), math.cos(b)); hit = None
    for e, i, q0, q1 in segpts:
        if e[2] not in names: continue
        ex, ey = q1[0]-q0[0], q1[1]-q0[1]; den = d[0]*ey - d[1]*ex
        if abs(den) < 1e-9: continue
        t = ((q0[0]-p[0])*ey - (q0[1]-p[1])*ex)/den; u = ((q0[0]-p[0])*d[1] - (q0[1]-p[1])*d[0])/den
        if 5 < t < 160 and -.001 <= u <= 1.001 and (hit is None or t < hit[0]): hit = (t, e, i, u, (p[0] + d[0]*t, p[1] + d[1]*t))
    if not hit: print('no way out', sid); return
    R = min(32, hit[0] - 8); q = (hit[4][0] - d[0]*R, hit[4][1] - d[1]*R); qn = 'q' + sid
    outs[sid] = (qn, [p, q]); spurs.append((qn, q, hit, R))
    for w_, sg in (('a', -1), ('b', 1)):
        h2, _ = off(hit, sg*R)
        if h2[0] < 2: splits.append((sid + '>' + w_, h2)); spurs[-1] += ((sid + '>' + w_, arc(q, hit[4], h2[4])),)
    if len(spurs[-1]) == 4: splits.append((sid + '>', (0, *hit[1:]))); spurs[-1] += ((sid + '>', []),)      # by a junction: straight onto the lane
for sid, (k, q, ins) in sorted(stands.items(), key=lambda kv: (num(kv[0]), kv[0])):
    if k == 'J':
        # start near Uniform, nose towards Kilo, away along the painted curve
        if lane(q[0], {'U'})[0] > lane(q[-1], {'U'})[0]: q = q[::-1]
        p = ins or q[1]; j = min(range(len(q)), key=lambda i: math.dist(q[i], p))
        hd = bear(q[0], p); lh = lane(q[0], {'U'}); hit = lh; line = None; fin = q[-1]
        n1 = lane(fin, {'K'})
        rest = [x for x in q[1:] if math.dist(x, p) > 3 and (x[0]-p[0])*math.sin(math.radians(hd)) + (x[1]-p[1])*math.cos(math.radians(hd)) > -1]
        outs[sid] = (sid + '>', [p] + rest + ([n1[4]] if n1[0] > 1 else [])); splits.append((sid + '>', n1)); paint = 0
    else:
        if ins and math.dist(q[0], ins) < math.dist(q[-1], ins): q = q[::-1]
        elif not ins:
            n0, n1 = nearest_seg(q[0]), nearest_seg(q[-1])
            if n0[0] > n1[0]: q = q[::-1]
        p = ins if ins and math.dist(ins, q[-1]) < 12 else q[-1]
        if not ins and num(sid) in (19, 21, 23, 25, 41, 43, 45, 47):   # the lines are painted on to the service road between the two rows
            L_ = math.dist(q[-2], p); p = (p[0] + (q[-2][0]-p[0])*10/L_, p[1] + (q[-2][1]-p[1])*10/L_)
        q = q[:-1] + [p]
        hd = bear(q[-2], p) if math.dist(q[-2], p) > 6 or len(q) < 3 else bear(q[-3], p)
        names = {'T'} if k == 'S' else {'U'} if k == 'N' else ALL
        if k == 'K': names = {'K', 'U'}
        dv = (q[0][0]-q[1][0], q[0][1]-q[1][1]); Ld = math.hypot(*dv); h_ = ray_hit((q[0][0] - dv[0]/Ld*6, q[0][1] - dv[1]/Ld*6), (dv[0]/Ld, dv[1]/Ld), 46); n0 = lane(q[0], names)
        if h_ and h_[1][2] in names: a_, b_ = segpts_of(h_[1], h_[2]); hit = (h_[0], h_[1], h_[2], h_[3], (a_[0] + (b_[0]-a_[0])*h_[3], a_[1] + (b_[1]-a_[1])*h_[3]))
        else: hit = n0
        if n0[0] < 4: hit = n0
        if hit[0] > 90: print('far from a lane', sid, hit[0]); continue
        line = ([hit[4]] if math.dist(hit[4], q[0]) > 1 else []) + q; paint = line
        if k in 'SN': spur(sid, p, hd, {'U'} if k == 'S' else {'T'})
    splits.append((sid, hit))
    gates.append([sid, term(sid), [r1(p[0]), r1(p[1])], hit, round(hd, 1), [[r1(x) for x in pt] for pt in paint] if paint else 0])
# Kilo's painted spots overlap from one aircraft size to the next: a row of those that fit side by side, 30 m aircraft
# which stands cannot be used together: their rectangles (span by length, for the largest type each takes) overlap
LEN = {80: 73, 65: 70, 52: 55, 36: 40, 30: 30, 29: 29}
def rect(g):
    s_, L = span(g[0]) + 2, LEN[span(g[0])]; b = math.radians(g[4]); f = (math.sin(b), math.cos(b)); r_ = (f[1], -f[0]); p = g[2]
    return [(p[0] - f[0]*l + r_[0]*w_, p[1] - f[1]*l + r_[1]*w_) for l, w_ in ((0, -s_/2), (0, s_/2), (L, s_/2), (L, -s_/2))]
def pen(P1, P2):
    m = 1e9
    for P_ in (P1, P2):
        for i in range(2):
            a, b = P_[i], P_[i+1]; L = math.dist(a, b); n = (-(b[1]-a[1])/L, (b[0]-a[0])/L); u = [x[0]*n[0] + x[1]*n[1] for x in P1]; v = [x[0]*n[0] + x[1]*n[1] for x in P2]
            m = min(m, min(max(u), max(v)) - max(min(u), min(v)))
    return m
KEEPK = []
for g_ in [g_ for g_ in gates if g_[0][0] == 'K']:
    if all(pen(rect(g_), rect(k_)) < 1 for k_ in KEEPK): KEEPK.append(g_)
gates = [g_ for g_ in gates if g_[0][0] != 'K' or g_ in KEEPK]; splits = [s_ for s_ in splits if s_[0][0] != 'K' or s_[0] in [k_[0] for k_ in KEEPK]]
print('kilo spots', [k_[0] for k_ in KEEPK])
VAC = collections.defaultdict(list); RC = {g_[0]: rect(g_) for g_ in gates}
for i, g1 in enumerate(gates):
    for g2 in gates[i+1:]:
        if math.dist(g1[2], g2[2]) < 130 and pen(RC[g1[0]], RC[g2[0]]) > 3: VAC[g1[0]].append(g2[0])
SPAN = {g_[0]: span(g_[0]) for g_ in gates}
byedge = collections.defaultdict(list)
for sid, h in splits: byedge[id(h[1])].append((h[2] + h[3], sid, h[1]))
newedges, gnode, POS = [], {}, {}
for e in edges:
    lst = sorted(byedge.get(id(e), []), key=lambda x: x[:2])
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
            newedges.append([prev, nn, e[2], [[r1(x) for x in m] for m in mids]]); prev, mids = nn, []; gnode[sid] = nn; k += 1
        if idx + 1 < len(pl) - 1: mids.append(pl[idx+1])
    newedges.append([prev, e[1], e[2], [[r1(x) for x in m] for m in mids]])
    for j in range(k, len(lst)): gnode[lst[j][1]] = e[1]
edges = newedges
for sp in spurs:
    nodes.append([sp[0], r1(sp[1][0]), r1(sp[1][1])])
    for key, c in sp[4:]: edges.append([sp[0], gnode[key], 'APRON', [[r1(x) for x in m] for m in c], 'x'])
for gt in gates:
    gt[3] = gnode[gt[0]]; o = outs.get(gt[0])
    gt.append([gnode.get(o[0], o[0]), [[r1(x) for x in pt] for pt in o[1]]] if o else 0)
_keep = set(gnode.values()) | {h[0] for h in holds.values()} | {i[1] for i in ihps} | {h[1] for h in holds.values()} | {s_[0] for s_ in spurs}
while True:
    deg = collections.Counter(x for e in edges for x in e[:2])
    dead = {n for n, c in deg.items() if c == 1 and n not in _keep}
    if not dead: break
    print('stubs pruned', len(dead)); edges = [e for e in edges if e[0] not in dead and e[1] not in dead]
_PN = {n[0]: (n[1], n[2]) for n in nodes}
for e in edges: e[3] = [q for q in e[3] if math.dist(q, _PN[e[0]]) > 0.5 and math.dist(q, _PN[e[1]]) > 0.5]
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
        if area < 450 or not (-2600 < xs[0] < 2600 and -2600 < ys[0] < 2600): continue
        hang = t.get('aeroway') == 'hangar' or t.get('building') == 'hangar'
        blds.append({'pts': pts, 'h': 18 if hang else 16 if t.get('aeroway') == 'terminal' else 9, **({'roof': 'hangar'} if hang else {}), **({'name': t['name']} if t.get('name') else {})})
# ── Helistation Mike: the main taxilane between the two pads, a lane to each of the 14 stands with a painted curve each way
hn, he = {}, []
def H(p):
    for k, q in hn.items():
        if math.dist(p, q) < 1.5: return k
    k = 'h%d' % len(hn); hn[k] = p; return k
FM = FR['04R22L']; hmo = FM['mo']
def hen(m, o): return (FM['a'][0] + FM['U'][0]*m + FM['N'][0]*o, FM['a'][1] + FM['U'][1]*m + FM['N'][1]*o)
MS, ME = hmo(en(*AIP['fato']['MS'])), hmo(en(*AIP['fato']['ME'])); HS_ = {k: hmo(en(*v)) for k, v in AIP['helistands'].items()}
LY, C = -288.2, 12.
main, spots = [], []                                               # main: the points along the main lane, west to east
me_link = [hen(*p) for p in ((986, LY), (985.3, -321), (988, -329), (995, -335))]
stops = [(MS[0], 'MS')]
for k, (m, o) in HS_.items():
    stops += [(m - C, k + 'a'), (m, k), (m + C, k + 'b')] if k != '14' else [(m - C, '14a')]
stops += [(986 - C, 'MEa'), (986, 'MEx'), (986 + C, 'MEb')]
stops.sort(); pos = {}
for m, k in stops: pos[k] = H(hen(m, LY if k != 'MS' else MS[1]))
for (m0, k0), (m1, k1) in zip(stops, stops[1:]):
    if pos[k0] != pos[k1]: he.append([pos[k0], pos[k1], 'MAIN', []])
for k, (m, o) in HS_.items():
    s_ = H(en(*AIP['helistands'][k])); spots.append([k, 'M', [r1(x) for x in en(*AIP['helistands'][k])], s_])
    if k == '14': he.append([s_, pos['14a'], 'spot', [[r1(x) for x in q] for q in [hen(m, LY + C)] + arc(hen(m, LY + C), hen(m, LY), hen(m - C, LY))]]); continue
    j = H(hen(m, LY + C)); he += [[s_, j, 'spot', []], [j, pos[k], 'spot', []]]
    for c, sg in (('a', -1), ('b', 1)): he.append([j, pos[k + c], 'spot', [[r1(x) for x in q] for q in arc(hen(m, LY + C), hen(m, LY), hen(m + sg*C, LY))]])
j = H(hen(985.7, LY - C)); me_ = H(en(*AIP['fato']['ME']))
he += [[j, pos['MEx'], 'ME', []], [j, me_, 'ME', [[r1(x) for x in q] for q in me_link[1:]]]]
for c, sg in (('a', -1), ('b', 1)): he.append([j, pos['ME' + c], 'ME', [[r1(x) for x in q] for q in arc(hen(985.7, LY - C), hen(985.7, LY), hen(986 + sg*C, LY))]])
heli = {'nodes': [[k, r1(p[0]), r1(p[1])] for k, p in hn.items()], 'edges': he, 'holds': [], 'spots': spots,
        'pads': [{'id': k, 'node': n_, 'p': [r1(x) for x in en(*AIP['fato'][k])], 'w': 29.2, 'tlof': 16.2} for k, n_ in (('MS', pos['MS']), ('ME', me_))], 'crs': r1(math.degrees(th))}
out = {'runways': runways, 'nodes': nodes, 'edges': edges, 'rnodes': rnodes,
       'holds': {k: h[:7] + [h[8]] for k, h in holds.items()}, 'hlink': {k: h[7] for k, h in holds.items() if h[7]}, 'fil': fil, 'hs': hs, 'exitOnly': [nid[n] for n in EXIT_ONLY if n in nid],
       'gates': gates, 'ihps': ihps, 'aprons': aprons_out, 'buildings': blds, 'vac': VAC, 'span': SPAN, 'heli': heli}
with open(OUT, 'w') as fo:
    fo.write('''// ═════════════════════════ Nice Cote d'Azur (LFMN): aerodrome layout ═════════════════════════
// Generated by tools/lfmn_ground.py from OpenStreetMap (taxiways, holding positions, stand lines, aprons, terminals) with the
// French AIP's runway ends, thresholds, stand coordinates and helicopter pads. Positions are metres east and north of the ARP.
// Same format as egcc-ground.js; gates also carry [6] the way out of a stand left forwards ([node, points]), vac the stands that
// cannot be used together, span the widest wingspan each takes, exitOnly the points with no holding position painted, and heli
// Helistation Mike: nodes, edges [a, b, lane, points], pads (MS, ME) and spots [stand, apron, position, node].
const LFMN_GROUND = ''')
    fo.write(json.dumps(out, separators=(',', ':')))
    fo.write(';\nif (typeof module !== \'undefined\') module.exports = LFMN_GROUND;\n')
print('nodes', len(nodes), 'edges', len(edges), 'holds', len(holds), 'gates', len(gates), 'ihps', len(ihps), 'blds', len(blds))
for rid in FR:
    print(rid, sorted([(k, h[3], h[4], h[5], h[6]) for k, h in holds.items() if h[2] == rid], key=lambda x: x[1]))
print('names', collections.Counter(e[2] for e in edges)); print('vac', dict(VAC))
