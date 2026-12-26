#!/usr/bin/env python3
# Brisbane's fixes, STARs and SIDs, from the Airservices charts. The charts give no coordinates, so each fix is placed by
# chaining the printed magnetic tracks and distances (variation 11°E) from a known point: the four ILS start points
# (GLENN, TANIK, OSOKO, BETSO: DME distances on the runway centrelines) for the arrivals, the runways for the departures.
# usage: python3 tools/ybbn/procedures.py > tools/ybbn/proc.json   (cross-checks go to stderr)
import json, math, sys
VAR = 11.0
THR = {'01R': (-27.4032881, 153.1179443), '19L': (-27.3746764, 153.1343079), '01L': (-27.3830704, 153.1068057), '19R': (-27.3565674, 153.1219628)}
OPP = {'01R': '19L', '19L': '01R', '01L': '19R', '19R': '01L'}
COS = math.cos(math.radians(27.4))
def go(p, brg, nm):   # brg true
    b = math.radians(brg)
    return (p[0] + nm*math.cos(b)/60, p[1] + nm*math.sin(b)/60/COS)
def bearing(a, b): return math.degrees(math.atan2((b[1]-a[1])*COS, b[0]-a[0])) % 360
def nm(a, b): return math.hypot((b[0]-a[0])*60, (b[1]-a[1])*60*COS)
FIX = {}
def put(n, p):
    if n in FIX:
        d = nm(FIX[n], p)
        if d > 1.0: print('check %s: %.1f NM apart' % (n, d), file=sys.stderr)
    else: FIX[n] = p
def final(rw, d): return go(THR[rw], bearing(THR[OPP[rw]], THR[rw]), d)
for n, rw, d in [('GLENN', '01R', 11.5), ('TANIK', '01L', 14.4), ('OSOKO', '19R', 11.2), ('BETSO', '19L', 14.4)]: put(n, final(rw, d))

