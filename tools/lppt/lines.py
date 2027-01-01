# Lisbon (LPPT): what the ground builder needs from the four parking charts -> tools/lppt/chart_lines.json
# usage: python3 tools/lppt/lines.py <charts.json from charts.py> tools/lppt/aerodrome.json tools/lppt/chart_lines.json
# stands: the published stop points (metres east and north of the ARP). lead: each stand's line from its lane to the stop point; OpenStreetMap's
# parking lines lie on the charts' (within a line's width, checked for all 83), so they give the run from the lane, and the chart's own line is
# used where it bends (602, 605, 608, 705, 706). out: the ways out of the nose-out stands 701 to 703, on to D. bars: the stop bars and
# intermediate holding positions, one end to the other. Every stand line and taxi line on these charts is solid: the charts' only dashed lines
# are service road edges, and the dots in front of stands 104 to 147 are the stand guidance lights. So nothing here is marked dashed.
import json, math, sys
C, E = json.load(open(sys.argv[1])), json.load(open(sys.argv[2]))['elements']
A = (38 + 46/60 + 27/3600, -(9 + 8/60 + 3/3600)); KX = 60*1852*math.cos(math.radians(A[0])); KY = 60*1852
N = {e['id']: ((e['lon'] - A[1])*KX, (e['lat'] - A[0])*KY) for e in E if e['type'] == 'node'}
r1 = lambda v: round(v, 1)
ST = {k: v for c in C.values() for k, v in c['stands'].items()}
def proj(a, b, p): L = math.dist(a, b); u = ((b[0]-a[0])/L, (b[1]-a[1])/L); t = (p[0]-a[0])*u[0] + (p[1]-a[1])*u[1]; return (a[0] + u[0]*t, a[1] + u[1]*t)
OSML = {}
for e in E:
    if e['type'] == 'way' and e['tags'].get('aeroway') == 'parking_position' and e['tags'].get('ref') in ST:
        k = e['tags']['ref']; q = [N[n] for n in e['nodes'] if n in N]; s = ST[k]
        if math.dist(q[0], s) < math.dist(q[-1], s): q = q[::-1]
        if k not in OSML or math.dist(q[-1], s) < math.dist(OSML[k][-1], s): OSML[k] = q
BENT = {'602': [[-139.6, -213.9], [-133.5, -243.3]], '605': [[-210.2, -229.0], [-208.1, -238.7]], '608': [[-293.8, -241.5]],   # the chart's corners
        '705': [[186.7, 498.9]], '706': [[197.3, 432.1], [201.1, 437.4]]}
lead = {}
for k, s in ST.items():
    q = OSML[k]
    lead[k] = [q[0]] + BENT[k] + [s] if k in BENT else q[:-1] + [proj(q[-2], q[-1], s)]
    off = math.dist(lead[k][-1], s)
    if off > 3: print('off the line', k, r1(off))
# 701 to 703 stand nose out to D: round to the right on to it, towards W1
Dw = [N[n] for e in E if e['type'] == 'way' and e['tags'].get('ref') == 'D' for n in e['nodes'] if n in N]
Da, Db = next((a, b) for a, b in zip(Dw, Dw[1:]) if math.dist(a, b) > 60)
if Da[1] < Db[1]: Da, Db = Db, Da                                 # Da: the north end
out = {}
for k in ('701', '702', '703'):
    a, b = lead[k][-2], lead[k][-1]; ux, uy = b[0]-a[0], b[1]-a[1]; vx, vy = Db[0]-Da[0], Db[1]-Da[1]; den = ux*vy - uy*vx
    t = ((Da[0]-b[0])*vy - (Da[1]-b[1])*vx)/den; I = (b[0] + ux*t, b[1] + uy*t); L = math.hypot(vx, vy); d = min(30, math.dist(b, I)); T = (I[0] + vx/L*d, I[1] + vy/L*d); S = (I[0] - ux/math.hypot(ux, uy)*d, I[1] - uy/math.hypot(ux, uy)*d)
    out[k] = ([b] if math.dist(b, S) > 1 else []) + [tuple((1-s)**2*S[i] + 2*s*(1-s)*I[i] + s*s*T[i] for i in (0, 1)) for s in [j/10 for j in range(11)]]
# rows of dots 5 to 7 m apart: the bars (the row in front of each stand is set apart by its spacing and its single file along the stand line)
bars = []
for pg, c in C.items():
    P = [(x, y) for x, y, r in c['dots']]; un = set(range(len(P)))
    while un:
        i = un.pop(); g, st = [i], [i]
        while st:
            a = st.pop()
            for b in list(un):
                if math.dist(P[a], P[b]) < 10: un.discard(b); g.append(b); st.append(b)
        if len(g) < 5: continue                                    # cut off at the chart's edge: whole on the next one
        q = [P[k] for k in g]; a, b = max(((a, b) for a in q for b in q), key=lambda t: math.dist(*t)); m = ((a[0]+b[0])/2, (a[1]+b[1])/2)
        o = next((o for o in bars if math.dist(o[2], m) < 14), None)
        if o:
            if len(g) > o[3]: o[:] = [a, b, m, len(g)]
            continue
        bars.append([a, b, m, len(g)])
json.dump({'_': 'tools/lppt/lines.py: AIP Portugal LPPT AD 2.24.02-1, -3, -5 and -7, metres east and north of the ARP', 'stands': ST,
           'lead': {k: [[r1(x), r1(y)] for x, y in v] for k, v in lead.items()}, 'out': {k: [[r1(x), r1(y)] for x, y in v] for k, v in out.items()},
           'bars': [[[r1(a[0]), r1(a[1])], [r1(b[0]), r1(b[1])]] for a, b, *_ in bars],
           # from the aerodrome chart (01-1), metres from the runway's 02 end: the bars on S2 and S3, and the one across H4
           'sbars': [2510, 2857, 3202, 3515]}, open(sys.argv[3], 'w'))
print(len(ST), 'stands', len(bars), 'bars')
