// ═════════════════════════ voice trainer ═════════════════════════
// Menu → Voice training. Two things to do with the same button (or T):
//   Practise   an instruction for one of the flights here is shown; say it, and see what was made of it. Nothing is sent.
//   Teach      say an airline, a fix or a word; if the recogniser writes something else for it in your voice, that is
//              remembered (on this device, localStorage cw-voice) and understood from then on.
// Also the accent the recogniser listens for, and on-device recognition where the browser has it.
const VT = { open: false, tab: 'practise', want: null, line: '', item: null, right: 0, said: 0, was: false };
const VT_LANGS = [['en-GB', 'British'], ['en-US', 'American'], ['en-AU', 'Australian'], ['en-NZ', 'New Zealand'], ['en-IE', 'Irish'], ['en-IN', 'Indian'], ['en-ZA', 'South African'], ['en-CA', 'Canadian']];
const VT_WORDS = ['niner', 'decimal', 'climb', 'descend', 'maintain', 'heading', 'altitude', 'knots', 'vacate', 'taxi', 'squawk', 'pushback', 'alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf', 'hotel', 'india', 'juliett', 'kilo', 'lima', 'mike', 'november', 'oscar', 'papa', 'quebec', 'romeo', 'sierra', 'tango', 'uniform', 'victor', 'whiskey', 'xray', 'yankee', 'zulu'];
const vtPick = L => L[Math.floor(Math.random()*L.length)], vtCap = s => s[0].toUpperCase() + s.slice(1).toLowerCase();

