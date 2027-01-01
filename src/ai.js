// ═════════════════════════ AI controllers ═════════════════════════
// Any of the four seats (Ground, Tower, Approach, Departure) can be worked by an AI controller instead of you, to share
// the load. Who owns a flight follows where it is, the way a real unit hands traffic on: Ground from start-up to the
// runway holding point and from vacating to the stand, Tower on and around the runway (line-up, take-off, landing,
// crossings) and until a departure is transferred, Approach for arrivals until they are handed to Tower on final (and
// after a go-around), Departure from Tower's transfer to the next unit. The AI gives the same instructions you would,
// through the same command path, so they appear in the radio log (marked AI) and the aircraft read them back. It is
// rule-based and deterministic: no network calls. Clicking or typing to an AI flight takes it back for that seat
// (Take over); Hand to AI does the opposite. Only flights in your seats count towards your score and Career.
var AI_SEATS = ['GND', 'TWR', 'APP', 'DEP'];
var AI_NAME = { GND: 'Ground', TWR: 'Tower', APP: 'Approach', DEP: 'Departure' };
var aiCtx = null;   // { seat, said } while an AI controller is transmitting
S.seats = { GND: 'ME', TWR: 'ME', APP: 'ME', DEP: 'ME' };
try { const s = JSON.parse(localStorage.getItem('cw-seats') || 'null'); if (s) for (const k of AI_SEATS) if (s[k] === 'AI') S.seats[k] = 'AI'; } catch(e) {}
try { S.aiHear = localStorage.getItem('cw-ai-hear') === '1'; } catch(e) { S.aiHear = false; }
S.aiScore = { landed: 0, departed: 0, ga: 0, div: 0, los: 0, infr: 0, incidents: 0, pts: 0 };

// the unit names each seat answers to at this airport
// the ground unit a flight talks to: APT.gndFor where the apron or a side of the field has its own (Geneva), else APT.gnd
function gndUnit(ac){ return ac && APT.gndFor ? APT.gndFor(ac) : APT.gnd; }
function seatUnit(k, ac){
  const dep = APT.depRadar && APT.depRadar[0] !== APT.radar[0] ? APT.depRadar[0] : APT.radar[0];
  return { GND: APT.gnd ? gndUnit(ac)[0] : APT.tower[0].replace(/Tower$/, 'Ground'), TWR: APT.tower[0], APP: APT.radar[0], DEP: dep }[k];
}
// which seat a flight belongs to right now (null: pending, or transferred to the next unit)
function seatOf(ac){
  if (!ac || ac.state === 'PRE' || ac.handed) return null;
  if (ac.ground) {
    if (ac.hsAt || ac.onRwy) return 'TWR';   // holding short of a runway, crossing it, landing, lining up: Tower
    if (ac.kind === 'DEP') return ['HOLDPT', 'LINEUP', 'LINEDUP', 'TAKEOFF'].includes(ac.state) || (ac.state === 'TAXI' && (ac.luq || ac.cto)) ? 'TWR' : 'GND';
    return ['ROLLOUT', 'ROLLED'].includes(ac.state) ? 'TWR' : 'GND';
  }
  if (ac.kind === 'DEP') return ac.freq === 'TWR' ? 'TWR' : 'DEP';
  return ac.freq === 'TWR' || ac.ctl ? 'TWR' : 'APP';
}
const aiActive = () => S.running && !EXERCISES[S.mode] && AI_SEATS.some(k => S.seats[k] === 'AI');
// worked by an AI controller (its seat is AI, unless you took this one back; or you handed it to the AI)
function aiOwns(ac){
  if (!S.running || EXERCISES[S.mode]) return false;
  const s = seatOf(ac); if (!s) return false;
  if (ac.aiSeat === s) return true;
  if (ac.meSeat === s) return false;
  return S.seats[s] === 'AI';
}
// the score a flight's events count towards: yours, or the AI's (kept apart, never in your Career)
function SC(ac){ return ac && aiOwns(ac) ? S.aiScore : S.score; }
function takeOver(ac, quiet){
  const s = seatOf(ac); if (!s) return;
  ac.meSeat = s; ac.aiSeat = null;
  if (!quiet) sys(`You have taken ${ac.cs} from the AI ${AI_NAME[s]}.`);
}
function handToAi(ac){
  const s = seatOf(ac); if (!s) return;
  ac.aiSeat = s; ac.meSeat = null;
  sys(`${ac.cs} handed to the AI ${AI_NAME[s]}.`);
}
function setSeat(k, who, quiet){
  if (S.seats[k] === who) return;
  S.seats[k] = who;
  try { localStorage.setItem('cw-seats', JSON.stringify(S.seats)); } catch(e) {}
  for (const ac of S.acs) { if (ac.meSeat === k) ac.meSeat = null; if (ac.aiSeat === k) ac.aiSeat = null; }
  if (!quiet && S.running) sys(who === 'AI' ? `An AI controller is working ${AI_NAME[k]} (${seatUnit(k)}).` : `You are working ${AI_NAME[k]} (${seatUnit(k)}).`);
  renderSeats(); if (S.running) { renderSel(); renderStrips(true); }
}

// ── transmitting: the same command path as yours, without touching your selection or the command box
function aiDo(seat, ac, cmd){
  const sel = S.sel; aiCtx = { seat, said: false };
  try { command(ac.cs + ' ' + cmd); } catch(e) {}
  const ok = aiCtx.said; aiCtx = null;
  if (ok) DEPGAP.t = -1;   // an instruction given changes the picture: work the departure gaps out again
  S.sel = sel && S.acs.includes(sel) ? sel : null;
  ac.aiNext = S.t + (ok ? 4 : 15);   // a refused instruction: try again a little later
  return ok;
}
function aiVeh(seat, fn){ aiCtx = { seat, said: false }; try { fn(); } catch(e) {} aiCtx = null; }
// a controller answers a call after a few seconds, not instantly (deterministic per flight and call)
function aiDue(o, key, lo = 3, hi = 8){
  const T = o.aiT ||= {};
  if (!(key in T)) T[key] = S.t + lo + (hash((o.cs || '') + key) % ((hi - lo)*10 + 1))/10;
  return S.t >= T[key];
}
const aiSince = (o, key) => o.aiT && key in o.aiT ? S.t - o.aiT[key] : 0;

// ── runways
const RX = {};   // each runway id: it and the runways crossing it
function rwyCross(R){
  if (RX[R.id]) return RX[R.id];
  const end = Q => [Q.rm(0, 0), Q.rm(Q.len || RWY_M, 0)];
  const [a, b] = end(R);
  return RX[R.id] = new Set([R.id, ...RWYS.filter(Q => Q !== R && segSegM(a, b, ...end(Q)) < 30).map(Q => Q.id)]);
}
const sameRwy = (R, id) => rwyCross(R).has(id);
// anything on the runway (or one crossing it), lined up on it, or a vehicle out there; skip: the flight asking
function rwyBusy(R, skip, rolling, ok){
  for (const o of S.acs) {
    if (o === skip || (ok && ok(o))) continue;
    if (o.onRwy && sameRwy(R, o.rwyId || RWYS[0].id) && !(rolling && o.state === 'TAKEOFF')) return o;
    if (o.kind === 'DEP' && ['LINEUP', 'LINEDUP'].includes(o.state) && sameRwy(R, rwyOf(depRw(o)).id)) return o;
  }
  if (typeof VEH !== 'undefined' && VEH.list.some(v => v.onRwy && sameRwy(R, v.onRwy) && !v.gone)) return true;
  return rwyBlocked(R.lo) ? true : null;
}
// seconds to touchdown from this many track miles out, at the speeds arrivals fly here (stepAir in sim.js): on its
// own, 170 kt on the final until 5 NM, then slowing at about 1.3 kt/s to the approach speed; further out 190 kt within
// about 14 NM, 220 within 25 and its cruise-in speed beyond. With a speed from Approach, that speed until 4 NM, then
// the approach speed plus 15 to 2.5 NM and the approach speed. What spacing is judged on, so the closing-up on final
// (a turboprop at 110 kt ahead of a jet at 140) is allowed for
function etaD(d, ac){
  if (!AMAN_ON) return etaTwr(d, ac);
  // (further out it flies faster over the ground the higher it is: the indicated speed at that height, and what it is
  // making now if more, as it comes in from the cruise; in the hold it leaves at the holding speed)
  const v = (ac && ac.perf && ac.perf.vapp) || 135, hi = ac ? 1 + 0.017*Math.max(0, ac.alt - ELEV)/1000 : 1;
  const far = ac && ac.mode !== 'HOLD' && ac.airborne ? clamp(ac.gs || 0, 235, 300) : 235;
  const cap = ac && ac.spdAssigned && ac.tgtSpd ? ac.tgtSpd : null;
  let t = 0, lo = 0;
  const seg = (top, kt) => { if (d <= lo) return; const L = Math.max(0, Math.min(d, top) - lo); t += L/kt*3600; lo = top; };
  if (cap) { seg(2.5, v); seg(4, Math.min(cap, v + 15)); seg(20, cap); seg(1e9, cap*hi); return t; }
  // the last 5 NM: the slow-down from 170 kt, then the approach speed
  const td = Math.max(0, 170 - v)/1.3, dd = (170 + v)/2*td/3600;
  if (d <= 5) { const a = Math.max(0, 5 - dd); t = d <= a ? d/v*3600 : a/v*3600 + (d - a)/((170 + v)/2)*3600; lo = d; }
  else { t = (5 - dd)/v*3600 + td; lo = 5; }
  seg(10, 170); seg(14, 190); seg(25, 220); seg(1e9, Math.max(far, 220));
  return t;
}
// the Tower's rougher estimate of the same (slowing to the approach speed for the last four miles), which its departure
// and crossing gaps are tuned to
function etaTwr(d, ac){
  // (further out it flies faster over the ground the higher it is: the indicated speed at that height, and what it is
  // making now if more, as it comes in from the cruise; in the hold it leaves at the holding speed)
  const v = (ac && ac.perf && ac.perf.vapp) || 135, hi = ac ? 1 + 0.017*Math.max(0, ac.alt - ELEV)/1000 : 1;
  const far = ac && ac.mode !== 'HOLD' && ac.airborne ? clamp(ac.gs || 0, 235, 300) : 235;
  const bands = [[4, v + 5], [10, 168], [20, 215], [1e9, far]];
  const cap = ac && ac.spdAssigned && ac.tgtSpd ? ac.tgtSpd : 1e9;   // slowed down by Approach
  let t = 0, lo = 0;
  for (let [top, kt] of bands) { if (top > 4 && cap < 1e9) kt = Math.min(kt, cap*(top > 20 ? hi : 1)); const seg = Math.max(0, Math.min(d, top) - lo); t += seg/kt*3600; lo = top; if (d <= top) break; }
  return t;
}
// (plus the turn back towards the way in: from the hold's outbound leg most of the way round, a minute at rate one)
const turnS = (ac, F) => { if (ac.mode === 'FINAL' || ac.ground) return 0; const nx = nextFixP(ac, F); return nx ? Math.abs(angDiff(ac.hdg, brg(ac.x, ac.y, ...nx)))/3*0.6 : 0; };
const eta = (ac, F) => { F = F || (ac.app ? finOf(ac) : FINAL[landRw(ac)]); return etaD(ac.mode === 'FINAL' ? finalDist(ac) : estToGo(ac, F), ac) + turnS(ac, F); };
// the nearest arrival to this runway (or one crossing it): miles, seconds, and whether it lands towards us
function arrNear(R, skip){
  let best = 99, bt = 1e9, opp = false, head = false;
  for (const o of S.acs) {
    if (o === skip || o.kind !== 'ARR' || !o.airborne || o.state === 'PRE' || o.state === 'MISSED' || o.state === 'DIVERTING' || o.handed) continue;
    const rw = landRw(o), F = o.app ? finOf(o) : FINAL[rw]; if (!F || !sameRwy(R, rwyOf(rw).id)) continue;
    const d = o.mode === 'FINAL' ? finalDist(o) : estToGo(o, F);
    if (d < best) { best = d; bt = etaTwr(d, o);
      // landing the other way, or its approach comes in head-on before turning in (Madeira's VOR to 05 from the north-east)
      const dh = skip ? parseInt(depRw(skip), 10)*10 : NaN;
      opp = rwyOf(rw) === R && rw !== (skip ? depRw(skip) : rw);
      head = !opp && o.mode === 'FINAL' && d < 15 && dh === dh && Math.abs(((o.hdg - dh + 540) % 360) - 180) > 120; }
  }
  return { nm: best, eta: bt, opp, head };
}
// seconds for a departure from where it is to line up and be rolling away (Gibraltar: a backtrack first)
function depSecs(ac){
  let secs = 45;
  if (ac.state === 'HOLDPT' || ac.state === 'TAXI') { try { const P = lineUpPath(ac, ac.hp); let L = dist(ac.x, ac.y, ...P[0]); for (let i = 1; i < P.length; i++) L += dist(...P[i-1], ...P[i]); secs += L*1852/(16*0.5144); } catch(e) { secs += 60; } }
  else if (ac.state === 'LINEUP') secs += 20;
  return secs;
}
// how long the next arrival must still be away for the departure to go: its line-up and roll plus a minute; landing
// towards it (Innsbruck: land 26, depart 08) five minutes more, so it is well clear before they meet
const clearS = ac => { const a = arrNear(rwyOf(depRw(ac)), ac); return depSecs(ac) + (typeof mixOf === 'function' && mixOf(rwyOf(depRw(ac))) ? MIX_CLR : 110) + (a.opp ? 300 : a.head ? 150 : 0); };
// how long a landing occupies the runway, learned from the landings so far (a backtrack at Gibraltar takes minutes)
// APT.occPad: seconds on top, where the usual exit keeps a landing close to the runway for a long way after it turns
// off (Newcastle's Bravo, which runs beside 25 for 230 m to its holding point), so the average alone leaves gaps too short
const occS = R => ((S.aiOcc && S.aiOcc[R.id]) || (BIG_GROUND ? 75 : 150)) + (APT.occPad || 0);
// departures waiting for a runway (or one crossing it): Approach leaves them a gap (the landing ahead vacates, then
// the departure lines up and rolls before the next one is close)
// (asked for every arrival every second and dear, through arrNear: worked out once per runway per second, and again
// after any instruction)
let DEPGAP = { t: -1, m: new Map() };
function depGapS(R){
  if (DEPGAP.t !== S.t) DEPGAP = { t: S.t, m: new Map() };
  if (DEPGAP.m.has(R.id)) return DEPGAP.m.get(R.id);
  const g = depGapCalc(R); DEPGAP.m.set(R.id, g); return g;
}
function depGapCalc(R){
  let g = 0;
  for (const o of S.acs) if (o.kind === 'DEP' && o.ground && (['HOLDPT', 'LINEUP', 'LINEDUP'].includes(o.state) || (o.state === 'TAXI' && o.hp && HOLDS[o.hp])) && sameRwy(R, rwyOf(depRw(o)).id)) g = Math.max(g, occS(R) + clearS(o) + 15);
  return g;
}
// the level a departure must stop at below anyone holding within 10 NM of the field (null: no limit, -1: too low to go)
function capUnderStack(ac){
  const top = sidTop(ac) || 6000; let low = 1e9;
  for (const o of S.acs) if (o.kind === 'ARR' && o.airborne && !o.app && o.mode === 'HOLD' && o.hold && Math.hypot(...o.hold.c) < 10) low = Math.min(low, lvlOf(o), o.alt);
  if (low - 1000 >= top) return null;
  const cap = Math.floor((low - 1000)/1000)*1000;
  return cap < ELEV + 1000 ? -1 : cap;
}
// the arrival cleared for the approach ahead of this one, to the same runway
function appLeader(ac){
  const R = rwyOf(landRw(ac)), e = eta(ac); let best = null, be = -1;
  for (const o of S.acs) {
    if (o === ac || o.kind !== 'ARR' || !o.airborne || !o.app || o.state === 'MISSED' || o.state === 'DIVERTING' || !sameRwy(R, rwyOf(landRw(o)).id)) continue;
    const oe = eta(o); if (oe <= e && oe > be) { be = oe; best = o; }
  }
  return best;
}
// ── a MAYDAY on its way in: the runway it lands on closes after it (the fire service, then the inspection). The AI's
// arrivals due to land on that runway after the MAYDAY, before it can be open again, go to the parallel if there is
// one open, otherwise they are held. Worked out once a second: arrival -> { m: the MAYDAY, rw: its runway, p: the
// parallel or null }
function mayClose(){
  if (S.mayCl && S.mayCl.t === Math.floor(S.t) && S.mayCl.n === S.acs.length) return S.mayCl;
  const by = new Map(); S.mayCl = { t: Math.floor(S.t), n: S.acs.length, by };
  if (!S.emg || !aiActive()) return S.mayCl;
  for (const m of S.acs) {
    if (m.kind !== 'ARR' || !m.emerg || m.emerg.k !== 'MAYDAY' || m.state === 'DIVERTING') continue;
    const landed = !!m.emerg.done;
    // (once it is off the runway the closure itself has begun: the runway's own closure takes over)
    if (landed ? !(m.onRwy && S.emg.inspectAfter === m) : !m.airborne) continue;
    const mrw = landed ? m.emerg.rw || baseLandRw(m) : baseLandRw(m), R = rwyOf(mrw);
    let tM = 0; if (!landed) { try { tM = eta(m, m.app ? finOf(m) : FINAL[mrw]); } catch (er) { continue; } }
    const end = tM + occS(R) + 300;   // it lands and stops clear, then four or five minutes of inspection
    for (const o of S.acs) {
      if (o === m || o.kind !== 'ARR' || !o.airborne || o.emerg || o.handed || o.state === 'DIVERTING' || o.state === 'PRE' || !aiOwns(o)) continue;
      const rw = baseLandRw(o); if (!FINAL[rw] || rwyOf(rw).id !== R.id) continue;
      let e; try { e = eta(o, o.app ? finOf(o) : FINAL[rw]); } catch (er) { continue; }
      // (ahead of it by less than the landing gap: out of its way too, it is number one; already on the final, it stays)
      if (!isFinite(e) || e > end || (e < tM && (tM - e >= landGapS(o, m, R) || (o.mode === 'FINAL' && finalDist(o) < 8)))) continue;
      const p = parallelEnd(rw);
      by.set(o, { m, rw, p: p && FINAL[p] && rwyOf(p).id !== R.id && !rwyBlocked(p) ? p : null });
    }
  }
  return S.mayCl;
}
const mayAfter = ac => ac && ac.kind === 'ARR' && !ac.emerg ? mayClose().by.get(ac) || null : null;
// the runway an AI Approach arrival not yet cleared expects (landRw in sim.js): the open parallel while its own is
// about to close behind a MAYDAY
function mayRw(ac, rw){
  if (!S.emg || ac.kind !== 'ARR' || ac.emerg || !aiActive()) return rw;
  const M = mayAfter(ac); return M && M.p ? M.p : rw;
}
const mayWhy = M => `runway ${M.rw} closes after the MAYDAY ${M.m.cs} lands`;
// the runway opens again (debris cleared, the inspection done) before this flight would land
function shutOpenFor(ac){
  const B = S.emg && S.emg.rwyBlock;
  if (!B || S.emg.incursion) return false;
  return B.until - S.t < eta(ac) - 60;
}
// with a queue in the hold, the departures get a gap only every third arrival (every fourth while four or more are
// waiting), so the hold empties in a steady stream at the minimum spacing
function holdGap(R, gap){
  if (!gap) return 0;
  { const k = typeof mixOf === 'function' && mixOf(R); if (k === 'alt') return gap; if (k) return 0; }   // a mixed-mode spacing (mixmode.js): every landing, or the set gaps instead
  // a departure already on the runway (lined up, or lining up) gets its gap now: it can't wait out three landings there
  if (S.acs.some(o => o.kind === 'DEP' && o.ground && o.onRwy && (o.state === 'LINEUP' || o.state === 'LINEDUP') && sameRwy(R, rwyOf(depRw(o)).id))) return gap;
  const held = S.acs.filter(o => o.kind === 'ARR' && o.airborne && o.mode === 'HOLD' && !o.app && sameRwy(R, rwyOf(landRw(o)).id)).length;
  if (held < 2) return gap;
  const n = (S.aiRun || {})[R.id] || 0;
  return n >= (held >= 4 ? 3 : 2) ? gap : 0;
}
const WAKE_NM = { HH: 4, HM: 5, HL: 6, MH: 3, MM: 3, ML: 5, LH: 3, LM: 3, LL: 3 };
// the time between two landings: wake (or radar) spacing plus a mile at the approach speed, or the runway occupancy
const landGapS = (lead, trail, R) => wxSlow()*Math.max(((WAKE_NM[(lead.perf.wake || 'M') + (trail.perf.wake || 'M')] || 3) + 1)/((trail.perf.vapp || 135))*3600, occS(R) + 25, typeof mixNM === 'function' ? mixNM(R)/((trail.perf.vapp || 135))*3600 : 0);   // (a mixed-mode spacing set on the ATIS panel: mixmode.js)
// where it is heading next on its way in: the first fix of the route estToGo measures, else the start of the final
function nextFixP(ac, F){
  if (!F) return null;
  const rt = ac.route || [], entry = F.entry && WP[F.entry] ? F.entry : null;
  const id = rt.find(x => WP[x]) || entry;
  if (entry && rt.length && rt.indexOf(entry) < 0 && !(F.via || []).some(x => rt.includes(x))) return WP[entry].p;
  return id && WP[id] ? WP[id].p : F.pts[0];
}
// track miles to touchdown: along its route to the approach's start, then down the final
function estToGo(ac, F){
  if (!F) return 99;
  if (ac.mode === 'FINAL') return finalDist(ac);
  const rt = ac.route || [], entry = F.entry && WP[F.entry] ? F.entry : null;
  let seq = rt;
  if (entry) { const i2 = rt.indexOf(entry), iv = (F.via || []).map(x => rt.indexOf(x)).find(j => j >= 0); seq = i2 >= 0 ? rt.slice(0, i2 + 1) : iv != null ? [...rt.slice(0, iv + 1), entry] : [entry]; }
  let p = [ac.x, ac.y], L = 0;
  for (const id of seq) { const w = WP[id]; if (!w) continue; L += dist(...p, ...w.p); p = w.p; }
  const q = onFinal({ x: p[0], y: p[1] }, F);
  return L + (q ? Math.max(0, q.togo) : 0);
}

