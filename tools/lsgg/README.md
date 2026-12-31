# Geneva (LSGG) build, work in progress

- `extract.py`, `georef.py`, `fixes.py`, `navcalc.py`: pull waypoint symbols, runway anchor and scale bar out of the vACC SID/STAR/approach PDFs
  and chain STAR legs. Output `fixes_nm.json`: fix positions in NM east/north of the runway centre (true north-up chart frame, fitted variation ~5 deg).
- `../lsgg_ground.py`: Bristol generator being adapted to Geneva OSM data (osm-data-lsgg branch). Header, runway, taxiway naming and holds done;
  the stand section (drive-through stands round the three satellites, areas, duplicate ids) is still the Bristol one.
- Still to do: lsgg.js profile, lsgg-engine.js, lsgg-site.js, lsgg-veh.js, geo.json, build/site wiring, satellite shuttle buses, timetable, tests.

## Status (playable)
- `make_profile.py` + `lsgg.template.js` write `src/airports/lsgg.js`; `make_geo.py` writes `lsgg.geo.json` (Lake Geneva is a hand outline: the OSM relation download returned nothing);
  `../lsgg_ground.py` writes `lsgg-ground.js`; `../vehicles_osm.py LSGG` writes `lsgg-veh.js`.
- Satellite stands (31-34, 42-44, 121-127) are drive-through (`out` in the ground data, no push back). Their buses: `APT.shuttle` in `lsgg-engine.js`, `satBay`/`shuttleOut`/`termBay` in `src/vehicles.js`.
- `make_profile.py` replaces the chart-read positions with published coordinates where they are known (`PUBLISHED`); the few left are
  still measured off the charts (up to about 1 NM out). SIDs are simplified routings.

## Traffic
- `boards-2026-12-18.json`: every scheduled arrival and departure of Friday 18 December 2026 (local times). `make_timetable.py` pairs them
  into turnarounds, gives them types (the airlines' usual ones: the boards don't say) and writes `timetable.json`, which `make_profile.py`
  reads. The eight NJE visits are representative. `places.json`: board place names to ICAO codes.

## Rebuilding
    python3 tools/lsgg_ground.py <OpenStreetMap aerodrome.json> src/airports/lsgg-ground.js
    python3 tools/lsgg/make_timetable.py
    python3 tools/lsgg/make_profile.py <bris.json> > src/airports/lsgg.js

## December 2026 review
Checked against the vACC Switzerland charts in force (www.vacc.ch: GND 01 and 02 of 11 JUN 26, STAR 01 to 05 of OCT 24 and NOV 26, the SID
charts of OCT 24, ILS and RNP charts of SEP 26). The taxi restrictions (wingspans, Foxtrot) are from the 2020 Jeppesen airport briefing,
the newest one to hand: the vACC charts don't print them.
- Arrivals: the AKITO, DJL and LUSAR STARs over the Jura were missing (gates NNW, NW and W); everything from the UK, France and
  America came in by BENOT. FRIBU, KINES and BENOT routings corrected. DINIG, NEMOS, ROMOM, GOLEB and CBY holds added, GEVEA's inbound
  track is 205 degrees magnetic. The published levels differ between the runways (`LEVELS_RW`).
- BELUS 4N is flown as published: CBY, INDIS, over the field to GEVEA, then back by BIVLO and PITOM to GG502 (47 NM).
- Geneva Apron (121.855) works the south side, Geneva Ground (121.680) the North Apron: `gndFor` and `gndUnits` in `lsgg-engine.js`.
- `seqCare`: Approach slows a PAN that would otherwise catch the one ahead up, and takes back approaches to the old runway after a
  runway change. `rollKt`: a landing keeps 55 kt on towards Delta instead of slowing to 30 kt a kilometre early.
- Departures: the charted fixes from the first turn (PAS, GG608, PETAL), DIPIR, DEPUL, ROCCA and SAPRE added, initial climb FL090.
  The CBY SIDs exist but no traffic uses them (chart note: only for Chambery and Annecy).
- Missed approach 22: straight ahead to GG803, then left to SAPRE; 04: straight ahead by GG852 to SAPRE.
- The North Apron's rows E, F, G and L have their published size (21.5 m) and stop points midway between the lanes (`fixed` stands,
  `lsgg-engine.js`); 19 of them used to be closed. Larger business jets go to the West Apron.
- North Apron: rows E and F share the lane between them, G stands nose out on the grass side, L comes off November. The middle lane ends
  just past E7 and F7, so their pushes are short (`pushTail`).
- D1 to D5 are drive-through: in from the lane by Link D, out to the lane off Link A. D5 (dashed) is used alone.
- The cargo apron (PC, PE, PF) opens onto Alfa only through 48's entrance, so not while 48, 48A or 48B is taken. PC stands leave forwards,
  PE1, PF1 and PF2 are pushed back.
- Dashed on the charts and in the game: `DASHED`, `DASH_EXTRA` (stand 24's curves) and the generator's `dash` (48's and 192's curves).
- Lanes OpenStreetMap has but the charts don't are removed in `../lsgg_ground.py` (Bravo's loop, Charlie straight over Outer, the loops
  south-west of D3), and no junction curve tighter than 14 m is made up (`tFillets` `minR`).
- The runway is 50 m wide (it was 60). Landing on 22 the crew plans Delta, then Echo; Charlie only when told. Heavies on 04 skip Delta.
- Outer and Inner have a preferred direction for the runway in use (`e.pf` in `core.js`), a runway crossing costs extra (`e.xk`), and of the
  lines off at one exit the one with the shorter way to the stand is taken.
- Wingspan limits: Inner (Link 0 to 4) and Links 0 to 3 48 m, Links A and D 36 m; the stands on them take nothing wider (`wayMax`).
  No heavies from the Foxtrot intersection. One line-up at a time (`luMax`).

## Checked against the vACC Switzerland GND charts (GND 01 aerodrome/taxi and GND 02 parking, 11 JUN 26)
- `../lsgg_ground.py` fits a similarity from the parking chart (600 dpi pixels) to the game frame on the three satellite
  centres (`CHART()`); the runway falls on the chart's runway to within a few metres, so chart positions can be used directly.
- Stands: 9-12, 14-19 (with the 141/142 ... 191/192 MARS halves), 21-28 and F7 added from the chart; 61-68 and 89-89C stop
  where the chart's arrows end (OpenStreetMap ran them lane to lane); 3A, 64A and 66A sit between their halves; 41 (not on
  the chart) dropped; the Aero Club stands are I1 and I2. MARS groups are in `lsgg-engine.js` (`MARS`): never centre and half at once.
- Holding points: runway-holding positions only from OpenStreetMap's `holding_position:type=runway`; the CAT II/III ones
  (type ILS, the chart's dashed red bars) are drawn as pattern B (`cat23`). P2 is the CAT II/III point on holding bay P.
  The charts publish no intermediate holding points: IHP1-IHP13 are the painted ones OpenStreetMap has plus four added at
  the busy south-side junctions (Outer at Link 0/1, before D, before Link 5, and A short of C).
- Taxiway names: holding-bay lanes are P and Q (P2/Q2 are holding points, not taxiways); the Outer-Inner connector at F is Link 0.
- Line-ups: A/G at the ends, F and E (04, 3,200 and 2,600 m) and B and C (22, 2,600 and 2,000 m) intersections; North Apron traffic uses Q1 (04) or P1 (22)
  and vacates at Q or P. Runway crossings go straight across between the two holds.
