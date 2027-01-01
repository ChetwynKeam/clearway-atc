"""Painted ground for airports without open aerial photos, step 2: the satellite's colours (satellite.py) given sharp edges and close detail.
Edges come from the airport's own ground data and OpenStreetMap's outlines, colour from the satellite, each material's taken only from
spots that are all that material; joints, streaks, oil, roofs, trees and parked cars are drawn. Nothing here is a photograph up close.
usage: paint.py <config.json> <map.json: [[tags, [outline, ...]], ...] in metres> <out dir>   → <out>/clean.png, wide2.png, wide4.png and paint_i_j.jpg"""
import cv2, json, math, numpy as np, os, sys
from concurrent.futures import ProcessPoolExecutor
cfg = json.load(open(sys.argv[1])); OUT = sys.argv[3]; MAP = json.load(open(sys.argv[2]))
(E0, N1), (W, H), R = cfg['origin'], cfg['size'], cfg['res']; T, PAD = 1280, 120
Z = np.load(OUT + '/sat.npz'); _, SE, SN, SZ = cfg['wide'][-1]; mid, low, green = (Z[k] for k in ('mid', 'low', 'green')); SR = SZ/mid.shape[0]
ROAD = dict(motorway=13, trunk=11, primary=10, secondary=9, tertiary=8, residential=6.5, unclassified=6.5, motorway_link=7, trunk_link=7, primary_link=7, service=5, footway=0, path=0, cycleway=0, steps=0, track=3)
area = lambda P: abs(sum(a[0]*b[1] - b[0]*a[1] for a, b in zip(P, P[1:] + P[:1])))/2
num = lambda s, d: float(''.join(c for c in str(s).split(';')[0] if c.isdigit() or c == '.') or d)
def joined(parts):
    """an outline drawn as several open lines, put end to end"""
    done = [list(P) for P in parts if len(P) > 1 and P[0] == P[-1]]; left = [list(P) for P in parts if len(P) > 1 and P[0] != P[-1]]
    while left:
        P = left.pop(0); more = True
        while more and P[0] != P[-1]:
            more = False
            for i, Q in enumerate(left):
                if Q[0] == P[-1] or Q[-1] == P[-1]: P += (Q if Q[0] == P[-1] else Q[::-1])[1:]; left.pop(i); more = True; break
        done.append(P)
    return done
L = dict(bld=[], road=[], rail=[], car=[], water=[], wood=[], apron=[], taxi=[])
for t, parts in MAP:
    for P in joined(parts) if 'highway' not in t and 'railway' not in t else parts:
        if len(P) < 2: continue
        ring = len(P) > 3 and P[0] == P[-1]
        if 'building' in t and ring: L['bld'].append((P, num(t.get('height'), 0) or num(t.get('building:levels'), 0)*3.4 or (14 if area(P) > 3000 else 9 if area(P) > 500 else 6)))
        elif t.get('aeroway') in ('apron', 'helipad') and ring: L['apron'].append(P)
        elif t.get('aeroway') in ('taxiway', 'taxilane'): L['taxi'].append((P, num(t.get('width'), 0) or (23 if t['aeroway'] == 'taxiway' else 18)))
        elif t.get('amenity') == 'parking' and ring and t.get('parking', 'surface') == 'surface' and not t.get('building'): L['car'].append(P)
        elif 'highway' in t and not t.get('tunnel'): L['road'].append((P, ROAD.get(t['highway'], 4), t))
        elif 'railway' in t and not t.get('tunnel'): L['rail'].append(P)
        elif (t.get('natural') == 'water' or t.get('landuse') in ('reservoir', 'basin')) and ring: L['water'].append(P)
        elif (t.get('natural') in ('wood', 'scrub') or t.get('landuse') == 'forest') and ring: L['wood'].append(P)
own = [b for b in cfg['buildings'] if len(b) > 3 and area(b) > 20]; L['bld'] += [(b, 12) for b in own] if not any(area(b) > 4000 for b, _ in L['bld']) else []
RW = cfg['runways']; main = max(RW, key=lambda r: math.dist(r['a'], r['b'])); TH = math.atan2(main['b'][1] - main['a'][1], main['b'][0] - main['a'][0])
pk = cfg['paving']['parked']; AP = cfg['paving']['areas'][:pk] + L['apron']; STANDS = cfg['paving']['areas'][pk - cfg.get('stands', 0):pk]