// ── practise ──
// an instruction that suits a flight here, checked by reading it with the same code that reads what you say
function vtLine(){
  const L = S.acs.filter(vcWork); if (!L.length) return null;
  const hdg = () => String((1 + Math.floor(Math.random()*72))*5).padStart(3, '0');
  for (let n = 0; n < 60; n++) {
    const ac = vtPick(L), fixes = (ac.route || []).filter(f => /^[A-Z]{5}$/.test(f) && WP[f]), T = [];
    if (ac.airborne) {
      T.push(`turn left heading ${hdg()}`, `turn right heading ${hdg()}`, `fly heading ${hdg()}`);
      if (ac.kind === 'ARR') T.push(`descend altitude ${2 + Math.floor(Math.random()*4)},000 feet`, `reduce speed ${vtPick([160, 180, 200, 210, 220])} knots`, 'continue approach'); else T.push(`climb flight level ${vtPick([80, 90, 100, 110, 120, 130, 150])}`);
      for (const f of fixes) T.push(`proceed direct ${vtCap(f)}`);
      T.push('contact tower', `turn right heading ${hdg()}, ${ac.kind === 'ARR' ? 'descend altitude 3,000 feet' : 'climb flight level 120'}`);
    } else if (ac.kind === 'DEP') T.push('hold position', 'line up and wait', `runway ${S.rwy}, cleared for takeoff`, 'continue taxi', 'startup and pushback approved');
    else T.push('hold position', 'continue taxi', 'contact ground');
    const line = `${vcSpoken(ac.cs)}, ${vtPick(T)}`, r = phraseToCmd(line);
    if (r.ac === ac && r.cmd && !r.why && !r.miss.length && !/^HO$/.test(r.cmd) && line !== VT.line) return { line, cs: ac.cs, cmd: r.cmd };
  }
  return null;
}
// ── teach ──
function vtItems(){
  const here = [...new Set(S.acs.map(a => vcSplitCs(a.cs).tel).filter(Boolean))], all = [...here, ...Object.keys(TEL).filter(c => !here.includes(c))];
  const names = new Set(), air = all.filter(c => { const n = TEL[c] || VC_TELX[c]; if (!n || names.has(n)) return false; names.add(n); return true; })
    .map(c => { const n = TEL[c] || VC_TELX[c]; return { k: 'tel', id: c, name: n, say: `${n} one two three` }; });
  const fx = [...new Set(S.acs.flatMap(a => a.route || []))].filter(f => /^[A-Z]{5}$/.test(f) && WP[f]).sort().map(f => ({ k: 'fix', id: f, name: f, say: `proceed direct ${vtCap(f)}` }));
  return { air, fx, words: VT_WORDS.map(w => ({ k: 'word', id: w, name: w, say: w })) };
}
function vtKnown(it){ return it.k === 'tel' ? !!(VC_USER.tel[it.id] || []).length : it.k === 'fix' ? !!(VC_USER.word['fix:' + it.id] || []).length : Object.keys(VC_USER.word).some(k => VC_USER.word[k] === it.id); }
// { ok } it was understood as it is, { learnt: words } it is now, or { no: why }
function vtTeach(it, list){
  const got = [];
  for (const g of list) {
    let t = vcTokens(g);
    if (it.k === 'tel') { while (t.length && (vcNum(t[t.length-1]) || /^(to|for|one|won|two|too|three|tree|free|and)$/.test(t[t.length-1]))) t.pop(); }
    else if (it.k === 'fix') { const d = Math.max(t.lastIndexOf('direct'), t.lastIndexOf('directed'), t.lastIndexOf('directly')); if (d < 0) continue; t = t.slice(d + 1); if (t[0] === 'to') t.shift(); }
    if (t.length) got.push(t);
  }
  if (!got.length) return { no: it.k === 'word' ? 'Nothing was heard.' : `Say all of it: “${it.say}”.` };
  const f = got[0].join('');
  if (it.k === 'word') {
    if (got.some(t => t.length === 1 && (t[0] === it.id || (PHONW[it.id] && PHONW[t[0]] === PHONW[it.id])))) return { ok: true };
    const w = got.find(t => t.length === 1 && !vcNum(t[0]) && !VC_VOCAB.has(t[0]) && t[0].length > 2);
    if (!w) return { no: `Heard “${got[0].join(' ')}”, which already means something else, so it can’t be learnt. Try again, a little slower.` };
    if (vcFix([w[0]])[0] === it.id) return { ok: true };
    VC_USER.word[w[0]] = it.id; vcSave(); return { learnt: w[0] };
  }
  if (it.k === 'fix') {
    if (got.some(t => { const r = vcFixName(t, 0, null); return r && r.id === it.id; })) return { ok: true };
    if (got[0].length > 3 || f.length < 3 || got[0].some(w => VC_START.has(w)) || got[0].every(vcNum)) return { no: `Heard “${got[0].join(' ')}”: not close enough to learn. Try again.` };
    if (Object.keys(WP).some(w => w !== it.id && w.length > 3 && vcLike(f, w.toLowerCase()) > 0.85)) return { no: `Heard “${got[0].join(' ')}”, which is too close to another fix. Try again.` };
    const L = VC_USER.word['fix:' + it.id] ||= []; L.push(f); if (L.length > 6) L.shift(); vcSave(); return { learnt: got[0].join(' ') };
  }
  const mine = [...vcNames(it.id), ...(VC_USER.tel[it.id] || [])];
  if (got.some(t => mine.some(n => vcLike(t.join(''), n) >= 0.8))) return { ok: true };
  if (got[0].length > 4 || f.length < 3 || got[0].some(w => VC_START.has(w)) || got[0].every(vcNum)) return { no: `Heard “${got[0].join(' ')}”: not close enough to learn. Try again.` };
  const other = Object.keys(TEL).find(c => TEL[c] !== TEL[it.id] && vcNames(c).some(n => vcLike(f, n) > 0.75));
  if (other) return { no: `Heard “${got[0].join(' ')}”, which sounds like ${TEL[other]}. Try again.` };
  const L = VC_USER.tel[it.id] ||= []; L.push(f); if (L.length > 8) L.shift(); vcSave(); return { learnt: got[0].join(' ') };
}

