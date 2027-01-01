// ═════════════ multiplayer: a shared session, peer to peer ═════════════
// One player hosts. The host's browser runs the simulation (everything in sim.js, ai.js, ...) and streams what it sees
// (every flight, the weather, the score, the radio log) to the others twice a second; the others render that stream
// with the normal screens and send back the instructions they type. Nothing is stored on a server: the browsers
// connect to each other over WebRTC (PeerJS), and the only thing a broker is asked for is the introduction, using the
// share code as the address.
//
// Positions: each of the four positions (Ground, Tower, Approach, Departure) belongs to the host, to an AI controller,
// or to one guest. The host hands them out; guests ask for a free one. A flight can only be instructed by whoever
// has the position it is currently with (ai.js seatOf), exactly as when you work it alone.
//
// Not shared (yet): ground vehicles, anything set from the host's menus (runway change, ATIS, weather), splitting a
// position in two (north / south Ground, Tower per runway pair).
(function () {
  const MP = window.MP = { role: null, code: '', me: 'host', own: {}, names: { host: 'Host' }, conns: {}, peer: null, conn: null, last: 0, cache: new Map(), snapAt: 0, split: {}, ver: 'pj1' };
  const CODE_CH = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', ID = c => 'cwatc-' + c.toLowerCase();
  const qs = new URLSearchParams(location.search);
  const SERVER = qs.get('mpserver');   // tests: ?mpserver=localhost:9000 talks to a local PeerJS server instead of the public broker
  const peerOpts = () => { const o = { debug: 0 }; if (SERVER) { const [h, p] = SERVER.split(':'); Object.assign(o, { host: h, port: +p, path: '/', secure: false }); } return o; };
  const $$ = id => document.getElementById(id);
  const SKIP = new Set(['perf', 'hist', 'track', 'stand', 'occ']);

  function loadPeerJs() {
    if (window.Peer) return Promise.resolve();
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      try { s.src = new URL('vendor/peerjs.min.js', new URL(SITE[SITE_HOST], location.href)).href; } catch (_) { s.src = 'vendor/peerjs.min.js'; }
      s.onload = res; s.onerror = () => rej(new Error('Could not load the connection library.')); document.head.appendChild(s);
    });
  }
  // ── what goes over the wire: plain values only (a flight holds references to its stand, its type, its track…)
  function ser(v, d) {
    if (v == null || typeof v === 'boolean' || typeof v === 'string') return v;
    if (typeof v === 'number') return isFinite(v) ? +v.toFixed(5) : null;
    if (typeof v === 'function' || v instanceof Set || v instanceof Map || d > 2) return undefined;
    if (Array.isArray(v)) { if (v.length > 80) return undefined; return v.map(x => { const y = ser(x, d + 1); return y === undefined ? null : y; }); }
    const o = {}; for (const k in v) { if (SKIP.has(k)) continue; const x = ser(v[k], d + 1); if (x !== undefined) o[k] = x; } return o;
  }
  function acFields(ac) { const o = {}; for (const k in ac) { if (SKIP.has(k)) continue; const x = ser(ac[k], 0); if (x !== undefined) o[k] = x; } o.$stand = ac.stand ? ac.stand.id : null; o.$t = ac.t; return o; }
  function globals(full) {
    return { t: S.t, speed: S.speed, paused: S.paused, rwy: S.rwy, depRwy: S.depRwy, atis: S.atis, mode: S.mode, start: S.start, wx: ser(S.wx, 0), score: ser(S.score, 0), xing: ser(S.xing, 0), lvpOn: !!S.lvpOn, emg: ser(S.emg, 1) || null, day: S.day, hour: S.hour, hf: typeof HELI !== 'undefined' && HELI.wire ? HELI.wire(full) : undefined };   // hf: the helicopters beyond the area (heli.js)
  }
  function snapshot(full) {
    const ac = {}, seen = new Set(); let n = 0;
    for (const a of S.acs) {
      seen.add(a.cs); const f = acFields(a);
      if (full) { ac[a.cs] = f; n++; continue; }
      const old = MP.cache.get(a.cs) || {}, nw = {}, d = {}; let ch = false;
      for (const k in f) { const j = JSON.stringify(f[k]); nw[k] = j; if (old[k] !== j) { d[k] = f[k]; ch = true; } }
      for (const k in old) if (!(k in nw)) { d[k] = null; ch = true; }
      MP.cache.set(a.cs, nw); if (ch) { ac[a.cs] = d; n++; }
    }
    const gone = [];
    if (!full) for (const cs of [...MP.cache.keys()]) if (!seen.has(cs)) { MP.cache.delete(cs); gone.push(cs); }
    return { t: 'snap', full: !!full, g: globals(full), ac, gone };
  }
  // a big picture is too big for one message (some browsers drop anything over ~16 kB): it goes in pieces of 6 flights
  function pieces(m) {
    const ks = Object.keys(m.ac), out = [];
    for (let i = 0; i < Math.max(1, ks.length); i += 6) { const part = {}; for (const k of ks.slice(i, i + 6)) part[k] = m.ac[k]; out.push({ t: 'snap', full: m.full && i === 0, g: i === 0 ? m.g : null, ac: part, gone: i === 0 ? m.gone : [] }); }
    return out;
  }
  function sendFull(c) { for (const p of pieces(snapshot(true))) send(c, p); }
  const send = (c, m) => { try { c.send(m); } catch (_) {} };
  const bcast = m => { for (const id in MP.conns) send(MP.conns[id], m); };
  // ── splitting a position: at an airport with several runways, Ground can be worked in two halves (by where the flight is