def draw(x0, y0, h, w, r=R):
    """the materials as masks over a window (pixel corner x0, y0 at r metres a pixel), 4 times finer steps for smooth edges"""
    s = 16; q = lambda P: np.int32([[((e - E0)/r - x0)*s, ((N1 - n)/r - y0)*s] for e, n in P]); near = lambda P, m=60: max(p[0] for p in P) > E0 + x0*r - m and min(p[0] for p in P) < E0 + (x0 + w)*r + m and max(p[1] for p in P) > N1 - (y0 + h)*r - m and min(p[1] for p in P) < N1 - y0*r + m
    def polys(Ps):
        m = np.zeros((h, w), np.uint8)
        for P in Ps:
            if near(P): cv2.fillPoly(m, [q(P)], 255, cv2.LINE_AA, 4)
        return m
    def lines(Ls):
        m = np.zeros((h, w), np.uint8)
        for P, wd in Ls:
            if wd and near(P): cv2.polylines(m, [q(P)], False, 255, max(1, round(wd/r)), cv2.LINE_AA, 4)
        return m
    return q, near, polys, lines
SOFT = cv2.GaussianBlur(green.astype(np.float32)/255, (0, 0), .8)
def side(R_, h, ext=0):
    (a, b), (c, d) = R_['a'], R_['b']; l = math.dist((a, b), (c, d)); u = ((c-a)/l, (d-b)/l); v = (-u[1]*h, u[0]*h); a, b, c, d = a - u[0]*ext, b - u[1]*ext, c + u[0]*ext, d + u[1]*ext
    return [[a+v[0], b+v[1]], [c+v[0], d+v[1]], [c-v[0], d-v[1]], [a-v[0], b-v[1]]]
