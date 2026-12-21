"""Keflavik (BIKF) chart data -> one JSON: waypoint coordinates, the RNAV STAR and SID coding tables (every runway) and the
parking charts' stand coordinates. Reads the text of the AIP Iceland charts (pdftotext -layout of the user's PDFs).
usage: python3 parse_charts.py <dir of the .txt files> > charts.json"""
import re, sys, json, pathlib
d = pathlib.Path(sys.argv[1])
def dms(s, hemi):
    s = s.strip(); n = len(s)
    deg_len = 3 if hemi in 'EW' else 2
    deg, mn, sc = int(s[:deg_len]), int(s[deg_len:deg_len+2]), float(s[deg_len+2:])
    v = deg + mn/60 + sc/3600
    return -v if hemi in 'SW' else v
fixes = {}
for m in re.finditer(r'^\s+([A-Z][A-Z0-9]{3,5})\s+(\d{6}(?:\.\d+)?)\s?([NS])\s+(\d{7}(?:\.\d+)?)([EW])', (d/'BIKF_4_RNAV_SID_STAR_WPT.txt').read_text(), re.M):
    fixes[m.group(1)] = [round(dms(m.group(2), m.group(3)), 6), round(dms(m.group(4), m.group(5)), 6)]
ROW = re.compile(r'^\s*(\d{3})\s+(IF|TF|CF|DF|RF|FA|VA|CA|VI|VM)\s+(\S+)\s+-\s+(.*)$')
HDR = re.compile(r'^\s*([A-Z]{5})\s?(\d[A-Z])\s*$')
def tables(f):
    out, cur = {}, None
    lines = (d/f).read_text().splitlines()
    TOK = re.compile(r'^\s+([FA]\d+[+-]?)\s*$')
    hasalt = lambda s: re.search(r'[FA]\d+', s or '')
    items = []
    for line in lines:
        h = HDR.match(line)
        if h: items.append(('H', h.group(1) + h.group(2))); continue
        r = ROW.match(line)
        if r: items.append(('R', r)); continue
        k = TOK.match(line)
        if k: items.append(('T', k.group(1)))
    for n, (kind, v) in enumerate(items):
        if kind == 'H': cur = v; out[cur] = []; continue
        if kind != 'R' or not cur: continue
        r = v
        rest = r.group(4).replace('( ', '(')
        crs = re.match(r'(\d{3}) \((\d{3}\.\d)\)', rest)
        nums = re.sub(r'^\d{3} \(\d{3}\.\d\)\s*', '', rest)
        m = re.match(r'([+-]\d+\.\d)\s*(\d+\.\d)?\s*(?:([LR])\s+)?(.*?)\s*(?:RNAV|$)', nums)
        leg = dict(pd=r.group(2), wp=r.group(3), mag=int(crs.group(1)) if crs else None, tru=float(crs.group(2)) if crs else None)
        res_ = m.group(4).strip() if m else ''
        if m: leg.update(dist=float(m.group(2)) if m.group(2) else None, turn=m.group(3))
        # a window (F130- over F100+) is printed on the lines above and below the row when the row has no altitude of its own
        toks = [res_] if hasalt(res_) else []
        if not hasalt(res_) and r.group(2) != 'IF':
            if n > 0 and items[n-1][0] == 'T': toks.insert(0, items[n-1][1]); items[n-1] = ('X', None)
            if n + 1 < len(items) and items[n+1][0] == 'T': toks.append(items[n+1][1]); items[n+1] = ('X', None)
            sp = re.search(r'-\d{3}\b', res_)
            if sp: toks.append(sp.group(0))
        else: sp = None
        leg['res'] = ' '.join(toks) if toks else res_
        out[cur].append(leg)
    return out
res = {'fixes': fixes, 'star': {}, 'sid': {}}
for rw in ('01', '10', '19', '28'):
    res['star'][rw] = tables(f'BIKF_5_RNAV_STAR_RWY_{rw}_Coding_tables.txt')
for rw, f in (('01', 'BIKF_7_RNAV_SID_RWY_01_Coding_tables.txt'), ('10', 'BIKF_7_RNAV_SID_RWY_10_Coding_table.txt'), ('28', 'BIKF_7_RNAV_SID_RWY_28_Coding_tables.txt')):
    res['sid'][rw] = tables(f)
# stands: "63. 635935.20N 0223802.92W" style lists on the two parking charts
stands = {}
for f in ('BIKF_2_PARKING_TERM_APRON.txt', 'BIKF_2_PARKING_EAST_APRON.txt'):
    for m in re.finditer(r'(?<![\d.])(\d{1,3}[LR]?)\.?\s+(\d{6}\.\d{2})N\s+(\d{7}\.\d{2})W', (d/f).read_text()):
        stands[m.group(1)] = [round(dms(m.group(2), 'N'), 6), round(dms(m.group(3), 'W'), 6)]
res['stands'] = stands
json.dump(res, sys.stdout, indent=0)
print(f"fixes {len(fixes)}; STAR {{{', '.join(rw + ':' + str(len(v)) for rw, v in res['star'].items())}}}; SID {{{', '.join(rw + ':' + str(len(v)) for rw, v in res['sid'].items())}}}; stands {len(stands)}", file=sys.stderr)
