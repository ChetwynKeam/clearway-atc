"""Ground surface from aerial photos, last step: lay the cleaned airfield into the country round it (wide.py) and cut it all
into tiles for src/surface.js. usage: tiles.py <config.json> <src dir> <out dir> ../clearway-ground/public/<icao>/surface"""
import cv2, numpy as np, json, sys, os
from imagery import rings
cfg = json.load(open(sys.argv[1])); SRC, WORK, OUT = sys.argv[2:5]; os.makedirs(OUT, exist_ok=True)
for f in os.listdir(OUT):
    if f.endswith('.webp'): os.remove(f'{OUT}/{f}')
(E0, N1), (W, H), R, B, T = cfg['origin'], cfg['size'], cfg['res'], cfg['block'], 1024
half = lambda a: cv2.resize(a, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA)
def grade(im, m=None):
    """light and colour everywhere; inside the airfield wear a little stronger too (local contrast over about 10 m)"""
    if 'balance' in cfg: im = cv2.merge([cv2.LUT(c, np.uint8(np.clip(np.arange(256)*k, 0, 255))) for c, k in zip(cv2.split(im), cfg['balance'])])      # a survey with a colour cast: blue, green, red
    l = cv2.cvtColor(im, cv2.COLOR_BGR2Lab); L = l[..., 0].astype(np.float32)
    if m is not None:
        s = cv2.resize(cv2.GaussianBlur(cv2.resize(L, None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA), (0, 0), 6), (L.shape[1], L.shape[0])); L += (L - s)*cfg.get('wear', .35)*m
    l[..., 0] = np.clip(L*cfg.get('light', 1), 0, 255); l[..., 1:] = np.clip((l[..., 1:].astype(np.float32) - 128)*cfg.get('colour', 1) + 128, 0, 255)
    return cv2.cvtColor(l, cv2.COLOR_Lab2BGR)
