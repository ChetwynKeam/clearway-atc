// ═════════════════════════ Nice Côte d'Azur (LFMN) airport profile ═════════════════════════
// Everything the Clearway engine needs to know that is true only of Nice. Sources: French AIP (SIA, AIRAC 24 DEC 2026): AD 2 LFMN
// text (runways, frequencies, use of the runways and stands), the RNAV STARs, RNAV SIDs for 04 and 22 and their coding tables, the
// ILS Z 04L and 04R, RNP A with VPT A (04), RNP D with VPT D (22) and RNP Z (AR) 22R charts and coding tables; the helicopter chart
// VAC HEL AD 3 LFMN (the two FATOs, the stands, the visual routes); OpenStreetMap for the taxiways and buildings (lfmn-ground.js);
// avionio.com's boards for the traffic (tools/lfmn/make_timetable.py). Positions are lat/lon (WGS84); variation 3°E.
// Nice stands on a platform built out into the sea: two parallel runways 310 m apart, 04L/22R beside the terminals and 04R/22L on
// the sea side. The airport runs them "the other way round": arrivals land on the inner runway (04L or 22R), departures leave from
// the outer one (04R or 22L), crossing the inner one on the way. In good weather both directions are flown to a visual circuit over
// the sea, round the Cap d'Antibes (04) or the Cap Ferrat (22), off an RNP approach (A or D); below that, the ILS 04L or the RNP Z
// (AR) 22R. South of the runways is the heliport, with two FATOs and the Monaco shuttle.
// Plain data plus a few small functions; lfmn-engine.js turns it into the engine's globals.

