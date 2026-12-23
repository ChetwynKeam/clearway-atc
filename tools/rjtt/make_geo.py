#!/usr/bin/env python3
"""src/airports/rjtt.geo.json: Haneda's approach map, Tokyo Bay, Sagami Bay, the Boso, Miura and Izu peninsulas and Oshima.
The land from OpenStreetMap's land polygons (osmdata.openstreetmap.de, land-polygons-split-4326, ODbL), clipped to the map
box and simplified (finer around the bay); its coast; the towns and the other airfields.
usage: make_geo.py land_polygons.shp > src/airports/rjtt.geo.json   (needs shapely and pyshp)"""
import json, sys, shapefile
from shapely.geometry import shape, box
from shapely.ops import unary_union
W, S, E, N = 138.3, 34.1, 141.3, 36.5
BB, BAY = box(W, S, E, N), box(139.55, 35.2, 140.15, 35.75)
parts = []
for s in shapefile.Reader(sys.argv[1]).iterShapes(bbox=(W, S, E, N)):
    g = shape(s.__geo_interface__).intersection(BB)
    if not g.is_empty: parts.append(g)
land = unary_union(parts)
# fine around Tokyo Bay (the airport's own shoreline), coarser further out
land = unary_union([land.intersection(BAY).simplify(0.0007), land.difference(BAY).simplify(0.004)]).buffer(0.00002).buffer(-0.00002)
polys = [g for g in getattr(land, 'geoms', [land]) if g.geom_type == 'Polygon' and (g.area > 1.5e-5 or (g.intersects(BAY) and g.area > 2e-6))]
def ring(r): return [[round(x, 4), round(y, 4)] for x, y in r.coords]
out_land, coast = [], []
for p in polys:
    out_land.append([ring(p.exterior)] + [ring(i) for i in p.interiors if len(i.coords) > 4 and abs(shape({'type': 'Polygon', 'coordinates': [list(i.coords)]}).area) > 3e-6])
    ext = p.exterior.difference(BB.exterior.buffer(1e-4))
    for l in getattr(ext, 'geoms', [ext]):
        if l.geom_type == 'LineString' and l.length > 0.004: coast.append(ring(l))
towns = [['TOKYO', 139.6917, 35.6895], ['YOKOHAMA', 139.6380, 35.4437], ['KAWASAKI', 139.7030, 35.5308], ['CHIBA', 140.1233, 35.6073],
         ['SAITAMA', 139.6489, 35.8617], ['FUNABASHI', 139.9826, 35.6947], ['KISARAZU', 139.9172, 35.3758], ['YOKOSUKA', 139.6722, 35.2815],
         ['KAMAKURA', 139.5467, 35.3192], ['HACHIOJI', 139.3238, 35.6664], ['ODAWARA', 139.1520, 35.2646], ['ATAMI', 139.0717, 35.0963],
         ['TATEYAMA', 139.8700, 34.9966], ['KATSUURA', 140.3208, 35.1525], ['CHOSHI', 140.8268, 35.7347], ['NARITA', 140.3189, 35.7767],
         ['TSUKUBA', 140.0766, 36.0835], ['MITO', 140.4714, 36.3659], ['KUMAGAYA', 139.3887, 36.1473], ['NUMAZU', 138.8636, 35.0956],
         ['KOFU', 138.5684, 35.6642], ['SHIMODA', 138.9455, 34.6795]]
aps = [['RJAA', 140.3929, 35.7720], ['RJTF', 139.5270, 35.6717], ['RJTY', 139.3487, 35.7485], ['RJTA', 139.4500, 35.4547], ['RJTK', 139.9100, 35.3983],
       ['RJTL', 140.0106, 35.7989], ['RJTO', 139.3603, 34.7820], ['RJAH', 140.4147, 36.1814]]
out = {'land': out_land, 'coast': coast, 'borders': [], 'towns': towns, 'airports': aps}
sys.stdout.write(json.dumps(out, separators=(',', ':')))
print({k: len(v) for k, v in out.items()}, len(json.dumps(out)), file=sys.stderr)
