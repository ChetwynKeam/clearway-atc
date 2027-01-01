# Bergen's approach map -> src/airports/enbr.geo.json: the Norwegian coast from Haugesund to the Nordfjord, towns and airfields. Input: a folder
# with OpenStreetMap coastline ways (coast_*.json, Overpass "out geom") and towns.json (place nodes).
# usage: python3 -I tools/enbr/make_geo.py <dir> src/airports/enbr.geo.json
# Coastline ways run with the land on their left: joined, closed with the map box, the pieces on their left are the land. The smallest
# islands are left out, more of them away from the airport.
import json, sys, glob
from shapely.geometry import LineString, box
from shapely.ops import unary_union, polygonize, linemerge
from shapely.strtree import STRtree
D, OUT = sys.argv[1], sys.argv[2]
S, W, N, E = 59.1, 4.2, 61.5, 7.2
BB = box(W, S, E, N); seen, flat = set(), []
for f in sorted(glob.glob(D + '/coast_*.json')):
    for e in json.load(open(f))['elements']:
        if e['id'] in seen or len(e.get('geometry') or []) < 2: continue
        seen.add(e['id']); l = LineString([(g['lon'], g['lat']) for g in e['geometry']]).intersection(BB)
        flat += [x for x in (l.geoms if hasattr(l, 'geoms') else [l]) if x.geom_type == 'LineString' and x.length > 0]
tree = STRtree(flat)
def left(pt):
    l = flat[tree.nearest(pt)]; s = l.project(pt); a = l.interpolate(max(0, s - 1e-5)); b = l.interpolate(min(l.length, s + 1e-5))
    return (b.x - a.x)*(pt.y - a.y) - (b.y - a.y)*(pt.x - a.x) > 0
NEAR, MID = box(4.95, 60.17, 5.5, 60.45), box(4.5, 59.8, 6.0, 60.8)
band = lambda g: 0 if g.distance(NEAR) == 0 else 1 if g.distance(MID) == 0 else 2
TOL, AREA = [0.0006, 0.0022, 0.0045], [8e-6, 1.6e-4, 6e-4]
polys = [p for p in polygonize(unary_union(flat + [BB.exterior])) if p.area >= AREA[band(p.centroid)] and left(p.representative_point())]
# the mainland is one piece: simplified finely near the airport and coarsely further out
def simp(p):
    c = list(p.exterior.coords); out, run, k = [], [], None
    for q in c:
        b = 0 if NEAR.contains(box(*q, q[0]+1e-9, q[1]+1e-9)) else 1 if MID.contains(box(*q, q[0]+1e-9, q[1]+1e-9)) else 2
        if k is not None and b != k: run.append(q); out += list(LineString(run).simplify(TOL[k]).coords)[:-1]; run = []
        k = b; run.append(q)
    if len(run) > 1: out += list(LineString(run).simplify(TOL[k]).coords)
    else: out += run
    if out[0] != out[-1]: out.append(out[0])
    return out
R = lambda c: [[round(x, 4), round(y, 4)] for x, y in c]
land = [R(simp(p)) for p in polys]; land = [r for r in land if len(r) > 3]
onbox = lambda a, b: any(abs(a[i] - v) < 2e-4 and abs(b[i] - v) < 2e-4 for i, v in ((0, W), (0, E), (1, S), (1, N)))
coast = []
for r in land:                                   # the shore: the land's edge without the map box's sides
    cur = [r[0]]
    for a, b in zip(r, r[1:]):
        if onbox(a, b):
            if len(cur) > 1: coast.append(cur)
            cur = [b]
        else: cur.append(b)
    if len(cur) > 1: coast.append(cur)
KEEP = {'Bergen', 'Haugesund', 'Leirvik', 'Voss', 'Florø', 'Førde', 'Odda', 'Knarvik', 'Os', 'Osøyro', 'Askøy', 'Kleppestø', 'Sotra', 'Straume', 'Norheimsund', 'Husnes', 'Sauda', 'Høyanger', 'Bømlo', 'Austevoll', 'Dale', 'Vossevangen', 'Rosendal', 'Mongstad', 'Hardangerfjorden', 'Sogndal', 'Øystese', 'Vadheim', 'Bekkjarvik', 'Svortland'}
towns, had = [], set()
for e in json.load(open(D + '/towns.json'))['elements']:
    n = e.get('tags', {}).get('name')
    if n in KEEP and n not in had and S <= e['lat'] <= N: had.add(n); towns.append([n.upper(), round(e['lon'], 4), round(e['lat'], 4)])
aps = [['ENHD', 5.2084, 59.3453], ['ENSO', 5.3408, 59.7919], ['ENSG', 7.1378, 61.1561], ['ENBL', 5.7569, 61.3911]]
out = {'land': [[r] for r in land], 'coast': coast, 'borders': [], 'towns': towns, 'airports': aps}
json.dump(out, open(OUT, 'w'), separators=(',', ':'))
print({k: len(v) for k, v in out.items()}, 'bytes', len(json.dumps(out, separators=(',', ':'))), sorted(had))