# ── STARs: per arrival direction and runway, "FIX alt track dist" legs; the last fix is the ILS start point. alt: the
# level to be at (the upper limit of a window), 0 where the chart gives none
def R(s): return [t.split() for t in s.split(',')]
T_01R = 'COTON 4000 235 8, NUNDI 0 258 3, ENTOX 0 291 3, VATRO 3000 338 2, PULEX 0 017 3, GLENN'
T_01L = 'VEVEX 7000 243 5, COTON 4000 243 9, NIXEL 0 286 3, VANTI 0 334 2, TANIK'
P_19R = 'PILIG 6000 219 6, LAVIN 4000 196 4, OSOKO'
S_19L = 'OMGUV 5000 234 5, BETSO'
BL = 'VELKA 8000 312 5, BERTI 9000 297 3, PONOD 4000'
W_19L = 'IGBON 4000 081 4, EMSIT 0 094 3, IRVUL 0 150 3, BETSO'
W_19R = 'IGBON 4000 071 4, PAMBU 0 084 2, ATRAX 3000 131 2, LAVIN 0 196 4, OSOKO'
STARS = {
  'TEBOT2A': {
    '01R': R('TEBOT 0 234 8, URBIN 0 179 15, ANIRI 12000 195 16, DOMBO 9000 234 9, VEVEX 7000 243 5, ' + T_01R),
    '19L': R('TEBOT 0 234 8, URBIN 0 244 3, KALTO 9000 244 13, ' + S_19L),
    '01L': R('TEBOT 0 234 8, URBIN 0 179 15, ANIRI 12000 195 16, DOMBO 9000 234 9, ' + T_01L),
    '19R': R('TEBOT 0 234 8, URBIN 0 257 3, DOLSU 9000 257 13, ' + P_19R)},
  'UGTUG2A': {
    '01R': R('UGTUG 0 269 7, IRTED 12000 244 16, DOMBO 9000 234 9, VEVEX 7000 243 5, ' + T_01R),
    '19L': R('UGTUG 0 302 14, IPGAV 9000 288 17, ISPON 0 309 6, ' + S_19L),
    '01L': R('UGTUG 0 269 7, IRTED 12000 244 16, DOMBO 9000 234 9, ' + T_01L),
    '19R': R('UGTUG 0 285 15, ENAID 0 322 8, DUBOM 12000 322 7, OSEGU 0 291 10, ' + P_19R)},
  'GOMOL3A': {
    '01R': R('GOMOL 0 315 15, SURSI 0 310 9, ' + BL + ' 297 7, ENTOX 0 291 2, VATRO 3000 338 2, PULEX 0 017 3, GLENN'),
    '19L': R('GOMOL 0 339 22, MEKUG 0 339 10, SALEL 12000 351 16, SALGA 9000 351 10, ISPON 0 309 6, ' + S_19L),
    '01L': R('GOMOL 0 315 15, SURSI 0 310 9, ' + BL + ' 300 7, BISEK 0 301 3, VANTI 0 334 2, TANIK'),
    '19R': R('GOMOL 0 349 23, IRMEL 0 349 22, AMITY 0 347 9, ESLUB 12000 347 8, OSEGU 0 291 10, ' + P_19R)},
  'BLAKA5A': {
    '01R': R('BLAKA 0 352 21, ' + BL + ' 297 7, ENTOX 0 291 2, VATRO 3000 338 2, PULEX 0 017 3, GLENN'),
    '19L': R('BLAKA 0 358 21, DOGMU 0 358 13, LAGEV 12000 351 17, PUBIV 9000 014 11, ISPON 0 309 6, ' + S_19L),
    '01L': R('BLAKA 0 352 21, ' + BL + ' 300 7, BISEK 0 301 3, VANTI 0 334 2, TANIK'),
    '19R': R('BLAKA 0 002 22, SUNUB 0 002 5, LAGOB 0 014 22, AMITY 0 347 9, ESLUB 12000 347 8, OSEGU 0 291 10, ' + P_19R)},
  'ENLIP2A': {
    '01R': R('ENLIP 0 052 11, ODUTO 0 052 7, OPITU 9000 016 5, MULNI 5000 016 7, PULEX 0 017 3, GLENN'),
    '19L': R('ENLIP 0 052 11, ODUTO 0 043 6, ANSOR 0 021 13, PULEX 0 049 10, SORVA 12000 030 8, RUTAT 0 030 7, PUBIV 9000 014 11, ISPON 0 309 6, ' + S_19L),
    '01L': R('ENLIP 0 052 11, ODUTO 0 043 6, ANSOR 9000 016 5, GORSO 5000 016 8, TANIK'),
    '19R': R('ENLIP 0 012 20, DULIN 0 023 17, ALBUB 9000 021 8, RITVU 7000 021 7, APUKU 5000 029 3, DRAIN 0 042 7, PAMBU 0 084 2, ATRAX 3000 131 2, LAVIN 0 196 4, OSOKO')},
  'WOODY2A': {
    '01R': R('WOODY 0 084 10, NUSBU 12000 084 6, NODUG 9000 104 8, RUKNO 0 148 13, BETNI 4000 148 4, MATBO 0 077 4, GLENN'),
    '19L': R('WOODY 0 068 12, ATVON 9000 067 7, TEGIL 0 067 11, PAMGO 7000 067 9, ' + W_19L),
    '01L': R('WOODY 0 084 10, NUSBU 12000 084 6, NODUG 9000 104 8, RUKNO 0 156 15, TAPUL 7000 152 2, SULDO 0 116 2, DABKO 0 054 2, TANIK'),
    '19R': R('WOODY 0 068 12, ATVON 9000 067 7, TEGIL 0 067 11, PAMGO 7000 067 9, ' + W_19R)},
  'MORBI2A': {
    '01R': R('MORBI 0 135 7, REMOR 12000 141 3, GAYLA 8000 165 12, DAYBO 7000 155 11, ENPUK 0 173 13, BETNI 4000 148 4, MATBO 0 077 4, GLENN'),
    '19L': R('MORBI 0 135 7, REMOR 12000 141 3, GAYLA 8000 120 9, LUTKO 7000 116 8, ' + W_19L),
    '01L': R('MORBI 0 135 7, REMOR 12000 141 3, GAYLA 8000 165 12, DAYBO 7000 155 19, ONIPA 0 199 9, TAPUL 7000 152 2, SULDO 0 116 2, DABKO 0 054 2, TANIK'),
    '19R': R('MORBI 0 135 7, REMOR 12000 141 3, GAYLA 8000 120 9, LUTKO 7000 116 8, ' + W_19R)},
  'SMOKA1A': {
    '01R': R('SMOKA 0 126 7, OTGAT 12000 127 2, GARTH 8000 162 8, ESNAV 8000 154 6, DAPTU 0 154 6, RUKNO 5000 148 13, BETNI 4000 148 4, MATBO 0 077 4, GLENN'),
    '19L': R('SMOKA 0 126 7, OTGAT 12000 127 2, GARTH 8000 102 12, BURPA 7000 092 9, ' + W_19L),
    '01L': R('SMOKA 0 126 7, OTGAT 12000 127 2, GARTH 8000 162 8, ESNAV 8000 154 6, DAPTU 0 154 6, RUKNO 0 156 15, TAPUL 7000 152 2, SULDO 0 116 2, DABKO 0 054 2, TANIK'),
    '19R': R('SMOKA 0 126 7, OTGAT 12000 127 2, GARTH 8000 102 12, BURPA 7000 092 9, ' + W_19R)},
}
# place the arrival fixes backwards from the ILS start points, longest-established first (a fix shared by several routes
# keeps the first position and the others are checked against it)
for name, rws in STARS.items():
    for rw, legs in rws.items():
        p = FIX[legs[-1][0]]
        for i in range(len(legs) - 2, -1, -1):
            f, alt, trk, d = legs[i]
            p = go(p, int(trk) + VAR + 180, float(d))
            put(f, p); p = FIX[f]

