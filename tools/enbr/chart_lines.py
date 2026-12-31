"""Bergen (ENBR): the painted lines of the AIP parking chart (AD 2 ENBR 2-2, 3 SEP 2026), which is a 300 dpi picture. The picture is pinned
to the published stand coordinates (AD 2 ENBR 2-3) at 15 stand circles, within about half a metre; the lines below were read off crops of
it as pixels, and are turned into metres east and north of the ARP here. Where a stand's line is broken on the chart (as it crosses the
taxiway's half-width) the gaps are measured along it from the picture's yellow.
usage: pdftoppm -r 300 -png 650896.pdf page; python3 tools/enbr/chart_lines.py page-1.png tools/enbr/chart_lines.json"""
import json, math, sys
import numpy as np
from PIL import Image
A = (60 + 17/60 + 37/3600, 5 + 13/60 + 5/3600); KX = 60*1852*math.cos(math.radians(A[0])); KY = 60*1852
S = '''15 1710.33/1346.80, 16 1711.77/1346.33, 17 1713.20/1345.84, 18 1714.63/1345.36, 19 1716.07/1344.88, 20 1717.50/1344.40, 23 1717.63/1336.98, 24 1718.04/1334.62, 25 1719.02/1333.00, 26 1720.12/1332.26, 27 1721.26/1332.66, 28 1722.32/1333.72, 29 1722.99/1335.68, 31 1723.29/1338.11, 32 1723.06/1340.66, 1 1656.13/1335.15, 1L 1657.39/1338.25, 1R 1656.01/1335.66, 2 1659.10/1337.33, 3 1701.02/1337.52, 4 1702.40/1337.03, 5 1704.02/1336.93, 6 1705.51/1337.11, 7 1707.02/1336.83, 8 1708.47/1337.64, 9 1709.60/1335.22, 10 1710.30/1336.40, 11 1710.73/1334.83, 41 1727.06/1344.03, 43 1727.70/1338.53, 46 1727.61/1336.22, 47 1727.32/1332.72, 48 1727.15/1329.91, 50 1728.32/1327.88, 51 1729.50/1327.48, 52 1730.68/1327.09, 53 1731.86/1326.69, 54 1733.04/1326.30, 55 1734.21/1325.90, 56 1735.39/1325.50, 57 1736.47/1329.31, 85 1750.27/1329.01, 81 1745.84/1324.34, 82 1747.31/1323.39, 83 1747.89/1323.59, 84 1748.75/1323.37, 91 1745.61/1321.60, 92 1747.17/1321.69, 93 1747.67/1320.96, 94 1748.53/1320.62'''
ST = {}
for s_ in S.split(','):
    k, v = s_.split(); la, lo = v.split('/')
    ST[k] = ((5 + int(lo[:2])/60 + float(lo[2:])/3600 - A[1])*KX, (60 + int(la[:2])/60 + float(la[2:])/3600 - A[0])*KY)
# the circles, in 300 dpi pixels (about; found exactly below)
B = {'56': (740, 917), '50': (762, 1126), '41': (993, 1175), '15': (1005, 1666), '20': (983, 1454), '3': (856, 1930), '8': (870, 1712), '1L': (860, 2036), '85': (815, 486), '94': (690, 531), '48': (790, 1162),
     '57': (796, 889), '29': (866, 1287), '5': (852, 1841), '11': (833, 1642)}
im = np.array(Image.open(sys.argv[1]).convert('RGB')).astype(int)
def ref(x, y):
    best = None
    for cy in range(int(y) - 9, int(y) + 10):
        for cx in range(int(x) - 9, int(x) + 10):
            s = 0
            for a in range(16):
                q = a*math.pi/8
                for r in (0, 2): s += im[int(round(cy + r*math.sin(q))), int(round(cx + r*math.cos(q)))].sum()
                s -= 1.5*im[int(round(cy + 5*math.sin(q))), int(round(cx + 5*math.cos(q)))].sum()
            if best is None or s > best[0]: best = (s, cx, cy)
    return best[1:]
