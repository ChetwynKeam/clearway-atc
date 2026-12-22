// ═════════════════════════ voice: spoken commands and accented pilots ═════════════════════════
// Speech in: the browser's speech recogniser hears standard phraseology ("Speedbird four niner two, turn left heading
// two five zero, descend altitude four thousand feet") and turns it into the same commands the command bar takes.
// Speech out: each airline's crews speak with a matching voice, so a Royal Air Maroc crew sounds different from a British one.

// ── accents: preferred voice languages per operator (first available wins; a hash picks among several) ──
const ACCENTS = {
  BAW: ['en-GB', 'en-GB', 'en-IE', 'en-ZA'], EZY: ['en-GB', 'en-IE', 'en-AU', 'en-GB'], RRR: ['en-GB'], EXS: ['en-GB', 'en-IE'],
  TOM: ['en-GB', 'en-AU'], VJT: ['en-US', 'de-DE', 'en-GB'], EJU: ['de-AT', 'de-DE', 'de-CH', 'fr-FR', 'it-IT'],
  RAM: ['fr-FR', 'ar-MA', 'ar-SA', 'fr-CA'], NJE: ['pt-PT', 'pt-BR', 'es-ES'], SWN: ['de-CH', 'de-DE', 'sv-SE'],
  IBE: ['es-ES'], VLG: ['es-ES'], RYR: ['en-IE'], G: ['en-GB']
};
let allVoices = [];
function loadAllVoices(){ try { allVoices = speechSynthesis.getVoices(); } catch(e) { allVoices = []; } }
try { speechSynthesis.addEventListener('voiceschanged', loadAllVoices); loadAllVoices(); } catch(e) {}
const voiceCache = {};
function voiceFor(who){
  if (voiceCache[who] !== undefined) return voiceCache[who];
  if (!allVoices.length) loadAllVoices();
  const langs = who === 'atc' ? ['en-GB'] : ACCENTS[who.slice(0,3)] || ACCENTS[who[0]] || ['en-GB', 'en-US'];
  const h = hash(who), order = [...langs.slice(h % langs.length), ...langs];
  let v = null;
  for (const l of order) {
    const m = allVoices.filter(x => x.lang.replace('_','-').toLowerCase() === l.toLowerCase());
    if (m.length) { v = m[h % m.length]; break; }
    const p = allVoices.filter(x => x.lang.toLowerCase().startsWith(l.slice(0,2).toLowerCase()));
    if (p.length) { v = p[h % p.length]; break; }
  }
  v = v || allVoices.find(x => /^en/i.test(x.lang)) || null;
  if (allVoices.length) voiceCache[who] = v;
  return v;
}
// a voice for another language reads digits and letters in that language ("treinta y seis" for 36), so for those the
// text is written out in English words first: the crew keeps its accent and still speaks English
const EN_DIG = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const digWords = s => s.split('').map(d => EN_DIG[d]).join(' ');
function inEnglish(t){
  return t.replace(/\b(\d{2})([LRC])\b/g, (m, n, s) => digWords(n) + ' ' + { L: 'left', R: 'right', C: 'centre' }[s])
    .replace(/\b(\d{1,2}),?(\d)00\b/g, (m, a, b) => digWords(a) + ' thousand' + (+b ? ' ' + EN_DIG[b] + ' hundred' : ''))
    .replace(/\b(\d)00 (feet|ft)\b/g, (m, a, f) => EN_DIG[a] + ' hundred ' + f)
    .replace(/(\d)\.(\d)/g, '$1 decimal $2')
    .replace(/\d+/g, digWords)
    .replace(/\bQNH\b/g, 'Q N H').replace(/\bILS\b/g, 'I L S').replace(/\bSID\b/g, 'sid');
}
// how a controller or crew says the abbreviations (the speech engine would otherwise read ILS as a word, "Israeli", and METAR
// as "meter"): letters spelled out, or the way the word is said on the radio
const SPOKEN = { ILS: 'I L S', LOC: 'localizer', DME: 'D M E', VOR: 'vor', NDB: 'N D B', RNAV: 'R nav', RNP: 'R N P', GPS: 'G P S', GNSS: 'G N S S',
  QNH: 'Q N H', QFE: 'Q F E', QDM: 'Q D M', ATIS: 'ay tiss', METAR: 'meet ar', SPECI: 'spesh ee', TCAS: 'tee cas', ACAS: 'ay cas', SID: 'sid', STAR: 'star',
  APREQ: 'ap req', CTOT: 'C tot', EAT: 'E A T', ACC: 'A C C', TMA: 'T M A', CTR: 'C T R', MSA: 'M S A', MVA: 'M V A', MEA: 'M E A', VFR: 'V F R', IFR: 'I F R',
  NOTAM: 'notam', UTC: 'zulu', ADS: 'A D S', ATC: 'A T C', ILSS: 'I L S', LVP: 'L V P', RVR: 'R V R', RWY: 'runway', TWR: 'tower', GND: 'ground',
  APP: 'approach', DEP: 'departure', PAN: 'pan pan', MAYDAY: 'mayday', CAVOK: 'cav oh kay', NOSIG: 'no sig', TAF: 'taff', GA: 'G A', APU: 'A P U',
  ATZ: 'A T Z', FIR: 'F I R', AMSL: 'A M S L', AGL: 'A G L', HP: 'H P', IAF: 'I A F', FAF: 'F A F', IAS: 'I A S', MDA: 'M D A', DH: 'D H', RA: 'R A', TA: 'T A',
  TRA: 'T R A', ETA: 'E T A', ETD: 'E T D', ATA: 'A T A', ATD: 'A T D', FMS: 'F M S', GS: 'G S', APV: 'A P V', LPV: 'L P V', SRA: 'S R A', PAR: 'P A R' };
