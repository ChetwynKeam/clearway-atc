"""Ground surface from aerial photos, step 1: download the surveys of an airfield.
Swisstopo's SWISSIMAGE is open data (credit "© swisstopo"). Only use a source whose licence allows the pictures to be
changed and published. usage: fetch.py <config.json> <out dir>"""
import json, math, os, sys, urllib.request, concurrent.futures as cf
cfg = json.load(open(sys.argv[1])); OUT = sys.argv[2]; os.makedirs(OUT, exist_ok=True)
K = 1852*60; C = math.cos(math.radians(cfg['lat0'])); (E0, N1), (W, H), B, R = cfg['origin'], cfg['size'], cfg['block'], cfg['res']
def get(a):
    y, i, j = a; f = f'{OUT}/{y}_{i}_{j}.jpg'
    if os.path.exists(f): return
    e, n = E0 + i*B, N1 - j*B
    bb = f"{cfg['lat0']+(n-B)/K:.8f},{cfg['lon0']+e/K/C:.8f},{cfg['lat0']+n/K:.8f},{cfg['lon0']+(e+B)/K/C:.8f}"
    u = cfg['wms'].format(bbox=bb, px=int(B/R), year=y)
    for k in range(3):
        try:
            d = urllib.request.urlopen(u, timeout=60).read()
            if d[:2] == b'\xff\xd8': open(f, 'wb').write(d); return
            err = d[:200]
        except Exception as x: err = x
    print('failed', f, err)
with cf.ThreadPoolExecutor(4) as ex: list(ex.map(get, [(y, i, j) for y in cfg['years'] for i in range(W//B) for j in range(H//B)]))
