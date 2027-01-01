"""One picture of the ground from the config's web map service (wms, by year), any part it leaves blank (over a border) filled
from a second service (fill) brought to the first one's colours."""
import cv2, functools, math, numpy as np, time, urllib.error, urllib.request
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
_stac = {}
def stac(cfg, year, e, n, w, px):
    """from a catalogue of whole photos (cfg stac: search address, collection, token address), laid on the same north-up grid"""
    import json, os, rasterio; from rasterio.warp import transform; from rasterio.windows import Window
    for k, v in dict(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_TIMEOUT='40', GDAL_HTTP_CONNECTTIMEOUT='10').items(): os.environ.setdefault(k, v)
    c = cfg['stac']; H = {'Content-Type': 'application/json', 'User-Agent': 'airport-ground-surface-tool/1.0'}
    get = lambda u, b=None: json.load(urllib.request.urlopen(urllib.request.Request(u, headers=H, data=b and json.dumps(b).encode()), timeout=50))
    west, south, east, north = map(float, url(cfg, '{lonlat}', e, n, w, px).split(','))
    if 'token' not in _stac or time.time() > _stac['until']: _stac.update(token=get(c['token'])['token'], until=time.time() + 1200)
    f = get(c['search'], dict(collections=[c['collection']], bbox=[west, south, east, north], datetime=f'{year}-01-01T00:00:00Z/{year}-12-31T23:59:59Z', limit=100))['features']
    out = np.zeros((px, px, 3), np.uint8); todo = np.ones((px, px), bool)
    for a in sorted(x['assets']['image']['href'] for x in f):
        ok = np.zeros((px, px), bool)
        for k in range(4):
            try:
                with rasterio.open(f"{a}?{_stac['token']}") as d:
                    g = np.linspace(0, px, 33); X, Y = np.meshgrid(west + g/px*(east-west), north - g/px*(north-south))      # where each point of the picture is on this photo
                    x, y = transform('EPSG:4326', d.crs, X.ravel(), Y.ravel()); q = ~d.transform; x, y = np.array(x), np.array(y)
                    cx, cy = (q.a*x + q.b*y + q.c).reshape(33, 33), (q.d*x + q.e*y + q.f).reshape(33, 33)
                    z = max(1, (cx.max() - cx.min())/px); o = int(8*z)
                    x0, x1, y0, y1 = max(0, int(cx.min()) - o), min(d.width, int(cx.max()) + o), max(0, int(cy.min()) - o), min(d.height, int(cy.max()) + o)
                    if x1 <= x0 or y1 <= y0: break
                    h, v = max(1, round((y1-y0)/z)), max(1, round((x1-x0)/z))
                    r = d.read([3, 2, 1], window=Window(x0, y0, x1-x0, y1-y0), out_shape=(3, h, v), resampling=rasterio.enums.Resampling.average).transpose(1, 2, 0)
                    t = np.float32([[32/px, 0, 16/px], [0, 32/px, 16/px]]); at = lambda m, o, f: cv2.warpAffine(((m - o)*f - .5).astype(np.float32), t, (px, px), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
                    mx, my = at(cx, x0, v/(x1-x0)), at(cy, y0, h/(y1-y0)); r = cv2.remap(np.ascontiguousarray(r), mx, my, cv2.INTER_CUBIC)
                    ok = todo & (mx > 2) & (mx < v - 3) & (my > 2) & (my < h - 3) & (r.max(-1) > 0)          # clear of its edge: they overlap
                break
            except rasterio.errors.RasterioIOError as x:
                if k == 3: raise SystemExit(f'failed {a}: {x}')
                time.sleep(3 + 4*k)
        if ok.any(): out[ok] = r[ok]
        todo &= ~ok
        if not todo.any(): break
    out[todo] = 255; return out
@functools.lru_cache(maxsize=600)
def _tile(u):
    """one map tile; None where the service has none there"""
    for k in range(4):
        try:
            b = urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'airport-ground-surface-tool/1.0'}), timeout=40).read()
            i = cv2.imdecode(np.frombuffer(b, np.uint8), 1)
            if i is not None: return i
        except urllib.error.HTTPError as x:
            if x.code == 404: return None
        except OSError: pass
        time.sleep(2 + 3*k)
    raise SystemExit('failed ' + u)
