#!/usr/bin/env python3
# src/airports/ymml.js from tools/ymml/template.js and the fixes, STARs and SIDs in tools/ymml/proc.json
# usage: python3 tools/ymml/procedures.py > tools/ymml/proc.json && python3 tools/ymml/make_airport.py
import json
P = json.load(open('tools/ymml/proc.json'))
s = open('tools/ymml/template.js').read()
def js(v): return json.dumps(v, separators=(', ', ': '))
fix = ',\n    '.join(', '.join(f'{k}: {js(v)}' for k, v in list(P['fix'].items())[i:i+5]) for i in range(0, len(P['fix']), 5))
# STARs: pts is the Runway 16 route (or 09's), via the chart's own route for each runway it serves
FROM = {'ARBE7A': 'N', 'BOYS8A': 'NE', 'LIZZ9A': 'NE', 'PORT7A': 'S', 'WARE8A': 'E', 'WEND1A': 'W'}
stars = []
for name, st in P['stars'].items():
    r = st['rwy']; base = r.get('16') or r.get('09')
    if name == 'PORT7A': base = [['MILLA', 11000], ['EKKAS', 9000], ['PORTS', 7000]]; r = {k: [['MILLA', 11000]] + v for k, v in r.items()}
    stars.append(f"'{name}': {{ from: '{FROM[name]}', spoken: '{st['spoken']}', hold: '{'MILLA' if name == 'PORT7A' else st['hold']}', pts: {js(base)},\n      via: {js(r)} }}")
sids = [f"{n}: {{ spoken: '{d['spoken']}', rnav: true, rwys: {js(list(d['rwy']))}, pts: {js(d['rwy'])}, top: 5000 }}" for n, d in P['sids'].items()]
s = s.replace('/*FIX*/', fix).replace('/*STARS*/', ',\n    '.join(stars)).replace('/*SIDS*/', ',\n    '.join(sids))
open('src/airports/ymml.js', 'w').write(s)
