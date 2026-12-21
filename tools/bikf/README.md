# Keflavík (BIKF) build

Sources: the AIP Iceland BIKF charts (62 PDFs: aerodrome chart 2-1, code F ground movement chart 2-3, parking charts 2-5 and 2-7,
RNAV STARs 5-1 to 5-24 with their coding tables, ILS/RNP/VOR/NDB/military VORTAC approaches 6 and 8, RNAV SIDs and omni-directional
departures 7, MVA and VFR routes 8, RNAV waypoint coordinates 4-1), OpenStreetMap (map API), the avionio KEF boards, Natural Earth
(the coast). The charts were turned to text with `pdftotext -layout`; the parser reads the text, not the pictures.

Pipeline (run from `tools/bikf` unless a path is given):
1. `osm_fetch.py aerodrome.json`: the aerodrome from OpenStreetMap (bbox -22.700..-22.570, 63.950..64.012): 155 taxiway ways whose
   refs match the charts, 85 parking positions, 45 aprons, 18 gates and jet bridges; only 4 holding positions are mapped, so
   `../bikf_ground.py` derives the rest 90 m from each runway centreline. No de-icing feature is mapped.
2. `parse_charts.py <txt dir> > charts.json`: 159 fixes (waypoint list), 8 STARs per runway, 7 SIDs for each of 01, 10 and 28, 103
   stands with chart coordinates. Runway 19's three SIDs (DELES 2C, RALOV 3C, SORIR 2C) have no coding table and are laid by hand in
   `make_profile.py` from the chart (KF285 -> KF289 -> exit).
3. `make_ground_script.py` writes `../bikf_ground.py` from `../ekch_ground.py` by string patches; `python3 ../bikf_ground.py
   aerodrome.json ../../src/airports/bikf-ground.js` makes the aerodrome (runways, taxiway graph, 22 holds, 6 runway crossings, 101
   stands). `plot_ground.py` draws it.
4. `make_profile.py > ../../src/airports/bikf.js` from `bikf.template.js`: runways, ILS (CI/CF fixes on the extended centrelines),
   STARs by entry and runway (`STAR_OF[entry][rwy]`), SIDs, holds, preferential runway use (`PREF`: one runway at a time), the
   timetable from `boards.json` (avionio KEF, Sunday 20 December 2026: 79 arrivals and 79 departures, 94 rotations, 156 movements)
   and the arrival and departure banks.
5. `make_engine.py` writes `../../src/airports/bikf-engine.js` from `ekch-engine.js` by string patches: two crossing runways, UTC all
   year, STARs by `STAR_OF`, the Keflavik stand areas (T terminal apron, W west, R remote east, E east, M maintenance), the hot
   spots HS1 and HS2, the runway chosen by headwind (19 preferred by 4 kt).
6. `make_geo.py ne_10m_land.geojson > ../../src/airports/bikf.geo.json`: the approach map from Natural Earth 1:10m land.
7. `../vehicles_osm.py BIKF aerodrome.json ../../src/airports/bikf-veh.js`: airside roads (66.7 km), the fire station, the fuel farm,
   58 hangars and the 18 OSM jet bridges (`build.py` includes `<icao>-veh.js` by name).
8. `wxclim.py`: the "Typical" weather. The IEM archive was not reachable when this was built, so `src/airports/bikf-wx.js` is a
   SYNTHETIC climatology (1,440 METAR-shaped reports from Keflavik's published climate), labelled as such in the file and in the
   weather list ("modelled"). Re-run against the real archive (station BIKF, network IS__ASOS) when it can be fetched.
9. `bikf/flights.json` (the boards for Live now and the timetable, refreshed by `.github/workflows/flights.yml`), `bikf/metar.txt`
   (refreshed by `metar.yml`), `bikf/index.html` (the built page: `cp dist/bikf/index.html bikf/index.html`).

Checks: `node tools/ground-audit.cjs bikf` (97 stands after the stand re-registration below, score 1, 2 dead ends), `node tools/ground-smoke.cjs bikf 60` (7 pushes, 4
departures, 7 arrivals on stand in an hour, no errors; one TURNABOUT after a vacate).

## De-icing

The aerodrome chart (2-1), the ground movement chart (2-3) and both parking charts show no de-icing pad, and OpenStreetMap maps none.
The AD 2.x text pages, which are not among the charts, would name the stands or areas used, so the pads are an **assumption**:
`BIKF.DEICE = { mode: 'pad', padStands: ['52', '54', '56', '58'], ... }` in `bikf.template.js` makes the four 80 m stands in the west
apron's southern row (nearest the 10/28 holds) the de-icing pads. `make_engine.py` takes them out of the stand list (nothing parks
there) and writes them into `APT.deice.pads` as `{ id, node }`. Emptying `padStands` and setting `mode: 'stand'` gives de-icing at
the stand again. `src/sim.js` has the per-airport mode
`APT.deice.mode`:
- `'ready'` (the old behaviour): the old timer, after push-back, when the aircraft is ready to taxi;
- `'stand'` (the default for every airport with no pads configured): in freezing conditions the crew asks for de-icing at the stand with its start-up call (`Request de-icing`, the
  strip button **De-ice**, or `DEICE`); the trucks take 6-9 min (Type I) or 10-15 min (Type I then Type IV in snow or freezing fog);
  the holdover time (15 min heavy snow or freezing rain, 25 min snow or freezing fog, 45 min otherwise) starts when the last fluid
  goes on and runs through the push-back and the taxi; one that waits past it is refused take-off.
