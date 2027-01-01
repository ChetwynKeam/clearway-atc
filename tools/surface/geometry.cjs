// Ground surface from aerial photos, before setup.py, for the airports whose layout is kept along the runway (Gibraltar,
// Innsbruck, Madeira, London City): reads it out of the running game, in metres east and north of the map's origin.
// usage: node geometry.cjs <address of the built page, with #sim> <geometry json out>   (needs playwright)
const { chromium } = require('playwright'), fs = require('fs'), [,, url, out] = process.argv;
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(1500);
  const g = await p.evaluate(() => {
    const q = p => [+(p[0]*1852).toFixed(1), +(p[1]*1852).toFixed(1)], along = P => P.map(([m, o]) => q(rm(m, o)));
    return { airport: AIRPORT, origin: [LAT0, LON0], runways: [{ id: 'main', a: q(rm(0, 0)), b: q(rm(RWY_M, 0)) }],
      nodes: Object.keys(GN).map(k => [k, ...q(GN[k].p)]), edges: GE.map(e => [e.a, e.b, e.tw]), aprons: (AD.aprons || []).map(along),
      gates: STANDS.filter(s => s.p).map(s => [s.id, 0, q(s.p), 0, s.hdg || 0]), buildings: (AD.buildings || []).map(x => ({ pts: along(x.pts) })) };
  });
  fs.writeFileSync(out, JSON.stringify(g)); console.log(g.airport, g.nodes.length, 'nodes', g.gates.length, 'stands'); await b.close();
})();
