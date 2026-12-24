#!/usr/bin/env python3
"""src/airports/ltfm.geo.json: Istanbul's approach map: the Black Sea, the Bosphorus, the Sea of Marmara and the Dardanelles'
approaches. The land from OpenStreetMap's land polygons (osmdata.openstreetmap.de, land-polygons-split-4326, ODbL), clipped
to the map box and simplified (finer round the airport and the Bosphorus); its coast; the towns and the other airfields.
usage: make_geo.py land_polygons.shp > src/airports/ltfm.geo.json   (needs shapely and pyshp)"""
import json, sys, shapefile
from shapely.geometry import shape, box
from shapely.ops import unary_union
W, S, E, N = 26.4, 39.7, 31.2, 42.5
BB, NEAR = box(W, S, E, N), box(28.4, 40.85, 29.35, 41.45)
parts = []
for s in shapefile.Reader(sys.argv[1]).iterShapes(bbox=(W, S, E, N)):
    g = shape(s.__geo_interface__).intersection(BB)
    if not g.is_empty: parts.append(g)
land = unary_union(parts)
land = unary_union([land.intersection(NEAR).simplify(0.0009), land.difference(NEAR).simplify(0.005)]).buffer(0.00002).buffer(-0.00002)
polys = [g for g in getattr(land, 'geoms', [land]) if g.geom_type == 'Polygon' and (g.area > 2e-4 or (g.intersects(NEAR) and g.area > 1e-5))]
def ring(r): return [[round(x, 4), round(y, 4)] for x, y in r.coords]
out_land, coast = [], []
for p in polys:
    out_land.append([ring(p.exterior)] + [ring(i) for i in p.interiors if len(i.coords) > 4 and abs(shape({'type': 'Polygon', 'coordinates': [list(i.coords)]}).area) > 1e-4])
    ext = p.exterior.difference(BB.exterior.buffer(1e-4))
    for l in getattr(ext, 'geoms', [ext]):
        if l.geom_type == 'LineString' and l.length > 0.006: coast.append(ring(l))
towns = [['ISTANBUL', 28.9784, 41.0082], ['KADIKÖY', 29.0230, 40.9903], ['BEYLIKDÜZÜ', 28.6436, 41.0022], ['SILIVRI', 28.2464, 41.0734],
         ['ÇATALCA', 28.4614, 41.1436], ['ARNAVUTKÖY', 28.7400, 41.1850], ['ŞILE', 29.6128, 41.1744], ['GEBZE', 29.4305, 40.8028],
         ['İZMIT', 29.9408, 40.7654], ['ADAPAZARI', 30.3948, 40.7731], ['YALOVA', 29.2769, 40.6550], ['BURSA', 29.0610, 40.1885],
         ['BANDIRMA', 27.9770, 40.3520], ['TEKIRDAĞ', 27.5110, 40.9780], ['ÇORLU', 27.8000, 41.1592], ['KIRKLARELI', 27.2252, 41.7351],
         ['VIZE', 27.7658, 41.5725], ['İĞNEADA', 27.9880, 41.8760], ['KARASU', 30.6910, 41.0980], ['EDIRNE', 26.5557, 41.6771],
         ['ÇANAKKALE', 26.4142, 40.1553], ['BOZÜYÜK', 30.0370, 39.9030]]
aps = [['LTFJ', 29.3092, 40.8986], ['LTBA', 28.8146, 40.9769], ['LTBU', 27.9190, 41.1382], ['LTBR', 29.5626, 40.2552],
       ['LTBQ', 30.0833, 40.7350], ['LTBG', 27.9777, 40.3180], ['LTBW', 28.6633, 40.9642]]
out = {'land': out_land, 'coast': coast, 'borders': [], 'towns': [t for t in towns if W <= t[1] <= E and S <= t[2] <= N], 'airports': aps}
sys.stdout.write(json.dumps(out, separators=(',', ':'), ensure_ascii=False))
print({k: len(v) for k, v in out.items()}, len(json.dumps(out)), file=sys.stderr)
