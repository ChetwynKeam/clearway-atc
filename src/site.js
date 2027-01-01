// ═════════════════════════ site: routing, overview, training, coach ═════════════════════════
const ROUTES = ['home', 'airports', 'lxgb', 'lpma', 'eglc', 'lowi', 'kjfk', 'egkk', 'lemd', 'egcc', 'egll', 'eggd', 'egnt', 'egpd', 'lfmn', 'enbr', 'lppt', 'egaa', 'lsgg', 'yssy', 'eidw', 'omdb', 'egph', 'eham', 'lszh', 'ekch', 'bikf', 'katl', 'rjtt', 'lfpg', 'ltfm', 'ymml', 'ybbn', 'zbaa', 'sim', 'career', 'credits'];
// One website: SITE_HOST's page (index.html) shows the whole site, with every airport's briefing and the whole Academy.
// Every other airport's page (SITE, from build.py) only runs its simulator: #sim, #ex/<exercise>, #wx/<preset>, #live, #resume.
// Anything else there goes to the host page. #embed turns a page into a map renderer for the host (see embedDraw).
const AP_ROUTE = { LXGB: 'lxgb', LPMA: 'lpma', EGLC: 'eglc', LOWI: 'lowi', KJFK: 'kjfk', EGKK: 'egkk', LEMD: 'lemd', EGCC: 'egcc', EGLL: 'egll', EGGD: 'eggd', EGNT: 'egnt', EGPD: 'egpd', LFMN: 'lfmn', ENBR: 'enbr', LPPT: 'lppt', EGAA: 'egaa', LSGG: 'lsgg', YSSY: 'yssy', EIDW: 'eidw', OMDB: 'omdb', EGPH: 'egph', EHAM: 'eham', LSZH: 'lszh', EKCH: 'ekch', BIKF: 'bikf', KATL: 'katl', RJTT: 'rjtt', LFPG: 'lfpg', LTFM: 'ltfm', YMML: 'ymml', YBBN: 'ybbn', ZBAA: 'zbaa' }, HOME_RT = AP_ROUTE[APT.icao];
const LIVE_APS = Object.keys(AP_ROUTE);
// an airport still in development (status 'dev' on the Airports list) shows in the Academy only on its own page
const apShown = ic => (AIRPORTS_NET.find(a => a.icao === ic) || {}).status !== 'dev' || ic === APT.icao;
const IS_HOST = APT.icao === SITE_HOST, EMBED = location.hash.startsWith('#embed');
const SIM_HASH = /^(sim|ex\/|wx\/|live$|resume$)/;
const otherPage = h => IS_HOST || EMBED || SIM_HASH.test(h) ? null : SITE[SITE_HOST] + '#' + (h || HOME_RT);
const isApRoute = r => Object.values(AP_ROUTE).includes(r);

// ── the tutorial: five short guided exercises at Bristol (taxi and take off, land and taxi in, one runway both ways, ground and tower skills, radar skills)
const TUT = ['bdep', 'barr', 'bmix', 'bgnd', 'brad'];
function tutorialStart(){
  try { localStorage.setItem('cw-tut', TUT[0]); localStorage.setItem('cw-tut-seen', '1'); } catch (_) {}
  closeTutorialOffer();
  if (APT.icao === 'EGGD') startExercise(TUT[0]); else goAirport(SITE.EGGD + '#ex/' + TUT[0], 'EGGD');
}
function closeTutorialOffer(){ const m = document.getElementById('tutOffer'); if (m) m.remove(); try { localStorage.setItem('cw-tut-seen', '1'); } catch (_) {} }
function tutorialOffer(){
  if (document.getElementById('tutOffer')) return;
  const m = document.createElement('div'); m.id = 'tutOffer';
  m.setAttribute('style', 'position:fixed;inset:0;z-index:900;background:rgba(8,18,32,.55);display:flex;align-items:center;justify-content:center;padding:20px');
  m.innerHTML = `<div role="dialog" aria-modal="true" aria-label="Tutorial" style="background:#fff;border-radius:16px;max-width:520px;width:100%;padding:28px 30px;box-shadow:0 20px 60px rgba(0,0,0,.35)">
    <div class="eyebrow">New here?</div><h2 style="margin:6px 0 10px;font-size:28px">Play the tutorial first</h2>
    <p style="margin:0 0 10px">You are the air traffic controller. Aircraft ask you for things; you answer with commands. The tutorial takes about ten minutes at Bristol, a small airport with one runway, and tells you each step as it comes:</p>
    <ol style="margin:0 0 18px;padding-left:20px"><li>Taxi an aircraft out, line it up and clear it for take-off</li><li>Bring an arrival onto the ILS, clear it to land and taxi it to its stand</li><li>Work both together on the one runway</li></ol>
    <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn primary" id="tutGo">Play the tutorial</button><button class="btn" id="tutSkip">Not now</button></div></div>`;
  document.body.appendChild(m);
  m.querySelector('#tutGo').onclick = tutorialStart; m.querySelector('#tutSkip').onclick = closeTutorialOffer;
  m.addEventListener('click', e => { if (e.target === m) closeTutorialOffer(); });
}
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-tutorial]'); if (t) { e.preventDefault(); tutorialOffer(); } });
// going to another airport's page (about 3 MB): the loading screen goes up at once (loader.js), then the page opens
// the airport's own screenshots (the site's shots folder, beside the main page) for the loading screen's background
function apShots(ic){ try { const base = new URL(SITE[SITE_HOST], location.href), k = ic.toLowerCase(); return ['vibe-1', 'vibe-2', 'vibe-3'].map(x => new URL('shots/' + k + '-' + x + '.jpg', base).href); } catch (_) { return []; } }
function goAirport(url, ic){ const ap = AIRPORTS_NET.find(a => a.icao === ic); if (window.cwNav && ap) cwNav(url, ap.name, ap.icao, apShots(ic)); else location.href = url; }
// a link to another airport is under the pointer or finger: fetch its opening picture, so the loading screen has it at once
['pointerover', 'pointerdown'].forEach(t => document.addEventListener(t, e => {
  const a = e.target.closest && e.target.closest('a[href]'); if (!a || !window.cwPeek) return;
  try { const u = new URL(a.href, location.href), ic = u.origin === location.origin && u.pathname !== location.pathname && Object.keys(SITE).find(k => new URL(SITE[k], location.href).pathname === u.pathname); if (ic) cwPeek(ic, apShots(ic)); } catch (_) {}
}, { passive: true }));
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a[href]'); if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.target) return;
  let u; try { u = new URL(a.href, location.href); } catch (_) { return; }
  if (u.origin !== location.origin || u.pathname === location.pathname) return;
  const ic = Object.keys(SITE).find(k => { try { return new URL(SITE[k], location.href).pathname === u.pathname; } catch (_) { return false; } });
  if (ic && window.cwNav) { e.preventDefault(); goAirport(a.href, ic); }
});

// the airport a block of the site belongs to: its data-apt, or the airport briefing page it sits on
const blockAp = el => { const a = el.closest('[data-apt]'); if (a) return a.dataset.apt; const p = el.closest('[data-page]'); return p && LIVE_APS.find(k => AP_ROUTE[k] === p.dataset.page) || null; };
if (otherPage(location.hash.slice(1))) location.replace(otherPage(location.hash.slice(1)));
if (!EMBED) try { localStorage.setItem('cw-airport', APT.icao); } catch(e) {}
let curRoute = null;
function go(r){
  if (!ROUTES.includes(r)) r = 'home';
  { const o = otherPage(r); if (o) { const ap = AIRPORTS_NET.find(a => AP_ROUTE[a.icao] === r); if (ap && window.cwNav) cwNav(o, ap.name, ap.icao, apShots(ap.icao)); else location.href = o; return; } }
  if (r === curRoute) return;
  const prev = curRoute; curRoute = r;
  // the host's own airport opens with no page change, so its loading film is shown here
  if (r === 'sim' && prev && prev !== 'sim' && !S.running && IS_HOST && !EMBED && window.cwFilm) cwFilm(AIRPORTS_NET.find(a => a.icao === APT.icao).name, APT.icao, apShots(APT.icao));
  document.body.dataset.route = r;
  document.querySelectorAll('[data-page]').forEach(p => p.hidden = p.dataset.page !== r);
  document.querySelectorAll('.nav [data-route]').forEach(a => a.classList.toggle('on', a.dataset.route === r));
  if (r === 'sim') { resize(); if (!S.running) setView(V.name || 'app'); }
  if (prev === 'sim' && r !== 'sim') exitFull();
  if (r !== 'sim' && prev === 'sim' && S.running && !S.paused) { S.paused = true; $('tgPause').textContent = 'Resume'; sys('Simulation paused while you are away from the scope.'); }
  if (r === 'home' || isApRoute(r)) requestAnimationFrame(renderThumbs);
  if (r === 'training') requestAnimationFrame(() => { renderFigure(); spy(); });
  if (r === 'career') renderCareer();
  if (r === 'airports' && !EMBED) { let seen = false; try { seen = localStorage.getItem('cw-tut-seen'); } catch (_) {} if (!seen) setTimeout(tutorialOffer, 600); }
  if (r === 'airports' && apf.view === 'map') requestAnimationFrame(wmRender);
  window.scrollTo(0, 0);
}
function fromHash(){
  const h = location.hash.replace('#', '');
  if (EMBED) return;
  { const o = otherPage(h); if (o) { location.replace(o); return; } }
  // from the host page's Academy, scenario cards and Live now links: #ex/<key>, #wx/<preset>, #live
  if (h.startsWith('ex/')) { const k = h.slice(3); if (EXERCISES[k]) { history.replaceState(null, '', '#sim'); return startExercise(k); } }
  if (h.startsWith('wx/')) { const k = h.slice(3); history.replaceState(null, '', '#sim'); return WX_PRESETS[k] ? openScenario(k) : go('sim'); }
  if (h === 'resume') { history.replaceState(null, '', '#sim'); go('sim'); return; }   // an old Continue link: just the simulator
  if (h === 'live') { history.replaceState(null, '', '#sim'); go('sim'); const sel = $('trafficSel'); if (!S.running) { sel.value = 'live'; sel.dispatchEvent(new Event('change')); } return; }
  if (ROUTES.includes(h)) return go(h);
  const el = h && document.getElementById(h);
  if (el && el.closest('[data-page="training"]')) { const ap = el.closest('[data-apt]'); if (ap) setEndorse(ap.dataset.apt); go('training'); requestAnimationFrame(() => el.scrollIntoView()); return; }
  go(curRoute || 'home');
}
window.addEventListener('hashchange', fromHash);
// An edge swipe (or the browser's back button) must not drop a running session back to the website. While a position is open
// there is always one spare history entry behind the console: going back lands on it, we put it back, and the session stays.
// The Leave button (tgExit) sets simLeaving so it can go.
let simLeaving = false, simGuarded = false, simGuardMsg = 0;
setInterval(() => { if (!simGuarded && S.running && curRoute === 'sim' && !EMBED) { try { history.pushState({ cwSim: 1 }, '', '#sim'); simGuarded = true; } catch (e) {} } else if (simGuarded && !S.running) simGuarded = false; }, 1000);
window.addEventListener('popstate', () => {
  if (!simGuarded || simLeaving || !S.running || curRoute !== 'sim') return;
  try { history.pushState({ cwSim: 1 }, '', '#sim'); } catch (e) {}
  if (Date.now() - simGuardMsg > 8000) { simGuardMsg = Date.now(); sys('Swiping back is switched off while a position is open. Use the ‹ button at the top left to leave.'); }
});

// top bar clock: real UTC, so the site feels like a live position
function topClock(){ const d = new Date(); $('topClock').textContent = 'UTC ' + d.toISOString().substr(11,5) + 'Z'; }
setInterval(topClock, 10000); topClock();