// ── Ground: start-up and push, taxi out, taxi in, tows, follow-me, vehicles on the taxiways
function pushClear(ac){
  const st = ac.stand; if (!st) return true;
  const p = st.lp || st.p;
  return !S.acs.some(o => o !== ac && o.ground && ((o.path && !['PARKED', 'ONSTAND'].includes(o.state) && dist(o.x, o.y, ...p) < 90*M2NM) || (o.state === 'PUSH' && dist(o.x, o.y, ...p) < 120*M2NM)));
}
// ── taxi routes like a controller would give them: not simply the shortest, but one that keeps clear of traffic coming
// the other way along the same taxiway (head to head) and of aircraft stopped on it. The shortest still wins unless it
// meets someone, and a way round is taken only if it is not much longer (1.8 times at most)
function groundFlows(me){
  const at = new Map(); for (const id in GN) at.set(GN[id].p[0] + ',' + GN[id].p[1], id);
  const dir = new Set(), used = new Set(), blockE = new Set();
  for (const o of S.acs) {
    if (o === me || !o.ground || o.state === 'PRE' || o.onRwy || ['TAKEOFF', 'LINEUP', 'LINEDUP', 'ROLLOUT'].includes(o.state)) continue;
    if (o.path && o.path.pts.length) {
      let prev = null;
      for (const p of o.path.pts) { const id = at.get(p[0] + ',' + p[1]); if (!id) continue;
        if (prev && prev !== id) { dir.add(prev + '>' + id); for (const [v, e] of GN[prev].adj) if (v === id) used.add(e); }
        prev = id; }
    } else if (!['PARKED', 'ONSTAND'].includes(o.state)) {   // stopped out on the taxiways: pushed back, holding, waiting for a route
      let be = null, bd = 40/1852;
      for (const e of GE) { if (e.a[0] === 'R' || e.b[0] === 'R') continue; const A = GN[e.a].p, B = GN[e.b].p, dx = B[0] - A[0], dy = B[1] - A[1], L2 = dx*dx + dy*dy || 1e-12, f = clamp(((o.x - A[0])*dx + (o.y - A[1])*dy)/L2, 0, 1), d = dist(o.x, o.y, A[0] + dx*f, A[1] + dy*f); if (d < bd) { bd = d; be = e; } }
      if (be) blockE.add(be);
    }
  }
  return { dir, used, blockE };
}
const flowPen = F => e => (F.used.has(e) ? 6 : 1)*(F.blockE.has(e) ? 8 : 1);
// the candidate to give (null: the plain shortest is fine), from routes { nodes, tws }; costs in NM, a head-on leg six times
function pickRoute(cands, F){
  const ok = cands.filter(r => r && r.nodes && r.nodes.length > 1);
  for (const r of ok) { r.L = pathLen(r.nodes); let c = 0, head = 0;
    for (let i = 1; i < r.nodes.length; i++) { const u = r.nodes[i-1], v = r.nodes[i], d = dist(...GN[u].p, ...GN[v].p);
      if (F.dir.has(v + '>' + u)) { c += d*6; head += d; } else c += d;
      for (const [w, e] of GN[u].adj) if (w === v && F.blockE.has(e) && i > 1 && i < r.nodes.length - 1) c += 0.3; }
    r.cost = c; r.head = head; }
  if (!ok.length) return null;
  const short = ok.reduce((a, b) => b.L < a.L ? b : a);
  const best = (APT.keepSide ? ok.filter(r => rwyEdges(r) <= rwyEdges(short)) : ok).reduce((a, b) => b.cost < a.cost ? b : a);   // keepSide: never over the runway and back just to pass someone
  if (best === short || best.L > short.L*1.8 || best.cost > short.cost - 0.05 || best.nodes.join() === short.nodes.join()) return null;
  return best;
}
const aiViaWords = v => v.length && v.every(t => /^[A-Z]{1,2}\d{0,2}$/.test(t) && PHON[t]) ? ' VIA ' + v.join(' ') : null;
// the taxi instruction for ac: TAXI, or TAXI ... VIA ... round the traffic
function aiTaxiCmd(ac){ return byWing(aiTaxiPlan)(ac); }
function aiTaxiPlan(ac){
  try {
    const F = groundFlows(ac), [from, face] = taxiStart(ac), pen = flowPen(F);
    if (ac.kind === 'ARR') {
      const st = ac.stand; if (!st) return 'TAXI';
      const lead = brg(...st.lp, ...st.p), rt = q => (face != null && route(from, st.node, q, face, lead)) || route(from, st.node, q, face) || route(from, st.node, q);
      const base = rt(); if (!base) return 'TAXI';
      const cands = [base, rt(pen), ...[...new Set(base.tws)].filter(t => t !== 'APRON').slice(0, 4).map(tw => rt(e => e.tw === tw ? 6 : 1))];
      const b = pickRoute(cands, F), w = b && aiViaWords(viaOf(b.tws, ac.exit));
      if (w) { ac.aiWhy = `routed round ${b === cands[1] ? 'traffic' : 'traffic on ' + viaOf(base.tws, ac.exit).join(', ')}`; return 'TAXI STAND' + w; }
      return 'TAXI';
    }
    let hp = ac.hp && ac.state !== 'READY' && ac.state !== 'PARKED' ? ac.hp : depHold(ac); if (APT.depHoldAs) hp = APT.depHoldAs(ac, hp);
    if (!HOLDS[hp]) return 'TAXI';
    const to = HOLDS[hp].node, ob = BIG_GROUND && face != null ? holdOut(hp) : null, rt = q => (ob != null && route(from, to, q, face, ob)) || route(from, to, q, face);
    const cands = [...taxiOptions(ac, hp), rt(pen)];
    const b = pickRoute(cands, F), w = b && aiViaWords(viaOf(b.tws, hp));
    if (w) { ac.aiWhy = 'routed round traffic'; return `TAXI ${hp}` + w; }
  } catch (e) {}
  return 'TAXI';
}
function aiGround(ac){
  const n = ac.need || '';
  if (n === 'Request clearance' && ac.state === 'PARKED') { if (aiDue(ac, n, 4, 10)) aiDo('GND', ac, 'CLR'); return; }
  if (n === 'Request start-up' && ac.state === 'PARKED') {
    if (!aiDue(ac, n, 5, 12)) return;
    if (typeof dmanHoldStart === 'function' && dmanHoldStart(ac)) return;   // the departure manager's start-up time (dman.js)
    const sl = typeof SLOT !== 'undefined' && SLOT[ac.cs];
    if (sl && sl.ctot != null && nowMin() < sl.ctot - 20) return;   // its slot is a while off: it waits on stand
    { const fs = flowStop(ac); if (fs && fs.until - S.t > 300) { ac.aiWhy = `departures stopped until ${flowEnd(fs)}`; return; } if (/^departures stopped/.test(ac.aiWhy || '')) ac.aiWhy = ''; }   // a long departure stop: it waits on stand too
    if (typeof blkWait === 'function' && blkWait(ac)) { ac.aiWhy = `waiting for ${(ac.blkBy || []).join(' and ') || 'the aircraft in the way'} to move`; return; }   // blocked in: the ones in the way move first (standblock.js)
    if (/^waiting for .* to move$/.test(ac.aiWhy || '')) ac.aiWhy = '';
    if (!pushClear(ac) && aiSince(ac, n) < 150) return;
    if (!aiDo('GND', ac, 'PUSH')) aiDo('GND', ac, aiTaxiCmd(ac));
    return;
  }
  if (n === 'Request de-icing' && aiDue(ac, n, 3, 7)) return aiDo('GND', ac, 'DEICE');
  if (n === 'Ready to taxi' && aiDue(ac, n, 3, 7)) return aiDo('GND', ac, aiTaxiCmd(ac));
  if (n === 'Asking for the delay' && aiDue(ac, n + ac.flowTold, 3, 7)) return aiDo('GND', ac, 'DLY');
  // off the runway again in a departure stop: back to the holding point once it is nearly over
  if (n.startsWith('Holding at') && ac.kind === 'DEP' && flowStop(ac) && flowStop(ac).until - S.t > 150) { ac.aiWhy = `departures stopped until ${flowEnd(flowStop(ac))}`; return; }
  if (n.startsWith('Holding at') && aiDue(ac, n, 4, 9)) { if (/^departures stopped/.test(ac.aiWhy || '')) ac.aiWhy = ''; return aiDo('GND', ac, aiTaxiCmd(ac)); }
  // clear of the runway with its stand still taken: a free one of its airline's if the wait would be long, otherwise a
  // holding point out of the way until it is free (with none, it waits where it is)
  if (n === 'Stand occupied' && aiDue(ac, n, 3, 7)) {
    const o = ac.stand && ac.stand.occ, long = !standLeaver(o) || standFreeIn(o) > 300;
    const alt = long && standChoices(ac).find(s => !s.occ && prefArea(ac).has(s));
    if (alt) { ac.aiWhy = `${APT.standWord || 'stand'} ${ac.stand.id} still occupied`; aiDo('GND', ac, `STAND ${alt.id}`); return aiDo('GND', ac, aiTaxiCmd(ac)); }
    const hp = standWaitPt(ac); if (hp) { ac.aiWhy = `waiting for ${APT.standWord || 'stand'} ${ac.stand.id}`; return aiDo('GND', ac, `TAXI ${hp}`); }
    return;
  }
  if ((n === 'Request taxi' || n === 'Needs a stand') && aiDue(ac, n, 3, 7)) {
    if (!ac.stand) aiDo('GND', ac, 'STAND AUTO');
    return aiDo('GND', ac, ac.stand ? aiTaxiCmd(ac) : 'STAND AUTO TAXI');
  }
  if (n.startsWith('Request follow') && aiDue(ac, n, 3, 6)) return aiDo('GND', ac, ac.stand ? 'FOLLOW' : 'STAND AUTO FOLLOW');
  if ((n === 'Request tow' || n.startsWith('Tug holding')) && aiDue(ac, n, 4, 10)) return aiDo('GND', ac, 'TOW');
  // waiting a while at a precautionary hold for traffic coming the other way (gflow.js): send it round another way, if
  // there is one that is not much longer
  // (a search that finds no other way is not repeated for 20 s: the routes are dear, and nothing changes second to second)
  if (ac.gfWait && S.t - ac.gfWait.t > 40 && ac.path && (ac.state === 'TAXI' || ac.taxiIn) && S.t >= (ac.aiRoundNext || 0) && aiDue(ac, 'gf' + ac.gfWait.t, 1, 3)) {
    const c = aiTaxiCmd(ac); if (c !== 'TAXI') { const by = ac.gfWait.cs; aiDo('GND', ac, c); ac.aiWhy = `sent round ${by}`; ac.gfWait = null; return; } ac.aiRoundNext = S.t + 20; }
  // stopped nose to nose with someone coming the other way: send it round another way, if there is one
  if (ac.path && (ac.state === 'TAXI' || ac.taxiIn) && !ac.held && !ac.hsAt && (ac.gs || 0) < 1) {
    if (!ac.aiStop) ac.aiStop = S.t;
    const nose = S.t - ac.aiStop > 15 && S.acs.find(o => o !== ac && o.ground && dist(o.x, o.y, ac.x, ac.y) < 200/1852 && Math.abs(angDiff(o.hdg, ac.hdg)) > 120 && Math.abs(angDiff(ac.hdg, brg(ac.x, ac.y, o.x, o.y))) < 40);
    if (nose && S.t >= (ac.aiRoundNext || 0) && aiDue(ac, 'round' + ac.aiStop, 1, 4)) { const c = aiTaxiCmd(ac); if (c !== 'TAXI') { aiDo('GND', ac, c); ac.aiWhy = `sent round ${nose.cs}`; } else ac.aiRoundNext = S.t + 20; }
  } else ac.aiStop = null;
}

