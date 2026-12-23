// Spoken-command test: how often a transmission ends up as the right command for the right flight, at every airport.
// usage: node tools/voice-test.cjs [--root] [--show n] [--set dev|held|all] [--ap egll]   (server on :8765 as for glitch-test.cjs)
//   tools/voice/corpus.json: 660 transmissions, each with what two speech recognisers wrote for it when it was spoken by
//   synthetic British voices with radio noise ("heard"), the flights on frequency, and the command it should give.
//   said     the words exactly as spoken       written  the way Chrome tends to write them (digits, 27L, 4,000)
//   heard 1  Whisper base (a fair stand-in)    heard 2  a very small recogniser (a harsh one)
// --root measures the published pages (index.html, egll/index.html...) instead of dist/, for a before and after.
// WRONG counts are the ones that matter most: an instruction given that was not the one said. The rest are asked again.
// tools/voice/phrases.json: written-out phrases with their commands, all of which must pass (exit code 1 otherwise).
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const A = process.argv.slice(2), opt = k => { const i = A.indexOf('--' + k); return i < 0 ? null : A[i+1]; };
const root = A.includes('--root'), show = +opt('show') || 0, set = opt('set') || 'all', only = opt('ap');
const C = JSON.parse(fs.readFileSync(path.join(__dirname, 'voice/corpus.json'))), pf = path.join(__dirname, 'voice/phrases.json'), PH = JSON.parse(fs.readFileSync(pf)), H = PH.phrases;
const num = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, niner: 9 };
const written = s => s.replace(/\b((?:(?:zero|one|two|three|four|five|six|seven|eight|niner)\b ?)+)/g, m => m.trim().split(' ').map(w => num[w]).join('') + (/ $/.test(m) ? ' ' : ''))
  .replace(/(\d+) thousand (\d) hundred/g, (m, a, b) => `${a},${b}00`).replace(/(\d+) thousand/g, '$1,000').replace(/ decimal /g, '.').replace(/(\d\d) (left|right) ?/g, (m, n, d) => n + d[0].toUpperCase() + ' ');
const keys = ['said', 'written', 'heard 1', 'heard 2'], tot = Object.fromEntries(keys.map(k => [k, { ok: 0, wrong: 0, none: 0 }])), bad = [], fails = [];
(async () => {
  const b = await chromium.launch(), aps = [...new Set([...C.cases.map(c => c.ap), ...H.map(h => h.ap)])].filter(a => !only || a === only);
  const one = async ap => {
    const p = await b.newPage(); await p.route(/openstreetmap|googleapis|gstatic/, r => r.abort());
    await p.goto(`http://localhost:8765/${root ? '' : 'dist/'}${ap === 'lxgb' ? '' : ap + '/'}index.html#wx/fair`, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__phrase);   // (without #wx a page other than Gibraltar's goes to the home page)
    if (await p.evaluate(() => APT.icao.toLowerCase()) !== ap) throw new Error('not on the page of ' + ap);
    const cases = C.cases.filter(c => c.ap === ap && (set === 'all' || (c.id % 2 === 0) === (set === 'dev'))).map(c => ({ ...c, v: [c.said, written(c.said), ...c.heard] }));
    const r = await p.evaluate(({ cases, acs, hand }) => {
      const run = (t, L, sel) => { S.acs = L.map(a => ({ route: [], ...a })); S.sel = S.acs.find(a => a.cs === sel) || null; try { const r = __phrase(t); return { cs: r.why && r.why !== 'callsign' ? null : r.ac ? r.ac.cs : r.id || null, cmd: r.why ? '' : r.cmd, why: r.why || '', miss: r.miss || [] }; } catch (e) { return { cs: null, cmd: 'ERROR ' + e.message, why: '', miss: [] }; } };
      // some other flight is always selected, as in play: it must not get what was meant for another
      return { c: cases.map(c => c.v.map(t => ({ t, ...run(t, acs, acs.find(a => a.cs !== c.cs).cs) }))), h: hand.map(h => run(h.say, h.acs || acs, h.sel)) };
    }, { cases, acs: C.air[ap], hand: H.filter(h => h.ap === ap).map(h => ({ ...h, acs: PH.air[ap] })) });
    const norm = c => c.replace(/~\d+/g, '').replace(/\b([HLR])0+(?=\d)/g, '$1').replace(/\bA(\d+)000\b/g, (m, n) => 'A' + n + '0').replace(/\bA(\d+)00\b/g, 'A$1').replace(/(\.\d*?)0+\b/g, '$1').replace(/\bA0+/g, 'A');
    cases.forEach((c, i) => r.c[i].forEach((x, k) => { const ok = x.cs === c.cs && norm(x.cmd) === norm(c.want), T = tot[keys[k]];
      // an instruction for the wrong flight, or for the right one but not the one said, is wrong; with none it is asked again
      const wrong = !ok && x.cmd && !(x.why) ? (x.cs === c.cs && norm(c.want).split(' ').join(' ').includes(norm(x.cmd)) ? 'part' : 'wrong') : null;
      if (ok) T.ok++; else if (wrong === 'wrong') T.wrong++; else T.none++;
      if (!ok) bad.push({ k: keys[k], id: c.id, ap, w: wrong || 'none', want: c.cs + ' ' + c.want, got: `${x.cs} ${x.cmd} ${x.why} ${x.miss.join('; ')}`, said: c.said, t: x.t }); }));
    H.filter(h => h.ap === ap).forEach((h, i) => { const x = r.h[i], cs = x.cs || (x.why ? null : h.sel) || null; if ((h.cs !== undefined && cs !== h.cs) || norm(x.cmd) !== norm(h.want)) fails.push(`${ap} “${h.say}” → ${cs} ${x.cmd || '(nothing)'} ${x.why} ${x.miss.join('; ')}, wanted ${h.cs ?? ''} ${h.want || '(nothing)'}`); });
    await p.close();
  };
  const q = aps.slice(); await Promise.all([0, 1, 2].map(async () => { while (q.length) await one(q.shift()); })); await b.close();
  console.log(`${root ? 'published pages' : 'dist'}, ${set === 'all' ? 'all cases' : set === 'dev' ? 'the half used for tuning' : 'the held-out half'}`);
  for (const k of keys) { const T = tot[k], n = T.ok + T.wrong + T.none; console.log(`  ${k.padEnd(8)} right ${(T.ok/n*100).toFixed(1).padStart(5)}%   WRONG ${(T.wrong/n*100).toFixed(1).padStart(5)}%   asked again or part ${(T.none/n*100).toFixed(1).padStart(5)}%   (${n})`); }
  const want = opt('key'); for (const x of bad.filter(x => !want || x.k === want).slice(0, show)) console.log(`[${x.k} ${x.w} #${x.id} ${x.ap}] ${x.said}\n     heard: ${x.t}\n     want: ${x.want}\n     got:  ${x.got}`);
  if (H.length && !root) { console.log(`  phrases  ${H.length - fails.length} of ${H.length} pass`); fails.forEach(f => console.log('    FAIL ' + f)); if (fails.length) process.exitCode = 1; }
})();
