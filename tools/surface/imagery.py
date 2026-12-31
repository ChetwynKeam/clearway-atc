"""One picture of the ground from the config's web map service (wms, by year), any part it leaves blank (over a border) filled
from a second service (fill) brought to the first one's colours."""
import cv2, math, numpy as np, time, urllib.request
K = 1852*60
def rings(cfg): b = cfg['boundary']; return b if isinstance(b[0][0], list) else [b]          # one outline or several
def ask(url):
    for k in range(4):
        try:
            b = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'airport-ground-surface-tool/1.0'}), timeout=50).read()
            im = cv2.imdecode(np.frombuffer(b, np.uint8), 1)
            if im is not None: return im
            err = b[:300]                      # a message in place of a picture
        except Exception as x: err = x
        time.sleep(2 + 4*k)
    raise SystemExit(f'failed {url}: {err}')
def url(cfg, t, e, n, w, px, year=''):
    """the request for a square: {bbox} is south,west,north,east (WMS 1.3), {lonlat} west,south,east,north (ArcGIS)"""
    C = math.cos(math.radians(cfg['lat0'])); s, a, b, c = cfg['lat0']+(n-w)/K, cfg['lon0']+e/K/C, cfg['lat0']+n/K, cfg['lon0']+(e+w)/K/C
    for k, v in dict(bbox=f'{s:.8f},{a:.8f},{b:.8f},{c:.8f}', lonlat=f'{a:.8f},{s:.8f},{c:.8f},{b:.8f}', px=px, year=year).items(): t = t.replace('{'+k+'}', str(v))
    return t
def blank(im):
    """the part with no photo: large and white, out into its own corners and ragged edge"""
    w = (im.min(-1) >= 225).astype(np.uint8); b = cv2.morphologyEx((im.min(-1) >= 250).astype(np.uint8), cv2.MORPH_OPEN, np.ones((25, 25), np.uint8))
    if not b.any(): return b
    for k in range(12): b = cv2.dilate(b, np.ones((9, 9), np.uint8)) & w
    return cv2.dilate(b, np.ones((9, 9), np.uint8))
lab = lambda im: cv2.cvtColor((im/255).astype(np.float32), cv2.COLOR_BGR2Lab)
_match = {}
def match(cfg, year):
    """mean and spread of the land's colours in each, over the whole 20 km"""
    if year not in _match:
        r, e, n, w = cfg['wide'][-1]; st = []
        for u in (cfg['wms'], cfg['fill']):
            im = ask(url(cfg, u, e, n, w, 1280, year)); l = lab(im); ok = (cv2.erode(1 - blank(im), np.ones((5, 5), np.uint8)) > 0) & (l[..., 2] > -4)   # not the lake
            st.append((l[ok].mean(0), l[ok].std(0)))
        _match[year] = st
    return _match[year]
def picture(cfg, year, e, n, w, px):
    if px > cfg.get('most', 4096):             # more than the service gives at once: in quarters
        h = w/2; a, b, c, d = [picture(cfg, year, e + x*h, n - y*h, h, px//2) for y in (0, 1) for x in (0, 1)]; return np.vstack([np.hstack([a, b]), np.hstack([c, d])])
    im = ask(url(cfg, cfg['wms'], e, n, w, px, year))
    if not cfg.get('fill'): return im
    b = blank(im)
    if not b.any(): return im
    (m0, s0), (m1, s1) = match(cfg, year); f = lab(ask(url(cfg, cfg['fill'], e, n, w, px)))
    f = np.clip(cv2.cvtColor(((f - m1)*np.clip(s0/s1, .6, [1.4, 1, 1])*[1, .85, .85] + m0).astype(np.float32), cv2.COLOR_Lab2BGR)*255, 0, 255)
    a = np.maximum(b, cv2.GaussianBlur(cv2.dilate(b, np.ones((9, 9), np.uint8)).astype(np.float32), (0, 0), 4))[..., None]; return (f*a + im*(1 - a)).astype(np.uint8)
