// ═════════════════════════ Aberdeen (EGPD) airport profile ═════════════════════════
// Everything the Clearway engine needs to know that is true only of Aberdeen. Sources: UK AIP AD 2 EGPD (AIRAC 24 DEC 2026:
// the text, the aerodrome chart 2-1, the parking/docking chart 2-2, the entry/exit lanes chart 4-1, the ILS and RNP approach
// charts 8-1 to 8-8), UK AIP ENR 1.6 4.5 (the Helicopter Main Routing Indicators), ENR 2.1 (the CTR and CTAs), ENR 6-23, 6-24
// and 6-26 (the offshore sectors, the East Shetland Basin and the HMRI charts), and the VATSIM UK Aberdeen documents (ADC,
// APC and HEL: initial climbs, agreed levels, stands, the helicopters' standard departures and arrivals).
// The ground layout is egpd-ground.js (tools/egpd_ground.py); the installations are read off the charts (tools/egpd/).
// Positions are lat/lon (WGS84); bearings are TRUE unless named "mag" (variation 0.1°E: the same to the degree).
// Aberdeen has one main runway, 16/34 (1,953 m), and three helicopter runways: 05/23, which crosses it, 14/32, which crosses it
// further south, and 36. About half its movements are helicopters to the North Sea installations, from four operators' bases round
// the field. There are no SIDs or STARs: every departure gets an ATS route clearance, a release and an instruction after departure.

