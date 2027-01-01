# Clearway ATC: standing instructions

Rules from the owner that apply to every airport, existing and future.

## Dashed lines follow the charts
- Where a chart draws a taxi line or a stand lead-in line dashed, the game draws it dashed. Where the chart's line is solid, the game's is solid.
- Taxi-in, taxi-out stands (the chart draws a dashed way out past the stop mark): give the stand `s.out`, so there is no push back and the panel offers "Start & taxi out". Its lead-in follows the chart's curve (`s.inPts`, `s.line`, `s.straight`), and its way out must join the taxiway it leads onto, ahead of it: check a departure from every such stand.
- Taxi lines and routes are curves, never corners: `roundBends()` after `smoothKinks()` for the aeroplanes' graph; helicopter lines and routes are rounded in `heli.js`.
- When adding or reviewing an airport, go through its parking and ground charts at high zoom and list every dashed line before drawing any.
- How: `s.dashed = true` on a stand (its lead-in and the line through the stand), and `e.dashed` on taxiway edges, painted as a separate
  set. Geneva is the worked example: `DASHED` and `DASH_EXTRA` in `src/airports/lsgg-engine.js`, and the `dash` list written by
  `tools/lsgg_ground.py`. Aberdeen uses the shared helpers instead: the chart's dashed lines go in the ground data's `dashed` (polylines in
  metres) and the dashed lead-ins in `dashStands`, then `dashedLines(...)` (`src/ground-common.js`, hides the solid line underneath) and
  `paintStandLeads(...)` (`src/ui.js`). Prefer these for a new airport.
- Read the pattern from the chart itself: AIP charts are vector PDFs and the dashes are in the drawing operators
  (`tools/egpd/chart_lines.py`). Never guess it from the map data.
- Don't add decorative dashed turn-in curves where the chart has none: set `s.dash = null` on the stands.

- Lines onto the runway are painted at every airport even where the chart leaves them out (Aberdeen's does): from the holding position the
  taxi line curves onto the runway and runs on beside its centreline for a set distance past where they meet, 60 m on a main runway, 30 m
  on a short helicopter one. Never a curve that stops short of the centreline. Aberdeen: `paintLeads` in `src/heli.js`; others: `leadLine`.

## Runway holding points: one line, one place
- Every position with a full holding line on the chart gets one, helicopter runways included (`APT.moreBars` for those off the taxi graph).
- The painted holding position, its red stop bar lights and its runway sign all come from `holdBars()` in `src/ui.js`. An airport engine
  calls `drawHoldBars()` in its paint and nothing else: don't draw a bar, a row of lights or a runway sign separately, and don't work out
  a second angle for it.
- The line is square to the taxiway's own centreline and as wide as the pavement, the dashes on the runway side, the lights along it on
  the taxiway side. Two lanes through one holding position get a single line. Heathrow's lie along the runway (`APT.holdSpan`).
- Signs and taxiway letters never sit on the line. Check a few at close, middle and wide zoom when adding an airport.

## Helicopters
- An airport with helicopter operations uses the shared engine `src/heli.js`: add `fx=['heli.js']` in `build.py` and a `heli` block in the
  airport's `APT` (its options are listed at the top of `heli.js`). Aberdeen is the worked example.
- Paint helicopter runways as charted: their real width, a threshold bar, the number with an "H" beyond it, no centreline unless one is shown.

## Line-up and exit lines: one continuous line
- The line onto or off a runway is painted whole, from the taxiway's own centreline through the holding position to the runway centreline (tangent to it, then 60 m on beside it). Where there is a mapped or charted curve, paint that curve; never a made-up one that stops short of the taxiway line.
- No gaps, loose ends, stubs or doubled lines: a link painted this way is not painted again as a taxiway edge (Geneva: `LEADS`, `e.lead`).

## Taxiway pavement has no gaps
- A short piece mapped as apron that joins two named taxiways is paved as taxiway (`apronLinks`, ui.js, every airport). Check the junctions of a new airport for pavement that stops and starts again.

## Taxiway holding points come from the charts
- Only the intermediate holding points a chart shows, or that are painted and mapped, go in `ihps`; never invented ones. The bar is square across the taxiway, clear of a junction.

## Drive-through (taxi-in, taxi-out) stands and laps

Geneva's satellite stands 31-34, 42-44, 121, 123, 125 and 127 are taxi-in, taxi-out: entered one way only, as the parking chart's arrows
show, and left forwards, never pushed back. The dashed ones round the western satellite (21-28) are nose-in on the same chart.
An aircraft can't turn round on a taxiway, so the wrong exit means a lap round the block to such a stand. The exit is chosen with
that in mind (`exitLap`, `VAC_LAP` in `sim.js`; `vacAround` in `ai.js`): when adding an airport with such stands, check no arrival is
sent past its stand and round again where another exit avoids it.

## Exits off the runway go the right way

An angled exit is for one landing direction only. Used from the other it is a hairpin at the runway edge, so it isn't offered (`exitKink` in
`sim.js`) while another exit is available. Aircraft follow the painted curve for the way they are going (`G.leads`), not a square corner. For a
new airport check each rapid exit joins its own holding point: Paris W3 and W4 were joined to each other's.

