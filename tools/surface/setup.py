"""Ground surface from aerial photos, before step 1: write an airport's config from its own ground data (src/airports/<icao>-ground.js).
The part of the photo to clean is worked out from the runways, taxiways, stands and aprons.
usage: setup.py <icao> <source json: name, lat0, lon0, origin, size, years, wms, credit, wide and any other key> <config out>"""
import cv2, json, numpy as np, subprocess, sys
icao, src, dst = sys.argv[1:4]; cfg = json.load(open(src))
import os
if 'geometry' in cfg: G = json.load(open(cfg.pop('geometry'))); cfg['lat0'], cfg['lon0'] = G['origin']       # from geometry.cjs
else: G = json.loads(subprocess.check_output(['node', '-e', f'''const s=require("fs").readFileSync("src/airports/{icao}-ground.js","utf8");
const n=s.match(/const (\\w+_GROUND) *=/)[1];console.log(JSON.stringify(new Function(s+";return "+n)()))''']))
# the point the ground data is measured from: not always quite the published reference point
import math, os, re
m_ = re.search(r'^A = (\(.*?\))\s*#', open(f'tools/{icao}_ground.py').read(), re.M) if os.path.exists(f'tools/{icao}_ground.py') else None
if m_: cfg['lat0'], cfg['lon0'] = eval(m_[1], {})
elif 'lat0' not in cfg: cfg['lat0'], cfg['lon0'] = eval(re.search(icao.upper() + r': (\[[^\]]*\])', open('src/core.js').read())[1], {})          # the map's origin
G['aprons'] = cfg.pop('addAprons', []) + G['aprons']; G['buildings'] += [dict(pts=b) for b in cfg.pop('addBuildings', [])]          # what the game's own data leaves out
for R in G['runways']: R.setdefault('width', cfg.get('widths', {}).get(R['id'], cfg.get('width', 45)))           # some keep it in the engine
(E0, N1), (W, H), r = cfg['origin'], cfg['size'], 8
q = lambda p: [(p[0]-E0)/r, (N1-p[1])/r]
def side(R, h):
    (a, b), (c, d) = R['a'], R['b']; L = np.hypot(c-a, d-b); v = (-(d-b)/L*h, (c-a)/L*h)
    return [[a+v[0], b+v[1]], [c+v[0], d+v[1]], [c-v[0], d-v[1]], [a-v[0], b-v[1]]]
m = np.zeros((H//r, W//r), np.uint8); at = {n[0]: n[1:3] for n in G['nodes']}
for R in G['runways']: cv2.fillPoly(m, [np.int32([q(p) for p in side(R, 110)])], 1)
for a in G['aprons']: cv2.polylines(m, [np.int32([q(p) for p in a])], True, 1, 8); cv2.fillPoly(m, [np.int32([q(p) for p in a])], 1)
for e in G['edges']: cv2.polylines(m, [np.int32([q(p) for p in [at[e[0]], *(e[3] if len(e) > 3 and isinstance(e[3], list) else []), at[e[1]]]])], False, 1, 12)
k = lambda d: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(d/r)*2+1,)*2)
m = cv2.copyMakeBorder(m, 60, 60, 60, 60, cv2.BORDER_CONSTANT); m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, k(160))[60:-60, 60:-60]
cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
cfg['boundary'] = [[[int(E0 + p[0][0]*r), int(N1 - p[0][1]*r)] for p in cv2.approxPolyDP(c, 1.5, True)] for c in cs if cv2.contourArea(c)*r*r > 2e4]
cfg['runways'] = [dict(a=R['a'], b=R['b'], width=R['width']) for R in G['runways']]
cfg['runwayPolys'] = [side(R, R['width']/2) for R in G['runways']]; cfg['buildings'] = [b['pts'] for b in G['buildings']]
cfg['mixed'] = cfg.get('mixed', True)
if cfg['mixed']:            # only what is mapped as paving is cleaned; car parks and the like stay as photographed
    def stand(g):           # where an aircraft on it reaches: nose stop, heading
        (x, y) = g[2]; h = math.radians(g[4]) if len(g) > 4 else math.atan2(x - at[g[3]][0], y - at[g[3]][1]); f, r = (math.sin(h), math.cos(h)), (math.cos(h), -math.sin(h))
        return [[x + f[0]*a + r[0]*b, y + f[1]*a + r[1]*b] for a, b in ((10, -32), (10, 32), (-70, 32), (-70, -32))]
    cfg['paving'] = dict(areas=[*G['aprons'], *[stand(g) for g in G['gates']], *[side(R, R['width']/2 + (12 if cfg.get('dry') else 170)) for R in G['runways']]], parked=len(G['aprons']) + len(G['gates']), lines=[[at[e[0]], *(e[3] if len(e) > 3 and isinstance(e[3], list) else []), at[e[1]]] for e in G['edges']])
cfg['stands'] = len(G['gates'])
json.dump(cfg, open(dst, 'w'))
