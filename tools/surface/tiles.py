"""Ground surface from aerial photos, last step: lay the cleaned airfield into the country round it (wide.py) and cut it all
into tiles for src/surface.js. usage: tiles.py <config.json> <src dir> <out dir> <airport dir>/surface"""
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
near = cv2.dilate(cv2.resize(m, None, fx=1/16, fy=1/16, interpolation=cv2.INTER_AREA), np.ones((25, 25), np.uint8))
m = cv2.resize(cv2.GaussianBlur(cv2.resize(m, None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA), (0, 0), 6), (m.shape[1], m.shape[0])).astype(np.float32)/255
clean = cv2.imread(f'{WORK}/clean.png'); a = m[..., None]
for y in range(0, raw.shape[0], 1024): raw[y:y+1024] = clean[y:y+1024]*a[y:y+1024] + raw[y:y+1024]*(1 - a[y:y+1024])
box = grade(raw, m); one = half(box); w2, w4 = [grade(cv2.imread(f'{WORK}/wide{w[0]}.png')) for w in cfg['wide']]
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
