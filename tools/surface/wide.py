"""Ground surface from aerial photos: the country round the airfield, so the photo never meets the street map on screen.
usage: wide.py <config.json> <out dir>   → <out>/wide2.png (2 m a pixel) and wide4.png (4 m), as cfg wide: [[res, e0, n1, size m], ...]"""
import cv2, json, math, numpy as np, sys, urllib.request, concurrent.futures as cf
cfg = json.load(open(sys.argv[1])); K = 1852*60; C = math.cos(math.radians(cfg['lat0']))
def get(a):
    r, e, n, px = a; B = r*px
    bb = f"{cfg['lat0']+(n-B)/K:.8f},{cfg['lon0']+e/K/C:.8f},{cfg['lat0']+n/K:.8f},{cfg['lon0']+(e+B)/K/C:.8f}"
    for k in range(3):
        try: return cv2.imdecode(np.frombuffer(urllib.request.urlopen(cfg['wms'].format(bbox=bb, px=px, year=cfg['years'][0]), timeout=50).read(), np.uint8), 1)
        except Exception as x: err = x
    raise SystemExit(f'failed {a} {err}')
for r, e0, n1, size in cfg['wide']:
    n = 1280; m = int(size/r/n); jobs = [(r, e0 + i*n*r, n1 - j*n*r, n) for j in range(m) for i in range(m)]
    with cf.ThreadPoolExecutor(4) as ex: t = list(ex.map(get, jobs))
    cv2.imwrite(f'{sys.argv[2]}/wide{r}.png', np.vstack([np.hstack(t[j*m:(j+1)*m]) for j in range(m)]), [cv2.IMWRITE_PNG_COMPRESSION, 1])
