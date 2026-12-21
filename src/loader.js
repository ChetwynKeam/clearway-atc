// ═════════════════════ the loading screen: shown the moment an airport is chosen, until its page is ready ═════════════════════
// An airport is a page of about 3 MB, so picking one means a wait. This puts a full-screen loading screen up at once (on the page you
// leave, and again on the page that opens, carried across in sessionStorage) with a progress bar and a night-time airfield with
// aircraft moving on it, and takes it away when the page has loaded. cwNav(url, name) is how site.js changes airport.
(function(){
  if (window.cwLoading) return;
  var KEY = 'cw-loading', el = null, raf = 0, prog = 0, shown = 0, doneAt = 0, tipN = 0;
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
    '#cwldg .box{position:relative;text-align:center;padding:28px 34px;background:rgba(6,16,28,.82);border:1px solid rgba(120,160,220,.25);border-radius:14px;min-width:min(420px,86vw);backdrop-filter:blur(3px)}' +
    '#cwldg .k{letter-spacing:.18em;font-size:11px;color:#7fa6e6;text-transform:uppercase}#cwldg h2{margin:6px 0 2px;font-size:26px;font-weight:650;color:#fff;letter-spacing:0}' +
    '#cwldg .bar{height:6px;border-radius:3px;background:rgba(255,255,255,.12);overflow:hidden;margin:18px 0 10px}#cwldg .bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#3b78ff,#6fd0ff);border-radius:3px;transition:width .25s}' +
    '#cwldg .st{font-size:13px;color:#9fb3cc}#cwldg .tip{margin-top:14px;font-size:13px;color:#c5d3e6;min-height:2.6em}';
  function build(name, icao, imgs){
    el = document.createElement('div'); el.id = 'cwldg';
    el.innerHTML = '<style>' + CSS + '<\/style><canvas></canvas><div class="box"><div class="k">Clearway ATC</div><h2></h2><div class="bar"><i></i></div><div class="st">Loading the airfield</div><div class="tip"></div></div>';
    el.querySelector('h2').textContent = name ? name + (icao ? ' · ' + icao : '') : 'Loading';
    (document.body || document.documentElement).appendChild(el);
    el.querySelector('.tip').textContent = TIPS[Math.floor(Math.random()*TIPS.length)];
    el.cv = el.querySelector('canvas');
    if (imgs && imgs.length) slides(imgs); el.bar = el.querySelector('.bar i'); el.st = el.querySelector('.st'); el.tip = el.querySelector('.tip');
  }

  // the airport's own pictures, fading from one to the next with a slow push-in; the airfield animation underneath shows until the first one has loaded
  function slides(imgs){
    var ss = document.createElement('div'); ss.className = 'ss'; el.insertBefore(ss, el.querySelector('.box')); ss.style.opacity = 0; ss.style.transition = 'opacity 1s';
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
    // progress: eases towards 90% while the page downloads, completes on load
    if (doneAt) prog += (1 - prog)*Math.min(1, dt*6); else prog += (0.9 - prog)*Math.min(1, dt*0.35);
    el.bar.style.width = (prog*100).toFixed(1) + '%';
    var rs = document.readyState; el.st.textContent = doneAt ? 'Ready' : rs === 'loading' ? 'Downloading the airport' : rs === 'interactive' ? 'Building the airfield' : 'Starting up';
    if (!doneAt && rs === 'interactive' && prog < 0.7) prog += dt*0.2;
    if (Math.floor(time/6) !== tipN) { tipN = Math.floor(time/6); el.tip.textContent = TIPS[tipN % TIPS.length]; }
    if (doneAt && now - doneAt > 450 && prog > 0.97) { el.classList.add('out'); setTimeout(remove, 500); cancelAnimationFrame(raf); raf = 0; doneAt = -1; }
  }
  function remove(){ if (el && el.parentNode) el.parentNode.removeChild(el); el = null; }
  function show(name, icao, imgs){
    if (el) return; shown = Date.now(); prog = 0.02; doneAt = 0; AC = [mkAc(), mkAc()]; AC[0].t = 0.2; AC[1].t = 0.55; AC[1].kind = 'taxi'; AC[1].v = 0.035;
    build(name, icao, imgs); last = performance.now(); raf = requestAnimationFrame(frame);
  }
  function hide(){ if (el && !doneAt) doneAt = performance.now(); }
  window.cwLoading = { show: show, hide: hide };
  // the page that opens: the loading screen carried over from the page that was left
  var carried = null; try { carried = JSON.parse(sessionStorage.getItem(KEY) || 'null'); sessionStorage.removeItem(KEY); } catch (e) {}
  if (carried && Date.now() - carried.t < 30000) {
    show(carried.name, carried.icao, carried.imgs);
    var fin = function(){ setTimeout(hide, 350); };
    if (document.readyState === 'complete') fin(); else window.addEventListener('load', fin);
    setTimeout(hide, 25000);   // never stuck behind it
  }
  // leaving for another airport: the screen goes up at once and the next page picks it up
  window.cwNav = function(url, name, icao, imgs){
    if (name) { try { sessionStorage.setItem(KEY, JSON.stringify({ name: name, icao: icao || '', imgs: imgs || [], t: Date.now() })); } catch (e) {} show(name, icao, imgs); setTimeout(function(){ location.href = url; }, 60); }
    else location.href = url;
  };
  window.addEventListener('pageshow', function(e){ if (e.persisted) { hide(); } });   // back button
})();
