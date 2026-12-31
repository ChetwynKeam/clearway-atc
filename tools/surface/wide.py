"""Ground surface from aerial photos: the country round the airfield, so the photo never meets the street map on screen.
usage: wide.py <config.json> <out dir>   → <out>/wide2.png (2 m a pixel) and wide4.png (4 m), as cfg wide: [[res, e0, n1, size m], ...]"""
import cv2, json, numpy as np, os, sys, concurrent.futures as cf
from imagery import picture
cfg = json.load(open(sys.argv[1])); os.makedirs(sys.argv[2], exist_ok=True); n = 1280
for r, e0, n1, size in cfg['wide']:
    m = int(size/r/n)
    with cf.ThreadPoolExecutor(cfg.get('threads', 6)) as ex: t = list(ex.map(lambda a: picture(cfg, cfg['years'][0], e0 + a[0]*n*r, n1 - a[1]*n*r, n*r, n), [(i, j) for j in range(m) for i in range(m)]))
    cv2.imwrite(f'{sys.argv[2]}/wide{r}.png', np.vstack([np.hstack(t[j*m:(j+1)*m]) for j in range(m)]), [cv2.IMWRITE_PNG_COMPRESSION, 1])
