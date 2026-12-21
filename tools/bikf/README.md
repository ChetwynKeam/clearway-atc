# Keflavík (BIKF) build — in progress

Sources: the user's 62 AIP Iceland BIKF charts (aerodrome chart 2-1, code F ground movement chart 2-3, parking charts 2-5 and 2-7,
RNAV STARs 5-1 to 5-24, ILS/RNP/VOR/NDB/military VORTAC approaches 6 and 8, RNAV SIDs and omni-directional departures 7,
MVA and VFR routes 8, RNAV waypoint coordinates 4-1), OpenStreetMap (map API), later the avionio KEF boards and a METAR archive.

Done:
1. `osm_fetch.py aerodrome.json` — the aerodrome from OpenStreetMap (bbox -22.700..-22.570, 63.950..64.012). Result: 4 runway ways,
   155 taxiway ways (refs match the charts: A, A1, B1, C3, D, D1, E1-E4, G1, G2, H1, H2, K1-K4, M, M1, N1-N4, N11-N14, S1-S4), 85
   parking positions, 45 aprons, 18 gates and jet bridges. Only 4 holding-position nodes are mapped (they will be derived).
   No de-icing feature is mapped (no taxiway=deice, no pad).
2. `parse_charts.py <txt dir> > charts.json` — 158 fix coordinates (WPT list), every STAR (01, 10, 19, 28) and SID (01, 10, 28)
   coding table, and 103 stand coordinates from the two parking charts. Runway 19 has only SID chart 7-17 (no coding table yet parsed).

Facts from the charts (for the profile):
- Runways 01/19 3054x60 m and 10/28 3065x60 m cross at the ARP (63°59'06"N 022°36'20"W), elevation 170 ft, variation 12°W, transition
  altitude 7000 ft. TWR 118.300, GND 121.900, ATIS 128.300, Delivery 121.000, APP 119.300, ACC 119.700.
- STAR entry points DEVUD, NASBU, ASRUN, BASLU (east/south) and BIRNA, ELDIS, GIRUG, INGAN (west); the runway 01 STARs end at DEXON
  (east side) or RENDU (west side) at 3500 ft, 230 kt; runway 10 at SONAX/NONBO/VESOX at 3000 ft, 220 kt; 19 at ELVUM/VALUX; 28 at
  ADOVA/OLGES/LUKAR.
- SIDs: LUTER, OSKUM, PIXUM, RIMUM, DELES, RALOV, SORIR off 01, 10, 28 (19 has its own page); minimum climb gradient 8.0 % to FL110
  (3.3 % after) on the 28 SIDs; NADP-2; first CPDLC authority BIRD.
- Ground: Code F ground movement chart with hot spots HS1 (taxiing east on N-4, missing the 19 holding point) and HS2 (simultaneous
  operation of the crossing runways). Aircraft larger than code D (52 m) may not use S-1 to or from the east apron.
- De-icing: the charts show no de-icing pad and mention none; the stands (terminal apron 1-14, 40-46, remote west 51-61, 67, 69, remote
  east 70-81, maintenance apron 62-63, east apron 101-140) are the places aircraft would be de-iced. The AD 2.x text pages (not part
  of the 62 charts) will say which stands and areas are used.
