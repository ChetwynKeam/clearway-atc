// Push-to-talk test: the talk button, T, the landline and the voice trainer, with a stand-in for the browser's recogniser.
// usage: node tools/voice-ptt-test.cjs [shots folder]   (server on :8765 as for glitch-test.cjs)
const { chromium } = require('playwright'), out = process.argv[2];
const mock = () => {
  window.__q = [];   // what the next transmissions are heard as: { r: [[guess, guess...], ...], cum, err }
  window.__made = [];
  window.SpeechRecognition = window.webkitSpeechRecognition = class { constructor(){ __made.push(this); }
    start(){ this.j = __q.shift() || { r: [] }; this.go = setTimeout(() => { this.onstart && this.onstart(); if (this.j.err) { this.onerror({ error: this.j.err }); this.onend && this.onend(); return; } setTimeout(() => this.onaudiostart && this.onaudiostart(), 20); }, 20); }
    stop(){ this.stoppedAt = performance.now(); setTimeout(() => { if (this.dead) return; if (this.j.r.length) this.onresult({ results: this.j.r.map(a => Object.assign(a.map(t => ({ transcript: t, confidence: 0.5 })), { isFinal: true })) }); this.onend && this.onend(); }, 60); }
    abort(){ this.dead = true; } };
};
const T = []; const ok = (n, v, got) => { T.push(!!v); console.log(`${v ? 'ok  ' : 'FAIL'} ${n}${v ? '' : '  got: ' + JSON.stringify(got)}`); };
(async () => {
  const b = await chromium.launch();
  const open = async (o = {}) => { const c = await b.newContext({ viewport: { width: 1280, height: 800 }, ...o }), p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); await p.addInitScript(mock);
    await p.route(/openstreetmap|googleapis|gstatic|vatsim|aviationweather/, r => r.abort()); await p.goto('http://localhost:8765/dist/egll/index.html#wx/fair', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__phrase && window.__vt);
    await p.evaluate(() => { document.body.dataset.route = 'sim'; for (const s of document.querySelectorAll('.page')) s.hidden = s.id !== 'page-sim'; S.running = true; S.paused = true;
      const mk = (cs, kind, x) => ({ route: ['BIG', 'OCK'], cs, kind, state: 'VECTORS', airborne: true, hdg: 180, alt: 8000, hist: [], t: 'A320', perf: { wake: 'M', name: 'A320' }, ...x });
      S.acs = [mk('BAW492', 'ARR'), mk('EZY12AB', 'ARR'), mk('EIN152', 'ARR'), mk('EIN162', 'ARR')]; S.sel = S.acs[1]; window.__sent = []; const real = command; command = s => { __sent.push(s); }; window.__logs = []; const L = log; log = (c, t) => { __logs.push(t); }; });
    return p; };
  const say = async (p, r, o = {}) => { await p.evaluate(j => { __sent.length = 0; __q.push(j); }, { r, ...o }); await p.keyboard.down('t'); await p.waitForTimeout(o.hold ?? 120); const mid = await p.evaluate(() => $('heard').textContent); await p.keyboard.up('t'); await p.waitForTimeout(480);
    return { mid, ...(await p.evaluate(() => ({ sent: __sent.slice(), heard: $('heard').textContent, cls: $('heard').className, cmd: $('cmd').value }))) }; };
  const p = await open(); let r;
  r = await say(p, [['Speedbird 492 turn left heading 250']]); ok('sends it to the flight named', r.sent.join() === 'BAW492 L250', r); ok('says when it is listening', r.mid === 'Listening…', r.mid); ok('command box left empty', r.cmd === '', r.cmd);
  r = await say(p, [['Speed bed for nice to turn left adding to 50', 'Speedbird 492 turn left heading 250']]); ok('uses a later guess', r.sent.join() === 'BAW492 L250', r);
  r = await say(p, [['Speedbird 492', 'speed bird 49'], ['turn lap heading', 'turn left heading 250']]); ok('puts guesses together across pieces', r.sent.join() === 'BAW492 L250', r);
  r = await say(p, [['Speedbird'], ['Speedbird 492'], ['Speedbird 492 turn left heading 250']]); ok('Android: longer versions replace the shorter', r.sent.join() === 'BAW492 L250', r);
  r = await say(p, [['Lufthansa 77 turn left heading 250']]); ok('a flight not here: nothing sent to the selected one', !r.sent.length && /callsign/.test(r.heard) && /bad/.test(r.cls), r);
  r = await say(p, [['Shamrock turn left heading 250']]); ok('an airline with two flights here: asked which', !r.sent.length && /bad/.test(r.cls), r);
  r = await say(p, [['turn left heading 250']]); ok('no callsign: the selected flight', r.sent.join() === 'EZY12AB L250', r);
  r = await say(p, [['Speedbird 492 turn left heading 250 break break Shamrock 152 descend flight level 80']]); ok('break break: two transmissions', r.sent.join('|') === 'BAW492 L250|EIN152 A80', r);
  r = await say(p, [['Speedbird 492 turn left heading 250 disregard']]); ok('disregard', !r.sent.length && /disregarded/.test(r.heard), r);
  r = await say(p, [['the weather is lovely in my garden']]); ok('nonsense: nothing sent', !r.sent.some(x => !/WX$/.test(x)), r);
  r = await say(p, []); ok('silence: nothing sent, nothing left on screen', !r.sent.length && !r.heard, r);
  r = await say(p, [['Speedbird 492 turn left heading 250']], { hold: 5 }); ok('let go before the microphone opened: ended', !(await p.evaluate(() => talking)), r);
  const gap = await p.evaluate(async () => { __q.push({ r: [['Speedbird 492 turn left heading 250']] }); startTalk(); await new Promise(r => setTimeout(r, 80)); const t = performance.now(); stopTalk(); await new Promise(r => setTimeout(r, 420)); return __made.at(-1).stoppedAt - t; }); ok('listens on a moment after release', gap > 200 && gap < 400, gap);
  r = await p.evaluate(async () => { __sent.length = 0; const n = __made.length; __q.push({ r: [['Speedbird 492 turn left heading 250']] }); startTalk(); await new Promise(r => setTimeout(r, 80)); stopTalk(); await new Promise(r => setTimeout(r, 60)); startTalk(); await new Promise(r => setTimeout(r, 400)); const during = __sent.length; stopTalk(); await new Promise(r => setTimeout(r, 450)); return { made: __made.length - n, during, sent: __sent.join() }; }); ok('a bounce on the button is one transmission', r.made === 1 && !r.during && r.sent === 'BAW492 L250', r);
  r = await p.evaluate(async () => { LLN.held = false; let got = null; const f = llMatch; llMatch = t => { got = t; return { did: 'test' }; }; __q.push({ r: [['request release'], ['request release for Speedbird 492']] }); llStart(null); await new Promise(r => setTimeout(r, 80)); llStop(); await new Promise(r => setTimeout(r, 200)); llMatch = f; return got; }); ok('landline gets its words once', r === 'request release for Speedbird 492', r);
  // learning: the number right and the name wrong, twice
  for (let i = 0; i < 2; i++) await say(p, [['gorgonzola 492 turn left heading 250']]); r = await p.evaluate(() => VC_USER.tel); ok('a name misheard twice is learnt', (r.BAW || []).includes('gorgonzola'), r);
  r = await say(p, [['Lufthansa 152 turn left heading 250']]); ok('the right number with another airline’s name: nothing sent', !r.sent.length, r);
  // the trainer
  await p.click('#tgMenu'); await p.click('#tgVoiceLab'); await p.waitForSelector('.vt-card'); r = await p.evaluate(() => __vt.VT.want); ok('practice line for a flight here', r && r.cmd, r);
  if (out) await p.screenshot({ path: out + '/vt-practise.png' });
  const tr = async list => { await p.evaluate(j => { __sent.length = 0; __q.push(j); }, { r: [list] }); const bb = await p.locator('.vt-talk').boundingBox(); await p.mouse.move(bb.x + 20, bb.y + 20); await p.mouse.down(); await p.waitForTimeout(120); await p.mouse.up(); await p.waitForTimeout(480); return p.evaluate(() => ({ t: document.querySelector('.vt-res').textContent, c: document.querySelector('.vt-res').className, sent: __sent.length })); };
  r = await tr([(await p.evaluate(() => __vt.VT.want.line))]); ok('practice said right, nothing sent', /ok/.test(r.c) && !r.sent, r);
  r = await tr(['purple monkey dishwasher']); ok('practice said wrong', /bad/.test(r.c) && !r.sent, r);
  await p.click('[data-vt=teach]'); await p.click('.tc-chip[data-id=EIN]'); r = await tr(['jam rack 1 2 3']); ok('teach an airline', /Learnt|understood/.test(r.t), r);
  r = await tr(['Lufthansa 1 2 3']); ok('will not learn another airline’s name', /bad/.test(r.c), r);
  await p.click('.tc-chip[data-id=EIN]'); r = await tr(['mumble bracket 123']); ok('teach a quite different hearing', /Learnt/.test(r.t), r);
  if (out) await p.screenshot({ path: out + '/vt-teach.png' });
  r = await p.evaluate(() => { const r = phraseToCmd('mumble bracket 152 turn left heading 250'); return r.ac && r.ac.cs + ' ' + r.cmd; }); ok('and it is understood from then on', r === 'EIN152 L250', r);
  await p.click('.tc-chip[data-id=quebec]'); r = await tr(['cubic']); ok('teach a letter', /Learnt|understood/.test(r.t), r); r = await tr(['heading']); ok('will not relearn a command word', /bad/.test(r.c), r);
  await p.click('.vt-reset'); ok('forget', await p.evaluate(() => !Object.keys(VC_USER.tel).length && !Object.keys(VC_USER.word).length)); await p.selectOption('.vt-lang', 'en-AU'); await p.keyboard.press('Escape'); ok('closed', !(await p.$('.vt-card')));
  r = await say(p, [['Speedbird 492 turn left heading 250']]); ok('back on the radio, in the accent chosen', r.sent.join() === 'BAW492 L250' && await p.evaluate(() => __made.at(-1).lang === 'en-AU'), r);
  r = await say(p, [], { err: 'not-allowed' }); ok('microphone blocked: button off', await p.evaluate(() => $('tgTalk').disabled), r); ok('no page errors', !p.errs.length, p.errs);
  const ph = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); await ph.evaluate(() => __vt.open()); await ph.click('[data-vt=teach]'); await ph.click('.tc-chip[data-id=BAW]'); r = await ph.evaluate(() => { const c = document.querySelector('.vt-card'), b = document.querySelector('.vt-talk').getBoundingClientRect(); return { over: document.querySelector('.vt-body').scrollWidth - document.querySelector('.vt-body').clientWidth, b: b.bottom, w: c.offsetWidth }; }); ok('phone: fits, talk button on screen', r.over <= 0 && r.b < 844, r); if (out) await ph.screenshot({ path: out + '/vt-phone.png' }); ok('phone: no page errors', !ph.errs.length, ph.errs);
  await b.close(); console.log(`${T.filter(Boolean).length} of ${T.length} pass`); process.exitCode = T.every(Boolean) ? 0 : 1;
})();
