# Aberdeen's approach map -> src/airports/egpd.geo.json: the land from the Tay to Shetland, the coast, towns and airfields.
# Input: a folder with OpenStreetMap coastline ways (coast_*.json, Overpass "out geom") and towns.json (place nodes).
# usage: python3 tools/egpd/make_geo.py <dir> src/airports/egpd.geo.json
# Coastline ways run with the land on their left: joined, closed with the map box, the pieces on their left are the land.
import json, sys, glob
from shapely.geometry import LineString, box
from shapely.ops import unary_union, polygonize, linemerge
from shapely.strtree import STRtree
D, OUT = sys.argv[1], sys.argv[2]
S, W, N, E = 56.22, -4.55, 60.95, -0.55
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
near = lambda g: g.distance(box(-2.8, 56.8, -1.5, 57.75)) == 0
tol = lambda g: 0.0004 if near(g) else 0.0016
merged = linemerge(flat); lines = list(merged.geoms) if hasattr(merged, 'geoms') else [merged]
polys = [p for p in polygonize(unary_union(flat + [BB.exterior])) if p.area >= (4e-6 if near(p) else 6e-5) and left(p.representative_point())]
ring = lambda r: [[round(x, 4), round(y, 4)] for x, y in r.coords]
T = json.load(open(D + '/towns.json'))['elements']
KEEP = {'Aberdeen', 'Peterhead', 'Fraserburgh', 'Stonehaven', 'Inverurie', 'Ellon', 'Westhill', 'Banchory', 'Montrose', 'Arbroath', 'Dundee', 'Perth', 'Inverness', 'Elgin',
        'Huntly', 'Turriff', 'Forfar', 'Brechin', 'Buckie', 'Nairn', 'Wick', 'Thurso', 'Kirkwall', 'Lerwick', 'Stromness', 'Banff', 'Portlethen', 'Kintore', 'Oldmeldrum', 'Forres', 'Ballater'}
towns, had = [], set()
for e in T:
    n = e.get('tags', {}).get('name')
    if n in KEEP and n not in had and S <= e['lat'] <= N: had.add(n); towns.append([n.upper(), round(e['lon'], 4), round(e['lat'], 4)])
aps = [['EGPE', -4.0475, 57.5425], ['EGPN', -3.0258, 56.4525], ['EGPC', -3.0931, 58.4589], ['EGPA', -2.9050, 58.9578], ['EGPB', -1.2956, 59.8789]]
def simp(p):
    q = p.simplify(tol(p)); return q if not q.is_empty else p
out = {'land': [[ring(simp(p).exterior)] for p in polys],
       'coast': [[[round(x, 4), round(y, 4)] for x, y in l.simplify(tol(l)).coords] for l in lines if l.length > (0.006 if near(l) else 0.03)], 'borders': [], 'towns': towns, 'airports': aps}
json.dump(out, open(OUT, 'w'), separators=(',', ':'))
print({k: len(v) for k, v in out.items()}, 'bytes', len(json.dumps(out)))
