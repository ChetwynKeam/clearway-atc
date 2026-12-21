#!/usr/bin/env python3
"""src/airports/bikf.geo.json: Keflavik's approach map. The land from Natural Earth's 1:10m land polygons
(raw.githubusercontent.com/nvkelso/natural-earth-vector, public domain: Reykjanes, Iceland's south-west and Faxafloi), clipped to the
map box and simplified; its coast; the towns and the other airfields. Iceland has no land border on the map.
usage: make_geo.py ne_10m_land.geojson > src/airports/bikf.geo.json"""
import json, sys
from shapely.geometry import shape, box
from shapely.ops import unary_union
W, S, E, N = -26.0, 62.7, -19.0, 65.1
BB = box(W, S, E, N)
parts = []
for f in json.load(open(sys.argv[1]))['features']:
    g = shape(f['geometry'])
    if g.bounds[2] < W or g.bounds[0] > E or g.bounds[3] < S or g.bounds[1] > N: continue
    g = g.buffer(0).intersection(BB)
    if not g.is_empty: parts.append(g)
land = unary_union(parts)
polys = [g for g in (land.geoms if hasattr(land, 'geoms') else [land]) if g.geom_type == 'Polygon' and g.area > 1e-4]
def ring(r): return [[round(x, 5), round(y, 5)] for x, y in r.coords]
out_land, coast = [], []
for p in polys:
    q = p.simplify(0.0008)
    if q.is_empty or q.geom_type != 'Polygon': continue
    out_land.append([ring(q.exterior)] + [ring(i) for i in q.interiors if len(i.coords) > 4])
    ext = q.exterior.difference(BB.exterior.buffer(1e-5))
    for l in (ext.geoms if hasattr(ext, 'geoms') else [ext]):
        if l.geom_type == 'LineString' and l.length > 0.003: coast.append(ring(l))
towns = [['REYKJAVIK', -21.9426, 64.1466], ['KEFLAVIK', -22.5587, 63.9996], ['GRINDAVIK', -22.4338, 63.8424], ['HAFNARFJORDUR', -21.9377, 64.0671],
         ['AKRANES', -22.0743, 64.3216], ['SELFOSS', -20.9971, 63.9331], ['BORGARNES', -21.9206, 64.5383], ['SANDGERDI', -22.7081, 64.0388],
         ['HVERAGERDI', -21.1860, 64.0000], ['KOPAVOGUR', -21.9100, 64.1100], ['MOSFELLSBAER', -21.7000, 64.1670], ['VOGAR', -22.3600, 63.9800],
         ['HELLA', -20.4000, 63.8350], ['STYKKISHOLMUR', -22.7300, 65.0750]]
aps = [['BIRK', -21.9406, 64.1300]]
out = {'land': out_land, 'coast': coast, 'borders': [], 'towns': [t for t in towns if W <= t[1] <= E and S <= t[2] <= N], 'airports': aps}
sys.stdout.write(json.dumps(out, separators=(',', ':')))
print({k: len(v) for k, v in out.items()}, len(json.dumps(out)), file=sys.stderr)
