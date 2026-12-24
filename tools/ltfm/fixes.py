#!/usr/bin/env python3
# Waypoint positions off the Jeppesen charts, which print none: each plan view is drawn to scale over a latitude/longitude
# grid, so a waypoint symbol's place on the page gives its position. Every chart that shows a fix gives its own reading;
# the readings are compared, and the spread is printed.
# usage: python3 tools/ltfm/fixes.py part1.pdf part2.pdf fixes.json        (needs pymupdf)
import sys, re, json, math, collections, statistics
import pymupdf

NAME = re.compile(r'^(FM[0-9~Ø]{3}|[A-Z]{5})$')
STOP = {'ROUTE', 'SPEED', 'ELEV', 'MHAFL', 'RADAR', 'CAUTN', 'TOTAL', 'TRANS', 'LEVEL', 'RWYS'}

def grid(words):
    lat, lon = [], []
    for w in words:
        m = re.fullmatch(r'(\d\d)-(\d\d)', w[4])
        if not m: continue
        d, mi = int(m[1]), int(m[2])
        if mi % 5: continue
        c = ((w[0] + w[2])/2, (w[1] + w[3])/2)
        if 39 <= d <= 43: lat.append((d + mi/60, c))
        elif 26 <= d <= 32: lon.append((d + mi/60, c))
    def fit(L):
        if len({v for v, _ in L}) < 2: return None
        best = None
        for ax in (0, 1):
            xs = [c[ax] for _, c in L]; vs = [v for v, _ in L]
            mx, mv = statistics.mean(xs), statistics.mean(vs)
            sxx = sum((x-mx)**2 for x in xs)
            if sxx < 100: continue
            k = sum((x-mx)*(v-mv) for x, v in zip(xs, vs))/sxx
            res = max(abs(mv + k*(x-mx) - v) for x, v in zip(xs, vs))
            if best is None or res < best[0]: best = (res, ax, k, mx, mv)
        return best
    a, o = fit(lat), fit(lon)
    if not a or not o or a[1] == o[1] or a[0] > 0.01 or o[0] > 0.01: return None
    cos = math.cos(math.radians(41.3))
    if abs(abs(o[2]/a[2])*cos - 1) > 0.04 and abs(abs(a[2]/o[2])/cos - 1) > 0.04: return None   # not to scale
    return lambda p: (a[4] + a[2]*(p[a[1]] - a[3]), o[4] + o[2]*(p[o[1]] - o[3]))

def symbols(page):
    out = []
    for g in page.get_drawings():
        r = g['rect']
        if 7 <= r.width <= 13 and 7 <= r.height <= 13 and len(g['items']) >= 6 and all(i[0] == 'l' for i in g['items']):
            c = ((r.x0 + r.x1)/2, (r.y0 + r.y1)/2)
            if all(math.dist(c, o) > 2 for o in out): out.append(c)
    return out

reads = collections.defaultdict(list)
base = 0
for f in sys.argv[1:-1]:
    doc = pymupdf.open(f)
    for pn, page in enumerate(doc):
        words = page.get_text('words')
        g = grid(words)
        if not g: continue
        S = symbols(page)
        labels = [((w[0]+w[2])/2, (w[1]+w[3])/2, w[4].replace('~', '0').replace('Ø', '0'), w) for w in words
                  if NAME.match(w[4]) and w[4] not in STOP]
        def gap(s, w):   # from the symbol to the label's box
            return math.hypot(max(w[0]-s[0], 0, s[0]-w[2]), max(w[1]-s[1], 0, s[1]-w[3]))
        pairs = sorted((gap(s, l[3]), i, j) for i, s in enumerate(S) for j, l in enumerate(labels) if gap(s, l[3]) < 34)
        us, ul, names = set(), set(), set()
        for d, i, j in pairs:
            if i in us or j in ul or labels[j][2] in names: continue
            us.add(i); ul.add(j); names.add(labels[j][2])
            reads[labels[j][2]].append((g(S[i]), '%s:%d' % (f.split('/')[-1], pn+1), d))

out = {}
for k, v in sorted(reads.items()):
    la = statistics.median(p[0][0] for p in v); lo = statistics.median(p[0][1] for p in v)
    def nm(p): return math.hypot((p[0]-la)*60, (p[1]-lo)*60*math.cos(math.radians(41.3)))
    good = [p for p in v if nm(p[0]) < 0.6]
    if good: la = statistics.mean(p[0][0] for p in good); lo = statistics.mean(p[0][1] for p in good)
    out[k] = {'lat': round(la, 5), 'lon': round(lo, 5), 'n': len(v), 'agree': len(good), 'spread': round(max((nm(p[0]) for p in good), default=9), 2),
              'pages': [p[1] for p in v][:12]}
json.dump(out, open(sys.argv[-1], 'w'), indent=0)
print(len(out), 'fixes;', sum(1 for v in out.values() if v['n'] >= 2 and v['agree'] >= 0.75*v['n']), 'agreed by two charts or more')
for k, v in out.items():
    print(k, '%.4f %.4f' % (v['lat'], v['lon']), '%d/%d' % (v['agree'], v['n']), v['spread'], v['pages'][0])
