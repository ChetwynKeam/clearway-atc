"""Quick picture of a generated *-ground.js: edges by taxiway name, holds, stands, runways. usage: plot_ground.py ground.js out.png"""
import json, sys, matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
s = open(sys.argv[1]).read(); g = json.loads(s[s.index('= {') + 2:s.rindex('};') + 1])
N = {n[0]: (n[1], n[2]) for n in g['nodes']}; N.update({n[0]: (n[1], n[2]) for n in g['rnodes']})
fig, ax = plt.subplots(figsize=(22, 17))
for b in g['buildings']: ax.fill(*zip(*b['pts']), color='#bbb', lw=0)
for a in g['aprons']:
    pts = a['out'] if isinstance(a, dict) else a[0] if isinstance(a[0][0], list) else a
    try: ax.fill(*zip(*pts), color='#dfe9d8', lw=0)
    except Exception: pass
for r in g['runways']: ax.plot([r['a'][0], r['b'][0]], [r['a'][1], r['b'][1]], color='k', lw=7, alpha=.35); ax.text(*r['a'], r['lo'], fontsize=10); ax.text(*r['b'], r['hi'], fontsize=10)
for e in g['edges']:
    pts = [N[e[0]]] + [tuple(q) for q in e[3]] + [N[e[1]]]; ax.plot(*zip(*pts), lw=1.2, color='#c60' if e[2] != 'APRON' else '#999')
    m = pts[len(pts)//2]
    if e[2] not in ('APRON', ''): ax.text(m[0], m[1], e[2], fontsize=6, color='#036')
for k, h in g['holds'].items(): ax.plot(*N[h[0]], 'r.', ms=6); ax.text(*N[h[0]], k, fontsize=6, color='r')
for gt in g['gates']: ax.plot(*gt[2], 'b^', ms=3); ax.text(gt[2][0], gt[2][1], gt[0], fontsize=5, color='b')
for i in g['ihps']: ax.plot(*N[i[1]], 'g*', ms=7); ax.text(*N[i[1]], i[0], fontsize=6, color='g')
ax.set_aspect('equal'); fig.savefig(sys.argv[2], dpi=60, bbox_inches='tight')