def xyz(cfg, year, e, n, w, px):
    """from a web map's square tiles (cfg xyz: {z} {x} {y} {year} {ext}; ext: the years that are not jpg), laid on the same north-up grid"""
    la0, lo0 = cfg['lat0'], cfg['lon0']; K = 111120; c = math.cos(math.radians(la0))
    z = min(cfg.get('zoom', 18), math.ceil(math.log2(40075016.7*c/256/(w/px)) - .35)); N = 2**z*256
    s = (np.arange(px) + .5)*w/px; X = ((lo0 + (e + s)/K/c) + 180)/360*N - .5; la = np.radians(la0 + (n - s)/K); Y = (1 - np.arcsinh(np.tan(la))/np.pi)/2*N - .5
    x0, x1, y0, y1 = int(X[0] - 3)//256, int(X[-1] + 3)//256, int(Y[0] - 3)//256, int(Y[-1] + 3)//256
    m = np.zeros(((y1 - y0 + 1)*256, (x1 - x0 + 1)*256, 3), np.uint8); has = np.zeros(m.shape[:2], np.uint8)
    import concurrent.futures as cf; at = lambda i, j: cfg['xyz'].format(z=z, x=i, y=j, year=year, ext=cfg.get('ext', {}).get(year, 'jpg'))
    with cf.ThreadPoolExecutor(4) as ex: got = dict(ex.map(lambda q: (q, _tile(at(*q))), [(i, j) for j in range(y0, y1 + 1) for i in range(x0, x1 + 1)]))
    for j in range(y0, y1 + 1):
        for i in range(x0, x1 + 1):
            t = got[i, j]
            if t is not None: m[(j-y0)*256:(j-y0+1)*256, (i-x0)*256:(i-x0+1)*256] = t; has[(j-y0)*256:(j-y0+1)*256, (i-x0)*256:(i-x0+1)*256] = (t.max(-1) > 0) & (t.min(-1) < 255)
    a, b = np.meshgrid((X - x0*256).astype(np.float32), (Y - y0*256).astype(np.float32))
    out = cv2.remap(m, a, b, cv2.INTER_CUBIC); ok = cv2.remap(cv2.erode(cv2.morphologyEx(has, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)), np.ones((3, 3), np.uint8)), a, b, cv2.INTER_NEAREST)
    out[ok == 0] = 255; return out
_sat = {}
def gaps(cfg, im, e, n, w, px):
    """where the survey has nothing (black), the satellite's picture (satellite.py's sat.npz, cfg gaps)"""
    b = cv2.morphologyEx((im.max(-1) < 4).astype(np.uint8), cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))
    if not b.any(): return im
    if 'mid' not in _sat: _sat['mid'] = np.load(cfg['gaps'])['mid']
    m = _sat['mid']; _, e0, n1, size = cfg['wide'][-1]; r = size/m.shape[0]; s = (np.arange(px) + .5)*w/px; x, y = np.meshgrid(((e + s - e0)/r - .5).astype(np.float32), ((n1 - n + s)/r - .5).astype(np.float32))
    f = cv2.remap(m, x, y, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); k = max(2, 24*px/w); g = cv2.dilate(b, np.ones((7, 7), np.uint8)); a = np.maximum(g, np.clip(cv2.GaussianBlur(g.astype(np.float32), (0, 0), k)*2, 0, 1))[..., None]
    return (f*a + im*(1 - a)).astype(np.uint8)
def picture(cfg, year, e, n, w, px):
    if 'stac' in cfg: return stac(cfg, year, e, n, w, px)
    if 'xyz' in cfg: return xyz(cfg, year, e, n, w, px)
    if px > cfg.get('most', 4096):             # more than the service gives at once: in quarters
        h = w/2; a, b, c, d = [picture(cfg, year, e + x*h, n - y*h, h, px//2) for y in (0, 1) for x in (0, 1)]; return np.vstack([np.hstack([a, b]), np.hstack([c, d])])
    im = ask(url(cfg, cfg['wms'].replace('{rasters}', cfg.get('rasters', {}).get(year, '')), e, n, w, px, year))          # rasters: which photos of an image service make up each year
    if cfg.get('gaps'): im = gaps(cfg, im, e, n, w, px)
    if not cfg.get('fill'): return im
    b = blank(im)
    if not b.any(): return im
    (m0, s0), (m1, s1) = match(cfg, year); f = lab(ask(url(cfg, cfg['fill'], e, n, w, px)))
    f = np.clip(cv2.cvtColor(((f - m1)*np.clip(s0/s1, .6, [1.4, 1, 1])*[1, .85, .85] + m0).astype(np.float32), cv2.COLOR_Lab2BGR)*255, 0, 255)
    a = np.maximum(b, cv2.GaussianBlur(cv2.dilate(b, np.ones((9, 9), np.uint8)).astype(np.float32), (0, 0), 4))[..., None]; return (f*a + im*(1 - a)).astype(np.uint8)
