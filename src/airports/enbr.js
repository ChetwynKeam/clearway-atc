// ═════════════════════════ Bergen Flesland (ENBR) airport profile ═════════════════════════
// Everything the Clearway engine needs to know that is true only of Bergen. Sources: Norway's AIP (Avinor, AIRAC 26 NOV 2026): AD 2 ENBR (runway,
// declared distances, frequencies, local rules), the aerodrome and parking charts, the RNAV SIDs and STARs with their tables, the ILS charts,
// the visual approach chart 6-1 and the helicopters' SIDs, STARs and point boundary arrivals; ENR 2.1 for the airspace; OpenStreetMap for the
// buildings and the offshore installations; avionio.com's boards for the traffic (tools/enbr/make_timetable.py). Positions are lat/lon
// (WGS84); variation 3°E.
// Bergen has one runway, 17/35, with everything on its east side: taxiway Yankee beside it, then Whiskey and the aprons. Arrivals fly a point
// merge: along an arc 10 NM from a merge point (NEPAM or GILVA for 17, RIVIP or GODID for 35) until they are sent direct to it. It is also
// the base for the helicopters to Troll, Oseberg, Gullfaks and Statfjord, about 5,000 flights a year: they land and take off on four marked
// spots of taxiway Yankee (B, C, D and E) beside the aeroplanes' runway.
// Plain data plus a few small functions; enbr-engine.js turns it into the engine's globals.

