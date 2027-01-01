"""Painted ground for airports without open aerial photos, step 1: real colours from the EU's Sentinel-2 satellite (10 m a pixel, free to
change and publish with the credit "Contains modified Copernicus Sentinel data [year]"). Several clear days are put together, so clouds
and most parked aircraft drop out. usage: satellite.py <config.json> <out dir>   → <out>/sat.npz: mid, low (what is there on the darker
days: no white aircraft) as sRGB, and green (how leafy, 0..1), 5 m a pixel over the widest box"""
import cv2, json, math, numpy as np, os, sys, urllib.request, rasterio, concurrent.futures as cf
from rasterio.vrt import WarpedVRT; from rasterio.transform import from_bounds; from rasterio.enums import Resampling
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_TIMEOUT='30', GDAL_HTTP_MAX_RETRY='3', GDAL_HTTP_RETRY_DELAY='2')
cfg = json.load(open(sys.argv[1])); os.makedirs(sys.argv[2], exist_ok=True); PC = 'https://planetarycomputer.microsoft.com/api/'
def ask(u, b=None): return json.load(urllib.request.urlopen(urllib.request.Request(u, data=b and json.dumps(b).encode(), headers={'Content-Type': 'application/json', 'User-Agent': 'airport-ground-surface-tool/1.0'}), timeout=40))
la, lo = cfg['lat0'], cfg['lon0']; K = 111120; C = math.cos(math.radians(la)); _, e0, n1, size = cfg['wide'][-1]; n = int(size/5)
box = (lo + e0/K/C, la + (n1 - size)/K, lo + (e0 + size)/K/C, la + n1/K); tok = ask(PC + 'sas/v1/token/sentinel-2-l2a')['token']
months = cfg.get('months', [4, 9] if la > 0 else [1, 12])
f = ask(PC + 'stac/v1/search', dict(collections=['sentinel-2-l2a'], bbox=list(box), datetime='2023-01-01T00:00:00Z/2026-12-30T00:00:00Z',
    query={'eo:cloud_cover': {'lt': cfg.get('cloud', 15)}}, sortby=[{'field': 'eo:cloud_cover', 'direction': 'asc'}], limit=400))['features']
days = {}
for x in f:
    d = x['properties']['datetime'][:10]
    if months[0] <= int(d[5:7]) <= months[1] and len(x['bbox']) == 4: days.setdefault(d, []).append(x)
def read(a):          # a day's pictures side by side: an airport may lie where two of them meet
    o = None
    for x in a[0]:
        i = one((x, a[1])); o = i if o is None else np.where(o == 0, i, o)
        if (o == 0).mean() < .005: break
    return o
def one(a):
    x, b = a
    with rasterio.open(x['assets'][b]['href'] + '?' + tok) as d, WarpedVRT(d, crs='EPSG:4326', transform=from_bounds(*box, n, n), width=n, height=n, resampling=Resampling.cubic) as v: return v.read(1)
def whole(xs):        # the day's pictures take in all of the box (they can end part-way across it)
    hit = lambda g, x, y: any(cv2.pointPolygonTest(np.float32([[(u - lo)*1e3, (v - la)*1e3] for u, v in p[0]]), (float((x - lo)*1e3), float((y - la)*1e3)), False) >= 0 for p in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']))
    return all(any(hit(x['geometry'], X, Y) for x in xs) for X in np.linspace(box[0], box[2], 5) for Y in np.linspace(box[1], box[3], 5))
pick = sorted(days.values(), key=lambda xs: not whole(xs))[:cfg.get('scenes', 10)]; B = ('B02', 'B03', 'B04', 'B08')
with cf.ThreadPoolExecutor(8) as ex: r = list(ex.map(read, [(x, b) for x in pick for b in B]))
st = [np.dstack(r[i*4:i*4+4]) for i in range(len(pick))]; st = [s for s in st if (s[..., 0] == 0).mean() < .02]
st = np.stack([np.clip((s.astype(np.float32) - 1000)/10000, 0, 1) for s in st])                    # reflectance
# every day brought to the same brightness, then the middle one and a dark one of each spot
g = np.median(st[..., :3].reshape(len(st), -1, 3)[:, ::97], 1); st[..., :3] *= (np.median(g, 0)/np.maximum(g, 1e-3))[:, None, None]; st = np.take_along_axis(st, st[..., :3].sum(-1).argsort(0)[..., None], 0)          # by how bright the day was there, its colours kept together
mid, low = st[len(st)//2], st[max(0, round(len(st)*.25))]
srgb = lambda a: np.uint8(np.clip(np.clip(a[..., :3]*cfg.get('expose', 1.5), 0, 1)**(1/2.2)*255, 0, 255))
green = np.clip((mid[..., 3] - mid[..., 2])/np.maximum(mid[..., 3] + mid[..., 2], .02), 0, 1)
np.savez(sys.argv[2] + '/sat.npz', mid=srgb(mid), low=srgb(low), green=np.uint8(green*255), nir=np.uint8(np.clip(np.sort(st[..., 3], 0)[max(0, round(len(st)*.3) - 1)], 0, .5)*510))          # near infrared, 255 = half the light: water is black in it; print(len(st), 'days', sorted(x[0]['properties']['datetime'][:10] for x in pick))