src = [ref(x*2.2757, y*2.2757) for x, y in B.values()]; M, b = [], []
for (x, y), k in zip(src, B): M += [[x, y, 1, 0], [-y, x, 0, 1]]; b += list(ST[k])
s = np.linalg.lstsq(np.array(M, float), np.array(b), rcond=None)[0]
ap = lambda p: (float(s[0]*p[0] + s[1]*p[1] + s[2]), float(s[1]*p[0] - s[0]*p[1] + s[3])); m = math.hypot(s[0], s[1])
def inv(e, n): u, v = e - s[2], n - s[3]; return ((s[0]*u + s[1]*v)/m/m, (s[1]*u - s[0]*v)/m/m)
err = [math.dist(ap(p), ST[k]) for p, k in zip(src, B)]; print('fit, metres:', round(max(err), 2), 'worst', round(sum(err)/len(err), 2), 'mean')
# the crops the lines were read from: centre and size in metres, three times enlarged; and how much smaller they were shown
CROP = {'a': (460, -500, 340, 340, 1.1366), 'b': (460, -1080, 300, 420, 1.1927), 'c': (280, 360, 330, 300, 1.057), 'd': (500, -755, 330, 220, 1), 'e': (460, -310, 330, 180, 1), 'g': (290, -120, 220, 420, 1.0526),
        'h': (260, 330, 430, 420, 3/1.8), 'i': (430, -960, 460, 400, 3/1.7), 'j': (250, -400, 300, 460, 3/1.7), 'l': (300, 0, 380, 640, 2), 'n': (340, -720, 420, 300, 3/1.8)}
def rd(c, pts):
    cx, cy, w, h, k = CROP[c]; x, y = inv(cx, cy); x0, y0 = int(x - w/2/m), int(y - h/2/m)
    return [ap((x0 + px*k/3, y0 + py*k/3)) for px, py in pts]
# every stand's line, from the lane to its stop (the stop itself is the published coordinate)
LEAD = {
    '48': rd('e', [(313, 925), (350, 735), (367, 633)]), '47': rd('e', [(638, 890), (662, 795), (675, 735)]), '46': rd('e', [(995, 850), (1017, 757), (1033, 685)]),
    '43': rd('e', [(1332, 855), (1383, 768), (1389, 716)]), '41': rd('e', [(1596, 915), (1632, 885)]), '29': rd('e', [(895, 870)]), '31': rd('a', [(1293, 138)]),
    '32': rd('a', [(1560, 205), (1605, 243), (1630, 285), (1636, 325), (1626, 370), (1605, 410)]), '28': rd('a', [(362, 193)]), '27': rd('a', [(183, 668)]), '26': rd('a', [(243, 1107)]), '25': rd('a', [(290, 1513)]),
    '24': rd('d', [(213, 408), (400, 160)]), '23': rd('d', [(638, 466), (990, 5)]) + rd('a', [(1045, 1800)]),
    '20': rd('d', [(1282, 107), (1350, 0)]) + rd('a', [(1410, 1700), (1436, 1637), (1470, 1597), (1510, 1582), (1545, 1590), (1585, 1607)]),
    '18': rd('d', [(1140, 415)]), '17': rd('d', [(1168, 703)]), '16': rd('d', [(1197, 994)]), '19': rd('d', [(1282, 107)]),
    '15': rd('d', [(1208, 1090), (1216, 1135), (1240, 1190), (1272, 1224), (1310, 1251), (1350, 1265), (1390, 1267)]),
    '11': rd('d', [(285, 1101)]), '10': rd('d', [(298, 1222)]), '9': rd('d', [(315, 1334)]),
    '8': rd('b', [(520, 134)]), '7': rd('b', [(545, 361)]), '6': rd('b', [(571, 614)]), '5': rd('b', [(597, 857)]), '4': rd('b', [(616, 1030)]), '3': rd('b', [(643, 1297)]),
    '2': rd('b', [(663, 1530), (835, 1562)]), '1L': rd('b', [(663, 1558)]), '1R': rd('b', [(585, 1660), (676, 1641), (686, 1740), (717, 1980)]) }
