// ═════════════════════════ radio realism ═════════════════════════
// The written ATIS broadcast. The only sounds are voices: instructions, readbacks and this broadcast when asked for.

// ── written ATIS ──
const cloudWords = c => { const m = /^(FEW|SCT|BKN|OVC)(\d{3})(CB|TCU)?/.exec(c); if (!m) return c; return `${{ FEW: 'few', SCT: 'scattered', BKN: 'broken', OVC: 'overcast' }[m[1]]} ${(+m[2]*100).toLocaleString('en-GB')} feet${m[3] === 'CB' ? ' cumulonimbus' : m[3] === 'TCU' ? ' towering cumulus' : ''}`; };
function atisText(){
  const w = S.wx, L = phonetic(S.atis), E = S.emg;
  const wind = w.vrb ? `variable ${w.spd} knots` : `${hdg3(w.dir)} degrees ${w.spd} knots${w.gust ? ' gusting ' + w.gust + ' knots' : ''}`;
  const vis = w.vis >= 9999 ? '10 kilometres or more' : w.vis >= 5000 ? `${Math.round(w.vis/1000)} kilometres` : `${w.vis} metres`;
  const cloud = w.raw.includes('CAVOK') ? 'CAVOK' : w.clouds.length ? 'cloud ' + w.clouds.map(cloudWords).join(', ') : 'no significant cloud';
  if (APT.atisLines) return APT.atisLines({ w, L, E, wind, vis, cloud: cloud[0].toUpperCase() + cloud.slice(1) });
  const out = [
    `This is ${APT.name} information ${L}, time ${zt(S.t).slice(0,5).replace(':', '')}.`,
    `Runway in use ${S.rwy}. Expect surveillance radar approach runway ${S.rwy}, terminating at Point ${FINAL[S.rwy].name}.`,
    `Surface wind ${wind}. Visibility ${vis}. ${cloud[0].toUpperCase() + cloud.slice(1)}.`,
    `Temperature ${w.temp}, dew point ${w.dew}. QNH ${w.qnh} hectopascals. Transition level flight level 70.`
  ];
  if (turbExcess(w) > 0) out.push(`Warning: surface wind exceeds the Special Procedures turbulence limit. Expect moderate to severe turbulence and windshear on final${S.rwy === '09' ? ' in the lee of the Rock' : ''}.`);
  if (E && E.ws) out.push(`Windshear reported on final runway ${E.ws.rw} at ${zt(E.ws.t).slice(0,5).replace(':', '')}, ${E.ws.text}.`);
  if (E && E.rwyBlock) out.push(`Runway ${blockRw()} closed: ${E.rwyBlock.why}. ${parallelEnd(blockRw()) ? `Arrivals expect runway ${parallelEnd(blockRw())}.` : 'Expect delays.'}`);
  if (!sraMinsOk(w)) out.push('Weather below SRA minima.');
  out.push('Winston Churchill Avenue is closed to traffic for all runway movements.');
  out.push('Departures: release from Sevilla or Casablanca is required before take-off.');
  out.push(`Acknowledge receipt of information ${L} and advise aircraft type on first contact.`);
  return out;
}
const atisPop = document.createElement('div'); atisPop.className = 'atis-pop'; atisPop.hidden = true; atisPop.setAttribute('role', 'dialog'); atisPop.setAttribute('aria-label', 'ATIS broadcast'); document.body.appendChild(atisPop);
function openAtis(){
  const lines = atisText();
  atisPop.innerHTML = `<div class="atis-card"><div class="row"><span class="lbl">ATIS broadcast · ${APT.atisFreq}</span><span class="atis-letter">${S.atis}</span><span class="grow"></span><button class="pop-x" aria-label="Close">×</button></div>
    <p class="atis-body">${lines.map(esc).join(' ')}</p>
    <div class="row"><button class="btn" data-a="play">Broadcast it</button><button class="btn" data-a="stop">Stop</button><span class="grow"></span><span class="lbl dimmer">${esc(S.wx.raw)}</span></div></div>`;
  atisPop.hidden = false;
  atisPop.querySelector('.pop-x').onclick = closeAtis;
  atisPop.querySelector('[data-a=play]').onclick = () => { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(lines.join(' ').replace(/FL(\d+)|flight level (\d+)/g, (m, a, b) => 'flight level ' + (a || b).split('').map(d => DIG[d]).join(' '))); u.rate = 1.0; const v = typeof voiceFor === 'function' ? voiceFor('atis') : null; if (v) { u.voice = v; u.lang = v.lang; } speechSynthesis.speak(u); } catch(e) {} };
  atisPop.querySelector('[data-a=stop]').onclick = () => { try { speechSynthesis.cancel(); } catch(e) {} };
}
function closeAtis(){ atisPop.hidden = true; try { speechSynthesis.cancel(); } catch(e) {} }
atisPop.addEventListener('click', e => { if (e.target === atisPop) closeAtis(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !atisPop.hidden) closeAtis(); });
