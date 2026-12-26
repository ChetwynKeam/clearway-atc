// ═════════════════════════ Melbourne Tullamarine (YMML) airport profile ═════════════════════════
// Everything the Clearway engine needs to know that is true only of Melbourne. Sources: Jeppesen terminal charts for
// YMML (cycle 11-2024: aerodrome, parking and apron charts, STARs, SIDs, ILS and RNP approaches, preferred runway modes)
// and OpenStreetMap for taxiways, stands, aprons and terminals (ymml-ground.js). The charts give each procedure leg as a
// magnetic track and a distance but no waypoint coordinates, so every fix is worked out from the runway thresholds along
// those legs (tools/ymml/procedures.py): good to about a mile. Bearings are magnetic on the charts (variation 12°E).
// Made by tools/ymml/make_airport.py from tools/ymml/template.js: edit the template, not this file.
// Two runways cross: 16/34 (3,657 m) and 09/27 (2,286 m), and Melbourne often lands on one while departing the other.
// Simplifications (see the Academy briefing): the session covers 05:00 to 23:00 local (the real airport never closes),
// land-and-hold-short is not used, and the centre sectors are representative.

const YMML = (() => {
  // ── fixes, computed from the charts' tracks and distances
  const FIX = {
    ANBEM: [-37.52281, 144.81177], BELTA: [-37.4619, 144.79961], MMLEF: [-37.66778, 144.92777], VISAS: [-37.67324, 145.02648], BOSGI: [-37.75176, 144.8527],
    AKDEL: [-37.83428, 144.86737], MMLWF: [-37.65452, 144.73206], GUPUG: [-37.64479, 144.59155], OKMEL: [-37.56242, 144.8188], MATKU: [-37.66778, 144.92777],
    TUNKA: [-37.32987, 144.77623], ARBEY: [-37.16684, 144.73265], NEFER: [-37.44164, 144.94435], BUVIV: [-37.4304, 145.00571], ANBEL: [-37.4079, 145.12842],
    VALES: [-37.36666, 145.3533], BOYSE: [-37.30667, 145.68023], ENSEG: [-37.44339, 145.00729], HORUS: [-37.44571, 145.1752], LIZZI: [-37.4524, 145.65797],
    OPAVA: [-37.54578, 144.64294], UPKAN: [-37.57988, 144.59682], LAKEP: [-37.56067, 144.81931], BOBEL: [-37.56648, 144.92418], PAULA: [-37.57346, 145.05003],
    OVNER: [-37.58638, 144.73941], RENER: [-37.70276, 144.72914], GOSKO: [-37.75275, 144.72804], LAVER: [-37.81941, 144.72656], OBGAL: [-37.84365, 144.78192],
    MEMEG: [-37.80898, 144.64321], TEENA: [-37.78004, 144.43546], WENDY: [-37.83339, 143.95517], NIXEN: [-37.80324, 144.22664], KEELA: [-37.73832, 144.7687],
    PASCO: [-37.71977, 144.93566], JADEL: [-37.56997, 144.92574], KIKEX: [-37.5034, 144.92134], NOMID: [-37.74413, 144.85268], ROCEL: [-37.7543, 144.99966],
    RIPMO: [-37.70391, 144.47834], AVPIX: [-37.64301, 144.51262], BOLTY: [-37.825, 144.95096], GOOLA: [-37.81461, 145.01288], VENVO: [-37.75268, 145.08346],
    OLTUR: [-37.67837, 145.16809], MAXAL: [-37.45542, 145.42173], HAYES: [-37.56058, 145.23254], DOREN: [-37.61794, 145.12921], AKSID: [-37.76681, 145.09929],
    VEPUD: [-37.69989, 145.22018], IBARU: [-37.55295, 145.4758], ATPER: [-37.55226, 145.46428], MAITE: [-37.65211, 145.27034], ENDUM: [-37.66226, 145.16587],
    ESLOK: [-37.8838, 144.87618], ATOKU: [-37.98282, 144.89382], PORTS: [-38.03234, 144.90265], KEVEK: [-37.8412, 144.73273], MISCH: [-37.77294, 144.67221],
    EKKAS: [-38.09273, 145.18879], MILLA: [-38.31414, 145.85157], LATTA: [-38.13722, 145.06709], ONAGI: [-38.48335, 145.61052], UPKID: [-37.83335, 145.11566],
    MICHM: [-37.84835, 145.19791], WAREN: [-38.02328, 145.3207], MONTY: [-37.72955, 145.12125], SANDR: [-37.56339, 145.02329], AGTEV: [-37.53992, 144.96759],
    LAGUG: [-37.50297, 144.98774], DABUX: [-37.45516, 144.71888], LASOL: [-37.41239, 144.79081], ARP: [-37.67333, 144.84333], HORSH: [-37.72284, 144.85212],
    ATNOL: [-37.66171, 144.67552], ROKDL: [-37.60731, 144.83161], YARRA: [-37.83837, 144.87264], HOPLA: [-37.66461, 144.71747], ALBAK: [-37.7425, 144.72646],
    ISPEG: [-37.71618, 144.61839], CHIMU: [-37.57251, 144.81331], SALLY: [-37.43941, 144.93987], PARSI: [-37.54956, 144.63489], PEBTO: [-37.51038, 144.70292],
    PEART: [-37.48099, 144.75392], DOSEL: [-37.17174, 145.42132], NONIX: [-37.08002, 145.28095], MNG: [-36.8871, 145.23513], DARLY: [-37.74848, 144.64867],
    STEVO: [-37.80145, 144.78013], CORRS: [-37.94352, 145.62606], POREM: [-37.50245, 144.89617], GEDEN: [-37.65912, 145.14042], PEBAL: [-37.90726, 145.10194],
    SUNTI: [-38.44305, 145.33576], ABVOG: [-37.67107, 144.67219], KEPPA: [-36.79061, 144.02997], LILMI: [-37.70597, 144.63175], NEVIS: [-37.18723, 143.28743],
    VIDAR: [-37.73234, 144.62187], MARSH: [-37.69781, 144.26629], ESDIG: [-37.73122, 143.78366], CRENA: [-37.29158, 140.08493]
  };

  // ── runways (chart 20-9A; thresholds come from the OpenStreetMap runway ways in ymml-ground.js)
  const RWY = { lengthM: { '1634': 3657, '0927': 2286 }, widthM: { '1634': 60, '0927': 45 }, magHdg: { '16': 160, '34': 340, '09': 83, '27': 263 }, var: 12 };

  // ── STARs: `via` is the chart's route for each runway, ending at (or short of) its initial approach fix; `pts` the
  // Runway 16 route. Boyse is for non-jets only; Ports has no Runway 16 or 27 route, so those are vectored from Ports.
  const STARS = {
    'ARBE7A': { from: 'N', spoken: 'Arbey Seven Alpha', hold: 'ARBEY', pts: [["ARBEY", 8000], ["TUNKA", 6000], ["LASOL", 4000], ["BELTA", 3000]],
      via: {"09": [["ARBEY", 8000], ["TUNKA", 7000], ["DABUX", 6000], ["OPAVA", 5000], ["UPKAN", 4000], ["GUPUG", 3500]], "16": [["ARBEY", 8000], ["TUNKA", 6000], ["LASOL", 4000], ["BELTA", 3000]], "27": [["ARBEY", 8000], ["TUNKA", 8000], ["BELTA", 7000], ["LAKEP", 6000], ["BOBEL", 5000], ["PAULA", 4000], ["VISAS", 2500]], "34": [["ARBEY", 8000], ["TUNKA", 8000], ["BELTA", 7000], ["OVNER", 6000], ["RENER", 5000], ["GOSKO", 4000], ["LAVER", 3500], ["OBGAL", 3000], ["AKDEL", 2500]]} },
    'BOYS8A': { from: 'NE', spoken: 'Boyse Eight Alpha', hold: 'BOYSE', pts: [["BOYSE", 10000], ["VALES", 9000], ["ANBEL", 7000], ["BUVIV", 6000], ["NEFER", 5000], ["BELTA", 3000]],
      via: {"09": [["BOYSE", 10000], ["VALES", 9000], ["ANBEL", 8000], ["BUVIV", 8000], ["NEFER", 7000], ["BELTA", 5000], ["OPAVA", 5000], ["UPKAN", 4000], ["GUPUG", 3500]], "34": [["BOYSE", 10000], ["MAXAL", 9000], ["OLTUR", 7000], ["VENVO", 5000], ["GOOLA", 4000], ["BOLTY", 3000], ["AKDEL", 2500]], "16": [["BOYSE", 10000], ["VALES", 9000], ["ANBEL", 7000], ["BUVIV", 6000], ["NEFER", 5000], ["BELTA", 3000]], "27": [["BOYSE", 10000], ["MAXAL", 9000], ["HAYES", 7000], ["DOREN", 4000], ["VISAS", 2500]]} },
    'LIZZ9A': { from: 'NE', spoken: 'Lizzi Nine Alpha', hold: 'LIZZI', pts: [["LIZZI", 10000], ["HORUS", 9000], ["ENSEG", 6000], ["NEFER", 5000], ["BELTA", 3000]],
      via: {"09": [["LIZZI", 10000], ["HORUS", 9000], ["ENSEG", 7000], ["NEFER", 6000], ["BELTA", 5000], ["OPAVA", 5000], ["UPKAN", 4000], ["GUPUG", 3500]], "34": [["LIZZI", 10000], ["IBARU", 9000], ["VEPUD", 7000], ["AKSID", 5000], ["GOOLA", 4000], ["BOLTY", 3000], ["AKDEL", 2500]], "16": [["LIZZI", 10000], ["HORUS", 9000], ["ENSEG", 6000], ["NEFER", 5000], ["BELTA", 3000]], "27": [["LIZZI", 10000], ["ATPER", 9000], ["MAITE", 6000], ["ENDUM", 3000], ["VISAS", 2500]]} },
    'PORT7A': { from: 'S', spoken: 'Ports Seven Alpha', hold: 'MILLA', pts: [["MILLA", 11000], ["EKKAS", 9000], ["PORTS", 7000]],
      via: {"09": [["MILLA", 11000], ["EKKAS", 9000], ["PORTS", 9000], ["KEVEK", 6000], ["MISCH", 5000], ["RIPMO", 4000], ["AVPIX", 4000], ["GUPUG", 3500]], "34": [["MILLA", 11000], ["EKKAS", 9000], ["PORTS", 7000], ["ATOKU", 5000], ["ESLOK", 3000], ["AKDEL", 2500]]} },
    'WARE8A': { from: 'E', spoken: 'Waren Eight Alpha', hold: 'WAREN', pts: [["WAREN", 10000], ["MICHM", 9000], ["MONTY", 8000], ["SANDR", 7000], ["LAGUG", 6000], ["NEFER", 5000], ["BELTA", 3000]],
      via: {"09": [["WAREN", 10000], ["MICHM", 9000], ["MONTY", 8000], ["SANDR", 7000], ["AGTEV", 7000], ["BELTA", 5000], ["OPAVA", 5000], ["UPKAN", 4000], ["GUPUG", 3500]], "34": [["WAREN", 10000], ["MICHM", 7000], ["UPKID", 5000], ["GOOLA", 4000], ["BOLTY", 3000], ["AKDEL", 2500]], "16": [["WAREN", 10000], ["MICHM", 9000], ["MONTY", 8000], ["SANDR", 7000], ["LAGUG", 6000], ["NEFER", 5000], ["BELTA", 3000]], "27": [["WAREN", 10000], ["MICHM", 5000], ["MONTY", 3000], ["VISAS", 2500]]} },
    'WEND1A': { from: 'W', spoken: 'Wendy One Alpha', hold: 'WENDY', pts: [["WENDY", 10000], ["TEENA", 9000], ["KEELA", 7000], ["PASCO", 6500], ["JADEL", 6500], ["KIKEX", 6000], ["NEFER", 5000], ["BELTA", 3000]],
      via: {"09": [["WENDY", 10000], ["NIXEN", 9000], ["TEENA", 6000], ["RIPMO", 4000], ["AVPIX", 4000], ["GUPUG", 3500]], "34": [["WENDY", 10000], ["TEENA", 6000], ["MEMEG", 5000], ["LAVER", 4000], ["OBGAL", 3000], ["AKDEL", 2500]], "16": [["WENDY", 10000], ["TEENA", 9000], ["KEELA", 7000], ["PASCO", 6500], ["JADEL", 6500], ["KIKEX", 6000], ["NEFER", 5000], ["BELTA", 3000]], "27": [["WENDY", 10000], ["TEENA", 9000], ["KEELA", 6000], ["NOMID", 5000], ["ROCEL", 4000], ["VISAS", 2500]]} }
  };

  // ── approaches: ILS on 16 and 27, RNP on 09 and 34 (charts 21-1, 21-3, 22-1, 22-4): initial fix and platform
  // altitude, final approach fix and the altitude on the 3° path there; missed approach on the runway track to 4,000 ft
  const ILS = {
    '16': { loc: 'IMS', freq: '109.70', ifx: 'BELTA', faf: 'OKMEL', ifAlt: 3000, fafAlt: 2240, missedHdg: 160, missed: 4000 },
    '27': { loc: 'IMW', freq: '109.30', ifx: 'VISAS', faf: 'MATKU', ifAlt: 2500, fafAlt: 1660, missedHdg: 263, missed: 4000 },
    '09': { rnp: true, ifx: 'GUPUG', faf: 'MMLWF', ifAlt: 3000, fafAlt: 1800, missedHdg: 83, missed: 4000 },
    '34': { rnp: true, ifx: 'AKDEL', faf: 'BOSGI', ifAlt: 2500, fafAlt: 1650, missedHdg: 340, missed: 4000 }
  };

  // ── SIDs (charts 20-3 to 20-3F, jets only): fixes by runway. Runway 09 has none, and takes the Melbourne Six radar departure.
  const SIDS = {
    ML6: { spoken: 'Melbourne Six', radar: true, top: 5000 },
    DOSEL1: { spoken: 'Dosel One', rnav: true, rwys: ["16", "27", "34"], pts: {"16": ["HORSH", "ALBAK", "CHIMU", "SALLY", "DOSEL"], "27": ["ATNOL", "PARSI", "PEBTO", "PEART", "DOSEL"], "34": ["ROKDL", "SALLY", "DOSEL"]}, top: 5000 },
    NONIX3: { spoken: 'Nonix Three', rnav: true, rwys: ["16", "27", "34"], pts: {"16": ["HORSH", "ALBAK", "CHIMU", "SALLY", "NONIX"], "27": ["ATNOL", "PARSI", "PEBTO", "PEART", "NONIX"], "34": ["ROKDL", "SALLY", "NONIX"]}, top: 5000 },
    MNG3: { spoken: 'Mangalore Three', rnav: true, rwys: ["16", "27", "34"], pts: {"16": ["HORSH", "ALBAK", "CHIMU", "SALLY", "MNG"], "27": ["ATNOL", "PARSI", "PEBTO", "PEART", "MNG"], "34": ["ROKDL", "SALLY", "MNG"]}, top: 5000 },
    CORRS9: { spoken: 'Corrs Nine', rnav: true, rwys: ["16", "27", "34"], pts: {"16": ["YARRA", "CORRS"], "27": ["HOPLA", "DARLY", "STEVO", "CORRS"], "34": ["ROKDL", "POREM", "GEDEN", "CORRS"]}, top: 5000 },
    SUNTI3: { spoken: 'Sunti Three', rnav: true, rwys: ["16", "27", "34"], pts: {"16": ["YARRA", "SUNTI"], "27": ["HOPLA", "DARLY", "SUNTI"], "34": ["ROKDL", "POREM", "GEDEN", "PEBAL", "SUNTI"]}, top: 5000 },
    KEPPA2: { spoken: 'Keppa Two', rnav: true, rwys: ["16", "27", "34"], pts: {"16": ["HORSH", "ALBAK", "ABVOG", "KEPPA"], "27": ["ATNOL", "KEPPA"], "34": ["OKMEL", "KEPPA"]}, top: 5000 },
    NEVIS7: { spoken: 'Nevis Seven', rnav: true, rwys: ["16", "27", "34"], pts: {"16": ["HORSH", "ALBAK", "LILMI", "NEVIS"], "27": ["ATNOL", "NEVIS"], "34": ["OKMEL", "NEVIS"]}, top: 5000 },
    ESDIG4: { spoken: 'Esdig Four', rnav: true, rwys: ["16", "27", "34"], pts: {"16": ["HORSH", "ALBAK", "VIDAR", "MARSH", "ESDIG"], "27": ["HOPLA", "ESDIG"], "34": ["HOPLA", "ESDIG"]}, top: 5000 }
  };
  const TRANS = {};
  // directions: the STAR an arrival flies, where the simulator picks it up, the departure's exit fix and SID by runway
  const by = n => ({ '16': [n], '27': [n], '34': [n] });
  const DIR = {
    N:  { star: 'ARBE7A', entry: 'ARBEY', exit: 'MNG',   route: ['MNG'],   sids: by('MNG3'),   ctr: 'n', name: 'Mildura, Darwin and the north' },
    NE: { star: 'LIZZ9A', entry: 'LIZZI', exit: 'DOSEL', route: ['DOSEL'], sids: by('DOSEL1'), ctr: 'n', name: 'Sydney, Brisbane and the north-east' },
    R:  { star: 'BOYS8A', entry: 'BOYSE', exit: 'DOSEL', route: ['DOSEL'], sids: {},           ctr: 'n', name: 'Albury, Wagga and Canberra turboprops' },
    E:  { star: 'WARE8A', entry: 'WAREN', exit: 'CORRS', route: ['CORRS'], sids: by('CORRS9'), ctr: 'e', name: 'New Zealand, the Pacific and the Americas' },
    S:  { star: 'PORT7A', entry: 'MILLA', exit: 'SUNTI', route: ['SUNTI'], sids: by('SUNTI3'), ctr: 's', name: 'Tasmania' },
    W:  { star: 'WEND1A', entry: 'WENDY', exit: 'NEVIS', route: ['NEVIS'], sids: by('NEVIS7'), ctr: 'w', name: 'Adelaide and Perth' },
    NW: { star: 'WEND1A', entry: 'WENDY', exit: 'KEPPA', route: ['KEPPA'], sids: by('KEPPA2'), ctr: 'w', name: 'Asia and the Middle East' }
  };
  const PLACE_DIR = {
    YSSY: 'NE', YBBN: 'NE', YBCG: 'NE', YBSU: 'NE', YBCS: 'NE', YBTL: 'NE', YBMK: 'NE', YBHM: 'NE', YWLM: 'NE', YPMQ: 'NE', YCFS: 'NE', YBNA: 'NE',
    YSCB: 'R', YSWG: 'R', YMAY: 'R', YMIA: 'N', YPDN: 'N', YBAS: 'N', YAYE: 'N', YPPH: 'W', YPAD: 'W', YMHB: 'S', YMLT: 'S', YDPO: 'S', YWYY: 'S', YKII: 'S',
    NZAA: 'E', NZWN: 'E', NZCH: 'E', NZQN: 'E', NFFN: 'E', KLAX: 'E', KSFO: 'E', KDFW: 'E', PHNL: 'E', SCEL: 'E',
    WSSS: 'NW', VHHH: 'NW', OMDB: 'NW', OTHH: 'NW', OMAA: 'NW', VTBS: 'NW', WMKK: 'NW', RPLL: 'N', WIII: 'NW', WADD: 'NW', RJAA: 'N', RKSI: 'N', ZSPD: 'N', ZGGG: 'NW', RCTP: 'N', VIDP: 'NW', VVTS: 'NW'
  };
  const dirFor = icao => DIR[PLACE_DIR[icao] || 'NE'];

  // ── units and frequencies (charts 20-1P and 20-9). The centre sectors are representative.
  const UNITS = {
    atis: { name: 'Melbourne information', freq: '118.000' }, del: { name: 'Melbourne Delivery', freq: '127.200' },
    gnd: { name: 'Melbourne Ground', freq: '121.700' },
    twr: { name: 'Melbourne Tower', freq: { '1634': '120.500', '0927': '120.500' } },
    app: { name: 'Melbourne Approach', freq: '132.000' }, dep: { name: 'Melbourne Departures', freq: '129.400' }
  };
  const CTR = { n: ['Melbourne Centre', '122.400'], w: ['Melbourne Centre', '125.900'], s: ['Melbourne Centre', '123.750'], e: ['Melbourne Centre', '128.200'] };
  const APREQ = [];
  // transition altitude 10,000 ft (flight levels above), QNH in hectopascals; Victoria keeps AEDT (UTC+11) from October to April
  const TA = 10000, TZ = 'Australia/Melbourne';

  // ── traffic. A representative day, about 25 movements an hour at the busiest. Operators, terminals and routes are the real
  // ones; flight numbers and times are representative, not a published timetable. [operator, flight number, airport, type,
  // arrival times (local), minutes on the ground, days]; the departure is the next number.
  const L = (o, n, ap, t, times, turn, days = '1234567') => ({ o, n, ap, t, times, turn, days });
  const ROUTES = [
    // Qantas and QantasLink (Terminal 1)
    L('QFA', 400, 'YSSY', 'B738', ['07:10', '08:40', '10:10', '12:30', '14:20', '16:40', '18:10', '20:30'], 45), L('QFA', 600, 'YBBN', 'B738', ['08:35', '11:15', '14:05', '17:25', '20:15'], 50),
    L('QFA', 800, 'YSCB', 'B738', ['09:20', '13:50', '18:40'], 40), L('QFA', 700, 'YPPH', 'A333', ['06:30', '14:10'], 80), L('QFA', 660, 'YPAD', 'B738', ['08:05', '12:40', '17:00'], 45),
    L('QFA', 1000, 'YMHB', 'B738', ['10:20', '16:15'], 45), L('QFA', 1100, 'YBCG', 'B738', ['11:50', '18:30'], 50),
    L('QLK', 2000, 'YSCB', 'DH8D', ['07:55', '15:25'], 35), L('QLK', 2100, 'YWYY', 'DH8D', ['09:40', '17:10'], 35), L('QLK', 2200, 'YDPO', 'DH8D', ['10:45', '18:55'], 35), L('QLK', 2300, 'YMIA', 'DH8D', ['08:50', '16:30'], 35),
    // Virgin Australia (Terminal 3), Jetstar and Rex (Terminal 4)
    L('VOZ', 200, 'YSSY', 'B738', ['06:55', '09:00', '11:15', '13:30', '15:50', '18:05', '20:15'], 45), L('VOZ', 300, 'YBBN', 'B738', ['07:15', '09:50', '12:10', '14:35', '17:00', '19:20'], 45),
    L('VOZ', 700, 'YPPH', 'B738', ['10:40', '19:10'], 75), L('VOZ', 800, 'YPAD', 'B738', ['11:45', '17:35'], 50), L('VOZ', 900, 'YBCG', 'B738', ['09:25', '15:05'], 45), L('VOZ', 1000, 'YMLT', 'B738', ['12:40'], 45),
    L('JST', 500, 'YSSY', 'A320', ['06:40', '08:20', '10:30', '12:50', '15:00', '17:20', '19:40'], 40), L('JST', 560, 'YBBN', 'A320', ['07:25', '11:00', '16:05', '21:00'], 45),
    L('JST', 700, 'YMHB', 'A320', ['08:15', '13:10', '18:45'], 40), L('JST', 740, 'YMLT', 'A320', ['09:35', '15:40'], 40), L('JST', 780, 'YBCG', 'A21N', ['10:05', '17:55'], 45), L('JST', 930, 'YPPH', 'A321', ['11:30'], 70),
    L('RXA', 100, 'YSSY', 'B738', ['10:55', '16:50'], 45), L('RXA', 300, 'YKII', 'SF34', ['09:05', '14:45'], 30), L('RXA', 400, 'YMAY', 'SF34', ['07:50', '12:20', '17:45'], 30), L('RXA', 500, 'YSWG', 'SF34', ['11:05', '18:25'], 30), L('RXA', 600, 'YMIA', 'SF34', ['13:35'], 30),
    // international carriers (Terminal 2)
    L('QFA', 30, 'WSSS', 'A333', ['06:45', '19:30'], 100), L('QFA', 40, 'NZAA', 'B738', ['13:15'], 60), L('QFA', 10, 'KLAX', 'B789', ['08:15'], 130), L('JST', 30, 'WADD', 'B788', ['11:20'], 100),
    L('ANZ', 100, 'NZAA', 'A21N', ['07:30', '13:45', '17:25'], 60), L('ANZ', 200, 'NZCH', 'A320', ['15:00'], 55), L('UAE', 400, 'OMDB', 'A388', ['06:20', '17:45'], 125), L('UAE', 410, 'WSSS', 'B77W', ['20:05'], 100),
    L('QTR', 900, 'OTHH', 'B77W', ['06:50', '21:10'], 115), L('SIA', 200, 'WSSS', 'A359', ['07:20', '10:25', '17:15'], 100), L('SIA', 210, 'WSSS', 'B78X', ['14:00'], 90), L('CPA', 100, 'VHHH', 'A359', ['08:00', '12:30'], 110),
    L('MAS', 120, 'WMKK', 'A333', ['09:10', '20:45'], 105), L('THA', 460, 'VTBS', 'A359', ['08:40'], 110), L('CSN', 320, 'ZGGG', 'A359', ['09:55'], 110), L('CES', 730, 'ZSPD', 'B789', ['10:35'], 110),
    L('ETD', 460, 'OMAA', 'B789', ['18:20'], 110), L('UAL', 60, 'KSFO', 'B789', ['09:30'], 130), L('AIC', 308, 'VIDP', 'B788', ['18:00'], 100, '1357'), L('HVN', 780, 'VVTS', 'B789', ['09:20'], 100, '246'),
    L('FJI', 930, 'NFFN', 'B738', ['11:35'], 70)
  ];
  // the first wave (night-stoppers, local off-blocks) and the last arrivals, which stay overnight
  const FIRST = [['QFA', 399, 'YSSY', 'B738', '05:15'], ['VOZ', 199, 'YSSY', 'B738', '05:25'], ['JST', 499, 'YSSY', 'A320', '05:35'], ['QFA', 599, 'YBBN', 'B738', '05:45'], ['VOZ', 299, 'YBBN', 'B738', '05:55'],
    ['JST', 699, 'YMHB', 'A320', '06:00'], ['QFA', 799, 'YSCB', 'B738', '06:05'], ['QLK', 1999, 'YSCB', 'DH8D', '06:10'], ['RXA', 399, 'YMAY', 'SF34', '06:20'], ['JST', 739, 'YMLT', 'A320', '06:25'],
    ['VOZ', 899, 'YBCG', 'B738', '06:35'], ['QFA', 659, 'YPAD', 'B738', '06:40']];
  const LAST = [['QFA', 1399, 'YSSY', 'B738', '21:40'], ['JST', 1199, 'YSSY', 'A320', '21:50'], ['VOZ', 1399, 'YBBN', 'B738', '22:00'], ['QFA', 1499, 'YPPH', 'B738', '22:20']];
  // local times (AEDT, UTC+11) to the engine's UTC "HH:MM"; times before 11:00 local fall on the previous UTC day, so the
  // clock runs on past 24:00 like the other airports' (a 05:00 Melbourne morning is 18:00, 23:00 is 36:00)
  const utc = t => { const m = +t.slice(0, 2)*60 + +t.slice(3) + 13*60; return String(Math.floor(m/60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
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
    arr('QFA441', 'B738', 'YSSY'), dep('JST517', 'A320', 'YSSY'), arr('VOZ249', 'B738', 'YSSY'), dep('QFA647', 'B738', 'YBBN'), arr('UAE413', 'A388', 'OMDB'), dep('ANZ113', 'A21N', 'NZAA'),
    arr('JST713', 'A320', 'YMHB'), dep('QFA851', 'B738', 'YSCB'), arr('SIA221', 'A359', 'WSSS'), dep('VOZ351', 'B738', 'YBBN'), arr('QLK2051', 'DH8D', 'YSCB'), dep('CPA111', 'A359', 'VHHH'),
    arr('JST617', 'A320', 'YSSY'), dep('QFA445', 'B738', 'YSSY'), arr('QTR901', 'B77W', 'OTHH'), dep('VOZ253', 'B738', 'YSSY'), arr('ANZ201', 'A320', 'NZCH'), dep('JST719', 'A320', 'YMLT'),
    arr('RXA401', 'SF34', 'YMAY'), dep('QFA703', 'A333', 'YPPH')
  ];
  const E = (cs, t, k, ap, stand) => ({ cs, t, k, ...(k === 'ARR' ? { o: ap } : { d: ap }), m: 0, ...(stand ? { stand } : {}) });
  const EXERCISES = {
    dep: { name: 'Melbourne 1 · Depart Runway 34', wx: 'n', rwy: '34', depRwy: '34', sched: [E('QFA441', 'B738', 'DEP', 'YSSY', 'C4')] },
    arr: { name: 'Melbourne 2 · ILS 27 and in to Terminal 2', wx: 'w', rwy: '27', depRwy: '27', sched: [E('SIA221', 'A359', 'ARR', 'WSSS')] },
    mix: { name: 'Melbourne 3 · Land 16, depart 27 across it', wx: 's', rwy: '16', depRwy: '27', sched: [E('VOZ253', 'B738', 'ARR', 'YSSY'), E('QFA647', 'B738', 'DEP', 'YBBN', 'B22'), E('UAE413', 'A388', 'ARR', 'OMDB'), E('JST517', 'A320', 'DEP', 'YSSY', 'F15')] }
  };
  const WX_PRESETS = {
    calm:  { name: 'Light south-westerly: land 16, depart 27',             short: 'Preferred',   metar: 'YMML 051751Z 21006KT 9999 FEW040 SCT250 19/11 Q1017' },
    n:     { name: 'Northerly: Runway 34',                                 short: 'Northerly',   metar: 'YMML 051751Z 36018KT 9999 FEW050 28/09 Q1009' },
    w:     { name: 'Westerly: land 27, depart 27',                         short: 'Westerly',    metar: 'YMML 051751Z 27016G24KT 9999 FEW040 SCT120 21/08 Q1012' },
    s:     { name: 'Southerly change: land 16, depart 27',                 short: 'Southerly',   metar: 'YMML 051751Z 20014KT 9999 SCT025 16/10 Q1019' },
    e:     { name: 'Easterly: land 09, depart 16',                         short: 'Easterly',    metar: 'YMML 051751Z 12012KT 9999 FEW035 22/12 Q1018' },
    gale:  { name: 'Hot northerly gale: Runway 34, windshear',             short: 'North gale',  metar: 'YMML 051751Z 35028G42KT 9999 BKN060 37/05 Q1002' },
    ifr:   { name: 'Low cloud and drizzle, ILS 16 near the minima',        short: 'IFR',         metar: 'YMML 051751Z 18009KT 3000 -DZ BR OVC004 13/12 Q1014' },
    storm: { name: 'Summer thunderstorms over the field',                  short: 'Storms',      metar: 'YMML 051951Z 31018G34KT 4000 TSRA BKN030CB OVC060 27/19 Q1005' },
    fog:   { name: 'Winter fog: below the ILS minima',                     short: 'Fog',         metar: 'YMML 051051Z 00000KT 0400 FG VV001 06/06 Q1026' }
  };

  // airline radio telephony and codes seen at Melbourne (merged into the engine's tables)
  const TEL = { QFA: 'Qantas', QLK: 'Eagle', JST: 'Jetstar', VOZ: 'Velocity', RXA: 'Rex', ANZ: 'New Zealand', FJI: 'Fiji', UAE: 'Emirates', QTR: 'Qatari', ETD: 'Etihad',
    SIA: 'Singapore', CPA: 'Cathay', MAS: 'Malaysian', THA: 'Thai', CSN: 'China Southern', CES: 'China Eastern', UAL: 'United', AIC: 'Air India', HVN: 'Vietnam Airlines' };
  const AIRLINE_ICAO = { QF: 'QFA', QF2: 'QLK', JQ: 'JST', VA: 'VOZ', ZL: 'RXA', NZ: 'ANZ', FJ: 'FJI', EK: 'UAE', QR: 'QTR', EY: 'ETD', SQ: 'SIA', CX: 'CPA', MH: 'MAS', TG: 'THA',
    CZ: 'CSN', MU: 'CES', UA: 'UAL', AI: 'AIC', VN: 'HVN' };
  const AIRLINE_TYPE = { QFA: 'B738', QLK: 'DH8D', JST: 'A320', VOZ: 'B738', RXA: 'SF34', ANZ: 'A320', FJI: 'B738', UAE: 'A388', QTR: 'B77W', ETD: 'B789', SIA: 'A359', CPA: 'A359',
    MAS: 'A333', THA: 'A359', CSN: 'A359', CES: 'B789', UAL: 'B789', AIC: 'B788', HVN: 'B789' };
  const TYPES = {
    B738: { name: '737-800',       wake: 'M', vapp: 145, vr: 152, climb: 2200, desc: 2100, cruise: 290, span: 35.8, len: 39.5, shape: 'jet' },
    A320: { name: 'A320',          wake: 'M', vapp: 138, vr: 148, climb: 2200, desc: 2000, cruise: 290, span: 34.1, len: 37.6, shape: 'jet' },
    A321: { name: 'A321',          wake: 'M', vapp: 142, vr: 155, climb: 2100, desc: 2000, cruise: 290, span: 35.8, len: 44.5, shape: 'jet' },
    A21N: { name: 'A321neo',       wake: 'M', vapp: 142, vr: 155, climb: 2100, desc: 2000, cruise: 290, span: 35.8, len: 44.5, shape: 'jet' },
    DH8D: { name: 'Dash 8-400',    wake: 'M', vapp: 120, vr: 120, climb: 2000, desc: 1800, cruise: 260, span: 28.4, len: 32.8, shape: 'prop' },
    SF34: { name: 'Saab 340',      wake: 'M', vapp: 105, vr: 100, climb: 1500, desc: 1500, cruise: 230, span: 21.4, len: 19.7, shape: 'prop' },
    A333: { name: 'A330-300',      wake: 'H', vapp: 140, vr: 152, climb: 1900, desc: 2000, cruise: 300, span: 60.3, len: 63.7, shape: 'jet' },
    A359: { name: 'A350-900',      wake: 'H', vapp: 140, vr: 150, climb: 2100, desc: 2000, cruise: 300, span: 64.8, len: 66.8, shape: 'jet' },
    A388: { name: 'A380',          wake: 'H', vapp: 140, vr: 155, climb: 1600, desc: 1800, cruise: 300, span: 79.8, len: 72.7, shape: 'jet' },
    B77W: { name: '777-300ER',     wake: 'H', vapp: 149, vr: 160, climb: 1800, desc: 2000, cruise: 300, span: 64.8, len: 73.9, shape: 'jet' },
    B788: { name: '787-8',         wake: 'H', vapp: 145, vr: 155, climb: 2100, desc: 2000, cruise: 300, span: 60.1, len: 57.0, shape: 'jet' },
    B789: { name: '787-9',         wake: 'H', vapp: 145, vr: 155, climb: 2100, desc: 2000, cruise: 300, span: 60.1, len: 62.8, shape: 'jet' },
    B78X: { name: '787-10',        wake: 'H', vapp: 147, vr: 157, climb: 2000, desc: 2000, cruise: 300, span: 60.1, len: 68.3, shape: 'jet' }
  };
  const PLACES = {
    'sydney': 'YSSY', 'brisbane': 'YBBN', 'canberra': 'YSCB', 'gold coast': 'YBCG', 'coolangatta': 'YBCG', 'sunshine coast': 'YBSU', 'cairns': 'YBCS', 'townsville': 'YBTL', 'mackay': 'YBMK',
    'hamilton island': 'YBHM', 'newcastle': 'YWLM', 'port macquarie': 'YPMQ', 'coffs harbour': 'YCFS', 'ballina': 'YBNA', 'ballina byron': 'YBNA', 'wagga wagga': 'YSWG', 'albury': 'YMAY',
    'mildura': 'YMIA', 'devonport': 'YDPO', 'burnie': 'YWYY', 'king island': 'YKII', 'adelaide': 'YPAD', 'perth': 'YPPH', 'hobart': 'YMHB', 'launceston': 'YMLT', 'darwin': 'YPDN',
    'alice springs': 'YBAS', 'ayers rock': 'YAYE', 'uluru': 'YAYE', 'auckland': 'NZAA', 'wellington': 'NZWN', 'christchurch': 'NZCH', 'queenstown': 'NZQN', 'nadi': 'NFFN',
    'singapore': 'WSSS', 'hong kong': 'VHHH', 'dubai': 'OMDB', 'doha': 'OTHH', 'abu dhabi': 'OMAA', 'los angeles': 'KLAX', 'san francisco': 'KSFO', 'dallas': 'KDFW',
    'honolulu': 'PHNL', 'bangkok': 'VTBS', 'kuala lumpur': 'WMKK', 'manila': 'RPLL', 'jakarta': 'WIII', 'bali': 'WADD', 'denpasar': 'WADD', 'tokyo': 'RJAA', 'tokyo narita': 'RJAA',
    'seoul': 'RKSI', 'shanghai': 'ZSPD', 'guangzhou': 'ZGGG', 'taipei': 'RCTP', 'delhi': 'VIDP', 'ho chi minh city': 'VVTS', 'santiago': 'SCEL'
  };
  const AIRPORTS = {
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
  // where cruising flights over Melbourne divert to with a sick passenger (medical diversions in emerg.js)
  const ALTERNATES = [['Canberra', 'YSCB', 'LIZZI'], ['Adelaide', 'YPAD', 'WENDY'], ['Launceston', 'YMLT', 'PORTS']];

  return {
    icao: 'YMML', iata: 'MEL', name: 'Melbourne', city: 'Melbourne', country: 'Australia', arp: [-(37 + 40.4/60), 144 + 50.6/60], elev: 434,
    FIX, RWY, STARS, ILS, SIDS, TRANS, DIR, PLACE_DIR, dirFor, UNITS, CTR, APREQ, TA, TZ, ALTERNATES,
    TIMETABLE, LONG_STAY, EXTRA, EXERCISES, WX_PRESETS, TEL, AIRLINE_ICAO, AIRLINE_TYPE, TYPES, PLACES, AIRPORTS,
    data: { metar: 'ymml/metar.txt', flights: 'ymml/flights.json' },
    features: { roadCrossing: false, sra: false, parallelRunways: false, crossings: true, faa: false }
  };
})();
if (typeof module !== 'undefined') module.exports = YMML;
