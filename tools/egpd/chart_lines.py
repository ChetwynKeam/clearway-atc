# Aberdeen (EGPD): the painted lines read straight off the UK AIP parking chart (AD 2-EGPD-2-2), keeping which are dashed.
# usage: python3 tools/egpd/chart_lines.py <AD 2-EGPD-2-2 pdf> tools/egpd/chart_lines.json
# The chart holds every stroke as a filled outline, so a dashed line is a row of small separate pieces lying end to end: each
# row is joined back into one polyline and marked dashed. (On a chart that keeps its strokes, read the dash array instead.)
# Georeferenced in metres east and north of the ARP (571209N 0021153W) by a similarity fitted to the published coordinates of
# the stands, taken at their stop bars. Output: {fit, stands: {id: [e, n]}, dashed: [{name, pts}], solid: [outline…]}
import sys, os, re, json, math, subprocess
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'egnt'))
from pdfvec import load
from shapely.geometry import Polygon
ARP = (57 + 12/60 + 9/3600, -(2 + 11/60 + 53/3600))
KX = 60*1852*math.cos(math.radians(ARP[0])); KY = 60*1852
def dms(s):
    m = re.match(r'^(\d{2,3})(\d{2})(\d{2}(?:\.\d+)?)([NSEW])$', s); v = int(m[1]) + int(m[2])/60 + float(m[3])/3600
    return -v if m[4] in 'SW' else v
en = lambda la, lo: ((dms(lo) - ARP[1])*KX, (dms(la) - ARP[0])*KY)
def fit(src, dst):
    A, B = [], []
    for (x, y), (e, n) in zip(src, dst): A += [[x, y, 1, 0], [-y, x, 0, 1]]; B += [e, n]
    return np.linalg.lstsq(np.array(A), np.array(B), rcond=None)[0]
ap = lambda s, p: (s[0]*p[0] + s[1]*p[1] + s[2], s[1]*p[0] - s[0]*p[1] + s[3])
# where each stand's stop bar is on the page (points), to pair the bars with the coordinate table
BAR = {'9': (528, 444), '8': (548, 443.5), '7A': (564.5, 447), '7': (568.5, 444.5), '6': (592.5, 441), '5': (616.5, 441), '4': (641.5, 441), '3': (666.5, 442),
       '2': (691.5, 441), '1': (720, 436), '1A': (726, 440), '11': (505.5, 452), '12': (512.5, 470), '13': (520.5, 490), '14': (526, 507.5), '15': (533.5, 525),
       '16': (541, 543), '17': (539.5, 563), '21': (541, 592.5), '22': (549, 617), '30': (475.5, 508.5), '31': (468, 488)}
# the dashed lines' names, by a point each passes near
NAME = {'1A': (719, 424), '7A': (564.5, 430), '10A': (487, 436), '31': (482, 477), '30': (488, 497)}
if __name__ == '__main__':
    raw = subprocess.run(['pdftotext', '-raw', sys.argv[1], '-'], capture_output=True, text=True).stdout
    st = {m[1]: en(m[2], m[3]) for m in re.finditer(r'(\d+[ALR]?) (\d{6}\.\d+N) (\d{7}\.\d+W)', raw)}
    pcs = []
    for g in load(sys.argv[1])[0]:
        c = g['fill']
        if g['type'] == 'f' and c and c[0] > .88 and c[1] > .75 and c[2] < .3:
            for p in g['paths']:
                if len(p) < 4: continue
                v = np.array(p); m = v.mean(0); u = np.linalg.svd(v - m, full_matrices=False)[2][0]; t = (v - m) @ u; w = (v - m) @ np.array([-u[1], u[0]])
                q = Polygon(p).buffer(0)
                if q.area > 0: pcs.append(dict(c=tuple((v.max(0) + v.min(0))/2), u=u, L=float(np.ptp(t)), w=float(np.ptp(w)), a=tuple(m + u*t.min()), b=tuple(m + u*t.max()), v=p))
    src, dst, ks = [], [], []
    for k, q in BAR.items():
        b = min((p for p in pcs if 3 < p['L'] < 9), key=lambda p: math.dist(p['c'], q)); d = math.dist(b['c'], q)
        if d < 4: src.append(b['c']); dst.append(st[k]); ks.append(k)
    s = fit(src, dst); er = {k: round(math.dist(ap(s, a), d), 1) for k, a, d in zip(ks, src, dst)}
    # rows of short pieces lying end to end
    sm = [p for p in pcs if 1 < p['L'] < 5.5 and p['w'] < 1.1 and p['L'] > 1.6*p['w']]
    used, rows = set(), []
    for i in range(len(sm)):
        if i in used: continue
        row = [i]; used.add(i)
        for end in (1, 0):
            while True:
                P = sm[row[-1] if end else row[0]]; best = None
                for j in range(len(sm)):
                    if j in used: continue
                    Q = sm[j]; gap = min(math.dist(x, y) for x in (P['a'], P['b']) for y in (Q['a'], Q['b'])); dv = np.subtract(Q['c'], P['c']); dv = dv/np.linalg.norm(dv)
                    if gap < 2.6 and abs(dv @ P['u']) > .8 and abs(dv @ Q['u']) > .8 and (best is None or gap < best[0]): best = (gap, j)
                if best is None: break
                used.add(best[1]); row.append(best[1]) if end else row.insert(0, best[1])
        if len(row) >= 5:
            o = [sm[k] for k in row]; first = o[0]['a'] if math.dist(o[0]['a'], o[1]['c']) > math.dist(o[0]['b'], o[1]['c']) else o[0]['b']
            last = o[-1]['a'] if math.dist(o[-1]['a'], o[-2]['c']) > math.dist(o[-1]['b'], o[-2]['c']) else o[-1]['b']
            rows.append([first] + [p['c'] for p in o] + [last])
    out = {'fit': {'n': len(er), 'rms_m': round(math.sqrt(sum(v*v for v in er.values())/len(er)), 2), 'm_per_pt': round(math.hypot(s[0], s[1]), 4)}, 'stands': {k: [round(x, 1) for x in v] for k, v in st.items()}, 'dashed': [], 'solid': []}
    for r in rows:
        L = sum(math.dist(a, b) for a, b in zip(r, r[1:])); near = [k for k, q in NAME.items() if min(math.dist(q, p) for p in r) < 5]
        print('row', len(r) - 2, 'pieces', round(L, 1), 'pt', near, [round(x) for x in r[0]], [round(x) for x in r[-1]])
        if near: out['dashed'].append({'name': near[0], 'pts': [[round(x, 1) for x in ap(s, p)] for p in r]})
    out['solid'] = [[[round(x, 1) for x in ap(s, p)] for p in q['v'][::2]] for q in pcs if q['L'] > 9 and q['w'] > 0 and Polygon(q['v']).buffer(0).area/q['L'] < 4]
    json.dump(out, open(sys.argv[2], 'w'), separators=(',', ':'))
    print(out['fit'], er)
