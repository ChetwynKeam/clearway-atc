"""Assemble the single-file Clearway simulator from src/ parts, one page per airport (same engine, site and Academy):
LXGB: dist/index.html (GitHub Pages) and dist/gibraltar-atc.html (claude.ai artifact body);
LPMA: dist/lpma/index.html and dist/madeira-atc.html; EGLC: dist/eglc/index.html and dist/london-city-atc.html;
LOWI: dist/lowi/index.html and dist/innsbruck-atc.html; KJFK: dist/kjfk/index.html and dist/new-york-jfk-atc.html;
EGKK: dist/egkk/index.html and dist/london-gatwick-atc.html; LEMD: dist/lemd/index.html and dist/madrid-atc.html;
EGCC: dist/egcc/index.html and dist/manchester-atc.html; EGLL: dist/egll/index.html and dist/london-heathrow-atc.html;
EGGD: dist/eggd/index.html and dist/bristol-atc.html; LSGG: dist/lsgg/index.html and dist/geneva-atc.html; YSSY: dist/yssy/index.html and dist/sydney-atc.html;
EIDW: dist/eidw/index.html and dist/dublin-atc.html; OMDB: dist/omdb/index.html and dist/dubai-atc.html;
EGPH: dist/egph/index.html and dist/edinburgh-atc.html; EHAM: dist/eham/index.html and dist/amsterdam-atc.html;
EGNT: dist/egnt/index.html and dist/newcastle-atc.html; EGPD: dist/egpd/index.html and dist/aberdeen-atc.html; LFMN: dist/lfmn/index.html and dist/nice-atc.html; ENBR: dist/enbr/index.html and dist/bergen-atc.html; LPPT: dist/lppt/index.html and dist/lisbon-atc.html; LSZH: dist/lszh/index.html and dist/zurich-atc.html;
EKCH: dist/ekch/index.html and dist/copenhagen-atc.html; BIKF: dist/bikf/index.html and dist/keflavik-atc.html;
RJTT: dist/rjtt/index.html and dist/haneda-atc.html;
LFPG: dist/lfpg/index.html and dist/paris-cdg-atc.html;
ZBAA: dist/zbaa/index.html and dist/beijing-atc.html;
LTFM: dist/ltfm/index.html and dist/istanbul-atc.html;
YMML: dist/ymml/index.html and dist/melbourne-atc.html;
YBBN: dist/ybbn/index.html and dist/brisbane-atc.html."""
import pathlib
root = pathlib.Path(__file__).parent
src = root/'src'
r = lambda n: (src/n).read_text()
import re, urllib.parse
# favicon: the header logo, as an inline SVG data URI
_logo = re.search(r'<svg class="logo".*?</svg>', r('site.html')).group(0).replace(' class="logo"', '').replace(' aria-hidden="true"', '').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ', 1).replace('"', "'")
fav = 'data:image/svg+xml,' + urllib.parse.quote(_logo, safe=" =:/'.,-")
import json
fonts = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Inter+Tight:wght@600;700;800&family=JetBrains+Mono:wght@400;500&display=swap'
AIRPORTS = {
    'LXGB': dict(title='Clearway ATC Simulator', desc='Clearway: browser-based air traffic control simulation at real airports: Gibraltar (LXGB), Madeira (LPMA), London City (EGLC), Innsbruck (LOWI), New York JFK (KJFK), London Gatwick (EGKK), Madrid-Barajas (LEMD), Manchester (EGCC), London Heathrow (EGLL) and Bristol (EGGD).',
                 geo='geo.json', profile=['airports/lxgb.js', 'airports/lxgb-surface.js'], surface=True, artifact='gibraltar-atc.html', page='index.html'),
    'LPMA': dict(title='Madeira · Clearway ATC Simulator', desc='Clearway: air traffic control at Madeira (LPMA), with the real procedures, wind limits and live traffic.',
                 geo='airports/lpma.geo.json', profile=['airports/lpma.js', 'airports/lpma-surface.js', 'airports/lpma-engine.js'], surface=True, artifact='madeira-atc.html', page='lpma/index.html',
                 data=('LPMA', 'airports/lpma.js')),
    'EGLC': dict(title='London City · Clearway ATC Simulator', desc='Clearway: air traffic control at London City (EGLC), with the 5.5° steep approaches, RNAV SIDs and STARs, and live traffic.',
                 geo='airports/eglc.geo.json', profile=['airports/eglc.js', 'airports/eglc-surface.js', 'airports/eglc-engine.js'], surface=True, site=['airports/eglc-site.js'], artifact='london-city-atc.html', page='eglc/index.html',
                 data=('EGLC', 'airports/eglc.js')),
    'LOWI': dict(title='Innsbruck · Clearway ATC Simulator', desc='Clearway: air traffic control at Innsbruck (LOWI), in an Alpine valley: the LOC/DME East, circling to 08, RNP AR approaches, föhn and live traffic.',
                 geo='airports/lowi.geo.json', profile=['airports/lowi.js', 'airports/lowi-ground.js', 'airports/lowi-surface.js', 'airports/lowi-engine.js'], surface=True, site=['airports/lowi-site.js'], artifact='innsbruck-atc.html', page='lowi/index.html',
                 data=('LOWI', 'airports/lowi.js')),
    'KJFK': dict(title='New York JFK · Clearway ATC Simulator', desc='Clearway: air traffic control at New York JFK (KJFK): four runways, parallel ILS approaches, runway crossings, FAA phraseology and live traffic.',
                 geo='airports/kjfk.geo.json', profile=['airports/kjfk.js', 'airports/kjfk-ground.js', 'airports/kjfk-surface.js', 'airports/kjfk-engine.js'], surface=True, site=['airports/kjfk-site.js'], artifact='new-york-jfk-atc.html', page='kjfk/index.html',
                 data=('KJFK', 'airports/kjfk.js')),
    'YSSY': dict(title='Sydney · Clearway ATC Simulator', desc='Clearway: air traffic control at Sydney Kingsford Smith (YSSY): three runways with parallel ILS approaches, runway crossings, RNAV SIDs and STARs and live traffic.',
                 geo='airports/yssy.geo.json', profile=['airports/yssy.js', 'airports/yssy-ground.js', 'airports/yssy-surface.js', 'airports/yssy-engine.js'], surface=True, site=['airports/yssy-site.js'], artifact='sydney-atc.html', page='yssy/index.html',
                 data=('YSSY', 'airports/yssy.js')),
    'EGKK': dict(title='London Gatwick · Clearway ATC Simulator', desc='Clearway: air traffic control at London Gatwick (EGKK), the busiest single runway in Europe: mixed-mode 08R/26L, RNAV SIDs and STARs, the TIMBA and WILLO holds, ILS approaches and live traffic.',
                 geo='airports/egkk.geo.json', profile=['airports/egkk.js', 'airports/egkk-ground.js', 'airports/egkk-surface.js', 'airports/egkk-engine.js'], surface=True, site=['airports/egkk-site.js'], artifact='london-gatwick-atc.html', page='egkk/index.html',
                 data=('EGKK', 'airports/egkk.js')),
    'LEMD': dict(title='Madrid-Barajas · Clearway ATC Simulator', desc='Clearway: air traffic control at Madrid-Barajas (LEMD): four runways at once, parallel ILS approaches to 32L/32R and 18R/18L, departures off 36L/36R and 14L/14R, RNAV SIDs and STARs, the 18R/36L crossing and live traffic.',
                 geo='airports/lemd.geo.json', profile=['airports/lemd.js', 'airports/lemd-ground.js', 'airports/lemd-surface.js', 'airports/lemd-engine.js'], surface=True, site=['airports/lemd-site.js'], artifact='madrid-atc.html', page='lemd/index.html',
                 data=('LEMD', 'airports/lemd.js')),
    'EGCC': dict(title='Manchester · Clearway ATC Simulator', desc='Clearway: air traffic control at Manchester (EGCC): two parallel runways in segregated mode, landings on 23R or 05R, departures off 23L or 05L across runway 1, the ROSUN, MIRSI and DAYNE holds, ILS and RNP approaches, Scottish Control releases and live traffic.',
                 geo='airports/egcc.geo.json', profile=['airports/egcc.js', 'airports/egcc-ground.js', 'airports/egcc-surface.js', 'airports/egcc-engine.js'], surface=True, site=['airports/egcc-site.js'], artifact='manchester-atc.html', page='egcc/index.html',
                 data=('EGCC', 'airports/egcc.js')),
    'EGLL': dict(title='London Heathrow · Clearway ATC Simulator', desc='Clearway: air traffic control at London Heathrow (EGLL): two parallel runways in segregated mode with the 15:00 runway alternation, the Bovingdon, Lambourne, Biggin and Ockham stacks, CAT III ILS approaches, five terminals and 252 real stands, crossings of the southern runway and a whole day of real traffic.',
                 geo='airports/egll.geo.json', profile=['airports/egll.js', 'airports/egll-ground.js', 'airports/egll-surface.js', 'airports/egll-engine.js'], surface=True, site=['airports/egll-site.js'], artifact='london-heathrow-atc.html', page='egll/index.html',
                 data=('EGLL', 'airports/egll.js')),
    'EIDW': dict(title='Dublin · Clearway ATC Simulator', desc='Clearway: air traffic control at Dublin (EIDW): three runways, the parallel 10R/28L and 10L/28R and the crossing 16/34, point merge RNAV arrivals, RNAV SIDs for jets and turboprops, CAT III ILS approaches, 191 stands at four piers and the real day of Dublin traffic.',
                 geo='airports/eidw.geo.json', profile=['airports/eidw.js', 'airports/eidw-ground.js', 'airports/eidw-surface.js', 'airports/eidw-engine.js'], surface=True, site=['airports/eidw-site.js'], artifact='dublin-atc.html', page='eidw/index.html',
                 data=('EIDW', 'airports/eidw.js')),
    'OMDB': dict(title='Dubai · Clearway ATC Simulator', desc='Clearway: air traffic control at Dubai International (OMDB): two staggered parallel runways, 12L/30R and 12R/30L, landing on one and departing from the other, RNAV STARs with long downwind legs, RNAV SIDs, CAT III ILS approaches, 225 stands at Terminals 1, 2 and 3, every stop bar of the follow-the-greens system and a full day of Emirates and flydubai traffic.',
                 geo='airports/omdb.geo.json', profile=['airports/omdb.js', 'airports/omdb-ground.js', 'airports/omdb-surface.js', 'airports/omdb-engine.js'], surface=True, site=['airports/omdb-site.js'], artifact='dubai-atc.html', page='omdb/index.html',
                 data=('OMDB', 'airports/omdb.js')),
    'EGPH': dict(title='Edinburgh · Clearway ATC Simulator', desc='Clearway: air traffic control at Edinburgh (EGPH), Scotland\'s busiest airport: one runway, 06/24, with a parallel taxiway, the TARTN and STIRA holds, conventional SIDs over the Forth and the Pentlands, CAT III ILS approaches, 81 stands and a real day of Edinburgh traffic.',
                 geo='airports/egph.geo.json', profile=['airports/egph.js', 'airports/egph-ground.js', 'airports/egph-surface.js', 'airports/egph-engine.js'], surface=True, site=['airports/egph-site.js'], artifact='edinburgh-atc.html', page='egph/index.html',
                 data=('EGPH', 'airports/egph.js')),
    'EHAM': dict(title='Amsterdam Schiphol · Clearway ATC Simulator', desc='Clearway: air traffic control at Amsterdam Schiphol (EHAM): six runways including the Polderbaan, the preferential runway system, SIDs and STARs from the Dutch AIP, CAT III ILS approaches, the piers and aprons with their real stands and a real day of Schiphol traffic.',
                 geo='airports/eham.geo.json', profile=['airports/eham.js', 'airports/eham-ground.js', 'airports/eham-surface.js', 'airports/eham-engine.js'], surface=True, site=['airports/eham-site.js'], artifact='amsterdam-atc.html', page='eham/index.html',
                 data=('EHAM', 'airports/eham.js')),
    'EGAA': dict(title='Belfast · Clearway ATC Simulator', desc='Clearway: air traffic control at Belfast International (EGAA) and Belfast City (EGAC) together: two airfields and three runways under one approach, radar vectors over Belfast Lough, ILS and RNP approaches and real traffic.',
                 geo='airports/egaa.geo.json', profile=['airports/egaa.js', 'airports/egaa-ground.js', 'airports/egaa-surface.js', 'airports/egaa-engine.js'], surface=True, site=['airports/egaa-site.js'], artifact='belfast-atc.html', page='egaa/index.html',
                 data=('EGAA', 'airports/egaa.js')),
    'EGGD': dict(title='Bristol · Clearway ATC Simulator', desc='Clearway: air traffic control at Bristol (EGGD), on Broadfield Down: one runway, 09/27, with a parallel taxiway, the BRI hold over the field, conventional SIDs, ILS approaches and live traffic.',
                 geo='airports/eggd.geo.json', profile=['airports/eggd.js', 'airports/eggd-ground.js', 'airports/eggd-surface.js', 'airports/eggd-engine.js'], surface=True, site=['airports/eggd-site.js'], artifact='bristol-atc.html', page='eggd/index.html',
                 data=('EGGD', 'airports/eggd.js')),
    'LSGG': dict(title='Geneva · Clearway ATC Simulator', desc='Clearway: air traffic control at Geneva (LSGG), between the Jura and the Alps: one runway, 04/22, three round satellites with taxi-in, taxi-out stands and apron buses, RNAV SIDs, ILS approaches and live traffic.',
                 geo='airports/lsgg.geo.json', profile=['airports/lsgg.js', 'airports/lsgg-ground.js', 'airports/lsgg-surface.js', 'airports/lsgg-engine.js'], surface=True, site=['airports/lsgg-site.js'], artifact='geneva-atc.html', page='lsgg/index.html',
                 data=('LSGG', 'airports/lsgg.js')),
    'EGNT': dict(title='Newcastle · Clearway ATC Simulator', desc='Clearway: air traffic control at Newcastle (EGNT): one runway, 07/25, with taxiway Delta the length of it, GIRLI SIDs and omni-directional departures, the POL and RIMTO STARs to the ETSES hold, ILS and RNP approaches, every stand and holding point off the AIP charts and a real day of Jet2, easyJet, Ryanair and KLM traffic.',
                 geo='airports/egnt.geo.json', profile=['airports/egnt.js', 'airports/egnt-ground.js', 'airports/egnt-surface.js', 'airports/egnt-engine.js'], surface=True, site=['airports/egnt-site.js'], artifact='newcastle-atc.html', page='egnt/index.html',
                 data=('EGNT', 'airports/egnt.js')),
    'LSZH': dict(title='Zurich · Clearway ATC Simulator', desc='Clearway: air traffic control at Zurich (LSZH): three runways, 14/32, 16/34 and the crossing 10/28, the north, east and south concepts and the German ordinance, RNAV STARs to GIPOL, AMIKI and RILAX, the DEGES, GERSA and VEBIT SIDs, Docks A, B and E with their real stands and a real day of Swiss hub traffic.',
                 geo='airports/lszh.geo.json', profile=['airports/lszh.js', 'airports/lszh-ground.js', 'airports/lszh-surface.js', 'airports/lszh-engine.js'], surface=True, site=['airports/lszh-site.js'], artifact='zurich-atc.html', page='lszh/index.html',
                 data=('LSZH', 'airports/lszh.js')),
    'EKCH': dict(title='Copenhagen · Clearway ATC Simulator', desc='Clearway: air traffic control at Copenhagen Kastrup (EKCH): the staggered parallels 04L/22R and 04R/22L and the crossing 12/30, the preferential runway system with dependent parallel approaches in SAS\'s banks, the ERNOV, MONAK, TESPI, TUDLO and TIDVU arrivals, twelve SID exits off every runway, Piers A to F with their real stands and a real day of SAS hub traffic.',
                 geo='airports/ekch.geo.json', profile=['airports/ekch.js', 'airports/ekch-ground.js', 'airports/ekch-surface.js', 'airports/ekch-engine.js'], surface=True, site=['airports/ekch-site.js'], artifact='copenhagen-atc.html', page='ekch/index.html',
                 data=('EKCH', 'airports/ekch.js')),
    'KATL': dict(title='Atlanta · Clearway ATC Simulator', desc='Clearway: air traffic control at Atlanta Hartsfield-Jackson (KATL): five runways in two close parallel pairs, the WHINZ, SINCA, ROME and LAGRANGE arrivals, parallel ILS approaches, runway crossings, FAA phraseology and Delta banks.',
                 geo='airports/katl.geo.json', profile=['airports/katl.js', 'airports/katl-ground.js', 'airports/katl-surface.js', 'airports/katl-engine.js'], surface=True, site=['airports/katl-site.js'], artifact='atlanta-atc.html', page='katl/index.html',
                 data=('KATL', 'airports/katl.js')),
    'RJTT': dict(title='Tokyo Haneda · Clearway ATC Simulator', desc='Clearway: air traffic control at Tokyo Haneda (RJTT): four runways, the north wind, south wind and afternoon city approach flows, RNAV STARs and SIDs from the AIP Japan charts, ILS, LDA and RNP approaches, three terminals with their real spots and a real day of Haneda traffic.',
                 geo='airports/rjtt.geo.json', profile=['airports/rjtt.js', 'airports/rjtt-ground.js', 'airports/rjtt-surface.js', 'airports/rjtt-engine.js'], surface=True, site=['airports/rjtt-site.js'], artifact='haneda-atc.html', page='rjtt/index.html',
                 data=('RJTT', 'airports/rjtt.js')),
    'LFPG': dict(title='Paris CDG · Clearway ATC Simulator', desc='Clearway: air traffic control at Paris Charles de Gaulle (LFPG): two pairs of parallel runways with independent parallel approaches, the west and east flows, the STARs to BANOX, OKIPA, MOPAR and LORNI, twelve RNAV SID families, Terminals 1, 2 and 3 with their real stands, runway crossings and a real day of Air France hub traffic.',
                 geo='airports/lfpg.geo.json', profile=['airports/lfpg.js', 'airports/lfpg-ground.js', 'airports/lfpg-surface.js', 'airports/lfpg-engine.js'], surface=True, site=['airports/lfpg-site.js'], artifact='paris-cdg-atc.html', page='lfpg/index.html',
                 data=('LFPG', 'airports/lfpg.js')),
    'YBBN': dict(title='Brisbane · Clearway ATC Simulator', desc='Clearway: air traffic control at Brisbane (YBBN): two parallel runways landing and departing at once, ILS approaches, RNAV SIDs and STARs, 149 bays and live traffic.',
                 geo='airports/ybbn.geo.json', profile=['airports/ybbn.js', 'airports/ybbn-ground.js', 'airports/ybbn-surface.js', 'airports/ybbn-engine.js'], surface=True, site=['airports/ybbn-site.js'], artifact='brisbane-atc.html', page='ybbn/index.html',
                 data=('YBBN', 'airports/ybbn.js')),
    'YMML': dict(title='Melbourne · Clearway ATC Simulator', desc='Clearway: air traffic control at Melbourne Tullamarine (YMML): two crossing runways with arrivals on one and departures on the other, ILS and RNP approaches, RNAV SIDs and STARs, 120 bays and live traffic.',
                 geo='airports/ymml.geo.json', profile=['airports/ymml.js', 'airports/ymml-ground.js', 'airports/ymml-surface.js', 'airports/ymml-engine.js'], surface=True, site=['airports/ymml-site.js'], artifact='melbourne-atc.html', page='ymml/index.html',
                 data=('YMML', 'airports/ymml.js')),
    'ZBAA': dict(title='Beijing Capital · Clearway ATC Simulator', desc='Clearway: air traffic control at Beijing Capital (ZBAA): three parallel runways with independent ILS approaches, the north and south flows, the RNAV STARs and SIDs, Terminals 2 and 3, 348 stands and a real day of Air China hub traffic.',
                 geo='airports/zbaa.geo.json', profile=['airports/zbaa.js', 'airports/zbaa-ground.js', 'airports/zbaa-surface.js', 'airports/zbaa-engine.js'], surface=True, site=['airports/zbaa-site.js'], artifact='beijing-atc.html', page='zbaa/index.html',
                 data=('ZBAA', 'airports/zbaa.js')),
    'LTFM': dict(title='Istanbul · Clearway ATC Simulator', desc='Clearway: air traffic control at Istanbul Airport (LTFM): six runways, three arrival and three departure streams at once, the north and south flows, the RNAV STARs, ILS approaches and SIDs, 436 stands and a real day of Turkish Airlines hub traffic.',
                 geo='airports/ltfm.geo.json', profile=['airports/ltfm.js', 'airports/ltfm-ground.js', 'airports/ltfm-surface.js', 'airports/ltfm-engine.js'], surface=True, site=['airports/ltfm-site.js'], artifact='istanbul-atc.html', page='ltfm/index.html',
                 data=('LTFM', 'airports/ltfm.js')),
    'BIKF': dict(title='Keflavik · Clearway ATC Simulator', desc='Clearway: air traffic control at Keflavik (BIKF), Iceland: two crossing runways, 01/19 and 10/28, one in use at a time, the RNAV STARs from DEVUD, NASBU, ASRUN, BASLU, BIRNA, ELDIS, GIRUG and INGAN to the ILS, the LUTER, OSKUM, PIXUM, RIMUM, DELES, RALOV and SORIR SIDs, the terminal, west and east aprons with their real stands, winter weather with de-icing at the stand and a real day of Icelandair, Wizz and transatlantic traffic.',
                 geo='airports/bikf.geo.json', profile=['airports/bikf.js', 'airports/bikf-ground.js', 'airports/bikf-wx.js', 'airports/bikf-surface.js', 'airports/bikf-engine.js'], surface=True, site=['airports/bikf-site.js'], artifact='keflavik-atc.html', page='bikf/index.html',
                 data=('BIKF', 'airports/bikf.js')),
    'EGPD': dict(title='Aberdeen · Clearway ATC Simulator', desc='Clearway: air traffic control at Aberdeen (EGPD), the North Sea\'s helicopter gateway: runway 16/34 with three helicopter runways crossing and beside it, offshore flights on the real HMRI routes with their own radar position, a helicopter desk, ILS approaches and live traffic.',
                 geo='airports/egpd.geo.json', profile=['airports/egpd.js', 'airports/egpd-ground.js', 'airports/egpd-surface.js', 'airports/egpd-engine.js'], surface=True, site=['airports/egpd-site.js'], fx=['heli.js'], artifact='aberdeen-atc.html', page='egpd/index.html',
                 data=('EGPD', 'airports/egpd.js')),
    'ENBR': dict(title='Bergen · Clearway ATC Simulator', desc='Clearway: air traffic control at Bergen Flesland (ENBR), on the west coast of Norway: one runway, 17/35, point merge arrivals over the islands, RNAV SIDs, and the offshore helicopters for Troll, Oseberg and Gullfaks, landing and taking off on marked spots of the taxiway beside the runway.',
                 geo='airports/enbr.geo.json', profile=['airports/enbr.js', 'airports/enbr-ground.js', 'airports/enbr-surface.js', 'airports/enbr-engine.js'], surface=True, fx=['heli.js'], site=['airports/enbr-site.js'], artifact='bergen-atc.html', page='enbr/index.html',
                 data=('ENBR', 'airports/enbr.js')),
    'LPPT': dict(title='Lisbon · Clearway ATC Simulator', desc='Clearway: air traffic control at Lisbon Humberto Delgado (LPPT), in the middle of the city: one runway, 02/20, point merge arrivals over the Atlantic and the Tagus, RNAV SIDs, CAT III ILS approaches, heavies crossing the runway to its full length, 83 real stands and a real day of TAP\'s hub traffic.',
                 geo='airports/lppt.geo.json', profile=['airports/lppt.js', 'airports/lppt-ground.js', 'airports/lppt-surface.js', 'airports/lppt-engine.js'], surface=True, site=['airports/lppt-site.js'], artifact='lisbon-atc.html', page='lppt/index.html',
                 data=('LPPT', 'airports/lppt.js')),
    'LFMN': dict(title='Nice · Clearway ATC Simulator', desc='Clearway: air traffic control at Nice Côte d\'Azur (LFMN), on its platform in the sea: parallel runways 04/22 with arrivals on the inner one and departures crossing to the outer, visual circuits round the Cap d\'Antibes and the Cap Ferrat, the ILS and a curved RNP approach, and the heliport with two landing pads and the seven-minute Monaco shuttle.',
                 geo='airports/lfmn.geo.json', profile=['airports/lfmn.js', 'airports/lfmn-ground.js', 'airports/lfmn-surface.js', 'airports/lfmn-engine.js'], surface=True, site=['airports/lfmn-site.js'], fx=['heli.js'], artifact='nice-atc.html', page='lfmn/index.html',
                 data=('LFMN', 'airports/lfmn.js')),
}
# One website: the airport whose page is index.html hosts every page of the site (home, airports, every briefing, the
# whole Academy, Career). The other airports' pages only run their simulator (#sim, #ex/<key>, #wx/<preset>, #live)
# and send everything else to the host. The host includes their pure-data profiles (data=(global, file)) for
# scenario cards and names; their maps are drawn by their own page in a hidden helper frame (#embed).
HOST = next(k for k, v in AIRPORTS.items() if v['page'] == 'index.html')
# where each airport's page lives, relative to this page (Pages site) or absolute (the claude.ai artifact, a single file)
SITE_URL = 'https://www.clearway-atc.co.uk/'
def links(icao, absolute):
    if absolute: return {k: SITE_URL + ('' if v['page'] == 'index.html' else v['page'].rsplit('/', 1)[0] + '/') for k, v in AIRPORTS.items()}
    up = '../' * AIRPORTS[icao]['page'].count('/')
    return {k: (up or './') if v['page'] == 'index.html' else up + v['page'].rsplit('/', 1)[0] + '/' for k, v in AIRPORTS.items()}