// on the airfield: north/south, or west/east, whichever way the stands spread) and Tower by runway group (the runways
// either side of the same dividing line). The line is the middle stand, so each half has about the same traffic.
function splitInfo() {
  if (MP._si !== undefined) return MP._si;
  try {
    if (!(RWYS.length > 1)) return MP._si = null;
    const xs = STANDS.map(s => s.p[0]).sort((a, b) => a - b), ys = STANDS.map(s => s.p[1]).sort((a, b) => a - b);
    const axis = ys[ys.length - 1] - ys[0] >= xs[xs.length - 1] - xs[0] ? 1 : 0, v = axis ? ys : xs, med = v[v.length >> 1];
    const names = axis ? ['North', 'South'] : ['West', 'East'];
    const rc = {}; for (const r of RWYS) { const c = r.rm(r.len / 2, 0); rc[r.id] = c[axis]; }
    return MP._si = { axis, med, names, rc };
  } catch (_) { return MP._si = null; }
}
const side = (si, v) => (si.axis ? v >= si.med : v < si.med) ? 'A' : 'B';
function subOf(ac, k) {
  const si = splitInfo(); if (!si) return 'A';
  if (ac.ground || k === 'GND') return side(si, si.axis ? ac.y : ac.x);
  let id; try { id = rwyOf(ac.kind === 'DEP' ? depRw(ac) : landRw(ac)).id; } catch (_) { return side(si, si.axis ? ac.y : ac.x); }
  return side(si, si.rc[id] != null ? si.rc[id] : (si.axis ? ac.y : ac.x));
}
const canSplit = k => (k === 'GND' || k === 'TWR') && !!splitInfo();
// the positions as they are now, a split one counted as its two halves
function entries() {
  const out = [], si = splitInfo();
  for (const k of AI_SEATS) {
    if (MP.split[k] && si) for (const sub of ['A', 'B']) out.push({ key: k + ':' + sub, seat: k, label: `${AI_NAME[k]} ${si.names[sub === 'A' ? 0 : 1]}`, unit: seatUnit(k) });
    else out.push({ key: k, seat: k, label: AI_NAME[k], unit: seatUnit(k) });
  }
  return out;
}
const labelOf = key => { const e = entries().find(x => x.key === key); return e ? e.label : key; };
function ownerOf(ac) { const k = seatOf(ac); if (!k) return null; return MP.split[k] ? MP.own[k + ':' + subOf(ac, k)] : MP.own[k]; }
// which of a flight's positions' owners it shows as belonging to: the AI controller's, the host's, or somebody's
function tag() {
  const hostSide = MP.role === 'host', me = MP.me;
  for (const k of AI_SEATS) {
    const os = entries().filter(e => e.seat === k).map(e => MP.own[e.key]);
    S.seats[k] = hostSide ? (os.every(o => o === 'AI') ? 'AI' : 'ME') : (os.some(o => o === me) ? 'ME' : 'AI');
  }
  for (const a of S.acs) {
    const k = seatOf(a); if (!k) { a.peer = false; if (!hostSide) a.aiSeat = a.meSeat = null; continue; }
    const o = ownerOf(a); a.peer = !!o && o !== 'AI' && o !== me;
    if (o === 'AI') { a.aiSeat = k; a.meSeat = null; } else if (o === me || (hostSide && o)) { a.meSeat = k; a.aiSeat = null; } else { a.aiSeat = k; a.meSeat = null; }
  }
}
const peerName = id => MP.names[id] || (id === 'host' ? 'Host' : 'Controller');
  const ownName = o => o === 'AI' ? 'AI' : peerName(o);

  // ── host ─────────────────────────────────────────────────────────────────────────────────────────────────
  function applyOwnersHost() {
    tag(); S.mpOwn = MP.own; try { renderSeats(); renderStrips(true); renderSel(); } catch (_) {} panel();
    bcast({ t: 'seats', own: MP.own, names: MP.names, split: MP.split });
  }
  async function host() {
    if (MP.role) return;
    if (!S.running) { sys('Start a session first, then open it to other controllers.', true); return; }
    status('Connecting…');
    try { await loadPeerJs(); } catch (e) { status(e.message, true); return; }
    for (let tries = 0; tries < 6; tries++) {
      const code = Array.from({ length: 5 }, () => CODE_CH[Math.floor(Math.random() * CODE_CH.length)]).join('');
      try { await new Promise((res, rej) => { const p = new Peer(ID(code), peerOpts()); p.on('open', () => { MP.peer = p; MP.code = code; res(); }); p.on('error', e => { try { p.destroy(); } catch (_) {} rej(e); }); }); break; }
      catch (e) { if (e && e.type === 'unavailable-id') continue; status('The connection service did not answer. Check the network and try again.', true); return; }
    }
    if (!MP.peer) { status('Could not get a code. Try again.', true); return; }
    MP.role = 'host'; MP.me = 'host'; MP.names = { host: MP.names.host || 'Host' };
    MP.own = {}; MP.split = {}; for (const k of AI_SEATS) MP.own[k] = S.seats[k] === 'AI' ? 'AI' : 'host';
    MP.peer.on('connection', c => {
      c.on('open', () => { MP.conns[c.peer] = c; MP.names[c.peer] = 'Controller ' + Object.keys(MP.conns).length; });
      c.on('data', m => hostGets(c, m));
      c.on('close', () => { delete MP.conns[c.peer]; for (const k in MP.own) if (MP.own[k] === c.peer) MP.own[k] = 'AI'; delete MP.names[c.peer]; if (MP.role === 'host') { applyOwnersHost(); sys(`A controller has left. Their position is back with the AI.`); } });
    });
    MP.peer.on('disconnected', () => { try { MP.peer.reconnect(); } catch (_) {} });
    MP.timer = setInterval(() => { tag(); if (!Object.keys(MP.conns).length) return; for (const p of pieces(snapshot(false))) bcast(p); }, 250);
    sys(`Session open. Share code ${MP.code}.`); panel(); button();
  }
  function hostGets(c, m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hi') {
      MP.names[c.peer] = String(m.name || '').slice(0, 20) || MP.names[c.peer];
      send(c, { t: 'welcome', icao: APT.icao, you: c.peer, own: MP.own, names: MP.names, split: MP.split, ver: MP.ver });
      sendFull(c); applyOwnersHost(); sys(`${peerName(c.peer)} has joined.`);
    } else if (m.t === 'claim' && entries().some(e => e.key === m.seat)) {
      if (MP.own[m.seat] !== 'AI') { send(c, { t: 'deny', text: `${labelOf(m.seat)} is already taken (${ownName(MP.own[m.seat])}).` }); return; }
      MP.own[m.seat] = c.peer; applyOwnersHost(); sys(`${peerName(c.peer)} is working ${labelOf(m.seat)}.`);
    } else if (m.t === 'release' && MP.own[m.seat] === c.peer) {
      MP.own[m.seat] = 'AI'; applyOwnersHost(); sys(`${peerName(c.peer)} has handed ${labelOf(m.seat)} to the AI.`);
    } else if (m.t === 'cmd' && typeof m.str === 'string') {
      const toks = m.str.trim().toUpperCase().split(/\s+/), ac = findAc(toks[0]) || findAc(m.sel);
      if (!ac) { send(c, { t: 'deny', text: 'Select a flight first, or start the command with its callsign.' }); return; }
      const o = ownerOf(ac);
      if (o !== c.peer) { const k = seatOf(ac); send(c, { t: 'deny', text: k ? `${ac.cs} is with ${labelOf(MP.split[k] ? k + ':' + subOf(ac, k) : k)} (${ownName(o)}), not with you.` : `${ac.cs} is not on your frequency.` }); return; }
      const sel = S.sel; MP.from = c.peer; try { S.sel = ac; command(m.str); } finally { MP.from = null; S.sel = S.acs.includes(sel) ? sel : null; }
    }
  }
  // the host's own instructions obey the same ownership rule
  const _command = command;
  command = function (str) {
    if (MP.role === 'host' && !MP.from && !aiCtx && typeof str === 'string') {
      const toks = str.trim().toUpperCase().split(/\s+/), ac = findAc(toks[0]) || S.sel, o = ac && ownerOf(ac);
      if (o && o !== 'host' && o !== 'AI') { sys(`${ac.cs} is with ${peerName(o)}.`, true); return; }
    }
    if (MP.role === 'guest') { if (conn()) send(conn(), { t: 'cmd', str, sel: S.sel && S.sel.cs }); return; }
    return _command(str);
  };
  const _log = log;
  log = function (cls, text, who, ac, ai) {
    _log(cls, text, who, ac, ai);
    if (MP.role === 'host' && !MP.relay) bcast({ t: 'log', a: [cls, text, who || null, ac && ac.cs || null, !!ai] });
  };
  const _setSeat = setSeat;
  setSeat = function (k, who, quiet) {
    if (MP.role === 'guest') return;
    _setSeat(k, who, quiet);
    if (MP.role === 'host') { for (const e of entries()) if (e.seat === k) MP.own[e.key] = who === 'AI' ? 'AI' : 'host'; applyOwnersHost(); }
  };

  // ── guest ────────────────────────────────────────────────────────────────────────────────────────────────
  const conn = () => MP.conn && MP.conn.open ? MP.conn : null;
  async function join(code, name) {
    code = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, ''); if (MP.role) return;
    if (code.length < 4) { status('Enter the code the host gave you.', true); return; }
    status('Connecting…');
    try { await loadPeerJs(); } catch (e) { status(e.message, true); return; }
    const p = MP.peer = new Peer(peerOpts());
    p.on('error', e => status(e && e.type === 'peer-unavailable' ? 'No session with that code. Check it with the host.' : 'Could not connect. Check the network and the code.', true));
    p.on('open', () => {
      const c = MP.conn = p.connect(ID(code), { reliable: true, serialization: 'json' });
      c.on('open', () => send(c, { t: 'hi', name: name || '' }));
      c.on('data', guestGets);
      c.on('close', () => { if (MP.role === 'guest') { status('The host has left. The session has ended.', true); MP.role = null; S.paused = true; } });
      MP.code = code;
    });
  }
  function guestStart(icao) {
    if (icao !== APT.icao) {   // the host is at another airport: carry on from that airport's page
      try { const u = new URL(SITE[icao], location.href); u.searchParams.set('join', MP.code); u.hash = 'sim'; goAirport(u.href, icao); } catch (_) { status(`This session is at ${icao}. Open that airport's simulator and enter the code.`, true); }
      return;
    }
    $$('setup') && ($$('setup').hidden = true);
    S.running = false; start(); S.acs.length = 0; S.sched = []; S.running = true;
    MP.role = 'guest'; MP.timer = setInterval(() => {}, 1e9); document.body.classList.add('mp-guest');
    for (const v of (typeof VEH !== 'undefined' ? VEH.list : [])) v.gone = true;
  }
  function guestGets(m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'welcome') { MP.me = m.you; MP.own = m.own; MP.names = m.names; MP.split = m.split || {}; if (m.icao !== APT.icao) { guestStart(m.icao); return; } guestStart(m.icao); status('Joined. Take a free position below.'); seatsGuest(); button(); }
    else if (m.t === 'snap') applySnap(m);
    else if (m.t === 'seats') { MP.own = m.own; MP.names = m.names; MP.split = m.split || {}; seatsGuest(); panel(); }
    else if (m.t === 'log') { MP.relay = true; try { _log(m.a[0], m.a[1], m.a[2], m.a[3] ? findAc(m.a[3]) : null, m.a[4]); } finally { MP.relay = false; } }
    else if (m.t === 'deny') sys(m.text, true);
  }
  function seatsGuest() {
    tag(); S.mpOwn = MP.own; try { renderSeats(); renderStrips(true); renderSel(); } catch (_) {}
  }
  function applySnap(m) {
    if (MP.role !== 'guest' || (!m.full && !MP.synced)) return;
    if (m.full) MP.synced = true;
    const g = m.g; if (g) Object.assign(S, { t: g.t, speed: g.speed, paused: g.paused, rwy: g.rwy, depRwy: g.depRwy, atis: g.atis, mode: g.mode, start: g.start, score: g.score, xing: g.xing, lvpOn: g.lvpOn, emg: g.emg, day: g.day, hour: g.hour });
    if (g && g.wx) S.wx = g.wx;
    if (g && g.hf && typeof HELI !== 'undefined' && HELI.unwire) HELI.unwire(g.hf);
    const now = performance.now();
    if (m.full) S.acs.length = 0;
    for (const cs in m.ac) {
      const f = m.ac[cs]; let a = S.acs.find(x => x.cs === cs);
      if (!a) { a = Object.create(Aircraft.prototype); a.cs = cs; a.hist = []; a.track = []; a.histT = 0; S.acs.push(a); }
      for (const k in f) { if (k === '$stand') { const st = f[k] && STANDS.concat(HANGARS).find(s => s.id === f[k]); a.stand = st || null; if (st) st.occ = a; } else if (k === '$t') { a.perf = TYPES[f[k]] || a.perf; } else if (k !== 'aiSeat' && k !== 'meSeat') a[k] = f[k]; }
      if (f.x != null || f.y != null) {
        const dt = (now - (a._at || 0)) / 1000;
        if (a._at && dt > 0.08 && dt < 1.5 && a._sx != null) { a._vx = (a.x - a._sx) / dt; a._vy = (a.y - a._sy) / dt; } else { a._vx = a._vy = 0; }
        a._sx = a.x; a._sy = a.y; a._at = now;
      }
    }
    for (const cs of m.gone || []) { const i = S.acs.findIndex(x => x.cs === cs); if (i >= 0) { const a = S.acs[i]; if (a.stand && a.stand.occ === a) a.stand.occ = null; if (S.sel === a) S.sel = null; S.acs.splice(i, 1); } }
    tag(); try { renderAtis && renderAtis(); } catch (_) {}
  }
  // between snapshots the guest moves each flight on at the speed it had, so the picture stays smooth
  window.mpFrame = function (dt) {
    if (MP.role !== 'guest') return;
    const f = Math.min(dt, 0.5);
    const now = performance.now();
    for (const a of S.acs) if ((a._vx || a._vy) && now - a._at < 600) { a.x += a._vx * f; a.y += a._vy * f; }
  };

  // ── the screens ──────────────────────────────────────────────────────────────────────────────────────────
  function status(t, bad) { const e = $$('mpStatus'); if (e) { e.textContent = t; e.className = 'mp-st' + (bad ? ' bad' : ''); } panel(); }
  function button() { const b = $$('tgMp'); if (b) { b.classList.toggle('on', !!MP.role); b.textContent = MP.role ? 'Multiplayer · ' + MP.code : 'Multiplayer'; } }
  function link() { const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('join', MP.code); return u.href.replace(/(index\.html)?\?/, '$1?').replace(/#.*/, '') + '#sim'; }
  function panel() {
    const p = $$('mpPop'); if (!p) return;
    const st = ($$('mpStatus') || {}).outerHTML || '<div id="mpStatus" class="mp-st"></div>';
    let h = '';
    if (!MP.role) {
      h += `<p class="mp-h">Share a session</p><p class="mp-p">Host this session so friends can work the other positions with you, or join one with a code. Everything runs between your browsers: nothing is stored on a server.</p>
        <div class="mp-row"><input id="mpName" placeholder="Your name" maxlength="20" value="${esc(MP.myName || '')}"></div>
        <div class="mp-row"><button type="button" id="mpHost" class="pri">Host this session</button></div>
        <div class="mp-row"><input id="mpCode" placeholder="Code" maxlength="8" autocomplete="off" spellcheck="false" style="text-transform:uppercase"><button type="button" id="mpJoin">Join</button></div>${st}`;
    } else {
      const mine = entries().filter(e => MP.own[e.key] === MP.me);
      h += `<p class="mp-h">${MP.role === 'host' ? 'Hosting' : 'Joined'} · code <b class="mp-code">${MP.code}</b></p>`;
      if (MP.role === 'host') h += `<div class="mp-row"><button type="button" id="mpCopy">Copy link</button></div>`;
      h += `<div class="mp-seats">` + entries().map(e => {
        const o = MP.own[e.key], who = o === 'AI' ? 'AI' : peerName(o) + (o === MP.me ? ' (you)' : '');
        let b = '';
        if (MP.role === 'guest') b = o === 'AI' ? `<button type="button" data-mpclaim="${e.key}">Take</button>` : o === MP.me ? `<button type="button" data-mprel="${e.key}">Give up</button>` : '';
        else b = o === 'AI' ? `<button type="button" data-mphost="${e.key}">Take</button>` : o === 'host' ? `<button type="button" data-mpai="${e.key}">To AI</button>` : `<button type="button" data-mpai="${e.key}">Remove</button>`;
        if (MP.role === 'host' && canSplit(e.seat)) b += MP.split[e.seat] ? (e.key.endsWith(':B') ? `<button type="button" data-mpmerge="${e.seat}">Join halves</button>` : '') : `<button type="button" data-mpsplit="${e.seat}" title="Work this position in two halves">Split</button>`;
        return `<div class="mp-seat"><b>${esc(e.label)}</b><span>${esc(e.unit)}</span><em>${esc(who)}</em><i>${b}</i></div>`;
      }).join('') + `</div>`;
      h += `<p class="mp-p">${MP.role === 'host' ? 'Positions you hand out are worked by that player; the rest stay with you or the AI.' + (splitInfo() ? ' At this airport Ground and Tower can be split in two.' : '') : mine.length ? 'You can instruct flights that are with your positions.' : 'Take a free position to start instructing flights.'}</p>${st}`;
    }
    p.innerHTML = h;
  }
  function build() {
    const bar = $$('tgSeats'); if (!bar || $$('tgMp')) return;
    const b = document.createElement('button'); b.id = 'tgMp'; b.type = 'button'; b.textContent = 'Multiplayer'; b.title = 'Share this session with other controllers using a code'; bar.after(b);
    const p = document.createElement('div'); p.id = 'mpPop'; p.className = 'mp-pop'; p.hidden = true; b.after(p);
    const st = document.createElement('style'); st.textContent = `.mp-pop{position:fixed;top:48px;left:12px;z-index:60;width:min(340px,calc(100vw - 24px));background:#0f2238;color:#e8f0f8;border:1px solid #2c4764;border-radius:10px;padding:14px;box-shadow:0 10px 30px #0008;font:13px/1.45 system-ui,sans-serif}
.mp-pop[hidden]{display:none}.mp-h{margin:0 0 6px;font-weight:700;font-size:14px}.mp-p{margin:8px 0;color:#a9bdd0}.mp-row{display:flex;gap:6px;margin:8px 0}.mp-row input{flex:1;min-width:0;padding:7px 9px;border-radius:6px;border:1px solid #2c4764;background:#0b1a2b;color:#fff}
.mp-pop button{padding:7px 11px;border-radius:6px;border:1px solid #2c4764;background:#17304c;color:#fff;cursor:pointer}.mp-pop button.pri{background:#2d7ff0;border-color:#2d7ff0;flex:1}
.mp-code{font:700 16px ui-monospace,monospace;letter-spacing:.14em;color:#7fd1ff}.mp-seat{display:grid;grid-template-columns:92px 1fr auto auto;gap:8px;align-items:center;padding:6px 0;border-top:1px solid #1d3550}.mp-seat i{display:flex;gap:4px;font-style:normal}.mp-seat span{color:#8aa3ba;font-size:12px}.mp-seat em{font-style:normal;color:#9ff0b0}
.mp-st{min-height:1em;color:#9ff0b0;margin-top:6px}.mp-st.bad{color:#ff9b9b}#tgMp.on{background:#1f6f3f;color:#fff}body.mp-guest #tgSetup,body.mp-guest #tgPause,body.mp-guest #tgSpeed{opacity:.45;pointer-events:none}`;
    document.head.appendChild(st);
    b.onclick = () => { p.hidden = !p.hidden; panel(); };
    document.addEventListener('click', e => {
      const t = e.target, g = x => t.closest && t.closest(x);
      if (!p.hidden && !p.contains(t) && !g('#tgMp')) p.hidden = true;
      if (g('#mpHost')) { MP.names.host = ($$('mpName') || {}).value || 'Host'; MP.myName = MP.names.host; host(); }
      else if (g('#mpJoin')) { MP.myName = ($$('mpName') || {}).value || ''; join(($$('mpCode') || {}).value, MP.myName); }
      else if (g('#mpCopy')) { try { navigator.clipboard.writeText(link()); status('Link copied.'); } catch (_) { status(link()); } }
      else if (g('[data-mpclaim]')) send(conn(), { t: 'claim', seat: g('[data-mpclaim]').dataset.mpclaim });
      else if (g('[data-mprel]')) send(conn(), { t: 'release', seat: g('[data-mprel]').dataset.mprel });
      else if (g('[data-mphost]')) { MP.own[g('[data-mphost]').dataset.mphost] = 'host'; applyOwnersHost(); }
      else if (g('[data-mpsplit]')) { const k = g('[data-mpsplit]').dataset.mpsplit; MP.split[k] = true; MP.own[k + ':A'] = MP.own[k + ':B'] = MP.own[k]; delete MP.own[k]; applyOwnersHost(); }
      else if (g('[data-mpmerge]')) { const k = g('[data-mpmerge]').dataset.mpmerge; MP.split[k] = false; MP.own[k] = MP.own[k + ':A'] === MP.own[k + ':B'] ? MP.own[k + ':A'] : 'host'; delete MP.own[k + ':A']; delete MP.own[k + ':B']; applyOwnersHost(); }
      else if (g('[data-mpai]')) { MP.own[g('[data-mpai]').dataset.mpai] = 'AI'; applyOwnersHost(); }
    });
    panel();
  }
  window.mpBuild = build;
  build();
  // a link with ?join=CODE opens straight into that session
  const jc = qs.get('join');
  if (jc && location.hash.startsWith('#sim')) setTimeout(() => { build(); join(jc, ''); const p = $$('mpPop'); if (p) p.hidden = false; }, 400);
})();
