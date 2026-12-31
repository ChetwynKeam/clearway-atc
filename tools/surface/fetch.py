"""Ground surface from aerial photos, step 1: download the surveys of an airfield.
Swisstopo's SWISSIMAGE is open data (credit "© swisstopo"), as is IGN's BD ORTHO in France (Etalab 2.0, credit "© IGN").
Only use a source whose licence allows the pictures to be changed and published. usage: fetch.py <config.json> <out dir>"""
import cv2, json, os, sys, concurrent.futures as cf
from imagery import picture
cfg = json.load(open(sys.argv[1])); OUT = sys.argv[2]; os.makedirs(OUT, exist_ok=True); (E0, N1), (W, H), B = cfg['origin'], cfg['size'], cfg['block']
def get(a):
    y, i, j = a; f = f'{OUT}/{y}_{i}_{j}.jpg'
    if not os.path.exists(f): cv2.imwrite(f, picture(cfg, y, E0 + i*B, N1 - j*B, B, int(B/cfg['res'])), [cv2.IMWRITE_JPEG_QUALITY, 95])
with cf.ThreadPoolExecutor(cfg.get('threads', 6)) as ex: list(ex.map(get, [(y, i, j) for y in cfg['years'] for i in range(W//B) for j in range(H//B)]))
