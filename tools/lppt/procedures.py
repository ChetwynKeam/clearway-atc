"""Lisbon (LPPT): every RNAV STAR and SID in the AIP's coding tables (AD 2.24, AIRAC 26 NOV 2026) -> tools/lppt/procedures.json: the fixes
(latitude, longitude) and, for each procedure, its waypoints with the level and speed the table gives (F080 = flight level 80; + at or above,
- at or below, @ at).  usage: python3 tools/lppt/procedures.py <folder with the AIP's graphics> tools/lppt/procedures.json"""
import glob, json, math, os, re, sys
import pymupdf
FIX, PROC = {}, {}
dms = lambda s: (lambda m: round((int(m[1]) + int(m[2])/60 + float(m[3])/3600)*(-1 if m[4] in 'SW' else 1), 5))(re.match(r'(\d{2,3})(\d\d)(\d\d(?:\.\d+)?)([NSEW])', s))
for f in sorted(glob.glob(sys.argv[1] + '/LP_AD_2_LPPT_S*_RNAV_RWY*_20261126.pdf')):
    m = re.search(r'(STAR|SID)_RNAV_RWY(\d\d)_([A-Z]+)_(\d[A-Z])', f); W = []
    for p in pymupdf.open(f): W += [(w[1] + p.number*2000, w[0], w[4]) for w in p.get_text('words')]
    lat = sorted((y, t) for y, x, t in W if re.fullmatch(r'\d{6}\.\d+N', t)); lon = sorted((y, t) for y, x, t in W if re.fullmatch(r'\d{7}\.\d+W', t))
    rows = []
    for (ya, a), (yo, o) in zip(lat, lon):
        mid = (ya + yo)/2; near = lambda d: sorted((x, t) for y, x, t in W if abs(y - mid) < d)
        r = near(9); name = next((t for x, t in r if re.fullmatch(r'[A-Z]{5}|PT\d{3}|[A-Z]{3}', t) and t not in ('RNAV', 'LISBOA')), None)
        txt = ' '.join(t for x, t in r); FIX[name] = [dms(a), dms(o)]
        lv = re.search(r'([-+@]) ?(FL\d{3}|\d{4}(?= ?ft))', txt); sp = re.search(r'([-@]?)(\d{3}) ?kt', txt)
        rows.append([name, lv and lv[1] + lv[2].replace('FL', 'F'), sp and int(sp[2])])
    PROC.setdefault(m[1] + m[2], {})[f'{m[3]} {m[4]}'] = rows
json.dump({'fix': dict(sorted(FIX.items())), 'proc': PROC}, open(sys.argv[2], 'w'), indent=0)
for k, v in PROC.items():
    print('==', k)
    for n, r in v.items(): print(n, ' '.join(f'{a}{"/" + l if l else ""}{"/" + str(s) if s else ""}' for a, l, s in r))