# taxi out forwards: 2 round to its left and back to Whiskey, 11 round to its left and out over November
OUT = { '2': rd('b', [(1003, 1622), (1018, 1590), (1008, 1556), (980, 1534), (950, 1529), (925, 1540), (880, 1553), (835, 1562), (740, 1543), (662, 1529)]),
        '11': rd('d', [(797, 1035), (805, 1005), (795, 970), (770, 945), (735, 912), (690, 868), (640, 825), (590, 800), (545, 799)]) }
# painted lines nothing is steered along here: the turns out of 6 and 7, the other lines of 1, 1L and 2
PAINT = [rd('b', [(715, 320), (968, 293)]), rd('b', [(937, 300), (935, 335), (912, 368), (875, 391), (838, 382), (818, 358), (780, 357)]),
         rd('b', [(740, 574), (995, 546)]), rd('b', [(963, 550), (965, 590), (942, 627), (905, 646), (868, 634), (845, 612), (806, 612)]),
         rd('b', [(835, 1560), (1005, 1554)]), rd('b', [(676, 1641), (745, 1625), (795, 1628), (840, 1655), (885, 1710), (912, 1765), (924, 1812)]),
         rd('b', [(885, 1900), (780, 2098), (725, 2185)]), rd('b', [(805, 2144), (785, 2182), (745, 2208), (690, 2225), (612, 2232)]) ]
# the four bays of the central de-icing pad, driven through from Whiskey (the west) to Uniform: the bay's line, its curves off
# Whiskey and onto Uniform
BAY = { '94': [[(575, 947), (1115, 887)], [[(425, 840), (440, 880), (470, 915), (515, 938), (575, 947)], [(456, 1050), (468, 1012), (490, 982), (525, 958), (575, 947)]], [[(1115, 887), (1165, 866), (1200, 830), (1218, 785), (1225, 735)], [(1115, 887), (1170, 898), (1215, 930), (1244, 968), (1258, 1010)]]],
        '93': [[(600, 1108), (1110, 1052)], [[(440, 960), (455, 1015), (490, 1062), (540, 1095), (600, 1108)]], [[(1110, 1052), (1165, 1032), (1205, 998), (1230, 945), (1240, 880)]]],
        '92': [[(605, 1213), (1130, 1160)], [[(455, 1080), (475, 1130), (505, 1175), (550, 1203), (605, 1213)], [(485, 1345), (500, 1295), (525, 1255), (560, 1225), (605, 1213)]], [[(1130, 1160), (1185, 1140), (1225, 1108), (1250, 1060), (1258, 1010)], [(1130, 1160), (1185, 1172), (1230, 1200), (1265, 1240), (1288, 1300)]]],
        '91': [[(650, 1503), (1170, 1445)], [[(485, 1350), (500, 1405), (535, 1455), (585, 1490), (650, 1503)], [(515, 1640), (525, 1590), (555, 1545), (595, 1515), (650, 1503)]], [[(1170, 1445), (1220, 1425), (1260, 1392), (1283, 1345), (1290, 1300)], [(1170, 1445), (1225, 1458), (1270, 1487), (1300, 1525), (1315, 1570)]]] }
