// ═════════════════════════ the real ground: surfaces from aerial photos (Zurich first) ═════════════════════════
// An airport with a SURFACE block (made by tools/surface/) shows its own concrete, asphalt, repairs, rubber, stains and
// grass, taken from aerial surveys with the aircraft, vehicles and paint cleaned off, and the country round it as
// photographed; the game paints its own lines on top. The photo and the street map are never on screen together: while the
// whole view lies inside the photo it is all photo, and zoomed or panned out past it, it is all street map.
// SURFACE.levels, finest first: res metres a pixel, e0/n1 the north-west corner and w/h the size in metres, tiles 'i_j ...'.
const SURF = { t: new Map(), n: 0, grain: null };
// SURFACE.more: other airports on the same page (Belfast City beside Aldergrove), each { dir, levels } with its own photo; the one
// whose photo holds the middle of the view is in use
const SURF_ALL = typeof SURFACE !== 'undefined' ? [{ dir: AIRPORT.toLowerCase(), levels: SURFACE.levels }, ...(SURFACE.more || [])].map(a => ({ dir: a.dir, lv: a.levels.map(l => ({ ...l, has: new Set(l.tiles.split(' ')) })) })) : [];
let SURF_AT = SURF_ALL[0], SURF_LV = SURF_AT ? SURF_AT.lv : [];
// the tiles are in their own repository, clearway-ground, which Cloudflare publishes at every push; to look at new ones before
// that, serve its public folder and set localStorage.surfaceUrl on a local copy of the game
const SURF_URL = SURF_LV.length ? ((/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && localStorage.getItem('surfaceUrl')) || 'https://clearway-ground.chetwynkeam.workers.dev/') : '';
let SURF_LAST = SURF_LV.length - 1;
function surfPick(){
  const e = V.cx/M2NM, n = V.cy/M2NM, a = SURF_ALL.find(a => { const l = a.lv[a.lv.length - 1]; return e >= l.e0 && e <= l.e0 + l.w && n <= l.n1 && n >= l.n1 - l.h; });
  if (a && a !== SURF_AT) { SURF_AT = a; SURF_LV = a.lv; SURF_LAST = a.lv.length - 1; }
}
function surfTile(z, i, j){
  const k = `${SURF_AT.dir}/${z}_${i}_${j}`; let t = SURF.t.get(k);
  if (!t) { t = { ok: false, far: z >= SURF_LAST, img: new Image() }; SURF.t.set(k, t);
    t.img.onload = () => { t.ok = true; SURF.n++; if (typeof curRoute === 'undefined' || curRoute !== 'sim') tilesForPreviews(); };
    t.img.src = `${SURF_URL}${SURF_AT.dir}/surface/${z}_${i}_${j}.webp`; }
  t.use = ++TILE.use; return t;
}
// the most detailed tiles are let go when many have been seen, so a phone's memory is not filled by panning about
function surfTrim(){ const big = [...SURF.t.entries()].filter(([, t]) => t.ok && !t.far); if (big.length <= 48) return;
  big.sort((a, b) => a[1].use - b[1].use).slice(0, big.length - 36).forEach(([k]) => SURF.t.delete(k)); }
const surfX = e => sx(e*M2NM), surfY = n => sy(n*M2NM);
const surfHolds = l => surfX(l.e0) <= 0 && surfY(l.n1) <= 0 && surfX(l.e0 + l.w) >= W && surfY(l.n1 - l.h) >= H;
// true while the whole view is inside the photo and its coarsest level has loaded
function surfaceOn(){
  if (SURF_ALL.length > 1) surfPick();
  if (!SURF_LV.length || V.scale <= 70 || !mapImagery() || !surfHolds(SURF_LV[SURF_LAST])) return false;
  let ok = true; for (const k of SURF_LV[SURF_LAST].has) if (!surfTile(SURF_LAST, ...k.split('_')).ok) ok = false; return ok;
}
const surfaceKey = () => surfaceOn() + '/' + SURF.n;   // changes as tiles arrive, so the cached ground layer is painted again
// paints the ground; false when there is none to show (the caller then paints plain pavement on the street map)
function drawSurface(){
  if (!surfaceOn()) return false;
  const mpx = V.scale/1852, want = 1/(mpx*DPR), T = SURFACE.size, snap = v => Math.round(v*DPR)/DPR;
  let z = 0; while (z < SURF_LAST && SURF_LV[z + 1].res <= want*1.15) z++;
  // from the level wanted to coarser ones until the view is covered, then painted coarsest first; tiles meet on whole
  // device pixels, so there are no seams
  const jobs = [];
  for (let q = z; q <= SURF_LAST; q++) {
    const l = SURF_LV[q], s = l.res*T*mpx, ox = surfX(l.e0), oy = surfY(l.n1), here = []; let full = surfHolds(l);
    for (let i = Math.max(0, Math.floor(-ox/s)); i*s + ox < W && i*T*l.res < l.w; i++) for (let j = Math.max(0, Math.floor(-oy/s)); j*s + oy < H && j*T*l.res < l.h; j++) {
      const t = l.has.has(`${i}_${j}`) && surfTile(q, i, j); if (!t || !t.ok) { full = false; continue; }
      const x = snap(ox + i*s), y = snap(oy + j*s); here.push([t.img, x, y, snap(ox + (i+1)*s) - x, snap(oy + (j+1)*s) - y]); }
    jobs.unshift(here); if (full) break;
  }
  cx.save(); cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high';
  for (const here of jobs) for (const a of here) cx.drawImage(...a);
  if (mpx > 1.2) {        // closer than the photo's own detail: the grain of the surface
    if (!SURF.grain) { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), d = g.createImageData(256, 256);
      for (let k = 0; k < d.data.length; k += 4) { const v = Math.random() - 0.5; d.data[k] = d.data[k+1] = d.data[k+2] = v > 0 ? 255 : 0; d.data[k+3] = Math.abs(v)*70; } g.putImageData(d, 0, 0); SURF.grain = c; }
    const p = cx.createPattern(SURF.grain, 'repeat'); p.setTransform(new DOMMatrix().translate(sx(0), sy(0)).scale(0.18*mpx));
    cx.globalAlpha = clamp((mpx - 1.2)/1.5, 0, 1); cx.fillStyle = p; cx.fillRect(0, 0, W, H); cx.globalAlpha = 1; }
  if (C.name === 'dark') { cx.fillStyle = 'rgba(5,13,20,.66)'; cx.fillRect(0, 0, W, H); }
  cx.restore(); surfTrim();
  return true;
}
// under the photo the street map is neither drawn nor fetched, and the credit names what is on screen
if (SURF_LV.length) {
  const map = drawImagery; drawImagery = function(){ if (!surfaceOn()) map(); };
  const credit = drawImageryCredit; drawImageryCredit = function(){ const S0 = MAP_SRC[MAP_LAYER], c = S0.credit; if (surfaceOn()) S0.credit = `${SURFACE.credit} · Layout © OpenStreetMap contributors`; credit(); S0.credit = c; };
}