function atcWords(t){
  t = t.replace(/\bCAT ?(III|II|I)\b/g, (m, r) => 'category ' + { I: 'one', II: 'two', III: 'three' }[r])
    .replace(/\bCAT ?([123])\b/g, (m, n) => 'category ' + EN_DIG[n])
    .replace(/\bI L S\b/g, 'ILS').replace(/\bILS\b ?\/ ?\bLOC\b/g, 'I L S')
    .replace(/\b(\d+) ?kt\b/g, '$1 knots').replace(/\b(\d+) ?ft\b/g, '$1 feet').replace(/\b(\d+(?:\.\d+)?) ?NM\b/g, '$1 miles').replace(/\bhPa\b/g, 'hectopascals').replace(/\bkm\b/g, 'kilometres');
  return t.replace(/\b[A-Z]{2,6}\b/g, w => SPOKEN[w] || w);
}
const isEnglishVoice = v => !v || /^en/i.test(v.lang);
// replaces the plain speaker: accent by airline, steadier controller, slight per-crew pitch and pace
let spkQ = 0;
say = function(text, who){
  if (!S.voice) return;
  // you are the controller: your own transmissions stay written in the radio log but are never read aloud,
  // only pilots, tugs and other stations are heard
  if (who === 'atc') return;
  try {
    const u = new SpeechSynthesisUtterance(atcWords(text.replace(/FL(\d+)/g, (m,a) => 'flight level '+a.split('').map(d=>DIG[d]).join(' ')).replace(/\bLINK(\w)\b/g, 'link $1')));
    const v = voiceFor(who); u.text = inEnglish(u.text); if (v) { u.voice = v; u.lang = v.lang; }   // every voice reads the radio digit by digit, "two six left", not "twenty-six L"
    u.rate = who === 'atc' ? 1.1 : 1.05 + (hash(who) % 20)/100; u.pitch = who === 'atc' ? 1 : 0.85 + (hash(who+'p') % 30)/100;
    // the speech keeps up with the radio: at high speed, or on a crowded frequency, lines that would only be heard long after
    // they were said are left written in the log and not spoken
    if (spkQ && !speechSynthesis.speaking && !speechSynthesis.pending) spkQ = 0;   // a cancelled queue that never said so
    if (spkQ >= 3) return;
    spkQ++; const done = () => { spkQ = Math.max(0, spkQ - 1); };
    u.onend = done;
    u.onerror = done;
    speechSynthesis.speak(u);
  } catch(e) {}
};

