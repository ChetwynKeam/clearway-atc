#!/usr/bin/env python3
# The arrivals and departures as the route tables of the Jeppesen 30-2 and 30-3 charts print them -> tools/ltfm/proc.json
# usage: python3 tools/ltfm/procedures.py part1.pdf tools/ltfm/proc.json          (needs pymupdf)
import sys, re, json
import pymupdf

doc = pymupdf.open(sys.argv[1])
def clean(n): return n.replace('~', '0')
def restriction(s):
    """the level a fix is crossed at, in feet: the upper limit of a window, else the one level given"""
    lv = []
    for m in re.finditer(r'(FL)?(\d{3,5})([-+]?)', s or ''):
        if 'K%s' % m[2] in s and not m[1]: continue
        lv.append((int(m[2])*100 if m[1] else int(m[2]), m[3]))
    if not lv: return None
    return next((v for v, k in lv if k == '-'), lv[0][0])
def route(seg):
    out = []
    for part in seg.split(' - '):
        m = re.match(r'\s*(FM[0-9~]{3}|[A-Z]{5})\s*(\((.*?)\))?', part)
        if m: out.append([clean(m[1]), restriction(re.sub(r'K\d{3}-?;?', '', m[3] or ''))])
    return out
stars, sids, seen = {}, {}, set()
for pn in range(9, 60):
    flat = ' '.join(doc[pn].get_text().split())
    body = flat.split('CHANGES')[0] + ' ' + flat
    if 'ARRIVAL' in flat:
        names = re.findall(r'\b([A-Z]{5}) (\d[A-Z])\b', flat)
        for m in re.finditer(r'\b([A-Z]{5}) (?:\([^)]*\) )?- [^.]*?- (DIVDI|INSTA|SADIK|IMREN)(?: \([^)]*\))?\.', flat):
            pts = route(m[0].rstrip('.'))
            entry, iaf = pts[0][0], pts[-1][0]
            suf = sorted({s for n, s in names if n == entry})
            if suf: stars.setdefault('%s%s' % (entry, suf[0]), {'iaf': iaf, 'pts': pts, 'chart': pn + 1})
    else:
        names = re.findall(r'\b(MAKOL|OSMEV|ASMAP|RATVU|BARPE|IVGUS|IBLAL|TUDBU|VADEN) (\d[A-Z])\b', flat)
        climb = re.search(r'Initial climb clearance (\d+)', flat)
        for m in re.finditer(r'\((\d{3})\+\) - .*?\.(?= |$)', flat):
            pts = route(m[0])
            if not pts: continue
            end = pts[-1][0]
            for n, s in names:
                if n == end and n + s not in sids:
                    sids[n + s] = {'pts': pts, 'climb': int(climb[1]) if climb else None, 'chart': pn + 1}
json.dump({'stars': stars, 'sids': sids}, open(sys.argv[2], 'w'), indent=0)
print(len(stars), 'STARs', sorted(stars))
print(len(sids), 'SIDs', sorted(sids))
for k, v in sids.items():
    if v['climb'] is None: print('no initial climb', k)