// ── Tower: line-up and take-off, landing clearances, go-arounds, runway crossings, transfers, the road at Gibraltar
function aiDepart(ac){
  const rw = depRw(ac), R = rwyOf(rw), lined = ac.state === 'LINEDUP', why = t => { ac.aiWhy = t; };
  if ((APT.toLimit && APT.toLimit(rw)) || S.wx.vis < toVisMin() || windLimit(ac, rw)) return why('weather or wind out of limits');
  if (ac.deice && ac.deice.st === 'ON') return why('being de-iced');
  if (ac.deice && ac.deice.st === 'DONE' && S.t > ac.deice.until - 30) return why('de-icing holdover expiring');
  if (rwyBlocked(rw)) return why('runway closed');
  // a departure stop from the next unit: wait. Lined up, it leaves the runway if an arrival or a departure the stop
  // doesn't hold needs it, or the stop has a while to run
  { const fs = flowStop(ac); if (fs) {
    if (lined && !ac.vacq) { const a = arrNear(R, ac), other = S.acs.some(o => o !== ac && o.kind === 'DEP' && o.ground && o.state === 'HOLDPT' && !flowStop(o) && depRw(o) === rw);
      if ((a.eta < 300 || other || fs.until - S.t > 240) && depExits(ac).length) { ac.aiWhy = 'off the runway for the departure stop'; return aiDo('TWR', ac, 'VAC'); } }
    return why(`departures stopped until ${flowEnd(fs)} (${flowMins(fs)} min)`); } }
  if (APT.xing && S.xing.st !== 'CLOSED') return why('the road is closing');
  if (needRel(ac)) { const L = ac.rel; if (!L || L.st === 'EXP') { why('release requested'); return aiDo('TWR', ac, 'REL'); } if (L.st !== 'OK') return why('waiting for the release'); if (L.nb && S.t < L.nb - 20) return why('released not before ' + zt(L.nb).slice(0, 5)); }
  const sl = typeof SLOT !== 'undefined' && SLOT[ac.cs];
  if (sl && sl.ctot != null && nowMin() < sl.ctot - 4) return why('waiting for its slot');
  { const w = typeof dmanHoldTO === 'function' && dmanHoldTO(ac); if (w) return why(w); }   // the route's departure interval (dman.js)
  if (S.acs.some(o => o.state === 'MISSED' && o.airborne && S.t - (o.gaT || 0) < 150 && dist(o.x, o.y, ac.x, ac.y) < 10)) return why('a go-around climbing out');
  // an arrival passing low over the field, not lined up behind it (Madeira's VOR to 05 circles round before turning in):
  // only one below 3,000 ft above the runway: close in, or flying an approach that brings it round over the field before
  // the departure is away. Higher up it passes over, and the departure is stopped below it on the climb if need be
  const dh = parseInt(rw, 10)*10, over = S.acs.find(o => o.kind === 'ARR' && o.airborne && o.state !== 'PRE' && !o.handed && o.alt < ELEV + 3000 && dist(o.x, o.y, ac.x, ac.y) < (o.app ? 6 + (o.gs || 180)*depSecs(ac)/3600 : 3) && Math.abs(((o.hdg - dh + 540) % 360) - 180) > 90
    // one on its approach still behind the departure's start (turning onto final out on the approach side: Newcastle's
    // D1, at the 25 end with the intercepts out past it) is spaced by the arrival gap below, not passing overhead
    && !(o.app && (o.x - ac.x)*Math.sin(dh*D2R) + (o.y - ac.y)*Math.cos(dh*D2R) < -1)
    // an approach to another runway that never comes near this one's climb-out (Zurich: 14 arrivals and 28 departures)
    && !(APT.indepArr && o.app && APT.indepArr(o.app, rw)));
  if (over) return why(`${over.cs} passing overhead`);
  // the inspection car is waiting at a holding point for this runway: the departures hold, so there is a gap for it
  { const C = S.rc; if (!lined && C && C.st === 'READY' && C.v.need && C.R === R && S.t - (C.t || S.t) < 420) return why('holding for the runway inspection'); }   // from when it got there (C.t): its "still holding" calls (C.asked) don't start the wait again
  const a = arrNear(R, ac), need = clearS(ac);
  const last = S.aiDep && S.aiDep[R.id], gap = last ? wxSlow()*(last.wake === 'H' && ac.perf.wake !== 'H' ? 150 : last.wake === 'M' && ac.perf.wake === 'L' ? 120 : 100) : 0;
  // a departure lined up behind this one (further back up the runway: multiple line-ups) doesn't stop it going
  // (not one already cleared to go: it rolls first)
  const me = luM(ac), behind = o => o.kind === 'DEP' && !o.cto && (o.state === 'LINEUP' || o.state === 'LINEDUP') && depRw(o) === rw && luM(o) < me - 50;
  const wait = last ? last.t + gap - S.t : 0, busy = rwyBusy(R, ac, false, behind);
  // a hold close to the field with someone in it: the departure stops its climb 1,000 ft below the lowest, or waits
  let cap = capUnderStack(ac);
  if (cap === -1 && !lined) return why('waiting for the hold over the field to climb clear');
  if (cap === -1) cap = Math.ceil((ELEV + 1000)/1000)*1000;   // lined up already: off the runway, low
  // already lined up, with the next arrival closing in: go now while it can still be airborne before that one is at
  // the threshold, rather than sit on the runway and send it round (and the one after it, and so on)
  const go = lined && !a.opp && !a.head ? Math.min(need, depSecs(ac) + 60) : need;
  if (!busy && a.eta >= go && wait <= 0 && (lined || !luFull(ac))) { why(''); ac.aiCap = cap; return aiDo('TWR', ac, 'CTO'); }
  why(busy ? 'runway occupied' + (busy.cs ? ' by ' + busy.cs : '') : a.eta < need ? `arrival ${a.nm.toFixed(1)} NM out` : 'spacing behind the last departure');
  // the one ahead is rolling (or just gone): line up and wait behind it, ready to go once the spacing allows, if the next
  // arrival leaves room for that. Lined up, it needs about 45 s to be rolling away instead of the taxi on
  const rolling = S.acs.some(o => o !== ac && o.state === 'TAKEOFF' && o.onRwy && sameRwy(R, o.rwyId || RWYS[0].id));
  const mixT = typeof mixOf === 'function' && !!mixOf(R);   // a mixed-mode spacing set (mixmode.js): the gaps are worked tightly
  const lineNeed = 45 + (mixT ? MIX_CLR : 110) + (a.opp ? 300 : a.head ? 150 : 0);
  if (!lined && ac.state === 'HOLDPT' && !luFull(ac) && (wait > 0 || rolling) && luBehind(ac, R) && a.eta >= Math.max(wait, rolling ? 30 : 0) + lineNeed + 30) { ac.aiWhy = 'lining up behind the departure'; return aiDo('TWR', ac, 'LU'); }
  // an aircraft crossing the runway well away from this one's entry: line up meanwhile, ready to go once it is across
  if (!lined && ac.state === 'HOLDPT' && !ac.luAfter && !luFull(ac) && busy && !rwyBusy(R, ac, false, o => xFar(o, ac) || behind(o)) && a.eta >= Math.max(wait, 0) + lineNeed + 30) { ac.aiWhy = 'lining up while traffic crosses'; return aiDo('TWR', ac, 'LU'); }
  // conditional line-up: a landing aircraft rolling out the same way, or a departure rolling, is all that is on the
  // runway: line up behind it (it waits at the holding point until the traffic has gone by), if the next arrival leaves room
  const tr = !lined && ac.state === 'HOLDPT' && !ac.luAfter && !luFull(ac) && luTraffic(ac);
  if (tr && tr.o.onRwy && !rwyBusy(R, ac, true, o => o === tr.o || behind(o)) && a.eta >= Math.max(wait, 0) + lineNeed + (tr.kind === 'landing' && !mixT ? 60 : 30)) { ac.aiWhy = `lining up behind the ${tr.kind} ${tr.o.cs}`; return aiDo('TWR', ac, 'LU'); }
  // multiple line-ups: one or two already lined up further down the runway (an intersection departure ahead), this one
  // lines up behind them to go next, if the next arrival leaves room for them all
  const ahead = luOthers(ac);
  if (!lined && ac.state === 'HOLDPT' && ahead.length && !luFull(ac) && ahead.every(o => o.onRwy && luM(o) > me + 300) && !rwyBusy(R, ac, true, o => ahead.includes(o)) && a.eta >= wait + lineNeed + 220*ahead.length + 60) { ac.aiWhy = `lining up behind ${ahead[0].cs}`; return aiDo('TWR', ac, 'LU'); }
}
// free to line up on: nothing on the runway (or one crossing it) but a departure already rolling away, past the point
// where this one enters, on the same runway
function luBehind(ac, R){
  const H = HOLDS[ac.hp];
  for (const o of S.acs) {
    if (o === ac || o.state !== 'TAKEOFF' || !o.onRwy || !sameRwy(R, o.rwyId || RWYS[0].id)) continue;
    if ((o.rwyId || RWYS[0].id) !== R.id || !H || !GN[H.rwy]) return false;
    const dir = (o.depRwy || depRw(o)) === R.lo ? 1 : -1;
    if ((R.mOf([o.x, o.y]) - R.mOf(GN[H.rwy].p))*dir < 300) return false;
  }
  return !rwyBusy(R, ac, true);
}
// clear to land: nothing on the runway (a departure already rolling is fine) and nobody ahead still to land
function landBlock(ac){
  const R = rwyOf(landRw(ac));
  if (rwyBlocked(landRw(ac))) return 'runway closed';
  if (APT.xing && S.xing.st !== 'CLOSED') return 'the road is closing';
  const togo = finalDist(ac), ahead = S.acs.find(o => o !== ac && o.kind === 'ARR' && o.airborne && o.mode === 'FINAL' && o.app && o.state !== 'MISSED' && sameRwy(R, rwyOf(landRw(o)).id) && finalDist(o) < togo - 0.3);
  if (ahead) return ahead.cs + ' to land first';
  const b = rwyBusy(R, ac, true);
  return b ? 'runway occupied' + (b.cs ? ' by ' + b.cs : '') : null;
}
// seconds from the holding position (path point k) across runway R and clear of it on the far side, from a standstill
function crossSecs(ac, R, k){
  const P = ac.path ? ac.path.pts : []; if (k < 0) return 40;
  let m = 0, j = k + 1; for (; j < P.length; j++) { m += dist(...P[j-1], ...P[j])/M2NM; if (P[j].hs === R.id) break; }
  if (j >= P.length) m = Math.max(m, 150);
  return 12 + m/(Math.min(ac.path.spd || 15, ac.state === 'TOW' ? 8 : 15)*0.514);
}
// seconds until traffic o on (or landing on) runway R has gone past the point m metres along it
function passSecs(o, R, m){
  if (o.airborne) return etaTwr(finalDist(o), o) + Math.abs(m - (landRw(o) === R.lo ? 0 : R.len || 3000))/35;   // rolling out from the threshold
  return Math.abs(m - R.mOf([o.x, o.y]))/Math.max((o.gs || 0)*0.514, o.kind === 'DEP' ? 20 : 12);
}
function aiTower(ac){
  const n = ac.need || '';
  if (ac.ground) {
    if (n.startsWith('Holding short') && ac.hsAt && aiDue(ac, n, 3, 7)) {
      const R = rwyById(ac.hsAt), b = rwyBusy(R, ac), a = arrNear(R);
      // only one aircraft still to go past the crossing (landing, rolling out, departing): cross behind it, if the
      // arrival after it leaves room. Traffic already past the crossing doesn't stop it
      const k = ac.path ? ac.path.pts.findIndex(p => p.hs === ac.hsAt) : -1, tx = xTraffic(R.id, R.mOf(k >= 0 ? ac.path.pts[k] : [ac.x, ac.y]), ac);
      const mine = o => (o.onRwy ? (o.rwyId || RWYS[0].id) : rwyOf(depRw(o)).id) === R.id;
      // the gap has to hold the whole crossing (a tow at walking pace takes far longer than a taxiing jet), after the
      // traffic it crosses behind has gone past, with time to spare to clear the next arrival to land
      const xs = crossSecs(ac, R, k), need = tx.length ? Math.max(170, passSecs(tx[0], R, k >= 0 ? R.mOf(ac.path.pts[k]) : R.mOf([ac.x, ac.y])) + xs + 50) : Math.max(110, xs + 60);
      if (!roomPast(ac, R.id)) { ac.aiWhy = 'no room past the runway'; return; }
      if (tx.length <= 1 && !rwyBusy(R, ac, false, o => mine(o) && (o === tx[0] || !tx.includes(o))) && (tx.length ? arrNear(R, tx[0]) : a).eta > need) {
        ac.aiWhy = tx.length ? `crossing behind ${tx[0].cs}` : ''; aiDo('TWR', ac, 'CROSS'); return; }
      ac.aiWhy = b ? 'runway occupied' : a.eta <= 110 ? `arrival ${a.nm.toFixed(1)} NM out` : S.acs.some(o => o.state === 'TAKEOFF' && sameRwy(R, o.rwyId || RWYS[0].id)) ? 'departure rolling' : '';
      if (!ac.aiWhy) aiDo('TWR', ac, 'CROSS');
      return;
    }
    if (ac.kind === 'DEP' && n === 'Asking for the delay' && aiDue(ac, n + ac.flowTold, 3, 7)) { aiDo('TWR', ac, 'DLY'); return; }
    if (ac.kind === 'DEP' && (n === 'Ready for departure' || n === 'Lined up') && aiDue(ac, n, 3, 7)) aiDepart(ac);
    return;
  }
  if (ac.kind === 'DEP') { if (n.startsWith('Airborne') && aiDue(ac, n, 2, 6)) { const cap = ac.aiCap; ac.aiCap = null; if (cap && aiDo('TWR', ac, `A${Math.round(cap/100)} HO`)) { ac.aiLev = { t: S.t, o: 'the hold' }; ac.aiWhy = 'kept below the hold'; } else aiDo('TWR', ac, 'HO'); } return; }
  // arrivals: cleared to land inside 5 NM once the runway is clear; sent around if it still isn't at about a mile
  if (ac.mode !== 'FINAL' || !ac.app || ac.state === 'MISSED' || ac.ctl && !rwyBusy(rwyOf(landRw(ac)), ac, true)) return;
  const togo = finalDist(ac), blk = landBlock(ac); ac.aiWhy = blk || '';
  // closed for longer than it takes to get here: send it around now rather than at the last moment
  if (togo > 5.5 && toParallel(ac, 'TWR')) return;
  if (rwyShut(landRw(ac)) && !shutOpenFor(ac) && togo < 6 && ac.aiGa !== (ac.gaCount || 0)) { ac.aiGa = ac.gaCount || 0; return aiDo('TWR', ac, 'GA'); }
  if (!ac.ctl && togo < 5 && !blk) { const ex = vacAround(ac); return aiDo('TWR', ac, ex ? 'CTL VAC ' + ex : 'CTL'); }
  if (togo < 0.8 && (ac.ctl || blk) && ac.aiGa !== (ac.gaCount || 0)) { ac.aiGa = ac.gaCount || 0; return aiDo('TWR', ac, 'GA'); }
}
// an exit whose holding point has a departure waiting at it (or taxiing to it) would block the arrival's way off the
// runway (and the departure can't go with it there): name another exit it can make, with the landing clearance
function vacAround(ac){
  const taken = e => S.acs.some(o => o !== ac && o.ground && (o.hp === e && ['HOLDPT', 'TAXI', 'LINEUP'].includes(o.state) || (HOLDS[e] && GN[HOLDS[e].node] && dist(o.x, o.y, ...GN[HOLDS[e].node].p) < 60*M2NM && !o.onRwy)));
  let all; try { all = vacAll(ac); } catch(e) { return null; }
  if (!all.some(taken)) return null;
  let ch; try { ch = vacChoices(ac); } catch(e) { return null; }
  const free = ch.filter(e => !taken(e)), st = ac.stand, lap = e => { const l = st && exitLap(st, e); return !!l && l.lap > VAC_LAP; };
  // not one that means a lap round the block to its stand (Geneva: 33 from E), unless a departure is waiting at the exit it would
  // take: anything only taxiing past will be gone by then
  const ok = free.find(e => !lap(e)); if (ok) return ok;
  return all.some(e => S.acs.some(o => o !== ac && o.ground && o.hp === e && ['HOLDPT', 'LINEUP'].includes(o.state))) ? free[0] || null : null;
}
// Winston Churchill Avenue (Gibraltar): closed for anything landing, taking off or crossing, open again once quiet
function aiRoad(){
  const X = S.xing; if (!APT.xing) return;
  const want = S.acs.some(o => o.onRwy || (o.kind === 'ARR' && o.airborne && o.app && o.state !== 'MISSED' && estToGo(o, finOf(o)) < 17) ||
    (o.kind === 'DEP' && o.ground && (['HOLDPT', 'LINEUP', 'LINEDUP', 'TAKEOFF'].includes(o.state) || (o.state === 'TAXI' && o.hp))) || (o.kind === 'DEP' && o.ground && o.state === 'READY'));
  if (want && (X.st === 'OPEN' || X.st === 'OPENING')) { aiVeh('TWR', () => { log('atc', 'Winston Churchill Avenue barriers, close the road for runway traffic', 'TOWER'); toggleXing(); }); S.aiRoadT = S.t; }
  else if (!want && X.st === 'CLOSED' && S.t - (S.aiRoadT || 0) > 240 && !S.acs.some(o => o.kind === 'ARR' && o.airborne && o.state !== 'PRE' && estToGo(o, o.app ? finOf(o) : FINAL[landRw(o)]) < 24)) aiVeh('TWR', () => { log('atc', 'Winston Churchill Avenue barriers, open the road', 'TOWER'); toggleXing(); });
}
function aiTowerVehicles(){
  if (typeof VEH === 'undefined') return;
  for (const v of vehAsking()) if (v.req.k === 'rwy' && aiDue(v, 'rwy' + v.req.t, 4, 9)) {
    const R = v.req.R; if (rwyClearFor(R) && !rwyBusy(R) && arrNear(R).eta > 120) aiVeh('TWR', () => vehApprove(v));
  }
  const C = S.rc;
  if (C && C.st === 'READY' && C.v.need && aiDue(C.v, 'enter' + C.t, 5, 10)) { if (!rwyBusy(C.R) && arrNear(C.R).eta > (S.t - (C.t || S.t) > 150 ? 210 : 300)) aiVeh('TWR', () => command('OPS1 ENTER')); }
  if (C && C.st === 'ON' && arrNear(C.R).nm < 4 && aiDue(C.v, 'vac' + C.t, 1, 3)) aiVeh('TWR', () => command('OPS1 VACATE'));
}
function aiGroundVehicles(){
  if (typeof VEH === 'undefined') return;
  for (const v of vehAsking()) if (v.req.k === 'twy' && aiDue(v, 'twy' + v.req.t, 4, 9)) aiVeh('GND', () => vehApprove(v));
}