const EGPD = (() => {
  const ll = (s) => {                                     // '571209.12N' / '0021153.4W' → decimal degrees
    const m = s.match(/^(\d{2,3})(\d{2})(\d{2}(?:\.\d+)?)([NSEW])$/);
    const v = +m[1] + m[2]/60 + m[3]/3600; return /[SW]/.test(m[4]) ? -v : v;
  };
  const P = (lat, lon) => [ll(lat), ll(lon)];

  // ── fixes: AD 2 EGPD, the RNP charts' coding tables, ENR 4.4
  const FIX = {
    GLESK: P('565400.00N', '0024745.28W'), LAVTI: P('570818N', '0022417W'), BALID: P('562949.16N', '0015706.88W'), MADAD: P('555447.35N', '0014402.48W'),
    LESNI: P('573233.14N', '0011622.40W'), SMOKI: P('574637.00N', '0023555.62W'), ODMIX: P('565812.06N', '0012802.95E'), RIVOT: P('562428.71N', '0004637.49E'),
    RIKKY: P('572215.05N', '0021923.02W'), PD16F: P('571742.55N', '0021600.38W'), AZDAT: P('570141.64N', '0020412.91W'), PD34F: P('570636.51N', '0020748.85W'),
    DOWNI: P('570439N', '0020621W'),
    // the helicopter routes' points: PETOX, SPIKE, GORSE, TYSTI, TIRIK, MOCHA, VANOR, NOBAL (ENR 1.6), ATSIB (ENR 4.4); SHRUB and
    // Bridge of Don are read off the charts (±0.1 NM); Corby Loch's southern shore off chart 4-1
    PETOX: P('573333N', '0014902W'), HACKLEY: P('571949N', '0015717W'), SPIKE: P('573226N', '0013953W'), GORSE: P('571037N', '0015351W'),
    TYSTI: P('592224N', '0011440W'), TIRIK: P('593219N', '0011214W'), MOCHA: P('593256N', '0012159W'), VANOR: P('571408N', '0020304W'), NOBAL: P('571518N', '0020336W'),
    ATSIB: P('572629N', '0014337W'), SHRUB: [57.3017, -1.8141], BOD: [57.1829, -2.1008], CORBY: [57.2130, -2.1260]
  };
  const NAV = {
    ADN: { name: 'Aberdeen VOR/DME', freq: '114.30', p: P('571837.62N', '0021602.09W') },
    ATF: { name: 'Aberdeen NDB', freq: '348', p: P('570439.04N', '0020620.53W') }
  };
  // visual reporting points (chart 4-1)
  const VRP = { PETERHEAD: [57.505, -1.778], TURRIFF: [57.538, -2.455], MELDRUM: [57.385, -2.399], INSCH: [57.342, -2.611], BANCHORY: [57.049, -2.503], STONEHAVEN: [56.962, -2.210] };

  const RWY = {
    lo: '16', hi: '34', magHdg: { '16': 158, '34': 338 }, var: 0.1,
    thr: { '16': P('571238.05N', '0021215.00W'), '34': P('571139.43N', '0021131.74W') }, elev: { '16': 205, '34': 215 }, length: 1953, width: 46
  };

  // ── arrivals: no STARs. How Scottish Control hands them over (VATSIM APC, "Inbound/Outbound Agreements"): P600 from the south
  // descending to FL120; from MADAD the same; P600 from the north-east FL120 level at ADN; Y904 from the north-west FL90 level at
  // ADN; Y905 from the north FL120; and from outside controlled airspace to the east FL120. Aberdeen Radar then vectors them to
  // the ILS; ADN is the main hold.
  const STARS = {
    'P600 south': { from: 'SW', route: true, pts: [['PDSW'], ['GLESK', 12000]] },
    'MADAD':      { from: 'S',  route: true, pts: [['MADAD'], ['BALID', 12000]] },
    'RIVOT':      { from: 'SE', route: true, pts: [['RIVOT', 12000]] },
    'ODMIX':      { from: 'E',  route: true, pts: [['ODMIX', 12000]] },
    'P600 north': { from: 'NE', route: true, pts: [['PDNE'], ['LESNI', 12000]] },
    'Y905':       { from: 'N',  route: true, pts: [['TYSTI'], ['PETOX', 12000]] },
    'Y904':       { from: 'NW', route: true, pts: [['PDNW'], ['SMOKI', 9000]] }
  };
  const HOLDS_AIR = {
    ADN:   { inb: 158, turn: 'L', min: 2500, max: 11000, maxKt: 210 },
    DOWNI: { inb: 338, turn: 'R', min: 2500, max: 11000, maxKt: 210 }
  };
  // ── ILS/DME (charts 8-1 and 8-4): I-AX (16) and I-ABD (34), both 109.90, 3°, CAT I only: OCA 385 ft for 16 (category C, 180 ft above
  // the threshold). Platform 2,500 ft, the glidepath met at 7.1 NM. Missed approach: straight ahead to 3,000 ft, then as directed.
  const ILS = {
    '16': { loc: 'I-AX',  freq: '109.90', ifx: 'RIKKY', faf: 'PD16F', ifAlt: 2500, missed: ['M16'], missAlt: 3000 },
    '34': { loc: 'I-ABD', freq: '109.90', ifx: 'AZDAT', faf: 'PD34F', ifAlt: 2500, missed: ['M34'], missAlt: 3000 }
  };

  // ── departures: no SIDs. The clearance is the route's first fix and an initial climb (FL110; FL80 on Y904), and Aberdeen Radar
  // gives the instruction after departure with the release (AD 2.22, preferred departure routes: off 16 straight ahead to ADN D8.5, then right
  // to LAVTI and GLESK, or left; off 34 straight ahead to 1,000 ft above the aerodrome, then the turn).
  const DEP_ROUTES = {
    SW: { route: 'P600', via: ['GLESK'], top: 11000, r16: ['LAVTI'] },
    S:  { route: 'BALID', via: ['BALID', 'MADAD'], top: 11000, track: true },
    SE: { route: 'RIVOT', via: ['RIVOT'], top: 11000, track: true },
    E:  { route: 'ODMIX', via: ['ODMIX'], top: 11000, track: true },
    NE: { route: 'P600', via: ['LESNI'], top: 11000 },
    N:  { route: 'Y905', via: ['PETOX', 'TYSTI'], top: 11000 },
    NW: { route: 'Y904', via: ['SMOKI'], top: 8000 }
  };
  const DEP_ALT = 11000;
  const DIR = {
    SW: { star: 'P600 south', entry: 'PDSW', dep: 'SW', ctr: 's', name: 'England, Wales, Ireland, Spain, Portugal and the Canaries' },
    S:  { star: 'MADAD', entry: 'MADAD', dep: 'S', ctr: 's', name: 'the east of England and France' },
    SE: { star: 'RIVOT', entry: 'RIVOT', dep: 'SE', ctr: 'e', name: 'the Netherlands, Belgium and southern Germany' },
    E:  { star: 'ODMIX', entry: 'ODMIX', dep: 'E', ctr: 'e', name: 'northern Germany, Denmark and Poland' },
    NE: { star: 'P600 north', entry: 'PDNE', dep: 'NE', ctr: 'n', name: 'Norway and Sweden' },
    N:  { star: 'Y905', entry: 'TYSTI', dep: 'N', ctr: 'n', name: 'Shetland' },
    NW: { star: 'Y904', entry: 'PDNW', dep: 'NW', ctr: 'n', name: 'Orkney, Wick, Inverness and Iceland' }
  };
  const PLACE_DIR = {
    EGLL: 'SW', EGKK: 'SW', EGGW: 'SW', EGSS: 'SW', EGLC: 'SW', EGCC: 'SW', EGBB: 'SW', EGGD: 'SW', EGPH: 'SW', EGPF: 'SW', EGPN: 'SW', EGFF: 'SW', EGHI: 'SW', EGNM: 'SW',
    EIDW: 'SW', EGAA: 'SW', EGAC: 'SW', GCTS: 'SW', GCRR: 'SW', GCLP: 'SW', LEAL: 'SW', LEMG: 'SW', LEPA: 'SW', LEBL: 'SW', LPFR: 'SW', LFPG: 'SW', LFLB: 'SW', LFLL: 'SW',
    EGNT: 'S', EGNV: 'S', EGNX: 'S', EGSH: 'S', EGNJ: 'S', EGMC: 'S',
    EHAM: 'SE', EBBR: 'SE', EHRD: 'SE', EDDF: 'SE', EDDM: 'SE', LGKR: 'SE', LTAI: 'SE', LTBS: 'SE',
    EPGD: 'E', EPKK: 'E', EKCH: 'E', EDDH: 'E', EKEB: 'E', EKBI: 'E', EPWA: 'E',
    ENBR: 'NE', ENZV: 'NE', ENGM: 'NE', ESGG: 'NE', ESSA: 'NE', EGPB: 'N', EGET: 'N',
    EGPA: 'NW', EGPC: 'NW', EGPE: 'NW', EGPO: 'NW', BIKF: 'NW', EKVG: 'NW'
  };
  const dirFor = icao => DIR[PLACE_DIR[icao] || 'SW'];

  const UNITS = {
    atis: { name: 'Aberdeen Information', freq: '121.855' }, gnd: { name: 'Aberdeen Ground', freq: '121.705' }, twr: { name: 'Aberdeen Tower', freq: '118.105' },
    app: { name: 'Aberdeen Radar', freq: '119.055' }, dir: { name: 'Aberdeen Director', freq: '128.305' }, fire: { name: 'Aberdeen Fire', freq: '121.605' },
    // the offshore positions (AD 2.18, ENR 6-23): the inner helicopter sector, then on and north of HMRI 065 or south of it; Sumburgh and Brent beyond
    heli: { name: 'Aberdeen Radar', freq: '134.100' }, north: { name: 'Aberdeen Radar', freq: '135.175' }, south: { name: 'Aberdeen Radar', freq: '132.550' }
  };
  const CTR = { s: ['Scottish Control', '134.775'], e: ['Scottish Control', '134.855'], n: ['Scottish Control', '125.680'] };
  const TA = 6000, TZ = 'Europe/London';
  const ALTERNATES = [['Edinburgh', 'EGPH', 'GLESK'], ['Inverness', 'EGPE', 'SMOKI'], ['Newcastle', 'EGNT', 'BALID']];

  // ── Class D airspace (ENR 2.1, AD 2.17): the control zone (surface to FL115) and the control areas with their bases. Rings of
  // [lat, lon]; ['arc', centre, end, clockwise] is an arc of 10 NM radius.
  const AIRSPACE = (() => {
    const N0 = P('571834N', '0021602W'), S0 = P('570531N', '0020740W'), F0 = P('571207N', '0021152W');
    return [
      { name: 'CTR', base: 0, pts: [P('572100N', '0015802W'), P('571522N', '0015428W'), ['arc', F0, P('570850N', '0022913W'), 1], P('571519N', '0023327W'), ['arc', N0, P('572100N', '0023356W'), 1]] },
      { name: 'CTA 1', base: 1500, pts: [P('572153N', '0015835W'), P('572100N', '0015802W'), P('572100N', '0023356W'), ['arc', N0, P('572153N', '0015835W'), 1]] },
      { name: 'CTA 2', base: 1500, pts: [P('571522N', '0015428W'), P('570845N', '0015019W'), ['arc', S0, P('570214N', '0022458W'), 1], P('570850N', '0022913W'), ['arc', F0, P('571522N', '0015428W'), -1]] },
      { name: 'CTA 3', base: 3000, pts: [P('572100N', '0023356W'), ['arc', N0, P('571519N', '0023327W'), -1], P('570214N', '0022458W'), ['arc', S0, P('565533N', '0020635W'), -1], P('565450N', '0022800W'), P('571327N', '0024010W')] },
      { name: 'CTA 4', base: 4500, pts: [P('571327N', '0024010W'), P('565450N', '0022800W'), P('565433N', '0023557W'), P('570015N', '0025056W')] }
    ];
  })();

  // ── the Helicopter Main Routing Indicators (ENR 1.6 4.5.2.3): tracks from the ADN VOR, 3° apart, outbound and inbound in turn
  // (023 out, 026 in, 029 out …), each ending at a gate of the East Shetland Basin or at the median line. North of 086 they are joined and
  // left on HMRI Whiskey or Echo along the coast; the southern ones start 40 DME out and end 30 DME in. 1,500 ft to FL85.
  const HMRI = [
    ['023', '612412N', '0003900E', 'GOLF'], ['026', '605828N', '0004555E', 'JULIET'], ['029', '604846N', '0010430E', 'LIMA'], ['032', '603808N', '0012042E', 'NOVEMBER'],
    ['035', '603300N', '0014257E', 'OSCAR'], ['038', '602326N', '0015851E'], ['041', '600658N', '0020200E'], ['044', '595102N', '0020249E'],
    ['047', '593014N', '0015015E'], ['050', '591341N', '0014136E'], ['053', '590103N', '0013811E'], ['056', '584942N', '0013510E'],
    ['059', '583924N', '0013227E'], ['062', '582958N', '0012959E'], ['065', '582221N', '0013204E'], ['068', '581553N', '0013804E'],
    ['071', '580923N', '0014403E'], ['074', '580248N', '0015004E'], ['077', '575606N', '0015608E'], ['080', '574904N', '0020028E'],
    ['083', '574153N', '0020408E'], ['086', '573435N', '0020749E'], ['089', '572709N', '0021133E'], ['092', '571931N', '0021521E'],
    ['095', '571139N', '0021915E'], ['098', '570328N', '0022316E'], ['101', '565455N', '0022726E'], ['104', '564556N', '0023147E'],
    ['107', '563633N', '0023535E'], ['110', '562416N', '0025108E'], ['113', '560957N', '0030900E'], ['116', '555535N', '0032034E']
  ];
  // offshore installations [name, lat, lon, how often]: from the symbols on ENR 6-24 and 6-26 (tools/egpd/installations.py, within
  // about half a mile), and four floating ones from OpenStreetMap (Anasuria, Gannet, Triton, Catcher). How often is an estimate.
  const INSTALLATIONS = [
    ['Magnus', 61.623, 1.305, 1],
    ['Thistle Alpha', 61.365, 1.577, 0.5],
    ['Dunlin A', 61.277, 1.596, 0.4],
    ['Tern A', 61.277, 0.915, 0.6],
    ['North Cormorant', 61.242, 1.146, 0.6],
    ['Cormorant Alpha', 61.103, 1.071, 0.8],
    ['Ninian Central', 60.858, 1.467, 0.8],
    ['Ninian Southern', 60.806, 1.447, 0.8],
    ['North Alwyn', 60.81, 1.735, 1.2],
    ['Dunbar', 60.631, 1.652, 0.6],
    ['Beryl Alpha', 59.543, 1.532, 1],
    ['Beryl Bravo', 59.604, 1.506, 1],
    ['Brae', 58.694, 1.277, 1.5],
    ['Piper', 58.463, 0.259, 1.5],
    ['Claymore', 58.449, -0.255, 1.5],
    ['Tartan', 58.368, 0.065, 1],
    ['Captain', 58.307, -1.753, 1.5],
    ['Forties Alpha', 57.724, 1.002, 1.5],
    ['Forties Bravo', 57.722, 0.848, 1.5],
    ['Forties Charlie', 57.743, 0.922, 1.5],
    ['Forties Delta', 57.719, 0.756, 1.5],
    ['Montrose', 57.451, 1.387, 1.5],
    ['Fulmar', 56.49, 2.152, 1],
    ['Auk', 56.4, 2.053, 1],
    ['Anasuria', 57.257, 0.808, 1],
    ['Gannet Alpha', 57.184, 0.999, 1.5],
    ['Triton', 57.083, 0.891, 1.5],
    ['Catcher', 56.77, 0.713, 1]
  ];

  // ── traffic: one real day of Aberdeen's boards (avionio.com: Tuesday 29 December 2026, tools/egpd/make_timetable.py), times UTC.
  // [arrival, from, arrival UTC, departure, to, departure UTC, type, days, stand]
  const TIMETABLE = [
    [null, null, null, 'KLM910', 'EHAM', '05:50', 'E295', '1234567', null],
    [null, null, null, 'EZY856', 'EGKK', '06:10', 'A319', '1234567', null],
    [null, null, null, 'BAW1323', 'EGLL', '06:15', 'A319', '1234567', null],
    [null, null, null, 'LOG70', 'EGPB', '06:40', 'AT46', '1234567', null],
    [null, null, null, 'LOG10', 'EGSH', '06:45', 'AT46', '1234567', null],
    [null, null, null, 'LOG901', 'EGPB', '07:00', 'AT76', '1234567', null],
    ['DHK2876', 'EGNX', '07:10', 'DHK2877', 'EGNX', '19:30', 'B738', '1234567', null],
    ['EZY615', 'EGGW', '07:45', 'EZY616', 'EGGW', '08:15', 'A20N', '1234567', null],
    [null, null, null, 'GMA3', 'EGPA', '07:50', 'BE20', '1234567', null],
    ['BAW1300', 'EGLL', '08:10', 'BAW1301', 'EGLL', '09:00', 'A20N', '1234567', null],
    ['WIF392', 'ENBR', '08:15', 'WIF393', 'ENBR', '08:45', 'DH8D', '1234567', null],
    ['LOG31', 'EGPA', '08:20', 'LOG32', 'EGPA', '08:50', 'AT46', '1234567', null],
    ['KLM911', 'EHAM', '08:30', 'KLM912', 'EHAM', '09:00', 'E295', '1234567', null],
    ['PNX103', 'EGPC', '08:47', 'PNX104', 'EGPC', '16:00', 'JS32', '1234567', null],
    ['RYR8200', 'EPKK', '08:50', 'RYR8201', 'EPKK', '09:15', 'B738', '1234567', null],
    ['LOG71', 'EGPB', '09:15', 'LOG51', 'EIDW', '09:45', 'AT46', '1234567', null],
    ['LOG902', 'EGPB', '09:19', 'LOG903', 'EGPB', '10:15', 'AT46', '1234567', null],
    ['BAW1302', 'EGLL', '09:40', 'BAW1303', 'EGLL', '10:25', 'A320', '1234567', null],
    ['GMA3', 'EGPA', '09:42', null, null, null, 'BE20', '1234567', null],
    ['LOG11', 'EGSH', '09:55', 'LOG63', 'EGBB', '10:30', 'AT46', '1234567', null],
    ['KLM913', 'EHAM', '10:15', 'KLM914', 'EHAM', '10:55', 'E190', '1234567', null],
    [null, null, null, 'LOG23', 'EGCC', '10:35', 'AT46', '1234567', null],
    ['EIN3242', 'EIDW', '12:00', 'EIN3243', 'EIDW', '12:30', 'AT76', '1234567', null],
    ['KLM915', 'EHAM', '12:15', 'KLM916', 'EHAM', '12:55', 'E195', '1234567', null],
    ['LOG904', 'EGPB', '12:34', 'LOG905', 'EGPB', '13:30', 'AT76', '1234567', null],
    ['LOG64', 'EGBB', '13:40', 'LOG78', 'EGPB', '14:45', 'AT76', '1234567', null],
    ['LOG52', 'EIDW', '13:45', null, null, null, 'AT76', '1234567', null],
    ['EZY857', 'EGKK', '13:55', 'EZY858', 'EGKK', '14:40', 'A319', '1234567', null],
    ['WIF368', 'ENZV', '14:40', 'WIF369', 'ENZV', '15:10', 'DH8D', '1234567', null],
    ['BAW1312', 'EGLL', '15:10', 'BAW1313', 'EGLL', '16:05', 'A20N', '1234567', null],
    ['TOM1223', 'GCTS', '15:10', 'TOM1222', 'GCTS', '16:10', 'B38M', '1234567', null],
    ['LOG906', 'EGPB', '15:49', 'LOG907', 'EGPB', '16:45', 'AT46', '1234567', null],
    ['KLM917', 'EHAM', '16:35', 'KLM918', 'EHAM', '17:15', 'E295', '1234567', null],
    ['BAW1314', 'EGLL', '16:45', 'BAW1315', 'EGLL', '17:45', 'A320', '1234567', null],
    ['LOG24', 'EGCC', '17:20', 'LOG27', 'EGCC', '18:00', 'AT76', '1234567', null],
    ['LOG79', 'EGPB', '17:25', 'LOG38', 'EGPA', '18:40', 'AT46', '1234567', null],
    ['LOG37', 'EGPA', '18:05', null, null, null, 'AT76', '1234567', null],
    ['WIF398', 'ENBR', '18:40', 'WIF399', 'ENBR', '19:10', 'DH8D', '1234567', null],
    ['BAW1316', 'EGLL', '18:50', 'BAW1317', 'EGLL', '19:40', 'A319', '1234567', null],
    ['LOG908', 'EGPB', '19:19', null, null, null, 'AT76', '1234567', null],
    ['WZZ1617', 'EPGD', '19:35', 'WZZ1618', 'EPGD', '20:10', 'A21N', '1234567', null],
    ['EZY617', 'EGGW', '19:55', 'EZY618', 'EGGW', '20:25', 'A319', '1234567', null],
    ['EZY859', 'EGKK', '21:10', null, null, null, 'A320', '1234567', null],
    ['BAW1322', 'EGLL', '21:30', null, null, null, 'A319', '1234567', null],
    ['LOG28', 'EGCC', '21:35', null, null, null, 'AT76', '1234567', null],
    ['KLM919', 'EHAM', '23:05', null, null, null, 'E190', '1234567', null]
  ];
  const LONG_STAY = [];
  const EXTRA = [
    { cs: 'LOG55', t: 'AT76', k: 'ARR', o: 'EGCC' }, { cs: 'BAW1319', t: 'A320', k: 'DEP', d: 'EGLL' }, { cs: 'KLM921', t: 'E190', k: 'ARR', o: 'EHAM' },
    { cs: 'LOG911', t: 'AT46', k: 'DEP', d: 'EGPB' }, { cs: 'WIF394', t: 'DH8D', k: 'ARR', o: 'ENZV' }, { cs: 'EZY863', t: 'A20N', k: 'DEP', d: 'EGKK' },
    { cs: 'RYR2931', t: 'B738', k: 'ARR', o: 'LEAL' }, { cs: 'LOG45', t: 'AT76', k: 'DEP', d: 'EGNT' }, { cs: 'BAW1318', t: 'A319', k: 'ARR', o: 'EGLL' },
    { cs: 'PNX105', t: 'JS32', k: 'DEP', d: 'EGPC' }, { cs: 'SAS2543', t: 'E195', k: 'ARR', o: 'ENZV' }, { cs: 'EIN3244', t: 'AT76', k: 'DEP', d: 'EIDW' }
  ];
  const EXERCISES = {
    dep: { name: 'Aberdeen 1 · No SIDs: a release and an instruction', wx: 'north', rwy: '34', at: '11:00', sched: [{ cs: 'BAW1303', t: 'A320', k: 'DEP', d: 'EGLL', m: 0, stand: '7' }] },
    arr: { name: 'Aberdeen 2 · Vectors to the ILS 34', wx: 'north', rwy: '34', at: '11:00', sched: [{ cs: 'KLM913', t: 'E190', k: 'ARR', o: 'EHAM', m: 0 }] },
    hdep: { name: 'Aberdeen 3 · Outbound to the Forties', wx: 'north', rwy: '34', at: '11:00', sched: [], heli: [{ k: 'OUT', cs: 'BHL68A', apron: 'BR', dest: 'Forties Alpha', in: 6, pob: 18 }] },
    harr: { name: 'Aberdeen 4 · Inbound on HMRI Echo', wx: 'north', rwy: '34', at: '11:00', sched: [], heli: [{ k: 'IN', cs: 'HKS23R', apron: 'CH', dest: 'Piper', nm: 34, pob: 15 }] },
    mix: { name: 'Aberdeen 5 · Aeroplanes and helicopters on crossing runways', wx: 'south', rwy: '16', at: '11:00', sched: [{ cs: 'LOG904', t: 'AT76', k: 'ARR', o: 'EGPB', m: 0 }, { cs: 'EZY858', t: 'A319', k: 'DEP', d: 'EGKK', m: 0, stand: '5' }],
      heli: [{ k: 'OUT', cs: 'BHL41C', apron: 'BR', dest: 'Montrose', in: 30, pob: 16 }, { k: 'IN', cs: 'ULR25', apron: 'OH', dest: 'Claymore', nm: 36, pob: 14 }] }
  };
  const WX_PRESETS = {
    north: { name: 'North-westerly, showers clear: runway 34',               short: 'North-west', metar: 'EGPD 291220Z 31015KT 9999 FEW028 SCT045 05/01 Q1009' },
    south: { name: 'Southerly ahead of a front: runway 16',                  short: 'Southerly', metar: 'EGPD 291220Z 17014KT 9999 SCT025 BKN050 08/05 Q1004' },
    low:   { name: 'Haar off the North Sea: helicopters on the ILS',         short: 'Haar',      metar: 'EGPD 291220Z 12008KT 1400 BR OVC004 07/07 Q1021' },
    fog:   { name: 'Freezing fog: below the ILS minima, a CAT I runway only', short: 'Fog',       metar: 'EGPD 290750Z 00000KT 0250 R16/0350N FZFG VV001 M02/M02 Q1030' },
    storm: { name: 'Westerly gale across the runway: turbulence on final',   short: 'Gale',      metar: 'EGPD 291220Z 26032G47KT 9999 -SHRA SCT018CB 07/02 Q0979' },
    calm:  { name: 'High pressure, light and variable: a backlog day',       short: 'Calm',      metar: 'EGPD 291220Z VRB02KT CAVOK 03/M01 Q1034' }
  };

  // airline radio telephony and codes. Bristow, CHC (Helibus) and OHS (Viper) are the real ones; NHV's is not published where I could
  // check it, so its name is used
  const TEL = { BAW: 'Speedbird', EZY: 'Easy', KLM: 'KLM', LOG: 'Logan', WIF: 'Wideroe', RYR: 'Ryanair', TOM: 'Tomjet', EIN: 'Shamrock', WZZ: 'Wizz Air', DHK: 'World Express',
    PNX: 'Sunrise', GMA: 'Gama', SAS: 'Scandinavian', BHL: 'Bristow', HKS: 'Helibus', ULR: 'Viper', NHZ: 'N H V', HLE: 'Helimed' };
  const AIRLINE_ICAO = { U2: 'EZY', FR: 'RYR', BY: 'TOM', BA: 'BAW', KL: 'KLM', EA: 'EIN', EI: 'EIN', LM: 'LOG', WF: 'WIF', W6: 'WZZ', W9: 'WZZ', D0: 'DHK', IS: 'PNX', SK: 'SAS' };
  const AIRLINE_TYPE = { EZY: 'A320', RYR: 'B738', TOM: 'B38M', BAW: 'A320', KLM: 'E190', EIN: 'AT76', LOG: 'AT76', WIF: 'DH8D', WZZ: 'A21N', DHK: 'B738', PNX: 'JS32', GMA: 'BE20', SAS: 'E195' };
  // the usual stands (VATSIM ADC): 1-4 international, 5-6 easyJet, 7 British Airways, 8, 10 and 11 the regional jets, 9 cargo, 12-14, 21, 22, 30 and 31 the
  // turboprops, 17 the Jetstream
  const STAND_OF = {
    BAW: ['7', '6', '5'], EZY: ['5', '6', '7'], KLM: ['2', '3', '4', '1'], RYR: ['1', '3', '4', '2'], TOM: ['1', '3', '4'], WZZ: ['1', '3'], SAS: ['4', '3', '2'], WIF: ['4', '3', '30', '31'],
    LOG: ['12', '13', '14', '21', '22', '30', '31'], EIN: ['14', '13', '12', '30'], DHK: ['9'], PNX: ['17', '16', '15'], GMA: ['16', '15', '17', '11']
  };
  // the largest wingspan each stand takes, m (VATSIM ADC by type: 1 and 7 737-900/A321, 2-6 and 9 737-800, 1A and 7A 767, 8, 10, 11, 15 and 16 Embraer 145,
  // 12-14, 21 and 22 ATR, 17 Jetstream 41, 30 and 31 Dash 8 Q400). 10A, 10L and 10R are on the AIP chart but not in that table: assumed
  const STAND_SPAN = { 1: 36, '1A': 48, 2: 36, 3: 36, 4: 36, 5: 36, 6: 36, 7: 36, '7A': 48, 8: 21, 9: 36, 10: 21, '10A': 28, '10L': 18, '10R': 18, 11: 21, 12: 28, 13: 28, 14: 28,
    15: 21, 16: 21, 17: 19, 21: 28, 22: 28, 30: 29, 31: 29 };
  // stands laid over others: never both at once
  const STAND_VACANT = { '1A': ['1'], '7A': ['7', '8'], '10A': ['10', '10L', '10R'], '10L': ['10'], '10R': ['10', '11'] };
  const TYPES = {
    B38M: { name: '737 MAX 8',      wake: 'M', vapp: 145, vr: 150, climb: 2400, desc: 2100, cruise: 290, span: 35.9, len: 39.5, shape: 'jet' },
    E190: { name: 'Embraer 190',    wake: 'M', vapp: 128, vr: 135, climb: 2500, desc: 2000, cruise: 280, span: 28.7, len: 36.2, shape: 'jet' },
    E195: { name: 'Embraer 195',    wake: 'M', vapp: 130, vr: 138, climb: 2400, desc: 2000, cruise: 280, span: 28.7, len: 38.7, shape: 'jet' },
    E295: { name: 'Embraer 195-E2', wake: 'M', vapp: 127, vr: 138, climb: 2400, desc: 2000, cruise: 280, span: 35.1, len: 41.5, shape: 'jet' },
    E145: { name: 'Embraer 145',    wake: 'M', vapp: 125, vr: 130, climb: 2400, desc: 2000, cruise: 270, span: 20.0, len: 29.9, shape: 'jet' },
    B763: { name: '767-300',        wake: 'H', vapp: 140, vr: 150, climb: 2200, desc: 2000, cruise: 290, span: 47.6, len: 54.9, shape: 'jet' },
    DH8D: { name: 'Dash 8 Q400',    wake: 'M', vapp: 120, vr: 120, climb: 1900, desc: 1700, cruise: 270, span: 28.4, len: 32.8, shape: 'prop' },
    AT46: { name: 'ATR 42-600',     wake: 'M', vapp: 104, vr: 105, climb: 1400, desc: 1500, cruise: 235, span: 24.6, len: 22.7, shape: 'prop' },
    JS32: { name: 'Jetstream 32',   wake: 'L', vapp: 110, vr: 105, climb: 1700, desc: 1500, cruise: 220, span: 15.9, len: 14.4, shape: 'prop' },
    BE20: { name: 'King Air 200',   wake: 'L', vapp: 103, vr: 95,  climb: 1900, desc: 1600, cruise: 230, span: 16.6, len: 13.3, shape: 'prop' }
  };
  const PLACES = {
    'alicante': 'LEAL', 'amsterdam': 'EHAM', 'antalya': 'LTAI', 'belfast': 'EGAC', 'belfast city': 'EGAC', 'bergen': 'ENBR', 'birmingham': 'EGBB', 'bristol': 'EGGD', 'corfu': 'LGKR',
    'copenhagen': 'EKCH', 'dalaman': 'LTBS', 'dublin': 'EIDW', 'edinburgh': 'EGPH', 'esbjerg': 'EKEB', 'faro': 'LPFR', 'frankfurt': 'EDDF', 'gdansk': 'EPGD', 'geneva': 'LSGG', 'glasgow': 'EGPF',
    'gran canaria': 'GCLP', 'humberside': 'EGNJ', 'inverness': 'EGPE', 'kirkwall': 'EGPA', 'krakow': 'EPKK', 'krakow/balice': 'EPKK', 'lanzarote': 'GCRR', 'london': 'EGLL', 'london heathrow': 'EGLL',
    'london gatwick': 'EGKK', 'london luton': 'EGGW', 'malaga': 'LEMG', 'manchester': 'EGCC', 'newcastle': 'EGNT', 'norwich': 'EGSH', 'nottingham': 'EGNX', 'east midlands': 'EGNX', 'oslo': 'ENGM',
    'palma de mallorca': 'LEPA', 'palma': 'LEPA', 'paris': 'LFPG', 'shetland islands': 'EGPB', 'shetland': 'EGPB', 'sumburgh': 'EGPB', 'southampton': 'EGHI', 'stavanger': 'ENZV', 'teesside': 'EGNV',
    'tenerife': 'GCTS', 'vagar': 'EKVG', 'wick': 'EGPC', 'reykjavik': 'BIKF', 'warsaw': 'EPWA', 'hamburg': 'EDDH'
  };
  const AIRPORTS = {
    EGPD: [57.2025, -2.1981, 'Aberdeen'], EGPB: [59.8789, -1.2956, 'Sumburgh'], EGPA: [58.9578, -2.9050, 'Kirkwall'], EGPC: [58.4589, -3.0931, 'Wick'], EGPE: [57.5425, -4.0475, 'Inverness'],
    EGPN: [56.4525, -3.0258, 'Dundee'], EGPH: [55.9500, -3.3725, 'Edinburgh'], EGPF: [55.8719, -4.4331, 'Glasgow'], EGPO: [58.2156, -6.3311, 'Stornoway'], EGET: [60.1922, -1.2436, 'Tingwall'],
    EGNT: [55.0375, -1.6917, 'Newcastle'], EGNV: [54.5092, -1.4294, 'Teesside'], EGNM: [53.8659, -1.6606, 'Leeds Bradford'], EGNX: [52.8311, -1.3281, 'East Midlands'], EGNJ: [53.5744, -0.3508, 'Humberside'],
    EGSH: [52.6758, 1.2828, 'Norwich'], EGCC: [53.3537, -2.2750, 'Manchester'], EGBB: [52.4539, -1.7480, 'Birmingham'], EGGD: [51.3827, -2.7191, 'Bristol'], EGHI: [50.9503, -1.3568, 'Southampton'],
    EGFF: [51.3967, -3.3433, 'Cardiff'], EGMC: [51.5714, 0.6956, 'Southend'], EGLL: [51.4700, -0.4543, 'London Heathrow'], EGKK: [51.1481, -0.1903, 'London Gatwick'], EGGW: [51.8747, -0.3683, 'London Luton'],
    EGSS: [51.8850, 0.2350, 'London Stansted'], EGLC: [51.5053, 0.0553, 'London City'], EGAA: [54.6575, -6.2158, 'Belfast'], EGAC: [54.6181, -5.8725, 'Belfast City'], EIDW: [53.4213, -6.2701, 'Dublin'],
    EHAM: [52.3086, 4.7639, 'Amsterdam'], EHRD: [51.9569, 4.4372, 'Rotterdam'], EBBR: [50.9014, 4.4844, 'Brussels'], EDDF: [50.0379, 8.5622, 'Frankfurt'], EDDM: [48.3538, 11.7861, 'Munich'], EDDH: [53.6304, 9.9882, 'Hamburg'],
    EKCH: [55.6181, 12.6561, 'Copenhagen'], EKEB: [55.5259, 8.5534, 'Esbjerg'], EKBI: [55.7403, 9.1518, 'Billund'], EKVG: [62.0636, -7.2772, 'Vágar'], ENBR: [60.2934, 5.2181, 'Bergen'], ENZV: [58.8767, 5.6378, 'Stavanger'],
    ENGM: [60.1939, 11.1004, 'Oslo'], ESSA: [59.6519, 17.9186, 'Stockholm'], ESGG: [57.6628, 12.2798, 'Gothenburg'], EPGD: [54.3776, 18.4662, 'Gdańsk'], EPKK: [50.0777, 19.7848, 'Kraków'], EPWA: [52.1657, 20.9671, 'Warsaw'],
    LFPG: [49.0097, 2.5479, 'Paris CDG'], LFLB: [45.6381, 5.8803, 'Chambéry'], LFLL: [45.7256, 5.0811, 'Lyon'], LSGG: [46.2381, 6.1090, 'Geneva'], LEAL: [38.2822, -0.5582, 'Alicante'], LEMG: [36.6749, -4.4991, 'Málaga'], LEPA: [39.5517, 2.7388, 'Palma'],
    LEBL: [41.2971, 2.0785, 'Barcelona'], LPFR: [37.0144, -7.9659, 'Faro'], GCTS: [28.0445, -16.5725, 'Tenerife South'], GCRR: [28.9455, -13.6052, 'Lanzarote'], GCLP: [27.9319, -15.3866, 'Gran Canaria'],
    LGKR: [39.6019, 19.9117, 'Corfu'], LTAI: [36.8987, 30.8005, 'Antalya'], LTBS: [36.7131, 28.7925, 'Dalaman'], BIKF: [63.9850, -22.6056, 'Reykjavík Keflavík']
  };

  return {
    icao: 'EGPD', iata: 'ABZ', name: 'Aberdeen', city: 'Aberdeen', country: 'United Kingdom', arp: P('571209N', '0021153W'), elev: 215,
    FIX, NAV, VRP, RWY, STARS, HOLDS_AIR, ILS, DEP_ROUTES, DEP_ALT, DIR, PLACE_DIR, dirFor, UNITS, CTR, TA, TZ, ALTERNATES, AIRSPACE, HMRI, INSTALLATIONS,
    TIMETABLE, LONG_STAY, EXTRA, EXERCISES, WX_PRESETS, TEL, AIRLINE_ICAO, AIRLINE_TYPE, STAND_OF, STAND_SPAN, STAND_VACANT, TYPES, PLACES, AIRPORTS,
    data: { metar: 'egpd/metar.txt', flights: 'egpd/flights.json' },
    features: { roadCrossing: false, sra: false, ils: true, singleRunway: true, mixedMode: true, helicopters: true }
  };
})();
if (typeof module !== 'undefined') module.exports = EGPD;
