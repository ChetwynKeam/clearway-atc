#!/usr/bin/env python3
# src/airports/ybbn.js from tools/ybbn/template.js and the fixes, STARs and SIDs in tools/ybbn/proc.json
# usage: python3 tools/ybbn/procedures.py > tools/ybbn/proc.json && python3 tools/ybbn/make_airport.py
import json
P = json.load(open('tools/ybbn/proc.json'))
s = open('tools/ybbn/template.js').read()
def js(v): return json.dumps(v, separators=(', ', ': '))
items = [f'{k}: {js(v)}' for k, v in P['fix'].items()]
fix = ',\n    '.join(', '.join(items[i:i+5]) for i in range(0, len(items), 5))
def pts(legs): return '[' + ', '.join(f"['{f}', {a}]" if a else f"['{f}']" for f, a in legs) + ']'
stars = ',\n    '.join(n + ': {\n      ' + ',\n      '.join(f"'{rw}': {pts(l)}" for rw, l in r.items()) + ' }' for n, r in P['stars'].items())
NAMES = {'ASISO1': 'Asiso One', 'BIXAD1': 'Bixad One', 'WACKO3': 'Wacko Three', 'SANEG1': 'Saneg One', 'GUMKI1': 'Gumki One', 'SCOTT3': 'Scott Three'}
sids = ''.join(f"{n}: {{ spoken: '{NAMES[n]}', rnav: true, top: 6000, via: {js(v)} }},\n    " for n, v in P['sids'].items())
s = s.replace('/*FIX*/', fix).replace('/*STARS*/', stars).replace('/*SIDS*/\n    ', sids)
open('src/airports/ybbn.js', 'w').write(s)