// ── airport network ──
// LXGB, LPMA, EGLC, LOWI, KJFK, EGKK, LEMD, EGCC, EGLL, EGGD, EGNT, EGPD, LFMN, ENBR, LPPT, EGAA, LSGG, YSSY, EIDW, OMDB, EGPH, EHAM, LSZH, EKCH, BIKF, KATL, RJTT, LFPG, LTFM, YMML, YBBN and ZBAA are built and open. The rest are the roadmap: real airports and runway designators, no invented performance data.
// ll: aerodrome reference point [lat, lon], for the pins on the Airports map.
const AIRPORTS_NET = [
  { icao:'LXGB', ll:[36.151, -5.349], iata:'GIB', name:'Gibraltar', ctry:'Gibraltar (UK)', region:'Europe', rwys:['09/27'], status:'live', pos:['APP','TWR','GND'], diff:4, blurb:'A public road across the runway, the levanter off the Rock, and Spanish restricted airspace at the fence.' },
  { icao:'LPMA', ll:[32.698, -16.774], iata:'FNC', name:'Madeira', ctry:'Portugal', region:'Europe', rwys:['05/23'], status:'live', isNew: true, pos:['APP','TWR','GND'], diff:5, blurb:'A runway extended over the sea on columns, strict wind limits, and a visual turn onto 05 past the cliffs.' },
  { icao:'EGLC', ll:[51.505, 0.055], iata:'LCY', name:'London City', ctry:'United Kingdom', region:'UK & Ireland', rwys:['09/27'], status:'live', isNew: true, pos:['APP','TWR','GND'], diff:4, blurb:'A 5.5° glidepath past the Canary Wharf towers, RNAV-only SIDs under the London TMA, and a short runway between two docks.' },
  { icao:'LOWI', ll:[47.26, 11.344], iata:'INN', name:'Innsbruck', ctry:'Austria', region:'Europe', rwys:['08/26'], status:'live', isNew: true, pos:['APP','TWR','GND'], diff:5, blurb:'An Alpine valley: the offset LOC/DME East, circling to 08, RNP AR approaches, arrivals and departures head-on, and föhn off the Brenner.' },
  { icao:'KJFK', ll:[40.640, -73.779], iata:'JFK', name:'New York JFK', ctry:'United States', region:'North America', rwys:['04L/22R','04R/22L','13L/31R','13R/31L'], status:'live', isNew: true, pos:['APP','TWR','GND'], diff:5, blurb:'Four runways in two parallel pairs on Jamaica Bay, arrivals crossing the departure runway, the Kennedy Five and FAA phraseology.' },
  { icao:'EGLL', ll:[51.47, -0.454], iata:'LHR', name:'London Heathrow', ctry:'United Kingdom', region:'UK & Ireland', rwys:['09L/27R','09R/27L'], status:'live', isNew: true, pos:['APP','TWR','GND'], diff:5, blurb:'The busiest two-runway airport in Europe. Four holding stacks, segregated mode with the 15:00 runway alternation, five terminals and a heavy wake mix, with Terminal 4 arrivals crossing the departure runway.' },
  { icao:'EGAA', ll:[54.658, -6.216], iata:'BFS', name:'Belfast', ctry:'United Kingdom', region:'UK & Ireland', rwys:['07/25','17/35','04/22'], status:'live', isNew: true, pos:['APP','TWR','GND'], diff:4, blurb:'Belfast International and Belfast City together: two airfields 14 miles apart under one approach, three runways, no SIDs or STARs but radar vectors over Belfast Lough, the BEL, HB and MAGEE holds, and City departures released by Aldergrove Radar.' },
  { icao:'EIDW', ll:[53.421, -6.270], iata:'DUB', name:'Dublin', ctry:'Ireland', region:'UK & Ireland', rwys:['10R/28L','10L/28R','16/34'], status:'live', isNew: true, pos:['APP','TWR','GND'], diff:5, blurb:'Three runways: the south runway and the new North Runway 1.6 km apart, the crossing 16/34, point merge arcs over the Irish Sea, separate RNAV SIDs for jets and turboprops, four piers and a full day of real Ryanair and Aer Lingus traffic.' },
  { icao:'OMDB', ll:[25.253, 55.364], iata:'DXB', name:'Dubai', ctry:'United Arab Emirates', region:'Middle East', rwys:['12L/30R','12R/30L'], status:'live', isNew: true, pos:['APP','TWR','GND'], diff:5, blurb:'The world\u2019s busiest international airport: two staggered parallel runways, one for landing and one for take-off, RNAV STARs with long downwind legs, follow-the-greens taxiing past every named stop bar, A380s at Terminal 3 and Emirates and flydubai banks around the clock.' },
  { icao:'EGPH', ll:[55.950, -3.373], iata:'EDI', name:'Edinburgh', ctry:'United Kingdom', region:'UK & Ireland', rwys:['06/24'], status:'live', isNew: true, pos:['APP','TWR','GND'], diff:4, blurb:'Scotland\u2019s busiest airport: one runway between the Forth and the Pentland Hills, taxiway Alfa the length of it, arrivals from the TARTN and STIRA holds onto a CAT III ILS, conventional SIDs with a noise turn right after take-off, and a full day of easyJet, Ryanair and Loganair traffic.' },
  { icao:'EHAM', ll:[52.308, 4.764], iata:'AMS', name:'Amsterdam Schiphol', ctry:'Netherlands', region:'Europe', rwys:['18R/36L','18C/36C','18L/36R','06/24','09/27','04/22'], status:'live', isNew: true, pos:['APP','TWR','GND'], diff:5, blurb:'Six runways: the Polderbaan far to the north-west over the A5 and the Hoofdvaart, the preferential runway system with its peak modes and night configuration, the Dutch noise rules, and a full day of KLM, Transavia and easyJet at the piers and aprons.' },
  { icao:'EGGD', ll:[51.383, -2.719], iata:'BRS', name:'Bristol', ctry:'United Kingdom', region:'UK & Ireland', rwys:['09/27'], status:'live', isNew: true, pos:['APP','TWR','GND'], diff:3, blurb:'One runway on a hilltop 600 ft up, with a parallel taxiway and three aprons. Arrivals from the BRI hold over the field, conventional SIDs that stop at 6,000 ft, and hill fog on Broadfield Down.' },
  { icao:'EGNT', ll:[55.038, -1.690], iata:'NCL', name:'Newcastle', ctry:'United Kingdom', region:'UK & Ireland', rwys:['07/25'], status:'live', isNew: true, pos:['APP','TWR','GND'], diff:3, blurb:'One runway in the north-east with taxiway Delta along its whole north side, a runway crossing to the south-side aprons, RNAV arrivals to the ETSES hold and every departure released by Newcastle Radar.' },
  { icao:'EGPD', ll:[57.203, -2.198], iata:'ABZ', name:'Aberdeen', ctry:'United Kingdom', region:'UK & Ireland', rwys:['16/34','05/23','14/32','36'], status:'live', isNew: true, pos:['APP','TWR','GND'], diff:5, blurb:'The North Sea\u2019s helicopter gateway: one runway for the aeroplanes, three more for the helicopters crossing and beside it, four operators\u2019 bases, offshore flights out and back on the real HMRI routes, a helicopter desk, and no SIDs or STARs.' },
  { icao:'LFMN', ll:[43.658, 7.216], iata:'NCE', name:'Nice', ctry:'France', region:'Europe', rwys:['04L/22R','04R/22L'], status:'live', isNew: true, pos:['APP','TWR','GND'], diff:5, blurb:'Two parallel runways built into the Baie des Anges: land on one, cross it and depart from the other, curved approaches round the Cap d\u2019Antibes and past the Cap Ferrat, and a heliport on the shore with the seven-minute shuttle to Monaco.' },
  { icao:'LPPT', ll:[38.774, -9.134], iata:'LIS', name:'Lisbon', ctry:'Portugal', region:'Europe', rwys:['02/20'], status:'live', isNew: true, pos:['APP','TWR','GND'], diff:4, blurb:'TAP\u2019s hub in the middle of the city: one runway for a landing and a take-off in turn all day, point merge arcs on both sides, and long-haul jets that cross it to reach the full length of 20.' },
  { icao:'ENBR', ll:[60.293, 5.218], iata:'BGO', name:'Bergen', ctry:'Norway', region:'Europe', rwys:['17/35'], status:'live', isNew: true, pos:['APP','TWR','GND'], diff:4, blurb:'Norway\u2019s oil and fjord gateway: one runway, point merge arcs over the islands on both sides, and offshore helicopters to Troll, Oseberg and Statfjord that land and take off on four marked spots of the taxiway beside the runway.' },
  { icao:'LSZH', ll:[47.458, 8.548], iata:'ZRH', name:'Zurich', ctry:'Switzerland', region:'Europe', rwys:['14/32','16/34','10/28'], status:'live', isNew: true, pos:['APP','TWR','GND'], diff:5, blurb:'Swiss\u2019s hub: three runways, two converging and one crossing, run by fixed operating concepts (north by day, east in the evening, south in the early morning) because of the German ordinance over the border, RNAV STARs to GIPOL, AMIKI and RILAX, the DEGES, GERSA and VEBIT SIDs, and Dock E out in the middle of the field across runway 28.' },
  { icao:'EKCH', ll:[55.618, 12.656], iata:'CPH', name:'Copenhagen', ctry:'Denmark', region:'Europe', rwys:['04L/22R','04R/22L','12/30'], status:'live', isNew: true, pos:['APP','TWR','GND'], diff:4, blurb:'SAS\u2019s hub on the Øresund: two staggered parallels and 12/30 crossing one of them, run by the preferential runway system: land 22L, depart 22R, the other parallel opened in SAS\u2019s banks, and 30 or 12 in a crosswind. Every taxi between the piers and the parallels crosses 12/30.' },
  { icao:'BIKF', ll:[63.985, -22.606], iata:'KEF', name:'Keflavik', ctry:'Iceland', region:'Europe', rwys:['01/19','10/28'], status:'live', isNew: true, pos:['APP','TWR','GND'], diff:3, blurb:'Iceland\u2019s gateway in the North Atlantic: two crossing runways, 01/19 and 10/28, one in use at a time as the wind turns, the transatlantic banks of Icelandair and the low-cost airlines, the DEVUD and BIRNA arrivals, and winter weather with de-icing at the stand.' },
  { icao:'KATL', ll:[33.640, -84.428], iata:'ATL', name:'Atlanta', ctry:'United States', region:'North America', rwys:['08L/26R','08R/26L','09L/27R','09R/27L','10/28'], status:'live', isNew: true, pos:['APP','TWR','GND'], diff:5, blurb:'The world\u2019s busiest airport: five parallel runways, a long taxiway crossing over the field, Delta\u2019s banks, the WHINZ, SINCA, ROME and LAGRANGE arrivals and FAA phraseology.' },
  { icao:'RJTT', ll:[35.553, 139.781], iata:'HND', name:'Tokyo Haneda', ctry:'Japan', region:'Asia', rwys:['16R/34L','04/22','16L/34R','05/23'], status:'live', isNew: true, pos:['APP','TWR','GND'], diff:5, blurb:'Japan\u2019s busiest airport, built out into Tokyo Bay: four runways, two of them crossing, flows that change with the wind and the time of day, the RNAV arrivals over the B\u014ds\u014d peninsula and three terminals of wide-body domestic traffic.' },
  { icao:'LSGG', ll:[46.238, 6.109], iata:'GVA', name:'Geneva', ctry:'Switzerland', region:'Europe', rwys:['04/22'], status:'live', isNew: true, pos:['APP','TWR','GND'], diff:4, blurb:'One long runway between the Jura and the Alps, three round satellites whose stands are taxi-in, taxi-out with apron buses carrying the passengers, RNAV SIDs and STARs over the lake and the bise.' },
  { icao:'YSSY', ll:[-33.946, 151.177], iata:'SYD', name:'Sydney', ctry:'Australia', region:'Oceania', rwys:['07/25','16L/34R','16R/34L'], status:'live', isNew: true, pos:['APP','TWR','GND'], diff:4, blurb:'Three runways on Botany Bay: a long parallel for the heavy jets and a short one for the landings, the crossing 07/25, RNAV SIDs and STARs, and a curfew at 23:00.' },
  { icao:'EGKK', ll:[51.148, -0.19], iata:'LGW', name:'London Gatwick', ctry:'United Kingdom', region:'UK & Ireland', rwys:['08R/26L'], status:'live', isNew: true, pos:['APP','TWR','GND'], diff:4, blurb:'The world’s busiest single runway, in mixed mode: fit every departure into the gaps between arrivals from the TIMBA and WILLO holds. The old 08L/26R is now a taxiway.' },
  { icao:'ZBAA', ll:[40.073, 116.598], iata:'PEK', name:'Beijing Capital', ctry:'China', region:'Asia', rwys:['01/19','18L/36R','18R/36L'], status:'live', isNew: true, pos:['APP','TWR','GND'], diff:5, blurb:'Three parallel runways with independent parallel approaches, Terminal 3 and its satellites between two of them, and Air China\u2019s hub traffic.' },
  { icao:'YBBN', ll:[-27.384, 153.118], iata:'BNE', name:'Brisbane', ctry:'Australia', region:'Oceania', rwys:['01L/19R','01R/19L'], status:'live', isNew: true, pos:['APP','TWR','GND'], diff:4, blurb:'Two parallel runways, each landing and departing at once, with the city on one side and Moreton Bay on the other.' },
  { icao:'YMML', ll:[-37.673, 144.843], iata:'MEL', name:'Melbourne', ctry:'Australia', region:'Oceania', rwys:['09/27','16/34'], status:'live', isNew: true, pos:['APP','TWR','GND'], diff:4, blurb:'Tullamarine\u2019s two crossing runways: land on one and depart the other, with the arrivals round from all sides and no curfew.' },
  { icao:'LTFM', ll:[41.275, 28.752], iata:'IST', name:'Istanbul', ctry:'Turkey', region:'Europe', rwys:['16L/34R','16R/34L','17L/35R','17R/35L','18/36','09'], status:'live', isNew: true, pos:['APP','TWR','GND'], diff:5, blurb:'Five north–south runways and the departure-only 09 by the Black Sea, with three independent approaches and three departure streams at once, feeding the Turkish Airlines hub.' },
  { icao:'LFPG', ll:[49.010, 2.548], iata:'CDG', name:'Paris Charles de Gaulle', ctry:'France', region:'Europe', rwys:['08L/26R','08R/26L','09L/27R','09R/27L'], status:'live', isNew: true, pos:['APP','TWR','GND'], diff:5, blurb:'Two pairs of parallel runways and independent parallel approaches, three terminals with their satellites between them, and arrivals crossing the departure runway on their way in.' },
  { icao:'LEMD', ll:[40.472, -3.561], iata:'MAD', name:'Madrid-Barajas', ctry:'Spain', region:'Europe', rwys:['14L/32R','14R/32L','18L/36R','18R/36L'], status:'live', isNew: true, pos:['APP','TWR','GND'], diff:5, blurb:'Four runways at once: parallel ILS approaches to 32L and 32R, departures off 36L and 36R, a north and a south flow, and arrivals crossing 18R/36L between Terminals 4 and 4S.' },
  { icao:'EGCC', ll:[53.354, -2.275], iata:'MAN', name:'Manchester', ctry:'United Kingdom', region:'UK & Ireland', rwys:['05L/23R','05R/23L'], status:'live', isNew: true, pos:['APP','TWR','GND'], diff:4, blurb:'Two parallel runways in segregated mode: land on one, depart from the other across it. Arrivals from the ROSUN, MIRSI and DAYNE holds, SIDs that stop at 5,000 ft, the Pennines to the east.' },
];
const STATUS_TXT = { dev: 'In development', plan: 'Planned' };
// runway diagram drawn from the designators: heading = number × 10, parallels offset left/right
function rwyDiagram(ap){
  const W = 300, H = 150, cx0 = W/2, cy0 = H/2, L = 104, out = [];
  out.push(`<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">`);
  out.push(`<g stroke="#cfd8e3" fill="none">${[30,52].map(r => `<circle cx="${cx0}" cy="${cy0}" r="${r}"/>`).join('')}</g>`);
  for (let a = 0; a < 360; a += 30) { const s = Math.sin(a*D2R), c = Math.cos(a*D2R); out.push(`<line x1="${cx0+s*58}" y1="${cy0-c*58}" x2="${cx0+s*(a%90?62:66)}" y2="${cy0-c*(a%90?62:66)}" stroke="#a9b6c6"/>`); }
  out.push(`<text x="${cx0}" y="${cy0-69}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9" fill="#66778b">N</text>`);
  const n = ap.rwys.length;
  ap.rwys.forEach((r, k) => {
    const [a, b] = r.split('/'), hdg = parseInt(a, 10)*10, side = a.endsWith('L') ? -1 : a.endsWith('R') ? 1 : (n > 1 ? (k ? 1 : -1) : 0);
    const par = n > 1 && ap.rwys.every(x => /[LR]/.test(x)), off = n > 1 ? side*13 : 0, len = n > 1 ? (k ? L*0.9 : L) : L;
    const tx = cx0 + Math.cos(hdg*D2R)*off, ty = cy0 + Math.sin(hdg*D2R)*off;
    const rot = hdg - 90;
    out.push(`<g transform="translate(${tx.toFixed(1)} ${ty.toFixed(1)}) rotate(${rot})">`);
    out.push(`<rect x="${-len/2}" y="-4.5" width="${len}" height="9" rx="1" fill="${ap.status === 'live' ? '#0b2a4a' : '#7b8da3'}"/>`);
    out.push(`<line x1="${-len/2+12}" y1="0" x2="${len/2-12}" y2="0" stroke="#ffffff" stroke-width="1.2" stroke-dasharray="5 4"/>`);
    out.push(`</g>`);
    // designators at each end, upright
    const ex = Math.sin(hdg*D2R)*(len/2+12), ey = -Math.cos(hdg*D2R)*(len/2+12);
    out.push(`<text x="${(tx-ex).toFixed(1)}" y="${(ty-ey+3).toFixed(1)}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="10" fill="#3a4a5e">${a}</text>`);
    out.push(`<text x="${(tx+ex).toFixed(1)}" y="${(ty+ey+3).toFixed(1)}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="10" fill="#3a4a5e">${b}</text>`);
  });
  out.push('</svg>'); return out.join('');
}
function apCard(ap){
  const rt = AP_ROUTE[ap.icao];
  const live = ap.status === 'live', tag = live ? 'a' : 'div';
  const href = live ? '#' + rt : '';
  return `<${tag} class="ap${live ? '' : ' off'}"${live ? ` href="${href}"` : ''}>
    <div class="dia">${rwyDiagram(ap)}</div>
    <div class="bd"><div class="id"><span class="icao">${ap.icao}</span><span class="icao" style="color:var(--faint)">${ap.iata}</span>${live ? '' : `<span class="badge ${ap.status}">${STATUS_TXT[ap.status]}</span>`}${ap.isNew ? '<span class="badge new">New</span>' : ''}</div>
    <h3>${esc(ap.name)}</h3><div class="ctry">${esc(ap.ctry)} · ${esc(ap.region)}</div><p>${esc(ap.blurb)}</p>
    <div class="ft">${ap.pos.map(p => `<span class="pos">${p}</span>`).join('')}<span>RWY ${ap.rwys.join(' · ')}</span><span class="diff" title="Difficulty ${ap.diff} of 5">${[1,2,3,4,5].map(i => `<i class="${i <= ap.diff ? 'on' : ''}"></i>`).join('')}</span></div></div>
  </${tag}>`;
}
const apf = { region: 'All', q: '', view: 'list' };
function renderAirports(){
  $('apFeatured').innerHTML = AIRPORTS_NET.slice(0, 8).map(apCard).join('');
  const regions = ['All', ...new Set(AIRPORTS_NET.map(a => a.region))];
  $('apRegions').innerHTML = regions.map(r => `<button type="button" class="${r === apf.region ? 'on' : ''}" data-r="${esc(r)}">${esc(r)}</button>`).join('');
  $('apRegions').querySelectorAll('button').forEach(b => b.onclick = () => { apf.region = b.dataset.r; renderAirports(); if (apf.view === 'map') wmFit(); });
  const q = apf.q.trim().toLowerCase();
  const list = AIRPORTS_NET.filter(a => (apf.region === 'All' || a.region === apf.region) && (!q || [a.icao, a.iata, a.name, a.ctry].join(' ').toLowerCase().includes(q)));
  $('apGrid').innerHTML = list.map(apCard).join(''); $('apEmpty').hidden = list.length > 0;
  WM.list = list; if (apf.view === 'map') wmRender();
  if ($('statAirports')) { $('statAirports').textContent = AIRPORTS_NET.length; $('statLive').textContent = AIRPORTS_NET.filter(a => a.status === 'live').length; }
}
$('apSearch').addEventListener('input', e => { apf.q = e.target.value; renderAirports(); });

