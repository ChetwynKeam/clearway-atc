// ═════════════════════════ Fly: the pilot's seat ═════════════════════════
// Pick any flight in the session and fly it yourself, in 2D. Every controller position goes to the AI controllers
// (ai.js), who work you exactly as they work everyone else, through the same instructions and frequencies, while the
// rest of the traffic (the timetable, or Live now's real flights) carries on round you.
//
// How it fits the engine: the aircraft's own fields (mode, tgtHdg, tgtAlt, cleared, tgtSpd...) are what ATC has
// cleared it to do, and the AI controllers read them as such. Around each step of your aircraft the autopilot's
// selections (the FCU: speed, heading, altitude, vertical speed, NAV) are put in their place, the engine's own flight
// model flies them (turns on bank, climbs that fall off with height, the glidepath, wind), and the clearance is put
// back. What the flight's procedures change during the step (a SID turn, the end of a route, a go-around, the approach
// captured, touchdown) is kept as the new clearance. With the autopilot off you fly it on a side-stick that works like
// an Airbus: the stick asks for a roll rate and a change of climb or descent, and centred it holds the bank and the
// flight path, with the autothrust holding the speed. Touchdown is yours, and so is the landing score.
//
// On the ground the AI Ground and Tower controllers taxi you (the taxi routes and stop bars of the airport's own
// layout); you set take-off thrust (TOGA) and rotate. Deviations from what ATC cleared (a heading not taken, a level
// bust, a speed not flown) are noticed: ATC calls you about them, and they come off your score.
const PL = {
  on: false, ac: null, ap: true, mcp: { spd: null, hdg: 360, alt: 3000, vs: 0, lat: 'NAV', vmode: 'ALT' },
  stick: { x: 0, y: 0, t: -1e9, touch: false }, keys: {}, toga: false, rot: false, togaWait: 0, init: false,
  clr: null, clrT: { hdg: 0, alt: 0, spd: 0 }, altFrom: null, hdgAtc: false, bust: false, warned: {},
  score: 0, events: [], radio: [], landing: null, done: null, parked: false, follow: true, autoZoom: true, camSet: null,
  prevSeats: null, voice: true, up: (() => { try { return localStorage.getItem('cw-pl-up') === '1'; } catch (e) { return false; } })(), upH: null, rot: null, ra: null, liftT: null, apAuto: true, want: null, invert: false, gaOwn: false,
};
const CLR_KEYS = ['mode', 'tgtHdg', 'turnDir', 'tgtAlt', 'cleared', 'spdAssigned', 'tgtSpd'];
const plClrOf = ac => { const o = {}; for (const k of CLR_KEYS) o[k] = ac[k]; return o; };
const plClrAlt = c => c.cleared ?? c.tgtAlt;
const pl3 = h => String(((Math.round(h) % 360) + 360) % 360 || 360).padStart(3, '0');
const plAltTxt = a => a == null ? '—' : a >= (APT.inHg ? APT.ta || 18000 : FL_ABOVE) + 500 ? 'FL' + String(Math.round(a/100)).padStart(3, '0') : Math.round(a).toLocaleString('en-GB') + ' ft';
const plMine = ac => PL.on && ac === PL.ac;
const plRwyHW = R => (R.width ? R.width/2 : RHW);
// the runway under a point (metres either side of its centreline, and along it), if any
function plRwyUnder(ac, slack = 0){
  const q = [ac.x, ac.y];
  return RWYS.find(R => Math.abs(R.offOf(q)) <= plRwyHW(R) + slack && R.mOf(q) >= -slack && R.mOf(q) <= R.len + slack) || null;
}
const plFacing = (R, hdg) => Math.abs(angDiff(hdg, crsOf(R.lo))) < 90 ? R.lo : R.hi;
// height above the ground: the landing runway's threshold elevation close in, the aerodrome's elsewhere
function plGround(ac){
  const R = plRwyUnder(ac, 400); if (R) return tdElev(plFacing(R, ac.hdg));
  return gElev(ac);
}

// ── the localiser and glideslope of the runway you are landing on (for the PFD and the flight director)
function plIls(ac){
  if (!ac || ac.ground || ac.kind !== 'ARR') return null;
  const rw = ac.app || landRw(ac), F = rw && FINAL[ac.appId || rw]; if (!F) return null;
  const q = onFinal(ac, F); if (!q || q.togo > 25 || q.togo < -1) return null;
  if (Math.abs(angDiff(ac.hdg, q.crs)) > 100) return null;
  const gp = gpAlt(q.togo, ac.appId || rw);
  const loc = Math.atan2(q.xte, Math.max(0.3, q.togo + 1.5))*R2D;   // degrees right of the course (antenna beyond the far end)
  const gs = Math.atan2(ac.alt - gp, Math.max(0.2, q.togo)*6076)*R2D; // degrees above the glidepath
  return { rw, q, gp, loc, gs, locDots: clamp(loc/0.8, -2.5, 2.5), gsDots: clamp(gs/0.35, -2.5, 2.5), rnp: !!F.rnp, key: ac.appId || rw };
}

// ── managed speed: what the engine's own crews fly when no speed is assigned (sim.js stepAir)
function plManagedSpd(ac){
  const P = ac.perf, d = Math.hypot(ac.x - RADAR_REF[0], ac.y - RADAR_REF[1]);
  let s;
  if (ac.kind === 'DEP' && ac.state !== 'MISSED') s = ac.alt < ELEV + 3000 ? P.vr + 45 : ac.alt < 10000 ? 250 : P.cruise;
  else {
    const I = plIls(ac);
    if (I && I.q.togo < 12 && Math.abs(I.q.xte) < 2) s = I.q.togo < 5 ? P.vapp : 170;
    else if (ac.state === 'MISSED') s = 180;
    else s = d < 14 ? 190 : d < 25 ? 220 : 250;
  }
  s = Math.min(s, P.cruise); if (ac.alt < 9900) s = Math.min(s, 250);
  return s;
}
const plClimbR = ac => ac.perf.climb*clamp(1.15 - ac.alt/30000, 0.3, 1.1);

// ── the flight director: the bank and vertical speed that would fly what is selected (or the ILS, close in)
function plFD(ac){
  const P = PL.mcp, I = plIls(ac), trk = ac.trk || ac.hdg;
  let tgt = P.hdg, vs;
  const onLoc = I && (P.lat === 'LOC' || ac.mode === 'FINAL' || (!PL.ap && I.q.togo < 15 && Math.abs(I.q.xte) < 2.5));
  if (onLoc) tgt = Math.abs(I.q.xte) > 0.6 ? norm(I.q.crs + clamp(-I.q.xte*70, -35, 35)) : norm(I.q.crs - I.q.xte*45);
  else if (P.lat !== 'HDG' && ac.route && ac.route.length && WP[ac.route[0]]) tgt = brg(ac.x, ac.y, ...WP[ac.route[0]].p);
  else if (P.lat !== 'HDG') tgt = ac.mode === 'HDG' && ac.tgtHdg != null ? ac.tgtHdg : trk;
  const bank = clamp(angDiff(trk, tgt)*1.6, -25, 25);
  if (onLoc && I.q.togo < 12 && Math.abs(ac.alt - I.gp) < 900) vs = clamp(-(ac.gs || ac.ias)*gpRate(I.key, I.q.togo)/60 + (I.gp - ac.alt)*3, -1800, 600);
  else vs = P.vmode === 'VS' ? P.vs : clamp((P.alt - ac.alt)*2, -2000, plClimbR(ac));
  return { bank, vs, tgt, onLoc };
}