const LFMN = (() => {
  const ll = s => { const m = s.match(/^(\d{2,3})(\d{2})(\d{2}(?:\.\d+)?)([NSEW])$/), v = +m[1] + m[2]/60 + m[3]/3600; return /[SW]/.test(m[4]) ? -v : v; };
  const P = (lat, lon) => [ll(lat), ll(lon)];

  // ── fixes: the STARs, SIDs and approaches, from their coding tables (AD 2 LFMN DATA 02 and 03) and ENR 4.4
  const FIX = {
    ABDIL: [44.15250, 5.34194], ABLAK: [43.50139, 5.43833], ABILI: [43.56778, 5.67472], AMFOU: [43.59583, 6.10111], AMGEL: [43.83206, 7.37464],
    AMIRO: [43.94103, 6.74803], BADOD: [44.21369, 6.52878], BARSO: [44.14361, 6.89036], BASIP: [43.89222, 7.96167], BIRGO: [43.39167, 6.11972],
    BISBO: [43.46233, 7.16347], BODRU: [44.20861, 6.37778], BORDI: [44.02306, 7.75194], CUERS: [43.22611, 6.13444], DOTIG: [44.15639, 5.50111],
    EPOLO: [42.88278, 6.53472], GAPDO: [44.21444, 7.15114], GIROL: [44.07128, 5.45467], IRMAR: [44.80000, 6.79044], KERIT: [43.34222, 8.59278],
    KESAK: [43.30078, 8.10267], LANKO: [43.22722, 6.01444], LEMPU: [43.47014, 6.95539], LONSU: [42.77686, 8.02397], MERLU: [43.08000, 7.79333],
    MIKRU: [43.67936, 7.54528], NANAX: [43.58064, 7.49081], NERAS: [43.41575, 7.82428], NISAR: [44.49528, 5.07139], OKTET: [44.48500, 6.56950],
    OMARD: [43.10472, 7.59111], ORKAC: [43.61000, 7.12778], OTOKE: [43.52856, 8.12811], OZMIC: [43.59967, 8.21439], PERUS: [44.15333, 6.10333],
    RAPOT: [43.46506, 6.95386], RESBO: [43.17722, 6.95944], RUBAS: [42.37694, 6.56889], RUBIT: [43.22222, 6.41222], SODRI: [43.01306, 8.37194],
    SOTOX: [43.49853, 7.51047], TIPIK: [43.50389, 6.43444], TIVNO: [43.77889, 7.78361], TUPOX: [43.97583, 5.40306], TURIL: [43.22675, 6.02378],
    USANO: [43.73425, 7.71386], VAREK: [42.31306, 7.98056], VEDIK: [43.85722, 5.82333], VEVAR: [44.80000, 7.01250], XIRBI: [44.37278, 5.26556],
    // the waypoints of the procedures (MN…), their final approach fixes and missed approach points
    F04LZ: [43.50622, 7.00461], F04RZ: [43.50056, 7.00228], F22RZ: [43.65997, 7.33522], MN044: [43.59869, 7.34208], MN046: [43.52050, 7.38181],
    MN047: [43.60964, 7.32644], MN064: [43.53386, 7.26178], MN140: [43.41828, 7.11097], MN141: [43.46653, 6.79756], MN147: [43.51589, 7.32875],
    MN148: [43.52928, 7.27861], MN149: [43.67414, 7.48717], MN150: [43.42403, 7.22386], MN151: [43.47611, 7.53614], MN221: [43.60819, 7.14417],
    MN222: [43.60569, 7.14614], MN223: [43.55547, 7.18606], MN224: [43.50233, 7.16647], MN226: [43.52603, 7.04639], MN228: [43.64108, 7.01753],
    MN232: [43.47353, 7.31172], MN246: [43.53322, 7.29989], MN248: [43.56603, 7.42347], MN260: [43.46767, 7.35592], MN261: [43.41833, 7.11117],
    MN270: [43.50700, 7.67036], MN271: [43.59100, 7.77256], MN404: [43.38081, 7.53856], MN412: [43.46756, 7.29783], MN414: [43.33706, 7.74925],
    MN422: [43.28122, 7.29119], MN440: [43.45969, 6.84236], MN450: [43.38681, 6.95739], MN451: [43.41603, 7.28725], MN452: [43.44053, 7.57283],
    MN504: [43.39719, 7.45169], MN512: [43.25428, 7.62628], MN614: [43.59264, 7.38314], MN800: [43.36961, 7.93631], MN900: [43.68486, 7.28625],
    MN901: [43.68231, 7.24597], CMN01: [43.66617, 7.26822], FN04A: [43.51056, 7.15883], MN04A: [43.56211, 7.15389], FN22D: [43.60939, 7.43450],
    MN22D: [43.66681, 7.32178], IN22Z: [43.63044, 7.39322]
  };
  const NAV = {
    AZR: { name: 'Nice VOR/DME', freq: '109.65', p: P('433935.0N', '0071327.9E') },
    NIZ: { name: 'Nice DME', freq: '112.4', p: P('434614.3N', '0071515.8E') },
    MUS: { name: 'Mus NDB', freq: '428', p: P('432304.5N', '0063622.9E') },
    STP: { name: 'Saint-Tropez VOR/DME', freq: '116.5', p: P('431310.1N', '0063606.5E') },
    CNM: { name: 'Cannes DME', freq: '111.4', p: [43.5506, 6.9536] }
  };

  // ── runways (AD 2.12): both 45 m wide. The thresholds of 04L and 22R are displaced past 90 m starter extensions
  const RWY = {
    list: ['04L22R', '04R22L'], var: 3.0,
    thr: { '04L': P('433908.57N', '0071217.38E'), '22R': P('434005.44N', '0071335.60E'), '04R': P('433848.26N', '0071208.97E'), '22L': P('433956.19N', '0071342.40E') },
    elev: { '04L': 11, '22R': 10, '04R': 10, '22L': 11 }
  };
  // "doublet inversé": land on the inner runway, depart from the outer one; 04 is preferred for noise
  const CONFIGS = {
    '04': { land: '04L', dep: '04R', name: 'Runways 04' },
    '22': { land: '22R', dep: '22L', name: 'Runways 22' }
  };

  // ── STARs (RNAV): from the west to MUS, from the north and east to NERAS. Altitudes in feet where the tables give one
  const W = [['TIPIK', 12000], ['MUS', 8000]], E = [['MN800'], ['NERAS', 4000]];
  const STARS = {
    'NISAR 8R': { pts: [['NISAR', 34000], ['XIRBI', 32000], ['DOTIG'], ['VEDIK', 22000], ['AMFOU', 16000], ...W] },
    'NISAR 8T': { pts: [['NISAR', 34000], ['TUPOX', 26000], ['AMFOU', 16000], ...W] },
    'ABDIL 8R': { pts: [['ABDIL', 19000], ['GIROL'], ['AMFOU', 16000], ...W] },
    'PERUS 8R': { pts: [['PERUS', 19000], ['AMFOU', 16000], ...W] },
    'ABLAK 8R': { pts: [['ABLAK', 22000], ['ABILI'], ['AMFOU', 16000], ...W] },
    'BIRGO 8R': { pts: [['BIRGO', 11000], ['MUS', 8000]] },
    'VEVAR 8R': { pts: [['VEVAR'], ['GAPDO', 21000], ['AMGEL', 15000], ['MIKRU', 11000], ['OTOKE'], ...E] },
    'BORDI 8R': { pts: [['BORDI', 17000], ['AMGEL', 13000], ['MIKRU', 11000], ['OTOKE'], ...E] },
    'OZMIC 8R': { pts: [['OZMIC', 17000], ['OTOKE'], ...E] },
    'KERIT 8R': { pts: [['KERIT', 17000], ['KESAK'], ...E] },
    'SODRI 8R': { pts: [['SODRI'], ['KESAK'], ...E] },
    'LONSU 8R': { pts: [['LONSU', 17000], ['KESAK'], ...E] }
  };
  // the holds at the two initial approach fixes: MUS left-hand 147° mag at FL80 or above, NERAS right-hand 296° mag, 3,000 ft, 230 kt
  const HOLDS_AIR = {
    MUS: { inb: 150, turn: 'L', min: 8000, max: 14000, maxKt: 230 },
    NERAS: { inb: 299, turn: 'R', min: 4000, max: 14000, maxKt: 230 }
  };

  // ── approaches. In good weather RNP A (04) and RNP D (22) down to a point where the crew sees the airport, then the visual circuits
  // VPT A and VPT D along the coast; below that the ILS Z, and for 22R the RNP Z (AR), a curved final. `via`: from each initial fix.
  // The minima are category C's; the ceiling and visibility for the visual ones are the charts'
  const APPS = {
    'VPTA04L': { rwy: '04L', name: 'RNP A, visual 04L', short: 'RNP A', say: 'RNP Alfa approach, then visual Alfa runway 04 left', entry: 'BISBO', entryAlt: 3000, kind: 'A', mins: { vis: 9999, ceil: 2500 },
      via: { MUS: [['MN141', 7000], ['MN140', 4000]], NERAS: [['MN151', 4000], ['MN150', 4000]] }, missed: ['MN504', 'MN512', 'NERAS'], missAlt: 3000 },
    'VPTA04R': { rwy: '04R', name: 'RNP A, visual 04R', short: 'RNP A', say: 'RNP Alfa approach, then visual Alfa runway 04 right', entry: 'BISBO', entryAlt: 3000, kind: 'A', mins: { vis: 9999, ceil: 2500 },
      via: { MUS: [['MN141', 7000], ['MN140', 4000]], NERAS: [['MN151', 4000], ['MN150', 4000]] }, missed: ['MN504', 'MN512', 'NERAS'], missAlt: 3000 },
    'ILS04L': { rwy: '04L', name: 'ILS Z 04L', short: 'ILS', say: 'ILS Zulu approach runway 04 left', loc: 'NI', freq: '109.95', entry: 'LEMPU', entryAlt: 4000, kind: 'ILS', faf: 'F04LZ', mins: { vis: 1500, ceil: 380 },
      via: { MUS: [['MN440', 5000]], NERAS: [['MN452', 4000], ['MN451', 4000], ['MN450', 4000]] }, missed: ['MN614', 'NERAS'], missAlt: 3000 },
    'ILS04R': { rwy: '04R', name: 'ILS Z 04R', short: 'ILS', say: 'ILS Zulu approach runway 04 right', loc: 'NA', freq: '110.7', entry: 'RAPOT', entryAlt: 4000, kind: 'ILS', faf: 'F04RZ', mins: { vis: 1500, ceil: 380 },
      via: { MUS: [['MN440', 5000]], NERAS: [['MN452', 4000], ['MN451', 4000], ['MN450', 4000]] }, missed: ['MN614', 'NERAS'], missAlt: 3000 },
    'VPTD22R': { rwy: '22R', name: 'RNP D, visual 22R', short: 'RNP D', say: 'RNP Delta approach, then visual Delta runway 22 right', entry: 'NANAX', entryAlt: 3000, kind: 'D', mins: { vis: 5000, ceil: 1260 },
      via: { MUS: [['MN261', 8000], ['MN260', 7000], ['SOTOX', 5000]], NERAS: [['MN271', 4000], ['MN270', 4000], ['SOTOX', 4000]] }, missed: ['MN412', 'MN404', 'MN414', 'NERAS'], missAlt: 3000 },
    'VPTD22L': { rwy: '22L', name: 'RNP D, visual 22L', short: 'RNP D', say: 'RNP Delta approach, then visual Delta runway 22 left', entry: 'NANAX', entryAlt: 3000, kind: 'D', mins: { vis: 5000, ceil: 1260 },
      via: { MUS: [['MN261', 8000], ['MN260', 7000], ['SOTOX', 5000]], NERAS: [['MN271', 4000], ['MN270', 4000], ['SOTOX', 4000]] }, missed: ['MN412', 'MN404', 'MN414', 'NERAS'], missAlt: 3000 },
    'RNPZ22R': { rwy: '22R', name: 'RNP Z 22R', short: 'RNP Z', say: 'RNP Zulu approach runway 22 right', entry: 'NANAX', entryAlt: 3000, kind: 'Z', mins: { vis: 1700, ceil: 370 },
      via: { MUS: [['MN261', 8000], ['MN260', 7000], ['SOTOX', 5000]], NERAS: [['MN271', 4000], ['MN270', 4000], ['SOTOX', 4000]] }, missed: ['MN412', 'MN404', 'MN414', 'NERAS'], missAlt: 3000 },
    'RNPZ22L': { rwy: '22L', name: 'RNP Z 22L', short: 'RNP Z', say: 'RNP Zulu approach runway 22 left', entry: 'NANAX', entryAlt: 3000, kind: 'Z', mins: { vis: 1700, ceil: 370 },
      via: { MUS: [['MN261', 8000], ['MN260', 7000], ['SOTOX', 5000]], NERAS: [['MN271', 4000], ['MN270', 4000], ['SOTOX', 4000]] }, missed: ['MN412', 'MN404', 'MN414', 'NERAS'], missAlt: 3000 }
  };

  // ── SIDs (RNAV). 04: straight ahead to 412 ft, then right over the sea; 22: MN222 (off 22L) or MN221 (off 22R), then south-east. The A
  // and X ones are the jets', the B and Y ones the propeller aircraft's (their own way out below the jets). [fix, ft]; top: the initial climb
  const S4 = [['MN044'], ['MN148', 6000], ['RESBO']], E4 = [['MN044'], ['MN046', 6000], ['OMARD']], N4 = [['MN047'], ['MN064', 5500], ['ORKAC', 7000]];
  const S2 = [['MN223'], ['MN232', 6000], ['RESBO']], E2 = [['MN223'], ['MN232', 6000], ['OMARD']], N2 = [['MN223'], ['MN224'], ['MN226', 7000]];
  const P4 = [['MN044'], ['MN147', 6000], ['MN422']], P2 = [['MN223'], ['MN232', 6000], ['MN422']];
  const TAIL = { PERUS: ['AMIRO'], BODRU: ['AMIRO'], BADOD: ['AMIRO'], OKTET: ['AMIRO'], IRMAR: ['BARSO'], LANKO: ['STP', 'CUERS'], TURIL: ['STP', 'RUBIT'], EPOLO: [], RUBAS: [], VAREK: [], LONSU: ['MERLU'], SODRI: ['MERLU'] };
  const SAYF = { PERUS: 'Perus', BODRU: 'Bodru', BADOD: 'Badod', OKTET: 'Oktet', IRMAR: 'Irmar', LANKO: 'Lanko', TURIL: 'Turil', EPOLO: 'Epolo', RUBAS: 'Rubas', VAREK: 'Varek', LONSU: 'Lonsu', SODRI: 'Sodri', BASIP: 'Basip' };
  const SIDS = {}, NATOL = { A: 'Alfa', B: 'Bravo', X: 'X-ray', Y: 'Yankee' };
  const sid = (f, l, rw, pts, top) => { SIDS[f + '8' + l] = { rwy: rw, spoken: `${SAYF[f]} Eight ${NATOL[l]}`, pts: [...pts, [f]], top }; };
  for (const f in TAIL) { const t = TAIL[f].map(k => [k]), n = ['PERUS', 'BODRU', 'BADOD', 'OKTET', 'IRMAR'].includes(f), e = ['VAREK', 'LONSU', 'SODRI'].includes(f);
    sid(f, 'A', '04', [...(n ? N4 : e ? E4 : S4), ...t], n ? 13000 : 10000);
    sid(f, 'X', '22', [...(n ? f === 'IRMAR' ? [...N2, ['MN228']] : N2 : e ? E2 : S2), ...t], n ? 13000 : 10000);
    if (!n) { const mid = e ? [['OMARD']] : [['RESBO']]; sid(f, 'B', '04', [...P4, ...mid, ...t], 7000); sid(f, 'Y', '22', [...P2, ...mid, ...t], 7000); } }
  sid('BASIP', 'A', '04', [['MN149'], ['USANO'], ['TIVNO']], 10000);
  sid('BASIP', 'X', '22', [['MN223'], ['MN246'], ['MN248'], ['USANO'], ['TIVNO']], 10000);

  // ── where the traffic goes: the STAR an arrival flies and where the simulator picks it up, the SID of a departure, the next unit
  // (Marseille Control's sectors to the west and north, Milano and Roma beyond the boundary to the east)
  const DIR = {
    NW: { star: 'NISAR 8R', entry: 'DOTIG', alt: 24000, sid: 'BADOD', ctr: 'n', name: 'Paris, London, the Low Countries and the north-west' },
    N:  { star: 'VEVAR 8R', entry: 'GAPDO', alt: 21000, sid: 'IRMAR', ctr: 'n', name: 'Geneva, Zurich, Germany and Scandinavia' },
    NE: { star: 'BORDI 8R', entry: 'BORDI', alt: 17000, sid: 'BASIP', ctr: 'm', name: 'Milan, Austria, Poland and the Baltic' },
    E:  { star: 'KERIT 8R', entry: 'KERIT', alt: 17000, sid: 'SODRI', ctr: 'r', name: 'Rome, the Balkans, Turkey and the Gulf' },
    SE: { star: 'LONSU 8R', entry: 'LONSU', alt: 17000, sid: 'LONSU', ctr: 'r', name: 'Corsica, Naples and Tunis' },
    S:  { star: 'LONSU 8R', entry: 'LONSU', alt: 17000, sid: 'RUBAS', ctr: 's', name: 'Algeria and Sardinia' },
    SW: { star: 'ABLAK 8R', entry: 'ABLAK', alt: 20000, sid: 'TURIL', ctr: 's', name: 'Spain, Portugal and Morocco' },
    W:  { star: 'ABDIL 8R', entry: 'ABDIL', alt: 19000, sid: 'PERUS', ctr: 'w', name: 'Bordeaux, Nantes, Brittany and Ireland' }
  };
  const PLACE_DIR = {
    LFPG: 'NW', LFPO: 'NW', LFPB: 'NW', LFQQ: 'NW', EGLL: 'NW', EGKK: 'NW', EGGW: 'NW', EGSS: 'NW', EGLC: 'NW', EGLF: 'NW', EGCC: 'NW', EGBB: 'NW', EGGD: 'NW', EGPH: 'NW', EGPF: 'NW', EGPD: 'NW', EGNT: 'NW', EGAA: 'NW', EIDW: 'NW', EICK: 'W',
    EBBR: 'NW', EHAM: 'NW', ELLX: 'NW', LFLL: 'W', KJFK: 'NW', KEWR: 'NW', KTEB: 'NW', CYUL: 'NW', KATL: 'NW', KBOS: 'NW', KPHL: 'NW',
    LSGG: 'N', LSGS: 'N', LSZH: 'N', LFSB: 'N', LFST: 'N', EDDF: 'N', EDDK: 'N', EDDL: 'N', EDDH: 'N', EDDB: 'N', EKCH: 'N', ESSA: 'N', ENGM: 'N', ESGG: 'N', EFHK: 'N', BIKF: 'NW',
    EDDM: 'NE', LOWW: 'NE', LOWI: 'NE', LKPR: 'NE', EPWA: 'NE', EPKK: 'NE', EYVI: 'NE', EVRA: 'NE', EETN: 'NE', LHBP: 'NE', LIMC: 'NE', LIML: 'NE', LIPZ: 'NE', LIMJ: 'NE', UGTB: 'E',
    LIRF: 'E', LIRA: 'E', LYBE: 'E', LROP: 'E', LBSF: 'E', LTFM: 'E', LGAV: 'E', LGTS: 'E', LLBG: 'E', OMDB: 'E', OTHH: 'E', OLBA: 'E', OMAA: 'E', OERK: 'E', OKKK: 'E', LDSP: 'E', LDDU: 'E',
    LFKB: 'SE', LFKC: 'SE', LFKJ: 'S', LFKF: 'S', LIRN: 'SE', LICC: 'SE', LICJ: 'SE', LMML: 'SE', DTTA: 'SE', DTMB: 'SE', DTNH: 'SE', LIEO: 'S', LIEE: 'S', DAAG: 'S', DABC: 'S',
    LEBL: 'SW', LEMD: 'SW', LEMG: 'SW', LEZL: 'SW', LEVC: 'SW', LEPA: 'SW', LEIB: 'SW', LPPT: 'SW', LPPR: 'SW', LPFR: 'SW', GMMX: 'SW', GMMN: 'SW', GOBD: 'SW', GCLP: 'SW', GCTS: 'SW',
    LFBD: 'W', LFBO: 'W', LFRS: 'W', LFRN: 'W', LFML: 'W', LFBZ: 'W'
  };
  const dirFor = icao => DIR[PLACE_DIR[icao] || 'NW'];

  // ── units (AD 2.18). Nice Approach has a western controller at MUS, an eastern one at NERAS and an intermediate (vectoring) one; one
  // position works them here. The helicopters have a Tower frequency of their own
  const UNITS = {
    atis: { name: 'Nice ATIS', freq: '136.580' }, del: { name: 'Nice Delivery', freq: '121.780' }, gnd: { name: 'Nice Ground', freq: '121.705' }, twr: { name: 'Nice Tower', freq: '118.705' },
    app: { name: 'Nice Approach', freq: '134.475', alt: ['124.180', '128.205'] }, dep: { name: 'Nice Departure', freq: '130.830' }, heli: { name: 'Nice Tower', freq: '122.380' },
    info: { name: 'Nice Information', freq: '122.930' }
  };
  const CTR = { n: ['Marseille Control', '127.905'], w: ['Marseille Control', '128.855'], s: ['Marseille Control', '133.425'], m: ['Milano Control', '125.900'], r: ['Marseille Control', '132.300'] };
  const TA = 5000, TZ = 'Europe/Paris';
  const ALTERNATES = [['Marseille', 'LFML', 'TURIL'], ['Genoa', 'LIMJ', 'USANO'], ['Lyon', 'LFLL', 'PERUS']];
  // the control zone (ENR 2.1): the surface to 3,500 ft
  const AIRSPACE = [{ name: 'CTR', base: 0, pts: [P('434506N', '0072600E'), P('433632N', '0072600E'), P('432944N', '0070937E'), P('432910N', '0070718E'), P('433134N', '0070719E'), P('433253N', '0070653E'),
    ['arc', P('433311N', '0070541E'), P('433342N', '0070438E'), -1], P('433218N', '0070312E'), P('433832N', '0070000E'), P('434506N', '0071644E')] }];

  // ── helicopters (VAC HEL AD 3 LFMN): the points of the visual routes, and the routes in the order flown, by the direction in use.
  // Not above 500 ft along the coast and 300 ft inside PS, PX and PE; the routes to the north and west pass over the tower at 1,500 ft
  const HP = {
    E: P('434500.0N', '0073040.0E'), EA: P('433917.0N', '0072044.0E'), EC: P('434205.0N', '0072537.0E'), EW: P('433936.0N', '0065848.0E'), NA: P('434500.0N', '0071120.0E'), NB: P('434151.0N', '0071112.0E'),
    SA: P('432920.0N', '0070249.0E'), SB: P('433206.9N', '0070842.4E'), WA: P('434001.1N', '0070843.7E'), WN: P('434006.0N', '0071150.0E'), TE: P('433813.9N', '0071809.0E'), TS: P('433520.0N', '0071340.2E'),
    HE: P('433825.2N', '0071430.5E'), HS: P('433745.3N', '0071333.2E'), HY: P('433626.0N', '0071522.2E'), HZ: P('433704.5N', '0071621.6E'), PE: P('433819.2N', '0071626.9E'), PX: P('433725.7N', '0071457.5E'), PS: P('433635.1N', '0071336.5E'),
    TWR: P('433925N', '0071255E')
  };
  const HROUTES = {
    '04': { IN: { E: 'E EC EA TE HZ PX HS', S: 'SA SB TS PS HS', N: 'NA NB WN TWR HS', W: 'EW WA WN TWR HS' }, OUT: { E: 'HE PE TE EA EC E', S: 'HE PX HY TS SB SA', N: 'HE TWR WN NB NA', W: 'HE TWR WN WA EW' } },
    '22': { IN: { E: 'E EC EA TE PE HE', S: 'SA SB TS HY PX HE', N: 'NA NB WN TWR HE', W: 'EW WA WN TWR HE' }, OUT: { E: 'HS PX HZ TE EA EC E', S: 'HS PS TS SB SA', N: 'HS TWR WN NB NA', W: 'HS TWR WN WA EW' } }
  };
  // where they go: [name, lat, lon, route, kind, weight]
  const HELIPORTS = [
    ['Monaco', 43.7258, 7.4192, 'E', 'shuttle', 10], ['Cap Ferrat and Èze', 43.7280, 7.3610, 'E', 'scenic', 3], ['Menton', 43.7740, 7.5100, 'E', 'scenic', 1.5], ['Saint-Tropez', 43.2054, 6.4820, 'S', 'charter', 4],
    ['Cannes Quai du Large', 43.5390, 7.0360, 'S', 'charter', 3], ['Cap d\'Antibes and the Lérins islands', 43.5160, 7.0500, 'S', 'scenic', 2], ['Gorges du Verdon', 43.7480, 6.3300, 'W', 'scenic', 1.5], ['Isola 2000', 44.1850, 7.1600, 'N', 'charter', 1],
    ['Hôpital Pasteur 2, Nice', 43.7250, 7.2830, 'E', 'hems', 3], ['Saint-Martin-Vésubie', 44.0680, 7.2560, 'N', 'hems', 2], ['Puget-Théniers', 43.9560, 6.8940, 'N', 'hems', 1]
  ];

  // ── traffic: Nice's own boards (tools/lfmn/make_timetable.py), then its business aviation, which isn't on them. Nice is one of
  // Europe's busiest airports for it: these flights are representative, not real ones
  const TIMETABLE = [
    [null, null, null, 'AFR7317', 'LFPG', '05:00', 'A321', '1234567', null],
    [null, null, null, 'EJU1609', 'LFQQ', '05:10', 'A320', '1234567', null],
    [null, null, null, 'EJU1749', 'GMMX', '05:20', 'A319', '1234567', null],
    [null, null, null, 'ANE1218', 'LEMD', '05:30', 'CRJX', '1234567', null],
    [null, null, null, 'AFR7319', 'LFPG', '05:30', 'BCS3', '1234567', null],
    [null, null, null, 'KLM1472', 'EHAM', '05:30', 'B738', '1234567', null],
    [null, null, null, 'EJU8424', 'EGKK', '06:00', 'A320', '1234567', null],
    [null, null, null, 'EJU1671', 'LEMG', '06:05', 'A320', '1234567', null],
    [null, null, null, 'BAW353', 'EGLL', '06:25', 'A319', '1234567', null],
    ['EJU4701', 'LFRS', '06:55', 'EJU4702', 'LFRS', '07:30', 'A319', '1234567', null],
    ['WMT3057', 'LROP', '07:00', 'WMT3058', 'LROP', '07:35', 'A21N', '1234567', null],
    ['CCM202', 'LFKB', '07:10', 'CCM201', 'LFKB', '07:55', 'AT76', '1234567', null],
    ['EZS1329', 'LSGG', '07:10', 'EZS1330', 'LSGG', '07:55', 'A320', '1234567', null],
    ['CCM102', 'LFKJ', '07:15', 'CCM101', 'LFKJ', '08:15', 'AT76', '1234567', null],
    ['VLG8134', 'LEBL', '07:20', 'VLG8135', 'LEBL', '07:55', 'A320', '1234567', null],
    ['TVF7130', 'LFPO', '07:30', 'TVF7131', 'LFPO', '08:15', 'A20N', '1234567', null],
    ['CCM310', 'LFKC', '07:40', null, null, null, 'AT76', '1234567', null],
    ['SWR562', 'LSZH', '07:45', 'SWR563', 'LSZH', '08:40', 'A320', '1234567', null],
    ['AFR7300', 'LFPG', '07:50', 'AFR7301', 'LFPG', '08:45', 'A321', '1234567', null],
    ['CCM402', 'LFKF', '08:00', null, null, null, 'AT76', '1234567', null],
    ['WZZ4025', 'LYBE', '08:05', 'WZZ4026', 'LYBE', '08:40', 'A21N', '1234567', null],
    [null, null, null, 'EJU4860', 'LFPG', '08:05', 'A319', '1234567', null],
    ['DLH1058', 'EDDF', '08:30', 'DLH1059', 'EDDF', '09:10', 'A320', '1234567', null],
    [null, null, null, 'TVF8032', 'GOBD', '08:30', 'B738', '1234567', null],
    [null, null, null, 'ASL251', 'LYBE', '08:50', 'A319', '1234567', null],
    ['THY1813', 'LTFM', '09:00', 'THY1814', 'LTFM', '10:00', 'A21N', '1234567', null],
    ['EJU1632', 'LFPG', '09:00', 'EJU1623', 'LFBO', '09:35', 'A320', '1234567', null],
    ['NSZ4321', 'ESSA', '09:00', 'NSZ4322', 'ESSA', '09:40', 'B738', '1234567', null],
    ['EJU1610', 'LFQQ', '09:10', 'EJU1755', 'LSGG', '09:50', 'A20N', '1234567', null],
    ['AFR7302', 'LFPG', '09:10', 'AFR7303', 'LFPG', '10:10', 'BCS3', '1234567', null],
    ['EZY2103', 'EGCC', '09:15', 'EZY2104', 'EGCC', '09:50', 'A20N', '1234567', null],
    ['TVF7132', 'LFPO', '09:30', 'TVF7133', 'LFPO', '10:15', 'B738', '1234567', null],
    ['ITY348', 'LIRF', '09:30', 'ITY343', 'LIRF', '10:20', 'A320', '1234567', null],
    ['EZY7617', 'LPPT', '09:45', 'EZY7618', 'LPPT', '10:25', 'A20N', '1234567', null],
    ['LBT594', 'DTMB', '09:45', 'LBT595', 'DTMB', '10:35', 'A320', '1234567', null],
    ['BAW340', 'EGLL', '10:00', 'BAW341', 'EGLL', '11:00', 'A319', '1234567', null],
    ['CCM204', 'LFKB', '10:00', 'CCM203', 'LFKB', '11:05', 'AT76', '1234567', null],
    ['KLM1475', 'EHAM', '10:35', 'KLM1476', 'EHAM', '11:20', 'E190', '1234567', null],
    [null, null, null, 'DAH1041', 'DAAG', '10:40', 'B738', '1234567', null],
    ['EJU4861', 'LFPG', '10:45', 'EJU1641', 'LFST', '11:20', 'A319', '1234567', null],
    ['EJU8425', 'EGKK', '10:45', 'EJU1826', 'LFBD', '11:25', 'A320', '1234567', null],
    ['EJU1825', 'LFBD', '10:45', 'EJU1781', 'LKPR', '12:00', 'A320', '1234567', null],
    ['BAW348', 'EGLL', '10:50', 'BAW343', 'EGLL', '13:15', 'A320', '1234567', null],
    ['AFR7304', 'LFPG', '10:55', 'AFR7305', 'LFPG', '11:50', 'A320', '1234567', null],
    ['EJU1672', 'LEMG', '11:15', 'EJU1633', 'LFPG', '13:15', 'A320', '1234567', null],
    [null, null, null, 'EZY4862', 'LFPG', '11:20', 'A20N', '1234567', null],
    ['UAE77', 'OMDB', '11:35', 'UAE78', 'OMDB', '13:30', 'B77W', '1234567', null],
    ['DLH2270', 'EDDM', '11:45', 'DLH2271', 'EDDM', '12:25', 'A320', '1234567', null],
    ['BEL3617', 'EBBR', '12:00', 'BEL3618', 'EBBR', '12:50', 'A320', '1234567', null],
    ['EJU1750', 'GMMX', '12:05', 'EJU1605', 'LFRN', '13:25', 'A320', '1234567', null],
    ['QTR55', 'OTHH', '12:15', 'QTR56', 'OTHH', '14:00', 'B788', '1234567', null],
    ['WMT6131', 'LIRF', '12:20', 'WMT6132', 'LIRF', '12:55', 'A21N', '1234567', null],
    ['BAW342', 'EGLL', '12:20', 'BAW345', 'EGLL', '14:50', 'A320', '1234567', null],
    ['CCM104', 'LFKJ', '12:20', 'CCM103', 'LFKJ', '13:15', 'AT76', '1234567', null],
    ['SAS793', 'EKCH', '12:25', 'SAS794', 'EKCH', '13:15', 'A20N', '1234567', null],
    ['EJU1624', 'LFBO', '12:35', 'EJU1675', 'LFSB', '14:05', 'A320', '1234567', null],
    ['EJU1756', 'LSGG', '12:40', 'EJU5146', 'EDDB', '14:40', 'A319', '1234567', null],
    ['HOP6154', 'LFLL', '12:45', 'HOP6155', 'LFLL', '13:30', 'E190', '1234567', null],
    ['EZY2425', 'EGKK', '12:45', 'EZY2426', 'EGKK', '13:20', 'A320', '1234567', null],
    ['SWR568', 'LSZH', '13:00', 'SWR569', 'LSZH', '13:50', 'BCS3', '1234567', null],
    ['TAR998', 'DTTA', '13:10', 'TAR999', 'DTTA', '14:10', 'A320', '1234567', null],
    ['AFR7306', 'LFPG', '13:10', 'AFR7307', 'LFPG', '14:05', 'BCS3', '1234567', null],
    ['LGL8255', 'ELLX', '13:15', 'LGL8256', 'ELLX', '14:05', 'DH8D', '1234567', null],
    ['TAR250', 'DTMB', '13:20', 'TAR251', 'DTMB', '14:20', 'A320', '1234567', null],
    ['ITY344', 'LIRF', '13:30', 'ITY345', 'LIRF', '14:20', 'A320', '1234567', null],
    ['EZY6805', 'LPPR', '13:40', 'EZY6806', 'LPPR', '14:15', 'A320', '1234567', null],
    ['TVF7136', 'LFPO', '13:55', 'TVF7137', 'LFPO', '14:40', 'B738', '1234567', null],
    ['BAW344', 'EGLL', '13:55', 'BAW347', 'EGLL', '17:20', 'A20N', '1234567', null],
    ['WZZ1969', 'EYVI', '14:05', 'WZZ1970', 'EYVI', '14:40', 'A21N', '1234567', null],
    ['EJU5145', 'EDDB', '14:05', null, null, null, 'A320', '1234567', null],
    ['EJU1642', 'LFST', '14:25', 'EJU4864', 'LFPG', '16:20', 'A20N', '1234567', null],
    ['AFR7308', 'LFPG', '14:25', 'AFR7309', 'LFPG', '15:20', 'A321', '1234567', null],
    ['BEL3621', 'EBBR', '14:25', 'BEL3622', 'EBBR', '15:15', 'A320', '1234567', null],
    ['WZZ2263', 'LHBP', '14:55', 'WZZ2264', 'LHBP', '15:30', 'A21N', '1234567', null],
    ['EZY8419', 'EGKK', '14:55', 'EZY8420', 'EGKK', '15:50', 'A320', '1234567', null],
    [null, null, null, 'EZY1685', 'LIPZ', '15:05', 'A319', '1234567', null],
    [null, null, null, 'CCM309', 'LFKC', '15:10', 'AT76', '1234567', null],
    ['DAH1198', 'DABC', '15:20', 'DAH1199', 'DABC', '16:20', 'B738', '1234567', null],
    ['KLM1477', 'EHAM', '15:25', 'KLM1478', 'EHAM', '16:10', 'B738', '1234567', null],
    ['CCM106', 'LFKJ', '15:25', 'CCM105', 'LFKJ', '16:20', 'AT76', '1234567', null],
    ['CCM206', 'LFKB', '15:30', 'CCM401', 'LFKF', '16:00', 'AT76', '1234567', null],
    ['EZS1475', 'LSGG', '15:35', 'EZS1476', 'LSGG', '16:15', 'A320', '1234567', null],
    ['EJU4863', 'LFPG', '15:45', 'EJU1613', 'LFQQ', '16:50', 'A320', '1234567', null],
    ['TAP482', 'LPPT', '16:15', 'TAP483', 'LPPT', '17:15', 'A21N', '1234567', null],
    ['EJU1782', 'LKPR', '16:15', 'EJU4190', 'LIRN', '16:55', 'A320', '1234567', null],
    ['EJU4189', 'LIRN', '16:20', 'EJU1745', 'EBBR', '17:25', 'A319', '1234567', null],
    ['AFR7310', 'LFPG', '16:20', 'AFR7311', 'LFPG', '17:10', 'BCS3', '1234567', null],
    ['BAW346', 'EGLL', '16:25', 'BAW351', 'EGLL', '20:20', 'A319', '1234567', null],
    ['TVF7140', 'LFPO', '16:30', 'TVF7141', 'LFPO', '17:15', 'B738', '1234567', null],
    [null, null, null, 'CCM205', 'LFKB', '16:30', 'AT76', '1234567', null],
    ['EZY1634', 'LFPG', '16:45', 'EZY1683', 'LIRF', '18:45', 'A20N', '1234567', null],
    ['THY1815', 'LTFM', '17:05', 'THY1816', 'LTFM', '18:05', 'B38M', '1234567', null],
    ['ANE1213', 'LEMD', '17:15', 'ANE1214', 'LEMD', '18:00', 'CRJX', '1234567', null],
    ['EJU1676', 'LFSB', '17:15', 'EJU1637', 'LFPG', '17:55', 'A319', '1234567', null],
    ['SWR560', 'LSZH', '17:20', 'SWR561', 'LSZH', '18:10', 'BCS3', '1234567', null],
    ['EJU1606', 'LFRN', '17:20', 'EJU1629', 'LFPG', '18:00', 'A320', '1234567', null],
    ['ITY354', 'LIRF', '17:30', 'ITY355', 'LIRF', '18:20', 'BCS1', '1234567', null],
    ['LBT586', 'DTTA', '17:35', 'LBT587', 'DTTA', '18:25', 'A320', '1234567', null],
    ['FIN1603', 'EFHK', '18:05', 'FIN1604', 'EFHK', '18:50', 'A321', '1234567', null],
    ['EJU4865', 'LFPG', '18:10', 'EJU4868', 'LFPG', '20:10', 'A320', '1234567', null],
    ['EJU1686', 'LIPZ', '18:10', 'EJU1828', 'LFBD', '19:55', 'A320', '1234567', null],
    ['RYR1958', 'EIDW', '18:15', 'RYR1959', 'EIDW', '18:50', 'B738', '1234567', null],
    ['EZY8421', 'EGKK', '18:25', 'EZY8422', 'EGKK', '19:10', 'A20N', '1234567', null],
    ['AFR7314', 'LFPG', '18:45', 'AFR7315', 'LFPG', '19:35', 'BCS3', '1234567', null],
    [null, null, null, 'EZY4866', 'LFPG', '18:55', 'A320', '1234567', null],
    ['WZZ1349', 'EPWA', '19:05', 'WZZ1350', 'EPWA', '19:40', 'A21N', '1234567', null],
    ['EJU1827', 'LFBD', '19:15', 'EJU4704', 'LFRS', '20:05', 'A20N', '1234567', null],
    ['BAW350', 'EGLL', '19:25', null, null, null, 'A20N', '1234567', null],
    ['EJU4703', 'LFRS', '19:30', null, null, null, 'A320', '1234567', null],
    ['EJU4867', 'LFPG', '19:35', null, null, null, 'A20N', '1234567', null],
    ['VJT453', 'LLBG', '20:05', null, null, null, 'GLF6', '1234567', null],
    ['EZS1327', 'LSGG', '20:05', 'EZS1328', 'LSGG', '20:45', 'A320', '1234567', null],
    ['AFR7316', 'LFPG', '20:20', null, null, null, 'A321', '1234567', null],
    ['TVF7150', 'LFPO', '20:45', null, null, null, 'A20N', '1234567', null],
    ['EZY1614', 'LFQQ', '20:50', null, null, null, 'A320', '1234567', null],
    ['EJU1638', 'LFPG', '21:25', null, null, null, 'A320', '1234567', null],
    ['EJU1746', 'EBBR', '21:35', null, null, null, 'A20N', '1234567', null],
    ['VLG8136', 'LEBL', '21:35', 'VLG8137', 'LEBL', '22:15', 'A320', '1234567', null],
    ['EJU1684', 'LIRF', '21:45', null, null, null, 'A319', '1234567', null],
    ['KLM1481', 'EHAM', '21:50', null, null, null, 'B738', '1234567', null],
    ['EJU1630', 'LFPG', '21:55', null, null, null, 'A320', '1234567', null],
    ['AFR7318', 'LFPG', '22:00', null, null, null, 'BCS3', '1234567', null],
    ['BAW352', 'EGLL', '22:00', null, null, null, 'A319', '1234567', null],
    ['ANE1217', 'LEMD', '22:55', null, null, null, 'CRJX', '1234567', null],
    ['TAP484', 'LPPT', '23:10', 'TAP485', 'LPPT', '04:50', 'A20N', '1234567', null]
  ];
  const SHUTTLE = [
    ['IN', 'HSU800', '08:07'], ['OUT', 'BLE5101', '08:15'], ['IN', 'BLE5102', '08:37'], ['OUT', 'MCM845', '08:45'], ['IN', 'MCM830', '08:50'], ['IN', 'HSU900', '09:07'],
    ['OUT', 'HSU915', '09:15'], ['IN', 'HSU930', '09:37'], ['OUT', 'HSU945', '09:45'], ['IN', 'BLE5108', '10:07'], ['OUT', 'HSU1015', '10:15'], ['IN', 'HSU1030', '10:37'],
    ['OUT', 'HSU1045', '10:45'], ['OUT', 'HSU1115', '11:15'], ['IN', 'BLE5114', '11:37'], ['OUT', 'BLE5115', '11:45'], ['IN', 'MCM1130', '11:50'], ['IN', 'BLE5116', '12:07'],
    ['OUT', 'BLE5117', '12:15'], ['IN', 'BLE5118', '12:37'], ['OUT', 'BLE5119', '12:45'], ['IN', 'HSU1300', '13:07'], ['OUT', 'BLE5121', '13:15'], ['IN', 'BLE5122', '13:37'],
    ['OUT', 'BLE5123', '13:45'], ['IN', 'HSU1400', '14:07'], ['OUT', 'BLE5125', '14:15'], ['IN', 'BLE5126', '14:37'], ['OUT', 'BLE5127', '14:45'], ['IN', 'BLE5128', '15:07'],
    ['OUT', 'BLE5129', '15:15'], ['IN', 'BLE5130', '15:37'], ['OUT', 'HSU1545', '15:45'], ['IN', 'MCM1530', '15:50'], ['IN', 'HSU1600', '16:07'], ['OUT', 'HSU1615', '16:15'],
    ['IN', 'BLE5134', '16:37'], ['OUT', 'BLE5135', '16:45'], ['IN', 'HSU1700', '17:07'], ['OUT', 'MCM1715', '17:15'], ['IN', 'MCM1700', '17:20']
  ];
  const BIZ = [
    ['NJE412Q', 'EGLF', '07:35', 'NJE413Q', 'LFPB', '10:20', 'C56X'], ['VJT611', 'LFPB', '08:10', 'VJT612', 'LSGG', '11:35', 'GLF6'], ['NJE806L', 'LSGG', '08:55', 'NJE807L', 'EDDM', '09:50', 'C56X'], ['LXJ27', 'EGGW', '09:25', 'LXJ28', 'LIML', '12:50', 'GLEX'],
    ['GAC550', 'LIML', '09:40', 'GAC551', 'LEMD', '13:10', 'CL60'], ['NJE229K', 'LFPB', '10:15', 'NJE230K', 'EGLF', '14:05', 'C68A'], ['AOJ41', 'LOWW', '10:50', 'AOJ42', 'LOWW', '15:30', 'E55P'], ['JFA18P', 'LSGS', '11:20', 'JFA19P', 'LSGG', '12:05', 'PC12'],
    ['VJT430', 'OMDB', '11:55', 'VJT431', 'EGGW', '16:20', 'GLEX'], ['NJE671C', 'EDDB', '12:30', 'NJE672C', 'LIRA', '15:10', 'E55P'], ['TAG902', 'EGLF', '13:15', 'TAG903', 'EGLF', '17:05', 'GLF6'], ['NJE318T', 'LEBL', '14:00', 'NJE319T', 'LFPB', '15:45', 'C56X'],
    ['LXJ55', 'LSZH', '14:35', 'LXJ56', 'LGAV', '16:50', 'CL60'], ['GMA62B', 'EGGW', '15:20', null, null, null, 'BE20'], ['VJT778', 'LTFM', '16:05', 'VJT779', 'LFPB', '18:10', 'GLEX'], ['NJE904Y', 'LFPB', '17:10', null, null, null, 'C68A'],
    [null, null, null, 'NJE118G', 'LSGG', '07:05', 'C56X'], [null, null, null, 'VJT302', 'EGGW', '08:25', 'GLEX'], [null, null, null, 'LXJ12', 'LFPB', '09:15', 'E55P']
  ];
  for (const b of BIZ) TIMETABLE.push([...b, '1234567', null]);
  // jets staying for days on the Kilo apron
  const LONG_STAY = [['VPBGX', 'GLF6', null, '1234567'], ['MKYAT', 'GLEX', null, '1234567'], ['N650LX', 'GLF6', null, '1234567'], ['DCAZR', 'C56X', null, '1234567'], ['9HVJB', 'CL60', null, '1234567'], ['HBJSE', 'E55P', null, '1234567'], ['GRIVA', 'GLEX', null, '1234567'], ['FHCPM', 'PC12', null, '1234567']];
  const EXTRA = [
    { cs: 'EJU1652', t: 'A320', k: 'ARR', o: 'LFPG' }, { cs: 'AFR7322', t: 'BCS3', k: 'DEP', d: 'LFPG' }, { cs: 'BAW2622', t: 'A320', k: 'ARR', o: 'EGKK' }, { cs: 'NJE550W', t: 'C68A', k: 'DEP', d: 'EGLF' },
    { cs: 'DLH1064', t: 'A20N', k: 'ARR', o: 'EDDF' }, { cs: 'EZY8426', t: 'A20N', k: 'DEP', d: 'EGKK' }, { cs: 'VJT845', t: 'GLEX', k: 'ARR', o: 'LFPB' }, { cs: 'SWR566', t: 'BCS3', k: 'DEP', d: 'LSZH' },
    { cs: 'DAL82', t: 'B764', k: 'ARR', o: 'KJFK' }, { cs: 'VLG8138', t: 'A320', k: 'DEP', d: 'LEBL' }, { cs: 'KLM1485', t: 'B738', k: 'ARR', o: 'EHAM' }, { cs: 'EJU1702', t: 'A319', k: 'DEP', d: 'LIRN' },
    { cs: 'NJE731H', t: 'E55P', k: 'ARR', o: 'LSGG' }, { cs: 'CCM208', t: 'AT76', k: 'DEP', d: 'LFKB' }, { cs: 'THY1819', t: 'A21N', k: 'ARR', o: 'LTFM' }, { cs: 'UAE80', t: 'A388', k: 'ARR', o: 'OMDB' }
  ];
  const EXERCISES = {
    dep: { name: 'Nice 1 · Across the landing runway to depart 04R', wx: 'fair', rwy: '04L', at: '10:00', sched: [{ cs: 'AFR7303', t: 'A321', k: 'DEP', d: 'LFPG', m: 0, stand: '54A' }] },
    arr: { name: 'Nice 2 · RNP Alfa and the visual circuit round the Cap d\'Antibes', wx: 'fair', rwy: '04L', at: '10:00', sched: [{ cs: 'EJU4861', t: 'A320', k: 'ARR', o: 'LFPG', m: 0 }] },
    west: { name: 'Nice 3 · Runway 22: RNP Delta past the Cap Ferrat', wx: 'south', rwy: '22R', at: '10:00', sched: [{ cs: 'ITY344', t: 'A320', k: 'ARR', o: 'LIRF', m: 0 }] },
    hdep: { name: 'Nice 4 · The Monaco shuttle, outbound', wx: 'fair', rwy: '04L', at: '10:00', sched: [], heli: [{ k: 'OUT', cs: 'BLE5115', apron: 'MC', dest: 'Monaco', in: 6, pob: 6 }] },
    harr: { name: 'Nice 5 · Kopter Echo One to Mike Sierra', wx: 'fair', rwy: '04L', at: '10:00', sched: [], heli: [{ k: 'IN', cs: 'HSU1030', apron: 'HS', dest: 'Monaco', pob: 5 }] },
    mix: { name: 'Nice 6 · Two runways and two helicopter pads', wx: 'fair', rwy: '04L', at: '10:00', sched: [{ cs: 'BAW340', t: 'A20N', k: 'ARR', o: 'EGLL', m: 0 }, { cs: 'DLH1059', t: 'A20N', k: 'DEP', d: 'EDDF', m: 0, stand: '12A' }],
      heli: [{ k: 'OUT', cs: 'MCM1130', apron: 'MC', dest: 'Monaco', in: 40, pob: 6 }, { k: 'IN', cs: 'HLI41', apron: 'HL', dest: 'Saint-Tropez', pob: 4 }] }
  };
  const WX_PRESETS = {
    fair:  { name: 'Riviera sunshine: 04 with the visual circuit',            short: 'Sunny',      metar: 'LFMN 311030Z 07008KT CAVOK 12/04 Q1022' },
    ils:   { name: 'Easterly under a low ceiling: ILS 04L',                   short: 'ILS 04L',    metar: 'LFMN 311030Z 05011KT 7000 -RA FEW008 BKN018 OVC040 11/09 Q1011' },
    south: { name: 'South-westerly: runway 22 past the Cap Ferrat',           short: 'Runway 22',  metar: 'LFMN 311030Z 21016KT 9999 FEW020 SCT040 14/08 Q1008' },
    libec: { name: 'Libeccio, rain and low cloud: RNP Z 22R on its curved final', short: 'Libeccio', metar: 'LFMN 311030Z 22018G29KT 3500 RA BR SCT006 BKN010 13/12 Q0999' },
    storm: { name: 'Easterly gale and thunderstorms',                         short: 'Storm',      metar: 'LFMN 311030Z 08026G41KT 5000 TSRA BKN015CB 12/10 Q0996' },
    fog:   { name: 'Sea fog: below every minimum',                            short: 'Sea fog',    metar: 'LFMN 310630Z 00000KT 0400 R04L/0550N FG VV002 10/10 Q1024' },
    calm:  { name: 'Summer evening, light airs',                              short: 'Calm',       metar: 'LFMN 311030Z VRB02KT CAVOK 24/17 Q1018' }
  };

  const TEL = { AFR: 'Airfrans', EJU: 'Alpine', EZY: 'Easy', EZS: 'Topswiss', TVF: 'France Soleil', CCM: 'Corsica', HOP: 'Air Hop', BAW: 'Speedbird', KLM: 'KLM', DLH: 'Lufthansa', SWR: 'Swiss', BEL: 'Beeline', ITY: 'Itarrow', ANE: 'Air Nostrum', TAP: 'Air Portugal',
    VLG: 'Vueling', WZZ: 'Wizz Air', WMT: 'Wizz Air Malta', RYR: 'Ryanair', THY: 'Turkish', LBT: 'Nouvelair', TAR: 'Tunair', DAH: 'Air Algerie', RAM: 'Royalair Maroc', FIN: 'Finnair', SAS: 'Scandinavian', NSZ: 'Rednose', LGL: 'Luxair', ASL: 'Air Serbia',
    UAE: 'Emirates', QTR: 'Qatari', DAL: 'Delta', UAL: 'United', EIN: 'Shamrock', LOT: 'Lot', AUA: 'Austrian', AEE: 'Aegean', SVA: 'Saudia', ETD: 'Etihad', KAC: 'Kuwaiti', EXS: 'Channex', IBE: 'Iberia', VOE: 'Volotea',
    NJE: 'Fraction', VJT: 'Vista', LXJ: 'Flexjet', GAC: 'Dream Team', AOJ: 'Asterix', JFA: 'Mosquito', TAG: 'Tag Aviation', GMA: 'Gama',
    BLE: 'Blade', HSU: 'Heli Securite', MCM: 'Monacair', HLI: 'Heli Air', SAM: 'Samu', GEN: 'Green Bees' };
  const AIRLINE_ICAO = { AF: 'AFR', EC: 'EJU', U2: 'EZY', DS: 'EZS', TO: 'TVF', XK: 'CCM', A5: 'HOP', BA: 'BAW', KL: 'KLM', LH: 'DLH', LX: 'SWR', SN: 'BEL', AZ: 'ITY', YW: 'ANE', IB: 'IBE', TP: 'TAP', VY: 'VLG', W6: 'WZZ', W4: 'WMT', FR: 'RYR', TK: 'THY', BJ: 'LBT', TU: 'TAR',
    AH: 'DAH', AT: 'RAM', AY: 'FIN', SK: 'SAS', D8: 'NSZ', LG: 'LGL', JU: 'ASL', EK: 'UAE', QR: 'QTR', DL: 'DAL', UA: 'UAL', EI: 'EIN', LO: 'LOT', OS: 'AUA', A3: 'AEE', SV: 'SVA', EY: 'ETD', KU: 'KAC', LS: 'EXS', V7: 'VOE' };
  const AIRLINE_TYPE = { AFR: 'BCS3', EJU: 'A320', EZY: 'A320', EZS: 'A320', TVF: 'B738', CCM: 'AT76', HOP: 'E190', BAW: 'A320', KLM: 'B738', DLH: 'A20N', SWR: 'BCS3', BEL: 'A320', ITY: 'A320', ANE: 'CRJX', IBE: 'A320', TAP: 'A20N', VLG: 'A320', WZZ: 'A21N', WMT: 'A21N', RYR: 'B738',
    THY: 'A21N', LBT: 'A320', TAR: 'A320', DAH: 'B738', RAM: 'B738', FIN: 'A321', SAS: 'A20N', NSZ: 'B738', LGL: 'DH8D', ASL: 'A319', UAE: 'B77W', QTR: 'B788', DAL: 'B764', UAL: 'B764', EIN: 'A320', LOT: 'B38M', AUA: 'A320', AEE: 'A20N', SVA: 'B789', ETD: 'B789', KAC: 'A339', EXS: 'B738', VOE: 'A320',
    NJE: 'C56X', VJT: 'GLEX', LXJ: 'E55P', TAG: 'GLF6' };
  // the terminals. British Airways and Lufthansa at Terminal 1 and Air France, KLM, Delta and Transavia at Terminal 2 are published; the others
  // are placed where they have usually been
  const TERMINAL_OF = { AFR: '2', HOP: '2', KLM: '2', DAL: '2', TVF: '2', EJU: '2', EZY: '2', EZS: '2', CCM: '2', UAE: '2', QTR: '2', ETD: '2', SVA: '2', KAC: '2', UAL: '2', LBT: '2' };
  // business aviation: the Kilo apron
  const BIZ_OPS = ['NJE', 'VJT', 'LXJ', 'GAC', 'AOJ', 'JFA', 'TAG', 'GMA'];
  const TYPES = {
    A321: { name: 'A321',           wake: 'M', vapp: 140, vr: 150, climb: 2100, desc: 2000, cruise: 290, span: 34.1, len: 44.5, shape: 'jet' },
    B38M: { name: '737 MAX 8',      wake: 'M', vapp: 145, vr: 150, climb: 2400, desc: 2100, cruise: 290, span: 35.9, len: 39.5, shape: 'jet' },
    BCS1: { name: 'A220-100',       wake: 'M', vapp: 128, vr: 135, climb: 2700, desc: 2000, cruise: 290, span: 35.1, len: 35.0, shape: 'jet' },
    BCS3: { name: 'A220-300',       wake: 'M', vapp: 133, vr: 138, climb: 2700, desc: 2100, cruise: 290, span: 35.1, len: 38.7, shape: 'jet' },
    E190: { name: 'Embraer 190',    wake: 'M', vapp: 128, vr: 135, climb: 2500, desc: 2000, cruise: 280, span: 28.7, len: 36.2, shape: 'jet' },
    CRJX: { name: 'CRJ1000',        wake: 'M', vapp: 137, vr: 142, climb: 2300, desc: 2000, cruise: 280, span: 26.2, len: 39.1, shape: 'jet' },
    DH8D: { name: 'Dash 8 Q400',    wake: 'M', vapp: 120, vr: 120, climb: 1900, desc: 1700, cruise: 270, span: 28.4, len: 32.8, shape: 'prop' },
    B764: { name: '767-400',        wake: 'H', vapp: 142, vr: 152, climb: 2100, desc: 2000, cruise: 300, span: 51.9, len: 61.3, shape: 'jet' },
    B77W: { name: '777-300ER',      wake: 'H', vapp: 149, vr: 160, climb: 1800, desc: 2000, cruise: 300, span: 64.8, len: 73.9, shape: 'jet' },
    B788: { name: '787-8',          wake: 'H', vapp: 142, vr: 152, climb: 2100, desc: 2000, cruise: 300, span: 60.1, len: 56.7, shape: 'jet' },
    B789: { name: '787-9',          wake: 'H', vapp: 145, vr: 155, climb: 2100, desc: 2000, cruise: 300, span: 60.1, len: 62.8, shape: 'jet' },
    A339: { name: 'A330-900neo',    wake: 'H', vapp: 138, vr: 150, climb: 2000, desc: 2000, cruise: 300, span: 64.0, len: 63.7, shape: 'jet' },
    A388: { name: 'A380',           wake: 'H', vapp: 140, vr: 155, climb: 1600, desc: 1800, cruise: 300, span: 79.8, len: 72.7, shape: 'jet' },
    GLEX: { name: 'Global 6000',    wake: 'M', vapp: 120, vr: 125, climb: 3000, desc: 2200, cruise: 300, span: 28.7, len: 30.3, shape: 'biz' },
    CL60: { name: 'Challenger 605', wake: 'M', vapp: 125, vr: 130, climb: 2900, desc: 2200, cruise: 290, span: 19.6, len: 20.9, shape: 'biz' },
    C68A: { name: 'Citation Latitude', wake: 'M', vapp: 112, vr: 108, climb: 3000, desc: 2200, cruise: 270, span: 22.1, len: 19.0, shape: 'biz' },
    E55P: { name: 'Phenom 300',     wake: 'L', vapp: 110, vr: 108, climb: 3000, desc: 2200, cruise: 260, span: 15.9, len: 15.6, shape: 'biz' },
    BE20: { name: 'King Air 200',   wake: 'L', vapp: 103, vr: 95,  climb: 1900, desc: 1600, cruise: 230, span: 16.6, len: 13.3, shape: 'prop' }
  };
  // the boards give places by city; Monaco is the helicopters' and is left out of the aeroplanes' traffic
  const PLACES = {
    'ajaccio': 'LFKJ', 'algiers': 'DAAG', 'amsterdam': 'EHAM', 'athens': 'LGAV', 'barcelona': 'LEBL', 'basel': 'LFSB', 'basel/mulhouse': 'LFSB', 'bastia': 'LFKB', 'belgrade': 'LYBE', 'berlin': 'EDDB', 'biarritz': 'LFBZ', 'birmingham': 'EGBB', 'bordeaux': 'LFBD', 'brussels': 'EBBR',
    'bucharest': 'LROP', 'budapest': 'LHBP', 'calvi': 'LFKC', 'cannes': 'LFMD', 'casablanca': 'GMMN', 'catania': 'LICC', 'constantine': 'DABC', 'copenhagen': 'EKCH', 'dakar': 'GOBD', 'doha': 'OTHH', 'dubai': 'OMDB', 'dublin': 'EIDW', 'edinburgh': 'EGPH', 'enfidha': 'DTNH',
    'figari': 'LFKF', 'frankfurt': 'EDDF', 'geneva': 'LSGG', 'hamburg': 'EDDH', 'helsinki': 'EFHK', 'istanbul': 'LTFM', 'lille': 'LFQQ', 'lisbon': 'LPPT', 'london': 'EGLL', 'london gatwick': 'EGKK', 'london heathrow': 'EGLL', 'london luton': 'EGGW', 'london stansted': 'EGSS', 'london city': 'EGLC', 'luxembourg': 'ELLX',
    'lyon': 'LFLL', 'madrid': 'LEMD', 'malaga': 'LEMG', 'malta': 'LMML', 'manchester': 'EGCC', 'marrakech': 'GMMX', 'marseille': 'LFML', 'milan': 'LIMC', 'monastir': 'DTMB', 'munich': 'EDDM', 'nantes': 'LFRS', 'naples': 'LIRN', 'new york': 'KJFK', 'newark': 'KEWR', 'olbia': 'LIEO', 'oslo': 'ENGM',
    'palma': 'LEPA', 'palma de mallorca': 'LEPA', 'paris': 'LFPG', 'paris orly': 'LFPO', 'porto': 'LPPR', 'prague': 'LKPR', 'rennes': 'LFRN', 'rome': 'LIRF', 'sevilla': 'LEZL', 'seville': 'LEZL', 'stockholm': 'ESSA', 'strasbourg': 'LFST', 'tbilisi': 'UGTB', 'tel aviv': 'LLBG', 'tel aviv-yafo': 'LLBG', 'thessaloniki': 'LGTS',
    'toulouse': 'LFBO', 'tunis': 'DTTA', 'venice': 'LIPZ', 'vienna': 'LOWW', 'vilnius': 'EYVI', 'warsaw': 'EPWA', 'zurich': 'LSZH', 'atlanta': 'KATL', 'philadelphia': 'KPHL', 'montreal': 'CYUL', 'boston': 'KBOS'
  };
  const AIRPORTS = {
    LFMN: [43.6653, 7.2150, 'Nice'], LFKB: [42.5527, 9.4837, 'Bastia'], LFKJ: [41.9236, 8.8029, 'Ajaccio'], LFKC: [42.5244, 8.7930, 'Calvi'],
    LFKF: [41.5006, 9.0978, 'Figari'], LFST: [48.5383, 7.6283, 'Strasbourg'], LFTH: [43.0973, 6.1460, 'Toulon'], LFMD: [43.5464, 6.9536, 'Cannes'],
    LFTZ: [43.2054, 6.4820, 'Saint-Tropez'], DTMB: [35.7581, 10.7547, 'Monastir'], DABC: [36.2760, 6.6204, 'Constantine'], GOBD: [14.6700, -17.0733, 'Dakar'],
    LIMJ: [44.4133, 8.8375, 'Genoa'], LIRA: [41.7994, 12.5949, 'Rome Ciampino'], LIEO: [40.8987, 9.5176, 'Olbia'], LFPG: [49.0097, 2.5479, 'Paris CDG'],
    LFPO: [48.7233, 2.3794, 'Paris Orly'], LFPB: [48.9694, 2.4414, 'Paris Le Bourget'], LFQQ: [50.5633, 3.0869, 'Lille'], EGLL: [51.47, -0.4543, 'London Heathrow'],
    EGKK: [51.1481, -0.1903, 'London Gatwick'], EGGW: [51.8747, -0.3683, 'London Luton'], EGSS: [51.885, 0.235, 'London Stansted'], EGLC: [51.5053, 0.0553, 'London City'],
    EGLF: [51.2758, -0.7763, 'Farnborough'], EGCC: [53.3537, -2.275, 'Manchester'], EGBB: [52.4539, -1.748, 'Birmingham'], EGGD: [51.383, -2.719, 'Bristol'],
    EGPH: [55.95, -3.3725, 'Edinburgh'], EGPF: [55.8719, -4.4331, 'Glasgow'], EGPD: [57.2019, -2.1978, 'Aberdeen'], EGNT: [55.0375, -1.6917, 'Newcastle'],
    EGAA: [54.6575, -6.2158, 'Belfast'], EIDW: [53.4213, -6.2701, 'Dublin'], EICK: [51.8413, -8.4911, 'Cork'], EBBR: [50.9014, 4.4844, 'Brussels'],
    EHAM: [52.3086, 4.7639, 'Amsterdam'], ELLX: [49.627, 6.211, 'Luxembourg'], LFLL: [45.7256, 5.0811, 'Lyon'], KJFK: [40.64, -73.779, 'New York JFK'],
    KEWR: [40.69, -74.175, 'Newark'], KTEB: [40.8501, -74.0608, 'Teterboro'], CYUL: [45.471, -73.741, 'Montreal'], KATL: [33.6407, -84.4277, 'Atlanta'],
    KBOS: [42.3656, -71.0096, 'Boston'], KPHL: [39.8729, -75.2437, 'Philadelphia'], LSGG: [46.2381, 6.109, 'Geneva'], LSGS: [46.2196, 7.3268, 'Sion'],
    LSZH: [47.4647, 8.5492, 'Zurich'], LFSB: [47.5896, 7.5299, 'Basel'], EDDF: [50.0333, 8.5706, 'Frankfurt'], EDDK: [50.866, 7.143, 'Cologne'],
    EDDL: [51.2895, 6.7668, 'Düsseldorf'], EDDH: [53.63, 9.988, 'Hamburg'], EDDB: [52.3667, 13.5033, 'Berlin'], EKCH: [55.6181, 12.6561, 'Copenhagen'],
    ESSA: [59.652, 17.919, 'Stockholm Arlanda'], ENGM: [60.1939, 11.1004, 'Oslo'], ESGG: [57.6628, 12.2798, 'Gothenburg'], EFHK: [60.317, 24.963, 'Helsinki'],
    BIKF: [63.985, -22.6056, 'Keflavík'], EDDM: [48.3538, 11.7861, 'Munich'], LOWW: [48.1103, 16.5697, 'Vienna'], LOWI: [47.2602, 11.3439, 'Innsbruck'],
    LKPR: [50.1008, 14.26, 'Prague'], EPWA: [52.166, 20.967, 'Warsaw'], EPKK: [50.0777, 19.7848, 'Kraków'], EYVI: [54.6341, 25.2858, 'Vilnius'],
    EVRA: [56.924, 23.971, 'Riga'], EETN: [59.4133, 24.8328, 'Tallinn'], LHBP: [47.437, 19.256, 'Budapest'], LIMC: [45.6306, 8.7281, 'Milan Malpensa'],
    LIML: [45.4451, 9.2767, 'Milan Linate'], LIPZ: [45.5053, 12.3519, 'Venice'], UGTB: [41.6692, 44.9547, 'Tbilisi'], LIRF: [41.8003, 12.2389, 'Rome'],
    LYBE: [44.818, 20.309, 'Belgrade'], LROP: [44.5711, 26.085, 'Bucharest'], LBSF: [42.6967, 23.4114, 'Sofia'], LTFM: [41.2753, 28.7519, 'Istanbul'],
    LGAV: [37.9364, 23.9445, 'Athens'], LGTS: [40.5197, 22.9709, 'Thessaloniki'], LLBG: [32.0114, 34.8867, 'Tel Aviv'], OMDB: [25.2528, 55.3644, 'Dubai'],
    OTHH: [25.2731, 51.6081, 'Doha'], OLBA: [33.8209, 35.4884, 'Beirut'], OMAA: [24.433, 54.651, 'Abu Dhabi'], OERK: [24.9576, 46.6988, 'Riyadh'],
    OKKK: [29.2266, 47.9689, 'Kuwait'], LDSP: [43.5389, 16.298, 'Split'], LDDU: [42.5614, 18.2682, 'Dubrovnik'], LIRN: [40.886, 14.2908, 'Naples'],
    LICC: [37.4668, 15.0664, 'Catania'], LICJ: [38.176, 13.091, 'Palermo'], LMML: [35.8575, 14.4775, 'Malta'], DTTA: [36.851, 10.2272, 'Tunis'],
    DTNH: [36.0758, 10.4386, 'Enfidha'], LIEE: [39.2515, 9.0543, 'Cagliari'], DAAG: [36.691, 3.2154, 'Algiers'], LEBL: [41.2971, 2.0785, 'Barcelona'],
    LEMD: [40.4983, -3.5676, 'Madrid'], LEMG: [36.6749, -4.4991, 'Málaga'], LEZL: [37.418, -5.8931, 'Seville'], LEVC: [39.489, -0.482, 'Valencia'],
    LEPA: [39.5517, 2.7388, 'Palma'], LEIB: [38.8729, 1.3731, 'Ibiza'], LPPT: [38.7742, -9.1342, 'Lisbon'], LPPR: [41.2481, -8.6814, 'Porto'],
    LPFR: [37.0144, -7.9659, 'Faro'], GMMX: [31.6069, -8.0363, 'Marrakech'], GMMN: [33.3675, -7.5898, 'Casablanca'], GCLP: [27.9319, -15.3866, 'Gran Canaria'],
    GCTS: [28.0445, -16.5725, 'Tenerife South'], LFBD: [44.8283, -0.7156, 'Bordeaux'], LFBO: [43.6291, 1.3638, 'Toulouse'], LFRS: [47.1532, -1.6107, 'Nantes'],
    LFRN: [48.072, -1.733, 'Rennes'], LFML: [43.4393, 5.2214, 'Marseille'], LFBZ: [43.4684, -1.5233, 'Biarritz']
  };

  return {
    icao: 'LFMN', iata: 'NCE', name: 'Nice', city: 'Nice', country: 'France', arp: P('433955N', '0071254E'), elev: 12,
    FIX, NAV, RWY, CONFIGS, STARS, HOLDS_AIR, APPS, SIDS, DIR, PLACE_DIR, dirFor, UNITS, CTR, TA, TZ, ALTERNATES, AIRSPACE, HP, HROUTES, HELIPORTS, SHUTTLE,
    TIMETABLE, LONG_STAY, EXTRA, EXERCISES, WX_PRESETS, TEL, AIRLINE_ICAO, AIRLINE_TYPE, TERMINAL_OF, BIZ_OPS, TYPES, PLACES, AIRPORTS,
    data: { metar: 'lfmn/metar.txt', flights: 'lfmn/flights.json' },
    features: { roadCrossing: false, sra: false, ils: true, rnavSids: true, singleRunway: false, parallelRunways: true, helicopters: true }
  };
})();
if (typeof module !== 'undefined') module.exports = LFMN;