# ── SIDs (RNAV): per name and runway the fixes to fly. BIXAD and the fixes of the arrivals are placed already
def chain(start, *legs):
    p = FIX[start] if isinstance(start, str) else start
    for f, trk, d in legs: p = go(p, trk + VAR, d); put(f, p); p = FIX[f]
chain('OSOKO', ('BUKBU', 356, 10), ('BIXAD', 350, 20))
chain('ALBUB', ('AMBLE', 44, 13), ('DEBAY', 30, 6), ('BUKBU', 7, 12))
# the DCT legs have a distance and no track: the bearing is read off the chart's picture (true)
put('DAMDA', final('01L', 4.2)); put('CITEE', final('01R', 3.6))
put('TOGIN', go(FIX['ALBUB'], 150, 5))
put('IGMAS', go(FIX['TOGIN'], 338, 16)); chain('IGMAS', ('WACKO', 321, 4))
put('LAWNN', go(FIX['WACKO'], 286 + VAR - 180, 13)); put('CARSL', go(FIX['LAWNN'], 300 + VAR - 180, 6)); put('BAABA', go(FIX['CARSL'], 289 + VAR - 180, 11))
der01r, der19l = THR['19L'], THR['01R']
put('ISRIB', go(go(der01r, 27, 2.0), 80, 6)); put('LUMDI', go(FIX['ISRIB'], 115, 5))
put('BOSVU', go(der19l, 207, 4)); put('DADAN', go(FIX['BOSVU'], 150, 5))
chain('DADAN', ('DENIS', 182, 4), ('LILEE', 188, 4), ('SANEG', 186, 13))
put('MAVPI', go(FIX['SANEG'], 198 + VAR - 180, 20))
chain('LUMDI', ('PIPEL', 120, 17), ('NOPAS', 140, 16), ('SCOTT', 122, 9))
chain('LILEE', ('IDPAT', 114, 12), ('DUGAL', 80, 13)); put('BEMAN', go(FIX['DUGAL'], 353 + VAR, 20))
put('IDKOS', go(FIX['ISRIB'], 105, 21)); chain('IDKOS', ('GUMKI', 60, 14))
put('DOXET', go(FIX['BUKBU'], 318 + VAR + 180, 10)); put('ENDAB', go(FIX['DOXET'], 339 + VAR + 180, 8)); put('ASISO', go(FIX['ENDAB'], 222, 6))
S = str.split
SIDS = {
  'ASISO1': {'01R': S('ASISO ENDAB DOXET BUKBU BIXAD')},
  'BIXAD1': {'01L': S('OSOKO BUKBU BIXAD'), '19L': S('CITEE TOGIN ALBUB AMBLE DEBAY BUKBU BIXAD'), '19R': S('DAMDA TOGIN ALBUB AMBLE DEBAY BUKBU BIXAD')},
  'WACKO3': {'01R': S('ISRIB LUMDI BAABA CARSL LAWNN WACKO'), '19L': S('CITEE TOGIN IGMAS WACKO'), '19R': S('DAMDA TOGIN IGMAS WACKO')},
  'SANEG1': {'01R': S('ISRIB LUMDI MAVPI SANEG'), '19L': S('BOSVU DADAN DENIS LILEE SANEG')},
  'GUMKI1': {'01R': S('ISRIB IDKOS GUMKI'), '19L': S('BOSVU DADAN DENIS LILEE IDPAT DUGAL BEMAN IDKOS GUMKI')},
  'SCOTT3': {'01R': S('ISRIB LUMDI PIPEL NOPAS SCOTT'), '19L': S('BOSVU DADAN DENIS LILEE IDPAT DUGAL SCOTT')},
}
for a, b, want in [('DUGAL', 'SCOTT', 17), ('LUMDI', 'MAVPI', 11), ('LILEE', 'SANEG', 13)]:
    d = nm(FIX[a], FIX[b])
    if abs(d - want) > 1.5: print('check %s-%s: chart %s NM, computed %.1f' % (a, b, want, d), file=sys.stderr)
print(json.dumps({'fix': {k: [round(v[0], 5), round(v[1], 5)] for k, v in FIX.items()},
                  'stars': {n: {rw: [[l[0], int(l[1]) if len(l) > 1 else 0] for l in legs] for rw, legs in r.items()} for n, r in STARS.items()}, 'sids': SIDS}))