// ── the window ──
function vtOpen(){
  if (VT.open) return; VT.open = true; VT.right = VT.said = 0; VT.want = null; VT.item = null;
  const live = (typeof SHIFT !== 'undefined' && SHIFT && SHIFT.live) || (typeof MP !== 'undefined' && MP.role), was = S.paused; if (!live) S.paused = true;
  const box = document.createElement('div'); box.className = 'debrief'; box.id = 'voicelab';
  box.innerHTML = `<div class="db-card vt-card" role="dialog" aria-modal="true" aria-label="Voice training"><div class="db-hd"><b>Voice training</b><span class="db-sum">${live ? 'The traffic keeps running' : 'The traffic is paused'}. Nothing you say here is sent.</span><span class="grow"></span><button type="button" class="db-x" aria-label="Close">✕</button></div>
    <div class="vt-body"><div class="vt-tabs" role="group" aria-label="What to do"><button type="button" data-vt="practise">Practise</button><button type="button" data-vt="teach">Teach it your voice</button></div>
      <div class="vt-list"></div>
      <div class="vt-say"><span class="lbl"></span><p class="vt-line"></p><p class="vt-res" aria-live="polite"></p></div>
      <div class="vt-ctl"><button type="button" class="btn vt-talk">Hold to talk</button><button type="button" class="btn ghost vt-next">Next</button></div>
      <div class="vt-set"><label>Your accent <select class="vt-lang">${VT_LANGS.map(([c, n]) => `<option value="${c}"${c === VSET.lang ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
        ${srCanBias() ? `<label><input type="checkbox" class="vt-local"${VSET.local ? ' checked' : ''}> <span>Recognise on this device, expecting the callsigns and fixes in use (experimental)</span></label>` : ''}
        <button type="button" class="btn ghost vt-reset">Forget what it has learnt</button></div></div></div>`;
  document.body.appendChild(box);
  const q = s => box.querySelector(s), res = (t, c) => { const e = q('.vt-res'); e.textContent = t || ''; e.className = 'vt-res' + (c ? ' ' + c : ''); };
  const show = () => {
    for (const b of box.querySelectorAll('[data-vt]')) { b.classList.toggle('on', b.dataset.vt === VT.tab); b.setAttribute('aria-pressed', String(b.dataset.vt === VT.tab)); }
    const teach = VT.tab === 'teach', L = q('.vt-list'); L.hidden = !teach; q('.vt-next').hidden = teach;
    q('.vt-say .lbl').textContent = teach ? (VT.item ? 'Say' : 'Pick a name or word that keeps being misheard') : 'Say';
    if (teach) {
      const I = vtItems(), at = L.scrollTop, chip = it => `<button type="button" class="tc-chip${VT.item && VT.item.k === it.k && VT.item.id === it.id ? ' on' : ''}" data-k="${it.k}" data-id="${esc(it.id)}">${esc(it.name)}${vtKnown(it) ? ' ✓' : ''}</button>`;
      L.innerHTML = [['Airlines', I.air], ['Fixes on these routes', I.fx], ['Words and letters', I.words]].filter(x => x[1].length).map(([h, x]) => `<span class="lbl">${h}</span><div>${x.map(chip).join('')}</div>`).join(''); L.scrollTop = at;
      q('.vt-line').textContent = VT.item ? `“${VT.item.say}”` : '';
    } else q('.vt-line').textContent = VT.want ? `“${VT.want.line}”` : 'No flights on your frequency yet. Start the session, then come back to practise.';
    q('.vt-talk').disabled = !SR || ptt.disabled || (teach ? !VT.item : !VT.want);
  };
  const next = () => { VT.want = vtLine(); VT.line = VT.want ? VT.want.line : ''; res(''); show(); };
  talkSink = { live: t => res(t), done: list => {
    list = list.filter(Boolean); if (!list.length) { res('Nothing was heard. Hold the button until you have finished.', 'bad'); return; }
    if (VT.tab === 'teach') { if (!VT.item) { res(''); return; } const r = vtTeach(VT.item, list); res(r.ok ? `“${list[0]}”: understood, nothing to learn.` : r.learnt ? `Learnt: when it hears “${r.learnt}” it will take it as ${VT.item.name}.` : r.no, r.no ? 'bad' : 'ok'); show(); return; }
    if (!VT.want) return; const r = phraseToCmd(list), cs = r.ac && r.ac.cs, ok = cs === VT.want.cs && r.cmd === VT.want.cmd && !r.why; VT.said++; if (ok) { VT.right++; vcLearn(r.cs); }
    const why = vcWhy(r) || (r.miss && r.miss.length ? `not made out: ${r.miss.join(' and ')}` : cs !== VT.want.cs ? (cs ? `taken as ${vcSpoken(cs)}` : 'no callsign made out') : r.cmd ? `taken as ${r.cmd}` : 'no instruction made out');
    res(ok ? `Heard “${r.text}”. Right: ${cs} ${r.cmd} · ${VT.right} of ${VT.said}` : `Heard “${r.text}” · ${why} · ${VT.right} of ${VT.said}`, ok ? 'ok' : 'bad'); } };
  const close = () => { held = false; if (rec) { const r = rec; talking = false; rec = null; clearTimeout(endTimer); clearTimeout(stopTimer); stopTimer = 0; try { r.abort(); } catch (_) {} } ptt.classList.remove('on'); talkSink = null; VT.open = false; box.remove(); document.removeEventListener('keydown', onKey); if (!live) S.paused = was; };
  const onKey = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  q('.db-x').onclick = close;
  box.addEventListener('click', e => { const t = e.target.closest('[data-vt]'), c = e.target.closest('.tc-chip');
    if (t) { VT.tab = t.dataset.vt; res(''); show(); } else if (c) { const I = vtItems(); VT.item = [...I.air, ...I.fx, ...I.words].find(x => x.k === c.dataset.k && x.id === c.dataset.id); res(''); show(); } });
  q('.vt-next').onclick = next;
  const b = q('.vt-talk'); b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (_) {} b.classList.add('on'); startTalk(); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => { b.classList.remove('on'); stopTalk(); });
  b.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); b.addEventListener('contextmenu', e => e.preventDefault());
  q('.vt-lang').onchange = e => { VSET.lang = e.target.value; vsetSave(); e.target.blur(); };
  const lc = q('.vt-local'); if (lc) lc.onchange = async () => {
    VSET.local = false; if (!lc.checked) { vsetSave(); return; }
    // the language pack may have to be downloaded first; the browser wants the click for that
    const o = { langs: [VSET.lang], processLocally: true }; let st = 'unavailable'; try { st = await SR.available(o); if (st === 'downloadable' || st === 'downloading') { res('Downloading the speech pack for this accent…'); st = await SR.install(o) ? 'available' : 'unavailable'; } } catch (_) { st = 'unavailable'; }
    VSET.local = st === 'available'; lc.checked = VSET.local; vsetSave(); if (box.isConnected) res(VSET.local ? 'On: speech stays on this device.' : 'This browser has no on-device recognition for this accent.', VSET.local ? 'ok' : 'bad'); };
  q('.vt-reset').onclick = () => { VC_USER.tel = {}; VC_USER.word = {}; VC_USER.n = {}; vcSave(); res('Forgotten.'); show(); };
  if (!SR) res('This browser has no speech recognition. Chrome, Edge and Safari support spoken commands.', 'bad'); else if (ptt.disabled) res(ptt.title, 'bad');
  const keep = q('.vt-res').textContent, kc = q('.vt-res').className; next(); if (keep) { q('.vt-res').textContent = keep; q('.vt-res').className = kc; }
}
{ // in the menu, under Voice
  const mp = $('menuPop'), vb = $('tgVoice');
  if (mp && !$('tgVoiceLab')) { const b = document.createElement('button'); b.type = 'button'; b.id = 'tgVoiceLab'; b.textContent = 'Voice training'; b.title = 'Practise spoken instructions and teach the recogniser your voice'; b.onclick = vtOpen;
    vb && vb.nextSibling ? mp.insertBefore(b, vb.nextSibling) : mp.appendChild(b); }
}
window.__vt = { open: vtOpen, teach: vtTeach, items: vtItems, line: vtLine, VT };
