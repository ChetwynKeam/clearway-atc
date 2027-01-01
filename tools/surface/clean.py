"""Ground surface from aerial photos, step 2: clean the photos so only the bare ground is left.
Parked aircraft, vehicles and their shadows move from one survey to the next while slabs, repairs and rubber stay, so
whatever looks out of place in the newest survey is replaced with the same spot from the other surveys; where every
survey has something parked, it is filled from the ground around it. Painted lines and runway markings are taken out
too: the game paints its own. usage: clean.py <config.json> <src dir> <out dir> [i,j ...: only these tiles again]"""
import cv2, numpy as np, json, sys, os
from concurrent.futures import ProcessPoolExecutor
from imagery import blank, rings
cfg = json.load(open(sys.argv[1])); SRC, OUT = sys.argv[2], sys.argv[3]
R, (E0, N1), (W, H) = cfg['res'], cfg['origin'], cfg['size']
YEARS, B = cfg['years'], int(cfg['block']/cfg['res'])
PW, PH = int(W/R), int(H/R); PAD = 200; T = 1280
px = lambda e, n: ((e - E0)/R, (N1 - n)/R)

def window(y, x0, y0, x1, y1):
    out = np.zeros((y1 - y0, x1 - x0, 3), np.uint8)
    for i in range(max(0, x0)//B, (min(PW, x1) - 1)//B + 1):
        for j in range(max(0, y0)//B, (min(PH, y1) - 1)//B + 1):
            im = cv2.imread(f'{SRC}/{y}_{i}_{j}.jpg'); a, b = max(x0, i*B), max(y0, j*B); c, d = min(x1, (i+1)*B), min(y1, (j+1)*B)
            out[b-y0:d-y0, a-x0:c-x0] = im[b-j*B:d-j*B, a-i*B:c-i*B]
    return out
def polymask(shape, polys, x0, y0, grow=0):
    m = np.zeros(shape, np.uint8)
    for p in polys: cv2.fillPoly(m, [np.int32([[px(e, n)[0] - x0, px(e, n)[1] - y0] for e, n in p])], 1)
    return cv2.dilate(m, np.ones((grow*2+1,)*2, np.uint8)) if grow else m
def blur_fill(img, ok, s):
    """fill where ok is 0 from the ground around, small scale first"""
    out = img*ok[..., None]; w = ok.astype(np.float32); done = ok.astype(np.float32); res = img*ok[..., None]
    for k in (s, s*3, s*9, s*27):
        f = 8 if k > 24 else 1
        a, b = (cv2.resize(out, None, fx=1/f, fy=1/f, interpolation=cv2.INTER_AREA), cv2.resize(w, None, fx=1/f, fy=1/f, interpolation=cv2.INTER_AREA)) if f > 1 else (out, w)
        a, b = cv2.GaussianBlur(a, (0, 0), k/f), cv2.GaussianBlur(b, (0, 0), k/f)
        if f > 1: a, b = cv2.resize(a, (img.shape[1], img.shape[0])), cv2.resize(b, (img.shape[1], img.shape[0]))
        t = np.clip(b*8, 0, 1)*(1 - done); res += (a/np.maximum(b, 1e-4)[..., None])*t[..., None]; done += t
    return res + img*(1 - done)[..., None]
def lab(i): return cv2.cvtColor((i/255).astype(np.float32), cv2.COLOR_BGR2Lab)
def local_median(L, ok, m=21):
    """the ground's own level round each point: a wide median that ignores what is not pavement"""
    f = 6; s = cv2.resize(np.where(ok[..., None] > 0, L, np.nan), None, fx=1/f, fy=1/f, interpolation=cv2.INTER_NEAREST)
    fill = np.nanmedian(s.reshape(-1, 3), 0) if np.isfinite(s).any() else np.zeros(3); g = np.isfinite(s[..., 0]).astype(np.float32)
    s = blur_fill(np.where(np.isfinite(s), s, fill).astype(np.float32), g, 3).astype(np.float32)
    out = np.dstack([cv2.medianBlur(np.uint8(np.clip(s[..., c] + (0 if c == 0 else 128), 0, 255)), m).astype(np.float32) - (0 if c == 0 else 128) for c in range(3)])
    return cv2.resize(cv2.GaussianBlur(out, (0, 0), 2), (L.shape[1], L.shape[0]))

def mixed(F, pave, rw, stay=None):
    """where concrete and asphalt lie side by side: each spot is judged only against itself in the other surveys, so
    neighbouring materials never run into each other. gives the picture without what was parked, and where it had to guess"""
    small = lambda i: cv2.resize(i, None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA)
    a = small(F[0]); N = [F[0]]; sh = (F[0].shape[1], F[0].shape[0])
    for f in F[1:]:                              # brought to the newest one's light: a straight line for each colour, then what drifts across the tile
        b = small(f); out = np.empty_like(f); bs = np.empty_like(b)
        for c in range(3):
            x, y = b[..., c].ravel(), a[..., c].ravel(); k = np.ones(len(x), bool); m, q = 1., 0.
            for _ in range(6):
                X, Y = x[k], y[k]; sx = X.std() + 1e-3; m = np.clip(Y.std()/sx if _ == 0 else ((X-X.mean())*(Y-Y.mean())).mean()/sx**2, .5, 2); q = Y.mean() - m*X.mean()
                r = np.abs(y - m*x - q); k = r <= max(6, np.percentile(r, 65))
            out[..., c] = f[..., c]*m + q; bs[..., c] = b[..., c]*m + q
        d = cv2.resize(a - bs, None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA)
        d = np.dstack([cv2.medianBlur(np.uint8(np.clip(d[..., c] + 128, 0, 255)), 25).astype(np.float32) - 128 for c in range(3)])
        N.append(np.clip(out + cv2.resize(cv2.GaussianBlur(d, (0, 0), 3), sh), 0, 255))
    st = np.stack(N); med = np.median(st, 0).astype(np.float32)
    soft = [cv2.GaussianBlur(n, (0, 0), 1.2) for n in N]; ms = cv2.GaussianBlur(med, (0, 0), 1.2)
    far = np.stack([np.abs(n - ms).max(-1) for n in soft])
    el = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
    # (cfg moving: off the aprons nothing stays parked, so there only what plainly differs goes, and nothing is guessed)
    lim = 15 if stay is None else np.where(stay > 0, 15, 30)
    obj = ((far[0] > lim) & (pave > 0) & (rw == 0)).astype(np.uint8); obj = cv2.dilate(cv2.morphologyEx(obj, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)), el(9))*pave
    # too few of them agree: something stands there most of the time
    hole = (((far < 13).sum(0) < min(3, len(N))) & (pave > 0) & (rw == 0) & (True if stay is None else stay > 0)).astype(np.uint8); hole = cv2.dilate(cv2.morphologyEx(hole, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)), el(9))*pave
    out = np.where(obj[..., None] > 0, med, N[0]); good = (pave & (1 - hole)).astype(np.float32); guess = blur_fill(out, good, 4)
    # there: whichever survey looks most like the bare ground round it, if any does
    e = np.stack([np.abs(n - guess).max(-1) for n in soft]); best = e.argmin(0); pick = np.take_along_axis(st, best[None, ..., None], 0)[0]
    t = cv2.GaussianBlur(np.clip((13 - e.min(0))/6, 0, 1).astype(np.float32), (0, 0), 2)[..., None]
    grain = cv2.GaussianBlur(np.random.default_rng(5).normal(0, 1, pave.shape).astype(np.float32), (0, 0), 1.0)[..., None]*6
    fill = pick*t + (guess + grain)*(1 - t); h = cv2.GaussianBlur(hole.astype(np.float32), (0, 0), 1.5)[..., None]; h = np.clip(h*2, 0, 1); k = np.clip(cv2.GaussianBlur(obj.astype(np.float32), (0, 0), 1.5)[..., None]*2, 0, 1)
    new = lab(np.clip(med*(1 - h) + fill*h, 0, 255)); new[..., 1] = np.clip(new[..., 1], -1.5, 1.5); new[..., 2] = np.clip(new[..., 2], -4, 7)      # paving is grey, whatever tint the other survey had
    k = np.maximum(k, h); return N[0]*(1 - k) + cv2.cvtColor(new, cv2.COLOR_Lab2BGR)*255*k

