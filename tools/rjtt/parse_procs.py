#!/usr/bin/env python3
"""The AIP Japan RJTT charts (as `pdftotext -layout` text, one file per PDF) -> procs.json: every fix with coordinates,
the RNAV STARs and SIDs from their plain-text routings, and the published holds.
usage: python3 parse_procs.py <txt dir> procs.json"""
import re, glob, json, sys, collections
TXT, OUT = sys.argv[1], sys.argv[2]
FX = r'(?:T\d[RL]\d\d|[A-Z]{2}\d{3}|[A-Z]{5}|[A-Z]{3})'
def dec(s):
    m = re.match(r'^(\d{2,3})(\d{2})(\d{2}(?:\.\d+)?)$', s); return int(m[1]) + int(m[2])/60 + float(m[3])/3600
fixes, holds, stars, sids = {}, {}, {}, {}
files = [open(f, errors='replace').read() for f in sorted(glob.glob(TXT + '/*.txt'))]
for t in files:
    for m in re.finditer(r'(?<![A-Za-z0-9])(' + FX + r')\s+(\d{6}(?:\.\d+)?)N\s*/\s*(\d{7}(?:\.\d+)?)E', t):
        fixes[m[1]] = [round(dec(m[2]), 6), round(dec(m[3]), 6)]
ALT = r'(?:\s+at\s+(or above |or below )?(FL\d+|\d+FT))?'
def pts(text):
    out = []
    for m in re.finditer(r'(?:^|,|\bto\b)\s*(?:direct )?(?:to\s*)?(' + FX + r')(?![A-Z0-9])' + ALT, text):
        a = m[3] and (int(m[3][2:])*100 if m[3].startswith('FL') else int(m[3][:-2]))
        if out and out[-1][0] == m[1]: continue
        out.append([m[1], a] if a else [m[1]])
    return out
def block(lines, i):
    s = lines[i]
    for x in lines[i+1:i+8]:
        x = ' '.join(x.split())
        if not x or re.match(r'^(From|RWY|Critical|Note|CHANGE|Civil|DME)', x) or re.search(r'DEPARTURE|ARRIVAL', x): break
        s += ' ' + x
        if s.rstrip().endswith('.'): break
    return s
ORG = {'OSHIMA': 'XAC', 'AKSEL': 'AKSEL', 'AROSA': 'AROSA', 'GODIN': 'GODIN', 'POLIX': 'POLIX', 'MESSE': 'MESSE'}
for t in files:
    L = [' '.join(x.split()) for x in t.split('\n')]
    name, fam = None, None
    for i, l in enumerate(L):
        m = re.search(r'\b(OSHIMA|AKSEL|AROSA|GODIN|POLIX|MESSE) (\d[A-Z]|[LRV]|NIGHT) ARRIVAL\b', l)
        if m: name = m[1] + m[2]
        m = re.search(r'\b([A-Z]{5}) (TWO|THREE|FOUR|FIVE|SIX|SEVEN)(?: ([ABC]))? DEPARTURE\b', l)
        if m: fam = (m[1], m[2], m[3] or 'A'); name = None
        if name and re.match(r'^From [A-Z]{3,5}\b', l) and re.match('From ' + ORG[re.sub(r'(\d[A-Z]|[LRV]|NIGHT)$', '', name)] + r'\b', l):
            s = block(L, i)
            stars.setdefault(name, pts(s[5:].split(' Note:')[0]))
            name = None
        m = re.match(r'^((?:RWY ?\d\d[LR]?|/ ?(?:RWY)? ?\d\d[LR]?)+) ?: ?Climb on HDG (\d+).{0,3} at or above (\d+)FT, (turn (?:left|right) )?(direct to\b.*)', l)
        if m and fam:
            s = block(L, i); s = s[s.index('direct to'):]
            r = {'name': fam[0], 'num': fam[1], 'ver': fam[2], 'hdg': int(m[2]), 'alt': int(m[3]), 'turn': (m[4] or '').strip().split(' ')[-1], 'pts': pts(s)}
            for rw in re.findall(r'\d\d[LR]?', m[1]): sids.setdefault('%s|%s|%s' % (fam[0], fam[2], rw), r)
    # holding tables: "Hold NAME inbound(true) ... L|R min"
    for i, l in enumerate(L):
        m = re.search(r'\bHold (' + FX + r') (?:\d{3} )?\((\d+(?:\.\d+)?)\)[^LR]*?\b([LR]) (\d{4,5})\b', l)
        if m: holds.setdefault(m[1], {'inb': float(m[2]), 'turn': m[3], 'min': int(m[4])})
missing = sorted({p[0] for r in list(stars.values()) + [s['pts'] for s in sids.values()] for p in r} - set(fixes))
json.dump({'fixes': fixes, 'stars': stars, 'sids': sids, 'holds': holds}, open(OUT, 'w'), indent=1)
print('fixes', len(fixes), 'stars', len(stars), 'sids', len(sids), 'holds', len(holds)); print('missing', missing)
print(sorted(stars)); print(sorted(sids)); print(holds)