// ── airports: world map view ──
// A flat Web Mercator world (OpenStreetMap tiles) with a pin per airport, coloured by status. Pins close together
// on screen merge into a numbered cluster; clicking one zooms in. Open airports go straight to their page; roadmap
// airports show a short card. Where tiles can't load (the claude.ai viewer) the map keeps a plain ocean and graticule.
const WM = { list: AIRPORTS_NET, cx: 0.5, cy: 0.5, z: 1, tiles: new Map(), ok: 0, err: 0, failed: false, w: 0, h: 0, dpr: 1, raf: 0, sel: null };
const WM_COL = { live: '#12805c', dev: '#c2700a', plan: '#7b8da3' };
const WM_RANK = { live: 0, dev: 1, plan: 2 };
const wmX = lon => (lon + 180)/360;
const wmY = lat => { const r = clamp(lat, -85, 85)*D2R; return (1 - Math.log(Math.tan(r) + 1/Math.cos(r))/Math.PI)/2; };
const wmLat = y => Math.atan(Math.sinh(Math.PI*(1 - 2*y)))*R2D;
const wmWorld = () => 256*2**WM.z;
const wmZmin = () => Math.max(0, Math.log2(Math.max(WM.w, WM.h)/256) - 0.05);
function wmClamp(){
  WM.z = clamp(WM.z, wmZmin(), 12);
  const ws = wmWorld(), hy = WM.h/2/ws;
  WM.cy = hy >= 0.5 ? 0.5 : clamp(WM.cy, hy, 1 - hy);
  WM.cx = ((WM.cx % 1) + 1) % 1;
}
// screen position of a point, taking the copy of the (wrapping) world nearest the centre
function wmScreen(nx, ny){
  const ws = wmWorld(); let dx = nx - WM.cx; dx -= Math.round(dx);
  return [WM.w/2 + dx*ws, WM.h/2 + (ny - WM.cy)*ws];
}
function wmTile(z, x, y){
  const k = `${z}/${x}/${y}`; let t = WM.tiles.get(k);
  if (!t) {
    if (WM.tiles.size > 400) { const old = [...WM.tiles.entries()].sort((a, b) => a[1].use - b[1].use).slice(0, 120); for (const [kk] of old) WM.tiles.delete(kk); }
    const img = new Image(); t = { img, ok: false, use: 0 };
    img.onload = () => { t.ok = true; WM.ok++; wmDraw(); };
    img.onerror = () => { WM.err++; if (!WM.ok && WM.err >= 4 && !WM.failed) { WM.failed = true; wmDraw(); } };
    img.src = MAP_SRC.street.url(z, x, y); WM.tiles.set(k, t);
  }
  t.use = ++TILE.use; return t;
}
function wmDraw(){
  if (WM.raf) return;
  WM.raf = requestAnimationFrame(() => { WM.raf = 0; wmPaint(); wmPins(); });
}
function wmPaint(){
  const cv = $('apMapCv'), g = cv.getContext('2d'), { w, h, dpr } = WM;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#aad3df'; g.fillRect(0, 0, w, h);    // OSM's own sea colour, so the fallback and the tiles match
  const ws = wmWorld();
  if (!WM.failed) {
    const tz = clamp(Math.round(WM.z), 0, 19), n = 2**tz, ts = ws/n;
    const x0 = Math.floor((WM.cx - w/2/ws)*n), x1 = Math.floor((WM.cx + w/2/ws)*n);
    const y0 = Math.max(0, Math.floor((WM.cy - h/2/ws)*n)), y1 = Math.min(n - 1, Math.floor((WM.cy + h/2/ws)*n));
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      const xx = ((x % n) + n) % n, X = Math.floor(w/2 + (x/n - WM.cx)*ws), Y = Math.floor(h/2 + (y/n - WM.cy)*ws), S = Math.ceil(ts) + 1;
      const t = wmTile(tz, xx, y);
      if (t.ok) { g.drawImage(t.img, X, Y, S, S); continue; }
      // not loaded yet: stretch the nearest loaded parent tile so panning never flashes blank
      for (let up = 1; up <= tz; up++) {
        const k = 2**up, p = WM.tiles.get(`${tz - up}/${Math.floor(xx/k)}/${Math.floor(y/k)}`);
        if (p && p.ok) { const s = 256/k; g.drawImage(p.img, (xx % k)*s, (y % k)*s, s, s, X, Y, S, S); break; }
      }
    }
  }
  if (WM.failed) {
    // graticule every 30° (15° once zoomed in), with the equator and Greenwich a little stronger
    const step = WM.z > 3 ? 15 : 30;
    g.lineWidth = 1; g.font = '11px JetBrains Mono, monospace'; g.fillStyle = 'rgba(11,42,74,.45)';
    for (let lon = -180; lon < 180; lon += step) {
      const [X] = wmScreen(wmX(lon), 0); g.strokeStyle = lon === 0 ? 'rgba(11,42,74,.35)' : 'rgba(11,42,74,.16)';
      g.beginPath(); g.moveTo(X + .5, 0); g.lineTo(X + .5, h); g.stroke();
      g.fillText((Math.abs(lon)) + '°' + (lon < 0 ? 'W' : lon > 0 ? 'E' : ''), X + 4, h - 26);
    }
    for (let lat = -75; lat <= 75; lat += step) {
      const [, Y] = wmScreen(0, wmY(lat)); if (Y < 0 || Y > h) continue;
      g.strokeStyle = lat === 0 ? 'rgba(11,42,74,.35)' : 'rgba(11,42,74,.16)';
      g.beginPath(); g.moveTo(0, Y + .5); g.lineTo(w, Y + .5); g.stroke();
      g.fillText(Math.abs(lat) + '°' + (lat < 0 ? 'S' : lat > 0 ? 'N' : ''), 6, Y - 4);
    }
  }
  if (WM.failed && !WM.noted) { WM.noted = true; $('apMapCredit').textContent = 'Map imagery can’t load here: showing a plain grid'; }
}
// pins: merge ones closer than 26 px into clusters, then lay out as buttons over the canvas
function wmPins(){
  const pts = WM.list.map(ap => { const [x, y] = wmScreen(wmX(ap.ll[1]), wmY(ap.ll[0])); return { ap, x, y }; });
  const groups = [];
  pts.sort((a, b) => WM_RANK[a.ap.status] - WM_RANK[b.ap.status]).forEach(p => {
    const g = groups.find(g => Math.hypot(g.x - p.x, g.y - p.y) < 26);
    if (g) { g.m.push(p); g.x = g.m.reduce((s, q) => s + q.x, 0)/g.m.length; g.y = g.m.reduce((s, q) => s + q.y, 0)/g.m.length; }
    else groups.push({ x: p.x, y: p.y, m: [p] });
  });
  const vis = groups.filter(g => g.x > -30 && g.x < WM.w + 30 && g.y > -30 && g.y < WM.h + 30);
  $('apMapPins').innerHTML = vis.map((g, i) => {
    if (g.m.length > 1) {
      const names = g.m.map(p => p.ap.name).join(', '), st = g.m[0].ap.status;
      return `<button type="button" class="wm-clu" data-g="${i}" style="left:${g.x.toFixed(1)}px;top:${g.y.toFixed(1)}px;--c:${WM_COL[st]}" aria-label="${g.m.length} airports: ${esc(names)}. Zoom in" title="${esc(names)}">${g.m.length}</button>`;
    }
    const ap = g.m[0].ap, live = ap.status === 'live';
    const lab = live ? ap.name : `${ap.name}, ${STATUS_TXT[ap.status]}`;
    return `<button type="button" class="wm-pin${WM.sel === ap.icao ? ' sel' : ''}" data-icao="${ap.icao}" style="left:${g.x.toFixed(1)}px;top:${g.y.toFixed(1)}px;--c:${WM_COL[ap.status]}" aria-label="${esc(lab)}${live ? '. Open its page' : ''}" title="${esc(lab)}"><svg viewBox="0 0 24 32" aria-hidden="true"><path d="M12 31C12 31 2 18.6 2 11.5A10 10 0 0 1 22 11.5C22 18.6 12 31 12 31Z"/><circle cx="12" cy="11.5" r="4"/></svg><span>${ap.icao}</span></button>`;
  }).join('');
  $('apMapPins').querySelectorAll('.wm-clu').forEach(b => b.onclick = () => { const g = vis[+b.dataset.g]; wmFitPts(g.m.map(p => p.ap), 2, 11); });
  $('apMapPins').querySelectorAll('.wm-pin').forEach(b => b.onclick = e => { e.stopPropagation(); wmOpen(b.dataset.icao); });
  wmPopPlace();
}
function wmHref(ap){ return '#' + AP_ROUTE[ap.icao]; }
function wmOpen(icao){
  const ap = AIRPORTS_NET.find(a => a.icao === icao);
  if (ap.status === 'live') { location.href = wmHref(ap); return; }
  // roadmap airports have no page yet: show a short card at the pin
  WM.sel = icao;
  $('apMapPop').innerHTML = `<button type="button" class="x" aria-label="Close">×</button>
    <div class="id"><span class="icao">${ap.icao}</span><span class="icao" style="color:var(--faint)">${ap.iata}</span><span class="badge ${ap.status}">${STATUS_TXT[ap.status]}</span></div>
    <h3>${esc(ap.name)}</h3><div class="ctry">${esc(ap.ctry)} · RWY ${ap.rwys.join(' · ')}</div><p>${esc(ap.blurb)}</p>
    <div class="note">On the roadmap. It can't be controlled yet.</div>`;
  $('apMapPop').hidden = false; $('apMapPop').querySelector('.x').onclick = wmClose;
  wmPins();
}
function wmClose(){ if (!WM.sel) return; WM.sel = null; $('apMapPop').hidden = true; wmPins(); }
function wmPopPlace(){
  const pop = $('apMapPop'); if (!WM.sel || pop.hidden) return;
  const ap = AIRPORTS_NET.find(a => a.icao === WM.sel), [x, y] = wmScreen(wmX(ap.ll[1]), wmY(ap.ll[0]));
  if (!WM.list.includes(ap) || x < 0 || x > WM.w || y < 0 || y > WM.h) { WM.sel = null; pop.hidden = true; return; }
  const pw = pop.offsetWidth, ph = pop.offsetHeight;
  pop.style.left = clamp(x - pw/2, 8, WM.w - pw - 8) + 'px';
  pop.style.top = (y - 40 - ph > 8 ? y - 40 - ph : Math.min(y + 14, WM.h - ph - 8)) + 'px';
}
// frame a set of airports (or the whole world when empty), zooming in at least minStep and no further than maxZ
function wmFitPts(aps, minStep, maxZ = 6){
  if (!aps.length) { WM.cx = 0.5; WM.cy = 0.5; WM.z = 0; wmClamp(); return wmDraw(); }
  const xs = aps.map(a => wmX(a.ll[1])), ys = aps.map(a => wmY(a.ll[0]));
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const span = Math.max((x1 - x0)/(WM.w - 120), (y1 - y0)/(WM.h - 120), 1e-9);
  let z = Math.min(Math.log2(1/(256*span)), maxZ);
  if (minStep) z = Math.min(Math.max(z, WM.z + minStep), 11);
  WM.cx = (x0 + x1)/2; WM.cy = (y0 + y1)/2; WM.z = z; wmClamp(); wmDraw();
}
function wmFit(){ wmFitPts(WM.list); }
function wmSize(){
  const box = $('apMap'), r = box.getBoundingClientRect(); if (!r.width) return false;
  WM.dpr = window.devicePixelRatio || 1; WM.w = r.width; WM.h = r.height;
  const cv = $('apMapCv'); cv.width = Math.round(r.width*WM.dpr); cv.height = Math.round(r.height*WM.dpr);
  wmClamp(); return true;
}
function wmRender(){ if (wmSize()) wmDraw(); }
function wmZoomAt(dz, px, py){
  // keep the point under the cursor fixed
  const ws0 = wmWorld(), nx = WM.cx + (px - WM.w/2)/ws0, ny = WM.cy + (py - WM.h/2)/ws0;
  WM.z += dz; wmClamp();
  const ws = wmWorld(); WM.cx = nx - (px - WM.w/2)/ws; WM.cy = ny - (py - WM.h/2)/ws; wmClamp(); wmDraw();
}
function setApView(v){
  apf.view = v;
  $('apView').dataset.v = v;
  $('apView').querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.v === v)));
  $('apGrid').hidden = v !== 'list'; $('apMap').hidden = v !== 'map';
  if (v === 'map') { const first = !WM.w; wmSize(); if (first) wmFit(); wmDraw(); }
}
$('apView').querySelectorAll('button').forEach(b => b.onclick = () => setApView(b.dataset.v));
$('apView').addEventListener('keydown', e => { if (/^Arrow/.test(e.key)) { e.preventDefault(); const v = apf.view === 'list' ? 'map' : 'list'; setApView(v); $('apView').querySelector(`[data-v="${v}"]`).focus(); } });
$('apMap').querySelector('.wm-zoom').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const dz = +b.dataset.z;
  if (dz) wmZoomAt(dz, WM.w/2, WM.h/2); else { WM.z = 0; WM.cx = 0.5; WM.cy = 0.5; wmClamp(); wmDraw(); }
});
$('apMap').addEventListener('wheel', e => {
  e.preventDefault(); const r = $('apMap').getBoundingClientRect();
  wmZoomAt(clamp(-e.deltaY*(e.deltaMode ? 0.05 : 0.0025), -1, 1), e.clientX - r.left, e.clientY - r.top);
}, { passive: false });
{ // drag to pan, pinch to zoom; a press that doesn't move is a click
  const ptr = new Map(); let pinch = null, moved = false;
  const box = $('apMap');
  box.addEventListener('pointerdown', e => {
    if (e.target.closest('button, a, .wm-pop')) return;
    box.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); moved = false;
    if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: WM.z }; }
  });
  box.addEventListener('pointermove', e => {
    const p = ptr.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p[0], dy = e.clientY - p[1]; ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (Math.abs(dx) + Math.abs(dy) > 0) moved = true;
    if (ptr.size === 2 && pinch) {
      const [a, b] = [...ptr.values()], r = box.getBoundingClientRect();
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]); wmZoomAt(pinch.z + Math.log2(d/pinch.d) - WM.z, (a[0] + b[0])/2 - r.left, (a[1] + b[1])/2 - r.top);
      return;
    }
    if (ptr.size === 1) { const ws = wmWorld(); WM.cx -= dx/ws; WM.cy -= dy/ws; wmClamp(); wmDraw(); box.classList.add('drag'); }
  });
  const up = e => {
    if (!ptr.delete(e.pointerId)) return; if (ptr.size < 2) pinch = null;
    if (!ptr.size) { box.classList.remove('drag'); if (!moved) wmClose(); }
  };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  box.addEventListener('dblclick', e => { if (e.target.closest('button, .wm-pop')) return; const r = box.getBoundingClientRect(); wmZoomAt(1, e.clientX - r.left, e.clientY - r.top); });
}
window.addEventListener('resize', () => { if (apf.view === 'map' && curRoute === 'airports') wmRender(); });

// ── overview: animated hero scope ──
const hero = { cv: $('heroScope'), base: null, map: null, ang: 0, blips: [], trail: [] };
const HERO_TRAFFIC = APT.site && APT.site.hero ? APT.site.hero() : APT.icao === 'LPMA' ? [
  ['TAP1681', 33.30, -16.15, 225, 280, PAL.light.arr], ['EZY8712', 32.68, -16.62, 87, 220, PAL.light.dep],
  ['EXS1291', 33.35, -16.95, 160, 250, PAL.light.arr], ['IBB3021', 32.25, -16.45, 20, 230, PAL.light.arr],
  ['TOM4407', 32.95, -16.40, 40, 260, PAL.light.dep], ['TAP211', 31.95, -17.45, 30, 450, 'rgba(60,75,95,.7)'],
  ['RYR5TQ', 33.55, -17.30, 160, 440, 'rgba(60,75,95,.7)'], ['CFG1KD', 32.15, -15.95, 330, 440, 'rgba(60,75,95,.7)']
] : [
  // [label, start lat, lon, track, speed kt, colour]
  ['BAW492',  36.62, -4.55, 236, 290, PAL.light.arr], ['EZY8902', 36.18, -5.33, 70, 230, PAL.light.dep],
  ['RAM1472', 35.80, -5.55, 25, 210, PAL.light.arr], ['TOM6262', 36.40, -4.85, 245, 260, PAL.light.arr],
  ['EXS97K',  36.05, -5.20, 92, 250, PAL.light.dep], ['IBE3421', 35.70, -4.70, 300, 440, 'rgba(60,75,95,.7)'],
  ['RYR8RK',  36.75, -5.95, 140, 420, 'rgba(60,75,95,.7)'], ['VLG41AM', 35.95, -6.20, 60, 430, 'rgba(60,75,95,.7)']
];
function heroInit(){
  if (!hero.cv) return false;   // the home page now shows a screenshot instead of the animated radar
  const r = hero.cv.getBoundingClientRect(); if (!r.width) return false;
  hero.base = document.createElement('canvas'); hero.base.style.width = r.width + 'px'; hero.base.style.height = r.height + 'px';
  // drawTo sizes from getBoundingClientRect, which a detached canvas lacks: borrow the hero canvas for the static map
  const dpr = window.devicePixelRatio || 1;
  hero.map = drawTo(hero.cv, 'app', { acs: [], proc: true, tweak: v => { v.cy = RADAR_REF[1] - 1; v.scale = r.height/62; v.cx = RADAR_REF[0] + (r.width > 700 ? 3 : 0); } });
  hero.base.width = hero.cv.width; hero.base.height = hero.cv.height;
  hero.base.getContext('2d').drawImage(hero.cv, 0, 0);
  hero.dpr = dpr; hero.w = r.width; hero.h = r.height;
  hero.blips = HERO_TRAFFIC.map(([cs, la, lo, trk, kt, col]) => ({ cs, p: xy(la, lo), trk, kt, col, hist: [] }));
  return true;
}
let heroLast = performance.now();
function heroFrame(now){
  const dt = Math.min(0.1, (now - heroLast)/1000); heroLast = now;
  if (curRoute === 'home' && (hero.map || heroInit())) {
    const g = hero.cv.getContext('2d'), m = hero.map, w = hero.w, h = hero.h;
    const hx = x => w/2 + (x - m.cx)*m.scale, hy = y => h/2 - (MY(y) - MY(m.cy))*m.scale;
    g.setTransform(1,0,0,1,0,0); g.drawImage(hero.base, 0, 0); g.setTransform(hero.dpr,0,0,hero.dpr,0,0);
    const ox = hx(RADAR_REF[0]), oy = hy(RADAR_REF[1]), R = Math.hypot(w, h);
    const prevAng = hero.ang; hero.ang = (hero.ang + dt*Math.PI*2/4.8) % (Math.PI*2);
    // sweep wedge
    const grd = g.createConicGradient ? g.createConicGradient(hero.ang - Math.PI/2 - 0.9, ox, oy) : null;
    if (grd) { grd.addColorStop(0, 'rgba(31,94,255,0)'); grd.addColorStop(0.143, 'rgba(31,94,255,.14)'); grd.addColorStop(0.1431, 'rgba(31,94,255,0)'); g.fillStyle = grd; g.fillRect(0,0,w,h); }
    g.strokeStyle = 'rgba(31,94,255,.5)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(ox, oy); g.lineTo(ox + Math.sin(hero.ang)*R, oy - Math.cos(hero.ang)*R); g.stroke();
    // targets move continuously; the displayed return only updates as the sweep passes
    for (const b of hero.blips) {
      const sp = b.kt/3600*dt*6; // 6× time so the picture visibly moves
      b.p = [b.p[0] + Math.sin(b.trk*D2R)*sp, b.p[1] + Math.cos(b.trk*D2R)*sp];
      if (Math.hypot(b.p[0] - RADAR_REF[0], b.p[1] - RADAR_REF[1]) > 46) { b.trk = (b.trk + 180) % 360; }
      const a = (Math.atan2(b.p[0] - RADAR_REF[0], b.p[1] - RADAR_REF[1]) + Math.PI*2) % (Math.PI*2);
      const crossed = prevAng <= hero.ang ? (a > prevAng && a <= hero.ang) : (a > prevAng || a <= hero.ang);
      if (crossed || !b.shown) { if (b.shown) { b.hist.unshift(b.shown); b.hist.length = Math.min(b.hist.length, 5); } b.shown = [...b.p]; b.lit = now; }
      for (let i = 0; i < b.hist.length; i++) { g.fillStyle = `rgba(11,42,74,${0.4 - i*0.07})`; g.fillRect(hx(b.hist[i][0]) - 1, hy(b.hist[i][1]) - 1, 2, 2); }
      const X = hx(b.shown[0]), Y = hy(b.shown[1]), fade = clamp(1 - (now - b.lit)/4800, 0.45, 1);
      g.globalAlpha = fade; g.strokeStyle = b.col; g.lineWidth = 1.4; g.strokeRect(X - 3.5, Y - 3.5, 7, 7);
      g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.sin(b.trk*D2R)*16, Y - Math.cos(b.trk*D2R)*16); g.stroke();
      g.fillStyle = b.col; g.font = `500 11px ${FONT_D}`; g.fillText(b.cs, X + 8, Y - 6); g.globalAlpha = 1;
    }
  }
  requestAnimationFrame(heroFrame);
}
window.addEventListener('resize', () => { hero.map = null; if (curRoute === 'home' || isApRoute(curRoute)) renderThumbs(); if (curRoute === 'training') renderFigure(); if (curRoute === 'career') renderCareer(); });

