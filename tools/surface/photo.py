"""Real ground from single satellite photos (about 30 cm to 1 m a pixel): laid over the painted ground (paint.py), their colours brought to
the Sentinel-2 satellite's calibrated ones, several dates put together, and aircraft, vehicles and paint taken off the paving.
Sources, by the config's "photo": {"cog": [addresses of whole photos]} or {"earthview": true}; "shift": [east, north] metres if it sits off the map.
usage: photo.py <config.json> <out dir of satellite.py and paint.py>   → <out>/clean.png and paint_i_j.jpg now with the photo in them"""
import cv2, json, math, numpy as np, os, re, sys, urllib.parse, urllib.request, concurrent.futures as cf, collections
cfg = json.load(open(sys.argv[1])); OUT = sys.argv[2]; P = cfg['photo']; (E0, N1), (W, H), R = cfg['origin'], cfg['size'], cfg['res']; w, h = int(W/R), int(H/R); la, lo = cfg['lat0'], cfg['lon0']; K = 111120; C = math.cos(math.radians(la)); T = 1280
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_TIMEOUT='40', GDAL_HTTP_MAX_RETRY='3')
Z = np.load(OUT + '/sat.npz'); _, SE, SN, SZ = cfg['wide'][-1]; SR = SZ/Z['mid'].shape[0]; gx, gy = int((E0 - SE)/SR), int((SN - N1)/SR); sat = Z['mid'][gy:gy+int(H/SR), gx:gx+int(W/SR)].astype(np.float32); low = Z['low'][gy:gy+int(H/SR), gx:gx+int(W/SR)].astype(np.float32); f5 = int(SR/R)
blocks = [(x, y, min(T, w-x), min(T, h-y)) for y in range(0, h, T) for x in range(0, w, T)]
def new(i): return np.lib.format.open_memmap(f'{OUT}/pass{i}.npy', 'w+', np.uint8, (h, w, 3))
def cogs():
    import rasterio; from rasterio.vrt import WarpedVRT; from rasterio.transform import from_bounds; from rasterio.windows import Window
    for i, u in enumerate(P['cog']):
        A = new(i)
        def get(b):
            x, y, bw, bh = b
            with rasterio.open(u) as d, WarpedVRT(d, crs='EPSG:4326', transform=from_bounds(lo + E0/K/C, la + (N1-H)/K, lo + (E0+W)/K/C, la + N1/K, w, h), width=w, height=h, resampling=rasterio.enums.Resampling.average if d.res[0]*K*C < R*.8 else rasterio.enums.Resampling.cubic) as v: A[y:y+bh, x:x+bw] = v.read([3, 2, 1], window=Window(x, y, bw, bh)).transpose(1, 2, 0)
        with cf.ThreadPoolExecutor(8) as ex: list(ex.map(get, blocks))
        yield A
