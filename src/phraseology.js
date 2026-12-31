// ═════════════════════════ phraseology: from what the recogniser heard to a command ═════════════════════════
// The browser's speech recogniser knows everyday English, not radiotelephony: "Channex four lima whiskey, turn left heading
// one three five" comes back as "Shanex 4 Lima whiskey, turn left hitting 1.35". So nothing here trusts its spelling.
//   1. words → tokens: every way a number is written (2:50, 1.35, two fifty, "to five zero") becomes digits
//   2. the callsign is picked from the flights that are really there, by how alike it sounds, never from a free guess;
//      one that fits no flight, or two flights equally well, is refused rather than given to whichever flight is selected
//   3. the rest is read left to right against the phrases a controller uses, with fixes, taxiways, stands and runways
//      matched against this airport's own
//   4. the recogniser's other guesses are read as well, and the one that makes most sense for the flight wins
// tools/voice-test.cjs measures it on spoken test transmissions (tools/voice/corpus.json).

// ── how alike two words sound: 1 the same, 0 nothing in common ──
const VC_CLASS = { b: 'p', p: 'p', d: 't', t: 't', g: 'k', k: 'k', f: 'f', v: 'f', s: 's', z: 's', m: 'n', n: 'n', l: 'l', r: 'l', S: 's', C: 's', j: 's', T: 't' };
const vcVowel = c => 'aeiouy'.includes(c);
const VC_SND = new Map(), VC_LIKE = new Map();
function vcSnd(w){
  let s = VC_SND.get(w); if (s !== undefined) return s;
  s = w.toLowerCase().replace(/[^a-z]/g, '').replace(/^x/, 's').replace(/x/g, 'ks').replace(/ph/g, 'f').replace(/tch|ch/g, 'C').replace(/sch|sh/g, 'S').replace(/th/g, 'T').replace(/ght/g, 't').replace(/gh/g, 'g')
    .replace(/wh/g, 'w').replace(/^kn/, 'n').replace(/^wr/, 'r').replace(/qu/g, 'kw').replace(/ck/g, 'k').replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k').replace(/dg/g, 'j').replace(/q/g, 'k').replace(/(.)\1+/g, '$1').replace(/(?<=..)e$/, '');
  VC_SND.set(w, s); return s;
}
function vcLike(a, b){
  if (a === b) return 1;
  const key = a + '|' + b; let r = VC_LIKE.get(key); if (r !== undefined) return r;
  const x = vcSnd(a), y = vcSnd(b), m = x.length, n = y.length;
  if (!m || !n) r = 0;
  else {
    const gap = c => vcVowel(c) || c === 'h' ? 0.5 : 1;
    let p = [0]; for (let j = 1; j <= n; j++) p[j] = p[j-1] + gap(y[j-1]);
    for (let i = 1; i <= m; i++) {
      const q = [p[0] + gap(x[i-1])];
      for (let j = 1; j <= n; j++) {
        const c = x[i-1], d = y[j-1], sub = c === d ? 0 : vcVowel(c) && vcVowel(d) ? 0.35 : VC_CLASS[c] && VC_CLASS[c] === VC_CLASS[d] ? 0.45 : 1;
        q[j] = Math.min(p[j-1] + sub, p[j] + gap(c), q[j-1] + gap(d));
      }
      p = q;
    }
    r = Math.max(0, 1 - p[n]/Math.max(m, n));
  }
  if (VC_LIKE.size > 60000) VC_LIKE.clear();
  VC_LIKE.set(key, r); return r;
}

// ── numbers and letters ──
const NUMW = { zero: 0, one: 1, two: 2, three: 3, tree: 3, four: 4, fower: 4, five: 5, fife: 5, six: 6, seven: 7, eight: 8, nine: 9, niner: 9, nil: 0 };
const VC_TEEN = { ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const VC_TENS = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
// words that are a digit only where one is expected ("heading to five zero")
const VC_LOOSE = { to: 2, too: 2, for: 4, fore: 4, won: 1, wan: 1, ate: 8, oh: 0, o: 0, free: 3, tri: 3, nein: 9, nina: 9, niners: 9, night: 9, minor: 9, diner: 9, liner: 9, neither: 9, line: 9, sex: 6, sicks: 6, sics: 6, fight: 5, hive: 5, year: 0, hero: 0, xero: 0, ciro: 0, euro: 0, ears: 0, here: 0, hear: 0, ear: 0, yours: 0, zeal: 0, cyril: 0, fours: 4, twos: 2, ones: 1, fives: 5, sevens: 7, eights: 8, nines: 9, threes: 3, zeros: 0, zeroes: 0 };
const PHONW = { alpha: 'A', alfa: 'A', bravo: 'B', charlie: 'C', delta: 'D', echo: 'E', foxtrot: 'F', golf: 'G', hotel: 'H', india: 'I', juliet: 'J', juliett: 'J', kilo: 'K', lima: 'L', mike: 'M', november: 'N', oscar: 'O', papa: 'P', quebec: 'Q', romeo: 'R', sierra: 'S', tango: 'T', uniform: 'U', victor: 'V', whiskey: 'W', whisky: 'W', xray: 'X', yankee: 'Y', zulu: 'Z',
  alphas: 'A', charley: 'C', charlies: 'C', deltas: 'D', eco: 'E', gulf: 'G', golfs: 'G', indian: 'I', juliette: 'J', julia: 'J', julie: 'J', kilos: 'K', killer: 'K', lema: 'L', leema: 'L', lemur: 'L', mic: 'M', mikes: 'M', poppa: 'P', papas: 'P', kebec: 'Q', rome: 'R', ciara: 'S', siera: 'S', cierra: 'S', uniforms: 'U', yankees: 'Y', yanky: 'Y' };
const VC_NATO = { A: 'alpha', B: 'bravo', C: 'charlie', D: 'delta', E: 'echo', F: 'foxtrot', G: 'golf', H: 'hotel', I: 'india', J: 'juliett', K: 'kilo', L: 'lima', M: 'mike', N: 'november', O: 'oscar', P: 'papa', Q: 'quebec', R: 'romeo', S: 'sierra', T: 'tango', U: 'uniform', V: 'victor', W: 'whiskey', X: 'xray', Y: 'yankee', Z: 'zulu' };
const VC_DIG = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'niner'];
const vcNum = t => /^\d+$/.test(t || '');
// the letter a word stands for; loose: also when it only sounds like one ("keelow")
function vcLetter(t, loose){
  if (!t || vcNum(t)) return null;
  if (PHONW[t]) return PHONW[t]; if (/^[a-z]$/.test(t)) return t.toUpperCase();
  if (VC_USER.word[t] && PHONW[VC_USER.word[t]]) return PHONW[VC_USER.word[t]];
  if (!loose || t.length < 3 || VC_VOCAB.has(t)) return null;
  let b = null, bs = 0.71; for (const L in VC_NATO) { const s = vcLike(t, VC_NATO[L]); if (s > bs) { bs = s; b = L; } } return b;
}
const vcLoose = t => vcNum(t) ? t : VC_LOOSE[t] !== undefined ? String(VC_LOOSE[t]) : null;

// ── what the player's own voice comes out as (the voice trainer, and flights recognised by their number): kept on this device ──
const VC_USER = { tel: {}, word: {}, n: {} };
try { const u = JSON.parse(localStorage.getItem('cw-voice') || '{}'); for (const k of ['tel', 'word', 'n']) if (u[k] && typeof u[k] === 'object') VC_USER[k] = u[k]; } catch (e) {}
function vcSave(){ try { localStorage.setItem('cw-voice', JSON.stringify(VC_USER)); } catch (e) {} }

