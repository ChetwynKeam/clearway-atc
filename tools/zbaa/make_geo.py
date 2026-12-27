#!/usr/bin/env python3
"""src/airports/zbaa.geo.json: Beijing's approach map: the Bohai coast, the towns and the other airfields. The coast
from OpenStreetMap's coastline ways (ODbL, fetched through Overpass), simplified.
usage: python3 tools/zbaa/make_geo.py coast.json > src/airports/zbaa.geo.json   (needs shapely)
coast.json: way["natural"="coastline"](38.0,117.3,40.1,119.9); out geom;"""
import json, sys
from shapely.geometry import LineString, box, Point
from shapely.ops import unary_union, polygonize, linemerge
W, S, E, N = 114.0, 38.2, 119.6, 41.6
BB = box(W, S, E, N)
lines = [LineString([(g['lon'], g['lat']) for g in e['geometry']]) for e in json.load(open(sys.argv[1]))['elements'] if e['type'] == 'way']
coast = linemerge(lines).intersection(BB)
parts = list(polygonize(unary_union([coast, BB.exterior])))
land = max((p for p in parts if p.contains(Point(116.4, 39.9))), key=lambda p: p.area)
land = land.simplify(0.004)
def ring(r): return [[round(x, 4), round(y, 4)] for x, y in r.coords]
out_coast = []
for l in getattr(land.exterior.difference(BB.exterior.buffer(1e-3)), 'geoms', [land.exterior.difference(BB.exterior.buffer(1e-3))]):
    if l.geom_type == 'LineString' and l.length > 0.02: out_coast.append(ring(l))
towns = [['BEIJING', 116.397, 39.908], ['TIANJIN', 117.20, 39.13], ['TANGSHAN', 118.18, 39.63], ['LANGFANG', 116.70, 39.52],
         ['BAODING', 115.48, 38.87], ['CHENGDE', 117.94, 40.95], ['ZHANGJIAKOU', 114.88, 40.82], ['QINHUANGDAO', 119.59, 39.93],
         ['CANGZHOU', 116.85, 38.31], ['SHUNYI', 116.65, 40.13], ['TONGZHOU', 116.66, 39.91], ['CHANGPING', 116.23, 40.22],
         ['HUAIROU', 116.63, 40.32], ['MIYUN', 116.84, 40.38]]
aps = [['ZBAD', 116.4108, 39.5098], ['ZBTJ', 117.3462, 39.1244], ['ZBCD', 118.0738, 40.9225], ['ZBDH', 119.0586, 39.6664], ['ZBZJ', 114.9300, 40.7386]]
out = {'land': [[ring(land.exterior)] + [ring(i) for i in land.interiors if len(i.coords) > 6]], 'coast': out_coast, 'borders': [], 'towns': towns, 'airports': aps}
sys.stdout.write(json.dumps(out, separators=(',', ':')))
print({k: len(v) for k, v in out.items()}, len(json.dumps(out)), file=sys.stderr)
