"""Ground surface from aerial photos, step 3: cut the cleaned ground to the airfield's boundary (soft edge) and into tiles
at 0.5, 1, 2 and 4 m a pixel for src/surface.js. usage: tiles.py <config.json> <clean.png> <airport dir>/surface"""
import cv2, numpy as np, json, sys, os
cfg = json.load(open(sys.argv[1])); im = cv2.imread(sys.argv[2]); OUT = sys.argv[3]; os.makedirs(OUT, exist_ok=True)
for f in os.listdir(OUT):
    if f.endswith('.webp'): os.remove(f'{OUT}/{f}')
(E0, N1), R, T = cfg['origin'], cfg['res'], 1024
# wear shows a little stronger, as it does from the tower: local contrast up over about 10 m
l = cv2.cvtColor(im, cv2.COLOR_BGR2Lab); L = l[..., 0].astype(np.float32); s = cv2.resize(cv2.GaussianBlur(cv2.resize(L, None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA), (0, 0), 6), (L.shape[1], L.shape[0]))
l[..., 0] = np.clip((L + (L - s)*cfg.get('wear', .35))*cfg.get('light', 1), 0, 255)
l[..., 1:] = np.clip((l[..., 1:].astype(np.float32) - 128)*cfg.get('colour', 1) + 128, 0, 255); im = cv2.cvtColor(l, cv2.COLOR_Lab2BGR)
m = np.zeros(im.shape[:2], np.uint8); cv2.fillPoly(m, [np.int32([[(e-E0)/R, (N1-n)/R] for e, n in cfg['boundary']])], 255); m = cv2.GaussianBlur(m, (0, 0), 8/R/2)
full = np.dstack([im, m]); lv, n = {}, 0
for z in range(4):
    a = full if z == 0 else cv2.resize(full, None, fx=.5**z, fy=.5**z, interpolation=cv2.INTER_AREA); have = []
    for j in range(-(-a.shape[0]//T)):
        for i in range(-(-a.shape[1]//T)):
            t = a[j*T:(j+1)*T, i*T:(i+1)*T]
            if t[..., 3].max() == 0: continue
            t = np.pad(t, ((0, T - t.shape[0]), (0, T - t.shape[1]), (0, 0))); t[t[..., 3] == 0] = 0
            cv2.imwrite(f'{OUT}/{z}_{i}_{j}.webp', t, [cv2.IMWRITE_WEBP_QUALITY, 72 if z < 2 else 80]); have.append(f'{i}_{j}'); n += 1
    lv[z] = have
print(json.dumps(dict(e0=E0, n1=N1, res=R, size=T, levels=[' '.join(lv[z]) for z in range(4)], credit=cfg['credit'])))
print(n, 'tiles', sum(os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT))//1024, 'KB', file=sys.stderr)
