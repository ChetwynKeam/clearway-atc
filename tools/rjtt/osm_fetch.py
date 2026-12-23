#!/usr/bin/env python3
"""OpenStreetMap (map API) around Haneda -> aerodrome.json. usage: python3 osm_fetch.py aerodrome.json"""
import urllib.request, json, sys
def get(b):
    w,s,e,n=b
    u=f'https://api.openstreetmap.org/api/0.6/map.json?bbox={w:.5f},{s:.5f},{e:.5f},{n:.5f}'
    try:
        return json.load(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'clearway-build'}),timeout=180))['elements']
    except urllib.error.HTTPError as ex:
        if ex.code!=400: raise
        mx,my=(w+e)/2,(s+n)/2
        return get((w,s,mx,my))+get((mx,s,e,my))+get((w,my,mx,n))+get((mx,my,e,n))
els={}
for x in get((139.745,35.525,139.825,35.585)):
    k=(x['type'],x['id']); els[k]=x
nodes={i:x for (t,i),x in els.items() if t=='node'}
out=[]
for (t,i),x in els.items():
    if t=='way':
        x['geometry']=[{'lat':nodes[n]['lat'],'lon':nodes[n]['lon']} for n in x['nodes'] if n in nodes]
        x['nodes']=[n for n in x['nodes'] if n in nodes]
        out.append(x)
    elif t=='node' and x.get('tags'): out.append(x)
    elif t=='relation' and ('aeroway' in x.get('tags',{}) or 'building' in x.get('tags',{})):
        for m in x['members']:
            if m['type']=='way' and ('way',m['ref']) in els:
                m['geometry']=[{'lat':nodes[n]['lat'],'lon':nodes[n]['lon']} for n in els[('way',m['ref'])]['nodes'] if n in nodes]
        out.append(x)
json.dump({'elements':out},open(sys.argv[1],'w'))