STOP = { '94': (1015, 895), '93': (1027, 1062), '92': (1003, 1173), '91': (1077, 1455) }          # the red stop bars
# intermediate holding positions the map lacks, those it has in another place (dropped), and the two red no-entry bars across Yankee
IHP = rd('h', [(586, 981), (1112, 1118), (777, 1256), (1018, 1231), (1136, 1336), (641, 1526), (290, 684)]) + rd('i', [(441, 153), (1210, 111)]) + rd('j', [(533, 912), (778, 885)]) + rd('l', [(222, 1041)]) + rd('n', [(1479, 671)])
IHPX = rd('h', [(626, 1380), (300, 768)]) + rd('i', [(450, 213)]) + rd('l', [(226, 1072)])
NOENTRY = rd('h', [(300, 768)]) + rd('i', [(455, 217)])
HELI = { '57': rd('g', [(553, 888), (640, 805), (690, 751), (740, 706), (790, 686), (845, 682), (915, 695), (980, 735)]), '85': rd('c', [(1440, 430), (1480, 440), (1508, 468), (1525, 520), (1545, 590)]) }
# the break in a line: where the picture has no yellow within a metre of it (the first 50 m from the lane; further in, the only gaps are
# the chart's own lettering laid over the line)
yel = (im[:, :, 0] - im[:, :, 2] > 60) & (im[:, :, 1] - im[:, :, 2] > 45)
def gaps(L):
    out, d0, run = [], 0, None; T = sum(math.dist(L[i], L[i+1]) for i in range(len(L) - 1))
    for i in range(len(L) - 1):
        a, b_ = L[i], L[i+1]; D = math.dist(a, b_); n = max(1, int(D/0.25)); u = ((b_[0] - a[0])/D, (b_[1] - a[1])/D)
        for k in range(n):
            d = d0 + D*k/n; on = d < 4 or d > min(T - 8, 50)
            for o in (-1, -0.5, 0, 0.5, 1): q = inv(a[0] + u[0]*D*k/n - u[1]*o, a[1] + u[1]*D*k/n + u[0]*o); on = on or bool(yel[int(round(q[1])), int(round(q[0]))])
            if not on and run is None: run = d
            if on and run is not None: out.append([round(run, 1), round(d, 1)]) if 1.5 < d - run < 6 else None; run = None
        d0 += D
    return out
lead = {k: L + [ST[k]] for k, L in LEAD.items()}
# (five of them by eye, where the light symbols or the red apron edge run into the gap; and only the taxiway-side break of each)
HAND = {'25': [[12.2, 14.2]], '32': [[1.8, 5.0]], '23': [[23.7, 25.6]], '18': [[10.5, 12.6]], '31': [[13.4, 16.2]], '41': [[20.8, 23.2]], '20': [[20.9, 22.9]]}
gap = {k: HAND.get(k) or gaps(L)[:1] for k, L in lead.items()}
def smooth(L):                                                     # a curve read off point by point (Catmull-Rom)
    o = [L[0]]; at = lambda i: L[max(0, min(len(L) - 1, i))]
    for i in range(len(L) - 1):
        for t in (0.25, 0.5, 0.75, 1): a, b, c, d = at(i-1), at(i), at(i+1), at(i+2); o.append(tuple(0.5*(2*b[k] + (c[k]-a[k])*t + (2*a[k]-5*b[k]+4*c[k]-d[k])*t*t + (3*b[k]-a[k]-3*c[k]+d[k])*t**3) for k in (0, 1)))
    return o
R = lambda L: [[round(x, 1) for x in p] for p in L]
out = {'_': 'tools/enbr/chart_lines.py: AD 2 ENBR 2-2 and 2-3, metres east and north of the ARP', 'stands': {k: R([v])[0] for k, v in ST.items()}, 'lead': {k: R(L) for k, L in lead.items()}, 'gaps': gap,
       'out': {k: R(smooth([ST[k]] + L)) for k, L in OUT.items()}, 'paint': [R(smooth(L)) for L in PAINT], 'heli': {k: R(smooth(L) + [ST[k]]) for k, L in HELI.items()},
       'ihp': R(IHP), 'ihpDrop': R(IHPX), 'noEntry': R(NOENTRY), 'bays': {k: {'line': R(rd('c', v[0])), 'in': [R(smooth(rd('c', L))) for L in v[1]], 'out': [R(smooth(rd('c', L))) for L in v[2]], 'stop': R(rd('c', [STOP[k]]))[0]} for k, v in BAY.items()}}
json.dump(out, open(sys.argv[2], 'w'), separators=(',', ':')); print('gaps', out['gaps'])
