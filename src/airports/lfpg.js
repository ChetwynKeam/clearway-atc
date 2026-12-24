// ═════════════════════════ Paris Charles de Gaulle (LFPG) airport profile ═════════════════════════
// Everything the Clearway engine needs to know that is true only of Paris CDG. Sources: the Jeppesen LFPG/CDG charts
// (2011 to March 2014): airport briefing 20-1P, RNAV STARs 20-2, RNAV initial approaches 20-2W to 20-2X6, RNAV SIDs
// 20-3, ground charts 20-9, ILS approaches 21-1 to 21-8, and OpenStreetMap for the taxiways, stands, aprons and
// buildings (lfpg-ground.js). Positions are WGS84; variation is about 0°, so magnetic and true bearings are the same.
// CDG has two pairs of parallel runways. Each pair's outer runway (08R/26L south, 09L/27R north) takes the arrivals and
// its inner runway (08L/26R, 09R/27L) the departures, so landing traffic crosses a departure runway to reach the
// terminals. West flow: land 26L and 27R, depart 26R and 27L. East flow: land 08R and 09L, depart 08L and 09R.
// Arrivals from the south (BANOX, OKIPA) use the south pair, from the north (MOPAR, LORNI) the north pair.
// Plain data plus a few small functions, like lemd.js; lfpg-engine.js turns it into the engine's globals.