- `'pad'` (EKCH: `deice: { mode: 'pad', pads: ['DA1', 'DA2', 'DA3'] }` in `ekch-engine.js`; `pads` are intermediate holding point ids):
  asks once ready to taxi; on `DEICE` it taxis to the nearest free pad (`GO`), or waits for one (`QUEUE`, refusing `TAXI` meanwhile and
  sent automatically when a pad frees), is treated on the pad 6-9 min (9-13 in snow, two steps), then asks to taxi with the
  holdover time running. For another airport with pads: map them as IHPs and set the `deice` config in its engine.

## Assumptions (not in the charts)

- Runway use: 19 preferred, then the runway with most headwind (25 kt crosswind limit, 5 kt tailwind, 3 kt on a wet runway), one
  runway for landings and take-offs. The AIP AD 2.x text (runway-use rules, noise, capacity) was not among the charts.
- The ILS intermediate (CI) and final approach (CF) fixes are placed on the extended centrelines at 10 NM and the chart's D5.x.
- The holds at the STAR entry fixes: inbound track = the STAR's leg course, right turns, FL160-FL300, 230 kt.
- Intersection take-off: only the one on the chart's table, 01 from S-1 (S1E/S1W) with 1,980 m; the rest of the AD 2.x take-off distances are unknown.
- Elevations: 01 116 ft, 19 169 ft (the thresholds on the ADC); 135 ft on the chart is not a threshold.

## Not done

- IHPs (the chart gives no intermediate holding positions), the Academy checklist sections of `site.html` (the airport page and briefing are there), screenshots
  with the street map (those in `shots/` were taken without map tiles; the `Website screenshots` workflow re-takes them).

## Facts from the charts
- Runways 01/19 3054x60 m and 10/28 3065x60 m cross at the ARP (63°59'06"N 022°36'20"W), elevation 170 ft, variation 12°W, transition
  altitude 7000 ft. TWR 118.300, GND 121.900, ATIS 128.300, Delivery 121.000, APP 119.300, ACC 119.700.
- STAR entry points DEVUD, NASBU, ASRUN, BASLU (east/south) and BIRNA, ELDIS, GIRUG, INGAN (west); the runway 01 STARs end at DEXON
  (east side) or RENDU (west side) at 3500 ft, 230 kt; runway 10 at SONAX/NONBO/VESOX at 3000 ft, 220 kt; 19 at ELVUM/VALUX; 28 at
  ADOVA/OLGES/LUKAR.
- SIDs: LUTER, OSKUM, PIXUM, RIMUM, DELES, RALOV, SORIR off 01, 10, 28 (19 has its own page); minimum climb gradient 8.0 % to FL110
  (3.3 % after) on the 28 SIDs; NADP-2; first CPDLC authority BIRD.
- Ground: Code F ground movement chart with hot spots HS1 (taxiing east on N-4, missing the 19 holding point) and HS2 (simultaneous
  operation of the crossing runways). Aircraft larger than code D (52 m) may not use S-1 to or from the east apron.
- De-icing: the charts show no de-icing pad and mention none; stands 52, 54, 56 and 58 on the west apron are used as pads (assumed).
  The AD 2.x text pages (not part of the 62 charts) will say which stands and areas are really used.

## Storms (all airports: `src/storm.js`)

The session setup has a Thunderstorms switch: With the weather (default), On (cells whatever the weather) or Off. Thunderstorm cells appear when the weather has TS, CB or TCU (the new "Thunderstorms: cells to direct traffic round" scenario at every airport, or any
METAR with them): 2-3 cells form 30-55 NM upwind and drift across the field at 10-20 kt for 40-90 min, drawn on the radar as green, yellow and red
returns with their tops. An aircraft whose track runs into one calls "weather ahead, request heading X" (strip button, or give any heading); one
that is not turned by 5 NM from the edge deviates by itself and asks for direct once clear (the AI's aircraft resume their route on their own).
Entering a cell is an infringement (-20 points). A cell over the field stops take-offs and sends arrivals on final round.

## De-icing for every airport

An airport with no `deice` config now de-ices at the stand (`'stand'` mode) whenever the weather requires it (at or below 3 C with freezing
precipitation, snow or freezing fog, or at or below 0 C within 2 degrees of the dew point: frost). Airports with pads use `'pad'` mode:
EKCH (DA1-DA3), EHAM (P10-P16), BIKF (stands 52, 54, 56, 58, assumed), EGCC (one pad, OSM `aeroway=apron` "Aircraft De-icing Pad", node n161) and
LSZH (pads F and C, OSM "De-Icing Pad F/C", nodes n300 and n379). Review of the other snowy airports: OpenStreetMap was scanned (map API,
about 24-36 tiles of 0.02 degrees around each field) for any feature named de-ic/deicing: EGLL, EGKK, EGLC, EGGD, EGAA, EGPH, EGNT, EIDW, LSGG,
LOWI, KJFK and LEMD have none mapped, so they stay on `'stand'` (the real fields do have remote de-icing; it is just not in the map data, so
this is a data limit, not a statement that they have none). Add a pad by setting `deice: { mode: 'pad', pads: [{ id, node }] }` in the engine's
`APT`. Hot airports never meet the conditions.

## Stand placement (re-registered)

The AIP chart coordinates do not register with OpenStreetMap: against the stands mapped in both they differ by a median 50 m (up
to 110 m) in a direction that changes from apron to apron. A stand mapped in OpenStreetMap therefore keeps its mapped stop point,
painted line and heading (so it faces the right way and its lead-in reaches the lane); only mapped stands that share a stop point
with another are dropped back to the charts. A stand only the charts have keeps the charts' spacing and is moved by the median
chart-to-map shift of its nearest mapped stands (up to 7 within 250 m). The terminal apron has little mapped, so its stands keep
the chart coordinates. Stands 135-137 have no reachable lane and are not generated (96 stands; audit score 1.5, 3 dead ends).