// position thumbnails reuse the real renderer
// sample traffic for the previews: parked, taxiing, on final and climbing out
function demoTraffic(){
  const mk = (cs, t, k, set) => { const ac = new Aircraft({ cs, t, k, o: 'EGLL', d: 'EGKK' }); ac.kind = k; Object.assign(ac, set); ac.trk = ac.hdg; return ac; };
  const st = id => STANDS.find(s => s.id === id), park = (id, extra) => ({ ground: true, state: 'PARKED', stand: st(id), x: st(id).p[0], y: st(id).p[1], hdg: st(id).hdg, reqAt: 0, need: 'Start-up', ...extra });
  if (APT.site && APT.site.demo) return APT.site.demo(mk, park);
  if (APT.icao === 'LPMA') {
    // on the visual circuit to 05, rounding Rosário onto short final
    const FP = FINAL[RW_LO].pts, k0 = FP.length - 3, fin = FP[k0], fhd = Math.round(norm(Math.atan2(FP[k0+1][0] - fin[0], FP[k0+1][1] - fin[1])/D2R)), end = rm(RWY_M, 0), out = [end[0] + Math.sin(100*D2R)*5, end[1] + Math.cos(100*D2R)*5], twy = GN.JC.p;
    const pil = WP.PILIM.p, ent = ENTRY.N, inb = [pil[0] + (ent[0] - pil[0])*0.2, pil[1] + (ent[1] - pil[1])*0.2];
    return [
      mk('TAP1680', 'A20N', 'DEP', park('A3', { need: null, reqAt: 99999 })), mk('EZY8712', 'A20N', 'DEP', park('A6', { need: null, reqAt: 99999 })), mk('TOM4407', 'B38M', 'DEP', park('A9', { need: null, reqAt: 99999 })),
      mk('IBB3020', 'AT76', 'DEP', park('A12', { need: null, reqAt: 99999 })),
      mk('EXS1292', 'B738', 'DEP', { ground: true, state: 'TAXI', hp: 'C', x: twy[0], y: twy[1], hdg: CRS_HI, gs: 12 }),
      mk('TAP1681', 'A21N', 'ARR', { state: 'FINAL', mode: 'FINAL', app: RW_LO, freq: 'TWR', x: fin[0], y: fin[1], hdg: fhd, alt: 600, gs: 140, vs: -700, o: 'LPPT' }),
      mk('EZY8714', 'A20N', 'DEP', { state: 'CLIMB', x: out[0], y: out[1], hdg: 90, alt: 5000, gs: 220, vs: 1500, tgtAlt: 6000, d: 'EGKK' }),
      mk('EXS1291', 'B738', 'ARR', { state: 'INBOUND', x: inb[0], y: inb[1], hdg: 200, alt: 9000, gs: 260, vs: -1200, tgtAlt: 5000, o: 'EGCC' })
    ];
  }
  const fin = rm(THR27_M + 2.1*1852, 0), out = rm(-9*1852, -9*1852), twy = GN.L4.p, inb = xy(36.42, -4.86);
  return [
    mk('BAW491', 'A20N', 'DEP', park('2', { need: null, reqAt: 99999 })), mk('EZY8904', 'A20N', 'DEP', park('3', { need: null, reqAt: 99999 })), mk('RRR4419', 'A400', 'DEP', park('S2', { need: null, reqAt: 99999 })),
    mk('GXJET', 'C56X', 'DEP', park('N1', { need: null, reqAt: 99999 })),
    mk('EZY8902', 'A20N', 'DEP', { ground: true, state: 'TAXI', hp: 'E', x: twy[0], y: twy[1], hdg: CRS09, gs: 12 }),
    mk('BAW492', 'A20N', 'ARR', { state: 'FINAL', mode: 'FINAL', app: '27', freq: 'TWR', x: fin[0], y: fin[1], hdg: CRS27, alt: 700, gs: 140, vs: -700, o: 'EGLL' }),
    mk('RAM1473', 'AT76', 'DEP', { state: 'CLIMB', x: out[0], y: out[1], hdg: 200, alt: 4000, gs: 200, vs: 1200, tgtAlt: 6000, d: 'GMMN' }),
    mk('TOM6262', 'B738', 'ARR', { state: 'INBOUND', x: inb[0], y: inb[1], hdg: 245, alt: 8000, gs: 280, vs: -1200, tgtAlt: 7000, o: 'EGGW' })
  ];
}
function renderThumbs(){
  const acs = demoTraffic();
  document.querySelectorAll('canvas[data-thumb]').forEach(c => {
    if (!c.getBoundingClientRect().width) return;
    const ap = blockAp(c) || APT.icao;
    if (ap === APT.icao) drawThumb(c, acs); else embedDraw(c, ap, 'thumb');
  });
}
function drawThumb(c, acs){
  {
    const k = c.dataset.thumb;
    // the ground card zooms in on the civil apron; the aerodrome figure keeps the whole runway
    const lp = APT.icao === 'LPMA', apron = c.dataset.zoom === 'apron' ? (lp ? STANDS.reduce((a, s) => [a[0] + s.p[0]/STANDS.length, a[1] + s.p[1]/STANDS.length], [0, 0]) : rm(1215, 95)) : null;
    // Madeira's runway runs diagonally: frame the whole runway (aerodrome) or the 05 end and short final (tower)
    const W = c.getBoundingClientRect().width, mid = lp && rm(RWY_M*0.5, -120), twr = lp && (() => { const FP = FINAL[RW_LO].pts, f = FP[FP.length - 3], t = rm(THR_LO_M, 0); return [(f[0] + t[0])/2, (f[1] + t[1])/2]; })();
    const lpT = k === 'gnd' ? (v => { v.cx = mid[0]; v.cy = mid[1]; v.scale = W/2900*1852; }) : k === 'twr' ? (v => { v.cx = twr[0]; v.cy = twr[1]; v.scale = W/3; }) : null;
    if (APT.site && APT.site.thumb) return drawTo(c, k, { proc: true, acs, tweak: APT.site.thumb(k, c.dataset.zoom, W) });
    drawTo(c, k, { proc: true, acs, tweak: k === 'app' ? (lp ? (v => { v.scale *= 1.3; }) : (v => { v.scale *= 1.6; v.cx += 2; v.cy += 3; })) : apron ? (v => { v.cx = apron[0]; v.cy = apron[1]; v.scale = 1852*(lp ? 0.8 : 1.05); }) : lp ? lpT : null });
  }
}
function refreshPreviews(){
  if (EMBED) { if (window.cwOnRefresh) window.cwOnRefresh(); else if (window.cwPaint) window.cwPaint(); return; }
  if (curRoute === 'home' || isApRoute(curRoute)) { renderThumbs(); hero.map = null; }
  if (curRoute === 'training') renderFigure();
}

// ── another airport's maps on the host page ──
// Each airport's maps need its own engine (geometry, stands, procedures), so the host page asks that airport's page to
// draw them: a hidden same-origin helper frame (#embed) draws each canvas at the right size and the host copies the
// pixels. Where the frame can't be scripted (a different origin), the canvas is replaced by a small frame of its own.
const HELP = {};
function helperFor(ic){
  if (HELP[ic]) return HELP[ic];
  const fr = document.createElement('iframe'), h = HELP[ic] = { fr, win: null, dead: false };
  fr.className = 'embed-helper'; fr.tabIndex = -1; fr.title = `${ic} map renderer`; fr.setAttribute('aria-hidden', 'true');
  fr.addEventListener('load', () => {
    try { const w = fr.contentWindow; if (typeof w.cwDraw !== 'function') throw 0; w.cwOnRefresh = () => drawEmbeds(ic); h.win = w; } catch(e) { h.dead = true; }
    drawEmbeds(ic);
  });
  fr.src = SITE[ic] + '#embed'; document.body.appendChild(fr);
  return h;
}
function embedDraw(c, ic, kind){
  c.dataset.embed = ic; c.dataset.embedKind = kind;
  const h = helperFor(ic), r = c.getBoundingClientRect(); if (!r.width) return;
  const sp = { kind, k: c.dataset.thumb, zoom: c.dataset.zoom };
  if (h.win) {
    try { const src = h.win.cwDraw(sp, r.width, r.height); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); } catch(e) { console.warn('embed', e); }
  } else if (h.dead && !c.dataset.framed) {
    c.dataset.framed = '1';
    const f = document.createElement('iframe'); f.className = 'embed-fr'; f.loading = 'lazy'; f.tabIndex = -1; f.title = c.getAttribute('aria-label') || ic;
    f.src = `${SITE[ic]}#embed:${kind}:${sp.k || ''}:${sp.zoom || ''}`; f.style.aspectRatio = `${r.width} / ${r.height}`;
    c.style.display = 'none'; c.after(f);
  }
}
function drawEmbeds(ic){ document.querySelectorAll(`canvas[data-embed="${ic}"]`).forEach(c => { if (c.getBoundingClientRect().width) embedDraw(c, ic, c.dataset.embedKind); }); }
// this page as the renderer: cwDraw for the host's helper frame, or one full-window map for #embed:<kind>:<key>:<zoom>
function drawSpec(c, sp){
  if (sp.kind === 'fig') return drawTo(c, 'gnd', { acs: [], proc: false, tweak: APT.figView });
  c.dataset.thumb = sp.k; if (sp.zoom) c.dataset.zoom = sp.zoom; else delete c.dataset.zoom;
  drawThumb(c, demoTraffic());
}
if (EMBED) {
  document.body.classList.add('embed');
  const ecv = document.createElement('canvas'), [, kind, k, zoom] = location.hash.split(':');
  ecv.className = 'embed-cv'; document.body.appendChild(ecv);
  window.cwDraw = (sp, w, h) => { ecv.style.width = w + 'px'; ecv.style.height = h + 'px'; drawSpec(ecv, sp); return ecv; };
  if (kind) { ecv.classList.add('full'); window.cwPaint = () => drawSpec(ecv, { kind, k, zoom }); window.addEventListener('resize', window.cwPaint); requestAnimationFrame(window.cwPaint); }
}

