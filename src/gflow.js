// ═════════════════════════ taxiway directions, precautionary holds, spread departure queues ═════════════════════════
// Every taxiway is two-way unless you make it one-way (menu: Taxiways, a pop-out map of the taxiways). A
// direction is set per taxiway name and remembered for the airport; the route searches then treat going against it as
// twenty times as far, so routes (the AI's and yours when you name no taxiways) only do so where there is no other way.
// A taxiway can also be closed: no route then uses it (one already on its way along it carries on).
// Whatever the directions, an aircraft about to taxi along the same piece of taxiway as another coming the other way
// waits short of it rather than meet it nose to nose in the middle.
// Departures are spread across a runway's holding points by queue as well as distance, so two or three queues build
// (and line up) instead of one long one at the nearest.

const GFLOW = { at: new Map(), ready: false, set: {}, tws: null, rev: 0 };
const gfKey = () => 'cwFlow-' + APT.icao;
try { GFLOW.set = JSON.parse(localStorage.getItem(gfKey()) || '{}') || {}; } catch (e) {}
// the taxiways that can be given a direction: name → { edges, axis: 'EW' | 'NS', chains: the stretches between junctions
// ({ nodes, edges, len, d: [east, north] from its first node to its last }), parts: the edges of each unconnected piece }
function gfTaxiways(){
  if (GFLOW.tws) return GFLOW.tws;
  const by = new Map();
  for (const e of GE) { if (!e.tw || e.tw === 'APRON' || e.a[0] === 'R' || e.b[0] === 'R') continue; if (!by.has(e.tw)) by.set(e.tw, []); by.get(e.tw).push(e); }
  const out = new Map();
  for (const [tw, edges] of [...by].sort((x, y) => x[0].localeCompare(y[0], 'en', { numeric: true }))) {
    if (edges.reduce((L, e) => L + e.len, 0) < 60/1852) continue;   // a stub too short to matter
    const adj = new Map(), link = (u, v, e) => { if (!adj.has(u)) adj.set(u, []); adj.get(u).push([v, e]); };
    for (const e of edges) { link(e.a, e.b, e); link(e.b, e.a, e); }
    const seen = new Set(), chains = [];
    const walk = (u, v, e) => { const C = { nodes: [u], edges: [], len: 0 };
      for (;;) { seen.add(e); C.edges.push(e); C.len += e.len; C.nodes.push(v); if (adj.get(v).length !== 2) break;
        const nx = adj.get(v).find(([, x]) => !seen.has(x)); if (!nx) break; [v, e] = nx; }
      const A = GN[C.nodes[0]].p, B = GN[C.nodes[C.nodes.length - 1]].p; C.d = [B[0] - A[0], B[1] - A[1]]; chains.push(C); };
    for (const [u, l] of adj) if (l.length !== 2) for (const [v, e] of l) if (!seen.has(e)) walk(u, v, e);
    for (const e of edges) if (!seen.has(e)) walk(e.a, e.b, e);   // a ring with no junction
    const parts = [], done = new Set();
    for (const e0 of edges) { if (done.has(e0)) continue; const part = [], q = [e0]; done.add(e0);
      while (q.length) { const e = q.pop(); part.push(e); for (const n of [e.a, e.b]) for (const [, x] of adj.get(n)) if (!done.has(x)) { done.add(x); q.push(x); } }
      parts.push(part); }
    const ew = chains.reduce((t, C) => t + Math.abs(C.d[0]), 0), ns = chains.reduce((t, C) => t + Math.abs(C.d[1]), 0);
    out.set(tw, { edges, chains, parts, axis: ew >= ns ? 'EW' : 'NS' });
  }
  return GFLOW.tws = out;
}
const GF_HDG = { N: 0, E: 90, S: 180, W: 270 }, GF_NAME = { N: 'Northbound', E: 'Eastbound', S: 'Southbound', W: 'Westbound' };
// set e.uf (1: a → b, -1: b → a) on the edges of the taxiways with a direction. Each stretch between junctions goes the
// way that runs that way on the compass; one lying across it (a corner, a link between two parallel lines) follows the
// flow of the stretches it joins, and stays two-way where that could be either way
function gfApply(){
  GFLOW.tws = null; GFLOW.rev++;   // afresh: a taxiway edge may have been split since (core.js)
  for (const e of GE) { delete e.uf; delete e.shut; }
  for (const [tw, T] of gfTaxiways()) {
    const d = GFLOW.set[tw]; if (d === 'X') { for (const e of T.edges) e.shut = true; continue; }
    if (!d || !(d in GF_HDG)) continue;
    const h = [Math.sin(GF_HDG[d]*D2R), Math.cos(GF_HDG[d]*D2R)], into = new Map(), outOf = new Map(), left = new Set(T.chains);
    const put = (C, fwd) => { left.delete(C); const P = fwd ? C.nodes : [...C.nodes].reverse();
      C.edges.forEach((e, i) => { const k = fwd ? i : C.edges.length - 1 - i; e.uf = e.a === P[k] ? 1 : -1; });
      outOf.set(P[0], true); into.set(P[P.length - 1], true); };
    for (const C of T.chains) { const run = C.d[0]*h[0] + C.d[1]*h[1]; if (Math.abs(run) > 0.45*Math.hypot(...C.d)) put(C, run > 0); }
    for (let more = true; more;) { more = false;
      for (const C of left) { const a = C.nodes[0], b = C.nodes[C.nodes.length - 1];
        // fed at one end and not wanted back there: it flows away from that end; likewise towards an end that leads on
        const f = (into.get(a) && !outOf.get(a) ? 1 : 0) + (outOf.get(b) && !into.get(b) ? 1 : 0), r = (into.get(b) && !outOf.get(b) ? 1 : 0) + (outOf.get(a) && !into.get(a) ? 1 : 0);
        if (f !== r) { put(C, f > r); more = true; } } }
  }
  TAXI_MEMO.clear();
}
function gfSet(tw, d){
  if (d) GFLOW.set[tw] = d; else delete GFLOW.set[tw];
  try { localStorage.setItem(gfKey(), JSON.stringify(GFLOW.set)); } catch (e) {}
  gfApply();
}
function gfClear(){ GFLOW.set = {}; try { localStorage.removeItem(gfKey()); } catch (e) {} gfApply(); }
function gfStart(){
  gfApply();
  GFLOW.at = new Map(); for (const id in GN) GFLOW.at.set(GN[id].p[0] + ',' + GN[id].p[1], id);
  GFLOW.ready = true;
}
const gfEdge = (u, v) => { if (!u || !v || !GN[u]) return null; const a = GN[u].adj.find(([w]) => w === v); return a ? a[1] : null; };
// the taxiway edges an aircraft is about to use, in order, with the distance (NM) to the start of each: { segs: [[u, v, D]],
// keys: Map("u>v" -> D) }, about 600 m ahead (worked out once a second per aircraft)
function gfAhead(ac){
  if (ac.gfA && ac.gfA.t === S.t && ac.gfA.n === (ac.path ? ac.path.pts.length : -1)) return ac.gfA;
  const out = { t: S.t, n: ac.path ? ac.path.pts.length : -1, segs: [], keys: new Map() }; ac.gfA = out;
  if (!ac.path || ac.path.reverse || !GFLOW.ready) return out;
  const P = ac.path.pts, at = GFLOW.at, key = p => p[0] + ',' + p[1];
  let prev = ac.path.prev ? at.get(key(ac.path.prev)) : null, D = 0, last = [ac.x, ac.y];
  for (let i = 0; i < Math.min(P.length, 60) && D < 0.33; i++) {
    const id = at.get(key(P[i])) || null;
    if (prev && id && gfEdge(prev, id)) { const d0 = i === 0 ? 0 : D; out.segs.push([prev, id, d0]); if (!out.keys.has(prev + '>' + id)) out.keys.set(prev + '>' + id, d0); }
    D += dist(...last, ...P[i]); last = P[i]; prev = id;
  }
  return out;
}
// moving along its path already: more than about 10 m past the last point it went through, or rolling
const gfMoving = ac => (ac.gs || 0) > 2 || !ac.path || !ac.path.prev || dist(ac.x, ac.y, ...ac.path.prev) > 0.006;
// called from the ground step: the speed it may taxi at. Anyone about to taxi along the same piece of taxiway the
// other way (a two-way stretch, the link past a junction, a lane against the flow) is a meeting waiting to happen: the
// one nearer that shared stretch has it, and the other waits short of it, at the junction before (the precautionary
// holding point), not nose to nose in the middle
function gflowGate(ac, spd){
  const me = gfAhead(ac); if (!me.segs.length) { ac.gfWait = null; return spd; }
  let block = null, zone = Infinity;
  for (const o of S.acs) {
    // (an arrival still rolling out counts once it is turning off: the exit it takes, and the way on from it, are known)
    if (o === ac || !o.ground || !o.path || o.path.reverse || (o.onRwy && o.state !== 'VACATING')) continue;
    if (Math.abs(o.x - ac.x) > 0.5 || Math.abs(o.y - ac.y) > 0.5) continue;
    if (o.waiting === ac.cs && (o.gs || 0) < 1) continue;   // it is already giving way to me: I go (two waiting on each other would never move)
    const oa = gfAhead(o); if (!oa.segs.length) continue;
    // the first edge of mine it will fly the other way, and how far each of us is from the shared stretch
    let mine = null, theirs = Infinity;
    for (const [u, v, D] of me.segs) { const Do = oa.keys.get(v + '>' + u); if (Do !== undefined) { mine = D; theirs = Do; break; } }
    if (mine == null) continue;
    // whoever is already moving along the shared stretch has it; one sitting at its start (just given its taxi off a
    // runway exit) waits for it. Otherwise the nearer has it; a tie: the one leaving a runway, then the lower callsign
    const inMe = mine === 0 && gfMoving(ac), inIt = theirs === 0 && gfMoving(o);
    const it = inIt && !inMe ? true : inMe && !inIt ? false : theirs + 0.004 < mine || (Math.abs(theirs - mine) <= 0.004 && (o.state === 'VACATING' || (ac.state !== 'VACATING' && o.cs < ac.cs)));
    if (it && mine < zone) { zone = mine; block = o; }
  }
  if (!block || zone > 0.12) { ac.gfWait = null; return spd; }
  if (!ac.gfWait || ac.gfWait.cs !== block.cs) ac.gfWait = { cs: block.cs, t: S.t };
  ac.waiting = block.cs;
  // in the shared stretch already: one still at its start waits where it is; one rolling along it can't stop short of it,
  // so it carries on and the give-way and the AI's re-routing sort it out
  if (zone <= 0.002) return gfMoving(ac) ? spd : 0;
  const stopAt = Math.max(0, zone - 0.006);   // about 10 m short of the junction
  return stopAt < 0.003 ? 0 : Math.min(spd, Math.max(3, Math.sqrt(2*TAXI_DEC*stopAt*3600)));
}