// ── Approach: answer check-ins, sequence arrivals onto the approach with wake spacing (and a gap for departures),
// stack the rest in the holds 1,000 ft apart, hand them to Tower on final, take go-arounds back, approve diversions
// the published hold a flight waits at (the charts' STAR holds, never over the final): the first one still on its
// arrival route, else the nearest one (after a go-around, or once past it)
const PUB_HOLDS = () => Object.values(WP).filter(w => w.hold && w.p && Math.hypot(...w.p) > 8);   // not the missed approach holds over the field
function holdFixFor(ac){
  const on = (ac.route || []).find(id => WP[id] && WP[id].hold);
  if (on) return on;
  let best = null, bd = 1e9;
  let all = PUB_HOLDS(); if (APT.holdOk) { const f = all.filter(w => APT.holdOk(ac, w.id)); if (f.length) all = f; }   // Belfast: each airfield's own holds
  const list = all.length ? all : Object.values(WP).filter(w => w.hold && w.p);   // Bristol: only BRI, over the field
  for (const w of list) { const d = dist(ac.x, ac.y, ...w.p); if (d < bd) { bd = d; best = w.id; } }
  return best;
}
// into the hold at hf, at a free level in its stack (its present level if that is one)
function holdCmd(ac, hf){
  ac.aiLev = null;   // a level-off for traffic ends with the hold: the stack gives it its level now
  const keep = { mode: ac.mode, hold: ac.hold }; ac.mode = 'HOLD'; ac.hold = { name: hf, c: WP[hf].p };   // judge the stack as if already in it
  const lv = ac.aiSlot != null && !stackNow(ac).some(o => Math.abs(slotOf(o) - ac.aiSlot) < 990) ? ac.aiSlot : joinLevel(ac); ac.mode = keep.mode; ac.hold = keep.hold;
  ac.aiSlot = lv;
  // the level first: it ends a descent on the approach profile, so the hold starts at a stack level, not wherever it was
  return ac.via || Math.abs(lv - (ac.tgtAlt ?? ac.alt)) >= 100 ? `A${Math.round(lv/100)} HOLD ${hf}` : 'HOLD ' + hf;
}
// ── the stack: everyone waiting at a fix (or at one close by) has a level of their own, a newcomer on top. The bottom
// one leaves first; those above step down one level at a time, and only once the level below is really empty
const slotOf = o => o.aiSlot ?? lvlOf(o);
function holdBase(ac){ const F = FINAL[landRw(ac)], H = WP[holdFixOf(ac)]; return Math.max((F && F.alt) || APT.appAlt || 3000, APT.appAlt || 0, (H && H.hold && H.hold.min) || 0); }
// a hold at the fix where an approach begins (Innsbruck's RTT): arrivals leave it descending on the approach
const holdOnEntry = fix => !!WP[fix] && Object.values(FINAL).some(F => F && (F.entry === fix || (F.pts && F.pts[0] && dist(...WP[fix].p, ...F.pts[0]) < 3)));
// those in the stack or on their way to it: every one of them keeps a level of their own
const stackNow = ac => stackPeers(ac);
function joinLevel(ac){
  const base = holdBase(ac), occ = stackNow(ac).map(slotOf), top = Math.max(-1e9, ...occ);
  const slots = []; for (let L = base; L <= 24000; L += 1000) slots.push(L);
  const free = L => !occ.some(u => Math.abs(u - L) < 990);
  // a level it can reach without climbing or descending through anyone in the stack
  // (well away from the fix it can go to any level: it is out of the way of those holding there by the time it is down)
  const away = AMAN_ON && dist(ac.x, ac.y, ...holdFixP(ac)) > 15;
  const reach = L => away || !occ.some(u => u > Math.min(ac.alt, L) + 10 && u < Math.max(ac.alt, L) - 10);
  // the nearest free level it can reach without passing anyone's (a gap low down left by the one that went first will
  // do: it is then next to go); boxed in, the nearest free level of all
  const near = (a, b) => Math.abs(a - ac.alt) - Math.abs(b - ac.alt), ok = slots.filter(free);
  // under the stack (back from a go-around): a level below its base, down to the approach altitude, rather than climb through it
  const F = FINAL[landRw(ac)], floor = Math.max((F && F.alt) || 3000, 2000);
  const under = []; for (let L = base - 1000; L >= floor - 10; L -= 1000) if (free(L)) under.push(L);
  // not one an arrival just sent in from the hold is still descending through (Innsbruck's approach starts at RTT),
  // nor one a departure close by is climbing to or through (Bristol's hold is over the field)
  const calm = L => !appPathBusy(ac, L) && !S.acs.some(o => o.kind === 'DEP' && o.airborne && (o.tgtAlt ?? o.alt) > L - 990 && o.alt < L + 990 && dist(o.x, o.y, ac.x, ac.y) < 12);
  // (boxed in, every level it could reach without passing someone in the stack taken: the nearest free one the look-ahead
  // finds clear of everyone on the way; failing that where it is, if that is free)
  return ok.filter(reach).filter(calm).sort(near)[0] ?? under.filter(reach).filter(calm).sort(near)[0] ?? ok.filter(reach).sort(near)[0] ?? under.filter(reach).sort(near)[0] ?? (AMAN_ON ? null : ok.sort(near)[0] ?? Math.max(base, top + 1000)) ?? ok.filter(L => safeLevel(ac, [L]) != null).sort(near)[0] ?? (free(Math.round(ac.alt/1000)*1000) ? Math.round(ac.alt/1000)*1000 : ok.sort(near)[0]) ?? Math.max(base, top + 1000);
}
const holdFixOf = ac => ac.mode === 'HOLD' && ac.hold ? ac.hold.name : holdFixFor(ac) || (ac.route && ac.route.length ? ac.route[ac.route.length - 1] : 'pp');
const holdFixP = ac => { const f = holdFixOf(ac); return ac.mode === 'HOLD' && ac.hold ? ac.hold.c : WP[f] ? WP[f].p : [ac.x, ac.y]; };
// the runway is shut (debris, an inspection, someone on it): nothing more is sent in until it reopens
// (a routine runway check by the ops car is Tower's to fit between arrivals: it isn't a closure)
const rwyShut = rw => rwyBlocked(rw);
// the bottom of the stack: the approach altitude once it is near the fix where it waits (so it starts the approach
// from the right height), its arrival altitude while still far out
function stackBase(ac){
  const low = holdBase(ac);
  return dist(ac.x, ac.y, ...holdFixP(ac)) < 22 ? low : Math.max(APT.inboundAlt ? APT.inboundAlt(ac.gate) : 7000, low);
}
// the others waiting at the same fix, or at one close by (New York's fixes are a few miles apart)
// (only those in the stack: holding, or given a level there to hold at. The others on their way in are kept apart by
// their routes, the look-ahead and the arrival manager's slots, not by a level each)
const stackPeersAman = ac => { const fix = holdFixOf(ac), P = holdFixP(ac); return S.acs.filter(o => o !== ac && o.kind === 'ARR' && o.airborne && o.state !== 'PRE' && !o.app && !o.handed && (o.mode === 'HOLD' || o.aiSlot != null) && (holdFixOf(o) === fix || dist(...holdFixP(o), ...P) < 14)); };
const stackPeersOld = ac => { const fix = holdFixOf(ac), P = holdFixP(ac); return S.acs.filter(o => o !== ac && o.kind === 'ARR' && o.airborne && o.state !== 'PRE' && !o.app && !o.handed && (holdFixOf(o) === fix || dist(...holdFixP(o), ...P) < 14)); };
const stackPeers = ac => AMAN_ON ? stackPeersAman(ac) : stackPeersOld(ac);
const lvlOf = o => o.cleared ?? Math.round(o.alt/100)*100;
function stackLevel(ac, base = stackBase(ac)){
  const used = stackPeers(ac).map(slotOf);
  let lv = base; while (used.some(u => Math.abs(u - lv) < 990) && lv < 24000) lv += 1000;
  return lv;
}
// why an arrival can't be sent in yet: its landing time would be too close to one already on the approach (with a gap
// for a departure when one is due); null when there is room
function spacingFor(ac, F, R){
  const e = eta(ac, F), gap = holdGap(R, depGapS(R));
  for (const o of S.acs) {
    if (o === ac || o.kind !== 'ARR' || !o.airborne || !o.app || o.state === 'MISSED' || o.state === 'DIVERTING' || o.handed || !sameRwy(R, rwyOf(landRw(o)).id)) continue;
    const oe = eta(o), lead = oe <= e ? o : ac, trail = lead === o ? ac : o, need = Math.max(landGapS(lead, trail, R), gap)*relK(lead, trail, ac, e);
    if (Math.abs(oe - e) < need) return `spacing behind ${o.cs}${gap > landGapS(lead, trail, R) ? ', with a gap for a departure' : ''}`;
  }
  return null;
}
// the one holding lowest below it in the stack it is in (or whose fix it is about to pass over): it leaves first
function stackBelow(ac){
  const inStack = ac.mode === 'HOLD' || ((ac.route || []).includes(holdFixOf(ac)) && dist(ac.x, ac.y, ...holdFixP(ac)) < 25);
  if (!inStack) return null;
  return stackNow(ac).filter(o => o.mode === 'HOLD' && slotOf(o) < Math.min(slotOf(ac), ac.alt) - 500 && !o.emerg).sort((a, b) => slotOf(a) - slotOf(b))[0] || null;
}
// another arrival lower down near it or near the start of its approach, not yet cleared: it would descend through it
function waitsUnder(ac){
  const F = FINAL[landRw(ac)]; if (!F) return null;
  const ep = F.entry && WP[F.entry] ? WP[F.entry].p : F.pts[0];
  return S.acs.find(o => o !== ac && o.kind === 'ARR' && o.airborne && !o.app && o.state !== 'PRE' && !o.handed && o.alt < ac.alt - 400 && (dist(o.x, o.y, ac.x, ac.y) < 10 || dist(o.x, o.y, ...ep) < 8)) || null;
}
const waitsFor = ac => ac.emerg ? null : stackBelow(ac) || waitsUnder(ac);
// the spacing a release is judged on: a little under the minimum when the one sent in is behind and still a long way
// out (Approach then trims its speed to fit it in exactly, as the estimates are never perfect, and a gap left open
// is lost for good), the minimum and a little over otherwise
const relK = (lead, trail, ac, e) => (trail === ac ? e : trail.mode === 'FINAL' ? 0 : eta(trail)) > 360 ? 0.85 : 1.05;
// a landing order set by hand on the arrival manager display (aman.js: a flight dragged above another): its key in the
// order, in place of when it joined the hold or when it is due (unset, the order is the planner's own)
const amOrdK = (o, e) => o.amSeq ?? (o.aiQ != null ? o.aiQ : 1e12 + S.t + e);
function planLandings(list){
  const plan = new Map(), byR = {};
  for (const ac of list) {
    const F = FINAL[landRw(ac)];
    if (!F || ac.emerg || ac.state === 'DIVERTING' || (ac.state === 'MISSED' && S.t - (ac.gaT || 0) < 75) || waitsFor(ac)) continue;
    const R = rwyOf(landRw(ac)); (byR[R.id] ||= { R, c: [] }).c.push([ac, eta(ac, F)]);
  }
  for (const id in byR) {
    const { R, c } = byR[id], gap = holdGap(R, depGapS(R));
    const taken = S.acs.filter(o => o.kind === 'ARR' && o.airborne && o.app && o.state !== 'MISSED' && o.state !== 'DIVERTING' && !o.handed && sameRwy(R, rwyOf(landRw(o)).id)).map(o => ({ t: eta(o), ac: o }));
    // while there are holds to empty, one still on its way in from further out than the stacks waits its turn (it
    // would take a slot a long way ahead and close in on those released after it)
    const far = Math.max(-1, ...c.filter(([a]) => a.mode === 'HOLD').map(([, e]) => e));
    c.sort((a, b) => a[0].amSeq != null || b[0].amSeq != null ? amOrdK(a[0], a[1]) - amOrdK(b[0], b[1]) : (a[0].aiQ ?? 1e12) - (b[0].aiQ ?? 1e12) || a[1] - b[1]);
    for (const [a, e] of c) if (far >= 0 && a.mode !== 'HOLD' && e > far + 60) plan.set(a, { wait: e - far, n: c.length, after: null });
    for (const [ac, e] of c) {
      if (plan.has(ac)) continue;
      const need = (a, b) => Math.max(landGapS(a, b, R), gap)*relK(a, b, ac, e);
      const fits = t => taken.every(s => s.t <= t ? t - s.t >= need(s.ac, ac) - 0.5 : s.t - t >= need(ac, s.ac) - 0.5);
      const t = [e, ...taken.map(s => s.t + need(s.ac, ac)), Math.max(e, ...taken.map(s => s.t + need(s.ac, ac)))].filter(t => t >= e).sort((a, b) => a - b).find(fits);
      const ahead = taken.filter(s => s.t <= t).sort((a, b) => b.t - a.t);
      taken.push({ t, ac }); plan.set(ac, { wait: t - e, n: ahead.length + 1, after: ahead[0] && ahead[0].ac });
    }
  }
  return plan;
}
// the landing order on each runway, for the selected-flight panel: every arrival from the moment it shows on the
// scope (far out, not yet on frequency) to touchdown. Those cleared for the approach in the order they will land;
// the rest after them in the slots they can reach, holds in the order they were joined, the others by when they are
// due (the same plan AI Approach works to). Worked out at most once a second
function landOrder(ac){
  if (!ac || ac.kind !== 'ARR' || !ac.airborne || ac.state === 'DIVERTING' || ac.handed) return null;
  if (!S.landOrd || S.landOrd.t !== Math.floor(S.t) || S.landOrd.n !== S.acs.length) {
    const ord = new Map(), byR = {};
    for (const o of S.acs) {
      if (o.kind !== 'ARR' || !o.airborne || o.state === 'DIVERTING' || o.handed) continue;
      if (o.mode === 'HOLD' && o.aiQ == null) o.aiQ = S.t;   // (held by you as well: the holds go in turn)
      const rw = landRw(o), F = o.app ? finOf(o) : FINAL[rw]; if (!F) continue;
      const R = rwyOf(rw); let e; try { e = eta(o, F); } catch (er) { continue; } if (!isFinite(e)) continue;
      // not yet on an approach: its place in the order follows its time, but only a real change in that time (more than
      // a minute and a half) moves it, so the order doesn't reshuffle every second as estimates wobble on a turn or in a hold
      if (!o.app || o.state === 'MISSED') { if (o.ordE == null || Math.abs(S.t + e - o.ordE) > 90) o.ordE = S.t + e; e = Math.max(0, o.ordE - S.t); }
      (byR[R.id] ||= []).push({ o, rw, e, fixed: !!o.app && o.state !== 'MISSED' });
    }
    for (const id in byR) {
      const L = byR[id], R = rwyById(id), taken = L.filter(x => x.fixed).map(x => ({ t: x.e, x }));
      const rest = L.filter(x => !x.fixed).sort((a, b) => a.o.amSeq != null || b.o.amSeq != null ? amOrdK(a.o, a.e) - amOrdK(b.o, b.e) : (a.o.aiQ ?? 1e12) - (b.o.aiQ ?? 1e12) || a.e - b.e);
      for (const x of rest) {
        const need = (a, b) => landGapS(a, b, R);
        const fits = t => taken.every(s => s.t <= t ? t - s.t >= need(s.x.o, x.o) - 0.5 : s.t - t >= need(x.o, s.x.o) - 0.5);
        const t = [x.e, ...taken.map(s => s.t + need(s.x.o, x.o)), Math.max(x.e, ...taken.map(s => s.t + need(s.x.o, x.o)))].filter(t => t >= x.e).sort((a, b) => a - b).find(fits);
        taken.push({ t: t ?? x.e, x });
      }
      taken.sort((a, b) => a.t - b.t).forEach((s, i) => ord.set(s.x.o, { rw: s.x.rw, n: i + 1, after: i ? taken[i - 1].x.o : null, t: s.t, e: s.x.e, afterT: i ? taken[i - 1].t : null }));
    }
    S.landOrd = { t: Math.floor(S.t), n: S.acs.length, ord };
  }
  return S.landOrd.ord.get(ac) || null;
}
// ── directs: a shortcut to a fix further along the route, when the airspace allows it. Never through high ground (or
// below a minimum vectoring altitude), a restricted area, a hold in use or another runway's final at its levels, never
// towards anyone in the next three minutes; an arrival only where it keeps its place in the landing order (still the
// full gap behind the one ahead) and can get down in the shorter distance
const segNM = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx*dx + dy*dy || 1e-9, u = Math.max(0, Math.min(1, ((p[0] - a[0])*dx + (p[1] - a[1])*dy)/L)); return Math.hypot(p[0] - a[0] - dx*u, p[1] - a[1] - dy*u); };
const segsCross = (a, b, c, d) => { const o = (p, q, r) => Math.sign((q[0] - p[0])*(r[1] - p[1]) - (q[1] - p[1])*(r[0] - p[0])); return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b); };
// where a flight will be t seconds on, flying its route (then straight on), or straight ahead off one
function alongRt(a, rt, t){
  let p = [a.x, a.y], m = (a.gs || a.ias || 0)/3600*t, h = (a.trk ?? a.hdg)*D2R;
  for (const id of rt) { const w = WP[id]; if (!w) continue; const d = dist(...p, ...w.p); if (d >= m) { const b = brg(...p, ...w.p)*D2R; return [p[0] + Math.sin(b)*m, p[1] + Math.cos(b)*m]; } h = brg(...p, ...w.p)*D2R; m -= d; p = w.p; }
  return [p[0] + Math.sin(h)*m, p[1] + Math.cos(h)*m];
}
function dctClear(ac, rt, lo, hi){
  const q = WP[rt[0]].p, p = [ac.x, ac.y], at = f => [p[0] + (q[0] - p[0])*f, p[1] + (q[1] - p[1])*f];
  const T = APT.terrain, Rz = APT.restricted;
  for (let f = 0; f <= 1.0001; f += 0.04) { const [x, y] = at(f);
    if (T && (T.check ? T.check({ ...ac, x, y, alt: lo, mode: 'HDG', onSid: false, state: 'VECTORS' }) : T.poly && T.poly.length && lo < T.min + 1000 && inPoly([x, y], T.poly))) return false;
    if (Rz && lo < Rz.top && inPoly([x, y], Rz.poly)) return false; }
  const others = airNow().filter(o => o !== ac);
  // a hold in use at its levels
  if (others.some(o => o.mode === 'HOLD' && o.hold && o.hold.c && segNM(o.hold.c, p, q) < 7 && o.alt > lo - 1000 && o.alt < hi + 1000)) return false;
  // across a final in use (not its own), down where arrivals join it
  const mine = ac.kind === 'ARR' ? landRw(ac) : null, finals = new Set(S.acs.filter(o => o.kind === 'ARR' && o.airborne).map(o => landRw(o)));
  for (const rw of finals) { const F = FINAL[rw]; if (rw === mine || !F || !F.pts || lo > (F.alt || APT.appAlt || 3000) + 1500) continue;
    for (let i = 1; i < F.pts.length; i++) if (segsCross(p, q, F.pts[i - 1], F.pts[i])) return false; }
  // towards anyone (5 NM, and within 1,000 ft of anywhere between their level and the one they are cleared to) until a
  // minute past the end of its route: it on its new way, the others on theirs
  const rate = (hi > ac.alt + 100 ? Math.max(1500, ac.perf.climb || 2000) : -2000)/60, tgt = hi > ac.alt + 100 ? hi : lo;
  let L = 0; for (let i = 0, pr = p; i < rt.length; i++) { L += dist(...pr, ...WP[rt[i]].p); pr = WP[rt[i]].p; }
  const Tend = Math.min(900, L/Math.max(0.03, (ac.gs || ac.ias)/3600) + 60);
  for (let t = 0; t <= Tend; t += 10) {
    const [x, y] = alongRt(ac, rt, t), z = rate > 0 ? Math.min(tgt, ac.alt + rate*t) : Math.max(tgt, ac.alt + rate*t);
    for (const o of others) { const [x2, y2] = alongRt(o, o.mode === 'NAV' ? o.route || [] : [], t), lo2 = Math.min(o.alt, o.tgtAlt ?? o.alt), hi2 = Math.max(o.alt, o.tgtAlt ?? o.alt); if (Math.hypot(x - x2, y - y2) < 5 && z > lo2 - 1000 && z < hi2 + 1000) return false; }
  }
  return true;
}
function aiDirect(ac, seat){
  if (!ac.airborne || ac.handed || ac.need || ac.mode !== 'NAV' || ac.appId && finOf(ac).rnp || ac.aiLev || ['MISSED', 'DIVERTING', 'PRE'].includes(ac.state)) return false;
  const rt = ac.route || []; if (rt.length < 2 || S.t < (ac.aiDctT || 0) || S.t < (ac.aiNext || 0)) return false;
  ac.aiDctT = S.t + 10;   // looked at again every ten seconds
  const arr = ac.kind === 'ARR', F = arr ? (ac.app ? finOf(ac) : FINAL[landRw(ac)]) : null;
  if (arr && !F) return false;
  // a departure: once well up and clear of the field's own climb-out
  if (!arr && (!APT.depClear(ac) || ac.alt < Math.min(ELEV + 4000, sidTop(ac) - 300) || ac.alt < ELEV + 2500)) return false;
  // an arrival: not delayed (one that will have to wait gains nothing), and how far it may go: as far as the start of
  // the approach once cleared for it, else no further than its hold
  let last = rt.length - 1, O = null;
  // (an emergency is number one: the shortest way in whenever the airspace allows)
  if (arr && !ac.emerg) { O = landOrder(ac); if (!O || O.t - O.e > 20) return false; }
  if (arr && !ac.app) { const hi = rt.indexOf(holdFixOf(ac)); last = hi >= 0 ? hi : rt.length - 2; }
  const along = [0]; for (let i = 0, pr = [ac.x, ac.y]; i < rt.length; i++) { along.push(along[i] + dist(...pr, ...WP[rt[i]].p)); pr = WP[rt[i]].p; }
  for (let i = last; i >= 1; i--) {
    const id = rt[i], w = WP[id]; if (!w || w.hide) continue;
    const d = dist(ac.x, ac.y, ...w.p), save = along[i + 1] - d; if (save < 2) continue;
    // a turn at the fix it can fly: onto the next leg, or on to the final
    const nx = i < rt.length - 1 ? WP[rt[i + 1]].p : arr && ac.app ? F.pts[F.pts.length - 1] : null;
    if (nx && Math.abs(angDiff(brg(ac.x, ac.y, ...w.p), brg(...w.p, ...nx))) > (arr && i === rt.length - 1 ? 45 : 90)) continue;
    let lo = ac.alt, hi = ac.tgtAlt ?? ac.alt;
    if (arr) {
      // down in time: to the approach altitude at its start, or to the bottom of the stack at the hold
      const down = ac.app ? (APT.arrAlt && APT.arrAlt[id]) ?? (F.alt || APT.appAlt || 3000) : stackBase(ac);
      if (ac.alt - down > d*290) continue;
      lo = Math.min(lo, down, hi); hi = Math.max(ac.alt, hi);
      // still the full gap (and a little more) behind the one it lands after, a departure's gap included, and with
      // nobody ahead, still time for a departure waiting for the runway to go first
      const keep = ac.route; ac.route = rt.slice(i); let e; try { e = eta(ac, F); } catch (er) { e = NaN; } ac.route = keep;
      if (!isFinite(e)) continue;
      if (O) {
        const R = rwyOf(O.rw), dg = holdGap(R, depGapS(R));
        if (O.after && e < O.afterT + Math.max(landGapS(O.after, ac, R), dg)*1.15 + 15) continue;
        if (!O.after && S.acs.some(o => o.kind === 'DEP' && o.ground && ['HOLDPT', 'LINEUP', 'LINEDUP'].includes(o.state) && sameRwy(R, rwyOf(depRw(o)).id) && e < clearS(o) + 60)) continue;
      }
    } else { lo = Math.min(lo, hi); hi = Math.max(ac.alt, hi); }
    if (!dctClear(ac, rt.slice(i), lo, hi)) continue;
    if (aiDo(seat, ac, 'DCT ' + id)) { ac.aiWhy = `direct ${id}, ${Math.round(save)} NM shorter`; ac.aiDct = (ac.aiDct || 0) + save; return true; }
    return false;
  }
  return false;
}
// ── the arrival manager (AMAN): every arrival the AI Approach works has a landing slot on its runway, worked out from
// the runway's real capacity (the wake or radar spacing and the runway occupancy, slower in poor weather, and a gap for a
// departure in mixed mode), in a fixed order: first come, first served by the earliest time each could land, the holds
// emptying bottom first. The delay is taken up early and where it is cheapest: a point merge arc is flown until a
// direct to the merge point lands it in its slot, a small delay is taken off with speed, a large one in the hold, which
// it leaves at its slot time less the time to fly in from there. Releases go strictly in slot order, and an approach is
// never cleared that would land well before its slot (it would close up on the one ahead)
// the airports it runs at: those where seeded all-AI runs showed it landing more and losing separation less than the
// sequencing before it (tools/bench.cjs); elsewhere that sequencing is kept (aiSequenceOld) until it is tuned there
const AMAN_ON = typeof AIRPORT !== 'undefined' && ['LPPT', 'ENBR', 'EIDW', 'EGLL', 'EGKK', 'LEMD', 'LPMA', 'LOWI', 'YSSY', 'EGPH', 'EHAM', 'LFPG', 'LTFM', 'YMML', 'YBBN', 'ZBAA'].includes(AIRPORT);
const AMAN_HORIZON = 1200;   // seconds to touchdown: further out an arrival has a slot, but its approach clearance waits
// the arc fixes of a point merge (Dublin): where APT.aiFloor holds an arrival at the arc's level
const arcFix = id => !!APT.aiFloor && APT.aiFloor({ kind: 'ARR', route: [id] }) > 0;
// the ways in an arrival could be given now, with how long each takes to touchdown, shortest first: its route as it
// is, and on a point merge arc a direct off it to the merge point (still on its way to the arc: the merge point once it
// is on the arc, the earliest it could land; later: true)
function amanWays(ac, F){
  const rt = ac.route || [], now = eta(ac, F), ways = [{ rt: null, t: now }];
  if (!APT.aiFloor || (ac.mode !== 'NAV' && ac.mode !== 'HOLD') || ac.app || ac.state === 'MISSED' || !rt.length) return ways;
  const arc = rt.map(arcFix), first = arc.indexOf(true); if (first < 0) return ways;
  let m = first; while (m < rt.length && arc[m]) m++;   // the merge point: the first fix after the arc
  if (m >= rt.length) return ways;
  // on the arc (flying along it): off it now. Still on its way to it, or held at its first fix: to the arc's first
  // fix, then off it there
  const on = first === 0 && ac.mode === 'NAV', r = on ? rt.slice(m) : [...rt.slice(0, first + 1), ...rt.slice(m)], keep = ac.route;
  ac.route = r; let t; try { t = eta(ac, F); } catch (e) { t = NaN; } ac.route = keep;
  return isFinite(t) && t < now - 5 ? [{ rt: on ? r : null, fix: rt[m], t, later: !on }, ...ways] : ways;
}
let AMAN = { t: -1, m: new Map(), line: {} };
// the estimates are never exact (the turn out of the hold, the slow-down at the merge point, the spacing on final):
// how long flights really took from their approach clearance to touchdown against what was worked out, learned from
// the landings so far, and the times to touchdown scaled by it
const amanK = () => S.amK || 1;
// the slots are planned a little wider than the minimum (a twentieth, and five seconds): the spacing closes up on the final
// as those ahead slow to their approach speed, and a go-around costs far more than the few seconds kept in hand
const amanGap = (lead, trail, R) => landGapS(lead, trail, R) + 5;
function amanPlan(list){
  if (AMAN.t === S.t) return AMAN.m;
  const m = new Map(), line = {}, byR = {};
  for (const ac of list) {
    const F = FINAL[landRw(ac)]; if (!F || ac.state === 'DIVERTING') continue;
    const R = rwyOf(landRw(ac)); let W; try { W = amanWays(ac, F).map(w => ({ ...w, t: w.t*amanK() })); } catch (e) { continue; }
    const tMin = W[0].t, tNow = W[W.length - 1].t; if (!isFinite(tMin) || !isFinite(tNow)) continue;
    // its place in the order: when it could land, fixed when first seen (a go-around is fitted in again as it comes
    // round); one still far out whose time has moved a lot is put where it now belongs
    if (ac.amKey == null || ac.amGa !== (ac.gaCount || 0)) { ac.amKey = S.t + tMin; ac.amGa = ac.gaCount || 0; }
    else if (ac.mode !== 'HOLD' && tMin > AMAN_HORIZON && Math.abs(S.t + tMin - ac.amKey) > 180) ac.amKey = S.t + tMin;
    (byR[R.id] ||= { R, c: [] }).c.push({ ac, W, tMin, tNow, F });
  }
  for (const id in byR) {
    const { R, c } = byR[id];
    // the holds empty from the bottom: those in one hold take its turns in the order of their levels
    // (and no one goes ahead of the time it can really land: one held far out whose turn has come is fitted in where it
    // can get to, not ahead of those already close in, which would leave the runway empty while it flies in)
    for (const x of c) x.k = x.ac.amSeq ?? Math.max(x.ac.amKey, S.t + x.tMin);
    const byFix = {};
    for (const x of c) if (x.ac.mode === 'HOLD' && x.ac.hold && !x.ac.emerg && x.ac.amSeq == null) (byFix[x.ac.hold.name] ||= []).push(x);
    for (const f in byFix) { const H = byFix[f], keys = H.map(x => x.k).sort((a, b) => a - b); H.sort((a, b) => slotOf(a.ac) - slotOf(b.ac) || a.k - b.k).forEach((x, i) => { x.k = keys[i]; }); }
    c.sort((a, b) => (b.ac.emerg ? 1 : 0) - (a.ac.emerg ? 1 : 0) || a.k - b.k);
    // those already cleared keep the times they are flying to
    const T = S.acs.filter(o => o.kind === 'ARR' && o.airborne && o.app && o.state !== 'MISSED' && o.state !== 'DIVERTING' && !o.handed && sameRwy(R, rwyOf(landRw(o)).id))
      .map(o => { let t; try { t = S.t + eta(o)*amanK(); } catch (e) { t = S.t; } return { ac: o, t, fixed: true }; }).sort((a, b) => a.t - b.t);
    const dg = depGapS(R), held = c.filter(x => x.ac.mode === 'HOLD').length;
    // departures queueing at the holding points: they get every other slot, not every third, so the queue (and the aprons behind it) clears
    const qd = S.acs.filter(o => o.kind === 'DEP' && o.ground && o.state === 'HOLDPT' && sameRwy(R, rwyOf(depRw(o)).id)).length;
    let run = (S.aiRun || {})[R.id] || 0, last = null, n = 0;
    for (const x of c) {
      const ac = x.ac;
      // a departure's gap ahead of this one (mixed mode): as holdGap gives them, every landing while the holds are quiet,
      // every second or third while they are busy
      const mk = typeof mixOf === 'function' && mixOf(R), dep = dg > 0 && (mk ? mk === 'alt' : (held < 2 || run >= (qd >= 3 ? 1 : held >= 4 ? 3 : 2)));   // (a mixed-mode spacing: mixmode.js)
      const before = s => Math.max(amanGap(s.ac, ac, R), dep ? dg : 0);
      let t0 = S.t + x.tMin;
      if (last) t0 = Math.max(t0, last.t + before(last));
      // fitted in among those already cleared: a full gap either side of it
      const fits = t => T.every(s => s.t <= t ? t - s.t >= before(s) - 0.5 : s.t - t >= amanGap(ac, s.ac, R) - 0.5);
      const opts = [t0, ...T.map(s => s.t + before(s))].filter(t => t >= t0).sort((a, b) => a - b);
      const sta = ac.emerg ? S.t + x.tMin : opts.find(fits) ?? t0;
      const ahead = T.filter(s => s.t <= sta).sort((a, b) => b.t - a.t)[0];
      const e = { ac, t: sta, k: x.k, fixed: false, W: x.W, tMin: x.tMin, tNow: x.tNow, first: n === 0, dep, after: ahead ? ahead.ac : null, afterT: ahead ? ahead.t : null };
      m.set(ac, e); T.push(e); T.sort((a, b) => a.t - b.t); last = e; n++;
      if (dep) run = 0; else if (dg > 0) run++;
    }
    line[id] = T;
  }
  AMAN = { t: S.t, m, line };
  return m;
}
// how much a flight cleared now can still lose on the way in by slowing down (to 160 kt or its approach speed and a
// bit, until the slow-down to the approach speed at 4 NM): the slot can be met that much early
function amanAbsorb(ac, F){
  const togo = estToGo(ac, F), slow = Math.max(160, (ac.perf.vapp || 135) + 15), v0 = ac.spdAssigned && ac.tgtSpd ? ac.tgtSpd : 220;
  return v0 > slow ? Math.max(0, togo - 4)*3600*(1/slow - 1/v0) : 0;
}
function aiSequence(list){
  if (!AMAN_ON) return aiSequenceOld(list);
  for (const ac of list) if (ac.mode === 'HOLD' && ac.aiQ == null) ac.aiQ = S.t;
  const plan = amanPlan(list);
  list.sort((a, b) => ((plan.get(a) || {}).t ?? 1e12) - ((plan.get(b) || {}).t ?? 1e12));
  for (const ac of list) {
    const rw = landRw(ac), F = FINAL[rw], R = rwyOf(rw), n = ac.need || '', P = plan.get(ac);
    if (S.t < (ac.aiNext || 0) || !F) continue;
    // a shortcut while it is not delayed (the plan has it landing in its slot flying the shortest way)
    if (P && !ac.emerg && P.t - (S.t + P.tMin) <= 20 && aiDirect(ac, 'APP')) continue;
    if (ac.state === 'MISSED' && S.t - (ac.gaT || 0) < 75) { ac.aiWhy = 'climbing out after the go-around'; continue; }
    const M = mayAfter(ac), shut = rwyShut(rw) || (M && !M.p ? mayWhy(M) : null);
    let ok = !shut, way = null, lose = false;
    ac.aiWhy = shut ? (M && !M.p ? `holding: ${shut}` : `holding, runway closed (${shut})`) : '';
    if (ok && !ac.emerg && P) {
      // the shortest way in that does not land it before its slot (less what it can lose with speed once cleared)
      const tol = Math.min(120, 0.7*amanAbsorb(ac, F)), due = P.t - S.t - tol;
      way = P.W.find(w => w.t >= due) || null;
      // flying the whole of its route (and the arc) still lands it early: it has to lose time in a hold
      lose = P.tNow < due - 20;
      if (!P.first) { ok = false; ac.aiWhy = P.after ? `number ${(AMAN.line[R.id] || []).indexOf(P) + 1}, after ${P.after.cs}` : 'in sequence'; }
      else if (!way) { ok = false; ac.aiWhy = `delayed for its slot at ${zt(P.t).slice(0, 5)}`; }
      else if (way.later) { ok = false; ac.aiWhy = `turning in off the arc for its slot at ${zt(P.t).slice(0, 5)}`; }
      else if (way.t > AMAN_HORIZON && ac.mode !== 'HOLD') { ok = false; ac.aiWhy = 'in sequence, still a long way out'; }
      // a delay it can't make up on the way in: taken off with speed while it is still well out, rather than all in the hold
      const D = P.t - (S.t + P.tNow);
      if (!ok && ac.mode !== 'HOLD' && ac.state !== 'MISSED' && D > 30 && ac.ias > 195 && estToGo(ac, F) > 15) {
        const v = estToGo(ac, F) > 25 && D < 120 ? 210 : 180;
        if ((!ac.spdAssigned || ac.tgtSpd > v) && aiDue(ac, 'spd' + v, 3, 8)) aiDo('APP', ac, 'S' + v);
      }
    }
    // others waiting lower down near its way in: they go first (it would descend through them)
    // anyone holding below in the stack it is in (or whose fix it is about to pass over) goes first
    if (ok && !ac.emerg) { const below = stackBelow(ac);
      if (below) { ok = false; ac.aiWhy = `${below.cs} below leaves the hold first`; } }
    if (ok && !ac.emerg) { const under = waitsUnder(ac);
      if (under) { ok = false; ac.aiWhy = `waiting for ${under.cs} below to go first`; } }
    // a departure passing under the hold (Heathrow's Detling departures under BIG): it leaves the hold all the same,
    // but stays at its level until the departure is past (the look-ahead then lets it down)
    // (a hold over the field, Bristol's BRI: the departures climb out right under it, so it waits for them instead)
    let keep = ok && !ac.emerg && ac.mode === 'HOLD' ? depUnder(ac) : null;
    if (keep && ac.hold && Math.hypot(...ac.hold.c) < 10) { ok = false; ac.aiWhy = `waiting for ${keep.cs} to pass below`; keep = null; }
    // too high to start the approach from here: down to the approach altitude first
    const togoWay = () => { if (!way || !way.rt) return estToGo(ac, F); const k = ac.route; ac.route = way.rt; const d = estToGo(ac, F); ac.route = k; return d; };
    const high = ok && !ac.emerg && ac.alt > ELEV + togoWay()*290 + 1000;
    if (high) ac.aiWhy = 'descending before the approach';
    // the descent on the approach would meet someone not on it (a departure climbing out, a flight in the hold), or
    // would while it is still at its level (the profile can keep it up there a while)
    if (ok && !high && !ac.emerg) { const clash = airNow().find(o => o !== ac && !(o.app && o.kind === 'ARR') && (conflictWith(ac, o, keep ? lvlOf(ac) : (F.alt || APT.appAlt || 3000)) >= 0 || conflictWith(ac, o, lvlOf(ac)) >= 0));
      if (clash) { ok = false; ac.aiWhy = `waiting for ${clash.cs} to pass`; } }
    // the way in off a point merge arc: a direct to the merge point, if the airspace allows (else on along the arc)
    if (ok && !high && way && way.rt && !dctClear(ac, way.rt, Math.min(ac.alt, F.alt || APT.appAlt || 3000), ac.alt)) { ok = false; ac.aiWhy = `turning in to ${way.fix} when clear`; }
    // the one next to go is stuck (traffic, a level it can't leave yet): after a minute the one behind may go ahead of it
    if (P && P.first && !ok && !shut && !ac.emerg && way && !way.later && ac.mode === 'HOLD') {
      ac.amStuck ??= S.t;
      if (S.t - ac.amStuck > 60) { const nx = [...plan.values()].filter(e => e.ac !== ac && !e.fixed && sameRwy(R, rwyOf(landRw(e.ac)).id)).sort((a, b) => a.t - b.t)[0]; if (nx) { ac.amKey = nx.ac.amKey + 1; if (ac.amSeq != null) ac.amSeq = (nx.ac.amSeq ?? nx.k) + 1; ac.amStuck = null; AMAN.t = -1; } }
    } else ac.amStuck = null;
    if (ok && !high && !ac.aiLev && aiDue(ac, 'app' + (ac.gaCount || 0), 3, 7)) { const lv = keep ? Math.round(lvlOf(ac)/100) : 0;
      const cmd = (way && way.rt ? `DCT ${way.fix} ` : '') + (keep ? `APP A${lv}` : 'APP');
      if (aiDo('APP', ac, cmd)) { ac.amRel = { t: S.t, sta: P ? P.t : null, e: way ? way.t/amanK() : null }; ac.aiWhy = way && way.rt ? `turned in to ${way.fix} for its slot` : ''; ac.aiSlot = null; if (keep) { ac.aiLev = { t: S.t, o: keep.cs }; ac.aiWhy = `level above ${keep.cs}`; } if (P && depGapS(R) > 0) { const r = (S.aiRun ||= {}); r[R.id] = P.dep ? 0 : (r[R.id] || 0) + 1; } AMAN.t = -1; continue; } }
    // waiting: into the published hold, joined as it reaches the fix (or straight there after a go-around or once past it).
    // A hold before the end of its route (Dublin's ahead of the point merge arcs) only for a delay the rest of the route
    // can't take up; the one at the end of it whenever it is not cleared yet
    const hf = holdFixFor(ac), W = hf && WP[hf], rt = ac.route || [];
    const endHold = !!hf && (rt.indexOf(hf) === rt.length - 1 || hf === F.entry || rt.indexOf(hf) < 0);
    const mustHold = !ok && (!P || lose || shut || endHold || ac.emerg);
    if (!(ok && !high) && mustHold && !ac.emerg && ac.state !== 'DIVERTING' && !(ac.state === 'MISSED' && S.t - (ac.gaT || 0) < 75)) {
      if (W && !(ac.mode === 'HOLD' && ac.hold && ac.hold.name === hf)) {
        const onRt = ac.mode === 'NAV' && rt.includes(hf), near = dist(ac.x, ac.y, ...W.p) < 8;
        if ((onRt ? rt[0] === hf && near : !ok) && aiDue(ac, 'hold' + hf, 2, 5)) { aiDo('APP', ac, holdCmd(ac, hf)); ac.aiWhy = ac.aiWhy || 'holding'; }
      }
    }
    // held before the end of its route: on its way again (the bottom of the stack) as soon as the rest of the route can
    // take up what is left of its delay, so the arc ahead has flights on it to turn in early or late as the slots move
    if (P && !ok && !shut && !ac.emerg && ac.mode === 'HOLD' && ac.hold && !endHold && rt.length && rt.includes(ac.hold.name) && !stackBelow(ac) && !lose && aiDue(ac, 'onarc' + Math.round(P.t/60), 2, 5)) {
      const id = rt[0]; ac.aiSlot = null; if (aiDo('APP', ac, `DCT ${id}`)) { ac.aiWhy = `on its way again for its slot at ${zt(P.t).slice(0, 5)}`; continue; }
    }
    // not yet: answer the call and keep it 1,000 ft clear of the others waiting at the same fix
    if (ac.aiLev || (ac.state === 'MISSED' && !n)) continue;
    const cur = lvlOf(ac), d = estToGo(ac, F), peers = stackPeers(ac), free = L => !peers.some(o => Math.abs(slotOf(o) - L) < 990);
    if (n === 'Initial call' || n === 'Missed approach' || n === 'Back on frequency') { if (aiDue(ac, n, 3, 7)) { const tg = Math.round((ac.tgtAlt ?? cur)/1000)*1000, want = n === 'Initial call' && tg < cur - 50 && free(tg) ? tg : free(cur) && (n !== 'Initial call' || cur >= stackBase(ac)) ? cur : stackLevel(ac); aiDo('APP', ac, `A${Math.round((safeLevel(ac, [want, want + 1000, want + 2000, Math.ceil(ac.alt/1000)*1000]) ?? cur)/100)}`); } continue; }
    if (S.t - (ac.aiStack || 0) < 20) continue;
    // heading for a stack and within 40 NM of it: given its level there now, while it has room to climb or descend to it
    // (a point merge arc ahead, Dublin's: the arc's level is kept until the arrival is sent off it, APT.aiFloor)
    const floor = APT.aiFloor ? APT.aiFloor(ac) : 0;
    const willHold = !P || lose || endHold;
    if (floor && ac.mode !== 'HOLD' && !(ac.aiSlot != null && willHold)) {
      if (cur < floor - 50 || (ac.tgtAlt ?? cur) < floor - 50) { if (aiDue(ac, 'arc', 3, 7)) { ac.aiStack = S.t; ac.aiSlot = null; aiDo('APP', ac, `A${Math.round(floor/100)}`); } }
      else if ((ac.tgtAlt ?? cur) > floor + 50 && !(lose && rt.includes(hf) && !endHold)) { const lv = safeLevel(ac, [floor, floor + 1000, floor + 2000].filter(L => L < (ac.tgtAlt ?? cur) - 50)); if (lv != null && aiDue(ac, 'arcd' + lv, 3, 7)) { ac.aiStack = S.t; ac.aiSlot = null; aiDo('APP', ac, `A${Math.round(lv/100)}`); } }
      if (!(lose && rt.includes(hf) && !endHold)) continue;
    }
    if (ac.mode !== 'HOLD' && ac.aiSlot == null && ac.state !== 'MISSED' && willHold && (ac.route || []).includes(holdFixOf(ac)) && dist(ac.x, ac.y, ...holdFixP(ac)) < (stackNow(ac).some(o => o.mode === 'HOLD') ? 70 : 40)) {
      const lv = joinLevel(ac); ac.aiSlot = lv; ac.aiStack = S.t; if (Math.abs((ac.tgtAlt ?? ac.alt) - lv) >= 100) aiDo('APP', ac, `A${Math.round(lv/100)}`); continue; }
    if (ac.mode === 'HOLD' || ac.aiSlot != null) {
      if (ac.aiSlot == null) ac.aiSlot = Math.round(lvlOf(ac)/100)*100;   // holding by itself at the end of its route
      // in the stack: sharing a level (a newcomer it didn't know about) goes back on top; else one level down once it is empty
      const occ = stackNow(ac), mine = ac.aiSlot;
      if (occ.some(o => (o.mode === 'HOLD' || o.aiSlot != null) && Math.abs(slotOf(o) - mine) < 990 && (estToGo(o, FINAL[landRw(o)]) < d || o.cs < ac.cs))) { const lv = joinLevel(ac); ac.aiStack = S.t; ac.aiSlot = lv; aiDo('APP', ac, `A${Math.round(lv/100)}`); continue; }
      // (the stack keeps its own levels: anything else that moved it is put right)
      if (Math.abs((ac.tgtAlt ?? ac.alt) - mine) >= 100) { ac.aiStack = S.t; aiDo('APP', ac, `A${Math.round(mine/100)}`); continue; }
      const L = mine - 1000;
      if (L >= holdBase(ac) - 10 && !occ.some(o => Math.abs(slotOf(o) - L) < 990) && !airNow().some(o => o !== ac && Math.abs(o.alt - L) < 990 && dist(o.x, o.y, ac.x, ac.y) < 8) && !appPathBusy(ac, L) && !S.acs.some(o => o.kind === 'DEP' && o.airborne && (o.tgtAlt ?? o.alt) > L - 990 && o.alt < L + 990 && dist(o.x, o.y, ac.x, ac.y) < 12) && Math.abs(ac.alt - mine) < 200) {
        ac.aiStack = S.t; ac.aiSlot = L; aiDo('APP', ac, `A${Math.round(L/100)}`); }
      continue;
    }
    // on the way in: down towards the stack's base when the levels below are free, never through someone else's
    const base = stackBase(ac), slots = []; for (let L = base; L < cur - 50; L += 1000) slots.push(L);
    let to = cur; for (const L of slots.reverse()) { if (!free(L)) break; to = L; }
    if (to < cur) { const lv = safeLevel(ac, slots.filter(L => L >= to).reverse()); if (lv != null && lv < cur) { ac.aiStack = S.t; aiDo('APP', ac, `A${Math.round(lv/100)}`); } }
  }
}
// main's sequencing, for the airports where the arrival manager has not been shown to do better (AMAN_ON)
function aiSequenceOld(list){
  // soonest first
  list.sort((a, b) => (Math.round(eta(a, FINAL[landRw(a)])/10) - Math.round(eta(b, FINAL[landRw(b)])/10)) || (lvlOf(a) - lvlOf(b)));
  // the landing plan for each runway, like an arrival manager: the slots of those already cleared, then the ones free
  // to go (the bottom of each stack, anyone with nobody under its way in) in the order they joined the holds, so every
  // stack gets its turn, each in the first slot it can reach. One due later fills a gap ahead of them only where it
  // delays none of them. A flight goes when its slot comes up (it would land in it flying the normal speeds)
  for (const ac of list) if (ac.mode === 'HOLD' && ac.aiQ == null) ac.aiQ = S.t;
  const plan = planLandings(list);
  for (const ac of list) {
    const rw = landRw(ac), F = FINAL[rw], R = rwyOf(rw), n = ac.need || '';
    if (S.t < (ac.aiNext || 0) || !F) continue;
    if (aiDirect(ac, 'APP')) continue;   // a shortcut while it is not delayed
    if (ac.state === 'MISSED' && S.t - (ac.gaT || 0) < 75) { ac.aiWhy = 'climbing out after the go-around'; continue; }
    const M = mayAfter(ac), shut = rwyShut(rw) || (M && !M.p ? mayWhy(M) : null);
    let ok = !shut;
    ac.aiWhy = shut ? (M && !M.p ? `holding: ${shut}` : `holding, runway closed (${shut})`) : ok ? '' : 'in sequence behind the others';
    if (ok && !ac.emerg) {
      const dg = depGapS(R), gap = holdGap(R, dg); ac.aiGapRun = dg ? (gap ? 0 : 1) : null;
      const why = spacingFor(ac, F, R);
      if (why) { ok = false; ac.aiWhy = why; }
      // (still a long way out, beyond the holds: its slot is kept for it, but it is cleared once it is closer in)
      else if (plan.has(ac) && (plan.get(ac).wait > 10 || (ac.mode !== 'HOLD' && eta(ac, F) > 900))) { ok = false; const P = plan.get(ac); ac.aiWhy = 'holding until its slot comes up'; }
      // too close behind (or level with) one already on the approach: slow down to open the gap, rather than hold
      if (!ok && ac.mode !== 'HOLD' && ac.state !== 'MISSED' && !ac.spdAssigned && ac.ias > 195 && aiDue(ac, 'spd', 3, 8)) aiDo('APP', ac, estToGo(ac, F) > 25 ? 'S210' : 'S180');
    }
    // others waiting lower down near its way in: they go first (it would descend through them)
    // anyone holding below in the stack it is in (or whose fix it is about to pass over) goes first
    if (ok && !ac.emerg) { const below = stackBelow(ac);
      if (below) { ok = false; ac.aiWhy = `${below.cs} below leaves the hold first`; } }
    if (ok && !ac.emerg) { const under = waitsUnder(ac);
      if (under) { ok = false; ac.aiWhy = `waiting for ${under.cs} below to go first`; } }
    // a departure passing under the hold (Heathrow's Detling departures under BIG): it leaves the hold all the same,
    // but stays at its level until the departure is past (the look-ahead then lets it down)
    // (a hold over the field, Bristol's BRI: the departures climb out right under it, so it waits for them instead)
    let keep = ok && !ac.emerg && ac.mode === 'HOLD' ? depUnder(ac) : null;
    if (keep && ac.hold && Math.hypot(...ac.hold.c) < 10) { ok = false; ac.aiWhy = `waiting for ${keep.cs} to pass below`; keep = null; }
    // too high to start the approach from here: down to the approach altitude first
    const high = ok && !ac.emerg && ac.alt > ELEV + estToGo(ac, F)*290 + 1000;
    if (high) ac.aiWhy = 'descending before the approach';
    // the descent on the approach would meet someone not on it (a departure climbing out, a flight in the hold), or
    // would while it is still at its level (the profile can keep it up there a while)
    if (ok && !high && !ac.emerg) { const clash = airNow().find(o => o !== ac && !(o.app && o.kind === 'ARR') && (conflictWith(ac, o, keep ? lvlOf(ac) : (F.alt || APT.appAlt || 3000)) >= 0 || conflictWith(ac, o, lvlOf(ac)) >= 0));
      if (clash) { ok = false; ac.aiWhy = `waiting for ${clash.cs} to pass`; } }
    if (ok && !high && !ac.aiLev && aiDue(ac, 'app' + (ac.gaCount || 0), 3, 7)) { const lv = keep ? Math.round(lvlOf(ac)/100) : 0; if (aiDo('APP', ac, keep ? `APP A${lv}` : 'APP')) { ac.aiWhy = ''; ac.aiSlot = null; if (keep) { ac.aiLev = { t: S.t, o: keep.cs }; ac.aiWhy = `level above ${keep.cs}`; } if (ac.aiGapRun != null) { const r = (S.aiRun ||= {}); r[R.id] = ac.aiGapRun ? (r[R.id] || 0) + 1 : 0; } continue; } }
    // waiting: into the published hold, joined as it reaches the fix (or straight there after a go-around or once past it)
    if (!(ok && !high) && !ac.emerg && ac.state !== 'DIVERTING' && !(ac.state === 'MISSED' && S.t - (ac.gaT || 0) < 75)) {
      const hf = holdFixFor(ac), W = hf && WP[hf];
      if (W && !(ac.mode === 'HOLD' && ac.hold && ac.hold.name === hf)) {
        const onRt = ac.mode === 'NAV' && (ac.route || []).includes(hf), near = dist(ac.x, ac.y, ...W.p) < 8;
        if ((onRt ? ac.route[0] === hf && near : !ok) && aiDue(ac, 'hold' + hf, 2, 5)) { aiDo('APP', ac, holdCmd(ac, hf)); ac.aiWhy = ac.aiWhy || 'holding'; }
      }
    }
    // not yet: answer the call and keep it 1,000 ft clear of the others waiting at the same fix
    if (ac.aiLev || (ac.state === 'MISSED' && !n)) continue;
    const cur = lvlOf(ac), d = estToGo(ac, F), peers = stackPeers(ac), free = L => !peers.some(o => Math.abs(slotOf(o) - L) < 990);
    if (n === 'Initial call' || n === 'Missed approach' || n === 'Back on frequency') { if (aiDue(ac, n, 3, 7)) { const want = free(cur) && (n !== 'Initial call' || cur >= stackBase(ac)) ? cur : stackLevel(ac); aiDo('APP', ac, `A${Math.round((safeLevel(ac, [want, want + 1000, want + 2000, Math.ceil(ac.alt/1000)*1000]) ?? cur)/100)}`); } continue; }
    if (S.t - (ac.aiStack || 0) < 20) continue;
    // heading for a stack and within 40 NM of it: given its level there now, while it has room to climb or descend to it
    // (a point merge arc ahead, Dublin's: the arc's level is kept until the arrival is sent off it, APT.aiFloor)
    const floor = APT.aiFloor ? APT.aiFloor(ac) : 0;
    if (floor && ac.mode !== 'HOLD') { if (cur < floor - 50 || (ac.tgtAlt ?? cur) < floor - 50) { if (aiDue(ac, 'arc', 3, 7)) { ac.aiStack = S.t; aiDo('APP', ac, `A${Math.round(floor/100)}`); } } continue; }
    if (ac.mode !== 'HOLD' && ac.aiSlot == null && ac.state !== 'MISSED' && (ac.route || []).includes(holdFixOf(ac)) && dist(ac.x, ac.y, ...holdFixP(ac)) < (stackNow(ac).some(o => o.mode === 'HOLD') ? 70 : 40)) {
      const lv = joinLevel(ac); ac.aiSlot = lv; ac.aiStack = S.t; if (Math.abs((ac.tgtAlt ?? ac.alt) - lv) >= 100) aiDo('APP', ac, `A${Math.round(lv/100)}`); continue; }
    if (ac.mode === 'HOLD' || ac.aiSlot != null) {
      if (ac.aiSlot == null) ac.aiSlot = Math.round(lvlOf(ac)/100)*100;   // holding by itself at the end of its route
      // in the stack: sharing a level (a newcomer it didn't know about) goes back on top; else one level down once it is empty
      const occ = stackNow(ac), mine = ac.aiSlot;
      if (occ.some(o => (o.mode === 'HOLD' || o.aiSlot != null) && Math.abs(slotOf(o) - mine) < 990 && (estToGo(o, FINAL[landRw(o)]) < d || o.cs < ac.cs))) { const lv = joinLevel(ac); ac.aiStack = S.t; ac.aiSlot = lv; aiDo('APP', ac, `A${Math.round(lv/100)}`); continue; }
      // (the stack keeps its own levels: anything else that moved it is put right)
      if (Math.abs((ac.tgtAlt ?? ac.alt) - mine) >= 100) { ac.aiStack = S.t; aiDo('APP', ac, `A${Math.round(mine/100)}`); continue; }
      const L = mine - 1000;
      if (L >= holdBase(ac) - 10 && !occ.some(o => Math.abs(slotOf(o) - L) < 990) && !airNow().some(o => o !== ac && Math.abs(o.alt - L) < 990 && dist(o.x, o.y, ac.x, ac.y) < 8) && !appPathBusy(ac, L) && !S.acs.some(o => o.kind === 'DEP' && o.airborne && (o.tgtAlt ?? o.alt) > L - 990 && o.alt < L + 990 && dist(o.x, o.y, ac.x, ac.y) < 12) && Math.abs(ac.alt - mine) < 200) {
        ac.aiStack = S.t; ac.aiSlot = L; aiDo('APP', ac, `A${Math.round(L/100)}`); }
      continue;
    }
    // on the way in: down towards the stack's base when the levels below are free, never through someone else's
    const base = stackBase(ac), slots = []; for (let L = base; L < cur - 50; L += 1000) slots.push(L);
    let to = cur; for (const L of slots.reverse()) { if (!free(L)) break; to = L; }
    if (to < cur) { const lv = safeLevel(ac, slots.filter(L => L >= to).reverse()); if (lv != null && lv < cur) { ac.aiStack = S.t; aiDo('APP', ac, `A${Math.round(lv/100)}`); } }
  }
}
// cleared for a runway that has shut while its parallel is open: cleared for the parallel instead (one already on the
// final is turned on to an intercept for it first). True while that is in hand
function toParallel(ac, seat){
  const M = !ac.app || rwyBlocked(ac.app) ? null : mayAfter(ac);
  if (!ac.app || ac.emerg || ac.state === 'MISSED' || !(rwyBlocked(ac.app) || M)) return false;
  const p = parallelEnd(ac.app), F = p && FINAL[p];
  if (!F || rwyBlocked(p)) return false;
  if (!aiDue(ac, 'par' + p + (ac.gaCount || 0), 2, 5)) return true;
  // only into a gap in the parallel's own stream (and behind the ones already moved over); no gap: held, or sent around
  if (spacingFor(ac, F, rwyOf(p))) return false;
  let cmd = `APP ${p}`;
  if (ac.mode === 'FINAL') {
    // aim at the parallel's centreline 3 NM further on, at no more than 30 degrees to it
    const n = F.pts.length, thr = F.pts[n - 1], crs = brg(...F.pts[n - 2], ...thr), d = Math.max(0, finalDist(ac) - 3);
    const tgt = [thr[0] - Math.sin(crs*D2R)*d, thr[1] - Math.cos(crs*D2R)*d], off = Math.max(-30, Math.min(30, angDiff(crs, brg(ac.x, ac.y, ...tgt))));
    cmd = `H${String(Math.round((crs + off + 360) % 360) || 360).padStart(3, '0')} ${cmd}`;
  }
  ac.aiWhy = M ? `${mayWhy(M)}: on to ${p}` : `runway ${ac.app} closed: on to ${p}`;
  aiDo(seat, ac, cmd);
  return true;
}
function aiApproach(ac){
  const n = ac.need || '';
  if (ac.state === 'DIVERTING') return true;
  if (ac.diverting && n.startsWith('Diverting') && aiDue(ac, n, 3, 7)) { aiDo('APP', ac, 'DCT ' + ac.diverting); return true; }
  if (n === 'Unable approach') return true;   // holding for the weather; the crew will ask to divert
  if (n === 'Request RNP approach' && aiDue(ac, n, 3, 6)) { aiDo('APP', ac, 'APP RNP'); return true; }
  if (ac.app) {
    // the runway has shut: over to the parallel if there is one, else off the approach and into the hold, unless it
    // opens again before it gets there
    if ((ac.mode !== 'FINAL' || finalDist(ac) > 5.5) && toParallel(ac, 'APP')) return true;
    const M = mayAfter(ac), shut = rwyShut(ac.app) || (M ? mayWhy(M) : null);
    if (shut && !ac.emerg && (ac.mode !== 'FINAL' || (M && finalDist(ac) > 8)) && !shutOpenFor(ac) && aiDue(ac, 'shut' + (M ? M.m.cs : ''), 2, 5)) { const hf = holdFixFor(ac); if (hf) { ac.aiWhy = M ? `holding: ${shut}` : `holding, runway closed (${shut})`; aiDo('APP', ac, holdCmd(ac, hf)); return true; } }
    // (APT.seqCare: the runway has changed for the wind and it is still cleared to the old end, not yet on final: into the
    // hold for the new one now, rather than on to a go-around for the tailwind)
    if (APT.seqCare && !ac.emerg && ac.mode !== 'FINAL' && ac.app !== S.rwy && windLimit(ac, ac.app) && aiDue(ac, 'oldrw' + ac.app + S.rwy, 2, 6)) {
      const hf = holdFixFor(ac); if (hf) { ac.aiWhy = `runway ${S.rwy} now in use`; aiDo('APP', ac, holdCmd(ac, hf)); return true; } }
    // keep the gap to the one ahead: slow down while it closes up, back to the hold if it can't be made up
    const L = appLeader(ac), R = rwyOf(landRw(ac)), gap = L ? eta(ac) - eta(L) : 1e9, need = L ? landGapS(L, ac, R) : 0, togo = estToGo(ac, finOf(ac));
    // (APT.seqCare: a PAN is slowed for the last 25 NM as well when it would otherwise catch the one ahead up and go around)
    if (L && (!ac.emerg || (APT.seqCare && ac.emerg.k === 'PAN' && togo < 25))) {
      const slow = AMAN_ON ? Math.max(150, (ac.perf.vapp || 135) + 10) : Math.max(160, (ac.perf.vapp || 135) + 15);
      // (only if slowing right down can't make the gap up before the approach speed at 4 miles)
      const absorb = Math.max(0, togo - 4)*3600*(1/slow - 1/(ac.spdAssigned && ac.tgtSpd ? ac.tgtSpd : 220));
      if (!ac.emerg && gap < need*0.6 && need - gap > absorb && ac.mode !== 'FINAL' && togo > 15 && aiDue(ac, 'rehold', 2, 4)) { const hf = holdFixFor(ac); if (hf) { ac.aiWhy = `too close behind ${L.cs}: back to the hold`; aiDo('APP', ac, holdCmd(ac, hf)); return true; } }
      // just enough to make the gap up before the slow-down to the approach speed at 4 miles (a little at a time,
      // not straight back to the slowest), and back to normal speed once it has more than it needs
      if (gap < need*1.05 && togo > 5 && aiDue(ac, 'slow' + L.cs, 2, 4)) {
        const D = Math.max(1, togo - 4), v0 = ac.spdAssigned && ac.tgtSpd ? ac.tgtSpd : 220, short = need*1.05 - gap;
        const v = [210, 200, 190, 180, 170, 160].filter(v => v >= slow && v < v0 - 5).find(v => D*3600*(1/v - 1/v0) >= short) || slow;
        if (v < v0 - 5) { ac.aiWhy = `slowing behind ${L.cs}`; aiDo('APP', ac, 'S' + v); ac.aiSlowT = S.t; }
      // (not straight after slowing it: the gap opens as it slows, and a controller lets it settle before speeding it up again)
      } else if (ac.spdAssigned && gap > need*1.3 && togo > 6 && S.t - (ac.aiSlowT ?? -1e9) > 120 && aiDue(ac, 'fast' + L.cs, 3, 6)) { ac.aiWhy = ''; aiDo('APP', ac, 'SN'); }
    }
    else if (!L && ac.spdAssigned && togo > 6 && aiDue(ac, 'fast', 3, 6)) aiDo('APP', ac, 'SN');   // nobody ahead any more
    // a shortcut to the start of the approach when it keeps its place in the order
    if (aiDirect(ac, 'APP')) return true;
    // on the approach: transfer to Tower once established inside about 11 NM (still slowed if it is close behind)
    if (ac.mode === 'FINAL' && finalDist(ac) < 11 && aiDue(ac, 'ho', 1, 4)) aiDo('APP', ac, ac.spdAssigned && gap > need*1.1 ? 'SN HO' : 'HO');
    else if (n === 'Initial call' && aiDue(ac, n, 3, 7)) aiDo('APP', ac, 'IDENT');
    return true;
  }
  return false;   // to be sequenced
}

