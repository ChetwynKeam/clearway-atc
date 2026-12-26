// ═════════════════════════ taxiways: the pop-out taxiway map ═════════════════════════
// A plain map of the taxiways beside a list of them. Click a taxiway (on the map or in the list) to make it one-way one
// way, then the other, then closed, then two-way again (gflow.js). In its own window; over the page on a phone or if pop-ups are blocked.
// On a phone a tap (or a name in the strip underneath) only picks the taxiway, and large buttons say what it is to be.
const FM = { win: null, box: null, hover: null, sel: null, phone: false, k: 0, x: 0, y: 0 };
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
@media (max-width:700px){.fm-main{flex-direction:column}.fm-list{width:auto;height:40%;border-left:0;border-top:1px solid #26333b}}
.fm-ph .fm-top{gap:8px;padding:calc(8px + env(safe-area-inset-top,0px)) 10px 8px}
.fm-ph .fm-top b{flex:1;font-size:15px}
.fm-ph .fm-top button{min-height:40px;padding:4px 12px}
.fm-ph .fm-list,.fm-ph .fm-top p{display:none}
.fm-bar{border-top:1px solid #26333b;padding-bottom:env(safe-area-inset-bottom,0px)}
.fm-chips{display:flex;gap:6px;overflow-x:auto;padding:8px 10px;overscroll-behavior:contain}
.fm .fm-chips button{flex:none;min-width:46px;min-height:42px;font-weight:700;font-size:15px}
.fm .fm-chips button.on{border-color:#3f9fe8;color:#6fc0ff}
.fm .fm-chips button.shut{border-color:#e5484d;color:#ff7a7e}
.fm .fm-chips button.sel{background:#ffd75e;border-color:#ffd75e;color:#111}
.fm-pick{padding:0 10px 10px}
.fm-pick p{margin:0 0 6px;color:#93a6ae}
.fm-pick p b{color:#ffd75e;font-size:16px}
.fm-pick div{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.fm .fm-pick button{min-height:48px;font-size:15px}
.fm .fm-pick button.on{background:#6fc0ff;border-color:#6fc0ff;color:#06202c;font-weight:700}
.fm .fm-pick button.on[data-d="X"]{background:#e5484d;border-color:#e5484d;color:#fff}
@media (orientation:landscape) and (max-height:520px){
.fm-ph{display:grid;grid-template-columns:minmax(0,1fr) 270px;grid-template-rows:auto auto minmax(0,1fr)}
.fm-ph .fm-top,.fm-ph .fm-warn{grid-column:1/-1}
.fm-ph .fm-main{grid-area:3/1}
.fm-ph .fm-bar{grid-area:3/2;display:flex;flex-direction:column;min-height:0;border-top:0;border-left:1px solid #26333b}
.fm-ph .fm-chips{flex:1;min-height:0;flex-wrap:wrap;align-content:flex-start;overflow:auto}
.fm-ph .fm-pick{padding-top:6px;border-top:1px solid #26333b}
.fm-ph .fm-pick div{gap:5px}.fm .fm-pick button{min-height:40px;font-size:13px}.fm-ph .fm-pick p{margin:0 0 4px}}`;
  document.head.appendChild(st); }
const fmDoc = () => FM.box && FM.box.ownerDocument;
// what a click steps through: two-way → the first direction → the other → closed → two-way
const FM_NAME = v => v === 'X' ? 'Closed' : v ? GF_NAME[v] : 'Two-way';
const fmOpts = T => T.axis === 'EW' ? ['E', 'W'] : ['N', 'S'];
function fmCycle(tw){ const T = gfTaxiways().get(tw); if (!T) return; const o = ['', ...fmOpts(T), 'X']; gfSet(tw, o[(o.indexOf(GFLOW.set[tw] || '') + 1) % o.length]); fmList(); fmDraw(); }
const FM_ARROW = { N: '\u2191', E: '\u2192', S: '\u2193', W: '\u2190' };
// the phone's strip of taxiway names and the buttons for the one picked
function fmBar(){
  const bar = FM.box.querySelector('.fm-bar'); if (!bar) return;
  const chips = bar.querySelector('.fm-chips'), left = chips.scrollLeft, top = chips.scrollTop, T = gfTaxiways().get(FM.sel), d = GFLOW.set[FM.sel] || '';
  chips.innerHTML = [...gfTaxiways().keys()].map(tw => { const v = GFLOW.set[tw] || '';
    return `<button type="button" data-tw="${esc(tw)}" class="${[v === 'X' ? 'shut' : v ? 'on' : '', FM.sel === tw ? 'sel' : ''].join(' ')}" aria-pressed="${FM.sel === tw}">${esc(tw)}${v && v !== 'X' ? ' ' + FM_ARROW[v] : ''}</button>`; }).join('');
  chips.scrollLeft = left; chips.scrollTop = top;
  const on = chips.querySelector('.sel'); if (on && (on.offsetLeft < left || on.offsetLeft + on.offsetWidth > left + chips.clientWidth)) chips.scrollLeft = on.offsetLeft - (chips.clientWidth - on.offsetWidth)/2;
  bar.querySelector('.fm-pick').innerHTML = !T ? '<p>Tap a taxiway on the map, or its name above, to set its direction. Pinch to zoom.</p>'
    : `<p><b>Taxiway ${esc(FM.sel)}</b></p><div>${['', ...fmOpts(T), 'X'].map(v => `<button type="button" data-d="${v}" class="${v === d ? 'on' : ''}" aria-pressed="${v === d}">${FM_ARROW[v] ? FM_ARROW[v] + ' ' : ''}${FM_NAME(v)}</button>`).join('')}</div>`;
}
// picked by name: bring it to the middle of the map, with some of its surroundings
function fmGoTo(tw){
  const T = gfTaxiways().get(tw), cv2 = FM.box.querySelector('canvas'); if (!T) return;
  const P = T.edges.flatMap(e => [GN[e.a].p, GN[e.b].p]), xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), min = 500/1852;
  FM.k = 0.85*Math.min(cv2.clientWidth/Math.max(x1 - x0, min), cv2.clientHeight/Math.max(y1 - y0, min)); FM.x = (x0 + x1)/2; FM.y = (y0 + y1)/2;
}
function fmList(){
  if (!FM.box) return;
  if (FM.phone) fmBar();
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
  for (const e of GE) { if (e.a[0] === 'R' || e.b[0] === 'R') continue; const d = e.uf || e.ow, hv = FM.hover === e.tw || FM.sel === e.tw;
    g.strokeStyle = e.tw === 'APRON' ? '#38464e' : hv ? '#ffd75e' : e.shut ? '#e5484d' : d ? '#3f9fe8' : '#9fb0b8'; g.lineWidth = hv ? (FM.phone ? 6 : 4) : d || e.shut ? 3 : FM.phone ? 2.4 : 1.6; g.setLineDash(e.shut ? [5, 5] : []); line(GN[e.a].p, GN[e.b].p); }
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
    if (FM.hover !== tw && FM.sel !== tw && boxes.some(q => Math.abs(q[0] - X) < (q[2] + w)/2 && Math.abs(q[1] - Y) < 15)) continue; boxes.push([X, Y, w]);
    g.fillStyle = FM.hover === tw || FM.sel === tw ? '#ffd75e' : GFLOW.set[tw] === 'X' ? '#e5484d' : GFLOW.set[tw] ? '#3f9fe8' : '#f2c400'; g.fillRect(X - w/2, Y - 7, w, 14); g.fillStyle = '#111'; g.fillText(tw, X, Y + 0.5); }
}
// the taxiway under the pointer (within r px), or null
function fmAt(cv2, mx, my, r = 8){
  const x = FM.x + (mx - cv2.clientWidth/2)/FM.k, y = FM.y - (my - cv2.clientHeight/2)/FM.k, T = gfTaxiways(); let best = null, bd = r/FM.k;
  for (const e of GE) { if (!T.has(e.tw)) continue; const a = GN[e.a].p, b = GN[e.b].p, dx = b[0] - a[0], dy = b[1] - a[1], f = Math.max(0, Math.min(1, ((x - a[0])*dx + (y - a[1])*dy)/(dx*dx + dy*dy || 1))), d = Math.hypot(a[0] + dx*f - x, a[1] + dy*f - y); if (d < bd) { bd = d; best = e.tw; } }
  return best;
}
function fmBuild(doc){
  const d = doc.createElement('div'); d.className = 'fm';
  d.innerHTML = `<div class="fm-top"><b>${esc(APT.icao)} taxiways</b><p>Click a taxiway to change it: one way, the other way, closed, then two-way again. Scroll to zoom, drag to move.</p><button type="button" data-fm="clear">All open, two-way</button><button type="button" data-fm="fit">Fit</button><button type="button" data-fm="x">Close</button></div><div class="fm-warn" role="alert" hidden></div><div class="fm-main"><canvas aria-label="Taxiway map"></canvas><div class="fm-list"></div></div>`;
  const cv2 = d.querySelector('canvas'), list = d.querySelector('.fm-list'), at = e => { const r = cv2.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const hover = tw => { if (FM.hover !== tw) { FM.hover = tw; list.querySelectorAll('.fm-row').forEach(r => r.classList.toggle('hv', r.dataset.tw === tw)); fmDraw(); } };
  // one finger (or the mouse) drags, two pinch to zoom; a press that went nowhere picks or steps the taxiway under it
  let drag = null, pinch = null; const touches = new Map();
  const two = () => { const [a, b] = [...touches.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, x: (a[0] + b[0])/2 - cv2.clientWidth/2, y: (a[1] + b[1])/2 - cv2.clientHeight/2 }; };
  cv2.onpointerdown = e => { try { cv2.setPointerCapture(e.pointerId); } catch (_) {} touches.set(e.pointerId, at(e));
    if (touches.size === 1) drag = { x: e.clientX, y: e.clientY, cx: FM.x, cy: FM.y, moved: false };
    else { drag = null; if (touches.size === 2) pinch = two(); } };
  cv2.onpointermove = e => {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, at(e));
    if (pinch && touches.size === 2) { const n = two(), k = FM.k*n.d/pinch.d;
      FM.x += pinch.x/FM.k - n.x/k; FM.y -= pinch.y/FM.k - n.y/k; FM.k = k; pinch = n; fmDraw(); return; }
    if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) > (FM.phone ? 8 : 4)) drag.moved = true; if (drag.moved) { FM.x = drag.cx - dx/FM.k; FM.y = drag.cy + dy/FM.k; fmDraw(); } } else if (!FM.phone && !touches.size) hover(fmAt(cv2, ...at(e))); };
  cv2.onpointerup = e => { touches.delete(e.pointerId); if (touches.size < 2) pinch = null;
    const tap = drag && !drag.moved; drag = null; if (!tap) return;
    const tw = fmAt(cv2, ...at(e), FM.phone ? 20 : 8);
    if (FM.phone) { FM.sel = tw; fmBar(); fmDraw(); } else if (tw) fmCycle(tw); };
  cv2.onpointercancel = e => { touches.delete(e.pointerId); drag = null; pinch = null; };
  cv2.addEventListener('wheel', e => { e.preventDefault(); const [mx, my] = at(e), wx = mx - cv2.clientWidth/2, wy = my - cv2.clientHeight/2, k = FM.k*Math.exp(-e.deltaY*0.0015);
    FM.x += wx/FM.k - wx/k; FM.y -= wy/FM.k - wy/k; FM.k = k; fmDraw(); }, { passive: false });
  list.onchange = e => { const r = e.target.closest('.fm-row'); if (r) { gfSet(r.dataset.tw, e.target.value); fmList(); fmDraw(); } };
  if (FM.phone) {
    d.classList.add('fm-ph');
    const bar = doc.createElement('div'); bar.className = 'fm-bar'; bar.innerHTML = '<div class="fm-chips" aria-label="Taxiways"></div><div class="fm-pick"></div>'; d.appendChild(bar);
    bar.onclick = e => { const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.tw !== undefined) { FM.sel = b.dataset.tw; fmBar(); fmGoTo(FM.sel); }
      else { gfSet(FM.sel, b.dataset.d); fmList(); }
      fmDraw(); };
  }
  list.onmouseover = e => { const r = e.target.closest('.fm-row'); if (r) hover(r.dataset.tw); };
  d.querySelector('[data-fm="clear"]').onclick = () => { gfClear(); fmList(); fmDraw(); };
  d.querySelector('[data-fm="fit"]').onclick = () => { FM.k = 0; fmDraw(); };
  d.querySelector('[data-fm="x"]').onclick = () => fmClose();
  return d;
}
function fmClose(){ const w = FM.win; if (FM.box) FM.box.remove(); FM.box = null; FM.win = null; if (w && !w.closed) w.close(); }
function fmOpen(){
  if (FM.win && !FM.win.closed) { FM.win.focus(); return; }
  fmClose(); FM.k = 0; FM.hover = null; FM.sel = null; FM.phone = phoneMQ.matches;
  const w = FM.phone ? null : popWin('cwFlow', `${APT.icao} taxiways`, 1200, 800);
  if (w) { FM.win = w; w.document.body.innerHTML = ''; w.document.body.style.cssText = 'margin:0;height:100vh;overflow:hidden'; FM.box = fmBuild(w.document); w.document.body.appendChild(FM.box);
    w.addEventListener('resize', fmDraw); }
  else { FM.box = fmBuild(document); FM.box.classList.add('fm-over'); document.body.appendChild(FM.box); }
  fmList(); fmDraw(); requestAnimationFrame(fmDraw); setTimeout(fmDraw, 250);
}
addEventListener('resize', () => { if (FM.box && !FM.win) fmDraw(); });
{ const b = document.getElementById('tgFlow'); if (b) b.onclick = () => fmOpen(); }
