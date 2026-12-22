// ═════════════════════════ taxiways: the pop-out taxiway map ═════════════════════════
// A plain map of the taxiways beside a list of them. Click a taxiway (on the map or in the list) to make it one-way one
// way, then the other, then closed, then two-way again (gflow.js). In its own window; over the page on a phone or if pop-ups are blocked.
const FM = { win: null, box: null, hover: null, k: 0, x: 0, y: 0 };
{ const st = document.createElement('style'); st.textContent = `
.fm{display:flex;flex-direction:column;height:100%;background:#0f171c;color:#dfe8ec;font:13px/1.4 system-ui,sans-serif}
.fm-top{display:flex;gap:10px;align-items:center;padding:8px 12px;border-bottom:1px solid #26333b}
.fm-top p{margin:0;flex:1;color:#93a6ae}
.fm button,.fm select{font:inherit;color:inherit;background:#1b272e;border:1px solid #33454f;border-radius:6px;padding:4px 9px;cursor:pointer}
.fm-warn{padding:6px 12px;background:#4a1d20;color:#ffd6d8}
.fm-main{display:flex;flex:1;min-height:0}
.fm-main canvas{flex:1;min-width:0;min-height:0;touch-action:none;cursor:grab}
.fm-list{width:230px;overflow:auto;border-left:1px solid #26333b;padding:6px 10px}
.fm-row{display:flex;align-items:center;gap:8px;padding:3px 0}
.fm-row b{flex:1}
.fm-row.on b,.fm-row.hv b{color:#6fc0ff}
.fm-row.shut b{color:#ff7a7e}
.fm-over{position:fixed;inset:0;z-index:60}
@media (max-width:700px){.fm-main{flex-direction:column}.fm-list{width:auto;height:40%;border-left:0;border-top:1px solid #26333b}}`;
  document.head.appendChild(st); }