// ── Departure: direct to the exit fix, further climb, transfer to the next unit
function climbTop(){ return (APT.climbFL || 80)*100; }
function aiDeparture(ac){
  const n = ac.need || '';
  if (n === 'Ready for transfer' && aiDue(ac, n, 2, 6)) {
    // held low for traffic: kept until it has climbed, not handed on at 2,000 ft (for a few minutes at most)
    if (ac.aiLev && ac.alt < 5000) { ac.aiNeedT = ac.aiNeedT || S.t; if (S.t - ac.aiNeedT < 240) return; }
    // a hold ahead above it: kept on its level and on frequency until it is past (the next unit would climb it through)
    const st = stackAhead(ac); if (st) { ac.aiWhy = `staying below the hold, ${st.cs} above`; ac.aiNeedT = ac.aiNeedT || S.t; if (S.t - ac.aiNeedT < 600) return; }
    // a hold on or near the way out: not handed on to a unit that will climb it through the stack; it stays under the hold (capped below)
    // until it is past it
    { const cp = depHoldCap(ac); if (cp != null) { ac.aiWhy = 'kept below a hold on its way out'; ac.aiNeedT = ac.aiNeedT || S.t; if (S.t - ac.aiNeedT < 900) return; } }
    return aiDo('DEP', ac, 'HO');
  }
  // a hold on or near its way out (Heathrow's Detling departures pass BIG): stopped a level under the lowest one there
  const cap = depHoldCap(ac);
  // a hold on its way: rather than stay low in a straight line right through it, turned away round the side of it (about a right angle
  // off the line to the hold) until it is no longer ahead of it, and then the climb is given as normal
  if (cap != null && ac.mode === 'NAV' && !ac.aiLev && !ac.aiAround && !ac.need && ac.alt > ELEV + 1800 && S.t >= (ac.aiNext || 0)) {
    let near = null, nd = 1e9;
    for (const o of S.acs) { if (o.kind !== 'ARR' || !o.airborne || o.mode !== 'HOLD' || o.app || lvlOf(o) < ac.alt - 900 || (o.hold && holdOnEntry(o.hold.name))) continue;
      const c = o.hold && o.hold.c ? o.hold.c : [o.x, o.y], d = dist(...c, ac.x, ac.y); if (d < nd) { nd = d; near = c; } }
    if (near && nd > 3.5) {
      const b = brg(ac.x, ac.y, ...near), side = angDiff(ac.trk ?? ac.hdg, b) >= 0 ? -1 : 1, h = Math.round(norm(b + side*105));
      if (aiDo('DEP', ac, `H${String(h || 360).padStart(3, '0')}`)) { ac.aiAround = { t: S.t, c: near }; ac.aiWhy = 'turned round the hold'; return; }
    }
  }
  if (ac.aiAround && cap == null) { const A = ac.aiAround; ac.aiAround = null; ac.aiAroundT = S.t; ac.aiNewRte = true; ac.aiWhy = ''; if (S.t - A.t > 5) { aiDo('DEP', ac, `C${Math.round((ac.reqClimb ? climbTop() : sidTop(ac))/100)}`); return; } }
  if (cap != null && (ac.tgtAlt ?? ac.alt) > cap + 50) { ac.aiWhy = 'kept below the hold'; return aiDo('DEP', ac, `A${Math.round(cap/100)}`); }
  if (ac.aiLev) return;   // levelled off for traffic: the climb and the direct wait until it is clear
  if (n === 'Request climb' && cap != null) return;
  if (n.startsWith('Request direct') && aiDue(ac, n, 3, 7)) return aiDo('DEP', ac, 'DCT ' + n.split(' ').pop());
  if (n === 'Request climb' && aiDue(ac, n, 3, 7)) return aiDo('DEP', ac, `C${Math.round(climbTop()/100)}`);
  // gone round a hold: given a new way on, the first fix of its route that the line to does not run through the hold (the old route
  // where that makes sense), not back onto the old line through it
  if (ac.aiNewRte && !ac.need && aiDue(ac, 'newrte', 2, 5)) {
    const holds = S.acs.filter(o => o.kind === 'ARR' && o.airborne && o.mode === 'HOLD' && dist(o.x, o.y, ac.x, ac.y) < 45).map(o => o.hold && o.hold.c ? o.hold.c : [o.x, o.y]);
    const clearOf = P => holds.every(c => { const ax = P[0] - ac.x, ay = P[1] - ac.y, l2 = ax*ax + ay*ay || 1, t = clamp(((c[0] - ac.x)*ax + (c[1] - ac.y)*ay)/l2, 0, 1); return Math.hypot(ac.x + ax*t - c[0], ac.y + ay*t - c[1]) > 9; });
    const fx = (exitRouteOf(ac) || []).filter(id => WP[id] && Math.abs(angDiff(ac.trk ?? ac.hdg, brg(ac.x, ac.y, ...WP[id].p))) < 100 && dist(ac.x, ac.y, ...WP[id].p) > 3);
    const pick = fx.find(id => clearOf(WP[id].p));
    if (!pick && !fx.length && ac.alt > ELEV + 2500 && typeof depOnward === 'function') { const on = depOnward(ac); if (on && clearOf(WP[on[Math.min(2, on.length - 1)]].p)) { ac.onwardTried = true; ac.aiNewRte = false; ac.route = on; ac.legW = null; ac.mode = 'NAV'; ac.aiWhy = 'on its way to ' + ac.d; return; } }
    if (pick && ac.alt > ELEV + 2500) { ac.aiNewRte = false; if (aiDo('DEP', ac, 'DCT ' + pick)) { ac.aiWhy = 'new route round the hold'; return; } }
    else if (!holds.length || S.t - (ac.aiAroundT || 0) > 600) ac.aiNewRte = false;
    if (ac.aiNewRte) return;   // still on its heading round the hold until a fix is clear of it
  }
  aiDirect(ac, 'DEP');   // further along its way out when the airspace allows
}

