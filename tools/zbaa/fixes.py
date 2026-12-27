# Waypoint positions off the Jeppesen ZBAA/PEK chart drawings (the charts print no coordinates): every STAR and SID page
# is calibrated from its own latitude and longitude ticks, the waypoint stars are found as vector shapes, and each is
# named by the label beside it. The mean over every chart that shows a fix goes to fixes.json.
# usage: python3 -I tools/zbaa/fixes.py ZBAA.pdf tools/zbaa/fixes.json
import json, math, re, subprocess, sys, collections, html
import pdfplumber
PDF, OUT = sys.argv[1:3]
PAGES = range(14, 46)
NAME = re.compile(r'^(AA\d{3}|GUVBA|OSUBA|AVBOX|DUGEB|DUMAP|BOTPU|DOTRA|ELKUR|IDKEX|IGMOR|LULTA|MUGLO|OMDEK|PEGSO|RUSDO)$')
def words(p):
    out = subprocess.run(['pdftotext', '-f', str(p), '-l', str(p), '-bbox', PDF, '-'], capture_output=True, text=True).stdout
    return [(html.unescape(t), float(a), float(b), float(c), float(d)) for a, b, c, d, t in
            re.findall(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)</word>', out)]
def fit(pairs):
    n = len(pairs); sx = sum(a for a, _ in pairs); sy = sum(b for _, b in pairs); sxx = sum(a*a for a, _ in pairs); sxy = sum(a*b for a, b in pairs)
    k = (n*sxy - sx*sy)/(n*sxx - sx*sx); return k, (sy - k*sx)/n
found = collections.defaultdict(list); info = {}
with pdfplumber.open(PDF) as P:
    for p in PAGES:
        pg = P.pages[p - 1]; W = words(p)
        lat, lon = [], []
        for t, x0, y0, x1, y1 in W:
            m = re.fullmatch(r'(\d{2,3})-(\d\d)', t)
            if not m: continue
            v = int(m[1]) + int(m[2])/60
            if 36 < v < 45: lat.append((((x0 + x1)/2, (y0 + y1)/2), v))
            elif 108 < v < 125: lon.append((((x0 + x1)/2, (y0 + y1)/2), v))
        if len({v for _, v in lat}) < 2 or len({v for _, v in lon}) < 2: info[p] = f'no ticks {len(lat)} {len(lon)}'; continue
        # the ticks sit beside the graticule lines: snap each to the long ruled line there
        lines = [l for l in pg.lines + pg.curves if max(l['x1'] - l['x0'], l['bottom'] - l['top']) > 150]
        # most pages carry the chart turned on its side (north to the left); a few are upright
        spread = lambda L, i: max(c[i] for c, v in L if v == max(q for _, q in L)) - max(c[i] for c, v in L if v == min(q for _, q in L))
        ax = 0 if abs(spread(lat, 0)) > abs(spread(lat, 1)) else 1; ay = 1 - ax
        lat = [(c[ax], v) for c, v in lat]; lon = [(c[ay], v) for c, v in lon]
        def snap(c, axis):
            cand = [((l['x0'] + l['x1'])/2 if axis == 'x' else (l['top'] + l['bottom'])/2) for l in lines
                    if ((l['x1'] - l['x0']) if axis == 'x' else (l['bottom'] - l['top'])) < 1]
            best = min(cand, key=lambda q: abs(q - c), default=None)
            return best if best is not None and abs(best - c) < 7 else c
        klat = fit([(snap(c, 'xy'[ax]), v) for c, v in lat]); klon = fit([(snap(c, 'xy'[ay]), v) for c, v in lon])
        stars = []
        for c in pg.curves:
            w, h = c['x1'] - c['x0'], c['bottom'] - c['top']
            if len(c['pts']) == 9 and 9.5 < w < 12.5 and 9.5 < h < 12.5:
                q = ((c['x0'] + c['x1'])/2, (c['top'] + c['bottom'])/2)
                if all(math.dist(q, s) > 3 for s in stars): stars.append(q)
        labels = [(t, x0, y0, x1, y1) for t, x0, y0, x1, y1 in W if NAME.fullmatch(t) and (y1 - y0 > x1 - x0) == (ax == 0)]
        def gap(q, l):
            t, x0, y0, x1, y1 = l
            return math.hypot(max(x0 - q[0], 0, q[0] - x1), max(y0 - q[1], 0, q[1] - y1))
        tri = []
        for c in pg.curves:
            w, h = c['x1'] - c['x0'], c['bottom'] - c['top']
            if len(c['pts']) == 5 and 10.5 < w < 13 and 10.5 < h < 13.5:
                q = ((c['x0'] + c['x1'])/2, (c['top'] + c['bottom'])/2)
                if all(math.dist(q, s_) > 3 for s_ in tri): tri.append(q)
        # nearest pairs first, each symbol and each label once: stars to the AA fixes, triangles to the named points
        us, ul = set(), set()
        for syms, named, tag, far in ((stars, False, "s", 34),):
            pairs = sorted((gap(s_, l), i, j) for i, s_ in enumerate(syms) for j, l in enumerate(labels) if l[0].startswith('AA') != named)
            done = set()
            for d, i, j in pairs:
                if d > far or (tag, i) in us or j in ul or labels[j][0] in done: continue
                us.add((tag, i)); ul.add(j)
                if named: done.add(labels[j][0])
                found[labels[j][0]].append((p, klat[0]*syms[i][ax] + klat[1], klon[0]*syms[i][ay] + klon[1], round(d)))
        info[p] = f'stars {len(stars)} labels {len(labels)} triangles {len(tri)} named {len(us)} scale {abs(1/klat[0])/60:.2f} pt/NM unnamed ' + ''
def nm(a, b): return math.hypot((a[0] - b[0])*60, (a[1] - b[1])*60*math.cos(math.radians(40)))
out, bad = {}, []
for k, v in sorted(found.items()):
    med = (sorted(a[1] for a in v)[len(v)//2], sorted(a[2] for a in v)[len(v)//2])
    good = [a for a in v if nm(med, (a[1], a[2])) < 0.8]
    if len(good) < len(v): bad.append((k, [(a[0], round(a[1], 3), round(a[2], 3), a[3]) for a in v]))
    out[k] = [round(sum(a[1] for a in good)/len(good), 5), round(sum(a[2] for a in good)/len(good), 5)]
json.dump(out, open(OUT, 'w'), indent=0)
for p, t in info.items(): print(p, t)
print(len(out), 'fixes'); print('disagreements', bad)