// scenarios: one card per weather preset, opening the simulator with that weather
const SCEN_TEXT = { LPMA: {
  trade: 'The north-east trade wind, the usual Madeira day. Runway 05 with the VOR approach and the Rosário circuit.',
  nortada: 'A strong northerly over the limit at Rosário. Arrivals refuse the approach: hold them at PILIM and plan for Porto Santo.',
  tradeMax: 'The trade wind at gale force, right at the 05 limit. Some crews land, some hold. Watch every gust.',
  sw: 'A south-westerly front with rain. Runway 23, the higher VOR 23 minima and a visual approach close to the cliffs.',
  low: 'Low cloud below the runway 23 circling and RNP minima. Crews hold and divert while the departures keep moving.',
  murk: 'Drizzle and cloud at 800 ft. Below the VOR circling minima but above the RNP ones, so every arrival needs an RNP AR approach.',
  calima: 'Saharan dust from the south-east. Visibility down to 3 km and a light easterly.',
  calm: 'Light and variable wind and a clear sky. A good day to learn the circuit.'
}, EGLC: {
  sw: 'The usual south-westerly. Runway 27 with the ILS from the LAVNO transition, departures from Mike on RNAV SIDs capped at 3,000 ft.',
  east: 'An easterly. Runway 09, arrivals round the south of London to ODLEG and a short final past the Canary Wharf towers.',
  low: 'Drizzle and a 400 ft cloud base. The 5.5° ILS still works, just: watch the four-mile check against the approach ban.',
  fog: 'Thames fog below the ILS minima. Hold arrivals at JACKO and GODLU and plan diversions to Southend while departures wait for the visibility.',
  storm: 'A gusty south-westerly gale across the docks. Expect turbulence on short final and some go-arounds.',
  calm: 'High pressure, light and variable winds and haze. A quiet day to learn the flow.'
}, KJFK: {
  sw: 'The summer sea breeze from the south-west. Land 22L, depart 22R, and cross every arrival over 22R on its way to the terminals.',
  ne: 'A north-easter off the Atlantic. Land 4R, depart 4L: the arrivals cross 4L at the end of their roll-out.',
  nw: 'A clear, gusty north-westerly behind a cold front. Land 31R over Howard Beach, depart 31L with the Breezy Point climb.',
  se: 'Low cloud off the ocean. Land the ILS 13L over Jamaica Bay, depart 13R towards the Canarsie VOR.',
  ifr: 'Rain and a 400 ft ceiling, the ILS 4R close to its minimums. Expect missed approaches and keep the spacing wide.',
  storm: 'Summer thunderstorms over the field. Gusts and microburst alerts on final: some arrivals will go around.',
  fog: 'Dense fog below the CAT I minimums. Hold arrivals at the end of their arrivals and plan diversions to Newark and Boston.',
  snow: 'Snow on a north-easterly gale. Low visibility, a wet runway and a long wait for every departure.'
}, LOWI: {
  west: 'The usual light westerly. Arrivals land 26 off the LOC/DME East while departures leave on 08 down the valley towards them.',
  calm: 'A still autumn morning with haze in the valley. Land 26, depart 08, and sequence them head-on through the Inn valley.',
  foehn: 'A föhn gale off the Brenner. Severe turbulence and downdraughts on final: expect go-arounds and diversions to Munich.',
  east: 'An easterly. Arrivals fly the LOC/DME East and circle south of the city to land on 08, or the RNP approaches from the west.',
  stratus: 'Low stratus fills the valley, below the LOC/DME East minima and the RNP ones. Hold at RTT and plan the diversions.',
  snow: 'Winter snow showers and a 2,000 ft ceiling, just above the LOC/DME East minima. Watch every approach.',
  storm: 'Afternoon thunderstorms over the Nordkette, gusty and wet. Some arrivals will go around.'
}, EGKK: {
  west: 'The usual south-westerly. Runway 26L for everything: arrivals from TIMBA and WILLO onto the ILS, departures from Alfa 1 and Bravo 1 in the gaps.',
  east: 'An easterly. Runway 08R, arrivals over Crawley from the west and departures from Juliett 1 and Golf 1 at the west end, turning on the Zulu SIDs.',
  low: 'Drizzle and a 300 ft cloud base, close to the ILS minima. Keep the spacing wide: some arrivals will go around and climb out towards Mayfield.',
  fog: 'Fog in the Weald, below the CAT I minima. Hold the arrivals at TIMBA and WILLO, plan diversions to Stansted and Bournemouth, and keep the departures waiting.',
  storm: 'An Atlantic gale gusting 40 knots across 26L. Turbulence and windshear on short final: expect go-arounds.',
  calm: 'High pressure, light and variable wind and haze. A quiet day to learn the flow on one runway.'
}, LEMD: {
  north: 'The usual light westerly: the north flow. Land 32L and 32R side by side, depart 36L and 36R, and cross arrivals over 18R/36L to Terminal 4.',
  south: 'A southerly: the south flow. Land 18R and 18L from the RILKO and LULER holds, depart 14R and 14L towards the city.',
  calm: 'High pressure over the Meseta, calm and hazy. The north flow at its busiest: keep both finals and both departure runways moving.',
  low: 'Winter low cloud at 300 ft, close to the ILS minima. Keep the spacing on each final wide: some arrivals will go around to ROFIX.',
  fog: 'Radiation fog on the plateau, below the CAT I minima. Hold the arrivals at FAFEQ and RUDBI, plan diversions to Valencia and Seville, and keep the departures waiting.',
  storm: 'A summer thunderstorm, gusting into the thirties from the south-west. Windshear on final and go-arounds while the flow is changed.'
}, EGCC: {
  west: 'The usual south-westerly. Land 23R by the terminals, depart 23L to the south, and cross every departure over runway 1 between the arrivals.',
  east: 'An easterly. Land 05R and depart 05L: now the arrivals cross runway 1 on their way in from runway 2, and the SIDs climb out over Stockport.',
  rain: 'Pennine rain and a 400 ft cloud base, close to the ILS 23R minima. Keep the spacing wide: some arrivals will go around and climb back to 3,500 ft.',
  fog: 'Fog on the Cheshire Plain, below the CAT I minima. Hold the arrivals at ROSUN, MIRSI and DAYNE, plan diversions to Liverpool and Leeds Bradford, and keep the departures waiting.',
  storm: 'An Atlantic gale gusting into the forties across both runways. Turbulence and windshear on short final: expect go-arounds.',
  calm: 'High pressure, light and variable wind and haze. A quiet day to learn the two-runway flow.'
}, EGLL: {
  west: 'The usual westerly. Land on one of 27R and 27L and depart from the other, swapping at 15:00 local for the people under the approach (the week decides which lands first). Both runways land from 06:00 to 07:00, and from 23:30 one runway does everything. Every SID stops at 6,000 ft.',
  east: 'An easterly. Arrivals fly the final over Windsor to 09L or 09R, swapping at 15:00 like the westerly, and departures leave from the other runway.',
  rain: 'London drizzle and a 300 ft cloud base. Keep the spacing on final wide and expect a go-around or two to 6,000 ft.',
  fog: 'Thames Valley fog: low visibility procedures. Heathrow lands in CAT III, so the flow goes on, slower and with wider spacing.',
  storm: 'A south-westerly gale gusting into the forties. Windshear on short final, go-arounds and the stacks filling up.',
  calm: 'High pressure, light and variable wind and haze. A quiet morning to learn the two-runway flow.'
}, EGAA: {
  west: 'The usual westerly. Aldergrove lands and departs 25 (the Cat III ILS) and Belfast City lands and departs 22. Arrivals from Great Britain and Europe cross Belfast Lough and turn onto the finals.',
  east: 'An easterly. Aldergrove uses 07 (the RNP approach) and City 04: City arrivals come down the east side of the Lough in a right-hand circuit.',
  low: 'Low cloud and drizzle: the ILS minima are close. Expect go-arounds and holding at BEL and MAGEE.',
  fog: 'Thick fog, below the CAT I minima at both airfields. Hold the arrivals, plan diversions to Dublin and Derry.',
  storm: 'An Atlantic gale across the runways: turbulence and windshear on short final, go-arounds and a long queue to the stack.',
  calm: 'High pressure, light and variable wind. A quiet day to learn how the two airfields share one approach.'
}, LSGG: {
  west: 'The usual south-westerly (la vent). Land 22 off the ILS from the north-east, and fit each departure from the terminal, the satellites and the aprons between the arrivals.',
  east: 'The bise, a cold north-easterly funnelled between the Jura and the Alps: runway 04, arrivals from the south-west by INDIS, gusts and turbulence on final.',
  low: 'Stratus over the Plateau: a 200 ft cloud base, right on the ILS minima. Keep the spacing wide: some arrivals will go around to SAPRE.',
  fog: 'Thick fog, below the CAT I minima. Hold the arrivals at SAPRE, plan diversions to Zurich and Lyon, and keep the departures waiting.',
  storm: 'A bise gale gusting into the forties across the runway: turbulence and windshear on final, go-arounds and a long queue to the stack.',
  calm: 'High pressure, light and variable wind. A quiet day to learn the flow on one runway.'
}, EGGD: {
  west: 'The usual south-westerly. Land 27 off the ILS from the east, and fit each departure from the three aprons in between the arrivals.',
  east: 'An easterly. Runway 09: arrivals come in over Weston-super-Mare from EMPAS, departures taxi west along Zulu and Golf to Golf X-ray.',
  low: 'Hill fog on Broadfield Down: a 200 ft cloud base, right on the ILS 27 minima. Keep the spacing wide: some arrivals will go around to the BRI hold.',
  fog: 'Thick fog, below the CAT I minima. Hold the arrivals at BRI, plan diversions to Cardiff and Exeter, and keep the departures waiting.',
  storm: 'An Atlantic gale gusting into the forties across runway 27. Turbulence and windshear on short final over the hills: expect go-arounds.',
  calm: 'High pressure, light and variable wind. A quiet day to learn the flow on one runway.'
}, EGNT: {
  west: 'The usual south-westerly. Land 25 off the ILS from SUPIG, and taxi each departure east along Delta to D1 at the far end, its release from Newcastle Radar in hand, between the landings.',
  east: 'An easterly off the North Sea. Runway 07: arrivals come round to NT07I over Ponteland, departures taxi west along Alfa to A1 and climb out over the city.',
  low: 'North Sea haar: a 200 ft cloud base, right on the ILS minima. Keep the spacing wide: some arrivals will go around to the NT beacon.',
  fog: 'Thick fog, below the CAT I minima. Low visibility procedures: the CAT II/III holding points A2, D2 and D3, and arrivals held at ETSES. Plan diversions to Teesside and Edinburgh.',
  storm: 'An Atlantic gale gusting into the forties down the Tyne valley. Turbulence and windshear on short final to 25: expect go-arounds.',
  calm: 'High pressure, light and variable wind. A quiet day to learn the runway, the crossing and the releases.'
}, EGPD: {
  north: 'North-westerly and clear. Runway 34 for the aeroplanes; helicopters leave from 36 and land on 32 or 23. Whiskey is the outbound coast route, Echo the inbound.',
  south: 'A southerly ahead of a front. Runway 16: helicopters leave from 14 and land on 23, where the east-side operators can stop short of the main runway. Echo out, Whiskey in.',
  low: 'Haar off the North Sea. Too low for visual flying: every helicopter goes IFR on the ILS and runway 16 with the aeroplanes. Space them all.',
  fog: 'Freezing fog, below the CAT I minima, and Aberdeen has nothing better. Hold at ADN, divert to Inverness or Edinburgh, and wait for it to lift.',
  storm: 'A westerly gale straight across 16/34, with turbulence off the hills. Helicopters turn into it on 23; the aeroplanes may not manage.',
  calm: 'High pressure, light and variable. The offshore backlog flies: a good day to learn the helicopter desk.'
}, LPPT: {
  north: 'The nortada, the northerly that blows most of the year. Runway 02: arrivals come off the arcs at PESEX and in over the city, and leave by H4. Departures go from M5 and N2, one between every two landings.',
  south: 'A south-westerly ahead of a front. Runway 20: the medium jets leave from U5, and the heavies cross the runway to S4 for the full length.',
  fog: 'Fog off the Tagus, runway visual range 300 m. CAT III at both ends: departures stop at the holding points further back, and the gaps on final grow.',
  turb: 'A north-westerly over 14 knots. The AIP warns of turbulence on the last miles to 02: expect wind reports, speed changes and a few go-arounds.',
  storm: 'An Atlantic storm down runway 20: windshear, showers and go-arounds straight ahead to flight level 60.',
  low: 'Rain and cloud at 500 ft on runway 20. Everyone breaks out late, so keep the spacing honest.',
  calm: 'Hardly any wind and a clear sky. A good evening to learn the arcs and the hot spots round the piers.'
}, ENBR: {
  fair: 'A dry day with a light south-easterly. Runway 17: arrivals come round the arcs to NEPAM and GILVA, and the helicopters come in by VENIN and Bild\u00f8y to the spots on Yankee.',
  north: 'A northerly behind the front. Runway 35: the arcs, the SIDs and the helicopter routes all turn about.',
  rain: 'What Bergen is known for: rain, and cloud at 500 ft. The helicopters give up the visual routes and take their turn on the ILS.',
  snow: 'Snow showers off the sea. Departures ask to be de-iced: send them to a pad, 91 to 94, before they taxi to the runway.',
  storm: 'A south-westerly gale over the hills: windshear on short final, go-arounds and a crosswind.',
  fog: 'Fog off the fjord, runway visual range 400 m. CAT II on runway 17 only: enter at A1, leave at A9, and expect wide gaps.',
  calm: 'A still summer evening. A good time to learn the arcs, and to fit helicopters in beside the aeroplanes.'
}, LFMN: {
  fair: 'Sunshine and a light easterly. Arrivals fly the RNP A to 04L round the Cap d\'Antibes and turn onto final over the sea; departures cross 04L and leave from 04R. The helicopters land on Mike Sierra and lift from Mike Echo.',
  ils: 'Rain and a ceiling at 1,800 ft: too low for the visual circuit, so everyone flies the ILS to 04L straight in over the sea.',
  south: 'A south-westerly. Runway 22: arrivals come past the Cap Ferrat on the RNP D and turn late onto 22R, departures leave from 22L, and the helicopters change pads.',
  libec: 'The libeccio: gusts, rain and cloud at 600 ft. The RNP Z curves onto 22R on instruments. Too low for the helicopters.',
  storm: 'Thunderstorms and an easterly gale down the runway: windshear, go-arounds and no hurry to depart.',
  fog: 'Sea fog, below every minimum here. Hold at MUS and NERAS, divert to Marseille or Genoa, and wait for the sun.',
  calm: 'A summer evening with hardly any wind. The heliport is busy and the business jets are leaving: a good time to learn the crossings.'
}, EGPH: {
  west: 'The usual south-westerly. Land 24 off the ILS over the Forth from TARTN, and fit each departure from the terminal, the pier and the aprons between the arrivals. Departures turn off at UW for Gosam, Talla or Grice.',
  east: 'An easterly. Runway 06: arrivals come up from TARTN over the Pentlands to the ILS at 4,000 ft, departures turn left at 635 ft onto 042° over the Forth.',
  haar: 'Haar off the Firth of Forth: a 200 ft cloud base and 1,200 m on the easterly runway. Keep the spacing wide; some arrivals will go around to EDN.',
  fog: 'Freezing fog. Low visibility procedures: CAT III approaches, full-length departures only (no Bravo 1 or Charlie 1) and wider gaps on final.',
  storm: 'An Atlantic gale gusting into the forties down runway 24, rough off the Pentland Hills: windshear on short final and go-arounds to UW.',
  snow: 'Snow showers on a northerly: a crosswind on 06/24, slush on the taxiways and de-icing for the departures.',
  calm: 'High pressure, light and variable. A quiet day to learn Alfa, the stands and the hot spot at Charlie, Lima and Mike.'
}, EHAM: {
  south: 'The usual south-westerly. Land 18R, the Polderbaan, and depart from 24 and 18L: the day mode of the preferential runway system.',
  north: 'A northerly. Land 36R and depart from 36L, the Polderbaan: arrivals turn in over the North Sea Canal, departures climb out over the polders.',
  west: 'A strong westerly. Land 27 and depart from 24: the short 09/27 crossing 18L/36R.',
  east: 'An easterly. Land 06 and depart from 36L, with arrivals off ARTIP over the Markermeer.',
  fog: 'Fog over the polders. Low visibility procedures: CAT III approaches, stop bars everywhere and no intersection take-offs.',
  calm: 'High pressure, light and variable. A quiet day to learn the piers, the stands and the long taxi to the Polderbaan.'
}, LSZH: {
  north: 'The usual day. The north concept: land 14 from the north over the Rhine, depart 28 to the west, with 16 for the heavies and in the outbound waves. Every arrival crosses 10/28 to reach the docks.',
  bise: 'Bise, the cold north-easterly. Still the north concept, but the departures go off 10 to the east instead of 28: the left turn round the north of the field for GERSA and VEBIT.',
  west: 'A westerly gale: 14 has a tailwind, so the east concept by day: land 28 into the wind, depart 32 and 34 to the north.',
  fog: 'Fog in the Glatt valley. Low visibility procedures: CAT III on 14, localiser intercepts at least 9 NM out, runway vacated only past the holding point.',
  foehn: 'Föhn: a warm, gusty southerly off the Alps, turbulence on final and a crosswind on 14.',
  calm: 'High pressure, light and variable: a quiet day to learn the docks, the crossings of 10/28 and the long taxi up E to the 16 end.'
}, EKCH: {
  sw: 'The usual south-westerly. Runways 22: land 22L, depart 22R, with 22R landing too in SAS\'s arrival banks. Arrivals for the piers cross 12/30.',
  ne: 'An easterly. Runways 04: land 04L, depart 04R, the arrivals turning in over the Øresund from SOPUL and VENOM.',
  gale: 'A north-westerly gale: more than 15 kt of crosswind on the parallels, so runway 30, landing and departing, with 22R for the departures that need its length.',
  fog: 'Fog over the Øresund. Low visibility procedures: CAT III only on 22L, vacate by B1, B3 or B4, stop bars everywhere.',
  snow: 'Snow showers from the north-east: braking action, runways 04, and de-icing for the departures.',
  calm: 'High pressure, light and variable: a quiet day to learn the piers, the crossings of 12/30 and the long taxi to the 22R end.'
}, KATL: {
  sw: 'The usual west flow. Land 26R, depart 26L, and cross the arrivals over 26L on their way to the concourses.',
  ne: 'An easterly. Land 8L, depart 8R, with the arrivals crossing 8R at the end of their roll-out.',
  nw: 'A gusty north-westerly behind a cold front. Land 27L, depart 27R, with the crosswind close to the limits.',
  se: 'Low cloud on a south-easterly wind. Land the ILS 9R, depart 9L, and keep the spacing wide.',
  ifr: 'Rain and a 400 ft ceiling, the ILS 26R close to its minimums. Expect missed approaches.',
  storm: 'Summer thunderstorms over the field. Gusts and microburst alerts on final: some arrivals will go around.',
  fog: 'Dense fog below the CAT I minimums. Hold arrivals and plan diversions to Charlotte and Birmingham.',
  snow: 'Winter snow on a north-westerly. Low visibility, de-icing at the stand and a long wait for every departure.'
}, RJTT: {
  north: 'The north wind flow. Land 34L and 34R with parallel approaches from the south, depart 34R and 05, and cross arrivals from the west runway over 05 and 04/22 as needed.',
  south: 'A south wind. Land 22 on the LDA and 23 on the ILS, depart 16R and 16L. The two final approaches converge over the bay.',
  city: 'The afternoon south wind between 15:00 and 19:00: the city approaches, down to 16L and 16R over Tokyo, with departures off 22 and 16L.',
  calm: 'A clear, calm winter morning with the north wind flow: a quiet day to learn the three terminals and the long taxi to runway 05.',
  low: 'Rain and a 600 ft ceiling on a north-easterly, the visibility 2,400 m. Keep the spacing wide on final.',
  typhoon: 'A typhoon: southerly gusts to 48 kt, heavy rain and CB. Expect windshear, go-arounds and diversions.'
}, BIKF: {
  south: 'The usual southerly or south-easterly. Runway 19 or 10 in use, the arrivals from DEVUD, NASBU and ASRUN to the ILS.',
  north: 'A northerly. Runway 01: the arrivals turn in from the south, the departures climb out over the sea to the north.',
  west: 'A westerly gale off the Atlantic. Runway 28 with the strong crosswind limit in force, the 8% climb gradient on its SIDs and the go-arounds to match.',
  fog: 'Fog off the Reykjanes coast. Low visibility procedures: ILS CAT II on 10 and 19 only, stop bars in use.',
  snow: 'Snow and freezing temperatures. Braking action, runway 01 or 19, and de-icing on the remote apron before take-off: the holdover time starts when the fluid goes on.',
  calm: 'High pressure, light and variable: a quiet day to learn the apron, the crossing runways and the long taxi round N-4.'
}, EIDW: {
  west: 'The usual westerly. Land 28L on the south runway, depart from 28R on the North Runway. Arrivals fly the point merge arcs over the Irish Sea: send each one direct to PIZSA or OBINU when the gap is right.',
  east: 'An easterly. Land 10L on the North Runway, depart from 10R. Arrivals come round the west on the IFBAP and OSLEX arcs, departures head out over Dublin Bay.',
  gale: 'An Atlantic gale gusting into the forties across 28L. Turbulence and windshear on short final: expect go-arounds to GANET and DUB.',
  north: 'A strong northerly, too much crosswind for 10/28. Runway 34 alone, with the RNP approach from SORIN and KERAV, and departures from B2 at hot spot HS1.',
  low: 'Low cloud and drizzle on a westerly. The ILS 28L near the CAT I minima: keep the spacing wide, some arrivals will go around.',
  fog: 'Freezing fog. Low visibility procedures: CAT III approaches, the CAT II/III holding points E1, S7, N2 and N6, and wider gaps on the runways.',
  snow: 'Snow showers on a north-westerly. De-icing for the departures, braking action reports and gusts in the showers.',
  calm: 'High pressure, light and variable. A quiet day to learn the two runways and the point merge.'
}, OMDB: {
  west: 'The usual north-westerly. Land 30L on the south runway, depart from 30R on the north runway. Arrivals run the long downwind east of the field: turn each one in to ULDOT when the gap is right.',
  east: 'An easterly morning. Land 12L, depart from 12R. The STARs run the downwind west over the Gulf to REREK; departures off 12R turn out over the desert.',
  shamal: 'A shamal: a strong north-westerly with dust. Visibility down to 3,000 m, gusts and windshear on short final to 30L.',
  dust: 'A sandstorm: blowing sand and 800 m visibility. Low visibility operations, wider gaps on final and arrivals holding at the STAR entries.',
  fog: 'Dawn fog off the Gulf. Low visibility operations: CAT III approaches to 30L, departures from N10 and M14A only, and no crossings of the landing runway.',
  haze: 'A hot, humid summer afternoon in haze: 42\u00b0C, long take-off runs and slow climbs for the heavies.',
  storm: 'A winter thunderstorm on an easterly: rain, gusts and windshear on final to 12L.',
  calm: 'High pressure, light and variable. A quiet day to learn the two runways and the trombone.'
}, YBBN: {
  calm: 'Light winds: Runway 19, both sides, the preferred direction. Arrivals round to OSOKO and BETSO north of the field.',
  n: 'A northerly. Runway 01 for both, arrivals round to GLENN and TANIK south of the field.',
  s: 'The south-easterly trade wind. Runway 19, with a crosswind from the bay.',
  gale: 'A gusty southerly change: windshear and go-arounds.',
  ifr: 'Heavy rain and low cloud. The ILS close to the minima: keep the spacing wide.',
  storm: 'Summer thunderstorms over the field. Gusts, heavy rain and crews asking for deviations.',
  fog: 'Winter fog, below the minima. Hold arrivals, plan diversions to Sydney and Townsville, and keep the departures waiting.'
}, YMML: {
  calm: 'A light south-westerly, Melbourne\u2019s preferred mode: land on 16, depart on 27, and fit each take-off between the landings that cross it.',
  n: 'A northerly. Runway 34 for both, arrivals round to AKDEL over the bay.',
  w: 'A westerly. Land 27, depart 27: arrivals join from VISAS, east of the field.',
  s: 'A southerly change. Land 16, depart 27.',
  e: 'An easterly. Land 09 on the RNP from the west, depart 16.',
  gale: 'A hot northerly gale: Runway 34, windshear and go-arounds.',
  ifr: 'Low cloud and drizzle. ILS 16 close to the minima: keep the spacing wide.',
  storm: 'Summer thunderstorms over the field. Gusts, heavy rain and crews asking for deviations.',
  fog: 'Winter fog, below the minima. Hold arrivals, plan diversions to Canberra and Adelaide, and keep the departures waiting.'
}, YSSY: {
  n: 'A northerly. Land 34R, depart from 34L: the long runway takes the heavy jets, RNAV SIDs to the north and west, arrivals from MEPIL and BOREE.',
  s: 'A southerly. Land 16L, depart from 16R. Arrivals come from the north round to the south end, departures turn away over Botany Bay.',
  ne: 'A north-east sea breeze. Runway 07 alone, landing and departing on the one runway with the ILS from the west over the city side.',
  w: 'A westerly. Runway 25 alone: arrivals from the east over Botany Bay, departures on Stuie One and Avmov One.',
  bsb: 'A southerly buster: a gusty change from the south. Runway 16L and 16R with windshear on short final and some go-arounds.',
  ifr: 'Low cloud and drizzle on a northerly. ILS 34R close to the minima: keep the spacing wide, some arrivals will go around.',
  storm: 'Summer thunderstorms over the field. Gusts, heavy rain and crews asking for deviations.',
  fog: 'Winter fog, below the ILS minima. Hold arrivals, plan diversions to Canberra and Newcastle, and keep the departures waiting.'
}, LXGB: {
  fair: 'A gentle westerly and good visibility. Learn the flow: road closures, backtracks and the SRA to runway 27.',
  levanter: 'The easterly gale and its banner cloud. Runway 09, approaches through RIPRA, and turbulence curling off the Rock.',
  southerly: 'The Rock sits directly upwind of final. The wind is beyond the Special Procedures turbulence limit, so expect go-arounds.',
  poniente: 'A gusty south-westerly with waterspouts on the runway 27 approach. Crosswind limits start to bite.',
  cross: 'A northerly blowing straight across the runway. Smaller types will refuse the approach and hold.',
  fog: 'Sea fog below SRA minima. Hold arrivals, plan diversions to Málaga and Tangier, and keep the departures moving.',
  storm: 'Cumulonimbus in the Strait. Reduced visibility, gusts, and crews asking to avoid cells.'
} };
function openScenario(k){
  $('wxPreset').value = k; $('wxPreset').dispatchEvent(new Event('change')); $('trafficSel').value = 'summer'; $('wxPaste').value = '';
  if (S.running) { S.running = false; resetSession(); }
  location.hash = 'sim'; go('sim'); openSetup();
}
// each grid shows its own airport's presets; another airport's card opens that airport's simulator
function renderScenarios(){
  document.querySelectorAll('[data-scen]').forEach(g => { g.innerHTML = '';
  const ic = blockAp(g) || APT.icao, here = ic === APT.icao, P = here ? WX_PRESETS : AP_DATA[ic] && AP_DATA[ic].WX_PRESETS;
  for (const [k, v] of Object.entries(P || {})) {
    const b = document.createElement('button'); b.type = 'button';
    b.innerHTML = `<span class="nm">${esc(v.short)}</span><span class="ds">${esc((SCEN_TEXT[ic] || {})[k] || v.name)}</span><span class="mt">${esc(v.metar.replace(/^[A-Z]{4} \d{6}Z /, ''))}</span><span class="go">Open position ›</span>`;
    b.onclick = () => here ? openScenario(k) : goAirport(SITE[ic] + '#wx/' + k, ic);
    g.appendChild(b);
  } });
}