// the level a departure stays at under holds near its way out: those holding above it within 6 NM, or within 15 NM
// and roughly ahead; null when there are none (or once it is past them). Not under a hold where an approach begins:
// arrivals come down out of it, so there the look-ahead keeps them apart
function depHoldCap(ac){
  let low = 1e9;
  for (const o of S.acs) {
    if (o.kind !== 'ARR' || !o.airborne || o.mode !== 'HOLD' || o.app || lvlOf(o) < ac.alt - 900 || (o.hold && holdOnEntry(o.hold.name))) continue;
    const c = o.hold && o.hold.c ? o.hold.c : [o.x, o.y], d = Math.min(dist(o.x, o.y, ac.x, ac.y), dist(...c, ac.x, ac.y));
    if (d < 6 || (d < 15 && Math.abs(angDiff(ac.trk ?? ac.hdg, brg(ac.x, ac.y, ...c))) < 70)) low = Math.min(low, lvlOf(o), o.alt);
  }
  if (low > 1e8) return null;
  return Math.max(Math.floor((low - 1000)/1000)*1000, Math.ceil((ELEV + 1500)/1000)*1000);
}
// a departure climbing out below a holder, within 12 NM of it and still closing (or within 5 NM)
function depUnder(ac){
  const c = ac.hold && ac.hold.c ? ac.hold.c : [ac.x, ac.y];
  return S.acs.find(o => o.kind === 'DEP' && o.airborne && !o.ground && o.alt < ac.alt - 300 && o.alt > ELEV + 1500 && (() => {
    const d = Math.min(dist(o.x, o.y, ...c), dist(o.x, o.y, ac.x, ac.y));
    return d < 5 || (d < 12 && Math.abs(angDiff(o.trk ?? o.hdg, brg(o.x, o.y, ...c))) < 80);
  })());
}
// someone holding above a departure, within 15 NM and roughly ahead of it
function stackAhead(ac){
  return S.acs.find(o => o.kind === 'ARR' && o.airborne && o.mode === 'HOLD' && o.alt > ac.alt + 500 && dist(o.x, o.y, ac.x, ac.y) < 15 && Math.abs(angDiff(ac.trk ?? ac.hdg, brg(ac.x, ac.y, o.x, o.y))) < 70);
}

