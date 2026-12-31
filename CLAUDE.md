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
