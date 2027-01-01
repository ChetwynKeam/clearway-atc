"use strict";
// ═══════════════════════════════════════════════════════════════════════════════════════
// Clearway ATC simulator — simulation engine (airport facts come from src/airports/<icao>.js)
// Sources: UK Mil AIP AD 2 LXGB (AD 2.2–2.14, charts B1, D1, E1, F1, H1, K1, K2). Coast: GSHHG full
// resolution, with the aerodrome shoreline traced from chart D1.
// ═══════════════════════════════════════════════════════════════════════════════════════

// flights for a session starting at hour h (UTC) on day d (0 = Monday): arrivals appear about 15 min before landing,
// departures ask for start-up 6 min before off-blocks; the session runs about 75 minutes
function timetableFlights(d, h){
  const day = String(d + 1), t0 = h*60, out = [];
  for (const [ac, o, ta, dc, dd, td, t, days, stand] of TIMETABLE) {
    if (!days.includes(day)) continue;
    const reg = REGS[t];
    if (ac) { const m = hm(ta) - 15 - t0; if (m >= -10 && m <= 62) out.push({ cs: ac, t, k: 'ARR', o, gate: gateFor(o), m: Math.max(0, m), at: ta, ...(reg ? { reg } : {}) }); }
    if (dc) { const m = hm(td) - 6 - t0; if (m >= 0 && m <= 70) out.push({ cs: dc, t, k: 'DEP', d: dd, gate: gateFor(dd), m, at: td, ...(stand ? { stand } : {}), ...(reg ? { reg } : {}) }); }
  }
  return out.sort((a,b) => a.m - b.m);
}
// what is on the ground and in the air for a session: arrivals carry their turnaround departure; aircraft already parked
// at the start (inbound landed earlier, or a departure with no inbound today) are residents
function timetableSession(d, h){
  const day = String(d + 1), t0 = h*60, sched = [], residents = [];
  for (const [ac, o, ta, dc, dd, td, t, days, stand] of TIMETABLE) {
    if (!days.includes(day)) continue;
    const reg = REGS[t] ? { reg: REGS[t] } : {}, arrM = ac ? hm(ta) - t0 : null, depM = dc ? hm(td) - t0 : null;
    if (ac && arrM - 15 >= -10) {                                                     // the rest of the day's arrivals
      sched.push({ cs: ac, t, k: 'ARR', o, gate: gateFor(o), m: Math.max(0, arrM - 15), at: ta, ...reg, turn: dc ? { cs: dc, d: dd, depM, at: td, stand } : null });
    } else if ((!ac || arrM - 15 < -10) && dc && depM > 0) {
      residents.push({ cs: dc, t, k: 'RES', d: dd, gate: gateFor(dd), m: 0, depM, at: td, stand, ...reg });
    } else if (ac && !dc && arrM - 15 < -10) {
      residents.push({ cs: ac, t, k: 'RES', o, gate: gateFor(o), m: 0, depM: null, at: ta, ...reg });   // arrived earlier, staying
    }
  }
  for (const [cs, t, stand, days] of LONG_STAY) if (days.includes(day)) residents.push({ cs, t, k: 'RES', o: 'LXGB', gate: 'E', m: 0, depM: null, stand, longStay: true });
  return { sched, residents };
}
// ── a lived-in apron: the timetable only puts an aircraft on the ground when it flies in this session, so without this
// the stands are nearly empty. Real airports always have aircraft parked that aren't moving for hours: night-stoppers
// and based aircraft between waves, spares, ones in for maintenance or a long turnaround. They are added as parked
// residents (no departure in the session), from the airlines and types that really use the airport, most on remote
// stands. About half the stands are taken through the day, more early and late when the based fleet is home; enough
// stands are always left for the session's arrivals, and if one still finds none, a parked one is towed away for it.
function apronFill(s, hour){
  if (!STANDS.length || APT.noApronFill) return;
  const pool = TIMETABLE.filter(r => r[6] && TYPES[r[6]]).map(r => ({ cs: r[3] || r[0], t: r[6], ap: r[4] || r[1] })).filter(x => /^[A-Z]{3}\d/.test(x.cs || ''));
  if (!pool.length) return;
  const h = ((Math.floor(hour) % 24) + 24) % 24, edge = h < 7 || h >= 20;
  const res = s.filter(x => x.k === 'RES').length;
  const need = Math.max(0, s.filter(x => x.k === 'ARR' && x.m < 120).length - s.filter(x => x.k === 'RES' && x.depM != null && x.depM < 120).length);
  const room = STANDS.length - res - need - Math.max(4, Math.round(STANDS.length*0.12));
  const n = Math.max(0, Math.min(Math.round(STANDS.length*(edge ? 0.68 : 0.5)) - res, room));
  const used = new Set(s.map(x => x.cs)), seed = (h + 1)*7919;
  let k = 0;
  for (let i = 0; i < n*3 && k < n; i++) {
    const e = pool[(seed + i*104729) % pool.length], al = e.cs.slice(0, 3);
    const cs = al + (9000 - ((seed + i*31) % 900));   // a parked aircraft's label: its operator and a non-flight number
    if (used.has(cs)) continue; used.add(cs);
    s.push({ cs, t: e.t, k: 'RES', o: e.ap, gate: gateFor(e.ap), m: 0, depM: null, filler: true }); k++;
  }
}
const SESSION_HOURS = APT.sessionHours || Array.from({ length: 16 }, (_, i) => i + 6); // 06Z to 21Z, the civil operating day (New York: its own)
function buildSchedule(mode, day = 0, hour = 17){
  if (EXERCISES[mode]) return EXERCISES[mode].sched.map(x => ({...x}));
  if (mode === 'custom') return customSchedule(day, hour);   // you chose the numbers (custom.js)
  const LS = /^live/.test(mode) && typeof liveSession === 'function' ? liveSession(Date.now(), mode) : null;   // Real world: today's real flights
  const T = LS || timetableSession(day, Math.floor(hour)), s = [...T.residents, ...T.sched];
  apronFill(s, LS ? new Date().getUTCHours() : hour);
  if (mode !== 'real' && mode !== 'live') {
    // busier sessions add charters, positioning flights and business jets on top of the timetable
    const used = new Set(s.map(x => x.cs)), extra = EXTRA.filter(x => !used.has(x.cs));
    const n = mode === 'event' ? extra.length : Math.min(8, extra.length), span = mode === 'event' ? 50 : 66;
    extra.slice(0, n).forEach((x,i) => s.push({ ...x, m: Math.max(2, Math.round(4 + i*span/n + rnd(-2,2))) }));
    if (mode === 'event') s.forEach(x => { if (x.k === 'ARR' && x.m > 0) x.m = Math.round(x.m*0.7); });
  }
  return s.sort((a,b) => a.m - b.m);
}

function parseMetar(m){
  m = m.trim().toUpperCase().replace(/\s+/g,' ');
  const w = { raw: m, dir: 0, spd: 0, gust: 0, vrb: false, vis: 9999, ceil: 9999, qnh: 1013, inhg: 29.92, temp: 15, dew: 10, wx: [], cb: false, clouds: [] };
  for (const tok of m.split(' RMK ')[0].split(/ (?:TEMPO|BECMG|NOSIG)\b/)[0].split(' ')) {   // remarks (US METARs) are not weather, nor the trend (TEMPO, BECMG: what may come, not what is)
    let r;
    if ((r = tok.match(/^(\d{3}|VRB)(\d{2,3})(G(\d{2,3}))?(KT|MPS)$/))) { const f = r[5]==='MPS' ? 1.944 : 1; w.vrb = r[1]==='VRB'; w.dir = w.vrb ? 0 : +r[1]; w.spd = Math.round(+r[2]*f); w.gust = r[4] ? Math.round(+r[4]*f) : 0; }
    else if (/^\d{4}$/.test(tok)) w.vis = +tok;
    else if ((r = tok.match(/^(\d{1,2})SM$/))) w.vis = Math.min(9999, +r[1]*1609);
    else if ((r = tok.match(/^M?(\d)\/(\d{1,2})SM$/))) { w.vis = Math.round(((tok[0] === 'M' ? 0.5 : 1)*+r[1]/+r[2] + (w.whole || 0))*1609); delete w.whole; }   // 1/2SM, M1/4SM (US)
    else if (/^\d$/.test(tok)) w.whole = +tok;   // the 2 of "2 1/2SM"
    else if (tok === 'CAVOK') { w.vis = 9999; w.ceil = 9999; }
    else if ((r = tok.match(/^(BKN|OVC|VV)(\d{3})(CB|TCU)?$/))) { w.ceil = Math.min(w.ceil, +r[2]*100); if (r[3]) w.cb = true; w.clouds.push(tok); }
    else if ((r = tok.match(/^(FEW|SCT)(\d{3})(CB|TCU)?$/))) { if (r[3]) w.cb = true; w.clouds.push(tok); }
    else if ((r = tok.match(/^Q(\d{4})$/))) { w.qnh = +r[1]; w.inhg = Math.round(+r[1]/33.8639*100)/100; }
    else if ((r = tok.match(/^A(\d{4})$/))) { w.qnh = Math.round(+r[1]/100*33.8639); w.inhg = +r[1]/100; }   // the altimeter setting in inches (US)
    else if ((r = tok.match(/^(M?\d{2})\/(M?\d{2})$/))) { w.temp = +r[1].replace('M','-'); w.dew = +r[2].replace('M','-'); }
    else if (/^[-+]?(VC)?(TS|SH|FZ|MI|BC)?(RA|DZ|SN|FG|BR|HZ|GR|GS)+$/.test(tok) || /^[-+]?(VC)?TS$/.test(tok)) w.wx.push(tok);
  }
  if (w.wx.some(x => x.includes('TS'))) w.cb = true;
  delete w.whole;
  return w;
}
function windComp(w, crs){ const d = angDiff(crs, w.dir); const g = w.gust || w.spd; return { head: w.spd*Math.cos(d*D2R), cross: Math.abs(w.spd*Math.sin(d*D2R)), headG: g*Math.cos(d*D2R), crossG: Math.abs(g*Math.sin(d*D2R)) }; }

// ═════════════════════════ state ═════════════════════════
const S = {
  t: 0, start: Date.UTC(2026, 9, 4, 18, 55, 0), speed: 1, paused: true, running: false,
  wx: parseMetar(WX_PRESETS[APT.defWx].metar), rwy: APT.defRwy, atis: 'K', mode: 'summer',
  sched: [], acs: [], sel: null, rops: null, ropsV: 0,
  xing: { st: APT.xing ? 'OPEN' : 'CLOSED', t: 0, queue: 0, totalClosed: 0 },
  score: { landed: 0, departed: 0, ga: 0, div: 0, los: 0, infr: 0, incidents: 0, pts: 0 },
  view: { cx: 0, cy: -2, scale: 14, name: 'app' }, showProc: true, voice: false, conflictSet: new Set(), conflicts: new Set(),
  listeners: []
};
const emit = (ev, data) => { for (const f of S.listeners) try { f(ev, data); } catch(e) {} };
// the departure runway: the runway in use, unless the airport departs the other way (Innsbruck lands 26, departs 08).
// Airports with two departure runways at once (Madrid) pick one per aircraft (APT.depRwyOf), and two landing runways
// (APT.landRwyOf): pass the aircraft where there is one.
// the field elevation an aircraft stands at: one value, except where two airfields share a session (Belfast)
const gElev = ac => (APT.elevOf && APT.elevOf(ac)) ?? ELEV;
// once lined up it keeps the runway of the holding point it entered from, even if the departure runway in use is changed meanwhile
const depRw = ac => (ac && ac.kind === 'DEP' && ac.ground && ac.depRwy && ac.depRwyLock && ['LINEUP', 'LINEDUP', 'TAKEOFF'].includes(ac.state) && ac.depRwy) || (ac && ac.kind === 'DEP' && ac.ground && ac.depPick) || (ac && APT.depRwyOf && APT.depRwyOf(ac)) || S.depRwy || S.rwy;
// a parallel runway: 27L for 27R (another pavement with an approach of its own), or null
const parallelEnd = rw => { const m = /^(\d\d)([LRC])$/.exec(rw || ''); if (!m) return null; for (const s of 'LRC') { const p = m[1] + s; if (p !== rw && FINAL[p] && rwyOf(p).id !== rwyOf(rw).id) return p; } return null; };
// the runway an arrival expects: its approach's, else the airport's; while that one is closed, its parallel if there is one
const openRw = rw => { const B = S.emg && S.emg.rwyBlock; if (!B || B.id == null || !rw || rwyOf(rw).id !== B.id) return rw; const p = parallelEnd(rw); return p || rw; };
const baseLandRw = ac => (ac && ac.app) || (ac && ac.exp && openRw(ac.exp)) || openRw((ac && APT.landRwyOf && APT.landRwyOf(ac)) || S.rwy);
// (an AI Approach arrival due just after a MAYDAY expects the parallel: the MAYDAY's runway closes after it, ai.js)
// the runway key of an aircraft's arrival route: its own landing runway at an airport with two airfields (Belfast), else the flow's
const arrKey = o => (o && o.exp && typeof ARR_ROUTE !== 'undefined' && ARR_ROUTE[o.gate] && ARR_ROUTE[o.gate][o.exp] ? o.exp : null) || (APT.arrRoute && o && APT.arrRoute(o)) || S.rwy;
const landRw = ac => { const rw = baseLandRw(ac); return ac && !ac.app && typeof mayRw === 'function' ? mayRw(ac, rw) : rw; };
// ── runways. A one-runway airport is described by its profile's globals (rm, mOf, offOf, RU, RW_LO/RW_HI, TURN_W/E);
// an airport with several runways (New York JFK) lists them in APT.runways, each with its own frame along the runway
// (metres from its low end, offset to the left), so landing and departing traffic can use different pavements.
const RWYS = APT.runways || [{ id: 'R', lo: RW_LO, hi: RW_HI, rm, mOf, offOf, RU, TURN_W, TURN_E, TURN_END, roll: APT.roll }];
const RW_ENDS = RWYS.flatMap(r => [r.lo, r.hi]);
// a big taxiway network (several runways, or APT.bigGround: Gatwick) is routed by shortest paths, not by listing every path
const BIG_GROUND = RWYS.length > 1 || !!APT.bigGround;
const rwyOf = rw => RWYS.find(r => r.lo === rw || r.hi === rw) || RWYS[0];
const rwyById = id => RWYS.find(r => r.id === id) || RWYS[0];
const holdRwy = hp => rwyById(HOLDS[hp] && HOLDS[hp].on);
// the bend between a holding point and its runway-edge point, hold end first: the mapped taxiway (Madrid: ZW2 runs on
// past a junction before turning onto the runway); none where the link is straight
const holdLink = hp => { const H = HOLDS[hp], r = H && route(H.node, H.rwy); return r ? r.nodes.slice(1, -1).map(id => GN[id].p) : []; };
// the way an aircraft leaving the runway there is facing when it reaches the holding point
const vacFace = hp => { const L = holdLink(hp), H = HOLDS[hp]; return brg(...(L.length ? L[0] : GN[H.rwy].p), ...GN[H.node].p); };
// the way onto that bend from the holding point: a route to it arrives able to carry on (see route's outB)
const holdOut = hp => { const L = holdLink(hp), H = HOLDS[hp]; return brg(...GN[H.node].p, ...(L.length ? L[0] : GN[H.rwy].p)); };
// where the ground data has the turn-off as a square corner but paints a curve each way (G.leads: Paris, Sydney ...), aircraft follow the
// painted curve for the way they are going: W (rolling up the runway) the one that leaves it going up, E the one going down
{ const LD = typeof G === 'object' && G && G.leads || {};
  for (const k in LD) { const F = FIL[k]; if (!F) continue;
    for (const d of ['W', 'E']) { const f = F[d], z = f && f[f.length-1]; if (!f || f.length < 2 || Math.abs(z[0] - f[0][0]) >= 0.4*Math.abs(z[1] - f[0][1])) continue;
      const c = LD[k].find(l => l.length > 3 && (l[l.length-1][0] - l[0][0])*(d === 'W' ? 1 : -1) > 8 && Math.abs(l[l.length-1][0] - z[0]) < 4 && l[l.length-1][1]*z[1] > 0); if (c) F[d] = c; } } }
// intermediate holding points along the taxiways (APT.ihps, from the aerodrome chart): { id, node } or { id, tw, at }
const IHPS = {};
for (const h of APT.ihps || []) {
  const node = h.node || splitAt('IHP_' + h.id, h.at, h.tw); if (!node || !GN[node]) continue;
  const tw = h.tw || (GN[node].adj[0] && GN[node].adj[0][1].tw);
  // the line runs square across the straightest way through the node (a spur joining there, Heathrow's A4 at PLUTO, would skew it), each way
  // taken from the lane 15 m out, not the metre or two of it next to the node
  const out15 = ([v, e]) => { let u = node, L = e.len, k = 0; while (L < 15/1852 && k++ < 12) { const a = brg(...GN[u].p, ...GN[v].p), nx = GN[v].adj.filter(([w]) => w !== u).map(([w, x]) => ({ w, x, d: Math.abs(angDiff(a, brg(...GN[v].p, ...GN[w].p))) })).sort((p, q) => p.d - q.d)[0]; if (!nx || nx.d > 60) break; u = v; v = nx.w; L += nx.x.len; } return GN[v].p; };
  const P0 = GN[node].p, ways = waysOn(node).map(a => ({ tw: a[1].tw, b: brg(...P0, ...out15(a)) })); let best = null, any = null;
  for (let i = 0; i < ways.length; i++) for (let j = i + 1; j < ways.length; j++) { const d = Math.abs(angDiff(ways[i].b, ways[j].b)); if (!any || d > any.d) any = { d, i: ways[i].b, j: ways[j].b }; if (h.tw && (ways[i].tw !== h.tw || ways[j].tw !== h.tw)) continue; if (!best || d > best.d) best = { d, i: ways[i].b, j: ways[j].b }; }
  if ((!best || best.d <= 140) && any && any.d > 170) best = any;   // on the join of two taxiways that run straight on into each other (Dublin's AT2A)
  const own = GN[node].adj.filter(([, e]) => e.tw === tw).map(([v]) => GN[v].p);   // where the lanes only fork, the taxiway's own line
  const dir = best && best.d > 140 ? norm(best.i + angDiff(best.i, norm(best.j + 180))/2) : own.length > 1 ? brg(...own[0], ...own[1]) : own.length ? brg(...P0, ...own[0]) : 0;
  IHPS[h.id] = { id: h.id, node, tw, dir, quiet: !!h.quiet, noSign: !!h.noSign };   // quiet: no line or sign of its own (Dublin's CAT II/III ladders); noSign: its line only
}
// other spellings an airport accepts for one (Dublin's FINNER-1 for FINNER1): hidden aliases
for (const h of APT.ihps || []) for (const a of h.alias || []) if (IHPS[h.id] && !(a in IHPS)) Object.defineProperty(IHPS, a, { value: IHPS[h.id], enumerable: false });
// a named one (Dublin's Neptune) can be typed in capitals, as every command is: a hidden alias in capitals
for (const id of Object.keys(IHPS)) if (id !== id.toUpperCase() && !(id.toUpperCase() in IHPS)) Object.defineProperty(IHPS, id.toUpperCase(), { value: IHPS[id], enumerable: false });
// does this runway holding point serve departures off rw? One at the far end of the runway (the runway in use changed
// while the aircraft taxied or waited) does not: from there it would face the wrong way or have no runway ahead
// can an aircraft at holding point k turn onto the runway to take off on rw: not through much more than 100 degrees
function turnOnto(k, rw){
  const H = HOLDS[k], R = rwyOf(rw), F = FIL[k], f = F && (rw === (R.lo || RW_LO) && F.W.length && F.E.length ? F.E : F.W); if (!H || !R || !f || !f.length) return false;   // (lining up goes out along the curve that way: E up the runway)
  const a = f[f.length-1], b = f[0], dm = b[0] - a[0], L = Math.hypot(dm, b[1] - a[1]);
  return !L || dm*(rw === (R.lo || RW_LO) ? 1 : -1)/L >= -0.17;
}
// an intersection the holding point's directions don't list (those describe the way off the runway) still serves rw when
// the turn works and there is a useful length of runway ahead
function intxServes(k, rw){
  const R = rwyOf(rw), n = GN[HOLDS[k].rwy]; if (!R || !n || !turnOnto(k, rw)) return false;
  const m = (R.mOf || mOf)(n.p); return (rw === (R.lo || RW_LO) ? (R.len || RWY_M) - m : m) >= 1400;
}
function holdServes(hp, rw){
  const H = HOLDS[hp]; if (!H || !rw) return true;
  if (H.on && RWYS.length > 1 && rwyOf(rw).id !== H.on) return false;
  if (H.end) return H.end === rw;
  const d = Array.isArray(H.dirs) ? H.dirs : H.dirs ? String(H.dirs).split(',') : null;
  return !d || !d.length || d.includes(rw) || intxServes(hp, rw);
}
// could this departure take off on rw from the holding point typed as hp
function hpFor(ac, hp, rw){
  const was = ac.depPick; ac.depPick = rw;
  const k = APT.depHoldAs ? APT.depHoldAs(ac, hp) : hp, H = HOLDS[k];
  const ok = !!H && (!H.on || RWYS.length < 2 || rwyOf(rw).id === H.on) && holdServes(k, rw) && !(APT.taxiCheck && APT.taxiCheck(ac, k));
  ac.depPick = was; return ok;
}
// a holding point typed for another runway in use for departures makes that its departure runway
function switchDepRwy(ac, hp){
  if (ac.kind !== 'DEP' || !ac.ground || hpFor(ac, hp, depRw(ac))) return;
  const rw = depRwys().find(r => r !== depRw(ac) && hpFor(ac, hp, r)); if (rw) ac.depPick = rw;
}
// any named holding point: a runway holding point or an intermediate one
const holdPt = id => HOLDS[id] ? { id, node: HOLDS[id].node, rwy: true } : IHPS[id] ? { id: IHPS[id].id, node: IHPS[id].node, rwy: false } : null;
// something on the pavement of the runway that rw names (either direction)
const onRunway = (o, rw) => o.onRwy && (o.rwyId || RWYS[0].id) === rwyOf(rw).id;
// multiple line-ups: departures lined up (or lining up) on the same runway at different points, the one furthest down
// the runway going first. luM: how far down the runway, in the take-off direction, one is or enters (metres)
const luM = o => { const rw = depRw(o), R = rwyOf(rw), dir = rw === R.lo ? 1 : -1, H = HOLDS[o.hp];
  return dir*R.mOf(!o.onRwy && H && GN[H.rwy] ? GN[H.rwy].p : [o.x, o.y]); };
const luOthers = ac => S.acs.filter(o => o !== ac && o.kind === 'DEP' && o.ground && (o.state === 'LINEUP' || o.state === 'LINEDUP' || o.luq || o.luAfter) && depRw(o) === depRw(ac));
const NUM_WORD = ['zero', 'one', 'two', 'three', 'four', 'five'];
// how many may be lined up on one runway at once, each from its own holding point: three at the big airports with long
// runways and several intersections (Heathrow, Gatwick, Manchester, JFK, Madrid, Sydney), two elsewhere
const LU_MAX = APT.luMax || (['EGLL', 'EGKK', 'EGCC', 'KJFK', 'LEMD', 'YSSY', 'LFPG', 'LTFM', 'YMML', 'YBBN', 'ZBAA'].includes(APT.icao) ? 3 : 2);
const luMaxWord = () => NUM_WORD[LU_MAX] || String(LU_MAX);
// why this one can't join those already lined up (or null)
const luFull = ac => { const o = luOthers(ac), same = o.find(x => x.hp && x.hp === ac.hp);
  return o.length >= LU_MAX ? `${o.slice(0, -1).map(x => x.cs).join(', ')} and ${o[o.length - 1].cs} are already lined up on runway ${depRw(ac)}` : same ? `${same.cs} is already lining up from ${ac.hp}` : null; };
// conditional line-up ("behind the landing A350, line up and wait behind"): the traffic on, or about to be on, this
// runway the same way round, a departure rolling or an arrival on short final or rolling out. passed: it is past the
// point where this one enters, so lining up now is safe; until then the departure waits at the holding point
const TYPE_SAY = { A19N: 'A319', A20N: 'A320', A21N: 'A321', A20: 'A320', A21: 'A321' };
const typeSay = t => TYPE_SAY[t] || (/^A3[12]\d$/.test(t) ? t : /^A3[3-8]\d$/.test(t) ? t.slice(0, 3) + '0' : /^B3\dM$/.test(t) ? 'Boeing 737 MAX' : /^B7\d/.test(t) ? `Boeing 7${t[2]}7` : /^E[12]\d\d$|^E[0-9]{2}[A-Z]?$/.test(t) ? 'Embraer' : /^CRJ/.test(t) ? 'CRJ' : /^DH8/.test(t) ? 'Dash 8' : /^AT[47]/.test(t) ? 'ATR' : t);
function luTraffic(ac){
  const rw = depRw(ac), R = rwyOf(rw), me = luM(ac), dir = rw === R.lo ? 1 : -1, same = o => Math.abs(angDiff(o.hdg, crsOf(rw))) < 60;
  let best = null;
  for (const o of S.acs) {
    if (o === ac) continue;
    const onR = o.onRwy && (o.rwyId || RWYS[0].id) === R.id && same(o);
    const kind = onR && o.state === 'TAKEOFF' ? 'departing' : onR && o.kind === 'ARR' && ['ROLLED', 'ROLLOUT', 'VACATING'].includes(o.state) ? 'landing'
      : o.kind === 'ARR' && o.airborne && o.mode === 'FINAL' && o.app === rw && o.state !== 'MISSED' && finalDist(o) < 5 ? 'landing' : null;
    if (!kind) continue;
    const T = { o, kind, passed: onR && dir*R.mOf([o.x, o.y]) > me + 150 };
    if (!best || (best.passed && !T.passed)) best = T;
  }
  return best;
}
// an aircraft crossing the runway well away from where a departure enters it: it can line up meanwhile (not take off)
const xFar = (o, ac) => { const rw = depRw(ac), R = rwyOf(rw); return o.ground && o.xing === R.id && Math.abs((rw === R.lo ? 1 : -1)*R.mOf([o.x, o.y]) - luM(ac)) > 150; };
// conditional crossing ("behind the landing A350, cross runway 27L behind"): the traffic on runway rid that has still
// to go past the crossing at m (metres along it): an aircraft on it, lined up, rolling or vacating, or an arrival on
// short final to it. Moving towards higher m when it points the runway's lo way
const xTraffic = (rid, m, skip) => { const R = rwyById(rid); return S.acs.filter(o => {
  if (o === skip) return false;
  if (o.kind === 'ARR' && o.airborne && o.mode === 'FINAL' && o.app && rwyOf(o.app).id === rid && o.state !== 'MISSED') return finalDist(o) < 5;
  if (!o.onRwy || (o.rwyId || RWYS[0].id) !== rid) return false;
  if (o.xing === rid && (o.state === 'TAXI' || o.state === 'TOW')) return false;   // crossing it too: occupying it, not going past
  const d = Math.abs(angDiff(o.hdg, crsOf(R.lo))) < 90 ? 1 : -1; return d*(R.mOf([o.x, o.y]) - m) < 200; }); };
const xClear = ac => { const X = ac.xAfter; return !X || !xTraffic(X.rid, X.m, ac).includes(X.o); };
// room to stop clear on the far side of runway R: nothing standing on the route just past the holding position there
// (a queue for a holding point backed up to it would leave the crossing aircraft stopped on the runway)
function roomPast(ac, rid){
  const P = ac.path ? ac.path.pts : [], k = P.findIndex(p => p.hs === rid); if (k < 0) return true;
  let j = k + 1; while (j < P.length && P[j].hs !== rid) j++; if (j >= P.length) return true;
  const want = (ac.perf.len || 40) + 40, pts = [P[j]];
  for (let i = j + 1, m = 0; i < P.length && m < want; i++) { const L = dist(...P[i-1], ...P[i])/M2NM, n = Math.ceil(L/10);
    for (let q = 1; q <= n; q++) pts.push([P[i-1][0] + (P[i][0]-P[i-1][0])*q/n, P[i-1][1] + (P[i][1]-P[i-1][1])*q/n]); m += L; }
  return !S.acs.some(o => o !== ac && o.ground && (o.gs || 0) < 5 && o.hsAt !== rid && !(o.onRwy && o.xing === rid) && pts.some(p => dist(o.x, o.y, ...p)/M2NM < 25));
}
// the traffic a conditional line-up waits for has gone by: past the entry, away (airborne, gone round), or off the runway
const luClear = ac => { const o = ac.luAfter; if (!o || !S.acs.includes(o) || o.state === 'MISSED') return true;
  if (o.kind === 'DEP' ? o.airborne : o.ground && !o.onRwy) return true;
  const rw = depRw(ac), R = rwyOf(rw); return o.onRwy && (rw === R.lo ? 1 : -1)*R.mOf([o.x, o.y]) > luM(ac) + 150; };
// runways in use for landing or departure: taxiing traffic holds short of these until cleared to cross
const rwysInUse = () => APT.activeRwys ? APT.activeRwys() : [S.rwy, depRw()];
const depRwys = () => APT.depRwys ? APT.depRwys() : [depRw()];
// ── Weather that slows the flow: low visibility procedures (RVR under 800 m or a cloud base under 200 ft; an airport may set
// its own APT.lvp) protect the ILS sensitive areas, so landings and departures need bigger gaps; a strong gusty crosswind
// slows the flow too. wxSlow() is the factor the controllers (ai.js) apply to every gap.
// the lowest visibility a departure may start in (an LVP-equipped airport sets APT.toVis)
const toVisMin = () => APT.toVis || 1000;
const wxLvp = () => APT.lvp ? !!APT.lvp(S.wx) : (S.wx.vis < 800 || S.wx.ceil < 200);
// ── Wind shifts. Now and then the wind veers or backs (a front, a sea breeze): the ATIS changes and the runway in use may
// have a tailwind. The player picks the new runway (the Flow buttons or Runways); an AI tower does it after a few minutes.
function windInit(level){
  S.wshift = level === 'off' || !level ? null : { level, next: rnd(...(level === 'often' ? [12, 25] : [25, 50]))*60, n: 0, auto: 0 };
}
function wxBest(){
  const c = windComp(S.wx, crsOf(S.rwy)), calm = S.wx.vrb || S.wx.spd < 4;
  if (calm || c.headG > -5) return null;   // the runway in use is fine
  let best = null;
  if (APT.rwyFor) { const r = APT.rwyFor(S.wx); if (r && r.land !== S.rwy) best = r.land; }
  else { const lo = windComp(S.wx, CRS_LO).head, hi = windComp(S.wx, CRS_HI).head, b = lo > hi ? RW_LO : RW_HI; if (b !== S.rwy) best = b; }
  return best;
}
// Crossing runways (Melbourne): a shift can leave the landing runway fine and put a tailwind on the departure one.
function depBest(){
  if (!APT.depWatch || S.wx.vrb || S.wx.spd < 4 || windComp(S.wx, crsOf(depRw())).headG > -5) return null;
  const d = APT.rwyFor(S.wx).dep; return d !== depRw() ? d : null;
}
function stepWindShift(){
  const W = S.wshift; if (!W || !S.running) return;
  if (W.auto && S.t >= W.auto) { W.auto = 0; const b = wxBest(); if (b && AI_SEATS.every(k => S.seats[k] === 'AI')) { setRwy(b); sys(`Tower (automatic): runway ${b} now in use for the wind.`); }
    const d = depBest(); if (d && AI_SEATS.every(k => S.seats[k] === 'AI')) setDepRwy(d); }
  if (S.t < W.next) return;
  W.n++; W.next = S.t + rnd(...(W.level === 'often' ? [20, 40] : [40, 70]))*60;
  const w = S.wx, calm = w.vrb || w.spd < 5, dir = calm ? Math.round(rnd(0, 360)/10)*10 : (Math.round((w.dir + (Math.random() < 0.5 ? -1 : 1)*rnd(70, 130))/10)*10 + 360) % 360 || 360;
  const spd = calm ? Math.round(rnd(10, 16)) : Math.max(w.spd, Math.round(rnd(9, 15))), gust = spd >= 14 && Math.random() < 0.5 ? spd + Math.round(rnd(6, 12)) : 0;
  const tok = String(dir).padStart(3, '0') + String(spd).padStart(2, '0') + (gust ? 'G' + gust : '') + 'KT';
  const raw = w.raw.replace(/\b(VRB|\d{3})\d{2,3}(G\d+)?KT\b/, tok);
  if (raw === w.raw) return;
  S.wx = parseMetar(raw); nextAtis(true);
  sys(`Wind shift: now ${String(dir).padStart(3, '0')}° ${spd}${gust ? ' gusting ' + gust : ''} kt. Information ${phonetic(S.atis)} is current.`, true);
  const b = wxBest();
  if (b) { sys(`Tailwind on runway ${S.rwy}: the wind now favours ${b}.`, true); W.auto = S.t + rnd(4, 8)*60; }
  else if (depBest()) { sys(`Tailwind on departure runway ${depRw()}: the wind now favours ${depBest()}.`, true); W.auto = S.t + rnd(4, 8)*60; }
  if (typeof renderAtis === 'function') renderAtis();
}
function wxXwind(){ try { return windComp(S.wx, crsOf(S.rwy)).crossG; } catch (e) { return 0; } }
const lvpFlow = () => typeof lvpNeeded === 'function' ? !!S.lvpOn : wxLvp();
const wxSlow = () => (lvpFlow() ? 1.5 : 1) * (wxXwind() >= 20 ? 1.15 : 1);
function wxLines(){
  const L = [];
  if (lvpFlow()) L.push(`Low visibility procedures: arrival and departure gaps about 50% wider, ${APT.lvpNote || 'ILS sensitive areas protected'}.`);
  if (wxLvp()) L.push('Fog: crews taxi slower.');
  const x = wxXwind(); if (x >= 20) L.push(`Crosswind ${Math.round(x)} kt (gusts) on ${S.rwy}: crews fly slower and the flow slows by about 15%.`);
  return L;
}

// ── Runway operations. Every runway end of a multi-runway airport can be set to Arrivals, Departures, Mixed or Closed
// (S.rops = { end: 'ARR'|'DEP'|'MIX'|'OFF' }; null = the airport's own flow). The overlay below feeds the airport's own
// runway hooks, so the rest of the game (approach, SIDs, holds, ground, AI) sees an ordinary configuration.
const ROPS_ON = RWYS.length > 1 && !APT.noRops;
const ropsEnds = ROPS_ON ? RW_ENDS.filter(e => !(APT.ropsSkip || []).includes(e)) : [];
const ropsGroup = e => APT.ropsGroup ? APT.ropsGroup(e) : 'A';
const ropsCan = (e, role) => role === 'OFF' || ((!APT.ropsCan || APT.ropsCan(e, role)) && (role === 'DEP' ? true : !!FINAL[e]));   // landing needs an approach (and some runways are one way only)
const ropsHdg = e => (parseInt(e, 10) % 36) * 10;
const ropsCompat = (a, b) => Math.abs(angDiff(ropsHdg(a), ropsHdg(b))) <= 50;       // opposite flows cannot both be live
const ropsOther = e => { const R = rwyOf(e); return e === R.lo ? R.hi : R.lo; };
const ropsList = role => ropsEnds.filter(e => S.rops && (S.rops[e] === role || S.rops[e] === 'MIX'));
const _rops0 = ROPS_ON ? { landRwyOf: APT.landRwyOf, depRwyOf: APT.depRwyOf, appRwys: APT.appRwys, depRwys: APT.depRwys, activeRwys: APT.activeRwys } : null;
// the modes as they stand: the custom set, else what the airport's flow is doing
function ropsModes(){
  if (S.rops) return { ...S.rops };
  const L = _rops0.appRwys ? _rops0.appRwys() : [S.rwy], D = _rops0.depRwys ? _rops0.depRwys() : [S.depRwy || S.rwy], m = {};
  for (const e of ropsEnds) { const l = L.includes(e), d = D.includes(e); m[e] = l && d ? 'MIX' : l ? 'ARR' : d ? 'DEP' : 'OFF'; }
  return m;
}
// one runway per aircraft from the live ones: its own airfield's, the one it would have had if that is live, else the quietest
function ropsPick(ac, role, own){
  const list = ropsList(role), key = role === 'ARR' ? 'ropsL' : 'ropsD';
  if (!list.length) return undefined;
  if (ac[key + 'V'] === S.ropsV && list.includes(ac[key])) return ac[key];
  let c = list; const g = own && ropsGroup(own); if (g) { const f = list.filter(e => ropsGroup(e) === g); if (f.length) c = f; }
  let pick;
  if (own && c.includes(own) && (c.length === 1 || APT.ropsPerAc)) pick = own;
  else {
    const load = e => S.acs.reduce((n, a) => n + (a !== ac && a.kind === ac.kind && a[key] === e && a[key + 'V'] === S.ropsV && (role === 'ARR' ? a.airborne && !a.onRwy : !a.airborne) ? 1 : 0), 0);
    pick = c.reduce((b, e) => b == null || load(e) < load(b) ? e : b, null);
  }
  ac[key] = pick; ac[key + 'V'] = S.ropsV; return pick;
}
if (ROPS_ON) {
  APT.landRwyOf = ac => { const o = _rops0.landRwyOf ? _rops0.landRwyOf(ac) : undefined; return S.rops && ac ? ropsPick(ac, 'ARR', o || S.rwy) : o; };
  APT.depRwyOf = ac => { if (S.rops && ac && ac.cto && ac.depRwy) return ac.depRwy; const o = _rops0.depRwyOf ? _rops0.depRwyOf(ac) : undefined; return S.rops && ac ? ropsPick(ac, 'DEP', o || S.depRwy || S.rwy) : o; };
  if (APT.arrRoute) { const ar = APT.arrRoute; APT.arrRoute = o => S.rops ? APT.landRwyOf(o) : ar(o); }
  APT.appRwys = () => S.rops ? ropsList('ARR') : _rops0.appRwys ? _rops0.appRwys() : [S.rwy];
  APT.depRwys = () => S.rops ? ropsList('DEP') : _rops0.depRwys ? _rops0.depRwys() : [depRw()];
  APT.activeRwys = () => S.rops ? ropsEnds.filter(e => S.rops[e] !== 'OFF') : _rops0.activeRwys ? _rops0.activeRwys() : [S.rwy, depRw()];
}
// a departure's route after its SID's initial climb: its own runway's SID where the airport has two departure runways
const exitRouteOf = ac => APT.exitRouteOf ? APT.exitRouteOf(ac) : EXIT_ROUTE[ac.gate];
const activeRwy = id => rwysInUse().some(r => rwyOf(r).id === id);
const rwyName = id => { const R = rwyById(id); return rwysInUse().find(r => rwyOf(r) === R) || R.lo + '/' + R.hi; };

// ── phraseology. ICAO (UK and European) wording unless the profile overrides it (APT.phr: New York uses the FAA's).
// a holding point's spoken name: "T3" is Tango 3
const hpWords = id => { id = id.replace(/~\d+$/, ''); return PHON[id] || id.replace(/^([A-Z]+)(\d+)$/, (m, l, d) => (PHON[l] || l) + ' ' + d); };
// push-back faces: the engine's two options are 'east' and 'west' (nose that way along the taxilane). An airport whose
// taxilanes run every which way (APT.faceHdg: the nose heading after the push) names them by the compass instead.
const COMPASS_WORDS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const compassWord = h => COMPASS_WORDS[Math.round(norm(h)/45) % 8];
const faceSay = (ac, f) => APT.faceHdg && ac.stand ? compassWord(APT.faceHdg(ac.stand, f)) : APT.faceWord(f);
// a typed PUSH direction (E, W, or with APT.faceHdg any compass point: the face whose nose heading is nearest)
function pushDir(ac, tok){
  const named = { E: 'east', EAST: 'east', W: 'west', WEST: 'west' }[tok];
  if (!APT.faceHdg || !ac.stand) return named;
  const H = { N: 0, NORTH: 0, NE: 45, E: 90, EAST: 90, SE: 135, S: 180, SOUTH: 180, SW: 225, W: 270, WEST: 270, NW: 315 }[tok];
  if (H == null) return undefined;
  return pushOpts(ac).map(o => o.f).sort((a, b) => Math.abs(angDiff(APT.faceHdg(ac.stand, a), H)) - Math.abs(angDiff(APT.faceHdg(ac.stand, b), H)))[0];
}
const PH = Object.assign({
  altim: () => `QNH ${S.wx.qnh}`,
  alt: (a, up) => [`${up ? 'climb' : 'descend'} ${altWords(a)}`, `${up ? 'climb' : 'descend'} ${altShort(a)}`],
  via: a => [`descend via the procedure to ${altWords(a)}`, `descending via the procedure, ${altShort(a)}`],
  speed: (s, ac) => [`speed ${s} knots`, `speed ${s}`],
  taxi: (ac, hp, vw) => [`taxi to holding point ${PHON[hp]}${viaWords(vw)}, runway ${depRw(ac)}, ${PH.altim()}`, `holding point ${PHON[hp]}${viaWords(vw)}, runway ${depRw(ac)}, ${PH.altim()}`],
  atHold: (ac, hp) => `holding point ${PHON[hp]}, ready for departure`,
  lineUp: (ac, hp) => { const lu = APT.lineUpWords ? APT.lineUpWords(hp) : 'line up and backtrack'; return [`via ${PHON[hp]}, ${lu} runway ${depRw(ac)}`, `${lu} runway ${depRw(ac)}`]; },
  cto: (ac, sid, chg) => [`${chg ? 'amended clearance, ' : ''}${sidSpoken(sid)} departure, runway ${depRw(ac)}, cleared for takeoff, ${windPhrase()}`, `${chg ? 'amended, ' : ''}${sidSpoken(sid)}, cleared for takeoff runway ${depRw(ac)}`],
  ctl: (ac, rw) => [`runway ${rw}, cleared to land, ${windPhrase()}`, `cleared to land runway ${rw}`],
  push: (ac, dn, face) => [`cleared to ${dn} via ${sidSpoken(ac.sid)} departure, climb ${altWords(APT.initClimb)}, squawk ${ac.sqk}, start-up and push back approved, facing ${faceSay(ac, face)}, ${PH.altim()}`,
    `cleared ${dn}, ${sidSpoken(ac.sid)}, ${altShort(APT.initClimb)}, squawk ${ac.sqk}, start and push approved facing ${faceSay(ac, face)}, ${PH.altim()}`],
  pull: (ac, st) => [`pull forward onto ${APT.standWord || 'stand'} ${st.id}, call me for push back`, `pulling forward onto ${APT.standWord || 'stand'} ${st.id}`],
  startReq: ac => `${APT.tower[0]}, stand ${ac.stand.id}, ${ac.perf.name} to ${ac.d}, information ${phonetic(S.atis)}, request start-up${driveOut(ac) ? '' : ' and push back'}`,
  checkIn: ac => `${APT.radar[0]}, ${greet()}, ${altShort(Math.round(ac.alt/100)*100)} descending ${altShort(ac.tgtAlt)}, inbound ${ac.route[0]}, information ${phonetic(S.atis)}`,
  depCall: ac => `${(APT.depRadar || APT.radar)[0]}, passing ${Math.round(ac.alt/100)*100} feet climbing ${altShort(ac.tgtAlt)}, ${ac.onSid && ac.sid ? sidSpoken(ac.sid) + ' departure' : 'heading ' + hdg3(ac.hdg)}`,
  cross: (ac, rw) => [`cross runway ${rw}`, `crossing runway ${rw}`],
  vacated: ac => `runway vacated via ${PHON[ac.exit] || ac.exit.replace(/~\d+$/, "")}, request taxi${ac.stand ? ' to stand ' + ac.stand.id : ''}`,
  taxiIn: (ac, st, vw) => [`taxi to stand ${st.id}${viaWords(vw)}`, `stand ${st.id}${viaWords(vw)}`],
  taxiHold: (ac, h, vw) => [`taxi to holding point ${hpWords(h.id)}${viaWords(vw)}`, `holding point ${hpWords(h.id)}${viaWords(vw)}`],
  atHoldPt: (ac, h) => `holding at ${hpWords(h.id)}`,
  holdShort: (ac, rw) => `holding short of runway ${rw}`
}, APT.phr || {});

// ═════════════════════════ R/T log & speech ═════════════════════════
const logEl = document.getElementById('log');
const zt = t => new Date(S.start + t*1000).toISOString().substr(11,8);
function log(cls, text, who, ac, ai){
  // an AI controller transmitting (ai.js), or a crew talking to one: marked AI and shown quieter
  if (aiCtx && (cls === 'atc' || cls === 'coord')) { aiCtx.said = true; who = 'AI ' + aiCtx.seat; }
  const div = document.createElement('div'); div.className = 'ln ' + cls + (aiCtx || ai ? ' ai' : '');
  // a line about one aircraft (a tug's tow request): click it to select that aircraft and centre the map on it
  if (ac) { div.classList.add('go'); div.title = 'Show ' + ac.cs + ' on the map'; div.onclick = () => { if (!S.acs.includes(ac) || typeof select !== 'function') return; select(ac); if (typeof centreOn === 'function') centreOn(ac); }; }
  const tm = document.createElement('span'); tm.className = 'tm'; tm.textContent = zt(S.t).slice(0,5);
  const wh = document.createElement('span'); wh.className = 'who'; wh.textContent = who || (cls === 'sys' || cls === 'bad' ? 'SYSTEM' : '');
  const tx = document.createElement('span'); tx.className = 'tx'; tx.textContent = text;
  div.append(tm, wh, tx);
  logEl.appendChild(div); while (logEl.childNodes.length > 300) logEl.removeChild(logEl.firstChild);
  // scrolled to the newest line once per frame, not per line: reading scrollHeight forces a layout of the whole log,
  // and a busy second (the AI controllers, a fast-forward) writes dozens of lines
  if (!logScroll) { logScroll = true; requestAnimationFrame(() => { logScroll = false; logEl.scrollTop = logEl.scrollHeight; }); }
}
let logScroll = false;
let voices = [];
function loadVoices(){ try { voices = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)); } catch(e) {} }
try { speechSynthesis.onvoiceschanged = loadVoices; loadVoices(); } catch(e) {}
function hash(s){ let h = 0; for (const c of String(s)) h = (h*31 + c.charCodeAt(0))|0; return Math.abs(h); }
function say(text, who){
  if (!S.voice || who === 'atc') return;   // your own transmissions are only written, never spoken
  if (aiCtx && !S.aiHear) return;   // the AI controllers' frequencies: heard only if you ask for them
  try {
    const u = new SpeechSynthesisUtterance(text.replace(/FL(\d+)/g, (m,a) => 'flight level '+a.split('').map(d=>DIG[d]).join(' ')).replace(/\bLINK(\w)\b/g, 'link $1'));
    if (voices.length) u.voice = who === 'atc' ? voices[0] : voices[1 + hash(who) % Math.max(1, voices.length-1)] || voices[0];
    u.rate = 1.15; u.pitch = who === 'atc' ? 1 : 0.8 + (hash(who) % 35)/100;
    speechSynthesis.speak(u);
  } catch(e) {}
}
function atc(ac, text){
  const line = `${spoken(ac.cs)}, ${text}`; log('atc', line, ac.freq === 'TWR' ? 'TOWER' : 'RADAR'); say(line, 'atc');
  chUse(chOf(ac), txDur(line), aiCtx ? 'AI' : 'ATC');
  if (S.recalls && S.recalls.length) S.recalls = S.recalls.filter(r => r.ac !== ac);   // its waiting call is answered by this
}
// ── the frequencies. Each position (Ground, Tower, Approach, Departure) is one radio channel, and only one station can
// transmit on it at a time: a transmission takes about as long as it would to say (2.7 words a second). A crew with
// something to say waits for a gap; when two crews jump into the same gap they block each other and both call again.
// CH[k].win keeps the last ten minutes of transmissions, for how busy the frequency is.
const CH = {};
const CH_WIN = 600;
const chOf = ac => (typeof seatOf === 'function' && seatOf(ac)) || (ac.freq === 'TWR' ? 'TWR' : 'APP');
const txDur = text => 0.6 + String(text).split(/\s+/).length/2.7;
function chUse(k, d, who){
  const c = CH[k] ||= { until: 0, who: '', win: [], peak: 0 };
  // (the AI controllers can say several things in one second; the queue never runs more than a few seconds ahead)
  const s = Math.min(Math.max(S.t, c.until), S.t + 6); c.until = Math.max(c.until, s + d); c.who = who || ''; c.win.push([s, d]);
  while (c.win.length && c.win[0][0] + c.win[0][1] < S.t - CH_WIN) c.win.shift();
  return s;
}
// the share of the last ten minutes (or of the session so far) the frequency was in use
function chOcc(k){
  const c = CH[k]; if (!c) return 0;
  const span = Math.min(CH_WIN, Math.max(60, S.t)), from = S.t - span; let b = 0;
  let end = -1e9;   // overlapping transmissions counted once
  for (const [s, d] of c.win) { const a = Math.max(from, s, end), e = Math.min(S.t, s + d); if (e > a) b += e - a; end = Math.max(end, s + d); }
  const o = clamp(b/span, 0, 1); if (S.t > 300 && o > c.peak) c.peak = o; return o;
}
const chBusy = k => CH[k] && CH[k].until > S.t + 0.05;
S.listeners.push(ev => { if (ev === 'start') for (const k in CH) delete CH[k]; });
// VHF is line of sight: an aircraft hears the field out to about 1.23 × (√its height + √the aerial's height) NM. Past
// three-quarters of that the signal is weak (readability two or three) and instructions are missed more often; past it,
// nothing gets through at all.
function rdyRatio(ac){
  if (ac.ground) return 0;
  const R = typeof RADAR_REF !== 'undefined' ? RADAR_REF : [0, 0];
  return Math.hypot(ac.x - R[0], ac.y - R[1])/(1.23*(Math.sqrt(Math.max(0, ac.alt)) + 12));
}
// ── similar callsigns. Two flights on one frequency whose callsigns sound alike (RYR1974 and RYR1978, BAW12 and EZY12)
// are marked on their strips, and now and then the wrong one takes an instruction: it reads it back with its own
// callsign and flies it. Listen to who reads back; put it right within a minute.
function csSimilar(a, b){
  if (a === b) return false;
  const pa = a.slice(0, 3), pb = b.slice(0, 3), na = a.slice(3), nb = b.slice(3);
  if (!/^[A-Z]{3}$/.test(pa) || !/^[A-Z]{3}$/.test(pb) || !na || !nb) return false;
  if (pa !== pb) return na === nb && na.length >= 2;
  if (na.length !== nb.length) return Math.min(na.length, nb.length) >= 2 && (na.startsWith(nb) || nb.startsWith(na));
  let diff = 0; for (let i = 0; i < na.length; i++) diff += na[i] !== nb[i];
  return diff <= 1 || (na.length >= 3 && [...na].sort().join('') === [...nb].sort().join(''));
}
let simCsT = 0; const simSaid = new Set();
function stepSimilarCs(){
  if (S.t - simCsT < 10) return; simCsT = S.t;
  // on the frequency: in the air, or moving or holding on the ground (not those still parked at their stands)
  const on = S.acs.filter(a => a.state !== 'PRE' && !outOfCtl(a) && seatOf(a) && (a.airborne || a.path || a.hsAt || a.onRwy));
  for (const a of on) a.simCs = null;
  for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) {
    const a = on[i], b = on[j]; if (chOf(a) !== chOf(b) || !csSimilar(a.cs, b.cs)) continue;
    a.simCs = b.cs; b.simCs = a.cs;
    const key = [a.cs, b.cs].sort().join('|');
    if (!simSaid.has(key) && !aiOwns(a) && !aiOwns(b)) { simSaid.add(key); sys(`Caution, similar callsigns on ${AI_NAME[chOf(a)] || chOf(a)}: ${a.cs} and ${b.cs}.`); }
  }
}
S.listeners.push(ev => { if (ev === 'start') { simSaid.clear(); simCsT = 0; } });
// the flight that takes an instruction meant for ac, if one does this time
function csTaker(ac, toks){
  if (aiCtx || !humanWorking() || !ac.airborne || !ac.simCs || toks.length > 2 || !toks.every(t => rbKind(t))) return null;
  const b = S.acs.find(x => x.cs === ac.simCs);
  if (!b || !b.airborne || b.emerg || b.csErr || aiOwns(b) || chOf(b) !== chOf(ac) || b.state === 'PRE' || b.mode === 'FINAL' || b.app) return null;
  return Math.random() < 0.12 ? b : null;
}
function stepCsErr(){
  for (const ac of S.acs) { const E = ac.csErr; if (E && S.t - E.t > 60) {
    ac.csErr = null; SC(ac).pts -= 15; SC(ac).infr++;
    sys(`${ac.cs} took the instruction meant for ${E.for} (similar callsigns) and nobody put it right: it is still flying it. Listen for who reads back.`, true);
  } }
}
const missP0 = ac => { const r = rdyRatio(ac); return r < 0.75 ? 0.04 : Math.min(0.6, 0.04 + (r - 0.75)*2.2); };
const missP = ac => missP0(ac) + (typeof eqMissAdd === 'function' ? eqMissAdd(ac) : 0);
// Unprompted calls (not read-backs) now and then collide with another station and are blocked; the crew calls again.
let inCmd = false, lastCallT = -99;
function pilot(ac, text, again){
  if (!inCmd && S.running && !ac.emerg && ac.state !== 'PRE') {
    const k = chOf(ac);
    // the frequency is in use: wait for the gap after it (a mayday does not wait)
    if (chBusy(k)) { (S.recalls ||= []).push({ at: CH[k].until + rnd(0.4, 2.5), ac, text, q: true, again }); return; }
    // a station we cannot hear (another sector's traffic on the same frequency) keys up at the same moment, now and then
    if (!again && Math.random() < 0.012) { blockedTx([{ ac, text }]); return; }
  }
  if (!inCmd) lastCallT = S.t;
  if (S.running) chUse(chOf(ac), txDur(text) + 1, ac.cs);
  const ai = !!aiCtx || aiOwns(ac), quiet = ai && !S.aiHear;
  const line = `${text}, ${spoken(ac.cs)}`; log('plt', line, ac.cs, null, ai); setTimeout(() => quiet || say(line, ac.cs), 300);
}
// two (or more) calls at once: a squeal, nobody heard, and each crew tries again a little later
function blockedTx(calls){
  const quiet = calls.every(c => aiOwns(c.ac) && !S.aiHear);
  if (!quiet) { log('blk', 'two stations transmitting at once, blocked', '· · ·', null, calls.every(c => aiOwns(c.ac))); }
  const k = chOf(calls[0].ac); chUse(k, 1.5, '');
  for (const c of calls) (S.recalls ||= []).push({ at: S.t + rnd(4, 14), ac: c.ac, text: c.text, again: true });
}
function sys(text, bad){ if (aiCtx) return; log(bad ? 'bad' : 'sys', text); }   // an AI instruction that doesn't work is just not given
// landline coordination with Sevilla / Casablanca (not on the frequency)
function coord(text, who){ log('coord', text, who); say(text, 'tel:' + who); }
// departures need a release from the next unit before take-off, unless the airport only asks for some (APT.needRel:
// New York calls for release only on flights under a flow restriction)
const needRel = ac => !APT.needRel || APT.needRel(ac);
// the altitude a SID climbs to (Gatwick: each SID's own stop altitude), otherwise the airport's initial climb
// the restrictions an aircraft is flying, for the flight panel: the procedure's own where the airport has them (APT.procRestr:
// Heathrow's chart levels), then the standing speed rules
function restrLines(ac){
  const L = [];
  if (ac.kind === 'DEP' && ac.sid) L.push(`${sidSpoken(ac.sid)}: climb to ${altShort(sidTop(ac))} initially`);
  if (APT.procRestr) { try { L.push(...APT.procRestr(ac)); } catch (e) {} }
  L.push('250 kt max below FL100' + (APT.inHg ? ', 200 kt max within 4 NM below 2,500 ft' : ''));
  if (ac.kind === 'ARR') L.push('Holds: 230 kt max (below FL140)');
  return L;
}
const sidTop = ac => ac.clrAlt || (APT.sidAlt && ac.sid ? APT.sidAlt(ac) : APT.initClimb);
function requestRelease(ac){
  const who = relUnit(ac), sid = sidName(ac.gate, depRw(ac), ac);
  ac.rel = { st: 'REQ', at: S.t + rnd(35, 110) };
  coord(`${who}, ${APT.coordName}, request release ${ac.cs}, ${ac.t} to ${ac.d}, ${sid}, runway ${depRw(ac)}`, APT.coordName.toUpperCase());
}
function stepRelease(ac){
  const R = ac.rel, who = relUnit(ac);
  if (R.st === 'REQ' && S.t >= R.at) {
    if (Math.random() < 0.2) { const t = S.t + rnd(120, 240); R.nb = t + (60 - ((S.start/1000 + t) % 60)); }   // not before a whole minute
    R.st = 'OK'; R.until = (R.nb || S.t) + 600;
    coord(`${APT.coordName}, ${who}, ${ac.cs} released${R.nb ? ', not before ' + zt(R.nb).slice(0,5) : ''}, valid until ${zt(R.until).slice(0,5)}`, who.toUpperCase());
    if (S.sel === ac) renderSel();
  }
  if (R.st === 'OK' && ac.ground && !ac.cto && S.t > R.until) { R.st = 'EXP'; sys(`${ac.cs}: the ${who} release has expired. Request a new one with REL.`, true); if (S.sel === ac) renderSel(); }
}
const altWords = a => a > APT.ta ? 'flight level '+Math.round(a/100) : 'altitude '+a.toLocaleString('en-GB')+' feet';
const altShort = a => a > APT.ta ? 'FL'+Math.round(a/100) : a.toLocaleString('en-GB')+' feet';
const hdg3 = h => String(Math.round(h) % 360 || 360).padStart(3,'0');

// ═════════════════════════ aircraft ═════════════════════════
let sqk = 4610;
// two flights with the same callsign on frequency at once (a timetable day can list one twice): the later one gets a
// letter on the end, as real ATC would have it changed, so every instruction reaches the aircraft it was meant for
const uniqCs = (cs, me) => { if (typeof cs === 'string') cs = cs.replace(/\s+/g, '').toUpperCase();   // a callsign with a space in it (CAR 9) can't be typed as a command: close it up (CAR9)
  const used = c => S.acs.some(o => o !== me && o.cs === c);
  if (!cs || !used(cs)) return cs; for (const L of 'ABCDEFGHJK') if (!used(cs + L)) return cs + L; return cs; };
class Aircraft {
  constructor(f){
    Object.assign(this, f); this.cs = uniqCs(f.cs, this);
    this.perf = TYPES[f.t]; this.hist = []; this.histT = 0; this.track = [];
    this.mode = 'NAV'; this.route = []; this.turnDir = 0; this.tgtSpd = null; this.spdAssigned = false;
    this.app = null; this.ctl = false; this.cto = false; this.ground = false; this.onRwy = false; this.path = null;
    this.state = ''; this.need = null; this.handed = false; this.freq = 'RAD';
    this.ias = 0; this.alt = 0; this.vs = 0; this.hdg = 0; this.gs = 0; this.trk = 0; this.tgtAlt = null; this.cleared = null;
    this.sqk = String(sqk++).replace(/[89]/g, '7');
  }
  unit(){ return this.freq === 'TWR' ? APT.tower[0] : APT.radar[0]; }
  get airborne(){ return !this.ground; }
}

// arrivals show on radar about 35 NM beyond the boundary as pending tracks (not on frequency, no control) and call
// Gibraltar Radar when they reach the entry point inside the radar rings
const PRE_NM = 35, PRE_LEAD = 6.5*60;
// where a pending arrival waits beyond its entry point: along the entry's own bearing, unless its origin is close in (Glasgow for Belfast), when it
// sits just short of that airport on the line to it, so it is never spawned beyond where it came from and made to double back
function preVec(f){
  const e = ENTRY[f.gate], L = Math.hypot(e[0] - RADAR_REF[0], e[1] - RADAR_REF[1]), u = [(e[0] - RADAR_REF[0])/L, (e[1] - RADAR_REF[1])/L];
  const A = typeof AP !== 'undefined' && f.o && AP[f.o]; if (!A || typeof llxy !== 'function') return { u, nm: PRE_NM };
  const o = llxy(A[0], A[1]), od = Math.hypot(o[0] - RADAR_REF[0], o[1] - RADAR_REF[1]);
  if (APT.preToOrigin) { const de = Math.hypot(o[0] - e[0], o[1] - e[1]); if (de > 20) return { u: [(o[0] - e[0])/de, (o[1] - e[1])/de], nm: clamp(de - 6, 6, PRE_NM) }; }   // straight in from where it came from, however the entry sits (Geneva: BENOT is north-east, London and Paris north-west)
  if (od > L + PRE_NM + 30 || od < 5) return { u, nm: PRE_NM };
  const u2 = [(o[0] - RADAR_REF[0])/od, (o[1] - RADAR_REF[1])/od];
  if (Math.abs(angDiff(brg(0, 0, ...u), brg(0, 0, ...u2))) > 70) return { u, nm: PRE_NM };
  return { u: u2, nm: clamp(od - L - 4, 6, PRE_NM) };
}
const greet = () => { const h = ((new Date(S.start + S.t*1000).getUTCHours() + tzOffH(S.start + S.t*1000)) % 24 + 24) % 24; return h < 12 ? 'good morning' : h < 18 ? 'good afternoon' : 'good evening'; };
function spawnArrival(f){
  const ac = new Aircraft(f); ac.kind = 'ARR';
  const e = ENTRY[f.gate], first = WP[ARR_ROUTE[f.gate][arrKey(f)][0]];
  const left = f.m*60 - S.t;
  if (f.m > 0 && left > 5) { // pending: outside the boundary, inbound to the entry point
    const { u, nm } = preVec(f), frac = clamp(left/PRE_LEAD, 0, 1);
    ac.x = e[0] + u[0]*nm*frac; ac.y = e[1] + u[1]*nm*frac;
    // another pending track on top of it (the same minute, or two flows sharing the entry point): in trail, 8 NM behind
    for (let k = 0; k < 6 && S.acs.some(o => o.state === 'PRE' && Math.hypot(o.x - ac.x, o.y - ac.y) < 5); k++) { ac.x += u[0]*8; ac.y += u[1]*8; }
    ac.alt = ENTRY_ALT[f.gate] + (PRE_ALT[f.gate] - ENTRY_ALT[f.gate])*frac; ac.ias = 300; ac.gs = 330;
    // flying the track to the entry point with the wind allowed for: the nose points off the track by the drift angle
    { const trk = brg(ac.x, ac.y, ...e), Wd = windAt(ac.alt), tas = ac.ias*(1 + ac.alt/1000*0.018) || 1, cw = Wd[0]*Math.cos(trk*D2R) - Wd[1]*Math.sin(trk*D2R);
      ac.trk = trk; ac.hdg = norm(trk - Math.asin(clamp(cw/tas, -0.5, 0.5))*R2D); }
    ac.state = 'PRE'; ac.preAt = f.m*60; ac.route = []; ac.freq = 'PRE';
    S.acs.push(ac); emit('spawn', ac);
    return ac;
  }
  const d0 = f.m === 0 ? 0.55 : 0;                     // the first arrival starts part-way in
  ac.x = e[0] + (first.p[0]-e[0])*d0; ac.y = e[1] + (first.p[1]-e[1])*d0;
  ac.alt = d0 ? (APT.firstAlt ? APT.firstAlt(f.gate) : 9000) : ENTRY_ALT[f.gate];
  // another arrival already starting there (busy hours: New York, where two arrival flows share an entry fix):
  // this one starts 8 NM further out and 1,000 ft higher, as many times as it takes to be clear of everyone
  { const L = Math.hypot(e[0] - RADAR_REF[0], e[1] - RADAR_REF[1]), u = [(e[0] - RADAR_REF[0])/L, (e[1] - RADAR_REF[1])/L];
    for (let k = 0; k < 6 && entryBusy(ac, [ac.x, ac.y], ac.alt, 8, 3000); k++) { ac.x += u[0]*8; ac.y += u[1]*8; ac.alt += 1000; } }
  S.acs.push(ac);
  makeInbound(ac);
  ac.legFrom = [e[0], e[1]]; ac.legW = WP[ac.route[0]];   // it flies the published leg from the entry point, not a line from where it appeared
  emit('spawn', ac);
  return ac;
}
function makeInbound(ac, keepAlt){
  const first = WP[ARR_ROUTE[ac.gate][arrKey(ac)][0]];
  ac.tgtAlt = ac.cleared = keepAlt ? Math.round(ac.alt/100)*100 : APT.inboundAlt(ac.gate); ac.freq = 'RAD';
  ac.state = 'INBOUND';
  ac.route = ARR_ROUTE[ac.gate][arrKey(ac)].slice();
  // handed over at (or just short of) the route's first fix: that fix is behind it now, so it flies on to the next one
  // rather than turning round for it (a heading of 000 when it sits on the fix itself, then a loop back)
  while (ac.route.length > 1 && WP[ac.route[0]] && dist(ac.x, ac.y, ...WP[ac.route[0]].p) < 2) ac.route.shift();
  const to = WP[ac.route[0]] || first;
  ac.ias = 260; if (!ac.fromPre && dist(ac.x, ac.y, ...to.p) > 0.2) ac.hdg = brg(ac.x, ac.y, ...to.p); ac.trk = ac.hdg;   // (one handed over from outside keeps flying its heading and turns onto the first leg, no snap)
  if (Math.random() < 0.04 && !ac.emerg) { pilot(ac, `${APT.radar[0]}, ${ac.cs}, radio check`); ac.need = 'Radio check'; ac.rcReq = true; }
  else { pilot(ac, PH.checkIn(ac)); ac.need = 'Initial call'; }
}
// someone already near this point (within nm) and level with it (within ft): a new arrival can't be handed over there yet
const entryBusy = (ac, p, alt, nm = 6, ft = 1000) => S.acs.some(o => o !== ac && o.airborne && o.state !== 'PRE' && Math.hypot(o.x - p[0], o.y - p[1]) < nm && Math.abs(o.alt - alt) < ft);
function stepPending(ac, dt){
  const e = ENTRY[ac.gate], d = dist(ac.x, ac.y, ...e);
  // the previous sector hands it over in trail: it slows down outside the entry point until the one ahead has moved on
  const busy = d < 15 && entryBusy(ac, e, ENTRY_ALT[ac.gate], 8, 3000);   // 8 NM in trail, whatever the one ahead is descending to
  // held, or slotted later on the Flights board: the previous sector holds it where it is (a rate-one orbit) until it is
  // due to fly the rest of the way in
  // Early: the previous sector takes the time off with speed first, the way real controllers do (anywhere from 330 kt
  // down to 220 kt over the ground), and only when that isn't enough does it hold, and then not as a loop wherever the
  // aircraft happens to be but in a racetrack on its inbound line. Speed changes about 1 kt a second (an airliner at
  // these levels), never snapped, and the heading turns at rate one (3° a second), never jumps.
  const left = ac.preAt - S.t, want = left > 5 ? d/left*3600 : 330;   // the ground speed that gets it there on time
  const hold = ac.slotHold || (!busy && want < 215 && left > 60);
  if (ac.slotHold) ac.preAt = Math.max(ac.preAt, S.t + d/Math.max(220, ac.gs)*3600);
  const tgt = busy ? 200 : hold ? 220 : clamp(want, 220, 330);
  ac.gs += clamp(tgt - ac.gs, -1.2*dt, 1.0*dt);
  const inb = brg(ac.x, ac.y, ...e);
  if (hold) {
    // a racetrack: away from the entry point for a minute and a half, a rate-one turn back, inbound, and round again
    if (!ac.pHold) ac.pHold = { inb, out: true, t: 0 };
    const H = ac.pHold; H.t += dt;
    const leg = H.out ? norm(H.inb + 180) : H.inb, turning = Math.abs(angDiff(ac.hdg, leg)) > 2;
    if (turning) ac.hdg = norm(ac.hdg + Math.sign(angDiff(ac.hdg, leg) || 1)*Math.min(3*dt, Math.abs(angDiff(ac.hdg, leg))));
    else { ac.hdg = leg; if (H.t > (H.out ? 90 : 60)) { H.out = !H.out; H.t = 0; } }
    ac.trk = ac.hdg; ac.vs = 0; ac.holding = true;
    const m = ac.gs/3600*dt; ac.x += Math.sin(ac.hdg*D2R)*m; ac.y += Math.cos(ac.hdg*D2R)*m;
    return;
  }
  ac.holding = false; ac.pHold = null;
  const mv = ac.gs/3600*dt;
  { const dh = angDiff(ac.hdg, inb); ac.hdg = norm(ac.hdg + Math.sign(dh)*Math.min(3*dt, Math.abs(dh))); ac.trk = ac.hdg; }
  if (busy && d <= mv + 0.5 && S.t < ac.preAt + 600) return;   // waits at the boundary (at most ten minutes)
  // running late (slower than planned, or turning back out of a hold): its call comes later, it isn't jumped forward
  if (!busy && ac.preAt < S.t + d/Math.max(200, ac.gs)*3600 - 30) ac.preAt = S.t + d/Math.max(200, ac.gs)*3600;
  if (busy ? S.t >= ac.preAt + 600 : d <= mv + 0.05 || (S.t >= ac.preAt + 90 && d < 3)) {
    // still blocked after the wait: handed over 1,000 ft above the traffic, and it stays there until you descend it
    ac.x = e[0]; ac.y = e[1]; ac.alt = ENTRY_ALT[ac.gate]; let up = false; while (entryBusy(ac, e, ac.alt)) { ac.alt += 1000; up = true; }
    ac.fromPre = true; makeInbound(ac, up); ac.legFrom = [e[0], e[1]]; ac.legW = WP[ac.route[0]] || null; return;
  }
  // along its heading while it is still turning back onto the inbound line (out of a hold), straight in once it is on it
  if (Math.abs(angDiff(ac.hdg, inb)) > 5) { ac.x += Math.sin(ac.hdg*D2R)*mv; ac.y += Math.cos(ac.hdg*D2R)*mv; }
  else { ac.x += (e[0] - ac.x)/d*mv; ac.y += (e[1] - ac.y)/d*mv; }
  const togo = Math.max(1, ac.preAt - S.t); ac.alt = Math.max(ENTRY_ALT[ac.gate], ac.alt - (ac.alt - ENTRY_ALT[ac.gate])*dt/togo);
  ac.vs = -(ac.alt - ENTRY_ALT[ac.gate])/togo*60;
}
function spawnDeparture(f){
  const ac = new Aircraft(f); ac.kind = 'DEP'; ac.freq = 'TWR';
  const wantSouth = isMil(ac);
  const st = STANDS.find(s => s.id === f.stand && standFree(s, ac)) || (APT.standFor && APT.standFor(ac)) || STANDS.find(s => standFree(s, ac) && (wantSouth ? s.area === 'south' : s.area !== 'south')) || STANDS.find(s => standFree(s, ac));
  if (!st) return null;
  st.occ = ac; ac.stand = st;
  ac.x = st.p[0]; ac.y = st.p[1]; ac.hdg = st.hdg;
  ac.ground = true; ac.alt = gElev(ac); ac.state = 'PARKED';
  ac.reqAt = S.t + (f.m === 0 ? 8 : rnd(10, 40));
  S.acs.push(ac);
  emit('spawn', ac);
  return ac;
}
const isBiz = ac => ac.perf.wake === 'L' || ac.t === 'GLF6' || ac.t === 'C56X';
// an aircraft already on the ground when the session opens. Airliners with a long wait sit on a remote stand (south or
// north apron) and are towed to a terminal stand about 35 minutes before departure for the turnaround.
function spawnResident(f){
  const ac = new Aircraft(f); ac.freq = 'TWR'; ac.ground = true; ac.alt = gElev(ac);
  const wait = f.depM == null ? Infinity : f.depM;
  const hg = hangarFor(ac, f);
  if (hg) {   // stored in a hangar: towed out to a stand before it leaves
    hg.occ = ac; ac.stand = hg; ac.x = hg.p[0]; ac.y = hg.p[1]; ac.hdg = hg.hdg;
    if (f.depM == null) { ac.kind = 'ARR'; ac.state = 'ONSTAND'; ac.doneAt = Infinity; }
    else { ac.kind = 'DEP'; ac.state = 'PARKED'; ac.reqAt = Math.max(8, (f.depM - 6)*60); ac.tow = { at: Math.max(20, (f.depM - 60)*60), pref: f.stand }; }
    S.acs.push(ac); emit('spawn', ac);
    return ac;
  }
  const remote = !isMil(ac) && !isBiz(ac) && wait > 45;
  const order = isMil(ac) ? ['south'] : isBiz(ac) ? ['north', 'civil'] : remote ? (APT.remoteAreas || ['south', 'north', 'civil']) : ['civil', 'north'];
  const byTerm = APT.standFor && !(remote && APT.remoteAreas);   // the airline's terminal (New York; Gatwick unless it waits on a remote stand)
  let st = (!remote || byTerm) && f.stand && STANDS.find(s => s.id === f.stand && standFree(s, ac));
  if (!st && byTerm) st = APT.standFor(ac);
  if (!st && remote && APT.remoteAreas && APT.prefArea) {   // the free remote stand nearest its airline's terminal, so the tow in is short
    const T = STANDS.filter(APT.prefArea(ac).has), c = T.length ? T.reduce((a, s) => [a[0] + s.p[0]/T.length, a[1] + s.p[1]/T.length], [0, 0]) : null;
    if (c) st = STANDS.filter(s => standFree(s, ac) && APT.remoteAreas.includes(s.area)).sort((a, b) => dist(...a.p, ...c) - dist(...b.p, ...c))[0];
  }
  for (const a of order) if (!st) st = STANDS.find(s => standFree(s, ac) && s.area === a);
  if (!st && remote && APT.remoteAreas) st = (APT.standFor && APT.standFor(ac)) || STANDS.find(s => standFree(s, ac) && s.area === 'civil');   // remote stands full: it waits at a gate
  if (!st) return null;
  st.occ = ac; ac.stand = st; ac.x = st.p[0]; ac.y = st.p[1]; ac.hdg = st.hdg;
  if (f.depM == null) { ac.kind = 'ARR'; ac.state = 'ONSTAND'; ac.doneAt = Infinity; }
  else { ac.kind = 'DEP'; ac.state = 'PARKED'; ac.reqAt = Math.max(8, (f.depM - 6)*60); if (remote && st.area !== 'civil') ac.tow = { at: Math.max(20, (f.depM - 35)*60), pref: f.stand }; }
  S.acs.push(ac); emit('spawn', ac);
  return ac;
}
// hangars (APT.hangars, where the airport has them): stand-like places an aircraft can be stored in at the start of a
// session. It is out of sight until the tug calls to tow it out, an hour before off-blocks (remote stands: 35 minutes).
const HANGARS = (APT.hangars || []).map(h => { const p = rm(...h.in), lp = rm(...h.door); return { id: h.id, name: h.name, p, lp, node: h.node, hdg: brg(...p, ...lp), area: 'hangar', occ: null, hg: h }; });   // parked facing the doors
const inHangar = ac => !!(ac.stand && ac.stand.area === 'hangar' && (ac.state === 'PARKED' || ac.state === 'ONSTAND'));
const towLead = ac => ac.stand && ac.stand.area === 'hangar' ? 60 : 35;
function hangarFor(ac, f){
  const wait = f.depM == null ? Infinity : f.depM;   // staying for the day, or leaving 75 minutes or more from now
  if (wait < 75) return null;
  return HANGARS.find(h => !h.occ && h.hg.fits(ac)) || null;
}
// after an arrival is on stand it becomes its own turnaround departure (new callsign), or stays parked
function turnRound(ac){
  const tr = ac.turn && !ac.turn.cancel ? ac.turn : null;   // cancelled on the Flights board: it stays parked
  if (!tr) { ac.doneAt = ac.stand ? Infinity : S.t + 120; return; }
  const was = ac.cs;
  Object.assign(ac, { cs: uniqCs(tr.cs, ac), kind: 'DEP', d: tr.d, gate: gateFor(tr.d), o: undefined, state: 'PARKED', need: null, freq: 'TWR', turn: null,
    app: null, ctl: false, checked: false, shearChecked: false, warnedCtl: false, warned15: false, warned10: false, pushed: false, leftStand: false,
    hp: null, cto: false, exit: null, backtrack: false, taxiVia: [], face: null, held: false, handed: false, onRwy: false, path: null, xok: null, xing: null, xcross: null, hsAt: null });
  ac.reqAt = Math.max(S.t + 20*60, (tr.depM - 6)*60);
  sys(`${was} is on stand ${ac.stand ? ac.stand.id : ''} and turns round as ${tr.cs} to ${tr.d}, off-blocks ${tr.at}Z.`);
  emit('turnround', ac);
}
// a tow is moved like a taxiing aircraft: off a stand the tug first pushes it back onto the lane, the way that leaves it
// facing its route, then tows it nose first along the taxiways under the taxi rules (no turning round on a taxiway, the
// junction turn limits, steered round the corners), and in along the destination stand's lead-in line (into a hangar,
// through its doors). From a hangar it comes out through the doors; held at a holding point, it goes on from there.
// o.hold: only as far as that holding point; o.via: keep to those taxiways where it can. null: no way there.
function towPlan(ac, to, o = {}){
  const from = ac.stand, held = ac.state === 'TOW' && ac.towNode, end = o.hold ? o.hold.node : to.node;
  if (!held && from.area === 'south' && to.area !== 'south') return null;   // Gibraltar: across the runway at Charlie (towPath)
  const pen = o.via && o.via.length ? viaPen(o.via) : o.avoid ? e => e.tw === o.avoid ? 6 : 1 : undefined;
  const outB = o.hold || to.area === 'hangar' ? null : brg(...to.lp, ...to.p);
  // the way it is facing, onto the stand's lead-in where it can; failing that, round a block by any way (a tug can)
  const go = (n, face) => (outB != null && face != null && route(n, end, pen, face, outB)) || (face != null && route(n, end, pen, face)) || route(n, end, pen);
  let push = null, r = null;
  if (held) r = go(ac.towNode, ac.hdg);
  else if (from.area === 'hangar') { const n = GN[from.node].p; r = go(from.node, dist(...from.lp, ...n) > 5/1852 ? brg(...from.lp, ...n) : from.hdg); }
  else for (const f of ['east', 'west']) {
    let pp; try { pp = pushPath(ac, f); } catch(e) { continue; } if (!pp || !pp.length) continue;
    const e = pp[pp.length-1], h = brg(...e, ...(pp.length > 1 ? pp[pp.length-2] : from.p)), n = GN[from.node].p, b = brg(...e, ...n);
    const rr = go(from.node, dist(...e, ...n) > 10/1852 && Math.abs(angDiff(h, b)) < 90 ? b : h);
    if (rr && (!r || pathLen(rr.nodes) < pathLen(r.nodes))) { r = rr; push = pp; }
  }
  if (!r) return null;
  const pts = r.nodes.map(id => GN[id].p);
  if (held && pts.length > 1 && dist(ac.x, ac.y, ...pts[0]) < 3/1852) pts.shift();
  // pushed past the lane node already: on from there, not back to it
  if (push && pts.length > 1) { const e = push[push.length-1], h = brg(...e, ...(push.length > 1 ? push[push.length-2] : from.p));
    if (Math.abs(angDiff(h, brg(...e, ...pts[1]))) < 90 && Math.abs(angDiff(h, brg(...e, ...pts[0]))) > 90) pts.shift(); }
  if (!o.hold) { if (to.area === 'hangar') { const q = [to.lp[0], to.lp[1]]; q.tight = true; pts.push(q); } pts.push(to.p); }
  return { push, pts, r, inR: !o.hold && to.area !== 'hangar' ? standInR(pts, to) : undefined };
}
// the whole of the tow's route, for the map
function towPath(ac, to, o = {}){
  const P = towPlan(ac, to, o); if (P) return [...(P.push || []), ...P.pts];
  if (o.hold || ac.state === 'TOW' || ac.stand.area !== 'south') return null;
  return towPathSouth(ac, to);
}
// Gibraltar's south apron: across the runway from Charlie to Alpha, the tug turning it tightly round the corners
function towPathSouth(ac, to){
  const from = ac.stand, pts = [from.lp], add = r => { if (r) for (const id of r.nodes.slice(1)) pts.push(GN[id].p); };
  add(route(from.node, HOLDS.C.node)); pts.push(GN[HOLDS.C.rwy].p, ...filOut('C', 'E'), ...filIn('A', 'W'), GN[HOLDS.A.rwy].p, GN[HOLDS.A.node].p); add(route(HOLDS.A.node, to.node));
  if (to.area === 'hangar') { const q = [to.lp[0], to.lp[1]]; q.tight = true; pts.push(q); }   // into a hangar: through the doors
  pts.push(to.p);
  return pts;
}
// the routings a tug can take to its destination: the shortest, then the shortest avoiding each taxiway on it (up to three)
function towOptions(ac){
  const to = ac.tow && ac.tow.to; if (!to) return [];
  const best = towPlan(ac, to); if (!best) return [];   // across the runway at Charlie: one way only
  const res = [], seen = new Set(), L0 = pathLen(best.r.nodes) || 1e-9;
  const add = P => { if (!P) return; const r = P.r; r.len = pathLen(r.nodes); r.via = viaOf(r.tws).filter(t => t !== 'APRON'); const k = r.via.join(' '); if (seen.has(k) || new Set(r.via).size < r.via.length || r.len > L0*1.8 + 0.05) return; seen.add(k); res.push(r); };   // not one that leaves a taxiway and comes back to it
  add(best);
  for (const tw of [...new Set(best.r.tws)].filter(t => t !== 'APRON')) { if (res.length === 3) break; add(towPlan(ac, to, { avoid: tw })); }
  return res.sort((a, b) => a.len - b.len);
}
const TOW_KT = 8;   // a tug's towing speed
function stepTows(){
  for (const ac of S.acs) {
    if (!ac.tow || ac.state !== 'PARKED' || ac.tow.asked || S.t < ac.tow.at) continue;
    // from a hangar: the stand areas that hangar serves, in order; from a remote stand: the civil apron
    // a stand change from the Flights board (only): that stand and no other, once it is free
    const H = ac.stand.area === 'hangar' && ac.stand.hg, areas = H ? (typeof H.to === 'function' ? H.to(ac) : H.to || []) : ['civil'];
    let to = ac.tow.pref && STANDS.find(s => s.id === ac.tow.pref && !s.occ && !s.noUse && (ac.tow.only || areas.includes(s.area)));
    if (!to && !ac.tow.only && H && H.pick) to = H.pick(ac);   // New York: a gate at the airline's terminal
    if (!to && !ac.tow.only && !H && APT.remoteAreas && APT.standFor) to = APT.standFor(ac);   // Gatwick: from a remote stand to its terminal
    if (!ac.tow.only) for (const a of areas) if (!to) to = STANDS.find(s => !s.occ && !s.noUse && s.area === a);
    if (!to) { ac.tow.at = S.t + 120; continue; }
    towCall(ac, to);
  }
}
const towDest = to => to.area === 'hangar' ? to.name : `${to.area === 'remote' ? (APT.remoteWord && APT.remoteWord(to)) || 'remote ' + (APT.standWord || 'stand') : APT.standWord || 'stand'} ${to.id}`;
function towCall(ac, to){
  to.occ = ac; ac.tow.to = to; ac.tow.asked = true; ac.need = 'Request tow';
  const H = ac.stand.area === 'hangar' && ac.stand.hg, cross = ac.stand.area === 'south', at = H ? `in ${H.name}` : `on ${APT.standWord || 'stand'} ${ac.stand.id}`;
  log('plt', `${APT.tower[0]}, tug with ${ac.cs} ${at}, request tow to ${towDest(to)}${cross ? ', crossing the runway from Charlie to Alpha' : ''}`, 'TUG', ac);
  say(`${APT.tower[0]}, tug with ${spoken(ac.cs)} ${at}, request tow to ${towDest(to)}`, 'tug');
}
// random tows (not in exercises): a parked aircraft with a long wait is towed off its gate to a remote stand or a
// hangar to free the gate, and towed back about 35 minutes (from a hangar, an hour) before off-blocks; or it is moved
// to another gate at the same terminal. Every airport has them; busier ones (more stands) see more. Each needs your approval.
const TOW_RATE = APT.towRate ?? Math.min(6, Math.max(1, STANDS.length/20));   // random tows an hour
const towLen = (a, b) => { if (a === b) return 0; const r = route(a, b); return r ? pathLen(r.nodes) : Infinity; };   // NM
// the nearest of these free places (by straight line, then by the taxi route), or one of the nearest few at random
function nearestFree(ac, list, spread){
  const from = ac.stand, c = list.filter(s => s !== from && standFree(s, ac)).sort((a, b) => dist(...a.p, ...from.p) - dist(...b.p, ...from.p)).slice(0, spread ? 6 : 4)
    .map(s => [s, towLen(from.node, s.node)]).filter(([, L]) => L < 3.5).sort((a, b) => a[1] - b[1]);
  if (!c.length) return null;
  return (spread ? c[Math.floor(Math.random()*c.length)] : c[0])[0];
}
function randomTowFor(ac){
  const st = ac.stand, wait = ac.state === 'ONSTAND' ? Infinity : ac.reqAt - S.t;   // seconds until the crew calls
  if (!st || st.area === 'hangar' || st.area === 'south' || (APT.remoteAreas || []).includes(st.area)) return null;
  const off = [];   // off the gate: a remote stand, or a hangar that takes it and serves this apron
  if (wait > 80*60 && APT.remoteAreas) off.push(...STANDS.filter(s => APT.remoteAreas.includes(s.area)));
  if (wait > 120*60) off.push(...HANGARS.filter(h => h.hg.fits(ac) && (!h.hg.to || (typeof h.hg.to === 'function' ? h.hg.to(ac) : h.hg.to).includes(st.area))));
  // gate to gate: another stand on the same apron (at the same terminal)
  const same = wait > 40*60 ? STANDS.filter(s => s.area === st.area && (st.term ? s.term === st.term : true)) : [];
  const first = off.length && (!same.length || Math.random() < 0.65) ? [off, same] : [same, off];
  for (const list of first) { const to = list.length && nearestFree(ac, list, list === same); if (to) return to; }
  return null;
}
// ── gridlock. Aircraft on the ground wait for each other (give way, back off, yield); now and then the waiting goes
// round in a circle (A waits for B, B for C, C for A) and nothing moves again. A circle that has stood still for
// 90 seconds is broken: one of them (a taxiing aircraft before one under tow) is let through the one it waits for,
// as a marshaller would wave it on.
let gridT = 0;
function stepGridlock(){
  if (S.t - gridT < 15) return; gridT = S.t;
  const on = a => a && a.ground && a.path && a.path.pts && a.path.pts.length;
  for (const a of S.acs) { if (on(a) && (a.gs || 0) < 1) a.stillS = (a.stillS || 0) + 15; else a.stillS = 0; }
  const by = cs => S.acs.find(x => x.cs === cs), next = a => by(a.waiting) || by(a.yieldTo) || by(a.backing);
  for (const a of S.acs) {
    if (!on(a) || (a.stillS || 0) < 90 || a.dlGo > S.t) continue;
    const ring = [a]; let c = next(a);
    while (c && c !== a && !ring.includes(c) && ring.length < 12) { ring.push(c); c = next(c); }
    if (c !== a || ring.length < 2 || ring.some(x => !x.ground)) continue;
    const go = ring.find(x => x.state === 'TAXI' && on(x)) || ring.find(on); if (!go) continue;
    go.dlGo = S.t + 30; go.dlIgnore = ring.map(x => x.cs); go.waiting = null; go.yieldTo = null;
    for (const x of ring) x.stillS = 0;
    break;
  }
}
function stepRandomTows(){
  const R = S.rtow; if (!R || S.t < R.next) return;
  R.next = S.t + 3600/TOW_RATE*rnd(0.5, 1.5);
  // not while the apron is busy: a random tow then only blocks the taxilanes the departures and arrivals need
  if (S.acs.filter(a => a.ground && a.path && ['TAXI', 'PUSH', 'TOW', 'VACATING'].includes(a.state)).length > 6) { R.next = S.t + 300; return; }
  const can = ac => ac.ground && ac.stand && !ac.tow && !ac.rtowed && !ac.need && !outOfCtl(ac) && !ac.emerg && !ac.slotHold && !ac.slotCancelled && S.sel !== ac &&
    !(ac.inAt != null && S.t - ac.inAt < ac.inGap) &&   // just on stand: passengers off, bags out and the crew gone (30-45 min) before a tug comes for it
    (ac.state === 'ONSTAND' ? ac.doneAt === Infinity : ac.state === 'PARKED' && ac.kind === 'DEP' && ac.reqAt - S.t > 40*60);
  const list = S.acs.filter(can).sort(() => Math.random() - 0.5);
  for (const ac of list.slice(0, 6)) {
    const to = randomTowFor(ac); if (!to) continue;
    // a departure towed off its gate is towed back to its terminal before it leaves
    const back = ac.kind === 'DEP' && (to.area === 'hangar' || (APT.remoteAreas || []).includes(to.area));
    ac.tow = { at: S.t, random: true, then: back ? { pref: ac.stand.id, at: Math.max(S.t + 20*60, ac.reqAt + 360 - (to.area === 'hangar' ? 60 : 35)*60) } : null };
    ac.rtowed = true; towCall(ac, to); emit('towreq', ac);
    return;
  }
  R.next = S.t + rnd(4, 8)*60;   // nobody to move just now
}
// parked aircraft with nothing due in the next 15 minutes stay off the strip board
const dormant = ac => (ac.state === 'ONSTAND' && !ac.need) || (ac.state === 'PARKED' && !ac.need && ac.reqAt - S.t > 15*60 && !(ac.tow && S.t >= ac.tow.at - 300));
// an arrival's stand is planned on the approach (planStand), in the airline's usual area; the controller can change it (STAND)
const AREA_NAMES = { civil: 'terminal apron', north: 'GA apron', south: 'south apron' };
const standAreas = ac => isMil(ac) ? ['south'] : ac.perf.wake === 'L' || ac.t === 'GLF6' ? ['north','civil'] : ['civil','north'];
function prefArea(ac){
  if (APT.prefArea) return APT.prefArea(ac);   // New York: the airline's terminal
  const k = standAreas(ac).find(a => STANDS.some(s => s.area === a)) || 'civil';
  return { key: k, name: (APT.areaNames || AREA_NAMES)[k] || k, has: s => s.area === k };
}
// free stands for an arrival, its preferred area first
// ── stands that share apron space: the MARS groups (Manchester's 231 with 231L and 231R, Madrid's 120 with 120A, New
// York's B25 with B25A and B25B) and stands set closer together than the aircraft on them are wide. A stand reads as
// taken (occ: the neighbour's aircraft) while one parked or due on a stand next to it leaves no room for a narrowbody
// (36 m across) between the wingtips; standRoom(st, ac) asks the same for a given aircraft, and the stand choices only
// offer stands with room for it. Distances are between the stands' stop points.
const spanOf = ac => (ac && ac.perf && ac.perf.span) || 36;
for (const t of STANDS) {
  if (!t.p) continue;
  t.nb = STANDS.filter(o => o !== t && o.p && dist(...o.p, ...t.p)/M2NM < 90).map(o => [o, dist(...o.p, ...t.p)/M2NM]);
  // the published stand dependencies (t.vacant: Dublin's "stands 107L, 107R vacant"): never both in use at once
  for (const id of t.vacant || []) { const o = STANDS.find(s => s.id === id); if (o && o !== t) { const e = t.nb.find(x => x[0] === o); if (e) e[1] = 0; else t.nb.push([o, 0]); } }
  let own = t.occ || null;
  Object.defineProperty(t, 'occ', { enumerable: true, configurable: true, set(v){ own = v; },
    get(){ if (own) return own; for (const [o, d] of t.nb) { const a = o.ownOcc; if (a && d < (spanOf(a) + 36)/2 + 1) return a; } return null; } });
  Object.defineProperty(t, 'ownOcc', { get: () => own });
}
// stand sizes. Where the airport doesn't publish them (Heathrow does), each stand takes the widest aircraft that fits the
// room around it: its wingspan at most 1.12 times the sideways gap to the next stand along (a MARS centre, such as 231,
// not counting its own halves 231L and 231R), and with its wings and body clear of every taxiway centreline that isn't a
// dual-function one (wings 10 m, body 6 m). Narrowbodies (36 m) fit everywhere; a 787 never sits on a narrowbody stand.
{ const base = id => { const m = /^(.*\d)[LRAB]$/.exec(id); return m && STANDS.some(s => s.id === m[1]) ? m[1] : id; };
  const TIERS = [[80, 73], [65, 74], [61, 64], [52, 55], [48, 48], [36, 40]];   // span, length
  const lanes = GE.filter(e => !e.bare && !/^R/.test(e.a) && !/^R/.test(e.b) && dist(...GN[e.a].p, ...GN[e.b].p) > 1e-7 && !(APT.dualLane && APT.dualLane(e)));
  for (const s of STANDS) { if (!s.p || s.hdg == null || s.maxSpan || s.area === 'hangar') continue;
    const u = dirv(s.hdg); let lat = Infinity;
    for (const o of STANDS) { if (o === s || !o.p || base(o.id) === s.id || base(s.id) === o.id) continue;   // a MARS centre and its halves overlap; the two halves don't
      const dx = (o.p[0] - s.p[0])/M2NM, dy = (o.p[1] - s.p[1])/M2NM, al = dx*u[0] + dy*u[1], la = Math.abs(dx*u[1] - dy*u[0]);
      if (Math.abs(al) < 35 && la > 12) lat = Math.min(lat, la); }
    const near = lanes.filter(e => segDistM(s.p, GN[e.a].p, GN[e.b].p) < 120);
    const clear = ([sp, len]) => { const n = add(s.p, s.hdg, len/2*M2NM), t = add(s.p, s.hdg + 180, len/2*M2NM), wl = add(s.p, s.hdg - 90, sp/2*M2NM), wr = add(s.p, s.hdg + 90, sp/2*M2NM);
      return near.every(e => { const a = GN[e.a].p, b = GN[e.b].p; return segSegM(wl, wr, a, b) >= 10 && segSegM(n, t, a, b) >= 6; }); };
    const fit = TIERS.find(T => T[0] <= Math.max(36, lat*1.12) && clear(T));
    s.maxSpan = fit ? fit[0] : 36;
  } }
// ── no parked aircraft on a taxiway or in a terminal. Where the widest aircraft a stand takes would sit on a taxiway centreline (the mapped
// stop point too near the lane, or the lane behind), the stop point moves along the lead-in, the least that clears it
// (60 m at most, never further into a building or onto a neighbour); only if no such move does it does the stand take less.
{ const M = M2NM, isR = id => id[0] === 'R';
  const lanes = GE.filter(e => !e.bare && !isR(e.a) && !isR(e.b) && e.tw !== 'APRON' && dist(...GN[e.a].p, ...GN[e.b].p) > 1e-7 && !(APT.dualLane && APT.dualLane(e)));
  const LEN = sp => sp >= 73 ? 73 : sp >= 65 ? 74 : sp >= 61 ? 64 : sp >= 52 ? 55 : sp >= 48 ? 48 : sp >= 34 ? 40 : 32;
  let blds = []; try { blds = (eval(APT.icao + '_GROUND').buildings || []).map(b => { const P = b.pts.map(([e, n]) => EN(e, n)), x = P.map(q => q[0]), y = P.map(q => q[1]); P.box = [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)]; return P; }); } catch (_) {}
  const inside = (q, P) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > q[1]) !== (P[j][1] > q[1]) && q[0] < (P[j][0] - P[i][0])*(q[1] - P[i][1])/(P[j][1] - P[i][1]) + P[i][0]) r = !r; return r; };
  // the distance (m) between two stretches: none if they cross, else the nearest end to the other stretch
  const side = (a, b, c) => (b[0] - a[0])*(c[1] - a[1]) - (b[1] - a[1])*(c[0] - a[0]);
  const gap = (a, b, c, d) => side(a, b, c)*side(a, b, d) < 0 && side(c, d, a)*side(c, d, b) < 0 ? 0 : Math.min(segDistM(a, c, d), segDistM(b, c, d), segDistM(c, a, b), segDistM(d, a, b));
  // the outline as a cross: [nose, tail, left tip, right tip]
  const cross = (p, h, sp, len) => [add(p, h, len/2*M), add(p, h + 180, len/2*M), add(p, h - 90, sp/2*M), add(p, h + 90, sp/2*M)];
  // (s.fixed: a stand whose size and stop point the airport's profile takes from its charts, kept as they are: Geneva's North Apron)
  for (const s of STANDS) { if (!s.p || s.hdg == null || s.area === 'hangar' || s.fixed) continue;
    const near = lanes.filter(e => { const a = GN[e.a].p; return Math.abs(a[0] - s.p[0]) < 0.6 && Math.abs(a[1] - s.p[1]) < 0.6 && segDistM(s.p, a, GN[e.b].p) < 130; }).map(e => [GN[e.a].p, GN[e.b].p]);
    const cur = Math.min(s.maxSpan || 36, 80), nbSp = Math.min(cur, 36);
    const onLane = (p, sp, wing, body) => { const [n, t, l, r] = cross(p, s.hdg, sp, LEN(sp)); return near.some(([a, b]) => gap(l, r, a, b) < wing || gap(n, t, a, b) < body); };
    // how much of the outline (a little inside its tips) is in a building
    const R = 130*M, by = blds.filter(P => P.box[0] < s.p[0] + R && P.box[1] > s.p[0] - R && P.box[2] < s.p[1] + R && P.box[3] > s.p[1] - R);
    const solid = (p, sp) => by.length ? cross(p, s.hdg, sp*0.85, Math.min(LEN(sp), 74)*0.85).filter(q => by.some(P => q[0] >= P.box[0] && q[0] <= P.box[1] && q[1] >= P.box[2] && q[1] <= P.box[3] && inside(q, P))).length : 0;
    // on the lane (tail within 11 m or wingtips within 11 m of a centreline), or its nose in a terminal
    const lane = onLane(s.p, cur, 11, 11), wall = blds.length && solid(s.p, nbSp) > 0;
    if (!lane && !wall) continue;
    const u = dirv(s.hdg), lp = s.lp || (s.node && GN[s.node].p), room = lp ? ((s.p[0] - lp[0])*u[0] + (s.p[1] - lp[1])*u[1])/M : 99;
    const others = STANDS.filter(o => o !== s && o.p && o.hdg != null && dist(...o.p, ...s.p) < 100*M && !(o.nb || []).some(([x, d]) => x === s && d === 0) && String(o.id).replace(/(\d)[LRAB]$/, '$1') !== String(s.id).replace(/(\d)[LRAB]$/, '$1'));
    const touch = p => { const A = cross(p, s.hdg, nbSp, 38);
      return others.filter(o => { const C = cross(o.p, o.hdg, Math.min(o.maxSpan || 36, 36), 38);
        return [[A[0], A[1]], [A[2], A[3]]].some(v => [[C[0], C[1]], [C[2], C[3]]].some(w => gap(...v, ...w) < 2)); }).length; };
    const severe = onLane(s.p, cur, 10, 6), t0 = touch(s.p);
    // tries, best first: [the size it keeps, the size the outline is judged at, wingtip and tail clearance, wall points allowed]
    const tries = [[cur, cur, 14, 12, 0]];
    if (wall) tries.push([cur, nbSp, 14, 12, 0], [cur, nbSp, 10, 6, 0]);
    if (severe) for (const x of [cur, ...[65, 61, 52, 48, 36, 29].filter(v => v < cur)]) tries.push([x, x, 10, 6, solid(s.p, x)]);
    let done = false;
    for (const [keep, sp, wing, body, walls] of tries) {
      for (let k = 0; k <= 60 && !done; k += 1) for (const d of k ? [-k, k] : [0]) {
        if (d < 0 && room + d < 6) continue;   // never back past the start of its lead-in
        const p = [s.p[0] + u[0]*d*M, s.p[1] + u[1]*d*M];
        if (onLane(p, sp, wing, body) || (!severe && onLane(p, cur, 10, 6)) || (blds.length && solid(p, sp) > walls) || touch(p) > t0) continue;
        s.p = p; if (keep < cur) s.maxSpan = keep; if (s.m != null) { s.m = mOf(p); s.off = offOf(p); } done = true; break; }
      if (done) break;
    }
    if (!done && severe) s.onLane = true;
  }
  // room to pass: an aircraft taxiing by needs half its span and a margin, 21 m from the centreline for a narrowbody, so a
  // parked one's whole outline stays that far off every taxiway, its own included (Manchester's 70 to 73, between D and E).
  // The stop point moves along the lead-in; where no move gives the room at the stand's size, it takes the next size down
  // that has it; where none has, it stops where it has the most.
  const PASS = 21;
  for (const s of STANDS) { if (!s.p || s.hdg == null || s.area === 'hangar' || s.onLane || s.fixed) continue;
    const near = lanes.filter(e => { const a = GN[e.a].p; return Math.abs(a[0] - s.p[0]) < 0.6 && Math.abs(a[1] - s.p[1]) < 0.6 && segDistM(s.p, a, GN[e.b].p) < 190; }).map(e => [GN[e.a].p, GN[e.b].p]);
    // the outline's distance from the nearest centreline, not measured further once it is under "under"
    const clear = (p, sp, under) => { const [n, t, l, r] = cross(p, s.hdg, sp, LEN(sp)), P = [n, r, t, l]; let m = 999;
      for (const [a, b] of near) for (let i = 0; i < 4; i++) { m = Math.min(m, gap(P[i], P[(i+1) % 4], a, b)); if (m < under) return m; }
      return m; };
    const cur = Math.min(s.maxSpan || 36, 80), was = clear(s.p, cur, 0);
    if (was >= PASS) continue;
    const u = dirv(s.hdg), lp = s.lp || (s.node && GN[s.node].p), room = lp ? ((s.p[0] - lp[0])*u[0] + (s.p[1] - lp[1])*u[1])/M : 99;
    const R = 140*M, by = blds.filter(P => P.box[0] < s.p[0] + R && P.box[1] > s.p[0] - R && P.box[2] < s.p[1] + R && P.box[3] > s.p[1] - R);
    const solid = (p, sp) => by.length ? cross(p, s.hdg, sp*0.85, Math.min(LEN(sp), 74)*0.85).filter(q => by.some(P => q[0] >= P.box[0] && q[0] <= P.box[1] && q[1] >= P.box[2] && q[1] <= P.box[3] && inside(q, P))).length : 0;
    const others = STANDS.filter(o => o !== s && o.p && o.hdg != null && dist(...o.p, ...s.p) < 140*M && !(o.nb || []).some(([x, d]) => x === s && d === 0) && String(o.id).replace(/(\d)[LRAB]$/, '$1') !== String(s.id).replace(/(\d)[LRAB]$/, '$1'));
    const touch = (p, sp) => { const A = cross(p, s.hdg, sp, 38);
      return others.filter(o => { const C = cross(o.p, o.hdg, Math.min(o.maxSpan || 36, 36), 38);
        return [[A[0], A[1]], [A[2], A[3]]].some(v => [[C[0], C[1]], [C[2], C[3]]].some(w => gap(...v, ...w) < 2)); }).length; };
    const at = d => [s.p[0] + u[0]*d*M, s.p[1] + u[1]*d*M];
    // never further onto a shared stand and taxiway strip (APT.dualLane: it closes while the stand is in use)
    const duals = APT.dualLane ? GE.filter(e => !e.bare && APT.dualLane(e) && dist(...GN[e.a].p, ...s.p) < 0.2).map(e => [GN[e.a].p, GN[e.b].p]) : [];
    const onDual = (p, sp) => { const [n, t, l, r] = cross(p, s.hdg, sp, LEN(sp)); let m = 14; for (const [a, b] of duals) m = Math.min(m, gap(n, t, a, b), gap(l, r, a, b)); return m; };
    const keeps = (p, sp) => !duals.length || onDual(p, sp) >= onDual(s.p, sp) - 0.5;
    const sizes = [cur, ...[65, 61, 52, 48, 36, 29].filter(v => v < cur)];
    let to = null, size = cur;
    for (const sp of sizes) { const nb = Math.min(sp, 36), walls = solid(s.p, nb), t0 = touch(s.p, nb);
      for (let k = 0; k <= 60 && !to; k++) for (const d of k ? [-k, k] : [0]) {
        if (to || (d < 0 && room + d < 6)) continue;
        const p = at(d);
        if (clear(p, sp, PASS) < PASS || !keeps(p, sp) || solid(p, nb) > walls || touch(p, nb) > t0) continue;
        to = p; size = sp; }
      if (to) break;
    }
    if (!to) { // the most room there is, at a narrowbody's size or the stand's own if smaller
      size = Math.min(cur, 36); const walls = solid(s.p, size), t0 = touch(s.p, size); let best = clear(s.p, size, 0);
      for (let k = 1; k <= 60; k++) for (const d of [-k, k]) { if (d < 0 && room + d < 6) continue;
        const p = at(d), c = clear(p, size, best + 1);
        if (c > best + 1 && keeps(p, size) && solid(p, size) <= walls && touch(p, size) <= t0) { best = c; to = p; } } }
    if (size < cur) s.maxSpan = size;
    if (to) { s.p = to; if (s.m != null) { s.m = mOf(to); s.off = offOf(to); } }
  }
  // and no exceptions: no stand in use leaves a parked aircraft on any way an aircraft taxis, apron lanes and shared
  // stand and taxiway strips included. What is still short of the room moves further (90 m at most), or takes a smaller
  // aircraft still (down to the light ones); where nothing gives the room, the stand is closed (noUse).
  const every = GE.filter(e => !e.bare && !isR(e.a) && !isR(e.b) && dist(...GN[e.a].p, ...GN[e.b].p) > 1e-7);
  const LENS = sp => sp >= 28 ? LEN(sp) : sp >= 23 ? 27 : 16;
  for (const s of STANDS) { if (!s.p || s.hdg == null || s.noUse || s.fixed) continue;
    const lp = s.lp || (s.node && GN[s.node].p);
    // (a dead-end apron stub that stops at the stand is the way onto it, not a lane going past)
    const near = every.filter(e => { const a = GN[e.a].p, b = GN[e.b].p; return Math.abs(a[0] - s.p[0]) < 0.6 && Math.abs(a[1] - s.p[1]) < 0.6 && segDistM(s.p, a, b) < 210 && !(e.tw === 'APRON' && [e.a, e.b].some(id => GN[id].adj.length < 2 && dist(...GN[id].p, ...s.p) < 8*M)); }).map(e => [GN[e.a].p, GN[e.b].p]);
    const clear = (p, sp) => { const [n, t, l, r] = cross(p, s.hdg, sp, LENS(sp)), P = [n, r, t, l];
      for (const [a, b] of near) for (let i = 0; i < 4; i++) if (gap(P[i], P[(i+1) % 4], a, b) < PASS - 0.5) return false;
      return true; };
    const cur = Math.min(s.maxSpan || 36, 80);
    if (clear(s.p, cur)) continue;
    const u = dirv(s.hdg), room = lp ? ((s.p[0] - lp[0])*u[0] + (s.p[1] - lp[1])*u[1])/M : 99;
    const R = 160*M, by = blds.filter(P => P.box[0] < s.p[0] + R && P.box[1] > s.p[0] - R && P.box[2] < s.p[1] + R && P.box[3] > s.p[1] - R);
    const solid = (p, sp) => by.length ? cross(p, s.hdg, sp*0.85, Math.min(LENS(sp), 74)*0.85).filter(q => by.some(P => q[0] >= P.box[0] && q[0] <= P.box[1] && q[1] >= P.box[2] && q[1] <= P.box[3] && inside(q, P))).length : 0;
    const others = STANDS.filter(o => o !== s && o.p && o.hdg != null && !o.noUse && dist(...o.p, ...s.p) < 170*M && !(o.nb || []).some(([x, d]) => x === s && d === 0) && String(o.id).replace(/(\d)[LRAB]$/, '$1') !== String(s.id).replace(/(\d)[LRAB]$/, '$1'));
    const touch = (p, sp) => { const A = cross(p, s.hdg, sp, Math.min(38, LENS(sp)));
      return others.filter(o => { const C = cross(o.p, o.hdg, Math.min(o.maxSpan || 36, 36), Math.min(38, LENS(o.maxSpan || 36)));
        return [[A[0], A[1]], [A[2], A[3]]].some(v => [[C[0], C[1]], [C[2], C[3]]].some(w => gap(...v, ...w) < 2)); }).length; };
    let done = false;
    for (const sp of [cur, ...[65, 61, 52, 48, 36, 29, 24, 17].filter(v => v < cur)]) {
      const nb = Math.min(sp, 36), walls = solid(s.p, nb), t0 = touch(s.p, nb);
      for (let k = 0; k <= 90 && !done; k++) for (const d of k ? [-k, k] : [0]) {
        if (done || (d < 0 && room + d < 3)) continue;
        const p = [s.p[0] + u[0]*d*M, s.p[1] + u[1]*d*M];
        if (!clear(p, sp) || solid(p, nb) > walls || touch(p, nb) > t0) continue;
        if (sp < cur) s.maxSpan = sp; s.p = p; if (s.m != null) { s.m = mOf(p); s.off = offOf(p); } done = true; }
      if (done) break;
    }
    if (!done) s.noUse = true;
  }
  // the room beside each stretch of taxiway: how near the outline of the widest aircraft on a stand by it comes (m)
  { const outlines = STANDS.filter(s => s.p && s.hdg != null && !s.noUse).map(s => { const sp = Math.min(s.maxSpan || 36, 80), [n, t, l, r] = cross(s.p, s.hdg, sp, LENS(sp)); return [s.p, [n, r, t, l]]; });
    for (const e of every) { const a = GN[e.a].p, b = GN[e.b].p; let m = 99;
      for (const [p, P] of outlines) if (segDistM(p, a, b) < 100) for (let i = 0; i < 4; i++) m = Math.min(m, gap(P[i], P[(i+1) % 4], a, b));
      e.room = m; } }
  // the neighbours' spacing, from where the stands now are
  for (const t of STANDS) if (t.p) for (const e of t.nb || []) if (e[1] > 0) e[1] = dist(...e[0].p, ...t.p)/M;
  // one the lane still runs through, wherever it is put, is not parked on
  for (const s of STANDS) if (s.onLane) { const sp = Math.min(s.maxSpan || 36, 36), [n, t, l, r] = cross(s.p, s.hdg, sp, LEN(sp));
    s.noUse = s.noUse || lanes.some(e => { const a = GN[e.a].p, b = GN[e.b].p; return gap(n, t, a, b) < 3 || gap(l, r, a, b) < 3; }); } }
// the aircraft on or due at a stand next to st that leaves ac no room there (null: none)
// dual-function taxiways (APT.dualLanes; Manchester's D between D9 and D10, NC, and LINK5 through stand 74: taxiway
// or stand): while an aircraft is parked on a stand, the taxiway edges its wings or body cover (within 12 m of the
// centreline) are closed to the route searches. Once it calls for push or taxi they open again, so it can leave along them.
const footprint = (s, ac) => { const L = (ac.perf && ac.perf.len || 38)/2, W = spanOf(ac)/2; return [add(s.p, s.hdg, L*M2NM), add(s.p, s.hdg + 180, L*M2NM), add(s.p, s.hdg - 90, W*M2NM), add(s.p, s.hdg + 90, W*M2NM)]; };
function covers(s, ac, e){ const [n, tl, wl, wr] = footprint(s, ac), a = GN[e.a].p, b = GN[e.b].p; return segSegM(n, tl, a, b) < 12 || segSegM(wl, wr, a, b) < 12; }
const DUAL = [];
if (APT.dualLanes) for (const s of STANDS) {
  if (!s.p || s.hdg == null) continue;
  const big = { perf: { len: 76, span: 80 } };   // the most any aircraft could cover
  s.under = GE.filter(e => !e.bare && dist(...GN[e.a].p, ...GN[e.b].p) > 1e-7 && (!APT.dualLane || APT.dualLane(e)) && covers(s, big, e));
  if (s.under.length) DUAL.push(s);
}
// called by the route searches: the closures as they stand now (the route memo is dropped when they change)
let shutSig = '';
function refreshShut(){
  const on = DUAL.filter(s => { const a = s.ownOcc; return a && a.ground && (a.state === 'PARKED' || a.state === 'ONSTAND') && !a.need && !a.path && dist(a.x, a.y, ...s.p) < 30*M2NM; });
  const sig = on.map(s => s.id + s.ownOcc.cs).join();
  if (sig === shutSig) return; shutSig = sig; TAXI_MEMO.clear();
  for (const s of DUAL) for (const e of s.under) e.closed = false;
  for (const s of on) for (const e of s.under) if (covers(s, s.ownOcc, e)) e.closed = true;
}
function standBy(st, ac){ for (const [o, d] of st.nb || []) { const a = o.ownOcc; if (a && a !== ac && d < (spanOf(a) + spanOf(ac))/2 + 1) return a; } return null; }
// (st.wayMax: the wingspan limit of the taxiway it is reached by)
// a stand takes nothing wider than its size (st.maxSpan: published at Heathrow, from the room around it elsewhere)
const standRoom = (st, ac) => !st.noUse && !standBy(st, ac) && !(st.maxSpan && spanOf(ac) > st.maxSpan + 1) && !(st.wayMax && spanOf(ac) > st.wayMax) && !(st.maxLen && ((ac.perf && ac.perf.len) || 0) > st.maxLen + 0.3);
// why a stand can't take it, for the controller: a neighbour in the way, or bigger than the stand is published for (st.maxType: Bristol's stand plan)
const noRoomWhy = (st, ac) => { const b = standBy(st, ac); return b ? `is too wide for ${APT.standWord || 'stand'} ${st.id} with ${b.cs} next to it` : `is too big for ${APT.standWord || 'stand'} ${st.id}${st.maxType ? ` (${st.maxType} at most)` : ''}`; };
// (a stand an arrival is waiting for, st.waitBy, is kept for it: nothing else is given it)
const standFree = (s, ac) => !s.occ && !(s.waitBy && s.waitBy !== ac) && standRoom(s, ac);
const standChoices = ac => { const pa = prefArea(ac); return STANDS.filter(s => s.occ === ac || standFree(s, ac)).sort((a, b) => pa.has(b) - pa.has(a)); };
// ── an arrival's stand is planned on the approach: its airline's usual one. At a small or busy airport it is fairly
// often still taken by the departure due off it, and the inbound waits a minute or so for the push-back. Clear of the
// runway it says so ('Stand occupied'): hold it out of the way (TAXI and a holding point) until the stand is free, or
// give it another. ac.standWait: ac.stand is planned but still taken; st.waitBy: the arrival waiting for st. It takes
// the stand the moment the one on it has taxied (stepStandWaits), before anything else can.
const standHeld = ac => !!(ac.stand && ac.stand.occ && ac.stand.occ !== ac);
// the aircraft on a stand will leave it by itself soon: a departure on stand or pushing, not held there by its slot
const standLeaver = o => !!(o && o.cs && o.kind === 'DEP' && ['PARKED', 'PUSH', 'READY'].includes(o.state) && !o.slotHold && !o.slotCancelled && !o.tow && !inHangar(o));
// roughly how long until a stand's departure has taxied off it: the crew calls for start-up at reqAt, and the stand is
// clear once it has pushed and taxied, about 3½ minutes later
const standFreeIn = o => o.state === 'PARKED' ? Math.max(30, (o.reqAt || S.t) + 210 - S.t) : 60;
// the same in words: 'clear in about 3 min', or 'not due off for a while'
const standFreeWords = o => { const m = Math.max(1, Math.round(standFreeIn(o)/60)); return m > 30 ? 'not due off for a while' : `clear in about ${m} min`; };
function dropPlan(ac){ const s = ac.stand; if (!s) return; if (s.waitBy === ac) s.waitBy = null; if (s.occ === ac) s.occ = null; }
// plan st for ac: on it if it is free, otherwise waiting for the one leaving it
function takeStand(ac, st){
  if (ac.stand !== st) dropPlan(ac);
  ac.stand = st;
  if (st.occ && st.occ !== ac) { st.waitBy = ac; ac.standWait = true; }
  else { st.occ = ac; if (st.waitBy === ac) st.waitBy = null; ac.standWait = false; }
}
function assignStand(ac, st){
  takeStand(ac, st);
  // waiting clear of the runway or at a holding point: now it can ask to taxi in (or still has to wait)
  if (ac.ground && ac.vacated && !ac.path && !ac.taxiIn) ac.need = ac.standWait ? 'Stand occupied' : 'Request taxi';
}
// how likely an inbound's stand is still taken when it is planned: high where stands are few (Gibraltar, London City,
// Bristol, Innsbruck) or the apron is nearly full, low on a big half-empty one; never in the guided exercises
function standWaitOdds(){
  if (EXERCISES[S.mode]) return 0;
  if (APT.standWaitOdds != null) return APT.standWaitOdds;
  const L = STANDS.filter(s => s.area !== 'hangar'), full = L.filter(s => s.occ).length/Math.max(1, L.length);
  return L.length <= 30 ? 0.5 : full > 0.75 ? 0.45 : full > 0.6 ? 0.3 : 0.15;
}
// roughly when it will be clear of the runway, in sim seconds
const standEta = ac => S.t + (ac.ground ? 0 : dist(ac.x, ac.y, ...RADAR_REF)/Math.max(140, ac.gs || 0)*3600) + 90;
// one of its airline's stands still taken by a departure due to push back about when it gets in, so it will wait for
// it a minute or so (only: that stand, if its departure is off within 10 minutes)
function busyStand(ac, only){
  const eta = standEta(ac), pa = prefArea(ac);
  const ok = s => s.occ && s.occ !== ac && !(s.waitBy && s.waitBy !== ac) && s.area !== 'hangar' && standLeaver(s.occ) && standRoom(s, ac);
  if (only) return ok(only) && S.t + standFreeIn(only.occ) - eta < 600 ? only : null;
  // a departure off within the next 8 minutes or so after it lands, not held to a slot
  const L = STANDS.filter(s => pa.has(s) && ok(s)).filter(s => { const o = s.occ, w = S.t + standFreeIn(o) - eta;
    return w > 20 && w < 480 && !(typeof SLOT !== 'undefined' && SLOT[o.cs] && SLOT[o.cs].ctot != null); });
  const st = L.length ? L[Math.floor(Math.random()*L.length)] : null;
  // its turnaround is running to time: the crew calls for start-up so that the stand is clear a minute or two after
  // the inbound is off the runway, rather than as late as its schedule allows
  if (st && st.occ.state === 'PARKED') { const o = st.occ, want = eta - 210 + rnd(40, 140);
    if (want < o.reqAt) o.reqAt = Math.max(S.t + 30, want); }
  return st;
}
// the apron is full (Dublin at its peak): the stand it fits whose departure leaves first, in its airline's area if it
// can, and it waits for that push-back
function soonestStand(ac){
  const pa = prefArea(ac), ok = s => s.occ && s.occ !== ac && !(s.waitBy && s.waitBy !== ac) && s.area !== 'hangar' && standLeaver(s.occ) && standRoom(s, ac);
  const L = STANDS.filter(ok).sort((a, b) => (pa.has(b) - pa.has(a)) || standFreeIn(a.occ) - standFreeIn(b.occ));
  return L[0] || null;
}
// a holding point out of the way to wait at for the stand: of the six intermediate ones nearest the stand, the one with
// the shortest taxi there and on to the stand afterwards (facing the way it arrives: it can't turn round on a taxiway)
function standWaitPt(ac){
  const st = ac.stand; if (!st || !Object.keys(IHPS).length) return null;
  const [from, face] = taxiStart(ac);
  let best = null, bd = Infinity;
  for (const id of Object.keys(IHPS).filter(id => GN[IHPS[id].node]).sort((a, b) => dist(...GN[IHPS[a].node].p, ...st.p) - dist(...GN[IHPS[b].node].p, ...st.p)).slice(0, 6)) {
    const n = IHPS[id].node, r = route(from, n, undefined, face) || route(from, n); if (!r) continue;
    const k = r.nodes.length, f = k > 1 ? brg(...GN[r.nodes[k-2]].p, ...GN[n].p) : face;
    const on = (f != null && route(n, st.node, undefined, f)) || route(n, st.node);
    const d = pathLen(r.nodes) + (on ? pathLen(on.nodes) : dist(...GN[n].p, ...st.p)*3); if (d < bd) { bd = d; best = id; }
  }
  return best;
}
// every step, before the tows: a stand an arrival waits for is its as soon as the departure on it has taxied
function stepStandWaits(){
  for (const s of STANDS) { const w = s.waitBy; if (w && (w.stand !== s || !w.standWait || !S.acs.includes(w))) s.waitBy = null; }
  for (const ac of S.acs) {
    if (ac.kind !== 'ARR' || !ac.standWait || !ac.stand) continue;
    const st = ac.stand;
    if (st.occ && st.occ !== ac) { st.waitBy = ac; continue; }   // still taken (a continued stint rebuilds waitBy here)
    if (!standRoom(st, ac)) continue;
    st.occ = ac; st.waitBy = null; ac.standWait = false;
    const sw = APT.standWord || 'stand';
    if (ac.ground && ac.vacated && !ac.path && !ac.taxiIn) { ac.need = 'Request taxi'; pilot(ac, `${sw} ${st.id} is free now, request taxi`); }
    else if (ac.ground) sys(`${sw[0].toUpperCase() + sw.slice(1)} ${st.id} is free now for ${ac.cs}.`);
  }
}
function freeStand(ac){
  if (APT.standFor) { const s = APT.standFor(ac); if (s) return s; }
  const area = isMil(ac) ? ['south'] : ac.perf.wake === 'L' || ac.t === 'GLF6' ? ['north','civil'] : ['civil','north'];
  for (const a of area) { const s = STANDS.find(s => standFree(s, ac) && s.area === a); if (s) return s; }
  return STANDS.find(s => standFree(s, ac)) || clearFiller(ac);
}
// no stand left for a flight: one of the aircraft parked for the day (apronFill) is towed off to a maintenance or
// overflow area out of sight, and its stand is free
function clearFiller(ac){
  for (const st of STANDS) {
    const o = st.occ; if (!o || !o.filler || o.state !== 'ONSTAND' || o.stand !== st) continue;
    st.occ = null; if (!standFree(st, ac)) { st.occ = o; continue; }
    S.acs = S.acs.filter(x => x !== o); if (S.sel === o) S.sel = null;
    sys(`${o.cs} has been towed off ${APT.standWord || 'stand'} ${st.id} to the maintenance area, to make room for ${ac.cs}.`);
    return st;
  }
  return null;
}
const ATIS_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const PHON_ALPHA = ['Alfa','Bravo','Charlie','Delta','Echo','Foxtrot','Golf','Hotel','India','Juliett','Kilo','Lima','Mike','November','Oscar','Papa','Quebec','Romeo','Sierra','Tango','Uniform','Victor','Whiskey','X-ray','Yankee','Zulu'];
const phonetic = l => PHON_ALPHA[ATIS_LETTERS.indexOf(l)] || l;
function nextAtis(alert = true){ S.atis = ATIS_LETTERS[(ATIS_LETTERS.indexOf(S.atis)+1) % 26]; if (alert) S.atisAlert = true; }   // the warning stays until the controller acknowledges it

// ═════════════════════════ ground movement ═════════════════════════
const P = (m, off=0) => rm(m, off);
// a point marked hs (a holding position before a runway, New York) carries the runway's id: see stepGround
// turn radius that fits the lead-in from the taxiway onto a stand: about 70% of the lead-in's length, no tighter than 8 m
// (tighter the sharper the turn: the arc needs R·tan(turn/2) of the lead-in to straighten up in)
const standInR = (pts, st) => { if (pts.length < 2) return 8; const n = pts.length, c = pts[n-2], L = dist(...c, ...st.p)*1852;
  let i = n - 3; while (i > 0 && dist(...pts[i], ...c)*1852 < 25) i--;
  const th = i >= 0 ? Math.abs(angDiff(brg(...pts[i], ...c), brg(...c, ...st.p))) : 90;
  return Math.max(8, Math.min(L*0.7, L*0.8/Math.tan(clamp(th, 20, 150)*D2R/2))); };
// a runway crossing taxis straight across, from the last point before the runway to the first one beyond its far
// side, not along the centreline between the points where the two taxiways meet it (Heathrow's S4W and N4E reach 27L
// a few metres apart, so the route jogged sideways along the centreline paint)
function straightCross(pts){
  if (pts.length < 4) return pts;
  const out = [], inR = (R, p, hw) => Math.abs(R.offOf(p)) <= hw && (R.len == null || (R.mOf(p) > -50 && R.mOf(p) < R.len + 50));
  for (let i = 0; i < pts.length; i++) {
    out.push(pts[i]);
    for (const R of RWYS) {
      const hw = (R.width || 46)/2 + 6; if (inR(R, pts[i], hw)) continue;
      let j = i + 1; while (j < pts.length && inR(R, pts[j], hw) && !pts[j].hs) j++;
      if (j > i + 1 && j < pts.length && Math.sign(R.offOf(pts[j])) !== Math.sign(R.offOf(pts[i]))) { i = j - 1; break; }
    }
  }
  return out;
}
// a point on top of the one before (a holding point's link ending where the line onto the runway starts) is dropped: a
// leg of no length has no direction, and the aircraft can lose its place on the path there (Newcastle's D1)
const dedupPts = pts => pts.filter((p, i) => i === 0 || p.hs || p.tight || p.ext || dist(...pts[i-1], ...p) > 0.4/1852);
// a point lying in line just short of the next one (another stand's junction a few metres before this one's) is left out:
// the aircraft starts a turn from the last point before the corner, so one there made it turn late and swing wide of
// the stand line. Only where every point left out lies on the straight that replaces it, so curves keep their shape.
const offLine = (q, a, b) => { const dx = b[0]-a[0], dy = b[1]-a[1], u = clamp(((q[0]-a[0])*dx + (q[1]-a[1])*dy)/(dx*dx + dy*dy || 1e-12), 0, 1); return Math.hypot(q[0]-a[0]-dx*u, q[1]-a[1]-dy*u)*1852; };
const thinPts = (start, pts) => { const out = []; let a = start, gone = [];
  for (let i = 0; i < pts.length; i++) { const p = pts[i], b = pts[i+1];
    // before a sharp corner the same goes for points a little off the line (the short legs a curve or a junction is
    // mapped with): the turn needs about 30 m of run-up
    const sharp = b && pts[i+2] && Math.abs(angDiff(brg(...a, ...b), brg(...b, ...pts[i+2]))) >= 60, m = b && dist(...p, ...b)*1852;
    if (b && !p.hs && !p.tight && !p.ext && ((m < 45 && [...gone, p].every(q => offLine(q, a, b) < 0.4)) || (sharp && m < 32 && [...gone, p].every(q => offLine(q, a, b) < 3)))) { gone.push(p); continue; }
    out.push(p); a = p; gone = []; }
  return out; };
function setPath(ac, pts, spd, onDone, opts={}){ if (!opts.fine) pts = straightCross(pts); pts = dedupPts(pts); if (!opts.fine && !opts.reverse && !opts.tug) pts = thinPts([ac.x, ac.y], pts); ac.path = { pts: pts.map(p => { const q = [p[0],p[1]]; if (p.hs) q.hs = p.hs; if (p.tight) q.tight = true; if (p.ext) q.ext = true; return q; }), spd, onDone, ...opts }; }
// what an aircraft does at the end of a ground path. onDone is [name, args] (a closure can't be saved with a stint:
// stint.js), args holding what the path was for: the stand, the holding point, the tow's destination
const PATH_DONE = {
  // pushed back clear by a tug for traffic it met nose to nose (faceOff): forward again along the way it came, then on
  backedOff: ac => { const b = ac.bk; ac.bk = null; ac.backing = null; if (b && b.hold) { ac.held = true; sys(`${ac.cs} has been towed back and is holding: give it a new taxi, or Continue.`); } if (!b || !b.path) return;
    ac.path = { ...b.path, pts: [...b.pts.slice(0, -1).reverse(), b.from, ...b.path.pts], prev: null }; },
vacated: ac => { ac.vacated = true; ac.onRwy = false; ac.vacDec = null; if (!ac.taxiIn) { if (ac.emgStop && typeof emgStopped === 'function') emgStopped(ac); else if (standHeld(ac)) { const sw = APT.standWord || 'stand'; ac.need = 'Stand occupied'; const v = PH.vacated(ac); pilot(ac, /request taxi/.test(v) ? v.replace(/request taxi.*$/, `${sw} ${ac.stand.id} is still occupied, request instructions`) : v.replace(/, for (stand|gate) .*$/, '') + `, ${sw} ${ac.stand.id} is still occupied, request instructions`); } else if (ac.followV && ac.stand) { ac.need = 'Request follow-me'; pilot(ac, PH.vacated(ac).replace(/request taxi.*$/, `request follow-me to ${APT.standWord || 'stand'} ${ac.stand.id}`)); } else { ac.need = ac.stand ? 'Request taxi' : 'Needs a stand'; pilot(ac, PH.vacated(ac)); } } emit('vacated', ac); },
  holdIn: (ac, { hold }) => atHoldIn(ac, hold),
  onStand: (ac, { st, rev }) => { ac.state = 'ONSTAND'; if (st.swing && Math.abs(angDiff(ac.hdg, st.hdg)) > 8) ac.swing = st.hdg; else ac.hdg = st.hdg != null ? (rev ? norm(st.hdg + 180) : st.hdg) : ac.hdg; ac.inAt = S.t; ac.inGap = rnd(30, 45)*60; emit('onstand', ac); turnRound(ac); },
  linedUp: (ac, a, v) => { ac.state = 'LINEDUP'; ac.hdg = crsOf(depRw(ac)); if (ac.vacq) { const [ex, back] = ac.vacq; ac.vacq = null; depVacate(ac, ex, back); } else if (ac.cto) beginTakeoff(ac, v); else ac.need = 'Lined up'; },
  // a departure taken off the runway again (VAC): clear of the exit's holding point, it waits for a taxi instruction
  depOff: (ac, { ex }) => { ac.depVac = null; ac.onRwy = false; ac.xing = null; ac.holdAt = ex; ac.need = `Holding at ${ex.replace(/~\d+$/, '')}`; pilot(ac, `runway vacated via ${exitWord(ex)}, holding`); emit('depoff', ac); },
  atDeice: (ac, { pad }) => { const mins = /Type IV/.test(deiceFluid()) ? rnd(9, 13) : rnd(6, 9); ac.deice = { st: 'ON', end: S.t + mins*60, pad, onPad: true }; ac.gs = ac.ias = 0; pilot(ac, `on de-icing pad ${pad}, de-icing started, ${deiceFluid()}`); },
  atIhp: (ac, { ihp }) => { ac.holdAt = ihp.id; ac.need = `Holding at ${ihp.id}`; pilot(ac, PH.atHoldPt(ac, ihp)); },
  atHp: (ac, { hp }, v) => { ac.state = 'HOLDPT'; if (ac.luAfter) { ac.gs = ac.ias = 0; return; } if (!ac.cto && !ac.luq) { ac.need = 'Ready for departure'; pilot(ac, PH.atHold(ac, hp)); } else startLineUp(ac, v); },
  pushed: ac => { ac.state = 'READY'; ac.pushed = true; ac.readyAt = S.t + (ac.perf.shape === 'prop' ? rnd(40, 90) : rnd(60, 150));   // the engines started and the after-start checks done, the tug disconnected and clear (props are quicker)
    if (deiceMode() !== 'stand' && deiceNeeded() && Math.random() < 0.85) ac.deice = { st: 'ASK' }; },
  pulled: (ac, { st }) => { ac.state = 'PARKED'; ac.hdg = st.hdg; ac.face = null; ac.pushPts = null; ac.reqAt = S.t + rnd(20, 45); sys(`${ac.cs} is back on ${APT.standWord || 'stand'} ${st.id}.`); },
  // a tow: pushed back off the stand first (towOn), then towed along its route at a tug's pace
  towOn: (ac, { pts, done, o }) => { ac.towNext = null; setPath(ac, pts, TOW_KT, done, o); },
  towHeld: (ac, { hold, H }) => { ac.path = null; ac.gs = 0; ac.towNode = hold.node; ac.towHold = H; ac.towTgt = null; ac.need = `Tug holding at ${H}`;
    log('plt', `${APT.tower[0]}, tug with ${ac.cs} holding at ${H}`, 'TUG', ac); say(`${APT.tower[0]}, tug with ${spoken(ac.cs)} holding at ${hpWords(hold.id)}`, 'tug'); if (S.sel === ac && renderSel) renderSel(); },
  // on the stand: if it came in at an angle, the tug swings it round square before it is left there
  towIn: (ac, a) => { const to = a.to; if (to.hdg != null && Math.abs(angDiff(ac.hdg, to.hdg)) > 8) ac.towAlign = { h: to.hdg, done: ['towPark', a] }; else PATH_DONE.towPark(ac, a); },
  towPark: (ac, { to, was, then }) => { ac.state = was === 'ONSTAND' ? 'ONSTAND' : 'PARKED'; ac.stand = to; ac.hdg = to.hdg; ac.onRwy = false; ac.tow = then || null; ac.towCross = false; ac.leftStand = false; ac.pushed = false; ac.towWas = ac.towTgt = null; sys(`${ac.cs} is ${to.area === 'hangar' ? 'in ' + to.name : 'on ' + (APT.standWord || 'stand') + ' ' + to.id}.`); }
};
const runDone = (ac, d, v) => typeof d === 'function' ? d(v) : d && PATH_DONE[d[0]](ac, d[1] || {}, v);
function taxiFrom(ac){ return taxiStart(ac)[0]; }
// where a taxi route starts, and the way the aircraft is facing there (null: on its stand, not pushed, free to leave
// either way). Out on the taxiways it is the node it is at, or the one ahead of it on the taxiway it is on, never the
// one behind: an aircraft can't turn round on a taxiway (see route)
// the ways an aircraft can be pushed from its stand, best first: one for each way along the taxilane behind it, never the
// same push twice, and not one that leaves it facing a dead end. Each is { f: the face, h: the nose heading, tw: the taxiway
// it is pushed onto, way: 1 with that taxiway's direction, -1 against it, 0 two-way, len: metres to its holding point }.
// Best is with the taxiway's direction, then the shortest taxi out (going against a direction counts as in route())
function pushOpts(ac){
  const st = ac.stand; if (!st) return [];
  if (!APT.faceHdg) { const rec = pushFaceEW(ac); return [rec, rec === 'east' ? 'west' : 'east'].map(f => ({ f, way: 0 })); }
  const H = HOLDS[depHold(ac)], pn = st.pushNode || st.node, n = GN[pn].p, out = [];
  for (const f of ['east', 'west', 'north', 'south']) {
    const h = APT.faceHdg(st, f), word = compassWord(h); if (out.some(o => compassWord(o.h) === word || Math.abs(angDiff(o.h, h)) < 30)) continue;
    const pts = pushPath(ac, f), end = pts[pts.length-1], nose = brg(...end, ...(pts.length > 1 ? pts[pts.length-2] : st.p)), b = brg(...end, ...n);
    const go = dist(...end, ...n) > 10/1852 && Math.abs(angDiff(nose, b)) < 90 ? b : nose, r = H && route(pn, H.node, undefined, go);
    // the taxiway it stands on after the push: the legs ahead of its nose and behind its tail
    let way = 0, tw = null;
    for (const [v, e] of waysOn(pn)) { const to = brg(...n, ...GN[v].p), ahead = Math.abs(angDiff(to, h)) < 60, behind = Math.abs(angDiff(to, h)) > 120; if (!ahead && !behind) continue;
      const d = e.ow || e.uf; if (e.tw && e.tw !== 'APRON' && (!tw || ahead)) tw = e.tw;
      if (d && (ahead || !way)) { const away = e.a === v ? d < 0 : e.b === v ? d > 0 : null; if (away != null) way = away === ahead ? 1 : -1; } }
    let cost = Infinity, len = null;
    if (r) { cost = 0; for (let i = 1; i < r.nodes.length; i++) { const u = r.nodes[i-1], x = GN[u].adj.find(([v]) => v === r.nodes[i]); if (x) cost += x[1].len*(x[1].k || 1)*gfK(x[1], u); } len = pathLen(r.nodes)/M2NM; }
    out.push({ f, h, tw, way, cost, len, ok: !!r || headsOut(pn, go) });
  }
  const good = out.some(o => o.ok) ? out.filter(o => o.ok) : out;
  return good.sort((a, b) => (b.cost < Infinity) - (a.cost < Infinity) || (a.way < 0) - (b.way < 0) || (a.cost === b.cost ? 0 : a.cost - b.cost));
}
// the way to push when nobody says
function pushFace(ac){ const o = APT.faceHdg && pushOpts(ac)[0]; return o ? o.f : pushFaceEW(ac); }
// at an airport that only faces east or west: the profile's choice, unless the nose would then point away from every route
// to the runway (it can't turn round on the taxiway), when it is the other way
function pushFaceEW(ac){
  const rec = pushRec(ac), H = HOLDS[depHold(ac)]; if (!ac.stand || !H) return rec;
  const ok = f => { const pts = pushPath(ac, f), end = pts[pts.length-1], h = brg(...end, ...(pts.length > 1 ? pts[pts.length-2] : ac.stand.p)), pn = ac.stand.pushNode || ac.stand.node, n = GN[pn].p, b = brg(...end, ...n);
    return !!route(pn, H.node, undefined, dist(...end, ...n) > 10/1852 && Math.abs(angDiff(h, b)) < 90 ? b : h); };
  const other = rec === 'east' ? 'west' : 'east';
  return ok(rec) || !ok(other) ? rec : other;
}
// A drive-through stand (st.out: the painted line on from the stop mark to the far lane): no push back, it taxis out
// forwards, out over the far lane, or over the lane it came in from when it went in the other way. null: push back
function driveOut(ac){
  const st = ac.stand; if (!st || !st.out || ac.pushed) return null;
  const p = [ac.x, ac.y], fwd = st.out.pts[st.out.pts.length - 1];
  if (Math.abs(angDiff(ac.hdg, brg(...p, ...fwd))) < 90) { const P = st.out.pts.slice(1), a = P.length > 1 ? P[P.length - 2] : p; return { node: st.out.node, pts: P, face: brg(...a, ...GN[st.out.node].p) }; }
  const back = (st.line || [st.lp]).slice().reverse().slice(1), a = back.length > 1 ? back[back.length - 2] : p;
  return { node: st.node, pts: back.length ? back : [st.lp], face: brg(...a, ...GN[st.node].p) };
}
function taxiStart(ac){
  const p = [ac.x, ac.y], h = ac.hdg; let best = null;
  // pushed back but not yet away: from the stand's lead-in point on the lane, the way the push left it facing
  // on its stand (an arrival's stand, assigned while it taxis in, doesn't count)
  if (ac.stand && !ac.leftStand && (ac.pushed || ['PARKED', 'ONSTAND', 'PUSH', 'READY', 'PULL'].includes(ac.state))) { const id = ac.pushed && ac.stand.pushNode || ac.stand.node; if (!ac.pushed) { const dO = driveOut(ac); return dO ? [dO.node, dO.face] : [id, null]; }
    const n = GN[id].p, b = brg(...p, ...n); return [id, dist(...p, ...n) > 10/1852 && Math.abs(angDiff(h, b)) < 90 ? b : h]; }
  for (const e of GE) { if (/^R/.test(e.a) || /^R/.test(e.b)) continue;
    const a = GN[e.a].p, b = GN[e.b].p, dx = b[0]-a[0], dy = b[1]-a[1], L2 = dx*dx + dy*dy || 1e-12, f = clamp(((p[0]-a[0])*dx + (p[1]-a[1])*dy)/L2, 0, 1);
    const d = dist(...p, a[0] + dx*f, a[1] + dy*f); if (!best || d < best.d) best = { e, d }; }
  if (!best) return [nearestNode(p, n => !/^R/.test(n.id)).id, h];
  const ends = [best.e.a, best.e.b].map(id => ({ id, d: dist(...p, ...GN[id].p), off: Math.abs(angDiff(h, brg(...p, ...GN[id].p))) }));
  const here = ends.filter(n => n.d < 10/1852).sort((x, y) => x.d - y.d)[0]; if (here) return [here.id, h];
  const ahead = ends.filter(n => n.off < 90).sort((x, y) => x.off - y.off)[0];
  return ahead ? [ahead.id, brg(...p, ...GN[ahead.id].p)] : [ends.sort((x, y) => x.d - y.d)[0].id, h];
}
// outB (optional): the way it must be able to carry on from `to` (onto a runway holding point's link), if it can
// face (the way it points) is dropped only when no route goes forward from there: it turns round where it is rather than
// stay stuck at the end of a taxilane
// a taxi-in route steers clear of lanes where departures are stopped in a queue (head-on to it, with no room to pass):
// the cost multiplier per edge, or null when nothing is queued
function queuePen(ac){
  const bad = new Set();
  for (const o of S.acs) { if (o === ac || !o.ground || o.kind !== 'DEP' || (o.gs || 0) > 3 || !['TAXI', 'HOLDPT'].includes(o.state) || o.onRwy) continue;
    for (const e of GE) if (e.a[0] !== 'R' && e.b[0] !== 'R' && segDistM([o.x, o.y], GN[e.a].p, GN[e.b].p) < 45) bad.add(e); }
  return bad.size ? e => bad.has(e) ? 8 : 1 : null;
}
let routeAc = (ac, to, pen, outB) => { const [from, face] = taxiStart(ac); return (outB != null && face != null && route(from, to, pen, face, outB)) || route(from, to, pen, face) || (face != null && route(from, to, pen)) || null; };
function taxiRoute(ac, hp, via){
  if (via && via.length) { const o = !via.line && (taxiOptions(ac, hp).find(r => r.via.join('') === via.join('')) || taxiOptions(ac, hp).find(r => via.every(v => r.via.includes(v)))); if (o) return o;
    if (BIG_GROUND || via.line) { const r = routeAc(ac, HOLDS[hp].node, viaPen(via), holdOut(hp)); if (r) return r; } }   // big airports (or a line to keep to): keep to the named taxiways
  return routeAc(ac, HOLDS[hp].node, undefined, BIG_GROUND ? holdOut(hp) : null);
}
// every sensible routing to a holding point: simple paths over the taxiway graph, one per distinct "via", shortest first
function taxiOptions(ac, hp){
  const [from, face] = taxiStart(ac), to = HOLDS[hp].node, out = [], seen = new Set();
  // a big airport (several runways: New York): the shortest route, then the shortest avoiding each taxiway it uses
  if (BIG_GROUND) {
    // arriving at the holding point able to carry on along its link onto the runway (Madrid ZW2), where it can
    const ob = face != null ? holdOut(hp) : null, rt = pen => (ob != null && route(from, to, pen, face, ob)) || route(from, to, pen, face);
    const best = rt() || (face != null && route(from, to)); if (!best) return [];   // no way forward: turn round
    const res = [], seen = new Set(), L0 = pathLen(best.nodes);
    const add = r => { if (!r) return; r.len = pathLen(r.nodes); r.via = viaOf(r.tws, hp); const k = r.via.join(''); if (seen.has(k) || r.len > L0*1.8) return; seen.add(k); res.push(r); };
    add(best);
    for (const tw of [...new Set(best.tws)].filter(t => t !== 'APRON' && t !== hp)) { if (res.length === 3) break; add(rt(e => e.tw === tw ? 6 : 1)); }
    return res.sort((a, b) => a.len - b.len);
  }
  (function dfs(u, nodes, tws, len, vis, inB, hist){
    if (out.length > 40) return;
    if (u === to) { out.push({ nodes: [...nodes], tws: [...tws], len }); return; }
    for (const [v, e] of GN[u].adj) { if (vis.has(v) || (/^R/.test(v) && v !== to)) continue;
      const b = inB == null ? brg(...GN[u].p, ...GN[v].p) : legBrg(u, v, inB);
      if (inB != null && (Math.abs(angDiff(inB, b)) > (nodes.length > 1 ? TURN_MAX : TURN_START) || !hairOk(hist, b))) continue;   // no turning round
      vis.add(v); nodes.push(v); tws.push(e.tw); dfs(v, nodes, tws, len + e.len, vis, b, histOn(hist, b, e.len)); nodes.pop(); tws.pop(); vis.delete(v); }
  })(from, [from], [], 0, new Set([from]), face, face == null ? [] : [[face, 0]]);
  // the only way round is a loop back through a junction already passed (a block to go round): the shortest such
  if (!out.length) { const r = route(from, to, undefined, face) || (face != null && route(from, to)); if (r) out.push({ ...r, len: pathLen(r.nodes) }); }   // or, with no way forward, turn round
  out.sort((a, b) => a.len - b.len);
  const res = [];
  for (const r of out) { r.via = viaOf(r.tws, hp); const k = r.via.join(''); if (seen.has(k)) continue; seen.add(k); if (r.len > out[0].len*2.2 && res.length) continue; res.push(r); if (res.length === 3) break; }
  return res;
}
// a holding position the path goes through onto its runway (the next point is nearer the centreline), not one it only passes
const hsEnters = (pts, k) => { const p = pts[k], q = pts[k+1]; if (!p.hs || !q) return false; const R = rwyById(p.hs); // (or the next point is over the other side of it: a straight crossing to a holding position set further out than this one)
  const a = R.offOf(p), b = R.offOf(q); return Math.abs(b) < Math.abs(a) - 3 || a*b < 0; };
// the next runway on the path that the aircraft needs a crossing clearance for (index into its path, or -1)
const xingAhead = ac => ac.path ? ac.path.pts.findIndex((p, i) => p.hs && i < ac.path.pts.length - 1 && p.hs !== ac.xing && hsEnters(ac.path.pts, i) && activeRwy(p.hs) && !(ac.xok || []).includes(p.hs)) : -1;
const pathLen = nodes => nodes.slice(1).reduce((L, id, i) => L + dist(...GN[nodes[i]].p, ...GN[id].p), 0);
// ── runway crossings. Where taxiways cross a runway (several at a big airport: Heathrow's southern runway has six), a
// ground controller doesn't send every aircraft over the same one: the routing depends on which end departures line up
// at, where landings roll out, and who is already waiting at each. XCORR: per runway, its crossing places (the taxiway
// edges over it, grouped within 150 m along it), and each such edge's place
let XCORR = null, XCORR_N = 0;
function xCorridors(){
  if (XCORR && XCORR_N === GE.length) return XCORR;
  XCORR = { list: [], of: new Map() }; XCORR_N = GE.length;
  for (const e of GE) for (const R of RWYS) {
    const a = GN[e.a].p, b = GN[e.b].p, oa = R.offOf(a), ob = R.offOf(b);
    if (Math.sign(oa) === Math.sign(ob) || Math.abs(oa) > 300 || Math.abs(ob) > 300) continue;
    const m = (R.mOf(a) + R.mOf(b))/2;
    let c = XCORR.list.find(c => c.R === R && Math.abs(c.m - m) < 150); if (!c) XCORR.list.push(c = { R, m });
    XCORR.of.set(e, c);
  }
  return XCORR;
}
// the crossing places a route goes over, in order
function xsOn(r){ const X = xCorridors(), out = [];
  for (let i = 1; i < r.nodes.length; i++) for (const [v, e] of GN[r.nodes[i-1]].adj) if (v === r.nodes[i]) { const c = X.of.get(e); if (c && !out.includes(c)) out.push(c); break; }
  return out; }
// about how long a crossing there would hold the aircraft up (s): at the end departures line up at, behind the queue
// (and through their holding points); where landings are still rolling fast, for a gap between them; anywhere,
// about a minute for each aircraft already waiting there or planned through it ahead of this one
function xWait(ac, c){
  const R = c.R; let w = 0;
  if (R.len != null && activeRwy(R.id)) {
    const from = rw => rw === R.lo ? c.m : R.len - c.m;   // metres from the end a movement on rw starts at
    if (depRwys().some(rw => rwyOf(rw) === R && from(rw) < 600)) w += 150;
    else if (rwysInUse().some(rw => rwyOf(rw) === R && !depRwys().includes(rw) && from(rw) < 2400)) w += 45;
    else w += 20;
  }
  for (const o of S.acs) { if (o === ac || !o.ground) continue;
    const near = Math.abs(R.offOf([o.x, o.y])) < 350 && Math.abs(R.mOf([o.x, o.y]) - c.m) < 250;
    if (o.hsAt === R.id && near) w += 60;
    else if (o.kind === 'DEP' && near && ['HOLDPT', 'LINEUP', 'LINEDUP'].includes(o.state)) w += 60;
    else if (o.xc && o.xc.some(x => x.c === c && Math.sign(R.offOf([o.x, o.y])) === x.side && Math.abs(R.offOf([o.x, o.y])) > 60)) w += 45; }
  return w;
}
// the route to take of those over each crossing place of the runways the shortest one crosses: the quickest once the
// waits are counted (taxiing at about 15 kt). rt(pen) finds a route with a cost multiplier per edge; the shortest is rt()
function xBest(ac, rt){
  const base = rt(); if (!base || !BIG_GROUND) return base;
  const xs = xsOn(base); if (!xs.length) return base;
  const X = xCorridors(), score = r => pathLen(r.nodes)*1852/7.7 + xsOn(r).reduce((s, c) => s + xWait(ac, c), 0);
  let best = base, bs = score(base);
  for (const c0 of xs) for (const c of X.list) { if (c.R !== c0.R || c === c0) continue;
    const r = rt(e => { const x = X.of.get(e); return x && x.R === c.R && x !== c ? 1000 : 1; });
    if (!r || !xsOn(r).includes(c)) continue;
    const s = score(r); if (s < bs - 15) { best = r; bs = s; } }
  return best;
}
// note the crossings on ac's new route (others count it as waiting there until it is across)
const xNote = (ac, r) => { ac.xc = r ? xsOn(r).map(c => ({ c, side: Math.sign(c.R.offOf([ac.x, ac.y])) })) : null; };
// a point on a runway-end turning pad: the aircraft goes round it slowly and tight, staying on the pad
const padPt = (R, m, o) => { const q = R.rm(m, o); q.tight = true; return q; };
function lineUpPath(ac, hp){
  // a holding point that lines up by backtracking for this runway (H.back: Newcastle's F and G, on the south side, with no
  // taxiway to either end) goes onto the runway the other way and turns round at the end (R.TURN_W / TURN_E), even on a
  // runway otherwise entered at its ends
  const back = (HOLDS[hp].back || []).includes(depRw(ac));
  // where the holding point has a turn-on each way (Heathrow's N8 and N8~2 share a stop bar), the one that turns the way
  // it departs: the other swings it round the wrong way and back on the runway
  if (!back) { const H0 = HOLDS[hp], R0 = holdRwy(hp), up = depRw(ac) === R0.lo;
    const turns = k => { if (!FIL[k]) return null; const f = filOut(k, up ? 'E' : 'W'); return f.length > 1 ? Math.sign(R0.mOf(f[f.length-1]) - R0.mOf(f[0])) : null; };
    if (R0.ends && turns(hp) === (up ? -1 : 1)) { const k = Object.keys(HOLDS).find(k => k !== hp && HOLDS[k].node === H0.node && HOLDS[k].on === H0.on && turns(k) === (up ? 1 : -1)); if (k) hp = k; } }
  const H = HOLDS[hp], R = holdRwy(hp), pts = [...holdLink(hp), GN[H.rwy].p];
  // a runway entered at its end (R.ends: New York) is lined up straight away, pointing down the runway
  if (R.ends && !back) { const up = depRw(ac) === R.lo; pts.push(...filOut(hp, up ? 'E' : 'W')); const e = pts[pts.length-1]; pts.push(R.rm(R.mOf(e) + (up ? 60 : -60), 0)); return pts; }
  // a backtrack turns onto the centreline the way it is going, whichever way the charted line onto the runway curves
  const onto = side => back ? [R.rm(R.mOf(GN[H.rwy].p) + (side === 'E' ? 25 : -25), 0)] : filOut(hp, side);
  if (depRw(ac) === R.hi) { pts.push(...onto('E')); for (const [m,o] of R.TURN_E) if (m > H.m + 40) pts.push(padPt(R, m, o)); }
  else { pts.push(...onto('W')); for (const [m,o] of R.TURN_W) if (m < H.m - 40) pts.push(padPt(R, m, o)); }
  return pts;
}
// Leaving the runway. The crew picks the exit (APT.vacPrefs, for its stand) and keeps rolling; the controller can name
// another exit (VAC <exit>) at any time until it is off the runway. dir: the way it is moving along the runway.
const VAC_TURN = 16, VAC_RWY = 30, VAC_DEC = 2.5, VAC_CLEAR = 0.03;   // turn-off speed, backtrack speed (kt), braking (kt/s), how far past the holding point it stops (NM)
const stopDist = (v, dec = VAC_DEC) => Math.max(0, v*v - VAC_TURN*VAC_TURN)/(2*dec)*0.5144;   // metres to slow from v to the turn-off
// The controller can name the exit from final onwards (VAC <exit>). The crew plans its braking for it: gently for a far
// exit, firmer for a near one, up to about what the type does with firm manual braking (VAC_MAX, kt/s). An exit it can't
// make is refused; on a runway with turning pads one it has passed is reached by backtracking instead.
const VAC_LAP = 400;   // metres further round than the straight way before a crew looks for a better exit
const VAC_MAX = { L: 5.5, M: 5, H: 4.5 }, VAC_SOFT = 2;
// a wet or contaminated runway takes a share of the braking away (fieldfx.js: the runway surface condition)
const rwyBrake = () => typeof fxBrake === 'function' ? fxBrake() : 1;
const vacMax = ac => (VAC_MAX[ac.perf.wake] || 5)*rwyBrake();
const exitWord = e => PHON[e] || (HOLDS[e] && PHON[HOLDS[e].ref]) || String(e).replace(/~\d+$/, '');
// the runway it is landing or rolling on, which way, where it is along it (m; airborne: where it will touch down) and how fast
function vacPos(ac){
  if (ac.ground) { if (!ac.rwyId || !ac.onRwy) return null; const R = rwyById(ac.rwyId);
    return { R, dir: Math.sin(ac.hdg*D2R)*R.RU[0] + Math.cos(ac.hdg*D2R)*R.RU[1] >= 0 ? 1 : -1, m: R.mOf([ac.x, ac.y]), v: ac.gs || 0 }; }
  const rw = ac.app, F = rw && finOf(ac); if (!F) return null;
  const R = rwyOf(rw), dir = rw === R.lo ? 1 : -1;
  return { R, dir, m: R.mOf(F.pts[F.pts.length-1]) + dir*0.12*1852, v: Math.max(0, ac.perf.vapp - 5) };   // touchdown: 0.12 NM past the threshold
}
// every exit off that runway the crew would accept, for its stand
const vacAll = ac => [...new Set([...(APT.vacExits ? APT.vacExits(ac) : []), ...APT.vacPrefs(ac.stand || null, ac)])].filter(e => HOLDS[e]);
// can it make this exit? ok, back (only by backtracking), ahead (m to the turn-off) and dec (the braking it plans, kt/s)
function exitCheck(ac, ex){
  const P = vacPos(ac); if (!P || !HOLDS[ex]) return null;
  const { R, dir, m, v } = P, f = FIL[ex] && FIL[ex][dir > 0 ? 'W' : 'E'], fm = f && f.length ? f[0][0] : HOLDS[ex].m;
  if (HOLDS[ex].on && R.id && HOLDS[ex].on !== R.id) return null;   // an exit off another runway (planned before the runway changed)
  const ahead = (fm - m)*dir, need = 15 + stopDist(v, vacMax(ac)), back = ahead < need;
  return { ok: !back || !R.ends, back, ahead, dec: Math.max(0, v*v - VAC_TURN*VAC_TURN)*0.5144/(2*Math.max(1, ahead - 15)) };
}
// the exits to offer: those it can still make, in the order it meets them (with turning pads, the airport's own list)
function vacChoices(ac){
  const P = vacPos(ac); if (!P) return [];
  const all = (P.R.ends ? noKink(vacAll(ac).filter(e => !HOLDS[e].on || HOLDS[e].on === P.R.id), P.dir) : vacAll(ac)).map(e => [e, exitCheck(ac, e)]).filter(([, c]) => c && c.ok);
  if (!P.R.ends) { const ok = all.map(([e]) => e); return APT.vacExits ? APT.vacExits(ac).filter(e => ok.includes(e)) : ok; }
  // the side its stand is on (the airport's first choice of exit): Heathrow's Terminal 4 is south of the southern runway
  const first = (APT.vacPrefs(ac.stand || null, ac) || []).find(e => HOLDS[e] && HOLDS[e].on === P.R.id), sd = first ? Math.sign(HOLDS[first].off) : P.R.side;
  const side = all.filter(([e]) => sd == null || Math.sign(HOLDS[e].off) === sd);
  // (each taxiway once: some have several curves off the runway)
  const seen = new Set();
  return (side.length ? side : all).sort((a, b) => a[1].ahead - b[1].ahead).filter(([e]) => !seen.has(exitWord(e)) && seen.add(exitWord(e))).slice(0, 4).map(([e]) => e);
}
// the way it would go: from where it is (or will touch down) along the runway, off at the exit, to the holding point
function vacPreview(ac, ex){
  const c = exitCheck(ac, ex); if (!c || !c.ok) return null;
  const { R, dir, m } = vacPos(ac), H = HOLDS[ex], pts = [R.rm(m, 0)];
  if (c.back) for (const [mm, o] of dir < 0 ? R.TURN_W : R.TURN_E) pts.push(R.rm(mm, o));
  pts.push(...filIn(ex, (c.back ? -dir : dir) > 0 ? 'W' : 'E'), GN[H.rwy].p, ...holdLink(ex).reverse(), GN[H.node].p);
  return pts;
}
// after touchdown, for an exit it was given: a near one means braking for it now; a far one, the normal roll-out first
function planVac(ac){
  if (!ac.reqExit) return;
  let c = exitCheck(ac, ac.reqExit);
  if (!c || !c.ok) {   // landed long: the next exit it can make
    const alt = vacChoices(ac)[0]; pilot(ac, `unable ${exitWord(ac.reqExit)}, too fast to make it${alt ? `, we'll take ${exitWord(alt)}` : ''}`);
    ac.reqExit = alt || null; c = alt && exitCheck(ac, alt); if (!c) return; }
  if (c.back || c.dec <= VAC_SOFT) return;
  ac.vacDec = Math.min(vacMax(ac), c.dec*1.05); startVacate(ac, false);
}
// an exit whose line doubles back on itself for an aircraft moving that way (dir, 1 or -1 along the runway): a rapid exit angled for the other
// landing direction, or a line that hooks back at the runway edge. No crew takes one with another exit to go for: its line swings
// round more than 100 degrees within 50 m, and more than 140 from the way the aircraft was rolling. (A long smooth curve back, Geneva's D from 04, is fine)
const EXIT_KINK = new Map();
function exitKink(ex, dir){
  const ck = ex + dir; if (EXIT_KINK.has(ck)) return EXIT_KINK.get(ck);
  const H = HOLDS[ex], R = rwyById(H.on), P = [...filIn(ex, dir > 0 ? 'W' : 'E'), GN[H.rwy].p, ...holdLink(ex).reverse(), GN[H.node].p].map(q => [R.mOf(q)*dir, R.offOf(q)]);
  const Q = [[P[0][0] - 20, P[0][1]], ...P], hs = []; let back = 0;
  for (let i = 1; i < Q.length; i++) { const x = Q[i][0] - Q[i-1][0], y = Q[i][1] - Q[i-1][1], L = Math.hypot(x, y); if (L < 1) continue;
    const h = Math.atan2(y, x)*R2D; if (Math.abs(h) > 140) back += L; for (let d = 0; d < L; d += 4) hs.push(h); }
  const bad = back > 40 && hs.some((h, i) => { for (let j = i + 1; j <= i + 12 && j < hs.length; j++) if (Math.abs(angDiff(h, hs[j])) > 100) return true; return false; });
  EXIT_KINK.set(ck, bad); return bad;
}
// (nor the square-cornered line of a taxiway that has a curved one off the runway for the same way: Paris W1)
const exitSquare = (e, dir) => { const f = FIL[e][dir > 0 ? 'W' : 'E']; return !!f && f.length > 1 && Math.abs(f[f.length-1][0] - f[0][0]) < 0.4*Math.abs(f[f.length-1][1] - f[0][1]); };
const noKink = (L, dir) => { const k = L.filter(e => !FIL[e] || !exitKink(e, dir));
  const c = k.filter(e => !FIL[e] || !exitSquare(e, dir) || !k.some(o => o !== e && FIL[o] && HOLDS[o].node === HOLDS[e].node && HOLDS[o].on === HOLDS[e].on && !exitSquare(o, dir) && (FIL[o][dir > 0 ? 'W' : 'E'].slice(-1)[0][0] - FIL[o][dir > 0 ? 'W' : 'E'][0][0])*dir > 0));
  return c.length ? c : k.length ? k : L; };
// the taxi in from an exit to a stand (len, m) and how much of it is only going round to face the stand's line (lap, m)
function exitLap(st, e){ const n = HOLDS[e].node, f = vacFace(e), a = route(n, st.node, undefined, f, leadInB(st)) || route(n, st.node, undefined, f), b = route(n, st.node);
  return a && b ? { len: pathLen(a.nodes)/M2NM, lap: (pathLen(a.nodes) - pathLen(b.nodes))/M2NM } : null; }
function vacatePath(ac){
  const R = rwyById(ac.rwyId), m = R.mOf([ac.x, ac.y]), dir = Math.sin(ac.hdg*D2R)*R.RU[0] + Math.cos(ac.hdg*D2R)*R.RU[1] >= 0 ? 1 : -1;
  // no stand yet: the crew heads for the exit and side of the airport it usually parks on
  planStand(ac); const st = ac.stand || freeStand(ac);
  // (only exits with a mapped turn-off: a runway it doesn't normally land on, Manchester's 23L, has holding points
  // that are entries only)
  let prefs = APT.vacPrefs(st, ac).filter(e => FIL[e]);
  if (!prefs.length) prefs = Object.keys(FIL).filter(k => HOLDS[k] && HOLDS[k].on === R.id);
  if (ac.reqExit && !prefs.includes(ac.reqExit) && !(APT.vacExits && APT.vacExits(ac).includes(ac.reqExit))) ac.reqExit = null;
  const pts = [];
  const filM = (e, d) => FIL[e][d > 0 ? 'W' : 'E'][0][0];
  const ahead = 15 + stopDist(ac.gs || 0, ac.reqExit && ac.vacDec || VAC_DEC);
  // an exit it can reach the stand from without turning round on the taxiway, if there is one (see route)
  const canGo = e => !st || !!route(HOLDS[e].node, st.node, undefined, vacFace(e));
  const good = R.ends ? noKink(prefs, dir) : prefs;   // (with turning pads it may come back the other way)
  const want = ac.reqExit && HOLDS[ac.reqExit] ? [ac.reqExit] : good.filter(canGo).length ? good.filter(canGo) : good;
  let ex = want.find(e => (filM(e, dir) - m)*dir > ahead);
  // from some exits the way in is a lap: the stand is entered from the other side only (Geneva's drive-through stands off Outer), so an
  // aircraft that can't turn round goes right round the block to it. Another exit without one, if firmer braking makes it or it is
  // further on, saves that
  if (ex && !ac.reqExit && st) {
    const lapOf = e => exitLap(st, e), now = lapOf(ex);
    if (now && now.lap > VAC_LAP) {
      const firm = 15 + stopDist(ac.gs || 0, vacMax(ac)*0.95), alt = want.filter(e => e !== ex && Math.sign(HOLDS[e].off) === Math.sign(HOLDS[ex].off) && (filM(e, dir) - m)*dir > firm)
        .map(e => [e, lapOf(e)]).filter(([, l]) => l && l.lap <= VAC_LAP && l.len < now.len - 150).sort((a, b) => a[1].len - b[1].len)[0];
      if (alt) { ex = alt[0]; const c = exitCheck(ac, ex); if (c && c.dec > VAC_DEC) ac.vacDec = Math.min(vacMax(ac), c.dec*1.05); } } }
  ac.backtrack = false;
  // no turning circles (New York): too late for the exits it wanted, it takes the last one ahead of it
  if (!ex && R.ends) ex = [want, prefs].map(L => L.filter(e => (filM(e, dir) - m)*dir > 15).sort((a, b) => (filM(b, dir) - filM(a, dir))*dir)[0]).find(e => e);
  if (!ex) { // roll on to the turning circle and backtrack
    let cur;
    if (dir < 0) { for (const [mm,o] of R.TURN_W) pts.push(padPt(R, mm, o)); cur = R.TURN_END.W; }
    else { for (const [mm,o] of R.TURN_E) pts.push(padPt(R, mm, o)); cur = R.TURN_END.E; }
    ex = (ac.reqExit && HOLDS[ac.reqExit] ? ac.reqExit : want.slice().sort((a,b) => Math.abs(HOLDS[a].m-cur) - Math.abs(HOLDS[b].m-cur))[0]);
    ac.backtrack = true;
  }
  const H = HOLDS[ex]; ac.exit = ex;
  const moving = ac.backtrack ? -dir : dir;
  pts.push(...filIn(ex, moving > 0 ? 'W' : 'E'), GN[H.rwy].p, ...holdLink(ex).reverse(), GN[H.node].p);
  // it stops once its tail is clear of the holding point, a little way along its likely route to the stand, and
  // waits there for the controller's taxi instruction (TAXI)
  let via = [], stop = H.node;
  // never past a point where the route doubles back (the stand is behind): it would have to stop mid U-turn
  const sharp = p => pts.length > 1 && Math.abs(angDiff(brg(...pts[pts.length-2], ...pts[pts.length-1]), brg(...pts[pts.length-1], ...p))) > 100;
  // the planned route on: leaving the runway along the link, so it can't turn back on itself (see route)
  const vf = vacFace(ex);
  // a turn-off that ends at another runway's holding position (Istanbul's 16R/34L, short of 16L/34R) stops right there
  if (st && !(GN[H.node].p.hs && GN[H.node].p.hs !== R.id)) { const r = keepSide(route(H.node, st.node, undefined, vf, leadInB(st)) || route(H.node, st.node, undefined, vf, brg(...st.lp, ...st.p)), () => route(H.node, st.node, undefined, vf)) || route(H.node, st.node, undefined, vf) || route(H.node, st.node); if (r) { via = viaOf(r.tws, ex); let D = 0;
    for (let i = 1; i < r.nodes.length - 1 && D < VAC_CLEAR; i++) { const n = GN[r.nodes[i]];
      if (APT.vacShort && APT.vacShort(n, ex)) break;   // a turn-off some stands need: stop before it
      if (n.p.hs || /^R/.test(n.id) || n.id === st.node || sharp(n.p) || (D += dist(...GN[r.nodes[i-1]].p, ...n.p)) > VAC_CLEAR*3) break;
      pts.push(n.p); stop = n.id; }
    // and it stops lined up: the last stretch must be straight for the whole aircraft, so a stop just after the turn
    // onto the parallel taxiway (London City K onto T, past T9) carries on along it rather than leaving the tail on the
    // grass. Short of the next junction it stops part way along the leg (an .ext point; vacNode stays the node behind).
    const need = (ac.perf.len + 15)/1852, straight = () => { const k = pts.length - 1, b = brg(...pts[k-1], ...pts[k]); let s = 0;
      for (let i = k; i > 0 && Math.abs(angDiff(brg(...pts[i-1], ...pts[i]), b)) < 15; i--) s += dist(...pts[i-1], ...pts[i]); return s; };
    for (let i = r.nodes.indexOf(stop) + 1; i > 0 && i < r.nodes.length - 1 && pts.length > 1; i++) {
      const s = straight(); if (s >= need) break;
      const n = GN[r.nodes[i]], last = pts[pts.length-1], L = dist(...last, ...n.p);
      if (n.p.hs || /^R/.test(n.id) || n.id === st.node || sharp(n.p) || APT.vacShort && APT.vacShort(n, ex)) break;
      if (L > need - s && Math.abs(angDiff(brg(...pts[pts.length-2], ...last), brg(...last, ...n.p))) < 15) {
        const k = (need - s)/L, q = [last[0] + (n.p[0]-last[0])*k, last[1] + (n.p[1]-last[1])*k]; q.ext = true; pts.push(q); break; }
      pts.push(n.p); stop = n.id;
    } } }
  ac.taxiVia = via; ac.vacNode = stop;
  return pts;
}
// ── taxiing ──
// Speeds change at TAXI_ACC/TAXI_DEC (kt/s); turns are arcs of radius taxiR, sized to the aircraft; the aircraft slows
// before each corner (the sharper, the slower: a right-angle curve shows about 45 degrees of itself in the 40 m looked at,
// so the full corner speed is reached there) and before the end of its route.
const TAXI_ACC = 1.2, TAXI_DEC = 2, PAD_V = 6;
const taxiR = ac => ac.perf.wake === 'H' ? 45 : ac.perf.wake === 'L' ? 18 : 30;   // metres
// Real-world taxi speeds, varying from crew to crew (ac.txk, 0 to 1, set once). The larger the aircraft the slower: on the
// taxiways a single-aisle jet (and a business jet) 16 to 23 kt, up to 30 on a long clear straight; a heavy 14 to 19, up
// to 24; an A380 or 747-size 12 to 16, up to 20. On the apron by the stands 10 to 15 (heavy 9 to 12, the largest 8 to
// 10). About 10 round a right-angle corner (6 to 7 heavy, 5 to 6 the largest). Light propeller aircraft about 10
const taxiLight = ac => ac.perf.wake === 'L' && ac.perf.shape === 'prop';
const taxiCorner = ac => ac.perf.wake === 'J' ? 5 + (ac.txk || 0) : ac.perf.wake === 'H' ? 6 + (ac.txk || 0) : taxiLight(ac) ? 7 + (ac.txk || 0) : 9.5 + (ac.txk || 0);
let APRON = null;   // the 75 m squares with a stand in or next to them
function onApron(ac){
  const key = (x, y) => Math.round(x/0.04) + ',' + Math.round(y/0.04);
  if (!APRON) { APRON = new Set(); for (const s of STANDS) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) APRON.add(key(s.p[0] + i*0.04, s.p[1] + j*0.04)); }
  return APRON.has(key(ac.x, ac.y));
}
// no corner and no end of the route for 450 m ahead
function longStraight(ac){
  let D = 0, from = [ac.x, ac.y], h = null;
  for (const p of ac.path.pts) {
    const sg = dist(...from, ...p); if (sg < 0.0005) continue;
    const b = brg(...from, ...p); if (h == null) h = b; else if (Math.abs(angDiff(h, b)) > 12) return false;
    D += sg; from = p; if (D > 0.243) return true;
  }
  return false;
}
function taxiCruise(ac){
  if (ac.txk == null) ac.txk = Math.random();
  const k = ac.txk;
  if (taxiLight(ac)) return onApron(ac) ? 7 + 2*k : 9 + 2*k;
  // [apron from, to; taxiway from, to; long straight from, to]
  const [a0, a1, t0, t1, l0, l1] = ac.perf.wake === 'J' ? [8, 10, 12, 16, 17, 20] : ac.perf.wake === 'H' ? [9, 12, 14, 19, 19, 24] : [10, 15, 16, 23, 22, 30];
  if (onApron(ac)) return a0 + (a1 - a0)*k;
  return longStraight(ac) ? l0 + (l1 - l0)*k : t0 + (t1 - t0)*k;
}
// the weather's limit on the taxiways, from the report: 5 kt on snow or freezing precipitation, 8 in heavy rain, 10 in
// rain or drizzle and in low visibility
function taxiWxLimit(){
  const w = ((S.wx && S.wx.raw) || '').split(/ (?:RMK|TEMPO|BECMG|NOSIG)\b/)[0];
  if (/ [-+]?(SH|TS)?(SN|SG|PL)\w*(?= |$)| [-+]?FZ(RA|DZ)/.test(w)) return 5;
  if (/ \+(SH|TS)?RA/.test(w)) return 8;
  return / [-+]?(SH|TS)?(RA|DZ)\w*(?= |$)/.test(w) || lvpFlow() ? 10 : Infinity;
}
function taxiLimit(ac, cruise = ac.path.spd){
  const P = ac.path.pts; let D = 0, from = [ac.x, ac.y], lim = Infinity;
  // the corner point passed but the nose still coming round: no faster until it has
  { const q = P.find(p => dist(ac.x, ac.y, ...p) > 0.005), off = q && !ac.onRwy ? Math.abs(angDiff(ac.hdg, brg(ac.x, ac.y, ...q))) : 0, v = taxiCorner(ac);
    const big = ac.perf.wake === 'H' || ac.perf.wake === 'J';   // a heavy holds it closer to the end of the turn
    if (off > (big ? 12 : 20)) lim = v + Math.max(0, cruise - v)*Math.max(0, (big ? 35 : 60) - off)/(big ? 23 : 40); }
  for (let i = 0; i < P.length && D < 0.25; i++) {
    const sg = dist(...from, ...P[i]); D += sg;
    if (sg < 0.0005 && i < P.length - 1) continue;   // a repeated point (where two route pieces join) is no turn: skip it
    // stop at the end, unless cleared on: onto the runway (path.thru: about 10 kt into the line-up turn), or straight into
    // a rolling take-off (path.roll: no limit, it keeps its speed down the centreline)
    if (i === P.length - 1) { if (!ac.path.roll) lim = Math.min(lim, Math.max(3, Math.sqrt((ac.path.thru ? 100 : 0) + 2*TAXI_DEC*D*3600))); break; }
    if (P[i].tight) lim = Math.min(lim, Math.sqrt(PAD_V*PAD_V + 2*TAXI_DEC*D*3600));   // round a turning pad at walking pace
    // the turn at this point, measured over the next 40 m so a curve drawn as many short legs counts as one turn
    let j = i + 1; while (j < P.length - 1 && dist(...P[i], ...P[j]) < 0.022) j++;
    const th = Math.abs(angDiff(brg(...from, ...P[i]), brg(...P[i], ...P[j])));
    const onto = ac.path.inR && i === P.length - 2;   // the tight turn onto a stand's lead-in: at walking pace
    if (th > 12) { const v90 = taxiCorner(ac), big = ac.perf.wake === 'H' || ac.perf.wake === 'J', t90 = big ? 18 : 45, vc = onto ? 4 : th <= t90 ? v90 + Math.max(0, cruise - v90)*(t90 - th)/(t90 - 12) : Math.max(v90 - 2, v90 - (th - t90)/45), lead = (onto ? Math.min(taxiR(ac), ac.path.inR) : taxiR(ac))/1852*Math.tan(Math.min(th, 150)*D2R/2);
      lim = Math.min(lim, Math.sqrt(vc*vc + 2*TAXI_DEC*Math.max(0, D - lead)*3600)); }
    from = P[i];
  }
  return lim;
}
// an arrival's stand is planned once it is cleared for an approach, so the card and strip show where it is going: the
// one given on the Flights board (standPref) or the timetable's, else its airline's usual area. Fairly often (small or
// busy airports, standWaitOdds) that is a stand the departure on it hasn't left yet, and it will have to wait for it.
function planStand(ac){
  if (ac.kind !== 'ARR' || ac.stand || S.t < (ac.planT || 0)) return;
  const want = ac.standPref || (ac.turn && ac.turn.stand), w = want && STANDS.find(s => s.id === want);
  let st = w && (standFree(w, ac) ? w : busyStand(ac, w));
  if (!st && Math.random() < standWaitOdds()) st = busyStand(ac);
  if (!st) st = freeStand(ac) || soonestStand(ac);
  if (st) takeStand(ac, st); else ac.planT = S.t + 30;   // nothing it could have: it tries again in a little while
}
function startVacate(ac, auto){
  const pts = vacatePath(ac); ac.state = 'VACATING'; ac.need = null; ac.vacAuto = !!auto; ac.xing = ac.rwyId; ac.vacated = false; ac.taxiIn = false;   // leaving the runway it landed on
  setPath(ac, pts, 16, ['vacated']);
}
// ── a departure leaving the runway again (VAC): the exits ahead of it, the nearest free one first (on the side it came
// from, if there is one); with none ahead, on a runway with turning pads, round the pad at the end and back to the
// nearest one behind (never a 180 on the runway itself). Only the airport's own exits and holding points, never one with traffic waiting at it.
// [{ e, back }] in order of preference
function depExits(ac){
  const R = rwyOf(depRw(ac)), dir = depRw(ac) === R.lo ? 1 : -1, side = d => d > 0 ? 'W' : 'E';
  const at = ac.state === 'LINEUP' && ac.path && ac.path.pts.length ? ac.path.pts[ac.path.pts.length-1] : [ac.x, ac.y], m = R.mOf(at);
  const home = HOLDS[ac.hp] ? Math.sign(HOLDS[ac.hp].off || 0) : 0;
  const busy = e => S.acs.some(o => o !== ac && o.ground && ((o.hp === e && (['HOLDPT', 'LINEUP'].includes(o.state) || (o.state === 'TAXI' && !o.holdAt))) || dist(o.x, o.y, ...GN[HOLDS[e].node].p) < 70*M2NM)) ? 1 : 0;
  const can = (e, d) => (HOLDS[e].on ?? RWYS[0].id) === R.id && FIL[e] && FIL[e][side(d)] && FIL[e][side(d)].length && GN[HOLDS[e].node] && GN[HOLDS[e].rwy];
  const order = (L, from, d) => L.map(e => ({ e, a: (FIL[e][side(d)][0][0] - from)*d, b: busy(e), s: home && Math.sign(HOLDS[e].off || 0) !== home ? 1 : 0 })).filter(x => x.a > 20)
    .sort((x, y) => x.b - y.b || x.s - y.s || x.a - y.a);
  const keys = Object.keys(HOLDS), ahead = order(keys.filter(e => can(e, dir)), m, dir).map(x => ({ e: x.e, back: false }));
  const pad = !ahead.length && !R.ends && R.TURN_END && (dir > 0 ? R.TURN_E : R.TURN_W) && (dir > 0 ? R.TURN_E : R.TURN_W).length;
  const back = pad ? order(keys.filter(e => can(e, -dir)), dir > 0 ? R.TURN_END.E : R.TURN_END.W, -dir).map(x => ({ e: x.e, back: true })) : [];
  return ahead.length ? ahead : back;
}
// along the centreline at taxi speed (round the turning pad first when it backtracks), off through the exit's fillet
// and past its holding point until the whole aircraft is clear, a little way along the route back to its own holding
// point (it stops short of any other runway)
function depVacate(ac, ex, back){
  const R = rwyOf(depRw(ac)), dir = depRw(ac) === R.lo ? 1 : -1, H = HOLDS[ex], pts = [];
  if (back) for (const [mm, o] of dir > 0 ? R.TURN_E : R.TURN_W) pts.push(padPt(R, mm, o));
  pts.push(...filIn(ex, (back ? -dir : dir) > 0 ? 'W' : 'E'), GN[H.rwy].p, ...holdLink(ex).reverse(), GN[H.node].p);
  // (off by its own holding point: along the way back towards the apron instead)
  const own = HOLDS[ac.hp] && HOLDS[ac.hp].node, to = own && own !== H.node ? own : ac.stand && ac.stand.node, r = to && (route(H.node, to, undefined, vacFace(ex)) || route(H.node, to)), need = ((ac.perf.len || 40) + 20)/1852;
  if (r) for (let i = 1, D = 0; i < r.nodes.length - 1 && D < need; i++) {
    const a = GN[r.nodes[i-1]].p, n = GN[r.nodes[i]], L = dist(...a, ...n.p);
    if (n.p.hs || /^R/.test(n.id)) break;
    if (D + L > need) { const k = (need - D)/L, q = [a[0] + (n.p[0]-a[0])*k, a[1] + (n.p[1]-a[1])*k]; q.ext = true; pts.push(q); break; }
    pts.push(n.p); D += L;
  }
  Object.assign(ac, { state: 'TAXI', depVac: ex, xing: ac.rwyId, need: null, holdAt: null, held: false, cto: false, luq: false, luAfter: null });
  setPath(ac, pts, 20, ['depOff', { ex }]);
}
// TAXI for an arrival that has vacated: to its planned stand, or another (st), by the shortest route or via named taxiways
// APT.keepSide: a route that lines up with the stand's lead-in only by crossing the runway gives way to one, facing the same
// way at the start, that stays on this side
const rwyEdges = r => r.nodes.filter((id, i) => i > 1 && /^[Rx]\d/.test(id)).length;
function keepSide(r, plain){ if (!APT.keepSide || !r || !rwyEdges(r)) return r; const p = plain(); return p && rwyEdges(p) < rwyEdges(r) ? p : r; }
function taxiIn(ac, st, via, hold){
  // still rolling off (or re-routed while taxiing in): carry on to the vacate stop point, then on from there
  // the route starts the way it is facing: rolling off, along its vacate path into the stop point; otherwise from where it is
  const rolling = ac.path && !ac.taxiIn && !ac.vacated;
  let from, face;
  if (rolling && ac.vacNode) { const P = [[ac.x, ac.y], ...ac.path.pts.filter(p => !p.ext)], v = GN[ac.vacNode].p, q = P.length > 1 ? P[P.length-2] : P[0];
    from = ac.vacNode; face = dist(...q, ...v) > 1e-6 ? brg(...q, ...v) : ac.hdg; }
  else [from, face] = taxiStart(ac);
  // onto a stand: arriving the way its lead-in turns off, if there is such a route
  const qp = APT.queuePen ? queuePen(ac) : null;   // lanes with a queue of stopped aircraft on them cost more: go round by another where there is one
  const rt0 = pen => (!hold && face != null && keepSide(route(from, st.node, pen, face, leadInB(st)) || route(from, st.node, pen, face, brg(...st.lp, ...st.p)), () => route(from, st.node, pen, face))) || route(from, hold ? hold.node : st.node, pen, face)
    // no way round from where it stopped (it can't stay on the runway's exit): the tight turn, rather than a jam
    || (ac.vacated || rolling ? route(from, hold ? hold.node : st.node, pen) : null);
  const rt = pen => rt0(qp ? (pen ? e => pen(e)*qp(e) : qp) : pen);
  // no taxiways named: over the runway crossing that suits the traffic, not always the shortest way
  const r = via && via.length ? rt(viaPen(via)) : xBest(ac, rt); if (!r) return null; xNote(ac, r);
  if (!hold) takeStand(ac, st);
  let pts = r.nodes.map(id => GN[id].p);
  // a stand lane that leaves the taxiway at a sharp angle (the herringbone stands): the corner is swept round as one curve, not a V
  if (!hold) for (let i = r.nodes.length - 2; i > 0; i--) if (/^Cf/.test(r.nodes[i])) {
    const A = pts[i - 1], C = pts[i], B = pts[i + 1], M = 1/M2NM, la = dist(...A, ...C)*M, lb = dist(...C, ...B)*M;
    if (Math.abs(angDiff(brg(...A, ...C), brg(...C, ...B))) < 50 || la < 12 || lb < 12) break;
    const k = Math.min(30, la*0.8, lb*0.8), P0 = [C[0] + (A[0] - C[0])*k/la, C[1] + (A[1] - C[1])*k/la], P2 = [C[0] + (B[0] - C[0])*k/lb, C[1] + (B[1] - C[1])*k/lb], arc = [];
    for (let j = 0; j <= 8; j++) { const t = j/8, u = 1 - t; arc.push([u*u*P0[0] + 2*u*t*C[0] + t*t*P2[0], u*u*P0[1] + 2*u*t*C[1] + t*t*P2[1]]); }
    pts = [...pts.slice(0, i), ...arc, ...pts.slice(i + 1)]; break;
  }
  if (rolling) pts.splice(0, 1, ...ac.path.pts.filter(p => !p.ext));
  // (unless it is standing on the holding position of another runway, where its turn-off ends: that stays, or the crossing
  // ahead would never be asked for)
  else if (pts.length > 1 && !(pts[0].hs && pts[0].hs !== ac.rwyId) && (dist(ac.x, ac.y, ...pts[0]) < 0.01 || (Math.abs(angDiff(ac.hdg, brg(ac.x, ac.y, ...pts[0]))) > 90 && Math.abs(angDiff(ac.hdg, brg(ac.x, ac.y, ...pts[1]))) < 90))) pts.shift();   // already there, or passed it
  ac.taxiIn = true; ac.need = null; ac.held = false; ac.holdAt = null; ac.taxiVia = viaOf(r.tws, ac.exit);
  // to a holding point: it stops there and waits for the next taxi instruction
  if (hold) { if (pts.length > 1 || dist(ac.x, ac.y, ...pts[0]) > 0.003) setPath(ac, pts, 15, ['holdIn', { hold }]); else atHoldIn(ac, hold, true); return ac.taxiVia; }
  // a drive-through stand: in over whichever lane is the shorter way round, nose on towards the other
  let rev = false;
  if (st.out && !st.inPts && !rolling && !APT.doorsToTerminal) { const r2 = route(from, st.out.node, undefined, face) || route(from, st.out.node);
    if (r2 && pathLen(r2.nodes) < pathLen(r.nodes) - 30/1852) { rev = true; pts.length = 0; pts.push(...r2.nodes.map(id => GN[id].p), ...st.out.pts.slice(1).reverse()); } }
  if (st.inPts && !rev) pts.push(...st.inPts);   // a stand whose painted line is not straight (Dublin's self-manoeuvring S stands): along it
  pts.push(st.p);
  setPath(ac, pts, 15, ['onStand', { st, rev }], { inR: standInR(pts, st) });
  return ac.taxiVia;
}
function atHoldIn(ac, hold, quiet){
  ac.taxiIn = false; ac.vacated = true; ac.vacNode = hold.node; ac.holdAt = hold.id; ac.path = null; ac.gs = 0;
  // waiting there for its stand: nothing to ask for until the stand is free (stepStandWaits calls it then)
  if (standHeld(ac)) { ac.need = null; if (!quiet) pilot(ac, `${PH.atHoldPt(ac, hold)}, waiting for ${APT.standWord || 'stand'} ${ac.stand.id}`); return; }
  ac.need = `Holding at ${hold.id.replace(/~\d+$/, '')}`; if (!quiet) pilot(ac, PH.atHoldPt(ac, hold));
}
// on the runway, a vacating aircraft keeps its roll-out speed (or backtracks at VAC_RWY) and brakes in time for the
// first real turn on its path: the turn-off, or the turning circle
function vacSpeed(ac, dt){
  const P = ac.path.pts, cur = ac.gs || 0, dec = ac.vacDec || VAC_DEC;   // vacDec: braking planned for a given exit
  // (APT.rollKt: with a long way to the exit it keeps some speed on, rather than slowing early and holding the runway)
  const roll = APT.rollKt && !ac.backtrack ? Math.max(VAC_RWY, Math.min(cur, APT.rollKt)) : VAC_RWY;
  let v = cur > roll ? Math.max(roll, cur - (ac.vacDec ? Math.min(4.2, ac.vacDec) : 4.2)*dt) : cur > VAC_RWY ? cur : Math.min(VAC_RWY, cur + 2*dt);
  let d = 0, from = [ac.x, ac.y];
  let turnV = VAC_TURN, dBend = null;
  for (const p of P) {
    const seg = dist(...from, ...p); if (seg < 1e-6) continue;
    if (p.tight) { d += seg; turnV = PAD_V; break; }   // the turning pad: down to walking pace before it
    const off = Math.abs(angDiff(ac.hdg, brg(...from, ...p)));
    if (off > 25) break;
    if (off > 12 && dBend == null) dBend = d;          // the start of a rapid exit's sweep off the runway: no faster than VAC_RWY into it
    d += seg; from = p;
  }
  const lim = dBend == null ? Infinity : Math.sqrt(VAC_RWY*VAC_RWY + 2*Math.min(dec, TAXI_DEC)*dBend*3600);   // braked for at the rate it actually slows on the runway (TAXI_DEC)
  return Math.max(Math.min(ac.path.spd, cur, turnV), Math.min(v, lim, Math.sqrt(turnV*turnV + 2*dec*d*3600)));
}
// v: the speed it reaches the holding point at, cleared on while still taxiing: it keeps rolling onto the runway
// Taxiing along a runway (TAXI <holding point> VIA RWY): from the holding point it is at, onto the runway, along the
// centreline and off at another holding point of the same runway, as controllers do to save a long taxi round (a long
// runway with exits that suit, a stand beyond its end). The instruction is the clearance to enter and use the runway.
function rwyTaxiPath(A, B){
  const HA = HOLDS[A], HB = HOLDS[B];
  if (!HA || !HB || A === B) return { err: 'no such holding point.' };
  if ((HA.on ?? RWYS[0].id) !== (HB.on ?? RWYS[0].id)) return { err: `holding points ${A} and ${B} are on different runways.` };
  const R = holdRwy(A), d = Math.sign(HB.m - HA.m);
  if (!d || Math.abs(HB.m - HA.m) < 150) return { err: `${B} is too close to ${A} to use the runway between them.` };
  const sIn = d > 0 ? 'E' : 'W', sOut = d > 0 ? 'W' : 'E';   // the turn-on that heads the way it is going; the turn-off it arrives at from behind
  if (!FIL[A] || !FIL[A][sIn] || !FIL[A][sIn].length || !FIL[B] || !FIL[B][sOut] || !FIL[B][sOut].length || !GN[HA.node] || !GN[HA.rwy] || !GN[HB.node] || !GN[HB.rwy]) return { err: `there is no way onto the runway at ${A} towards ${B}, or off it at ${B}.` };
  const rid = R.id, mk = p => { const q = [p[0], p[1]]; return q; };
  const start = mk(GN[HA.node].p); start.hs = rid;
  const pts = [start, ...holdLink(A).map(mk), mk(GN[HA.rwy].p), ...filOut(A, sIn).map(mk)];
  const out = filIn(B, sOut).map(mk), m0 = R.mOf(pts[pts.length - 1]), m1 = R.mOf(out[0]);
  for (let m = m0 + d*40; (m1 - m)*d > 20; m += d*40) pts.push(R.rm(m, 0));
  pts.push(...out, mk(GN[HB.rwy].p), ...holdLink(B).reverse().map(mk));
  const end = mk(GN[HB.node].p); end.hs = rid; pts.push(end);
  return { pts, rid, mA: HA.m };
}
function rwyTaxi(ac, B, said, reads){
  const dep = ac.kind === 'DEP', A = dep ? (ac.state === 'HOLDPT' ? ac.hp : null) : (ac.state === 'VACATING' && !ac.onRwy && !ac.path && HOLDS[ac.holdAt] ? ac.holdAt : null);
  if (!A || !HOLDS[A] || ac.onRwy) { sys(`${ac.cs} must be stopped at a runway holding point to taxi along the runway.`); return false; }
  if (!HOLDS[B]) { sys(`There is no runway holding point ${B}.`); return false; }
  const r = rwyTaxiPath(A, B); if (r.err) { sys(`${ac.cs}: ${r.err}`); return false; }
  const tx = xTraffic(r.rid, r.mA, ac);
  if (tx.length) sys(`Careful: ${tx.map(o => o.cs).join(' and ')} on or about to use runway ${rwyName(r.rid)}.`, true);
  (ac.xok ||= []).push(r.rid); ac.need = null; ac.held = false; ac.luq = false; ac.cto = false;
  if (dep) { ac.hp = B; ac.state = 'TAXI'; ac.holdAt = null; setPath(ac, r.pts, 20, ['atHp', { hp: B }], { fine: true }); }
  else { ac.taxiIn = true; ac.holdAt = null; setPath(ac, r.pts, 20, ['holdIn', { hold: holdPt(B) }], { fine: true }); }
  said.push(`taxi to holding point ${hpWords(B)} via runway ${rwyName(r.rid)}`); reads.push(`holding point ${hpWords(B)} via runway ${rwyName(r.rid)}`);
  return true;
}
function startLineUp(ac, v){
  // the holding point is on one runway: if the departure runway in use is another one (it was changed while this aircraft taxied), line up for the end of this runway
  // (from a holding point at a runway end, only away from that end: the 18L end at Schiphol, E6, has no runway to the north)
  { const R0 = HOLDS[ac.hp] && holdRwy(ac.hp); ac.depRwyLock = false;
    if (R0 && rwyOf(depRw(ac)).id !== R0.id) { const E0 = HOLDS[ac.hp].end, ds = (HOLDS[ac.hp].dirs || []).filter(d => rwyOf(d).id === R0.id && (!E0 || d === E0)), pick = ds.find(d => d === S.rwy) || ds[0]; if (pick) { ac.depRwy = pick; ac.depRwyLock = true; } }
    // once on the runway it departs the way it lined up: a change of runway direction meanwhile doesn't swing it round
    // where it stands (it would take off from the far end, downwind)
    else if (R0) { ac.depRwy = depRw(ac); ac.depRwyLock = true; } }
  ac.state = 'LINEUP'; ac.onRwy = true; ac.rwyId = rwyOf(depRw(ac)).id; ac.need = null; ac.luq = false; ac.gs = ac.ias = v || 0;
  const back = true;
  // finish on a straight stretch of centreline, so the turn onto the runway rounds out into line instead of snapping onto it
  const pts = lineUpPath(ac, ac.hp), R = holdRwy(ac.hp), c = crsOf(depRw(ac)), e = pts[pts.length-1];
  const dir = Math.sin(c*D2R)*R.RU[0] + Math.cos(c*D2R)*R.RU[1] >= 0 ? 1 : -1;
  pts.push(R.rm(R.mOf(e) + dir*10, 0), R.rm(R.mOf(e) + dir*Math.max(35, taxiR(ac)*2), 0));
  setPath(ac, pts, 18, ['linedUp'], { fine: true, roll: !!ac.cto });
  return back;
}

// a departure taxiing to its runway holding point (not an intermediate one): it can be cleared to line up or take off
// before it gets there, and rolls straight on through the holding point
const luTaxi = ac => ac.kind === 'DEP' && ac.state === 'TAXI' && !!ac.path && !ac.path.ihp && !ac.holdAt && !ac.depVac && !!ac.hp && !!HOLDS[ac.hp];

// ═════════════════════════ commands ═════════════════════════
// a flight handed to the next unit is shown in its own colour and can't be selected or instructed
const outOfCtl = ac => !!ac.handed;
function findAc(token){
  if (!token) return null; token = token.toUpperCase();
  return S.acs.find(a => a.cs === token) || (token.length >= 3 && /\d/.test(token) ? S.acs.find(a => a.cs.endsWith(token)) : null) || null;
}
function windPhrase(){ const w = S.wx; return `wind ${w.vrb ? 'variable' : hdg3(w.dir)+' degrees'} ${w.spd} knots${w.gust ? ' gusting '+w.gust : ''}`; }
const viaWords = v => v.length ? ' via ' + v.map(t => (PHON[t] || t) + (v.line && v.line[0] === t ? ' ' + ((APT.lineSay || {})[v.line[1]] || LINE_SAY[v.line[1]]) : '')).join(', ') : '';
// a lane painted with more than one line (Manchester's NA, NB and Z: a blue and an orange line either side of the centre
// line; Gatwick's S: S West blue, S East red; crossovers between them): a word after the taxiway in VIA picks the line
// to keep to (TAXI T1 VIA Z CENTRE, TAXI 207 VIA NA BLUE, VIA S EAST), cutting across onto it at the first crossover.
// via.line = [taxiway, 'c' | 'b' | 'o' | 'r']
const LINE_WORDS = { CENTRE: 'c', CENTER: 'c', MIDDLE: 'c', CENTRELINE: 'c', BLUE: 'b', ORANGE: 'o', RED: 'r', WEST: 'b', EAST: 'r' }, LINE_SAY = { c: 'centre line', b: 'blue line', o: 'orange line', r: 'red line' };
let LINED = null;
const hasLines = tw => (LINED ||= new Set(GE.filter(e => e.line).map(e => e.tw))).has(tw);
// the taxiways after VIA (from toks[i]): returns the index of the last one read
let TWY_NAMES = null; const twyNames = () => TWY_NAMES || (TWY_NAMES = new Set(GE.map(e => e.tw).filter(Boolean)));
function readVia(toks, i, via){
  for (;;) {
    const t = toks[i+1];
    // Heathrow's links: LINK56, LINK 56 or L56 (when there is no taxiway L56)
    const lk = t === 'LINK' && /^\d+$/.test(toks[i+2] || '') ? 'LINK' + toks[i+2] : /^L\d+$/.test(t || '') && !PHON[t] ? 'LINK' + t.slice(1) : null;
    if (t && (/^[A-Z]{1,2}\d{0,2}$/.test(t) || /^LINK\d+$/.test(t) || (t !== 'APRON' && twyNames().has(t))) && PHON[t]) via.push(toks[++i]);   // any taxiway by its name: Geneva's OUTER, INNER, LINKA
    else if (lk && PHON[lk]) { via.push(lk); i += t === 'LINK' ? 2 : 1; }
    else if (t && LINE_WORDS[t] && via.length && hasLines(via[via.length-1])) { via.line = [via[via.length-1], LINE_WORDS[t]]; i++; if (toks[i+1] === 'LINE') i++; }
    else return i;
  }
}
// the cost weighting for a route through the named taxiways: 8 times the length off them, and with a line named, 8 times
// on that lane's other lines, its crossovers at their plain length
const viaPen = via => via.length ? e => via.line && e.bare && e.tw === via.line[0] ? 1/(e.k || 1) : (via.includes(e.tw) && !(via.line && e.line && via.line[0] === e.tw && e.line !== via.line[1])) || e.tw === 'APRON' ? 1 : 8 : undefined;
const SAY_AGAIN = ['say again', 'say again, you were broken', `${APT.coordName}, readability two, say again`, 'say again the last instruction'];
const garbleable = (ac, toks) => ac.airborne && !ac.emerg && ac.mode !== 'FINAL' && ac.state !== 'PRE' && toks.length && toks.every(t => /^([HLRACDS]\d{1,5}|SN|DCT|APP|HOLD)$/.test(t) || RW_ENDS.includes(t) || WP[t]);
// a heading or a direct-to off an RNP AR approach ends it: the crew needs a new approach clearance
// taken off its own navigation mid-descent (a heading, a hold): the crew stops descending at the next hundred feet,
// never below the approach altitude, and says so
function viaStop(ac, said, reads){
  ac.via = false; const a = Math.max(ac.cleared ?? 0, Math.round((ac.alt + Math.min(0, ac.vs)/6)/100)*100);
  if (a > (ac.cleared ?? 0) + 50) { ac.tgtAlt = ac.cleared = a; said.push(`maintain ${altWords(a)}`); reads.push(`maintaining ${altShort(a)}`); }
}
function rnpCancel(ac){ ac.app = null; ac.appId = null; ac.finI = null; ac.askedApp = false; if (ac.mode === 'HOLD') ac.mode = 'HDG'; sys(`${ac.cs} is off the RNP approach: clear it again when you want it back on.`); }
// take a flight out of the session (stuck or unwanted): frees its stand, hangar or tow stand, and everything waiting on it
function removeAc(ac){
  if (!ac || !S.acs.includes(ac)) return false;
  S.acs = S.acs.filter(x => x !== ac);
  for (const s of [...STANDS, ...HANGARS]) if (s.occ === ac) s.occ = null;
  if (S.sel === ac) S.sel = null;
  if (S.recalls) S.recalls = S.recalls.filter(r => r.ac !== ac);
  if (S.emg && S.emg.inspectAfter === ac) S.emg.inspectAfter = null;
  sys(`${ac.cs} removed from the session.`); emit('removed', ac);
  if (typeof renderSel === 'function') { renderSel(); renderStrips(true); }
  return true;
}
// ── de-icing. In freezing conditions with precipitation or freezing fog a departure is de-iced before it taxis: it asks, the
// controller approves (DEICE), it waits at the pad, and the holdover time runs from the end. A departure that waits
// past it is not allowed to take off and asks to be de-iced again.
function deiceNeeded(){
  const w = S.wx, wxs = (w.wx || []).join(' ') + ' ' + w.raw;
  return w.temp <= 3 && (/\b[-+]?(SN|SG|FZ[A-Z]*|GS|PL|IC)\b/.test(wxs) || (w.temp <= 0 && w.temp - w.dew <= 2));   // precipitation that freezes, freezing fog, or frost (at or below zero and within 2 degrees of the dew point)
}
const deiceHoldover = () => /\+SN|\+FZ|FZRA|FZDZ/.test(S.wx.raw) ? 15 : /SN|FZ/.test(S.wx.raw) ? 25 : 45;
const deiceWords = () => 'ground,';
// where an airport de-ices (APT.deice.mode, from the airport's profile):
//   'ready'  a timer after push-back: the aircraft asks once it is ready to taxi
//   'stand'  (the default for an airport with no pads configured; only when deiceNeeded() says the temperature and weather require it)
//            at the stand, before push-back, as at airports with no de-icing pad: the crew asks with its start-up request,
//            the trucks come to the stand (two steps in snow or freezing fog: Type I to clear it, Type IV to protect it),
//            the holdover time starts when the last fluid goes on and runs through the push-back and the taxi
const deiceMode = () => (typeof APT !== 'undefined' && APT.deice && APT.deice.mode) || 'stand';
//   'pad'    at a de-icing pad: asks once ready to taxi (as 'ready'); on DEICE it taxis to a free pad (APT.deice.pads: IHP ids),
//            queues for one when they are all busy, is treated there for 7-12 min (two steps in snow), and asks to taxi from the
//            pad with the holdover time running
const deicePads = () => ((APT.deice && APT.deice.pads) || []).map(p => typeof p === 'string' ? IHPS[p] : p && GN[p.node] ? p : null).filter(Boolean);   // an IHP id, or { id, node }
const padFree = p => !S.acs.some(o => o.deice && o.deice.pad === p.id && (o.deice.st === 'ON' || o.deice.st === 'GO'));
// to a pad: the shortest taxi route from where it is
function deicePadSend(ac){
  const pads = deicePads().filter(padFree); if (!pads.length) return false;
  let best = null;
  for (const p of pads) { const rt = routeAc(ac, p.node, viaPen([])); if (rt && (!best || pathLen(rt.nodes) < best.len)) best = { p, rt, len: pathLen(rt.nodes) }; }
  if (!best) return false;
  const pts = best.rt.nodes.map(id => GN[id].p);
  if (ac.pushed && !ac.leftStand && pts.length > 1 && Math.abs(angDiff(ac.hdg, brg(ac.x, ac.y, ...pts[1]))) < 90 && Math.abs(angDiff(ac.hdg, brg(ac.x, ac.y, ...pts[0]))) > 90) pts.shift();
  ac.deice = { st: 'GO', pad: best.p.id }; ac.state = 'TAXI'; ac.need = null; ac.leftStand = true; ac.held = false; ac.holdAt = null;
  setPath(ac, pts, 15, ['atDeice', { pad: best.p.id }], {});
  if (ac.stand && ac.stand.occ === ac) ac.stand.occ = null;
  return best.p.id;
}
const deiceFluid = () => /SN|SG|FZ|GS|PL|IC|\+/.test(S.wx.raw) ? 'Type I and Type IV, two steps' : 'Type I';
function deiceStart(ac, said, reads){
  if (!ac.deice || ac.deice.st === 'DONE') { sys(`${ac.cs} does not need de-icing.`); return; }
  if (deiceMode() === 'stand' && ac.state === 'PARKED') {
    const mins = /Type IV/.test(deiceFluid()) ? rnd(10, 15) : rnd(6, 9);
    ac.deice = { st: 'ON', end: S.t + mins*60, stand: true }; ac.need = null;
    said.push(`de-icing at the stand approved, ${deiceFluid()}, report when complete`); reads.push(`de-icing at the stand, will call when complete`); return;
  }
  if (deiceMode() === 'pad' && deicePads().length && ['READY', 'HELD', 'TAXI'].includes(ac.state) && ac.deice.st === 'ASK') {
    const id = deicePadSend(ac);
    if (id) { said.push(`taxi to de-icing pad ${id}, ${deiceFluid()}, report on the pad`); reads.push(`to pad ${id}`); }
    else { ac.deice = { st: 'QUEUE' }; ac.need = null; said.push('all de-icing pads are busy: hold position, you are next for a pad'); reads.push('holding for a pad'); }
    return;
  }
  if (ac.deice.st === 'QUEUE' || ac.deice.st === 'GO') { sys(`${ac.cs} is already on its way to, or waiting for, a de-icing pad.`); return; }
  const mins = ac.state === 'READY' ? rnd(7, 11) : rnd(3, 5);
  ac.deice = { st: 'ON', end: S.t + mins*60 }; ac.need = null;
  said.push('cleared to the de-icing pad, report when complete'); reads.push(`to the de-icing pad, will call when complete`);
}
// ── readback errors
const RB_RATE = 0.05;
const rbKind = t => /^[ACD]\d{1,5}$/.test(t) ? 'alt' : /^S\d{2,3}$/.test(t) ? 'spd' : /^[HLR]\d{1,3}$/.test(t) ? 'hdg' : null;
const rbVal = t => { const n = +t.slice(1); return rbKind(t) === 'alt' ? clamp(n < 400 ? n*100 : n, 1000, 30000) : rbKind(t) === 'hdg' ? (n % 360 || 360) : n; };
const rbSame = (a, b) => rbKind(a) === rbKind(b) && rbVal(a) === rbVal(b);
// EXP <runway>: the runway an arrival expects. Before its first call it is coordinated with the previous sector (no radio call)
function expectRwy(ac, rw, quiet){
  if (!RW_ENDS.includes(rw) || !FINAL[rw]) { sys(`${rw} is not a runway with an approach here.`, true); return false; }
  if (ac.app) { sys(`${ac.cs} is already cleared for the ${ac.app} approach: change it with APP ${rw}.`, true); return false; }
  if (ac.exp === rw) { sys(`${ac.cs} already expects runway ${rw}.`); return false; }
  ac.exp = rw;
  // already on its route: the new one picks up from the next fix it has in common
  if (ac.state !== 'PRE' && ac.route && ac.route.length && ARR_ROUTE[ac.gate] && ARR_ROUTE[ac.gate][rw]) {
    const nr = ARR_ROUTE[ac.gate][rw], j = nr.indexOf(ac.route[0]);
    if (j >= 0) ac.route = nr.slice(j);
  }
  if (!quiet) { sys(`${ac.cs}: expects runway ${rw}, coordinated with ${NEXT_UNIT && NEXT_UNIT[ac.gate] ? NEXT_UNIT[ac.gate][0] : 'the previous sector'}.`); coord(`${ac.cs} will expect runway ${rw}`, 'AREA'); }
  return true;
}
// a push back is an arc, not a corner: the tail comes off the stand line and sweeps round onto the taxilane on a radius
function pushArc(ac, pts, tmax = 28){
  const P = [[ac.x, ac.y], ...pts], out = [];
  for (let i = 1; i < P.length - 1; i++) {
    const a = out.length ? out[out.length-1] : P[0], b = P[i], c = P[i+1], ab = dist(...a, ...b), bc = dist(...b, ...c);
    const T = Math.min(tmax*M2NM, ab*0.95, bc*0.65);
    if (T < 3*M2NM) { out.push(b); continue; }
    const p1 = [b[0] - (b[0]-a[0])/ab*T, b[1] - (b[1]-a[1])/ab*T], p2 = [b[0] + (c[0]-b[0])/bc*T, b[1] + (c[1]-b[1])/bc*T];
    for (let k = 0; k <= 12; k++) { const t = k/12, u = 1 - t; out.push([u*u*p1[0] + 2*u*t*b[0] + t*t*p2[0], u*u*p1[1] + 2*u*t*b[1] + t*t*p2[1]]); }
  }
  out.push(P[P.length-1]);
  return out;
}
// a push back that swings no wing or tail into the aircraft on the stands either side: the usual line where that is clear,
// else one that turns tighter, or a little later or sooner. None clear (stands closer than the swing): the wing walkers
// see it out along the usual line (ac.pushFree: a pushing aircraft is not stopped short for parked neighbours).
function clearPush(ac, face){
  const raw = pushPath(ac, face), usual = pushArc(ac, raw); ac.pushFree = false;
  const mid = acMid(ac), near = S.acs.filter(o => o !== ac && o.ground && (o.state === 'PARKED' || o.state === 'ONSTAND') && dist(...mid, o.x, o.y) < 0.11).map(o => outline(acMid(o), bodyHdg(o), o.perf));
  if (!near.length) return usual;
  const start = outline(mid, bodyHdg(ac), ac.perf), was = near.map(B => outlineGap(start, B));
  const clear = pts => { let from = mid, h = bodyHdg(ac);
    for (const to of pts) { const L = dist(...from, ...to)/M2NM, n = Math.ceil(L/2); if (!n) continue; const dir = brg(...from, ...to);
      for (let i = 1; i <= n; i++) { h = norm(h + clamp(angDiff(h, norm(dir + 180)), -L/n*6, L/n*6));
        const A = outline([from[0] + (to[0] - from[0])*i/n, from[1] + (to[1] - from[1])*i/n], h, ac.perf);
        if (near.some((B, k) => { const g = outlineGap(A, B); return g < 1.5 && g < was[k] - 0.3; })) return false; }
      from = to; }
    return true; };
  if (clear(usual)) return usual;
  const u = raw.length > 1 ? dirv(brg(ac.x, ac.y, ...raw[0])) : null;
  for (const e of u ? [0, -6, 6, -12, 12, -18, 18, 26] : [0]) for (const t of [28, 16, 8, 2]) {
    const q = raw.map((p, i) => i === 0 && e ? [p[0] + u[0]*e*M2NM, p[1] + u[1]*e*M2NM] : p), pts = pushArc(ac, q, t);
    if (clear(pts)) return pts; }
  ac.pushFree = true;
  return usual;
}
// the tug takes a stuck aircraft back along the way it came, about 120 m, and leaves it holding there for a new taxi
// (or to carry on). Returns why not, or null.
function towBack(ac){
  if (!ac.ground || ac.onRwy || ac.xing) return 'is on or crossing a runway';
  if (ac.backing) return 'is already being backed up';
  const pts = []; let last = [ac.x, ac.y], L = 0;
  for (let i = (ac.trail || []).length - 1; i >= 0 && L < 120*M2NM; i--) { const q = ac.trail[i], d = dist(...last, ...q); if (d < 3*M2NM) continue; pts.push(q); L += d; last = q; }
  if (L < 10*M2NM) return 'has nowhere to be towed back to';
  ac.trail = ac.trail.filter(q => !pts.includes(q));
  ac.bk = { path: ac.path, pts, from: [ac.x, ac.y], hold: true }; ac.backing = 'TUG'; ac.held = false; ac.waiting = null; ac.yieldTo = null; ac.solid = null; ac.stillT = 0;
  setPath(ac, pts, 4, ['backedOff', {}], { reverse: true, tug: true, fine: true });
  return null;
}
// STAR <name>: an arrival is re-cleared onto another arrival route, one that comes in from the same side of the field.
// Each entry gate has its own route; its STAR is named from the airport's table (the one whose fixes the route follows).
let STAR_TABLE;
function starName(g, key){
  if (STAR_TABLE === undefined) { try { STAR_TABLE = new Function(`return typeof ${APT.icao} !== 'undefined' ? ${APT.icao}.STARS : null`)(); } catch (e) { STAR_TABLE = null; } }
  const rt = ARR_ROUTE[g] && ARR_ROUTE[g][key]; if (!rt || !STAR_TABLE) return null;
  let best = null, bn = 1;
  for (const [k, st] of Object.entries(STAR_TABLE)) {
    if (st.rwy && st.rwy !== key) continue;
    const pts = st.pts || st[key]; if (!pts) continue;                 // (Brisbane: a route for each runway)
    let j = 0, n = 0; for (const p of pts) { const at = rt.indexOf(p[0], j); if (at >= 0) { n++; j = at + 1; } }
    if (n > bn) { bn = n; best = st.name || k; }
  }
  return best;
}
const starKey = n => String(n).toUpperCase().replace(/\s+/g, '');
function starChoices(ac){
  if (ac.state !== 'PRE' && dist(ac.x, ac.y, ...RADAR_REF) < 25) return [];   // close in, it is off the arrival route and on its way to the runway
  const key = arrKey(ac), side = g => brg(...RADAR_REF, ...ENTRY[g]), own = starName(ac.gate, key), seen = new Set([own]);
  return Object.keys(ARR_ROUTE).filter(g => g !== ac.gate && ENTRY[g] && ENTRY[ac.gate] && Math.abs(angDiff(side(ac.gate), side(g))) <= 100)
    .map(g => ({ g, name: starName(g, key) })).filter(c => c.name && !seen.has(c.name) && seen.add(c.name));
}
function giveStar(ac, name, quiet){
  if (ac.app) { sys(`${ac.cs} is already cleared for its approach: it is past the arrival route.`, true); return null; }
  const c = starChoices(ac).find(c => starKey(c.name) === starKey(name));
  if (!c) { const L = starChoices(ac).map(c => c.name); sys(`${ac.cs}: no ${name} arrival from that side. ${L.length ? 'Choose ' + L.join(', ') + '.' : 'There is no other arrival route from there.'}`, true); return null; }
  ac.gate = c.g;
  // on its way already: it joins the new route at the nearest fix that doesn't take it back out
  if (ac.state !== 'PRE' && ac.route && ac.route.length) {
    // (at a fix of the new arrival itself, never straight onto the downwind or base that follows it)
    const nr = ARR_ROUTE[c.g][arrKey(ac)], st = Object.entries(STAR_TABLE || {}).find(([k, v]) => (v.name || k) === c.name), own = new Set(st ? (st[1].pts || st[1][arrKey(ac)] || []).map(p => p[0]) : []);
    let j = 0, bd = Infinity; nr.forEach((id, i) => { const w = WP[id]; if (!w || !own.has(id)) return; const d = dist(ac.x, ac.y, ...w.p); if (d < bd) { bd = d; j = i; } });
    ac.route = nr.slice(j);
  }
  if (!quiet) { sys(`${ac.cs}: re-cleared via the ${c.name} arrival, coordinated with ${NEXT_UNIT && NEXT_UNIT[ac.gate] ? NEXT_UNIT[ac.gate][0] : 'the previous sector'}.`); coord(`${ac.cs} now via ${c.name}`, 'AREA'); }
  return c.name;
}
function rbApply(ac, tok, reads){
  const kind = rbKind(tok), right = rbVal(tok); let wrong, text;
  if (kind === 'alt') {
    const lvls = [right - 1000, right + 1000].filter(v => v >= 2000 && v <= 30000 && Math.abs(v - ac.alt) > 300); if (!lvls.length) return;
    wrong = lvls[Math.floor(Math.random()*lvls.length)]; ac.tgtAlt = ac.cleared = wrong; ac.via = false;
    text = PH.alt(wrong, wrong > ac.alt + 50, ac)[1];
  } else if (kind === 'spd') {
    wrong = clamp(right + (Math.random() < 0.5 ? -20 : 20), ac.perf.vapp, ac.alt < 9900 ? 250 : 330); if (wrong === right) return;
    ac.tgtSpd = wrong; text = PH.speed(wrong, ac)[1];
  } else {
    wrong = ((right + (Math.random() < 0.5 ? -1 : 1)*Math.round(rnd(2, 4))*10) % 360 + 360) % 360 || 360; ac.tgtHdg = wrong;
    text = `${tok[0] === 'L' ? 'turning left ' : tok[0] === 'R' ? 'turning right ' : ''}heading ${String(wrong).padStart(3, '0')}`;
  }
  reads.length = 0; reads.push(text);
  ac.rbErr = { kind, right, wrong, t: S.t, tok };
}
function stepReadbacks(){
  for (const ac of S.acs) { const E = ac.rbErr; if (E && S.t - E.t > 90) {
    ac.rbErr = null; SC(ac).pts -= 15; SC(ac).infr++;
    sys(`${ac.cs} flew ${E.kind === 'alt' ? altShort(E.wrong) : E.kind === 'spd' ? E.wrong + ' kt' : 'heading ' + E.wrong} instead of ${E.kind === 'alt' ? altShort(E.right) : E.kind === 'spd' ? E.right + ' kt' : 'heading ' + E.right}: the readback was wrong and not corrected.`, true);
  } }
}
function command(str){ inCmd = true; try { return commandRun(str); } finally { inCmd = false; } }
function commandRun(str){
  const toks = str.trim().toUpperCase().replace(/\bLINK\s+([0-9A-Z])\b/g, 'LINK$1').replace(/\bTAXI\s+TO\b/g, 'TAXI').split(/\s+/).filter(Boolean);   // "LINK 1" typed with a space is LINK1; "TAXI TO N2" is TAXI N2
  if (!toks.length) return;
  // a callsign that was split by a space (CAR 9 H20): join the first words back up when together they name a flight
  for (let n = 3; n >= 2; n--) { if (toks.length >= n) { const j = toks.slice(0, n).join(''); if (!S.acs.some(a => a.cs === toks[0]) && S.acs.some(a => a.cs === j)) { toks.splice(0, n, j); break; } } }
  if (toks.length === 2 && /^(REMOVE|DELETE|DEL)$/.test(toks[0]) && findAc(toks[1])) toks.reverse();   // "REMOVE BAW123" as well as "BAW123 REMOVE"
  if (typeof vehCommand === 'function' && vehCommand(toks)) return;
  if (typeof lvpCommand === 'function' && lvpCommand(toks)) return;
  if (typeof eqCommand === 'function' && eqCommand(toks)) return;   // STBY: equip.js
  if (typeof vfrCommand === 'function' && vfrCommand(toks)) return;   // VFR transits: vfr.js   // LVP / LVP OFF: night.js   // a radio vehicle (OPS, FIRE): vehicles.js
  let ac = findAc(toks[0]);
  if (ac) toks.shift(); else ac = S.sel;
  if (ac && toks[0] === ac.cs.toUpperCase()) toks.shift();   // the box already held the callsign and it was typed again
  if (!ac || !S.acs.includes(ac)) { sys('Select a flight first, or start the command with its callsign.'); return; }
  if (toks.length === 1 && /^(REMOVE|DELETE|DEL)$/.test(toks[0])) { removeAc(ac); return; }   // works on any flight, yours or not
  if (outOfCtl(ac)) { sys(`${ac.cs} has been transferred to ${NEXT_UNIT[ac.gate][0]}: it is no longer under your control.`); return; }
  if (!aiCtx && aiOwns(ac)) takeOver(ac);   // an instruction to a flight the AI is working: you take it back
  if (ac.state === 'PRE' && toks[0] === 'STAR' && toks.length > 1 && ac.kind === 'ARR') { if (!aiCtx) select(ac); giveStar(ac, toks.slice(1).join('')); renderSel(); return; }
  if (ac.state === 'PRE' && toks.length === 2 && toks[0] === 'EXP' && ac.kind === 'ARR') { if (!aiCtx) select(ac); expectRwy(ac, toks[1]); return; }
  if (ac.state === 'PRE') { if (!aiCtx) select(ac); sys(`${ac.cs} is not on your frequency yet: it calls ${APT.radar[0]} at ${ARR_ROUTE[ac.gate][arrKey(ac)][0] ? 'the boundary' : 'entry'}.`); return; }
  if (!aiCtx) select(ac);
  { const why = typeof eqBlock === 'function' && eqBlock(ac, toks); if (why) { sys(why, true); return; } }
  const said = [], reads = [];
  const air = ac.airborne;
  if (ac.lost && !(toks.length === 1 && toks[0] === 'REL')) { sys(`${ac.cs} is not on your frequency: it was sent to ${ac.lost.f}. Wait for it to come back.`, true); return; }
  if (ac.deice && ac.deice.st === 'ON' && !toks.every(t => t === 'DEICE' || t === 'DI')) { pilot(ac, 'standing by, we are still being de-iced'); return; }
  // out of radio range: nothing reaches the crew at all
  if (garbleable(ac, toks) && rdyRatio(ac) > 1 && !aiCtx) { sys(`No reply from ${ac.cs}: at ${Math.round(Math.hypot(ac.x - RADAR_REF[0], ac.y - RADAR_REF[1]))} NM and ${altShort(Math.round(ac.alt/100)*100)} it is beyond radio range of the field. Try again as it climbs or comes closer.`); ac.need = 'No reply'; renderSel(); return; }
  const snap = garbleable(ac, toks) && Math.random() < missP(ac) ? { ...ac } : null;   // the crew misses it now and then, more often on a weak signal
  // "negative" / "correction" before a re-issued instruction: the crew had it wrong and is being put right
  while (toks.length > 1 && /^(NEGATIVE|NEG|CORRECTION|CORR)$/.test(toks[0])) toks.shift();
  // an instruction the crew read back wrongly (see rbPlan below): re-issuing the same kind of instruction puts it right
  if (ac.rbErr && toks.length) { const k = rbKind(toks[0]); if (k === ac.rbErr.kind) { const ok = rbSame(toks[0], ac.rbErr.right); if (ok && !aiCtx) { SC(ac).pts += 8; sys(`${ac.cs}: readback corrected.`); } ac.rbErr = null; } }
  // the flight that took another's instruction is put right: any new instruction to it
  if (ac.csErr && !aiCtx) { SC(ac).pts += 8; sys(`${ac.cs}: the callsign confusion is put right. Now give ${ac.csErr.for} its instruction again.`); ac.csErr = null; }
  // ... or the wrong flight takes this one: the instruction goes to it, and the one it was meant for hears nothing
  const callTo = ac, taker = !snap && csTaker(ac, toks);
  if (taker) { ac = taker; ac.csErr = { for: callTo.cs, t: S.t }; }
  // now and then a crew reads back a level, heading or speed wrongly and flies it that way until put right
  const rbPlan = !snap && !taker && !aiCtx && humanWorking() && !ac.rbErr && toks.length === 1 && garbleable(ac, toks) && rbKind(toks[0]) && Math.random() < RB_RATE ? toks[0] : null;
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i]; let r;
    if (ac.fxCct && ac.fxCct.leg && air && typeof fxCctCmd === 'function' && fxCctCmd(ac, t, said, reads)) { /* circuit traffic (fieldfx.js) */ }
    else if ((r = t.match(/^([HLR])(\d{1,3})$/)) && air) {
      const h = (+r[2]) % 360 || 360; ac.mode = 'HDG'; ac.tgtHdg = h; ac.turnDir = r[1]==='L' ? -1 : r[1]==='R' ? 1 : 0; ac.route = []; ac.onSid = false; ac.divDct = false;
      if (['HOLDING','INBOUND','FINAL'].includes(ac.state)) ac.state = 'VECTORS';
      if (ac.appId && finOf(ac).rnp) rnpCancel(ac);
      if (ac.via) viaStop(ac, said, reads);
      const dif = angDiff(ac.hdg, h);
      const ts = r[1]==='L' ? 'turn left' : r[1]==='R' ? 'turn right' : (Math.abs(dif) < 4 ? 'fly' : dif < 0 ? 'turn left' : 'turn right');
      said.push(`${ts} heading ${hdg3(h)}`); reads.push(`${ts.replace('turn ','').replace('fly','')} heading ${hdg3(h)}`.trim());
    } else if ((r = t.match(/^[ACD](\d{1,5})$/)) && air) {
      let a = +r[1]; if (a < 400) a *= 100; a = clamp(a, 1000, 30000);
      const up = a > ac.alt + 50; ac.tgtAlt = ac.cleared = a; ac.via = false; if (up && ac.need === 'Request climb') ac.need = null;
      const q = a <= APT.ta && ac.alt > APT.ta ? `, ${PH.altim()}` : '', [sa, ra] = PH.alt(a, up, ac);
      said.push(sa + q); reads.push(ra + q);
    } else if ((r = t.match(/^S(\d{2,3})$/)) && air && +r[1] > 0) {
      let s = clamp(+r[1], ac.perf.vapp, 330);
      if (s > 250 && ac.alt < 9900 && !isMil(ac)) { s = 250; said.push('speed 250 knots'); reads.push('unable more than 250 knots below flight level 100, speed 250'); ac.tgtSpd = 250; ac.spdAssigned = true; }
      else { ac.tgtSpd = s; ac.spdAssigned = true;
      { const [sa, ra] = PH.speed(s, ac); said.push(sa); reads.push(ra); } }
    } else if ((t === 'SN' || t === 'S0') && air) { ac.spdAssigned = false; ac.tgtSpd = null; said.push('no speed restriction'); reads.push('no speed restriction'); }
    else if (t === 'DCT' && air) {
      const id = toks[i+1], w = id && WP[id];
      if (!w) { sys(`Unknown fix ${id||''}. Fixes: ${Object.keys(WP).filter(k => !WP[k].hide).join(' ')}`); return; }
      i++; const idx = ac.route.indexOf(id); ac.onSid = false;
      if (ac.appId && finOf(ac).rnp && id !== finOf(ac).entry) rnpCancel(ac);
      ac.route = idx >= 0 ? ac.route.slice(idx) : (ac.kind === 'DEP' && exitRouteOf(ac).includes(id) ? exitRouteOf(ac).slice(exitRouteOf(ac).indexOf(id)) : [id]); ac.mode = 'NAV';
      if (ac.alt < 3500 && crossesRock(ac, w.p)) sys(`Caution: ${ac.cs} direct ${id} tracks over ${APT.terrain.name}.`, true);
      if (ac.state === 'HOLDING') ac.state = 'VECTORS';
      if (ac.kind === 'DEP' && ac.need && ac.need.startsWith('Request')) ac.need = null;
      if (ac.diverting && id === ac.diverting) { ac.need = null; ac.state = 'DIVERTING'; }
      said.push(`proceed direct ${id}`); reads.push(`direct ${id}`);
    } else if (t === 'STAR' && air && ac.kind === 'ARR') {
      // two words ("NUGRA 2H") or one
      const two = toks[i+2] && starChoices(ac).some(c => starKey(c.name) === starKey(toks[i+1] + toks[i+2]));
      const nm = two ? toks[i+1] + toks[i+2] : toks[i+1]; if (!nm) continue; i += two ? 2 : 1;
      const got = giveStar(ac, nm, true); if (!got) continue;
      said.push(`cleared via the ${got} arrival`); reads.push(`${got} arrival`);
    } else if (t === 'EXP' && air && ac.kind === 'ARR') {
      // expect a runway: the approach to plan for, before it is cleared for it. The crew replans its route onto it.
      const rw = toks[i+1]; if (!rw || !expectRwy(ac, rw, true)) continue; i++;
      said.push(`expect runway ${rw}${ac.mode === 'NAV' ? '' : ' approach'}`); reads.push(`expecting runway ${rw}`);
    } else if (t === 'APP' && air) {
      const rw = RW_ENDS.includes(toks[i+1]) ? toks[++i] : landRw(ac);
      // RNP: "APP RNP", "APP 05 RNPY", "APP RNP Z" (airports with RNP approaches only)
      let v = null; if (APT.rnp && /^RNP[A-Z]?$/.test(toks[i+1] || '')) { v = toks[++i].slice(3) || (/^[A-Z]$/.test(toks[i+1] || '') ? toks[++i] : '*'); }
      if (ac.kind !== 'ARR') { sys(`${ac.cs} is a departure.`); continue; }
      const key = v ? APT.rnp(ac, rw, v) : APT.appKey ? APT.appKey(rw) : null;   // (appKey: the approach this weather gives, kept once cleared)
      if (v && !key) { sys(`There is no RNP ${v} approach to runway ${rw}.`); return; }
      const F = FINAL[key || rw];
      const lim = windLimit(ac, rw) || (appMinsOk(F, rw, S.wx) ? null : (F.rnp ? 'weather below the RNP minima' : APT.minsText)) || (typeof lvoLimit === 'function' ? lvoLimit(ac, F, rw) : null) || (typeof worksLimit === 'function' ? worksLimit(ac, F, rw) : null);
      if (lim) {
        atc(ac, `this will be ${F.rnp ? 'the ' + F.spoken : 'a ' + APT.appName + ' runway ' + rw}`);
        // below the circling minima but good enough for RNP: the crew asks for it instead of holding
        if (!key && APT.rnp && !windLimit(ac, rw) && APT.rnpMinsOk(S.wx, rw)) { pilot(ac, `unable, ${lim} for runway ${rw}, request RNP approach`); ac.need = 'Request RNP approach'; return; }
        pilot(ac, `unable, ${lim} for runway ${rw}, we'll hold and see if it improves`); ac.need = 'Unable approach'; if (!ac.divertAt && !ac.diverting) { ac.divertAt = S.t + 120; ac.divertTo = APT.divertTo(ac); } return;
      }
      ac.app = rw; ac.appId = key; ac.finI = null; ac.missRoute = null; ac.gatesDone = null; ac.checked = false; ac.shearChecked = false; ac.warnedCtl = false; ac.diverting = null; ac.divertAt = null; ac.gaTurnDone = false;
      if (F.rnp && ac.mode !== 'NAV' && ac.mode !== 'HOLD') { ac.mode = 'NAV'; ac.route = []; }   // RNP AR is flown from the IAF, never joined from vectors
      if (ac.mode === 'HDG' && !willIntercept(ac, F)) { ac.mode = 'NAV'; ac.route = []; sys(`${ac.cs} is not on an intercept heading: it will route own navigation to ${F.entryName}.`); }
      if (ac.mode === 'NAV' || ac.mode === 'HOLD') {
        const entry = F.entry;
        const i2 = ac.route.indexOf(entry), iv = (F.via || []).map(x => ac.route.indexOf(x)).find(j => j >= 0);
        ac.route = i2 >= 0 ? ac.route.slice(0, i2+1) : iv != null ? [...ac.route.slice(0, iv+1), entry] : APT.appRoute && APT.appRoute(ac, rw, F) || [entry];   // (appRoute: the way round to the entry from past it, as after a go-around)
        ac.mode = 'NAV'; ac.state = 'VECTORS';
      }
      // from own navigation the descent follows the published altitudes (viaAlt) down to the approach altitude;
      // joining from vectors it keeps its assigned altitude until established
      { const aa = F.alt || APT.appAlt, up = !!F.climbIaf && (ac.cleared ?? 0) < aa;   // climbIaf: the approach starts higher (Innsbruck's ELMEM)
        ac.via = ac.mode === 'NAV';
        if (up && ac.mode === 'NAV') { ac.tgtAlt = ac.cleared = aa; const [sa, ra] = PH.alt(aa, up, ac); said.push(sa); reads.push(ra); }
        else if ((ac.cleared ?? 99999) > aa && ac.mode === 'NAV') { ac.tgtAlt = ac.cleared = aa; const [sa, ra] = PH.via(aa, ac); said.push(sa + (ac.alt > APT.ta ? `, ${PH.altim()}` : '')); reads.push(ra); } }
      said.push(F.phrase ? F.phrase(rw) : `this will be a surveillance radar approach runway ${rw}, terminating at Point ${F.name}, report visual`);
      reads.push(F.read ? F.read(rw) : `SRA runway ${rw}, wilco`);
      if (ac.state === 'MISSED') { ac.state = 'VECTORS'; ac.gaTurn = true; }
      if (ac.need && /Initial|Holding|Missed|Request (RNP )?approach|Unable approach/.test(ac.need)) ac.need = null;
    } else if (t === 'HOLD' && air) {
      const fix = toks[i+1] && WP[toks[i+1]] ? toks[++i] : null;
      if (ac.via) viaStop(ac, said, reads);
      if (ac.app && ac.kind === 'ARR') { ac.app = null; ac.appId = null; ac.finI = null; ac.ctl = false; ac.askedApp = false; }   // holding cancels the approach clearance
      ac.mode = 'HOLD'; ac.state = 'HOLDING';
      ac.hold = fix ? { c: WP[fix].p, inb: (WP[fix].hold||{}).inb ?? brg(ac.x, ac.y, ...WP[fix].p), ph: 'in', name: fix, left: !!(WP[fix].hold||{}).left } : { c: [ac.x, ac.y], inb: ac.hdg, ph: 'turn1', name: 'present position', t: 0 };
      said.push(`hold at ${ac.hold.name}, ${ac.hold.left ? 'left' : 'right'} hand pattern${fix ? ', inbound track '+hdg3(ac.hold.inb) : ''}, expect further clearance in one zero minutes`);
      reads.push(`hold ${ac.hold.name}`);
    } else if (t === 'CTL') {
      if (ac.kind !== 'ARR' || !air) { sys(`${ac.cs} is not on approach.`); continue; }
      { const blk = rwyBlocked(landRw(ac)); if (blk) { sys(`Runway ${landRw(ac)} is closed (${blk}): you can't clear ${ac.cs} to land. Hold it or send it around.`, true); continue; } }
      const rw = landRw(ac); ac.ctl = true; ac.need = null; ac.freq = 'TWR';
      { const [sa, ra] = PH.ctl(ac, rw); said.push(sa); reads.push(ra); }
      if (APT.xing && (S.xing.st === 'OPEN' || S.xing.st === 'OPENING')) sys('Winston Churchill Avenue is still open.');
    } else if (t === 'GA' && air) {
      if (ac.kind !== 'ARR') { sys(`${ac.cs} is a departure.`); continue; }
      emgOnGA(ac); goAround(ac, null); said.push(`go around, I say again go around, climb ${altWords(APT.gaAlt)}`); reads.push(`going around, climbing ${altShort(APT.gaAlt)}`);
    } else if (t === 'HO' || t === 'CONT') {
      if (!air) { sys(`${ac.cs} is on the ground and stays with Tower.`); continue; }
      const unit = ac.kind === 'DEP' ? (ac.freq === 'TWR' ? APT.depRadar || APT.radar : NEXT_UNIT[ac.gate]) : APT.tower;
      const fq = toks[i+1] && /^1\d\d(\.\d{1,3})?$/.test(toks[i+1]) ? toks[++i] : unit[1];
      if (fq !== unit[1] && +fq !== +unit[1]) {   // wrong frequency: the crew reads it back, finds nobody there and comes back
        ac.lost = { f: fq, until: S.t + rnd(25, 45) };
        said.push(`contact ${unit[0]} ${fq}`); reads.push(`${fq}, ${ac.kind === 'DEP' && ac.freq !== 'TWR' ? 'good day' : 'thanks'}`);
        if (ac.need && /^(Airborne|Ready for transfer|Back on)/.test(ac.need)) ac.need = null;
        continue;
      }
      if (ac.kind === 'DEP' && ac.freq === 'TWR') { ac.freq = 'RAD'; if (ac.need && /^(Airborne|Back on)/.test(ac.need)) ac.need = null; }
      else if (ac.kind === 'DEP') { ac.hoBy = aiCtx ? S.aiScore : S.score; ac.handed = true; ac.need = null; ac.aiLev = null; ac.aiWhy = ''; ac.tgtAlt = ac.cleared = Math.max(ac.tgtAlt ?? 0, ac.cleared ?? 0, (APT.climbFL || 80)*100); }   // the next unit climbs it on
      else { ac.freq = 'TWR'; if (ac.need === 'Back on frequency') ac.need = null; }
      said.push(`contact ${unit[0]} ${unit[1]}`); reads.push(`${unit[1]}, ${ac.handed ? 'good day' : 'thanks'}`);
    } else if (t === 'TOW') {
      // TOW [holding point] [VIA taxiways]: approve the tug's request (or, held at a holding point, send it on), by the
      // shortest route or the one through the named taxiways; to a holding point, it stops there and waits
      const heldAt = ac.state === 'TOW' && ac.towHold;
      if (!heldAt && (ac.need !== 'Request tow' || !ac.tow || !ac.tow.to)) { sys(ac.state === 'TOW' ? `${ac.cs} is already under tow: it can be re-routed once it is holding.` : `${ac.cs} has no tow request.`); continue; }
      const hold = toks[i+1] && holdPt(toks[i+1]) ? holdPt(toks[++i]) : null;
      const via = []; if (toks[i+1] === 'VIA') i = readVia(toks, i + 1, via);
      if (hold && heldAt && hold.node === ac.towNode) { sys(`${ac.cs} is already holding at ${hold.id.replace(/~\d+$/, '')}.`); continue; }
      const to = ac.tow.to, from = ac.stand, cross = !heldAt && from.area === 'south' && to.area !== 'south';
      if (hold && cross) { sys(`The tow from ${from.id} crosses the runway at Charlie: it can't stop on the way.`); continue; }
      const plan = cross ? null : towPlan(ac, to, { via, hold }), raw = cross ? towPathSouth(ac, to) : null;
      if (!plan && !raw) { sys(`No tow route to ${hold ? 'holding point ' + hold.id.replace(/~\d+$/, '') : towDest(to)}.`); continue; }
      if (!heldAt) {
        if (from.area === 'hangar') { ac.x = from.lp[0]; ac.y = from.lp[1]; ac.hdg = from.hdg; ac.mg = ac.bh = null; }   // the doors open: it comes out onto the apron
        ac.towWas = ac.state; if (from.occ === ac) from.occ = null; ac.state = 'TOW'; ac.towCross = cross; ac.rtowed = true;   // moved once: no random tow after this one
      }
      ac.need = null; ac.towHold = null; ac.towNode = null; ac.held = false; ac.towTgt = hold ? hold.id : null;
      const H = hold && hold.id.replace(/~\d+$/, ''), vw = via.length ? ', via ' + via.join(' ') : '';
      // pushed back off the stand first, where it is on one; then towed along its route at a tug's pace
      const tow = onDone => {
        const pts = raw ? raw.map((p, k) => { const q = [p[0], p[1]]; if (k) q.tight = true; return q; }) : plan.pts, o = raw ? {} : { inR: plan.inR };
        if (plan && plan.push) { ac.towNext = plan.pts; setPath(ac, pushArc(ac, plan.push), 3, ['towOn', { pts, done: onDone, o }], { reverse: true }); } else setPath(ac, pts, TOW_KT, onDone, o);
      };
      if (hold) tow(['towHeld', { hold, H }]);
      else tow(['towIn', { to, was: ac.towWas, then: ac.tow.then }]);
      const what = hold ? `tow to holding point ${H}${vw}, hold there` : `${heldAt && !ac.emgTow ? 'continue tow' : 'tow approved'} to ${towDest(to)}${vw}`;
      log('atc', `Tug with ${ac.cs}, ${what}${cross ? ', cross runway ' + S.rwy + ' at Charlie, report vacated' : ''}`, 'TOWER');
      say(`Tug with ${spoken(ac.cs)}, ${hold ? `tow to holding point ${hpWords(hold.id)}${via.length ? ', via ' + via.map(t => PHON[t] || t).join(', ') : ''}, hold there` : `${heldAt && !ac.emgTow ? 'continue tow' : 'tow approved'} to ${towDest(to)}${via.length ? ', via ' + via.map(t => PHON[t] || t).join(', ') : ''}`}`, 'atc');
      ac.emgTow = false;
      return renderSel && renderSel();
    } else if (t === 'CLR' && !air) {
      // IFR clearance from Delivery: the suggested one (SID, initial climb, squawk), or amended: CLR A50, CLR SQK 4521, CLR A50 SQK 4521
      if (ac.kind !== 'DEP' || ac.state !== 'PARKED' || ac.clrd) { sys(`${ac.cs} ${ac.clrd ? 'already has its clearance' : 'does not need a clearance now'}.`); continue; }
      let alt = null, sqk = null;
      for (let m; i + 1 < toks.length && ((m = toks[i+1].match(/^A(\d{2,3})$/)) || /^SQK$/.test(toks[i+1]) || /^[0-7]{4}$/.test(toks[i+1])); i++) {
        if (m) alt = +m[1] * 100; else if (toks[i+1] === 'SQK') { if (/^[0-7]{4}$/.test(toks[i+2] || '')) { sqk = toks[i+2]; i++; } } else sqk = toks[i+1];
      }
      if (alt != null && (alt < 2000 || alt > Math.max(APT.initClimb, 6000) + 6000)) { sys(`${ac.cs}: ${altShort(alt)} is not a sensible initial climb (the standard is ${altShort(APT.initClimb)}).`, true); continue; }
      ac.sid = sidName(ac.gate, depRw(ac), ac); if (alt != null) ac.clrAlt = alt; if (sqk) ac.sqk = sqk;
      ac.clrd = true; ac.need = null; ac.reqAt = S.t + rnd(20, 50);
      const dn = AP[ac.d] ? AP[ac.d][2] : ac.d, up = sidTop(ac), amd = alt != null || sqk ? 'amended, ' : '';
      said.push(`${amd}cleared to ${dn} via ${sidSpoken(ac.sid)} departure, runway ${depRw(ac)}, climb ${altWords(up)}, squawk ${ac.sqk}, contact ${(gndUnit(ac) || APT.tower)[0]} when ready for start-up`);
      reads.push(`cleared ${dn}, ${sidSpoken(ac.sid)}, runway ${depRw(ac)}, ${altShort(up)}, squawk ${ac.sqk}`);
    } else if (t === 'RC' || t === 'RADIOCHECK') {
      // radio check: "read you five by five" (readability and signal strength, 1 to 5; weaker the further and lower it is)
      const q = rdyRatio(ac), r = q > 1.15 ? 3 : q > 0.85 ? 4 : 5, W = ['', 'unreadable', 'readable now and then', 'readable but with difficulty', 'readable', 'perfectly readable'], N = ['', 'one', 'two', 'three', 'four', 'five'];
      said.push(r === 5 ? 'read you five by five' : `read you ${N[r]} by ${N[r]}, ${W[r]}`); reads.push(r === 5 ? 'five by five, loud and clear' : `${N[r]} by ${N[r]}, thanks`);
    } else if (t === 'RBC') {
      // readback correct: the controller confirms the crew's last readback; confirming a wrong one is an error
      if (!ac.rbAt || ac.rbConf) { sys(`${ac.cs}: no new readback to confirm.`); continue; }
      ac.rbConf = true; said.push('readback correct'); reads.push('roger');
      if (ac.rbErr) { SC(ac).pts -= 10; SC(ac).infr++; sys(`${ac.cs} read back ${ac.rbErr.kind === 'alt' ? altShort(ac.rbErr.wrong) : ac.rbErr.kind === 'spd' ? ac.rbErr.wrong + ' kt' : 'heading ' + ac.rbErr.wrong}, not ${ac.rbErr.kind === 'alt' ? altShort(ac.rbErr.right) : ac.rbErr.kind === 'spd' ? ac.rbErr.right + ' kt' : 'heading ' + ac.rbErr.right}: you confirmed a wrong readback.`, true); }
      else SC(ac).pts += 2;
    } else if (t === 'NORB' || t === 'RB') {
      const k = seatOf(ac); if (!k) { sys('That flight is not on one of your frequencies.'); continue; }
      (S.noRb ||= {})[k] = t === 'NORB'; said.push(t === 'NORB' ? 'no readback required' : 'readbacks required'); reads.push(t === 'NORB' ? 'wilco, no readback' : 'roger, readbacks');
    } else if (t === 'PUSH') {
      if (ac.state !== 'PARKED' || !ac.need || ac.need === 'Request tow') { sys(`${ac.cs} has not asked for start-up.`); continue; }
      // PUSH before the clearance was given: Delivery and Ground in one, the full clearance goes out with the push (see CLR to give or amend it first)
      const clrNow = ac.need === 'Request clearance';
      if (driveOut(ac)) { sys(`${APT.standWord === 'gate' ? 'Gate' : 'Stand'} ${ac.stand.id} is a taxi-in, taxi-out stand: no push back. Give ${ac.cs} its taxi (TAXI) and it taxis out forwards.`); continue; }
      const dir = pushDir(ac, toks[i+1]); if (dir) i++;
      { const why = typeof blkPushCheck === 'function' && blkPushCheck(ac, dir || pushFace(ac)); if (why) { sys(why, true); continue; } }   // something parked in the way (standblock.js)
      const face = dir || pushFace(ac); ac.state = 'PUSH'; ac.need = null; ac.face = face; ac.sid = sidName(ac.gate, depRw(ac), ac);
      ac.pushPts = clearPush(ac, face);
      setPath(ac, ac.pushPts, 3, ['pushed'], { reverse: true });
      const dn = AP[ac.d] ? AP[ac.d][2] : ac.d;
      if (ac.clrd && !clrNow) { said.push(`start-up and push back approved, facing ${faceSay(ac, face)}, ${PH.altim()}`); reads.push(`start and push approved, facing ${faceSay(ac, face)}, ${PH.altim()}`); }
      else { const [sa, ra] = PH.push(ac, dn, face); said.push(sa); reads.push(ra); }
      if (clrNow) ac.clrd = true;
    } else if (t === 'TOWBACK' && !(['PUSH', 'READY'].includes(ac.state) && !ac.leftStand)) {
      const why = towBack(ac); if (why) { sys(`${ac.cs} ${why}.`); continue; }
      said.push('tug approved, tow back'); reads.push('tow back, holding after');
    } else if (t === 'PULL' || t === 'PULLBACK' || t === 'TOWBACK') {
      // pushed (or pushing) the wrong way: the tug tows it forward, back along the push line and onto its stand nose-in, to push again
      if (!['PUSH', 'READY'].includes(ac.state) || ac.leftStand || !ac.stand) { sys(`${ac.cs} ${ac.state === 'PARKED' ? 'is already on its ' + (APT.standWord || 'stand') : 'is not on push back'}: only an aircraft pushing or pushed back, and not yet taxiing, can be pulled forward.`); continue; }
      const st = ac.stand, pp = ac.pushPts || pushPath(ac, ac.face || pushFace(ac));
      const got = ac.state === 'READY' || !ac.path ? pp.length : Math.max(0, pp.length - ac.path.pts.length);   // push points already reached
      ac.state = 'PULL'; ac.need = null; ac.pushed = false; ac.held = false;
      setPath(ac, [...pp.slice(0, got).reverse(), st.p], 4, ['pulled', { st }], { tug: true });
      { const [sa, ra] = PH.pull(ac, st); said.push(sa); reads.push(ra); }
    } else if ((t === 'STAND' || t === 'GATE') && ac.kind === 'ARR') {
      // assign the stand (gate) an arrival is to park on; on its own, the first free one in its airline's usual area
      if (['ONSTAND', 'DIVERTING'].includes(ac.state)) { sys(`${ac.cs} ${ac.state === 'ONSTAND' ? 'is already parked' : 'is diverting'}.`); continue; }
      const sw = APT.standWord || 'stand', id = toks[i+1] && !/^(TAXI|VIA)$/.test(toks[i+1]) ? toks[++i] : null;
      // STAND AUTO (the Auto button): the sim picks, the same way as a bare STAND, but a stand outside the airline's
      // usual area is swapped for a free one inside it when there is one
      const auto = id === 'AUTO' && !STANDS.some(x => x.id.toUpperCase() === 'AUTO'), pick = () => standChoices(ac).find(x => !x.occ && prefArea(ac).has(x)) || freeStand(ac);
      // (its planned stand still taken: a bare STAND or AUTO looks for a free one instead)
      const held = standHeld(ac);
      let st = auto ? (ac.stand && prefArea(ac).has(ac.stand) && !held ? ac.stand : pick() || ac.stand) : id ? STANDS.find(x => x.id.toUpperCase() === id) : held ? pick() || ac.stand : ac.stand || pick();
      if (!st) { sys(id ? `There is no ${sw} ${id}.` : `No free ${sw} for ${ac.cs}.`); continue; }
      // a stand whose departure is about to leave can be given: it waits for it
      if (st.occ && st.occ !== ac && !(standLeaver(st.occ) && !(st.waitBy && st.waitBy !== ac))) { sys(`${sw[0].toUpperCase() + sw.slice(1)} ${st.id} is occupied (${st.occ.cs}${st.waitBy && st.waitBy !== ac ? `, and ${st.waitBy.cs} is waiting for it` : ''}).`); continue; }
      if (st === ac.stand && held && !id) { sys(`No free ${sw} for ${ac.cs}: it waits for ${sw} ${st.id}.`); continue; }
      if (!standRoom(st, ac)) { sys(`${ac.cs} (${ac.t}) ${noRoomWhy(st, ac)}.`); continue; }
      if (ac.taxiIn && ac.stand !== st) { sys(`${ac.cs} is taxiing to ${sw} ${ac.stand.id}: re-route it with TAXI ${st.id}.`); continue; }
      assignStand(ac, st); ac.standPref = st.id;
      if (ac.standWait) sys(`${sw[0].toUpperCase() + sw.slice(1)} ${st.id} is still occupied by ${st.occ.cs}, ${standFreeWords(st.occ)}: ${ac.cs} will wait for it.`);
      said.push(`${sw} ${st.id}`); reads.push(`${sw} ${st.id}`);
    } else if (t === 'FOLLOW' && ac.kind === 'ARR') {
      const r = followCmd(ac); if (r.err) { sys(r.err); continue; }
      said.push(r.said); reads.push(r.read);
    } else if (t === 'TAXI' && ac.kind === 'ARR') {
      if (ac.state !== 'VACATING') { sys(`${ac.cs} ${['ROLLED','ROLLOUT'].includes(ac.state) ? 'has not vacated the runway yet' : 'is not on the ground'}.`); continue; }
      if (ac.onRwy) { sys(`${ac.cs} is still on the runway: let it vacate first.`); continue; }
      if (ac.emgStop) { sys(`${ac.cs} is stopping clear of the runway for the fire service after its MAYDAY: a tug will tow it in.`); continue; }
      let st = ac.stand, hold = null; if (toks[i+1] === 'STAND' || toks[i+1] === 'GATE') i++;
      else if (toks[i+1] && holdPt(toks[i+1])) hold = holdPt(toks[++i]);
      if (!hold && toks[i+1] && toks[i+1] !== 'VIA') { const want = STANDS.find(x => x.id.toUpperCase() === toks[i+1]); if (!want) { sys(`There is no stand ${toks[i+1]}.`); continue; } i++;
        if (want.occ && want.occ !== ac) { sys(`Stand ${want.id} is occupied (${want.occ.cs}).`); continue; }
        if (!standRoom(want, ac)) { sys(`${ac.cs} (${ac.t}) ${noRoomWhy(want, ac)}.`); continue; } st = want; }
      if (!hold && st && st.occ && st.occ !== ac) { const sw = APT.standWord || 'stand', o = st.occ, hp = standWaitPt(ac);
        sys(`${sw[0].toUpperCase() + sw.slice(1)} ${st.id} is still occupied${o.cs ? ` by ${o.cs}${standLeaver(o) ? `, ${standFreeWords(o)}` : ''}` : ''}. Taxi ${ac.cs} to a holding point to wait (${ac.cs} TAXI ${hp || '<holding point>'}), or give it another ${sw} (${ac.cs} TAXI <${sw}>).`); continue; }
      if (!st && !hold) { const sw = APT.standWord || 'stand'; sys(`${ac.cs} has no ${sw} yet. Assign one first (${ac.cs} STAND takes the first free one in its usual area; ${ac.cs} STAND ${(standChoices(ac)[0] || STANDS[0]).id} picks one), or taxi it to a holding point out of the way to wait.`); continue; }
      if (hold && hold.rwy && toks[i+1] === 'VIA' && /^(RWY|RUNWAY)$/.test(toks[i+2] || '')) { i += 2; if (!rwyTaxi(ac, hold.id, said, reads)) return; continue; }   // along the runway
      const via = []; if (toks[i+1] === 'VIA') i = readVia(toks, i + 1, via);
      const vw = taxiIn(ac, st, via, hold); if (vw && via.line && vw.includes(via.line[0])) vw.line = via.line; if (!vw) { sys(`No taxi route to ${hold ? 'holding point ' + hold.id : 'stand ' + st.id}.`); continue; }
      { const [sa, ra] = hold ? PH.taxiHold(ac, hold, vw) : PH.taxiIn(ac, st, vw); said.push(sa); reads.push(ra); }
    } else if (t === 'TAXI') {
      if (ac.deice && (ac.deice.st === 'QUEUE' || ac.deice.st === 'GO')) { sys(`${ac.cs} is ${ac.deice.st === 'QUEUE' ? 'waiting for a de-icing pad' : 'taxiing to de-icing pad ' + ac.deice.pad}: it taxis on once it has been de-iced.`); continue; }
      if (!(ac.state === 'READY' || ac.state === 'HOLDPT' || ac.state === 'TAXI' || ac.state === 'HELD' || (ac.state === 'PARKED' && ac.need))) { sys(`${ac.cs} is not ready to taxi.`); return; }
      if (ac.depVac) { sys(`${ac.cs} is still vacating the runway: give it its taxi once it is clear.`); continue; }
      const ihp = toks[i+1] && IHPS[toks[i+1]] && !HOLDS[toks[i+1]] ? IHPS[toks[++i]] : null;   // an intermediate holding point on the way
      const pick0 = ac.depPick, rw0 = depRw(ac);
      if (toks[i+1] && HOLDS[toks[i+1]]) switchDepRwy(ac, toks[i+1]);
      let hp = toks[i+1] && HOLDS[toks[i+1]] ? toks[++i] : (ac.hp && ac.state !== 'READY' && ac.state !== 'PARKED' && !(APT.taxiCheck && APT.taxiCheck(ac, ac.hp)) && holdServes(ac.hp, depRw(ac)) ? ac.hp : depHold(ac));   // its holding point, unless the runway has changed under it
      if (APT.depHoldAs) hp = APT.depHoldAs(ac, hp);   // a name with a holding point each side of the runway: the side departures use
      if (toks[i+1] === 'VIA' && /^(RWY|RUNWAY)$/.test(toks[i+2] || '') && toks[i-1] && HOLDS[toks[i]]) { i += 2; if (!rwyTaxi(ac, toks[i-2], said, reads)) return; continue; }   // along the runway
      const via = []; if (toks[i+1] === 'VIA') i = readVia(toks, i + 1, via);
      { const why = APT.taxiCheck && APT.taxiCheck(ac, hp); if (why) { ac.depPick = pick0; sys(why); continue; } }
      if (ac.state === 'PARKED') { const why = typeof blkPushCheck === 'function' && blkPushCheck(ac); if (why) { ac.depPick = pick0; sys(why, true); continue; } }   // off its stand: not with something parked in the way (standblock.js)
      const rt = ihp ? routeAc(ac, ihp.node, viaPen(via)) : taxiRoute(ac, hp, via);
      if (!rt) { ac.depPick = pick0; sys(`No taxi route to holding point ${ihp ? ihp.id : hp}${taxiStart(ac)[1] != null ? ` going the way ${ac.cs} is facing: it can't turn round on the taxiway${ac.pushed && !ac.leftStand ? ' (Pull back to stand, then push the other way)' : ''}` : ''}.`); continue; }
      ac.hp = hp;
      if (depRw(ac) !== rw0) sys(`${ac.cs}: departure runway now ${depRw(ac)}.`);
      const pts = rt.nodes.map(id => GN[id].p);
      // pushed onto the lane already: don't taxi back to the stand's lead-in point if the next node is ahead
      if (ac.pushed && !ac.leftStand && pts.length > 1 && Math.abs(angDiff(ac.hdg, brg(ac.x, ac.y, ...pts[1]))) < 90 && Math.abs(angDiff(ac.hdg, brg(ac.x, ac.y, ...pts[0]))) > 90) pts.shift();
      if (ac.state === 'PARKED') { const dO = driveOut(ac); ac.pushed = false; pts.unshift(...(dO ? dO.pts : [ac.stand.lp])); }
      ac.state = 'TAXI'; ac.need = null; ac.leftStand = true; ac.held = false; ac.holdAt = null;
      if (ihp) { ac.luq = false; ac.cto = false; setPath(ac, pts, 15, ['atIhp', { ihp }], { ihp: ihp.id }); }
      else setPath(ac, pts, 15, ['atHp', { hp }], { thru: !!(ac.cto || ac.luq) });
      if (ac.stand && ac.stand.occ === ac) ac.stand.occ = null;
      const vw = viaOf(rt.tws, hp); if (via.line && vw.includes(via.line[0])) vw.line = via.line;
      { const [sa, ra] = ihp ? PH.taxiHold(ac, ihp, vw) : PH.taxi(ac, hp, vw); said.push(sa); reads.push(ra); }
    } else if ((t === 'DEICE' || t === 'DI') && !air) { deiceStart(ac, said, reads);
    } else if (t === 'CROSS' || t === 'X') {
      if (air || !ac.path) { sys(`${ac.cs} is not taxiing.`); continue; }
      const want = RW_ENDS.includes(toks[i+1]) ? rwyOf(toks[++i]).id : ac.hsAt || (xingAhead(ac) >= 0 ? ac.path.pts[xingAhead(ac)].hs : null);
      if (!want) { sys(`${ac.cs} has no runway to cross on its route.`); continue; }
      // one aircraft still to go past the crossing: cleared to cross behind it, the crew waits at the holding position
      const k = ac.path.pts.findIndex(p => p.hs === want), mX = k >= 0 ? rwyById(want).mOf(ac.path.pts[k]) : rwyById(want).mOf([ac.x, ac.y]), tx = xTraffic(want, mX, ac);
      if (tx.length === 1 && ac.xing !== want) ac.xAfter = { rid: want, m: mX, o: tx[0] }; else (ac.xok ||= []).push(want);
      if (tx.length > 1) sys(`Careful: ${tx.map(o => o.cs).join(' and ')} on or about to use runway ${rwyName(want)}.`, true);
      { const [sa, ra] = PH.cross(ac, rwyName(want)), c = tx.length === 1 ? tx[0] : null, pre = c ? `behind the ${c.kind === 'ARR' ? 'landing' : 'departing'} ${typeSay(c.t)}, ` : '';
        said.push(pre + sa + (c ? ' behind' : '')); reads.push(pre + ra + (c ? ' behind' : '')); }
      if (ac.hsAt === want && ac.need && ac.need.startsWith('Holding short')) ac.need = null;
    } else if ((t === 'STOP' || t === 'RTO') && ac.state === 'TAKEOFF' && typeof fxReject === 'function') { fxReject(ac, said, reads);   // reject the take-off
    } else if ((t === 'CXL' || t === 'CANCEL') && ac.kind === 'ARR' && air && ac.ctl && typeof fxReject === 'function') {
      ac.ctl = false; ac.warnedCtl = false; said.push('cancel landing clearance, continue approach'); reads.push('cancelling landing clearance, continuing approach');
    } else if (t === 'HP' || t === 'STOP') {
      if (air || !ac.path || ac.state === 'TAKEOFF') { sys(`${ac.cs} is not taxiing.`); continue; }
      ac.held = true; said.push('hold position'); reads.push('holding position');
    } else if (t === 'RES' || t === 'GO') {
      if (!ac.held) { sys(`${ac.cs} is not holding position.`); continue; }
      ac.held = false; said.push('continue taxi'); reads.push('continuing');
    } else if (t === 'LU') {
      if (ac.state !== 'HOLDPT' && !luTaxi(ac)) { sys(`${ac.cs} is not at${ac.state === 'TAXI' ? ', or taxiing to,' : ''} a holding point${ac.state === 'TAXI' && (ac.holdAt || (ac.path && ac.path.ihp)) ? ' for the runway: taxi it on to one first' : ''}.`); continue; }
      if (ac.luq || ac.luAfter || (ac.cto && ac.state === 'TAXI')) { sys(`${ac.cs} is already cleared onto the runway.`); continue; }
      { const q = luTaxi(ac) && S.acs.find(o => o !== ac && o.ground && o.hp === ac.hp && o.state === 'HOLDPT'); if (q) sys(`Careful: ${q.cs} is ahead of ${ac.cs} at ${ac.hp}.`, true); }
      { const f = luFull(ac); if (f) { sys(`${f}: no more than ${luMaxWord()} at once, each from its own holding point.`, true); continue; } }
      { const u = typeof fxToShort === 'function' && fxToShort(ac); if (u) { atc(ac, `runway ${depRw(ac)}, line up and wait`); pilot(ac, u); ac.need = 'Needs full length'; continue; } }   // not enough runway from this entry
      const others = luOthers(ac), me = luM(ac), near = others.find(o => Math.abs(luM(o) - me) < 300), tr = luTraffic(ac);
      if (S.acs.some(o => o !== ac && onRunway(o, depRw(ac)) && !others.includes(o) && !(tr && o === tr.o) && !xFar(o, ac))) sys('Careful: the runway is occupied.', true);
      else if (near) sys(`Careful: ${near.cs} is lined up at about the same point as ${ac.cs}.`, true);
      else if (typeof vehOnRwy === 'function' && vehOnRwy(depRw(ac))) sys(`Careful: ${radioName(vehOnRwy(depRw(ac)))} is on the runway.`, true);
      if (APT.xing && S.xing.st !== 'CLOSED' && ((S.rwy === RW_LO && HOLDS[ac.hp].m > XING_M) || (S.rwy === RW_HI && HOLDS[ac.hp].m < XING_M))) sys('The backtrack crosses Winston Churchill Avenue: close the road first.', true);
      { const fs = typeof flowStop === 'function' && flowStop(ac); if (fs) sys(`Careful: ${fs.who} has stopped ${flowWhat(fs)} until ${flowEnd(fs)}Z: ${ac.cs} will wait on the runway.`, true); }
      if (tr && !tr.passed) { ac.luAfter = tr.o; ac.need = null; }   // conditional: it lines up once the traffic has gone by
      else if (luTaxi(ac)) { ac.luq = true; ac.path.thru = true; }   // still taxiing: it rolls straight on through the holding point
      else startLineUp(ac);
      { const [sa, ra] = PH.lineUp(ac, ac.hp), n = others.length ? 1 + others.filter(o => luM(o) > me).length : 0;   // others lined up too: its place in the sequence
        const pre = tr ? `behind the ${tr.kind} ${typeSay(tr.o.t)}, ` : '', post = tr ? ' behind' : '';
        said.push(pre + sa + post + (n > 1 ? `, number ${NUM_WORD[n] || n} for departure` : '')); reads.push(pre + ra + post + (n > 1 ? `, number ${NUM_WORD[n] || n}` : '')); }
    } else if (t === 'CTO') {
      if (!['HOLDPT','LINEUP','LINEDUP'].includes(ac.state) && !luTaxi(ac)) { sys(`${ac.cs} is not ready for takeoff${ac.state === 'TAXI' && (ac.holdAt || (ac.path && ac.path.ihp)) ? ': taxi it on to the runway holding point first' : ''}.`); continue; }
      { const q = luTaxi(ac) && S.acs.find(o => o !== ac && o.ground && o.hp === ac.hp && o.state === 'HOLDPT'); if (q) sys(`Careful: ${q.cs} is ahead of ${ac.cs} at ${ac.hp}.`, true); }
      // a departure stop from the next unit: the controller knows, so it isn't given
      { const fs = typeof flowStop === 'function' && flowStop(ac); if (fs) { sys(`${fs.who} has stopped ${flowWhat(fs)} until ${flowEnd(fs)}Z (${fs.why}): ${ac.cs} can't go yet. Hold it${ac.onRwy ? ', or vacate the runway (VAC)' : ''}.`, true); continue; } }
      { const f = (ac.state === 'HOLDPT' || luTaxi(ac)) && luFull(ac); if (f) { sys(`${f}: no more than ${luMaxWord()} at once, each from its own holding point.`, true); continue; } }
      { const me = luM(ac), ahead = luOthers(ac).find(o => o.onRwy && luM(o) > me + 50);   // one lined up further down the runway goes first
        if (ahead) { atc(ac, `runway ${depRw(ac)}, cleared for takeoff`); pilot(ac, `unable, there's traffic lined up ahead of us on the runway`); sys(`${ahead.cs} is lined up ahead of ${ac.cs}: clear it for take-off first.`, true); return; } }
      { const tl = APT.toLimit && APT.toLimit(depRw(ac)); if (tl) { atc(ac, `runway ${depRw(ac)}, cleared for takeoff`); pilot(ac, `unable, ${tl} for take-off, we'll wait at the holding point`); return; } }
      if (ac.deice && ac.deice.st === 'DONE' && S.t > ac.deice.until) { atc(ac, `runway ${depRw(ac)}, cleared for takeoff`); pilot(ac, 'unable, our de-icing holdover time has expired, we need de-icing again'); ac.deice = { st: 'ASK' }; ac.need = 'Request de-icing'; SC(ac).pts -= 5; return; }
      { const tl = (typeof lvtoLimit === 'function' && lvtoLimit(ac)) || (typeof worksToLimit === 'function' && worksToLimit(ac)); if (tl) { atc(ac, `runway ${depRw(ac)}, cleared for takeoff`); pilot(ac, `unable, ${tl}`); ac.need = 'Unable take-off'; renderSel(); return; } }
      { const u = typeof fxToShort === 'function' && fxToShort(ac); if (u) { atc(ac, `runway ${depRw(ac)}, cleared for takeoff`); pilot(ac, u); ac.need = 'Needs full length'; return; } }
      if (S.wx.vis < toVisMin()) { atc(ac, `runway ${depRw(ac)}, cleared for takeoff`); pilot(ac, `unable, visibility is below our ${toVisMin().toLocaleString('en-GB')} metre departure minimum`); return; }
      if (S.xing.st !== 'CLOSED') { atc(ac, `runway ${depRw(ac)}, cleared for takeoff`); pilot(ac, 'negative, the road crossing is still open, holding position'); return; }
      { const blk = rwyBlocked(depRw(ac)); if (blk) { sys(`Runway ${depRw(ac)} is closed (${blk}): hold ${ac.cs}.`, true); continue; } }
      if (needRel(ac)) { const R = ac.rel, who = relUnit(ac);
        if (!R || R.st !== 'OK') { sys(`No release from ${who} for ${ac.cs}${R && R.st === 'REQ' ? ' yet: it is requested, wait for the call back' : R && R.st === 'EXP' ? ': it expired, request a new one with REL' : R && R.st === 'CXL' ? ': it was cancelled, request a new one with REL once departures resume' : ': request one with REL first'}.`, true); continue; }
        if (R.nb && S.t < R.nb) { sys(`${who} released ${ac.cs} not before ${zt(R.nb).slice(0,5)}.`, true); continue; } }
      const sid = sidName(ac.gate, depRw(ac), ac), chg = ac.sid && ac.sid !== sid; ac.sid = sid;
      { const rw = depRw(ac); ac.cto = true; ac.need = null; ac.depRwy = rw; ac.luAfter = null; }   // the runway it is at, worked out before cto (cto keeps whatever depRwy was)
      if (ac.state === 'HOLDPT') startLineUp(ac);
      else if (ac.path && (ac.state === 'TAXI' || ac.state === 'LINEUP')) { ac.path.thru = true; if (ac.state === 'LINEUP') ac.path.roll = true; }   // rolling: straight on into the take-off
      { const [sa, ra] = PH.cto(ac, sid, chg); said.push(sa); reads.push(ra); }
      if (ac.state === 'LINEDUP') beginTakeoff(ac);
    } else if (t === 'VAC' && ac.kind === 'DEP') {
      // a departure on the runway that can't go (a departure stop, a closure): off again by an exit ahead of it
      if (air || !['LINEUP', 'LINEDUP'].includes(ac.state) || ac.vacq) { sys(`${ac.cs} is ${ac.vacq || ac.depVac ? 'already vacating' : ac.state === 'TAKEOFF' ? 'rolling' : 'not lined up on the runway'}.`); continue; }
      const ch = depExits(ac), tok = toks[i+1], named = tok && Object.keys(HOLDS).some(k => k === tok || k.replace(/~\d+$/, '') === tok);
      const X = named ? ch.find(x => x.e === tok || x.e.replace(/~\d+$/, '') === tok) : ch[0], ex = X && X.e; if (named) i++;
      if (!ex) { sys(named ? `${tok} is not an exit ahead of ${ac.cs} it can use.` : `No free exit ahead of ${ac.cs} on runway ${depRw(ac)}.`); continue; }
      const fs = typeof flowStop === 'function' && flowStop(ac), tell = fs && ac.flowTold !== fs.id ? flowTell(ac) : null, cx = ac.cto;
      ac.cto = false; ac.luq = false; ac.luAfter = null; ac.depRwy = null;
      if (ac.state === 'LINEUP') { ac.vacq = [ex, X.back]; if (ac.path) ac.path.roll = false; } else depVacate(ac, ex, X.back);
      said.push(`${tell ? tell[0] + ', ' : ''}${cx ? 'cancel takeoff clearance, ' : ''}${X.back ? 'backtrack, ' : ''}vacate the runway via ${exitWord(ex)}, report vacated`); reads.push(`${tell ? tell[1] + ', ' : ''}${X.back ? 'backtrack, ' : ''}vacating via ${exitWord(ex)}, wilco`);
    } else if (t === 'VAC') {
      // VAC [exit]: on the runway, vacate now (by that exit); on an approach, the exit to plan the landing roll for
      const rolling = ac.state === 'ROLLED' || ac.state === 'ROLLOUT' || (ac.state === 'VACATING' && ac.onRwy);
      const onApp = air && ac.kind === 'ARR' && !!ac.app && !['MISSED', 'DIVERTING'].includes(ac.state);
      if (!rolling && !onApp) { sys(`${ac.cs} is ${ac.state === 'VACATING' ? 'already off the runway' : air && ac.kind === 'ARR' ? 'not cleared for an approach yet: give it its exit once it is' : 'not on the runway'}.`); continue; }
      let ex = null;
      if (toks[i+1] && APT.exitFor && /^[A-Z]{1,2}\d{0,2}(~\d)?$/.test(toks[i+1]) && APT.exitFor(ac, toks[i+1])) ex = APT.exitFor(ac, toks[++i]);   // "VAC H": that taxiway's exit ahead
      else if (toks[i+1] && HOLDS[toks[i+1]]) ex = toks[++i];
      if (onApp && !ex) { sys(`Name the exit for ${ac.cs}${vacChoices(ac).length ? ', e.g. ' + ac.cs + ' VAC ' + vacChoices(ac)[0].replace(/~\d+$/, '') : ''}.`); continue; }
      if (ex && !vacAll(ac).includes(ex)) { sys(`${ex.replace(/~\d+$/, '')} is not an exit ${ac.cs} can use off runway ${onApp ? ac.app : rwyName(ac.rwyId)}.`); continue; }
      let c = ex && exitCheck(ac, ex), unable = '';
      // one it can't make: the crew says so and takes the next one it can
      if (c && !c.ok) { const alt = vacChoices(ac)[0]; said.push(`vacate via ${exitWord(ex)}`);
        unable = `unable ${exitWord(ex)}, ${c.ahead < 0 ? 'already past it' : 'too fast to make it'}`;
        if (!alt) { reads.push(unable); continue; }
        ex = alt; c = exitCheck(ac, ex); unable += ', '; }
      if (ex) ac.reqExit = ex;
      const words = back => `${back ? 'backtrack, ' : ''}vacate via ${exitWord(ac.exit && !onApp && ac.state === 'VACATING' ? ac.exit : ex)}`;
      if (onApp || (ac.state === 'ROLLOUT' && ex && (planVac(ac), ac.state === 'ROLLOUT'))) { if (!unable) said.push(words(c.back)); reads.push(unable + words(c.back)); continue; }
      if (ac.state !== 'VACATING' || !ex || ac.exit !== ex) { if (c && !c.back) ac.vacDec = Math.max(VAC_DEC, Math.min(vacMax(ac), c.dec*1.05)); startVacate(ac, false); }
      if (!unable) said.push(words(ac.backtrack)); reads.push(unable + words(ac.backtrack));
    } else if (t === 'ROG') {
      const a = emgAck(ac); if (!a) { sys(`${ac.cs} has not declared an emergency.`); continue; } said.push(a); reads.push('roger');
    } else if (t === 'WS') {
      const a = emgWS(ac); if (!a) { sys('No windshear has been reported.'); continue; } said.push(a); reads.push('copied the windshear');
    } else if (t === 'REL') {
      if (ac.kind !== 'DEP' || air || !needRel(ac)) { sys(`${ac.cs} doesn't need a departure release.`); continue; }
      if (ac.rel && ac.rel.st === 'REQ') { sys(`Release for ${ac.cs} already requested: ${relUnit(ac)} will call back.`); continue; }
      if (ac.rel && ac.rel.st === 'OK') { sys(`${ac.cs} is already released until ${zt(ac.rel.until).slice(0,5)}.`); continue; }
      { const fs = typeof flowStop === 'function' && flowStop(ac); if (fs) { coord(`${relUnit(ac)}, ${APT.coordName}, request release ${ac.cs}`, APT.coordName.toUpperCase()); coord(`${APT.coordName}, ${fs.who}, negative, ${flowWhat(fs)} stopped until ${flowEnd(fs)}`, fs.who.toUpperCase()); continue; } }
      requestRelease(ac);
    } else if (t === 'CXL' || t === 'CANCEL') {
      // cancel a line-up or take-off clearance it hasn't acted on yet (not once it is rolling)
      if (ac.kind !== 'DEP' || air || !(ac.cto || ac.luq || ac.luAfter) || ac.state === 'TAKEOFF') { sys(`${ac.cs} has no ${ac.state === 'TAKEOFF' ? 'clearance left to cancel: it is rolling' : 'line-up or take-off clearance to cancel'}.`); continue; }
      const what = ac.cto ? 'takeoff clearance' : 'line up';
      ac.cto = false; ac.luq = false; ac.luAfter = null; ac.depRwy = null;
      if (ac.path) { ac.path.roll = false; if (ac.state === 'TAXI') ac.path.thru = false; }
      const where = ac.state === 'LINEUP' || ac.state === 'LINEDUP' ? 'line up and wait' : `hold at holding point ${PHON[ac.hp] || ac.hp}`;
      said.push(`hold position, cancel ${what}, I say again, cancel ${what}, ${where}`); reads.push(`cancelling ${what}, ${ac.state === 'LINEUP' || ac.state === 'LINEDUP' ? 'lining up and waiting' : 'holding at ' + (PHON[ac.hp] || ac.hp)}`);
    } else if (t === 'DLY' || t === 'DELAY') {
      const r = typeof flowTell === 'function' && flowTell(ac); if (!r) { sys(`${ac.cs} isn't held by a departure stop.`); continue; }
      said.push(r[0]); reads.push(r[1]);
    } else if (t === 'WX' && typeof wxCmd === 'function') { wxCmd(ac, said, reads); }
    else if (t === 'TSAT' && typeof dmCmd === 'function') dmCmd(ac, said, reads);
    else if (t === 'EAT' && typeof eatCmd === 'function') { const nx = /^\d{4}$/.test(toks[i+1] || '') ? toks[++i] : null; eatCmd(ac, nx, said, reads); }
    else if (t === 'IDENT' || t === 'SQK') { said.push('squawk ident'); reads.push('ident'); }
    else { sys(`Didn't understand "${t}" for ${ac.cs}${!air && /^[HLRACDS]\d/.test(t) ? ' (it is on the ground)' : ''}.`); return; }
  }
  if (said.length && rbPlan && !snap) rbApply(ac, rbPlan, reads);
  if (said.length && snap) {
    atc(ac, said.join(', '));
    for (const k of Object.keys(ac)) if (!(k in snap)) delete ac[k];
    Object.assign(ac, snap); ac.lastCmd = toks.join(' ');
    pilot(ac, rdyRatio(ac) > 0.75 ? `${ac.unit()}, readability ${rdyRatio(ac) > 0.9 ? 'two' : 'three'}, say again` : SAY_AGAIN[Math.floor(Math.random()*SAY_AGAIN.length)]); ac.need = 'Say again';
    renderSel(); renderStrips(true); return;
  }
  if (said.length) { if (ac.emerg && !ac.emerg.ack) { const a = emgAck(ac); if (a) { said.unshift(a); reads.unshift('roger'); } } if (S.noRb && S.noRb[seatOf(callTo) || seatOf(ac)] && reads.length && !ac.emerg && !toks.includes('RC')) { reads.length = 0; reads.push('wilco'); }
    atc(callTo, said.join(', ')); pilot(ac, reads.join(', ')); ac.rbAt = S.t; ac.rbConf = false; if (ac.need === 'Initial call' || ac.need === 'Back on frequency' || ac.need === 'Say again' || ac.need === 'No reply') ac.need = null; emit('cmd', { ac, toks }); if (ac.rcReq && toks.includes('RC')) { ac.rcReq = false; pilot(ac, PH.checkIn(ac)); ac.need = 'Initial call'; } }
  renderSel(); renderStrips(true);
}
function willIntercept(ac, F){
  // on the heading it has just been given ("H240 APP 27L"), or the one it is flying
  const probe = { x: ac.x, y: ac.y }, h = ac.mode === 'HDG' && ac.tgtHdg != null ? ac.tgtHdg : ac.hdg; let prev = null;
  for (let d = 0; d < 30; d += 0.25) {
    probe.x = ac.x + Math.sin(h*D2R)*d; probe.y = ac.y + Math.cos(h*D2R)*d;
    const q = onFinal(probe, F);
    if (q.togo > 3.2 && q.togo < 25 && Math.abs(q.xte) < 0.45 && Math.abs(angDiff(h, q.crs)) < 70) return true;
    if (prev && Math.sign(prev.xte) !== Math.sign(q.xte) && q.togo > 3.2 && q.togo < 25 && Math.abs(angDiff(h, q.crs)) < 70) return true;
    prev = q;
  }
  return false;
}
function crossesRock(ac, p){ const T = APT.terrain; if (!T) return false; for (let f = 0; f <= 1; f += 0.02) { if (inPoly([ac.x + (p[0]-ac.x)*f, ac.y + (p[1]-ac.y)*f], T.poly)) return true; } return false; }
// v: rolling onto the runway, it carries its speed into the take-off run (a rolling take-off)
// ── Departure intervals. After a take-off the next one on that runway must wait: 75 s, 2 min behind a heavy (or a medium
// when it is a light), 90 s on the same SID (the first aircraft's speed may be lower), all stretched in poor weather.
// The Tower's countdown (ATIS panel) shows what is left; starting the roll early costs points when a person is working.
const humanWorking = () => !AI_SEATS.every(k => S.seats[k] === 'AI');
function toGapS(last, ac){
  if (!last) return 0;
  const lw = last.wake, w = ac.perf.wake; let g = 75;
  if (lw === 'H' && w !== 'H') g = 120; else if (lw === 'H') g = 90; else if (lw === 'M' && w === 'L') g = 120;
  const sid = ac.sid || (typeof sidName === 'function' ? sidName(ac.gate, depRw(ac), ac) : null);
  if (sid && last.sid && sid === last.sid) g = Math.max(g, 90);
  return Math.round(g*wxSlow());
}
function toGapWhy(last, ac){
  const lw = last.wake, w = ac.perf.wake, sid = ac.sid || (typeof sidName === 'function' ? sidName(ac.gate, depRw(ac), ac) : null);
  return lw === 'H' && w !== 'H' ? 'wake behind a heavy' : lw === 'H' ? 'heavy behind a heavy' : lw === 'M' && w === 'L' ? 'wake behind a medium' : sid && last.sid === sid ? 'same SID' : 'departure interval';
}
function recordTakeoff(ac){
  const R = rwyOf(ac.depRwy), last = (S.lastTO || {})[R.id];
  if (last && humanWorking() && !ac.toInfr) {
    const need = toGapS(last, ac), got = S.t - last.t;
    if (got < need*0.8) { ac.toInfr = true; SC(ac).infr++; SC(ac).pts -= 20; sys(`Departure interval: ${ac.cs} rolled ${Math.round(got)} s after ${last.cs} (${toGapWhy(last, ac)}, needs ${need} s).`, true); }
    else if (need) SC(ac).pts += 3;
  }
  (S.lastTO ||= {})[R.id] = { t: S.t, wake: ac.perf.wake, cs: ac.cs, sid: ac.sid || (typeof sidName === 'function' ? sidName(ac.gate, ac.depRwy, ac) : null) };
}
// the next departure at each departure runway and the seconds before it may roll
function toCountdowns(){
  return [...new Set(depRwys().map(r => rwyOf(r).id))].map(id => {
    const R = rwyById(id), rw = depRwys().find(r => rwyOf(r).id === id), last = (S.lastTO || {})[id];
    const nxt = S.acs.find(a => a.kind === 'DEP' && a.ground && !a.cto && ['HOLDPT', 'LINEUP', 'LINEDUP', 'READY'].includes(a.state) && rwyOf(depRw(a)).id === id);
    const left = last && nxt ? Math.max(0, toGapS(last, nxt) - (S.t - last.t)) : last ? Math.max(0, toGapS(last, { perf: { wake: 'M' }, gate: null, sid: '-' }) - (S.t - last.t)) : 0;
    return { id, rw, left, why: last && nxt && left > 0 ? toGapWhy(last, nxt) : '' };
  });
}
// a landing: whoever is next on the same final should be a wake gap behind
function checkFinalGap(lead, rw){
  if (!humanWorking()) return;
  let nx = null, nd = 99;
  for (const o of S.acs) if (o !== lead && o.kind === 'ARR' && o.mode === 'FINAL' && o.airborne && landRw(o) === rw) { const d = dist(lead.x, lead.y, o.x, o.y); if (d < nd) { nd = d; nx = o; } }
  if (!nx || nd > 8) return;
  const need = (typeof WAKE_NM !== 'undefined' && WAKE_NM[(lead.perf.wake || 'M') + (nx.perf.wake || 'M')]) || 3, req = Math.max(2.5, need*(lvpFlow() ? 1.5 : 1));
  if (nd < req*0.8 && !nx.wkInfr) { nx.wkInfr = true; SC(nx).infr++; SC(nx).pts -= 15; sys(`Spacing on final: ${nx.cs} was ${nd.toFixed(1)} NM behind ${lead.cs} at touchdown (needs ${req.toFixed(1)} NM).`, true); }
  else if (nd >= req && nd < req + 2.5) SC(nx).pts += 2;   // tight but legal: well sequenced
}
function beginTakeoff(ac, v){ ac.state = 'TAKEOFF'; ac.cto = true; ac.ias = v || 0; ac.depRwy = depRw(ac); ac.hdg = crsOf(ac.depRwy); ac.path = null; ac.need = null; recordTakeoff(ac); emit('takeoff', ac); }
function windLimit(ac, rw){ if (APT.windLimit) return APT.windLimit(ac, rw); const c = windComp(S.wx, crsOf(rw)); if (c.headG < -10) return 'tailwind out of limits'; if (c.crossG > (ac.perf.wake === 'L' ? 22 : 33)) return 'crosswind out of limits'; return null; }
function goAround(ac, why){
  if (ac.state === 'MISSED' || (ac.gaT && S.t - ac.gaT < 30)) return;
  const rw = landRw(ac), sc = SC(ac);   // counted to whoever was working it (Tower, usually) before Approach takes it back
  ac.state = 'MISSED'; ac.mode = 'HDG'; ac.tgtHdg = Math.round(crsOf(rw)); ac.turnDir = 0; ac.gaT = S.t;
  APT.gaEarly(ac, rw);
  { const F = finOf(ac); ac.missRoute = F && F.missed ? F.missed.slice() : null; ac.appId = null; ac.finI = null; }
  ac.reqExit = null; ac.vacDec = null;
  ac.tgtAlt = ac.cleared = APT.gaAlt; ac.via = false; ac.ctl = false; ac.app = null; ac.gaTurn = false; ac.checked = false; ac.shearChecked = false; ac.warnedCtl = false; ac.spdAssigned = false; ac.route = []; ac.freq = 'RAD';
  ac.gaRwy = rw; ac.gaWhy = why || null; sc.ga++; ac.gaCount = (ac.gaCount||0) + 1;
  if (why) pilot(ac, `going around, ${why}`);
  ac.need = 'Missed approach';
  if (ac.gaCount >= 2 && why) { // second weather/turbulence go-around: the crew elects to divert
    ac.divertAt = S.t + 25; ac.divertTo = APT.divertTo(ac);
  }
  emit('ga', ac);
}

// ═════════════════════════ simulation ═════════════════════════
// the wind with height. The METAR wind is the surface wind; through the friction layer (the first 2,000 ft) it
// strengthens by about 40% and veers by up to 25° (backs in the southern hemisphere). Above that the westerlies add a
// component growing about 1.5 kt per 1,000 ft (60 kt at most; weaker towards the tropics). A gusty wind rises and
// falls smoothly over tens of seconds instead of jumping every step.
function windAt(alt){
  const w = S.wx, h = Math.max(0, alt - (typeof ELEV === 'number' ? ELEV : 0)), fl = clamp(h/2000, 0, 1);
  const g = w.gust ? (w.gust - w.spd)*(0.5 + 0.3*Math.sin(S.t*0.21) + 0.2*Math.sin(S.t*0.77 + 1.3))*0.4 : 0;
  const s = (w.spd + g)*(1 + 0.4*fl), from = (w.dir || 0) + (w.vrb ? 0 : (LAT0 >= 0 ? 1 : -1)*25*fl), toward = (from + 180)*D2R;
  const lat = Math.abs(LAT0), west = clamp((h - 2000)/1000*1.5, 0, 60)*(lat < 20 ? 0.3 : lat < 30 ? 0.6 : 1);
  return [Math.sin(toward)*s + west, Math.cos(toward)*s];
}
// position relative to a final path: nearest segment, track miles to go, cross-track (+ right), segment course
// fly-by turn anticipation: how far before fix p to start turning towards nx, from the turn radius at 25° bank
function turnLead(ac, p, nx){
  const tas = Math.max(ac.ias*(1+ac.alt/1000*0.018), 60), r = tas*tas/(11.26*Math.tan(25*D2R))/6076;
  return clamp(r*Math.tan(Math.abs(angDiff(brg(ac.x, ac.y, ...p), brg(...p, ...nx)))/2*D2R), 0.3, 3);
}
// the point d NM further along an approach path from where the aircraft is abeam it (q from onFinal)
function pathAhead(F, q, d){
  let i = q.i, a = F.pts[i], b = F.pts[i+1], L = dist(...a, ...b), t = q.t + d;
  while (t > L && i < F.pts.length - 2) { t -= L; i++; a = F.pts[i]; b = F.pts[i+1]; L = dist(...a, ...b); }
  return [a[0] + (b[0]-a[0])/L*t, a[1] + (b[1]-a[1])/L*t];
}
function onFinal(ac, F){
  let best = null;
  // an RNP path doubles back on itself, so only look forward from the leg the aircraft was last on
  const i0 = F.rnp && ac.finI != null ? Math.max(0, ac.finI - 1) : 0;
  for (let i = i0; i < F.pts.length-1; i++) {
    const a = F.pts[i], b = F.pts[i+1], L = dist(...a, ...b), ux = (b[0]-a[0])/L, uy = (b[1]-a[1])/L;
    const t = clamp((ac.x-a[0])*ux + (ac.y-a[1])*uy, i === 0 ? -30 : 0, i === F.pts.length-2 ? L + 2 : L);
    const px = a[0]+ux*t, py = a[1]+uy*t, d = dist(ac.x, ac.y, px, py);
    if (!best || d < best.d - 1e-9) best = { d, i, togo: F.cum[i] - t, xte: (ac.x-a[0])*uy - (ac.y-a[1])*ux, crs: brg(...a, ...b), t, L };
  }
  if (F.rnp && best) ac.finI = best.i;
  return best;
}
// approach profile: Gibraltar's 2.8° SRA (920 ft at 3 NM) unless the final carries its own (threshold elevation, ft per NM)
// or a published profile F.prof: [track miles to go, altitude] pairs from the threshold outwards
// the approach an arrival is flying: its RNP procedure if it has one, else the runway's own final
const apk = ac => ac.appId || ac.app, finOf = ac => FINAL[apk(ac)];
const appMinsOk = (F, rw, w) => F && F.mins ? w.vis >= F.mins.vis && w.ceil >= F.mins.ceil : APT.minsOk(w, rw);
function profAt(P, t){ t = Math.max(0, t); for (let i = 1; i < P.length; i++) if (t <= P[i][0]) { const [a, A] = P[i-1], [b, B] = P[i]; return A + (B - A)*(t - a)/((b - a) || 1); } return P[P.length-1][1]; }
const gpAlt = (togo, rw) => { const F = rw && FINAL[rw]; return F && F.prof ? profAt(F.prof, togo) : ELEV + 40 + Math.max(0, togo)*297; };
const gpRate = (rw, togo) => { const F = rw && FINAL[rw]; if (!F || !F.prof) return 297; const r = (profAt(F.prof, togo + 0.6) - profAt(F.prof, togo))/0.6; return r > 1 ? Math.max(F.minRate ?? 150, r) : r; };   // the segment being flown: level on a platform, never early down a step
const tdElev = rw => { const F = rw && FINAL[rw]; return F && F.elev != null ? F.elev : ELEV; };
// above the published profile (joined high from vectors, beyond its start): a 3° (318 ft/NM) slope back up from the far
// end of its highest altitude, so a high aircraft comes down to it on a normal descent path instead of diving for it
function gpCeil(togo, rw){
  const F = rw && FINAL[rw]; if (!F || !F.prof) return gpAlt(togo, rw);
  const top = F._top ||= F.prof.reduce((m, p) => p[1] >= m[1] ? p : m, F.prof[0]);
  return togo > top[0] ? top[1] + (togo - top[0])*318 : gpAlt(togo, rw);
}
// "cleared approach" from own navigation (a STAR, a transition, the downwind and base): the crew descends with the
// published altitudes, not straight to the approach altitude. Each published altitude ahead (APT.arrAlt for the
// arrival fixes, then the approach profile from where the route joins it) allows a 3° descent path back from its fix;
// the aircraft keeps above the lowest of those paths and never goes below a published altitude before its fix.
function viaAlt(ac){
  const F = finOf(ac), R = ac.route; if (!F || !R.length) return null;
  const lead = (ac.gs || ac.ias)/3600*30, pub = APT.arrAlt || {};   // aim about 30 s ahead so the descent starts on time
  let d = 0, floor = -Infinity, ceil = Infinity, prev = [ac.x, ac.y];
  const con = (dd, a) => { if (a == null) return; floor = Math.max(floor, a); ceil = Math.min(ceil, a + Math.max(0, dd - lead)*318); };
  for (const id of R) { const p = WP[id].p; d += dist(...prev, ...p); prev = p; if (id !== F.entry) con(d, pub[id]); }
  const last = R[R.length - 1], k = apk(ac), J = F._join ||= {};
  const T0 = J[last] ??= (onFinal({ x: prev[0], y: prev[1] }, F) || { togo: 0 }).togo;
  con(d, gpAlt(T0, k));
  for (const [t, a] of F.prof || []) if (t < T0) con(d + T0 - t, a);
  return ceil === Infinity ? null : Math.max(floor === -Infinity ? 0 : Math.min(floor, ac.alt), ceil);
}

let TAXI_LOOK = window.__TO ?? 1.2, TAXI_ALPHA = window.__TA ?? 30;   // seconds looked ahead along the line; deg/s per second
function step(dt){
  S.t += dt;
  if (typeof recStep === 'function') recStep();
  if (typeof nightStep === 'function') nightStep();
  if (typeof shiftStep === 'function') shiftStep();
  if (typeof teamStep === 'function') teamStep();
  if (typeof cbStep === 'function') cbStep();
  if (typeof holdStep === 'function') holdStep(dt);
  if (typeof dmanStep === 'function') dmanStep();
  if (typeof blkStep === 'function') blkStep();   // aircraft parked in the way of a departure moved first (standblock.js)
  if (typeof eqStep === 'function') eqStep();
  if (typeof vfrStep === 'function') vfrStep(dt);
  if (typeof stormStep === 'function') stormStep(dt);   // thunderstorm cells (storm.js)
  if (typeof ojtiStep === 'function') ojtiStep();
  if (typeof fxStep === 'function') fxStep(dt);   // runway condition, jet blast (fieldfx.js)
  stepWindShift(); stepReadbacks(); stepSimilarCs(); stepCsErr();
  if (APT.onStep) APT.onStep(dt);   // airport-specific clockwork (Heathrow's 15:00 runway alternation)
  for (const f of S.sched) if (!f.spawned && !f.hold && !(f.k === 'ARR' && (S.t < (S.liveWait || 0) || (typeof liveHoldArr === 'function' && liveHoldArr(f)))) && S.t >= f.m*60 - (f.k === 'ARR' && f.m > 0 ? PRE_LEAD : 0)) { f.spawned = true; if (f.k === 'ARR') spawnArrival(f); else if (f.k === 'RES') spawnResident(f); else if (!spawnDeparture(f) && f.gen) { f.spawned = false; f.m += 1; } }   // a made-up departure waits a minute for a free stand
  const X = S.xing;
  if (APT.xing) {
  if (X.st === 'CLOSING' && S.t >= X.t) { X.st = 'CLOSED'; sys('Winston Churchill Avenue closed: barriers down, crossing clear, FOD check complete.'); renderAtis(); emit('xing', 'CLOSED'); }
  if (X.st === 'OPENING' && S.t >= X.t) { X.st = 'OPEN'; renderAtis(); emit('xing', 'OPEN'); }
  if (X.st === 'CLOSED' || X.st === 'CLOSING') { X.queue += dt*0.8; X.totalClosed += dt; } else X.queue = Math.max(0, X.queue - dt*5);
  }

  stepStandWaits(); stepTows(); stepRandomTows(); stepGridlock(); if (S.emg) stepEmerg(dt); if (S.flow) stepFlow();
  if (typeof stepVehicles === 'function') stepVehicles(dt);
  if (S.recalls && S.recalls.length) {
    // the calls that are due: one station alone in a gap is heard; two or more in the same gap block each other
    const due = {}, all = S.recalls.splice(0);
    for (const r of all) { if (S.t < r.at || !S.acs.includes(r.ac)) { if (S.acs.includes(r.ac)) S.recalls.push(r); continue; } (due[chOf(r.ac)] ||= []).push(r); }
    for (const k in due) {
      const D = due[k];
      if (D.length > 1 && !chBusy(k)) { blockedTx(D); continue; }
      for (const r of D) { const tx = r.again && !r.text.startsWith(r.ac.unit() + ', ') ? `${r.ac.unit()}, ${r.text}` : r.text; pilot(r.ac, tx, r.again ? true : undefined); }
    }
  }
  for (const ac of S.acs) {
    // parked nose out (st.swing: Geneva's cargo apron and row G): it came in nose first and is turned round on the stand
    if (ac.swing != null) { const e = angDiff(ac.hdg, ac.swing); if (Math.abs(e) <= 8*dt || ac.state !== 'ONSTAND') { if (ac.state === 'ONSTAND') ac.hdg = ac.swing; ac.swing = null; } else ac.hdg = norm(ac.hdg + clamp(e, -8*dt, 8*dt)); }
    if (ac.state === 'TOW') {
      if (ac.towAlign && !ac.path) { const A = ac.towAlign, e = angDiff(ac.hdg, A.h); ac.hdg = norm(ac.hdg + clamp(e, -8*dt, 8*dt)); if (Math.abs(e) <= 8*dt) { ac.hdg = A.h; ac.towAlign = null; runDone(ac, A.done); } }
      // a tow on the runway pavement (several runways: the one it is on, within its ends, not on the line beyond them)
      if (RWYS.length > 1) { const q = [ac.x, ac.y], R = RWYS.find(R => Math.abs(R.offOf(q)) < 35 && R.mOf(q) > -60 && R.mOf(q) < R.len + 60); ac.onRwy = !!R; ac.rwyId = R ? R.id : RWYS[0].id; }
      else { ac.onRwy = Math.abs(offOf([ac.x, ac.y])) < 35; ac.rwyId = RWYS[0].id; }
    }
    if (ac.kind === 'ARR' && ac.app && !ac.stand && !ac.handed) planStand(ac);
    if (ac.xAfter && xClear(ac)) {   // conditional crossing: the traffic has gone past
      const rid = ac.xAfter.rid; ac.xAfter = null;
      if (roomPast(ac, rid)) (ac.xok ||= []).push(rid);
      // traffic queued just past the runway since: it would be left stopped on the runway, so it stays short and says so
      else if (ac.hsAt === rid) { ac.need = `Holding short ${rwyName(rid)}`; pilot(ac, `unable to cross, traffic on the far side, holding short of runway ${rwyName(rid)}`); }
    }
    if (ac.luAfter && (ac.state === 'HOLDPT' || !ac.ground) && luClear(ac)) { ac.luAfter = null; if (ac.state === 'HOLDPT') startLineUp(ac); }   // conditional line-up: the traffic has gone by
    if (ac.state === 'PRE') stepPending(ac, dt); else if (ac.ground) stepGround(ac, dt); else stepAir(ac, dt);
    stepNose(ac, dt);
    if (ac.rel) stepRelease(ac);
    if (ac.lost && S.t >= ac.lost.until) { const f = ac.lost.f; ac.lost = null; SC(ac).pts -= 10; pilot(ac, `${ac.unit()}, back with you, no reply on ${f}`); ac.need = 'Back on frequency'; if (S.sel === ac) renderSel(); }
    // the whole track flown (holds, taxi routes, go-arounds), drawn as a thin line while the flight is selected: [x, y, altitude, on the ground]
    { const T = ac.track, l = T[T.length - 1], g = ac.ground ? 1 : 0;
      if (!l || Math.hypot(ac.x - l[0], ac.y - l[1]) >= (g ? 0.0016 : 0.03)) { T.push([ac.x, ac.y, Math.round(ac.alt), g]); if (T.length > 15000) T.splice(0, 1000); } }
    ac.histT += dt; if (ac.histT >= 4) { ac.histT = 0; ac.hist.push([ac.x, ac.y]); if (ac.hist.length > 7) ac.hist.shift(); }
  }
  S.acs = S.acs.filter(ac => {
    if (ac.state === 'ONSTAND' && S.t > ac.doneAt) { if (S.sel === ac) S.sel = null; if (ac.stand) ac.stand.occ = null; return false; }
    if (ac.divLanded) { dropPlan(ac); SC(ac).div++; sys(`${ac.cs} has landed at ${ac.divLanded.name}.`); emit('divlanded', ac); if (S.sel === ac) S.sel = null; return false; }
    // (an arrival counts as leaving only once it has been inside: one that starts the session already inbound may be
    // placed a little outside, at its entry point)
    if (ac.kind === 'ARR' && ac.airborne && !ac.wasIn && Math.hypot(ac.x - RADAR_REF[0], ac.y - RADAR_REF[1]) < APT.area.arr - 2) ac.wasIn = true;
    if (ac.airborne && ac.state !== 'PRE' && (ac.kind === 'DEP' || ac.wasIn || ac.state === 'DIVERTING') && Math.hypot(ac.x - RADAR_REF[0], ac.y - RADAR_REF[1]) > (ac.kind === 'DEP' ? APT.area.dep : ac.state === 'DIVERTING' ? APT.area.div : APT.area.arr)) {
      if (ac.kind === 'DEP') { const sc = ac.handed ? (ac.hoBy || S.score) : SC(ac); if (!ac.handed) { sc.pts -= 30; sys(`${ac.cs} left your area without being transferred.`, true); } else sc.pts += 20; sc.departed++; }
      else { SC(ac).div++; SC(ac).pts -= ac.state === 'DIVERTING' ? 0 : 40; { const D = ac.state === 'DIVERTING' && divDest(ac); sys(D ? `${ac.cs} has left the area, flying on to ${D.name}.` : `${ac.cs} has left the area (diverted).`, ac.state !== 'DIVERTING'); } }
      emit('exit', ac);
      if (ac.stand && ac.stand.occ === ac) ac.stand.occ = null;
      if (S.sel === ac) S.sel = null; return false;
    }
    return true;
  });
  // separation: 3 NM / 1000 ft (2.5 NM between aircraft both established on final)
  const conf = new Set(), air = S.acs.filter(a => a.airborne && a.alt > 700 && a.state !== 'PRE');
  for (let i = 0; i < air.length; i++) for (let j = i+1; j < air.length; j++) {
    const a = air[i], b = air[j], d = dist(a.x,a.y,b.x,b.y);
    if (Math.abs(a.alt-b.alt) >= 950 || d >= 3) continue;
    // given levels a thousand feet apart and still in that order, it is separated: one a few feet short of the full thousand while it climbs or descends to its own level is not a loss
    { const dz = a.alt - b.alt, tz = (a.tgtAlt ?? a.alt) - (b.tgtAlt ?? b.alt); if (Math.abs(dz) >= 700 && Math.abs(tz) >= 950 && Math.sign(dz) === Math.sign(tz) && a.mode !== 'FINAL' && b.mode !== 'FINAL') continue; }
    if (a.mode === 'FINAL' && b.mode === 'FINAL' && d >= 2.5) continue;
    if (APT.sepOk && APT.sepOk(a, b, d)) continue;   // independent parallel approaches or departures (Madrid)
    conf.add(a.cs); conf.add(b.cs);
    const key = [a.cs, b.cs].sort().join('|');
    if (!S.conflicts.has(key)) { S.conflicts.add(key); const mine = x => seatOf(x) && !aiOwns(x), sc = !mine(a) && !mine(b) && (aiOwns(a) || aiOwns(b)) ? S.aiScore : S.score; sc.los++; sc.pts -= 50; sys(`Loss of separation: ${a.cs} and ${b.cs} (${d.toFixed(1)} NM, ${Math.round(Math.abs(a.alt-b.alt))} ft).`, true); emit('los', { a, b, d, dz: Math.abs(a.alt-b.alt), ai: sc === S.aiScore }); }
  }
  for (const k of [...S.conflicts]) { const [p,q] = k.split('|'); if (!conf.has(p) || !conf.has(q)) S.conflicts.delete(k); }
  S.conflictSet = conf;
  if (typeof stepAI === 'function') stepAI(dt);   // the AI controllers (ai.js)
}

function stepAir(ac, dt){
  if (ac.fxCct && ac.fxCct.leg && typeof fxCctStep === 'function') return fxCctStep(ac, dt);   // a light aircraft in the visual circuit (fieldfx.js)
  const Pf = ac.perf, Wv = windAt(ac.alt);
  const dGBR = Math.hypot(ac.x - RADAR_REF[0], ac.y - RADAR_REF[1]);
  let fin = ac.mode === 'FINAL' ? onFinal(ac, finOf(ac)) : null;
  // ── speed
  let tgtS = ac.tgtSpd;
  if (!ac.spdAssigned) {
    if (ac.kind === 'DEP') tgtS = ac.alt < 3000 ? Pf.vr + 45 : ac.alt < 10000 ? 250 : Pf.cruise;
    else if (fin) tgtS = fin.togo < 5 ? Pf.vapp : 170;
    else if (ac.state === 'MISSED') tgtS = 180;
    else tgtS = dGBR < 14 ? 190 : dGBR < 25 ? 220 : 250;
    tgtS = Math.min(tgtS, Pf.cruise);
  }
  // high up the airspeed is limited by Mach (about 0.78 for an airliner): the speed of sound falls with temperature
  if (ac.alt > 20000) { const a = 661.47*Math.sqrt(Math.max(216.65, 288.15 - 0.0019812*ac.alt)/288.15); tgtS = Math.min(tgtS, (Pf.mmo || 0.78)*a/(1 + ac.alt/1000*0.018)); }
  if (ac.alt < 9900 && !ac.ground && !isMil(ac)) tgtS = Math.min(tgtS, 250);   // 250 kt below FL100 (the speed limit crews fly)
  if (APT.inHg && !ac.ground && ac.alt < ELEV + 2500 && dGBR < 4) tgtS = Math.min(tgtS, 200);   // US: 200 kt within 4 NM below 2,500 ft
  if (ac.mode === 'HOLD' && ac.alt < 14000) tgtS = Math.min(tgtS, 230);   // holding speed
  if (fin && fin.togo < 4) tgtS = Math.min(tgtS, Pf.vapp + (fin.togo > 2.5 ? 15 : 0));
  // speed and height share the energy: an aircraft can't slow down quickly while descending (idle thrust already) nor
  // speed up quickly while climbing. Level it slows at about 1.3 kt/s and speeds up at 2 kt/s (less high up, thinner
  // air); descending at 2,500 ft/min it slows at only a third of that, and climbing hard it accelerates at half.
  // (Final approach keeps its own profile: gear and flap slow it on the glidepath.)
  { const vsN = ac.vs || 0, hiF = clamp(1.2 - ac.alt/25000, 0.45, 1);
    const dec = fin ? 1.3 : 1.3*(1 - 0.65*clamp(-vsN/2500, 0, 1)), acc = 2.0*hiF*(1 - 0.5*clamp(vsN/2500, 0, 1));
    ac.ias += clamp(tgtS - ac.ias, -dec*dt, acc*dt); }

  // ── lateral
  let tgtH = ac.hdg, track = false;
  if (ac.mode === 'NAV' && ac.route.length) {
    const w = WP[ac.route[0]], d = dist(ac.x, ac.y, ...w.p);
    if (ac.kind === 'ARR' && !ac.app && !ac.askedApp && ac.state !== 'DIVERTING' && ac.route.length === 1 && d < 8) { ac.askedApp = true; if (!ac.need) { ac.need = 'Request approach'; pilot(ac, `approaching ${/final/.test(w.note||'') ? w.note : w.id}, request ${APT.reqApp ? APT.reqApp(landRw(ac)) : APT.appName} runway ${landRw(ac)}`); } }
    tgtH = brg(ac.x, ac.y, ...w.p); track = true;
    // the leg is the line from where it was joined (or the last fix) to this fix: it intercepts that line and holds it, so the
    // path is the published track (and the line drawn for it), not a curve re-aimed at the fix from wherever the wind put it
    // (back on its route from a hold or a heading, the leg starts where it is now: an old start from before the hold left
    // it tracking a line it was miles off and could never rejoin, held to 40° of that line's course)
    if (ac.legW !== w || ac.legMode !== 'NAV') { ac.legW = w; ac.legFrom = [ac.x, ac.y]; }
    { const a = ac.legFrom, ux = w.p[0] - a[0], uy = w.p[1] - a[1], len = Math.hypot(ux, uy);
      if (len > 3 && d > 2) {
        const nx_ = ux/len, ny_ = uy/len, at = (ac.x - a[0])*nx_ + (ac.y - a[1])*ny_, look = Math.max(1.5, (ac.gs || ac.ias)/3600*30), f = clamp(at + look, 0, len);
        const leg = brg(...a, ...w.p); let h = brg(ac.x, ac.y, a[0] + nx_*f, a[1] + ny_*f);
        // well off the line (more than 3 NM) or past its end: straight for the fix, not a 40° intercept that may never meet it
        const xte = Math.abs((ac.x - a[0])*ny_ - (ac.y - a[1])*nx_);
        const off = angDiff(leg, h); if (Math.abs(off) > 40 && xte < 3 && at < len) h = norm(leg + Math.sign(off)*40);
        tgtH = h;
      } }
    // fly-by: start the turn onto the next leg early by the turn radius at 25° bank × tan(half the course change)
    const nx = ac.route[1] ? WP[ac.route[1]].p : ac.kind === 'ARR' && ac.app && finOf(ac) ? (() => { const F = finOf(ac), q = onFinal({ x: w.p[0], y: w.p[1] }, F); return q && q.d < 0.5 ? pathAhead(F, q, 2) : null; })() : null;
    const lead = nx ? turnLead(ac, w.p, nx) : 0.7;
    if (d < lead) {
      ac.route.shift(); ac.legFrom = [w.p[0], w.p[1]]; ac.legW = ac.route[0] ? WP[ac.route[0]] : null;
      if (!ac.route.length) {
        if (ac.kind === 'ARR' && ac.app) {
          // an RNP start fix reached heading the wrong way (MONEC from the north): one lap of its hold reverses the course
          const F = finOf(ac);
          if (F.rnp && w.hold && Math.abs(angDiff(ac.hdg, brg(...F.pts[0], ...F.pts[1]))) > 100) { ac.mode = 'HOLD'; ac.hold = { c: w.p, inb: w.hold.inb, left: !!w.hold.left, ph: 'in', name: w.id, t: 0, join: true, laps: 0 }; }
          else { ac.mode = 'FINAL'; ac.finI = null; fin = onFinal(ac, F); }
        }
        else if (ac.kind === 'ARR' && ac.state === 'DIVERTING') { ac.mode = 'HDG'; ac.tgtHdg = Math.round(ac.hdg); ac.divDct = true; }
        else if (ac.kind === 'ARR') {
          // end of the arrival routing without an approach clearance: hold where it is (on the final entry fix), never fly back to UPMUP/ODLUK
          const named = !!w.hold, hf = w.id;
          ac.mode = 'HOLD'; ac.state = 'HOLDING'; ac.hold = { c: w.p, inb: named ? w.hold.inb : ac.hdg, left: named && !!w.hold.left, ph: named ? 'in' : 'turn1', name: /final/.test(w.note||'') ? w.note : hf, t: 0 };
          pilot(ac, `no approach clearance, holding at ${ac.hold.name}, ${altShort(Math.round(ac.alt/100)*100)}, request ${APT.appName}`); ac.need = 'Request approach';
        }
        else { const on = ac.kind === 'DEP' && !ac.onwardTried && typeof depOnward === 'function' && (ac.onwardTried = true) && depOnward(ac); if (on) { ac.route = on; ac.legW = null; } else { ac.mode = 'HDG'; ac.tgtHdg = Math.round(ac.hdg); } }
      }
    }
  }
  ac.legMode = ac.mode;
  if (ac.mode === 'HDG') tgtH = ac.tgtHdg;
  if (ac.mode === 'HOLD') {
    const h = ac.hold; h.t = (h.t||0) + dt;
    if (h.ph === 'in') { tgtH = brg(ac.x, ac.y, ...h.c); track = true; ac.turnDir = 0; if (h.join && h.laps && ac.app && dist(ac.x, ac.y, ...h.c) < (() => { const F = finOf(ac), q = onFinal({ x: h.c[0], y: h.c[1] }, F); return q && q.d < 0.5 ? turnLead(ac, h.c, pathAhead(F, q, 2)) : 1; })()) { ac.mode = 'FINAL'; ac.hold = null; ac.finI = null; fin = onFinal(ac, finOf(ac)); } else if (dist(ac.x, ac.y, ...h.c) < 0.5) {
      // over the fix: a direct entry turns onto the outbound leg; from the other sectors a parallel or teardrop entry first (70° rule)
      const en = h.laps ? 'direct' : AW.holdEntry(h.inb, !!h.left, ac.hdg); h.entry = en;
      h.ph = en === 'parallel' ? 'pout' : en === 'teardrop' ? 'tout' : 'turn1'; h.t = 0; } }
    else if (h.ph === 'pout') { tgtH = norm(h.inb + 180); track = true; ac.turnDir = 0; if (h.t > 60) { h.ph = 'pturn'; h.t = 0; } }
    else if (h.ph === 'pturn') { const hd = h.left ? 1 : -1; tgtH = norm(ac.hdg + 90*hd); ac.turnDir = hd; if (Math.abs(angDiff(ac.hdg, h.inb)) < 45) { h.ph = 'in'; h.laps = Math.max(1, h.laps || 0); ac.turnDir = 0; } }
    else if (h.ph === 'tout') { const hd = h.left ? -1 : 1; tgtH = norm(h.inb + 180 - 30*hd); track = true; ac.turnDir = 0; if (h.t > 60) { h.ph = 'tturn'; h.t = 0; } }
    else if (h.ph === 'tturn') { const hd = h.left ? -1 : 1; tgtH = norm(ac.hdg + 90*hd); ac.turnDir = hd; if (Math.abs(angDiff(ac.hdg, h.inb)) < 45) { h.ph = 'in'; h.laps = Math.max(1, h.laps || 0); ac.turnDir = 0; } }
    else if (h.ph === 'turn1') { const hd = h.left ? -1 : 1; tgtH = norm(ac.hdg + 90*hd); ac.turnDir = hd; if (Math.abs(angDiff(ac.hdg, h.inb+180)) < 8) { h.ph = 'out'; h.t = 0; } }
    else if (h.ph === 'out') { tgtH = norm(h.inb + 180); track = true; ac.turnDir = 0; if (h.t > 60) { h.ph = 'turn2'; h.t = 0; } }
    else if (h.ph === 'turn2') { const hd = h.left ? -1 : 1; tgtH = norm(ac.hdg + 90*hd); ac.turnDir = hd; if (Math.abs(angDiff(ac.hdg, h.inb)) < 25) { h.ph = 'in'; h.laps = (h.laps || 0) + 1; } }
  }
  // capture the SRA final from vectors
  if (ac.kind === 'ARR' && ac.app && ac.mode === 'HDG' && !finOf(ac).rnp) {
    const q = onFinal(ac, finOf(ac));
    if (q.togo > 3.2 && q.togo < 25 && Math.abs(q.xte) < 0.45 && Math.abs(angDiff(ac.hdg, q.crs)) < 70 && (q.i > 0 || q.t > -12)) { ac.mode = 'FINAL'; fin = q; }
  }
  if (ac.mode === 'FINAL' && fin) {
    // close to the path it steers for a point about 15 seconds ahead along it, so curved (RF) legs are flown as one
    // smooth arc the way an RNP autopilot does; further off it intercepts at up to 35°
    const F = finOf(ac), la = clamp((ac.gs || ac.ias)/3600*15, 0.5, 1.5);
    if (Math.abs(fin.xte) > 0.8*la) tgtH = norm(fin.crs + clamp(-fin.xte*70, -35, 35));
    else tgtH = brg(ac.x, ac.y, ...pathAhead(F, fin, la));
    track = true; ac.state = 'FINAL'; ac.turnDir = 0;
  }
  let hdgCmd = tgtH;
  if (track) { const tas = ac.ias*(1+ac.alt/1000*0.018) || 1; const cw = Wv[0]*Math.cos(tgtH*D2R) - Wv[1]*Math.sin(tgtH*D2R); hdgCmd = norm(tgtH - Math.asin(clamp(cw/tas, -0.5, 0.5))*R2D); }
  const diff = angDiff(ac.hdg, hdgCmd);
  let turn = diff;
  if ((ac.mode === 'HDG' || ac.mode === 'HOLD') && ac.turnDir && Math.abs(diff) > 4) turn = ac.turnDir > 0 ? (diff < 0 ? 360+diff : diff) : (diff > 0 ? diff-360 : diff);
  if (ac.mode === 'HDG' && Math.abs(diff) < 2) ac.turnDir = 0;
  // turns are flown on bank angle like the autopilot: it rolls in and out at a few degrees a second, banks up to 25°,
  // and the rate of turn follows from bank and true airspeed (g·tan φ / V). Off the approach it keeps to rate one (3°/s).
  { const tas = Math.max(ac.ias*(1+ac.alt/1000*0.018), 60), K = 1091/tas;   // °/s of turn per unit of tan(bank)
    if (ac.ease && !(ac.mode === 'NAV' && ac.route[0] === ac.ease)) ac.ease = null;   // given something else: flown normally
    const rate = ac.ease ? clamp((ac.gs || tas)/3600/ac.easeR*R2D, 0.5, 3) : 3;   // a picked-up flight easing onto its route (live.js easeOn)
    const cap = ac.mode === 'FINAL' ? 25 : Math.min(25, Math.atan(rate/K)*R2D);
    const want = clamp(turn*1.6, -cap, cap), roll = Pf.wake === 'H' ? 4 : 5;
    ac.bank = (ac.bank || 0) + clamp(want - (ac.bank || 0), -roll*dt, roll*dt);
    ac.hdg = norm(ac.hdg + K*Math.tan(ac.bank*D2R)*dt); }

  // ── vertical
  let tgtA = ac.tgtAlt ?? ac.alt;
  if (ac.via && ac.app && ac.mode === 'NAV') { const p = viaAlt(ac); if (p != null && p > tgtA) tgtA = Math.min(p, Math.max(ac.alt, tgtA)); }
  if (fin) { const gp = gpAlt(fin.togo, apk(ac)); tgtA = Math.min(ac.alt, gp, ac.cleared ?? 1e9); if (ac.alt > gp + 40) tgtA = Math.min(ac.alt, Math.max(gp, gpCeil(fin.togo, apk(ac)))); }
  // climb falls off with height (thinner air, less thrust): the type's rate low down, about half by FL200, a third by
  // FL300; and while it is accelerating (to 250 kt, or past FL100 to its climb speed) part of the thrust goes into speed.
  // Descent at idle is steeper the faster it flies; while slowing down it is held to about 1,500 ft/min.
  const slowing = ac.ias - tgtS > 10, speeding = tgtS - ac.ias > 10;
  const climbR = Pf.climb*clamp(1.15 - ac.alt/30000, 0.3, 1.1)*(speeding ? 0.6 : 1);
  const descR = Math.min(Pf.desc*clamp(0.75 + 0.25*ac.ias/250, 0.7, 1.15), slowing ? 1500 : 1e9);
  const vmax = tgtA > ac.alt ? climbR : (fin ? (ac.alt > gpAlt(fin.togo, apk(ac)) + 150 ? 2000 : 1100) : descR);
  if (fin && ac.alt <= gpAlt(fin.togo, apk(ac)) + 150) {
    // on the glidepath: feed-forward the 2.8° descent rate, correct the error, flare onto the runway
    const te = tdElev(apk(ac)), gp = fin.togo > 0.05 ? gpAlt(fin.togo, apk(ac)) : te;
    ac.vs = clamp(-ac.gs*gpRate(apk(ac), fin.togo)/60 + (gp - ac.alt)*4, -2000, 300);
    if (ac.alt + ac.vs/60*dt < te) ac.vs = (te - ac.alt)*60/dt;
  } else {
    // above the glidepath on final: descend at the glidepath's own rate plus the correction, so it gets back down onto it
    // (the correction alone settles a steady few hundred feet high, and the aircraft lands long)
    const ff = fin && tgtA < ac.alt ? ac.gs*gpRate(apk(ac), fin.togo)/60 : 0;
    ac.vs = clamp((tgtA - ac.alt)*3 - ff, -vmax, vmax);
  }
  ac.alt += ac.vs/60*dt;

  // ── motion
  const tas = ac.ias*(1+ac.alt/1000*0.018);
  const vx = tas*Math.sin(ac.hdg*D2R) + Wv[0], vy = tas*Math.cos(ac.hdg*D2R) + Wv[1];
  ac.gs = Math.hypot(vx, vy); ac.trk = norm(Math.atan2(vx, vy)*R2D);
  ac.x += vx/3600*dt; ac.y += vy/3600*dt;

  // ── departures
  if (ac.kind === 'DEP' && (ac.state === 'AIRBORNE' || ac.state === 'CLIMB')) {
    APT.depTurn(ac);
    if (ac.alt > 1000 && !ac.calledAir) { ac.calledAir = true; if (ac.freq === 'TWR') ac.need = 'Airborne, transfer to Radar'; }
    if (ac.freq === 'RAD' && !ac.calledRad) { ac.calledRad = true; ac.state = 'CLIMB'; pilot(ac, PH.depCall(ac)); }
    const clearRock = APT.depClear(ac);
    if (ac.onSid && ac.mode === 'HDG' && clearRock && (ac.alt > 3500 || !crossesRock(ac, WP[exitRouteOf(ac)[0]].p))) { ac.onSid = false; ac.reqDct = true; ac.mode = 'NAV'; ac.route = exitRouteOf(ac).slice(); }
    if (ac.calledRad && !ac.reqDct && ac.mode === 'HDG' && clearRock) { ac.reqDct = true; const fx = exitRouteOf(ac)[0]; pilot(ac, `request direct ${fx}`); ac.need = `Request direct ${fx}`; }
    if (ac.calledRad && !ac.handed && !ac.reqClimb && !ac.need && ac.alt > sidTop(ac) - 400 && (ac.tgtAlt ?? 0) <= sidTop(ac)) { ac.reqClimb = true; pilot(ac, `${ac.sid ? 'on the ' + sidSpoken(ac.sid) + ', ' : ''}request further climb`); ac.need = 'Request climb'; }
    if (ac.mode === 'NAV' && !ac.route.length) { const on = !ac.onwardTried && typeof depOnward === 'function' && (ac.onwardTried = true) && depOnward(ac); if (on) ac.route = on; else { ac.mode = 'HDG'; ac.tgtHdg = Math.round(ac.hdg); } }
    if (ac.calledRad && !ac.handed && dGBR > APT.handoffNM && !ac.askedHo) { ac.askedHo = true; ac.need = 'Ready for transfer'; }
  }

  if (ac.divertAt && S.t >= ac.divertAt) { ac.divertAt = null; pilot(ac, `we'd like to divert to ${ac.divertTo[0]}, request direct ${ac.divertTo[1]} climbing ${altWords(APT.divertAlt || 8000)}`); ac.need = `Diverting to ${ac.divertTo[0]}`; ac.diverting = ac.divertTo[1]; }
  // an approved diversion: past its fix it heads for the alternate, descends and lands there. Beyond the radar area
  // it is shown flying on to it (far.js)
  if (ac.state === 'DIVERTING' && ac.divDct && ac.mode === 'HDG') { const D = divDest(ac); if (D) {
    const d = dist(ac.x, ac.y, ...D.p); ac.tgtHdg = Math.round(brg(ac.x, ac.y, ...D.p)) || 360; ac.turnDir = 0;
    if (d < ac.alt/300 + 4) ac.tgtAlt = ac.cleared = Math.min(ac.tgtAlt ?? ac.alt, Math.max(1500, Math.round((d - 3)*3)*100));
    if (d < 3) ac.divLanded = D; } }
  // ── missed approach: climb 4000, turn south once clear (left for 27, right for 09)
  if (ac.state === 'MISSED' && ac.missRoute && ac.alt > 400) { ac.mode = 'NAV'; ac.route = ac.missRoute; ac.missRoute = null; ac.gaTurn = true; }   // RNP: fly the published missed approach
  else if (ac.state === 'MISSED' && !ac.missRoute && !ac.gaTurn && !ac.gaTurnDone) APT.gaTurn(ac);

  // ── approach checks
  if (fin && ac.state !== 'MISSED') {
    const rw = ac.app, w = S.wx, F = finOf(ac);
    if (APT.xing && !ac.warned15 && fin.togo < 15 && S.xing.st === 'OPEN') { ac.warned15 = true; sys(`${ac.cs} is inside 15 NM: close Winston Churchill Avenue to pedestrians now.`); }
    if (APT.xing && !ac.warned10 && fin.togo < 10) { ac.warned10 = true; if (S.xing.st === 'OPEN' || S.xing.st === 'OPENING') { SC(ac).pts -= 15; sys(`${ac.cs} at 10 NM with the road still open (late closure).`, true); } }
    if (!ac.checked && fin.togo < (F.decNM || 3.05) && fin.togo > (F.decMin || 1.5)) { // decision point (Gibraltar: Point X-Ray / Yankee)
      ac.checked = true; const dn = F.decName || `Point ${F.name}`;
      if (!appMinsOk(F, rw, w)) return goAround(ac, F.rnp ? 'not visual at minimums' : F.decFail || `not visual at ${dn}`);
      if (ac.alt < (F.minAlt || 880)) { SC(ac).incidents++; SC(ac).pts -= 40; sys(`${ac.cs} crossed ${dn} below ${F.minText || '920 ft'}.`, true); }
      pilot(ac, F.decCall ? F.decCall(rw) : `${dn}, visual`); ac.freq = 'TWR';   // F.decCall: the airport's own words at this point (London City: established on the ILS)
      if (!ac.ctl) ac.need = F.decNeed || 'Visual, needs landing clearance';
    }
    for (const g of F.gates || []) if (fin.togo < g.togo && !(ac.gatesDone ||= {})[g.at]) { ac.gatesDone[g.at] = true; if (ac.alt < g.min - 30) { SC(ac).incidents++; SC(ac).pts -= 30; sys(`${ac.cs} passed ${g.at} at ${Math.round(ac.alt)} ft, below the ${g.min} ft minimum.`, true); } }
    if (!ac.shearChecked && fin.togo < 2) {
      ac.shearChecked = true;
      const ex = turbExcess(w);
      let p = ex > 0 ? clamp(0.1 + ex/30, 0, 0.55) : 0;
      { const sw = APT.shear(ac, rw, w); if (sw) return goAround(ac, sw); }
      if (w.cb) p = Math.max(p, 0.15);
      const lim = windLimit(ac, rw); if (lim) return goAround(ac, lim);
      if (ac.wsTold) p *= 0.6;   // briefed crews add speed and are ready for it
      if (Math.random() < p) { if (S.emg && (!S.emg.ws || S.t - S.emg.ws.t > 300)) shearReport(ac, rw); return goAround(ac, APT.shearWhy(rw)); }
    }
    if (fin.togo < 0.9 && !ac.ctl && !ac.warnedCtl) { ac.warnedCtl = true; pilot(ac, `short final runway ${rw}, request landing clearance`); ac.need = 'Short final, no clearance'; }
    { const blk = rwyBlocked(rw); if (blk && fin.togo < 0.45) return emgBlockedFinal(ac, blk); }
    if (fin.togo < 0.45 && ac.gearPass && !ac.gearPass.done) {   // the gear-problem low pass for the tower to look at the gear
      ac.gearPass.done = true; goAround(ac, null); SC(ac).ga--; ac.gaCount = 0; ac.emgStop = true;
      pilot(ac, `low pass complete, climbing ${altShort(APT.gaAlt)}, request vectors for another approach`);
      sys(`${ac.cs} low pass: the gear is down and looks normal from the tower. Bring it round for landing; the fire service will meet it.`, true); if (ac.emerg && ac.emerg.ack) SC(ac).pts += 15; return;
    }
    // at the decision height (about 1 NM out): below this crew's minima, or no LVP, it goes around
    if (fin.togo < 1 && ac.dhChk !== (ac.gaCount || 0) + ':' + rw) { ac.dhChk = (ac.gaCount || 0) + ':' + rw; const L = typeof lvoLimit === 'function' && lvoLimit(ac, finOf(ac), rw); if (L) return goAround(ac, 'minima, ' + L); }
    if (fin.togo < 0.4 && !ac.ctl) return goAround(ac, 'no landing clearance');
    if (fin.togo < 0.4 && (S.acs.some(o => o !== ac && onRunway(o, rw)) || (typeof vehOnRwy === 'function' && vehOnRwy(rw)))) return goAround(ac, typeof vehOnRwy === 'function' && vehOnRwy(rw) ? 'vehicle on the runway' : 'runway occupied');
    if (APT.xing && fin.togo < 0.4 && S.xing.st !== 'CLOSED') { SC(ac).incidents++; SC(ac).pts -= 60; sys(`${ac.cs} went around: Winston Churchill Avenue was not closed.`, true); return goAround(ac, 'people on the runway crossing'); }
    if (fin.togo < 1.5 && ac.alt > gpAlt(fin.togo, apk(ac)) + 400) return goAround(ac, 'unstable, too high');
    if (fin.togo < 0.7) { // short final: settle onto the extended centreline (the 09 SRA joins it on a curve)
      const R = rwyOf(rw), m = R.mOf([ac.x, ac.y]), off = R.offOf([ac.x, ac.y]);
      if (Math.abs(off) < 400) { const k = Math.exp(-dt*0.7); [ac.x, ac.y] = R.rm(m, off*k); ac.hdg = norm(ac.hdg + clamp(angDiff(ac.hdg, crsOf(rw)), -3*dt, 3*dt)); }
    }
    if (fin.togo < -0.12 && ac.alt < tdElev(rw) + 70) { // touchdown
      const R = rwyOf(rw); ac.ground = true; ac.onRwy = true; ac.rwyId = R.id; ac.alt = tdElev(rw); ac.state = 'ROLLOUT'; ac.mode = 'GROUND'; ac.vs = 0;
      ac.rollDir = rw === R.lo ? 1 : -1; ac.hdg = crsOf(rw); { const m = R.mOf([ac.x, ac.y]), off = R.offOf([ac.x, ac.y]); [ac.x, ac.y] = R.rm(m, clamp(off, -8, 8)); } SC(ac).landed++; SC(ac).pts += 25; ac.need = null;
      checkFinalGap(ac, rw); emit('landed', ac); planVac(ac);
    }
  }
  { const Rz = APT.restricted; if (Rz && ac.alt < Rz.top && !(Rz.ok && Rz.ok(ac)) && inPoly([ac.x, ac.y], Rz.poly)) { if (!ac.infr) { ac.infr = true; SC(ac).infr++; SC(ac).pts -= 40; sys(Rz.msg(ac), true); } } else ac.infr = false; }
  { const T = APT.terrain, hit = T && (T.check ? T.check(ac) : ac.alt < T.min && inPoly([ac.x, ac.y], T.poly)); if (hit) { if (!ac.terr) { ac.terr = true; SC(ac).incidents++; SC(ac).pts -= (ac.alt < (T.lowAt ? T.lowAt(hit) : T.low) ? 80 : 30); sys(T.msg(ac, hit), true); } } else ac.terr = false; }
}

// aircraft giving way in a ring (A waits for B, B for C, C for A) would wait for ever: the one with right of way in
// the ring carries on. Right of way: on the runway first, then leaving it, then the lower callsign.
const wayRank = a => [a.onRwy ? 0 : 1, a.state === 'VACATING' ? 0 : 1, a.cs];
const rankLess = (a, b) => { const A = wayRank(a), B = wayRank(b); for (let i = 0; i < 3; i++) if (A[i] !== B[i]) return A[i] < B[i]; return false; };
function waitLoopWinner(ac, o){
  const ring = [ac]; let w = o;
  for (let n = 0; n < 8 && w; n++) {
    if (w === ac) return ring.every(x => x === ac || rankLess(ac, x));
    if (ring.includes(w)) return false;
    ring.push(w); w = w.waiting ? S.acs.find(x => x.cs === w.waiting) : null;
  }
  return false;
}
// A taxiing aircraft's position (x, y) is its nose wheel: that is what follows the line, the body trailing behind on its
// main gear. Parked, pushing back or taking off, it is the middle of the aircraft (about where the main gear is).
// ac.nose (metres) is how far the middle sits behind (x, y); it eases between the two so the icon never jumps.
const NOSE_STATES = new Set(['TAXI', 'HOLDPT', 'HELD', 'VACATING', 'ROLLED', 'ROLLOUT', 'LINEUP', 'LINEDUP']);
const noseGear = P => P.len/2 - Math.min(6, P.len*0.12);   // the nose wheel, metres ahead of the middle
const wheelBase = P => P.len*0.39;                          // nose wheel to main gear
function stepNose(ac, dt){
  // under tow the tug leads the nose wheel round the line, as a taxiing crew would (but not while it is pushing back)
  const lead = NOSE_STATES.has(ac.state) || (ac.state === 'TOW' && !(ac.path && ac.path.reverse) && !ac.towAlign);
  const want = ac.ground && lead ? noseGear(ac.perf) : 0, cur = ac.nose || 0;
  if (cur !== want) {
    ac.nose = want > cur ? Math.min(want, cur + 4*dt) : Math.max(want, cur - 4*dt);
    // moving off (after a push, or touching down), or a tug starting to push, (x, y) moves so the icon stays where it is
    if (want > cur || (ac.path && ac.path.reverse)) { const dn = (ac.nose - cur)*M2NM; ac.x += Math.sin(ac.hdg*D2R)*dn; ac.y += Math.cos(ac.hdg*D2R)*dn; }
  }
  stepBody(ac, dt);
}
// The body pivots on its main gear: the nose wheel leads round the line and the main gear is dragged after it, cutting
// inside the turn. ac.mg is the main gear point and ac.bh the body heading (main gear to nose) the icon is drawn along;
// ac.hdg stays the nose wheel's direction of travel.
function stepBody(ac, dt){
  if (!ac.nose) { ac.mg = null; ac.bh = ac.hdg; return; }
  const L = wheelBase(ac.perf)*M2NM, along = () => [ac.x - Math.sin(ac.hdg*D2R)*L, ac.y - Math.cos(ac.hdg*D2R)*L];
  if (!ac.mg || Math.abs(angDiff(ac.bh ?? ac.hdg, ac.hdg)) > 150) ac.mg = along();
  let vx = ac.mg[0] - ac.x, vy = ac.mg[1] - ac.y;
  // standing still, settle gently onto the heading (a heading set outright, e.g. lined up on the centreline)
  if (ac.gs < 1) { const a = along(), k = Math.min(1, dt*0.5); vx += (a[0] - ac.mg[0])*k; vy += (a[1] - ac.mg[1])*k; }
  let bh = brg(0, 0, -vx, -vy);
  // the nose wheel can't steer more than about 65 degrees off the body: past that the body swings round with it
  const lag = angDiff(ac.hdg, bh); if (Math.abs(lag) > 65) bh = norm(ac.hdg + Math.sign(lag)*65);
  ac.bh = bh; ac.mg = [ac.x - Math.sin(bh*D2R)*L, ac.y - Math.cos(bh*D2R)*L];
}
const bodyHdg = ac => ac.nose && ac.bh != null ? ac.bh : ac.hdg;
// where the middle of the aircraft is (draw the icon there, and hit-test clicks there)
const acMid = ac => { if (!ac.nose) return [ac.x, ac.y]; const h = bodyHdg(ac)*D2R; return [ac.x - Math.sin(h)*ac.nose*M2NM, ac.y - Math.cos(h)*ac.nose*M2NM]; };
// ── meeting nose to nose. Two aircraft taxiing towards each other on the same stretch, each stopped for the other,
// would otherwise only part by one rolling through the other. Instead the one giving way is pushed back by a tug along
// the way it came (its trail) until it is clear of the other's route (off at a junction, at least 40 m from it), and
// waits there until the other has gone by. An aircraft under tow already has its tug: it is the one that backs off.
// No way back that is clear of the other's route and of other traffic within 300 m: the old fallback (one goes first).
function routeAhead(ac, maxD = 0.35){   // points along an aircraft's path, about every 10 m, up to maxD NM ahead
  const out = [], P = ac.path ? ac.path.pts : []; let last = [ac.x, ac.y], D = 0;
  for (const p of P) { const L = dist(...last, ...p), n = Math.max(1, Math.ceil(L/(10*M2NM)));
    for (let i = 1; i <= n; i++) out.push([last[0] + (p[0] - last[0])*i/n, last[1] + (p[1] - last[1])*i/n]);
    D += L; last = p; if (D > maxD) break; }
  return out;
}
// in my way: some part of o (nose, middle or tail) lies inside the strip my wings sweep along my route over the next
// 90 m, that is closer to my route than half our two wingspans together. Traffic on a parallel lane far enough off, or
// beside a junction I turn away from, is not in my way; one on my lane, or on a lane too close to pass, is.
// (in use where seeded runs showed it clearing the jams without costing anything elsewhere: Dublin's pier lanes. The other
// airports keep the older rule, anything within 40 degrees of the nose, until it is measured there)
const GROUND_LANES = typeof AIRPORT !== 'undefined' && ['EIDW'].includes(AIRPORT);
function inMyWay(ac, o){
  let L = ac.wayL;
  if (!L || L.t !== S.t || L.n !== ac.path.pts.length) {
    const pts = [[ac.x, ac.y]]; let rem = 90*M2NM;
    for (const p of ac.path.pts) { const l = pts[pts.length - 1], s = dist(...l, ...p);
      if (s >= rem) { pts.push([l[0] + (p[0] - l[0])*rem/s, l[1] + (p[1] - l[1])*rem/s]); break; } pts.push(p); rem -= s; }
    L = ac.wayL = { t: S.t, n: ac.path.pts.length, pts };
  }
  const W = (spanOf(ac) + spanOf(o))/2, c = acMid(o), h = bodyHdg(o)*D2R, hl = ((o.perf && o.perf.len) || 38)/2*M2NM;
  const body = [[o.x, o.y], c, [c[0] - Math.sin(h)*hl, c[1] - Math.cos(h)*hl]], P = L.pts;
  for (const q of body) for (let i = 1; i < P.length; i++) {
    const a = P[i-1], b = P[i], dx = b[0] - a[0], dy = b[1] - a[1], LL = dx*dx + dy*dy; if (LL < 1e-14) continue;
    const u = ((q[0] - a[0])*dx + (q[1] - a[1])*dy)/LL;
    if (i === 1 && u < 0) continue;   // behind my nose
    if (segDistM(q, a, b) < W) return true;
  }
  return false;
}
function backPlan(o, ac){
  const tr = o.trail; if (!tr || tr.length < 2 || o.onRwy || o.xing || o.backing || !o.path || o.path.reverse) return null;
  const ahead = routeAhead(ac), pts = []; let L = 0, last = [o.x, o.y];
  for (let i = tr.length - 1; i >= 0; i--) {
    const p = tr[i]; L += dist(...last, ...p); last = p; pts.push(p); if (L > 0.17) return null;   // 300 m at most
    if (L > 30*M2NM && dist(ac.x, ac.y, ...p) > 40*M2NM && ahead.every(q => dist(...q, ...p) > 40*M2NM)) {
      if (S.acs.some(x => x !== o && x !== ac && x.ground && x.state !== 'PRE' && pts.some(q => dist(x.x, x.y, ...q) < 30*M2NM))) return null;
      return pts;
    }
  }
  return null;
}
function backOff(o, ac){
  const pts = backPlan(o, ac); if (!pts) return false;
  o.bk = { path: o.path, pts, from: [o.x, o.y] }; o.trail = o.trail.slice(0, Math.max(0, o.trail.length - pts.length));
  setPath(o, pts, 4, ['backedOff', {}], { reverse: true, tug: true, fine: true }); o.backing = ac.cs; o.yieldTo = ac.cs; o.waiting = null; o.gaveTo = { cs: ac.cs, t: S.t };
  log('plt', `${o.state === 'TOW' ? 'tug with ' + o.cs : o.cs + ', tug'} backing up clear of ${ac.cs}, met nose to nose`, o.state === 'TOW' ? 'TUG' : o.cs, o);
  return true;
}
// ac and o face each other, o close ahead and stopped for ac: who backs off. Returns true if ac must stop (it is the one
// backing, or o is being moved out of its way)
function faceOff(ac, o){
  if (Math.abs(angDiff(ac.hdg, o.hdg)) < 120 || dist(ac.x, ac.y, o.x, o.y) > 80*M2NM) return false;
  // one that has backed off for the other lately keeps giving way to it (backs further if need be): the two never take
  // turns backing off for each other
  const gave = (a, b) => GROUND_LANES && a.gaveTo && a.gaveTo.cs === b.cs && S.t - a.gaveTo.t < 180;
  const order = gave(o, ac) ? [[o, ac], [ac, o]] : gave(ac, o) ? [[ac, o], [o, ac]] : ac.state === 'TOW' && o.state !== 'TOW' ? [[ac, o], [o, ac]] : [[o, ac], [ac, o]];
  for (const [y, w] of order) { if (y.state === 'VACATING' && (y.onRwy || y.xing)) continue; if (backOff(y, w)) return true; }
  return false;
}
// every route planned for an aircraft knows how wide it is (core.js: ROUTE_HALF)
const byWing = fn => function(ac, ...rest){ const was = ROUTE_HALF, sp = spanOf(ac); ROUTE_HALF = sp > 38 || (typeof AIRPORT !== 'undefined' && AIRPORT === 'ZBAA') ? sp/2 : 0; try { return fn.call(this, ac, ...rest); } finally { ROUTE_HALF = was; } };
routeAc = byWing(routeAc); taxiRoute = byWing(taxiRoute); taxiIn = byWing(taxiIn); taxiOptions = byWing(taxiOptions); vacatePath = byWing(vacatePath);
depVacate = byWing(depVacate); towPlan = byWing(towPlan); pushOpts = byWing(pushOpts);
// ── aircraft are solid. The whole outline (fuselage, swept wings, tailplane) of one on the ground never moves into
// another's, parked or moving, forwards or on the tug: it stops short, and if the two are then stuck one of them is
// backed out of the way (stepSolid). Outlines are in metres.
const outline = (mid, hdg, P) => { const L = P.len || 38, W = (P.span || 36)/2, h = hdg*D2R, fx = Math.sin(h), fy = Math.cos(h);
  const at = (r, y) => [mid[0]*1852 + fy*r + fx*y, mid[1]*1852 - fx*r + fy*y];
  const root = at(0, L*0.06), tr = at(0, -L*0.4);
  return [[at(0, L/2), at(0, -L/2)], [root, at(W, -L*0.1)], [root, at(-W, -L*0.1)], [tr, at(W*0.36, -L*0.48)], [tr, at(-W*0.36, -L*0.48)]]; };
function outlineGap(A, B){
  const pd = (q, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], u = clamp(((q[0] - a[0])*dx + (q[1] - a[1])*dy)/(dx*dx + dy*dy || 1), 0, 1); return Math.hypot(q[0] - a[0] - dx*u, q[1] - a[1] - dy*u); };
  const sd = (a, b, c) => (b[0] - a[0])*(c[1] - a[1]) - (b[1] - a[1])*(c[0] - a[0]);
  let m = Infinity;
  for (const [a, b] of A) for (const [c, d] of B) { if (sd(a, b, c)*sd(a, b, d) < 0 && sd(c, d, a)*sd(c, d, b) < 0) return 0; m = Math.min(m, pd(a, c, d), pd(b, c, d), pd(c, a, b), pd(d, a, b)); }
  return m;
}
// switched on where simulated traffic showed no extra jams; elsewhere the older give-way rules alone
const SOLID = typeof AIRPORT !== 'undefined' && ['EGAA', 'EGNT', 'EGPD', 'EGPH', 'LPMA', 'ZBAA'].includes(AIRPORT);
// Beijing's lanes pass so close to parked aircraft that a wide one can end up with no way on or back. After this long
// standing, it creeps past the one aircraft in its way (for a minute); everything else still stops it.
const SOLID_PATIENCE = typeof AIRPORT !== 'undefined' && AIRPORT === 'ZBAA' ? 150 : Infinity;
// the aircraft ac would move into over its next stretch of route (null: none). Looks far enough ahead to stop in time.
function solidAhead(ac){
  const mid = acMid(ac), near = S.acs.filter(o => o !== ac && o.ground && o.state !== 'PRE' && !(ac.squeeze && ac.squeeze.cs === o.cs && S.t < ac.squeeze.until) && dist(...mid, o.x, o.y) < 0.11 && !(ac.pushFree && ac.path.reverse && (o.state === 'PARKED' || o.state === 'ONSTAND')));
  if (!near.length) return null;
  const now = outline(mid, bodyHdg(ac), ac.perf), others = near.map(o => [o, outline(acMid(o), bodyHdg(o), o.perf)]);
  const was = others.map(([, B]) => outlineGap(now, B));
  const rev = ac.path.reverse, reach = Math.max(14, Math.min(40, (ac.gs || 0)*2.2 + 8));
  for (let d = 4; d <= reach; d += 6) {
    // the pose d metres on along the route
    let rem = d*M2NM, from = [ac.x, ac.y], to = null, dir = null;
    for (const p of ac.path.pts) { const L = dist(...from, ...p); if (L >= rem && L > 1e-9) { to = [from[0] + (p[0] - from[0])*rem/L, from[1] + (p[1] - from[1])*rem/L]; dir = brg(...from, ...p); break; } rem -= L; if (L > 1e-9) dir = brg(...from, ...p); from = p; }
    if (!to) to = from;
    if (dir == null) return null;
    let h, m;
    if (rev) { h = norm(dir + 180); h = norm(bodyHdg(ac) + clamp(angDiff(bodyHdg(ac), h), -d*6, d*6)); m = [mid[0] + to[0] - ac.x, mid[1] + to[1] - ac.y]; }
    else { h = norm(bodyHdg(ac) + clamp(angDiff(bodyHdg(ac), dir), -d*2.5, d*2.5)); const n = (ac.nose || 0)*M2NM; m = [to[0] - Math.sin(h*D2R)*n, to[1] - Math.cos(h*D2R)*n]; }
    const A = outline(m, h, ac.perf);
    for (let i = 0; i < others.length; i++) { const g = outlineGap(A, others[i][1]); if (g < 1 && g < was[i] - 0.3) return others[i][0]; }
  }
  return null;
}
// stopped 20 s short of o: if o is stuck too (or stopped for good), the one that can be pushed back clear is
function stepSolid(ac, o){
  if ((o.gs || 0) > 1) return false;
  for (const [y, w] of [[o, ac], [ac, o]]) { if (y.state === 'VACATING' && (y.onRwy || y.xing)) continue; if (w.path && backOff(y, w)) return true; }
  if (goRound(ac, o) || (o.path && goRound(o, ac))) return true;
  ac.solidS = 0; return false;
}
// another way to where it was going, keeping off every stretch the aircraft standing near by leave it no room on
function goRound(ac, o){ return byWing(goRoundFor)(ac, o); }
function goRoundFor(ac, o){
  if (!ac.path || ac.path.reverse || ac.path.tug || ac.onRwy || ac.xing || !(ac.state === 'TAXI' || ac.state === 'TOW' || ac.state === 'VACATING') || S.t - (ac.wentRound || -99) < 45) return false;
  const P = ac.path.pts; let k = -1, to = null;   // the furthest point of its route that is on the taxiway network
  for (let i = P.length - 1; i >= 0 && !to; i--) for (const id in GN) if (dist(...GN[id].p, ...P[i]) < 0.6*M2NM) { k = i; to = id; break; }
  if (!to) return false;
  const half = spanOf(ac)/2 + 1.5;
  const bodies = S.acs.filter(x => x !== ac && x.ground && x.state !== 'PRE' && (x.gs || 0) < 1 && dist(x.x, x.y, ac.x, ac.y) < 0.5).map(x => outline(acMid(x), bodyHdg(x), x.perf));
  const shut = e => { const a = GN[e.a].p, b = GN[e.b].p, seg = [[[a[0]*1852, a[1]*1852], [b[0]*1852, b[1]*1852]]]; return bodies.some(B => outlineGap(seg, B) < half); };
  const [from, face] = taxiStart(ac), r = route(from, to, e => shut(e) ? 1000 : 1, face);
  if (!r) return false;
  if (APT.keepSide && !P.some(p => p.hs) && rwyEdges(r)) return false;   // not over the runway and back just to pass someone
  for (let i = 1; i < r.nodes.length; i++) { const e = GE.find(e => (e.a === r.nodes[i-1] && e.b === r.nodes[i]) || (e.b === r.nodes[i-1] && e.a === r.nodes[i])); if (e && shut(e)) return false; }
  ac.wentRound = S.t; const { pts, spd, onDone, prev, inR, thru } = ac.path;
  setPath(ac, [...r.nodes.map(id => GN[id].p), ...pts.slice(k + 1)], spd, onDone, { inR, thru });
  ac.waiting = null; ac.solid = null;
  log('plt', `${ac.state === 'TOW' ? 'tug with ' + ac.cs : ac.cs}, not enough room to pass ${o.cs}, taking another way round`, ac.state === 'TOW' ? 'TUG' : ac.cs, ac);
  return true;
}
function stepGround(ac, dt){
  // at an airport with a Delivery frequency the crew asks for its IFR clearance first (CLR); the start-up request follows it
  if (APT.del && ac.state === 'PARKED' && ac.kind === 'DEP' && !ac.need && !ac.clrd && !ac.tow && S.t >= ac.reqAt && !(typeof PL !== 'undefined' && PL && PL.ac === ac)) {
    ac.need = 'Request clearance'; pilot(ac, `${APT.del[0]}, ${ac.cs}, ${ac.perf.name} to ${ac.d}, stand ${ac.stand.id}, information ${phonetic(S.atis)}, request IFR clearance`);
  }
  if (ac.state === 'PARKED' && ac.kind === 'DEP' && !ac.need && !ac.tow && S.t >= ac.reqAt && !(ac.deice && ac.deice.st !== 'ASK')) {
    // at a stand-de-icing airport the crew asks for the trucks first, with its start-up request
    if (deiceMode() === 'stand' && ac.deiceChk == null) { ac.deiceChk = deiceNeeded() && Math.random() < 0.9; if (ac.deiceChk) ac.deice = { st: 'ASK' }; }
    if (ac.deice && ac.deice.st === 'ASK') { ac.need = 'Request de-icing'; const t = PH.startReq(ac); pilot(ac, /request push and start$/.test(t) ? t.replace(/request push and start$/, 'request de-icing at the stand, then push and start') : t + ', request de-icing at the stand first'); }
    else { ac.need = 'Request start-up'; pilot(ac, PH.startReq(ac)); }
  }
  if (ac.deice && ac.deice.st === 'QUEUE' && !ac.path && deicePads().some(padFree)) { const id = deicePadSend(ac); if (id) { sys(`${ac.cs}: pad ${id} is free, it taxis to it.`); pilot(ac, `taxiing to de-icing pad ${id}`); } }
  if (ac.deice && ac.deice.st === 'ON' && S.t >= ac.deice.end) {   // de-icing finished: the holdover time starts now
    const hold = deiceHoldover(), was = ac.deice; ac.deice = { st: 'DONE', until: S.t + hold*60, stand: was.stand, fromPad: was.onPad ? was.pad : null };
    if (was.onPad) {
      pilot(ac, `de-icing complete on pad ${was.pad}, ${deiceFluid()}, holdover time ${hold} minutes from now, request taxi`);
      ac.need = 'Ready to taxi'; SC(ac).pts += 5;
    } else if (ac.deice.stand && ac.state === 'PARKED') {
      pilot(ac, `de-icing complete at the stand, ${deiceFluid()}, holdover time ${hold} minutes from now, request push and start`);
      ac.need = 'Request start-up'; SC(ac).pts += 5;
    } else {
      pilot(ac, `de-icing complete, holdover time ${hold} minutes, ${ac.state === 'READY' ? 'ready to taxi' : 'ready for departure'}`);
      ac.need = ac.state === 'READY' ? 'Ready to taxi' : 'Ready for departure'; SC(ac).pts += 5;
    }
  }
  if (ac.state === 'READY' && !ac.need && S.t >= ac.readyAt && !(ac.deice && ['ON', 'QUEUE', 'GO'].includes(ac.deice.st))) {
    if (ac.deice && ac.deice.st === 'ASK') { ac.need = 'Request de-icing'; pilot(ac, `${deiceWords()} request de-icing before taxi`); }
    else { ac.need = 'Ready to taxi'; pilot(ac, 'ready to taxi'); }
  }
  if (ac.path) {
    const tgt = ac.path.pts[0], d = dist(ac.x, ac.y, ...tgt);
    // a tug and a push keep their own pace, as does anything on a runway; on the taxiways the crew's own (taxiCruise)
    const cap = ac.path.reverse || ac.path.tug || ac.state === 'TOW' || ac.onRwy ? ac.path.spd : taxiCruise(ac);
    let spd = ac.path.reverse ? ac.path.spd : Math.min(cap, taxiLimit(ac, cap), ac.onRwy ? Infinity : taxiWxLimit());
    if (ac.state === 'VACATING' && ac.onRwy) spd = Math.min(vacSpeed(ac, dt), spd < cap ? spd : Infinity);
    // in a tight turn it slows until the sideways pull is comfortable (1 m/s2; 1.5 turning off the runway)
    if (ac.tw && !ac.path.reverse) spd = Math.min(spd, Math.max(5, (ac.state === 'VACATING' ? 1.5 : 1)/(Math.abs(ac.tw)*D2R)/0.5144));
    if (ac.held) spd = 0;
    if (typeof fxTaxiSpd === 'function') spd = fxTaxiSpd(ac, spd);   // jet blast ahead, a slippery surface (fieldfx.js)
    // a runway in use ahead: stop at its holding position until cleared to cross (CROSS)
    { const k = xingAhead(ac);
      if (k >= 0) {
        let D = dist(ac.x, ac.y, ...ac.path.pts[0]); for (let i = 1; i <= k; i++) D += dist(...ac.path.pts[i-1], ...ac.path.pts[i]);
        if (D < 0.25) spd = Math.min(spd, D < 0.004 ? 0 : Math.max(3, Math.sqrt(2*TAXI_DEC*Math.max(0, D - 0.003)*3600)));
        if (D < 0.006 && ac.hsAt !== ac.path.pts[k].hs) { ac.hsAt = ac.path.pts[k].hs; if (!(ac.xAfter && ac.xAfter.rid === ac.hsAt)) { ac.need = `Holding short ${rwyName(ac.hsAt)}`; pilot(ac, PH.holdShort(ac, rwyName(ac.hsAt))); } }
      } }
    // a tow crossing from Charlie holds short of the runway while anything is at, or taxiing to, holding point Alpha,
    // where the crossing comes off; otherwise the tug and that departure block each other with the runway occupied
    if (ac.state === 'TOW' && ac.towCross && !ac.onRwy && spd > 0) {
      const off = offOf([ac.x, ac.y]);
      if (off < -36 && off > -90) {
        const blk = S.acs.find(o => o !== ac && o.ground && o.hp === 'A' && ['TAXI', 'HOLDPT', 'LINEUP', 'LINEDUP'].includes(o.state));
        if (blk) { spd = 0; if (ac.waiting !== blk.cs) { ac.waiting = blk.cs; log('plt', `tug with ${ac.cs}, holding short of the runway at Charlie, traffic for Alpha`, 'TUG'); } }
      }
    }
    // give way: stop if another aircraft on the ground is close ahead (not under a tug on its push line: that space is its own)
    if (!ac.path.reverse && !ac.path.tug && spd > 0) for (const o of S.acs) {
      if (o === ac || !o.ground) continue;
      if (ac.dlGo > S.t && ac.dlIgnore && ac.dlIgnore.includes(o.cs)) continue;   // breaking a gridlock: see stepGridlock
      const dd = dist(ac.x, ac.y, o.x, o.y)/M2NM; if (dd > 80 || dd < 1) continue;
      if (o.yieldTo === ac.cs && !o.backing && (o.gs || 0) < 1) continue;   // backed off clear of my route for me
      if (o.backing === ac.cs) { spd = 0; ac.waiting = o.cs; break; }   // being pushed back out of my way: wait for it
      if (o.waiting === ac.cs) { const vac = a => a.state === 'VACATING' && (a.onRwy || a.xing);
        if (vac(ac) || (!vac(o) && ac.cs < o.cs) || ac.state === 'TOW') { if (faceOff(ac, o)) { spd = 0; if (!ac.backing) ac.waiting = o.cs; break; } continue; }   // a head-on stand-off: one backs off, or (no way back) the aircraft leaving the runway goes first
      }
      if (waitLoopWinner(ac, o)) continue;   // three or more waiting on each other in a ring: one of them goes first
      // never stop on the runway, or partway across one, for traffic waiting at a holding point or holding short, or coming
      // the other way off it: that waits for this one to clear the runway (a crossing that stopped for it would lock both up)
      if ((ac.onRwy || ac.xing) && (o.state === 'HOLDPT' || (o.hsAt && (o.gs || 0) < 1) || (!o.onRwy && (o.waiting === ac.cs || Math.abs(angDiff(o.hdg, ac.hdg)) > 120)))) continue;
      if (!(o.state === 'PARKED' || o.state === 'ONSTAND') && (GROUND_LANES ? inMyWay(ac, o) : Math.abs(angDiff(ac.hdg, brg(ac.x, ac.y, o.x, o.y))) < 40)) { spd = 0; ac.waiting = o.cs; break; }
      // converging (two taxiways meeting at a junction, a tow crossing a lane): straight on for the next 12 s each would
      // pass within a wingspan; the one further from where they meet waits (a tie: right of way, as in a ring)
      if (dd < 70 && (o.gs || 0) > 2 && !o.onRwy && !(o.path && o.path.reverse) && Math.abs(angDiff(ac.hdg, brg(ac.x, ac.y, o.x, o.y))) < 100) {
        const cut = Math.abs(angDiff(ac.hdg, o.hdg)); if (cut > 25 && cut < 155) {
          const va = [Math.sin(ac.hdg*D2R)*spd, Math.cos(ac.hdg*D2R)*spd], vo = [Math.sin(o.hdg*D2R)*o.gs, Math.cos(o.hdg*D2R)*o.gs];   // kt
          const rx = (o.x - ac.x)*1852, ry = (o.y - ac.y)*1852, wx = (vo[0] - va[0])*0.5144, wy = (vo[1] - va[1])*0.5144, w2 = wx*wx + wy*wy;
          const tc = w2 > 1e-6 ? clamp(-(rx*wx + ry*wy)/w2, 0, 12) : 0, mx = rx + wx*tc, my = ry + wy*tc;
          if (Math.hypot(mx, my) < 0.6*(spanOf(ac) + spanOf(o))/2 + 4) {
            // how far each is from where their lines cross (metres along its heading)
            const ua = [Math.sin(ac.hdg*D2R), Math.cos(ac.hdg*D2R)], uo = [Math.sin(o.hdg*D2R), Math.cos(o.hdg*D2R)], den = ua[0]*uo[1] - ua[1]*uo[0];
            const da = Math.abs(den) > 1e-6 ? (rx*uo[1] - ry*uo[0])/den : 0, dob = Math.abs(den) > 1e-6 ? (rx*ua[1] - ry*ua[0])/den : 0;
            if (da > -10 && dob > -10 && (da > dob + 5 || (Math.abs(da - dob) <= 5 && rankLess(o, ac)))) { spd = 0; ac.waiting = o.cs; break; }
          } } }
    }
    // a two-way stretch ahead with traffic coming the other way: wait at its precautionary holding point (gflow.js)
    if (spd > 0 && !ac.path.reverse && !ac.path.tug && !ac.onRwy && typeof gflowGate === 'function') spd = gflowGate(ac, spd);
    // backed off for traffic: wait off its route until it has gone by
    if (ac.yieldTo && !ac.backing) { const y = S.acs.find(x => x.cs === ac.yieldTo);
      if (y && y.ground && dist(ac.x, ac.y, y.x, y.y) < 0.08 && routeAhead(y, 0.15).some(q => dist(...q, ac.x, ac.y) < 40*M2NM)) spd = 0; else ac.yieldTo = null; }
    if (spd > 0 && SOLID) { const o = solidAhead(ac);
      if (o) { spd = 0; ac.waiting = o.cs; ac.solid = o.cs; ac.solidS = (ac.solidS || 0) + dt; if (ac.solidS > 20 && stepSolid(ac, o)) ac.solidS = 0; }
      else { ac.solid = null; ac.solidS = 0; } }
    // stopped a minute for other traffic: the controller is told, once, that a tug can take it back
    ac.stillT = spd === 0 && !ac.held && (ac.waiting || ac.solid) && !ac.path.reverse ? (ac.stillT || 0) + dt : 0;
    if (ac.stillT > 60 && !ac.stuckSaid) { ac.stuckSaid = true; sys(`${ac.cs} is stuck behind ${ac.waiting || ac.solid}: select it and use Tow back.`); }
    if (!ac.stillT) ac.stuckSaid = false;
    // (timed from when it last moved: going round another way and ending up stopped again doesn't start the wait afresh)
    if (SOLID_PATIENCE < Infinity) {
      if (!ac.spot || dist(ac.x, ac.y, ...ac.spot.p) > 10*M2NM || !(ac.solid || ac.waiting) && spd > 0) ac.spot = { p: [ac.x, ac.y], t: S.t };
      else if (S.t - ac.spot.t > SOLID_PATIENCE && (ac.solid || ac.waiting) && !ac.held) { ac.squeeze = { cs: ac.solid || ac.waiting, until: S.t + 60 }; ac.dlGo = S.t + 60; ac.dlIgnore = [ac.squeeze.cs]; ac.spot.t = S.t; }
    }
    if (spd > 0) ac.waiting = null;
    // speed builds up and drops off gradually; a stop for traffic brakes harder
    if (spd > 12 && !ac.onRwy && wxLvp()) spd = Math.max(12, spd*0.75);   // low visibility: crews taxi slower
    const cur = ac.solid && spd === 0 ? 0 : ac.gs || 0, v = spd >= cur ? Math.min(spd, cur + TAXI_ACC*dt) : Math.max(spd, cur - (spd === 0 || cur > spd + 8 ? 6 : TAXI_DEC)*dt);   // well over the limit for the turn ahead (off a runway at speed): firm braking
    const mv = v/3600*dt; ac.gs = v; ac.ias = v;
    // the way it came (for backing off a nose-to-nose meeting): a point every 8 m, the last 500 m; a push back starts it afresh
    if (v > 0) { if (ac.path.reverse) { if (!ac.backing) ac.trail = []; }
      else { const tr = ac.trail || (ac.trail = []), l = tr[tr.length - 1]; if (!l || dist(...l, ac.x, ac.y) > 8*M2NM) { tr.push([ac.x, ac.y]); if (tr.length > 62) tr.shift(); } } }
    const done = () => {
      const p = ac.path.pts.shift(); ac.path.prev = p;
      // crossing a runway: on it from the holding position on one side to the one on the other
      if (p.hs && p.hs === ac.xing) { if (ac.xcross) emit('rwyx', ac); ac.xing = null; ac.xcross = null; ac.onRwy = false; ac.xok = (ac.xok || []).filter(r => r !== p.hs); }
      else if (p.hs && ac.path.pts.length && hsEnters([p, ...ac.path.pts], 0)) { ac.xing = ac.xcross = p.hs; if (activeRwy(p.hs)) { ac.onRwy = true; ac.rwyId = p.hs; } if (ac.hsAt === p.hs) { ac.hsAt = null; if (ac.need && ac.need.startsWith('Holding short')) ac.need = null; } }
      if (!ac.path.pts.length) { const cb = ac.path.onDone, v0 = ac.path.thru || ac.path.roll ? ac.gs : 0; ac.path = null; ac.gs = 0; cb && runDone(ac, cb, v0); }
    };
    if (v <= 0) { ac.tw = 0; }
    else if (ac.path.reverse) {   // pushed by the tug: straight back along the push line
      // (the way the leg runs, not the bearing to the next point: that swings wildly in the last few centimetres of each)
      const from = ac.path.prev || [ac.x, ac.y], b = dist(...from, ...tgt) > 0.5/1852 ? brg(...from, ...tgt) : d > 0.5/1852 ? brg(ac.x, ac.y, ...tgt) : norm(ac.hdg + 180);
      // eased into the next leg's direction along the way, so an arc of short legs turns smoothly instead of in steps
      const nx = ac.path.pts[1], turn = nx ? angDiff(b, brg(...tgt, ...nx)) : 0, frac = clamp(dist(...from, ac.x, ac.y)/Math.max(1e-9, dist(...from, ...tgt)), 0, 1);
      ac.hdg = norm(ac.hdg + clamp(angDiff(ac.hdg, norm(b + (Math.abs(turn) < 40 ? turn*frac : 0) + 180)), -12*dt, 12*dt));
      if (d <= mv) { ac.x = tgt[0]; ac.y = tgt[1]; done(); } else { ac.x += (tgt[0]-ac.x)/d*mv; ac.y += (tgt[1]-ac.y)/d*mv; }
    } else {
      // steered like a nosewheel: it rolls along its heading, turning no tighter than its radius allows, and starts each
      // turn early so it rounds the corner on an arc instead of pivoting on the point
      // the last turn, off the taxiway onto a short stand lead-in line, is made slowly and tight (path.inR, metres), so the
      // aircraft lines up on the lead-in instead of sailing past the stand and coming back round
      // (one that has missed its stand line, pointing well away from it close in, comes round as tight as it can instead of circling)
      const missed = ac.path.inR && ac.path.pts.length === 1 && d < 0.04 && Math.abs(angDiff(ac.hdg, brg(ac.x, ac.y, ...tgt))) > 70;
      const R = missed ? 8 : ac.path.inR && ac.path.pts.length <= 2 ? Math.min(taxiR(ac), ac.path.inR) : tgt.tight || (ac.path.pts[1] && ac.path.pts[1].tight && d < 0.008) ? clamp(v*1.4, 12, taxiR(ac)) : taxiR(ac), want = brg(ac.x, ac.y, ...tgt);
      // it follows the painted line: from the point on this leg abeam it, it steers for one a second or so further on (never less than
      // half its wheelbase and a bit), on the arc that ends there, no tighter than its nose wheel can turn. Where it leaves a leg early to round a
      // corner (path.cut), that is the point as far beyond the corner as it was short of it, which is the arc between the two lines.
      const PA = ac.path, A = PA.prev || (PA.from ||= [ac.x, ac.y]), lx0 = tgt[0] - A[0], ly0 = tgt[1] - A[1], L0 = Math.hypot(lx0, ly0);
      const s0 = L0 > 1e-6 ? ((ac.x - A[0])*lx0 + (ac.y - A[1])*ly0)/L0 : L0;   // how far along this leg
      const Rn = Math.min(R, Math.max(8, wheelBase(ac.perf)/Math.sin(60*D2R)));
      const look = Math.max(6, Rn*0.5, v*0.5144*TAXI_LOOK)/1852;
      const aim = (() => { let rem = Math.max(clamp(s0, 0, L0) + look, PA.cut || 0), from = A;
        for (const p of PA.pts) { const sg = dist(...from, ...p); if (sg >= rem) return [from[0] + (p[0]-from[0])*rem/sg, from[1] + (p[1]-from[1])*rem/sg]; rem -= sg; from = p; }
        const P = PA.pts, a = P.length > 1 ? P[P.length-2] : A, L = dist(...a, ...from);   // past the end it looks on along the last leg, so it finishes lined up
        return L > 1e-6 ? [from[0] + (from[0]-a[0])/L*rem, from[1] + (from[1]-a[1])/L*rem] : from; })();
      const err = angDiff(ac.hdg, d > 0.0005 || !PA.prev ? brg(ac.x, ac.y, ...aim) : want), errT = angDiff(ac.hdg, want);
      const cap2 = Math.max(v*0.5144/Rn*R2D, 4), chord = Math.max(dist(ac.x, ac.y, ...aim)*1852, 3);
      // the heading rate builds up and eases off (TAXI_ALPHA deg/s per second), so it swings into and out of a turn
      const wd = clamp(Math.abs(err) > 90 ? Math.sign(err)*cap2 : 2*v*0.5144*Math.sin(err*D2R)/chord*R2D, -cap2, cap2), w = ac.tw || 0, nw = w + clamp(wd - w, -TAXI_ALPHA*dt, TAXI_ALPHA*dt);
      ac.tw = nw; ac.hdg = norm(ac.hdg + nw*dt);
      const last = ac.path.pts.length === 1;
      if (last && d <= mv) { ac.x = tgt[0]; ac.y = tgt[1]; done(); }
      else {
        ac.x += Math.sin(ac.hdg*D2R)*mv; ac.y += Math.cos(ac.hdg*D2R)*mv;
        const d2 = dist(ac.x, ac.y, ...tgt);
        if (last) { if (d2 < (ac.path.fine || ac.path.thru ? mv : 0.0015) || (Math.abs(errT) > 90 && d2 < 0.01)) { ac.x = tgt[0]; ac.y = tgt[1]; done(); } }
        else {
          const nxt = ac.path.pts[1], th = Math.abs(angDiff(want, brg(...tgt, ...nxt)));
          // a corner is rounded from as far short of it as there is room for (a curve drawn as short legs is simply followed)
          // (the room beyond is the whole straight run, however many pieces it is mapped in: New York's D, a 9 m piece and then 83 m)
          let run = dist(...tgt, ...nxt), more = PA.pts.length > 2; if (th >= 12) { const b0 = brg(...tgt, ...nxt);
            for (let i = 2; i < PA.pts.length && run < 0.08 && Math.abs(angDiff(b0, brg(...PA.pts[i-1], ...PA.pts[i]))) < 16; i++) { run += dist(...PA.pts[i-1], ...PA.pts[i]); more = i < PA.pts.length - 1; } }
          const lead = th < 12 ? 0 : Math.min(R/1852*Math.tan(Math.min(th, 150)*D2R/2), run*(more ? 0.5 : 0.9), L0*0.6);
          const s1 = L0 > 1e-6 ? ((ac.x - A[0])*lx0 + (ac.y - A[1])*ly0)/L0 : L0;
          if (d2 <= Math.max(lead, mv, 0.0008) || (s1 >= L0 - 1e-7 && d2 < 2*R/1852) || (Math.abs(angDiff(ac.hdg, brg(ac.x, ac.y, ...tgt))) > 90 && d2 < 2*R/1852)) { done(); if (PA === ac.path) PA.cut = lead > 0 ? Math.min(d2, lead) : 0; }   // reached, or already passed
        }
      }
    }
  }
  if (ac.onRwy && ac.state === 'VACATING' && !ac.xcross && Math.abs(rwyById(ac.rwyId).offOf([ac.x, ac.y])) > 45) ac.onRwy = false;
  if (ac.state === 'ROLLOUT') {
    const R = rwyById(ac.rwyId);
    ac.ias = Math.max(15, ac.ias - 4.2*rwyBrake()*dt); ac.gs = ac.ias;
    const mv = ac.ias/3600*dt; ac.x += R.RU[0]*ac.rollDir*mv; ac.y += R.RU[1]*ac.rollDir*mv;
    const m = R.mOf([ac.x, ac.y]), off = R.offOf([ac.x, ac.y]);
    if (Math.abs(off) > 0.05) [ac.x, ac.y] = R.rm(m, off*Math.exp(-dt*1.5));   // keep the roll-out on the centreline
    // below 40 kt the crew picks its exit and vacates by itself, reporting which way it is going. Landed long and
    // running out of runway, it brakes hard first: it never stops on the runway waiting to be told to vacate.
    if (ac.ias > 40 && (m < R.roll[0] || m > R.roll[1])) { ac.ias = Math.max(40, ac.ias - 12*dt); ac.gs = ac.ias; }
    if (ac.ias <= 40) {
      startVacate(ac, true);
      pilot(ac, `${ac.backtrack ? 'backtracking, ' : ''}vacating via ${exitWord(ac.exit)}, ${ac.stand ? 'for stand ' + ac.stand.id : 'as directed'}`);
    }
  }
  if (ac.state === 'TAKEOFF' && ac.rto && typeof fxRtoStep === 'function') fxRtoStep(ac, dt);   // a rejected take-off: braking to a stop
  else if (ac.state === 'TAKEOFF') {
    ac.ias += (ac.perf.wake === 'H' ? 4.0 : 4.2)*dt; ac.gs = ac.ias;
    const R = rwyOf(ac.depRwy), u = ac.depRwy === R.hi ? -1 : 1, mv = ac.ias/3600*dt;
    ac.x += R.RU[0]*u*mv; ac.y += R.RU[1]*u*mv;
    if (ac.ias >= ac.perf.vr) {
      ac.ground = false; ac.onRwy = false; ac.state = 'AIRBORNE'; ac.mode = 'HDG'; ac.alt = gElev(ac) + 10; ac.ias = ac.perf.vr;
      APT.liftoff(ac);
      ac.tgtAlt = ac.cleared = sidTop(ac); ac.onSid = true; SC(ac).pts += 10;
      emit('airborne', ac);
    }
  }
  // Road crossing: anything moving along the runway across the avenue with the barriers up is an incident
  if (APT.xing && ac.onRwy && ac.gs > 1) {
    const m = mOf([ac.x, ac.y]), mp = ac.lastM ?? m; ac.lastM = m;
    if ((mp - XING_M)*(m - XING_M) < 0 && Math.abs(offOf([ac.x, ac.y])) < 30 && S.xing.st !== 'CLOSED') {
      SC(ac).incidents++; SC(ac).pts -= 60; sys(`INCIDENT: ${ac.cs} crossed Winston Churchill Avenue with the barriers up.`, true);
    }
  } else ac.lastM = undefined;
}
