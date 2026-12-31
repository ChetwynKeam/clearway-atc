# Nice's approach map -> src/airports/lfmn.geo.json: the coast from Toulon to Genoa with the north of Corsica, the Italian and Monaco
# borders, towns and airfields. Input: a folder with OpenStreetMap coastline ways (coast_*.json, Overpass "out geom"), border.json
# (admin_level 2 ways) and towns.json (place nodes). usage: python3 tools/lfmn/make_geo.py <dir> src/airports/lfmn.geo.json
# Coastline ways run with the land on their left: joined, closed with the map box, the pieces on their left are the land.
import json, sys, glob
from shapely.geometry import LineString, box
from shapely.ops import unary_union, polygonize, linemerge
from shapely.strtree import STRtree
D, OUT = sys.argv[1], sys.argv[2]
S, W, N, E = 42.25, 5.95, 44.45, 8.75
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
near = lambda g: g.distance(box(6.7, 43.35, 7.7, 43.95)) == 0
tol = lambda g: 0.0004 if near(g) else 0.0016
merged = linemerge(flat); lines = list(merged.geoms) if hasattr(merged, 'geoms') else [merged]
polys = [p for p in polygonize(unary_union(flat + [BB.exterior])) if p.area >= (4e-6 if near(p) else 6e-5) and left(p.representative_point())]
ring = lambda r: [[round(x, 4), round(y, 4)] for x, y in r.coords]
T = json.load(open(D + '/towns.json'))['elements']
KEEP = {'Nice', 'Cannes', 'Antibes', 'Grasse', 'Menton', 'Monaco', 'Fréjus', 'Saint-Raphaël', 'Draguignan', 'Toulon', 'Hyères', 'Saint-Tropez', 'Sanremo', 'Imperia', 'Savona', 'Genova', 'Albenga', 'Ventimiglia',
        'Cagnes-sur-Mer', 'Vence', 'Cuneo', 'Brignoles', 'Digne-les-Bains', 'Bastia', 'Calvi', 'Sainte-Maxime', 'Mandelieu-la-Napoule', 'Mondovì', 'Barcelonnette', 'Castellane'}
towns, had = [], set()
for e in T:
    n = e.get('tags', {}).get('name')
    if n in KEEP and n not in had and S <= e['lat'] <= N: had.add(n); towns.append([n.upper(), round(e['lon'], 4), round(e['lat'], 4)])
aps = [['LFMD', 6.9536, 43.5464], ['LFTZ', 6.4820, 43.2054], ['LFTH', 6.1460, 43.0973], ['LIMG', 8.1258, 44.0459], ['LIMJ', 8.6, 44.4133], ['LFKC', 8.7930, 42.5244]]
bord = [[[round(x, 4), round(y, 4)] for x, y in LineString([(g['lon'], g['lat']) for g in e['geometry']]).simplify(0.0012).coords]
        for e in json.load(open(D + '/border.json'))['elements'] if len(e.get('geometry') or []) > 1 and (e.get('tags') or {}).get('maritime') != 'yes']
def simp(p):
    q = p.simplify(tol(p)); return q if not q.is_empty else p
out = {'land': [[ring(simp(p).exterior)] for p in polys],
       'coast': [[[round(x, 4), round(y, 4)] for x, y in l.simplify(tol(l)).coords] for l in lines if l.length > (0.006 if near(l) else 0.03)], 'borders': bord, 'towns': towns, 'airports': aps}
json.dump(out, open(OUT, 'w'), separators=(',', ':'))
print({k: len(v) for k, v in out.items()}, 'bytes', len(json.dumps(out)))