// ── the recogniser ──
// lang: the accent it listens for. local: on-device recognition (where the browser has it), told the callsigns, fixes and
// terms in use so that it expects them. Both are chosen in the voice trainer (voicelab.js).
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const VSET = { lang: 'en-GB', local: false };
try { const v = JSON.parse(localStorage.getItem('cw-voice-set') || '{}'); if (/^en-[A-Z]{2}$/.test(v.lang)) VSET.lang = v.lang; VSET.local = v.local === true; } catch (_) {}
function vsetSave(){ try { localStorage.setItem('cw-voice-set', JSON.stringify(VSET)); } catch (_) {} }
const srCanBias = () => !!(SR && window.SpeechRecognitionPhrase && typeof SR.available === 'function' && 'phrases' in SR.prototype && 'processLocally' in SR.prototype);
// what is likely to be said now, strongest first: the flights here, their fixes, the airport's frequencies and the standard terms
const SR_TERMS = ['turn left heading', 'turn right heading', 'fly heading', 'climb flight level', 'descend altitude', 'proceed direct', 'cleared ILS approach', 'cleared to land', 'cleared for takeoff', 'line up and wait',
  'hold position', 'holding point', 'taxi to', 'taxi via', 'cross runway', 'pushback approved', 'startup approved', 'continue approach', 'go around', 'contact tower', 'contact radar', 'decimal', 'niner', 'knots', 'vacate', 'flight level', 'QNH', 'squawk'];