const LFPG = (() => {
  const P = s => { const m = s.match(/^([NS])(\d\d)(\d\d\.\d) ([EW])(\d{3})(\d\d\.\d)$/);
    return [(m[1] === 'S' ? -1 : 1)*(+m[2] + m[3]/60), (m[4] === 'W' ? -1 : 1)*(+m[5] + m[6]/60)]; };

  // ── fixes of the STARs, initial approaches and SIDs, as printed on the charts
  const FIX = {
    ABOBO: P('N4830.6 E00211.5'), ADADA: P('N4817.7 E00200.2'), AGOPA: P('N4805.0 E00200.6'), ATREX: P('N4947.1 E00222.1'),
    AVLON: P('N4733.6 E00348.8'), BANOX: P('N4834.5 E00130.3'), BAXIR: P('N4847.4 E00352.2'), BEKOS: P('N4848.7 E00332.9'),
    BENAR: P('N4815.2 E00044.7'), BIBAX: P('N5003.5 E00100.5'), BUBLI: P('N4846.3 E00409.0'), BUNOR: P('N4910.9 E00234.4'),
    DEROL: P('N4840.7 E00206.9'), DEVIM: P('N4927.0 E00337.9'), DIKOL: P('N4908.3 E00403.0'), DOMUS: P('N4853.3 E00157.8'),
    DOPAP: P('N4842.1 E00214.6'), EDOXA: P('N4817.5 E00212.6'), ENORI: P('N4928.5 E00346.7'), ERIXU: P('N4805.0 E00215.6'),
    ERTIP: P('N4808.1 E00424.4'), GONEK: P('N4807.2 E00036.2'), KEPER: P('N4748.4 E00016.4'), KOLIV: P('N4918.0 E00134.2'),
    KOVAK: P('N4759.6 E00050.8'), LALUX: P('N4817.2 E00224.5'), LAMIB: P('N4856.3 E00333.0'), LANVI: P('N4818.7 E00547.8'),
    LAPAX: P('N4829.9 E00223.5'), LARPO: P('N4906.5 E00235.4'), LASIV: P('N4854.1 E00413.6'), LATGO: P('N4828.8 W00015.0'),
    LATRA: P('N4805.0 E00231.0'), LORNI: P('N4925.2 E00327.1'), LUMAN: P('N4756.4 E00024.8'), MATIX: P('N5005.9 E00354.9'),
    MOPAR: P('N4917.5 E00145.4'), MOPIL: P('N5008.9 E00406.5'), MOSUD: P('N4856.3 E00251.6'), NANOP: P('N4815.7 E00414.4'),
    NEPAR: P('N4905.2 E00333.1'), NERKI: P('N4830.8 E00119.6'), NURMO: P('N4949.6 E00245.3'), ODEBU: P('N4816.9 E00237.6'),
    OKASI: P('N4805.0 E00246.7'), OKIPA: P('N4836.7 E00333.8'), OPALE: P('N4954.0 E00153.1'), OSTIP: P('N4829.4 E00236.7'),
    PEKIM: P('N4816.6 E00249.5'), PG082: P('N4900.4 E00246.2'), PG084: P('N4900.6 E00249.4'), PG086: P('N4900.9 E00255.6'),
    PG088: P('N4859.3 E00257.4'), PG092: P('N4901.9 E00242.9'), PG094: P('N4902.5 E00255.7'), PG095: P('N4902.8 E00300.3'),
    PG100: P('N4856.5 E00300.6'), PG101: P('N4850.4 E00237.4'), PG102: P('N4843.2 E00235.4'), PG264: P('N4859.1 E00220.8'),
    PG265: P('N4858.5 E00210.6'), PG266: P('N4858.3 E00206.7'), PG267: P('N4858.1 E00203.9'), PG268: P('N4857.9 E00159.9'),
    PG270: P('N4900.9 E00225.0'), PG272: P('N4900.7 E00221.7'), PG274: P('N4905.7 E00220.5'), PG276: P('N4907.1 E00219.2'),
    PG278: P('N4905.6 E00240.3'), PG280: P('N4902.3 E00208.8'), PG289: P('N4849.1 E00211.2'), PG300: P('N4835.2 E00159.8'),
    PG302: P('N4835.5 E00201.9'), PG304: P('N4836.2 E00210.3'), PG306: P('N4837.0 E00219.3'), PG308: P('N4837.9 E00228.9'),
    PG501: P('N4910.6 E00222.2'), PG502: P('N4906.3 E00223.2'), PG503: P('N4855.0 E00227.6'), PG510: P('N4854.2 E00212.8'),
    PG515: P('N4855.0 E00227.6'), PG516: P('N4855.1 E00239.7'), PG520: P('N4916.5 E00319.6'), PG522: P('N4847.1 E00324.8'),
    PG527: P('N4910.2 E00150.4'), PG528: P('N4921.5 E00232.0'), PG534: P('N4915.7 E00223.3'), PG536: P('N4913.9 E00242.9'),
    PIBAT: P('N4648.4 E00415.6'), PILUL: P('N4805.0 E00302.9'), PIVER: P('N4847.8 E00216.1'), RANUX: P('N4908.3 E00421.7'),
    ROMGO: P('N4820.8 E00050.6'), SABLE: P('N4751.2 W00015.0'), SULAX: P('N4845.0 E00138.1'), TINIL: P('N4735.3 E00505.9'),
    URELO: P('N4832.3 E00343.9'), VAKOS: P('N4934.2 E00400.2'), VEDUS: P('N4935.7 E00446.9'), XERAM: P('N4935.8 E00404.0'),
  };
  const NAV = {
    PGS: { name: 'Paris-Charles de Gaulle VOR/DME', freq: '117.05', p: P('N4900.0 E00237.4') },
    CGN: { name: 'Charles de Gaulle VOR/DME', freq: '115.35', p: P('N4901.2 E00230.0') },
    BT: { name: 'Le Bourget VOR/DME', freq: '116.10', p: P('N4858.5 E00227.3') },
    BVS: { name: 'Beauvais VOR/DME', freq: '115.90', p: P('N4926.2 E00209.2') },
    CRL: { name: 'Creil VOR/DME', freq: '109.20', p: P('N4915.3 E00230.9') },
    CLM: { name: 'Coulommiers VOR/DME', freq: '112.90', p: P('N4850.7 E00300.8') },
    MLN: { name: 'Melun VOR/DME', freq: '113.60', p: P('N4827.3 E00248.8') },
    OL: { name: 'Orly VOR/DME', freq: '111.20', p: P('N4843.8 E00223.2') },
    RBT: { name: 'Rambouillet VOR/DME', freq: '114.70', p: P('N4839.2 E00159.7') },
    PON: { name: 'Pontoise VOR/DME', freq: '111.60', p: P('N4905.8 E00202.2') },
    DPE: { name: 'Dieppe VOR/DME', freq: '115.80', p: P('N4955.5 E00110.2') },
    TRO: { name: 'Troyes VOR/DME', freq: '116.00', p: P('N4815.1 E00357.8') },
    EPL: { name: 'Epinal VOR/DME', freq: '113.00', p: P('N4819.1 E00603.6') },
    MOU: { name: 'Moulins VOR/DME', freq: '116.70', p: P('N4642.4 E00337.9') },
    CTL: { name: 'Chatillon VOR/DME', freq: '117.60', p: P('N4908.3 E00334.7') },
  };

  // ── runways (20-9A1): two pairs, 08R/26L and 09L/27R 2,700 m × 60 m, 08L/26R and 09R/27L about 4,200 m × 45 m.
  // 26R and 27L have displaced thresholds. Elevations are of the thresholds.
  const RWY = {
    list: ['08L26R', '08R26L', '09L27R', '09R27L'], var: 0,
    elev: { '08L': 338, '26R': 318, '08R': 336, '26L': 316, '09L': 378, '27R': 392, '09R': 370, '27L': 387 }
  };
  // the two configurations: west (preferred) and east. "south" serves the arrivals from the south and the south pair's
  // departures, "north" the north ones
  const CONFIGS = {
    west: { land: { south: '26L', north: '27R' }, dep: { south: '26R', north: '27L' }, name: 'West' },
    east: { land: { south: '08R', north: '09L' }, dep: { south: '08L', north: '09R' }, name: 'East' }
  };

  // ── STARs (20-2). E = east flow (runways 08/09), W = west flow (26/27). alt: the chart's level restriction (feet)
  const T = {
    BIBAX: [['BIBAX', 24000], ['KOLIV', 11000], ['MOPAR', 10000]],
    MATIX: [['MATIX'], ['VAKOS'], ['ENORI'], ['DEVIM', 16000], ['LORNI', 15000]],
    MOPIL: [['MOPIL', 26000], ['XERAM'], ['ENORI'], ['DEVIM', 16000], ['LORNI', 15000]],
    VEDUS: [['VEDUS', 28000], ['XERAM'], ['ENORI'], ['DEVIM', 16000], ['LORNI', 15000]],
    EPL: [['EPL'], ['NANOP', 20000], ['URELO', 16000], ['OKIPA', 15000]],
    TINIL: [['TINIL'], ['NANOP', 20000], ['URELO', 16000], ['OKIPA', 15000]],
    MOU: [['MOU'], ['TRO', 19000], ['URELO', 16000], ['OKIPA', 15000]],
    KEPER: [['KEPER', 24000], ['LUMAN'], ['ROMGO'], ['NERKI', 12000], ['BANOX', 11000]],
    LATGO: [['LATGO', 26000], ['GONEK'], ['ROMGO'], ['NERKI', 12000], ['BANOX', 11000]]
  };
  const star = (n, over = {}) => ({ pts: T[n].map(([f, a]) => [f, f in over ? over[f] : a].filter(x => x !== undefined)) });
  const STARS = {
    // east flow
    BIBAX6E: star('BIBAX'), MATIX5E: star('MATIX'), MOPIL5E: star('MOPIL'), VEDUS5E: star('VEDUS'),
    EPL6E: star('EPL'), TINIL6E: star('TINIL'), MOU6E: star('MOU'), KEPER5E: star('KEPER'), LATGO5E: star('LATGO'),
    // west flow: the initial approaches start at different levels (LORNI 13000, OKIPA 11000, BANOX 15000, MOPAR 12000)
    BIBAX6W: star('BIBAX', { MOPAR: 12000, KOLIV: 12000 }), MATIX5W: star('MATIX', { LORNI: 13000 }), MOPIL5W: star('MOPIL', { LORNI: 13000 }),
    VEDUS5W: star('VEDUS', { LORNI: 13000 }), EPL6W: star('EPL', { URELO: 12000, OKIPA: 11000 }), TINIL6W: star('TINIL', { URELO: 12000, OKIPA: 11000 }),
    MOU6W: star('MOU', { URELO: 12000, OKIPA: 11000 }), KEPER5W: star('KEPER', { NERKI: 16000, BANOX: 15000 }), LATGO5W: star('LATGO', { NERKI: 16000, BANOX: 15000 })
  };

  // ── ILS approaches (21-1 to 21-8) with the RNAV initial approaches (20-2W to 20-2X6) that lead to them. After the
  // published downwind the controller's vectors are flown as a base-leg point (BASE..) to the intermediate fix (IF..),
  // 3 NM outside the final approach point. The north runways join at 4,000 ft and the south ones at 3,000 ft, so the
  // two streams of an independent parallel approach are 1,000 ft apart until both are on their localisers.
  Object.assign(FIX, {
    BASE26L: [48.9750, 3.0500], BASE27R: [49.1450, 3.0750], BASE09L: [49.1200, 2.0500], BASE08R: [48.9200, 2.1200]
  });
  // initial approach segments from each IAF: [fix, altitude]
  const INIT = {
    west: {
      BANOX: [['DOMUS', 9000], ['PG510', 7000], ['PG515', 4000], ['PG516', 4000], ['BASE26L', 3000]],
      OKIPA: [['PG522', 7000]],
      MOPAR: [['PG534', 11000], ['CRL', 6000], ['PG536', 5000], ['BASE27R', 4000]],
      LORNI: [['PG520', 7000]]
    },
    east: {
      BANOX: [['SULAX', 5000]],
      OKIPA: [['MOSUD', 7000], ['PG503', 5000], ['BASE08R', 3000]],
      MOPAR: [['PG527', 5000]],
      LORNI: [['BUNOR', 6000], ['PG501', 5000], ['BASE09L', 4000]]
    }
  };
  const ils = (loc, freq, ifAlt, fap, flow, missed, turn) => ({ loc, freq, ifAlt, fap, from: INIT[flow], missed, turn });
  const ILS = {
    '26L': ils('DSU', '108.35', 3000, 8.2, 'west', ['MOPAR', 4000], 1), '26R': ils('GAU', '109.10', 3000, 8.2, 'west', ['MOPAR', 4000], 1),
    '27R': ils('PNW', '110.35', 4000, 11.0, 'west', ['MOPAR', 3000], 1), '27L': ils('CGW', '110.70', 4000, 11.0, 'west', ['MOPAR', 3000], 1),
    '08R': ils('DSE', '108.55', 3000, 8.2, 'east', ['LORNI', 4000], -1), '08L': ils('GLE', '108.70', 3000, 8.4, 'east', ['LORNI', 4000], -1),
    '09L': ils('PNE', '109.35', 4000, 11.0, 'east', ['LORNI', 3000], -1), '09R': ils('CGE', '110.10', 4000, 11.0, 'east', ['LORNI', 3000], -1)
  };
  for (const rw in ILS) ILS[rw].ifx = 'IF' + rw;
  // holds at the initial approach fixes (and the missed approach holds MOPAR and LORNI): inbound track, turn, lowest level
  const HOLDS_AIR = {
    BANOX: { inb: 63, turn: 'R', min: 7000 }, MOPAR: { inb: 94, turn: 'L', min: 7000 },
    LORNI: { inb: 256, turn: 'R', min: 7000 }, OKIPA: { inb: 304, turn: 'L', min: 7000 }
  };

  // ── RNAV SIDs (20-3): day procedures with Orly in the same direction (letters A, B, G, H). A serves runways 27L/R,
  // B 26L/R, G 09L/R and H 08L/R. The initial clearance is FL100 to the north and east, FL120 to the south and west.
  const SPOKEN = { OPALE: 'Opale', ATREX: 'Atrex', NURMO: 'Nurmo', DIKOL: 'Dikol', RANUX: 'Ranux', LANVI: 'Lanvi', BUBLI: 'Bubli',
    PILUL: 'Pilul', OKASI: 'Okasi', LATRA: 'Latra', AGOPA: 'Agopa', ERIXU: 'Erixu' };
  const LETTER = { '27': ['A', 'Alfa'], '26': ['B', 'Bravo'], '09': ['G', 'Golf'], '08': ['H', 'Hotel'] };
  const north = f => ({ '27': ['PG270', 'PG276', f], '26': ['PG264', 'PG265', f], '09': ['PG092', f], '08': ['PG084', f] });
  const nepar = f => ({ '27': ['PG270', 'PG274', 'PG278', 'NEPAR', f], '26': ['PG264', 'PG265', 'PIVER', 'CLM', 'NEPAR', f], '09': ['PG092', 'PG094', 'NEPAR', f], '08': ['PG082', 'PG086', 'NEPAR', f] });
  const lamib = { '27': ['PG270', 'PG274', 'PG278', 'LAMIB', 'LASIV', 'LANVI'], '26': ['PG264', 'PG265', 'PIVER', 'CLM', 'LAMIB', 'LASIV', 'LANVI'], '09': ['PG092', 'PG094', 'LAMIB', 'LASIV', 'LANVI'], '08': ['PG082', 'PG088', 'LAMIB', 'LASIV', 'LANVI'] };
  const bekos = f => ({ '27': ['PG270', 'PG274', 'PG278', 'BEKOS', ...f], '26': ['PG264', 'PG265', 'PIVER', 'CLM', 'BEKOS', ...f], '09': ['PG092', 'PG094', 'BEKOS', ...f], '08': ['PG082', 'PG088', 'BEKOS', ...f] });
  const agopa = end => ({ '27': ['PG272', 'PG280', 'RBT', ...end], '26': ['PG264', 'PG268', 'RBT', ...end], '09': ['PG092', 'PG095', 'PG100', 'PG101', 'OL', 'ABOBO', ...end.slice(1)], '08': ['PG082', 'PG088', 'PG101', 'OL', 'ABOBO', ...end.slice(1)] });
  const FAMILY = {
    OPALE: { top: 10000, via: { '27': ['PG270', 'PG276', 'BVS', 'OPALE'], '26': ['PG264', 'PG265', 'BVS', 'OPALE'], '09': ['PG092', 'OPALE'], '08': ['PG084', 'OPALE'] } },
    ATREX: { top: 10000, via: north('ATREX') }, NURMO: { top: 10000, via: north('NURMO') },
    DIKOL: { top: 10000, via: nepar('DIKOL') }, RANUX: { top: 10000, via: nepar('RANUX') }, LANVI: { top: 10000, via: lamib }, BUBLI: { top: 10000, via: bekos(['BAXIR', 'BUBLI']) },
    PILUL: { top: 12000, via: { '27': ['PG272', 'PG280', 'PG289', 'OL', 'PG308', 'PEKIM', 'PILUL'], '26': ['PG264', 'PG266', 'PG289', 'OL', 'PG308', 'PEKIM', 'PILUL'], '09': ['PG092', 'PG095', 'CLM', 'MLN', 'PEKIM', 'PILUL'], '08': ['PG082', 'PG088', 'CLM', 'MLN', 'PEKIM', 'PILUL'] } },
    OKASI: { top: 12000, via: { '27': ['PG272', 'PG280', 'PG289', 'DOPAP', 'PG306', 'ODEBU', 'OKASI'], '26': ['PG264', 'PG266', 'PG289', 'DOPAP', 'PG306', 'ODEBU', 'OKASI'], '09': ['PG092', 'PG095', 'PG100', 'OSTIP', 'ODEBU', 'OKASI'], '08': ['PG082', 'PG088', 'OSTIP', 'ODEBU', 'OKASI'] } },
    LATRA: { top: 12000, via: { '27': ['PG272', 'PG280', 'DEROL', 'PG304', 'LALUX', 'LATRA'], '26': ['PG264', 'PG267', 'DEROL', 'PG304', 'LALUX', 'LATRA'], '09': ['PG092', 'PG095', 'PG100', 'PG102', 'LAPAX', 'LALUX', 'LATRA'], '08': ['PG082', 'PG088', 'PG102', 'LAPAX', 'LALUX', 'LATRA'] } },
    AGOPA: { top: 12000, via: agopa(['PG300', 'ADADA', 'AGOPA']) }, ERIXU: { top: 12000, via: agopa(['PG302', 'EDOXA', 'ERIXU']) }
  };
  const SIDS = {};
  for (const [fam, F] of Object.entries(FAMILY)) for (const [num, [l, word]] of Object.entries(LETTER)) {
    const via = F.via[num];
    SIDS[fam + '3' + l] = { rwys: [num + 'L', num + 'R'], fam, spoken: `${SPOKEN[fam]} Three ${word}`, pts: via.map((f, i) => i === via.length - 1 ? [f, F.top] : [f]) };
  }

  // ── airway directions: the STAR of each flow, the fix where the simulator picks the arrival up, the side of the airport
  // it lands on, the SID family it leaves by and the Paris ACC sector that takes the departure
  const DIR = {
    NW: { star: { west: 'BIBAX6W', east: 'BIBAX6E' }, entry: { west: 'KOLIV', east: 'KOLIV' }, side: 'north', sid: 'OPALE', ctr: 'n', name: 'the UK, Ireland and North America' },
    N:  { star: { west: 'MATIX5W', east: 'MATIX5E' }, entry: { west: 'ENORI', east: 'ENORI' }, side: 'north', sid: 'NURMO', ctr: 'n', name: 'Benelux and Scandinavia' },
    NE: { star: { west: 'VEDUS5W', east: 'VEDUS5E' }, entry: { west: 'XERAM', east: 'XERAM' }, side: 'north', sid: 'RANUX', ctr: 'e', name: 'Germany, central Europe and Russia' },
    E:  { star: { west: 'EPL6W', east: 'EPL6E' }, entry: { west: 'URELO', east: 'URELO' }, side: 'south', sid: 'LANVI', ctr: 'e', name: 'Switzerland, Austria and Asia' },
    SE: { star: { west: 'TINIL6W', east: 'TINIL6E' }, entry: { west: 'URELO', east: 'URELO' }, side: 'south', sid: 'PILUL', ctr: 's', name: 'Italy, Greece and the Middle East' },
    S:  { star: { west: 'MOU6W', east: 'MOU6E' }, entry: { west: 'URELO', east: 'URELO' }, side: 'south', sid: 'OKASI', ctr: 's', name: 'southern France, north and west Africa' },
    SW: { star: { west: 'KEPER5W', east: 'KEPER5E' }, entry: { west: 'NERKI', east: 'NERKI' }, side: 'south', sid: 'AGOPA', ctr: 'w', name: 'Spain, Portugal and South America' },
    W:  { star: { west: 'LATGO5W', east: 'LATGO5E' }, entry: { west: 'NERKI', east: 'NERKI' }, side: 'south', sid: 'ERIXU', ctr: 'w', name: 'Brittany, the Atlantic and the Caribbean' }
  };
  const BY_DIR = {
    NW: 'EGLL EGKK EGCC EGBB EGPH EGPF EGGD EGGP EIDW EICK EINN KJFK KEWR KBOS KORD KIAD KLAX KSFO KDTW KMSP KSEA KPHL CYUL CYYZ CYVR BIKF KIND KMEM EGSS',
    N:  'EHAM EBBR ELLX EKCH ENGM ESSA EFHK EKBI ENBR ESGG',
    NE: 'EDDF EDDM EDDL EDDB EDDH EDDK EDDS EDDV EPWA EPKK LKPR EYVI EVRA EETN UUEE ULLI LHBP RJTT RJAA RKSI ZBAA',
    E:  'LSZH LSGG LFSB LOWW LOWI LDZA LYBE LROP LBSF UBBB VIDP VABB VOMM VHHH ZSPD ZGGG VTBS WSSS VVNB VVTS',
    SE: 'LIRF LIMC LIML LIPZ LIRN LICC LICJ LIPE LIRQ LGAV LGTS LTFM LTFJ LLBG OLBA HECA OMDB OMAA OTHH OERK OEJN LMML LCLK HAAB HKJK FIMP FMEE',
    S:  'LFML LFMN LFKJ LFKB LFMT LFLL LFLS DAAG DAOO DTTA DTMB GMMN GMMX GMAD GMFF GMME DIAP DNMM FCBB FKKD FKYS DBBB DRRN DFFD GOBD GABS FZAA FNBJ FAOR FACT',
    SW: 'LFBD LFBO LFBT LFBZ LFCR LEMD LEBL LEPA LEMG LEAL LEVC LEIB LPPT LPPR LPFR LPMA SBGR SBGL SAEZ SCEL SKBO LFBP',
    W:  'LFRB LFRN LFRS LFRH TFFR TFFF TJSJ MMMX MMUN MUHA MDPC MROC SEQM SPJC SVMI LPPD GCTS GCLP GCRR GCFV TNCM SOCA KMIA KATL KDFW KIAH MMGL'
  };
  const PLACE_DIR = {};
  for (const [d, list] of Object.entries(BY_DIR)) for (const ap of list.split(' ')) PLACE_DIR[ap] = d;
  const dirFor = icao => DIR[PLACE_DIR[icao] || 'NE'];

  // ── units and frequencies (20-9 and the approach plates). The tower has a frequency for each runway; the sim's single
  // position uses the one for the runway in question
  const UNITS = {
    atis: { name: 'De Gaulle Information', freq: '127.125' }, del: { name: 'De Gaulle Preflight', freq: '126.650' },
    gnd: { name: 'De Gaulle Ground', freq: '121.600' },
    twr: { name: 'De Gaulle Tower', freq: { '27R': '119.250', '09L': '119.250', '27L': '123.600', '09R': '123.600', '26L': '120.900', '08R': '120.900', '26R': '118.650', '08L': '118.650' } },
    app: { name: 'De Gaulle Approach', freq: '121.150', alt: ['125.825', '119.850'] }, dep: { name: 'De Gaulle Departure', freq: { north: '124.350', east: '131.200', south: '133.375' } }
  };
  const CTR = { n: ['Paris Control', '128.100'], w: ['Paris Control', '132.825'], s: ['Paris Control', '133.950'], e: ['Paris Control', '129.350'] };
  const TA = 5000, TZ = 'Europe/Paris';
  // where cruising flights over northern France divert to with a sick passenger (medical diversions in emerg.js)
  const ALTERNATES = [['Lyon', 'LFLL', 'TRO'], ['Brussels', 'EBBR', 'VEDUS'], ['Nantes', 'LFRS', 'LATGO']];

  // ── traffic. A representative day at CDG built from the airport's own boards (2026-12-24), thinned to about 36
  // movements an hour at the busiest (the real airport runs over 100 on its four runways); the busy session adds the
  // EXTRA flights. Operators and routes are the real ones; flight numbers and times are representative.
  // [operator, arrival number, airport, type, arrival times (local), minutes on the ground, days]; the departure is the
  // next number
  const L = (o, n, ap, t, times, turn, days = '1234567') => ({ o, n, ap, t, times, turn, days });
  const ROUTES = [
    // Air France short and medium haul (Terminal 2F)
    L('AFR', 1331, 'LIMC', 'A319', ['08:30', '12:30', '17:30'], 45), L('AFR', 1889, 'LROP', 'A320', ['09:20', '17:30'], 55), L('AFR', 1851, 'EKCH', 'A320', ['10:35', '17:35'], 50),
    L('AFR', 1727, 'LIPZ', 'A320', ['11:05', '17:50'], 50), L('AFR', 1249, 'LEBL', 'A320', ['08:55', '13:25', '17:55'], 45), L('AFR', 7309, 'LFMN', 'A321', ['07:55', '11:00', '14:00', '18:00', '21:00'], 45),
    L('AFR', 7339, 'LFML', 'A320', ['09:00', '13:00', '18:00'], 40), L('AFR', 1505, 'LIRF', 'A320', ['10:10', '18:10'], 50), L('AFR', 1117, 'EIDW', 'A318', ['09:45', '18:15'], 40),
    L('AFR', 1143, 'LSGG', 'A319', ['08:05', '12:45', '18:25'], 40), L('AFR', 1181, 'EGLL', 'A320', ['08:40', '11:50', '15:40', '19:40'], 45), L('AFR', 7415, 'LFBO', 'A321', ['08:20', '12:20', '16:40', '20:30'], 45),
    L('AFR', 7441, 'LFBD', 'A319', ['09:30', '14:30', '19:00'], 40), L('AFR', 1441, 'EHAM', 'A318', ['10:00', '16:00'], 40), L('AFR', 1767, 'LIRQ', 'A318', ['11:30', '16:55'], 40),
    L('AFR', 1019, 'EDDB', 'A320', ['10:45', '15:45'], 45), L('AFR', 1623, 'EDDM', 'A319', ['09:35', '16:20'], 45), L('AFR', 1071, 'LEMD', 'A320', ['11:20', '19:20'], 45),
    L('AFR', 1533, 'LKPR', 'A319', ['12:00', '18:45'], 45), L('AFR', 1147, 'EPWA', 'A320', ['13:15'], 50),
    // Air France long haul (Terminal 2E)
    L('AFR', 643, 'FMEE', 'B77W', ['07:20', '17:20'], 140), L('AFR', 11, 'KJFK', 'B77W', ['06:35', '08:05', '12:55'], 130), L('AFR', 873, 'FACT', 'B772', ['06:45'], 170),
    L('AFR', 471, 'FIMP', 'A359', ['07:00'], 160), L('AFR', 439, 'MMGL', 'B789', ['17:50'], 130), L('AFR', 275, 'RJTT', 'B77W', ['16:10'], 140),
    L('AFR', 381, 'ZBAA', 'A359', ['07:10'], 160), L('AFR', 65, 'KLAX', 'A359', ['11:05'], 150), L('AFR', 377, 'KATL', 'A359', ['08:35'], 140), L('AFR', 457, 'SBGR', 'B77W', ['09:50'], 150),
    // HOP! regional (Terminal 2G)
    L('HOP', 1235, 'EDDB', 'E190', ['09:10', '18:25'], 40), L('HOP', 1065, 'EGBB', 'E170', ['08:45', '17:00'], 35), L('HOP', 7495, 'LFBP', 'E190', ['09:25', '17:05'], 35),
    L('HOP', 1601, 'LEMD', 'E190', ['12:15', '18:35'], 40), L('HOP', 1331, 'LFSB', 'CRJ7', ['10:15', '19:05'], 35), L('HOP', 1481, 'LFRS', 'E145', ['08:15', '14:20', '19:30'], 30),
    // easyJet (Terminals 2B and 2D)
    L('EZY', 2111, 'EGCC', 'A319', ['08:25', '17:00'], 35), L('EZY', 2405, 'EGBB', 'A319', ['10:20'], 35), L('EZY', 5711, 'EGKK', 'A320', ['09:05', '13:30', '17:50'], 40),
    L('EJU', 4561, 'LIMC', 'A319', ['09:55', '17:05'], 35), L('EJU', 4697, 'LHBP', 'A320', ['10:50'], 35), L('EJU', 4669, 'EPKK', 'A320', ['16:05'], 35),
    L('EJU', 4693, 'EGPH', 'A319', ['08:35', '16:50'], 35), L('EJU', 3891, 'LEBL', 'A320', ['11:15', '19:45'], 35), L('EJU', 4301, 'LFMN', 'A320', ['07:50', '15:15'], 35),
    // SkyTeam partners at 2E and 2F
    L('KLM', 1409, 'EHAM', 'B738', ['08:50', '13:10', '17:50'], 45), L('ITY', 324, 'LIRF', 'A20N', ['11:10', '17:25'], 50), L('AEA', 1301, 'LEMD', 'B738', ['10:40', '19:10'], 50),
    L('DAL', 264, 'KATL', 'A339', ['08:10'], 140), L('DAL', 220, 'KJFK', 'B763', ['07:40'], 130), L('KAL', 901, 'RKSI', 'B77W', ['18:35'], 130), L('CES', 569, 'ZSPD', 'A359', ['18:05'], 130),
    L('AMX', 3, 'MMMX', 'B789', ['12:40'], 140), L('MEA', 229, 'OLBA', 'A21N', ['11:00', '17:10'], 60),
    // oneworld and others at Terminals 2A and 2C
    L('BAW', 314, 'EGLL', 'A320', ['08:20', '12:05', '17:25'], 55), L('IBE', 589, 'LEMD', 'A321', ['10:05', '17:55'], 50), L('FIN', 1577, 'EFHK', 'A321', ['11:35', '18:15'], 50),
    L('AAL', 48, 'KDFW', 'B772', ['08:55'], 140), L('QTR', 39, 'OTHH', 'B77W', ['13:15'], 110), L('CPA', 279, 'VHHH', 'A35K', ['07:05'], 180), L('JAL', 45, 'RJTT', 'B789', ['15:30'], 110),
    // Star Alliance and the Gulf carriers at Terminal 1
    L('DLH', 2232, 'EDDM', 'A20N', ['08:35', '13:40', '17:35'], 45), L('DLH', 1026, 'EDDF', 'A321', ['10:25', '15:25', '19:25'], 45), L('SWR', 632, 'LSZH', 'BCS3', ['09:15', '14:45', '19:55'], 40),
    L('THY', 1833, 'LTFM', 'A21N', ['09:40', '12:55', '17:45'], 60), L('AUA', 411, 'LOWW', 'A320', ['11:45'], 45), L('TAP', 432, 'LPPT', 'A20N', ['10:30', '18:00'], 45),
    L('AEE', 610, 'LGAV', 'A20N', ['13:05'], 50), L('UAL', 57, 'KEWR', 'B763', ['07:55'], 140), L('ACA', 870, 'CYUL', 'B789', ['09:05'], 140), L('ANA', 215, 'RJTT', 'B789', ['15:50'], 170),
    L('UAE', 71, 'OMDB', 'A388', ['12:30'], 120), L('ETD', 37, 'OMAA', 'B789', ['13:55'], 120), L('SIA', 336, 'WSSS', 'A388', ['07:30'], 160), L('MSR', 799, 'HECA', 'B738', ['14:35'], 70),
    L('CCA', 933, 'ZBAA', 'A333', ['17:40'], 140), L('AIC', 147, 'VIDP', 'B788', ['08:00'], 150), L('ELY', 327, 'LLBG', 'B789', ['18:00'], 70), L('LOT', 331, 'EPWA', 'B38M', ['12:20'], 50),
    // Terminal 3: low cost and charter
    L('VLG', 8062, 'LEBL', 'A320', ['09:30', '17:40'], 40), L('VLG', 8242, 'LEPA', 'A320', ['13:45'], 40), L('BTI', 693, 'EVRA', 'BCS3', ['09:50', '18:35'], 40),
    L('LBT', 542, 'DTMB', 'A320', ['17:45'], 50), L('DAH', 1084, 'DAOO', 'B738', ['10:45', '17:25'], 60), L('DAH', 1062, 'DAAG', 'A332', ['11:55', '18:05'], 70), L('RAM', 788, 'GMMN', 'B738', ['10:55', '16:35'], 55),
    L('NOZ', 3638, 'EKCH', 'B38M', ['16:35'], 40),
    // freight: FedEx's European hub and the French cargo operators (cargo aprons)
    L('FDX', 5046, 'KJFK', 'B77L', ['17:37'], 200), L('FDX', 34, 'KIND', 'B77L', ['18:03'], 220), L('FDX', 6092, 'EDDK', 'B752', ['18:08'], 110), L('FDX', 5233, 'LIMC', 'B752', ['18:30'], 100),
    L('FDX', 4, 'KMEM', 'MD11', ['07:15'], 240), L('TAY', 4337, 'LFSB', 'B734', ['18:34'], 90), L('FPO', 8661, 'LFBO', 'B738', ['06:50'], 120)
  ];
  // the night-stoppers' first departures (local off-blocks) and the last arrivals, which stay overnight
  const FIRST = [['AFR', 1180, 'EGLL', 'A320', '07:00'], ['AFR', 7300, 'LFMN', 'A321', '07:05'], ['EJU', 4560, 'LIMC', 'A319', '06:35'], ['EZY', 2110, 'EGCC', 'A319', '06:40'],
    ['AFR', 1330, 'LIMC', 'A319', '07:10'], ['AFR', 7410, 'LFBO', 'A321', '07:15'], ['HOP', 1234, 'EDDB', 'E190', '07:20'], ['VLG', 8061, 'LEBL', 'A320', '06:45'],
    ['AFR', 1140, 'LSGG', 'A319', '07:25'], ['AFR', 1240, 'LEBL', 'A320', '07:30'], ['DLH', 2229, 'EDDM', 'A20N', '06:55'], ['AFR', 1440, 'EHAM', 'A318', '07:35']];
  const LAST = [['AFR', 1281, 'EGLL', 'A320', '22:20'], ['AFR', 7319, 'LFMN', 'A321', '22:30'], ['EJU', 4568, 'LIMC', 'A319', '22:40'], ['EZY', 2119, 'EGCC', 'A319', '22:50'],
    ['AFR', 7427, 'LFBO', 'A321', '23:00'], ['HOP', 1239, 'EDDB', 'E190', '23:10'], ['AFR', 1349, 'LEBL', 'A320', '23:20']];
  // local times to the engine's UTC "HH:MM" (CEST, UTC+2)
  const utc = t => { const m = +t.slice(0, 2)*60 + +t.slice(3) - 120; const w = (m + 1440) % 1440; return String(Math.floor(w/60)).padStart(2, '0') + ':' + String(w % 60).padStart(2, '0'); };
  const plus = (t, min) => { const m = +t.slice(0, 2)*60 + +t.slice(3) + min; return String(Math.floor(m/60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  const TIMETABLE = [];
  for (const r of ROUTES) r.times.forEach((t, k) => {
    const a = r.o + (r.n + 2*k), d = r.o + (r.n + 2*k + 1);
    TIMETABLE.push([a, r.ap, utc(t), r.turn ? d : null, r.turn ? r.ap : null, r.turn ? utc(plus(t, r.turn)) : null, r.t, r.days, null]);
  });
  for (const [o, n, ap, t, at] of FIRST) TIMETABLE.push([null, null, null, o + n, ap, utc(at), t, '1234567', null]);
  for (const [o, n, ap, t, at] of LAST) TIMETABLE.push([o + n, ap, utc(at), null, null, null, t, '1234567', null]);
  const LONG_STAY = [];
  const EXTRA = [
    { cs: 'AFR1649', t: 'A320', k: 'ARR', o: 'LFML' }, { cs: 'EZY2244', t: 'A319', k: 'DEP', d: 'EGKK' }, { cs: 'DLH1042', t: 'A321', k: 'ARR', o: 'EDDF' },
    { cs: 'AFR1812', t: 'A320', k: 'DEP', d: 'LIRF' }, { cs: 'AFR7520', t: 'A319', k: 'ARR', o: 'LFBD' }, { cs: 'BAW316', t: 'A320', k: 'DEP', d: 'EGLL' },
    { cs: 'HOP1405', t: 'E190', k: 'ARR', o: 'LFRS' }, { cs: 'AFR22', t: 'B77W', k: 'DEP', d: 'KJFK' }, { cs: 'KLM1413', t: 'B738', k: 'ARR', o: 'EHAM' },
    { cs: 'VLG8246', t: 'A320', k: 'DEP', d: 'LEBL' }, { cs: 'AFR334', t: 'B77W', k: 'ARR', o: 'KBOS' }, { cs: 'THY1836', t: 'A321', k: 'DEP', d: 'LTFM' },
    { cs: 'EJU4695', t: 'A320', k: 'ARR', o: 'LEMD' }, { cs: 'AFR1094', t: 'A318', k: 'DEP', d: 'EDDH' }, { cs: 'FDX5220', t: 'B752', k: 'ARR', o: 'EGSS' },
    { cs: 'AFR1262', t: 'A320', k: 'DEP', d: 'LPPT' }, { cs: 'UAE73', t: 'A388', k: 'ARR', o: 'OMDB' }, { cs: 'SWR634', t: 'BCS3', k: 'DEP', d: 'LSZH' }
  ];
  // the Academy endorsement: west flow (26L/27R in, 26R/27L out) in the prevailing westerly
  const EXERCISES = {
    dep: { name: 'Paris 1 · Off 26R from Terminal 2F', wx: 'west', rwy: '26L', sched: [{ cs: 'AFR1180', t: 'A320', k: 'DEP', d: 'EGLL', m: 0, stand: '@2F' }] },
    arr: { name: 'Paris 2 · Independent parallel approaches to 26L and 27R', wx: 'west', rwy: '26L', sched: [{ cs: 'AFR1249', t: 'A320', k: 'ARR', o: 'LEBL', m: 0 }, { cs: 'BAW314', t: 'A320', k: 'ARR', o: 'EGLL', m: 1 }] },
    mix: { name: 'Paris 3 · Four runways at once', wx: 'west', rwy: '26L', sched: [{ cs: 'AFR7309', t: 'A321', k: 'ARR', o: 'LFMN', m: 0 }, { cs: 'DLH1026', t: 'A321', k: 'ARR', o: 'EDDF', m: 1 },
      { cs: 'AFR1440', t: 'A318', k: 'DEP', d: 'EHAM', m: 0, stand: '@2F' }, { cs: 'UAL58', t: 'B763', k: 'DEP', d: 'KEWR', m: 0, stand: '@1' }] }
  };
  const WX_PRESETS = {
    west: { name: 'Prevailing westerly: west flow, land 26L/27R, depart 26R/27L', short: 'West flow', metar: 'LFPG 071200Z 25009KT 9999 SCT035 16/09 Q1018' },
    east: { name: 'Easterly: east flow, land 08R/09L, depart 08L/09R',            short: 'East flow', metar: 'LFPG 071200Z 07010KT CAVOK 14/04 Q1022' },
    calm: { name: 'High pressure, calm and hazy: west flow',                      short: 'Calm',      metar: 'LFPG 071200Z VRB02KT 7000 HZ NSC 24/11 Q1028' },
    low:  { name: 'Winter low cloud: ILS near the minima',                        short: 'Low cloud', metar: 'LFPG 071200Z 27006KT 1800 BR OVC003 05/04 Q1019' },
    fog:  { name: 'Radiation fog: below the ILS CAT I minima',                    short: 'Fog',       metar: 'LFPG 070600Z 00000KT 0200 R27R/0250N FG VV001 02/02 Q1027' },
    storm:{ name: 'Autumn gale: gusty, showers',                                  short: 'Storm',     metar: 'LFPG 071600Z 24022G38KT 6000 SHRA BKN018CB 13/10 Q0996' }
  };

  // airline radio telephony and codes (merged into the engine's tables)
  const TEL = { AFR: 'Airfrans', HOP: 'Air Hop', EZY: 'Easy', EJU: 'Alpine', KLM: 'KLM', ITY: 'Itarrow', AEA: 'Europa', DAL: 'Delta', KAL: 'Koreanair', CES: 'China Eastern',
    AMX: 'Aeromexico', MEA: 'Cedar Jet', BAW: 'Speedbird', IBE: 'Iberia', FIN: 'Finnair', AAL: 'American', QTR: 'Qatari', CPA: 'Cathay', JAL: 'Japanair', DLH: 'Lufthansa',
    SWR: 'Swiss', THY: 'Turkish', AUA: 'Austrian', TAP: 'Air Portugal', AEE: 'Aegean', UAL: 'United', ACA: 'Air Canada', ANA: 'All Nippon', UAE: 'Emirates', ETD: 'Etihad',
    SIA: 'Singapore', MSR: 'Egyptair', CCA: 'Air China', AIC: 'Air India', ELY: 'El Al', LOT: 'Lot', VLG: 'Vueling', BTI: 'Air Baltic', LBT: 'Nouvelair', DAH: 'Air Algerie',
    RAM: 'Royalair Maroc', NOZ: 'Nordic', FDX: 'Fedex', TAY: 'Quality', FPO: 'French Post', CLX: 'Cargolux', TVF: 'France Soleil' };
  const AIRLINE_ICAO = { AF: 'AFR', A5: 'HOP', U2: 'EZY', EC: 'EJU', KL: 'KLM', AZ: 'ITY', UX: 'AEA', DL: 'DAL', KE: 'KAL', MU: 'CES', AM: 'AMX', ME: 'MEA', BA: 'BAW', IB: 'IBE',
    AY: 'FIN', AA: 'AAL', QR: 'QTR', CX: 'CPA', JL: 'JAL', LH: 'DLH', LX: 'SWR', TK: 'THY', OS: 'AUA', TP: 'TAP', A3: 'AEE', UA: 'UAL', AC: 'ACA', NH: 'ANA', EK: 'UAE', EY: 'ETD',
    SQ: 'SIA', MS: 'MSR', CA: 'CCA', AI: 'AIC', LY: 'ELY', LO: 'LOT', VY: 'VLG', BT: 'BTI', BJ: 'LBT', AH: 'DAH', AT: 'RAM', D8: 'NOZ', FX: 'FDX', '3V': 'TAY', '5O': 'FPO', CV: 'CLX', TO: 'TVF' };
  const AIRLINE_TYPE = { AFR: 'A320', HOP: 'E190', EZY: 'A319', EJU: 'A320', KLM: 'B738', ITY: 'A20N', AEA: 'B738', DAL: 'A339', KAL: 'B77W', CES: 'A359', AMX: 'B789', MEA: 'A21N',
    BAW: 'A320', IBE: 'A321', FIN: 'A321', AAL: 'B772', QTR: 'B77W', CPA: 'A35K', JAL: 'B789', DLH: 'A321', SWR: 'BCS3', THY: 'A21N', AUA: 'A320', TAP: 'A20N', AEE: 'A20N',
    UAL: 'B763', ACA: 'B789', ANA: 'B789', UAE: 'A388', ETD: 'B789', SIA: 'A388', MSR: 'B738', CCA: 'A333', AIC: 'B788', ELY: 'B789', LOT: 'B38M', VLG: 'A320', BTI: 'BCS3',
    LBT: 'A320', DAH: 'B738', RAM: 'B738', NOZ: 'B38M', FDX: 'B752', TAY: 'B734', FPO: 'B738', CLX: 'B744', TVF: 'B738' };
  // where each airline parks: Terminal 1 (Star Alliance, Gulf carriers), 2AC and 2BD, 2E and 2F (Air France and SkyTeam),
  // 2G (HOP!), 3 (low cost and charter), C (cargo aprons). Air France's wide bodies use 2E, the rest 2F (termOf)
  const TERMINAL_OF = { AFR: '2F', HOP: '2G', EZY: '2BD', EJU: '2BD', KLM: '2F', ITY: '2F', AEA: '2E', DAL: '2E', KAL: '2E', CES: '2E', AMX: '2E', MEA: '2E',
    BAW: '2AC', IBE: '2AC', FIN: '2AC', AAL: '2AC', QTR: '2AC', CPA: '2AC', JAL: '2E', DLH: '1', SWR: '1', THY: '1', AUA: '1', TAP: '1', AEE: '1', UAL: '1', ACA: '2AC', ANA: '1',
    UAE: '2AC', ETD: '2AC', SIA: '1', MSR: '1', CCA: '1', AIC: '2AC', ELY: '2AC', LOT: '1', VLG: '3', BTI: '2BD', LBT: '3', DAH: '2AC', RAM: '2BD', NOZ: '3', FDX: 'C', TAY: 'C', FPO: 'C', CLX: 'C' };
  const TYPES = {
    A318: { name: 'A318',          wake: 'M', vapp: 130, vr: 138, climb: 2600, desc: 2000, cruise: 290, span: 34.1, len: 31.4, shape: 'jet' },
    A319: { name: 'A319',          wake: 'M', vapp: 132, vr: 140, climb: 2500, desc: 2000, cruise: 290, span: 35.8, len: 33.8, shape: 'jet' },
    A321: { name: 'A321',          wake: 'M', vapp: 140, vr: 150, climb: 2200, desc: 2000, cruise: 290, span: 35.8, len: 44.5, shape: 'jet' },
    A332: { name: 'A330-200',      wake: 'H', vapp: 140, vr: 150, climb: 2000, desc: 2000, cruise: 300, span: 60.3, len: 58.8, shape: 'jet' },
    A333: { name: 'A330-300',      wake: 'H', vapp: 140, vr: 152, climb: 1900, desc: 2000, cruise: 300, span: 60.3, len: 63.7, shape: 'jet' },
    A339: { name: 'A330-900',      wake: 'H', vapp: 140, vr: 150, climb: 2000, desc: 2000, cruise: 300, span: 64.0, len: 63.7, shape: 'jet' },
    A359: { name: 'A350-900',      wake: 'H', vapp: 140, vr: 150, climb: 2100, desc: 2000, cruise: 300, span: 64.8, len: 66.8, shape: 'jet' },
    A35K: { name: 'A350-1000',     wake: 'H', vapp: 145, vr: 155, climb: 2000, desc: 2000, cruise: 300, span: 64.8, len: 73.8, shape: 'jet' },
    A388: { name: 'A380',          wake: 'H', vapp: 140, vr: 155, climb: 1600, desc: 1800, cruise: 300, span: 79.8, len: 72.7, shape: 'jet' },
    BCS3: { name: 'A220-300',      wake: 'M', vapp: 130, vr: 138, climb: 2600, desc: 2000, cruise: 280, span: 35.1, len: 38.7, shape: 'jet' },
    B38M: { name: '737 MAX 8',     wake: 'M', vapp: 145, vr: 150, climb: 2400, desc: 2100, cruise: 290, span: 35.9, len: 39.5, shape: 'jet' },
    B734: { name: '737-400F',      wake: 'M', vapp: 145, vr: 150, climb: 2200, desc: 2000, cruise: 280, span: 28.9, len: 36.4, shape: 'jet' },
    B744: { name: '747-400F',      wake: 'H', vapp: 150, vr: 165, climb: 1500, desc: 2000, cruise: 300, span: 64.4, len: 70.7, shape: 'jet' },
    B752: { name: '757-200F',      wake: 'M', vapp: 135, vr: 145, climb: 2600, desc: 2000, cruise: 290, span: 38.1, len: 47.3, shape: 'jet' },
    B763: { name: '767-300',       wake: 'H', vapp: 140, vr: 150, climb: 2200, desc: 2000, cruise: 300, span: 47.6, len: 54.9, shape: 'jet' },
    B772: { name: '777-200',       wake: 'H', vapp: 140, vr: 155, climb: 1900, desc: 2000, cruise: 300, span: 60.9, len: 63.7, shape: 'jet' },
    B77L: { name: '777F',          wake: 'H', vapp: 145, vr: 160, climb: 1800, desc: 2000, cruise: 300, span: 64.8, len: 63.7, shape: 'jet' },
    B77W: { name: '777-300ER',     wake: 'H', vapp: 149, vr: 160, climb: 1800, desc: 2000, cruise: 300, span: 64.8, len: 73.9, shape: 'jet' },
    B788: { name: '787-8',         wake: 'H', vapp: 140, vr: 150, climb: 2200, desc: 2000, cruise: 300, span: 60.1, len: 56.7, shape: 'jet' },
    B789: { name: '787-9',         wake: 'H', vapp: 145, vr: 155, climb: 2100, desc: 2000, cruise: 300, span: 60.1, len: 62.8, shape: 'jet' },
    CRJ7: { name: 'CRJ700',        wake: 'M', vapp: 135, vr: 140, climb: 2500, desc: 2000, cruise: 280, span: 23.2, len: 32.3, shape: 'jet' },
    E145: { name: 'ERJ 145',       wake: 'M', vapp: 130, vr: 135, climb: 2400, desc: 2000, cruise: 280, span: 20.0, len: 29.9, shape: 'jet' },
    E170: { name: 'Embraer 170',   wake: 'M', vapp: 128, vr: 135, climb: 2500, desc: 2000, cruise: 280, span: 26.0, len: 29.9, shape: 'jet' },
    E190: { name: 'Embraer 190',   wake: 'M', vapp: 130, vr: 138, climb: 2400, desc: 2000, cruise: 280, span: 28.7, len: 36.2, shape: 'jet' },
    MD11: { name: 'MD-11F',        wake: 'H', vapp: 155, vr: 168, climb: 1700, desc: 2000, cruise: 300, span: 51.7, len: 61.6, shape: 'jet' }
  };
  // flight boards give places by city name
  const PLACES = {
    'barcelona': 'LEBL', 'palma de mallorca': 'LEPA', 'palma': 'LEPA', 'ibiza': 'LEIB', 'menorca': 'LEMH', 'valencia': 'LEVC', 'alicante': 'LEAL', 'murcia': 'LEMI',
    'almeria': 'LEAM', 'malaga': 'LEMG', 'granada': 'LEGR', 'sevilla': 'LEZL', 'seville': 'LEZL', 'jerez': 'LEJR', 'bilbao': 'LEBB', 'san sebastian': 'LESO',
    'santander': 'LEXJ', 'pamplona': 'LEPP', 'vigo': 'LEVX', 'a coruna': 'LECO', 'santiago de compostela': 'LEST', 'asturias': 'LEAS', 'leon': 'LELN', 'melilla': 'GEML',
    'tenerife': 'GCXO', 'tenerife north': 'GCXO', 'tenerife south': 'GCTS', 'gran canaria': 'GCLP', 'lanzarote': 'GCRR', 'fuerteventura': 'GCFV', 'santa cruz de la palma': 'GCLA',
    'lisbon': 'LPPT', 'porto': 'LPPR', 'funchal': 'LPMA', 'faro': 'LPFR', 'ponta delgada': 'LPPD', 'paris': 'LFPO', 'marseille': 'LFML', 'toulouse': 'LFBO', 'lyon': 'LFLL',
    'nice': 'LFMN', 'bordeaux': 'LFBD', 'strasbourg': 'LFST', 'basel/mulhouse': 'LFSB', 'london': 'EGLL', 'bristol': 'EGGD', 'manchester': 'EGCC', 'dublin': 'EIDW',
    'shannon': 'EINN', 'amsterdam': 'EHAM', 'brussels': 'EBBR', 'luxembourg': 'ELLX', 'frankfurt': 'EDDF', 'munich': 'EDDM', 'duesseldorf': 'EDDL', 'dusseldorf': 'EDDL',
    'berlin': 'EDDB', 'hamburg': 'EDDH', 'cologne': 'EDDK', 'stuttgart': 'EDDS', 'zurich': 'LSZH', 'geneva': 'LSGG', 'sion': 'LSGS', 'vienna': 'LOWW', 'prague': 'LKPR',
    'warsaw': 'EPWA', 'krakow/balice': 'EPKK', 'krakow': 'EPKK', 'katowice': 'EPKT', 'budapest': 'LHBP', 'bucharest': 'LROP', 'kaunas': 'EYKA', 'copenhagen': 'EKCH',
    'oslo': 'ENGM', 'stockholm': 'ESSA', 'helsinki': 'EFHK', 'rome': 'LIRF', 'milan': 'LIMC', 'venice': 'LIPZ', 'naples': 'LIRN', 'florence': 'LIRQ', 'pisa': 'LIRP',
    'bologna': 'LIPE', 'catania': 'LICC', 'palermo': 'LICJ', 'alghero': 'LIEA', 'cagliari': 'LIEE', 'verona': 'LIPX', 'turin': 'LIMF', 'bari': 'LIBD', 'dubrovnik': 'LDDU',
    'athens': 'LGAV', 'istanbul': 'LTFM', 'malta': 'LMML', 'tel aviv': 'LLBG', 'beirut': 'OLBA', 'cairo': 'HECA', 'doha': 'OTHH', 'dubai': 'OMDB', 'abu dhabi': 'OMAA',
    'beijing': 'ZBAA', 'shanghai': 'ZSPD', 'tokyo': 'RJAA', 'seoul': 'RKSI', 'casablanca': 'GMMN', 'marrakech': 'GMMX', 'agadir': 'GMAD', 'tangier': 'GMTT', 'fes': 'GMFF',
    'algiers': 'DAAG', 'oran': 'DAOO', 'tunis': 'DTTA', 'dakar': 'GOBD', 'abidjan': 'DIAP', 'lagos': 'DNMM', 'sal island': 'GVAC', 'new york': 'KJFK', 'newark': 'KEWR',
    'boston': 'KBOS', 'philadelphia': 'KPHL', 'chicago': 'KORD', 'washington': 'KIAD', 'atlanta': 'KATL', 'miami': 'KMIA', 'fort worth': 'KDFW', 'dallas': 'KDFW',
    'los angeles': 'KLAX', 'toronto': 'CYYZ', 'montreal': 'CYUL', 'mexico city': 'MMMX', 'guadalajara': 'MMGL', 'cancun': 'MMUN', 'havana': 'MUHA', 'santo domingo': 'MDSD',
    'punta cana': 'MDPC', 'san juan': 'TJSJ', 'bogota': 'SKBO', 'medellin': 'SKRG', 'cali': 'SKCL', 'lima': 'SPJC', 'quito': 'SEQM', 'guayaquil': 'SEGU', 'caracas': 'SVMI',
    'panama city': 'MPTO', 'san jose': 'MROC', 'san salvador': 'MSLP', 'guatemala city': 'MGGT', 'santa cruz': 'SLVR', 'buenos aires': 'SAEZ', 'rosario': 'SAAR',
    'montevideo': 'SUMU', 'santiago': 'SCEL', 'sao paulo': 'SBGR', 'rio de janeiro': 'SBGL', 'zaragoza': 'LEZG',
    'saint denis': 'FMEE', 'mauritius': 'FIMP', 'dzaoudzi': 'FMCZ', 'cape town': 'FACT', 'johannesburg': 'FAOR', 'kigali': 'HRYR', 'bejaia': 'DAAE', 'monastir': 'DTMB',
    'rabat': 'GMME', 'nantes': 'LFRS', 'biarritz': 'LFBZ', 'brest': 'LFRB', 'pau': 'LFBP', 'clermont-ferrand': 'LFLC', 'montpellier': 'LFMT', 'billund': 'EKBI',
    'birmingham': 'EGBB', 'edinburgh': 'EGPH', 'glasgow': 'EGPF', 'newcastle': 'EGNT', 'southampton': 'EGHI', 'goteborg': 'ESGG', 'tromso': 'ENTC', 'turku': 'EFTU',
    'riga': 'EVRA', 'vilnius': 'EYVI', 'brno': 'LKTB', 'ljubljana': 'LJLJ', 'belgrade': 'LYBE', 'muscat': 'OOMS', 'delhi': 'VIDP', 'mumbai': 'VABB', 'bangkok': 'VTBS',
    'singapore': 'WSSS', 'hong kong': 'VHHH', 'memphis': 'KMEM', 'indianapolis': 'KIND', 'leipzig/halle': 'EDDP', 'cologne/bonn': 'EDDK', 'tel aviv-yafo': 'LLBG', 'madrid': 'LEMD',
    'tenerife': 'GCXO'
  };
  const AIRPORTS = {
    LEMD: [40.4722, -3.5608, 'Madrid'], LEBL: [41.2971, 2.0785, 'Barcelona'], LEPA: [39.5517, 2.7388, 'Palma'], LEIB: [38.8729, 1.3731, 'Ibiza'], LEMH: [39.8626, 4.2186, 'Menorca'],
    LEVC: [39.4893, -0.4816, 'Valencia'], LEAL: [38.2822, -0.5582, 'Alicante'], LEMI: [37.8030, -1.1250, 'Murcia'], LEAM: [36.8439, -2.3701, 'Almería'], LEMG: [36.6749, -4.4991, 'Málaga'],
    LEGR: [37.1887, -3.7774, 'Granada'], LEZL: [37.4180, -5.8931, 'Seville'], LEJR: [36.7446, -6.0601, 'Jerez'], LEBB: [43.3011, -2.9106, 'Bilbao'], LESO: [43.3565, -1.7906, 'San Sebastián'],
    LEXJ: [43.4271, -3.8200, 'Santander'], LEPP: [42.7700, -1.6463, 'Pamplona'], LEVX: [42.2318, -8.6268, 'Vigo'], LECO: [43.3021, -8.3773, 'A Coruña'], LEST: [42.8963, -8.4151, 'Santiago'],
    LEAS: [43.5636, -6.0346, 'Asturias'], LELN: [42.5890, -5.6556, 'León'], GEML: [35.2798, -2.9563, 'Melilla'], LEZG: [41.6662, -1.0415, 'Zaragoza'],
    GCXO: [28.4827, -16.3415, 'Tenerife North'], GCTS: [28.0445, -16.5725, 'Tenerife South'], GCLP: [27.9319, -15.3866, 'Gran Canaria'], GCRR: [28.9455, -13.6052, 'Lanzarote'],
    GCFV: [28.4527, -13.8638, 'Fuerteventura'], GCLA: [28.6265, -17.7556, 'La Palma'], LPPT: [38.7742, -9.1342, 'Lisbon'], LPPR: [41.2481, -8.6814, 'Porto'], LPMA: [32.6979, -16.7745, 'Madeira'],
    LPFR: [37.0144, -7.9659, 'Faro'], LPPD: [37.7412, -25.6979, 'Ponta Delgada'], LFPG: [49.0097, 2.5479, 'Paris CDG'], LFPO: [48.7233, 2.3794, 'Paris Orly'], LFML: [43.4393, 5.2214, 'Marseille'],
    LFBO: [43.6291, 1.3638, 'Toulouse'], LFLL: [45.7256, 5.0811, 'Lyon'], LFMN: [43.6584, 7.2159, 'Nice'], LFBD: [44.8283, -0.7156, 'Bordeaux'], LFST: [48.5383, 7.6282, 'Strasbourg'],
    LFSB: [47.5896, 7.5299, 'Basel'], EGLL: [51.4700, -0.4543, 'London Heathrow'], EGKK: [51.1481, -0.1903, 'London Gatwick'], EGSS: [51.8850, 0.2350, 'London Stansted'],
    EGGD: [51.3827, -2.7191, 'Bristol'], EGCC: [53.3537, -2.2750, 'Manchester'], EIDW: [53.4213, -6.2701, 'Dublin'], EINN: [52.7020, -8.9248, 'Shannon'], EHAM: [52.3086, 4.7639, 'Amsterdam'],
    EBBR: [50.9014, 4.4844, 'Brussels'], ELLX: [49.6233, 6.2044, 'Luxembourg'], EDDF: [50.0333, 8.5706, 'Frankfurt'], EDDM: [48.3538, 11.7861, 'Munich'], EDDL: [51.2895, 6.7668, 'Düsseldorf'],
    EDDB: [52.3667, 13.5033, 'Berlin'], EDDH: [53.6304, 9.9882, 'Hamburg'], EDDK: [50.8659, 7.1427, 'Cologne'], EDDS: [48.6899, 9.2220, 'Stuttgart'], LSZH: [47.4647, 8.5492, 'Zurich'],
    LSGG: [46.2381, 6.1090, 'Geneva'], LSGS: [46.2196, 7.3268, 'Sion'], LOWW: [48.1103, 16.5697, 'Vienna'], LKPR: [50.1008, 14.2600, 'Prague'], EPWA: [52.1657, 20.9671, 'Warsaw'],
    EPKK: [50.0777, 19.7848, 'Kraków'], EPKT: [50.4743, 19.0800, 'Katowice'], LHBP: [47.4298, 19.2611, 'Budapest'], LROP: [44.5711, 26.0850, 'Bucharest'], EYKA: [54.9639, 24.0848, 'Kaunas'],
    EKCH: [55.6181, 12.6561, 'Copenhagen'], ENGM: [60.1939, 11.1004, 'Oslo'], ESSA: [59.6519, 17.9186, 'Stockholm'], EFHK: [60.3172, 24.9633, 'Helsinki'], LIRF: [41.8003, 12.2389, 'Rome'],
    LIMC: [45.6306, 8.7281, 'Milan Malpensa'], LIML: [45.4451, 9.2767, 'Milan Linate'], LIPZ: [45.5053, 12.3519, 'Venice'], LIRN: [40.8860, 14.2908, 'Naples'], LIRQ: [43.8100, 11.2051, 'Florence'],
    LIRP: [43.6839, 10.3927, 'Pisa'], LIPE: [44.5354, 11.2887, 'Bologna'], LICC: [37.4668, 15.0664, 'Catania'], LICJ: [38.1760, 13.0910, 'Palermo'], LIEA: [40.6321, 8.2908, 'Alghero'],
    LIEE: [39.2515, 9.0543, 'Cagliari'], LIPX: [45.3957, 10.8885, 'Verona'], LIMF: [45.2008, 7.6496, 'Turin'], LIBD: [41.1389, 16.7606, 'Bari'], LDDU: [42.5614, 18.2682, 'Dubrovnik'],
    LGAV: [37.9364, 23.9445, 'Athens'], LTFM: [41.2753, 28.7519, 'Istanbul'], LMML: [35.8575, 14.4775, 'Malta'], LLBG: [32.0114, 34.8867, 'Tel Aviv'], OLBA: [33.8209, 35.4884, 'Beirut'],
    HECA: [30.1219, 31.4056, 'Cairo'], OTHH: [25.2731, 51.6081, 'Doha'], OMDB: [25.2532, 55.3657, 'Dubai'], OMAA: [24.4330, 54.6511, 'Abu Dhabi'], ZBAA: [40.0801, 116.5846, 'Beijing'],
    ZSPD: [31.1443, 121.8083, 'Shanghai'], RJAA: [35.7720, 140.3929, 'Tokyo Narita'], RKSI: [37.4602, 126.4407, 'Seoul'], GMMN: [33.3675, -7.5900, 'Casablanca'], GMMX: [31.6069, -8.0363, 'Marrakech'],
    GMAD: [30.3250, -9.4131, 'Agadir'], GMTT: [35.7269, -5.9169, 'Tangier'], GMFF: [33.9273, -4.9779, 'Fes'], DAAG: [36.6910, 3.2154, 'Algiers'], DAOO: [35.6239, -0.6212, 'Oran'],
    DTTA: [36.8510, 10.2272, 'Tunis'], GOBD: [14.6700, -17.0733, 'Dakar'], DIAP: [5.2614, -3.9263, 'Abidjan'], DNMM: [6.5774, 3.3212, 'Lagos'], GVAC: [16.7414, -22.9494, 'Sal'],
    KJFK: [40.6399, -73.7789, 'New York JFK'], KEWR: [40.6925, -74.1687, 'Newark'], KBOS: [42.3656, -71.0096, 'Boston'], KPHL: [39.8729, -75.2437, 'Philadelphia'], KORD: [41.9742, -87.9073, 'Chicago'],
    KIAD: [38.9531, -77.4565, 'Washington Dulles'], KATL: [33.6407, -84.4277, 'Atlanta'], KMIA: [25.7959, -80.2870, 'Miami'], KDFW: [32.8998, -97.0403, 'Dallas Fort Worth'],
    KLAX: [33.9416, -118.4085, 'Los Angeles'], CYYZ: [43.6777, -79.6248, 'Toronto'], CYUL: [45.4706, -73.7408, 'Montreal'], MMMX: [19.4361, -99.0719, 'Mexico City'],
    MMGL: [20.5218, -103.3112, 'Guadalajara'], MMUN: [21.0365, -86.8771, 'Cancún'], MUHA: [22.9892, -82.4091, 'Havana'], MDSD: [18.4297, -69.6689, 'Santo Domingo'],
    MDPC: [18.5674, -68.3634, 'Punta Cana'], TJSJ: [18.4394, -66.0018, 'San Juan'], SKBO: [4.7016, -74.1469, 'Bogotá'], SKRG: [6.1645, -75.4231, 'Medellín'], SKCL: [3.5432, -76.3816, 'Cali'],
    SPJC: [-12.0219, -77.1143, 'Lima'], SEQM: [-0.1292, -78.3575, 'Quito'], SEGU: [-2.1574, -79.8836, 'Guayaquil'], SVMI: [10.6031, -66.9906, 'Caracas'], MPTO: [9.0714, -79.3835, 'Panama City'],
    MROC: [9.9939, -84.2088, 'San José'], MSLP: [13.4409, -89.0557, 'San Salvador'], MGGT: [14.5833, -90.5275, 'Guatemala City'], SLVR: [-17.6448, -63.1354, 'Santa Cruz'],
    SAEZ: [-34.8222, -58.5358, 'Buenos Aires'], SAAR: [-32.9036, -60.7850, 'Rosario'], SUMU: [-34.8384, -56.0308, 'Montevideo'], SCEL: [-33.3930, -70.7858, 'Santiago'],
    SBGR: [-23.4356, -46.4731, 'São Paulo'], SBGL: [-22.8100, -43.2506, 'Rio de Janeiro'], LXGB: [36.1512, -5.3497, 'Gibraltar'], GMME: [34.0515, -6.7515, 'Rabat'], LECH: [40.2139, 0.0733, 'Castellón'],
    LFRS: [47.1532, -1.6107, 'Nantes'], LFSN: [48.6923, 6.2302, 'Nancy'],
    FMEE: [-20.8871, 55.5103, 'Réunion'], FIMP: [-20.4302, 57.6836, 'Mauritius'], FMCZ: [-12.8047, 45.2811, 'Mayotte'], FACT: [-33.9715, 18.6021, 'Cape Town'], FAOR: [-26.1392, 28.2460, 'Johannesburg'],
    HRYR: [-1.9686, 30.1395, 'Kigali'], DAAE: [36.7120, 5.0699, 'Béjaïa'], DTMB: [35.7581, 10.7547, 'Monastir'], LFBZ: [43.4684, -1.5233, 'Biarritz'], LFRB: [48.4479, -4.4185, 'Brest'],
    LFBP: [43.3800, -0.4186, 'Pau'], LFLC: [45.7867, 3.1692, 'Clermont-Ferrand'], LFMT: [43.5762, 3.9630, 'Montpellier'], EKBI: [55.7403, 9.1518, 'Billund'], EGBB: [52.4539, -1.7480, 'Birmingham'],
    EGPH: [55.9500, -3.3725, 'Edinburgh'], EGPF: [55.8719, -4.4331, 'Glasgow'], EGNT: [55.0375, -1.6917, 'Newcastle'], EGHI: [50.9503, -1.3568, 'Southampton'], ESGG: [57.6628, 12.2798, 'Gothenburg'],
    ENTC: [69.6833, 18.9189, 'Tromsø'], EFTU: [60.5141, 22.2628, 'Turku'], EVRA: [56.9236, 23.9711, 'Riga'], EYVI: [54.6341, 25.2858, 'Vilnius'], LKTB: [49.1513, 16.6944, 'Brno'],
    LJLJ: [46.2237, 14.4576, 'Ljubljana'], LYBE: [44.8184, 20.3091, 'Belgrade'], OOMS: [23.5933, 58.2844, 'Muscat'], VIDP: [28.5562, 77.1000, 'Delhi'], VABB: [19.0896, 72.8656, 'Mumbai'],
    KMEM: [35.0424, -89.9767, 'Memphis'], KIND: [39.7173, -86.2944, 'Indianapolis'], EDDP: [51.4239, 12.2364, 'Leipzig/Halle'], LFKB: [42.5527, 9.4837, 'Bastia'], TFFR: [16.2653, -61.5318, 'Pointe-à-Pitre'],
    TFFF: [14.5910, -61.0032, 'Fort-de-France'], KSFO: [37.6213, -122.3790, 'San Francisco'], RJTT: [35.5533, 139.7811, 'Tokyo Haneda'],
    VHHH: [22.3080, 113.9185, 'Hong Kong'], WSSS: [1.3644, 103.9915, 'Singapore'], VTBS: [13.6900, 100.7501, 'Bangkok']
  };

  return {
    icao: 'LFPG', iata: 'CDG', name: 'Paris Charles de Gaulle', city: 'Paris', country: 'France', arp: P('N4900.6 E00232.9'), elev: 392,
    FIX, NAV, RWY, CONFIGS, STARS, HOLDS_AIR, ILS, SIDS, DIR, PLACE_DIR, dirFor, UNITS, CTR, TA, TZ, ALTERNATES,
    TIMETABLE, LONG_STAY, EXTRA, EXERCISES, WX_PRESETS, TEL, AIRLINE_ICAO, AIRLINE_TYPE, TERMINAL_OF, TYPES, PLACES, AIRPORTS,
    data: { metar: 'lfpg/metar.txt', flights: 'lfpg/flights.json' },
    features: { roadCrossing: false, sra: false, ils: true, rnavSids: true, singleRunway: false, parallelRunways: true }
  };
})();
if (typeof module !== 'undefined') module.exports = LFPG;