// ── departures spread across a runway's holding points: the nearest, unless another not much further has a shorter queue
if (typeof depHold === 'function') {
  const depHoldBase = depHold;
  depHold = function(ac){
    const base = depHoldBase(ac);
    try {
      if (!ac || ac.kind !== 'DEP' || (ac.hp && ac.leftStand && ac.state !== 'READY')) return base;
      const rw = depRw(ac), ks = Object.keys(HOLDS).filter(k => HOLDS[k].end === rw && HOLDS[k].node);
      if (ks.length < 2 || !ks.includes(base)) return base;
      const [from] = typeof taxiStart === 'function' && ac.x != null ? taxiStart(ac) : [ac.stand && ac.stand.node];
      if (!from) return base;
      const len = k => { const r = route(from, HOLDS[k].node); return r ? pathLen(r.nodes) : Infinity; };
      const L = new Map(ks.map(k => [k, len(k)])), Lmin = Math.min(...L.values()); if (!isFinite(Lmin)) return base;
      const load = k => S.acs.filter(o => o !== ac && o.kind === 'DEP' && o.ground && o.hp === k && ['TAXI', 'HOLDPT', 'LINEUP', 'LINEDUP', 'HELD'].includes(o.state)).length;
      let best = base, bc = Infinity;
      for (const k of ks) { const l = L.get(k); if (!isFinite(l) || l > Lmin*1.6 + 0.3) continue;
        const c = l + load(k)*0.25 + (APT.entryCost ? APT.entryCost(ac, k, from) : 0); if (c < bc - 1e-6) { bc = c; best = k; } }   // entryCost: an airport's own extra (Dublin: crossing the departure runway to reach it)
      return best;
    } catch (e) { return base; }
  };
}
// ── applied when a session starts
S.listeners.push(ev => { if (ev === 'start') { try { gfStart(); } catch (e) { console.error(e); } } });
// ── drawn close in: closed taxiways crossed out in red, and with the procedures on, arrows along the one-way ones
function drawGFlow(){
  if (!GFLOW.ready || V.scale < 260) return;
  const mpx = V.scale/1852;
  cx.save(); cx.lineCap = 'round';
  cx.strokeStyle = C.name === 'dark' ? 'rgba(126,200,255,.55)' : 'rgba(20,82,217,.45)'; cx.lineWidth = Math.max(1.2, 1.4*mpx);
  for (const e of GE) {
    if (e.shut) { const a = GN[e.a].p, b = GN[e.b].p; cx.save(); cx.strokeStyle = 'rgba(214,45,45,.85)'; cx.lineWidth = Math.max(2, 3*mpx); cx.setLineDash([6, 6]); cx.beginPath(); cx.moveTo(sx(a[0]), sy(a[1])); cx.lineTo(sx(b[0]), sy(b[1])); cx.stroke(); cx.restore(); }
    if (!e.uf || !S.showProc) continue;
    const A = GN[e.uf > 0 ? e.a : e.b].p, B = GN[e.uf > 0 ? e.b : e.a].p, L = dist(...A, ...B); if (L < 70/1852) continue;
    const h = brg(...A, ...B)*D2R, n = Math.max(1, Math.floor(L/(160/1852)));
    for (let k = 1; k <= n; k++) { const f = k/(n + 1), X = sx(A[0] + (B[0] - A[0])*f), Y = sy(A[1] + (B[1] - A[1])*f), s = Math.max(4, 5*mpx);
      cx.beginPath(); cx.moveTo(X - Math.sin(h - 0.5)*s, Y + Math.cos(h - 0.5)*s); cx.lineTo(X, Y); cx.lineTo(X - Math.sin(h + 0.5)*s, Y + Math.cos(h + 0.5)*s); cx.stroke(); }
  }
  cx.restore();
}