function srPhrases(){
  const L = [], add = (p, b) => { p = String(p || '').trim(); if (p && !L.some(x => x[0] === p)) L.push([p, b]); };
  for (const ac of S.acs.filter(vcWork).slice(0, 40)) add(vcSpoken(ac.cs), 5);
  for (const ac of S.acs.filter(vcWork).slice(0, 40)) for (const f of (ac.route || []).slice(0, 6)) if (/^[A-Z]{5}$/.test(f)) add(f[0] + f.slice(1).toLowerCase(), 3);
  for (const c of Object.keys(TEL)) add(TEL[c], 2);
  for (const t of SR_TERMS) add(t, 2);
  return L.slice(0, 180);
}
function srMake(){
  const r = new SR(); r.lang = VSET.lang; r.interimResults = true; r.continuous = true; r.maxAlternatives = 8;
  if (VSET.local && srCanBias()) { try { r.processLocally = true; r.phrases = srPhrases().map(([p, b]) => new window.SpeechRecognitionPhrase(p, b)); } catch (_) { try { r.processLocally = false; r.phrases = []; } catch (_) {} } }
  return r;
}
// Everything the recogniser offers for the whole transmission, likeliest first: each piece comes with several guesses, and
// the right one is often not the first. Android sends each longer version as a new piece, which replaces the one before.
function srGuesses(results){
  const flat = s => s.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim(), segs = [];
  for (const x of Array.from(results)) {
    const alts = [...new Set(Array.from(x).map(a => String(a.transcript || '').trim()).filter(Boolean))]; if (!alts.length) continue;
    const p = segs[segs.length - 1]; if (p && (flat(alts[0]) + ' ').startsWith(flat(p[0]) + ' ') && flat(alts[0]) !== flat(p[0])) segs[segs.length - 1] = alts; else segs.push(alts);
  }
  let out = [['', 0]];
  for (const alts of segs) { const next = []; for (const [t, r] of out) alts.forEach((a, i) => next.push([(t + ' ' + a).trim(), r + i])); next.sort((a, b) => a[1] - b[1]); out = next.slice(0, 24); }
  return segs.length ? out.map(x => x[0]) : [];
}
// ── push-to-talk ──
const ptt = $('tgTalk'), heard = $('heard');
let rec = null, talking = false, held = false, guesses = [], endTimer = 0, stopTimer = 0, heardTimer = 0;
let talkSink = null;   // the voice trainer, while it is open: { live(text), done(guesses) } takes what is said in place of the radio
// what you are saying appears in the command box as it is recognised
const cmdBox = $('cmd');
function liveCmd(t){ if (!cmdBox) return; cmdBox.classList.toggle('listening', !!t); cmdBox.value = t || ''; }
function setHeard(t, cls){ clearTimeout(heardTimer); if (!heard) return; heard.textContent = t; heard.className = 'heard' + (cls ? ' ' + cls : ''); heard.hidden = !t; }
function showTalk(t){ if (talkSink) { talkSink.live(t); return; } setHeard(t); liveCmd(t); }
function micBlocked(msg){
  if (talkSink) talkSink.live(msg);
  sys(msg); ptt.disabled = true; ptt.title = msg; ptt.classList.remove('on');
}
// push-to-talk: listening lasts as long as the button (or T) is held, and a quarter of a second more so the last word isn't
// cut. Letting go always ends it and sends what was heard, even if the recogniser is slow to stop (phones), was still
// starting, or the mic prompt swallowed the release
function finishTalk(r){
  if (r !== rec || !talking) return;
  talking = false; clearTimeout(endTimer); clearTimeout(stopTimer); stopTimer = 0; ptt.classList.remove('on');
  rec = null; try { r.abort(); } catch(_) {}
  if (talkSink) { liveCmd(''); talkSink.done(guesses); } else handleHeard(guesses);
}
function startTalk(){
  held = true;
  if (talking && stopTimer) { clearTimeout(stopTimer); stopTimer = 0; ptt.classList.add('on'); return; }   // pressed again at once: the same transmission
  if (!SR || talking || ptt.disabled) return;
  try { speechSynthesis.cancel(); } catch(_) {}
  const r = rec = srMake();
  guesses = []; talking = true; ptt.classList.add('on'); showTalk('Opening the microphone…'); S.voiceAt = Date.now();
  // words said before the microphone is open are lost, so "Listening" waits for it
  const open = () => { if (r === rec && held && !guesses.length) showTalk('Listening…'); };
  r.onstart = () => { if (!held) { stopTalk(); return; } setTimeout(open, 250); };   // (some browsers never say the audio has started)
  r.onaudiostart = open;
  r.onresult = e => { if (r !== rec) return; guesses = srGuesses(e.results); if (held) showTalk(guesses[0] || 'Listening…'); };
  r.onerror = e => {
    if (r !== rec) return;
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { talking = false; rec = null; clearTimeout(endTimer); clearTimeout(stopTimer); stopTimer = 0; liveCmd(''); setHeard(''); micBlocked('The microphone is blocked here. Spoken commands work when the simulator is opened in its own browser tab with microphone access; typed commands and pilot voices still work.'); }
    else if (VSET.local && (e.error === 'phrases-not-supported' || e.error === 'language-not-supported')) { VSET.local = false; vsetSave(); sys('On-device speech recognition isn’t available for this accent here, so it is off again. Say that once more.', true); }
    else if (e.error !== 'no-speech' && e.error !== 'aborted') sys(`Speech recognition: ${e.error}.`);
  };
  r.onend = () => finishTalk(r);
  try { r.start(); } catch(e) { talking = false; rec = null; ptt.classList.remove('on'); liveCmd(''); setHeard(''); if (talkSink) talkSink.done([]); }
}
function stopTalk(){
  held = false;
  if (!rec || !talking || stopTimer) return;
  const r = rec; ptt.classList.remove('on'); liveCmd('');   // letting go empties the command box, whatever was heard
  stopTimer = setTimeout(() => { try { r.stop(); } catch(_) {} }, 250);
  // the last words arrive just after stop(); if the recogniser hasn't ended by then, end it ourselves
  clearTimeout(endTimer); endTimer = setTimeout(() => finishTalk(r), 1700);
}
// Speedbird 492 for BAW492: how a callsign is written when it is to be read aloud
function vcSpoken(cs){ const p = vcSplitCs(cs), n = p.tel && (TEL[p.tel] || VC_TELX[p.tel]); return n ? n + ' ' + p.suf : cs; }
// what is wrong with a transmission that can't be sent, in words for the player, or '' if it can
function vcWhy(r){
  const ids = L => L.map(vcSpoken).join(' or ');
  if (r.why === 'callsign') return 'no flight here with that callsign: say it again';
  if (r.why === 'clash') return `which one, ${ids(r.near || [])}? Say the full callsign`;
  if (r.why === 'runway') return r.clash ? `runway “${r.clash[0]}” isn’t the one it can have${r.clash[1] ? ` (${r.clash[1]})` : ''}: say it again` : 'the runway wasn’t clear: say it again';
  return '';
}
// what was heard, as one or more transmissions ("… break break …" between them)
function handleHeard(list){
  liveCmd(''); list = [].concat(list || []).map(x => String(x).trim()).filter(Boolean);
  if (!list.length) { setHeard(''); return; }
  S.voiceAt = Date.now();
  const cut = t => t.split(/\bbreak[, ]+break\b[, .]*/i).map(x => x.trim()).filter(Boolean), n = cut(list[0]).length;
  if (n < 2) { heardOne(list); return; }
  const parts = list.map(cut).filter(p => p.length === n); for (let i = 0; i < n; i++) heardOne([...new Set(parts.map(p => p[i]))]);
}
function heardOne(list){
  const r = phraseToCmd(list), text = r.text || list[0], cmd = r.cmd;
  const bad = (msg, long) => { setHeard(`“${text}” · ${msg}`, 'bad'); log('sys', long || `Heard “${text}”: ${msg}.`); heardTimer = setTimeout(() => setHeard(''), 9000); };
  if (r.why === 'disregarded') { setHeard(`“${text}” · disregarded`); heardTimer = setTimeout(() => setHeard(''), 4000); return; }
  // no instruction for a flight in it: a landline phrase ("approve", "declare LVP", "split ground"), said on the radio button
  if (!cmd && typeof llMatch === 'function') for (const t of new Set([list[0], text])) { const l = llMatch(t); if (l && l.did) { llFeedback(`☎ “${t}” → ${l.did}`, 'ok'); log('sys', `Landline: “${t}” → ${l.did}.`); return; } if (l && l.why) { llFeedback(`☎ “${t}” · ${l.why}`, 'bad'); return; } }
  // never sent to another flight: only words with no callsign at all go to the selected one
  const why = vcWhy(r); if (why) { bad(why); return; }
  const target = r.ac ? r.ac.cs : r.id || (S.sel && S.sel.cs), missed = (r.miss || []).length ? `say again ${r.miss.join(' and ')}` : '';
  if (!cmd) { bad(missed || 'not understood', missed ? '' : `Heard “${text}” but found no instruction in it. Say again using standard phraseology.`); return; }
  if (!target) { bad('no callsign', 'Start with the callsign, or select a flight first.'); return; }
  setHeard(`“${text}” → ${target} ${cmd}${missed ? ` · ${missed}` : ''}`, missed ? 'bad' : 'ok');
  S.fromVoice = true; try { command(`${target} ${cmd}`); } finally { S.fromVoice = false; }
  if (missed) log('sys', `Part of that wasn’t understood: ${missed}.`); else vcLearn(r.cs);
  heardTimer = setTimeout(() => setHeard(''), missed ? 9000 : 6000);
}
if (!SR) { ptt.disabled = true; ptt.title = 'This browser has no speech recognition. Chrome, Edge and Safari support spoken commands.'; }
// a long press on a phone must not select text, open the callout menu or scroll: the finger stays on the button until lifted
ptt.addEventListener('pointerdown', e => { e.preventDefault(); try { ptt.setPointerCapture(e.pointerId); } catch(_) {} startTalk(); });
ptt.addEventListener('pointerup', stopTalk); ptt.addEventListener('pointercancel', stopTalk);
ptt.addEventListener('lostpointercapture', stopTalk);
window.addEventListener('blur', stopTalk); document.addEventListener('visibilitychange', () => { if (document.hidden) stopTalk(); });
ptt.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
ptt.addEventListener('contextmenu', e => e.preventDefault());
ptt.addEventListener('selectstart', e => e.preventDefault());
// hold T to talk (when not typing)
document.addEventListener('keydown', e => { if (document.body.dataset.route !== 'sim' || e.repeat) return; if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if (e.key === 't' || e.key === 'T') { e.preventDefault(); startTalk(); } });
document.addEventListener('keyup', e => { if (e.key === 't' || e.key === 'T') stopTalk(); });