raw = np.vstack([np.hstack([cv2.imread(f"{SRC}/{cfg['years'][0]}_{i}_{j}.jpg") for i in range(W//B)]) for j in range(H//B)])
m = np.zeros(raw.shape[:2], np.uint8); cv2.fillPoly(m, [np.int32([[(e-E0)/R, (N1-n)/R] for e, n in b]) for b in rings(cfg)], 255)
if cfg.get('sea'):
    # the survey stops a little way offshore: the white beyond its edge becomes sea, carried on from the colour of the water at the edge
    def gap(im, r): w = cv2.resize(im, None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA); b = cv2.morphologyEx((w.min(-1) >= 252).astype(np.uint8), cv2.MORPH_OPEN, np.ones((max(5, int(28/r)),)*2, np.uint8)); return cv2.dilate(b, np.ones((9, 9), np.uint8))
    r4, e4, n4, w4_ = cfg['wide'][-1]; W4 = cv2.imread(f'{WORK}/wide{r4}.png'); lo = cv2.resize(W4, (640, 640), interpolation=cv2.INTER_AREA).astype(np.float32)
    wet = ((lo[..., 0] > lo[..., 2] + 18) & (lo.max(-1) < 130)).astype(np.float32); wet = cv2.erode(wet, np.ones((3, 3), np.uint8)); num, den = np.zeros_like(lo), np.zeros(lo.shape[:2], np.float32)
    for sg, k in ((6, 1), (20, 1e-2), (70, 1e-4), (200, 1e-6)): num += cv2.GaussianBlur(lo*wet[..., None], (0, 0), sg)*k; den += cv2.GaussianBlur(wet, (0, 0), sg)*k
    SEA = num/np.maximum(den, 1e-12)[..., None]
    def sea(im, r, e0, n1):
        g = gap(im, r)
        if not g.any(): return im
        H_, W_ = im.shape[:2]; q = cv2.GaussianBlur(cv2.dilate(g, np.ones((5, 5), np.uint8)).astype(np.float32), (0, 0), 3); px = r4*W4.shape[0]/640
        for y in range(0, H_, 512):
            for x in range(0, W_, 512):
                h, w = min(512, H_ - y), min(512, W_ - x); k = cv2.resize(np.maximum(q, g)[y//4:-(-(y+h)//4), x//4:-(-(x+w)//4)], (w, h), interpolation=cv2.INTER_LINEAR)
                if not k.any(): continue
                X, Y = np.meshgrid(((e0 - e4) + (x + np.arange(w))*r)/px - .5, ((n4 - n1) + (y + np.arange(h))*r)/px - .5); c = cv2.remap(SEA, X.astype(np.float32), Y.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
                im[y:y+h, x:x+w] = c*k[..., None] + im[y:y+h, x:x+w]*(1 - k[..., None])
        return im
elif cfg.get('water'):
    # one calm colour for all open water (water.py); "match": north of this line another survey, its colours brought to the rest
    WM, WC, MT = cv2.GaussianBlur(cv2.imread(cfg['water']['mask'], 0), (0, 0), .7), np.float32(cfg['water']['colour']), cfg.get('match'); _, e4, n4, s4 = cfg['wide'][-1]; WR = s4/WM.shape[0]; G_ = np.random.default_rng(3); WN = [cv2.GaussianBlur(G_.normal(0, 1, (1024, 1024)).astype(np.float32), (0, 0), s, borderType=cv2.BORDER_REFLECT) for s in (1.2, 40)]; WN = [x/x.std() for x in WN]
    def sea(im, r, e0, n1):
        for y in range(0, im.shape[0], 512):
            for x in range(0, im.shape[1], 1024):
                b = im[y:y+512, x:x+1024]; h, w = b.shape[:2]; e, n = e0 + (x + np.arange(w) + .5)*r, n1 - (y + np.arange(h) + .5)*r; t = b.astype(np.float32)
                if MT and n.max() > MT['north']: f = np.clip((n - MT['north'])/20 + .5, 0, 1)[:, None, None].astype(np.float32); t = t*(1 - f) + np.clip(t*np.float32(MT['gain']) + np.float32(MT['add']), 0, 255)*f
                X, Y = np.meshgrid(((e - e4)/WR - .5).astype(np.float32), ((n4 - n)/WR - .5).astype(np.float32)); k = cv2.remap(WM, X, Y, cv2.INTER_LINEAR).astype(np.float32)/255; k = np.clip((k - .5)*WR/max(r, 1) + .5, 0, 1)[..., None]
                if k.any():
                    at = lambda N, m: N[np.ix_(np.abs(np.int64(np.floor(n/m))) % 1024, np.abs(np.int64(np.floor(e/m))) % 1024)][..., None]; t = t*(1 - k) + (WC + at(WN[0], max(r, 1))*1.1 + at(WN[1], 8)*2.2)*k
                im[y:y+h, x:x+w] = np.clip(t, 0, 255)
        return im
else: sea = lambda im, *a: im
raw = sea(raw, R, E0, N1)
near = cv2.dilate(cv2.resize(m, None, fx=1/16, fy=1/16, interpolation=cv2.INTER_AREA), np.ones((25, 25), np.uint8))
m = cv2.resize(cv2.GaussianBlur(cv2.resize(m, None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA), (0, 0), 6), (m.shape[1], m.shape[0])).astype(np.float32)/255
clean = cv2.imread(f'{WORK}/clean.png'); a = m[..., None]
for y in range(0, raw.shape[0], 1024): raw[y:y+1024] = clean[y:y+1024]*a[y:y+1024] + raw[y:y+1024]*(1 - a[y:y+1024])
box = grade(raw, m); one = half(box); w2, w4 = [grade(sea(cv2.imread(f'{WORK}/wide{w[0]}.png'), *w[:3])) for w in cfg['wide']]
def lay(big, b, small, s): x, y = round((s[0]-b[1])/b[0]), round((b[2]-s[1])/b[0]); big[y:y+small.shape[0], x:x+small.shape[1]] = small
b2, b4 = cfg['wide']; lay(w2, b2, half(one), (E0, N1)); lay(w4, b4, half(w2), (b2[1], b2[2]))
LV = [(R, E0, N1, box), (R*2, E0, N1, one), (2, b2[1], b2[2], w2), (4, b4[1], b4[2], w4), (8, b4[1], b4[2], half(w4))]
out, n = [], 0
for z, (r, e0, n1, im) in enumerate(LV):
    have = []
    for j in range(-(-im.shape[0]//T)):
        for i in range(-(-im.shape[1]//T)):
            if z == 0 and not near[j*T//16:(j+1)*T//16, i*T//16:(i+1)*T//16].any(): continue   # full detail only round the airfield
            t = im[j*T:(j+1)*T, i*T:(i+1)*T]
            if t.shape[:2] != (T, T): p = np.zeros((T, T, 4), np.uint8); p[:t.shape[0], :t.shape[1], :3] = t; p[:t.shape[0], :t.shape[1], 3] = 255; t = p
            cv2.imwrite(f'{OUT}/{z}_{i}_{j}.webp', t, [cv2.IMWRITE_WEBP_QUALITY, cfg.get('quality', 70) - (0 if z < 2 else 8)]); have.append(f'{i}_{j}'); n += 1
    out.append(dict(res=r, e0=e0, n1=n1, w=im.shape[1]*r, h=im.shape[0]*r, tiles=' '.join(have)))
print(f"// {cfg['name']}'s real ground (src/surface.js): made by tools/surface/ from {sys.argv[1]}\nconst SURFACE = " + json.dumps(dict(size=T, credit=cfg['credit'], levels=out)) + ';')
print(n, 'tiles', sum(os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT))//1024, 'KB', file=sys.stderr)
