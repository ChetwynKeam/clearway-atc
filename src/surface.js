// ═════════════════════════ the real ground: surfaces from aerial photos (Zurich first) ═════════════════════════
// An airport with a SURFACE block (made by tools/surface/) shows its own concrete, asphalt, repairs, rubber, stains and
// mown grass, taken from aerial surveys with the aircraft, vehicles and paint cleaned off; the game paints its own lines
// on top. Tiles of 1024 px at 0.5, 1, 2 and 4 m a pixel, e0/n1: the north-west corner in metres from the map origin.
// Until they load, or where they cannot, the airport paints its plain pavement as before.
const SURF = { t: new Map(), n: 0, grain: null };
const SURF_URL = typeof SURFACE !== 'undefined' ? (/clearway-atc|localhost|127\.0\.0\.1/.test(location.hostname) ? 'surface/' : `https://www.clearway-atc.co.uk/${AIRPORT.toLowerCase()}/surface/`) : '';
const SURF_HAS = typeof SURFACE !== 'undefined' ? SURFACE.levels.map(l => new Set(l.split(' '))) : [];
function surfTile(z, i, j){
  const k = `${z}_${i}_${j}`; let t = SURF.t.get(k);
  if (!t) { t = { ok: false, img: new Image() }; SURF.t.set(k, t);
    t.img.onload = () => { t.ok = true; SURF.n++; if (typeof curRoute === 'undefined' || curRoute !== 'sim') tilesForPreviews(); };
    t.img.src = SURF_URL + k + '.webp'; }
  t.use = ++TILE.use; return t;
}
// the most detailed tiles are let go when many have been seen, so a phone's memory is not filled by panning about
function surfTrim(){ const big = [...SURF.t.entries()].filter(([k, t]) => t.ok && +k[0] < 3); if (big.length <= 40) return;
  big.sort((a, b) => a[1].use - b[1].use).slice(0, big.length - 30).forEach(([k]) => SURF.t.delete(k)); }
// changes whenever a tile arrives, so the cached ground layer is painted again with it
const surfaceKey = () => SURF.n;
const surfaceReady = () => { if (!SURF_HAS.length || !mapImagery()) return false; let ok = true; for (const k of SURF_HAS[3]) if (!surfTile(3, ...k.split('_')).ok) ok = false; return ok; };
// paints the ground; false when there is none to show (the caller then paints plain pavement)
function drawSurface(){
  if (!surfaceReady()) return false;
  const mpx = V.scale/1852, want = 1/(mpx*DPR), S0 = SURFACE, T = S0.size;
  const z = clamp(Math.round(Math.log2(want/S0.res) - 0.2), 0, 3);
  const at = (e, n) => [sx(e*M2NM), sy(n*M2NM)], [ox, oy] = at(S0.e0, S0.n1);
  cx.save(); cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high';
  const level = q => { const s = S0.res*2**q*T*mpx, out = [];
    for (let i = Math.max(0, Math.floor(-ox/s)); i*s + ox < W; i++) { if (i > 32) break;
      for (let j = Math.max(0, Math.floor(-oy/s)); j*s + oy < H; j++) { if (j > 32) break; if (SURF_HAS[q].has(`${i}_${j}`)) out.push([i, j, s]); } }
    return out; };
  // coarse first; the finer level covers it as its tiles arrive. Tiles meet on whole device pixels: no seams
  const snap = v => Math.round(v*DPR)/DPR;
  const paint = (q, i, j, s) => { const t = surfTile(q, i, j); if (!t.ok) return;
    const x = snap(ox + i*s), y = snap(oy + j*s), x1 = snap(ox + (i+1)*s), y1 = snap(oy + (j+1)*s); cx.drawImage(t.img, x, y, x1 - x, y1 - y); };
  const fine = level(z), full = fine.every(([i, j]) => surfTile(z, i, j).ok);
  if (z < 3 && !full) for (const [i, j, s] of level(3)) paint(3, i, j, s);
  for (const [i, j, s] of fine) paint(z, i, j, s);
  if (cx === GLAYER.cx) {   // on its own layer: these touch only the ground just painted
    cx.globalCompositeOperation = 'source-atop';
    if (mpx > 1.2) {        // closer than the photo's own detail: the grain of the surface
      if (!SURF.grain) { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), d = g.createImageData(256, 256);
        for (let k = 0; k < d.data.length; k += 4) { const v = Math.random() - 0.5; d.data[k] = d.data[k+1] = d.data[k+2] = v > 0 ? 255 : 0; d.data[k+3] = Math.abs(v)*70; } g.putImageData(d, 0, 0); SURF.grain = c; }
      const p = cx.createPattern(SURF.grain, 'repeat'), o = at(0, 0); p.setTransform(new DOMMatrix().translate(o[0], o[1]).scale(0.18*mpx));
      cx.globalAlpha = clamp((mpx - 1.2)/1.5, 0, 1); cx.fillStyle = p; cx.fillRect(0, 0, W, H); cx.globalAlpha = 1; }
    if (C.name === 'dark') { cx.fillStyle = 'rgba(5,13,20,.66)'; cx.fillRect(0, 0, W, H); }
  }
  cx.restore(); surfTrim();
  return true;
}
if (SURF_HAS.length) MAP_SRC.street.credit += ` · ${SURFACE.credit}`;