// ── training guide ──
// The core course, then one airport endorsement at a time: pick it on the hub, the picker after the core course or the
// contents list. Every airport's endorsement is on this page, so the choice only shows and hides sections.
let endorse = (() => { try { const v = localStorage.getItem('cw-endorse'); if (LIVE_APS.includes(v)) return v; } catch(e) {} return APT.icao; })();
const endorseCss = document.head.appendChild(document.createElement('style'));
const firstSec = ic => document.querySelector(`#page-training section[data-track="ap"][data-apt="${ic}"]`);
function setEndorse(ic){
  if (!LIVE_APS.includes(ic) || !firstSec(ic) || !apShown(ic)) return;
  endorse = ic; try { localStorage.setItem('cw-endorse', ic); } catch(e) {}
  endorseCss.textContent = `#page-training [data-apt]:not([data-apt~="${ic}"]){display:none!important}`;
  buildToc(); renderPicker();
  if (curRoute === 'training') requestAnimationFrame(() => { renderFigure(); spy(); });
}
function renderPicker(){
  const pk = $('endPick'); if (!pk) return;
  pk.innerHTML = `<div class="lbl">Core course complete? Choose your endorsement</div><div class="opts">${LIVE_APS.filter(ic => firstSec(ic) && apShown(ic)).map(ic => `<a href="#${firstSec(ic).id}" class="${ic === endorse ? 'on' : ''}" aria-current="${ic === endorse}"><b>${ic}</b>${esc(ENDORSE[ic].name)}</a>`).join('')}</div>`;
}
const guideSecs = () => [...document.querySelectorAll('#page-training section[data-track]')].filter(s => !s.dataset.apt || s.dataset.apt === endorse);
function buildToc(){
  const box = $('tocList'); if (!box) return; box.innerHTML = '';
  const groups = [['core', 'Core course'], ['ap', `${ENDORSE[endorse].name} endorsement`]];
  let n = 0;
  for (const [tr, title] of groups) {
    const lbl = document.createElement('div'); lbl.className = 'lbl'; lbl.textContent = title; box.appendChild(lbl);
    if (tr === 'ap') { const sw = document.createElement('div'); sw.className = 'tocap'; sw.innerHTML = LIVE_APS.filter(ic => firstSec(ic) && apShown(ic)).map(ic => `<a href="#${firstSec(ic).id}" class="${ic === endorse ? 'on' : ''}" title="${esc(ENDORSE[ic].name)} endorsement">${ic}</a>`).join(''); box.appendChild(sw); }
    const ol = document.createElement('ol'); box.appendChild(ol); let k = 0;
    for (const sec of guideSecs().filter(s => s.dataset.track === tr)) {
      const h = sec.querySelector('h2'); if (!h) continue;
      const num = h.querySelector('.n'); if (num) num.textContent = tr === 'core' ? 'C' + (++k) : String(++n).padStart(2, '0');
      const li = document.createElement('li'), a = document.createElement('a');
      a.href = '#' + sec.id; a.textContent = h.textContent.replace(/^(C\d+|\d+)/, '').trim(); a.dataset.for = sec.id;
      li.appendChild(a); ol.appendChild(li);
    }
  }
  // the endorsement's exercises, named as on its exercise cards
  const exName = k => { const b = document.querySelector(`#page-training .ex [data-ex="${k}"]`), nm = b && b.closest('.ex').querySelector('.nm'); return nm ? nm.textContent : k; };
  $('tocEx').innerHTML = ENDORSE[endorse].ex.map(k => `<button class="btn" data-ex="${k}">${esc(exName(k))}</button>`).join('');
  $('tocEx').querySelectorAll('[data-ex]').forEach(b => b.onclick = () => startExercise(b.dataset.ex));
}
// Academy hub: the core course and one endorsement card per open airport, with exercise progress from the logbook
const ENDORSE = {
  LXGB: { name: 'Gibraltar', ex: ['dep', 'arr', 'lev'], badge: 'graduate', p: 'The road across the runway, the SRA, the levanter and releases from Sevilla and Casablanca.' },
  LPMA: { name: 'Madeira', ex: ['mdep', 'marr', 'mwind'], badge: 'island', p: 'Wind limits at two anemometers, the Rosário circuit to runway 05, SIDs out to sea and Lisboa releases.' },
  EGLC: { name: 'London City', ex: ['cdep', 'carr', 'ceast'], badge: 'docklands', p: 'The 5.5° ILS past Canary Wharf, RNAV SIDs held at 3,000 ft under the London TMA, and arrivals from the JACKO and GODLU holds.' },
  LOWI: { name: 'Innsbruck', ex: ['idep', 'iarr', 'ifoehn'], badge: 'valley', p: 'The offset LOC/DME East from RTT, circling to 08, departures down the valley against the arrivals, minimum vectoring altitudes and föhn.' },
  EGKK: { name: 'London Gatwick', ex: ['gdep', 'garr', 'gmix'], badge: 'gatwick', p: 'One runway in mixed mode, RNAV SIDs with their own stop altitudes, arrivals from the TIMBA and WILLO holds onto the ILS, rapid exits and two terminals.' },
  ZBAA: { name: 'Beijing Capital', ex: ['qdep', 'qarr', 'qmix'], badge: 'capital', p: 'Three parallel runways, independent ILS approaches, north and south flows, the RNAV STARs and SIDs, and Terminals 2 and 3.' },
  YBBN: { name: 'Brisbane', ex: ['xdep', 'xarr', 'xmix'], badge: 'eaglefarm', p: 'Two parallel runways, 01L/19R and 01R/19L, in independent parallel operations: ILS approaches to all four ends, the RNAV STARs and SIDs, and the domestic and international terminals.' },
  YMML: { name: 'Melbourne', ex: ['wdep', 'warr', 'wmix'], badge: 'tullamarine', p: 'Two crossing runways, 16/34 and 09/27, with arrivals on one and departures on the other, ILS approaches to 16 and 27 and RNP to 09 and 34, the RNAV STARs and SIDs, and four terminals.' },
  LTFM: { name: 'Istanbul', ex: ['udep', 'uarr', 'umix'], badge: 'bosphorus', p: 'Three independent ILS approaches and three departure streams, north and south flows, a very large taxiway system and the Turkish Airlines hub.' },
  LFPG: { name: 'Paris CDG', ex: ['pdep', 'parr', 'pmix'], badge: 'roissy', p: 'Two pairs of parallels with independent parallel approaches, two departure runways, the west and east flows, runway crossings and Air France\u2019s Terminal 2 hub.' },
  LEMD: { name: 'Madrid-Barajas', ex: ['ldep', 'larr', 'lmix'], badge: 'barajas', p: 'Four runways at once: independent parallel ILS approaches, two departure runways, the north and south flows, RNAV SIDs to 13,000 ft and the 18R/36L crossing between Terminals 4 and 4S.' },
  EGLL: { name: 'London Heathrow', ex: ['hdep', 'harr', 'hmix'], badge: 'heathrow', p: 'Segregated mode on two parallel runways and the 15:00 alternation, arrivals from the Bovingdon, Lambourne, Biggin and Ockham stacks, Terminal 5 departures taxiing the length of the airport and Terminal 4 arrivals crossing the departure runway.' },
  EGAA: { name: 'Belfast', ex: ['fdep', 'farr', 'fmix'], badge: 'aldergrove', p: 'Two airfields on one approach: Aldergrove 07/25 with the ILS 25 and the RNP 07, Belfast City 04/22 over the Lough, vectors in place of STARs, the BEL, HB and MAGEE holds, and City departures released by Aldergrove Radar.' },
  LSGG: { name: 'Geneva', ex: ['vdep', 'varr', 'vmix'], badge: 'cointrin', p: 'One long runway, arrivals from the AKITO, Dijon, LUSAR, BENOT, FRIBU, ULMES, BANKO, KINES and BELUS STARs onto the ILS 22 or 04, RNAV SIDs, and taxi-in, taxi-out stands at the three satellites with apron buses for the passengers.' },
  EGGD: { name: 'Bristol', ex: ['bdep', 'barr', 'bmix', 'bgnd', 'brad'], badge: 'lulsgate', p: 'One runway with a parallel taxiway on a hilltop: arrivals from the BRI hold onto the ILS, conventional SIDs that stop at 6,000 ft, the Link Charlie hot spot and departures fitted between the landings.' },
  EGNT: { name: 'Newcastle', ex: ['ndep', 'narr', 'nmix'], p: 'One runway with taxiway Delta along its north side: RNAV arrivals to the ETSES hold onto the ILS, GIRLI SIDs and omni-directional departures, a release from Newcastle Radar for every departure, and departures fitted between the landings.' },
  LPPT: { name: 'Lisbon', ex: ['lidep', 'liarr', 'lisouth', 'linose', 'lifog', 'lirush'], badge: 'portela', p: 'One runway in the middle of a city: a clearance from Delivery, the point merge, a heavy across the runway to S4, stands that are left without a tug, CAT III in the fog, and the morning rush.' },
  ENBR: { name: 'Bergen', ex: ['bedep', 'bearr', 'behdep', 'beharr', 'below', 'bemix'], badge: 'syvfjell', p: 'One runway with a point merge on each side of it, a clearance from Delivery, and the offshore helicopters: out to Troll from a spot on the taxiway, in behind the landing traffic, and on the ILS when the rain comes down.' },
  LFMN: { name: 'Nice', ex: ['ncdep', 'ncarr', 'ncwest', 'nchdep', 'ncharr', 'ncmix'], badge: 'azur', p: 'Land on one parallel runway, cross it and depart from the other: curved approaches over the bay for each direction, then the heliport, where the Monaco shuttle lands on one pad and lifts from the other.' },
  EGPD: { name: 'Aberdeen', ex: ['abdep', 'abarr', 'abhdep', 'abharr', 'abmix'], badge: 'dyce', p: 'Aeroplanes and helicopters together: no SIDs or STARs, a release for every departure, offshore flights on the HMRI routes, three helicopter runways that cross or adjoin 16/34, and landings that hold short of it.' },
  EGCC: { name: 'Manchester', ex: ['rdep', 'rarr', 'rmix'], badge: 'ringway', p: 'Two parallel runways in segregated mode: departures across runway 1 to runway 2, arrivals from the ROSUN, MIRSI and DAYNE holds onto the ILS, SIDs that stop at 5,000 ft and hand-offs to Scottish Control.' },
  YSSY: { name: 'Sydney', ex: ['ydep', 'yarr', 'ymix'], badge: 'kingsford', p: 'Three runways on Botany Bay: the long 16R/34L for departures and the short 16L/34R for landings, the crossing 07/25, RNAV SIDs and STARs, apron taxiing and a curfew at 23:00.' },
  EIDW: { name: 'Dublin', ex: ['edep', 'earr', 'emix'], badge: 'collinstown', p: 'Two independent parallel runways and the crossing 16/34, point merge arrivals over the Irish Sea, RNAV SIDs for jets and turboprops, the North Runway\'s hours, hot spots HS1 and HS2, and Ryanair and Aer Lingus at four piers.' },
  EGPH: { name: 'Edinburgh', ex: ['tdep', 'tarr', 'tmix'], p: 'One runway with taxiway Alfa the length of it: the early noise turn onto 042° off 06, Talla, Gosam and Grice SIDs that stop at 6,000 ft, arrivals vectored off the TARTN and STIRA holds onto the ILS, intersection departures from Bravo 1 and Charlie 1 and the HS1 hot spot.' },
  EHAM: { name: 'Amsterdam', ex: ['sdep', 'sarr', 'smix'], p: 'Six runways and the preferential runway system: the Polderbaan and its long taxi over the A5, arrivals from ARTIP, RIVER and SUGOL onto the ILS, intersection take-offs from the AIP list, and KLM, Transavia and easyJet at the piers.' },
  EKCH: { name: 'Copenhagen', ex: ['odep', 'oarr', 'omix'], p: 'Two staggered parallels and the crossing 12/30 under the preferential runway system: land 22L and depart 22R, the second parallel in SAS\'s banks, 30 or 12 in a crosswind, the ERNOV, MONAK, TESPI, TUDLO and TIDVU arrivals, and the crossings of 12/30 to the piers.' },
  BIKF: { name: 'Keflavik', ex: ['odep', 'oarr', 'omix'], p: 'Two crossing runways, 01/19 and 10/28, used one at a time: the arrivals from DEVUD, NASBU, ASRUN, BASLU, BIRNA, ELDIS, GIRUG and INGAN to the ILS, the LUTER, OSKUM, PIXUM, RIMUM, DELES, RALOV and SORIR departures, and de-icing on the remote apron in winter.' },
  KATL: { name: 'Atlanta', ex: ['adep', 'aarr', 'across'], p: 'Five parallel runways used as a pair, the Dawgs and Atlanta departures, the WHINZ, SINCA, ROME and LAGRANGE arrivals, runway crossings and FAA phraseology.' },
  RJTT: { name: 'Tokyo Haneda', ex: ['jdep', 'jarr', 'jmix'], p: 'Four runways in three flows, the north wind, south wind and afternoon city approaches, RNAV STARs from GODIN, POLIX, AROSA, AKSEL and OSHIMA to ILS, LDA and RNP approaches, RNAV departures, and three terminals.' },
  LSZH: { name: 'Zurich', ex: ['zdep', 'zarr', 'zmix'], p: 'Three runways and the operating concepts: land 14 and depart 28 by day, land 28 in the evening, land 34 in the early morning, the German ordinance, arrivals to GIPOL, AMIKI and RILAX and the crossings of 10/28 to Dock E.' },
  OMDB: { name: 'Dubai', ex: ['ddep', 'darr', 'dmix'], badge: 'garhoud', p: 'Two staggered parallel runways run dependent, one for landing and one for take-off, RNAV STARs whose long downwind legs you cut short, RNAV SIDs off both runways of a direction, and a ground layout of named stop bars you clear the traffic through one by one.' },
  KJFK: { name: 'New York JFK', ex: ['kdep', 'karr', 'kcross'], badge: 'kennedy', p: 'Four runways in two parallel pairs, the Kennedy Five, ILS approaches, runway crossings, calls for release on flow-restricted routes and FAA phraseology.' }
};
function renderHub(){
  const h = $('acHub'); if (!h) return;
  const done = k => !!(CAR.ex && CAR.ex[k]);
  const card = (ic, E) => { const n = E.ex.filter(done).length, here = ic === endorse, got = CAR.badges && CAR.badges[E.badge], b = BADGES.find(x => x.id === E.badge);
    return `<div class="hubcard${here ? ' here' : ''}"><div class="lbl">${ic} · endorsement</div><h3>${E.name}</h3><p>${E.p}</p>
      <div class="hubprog">${E.ex.map(k => `<i class="${done(k) ? 'done' : ''}"></i>`).join('')}<span>${n} of ${E.ex.length} exercises${got ? ` · <b>${esc(b.name)}</b> earned` : ''}</span></div>
      <a class="btn${here ? ' primary' : ''}" href="#${firstSec(ic) ? firstSec(ic).id : 'training'}">${here ? 'Read the briefing' : 'Open ' + E.name}</a></div>`; };
  const core = guideSecs().find(s => s.dataset.track === 'core');
  h.innerHTML = `<div class="hubcard"><div class="lbl">Every airport</div><h3>Core course</h3><p>The scope, strips and side panel, the radio, every command, emergencies and how scoring works.</p><div class="hubprog"><span>${guideSecs().filter(s => s.dataset.track === 'core').length} lessons</span></div><a class="btn" href="#${core ? core.id : ''}">Start the core course</a></div>`
    + LIVE_APS.filter(ic => ENDORSE[ic] && apShown(ic)).map(ic => card(ic, ENDORSE[ic])).join('');
}
function spy(){
  if (curRoute !== 'training') return;
  const secs = guideSecs();
  let cur = secs[0];
  for (const s of secs) if (s.getBoundingClientRect().top < 140) cur = s;
  document.querySelectorAll('#tocList li a').forEach(a => a.classList.toggle('on', cur && a.dataset.for === cur.id));
}
window.addEventListener('scroll', spy, { passive: true });
function buildTurbTable(){
  const ks = Object.keys(TURB_TABLE); if (!ks.length || !$('turbTable')) return;
  $('turbTable').innerHTML = `<thead><tr><th scope="row">Wind from (°M)</th>${ks.map(k => `<th>${k}</th>`).join('')}</tr></thead><tbody><tr><th scope="row">Turbulence above (kt)</th>${ks.map(k => `<td>${TURB_TABLE[k]}</td>`).join('')}</tr></tbody>`;
}
function renderFigure(){
  renderHub();
  document.querySelectorAll('canvas[data-fig="aerodrome"]').forEach(c => {
    const ap = blockAp(c) || APT.icao;
    c.style.aspectRatio = ap === 'LPMA' ? '1.9 / 1' : ap === 'EGLC' ? '3.6 / 1' : ap === 'LOWI' ? '3 / 1' : ap === 'KJFK' ? '1.5 / 1' : ap === 'YSSY' ? '1.3 / 1' : ap === 'EIDW' ? '1.6 / 1' : ap === 'OMDB' ? '2.4 / 1' : ap === 'EGPH' ? '1.9 / 1' : ap === 'EHAM' ? '0.8 / 1' : ap === 'EKCH' ? '1.1 / 1' : ap === 'BIKF' ? '1.2 / 1' : ap === 'KATL' ? '1.3 / 1' : ap === 'RJTT' ? '1.1 / 1' : ap === 'LSZH' ? '0.9 / 1' : ap === 'EGKK' ? '2.4 / 1' : ap === 'LTFM' ? '1.2 / 1' : ap === 'YMML' ? '1.1 / 1' : ap === 'YBBN' ? '1.2 / 1' : ap === 'ZBAA' ? '1.1 / 1' : ap === 'LFPG' ? '1.3 / 1' : ap === 'LEMD' ? '1.15 / 1' : ap === 'EGCC' ? '1 / 1' : ap === 'EGLL' ? '1.9 / 1' : ap === 'EGGD' ? '2.6 / 1' : ap === 'EGNT' ? '2.6 / 1' : ap === 'EGPD' ? '1.1 / 1' : ap === 'LFMN' ? '1.15 / 1' : ap === 'ENBR' ? '0.95 / 1' : ap === 'LPPT' ? '0.75 / 1' : ap === 'LSGG' ? '2 / 1' : ap === 'EGAA' ? '1.6 / 1' : '2.25 / 1';
    if (!c.getBoundingClientRect().width) return;
    if (ap === APT.icao) drawTo(c, 'gnd', { acs: [], proc: false, tweak: APT.figView });   // (APT.figView: the whole aerodrome where the ground view shows only part, Schiphol) else embedDraw(c, ap, 'fig');
  });
  renderAcademyFigs();
}
// ── Academy figures, drawn live from the simulator so they always match what you see on the scope ──
const dirNM = h => [Math.sin(h*D2R), Math.cos(h*D2R)];
const addv = (p, h, d) => [p[0] + dirNM(h)[0]*d, p[1] + dirNM(h)[1]*d];
function sidPath(gate, rw){
  const pts = [];
  if (rw === '27') { const p0 = rm(150, 0); pts.push(p0); let p = addv(p0, CRS27, 0.6); pts.push(p); for (const h of [250, 230, 212]) { p = addv(p, h, 0.35); pts.push(p); } p = addv(p, 200, 2.6); pts.push(p); }
  else { const p0 = rm(RWY_M - 150, 0); pts.push(p0); let p = addv(p0, CRS09, 1.3); pts.push(p); for (const h of [110, 135, 152]) { p = addv(p, h, 0.35); pts.push(p); } p = addv(p, 160, 2.2); pts.push(p); }
  for (const id of EXIT_ROUTE[gate]) pts.push(WP[id].p);
  return pts;
}
function figPins(fig, pins){
  fig.querySelectorAll('.pin').forEach(p => p.remove());
  const cv = fig.querySelector('canvas'), r = cv.getBoundingClientRect();
  pins.forEach(([x, y], i) => { const b = document.createElement('span'); b.className = 'pin'; b.textContent = i + 1; b.style.left = (x/r.width*100) + '%'; b.style.top = (y/r.height*100) + '%'; fig.querySelector('.figwrap').appendChild(b); });
}
function renderAcademyFigs(){
  const acs = demoTraffic();
  // 1 · console anatomy
  const fc = $('figConsole');
  if (fc) {
    fc.style.aspectRatio = '1.7 / 1';
    const inbA = acs.find(a => a.kind === 'ARR' && a.state === 'INBOUND'), depA = acs.find(a => a.state === 'CLIMB'), fin = acs.find(a => a.state === 'FINAL');
    const lp = APT.icao !== 'LXGB', zone = lp ? APT.terrain.poly : R164, hold = APT.site && APT.site.figHold ? WP[APT.site.figHold].p : lp ? WP.PILIM.p : WP.UPMUP.p;
    const zc = zone.reduce((a, p) => [a[0] + p[0]/zone.length, a[1] + p[1]/zone.length], [0, 0]);
    const o = drawTo(fc, 'app', { proc: true, acs, tweak: APT.site && APT.site.figConsole ? APT.site.figConsole : lp ? (v => { v.scale *= 1.25; v.cx += 2; }) : (v => { v.scale *= 1.7; v.cx += 2.5; v.cy += 3.5; }), pins: [[inbA.x - 1.6, inbA.y - 0.4], [depA.x - 1.6, depA.y - 0.4], [fin.x + 0.6, fin.y - 1.6], [hold[0] - 1.2, hold[1] - 1.2], zc] });
    if (o) figPins(fc.closest('figure'), o.pins);
  }
  // 2 · departure routes
  const fs = $('figSids');
  if (fs && APT.icao === 'LXGB') {
    fs.style.aspectRatio = '1.5 / 1';
    drawTo(fs, 'app', { proc: false, acs: [], tweak: v => { v.scale *= 1.3; v.cx += 0.5; v.cy -= 5.5; }, post: () => {
      const col = { '27': '#1f5eff', '09': '#c2700a' };
      cx.save(); cx.lineJoin = cx.lineCap = 'round';
      for (const rw of ['27', '09']) for (const g of ['E', 'W', 'S']) {
        const pts = sidPath(g, rw);
        cx.strokeStyle = 'rgba(255,255,255,.85)'; cx.lineWidth = 6; cx.setLineDash([]); cx.beginPath(); pts.forEach((p, i) => i ? cx.lineTo(sx(p[0]), sy(p[1])) : cx.moveTo(sx(p[0]), sy(p[1]))); cx.stroke();
        cx.strokeStyle = col[rw]; cx.lineWidth = 2.6; cx.setLineDash(rw === '09' ? [8, 6] : []); cx.stroke();
      }
      cx.setLineDash([]); cx.font = `700 12.5px ${FONT_D}`;
      const lab = { E: [8, -6], W: [-10, -10], S: [12, 4] };
      for (const g of ['E', 'W', 'S']) { const p = WP[EXIT_FIX[g]].p, X = sx(p[0]) + lab[g][0], Y = sy(p[1]) + lab[g][1]; const t = `${EXIT_FIX[g]} 1A · 1B`; const w = cx.measureText(t).width; const X2 = g === 'W' ? X - w : X; cx.fillStyle = 'rgba(255,255,255,.92)'; cx.fillRect(X2 - 4, Y - 13, w + 8, 18); cx.fillStyle = '#0c1b2e'; cx.fillText(t, X2, Y); }
      cx.restore();
    } });
  }
  // 3 · emergency on short final with the runway closed
  const fe = $('figEmerg');
  if (fe) {
    fe.style.aspectRatio = '2.2 / 1';
    const lo = APT.icao === 'LPMA', fin = lo ? rm(THR_LO_M - 0.75*1852, 0) : rm(THR_HI_M + 0.75*1852, 0), hpk = APT.site && APT.site.emergHp || (lo ? 'C' : 'A'), hp = GN[HOLDS[hpk].node].p, rwF = lo ? RW_LO : RW_HI, crsF = lo ? CRS_LO : CRS_HI;
    const may = new Aircraft({ cs: 'EXS96K', t: 'B738', k: 'ARR', o: 'EGCC' }); Object.assign(may, { kind: 'ARR', state: 'FINAL', mode: 'FINAL', app: rwF, freq: 'TWR', x: fin[0], y: fin[1], hdg: crsF, trk: crsF, alt: 450, gs: 150, vs: -700, emerg: { k: 'MAYDAY', why: 'engine failure', ack: true }, sqk: '7700', need: 'Runway closed' });
    const dep = new Aircraft({ cs: 'EZY8902', t: 'A20N', k: 'DEP', d: 'EGKK' }); Object.assign(dep, { kind: 'DEP', ground: true, state: 'HOLDPT', hp: hpk, x: hp[0], y: hp[1], hdg: 180, trk: 180, rel: { st: 'OK', until: 1e9 } });
    const keep = S.emg; S.emg = { rwyBlock: { why: 'debris', until: 1e12 }, still: true };
    try { const c0 = rm(RWY_M*(lo ? 0.25 : 0.75), 0); drawTo(fe, 'twr', { proc: true, acs: [may, dep], tweak: v => { v.cx = c0[0] + (lo ? -0.25 : 0.25); v.cy = c0[1] - 0.12; v.scale *= lo ? 1.4 : 2.1; } }); } finally { S.emg = keep; }
  }
}

