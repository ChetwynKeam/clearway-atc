// ═════════════════════════ Lisbon Humberto Delgado (LPPT) airport profile ═════════════════════════
// Everything the Clearway engine needs to know that is true only of Lisbon. Sources: AIP Portugal (NAV Portugal, AIRAC 26 NOV 2026): AD 2 LPPT
// (runway, declared distances, frequencies, local rules), the aerodrome, ground movement and parking charts, the RNAV SIDs and STARs with their
// tables (tools/lppt/procedures.py), the ILS charts and the visual approach chart 13-3; ENR 2.1 for the airspace; OpenStreetMap for the
// buildings; avionio.com's boards for the traffic (tools/lppt/make_timetable.py). Positions are lat/lon (WGS84); variation 1°W.
// Lisbon has one runway in use, 02/20, in the city: 17/35 is closed for good and is now taxiways. Arrivals fly a point merge: along an arc 15 NM
// from PESEX (runway 02) or UPKAT (runway 20), the western side at FL080 and the eastern at FL070, until they are sent direct to it. The full
// length of 20 is reached only across the runway, so most take off from U5 and the heavies cross to S4.
// Plain data plus a few small functions; lppt-engine.js turns it into the engine's globals.

const LPPT = (() => {
  const ll = s => { const m = s.match(/^(\d{2,3})(\d{2})(\d{2}(?:\.\d+)?)([NSEW])$/), v = +m[1] + m[2]/60 + m[3]/3600; return /[SW]/.test(m[4]) ? -v : v; };
  const P = (a, b) => [ll(a), ll(b)];
  // ── fixes: from the SIDs' and STARs' tables (procedures.json), and the ILS's
  const FIX = {
    ARNIT: [38.99072, -8.95934], BEVOP: [37.59905, -9.38743], CAKSA: [38.85886, -9.09441], CASLU: [38.54001, -9.80998], COCUN: [39.02653, -9.0686],
    DEKKI: [38.96306, -8.69567], DUZOP: [37.66979, -8.65157], EKLID: [39.14237, -9.26364], EKPER: [38.42295, -9.99994], ELNUB: [39.08235, -10.67104],
    ERNIL: [38.49811, -9.52973], ESEBI: [39.40319, -8.66647], ESUTI: [37.85991, -10.43021], EVPAP: [39.1524, -8.79401], EXFUN: [38.69112, -9.99999],
    EXONA: [38.90441, -8.01667], FADEF: [39.19547, -8.91308], FERFE: [39.0587, -10.00571], FUSSI: [39.21084, -8.90475], GANSU: [38.0, -9.81755],
    IDBID: [39.27822, -8.01667], INBOM: [40.00192, -8.302], INLIB: [38.32662, -9.23624], ITVIT: [38.96152, -8.56222], IXIDA: [39.65513, -8.01667],
    LAZET: [38.92394, -10.67101], LERLI: [39.21503, -9.03601], LIGRA: [38.0, -9.59085], LUVUP: [37.72034, -10.16859], LUXUT: [37.9998, -9.02694],
    MAZUK: [38.59384, -9.55403], MIGFO: [38.34718, -9.36586], NAKOS: [38.0, -9.33449], NATID: [38.88167, -9.54775], NETVO: [38.64004, -9.2114],
    NEVUD: [38.56769, -9.31361], ODLIX: [38.67892, -9.31708], OLBOD: [38.14402, -10.67104], ORTUG: [38.40397, -8.99608], ORVED: [39.38333, -7.65194],
    PESEX: [38.59234, -9.23686], PT701: [38.68212, -9.34002], PT702: [38.84992, -9.19692], PT703: [38.56129, -9.23899], PT704: [38.59814, -9.0839],
    PT705: [38.87498, -8.96998], PT706: [39.10181, -8.64967], PT712: [39.04543, -9.67264], PT713: [38.77388, -9.77365], PT714: [38.68833, -9.76378],
    PT715: [38.48613, -9.65614], PT717: [38.28784, -9.2857], PT718: [38.28006, -9.03094], PT719: [38.34546, -9.46287], PT751: [39.16757, -8.73729],
    PT752: [38.85049, -8.95933], PT753: [39.06159, -8.60926], PT755: [38.42068, -9.18279], PT756: [38.92355, -8.78021], PT757: [38.89515, -8.58483],
    PT758: [38.69781, -8.58461], PT759: [39.0196, -9.08326], PT764: [39.02699, -9.24521], PT805: [38.54733, -8.56474], PT808: [39.68662, -8.3503],
    PT810: [39.75835, -8.51349], PT811: [38.93123, -8.26974], PT812: [39.39816, -8.79616], PT813: [39.10666, -8.23147], PT814: [39.39945, -9.44142],
    PT816: [39.31601, -9.4409], PT818: [39.14241, -9.43981], PT822: [39.58349, -8.52494], PT824: [39.31441, -8.73583], PT826: [39.00099, -9.09312],
    PT828: [38.72371, -9.24126], PT830: [39.31574, -9.08836], PT832: [39.39925, -9.11879], PT833: [38.17878, -9.10259], PT840: [38.36199, -9.11447],
    PT841: [38.49173, -9.54934], PT842: [38.3433, -9.23617], PT843: [38.40513, -9.47578], PT850: [39.05911, -8.74045], PT851: [39.21181, -9.16731],
    PT852: [39.14069, -8.80926], PT853: [39.23171, -9.03591], RELKU: [38.41692, -9.46078], ROMEP: [39.06536, -8.72061], ROTBU: [39.19637, -9.15918], RULOX: [38.9, -10.0],
    TROIA: [38.07325, -8.87915], ULTIT: [38.53228, -9.2049], ULVOT: [37.62432, -9.98982], UNPOT: [38.17934, -10.0], UPKAT: [38.9664, -9.03668],
    UPULO: [39.04377, -7.65196], VATZI: [37.59781, -8.86308], XAMAX: [40.0311, -8.53621], YETSI: [38.32153, -8.89534], ZACRA: [38.34655, -9.10646],
    ZEFFI: [38.36258, -9.35772], ZIFOG: [38.69646, -10.67099],
    TOPVI: P('385507N', '0090345W'), ROKOB: P('385111N', '0090551W'), OKNIB: P('384208N', '0091043W')
  };
  const NAV = {
    LIS: { name: 'Lisboa DVOR/DME', freq: '114.80', p: P('385315.9N', '0090946.1W') },
    ESP: { name: 'Espichel DVOR/DME', freq: '112.50', p: P('382526.9N', '0091108.4W') },
    CAS: { name: 'Cascais DVOR/DME', freq: '114.30', p: P('384453.7N', '0092143.3W') },
    FTM: { name: 'Fátima DVOR/DME', freq: '113.50', p: P('393956.5N', '0082933.5W') }
  };
  // the helicopters' entry and exit points and the visual route along the river (AD 2.22)
  const VRP = { GALINHEIRAS: P('384700N', '0090836W'), RALIS: P('384659N', '0090713W'), ODIVELAS: P('384807N', '0091042W'), BUGIO: P('383932N', '0091751W'), ALGES: P('384131N', '0091348W') };

  // ── the runway (AD 2.12, 2.13): 3,707 m of pavement 45 m wide, both thresholds displaced (LDA 3,617 m on 02, 3,207 m on 20)
  const RWY = { lo: '02', hi: '20', magHdg: { '02': 24, '20': 204 }, var: -1.0, elev: { '02': 330, '20': 347 }, length: 3707, width: 45 };

  // ── STARs: a point merge for each direction, with the arcs flown level: FL080 on the western one and FL070 on the eastern. [fix, ft]
  // (ESEBI 5B, on ATC request only, is left out)
  const W = 8000, E = 7000, arc = (ids, l) => ids.split(' ').map(f => [f, l]);
  const MAZUK = arc('MAZUK ERNIL RELKU ZEFFI PT842 PT840', W), ORTUG = arc('ORTUG ZACRA INLIB MIGFO PT843 PT841', E);
  const EKLID = arc('EKLID ROTBU LERLI FADEF PT852 PT850', W), DEKKI = arc('DEKKI ROMEP EVPAP FUSSI PT853 PT851', E);
  const STARS = {
    '02': {
      ESUTI: { name: 'ESUTI 2A', pts: [['ESUTI', 21000], ['UNPOT'], ['CASLU'], ...MAZUK] },
      INBOM: { name: 'INBOM 3A', pts: [['INBOM', 21000], ['PT808'], ['PT822'], ['PT824'], ['PT826'], ['PT828'], ['ODLIX'], ...MAZUK] },
      LAZET: { name: 'LAZET 3A', pts: [['LAZET', 20000], ['RULOX'], ['NATID'], ...MAZUK] },
      ULVOT: { name: 'ULVOT 1A', pts: [['ULVOT', 20000], ['LIGRA'], ['PT833'], ['YETSI'], ...ORTUG] },
      UPULO: { name: 'UPULO 3A', pts: [['UPULO', 19000], ['EXONA'], ['PT805'], ['YETSI'], ...ORTUG] },
      VATZI: { name: 'VATZI 3A', pts: [['VATZI', 18000], ['LUXUT'], ['PT833'], ['YETSI'], ...ORTUG] },
      XAMAX: { name: 'XAMAX 3A', pts: [['XAMAX', 21000], ['PT810'], ['PT812'], ['NATID'], ...MAZUK] }
    },
    '20': {
      ESUTI: { name: 'ESUTI 2B', pts: [['ESUTI', 21000], ['UNPOT'], ['NATID'], ['PT818'], ...EKLID] },
      INBOM: { name: 'INBOM 5B', pts: [['INBOM', 21000], ['PT808'], ['PT822'], ['PT824'], ['PT830'], ['PT816'], ['PT818'], ...EKLID] },
      LAZET: { name: 'LAZET 4B', pts: [['LAZET', 20000], ['RULOX'], ['NATID'], ['PT818'], ...EKLID] },
      ULVOT: { name: 'ULVOT 1B', pts: [['ULVOT', 20000], ['LIGRA'], ['PT805'], ['ITVIT'], ...DEKKI] },
      UPULO: { name: 'UPULO 4B', pts: [['UPULO', 19000], ['EXONA'], ['PT811'], ['ITVIT'], ...DEKKI] },
      VATZI: { name: 'VATZI 4B', pts: [['VATZI', 18000], ['LUXUT'], ['PT805'], ['ITVIT'], ...DEKKI] },
      XAMAX: { name: 'XAMAX 4B', pts: [['XAMAX', 21000], ['PT810'], ['PT812'], ['PT832'], ['PT814'], ['PT816'], ['PT818'], ...EKLID] }
    }
  };
  // the fix flown to from the arc's far end before the merge point, and the merge point, which is the ILS's intermediate fix as well
  const ARC_END = { '02': { W: 'NEVUD', E: 'ULTIT' }, '20': { W: 'COCUN', E: 'ARNIT' } };
  const MERGE = { '02': 'PESEX', '20': 'UPKAT' };
  const EAST = ['ULVOT', 'UPULO', 'VATZI'];
  // the holds the delays are worked out at (AD 2.22.4), one at the start of each arc: [fix, inbound °M, left?, lowest level used: one above the arc's].
  // ORTUG's is charted from 4,000 ft to FL140, the others' from FL060
  const HOLDS_AIR = { '02': { W: ['MAZUK', 92, true, 9000], E: ['ORTUG', 316, false, 8000] }, '20': { W: ['EKLID', 136, false, 9000], E: ['DEKKI', 272, true, 8000] } };

  // ── ILS (3°), CAT III at both ends: ILI 109.10 on 02 and ILB 109.50 on 20. The intermediate fix 11.3 NM out at 4,000 ft, the final approach
  // point 8.2 NM out at 3,000 ft. Missed approach: straight ahead to FL060
  const ILS = {
    '02': { loc: 'ILI', freq: '109.10', ifx: 'PESEX', faf: 'NETVO', ifAlt: 4000, missed: ['CAKSA'], missAlt: 6000, cat: 'III', mins: { vis: 75, ceil: 0 } },
    '20': { loc: 'ILB', freq: '109.50', ifx: 'UPKAT', faf: 'TOPVI', ifAlt: 4000, missed: ['NETVO'], missAlt: 6000, cat: 'III', mins: { vis: 75, ceil: 0 } }
  };

  // ── SIDs (RNAV 1): straight ahead to CAKSA (02) or NETVO (20), climbing to FL100. Of runway 02's two to the south and west, the one that
  // turns right at PT752 (X) is used; the longer one round by the east (L) is for ATC's use. (The chart of 20 has LUVUP 1S, its table 2S)
  const SIDS = {
    BEVOP: { '02': ['2X', ['CAKSA', 'PT752', 'PT755', 'NAKOS', 'BEVOP']], '20': ['2S', ['NETVO', 'PT703', 'PT717', 'NAKOS', 'BEVOP']] },
    DUZOP: { '02': ['2X', ['CAKSA', 'PT752', 'PT755', 'TROIA', 'DUZOP']], '20': ['2S', ['NETVO', 'PT703', 'PT718', 'TROIA', 'DUZOP']] },
    ELNUB: { '02': ['2N', ['CAKSA', 'PT759', 'PT764', 'PT712', 'FERFE', 'ELNUB']], '20': ['2S', ['NETVO', 'PT701', 'PT713', 'FERFE', 'ELNUB']] },
    IXIDA: { '02': ['2N', ['CAKSA', 'PT751', 'IXIDA']], '20': ['2S', ['NETVO', 'PT701', 'PT702', 'PT751', 'IXIDA']] },
    LUVUP: { '02': ['1X', ['CAKSA', 'PT752', 'PT755', 'GANSU', 'LUVUP']], '20': ['1S', ['NETVO', 'PT703', 'PT719', 'GANSU', 'LUVUP']] },
    OLBOD: { '02': ['2X', ['CAKSA', 'PT752', 'PT755', 'EKPER', 'OLBOD']], '20': ['2S', ['NETVO', 'PT703', 'PT715', 'EKPER', 'OLBOD']] },
    ORVED: { '02': ['2N', ['CAKSA', 'PT753', 'IDBID', 'ORVED']], '20': ['2S', ['NETVO', 'PT704', 'PT705', 'PT706', 'IDBID', 'ORVED']] },
    ZIFOG: { '02': ['2N', ['CAKSA', 'PT759', 'PT764', 'PT712', 'EXFUN', 'ZIFOG']], '20': ['2S', ['NETVO', 'PT701', 'PT714', 'EXFUN', 'ZIFOG']] }
  };
  const SID_TOP = 10000;

  // ── where the traffic goes: the entry point (its STAR) and the level it comes in at, and the SID. Which way each place is worked is assumed
  // from its bearing; the area control sector likewise
  const DIR = {
    N:  { entry: 'XAMAX', alt: 21000, sid: 'IXIDA', ctr: 'n', name: 'Porto, Britain, Ireland, Paris and the Low Countries' },
    NE: { entry: 'INBOM', alt: 21000, sid: 'IXIDA', ctr: 'n', name: 'Germany, Switzerland, Scandinavia and central Europe' },
    E:  { entry: 'UPULO', alt: 19000, sid: 'ORVED', ctr: 'c', name: 'Madrid, Barcelona, Italy, Turkey and the Gulf' },
    S:  { entry: 'VATZI', alt: 18000, sid: 'DUZOP', ctr: 's', name: 'Faro, Seville, Málaga and Morocco' },
    SA: { entry: 'ULVOT', alt: 20000, sid: 'BEVOP', ctr: 's', name: 'the Canaries, Cape Verde and west Africa' },
    SW: { entry: 'ESUTI', alt: 21000, sid: 'LUVUP', ctr: 's', name: 'Madeira and Brazil' },
    W:  { entry: 'LAZET', alt: 20000, sid: 'ZIFOG', ctr: 'c', name: 'the Azores and Florida' },
    NW: { entry: 'LAZET', alt: 22000, sid: 'ELNUB', ctr: 'n', name: 'New York, Boston, Washington and Canada' }
  };
  const PLACE_DIR = {
    LPPR: 'N', EGLL: 'N', EGKK: 'N', EGSS: 'N', EGCC: 'N', EGPH: 'N', EGGD: 'N', EGGW: 'N', EIDW: 'N', LFPO: 'N', LFPG: 'N', LFOB: 'N', EBBR: 'N', EBCI: 'N', EHAM: 'N', EHRD: 'N', LFRS: 'N',
    ELLX: 'NE', EDDF: 'NE', EDDM: 'NE', EDDB: 'NE', EDDL: 'NE', EDDK: 'NE', EDDH: 'NE', EDDS: 'NE', LSGG: 'NE', LSZH: 'NE', LFSB: 'NE', LFBO: 'NE', LEBB: 'NE', LFLL: 'NE', ENGM: 'NE', EKCH: 'NE', ESSA: 'NE', EFHK: 'NE', EVRA: 'NE', EPWA: 'NE', EPKK: 'NE', LKPR: 'NE', LOWW: 'NE', LHBP: 'NE', ZSHC: 'NE', LIMC: 'NE', LIME: 'NE',
    LEMD: 'E', LEBL: 'E', LEVC: 'E', LFML: 'E', LFMN: 'E', LIRF: 'E', LIRA: 'E', LIRN: 'E', LIRQ: 'E', LIPE: 'E', LIPZ: 'E', LMML: 'E', LGAV: 'E', LTFM: 'E', LTAC: 'E', LROP: 'E', LYBE: 'E', LLBG: 'E', OMDB: 'E', OMAA: 'E', OTHH: 'E', DAAG: 'E',
    LPFR: 'S', LPBJ: 'S', LEZL: 'S', LEMG: 'S', GMMN: 'S', GMMX: 'S',
    GCLP: 'SA', GCXO: 'SA', GCTS: 'SA', GVNP: 'SA', GVAC: 'SA', GVSV: 'SA', GOBD: 'SA', GBYD: 'SA', GGOV: 'SA', DGAA: 'SA',
    LPMA: 'SW', LPPS: 'SW', SBGR: 'SW', SBGL: 'SW', SBCF: 'SW', SBBR: 'SW', SBSV: 'SW', SBRF: 'SW', SBFZ: 'SW', SBSG: 'SW', SBBE: 'SW', SBCT: 'SW', SBFL: 'SW', SBSL: 'SW', SBPA: 'SW',
    LPPD: 'W', LPLA: 'W', LPHR: 'W', LPAZ: 'W', KMIA: 'W', KMCO: 'W',
    KEWR: 'NW', KJFK: 'NW', KBOS: 'NW', KIAD: 'NW', KPHL: 'NW', KORD: 'NW', KSFO: 'NW', KLAX: 'NW', CYYZ: 'NW', CYUL: 'NW'
  };
  const dirFor = icao => DIR[PLACE_DIR[icao] || 'E'];

  // ── units (AD 2.18). Lisboa Arrival takes the arrivals at the merge point; one position works the approach here. Lisboa Control's sectors are
  // those of ENR 2.1.3, the lower ones
  const UNITS = {
    atis: { name: 'Lisboa Information', freq: '124.155' }, atisDep: { freq: '121.955' }, del: { name: 'Lisboa Delivery', freq: '118.955' }, gnd: { name: 'Lisboa Ground', freq: '121.755' }, twr: { name: 'Lisboa Tower', freq: '118.105' },
    app: { name: 'Lisboa Approach', freq: '119.105', alt: ['119.555', '120.355'] }, arr: { name: 'Lisboa Arrival', freq: '125.130' }
  };
  const CTR = { n: ['Lisboa Control', '132.305'], c: ['Lisboa Control', '136.030'], s: ['Lisboa Control', '125.550'] };
  const TA = 4000, TZ = 'Europe/Lisbon';
  const ALTERNATES = [['Porto', 'LPPR', 'IXIDA'], ['Faro', 'LPFR', 'DUZOP'], ['Madrid', 'LEMD', 'ORVED']];
  // the control zone (AD 2.17), class C from the ground to 2,000 ft
  const AIRSPACE = [{ name: 'CTR', base: 0, pts: [P('385738N', '0091104W'), P('385817N', '0090538W'), P('385640N', '0090009W'), P('385055N', '0090459W'), P('384849N', '0090056W'), P('384755N', '0090043W'), P('384148N', '0090835W'), P('384043N', '0090829W'), P('383938N', '0091141W'), P('384122N', '0091634W'), P('384636N', '0091827W'), [38.7852, -9.2945], [38.7945, -9.2825], [38.8048, -9.2719], [38.8159, -9.2627], P('384940N', '0091519W')] }];

  // ── traffic: one real day of Lisbon's boards (31 December 2026 and 1 January 2027, tools/lppt/make_timetable.py), times UTC. The boards give
  // no aircraft types: these are each airline's usual ones. [arrival, from, arrival UTC, departure, to, departure UTC, type, days, stand]
  const TIMETABLE = [
    [null, null, null, 'KLM1578', 'EHAM', '05:00', 'B738', '1234567', null],
    ['TAP82', 'SBGR', '05:15', 'TAP430', 'LFPO', '06:35', 'A21N', '1234567', null],
    ['TAP74', 'SBGL', '05:15', 'TAP1541', 'GVNP', '09:00', 'A339', '1234567', null],
    ['TAP202', 'KEWR', '05:25', 'TAP1859', 'LPPD', '06:35', 'A21N', '1234567', null],
    [null, null, null, 'AFR1125', 'LFPG', '05:30', 'BCS3', '1234567', null],
    ['TAP232', 'KIAD', '05:35', 'TAP640', 'EBBR', '07:05', 'A21N', '1234567', null],
    ['TAP224', 'KMIA', '05:45', 'TAP103', 'SBCF', '09:55', 'A339', '1234567', null],
    ['TAP258', 'CYYZ', '05:50', 'TAP57', 'SBBR', '09:55', 'A339', '1234567', null],
    ['TAP1696', 'LPMA', '05:55', 'TAP1334', 'EGLL', '07:05', 'A320', '1234567', null],
    [null, null, null, 'THY1780', 'LTFM', '05:55', 'A333', '1234567', null],
    [null, null, null, 'RYR9655', 'LMML', '05:55', 'B38M', '1234567', null],
    ['TAP1484', 'GOBD', '06:00', 'TAP762', 'ENGM', '07:05', 'A20N', '1234567', null],
    ['TAP1937', 'LPPR', '06:00', 'TAP400', 'LFML', '06:40', 'E195', '1234567', null],
    ['TAP1550', 'GVAC', '06:00', 'TAP752', 'EKCH', '07:05', 'A20N', '1234567', null],
    [null, null, null, 'SWT128', 'LPMA', '06:00', 'AT76', '1234567', null],
    [null, null, null, 'RZO121', 'LPPD', '06:00', 'A20N', '1234567', null],
    [null, null, null, 'RYR88', 'LPMA', '06:05', 'B738', '1234567', null],
    ['TAP1498', 'GBYD', '06:10', 'TAP223', 'KMIA', '10:00', 'A339', '1234567', null],
    ['TAP1544', 'GVNP', '06:15', 'TAP1240', 'LKPR', '07:05', 'A20N', '1234567', null],
    ['TAM8146', 'SBGR', '06:20', 'TAM8147', 'SBGR', '08:50', 'B789', '1234567', null],
    [null, null, null, 'RYR1143', 'EDDB', '06:20', 'B38M', '1234567', null],
    [null, null, null, 'RYR4166', 'LOWW', '06:20', 'B38M', '1234567', null],
    ['TAP1139', 'LEMG', '06:25', 'TAP1102', 'LEZL', '07:15', 'E190', '1234567', null],
    ['TAP104', 'SBCF', '06:30', 'TAP51', 'SBBE', '10:50', 'A339', '1234567', null],
    [null, null, null, 'TAP1920', 'LPPR', '06:30', 'E195', '1234567', null],
    [null, null, null, 'IBE540', 'LEMD', '06:30', 'A320', '1234567', null],
    ['TAP1107', 'LEZL', '06:35', 'TAP1134', 'LEMG', '07:20', 'E190', '1234567', null],
    ['TAP58', 'SBBR', '06:40', 'TAP860', 'LIPZ', '07:15', 'A21N', '1234567', null],
    ['TSC480', 'CYYZ', '06:45', 'TSC481', 'CYYZ', '08:35', 'A21N', '1234567', null],
    [null, null, null, 'TAP470', 'LFLL', '06:45', 'E190', '1234567', null],
    ['AEA1159', 'LEMD', '06:50', 'AEA1152', 'LEMD', '08:00', 'E195', '1234567', null],
    ['ETD99', 'OMAA', '06:55', 'ETD100', 'OMAA', '08:15', 'B789', '1234567', null],
    [null, null, null, 'EJU7667', 'ELLX', '07:00', 'A21N', '1234567', null],
    [null, null, null, 'TAP1270', 'LOWW', '07:05', 'A20N', '1234567', null],
    [null, null, null, 'TAP1010', 'LEMD', '07:10', 'A21N', '1234567', null],
    [null, null, null, 'TAP1030', 'LEBL', '07:10', 'A20N', '1234567', null],
    ['TAP1327', 'EIDW', '07:20', 'TAP570', 'EDDF', '08:15', 'A319', '1234567', null],
    [null, null, null, 'TAP832', 'LIRF', '07:20', 'A320', '1234567', null],
    [null, null, null, 'TAP822', 'LIMC', '07:20', 'A319', '1234567', null],
    [null, null, null, 'TAP530', 'EDDB', '07:20', 'A21N', '1234567', null],
    [null, null, null, 'TAP1685', 'LPMA', '07:25', 'A320', '1234567', null],
    ['AZU8750', 'SBGR', '07:30', 'AZU8751', 'SBGR', '09:30', 'A339', '1234567', null],
    [null, null, null, 'TAP1322', 'EIDW', '07:30', 'A21N', '1234567', null],
    [null, null, null, 'TAP1310', 'EGCC', '07:30', 'A21N', '1234567', null],
    [null, null, null, 'TAP874', 'LIRQ', '07:35', 'E190', '1234567', null],
    [null, null, null, 'TAP940', 'LSGG', '07:35', 'A320', '1234567', null],
    ['IBE529', 'LEMD', '07:40', 'IBE530', 'LEMD', '08:20', 'A320', '1234567', null],
    [null, null, null, 'TAP480', 'LFMN', '07:40', 'E195', '1234567', null],
    [null, null, null, 'TAP552', 'EDDM', '07:40', 'A20N', '1234567', null],
    ['DAL272', 'KJFK', '07:44', 'DAL273', 'KJFK', '10:00', 'B763', '1234567', null],
    ['TAP1041', 'LEBL', '07:45', 'TAP1687', 'LPMA', '08:20', 'A321', '1234567', null],
    ['TAP945', 'LSGG', '07:45', 'TAP1354', 'EGLL', '08:35', 'A321', '1234567', null],
    ['TAP3844', 'LPMA', '07:50', 'TAP930', 'LSZH', '08:45', 'A320', '1234567', null],
    ['TAP1939', 'LPPR', '07:55', 'TAP868', 'LIPE', '08:30', 'E190', '1234567', null],
    ['RYR8196', 'LIRA', '07:55', 'RYR8197', 'LIRA', '08:30', 'B738', '1234567', null],
    ['TAP647', 'EBBR', '07:55', 'TAP1032', 'LEBL', '08:50', 'A20N', '1234567', null],
    [null, null, null, 'TAP490', 'LFBO', '07:55', 'E190', '1234567', null],
    [null, null, null, 'RZO151', 'LPHR', '08:00', 'A21N', '1234567', null],
    ['TAP829', 'LIMC', '08:05', 'TAP1012', 'LEMD', '09:00', 'A20N', '1234567', null],
    ['TAP1023', 'LEMD', '08:05', 'TAP1551', 'GVAC', '09:15', 'A21N', '1234567', null],
    ['UAL64', 'KEWR', '08:10', 'UAL65', 'KEWR', '10:15', 'B789', '1234567', null],
    ['TAP839', 'LIRF', '08:10', 'TAP1557', 'GVSV', '09:15', 'A20N', '1234567', null],
    ['TAP441', 'LFPO', '08:10', 'TAP1823', 'LPLA', '09:15', 'A321', '1234567', null],
    ['TAP575', 'EDDF', '08:15', 'TAP1352', 'EGLL', '09:50', 'A20N', '1234567', null],
    [null, null, null, 'TAP432', 'LFPO', '08:15', 'A20N', '1234567', null],
    ['WMT6219', 'LIRF', '08:25', 'WMT6220', 'LIRF', '09:05', 'A21N', '1234567', null],
    ['EZS1461', 'LSGG', '08:25', 'EZS1462', 'LSGG', '09:00', 'A320', '1234567', null],
    ['TAP557', 'EDDM', '08:30', 'TAP1527', 'DGAA', '10:15', 'A320', '1234567', null],
    ['VLG1142', 'LEBL', '08:30', 'VLG1143', 'LEBL', '09:05', 'A20N', '1234567', null],
    [null, null, null, 'TAP1436', 'GMMN', '08:30', 'E195', '1234567', null],
    [null, null, null, 'TAP1092', 'LEVC', '08:40', 'E195', '1234567', null],
    [null, null, null, 'RZO131', 'LPLA', '08:45', 'A21N', '1234567', null],
    ['DAL124', 'KBOS', '08:49', 'DAL125', 'KBOS', '10:55', 'B763', '1234567', null],
    ['TAP1363', 'EGLL', '08:50', 'TAP3833', 'LPMA', '10:25', 'A319', '1234567', null],
    ['TAP757', 'EKCH', '08:55', 'TAP71', 'SBGL', '10:35', 'A20N', '1234567', null],
    ['TVF7640', 'LFPO', '09:00', 'TVF7641', 'LFPO', '09:40', 'B738', '1234567', null],
    ['AAL258', 'KPHL', '09:05', 'AAL259', 'KPHL', '11:05', 'B772', '1234567', null],
    ['RYR820', 'LIME', '09:10', 'RYR2086', 'LIME', '18:20', 'B738', '1234567', null],
    ['TAP6', 'SBSG', '09:10', 'TAP67', 'SBCT', '11:55', 'A339', '1234567', null],
    ['EZS1271', 'LFSB', '09:15', 'EZS1272', 'LFSB', '09:55', 'A20N', '1234567', null],
    ['TAP675', 'EHAM', '09:15', 'TAP1034', 'LEBL', '10:50', 'A21N', '1234567', null],
    ['ACA810', 'CYYZ', '09:20', null, null, null, 'A333', '1234567', null],
    [null, null, null, 'TAP1452', 'GMMX', '09:25', 'E195', '1234567', null],
    ['TAP1921', 'LPPR', '09:30', 'TAP1454', 'GMMX', '11:55', 'E195', '1234567', null],
    ['TAP36', 'SBFZ', '09:30', 'TAP7', 'SBSG', '12:30', 'A339', '1234567', null],
    [null, null, null, 'TAP1901', 'LPFR', '09:30', 'E195', '1234567', null],
    ['TAP1698', 'LPMA', '09:35', 'TAP1116', 'GCLP', '11:00', 'A319', '1234567', null],
    ['TAP443', 'LFPO', '09:35', 'TAP434', 'LFPO', '11:00', 'A20N', '1234567', null],
    [null, null, null, 'RYR821', 'LIME', '09:35', 'B738', '1234567', null],
    ['RYR479', 'EGPH', '09:40', null, null, null, 'B38M', '1234567', null],
    ['EWG602', 'EDDK', '09:45', 'EWG603', 'EDDK', '10:35', 'A319', '1234567', null],
    ['RYR715', 'EGSS', '09:45', 'RYR714', 'EGSS', '10:30', 'B38M', '1234567', null],
    ['BAW502', 'EGLL', '09:50', 'BAW503', 'EGLL', '10:45', 'A21N', '1234567', null],
    ['TAP1866', 'LPPD', '09:50', 'TAP1126', 'GCXO', '11:05', 'A319', '1234567', null],
    ['TAP216', 'KBOS', '09:55', 'TAP267', 'KMCO', '14:20', 'A339', '1234567', null],
    ['RYR3610', 'EBCI', '10:00', 'RYR1301', 'EBCI', '17:00', 'B38M', '1234567', null],
    ['TAP210', 'KEWR', '10:00', null, null, null, 'A339', '1234567', null],
    [null, null, null, 'TAP1924', 'LPPR', '10:00', 'E195', '1234567', null],
    ['TAP1103', 'LEZL', '10:05', 'TAP1926', 'LPPR', '12:30', 'E190', '1234567', null],
    ['EZY2209', 'EGCC', '10:05', 'EZY2210', 'EGCC', '10:40', 'A320', '1234567', null],
    [null, null, null, 'RYR478', 'EGPH', '10:05', 'B38M', '1234567', null],
    ['AZU8752', 'SBGR', '10:10', null, null, null, 'A339', '1234567', null],
    ['EIN482', 'EIDW', '10:10', 'EIN483', 'EIDW', '10:50', 'A20N', '1234567', null],
    ['RYR89', 'LPMA', '10:10', 'RYR385', 'LPMA', '10:45', 'B738', '1234567', null],
    ['UAL942', 'KIAD', '10:20', 'UAL943', 'KIAD', '12:20', 'B763', '1234567', null],
    [null, null, null, 'RYR3609', 'EBCI', '10:25', 'B738', '1234567', null],
    ['KLM1579', 'EHAM', '10:30', 'KLM1584', 'EHAM', '15:35', 'B738', '1234567', null],
    ['TAP48', 'SBBE', '10:30', null, null, null, 'A339', '1234567', null],
    ['EZY2459', 'EGKK', '10:30', 'EZY2460', 'EGKK', '11:15', 'A319', '1234567', null],
    ['THY1755', 'LTFM', '10:35', 'THY1760', 'LTFM', '16:10', 'B38M', '1234567', null],
    ['TAP268', 'KMCO', '10:35', 'TAP562', 'EDDH', '11:40', 'A21N', '1234567', null],
    ['EZY2867', 'EGGD', '10:40', 'EZY2868', 'EGGD', '11:25', 'A319', '1234567', null],
    ['TAP1011', 'LEMD', '10:45', 'TAP532', 'EDDB', '11:40', 'A21N', '1234567', null],
    ['TAP1135', 'LEMG', '10:45', 'TAP1104', 'LEZL', '12:35', 'E190', '1234567', null],
    ['RYR7138', 'EIDW', '11:00', null, null, null, 'B38M', '1234567', null],
    ['AEE720', 'LGAV', '11:05', 'AEE721', 'LGAV', '12:00', 'A20N', '1234567', null],
    ['TAP1351', 'EGLL', '11:05', 'TAP1689', 'LPMA', '11:40', 'A319', '1234567', null],
    [null, null, null, 'ACA813', 'CYUL', '11:20', 'B789', '1234567', null],
    ['AFR1024', 'LFPG', '11:25', 'AFR1025', 'LFPG', '12:20', 'A321', '1234567', null],
    ['TAP1923', 'LPPR', '11:25', 'TAP870', 'LIPE', '13:00', 'E190', '1234567', null],
    [null, null, null, 'RYR673', 'EIDW', '11:25', 'B738', '1234567', null],
    ['TAP238', 'KSFO', '11:30', 'TAP1336', 'EGLL', '12:15', 'A21N', '1234567', null],
    ['DLH1166', 'EDDF', '11:35', 'DLH1167', 'EDDF', '12:25', 'A20N', '1234567', null],
    ['RAM980', 'GMMN', '11:35', 'RAM981', 'GMMN', '12:35', 'B738', '1234567', null],
    ['TAP28', 'SBSV', '11:35', 'TAP1368', 'EGLL', '12:40', 'A21N', '1234567', null],
    ['SWR2086', 'LSZH', '11:35', 'SWR2087', 'LSZH', '12:35', 'A20N', '1234567', null],
    [null, null, null, 'AEA1150', 'LEMD', '11:35', 'E195', '1234567', null],
    ['TAP110', 'SBFL', '11:45', null, null, null, 'A339', '1234567', null],
    [null, null, null, 'TAP1014', 'LEMD', '11:45', 'A319', '1234567', null],
    [null, null, null, 'TAP834', 'LIRF', '11:45', 'A319', '1234567', null],
    ['RZO120', 'LPPD', '11:50', 'RZO125', 'LPPD', '14:05', 'A20N', '1234567', null],
    ['IBE531', 'LEMD', '11:50', 'IBE532', 'LEMD', '12:30', 'A20N', '1234567', null],
    ['UAE191', 'OMDB', '11:50', 'UAE192', 'OMDB', '13:35', 'B77W', '1234567', null],
    [null, null, null, 'CBJ622', 'ZSHC', '11:50', 'A332', '1234567', null],
    [null, null, null, 'EJU7633', 'LPMA', '11:50', 'A320', '1234567', null],
    ['TAP1031', 'LEBL', '12:00', 'TAP572', 'EDDF', '12:40', 'A20N', '1234567', null],
    ['RYR652', 'EIDW', '12:00', null, null, null, 'B738', '1234567', null],
    ['TAP204', 'KEWR', '12:05', null, null, null, 'A339', '1234567', null],
    ['BAW504', 'EGLL', '12:05', 'BAW505', 'EGLL', '12:55', 'A320', '1234567', null],
    ['TAP1686', 'LPMA', '12:05', 'TAP542', 'EDDL', '12:40', 'A319', '1234567', null],
    ['TAP88', 'SBGR', '12:10', 'TAP764', 'ENGM', '12:45', 'A21N', '1234567', null],
    ['TAP1925', 'LPPR', '12:10', 'TAP692', 'ELLX', '13:05', 'E195', '1234567', null],
    ['TAP1902', 'LPFR', '12:10', 'TAP482', 'LFMN', '13:45', 'E190', '1234567', null],
    ['TCV606', 'GVNP', '12:20', null, null, null, 'B738', '1234567', null],
    ['TAP1013', 'LEMD', '12:30', 'TAP932', 'LSZH', '13:20', 'A320', '1234567', null],
    ['TAP431', 'LFPO', '12:35', 'TAP436', 'LFPO', '13:20', 'A20N', '1234567', null],
    ['SWR2092', 'LSGG', '12:45', 'SWR2093', 'LSGG', '13:35', 'A20N', '1234567', null],
    ['BEL3815', 'EBBR', '12:45', 'BEL3816', 'EBBR', '13:40', 'A20N', '1234567', null],
    ['QTR341', 'OTHH', '12:45', 'QTR342', 'OTHH', '14:15', 'B788', '1234567', null],
    [null, null, null, 'RYR1885', 'EGSS', '12:45', 'B738', '1234567', null],
    ['TAP1688', 'LPMA', '13:00', 'TAP942', 'LSGG', '13:55', 'A321', '1234567', null],
    ['TAP226', 'KMIA', '13:00', 'TAP1036', 'LEBL', '14:20', 'A21N', '1234567', null],
    ['TAP1860', 'LPPD', '13:00', 'TAP3841', 'LPMA', '14:25', 'A20N', '1234567', null],
    [null, null, null, 'TAP826', 'LIMC', '13:00', 'A20N', '1234567', null],
    [null, null, null, 'TAP672', 'EHAM', '13:00', 'A20N', '1234567', null],
    ['TAP1063', 'LEBB', '13:05', 'TAP1928', 'LPPR', '14:00', 'E190', '1234567', null],
    ['EJU5449', 'LIMC', '13:05', 'EJU5450', 'LIMC', '14:15', 'A320', '1234567', null],
    ['EZY7618', 'LFMN', '13:05', null, null, null, 'A319', '1234567', null],
    ['TAP1927', 'LPPR', '13:15', 'TAP402', 'LFML', '14:05', 'E190', '1234567', null],
    [null, null, null, 'RYR9441', 'LEMD', '13:15', 'B738', '1234567', null],
    ['RYR486', 'LFML', '13:25', 'RYR487', 'LFML', '14:00', 'B38M', '1234567', null],
    ['VLG1146', 'LEBL', '13:25', 'VLG1147', 'LEBL', '14:05', 'A20N', '1234567', null],
    ['DLH1778', 'EDDM', '13:30', 'DLH1779', 'EDDM', '14:20', 'A20N', '1234567', null],
    ['SWT131', 'LPMA', '13:30', null, null, null, 'AT76', '1234567', null],
    ['TAP1335', 'EGLL', '13:30', 'TAP1356', 'EGLL', '14:40', 'A21N', '1234567', null],
    ['EZY8515', 'EGKK', '13:35', 'EZY8518', 'EGKK', '19:35', 'A320', '1234567', null],
    ['TAP1033', 'LEBL', '13:35', 'TAP1016', 'LEMD', '14:50', 'A20N', '1234567', null],
    ['TAP941', 'LSGG', '13:40', 'TAP1691', 'LPMA', '15:20', 'A320', '1234567', null],
    ['TAP823', 'LIMC', '13:40', 'TAP1364', 'EGLL', '16:05', 'A319', '1234567', null],
    ['EJU7678', 'LFSB', '13:40', null, null, null, 'A21N', '1234567', null],
    ['TAP641', 'EBBR', '13:45', 'TAP438', 'LFPO', '16:15', 'A320', '1234567', null],
    [null, null, null, 'TAM8149', 'SBGR', '13:50', 'B77W', '1234567', null],
    ['TAP1453', 'GMMX', '14:00', 'TAP492', 'LFBO', '14:40', 'E195', '1234567', null],
    ['TVF7646', 'LFPO', '14:00', 'TVF7647', 'LFPO', '14:40', 'A20N', '1234567', null],
    [null, null, null, 'TCV611', 'GVSV', '14:00', 'B738', '1234567', null],
    ['RYR9840', 'EDDK', '14:10', null, null, null, 'B738', '1234567', null],
    [null, null, null, 'TAP472', 'LFLL', '14:10', 'E195', '1234567', null],
    ['TAP433', 'LFPO', '14:15', 'TAP83', 'SBGR', '16:30', 'A20N', '1234567', null],
    ['TAP1137', 'LEMG', '14:15', 'TAP1905', 'LPFR', '14:50', 'E195', '1234567', null],
    ['NSZ4277', 'ESSA', '14:20', null, null, null, 'B738', '1234567', null],
    ['PGT1741', 'LTAC', '14:25', 'PGT1742', 'LTAC', '15:25', 'A21N', '1234567', null],
    ['TAP861', 'LIPZ', '14:30', 'TAP47', 'SBBE', '16:55', 'A321', '1234567', null],
    ['TAP833', 'LIRF', '14:30', 'TAP35', 'SBFZ', '17:00', 'A320', '1234567', null],
    ['TAP3832', 'LPMA', '14:30', 'TAP1863', 'LPPD', '17:05', 'A320', '1234567', null],
    [null, null, null, 'TAP876', 'LIRQ', '14:30', 'E195', '1234567', null],
    ['BTI2084', 'LSZH', '14:35', null, null, null, 'BCS3', '1234567', null],
    ['KLM1583', 'EHAM', '14:40', null, null, null, 'E295', '1234567', null],
    ['RYR8859', 'LHBP', '14:40', null, null, null, 'B38M', '1234567', null],
    ['BAW506', 'EGLL', '14:55', 'BAW507', 'EGLL', '15:50', 'A20N', '1234567', null],
    [null, null, null, 'TAP1094', 'LEVC', '15:00', 'E190', '1234567', null],
    [null, null, null, 'NOZ4278', 'ESSA', '15:00', 'B738', '1234567', null],
    ['TAP1271', 'LOWW', '15:05', 'TAP29', 'SBSV', '17:10', 'A20N', '1234567', null],
    ['RYR1142', 'EDDB', '15:05', null, null, null, 'B38M', '1234567', null],
    ['AFR1624', 'LFPG', '15:10', 'AFR1625', 'LFPG', '16:10', 'A321', '1234567', null],
    ['THY1759', 'LTFM', '15:10', null, null, null, 'A321', '1234567', null],
    ['BTI675', 'EVRA', '15:10', 'BTI676', 'EVRA', '15:55', 'BCS3', '1234567', null],
    ['TAP1367', 'EGLL', '15:15', 'TAP215', 'KBOS', '17:15', 'A20N', '1234567', null],
    ['RYR789', 'LIPE', '15:15', null, null, null, 'B738', '1234567', null],
    ['AEA1155', 'LEMD', '15:15', 'AEA1156', 'LEMD', '16:05', 'E195', '1234567', null],
    ['TAP1824', 'LPLA', '15:15', 'TAP1038', 'LEBL', '17:25', 'A20N', '1234567', null],
    ['TAP553', 'EDDM', '15:20', 'TAP1020', 'LEMD', '18:00', 'A20N', '1234567', null],
    ['TAP1015', 'LEMD', '15:20', 'TAP674', 'EHAM', '18:10', 'A319', '1234567', null],
    ['TAP1127', 'GCXO', '15:25', 'TAP440', 'LFPO', '18:10', 'A20N', '1234567', null],
    ['EJU7598', 'GVSV', '15:25', null, null, null, 'A20N', '1234567', null],
    ['FIN1739', 'EFHK', '15:25', 'FIN1740', 'EFHK', '16:10', 'A320', '1234567', null],
    ['TAP1929', 'LPPR', '15:30', 'TAP1932', 'LPPR', '17:00', 'E195', '1234567', null],
    ['TAP1105', 'LEZL', '15:30', 'TAP1934', 'LPPR', '18:00', 'E195', '1234567', null],
    ['TAP931', 'LSZH', '15:35', 'TAP1693', 'LPMA', '18:25', 'A319', '1234567', null],
    ['TAP1035', 'LEBL', '15:35', 'TAP574', 'EDDF', '18:25', 'A21N', '1234567', null],
    [null, null, null, 'SWR2085', 'LSZH', '15:35', 'BCS3', '1234567', null],
    ['TAP561', 'EDDH', '15:40', null, null, null, 'A321', '1234567', null],
    ['TAP571', 'EDDF', '15:40', null, null, null, 'A319', '1234567', null],
    [null, null, null, 'RYR790', 'LIPE', '15:40', 'B38M', '1234567', null],
    ['RYR1084', 'LFOB', '15:55', null, null, null, 'B738', '1234567', null],
    [null, null, null, 'RYR1317', 'LIRN', '15:55', 'B738', '1234567', null],
    ['TAM8150', 'SBFZ', '16:00', 'TAM8151', 'SBFZ', '18:35', 'B789', '1234567', null],
    ['WMT3197', 'LROP', '16:00', 'WMT3198', 'LROP', '16:45', 'A21N', '1234567', null],
    [null, null, null, 'TAP1930', 'LPPR', '16:00', 'E190', '1234567', null],
    ['RYR4167', 'LOWW', '16:05', null, null, null, 'B38M', '1234567', null],
    ['EJU7634', 'LPMA', '16:05', null, null, null, 'A20N', '1234567', null],
    ['ANE1143', 'LEMD', '16:05', null, null, null, 'CRJX', '1234567', null],
    ['TAP1690', 'LPMA', '16:15', 'TAP1358', 'EGLL', '18:45', 'A20N', '1234567', null],
    ['TAP1455', 'GMMX', '16:15', null, null, null, 'E190', '1234567', null],
    ['ASL562', 'LYBE', '16:20', 'ASL563', 'LYBE', '17:20', 'A320', '1234567', null],
    [null, null, null, 'RYR1083', 'LFOB', '16:20', 'B38M', '1234567', null],
    ['TAP1205', 'EPWA', '16:25', 'TAP556', 'EDDM', '18:50', 'A320', '1234567', null],
    ['RYR1300', 'EBCI', '16:30', null, null, null, 'B738', '1234567', null],
    ['TAP1852', 'LPAZ', '16:30', 'TAP756', 'EKCH', '18:55', 'A320', '1234567', null],
    ['TAP1359', 'EGLL', '16:30', 'TAP17', 'SBSL', '19:20', 'A21N', '1234567', null],
    ['RYR9440', 'LEMD', '16:40', null, null, null, 'B738', '1234567', null],
    ['VLG1148', 'LEBL', '16:45', 'VLG1149', 'LEBL', '17:30', 'A320', '1234567', null],
    ['SWT129', 'LPMA', '16:45', null, null, null, 'AT76', '1234567', null],
    [null, null, null, 'IBE1144', 'LEMD', '16:45', 'A320', '1234567', null],
    ['WZZ1593', 'EPWA', '16:50', 'WZZ1594', 'EPWA', '17:30', 'A21N', '1234567', null],
    ['RZO124', 'LPPD', '16:50', 'RZO127', 'LPPD', '17:40', 'A20N', '1234567', null],
    ['RYR1882', 'EGSS', '16:50', 'RYR1883', 'EGSS', '17:30', 'B38M', '1234567', null],
    [null, null, null, 'RYR2253', 'EGCC', '16:50', 'B738', '1234567', null],
    ['TRA5241', 'EHRD', '16:55', 'TRA5242', 'EHRD', '17:55', 'A21N', '1234567', null],
    ['RYR1799', 'LFBO', '16:55', null, null, null, 'B38M', '1234567', null],
    ['RAM982', 'GMMN', '16:55', 'RAM983', 'GMMN', '17:55', 'E190', '1234567', null],
    ['TAP1931', 'LPPR', '17:05', null, null, null, 'E190', '1234567', null],
    [null, null, null, 'RYR1791', 'ELLX', '17:05', 'B38M', '1234567', null],
    ['TVF7656', 'LFPO', '17:10', 'TVF7657', 'LFPO', '17:50', 'B738', '1234567', null],
    ['TAP1117', 'GCLP', '17:15', 'TAP442', 'LFPO', '19:30', 'A20N', '1234567', null],
    ['EWG9602', 'EDDL', '17:15', 'EWG9603', 'EDDL', '18:05', 'A319', '1234567', null],
    ['TAP435', 'LFPO', '17:20', 'TAP944', 'LSGG', '19:40', 'A21N', '1234567', null],
    [null, null, null, 'RYR1798', 'LFBO', '17:20', 'B38M', '1234567', null],
    ['TAP1906', 'LPFR', '17:25', null, null, null, 'E190', '1234567', null],
    ['RYR6626', 'LEMG', '17:25', 'RYR3682', 'LEMG', '21:10', 'B38M', '1234567', null],
    ['AFR1194', 'LFPG', '17:30', 'AFR1195', 'LFPG', '18:30', 'A320', '1234567', null],
    ['TAP16', 'SBRF', '17:30', 'TAP1366', 'EGLL', '19:50', 'A21N', '1234567', null],
    ['RYR853', 'LIPZ', '17:35', null, null, null, 'B738', '1234567', null],
    ['BAW510', 'EGLL', '17:45', 'BAW511', 'EGLL', '18:35', 'A320', '1234567', null],
    ['ELY375', 'LLBG', '17:50', 'ELY376', 'LLBG', '19:15', 'B739', '1234567', null],
    [null, null, null, 'RYR6627', 'LEMG', '17:50', 'B38M', '1234567', null],
    ['RYR2087', 'LIME', '17:55', null, null, null, 'B38M', '1234567', null],
    ['TVF7648', 'LFPO', '18:00', 'TVF7649', 'LFPO', '18:40', 'B738', '1234567', null],
    [null, null, null, 'RYR852', 'LIPZ', '18:00', 'B738', '1234567', null],
    ['IBE535', 'LEMD', '18:05', 'IBE536', 'LEMD', '18:45', 'A20N', '1234567', null],
    ['EZY1465', 'LSGG', '18:10', 'EZY1466', 'LSGG', '18:50', 'A320', '1234567', null],
    ['RZO128', 'LPPD', '18:15', null, null, null, 'A20N', '1234567', null],
    ['VLG1152', 'LEBL', '18:20', 'VLG1153', 'LEBL', '19:00', 'A320', '1234567', null],
    ['TAP1017', 'LEMD', '18:25', 'TAP646', 'EBBR', '20:00', 'A321', '1234567', null],
    ['TAP1478', 'GGOV', '18:30', 'TAP3843', 'LPMA', '20:00', 'A20N', '1234567', null],
    ['EJU3875', 'LIMC', '18:30', 'EJU3876', 'LIMC', '19:05', 'A21N', '1234567', null],
    ['TAP1558', 'GVSV', '18:30', 'TAP1499', 'GBYD', '20:40', 'A339', '1234567', null],
    ['TAP1542', 'GVNP', '18:35', 'TAP828', 'LIMC', '20:00', 'A21N', '1234567', null],
    ['EZY8517', 'EGKK', '18:45', 'EZY2462', 'EGKK', '19:55', 'A20N', '1234567', null],
    ['RYR9654', 'LMML', '18:50', null, null, null, 'B38M', '1234567', null],
    ['TAP1337', 'EGLL', '18:50', 'TAP1326', 'EIDW', '20:25', 'A320', '1234567', null],
    [null, null, null, 'EZY7635', 'LPMA', '18:50', 'A20N', '1234567', null],
    ['TAP1095', 'LEVC', '19:00', 'TAP1936', 'LPPR', '21:00', 'E190', '1234567', null],
    ['WZZ2393', 'LHBP', '19:00', 'WZZ2394', 'LHBP', '19:40', 'A21N', '1234567', null],
    ['TAP835', 'LIRF', '19:00', 'TAP838', 'LIRF', '20:30', 'A319', '1234567', null],
    ['TAP1933', 'LPPR', '19:00', 'TAP1138', 'LEMG', '21:00', 'E195', '1234567', null],
    ['UAE193', 'OMDB', '19:00', 'UAE194', 'OMDB', '20:45', 'B77W', '1234567', null],
    ['RZO134', 'LPLA', '19:00', null, null, null, 'A21N', '1234567', null],
    ['RYR3078', 'LEBL', '19:05', null, null, null, 'B38M', '1234567', null],
    ['TRA5953', 'EHAM', '19:05', 'TRA5954', 'EHAM', '19:55', 'A21N', '1234567', null],
    ['TAP437', 'LFPO', '19:10', 'TAP1543', 'GVNP', '20:45', 'A320', '1234567', null],
    ['AEA1157', 'LEMD', '19:15', 'AEA1160', 'LEMD', '20:05', 'B738', '1234567', null],
    ['EZY2461', 'EGKK', '19:15', null, null, null, 'A320', '1234567', null],
    [null, null, null, 'EZY3876', 'LIMC', '19:15', 'A320', '1234567', null],
    ['TAP1361', 'EGLL', '19:20', 'TAP1483', 'GOBD', '20:45', 'A320', '1234567', null],
    ['TAP493', 'LFBO', '19:25', 'TAP1106', 'LEZL', '21:45', 'E195', '1234567', null],
    [null, null, null, 'RYR3079', 'LEBL', '19:30', 'B38M', '1234567', null],
    ['TAP827', 'LIMC', '19:35', 'TAP1040', 'LEBL', '20:50', 'A20N', '1234567', null],
    ['TAP693', 'ELLX', '19:40', null, null, null, 'E195', '1234567', null],
    ['TAP403', 'LFML', '19:40', null, null, null, 'E190', '1234567', null],
    ['TAP563', 'EDDH', '19:45', 'TAP1549', 'GVAC', '20:55', 'A20N', '1234567', null],
    ['TAP543', 'EDDL', '19:45', 'TAP1022', 'LEMD', '21:00', 'A21N', '1234567', null],
    ['TAP473', 'LFLL', '19:55', 'TAP1940', 'LPPR', '22:45', 'E195', '1234567', null],
    ['TAP1692', 'LPMA', '19:55', 'TAP1695', 'LPMA', '21:05', 'A20N', '1234567', null],
    ['TAP573', 'EDDF', '20:00', 'TAP1865', 'LPPD', '22:10', 'A321', '1234567', null],
    ['TAP943', 'LSGG', '20:00', null, null, null, 'A319', '1234567', null],
    ['TAP483', 'LFMN', '20:00', null, null, null, 'E190', '1234567', null],
    ['TAP933', 'LSZH', '20:05', null, null, null, 'A321', '1234567', null],
    ['IBE537', 'LEMD', '20:05', 'IBE538', 'LEMD', '20:45', 'A320', '1234567', null],
    ['TAP673', 'EHAM', '20:15', 'TAP1697', 'LPMA', '23:10', 'A20N', '1234567', null],
    ['TAP533', 'EDDB', '20:15', null, null, null, 'A320', '1234567', null],
    ['TAP871', 'LIPE', '20:20', null, null, null, 'E190', '1234567', null],
    ['VLG1154', 'LEBL', '20:25', 'VLG1155', 'LEBL', '21:05', 'A20N', '1234567', null],
    ['DAH3004', 'DAAG', '20:30', 'DAH3005', 'DAAG', '21:30', 'B738', '1234567', null],
    ['RYR3683', 'LEMG', '20:45', null, null, null, 'B38M', '1234567', null],
    ['TAP1935', 'LPPR', '21:00', null, null, null, 'E190', '1234567', null],
    ['TAP1357', 'EGLL', '21:20', null, null, null, 'A20N', '1234567', null],
    ['TAP877', 'LIRQ', '21:25', null, null, null, 'E195', '1234567', null],
    ['TAP1021', 'LEMD', '21:35', null, null, null, 'A20N', '1234567', null],
    ['EJU7668', 'ELLX', '21:55', null, null, null, 'A320', '1234567', null],
    ['BAW512', 'EGLL', '21:55', null, null, null, 'A20N', '1234567', null],
    ['TAP765', 'ENGM', '22:00', null, null, null, 'A321', '1234567', null],
    ['TAP439', 'LFPO', '22:10', null, null, null, 'A319', '1234567', null],
    ['TAP1039', 'LEBL', '22:10', null, null, null, 'A319', '1234567', null],
    ['AFR1124', 'LFPG', '22:25', null, null, null, 'BCS3', '1234567', null],
    ['TAP1864', 'LPPD', '22:45', null, null, null, 'A320', '1234567', null],
    ['TAP1369', 'EGLL', '22:45', null, null, null, 'A20N', '1234567', null],
    ['RYR1316', 'LIRN', '22:45', null, null, null, 'B738', '1234567', null],
    ['EZY7636', 'LPMA', '23:00', null, null, null, 'A319', '1234567', null],
    ['RYR2252', 'EGCC', '23:05', null, null, null, 'B738', '1234567', null],
    ['KLM1587', 'EHAM', '23:10', null, null, null, 'A21N', '1234567', null],
    [null, null, null, 'TAP75', 'SBGL', '23:20', 'A339', '1234567', null],
    [null, null, null, 'TAP15', 'SBRF', '23:20', 'A339', '1234567', null],
    ['THY1779', 'LTFM', '23:25', null, null, null, 'B38M', '1234567', null],
    ['IBE539', 'LEMD', '23:25', null, null, null, 'A20N', '1234567', null],
    ['RYR1792', 'ELLX', '23:25', null, null, null, 'B738', '1234567', null],
    [null, null, null, 'TAP87', 'SBGR', '23:25', 'A339', '1234567', null],
    ['TAP3842', 'LPMA', '23:45', null, null, null, 'A21N', '1234567', null]
  ];
  const LONG_STAY = [];
  const EXTRA = [
    { cs: 'TAP1023', t: 'A20N', k: 'ARR', o: 'LEMD' }, { cs: 'TAP1906', t: 'E195', k: 'DEP', d: 'LPFR' }, { cs: 'RYR2094', t: 'B738', k: 'ARR', o: 'EGSS' }, { cs: 'TAP1689', t: 'A20N', k: 'DEP', d: 'LPMA' },
    { cs: 'EZY7601', t: 'A320', k: 'ARR', o: 'EGKK' }, { cs: 'VLG8467', t: 'A320', k: 'DEP', d: 'LEBL' }, { cs: 'TAP55', t: 'A339', k: 'ARR', o: 'SBBR' }, { cs: 'TAP371', t: 'A320', k: 'DEP', d: 'EGLL' },
    { cs: 'DLH1166', t: 'A20N', k: 'ARR', o: 'EDDF' }, { cs: 'AFR1625', t: 'BCS3', k: 'DEP', d: 'LFPG' }, { cs: 'TAP1948', t: 'E190', k: 'ARR', o: 'LPPR' }, { cs: 'TRA5952', t: 'A21N', k: 'DEP', d: 'LFPO' }
  ];
  const EXERCISES = {
    dep: { name: 'Lisbon 1 · Delivery, Ground and a SID off runway 02', wx: 'north', rwy: '02', at: '11:00', sched: [{ cs: 'TAP438', t: 'A20N', k: 'DEP', d: 'LFPO', m: 0, stand: '115' }] },
    arr: { name: 'Lisbon 2 · The point merge to the ILS 02', wx: 'north', rwy: '02', at: '11:00', sched: [{ cs: 'TAP1023', t: 'A20N', k: 'ARR', o: 'LEMD', m: 0 }] },
    south: { name: 'Lisbon 3 · Runway 20: U5, or across to S4', wx: 'south', rwy: '20', at: '11:00', sched: [{ cs: 'TAP1906', t: 'E195', k: 'DEP', d: 'LPFR', m: 0, stand: '502' }, { cs: 'TAP103', t: 'A339', k: 'DEP', d: 'SBCF', m: 2, stand: '144' }] },
    nose: { name: 'Lisbon 4 · Out of stand 702 without a push', wx: 'north', rwy: '02', at: '11:00', sched: [{ cs: 'TAP1937', t: 'E195', k: 'DEP', d: 'LPPR', m: 0, stand: '702' }, { cs: 'TAP1948', t: 'E190', k: 'ARR', o: 'LPPR', m: 2 }] },
    fog: { name: 'Lisbon 5 · Fog off the Tagus: CAT III and the CAT II/III holding points', wx: 'fog', rwy: '02', at: '08:00', sched: [{ cs: 'DLH1166', t: 'A20N', k: 'ARR', o: 'EDDF', m: 0 }, { cs: 'TAP1334', t: 'A320', k: 'DEP', d: 'EGLL', m: 0, stand: '124' }] },
    rush: { name: 'Lisbon 6 · The morning rush on one runway', wx: 'north', rwy: '02', at: '07:00', sched: [{ cs: 'TAP82', t: 'A339', k: 'ARR', o: 'SBGR', m: 0 }, { cs: 'RYR2094', t: 'B738', k: 'ARR', o: 'EGSS', m: 3 }, { cs: 'TAP762', t: 'A20N', k: 'DEP', d: 'ENGM', m: 0, stand: '116' }, { cs: 'VLG8467', t: 'A320', k: 'DEP', d: 'LEBL', m: 2, stand: '415' }, { cs: 'AFR1125', t: 'BCS3', k: 'DEP', d: 'LFPG', m: 4, stand: '503' }] }
  };
  const WX_PRESETS = {
    north: { name: 'The nortada, a steady northerly: runway 02',             short: 'Runway 02', metar: 'LPPT 311030Z 35012KT 9999 FEW025 17/09 Q1021' },
    south: { name: 'South-westerly ahead of a front: runway 20',             short: 'Runway 20', metar: 'LPPT 311030Z 21014KT 9999 SCT020 BKN035 16/12 Q1012' },
    fog:   { name: 'Fog off the Tagus: CAT III and low visibility procedures', short: 'Fog',     metar: 'LPPT 310730Z 00000KT 0200 R02/0300N R20/0250N FG VV001 10/10 Q1028' },
    turb:  { name: 'North-westerly over 14 knots: turbulence on final 02',   short: 'Rough',     metar: 'LPPT 311030Z 33018G29KT 9999 FEW022 SCT030 15/07 Q1018' },
    storm: { name: 'Atlantic storm: gale and showers',                       short: 'Storm',     metar: 'LPPT 311030Z 22030G45KT 5000 SHRA SCT010 BKN018CB 14/12 Q0994' },
    low:   { name: 'Rain and low cloud',                                     short: 'Low cloud', metar: 'LPPT 311030Z 19011KT 3000 RA BR BKN005 OVC010 14/14 Q1006' },
    calm:  { name: 'A still, clear evening',                                 short: 'Calm',      metar: 'LPPT 311030Z VRB02KT CAVOK 14/09 Q1026' }
  };

  // airline radio telephony
  const TEL = { TAP: 'Air Portugal', RYR: 'Ryanair', EZY: 'Easy', EJU: 'Alpine', EZS: 'Topswiss', IBE: 'Iberia', VLG: 'Vueling', RZO: 'Air Azores', SWT: 'Swiftair', BAW: 'Speedbird', AFR: 'Airfrans', TVF: 'France Soleil', AEA: 'Europa', KLM: 'KLM', THY: 'Turkish',
    TAM: 'Tam', SWR: 'Swiss', DAL: 'Delta', UAL: 'United', WMT: 'Wizz Air Malta', WZZ: 'Wizz Air', EWG: 'Eurowings', DLH: 'Lufthansa', RAM: 'Royalair Maroc', UAE: 'Emirates', TRA: 'Transavia', AZU: 'Azul', BTI: 'Air Baltic', TSC: 'Air Transat', ETD: 'Etihad', AAL: 'American',
    ACA: 'Air Canada', EIN: 'Shamrock', AEE: 'Aegean', TCV: 'Cabo Verde', BEL: 'Beeline', QTR: 'Qatari', PGT: 'Sunturk', FIN: 'Finnair', ASL: 'Air Serbia', ELY: 'Elal', DAH: 'Air Algerie', CBJ: 'Capital Jet', NSZ: 'Rednose', NOZ: 'Nordic', ANE: 'Air Nostrum' };
  const AIRLINE_ICAO = { TP: 'TAP', FR: 'RYR', U2: 'EZY', EC: 'EJU', DS: 'EZS', IB: 'IBE', VY: 'VLG', S4: 'RZO', WT: 'SWT', BA: 'BAW', AF: 'AFR', TO: 'TVF', UX: 'AEA', KL: 'KLM', TK: 'THY', LA: 'TAM', JJ: 'TAM', LX: 'SWR', DL: 'DAL', UA: 'UAL', W4: 'WMT', W6: 'WZZ', EW: 'EWG', LH: 'DLH',
    AT: 'RAM', EK: 'UAE', HV: 'TRA', AD: 'AZU', BT: 'BTI', TS: 'TSC', EY: 'ETD', AA: 'AAL', AC: 'ACA', EI: 'EIN', A3: 'AEE', VR: 'TCV', SN: 'BEL', QR: 'QTR', PC: 'PGT', AY: 'FIN', JU: 'ASL', LY: 'ELY', AH: 'DAH', JD: 'CBJ', D8: 'NSZ', DY: 'NOZ', YW: 'ANE' };
  const AIRLINE_TYPE = { TAP: 'A20N', RYR: 'B738', EZY: 'A320', EJU: 'A320', EZS: 'A320', IBE: 'A320', VLG: 'A320', RZO: 'A20N', SWT: 'AT76', BAW: 'A320', AFR: 'A320', TVF: 'B738', AEA: 'B738', KLM: 'B738', THY: 'A321', TAM: 'B789', SWR: 'A20N', DAL: 'B763', UAL: 'B789', WMT: 'A21N', WZZ: 'A21N', EWG: 'A319',
    DLH: 'A20N', RAM: 'B738', UAE: 'B77W', TRA: 'A21N', AZU: 'A339', BTI: 'BCS3', TSC: 'A21N', ETD: 'B789', AAL: 'B789', ACA: 'B789', EIN: 'A20N', AEE: 'A20N', TCV: 'B738', BEL: 'A320', QTR: 'B788', PGT: 'A21N', FIN: 'A321', ASL: 'A320', ELY: 'B739', DAH: 'B738', CBJ: 'A332', NSZ: 'B738', NOZ: 'B738', ANE: 'CRJX' };
  // the aprons used, in order. The AIP gives no allocation, so this is assumed: the long-haul wide-bodies at the northern pier (apron 14), TAP and
  // the full-service airlines at the piers and on the aprons west of them, TAP's Embraers on apron 70, and Terminal 2's airlines on the
  // southern aprons they are bussed or walked to
  const LOWCOST = ['RYR', 'EZY', 'EJU', 'EZS', 'WZZ', 'WMT', 'TRA', 'TVF'];
  const APRON_OF = { wide: ['14', '60', '50', '42', '41', '40', '20'], low: ['20', '22', '40', '41', '42'], jet: ['12', '11', '10', '50', '42', '41', '40', '60', '30'], emb: ['70', '50', '41', '40', '42', '30', '60'], prop: ['70', '10', '30', '22'] };
  const aprons = (cs, t) => APRON_OF[t && t.shape === 'prop' ? 'prop' : t && t.span > 45 ? 'wide' : LOWCOST.includes(cs.slice(0, 3)) ? 'low' : t && t.span < 30 ? 'emb' : 'jet'];
  const TYPES = {
    A339: { name: 'A330-900',       wake: 'H', vapp: 140, vr: 150, climb: 2000, desc: 2000, cruise: 300, span: 64.0, len: 63.7, shape: 'jet' },
    A333: { name: 'A330-300',       wake: 'H', vapp: 140, vr: 155, climb: 1900, desc: 2000, cruise: 300, span: 60.3, len: 63.7, shape: 'jet' },
    A332: { name: 'A330-200',       wake: 'H', vapp: 140, vr: 155, climb: 1900, desc: 2000, cruise: 300, span: 60.3, len: 58.8, shape: 'jet' },
    A321: { name: 'A321',           wake: 'M', vapp: 140, vr: 150, climb: 2100, desc: 2000, cruise: 290, span: 34.1, len: 44.5, shape: 'jet' },
    BCS3: { name: 'A220-300',       wake: 'M', vapp: 132, vr: 140, climb: 2600, desc: 2000, cruise: 290, span: 35.1, len: 38.7, shape: 'jet' },
    B38M: { name: '737 MAX 8',      wake: 'M', vapp: 145, vr: 150, climb: 2400, desc: 2100, cruise: 290, span: 35.9, len: 39.5, shape: 'jet' },
    B739: { name: '737-900',        wake: 'M', vapp: 148, vr: 155, climb: 2100, desc: 2100, cruise: 290, span: 35.8, len: 42.1, shape: 'jet' },
    B763: { name: '767-300',        wake: 'H', vapp: 140, vr: 150, climb: 2200, desc: 2000, cruise: 300, span: 47.6, len: 54.9, shape: 'jet' },
    B772: { name: '777-200',        wake: 'H', vapp: 140, vr: 155, climb: 1900, desc: 2000, cruise: 300, span: 60.9, len: 63.7, shape: 'jet' },
    B77W: { name: '777-300ER',      wake: 'H', vapp: 149, vr: 160, climb: 1800, desc: 2000, cruise: 300, span: 64.8, len: 73.9, shape: 'jet' },
    B788: { name: '787-8',          wake: 'H', vapp: 145, vr: 155, climb: 2100, desc: 2000, cruise: 300, span: 60.1, len: 56.7, shape: 'jet' },
    B789: { name: '787-9',          wake: 'H', vapp: 145, vr: 155, climb: 2100, desc: 2000, cruise: 300, span: 60.1, len: 62.8, shape: 'jet' },
    E190: { name: 'Embraer 190',    wake: 'M', vapp: 128, vr: 135, climb: 2500, desc: 2000, cruise: 280, span: 28.7, len: 36.2, shape: 'jet' },
    E195: { name: 'Embraer 195',    wake: 'M', vapp: 130, vr: 138, climb: 2400, desc: 2000, cruise: 280, span: 28.7, len: 38.7, shape: 'jet' },
    E295: { name: 'Embraer 195-E2', wake: 'M', vapp: 127, vr: 138, climb: 2400, desc: 2000, cruise: 280, span: 35.1, len: 41.5, shape: 'jet' },
    CRJX: { name: 'CRJ1000',        wake: 'M', vapp: 137, vr: 142, climb: 2300, desc: 2000, cruise: 280, span: 26.2, len: 39.1, shape: 'jet' }
  };
  const PLACES = {
    'abu dhabi': 'OMAA', 'accra': 'DGAA', 'algiers': 'DAAG', 'amsterdam': 'EHAM', 'ankara': 'LTAC', 'athens': 'LGAV', 'banjul': 'GBYD', 'barcelona': 'LEBL', 'basel': 'LFSB', 'basel/mulhouse': 'LFSB', 'belem': 'SBBE', 'belgrade': 'LYBE', 'belo horizonte': 'SBCF', 'berlin': 'EDDB', 'bilbao': 'LEBB', 'bissau': 'GGOV', 'bologna': 'LIPE',
    'boston': 'KBOS', 'brasilia': 'SBBR', 'bristol': 'EGGD', 'brussels': 'EBBR', 'bucharest': 'LROP', 'budapest': 'LHBP', 'casablanca': 'GMMN', 'cologne/bonn': 'EDDK', 'copenhagen': 'EKCH', 'curitiba': 'SBCT', 'dakar': 'GOBD', 'doha': 'OTHH', 'dubai': 'OMDB', 'dublin': 'EIDW', 'duesseldorf': 'EDDL', 'edinburgh': 'EGPH', 'faro': 'LPFR',
    'florence': 'LIRQ', 'florianopolis': 'SBFL', 'fortaleza': 'SBFZ', 'frankfurt': 'EDDF', 'funchal': 'LPMA', 'madeira': 'LPMA', 'geneva': 'LSGG', 'gran canaria': 'GCLP', 'hamburg': 'EDDH', 'hangzhou': 'ZSHC', 'helsinki': 'EFHK', 'horta': 'LPHR', 'istanbul': 'LTFM', 'krakow': 'EPKK', 'london': 'EGLL', 'luxembourg': 'ELLX', 'lyon': 'LFLL',
    'madrid': 'LEMD', 'malaga': 'LEMG', 'malta': 'LMML', 'manchester': 'EGCC', 'marrakech': 'GMMX', 'marseille': 'LFML', 'miami': 'KMIA', 'milan': 'LIMC', 'montreal': 'CYUL', 'munich': 'EDDM', 'naples': 'LIRN', 'natal': 'SBSG', 'new york': 'KEWR', 'nice': 'LFMN', 'orlando': 'KMCO', 'oslo': 'ENGM', 'paris': 'LFPO', 'philadelphia': 'KPHL',
    'ponta delgada': 'LPPD', 'porto': 'LPPR', 'prague': 'LKPR', 'praia': 'GVNP', 'recife': 'SBRF', 'riga': 'EVRA', 'rio de janeiro': 'SBGL', 'rome': 'LIRF', 'rotterdam': 'EHRD', 'sal': 'GVAC', 'sal island': 'GVAC', 'salvador': 'SBSV', 'san francisco': 'KSFO', 'santa maria island': 'LPAZ', 'sao luis': 'SBSL', 'sao paulo': 'SBGR',
    'sao vicente island': 'GVSV', 'sevilla': 'LEZL', 'seville': 'LEZL', 'stockholm': 'ESSA', 'tel aviv-yafo': 'LLBG', 'tenerife': 'GCXO', 'terceira island': 'LPLA', 'toronto': 'CYYZ', 'toulouse': 'LFBO', 'valencia': 'LEVC', 'venice': 'LIPZ', 'vienna': 'LOWW', 'warsaw': 'EPWA', 'washington': 'KIAD', 'zurich': 'LSZH'
  };
  const AIRPORTS = {
    CYUL: [45.4706, -73.7408, 'Montreal'], CYYZ: [43.6777, -79.6248, 'Toronto'], DAAG: [36.691, 3.2154, 'Algiers'], DGAA: [5.605, -0.167, 'Accra'], EBBR: [50.9014, 4.4844, 'Brussels'],
    EBCI: [50.46, 4.453, 'Brussels Charleroi'], EDDB: [52.3667, 13.5033, 'Berlin'], EDDF: [50.0333, 8.5706, 'Frankfurt'], EDDH: [53.6304, 9.9882, 'Hamburg'],
    EDDK: [50.8659, 7.1427, 'Cologne'], EDDL: [51.2895, 6.7668, 'Düsseldorf'], EDDM: [48.3538, 11.7861, 'Munich'], EFHK: [60.3172, 24.9633, 'Helsinki'], EGCC: [53.3537, -2.275, 'Manchester'],
    EGGD: [51.3827, -2.7191, 'Bristol'], EGKK: [51.1481, -0.1903, 'London Gatwick'], EGLL: [51.47, -0.4543, 'London Heathrow'], EGPH: [55.95, -3.3725, 'Edinburgh'],
    EGSS: [51.885, 0.235, 'London Stansted'], EHAM: [52.3086, 4.7639, 'Amsterdam'], EHRD: [51.9569, 4.4372, 'Rotterdam'], EIDW: [53.4213, -6.2701, 'Dublin'],
    EKCH: [55.6181, 12.6561, 'Copenhagen'], ELLX: [49.6233, 6.2044, 'Luxembourg'], ENGM: [60.1939, 11.1004, 'Oslo'], EPWA: [52.1657, 20.9671, 'Warsaw'], ESSA: [59.6519, 17.9186, 'Stockholm'],
    EVRA: [56.9236, 23.9711, 'Riga'], GBYD: [13.338, -16.6522, 'Banjul'], GCLP: [27.9319, -15.3866, 'Gran Canaria'], GCXO: [28.4827, -16.3415, 'Tenerife North'],
    GGOV: [11.8948, -15.6537, 'Bissau'], GMMN: [33.3675, -7.5899, 'Casablanca'], GMMX: [31.6069, -8.0363, 'Marrakech'], GOBD: [14.67, -17.0733, 'Dakar'], GVAC: [16.7414, -22.9494, 'Sal'],
    GVNP: [14.9245, -23.4935, 'Praia'], GVSV: [16.8332, -25.0553, 'São Vicente'], KBOS: [42.3656, -71.0096, 'Boston'], KEWR: [40.6925, -74.1687, 'Newark'],
    KIAD: [38.9531, -77.4565, 'Washington Dulles'], KJFK: [40.6399, -73.7789, 'New York JFK'], KMCO: [28.4312, -81.3081, 'Orlando'], KMIA: [25.7959, -80.287, 'Miami'],
    KPHL: [39.8729, -75.2437, 'Philadelphia'], KSFO: [37.6213, -122.379, 'San Francisco'], LEBB: [43.3011, -2.9106, 'Bilbao'], LEBL: [41.2971, 2.0785, 'Barcelona'],
    LEMD: [40.4719, -3.5626, 'Madrid'], LEMG: [36.6749, -4.4991, 'Málaga'], LEVC: [39.4893, -0.4816, 'Valencia'], LEZL: [37.418, -5.8931, 'Seville'], LFBO: [43.6291, 1.3638, 'Toulouse'],
    LFLL: [45.7256, 5.0811, 'Lyon'], LFML: [43.4393, 5.2214, 'Marseille'], LFMN: [43.6584, 7.2159, 'Nice'], LFOB: [49.4544, 2.1128, 'Paris Beauvais'], LFPG: [49.0097, 2.5479, 'Paris CDG'],
    LFPO: [48.7233, 2.3794, 'Paris Orly'], LFSB: [47.5896, 7.5299, 'Basel'], LGAV: [37.9364, 23.9445, 'Athens'], LHBP: [47.4298, 19.2611, 'Budapest'],
    LIMC: [45.6306, 8.7281, 'Milan Malpensa'], LIME: [45.6739, 9.7042, 'Milan Bergamo'], LIPE: [44.5354, 11.2887, 'Bologna'], LIPZ: [45.5053, 12.3519, 'Venice'],
    LIRA: [41.7994, 12.5949, 'Rome Ciampino'], LIRF: [41.8003, 12.2389, 'Rome'], LIRN: [40.886, 14.2908, 'Naples'], LIRQ: [43.81, 11.2051, 'Florence'], LKPR: [50.1008, 14.26, 'Prague'],
    LLBG: [32.0114, 34.8867, 'Tel Aviv'], LMML: [35.8575, 14.4775, 'Malta'], LOWW: [48.1103, 16.5697, 'Vienna'], LPAZ: [36.9714, -25.1706, 'Santa Maria'], LPBJ: [38.0789, -7.9324, 'Beja'],
    LPFR: [37.0144, -7.9659, 'Faro'], LPHR: [38.5199, -28.7159, 'Horta'], LPLA: [38.7618, -27.0908, 'Terceira'], LPMA: [32.6979, -16.7745, 'Madeira'],
    LPPD: [37.7412, -25.6979, 'Ponta Delgada'], LPPR: [41.2481, -8.6814, 'Porto'], LPPT: [38.7742, -9.1342, 'Lisbon'], LROP: [44.5711, 26.085, 'Bucharest'], LSGG: [46.2381, 6.109, 'Geneva'],
    LSZH: [47.4647, 8.5492, 'Zurich'], LTAC: [40.1281, 32.9951, 'Ankara'], LTFM: [41.2753, 28.7519, 'Istanbul'], LYBE: [44.8184, 20.3091, 'Belgrade'], OMAA: [24.433, 54.6511, 'Abu Dhabi'],
    OMDB: [25.2532, 55.3657, 'Dubai'], OTHH: [25.2731, 51.6081, 'Doha'], SBBE: [-1.3793, -48.4763, 'Belém'], SBBR: [-15.8692, -47.9208, 'Brasília'],
    SBCF: [-19.6244, -43.9719, 'Belo Horizonte'], SBCT: [-25.5285, -49.1758, 'Curitiba'], SBFL: [-27.6703, -48.5525, 'Florianópolis'], SBFZ: [-3.7763, -38.5326, 'Fortaleza'],
    SBGL: [-22.81, -43.2506, 'Rio de Janeiro'], SBGR: [-23.4356, -46.4731, 'São Paulo'], SBRF: [-8.1265, -34.923, 'Recife'], SBSG: [-5.7681, -35.3761, 'Natal'],
    SBSL: [-2.5854, -44.2341, 'São Luís'], SBSV: [-12.9086, -38.3225, 'Salvador'], ZSHC: [30.229, 120.434, 'Hangzhou']
  };

  return {
    icao: 'LPPT', iata: 'LIS', name: 'Lisbon', city: 'Lisbon', country: 'Portugal', arp: P('384627N', '0090803W'), elev: 355,
    FIX, NAV, VRP, RWY, STARS, ARC_END, MERGE, EAST, HOLDS_AIR, ILS, SIDS, SID_TOP, DIR, PLACE_DIR, dirFor, UNITS, CTR, TA, TZ, ALTERNATES, AIRSPACE,
    TIMETABLE, LONG_STAY, EXTRA, EXERCISES, WX_PRESETS, TEL, AIRLINE_ICAO, AIRLINE_TYPE, aprons, TYPES, PLACES, AIRPORTS,
    data: { metar: 'lppt/metar.txt', flights: 'lppt/flights.json' },
    features: { roadCrossing: false, sra: false, ils: true, rnavSids: true, singleRunway: true, mixedMode: true }
  };
})();
if (typeof module !== 'undefined') module.exports = LPPT;
