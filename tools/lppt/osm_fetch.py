"""Lisbon aerodrome data from the OpenStreetMap API (map call, 24 tiles: one call takes at most 50,000 nodes), trimmed to
what the build uses: aeroway features, buildings, roads and fire stations, with their nodes. The airport is in the middle of the city, so only
buildings of 450 m2 or more, main roads and, close to the runway, service roads are kept.
usage: python3 tools/lppt/osm_fetch.py tools/lppt/aerodrome.json [folder of already fetched t_*.json tiles]"""
import glob, json, sys, urllib.request
OUT = sys.argv[1]; E = {}
if len(sys.argv) > 2: docs = [json.load(open(f)) for f in glob.glob(sys.argv[2] + '/t_*.json')]
else:
    docs = []
    for i in range(4):
        for j in range(6):
            lo, la = round(-9.160 + .0125*i, 4), round(38.745 + .0100*j, 4)
            u = f'https://api.openstreetmap.org/api/0.6/map.json?bbox={lo},{la},{round(lo + .0125, 4)},{round(la + .0100, 4)}'
            docs.append(json.load(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'clearway-atc-build/1.0'}), timeout=120)))
for d in docs:
    for e in d['elements']: E[(e['type'], e['id'])] = e
KEYS = ('aeroway', 'building', 'highway', 'amenity', 'emergency', 'railway', 'man_made')
DROP = ('source', 'ref:GB:uprn', 'addr:city', 'addr:postcode', 'addr:street', 'addr:country', 'addr:housenumber', 'wikidata', 'wikipedia')
N = {i: e for (t, i), e in E.items() if t == 'node'}
box = lambda n: -9.155 < n["lon"] < -9.113 and 38.752 < n["lat"] < 38.802
ways = [e for (t, i), e in E.items() if t == 'way' and any(k in e.get('tags', {}) for k in KEYS) and any(n in N and box(N[n]) for n in e['nodes'])]
def area(w):
    p = [((N[n]['lon'] + 9.134)*86770, (N[n]['lat'] - 38.774)*111120) for n in w['nodes'] if n in N]; return abs(sum(p[i][0]*p[i-1][1] - p[i-1][0]*p[i][1] for i in range(len(p))))/2
def off(n): x, y = (n['lon'] + 9.1358)*86770, (n['lat'] - 38.78149)*111120; return abs(x*.9224 - y*.3863) < 950 and abs(x*.3863 + y*.9224) < 2300   # beside the runway
MAIN = ('motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'motorway_link', 'trunk_link', 'primary_link')
def want(w):
    t = w['tags']
    if 'aeroway' in t or t.get('amenity') == 'fire_station': return True
    if t.get('building'): return area(w) >= 450
    if t.get('highway'): return t['highway'] in MAIN or t['highway'] in ('service', 'unclassified') and any(n in N and off(N[n]) for n in w['nodes'])
    return any(n in N and off(N[n]) for n in w['nodes'])
ways = [w for w in ways if want(w)]
used = {n for w in ways for n in w['nodes']}
clean = lambda t: {k: v for k, v in t.items() if k not in DROP and not k.startswith('name:')}
out = [{'type': 'node', 'id': i, 'lat': e['lat'], 'lon': e['lon'], **({'tags': clean(e['tags'])} if e.get('tags') else {})} for i, e in N.items() if i in used or 'aeroway' in e.get('tags', {})]
out += [{'type': 'way', 'id': w['id'], 'nodes': w['nodes'], 'tags': clean(w['tags'])} for w in ways]
json.dump({'elements': out}, open(OUT, 'w'), separators=(',', ':')); print(len(out), 'elements')