// ── guided exercises (coach card) ──
const A = cs => S.acs.find(a => a.cs === cs);
const seen = {}; // per-callsign milestones that survive the aircraft leaving the picture
S.listeners.push((ev, d) => {
  if (!d || !d.cs) { if (ev === 'cmd' && d && d.ac) (seen[d.ac.cs] ||= {}).cmd = true; return; }
  const f = (seen[d.cs] ||= {}); ev = ev === 'heli-spot' ? 'onstand' : ev.replace(/^heli-/, '');   // (the helicopters' own events, heli.js)
  if (ev === 'landed') f.landed = true; if (ev === 'airborne') f.airborne = true; if (ev === 'exit') f.exit = true; if (ev === 'onstand') f.onstand = true; if (ev === 'takeoff') f.takeoff = true;
});
const st = (cs, ...l) => { const a = A(cs); return !!a && l.includes(a.state); };
const sn = cs => seen[cs] || {};
// an arrival stops once it is clear of the runway and asks for taxi
const standFirst = cs => `Arrivals are given a ${APT.standWord || 'stand'} at their airline's usual terminal or apron when they are cleared for the approach: it shows on the panel. Confirm it with <code>${cs} STAND</code>, or change it in the <b>${(APT.standWord || 'stand').replace(/^./, c => c.toUpperCase())}</b> list (or press <b>Auto</b>). Out of the lessons, it is often still taken by the departure due off it: clear of the runway the crew says so, and you hold it at a holding point until the push-back has gone, or give it another. `;
const taxiInStep = (cs, p, h = 'Taxi it to its stand') => ({ h, p: standFirst(cs) + (p || `Once it is clear of the runway it stops and asks for taxi. Press <b>Taxi to stand</b> or type <code>${cs} TAXI</code>. To send it to another stand, add the stand (<code>${cs} TAXI 4</code>); to choose the route, add <code>VIA</code> and the taxiways.`),
  cmd: [`${cs} STAND`, `${cs} TAXI`], ok: () => { const a = A(cs); return !!a && (!!a.taxiIn || a.kind === 'DEP') || !!sn(cs).onstand; }, wait: () => { const a = A(cs); return !!a && !a.vacated; } });
