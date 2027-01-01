# osm.py <icao> <lat> <lon> <e0> <n1> <w> <h> <out>: map outlines over the detailed box, in metres; small squares, one at a time
import sys,json,math,time,os,urllib.request as u,urllib.parse as q,urllib.error
u.HTTPError=urllib.error.HTTPError
k,la,lo,e0,n1,w,h=sys.argv[1],*map(float,sys.argv[2:8]);S=sys.argv[8]+'/';K=111120;C=math.cos(math.radians(la));out={};B=1280
os.makedirs(S+'osm',exist_ok=True);miss=0
KEYS=('building','highway','aeroway','natural','landuse','leisure','waterway','railway','amenity')
def direct(s0,w0,n0,e0_,deep=0):
    # OpenStreetMap's own API, for a small square; in quarters if it holds too much
    try: r=json.load(u.urlopen(u.Request(f'https://api.openstreetmap.org/api/0.6/map.json?bbox={w0:.6f},{s0:.6f},{e0_:.6f},{n0:.6f}',headers={'User-Agent':'airport-ground-surface-tool/1.0'}),timeout=60))['elements']
    except u.HTTPError as x:
        if x.code!=400 or deep>2: raise
        m,c=(s0+n0)/2,(w0+e0_)/2;o={}
        for q_ in ((s0,w0,m,c),(s0,c,m,e0_),(m,w0,n0,c),(m,c,n0,e0_)):
            for x in direct(*q_,deep+1): o[x['type']+str(x['id'])]=x
        return list(o.values())
    time.sleep(1.5);N={x['id']:dict(lat=x['lat'],lon=x['lon']) for x in r if x['type']=='node'};W={x['id']:[N.get(i) for i in x['nodes']] for x in r if x['type']=='way'};o=[]
    for x in r:
        t=x.get('tags',{})
        if not any(k in t for k in KEYS): continue
        if x['type']=='way': o.append(dict(type='way',id=x['id'],tags=t,geometry=W[x['id']]))
        elif x['type']=='relation': o.append(dict(type='relation',id=x['id'],tags=t,members=[dict(role=m_['role'],geometry=W[m_['ref']]) for m_ in x['members'] if m_['type']=='way' and m_['ref'] in W]))
    return o
for b in range(int(h//B)):
  for a in range(int(w//B)):
    f=f'{S}osm/{a}_{b}.json'
    if not os.path.exists(f):
        E0,N1=e0+a*B,n1-b*B;bb=f"{la+(N1-B)/K:.6f},{lo+E0/K/C:.6f},{la+N1/K:.6f},{lo+(E0+B)/K/C:.6f}"
        Q=f'[out:json][timeout:25][bbox:{bb}];(way["building"];relation["building"];way["highway"];way["railway"="rail"];way["aeroway"];relation["aeroway"];way["amenity"="parking"];way["natural"];relation["natural"="water"];way["landuse"];way["leisure"];way["waterway"];);out geom;'
        for t in range(1):
            try: r=json.load(u.urlopen(u.Request('https://overpass.kumi.systems/api/interpreter',data=q.urlencode({'data':Q}).encode(),headers={'User-Agent':'airport-ground-surface-tool/1.0'}),timeout=30));json.dump(r['elements'],open(f,'w'));break
            except Exception as x: pass
        else:
            try: json.dump(direct(la+(N1-B)/K,lo+E0/K/C,la+N1/K,lo+(E0+B)/K/C),open(f,'w'))
            except Exception as x: miss+=1;print('missed',a,b,x,flush=True);continue
        time.sleep(.7)
    for x in json.load(open(f)): out[x['type']+str(x['id'])]=x
m=lambda g:[[round((p['lon']-lo)*K*C,1),round((p['lat']-la)*K,1)] for p in g if p];L=[]
for x in out.values():
    t=x.get('tags',{})
    if 'geometry' in x: L.append((t,[m(x['geometry'])]))
    else: L.append((t,[m(y['geometry']) for y in x.get('members',[]) if 'geometry' in y and y.get('role')!='inner']))
json.dump(L,open(S+'map.json','w'));print(len(L),'outlines',miss,'missed')