// ── words → tokens ──
function vcTokens(raw){
  let s = ' ' + String(raw).toLowerCase() + ' ';
  s = s.replace(/[’']/g, '').replace(/(\d),(?=\d{3}(?!\d))/g, '$1').replace(/\b(1[1-3]\d)\.(\d{1,3})(?![.\d])/g, '$1 decimal $2')   // 4,000 · 118.5
    .replace(/(\d{3})[:/.](?=\d)/g, '$1 ').replace(/(\d)[:/.](?=\d)/g, '$1').replace(/x[ -]?ray/g, 'xray').replace(/(\d)(st|nd|rd|th)\b/g, '$1')               // 2:50, 8/7, 1.35
    .replace(/[^a-z0-9]+/g, ' ').replace(/(\d)(?=[a-z])/g, '$1 ').replace(/([a-z])(?=\d)/g, '$1 ').replace(/\s+/g, ' ');
  const w = s.trim().split(' ').filter(Boolean), out = [];
  for (let i = 0; i < w.length; i++) {
    const t = w[i], nx = w[i+1];
    if (NUMW[t] !== undefined) out.push(String(NUMW[t]));
    else if (VC_TEEN[t] !== undefined) out.push(String(VC_TEEN[t]));
    else if (VC_TENS[t] !== undefined) { if (NUMW[nx] > 0) { out.push(String(VC_TENS[t] + NUMW[nx])); i++; } else out.push(String(VC_TENS[t])); }
    else if ((t === 'double' || t === 'triple') && (NUMW[nx] !== undefined || /^\d$/.test(nx || ''))) { out.push(String(NUMW[nx] ?? nx).repeat(t === 'double' ? 2 : 3)); i++; }
    else out.push(t);
  }
  return out;
}
// the words of the instructions, for putting a near miss right ("decend", "taxy", "clime")
const VC_WORDS = `turn left right heading climb descend maintain altitude flight level thousand hundred feet speed knots reduce increase direct proceed cleared approach
runway contact monitor tower radar director ground departure control decimal hold holding position point taxi via stand gate push back start approved facing north south east west
line up wait takeoff land cross continue vacate exit squawk ident release expect cancel follow vehicle behind landing departing wind degrees established localizer clearance information
going around mayday windshear readback correct correction disregard touch orbit downwind final report until miles number resume normal restriction immediately present`.split(/\s+/);
const VC_VOCAB = new Set([...VC_WORDS, ...Object.keys(VC_LOOSE), ...Object.keys(PHONW), ...`a an the to and at of on in is it be by or if as now please with from your you we i no not own own's this that will
ils rnp rnav sra visual dme fl qnh goaround pushback startup lineup full stop short all good day morning evening afternoon hello bye thank thanks then after before first next when ready say again immediate read reading radio check loud time initially roger affirm
affirmative negative stop go tow back pull forward delay delays time slot bay gates stands taxiway link inner outer apron ramp centre center blue orange red number continue any auto`.split(/\s+/)]);
// what the recogniser writes when it has never heard of the phrase, by what was said
const VC_FIX = [
  [/ (9|niner?|nine) (is|or|are|a|er) (?=(\d|zero|yours|year|here|oh) ?)/g, ' 9 '], [/ (cleared|clear) (for|4) (take|tape|takes|take of|paper|take a|taker) /g, ' cleared for takeoff '], [/ cancel (the )?(take of|take|paper|takeover|tape) /g, ' cancel takeoff '],
  [/ continue (to )?(tax|texas|text|dax|taxes|exit|packs|tacks|act so|act|toxic|tech|tuck see) /g, ' continue taxi '], [/ (10|ten) (?=(left|right) heading )/g, ' turn '], [/ (send|sent|sand|sends) (?=(fl |\d{4} |\d thousand|altitude |level ))/g, ' descend '],
  [/ (kind of|kinda|claim|quant|plant|playing|glide|crying|try and|climax|cry) (?=(up |to |altitude |after |fl |\w+ level |\d))/g, ' climb '], [/ (up|after|alter|out|ultimate|alti) (to|2|you) (?=\d)/g, ' altitude '],
  [/ (slight|fluct|like|wide|play|plate|delight|fright|flicked|client|flightly|flying|sight|site|bite|led|lied|flat|right) level (?=(\d|to |for |oh |minor |nina ))/g, ' fl '],
  [/ (run with|run we|run where|run away|run wait|run|from w|from way|from a way|wrong way|one way|wrong with|on wave|room way|runwave|rumway) (?=(\d|zero|to |oh ))/g, ' runway '],
  [/ (light|like|lined|lie|lime|line it|liner|lighten) up and /g, ' lineup and '], [/ (directors?|directs|directory) (of |the )?(?!\d|1)/g, (m, a, b, i, s) => /contact|monitor/.test(s.slice(0, i)) ? m : ' direct '], [/ stand ?alone /g, ' stand 1 '],
  [/ (face|facing|fishing|faith|facy|placing|spacing|phasing|fasting|basing|pacing|face it|facing's) (in |an |and |the )?(east|each|ease|eased|is|yeast|least) /g, ' facing east '], [/ (face|facing|fishing|faith|facy|placing|spacing|phasing|fasting|basing|pacing) (in |an |and |the )?(west|wets|quest|waist|best|vest) /g, ' facing west '],
  [/ (face|facing|fishing|faith|facy|placing|spacing|phasing|fasting|basing|pacing) (in |an |and |the )?(south|self|sow|soul|mouth|salve) /g, ' facing south '], [/ (face|facing|fishing|faith|facy|placing|spacing|phasing|fasting|basing|pacing) (in |an |and |the )?(north|norse|knob|nor|note|fourth) /g, ' facing north '],
  [/^ (full|fall|all|whole|hole|old|hold|holds|hulled|cold|fold|uld) positions? /g, ' hold position '],
  [/ take off /g, ' takeoff '], [/ (line|lying|lined|lion|nine) (up|of) (?=and|wait|runway|behind|\d|$)/g, ' lineup '], [/ lineup and (weight|wade|white|way|weights|waits?) /g, ' lineup and wait '], [/ (line|lined) up /g, ' lineup '],
  [/ (push|pushed|pushing|pusher) ?(back|bag|bank|pack)s? /g, ' pushback '], [/ pushbacks? /g, ' pushback '], [/ start ?(up|of)s? /g, ' startup '], [/ (go|going|gone|goes|god|get|coal) (around|round|rounds|a round|ground) /g, ' goaround '], [/ goround /g, ' goaround '],
  [/ (flight|light|fly|flat|slide|right|white|flite|flights|lights|fight|plight) (level|levels|lever|leveled|labor|love|lovell) /g, ' fl '], [/ (flight|light) (?=\d+ ?\d* ?0 )/g, ' fl '],
  [/ (i|eye|i am|aye) (l|el|al) (s|ass|as|es) /g, ' ils '], [/ (isles|ios|ail us|ls|ils s|ios s|iles|irs|ials) /g, ' ils '], [/ (localiser|localisers|localizers|loc) /g, ' localizer '], [/ (r nav|are nav|rna v|arnav|our nav) /g, ' rnav '], [/ r (n|and) p /g, ' rnp '],
  [/ (dissent|descent|decent|descends|descending|descended|to send|the send|do send|this end|the sand|we send|dissend|ascend|decend|dessert|resend|disend|desk end) /g, ' descend '], [/ (climbs|climbing|climbed|clime|lime|climate|climber|crime|client|clem|clymb|clam) (?=(to |and |altitude |fl |\d))/g, ' climb '],
  [/ (hitting|headings|adding|eating|headed|headin|setting|heating|having|hedding|heavy|editing|hiding|head in|head ing|adhering|hearing) (?=(\d|to |oh |o |for |zero |won ))/g, ' heading '], [/ (by|buy|fight|lie|why|fire|flying|flies|flight) heading /g, ' fly heading '],
  [/ (term|turned|turns|tone|tern|torn|ten|churn|town|to turn|tan|done|time) (?=(left|right|write|lift|laugh|light) )/g, ' turn '], [/ turn (lift|laugh|let|lest|less|loft) /g, ' turn left '], [/ turn (write|rite|wright|light|ride|rights|bright) /g, ' turn right '],
  [/ (left|right|lift|write|light) (?=heading )/g, m => / (lift|left) /.test(m) ? ' left ' : ' right '],
  [/ (altitudes|attitude|aptitude|alcitude|all to|ultitude|altitute|latitude|multitude) (?=\d)/g, ' altitude '], [/ (thousands|thousandth|thousandths|southern|fousand|thou) /g, ' thousand '], [/ hundreds /g, ' hundred '], [/ (feed|feat|feets|seats|foot|fee|ft) /g, ' feet '], [/ (knot|nuts|notts|not|nots|naughts|kts|kt|oaths) (?!to )/g, ' knots '],
  [/ (proceeds?|proceeded|perceived|procedure|precede|procede|receipt|per seat|pro seed|received|proceeding) (?=(direct|the wrecked|directly|to rect|directed|drect|direct to) )/g, ' proceed '], [/ proceed (the wrecked|directly|to rect|directed|drect|derek) /g, ' proceed direct '], [/ (directly|directed) (to )?/g, ' direct '],
  [/ (clear|clears|clearly|clary|clare|cleat|clearing|cleaved|cleaned|cleared|clay|claire|create|created|queued|clearance|here|killed|clearit|clean) (2|to|too|the|a|you) (land|lands|lan|lamb|blend|lend|landing|learned|planned) /g, ' cleared to land '], [/ cleared? land /g, ' cleared to land '],
  [/ (clear|clears|clearly|cleaned|clay|clearance|create|created|claire|clare|clean) (?=(for|4|to|fourth|full|the|ils|rnp|rnav|localizer|visual|approach|takeoff|via|immediate) )/g, ' cleared '],
  [/ (approached|approaches|approaching|reproach|a coach|the coach|approve each|a poach) /g, ' approach '],
  [/ (taxis|taxes|taxied|taxing|taxiing|tax he|tacks he|tax eat|tax it|tax you|taxi eat|toxic|tact see|taxy|tack see|texi|tattered|tax see|tax ii|tax e) /g, ' taxi '], [/ (holding|holding and|folding|hold in|holden|holdings) (points?|pointer|pint|pointing|paint|0) /g, ' holding point '], [/ hold (ing )?point /g, ' holding point '],
  [/ (whole|holds|old|hole|holed|holding|held|hold the|hold a|told|called|hold your|cold|uld) (position|positions|opposition|physician|petition|possession) /g, ' hold position '], [/ hold (positions|opposition|physician|your position) /g, ' hold position '],
  [/ (the kate|vacated|vacates|vacation|vacant|vacating|they kate|the cate|bacate|vacate the|they came|vicate|the gate|evacuate|fakate) (?=(via|by|at|using|fire|the runway|runway|viya|vier|v|next) )/g, ' vacate '],
  [/ (fire|vier|viya|by a|buy a|wire|vyer|via the|vire|veer|vr|biar|vyre|fia) (?=(\w+) ?)/g, (m, a, b) => vcLetter(b, true) || /^(link|inner|outer|apron)$/.test(b) ? ' via ' : m], [/ (by) (?=(\w+) )/g, (m, a, b) => PHONW[b] ? ' via ' : m],
  [/ (stands|stanton|stance|stan|standing|stamp|staunt|stunt|sand|to stand up) (?=(\d|[a-z] |alpha|bravo|charlie|delta|echo|foxtrot|golf|hotel|sierra|tango))/g, ' stand '],
  [/ (runaway|run way|runways|railway|one way|on way|ran way|runway way|rwy|rumways?|rumway|ronway|renway|run away|on which|rwanda|ranway|runaways|raleigh|runwe|romway|roomway|runwayed) /g, ' runway '], [/ (crossed|crosses|crossing|across|gross|course|crossrunway|cost|crows) (?=runway )/g, ' cross '],
  [/ (when|win|winds|wins|went|with|went to|win the|wing|windy|one) (?=(\d+ )+(degrees|degree|and) )/g, ' wind '], [/ degree /g, ' degrees '],
  [/ dec (?=\d)/g, ' decimal '], [/ (irelas|eyelas|eye las|i las|ireless|eyeless|islas) /g, ' ils '],
  [/ (contacts|contacted|contract|content|contacting|attack|on tact|contact the|contacture) (?=\w)/g, ' contact '], [/ (point|decimals|dismal|desimal|desmal|decibel|the small|this small|dissonance|destiny|decimal point|dot) (?=(\d|zero|to |oh ))/g, ' decimal '],
  [/ (faces|face|facing the|spacing|basing|phasing|phase in|facings|pacing|racing) (?=(north|south|east|west|the ))/g, ' facing '], [/ facing (norse|northern|nurse|the north) /g, ' facing north '], [/ facing (mouth|southern|the south) /g, ' facing south '], [/ facing (each|eased|eastern|the east|ease|yeast) /g, ' facing east '], [/ facing (western|the west|wets|rest|vest) /g, ' facing west '],
  [/ (expects|expected|inspect|respect|expecting|experts?) (?=(ils|rnp|rnav|localizer|visual|approach|runway|the|vectors|sra))/g, ' expect '], [/ (continued?|continues|continuing) (taxi|taxis|taxiing) /g, ' continue taxi '],
  [/ (cancels|cancelled|canceled|council|counsel|cancer|cancelling|canceling|consul) (?=(takeoff|lineup|the|landing|that|approach))/g, ' cancel '], [/ (reduced|reduces|produce|radius|reducing|induce) (?=(speed|to|\d))/g, ' reduce '], [/ (speeds|speech|speak|speedy|speed of|seat|spin) (?=(to )?\d)/g, ' speed '],
  [/ (maintained|maintains|maintaining|made in|main thing|main tain|maintenance|mountain) (?=(\d|fl |altitude|speed|heading|to |present))/g, ' maintain '], [/ (squad|squat|squark|squalk|squak|scwalk|squawking|school|squawks) (?=(\d|ident))/g, ' squawk '], [/ (ident|identify|i dent|identity|idents|identified) /g, ' ident '],
  [/ (red back|read back|readbacks|redback) /g, ' readback '], [/ (wind shear|windsheer|wind sheer|windshield) /g, ' windshear '], [/ centre /g, ' center '], [/ royal ?air ?maroc /g, ' royal air maroc '], [/ de ?ic(e|ing) /g, ' deice '], [/ (i|i ll) say (it )?again /g, ' '],
  [/ (hold|holed|old|holds) (hat|act|add|that|out|up) (?=\w)/g, ' hold at ']
];
function vcFix(t){
  let s = ' ' + t.join(' ') + ' '; for (const [re, to] of VC_FIX) s = s.replace(re, to).replace(/ {2,}/g, ' ');
  // "turn right hidden 165": three digits after left or right are a heading, whatever word came between
  s = s.replace(/ (left|right) ((?:[a-z]+ ){1,2})(?=(\d{3}|\d \d \d|\d\d \d|\d \d\d) (?!thousand|feet|decimal|knots))/g, (m, d, w) => w.trim().split(' ').some(x => VC_VOCAB.has(x) && !/^(in|the|a|to|and)$/.test(x)) ? m : ` ${d} heading `);
  const w = s.trim().split(' ').filter(Boolean);
  for (let i = 0; i < w.length; i++) {
    const u = VC_USER.word[w[i]]; if (u) { w[i] = u; continue; }
    if (w[i].length < 4 || vcNum(w[i]) || VC_VOCAB.has(w[i]) || /^(direct|at|over|link|via|point)$/.test(w[i-1] || '') || (w[i-1] === 'to' && w[i-2] === 'direct')) continue;
    let b = null, bs = w[i].length < 6 ? 0.84 : 0.78; for (const v of VC_WORDS) { if (Math.abs(v.length - w[i].length) > 3) continue; const l = vcLike(w[i], v); if (l > bs) { bs = l; b = v; } }
    if (b === 'windshear' && vcNum(w[i+1])) b = 'wind';   // the wind, given with a clearance
    if (b) w[i] = b;
  }
  return w;
}
// kept for the landline (landline.js): the tokens as plain words
function normSpeech(raw){ return vcTokens(raw); }

// ── callsigns ──
// what an airline is called besides its telephony: how the recogniser writes it, and the company's own name
const VC_TEL = { BAW: ['seabird', 'speedberg', 'speed bed', 'feed bird', 'speed but', 'speed bird', 'speedboat', 'spitbird', 'british airways', 'beatbird', 'feedbird'], EZY: ['easyjet', 'e z', 'is he', 'izzy', 'easily'], EJU: ['alpine', 'all pine', 'alkaline', 'i pine', 'ill find', 'our pine'], EZS: ['top swiss', 'top switch'], EXS: ['channel x', 'channel ex', 'chanel x', 'channels', 'channel', 'shanex', 'jet 2'], RYR: ['right now', 'right near', 'right there', 'line air', 'lion air', 'bye now', 'why not', 'rine air', 'rina', 'rynet', 'bryener', 'ryan a', 'ryan air', 'rhine air', 'ryan', 'brian air', 'ryanaire'],
  TOM: ['tom jet', 'thomjet', 'tui', 'thompson'], EIN: ['sham rock', 'aer lingus'], RUK: ['blue max', 'bloom max'], VLG: ['welling', 'viewling', 'wheeling', 'vuelling', 'wailing', 'fueling', 'swelling'], IBE: ['i beria', 'siberia', 'hyperia', 'liberia'], WZZ: ['wizzair', 'wiz air', 'whiz air', 'wizz', 'whizz air', 'with air', 'was air'], WUK: ['wiz go', 'whiz go', 'whizz go', 'wisgo'], KLM: ['k l m', 'kaylem', 'killem', 'kale m', 'kayla m', 'k lm', 'calem'],
  DLH: ['left hander', 'love fancier', 'luft hansa', 'lufthanza', 'love hansa', 'loft hansa', 'left hansa'], AFR: ['air france', 'air frans', 'heir france', 'airfrance'], AUR: ['a line', 'ay line', 'hey line', 'eyeline', 'aline', 'aurigny'], BEL: ['bee line', 'b line', 'brussels airlines'], CFE: ['flyer', 'flier', 'fly her', 'fire', 'cityflyer'], LOG: ['logan', 'logan air', 'loganair', 'low gun', 'slogan'], RRR: ['ascott', 'scott', 'a scot', 'ask it', 'scot', 'escort'], VJT: ['mr', 'vistajet', 'this to', 'its to', 'visitor', 'mister'],
  NJE: ['fractions', 'fracture', 'netjets', 'traction', 'friction', 'faction'], SAS: ['candinavian', 'scandinavia n', 'scandinavia', 'scandinavian'], NSZ: ['red nose', 'red knows', 'norwegian'], NAX: ['norshuttle', 'nor shuttle', 'north shuttle'], TAP: ['air portugal', 'tap'], ITY: ['it arrow', 'eat arrow', 'itta row', 'ita', 'arrow'], UAE: ['emirate', 'emerits', 'and rates'], QTR: ['qatar', 'qatar airways', 'katari', 'catarrh', 'cutter e', 'guitar'], SXS: ['sun expressed', 'sun express', 'some express'], PGT: ['sun turk', 'pegasus', 'son turk'], THY: ['turkey', 'turkish airlines'],
  TRA: ['trans avia', 'transavia'], EWG: ['euro wings', 'your wings', 'euro wing'], AUA: ['austrian airlines', 'ostrian', 'australian'], EDW: ['edel weiss', 'idle vice', 'edelvice', 'adelweiss'], SWR: ['swift', 'swiss air', 'suisse', 'switch'], AEE: ['a g and', 'a gian', 'egean', 'aegian', 'gene'], JBU: ['jet blue'], RPA: ['brick yard'], EDV: ['endeavour', 'endeavors', 'endeavours'], FFT: ['frontier', 'frontier flights'], NKS: ['spirit wing', 'spirit'], AXB: ['express in dia', 'express indian'],
  FDB: ['sky dubai', 'fly dubai', 'flydubai'], IGO: ['i fly', 'eye fly', 'indigo'], SVA: ['saudi', 'saudi a', 'saudia'], ELY: ['el al', 'l l', 'elle al', 'l al'], CPA: ['have they', 'cathay pacific', 'kathy', 'cathy', 'kathay'], CAL: ['china airlines', 'die nasty'], TVF: ['france so lay', 'france soleil', 'france solo'], TVS: ['sky travel'], AEA: ['europa', 'air europa', 'your opa'], IBS: ['iber express', 'iberia express', 'iber expres'], ANE: ['air nostrum', 'nostrum', 'air nostrom'], KLC: ['city', 'cityhopper', 'cd', 'sitting'],
  LOT: ['lot', 'lotte', 'lots'], FIN: ['fin air', 'thin air'], ICE: ['iceland', 'icelander', 'icelandic', 'ice air', 'iceland air', 'icelandair', 'i sair'], BTI: ['air bold tick', 'airbaltic'], SIA: ['singapore airlines'], VIR: ['virgin atlantic'], QFA: ['quantas', 'contas', 'cantus', 'quantus'], VOZ: ['velocities'], JST: ['jet star'], RXA: ['wrecks', 'racks'], QLK: ['eagles'], RAM: ['royal air maroc', 'royal air morocco', 'well amr', 'royal air rock', 'royal air mark'], SWN: ['swiss ambulance'], LGL: ['lux air', 'looks air'], HOP: ['air hop', 'a hop'],
  MPH: ['martin air'], BCS: ['euro trans', 'your trans'], VKG: ['vikings', 'biking'], MSR: ['egypt air'], ASL: ['air serbia', 'air syria'], BCI: ['blue island', 'blue islands'], EAI: ['emerald', 'emeralds', 'emrald'], TKJ: ['a jet', 'agent', 'anatolian'], MEA: ['cedar jet', 'seed a jet', 'cedar'], ANA: ['all nippon', 'all nipon'], NOS: ['neos', 'moon flower', 'neo'], WJA: ['west jet'] };
// airlines this airport's own list has no telephony for (real-world and custom traffic brings others)
const VC_TELX = Object.fromEntries('AAL American|AAR Asiana|ABQ Pakblue|ACA Air Canada|AEA Europa|AEE Aegean|AFG Ariana|AFL Aeroflot|AFR Airfrans|AIC Air India|ALK Srilankan|AMX Aeromexico|ANA All Nippon|ANE Air Nostrum|ANZ New Zealand|APK Peace Bird|ARG Argentina|ASA Alaska|ASL Air Serbia|ATC Tanzania|AUA Austrian|AUR Ayline|AVA Avianca|AWC Zap|AXB Express India|AZG Silk West|AZU Azul|BAW Speedbird|BBC Bangladesh|BCI Blue Island|BCS Eurotrans|BCY Cityjet|BEL Beeline|BLX Bluescan|BTI Air Baltic|CAL Dynasty|CAY Cayman|CBJ Capital Jet|CCA Air China|CES China Eastern|CFE Flyer|CFG Condor|CHH Hainan|CKK Pearl Cargo|CLH Hansaline|CLX Cargolux|CMP Copa|CNK Sunwing|CPA Cathay|CSA CSA|CSN China Southern|CTN Croatia|DAH Air Algerie|DAL Delta|DHK World Express|DLA Dolomiti|DLH Lufthansa|DNU Danu|DTR Danish|EAI Emerald|EDV Endeavor|EDW Edelweiss|EIN Shamrock|EJA Execjet|EJU Alpine|ELY El Al|ENT Enter|ENY Envoy|ETD Etihad|ETH Ethiopian|EVA Eva|EVE Evelop|EWG Eurowings|EXM Exec Air|EXS Channex|EZS Topswiss|EZY Easy|FAD Flyadeal|FDB Skydubai|FFT Frontier Flight|FHY Freebird|FIN Finnair|FJI Fiji|FLI Faroeline|FPO French Post|GER Air Peace|GFA Gulf Air|GIA Indonesia|GJS Lindbergh|GMA Gama|GRL Greenland|GTI Giant|HOP Air Hop|HVN Viet Nam Airlines|IBB Binter|IBE Iberia|IBS Iberexpres|ICE Iceair|IFA Fly Baghdad|IGO Ifly|ITY Itarrow|JAF Beauty|JAL Japan Air|JBU JetBlue|JST Jetstar|KAC Kuwaiti|KAL Korean Air|KAP Cair|KLC City|KLM KLM|KMM Malta|KQA Kenya|LAN LAN|LCA Hansaline|LGL Luxair|LOG Logan|LOT Lot|LVL Level|LXJ Flexjet|LZB Flying Bulgaria|MAC Arabia Maroc|MAS Malaysian|MEA Cedar Jet|MMD Mermaid|MNB Black Sea|MPH Martinair|MSR Egyptair|NAX Nor Shuttle|NBT Norse UK|NJE Fraction|NKS Spirit Wings|NOS Neos|NOZ Nordic|NPT Neptune|NSZ Rednose|OAW Helvetic|OCN Discover|OMA Oman Air|PAL Philippine|PGT Sunturk|PIA Pakistan|PLM Pullmantur|PLY Play|QFA Qantas|QLK Eagle|QTR Qatari|RAM Royal Air Maroc|RBA Brunei|RJA Jordanian|RNA Royal Nepal|ROT Tarom|RPA Brickyard|RRR Ascot|RUK Bluemax|RWD Rwandair|RXA Rex|RXI Riyadh Air|RYR Ryanair|RZO Air Azores|SAA Springbok|SAS Scandinavian|SEH Air Crete|SEJ Spicejet|SHT Shuttle|SIA Singapore|SIO Sirio|SKW Skywest|SNR Skyalps|SOU Southern Skies|SVA Saudia|SWA Southwest|SWN Swiss Ambulance|SWR Swiss|SWT Swift|SXN Sunexpress|SXS Sunexpress|TAM Tam|TAP Air Portugal|TAR Tunair|TAY Quality|TCD Tedi|TFL Orange|THA Thai|THY Turkish|TKJ Ajet|TOM Tomjet|TRA Transavia|TUI Tui|TVF France Soleil|TVS Skytravel|TYW Tyrol|UAE Emirates|UAL United|UGD Crane|VIR Virgin|VJT Vista|VKG Viking|VLG Vueling|VOE Volotea|VOZ Velocity|WFL World Flight|WJA Westjet|WUK Wizz Go|WZZ Wizz Air'.split('|').map(x => [x.slice(0, 3), x.slice(4)]));
const vcFlat = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
// the names a flight may be called by, and what follows the name
const VC_NAMES = new Map();
function vcNames(code){
  let L = VC_NAMES.get(code); if (L) return L;
  L = [...new Set([TEL[code] || VC_TELX[code], ...(VC_TEL[code] || [])].filter(Boolean).map(vcFlat))];
  VC_NAMES.set(code, L); return L;
}
function vcSplitCs(cs){
  const m = /^([A-Z]{3})(\d[0-9A-Z]*)$/.exec(cs);
  if (m) return { tel: TEL[m[1]] || VC_TELX[m[1]] ? m[1] : null, code: m[1], suf: m[2] };
  const g = /^(OPS|FIRE|[A-Z]{3,})(\d+)$/.exec(cs); if (g) return { word: g[1].toLowerCase(), suf: g[2] };   // Fuel 3, Ops 1, HLE27
  return { reg: true, suf: cs };
}
// match the tokens from j against the characters of a flight number: fewest errors, or null. A long run of digits may
// carry straight on into the instruction ("492250"): what is left over is handed back
function vcSuffix(t, j, suf, max){
  let best = null;
  const go = (j, c, e) => {
    if (e > max || (best && e >= best.e)) return;
    if (c >= suf.length) { best = { e, end: j, rest: null }; return; }
    const k = t[j], want = suf[c], d = /\d/.test(want);
    if (k === undefined) { const left = suf.length - c; if (e + left <= max) best = { e: e + left, end: j, rest: null }; return; }
    if (vcNum(k)) {
      const need = suf.slice(c), run = /^\d+/.exec(need);
      if (t[j+1] === 'hundred' && k.length <= 2) { const n = t[j+2]; if (vcNum(n) && n.length <= 2 && need.startsWith(k + n.padStart(2, '0'))) go(j + 3, c + k.length + 2, e); if (need.startsWith(k + '00')) go(j + 2, c + k.length + 2, e); }
      if (t[j+1] === 'thousand' && need.startsWith(k + '000')) go(j + 2, c + k.length + 3, e);
      if (run) {
        const r = run[0];
        if (r.startsWith(k)) go(j + 1, c + k.length, e);
        else if (k.startsWith(r) && k.length - r.length >= 3) { if (c + r.length === suf.length && suf.length >= 3) { if (!best || e < best.e) best = { e, end: j, rest: k.slice(r.length) }; } }
        else { // one digit wrong, one missing or one too many
          const L = Math.min(k.length, r.length); let bad = 0; for (let q = 0; q < L; q++) if (k[q] !== r[q]) bad++;
          if (k.length <= r.length && bad <= 1) go(j + 1, c + k.length, e + bad);
          if (r.length >= 3 && k.length === r.length - 1 && [...r].some((_, q) => r.slice(0, q) + r.slice(q + 1) === k)) go(j + 1, c + r.length, e + 1);
          if (r.length >= 2 && k.length === r.length + 1 && [...k].some((_, q) => k.slice(0, q) + k.slice(q + 1) === r)) go(j + 1, c + r.length, e + 1);
        }
        if (r.length >= 4 && k.length === r.length + 1 && k.endsWith(r)) go(j + 1, c + r.length, e + 0.1);
        if (k.length === 1) go(j + 1, c, e + 1);
      }
      return;
    }
    if (d) {
      if (vcLoose(k) === want || k === 'a' && want === '8') go(j + 1, c + 1, e + 0.05);
      if (c === 0 && !VC_START.has(k) && (k.length === 1 || /^(and|the|is|er|air|number|flight)$/.test(k))) go(j + 1, c, e + 0.1);
      else if (k.length > 2 && !VC_START.has(k) && vcLike(k, VC_DIG[want]) > 0.7) go(j + 1, c + 1, e + 0.2);
    } else {
      if (vcLetter(k) === want) go(j + 1, c + 1, e);
      else if (/^[a-z]{2,4}$/.test(k) && suf.slice(c).startsWith(k.toUpperCase())) go(j + 1, c + k.length, e);
      else if (k.length > 2 && !VC_START.has(k) && vcLike(k, VC_NATO[want]) > 0.6) go(j + 1, c + 1, e + 0.25);
    }
    if (!VC_START.has(k) && !d) go(j + 1, c, e + 0.6);
    if (suf.length - c > 1 || c > 1) go(j, c + 1, e + 1);
  };
  go(j, 0, 0); return best;
}
// words an instruction starts with: a callsign is never looked for past one
const VC_START = new Set(`reading readability turn left right heading fly climb descend maintain altitude fl speed reduce increase direct proceed cleared contact monitor hold holding taxi pushback startup push start lineup line cross continue vacate exit squawk ident release request
expect cancel follow behind goaround runway stand gate bay tow pull stop correction disregard wind qnh approach report orbit extend cleared ils tower number readback resume radio expedite intercept established establish via descending climbing after`.split(/\s+/));
const vcWork = a => a.state !== 'PRE' && !a.handed;
// everything that can be called: flights, and with ext the VFR traffic and the vehicles asking for something
function vcCallable(ext){
  const L = S.acs.map(ac => ({ ac, id: ac.cs, ...vcSplitCs(ac.cs), bias: (vcWork(ac) ? 0 : -0.08) + (ac === S.sel ? 0.02 : 0) + (ac.need ? 0.01 : 0) }));
  if (ext) {
    try { for (const v of VFR.list) if (v.st !== 'GONE') L.push({ ext: 'vfr', id: v.id, ...(v.reg ? { reg: true, suf: v.id } : { word: { HLE: 'helimed', UKP: 'police' }[v.t && v.id.slice(0, 3)] || v.id.replace(/\d+/g, '').toLowerCase(), suf: v.id.replace(/\D/g, '') }), bias: 0 }); } catch (e) {}
    try { for (const v of VEH.list) if (v.cs && !v.gone && (v.req || v.cs === 'OPS1')) L.push({ ext: 'veh', id: v.cs, ...vcSplitCs(v.cs), bias: 0 }); } catch (e) {}
    if (!L.some(x => x.id === 'OPS1') && typeof vehCommand === 'function') L.push({ ext: 'veh', id: 'OPS1', word: 'ops', suf: '1', bias: 0 });
  }
  return L;
}
// the best flight for the words from the start: { hit, end, rest, score } or { clash: [ids] } or null
function vcCallsign(t, ext, from = 0, last = 4){
  const stop = (() => { for (let i = from; i < t.length; i++) if (VC_START.has(t[i])) return i; return t.length; })(), all = [];
  const name = (forms, s) => { let b = { v: 0, k: 0 }; for (let k = 1; k <= 4 && s + k <= t.length; k++) { if (s + k > stop + 1 && s !== from) break; const w = t.slice(s, s + k); if (w.some((x, q) => vcNum(x) && q === 0)) break; const h = w.join(''); if (!h) break;
    for (const f of forms) { const v = vcLike(h.replace(/\d/g, d => VC_DIG[d]), f.replace(/\d/g, d => VC_DIG[d])); if (v > b.v + 0.001 && (v >= 0.76 || s + k <= stop)) b = { v, k }; } } return b; };
  for (const x of vcCallable(ext)) {
    let forms = x.tel ? vcNames(x.tel) : x.word ? [x.word] : null; const mine = x.tel && VC_USER.tel[x.tel]; if (mine) forms = [...forms, ...mine];
    const three = x.code ? [...x.code].map(c => VC_NATO[c]) : null;
    for (let s = from; s <= Math.min(from + last, stop); s++) {
      const skip = (s - from)*0.025, cand = [];
      if (forms) { const b = name(forms, s); if (b.v >= 0.5 && b.k) cand.push([b.v, s + b.k, 1.1]); if (b.v >= 0.8 && b.k > 1) { const c = name(forms, s); cand.push([c.v, s + c.k, 1.1]); } }
      if (three) { if (three.every((w, q) => vcLetter(t[s+q]) === x.code[q])) cand.push([1, s + 3, 1.1]); else if (t[s] === x.code.toLowerCase()) cand.push([1, s + 1, 1.1]); }
      if (x.reg) cand.push([0.9, s, 1.1]); else if (x.suf.length >= 3) cand.push([0.42, s, 0]);
      for (const [v, j, max] of cand) {
        const r = vcSuffix(t, j, x.suf, max); let sc = null, end, rest;
        if (r && !(x.ext && !x.reg && (v < 0.8 || r.e > 0.3))) { sc = v*0.5 + 0.5*Math.max(0, 1 - r.e*(x.suf.length < 3 ? 0.7 : 0.36)); end = r.end; rest = r.rest; }
        // shortened: the name and the last two (or more) characters; a registration by its first letter and last two
        if (x.ext && !x.reg && v < 0.8) continue;
        if (!x.ext && v >= 0.75 && (x.reg || x.suf.length > 2)) for (let c = 1; c <= x.suf.length - 2; c++) { let jj = j, q = c; if (x.reg) { if (vcLetter(t[j], true) !== x.suf[0]) break; jj++; q = x.suf.length - 2; }
          const a = vcSuffix(t, jj, x.suf.slice(q), 0.3); if (a) { const z = v*0.5 + 0.36; if (sc == null || z > sc) { sc = z; end = a.end; rest = a.rest; } } if (x.reg) break; }
        if (sc != null) all.push({ x, end, rest, tel: v, telTxt: (j === s ? t.slice(from, s) : t.slice(s, j)).join(' '), score: sc - skip + x.bias });
      }
    }
  }
  all.sort((a, b) => b.score - a.score || b.end - a.end);
  const top = all[0]; if (!top || top.score < 0.68) return null;
  // the number of a flight here, but said with another airline's name: not that flight
  if (top.tel < 0.62 && !top.x.ext) { const h = vcFlat(top.telTxt), own = top.x.tel; if (h.length >= 4 && Object.keys({ ...VC_TELX, ...TEL }).some(c => c !== own && vcNames(c).some(n => n.length >= 4 && vcLike(h, n) >= 0.86))) return null; }
  const rival = all.find(a => a.x.id !== top.x.id);
  if (rival && rival.score > top.score - 0.035) return { clash: [...new Set(all.filter(a => a.score > top.score - 0.035).map(a => a.x.id))].slice(0, 3) };
  return { hit: top.x, end: top.end, rest: top.rest, score: top.score, tel: top.tel, telTxt: top.telTxt };
}
// for the landline: [flight, words used] at the start of the words, or null
function heardCallsign(w){ const r = vcCallsign(w, false, 0, 0); return r && r.hit ? [r.hit.ac, r.end] : null; }
// a flight recognised by its number while its name came out as something else: heard twice like that, the name is learnt
function vcLearn(h){
  if (!h || !h.hit || !h.hit.tel || h.tel >= 0.8 || !h.telTxt || h.telTxt.length < 4 || /\d/.test(h.telTxt) || h.telTxt.split(' ').every(w => VC_VOCAB.has(w))) return;
  const f = vcFlat(h.telTxt), k = h.hit.tel + ':' + f; for (const c in TEL) if (c !== h.hit.tel && vcNames(c).some(n => vcLike(f, n) > 0.75)) return;
  VC_USER.n[k] = (VC_USER.n[k] || 0) + 1; if (VC_USER.n[k] >= 2) { const L = VC_USER.tel[h.hit.tel] ||= []; if (!L.includes(f)) { L.push(f); if (L.length > 8) L.shift(); } delete VC_USER.n[k]; }
  const ks = Object.keys(VC_USER.n); if (ks.length > 60) delete VC_USER.n[ks[0]]; vcSave();
}

// ── this airport's names ──
// a taxiway, holding point or stand in letters and digits as it is said: "kilo delta" KD, "bravo ten west" B10WEST
function vcCanon(t, loose){
  if (vcNum(t)) return t; const L = vcLetter(t); if (L) return L; if (/^(north|south|east|west|link|inner|outer|dash)$/.test(t)) return t === 'dash' ? '' : t.toUpperCase();
  return (loose && vcLetter(t, true)) || t.toUpperCase();
}
const VC_PLACE = {};
function vcPlaces(kind){
  if (VC_PLACE[kind]) return VC_PLACE[kind];
  const M = new Map(), add = (k, id) => { if (!k) return; const L = M.get(k) || []; if (!L.includes(id)) L.push(id); M.set(k, L); };
  if (kind === 'stand') { for (const s of STANDS) add(s.id.toUpperCase().replace(/[^A-Z0-9]/g, ''), s.id); return VC_PLACE[kind] = { M, max: 4 }; }
  const ids = kind === 'hold' ? [...Object.keys(HOLDS), ...Object.keys(IHPS)] : Object.keys(PHON).filter(k => k !== 'APRON');
  const words = new Set();
  for (const id of ids) {
    const base = id.replace(/~\d+/, '').replace(/@.*/, ''), p = PHON[id];
    add(base.toUpperCase(), id);
    if (p) { const k = vcTokens(String(p).replace(/\(.*/, '')).map(x => vcCanon(x)).join(''); add(k, id); }
    if (/^[A-Za-z]{4,}$/.test(base) && !/^LINK/.test(base)) words.add(base.toUpperCase());
  }
  return VC_PLACE[kind] = { M, max: 6, words: [...words] };
}
// the longest name at token i: { ids, end } or null
function vcPlace(t, i, kind){
  const P = vcPlaces(kind); let k = '', hit = null;
  for (let n = 0; n < P.max && i + n < t.length; n++) {
    let w = t[i+n]; const nx = t[i+n+1];
    if (n && VC_START.has(w) && !/^(left|right)$/.test(w)) break;
    let c = null;
    if (n && VC_LOOSE[w] !== undefined && !PHONW[w]) { if (/^(to|too|for)$/.test(w) && nx !== undefined && !/^(via|hold|holding|runway|cross)$/.test(nx)) break; c = String(VC_LOOSE[w]); }
    else c = kind === 'stand' && n && { left: 'L', right: 'R', center: 'C' }[w] || vcCanon(w, true);
    if (P.words && P.words.length && c.length > 2 && !vcNum(c) && !P.M.has(k + c)) { let b = null, bs = 0.72; for (const x of P.words) { const s = vcLike(w, x); if (s > bs) { bs = s; b = x; } } if (b) c = b; }
    k += c; const L = P.M.get(k); if (L) hit = { ids: L, end: i + n + 1 };
  }
  return hit;
}
// real names of the beacons that show as three letters
const VC_VOR = { LON: 'london', BNN: 'bovingdon', LAM: 'lambourne', BIG: 'biggin', OCK: 'ockham', CPT: 'compton', DET: 'detling', BPK: 'brookmans park', MID: 'midhurst', MCT: 'manchester', POL: 'pole hill', WAL: 'wallasey', TNT: 'trent', HON: 'honiley', BRI: 'bristol', BCN: 'brecon', PTH: 'perth', TLA: 'talla', SAB: 'saint abbs', GOW: 'glasgow', CLN: 'clacton', BKY: 'barkway', SAM: 'southampton', LCY: 'london city', BEL: 'belfast', TRN: 'turnberry', IOM: 'isle of man', JFK: 'kennedy', CRI: 'canarsie', LGA: 'la guardia', DPK: 'deer park', CCC: 'calverton', ATL: 'atlanta', SPL: 'schiphol', PAM: 'pampus', TTN: 'tetouan', VJF: 'vejer', PTY: 'point yankee', PTX: 'point xray' };
function vcFixName(t, i, ac){
  let best = null, second = 0; const route = (ac && ac.route) || [];
  for (const id of Object.keys(WP)) {
    if (WP[id].hide && !route.includes(id)) continue;
    const forms = [id.toLowerCase()]; if (VC_VOR[id]) forms.push(vcFlat(VC_VOR[id])); if (VC_USER.word['fix:' + id]) forms.push(...VC_USER.word['fix:' + id]);
    let top = 0, end = 0;
    for (let n = 1; n <= Math.max(3, id.length) && i + n <= t.length; n++) {
      const w = t.slice(i, i + n); if (n > 1 && VC_START.has(w[n-1])) break;
      const spelt = w.map(x => vcNum(x) ? x : vcLetter(x) || '?').join('');
      if (spelt === id) { top = 1.1; end = i + n; break; }
      if (n > 3 || (vcNum(w[n-1]) && !/\d/.test(id))) continue;
      const h = w.join(''); for (const f of forms) { if (f.length < 4 && h !== f) continue; const s = vcLike(h, f) - (n > 1 ? 0.02 : 0); if (s > top) { top = s; end = i + n; } }
    }
    if (route.includes(id)) top += 0.06;
    if (!best || top > best.s) { second = best ? best.s : 0; best = { id, s: top, end }; } else if (top > second) second = top;
  }
  if (!best) return null;
  return best.s >= 0.78 || (best.s >= 0.6 && best.s - second >= 0.1) ? best : null;
}
// "two seven left", "27 L", "to seven left": the runway end, against the airport's own; pref settles one said without its side
function vcRunway(t, i, pref){
  const read = loose => { let d = '', j = i; while (j < t.length && d.length < 2) { const c = loose ? vcLoose(t[j]) : vcNum(t[j]) ? t[j] : null; if (c == null) break; if (d.length + c.length > 2) break; d += c; j++; } return d ? { d, j } : null; };
  const ends = Object.fromEntries(RW_ENDS.map(e => [e, +e.replace(/\D/g, '')]));
  if (vcNum(t[i]) && t[i].length === 3) return { rw: null, said: t[i], end: i + 1 };
  let near = null;
  for (const r of [read(false), read(true)]) {
    if (!r) continue; for (const cut of r.d.length > 1 && r.j - i > 1 ? [r, { d: r.d[0], j: i + 1 }] : [r]) {
      const L = RW_ENDS.filter(e => ends[e] === +cut.d); let j = cut.j; if (!L.length) { near ||= { rw: null, said: cut.d, end: cut.j }; continue; }
      if (t[j] === 'or' && vcNum(t[j+1])) return { rw: null, said: cut.d + ' or ' + t[j+1], end: j + 2 };
      if (vcNum(t[j]) && !(t[j+1] === 'degrees' || t[j].length > 2 || t[j+1] === 'knots')) return { rw: null, said: cut.d + ' ' + t[j], end: j + 1 };
      const side = /^(left|lift|l|laughed|loved|let)$/.test(t[j] || '') ? 'L' : /^(right|write|rite|r|light|ride|wright|bright)$/.test(t[j] || '') ? 'R' : /^(center|centre|c|central)$/.test(t[j] || '') ? 'C' : ''; const more = side && !(t[j+1] === 'heading' || t[j-1] === undefined);
      if (side && more && L.some(e => e.endsWith(side))) return { rw: L.find(e => e.endsWith(side)), end: j + 1 };
      if (L.length === 1) return { rw: L[0], end: side && more ? j + 1 : j };
      return { rw: L.includes(pref) ? pref : null, said: cut.d, end: j, vague: true };
    }
  }
  return near;
}

// ── the instructions, read left to right ──
function vcParse(t, ac){
  const cmds = [], miss = [], skipped = []; let i = 0, before = null, rwSaid = null, rwVague = null;
  const g = (f, d) => { try { return f(); } catch (e) { return d; } };
  const air = !!(ac && ac.airborne), arr = !ac || ac.kind === 'ARR', dep = !ac || ac.kind === 'DEP', cct = !!(ac && ac.fxCct && ac.fxCct.leg && air);
  const prefRw = ac ? g(() => arr ? landRw(ac) : depRw(ac), null) || ac.app : null;
  const put = (k, c) => { before ||= skipped.slice(); const o = cmds.find(x => x.k === k); if (o) o.c = c; else cmds.push({ k, c }); };
  // a phrase at the current word: moves past it and returns the match
  const at = re => { const m = re.exec(t.slice(i).join(' ') + ' '); if (!m || m.index) return null; i += m[0].trim() ? m[0].trim().split(' ').length : 0; return m; };
  const sees = re => { const m = re.exec(t.slice(i).join(' ') + ' '); return !!m && !m.index; };
  // so many digits from here: as written if that gives them all, else reading "to", "for", "won"... as digits too
  const digits = (n, ok) => {
    const z = i; for (const loose of [false, true]) for (const skip of loose ? [0, 1] : [0, 1, 2]) {
      let j = z; for (let q = 0; q < skip; q++) { if (/^(to|at|of|the|a|is|on|level|degrees|by|for|too|altitude|heading|and)$/.test(t[j] || '')) j++; else { j = -1; break; } } if (j < 0) continue;
      let d = ''; while (j < t.length && d.length < n) { const c = loose ? vcLoose(t[j]) : vcNum(t[j]) ? t[j] : null; if (c == null) break; if (d.length + c.length > n) { const r = c.slice(n - d.length); if (d || c.length < n + 2) { d = ''; break; } d += c.slice(0, n - d.length); if (ok && !ok(d)) { d = ''; break; } t[j] = r; i = j; return d; } d += c; j++; }
      if (d.length === n && (!ok || ok(d))) { i = j; return d; }
    } i = z; return null; };
  const hdgOk = d => +d >= 0 && +d <= 360;
  const heading = () => { const d = digits(3, hdgOk); if (d) return String(+d || 360); const z = i, e = digits(2, x => +x > 0 && +x <= 36*10 && x[1] === '0' || x[1] === '5'); if (e && !sees(/^\d/)) return String(+e); i = z; return null; };
  // a level: { c: 'A80' } for FL80, 'A4000' for feet
  const level = () => {
    const z = i; at(/^(and |maintain |altitude |at |the |level off |up |down )+(to (?=fl |altitude |level ))?(altitude )?/); const fl = at(/^(fl |level )(to )?(?=\d|to |for |oh |o |won )/) || at(/^fl /);
    const val = loose => { let j = i, d = ''; const n = k => { const c = loose ? vcLoose(t[k]) : vcNum(t[k]) ? t[k] : null; return c; };
      if (!fl && !loose && /^(to|the|a|of)$/.test(t[j] || '')) j++;
      while (j < t.length && d.length < 5) { const c = n(j); if (c == null) break; if (loose && !vcNum(t[j]) && /^(for|to)$/.test(t[j]) && d && !vcNum(t[j+1]) && !/^(thousand|hundred|zero)$/.test(t[j+1] || '')) break; if (/^\d{3,}$/.test(c) && d) break; d += c; j++; }
      if (!d) return null;
      if (t[j] === 'thousand') { let v = +d*1000; j++; if (t[j] === 'and') j++; const h = n(j); if (h && h.length === 1 && t[j+1] === 'hundred') { v += +h*100; j += 2; } else if (h && /^[1-9]00$/.test(h)) { v += +h; j++; } return v <= 18000 ? { v, ft: true, j } : null; }
      if (t[j] === 'hundred') { j++; let v = +d*100; if (t[j] === 'and') j++; const h = n(j); if (h && h.length <= 2 && fl) { v += +h; j++; } return fl && v <= 450 ? { v, j } : v >= 1000 ? { v, ft: true, j } : { v, j }; }
      const h = n(j); if (/^\d{1,2}000$/.test(d) && h && /^[1-9]00$/.test(h)) return { v: +d + +h, ft: true, j: j + 1 };
      return { v: +d, ft: +d >= 1000, j, len: d.length }; };
    for (const r of [val(false), val(true)]) { if (!r) continue; if (r.ft && (r.v % 100 || r.v > 18000)) continue; if (fl ? (r.v >= 30 && r.v <= 450) : r.ft || r.v >= 40 && r.v <= 450) { i = r.j; at(/^feet /); return { c: 'A' + (fl && r.v < 100 ? r.v : r.v), v: r.v < 460 ? r.v*100 : r.v, fl: !!fl }; }
      if (fl && r.v >= 1000 && r.v % 100 === 0 && r.v <= 45000) { i = r.j; at(/^feet /); return { c: 'A' + r.v, v: r.v }; }
      if (fl && r.len > 3) { i = r.j; return { c: null }; } }
    i = z; return null; };
  const speed = () => { at(/^(at |of |maintain |minimum |maximum |or |speed )+(?=\d|to |for )/); const z = i, d = digits(3, x => +x >= 100 && +x <= 350); if (d) { if (vcNum(t[i]) && d.length === 3 && !sees(/^\d+ (feet|thousand|miles|dme) /) && t[i].length < 3) { i = z; return null; } at(/^knots /); return d; }
    i = z; const w = t[i] === 'to' ? t[i+1] : t[i], k = /^([1-3]\d0)0$/.exec(w || ''); if (k && +k[1] <= 350) { i += t[i] === 'to' ? 2 : 1; at(/^knots /); return k[1]; } return null; };
  const runway = () => { const r = vcRunway(t, i, prefRw); if (r) { i = r.end; if (r.rw) rwSaid = r.rw; else rwVague = r.said; return r; } return null; };
  // taxiways after "via"
  const vias = () => { const L = []; for (;;) {
    at(/^(and |then |via |the |taxiway |taxiways )+/); const w = t[i]; if (w === undefined) break;
    const p = vcPlace(t, i, 'twy');
    if (p) { L.push(vcBase(p.ids)); i = p.end; continue; }
    const u = (w || '').toUpperCase(); if (L.length && typeof LINE_WORDS === 'object' && LINE_WORDS[u]) { L.push(u); i++; at(/^line /); continue; }
    if (VC_START.has(w) || !L.length && t[i+1] === undefined) break;
    const q = vcPlace(t, i + 1, 'twy'); if (q && !VC_START.has(t[i+1]) && !/^(to|for)$/.test(w)) { miss.push(`taxiway “${w}”`); i++; continue; }
    break; } return L; };
  const holdId = ids => { const own = ac && ac.kind === 'DEP' ? g(() => depHold(ac), null) : null; return ids.includes(own) ? own : vcBase(ids); };
  const NOISE = /^(and|the|a|an|to|of|on|in|is|it|be|at|by|for|or|please|now|then|with|your|you|sir|maam|roger|ok|okay|good|day|morning|evening|afternoon|hello|hi|bye|thank|thanks|affirm|affirmative|uh|um|er|erm|ah|feet|knots|degrees|level|established|expedite|immediately|immediate|ready|when|wait|behind|again|say|departure|so|just|that|this|as|soon|also|will|we|i|are|clearance|approved|approach|until|miles|mile|heavy|super|ll|traffic|own|navigation|s|t|m|full|length|all|stations|we've|ve|re)$/;

  while (i < t.length) {
    let m, z = i;
    // ── not instructions: heard and passed over
    if (at(/^(wind|surface wind)( is| check)? ((variable |calm |light |at |\d+ |degrees |knots |gusting |gust |to |for |and |minimum |maximum |o |oh |ate |won )+)/)) continue;
    if (at(/^wind /)) continue;
    if (at(/^(q n h|qnh|altimeter|q and h|cue and h|q nh)( is)? ((\d+ |to |for |oh |o |won |ate |decimal )*)(hectopascals |millibars )?/)) continue;
    if (at(/^(with )?information (\w+ )/)) continue;
    if (at(/^(until|till|two|to) (\d+ |for |touchdown |further )(dme |d m e |miles |mile |advised )?(from |final |to )*(touchdown |the field )?/)) continue;
    if (at(/^or (less|greater|more|slower|faster|above|below) /)) continue;
    if (at(/^(number|report number) (\d+ |to |for |won )/)) { if (cct) put('RF', 'RF'); continue; }
    if (at(/^(caution|traffic information|traffic is|due|for spacing|for sequencing|vortex|wake) (\w+ )*?(?=(turn|left|right|climb|descend|cleared|lineup|taxi|hold|reduce|speed|contact|runway) )/)) continue;
    if (at(/^behind (the |that )?((landing|departing|arriving|\w+) ){1,5}?(?=(lineup|cross|pushback|taxi) )/)) continue;
    // ── heading
    if (at(/^((turn |continue |fly |make )?(turn )?(left|right)( turn)?|turn) (by )?(?=(\d+ |to |for ){1,3}degrees )(?!(\d |\d\d |to |for )*(\d\d\d) )/) || (z = i, m = null)) {
      const L = /left/.test(t.slice(z, i).join(' ')), R = /right/.test(t.slice(z, i).join(' ')); let d = ''; while (vcLoose(t[i]) && d.length < 3) d += vcLoose(t[i++]); at(/^degrees /);
      if (d.length === 3 && !/^0/.test(d) || d.length === 3) { put('hdg', (L ? 'L' : R ? 'R' : 'H') + (+d || 360)); continue; }
      if (ac && (L || R) && +d > 0 && +d <= 90) { const h = ((Math.round(ac.hdg) + (L ? -d : +d)) % 360 + 360) % 360 || 360; put('hdg', (L ? 'L' : 'R') + h); continue; }
      miss.push('the turn'); continue; }
    if (at(/^(continue|maintain|fly|on) (your |the )?(present|current) heading /)) { if (ac) put('hdg', 'H' + (Math.round(ac.hdg) % 360 || 360)); continue; }
    if ((m = at(/^(?:turn |continue |make |a )*(left|right)(?: turn| hand| onto| on| the)* (?:heading )?(?=\d|to |for |oh |o |won |heading )(?:heading )?/)) || (m = at(/^(?:turn |fly |continue |maintain |steer |on |onto |new )*(heading) (?:of )?(left |right )?/))) {
      const h = heading(), side = /left/.test(m[0]) ? 'L' : /right/.test(m[0]) ? 'R' : 'H'; if (h && at(/^thousand /)) { i--; } at(/^degrees /); if (h) put('hdg', side + h); else miss.push('the heading'); continue; }
    // ── speed (before levels: "maintain 180 knots", "maintain 160 until 4 miles")
    if (at(/^(no |cancel |without )(a t c |atc )?(speed |further speed )(restrictions?|limits?|control) /) || at(/^(resume|own|free|normal) (normal |own )?speed /) || at(/^speed (is )?(your|at your|own) (own )?(discretion|choice) /)) { put('spd', 'SN'); continue; }
    if (at(/^(reduce|increase|slow|slow down|maintain|minimum|maximum|continue|keep)?( to| back)? ?(minimum |maximum |approach |your |the )?speed (?=\d|to |for |at |of |or |won |maintain )/) || at(/^(reduce|increase|slow)( down)?( to| back to)? (?=\d|to |for )/)) { const d = speed(); if (d) put('spd', 'S' + d); else miss.push('the speed'); continue; }
    if (sees(/^(maintain |keep |fly )?(to )?((\d |\d\d |\d\d\d |to |for |oh |o |won ){1,3})(knots|until|till) /) && !sees(/^(\d |to |for )?knots /)) { at(/^(maintain |keep |fly )/); const d = speed(); if (d) { put('spd', 'S' + d); continue; } i = z; }
    // ── levels
    if ((m = at(/^(?:continue |now |and |re ?cleared |stop )*(climb|descend|descent|down|up)(?: now| via the| via| further| initially| when ready| immediately)*(?: and maintain| maintain| to)*(?: altitude)? /))) {
      if (at(/^(sid|star|the sid|the star|procedure|arrival|departure|profile) /) && !sees(/^(to |maintain |fl |altitude )/)) continue;
      const l = level(); if (l && l.c) { put('alt', l.c); cmds.find(x => x.k === 'alt').up = m[1] === 'climb' || m[1] === 'up'; cmds.find(x => x.k === 'alt').v = l.v; } else if (!/^(down|up)$/.test(m[1])) miss.push('the level'); continue; }
    if (at(/^(maintain|altitude|fl) /)) { i = z; const bare = at(/^maintain /) && sees(/^((\d ?){3}|\d\d\d?) (?!thousand|hundred|feet|\d)/); const l = level();
      // "maintain 220" and then a word that isn't one: knots or a level, it can't be told
      if (bare && l && l.c && t[i] && !VC_VOCAB.has(t[i]) && !vcNum(t[i])) { miss.push(`${bare[1].replace(/ /g, '')} what, knots or a level`); i++; continue; }
      if (l && l.c) { put('alt', l.c); continue; } i = z + 1; if (t[z] !== 'maintain') miss.push('the level'); continue; }
    if (air && !cmds.some(x => x.k === 'alt') && sees(/^(\d+ |for |to )((thousand |hundred )(\d hundred )?)?feet /) && !sees(/^\d{1,2} feet/)) { const l = level(); if (l && l.c && l.v >= 1000) { put('alt', l.c); continue; } i = z; }
    // ── where to go
    if (at(/^((cleared |re ?cleared )(via |to join |join )?|via |join )(the )?(?=(\w+ ){1,4}arrival )/)) { const j = t.indexOf('arrival', i), said = t.slice(i, j).map(x => vcLetter(x) || x).join(''), L = ac ? g(() => starChoices(ac), []) : [];
      let b = null, bs = 0.65; for (const c of L) { const f = g(() => vcTokens((typeof starSpoken === 'function' && starSpoken(c.name)) || c.name), []).map(x => vcLetter(x) || x).join(''); const s = vcLike(said.toLowerCase(), f.toLowerCase()) - ((said.match(/\d+/) || [])[0] === (f.match(/\d+/) || [])[0] ? 0 : 0.2); if (s > bs) { bs = s; b = c; } }
      i = j + 1; if (b) put('STAR', 'STAR ' + String(b.name).toUpperCase().replace(/\s+/g, '')); else miss.push('the arrival'); continue; }
    if (at(/^(?:proceed |route |routing |own navigation |resume own navigation |resume |cleared |now |fly |when ready |continue |go |turn )*(?:left |right )?direct (?:to |for |the |too )*/)) { const f = vcFixName(t, i, ac); if (f) { put('DCT', 'DCT ' + f.id); i = f.end; } else { miss.push(t[i] ? `the fix “${t[i]}”` : 'the fix'); if (t[i] && !VC_START.has(t[i])) i++; } continue; }
    if (at(/^resume own navigation (to |for )?/) || at(/^own navigation (to |for )?/)) { const f = vcFixName(t, i, ac); if (f) { put('DCT', 'DCT ' + f.id); i = f.end; } continue; }
    // ── take-off, line-up, landing: the cancellations first
    if (at(/^((hold|stop) (your )?(position|immediately) )?(and )?(i )?cancel (the |your )?(takeoff|lineup|landing|line up)( and wait)?( clearance)? /)) { put('CXL', 'CXL'); at(/^(i )?(cancel|say again) (the )?(takeoff|lineup|landing)?( clearance)? ?/); continue; }
    if (at(/^(cleared|clear) (?=(for |the |an |a |immediate |immediately |to )*takeoff )(for |the |an |a |immediate |immediately |to )*takeoff /) || at(/^immediate takeoff /)) { put('CTO', 'CTO'); continue; }
    if (at(/^(expect|expedite|ready|be ready|when ready)( for| your)?( an)?( immediate)? (takeoff|departure) /) && !dep) continue;
    if (at(/^(cleared|clear) (to |the |2 |for )*land(ing)? /) || at(/^(cleared to land|continue landing) /)) { put('CTL', 'CTL'); continue; }
    if (at(/^(cleared |clear )?(for |to |a |the )*touch and go /)) { put('CTL', cct ? 'TG' : 'CTL'); continue; }
    if (at(/^(cleared |clear )?(for |to |a |the )*low (approach|pass) /)) { if (cct) put('CTL', 'LOW'); continue; }
    if (at(/^(go ?around|goaround)( now| immediately)* /)) { put('GA', 'GA'); continue; }
    if (at(/^(via \w+ )?lineup( and wait| and hold| runway \w+ ?\w*)? ?/) && (i > z)) { put('LU', 'LU'); if (/^runway$/.test(t[i-2] || '') || t.slice(z, i).includes('runway')) { i = t.indexOf('runway', z) + 1; runway(); at(/^and wait /); } at(/^(and )?wait( behind)? /); if (at(/^via /)) { const p = vcPlace(t, i, 'hold'); if (p) i = p.end; } continue; }
    if (at(/^(position|taxi into position) and hold /)) { put('LU', 'LU'); continue; }
    // ── approaches
    if (at(/^(expect(ed)? approach time|expect approach (at|time)|e a t|onward clearance( time)?)( is| at)? ?/)) { const d = digits(4, x => +x.slice(0, 2) < 24 && +x.slice(2) < 60); put('EAT', 'EAT' + (d ? ' ' + d : '')); continue; }
    if (sees(/^(cleared|clear|expect|vectors|vectoring|this will be|radar vectors|continue|intercept|establish|join|re ?cleared|report established|you are cleared)( \w+){0,6} (approach|ils|localizer|rnp|rnav|sra|visual|glide|glidepath) /) || sees(/^(ils|rnp|rnav|localizer|visual) (approach |runway |\d)/) || sees(/^expect( \w+){0,3} runway /)) {
      const first = t[i], W = /^(cleared|clear|expect|vectors|vectoring|radar|this|will|be|for|to|the|a|an|on|and|established|establish|intercept|join|continue|recleared|re|report|you|are|ils|localizer|glide|glidepath|path|slope|dme|rnp|rnav|visual|sra|surveillance|approach|straight|in|category|cat|full|procedure|gps|x|y|z|xray|yankee|zulu|ar|authorisation|required|circling|circle|4|via)$/;
      let rw = null, v = null, type = false, app = false; while (i < t.length) { const w = t[i];
        if (w === 'runway' || ((type || app) && (vcNum(w) || (vcLoose(w) && (vcNum(t[i+1]) || /^(left|right|center)$/.test(t[i+1] || ''))))) && !rw) { if (w === 'runway') i++; const r = vcRunway(t, i, prefRw); if (r && (r.rw || w === 'runway')) { i = r.end; rw = r; continue; } if (w === 'runway') continue; break; }
        if (/^(cleared|clear|to)$/.test(w) && i > z && t[i+1] && /^(to|land|for)$/.test(t[i+1]) && /^(to land|land|for takeoff)/.test(t.slice(i + (w === 'to' ? 0 : 1)).join(' '))) break;
        if (/^(intercept|join|continue|expect|report)$/.test(w) && i > z) break; if (/^(left|right)$/.test(w) || !W.test(w)) { if (!app && !VC_START.has(w) && !vcNum(w) && t.slice(i + 1, i + 4).includes('approach')) { i++; continue; } if (app && !rw && t[i+1] === 'runway') { i++; continue; } break; }
        if (/^(ils|localizer|rnp|rnav|visual|sra|surveillance)$/.test(w)) type = true; if (w === 'approach') app = true;
        if (/^(rnp|rnav)$/.test(w)) v = v || 'RNP'; if (v && /^(x|y|z|xray|yankee|zulu)$/.test(w)) v = 'RNP' + (PHONW[w] || w.toUpperCase()); i++; }
      if (/^(report|continue)$/.test(first)) continue;
      const exp = /^(expect|vectors|vectoring|radar)$/.test(first);
      if (!type && !app && !(exp && rw)) { i = Math.max(i, z + 1); continue; }
      if (rw && !rw.rw) { miss.push(`runway “${rw.said}”`); continue; }
      if (exp) { if (rw || rwSaid) put('APP', 'EXP ' + (rw ? rw.rw : rwSaid)); continue; }
      if (rw) rwSaid = null; put('APP', 'APP' + (rw ? ' ' + rw.rw : rwSaid ? ' ' + rwSaid : '') + (v && g(() => APT.rnp, null) ? ' ' + v : '')); rwSaid = null; continue; }
    if (at(/^(expect|your) (start ?up|start|startup|push|pushback|tsat)( approval)?( time| at| is)* /) || at(/^(tsat|target start|start ?up (delayed|delay)|startup (delayed|delay))( up)?( time| is)* /)) { digits(4); put('TSAT', 'TSAT'); continue; }
    if (dep && !air && at(/^(departures? (are |is )?(stopped|suspended|delayed)|expect (a )?(departure|delays?|further)|ground stop|there is a delay|delay|your slot)( \w+){0,8} /)) { put('DLY', 'DLY'); continue; }
    if (at(/^expect further clearance( \w+){0,4} /)) continue;
    // ── the clearance on stand
    if (dep && !air && ac && ac.state === 'PARKED' && (at(/^(cleared|clear|re ?cleared) (to|via|as filed|for|the) /) || at(/^(clearance|a t c clearance|atc clearance)( is)?( approved| available)? /))) {
      const rest = t.slice(i).join(' ') + ' ', sq = /squawk ((?:\d+ |to |for ){1,4})/.exec(rest); let c = 'CLR';
      const sv = sq && sq[1].trim().split(' ').map(vcLoose).join(''), al = /(?:climb|maintain|altitude|initially) .*/.exec(rest);
      if (al) { const keep = i; i = t.indexOf(al[0].split(' ')[0], i); at(/^(climb|maintain|altitude|initially|initial|and|via|the|sid|to) /); at(/^(climb |maintain |and |initially |to |sid )+/); const l = level(); i = keep; if (l && l.c && l.v !== g(() => sidTop(ac), l.v)) c += ' A' + l.v/100; }
      if (/^[0-7]{4}$/.test(sv || '') && sv !== String(ac.sqk)) c += ' SQK ' + sv;
      const pb = t.findIndex((w, q) => q >= i && /^(pushback|startup)$/.test(w) && !/when ready/.test(t.slice(Math.max(0, q - 4), q).join(' '))); put('CLR', c);
      if (pb >= 0) { cmds.pop(); i = pb; } else i = t.length; continue; }
    // ── on the ground
    if ((m = at(/^(?:cleared |for |the |your )*(?:push(?:back)?|startup|start)(?: and| or| the| pushback| startup| push| start| is| are)*(?: approved| to| at your discretion)? /)) || (dep && !air && (m = at(/^(?:approved )?facing (?=north|south|east|west)/) ) && (i = z, m))) {
      const r = t.slice(i, i + 9).join(' ') + ' ', f = /(facing|nose|face|to the|towards|tail)(?: the| to| is)* (north|south|east|west)(?: ?(east|west))? /.exec(r), stop = r.search(/ (taxi|contact|hold|via) /); let d = '';
      if (f && (stop < 0 || f.index < stop + 1)) { d = f[2][0].toUpperCase() + (f[3] && /north|south/.test(f[2]) ? f[3][0].toUpperCase() : ''); if (f[1] === 'tail') d = [...d].map(c => ({ N: 'S', S: 'N', E: 'W', W: 'E' }[c])).join(''); i += r.slice(0, f.index + f[0].length).trim().split(' ').length; }
      if (/not approved|denied/.test(r)) continue; if (!d && /^((approved|and|a|the) )*(facing|face|nose|tail) /.test(r)) { miss.push('which way to face'); continue; }
      if (!d && t.slice(i, i + 6).filter(w => !NOISE.test(w) && !VC_VOCAB.has(w)).length >= 2) { miss.push('which way to face'); continue; } put('PUSH', 'PUSH' + (d ? ' ' + d : '')); at(/^approved /); continue; }
    if (at(/^(pull (forward|back|ahead)|tow (it )?back|cancel (the )?pushback)( onto| on| to)*( the| your)?( stand| gate| bay)? ?/)) { put('PUSH', 'PULL'); continue; }
    if (at(/^(taxi )?(to )?(the )?(deice|deicing)( pad| approved| area| stand)* /)) { put('DEICE', 'DEICE'); continue; }
    if (at(/^follow (me|the|that|a)?( \w+){0,2}? ?(car|vehicle|follow me|van|me) /)) { put('FOLLOW', 'FOLLOW'); continue; }
    if (at(/^(continue|resume|carry on)( with)?( the| your)? (taxi|taxiing|to taxi) (?!(to|via) )/) || (!air && ac && at(/^(continue|carry on|resume) $/))) { put('RES', 'RES'); continue; }
    if (at(/^(tow (is )?approved|approved (to )?tow|continue (the |your )?tow|tow)( to)? ?/)) { let c = 'TOW'; const parts = vcTaxi(true); if (parts.hold) c += ' ' + parts.hold; if (parts.via.length) c += ' VIA ' + parts.via.join(' '); put('TOW', c); continue; }
    if (at(/^(continue |and |then )?(taxi|taxiing) /)) {
      const p = vcTaxi(false); let c = 'TAXI'; const isDep = ac ? ac.kind === 'DEP' : true;
      if (isDep) { if (!p.hold && p.via.length && !p.named) { const k = p.via[p.via.length-1]; if (HOLDS[k] && t.slice(z, i).includes('via') && g(() => APT.phr && APT.phr.taxiPop, null)) { p.hold = k; p.via.pop(); } } if (p.hold) c += ' ' + p.hold; }
      else if (p.stand) c += ' ' + p.stand; else if (p.hold) c += ' ' + p.hold;
      if (p.via.length) c += ' VIA ' + p.via.join(' ');
      if (p.named && !p.hold && !p.stand) { miss.push(p.named); continue; }
      if (miss.some(x => /^taxiway/.test(x))) continue;   // not sent off on a route with a taxiway missing
      put('TAXI', c); continue; }
    // "holding point golf one via juliett" with the taxi before it lost: where it is to go
    if (ac && !air && !cmds.some(x => x.k === 'TAXI') && sees(/^holding point /)) { const p = vcTaxi(false); if (p.hold) put('TAXI', 'TAXI ' + p.hold + (p.via.length ? ' VIA ' + p.via.join(' ') : '')); else miss.push(p.named || 'the holding point'); if (i === z) i++; continue; }
    if (at(/^(hold|stop|wait) (short|clear)( of)?( the)? ?/)) { if (at(/^runway /)) runway(); if (at(/^at /)) { const p = vcPlace(t, i, 'hold'); if (p) i = p.end; } if (!cmds.some(x => /^(TAXI|CROSS)$/.test(x.k)) && !air) put('HP', 'HP'); continue; }
    if (at(/^hold (your )?position /) || at(/^stop( now| immediately| there| taxi| taxiing| stop)* /)) { put('HP', ac && ac.state === 'TAKEOFF' ? 'STOP' : 'HP'); continue; }
    if (at(/^(abort|reject)( the)? takeoff /)) { put('HP', 'STOP'); continue; }
    if (at(/^(cross|crossing)( the)?( active)? /)) { at(/^(runway|and) /); const r = runway(); rwSaid = null; if (r && !r.rw) miss.push(`runway “${r.said}”`); else if (r || t.slice(z, i).includes('runway') || i >= t.length) put('CROSS' + (r ? r.rw : ''), 'CROSS' + (r ? ' ' + r.rw : '')); at(/^(at|via) /) && vcPlace(t, i, 'twy') && (i = vcPlace(t, i, 'twy').end); continue; }
    if (at(/^(vacate|exit(?= (via|at|left|right|runway|the runway|next|on) )|leave(?= (the )?runway )|turn off)( the)?( runway| next| first)*( left| right)?( (via|at|using|on|by|the|taxiway|next|to|fire|onto|exit))* /) || (arr && ac && /ROLL/.test(ac.state || '') && at(/^(take|next|first) (the )?(next |first )?(exit|left|right|turn) /))) {
      const p = vcPlace(t, i, 'twy') || vcPlace(t, i, 'hold'); if (p) { put('VAC', 'VAC ' + vcBase(p.ids)); i = p.end; }
      else { let e = '', j = i; while (j < t.length && j < i + 2 && vcLetter(t[j], true)) e += vcLetter(t[j++], true); if (e && vcNum(t[j]) && t[j].length < 3) e += t[j++]; if (e) i = j; else if (t[i] && !VC_START.has(t[i]) && !NOISE.test(t[i])) miss.push(`the exit “${t[i++]}”`); put('VAC', 'VAC' + (e ? ' ' + e : '')); } continue; }
    if ((m = at(/^(?:your |parking |assigned |to |on )*(?:stand|gate|bay|parking) (?:is |number |to )*(?!by)/))) { if (/^(auto|any)$/.test(t[i] || '')) { i++; put('STAND', 'STAND AUTO'); continue; } const p = vcPlace(t, i, 'stand'); if (p) { i = p.end; if (arr) put('STAND', 'STAND ' + p.ids[0]); } else if (t[i] && arr && (vcNum(t[i]) || vcLetter(t[i]))) { miss.push(`${m[0].trim()} ${t[i]}`); i++; } continue; }
    if (arr && ac && !cmds.length && /^(FINAL|ROLL|VACATING)/.test(ac.state || '') && at(/^via /)) { const p = vcPlace(t, i, 'twy'); if (p) { put('VAC', 'VAC ' + vcBase(p.ids)); i = p.end; } continue; }   // "(vacate) via bravo"
    // ── holding in the air
    if (!air && ac && at(/^(hold|holding|wait)( at)?( the)?( holding)?( point)? /)) { const p = vcPlace(t, i, 'hold'); if (p) i = p.end; if (!cmds.some(x => x.k === 'TAXI')) put('HP', 'HP'); continue; }
    if (at(/^(orbit|make (an |a |one )?(orbit|3 6 0|360|3 60))( to the)?( left| right)?( present position)? /)) { const s = t.slice(z, i).join(' '); put('HOLD', cct ? 'ORB' + (/left/.test(s) ? 'L' : /right/.test(s) ? 'R' : '') : 'HOLD'); continue; }
    if (at(/^(hold (in )?(your |the )?present position|hold where you are|enter the hold|join the hold|take up the hold)( at| over)? ?/)) { const f = i < t.length && /^(at|over)$/.test(t[i-1]) ? vcFixName(t, i, ac) : null; if (f) i = f.end; put('HOLD', 'HOLD' + (f ? ' ' + f.id : '')); continue; }
    if (at(/^(cleared (to |for )(the )?)?(hold|holding)( at| over| overhead| the| in| on)* ?/)) { const f = vcFixName(t, i, ac); if (f) { put('HOLD', 'HOLD ' + f.id); i = f.end; at(/^(as published|as charted|published hold) /); } else { if (t[i] && !VC_START.has(t[i]) && !NOISE.test(t[i]) && !vcNum(t[i])) { miss.push(`the fix “${t[i]}”`); i++; } else if (/^(at|over|overhead)$/.test(t[i-1])) miss.push('the fix'); else put('HOLD', 'HOLD'); } continue; }
    // ── the circuit
    if (cct) {
      if (at(/^(make (this |it )?(a )?)?full stop /)) { put('FS', 'FS'); continue; } if (at(/^extend( your)?( the)? ?(downwind)? ?/)) { put('EXT', 'EXT'); continue; } if (at(/^(turn )?(left |right )?base( now)? /)) { put('BASE', 'BASE'); continue; }
      if (at(/^(route |fly |go |proceed )?(to )?(the )?(dead ?side|dead side) /)) { put('DEAD', 'DEAD'); continue; } if (at(/^re ?join( the)?( circuit)?( crosswind)? /)) { put('REJOIN', 'REJOIN'); continue; }
      if (at(/^report( final)? /) || at(/^follow the( \w+){0,3} ?/)) { put('RF', 'RF'); continue; } if (at(/^(practice|practise) (ils|approach)( approved)? /)) { put('PILS', 'PILS'); continue; } if (at(/^(negative|no practice) /)) { put('PILS', 'NEG'); continue; }
    }
    // ── changing frequency
    if (at(/^(contact|monitor|call|over to|switch to|change to)( the| now)* /)) {
      const s0 = i; let fq = null, q = i, unit = false; for (; q < Math.min(t.length, i + 7); q++) { if (/^(tower|radar|director|approach|ground|departure|departures|control|arrival|arrivals|apron|centre|center|delivery)$/.test(t[q])) unit = true; if (vcLoose(t[q]) && (vcLoose(t[q]) + (vcLoose(t[q+1]) || '') + (vcLoose(t[q+2]) || '')).startsWith('1') && !(VC_LOOSE[t[q]] !== undefined && !vcLoose(t[q+1]))) break; if (VC_START.has(t[q]) && !/^(tower|approach|radar)$/.test(t[q])) break; }
      let j = q, d = '', dot = -1; while (j < t.length && d.replace('.', '').length < 6) { if (/^(decimal|point)$/.test(t[j]) && dot < 0 && d.length) { dot = d.length; j++; continue; } const c = vcLoose(t[j]); if (c == null) break; d += c; j++; }
      d = d.replace(/^(1\d\d)(\d)00(\d)$/, '$1$2' + '0$3'); if (dot === 3 || dot < 0 && d.length >= 4) fq = d.slice(0, 3) + '.' + (d.slice(3) || '0');
      if (fq && /^1[1-3]\d\.\d{1,3}$/.test(fq)) { i = j; const f = vcFreq(fq, ac); if (f) put('HO', 'HO ' + f); else miss.push(`the frequency “${fq}”`); } else if (unit || d || i >= t.length || /^(next|them|your)$/.test(t[i])) { i = d ? j : Math.max(q, s0); put('HO', 'HO'); } else if (t[z] !== 'call') { put('HO', 'HO'); } continue; }
    if (at(/^(good ?bye|frequency change (is )?approved|radar service terminated) /)) { if (/freq/.test(t[z])) put('HO', 'HO'); continue; }
    // ── the rest
    if (at(/^(request|requesting|need|call for) (a |the |your )?release /) || at(/^release /)) { put('REL', 'REL'); continue; } if (at(/^released /)) continue;
    if (at(/^(squawk )?ident /)) { put('IDENT', 'IDENT'); continue; } if (at(/^squawk ((\d+ |to |for |oh )*)/)) continue;
    if (at(/^(roger |copied |understood )?(your )?(mayday|pan|pan pan|emergency)( \w+){0,3} /)) { put('ROG', 'ROG'); continue; }
    if (at(/^((caution|report|reported|reporting) )?windshear( \w+){0,4} /)) { put('WS', 'WS'); continue; }
    if (at(/^(reading|read|i read|ive got) you (\w+ ?){0,4}/) || at(/^(readability|reading) (\d|five|for) /) || at(/^(radio check|loud and clear)( \w+){0,4} /)) { put('RC', 'RC'); i = t.length; continue; }
    if (at(/^((that|your|the) )?readback (is )?correct /) || at(/^(that is|thats) correct /) || (t.length <= 1 && at(/^correct /))) { put('RBC', 'RBC'); continue; }
    if (at(/^no (need to )?readbacks?( is| are)? ?(required|needed|necessary)? /)) { put('NORB', 'NORB'); continue; } if (at(/^readbacks?( are)? required /)) { put('NORB', 'RB'); continue; }
    if (at(/^(no atis|here is the weather|the weather is|weather (is|as follows)|current weather)( \w+)* /)) { put('WX', 'WX'); continue; }
    if (at(/^report ((?!(turn|climb|descend|contact|cleared|reduce|speed|taxi) )\w+ ){1,4}/)) continue;
    if (at(/^runway /)) { runway(); continue; }
    if (!NOISE.test(t[i])) skipped.push(t[i]); i++;
  }
  function vcTaxi(tow){
    const o = { via: [], hold: null, stand: null, named: null }; let guard = 0;
    while (i < t.length && guard++ < 12) {
      if (at(/^(to |the |a |now |and |proceed |straight |ahead )+(?!$)/) && 0) continue;
      if (at(/^(hold|holding)( at| on)? (?=\w+)(?!short|position)/) || at(/^(holding point|point|hold short( of)? (?!runway)|intermediate holding point)( of)? ?/)) { at(/^(at |the |point |of )+/); let p = vcPlace(t, i, 'hold'); if (!p && t[i] && !VC_START.has(t[i]) && !vcNum(t[i]) && (p = vcPlace(t, i + 1, 'hold'))) i++; if (p) { o.hold = holdId(p.ids).replace(/~\d+$/, m => HOLDS[holdId(p.ids)] && !HOLDS[holdId(p.ids).replace(/~\d+$/, '')] ? m : ''); i = p.end; o.named = o.named || 'hold'; } else { if (!o.hold) o.named = t[i] && !VC_START.has(t[i]) ? `holding point “${t[i]}”` : 'the holding point'; if (t[i] && !VC_START.has(t[i])) i++; } continue; }
      if (at(/^(stand|gate|bay|parking|spot)( number| stand)? /)) { const p = vcPlace(t, i, 'stand'); if (p) { o.stand = p.ids[0]; i = p.end; o.named = o.named || 'stand'; } else { o.named = `stand “${t[i] || ''}”`; if (t[i] && !VC_START.has(t[i])) i++; } continue; }
      if (at(/^via /)) { o.via.push(...vias()); continue; }
      if (at(/^hold short( of)?( the)? /)) { if (at(/^runway /)) { runway(); rwSaid = null; } continue; }
      if (at(/^runway /)) { const r = runway(); if (r && r.rw && dep && ac && !tow && r.rw !== prefRw && !o.hold) { /* another runway than planned: its holding point has to be named */ } rwSaid = null; continue; }
      if (at(/^(q n h|qnh|altimeter) ((\d+ |decimal |to |for )*)/)) continue;
      if (/^(to|the|a|and|now|your|proceed|please|left|right|full|length)$/.test(t[i])) { if (/^(left|right)$/.test(t[i]) && /^(on|onto|via)$/.test(t[i+1] || '') === false) break; i++; continue; }
      if (VC_START.has(t[i])) break;
      if (!o.hold && !o.stand && !o.via.length) {
        const h = ac && ac.kind === 'ARR' ? null : vcPlace(t, i, 'hold'), s = vcPlace(t, i, 'stand');
        if (h) { o.hold = vcBase([holdId(h.ids)]); i = h.end; continue; } if (s && (!ac || ac.kind === 'ARR')) { o.stand = s.ids[0]; i = s.end; continue; }
        if (t[i-1] === 'to' && !NOISE.test(t[i])) o.named = `where to, “${t[i]}”`;
      }
      break;
    }
    if (o.named === 'hold' || o.named === 'stand') o.named = null; return o;
  }
  // said together with a runway that isn't the flight's
  let clash = null;
  if (ac && rwSaid && cmds.some(x => /^(CTL|CTO|LU)$/.test(x.k)) && prefRw && rwSaid !== prefRw && !cct) clash = [rwSaid, prefRw];
  if (cmds.some(x => x.k === 'TAXI')) { const s = cmds.findIndex(x => x.k === 'STAND'); if (s >= 0 && !/ /.test(cmds.find(x => x.k === 'TAXI').c)) { cmds.find(x => x.k === 'TAXI').c = 'TAXI ' + cmds[s].c.slice(6); cmds.splice(s, 1); } }
  if (cmds.some(x => /^(CTO|LU)$/.test(x.k)) && cmds.some(x => x.k === 'HP') || cmds.some(x => x.k === 'CXL')) for (const k of ['HP', 'CTO', 'LU']) { const q = cmds.findIndex(x => x.k === k); if (q >= 0 && (k === 'HP' || cmds.some(x => x.k === 'CXL'))) cmds.splice(q, 1); }
  // flying instructions first, so an approach clearance joins from the new heading
  const ORD = { hdg: 0, alt: 1, spd: 2, STAR: 3, DCT: 3 }; cmds.sort((a, b) => (ORD[a.k] ?? 5) - (ORD[b.k] ?? 5));
  return { cmds, miss, skipped, clash, before: (before || []).filter(w => !/^(fl|turn|flying|runway)$/.test(w)) };
}
const vcBase = ids => { const b = ids.find(x => !/[~@]/.test(x)) || ids[0], n = b.replace(/~\d+$/, ''); return PHON[n] || HOLDS[n] || IHPS[n] ? n : b; };
// the frequency heard, put right when it is one digit off the one this flight goes to (the recogniser's slip, as no unit
// here has it); another unit's frequency is taken as said, and one nobody has is asked again
function vcFreq(f, ac){
  try {
    const u = ac.kind === 'DEP' ? (ac.freq === 'TWR' ? APT.depRadar || APT.radar : NEXT_UNIT[ac.gate]) : APT.tower, want = u[1]; if (+f === +want) return want;
    const known = [APT.tower, APT.radar, ...(APT.gndUnits || [APT.gnd]), APT.depRadar, ...Object.values(NEXT_UNIT)].filter(Boolean).some(x => +x[1] === +f); if (known) return f;
    const a = f.replace('.', '').padEnd(6, '0'), b = want.replace('.', '').padEnd(6, '0'); let bad = 0; for (let i = 0; i < 6; i++) if (a[i] !== b[i]) bad++;
    return bad <= 1 || b.startsWith(f.replace('.', '')) ? want : null;
  } catch (e) { return f; }
}

// ── one transmission ──
// { ac, id, cmd, why, miss, skipped, score }: ac or id (a vehicle, VFR traffic) is who it was for; why says what was wrong
function vcRead(raw){
  let t = vcTokens(raw); const none = { ac: null, cmd: '', miss: [], skipped: [], score: -9 }; if (!t.length) return none;
  // "disregard": nothing before it counts
  { const d = t.lastIndexOf('disregard'); if (d >= 0) { const cs = vcCallsign(t, true); t = [...(cs && cs.hit && cs.end <= d ? t.slice(0, cs.end) : []), ...t.slice(d + 1)]; if (!t.length || cs && t.length <= cs.end) return { ...none, why: 'disregarded', score: 0 }; } }
  let cs = vcCallsign(t, true), body = t, why = null, late = false;
  if (!cs) { const f = vcFix(t); const c2 = vcCallsign(f, true); if (c2) { cs = c2; t = body = f; } }
  if (cs && cs.hit) body = [...(cs.rest ? [cs.rest] : []), ...t.slice(cs.end)];
  body = vcFix(body);
  if (!cs) {
    const k = body.findIndex(w => VC_START.has(w)), head = k < 0 ? body : body.slice(0, k);
    // the callsign last ("turn left heading 250, Speedbird 492"): only by its name
    if (k === 0) for (let s = 1; s < t.length; s++) { if (vcNum(t[s])) continue; const c = vcCallsign(t, true, s, 0); if (c && c.hit && c.tel >= 0.8 && c.end >= t.length - 1) { cs = c; late = true; body = vcFix(t.slice(0, s)); break; } }
    if (!cs) {
      // a callsign was said, but no flight here has it
      const named = head.length && Object.keys({ ...VC_TELX, ...TEL }).find(c => vcNames(c).some(n => [1, 2, 3].some(q => { if (q > head.length) return false; const w = head.slice(0, q), h = w.join(''); return h.length >= 4 && (vcNum(head[q]) || !w.every(x => VC_VOCAB.has(x))) && vcLike(h, n) >= 0.8; })));
      const nd = head.filter(vcNum).join('').length;
      if (named || nd >= 2 || head.length >= 3 && head.filter(w => vcLetter(w)).length >= 3) {
        const mates = named ? S.acs.filter(a => vcWork(a) && a.cs.startsWith(named)) : [];
        if (named && !nd && mates.length === 1) { cs = { hit: { ac: mates[0], id: mates[0].cs }, score: 0.7 }; body = body.slice(Math.max(k, 0)); }
        else { why = 'callsign'; body = body.slice(Math.max(k, 0)); }
      }
    }
  }
  if (cs && cs.clash) { why = 'clash'; const k = body.findIndex(w => VC_START.has(w)); body = k < 0 ? [] : body.slice(k); }
  const hit = cs && cs.hit, ac = hit ? hit.ac || null : null, tgt = ac || (why || (hit && hit.ext) ? null : S.sel);
  // "correction": what follows replaces the same instruction given before it; a bare number replaces the last number
  for (let c; (c = body.findIndex(w => w === 'correction' || w === 'corrections')) >= 0;) {
    const a = body.slice(0, c), b = body.slice(c + 1); if (b.length && (vcNum(b[0]) || vcLoose(b[0]) && !VC_START.has(b[1]) || b[0] === 'fl')) { while (a.length && (vcNum(a[a.length-1]) || /^(thousand|hundred|feet|degrees|knots|left|right|center|decimal|fl)$/.test(a[a.length-1]))) { const w = a.pop(); if (/^(left|right)$/.test(w) && !vcNum(a[a.length-1])) { a.push(w); break; } } } body = [...a, ...b];
  }
  if (hit && hit.ext) {
    const s = ' ' + body.join(' ') + ' '; let cmd = '';
    if (hit.ext === 'vfr') cmd = / (orbit|hold|remain|stand by|standby) /.test(s) ? 'HOLD' : / special /.test(s) || / s v f r /.test(s) ? 'SVFR' : / (cleared|cross|transit|approved) /.test(s) ? 'CROSS' : '';
    else if (/ (inspect|inspection|check) /.test(s)) { const r = / runway /.test(s) ? vcRunway(body, body.lastIndexOf('runway') + 1, S.rwy) : null; cmd = 'CHECK' + (r && r.rw ? ' ' + r.rw : ''); }
    else cmd = / (hold|wait|stop|negative|standby|stand by) /.test(s) ? 'HOLD' : / (approved|approve|cross|proceed|cleared|enter|go|affirm|continue) /.test(s) ? 'GO' : '';
    return { ac: null, id: hit.id, cmd, miss: [], skipped: [], score: cs.score*3 + (cmd ? 1 : 0), cs };
  }
  const p = vcParse(body, tgt), cmd = p.cmds.map(x => x.c).join(' ');
  if (p.clash) why = why || 'runway';
  if (!hit && !why && (p.before.length || /^([b-hj-z]|in|on|of|it|its|is)$/.test(t[0]) && VC_START.has(body[1]))) why = 'callsign';   // something was said before the instruction, and it wasn't one: a callsign not made out
  // how much sense it makes for this flight: for choosing among the recogniser's guesses
  let odd = 0; if (tgt) for (const x of p.cmds) {
    const airCmd = /^(hdg|alt|spd|DCT|APP|HOLD|CTL|GA|HO|STAR)$/.test(x.k), gndCmd = /^(TAXI|PUSH|LU|CTO|CROSS.*|RES|HP|TOW|CLR|FOLLOW|DEICE)$/.test(x.k);
    if (tgt.airborne ? gndCmd : airCmd) odd++; if (tgt.kind === 'ARR' ? /^(LU|CTO|PUSH|CLR|REL)$/.test(x.k) : /^(CTL|APP|VAC|STAND)$/.test(x.k)) odd++;
    if (x.k === 'alt' && tgt.alt && (x.up ? x.v < tgt.alt - 200 : x.up === false && x.v > tgt.alt + 200)) odd += 0.5;
  }
  return { ac, cmd, miss: p.miss, skipped: p.skipped, clash: p.clash, near: cs && cs.clash, why, cs, late, tgt,
    score: (hit ? cs.score*3 : why ? -1 : 0.5) + Math.min(3, p.cmds.length) - p.miss.length - p.skipped.length*0.25 - odd };
}
// the best reading of the recogniser's guesses (first guess first)
function vcBest(guesses){
  let best = null; guesses.forEach((g, i) => { const r = vcRead(g); r.text = g; r.score -= i*0.06; if (!best || r.score > best.score) best = r; });
  return best;
}
function phraseToCmd(raw){ const r = vcBest([].concat(raw)); return r || { ac: null, cmd: '' }; }
window.__phrase = phraseToCmd;