def plain(F, pave, rw, new, shp, grain):
    """where the paving is much the same all over"""
    # 1. each survey: what does not look like the pavement round it
    odd, base = [], []
    for k, f in enumerate(F):
        l = lab(f); was = cv2.medianBlur(np.uint8(np.clip(2*f[..., 1] - f[..., 2] - f[..., 0], 0, 255)), 7) > 26 if k else np.zeros(shp, bool)
        m = local_median(l, pave & ~was); d = l - m
        o = ((d[..., 0] > 9) | (d[..., 0] < -13) | (np.hypot(d[..., 1], d[..., 2]) > 9) | was) & (pave > 0)
        odd.append(cv2.dilate(o.astype(np.uint8), np.ones((3, 3), np.uint8))); base.append(m)
    # every survey brought to the newest one's light, area by area
    to = lambda m: cv2.cvtColor(m, cv2.COLOR_Lab2BGR)*255
    b0 = to(base[0]); N = [F[0]] + [np.clip(f*np.clip(b0/np.maximum(to(m), 20), .5, 1.8), 0, 255) for f, m in zip(F[1:], base[1:])]
    med = np.median(np.stack(N[1:]), 0)
    # 2. odd now, and not the same in the others: something parked there
    diff = np.abs(cv2.GaussianBlur(N[0], (0, 0), 1) - cv2.GaussianBlur(med.astype(np.float32), (0, 0), 1)).max(-1)
    obj = ((odd[0] > 0) & (diff > 16) & (rw == 0)).astype(np.uint8)
    obj = cv2.morphologyEx(obj, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); obj = cv2.dilate(obj, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13)))*pave
    ok = np.stack([1 - o for o in odd[1:]]).astype(np.float32); cnt = ok.sum(0)
    st = np.where(ok[..., None] > 0, np.stack(N[1:]), np.nan)
    with np.errstate(all='ignore'):
        import warnings; warnings.simplefilter('ignore'); clean = np.nanmedian(st, 0)
    have = (cnt > 0); out = N[0].copy(); use = (obj > 0) & have; out[use] = clean[use]
    # where all of them differ there is always something on it (dock stands, equipment areas)
    spread = np.stack(N).std(0).max(-1); busy = (np.min(odd, 0) > 0) & (spread > 20) & (rw == 0)
    hole = cv2.dilate((((obj > 0) & ~have) | busy).astype(np.uint8), np.ones((7, 7), np.uint8))*pave
    # paving newer than the other surveys (cfg newPaving) has no history to go by: only what is far too bright, dark or coloured goes
    if new.any():
        q = lab(F[0]); th = cv2.morphologyEx(q[..., 0], cv2.MORPH_TOPHAT, np.ones((61, 61), np.uint8)) > 12
        o = ((q[..., 0] > 90) | (q[..., 0] < 40) | (np.hypot(q[..., 1], q[..., 2]) > 16) | (th & (q[..., 0] > 84))).astype(np.uint8)
        o = cv2.morphologyEx(o, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); o = cv2.dilate(o, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))*pave
        hole = np.where(new > 0, o, hole).astype(np.uint8); obj = np.where(new > 0, 0, obj).astype(np.uint8); out[new > 0] = N[0][new > 0]
    good = (pave & (1 - hole)).astype(np.float32); fil = blur_fill(out, good, 4)
    out = np.where(hole[..., None] > 0, fil + grain[..., None], out)
    a = cv2.GaussianBlur(np.maximum(obj, hole).astype(np.float32), (0, 0), 1.5)[..., None]; out = np.where(a > 0.02, out*np.clip(a*2, 0, 1) + N[0]*(1 - np.clip(a*2, 0, 1)), out)
    return out

