#!/usr/bin/env python3
"""Keflavik (BIKF) weather climatology for the "Typical" weather: src/airports/bikf-wx.js.

Real METARs come from the Iowa Environmental Mesonet archive (IS__ASOS network, station BIKF): run with `--iem` once
mesonet.agron.iastate.edu is reachable, the same way tools/ekch/wxclim.py does. This build could not reach it, so the
default is a SYNTHETIC climatology: 120 METAR-shaped reports a month drawn from Keflavik's published climate (mean
temperature, the wind rose with its prevailing easterly and south-easterly in winter and the north-easterly in summer, the
gusty 15-20 kt mean wind, the share of precipitation, snow in the cold months, fog and low cloud). It is marked as
synthetic in the file and should be replaced by the real archive when it can be fetched.
usage: python3 tools/bikf/wxclim.py [--iem]
"""
import json, pathlib, random, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
# month: (mean temp C, temp sd, mean wind kt, share precipitation, share of that as snow/sleet, share low cloud/fog days, mean QNH)
CL = [(0.3, 3.0, 17, .32, .60, .16, 1006), (0.7, 3.0, 16, .30, .60, .15, 1007), (1.5, 3.0, 15, .28, .55, .15, 1008), (3.5, 2.8, 14, .27, .25, .16, 1010),
      (6.5, 2.6, 13, .25, .05, .18, 1012), (9.0, 2.4, 12, .25, 0, .20, 1012), (11.0, 2.2, 11, .25, 0, .22, 1011), (10.8, 2.2, 11, .27, 0, .21, 1010),
      (8.3, 2.5, 12, .28, 0, .18, 1007), (5.0, 2.8, 14, .33, .10, .16, 1005), (2.3, 3.0, 15, .33, .35, .15, 1006), (0.6, 3.0, 17, .34, .55, .15, 1005)]
# wind direction rose by season: (direction, weight)
ROSE = {'w': [(90, 14), (110, 14), (130, 12), (150, 10), (170, 8), (190, 7), (220, 7), (250, 8), (280, 6), (310, 5), (340, 4), (10, 5), (40, 6), (70, 8)],
        's': [(40, 12), (70, 12), (90, 10), (110, 8), (150, 7), (190, 8), (220, 9), (250, 10), (280, 7), (310, 5), (340, 5), (10, 7)]}
def one(mo, rnd):
    t, sd, w, pr, sn, lo, q = CL[mo]
    temp = round(rnd.gauss(t, sd)); dew = temp - rnd.choice([0, 1, 1, 2, 2, 3, 4, 5, 6])
    spd = max(2, round(rnd.gammavariate(3.2, w/3.2))); spd = min(spd, 34)
    rose = ROSE['w' if mo in (9, 10, 11, 0, 1, 2) else 's']; d = rnd.choices([a for a, b in rose], [b for a, b in rose])[0] + rnd.choice([-10, 0, 10])
    d = round(d % 360, -1) or 360
    gust = f'G{spd + rnd.randint(8, 16)}' if spd >= 14 and rnd.random() < .55 else ''
    wind = 'VRB03KT' if spd <= 3 else f'{int(d):03d}{spd:02d}{gust}KT'
    vis, wx, cloud = 9999, '', []
    if rnd.random() < pr:
        snow = temp <= 1 and rnd.random() < max(sn, .15 if temp <= 0 else 0) or (temp <= 0)
        if snow: wx = rnd.choice(['-SN', '-SN', 'SN', '-SHSN', 'SHSN', '+SN', 'BLSN']) if mo in (9, 10, 11, 0, 1, 2, 3) else '-SHSN'
        else: wx = rnd.choice(['-RA', 'RA', '-RA', '-SHRA', 'SHRA', '-DZ', '+RA', 'RA'])
        vis = {'-': rnd.choice([6000, 8000, 9999]), '+': rnd.choice([1200, 2000, 3000])}.get(wx[0], rnd.choice([3000, 5000, 7000])) if wx[0] in '-+' else rnd.choice([3000, 5000, 7000])
        if 'BLSN' in wx: vis = rnd.choice([1000, 2000])
        cloud = [rnd.choice(['BKN', 'OVC']) + f'{rnd.choice([6, 8, 10, 14, 20, 25]):03d}']
    elif rnd.random() < lo:
        if temp - dew <= 1 and rnd.random() < .45: vis = rnd.choice([300, 500, 800, 1500, 3000]); wx = 'FG' if vis < 1000 else 'BR'; cloud = [rnd.choice(['OVC002', 'OVC003', 'VV002'])]; 
        else: cloud = [rnd.choice(['SCT', 'BKN', 'OVC']) + f'{rnd.choice([4, 6, 8, 10, 12, 15]):03d}']
    else:
        r = rnd.random(); cloud = [] if r < .12 else [f'FEW{rnd.choice([20, 30, 40, 60]):03d}'] if r < .35 else [f'SCT{rnd.choice([25, 35, 45]):03d}'] if r < .6 else [f'BKN{rnd.choice([30, 40, 60, 80]):03d}', ] if r < .85 else [f'OVC{rnd.choice([35, 50, 70]):03d}']
        if rnd.random() < .4: cloud.insert(0, f'FEW{rnd.choice([8, 12, 15, 20]):03d}')
    if wx == 'FG': dew = temp
    qnh = round(rnd.gauss(q, 11))
    qnh = max(960, min(1045, qnh))
    tf = lambda v: ('M' if v < 0 else '') + f'{abs(v):02d}'
    vs = f'{vis:04d}' if vis < 9999 else '9999'
    if not cloud and not wx and vis == 9999: cs = 'CAVOK'; vs = ''
    else: cs = ' '.join(cloud)
    parts = [f'{rnd.randint(6, 21):02d}{rnd.choice([20, 50]):02d}Z', wind, vs, wx, cs, f'{tf(temp)}/{tf(min(dew, temp))}', f'Q{qnh:04d}']
    return ' '.join(p for p in parts if p)
def main():
    rnd = random.Random(11)
    months = []
    for mo in range(12):
        L = []
        for _ in range(120):
            day = rnd.randint(1, 28); m = one(mo, rnd); L.append(f'{day:02d}' + m)
        months.append(L)
    js = ('// Keflavik (BIKF) weather climatology: SYNTHETIC, 120 METAR-shaped reports for each month drawn from the published climate of\n'
          '// Keflavik (mean temperature, wind rose, share of precipitation and snow, low cloud and fog): the Iowa Environmental Mesonet\n'
          '// archive was not reachable when this was built. Replace with the real archive by running tools/bikf/wxclim.py --iem when it is.\n'
          '// The "Typical Keflavik" weather picks one for the session\'s month. Generated by tools/bikf/wxclim.py.\n'
          'const BIKF_WXCLIM = ' + json.dumps({'src': 'synthetic Keflavik climatology (not real METARs)', 'n': 1440, 'm': months}, separators=(',', ':')) + ';\n')
    (ROOT / 'src' / 'airports' / 'bikf-wx.js').write_text(js); print(len(js), 'bytes')
if __name__ == '__main__':
    if '--iem' in sys.argv: raise SystemExit('IEM fetch: adapt tools/ekch/wxclim.py (station BIKF, network IS__ASOS) once the host is reachable')
    main()