const fmDoc = () => FM.box && FM.box.ownerDocument;
// what a click steps through: two-way → the first direction → the other → closed → two-way
const FM_NAME = v => v === 'X' ? 'Closed' : v ? GF_NAME[v] : 'Two-way';
const fmOpts = T => T.axis === 'EW' ? ['E', 'W'] : ['N', 'S'];
function fmCycle(tw){ const T = gfTaxiways().get(tw); if (!T) return; const o = ['', ...fmOpts(T), 'X']; gfSet(tw, o[(o.indexOf(GFLOW.set[tw] || '') + 1) % o.length]); fmList(); fmDraw(); }
function fmList(){
  if (!FM.box) return;
  const el = FM.box.querySelector('.fm-list'), top = el.scrollTop;
  el.innerHTML = [...gfTaxiways()].map(([tw, T]) => { const d = GFLOW.set[tw] || '';
    return `<div class="fm-row${d === 'X' ? ' shut' : d ? ' on' : ''}" data-tw="${esc(tw)}"><b>${esc(tw)}</b><select aria-label="Direction of ${esc(tw)}">${['', ...fmOpts(T), 'X'].map(v => `<option value="${v}"${v === d ? ' selected' : ''}>${FM_NAME(v)}</option>`).join('')}</select></div>`; }).join('');
  el.scrollTop = top;
  // what a closure cuts off: stands with no way left to the departure runway in use
  const rw = depRw(), hs = Object.keys(HOLDS).filter(k => HOLDS[k].end === rw && HOLDS[k].node), W = FM.box.querySelector('.fm-warn');
  const cut = Object.values(GFLOW.set).includes('X') && hs.length ? STANDS.filter(s => s.node && !hs.some(k => route(s.node, HOLDS[k].node))) : [];
  W.hidden = !cut.length;
  W.textContent = cut.length ? `${cut.length} stand${cut.length === 1 ? ' has' : 's have'} no way to runway ${rw} with these closures: ${cut.slice(0, 12).map(s => s.id).join(', ')}${cut.length > 12 ? '…' : ''}` : '';
}
// the whole field in the canvas (FM.k 0: not yet fitted)
function fmFit(W, H){
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const e of GE) for (const id of [e.a, e.b]) { const [x, y] = GN[id].p; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  FM.k = 0.92*Math.min(W/((x1 - x0) || 1), H/((y1 - y0) || 1)); FM.x = (x0 + x1)/2; FM.y = (y0 + y1)/2;
}
function fmDraw(){
  if (!FM.box) return;
  const cv2 = FM.box.querySelector('canvas'), W = cv2.clientWidth, H = cv2.clientHeight, dpr = cv2.ownerDocument.defaultView.devicePixelRatio || 1; if (!W || !H) return;
  cv2.width = W*dpr; cv2.height = H*dpr;
  const g = cv2.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!FM.k) fmFit(W, H);
  const P = p => [W/2 + (p[0] - FM.x)*FM.k, H/2 - (p[1] - FM.y)*FM.k], line = (a, b) => { g.beginPath(); g.moveTo(...P(a)); g.lineTo(...P(b)); g.stroke(); };
  g.lineCap = 'round';
  g.strokeStyle = '#46545c'; g.lineWidth = Math.max(5, FM.k*45/1852); for (const R of RWYS) line(R.rm(0, 0), R.rm(R.len, 0));
  for (const e of GE) { if (e.a[0] === 'R' || e.b[0] === 'R') continue; const d = e.uf || e.ow, hv = FM.hover === e.tw;
    g.strokeStyle = e.tw === 'APRON' ? '#38464e' : hv ? '#ffd75e' : e.shut ? '#e5484d' : d ? '#3f9fe8' : '#9fb0b8'; g.lineWidth = hv ? 4 : d || e.shut ? 3 : 1.6; g.setLineDash(e.shut ? [5, 5] : []); line(GN[e.a].p, GN[e.b].p); }
  g.setLineDash([]);
  // arrows, one every 70 px or so along each one-way taxiway
  g.strokeStyle = '#fff'; g.lineWidth = 1.6;
  const put = [];
  for (const e of GE) { if (!e.uf && !e.ow) continue; const u = e.ow || e.uf, A = P(GN[u > 0 ? e.a : e.b].p), B = P(GN[u > 0 ? e.b : e.a].p), X = (A[0] + B[0])/2, Y = (A[1] + B[1])/2;
    if (Math.hypot(B[0] - A[0], B[1] - A[1]) < 3 || put.some(q => Math.hypot(q[0] - X, q[1] - Y) < 26)) continue; put.push([X, Y]);
    const h = Math.atan2(B[1] - A[1], B[0] - A[0]); g.beginPath(); g.moveTo(X - 7*Math.cos(h - 0.6), Y - 7*Math.sin(h - 0.6)); g.lineTo(X, Y); g.lineTo(X - 7*Math.cos(h + 0.6), Y - 7*Math.sin(h + 0.6)); g.stroke(); }
  // names, at the middle of each piece's longest stretch
  g.font = '600 11px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const boxes = [];
  for (const [tw, T] of gfTaxiways()) for (const part of T.parts) {
    const e = part.reduce((x, y) => y.len > x.len ? y : x);
    const A = GN[e.a].p, B = GN[e.b].p, [X, Y] = P([(A[0] + B[0])/2, (A[1] + B[1])/2]), w = g.measureText(tw).width + 8;
    if (FM.hover !== tw && boxes.some(q => Math.abs(q[0] - X) < (q[2] + w)/2 && Math.abs(q[1] - Y) < 15)) continue; boxes.push([X, Y, w]);
    g.fillStyle = FM.hover === tw ? '#ffd75e' : GFLOW.set[tw] === 'X' ? '#e5484d' : GFLOW.set[tw] ? '#3f9fe8' : '#f2c400'; g.fillRect(X - w/2, Y - 7, w, 14); g.fillStyle = '#111'; g.fillText(tw, X, Y + 0.5); }
}
// the taxiway under the pointer (within 8 px), or null
function fmAt(cv2, mx, my){
  const x = FM.x + (mx - cv2.clientWidth/2)/FM.k, y = FM.y - (my - cv2.clientHeight/2)/FM.k, T = gfTaxiways(); let best = null, bd = 8/FM.k;
  for (const e of GE) { if (!T.has(e.tw)) continue; const a = GN[e.a].p, b = GN[e.b].p, dx = b[0] - a[0], dy = b[1] - a[1], f = Math.max(0, Math.min(1, ((x - a[0])*dx + (y - a[1])*dy)/(dx*dx + dy*dy || 1))), d = Math.hypot(a[0] + dx*f - x, a[1] + dy*f - y); if (d < bd) { bd = d; best = e.tw; } }
  return best;
}
function fmBuild(doc){
  const d = doc.createElement('div'); d.className = 'fm';
  d.innerHTML = `<div class="fm-top"><b>${esc(APT.icao)} taxiways</b><p>Click a taxiway to change it: one way, the other way, closed, then two-way again. Scroll to zoom, drag to move.</p><button type="button" data-fm="clear">All open, two-way</button><button type="button" data-fm="fit">Fit</button><button type="button" data-fm="x">Close</button></div><div class="fm-warn" role="alert" hidden></div><div class="fm-main"><canvas aria-label="Taxiway map"></canvas><div class="fm-list"></div></div>`;
  const cv2 = d.querySelector('canvas'), list = d.querySelector('.fm-list'), at = e => { const r = cv2.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const hover = tw => { if (FM.hover !== tw) { FM.hover = tw; list.querySelectorAll('.fm-row').forEach(r => r.classList.toggle('hv', r.dataset.tw === tw)); fmDraw(); } };
  let drag = null;
  cv2.onpointerdown = e => { drag = { x: e.clientX, y: e.clientY, cx: FM.x, cy: FM.y, moved: false }; try { cv2.setPointerCapture(e.pointerId); } catch (_) {} };
  cv2.onpointermove = e => { if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) > 4) drag.moved = true; if (drag.moved) { FM.x = drag.cx - dx/FM.k; FM.y = drag.cy + dy/FM.k; fmDraw(); } } else hover(fmAt(cv2, ...at(e))); };
  cv2.onpointerup = e => { const moved = drag && drag.moved; drag = null; if (!moved) { const tw = fmAt(cv2, ...at(e)); if (tw) fmCycle(tw); } };
  cv2.onpointercancel = () => { drag = null; };
  cv2.addEventListener('wheel', e => { e.preventDefault(); const [mx, my] = at(e), wx = mx - cv2.clientWidth/2, wy = my - cv2.clientHeight/2, k = FM.k*Math.exp(-e.deltaY*0.0015);
    FM.x += wx/FM.k - wx/k; FM.y -= wy/FM.k - wy/k; FM.k = k; fmDraw(); }, { passive: false });
  list.onchange = e => { const r = e.target.closest('.fm-row'); if (r) { gfSet(r.dataset.tw, e.target.value); fmList(); fmDraw(); } };
  list.onmouseover = e => { const r = e.target.closest('.fm-row'); if (r) hover(r.dataset.tw); };
  d.querySelector('[data-fm="clear"]').onclick = () => { gfClear(); fmList(); fmDraw(); };
  d.querySelector('[data-fm="fit"]').onclick = () => { FM.k = 0; fmDraw(); };
  d.querySelector('[data-fm="x"]').onclick = () => fmClose();
  return d;
}
function fmClose(){ const w = FM.win; if (FM.box) FM.box.remove(); FM.box = null; FM.win = null; if (w && !w.closed) w.close(); }
function fmOpen(){
  if (FM.win && !FM.win.closed) { FM.win.focus(); return; }
  fmClose(); FM.k = 0; FM.hover = null;
  const w = phoneMQ.matches ? null : popWin('cwFlow', `${APT.icao} taxiways`, 1200, 800);
  if (w) { FM.win = w; w.document.body.innerHTML = ''; w.document.body.style.cssText = 'margin:0;height:100vh;overflow:hidden'; FM.box = fmBuild(w.document); w.document.body.appendChild(FM.box);
    w.addEventListener('resize', fmDraw); }
  else { FM.box = fmBuild(document); FM.box.classList.add('fm-over'); document.body.appendChild(FM.box); }
  fmList(); fmDraw(); requestAnimationFrame(fmDraw); setTimeout(fmDraw, 250);
}
addEventListener('resize', () => { if (FM.box && !FM.win) fmDraw(); });
{ const b = document.getElementById('tgFlow'); if (b) b.onclick = () => fmOpen(); }
