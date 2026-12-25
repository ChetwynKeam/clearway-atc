// ═════════════════════════ Melbourne (YMML): Academy guided exercises ═════════════════════════
// The three exercises of the Tullamarine endorsement (schedules in ymml.js EXERCISES, keys wdep, warr, wmix). Melbourne
// uses ICAO phraseology with QNH in hectopascals.
Object.assign(COACH, {
  wdep: [
    { h: 'Wait for the call', p: 'QFA441, a Qantas 737 at bay C4 of Terminal 1, is going to Sydney. A northerly means everyone uses Runway 34. In a moment the crew calls Melbourne Delivery for clearance.', ok: () => !!A('QFA441') && !!A('QFA441').need },
    { h: 'Clearance and push back', p: 'Select QFA441 and press <b>Push</b>, or type <code>QFA441 PUSH</code>. In one call it gets its clearance (the Dosel One departure, maintain 5,000 ft, departures frequency and squawk) and push back.', cmd: 'QFA441 PUSH', ok: () => !!(A('QFA441') && A('QFA441').pushed) },
    { h: 'Taxi to Runway 34', p: 'When the crew reports ready, press <b>Taxi…</b> and pick a holding point at the runway end, or type <code>QFA441 TAXI</code> for the recommended route. It takes it the length of the field to the south end.', cmd: 'QFA441 TAXI', ok: () => !!(A('QFA441') && (A('QFA441').hp || A('QFA441').state === 'HOLDPT' || A('QFA441').onRwy)) },
    { h: 'Line up', p: 'When QFA441 is holding short, type <code>QFA441 LU</code>. Never line up a departure on a runway someone is landing on.', cmd: 'QFA441 LU', ok: () => sn('QFA441').takeoff || !!(A('QFA441') && ['LINEUP', 'LINEDUP'].includes(A('QFA441').state)) },
    { h: 'Clear for take-off', p: 'Type <code>QFA441 CTO</code>. The Dosel One is an RNAV SID: it flies itself by ROKDL and SALLY to DOSEL.', cmd: 'QFA441 CTO', ok: () => sn('QFA441').takeoff || !!(A('QFA441') && A('QFA441').airborne) },
    { h: 'Contact Departures', p: 'Once airborne, send it to Melbourne Departures on 129.4 with <code>QFA441 HO</code>.', cmd: 'QFA441 HO', ok: () => (A('QFA441') && A('QFA441').freq === 'RAD') || sn('QFA441').handed },
    { h: 'Climb and hand off to the Centre', p: 'Climb it with <code>QFA441 A190</code>. When it is clear of the terminal area, hand it to Melbourne Centre with <code>QFA441 HO</code>.', cmd: ['QFA441 A190', 'QFA441 HO'], ok: () => sn('QFA441').handed || !A('QFA441') }
  ],
  warr: [
    { h: 'Take the check-in', p: 'SIA221 from Singapore checks in from the west on the Wendy One arrival. A westerly means Runway 27. Select it and give a descent: <code>SIA221 A60</code>.', cmd: 'SIA221 A60', ok: () => !!(A('SIA221') && A('SIA221').cleared <= 7000) },
    { h: 'Clear the ILS 27', p: 'Type <code>SIA221 APP</code>. It follows the arrival round to VISAS, east of the field, and turns in on the localiser.', cmd: 'SIA221 APP', ok: () => !!(A('SIA221') && A('SIA221').app) },
    { h: 'Contact the Tower', p: 'Once it is established, send it to Melbourne Tower on 120.5 with <code>SIA221 HO</code>.', cmd: 'SIA221 HO', ok: () => !!(A('SIA221') && A('SIA221').freq === 'TWR') || sn('SIA221').landed },
    { h: 'Clear to land', p: 'Type <code>SIA221 CTL</code>. ILS minima are a decision altitude of about 200 ft and 800 m visibility.', cmd: 'SIA221 CTL', ok: () => !!(A('SIA221') && A('SIA221').ctl) || sn('SIA221').landed },
    { h: 'Watch it vacate', p: 'Runway 09/27 is the shorter one, 2,286 m, and an A350 uses most of it. After touchdown it turns off by itself; to pick the exit yourself, press an exit button while it is still rolling.', cmd: null, ok: () => sn('SIA221').landed || !!(A('SIA221') && A('SIA221').ground) },
    taxiInStep('SIA221', 'Clear of the runway it stops and calls Ground for its bay. Press <b>Taxi to bay</b> or type <code>SIA221 TAXI</code>. If the route meets another runway in use it will hold short until you say <code>CROSS</code>.', 'Taxi SIA221 to its bay'),
    { h: 'Watch it taxi in', p: 'International flights use Terminal 2, pier D.', ok: () => sn('SIA221').onstand || (!!A('SIA221') && A('SIA221').kind === 'DEP') }
  ],
  wmix: [
    { h: 'Two runways that cross', p: 'Melbourne\'s preferred mode: land on 16, depart on 27. The runways cross, so a landing and a take-off cannot use the crossing at once: watch the arrival on final before you clear a departure.', ok: () => !!(A('QFA647') && A('QFA647').need) },
    { h: 'Push and taxi QFA647', p: 'Push it with <code>QFA647 PUSH</code>, then taxi it to 27 with <code>QFA647 TAXI</code>.', cmd: ['QFA647 PUSH', 'QFA647 TAXI'], ok: () => !!(A('QFA647') && A('QFA647').hp) },
    { h: 'Land VOZ253', p: 'Clear the approach, send it to the Tower and clear it to land: <code>VOZ253 APP</code>, then <code>VOZ253 HO CTL</code>.', cmd: ['VOZ253 APP', 'VOZ253 HO CTL'], ok: () => !!(A('VOZ253') && A('VOZ253').ctl) || sn('VOZ253').landed },
    { h: 'Depart QFA647 between arrivals', p: 'With no landing about to cross, line it up and clear it: <code>QFA647 LU</code>, then <code>QFA647 CTO</code>.', cmd: ['QFA647 LU', 'QFA647 CTO'], ok: () => sn('QFA647').takeoff || !!(A('QFA647') && A('QFA647').airborne) },
    { h: 'Bring in the A380', p: 'UAE413 is a heavy: give it room. <code>UAE413 A60</code>, <code>UAE413 APP</code>, then <code>UAE413 HO CTL</code>.', cmd: ['UAE413 APP', 'UAE413 HO CTL'], ok: () => sn('UAE413').landed },
    { h: 'Get JST517 away too', p: 'Push JST517 from Terminal 4, taxi it and fit it in: <code>JST517 PUSH</code>, <code>JST517 TAXI</code>, <code>LU</code>, <code>CTO</code>.', cmd: ['JST517 PUSH', 'JST517 TAXI', 'JST517 LU', 'JST517 CTO'], ok: () => sn('JST517').takeoff || !!(A('JST517') && A('JST517').airborne) },
    { h: 'Taxi everything in', p: 'Taxi VOZ253 and UAE413 to their bays when they call.', cmd: ['VOZ253 TAXI', 'UAE413 TAXI'], ok: () => sn('VOZ253').onstand && sn('UAE413').onstand }
  ]
});