def earthview():
    SOFT = cv2.GaussianBlur(Z['mid'], (0, 0), 3).astype(np.float32)
    import rasterio; from rasterio.warp import transform; from rasterio.io import MemoryFile
    B = 'https://satellogic-earthview.s3.us-west-2.amazonaws.com/'; z = int((lo + 180)//6) + 1; epsg = f'EPSG:{(32700 if la < 0 else 32600) + z}'; get = lambda u: urllib.request.urlopen(u, timeout=60).read()
    gE, gN = np.meshgrid(np.linspace(E0, E0+W, 65), np.linspace(N1, N1-H, 65)); X, Y = transform('EPSG:4326', epsg, (lo + gE/K/C).ravel(), (la + gN/K).ravel()); X, Y = np.array(X).reshape(65, 65), np.array(Y).reshape(65, 65); x0, x1, y0, y1 = int(X.min()) - 400, int(X.max()) + 20, int(Y.min()) - 20, int(Y.max()) + 400
    def ls(km):
        o, t = [], ''
        while 1:
            r = get(f"{B}?list-type=2&prefix=data/tif/zone={z:02d}{'S' if la < 0 else 'N'}/region={km}{t}").decode()
            for f in re.findall('<Key>([^<]*_TOA.tif)</Key>', r):
                e, n = map(int, re.search(r'region=(\d+)_(\d+)', f).groups())
                if x0 <= e <= x1 and y0 <= n <= y1: o.append((re.search('date=([0-9-]*)', f)[1], e, n, f))
            m = re.search('<NextContinuationToken>([^<]*)', r)
            if not m: return o
            t = '&continuation-token=' + urllib.parse.quote(m[1], safe='')
    with cf.ThreadPoolExecutor(8) as ex: F = sum(ex.map(ls, range(x0//1000, x1//1000 + 1)), [])
    days = collections.Counter(f[0] for f in F); most = max(days.values()); use = P.get('dates') or [d for d, c in days.most_common(P.get('scenes', 7)) if c > most*.12]; print('dates', dict(days), 'used', use, flush=True)
    for i, day in enumerate(use):
        big = np.zeros((y1 - y0 + 400, x1 - x0 + 400, 3), np.uint8)
        def load(f):           # one 384 m piece, and the satellite's view of the same ground, 32 m a pixel
            _, e, n, u = f
            for k in range(3):
                try:
                    with MemoryFile(get(B + urllib.parse.quote(u))) as m, m.open() as d: a = d.read([3, 2, 1]).transpose(1, 2, 0)
                    break
                except Exception:
                    if k == 2: raise
            ok = a.max(-1) > 0; q = (np.clip(a/10000*1.5, 0, 1)**(1/2.2)*255).astype(np.float32); c = (np.arange(12) + .5)*32; x, y = np.meshgrid(e + c, n - c); lo_, la_ = transform(epsg, 'EPSG:4326', x.ravel(), y.ravel())
            sx, sy = ((np.float32(lo_) - lo)*K*C - SE)/SR, (SN - (np.float32(la_) - la)*K)/SR; s = cv2.remap(SOFT, sx.reshape(12, 12).astype(np.float32), sy.reshape(12, 12).astype(np.float32), cv2.INTER_LINEAR); t = cv2.resize(q, (12, 12), interpolation=cv2.INTER_AREA) if q.shape[:2] == (384, 384) else None
            if t is None or ok.mean() < .98: return f, q, ok, None
            return f, q, ok, (t, s)
        with cf.ThreadPoolExecutor(16) as ex: L = list(ex.map(load, [f for f in F if f[0] == day]))
        # the pieces come in frames of differing tint: one contrast for the day, then each piece brought to the satellite's colour
        dv = [(t - t.mean((0, 1)), s - s.mean((0, 1))) for *_, v in L if v for t, s in [v]]; G = np.array([np.clip(np.median([x[..., c].std() for _, x in dv])/max(.5, np.median([x[..., c].std() for x, _ in dv])), .7, 4) for c in range(3)], np.float32); G = G*.3 + G.mean()*.7; print(day, 'contrast', G.round(2), flush=True)
        L = [[e, n, q*G, v[1] - v[0]*G] for (_, e, n, _), q, ok, v in L if v]; at = {(e, n): i for i, (e, n, *_) in enumerate(L)}; rows = [(i, None, np.median(d, (0, 1)), .12) for i, (*_, d) in enumerate(L)]
        for i, (e, n, q, _) in enumerate(L):         # and neighbours must agree along the edge they share
            for j, (f, g, p, _) in enumerate(L):
                if 300 < f - e <= 384 and abs(g - n) < 40: o, k = f - e, n - g; A_, B_ = q[max(0, k):384 + min(0, k), o-6:o+6] if o < 378 else q[max(0, k):384 + min(0, k), -8:], p[max(0, -k):384 + min(0, -k), :6 if o < 378 else 8]
                elif 300 < n - g <= 384 and abs(f - e) < 40: o, k = n - g, f - e; A_, B_ = q[o-6:o+6, max(0, k):384 + min(0, k)] if o < 378 else q[-8:, max(0, k):384 + min(0, k)], p[:6 if o < 378 else 8, max(0, -k):384 + min(0, -k)]
                else: continue
                ax = 1 if 300 < f - e else 0; rows.append((i, j, np.median(B_.mean(ax) - A_.mean(ax), 0), 1))
        M_, Y_ = np.zeros((len(rows), len(L)), np.float32), np.zeros((len(rows), 3), np.float32)
        for r_, (i, j, d, k) in enumerate(rows): M_[r_, i] = k; Y_[r_] = d*k; M_[r_, j if j is not None else i] = -k if j is not None else k
        off_ = np.linalg.lstsq(M_, Y_, rcond=None)[0]; print('pieces', len(L), 'edges', len(rows) - len(L), flush=True)
        for (e, n, q, _), o in zip(L, off_): r, c = y1 - n, e - x0; t = big[r:r+384, c:c+384]; t[:] = np.uint8(np.clip(q + o, 1, 255))[:t.shape[0], :t.shape[1]]
        del L
        A = new(i)
        for x, y, bw, bh in blocks:
            m = lambda G: cv2.warpAffine(G.astype(np.float32), np.float32([[64/w, 0, (x+.5)*64/w], [0, 64/h, (y+.5)*64/h]]), (bw, bh), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
            A[y:y+bh, x:x+bw] = cv2.remap(big, m(X - x0) - .5, m(y1 - Y) - .5, cv2.INTER_CUBIC)
        yield A
lum = lambda a: a.astype(np.float32).mean(-1)
def small(A, n):                # shrink a big array a strip at a time
    return np.vstack([cv2.resize(np.ascontiguousarray(A[y:y+n*64]), (w//n, min(n*64, h-y)//n), interpolation=cv2.INTER_AREA) for y in range(0, h, n*64)])
hp = lambda a, s: a - cv2.GaussianBlur(a, (0, 0), s)
def main():
    from paint import masks
    ps = list(cogs() if 'cog' in P else earthview()); info = []; ref = None
    for i, A in enumerate(ps):
        s = small(A, f5).astype(np.float32); ok = np.uint8(s.min(-1) > 1); ok = cv2.erode(ok, np.ones((3, 3), np.uint8)).astype(np.float32)
        # place: against the satellite first (5 m), then every date against the first one (1 m)
        win = ok[..., None]; (dx, dy), c = cv2.phaseCorrelate(hp(lum(sat), 6)*ok, hp(lum(s), 6)*ok); sh = [dx*SR, dy*SR]
        one = hp(cv2.GaussianBlur(lum(small(A, 2)), (0, 0), 1), 12); o1 = cv2.resize(ok, one.shape[::-1], interpolation=cv2.INTER_NEAREST)
        if ref is None: ref = (one, o1, sh)
        else:
            both = o1*ref[1]
            if both.mean() > .05:
                (ax, ay), c2 = cv2.phaseCorrelate(np.clip(ref[0], -40, 40)*both, np.clip(one, -40, 40)*both)
                if c2 > .05 and math.hypot(ax*2*R + ref[2][0] - sh[0], ay*2*R + ref[2][1] - sh[1]) < 12: sh = [ref[2][0] + ax*2*R, ref[2][1] + ay*2*R]
        # contrast at 10 m, then colour: what the satellite sees over about 150 m, by what this date sees
        M = np.float32([[1, 0, sh[0]/SR], [0, 1, sh[1]/SR]]); s = cv2.warpAffine(s, M, s.shape[1::-1], flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP); ok = (cv2.warpAffine(ok, M, ok.shape[::-1], flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP) > .99).astype(np.float32)
        bl = lambda a: cv2.GaussianBlur(a*ok[..., None], (0, 0), 30)/np.maximum(cv2.GaussianBlur(ok, (0, 0), 30), 1e-3)[..., None]; b, t = bl(s), bl(sat); q = ok > 0
        gain = float(np.clip(np.median(np.abs(lum(sat) - lum(t))[q])/max(.5, np.median(np.abs(cv2.GaussianBlur(lum(s), (0, 0), .8) - lum(b))[q])), .7, 2.6)); mine = lum(s - b)*gain + lum(t)
        cloud = cv2.GaussianBlur((mine - lum(sat))*ok, (0, 0), 8); bad = cv2.dilate(np.uint8(np.abs(cloud) > P.get('cloud', 22)), np.ones((15, 15), np.uint8)); ok[bad > 0] = 0
        info.append((A, sh, b, t, gain, ok)); print(i, 'moved', [round(v, 1) for v in sh], 'contrast', round(gain, 2), 'covers', round(float(ok.mean()), 2), 'cloudy', round(float((bad*q).mean()), 3), flush=True)
    off = P.get('shift', [0, 0]); base = cv2.imread(OUT + '/clean0.png') if os.path.exists(OUT + '/clean0.png') else cv2.imread(OUT + '/clean.png')
    if not os.path.exists(OUT + '/clean0.png'): cv2.imwrite(OUT + '/clean0.png', base, [cv2.IMWRITE_PNG_COMPRESSION, 1])
    # the painted ground round the photo takes the satellite's own colour over about 100 m, as the photo does: no join between them
    drift = cv2.GaussianBlur(sat - cv2.resize(base, sat.shape[1::-1], interpolation=cv2.INTER_AREA).astype(np.float32), (0, 0), 12)
    # the photo's edge over open water (near infrared: dark) fades over 400 m, where a seam would show; over land it is short
    cover = np.pad(np.uint8(np.max([i[5] for i in info], 0) > 0), 1); far = cv2.distanceTransform(cover, cv2.DIST_L2, 5)[1:-1, 1:-1]*SR; nir = Z['nir'][gy:gy+int(H/SR), gx:gx+int(W/SR)].astype(np.float32)
    wet = cv2.GaussianBlur(cv2.erode(np.uint8(nir < cfg.get('water', {}).get('below', 30)), np.ones((5, 5), np.uint8)).astype(np.float32), (0, 0), 3); sea = (1 - wet*(1 - np.clip(far/400, 0, 1))).astype(np.float32)
    O = 160; done = np.zeros_like(base); cv2.setNumThreads(1)
    def block(bk):
        x, y, bw, bh = bk; X0, Y0, X1, Y1 = max(0, x-O), max(0, y-O), min(w, x+bw+O), min(h, y+bh+O); hh, ww = Y1-Y0, X1-X0; im, we = [], []
        up = lambda a: cv2.remap(a, *np.meshgrid(((np.arange(X0, X1) + .5)/f5 - .5).astype(np.float32), ((np.arange(Y0, Y1) + .5)/f5 - .5).astype(np.float32)), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        for A, sh, b, t, gain, ok in info:
            o = up(cv2.erode(ok, np.ones((3, 3), np.uint8)))
            if o.max() < .5: continue
            sx, sy = (sh[0] - off[0])/R, (sh[1] + off[1])/R; a0, b0 = max(0, int(X0 + sx) - 3), max(0, int(Y0 + sy) - 3); pc = np.ascontiguousarray(A[b0:int(Y1 + sy) + 4, a0:int(X1 + sx) + 4])
            if min(pc.shape[:2]) < 8: continue
            p = cv2.warpAffine(pc, np.float32([[1, 0, X0 + sx - a0], [0, 1, Y0 + sy - b0]]), (ww, hh), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE).astype(np.float32); im.append((p - up(b))*gain + up(t)); we.append(o > .5)
        bg = np.clip(base[Y0:Y1, X0:X1].astype(np.float32) + up(drift), 0, 255); cen = (slice(y-Y0, y-Y0+bh), slice(x-X0, x-X0+bw))
        if not im: done[y:y+bh, x:x+bw] = bg[cen]; return
        V = np.stack(im); G = np.stack(we); n = G.sum(0)
        if len(V) == 1: ph = V[0]
        else:
            L = np.where(G, V.mean(-1), 1e6); o = np.argsort(L, 0); k = np.where(n >= 3, (n - 1)//2, 0); ix = np.take_along_axis(o, k[None], 0)[0]; ph = np.take_along_axis(V, ix[None, ..., None], 0)[0]
            if (n >= 4).any():           # the middle two together: less noise
                ix2 = np.take_along_axis(o, np.minimum(k + 1, np.maximum(n - 1, 0))[None], 0)[0]; p2 = np.take_along_axis(V, ix2[None, ..., None], 0)[0]; ph = np.where((n >= 4)[..., None], (ph + p2)/2, ph)
        a = cv2.GaussianBlur(cv2.erode(np.uint8(n > 0)*255, np.ones((31, 31), np.uint8)), (0, 0), 7).astype(np.float32)[..., None]/255*up(sea)[..., None]
        # the paving: whatever stands out from the ground round it is an aircraft, a vehicle, a shadow or paint, and gives way to plain surface of the same colour
        M = masks(X0, Y0, hh, ww); pv = (M['pave'] > 200) & (cv2.dilate(M['bld'], np.ones((7, 7), np.uint8)) < 20); run = M['run'] > 128
        if pv.any():
            r = 4; l = cv2.cvtColor(np.clip(ph/255, 0, 1).astype(np.float32), cv2.COLOR_BGR2Lab); S = cv2.resize(l, (ww//r, hh//r), interpolation=cv2.INTER_AREA); m = (cv2.resize(pv.astype(np.float32), (ww//r, hh//r), interpolation=cv2.INTER_AREA) > .8)
            lo5 = cv2.cvtColor((up(low)/255).astype(np.float32), cv2.COLOR_BGR2Lab); lw = cv2.resize(lo5, (ww//r, hh//r), interpolation=cv2.INTER_AREA); ker = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)); env = lambda a: (cv2.erode(a, ker), cv2.dilate(a, ker))       # at a join between two surfaces either one's colour will do
            (d0, d1), (c0, c1) = env(lw[..., 0].copy()), env(lw[..., 1:].copy()); good = m & (S[..., 0] < d1 + 9) & (S[..., 0] > d0 - 13) & (np.maximum(S[..., 1:] - c1, c0 - S[..., 1:]).max(-1) < 9)
            stand = np.zeros(m.shape, np.uint8)          # where aircraft park, their shadows are looked for harder
            for q in cfg['paving']['areas'][:cfg['paving']['parked']]: cv2.fillPoly(stand, [np.int32([[((e - E0)/R - X0)/r, ((N1 - n)/R - Y0)/r] for e, n in q])], 1)
            usual = cv2.medianBlur(np.uint8(np.clip(lw[..., 0]*2.5, 0, 255)), 31)/2.5; good &= (stand == 0) | (S[..., 0] > usual - 5)
            g = good.astype(np.float32); num, den = np.zeros_like(S), np.zeros_like(g)
            for sg, wt in ((2.2, 1), (6, .04), (18, .002), (50, 1e-5)): num += cv2.GaussianBlur(S*g[..., None], (0, 0), sg)*wt; den += cv2.GaussianBlur(g, (0, 0), sg)*wt
            F = np.where(den[..., None] > 1e-9, num/np.maximum(den, 1e-9)[..., None], lw).astype(np.float32); ks = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)); big_ = lambda a: cv2.resize(a, (ww, hh), interpolation=cv2.INTER_LINEAR); f0, f1, F = big_(cv2.erode(F, ks)), big_(cv2.dilate(F, ks)), big_(F); D = np.where(l > f1, l - f1, np.where(l < f0, l - f0, 0)).astype(np.float32)
            tl, tc = P.get('tol', [6.5, 7]); out_ = pv & ((np.abs(cv2.GaussianBlur(D[..., 0], (0, 0), 1)) > np.where(run, tl*1.35, np.where(cv2.resize(stand, (ww, hh), interpolation=cv2.INTER_NEAREST) > 0, tl*.65, tl))) | (np.abs(cv2.GaussianBlur(D[..., 1:], (0, 0), 1.2)).max(-1) > tc))
            bad = cv2.dilate(cv2.morphologyEx(np.uint8(out_), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))); big = cv2.dilate(cv2.morphologyEx(bad, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))), np.ones((9, 9), np.uint8)); bad = np.maximum(bad, big)
            tex = lum(bg); tex = tex - cv2.GaussianBlur(tex, (0, 0), 14); fill = cv2.cvtColor(np.clip(F, [0, -100, -100], [100, 100, 100]).astype(np.float32), cv2.COLOR_Lab2BGR)*255 + np.clip(tex, -14, 14)[..., None]*.8
            k = cv2.GaussianBlur((bad*pv).astype(np.float32), (0, 0), 1.4)[..., None]; ph = ph*(1 - k) + fill*k
            # and the paving's tint is the satellite's, over about 25 m: haze leaves dark asphalt blue or green in the photos
            c_ = cv2.cvtColor(np.clip(ph/255, 0, 1).astype(np.float32), cv2.COLOR_BGR2Lab); mid5 = cv2.cvtColor((up(sat)/255).astype(np.float32), cv2.COLOR_BGR2Lab); mf = m.astype(np.float32)
            d_ = cv2.resize(mid5 - c_, (ww//r, hh//r), interpolation=cv2.INTER_AREA)[..., 1:]; d_ = np.clip(cv2.GaussianBlur(d_*mf[..., None], (0, 0), 12)/np.maximum(cv2.GaussianBlur(mf, (0, 0), 12), .02)[..., None], -9, 9)
            c_[..., 1:] += big_(d_)*cv2.GaussianBlur(pv.astype(np.float32), (0, 0), 2)[..., None]
            kw = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)); sm = cv2.resize(mid5[..., 1:], (ww//r, hh//r), interpolation=cv2.INTER_AREA); near_ = cv2.GaussianBlur(big_(cv2.dilate(mf, kw)), (0, 0), 6)*(1 - np.minimum(cv2.GaussianBlur(cv2.dilate(M['bld'], np.ones((9, 9), np.uint8)).astype(np.float32), (0, 0), 3)/128, 1))
            tint = np.clip(c_[..., 1:], big_(cv2.erode(sm, kw)) - 2.5, big_(cv2.dilate(sm, kw)) + 2.5); c_[..., 1:] += (tint - c_[..., 1:])*near_[..., None]          # shoulders and edges: no tint the satellite does not see there
            ph = cv2.cvtColor(c_, cv2.COLOR_Lab2BGR)*255
        done[y:y+bh, x:x+bw] = np.clip(ph*a + bg*(1 - a), 0, 255)[cen]
    with cf.ThreadPoolExecutor(4 if len(info) < 4 else 2) as ex: list(ex.map(block, blocks))          # memory
    cv2.imwrite(OUT + '/clean.png', done, [cv2.IMWRITE_PNG_COMPRESSION, 1]); B = int(cfg['block']/R)
    for i in range(w//B):
        for j in range(h//B): cv2.imwrite(f'{OUT}/paint_{i}_{j}.jpg', done[j*B:(j+1)*B, i*B:(i+1)*B], [cv2.IMWRITE_JPEG_QUALITY, 95])
    for i in range(len(ps)):
        if os.path.exists(f'{OUT}/pass{i}.npy'): os.remove(f'{OUT}/pass{i}.npy')
if __name__ == '__main__':
    sys.argv = sys.argv[:1] + [sys.argv[1], f'{OUT}/map.json', OUT] + sys.argv[3:]; main()