def tile(t):
    ti, tj = t; x0, y0 = ti*T - PAD, tj*T - PAD; x1, y1 = x0 + T + 2*PAD, y0 + T + 2*PAD
    raw = [window(y, x0, y0, x1, y1) for y in YEARS]
    if raw[0].max() == 0: return
    raw = raw[:1] + [r for r in raw[1:] if not blank(r).any()]            # a survey that stops short of here is no guide
    shp = raw[0].shape[:2]; F = [r.astype(np.float32) for r in raw]
    # grass is green in the summer surveys, whatever the newest one's season
    exg = np.max([2*f[..., 1] - f[..., 2] - f[..., 0] for f in F], 0)
    # (and still not grey in the newest: an apron laid since on what was grass is pavement now)
    l0 = lab(cv2.GaussianBlur(F[0], (0, 0), 2)); col = l0[..., 2] - np.maximum(0, l0[..., 1])*.3
    grass = ((cv2.medianBlur(np.uint8(np.clip(exg, 0, 255)), 7) > cfg.get('grassExg', 26)) & (col > cfg.get('grassB', 6.5)) & (l0[..., 2] < 30)).astype(np.uint8)
    grass = cv2.morphologyEx(cv2.morphologyEx(grass, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))), cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    if 'paving' in cfg:
        m = polymask(shp, cfg['paving']['areas'], x0, y0, 6 if cfg.get('dry') else 24)
        for w in cfg['paving']['lines']: cv2.polylines(m, [np.int32([[px(e, n)[0] - x0, px(e, n)[1] - y0] for e, n in w])], False, 1, 56 if cfg.get('dry') else 120)
        if cfg.get('dry'): grass = 1 - m         # dry country: colour cannot tell the ground from paving, the map can
    new = polymask(shp, cfg.get('newPaving', []), x0, y0); grass[new > 0] = 0
    bld = polymask(shp, cfg['buildings'], x0, y0, 5); rw = polymask(shp, cfg['runwayPolys'], x0, y0, 14)
    pave = ((grass == 0) & (bld == 0)).astype(np.uint8)
    if 'paving' in cfg: pave *= m
    rng = np.random.default_rng(ti*100 + tj); grain = cv2.GaussianBlur(rng.normal(0, 1, shp).astype(np.float32), (0, 0), 1.0)*7
    if cfg.get('mixed'): out = mixed(F, pave, rw, polymask(shp, cfg['paving']['areas'][:cfg['paving']['parked']], x0, y0, 10) if cfg.get('moving') else None)
    else: out = plain(F, pave, rw, new, shp, grain)
    # 3. painted lines and signs: colour the concrete does not have, or thin and brighter than both sides
    l = lab(out); mm = np.dstack([cv2.blur(cv2.medianBlur(np.uint8(np.clip(l[..., c] + (0 if c == 0 else 128), 0, 255)), 21), (5, 5)).astype(np.float32) - (0 if c == 0 else 128) for c in range(3)])
    d = l - mm; wide = l - (local_median(l, pave, 9) if cfg.get('mixed') else local_median(l, pave))          # signs painted on the ground are wider than the lines
    paint = ((d[..., 2] > 2.2) | (wide[..., 2] > 7) | (wide[..., 1] > 7) | (d[..., 1] > 3.5) | ((d[..., 0] > 6) & (rw == 0) & (cv2.morphologyEx(l[..., 0], cv2.MORPH_TOPHAT, np.ones((9, 9), np.uint8)) > 6))) & (pave > 0)
    paint = cv2.dilate(paint.astype(np.uint8), np.ones((3, 3), np.uint8))*pave
    edge = cv2.dilate(grass, np.ones((5, 5), np.uint8)); paint[edge > 0] = 0
    out = np.where(paint[..., None] > 0, blur_fill(out, (pave & (1 - paint)).astype(np.float32), 2) + grain[..., None]*.6, out)
    # 4. grass a little fresher than early spring: part of the way to the summer surveys' colour
    g = cv2.GaussianBlur(grass.astype(np.float32), (0, 0), 1.2)[..., None]*cfg.get('grassMix', .4)
    gm = lab(np.clip(out, 0, 255).astype(np.float32)); s = lab(F[min(1, len(F) - 1)]); gm[..., 1:] = gm[..., 1:]*(1 - g) + cv2.GaussianBlur(s, (0, 0), 6)[..., 1:]*g
    out = np.clip(cv2.cvtColor(gm, cv2.COLOR_Lab2BGR)*255, 0, 255).astype(np.uint8)
    # landside corners where nothing of the game's goes stay as photographed (cfg asIs)
    k = cv2.GaussianBlur(polymask(shp, cfg.get('asIs', []), x0, y0).astype(np.float32), (0, 0), 6)[..., None]; first = F[0]
    for e, n, rad, de, dn in cfg.get('cover', []):          # an aircraft in the first picture there: covered with the ground (de, dn) metres from it
        (ax, ay), (bx, by) = px(e, n), px(e + de, n + dn)
        if k.any() and -rad*3 < ax - x0 < shp[1] + rad*3 and -rad*3 < ay - y0 < shp[0] + rad*3:
            m = np.zeros(shp[:2], np.float32); cv2.circle(m, (round(ax - x0), round(ay - y0)), round(rad/cfg['res']), 1, -1); m = cv2.GaussianBlur(m, (0, 0), 5)[..., None]
            first = first*(1 - m) + cv2.warpAffine(first, np.float32([[1, 0, ax - bx], [0, 1, ay - by]]), (shp[1], shp[0]), borderMode=cv2.BORDER_REFLECT)*m
    out = (out*(1 - k) + first*k).astype(np.uint8)
    cv2.imwrite(f'{OUT}/c_{ti}_{tj}.png', out[PAD:-PAD, PAD:-PAD], [cv2.IMWRITE_PNG_COMPRESSION, 1])