// ═════════════════════════ live METAR ═════════════════════════
// Pulls the current LXGB report from the NOAA Aviation Weather Center when the page is allowed to reach it, then refreshes
// every 10 minutes. A new report mid-session is applied like a weather update: new ATIS letter, runway advice.
// Sources in order: metar.txt beside the page (kept current by a scheduled job in the site's repo, so no cross-site
// request is needed), then VATSIM's METAR service, then the Aviation Weather Center.
const LIVE_SRC = ['metar.txt', `https://metar.vatsim.net/${APT.icao}`, `https://aviationweather.gov/api/data/metar?ids=${APT.icao}&format=raw&hours=3`];
const liveBox = $('liveWx'), liveSt = $('liveWxSt');
let liveTimer = null, liveLast = '', liveFailed = false;
function liveStatus(t, cls){ liveSt.hidden = !t; liveSt.textContent = t; liveSt.className = 'fine' + (cls ? ' ' + cls : ''); }
// a second airfield in the same session (Belfast City): its own report, shown beside the main one
const ALT_SRC = APT.icaoAlt ? ['metar-' + APT.icaoAlt.toLowerCase() + '.txt', `https://metar.vatsim.net/${APT.icaoAlt}`, `https://aviationweather.gov/api/data/metar?ids=${APT.icaoAlt}&format=raw&hours=3`] : [];
async function fetchMetar(icao = APT.icao, srcs = LIVE_SRC){
  for (const url of srcs) {
    try {
      const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 8000);
      const r = await fetch(url + (url.includes('?') ? '&' : '?') + '_=' + Date.now(), { signal: ctl.signal, cache: 'no-store' }); clearTimeout(to);
      if (!r.ok) continue;
      const line = (await r.text()).split('\n').map(x => x.trim()).find(x => new RegExp(`^(METAR |SPECI )?${icao} \\d{6}Z`).test(x));
      if (line) return line.replace(/^(METAR|SPECI) /, '').replace(/=$/, '');
    } catch(e) {}
  }
  return null;
}
function applyLiveMetar(raw){
  $('wxPaste').value = raw;
  if (!S.running) return;
  S.wx = parseMetar(raw);
  const cHi = windComp(S.wx, CRS_HI), cLo = windComp(S.wx, CRS_LO), fav = APT.rwyFor ? APT.rwyFor(S.wx).land : cLo.head > cHi.head + 2 ? RW_LO : RW_HI;
  nextAtis(); sys(`Live METAR: ${S.wx.raw}. Information ${phonetic(S.atis)} is now current.`);
  if (fav !== S.rwy) sys(`Wind now favours runway ${fav}.`);
  if (!APT.minsOk(S.wx, S.rwy)) sys(APT.minsLong + (APT.rnp && APT.rnpMinsOk(S.wx, S.rwy) ? ' The RNP approach is still available.' : ''), true);
  renderAtis();
}
async function pollLive(){
  const m = await fetchMetar();
  if (!m) {
    liveStatus('Could not reach the live METAR feed from this page. The claude.ai viewer blocks outside connections; it works when the simulator runs on its own web address. Paste the METAR below meanwhile.', 'bad');
    if (!liveFailed && S.running) sys('Live METAR unavailable here: the page cannot reach the weather feed. Keeping the current weather.', true);
    liveFailed = true; return;
  }
  liveFailed = false;
  if (ALT_SRC.length) fetchMetar(APT.icaoAlt, ALT_SRC).then(a => { if (a) { S.metarC = { raw: a }; if (S.running) renderAtis(); } });
  const z = new Date().toISOString().substr(11,5);
  liveStatus(`Live · ${m} · checked ${z}Z`, 'ok');
  if (m !== liveLast) { liveLast = m; applyLiveMetar(m); }
}
function setLive(on){
  clearInterval(liveTimer); liveTimer = null;
  try { localStorage.setItem('cw-livewx', on ? '1' : ''); } catch(_) {}
  if (!on) { liveStatus(''); return; }
  liveStatus(`Fetching the current ${APT.icao} METAR…`); pollLive(); liveTimer = setInterval(pollLive, 10*60*1000);
}
// the Weather menu's "Live weather" choice and the Live METAR switch are the same setting
const wxMenu = $('wxPreset');
liveBox.onchange = () => {
  setLive(liveBox.checked);
  if (liveBox.checked) { wxMenu.value = 'live'; if (liveLast) $('wxPaste').value = liveLast; }
  else { if (wxMenu.value === 'live') wxMenu.value = APT.defWx; if ($('wxPaste').value.trim() === liveLast) $('wxPaste').value = ''; }
};
wxMenu.addEventListener('change', () => {
  const on = wxMenu.value === 'live';
  if (on !== liveBox.checked) { liveBox.checked = on; liveBox.onchange(); }
});
$('trafficSel').addEventListener('change', () => { if (/^live/.test($('trafficSel').value) && wxMenu.value !== 'live') { wxMenu.value = 'live'; liveBox.checked = true; liveBox.onchange(); } });
try { if (localStorage.getItem('cw-livewx')) { liveBox.checked = true; setLive(true); wxMenu.value = 'live'; } } catch(_) {}