const roadShut = () => S.xing.st === 'CLOSING' || S.xing.st === 'CLOSED';
const COACH = {
  dep: [
    { h: 'Wait for the start-up call', p: 'BAW493 is on stand 3 for London Heathrow. Watch the strip and the message log: in a moment the crew asks for start-up and push back.', ok: () => !!(A('BAW493') && A('BAW493').need) || st('BAW493','PUSH','READY','TAXI') },
    { h: 'Approve start-up and push', p: 'Select BAW493 (click the strip or the aircraft), then press <b>Push</b>, or type <code>BAW493 PUSH</code>. The clearance includes its route, the PIMOS 1A departure, and its squawk, and the tug pushes it back onto the apron lane.', cmd: 'BAW493 PUSH', ok: () => !!(A('BAW493') && A('BAW493').pushed) || st('BAW493','TAXI','HOLDPT','LINEUP','LINEDUP','TAKEOFF') || sn('BAW493').airborne },
    { h: 'Taxi to holding point Echo', p: 'With runway 27 in use, departures hold at Echo, east of the terminal. When the crew reports ready, type <code>BAW493 TAXI E</code>. The clearance reads back as "taxi to holding point Echo via Bravo".', cmd: 'BAW493 TAXI E', ok: () => st('BAW493','TAXI','HOLDPT','LINEUP','LINEDUP','TAKEOFF') || sn('BAW493').airborne },
    { h: 'Request the release from Sevilla', p: 'Every Gibraltar departure needs a release from the next unit before it can take off. Press <b>Request release</b> or type <code>BAW493 REL</code>. Sevilla calls back on the landline (pink in the log) within a couple of minutes with a release and a time it is valid until.', cmd: 'BAW493 REL', ok: () => !!(A('BAW493') && A('BAW493').rel) || sn('BAW493').airborne },
    { h: 'Close Winston Churchill Avenue', p: 'Before anything goes onto the runway the road must be shut. Press <b>Close road</b> in the ATIS panel. Barriers and the FOD check take about 2½ minutes, so do it now while the aircraft taxies.', road: true, ok: () => roadShut() || sn('BAW493').airborne },
    { h: 'Line up and backtrack', p: 'Echo joins the runway at its eastern end. An A320 is over 17 tonnes, so it must use the turning circle before facing west. Type <code>BAW493 LU</code>. You will be warned if the road is still open across the backtrack.', cmd: 'BAW493 LU', ok: () => st('BAW493','LINEUP','LINEDUP','TAKEOFF') || sn('BAW493').airborne },
    { h: 'Clear for take-off', p: 'Once the road shows <b>Closed</b> and Sevilla has released the flight, type <code>BAW493 CTO</code>. Tower confirms the PIMOS 1A departure and passes the surface wind.', cmd: 'BAW493 CTO', ok: () => sn('BAW493').takeoff || sn('BAW493').airborne, wait: () => { const a = A('BAW493'); return !!a && !(a.rel && a.rel.st === 'OK' && S.xing.st === 'CLOSED'); } },
    { h: 'Transfer to Gibraltar Radar', p: 'Once airborne, transfer the flight to Radar on 122.8 with <code>BAW493 HO</code>. It calls passing its altitude and heading.', cmd: 'BAW493 HO', ok: () => (A('BAW493') && A('BAW493').freq === 'RAD') || sn('BAW493').exit },
    { h: 'Climb it and hand off to Sevilla', p: 'On the PIMOS 1A it turns left, then routes UPMUP and PIMOS by itself. When it asks for more, climb it with <code>BAW493 A80</code>. Beyond about 22 NM it is ready for Sevilla Control on 132.6: type <code>BAW493 HO 132.6</code> (or just <code>HO</code>). Send it to the wrong frequency and it comes back to you.', cmd: ['BAW493 A80', 'BAW493 HO 132.6'], ok: () => (A('BAW493') && A('BAW493').handed) || sn('BAW493').exit, wait: () => { const a = A('BAW493'); return !!a && a.need !== 'Ready for transfer'; } },
    { h: 'Reopen the road', p: 'The runway is clear, so press <b>Open road</b> to let the traffic and pedestrians across.', road: true, ok: () => S.xing.st === 'OPEN' || S.xing.st === 'OPENING' }
  ],
  arr: [
    { h: 'Take the initial call', p: 'EZY8901 from Gatwick calls inbound from the east via PIMOS. Select it and give a descent: type <code>EZY8901 A60</code> for 6,000 feet on the QNH.', cmd: 'EZY8901 A60', ok: () => sn('EZY8901').cmd || sn('EZY8901').landed },
    { h: 'Clear the SRA approach', p: 'Type <code>EZY8901 APP</code>. The flight routes to a 10 NM final for runway 27, descends to 3,000 feet and flies the surveillance radar approach down to Point Yankee.', cmd: 'EZY8901 APP', ok: () => !!(A('EZY8901') && A('EZY8901').app) || sn('EZY8901').landed },
    { h: 'Close the road in time', p: 'Walkers must be clear by 15 NM and traffic by 10 NM. Press <b>Close road</b> now, while the arrival is still well out.', road: true, ok: () => roadShut() || sn('EZY8901').landed },
    { h: 'Transfer to Tower', p: 'At about 5 NM, transfer the flight to Tower on 131.2 with <code>EZY8901 HO</code>.', cmd: 'EZY8901 HO', ok: () => (A('EZY8901') && A('EZY8901').freq === 'TWR') || sn('EZY8901').landed },
    { h: 'Clear to land', p: 'With the road closed, type <code>EZY8901 CTL</code>. Without a landing clearance by short final, the crew goes around.', cmd: 'EZY8901 CTL', ok: () => !!(A('EZY8901') && A('EZY8901').ctl) || sn('EZY8901').landed },
    { h: 'Watch the landing', p: 'Scroll in on the runway to see the touchdown. Gibraltar has no rapid exits, so the aircraft rolls out on the runway and vacates by itself.', ok: () => sn('EZY8901').landed && st('EZY8901','ROLLED','VACATING','ONSTAND') },
    { h: 'Watch it vacate', p: 'As it slows, the crew picks its exit and vacates by itself: it backtracks, turns off at Alpha or Echo and stops once it is clear. To send it another way, press an exit button or type <code>EZY8901 VAC E</code> before it leaves the runway. The road stays shut until it is off.', ok: () => (st('EZY8901','VACATING','ONSTAND') && !A('EZY8901').onRwy) || sn('EZY8901').onstand },
    taxiInStep('EZY8901'),
    { h: 'Reopen the road', p: 'Once the aircraft is off the runway, press <b>Open road</b>.', road: true, ok: () => S.xing.st === 'OPEN' || S.xing.st === 'OPENING' }
  ],
  lev: [
    { h: 'Runway 09 in the levanter', p: 'An easterly is blowing at gale force, so runway 09 is in use and the banner cloud sits on the Rock. Check the ATIS panel. Arrivals join from the south via RIPRA and turn in over the bay.', ok: () => S.rwy === '09' },
    { h: 'Clear BAW492 for the SRA 09', p: 'Give BAW492 a descent if you like, then type <code>BAW492 APP</code>. It routes to RIPRA for the approach to Point X-Ray.', cmd: 'BAW492 APP', ok: () => !!(A('BAW492') && A('BAW492').app) || sn('BAW492').landed },
    { h: 'Start RAM1472 on the south apron', p: 'The Royal Air Maroc ATR is on south stand 1. When it calls, approve the push with <code>RAM1472 PUSH</code>.', cmd: 'RAM1472 PUSH', ok: () => !!(A('RAM1472') && A('RAM1472').pushed) || st('RAM1472','TAXI','HOLDPT','LINEUP','LINEDUP','TAKEOFF') || sn('RAM1472').airborne },
    { h: 'Taxi the ATR to Charlie', p: 'Type <code>RAM1472 TAXI C</code>. Charlie leads straight from the south apron to the runway, just east of the road. The ATR waits there while the arrival lands.', cmd: 'RAM1472 TAXI C', ok: () => st('RAM1472','TAXI','HOLDPT','LINEUP','LINEDUP','TAKEOFF') || sn('RAM1472').airborne },
    { h: 'Close the road', p: 'Press <b>Close road</b> before the arrival reaches 10 NM.', road: true, ok: () => roadShut() || sn('BAW492').landed },
    { h: 'Transfer and clear BAW492 to land', p: 'Send it to Tower with <code>BAW492 HO</code>, then <code>BAW492 CTL</code>. In this wind, a windshear go-around is possible. If it happens, re-clear the approach with <code>APP</code>.', cmd: ['BAW492 HO', 'BAW492 CTL'], ok: () => !!(A('BAW492') && A('BAW492').ctl) || sn('BAW492').landed },
    { h: 'Let the arrival vacate', p: 'After touchdown it vacates by itself (<code>BAW492 VAC</code> and an exit overrides its choice). Wait until it is off the runway before you line up the ATR.', ok: () => (st('BAW492','VACATING','ONSTAND') && !A('BAW492').onRwy) || sn('BAW492').onstand },
    taxiInStep('BAW492', 'Clear of the runway it stops and asks for taxi. Send it to the civil apron with <code>BAW492 TAXI</code>.'),
    { h: 'Get the release from Casablanca', p: 'RAM1472 is going south to Morocco, so its release comes from Casablanca rather than Sevilla. A release is only valid for about ten minutes, so ask now, as the arrival vacates: type <code>RAM1472 REL</code>.', cmd: 'RAM1472 REL', ok: () => !!(A('RAM1472') && A('RAM1472').rel) || sn('RAM1472').airborne },
    { h: 'Line up and depart the ATR', p: 'With BAW492 off the runway and Casablanca’s release in, type <code>RAM1472 LU</code>, then <code>RAM1472 CTO</code>.', cmd: ['RAM1472 LU', 'RAM1472 CTO'], ok: () => sn('RAM1472').takeoff || sn('RAM1472').airborne, wait: () => { const a = A('RAM1472'); return !!a && !(a.rel && a.rel.st === 'OK'); } },
    { h: 'Hand off and reopen', p: 'Transfer RAM1472 to Radar with <code>HO</code>, and later to Casablanca Control on 125.5 with <code>HO 125.5</code>. Press <b>Open road</b> once the runway is clear.', cmd: 'RAM1472 HO', road: true, ok: () => (S.xing.st === 'OPEN' || S.xing.st === 'OPENING') && sn('RAM1472').airborne }
  ]
};
const wxOver = () => !!(APT.windLimit && APT.windLimit(null, S.rwy));
Object.assign(COACH, {
  mdep: [
    { h: 'Wait for the start-up call', p: 'TAP1688, an A321 on stand A7, is going to Lisbon. In a moment the crew asks for start-up and push back. Check the anemometers in the ATIS panel while you wait: the trade wind is well inside the limits.', ok: () => !!(A('TAP1688') && A('TAP1688').need) || st('TAP1688','PUSH','READY','TAXI') },
    { h: 'Approve start-up and push', p: 'Select TAP1688 and press <b>Push</b>, or type <code>TAP1688 PUSH</code>. The clearance gives its SID, DEGUN 1E, climb to FL60 and a squawk, and the tug pushes it back onto taxilane Alpha facing south-west.', cmd: 'TAP1688 PUSH', ok: () => !!(A('TAP1688') && A('TAP1688').pushed) || st('TAP1688','TAXI','HOLDPT','LINEUP','LINEDUP','TAKEOFF') || sn('TAP1688').airborne },
    { h: 'Taxi to holding point Charlie', p: 'Runway 05 departures leave from Charlie, at the south-west end of the apron. When the crew reports ready, type <code>TAP1688 TAXI C</code>.', cmd: 'TAP1688 TAXI C', ok: () => st('TAP1688','TAXI','HOLDPT','LINEUP','LINEDUP','TAKEOFF') || sn('TAP1688').airborne },
    { h: 'Request the release from Lisboa', p: 'Madeira is in the Lisboa FIR, and every departure needs a release from Lisboa Control. Press <b>Request release</b> or type <code>TAP1688 REL</code>. Lisboa calls back on the landline (pink in the log).', cmd: 'TAP1688 REL', ok: () => !!(A('TAP1688') && A('TAP1688').rel) || sn('TAP1688').airborne },
    { h: 'Line up and backtrack', p: 'Charlie joins the runway near the 05 end, so the A321 backtracks to the turn pad and turns round. Type <code>TAP1688 LU</code>.', cmd: 'TAP1688 LU', ok: () => st('TAP1688','LINEUP','LINEDUP','TAKEOFF') || sn('TAP1688').airborne },
    { h: 'Clear for take-off', p: 'With Lisboa’s release in, type <code>TAP1688 CTO</code>. Watch the right turn after lift-off: the SID turns out to sea as soon as practicable, away from the high ground on the left.', cmd: 'TAP1688 CTO', ok: () => sn('TAP1688').takeoff || sn('TAP1688').airborne, wait: () => { const a = A('TAP1688'); return !!a && !(a.rel && a.rel.st === 'OK'); } },
    { h: 'Transfer to Madeira Approach', p: 'Once airborne, send it to Approach on 119.605 with <code>TAP1688 HO</code>.', cmd: 'TAP1688 HO', ok: () => (A('TAP1688') && A('TAP1688').freq === 'RAD') || sn('TAP1688').exit },
    { h: 'Climb it and hand off to Lisboa', p: 'It follows the DEGUN 1E by itself. When it asks for more, climb it with <code>TAP1688 A100</code>. When it is ready for transfer, send it to Lisboa Control: <code>TAP1688 HO 132.255</code> (or just <code>HO</code>).', cmd: ['TAP1688 A100', 'TAP1688 HO 132.255'], ok: () => (A('TAP1688') && A('TAP1688').handed) || sn('TAP1688').exit, wait: () => { const a = A('TAP1688'); return !!a && a.need !== 'Ready for transfer'; } }
  ],
  marr: [
    { h: 'Take the initial call', p: 'EZY8711 from Gatwick calls on the KICAS 1P towards PILIM. Select it and give a descent: <code>EZY8711 A50</code> for 5,000 feet, the transition altitude.', cmd: 'EZY8711 A50', ok: () => sn('EZY8711').cmd || sn('EZY8711').landed },
    { h: 'Clear the VOR approach', p: 'Type <code>EZY8711 APP</code>. It routes via ABUSU onto the FUN 211° radial and descends to the missed approach point at 3.6 DME. There is no straight-in approach to runway 05.', cmd: 'EZY8711 APP', ok: () => !!(A('EZY8711') && A('EZY8711').app) || sn('EZY8711').landed },
    { h: 'Transfer to Tower', p: 'Once it is established on the approach, send it to Madeira Tower on 124.660 with <code>EZY8711 HO</code>.', cmd: 'EZY8711 HO', ok: () => (A('EZY8711') && A('EZY8711').freq === 'TWR') || sn('EZY8711').landed },
    { h: 'Clear to land', p: 'Type <code>EZY8711 CTL</code>. Then zoom in and watch the circuit: a right turn past the GELO point at 850 ft and Rosário at 460 ft, onto a short final over the sea.', cmd: 'EZY8711 CTL', ok: () => !!(A('EZY8711') && A('EZY8711').ctl) || sn('EZY8711').landed },
    { h: 'Watch the landing', p: 'After touchdown the aircraft rolls out, slows and picks its own exit.', ok: () => sn('EZY8711').landed && st('EZY8711','ROLLED','VACATING','ONSTAND') },
    { h: 'Watch it vacate', p: 'As it slows, the crew picks its exit and vacates by itself: it turns off at Bravo, or backtracks to it, and stops once it is clear. To use Charlie instead, press its exit button or type <code>EZY8711 VAC C</code> while it is still on the runway.', ok: () => (st('EZY8711','VACATING','ONSTAND') && !A('EZY8711').onRwy) || sn('EZY8711').onstand },
    taxiInStep('EZY8711')
  ],
  mwind: [
    { h: 'Read the anemometers', p: 'A strong northerly is blowing. The ATIS panel shows the MID and Rosário readings, and the line is red: the wind from 300°–010° is over the 15 kt / gust 25 limit for landing. Two arrivals are on their way in.', ok: () => !!(A('EXS1291') && A('EXS1291').need) },
    { h: 'Offer the approach', p: 'Clear EXS1291 for the approach anyway with <code>EXS1291 APP</code>. The crew checks the wind and refuses.', cmd: 'EXS1291 APP', ok: () => { const a = A('EXS1291'); return !!a && (a.need === 'Unable approach' || !!a.divertAt || !!a.diverting) || !!sn('EXS1291').landed; } },
    { h: 'Hold it at PILIM', p: 'Send it to the published hold: <code>EXS1291 HOLD PILIM A30</code>, at 3,000 feet. It flies left-hand turns over the sea while you wait for the wind.', cmd: 'EXS1291 HOLD PILIM A30', ok: () => { const a = A('EXS1291'); return !a || a.state === 'HOLDING' || !!a.diverting; } },
    { h: 'Stack the second arrival', p: 'TAP1691 from Lisbon is behind it. Offer it the approach too with <code>TAP1691 APP</code>, and when it refuses, hold it at PILIM 1,000 ft higher: <code>TAP1691 HOLD PILIM A40</code>.', cmd: ['TAP1691 APP', 'TAP1691 HOLD PILIM A40'], ok: () => { const a = A('TAP1691'); return !!a && (a.state === 'HOLDING' || !!a.diverting) || !!sn('TAP1691').landed; } },
    { h: 'Approve the diversion', p: 'After a couple of minutes in the hold, EXS1291 asks to divert to Porto Santo. Press <b>Approve diversion</b>, or type <code>EXS1291 DCT MARCU A80</code>.', cmd: 'EXS1291 DCT MARCU A80', ok: () => { const a = A('EXS1291'); return !a || a.state === 'DIVERTING'; }, wait: () => { const a = A('EXS1291'); return !!a && !a.diverting; } },
    { h: 'And the second one', p: 'TAP1691 asks too. Approve it the same way with <b>Approve diversion</b> or <code>TAP1691 DCT MARCU A80</code>, and keep the two 1,000 ft apart as they climb out.', cmd: 'TAP1691 DCT MARCU A80', ok: () => { const a = A('TAP1691'); return !a || a.state === 'DIVERTING'; }, wait: () => { const a = A('TAP1691'); return !!a && !a.diverting; } }
  ]
});
const coach = { ex: null, i: 0, hidden: false };
const stepCs = s => s && s.cmd ? [].concat(s.cmd)[0].split(' ')[0] : null;
const canDo = s => !!(s && s.cmd && A(stepCs(s))) && !(s.wait && s.wait());
function coachSig(){ const L = COACH[coach.ex], s = L && L[coach.i]; return coach.ex + coach.i + (canDo(s) ? '+' : '-'); }
function coachStart(ex){ for (const k in seen) delete seen[k]; coach.ex = ex; coach.i = 0; coach.hidden = false; coachCheck(); }
function coachCheck(){
  if (!coach.ex) { $('coach').hidden = true; return; }
  const L = COACH[coach.ex]; const before = coach.i;
  while (coach.i < L.length && L[coach.i].ok()) coach.i++;
  if (coach.i !== before || $('coach').dataset.sig !== coachSig()) renderCoach();
}
function renderCoach(){
  const el = $('coach'), L = COACH[coach.ex], n = L.length, done = coach.i >= n, s = L[Math.min(coach.i, n-1)];
  el.dataset.sig = coachSig(); el.hidden = coach.hidden || curRoute !== 'sim';
  const bars = L.map((_, j) => `<i class="${j < coach.i ? 'done' : j === coach.i ? 'cur' : ''}"></i>`).join('');
  if (done) careerExercise(coach.ex);
  // the tutorial runs the five Bristol exercises one after the other
  const ti = TUT.indexOf(coach.ex), tutOn = localStorage.getItem('cw-tut') && ti >= 0;
  const tutBtn = done && tutOn ? (ti < TUT.length - 1 ? `<button class="btn primary" data-c="tutnext">Next: ${esc(EXERCISES[TUT[ti+1]].name)}</button>` : `<button class="btn primary" data-c="tutend">Finish the tutorial</button>`) : '';
  el.innerHTML = done
    ? `<div class="lbl">${esc(EXERCISES[coach.ex].name)} · complete</div><h4>Well controlled.</h4><div class="steps">${bars}</div><p>Score <b>${S.score.pts}</b> points, ${S.score.incidents} incidents. Try the next exercise, or open a full session with real traffic.</p><div class="row">${tutBtn}<a class="btn${tutBtn ? '' : ' primary'}" href="#training" data-hash="${({ LPMA: 'm-exercises', EGLC: 'c-exercises', LOWI: 'i-exercises', KJFK: 'k-exercises', EGKK: 'g-exercises', LEMD: 'md-exercises', EGCC: 'mc-exercises', EGLL: 'hl-exercises', EGGD: 'bd-exercises' })[APT.icao] || 't-exercises'}">Next exercise</a><button class="btn" data-c="session">Full session</button><button class="btn" data-c="hide">Close</button></div>`
    : `<div class="lbl">${esc(EXERCISES[coach.ex].name)} · step ${coach.i + 1} of ${n}</div><h4>${s.h}</h4><div class="steps">${bars}</div><p>${s.p}</p><div class="row">${canDo(s) ? `<button class="btn" data-c="do">Do it for me</button>` : ''}${s.road ? `<button class="btn" data-c="road">Press it for me</button>` : ''}<button class="btn" data-c="hide">Hide</button></div>`;
  el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => {
    const c = b.dataset.c;
    if (c === 'do') runCoachCmd(s.cmd);
    if (c === 'road') toggleXing();
    if (c === 'hide') { coach.hidden = true; el.hidden = true; }
    if (c === 'tutnext') { const nx = TUT[TUT.indexOf(coach.ex) + 1]; try { localStorage.setItem('cw-tut', nx); } catch (_) {} startExercise(nx); return; }
    if (c === 'tutend') { try { localStorage.removeItem('cw-tut'); localStorage.setItem('cw-tut-done', '1'); } catch (_) {} coach.ex = null; el.hidden = true; location.hash = 'airports'; return; }
    if (c === 'session') { coach.ex = null; el.hidden = true; $('trafficSel').value = 'real'; S.running = false; resetSession(); openSetup(); }
    coachCheck();
  });
}
// a step may need several transmissions, each with its own read-back
function runCoachCmd(c){ for (const t of [].concat(c)) command(t); }
S.listeners.push(ev => { if (ev === 'start') { const m = S.mode; if (COACH[m]) coachStart(m); else { coach.ex = null; $('coach').hidden = true; } } else if (coach.ex) coachCheck(); });

function startExercise(ex){
  if (!EXERCISES[ex]) { const ic = Object.keys(ENDORSE).find(k => ENDORSE[k].ex.includes(ex)); if (ic && ic !== APT.icao) goAirport(SITE[ic] + '#ex/' + ex, ic); return; }
  $('trafficSel').value = ex; $('wxPaste').value = '';
  S.running = false; resetSession();
  location.hash = 'sim'; go('sim');
  requestAnimationFrame(() => { resize(); start(); });
}
document.querySelectorAll('[data-ex]').forEach(b => b.onclick = () => startExercise(b.dataset.ex));
document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[data-hash]'); if (a) { e.preventDefault(); location.hash = a.dataset.hash; } });

// ── this page's airport: labels, links and the exercise list ──
function airportChrome(){
  const lower = APT.icao.toLowerCase();
  const chip = $('apChip'); chip.href = '#' + lower; chip.title = `${APT.name} airport briefing`; chip.innerHTML = `<b>${APT.icao}</b><span>${esc(APT.name)}</span>`;
  $('fidsTitle').textContent = `${APT.name} · flight information`;
  document.querySelectorAll('[data-icao]').forEach(e => e.textContent = APT.icao);
  $('awcLink').href = `https://aviationweather.gov/data/metar/?id=${APT.icao}&hours=0`;
  $('wxPaste').placeholder = WX_PRESETS[APT.defWx].metar;
  if (APT.icao === 'LPMA') $('cmd').placeholder = 'Command, e.g. TAP1681 A30 APP · EZY8712 TAXI C · / to focus, Tab cycles flights';
  if (APT.site && APT.site.cmdHint) $('cmd').placeholder = APT.site.cmdHint;
  $('exGroup').innerHTML = Object.entries(EXERCISES).map(([k, e], i) => `<option value="${k}">Exercise ${i + 1} · ${esc(e.name.replace(/^.*?·\s*/, ''))}</option>`).join('');
  const others = LIVE_APS.filter(k => k !== APT.icao);
  $('setupAp').innerHTML = `<span class="lbl">Airport</span><b>${esc(APT.name)} · ${APT.icao}</b><span class="apsw">${others.map(k => `<a href="${SITE[k]}#sim" aria-label="Switch to ${ENDORSE[k].name}">${ENDORSE[k].name}</a>`).join('')}</span>`;
  // on another airport's page, site links go to the host page; on the host, another airport's position and Live now
  // buttons open its own simulator, and its "Academy" buttons open its endorsement
  document.querySelectorAll('a[href^="#"]').forEach(a => {
    const h = a.getAttribute('href').slice(1), o = otherPage(h); if (o) { a.href = o; return; }
    const ic = IS_HOST && blockAp(a); if (!ic || ic === APT.icao) return;
    if (h === 'sim') a.href = SITE[ic] + (a.hasAttribute('data-live') ? '#live' : '#sim');
    else if (h === 'training' && firstSec(ic)) a.href = '#' + firstSec(ic).id;
  });
}
airportChrome();
// ── boot ──
renderAirports(); renderScenarios(); setEndorse(endorse); buildTurbTable();
fromHash();
resize(); setView('app'); renderAtis(); renderSel(); renderStrips(true); renderScore();
if (!EMBED) { requestAnimationFrame(frame); requestAnimationFrame(heroFrame); }

// full-screen position: Launch takes the browser full screen (where the frame allows it) and the site bar hides on #sim
function canFull(){ return !!(document.documentElement.requestFullscreen && document.fullscreenEnabled); }
function enterFull(){ if (canFull() && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); }
function exitFull(){ if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {}); }
document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href="#sim"]'); if (a) enterFull(); });
$('tgExit').onclick = () => { simLeaving = true; exitFull(); location.hash = '#' + HOME_RT; setTimeout(() => { simLeaving = false; }, 1500); };
$('tgFull').onclick = () => document.fullscreenElement ? exitFull() : enterFull();
function syncFull(){ const b = $('tgFull'); b.hidden = !canFull(); b.textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen'; b.classList.toggle('on', !!document.fullscreenElement); }
document.addEventListener('fullscreenchange', () => { syncFull(); if (curRoute === 'sim') resize(); });
syncFull();

// "Live now" links open the simulator set up for a Real world session
document.querySelectorAll('[data-live]').forEach(a => a.addEventListener('click', () => {
  if (a.getAttribute('href') !== '#sim') return;
  const sel = $('trafficSel'); if (S.running) return;
  sel.value = 'live'; sel.dispatchEvent(new Event('change'));
}));
// saved stints are gone: clear any left on this device by older versions
try { for (const k of Object.keys(localStorage)) if (k.startsWith('cw-stint-')) localStorage.removeItem(k); } catch (_) {}