// ═════════════ hooks into the engine ═════════════
const _plStepAir = stepAir, _plStepGround = stepGround, _plAtc = atc, _plLog = log, _plGoAround = goAround, _plDraw = draw;
stepAir = function(ac, dt){ if (!plMine(ac)) return _plStepAir(ac, dt); plAir(ac, dt); };
stepGround = function(ac, dt){ if (!plMine(ac)) return _plStepGround(ac, dt); plGroundStep(ac, dt); };
atc = function(ac, text){ _plAtc(ac, text); if (plMine(ac)) plHear('atc', text); };
log = function(cls, text, who, ac, ai){ _plLog(cls, text, who, ac, ai); if (PL.on && PL.ac && cls === 'plt' && who === PL.ac.cs) plHear('me', text.replace(new RegExp(',\\s*' + spoken(PL.ac.cs).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$'), '')); };
goAround = function(ac, why){
  const was = ac.state; _plGoAround(ac, why);
  if (!plMine(ac) || was === 'MISSED' || ac.state !== 'MISSED') return;
  ac.divertAt = null;   // the crew does not divert on its own: that is your call
  const P = PL.mcp; P.alt = ac.tgtAlt; P.spd = null; P.vmode = 'ALT'; P.lat = 'HDG'; P.hdg = Math.round(crsOf(ac.gaRwy || landRw(ac)));
  PL.clrT.alt = PL.clrT.hdg = S.t; PL.altFrom = ac.alt; PL.bust = false; PL.hdgAtc = false;
  if (!PL.ap) PL.man = { ...PL.man, vs: Math.max(ac.vs, 1500) };
  plFlash(PL.gaOwn ? 'GO AROUND' : 'GO AROUND · ' + (why || 'missed approach'), 'warn');
  if (!PL.gaOwn) plScore(-10, `Go-around${why ? ': ' + why : ''}`);
  PL.gaOwn = false;
};
draw = function(){
  if (!PL.on || cv.id !== 'scope') return _plDraw();
  const ac = PL.ac, up = PL.up && ac && S.acs.includes(ac);
  plCamera(up);
  if (!up) { _plDraw(); try { plDrawMap(); } catch (e) {} return; }
  // heading up: the map is drawn on a larger square, centred on your aircraft, and turned about the point where your
  // aircraft sits on the screen, so it points up the screen; labels are kept upright (plRotCtx)
  const Wr = W, Hr = H, [t, b] = plFreeBand(), Ax = Wr/2, Ay = t + (b - t)*(ac.ground ? 0.62 : 0.72);
  const R = Math.max(...[[0, 0], [Wr, 0], [0, Hr], [Wr, Hr]].map(([x, y]) => Math.hypot(x - Ax, y - Ay))), D = Math.ceil(2*R) + 4;
  const now = performance.now(), dt = Math.min(0.25, (now - (PL.upT || now))/1000); PL.upT = now;
  PL.upH = PL.upH == null ? ac.hdg : norm(PL.upH + angDiff(PL.upH, ac.hdg)*Math.min(1, dt*4));
  const r = -PL.upH*D2R;
  if (PL.lastR == null || Math.abs(r - PL.lastR) > 1e-4) { GLAYER.key = ''; PL.lastR = r; }   // the cached ground drawing is for the old angle
  plRotCtx();
  PL.rot = { Ax, Ay, D, r };
  W = D; H = D;
  try { _plDraw(); try { plDrawMap(); } catch (e) {} }
  finally { W = Wr; H = Hr; PL.rot = null; }
  cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (typeof mapImagery === 'function' && mapImagery() && typeof drawImageryCredit === 'function') drawImageryCredit();   // the map's credit, back where it can be seen
  plCompass(r, t);
};
// the scope's drawing context, taught to draw the turned map: its base transform gets the turn added, and text is
// written upright at its anchor
const plProto = CanvasRenderingContext2D.prototype;
function plRotCtx(){
  for (const c of [cx, GLAYER.cx]) {
    if (!c || c.plRot) continue;
    c.plRot = true;
    c.setTransform = function(...a){
      plProto.setTransform.apply(this, a);
      const R = PL.rot;
      if (R && a.length === 6 && a[0] === DPR && a[1] === 0 && a[2] === 0 && a[3] === DPR && a[4] === 0 && a[5] === 0) { this.translate(R.Ax, R.Ay); this.rotate(R.r); this.translate(-R.D/2, -R.D/2); }
    };
    for (const f of ['fillText', 'strokeText']) c[f] = function(tx, x, y, m){
      const R = PL.rot;
      if (!R || PL.tag) return m == null ? plProto[f].call(this, tx, x, y) : plProto[f].call(this, tx, x, y, m);
      this.save(); this.translate(x, y); this.rotate(-R.r);
      if (m == null) plProto[f].call(this, tx, 0, 0); else plProto[f].call(this, tx, 0, 0, m);
      this.restore();
    };
  }
}
// a data block (yours, the AI's, live traffic) drawn upright: the frame moved, not turned, to where the aircraft is now
function plTagUp(X, Y){
  if (!PL.rot) return false;
  const q = cx.getTransform().transformPoint(new DOMPoint(X, Y));
  cx.save(); plProto.setTransform.call(cx, DPR, 0, 0, DPR, q.x - X*DPR, q.y - Y*DPR);
  PL.tag = true; return true;
}
function plTagDone(){ cx.restore(); PL.tag = false; }
if (typeof farTag === 'function') { const _plFarTag = farTag; farTag = function(X, Y, ...a){ const u = plTagUp(X, Y); try { _plFarTag(X, Y, ...a); } finally { if (u) plTagDone(); } }; }
// a north arrow, turned with the map
function plCompass(r, top){
  const X = W - 30, Y = top + 30;
  cx.save(); cx.translate(X, Y);
  cx.fillStyle = 'rgba(9,13,17,.82)'; cx.strokeStyle = '#2a333b'; cx.lineWidth = 1; cx.beginPath(); cx.arc(0, 0, 19, 0, Math.PI*2); cx.fill(); cx.stroke();
  cx.rotate(r); cx.fillStyle = '#ff5a4f'; cx.beginPath(); cx.moveTo(0, -14); cx.lineTo(5, 0); cx.lineTo(-5, 0); cx.closePath(); cx.fill();
  cx.fillStyle = '#e8edf2'; cx.beginPath(); cx.moveTo(0, 14); cx.lineTo(5, 0); cx.lineTo(-5, 0); cx.closePath(); cx.fill();
  cx.rotate(-r); cx.font = `700 10px ${FONT_L}`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillStyle = '#e8edf2';
  cx.fillText('N', Math.sin(r)*25, -Math.cos(r)*25);
  cx.restore(); cx.textBaseline = 'alphabetic';
}
S.listeners.push((ev, d) => {
  // a flight picked before it appeared (its schedule entry carries plWant onto the aircraft)
  if (ev === 'spawn' && d && d.plWant && PL.want && d.plWant === PL.want) { PL.want = null; plEnter(d); }
  if (!PL.on || !PL.ac) return;
  if (ev === 'los' && d && (d.a === PL.ac || d.b === PL.ac)) { const o = d.a === PL.ac ? d.b : d.a; plScore(-50, `Loss of separation with ${o.cs} (${d.d.toFixed(1)} NM, ${Math.round(d.dz)} ft)`); plFlash('TRAFFIC · separation lost', 'bad'); }
  if (ev === 'start') plLeave(true);
});

// ═════════════ the air ═════════════
function plInitAir(ac){
  PL.init = true; const P = PL.mcp;
  P.hdg = Math.round(ac.mode === 'HDG' && ac.tgtHdg != null ? ac.tgtHdg : ac.hdg); P.alt = plClrAlt(ac) ?? Math.round(ac.alt/100)*100;
  P.spd = ac.spdAssigned && ac.tgtSpd ? ac.tgtSpd : null; P.vmode = 'ALT';
  P.lat = ac.mode === 'FINAL' ? 'LOC' : ac.mode === 'HDG' ? 'HDG' : 'NAV';
  PL.hdgAtc = ac.mode === 'HDG'; PL.clr = plClrOf(ac); PL.clrT = { hdg: S.t, alt: S.t, spd: S.t }; PL.altFrom = ac.alt;
}
// what ATC changed since the end of the last step: a new instruction
function plNoteClr(ac){
  const c = plClrOf(ac), p = PL.clr; PL.clr = c;
  if (!p) return;
  if (c.mode !== p.mode || c.tgtHdg !== p.tgtHdg) { PL.clrT.hdg = S.t; PL.warned.hdg = 0; PL.hdgAtc = c.mode === 'HDG'; }
  if (plClrAlt(c) !== plClrAlt(p)) { PL.clrT.alt = S.t; PL.altFrom = ac.alt; PL.warned.alt = 0; PL.bust = false; }
  if (c.spdAssigned !== p.spdAssigned || c.tgtSpd !== p.tgtSpd) { PL.clrT.spd = S.t; PL.warned.spd = 0; }
}
// NAV: an FMS sequences a fix that is already behind it when the route is picked up again after vectors
function plSequence(ac){
  while (ac.route.length > 1 && WP[ac.route[0]]) {
    const w = WP[ac.route[0]].p, n = WP[ac.route[1]] && WP[ac.route[1]].p; if (!n) break;
    const off = Math.abs(angDiff(ac.hdg, brg(ac.x, ac.y, ...w))), leg = brg(...w, ...n), toN = brg(ac.x, ac.y, ...n);
    if (off > 110 && Math.abs(angDiff(leg, toN)) < 90) { ac.route.shift(); ac.legW = null; } else break;
  }
}
function plAir(ac, dt){
  if (!PL.init) plInitAir(ac);
  plNoteClr(ac);
  const P = PL.mcp, C = plClrOf(ac), manual = !PL.ap;
  const pre = { x: ac.x, y: ac.y, hdg: ac.hdg, alt: ac.alt, vs: ac.vs || 0, bank: ac.bank || 0, ias: ac.ias, gs: ac.gs, trk: ac.trk };
  const agl = ac.alt - plGround(ac);
  if (P.lat === 'LOC' && C.mode !== 'FINAL') { P.lat = 'HDG'; P.hdg = Math.round(ac.hdg); }
  if (!manual) {
    const follow = P.lat === 'LOC' || (P.lat === 'NAV' && !(C.mode === 'HDG' && PL.hdgAtc));
    if (!follow) {
      if (P.lat === 'HDG') { ac.mode = 'HDG'; ac.tgtHdg = P.hdg; ac.turnDir = 0; }
      else if (ac.route.length) { ac.mode = 'NAV'; plSequence(ac); }
      else { ac.mode = 'HDG'; ac.tgtHdg = PL.navHdg ?? (PL.navHdg = Math.round(ac.hdg)); ac.turnDir = 0; }
    } else { PL.navHdg = null; if (ac.mode === 'NAV') plSequence(ac); }
    if (P.lat !== 'NAV') PL.navHdg = null;
    ac.tgtAlt = P.alt; ac.spdAssigned = P.spd != null; if (P.spd != null) ac.tgtSpd = P.spd;
  }
  const inj = plClrOf(ac), wasG = ac.ground;
  // hand-flown below 200 ft the touchdown is yours: the engine's autoland (and its centreline magnet) stay out of it
  if (!(manual && agl < 200)) _plStepAir(ac, dt);
  let lat = false, alt = false;
  for (const k of CLR_KEYS) if (ac[k] !== inj[k]) { C[k] = ac[k]; if (k === 'tgtAlt' || k === 'cleared') alt = true; else if (k === 'mode' || k === 'tgtHdg') lat = true; }
  if (lat) { PL.hdgAtc = false; PL.clrT.hdg = S.t; PL.warned.hdg = 0; }
  if (alt) { PL.clrT.alt = S.t; PL.altFrom = pre.alt; PL.bust = false; PL.warned.alt = 0; }
  if (C.mode === 'FINAL' && inj.mode !== 'FINAL' && !ac.ground) { P.lat = 'LOC'; plFlash(`${plIls(ac) && plIls(ac).rnp ? 'FINAL APP' : 'LOC  G/S'} captured · runway ${ac.app || ''}`.trim(), 'ok'); }
  for (const k of CLR_KEYS) ac[k] = C[k];
  if (!wasG && ac.ground) plLanded(ac, pre, true);
  else if (manual && !ac.ground && S.acs.includes(ac)) { Object.assign(ac, pre); plManual(ac, dt); }
  else if (!manual && P.vmode === 'VS' && !ac.ground && C.mode !== 'FINAL') plVs(ac, dt, pre);
  PL.clr = plClrOf(ac);
  if (S.acs.includes(ac)) plWatch(ac, dt);
}
// V/S: the selected rate until the selected altitude is near, then the altitude is captured (ALT*)
function plVs(ac, dt, pre){
  const P = PL.mcp, to = P.alt - pre.alt;
  if (!P.vs || Math.sign(to) !== Math.sign(P.vs) || Math.abs(to) < Math.max(80, Math.abs(P.vs)/10)) { P.vmode = 'ALT'; return; }
  ac.alt = pre.alt;
  const want = clamp(P.vs, -6000, plClimbR(ac)*1.15);
  ac.vs = pre.vs + clamp(want - pre.vs, -600*dt, 600*dt);
  if (ac.vs > plClimbR(ac)) ac.ias = Math.max(ac.perf.vapp, ac.ias - (ac.vs - plClimbR(ac))/700*dt);
  ac.alt += ac.vs/60*dt;
}
// hand flying: a side-stick that asks for roll rate and a change of flight path; centred, it holds both
function plManual(ac, dt){
  const Pf = ac.perf, st = plStickNow(), Wv = windAt(ac.alt), gnd = plGround(ac);
  let b = ac.bank || 0;
  if (Math.abs(st.x) > 0.04) b += st.x*14*dt;
  else if (Math.abs(b) > 33) b -= Math.sign(b)*6*dt;   // beyond 33° the bank is not held: it comes back to 33
  b = clamp(b, -67, 67); ac.bank = b;
  const tas0 = Math.max(ac.ias*(1 + ac.alt/1000*0.018), 60);
  ac.hdg = norm(ac.hdg + 1091/tas0*Math.tan(b*D2R)*dt);
  let vs = ac.vs || 0;
  vs += st.y*1300*dt;
  vs -= Math.max(0, Math.abs(b) - 33)*12*dt;   // a steep bank drops the nose
  const tgtS = PL.mcp.spd ?? plManagedSpd(ac), cr = plClimbR(ac);
  let acc = clamp(tgtS - ac.ias, -1.3, 2.0*(1 - 0.5*clamp(vs/2500, 0, 1)));
  if (vs > cr) acc = Math.min(acc, -(vs - cr)/650);                    // climbing harder than the thrust allows: it bleeds speed
  if (vs < -Pf.desc*1.15) acc = Math.max(acc, (-vs - Pf.desc*1.15)/900); // diving: it gains it
  const agl = ac.alt - gnd;
  if (agl < 30 && plRwyUnder(ac, 30)) acc = Math.min(acc, -1.2);       // "retard": thrust to idle over the runway
  ac.ias = Math.max(60, ac.ias + acc*dt);
  if (ac.ias < Pf.vapp - 28) { vs = Math.min(vs, vs - 900*dt, -400); PL.stall = S.t; }
  if (agl < 30 && vs < 0) vs += Math.min(-vs, (30 - agl)*2)*dt;      // ground effect: a little cushion in the flare
  vs = clamp(vs, -6000, cr*1.6);
  ac.vs = vs; ac.alt += vs/60*dt;
  const tas = ac.ias*(1 + ac.alt/1000*0.018), vx = tas*Math.sin(ac.hdg*D2R) + Wv[0], vy = tas*Math.cos(ac.hdg*D2R) + Wv[1];
  ac.gs = Math.hypot(vx, vy); ac.trk = norm(Math.atan2(vx, vy)*R2D); ac.x += vx/3600*dt; ac.y += vy/3600*dt;
  if (ac.alt <= plGround(ac)) plTouch(ac);
}
// a hand-flown touchdown: on a runway, the engine's own landing roll takes over (sim.js stepAir's touchdown)
function plTouch(ac){
  const R = plRwyUnder(ac, 4), sink = -(ac.vs || 0), bank = Math.abs(ac.bank || 0);
  if (!R) return plCrash(ac, 'touched down off the runway');
  const rw = plFacing(R, ac.hdg), crab = Math.abs(angDiff(ac.hdg, crsOf(rw)));
  if (sink > 1100) return plCrash(ac, `hit the runway at ${Math.round(sink)} ft/min`);
  if (bank > 14) return plCrash(ac, `a wingtip struck the runway (${Math.round(bank)}° of bank)`);
  if (crab > 25) return plCrash(ac, `landed ${Math.round(crab)}° sideways and left the runway`);
  const pre = { vs: ac.vs, hdg: ac.hdg, bank: ac.bank, x: ac.x, y: ac.y };
  if (ac.app && ac.app !== rw && (ac.appId || ac.app) !== rw) plScore(-60, `Landed on runway ${rw}, cleared for ${ac.app}`);
  ac.app = rw;
  ac.ground = true; ac.onRwy = true; ac.rwyId = R.id; ac.alt = tdElev(rw); ac.state = 'ROLLOUT'; ac.mode = 'GROUND'; ac.vs = 0; ac.bank = 0;
  ac.rollDir = rw === R.lo ? 1 : -1; ac.hdg = crsOf(rw);
  { const m = R.mOf([ac.x, ac.y]), off = R.offOf([ac.x, ac.y]); [ac.x, ac.y] = R.rm(m, clamp(off, -8, 8)); }
  SC(ac).landed++; ac.need = null;
  try { checkFinalGap(ac, rw); } catch (e) {}
  emit('landed', ac); planVac(ac);
  plLanded(ac, pre, false, R, rw);
}
function plCrash(ac, why){
  plFlash('CRASH · ' + why, 'bad'); plScore(-300, 'Crashed: ' + why);
  sys(`${ac.cs} has crashed: ${why}. The runways are being inspected.`, true);
  removeAc(ac); plFinish('crash', why);
}
// the landing: how hard, how straight, where
function plLanded(ac, pre, auto, R, rw){
  rw = rw || ac.app || landRw(ac); R = R || rwyOf(rw);
  const F = FINAL[rw], q = F && onFinal(pre, F);
  const L = { rw, auto, sink: Math.round(-(pre.vs || 0)), off: Math.round(Math.abs(R.offOf([pre.x, pre.y]))), dist: q ? Math.round(-q.togo*1852) : null,
    crab: Math.round(Math.abs(angDiff(pre.hdg, crsOf(rw)))), bank: Math.round(Math.abs(pre.bank || 0)), ctl: !!PL.ctlAtTd, t: S.t };
  PL.landing = L; PL.rolled = false;
  if (auto) { plScore(20, `Autoland on runway ${rw}`); plFlash('Touchdown · autoland', 'ok'); }
  else {
    const s = L.sink, grade = s < 100 ? ['Butter', 60] : s < 200 ? ['Smooth', 45] : s < 350 ? ['Firm', 25] : s < 600 ? ['Hard', 5] : ['Very hard: an inspection is due', -40];
    L.grade = grade[0];
    plScore(grade[1], `Touchdown ${s} ft/min (${grade[0].toLowerCase()})`);
    plScore(L.off < 3 ? 20 : L.off < 8 ? 10 : L.off < 15 ? 0 : -15, `${L.off} m off the centreline`);
    if (L.dist != null) plScore(L.dist >= 200 && L.dist <= 650 ? 20 : L.dist > 650 && L.dist <= 900 ? 5 : L.dist < 150 ? -10 : -15, L.dist < 0 ? `Touched down ${-L.dist} m short of the threshold` : `${L.dist} m past the threshold${L.dist >= 200 && L.dist <= 650 ? ' (touchdown zone)' : L.dist > 900 ? ' (long)' : ''}`);
    if (L.crab > 6) plScore(-10, `${L.crab}° of crab at touchdown`);
    if (L.bank > 5) plScore(-10, `${L.bank}° of bank at touchdown`);
    plScore(30, 'Hand-flown landing');
    plFlash(`Touchdown · ${s} ft/min · ${grade[0]}`, s < 350 ? 'ok' : 'warn');
  }
  if (!L.ctl && !ac.ctl) plScore(-80, 'Landed without a landing clearance');
  PL.ap = true;
  plShowLanding();
}

// ── what ATC cleared, against what you are doing
function plAtcSay(ac, text){
  const seat = seatOf(ac) || 'APP';
  aiCtx = { seat, said: false };
  try { atc(ac, text); } catch (e) {}
  aiCtx = null;
}
function plWatch(ac, dt){
  if (ac.ground) return;
  PL.ctlAtTd = !!ac.ctl;
  const C = PL.clr, W = PL.warned, fin = C.mode === 'FINAL', missed = ac.state === 'MISSED';
  if (ac.handed && !PL.handed) { PL.handed = true; plScore(25, 'Transferred to the next unit'); plFlash('Handed off · flight complete', 'ok'); setTimeout(() => plFinish('handed'), 2500); }
  if (!PL.handed && !fin && !missed) {
    if (C.mode === 'HDG' && PL.hdgAtc && C.tgtHdg != null) {
      const off = Math.abs(angDiff(ac.hdg, C.tgtHdg));
      if (off > 15 && S.t - PL.clrT.hdg > 30) {
        if (!W.hdg) { W.hdg = S.t; plAtcSay(ac, `check heading, fly heading ${pl3(C.tgtHdg)}`); plScore(-10, `Off the assigned heading ${pl3(C.tgtHdg)}`); }
        else if (W.hdg > 0 && S.t - W.hdg > 60) { W.hdg = -1; plScore(-20, 'Stayed off the assigned heading'); }
      }
    }
    const ca = plClrAlt(C);
    if (ca != null) {
      const from = PL.altFrom ?? ac.alt, moving = Math.abs(ca - from) > 200, past = moving ? (ca > from ? ac.alt - ca : ca - ac.alt) : Math.abs(ac.alt - ca);
      if (!PL.bust && past > 300 && S.t - PL.clrT.alt > 2) { PL.bust = true; plAtcSay(ac, `check altitude, maintain ${altWords(ca)}`); plScore(-40, `Level bust: ${plAltTxt(ac.alt)} with ${plAltTxt(ca)} cleared`); plFlash('LEVEL BUST', 'bad'); }
      if (!W.alt && !(C.mode === 'NAV' && ac.via) && Math.abs(ac.alt - ca) > 400 && S.t - PL.clrT.alt > 45 && (ca > ac.alt ? ac.vs < 400 : ac.vs > -400)) { W.alt = 1; plAtcSay(ac, `${ca > ac.alt ? 'climb' : 'descend'} now ${altWords(ca)}`); plScore(-10, `Slow to ${ca > ac.alt ? 'climb' : 'descend'} to ${plAltTxt(ca)}`); }
    }
    if (C.spdAssigned && C.tgtSpd && Math.abs(ac.ias - C.tgtSpd) > 15 && S.t - PL.clrT.spd > 45 && !W.spd) { W.spd = 1; plAtcSay(ac, `maintain ${C.tgtSpd} knots`); plScore(-5, `Not flying the assigned ${C.tgtSpd} kt`); }
  }
  // the autopilot comes in after take-off if you leave the stick alone (and are not hand-flying it on purpose)
  if (!PL.ap && PL.apAuto && ac.kind === 'DEP' && PL.liftT != null && ac.alt - ELEV > 800 && performance.now() - PL.stick.t > 3000) { PL.apAuto = false; plSetAp(true, 'AP1 engaged'); }
}

// ═════════════ the ground ═════════════
function plGroundStep(ac, dt){
  if (ac.state === 'TAKEOFF' && !ac.rto) {
    if (!PL.toga) {
      PL.togaWait += dt;
      if (PL.togaWait > 40) { plToga(true); }
      else { ac.ias = 0; ac.gs = 0; PL.clr = plClrOf(ac); return; }
    }
    if (!PL.rot && ac.ias >= ac.perf.vr - 1) {
      if (ac.ias > ac.perf.vr + 22) plRotate(true);
      else { const p = ac.perf; ac.perf = Object.create(p, { vr: { value: 1e9 } }); try { _plStepGround(ac, dt); } finally { ac.perf = p; } PL.clr = plClrOf(ac); return; }
    }
  }
  const wasG = ac.ground, st = ac.state;
  _plStepGround(ac, dt);
  if (wasG && !ac.ground) plLiftoff(ac);
  if (PL.landing && !PL.parked && st !== ac.state && (ac.state === 'ONSTAND' || ac.state === 'PARKED')) { PL.parked = true; plScore(10, `On stand ${ac.stand ? ac.stand.id : ''}`.trim()); plFinish('stand'); return; }
  if (PL.landing && !PL.rolled && ['VACATING', 'TAXI'].includes(ac.state)) PL.rolled = true;
  PL.clr = plClrOf(ac); PL.hdgAtc = false;
}
function plToga(auto){
  const ac = PL.ac; if (!ac || PL.toga) return;
  PL.toga = true; plFlash(auto ? 'Take-off thrust set by the first officer' : 'TOGA · take-off thrust', auto ? 'warn' : 'ok');
  if (!auto) plScore(5, 'Take-off thrust set promptly');
  plRender(true);
}
function plRotate(auto){
  const ac = PL.ac; if (!ac || PL.rot) return;
  PL.rot = true; plFlash(auto ? 'Rotated late: the first officer pulled' : 'Rotate', auto ? 'warn' : 'ok');
  if (auto) plScore(-5, 'Late rotation'); else if (ac.ias <= ac.perf.vr + 8) plScore(10, 'Rotated on speed');
  plRender(true);
}
function plLiftoff(ac){
  PL.init = true; const P = PL.mcp;
  P.alt = plClrAlt(ac) ?? sidTop(ac); P.lat = 'NAV'; P.spd = null; P.vmode = 'ALT'; P.hdg = Math.round(crsOf(ac.depRwy || depRw(ac)));
  PL.clr = plClrOf(ac); PL.clrT = { hdg: S.t, alt: S.t, spd: S.t }; PL.altFrom = ac.alt; PL.hdgAtc = false; PL.liftT = S.t;
  PL.ap = false; PL.apAuto = true; ac.vs = 1800; ac.bank = 0;
  plScore(15, `Airborne off runway ${ac.depRwy || depRw(ac)}`);
  plFlash('Positive climb · hand-fly, or press AP', 'ok');
  plRender(true);
}
function plSetAp(on, msg){
  const ac = PL.ac; PL.ap = on;
  if (on && ac && !ac.ground) {
    const P = PL.mcp;
    // engaging: hold what it is doing now if nothing better is selected
    if (P.lat === 'HDG') P.hdg = P.hdg ?? Math.round(ac.hdg);
    if (Math.abs(ac.vs) > 300 && Math.sign(P.alt - ac.alt) !== Math.sign(ac.vs)) { P.alt = Math.round(ac.alt/100)*100; }
  }
  if (!on) { PL.man = { vs: PL.ac ? PL.ac.vs : 0 }; PL.apAuto = false; }
  plFlash(msg || (on ? 'AP1 engaged' : 'Autopilot off · you have control'), on ? 'ok' : 'warn');
  if (!on) plCallout('autopilot');
  plRender(true);
}

// ═════════════ score, radio, voice ═════════════
function plScore(pts, why){
  if (!pts && !why) return;
  PL.score += pts; PL.events.push({ t: S.t, pts, why });
  const n = $('plScore'); if (n) n.textContent = PL.score;
}
function plHear(who, text){
  const ac = PL.ac; if (!ac) return;
  const unit = who === 'atc' ? (aiCtx ? seatUnit(aiCtx.seat) : ac.unit()) : ac.cs;
  PL.radio.push({ who, unit, text, t: S.t }); if (PL.radio.length > 30) PL.radio.shift();
  if (who === 'atc') { plSpeak(`${spoken(ac.cs)}, ${text}`, 'atc'); PL.newAtc = performance.now(); }
  plRenderRadio();
}
let plVoices = [];
function plLoadVoices(){ try { plVoices = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)); } catch (e) {} }
try { speechSynthesis.addEventListener('voiceschanged', plLoadVoices); plLoadVoices(); } catch (e) {}
function plSpeak(text, kind){
  if (!PL.voice || S.paused) return;
  try {
    const u = new SpeechSynthesisUtterance(text.replace(/FL(\d+)/g, (m, a) => 'flight level ' + a.split('').map(d => DIG[d]).join(' ')));
    const vs = plVoices.length ? plVoices : (plLoadVoices(), plVoices);
    if (vs.length) u.voice = kind === 'gpws' ? vs[Math.min(1, vs.length - 1)] : vs[0];
    u.rate = kind === 'gpws' ? 1.35 : 1.12; u.pitch = kind === 'gpws' ? 0.7 : 1;
    if (kind === 'gpws') speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch (e) {}
}
function plCallout(w){ plSpeak(w, 'gpws'); }

// ═════════════ entering and leaving the seat ═════════════
function plEnter(ac){
  if (!ac || !S.acs.includes(ac)) return;
  if (PL.on) plLeave(true);
  Object.assign(PL, { on: true, ac, ap: true, toga: false, rot: false, togaWait: 0, init: false, clr: null, warned: {}, bust: false, score: 0, events: [],
    radio: [], landing: null, done: null, parked: false, follow: true, autoZoom: true, camSet: null, ra: null, liftT: null, apAuto: true, handed: false, rolled: false, man: null, navHdg: null, gaOwn: false, stall: 0 });
  PL.mcp = { spd: null, hdg: Math.round(ac.hdg) || 360, alt: plClrAlt(ac) ?? (ac.ground ? sidTop(ac) : Math.round(ac.alt/100)*100), vs: 0, lat: 'NAV', vmode: 'ALT' };
  if (ac.state === 'TAKEOFF') { PL.toga = true; PL.rot = ac.ias > ac.perf.vr - 5; }
  if (!ac.ground && ac.state !== 'PRE') plInitAir(ac);
  // every controller position to the AI, for as long as you are flying (your own choice comes back when you leave)
  PL.prevSeats = { ...S.seats };
  for (const k of AI_SEATS) S.seats[k] = 'AI';
  ac.meSeat = null; ac.aiSeat = null;
  try { renderSeats(); } catch (e) {}
  S.sel = ac;
  try { if (phoneMQ.matches) setMTab('map'); } catch (e) {}
  document.querySelector('.app').classList.add('pilot');
  $('plHud').hidden = false; $('plPick').hidden = true; $('plDeb').hidden = true;
  if (S.speed > 2) { S.speed = 1; $('tgSpeed').textContent = '1×'; }
  S.paused = false; $('tgPause').textContent = 'Pause';
  requestAnimationFrame(() => { resize(); plSizePfd(); });
  sys(`You are flying ${ac.cs} (${ac.perf.name}). The AI controllers are working every position.`);
  plScore(0, `Took the controls of ${ac.cs}, ${plPhase(ac).toLowerCase()}`);
  if (ac.kind === 'DEP' && ac.ground && ac.state === 'PARKED') plFlash('On stand · call ready when you are', 'ok');
  else if (!ac.ground) plFlash('You have control · AP1 is on', 'ok');
  plRender(true); plRenderRadio();
}
function plLeave(quiet, keepDeb){
  if (!PL.on) { if (!keepDeb) $('plDeb').hidden = true; return; }
  const ac = PL.ac;
  PL.on = false; PL.ac = null; PL.want = null;
  if (PL.prevSeats) { for (const k of AI_SEATS) S.seats[k] = PL.prevSeats[k]; PL.prevSeats = null; try { renderSeats(); } catch (e) {} }
  if (ac && S.acs.includes(ac)) { ac.aiSeat = seatOf(ac); }   // the AI goes on working the flight you left
  document.querySelector('.app').classList.remove('pilot');
  $('plHud').hidden = true; if (!keepDeb) $('plDeb').hidden = true; $('plPick').hidden = true;
  try { speechSynthesis.cancel(); } catch (e) {}
  requestAnimationFrame(() => { resize(); });
  if (!quiet && ac) sys(`You have left the flight deck of ${ac.cs}; the AI controllers go on working it.`);
}
function plFinish(kind, why){
  if (!PL.on || PL.done) return;
  PL.done = { kind, why, t: S.t };
  plShowDebrief();
  if (kind !== 'handed') plLeave(true, true);   // the AI takes the flight on from here (a turnaround, the next leg)
}

// ═════════════ phases and labels ═════════════
function plPhase(ac){
  if (!ac) return '';
  const s = ac.state;
  if (s === 'PRE') return 'Inbound, not yet on frequency';
  if (ac.ground) {
    if (s === 'PARKED') return ac.kind === 'DEP' ? 'On stand' : 'Parked';
    if (s === 'READY') return 'Ready, waiting for start-up';
    if (s === 'PUSH' || /PULL/.test(s)) return 'Pushback';
    if (s === 'TAXI') return ac.kind === 'DEP' ? 'Taxiing out' : 'Taxiing in';
    if (s === 'HOLDPT') return 'Holding point';
    if (s === 'LINEUP') return 'Lining up';
    if (s === 'LINEDUP') return 'Lined up';
    if (s === 'TAKEOFF') return PL.toga ? 'Take-off roll' : 'Cleared for take-off';
    if (s === 'ROLLOUT' || s === 'ROLLED') return 'Landing roll';
    if (s === 'VACATING') return 'Vacating';
    if (s === 'ONSTAND') return 'On stand';
    return s.charAt(0) + s.slice(1).toLowerCase();
  }
  if (s === 'MISSED') return 'Missed approach';
  if (s === 'HOLDING' || ac.mode === 'HOLD') return 'Holding';
  if (s === 'FINAL' || ac.mode === 'FINAL') return 'Final approach';
  if (s === 'DIVERTING') return 'Diverting';
  if (ac.kind === 'DEP') return ac.handed ? 'En route' : 'Departure';
  return 'Arrival';
}

// ═════════════ the map: camera and your own aircraft's extras ═════════════
function plZoomWant(ac){
  const m = Math.min(W, H) || 600;
  if (ac.ground) return ['TAKEOFF', 'ROLLOUT', 'ROLLED'].includes(ac.state) ? m/2.6 : m/0.9;
  const agl = ac.alt - plGround(ac), I = plIls(ac);
  if (agl < 1500 && (I ? I.q.togo < 6 : ac.kind === 'DEP')) return m/5;
  if (agl < 4000) return m/12;
  return m/26;
}
function plCamera(up){
  const ac = PL.ac; if (!ac || !S.acs.includes(ac)) return;
  S.sel = ac;
  const cs = PL.camSet;
  if (cs && Math.abs(V.scale - cs.s) > cs.s*0.004) PL.autoZoom = false;
  if (!up && cs && (Math.abs(V.cx - cs.x) > 1e-7 || Math.abs(V.cy - cs.y) > 1e-7)) PL.follow = false;
  if (PL.autoZoom) { const w = plZoomWant(ac); V.scale = V.scale*Math.pow(w/V.scale, 0.06); }
  if (up) { V.cx = ac.x; V.cy = ac.y; PL.follow = true; }   // heading up always follows: the map turns about your aircraft
  else if (PL.follow) {
    const [t, b] = plFreeBand(), Yc = t + (b - t)*(ac.ground ? 0.5 : 0.6), trk = ac.ground ? ac.hdg : (ac.trk || ac.hdg);
    const lead = ac.ground ? 0 : Math.min(W, b - t)*0.22/V.scale;
    const x = ac.x + Math.sin(trk*D2R)*lead, y = ac.y + Math.cos(trk*D2R)*lead;
    V.cx = x; V.cy = IMY(MY(y) + (Yc - H/2)/V.scale);
  }
  PL.camSet = { x: V.cx, y: V.cy, s: V.scale };
  $('plFollow').classList.toggle('on', PL.follow && PL.autoZoom);
}
// the part of the map between the flight deck panels at the top and the FCU at the bottom
function plFreeBand(){
  const top = $('plTopBand'), fcu = $('plBottom');
  const t = top ? top.getBoundingClientRect().bottom - cv.getBoundingClientRect().top : 0;
  const b = fcu ? fcu.getBoundingClientRect().top - cv.getBoundingClientRect().top : H;
  return [clamp(t, 0, H*0.6), clamp(b, H*0.4, H)];
}
function plDrawMap(){
  const ac = PL.ac; if (!ac || !S.acs.includes(ac)) return;
  const X = sx(ac.x), Y = sy(ac.y), P = PL.mcp;
  cx.save();
  // where you will be in the next minute at this bank and speed (the trend arc)
  if (!ac.ground) {
    let x = ac.x, y = ac.y, h = ac.trk || ac.hdg; const tas = Math.max(ac.ias*(1 + ac.alt/1000*0.018), 60), rate = 1091/tas*Math.tan((ac.bank || 0)*D2R), v = (ac.gs || tas)/3600;
    cx.beginPath(); cx.moveTo(X, Y);
    for (let i = 0; i < 60; i += 2) { h += rate*2; x += Math.sin(h*D2R)*v*2; y += Math.cos(h*D2R)*v*2; cx.lineTo(sx(x), sy(y)); }
    cx.strokeStyle = 'rgba(120,255,140,.85)'; cx.lineWidth = 2; cx.setLineDash([]); cx.stroke();
    // the selected heading (a dashed cyan line) while the autopilot flies it
    if (PL.ap && P.lat === 'HDG') {
      const L = 400/V.scale; cx.beginPath(); cx.moveTo(X, Y); cx.lineTo(sx(ac.x + Math.sin(P.hdg*D2R)*L), sy(ac.y + Math.cos(P.hdg*D2R)*L));
      cx.strokeStyle = 'rgba(70,214,240,.9)'; cx.lineWidth = 1.5; cx.setLineDash([7, 6]); cx.stroke(); cx.setLineDash([]);
    }
  }
  // your aircraft: a ring round it
  cx.beginPath(); cx.arc(X, Y, 17, 0, Math.PI*2); cx.strokeStyle = 'rgba(255,214,10,.95)'; cx.lineWidth = 2; cx.stroke();
  cx.restore();
}

// ═════════════ the PFD ═════════════
let plPfdCv = null, plPfdCx = null, plPfdW = 0, plPfdH = 0;
function plSizePfd(){
  plPfdCv = $('plPfd'); if (!plPfdCv) return;
  const r = plPfdCv.getBoundingClientRect(), d = window.devicePixelRatio || 1;
  plPfdW = r.width; plPfdH = r.height; plPfdCv.width = Math.max(1, r.width*d); plPfdCv.height = Math.max(1, r.height*d);
  plPfdCx = plPfdCv.getContext('2d'); plPfdCx.setTransform(d, 0, 0, d, 0, 0);
}
window.addEventListener('resize', () => { if (PL.on) requestAnimationFrame(plSizePfd); });
function plPitch(ac){
  if (ac.ground) return ac.state === 'TAKEOFF' && PL.rot ? 7 : 0;
  const tas = Math.max(60, ac.ias*(1 + ac.alt/1000*0.018));
  const fpa = Math.atan2(ac.vs || 0, tas*101.27)*R2D, aoa = clamp(2.5 + (ac.perf.vapp + 25 - ac.ias)/9, 1, 11);
  return fpa + aoa;
}
function plPfd(){
  const g = plPfdCx, ac = PL.ac; if (!g || !ac) return;
  const w = plPfdW, h = plPfdH; if (w < 40) return;
  const P = PL.mcp, mono = `${Math.max(10, Math.round(w/26))}px ${FONT_D}`, monoS = `${Math.max(9, Math.round(w/32))}px ${FONT_D}`;
  g.clearRect(0, 0, w, h); g.fillStyle = '#05080b'; g.fillRect(0, 0, w, h);
  const fmaH = Math.round(h*0.13), hdgH = Math.round(h*0.13), top = fmaH + 2, bot = h - hdgH - 2, midY = (top + bot)/2;
  const spdX = 0, spdW = Math.round(w*0.19), altW = Math.round(w*0.2), vsW = Math.round(w*0.06), altX = w - altW - vsW, attX = spdW + 4, attW = altX - attX - 4, attC = attX + attW/2;
  // ── FMA (what the automation is doing)
  const I = plIls(ac), fin = ac.mode === 'FINAL';
  const spdM = ac.ground ? (ac.state === 'TAKEOFF' && PL.toga ? 'TOGA' : '') : 'SPEED';
  const latM = ac.ground ? (ac.state === 'TAKEOFF' ? 'RWY' : 'TAXI') : P.lat === 'LOC' || fin ? (I && I.rnp ? 'APP NAV' : 'LOC') : P.lat === 'HDG' ? 'HDG' : 'NAV';
  const vertM = ac.ground ? (ac.state === 'TAKEOFF' ? 'SRS' : '') : fin ? (I && I.rnp ? 'FINAL' : 'G/S') : P.vmode === 'VS' ? 'V/S' : Math.abs(P.alt - ac.alt) < 120 ? 'ALT' : P.alt > ac.alt ? 'CLB' : 'DES';
  const apM = ac.ground ? '' : PL.ap ? 'AP1' : 'MAN';
  const cols = [spdM, latM, vertM, apM], cw = w/4;
  g.font = `600 ${Math.max(10, Math.round(w/24))}px ${FONT_D}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  cols.forEach((t, i) => { g.fillStyle = i === 3 && !PL.ap && !ac.ground ? '#ffb020' : '#3fe08e'; g.fillText(t, cw*i + cw/2, fmaH/2); if (i) { g.fillStyle = '#2a333b'; g.fillRect(cw*i, 3, 1, fmaH - 6); } });
  g.fillStyle = '#2a333b'; g.fillRect(0, fmaH, w, 1);
  // ── attitude
  const pitch = plPitch(ac), bank = ac.bank || 0, ppd = (bot - top)/32;
  g.save(); g.beginPath(); g.rect(attX, top, attW, bot - top); g.clip();
  g.translate(attC, midY); g.rotate(-bank*D2R); g.translate(0, pitch*ppd);
  g.fillStyle = '#2f7fd0'; g.fillRect(-w, -h*3, w*2, h*3); g.fillStyle = '#8a5a2b'; g.fillRect(-w, 0, w*2, h*3);
  g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-w, 0); g.lineTo(w, 0); g.stroke();
  g.lineWidth = 1; g.font = monoS; g.fillStyle = '#fff';
  for (let p = -30; p <= 30; p += 2.5) { if (!p) continue; const y = -p*ppd, L = p % 10 === 0 ? attW*0.28 : p % 5 === 0 ? attW*0.16 : attW*0.07; g.beginPath(); g.moveTo(-L/2, y); g.lineTo(L/2, y); g.stroke(); if (p % 10 === 0) { g.textAlign = 'right'; g.fillText(Math.abs(p), -L/2 - 3, y); } }
  g.restore();
  // bank scale and pointer
  g.save(); g.beginPath(); g.rect(attX, top, attW, bot - top); g.clip(); g.translate(attC, midY);
  const rr = Math.min(attW, bot - top)*0.44; g.strokeStyle = '#fff'; g.lineWidth = 1.2;
  for (const a of [-45, -30, -20, -10, 0, 10, 20, 30, 45]) { const r1 = rr, r2 = rr + (a % 30 === 0 ? 8 : 5), t = (a - 90)*D2R; g.beginPath(); g.moveTo(Math.cos(t)*r1, Math.sin(t)*r1); g.lineTo(Math.cos(t)*r2, Math.sin(t)*r2); g.stroke(); }
  g.rotate(-bank*D2R); g.fillStyle = Math.abs(bank) > 33 ? '#ffb020' : '#ffd60a'; g.beginPath(); g.moveTo(0, -rr + 1); g.lineTo(-6, -rr + 10); g.lineTo(6, -rr + 10); g.closePath(); g.fill();
  g.restore();
  // flight director (green bars) while you fly by hand
  if (!PL.ap && !ac.ground) {
    const F = plFD(ac), dx = clamp((F.bank - bank)*2.2, -attW*0.4, attW*0.4), dy = clamp(-(F.vs - (ac.vs || 0))/60, -(bot - top)*0.4, (bot - top)*0.4);
    g.strokeStyle = '#3fe08e'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(attC + dx, midY - (bot - top)*0.3); g.lineTo(attC + dx, midY + (bot - top)*0.3); g.moveTo(attC - attW*0.3, midY + dy); g.lineTo(attC + attW*0.3, midY + dy); g.stroke();
  }
  // the aircraft symbol
  g.strokeStyle = '#000'; g.fillStyle = '#ffd60a'; g.lineWidth = 1;
  const ws = attW*0.16; g.fillRect(attC - ws - 22, midY - 2, ws, 5); g.fillRect(attC + 22, midY - 2, ws, 5); g.fillRect(attC - 3, midY - 3, 6, 6);
  // ILS deviation (magenta diamonds), from 25 NM in
  if (I) {
    const dd = attW*0.13, ddv = (bot - top)*0.13;
    g.fillStyle = '#fff'; for (const k of [-2, -1, 1, 2]) { g.beginPath(); g.arc(attC + k*dd, bot - 10, 2.2, 0, Math.PI*2); g.fill(); g.beginPath(); g.arc(attX + attW - 10, midY + k*ddv, 2.2, 0, Math.PI*2); g.fill(); }
    const dia = (x, y, s) => { g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s, y); g.lineTo(x, y + s); g.lineTo(x - s, y); g.closePath(); g.fill(); };
    g.fillStyle = '#ff4fd8'; dia(attC - I.locDots*dd, bot - 10, 6); if (!I.rnp) dia(attX + attW - 10, midY - I.gsDots*ddv, 6);
    g.font = monoS; g.textAlign = 'left'; g.fillStyle = '#ff4fd8'; g.fillText(`${I.rnp ? 'RNP' : 'ILS'} ${I.rw} ${I.q.togo.toFixed(1)}NM`, attX + 4, top + 10);
  }
  // radio altitude, close to the ground
  const agl = Math.round(ac.alt - plGround(ac));
  if (!ac.ground && agl < 2500) { g.font = `600 ${Math.max(12, Math.round(w/18))}px ${FONT_D}`; g.textAlign = 'center'; g.fillStyle = agl < 400 ? '#ffb020' : '#3fe08e'; g.fillText(Math.max(0, agl), attC, bot - 26); }
  // warnings across the attitude
  const warn = plWarn(ac);
  if (warn) { g.font = `700 ${Math.max(12, Math.round(w/17))}px ${FONT_L}`; g.textAlign = 'center'; g.fillStyle = warn[1]; g.fillText(warn[0], attC, top + (bot - top)*0.24); }
  // ── speed tape
  const ias = ac.ias || 0, kpp = (bot - top)/90;
  g.save(); g.beginPath(); g.rect(spdX, top, spdW, bot - top); g.clip(); g.fillStyle = '#1b232b'; g.fillRect(spdX, top, spdW, bot - top);
  const Pf = ac.perf;
  if (!ac.ground) { const yv = midY - (Pf.vapp - 12 - ias)*kpp; g.fillStyle = 'rgba(255,176,32,.7)'; g.fillRect(spdW - 5, yv, 4, bot - yv); const ys = midY - (Pf.vapp - 28 - ias)*kpp; g.fillStyle = '#e0362c'; g.fillRect(spdW - 5, ys, 4, bot - ys); }
  g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.font = monoS; g.textAlign = 'right';
  for (let s = Math.floor((ias - 50)/10)*10; s <= ias + 50; s += 10) { if (s < 0) continue; const y = midY - (s - ias)*kpp; g.beginPath(); g.moveTo(spdW - 10, y); g.lineTo(spdW - 2, y); g.stroke(); if (s % 20 === 0) g.fillText(s, spdW - 13, y); }
  const ts = ac.ground ? (ac.state === 'TAKEOFF' ? Pf.vr : null) : (P.spd ?? plManagedSpd(ac));
  if (ts != null) { const y = clamp(midY - (ts - ias)*kpp, top + 4, bot - 4); g.fillStyle = ac.ground ? '#3fe08e' : P.spd != null ? '#46d6f0' : '#ff4fd8'; g.beginPath(); g.moveTo(spdW - 1, y); g.lineTo(spdW - 9, y - 5); g.lineTo(spdW - 9, y + 5); g.closePath(); g.fill(); }
  g.restore();
  g.fillStyle = '#05080b'; g.strokeStyle = '#ffd60a'; g.lineWidth = 1.5; g.fillRect(spdX + 2, midY - 11, spdW - 8, 22); g.strokeRect(spdX + 2, midY - 11, spdW - 8, 22);
  g.fillStyle = '#fff'; g.font = `600 ${Math.max(12, Math.round(w/20))}px ${FONT_D}`; g.textAlign = 'center'; g.fillText(Math.round(ias), spdX + (spdW - 6)/2, midY + 1);
  { const t = ac.ground ? 'GS ' + Math.round(ac.gs || 0) : P.spd != null ? String(P.spd) : String(Math.round(plManagedSpd(ac)));
    g.fillStyle = '#05080b'; g.fillRect(spdX, top, spdW - 4, 15); g.font = monoS; g.fillStyle = ac.ground ? '#3fe08e' : P.spd != null ? '#46d6f0' : '#ff4fd8'; g.fillText(t, (spdW - 4)/2, top + 8); }
  // ── altitude tape
  const alt = ac.alt, fpp = (bot - top)/1100;
  g.save(); g.beginPath(); g.rect(altX, top, altW, bot - top); g.clip(); g.fillStyle = '#1b232b'; g.fillRect(altX, top, altW, bot - top);
  { const yg = midY - (plGround(ac) - alt)*fpp; if (yg < bot) { g.fillStyle = '#6b4520'; g.fillRect(altX, yg, altW, bot - yg); } }
  g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.font = monoS; g.textAlign = 'left';
  for (let a = Math.floor((alt - 600)/100)*100; a <= alt + 600; a += 100) { const y = midY - (a - alt)*fpp; g.beginPath(); g.moveTo(altX, y); g.lineTo(altX + (a % 500 === 0 ? 10 : 5), y); g.stroke(); if (a % 200 === 0) g.fillText(String(Math.round(a/100)).padStart(3, '0'), altX + 13, y); }
  if (!ac.ground) { const y = clamp(midY - (P.alt - alt)*fpp, top + 4, bot - 4); g.fillStyle = '#46d6f0'; g.fillRect(altX, y - 5, 5, 10); }
  { const ca = PL.clr && plClrAlt(PL.clr); if (ca != null && !ac.ground) { const y = midY - (ca - alt)*fpp; if (y > top && y < bot) { g.strokeStyle = '#ff4fd8'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(altX, y); g.lineTo(altX + altW, y); g.stroke(); g.setLineDash([]); } } }
  g.restore();
  g.fillStyle = '#05080b'; g.strokeStyle = '#ffd60a'; g.lineWidth = 1.5; g.fillRect(altX + 2, midY - 11, altW - 4, 22); g.strokeRect(altX + 2, midY - 11, altW - 4, 22);
  g.fillStyle = '#fff'; g.font = `600 ${Math.max(11, Math.round(w/22))}px ${FONT_D}`; g.textAlign = 'center'; g.fillText(Math.round(alt/10)*10, altX + altW/2, midY + 1);
  if (!ac.ground) { g.fillStyle = '#05080b'; g.fillRect(altX, top, altW, 15); g.font = monoS; g.fillStyle = '#46d6f0'; g.fillText(P.alt, altX + altW/2, top + 8); }
  // ── vertical speed
  { const vs = ac.vs || 0, vy = clamp(-Math.sign(vs)*Math.sqrt(Math.abs(vs)/6000)*(bot - top)/2, -(bot - top)/2 + 4, (bot - top)/2 - 4), vx = altX + altW + 2;
    g.fillStyle = '#1b232b'; g.fillRect(vx, top, vsW, bot - top); g.strokeStyle = Math.abs(vs) > 6000 || (!ac.ground && agl < 1000 && vs < -1200) ? '#ffb020' : '#3fe08e'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(vx, midY); g.lineTo(vx + vsW - 1, midY + vy); g.stroke();
    if (Math.abs(vs) > 200) { g.save(); g.font = `${Math.max(8, Math.round(w/36))}px ${FONT_D}`; g.fillStyle = '#3fe08e'; g.textAlign = 'right'; g.fillText(Math.round(Math.abs(vs)/100), vx + vsW - 1, vs > 0 ? top + 8 : bot - 6); g.restore(); } }
  // ── heading tape
  g.save(); const hy = h - hdgH; g.beginPath(); g.rect(attX - 6, hy, attW + 12, hdgH); g.clip(); g.fillStyle = '#1b232b'; g.fillRect(attX - 6, hy, attW + 12, hdgH);
  const hd = ac.hdg, dpp = attW/60; g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.font = monoS; g.textAlign = 'center';
  for (let a = Math.floor((hd - 35)/5)*5; a <= hd + 35; a += 5) { const x = attC + angDiff(hd, norm(a))*dpp; g.beginPath(); g.moveTo(x, hy); g.lineTo(x, hy + (a % 10 === 0 ? 8 : 4)); g.stroke(); if (a % 10 === 0) g.fillText(pl3(a).slice(0, 2), x, hy + hdgH*0.65); }
  if (!ac.ground) {
    const bx = attC + clamp(angDiff(hd, P.hdg), -32, 32)*dpp; g.fillStyle = '#46d6f0'; g.beginPath(); g.moveTo(bx, hy + 1); g.lineTo(bx - 5, hy + 7); g.lineTo(bx + 5, hy + 7); g.closePath(); g.fill();
    const tx = attC + clamp(angDiff(hd, ac.trk || hd), -32, 32)*dpp; g.strokeStyle = '#3fe08e'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(tx, hy + 2); g.lineTo(tx + 4, hy + 6); g.lineTo(tx, hy + 10); g.lineTo(tx - 4, hy + 6); g.closePath(); g.stroke();
  }
  g.restore();
  g.fillStyle = '#ffd60a'; g.fillRect(attC - 1, h - hdgH - 4, 2, 8);
  g.fillStyle = '#05080b'; g.strokeStyle = '#ffd60a'; g.lineWidth = 1; g.fillRect(attC - 18, h - 15, 36, 14); g.strokeRect(attC - 18, h - 15, 36, 14);
  g.fillStyle = '#fff'; g.font = monoS; g.fillText(pl3(hd), attC, h - 8);
}
// the master warnings: stall, sink rate, terrain, traffic, overspeed
function plWarn(ac){
  if (!ac || ac.ground) return null;
  const agl = ac.alt - plGround(ac), vs = ac.vs || 0;
  if (PL.stall && S.t - PL.stall < 2) return ['STALL', '#ff4040'];
  if (agl < 2000 && vs < -Math.max(1500, agl*1.4) && agl > 30) return ['PULL UP', '#ff4040'];
  if (agl < 1000 && vs < -1300 && agl > 30) return ['SINK RATE', '#ffb020'];
  const T = plTraffic(ac); if (T) return [T.d < 1.5 && T.dz < 600 ? 'TRAFFIC · TRAFFIC' : 'TRAFFIC', T.d < 1.5 && T.dz < 600 ? '#ff4040' : '#ffb020'];
  if (ac.ias > (ac.alt < 9900 ? 260 : ac.perf.cruise + 20)) return ['SPEED', '#ffb020'];
  return null;
}
function plTraffic(ac){
  let best = null;
  for (const o of S.acs) { if (o === ac || o.ground || o.state === 'PRE') continue; const d = dist(ac.x, ac.y, o.x, o.y), dz = Math.abs(o.alt - ac.alt); if (d < 3 && dz < 1000 && (!best || d < best.d)) best = { o, d, dz }; }
  return best;
}
// radio altitude calls (hand-flown or not): 1000, 500, 100, 50, 40, 30, 20, 10
function plCallouts(ac){
  if (!ac || ac.ground || ac.kind !== 'ARR') { PL.ra = null; return; }
  const agl = ac.alt - plGround(ac), I = plIls(ac);
  if (!I || I.q.togo > 6 || (ac.vs || 0) > -100) { PL.ra = agl; return; }
  const prev = PL.ra; PL.ra = agl; if (prev == null) return;
  for (const c of [1000, 500, 100, 50, 40, 30, 20, 10]) if (prev > c && agl <= c) { plCallout(c === 1000 ? 'one thousand' : c === 500 ? 'five hundred' : c === 100 ? 'hundred' : String(c)); break; }
  if (prev > 200 && agl <= 200 && ac.ctl === false) plFlash('No landing clearance yet', 'warn');
}

// ═════════════ the HUD: DOM ═════════════
const PL_SVG = {
  x: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  plane: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.8c.8 0 1.3.9 1.3 2v4l6.2 3.6v1.7l-6.2-1.9v3.6l1.9 1.4v1.3L10 16.6l-3.2.9v-1.3l1.9-1.4v-3.6l-6.2 1.9v-1.7l6.2-3.6v-4c0-1.1.5-2 1.3-2z" fill="currentColor"/></svg>',
};
function plBuild(){
  const wrap = document.querySelector('.scopewrap'); if (!wrap || $('plHud')) return;
  const hud = document.createElement('div'); hud.className = 'plhud'; hud.id = 'plHud'; hud.hidden = true;
  hud.innerHTML = `
  <div class="pl-topband" id="plTopBand">
    <div class="pl-top">
      <button type="button" class="pl-leave" id="plLeave" title="Leave the flight deck (the AI controllers go on working the flight)">${PL_SVG.x}<span>Leave</span></button>
      <div class="pl-id"><b id="plCs"></b><span id="plPhase"></span></div>
      <span class="pl-grow"></span>
      <div class="pl-sc" title="Your score for this flight"><span>Score</span><b id="plScore">0</b></div>
      <button type="button" id="plPause" title="Pause (space)">Pause</button>
      <button type="button" id="plSpd" title="Simulation speed">1×</button>
      <button type="button" id="plVoice" class="on" title="Hear ATC and the radio-altitude callouts">Voice</button>
    </div>
    <div class="pl-radio" id="plRadio" title="Your frequency (tap for more)"></div>
    <div class="pl-row">
      <canvas class="pl-pfd" id="plPfd" aria-label="Primary flight display"></canvas>
      <div class="pl-side">
        <div class="pl-clr" id="plClr"></div>
        <div class="pl-flash" id="plFlash" hidden></div>
      </div>
    </div>
  </div>
  <div class="pl-cam">
    <button type="button" id="plUp" title="Map orientation: north up, or your heading up">North ↑</button>
    <button type="button" id="plFollow" class="on" title="Follow your aircraft at the zoom that suits the phase of flight">Follow</button>
  </div>
  <div class="pl-bottom" id="plBottom">
    <div class="pl-act" id="plAct"></div>
    <div class="pl-stick" id="plStick" hidden title="Side-stick: drag to bank and to climb or descend; let go to hold"><i id="plKnob"></i><span class="pl-sl">CLIMB ▲</span></div>
    <div class="pl-fcu" id="plFcu">
      <div class="pl-k" data-k="spd"><span class="pl-kl">SPD</span><button type="button" data-d="-1" aria-label="Slower">−</button><button type="button" class="pl-kv" data-v title="Tap: managed or selected speed"></button><button type="button" data-d="1" aria-label="Faster">+</button></div>
      <div class="pl-k" data-k="hdg"><span class="pl-kl">HDG</span><button type="button" data-d="-1" aria-label="Turn left">−</button><button type="button" class="pl-kv" data-v title="Tap: fly the selected heading"></button><button type="button" data-d="1" aria-label="Turn right">+</button></div>
      <div class="pl-k" data-k="alt"><span class="pl-kl">ALT</span><button type="button" data-d="-1" aria-label="Lower">−</button><button type="button" class="pl-kv" data-v title="The altitude the autopilot climbs or descends to"></button><button type="button" data-d="1" aria-label="Higher">+</button></div>
      <div class="pl-k" data-k="vs"><span class="pl-kl">V/S</span><button type="button" data-d="-1" aria-label="Descend faster">−</button><button type="button" class="pl-kv" data-v title="Tap: back to a managed climb or descent"></button><button type="button" data-d="1" aria-label="Climb faster">+</button></div>
      <div class="pl-modes">
        <button type="button" id="plAp" title="Autopilot on or off (A)">AP</button>
        <button type="button" id="plNav" title="NAV: fly the cleared route, SID or STAR">NAV</button>
        <button type="button" id="plSet" title="Set the FCU to what ATC last cleared">Set ATC</button>
      </div>
    </div>
  </div>`;
  wrap.appendChild(hud);
  const pick = document.createElement('div'); pick.className = 'pl-modal'; pick.id = 'plPick'; pick.hidden = true;
  pick.innerHTML = `<div class="pl-card"><div class="pl-ch"><div><div class="pl-eye">Fly</div><h3>Pick a flight to fly</h3></div><button type="button" class="pl-x" id="plPickX" aria-label="Close">${PL_SVG.x}</button></div>
    <p class="pl-fine">The AI controllers will work every position while you fly, and the rest of the traffic carries on round you. Departures start on the stand; arrivals start where they are now.</p>
    <div class="pl-list" id="plList"></div>
    <details class="pl-help"><summary>How to fly</summary>
      <ul>
        <li><b>On the ground</b> the AI Ground and Tower controllers taxi you. Call ready on the stand; when you are cleared for take-off press <b>TOGA</b>, then <b>Rotate</b> at V<sub>R</sub>.</li>
        <li><b>The FCU</b> (bottom) sets speed, heading, altitude and vertical speed for the autopilot. <b>NAV</b> flies the cleared route, SID or STAR; <b>Set ATC</b> copies the last clearance. ATC notices if you don't do what they cleared.</li>
        <li><b>The approach</b> is captured on its own once you are cleared for it and heading for the final. Turn the autopilot off (<b>AP</b>) and land it yourself on the side-stick: centred it holds your bank and climb or descent; follow the green flight director bars and the magenta ILS diamonds.</li>
        <li><b>Keyboard</b>: arrows fly the stick (↓ pulls the nose up), A autopilot, Enter TOGA / Rotate, G go around.</li>
      </ul></details></div>`;
  wrap.appendChild(pick);
  const deb = document.createElement('div'); deb.className = 'pl-modal'; deb.id = 'plDeb'; deb.hidden = true;
  deb.innerHTML = `<div class="pl-card"><div class="pl-ch"><div><div class="pl-eye" id="plDebEye">Debrief</div><h3 id="plDebT"></h3></div><button type="button" class="pl-x" id="plDebX" aria-label="Close">${PL_SVG.x}</button></div>
    <div class="pl-big" id="plDebBig"></div><div class="pl-ev" id="plDebEv"></div>
    <div class="pl-btns"><button type="button" class="pl-go" id="plAgain">Fly another</button><button type="button" id="plWatch">Keep flying</button><button type="button" id="plBack">Back to the console</button></div></div>`;
  wrap.appendChild(deb);
  plWire();
}
function plWire(){
  $('plLeave').onclick = () => plLeave();
  $('plPause').onclick = () => { $('tgPause').click(); plRender(true); };
  $('plSpd').onclick = () => { $('tgSpeed').click(); plRender(true); };
  $('plVoice').onclick = () => { PL.voice = !PL.voice; if (!PL.voice) try { speechSynthesis.cancel(); } catch (e) {} plRender(true); };
  $('plFollow').onclick = () => { PL.follow = true; PL.autoZoom = true; PL.camSet = null; };
  $('plUp').onclick = () => { PL.up = !PL.up; PL.upH = null; PL.follow = true; PL.camSet = null; GLAYER.key = ''; try { localStorage.setItem('cw-pl-up', PL.up ? '1' : '0'); } catch (e) {} plRender(true); };
  $('plRadio').onclick = () => $('plRadio').classList.toggle('open');
  $('plAp').onclick = () => { if (PL.ac && !PL.ac.ground) plSetAp(!PL.ap); };
  $('plNav').onclick = () => { PL.mcp.lat = 'NAV'; PL.navHdg = null; plRender(true); };
  $('plSet').onclick = plSetAtc;
  $('plPickX').onclick = () => { $('plPick').hidden = true; PL.want = null; };
  $('plDebX').onclick = $('plWatch').onclick = () => { $('plDeb').hidden = true; };
  $('plAgain').onclick = () => { plLeave(true); plOpenPick(); };
  $('plBack').onclick = () => { plLeave(); $('plDeb').hidden = true; };
  // the FCU knobs: tap for a step, hold to keep turning
  document.querySelectorAll('#plFcu .pl-k').forEach(k => {
    const key = k.dataset.k;
    k.querySelectorAll('[data-d]').forEach(b => {
      let tm = null, n = 0;
      const go = () => { plKnob(key, +b.dataset.d, n++); };
      const stop = () => { clearTimeout(tm); tm = null; };
      b.addEventListener('pointerdown', e => { e.preventDefault(); n = 0; go(); const rep = () => { tm = setTimeout(() => { go(); rep(); }, n < 4 ? 260 : 90); }; rep(); });
      for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, stop);
      b.addEventListener('click', e => e.preventDefault());
    });
    k.querySelector('[data-v]').onclick = () => plKnobPush(key);
  });
  // the side-stick
  const st = $('plStick'), knob = $('plKnob');
  let sid = null;
  const set = e => { const r = st.getBoundingClientRect(), R = r.width/2; let x = (e.clientX - r.left - R)/R*1.25, y = (e.clientY - r.top - R)/R*1.25; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
    PL.stick.x = x; PL.stick.y = PL.invert ? y : -y; PL.stick.t = performance.now(); PL.stick.touch = true; knob.style.transform = `translate(${x*R*0.62}px, ${y*R*0.62}px)`; };
  st.addEventListener('pointerdown', e => { e.preventDefault(); sid = e.pointerId; st.setPointerCapture(sid); set(e); });
  st.addEventListener('pointermove', e => { if (e.pointerId === sid) set(e); });
  const rel = e => { if (e.pointerId !== sid) return; sid = null; PL.stick.x = 0; PL.stick.y = 0; PL.stick.touch = false; knob.style.transform = ''; };
  st.addEventListener('pointerup', rel); st.addEventListener('pointercancel', rel);
  // keyboard: arrows are the stick (down pulls the nose up, as in a flight simulator), A the autopilot, Enter TOGA / Rotate, G go around
  addEventListener('keydown', e => {
    if (!PL.on || document.body.dataset.route !== 'sim' || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    const k = e.key; let used = true;
    if (/^Arrow/.test(k)) PL.keys[k] = true;
    else if (k === 'a' || k === 'A') { if (PL.ac && !PL.ac.ground) plSetAp(!PL.ap); }
    else if (k === 'Enter') plActMain();
    else if (k === 'g' || k === 'G') plGoAround();
    else if (k === '1' || k === '2' || k === '3' || k === '/' || k === 't' || k === 'T') { }
    else used = false;
    if (used) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  addEventListener('keyup', e => { if (/^Arrow/.test(e.key) && PL.keys[e.key]) { PL.keys[e.key] = false; } }, true);
}
function plStickNow(){
  const K = PL.keys, kx = (K.ArrowRight ? 1 : 0) - (K.ArrowLeft ? 1 : 0), ky = (K.ArrowDown ? 1 : 0) - (K.ArrowUp ? 1 : 0);
  if (kx || ky) { PL.stick.t = performance.now(); return { x: kx*0.7, y: ky*0.6 }; }
  return PL.stick;
}
function plKnob(key, d, n){
  const P = PL.mcp, ac = PL.ac; if (!ac) return;
  if (key === 'spd') { const base = P.spd ?? Math.round(plManagedSpd(ac)/5)*5; P.spd = clamp(base + d*(n > 6 ? 10 : 5), Math.round(ac.perf.vapp - 10), Math.round(ac.perf.cruise)); }
  if (key === 'hdg') { if (P.lat !== 'HDG') { P.hdg = Math.round(ac.hdg/5)*5 || 360; P.lat = 'HDG'; } P.hdg = norm(Math.round(P.hdg + d*(n > 8 ? 10 : 5))) || 360; }
  if (key === 'alt') { const st = n > 6 ? 1000 : 500; P.alt = clamp(Math.round((P.alt + d*st)/st)*st, 1000, 41000); if (P.vmode === 'VS' && Math.sign(P.alt - ac.alt) !== Math.sign(P.vs)) P.vmode = 'ALT'; }
  if (key === 'vs') { const cur = P.vmode === 'VS' ? P.vs : Math.round((ac.vs || 0)/100)*100; P.vs = clamp(cur + d*(n > 6 ? 500 : 100), -5000, 5000); P.vmode = 'VS'; if (Math.abs(P.alt - ac.alt) < 150 && P.vs) P.alt = Math.round((ac.alt + Math.sign(P.vs)*1000)/500)*500; }
  plRender(true);
}
function plKnobPush(key){
  const P = PL.mcp, ac = PL.ac; if (!ac) return;
  if (key === 'spd') P.spd = P.spd == null ? Math.round(ac.ias/5)*5 : null;
  if (key === 'hdg') P.lat = 'HDG';
  if (key === 'vs') P.vmode = 'ALT';
  plRender(true);
}
// copy what ATC last cleared into the FCU
function plSetAtc(){
  const ac = PL.ac, C = PL.clr, P = PL.mcp; if (!ac || !C) return;
  if (C.mode === 'HDG' && C.tgtHdg != null && PL.hdgAtc) { P.lat = 'HDG'; P.hdg = C.tgtHdg; }
  else if (C.mode === 'FINAL') P.lat = 'LOC';
  else P.lat = 'NAV';
  const ca = plClrAlt(C); if (ca != null && C.mode !== 'FINAL') { P.alt = ca; P.vmode = 'ALT'; }
  P.spd = C.spdAssigned && C.tgtSpd ? C.tgtSpd : null;
  plFlash('FCU set to the clearance', 'ok'); plRender(true);
}
function plGoAround(){
  const ac = PL.ac; if (!ac || ac.ground || ac.kind !== 'ARR' || ac.state === 'MISSED') return;
  PL.gaOwn = true; goAround(ac, 'going around');
  if (!PL.ap) { ac.vs = Math.max(ac.vs || 0, 1500); }
}
function plActMain(){
  const ac = PL.ac; if (!ac) return;
  if (ac.state === 'TAKEOFF' && !PL.toga) plToga(false);
  else if (ac.state === 'TAKEOFF' && PL.toga && !PL.rot && ac.ias >= ac.perf.vr - 6) plRotate(false);
  else if (ac.state === 'PARKED' && ac.kind === 'DEP') plCallReady();
}
function plCallReady(){
  const ac = PL.ac; if (!ac || ac.state !== 'PARKED') return;
  if (ac.tow && ac.tow.at > S.t) { ac.tow = null; }
  ac.reqAt = Math.min(ac.reqAt ?? S.t, S.t + 1); PL.called = true; plFlash('Calling Ground for start-up', 'ok'); plRender(true);
}
let plFlashT = null;
function plFlash(text, kind){
  const n = $('plFlash'); if (!n) return;
  n.textContent = text; n.className = 'pl-flash ' + (kind || ''); n.hidden = false;
  clearTimeout(plFlashT); plFlashT = setTimeout(() => { n.hidden = true; }, 4200);
}
const plEsc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function plRenderRadio(){
  const n = $('plRadio'); if (!n || !PL.ac) return;
  const L = PL.radio.slice(-8);
  n.innerHTML = L.length ? L.map((r, i) => `<div class="pl-rl ${r.who}${i === L.length - 1 ? ' last' : ''}"><b>${plEsc(r.who === 'atc' ? r.unit : 'You')}</b><span>${plEsc(r.text)}</span></div>`).join('')
    : `<div class="pl-rl last"><b>${plEsc(PL.ac.unit())}</b><span>Listening on the frequency…</span></div>`;
}
let plSig = '';
function plRender(force){
  const ac = PL.ac; if (!PL.on || !ac) return;
  const P = PL.mcp, C = PL.clr || plClrOf(ac);
  $('plCs').textContent = `${ac.cs} · ${ac.perf.name}`;
  $('plPhase').textContent = `${plPhase(ac)}${ac.o && ac.kind === 'ARR' ? ' · from ' + ac.o : ac.d ? ' · to ' + ac.d : ''}`;
  $('plScore').textContent = PL.score;
  $('plPause').textContent = S.paused ? 'Resume' : 'Pause'; $('plPause').classList.toggle('on', S.paused);
  $('plSpd').textContent = (S.speed || 1) + '×'; $('plVoice').classList.toggle('on', PL.voice);
  $('plUp').textContent = PL.up ? 'Heading ↑' : 'North ↑'; $('plUp').classList.toggle('on', PL.up);
  // the clearance as ATC gave it
  const parts = [];
  if (ac.ground) {
    if (ac.cto) parts.push(['T/O', 'Cleared take-off ' + (ac.depRwy || depRw(ac))]);
    else if (ac.state === 'LINEUP' || ac.state === 'LINEDUP') parts.push(['RWY', 'Line up ' + depRw(ac)]);
    else if (ac.path && ac.path.pts) parts.push(['TAXI', ac.kind === 'DEP' ? 'Taxi to ' + (ac.hp || 'the runway') : 'Taxi to stand ' + (ac.stand ? ac.stand.id : '')]);
    if (ac.kind === 'DEP') parts.push(['ALT', plAltTxt(sidTop(ac))]);
  } else {
    if (C.mode === 'HDG' && PL.hdgAtc) parts.push(['HDG', pl3(C.tgtHdg)]);
    else if (C.mode === 'HOLD' && ac.hold) parts.push(['HOLD', ac.hold.name]);
    else if (C.mode === 'FINAL') parts.push(['APP', (ac.appId || ac.app || '')]);
    else if (ac.route && ac.route.length) parts.push(['NAV', '→ ' + ac.route[0]]);
    else if (C.mode === 'HDG') parts.push(['HDG', pl3(C.tgtHdg ?? ac.hdg)]);
    const ca = plClrAlt(C); if (ca != null && C.mode !== 'FINAL') parts.push(['ALT', plAltTxt(ca)]);
    if (C.spdAssigned && C.tgtSpd) parts.push(['SPD', C.tgtSpd + ' kt']);
    if (ac.app && C.mode !== 'FINAL') parts.push(['APP', 'Cleared ' + (APT.appName || 'approach') + ' ' + ac.app]);
    if (ac.ctl) parts.push(['LAND', 'Cleared to land ' + (ac.app || '')]);
  }
  const unit = seatOf(ac) ? seatUnit(seatOf(ac)) : ac.handed ? 'Next unit' : ac.unit();
  const clrH = `<div class="pl-ch2"><span>ATC</span><b>${plEsc(unit)}</b></div><div class="pl-cl">${parts.map(([k, v]) => `<span><i>${k}</i>${plEsc(v)}</span>`).join('') || '<span class="dim">No instructions yet</span>'}</div>`;
  // what you can do now
  let act = '';
  if (ac.state === 'PARKED' && ac.kind === 'DEP') act = PL.called || (ac.reqAt != null && ac.reqAt <= S.t + 2) ? `<div class="pl-note">Waiting for Ground: start-up and push will be called</div>` : `<button type="button" class="pl-big-b" data-act="ready">Call ready for start-up</button>`;
  else if (ac.state === 'TAKEOFF' && !PL.toga) act = `<button type="button" class="pl-big-b pulse" data-act="toga">TOGA · take-off thrust</button>`;
  else if (ac.state === 'TAKEOFF' && !PL.rot) act = `<button type="button" class="pl-big-b ${ac.ias >= ac.perf.vr - 6 ? 'pulse' : 'wait'}" data-act="rot">${ac.ias >= ac.perf.vr - 6 ? 'ROTATE' : `Rotate at V<sub>R</sub> ${ac.perf.vr} kt · ${Math.round(ac.ias)}`}</button>`;
  else if (ac.ground && ac.kind === 'DEP') act = `<div class="pl-note">${ac.state === 'LINEDUP' ? 'Lined up: waiting for take-off clearance' : 'The AI Ground controller is taxiing you: watch the frequency'}</div>`;
  else if (ac.ground && PL.landing) act = `<button type="button" class="pl-big-b" data-act="land">Landing report</button>`;
  else if (!ac.ground && ac.kind === 'ARR' && ac.state !== 'MISSED' && (C.mode === 'FINAL' || ac.app)) act = `<button type="button" class="pl-ga" data-act="ga">Go around</button>`;
  const sig = [clrH, act, ac.ground, PL.ap, P.lat, P.spd, P.hdg, P.alt, P.vs, P.vmode, S.paused, S.speed, PL.voice, PL.score, P.spd == null && Math.round(plManagedSpd(ac))].join('|');
  if (!force && sig === plSig) return;
  plSig = sig;
  $('plClr').innerHTML = clrH;
  const A = $('plAct'); A.innerHTML = act; A.querySelectorAll('[data-act]').forEach(b => b.onclick = () => { const k = b.dataset.act; if (k === 'ready') plCallReady(); else if (k === 'toga') plToga(false); else if (k === 'rot') plRotate(false); else if (k === 'ga') plGoAround(); else if (k === 'land') plShowLanding(); });
  // the FCU: only in the air
  const air = !ac.ground;
  $('plFcu').hidden = !air; $('plStick').hidden = !air || PL.ap;
  $('plHud').classList.toggle('manual', air && !PL.ap);
  const kv = k => document.querySelector(`#plFcu [data-k="${k}"] [data-v]`);
  kv('spd').innerHTML = P.spd != null ? `<b>${P.spd}</b>` : `<b class="mg">${Math.round(plManagedSpd(ac))}</b><em>•</em>`;
  kv('hdg').innerHTML = P.lat === 'HDG' ? `<b>${pl3(P.hdg)}</b>` : `<b class="dimv">${pl3(P.hdg)}</b><em>${P.lat === 'LOC' ? 'LOC' : 'NAV'}</em>`;
  kv('alt').innerHTML = `<b>${P.alt >= 10000 ? 'FL' + Math.round(P.alt/100) : P.alt}</b>`;
  kv('vs').innerHTML = P.vmode === 'VS' ? `<b>${P.vs > 0 ? '+' : ''}${P.vs}</b>` : `<b class="dimv">−−−−</b>`;
  $('plAp').classList.toggle('on', PL.ap); $('plAp').textContent = PL.ap ? 'AP1' : 'AP off';
  $('plNav').classList.toggle('on', P.lat === 'NAV' || P.lat === 'LOC');
}
function plShowLanding(){
  const L = PL.landing; if (!L) return;
  const n = $('plFlash'); if (!n) return;
  n.className = 'pl-flash ok'; n.hidden = false;
  n.innerHTML = L.auto ? `<b>Autoland, runway ${L.rw}</b><span>Hand-fly the last 1,000 ft for a landing score.</span>`
    : `<b>${L.grade} · ${L.sink} ft/min</b><span>${L.off} m off the centreline${L.dist != null ? ` · ${L.dist} m past the threshold` : ''} · ${L.crab}° crab</span>`;
  clearTimeout(plFlashT); plFlashT = setTimeout(() => { n.hidden = true; }, 9000);
}
function plShowDebrief(){
  const D = PL.done, ac = PL.ac; if (!D) return;
  $('plDebEye').textContent = ac ? `${ac.cs} · ${ac.perf.name}` : 'Debrief';
  $('plDebT').textContent = D.kind === 'crash' ? 'The flight ended in an accident' : D.kind === 'handed' ? 'Departure complete' : D.kind === 'stand' ? 'Arrived on stand' : 'Flight complete';
  const L = PL.landing;
  $('plDebBig').innerHTML = `<div><span>Score</span><b>${PL.score}</b></div>` + (L && !L.auto ? `<div><span>Touchdown</span><b>${L.sink}<small> ft/min</small></b></div><div><span>Centreline</span><b>${L.off}<small> m</small></b></div>` : '');
  $('plDebEv').innerHTML = PL.events.filter(e => e.pts).map(e => `<div class="${e.pts > 0 ? 'p' : 'n'}"><span>${zt(e.t).slice(0, 5)}</span><span>${plEsc(e.why)}</span><b>${e.pts > 0 ? '+' : ''}${e.pts}</b></div>`).join('') || '<p class="pl-fine">Nothing to report.</p>';
  $('plWatch').hidden = !(D.kind === 'handed' && ac && S.acs.includes(ac));
  $('plDeb').hidden = false;
}

// ── picking a flight
function plCands(){
  const out = [];
  for (const a of S.acs) {
    if (a.fxCct || a.vfr || a.handed || inHangar(a) || /^(VEH|TUG)/.test(a.cs)) continue;
    if (a.kind === 'DEP' && a.ground && ['PARKED', 'READY', 'PUSH', 'TAXI', 'HOLDPT', 'LINEUP', 'LINEDUP'].includes(a.state) && !(a.state === 'PARKED' && a.reqAt != null && a.reqAt - S.t > 45*60) && !(a.tow && a.state === 'PARKED')) {
      const mins = a.state === 'PARKED' && a.reqAt != null ? Math.max(0, Math.round((a.reqAt - S.t)/60)) : 0;
      out.push({ a, k: 'DEP', sort: mins, txt: a.state === 'PARKED' ? (mins ? `On stand ${a.stand ? a.stand.id : ''}, ready in ${mins} min` : `On stand ${a.stand ? a.stand.id : ''}, ready now`) : plPhase(a), to: a.d });
    }
    if (a.kind === 'ARR' && !a.ground && !['MISSED', 'DIVERTING'].includes(a.state) && a.mode !== 'FINAL') {
      const d = Math.hypot(a.x - RADAR_REF[0], a.y - RADAR_REF[1]);
      if (d > 8) out.push({ a, k: 'ARR', sort: d/4, txt: `${Math.round(d)} NM out, ${plAltTxt(a.alt)}${a.state === 'PRE' ? ', not yet on frequency' : ''}`, from: a.o });
    }
  }
  for (const f of S.sched) if (!f.spawned && (f.k === 'DEP' || f.k === 'ARR') && f.m*60 - S.t < 25*60 && f.m*60 - S.t > 0) out.push({ f, k: f.k, sort: (f.m*60 - S.t)/60, txt: `${f.k === 'DEP' ? 'Boards' : 'Arrives on radar'} in ${Math.max(1, Math.round((f.m*60 - S.t)/60))} min`, from: f.o, to: f.d, cs: f.cs, t: f.t });
  return out.sort((x, y) => x.sort - y.sort);
}
function plOpenPick(){
  if (!S.running) { $('setup').hidden = false; return; }
  const L = plCands(), row = c => {
    const cs = c.a ? c.a.cs : c.cs, t = c.a ? c.a.perf.name : (TYPES[c.t] ? TYPES[c.t].name : c.t), via = c.k === 'DEP' ? `to ${c.to || '—'}` : `from ${c.from || '—'}`;
    return `<button type="button" class="pl-fl ${c.k}" data-i="${L.indexOf(c)}"><span class="pl-fk">${c.k === 'DEP' ? 'DEP' : 'ARR'}</span><b>${plEsc(cs)}</b><span class="pl-ft">${plEsc(t)} · ${plEsc(via)}</span><span class="pl-fs">${plEsc(c.txt)}</span></button>`;
  };
  const dep = L.filter(c => c.k === 'DEP'), arr = L.filter(c => c.k === 'ARR');
  $('plList').innerHTML = (dep.length ? `<div class="pl-lh">Departures</div>${dep.slice(0, 12).map(row).join('')}` : '') + (arr.length ? `<div class="pl-lh">Arrivals</div>${arr.slice(0, 12).map(row).join('')}` : '')
    || '<p class="pl-fine">No flights to fly just now. Try a busier traffic setting, or wait a few minutes.</p>';
  $('plList').querySelectorAll('[data-i]').forEach(b => b.onclick = () => {
    const c = L[+b.dataset.i];
    if (c.a) { if (!S.acs.includes(c.a)) return plOpenPick(); plEnter(c.a); }
    else { c.f.plWant = c.f.cs; PL.want = c.f.cs; $('plList').innerHTML = `<p class="pl-fine">Waiting for <b>${plEsc(c.f.cs)}</b>: you will take its controls as soon as it ${c.k === 'DEP' ? 'is on the stand' : 'appears on radar'}. Speed up time to get there sooner.</p>`; }
  });
  $('plDeb').hidden = true; $('plPick').hidden = false;
}

// ── the loop: the PFD every frame, the panels four times a second
let plUiT = 0, plLastT = performance.now();
function plFrame(now){
  const dt = Math.min(0.25, (now - plLastT)/1000); plLastT = now;
  if (PL.on) {
    const ac = PL.ac;
    if (ac && !S.acs.includes(ac)) { if (!PL.done) plFinish(ac.kind === 'DEP' ? 'handed' : 'gone'); else plLeave(true, true); }
    if (ac && S.acs.includes(ac)) {
      if (plPfdW < 1 || (plPfdCv && Math.abs(plPfdCv.getBoundingClientRect().width - plPfdW) > 1)) plSizePfd();
      try { plPfd(); } catch (e) {}
      if (!S.paused) plCallouts(ac);
    }
    plUiT += dt; if (plUiT > 0.25) { plUiT = 0; try { plRender(); } catch (e) {} }
    if (PL.newAtc && performance.now() - PL.newAtc < 1500) $('plRadio').classList.add('new'); else $('plRadio').classList.remove('new');
  }
  requestAnimationFrame(plFrame);
}
plBuild();
requestAnimationFrame(plFrame);
// the way in: Fly on the map toolbar and in the session setup
for (const id of ['tgFly', 'tgFlyM']) { const b = $(id); if (b) b.addEventListener('click', () => plOpenPick()); }
{ const b = $('flyBtn'); if (b) b.onclick = () => { PL.pickAfter = true; $('startBtn').click(); }; }
S.listeners.push(ev => { if (ev === 'start' && PL.pickAfter) { PL.pickAfter = false; setTimeout(() => { step(0.01); plOpenPick(); }, 50); } });
window.__PL = PL; window.__plEnter = plEnter;
