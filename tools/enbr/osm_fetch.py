"""Bergen aerodrome data from the OpenStreetMap API (map call, 20 tiles: one call takes at most 50,000 nodes), trimmed to
what the build uses: aeroway features, buildings, roads, fences and fire stations, with their nodes.
usage: python3 tools/enbr/osm_fetch.py tools/enbr/aerodrome.json [folder of already fetched t_*.json tiles]"""
import glob, json, sys, urllib.request
OUT = sys.argv[1]; E = {}
if len(sys.argv) > 2: docs = [json.load(open(f)) for f in glob.glob(sys.argv[2] + '/t_*.json')]
else:
    docs = []
    for i in range(4):
        for j in range(5):
            lo, la = round(5.195 + .0125*i, 4), round(60.265 + .0125*j, 4)
            u = f'https://api.openstreetmap.org/api/0.6/map.json?bbox={lo},{la},{round(lo + .0125, 4)},{round(la + .0125, 4)}'
            docs.append(json.load(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'clearway-atc-build/1.0'}), timeout=120)))
for d in docs:
    for e in d['elements']: E[(e['type'], e['id'])] = e
KEYS = ('aeroway', 'building', 'highway', 'barrier', 'amenity', 'emergency', 'railway', 'man_made')
DROP = ('source', 'ref:GB:uprn', 'addr:city', 'addr:postcode', 'addr:street', 'addr:country', 'addr:housenumber', 'wikidata', 'wikipedia')
N = {i: e for (t, i), e in E.items() if t == 'node'}
box = lambda n: 5.199 < n["lon"] < 5.2395 and 60.2715 < n["lat"] < 60.3135
ways = [e for (t, i), e in E.items() if t == 'way' and any(k in e.get('tags', {}) for k in KEYS) and any(n in N and box(N[n]) for n in e['nodes'])]
used = {n for w in ways for n in w['nodes']}
clean = lambda t: {k: v for k, v in t.items() if k not in DROP and not k.startswith('name:')}
out = [{'type': 'node', 'id': i, 'lat': e['lat'], 'lon': e['lon'], **({'tags': clean(e['tags'])} if e.get('tags') else {})} for i, e in N.items() if i in used or 'aeroway' in e.get('tags', {})]
out += [{'type': 'way', 'id': w['id'], 'nodes': w['nodes'], 'tags': clean(w['tags'])} for w in ways]
json.dump({'elements': out}, open(OUT, 'w'), separators=(',', ':')); print(len(out), 'elements')
