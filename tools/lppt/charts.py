"""Lisbon (LPPT): the lines of the AIP's four parking charts (LPPT AD 2.24.02-1, -3, -5 and -7, which are vector drawings) in metres east and
north of the ARP. Each page is pinned to the published stand coordinates on its own back (INS checkpoints, -2, -4, -6 and -8): a stand's line
ends at its checkpoint. Writes the solid black lines (taxiway centrelines and stand lines), the dot rows (stop bars, stand guidance lights) and
the checkpoints; tools/lppt/chart_lines.py picks what the game needs from them.
usage: python3 tools/lppt/charts.py <folder with the AIP's graphics> <out.json>"""
import json, math, re, sys
import numpy as np, pymupdf
A = (38 + 46/60 + 27/3600, -(9 + 8/60 + 3/3600)); KX = 60*1852*math.cos(math.radians(A[0])); KY = 60*1852
S = 1700/842                                                       # the seeds below were read off a 1700 pixel high picture
SEED = {'02-1': {'104': (1008, 1313), '126': (803, 318)}, '02-3': {'141': (595, 1492), '806': (945, 331)},
        '02-5': {'501': (812, 1101), '600': (857, 553)}, '02-7': {'209': (361, 1295), '225': (946, 1052)}}
def dms(d, m, s): return int(d) + int(m)/60 + float(s)/3600
out = {}
for page, seed in SEED.items():
    d = pymupdf.open(f'{sys.argv[1]}/LP_AD_2_LPPT_{page}_en.pdf')
    st = {m[1]: ((-dms(m[5], m[6], m[7]) - A[1])*KX, (dms(m[2], m[3], m[4]) - A[0])*KY)
          for m in re.finditer(r'\b(\d{3})\s+(\d\d)(\d\d)(\d\d\.\d\d)N (\d{3})(\d\d)(\d\d\.\d\d)W', d[1].get_text('text', sort=True))}
    lines, dots, faint, dash = [], [], [], []
    for g in d[0].get_drawings():
        pl = []
        for it in g['items']:
            if it[0] == 'l': q = [it[1], it[2]]
            elif it[0] == 'c': q = [it[1]*(1-t)**3 + it[2]*3*t*(1-t)**2 + it[3]*3*t*t*(1-t) + it[4]*t**3 for t in np.linspace(0, 1, 9)]
            else: continue
            q = [(p.x, p.y) for p in q]
            if pl and math.dist(pl[-1][-1], q[0]) < .01: pl[-1] += q[1:]
            else: pl.append(q)
        col = g['color'] and [round(x, 2) for x in g['color']]
        r = g['rect']
        if g['type'] == 'f' and max(r.width, r.height) < 3.5 and min(r.width, r.height) > .8 and not any(g['fill']): dots.append(((r.x0 + r.x1)/2, (r.y0 + r.y1)/2, r.width))
        if g['type'] != 's' or not pl: continue
        if g['dashes'] not in (None, '[] 0'): dash += [(q, col, g['dashes']) for q in pl]
        elif col == [0, 0, 0] and g['width'] > .6: lines += pl
        elif col == [0, 0, 0]: faint += pl
    ends = [p for L in lines for p in (L[0], L[-1])]
    src = {k: (x/S, y/S) for k, (x, y) in seed.items()}
    for it in range(6):
        M, b = [], []
        for k, (x, y) in src.items(): M += [[x, y, 1, 0], [-y, x, 0, 1]]; b += list(st[k])
        s = np.linalg.lstsq(np.array(M, float), np.array(b), rcond=None)[0]; m = math.hypot(s[0], s[1])
        ap = lambda p: (float(s[0]*p[0] + s[1]*p[1] + s[2]), float(s[1]*p[0] - s[0]*p[1] + s[3]))
        near = {k: min(ends, key=lambda q: math.dist(ap(q), v)) for k, v in st.items()}
        src = {k: q for k, q in near.items() if math.dist(ap(q), st[k]) < (25 if it < 2 else 8 if it < 4 else 4)}
    # some lines run on past their checkpoint (centreline to the building): so now only across the line, every stand
    for it in range(6):
        M, b, w, res = [], [], [], {}
        for k, v in st.items():
            best = None
            for L in lines:
                if len(L) != 2 or not 12 < math.dist(ap(L[0]), ap(L[1])) < 90: continue
                a, c = ap(L[0]), ap(L[1]); D = math.dist(a, c); u = ((c[0]-a[0])/D, (c[1]-a[1])/D); t = (v[0]-a[0])*u[0] + (v[1]-a[1])*u[1]; o = (v[0]-a[0])*u[1] - (v[1]-a[1])*u[0]
                if -6 < t < D + 6 and (best is None or abs(o) < abs(best[0])): best = (o, L[0], u)
            if not best or abs(best[0]) > 3: res[k] = None; continue
            o, q, u = best; res[k] = round(o, 2); x, y = q; nx, ny = u[1], -u[0]
            M.append([nx*x + ny*-y, nx*y + ny*x, nx, ny]); b.append(v[0]*nx + v[1]*ny); w.append(1/(1 + o*o*4))
            e = min((L_ for L_ in ends if math.dist(ap(L_), v) < 4), key=lambda q_: math.dist(ap(q_), v), default=None)
            if e: x, y = e; M.append([-ny*x - nx*y, -ny*y + nx*x, -ny, nx]); b.append(-v[0]*ny + v[1]*nx); w.append(.02/(1 + math.dist(ap(e), v)**4))   # along it: only a little
        W = np.sqrt(np.array(w))[:, None]; s = np.linalg.lstsq(np.array(M, float)*W, np.array(b)*W[:, 0], rcond=None)[0]; m = math.hypot(s[0], s[1])
    print('  across the lines:', 'worst', max(abs(v) for v in res.values() if v is not None), 'not found', [k for k, v in res.items() if v is None])
    er = {k: round(math.dist(ap(q), st[k]), 1) for k, q in near.items()}
    print(page, 'metres per point', round(m, 3), 'turned', round(math.degrees(math.atan2(s[1], s[0])), 2), 'used', len(src), 'of', len(st), 'mean', round(sum(er[k] for k in src)/len(src), 2), {k: v for k, v in er.items() if v > 1.5})
    R = lambda L: [[round(c, 2) for c in ap(p)] for p in L]
    out[page] = {'stands': {k: [round(c, 2) for c in v] for k, v in st.items()}, 'lines': [R(L) for L in lines], 'faint': [R(L) for L in faint if max(math.dist(L[0], q) for q in L) > 2],
                 'dots': [R([q])[0] + [round(q[2]*m, 1)] for q in dots], 'dash': [[R(L), c, k] for L, c, k in dash]}
json.dump(out, open(sys.argv[2], 'w'))
