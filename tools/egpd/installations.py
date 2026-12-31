#!/usr/bin/env python3
"""Offshore installations around Aberdeen, read off the UK AIP charts ENR 6-24 (East Shetland Basin) and ENR 6-26 (HMRI and
Northern North Sea OSA). Symbol positions are pixels in the charts rendered at 100 dpi or so; each chart is fitted (Lambert
conformal conic, then an affine map) to points whose coordinates ENR 1.6 publishes, and the residuals are printed.
Writes tools/egpd/installations.json: [name, lat, lon, source]."""
import json, math, os
import numpy as np
D = math.radians
def lcc(lat, lon, p1=56, p2=62, lon0=0):
    t = lambda p: math.tan(math.pi/4 + D(p)/2)
    n = math.log(math.cos(D(p1))/math.cos(D(p2)))/math.log(t(p2)/t(p1)); F = math.cos(D(p1))*t(p1)**n/n
    r = F/t(lat)**n; a = n*D(lon - lon0); return r*math.sin(a), -r*math.cos(a)
def inv(x, y):
    lat, lon = 58.0, 0.0
    for _ in range(30):
        x0, y0 = lcc(lat, lon); xa, ya = lcc(lat + 1e-4, lon); xo, yo = lcc(lat, lon + 1e-4)
        J = np.array([[xa - x0, xo - x0], [ya - y0, yo - y0]])/1e-4; d = np.linalg.solve(J, [x - x0, y - y0]); lat += d[0]; lon += d[1]
    return lat, lon
dms = lambda s: (int(s[:-5]) + int(s[-5:-3])/60 + int(s[-3:-1])/3600)*(-1 if s[-1] in 'SW' else 1)
def fit(ctrl, rigs, src):
    A = np.array([[*lcc(dms(a), dms(b)), 1] for _, _, a, b in ctrl]); P = np.array([[x, y] for x, y, _, _ in ctrl])
    M, *_ = np.linalg.lstsq(np.c_[P, np.ones(len(P))], A[:, :2], rcond=None); out = []
    for x, y, a, b in ctrl:
        la, lo = inv(*(np.array([x, y, 1]) @ M)); print('  residual NM', round(math.hypot((la - dms(a))*60, (lo - dms(b))*60*math.cos(D(la))), 2), a, b)
    for n, x, y in rigs:
        la, lo = inv(*(np.array([x, y, 1]) @ M)); out.append([n, round(la, 3), round(lo, 3), src]); print(n, round(la, 3), round(lo, 3))
    return out
R = fit([(161, 391, '612412N', '0003900E'), (225, 765, '605828N', '0004555E'), (363, 901, '604846N', '0010430E'), (487, 1050, '603808N', '0012042E'),
         (651, 1117, '603300N', '0014257E'), (641, 410, '612122N', '0014718E')],
        [('Magnus', 426, 187), ('Thistle Alpha', 552, 407), ('Dunlin A', 564, 484), ('Tern A', 277, 497), ('North Cormorant', 376, 524), ('Cormorant Alpha', 350, 647),
         ('Ninian Central', 529, 853), ('Ninian Southern', 523, 899), ('North Alwyn', 646, 889), ('Dunbar', 619, 1048)], 'ENR 6-24')
R += fit([(514, 216, '612412N', '0003900E'), (527, 295, '605828N', '0004555E'), (556, 322, '604846N', '0010430E'), (582, 353, '603808N', '0012042E'), (616, 367, '603300N', '0014257E'),
          (641, 396, '602326N', '0015851E'), (649, 446, '600658N', '0020200E'), (256, 968, '571837N', '0021602W'), (829, 1199, '555535N', '0032034E')],
         [('Beryl Alpha', 609, 552), ('Beryl Bravo', 606, 541), ('Brae', 593, 708), ('Piper', 498, 754), ('Claymore', 449, 758), ('Tartan', 480, 772), ('Captain', 306, 786),
          ('Forties Alpha', 575, 886), ('Forties Bravo', 560, 887), ('Forties Charlie', 567, 883), ('Forties Delta', 551, 888), ('Montrose', 615, 934), ('Fulmar', 701, 1105), ('Auk', 692, 1122)], 'ENR 6-26')
R += [['Anasuria', 57.257, .808, 'OpenStreetMap'], ['Gannet Alpha', 57.184, .999, 'OpenStreetMap'], ['Triton', 57.083, .891, 'OpenStreetMap'], ['Catcher', 56.77, .713, 'OpenStreetMap']]
json.dump(R, open(os.path.join(os.path.dirname(__file__), 'installations.json'), 'w'), indent=0)
