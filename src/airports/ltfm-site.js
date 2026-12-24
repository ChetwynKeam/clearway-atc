// ═════════════════════════ Istanbul (LTFM): Academy guided exercises ═════════════════════════
// The three exercises of the Istanbul endorsement (schedules in ltfm.js EXERCISES, keys udep, uarr, umix), in the north
// flow: land 34L, 35R and 36, depart 34R, 35L and 36.
const ltfmTaxiIn = (cs, more) => taxiInStep(cs, `Clear of the runway it stops and asks for taxi. Press <b>Taxi to stand</b> or type <code>${cs} TAXI</code>. If its route crosses a runway it stops at the holding position: clear it across with <code>${cs} CROSS</code> when nothing is rolling there.${more || ''}`);
Object.assign(COACH, {
  udep: [
    { h: 'Wait for the start-up call', p: 'THY1951, a Turkish Airlines A321 on an international pier, is going to Amsterdam. In a moment the crew calls for start-up and push back.', ok: () => !!(A('THY1951') && A('THY1951').need) || st('THY1951','PUSH','READY','TAXI') },
    { h: 'Clearance, start-up and push', p: 'Select THY1951 and press <b>Push</b>, or type <code>THY1951 PUSH</code>. The clearance names its departure, runway and initial climb.', cmd: 'THY1951 PUSH', ok: () => !!(A('THY1951') && A('THY1951').pushed) || st('THY1951','TAXI','HOLDPT','LINEUP','LINEDUP','TAKEOFF') || sn('THY1951').airborne },
    { h: 'Taxi to the holding point', p: 'When the crew reports ready, press <b>Taxi…</b> to see the routings on the scope, or type <code>THY1951 TAXI</code> for the recommended one. It stops at any runway it has to cross (clear it with <code>THY1951 CROSS</code>) and at its holding point.', cmd: 'THY1951 TAXI', ok: () => st('THY1951','TAXI','HOLDPT','LINEUP','LINEDUP','TAKEOFF') || sn('THY1951').airborne },
    { h: 'Line up and wait', p: 'At the holding point type <code>THY1951 LU</code>.', cmd: 'THY1951 LU', ok: () => st('THY1951','LINEUP','LINEDUP','TAKEOFF') || sn('THY1951').airborne, wait: () => !st('THY1951','HOLDPT') },
    { h: 'Clear for take-off', p: 'Type <code>THY1951 CTO</code>.', cmd: 'THY1951 CTO', ok: () => sn('THY1951').takeoff || sn('THY1951').airborne },
    { h: 'Transfer to Departure', p: 'Once airborne, send it on with <code>THY1951 HO</code>.', cmd: 'THY1951 HO', ok: () => (A('THY1951') && A('THY1951').freq === 'RAD') || sn('THY1951').exit }
  ],
  uarr: [
    { h: 'Two arrivals, two runways', p: 'THY1980 from London arrives from the north-west and THY717 from Delhi from the east. Each lands on the side its arrival route serves: 34L in the west, 36 in the east. Clear the first: <code>THY1980 APP</code>.', cmd: 'THY1980 APP', ok: () => !!(A('THY1980') && A('THY1980').app) || sn('THY1980').landed },
    { h: 'Clear the second ILS', p: 'Now <code>THY717 APP</code>. The approaches are independent: the runways are more than 3 km apart.', cmd: 'THY717 APP', ok: () => !!(A('THY717') && A('THY717').app) || sn('THY717').landed },
    { h: 'Tower and landing clearances', p: 'When each is established, send it to the Tower and clear it to land: <code>THY1980 HO CTL</code> and <code>THY717 HO CTL</code>.', cmd: ['THY1980 HO CTL', 'THY717 HO CTL'], ok: () => ['THY1980','THY717'].every(c => !!(A(c) && A(c).ctl) || sn(c).landed) },
    ltfmTaxiIn('THY1980'),
    ltfmTaxiIn('THY717')
  ],
  umix: [
    { h: 'Six streams', p: 'THY1524 from Frankfurt and THY2171 from Ankara are arriving; THY1821 to Paris and UAE124 to Dubai are departing. Start with the arrivals: <code>THY1524 APP</code> and <code>THY2171 APP</code>.', cmd: ['THY1524 APP', 'THY2171 APP'], ok: () => ['THY1524','THY2171'].every(c => !!(A(c) && A(c).app) || sn(c).landed) },
    { h: 'Push both departures', p: 'When they call: <code>THY1821 PUSH</code> and <code>UAE124 PUSH</code>.', cmd: ['THY1821 PUSH', 'UAE124 PUSH'], ok: () => ['THY1821','UAE124'].every(c => !!(A(c) && A(c).pushed) || st(c,'TAXI','HOLDPT','LINEUP','LINEDUP','TAKEOFF') || sn(c).airborne), wait: () => !['THY1821','UAE124'].some(c => A(c) && A(c).need) },
    { h: 'Taxi to the runways', p: '<code>THY1821 TAXI</code> and <code>UAE124 TAXI</code>. Clear any runway crossing with <code>CROSS</code>.', cmd: ['THY1821 TAXI', 'UAE124 TAXI'], ok: () => ['THY1821','UAE124'].every(c => st(c,'TAXI','HOLDPT','LINEUP','LINEDUP','TAKEOFF') || sn(c).airborne), wait: () => !['THY1821','UAE124'].some(c => st(c,'READY')) },
    { h: 'Take-offs', p: 'Line up and clear each when ready: <code>THY1821 CTO</code>, <code>UAE124 CTO</code>.', cmd: ['THY1821 CTO', 'UAE124 CTO'], ok: () => ['THY1821','UAE124'].every(c => sn(c).takeoff || sn(c).airborne), wait: () => !['THY1821','UAE124'].some(c => st(c,'HOLDPT','LINEDUP')) },
    { h: 'Land the arrivals', p: '<code>THY1524 HO CTL</code> and <code>THY2171 HO CTL</code>.', cmd: ['THY1524 HO CTL', 'THY2171 HO CTL'], ok: () => ['THY1524','THY2171'].every(c => !!(A(c) && A(c).ctl) || sn(c).landed) },
    ltfmTaxiIn('THY1524'),
    ltfmTaxiIn('THY2171')
  ]
});