def runway(img, r):
    """markings off a runway: seen along its length, paint is brighter than the darker quarter of the same track"""
    (ax, ay), (bx, by) = px(*r['a']), px(*r['b']); L = np.hypot(bx-ax, by-ay); u = np.array([(bx-ax)/L, (by-ay)/L]); v = np.array([-u[1], u[0]])
    n, hw = int(L), int(r['width']/2/R) + 6
    M = np.float32([[u[0], v[0], ax - v[0]*hw], [u[1], v[1], ay - v[1]*hw]])
    s = cv2.warpAffine(img, M, (n, hw*2), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE).astype(np.float32); g = s.mean(-1)
    # an aircraft's shadow is far darker than the rest of its own track; rubber builds up and fades slowly along it
    md = np.stack([np.percentile(s[:, max(0, k-200):k+200], 50, axis=1) for k in range(0, n + 20, 20)], 1).astype(np.float32); md = cv2.resize(md, (md.shape[1]*20, hw*2))[:, :n]
    q = g/np.maximum(md.mean(-1), 1); sh = cv2.morphologyEx(((q < .74) & (s.min(-1) > 0)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    sh = np.maximum(sh, cv2.dilate(sh, np.ones((25, 25), np.uint8))*(q < .9)).astype(np.uint8); print('shadow', int(sh.sum()*R*R), 'm2 of', int(n*hw*2*R*R))
    sh = cv2.GaussianBlur(cv2.dilate(sh, np.ones((9, 9), np.uint8)).astype(np.float32), (0, 0), 1.5)[..., None]
    s = s*(1 - sh) + (md + cv2.GaussianBlur(np.random.default_rng(4).normal(0, 1, g.shape).astype(np.float32), (0, 0), sigmaX=2.5, sigmaY=.7)[..., None]*8)*sh; g = s.mean(-1)
    step = 20; ref = np.zeros_like(s); q = np.stack([np.percentile(s[:, max(0, k-130):k+130], 28, axis=1) for k in range(0, n + step, step)], 1)
    q[3:-3] = np.minimum(q[3:-3], np.maximum(q[:-6], q[6:]) + 3)          # the solid edge lines, from the tracks either side
    q = cv2.GaussianBlur(q.astype(np.float32), (0, 0), 1.2); ref = cv2.resize(q, (q.shape[1]*step, hw*2))[:, :n]
    d = g - ref.mean(-1); wide = cv2.blur(d, (201, 1))                     # a stretch paler as a whole is a different surface, not paint
    p = cv2.dilate(((d > 11) & (s.min(-1) > 0)).astype(np.uint8), np.ones((3, 5), np.uint8)).astype(np.float32)
    local = cv2.medianBlur(np.uint8(np.clip(g, 0, 255)), 5)
    p = cv2.GaussianBlur(p, (0, 0), .8)[..., None]
    gr = cv2.GaussianBlur(np.random.default_rng(3).normal(0, 1, g.shape).astype(np.float32), (0, 0), sigmaX=2.5, sigmaY=.7)[..., None]*8
    fixed = s*(1-p) + (ref + gr)*p
    keep = np.zeros(g.shape, np.float32); keep[5:-5] = 1; keep = cv2.GaussianBlur(keep, (0, 0), 1)
    Mi = cv2.invertAffineTransform(M); size = (img.shape[1], img.shape[0])
    x = [ax, bx]; y = [ay, by]; X0, X1, Y0, Y1 = max(0, int(min(x)) - hw*2), min(size[0], int(max(x)) + hw*2), max(0, int(min(y)) - hw*2), min(size[1], int(max(y)) + hw*2)
    M2 = M.copy(); M2[0, 2] -= X0; M2[1, 2] -= Y0
    b = cv2.warpAffine(fixed, M2, (X1-X0, Y1-Y0)); k = cv2.warpAffine(keep, M2, (X1-X0, Y1-Y0))[..., None]
    img[Y0:Y1, X0:X1] = np.clip(img[Y0:Y1, X0:X1]*(1-k) + b*k, 0, 255).astype(np.uint8)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); cv2.setNumThreads(1)
    ts = [(i, j) for i in range(PW//T) for j in range(PH//T)]
    # only the tiles the airfield reaches
    s0 = np.zeros((PH//16, PW//16), np.uint8); cv2.fillPoly(s0, [np.int32([[px(e, n)[0]/16, px(e, n)[1]/16] for e, n in b]) for b in rings(cfg)], 1); s0 = cv2.dilate(s0, np.ones((9, 9), np.uint8))
    ts = [(i, j) for i, j in ts if s0[j*T//16:(j+1)*T//16, i*T//16:(i+1)*T//16].any()]
    every = ts
    if len(sys.argv) > 4: ts = [tuple(map(int, a.split(','))) for a in sys.argv[4:]]
    with ProcessPoolExecutor(min(4, os.cpu_count())) as ex: list(ex.map(tile, ts))
    if not all(os.path.exists(f'{OUT}/c_{i}_{j}.png') for i, j in every): sys.exit()
    full = np.zeros((PH, PW, 3), np.uint8)
    for i, j in every: full[j*T:(j+1)*T, i*T:(i+1)*T] = cv2.imread(f'{OUT}/c_{i}_{j}.png')
    for r in cfg['runways']: runway(full, r)
    cv2.imwrite(f'{OUT}/clean.png', full, [cv2.IMWRITE_PNG_COMPRESSION, 1])
