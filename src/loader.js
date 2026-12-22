// ═════════════════════ the loading screen: shown the moment an airport is chosen, until its page is ready ═════════════════════
// An airport is a page of about 3 MB, so picking one means a wait. This puts up a full-screen picture at once and keeps the same picture
// through the page change (it is carried across in sessionStorage), so nothing else shows in between. Going to an airport's simulator, the
// picture is the first frame of its film (loading/<icao>.jpg and .mp4, listed in src/loading.json); the film starts from that frame on the
// page that opens, and the screen always lasts its 30 seconds, however fast the page is. An airport with no film yet shows its screenshot and
// loads as fast as it can. The simulator's clock waits behind it (cwLoading.active(), in ui.js frame()).
// Everything is in a shadow root, so the page's own styles and fonts arriving underneath cannot move it.
// cwNav(url, name, icao, imgs) is how site.js changes airport; cwFilm(name, icao, imgs) shows it with no page change (the host's own airport).
(function(){
  if (window.cwLoading) return;
  var KEY = 'cw-loading', FILM = 30000, el = null, ui = null, timer = 0, clicked = 0, started = 0, hold = false, ready = false, out = false, tipN = -1, clipN = -1;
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
  var CSS = ':host{all:initial;position:fixed;inset:0;z-index:2147483000;display:block;background:#06101c;opacity:1;transition:opacity .45s}:host(.out){opacity:0;pointer-events:none}*{box-sizing:border-box}' +
    '.w{position:absolute;inset:0;overflow:hidden;color:#e8eef7;font:15px/1.4 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;-webkit-text-size-adjust:100%}' +
    'img,video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}video{visibility:hidden}video.on{visibility:visible}' +
    '.sh{position:absolute;inset:0;background:linear-gradient(rgba(6,16,28,.5),rgba(6,16,28,0) 22%,rgba(6,16,28,0) 52%,rgba(6,16,28,.88))}' +
    '.lg{position:absolute;top:calc(22px + env(safe-area-inset-top));left:calc(26px + env(safe-area-inset-left));display:flex;align-items:center;gap:11px;font-size:21px;font-weight:700;color:#fff;text-shadow:0 1px 8px rgba(0,0,0,.5)}.lg svg{width:42px;height:42px;display:block}' +
    '.box{position:absolute;left:0;right:0;bottom:0;padding:0 calc(26px + env(safe-area-inset-right)) calc(20px + env(safe-area-inset-bottom)) calc(26px + env(safe-area-inset-left));text-shadow:0 1px 6px rgba(0,0,0,.6)}' +
    '.row{display:flex;justify-content:space-between;align-items:flex-end;gap:24px}h2{margin:0;font-size:clamp(28px,5vw,46px);line-height:1.1;font-weight:700;color:#fff;letter-spacing:-.01em}h2 span{font-size:.45em;font-weight:600;color:#b9cdea;margin-left:.6em;letter-spacing:.06em}' +
    '.pl{margin-top:6px;font-size:15px;color:#e8eef7;height:1.4em;white-space:nowrap}.tip{font-size:13px;line-height:1.4;color:#d5e0ef;width:360px;height:2.8em;display:flex;align-items:flex-end;justify-content:flex-end;text-align:right}' +
    '.bar{height:5px;border-radius:3px;background:rgba(255,255,255,.22);overflow:hidden;margin:14px 0 8px}.bar i{display:block;height:100%;background:linear-gradient(90deg,#3b78ff,#6fd0ff);border-radius:3px;transform:translateX(-100%)}' +
    '.ft{display:flex;justify-content:space-between;gap:16px;font-size:12px;height:1.4em;color:#c5d3e6}.cr{text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}.st{white-space:nowrap}' +
    '@media(max-width:640px){.row{display:block}.tip{text-align:left;justify-content:flex-start;align-items:flex-start;width:auto;margin-top:8px}}';
  // the bar moves by an animation the browser runs by itself, so it stays smooth while the page is busy being built
  function bar(from, to, ms, ease){ if (ui.bar.animate) ui.anim = ui.bar.animate([{ transform: 'translateX(' + (from*100 - 100) + '%)' }, { transform: 'translateX(' + (to*100 - 100) + '%)' }], { duration: Math.max(1, ms), easing: ease || 'linear', fill: 'forwards' }); }
  function build(name, icao, pic, vid){
    el = document.createElement('div'); el.id = 'cwldg'; el.setAttribute('role', 'status'); el.setAttribute('aria-label', 'Loading ' + (name || ''));
    var r = el.attachShadow({ mode: 'open' }), q = function(c){ return r.querySelector(c); };
    r.innerHTML = '<style>' + CSS + '<\/style><div class="w"><div class="sh"></div><div class="lg">' + LOGO + '<b>Clearway</b></div><div class="box"><div class="row"><div><h2></h2><div class="pl"></div></div><div class="tip"></div></div><div class="bar"><i></i></div><div class="ft"><div class="st"></div><div class="cr"></div></div></div></div>';
    ui = { w: q('.w'), sh: q('.sh'), bar: q('.bar i'), st: q('.st'), tip: q('.tip'), pl: q('.pl'), cr: q('.cr'), clips: vid ? CLIPS[icao] : null, v: null, anim: null };
    q('h2').textContent = name || 'Loading';
    if (icao && icao !== name) { var sp = document.createElement('span'); sp.textContent = icao; q('h2').appendChild(sp); }
    if (pic) { var im = typeof pic === 'string' ? new Image() : pic; im.alt = ''; im.decoding = 'sync'; if (typeof pic === 'string') im.src = pic; im.onerror = function(){ im.remove(); }; ui.w.insertBefore(im, ui.sh); }
    tick(); (document.body || document.documentElement).appendChild(el);
  }
  // the film, behind its own first frame until it is really moving; if it cannot play, that frame stays
  function movie(u){
    var v = document.createElement('video'), mine = el; v.muted = v.defaultMuted = v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.preload = 'auto'; v.disablePictureInPicture = true;
    var go = function(){ if (el !== mine || started) return; started = Date.now(); ui.v = v; v.classList.add('on'); bar(0, 1, FILM); };
    if (v.requestVideoFrameCallback) v.addEventListener('playing', function(){ v.requestVideoFrameCallback(go); }, { once: true });
    else v.addEventListener('timeupdate', function(){ if (v.currentTime > 0) go(); });
    var no = function(){ if (el !== mine || started || ui.still) return; ui.still = true; var g = Math.min(0.99, (Date.now() - clicked)/FILM); bar(g, 1, FILM*(1 - g)); };   // it will not play (low power mode, say): the bar runs without it
    v.addEventListener('error', no); ui.w.insertBefore(v, ui.sh); v.src = u;
    var p = v.play(); if (p && p.catch) p.catch(function(e){ if (!e || e.name !== 'AbortError') no(); });
  }
  // the film's 30 seconds count from when it starts to move; one that never starts counts from the click, and a late one is not waited for past 45
  function over(){ if (!ready) return false; if (!hold) return true; var n = Date.now(); return started ? n - started >= FILM || n - clicked >= FILM + 15000 : n - clicked >= FILM; }
  function tick(){
    if (!el || out) return;
    var ms = Date.now() - clicked, rs = document.readyState, tn = Math.floor(ms/7500);
    ui.st.textContent = ready ? 'Preparing your position' : rs === 'loading' ? 'Downloading the airport' : rs === 'interactive' ? 'Building the airfield' : 'Starting up';
    if (tn !== tipN) { tipN = tn; ui.tip.textContent = TIPS[(tn + Math.floor(clicked/1000)) % TIPS.length]; }
    if (ui.clips) {   // the place on screen, and who filmed it
      var c = 0, t = ui.v ? ui.v.currentTime : 0; for (var q = 0; q < ui.clips.length; q++) if (t >= ui.clips[q][0] - 0.05) c = q;
      if (c !== clipN) { clipN = c; ui.pl.textContent = ui.clips[c][1]; ui.cr.textContent = 'Footage: ' + ui.clips[c][2] + ', ' + ui.clips[c][3]; }
    }
    if (over()) finish();
  }
  function finish(){ if (!el || out) return; out = true; var e = el; if (!hold) { if (ui.anim) ui.anim.cancel(); bar(0.9, 1, 200); } ui.st.textContent = 'Ready'; e.classList.add('out'); setTimeout(function(){ if (el === e) remove(); }, 500); }
  function remove(){ clearInterval(timer); if (ui) { var v = ui.w.querySelector('video'); if (v) { v.pause(); v.removeAttribute('src'); v.load(); } } if (el && el.parentNode) el.parentNode.removeChild(el); el = ui = null; }
  // o: name, icao, pic (an image, or its address), vid, hold (stay for the film's 30 seconds), t (when the airport was chosen), play (start the film on this page)
  function show(o){
    if (el) return; clicked = o.t || Date.now(); started = 0; hold = !!o.hold; ready = out = false; tipN = clipN = -1;
    build(o.name, o.icao, o.pic, o.vid); timer = setInterval(tick, 100);
    if (o.vid && o.play) movie(o.vid); else if (!o.vid) { var p = 0.9*(1 - Math.exp(-(Date.now() - clicked)/4000)); bar(p, 0.9, 12000, 'cubic-bezier(.1,.7,.3,1)'); }
  }
  function hide(){ ready = true; tick(); }   // the page is ready: the screen goes once its film has had its 30 seconds
  window.cwLoading = { show: show, hide: hide, active: function(){ return !!el && !out; } };

  // only a page that opens a simulator (#sim, #ex/, #wx/, #live, #resume) plays the film and holds for the 30 seconds; the site's other pages load as fast as they can
  function toSim(url){ try { return /^#(sim|ex\/|wx\/|live$|resume$)/.test(new URL(url, location.href).hash); } catch (e) { return false; } }
  function file(icao, ext){ try { return CLIPS[icao] ? new URL('loading/' + icao.toLowerCase() + ext, new URL(SITE[SITE_HOST], location.href)).href : ''; } catch (e) { return ''; } }
  // opening pictures: fetched ahead for the films once the page is quiet, and for any airport as soon as its link is touched
  var pics = {};
  function fetchPic(u){ if (u && !pics[u]) { var im = pics[u] = new Image(); im.src = u; } return u ? pics[u] : null; }
  function saver(){ return !!(navigator.connection && navigator.connection.saveData); }
  window.addEventListener('load', function(){ setTimeout(function(){ if (!saver()) Object.keys(CLIPS).forEach(function(k){ fetchPic(file(k, '.jpg')); }); }, 1500); });
  // cb(image or null) once the picture can be drawn, without waiting more than 0.6 s for it
  function withPic(u, cb){
    var im = fetchPic(u), done = false, fin = function(ok){ if (!done) { done = true; cb(ok ? im : null); } };
    if (!im) return cb(null);
    if (im.complete && im.naturalWidth) return fin(true);
    im.addEventListener('load', function(){ fin(true); }); im.addEventListener('error', function(){ fin(false); }); setTimeout(function(){ fin(false); }, 600);
  }
  // the picture itself, for the next page to draw at once with nothing to fetch
  function pack(im){ try { var k = Math.min(1, 1280/im.naturalWidth), c = document.createElement('canvas'); c.width = im.naturalWidth*k; c.height = im.naturalHeight*k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.85); } catch (e) { return ''; } }

  // the page that opens: the loading screen carried over from the page that was left
  var carried = null; try { carried = JSON.parse(sessionStorage.getItem(KEY) || 'null'); sessionStorage.removeItem(KEY); } catch (e) {}
  if (carried && Date.now() - carried.t < 60000) {
    carried.play = true; show(carried);
    var fin = function(){ setTimeout(hide, 350); };
    if (document.readyState === 'complete') fin(); else window.addEventListener('load', fin);
    setTimeout(hide, 25000);   // never stuck behind it
  }
  // leaving for another airport: its picture goes up, then the page changes behind it
  var leaving = false;
  window.cwNav = function(url, name, icao, imgs){
    if (!name) { location.href = url; return; }
    if (leaving) return; leaving = true; setTimeout(function(){ leaving = false; }, 4000);
    var film = toSim(url) && !saver() ? file(icao, '.mp4') : '', src = film ? file(icao, '.jpg') : (imgs || [])[0], t = Date.now();
    withPic(src, function(im){
      var o = { name: name, icao: icao || '', vid: film, hold: !!film, t: t, pic: im };
      var put = function(p){ o.pic = p; sessionStorage.setItem(KEY, JSON.stringify(o)); };
      show(o); try { put(im ? pack(im) || im.src : ''); } catch (e) { try { put(src || ''); } catch (_) {} }
      requestAnimationFrame(function(){ setTimeout(function(){ location.href = url; }, 0); }); if (document.hidden) location.href = url;
    });
  };
  window.cwFilm = function(name, icao){ var vid = file(icao, '.mp4'); if (!vid || saver() || el) return; var pic = fetchPic(file(icao, '.jpg')); show({ name: name, icao: icao, pic: pic, vid: vid, hold: true, play: true }); hide(); };
  window.cwPeek = function(icao, imgs){ fetchPic(file(icao, '.jpg') || (imgs || [])[0]); };   // an airport's link is about to be used
  window.addEventListener('pageshow', function(e){ if (e.persisted) { leaving = false; if (el) remove(); } });   // back button
})();
