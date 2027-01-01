"""Open water for airports by the sea, where the aerial survey is patchy or glary: a mask from the Sentinel-2 satellite, which sees water
as black in the near infrared (bridges, piers and islands stay out of it, ships drop out between days). tiles.py paints it one calm colour
("water" in the config). usage: water.py <config.json> <out dir of satellite.py> <mask.png>   → 5 m a pixel over the widest box"""
import json, sys, numpy as np, cv2
cfg = json.load(open(sys.argv[1])); w = np.load(sys.argv[2] + '/sat.npz')['nir'] < cfg['water'].get('below', .055)*510; _, e0, n1, sz = cfg['wide'][-1]; R = sz/w.shape[0]
m = np.uint8(cv2.GaussianBlur(w.astype(np.float32)*255, (0, 0), .8) > 127)
for v, least in ((1, 20000), (0, 3000)):          # no puddles and building shadows; no specks of land but piers
    n, lab, st, _ = cv2.connectedComponentsWithStats(np.uint8(m == v), connectivity=4); small = np.isin(lab, np.flatnonzero(st[:, 4]*R*R < least)) & (m == v); m[small] = 1 - v
xy = lambda P: np.int32([[(e-e0)/R*16, (n1-n)/R*16] for e, n in P])
for x in cfg['runways']: cv2.line(m, *[tuple(map(int, p)) for p in xy([x['a'], x['b']])], 0, int(150/R), cv2.LINE_8, 4)
for P in cfg['paving']['lines']: cv2.polylines(m, [xy(P)], False, 0, int(60/R), cv2.LINE_8, 4)
cv2.imwrite(sys.argv[3], m*255); print(round(m.mean(), 3), 'water')