// ── a short look ahead (two minutes) for the radar seats: level off (or step up) whoever is climbing or descending
// into another, to a level that is clear of everyone
function project(a, t, lv){
  const m = (a.gs || 0)/3600*t, h = (a.trk ?? a.hdg)*D2R, tgt = lv ?? a.tgtAlt ?? a.alt;
  const vs = lv == null ? a.vs : Math.abs(lv - a.alt) < 100 ? 0 : lv > a.alt ? Math.max(1500, a.perf.climb) : -Math.max(2500, Math.abs(a.vs) || 0);
  // the last 100 ft to a level take a while: a flight levelling off counts as not quite there yet
  const alt = vs > 0 ? Math.min(tgt - (Math.abs(tgt - a.alt) > 30 ? 100 : 0), a.alt + vs*t/60) : vs < 0 ? Math.max(Math.min(tgt, a.alt) + (Math.abs(tgt - a.alt) > 30 ? 100 : 0), a.alt + vs*t/60) : a.alt;
  return [a.x + Math.sin(h)*m, a.y + Math.cos(h)*m, alt];
}
// the first time (s, within two minutes) a and b come within 3.6 NM and 1,000 ft, or -1; lv: a flying to that level instead
function conflictWith(a, b, lv){
  // too far apart to come within 3.6 NM in the two minutes looked ahead, even flying straight at each other: no need to
  // project them (this check runs for every pair, every second)
  if (Math.hypot(a.x - b.x, a.y - b.y) > 3.6 + (Math.max(a.gs || 0, a.ias || 0, 300) + Math.max(b.gs || 0, b.ias || 0, 300))*1.3*120/3600) return -1;   // (each taken as at least 300 kt and allowed to speed up 30%)
  for (let t = 0; t <= 120; t += 5) { const [x1, y1, z1] = project(a, t, lv), [x2, y2, z2] = project(b, t); if (Math.hypot(x1 - x2, y1 - y2) < 3.6 && Math.abs(z1 - z2) < 950) return t; }   // 1,000 ft apart, give or take a few feet
  return -1;
}
// a flight cleared for the approach is descending to lv nearby: that level is its, not for holding at
// (every level from where it is now down to where it is going: it will descend through them)
const appPathBusy = (ac, lv) => !ac.app && S.acs.some(o => o !== ac && o.kind === 'ARR' && o.airborne && o.app && o.state !== 'MISSED' && lv < o.alt + 990 && lv > Math.min(o.tgtAlt ?? o.alt, o.alt) - 990 && dist(o.x, o.y, ac.x, ac.y) < 12);
const airNow = () => S.acs.filter(a => a.airborne && a.state !== 'PRE' && a.alt > 500 && !(a.kind === 'HELI' && a.h.rules !== 'IFR'));   // a helicopter flying visually sees and avoids (heli.js)   // handed-off ones still fly here
// a level for ac that conflicts with nobody (null: none of the candidates works)
function safeLevel(ac, cands){
  const air = airNow().filter(o => o !== ac);
  return cands.find(lv => lv >= 1000 && lv <= 24000 && !appPathBusy(ac, lv) && !air.some(o => conflictWith(ac, o, lv) >= 0)) ?? null;
}
// who gives way: a departure to an arrival, a go-around to one on the approach, a flight not yet cleared for the
// approach to one that is; otherwise the later callsign
const yieldRank = a => a.emerg ? 4 : a.kind === 'DEP' ? 0 : a.state === 'MISSED' ? 1 : !a.app ? 2 : 3;   // (an emergency never)
// (a flight on the approach can still be stopped in its descent, until it is on the final)
const canMove = a => a.kind !== 'HELI' && aiOwns(a) && a.mode !== 'FINAL' && !(a.kind === 'ARR' && a.aiSlot != null) && !(a.kind === 'DEP' && a.alt < ELEV + 2500) && ['APP', 'DEP', 'TWR'].includes(seatOf(a));
// two on the approach: the one behind (further to go) gives way to the one ahead
const yields = (a, o) => !!a.emerg !== !!o.emerg ? !a.emerg : a.kind === 'ARR' && o.kind === 'ARR' && a.app && o.app && a.state !== 'MISSED' && o.state !== 'MISSED' ? eta(a) > eta(o) : yieldRank(a) < yieldRank(o) || (yieldRank(a) === yieldRank(o) && a.cs > o.cs);
function aiProbe(){
  const air = airNow();
  for (const ac of air) {
    const s = seatOf(ac);
    if (!canMove(ac) || S.t < (ac.aiNext || 0) || (s === 'TWR' && ac.kind !== 'DEP')) continue;
    let hit = null;
    for (const o of air) {
      if (o === ac) continue;
      const t = conflictWith(ac, o); if (t < 0) continue;
      const mine = yields(ac, o);
      if (!mine && canMove(o)) continue;   // the other gives way
      hit = o; break;
    }
    if (hit) {
      const now = Math.round(ac.alt/100)*100, floor = ac.kind === 'ARR' ? Math.max(APT.appAlt || 2000, 2000) : now;
      const r1 = Math.ceil(ac.alt/1000)*1000, d1 = Math.floor(ac.alt/1000)*1000;
      // whole thousands only, so it stays a full 1,000 ft from the levels everyone else is given
      // (one on the approach only stops its descent: climbing back would take it into the holds)
      const n1 = Math.round(ac.alt/1000)*1000, cands = (ac.kind === 'DEP' ? [n1, d1, r1, r1 + 1000, r1 + 2000] : ac.app && ac.state !== 'MISSED' ? [r1, n1].filter(l => l <= ac.alt + 300) : [n1, r1, d1, r1 + 1000, d1 - 1000, r1 + 2000].filter(l => l >= floor)).filter((l, i, A) => A.indexOf(l) === i);
      // a level that clears everyone; failing that one that at least clears the one it is about to hit (better than carrying on into it)
      const lv = safeLevel(ac, cands) ?? cands.find(l => l >= 1000 && !appPathBusy(ac, l) && conflictWith(ac, hit, l) < 0) ?? null;
      if (lv != null && Math.abs(lv - (ac.tgtAlt ?? ac.alt)) >= 200) { if (aiDo(s, ac, `A${Math.round(lv/100)}`)) { ac.aiLev = { t: S.t, o: hit.cs }; ac.aiWhy = `kept clear of ${hit.cs}`; } }
      else if (lv == null && ac.kind === 'ARR' && ac.mode !== 'HOLD' && ac.ias > 205 && S.t > (ac.aiSpdT || 0)) { ac.aiSpdT = S.t + 90; if (aiDo(s, ac, ac.ias > 250 ? 'S210' : 'S180')) ac.aiWhy = `slowed to keep clear of ${hit.cs}`; }   // no level is clear: it gives way with speed
      else if (ac.aiLev) ac.aiLev.t = S.t;
    } else if (ac.aiLev && S.t - ac.aiLev.t > 40) {
      // clear again: back down the published profile, or on with the climb (if that is clear too)
      if (ac.kind === 'ARR' && ac.app && ac.mode !== 'FINAL') { if (depUnder(ac)) ac.aiLev.t = S.t - 20; else { ac.aiLev = null; ac.aiWhy = ''; aiDo(s, ac, 'APP'); } }
      else if (ac.kind === 'DEP') {
        // on with the climb: to its top level if that is clear, else to the highest level above it that is (a thousand feet at a time),
        // rather than sitting at the level it was stopped at until the whole way up is clear
        const top = ac.reqClimb ? climbTop() : sidTop(ac), base = Math.floor(ac.alt/1000)*1000, up = [];
        for (let l = Math.floor(top/1000)*1000; l >= base + 1000; l -= 1000) up.push(l);
        const lv = stackAhead(ac) ? null : safeLevel(ac, up);
        if (lv != null && lv >= top - 50) { ac.aiLev = null; ac.aiWhy = ''; aiDo(s, ac, `C${Math.round(top/100)}`); }
        else if (lv != null && lv > (ac.tgtAlt ?? ac.alt) + 400) { if (aiDo(s, ac, `A${Math.round(lv/100)}`)) { ac.aiLev.t = S.t - 20; ac.aiWhy = 'stepping up clear of traffic'; } }
        else ac.aiLev.t = S.t - 20;
      }
      else { ac.aiLev = null; ac.aiWhy = ''; }
    }
  }
}

