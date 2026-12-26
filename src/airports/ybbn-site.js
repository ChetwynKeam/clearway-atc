// ═════════════════════════ Brisbane (YBBN): Academy guided exercises ═════════════════════════
// The three exercises of the Eagle Farm endorsement (schedules in ybbn.js EXERCISES, keys xdep, xarr, xmix). Brisbane
// uses ICAO phraseology with QNH in hectopascals.
Object.assign(COACH, {
  xdep: [
    { h: 'Wait for the call', p: 'QFA541, a Qantas 737 at the domestic terminal, is going to Sydney. A northerly means Runway 01, both sides. In a moment the crew calls Brisbane Delivery for clearance.', ok: () => !!A('QFA541') && !!A('QFA541').need },
    { h: 'Clearance and push back', p: 'Select QFA541 and press <b>Push</b>, or type <code>QFA541 PUSH</code>. In one call it gets its clearance (the Saneg One departure and squawk) and push back.', cmd: 'QFA541 PUSH', ok: () => !!(A('QFA541') && A('QFA541').pushed) },
    { h: 'Taxi to Runway 01R', p: 'When the crew reports ready, press <b>Taxi…</b> and pick a holding point at the runway end, or type <code>QFA541 TAXI</code> for the recommended route.', cmd: 'QFA541 TAXI', ok: () => !!(A('QFA541') && (A('QFA541').hp || A('QFA541').state === 'HOLDPT' || A('QFA541').onRwy)) },
    { h: 'Line up', p: 'When QFA541 is holding short, type <code>QFA541 LU</code>. Never line up a departure on a runway someone is landing on.', cmd: 'QFA541 LU', ok: () => sn('QFA541').takeoff || !!(A('QFA541') && ['LINEUP', 'LINEDUP'].includes(A('QFA541').state)) },
    { h: 'Clear for take-off', p: 'Type <code>QFA541 CTO</code>. The Saneg One is an RNAV SID: it flies itself round to the south, clear of the western runway.', cmd: 'QFA541 CTO', ok: () => sn('QFA541').takeoff || !!(A('QFA541') && A('QFA541').airborne) },
    { h: 'Contact Departures', p: 'Once airborne, send it to Brisbane Departures with <code>QFA541 HO</code>.', cmd: 'QFA541 HO', ok: () => (A('QFA541') && A('QFA541').freq === 'RAD') || sn('QFA541').handed },
    { h: 'Climb and hand off to the Centre', p: 'Climb it with <code>QFA541 A190</code>. When it is clear of the terminal area, hand it to Brisbane Centre with <code>QFA541 HO</code>.', cmd: ['QFA541 A190', 'QFA541 HO'], ok: () => sn('QFA541').handed || !A('QFA541') }
  ],
  xarr: [
    { h: 'Take the check-in', p: 'SIA251 from Singapore checks in from the north-west on the Morbi Two arrival, bound for the western runway, 01L. Select it and give a descent: <code>SIA251 A60</code>.', cmd: 'SIA251 A60', ok: () => !!(A('SIA251') && A('SIA251').cleared <= 7000) },
    { h: 'Clear the ILS 01L', p: 'Type <code>SIA251 APP</code>. It follows the arrival round to TANIK, south of the field, and turns in on the localiser.', cmd: 'SIA251 APP', ok: () => !!(A('SIA251') && A('SIA251').app) },
    { h: 'Contact the Tower', p: 'Once it is established, send it to Brisbane Tower on 118.0 with <code>SIA251 HO</code>.', cmd: 'SIA251 HO', ok: () => !!(A('SIA251') && A('SIA251').freq === 'TWR') || sn('SIA251').landed },
    { h: 'Clear to land', p: 'Type <code>SIA251 CTL</code>.', cmd: 'SIA251 CTL', ok: () => !!(A('SIA251') && A('SIA251').ctl) || sn('SIA251').landed },
    { h: 'Watch it vacate', p: 'After touchdown it turns off towards the terminals by itself; to pick the exit yourself, press an exit button while it is still rolling.', cmd: null, ok: () => sn('SIA251').landed || !!(A('SIA251') && A('SIA251').ground) },
    taxiInStep('SIA251', 'Clear of the runway it stops and calls Ground for its bay. Press <b>Taxi to bay</b> or type <code>SIA251 TAXI</code>.', 'Taxi SIA251 to its bay'),
    { h: 'Watch it taxi in', p: 'International flights use the international terminal.', ok: () => sn('SIA251').onstand || (!!A('SIA251') && A('SIA251').kind === 'DEP') }
  ],
  xmix: [
    { h: 'Two runways, side by side', p: 'Brisbane works both runways at once, each landing and departing. Traffic from the west side of the compass uses 01L, the rest 01R. A landing on one is no bar to a take-off on the other.', ok: () => !!(A('QFA647') && A('QFA647').need) },
    { h: 'Push and taxi QFA647', p: 'Push it with <code>QFA647 PUSH</code>, then taxi it with <code>QFA647 TAXI</code>.', cmd: ['QFA647 PUSH', 'QFA647 TAXI'], ok: () => !!(A('QFA647') && A('QFA647').hp) },
    { h: 'Land VOZ353', p: 'Clear the approach, send it to the Tower and clear it to land: <code>VOZ353 APP</code>, then <code>VOZ353 HO CTL</code>.', cmd: ['VOZ353 APP', 'VOZ353 HO CTL'], ok: () => !!(A('VOZ353') && A('VOZ353').ctl) || sn('VOZ353').landed },
    { h: 'Depart QFA647', p: 'With its own runway clear, line it up and clear it: <code>QFA647 LU</code>, then <code>QFA647 CTO</code>.', cmd: ['QFA647 LU', 'QFA647 CTO'], ok: () => sn('QFA647').takeoff || !!(A('QFA647') && A('QFA647').airborne) },
    { h: 'Bring in the A380', p: 'UAE433 is a super-heavy: give it room. <code>UAE433 A60</code>, <code>UAE433 APP</code>, then <code>UAE433 HO CTL</code>.', cmd: ['UAE433 APP', 'UAE433 HO CTL'], ok: () => sn('UAE433').landed },
    { h: 'Get VOZ371 away too', p: 'Push VOZ371, taxi it and fit it in: <code>VOZ371 PUSH</code>, <code>VOZ371 TAXI</code>, <code>LU</code>, <code>CTO</code>.', cmd: ['VOZ371 PUSH', 'VOZ371 TAXI', 'VOZ371 LU', 'VOZ371 CTO'], ok: () => sn('VOZ371').takeoff || !!(A('VOZ371') && A('VOZ371').airborne) },
    { h: 'Taxi everything in', p: 'Taxi VOZ353 and UAE433 to their bays when they call.', cmd: ['VOZ353 TAXI', 'UAE433 TAXI'], ok: () => sn('VOZ353').onstand && sn('UAE433').onstand }
  ]
});
