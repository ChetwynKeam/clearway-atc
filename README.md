# Clearway ATC

Browser-based air traffic control simulation, starting with Gibraltar (LXGB): radar, tower and ground, SRA approaches,
Winston Churchill Avenue closures, levanter and live weather, a weekly timetable, spoken commands and accented pilots.

Play it at the GitHub Pages address for this repository.

## Build

`python3 build.py` assembles `src/` into `dist/index.html` (standalone) and `dist/gibraltar-atc.html`.
Copy `dist/index.html` to `index.html` at the repository root to publish.

## Notes

- Spoken commands use the browser's speech recognition (Chrome, Edge or Safari) and need microphone permission.
  `src/phraseology.js` reads what the recogniser offers (all its guesses, not only the first) against the flights on frequency
  and the airport's own runways, taxiways, stands and fixes. An unclear callsign, runway or route is asked again, never sent to
  another flight. Menu → Voice training (`src/voicelab.js`) is for practising and for teaching it names it mishears.
- Live METAR comes from the NOAA Aviation Weather Center (aviationweather.gov) and refreshes every 10 minutes.
- Aerodrome data from UK Mil AIP AD 2 LXGB. Airline schedule and town buildings are representative. Not for real-world navigation.

## Ground audit

`node tools/ground-audit.cjs [icao ...] [--shots]` (with `python3 build.py` done and `python3 -m http.server 8765` running at
the repository root; needs Playwright) checks every airport's taxiway graph the way the game uses it: islands, dead ends,
unjoined lanes, taxiways that cross with no junction, lanes and stands off the drawn pavement, and, for every stand,
whether it can push and taxi forward to each runway's departure holding points and be reached facing forward from every
runway exit. It writes `tools/audit/REPORT.md` (worst airport first) and, with `--shots`, pictures of each airport's worst spots.

`node tools/ground-smoke.cjs [icao] [minutes]` runs an airport with event traffic and every seat on AI and reports any
aircraft that turns about on a taxiway or sits stuck for four minutes, with counts of pushbacks, departures and arrivals on stand.

## Voice tests

With `python3 build.py` done and the same server running:

- `node tools/voice-test.cjs [--set dev|held] [--ap egll] [--show 20]` reads 660 transmissions at 22 airports, as spoken and as two
  recognisers wrote them from synthetic British voices with radio noise, and counts right, wrong and asked again. It also runs
  the phrases in `tools/voice/phrases.json`, which must all pass: add a line there for any phrase that is misread.
- `node tools/voice-ptt-test.cjs` works the talk button, the landline and the trainer with a stand-in recogniser.

## Real ground surfaces

An airport with `surface=True` in `build.py` (Zurich, Geneva, Paris, Amsterdam, Madrid, Atlanta, Nice, New York JFK and Tokyo Haneda so far) shows its own concrete, asphalt, repairs, rubber and grass from
aerial surveys, drawn by `src/surface.js` under the game's own paint. Four steps, driven by one file per airport
(`tools/surface/lszh.json`):

    python3 tools/surface/setup.py lfpg source.json tools/surface/lfpg.json   # a new airport: its config, from its own ground data
    python3 tools/surface/fetch.py tools/surface/lszh.json /tmp/src
    python3 tools/surface/clean.py tools/surface/lszh.json /tmp/src /tmp/out
    python3 tools/surface/wide.py tools/surface/lszh.json /tmp/out
    python3 tools/surface/tiles.py tools/surface/lszh.json /tmp/src /tmp/out ../clearway-ground/public/lszh/surface > src/airports/lszh-surface.js

The tiles are not kept here but in the `clearway-ground` repository, cloned beside this one: Cloudflare publishes its `public`
folder at every push to `main`. Push new tiles there before the page that needs them. To look at them first, serve that folder
(with CORS allowed) and set `localStorage.surfaceUrl` to its address on a local copy of the game.

`clean.py` (numpy, opencv-python-headless) compares surveys from several years to take out parked aircraft, vehicles and paint.
By the sea, where surveys are patchy, `satellite.py` and `water.py` make a mask of the open water for `tiles.py` to paint (`water`; Haneda, Gibraltar).
Brisbane's photos (State of Queensland) are CC BY-NC: they may only be used while Clearway ATC is not commercial. `rasters` picks the photos of each year from an image service, `gaps` fills what the survey leaves out from `satellite.py`'s picture.

Airports without open aerial photos are painted instead (London Heathrow and most of the UK, Dublin, Istanbul, Keflavík, Bergen, Lisbon, Melbourne, Madeira): `satellite.py` for the real colours (10 m a pixel), `osm.py` for OpenStreetMap's outlines, then `paint.py`
with OpenStreetMap's outlines for the edges and drawn detail up close, then `tiles.py`.
Where there are only single satellite photos, `photo.py` lays them over that painted ground (`photo`): RarePlanes (Copenhagen, London Gatwick; CC BY-SA 4.0,
so those tiles are too) or Satellogic EarthView (Dubai, Beijing, Sydney; CC BY 4.0). It lines them up with Sentinel-2, takes its colours, and clears aircraft off the paving.
Airports whose layout is kept along the runway (Gibraltar, Innsbruck) give `setup.py` theirs through `geometry.cjs`; `src/ui.js` draws their surface.
Where the main source stops at a border, `fill` names a second one
(Geneva: IGN for the French side), matched to the first one's colours. Only use pictures whose licence allows changing and publishing them, with their credit (`credit`): not Google or Esri.
The photo reaches 10 km each way, and the view is either all photo or, zoomed out past it, all street map: never both.
The airport's engine calls `drawSurface()` first and paints plain pavement only when it returns false.


A page with two airports (Belfast) has a second ground in `SURFACE.more`, written by hand at the end of `egaa-surface.js` from what `tiles.py` prints for `egac.json`; add it again after making `egaa`'s tiles anew.