const ENBR = (() => {
  const ll = s => { const m = s.match(/^(\d{2,3})(\d{2})(\d{2}(?:\.\d+)?)([NSEW])$/), v = +m[1] + m[2]/60 + m[3]/3600; return /[SW]/.test(m[4]) ? -v : v; };
  const P = (lat, lon) => [ll(lat), ll(lon)];

  // ── fixes: from the SIDs', STARs' and approaches' tables and ENR 4.4
  const FIX = {
    ADADI: [60.39554, 4.64806], ADIDO: [60.49277, 5.15075], ADVEV: [60.41674, 5.17654], AKOVO: [60.24626, 5.07144], ALUVA: [59.39094, 4.96947], ARKEN: [60.76419, 4.45053],
    ARPIX: [60.48532, 4.38663], BABLU: [60.47375, 5.15721], BADAB: [59.07231, 6.02272], BAMLO: [59.80071, 5.36291], BATNO: [60.42410, 4.16460], BEGOD: [59.63777, 5.15896],
    BENTI: [60.09263, 4.81636], BIMLI: [60.54245, 4.19040], BR450: [60.36567, 4.86522], BR451: [60.41240, 4.81001], BR510: [60.33301, 5.14219], BR521: [60.07890, 5.10421],
    BR523: [60.20384, 4.67378], BR531: [60.10879, 5.46540], BR533: [60.46279, 5.39649], BR535: [60.32391, 5.84553], BR551: [60.19752, 4.89917], BR552: [60.13785, 4.78312],
    BR553: [60.30196, 4.69450], BR620: [60.67414, 5.26563], BR621: [60.66372, 5.39903], BR622: [60.63430, 5.50018], BR623: [60.58961, 5.57453], BR624: [60.47739, 5.61154],
    BR625: [60.54831, 5.77972], BR626: [60.37772, 5.61857], BR627: [60.35626, 6.12079], BR630: [60.64571, 4.92195], BR631: [60.61446, 4.80298], BR632: [60.57042, 4.72709],
    BR633: [60.45853, 4.68614], BR634: [60.40421, 4.72565], BR635: [60.53083, 4.52056], BR636: [60.36288, 4.57998], BR637: [60.23210, 4.33805], BR638: [60.80394, 4.66821],
    BR710: [60.26681, 5.21009], BR711: [60.22066, 5.12092], BR715: [60.42755, 4.97237], BR720: [59.90815, 5.17242], BR721: [59.91850, 5.04204], BR722: [59.94771, 4.94281],
    BR723: [60.04647, 4.83032], BR724: [60.10420, 4.83081], BR725: [59.95084, 4.72536], BR726: [60.11888, 4.66692], BR727: [60.08440, 4.37661], BR730: [59.93701, 5.51634],
    BR731: [59.96890, 5.63219], BR732: [60.01324, 5.70598], BR733: [60.12527, 5.74497], BR734: [60.17947, 5.70511], BR735: [60.05317, 5.90895], BR737: [60.70601, 6.00689],
    BR815: [60.25330, 5.18919], BR821: [60.47752, 4.96810], BR823: [60.04838, 4.66207], BR825: [60.25835, 4.67743], BR831: [60.50777, 5.33361], BR832: [60.40594, 5.92988],
    BR834: [60.13261, 5.97891], DIBMA: [59.66877, 5.84623], DIRBI: [60.62229, 5.85666], EKREL: [60.31058, 5.42631], ELLEB: [60.16111, 5.05558], ELMEG: [60.23888, 4.96989],
    EPADU: [59.77999, 4.90566], EPOTU: [59.87633, 4.07422], ETNOR: [60.62369, 3.96206], GANSO: [60.40611, 5.00778], GENVU: [59.62692, 4.93094], GILVA: [60.50809, 5.28041],
    GISUK: [60.27614, 5.01011], GITRO: [60.18972, 5.25278], GODID: [60.09567, 5.41728], GOKAB: [60.43344, 6.44017], IBLIR: [59.99213, 4.86927], IDAVA: [60.10857, 5.27986],
    INKAD: [60.46607, 4.63971], INTUM: [60.97078, 5.84933], IPLUT: [60.29457, 4.93529], IRDAV: [60.57353, 5.12294], IRLOB: [60.51626, 4.68657], KOXAT: [60.50642, 4.54433],
    LATSI: [59.97154, 5.87774], LEGTA: [59.82184, 5.82091], LELMI: [60.42931, 4.77270], LUNUR: [60.83986, 6.08525], LUSAP: [60.13262, 5.70864], LUTIV: [60.53511, 5.61315],
    MARAP: [60.14043, 4.75966], MODNI: [60.03625, 3.98083], MOMUX: [60.19683, 5.07504], NEPAM: [60.48638, 5.01809], NIDGI: [61.06117, 4.80967], NIDIN: [60.67527, 4.78691],
    NISOV: [60.14387, 4.88239], OKLAN: [59.87171, 4.77597], OKTOS: [59.43285, 5.88479], OLDAS: [61.07039, 5.17131], OLDUG: [60.31274, 4.95757], OMEXI: [59.64764, 5.38821],
    ORTIV: [60.46653, 4.81219], OSPAS: [60.50350, 5.96312], OXEBU: [60.34442, 4.50711], PESUR: [60.24325, 6.58536], POSCU: [60.22114, 5.84957], RATUG: [60.06754, 5.74520],
    REKLI: [60.45803, 3.91906], RIVIP: [60.07422, 5.15816], ROBIX: [60.17255, 5.06256], ROLGU: [60.37502, 5.39614], ROXET: [60.43065, 5.84780], SANDO: [60.55767, 4.36088],
    SOGTI: [59.79085, 5.13389], SUNOS: [60.18505, 5.46924], TAGUD: [60.25000, 4.33333], TINIG: [60.01053, 6.35053], TIXOM: [60.16425, 5.26133], TOBAX: [60.41250, 5.36028],
    TUNIX: [60.61118, 4.56373], TUXIL: [59.40264, 5.45014], UNLEX: [60.39306, 5.18444], UNPUT: [60.09397, 5.28470], UNZIL: [60.05509, 5.29759], UPEPI: [60.15572, 5.08158],
    USDAC: [60.37823, 4.92942], VENIN: [60.43738, 5.00527], VIKSO: [60.17762, 5.03812], VITUL: [60.32707, 4.72408]
  };
  const NAV = {
    FLS: { name: 'Flesland DVOR/DME', freq: '115.55', p: P('601840.54N', '0051243.90E') },
    VOO: { name: 'Vollo VOR/DME', freq: '114.85', p: P('603256N', '0050743.6E') }
  };
  // the visual reporting points (chart 6-1)
  const VRP = {
    BEVER: P('601855N', '0050930E'), BILDOY: P('602110N', '0050600E'), GURI: P('601714N', '0050905E'), HAGANES: P('601614N', '0050756E'), HORGEFJORD: P('600716N', '0050732E'), KALAND: P('601615N', '0052221E'),
    KLEPPE: P('601100N', '0050920E'), KOKSTAD: P('601806N', '0051603E'), NAPP: P('602400N', '0050315E'), 'NARØY': P('601830N', '0045723E'), NESET: P('601833N', '0051150E'), PARADIS: P('602029N', '0052051E'),
    SANDVIKEN: P('602430N', '0051745E'), SLETTEN: P('601707N', '0051154E'), TELAVOG: P('601615N', '0045900E'), VENIN: P('602615N', '0050019E'), YELTO: P('602800N', '0050155E')
  };

  // ── the runway (AD 2.12): 2,990 m of pavement 45 m wide, both thresholds displaced (LDA 2,557 m on 17, 2,525 m on 35)
  const RWY = { lo: '17', hi: '35', magHdg: { '17': 168, '35': 348 }, var: 3.0, elev: { '17': 165.5, '35': 146.3 }, length: 2990, width: 45 };

  // ── STARs: a point merge for each direction. The arcs are flown level: the western at 5,000 ft (between 8,000 and 4,000 ft on the charts), the
  // eastern at 7,000 ft (not below 6,000 or 6,500 ft), so that the two sides are apart until each is sent direct to its merge point. [fix, ft]
  const A5 = 5000, A7 = 7000, IRLOB = [['IRLOB', A5], ['BR632', A5], ['BR631', A5], ['BR630', A5]], LUTIV = [['LUTIV', A7], ['BR623', A7], ['BR622', A7], ['BR621', A7], ['BR620', A7]];
  const IBLIR = [['IBLIR', A5], ['BR722', A5], ['BR721', A5], ['BR720', A5]], RATUG = [['RATUG', A7], ['BR732', A7], ['BR731', A7], ['BR730', A7]];
  const STARS = {
    '17': {
      ALUVA: { name: 'ALUVA 2N', pts: [['ALUVA', 10000], ['GENVU'], ['EPADU'], ['BENTI'], ['BR634'], ['BR633'], ...IRLOB] },
      GENVU: { name: 'GENVU 1N', pts: [['GENVU', 9000], ['EPADU'], ['BENTI'], ['BR634'], ['BR633'], ...IRLOB] },
      ETNOR: { name: 'ETNOR 1N', pts: [['ETNOR', 9000], ['SANDO'], ['BR635'], ...IRLOB] },
      MODNI: { name: 'MODNI 2N', pts: [['MODNI'], ['BR637', 9000], ['BR636'], ['BR634'], ['BR633'], ...IRLOB] },
      NIDGI: { name: 'NIDGI 2N', pts: [['NIDGI', 9000], ['BR638', 6000], ['TUNIX'], ['BR635'], ...IRLOB] },
      BADAB: { name: 'BADAB 2N', pts: [['BADAB'], ['OKTOS', 9000], ['DIBMA'], ['LEGTA'], ['LUSAP'], ['BR624'], ...LUTIV] },
      LUNUR: { name: 'LUNUR 3N', pts: [['LUNUR', 10000], ['DIRBI'], ['BR625'], ...LUTIV] },
      PESUR: { name: 'PESUR 3N', pts: [['PESUR', 12000], ['BR627', 9000], ['BR624'], ...LUTIV] }
    },
    '35': {
      ALUVA: { name: 'ALUVA 2P', pts: [['ALUVA', 10000], ['GENVU'], ['OKLAN'], ['BR725'], ...IBLIR] },
      GENVU: { name: 'GENVU 1P', pts: [['GENVU', 9000], ['OKLAN'], ['BR725'], ...IBLIR] },
      ETNOR: { name: 'ETNOR 1P', pts: [['ETNOR', 9000], ['LELMI'], ['BR724'], ['BR723'], ...IBLIR] },
      MODNI: { name: 'MODNI 2P', pts: [['MODNI'], ['BR727', 9000], ['BR726'], ['BR724'], ['BR723'], ...IBLIR] },
      NIDGI: { name: 'NIDGI 2P', pts: [['NIDGI', 9000], ['NIDIN', 6000], ['LELMI'], ['BR724'], ['BR723'], ...IBLIR] },
      BADAB: { name: 'BADAB 2P', pts: [['BADAB'], ['OKTOS', 9000], ['DIBMA'], ['LEGTA'], ['LATSI'], ['BR735'], ...RATUG] },
      LUNUR: { name: 'LUNUR 3P', pts: [['LUNUR', 10000], ['BR737', 8000], ['ROXET'], ['BR734'], ['BR733'], ...RATUG] },
      PESUR: { name: 'PESUR 4P', pts: [['PESUR', 12000], ['POSCU', 8000], ['BR734'], ['BR733'], ...RATUG] }
    }
  };
  // which arc each side joins, and so its merge point
  const MERGE = { '17': { W: 'NEPAM', E: 'GILVA' }, '35': { W: 'RIVIP', E: 'GODID' } };
  const EAST = ['BADAB', 'LUNUR', 'PESUR'];
  // where an arrival waits when there is no room on the arc: the charted hold on its STAR, above the arc's level. Flown inbound along the STAR
  // (the engine works the course out); the levels are set here, not charted
  const HOLDS_AIR = {
    '17': { ALUVA: ['BENTI', 6000], GENVU: ['BENTI', 6000], ETNOR: ['SANDO', 6000], MODNI: ['MODNI', 8000], NIDGI: ['TUNIX', 6000], BADAB: ['LUSAP', 8000], LUNUR: ['DIRBI', 8000], PESUR: ['LUTIV', 9000] },
    '35': { ALUVA: ['OKLAN', 6000], GENVU: ['OKLAN', 6000], ETNOR: ['LELMI', 6000], MODNI: ['MODNI', 8000], NIDGI: ['LELMI', 6000], BADAB: ['LATSI', 8000], LUNUR: ['ROXET', 8000], PESUR: ['RATUG', 9000] }
  };

  // ── ILS (3°): BR 109.90 (17, CAT II) and BG 110.50 (35, CAT I). The intermediate fix at 3,000 ft, the final approach fix 6.9 or 7.2 NM out
  const ILS = {
    '17': { loc: 'BR', freq: '109.90', ifx: 'BABLU', faf: 'ADVEV', ifAlt: 3000, missed: ['UNZIL'], missAlt: 3000, cat: 'II', mins: { vis: 300, ceil: 100 } },
    '35': { loc: 'BG', freq: '110.50', ifx: 'IDAVA', faf: 'TIXOM', ifAlt: 3000, missed: ['IRDAV'], missAlt: 3000, cat: 'I', mins: { vis: 550, ceil: 200 } }
  };

  // ── SIDs (RNAV): straight ahead to UNPUT (17) or ADIDO (35), initial climb 6,000 ft; not above 250 kt at the first turn
  const SIDS = {
    BEGOD: { '17': ['3C', ['UNPUT', 'SOGTI', 'BEGOD']], '35': ['3D', ['ADIDO', 'BR821', 'GISUK', 'ELLEB', 'SOGTI', 'BEGOD']] },
    EPOTU: { '17': ['3C', ['UNPUT', 'BR521', 'GISUK', 'BR523', 'EPOTU']], '35': ['3D', ['ADIDO', 'BR821', 'GISUK', 'ELLEB', 'BR823', 'EPOTU']] },
    GOKAB: { '17': ['2C', ['UNPUT', 'BR531', 'EKREL', 'BR626', 'OSPAS', 'GOKAB']], '35': ['2D', ['ADIDO', 'BR831', 'ROLGU', 'BR832', 'GOKAB']] },
    INTUM: { '17': ['2C', ['UNPUT', 'BR531', 'EKREL', 'BR533', 'INTUM']], '35': ['2D', ['ADIDO', 'INTUM']] },
    OLDAS: { '17': ['2C', ['UNPUT', 'BR521', 'GISUK', 'OLDAS']], '35': ['2D', ['ADIDO', 'OLDAS']] },
    REKLI: { '17': ['1C', ['UNPUT', 'BR521', 'GISUK', 'REKLI']], '35': ['1D', ['ADIDO', 'BR821', 'GISUK', 'BR825', 'REKLI']] },
    TINIG: { '17': ['2C', ['UNPUT', 'BR531', 'EKREL', 'BR626', 'BR535', 'TINIG']], '35': ['2D', ['ADIDO', 'BR831', 'ROLGU', 'EKREL', 'BR834', 'TINIG']] },
    TUXIL: { '17': ['4C', ['UNPUT', 'BAMLO', 'OMEXI', 'TUXIL']], '35': ['4D', ['ADIDO', 'BR821', 'GISUK', 'ELLEB', 'BAMLO', 'OMEXI', 'TUXIL']] }
  };
  const SID_TOP = 6000;

  // ── where the traffic goes: the entry point (its STAR) and the level it comes in at, the SID, and the approach sector (AD 2.22: West 121.005 for
  // BEGOD, EPOTU, OLDAS, REKLI and TUXIL, East 126.105 for GOKAB, INTUM and TINIG)
  const DIR = {
    N:  { entry: 'NIDGI', alt: 11000, sid: 'OLDAS', ctr: 'n', name: 'Florø, Ålesund, Kristiansund and the coast northwards' },
    NE: { entry: 'LUNUR', alt: 13000, sid: 'INTUM', ctr: 'n', name: 'Sogndal, Ørsta/Volda, Molde, Trondheim, Bodø and Tromsø' },
    E:  { entry: 'PESUR', alt: 14000, sid: 'GOKAB', ctr: 'e', name: 'Oslo, Stockholm and Helsinki' },
    SE: { entry: 'BADAB', alt: 15000, sid: 'TINIG', ctr: 'e', name: 'Copenhagen, Gdańsk, Budapest and Kristiansand' },
    S:  { entry: 'ALUVA', alt: 14000, sid: 'TUXIL', ctr: 's', name: 'Amsterdam, Frankfurt, Spain and the Mediterranean' },
    SL: { entry: 'GENVU', alt: 11000, sid: 'BEGOD', ctr: 's', name: 'Stavanger and Haugesund' },
    SW: { entry: 'MODNI', alt: 14000, sid: 'EPOTU', ctr: 'w', name: 'Aberdeen, London, Ireland and the Canaries' },
    W:  { entry: 'ETNOR', alt: 13000, sid: 'REKLI', ctr: 'w', name: 'Shetland, the Faroes and Iceland' }
  };
  const PLACE_DIR = {
    ENFL: 'N', ENAL: 'N', ENKB: 'N', ENSG: 'NE', ENOV: 'NE', ENML: 'NE', ENVA: 'NE', ENBO: 'NE', ENTC: 'NE', ENEV: 'NE', ENRO: 'NE', ENBL: 'NE',
    ENGM: 'E', ENTO: 'E', ESSA: 'E', EFHK: 'E', EETN: 'E', EVRA: 'E', EYVI: 'E', ESGG: 'E',
    EKCH: 'SE', EKBI: 'SE', EPGD: 'SE', EPKK: 'SE', EPWA: 'SE', EPKT: 'SE', LHBP: 'SE', ENCN: 'SE', EDDB: 'SE', EDDH: 'SE', LOWW: 'SE', LKPR: 'SE', LGAV: 'SE', LGKR: 'SE', LTAI: 'SE', LDSP: 'SE', LDDU: 'SE', EDDM: 'SE',
    EHAM: 'S', EDDF: 'S', EDDL: 'S', EBBR: 'S', LFPG: 'S', LFPB: 'S', LFMN: 'S', LSGG: 'S', LSZH: 'S', LEAL: 'S', LEPA: 'S', LEBL: 'S', LEMG: 'S', LIRF: 'S', LIMC: 'S',
    ENZV: 'SL', ENHD: 'SL', ENSO: 'SL',
    EGPD: 'SW', EGLL: 'SW', EGKK: 'SW', EGSS: 'SW', EGCC: 'SW', EGPH: 'SW', EGPF: 'SW', EGNT: 'SW', EIDW: 'SW', GCLP: 'SW', GCTS: 'SW', LPFR: 'SW', LPPT: 'SW',
    EGPB: 'W', EKVG: 'W', BIKF: 'W', KEWR: 'W', KJFK: 'W'
  };
  const dirFor = icao => DIR[PLACE_DIR[icao] || 'E'];

  // ── units (AD 2.18). Flesland Approach works two sectors, and Director the merge points and the ILS; one position works them here. Polaris
  // Control is the area control centre: 125.555 is its offshore sector over the Statfjord area (ENR 2.1); which of its other sectors has which
  // side of Bergen is assumed
  const UNITS = {
    atis: { name: 'Flesland Information', freq: '125.255' }, del: { name: 'Flesland Delivery', freq: '123.405' }, gnd: { name: 'Flesland Ground', freq: '121.905' }, twr: { name: 'Flesland Tower', freq: '119.105' },
    app: { name: 'Flesland Approach', freq: '121.005', alt: ['126.105'] }, east: { name: 'Flesland Approach', freq: '126.105' }, dir: { name: 'Flesland Director', freq: '118.855' }, deice: { name: 'De-ice', freq: '131.905' },
    off: { name: 'Polaris Control', freq: '125.555' }
  };
  const CTR = { n: ['Polaris Control', '120.655'], e: ['Polaris Control', '118.880'], s: ['Polaris Control', '124.705'], w: ['Polaris Control', '125.880'] };
  const TA = 7000, TZ = 'Europe/Oslo';
  const ALTERNATES = [['Stavanger', 'ENZV', 'BEGOD'], ['Oslo', 'ENGM', 'GOKAB'], ['Trondheim', 'ENVA', 'INTUM']];
  // the control zone (AD 2.17), class D from the ground to 2,000 ft
  const AIRSPACE = [{ name: 'CTR', base: 0, pts: [P('602800N', '0050100E'), P('602800N', '0051500E'), P('601900N', '0052200E'), P('600800N', '0052300E'), P('600700N', '0050200E'), P('602200N', '0045600E')] }];

  // ── offshore installations [name, lat, lon, how often]: OpenStreetMap's positions. How often is an estimate
  const INSTALLATIONS = [
    ['Troll A', 60.6451, 3.7248, 2], ['Troll B', 60.7739, 3.5014, 2], ['Troll C', 60.8858, 3.6097, 2], ['Oseberg A', 60.4912, 2.8249, 3], ['Oseberg C', 60.6078, 2.7739, 1.5], ['Oseberg Øst', 60.6999, 2.9329, 1], ['Oseberg Sør', 60.3896, 2.7953, 1.5],
    ['Brage', 60.5420, 3.0451, 1], ['Veslefrikk', 60.7822, 2.8962, 0.4], ['Gullfaks A', 61.1756, 2.1874, 2], ['Gullfaks B', 61.2024, 2.1995, 1.5], ['Gullfaks C', 61.2144, 2.2722, 2], ['Kvitebjørn', 61.0798, 2.4980, 1.2], ['Valemon', 61.0402, 2.3370, 0.5],
    ['Statfjord A', 61.2552, 1.8521, 1.5], ['Statfjord B', 61.2064, 1.8289, 1.5], ['Statfjord C', 61.2961, 1.9008, 1.5], ['Snorre A', 61.4488, 2.1416, 1.2], ['Snorre B', 61.5249, 2.2097, 1], ['Visund', 61.3697, 2.4572, 1], ['Gjøa', 61.3319, 3.8951, 0.6], ['Martin Linge', 60.5057, 2.0131, 1.2]
  ];

  // ── traffic: one real day of Bergen's boards (Wednesday 30 December 2026, tools/enbr/make_timetable.py), times UTC.
  // [arrival, from, arrival UTC, departure, to, departure UTC, type, days, stand]
  const TIMETABLE = [
    [null, null, null, 'SAS2861', 'EKCH', '04:50', 'E195', '1234567', null],
    [null, null, null, 'KLM1162', 'EHAM', '05:00', 'E190', '1234567', null],
    [null, null, null, 'SAS236', 'ENGM', '05:30', 'CRJ9', '1234567', null],
    ['WIF101', 'ENFL', '05:55', 'WIF102', 'ENFL', '07:10', 'DH8A', '1234567', null],
    ['WIF520', 'ENZV', '06:00', 'WIF523', 'ENZV', '06:45', 'DH8D', '1234567', null],
    ['WIF150', 'ENSG', '06:20', 'WIF151', 'ENSG', '07:25', 'DH8A', '1234567', null],
    ['SAS4152', 'ENZV', '06:30', 'SAS4135', 'ENZV', '07:05', 'A20N', '1234567', null],
    [null, null, null, 'WIF1303', 'ENVA', '06:30', 'DH8D', '1234567', null],
    [null, null, null, 'WIF562', 'ENKB', '06:35', 'DH8C', '1234567', null],
    [null, null, null, 'WIF622', 'ENTC', '06:50', 'E290', '1234567', null],
    [null, null, null, 'WIF392', 'EGPD', '06:50', 'DH8D', '1234567', null],
    [null, null, null, 'NOZ607', 'ENGM', '07:00', 'B738', '1234567', null],
    ['WZZ1745', 'EPGD', '07:20', 'WZZ1746', 'EPGD', '07:55', 'A21N', '1234567', null],
    [null, null, null, 'NOZ609', 'ENGM', '07:30', 'B738', '1234567', null],
    [null, null, null, 'SAS4154', 'ENVA', '07:35', 'CRJ9', '1234567', null],
    [null, null, null, 'NOZ1314', 'EGKK', '08:10', 'B738', '1234567', null],
    ['SAS4148', 'ENZV', '08:15', 'SAS260', 'ENGM', '09:10', 'CRJ9', '1234567', null],
    [null, null, null, 'NOZ611', 'ENGM', '08:20', 'B38M', '1234567', null],
    ['SAS255', 'ENGM', '08:35', 'SAS2865', 'EKCH', '09:10', 'CRJ9', '1234567', null],
    ['WIF524', 'ENZV', '08:35', 'WIF527', 'ENZV', '09:50', 'DH8D', '1234567', null],
    ['SAS2862', 'EKCH', '08:35', null, null, null, 'A20N', '1234567', null],
    ['WIF103', 'ENFL', '08:40', 'WIF104', 'ENFL', '09:45', 'DH8A', '1234567', null],
    ['WIF453', 'ENAL', '08:45', 'WIF454', 'ENAL', '10:00', 'DH8D', '1234567', null],
    ['WIF1004', 'ENHD', '08:45', 'WIF1007', 'ENHD', '09:55', 'DH8C', '1234567', null],
    ['NOZ606', 'ENGM', '08:55', 'NOZ1788', 'GCLP', '09:30', 'B738', '1234567', null],
    ['FIN805', 'ESSA', '08:55', 'FIN806', 'ESSA', '09:25', 'E190', '1234567', null],
    ['WIF586', 'ENCN', '08:55', 'WIF587', 'ENCN', '09:50', 'DH8D', '1234567', null],
    ['WIF563', 'ENKB', '09:00', 'WIF568', 'ENKB', '09:45', 'DH8C', '1234567', null],
    ['WIF406', 'ENGM', '09:00', 'WIF9500', 'ENGM', '09:50', 'DH8D', '1234567', null],
    ['KLM1163', 'EHAM', '09:05', 'KLM1164', 'EHAM', '09:50', 'E190', '1234567', null],
    ['WIF621', 'ENTC', '09:10', 'WIF9104', 'ENBO', '11:15', 'E290', '1234567', null],
    ['BCS3164', 'ENZV', '09:17', 'BCS3165', 'ENZV', '18:10', 'B738', '1234567', null],
    ['WIF1302', 'ENVA', '09:20', 'WIF506', 'ENML', '09:50', 'DH8D', '1234567', null],
    ['WIF9501', 'ENGM', '09:36', null, null, null, 'DH8D', '1234567', null],
    [null, null, null, 'WIF1364', 'ENVA', '09:40', 'DH8D', '1234567', null],
    ['WIF393', 'EGPD', '10:05', null, null, null, 'DH8D', '1234567', null],
    [null, null, null, 'NOZ1830', 'LEAL', '10:30', 'B738', '1234567', null],
    ['DLH872', 'EDDF', '11:10', 'DLH873', 'EDDF', '11:55', 'A319', '1234567', null],
    ['SAS4170', 'ENZV', '11:25', 'SAS262', 'ENGM', '12:00', 'A20N', '1234567', null],
    ['SAS257', 'ENGM', '11:45', 'SAS4167', 'ENZV', '12:25', 'E195', '1234567', null],
    ['WIF105', 'ENFL', '11:55', 'WIF106', 'ENFL', '12:45', 'DH8A', '1234567', null],
    ['WIF1008', 'ENHD', '11:55', 'WIF1011', 'ENHD', '13:15', 'DH8C', '1234567', null],
    ['WIF532', 'ENZV', '12:00', 'WIF1311', 'ENVA', '12:45', 'DH8D', '1234567', null],
    ['WIF588', 'ENCN', '12:05', 'WIF589', 'ENCN', '13:10', 'DH8D', '1234567', null],
    ['WIF507', 'ENML', '12:05', 'WIF415', 'ENGM', '13:10', 'DH8D', '1234567', null],
    ['WIF455', 'ENAL', '12:05', 'WIF456', 'ENAL', '13:15', 'DH8D', '1234567', null],
    ['WIF414', 'ENGM', '12:05', 'WIF535', 'ENZV', '13:15', 'DH8D', '1234567', null],
    ['WIF569', 'ENKB', '12:10', 'WIF570', 'ENKB', '13:05', 'DH8C', '1234567', null],
    ['WIF623', 'ENTC', '12:15', 'WIF626', 'ENTC', '13:25', 'E290', '1234567', null],
    ['WIF163', 'ENOV', '12:15', 'WIF170', 'ENOV', '12:50', 'DH8A', '1234567', null],
    ['KLM1167', 'EHAM', '12:25', 'KLM1168', 'EHAM', '13:00', 'B738', '1234567', null],
    ['WZZ2421', 'LHBP', '12:30', 'WZZ2422', 'LHBP', '13:05', 'A21N', '1234567', null],
    ['WIF1306', 'ENVA', '12:40', 'WIF680', 'ENVA', '14:30', 'DH8D', '1234567', null],
    ['NOZ1315', 'EGKK', '12:55', 'NOZ625', 'ENGM', '14:00', 'B738', '1234567', null],
    ['NOZ612', 'ENGM', '13:20', 'NOZ631', 'ENGM', '15:15', 'B738', '1234567', null],
    ['SAS2864', 'EKCH', '13:25', 'SAS2875', 'EKCH', '14:00', 'CRJ9', '1234567', null],
    [null, null, null, 'SAS4163', 'ENZV', '14:50', 'E195', '1234567', null],
    ['SAS4175', 'ENVA', '15:10', 'SAS4176', 'ENVA', '15:50', 'E195', '1234567', null],
    ['WIF457', 'ENAL', '15:20', 'WIF458', 'ENAL', '16:15', 'DH8D', '1234567', null],
    ['WIF1012', 'ENHD', '15:20', 'WIF572', 'ENKB', '16:05', 'DH8C', '1234567', null],
    ['NOZ618', 'ENGM', '15:25', 'NOZ637', 'ENGM', '16:40', 'B738', '1234567', null],
    ['WIF590', 'ENCN', '15:25', 'WIF591', 'ENCN', '16:10', 'DH8D', '1234567', null],
    ['WIF536', 'ENZV', '15:30', 'WIF1315', 'ENVA', '16:00', 'DH8D', '1234567', null],
    ['WIF571', 'ENKB', '15:30', null, null, null, 'DH8C', '1234567', null],
    ['WIF111', 'ENFL', '15:35', 'WIF114', 'ENFL', '16:50', 'DH8A', '1234567', null],
    ['WIF1365', 'ENVA', '15:40', 'WIF514', 'ENML', '16:10', 'DH8D', '1234567', null],
    ['WIF9105', 'ENBO', '15:40', null, null, null, 'E290', '1234567', null],
    ['KLM1169', 'EHAM', '15:50', 'KLM1170', 'EHAM', '16:40', 'E190', '1234567', null],
    [null, null, null, 'SAS278', 'ENGM', '16:00', 'CRJ9', '1234567', null],
    [null, null, null, 'WIF421', 'ENGM', '16:10', 'DH8D', '1234567', null],
    ['NOZ620', 'ENGM', '16:15', 'NOZ639', 'ENGM', '17:20', 'B738', '1234567', null],
    [null, null, null, 'WIF539', 'ENZV', '16:25', 'DH8D', '1234567', null],
    ['WIF538', 'ENZV', '16:35', 'WIF398', 'EGPD', '17:15', 'DH8D', '1234567', null],
    ['SAS4184', 'ENZV', '16:40', 'SAS4177', 'ENZV', '17:15', 'CRJ9', '1234567', null],
    ['NOZ622', 'ENGM', '16:55', 'NOZ1318', 'EGKK', '18:20', 'B38M', '1234567', null],
    ['FIN817', 'ESSA', '17:15', 'FIN818', 'ESSA', '17:55', 'E190', '1234567', null],
    ['WIF681', 'ENVA', '17:20', 'WIF4458', 'ENAL', '18:20', 'DH8D', '1234567', null],
    ['SAS277', 'ENGM', '17:20', 'SAS284', 'ENGM', '17:55', 'A20N', '1234567', null],
    ['NOZ624', 'ENGM', '17:35', 'NOZ645', 'ENGM', '18:45', 'B738', '1234567', null],
    ['SAS2872', 'EKCH', '18:00', 'SAS2869', 'EKCH', '18:35', 'E195', '1234567', null],
    ['WIF540', 'ENZV', '18:10', 'WIF545', 'ENZV', '19:15', 'DH8D', '1234567', null],
    ['WIF627', 'ENTC', '18:20', 'WIF630', 'ENTC', '19:15', 'E290', '1234567', null],
    ['WIF459', 'ENAL', '18:20', 'WIF460', 'ENAL', '19:15', 'DH8D', '1234567', null],
    ['WIF115', 'ENFL', '18:20', 'WIF116', 'ENFL', '19:35', 'DH8A', '1234567', null],
    ['NOZ628', 'ENGM', '18:20', null, null, null, 'B38M', '1234567', null],
    ['WIF592', 'ENCN', '18:25', 'WIF593', 'ENCN', '19:15', 'DH8D', '1234567', null],
    ['WIF515', 'ENML', '18:25', 'WIF427', 'ENGM', '19:20', 'DH8D', '1234567', null],
    ['WIF424', 'ENGM', '18:30', 'WIF684', 'ENVA', '19:25', 'DH8D', '1234567', null],
    ['WIF573', 'ENKB', '18:30', null, null, null, 'DH8C', '1234567', null],
    ['WIF158', 'ENSG', '18:40', 'WIF159', 'ENSG', '20:10', 'DH8A', '1234567', null],
    ['WIF1312', 'ENVA', '18:40', null, null, null, 'DH8D', '1234567', null],
    ['NOZ1831', 'LEAL', '18:40', null, null, null, 'B738', '1234567', null],
    ['SAS4187', 'ENVA', '18:55', null, null, null, 'E195', '1234567', null],
    ['NOZ632', 'ENGM', '18:55', null, null, null, 'B738', '1234567', null],
    ['WZZ1757', 'EPGD', '20:25', 'WZZ1758', 'EPGD', '21:00', 'A21N', '1234567', null],
    ['WIF399', 'EGPD', '20:30', null, null, null, 'DH8D', '1234567', null],
    ['NOZ638', 'ENGM', '21:05', null, null, null, 'B738', '1234567', null],
    ['NOZ1789', 'GCLP', '21:10', null, null, null, 'B738', '1234567', null],
    ['WIF546', 'ENZV', '21:15', null, null, null, 'DH8D', '1234567', null],
    ['DLH876', 'EDDF', '22:00', null, null, null, 'A319', '1234567', null],
    ['WIF685', 'ENVA', '22:10', null, null, null, 'DH8D', '1234567', null],
    ['KLM1171', 'EHAM', '22:25', null, null, null, 'E295', '1234567', null],
    ['NOZ1319', 'EGKK', '22:55', null, null, null, 'B738', '1234567', null],
    ['SAS2870', 'EKCH', '23:25', null, null, null, 'CRJ9', '1234567', null]
  ];
  const LONG_STAY = [];
  const EXTRA = [
    { cs: 'WIF410', t: 'DH8D', k: 'ARR', o: 'ENGM' }, { cs: 'NOZ615', t: 'B738', k: 'DEP', d: 'ENGM' }, { cs: 'SAS4156', t: 'A20N', k: 'ARR', o: 'ENVA' }, { cs: 'WIF529', t: 'DH8D', k: 'DEP', d: 'ENZV' },
    { cs: 'KLM1165', t: 'E295', k: 'ARR', o: 'EHAM' }, { cs: 'WIF625', t: 'E290', k: 'DEP', d: 'ENTC' }, { cs: 'WIF107', t: 'DH8A', k: 'ARR', o: 'ENFL' }, { cs: 'DLH875', t: 'A319', k: 'DEP', d: 'EDDF' },
    { cs: 'SAS2867', t: 'A20N', k: 'ARR', o: 'EKCH' }, { cs: 'NOZ623', t: 'B38M', k: 'DEP', d: 'ENGM' }, { cs: 'WZZ1747', t: 'A21N', k: 'ARR', o: 'EPGD' }, { cs: 'BAW780', t: 'A320', k: 'DEP', d: 'EGLL' }
  ];
  const EXERCISES = {
    dep: { name: 'Bergen 1 · Delivery, Yankee and a SID off runway 17', wx: 'fair', rwy: '17', at: '11:00', sched: [{ cs: 'SAS262', t: 'A20N', k: 'DEP', d: 'ENGM', m: 0, stand: '17' }] },
    arr: { name: 'Bergen 2 · The point merge to the ILS 17', wx: 'fair', rwy: '17', at: '11:00', sched: [{ cs: 'KLM1163', t: 'E295', k: 'ARR', o: 'EHAM', m: 0 }] },
    hdep: { name: 'Bergen 3 · Outbound to Troll from TLOF Delta', wx: 'fair', rwy: '17', at: '11:00', sched: [], heli: [{ k: 'OUT', cs: 'HKS41A', apron: 'HC', dest: 'Troll A', in: 6, pob: 18 }] },
    harr: { name: 'Bergen 4 · Inbound by VENIN, crossing behind the landings', wx: 'fair', rwy: '17', at: '11:00', sched: [], heli: [{ k: 'IN', cs: 'NOR27', apron: 'HN', dest: 'Oseberg A', nm: 26, pob: 15 }] },
    low: { name: 'Bergen 5 · Low cloud: a helicopter on the ILS', wx: 'rain', rwy: '17', at: '11:00', sched: [{ cs: 'WIF532', t: 'DH8D', k: 'ARR', o: 'ENZV', m: 0 }], heli: [{ k: 'IN', cs: 'HKS55', apron: 'HC', dest: 'Gullfaks A', nm: 30, pob: 17 }] },
    mix: { name: 'Bergen 6 · Aeroplanes and helicopters side by side', wx: 'north', rwy: '35', at: '11:00', sched: [{ cs: 'NOZ612', t: 'B738', k: 'ARR', o: 'ENGM', m: 0 }, { cs: 'WIF589', t: 'DH8D', k: 'DEP', d: 'ENCN', m: 0, stand: '11' }],
      heli: [{ k: 'OUT', cs: 'LTR12', apron: 'HL', dest: 'Martin Linge', in: 30, pob: 11 }, { k: 'IN', cs: 'HKS23C', apron: 'HC', dest: 'Troll B', nm: 26, pob: 16 }] }
  };
  const WX_PRESETS = {
    fair:  { name: 'A dry day, light south-easterly: runway 17',              short: 'Runway 17',  metar: 'ENBR 311020Z 16009KT 9999 FEW035 SCT060 05/01 Q1019' },
    north: { name: 'Northerly after the front: runway 35',                    short: 'Runway 35',  metar: 'ENBR 311020Z 34012KT 9999 FEW020 SCT045 02/M03 Q1015' },
    rain:  { name: 'Bergen rain and low cloud: helicopters on the ILS',       short: 'Rain',       metar: 'ENBR 311020Z 18014KT 2800 RA BR SCT003 BKN005 OVC009 07/07 Q0998' },
    snow:  { name: 'Snow showers: de-icing before departure',                 short: 'Snow',       metar: 'ENBR 311020Z 33010KT 4000 SHSN FEW008 BKN016 M01/M02 Q1002' },
    storm: { name: 'South-westerly gale: windshear on short final',           short: 'Gale',       metar: 'ENBR 311020Z 22032G48KT 9000 SHRA SCT014 BKN022CB 07/03 Q0974' },
    fog:   { name: 'Fog off the fjord: CAT II on runway 17',                  short: 'Fog',        metar: 'ENBR 310620Z 00000KT 0350 R17/0400N FG VV001 01/01 Q1031' },
    calm:  { name: 'A still summer evening',                                  short: 'Calm',       metar: 'ENBR 311020Z VRB02KT CAVOK 17/09 Q1026' }
  };

  // airline radio telephony. Helibus (CHC) and Norske (Bristow Norway) are the published helicopter callsigns; Lufttransport's name is used for it
  const TEL = { SAS: 'Scandinavian', NOZ: 'Nordic', NAX: 'Nor Shuttle', WIF: 'Wideroe', KLM: 'KLM', DLH: 'Lufthansa', FIN: 'Finnair', WZZ: 'Wizz Air', BCS: 'Eurotrans', BAW: 'Speedbird', LOG: 'Logan', RYR: 'Ryanair', EZY: 'Easy', AFR: 'Airfrans', SWR: 'Swiss', BTI: 'Air Baltic', TOM: 'Tomjet',
    LOT: 'Lot', AUA: 'Austrian', ICE: 'Iceair', EWG: 'Eurowings', HKS: 'Helibus', NOR: 'Norske', LTR: 'Lufttransport' };
  const AIRLINE_ICAO = { SK: 'SAS', DY: 'NOZ', D8: 'NOZ', WF: 'WIF', KL: 'KLM', LH: 'DLH', AY: 'FIN', W6: 'WZZ', W9: 'WZZ', QY: 'BCS', BA: 'BAW', LM: 'LOG', FR: 'RYR', U2: 'EZY', AF: 'AFR', LX: 'SWR', BT: 'BTI', BY: 'TOM', LO: 'LOT', OS: 'AUA', FI: 'ICE', EW: 'EWG' };
  const AIRLINE_TYPE = { SAS: 'A20N', NOZ: 'B738', WIF: 'DH8D', KLM: 'E295', DLH: 'A319', FIN: 'E190', WZZ: 'A21N', BCS: 'B738', BAW: 'A320', LOG: 'AT76', RYR: 'B738', EZY: 'A320', AFR: 'BCS3', SWR: 'BCS1', BTI: 'BCS3', TOM: 'B38M', LOT: 'B38M', AUA: 'A320', ICE: 'B38M', EWG: 'A320' };
  // the usual stands: Wideroe on the southern apron and the northern one, everyone else round the terminal's piers; freight on the northern
  // apron. The AIP gives no allocation, so this is assumed
  const STAND_OF = { WIF: ['2', '3', '4', '5', '6', '7', '8', '11', '9', '41', '43', '46', '47', '48'], BCS: ['48', '47', '41', '43'] };
  const STAND_SPAN = { 2: 30, 9: 30, 10: 36, 11: 30, 24: 65, 27: 65, 15: 36, 16: 36, 17: 36, 18: 36, 19: 36, 20: 36, 23: 36, 25: 36, 26: 36, 28: 36, 29: 36, 31: 36, 32: 36, '1L': 36, '1R': 36, 3: 36, 4: 36, 5: 36, 6: 36, 7: 36, 8: 36, 41: 36, 43: 36, 46: 36, 47: 36, 48: 36 };
  // 10 lies between 9 and 11
  const STAND_VACANT = { 10: ['9', '11'] };
  const TYPES = {
    B38M: { name: '737 MAX 8',      wake: 'M', vapp: 145, vr: 150, climb: 2400, desc: 2100, cruise: 290, span: 35.9, len: 39.5, shape: 'jet' },
    BCS1: { name: 'A220-100',       wake: 'M', vapp: 128, vr: 135, climb: 2700, desc: 2000, cruise: 290, span: 35.1, len: 35.0, shape: 'jet' },
    BCS3: { name: 'A220-300',       wake: 'M', vapp: 133, vr: 138, climb: 2700, desc: 2100, cruise: 290, span: 35.1, len: 38.7, shape: 'jet' },
    E190: { name: 'Embraer 190',    wake: 'M', vapp: 128, vr: 135, climb: 2500, desc: 2000, cruise: 280, span: 28.7, len: 36.2, shape: 'jet' },
    E195: { name: 'Embraer 195',    wake: 'M', vapp: 130, vr: 138, climb: 2400, desc: 2000, cruise: 280, span: 28.7, len: 38.7, shape: 'jet' },
    E290: { name: 'Embraer 190-E2', wake: 'M', vapp: 124, vr: 134, climb: 2500, desc: 2000, cruise: 280, span: 33.7, len: 36.2, shape: 'jet' },
    E295: { name: 'Embraer 195-E2', wake: 'M', vapp: 127, vr: 138, climb: 2400, desc: 2000, cruise: 280, span: 35.1, len: 41.5, shape: 'jet' },
    CRJ9: { name: 'CRJ900',         wake: 'M', vapp: 135, vr: 140, climb: 2500, desc: 2000, cruise: 280, span: 24.9, len: 36.2, shape: 'jet' },
    DH8A: { name: 'Dash 8-100',     wake: 'M', vapp: 100, vr: 95,  climb: 1500, desc: 1500, cruise: 230, span: 25.9, len: 22.3, shape: 'prop' },
    DH8C: { name: 'Dash 8-300',     wake: 'M', vapp: 108, vr: 105, climb: 1500, desc: 1500, cruise: 235, span: 27.4, len: 25.7, shape: 'prop' },
    DH8D: { name: 'Dash 8 Q400',    wake: 'M', vapp: 120, vr: 120, climb: 1900, desc: 1700, cruise: 270, span: 28.4, len: 32.8, shape: 'prop' }
  };
  const PLACES = {
    'aberdeen': 'EGPD', 'alesund': 'ENAL', 'alicante': 'LEAL', 'amsterdam': 'EHAM', 'antalya': 'LTAI', 'barcelona': 'LEBL', 'berlin': 'EDDB', 'billund': 'EKBI', 'bodo': 'ENBO', 'budapest': 'LHBP', 'copenhagen': 'EKCH', 'dubrovnik': 'LDDU', 'dublin': 'EIDW',
    'edinburgh': 'EGPH', 'floro': 'ENFL', 'forde': 'ENBL', 'frankfurt': 'EDDF', 'gdansk': 'EPGD', 'gran canaria': 'GCLP', 'hamburg': 'EDDH', 'haugesund': 'ENHD', 'helsinki': 'EFHK', 'katowice': 'EPKT', 'krakow': 'EPKK', 'kristiansand': 'ENCN', 'kristiansund': 'ENKB',
    'london': 'EGKK', 'london gatwick': 'EGKK', 'london heathrow': 'EGLL', 'london stansted': 'EGSS', 'malaga': 'LEMG', 'manchester': 'EGCC', 'molde': 'ENML', 'munich': 'EDDM', 'nice': 'LFMN', 'orsta/volda': 'ENOV', 'orsta-volda': 'ENOV', 'oslo': 'ENGM', 'oslo gardermoen': 'ENGM',
    'palma': 'LEPA', 'palma de mallorca': 'LEPA', 'paris': 'LFPG', 'reykjavik': 'BIKF', 'riga': 'EVRA', 'rome': 'LIRF', 'roros': 'ENRO', 'sandefjord': 'ENTO', 'shetland islands': 'EGPB', 'sogndal': 'ENSG', 'split': 'LDSP', 'stavanger': 'ENZV', 'stockholm': 'ESSA', 'tenerife': 'GCTS',
    'tromso': 'ENTC', 'trondheim': 'ENVA', 'vagar': 'EKVG', 'vienna': 'LOWW', 'vilnius': 'EYVI', 'warsaw': 'EPWA', 'zurich': 'LSZH'
  };
  const AIRPORTS = {
    ENBR: [60.2934, 5.2181, 'Bergen'], ENZV: [58.8767, 5.6378, 'Stavanger'], ENGM: [60.1939, 11.1004, 'Oslo'], ENVA: [63.4578, 10.9240, 'Trondheim'], ENTC: [69.6833, 18.9189, 'Tromsø'], ENBO: [67.2692, 14.3653, 'Bodø'], ENAL: [62.5625, 6.1197, 'Ålesund'],
    ENKB: [63.1118, 7.8245, 'Kristiansund'], ENML: [62.7447, 7.2625, 'Molde'], ENFL: [61.5836, 5.0247, 'Florø'], ENSG: [61.1561, 7.1378, 'Sogndal'], ENOV: [62.1800, 6.0741, 'Ørsta/Volda'], ENBL: [61.3911, 5.7569, 'Førde'], ENHD: [59.3453, 5.2084, 'Haugesund'],
    ENCN: [58.2042, 8.0854, 'Kristiansand'], ENTO: [59.1867, 10.2586, 'Sandefjord'], ENRO: [62.5784, 11.3423, 'Røros'], ENSO: [59.7919, 5.3408, 'Stord'], ENEV: [68.4913, 16.6781, 'Harstad/Narvik'],
    EKCH: [55.6181, 12.6561, 'Copenhagen'], EKBI: [55.7403, 9.1518, 'Billund'], EKVG: [62.0636, -7.2772, 'Vágar'], ESSA: [59.6519, 17.9186, 'Stockholm'], ESGG: [57.6628, 12.2798, 'Gothenburg'], EFHK: [60.3172, 24.9633, 'Helsinki'], EETN: [59.4133, 24.8328, 'Tallinn'], EVRA: [56.9236, 23.9711, 'Riga'],
    EYVI: [54.6341, 25.2858, 'Vilnius'], EPGD: [54.3776, 18.4662, 'Gdańsk'], EPKK: [50.0777, 19.7848, 'Kraków'], EPKT: [50.4743, 19.0800, 'Katowice'], EPWA: [52.1657, 20.9671, 'Warsaw'], LHBP: [47.4369, 19.2556, 'Budapest'], EDDB: [52.3667, 13.5033, 'Berlin'], EDDH: [53.6304, 9.9882, 'Hamburg'],
    EDDF: [50.0379, 8.5622, 'Frankfurt'], EDDL: [51.2895, 6.7668, 'Düsseldorf'], EDDM: [48.3538, 11.7861, 'Munich'], EHAM: [52.3086, 4.7639, 'Amsterdam'], EBBR: [50.9014, 4.4844, 'Brussels'], LFPG: [49.0097, 2.5479, 'Paris CDG'], LFPB: [48.9694, 2.4414, 'Paris Le Bourget'], LFMN: [43.6653, 7.2150, 'Nice'],
    LSGG: [46.2381, 6.1090, 'Geneva'], LSZH: [47.4647, 8.5492, 'Zurich'], LOWW: [48.1103, 16.5697, 'Vienna'], LKPR: [50.1008, 14.2600, 'Prague'], LEAL: [38.2822, -0.5582, 'Alicante'], LEPA: [39.5517, 2.7388, 'Palma'], LEBL: [41.2971, 2.0785, 'Barcelona'], LEMG: [36.6749, -4.4991, 'Málaga'],
    LIRF: [41.8003, 12.2389, 'Rome'], LIMC: [45.6306, 8.7281, 'Milan'], LGAV: [37.9364, 23.9445, 'Athens'], LGKR: [39.6019, 19.9117, 'Corfu'], LTAI: [36.8987, 30.8005, 'Antalya'], LDSP: [43.5389, 16.2980, 'Split'], LDDU: [42.5614, 18.2682, 'Dubrovnik'], GCLP: [27.9319, -15.3866, 'Gran Canaria'], GCTS: [28.0445, -16.5725, 'Tenerife South'],
    LPFR: [37.0144, -7.9659, 'Faro'], LPPT: [38.7742, -9.1342, 'Lisbon'], EGPD: [57.2019, -2.1978, 'Aberdeen'], EGPB: [59.8789, -1.2956, 'Sumburgh'], EGLL: [51.4700, -0.4543, 'London Heathrow'], EGKK: [51.1481, -0.1903, 'London Gatwick'], EGSS: [51.8850, 0.2350, 'London Stansted'], EGCC: [53.3537, -2.2750, 'Manchester'],
    EGPH: [55.9500, -3.3725, 'Edinburgh'], EGPF: [55.8719, -4.4331, 'Glasgow'], EGNT: [55.0375, -1.6917, 'Newcastle'], EIDW: [53.4213, -6.2701, 'Dublin'], BIKF: [63.9850, -22.6056, 'Reykjavík Keflavík'], KEWR: [40.6900, -74.1750, 'Newark'], KJFK: [40.6400, -73.7790, 'New York JFK']
  };

  return {
    icao: 'ENBR', iata: 'BGO', name: 'Bergen', city: 'Bergen', country: 'Norway', arp: P('601737N', '0051305E'), elev: 171,
    FIX, NAV, VRP, RWY, STARS, MERGE, EAST, HOLDS_AIR, ILS, SIDS, SID_TOP, DIR, PLACE_DIR, dirFor, UNITS, CTR, TA, TZ, ALTERNATES, AIRSPACE, INSTALLATIONS,
    TIMETABLE, LONG_STAY, EXTRA, EXERCISES, WX_PRESETS, TEL, AIRLINE_ICAO, AIRLINE_TYPE, STAND_OF, STAND_SPAN, STAND_VACANT, TYPES, PLACES, AIRPORTS,
    data: { metar: 'enbr/metar.txt', flights: 'enbr/flights.json' },
    features: { roadCrossing: false, sra: false, ils: true, rnavSids: true, singleRunway: true, mixedMode: true, helicopters: true }
  };
})();
if (typeof module !== 'undefined') module.exports = ENBR;
