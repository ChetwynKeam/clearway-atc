# Clearway ATC: standing instructions

Rules from the owner that apply to every airport, existing and future.

## Dashed lines follow the charts
- Where a chart draws a taxi line or a stand lead-in line dashed, the game draws it dashed. Where the chart's line is solid, the game's is solid.
- When adding or reviewing an airport, go through its parking and ground charts at high zoom and list every dashed line before drawing any.
- How: `s.dashed = true` on a stand (its lead-in and the line through the stand), and `e.dashed` on taxiway edges, painted as a separate
  set. Geneva is the worked example: `DASHED` and `DASH_EXTRA` in `src/airports/lsgg-engine.js`, and the `dash` list written by
  `tools/lsgg_ground.py`.
- Don't add decorative dashed turn-in curves where the chart has none: set `s.dash = null` on the stands.

## Runway holding points: one line, one place
- The painted holding position, its red stop bar lights and its runway sign all come from `holdBars()` in `src/ui.js`. An airport engine
  calls `drawHoldBars()` in its paint and nothing else: don't draw a bar, a row of lights or a runway sign separately, and don't work out
  a second angle for it.
- The line is square to the taxiway's own centreline and as wide as the pavement, the dashes on the runway side, the lights along it on
  the taxiway side. Two lanes through one holding position get a single line. Heathrow's lie along the runway (`APT.holdSpan`).
- Signs and taxiway letters never sit on the line. Check a few at close, middle and wide zoom when adding an airport.

## Line-up and exit lines: one continuous line
- The line onto or off a runway is painted whole, from the taxiway's own centreline through the holding position to the runway centreline (tangent to it, then 60 m on beside it). Where there is a mapped or charted curve, paint that curve; never a made-up one that stops short of the taxiway line.
- No gaps, loose ends, stubs or doubled lines: a link painted this way is not painted again as a taxiway edge (Geneva: `LEADS`, `e.lead`).

## Taxiway pavement has no gaps
- A short piece mapped as apron that joins two named taxiways is paved as taxiway (`apronLinks`, ui.js, every airport). Check the junctions of a new airport for pavement that stops and starts again.

## Taxiway holding points come from the charts
- Only the intermediate holding points a chart shows, or that are painted and mapped, go in `ihps`; never invented ones. The bar is square across the taxiway, clear of a junction.