## Lessons from Bergen
- Where the map data already has every painted curve, leave `tFillets` out: it adds loops of its own beside them. Look at each junction at close zoom.
- A named intermediate holding point is painted by `drawGroundSigns()`; one without a name on the chart gets `noSign: true` in `APT.ihps` (the line, no sign). Never paint them in the engine too.
- After a go-around the way back is a proper circuit: `APT.appRoute(ac, rw, F)` gives the route when an aircraft past the runway is cleared again.
- Where the runways have different ILS categories, `APT.rwyFor` picks the one that can still be used in fog.
- Helicopter landing spots on a taxiway: `tlof` runways in the `heli` net. Parked headings that aren't in line with the lead-in: `heli.face`. Copy the marks of each stand from the chart.
- A new airport's page needs its route in both `ROUTES` and `AP_ROUTE` (`src/site.js`).

## Lessons from Lisbon
- Compare every end of a taxiway with the ground movement chart: a map line that stops a metre short of the next one leaves a dead end (U6 at S2). `tools/ground-audit.cjs` lists them as DEADEND. Map holding points the chart no longer shows are left out.
- Two holding points side by side for one runway: give each the taxiways the chart sends to it (`depHold`, `APT.entryCost`), or the two queues cross and lock up. `gflow.js` wraps `depHold`, so `entryCost` must not call it: call the plain function underneath (`usualHold`).
- One runway for everything: `APT.mix` starts it with a departure between every two arrivals (`src/mixmode.js`).
- `F.missed` is always a list of fixes, even with one.
- Play each Academy exercise through by its own commands before publishing it.

## Publishing a change to `api/`
Vercel rebuilds only when the newest commit on `main` differs from its first parent in `api/` (`vercel.json`). Merging `main` into a branch and
fast-forwarding hides the change: merge the branch into `main` instead, then check `/api/flights?apt=ICAO` on the live relay.

## Helicopter pads, final turns and the route line (`src/heli.js`)
- `K.pads` airports (Nice): either pad can be chosen for landing or take-off. The one meant for the direction in use keeps its name (`MS`); the other is
  its own end, `MS~L`/`MS~D`, flown from and to the sea (`pads.sea`). Use `padEnd`/`padFor`, and `padNm`/`PSAY` for anything shown. Never show bare
  letters alone on a button: give the pad's name, where it is and what it is for.
- `taxiWait` and `padHeld` keep opposite traffic apart on the one lane; new ground instructions at a pad should ask them.
- A visual final is joined by `curveTo`/`flyCurve`, which rolls out on the centreline. Don't start `finalStep` off the line: it slides sideways on to it.
- The selected helicopter's dashed way ahead is `pathAhead`: drawn at any zoom, with Procedures on or off, until it is down.
- `lineUp` takes the lines from the holding point to the runway, wherever along it they join (Aberdeen's E3 is halfway down 16). Test every hold in `ends`.

## Helicopters never vanish (`src/heli.js`, "beyond your area")
- One that leaves the frequency becomes an en-route entry in `FAR.list` (`heli: true`): it flies its route on, lands at its destination, turns round and
  flies back, and `callIn` makes it an inbound exactly where it was. New inbounds start on a deck (`farDeck`), never in mid-air.
- An apron never has more helicopters, here and away, than stands (`fleetOf`), so one coming back always has somewhere to park.
- Exercises: a flight that leaves lands and stays there (`noret`), so no extra work arrives.
