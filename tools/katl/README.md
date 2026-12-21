# Atlanta Hartsfield-Jackson (KATL) build (in progress)

Sources: the FAA d-TPP upload (142 pages, SE-4 cycle 6 Feb 2014: airport diagram p1, hot spots p36, 63 approach plates p37-99, LAHSO p100,
take-off minimums/ODPs p101-125, SIDs p2-35 and STARs p126-142), OpenStreetMap (map API). Page text is in `charts-notes.txt` (diagram,
hot spots, AAUP, LAHSO); the PDF itself is not committed (42 MB).

Done:
1. `osm_fetch.py aerodrome.json`: bbox -84.470..-84.380, 33.595..33.680, trimmed to the aeroway features (`aerodrome.json`):
   409 taxiway ways, 576 parking positions, 232 holding positions, 5 runways with their threshold nodes.
2. `make_ground_script.py` writes `../katl_ground.py` from `../lemd_ground.py` (four parallel runways, each in its own frame) by
   string patches; `python3 ../katl_ground.py aerodrome.json ../../src/airports/katl-ground.js`: 5 runways (8L/26R 9,000 ft, 8R/26L
   10,000, 9L/27R 12,390 with the 27R threshold displaced, 9R/27L 9,000, 10/28 9,000), 1,156 nodes, 120 holds, 30 crossings, 265 stands
   (concourses T, A-F; remote ramps R), 14 IHPs. Runway elevations from the plates (8L 1015, 8R 1024, 9L 1019, 9R 1026, 10 1000, 26R
   990, 26L 995, 27R 977, 27L 985, 28 998). `ground-audit.cjs` has `katl` in ALL but needs the built page (not yet).

3. `make_profile.py > ../../src/airports/katl.js` (the profile, in the shape of `kjfk.js`): ten ILS approaches (localiser ident and frequency, the intermediate
   fix near 15 DME and the final approach fix near 7 DME from the plates; positions on the extended centrelines, the antenna being at the far end), four
   STARs from the charts that print their fix coordinates (WHINZ TWO from the north-east, SINCA SIX from the south-east, ROME FIVE from the north-west,
   LAGRANGE FOUR from the south-west), six RNAV SIDs by name (DAWGS SIX, MUNSN SIX, JCKTS SEVEN, COKEM SEVEN, RMBLN SEVEN; ATL SIX for the initial
   headings), units and frequencies from the diagram, a Delta-bank timetable (representative, not published) and weather presets.
4. `make_engine.py` writes `../../src/airports/katl-engine.js` from `kjfk-engine.js` by string patches: runways 9R/27L, 9L/27R, 8R/26L, 8L/26R, 10/28,
   concourses T, A-F and the remote ramps, one runway pair in use at a time (west flow 26R/26L or 27L/27R, east flow 8L/8R or 9R/9L).
5. `katl-site.js` (Academy exercises adep, aarr, across), `katl-veh.js` (`../vehicles_osm.py`: jet bridges and hangars only; the trimmed `aerodrome.json`
   has no roads), `katl.geo.json` (a land box, towns and nearby airfields: no coast), `build.py` entry, `katl/index.html` (the built page).

Checks: `node tools/ground-audit.cjs katl` (score 64: 28 dead-end lanes, 1 crossing without a junction, 18 long and 10 turning departure routes; no islands and no
stand without a route), `node tools/ground-smoke.cjs katl 25` (4 pushes, 2 departures, 2 arrivals on stand, no errors).

Approximations and gaps (be honest about these):
- SID exit fixes are the VORs the charts print coordinates for (SPA, IRQ, DBN, LGC, RMG) in the direction of each real SID, not the SIDs' own fixes; only
  the SID names and the runway-heading start are taken from the charts. STAR altitudes are rounded; STARs end at the last fix and the sim vectors to final.
- Only one runway pair works at a time, where the real airport lands on both outer runways and departs on both inner ones at once. 10/28 is not used for
  arrivals or departures yet (the ILS data are there). CAT II/III is not modelled. The 27R displaced threshold is in the ground data but its ILS plate was not parsed
  (placeholder fixes I27R and F27R).
- The charts are the 2014 cycle. No live flights or METAR feed (`katl/flights.json`, `katl/metar.txt`, the workflows and `api/flights.js` have no KATL
  entry yet), no typical-weather file, no website page (`page-katl`), airport card or Academy briefing, no screenshots, no hot-spot markers for HS 2 to 4.

## Website page and live feed

- `src/site.js` / `src/site.html`: route `katl`, airport card, weather scenario texts, exercise entry, the `page-katl` page, position briefing, and the Academy sections `a-*` (`data-apt="KATL"`).
- Live feed: `katl/flights.json` (avionio ATL boards, refreshed by `flights.yml`), `katl/metar.txt` (refreshed by `metar.yml`; the committed one is a placeholder until the first run), `api/flights.js` entry `KATL`.
- Screenshots (`shots/katl-*.jpg`) are produced by the `Website screenshots` workflow, which runs on a push that touches `tools/shots/`; until it has run the page images are missing.
- Not done: career badge, home-page feature block.
