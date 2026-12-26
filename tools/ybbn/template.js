// ═════════════════════════ Brisbane (YBBN) airport profile ═════════════════════════
// Everything the Clearway engine needs to know that is true only of Brisbane. Sources: Airservices Australia's AIP
// departure and approach procedures for YBBN (aerodrome, ground and apron charts, SIDs, STARs, ILS approaches) and
// OpenStreetMap for the taxiways, bays, aprons and terminals (ybbn-ground.js). The charts give each procedure leg as a
// magnetic track and a distance but no waypoint coordinates, so every fix is worked out from the runways along those legs
// (tools/ybbn/procedures.py): good to about two miles. Bearings are magnetic on the charts (variation 11°E).
// Made by tools/ybbn/make_airport.py from tools/ybbn/template.js: edit the template, not this file.
// Two parallel runways, both used for landing and take-off at once: the west one (01L/19R) takes the traffic to and from
// the north-west, west and south-west, the east one (01R/19L) the rest. Simplifications (see the Academy briefing): the
// session covers 05:00 to 23:00 local (the real airport never closes), the night-time over-water arrangements are not
// used, and the centre sectors are representative.

const YBBN = (() => {
  // ── fixes, computed from the charts' tracks and distances
  const FIX = {
    /*FIX*/
  };

  // ── runways: thresholds come from the OpenStreetMap runway ways in ybbn-ground.js
  const RWY = { list: ['01R19L', '01L19R'], var: 11, elev: { '01R': 12, '19L': 11, '01L': 13, '19R': 13 } };
  // the two directions: 01 (preferred when the wind is light, after 19) and 19. "west" and "east" name the side
  const CONFIGS = {
    north: { land: { west: '01L', east: '01R' }, dep: { west: '01L', east: '01R' }, name: '01' },
    south: { land: { west: '19R', east: '19L' }, dep: { west: '19R', east: '19L' }, name: '19' }
  };

  // ── STARs: the chart's own route for each runway, ending at the ILS start point. [fix, altitude]
  const STARS = {
    /*STARS*/
  };
  // holding patterns at the STARs' first fixes (inbound track true)
  const HOLDS_AIR = {
    WOODY: { inb: 106, turn: 'R', min: 7000 }, BLAKA: { inb: 13, turn: 'R', min: 9000 }, ENLIP: { inb: 45, turn: 'R', min: 9000 },
    SMOKA: { inb: 137, turn: 'R', min: 9000 }, MORBI: { inb: 146, turn: 'R', min: 9000 }, GOMOL: { inb: 17, turn: 'R', min: 9000 }
  };

  // ── ILS approaches (110.1 IBS 19L, 109.3 IBE 19R, 109.5 IBA 01R, 111.5 IBN 01L): the STAR's last fix, its distance from
  // the threshold, the platform altitude, and the missed approach (to the fix named, at 4,000 ft, turning the way shown)
  const ils = (loc, freq, ip, dIF, ifAlt, missed, turn) => ({ loc, freq, ip, dIF, ifAlt, from: {}, missed, turn });
  const ILS = {
    '01R': ils('IBA', '109.50', 'GLENN', 11.5, 3000, ['ASISO', 4000], 1), '01L': ils('IBN', '111.50', 'TANIK', 14.4, 4000, ['LAWNN', 4000], -1),
    '19R': ils('IBE', '109.30', 'OSOKO', 11.2, 3000, ['DADAN', 4000], 1), '19L': ils('IBS', '110.10', 'BETSO', 14.4, 4000, ['CITEE', 4000], -1)
  };

  // ── SIDs: the fixes by runway. A runway a SID does not serve takes the Brisbane Four radar departure to the same fix.
  const SIDS = {
    /*SIDS*/
    BNE4: { spoken: 'Brisbane Four', radar: true, top: 6000 }
  };

  // ── directions: the STAR an arrival flies, the runway side it (and a departure that way) uses, the departure's SID
  // and exit fix, and the centre sector
  const way = (star, side, sid, exit, ctr, name) => ({ star: { north: star, south: star }, side, sid, exit, ctr, name });
  const DIR = {
    NE: way('TEBOT2A', 'east', 'GUMKI1', 'GUMKI', 'e', 'the Pacific and the Americas'),
    E:  way('UGTUG2A', 'east', 'SCOTT3', 'SCOTT', 'e', 'New Zealand'),
    SE: way('GOMOL3A', 'east', 'SCOTT3', 'SCOTT', 's', 'the Gold Coast and Norfolk Island'),
    S:  way('BLAKA5A', 'east', 'SANEG1', 'SANEG', 's', 'Sydney, Canberra, Melbourne and Hobart'),
    SW: way('ENLIP2A', 'west', 'WACKO3', 'WACKO', 'w', 'Adelaide and the south-west'),
    W:  way('WOODY2A', 'west', 'WACKO3', 'WACKO', 'w', 'Perth and the outback'),
    NW: way('MORBI2A', 'west', 'WACKO3', 'WACKO', 'n', 'Darwin and Asia'),
    N:  way('SMOKA1A', 'west', 'BIXAD1', 'BIXAD', 'n', 'Cairns, Townsville and north Queensland')
  };
  const BY_DIR = {
    NE: 'PHNL KLAX KSFO KDFW CYVR RJAA RJTT RJBB NFTV NVVV NGGW ANYN',
    E: 'NZAA NZWN NZCH NZQN NZDN NZHN NCRG NSFA NFFN NFTF',
    SE: 'YBCG YSNF YLHI NWWW',
    S: 'YSSY YSCB YMML YMAV YMHB YMLT YWLM YPMQ YCFS YBNA YSTW YARM YSDU YSWG YSRI',
    SW: 'YPAD YBHI YMIA YGTH YSCH YMOR YSGE YBCV YROM',
    W: 'YPPH YBOU YBMA YLRE YWTN YQLP YTWB YWCK YCMU YBDV',
    NW: 'YPDN WSSS VHHH OMDB OTHH VTBS WMKK RPLL WADD ZGGG ZSPD RCTP YBAS YAYE',
    N: 'YBCS YBTL YBMK YBRK YBPN YBHM YHBA YBUD YEML AYPY YGLA YBTR YMMU YBSU'
  };
  const PLACE_DIR = {};
  for (const [d, list] of Object.entries(BY_DIR)) for (const ap of list.split(' ')) PLACE_DIR[ap] = d;
  const dirFor = icao => DIR[PLACE_DIR[icao] || 'S'];

  // ── units and frequencies (chart headers). The centre sectors are representative.
  const UNITS = {
    atis: { name: 'Brisbane information', freq: '125.500' }, del: { name: 'Brisbane Delivery', freq: '118.850' },
    gnd: { name: 'Brisbane Ground', freq: '121.700' },
    twr: { name: 'Brisbane Tower', freq: { '01R': '120.500', '19L': '120.500', '01L': '118.000', '19R': '118.000' } },
    app: { name: 'Brisbane Approach', freq: '124.700', alt: ['125.600', '119.250'] }, dep: { name: 'Brisbane Departures', freq: { east: '118.450', west: '133.450' } }
  };
  const CTR = { n: ['Brisbane Centre', '128.450'], w: ['Brisbane Centre', '123.950'], s: ['Brisbane Centre', '125.700'], e: ['Brisbane Centre', '133.800'] };
  // transition altitude 10,000 ft (flight levels above), QNH in hectopascals; Queensland keeps UTC+10 all year
  const TA = 10000, TZ = 'Australia/Brisbane';

  // ── traffic. A representative day, about 30 movements an hour at the busiest. Operators and routes are the real ones;
  // flight numbers and times are representative, not a published timetable. [operator, flight number, airport, type,
  // arrival times (local), minutes on the ground, days]; the departure is the next number
  const L = (o, n, ap, t, times, turn, days = '1234567') => ({ o, n, ap, t, times, turn, days });
  const ROUTES = [
    // Qantas and QantasLink (the southern end of the domestic terminal)
    L('QFA', 500, 'YSSY', 'B738', ['07:05', '08:35', '10:05', '11:35', '14:05', '16:05', '17:35', '19:35'], 45), L('QFA', 600, 'YMML', 'B738', ['08:45', '11:15', '13:45', '16:45', '19:15'], 50),
    L('QFA', 700, 'YSCB', 'B738', ['09:25', '17:55'], 40), L('QFA', 830, 'YPPH', 'A333', ['06:45', '18:25'], 80), L('QFA', 790, 'YBCS', 'B738', ['10:25', '14:35', '19:05'], 45),
    L('QFA', 970, 'YBTL', 'B738', ['09:05', '16:25'], 40), L('QFA', 660, 'YPAD', 'B738', ['11:05', '17:05'], 45), L('QFA', 840, 'YPDN', 'B738', ['06:30', '15:20'], 55),
    L('QLK', 2300, 'YBRK', 'DH8D', ['07:40', '10:40', '14:50', '18:00'], 30), L('QLK', 2400, 'YBMK', 'DH8D', ['08:10', '15:40'], 30), L('QLK', 2500, 'YBUD', 'DH8D', ['08:30', '12:50', '17:20'], 30),
    L('QLK', 2600, 'YBPN', 'DH8D', ['09:50', '16:00'], 30), L('QLK', 1500, 'YBCS', 'E190', ['12:20'], 40),
    // Virgin Australia (the middle of the domestic terminal)
    L('VOZ', 300, 'YSSY', 'B738', ['07:20', '09:10', '11:00', '13:10', '15:30', '17:15', '19:00', '20:40'], 40), L('VOZ', 320, 'YMML', 'B738', ['08:55', '11:45', '14:45', '18:10', '20:55'], 45),
    L('VOZ', 370, 'YBCS', 'B738', ['09:40', '15:10', '19:45'], 45), L('VOZ', 610, 'YPPH', 'B738', ['07:00', '17:45'], 70), L('VOZ', 350, 'YBTL', 'B738', ['10:15', '16:50'], 40),
    L('VOZ', 1110, 'YSCB', 'B738', ['08:20', '18:40'], 40), L('VOZ', 1230, 'YBMK', 'B738', ['12:05', '17:00'], 40), L('VOZ', 1380, 'YPAD', 'B738', ['13:30'], 45),
    // Jetstar
    L('JST', 800, 'YSSY', 'A320', ['07:50', '12:35', '18:20'], 35), L('JST', 570, 'YMML', 'A320', ['08:00', '13:55', '19:25'], 40), L('JST', 930, 'YBCS', 'A320', ['11:25', '18:50'], 40),
    L('JST', 440, 'YPPH', 'A21N', ['14:20'], 60), L('JST', 290, 'YMHB', 'A320', ['15:00'], 40),
    // international (the international terminal)
    L('QFA', 50, 'WSSS', 'A333', ['06:35'], 100), L('QFA', 130, 'NZAA', 'B738', ['13:00', '18:45'], 60), L('QFA', 56, 'WADD', 'B738', ['08:15'], 60),
    L('VOZ', 60, 'WADD', 'B38M', ['07:30'], 60), L('VOZ', 130, 'NZQN', 'B738', ['15:50'], 55), L('JST', 130, 'NZAA', 'A21N', ['12:45'], 60),
    L('ANZ', 130, 'NZAA', 'A21N', ['09:35', '15:25', '22:05'], 60), L('ANZ', 170, 'NZCH', 'A320', ['14:10'], 55), L('UAE', 430, 'OMDB', 'A388', ['06:55', '17:30'], 125),
    L('QTR', 890, 'OTHH', 'B77W', ['20:35'], 115), L('SIA', 230, 'WSSS', 'A359', ['07:10', '10:05', '18:05'], 100), L('CPA', 150, 'VHHH', 'A359', ['08:05', '12:15'], 100),
    L('CSN', 380, 'ZGGG', 'A333', ['09:15'], 110), L('CES', 710, 'ZSPD', 'B789', ['10:45'], 110), L('MAS', 130, 'WMKK', 'A333', ['21:10'], 100),
    L('EVA', 210, 'RCTP', 'B789', ['08:50'], 110), L('UAL', 170, 'KSFO', 'B789', ['06:25'], 160), L('DAL', 40, 'KLAX', 'A359', ['07:45'], 180),
    L('FJI', 920, 'NFFN', 'B738', ['11:10', '17:10'], 55), L('AVN', 40, 'NVVV', 'B38M', ['12:30'], 60), L('ANG', 2, 'AYPY', 'B738', ['11:55'], 60), L('PAL', 220, 'RPLL', 'A333', ['09:00'], 100, '1357'),
    // freight
    L('QFE', 7310, 'YSSY', 'B734', ['21:30'], 60), L('TFF', 640, 'YBTL', 'B738', ['05:50'], 90)
  ];
  // the first wave (night-stoppers, local off-blocks) and the last arrivals, which stay overnight
  const FIRST = [['QFA', 499, 'YSSY', 'B738', '05:10'], ['VOZ', 299, 'YSSY', 'B738', '05:20'], ['QFA', 599, 'YMML', 'B738', '05:30'], ['VOZ', 319, 'YMML', 'B738', '05:40'],
    ['JST', 799, 'YSSY', 'A320', '05:50'], ['QLK', 2299, 'YBRK', 'DH8D', '06:00'], ['QFA', 789, 'YBCS', 'B738', '06:05'], ['QLK', 2499, 'YBUD', 'DH8D', '06:10'],
    ['VOZ', 369, 'YBCS', 'B738', '06:15'], ['QFA', 969, 'YBTL', 'B738', '06:20'], ['QLK', 2399, 'YBMK', 'DH8D', '06:25'], ['JST', 569, 'YMML', 'A320', '06:30']];
  const LAST = [['QFA', 1499, 'YSSY', 'B738', '21:20'], ['VOZ', 1499, 'YSSY', 'B738', '21:45'], ['QFA', 1699, 'YMML', 'B738', '22:00'], ['QFA', 1899, 'YBCS', 'B738', '22:25']];
  // local times (UTC+10) to the engine's UTC "HH:MM"; times before 10:00 local fall on the previous UTC day, so the clock
  // runs on past 24:00 like the other airports' (a 05:00 Brisbane morning is 19:00, 23:00 is 37:00)
  const utc = t => { const m = +t.slice(0, 2)*60 + +t.slice(3) + 14*60; return String(Math.floor(m/60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  const plus = (t, min) => { const m = +t.slice(0, 2)*60 + +t.slice(3) + min; return String(Math.floor(m/60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  const TIMETABLE = [];
  for (const r of ROUTES) r.times.forEach((t, k) => {
    const a = r.o + (r.n + 2*k), d = r.o + (r.n + 2*k + 1);
    TIMETABLE.push([a, r.ap, utc(t), r.turn ? d : null, r.turn ? r.ap : null, r.turn ? utc(plus(t, r.turn)) : null, r.t, r.days, null]);
  });
  for (const [o, n, ap, t, at] of FIRST) TIMETABLE.push([null, null, null, o + n, ap, utc(at), t, '1234567', null]);
  for (const [o, n, ap, t, at] of LAST) TIMETABLE.push([o + n, ap, utc(at), null, null, null, t, '1234567', null]);
  const LONG_STAY = [];
  const arr = (cs, t, o) => ({ cs, t, k: 'ARR', o }), dep = (cs, t, d) => ({ cs, t, k: 'DEP', d });
  const EXTRA = [
    arr('QFA541', 'B738', 'YSSY'), dep('JST817', 'A320', 'YSSY'), arr('VOZ349', 'B738', 'YSSY'), dep('QFA647', 'B738', 'YMML'), arr('UAE433', 'A388', 'OMDB'), dep('ANZ133', 'A21N', 'NZAA'),
    arr('JST933', 'A320', 'YBCS'), dep('QFA851', 'B738', 'YPPH'), arr('SIA251', 'A359', 'WSSS'), dep('VOZ351', 'B738', 'YBTL'), arr('QLK2551', 'DH8D', 'YBUD'), dep('CPA157', 'A359', 'VHHH'),
    arr('JST577', 'A320', 'YMML'), dep('QFA545', 'B738', 'YSSY'), arr('QTR891', 'B77W', 'OTHH'), dep('VOZ353', 'B738', 'YSSY'), arr('ANZ171', 'A320', 'NZCH'), dep('QLK2351', 'DH8D', 'YBRK'),
    arr('VOZ617', 'B738', 'YPPH'), dep('FJI921', 'B738', 'NFFN')
  ];
  // the Academy endorsement, in the 01 direction
  const EXERCISES = {
    dep: { name: 'Brisbane 1 · Depart Runway 01R', wx: 'n', rwy: '01R', sched: [{ cs: 'QFA541', t: 'B738', k: 'DEP', d: 'YSSY', m: 0, stand: '@Q' }] },
    arr: { name: 'Brisbane 2 · ILS 01L and in to the international terminal', wx: 'n', rwy: '01R', sched: [{ cs: 'SIA251', t: 'A359', k: 'ARR', o: 'WSSS', m: 0 }] },
    mix: { name: 'Brisbane 3 · Both runways, landing and departing', wx: 'n', rwy: '01R', sched: [{ cs: 'VOZ353', t: 'B738', k: 'ARR', o: 'YSSY', m: 0 }, { cs: 'QFA647', t: 'B738', k: 'DEP', d: 'YMML', m: 0, stand: '@Q' },
      { cs: 'UAE433', t: 'A388', k: 'ARR', o: 'OMDB', m: 1 }, { cs: 'VOZ371', t: 'B738', k: 'DEP', d: 'YBCS', m: 0, stand: '@V' }] }
  };
  const WX_PRESETS = {
    calm:  { name: 'Light and calm: Runway 19, both sides',          short: 'Preferred', metar: 'YBBN 081751Z 18004KT CAVOK 21/17 Q1018' },
    n:     { name: 'Northerly: Runway 01, both sides',               short: 'Northerly', metar: 'YBBN 081751Z 03014KT 9999 FEW040 27/19 Q1012' },
    s:     { name: 'South-easterly trade wind: Runway 19',           short: 'South-east', metar: 'YBBN 081751Z 15015KT 9999 SCT030 23/16 Q1021' },
    gale:  { name: 'Gusty southerly change, windshear',              short: 'Southerly gale', metar: 'YBBN 081751Z 17028G40KT 9999 BKN025 19/13 Q1010' },
    ifr:   { name: 'Heavy rain and low cloud, ILS near the minima',  short: 'IFR',       metar: 'YBBN 081751Z 14012KT 3000 +RA BR BKN004 OVC012 22/21 Q1009' },
    storm: { name: 'Summer thunderstorms over the field',            short: 'Storms',    metar: 'YBBN 080551Z 34018G35KT 4000 TSRA BKN025CB OVC060 29/23 Q1004' },
    fog:   { name: 'Winter fog: below the ILS minima',               short: 'Fog',       metar: 'YBBN 071951Z 00000KT 0300 FG VV001 12/12 Q1025' }
  };

  // airline radio telephony and codes seen at Brisbane (merged into the engine's tables)
  const TEL = { QFA: 'Qantas', QLK: 'Eagle', JST: 'Jetstar', VOZ: 'Velocity', ANZ: 'New Zealand', FJI: 'Fiji', UAE: 'Emirates', QTR: 'Qatari', SIA: 'Singapore', CPA: 'Cathay',
    CSN: 'China Southern', CES: 'China Eastern', MAS: 'Malaysian', EVA: 'Eva', UAL: 'United', DAL: 'Delta', AVN: 'Air Van', ANG: 'Niugini', PAL: 'Philippine', QFE: 'Qantas', TFF: 'Toll' };
  const AIRLINE_ICAO = { QF: 'QFA', QF2: 'QLK', JQ: 'JST', VA: 'VOZ', NZ: 'ANZ', FJ: 'FJI', EK: 'UAE', QR: 'QTR', SQ: 'SIA', CX: 'CPA', CZ: 'CSN', MU: 'CES', MH: 'MAS',
    BR: 'EVA', UA: 'UAL', DL: 'DAL', NF: 'AVN', PX: 'ANG', PR: 'PAL' };
  const AIRLINE_TYPE = { QFA: 'B738', QLK: 'DH8D', JST: 'A320', VOZ: 'B738', ANZ: 'A320', FJI: 'B738', UAE: 'A388', QTR: 'B77W', SIA: 'A359', CPA: 'A359', CSN: 'A333',
    CES: 'B789', MAS: 'A333', EVA: 'B789', UAL: 'B789', DAL: 'A359', AVN: 'B38M', ANG: 'B738', PAL: 'A333', QFE: 'B734', TFF: 'B738' };
  // where each operator parks: Q and V the Qantas and Virgin ends of the domestic terminal, J Jetstar, REG the
  // turboprops, INT the international terminal, C the freight aprons (termOf sends the airlines' own international flights to INT)
  const TERMINAL_OF = { QFA: 'Q', QLK: 'REG', JST: 'J', VOZ: 'V', ANZ: 'INT', FJI: 'INT', UAE: 'INT', QTR: 'INT', SIA: 'INT', CPA: 'INT', CSN: 'INT', CES: 'INT', MAS: 'INT',
    EVA: 'INT', UAL: 'INT', DAL: 'INT', AVN: 'INT', ANG: 'INT', PAL: 'INT', QFE: 'C', TFF: 'C' };
  const TYPES = {
    B738: { name: '737-800',       wake: 'M', vapp: 145, vr: 152, climb: 2200, desc: 2100, cruise: 290, span: 35.8, len: 39.5, shape: 'jet' },
    B38M: { name: '737 MAX 8',     wake: 'M', vapp: 145, vr: 150, climb: 2400, desc: 2100, cruise: 290, span: 35.9, len: 39.5, shape: 'jet' },
    B734: { name: '737-400F',      wake: 'M', vapp: 145, vr: 150, climb: 2200, desc: 2000, cruise: 280, span: 28.9, len: 36.4, shape: 'jet' },
    A320: { name: 'A320',          wake: 'M', vapp: 138, vr: 148, climb: 2200, desc: 2000, cruise: 290, span: 34.1, len: 37.6, shape: 'jet' },
    A21N: { name: 'A321neo',       wake: 'M', vapp: 142, vr: 155, climb: 2100, desc: 2000, cruise: 290, span: 35.8, len: 44.5, shape: 'jet' },
    DH8D: { name: 'Dash 8-400',    wake: 'M', vapp: 120, vr: 120, climb: 2000, desc: 1800, cruise: 260, span: 28.4, len: 32.8, shape: 'prop' },
    E190: { name: 'Embraer 190',   wake: 'M', vapp: 130, vr: 138, climb: 2400, desc: 2000, cruise: 280, span: 28.7, len: 36.2, shape: 'jet' },
    A333: { name: 'A330-300',      wake: 'H', vapp: 140, vr: 152, climb: 1900, desc: 2000, cruise: 300, span: 60.3, len: 63.7, shape: 'jet' },
    A359: { name: 'A350-900',      wake: 'H', vapp: 140, vr: 150, climb: 2100, desc: 2000, cruise: 300, span: 64.8, len: 66.8, shape: 'jet' },
    A388: { name: 'A380',          wake: 'H', vapp: 140, vr: 155, climb: 1600, desc: 1800, cruise: 300, span: 79.8, len: 72.7, shape: 'jet' },
    B77W: { name: '777-300ER',     wake: 'H', vapp: 149, vr: 160, climb: 1800, desc: 2000, cruise: 300, span: 64.8, len: 73.9, shape: 'jet' },
    B789: { name: '787-9',         wake: 'H', vapp: 145, vr: 155, climb: 2100, desc: 2000, cruise: 300, span: 60.1, len: 62.8, shape: 'jet' }
  };
  const PLACES = {
    'rockhampton': 'YBRK', 'bundaberg': 'YBUD', 'proserpine': 'YBPN', 'emerald': 'YEML', 'gladstone': 'YGLA', 'mount isa': 'YBMA', 'toowoomba': 'YBWW', 'wellcamp': 'YBWW', 'roma': 'YROM', 'longreach': 'YLRE', 'port moresby': 'AYPY', 'noumea': 'NWWW', 'port vila': 'NVVV', 'honiara': 'AGGH', 'norfolk island': 'YSNF', 'lord howe island': 'YLHI', 'taipei': 'RCTP', 'osaka': 'RJBB', 'vancouver': 'CYVR', 'nukualofa': 'NFTF', 'apia': 'NSFA', 'rarotonga': 'NCRG', 
    'sydney': 'YSSY', 'brisbane': 'YBBN', 'canberra': 'YSCB', 'gold coast': 'YBCG', 'coolangatta': 'YBCG', 'sunshine coast': 'YBSU', 'cairns': 'YBCS', 'townsville': 'YBTL', 'mackay': 'YBMK',
    'hamilton island': 'YBHM', 'newcastle': 'YWLM', 'port macquarie': 'YPMQ', 'coffs harbour': 'YCFS', 'ballina': 'YBNA', 'ballina byron': 'YBNA', 'wagga wagga': 'YSWG', 'albury': 'YMAY',
    'mildura': 'YMIA', 'devonport': 'YDPO', 'burnie': 'YWYY', 'king island': 'YKII', 'adelaide': 'YPAD', 'perth': 'YPPH', 'hobart': 'YMHB', 'launceston': 'YMLT', 'darwin': 'YPDN',
    'alice springs': 'YBAS', 'ayers rock': 'YAYE', 'uluru': 'YAYE', 'auckland': 'NZAA', 'wellington': 'NZWN', 'christchurch': 'NZCH', 'queenstown': 'NZQN', 'nadi': 'NFFN',
    'singapore': 'WSSS', 'hong kong': 'VHHH', 'dubai': 'OMDB', 'doha': 'OTHH', 'abu dhabi': 'OMAA', 'los angeles': 'KLAX', 'san francisco': 'KSFO', 'dallas': 'KDFW',
    'honolulu': 'PHNL', 'bangkok': 'VTBS', 'kuala lumpur': 'WMKK', 'manila': 'RPLL', 'jakarta': 'WIII', 'bali': 'WADD', 'denpasar': 'WADD', 'tokyo': 'RJAA', 'tokyo narita': 'RJAA',
    'seoul': 'RKSI', 'shanghai': 'ZSPD', 'guangzhou': 'ZGGG', 'taipei': 'RCTP', 'delhi': 'VIDP', 'ho chi minh city': 'VVTS', 'santiago': 'SCEL'
  };
  const AIRPORTS = {
    YBRK: [-23.3819, 150.4753, 'Rockhampton'], YBUD: [-24.9039, 152.3189, 'Bundaberg'], YBPN: [-20.495, 148.5522, 'Proserpine'], YEML: [-23.5675, 148.1792, 'Emerald'], YGLA: [-23.8697, 151.2228, 'Gladstone'], YBMA: [-20.6639, 139.4886, 'Mount Isa'], YBWW: [-27.5583, 151.7933, 'Toowoomba'], YROM: [-26.545, 148.775, 'Roma'], YLRE: [-23.4342, 144.28, 'Longreach'], AYPY: [-9.4434, 147.22, 'Port Moresby'], NWWW: [-22.0146, 166.213, 'Noumea'], NVVV: [-17.6993, 168.32, 'Port Vila'], AGGH: [-9.428, 160.0548, 'Honiara'], YSNF: [-29.0416, 167.939, 'Norfolk Island'], YLHI: [-31.5383, 159.077, 'Lord Howe Island'], RJBB: [34.4347, 135.244, 'Osaka'], CYVR: [49.1947, -123.1792, 'Vancouver'], NFTF: [-21.2412, -175.1496, 'Nukualofa'], NSFA: [-13.83, -172.0083, 'Apia'], NCRG: [-21.2027, -159.806, 'Rarotonga'], 
    YMML: [-37.6733, 144.8433, 'Melbourne'], YSSY: [-33.9461, 151.1772, 'Sydney'], YBBN: [-27.3842, 153.1175, 'Brisbane'], YSCB: [-35.3069, 149.1950, 'Canberra'], YBCG: [-28.1644, 153.5047, 'Gold Coast'],
    YBSU: [-26.6033, 153.0911, 'Sunshine Coast'], YBCS: [-16.8858, 145.7553, 'Cairns'], YBTL: [-19.2525, 146.7653, 'Townsville'], YBMK: [-21.1717, 149.1797, 'Mackay'], YBHM: [-20.3581, 148.9519, 'Hamilton Island'],
    YWLM: [-32.7950, 151.8344, 'Newcastle'], YPMQ: [-31.4358, 152.8631, 'Port Macquarie'], YCFS: [-30.3206, 153.1164, 'Coffs Harbour'], YBNA: [-28.8339, 153.5622, 'Ballina'], YSWG: [-35.1653, 147.4663, 'Wagga Wagga'],
    YMAY: [-36.0678, 146.9580, 'Albury'], YMIA: [-34.2292, 142.0856, 'Mildura'], YDPO: [-41.1697, 146.4303, 'Devonport'], YWYY: [-40.9989, 145.7310, 'Burnie'], YKII: [-39.8775, 143.8783, 'King Island'],
    YPAD: [-34.9450, 138.5306, 'Adelaide'], YPPH: [-31.9403, 115.9669, 'Perth'], YMHB: [-42.8361, 147.5103, 'Hobart'], YMLT: [-41.5453, 147.2142, 'Launceston'], YPDN: [-12.4147, 130.8770, 'Darwin'],
    YBAS: [-23.8067, 133.9022, 'Alice Springs'], YAYE: [-25.1861, 130.9756, 'Uluru'], NZAA: [-37.0082, 174.7917, 'Auckland'], NZWN: [-41.3272, 174.8053, 'Wellington'], NZCH: [-43.4894, 172.5322, 'Christchurch'],
    NZQN: [-45.0211, 168.7392, 'Queenstown'], NFFN: [-17.7554, 177.4434, 'Nadi'], WSSS: [1.3644, 103.9915, 'Singapore'], VHHH: [22.3080, 113.9185, 'Hong Kong'], OMDB: [25.2532, 55.3657, 'Dubai'],
    OTHH: [25.2731, 51.6081, 'Doha'], OMAA: [24.4330, 54.6511, 'Abu Dhabi'], KLAX: [33.9416, -118.4085, 'Los Angeles'], KSFO: [37.6213, -122.3790, 'San Francisco'], KDFW: [32.8998, -97.0403, 'Dallas-Fort Worth'],
    PHNL: [21.3187, -157.9224, 'Honolulu'], VTBS: [13.6900, 100.7501, 'Bangkok'], WMKK: [2.7456, 101.7099, 'Kuala Lumpur'], RPLL: [14.5086, 121.0194, 'Manila'], WIII: [-6.1256, 106.6559, 'Jakarta'],
    WADD: [-8.7482, 115.1675, 'Bali'], RJAA: [35.7720, 140.3929, 'Tokyo Narita'], RKSI: [37.4602, 126.4407, 'Seoul Incheon'], ZSPD: [31.1443, 121.8083, 'Shanghai'], ZGGG: [23.3924, 113.2988, 'Guangzhou'],
    RCTP: [25.0777, 121.2325, 'Taipei'], VIDP: [28.5562, 77.1000, 'Delhi'], VVTS: [10.8188, 106.6520, 'Ho Chi Minh City'], SCEL: [-33.3930, -70.7858, 'Santiago']
  };
  // where cruising flights over Brisbane divert to with a sick passenger (medical diversions in emerg.js)
  const ALTERNATES = [['Sydney', 'YSSY', 'BLAKA'], ['Townsville', 'YBTL', 'SMOKA'], ['Canberra', 'YSCB', 'ENLIP']];

  return {
    icao: 'YBBN', iata: 'BNE', name: 'Brisbane', city: 'Brisbane', country: 'Australia', arp: [-(27 + 23.05/60), 153 + 7.05/60], elev: 15,
    FIX, RWY, CONFIGS, STARS, HOLDS_AIR, ILS, SIDS, DIR, PLACE_DIR, dirFor, UNITS, CTR, TA, TZ, ALTERNATES,
    TIMETABLE, LONG_STAY, EXTRA, EXERCISES, WX_PRESETS, TEL, AIRLINE_ICAO, AIRLINE_TYPE, TERMINAL_OF, TYPES, PLACES, AIRPORTS,
    data: { metar: 'ybbn/metar.txt', flights: 'ybbn/flights.json' },
    features: { roadCrossing: false, sra: false, ils: true, rnavSids: true, singleRunway: false, parallelRunways: true }
  };
})();
if (typeof module !== 'undefined') module.exports = YBBN;