// ── every second: each AI seat works the flights it owns
function stepAI(dt){
  if (!aiActive()) return;
  S.aiAcc = (S.aiAcc || 0) + dt; if (S.aiAcc < 1) return; S.aiAcc = 0;
  const seq = [];
  for (const ac of S.acs.slice()) {
    if (!S.acs.includes(ac) || !aiOwns(ac) || S.t < (ac.aiNext || 0) || ac.lost) continue;
    const s = seatOf(ac), n = ac.need || '';
    if (ac.emerg && !ac.emerg.ack) { if (aiDue(ac, 'rog', 2, 5)) aiDo(s, ac, 'ROG'); continue; }
    if (n === 'Say again' && ac.lastCmd) { if (aiDue(ac, n + ac.lastCmd, 2, 4)) aiDo(s, ac, ac.lastCmd); continue; }
    if (n === 'Back on frequency' && ac.airborne && s !== 'APP') { if (aiDue(ac, n, 2, 5)) aiDo(s, ac, 'HO'); continue; }
    if (n === 'Radio check') { if (aiDue(ac, n, 2, 5)) aiDo(s, ac, 'RC'); continue; }
    if (s === 'GND') aiGround(ac);
    else if (s === 'TWR') aiTower(ac);
    else if (s === 'DEP') aiDeparture(ac);
    else if (s === 'APP' && !aiApproach(ac)) seq.push(ac);
  }
  if (seq.length) aiSequence(seq);
  // learn how long landings occupy each runway
  for (const ac of S.acs) if (ac.aiTd && ac.ground && !ac.onRwy) { const id = ac.rwyId || RWYS[0].id, o = S.t - ac.aiTd; ac.aiTd = null; (S.aiOcc ||= {})[id] = S.aiOcc[id] ? S.aiOcc[id]*0.6 + o*0.4 : o; }
  if (S.seats.APP === 'AI' || S.seats.DEP === 'AI' || S.seats.TWR === 'AI' || S.acs.some(a => a.aiSeat)) aiProbe();
  aiRwyChange();
  if (S.seats.GND === 'AI') aiGroundVehicles();
  if (S.seats.TWR === 'AI') { aiTowerVehicles(); aiRoad(); }
  // the release for a departure taxiing out is Tower's to ask for
  if (S.seats.TWR === 'AI') for (const ac of S.acs) {
    if (ac.kind !== 'DEP' || !ac.ground || ac.cto || !['READY', 'TAXI'].includes(ac.state) || !needRel(ac) || (ac.rel && ac.rel.st !== 'EXP') || ac.meSeat === 'TWR' || flowStop(ac)) continue;
    if (S.t >= (ac.aiNext || 0) && aiDue(ac, 'rel' + (ac.rel ? ac.rel.until : ''), 6, 14)) aiDo('TWR', ac, 'REL');
  }
}
S.listeners.push((ev, ac) => {
  if (ev === 'landed' && ac) { ac.aiTd = S.t;
    const r = ac.amRel; if (r && r.e > 150 && !ac.gaCount) { const k = clamp((S.t - r.t)/r.e, 0.85, 1.35); S.amK = S.amK ? S.amK*0.7 + k*0.3 : k; } }
  if (ev === 'ga' && ac) ac.aiSlot = null;
  if (ev === 'takeoff' && ac) { (S.aiDep ||= {})[rwyOf(ac.depRwy || depRw(ac)).id] = { t: S.t, wake: ac.perf.wake }; for (const id of rwyCross(rwyOf(ac.depRwy || depRw(ac)))) S.aiDep[id] = S.aiDep[rwyOf(ac.depRwy || depRw(ac)).id]; }
  if (ev === 'start') { S.aiDep = {}; S.aiOcc = {}; S.amK = 1; S.aiRun = {}; S.aiAcc = 0; S.aiRoadT = 0; S.aiScore = { landed: 0, departed: 0, ga: 0, div: 0, los: 0, infr: 0, incidents: 0, pts: 0 };
    const on = AI_SEATS.filter(k => S.seats[k] === 'AI');
    if (EXERCISES[S.mode] && on.length) sys('Guided exercises are yours alone: the AI controllers sit this one out.');
    else if (on.length) sys(`AI controllers on ${on.map(k => AI_NAME[k]).join(', ')}. You work ${AI_SEATS.filter(k => S.seats[k] !== 'AI').map(k => AI_NAME[k]).join(', ') || 'nothing: watch them'}. Click a flight and Take over to work it yourself.`); }
});

// ── the seat picker: in the session setup and under the Positions button on the scope
function seatHtml(){
  return AI_SEATS.map(k => `<div class="seat"><div class="seat-n"><b>${AI_NAME[k]}</b><span>${esc(seatUnit(k))}</span></div><div class="seg sm" role="group" aria-label="${AI_NAME[k]}"><button type="button" data-seat="${k}" data-who="ME" class="${S.seats[k] !== 'AI' ? 'on' : ''}">Me</button><button type="button" data-seat="${k}" data-who="AI" class="${S.seats[k] === 'AI' ? 'on' : ''}">AI</button></div></div>`).join('');
}
function renderSeats(){
  for (const id of ['seatGrid', 'seatPopGrid']) { const el = document.getElementById(id); if (el) el.innerHTML = seatHtml(); }
  const h = document.getElementById('aiHear'); if (h) h.checked = !!S.aiHear;
  const b = document.getElementById('tgSeats'); if (b) { const n = AI_SEATS.filter(k => S.seats[k] === 'AI').length; b.classList.toggle('on', n > 0); b.textContent = n ? `Positions · ${n} AI` : 'Positions'; }
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-seat]'); if (b) { setSeat(b.dataset.seat, b.dataset.who); return; }
  const t = e.target.closest && e.target.closest('#tgSeats'); if (t) { const p = document.getElementById('seatPop'); if (p) { p.hidden = !p.hidden; renderSeats(); } return; }
  const p = document.getElementById('seatPop'); if (p && !p.hidden && !(e.target.closest && (e.target.closest('#seatPop') || e.target.closest('#menuPop')))) p.hidden = true;   // a tap on the menu's Positions button opens it (through the hidden bar button): that same tap mustn't close it again
});
document.addEventListener('change', e => { if (e.target && e.target.id === 'aiHear') { S.aiHear = e.target.checked; try { localStorage.setItem('cw-ai-hear', S.aiHear ? '1' : '0'); } catch(_) {} } });
renderSeats();
window.__ai = { seatOf, aiOwns, setSeat, takeOver, handToAi };

// the runway in use changed under departures the AI is working: one lined up on the old runway can't go (a tailwind
// out of limits) and would block the new one for good, so it vacates; one waiting at, or taxiing to, a holding point
// at the far end has its clearance cancelled and is taxied to the new runway's holding point
function aiRwyChange(){
  for (const ac of S.acs) {
    if (ac.kind !== 'DEP' || !ac.ground || ac.state === 'TAKEOFF' || !aiOwns(ac) || S.t < (ac.aiNext || 0) || ac.lost) continue;
    const rw = depRw(ac), s = seatOf(ac);
    if (['LINEUP', 'LINEDUP'].includes(ac.state) && !ac.vacq && !ac.depVac && ac.depRwyLock && ac.depRwy && !depRwys().includes(ac.depRwy)) {
      if (depExits(ac).length && aiDue(ac, 'rwyvac' + ac.depRwy, 2, 5)) { ac.aiWhy = `runway ${ac.depRwy} no longer in use`; aiDo('TWR', ac, 'VAC'); }
      continue;
    }
    if (!['HOLDPT', 'TAXI'].includes(ac.state) || ac.onRwy || ac.depVac || !ac.hp || holdServes(ac.hp, rw)) continue;
    if (ac.cto || ac.luq || ac.luAfter) { if (aiDue(ac, 'rwycxl', 2, 4)) aiDo(s || 'TWR', ac, 'CXL'); continue; }
    const k = depHold(ac); if (!k || k === ac.hp || !holdServes(k, rw)) continue;
    if (aiDue(ac, 'rwytaxi' + rw, 2, 6)) { ac.aiWhy = `runway ${rw} now in use`; aiDo(s === 'TWR' ? 'TWR' : 'GND', ac, 'TAXI ' + k); }
  }
}
