# Tokyo Haneda (RJTT)

How the files under `src/airports/rjtt*` are made, and what is approximate.

## Pipeline

1. `python3 osm_fetch.py aerodrome.json`: OpenStreetMap map API around the airport.
2. `python3 make_ground_script.py` writes `../rjtt_ground.py` from `../lemd_ground.py`; then
   `python3 ../rjtt_ground.py aerodrome.json ../../src/airports/rjtt-ground.js`.
3. `python3 ../vehicles_osm.py RJTT aerodrome.json ../../src/airports/rjtt-veh.js`
4. `python3 -I parse_procs.py <dir of pdftotext -layout files> procs.json`: fixes, STARs, SIDs and holds from the
   AIP Japan AD 2-RJTT charts (the PDFs are not kept in the repository).
5. `python3 make_profile.py > ../../src/airports/rjtt.js` (from `rjtt.template.js`, `procs.json`, `places.py` and the boards).
6. `make_geo.py`: the approach map, from the osmdata.openstreetmap.de land polygons.

`rjtt-engine.js`, `rjtt-site.js` and `rjtt.geo.json` are edited or kept by hand once made.

## Approximate or not modelled

- Delivery, ground, departure and Tokyo Control frequencies and sectors are representative.
- Conventional (non-RNAV) departures are not modelled.
- KASGA and the other approach fixes printed only on the approach charts are entered by hand in `make_profile.py`.
- Aircraft types are chosen by airline and route; the boards do not give them.
- The timetable is the HND boards of 22 December 2026; departures before 08:00 are those of the 23rd.
- No "typical weather" climatology (`rjtt-wx.js`) yet, and no loading film.
- Ground audit: taxiways T4/T5 and B4/B5 cross on runway 04/22 without a shared point in OpenStreetMap (some
  kinks and crossings reported there), and spot 963 needs a tight turn.
