// ═════════════════════ the loading screen: shown the moment an airport is chosen, until its page is ready ═════════════════════
// An airport is a page of about 3 MB, so picking one means a wait. This puts a full-screen loading screen up at once (on the page you
// leave, and again on the page that opens, carried across in sessionStorage). Going to an airport's simulator plays a 30-second film
// of the real place (loading/<icao>.mp4, listed in src/loading.json) and always lasts those 30 seconds, however fast the page is (an airport with no film yet loads as fast as it can);
// a slower page keeps it up until it is ready. The simulator's clock waits behind it (cwLoading.active(), in ui.js frame()).
// Without a film (none for the airport, data saver, or it will not play) the airport's screenshots show instead, and under those a drawn airfield.
// cwNav(url, name, icao, imgs) is how site.js changes airport; cwFilm(name, icao, imgs) shows it with no page change (the host's own airport).
(function(){
  if (window.cwLoading) return;
  var KEY = 'cw-loading', FILM = 30000, el = null, raf = 0, prog = 0, t0 = 0, film = false, ready = false, out = false, tipN = -1, clipN = -1;
  var CLIPS = @@CLIPS@@;   // icao: [[start second, place, who filmed it, licence], ...], from src/loading.json
  var LOGO = '@@LOGO@@';
  var TIPS = [
    'Hold short means stop at the line until you are told to cross.',
    'Give each arrival a speed and a heading, and keep three miles between them on final.',
    'Cleared to land is given only when the runway is clear or will be.',
    'Press H in the strip bay to hand a flight on to the next controller.',
    'Departures need a gap: one in the air before the next one rolls.',
    'A go-around is not your fault: give it a heading and another approach.',
    'Read the ATIS: the runway in use follows the wind.'
  ];
  var CSS = '#cwldg{position:fixed;inset:0;z-index:2147483000;background:#06101c;color:#e8eef7;font:15px/1.4 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;display:flex;align-items:center;justify-content:center;opacity:1;transition:opacity .45s}' +
    '#cwldg.out{opacity:0;pointer-events:none}#cwldg canvas{position:absolute;inset:0;width:100%;height:100%}' +
    '#cwldg .ss{position:absolute;inset:0;overflow:hidden;background:#06101c}#cwldg .ss div{position:absolute;inset:-4%;background-size:cover;background-position:center;opacity:0;transition:opacity 1.6s ease;will-change:transform,opacity}#cwldg .ss div.on{opacity:1;animation:cwkb 9s ease-out forwards}#cwldg .ss:after{content:"";position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(6,16,28,.15),rgba(6,16,28,.7)),linear-gradient(rgba(6,16,28,.25),rgba(6,16,28,.55))}@keyframes cwkb{from{transform:scale(1.02) translate(0,0)}to{transform:scale(1.14) translate(-1.5%,-1%)}}' +
    '#cwldg video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .8s}#cwldg video.on{opacity:1}' +
    '#cwldg .sh{position:absolute;inset:0;background:linear-gradient(rgba(6,16,28,.5),rgba(6,16,28,0) 22%,rgba(6,16,28,0) 52%,rgba(6,16,28,.88))}' +
    '#cwldg .lg{position:absolute;top:calc(22px + env(safe-area-inset-top));left:calc(26px + env(safe-area-inset-left));display:flex;align-items:center;gap:11px;font-size:21px;font-weight:700;color:#fff;text-shadow:0 1px 8px rgba(0,0,0,.5)}#cwldg .lg svg{width:42px;height:42px;display:block}' +
    '#cwldg .box{position:absolute;left:0;right:0;bottom:0;padding:0 calc(26px + env(safe-area-inset-right)) calc(20px + env(safe-area-inset-bottom)) calc(26px + env(safe-area-inset-left));text-shadow:0 1px 6px rgba(0,0,0,.6)}' +
    '#cwldg .row{display:flex;justify-content:space-between;align-items:flex-end;gap:24px}#cwldg h2{margin:0;font-size:clamp(28px,5vw,46px);line-height:1.1;font-weight:700;color:#fff;letter-spacing:-.01em}#cwldg h2 span{font-size:.45em;font-weight:600;color:#b9cdea;margin-left:.6em;letter-spacing:.06em}' +
    '#cwldg .pl{margin-top:6px;font-size:15px;color:#e8eef7;min-height:1.4em}#cwldg .tip{font-size:13px;color:#d5e0ef;max-width:360px;text-align:right}' +
    '#cwldg .bar{height:5px;border-radius:3px;background:rgba(255,255,255,.22);overflow:hidden;margin:14px 0 8px}#cwldg .bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#3b78ff,#6fd0ff);border-radius:3px}' +
    '#cwldg .ft{display:flex;justify-content:space-between;gap:16px;font-size:12px;color:#c5d3e6}#cwldg .cr{text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}#cwldg .st{white-space:nowrap}' +
    '@media(max-width:640px){#cwldg .row{display:block}#cwldg .tip{text-align:left;max-width:none;margin-top:8px;min-height:2.8em}}';
  function build(name, icao, imgs, vid){
    el = document.createElement('div'); el.id = 'cwldg'; el.setAttribute('role', 'status'); el.setAttribute('aria-label', 'Loading ' + (name || ''));
    el.innerHTML = '<style>' + CSS + '<\/style><canvas></canvas><div class="sh"></div><div class="lg">' + LOGO + '<b>Clearway</b></div><div class="box"><div class="row"><div><h2></h2><div class="pl"></div></div><div class="tip"></div></div><div class="bar"><i></i></div><div class="ft"><div class="st"></div><div class="cr"></div></div></div>';
    var h = el.querySelector('h2'); h.textContent = name || 'Loading';
    if (icao && icao !== name) { var sp = document.createElement('span'); sp.textContent = icao; h.appendChild(sp); }
    (document.body || document.documentElement).appendChild(el);
    el.cv = el.querySelector('canvas'); el.bar = el.querySelector('.bar i'); el.st = el.querySelector('.st'); el.tip = el.querySelector('.tip'); el.pl = el.querySelector('.pl'); el.cr = el.querySelector('.cr');
    var stills = function(){ if (imgs && imgs.length && el && !el.querySelector('.ss')) slides(imgs); };
    var saver = navigator.connection && navigator.connection.saveData;
    if (vid && !saver) movie(vid, icao, stills); else stills();
  }
  // the film: starts where the clock is, so it carries on across the page change; if it cannot play, the pictures take over
  function movie(u, icao, stills){
    var v = document.createElement('video'), mine = el; v.muted = true; v.defaultMuted = true; v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.preload = 'auto'; v.disablePictureInPicture = true;
    var bad = function(){ if (el !== mine || v.failed) return; v.failed = true; v.classList.remove('on'); el.vd = null; stills(); };
    v.addEventListener('loadedmetadata', function(){ var t = (Date.now() - t0)/1000; if (t > 0.6 && t < v.duration) v.currentTime = t; });
    v.addEventListener('playing', function(){ if (el === mine && !v.failed) { v.classList.add('on'); el.vd = v; el.clips = CLIPS[icao]; } });
    v.addEventListener('error', bad); setTimeout(function(){ if (!v.classList.contains('on')) bad(); }, 9000);
    el.insertBefore(v, el.querySelector('.sh')); v.src = u;
    var p = v.play(); if (p && p.catch) p.catch(function(e){ if (e && e.name !== 'AbortError') bad(); });
  }

  // the airport's own pictures, fading from one to the next with a slow push-in; the airfield animation underneath shows until the first one has loaded
  function slides(imgs){
    var ss = document.createElement('div'); ss.className = 'ss'; el.insertBefore(ss, el.querySelector('.sh')); ss.style.opacity = 0; ss.style.transition = 'opacity 1s';
    var ok = [], n = 0, cur = -1;
    function next(){
      if (!el || !ok.length) return; var i = (cur + 1) % ok.length, d = ss.children[i];
      Array.prototype.forEach.call(ss.children, function(c){ c.classList.remove('on'); });
      void d.offsetWidth; d.classList.add('on'); cur = i;
    }
    imgs.forEach(function(u){ var im = new Image(); im.onload = function(){
      var d = document.createElement('div'); d.style.backgroundImage = 'url("' + u + '")'; ss.appendChild(d); ok.push(u);
      if (ok.length === 1) { ss.style.opacity = 1; next(); (function tick(){ if (el) { setTimeout(function(){ next(); tick(); }, 6500); } })(); }
    }; im.src = u; });
  }
  // the airfield: two runways and a taxiway in grid lines; aircraft land, taxi and take off along them
  var AC = [];
  function mkAc(){
    var kind = Math.random() < 0.45 ? 'land' : Math.random() < 0.6 ? 'dep' : 'taxi';
    var y = kind === 'taxi' ? 0.64 : kind === 'land' ? 0.44 : 0.44, dir = Math.random() < 0.5 ? 1 : -1;
    return { kind: kind, t: 0, v: kind === 'taxi' ? 0.035 : 0.12 + Math.random()*0.05, dir: dir, y: y, s: 0.8 + Math.random()*0.5, ph: Math.random()*6 };
  }
  function planePath(a){   // position and heading along its path, t from 0 to 1
    var dir = a.dir, x, y, h, W = el.cv.width, H = el.cv.height;
    if (a.kind === 'taxi') { x = dir > 0 ? a.t : 1 - a.t; y = 0.64; h = dir > 0 ? 90 : 270; }
    else if (a.kind === 'land') { var u = a.t; x = dir > 0 ? -0.1 + u*1.2 : 1.1 - u*1.2; y = 0.44 - Math.max(0, 0.18*(1 - u*1.6)); h = dir > 0 ? 90 : 270; }
    else { var u2 = a.t; x = dir > 0 ? -0.05 + u2*1.15 : 1.05 - u2*1.15; y = 0.44 - Math.max(0, (u2 - 0.55)*0.5); h = dir > 0 ? 90 : 270; }
    return [x*W, y*H, h, a.kind === 'land' ? 1 - Math.max(0, 1 - a.t*1.6)*0.5 : a.kind === 'dep' ? 0.6 + Math.max(0, a.t - 0.55)*0.8 : 0.6];
  }
  function plane(cx, x, y, h, sc, time, ph){
    cx.save(); cx.translate(x, y); cx.rotate(h*Math.PI/180); cx.scale(sc, sc);
    cx.fillStyle = 'rgba(235,242,252,.95)';
    cx.beginPath(); cx.moveTo(0,-15); cx.lineTo(2,-6); cx.lineTo(16,2); cx.lineTo(16,5); cx.lineTo(2,2); cx.lineTo(2,9); cx.lineTo(6,13); cx.lineTo(6,15); cx.lineTo(0,13); cx.lineTo(-6,15); cx.lineTo(-6,13); cx.lineTo(-2,9); cx.lineTo(-2,2); cx.lineTo(-16,5); cx.lineTo(-16,2); cx.lineTo(-2,-6); cx.closePath(); cx.fill();
    cx.fillStyle = 'rgba(255,70,70,.95)'; cx.fillRect(-17,2,2,2); cx.fillStyle = 'rgba(70,255,120,.95)'; cx.fillRect(15,2,2,2);
    if (Math.sin(time*5 + ph) > 0.7) { cx.fillStyle = 'rgba(255,255,255,.95)'; cx.beginPath(); cx.arc(0, 0, 2.2, 0, 7); cx.fill(); }
    cx.restore();
  }
  var last = 0;
  function frame(now){
    raf = requestAnimationFrame(frame); if (!el || !el.cv) return;
    var cv = el.cv, w = el.clientWidth, h = el.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== (w*dpr|0) || cv.height !== (h*dpr|0)) { cv.width = w*dpr|0; cv.height = h*dpr|0; }
    var dt = Math.min(0.1, (now - last)/1000); last = now; var cx = cv.getContext('2d'), W = cv.width, H = cv.height, time = now/1000;
    cx.fillStyle = '#06101c'; cx.fillRect(0, 0, W, H);
    // grid and range rings
    cx.strokeStyle = 'rgba(80,130,200,.10)'; cx.lineWidth = 1; var g = 60*dpr; cx.beginPath();
    for (var x = 0; x < W; x += g) { cx.moveTo(x, 0); cx.lineTo(x, H); } for (var y = 0; y < H; y += g) { cx.moveTo(0, y); cx.lineTo(W, y); } cx.stroke();
    // runway, taxiway and parallel taxiway
    cx.fillStyle = 'rgba(50,70,100,.55)'; cx.fillRect(0, H*0.44 - 9*dpr, W, 18*dpr);
    cx.strokeStyle = 'rgba(230,235,245,.55)'; cx.setLineDash([22*dpr, 18*dpr]); cx.lineWidth = 2*dpr; cx.beginPath(); cx.moveTo(0, H*0.44); cx.lineTo(W, H*0.44); cx.stroke(); cx.setLineDash([]);
    cx.strokeStyle = 'rgba(240,190,60,.55)'; cx.lineWidth = 2*dpr; cx.beginPath(); cx.moveTo(0, H*0.64); cx.lineTo(W, H*0.64); cx.stroke();
    cx.beginPath(); cx.moveTo(W*0.3, H*0.64); cx.lineTo(W*0.3, H*0.44); cx.moveTo(W*0.72, H*0.64); cx.lineTo(W*0.72, H*0.44); cx.stroke();
    // terminal block and stands
    cx.fillStyle = 'rgba(70,95,130,.45)'; cx.fillRect(W*0.12, H*0.80, W*0.76, H*0.06);
    cx.fillStyle = 'rgba(255,255,255,.35)'; for (var i = 0; i < 9; i++) cx.fillRect(W*(0.16 + i*0.085), H*0.77, 3*dpr, H*0.03);
    // aircraft
    if (AC.length < 5 && Math.random() < 0.03) AC.push(mkAc());
    for (var k = AC.length - 1; k >= 0; k--) {
      var a = AC[k]; a.t += a.v*dt; if (a.t > 1) { AC.splice(k, 1); continue; }
      var p = planePath(a); plane(cx, p[0], p[1], p[2], p[3]*dpr*1.1, time, a.ph);
    }
    // progress: going to a simulator the bar is the 30 seconds; for the site's other pages it eases towards 90% while the page downloads and completes on load
    var ms = Date.now() - t0, over = ready && (!film || ms >= FILM);
    if (over) prog += (1 - prog)*Math.min(1, dt*8); else if (film) prog = Math.min(0.985, ms/FILM); else prog += (0.9 - prog)*Math.min(1, dt*0.35);
    el.bar.style.width = (prog*100).toFixed(2) + '%';
    var rs = document.readyState; el.st.textContent = over ? 'Ready' : ready ? 'Preparing your position' : rs === 'loading' ? 'Downloading the airport' : rs === 'interactive' ? 'Building the airfield' : 'Starting up';
    var tn = Math.floor(ms/7500); if (tn !== tipN) { tipN = tn; el.tip.textContent = TIPS[(tn + Math.floor(t0/1000)) % TIPS.length]; }
    if (el.vd && el.clips) {   // the place on screen, and who filmed it
      var c = -1; for (var q = 0; q < el.clips.length; q++) if (el.vd.currentTime >= el.clips[q][0] - 0.05) c = q;
      if (c !== clipN && c >= 0) { clipN = c; el.pl.textContent = el.clips[c][1]; el.cr.textContent = 'Footage: ' + el.clips[c][2] + ', ' + el.clips[c][3]; }
    } else if (clipN !== -1) { clipN = -1; el.pl.textContent = el.cr.textContent = ''; }
    if (over && prog > 0.985) finish();
  }
  function finish(){ if (!el || out) return; out = true; var e = el; cancelAnimationFrame(raf); raf = 0; e.classList.add('out'); setTimeout(function(){ if (el === e) remove(); }, 500); }
  function remove(){ var v = el && el.querySelector('video'); if (v) { v.pause(); v.removeAttribute('src'); v.load(); } if (el && el.parentNode) el.parentNode.removeChild(el); el = null; cancelAnimationFrame(raf); raf = 0; }
  function show(name, icao, imgs, vid, since, hold){
    if (el) return; t0 = since || Date.now(); film = !!hold; ready = out = false; prog = 0.02; tipN = clipN = -1; AC = [mkAc(), mkAc()]; AC[0].t = 0.2; AC[1].t = 0.55; AC[1].kind = 'taxi'; AC[1].v = 0.035;
    build(name, icao, imgs, vid); last = performance.now(); raf = requestAnimationFrame(frame);
  }
  function hide(){ ready = true; }   // the page is ready: the screen goes once its film has had its 30 seconds
  // a tab in the background draws no frames, so a timer closes the screen there
  setInterval(function(){ if (el && !out && ready && document.hidden && (!film || Date.now() - t0 >= FILM)) finish(); }, 1000);
  window.cwLoading = { show: show, hide: hide, active: function(){ return !!el && !out; } };
  // only a page that opens a simulator (#sim, #ex/, #wx/, #live, #resume) plays the film and holds for the 30 seconds; the site's other pages load as fast as they can
  function toSim(url){ try { return /^#(sim|ex\/|wx\/|live$|resume$)/.test(new URL(url, location.href).hash); } catch (e) { return false; } }
  function filmFor(icao){
    try { return CLIPS[icao] ? new URL('loading/' + icao.toLowerCase() + '.mp4', new URL(SITE[SITE_HOST], location.href)).href : ''; } catch (e) { return ''; }
  }
  // the page that opens: the loading screen carried over from the page that was left
  var carried = null; try { carried = JSON.parse(sessionStorage.getItem(KEY) || 'null'); sessionStorage.removeItem(KEY); } catch (e) {}
  if (carried && Date.now() - carried.t < 60000) {
    show(carried.name, carried.icao, carried.imgs, carried.vid, carried.t, carried.hold);
    var fin = function(){ setTimeout(hide, 350); };
    if (document.readyState === 'complete') fin(); else window.addEventListener('load', fin);
    setTimeout(hide, 25000);   // never stuck behind it
  }
  // leaving for another airport: the screen goes up at once and the next page picks it up
  window.cwNav = function(url, name, icao, imgs){
    if (!name) { location.href = url; return; }
    var vid = toSim(url) ? filmFor(icao) : '', hold = !!vid; show(name, icao, imgs, vid, 0, hold);
    try { sessionStorage.setItem(KEY, JSON.stringify({ name: name, icao: icao || '', imgs: imgs || [], vid: vid, hold: hold, t: t0 })); } catch (e) {}
    setTimeout(function(){ location.href = url; }, 60);
  };
  window.cwFilm = function(name, icao, imgs){ var vid = filmFor(icao); if (vid) { show(name, icao, imgs, vid, 0, true); hide(); } };
  window.addEventListener('pageshow', function(e){ if (e.persisted && el) remove(); });   // back button
})();
