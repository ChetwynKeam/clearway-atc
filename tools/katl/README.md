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

To do: profile (`katl.js`: ILS/RNP approaches, STARs from p126-142 whose waypoint coordinates are printed in the text, SIDs p2-35,
runway-use table for west/east flow with the five parallels), engine (`katl-engine.js` from the LEMD/EKCH engine: parallel arrival and
departure runways, midfield crossings, the 'Dixie' and 'Victor' taxiways), site, vehicles (`vehicles_osm.py`), weather, geo, `build.py`
entry, airport page and cards, flights board, workflows.

Note: the charts are the 2014 cycle (the user knows); procedure names and fixes will differ from today's.