# search and social sharing: canonical address, Open Graph / Twitter card, structured data
def seo(icao, A):
    url = SITE_URL + ('' if A['page'] == 'index.html' else A['page'].rsplit('/', 1)[0] + '/')
    ld = {'@context': 'https://schema.org', '@type': 'VideoGame', 'name': 'Clearway ATC Simulator', 'url': SITE_URL, 'description': A['desc'],
          'applicationCategory': 'GameApplication', 'gamePlatform': 'Web browser', 'operatingSystem': 'Any', 'genre': ['Simulation'],
          'image': SITE_URL + 'og.png'}
    t = A['title']
    tags = [f'<link rel="canonical" href="{url}">', '<meta name="theme-color" content="#0b2a4a">',
            '<meta property="og:type" content="website">', '<meta property="og:site_name" content="Clearway">', f'<meta property="og:title" content="{t}">',
            f'<meta property="og:description" content="{A["desc"]}">', f'<meta property="og:url" content="{url}">', f'<meta property="og:image" content="{SITE_URL}og.png">',
            '<meta property="og:image:width" content="1200">', '<meta property="og:image:height" content="630">', '<meta name="twitter:card" content="summary_large_image">',
            f'<meta name="twitter:title" content="{t}">', f'<meta name="twitter:description" content="{A["desc"]}">', f'<meta name="twitter:image" content="{SITE_URL}og.png">']
    if A['page'] == 'index.html': tags.append('<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False) + '</script>')
    return '\n'.join(tags)
# installable app (Chrome "Install Clearway", Android "Add to home screen"): one app for the whole site, opening at the
# home page, with a shortcut to every airport's simulator. Icons come from tools/app_icons.py; src/sw.js is the
# service worker (pages network-first with an offline fallback; live data never cached).
def manifest():
    icons = [dict(src=f'icons/{n}-{z}.png', sizes=f'{z}x{z}', type='image/png', purpose=pu) for n, pu in (('icon', 'any'), ('maskable', 'maskable')) for z in (192, 512)]
    name = lambda k, A: A['title'].split(' · ')[0] if ' · ' in A['title'] else 'Gibraltar'
    short = [dict(name=f'{name(k, A)} ({k})', short_name=name(k, A), description=f'Open the {name(k, A)} simulator',
                  url=('./' if A['page'] == 'index.html' else A['page'].rsplit('/', 1)[0] + '/') + '#sim', icons=[icons[0]]) for k, A in AIRPORTS.items()]
    return json.dumps(dict(id='./', name='Clearway ATC Simulator', short_name='Clearway', description='Clearway: browser-based air traffic control simulation at real airports around the world, from Gibraltar to Sydney.',
                           start_url='./', scope='./', display='standalone', orientation='any', background_color='#0b2a4a', theme_color='#0b2a4a',
                           lang='en-GB', categories=['games', 'education', 'simulation'], icons=icons, shortcuts=short), indent=1, ensure_ascii=False) + '\n'
def pwa(icao):
    up = '../' * AIRPORTS[icao]['page'].count('/')
    return (f'<link rel="manifest" href="{up}manifest.webmanifest">\n<link rel="apple-touch-icon" href="{up}icons/apple-touch-icon.png">\n'
            '<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Clearway">\n'
            f"<script>if ('serviceWorker' in navigator && window.top === window && (location.protocol === 'https:' || location.hostname === 'localhost'))"
            f" addEventListener('load', () => navigator.serviceWorker.register('{up}sw.js', {{ scope: '{up or './'}' }}).catch(() => {{}}));</script>")
# the loading screen, with the logo and the clip list of each airport's film (src/loading.json: icao: [{at, place, by, licence}])
def loader():
    films = json.loads(r('loading.json'))
    clips = {k: [[c['at'], c['place'], c['by'], c['licence']] for c in v] for k, v in films.items()}
    logo = re.search(r'<svg class="logo".*?</svg>', r('site.html')).group(0).replace('cwg', 'cwgl')
    return r('loader.js').replace('@@CLIPS@@', json.dumps(clips, ensure_ascii=False).replace('</', '<\\/')).replace('@@LOGO@@', logo.replace("'", "\\'"))
def page(icao, A):
    prof = '\n'.join(r(n) for n in A['profile'])
    others = [(k, B['data']) for k, B in AIRPORTS.items() if k != icao and B.get('data')] if icao == HOST else []
    prof += ''.join('\n' + r(f) for k, (g, f) in others)
    ap_data = '{' + ', '.join(f'{k}: {g}' for k, (g, f) in others) + '}'
    vf = src/'airports'/f'{icao.lower()}-veh.js'   # the airside roads and ground-vehicle places (tools/vehicles_osm.py)
    veh = vf.read_text() if vf.exists() else ''
    site = '\n'.join(r(n) for n in A.get('site', []))
    fx = '\n'.join(r(n) for n in A.get('fx', []))   # the airfield view and ground realism (fieldfx.js), for the airports that have it   # the airport's own Academy coach steps, after site.js
    out = f'''<meta charset="utf-8">
<title>{A['title']}</title>
<link rel="icon" type="image/svg+xml" href="{fav}">
@@PWA@@
<script>
{loader()}
</script>
<meta name="description" content="{A['desc']}">
{seo(icao, A)}
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="{fonts}" media="print" onload="this.media='all'"><noscript><link rel="stylesheet" href="{fonts}"></noscript>
<style>
{r('styles.css')}
</style>
<style>[data-only]:not([data-only~="{icao}"]){{display:none!important}}</style>
{r('site.html').replace('@@AREA@@', '@@AREALINK@@')}
<script>
const AIRPORT = '{icao}';
const SITE = @@SITE@@;
const SITE_HOST = '{HOST}';
const GEO = {r(A['geo']).strip()};
{r('core.js')}
{r('ground-common.js')}
{prof}
const AP_DATA = {ap_data};
{r('awy-data.js')}
{r('awy.js')}
{r('sim.js')}
{r('shapes.js')}
{r('ui.js')}
{r('emerg.js')}
{r('flow.js')}
{r('career.js')}
{r('replay.js')}
{r('ground.js')}
{veh}
{r('vehicles.js')}
{r('tiles.js')}
{r('surface.js') if A.get('surface') else ''}
{r('far.js')}
{r('live.js')}
{r('custom.js')}
{r('slots.js')}
{r('ai.js')}
{r('night.js')}
{r('shift.js')}
{r('team.js')}
{r('coordbd.js')}
{r('aman.js')}
{r('dman.js')}
{r('mixmode.js')}
{r('holdfuel.js')}
{r('storm.js')}
{r('equip.js')}
{r('vfr.js')}
{r('ojti.js')}
{r('gflow.js')}
{r('flowmap.js')}
{r('phraseology.js')}
{r('voice.js')}
{r('landline.js')}
{r('voicelab.js')}
{r('liveshift.js')}
{r('standblock.js')}
{r('radio.js')}
{r('pilot.js')}
{r('mp.js')}
{fx}
{r('site.js')}
{site}
</script>
'''
    (root/'dist').mkdir(exist_ok=True)
    (root/'dist'/A['artifact']).write_text(out.replace('@@AREALINK@@', SITE_URL + 'area/').replace('@@SITE@@', json.dumps(links(icao, True))).replace('@@PWA@@\n', ''))
    out = out.replace('@@AREALINK@@', '../'*A['page'].count('/') + 'area/').replace('@@SITE@@', json.dumps(links(icao, False)))
    out = out.replace('@@PWA@@', pwa(icao))
    head, body = out.split('<style>', 1)
    standalone = ('<!doctype html>\n<html lang="en">\n<head>\n' + head.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">')
                  + '<style>' + body.replace('</style>', '</style>\n</head>\n<body>', 1) + '</body>\n</html>\n')
    (root/'dist'/A['page']).parent.mkdir(parents=True, exist_ok=True)
    (root/'dist'/A['page']).write_text(standalone)
    print(icao, len(out))
for k, A in AIRPORTS.items(): page(k, A)

# Area Control: its own page (dist/area/index.html), the same look as the airport consoles, built from src/area/ with the
# shared styles, aircraft shapes and map tiles, and the UK airports' timetables for the planned traffic
def area_page():
    A = root/'src'/'area'
    ra = lambda n: (A/n).read_text()
    logo = re.search(r'<svg class="logo".*?</svg>', r('site.html')).group(0)
    desc = 'Clearway Area Control: work a sector of London or Scottish Control, with the real UK airways, sectors and standing agreements, live traffic or the airline timetables, delays, holds, diversions and weather.'
    url = SITE_URL + 'area/'
    data = '\n'.join(r(f'airports/{a}.js') for a in ('egll', 'egkk', 'egcc', 'eggd', 'eglc'))
    out = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Area Control · Clearway ATC Simulator</title>
<link rel="icon" type="image/svg+xml" href="{fav}">
<meta name="description" content="{desc}">
<link rel="canonical" href="{url}"><meta name="theme-color" content="#0b2a4a">
<meta property="og:type" content="website"><meta property="og:site_name" content="Clearway"><meta property="og:title" content="Area Control · Clearway ATC Simulator">
<meta property="og:description" content="{desc}"><meta property="og:url" content="{url}"><meta property="og:image" content="{SITE_URL}og.png">
<link rel="manifest" href="../manifest.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="{fonts}">
<style>
{r('styles.css')}
{ra('area.css')}
</style>
</head>
<body>
{ra('area.html').replace('@@LOGO@@', logo)}
<script>
"use strict";
{ra('area-data.js')}
{data}
{r('awy.js')}
{ra('area-geo.js').replace('"use strict";', '', 1)}
{r('shapes.js')}
{r('tiles.js')}
{ra('area-sim.js')}
{ra('area-cmd.js')}
{ra('area-traffic.js')}
{ra('area-ui.js')}
</script>
</body>
</html>
'''
    (root/'dist'/'area').mkdir(parents=True, exist_ok=True)
    (root/'dist'/'area'/'index.html').write_text(out)
    print('AREA', len(out))
area_page()
(root/'dist'/'manifest.webmanifest').write_text(manifest())
(root/'dist'/'sw.js').write_text(r('sw.js'))
import shutil
if (root/'vendor').exists(): shutil.copytree(root/'vendor', root/'dist'/'vendor', dirs_exist_ok=True)