def masks(x0, y0, h, w, r=R):
    q, near, polys, lines = draw(x0, y0, h, w, r)
    run = polys([side(x, x['width']/2) for x in RW]); sh = polys([side(x, x['width']/2 + 6, 20) for x in RW])
    taxi = np.maximum(lines([(l, 23) for l in cfg['paving']['lines']]), lines(L['taxi'])); d = round(13/r)
    own = cv2.max(taxi, polys(AP)); pave = cv2.max(own, sh); shoulder = cv2.min(sh, 255 - own)
    if d > 1: k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2*d + 1,)*2); pave = cv2.max(pave, cv2.GaussianBlur(cv2.morphologyEx(pave, cv2.MORPH_CLOSE, k), (0, 0), 1))       # the fillets where taxiways meet
    # inside the airfield whatever is not green to the satellite is paved too: the gaps the outlines leave
    X, Y = np.meshgrid(((np.arange(w) + x0 + .5)*r + E0 - SE)/SR - .5, (SN - N1 + (np.arange(h) + y0 + .5)*r)/SR - .5); g = cv2.remap(SOFT, X.astype(np.float32), Y.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    field = polys(cfg['boundary'] if isinstance(cfg['boundary'][0][0], list) else [cfg['boundary']])
    bare = cv2.morphologyEx(np.uint8(np.clip((.16 - g)*r*40 + .5, 0, 1)*255), cv2.MORPH_OPEN, np.ones((max(1, round(14/r)),)*2, np.uint8)); pale = cfg.get('pale')          # dry grass is not green either: there only what is as bright as concrete
    if pale: b = cv2.remap(mid[..., 1], X.astype(np.float32), Y.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).astype(np.float32); bare = cv2.morphologyEx(np.uint8(np.clip((b - pale)*r/3 + .5, 0, 1)*(g < .3)*255), cv2.MORPH_OPEN, np.ones((max(1, round(14/r)),)*2, np.uint8))
    if pale or not cfg.get('dry'): pave = cv2.max(pave, np.uint8(bare*(field/255.)*(1 - cv2.dilate(polys(L['water']), np.ones((max(1, round(20/r)),)*2, np.uint8))/255.)))
    strip = polys([side(x, x['width']/2 + 24, 30) for x in RW]); pave = np.where(strip > 0, cv2.max(own, sh), pave)          # beside a runway only what the outlines give: its bright edge paint spills over in the satellite's picture
    return dict(run=run, field=field, shoulder=shoulder, pave=pave, bld=polys([b for b, _ in L['bld']]), road=lines([(P, wd) for P, wd, _ in L['road']]), car=polys(L['car']), water=polys(L['water']), wood=polys(L['wood']))

# each material's own colour over the whole box, 5 m a pixel: only from spots that are all that material, spread to the rest
GW, GH = int(W/SR), int(H/SR); gx, gy = int((E0 - SE)/SR), int((SN - N1)/SR)
def fine(m): return cv2.resize(m, (GW, GH), interpolation=cv2.INTER_AREA).astype(np.float32)/255
def colours():
    r = 1.25; M = {k: fine(v) for k, v in masks(0, 0, int(H/r), int(W/r), r).items()}; M_, LO, GR = (a[gy:gy+GH, gx:gx+GW].astype(np.float32) for a in (mid, low, green)); out = {}
    def spread(img, ok, sig=(1.2, 3, 8, 25, 80)):
        res, done = np.zeros_like(img), np.zeros(ok.shape, np.float32); ok = ok.astype(np.float32)
        for s in sig:
            w = cv2.GaussianBlur(ok, (0, 0), s); t = np.clip(w*(6 if s < 2 else 12), 0, 1)*(1 - done); res += (cv2.GaussianBlur(img*ok[..., None], (0, 0), s)/np.maximum(w, 1e-4)[..., None])*t[..., None]; done += t
        far = (1 - done)[..., None]; return res + far*((img*ok[..., None]).sum((0, 1))/max(ok.sum(), 1))          # too far from any: the middle of them all
    er = lambda m: cv2.erode(m, np.ones((3, 3), np.uint8))
    # paving on the darker days; whatever is still brighter than the ground about 60 m round it is an aircraft
    P = LO.copy(); g = P.mean(-1); md = cv2.medianBlur(np.uint8(np.where(M['pave'] > .9, g, np.median(g[M['pave'] > .9]))), 15).astype(np.float32); ok = (er(M['pave']) > .97) & (M['bld'] < .02) & (g < md + 9) & (GR < 75)
    # its colour changes slowly, its brightness with every patch
    f = spread(P, ok); br = f.mean(-1, keepdims=True); hue = cv2.GaussianBlur(f/np.maximum(br, 1), (0, 0), 14)*.5 + np.float32([.955, 1.005, 1.04])*.5; sm = cv2.GaussianBlur(br, (0, 0), 3)[..., None]; calm = lambda a, s_: cv2.GaussianBlur(a, (0, 0), s_).reshape(br.shape)
    # asphalt and concrete told apart by brightness, so the join between them can be drawn sharp
    pb = np.uint8(br[..., 0][ok]); th = cv2.threshold(pb, 0, 255, cv2.THRESH_OTSU)[0]; gap = pb[pb > th].mean() - pb[pb <= th].mean(); out['split'] = float(th) if gap > 18 else 0.; out['br'] = cv2.GaussianBlur(br[..., 0], (0, 0), .6); b0 = br[..., 0]
    if out['split']: print('asphalt below', th, 'gap', round(float(gap)), 'share', round(float((pb <= th).mean()), 2)); out['dark'] = calm(spread(f, ok & (b0 < th - 5)).mean(-1), 2.5)*hue; out['pave'] = calm(spread(f, ok & (b0 > th + 5)).mean(-1), 2.5)*hue
    else: out['pave'] = (sm + (br - sm)*np.clip((np.abs(br - sm) - 6)/10, 0, 1))*hue
    out['run'] = spread(LO, (er(M['run']) > .9) & (g < np.median(g[M['run'] > .95]) + 30), (1, 2, 5, 15, 60)); free = (M['bld'] < .05) & (M['road'] < .15) & (cv2.dilate(M['pave'], np.ones((3, 3), np.uint8)) < .1)
    out['land'] = spread(M_, free & (M['car'] < .05), (.7, 1.5, 4, 12, 40)); out['bld'] = spread(M_, M['bld'] > .85, (.8, 2, 5, 15, 60)); out['green'] = GR/255; out['raw'] = M_
    # asphalt is grey, and a strip of it narrower than the satellite can part from the grass beside it still stands out from that grass
    tone = np.float32([1.005, 1., .985]); lum = lambda a: a.mean(-1, keepdims=True); G_ = cv2.GaussianBlur(lum(out['land']), (0, 0), 12)[..., None]
    grey = lambda a: lum(a)*((a/np.maximum(lum(a), 1))*.15 + tone*.85)
    if 'dark' in out: d = lum(out['dark']) - G_; out['dark'] = grey(out['dark']); out['dark'] *= (lum(out['dark']) + np.where(d > -20, np.maximum(22 - d, 0), 0)*np.clip((d + 20)/8, 0, 1))/np.maximum(lum(out['dark']), 1)
    out['run'] = grey(out['run'])
    # worn-out paving in the grass: grey as well, not the mauve that little light and a lot of haze make of it
    # the satellite's colours do not lie exactly over one another: on roofs, yards and bare ground that leaves pink and green edges. Their hue from a wider look round, and less of it
    def calmer(a, sig, keep): b = cv2.GaussianBlur(a, (0, 0), sig); return lum(a)*(b/np.maximum(lum(b), 1)*keep + np.float32([.985, 1., 1.015])*(1 - keep))
    b = np.clip((.5 - out['green'][..., None])/.2, 0, 1); out['land'] = out['land']*(1 - b) + calmer(out['land'], 6, .6)*b; out['bld'] = calmer(out['bld'], 5, .4); out['pave'] = calmer(out['pave'], 8, .6)
    f = cv2.GaussianBlur(fine(cv2.resize(masks(0, 0, int(H/5), int(W/5), 5.)['field'], (GW, GH))), (0, 0), 2)[..., None]; a = np.clip((.45 - out['green'][..., None])/.15, 0, 1)*f
    straw = (out['land'][..., 1:].mean(-1) - out['land'][..., 0])/np.maximum(out['land'].mean(-1), 1); a *= np.clip((.16 - straw)/.08, 0, 1)[..., None]*(0 if cfg.get('dry') else 1); out['land'] = out['land']*(1 - a) + grey(out['land'])*a
    # a roof is mostly one colour
    for P, _ in L['bld']:
        q = np.int32([[(e - E0)/SR*16 - 8, (N1 - n)/SR*16 - 8] for e, n in P]); x, y, w, h = cv2.boundingRect(q//16); x0, y0, x1, y1 = max(0, x - 1), max(0, y - 1), min(GW, x + w + 2), min(GH, y + h + 2)
        if x1 <= x0 or y1 <= y0: continue
        m = np.zeros((y1 - y0, x1 - x0), np.uint8); cv2.fillPoly(m, [q - np.int32([x0*16, y0*16])], 1, cv2.LINE_8, 4); v = out['bld'][y0:y1, x0:x1]; m = m > 0
        if m.any(): v[m] = v[m]*.35 + np.median(v[m], 0)*.65
    return out
def noise(rng, h, w, s, a=1.):
    f = max(1, s/2); n = rng.normal(0, 1, (int(h/f) + 4, int(w/f) + 4)).astype(np.float32); n = cv2.GaussianBlur(n, (0, 0), s/f); n /= n.std() + 1e-6; return cv2.resize(n, (w + int(2*f), h + int(2*f)), interpolation=cv2.INTER_CUBIC)[int(f):int(f)+h, int(f):int(f)+w]*a
def whole(seed, s, a, x0, y0, h, w, size=2048):
    """noise that carries on from one tile to the next: a big square of it, repeated"""
    n = CACHE.get((seed, s))
    if n is None:
        g = np.random.default_rng(seed).normal(0, 1, (size, size)).astype(np.float32); g = cv2.copyMakeBorder(g, *(4*int(s + 1),)*4, cv2.BORDER_WRAP); g = cv2.GaussianBlur(g, (0, 0), s)[4*int(s+1):-4*int(s+1), 4*int(s+1):-4*int(s+1)]; n = CACHE[(seed, s)] = g/g.std()
    return n[np.ix_(np.arange(y0, y0 + h) % size, np.arange(x0, x0 + w) % size)]*a
CACHE = {}

def tile(t):
    ti, tj = t; x0, y0 = ti*T - PAD, tj*T - PAD; h = w = T + 2*PAD; M = {k: v.astype(np.float32)/255 for k, v in masks(x0, y0, h, w).items()}; q, near, polys, lines = draw(x0, y0, h, w)
    X, Y = np.meshgrid(((np.arange(w) + x0 + .5)*R/SR - .5).astype(np.float32), ((np.arange(h) + y0 + .5)*R/SR - .5).astype(np.float32)); up = lambda a: cv2.remap(a, X, Y, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    N = lambda seed, s, a=1.: whole(seed, s, a, x0, y0, h, w); e, n = E0 + (np.arange(w) + x0)*R, N1 - (np.arange(h) + y0)*R; EE, NN = np.meshgrid(e, n); rng = np.random.default_rng(ti*100 + tj)
    # open ground: grass by how leafy the satellite finds it, trees where the map has woods or it is leafy and dark
    land = up(C['land']); gr = np.clip(up(C['green']), 0, 1); lum = land.mean(-1); leaf = np.clip((gr - .25)/.3, 0, 1)
    tree = np.clip(np.maximum(M['wood'], np.clip((74 - lum)/14, 0, 1)*np.clip((gr - .5)/.12, 0, 1))*1.6 - .3 + N(11, 9, .25), 0, 1)*(1 - M['water'])
    gt = N(1, .8, 3.2) + N(2, 3, 2.2) + N(3, 14, 3) + N(4, 60, 2.5); out = land + (gt*(.55 + .45*leaf))[..., None]*np.float32([.8, 1, .95])
    crown = N(21, 5, 1) + .5*N(22, 2.4, 1); shade = (crown - np.roll(crown, (3, 3), (0, 1)))*13; out = out*(1 - tree[..., None]) + (land*.9 + (np.clip(shade, -32, 30) + crown*3)[..., None]*np.float32([.7, 1, .8]))*tree[..., None]
    # paving: fine grain, slabs of slightly different ages with joints where it is pale (concrete), patches where it is dark
    pv = up(C['pave'])
    if C['split']: ak = np.clip((C['split'] - up(C['br']) - N(3, 14, 1.5))/5 + .5, 0, 1)[..., None]; pv = pv*(1 - ak) + up(C['dark'])*ak
    rs = M['shoulder'][..., None]; pv = pv*(1 - rs) + (up(cv2.GaussianBlur(C['run'], (0, 0), 6)) + 9)*rs
    pl = pv.mean(-1); conc = np.clip((pl - 112)/22, 0, 1); c, s = math.cos(TH), math.sin(TH); U, V = EE*c + NN*s, -EE*s + NN*c; B = 7.5
    iu, iv = np.floor(U/B).astype(np.int64), np.floor(V/B).astype(np.int64); slab = ((iu*73856093 ^ iv*19349663) % 1009)/1009 - .5; slab2 = (((iu//5)*83492791 ^ (iv//3)*2971215073) % 997)/997 - .5
    joint = np.maximum(np.clip(1.25 - np.abs((U/B - np.round(U/B))*B)/.28, 0, 1), np.clip(1.25 - np.abs((V/B - np.round(V/B))*B)/.28, 0, 1))
    tex = N(5, .7, 2.6) + N(6, 5, 2) + N(7, 24, 3.2); pt = tex + conc*(slab*7 + slab2*7 - joint*9) + (1 - conc)*(slab2*5 + N(8, 2, 1.6))
    # where wheels go: darker along the yellow lines; oil and soot on the stands
    track = cv2.GaussianBlur(lines([(l, 5) for l in cfg['paving']['lines']]).astype(np.float32)/255, (0, 0), 5); pt -= track*(7 + N(9, 20, 3))
    for S_ in STANDS:
        if not near(S_): continue
        (ax, ay), (bx, by), (cx_, cy) = S_[0], S_[1], S_[2]; nx, ny = (ax+bx)/2, (ay+by)/2; L_ = math.dist((bx, by), (cx_, cy)); f = ((bx - cx_)/L_, (by - cy)/L_); rr = (-f[1], f[0]); z = np.zeros((h, w), np.float32); k = np.random.default_rng(int(abs(nx*7 + ny*13)))
        for d, o, rad, a in ((17, 0, 2.2, 1), (31, 5.6, 3, 1.1), (31, -5.6, 3, 1.1), (34, 0, 7, .6), (22, 2, 9, .35)):
            d += k.normal(0, 2); o += k.normal(0, 1); E, N_ = nx - f[0]*d + rr[0]*o, ny - f[1]*d + rr[1]*o; px, py = int((E - E0)/R - x0), int((N1 - N_)/R - y0); g = int(rad/R*2.6)
            if px + g < 0 or py + g < 0 or px - g >= w or py - g >= h: continue
            a0, a1, b0, b1 = max(0, px-g), min(w, px+g), max(0, py-g), min(h, py+g); yy, xx = np.mgrid[b0:b1, a0:a1]; z[b0:b1, a0:a1] += a*k.uniform(.5, 1.2)*np.exp(-((xx-px)**2 + (yy-py)**2)/(2*(rad/R)**2))
        pt -= z*(10 + N(10, 4, 3))
    p = M['pave'][..., None]; out = out - cv2.GaussianBlur(M['pave'], (0, 0), 4)[..., None]*(1 - p)*8; out = out*(1 - p) + (pv + pt[..., None])*p
    # runways: the satellite's own dark middle, streaked along the way the wheels go
    rv = up(C['run'])
    for r in RW:
        if not near(side(r, 60)): continue
        (ax, ay), (bx, by) = r['a'], r['b']; l = math.dist((ax, ay), (bx, by)); u = ((bx-ax)/l, (by-ay)/l); m = (EE - ax)*u[0] + (NN - ay)*u[1]; o = -(EE - ax)*u[1] + (NN - ay)*u[0]; k = polys([side(r, r['width']/2)]).astype(np.float32)/255
        if not k.any(): continue
        g = np.random.default_rng(int(l)); S1 = cv2.GaussianBlur(g.normal(0, 1, (260, int(l/2) + 40)).astype(np.float32), (0, 0), sigmaX=28, sigmaY=.9); S1 /= S1.std(); S2 = cv2.GaussianBlur(g.normal(0, 1, S1.shape).astype(np.float32), (0, 0), sigmaX=9, sigmaY=.6); S2 /= S2.std()
        mx, my = np.clip(m/2, 0, S1.shape[1]-1).astype(np.float32), np.clip((o + 65)*2, 0, 259).astype(np.float32); st = cv2.remap(S1, mx, my, cv2.INTER_LINEAR)*3 + cv2.remap(S2, mx, my, cv2.INTER_LINEAR)*2.4
        end = np.minimum(m, l - m); tz = np.clip((end - 60)/200, 0, 1)*np.clip((1300 - end)/500, 0, 1); gear = np.exp(-((np.abs(o) - 4.5)/3.2)**2) + .5*np.exp(-(o/8)**2)
        rt = N(5, .7, 2.4) + N(7, 24, 2) + st*(.5 + gear) - gear*(3 + 13*tz) - np.clip(1.2 - np.abs(np.abs(o) - r['width']/2 + 2)/1, 0, 1)*2; out = out*(1 - k[..., None]) + (rv + rt[..., None])*k[..., None]
    # roads, car parks
    rd = M['road']*(1 - M['pave']*.0)*(1 - M['run']); rd = np.where(M['pave'] > .5, rd*.35, rd)[..., None]; out = out*(1 - rd) + (np.float32([104, 104, 103]) + (tex*.8 + N(12, 30, 4))[..., None])*rd
    dash = np.zeros((h, w), np.uint8)
    for P, wd, tg in L['road']:
        if wd < 8 or not near(P): continue
        for (a, b), (c2, d2) in zip(P, P[1:]):
            l = math.dist((a, b), (c2, d2)); f = 0
            while f < l: g = min(l, f + 3); cv2.line(dash, *[tuple(map(int, q([[a + (c2-a)*v/l, b + (d2-b)*v/l]])[0])) for v in (f, g)], 255, 1, cv2.LINE_AA, 4); f += 9
    out += dash[..., None].astype(np.float32)/255*55
    ck = (M['car']*(1 - M['bld']))[..., None]; out = out*(1 - ck) + (np.float32([112, 112, 110]) + (tex + N(12, 30, 5))[..., None])*ck; cars = np.zeros((h, w, 3), np.float32); cm = np.zeros((h, w), np.uint8); cs = np.zeros((h, w), np.uint8)
    PAL = [(215, 215, 215), (190, 192, 194), (140, 142, 145), (95, 97, 100), (52, 52, 55), (40, 40, 44), (120, 80, 50), (50, 50, 140), (228, 228, 228)]
    for P in L['car']:
        if not near(P) or area(P) < 250: continue
        box = cv2.minAreaRect(np.float32(P)); k = np.random.default_rng(int(abs(box[0][0]*3 + box[0][1]*7))); i = max(range(len(P) - 1), key=lambda i: math.dist(P[i], P[i+1])); a = math.atan2(P[i+1][1] - P[i][1], P[i+1][0] - P[i][0]); u = (math.cos(a), math.sin(a)); v = (-u[1], u[0]); pts = np.float32(P); us, vs = pts@np.float32(u), pts@np.float32(v); poly = np.float32(P)
        for row in np.arange(vs.min() + 3, vs.max() - 2, 16):
            for off in (0, 5.2):
                for x in np.arange(us.min() + 2, us.max() - 2, 2.55):
                    if k.random() > .78: continue
                    y = row + off; E, N_ = u[0]*x + v[0]*y, u[1]*x + v[1]*y; X_, Y_ = (E - E0)/R - x0, (N1 - N_)/R - y0; col = PAL[k.integers(len(PAL))]
                    if not (0 < X_ < w and 0 < Y_ < h) or cv2.pointPolygonTest(poly, (float(E), float(N_)), True) < 2.3: continue
                    rc = lambda dx, dy: q([[E + dx + u[0]*i_*.9 + v[0]*j_*2.15, N_ + dy + u[1]*i_*.9 + v[1]*j_*2.15] for i_, j_ in ((-1, -1), (1, -1), (1, 1), (-1, 1))]); cv2.fillConvexPoly(cs, rc(-.5, .7), 255, cv2.LINE_AA, 4); pg = rc(0, 0); cv2.fillConvexPoly(cm, pg, 255, cv2.LINE_AA, 4); cv2.fillConvexPoly(cars, pg, col, cv2.LINE_8, 4)
    cv = (1 - M['road'])[..., None]; z = cs[..., None].astype(np.float32)/255*cv; out *= 1 - z*.45; z = (cm > 127)[..., None]*cv; out = out*(1 - z) + np.where(cars.max(-1, keepdims=True) > 0, cars, 150)*z
    wk = (M['water']*(1 - M['pave']))[..., None]; out = out*(1 - wk) + (cv2.GaussianBlur(land, (0, 0), 6) + N(2, 3, .8)[..., None])*wk
    # buildings: shadow to the north-west, roof in the satellite's colour, edges, ridges on houses and plant on big flat roofs
    shd = np.zeros((h, w), np.uint8); near_ = [(P, ht) for P, ht in L['bld'] if near(P)]
    for P, ht in near_:
        d = ht*.55; a = q(P); b = q([[x - d*.45, y + d] for x, y in P]); cv2.fillPoly(shd, [b], 255, cv2.LINE_AA, 4)
        for i in range(len(P) - 1): cv2.fillConvexPoly(shd, np.int32([a[i], a[i+1], b[i+1], b[i]]), 255, cv2.LINE_AA, 4)
    out *= 1 - (cv2.GaussianBlur(shd, (0, 0), .8).astype(np.float32)/255*.5)[..., None]; rf = up(C['bld']); roof = rf + (N(5, .7, 1.8) + N(13, 9, 2))[..., None]; det = np.zeros((h, w), np.float32)
    for P, ht in near_:
        A = area(P); k = np.random.default_rng(int(abs(P[0][0]*11 + P[0][1]*5))); m = np.zeros((h, w), np.uint8); x, y, ww, hh = cv2.boundingRect(q(P)//16); x1, y1, x2, y2 = max(0, x-2), max(0, y-2), min(w, x+ww+3), min(h, y+hh+3)
        if x2 <= x1 or y2 <= y1: continue
        cv2.fillPoly(m, [q(P)], 1, cv2.LINE_8, 4); m = m[y1:y2, x1:x2] > 0; (cxx, cyy), (rw_, rh), an = cv2.minAreaRect(np.float32(P)); an = math.radians(an); lng = (math.cos(an), math.sin(an)) if rw_ > rh else (-math.sin(an), math.cos(an)); crs = (-lng[1], lng[0]); eg, ng = EE[y1:y2, x1:x2] - cxx, NN[y1:y2, x1:x2] - cyy; o, al = eg*crs[0] + ng*crs[1], eg*lng[0] + ng*lng[1]
        dd = det[y1:y2, x1:x2]; lit = 1 if crs[0]*.45 - crs[1] > 0 else -1
        airside = M['pave'][min(h-1, max(0, (y1+y2)//2)), min(w-1, max(0, (x1+x2)//2))] > .5 or M['pave'][y1:y2, x1:x2].mean() > .5
        if A < 450 and airside: roof[y1:y2, x1:x2][m] = (roof[y1:y2, x1:x2]*.3 + np.float32([158, 160, 160])*.7 + k.normal(0, 9))[m]
        elif A < 450:
            tone = np.float32([(-22, -12, 12), (-14, -10, 2), (0, 0, 0), (-10, -8, 0)][k.integers(4)]); roof[y1:y2, x1:x2][m] = (roof[y1:y2, x1:x2]*.35 + (np.float32([92, 96, 108]) + tone + k.normal(0, 7))*.65)[m]; dd[m] += (np.sign(o)*lit*11)[m]
        else:
            dd[m] += (((np.floor(o/6) % 2)*2 - 1)*1.6 - np.clip(1.2 - np.abs(al/12 - np.round(al/12))*12/.35, 0, 1)*4)[m]
            for _ in range(min(60, int(A/260))):
                a_, o_, s1, s2, v_ = k.uniform(-.47, .47)*max(rw_, rh), k.uniform(-.42, .42)*min(rw_, rh), k.uniform(1, 3.5), k.uniform(.8, 2.2), k.choice([-26, 24, 30, -18]); z = m & (np.abs(al - a_) < s1) & (np.abs(o - o_) < s2); dd[z] = v_; z = m & (np.abs(al - a_ + lng[1]*0) < s1) & (np.abs(o - o_ + lit*(-s2 - .5)) < .6); dd[z] = -24
        cv2.polylines(det, [q(P)], True, 16., 1, cv2.LINE_8, 4)
    b = M['bld'][..., None]; out = out*(1 - b) + (roof + det[..., None])*b
    cv2.imwrite(f'{OUT}/p_{ti}_{tj}.png', np.uint8(np.clip(out[PAD:-PAD, PAD:-PAD], 0, 255)), [cv2.IMWRITE_PNG_COMPRESSION, 1])

C = colours()
if __name__ == '__main__':
    cv2.setNumThreads(1); PW, PH = int(W/R), int(H/R); ts = [(i, j) for i in range(PW//T) for j in range(PH//T)]
    if len(sys.argv) > 4: ts = [tuple(map(int, a.split(','))) for a in sys.argv[4:]]
    with ProcessPoolExecutor(min(4, os.cpu_count())) as ex: list(ex.map(tile, ts))
    if len(sys.argv) > 4: sys.exit()
    full = np.vstack([np.hstack([cv2.imread(f'{OUT}/p_{i}_{j}.png') for i in range(PW//T)]) for j in range(PH//T)]); cv2.imwrite(f'{OUT}/clean.png', full, [cv2.IMWRITE_PNG_COMPRESSION, 1]); B = int(cfg['block']/R)
    for i in range(PW//B):
        for j in range(PH//B): cv2.imwrite(f'{OUT}/paint_{i}_{j}.jpg', full[j*B:(j+1)*B, i*B:(i+1)*B], [cv2.IMWRITE_JPEG_QUALITY, 95])
    for r, e0, n1, size in cfg['wide']:
        a, b, k = int((e0 - SE)/SR), int((SN - n1)/SR), int(size/SR); m = int(size/r); w_ = cv2.resize(mid[b:b+k, a:a+k], (m, m), interpolation=cv2.INTER_LANCZOS4).astype(np.float32); w_ += (w_ - cv2.GaussianBlur(w_, (0, 0), 5/r + 1))*.9
        for y in range(0, m, 1024): w_[y:y+1024] += whole(31, 1.0, 2.4, 0, y, min(1024, m - y), m)[..., None] + whole(32, 3, 2, 0, y, min(1024, m - y), m)[..., None]
        cv2.imwrite(f'{OUT}/wide{r}.png', np.uint8(np.clip(w_, 0, 255)), [cv2.IMWRITE_PNG_COMPRESSION, 1])
