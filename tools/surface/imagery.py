"""One picture of the ground from the config's web map service (wms, by year), any part it leaves blank (over a border) filled
from a second service (fill) brought to the first one's colours."""
import cv2, math, numpy as np, urllib.request
K = 1852*60
def ask(url):
    for k in range(4):
        try: return cv2.imdecode(np.frombuffer(urllib.request.urlopen(url, timeout=50).read(), np.uint8), 1)
        except Exception as x: err = x
    raise SystemExit(f'failed {url}: {err}')
def bbox(cfg, e, n, w): C = math.cos(math.radians(cfg['lat0'])); return f"{cfg['lat0']+(n-w)/K:.8f},{cfg['lon0']+e/K/C:.8f},{cfg['lat0']+n/K:.8f},{cfg['lon0']+(e+w)/K/C:.8f}"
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
            im = ask(u.format(bbox=bbox(cfg, e, n, w), px=1280, year=year)); l = lab(im); ok = (cv2.erode(1 - blank(im), np.ones((5, 5), np.uint8)) > 0) & (l[..., 2] > -4)   # not the lake
            st.append((l[ok].mean(0), l[ok].std(0)))
        _match[year] = st
    return _match[year]
def picture(cfg, year, e, n, w, px):
    im = ask(cfg['wms'].format(bbox=bbox(cfg, e, n, w), px=px, year=year))
    if not cfg.get('fill'): return im
    b = blank(im)
    if not b.any(): return im
    (m0, s0), (m1, s1) = match(cfg, year); f = lab(ask(cfg['fill'].format(bbox=bbox(cfg, e, n, w), px=px)))
    f = np.clip(cv2.cvtColor(((f - m1)*np.clip(s0/s1, .6, [1.4, 1, 1])*[1, .85, .85] + m0).astype(np.float32), cv2.COLOR_Lab2BGR)*255, 0, 255)
    a = np.maximum(b, cv2.GaussianBlur(cv2.dilate(b, np.ones((9, 9), np.uint8)).astype(np.float32), (0, 0), 4))[..., None]; return (f*a + im*(1 - a)).astype(np.uint8)
